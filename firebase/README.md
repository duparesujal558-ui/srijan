# Firebase registry rules

`database.rules.json` makes the shared registry **add-only**:
- artisans, products, certificates and reports can be created but never edited or deleted;
- scan counts can only go up by one;
- photo sizes are capped.

Apply: Firebase console → Realtime Database → **Rules** → paste the file → **Publish**.
