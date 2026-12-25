# 実写の胸像 → 本物のドット絵らしく（低い解像度・少ない色・はっきりした色のかたまり・輪郭線）
# 縮めるときに色を混ぜない（各マスで一番多い色を採る）ので、写真を縮めた「ぼけ」が出ない
import sys, numpy as np, cv2
from PIL import Image
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from photo2px import cutout_ai, kmeans_palette
from deform import landmarks, bulge

def convert(path, out, W=80, H=100, k=18, head=0.10, eye=0.25, body=0.95, lines=True, S=6, crisp=False):
    src = cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2RGB); h, w = src.shape[:2]
    if h / w > H / W: nh = int(w * H / W); y0 = (h - nh) // 2; src = src[y0:y0 + nh]
    src = cv2.resize(src, (W * S, H * S), interpolation=cv2.INTER_AREA)
    a = cutout_ai(np.ascontiguousarray(src)).astype(np.float32); _, p = landmarks(src)
    io = np.linalg.norm(p[1] - p[0]); eC = (p[0] + p[1]) / 2; mC = (p[3] + p[4]) / 2
    hc = ((eC[0] + mC[0]) / 2, eC[1] - io * 0.35)
    im = bulge(np.dstack([src.astype(np.float32), a]), hc[0], hc[1], io * 2.6, head)
    for e in p[:2]: im = bulge(im, e[0] + (e[0] - hc[0]) * head * 0.6, e[1] + io * 0.02, io * 0.42, eye)
    if body < 1:
        hh, ww = im.shape[:2]; yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32); cx = mC[0]; yc = mC[1] + io * 0.9
        t = np.clip((yy - yc) / (io * 0.8), 0, 1); f = 1 / (1 - (1 - body) * t)
        im = cv2.remap(im, (cx + (xx - cx) * f).astype(np.float32), yy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
    img = np.clip(im[..., :3], 0, 255).astype(np.uint8); al_hi = im[..., 3] > 128
    # 1) 色を平らにする（細かい凹凸を消して、色のかたまりにする）
    if crisp:   # v2：ならしを弱め、輪郭を立てる（細部をつぶさない）
        img = cv2.bilateralFilter(img, 5, 22, 3); f = img.astype(np.float32); bl = cv2.GaussianBlur(f, (0, 0), 1.2 * S / 3); img = np.clip(f + (f - bl) * 0.8, 0, 255).astype(np.uint8)
    else:
        img = cv2.pyrMeanShiftFiltering(cv2.cvtColor(img, cv2.COLOR_RGB2BGR), 10, 22); img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        img = cv2.bilateralFilter(img, 9, 25, 7)
    # 少しだけ色と明暗を強める
    hsv = cv2.cvtColor(img, cv2.COLOR_RGB2HSV).astype(np.float32); hsv[..., 1] = np.clip(hsv[..., 1] * 1.15, 0, 255); img = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB)
    # 2) 少ない色に分ける（大きいままの絵で）
    idx = np.where(al_hi.ravel())[0]; lbl, pal = kmeans_palette(img.reshape(-1, 3)[idx], k)
    L = np.full(al_hi.size, -1, np.int32); L[idx] = lbl; L = L.reshape(al_hi.shape)
    # 3) 縮める：各マスで一番多い色（混ぜない）
    G = np.full((H, W), -1, np.int32)
    for y in range(H):
        for x in range(W):
            blk = L[y * S:(y + 1) * S, x * S:(x + 1) * S].ravel(); blk = blk[blk >= 0]
            if len(blk) > S * S * 0.45: G[y, x] = np.bincount(blk).argmax()
    al = G >= 0; al[-1] = al[-2]; G[-1] = np.where(al[-1], np.maximum(G[-2], 0), -1)
    # 4) ぽつんと1画素だけの色をならす
    for _ in range(2):
        G2 = G.copy()
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if G[y, x] < 0: continue
                nb = [G[y + dy, x + dx] for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)) if G[y + dy, x + dx] >= 0]
                if len(nb) == 4 and G[y, x] not in nb:
                    b = max(set(nb), key=nb.count)
                    if nb.count(b) >= 3: G2[y, x] = b
        G = G2
    # 4b) 3×3 の多数決で、まだらをならす（暗い色＝目・眉・口・線は守る）
    plum = pal.astype(np.float32) @ np.array([0.3, 0.55, 0.15]); dark_cut = np.percentile(plum[G[al]], 12)
    for _ in range(2):
        G2 = G.copy()
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if G[y, x] < 0 or plum[G[y, x]] <= dark_cut: continue
                blk = G[y - 1:y + 2, x - 1:x + 2].ravel(); blk = blk[blk >= 0]
                c = np.bincount(blk); b = c.argmax()
                if c[b] >= 5 and c[G[y, x]] <= 2 and plum[b] > dark_cut: G2[y, x] = b
        G = G2
    q = np.zeros((H, W, 3), np.uint8); q[al] = pal[G[al]]
    lum = q.astype(np.float32) @ np.array([0.3, 0.55, 0.15])
    # 5) 中の線：明るさが大きく変わる境目の、暗い側を一段暗く（形の区切りをはっきり）
    if lines:
        q2 = q.copy()
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if not al[y, x]: continue
                for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
                    yy, xx = y + dy, x + dx
                    if al[yy, xx] and lum[yy, xx] - lum[y, x] > 70:
                        q2[y, x] = (q[y, x].astype(np.float32) * 0.62).astype(np.uint8); break
        q = q2
    o4 = np.zeros((H, W, 4), np.uint8); o4[..., :3] = q; o4[..., 3] = np.where(al, 255, 0)
    # 6) 外の輪郭：光の側（左上）は濃い色、影の側（右下）は茶色
    for y in range(H - 1):
        for x in range(W):
            if al[y, x]: continue
            Lf = x > 0 and al[y, x - 1]; U = y > 0 and al[y - 1, x]; Rr = x < W - 1 and al[y, x + 1]; D = al[y + 1, x]
            if Lf or U: o4[y, x] = (20, 12, 16, 255)
            elif Rr or D: o4[y, x] = (62, 40, 34, 255)
    Image.fromarray(o4, 'RGBA').save(out)

if __name__ == '__main__':
    a = sys.argv; convert(a[1], a[2], int(a[3]), int(a[4]), int(a[5]), S=int(a[6]) if len(a) > 6 else 6, crisp=len(a) > 7 and a[7] == 'crisp')
