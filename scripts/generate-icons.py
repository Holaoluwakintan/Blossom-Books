#!/usr/bin/env python3
"""Generate Blossom Books lettermark icons + OG image into client/public.
Simple original mark: coral rounded square, cream serif "B", leaf dot.
Re-run after brand changes: python3 scripts/generate-icons.py
"""
from PIL import Image, ImageDraw, ImageFont
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "client", "public")
CORAL = (216, 117, 88)
CREAM = (251, 249, 246)
INK = (37, 37, 43)
SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

def icon(size):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    radius = int(size * 0.22)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=CORAL)
    font = ImageFont.truetype(SERIF, int(size * 0.62))
    d.text((size / 2, size / 2), "B", font=font, fill=CREAM, anchor="mm")
    # leaf dot
    r = size * 0.055
    cx, cy = size * 0.72, size * 0.24
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=CREAM)
    return img

os.makedirs(OUT, exist_ok=True)
for name, size in [("icon-192.png", 192), ("icon-512.png", 512),
                   ("apple-touch-icon.png", 180), ("favicon.png", 64)]:
    icon(size).save(os.path.join(OUT, name))

# OG image 1200x630
og = Image.new("RGB", (1200, 630), CREAM)
d = ImageDraw.Draw(og)
og.paste(icon(240), (90, 195), icon(240))
d.text((390, 250), "Blossom Books", font=ImageFont.truetype(SERIF, 84), fill=INK)
d.text((395, 360), "A community where Christian writers publish.",
       font=ImageFont.truetype(SANS, 34), fill=(95, 89, 92))
d.text((395, 412), "Books by many authors, hosted by Blossom.",
       font=ImageFont.truetype(SANS, 34), fill=(95, 89, 92))
og.save(os.path.join(OUT, "og.png"))
print("icons written to", os.path.normpath(OUT))
