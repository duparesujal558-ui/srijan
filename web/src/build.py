import os, re
os.chdir(os.path.dirname(os.path.abspath(__file__)))
css=open('theme.css').read()
body=open('body.tpl.html').read().replace('{LOGO}',open('logo.b64').read())
qr=open('vendor/qrcode.js').read(); i18n=open('i18n.js').read(); app=open('app.js').read(); mark=open('mark.b64').read()
html=f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Srijan — Art Authenticity Intelligence</title>
<link rel="icon" type="image/png" href="data:image/png;base64,{mark}">
<meta name="description" content="Srijan: AI fake detection and tamper-proof digital certificates for genuine Indian handicrafts. Team Hidden Heroes, Avishkaar 2026.">
<meta name="theme-color" content="#06040d">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:wght@600;700&family=DM+Sans:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@400;600;700&display=swap">
<style>
{css}
html[lang=mr] body,html[lang=hi] body{{font-family:'DM Sans','Noto Sans Devanagari',system-ui,sans-serif}}
</style>
</head>
<body>
{body}
<script>
/* qrcode-generator 1.4.4 (MIT License, Kazuhiko Arase) */
{qr}
</script>
<script>
{i18n}
</script>
<script>
{app}
</script>
</body>
</html>
'''
open(os.path.join('..','..','index.html'),'w').write(html)
print(len(html)//1024,'KB', 'FIREBASE_CONFIG = {' in html)
