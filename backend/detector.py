"""Three-layer authenticity check for a product listing photo.

Layer 1 - AI model:     open-source ViT classifier (AI-generated vs real photo).
Layer 2 - Forensics:    file metadata (generator tags, C2PA "Made with AI"
                        manifests, camera EXIF, editing software).
Layer 3 - Registry:     perceptual-hash match against photos of genuine,
                        registered artisan products (catches sellers who steal
                        an artisan's photo to sell a copy).

All three run offline on free, open-source tools. If the AI model is not
installed, layers 2 and 3 still work and the result says so.
"""
import hashlib
import io
import os

import imagehash
from PIL import ExifTags, Image

MODEL_ID = os.environ.get("KP_MODEL", "Organika/sdxl-detector")
AI_LABEL_WORDS = ("artificial", "ai", "fake", "generated", "synthetic")

GENERATOR_MARKERS = [
    "stable diffusion", "midjourney", "dall-e", "dall·e", "dalle", "firefly",
    "imagen", "novelai", "comfyui", "automatic1111", "invokeai", "leonardo",
    "ideogram", "flux", "gemini", "chatgpt", "openai", "sdxl", "made with ai",
    "trainedalgorithmicmedia", "compositewithtrainedalgorithmicmedia",
]
EDITING_MARKERS = ["photoshop", "gimp", "canva", "lightroom", "picsart", "snapseed"]

_pipe = None
_model_error = None


def _load_model():
    global _pipe, _model_error
    if _pipe is not None or _model_error is not None:
        return _pipe
    if os.environ.get("KP_DISABLE_MODEL") == "1":
        _model_error = "disabled by KP_DISABLE_MODEL"
        return None
    try:
        from transformers import pipeline  # optional heavy dependency

        _pipe = pipeline("image-classification", model=MODEL_ID)
    except Exception as e:  # not installed / offline
        _model_error = f"{type(e).__name__}: {e}"[:200]
    return _pipe


def model_status() -> dict:
    _load_model()
    return {"model": MODEL_ID, "loaded": _pipe is not None, "error": _model_error}


def fingerprints(img_bytes: bytes) -> tuple[str, str]:
    img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    return hashlib.sha256(img_bytes).hexdigest(), str(imagehash.phash(img))


def _model_layer(img: Image.Image) -> dict:
    pipe = _load_model()
    if pipe is None:
        return {"available": False, "ai_probability": None, "note": "AI model not loaded"}
    preds = pipe(img.convert("RGB"))
    ai_p = 0.0
    for p in preds:
        label = p["label"].lower()
        if any(w == label or w in label.split("_") or label.startswith(w) for w in AI_LABEL_WORDS):
            ai_p = max(ai_p, float(p["score"]))
    if ai_p == 0.0 and preds:  # labels like human/real only -> invert
        real = max(float(p["score"]) for p in preds)
        ai_p = 1.0 - real
    return {"available": True, "ai_probability": round(ai_p, 4), "raw": preds}


def _forensic_layer(img: Image.Image, img_bytes: bytes) -> dict:
    findings, ai_hits, camera = [], [], None
    text_blobs = []

    # PNG text chunks / generic info (Stable Diffusion writes "parameters")
    for k, v in (img.info or {}).items():
        if isinstance(v, (str, bytes)):
            s = v.decode(errors="ignore") if isinstance(v, bytes) else v
            text_blobs.append(f"{k}={s}")
            if k.lower() in ("parameters", "prompt", "workflow", "negative_prompt"):
                ai_hits.append(f"generation settings found in '{k}' field")

    # EXIF
    try:
        exif = img.getexif()
        tags = {ExifTags.TAGS.get(t, t): v for t, v in exif.items()}
    except Exception:
        tags = {}
    make, model_ = str(tags.get("Make", "")).strip(), str(tags.get("Model", "")).strip()
    if make or model_:
        camera = f"{make} {model_}".strip()
        findings.append(f"camera metadata present: {camera}")
    for k in ("Software", "Artist", "ImageDescription", "XPComment"):
        if k in tags:
            text_blobs.append(f"{k}={tags[k]}")

    # Raw byte scan for XMP / C2PA manifests
    head = img_bytes[:400_000].decode("latin-1", errors="ignore").lower()
    if "c2pa" in head or "jumbf" in head:
        findings.append("content-credentials (C2PA) manifest present")
    joined = (" ".join(text_blobs)).lower() + " " + head
    for m in GENERATOR_MARKERS:
        if m in joined:
            ai_hits.append(f"AI-generator marker: '{m}'")
    edited = [m for m in EDITING_MARKERS if m in joined]
    if edited:
        findings.append("edited with: " + ", ".join(edited))

    ai_hits = sorted(set(ai_hits))
    return {
        "ai_markers": ai_hits,
        "camera": camera,
        "findings": findings,
        "no_metadata": not camera and not text_blobs,
    }


def _registry_layer(phash: str, registered: list[dict], claimed_artisan: str | None) -> dict:
    h = imagehash.hex_to_hash(phash)
    best = None
    for p in registered:
        d = h - imagehash.hex_to_hash(p["image_phash"])
        if best is None or d < best[0]:
            best = (d, p)
    if best is None or best[0] > 10:
        return {"match": False}
    d, p = best
    same_owner = claimed_artisan is not None and claimed_artisan == p["artisan_id"]
    return {
        "match": True,
        "distance": int(d),
        "product_id": p["id"],
        "product_title": p["title"],
        "artisan_id": p["artisan_id"],
        "artisan_name": p.get("artisan_name"),
        "certificate_id": p.get("certificate_id"),
        "seller_is_owner": same_owner,
    }


def analyze(img_bytes: bytes, registered: list[dict], claimed_artisan: str | None = None) -> dict:
    img = Image.open(io.BytesIO(img_bytes))
    sha, phash = fingerprints(img_bytes)
    model = _model_layer(img)
    forensic = _forensic_layer(img, img_bytes)
    registry = _registry_layer(phash, registered, claimed_artisan)

    reasons = []
    # Score: 0 = genuine, 100 = almost certainly fake
    score = 35.0  # unknown baseline
    if model["available"]:
        score = model["ai_probability"] * 100
        reasons.append(f"AI model: {model['ai_probability']*100:.0f}% likely AI-generated")
    if forensic["ai_markers"]:
        score = max(score, 92)
        reasons += forensic["ai_markers"]
    if forensic["camera"] and not forensic["ai_markers"]:
        score = max(0, score - 15)
        reasons.append(f"taken on a real camera ({forensic['camera']})")

    verdict = "GENUINE_PHOTO" if score < 40 else ("SUSPICIOUS" if score < 70 else "AI_GENERATED")

    if registry["match"]:
        if registry["seller_is_owner"]:
            verdict, score = "VERIFIED_ARTISAN", min(score, 5)
            reasons.insert(0, f"matches certified product '{registry['product_title']}'")
        else:
            verdict, score = "STOLEN_PHOTO", max(score, 85)
            reasons.insert(
                0,
                f"photo belongs to certified artisan {registry.get('artisan_name') or registry['artisan_id']} "
                f"('{registry['product_title']}') but is being used by another seller",
            )
    elif not model["available"] and not forensic["ai_markers"] and not forensic["camera"]:
        reasons.append("no strong signal either way; ask seller for a Srijan certificate")

    return {
        "verdict": verdict,
        "risk_score": round(score, 1),
        "reasons": reasons,
        "layers": {"model": {k: v for k, v in model.items() if k != "raw"}, "forensics": forensic, "registry": registry},
        "fingerprint": {"sha256": sha, "phash": phash},
    }
