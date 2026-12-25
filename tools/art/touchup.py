# ドット絵の仕上げ：変換で消えた細かい目印を一画素ずつ描き足す
import sys, numpy as np, cv2
from PIL import Image
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from deform import landmarks, warp_pt
W, H, S = 96, 120, 6
def eyes_px(src_path, head=0.10):
    src = cv2.cvtColor(cv2.imread(src_path), cv2.COLOR_BGR2RGB); h, w = src.shape[:2]
    if h / w > H / W: nh = int(w * H / W); y0 = (h - nh) // 2; src = src[y0:y0 + nh]
    src = cv2.resize(src, (W * S, H * S), interpolation=cv2.INTER_AREA); _, p = landmarks(src)
    io = np.linalg.norm(p[1] - p[0]); eC = (p[0] + p[1]) / 2; mC = (p[3] + p[4]) / 2; hc = ((eC[0] + mC[0]) / 2, eC[1] - io * 0.35)
    q = [warp_pt(x, y, hc[0], hc[1], io * 2.6, head) for x, y in p]
    return [(x / S, y / S) for x, y in q]
def glasses(img, P, col=(84, 72, 64), hi=(226, 232, 238)):
    a = np.array(img); (x0, y0), (x1, y1) = P[0], P[1]; io = x1 - x0; rw, rh = int(round(io * 0.27)), max(2, int(round(io * 0.15)))
    for cx, cy in ((x0, y0), (x1, y1)):
        cx, cy = int(round(cx)), int(round(cy + 0.5))
        for x in range(cx - rw + 1, cx + rw): a[cy - rh, x, :3] = col; a[cy + rh, x, :3] = col
        for y in range(cy - rh + 1, cy + rh): a[y, cx - rw, :3] = col; a[y, cx + rw, :3] = col
        a[cy - rh + 1, cx - rw + 1, :3] = hi
    yb = int(round((y0 + y1) / 2 - 0.5)); xa, xb = int(round(x0)) + rw + 1, int(round(x1)) - rw - 1
    for x in range(xa, xb + 1): a[yb, x, :3] = col
    return Image.fromarray(a)
def dots(img, region_top, region_bot, hue_ok, white=(232, 236, 240)):
    a = np.array(img); rgb = a[..., :3].astype(int)
    for y in range(region_top, region_bot):
        for x in range(1, W - 1):
            if a[y, x, 3] == 0: continue
            if not hue_ok(rgb[y, x]): continue
            # まわりも同じ布であること（ふちには打たない）
            if not all(a[y + dy, x + dx, 3] and hue_ok(rgb[y + dy, x + dx]) for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0))): continue
            if (x + (y // 3) * 2) % 4 == 0 and y % 3 == 0: a[y, x, :3] = white
    return Image.fromarray(a)
if __name__ == '__main__':
    base = '/home/claude/azemori/assets/'
    P = eyes_px(base + 'faces_src/coop.jpg'); print('coop eyes', P[:2])
    glasses(Image.open(base + 'faces_dot/coop.png').convert('RGBA'), P).save(base + 'faces_dot/coop.png')
    Py = eyes_px(base + 'faces_src/young.jpg'); top = int(Py[0][1] - 30); bot = int(Py[0][1] - 4)
    navy = lambda c: c[2] > c[0] + 12 and c[2] > c[1] + 4 and sum(c) < 400
    dots(Image.open(base + 'faces_dot/young.png').convert('RGBA'), max(1, top), bot, navy).save(base + 'faces_dot/young.png')
