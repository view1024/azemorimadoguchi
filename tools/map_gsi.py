# v3.17 地図の読み直し（国土地理院の地理院地図「標準地図」から）
# Kaz さんが地理院地図で撮った3枚の画面写し（ズーム15、横につながる）をつなぎ、Google マップの下絵で決めていた
# ゲームの座標（元の地図の画素）へ、高速道路の線で位置合わせして重ねる。
# 地図記号から土地の種類を読む：田の記号（青い「||」）の多さ → 田、木の記号（灰色の「Λ」「Q」）と等高線の込み具合 → 森、
# 建物（橙）→ 建物、道の線（灰色）・黄色い道 → 道、緑の帯 → 高速道路、文字・鉄道・川 → 不明（まわりの種類で埋める）。
# 出力：細かいマス（688×496）の種類 'FPRBDSET' の連長（map2d.js の FINE_RLE）
import numpy as np, cv2, sys, json
from scipy import ndimage as ndi
FOREST, PADDY, ROAD, BLDG, FIELD, SOLAR, EXPWY, TOWN, UNK = 0, 1, 2, 3, 4, 5, 6, 7, 255
X0, Y0, K, FW, FH = 600, 40, 0.8, 688, 496
SRC = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/azemori/assets/ref_gsi/'

def mosaic():
    ims = [cv2.imread(SRC + f'g{i}.png') for i in (1, 2, 3)]
    Y0c, Y1c = 352, 1995; H = Y1c - Y0c; W = 1080
    offs = [(0, 0), (423, -16), (833, 30)]   # 2枚目・3枚目の左上が、1枚目の地図のどこに来るか（重なりの照合で求めた）
    ui = [(25, 23, 128, 128), (20, 1425, 100, 1580), (30, 1495, 240, 1643), (5, 1590, 185, 1643), (955, 1523, 1065, 1630), (495, 812, 585, 905)]
    miny = min(o[1] for o in offs); maxy = max(o[1] for o in offs)
    MW = offs[-1][0] + W; MH = H + maxy - miny
    mos = np.zeros((MH, MW, 3), np.uint8); valid = np.zeros((MH, MW), bool); best = np.full((MH, MW), 1e9)
    for im, (ox, oy) in zip(ims, offs):
        c = im[Y0c:Y1c]; ok = np.ones((H, W), bool)
        for (x0, y0, x1, y1) in ui: ok[y0:y1, x0:x1] = False
        d = np.abs(np.mgrid[0:H, 0:W][1] - W / 2)
        sl = (slice(oy - miny, oy - miny + H), slice(ox, ox + W))
        take = ok & (d < best[sl]); mos[sl][take] = c[take]; best[sl][take] = d[take]; valid[sl] |= ok
    return cv2.cvtColor(mos, cv2.COLOR_BGR2RGB), valid

def classify(img, valid):
    f = img.astype(np.int32); r, g, b = f[..., 0], f[..., 1], f[..., 2]
    L = (r * 3 + g * 6 + b) // 10; sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    h, w = L.shape
    blue = (b - r > 80) & (b > 170)
    n, lab, st, _ = cv2.connectedComponentsWithStats(blue.astype(np.uint8), connectivity=8)
    small = np.zeros(n, bool)
    for i in range(1, n):
        ww, hh, a = st[i, cv2.CC_STAT_WIDTH], st[i, cv2.CC_STAT_HEIGHT], st[i, cv2.CC_STAT_AREA]
        small[i] = a <= 70 and ww <= 12 and hh <= 16
    paddy_sym = small[lab] & blue
    light = cv2.morphologyEx(((b > 238) & (b - r > 30) & (r < 220)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)   # 池の水色（記号のにじみは除く）
    water = ((blue & ~paddy_sym) | light) & ~ndi.binary_dilation(paddy_sym, iterations=2)
    yellow = (r > 200) & (g > 195) & (b < 160) & (r - b > 60)
    green = (g - r > 25) & (g - b > 15)
    n, lab, st, _ = cv2.connectedComponentsWithStats(green.astype(np.uint8))   # 緑の文字（駅名・SA の名前）を除き、高速道路の帯だけ
    green = np.isin(lab, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > 500 and st[i, cv2.CC_STAT_HEIGHT] < 300])
    bldg = (r >= 238) & (r - b >= 34) & (r - g >= 13)
    contour = (r - b >= 22) & (r < 238) & (r > 160) & (g > 140) & ~bldg & ~yellow
    black = (L < 85) & (sat < 40)
    gray = (L >= 85) & (L < 198) & (sat < 26)
    blob = cv2.morphologyEx(gray.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)).astype(bool)   # 広い灰色（陰影）は線ではない
    gray &= ~blob
    n, lab, st, _ = cv2.connectedComponentsWithStats(gray.astype(np.uint8), connectivity=8)
    meanL = ndi.mean(L, lab, index=np.arange(n)) if n > 1 else np.zeros(1)
    comp = np.zeros(n, np.uint8)   # 1 木の記号, 2 線（道）, 3 文字・記号
    for i in range(1, n):
        ww, hh, a = st[i, cv2.CC_STAT_WIDTH], st[i, cv2.CC_STAT_HEIGHT], st[i, cv2.CC_STAT_AREA]
        asp = max(ww, hh) / max(1, min(ww, hh))
        if 5 <= a <= 60 and ww <= 16 and hh <= 16 and asp <= 2.6 and meanL[i] < 160: comp[i] = 1   # 木の記号は濃い灰色
        elif a < 25: comp[i] = 0
        elif 50 < a <= 700 and ww <= 44 and hh <= 44 and asp <= 1.9: comp[i] = 3
        elif a >= 25: comp[i] = 2
    tree_sym = (comp[lab] == 1) & gray
    line = (comp[lab] == 2) & gray
    text = ndi.binary_dilation(black | ((comp[lab] == 3) & gray), iterations=3)
    # 土地の種類：いちばん近い地図記号で決める（田の記号は田の中に、木の記号は森の中に、一定の間隔で置かれている）
    dP = ndi.distance_transform_edt(~paddy_sym); dT = ndi.distance_transform_edt(~tree_sym)
    def dens(m, k=41): return cv2.blur(m.astype(np.float32), (k, k))
    dc = dens(contour, 41); dp = dens(paddy_sym); dt_ = dens(tree_sym)
    cls = np.full((h, w), FOREST, np.uint8)
    isP = (dP < 42) & (dP < dT * 0.9)
    isF = ~isP & (dT < 95)
    none = ~isP & ~isF
    cls[isP] = PADDY
    db, dl = dens(bldg, 51), dens(line, 51)
    cls[none & ((dc < 0.07) | (db > 0.025))] = FIELD          # どの記号からも遠く、等高線がまばらか家が多い → 畑・空き地・家のまわり
    # 住宅地：道の線がこみ入り、家がある（区画の整った団地）
    town = (dl > 0.09) & (db > 0.025) & (dc < 0.24)
    town = cv2.morphologyEx(town.astype(np.uint8), cv2.MORPH_OPEN, np.ones((15, 15), np.uint8)).astype(bool)
    cls[town] = TOWN
    shade = dc
    cls[bldg] = BLDG
    cls[line | yellow] = ROAD
    cls[green] = EXPWY
    cls[water | text | ~valid] = UNK
    return cls, dict(dp=dp, dt=dt_, dc=dc, dP=dP, dT=dT, water=water & valid)

def mode_sample(cls, xs, ys, rad):
    h, w = cls.shape; out = np.full(xs.shape, UNK, np.uint8); pad = int(np.ceil(rad))
    for i in np.ndindex(xs.shape):
        x, y = int(round(xs[i])), int(round(ys[i]))
        if x < 0 or y < 0 or x >= w or y >= h: continue
        blk = cls[max(0, y - pad):y + pad + 1, max(0, x - pad):x + pad + 1].ravel(); blk = blk[blk != UNK]
        if len(blk) == 0: continue
        c = np.bincount(blk, minlength=8)
        if c[EXPWY] * 3 >= len(blk): out[i] = EXPWY
        elif c[ROAD] * 5 >= len(blk) and c[ROAD] >= 2: out[i] = ROAD
        elif c[BLDG] * 4 >= len(blk): out[i] = BLDG
        else: out[i] = np.argmax(c)
    return out

def main():
    img, valid = mosaic()
    T = json.load(open(SRC + 'align.json'))   # GSI の画素 → 元の地図の画素（相似変換）
    s, th, tx, ty = T['s'], T['th'], T['tx'], T['ty']
    cls, aux = classify(img, valid)
    np.save('/tmp/mapv/G_cls.npy', cls)
    fy, fx = np.mgrid[0:FH, 0:FW].astype(np.float64)
    rx = X0 + (fx + 0.5) / K; ry = Y0 + (fy + 0.5) / K
    c, sn = np.cos(th), np.sin(th)
    gx = ((rx - tx) * c + (ry - ty) * sn) / s; gy = (-(rx - tx) * sn + (ry - ty) * c) / s
    F = mode_sample(cls, gx, gy, 1.2)
    dcF = aux['dc'][np.clip(np.round(gy).astype(int), 0, aux['dc'].shape[0] - 1), np.clip(np.round(gx).astype(int), 0, aux['dc'].shape[1] - 1)]
    np.save('/tmp/mapv/dcF.npy', dcF)
    # 川と池（細かいマスで、まわりの水の割合が 0.35 以上）
    wm = cv2.blur(aux['water'].astype(np.float32), (3, 3))
    gxi = np.clip(np.round(gx).astype(int), 0, wm.shape[1] - 1); gyi = np.clip(np.round(gy).astype(int), 0, wm.shape[0] - 1)
    WAT = (wm[gyi, gxi] >= 0.35) & (gx >= 0) & (gy >= 0) & (gx < wm.shape[1]) & (gy < wm.shape[0])
    n, lab, st, _ = cv2.connectedComponentsWithStats(WAT.astype(np.uint8), connectivity=8)
    WAT = np.isin(lab, [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] >= 6])
    np.save('/tmp/mapv/W_gsi.npy', WAT)
    # 連長：0 から始めて 0 と 1 を交互に。1295 を超える長さは「1295・00（反対の値が0個）・残り」に分ける
    flat = WAT.ravel().astype(np.uint8); runs = []; v = 0; i = 0
    while i < len(flat):
        nrun = 0
        while i + nrun < len(flat) and flat[i + nrun] == v: nrun += 1
        while nrun > 1295: runs.append('zz00'); nrun -= 1295
        runs.append(np.base_repr(nrun, 36).lower().zfill(2)); i += nrun; v ^= 1
    open('/tmp/mapv/water_rle_gsi.txt', 'w').write(''.join(runs))
    unk = F == UNK
    if unk.any():
        _, (iy, ix) = ndi.distance_transform_edt(unk, return_indices=True); F = F[iy, ix]
    # 田と森の境目：田の記号からの距離でできた円を、等高線の込み具合でけずり、ぼかしてなめらかにする
    land = np.isin(F, [FOREST, PADDY, FIELD])
    openv = np.where(np.isin(F, [PADDY, FIELD]), 1.0, 0.0) - np.clip((dcF - 0.20) * 6, 0, 1) * 0.9
    sm = cv2.GaussianBlur(openv.astype(np.float32), (0, 0), 3.2)
    F = np.where(land & (sm > 0.5) & (F == FOREST), PADDY, F)
    F = np.where(land & (sm <= 0.5) & np.isin(F, [PADDY, FIELD]), FOREST, F).astype(np.uint8)
    for _ in range(2):
        keep = np.isin(F, [ROAD, EXPWY, BLDG])
        cnt = np.stack([ndi.uniform_filter((F == k).astype(float), 3) for k in range(7)]); md = np.argmax(cnt, 0).astype(np.uint8)
        F = np.where(keep, F, md)
    def despeckle(F, classes, minpix):
        m = np.isin(F, classes).astype(np.uint8)
        n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
        small = np.isin(lab, np.where(st[:, cv2.CC_STAT_AREA] < minpix)[0]) & (m > 0)
        if small.any():
            _, (iy, ix) = ndi.distance_transform_edt(small, return_indices=True); F = F[iy, ix]
        return F
    F = despeckle(F, [ROAD], 30)
    F = despeckle(F, [BLDG], 4)
    F = despeckle(F, [PADDY, FIELD], 40)
    F = despeckle(F, [FOREST], 40)
    # 住宅地：道と建物がこみ入っているところ
    rd = ndi.uniform_filter((F == ROAD).astype(float), 13); bd = ndi.uniform_filter((F == BLDG).astype(float), 13)
    town = ((rd > 0.24) & (bd > 0.06)) & np.isin(F, [PADDY, FIELD, BLDG, ROAD])
    town = cv2.morphologyEx(town.astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)).astype(bool)
    F = np.where(town & (F != ROAD), TOWN, F).astype(np.uint8)
    # 道は1マスの細さにそろえる（地図記号の道は実際より太く描かれている。太いままだと田がこま切れになる）
    from skimage.morphology import skeletonize
    rmask = F == ROAD; sk = skeletonize(rmask)
    thin = rmask & ~sk
    if thin.any():
        F2 = F.copy(); F2[thin] = UNK; u = F2 == UNK
        _, (iy, ix) = ndi.distance_transform_edt(~np.isin(F2, [FOREST, PADDY, FIELD, TOWN]), return_indices=True)
        F = np.where(thin, F2[iy, ix], F)
        F[F == UNK] = PADDY
    sk2 = sk | np.roll(sk, 1, axis=1) | np.roll(sk, 1, axis=0)
    F = np.where(sk2 & ~np.isin(F, [BLDG, EXPWY]), ROAD, F).astype(np.uint8)
    # 住宅地の中の小さな森は消す
    F = despeckle(F, [FOREST], 60)
    np.save('/tmp/mapv/F_gsi.npy', F)
    flat = F.ravel(); out = []; i = 0
    while i < len(flat):
        v = flat[i]; n = 1
        while i + n < len(flat) and flat[i + n] == v and n < 1295: n += 1
        out.append('FPRBDSET'[v] + np.base_repr(n, 36).lower().zfill(2)); i += n
    open('/tmp/mapv/fine_rle_gsi.txt', 'w').write(''.join(out))
    pal = np.array([(46, 78, 46), (150, 186, 90), (210, 206, 196), (196, 96, 70), (176, 150, 104), (70, 84, 120), (236, 210, 110), (226, 160, 150)], np.uint8)
    cv2.imwrite('/tmp/mapv/F_gsi.png', cv2.cvtColor(np.repeat(np.repeat(pal[F], 2, 0), 2, 1), cv2.COLOR_RGB2BGR))
    print({k: int((F == k).sum()) for k in range(8)}, 'rle', len(''.join(out)))

if __name__ == '__main__':
    main()
