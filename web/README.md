# Web app source

The live site is the single file `../../index.html` (GitHub Pages), bundled from these sources by `build.py`.

| File | Contents |
|---|---|
| `core.js` | Detection engine (AI model via Transformers.js, file forensics, perceptual hash), Ed25519 signing, Trust Score, evidence screening, Firebase connection, demo samples |
| `crafts.js` | The six crafts (Warli, Paithani, Bidriware, Kolhapuri, Bamboo, Handloom) with original SVG illustrations |
| `shell.js` | Router, navigation, accounts & admin roles, approvals, QR scanner, printable tags, shared widgets |
| `pages-public.js` | Home (sections A–J), Explore Crafts, About |
| `pages-verify.js` | Artwork Verification, Verification Results, Product Passport, Digital Certificate |
| `pages-artisan.js` | Artisan Registration, Directory & Profiles, Artisan Dashboard, Login / Register |
| `pages-admin.js` | Admin Dashboard: overview analytics, artisan & product approvals, counterfeit reports |
| `i18n_base.js`, `i18n_en.js`, `i18n_mr.js`, `i18n_hi.js` | English, Marathi and Hindi text |
| `theme.css` | Design system: ivory / forest green / antique gold, Playfair Display + Inter |
| `body.tpl.html` | Header, footer and page shell |
| `vendor/qrcode.js` | qrcode-generator 1.4.4 (MIT) |

Rebuild after editing: `python build.py`

## Pages (hash routes)
`#/` home · `#/crafts` · `#/crafts/<craft>` · `#/verify` · `#/result` · `#/register` · `#/artisans` · `#/artisans/<id>` ·
`#/dashboard` · `#/passport` · `#/passport/<SRJ-id>` · `#/certificate/<SRJ-id>` · `#/admin` · `#/about` · `#/login`.
QR codes printed by earlier versions (`#v=…`) and old profile links (`#a=…`) still work.

## Craft photos
The craft cards use original drawings. To show real photographs, put them in `photos/` next to `index.html`
(`photos/warli.jpg`, `photos/paithani.jpg`, …) and list the keys in `CRAFT_PHOTOS` at the top of `crafts.js`.
Use only photos you took or have permission to use.
