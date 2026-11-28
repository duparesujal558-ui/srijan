<p align="center"><img src="docs/logo.jpg" alt="Srijan — Art Authenticity Intelligence" width="520"></p>

<h1 align="center">Srijan — Art Authenticity Intelligence</h1>
<p align="center"><b>Every creation has an identity.</b><br>
AI fake detection + tamper-proof digital certificates for India’s handmade crafts.</p>

<p align="center">
<a href="https://duparesujal558-ui.github.io/srijan/"><b>🔴 Live demo</b></a> ·
<a href="docs/architecture.md">Architecture</a> ·
<a href="docs/problem-statement.md">Problem & data</a> ·
<a href="docs/trust-score.md">Trust Score</a> ·
<a href="docs/demo-script.md">Demo script</a>
</p>

**AVISHKAAR Season 4 · Team Hidden Heroes** · Problem Statement 1: *Authentication and Traceability of Genuine Artisan Products*

---

## The problem
Counterfeit and AI-generated products are sold online as “handmade”. Buyers can’t tell them apart, so India’s
**64.66 lakh** handloom and handicraft artisans lose recognition, trust and fair prices. See [docs/problem-statement.md](docs/problem-statement.md) for sourced figures.

## What Srijan does

| | Feature | How |
|---|---|---|
| 🧠 | **3-layer fake detection** | AI model (runs in the browser) + file forensics + perceptual-hash registry that catches **stolen real photos** |
| 🔏 | **Signed QR certificate** | Ed25519 signature over product, artisan, origin and photo fingerprint; any edit shows *INVALID* |
| 🧵 | **Proof of handmade** | Raw-material, work-in-progress and finishing photos, screened and counted |
| 📊 | **Srijan Trust Score** | 0–100 from identity, creation evidence, product details and screening; sealed in the certificate |
| 📱 | **Buyer verification** | Scan the QR on any phone: artisan, village, making process, original photo, creation journey |
| 🎨 | **Artisan profiles** | Every artisan’s certified works, days of handwork and buyer verifications |
| 🚩 | **Fake-listing register** | Buyers report fakes by marketplace so platforms can act |
| 🖨️ | **Printable tags** | Branded QR tags ready to attach to products |
| 🗣️ | **Marathi · Hindi · English** | Whole interface translated; artisans register by voice |
| 🧩 | **Chrome extension** | Right-click any product image on a shopping site to check it |

## Repository layout

```
srijan/
├── index.html              ← the live web app (GitHub Pages), built from web/src
├── web/src/                ← web app source: app.js, i18n.js, theme.css, body.tpl.html, build.py
├── backend/                ← Python FastAPI server version (API for marketplaces)
├── extension/              ← Chrome extension: right-click → check image
├── ml/                     ← model fine-tuning script + Google Colab notebook
├── firebase/               ← Realtime Database security rules (add-only registry)
├── scripts/                ← demo-data generators for the backend
├── docs/                   ← architecture, problem data, trust score, demo script, judge Q&A
└── submission/             ← pitch deck and submission files
```

## Tech stack (100% free and open source)
**Web:** HTML, CSS, JavaScript · Transformers.js (ONNX AI model in the browser) · Web Crypto (Ed25519) · Web Speech API · qrcode-generator · jsQR
**Data:** Firebase Realtime Database with add-only security rules · **Hosting:** GitHub Pages
**Backend:** Python · FastAPI · SQLite · Pillow · ImageHash · cryptography · Hugging Face Transformers
**ML:** Swin Transformer AI-image detector, fine-tuned on Google Colab

## Run it

**Web app:** open `index.html` in Chrome, or visit the [live demo](https://duparesujal558-ui.github.io/srijan/).
To rebuild after editing the source: `cd web/src && python build.py`

**Backend (optional server version):**
```bash
cd backend
pip install -r requirements.txt
uvicorn app:app --port 8000        # open http://localhost:8000
```
Demo data: `python scripts/make_demo_images.py && python scripts/seed_demo.py`

**Chrome extension:** `chrome://extensions` → Developer mode → *Load unpacked* → select `extension/`.

## Team Hidden Heroes
| Name | Role |
|---|---|
| [Gaytri Kapase] | Team Lead · AI / ML |
| [Shubham Reddy] | Full-stack & Firebase |
| [Sujal Dupare] | UI / UX, Languages & Field Pilot |

## License
MIT. See [LICENSE](LICENSE). Bundled: qrcode-generator (MIT, Kazuhiko Arase).
