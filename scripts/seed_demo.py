"""Seed a running Srijan server with demo artisans and a certified product.

Usage:  python seed_demo.py [http://localhost:8000]
Run make_demo_images.py first.
"""
import os
import sys

import httpx

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000"
IMG = os.path.join(os.path.dirname(__file__), "..", "demo_images")

c = httpx.Client(base_url=BASE, timeout=60)

if c.get("/api/products").json():
    print("Demo data already loaded.")
    sys.exit(0)

sunita = c.post("/api/artisans", json={
    "name": "Sunita Pawar", "craft": "Paithani weaving", "village": "Yeola", "district": "Nashik",
    "state": "Maharashtra", "bio": "Third-generation Paithani weaver; 22 years at the handloom.", "language": "mr-IN",
}).json()
c.post("/api/artisans", json={
    "name": "Ramesh Bhoir", "craft": "Warli painting", "village": "Dahanu", "district": "Palghar",
    "state": "Maharashtra", "bio": "Warli artist painting with rice paste on cow-dung-coated cloth.", "language": "mr-IN",
})

with open(os.path.join(IMG, "genuine_paithani.jpg"), "rb") as f:
    r = c.post("/api/products", data={
        "artisan_id": sunita["id"], "title": "Silk Paithani saree — peacock motif",
        "materials": "Pure silk, real zari", "days_to_make": 45, "price_inr": 32000,
        "making_process": "Hand-dyed silk, tapestry-woven on a pit loom; motifs interlocked by hand.",
    }, files={"image": ("genuine_paithani.jpg", f, "image/jpeg")})
r.raise_for_status()
print("Certified:", r.json()["certificate_id"], "->", r.json()["verify_url"])
