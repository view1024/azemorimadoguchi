# 実写の胸像 → 少しデフォルメしたドット絵（128×160）
# 1) 顔の目・鼻・口の位置を無料の顔検出モデル（YuNet）で取る
# 2) 頭を少し大きくゆがめる
# 3) 肌は数段の帯、それ以外は少ない色にまとめる（写真の細かい凹凸を消す）
# 4) 目と口はドット絵の描き方で描き直す（写真の目は使わない）
import sys, numpy as np, cv2
from PIL import Image, ImageEnhance
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from photo2px import cutout_ai, kmeans_palette
YUNET = '/home/claude/models/yunet.onnx'

def landmarks(rgb):
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR); h, w = bgr.shape[:2]
    d = cv2.FaceDetectorYN.create(YUNET, '', (w, h), 0.6); _, f = d.detect(bgr)
    f = f[0]; return f[:4], f[4:14].reshape(5, 2)   # 目（画面の左）, 目（右）, 鼻, 口の端（左）, 口の端（右）

def bulge(img, cx, cy, r, s):
    h, w = img.shape[:2]; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dx, dy = xx - cx, yy - cy; d2 = (dx * dx + dy * dy) / (r * r)
    f = np.where(d2 < 1, 1 - s * (1 - d2) ** 2, 1).astype(np.float32)
    return cv2.remap(img, (cx + dx * f).astype(np.float32), (cy + dy * f).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

def warp_pt(px, py, cx, cy, r, s):
    best, bd = (px, py), 1e9
    for t in np.linspace(0.7, 1.6, 300):
        qx, qy = cx + (px - cx) * t, cy + (py - cy) * t
        dx, dy = qx - cx, qy - cy; d2 = (dx * dx + dy * dy) / (r * r); f = 1 - s * (1 - d2) ** 2 if d2 < 1 else 1
        e = (cx + dx * f - px) ** 2 + (cy + dy * f - py) ** 2
        if e < bd: bd, best = e, (qx, qy)
    return best

LEVELS = {
    'weak':   dict(head=0.08, k=36, skin=6, eyeW=1.0),
    'mid':    dict(head=0.14, k=28, skin=5, eyeW=1.15),
    'strong': dict(head=0.20, k=22, skin=4, eyeW=1.35),
}
INK = np.array([24, 14, 18], np.uint8)

def convert(path, out, level='mid', age=40, smile=True, W=128, H=160):
    L = LEVELS[level]; S = 4
    src = cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2RGB)
    h, w = src.shape[:2]
    if h / w > H / W: nh = int(w * H / W); y0 = (h - nh) // 2; src = src[y0:y0 + nh]
    src = cv2.resize(src, (W * S, H * S), interpolation=cv2.INTER_AREA)
    a = cutout_ai(np.ascontiguousarray(src)).astype(np.float32)
    box, p = landmarks(src)
    eyeC = (p[0] + p[1]) / 2; io = np.linalg.norm(p[1] - p[0]); mouthC = (p[3] + p[4]) / 2
    hc = (eyeC[0] * 0.5 + mouthC[0] * 0.5, eyeC[1] - io * 0.35); R = io * 2.6
    rgba = bulge(np.dstack([src.astype(np.float32), a]), hc[0], hc[1], R, L['head'])
    P = [warp_pt(x, y, hc[0], hc[1], R, L['head']) for x, y in p]
    img = np.clip(rgba[..., :3], 0, 255).astype(np.uint8); al4 = rgba[..., 3]
    for _ in range(2): img = cv2.bilateralFilter(img, 9, 30, 7)
    img = np.asarray(ImageEnhance.Color(Image.fromarray(img)).enhance(1.12))
    s = cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA)
    al = cv2.resize(al4 / 255, (W, H), interpolation=cv2.INTER_AREA) > 0.5; al[-1, :] = al[-2, :]
    P = [(x / S, y / S) for x, y in P]; io_s = np.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1])
    # 肌の場所
    ycc = cv2.cvtColor(s, cv2.COLOR_RGB2YCrCb).astype(np.int32)
    Cr, Cb = ycc[..., 1], ycc[..., 2]
    tone = (Cr > 136) & (Cr < 180) & (Cb > 78) & (Cb < 124) & (Cr - Cb > 22) & al
    yy, xx = np.mgrid[0:H, 0:W]; ex, ey = (P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2
    my_ = (P[3][1] + P[4][1]) / 2
    face = (((xx - ex) / (io_s * 1.3)) ** 2 + ((yy - (ey + io_s * 0.5)) / (io_s * 1.55)) ** 2 < 1) & (yy > ey - io_s * 0.42)
    neck = (np.abs(xx - ex) < io_s * 0.75) & (yy > my_ + io_s * 0.4) & (yy < my_ + io_s * 2.2)
    skin = tone & (face | neck)
    # 肌の段：写真の肌の色をもとに、明るさで段を決める
    sk = s[skin].astype(np.float32); base = np.median(sk, axis=0)
    lum = s.astype(np.float32) @ np.array([0.3, 0.55, 0.15]); bl = np.median(lum[skin])
    n = L['skin']; ramp = [np.clip(base * (0.55 + 0.6 * i / (n - 1)) + np.array([8, 0, -6]) * (i - n / 2) * 0.6, 0, 255).astype(np.uint8) for i in range(n)]
    lv = np.clip(((lum / bl) - 0.55) / 0.6 * (n - 1) + 0.5, 0, n - 1).astype(int)
    q = np.zeros((H, W, 3), np.uint8)
    for i in range(n): q[skin & (lv == i)] = ramp[i]
    rest = al & ~skin; idx = np.where(rest.ravel())[0]
    lbl, pal = kmeans_palette(s.reshape(-1, 3)[idx], L['k']); qq = q.reshape(-1, 3); qq[idx] = pal[lbl]; q = qq.reshape(H, W, 3)
    # ── 目：ドット絵の目に描き直す
    ew = max(5, int(round(io_s * 0.36 * L['eyeW']))); old = age >= 60
    hi = np.array([255, 255, 255], np.uint8); white = np.array([236, 228, 220], np.uint8); iris = np.array([58, 36, 24], np.uint8); iris2 = np.array([96, 62, 40], np.uint8)
    for k, (cx, cy) in enumerate(P[:2]):
        cx, cy = int(round(cx)), int(round(cy)); o = -1 if k == 0 else 1; x0 = cx - ew // 2
        for dy in range(-2, 3):
            for dx in range(-ew // 2 - 1, ew // 2 + 2): q[cy + dy, cx + dx] = ramp[n - 2 if dy < 0 else n - 3]
        for dx in range(ew): q[cy - 1, x0 + dx] = INK
        q[cy, x0 + (0 if o < 0 else ew - 1)] = INK
        if old:   # 年配：やや細い目。上まぶたは太く、瞳は2段
            for dx in range(ew): q[cy - 2, x0 + dx] = INK if 0 < dx < ew - 1 else q[cy - 2, x0 + dx]
            for dx in range(1, ew - 1): q[cy, x0 + dx] = ramp[2]
            for dx in (-1, 0, 1): q[cy, cx + dx] = iris; q[cy + 1, cx + dx] = ramp[1] if dx else iris2
            q[cy, cx - 1] = hi if True else iris
            q[cy + 1, x0 + (ew - 1 if o > 0 else 0) + o] = ramp[1]; q[cy - 2, x0 + (ew if o > 0 else -1)] = ramp[1]   # 目じりのしわ
        else:
            q[cy - 2, x0 + (0 if o < 0 else ew - 1)] = INK
            for dx in range(1, ew - 1): q[cy, x0 + dx] = white
            for dy in (0, 1):
                for dx in (-1, 0, 1): q[cy + dy, cx + dx] = iris if dy == 0 else iris2
            q[cy, cx - 1] = hi
            for dx in range(1, ew - 1): q[cy + 2, x0 + dx] = ramp[n - 1]
    # ── 口
    (mx0, my0), (mx1, my1) = P[3], P[4]; my = int(round((my0 + my1) / 2)); mxa, mxb = int(round(mx0)) + 1, int(round(mx1)) - 1
    lipc = np.array([96, 40, 34], np.uint8)
    for x in range(mxa, mxb + 1): q[my, x] = lipc
    if smile: q[my - 1, mxa - 1] = lipc; q[my - 1, mxb + 1] = lipc
    for x in range(mxa + 1, mxb): q[my + 1, x] = ramp[n - 2]
    # 浮いた1画素をならす（目と口のまわりは除く）
    keep = np.zeros((H, W), bool)
    for (cx, cy) in list(P[:2]) + [((P[3][0] + P[4][0]) / 2, (P[3][1] + P[4][1]) / 2)]: keep[int(cy) - 3:int(cy) + 4, int(cx) - ew:int(cx) + ew + 1] = True
    for _ in range(2):
        q2 = q.copy()
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if not al[y, x] or keep[y, x]: continue
                nb = [tuple(q[y + dy, x + dx]) for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)) if al[y + dy, x + dx]]
                if len(nb) == 4 and tuple(q[y, x]) not in nb:
                    b = max(set(nb), key=nb.count)
                    if nb.count(b) >= 3: q2[y, x] = b
        q = q2
    o4 = np.zeros((H, W, 4), np.uint8); o4[..., :3] = q; o4[..., 3] = np.where(al, 255, 0)
    for y in range(H - 1):
        for x in range(W):
            if al[y, x]: continue
            Lf = x > 0 and al[y, x - 1]; U = y > 0 and al[y - 1, x]; Rr = x < W - 1 and al[y, x + 1]; D = al[y + 1, x]
            if Lf or U: o4[y, x] = (20, 12, 16, 255)
            elif Rr or D: o4[y, x] = (70, 46, 38, 255)
    Image.fromarray(o4, 'RGBA').save(out)
    return P

if __name__ == '__main__':
    lv = sys.argv[3] if len(sys.argv) > 3 else 'mid'; age = int(sys.argv[4]) if len(sys.argv) > 4 else 40
    print(convert(sys.argv[1], sys.argv[2], lv, age))
