# 風景写真 → 場所の絵のドット絵（v2：細部をつぶさない）
# 色を平らにする処理を弱め、縮める倍率を2倍に下げ（各2×2マスで一番多い色）、縮める前に輪郭を立てる。色数も増やす
import sys, numpy as np, cv2
from PIL import Image
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from photo2px import kmeans_palette
def convert(path, out, W=224, H=176, k=56, fy=0.5, S=2):
    src = cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2RGB); h, w = src.shape[:2]
    if w / h > W / H: nw = int(h * W / H); x0 = (w - nw) // 2; src = src[:, x0:x0 + nw]
    else: nh = int(w * H / W); y0 = int((h - nh) * fy); src = src[y0:y0 + nh]
    img = cv2.resize(src, (W * S, H * S), interpolation=cv2.INTER_AREA)
    img = cv2.bilateralFilter(img, 5, 22, 3)                                   # 弱くならす（輪郭は残す）
    f = img.astype(np.float32); bl = cv2.GaussianBlur(f, (0, 0), 1.4); img = np.clip(f + (f - bl) * 0.8, 0, 255).astype(np.uint8)   # 輪郭を立てる
    hsv = cv2.cvtColor(img, cv2.COLOR_RGB2HSV).astype(np.float32); hsv[..., 1] = np.clip(hsv[..., 1] * 1.1, 0, 255); img = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB)
    lbl, pal = kmeans_palette(img.reshape(-1, 3), k); L = lbl.reshape(H * S, W * S)
    # 2×2 マスで一番多い色（同数なら暗いほう＝線を残す）
    lum = pal.astype(np.float32) @ np.array([0.3, 0.55, 0.15])
    blocks = L.reshape(H, S, W, S).transpose(0, 2, 1, 3).reshape(H, W, S * S)
    G = np.zeros((H, W), np.int32)
    for y in range(H):
        for x in range(W):
            b = blocks[y, x]; c = np.bincount(b, minlength=k); m = c.max(); cand = np.nonzero(c == m)[0]
            G[y, x] = cand[np.argmin(lum[cand])]
    Image.fromarray(pal[G].astype(np.uint8)).save(out)
if __name__ == '__main__':
    a = sys.argv; convert(a[1], a[2])
