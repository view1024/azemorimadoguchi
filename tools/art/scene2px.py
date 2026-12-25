# 風景写真 → 場所の絵のドット絵（切り抜きなし）。色を平らにしてから減色し、縮めるときは各マスで一番多い色
import sys, numpy as np, cv2
from PIL import Image
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from photo2px import kmeans_palette
def convert(path, out, W=192, H=160, k=40, fy=0.5, S=5):
    src = cv2.cvtColor(cv2.imread(path), cv2.COLOR_BGR2RGB); h, w = src.shape[:2]
    if w / h > W / H: nw = int(h * W / H); x0 = (w - nw) // 2; src = src[:, x0:x0 + nw]
    else: nh = int(w * H / W); y0 = int((h - nh) * fy); src = src[y0:y0 + nh]
    img = cv2.resize(src, (W * S, H * S), interpolation=cv2.INTER_AREA)
    img = cv2.cvtColor(cv2.pyrMeanShiftFiltering(cv2.cvtColor(img, cv2.COLOR_RGB2BGR), 8, 18), cv2.COLOR_BGR2RGB)
    hsv = cv2.cvtColor(img, cv2.COLOR_RGB2HSV).astype(np.float32); hsv[..., 1] = np.clip(hsv[..., 1] * 1.12, 0, 255); img = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2RGB)
    lbl, pal = kmeans_palette(img.reshape(-1, 3), k); L = lbl.reshape(H * S, W * S)
    G = np.zeros((H, W), np.int32)
    for y in range(H):
        for x in range(W): G[y, x] = np.bincount(L[y * S:(y + 1) * S, x * S:(x + 1) * S].ravel()).argmax()
    for _ in range(2):
        G2 = G.copy()
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                nb = [G[y + dy, x + dx] for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0))]
                if G[y, x] not in nb:
                    b = max(set(nb), key=nb.count)
                    if nb.count(b) >= 3: G2[y, x] = b
        G = G2
    Image.fromarray(pal[G].astype(np.uint8)).save(out)
if __name__ == '__main__':
    a = sys.argv; convert(a[1], a[2], fy=float(a[3]) if len(a) > 3 else 0.5)
