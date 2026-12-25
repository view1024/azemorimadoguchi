# デフォルメ（ゆがめて大きくする方式）：頭と目を大きく、肌と服の凹凸をならし、色を減らす。目鼻は写真のまま
import sys, numpy as np, cv2
from PIL import Image, ImageEnhance
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from photo2px import cutout_ai, kmeans_palette
from deform import landmarks, bulge
def convert(path, out, head=0.14, eye=0.35, k=28, smooth=3, body=1.0, W=128, H=160):
    S = 4; src = cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2RGB); h, w = src.shape[:2]
    if h / w > H / W: nh = int(w * H / W); y0 = (h - nh) // 2; src = src[y0:y0 + nh]
    src = cv2.resize(src, (W * S, H * S), interpolation=cv2.INTER_AREA)
    a = cutout_ai(np.ascontiguousarray(src)).astype(np.float32); _, p = landmarks(src)
    io = np.linalg.norm(p[1] - p[0]); eyeC = (p[0] + p[1]) / 2; mC = (p[3] + p[4]) / 2
    im = np.dstack([src.astype(np.float32), a])
    im = bulge(im, (eyeC[0] + mC[0]) / 2, eyeC[1] - io * 0.35, io * 2.6, head)
    # 頭を大きくした後の目の位置（近似：頭の中心から外へ）
    for e in p[:2]: im = bulge(im, e[0] + (e[0] - (eyeC[0] + mC[0]) / 2) * head * 0.6, e[1] - (e[1] - (eyeC[1] - io * 0.35)) * 0.0 + io * 0.02, io * 0.42, eye)
    if body < 1:   # あごより下（体）を横に細くし、頭との比を大きく見せる
        hh, ww = im.shape[:2]; yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32); cx = mC[0]; yc = mC[1] + io * 0.9
        t = np.clip((yy - yc) / (io * 0.8), 0, 1); f = 1 / (1 - (1 - body) * t)
        im = cv2.remap(im, (cx + (xx - cx) * f).astype(np.float32), yy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    img = np.clip(im[..., :3], 0, 255).astype(np.uint8); al4 = im[..., 3]
    for _ in range(smooth): img = cv2.bilateralFilter(img, 9, 28, 7)
    img = np.asarray(ImageEnhance.Color(ImageEnhance.Contrast(Image.fromarray(img)).enhance(1.08)).enhance(1.12))
    s = cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    bl = cv2.GaussianBlur(s, (0, 0), 1.0); s = np.clip(s + (s - bl) * 0.7, 0, 1); s8 = (s * 255).astype(np.uint8)
    al = cv2.resize(al4 / 255, (W, H), interpolation=cv2.INTER_AREA) > 0.5; al[-1, :] = al[-2, :]
    idx = np.where(al.ravel())[0]; lbl, pal = kmeans_palette(s8.reshape(-1, 3)[idx], k)
    q = np.zeros((H * W, 3), np.uint8); q[idx] = pal[lbl]; q = q.reshape(H, W, 3)
    for _ in range(2):
        q2 = q.copy()
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if not al[y, x]: continue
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
if __name__ == '__main__':
    a = sys.argv; convert(a[1], a[2], float(a[3]), float(a[4]), int(a[5]), int(a[6]), float(a[7]))
