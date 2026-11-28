# Likely judge questions

**Can’t someone just copy the QR label?**
They can copy it, but the buyer page shows the original artisan’s photo and creation journey, which won’t match the fake item, and a high scan count raises a warning. Next step: NFC tags for high-value pieces.

**AI detectors make mistakes. How reliable is this?**
That’s why there are three independent layers (AI model, file forensics, photo registry) and why the signed certificate, not the detector, is the main proof. The detector only screens; the score is shown with its reasons.

**Can AI prove a physical product is handmade?**
No, and we don’t claim it does. That’s why Srijan asks for creation evidence (raw material, work in progress, finishing) and shows a transparent Trust Score instead of a yes/no answer.

**How do artisans with low digital literacy use it?**
The whole interface is in Marathi, Hindi and English, artisans register by speaking, and it works in any phone browser with no app install. In the pilot, cooperatives and volunteers help onboard.

**What stops someone from editing the database?**
Firebase security rules make the registry add-only: records can be created but never changed or deleted, and scan counts can only go up by one. Every certificate is also Ed25519-signed, so tampering is detected even without the database.

**How do you make money if it’s free for artisans?**
Marketplaces and exporters pay per listing check via the verification API, premium tamper-evident / NFC tags, and partnerships with government craft bodies, NGOs and CSR programmes.

**Why does the AI run in the browser?**
Zero server cost, works at scale for free, and photos never leave the user’s device during a check. A FastAPI server version (`backend/`) exists for marketplace integration.
