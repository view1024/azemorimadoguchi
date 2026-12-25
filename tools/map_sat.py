# v3.7 地図の読み直し：Kaz さん提供の地図（航空写真＋道の線）2枚から、細かいマス（688×496、元の地図の 0.8 倍）に
# 森・田・道・建物・畑や裸地・太陽光パネル・高速道路を読み取る。詳しい方（ref2）があるところは ref2 を優先する。
# 文字やアイコンは「不明」にして、まわりの種類で埋める。
import numpy as np, cv2, json, sys
from scipy import ndimage as ndi
R = '/home/claude/azemori/assets/ref/'
X0, Y0, K, FW, FH = 600, 40, 0.8, 688, 496
FOREST, PADDY, ROAD, BLDG, FIELD, SOLAR, EXPWY, TOWN, UNK = 0, 1, 2, 3, 4, 5, 6, 7, 255

def classify(img, scale, ui_boxes, icons):
    """img: RGB uint8。scale: 道の太さの目安（ref2 は 2 倍）"""
    f = img.astype(np.int32); r, g, b = f[..., 0], f[..., 1], f[..., 2]
    L = (r * 3 + g * 6 + b) // 10; mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b); sat = mx - mn
    h, w = L.shape; cls = np.full((h, w), PADDY, np.uint8)
    # 文字：白い字に黒いふち（屋根の白には黒いふちがない）
    white = (L > 236) & (sat < 40); dark = (L < 55)
    text = white & ndi.binary_dilation(dark, iterations=3)
    lab = ndi.binary_dilation(text, iterations=4)
    for (x, y, rr) in icons: cv2.circle(lab.view(np.uint8), (int(x), int(y)), int(rr), 1, -1)
    lab = lab.astype(bool)
    for (x0, y0, x1, y1) in ui_boxes: lab[y0:y1, x0:x1] = True
    # 高速道路（黄色の太線）
    exp = (r > 185) & (g > 165) & (b < 185) & (r - b > 40)
    # 道の線（明るい灰色の線）と建物（明るい灰色・白・赤茶の屋根のかたまり）
    grey = (L > 118) & (L < 205) & (sat < 14)
    k = max(3, int(round(3 * scale))) | 1
    blob = cv2.morphologyEx(grey.astype(np.uint8), cv2.MORPH_OPEN, np.ones((k + 2, k + 2), np.uint8)).astype(bool)
    road = grey & ~blob
    whiteroof = (L >= 200) & (sat < 34) & ~lab
    roof = ((r - g > 22) & (r - b > 35) & (L > 95)) | blob | whiteroof
    solar = (b >= r - 5) & (L > 55) & (L < 120) & (sat < 35) & (b > g - 8)
    forest = (L < 88) & (g >= r - 4) & ~solar
    field = (r >= g - 6) & (L >= 88) & (L < 175) & (sat < 60) & ~roof
    cls[field] = FIELD; cls[forest] = FOREST
    # 太陽光パネルは、まとまった四角いかたまりだけ
    sol = cv2.morphologyEx(solar.astype(np.uint8), cv2.MORPH_OPEN, np.ones((k, k), np.uint8)).astype(bool); cls[sol] = SOLAR
    cls[roof] = BLDG; cls[road] = ROAD; cls[exp] = EXPWY
    cls[lab] = UNK
    return cls

def mode_sample(cls, xs, ys, rad):
    """各点のまわり（半径 rad）の種類の多数決。不明は数えない"""
    h, w = cls.shape; out = np.full(xs.shape, UNK, np.uint8)
    pad = int(np.ceil(rad))
    for i in np.ndindex(xs.shape):
        x, y = int(round(xs[i])), int(round(ys[i]))
        if x < 0 or y < 0 or x >= w or y >= h: continue
        blk = cls[max(0, y - pad):y + pad + 1, max(0, x - pad):x + pad + 1].ravel(); blk = blk[blk != UNK]
        if len(blk) == 0: continue
        c = np.bincount(blk, minlength=8)
        # 道と建物は細いので、少しでもあれば残す
        if c[EXPWY] * 3 >= len(blk): out[i] = EXPWY
        elif c[ROAD] * 4 >= len(blk) and c[ROAD] >= 2: out[i] = ROAD
        elif c[BLDG] * 3 >= len(blk): out[i] = BLDG
        else: out[i] = np.argmax(c)
    return out

def main():
    ref = cv2.cvtColor(cv2.imread(R + 'odani_map_ref.png'), cv2.COLOR_BGR2RGB)
    ref2 = cv2.cvtColor(cv2.imread(R + 'odani_map_ref2.png'), cv2.COLOR_BGR2RGB)
    M = np.load('/tmp/mapv/M21.npy')    # ref2 → ref の変換（3×2）
    # 広い方のアイコンと画面の部品（旧 map_extract.py の文字の箱も使う）
    B1 = [(0,75,85,118),(105,82,192,118),(195,52,232,106),(340,72,485,102),(535,138,605,168),(700,118,732,142),(125,180,228,218),(455,208,632,248),(330,305,492,358),(452,402,668,458),(238,398,402,442),(262,486,412,522),(348,578,472,612),(65,586,252,618),(578,455,625,565),(380,285,412,308)]
    ui1 = [(x0 + 600, y0 + 40, x1 + 600, y1 + 40) for x0, y0, x1, y1 in B1] + [(0, 740, 120, 868), (1835, 690, 1907, 868), (1780, 0, 1907, 60), (0, 845, 1907, 868)]
    ic1 = [(658,135,16),(774,143,12),(806,241,16),(1212,268,16),(1072,370,16),(463,295,16),(932,458,16),(1250,470,16),(881,546,16),(962,634,16),(836,641,16),(1253,669,16),(1653,655,16)]
    ui2 = [(0, 740, 120, 868), (1835, 690, 1907, 868), (1780, 0, 1907, 60), (0, 845, 1907, 868), (0, 400, 25, 465), (880, 815, 1020, 845)]
    ic2 = [(791,79,18),(805,118,16),(910,160,18),(1086,200,18),(1046,128,18),(1465,150,18),(1756,228,18),(1632,260,18),(588,118,18),(868,320,18),(1019,312,18),(910,272,18),(215,423,18),(512,338,18),(416,382,18),(413,532,18),(787,488,18),(536,632,18),(1198,448,18),(1383,418,18),(1645,370,18),(1731,437,18),(1378,568,18),(1564,608,18),(1155,640,18),(1358,690,18),(1110,737,18),(1680,703,18),(1718,760,18),(1778,748,18),(1728,808,18),(475,798,18),(460,754,18)]
    C1 = classify(ref, 1.0, ui1, ic1); C2 = classify(ref2, 1.92, ui2, ic2)
    np.save('/tmp/mapv/C1.npy', C1); np.save('/tmp/mapv/C2.npy', C2)
    fy, fx = np.mgrid[0:FH, 0:FW].astype(np.float64)
    rx = X0 + (fx + 0.5) / K; ry = Y0 + (fy + 0.5) / K
    # ref → ref2（逆変換）
    A = np.vstack([M[:2].T, [0, 0]]); A = np.array([[M[0, 0], M[1, 0], M[2, 0]], [M[0, 1], M[1, 1], M[2, 1]], [0, 0, 1]]); Ai = np.linalg.inv(A)
    x2 = Ai[0, 0] * rx + Ai[0, 1] * ry + Ai[0, 2]; y2 = Ai[1, 0] * rx + Ai[1, 1] * ry + Ai[1, 2]
    in2 = (x2 > 4) & (y2 > 4) & (x2 < ref2.shape[1] - 4) & (y2 < ref2.shape[0] - 30)
    F1 = mode_sample(C1, rx, ry, 0.8)
    F2 = mode_sample(C2, x2, y2, 1.4)
    F = np.where(in2 & (F2 != UNK), F2, F1)
    # 不明を、いちばん近い種類で埋める
    unk = F == UNK
    if unk.any():
        _, (iy, ix) = ndi.distance_transform_edt(unk, return_indices=True); F = F[iy, ix]
    # 小さなまだらをならす（道・高速道路・建物は残す）
    for _ in range(2):
        keep = np.isin(F, [ROAD, EXPWY, BLDG])
        cnt = np.stack([ndi.uniform_filter((F == c).astype(float), 3) for c in range(7)]); md = np.argmax(cnt, 0).astype(np.uint8)
        F = np.where(keep, F, md)
    # 小さなかけらを消す（森の中の点のような空き地、空き地の中の点のような木、ばらばらの灰色や屋根）
    def despeckle(F, classes, minpix):
        m = np.isin(F, classes).astype(np.uint8)
        n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
        small = np.isin(lab, np.where(st[:, cv2.CC_STAT_AREA] < minpix)[0]) & (m > 0)
        if small.any():
            _, (iy, ix) = ndi.distance_transform_edt(small, return_indices=True); F = F[iy, ix]
        return F
    F = despeckle(F, [ROAD], 40)
    F = despeckle(F, [BLDG], 5)
    F = despeckle(F, [SOLAR], 20)
    F = despeckle(F, [PADDY, FIELD], 30)
    F = despeckle(F, [FOREST], 24)
    # 幅の広い灰色は道ではなく、屋根や駐車場（5×5 の丸で開いて残る部分）
    wide = cv2.morphologyEx((F == ROAD).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (6, 6))).astype(bool)
    gd = ndi.uniform_filter(((F == ROAD) | wide).astype(float), 21)
    F = np.where(wide & (gd > 0.32), TOWN, np.where(wide, BLDG, F)).astype(np.uint8)
    # 住宅地：道がこみ入っていて、森でないところ（家を並べて描く）
    rd = ndi.uniform_filter((F == ROAD).astype(float), 13); bd = ndi.uniform_filter((F == BLDG).astype(float), 13)
    town = ((rd > 0.26) | ((rd > 0.16) & (bd > 0.1))) & np.isin(F, [PADDY, FIELD, BLDG, TOWN])
    town = cv2.morphologyEx(town.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)).astype(bool)
    F = np.where(town, TOWN, F).astype(np.uint8)
    np.save('/tmp/mapv/F.npy', F)
    # ゲームの細かい地図（PNG。色で種類を表す）と、遊びに使う粗いマス（344×248、'FOWBT' の連長）
    PALX = np.array([(0,0,0),(0,64,0),(128,128,128),(255,0,0),(128,64,0),(0,0,255),(255,255,0),(255,0,255)], np.uint8)
    cv2.imwrite('/home/claude/azemori/assets/map_fine.png', cv2.cvtColor(PALX[F], cv2.COLOR_RGB2BGR))
    H2, W2 = FH // 2, FW // 2; blk = F.reshape(H2, 2, W2, 2).transpose(0, 2, 1, 3).reshape(H2, W2, 4)
    co = np.zeros((H2, W2), np.uint8)
    for y in range(H2):
        for x in range(W2):
            b = blk[y, x]; c = np.bincount(b, minlength=8)
            if c[ROAD] + c[EXPWY] >= 2: co[y, x] = 2
            elif c[TOWN] >= 2: co[y, x] = 4
            elif c[BLDG] + c[SOLAR] >= 2: co[y, x] = 3
            elif c[FOREST] >= 3: co[y, x] = 0
            else: co[y, x] = 1 if c[PADDY] + c[FIELD] >= 1 else 0
    flat = co.ravel(); out = []; i = 0
    while i < len(flat):
        v = flat[i]; n = 1
        while i + n < len(flat) and flat[i + n] == v and n < 1295: n += 1
        out.append('FOWBT'[v] + np.base_repr(n, 36).lower().zfill(2)); i += n
    open('/tmp/mapv/coarse_rle.txt', 'w').write(''.join(out))
    print('coarse', {k: int((co == k).sum()) for k in range(5)}, 'rle', len(''.join(out)))
    pal = np.array([(46, 78, 46), (150, 186, 90), (210, 206, 196), (196, 96, 70), (176, 150, 104), (70, 84, 120), (236, 210, 110), (226, 160, 150)], np.uint8)
    cv2.imwrite('/tmp/mapv/F.png', cv2.cvtColor(np.repeat(np.repeat(pal[F], 2, 0), 2, 1), cv2.COLOR_RGB2BGR))
    crop = ref[Y0:Y0 + int(FH / K), X0:X0 + int(FW / K)]; cv2.imwrite('/tmp/mapv/crop.png', cv2.cvtColor(cv2.resize(crop, (FW * 2, FH * 2)), cv2.COLOR_RGB2BGR))
    print({c: int((F == c).sum()) for c in range(7)})

if __name__ == '__main__':
    main()
