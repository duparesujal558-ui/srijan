"""Srijan API — authentication & traceability for genuine artisan products.

Run:  uvicorn app:app --reload --port 8000   (from the backend/ folder)
"""
import json
import os
import secrets
from datetime import datetime, timezone

import httpx
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import certs
import detector
from db import conn, init_db, row

HERE = os.path.dirname(os.path.abspath(__file__))
FRONTEND = os.path.join(HERE, "frontend")
UPLOADS = os.environ.get("KP_UPLOADS", os.path.join(HERE, "uploads"))
os.makedirs(UPLOADS, exist_ok=True)
MAX_BYTES = 10 * 1024 * 1024

app = FastAPI(title="Srijan", version="1.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
app.mount("/uploads", StaticFiles(directory=UPLOADS), name="uploads")
app.mount("/static", StaticFiles(directory=FRONTEND), name="static")
init_db()


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def new_id(prefix: str) -> str:
    return f"{prefix}-{secrets.token_hex(4).upper()}"


def base_url(request: Request) -> str:
    return os.environ.get("KP_BASE_URL", str(request.base_url).rstrip("/"))


def registered_products() -> list[dict]:
    with conn() as c:
        rows = c.execute(
            """SELECT p.*, a.name AS artisan_name, ce.id AS certificate_id
               FROM products p JOIN artisans a ON a.id = p.artisan_id
               LEFT JOIN certificates ce ON ce.product_id = p.id AND ce.revoked = 0"""
        ).fetchall()
    return [dict(r) for r in rows]


async def read_image(image: UploadFile) -> bytes:
    data = await image.read()
    if not data:
        raise HTTPException(400, "Empty image")
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "Image larger than 10 MB")
    return data


# ---------------- pages ----------------
@app.get("/", include_in_schema=False)
def home():
    return FileResponse(os.path.join(FRONTEND, "index.html"))


@app.get("/verify/{cert_id}", include_in_schema=False)
def verify_page(cert_id: str):
    return FileResponse(os.path.join(FRONTEND, "verify.html"))


# ---------------- system ----------------
@app.get("/api/health")
def health():
    return {"ok": True, "detector": detector.model_status(), "public_key": certs.public_key_b64()}


@app.get("/api/stats")
def stats():
    with conn() as c:
        q = lambda s: c.execute(s).fetchone()[0]
        return {
            "artisans": q("SELECT COUNT(*) FROM artisans"),
            "products": q("SELECT COUNT(*) FROM products"),
            "certificates": q("SELECT COUNT(*) FROM certificates WHERE revoked=0"),
            "scans": q("SELECT COALESCE(SUM(scans),0) FROM certificates"),
            "checks": q("SELECT COUNT(*) FROM checks"),
            "fakes_flagged": q("SELECT COUNT(*) FROM checks WHERE verdict IN ('AI_GENERATED','STOLEN_PHOTO')"),
        }


# ---------------- artisans ----------------
class ArtisanIn(BaseModel):
    name: str
    craft: str
    village: str | None = None
    district: str | None = None
    state: str | None = "Maharashtra"
    phone: str | None = None
    bio: str | None = None
    language: str | None = "en"


@app.post("/api/artisans")
def create_artisan(a: ArtisanIn):
    if not a.name.strip() or not a.craft.strip():
        raise HTTPException(400, "Name and craft are required")
    aid = new_id("ART")
    with conn() as c:
        c.execute(
            "INSERT INTO artisans VALUES (?,?,?,?,?,?,?,?,?,?)",
            (aid, a.name.strip(), a.craft.strip(), a.village, a.district, a.state, a.phone, a.bio, a.language, now()),
        )
        return row(c.execute("SELECT * FROM artisans WHERE id=?", (aid,)).fetchone())


@app.get("/api/artisans")
def list_artisans():
    with conn() as c:
        return [dict(r) for r in c.execute("SELECT * FROM artisans ORDER BY created_at DESC").fetchall()]


@app.get("/api/artisans/{aid}")
def get_artisan(aid: str):
    with conn() as c:
        a = row(c.execute("SELECT * FROM artisans WHERE id=?", (aid,)).fetchone())
        if not a:
            raise HTTPException(404, "Artisan not found")
        a["products"] = [dict(r) for r in c.execute("SELECT * FROM products WHERE artisan_id=?", (aid,)).fetchall()]
    return a


# ---------------- products + certificates ----------------
@app.post("/api/products")
async def register_product(
    request: Request,
    artisan_id: str = Form(...),
    title: str = Form(...),
    craft: str = Form(""),
    materials: str = Form(""),
    making_process: str = Form(""),
    days_to_make: int = Form(0),
    price_inr: int = Form(0),
    image: UploadFile = File(...),
):
    data = await read_image(image)
    with conn() as c:
        artisan = row(c.execute("SELECT * FROM artisans WHERE id=?", (artisan_id,)).fetchone())
    if not artisan:
        raise HTTPException(404, "Artisan not found")

    # Screen the photo itself before certifying it.
    screen = detector.analyze(data, registered_products(), claimed_artisan=artisan_id)
    if screen["verdict"] in ("AI_GENERATED", "STOLEN_PHOTO"):
        raise HTTPException(422, {"message": "Photo failed authenticity screening; certificate refused", "check": screen})

    sha, phash = screen["fingerprint"]["sha256"], screen["fingerprint"]["phash"]
    pid, cid = new_id("PRD"), new_id("SRJ")
    ext = os.path.splitext(image.filename or "")[1].lower() or ".jpg"
    if ext not in (".jpg", ".jpeg", ".png", ".webp"):
        ext = ".jpg"
    fname = f"{pid}{ext}"
    with open(os.path.join(UPLOADS, fname), "wb") as f:
        f.write(data)

    issued = now()
    payload = {
        "cert": cid,
        "product": pid,
        "title": title,
        "artisan": artisan_id,
        "artisan_name": artisan["name"],
        "craft": craft or artisan["craft"],
        "origin": ", ".join(x for x in (artisan["village"], artisan["district"], artisan["state"]) if x),
        "img_sha256": sha,
        "img_phash": phash,
        "issued": issued,
    }
    sig = certs.sign(payload)
    with conn() as c:
        c.execute(
            "INSERT INTO products VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
            (pid, artisan_id, title, craft or artisan["craft"], materials, making_process, days_to_make, price_inr,
             fname, sha, phash, issued),
        )
        c.execute(
            "INSERT INTO certificates (id, product_id, payload, signature, issued_at) VALUES (?,?,?,?,?)",
            (cid, pid, json.dumps(payload), sig, issued),
        )
    verify_url = f"{base_url(request)}/verify/{cid}"
    return {
        "product_id": pid,
        "certificate_id": cid,
        "verify_url": verify_url,
        "qr_url": f"/api/certificates/{cid}/qr.png",
        "signature": sig,
        "screening": screen,
    }


@app.get("/api/products")
def list_products():
    with conn() as c:
        rows = c.execute(
            """SELECT p.*, a.name AS artisan_name, ce.id AS certificate_id, ce.scans
               FROM products p JOIN artisans a ON a.id=p.artisan_id
               LEFT JOIN certificates ce ON ce.product_id=p.id ORDER BY p.created_at DESC"""
        ).fetchall()
    return [dict(r) for r in rows]


@app.get("/api/certificates/{cid}")
def get_certificate(cid: str, count: bool = True):
    with conn() as c:
        ce = row(c.execute("SELECT * FROM certificates WHERE id=?", (cid,)).fetchone())
        if not ce:
            raise HTTPException(404, "Certificate not found — this product is NOT registered")
        if count:
            c.execute("UPDATE certificates SET scans = scans + 1 WHERE id=?", (cid,))
            ce["scans"] += 1
        p = row(c.execute("SELECT * FROM products WHERE id=?", (ce["product_id"],)).fetchone())
        a = row(c.execute("SELECT * FROM artisans WHERE id=?", (p["artisan_id"],)).fetchone())
    payload = json.loads(ce["payload"])
    sig_ok = certs.verify(payload, ce["signature"])
    data_ok = payload["img_sha256"] == p["image_sha256"] and payload["artisan"] == a["id"]
    return {
        "certificate": {k: ce[k] for k in ("id", "issued_at", "scans", "revoked", "signature")},
        "payload": payload,
        "signature_valid": sig_ok,
        "record_intact": data_ok,
        "authentic": sig_ok and data_ok and not ce["revoked"],
        "public_key": certs.public_key_b64(),
        "product": p,
        "artisan": a,
        "image_url": f"/uploads/{p['image_path']}",
        "warning": "High scan count — possible copied QR label" if ce["scans"] > 50 else None,
    }


@app.get("/api/certificates/{cid}/qr.png")
def certificate_qr(cid: str, request: Request):
    with conn() as c:
        if not c.execute("SELECT 1 FROM certificates WHERE id=?", (cid,)).fetchone():
            raise HTTPException(404, "Certificate not found")
    return Response(certs.qr_png(f"{base_url(request)}/verify/{cid}"), media_type="image/png")


# ---------------- listing checks ----------------
def _log_check(source: str, result: dict):
    with conn() as c:
        c.execute(
            "INSERT INTO checks (source, verdict, score, created_at) VALUES (?,?,?,?)",
            (source, result["verdict"], result["risk_score"], now()),
        )


@app.post("/api/check")
async def check_listing(
    image: UploadFile = File(...),
    claimed_artisan_id: str | None = Form(None),
    source: str = Form("upload"),
):
    data = await read_image(image)
    try:
        result = detector.analyze(data, registered_products(), claimed_artisan=claimed_artisan_id or None)
    except Exception as e:
        raise HTTPException(400, f"Could not read image: {e}")
    _log_check(source, result)
    return result


class UrlIn(BaseModel):
    url: str
    page: str | None = None


@app.post("/api/check-url")
async def check_url(body: UrlIn):
    if not body.url.startswith(("http://", "https://")):
        raise HTTPException(400, "Only http(s) image URLs")
    try:
        async with httpx.AsyncClient(timeout=15, follow_redirects=True) as client:
            r = await client.get(body.url, headers={"User-Agent": "Srijan/1.0"})
            r.raise_for_status()
            data = r.content[:MAX_BYTES]
        result = detector.analyze(data, registered_products())
    except Exception as e:
        raise HTTPException(400, f"Could not fetch/read image: {e}")
    result["source_url"] = body.url
    _log_check(body.page or "extension", result)
    return result
