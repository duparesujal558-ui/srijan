# Architecture

## User-side flow

```mermaid
flowchart LR
  subgraph Artisan
    A1[Speaks name in Marathi / Hindi] --> A2[Uploads final photo + stage photos]
    A2 --> A3[Gets signed QR certificate + Trust Score]
    A3 --> A4[Prints QR tag]
  end
  subgraph Buyer
    B1[Scans QR on tag] --> B2[Signature checked] --> B3[Sees artisan, origin, original photo, creation journey]
  end
  subgraph Anyone
    C1[Uploads a listing photo] --> C2[3-layer check] --> C3[Verdict + risk score] --> C4[Reports fake]
  end
  A4 -. tag on product .-> B1
```

## Technical flow

```mermaid
flowchart TB
  P[Listing / product photo] --> M[Layer 1: AI model<br/>Swin Transformer, ONNX, in browser]
  P --> F[Layer 2: File forensics<br/>AI-tool tags, C2PA, camera EXIF]
  P --> H[Layer 3: pHash<br/>32x32 grey → DCT → 64-bit hash]
  H --> R[(Firebase registry<br/>certified photos)]
  M --> S[Weighted risk score]
  F --> S
  R --> S
  S --> V{Verdict}
  V --> V1[Verified artisan]
  V --> V2[Genuine photo]
  V --> V3[Suspicious]
  V --> V4[Likely AI-generated]
  V --> V5[Stolen artisan photo]

  subgraph Certify
    E[Stage photos] --> T[Trust Score 0-100]
    S --> T
    T --> J[Canonical JSON: product, artisan, origin,<br/>photo SHA-256 + pHash, trust]
    J --> K[Ed25519 signature<br/>Web Crypto]
    K --> Q[QR code → verify link]
    K --> R
  end
```

## Components

| Component | File(s) | Notes |
|---|---|---|
| Web app | `web/src/app.js` | Detection, certificates, trust score, profiles, reports, scanner |
| Languages | `web/src/i18n.js` | English, Marathi, Hindi |
| Styles | `web/src/theme.css` | Brand theme matching the Srijan logo |
| Build | `web/src/build.py` | Bundles everything into one `index.html` for GitHub Pages |
| Registry | Firebase Realtime Database | Rules in `firebase/database.rules.json`: records can be added, never edited or deleted |
| Server version | `backend/` | Same detection + certificates as a FastAPI service with SQLite, for marketplace integration |
| Extension | `extension/` | Sends a right-clicked image URL to the backend `/api/check-url` |
| Model training | `ml/` | Fine-tunes the detector on Indian handicraft photos on free Colab |

## Security model
- Certificates are **Ed25519-signed** canonical JSON. Changing any field (title, artisan, photo hash, trust score) breaks the signature, and the buyer page shows *Certificate INVALID*.
- The certificate is **bound to the original photo** (SHA-256 + perceptual hash), so it can’t be reused for another product.
- A **copied QR label** shows the buyer the original artisan photo, which won’t match the fake item.
- The shared registry is **add-only**: security rules reject edits and deletes; scan counts can only go up by one.
- The QR link carries the signed certificate itself, so verification works even offline from the registry.
