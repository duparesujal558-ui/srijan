"""Bundle the Srijan web app into one self-contained index.html (for GitHub Pages).
Run:  python build.py     (writes ../../index.html when run from web/src, or OUT env var)"""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get("OUT", os.path.join(HERE, "..", "..", "index.html"))
r = lambda n: open(os.path.join(HERE, n), encoding="utf-8").read()
logo, mark = r("logo.b64").strip(), r("mark.b64").strip()
JS = ["vendor/qrcode.js", "i18n_base.js", "i18n_en.js", "i18n_mr.js", "i18n_hi.js", "core.js", "crafts.js",
      "shell.js", "pages-public.js", "pages-verify.js", "pages-artisan.js", "pages-admin.js"]
body = r("body.tpl.html").replace("{MARK}", mark)
scripts = "\n".join(f"<script>\n/* ---- {n} ---- */\n{r(n)}\n</script>" for n in JS[:1])
app = "\n".join(f"/* ---- {n} ---- */\n{r(n)}" for n in JS[1:])
html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Srijan — Art Authenticity Intelligence</title>
<meta name="description" content="Srijan: discover, authenticate and protect India's handmade heritage with AI-assisted checks and digitally signed product passports.">
<meta name="theme-color" content="#202820">
<link rel="icon" href="data:image/jpeg;base64,{mark}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Noto+Sans+Devanagari:wght@400;500;600&display=swap">
<style>
{r("theme.css")}
</style>
</head>
<body>
{body}
{scripts}
<script>
const LOGO_B64 = "{logo}";
{app}
main();
</script>
</body>
</html>
"""
with open(OUT, "w", encoding="utf-8") as f:
    f.write(html)
print("wrote", os.path.abspath(OUT), len(html) // 1024, "KB")
