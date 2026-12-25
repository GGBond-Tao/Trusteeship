# -*- coding: utf-8 -*-
"""Generate app icons with PIL."""
from PIL import Image, ImageDraw, ImageFont
import os, math

OUT = r"d:\PythonProject\pythonLianxi\ExamApp\app\icons"
os.makedirs(OUT, exist_ok=True)

def find_font(size):
    candidates = [
        r"C:\Windows\Fonts\msyhbd.ttc",
        r"C:\Windows\Fonts\msyh.ttc",
        r"C:\Windows\Fonts\simhei.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        r"C:\Windows\Fonts\arial.ttf",
    ]
    for p in candidates:
        if os.path.exists(p):
            try: return ImageFont.truetype(p, size)
            except: pass
    return ImageFont.load_default()

def lerp(a,b,t): return tuple(int(a[i]+(b[i]-a[i])*t) for i in range(3))

def make_icon(size, maskable=False):
    img = Image.new("RGB", (size,size))
    draw = ImageDraw.Draw(img)
    # gradient background
    c1 = (26,115,232)   # #1a73e8
    c2 = (106,92,255)   # #6a5cff
    for y in range(size):
        t = y/size
        col = lerp(c1,c2,t)
        draw.line([(0,y),(size,y)], fill=col)
    # central safe area (80%) for maskable
    pad = int(size*0.12) if maskable else 0
    # draw a rounded white rounded rect "card" behind text
    cx, cy = size//2, size//2
    # big stylized brackets / code symbol
    fsize = int(size*0.42)
    font = find_font(fsize)
    text = "Py"
    bbox = draw.textbbox((0,0), text, font=font)
    tw, th = bbox[2]-bbox[0], bbox[3]-bbox[1]
    tx = cx - tw//2 - bbox[0]
    ty = cy - th//2 - bbox[1]
    # subtle glow
    glow = Image.new("RGBA",(size,size),(0,0,0,0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([cx-size*0.34, cy-size*0.34, cx+size*0.34, cy+size*0.34], fill=(255,255,255,40))
    img = Image.alpha_composite(img.convert("RGBA"), glow)
    draw = ImageDraw.Draw(img)
    draw.text((tx,ty), text, font=font, fill=(255,255,255,255))
    # small terminal prompt decoration
    f2 = find_font(int(size*0.10))
    deco = ">>> "
    db = draw.textbbox((0,0), deco, font=f2)
    dw = db[2]-db[0]
    draw.text((cx-dw//2-db[0], int(size*0.73)-db[1]), deco, font=f2, fill=(255,255,255,210))
    img = img.convert("RGB")
    return img

for sz, name in [(180,"icon-180.png"),(192,"icon-192.png"),(512,"icon-512.png"),(1024,"icon-1024.png")]:
    make_icon(sz).save(os.path.join(OUT, name))
    print("wrote", name, sz)
# maskable variant 512
make_icon(512, maskable=True).save(os.path.join(OUT, "icon-maskable-512.png"))
# favicon 64
make_icon(64).save(os.path.join(OUT, "favicon.png"))
print("done")
