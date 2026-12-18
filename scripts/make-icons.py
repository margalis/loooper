#!/usr/bin/env python3
"""Generate PWA icons (a looping ring with an arrow head). Run: python3 scripts/make-icons.py"""
import math, os
from PIL import Image, ImageDraw

BG, ACCENT, TEXT = (20, 18, 28), (182, 156, 255), (236, 232, 247)  # colours from src/style.css
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "icons")
S = 4  # supersampling

def draw(size, safe):
    """safe = fraction of the canvas the artwork may use (maskable icons need ~0.6)."""
    n = size * S
    im = Image.new("RGB", (n, n), BG)
    d = ImageDraw.Draw(im)
    c = n / 2
    r = n * safe / 2 * 0.85
    w = n * safe * 0.11
    # open ring: gap at the top right, like a loop
    box = [c - r, c - r, c + r, c + r]
    d.arc(box, start=-60, end=270, fill=ACCENT, width=int(w))
    # arrow head at the end of the arc (angle -60 deg)
    a = math.radians(-60)
    px, py = c + r * math.cos(a), c + r * math.sin(a)
    t = (-math.sin(a), math.cos(a))  # tangent direction
    nrm = (math.cos(a), math.sin(a))
    L, W = w * 1.8, w * 1.6
    tip = (px + t[0] * L, py + t[1] * L)
    p1 = (px + nrm[0] * W, py + nrm[1] * W)
    p2 = (px - nrm[0] * W, py - nrm[1] * W)
    d.polygon([tip, p1, p2], fill=ACCENT)
    # centre dot
    dr = r * 0.22
    d.ellipse([c - dr, c - dr, c + dr, c + dr], fill=TEXT)
    return im.resize((size, size), Image.LANCZOS)

os.makedirs(OUT, exist_ok=True)
draw(192, 0.9).save(os.path.join(OUT, "icon-192.png"))
draw(512, 0.9).save(os.path.join(OUT, "icon-512.png"))
draw(512, 0.62).save(os.path.join(OUT, "icon-maskable-512.png"))
draw(180, 0.8).save(os.path.join(OUT, "apple-touch-icon.png"))
print("icons written to", os.path.abspath(OUT))
