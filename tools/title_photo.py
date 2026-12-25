"""実際の小谷の写真（Kaz さん提供）を、ゲームと同じ58色のドット絵にする → assets/title_odani.png
使い方: python3 -I tools/title_photo.py assets/ref/odani_photo_1.webp assets/title_odani.png
写真そのものは載せず、横200ドットに縮めて58色に減らしたものだけを使う。上の数段は空の色へ溶かす（空を足して縦長の画面に合わせるため）"""
import sys, re
from PIL import Image, ImageEnhance
src, dst = sys.argv[1], sys.argv[2]
HEX = re.findall(r"'(#[0-9a-f]{6})'", open('src/pixel.js', encoding='utf8').read().split('const HEX = [')[1].split('];')[0])
PAL = [tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) for h in HEX]
def nearest(r, g, b):
    best, bd = 0, 1e18
    for i, (cr, cg, cb) in enumerate(PAL):
        rm = (r + cr) / 2; dr, dg, db = r - cr, g - cg, b - cb
        d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db
        if d < bd: bd, best = d, i
    return PAL[best]
BAYER = [(v / 16 - 0.5) for v in [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]]
im = Image.open(src).convert('RGB')
W0, H0 = im.size
x0, x1 = int(W0 * 0.30), int(W0 * 0.685)          # 夕日から川までを縦長に切り出す
im = im.crop((x0, 0, x1, H0))
LW = 200; LH = round(im.height * LW / im.width)
im = im.resize((LW, LH), Image.LANCZOS)
im = ImageEnhance.Contrast(im).enhance(1.28); im = ImageEnhance.Color(im).enhance(1.25)
px = im.load()
sky = tuple(sum(px[x, 0][k] for x in range(LW)) // LW for k in range(3))
FADE = 18
out = Image.new('RGB', (LW, LH)); op = out.load()
for y in range(LH):
    for x in range(LW):
        r, g, b = px[x, y]
        if y < FADE:   # 上の端は空の色へ
            t = 1 - y / FADE; r = r + (sky[0] - r) * t; g = g + (sky[1] - g) * t; b = b + (sky[2] - b) * t
        d = BAYER[(y & 3) * 4 + (x & 3)] * 8
        op[x, y] = nearest(max(0, min(255, r + d)), max(0, min(255, g + d)), max(0, min(255, b + d)))
out.save(dst, optimize=False)
print(LW, LH, 'sky', '#%02x%02x%02x' % sky)
