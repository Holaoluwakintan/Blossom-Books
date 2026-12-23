#!/usr/bin/env python3
"""Generate Blossom Books mobile assets into mobile/assets/.

Same original lettermark as the web icons (scripts/generate-icons.py):
coral field, cream serif "B", leaf dot. Mobile variants:
  icon.png           1024x1024 full-bleed (iOS/Android store icon, no alpha)
  adaptive-icon.png  1024x1024 transparent foreground, mark inside the
                     Android adaptive safe zone (background colour is set
                     in app.json)
  splash.png         1242x2436 cream splash with centred mark + wordmark
  favicon.png        64x64 for Expo web

Re-run after brand changes: python3 mobile/scripts/generate-assets.py
Requires Pillow.
"""
from PIL import Image, ImageDraw, ImageFont
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "assets")
CORAL = (216, 117, 88)
CREAM = (251, 249, 246)
INK = (37, 37, 43)
SERIF = "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"
SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def draw_mark(d, cx, cy, size, fg=CREAM):
    """Serif B + leaf dot centred at (cx, cy); size = nominal mark size."""
    font = ImageFont.truetype(SERIF, int(size * 0.78))
    d.text((cx, cy), "B", font=font, fill=fg, anchor="mm")
    r = size * 0.07
    lx, ly = cx + size * 0.30, cy - size * 0.34
    d.ellipse([lx - r, ly - r, lx + r, ly + r], fill=fg)


os.makedirs(OUT, exist_ok=True)

# Store icon: full-bleed coral, no transparency, no rounded corners
# (the OS applies its own mask).
icon = Image.new("RGB", (1024, 1024), CORAL)
draw_mark(ImageDraw.Draw(icon), 512, 512, 760)
icon.save(os.path.join(OUT, "icon.png"))

# Adaptive foreground: transparent, mark within the central safe zone
# (~66% of the canvas survives every mask shape).
adaptive = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
draw_mark(ImageDraw.Draw(adaptive), 512, 512, 560)
adaptive.save(os.path.join(OUT, "adaptive-icon.png"))

# Splash: cream field, coral rounded-square mark, wordmark under it.
splash = Image.new("RGB", (1242, 2436), CREAM)
d = ImageDraw.Draw(splash)
box = 420
x0, y0 = (1242 - box) // 2, 760
d.rounded_rectangle([x0, y0, x0 + box, y0 + box], radius=int(box * 0.22), fill=CORAL)
draw_mark(d, 1242 / 2, y0 + box / 2, 320)
d.text((1242 / 2, y0 + box + 150), "Blossom Books",
       font=ImageFont.truetype(SERIF, 92), fill=INK, anchor="mm")
d.text((1242 / 2, y0 + box + 250), "A community where Christian writers publish",
       font=ImageFont.truetype(SANS, 40), fill=(95, 89, 92), anchor="mm")
splash.save(os.path.join(OUT, "splash.png"))

# Favicon (Expo web).
favicon = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
d = ImageDraw.Draw(favicon)
d.rounded_rectangle([0, 0, 63, 63], radius=14, fill=CORAL)
draw_mark(d, 32, 32, 46)
favicon.save(os.path.join(OUT, "favicon.png"))

print("mobile assets written to", os.path.normpath(OUT))
