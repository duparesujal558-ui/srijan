"""Create demo images for testing the three detection layers.

  genuine_paithani.jpg  - "camera" photo with phone EXIF (stands in for an artisan's real photo)
  stolen_copy.jpg       - same photo resized + recompressed (what a fake seller re-uploads)
  ai_generated.png      - image carrying Stable Diffusion generation settings

For the real demo, replace these with actual photos your team takes.
Usage: python make_demo_images.py [output_dir]
"""
import math
import os
import random
import sys

from PIL import Image, ImageDraw, PngImagePlugin

out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "demo_images")
os.makedirs(out, exist_ok=True)
random.seed(7)


def motif(w=900, h=700, base=(120, 20, 60), accent=(230, 170, 40)):
    img = Image.new("RGB", (w, h), base)
    d = ImageDraw.Draw(img)
    for y in range(0, h, 70):  # zari border bands
        d.rectangle([0, y, w, y + 12], fill=accent)
    for i in range(18):  # peacock-like motifs
        cx, cy, r = random.randint(60, w - 60), random.randint(60, h - 60), random.randint(25, 55)
        for k in range(12):
            a = k * math.pi / 6
            d.ellipse([cx + r * math.cos(a) - 8, cy + r * math.sin(a) - 8, cx + r * math.cos(a) + 8, cy + r * math.sin(a) + 8], fill=(20, 110, 90))
        d.ellipse([cx - r / 2, cy - r / 2, cx + r / 2, cy + r / 2], outline=accent, width=4)
    for _ in range(9000):  # sensor-like noise
        x, y = random.randrange(w), random.randrange(h)
        p = img.getpixel((x, y))
        img.putpixel((x, y), tuple(max(0, min(255, c + random.randint(-18, 18))) for c in p))
    return img


genuine = motif()
exif = Image.Exif()
exif[0x010F] = "Xiaomi"           # Make
exif[0x0110] = "Redmi Note 13"    # Model
genuine.save(os.path.join(out, "genuine_paithani.jpg"), quality=92, exif=exif)

stolen = genuine.resize((640, 498)).crop((10, 10, 630, 488))
stolen.save(os.path.join(out, "stolen_copy.jpg"), quality=70)  # marketplaces strip EXIF

ai = motif(base=(40, 30, 110), accent=(250, 200, 90))
meta = PngImagePlugin.PngInfo()
meta.add_text("parameters", "handmade paithani silk saree, peacock motif, product photo\nSteps: 30, Sampler: DPM++ 2M, Model: sdxl_base_1.0")
ai.save(os.path.join(out, "ai_generated.png"), pnginfo=meta)

print("Demo images written to", os.path.abspath(out))
