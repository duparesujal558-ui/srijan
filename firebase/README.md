# Firebase setup

The site uses the free **Spark** plan: Realtime Database + Authentication. No paid services are needed.

## 1 · Security rules
Firebase console → Realtime Database → **Rules** → paste `database.rules.json` → **Publish**.

What the rules enforce:
- **Add-only registry:** artisans, products, certificates and reports can be created but never edited or deleted.
- **Ownership:** an artisan profile created while signed in belongs to that account; only that account can add products for it.
- **Privacy:** artisan phone numbers can never be stored in the public registry.
- **Admin-only approvals:** `approvals/` and `reportStatus/` can only be written by accounts listed in `admins/`.
- `admins/` can only be changed from the Firebase console (`.write: false`).
- Scan counts can only go up by one; photo sizes are capped.

## 2 · Accounts (Login / Register)
Firebase console → Authentication → **Get started** → Sign-in method → enable **Email/Password**.
Also add your GitHub Pages domain (`duparesujal558-ui.github.io`) under Authentication → Settings → **Authorized domains**.

## 3 · Make yourself an administrator
1. Create an account on the site (Login / Register).
2. Open `#/admin` — it shows your **UID**.
3. Firebase console → Realtime Database → Data → under `srijan`, add `admins` → child key = your UID, value = `true` (boolean).
4. Reload `#/admin`.

## Why videos are links, not uploads
Firebase Storage now requires the paid Blaze plan, so the app stores compressed photos in the Realtime Database
and accepts **links** to making-of videos (YouTube, Google Drive). Video upload can be added later with Storage.

## Clean start before the demo (optional)
Data → hover `srijan` → delete. The site re-creates the two clearly labelled sample records on the next visit.
Older versions stored artisan phone numbers publicly; deleting `srijan` removes them.
