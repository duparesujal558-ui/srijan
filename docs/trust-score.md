# Srijan Trust Score

An AI check alone can’t prove a physical item is handmade, so every certificate carries a transparent score
built from independent evidence. The score and its breakdown are **inside the signed certificate**, so they can’t be edited later.

| Part | Max | How it is earned |
|---|---|---|
| Artisan identity | 25 | Name + craft (10), village or district (5), bio of 10+ characters (5), phone on file (5) |
| Creation evidence | 30 | 10 per accepted stage photo: raw material, work in progress, finishing. A photo is **rejected** if it is the same image as the final photo (pHash distance ≤ 6) or carries AI-tool tags |
| Product details | 20 | Materials (5), making process of 20+ characters (10, or 5 if shorter), days to make (5) |
| Photo screening | 25 | 25 × (1 − risk ÷ 100) from the 3-layer check; 25 if the photo matches the artisan’s own certified work |

**Levels:** 80–100 High trust · 60–79 Medium trust · below 60 Low trust.

> The score reflects the evidence submitted and checked. It is not absolute proof that a product is genuine.

Code: `computeTrust()` and `screenEvidence()` in [`web/src/app.js`](../web/src/app.js).
