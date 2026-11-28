# Web app source

The live site is the single file `../index.html`, built from these sources:

| File | Contents |
|---|---|
| `app.js` | Detection (AI model, forensics, pHash), certificates (Ed25519), Trust Score, profiles, reports, QR scanner, Firebase sync |
| `i18n.js` | English, Marathi and Hindi text |
| `theme.css` | Styles matching the Srijan logo |
| `body.tpl.html` | Page markup |
| `vendor/qrcode.js` | qrcode-generator 1.4.4 (MIT) |
| `build.py` | Bundles everything into `../index.html` |

Rebuild: `python build.py`
