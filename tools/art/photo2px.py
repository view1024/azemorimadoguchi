# 実写の胸像 → 128×160 のドット絵（背景を切り抜き、色を減らし、輪郭を整える）
# 使い方: python3 -I photo2px.py 入力.jpg 出力名 [色数]
import sys, numpy as np, cv2
from PIL import Image, ImageEnhance

def cutout_ai(rgb):
    """rembg（無料の切り抜きモデル）で人物を切り抜く。使えなければ GrabCut"""
    try:
        from rembg import remove, new_session
        global _SESS
        if '_SESS' not in globals(): _SESS = new_session('isnet-general-use')
        o = np.asarray(remove(Image.fromarray(rgb), session=_SESS, only_mask=True))
        return o
    except Exception as e:
        print('rembg unavailable', e); return cutout(cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR))

def cutout(img):
    """GrabCut で人物を切り抜く。外周の帯を背景、中央下を人物として与える"""
    h, w = img.shape[:2]
    mask = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
    m = int(w * 0.04)
    mask[:m, :] = cv2.GC_BGD; mask[:, :m] = cv2.GC_BGD; mask[:, w - m:] = cv2.GC_BGD
    # 顔・胸のあたりは確実に人物
    mask[int(h * 0.30):int(h * 0.62), int(w * 0.33):int(w * 0.67)] = cv2.GC_FGD
    mask[int(h * 0.75):, int(w * 0.25):int(w * 0.75)] = cv2.GC_FGD
    # 中ほどは人物かもしれない
    mask[int(h * 0.05):, int(w * 0.10):int(w * 0.90)] = np.where(mask[int(h * 0.05):, int(w * 0.10):int(w * 0.90)] == cv2.GC_PR_BGD, cv2.GC_PR_FGD, mask[int(h * 0.05):, int(w * 0.10):int(w * 0.90)])
    bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(img, mask, None, bgd, fgd, 8, cv2.GC_INIT_WITH_MASK)
    a = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    # いちばん大きなかたまりだけ残し、穴を埋める
    n, lab, st, _ = cv2.connectedComponentsWithStats(a)
    if n > 1: a = np.where(lab == 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]), 255, 0).astype(np.uint8)
    a = cv2.morphologyEx(a, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    return a

def kmeans_palette(px, k):
    """Lab 空間で色を k 色にまとめる"""
    lab = cv2.cvtColor(px.reshape(-1, 1, 3), cv2.COLOR_RGB2LAB).reshape(-1, 3).astype(np.float32)
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 60, 0.2)
    _, lbl, cen = cv2.kmeans(lab, k, None, crit, 6, cv2.KMEANS_PP_CENTERS)
    rgb = cv2.cvtColor(cen.reshape(-1, 1, 3).astype(np.uint8), cv2.COLOR_LAB2RGB).reshape(-1, 3)
    return lbl.ravel(), rgb

def convert(path, out, k=56, W=128, H=160):
    src = cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2RGB)
    h, w = src.shape[:2]
    if h / w > H / W:   # 4:5 に合わせる（上下を切る）
        nh = int(w * H / W); y0 = (h - nh) // 2; src = src[y0:y0 + nh]
    a = cutout_ai(np.ascontiguousarray(src))
    # 縮める前に、少しだけ明暗と色を強める（縮めると眠くなるため）
    pil = Image.fromarray(src)
    pil = ImageEnhance.Contrast(pil).enhance(1.05); pil = ImageEnhance.Color(pil).enhance(1.08)
    s = np.asarray(pil).astype(np.float32) / 255
    s = cv2.resize(s, (W, H), interpolation=cv2.INTER_AREA)
    al = cv2.resize(a.astype(np.float32) / 255, (W, H), interpolation=cv2.INTER_AREA) > 0.5
    al[-1, :] = al[-2, :]
    # 局所の明暗（目鼻を立たせる）
    blur = cv2.GaussianBlur(s, (0, 0), 1.2); s = np.clip(s + (s - blur) * 0.6, 0, 1)
    s8 = (s * 255).astype(np.uint8)
    idx = np.where(al.ravel())[0]
    lbl, pal = kmeans_palette(s8.reshape(-1, 3)[idx], k)
    q = np.zeros((H * W, 3), np.uint8); q[idx] = pal[lbl]; q = q.reshape(H, W, 3)
    # ぽつんと1画素だけ違う色を、まわりの多い色に寄せる
    for _ in range(2):
        q2 = q.copy()
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if not al[y, x]: continue
                c = q[y, x]; nb = [tuple(q[y + dy, x + dx]) for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)) if al[y + dy, x + dx]]
                if len(nb) == 4 and all(n != tuple(c) for n in nb):
                    best = max(set(nb), key=nb.count)
                    if nb.count(best) >= 3: q2[y, x] = best
        q = q2
    # 輪郭：人物の外側 1 画素。右下（影側）は濃く、左上（光側）は少し明るい茶
    rgba = np.zeros((H, W, 4), np.uint8); rgba[..., :3] = q; rgba[..., 3] = np.where(al, 255, 0)
    out_px = []
    for y in range(H):
        for x in range(W):
            if al[y, x]: continue
            L = x > 0 and al[y, x - 1]; U = y > 0 and al[y - 1, x]; R = x < W - 1 and al[y, x + 1]; D = y < H - 1 and al[y + 1, x]
            if L or U: out_px.append((y, x, (20, 12, 16)))
            elif R or D: out_px.append((y, x, (70, 46, 38)))
    for y, x, c in out_px:
        if y < H - 1: rgba[y, x, :3] = c; rgba[y, x, 3] = 255
    Image.fromarray(rgba, 'RGBA').save(out + '.png')
    return rgba, len(np.unique(q[al].reshape(-1, 3), axis=0))

if __name__ == '__main__':
    k = int(sys.argv[3]) if len(sys.argv) > 3 else 56
    _, n = convert(sys.argv[1], sys.argv[2], k)
    print('colors', n)
