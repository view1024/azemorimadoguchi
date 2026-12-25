# 写真がない場所の絵を「想像して」作る：写真の空と山（背景の板）に、建物などを大きな絵で描き重ね、
# 全体を写真と同じ変換（scene2px）にかけてドット絵にする。描いた物と写真が同じ色のまとまり方になるので混ざって見える
import sys, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, __file__.rsplit('/', 1)[0])
import scene2px
SRC = '/home/claude/azemori/assets/scenes_src/'
W, H = 960, 800

def plate(n, y0f, y1f, x0f=0.0, x1f=1.0):
    """写真の一部（空と山）を切り出して W×H に広げる"""
    im = Image.open(SRC + f'p{n}.jpg').convert('RGB'); w, h = im.size
    return im.crop((int(w * x0f), int(h * y0f), int(w * x1f), int(h * y1f))).resize((W, H), Image.LANCZOS)

def noise(w, h, scale, seed):
    rng = np.random.default_rng(seed); a = rng.random((h // scale + 2, w // scale + 2)).astype(np.float32)
    return cv2.resize(a, (w, h), interpolation=cv2.INTER_CUBIC)[:h, :w]

def textured(size, base, var, scale, seed):
    """色に揺らぎをつけた板（砂利・土・木肌など）"""
    w, h = size; n = noise(w, h, scale, seed) * 0.6 + noise(w, h, max(2, scale // 4), seed + 1) * 0.4
    a = np.array(base, np.float32)[None, None, :] * (1 - var / 2 + var * n[..., None])
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def paste_tex(img, poly, tex):
    m = Image.new('L', img.size, 0); ImageDraw.Draw(m).polygon(poly, fill=255); img.paste(tex, (0, 0), m)

def cedar(d, x, yb, h, w, col=(28, 52, 36), lit=(52, 84, 52)):
    for k in range(9):   # 段になった枝
        t = k / 9; y = yb - h + t * h * 0.95; ww = w * (0.2 + t * 0.8)
        d.polygon([(x, y - h * 0.08), (x - ww / 2, y + h * 0.12), (x + ww / 2, y + h * 0.12)], fill=col)
        d.polygon([(x, y - h * 0.08), (x - ww / 2, y + h * 0.12), (x - ww * 0.05, y + h * 0.1)], fill=lit)
    d.rectangle((x - w * 0.04, yb - h * 0.1, x + w * 0.04, yb), fill=(60, 40, 30))

def layer():
    return Image.new('RGBA', (W, H), (0, 0, 0, 0))

def finish(lay, seed, light=0.28, grain=0.18, blur=0.9):
    """描いた物を写真らしく：左から光（右へ暗く）、上から光（下へ少し暗く）、細かいざらつき、わずかなぼけ"""
    a = np.asarray(lay).astype(np.float32); al = a[..., 3:4] / 255
    ys, xs = np.nonzero(a[..., 3] > 0)
    if len(xs) == 0: return lay
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    gx = np.zeros((H, W), np.float32); gx[:, x0:x1] = np.linspace(1 + light / 2, 1 - light / 2, x1 - x0)[None, :]
    gy = np.ones((H, W), np.float32); gy[y0:y1, :] = np.linspace(1.05, 0.9, y1 - y0)[:, None]
    n = noise(W, H, 3, seed) * 0.5 + noise(W, H, 12, seed + 7) * 0.5
    f = gx * gy * (1 - grain / 2 + grain * n)
    a[..., :3] = np.clip(a[..., :3] * f[..., None], 0, 255)
    out = Image.fromarray(a.astype(np.uint8), 'RGBA')
    return out.filter(ImageFilter.GaussianBlur(blur)) if blur else out

def drop_shadow(img, lay, dx, dy, alpha=110, blur=6):
    m = lay.split()[3].point(lambda v: alpha if v > 0 else 0)
    sh = Image.new('L', (W, H), 0); sh.paste(m, (dx, dy))
    sh = sh.filter(ImageFilter.GaussianBlur(blur))
    return Image.composite(Image.new('RGB', (W, H), (40, 38, 34)), img, sh)

def photo_patch(n, box, size):
    im = Image.open(SRC + f'p{n}.jpg').convert('RGB'); w, h = im.size
    x0, y0, x1, y1 = box
    return im.crop((int(w * x0), int(h * y0), int(w * x1), int(h * y1))).resize(size, Image.LANCZOS)

def shrine_summer(out):
    img = plate('11', 0.0, 0.40)                       # 夏の青空と山
    gy = int(H * 0.60)
    # 鎮守の森：写真の木々をそのまま大きく（社のうしろ）
    forest = photo_patch('08', (0.0, 0.53, 0.82, 0.62), (W, int(H * 0.36)))
    fm = Image.new('L', forest.size, 0); fd = ImageDraw.Draw(fm)
    pts = [(0, forest.size[1])] + [(x, int(forest.size[1] * (0.05 + 0.25 * abs(np.sin(x / 140.0)) + 0.1 * np.sin(x / 37.0)))) for x in range(0, W + 1, 20)] + [(W, forest.size[1])]
    fd.polygon(pts, fill=255); img.paste(forest, (0, gy - forest.size[1] + 10), fm.filter(ImageFilter.GaussianBlur(2)))
    # 境内：砂利（奥ほど細かい）
    g = textured((W, H), (192, 182, 158), 0.32, 10, 3); g2 = textured((W, H), (192, 182, 158), 0.4, 3, 4)
    gm = Image.new('L', (W, H), 0); ImageDraw.Draw(gm).rectangle((0, gy, W, H), fill=255)
    img.paste(Image.blend(g, g2, 0.5), (0, 0), gm)
    a = np.asarray(img).astype(np.float32); yy, xx = np.mgrid[0:H, 0:W]
    v = np.where(yy > gy, 1 - 0.32 * np.clip(1 - (yy - gy) / 60, 0, 1) - 0.25 * (np.abs(xx - W / 2) / (W / 2)) ** 2, 1)   # 森のきわの陰と、左右の暗がり
    img = Image.fromarray(np.clip(a * v[..., None], 0, 255).astype(np.uint8))
    tuft = photo_patch('15', (0.15, 0.75, 0.95, 1.0), (W, int(H * 0.12)))   # 森のきわの下草（写真から）
    tm = Image.new('L', tuft.size, 0); ImageDraw.Draw(tm).polygon([(0, tuft.size[1])] + [(x, int(tuft.size[1] * (0.3 + 0.5 * abs(np.sin(x / 53.0))))) for x in range(0, W + 1, 16)] + [(W, tuft.size[1])], fill=255)
    img.paste(tuft, (0, gy - int(tuft.size[1] * 0.55)), tm.filter(ImageFilter.GaussianBlur(3)))
    # 社
    L = layer(); d = ImageDraw.Draw(L)
    hx0, hx1, hy = W * 0.36, W * 0.64, gy - 92
    d.polygon([(hx0 - 30, hy + 30), (W / 2, hy - 44), (hx1 + 30, hy + 30)], fill=(84, 132, 116, 255))
    d.polygon([(hx0 - 30, hy + 30), (W / 2, hy - 44), (W / 2, hy + 30)], fill=(112, 166, 146, 255))
    d.rectangle((hx0 - 36, hy + 27, hx1 + 36, hy + 38), fill=(52, 84, 74, 255))
    d.rectangle((hx0, hy + 38, hx1, gy), fill=(118, 80, 50, 255))
    for x in np.linspace(hx0 + 6, hx1 - 14, 6): d.rectangle((x, hy + 38, x + 8, gy), fill=(78, 50, 32, 255))
    d.rectangle((hx0 + 26, hy + 46, hx1 - 26, hy + 64), fill=(238, 234, 224, 255)); d.rectangle((hx0 + 26, hy + 46, hx1 - 26, hy + 50), fill=(122, 74, 120, 255))
    d.rectangle((hx0 - 14, gy - 2, hx1 + 14, gy + 10), fill=(168, 162, 150, 255))
    L = finish(L, 11); img = drop_shadow(img, L, 10, 6, 70, 5); img.paste(L, (0, 0), L)
    # 石だたみ（社から手前へ）
    pv = textured((W, H), (150, 146, 136), 0.3, 18, 5); pm = Image.new('L', (W, H), 0)
    ImageDraw.Draw(pm).polygon([(W * 0.46, gy + 10), (W * 0.54, gy + 10), (W * 0.68, H), (W * 0.32, H)], fill=255); img.paste(pv, (0, 0), pm)
    d0 = ImageDraw.Draw(img)
    for k in range(10):
        t = ((k + 1) / 11) ** 1.5; y = gy + 10 + (H - gy - 10) * t; d0.line([(W * (0.46 - 0.14 * t), y), (W * (0.54 + 0.14 * t), y)], fill=(112, 106, 98), width=2)
    # 鳥居：中ほどの距離に
    T = layer(); d = ImageDraw.Draw(T)
    tx0, tx1, ty0, ty1 = W * 0.27, W * 0.73, H * 0.33, H * 0.86
    red, redd, blk = (204, 66, 44, 255), (150, 42, 30, 255), (36, 32, 32, 255)
    for x in (tx0 + 50, tx1 - 50): d.rectangle((x - 15, ty0 + 30, x + 15, ty1), fill=red)
    d.polygon([(tx0 - 26, ty0), (tx1 + 26, ty0), (tx1 + 8, ty0 + 20), (tx0 - 8, ty0 + 20)], fill=blk)
    d.rectangle((tx0, ty0 + 20, tx1, ty0 + 31), fill=red)
    d.rectangle((tx0 + 26, ty0 + 70, tx1 - 26, ty0 + 84), fill=red)
    d.rectangle((W / 2 - 11, ty0 + 31, W / 2 + 11, ty0 + 70), fill=redd)
    for x in (tx0 + 50, tx1 - 50): d.rectangle((x - 20, ty1 - 22, x + 20, ty1), fill=blk)
    T = finish(T, 21, light=0.45); img = drop_shadow(img, T, 40, 14, 90, 7); img.paste(T, (0, 0), T)
    # 石灯籠と、手前の木の葉（写真から）
    G = layer(); d = ImageDraw.Draw(G)
    for x in (W * 0.13, W * 0.87):
        stn = (146, 142, 132, 255)
        d.rectangle((x - 14, H * 0.74, x + 14, H * 0.93), fill=stn); d.rectangle((x - 28, H * 0.71, x + 28, H * 0.745), fill=stn)
        d.rectangle((x - 20, H * 0.63, x + 20, H * 0.71), fill=stn); d.rectangle((x - 9, H * 0.65, x + 9, H * 0.69), fill=(60, 52, 40, 255))
        d.polygon([(x - 36, H * 0.635), (x, H * 0.585), (x + 36, H * 0.635)], fill=(120, 116, 108, 255)); d.rectangle((x - 22, H * 0.93, x + 22, H * 0.95), fill=(120, 116, 108, 255))
    G = finish(G, 31, light=0.5, grain=0.3); img = drop_shadow(img, G, 26, 10, 90, 6); img.paste(G, (0, 0), G)
    leaves = photo_patch('10', (0.0, 0.62, 0.45, 0.9), (int(W * 0.34), int(H * 0.3)))
    lm = Image.new('L', leaves.size, 0); ImageDraw.Draw(lm).polygon([(0, leaves.size[1]), (0, leaves.size[1] * 0.25), (leaves.size[0] * 0.5, leaves.size[1] * 0.05), (leaves.size[0], leaves.size[1] * 0.55), (leaves.size[0], leaves.size[1])], fill=255)
    img.paste(leaves, (-20, H - leaves.size[1]), lm.filter(ImageFilter.GaussianBlur(6)))
    # 夏の午後の光：全体を少し暖かく、空気のかすみ
    a = np.asarray(img).astype(np.float32); a = a * np.array([1.03, 1.0, 0.95]); img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    img.save('/tmp/sc/_shrine_hi.jpg', quality=95)
    scene2px.convert('/tmp/sc/_shrine_hi.jpg', out, fy=0.5)

if __name__ == '__main__':
    shrine_summer(sys.argv[1] if len(sys.argv) > 1 else '/tmp/sc/shrine.png')
