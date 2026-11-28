# Srijan backend (FastAPI)

Server version of Srijan’s detection and certificates, for marketplace integration and the Chrome extension.

```bash
pip install -r requirements.txt          # transformers + torch are optional (AI model layer)
uvicorn app:app --port 8000              # http://localhost:8000
KP_DISABLE_MODEL=1 uvicorn app:app       # run without the AI model
```

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/artisans` | Register an artisan |
| POST | `/api/products` | Screen the photo and issue an Ed25519-signed certificate |
| GET | `/api/certificates/{id}` | Verify a certificate (signature + record check) |
| GET | `/api/certificates/{id}/qr.png` | QR tag image |
| POST | `/api/check` | 3-layer check of an uploaded listing photo |
| POST | `/api/check-url` | Same, from an image URL (used by the extension) |
| GET | `/api/stats`, `/api/health` | Dashboard numbers and status |

Files: `detector.py` (AI model + forensics + pHash registry), `certs.py` (Ed25519 + QR), `db.py` (SQLite), `app.py` (API).
Environment: `KP_MODEL`, `KP_DB`, `KP_KEY`, `KP_UPLOADS`, `KP_BASE_URL`, `KP_DISABLE_MODEL`.
