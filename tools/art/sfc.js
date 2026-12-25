/* 小谷の夏休み — ドット絵の見本帳（スーパーファミコン最終盤の水準をめざす）
 * ・色は素材ごとの「段階」（ランプ）で持ち、暗い側は青紫へ、明るい側は黄へ、色味をずらす
 * ・光は左上から。輪郭は暗い側だけ締め、明るい側は輪郭を抜く（選択的な輪郭）
 * ・ベタ塗りの中間は、市松・4×4の網で段階をまぜる（ディザ）
 * まずは見本帳（tools/art/gallery.html）で確かめ、承認ののちゲームへ移す。 */
(function (root) {
  'use strict';
  // ───── 色 ─────
  const H = h => { const n = parseInt(h.slice(1), 16); return (255 << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | (n >> 16); };
  const R = a => a.map(H);
  const P = {
    leaf: R(['#0e1f1c', '#163126', '#1f4630', '#2c5e36', '#3e7a3c', '#5a9744', '#7fb551', '#acd268', '#d8eb94']),
    pine: R(['#0b1a1e', '#11272a', '#183a37', '#224d43', '#2e6350', '#3f7b5c']),
    trunk: R(['#22140e', '#3a2418', '#5a3a24', '#7a5232', '#9a6c42']),
    grass: R(['#1c3a22', '#2a5230', '#3b6c38', '#538a42', '#73a84c', '#98c45c', '#c2dd7c']),
    rice: R(['#1f4a26', '#2f6b2e', '#4a8f36', '#6fae40', '#9ccb52', '#c8e47a']),
    ripe: R(['#5a4a1a', '#7d6a26', '#a68e34', '#c9ad48', '#e3cd6a', '#f3e6a0']),
    straw: R(['#4e3f24', '#6e5a34', '#8f7744', '#b39a5c', '#d3bf7c', '#ece0a8']),
    mud: R(['#2a1c14', '#3d2a1c', '#553b26', '#6e4e32', '#8a6640', '#a88252']),
    soil: R(['#3b2618', '#55371f', '#6e4b2a', '#8a6236', '#a87c46', '#c49a5e', '#dcb87a']),
    water: R(['#152648', '#1d3766', '#264d88', '#3266a6', '#4683c0', '#6aa6d4', '#a8d4ee', '#e8f6ff']),
    paddyW: R(['#3a5a6a', '#4a7486', '#5e8ea2', '#78aabc', '#98c4d2', '#bcdce6', '#e2f2f6']),
    asph: R(['#24252c', '#33343c', '#45474f', '#5a5c66', '#71747e', '#8e9199', '#b0b3ba']),
    dirt: R(['#5a4228', '#7a5c3a', '#9c7a4e', '#bf9e6c', '#d8bf8c']),
    stone: R(['#2e2e34', '#46464e', '#606068', '#7c7c84', '#9c9ca2', '#c0c0c4']),
    kawara: R(['#151a26', '#222a3c', '#323d56', '#46546f', '#5f6f8c', '#8090aa']),
    sekishu: R(['#2a0f0c', '#4a1a12', '#6e2a1a', '#924026', '#b45a34', '#d27c48', '#eaa46a']),
    wall: R(['#5e584e', '#827b6e', '#a69e8c', '#c8bfa8', '#e4dcc6', '#f6f0e0']),
    glass: R(['#18243a', '#25385a', '#36507a', '#5a7ea6', '#9cc0dc']),
    red: R(['#3a0c0c', '#6a1414', '#9a2018', '#c83a22', '#e86034', '#f69a5c']),
    white: R(['#8a8c96', '#b4b6be', '#d8d9de', '#f2f2f4', '#ffffff']),
    snow: R(['#6a7aa0', '#8e9cc0', '#b4c0dc', '#d8e0f0', '#f4f8ff']),
    skin: R(['#4a2418', '#7a3c26', '#a85a3a', '#d08356', '#eaa878', '#f6caa0', '#fde4c8']),
    ink: H('#0c0c12'), none: 0,
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const dith = (x, y, f) => f * 16 > BAYER[(y & 3) * 4 + (x & 3)] + 0.5;   // f 0..1 の割合で上の段へ
  // 段階をなめらかに：v 0..1 → ランプの段（ディザつき）
  const ramp = (r, v, x, y) => { const t = Math.max(0, Math.min(0.9999, v)) * (r.length - 1), i = Math.floor(t); return r[Math.min(r.length - 1, i + (dith(x, y, t - i) ? 1 : 0))]; };
  function hash(a, b, c) { let h = (a * 374761393 + b * 668265263 + (c || 0) * 1274126177) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  function Buf(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
  Buf.prototype.set = function (x, y, c) { x |= 0; y |= 0; if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c; };
  Buf.prototype.get = function (x, y) { x |= 0; y |= 0; return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0; };
  Buf.prototype.rect = function (x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); };
  Buf.prototype.shade = function (x, y, k) {   // 影：同じ色の段を下げる代わりに、暗い青をまぜる
    const i = (y | 0) * this.w + (x | 0); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const c = this.d[i], r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255;
    this.d[i] = (255 << 24) | (Math.round(b * (1 - k * 0.55) + 40 * k * 0.55) << 16) | (Math.round(g * (1 - k * 0.6) + 22 * k * 0.6) << 8) | Math.round(r * (1 - k * 0.65) + 24 * k * 0.65);
  };
  Buf.prototype.toCanvas = function () {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
    const g = c.getContext('2d'), img = g.createImageData(this.w, this.h); new Uint32Array(img.data.buffer).set(this.d); g.putImageData(img, 0, 0); return c;
  };
  // 文字の並びで描く小さな絵（'.' は透明）
  function spr(rows, map) { const h = rows.length, w = rows[0].length, px = new Uint32Array(w * h); rows.forEach((r, y) => [...r].forEach((ch, x) => { px[y * w + x] = map[ch] || 0; })); return { w, h, px }; }
  function blit(B, s, x0, y0, flip) { for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const c = s.px[y * s.w + (flip ? s.w - 1 - x : x)]; if (c) B.set(x0 + x, y0 + y, c); } }

  // ───── 木（広葉樹と杉）：球と円錐に左上から光を当て、段で塗る ─────
  function broadleaf(B, cx, cy, r, seed, pal) {
    pal = pal || P.leaf;
    // 葉のかたまりを3〜4つ重ねて、まるい輪郭をでこぼこに
    const blobs = [[0, 0, r], [-r * 0.45, r * 0.2, r * 0.7], [r * 0.45, r * 0.25, r * 0.7], [0, -r * 0.35, r * 0.72]];
    // 幹と落ちる影
    for (let y = 0; y < Math.max(2, r * 0.5); y++) { B.set(cx, cy + r * 0.7 + y, P.trunk[1]); B.set(cx + 1, cy + r * 0.7 + y, P.trunk[0]); }
    for (let y = -r; y <= r; y++) for (let x = -r * 1.4; x <= r * 1.4; x++) { const xx = cx + x, yy = cy + y; let inside = false, nz = 0;
      for (const [bx, by, br] of blobs) { const dx = x - bx, dy = y - by, d = (dx * dx + dy * dy) / (br * br); if (d <= 1) { inside = true; nz = Math.max(nz, Math.sqrt(1 - d)); } }
      if (!inside) continue;
      // 法線から明るさ：左上の光と、葉の房ごとの小さな凹凸
      const lx = -0.55, ly = -0.65, nx = x / (r * 1.3), ny = y / r;
      let v = 0.42 + (-(nx * lx + ny * ly)) * 0.38 + nz * 0.22 + (hash((xx / 3) | 0, (yy / 3) | 0, seed) - 0.5) * 0.18;
      // 房の影（3px ごとの小さな丸い陰）
      const cell = ((xx % 4) + 4) % 4, rowc = ((yy % 4) + 4) % 4; if (cell === 3 && rowc === 3) v -= 0.12;
      B.set(xx, yy, ramp(pal, v, xx, yy));
    }
    // 暗い側（右下）だけ輪郭を締める
    for (let y = -r - 1; y <= r + 1; y++) for (let x = -r * 1.5; x <= r * 1.5; x++) { const xx = (cx + x) | 0, yy = (cy + y) | 0; const c = B.get(xx, yy); if (!isLeaf(c, pal)) continue; if (x > -r * 0.2 || y > 0) { if (!isLeaf(B.get(xx + 1, yy), pal) && B.get(xx + 1, yy) !== P.trunk[1]) B.set(xx + 1, yy, pal[0]); if (!isLeaf(B.get(xx, yy + 1), pal)) B.set(xx, yy + 1, pal[0]); } }
  }
  const leafSet = new Map();
  function isLeaf(c, pal) { let s = leafSet.get(pal); if (!s) { s = new Set(pal); leafSet.set(pal, s); } return s.has(c); }
  function cedar(B, cx, cy, h, seed) {   // 杉：細い円錐を3段
    for (let y = 0; y < 3; y++) { B.set(cx, cy + h / 2 + y, P.trunk[1]); }
    for (let y = -h / 2; y <= h / 2; y++) { const t = (y + h / 2) / h, w = 1 + t * h * 0.36 + ((y + 99) % 4 === 0 ? -1 : 0);
      for (let x = -w; x <= w; x++) { const xx = cx + x, yy = cy + y, v = 0.55 - x / (w + 0.5) * 0.35 - t * 0.15 + (hash(xx, yy, seed) - 0.5) * 0.15; B.set(xx, yy, ramp(P.pine, v, xx, yy)); }
      B.set(cx + w + 1, cy + y, P.pine[0]);
    }
  }

  // 細線化（Zhang-Suen）：道のマスの集まりを、真ん中を通る1マスの線にする
  function thin(mask, W, H) {
    const m = Uint8Array.from(mask); let changed = true;
    const g = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : m[y * W + x];
    while (changed) { changed = false;
      for (const pass of [0, 1]) { const del = [];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!m[y * W + x]) continue;
          const p2 = g(x, y - 1), p3 = g(x + 1, y - 1), p4 = g(x + 1, y), p5 = g(x + 1, y + 1), p6 = g(x, y + 1), p7 = g(x - 1, y + 1), p8 = g(x - 1, y), p9 = g(x - 1, y - 1);
          const b = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9; if (b < 2 || b > 6) continue;
          const seq = [p2, p3, p4, p5, p6, p7, p8, p9, p2]; let a = 0; for (let i = 0; i < 8; i++) if (!seq[i] && seq[i + 1]) a++; if (a !== 1) continue;
          if (pass === 0 ? (p2 * p4 * p6 || p4 * p6 * p8) : (p2 * p4 * p8 || p2 * p6 * p8)) continue;
          del.push(y * W + x); }
        for (const i of del) m[i] = 0; if (del.length) changed = true; }
    }
    return m;
  }
  // ───── 地図（小谷の谷）：1マス＝4画素。森は木を並べ、田は株の列、道は舗装とあぜ道を分ける ─────
  function drawMap(opts) {
    const M = root.MAP2D; M.shapes();
    const W = M.W, Hh = M.H, S = 4, B = new Buf(W * S, Hh * S), base = M._base(), sea = opts.season || 'summer';
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= Hh) ? 0 : base[y * W + x];
    // 道の太さ：まわり3×3の道の数で、舗装（太い）か、あぜ道（細い）か
    const wide = new Uint8Array(W * Hh);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (at(x, y) === 2) { let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (at(x + i, y + j) === 2) n++; wide[y * W + x] = n >= 5 ? 1 : 0; }
    // 田んぼの区切り（あぜ）：ゆがんだ格子
    const plot = (px, py) => { const gx = Math.floor((px + Math.sin(py * 0.05) * 6) / 26), gy = Math.floor((py + Math.sin(px * 0.04) * 5) / 20); return gx * 997 + gy; };
    for (let py = 0; py < Hh * S; py++) for (let px = 0; px < W * S; px++) {
      const cx = (px / S) | 0, cy = (py / S) | 0, k = at(cx, cy);
      let c;
      const kk = k === 2 ? 1 : k;
      if (kk === 1) {   // 田（道のマスも下地は田。道はあとで線として描く）
        const p = plot(px, py), pr = plot(px + 1, py), pd = plot(px, py + 1), pl = plot(px - 1, py), pu = plot(px, py - 1), edge = p !== pr || p !== pd;
        const pv = hash(p, 7), ripe = sea === 'autumn', vert = pv < 0.35;
        // あぜ：明るい草の線と、その下（右）に田へ落ちる細い影
        if (edge) c = sea === 'winter' ? ramp(P.straw, 0.2, px, py) : ramp(P.grass, 0.88, px, py);
        else if (p !== pu || p !== pl) c = sea === 'winter' ? ramp(P.straw, 0.15, px, py) : sea === 'spring' ? P.paddyW[0] : P.rice[0];
        else if (sea === 'winter') c = ramp(P.straw, 0.45 + ((py % 3 === 0) ? -0.25 : 0) + (pv - 0.5) * 0.2, px, py);
        else if (sea === 'spring') { const row = (px % 4 === 1 && py % 3 === 0); c = row ? ramp(P.rice, 0.65, px, py) : ramp(P.paddyW, 0.55 + (pv - 0.5) * 0.25 + ((px + py * 3) % 23 === 0 ? 0.35 : 0), px, py); }
        else { const row = (vert ? px : py) % 3; c = ramp(ripe ? P.ripe : P.rice, (row === 0 ? 0.3 : row === 1 ? 0.6 : 0.76) + (pv - 0.5) * 0.22 + (hash(vert ? px : px >> 1, vert ? py >> 1 : py, 3) - 0.5) * 0.1, px, py); }
      } else if (k === 0) c = ramp(P.leaf, 0.12 + hash(px >> 2, py >> 2, 5) * 0.1, px, py);   // 森の下（木で隠れる）
      else c = ramp(P.grass, 0.55 + hash(px >> 1, py >> 1, 11) * 0.2, px, py);   // 建物・住宅地の下地（庭の緑）
      B.set(px, py, c);
    }
    // 道：マスの集まりを細線にして、つながったマスどうしを線で結ぶ。太い道（舗装）は幅4、あぜ道は幅2
    const rmask = new Uint8Array(W * Hh); for (let i = 0; i < W * Hh; i++) rmask[i] = base[i] === 2 ? 1 : 0;
    const sk = thin(rmask, W, Hh), segs = [];
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (sk[y * W + x]) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y < Hh && X < W && sk[Y * W + X]) { if (dx && dy && (sk[y * W + X] || sk[Y * W + x])) continue; segs.push([x, y, X, Y, wide[y * W + x] && wide[Y * W + X]]); } }
    const seg = (x0, y0, x1, y1, r, fn) => { const ax = x0 * S + 2, ay = y0 * S + 2, bx = x1 * S + 2, by = y1 * S + 2, L = Math.hypot(bx - ax, by - ay) || 1; for (let t = 0; t <= L; t += 0.5) { const cx2 = ax + (bx - ax) * t / L, cy2 = ay + (by - ay) * t / L; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 0.3) fn(Math.round(cx2 + i), Math.round(cy2 + j), Math.hypot(i, j) / (r + 0.01)); } };
    for (const [x0, y0, x1, y1, w] of segs) seg(x0, y0, x1, y1, w ? 2.6 : 1.0, (x, y) => B.shade(x + 1, y + 1, w ? 0.25 : 0.15));          // 道の影
    for (const [x0, y0, x1, y1, w] of segs) seg(x0, y0, x1, y1, w ? 2.4 : 0.9, (x, y, d) => B.set(x, y, w ? (d > 0.8 ? P.asph[2] : ramp(P.asph, 0.6 + (hash(x, y, 9) - 0.5) * 0.12, x, y)) : ramp(P.dirt, 0.7 + (hash(x, y, 9) - 0.5) * 0.2, x, y)));
    for (const [x0, y0, x1, y1, w] of segs) if (w) seg(x0, y0, x1, y1, 0.4, (x, y) => { if (((x + y) >> 1) % 6 === 0) B.set(x, y, P.white[1]); });   // 舗装の白線
    // 川：岸の石垣 → 水の段 → きらめき
    const strokePts = (pts, wd, fn) => { const sc = 0.4 * S; for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; const ax = (x0 - 600) * sc, ay = (y0 - 40) * sc, bx = (x1 - 600) * sc, by = (y1 - 40) * sc, L = Math.hypot(bx - ax, by - ay); for (let t = 0; t <= L; t += 0.5) { const px = ax + (bx - ax) * t / L, py = ay + (by - ay) * t / L, nx = -(by - ay) / L, ny = (bx - ax) / L; for (let o = -wd; o <= wd; o += 0.5) fn(Math.round(px + nx * o), Math.round(py + ny * o), Math.abs(o) / wd, o); } } };
    strokePts(M._lines.irino, 6, (x, y, d, o) => { if (at((x / S) | 0, (y / S) | 0) === 2 && d < 0.8) return; B.set(x, y, d > 0.82 ? ramp(P.stone, 0.55 - (o > 0 ? 0.25 : 0), x, y) : ramp(P.water, 0.55 - d * 0.35 + ((x * 3 + y * 7) % 29 === 0 ? 0.4 : 0), x, y)); });
    // 線路：砂利 → 枕木 → レール2本
    strokePts(M._lines.rail, 3.2, (x, y, d, o) => { B.set(x, y, d > 0.75 ? ramp(P.stone, 0.3, x, y) : (Math.round(o * 2) % 5 === 0 ? P.trunk[2] : ramp(P.stone, 0.45 + hash(x, y, 13) * 0.25, x, y))); });
    strokePts(M._lines.rail, 1.6, (x, y, d) => { if (d > 0.7 && d < 1.01) B.set(x, y, P.white[2]); });
    // 高速道路：舗装 → ガードレール → 車線の破線
    strokePts(M._lines.exp, 9, (x, y, d, o) => { B.set(x, y, d > 0.9 ? P.white[1] : d > 0.82 ? P.stone[2] : ramp(P.asph, 0.32 + (hash(x, y, 17) - 0.5) * 0.12, x, y)); });
    strokePts(M._lines.exp, 0.6, (x, y) => { if (((x + y) >> 2) % 3 === 0) B.set(x, y, P.white[3]); });
    // 住宅地と建物：家を並べる（屋根は石州瓦の赤茶と、いぶし瓦の青黒）
    const houses = [];
    for (let y = 0; y < Hh; y += 3) for (let x = 0; x < W; x += 4) { let ok = 0, rd = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { if (at(x + i, y + j) === 4) ok++; if (sk[(y + j) * W + x + i]) rd++; } const r = hash(x, y, 21); if (ok >= 10 && !rd && r < 0.82) houses.push([x * S + 1 + Math.round((hash(x, y, 25) - 0.5) * 3), y * S + 1, r]); }
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (at(x, y) === 3 && at(x - 1, y) !== 3 && at(x, y - 1) !== 3) houses.push([x * S - 2, y * S - 2, hash(x, y, 23), true]);
    houses.sort((a, b) => a[1] - b[1]);
    for (const [hx, hy, r, lone] of houses) house(B, hx, hy, r < 0.45 ? P.sekishu : r < 0.85 ? P.kawara : P.wall, lone ? 12 : 13, lone ? 10 : 10);
    // 区画（田畑）：形のマスに、手入れの具合で稲・畝・草を描く。枠は状態ごと
    const st = opts.state || {}, grass = opts.grass || {};
    for (const [pid, Pp] of Object.entries(M.PARCELS)) {
      const inS = new Set(Pp.cells), field = Pp.field, g = grass[pid] ?? 40;
      for (const i of Pp.cells) { const cx = i % W, cy = (i / W) | 0;
        for (let j = 0; j < S; j++) for (let k2 = 0; k2 < S; k2++) { const x = cx * S + k2, y = cy * S + j;
          const edgeT = !inS.has(i - W) && j === 0, edgeL = !inS.has(i - 1) && k2 === 0, edgeB = !inS.has(i + W) && j === S - 1, edgeR = !inS.has(i + 1) && k2 === S - 1;
          let c;
          if (edgeT || edgeL) c = ramp(P.grass, 0.9, x, y); else if (edgeB || edgeR) c = P.grass[1];
          else if (field) c = (y % 4 < 2) ? ramp(P.soil, 0.62 - (y % 4) * 0.2, x, y) : ramp(P.soil, 0.25, x, y);
          else c = sea === 'winter' ? ramp(P.straw, 0.5 + (y % 3 === 0 ? -0.25 : 0), x, y) : sea === 'spring' ? ((x % 4 === 1 && y % 3 === 0) ? P.rice[3] : ramp(P.paddyW, 0.55, x, y)) : ramp(sea === 'autumn' ? P.ripe : P.rice, (y % 3 === 0 ? 0.4 : 0.75), x, y);
          // 草の伸び具合：荒れるほど、背の高い草（明るい黄緑と枯れ色）が覆う
          const n = hash(x, y, pid * 3);
          if (field && g < 60 && Pp.cells.length && (x + y * 2) % 7 === 0 && y % 4 === 0) c = P.leaf[6];   // 畝の作物
          B.set(x, y, c);
        } }
      // 草の伸び具合：30を超えると株が混じり、60を超えると穂（秋は黄、夏は白い花）、85を超えると若木
      if (g > 30) { const WP = sea === 'winter' ? R(['#2a2218', '#3e3222', '#58462e', '#74603c', '#927a4e', '#b09a6a']) : sea === 'autumn' ? R(['#2a2814', '#3e3a1a', '#585222', '#746c2e', '#928a3e', '#b0a656']) : R(['#142a12', '#1e3e18', '#2c5620', '#3e6e28', '#568a34', '#76a446', '#9cc062']);
        const dens = g < 60 ? (g - 30) / 30 * 0.35 : g < 85 ? 0.55 + (g - 60) / 25 * 0.35 : 1, big = g < 60 ? 1.2 : g < 85 ? 2 : 2.6, sap = [];
        const blb = (bx, by, r) => { for (let j = -r; j <= r * 0.7; j++) for (let i = -r * 1.2; i <= r * 1.2; i++) { if ((i / (r * 1.2)) ** 2 + (j / r) ** 2 > 1) continue; const X = (bx + i) | 0, Y = (by + j) | 0, ci = ((Y / S) | 0) * W + ((X / S) | 0); if (!inS.has(ci)) continue; B.set(X, Y, WP[Math.max(0, Math.min(WP.length - 1, Math.round((0.6 - i / (r * 3) - j / (r * 2.2) + (j > r * 0.35 ? -0.25 : 0)) * (WP.length - 1))))]); } };
        for (const i of Pp.cells) { const cx = i % W, cy = (i / W) | 0; for (let q = 0; q < 2; q++) { const hx = hash(cx, cy * 2 + q, pid * 7); if (hx > dens) continue; const bx = cx * S + hash(cx, cy, q + 3) * S, by = cy * S + hash(cy, cx, q + 5) * S;
          if (g >= 85 && hash(cx, cy, 99) < 0.025) { sap.push([bx, by]); continue; }
          blb(bx, by, big * (0.7 + hx * 0.6));
          const fl = hash(cx, cy, q + 11); if (g >= 60 && fl < 0.18) { if (sea === 'autumn') { B.set(bx, by - big - 1, P.ripe[5]); B.set(bx, by - big, P.ripe[4]); B.set(bx + 1, by - big, P.ripe[3]); } else if (sea === 'summer') B.set(bx, by - big, P.white[4]); else if (sea === 'winter') { B.set(bx, by - big - 1, P.straw[2]); B.set(bx, by - big, P.straw[1]); } } } }
        for (const [bx, by] of sap) broadleaf(B, bx, by - 3, 3, (bx | 0) + pid, sea === 'winter' ? R(['#1e2420', '#2c322c', '#3c443a', '#4e5848', '#606c58', '#76826a', '#8e9a80', '#a8b498', '#c4ccb4']) : sea === 'autumn' ? R(['#2a1006', '#4a1a0a', '#7a2a10', '#a83a16', '#cc5420', '#e8782e', '#f4a04a', '#f8c478', '#fce0b0']) : undefined);
      }
      // 枠：区画の形のふち（外側）に沿って。山場は橙、契約は金の二重、刈ってよいは明るい緑、頼めそうは黄土の点線
      const s2 = st[pid]; if (!s2) continue;
      const rings = M.outline ? [1, 2, 3].map(d => M.outline(+pid, d)) : [];
      const fr = { ok: [[P.leaf[7], P.leaf[6]], 0], ask: [[P.sekishu[6], 0], 1], contract: [[P.ripe[5], P.ripe[3]], 0], yamaba: [[P.red[5], P.red[4]], 0] }[s2];
      rings.forEach((cells, d) => { if (d > (s2 === 'contract' ? 1 : 0)) return; for (const ci of cells) { const cx = ci % W, cy = (ci / W) | 0; for (let j = 0; j < S; j++) for (let k2 = 0; k2 < S; k2++) { const x = cx * S + k2, y = cy * S + j; if (fr[1] && ((x + y) >> 1) % 3 === 0) continue; const col = fr[0][d] || 0; if (col) B.set(x, y, (k2 === 0 || j === 0) ? col : fr[0][1] || col); } } });
    }
    // 森：木を並べる（下から上へ重ならないよう、上から順に）
    const trees = [];
    for (let y = 0; y < Hh * S; y += 5) for (let x = 0; x < W * S; x += 6) { const jx = x + (hash(x, y, 31) - 0.5) * 5, jy = y + (hash(x, y, 33) - 0.5) * 4; if (at((jx / S) | 0, (jy / S) | 0) === 0) trees.push([jx, jy, hash(x, y, 35)]); }
    for (const [tx, ty, r] of trees) {
      if (sea === 'winter' && r < 0.4) broadleaf(B, tx | 0, ty | 0, 4.6, (tx * 7) | 0, R(['#1c1a1a', '#2e2a26', '#463c32', '#5e5040', '#7a6a52', '#988670', '#b8a690', '#d4c6b0', '#eee4d4']));
      else if (r < 0.28) cedar(B, tx | 0, ty | 0, 10, (tx * 7) | 0); else broadleaf(B, tx | 0, ty | 0, 4.4 + r * 1.4, (tx * 7) | 0, r > 0.9 && sea === 'autumn' ? R(['#2a0e08', '#4a1a0e', '#7a2e12', '#a8461a', '#cf6a24', '#e8962e', '#f4c050', '#f8dc80', '#fff0b4']) : P.leaf);
    }
    // 目印の建物と持ち主の家（木より手前に）
    const P0 = M._p0, at0 = k => [Math.round((P0[k][0] - 600) * 0.4 * S), Math.round((P0[k][1] - 40) * 0.4 * S)];
    landmarks(B, at0, sea);
    for (const [pid, xy] of Object.entries(M._homes)) { const x = Math.round((xy[0] - 600) * 0.4 * S) - 7, y = Math.round((xy[1] - 40) * 0.4 * S) - 6; garden(B, x - 2, y + 8, 18, 6); house(B, x, y, P.sekishu, 14, 11); }
    // 森のふちが田へ落とす影（右下へ）
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (at(x, y) !== 0 && (at(x - 1, y) === 0 || at(x, y - 1) === 0)) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) if (dith(x * S + i, y * S + j, 0.5)) B.shade(x * S + i, y * S + j, at(x - 1, y - 1) === 0 ? 0.5 : 0.3);
    return B;
  }
  // 家：屋根（瓦の段と棟）・白壁・窓・右下の影
  function house(B, x0, y0, roof, w, h) {
    const rh = Math.round(h * 0.55);
    for (let y = 0; y < h + 2; y++) for (let x = 2; x < w + 2; x++) if (y > 2 && x > w - 2 || y > h - 1) B.shade(x0 + x, y0 + y, 0.5);   // 影
    for (let y = 0; y < rh; y++) for (let x = 0; x < w; x++) { const tile = (x + (y % 2) * 1) % 2 === 0, top = y === 0, v = top ? 0.95 : 0.25 + (1 - y / rh) * 0.45 + (tile ? 0.12 : 0) - (x > w * 0.6 ? 0.15 : 0); B.set(x0 + x, y0 + y, ramp(roof, v, x0 + x, y0 + y)); }
    for (let x = 0; x < w; x++) B.set(x0 + x, y0 + rh, roof[0]);   // 軒の影
    for (let y = rh + 1; y < h; y++) for (let x = 1; x < w - 1; x++) { const win = (y === rh + 2) && (x % 4 === 2); B.set(x0 + x, y0 + y, win ? P.glass[2] : ramp(P.wall, 0.75 - (x > w * 0.6 ? 0.2 : 0), x0 + x, y0 + y)); }
    for (let y = rh + 1; y < h; y++) { B.set(x0, y0 + y, P.wall[1]); B.set(x0 + w - 1, y0 + y, P.wall[0]); }
  }
  function garden(B, x0, y0, w, h) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) B.set(x0 + x, y0 + y, ramp(P.grass, 0.7 + hash(x0 + x, y0 + y, 41) * 0.2, x0 + x, y0 + y)); }
  function box(B, x0, y0, w, h, fn) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x, y, x0 + x, y0 + y); if (c) B.set(x0 + x, y0 + y, c); } }
  function shadowBox(B, x0, y0, w, h) { for (let y = 2; y < h + 3; y++) for (let x = 3; x < w + 3; x++) if (x >= w || y >= h) B.shade(x0 + x, y0 + y, 0.5); }
  function landmarks(B, at0, sea) {
    // 学校：3階建ての校舎（白い壁・窓の列・平らな屋上）と運動場（トラック）
    { const [cx, cy] = at0('school'), x0 = cx - 22, y0 = cy - 14;
      box(B, x0 + 2, y0 + 20, 40, 24, (x, y, X, Y) => { const ox = (x - 20) / 18, oy = (y - 12) / 10, e = ox * ox + oy * oy; return e < 1 && e > 0.72 ? P.white[2] : ramp(P.dirt, 0.65 + hash(X, Y, 43) * 0.15, X, Y); });
      shadowBox(B, x0, y0, 44, 18);
      box(B, x0, y0, 44, 18, (x, y, X, Y) => y < 3 ? ramp(P.stone, y === 0 ? 0.9 : 0.6, X, Y) : x === 0 || x === 43 ? P.wall[1] : (y % 5 === 4) ? P.wall[2] : (x % 4 === 1 || x % 4 === 2) && y % 5 > 0 && y % 5 < 3 ? (y % 5 === 1 ? P.glass[3] : P.glass[2]) : ramp(P.wall, 0.85 - (x > 30 ? 0.12 : 0), X, Y));
      box(B, x0 + 19, y0 - 3, 6, 4, (x, y) => y === 0 ? P.wall[3] : x === 2 || x === 3 ? P.ink : P.wall[4]);   // 時計塔
      for (let y = 0; y < 16; y++) B.set(x0 + 47, y0 - 4 + y, P.stone[4]); box(B, x0 + 48, y0 - 4, 5, 3, () => P.white[3]); }
    // 駅：ホームの屋根と小さな駅舎
    { const [cx, cy] = at0('station'), x0 = cx - 26, y0 = cy - 30;
      shadowBox(B, x0, y0, 52, 5); box(B, x0, y0, 52, 5, (x, y, X, Y) => y === 0 ? P.white[2] : y === 4 ? P.stone[1] : ramp(P.kawara, 0.55 - y * 0.08, X, Y));
      shadowBox(B, x0 + 18, y0 + 7, 14, 10); box(B, x0 + 18, y0 + 7, 14, 10, (x, y, X, Y) => y < 4 ? ramp(P.kawara, 0.7 - y * 0.1, X, Y) : x % 4 === 2 && y > 5 && y < 8 ? P.glass[3] : ramp(P.wall, 0.82, X, Y)); }
    // 神社：鳥居（朱）と、杉に囲まれた本殿
    { const [cx, cy] = at0('shrine'), x0 = cx - 6, y0 = cy - 6;
      box(B, x0 + 12, y0 - 8, 14, 10, (x, y, X, Y) => y < 5 ? ramp(P.kawara, 0.75 - y * 0.12 + (x % 2) * 0.05, X, Y) : x === 0 || x === 13 ? P.trunk[2] : y === 5 ? P.trunk[1] : ramp(P.wall, 0.75, X, Y));
      for (let y = 0; y < 10; y++) { B.set(x0, y0 + y, P.red[3]); B.set(x0 + 1, y0 + y, P.red[2]); B.set(x0 + 8, y0 + y, P.red[3]); B.set(x0 + 9, y0 + y, P.red[2]); }
      for (let x = -2; x < 12; x++) { B.set(x0 + x, y0, P.red[4]); B.set(x0 + x, y0 + 1, P.ink); B.set(x0 + x, y0 + 3, P.red[3]); }
      for (let y = 10; y < 16; y++) for (let x = 3; x < 7; x++) B.set(x0 + x, y0 + y, ramp(P.stone, 0.75, x0 + x, y0 + y)); }
    // 集会所：平屋（いぶし瓦）と駐車場
    { const [cx, cy] = at0('hall'), x0 = cx - 11, y0 = cy - 8;
      box(B, x0 - 4, y0 + 13, 30, 9, (x, y, X, Y) => x % 6 === 0 && y < 6 ? P.white[2] : ramp(P.asph, 0.5, X, Y)); shadowBox(B, x0, y0, 22, 13); house(B, x0, y0, P.kawara, 22, 13); }
    // お好み焼き屋：赤い日よけと暖簾
    { const [cx, cy] = at0('shop'), x0 = cx - 7, y0 = cy - 6; shadowBox(B, x0, y0, 14, 11); house(B, x0, y0, P.kawara, 14, 11); box(B, x0, y0 + 6, 14, 2, (x) => x % 2 ? P.red[3] : P.white[3]); box(B, x0 + 5, y0 + 8, 4, 2, () => P.red[2]); }
    // 組合の倉庫：トタン屋根（波板の縞と、さび）
    { const [cx, cy] = at0('barn'), x0 = cx - 10, y0 = cy - 7; shadowBox(B, x0, y0, 20, 12); box(B, x0, y0, 20, 12, (x, y, X, Y) => y < 8 ? (x % 2 ? ramp(P.stone, 0.75 - y * 0.05, X, Y) : ramp(P.stone, 0.45 - y * 0.05, X, Y)) + 0 && ((hash(x, y, 47) < 0.08) ? P.sekishu[3] : (x % 2 ? ramp(P.stone, 0.75 - y * 0.05, X, Y) : ramp(P.stone, 0.45 - y * 0.05, X, Y))) : x > 6 && x < 13 ? P.asph[1] : ramp(P.wall, 0.6, X, Y)); }
    // 実家：石州瓦の母屋と白壁の蔵、庭の柿の木
    { const [cx, cy] = at0('home'), x0 = cx - 10, y0 = cy - 8; garden(B, x0 - 4, y0 - 4, 30, 24); shadowBox(B, x0, y0, 18, 14); house(B, x0, y0, P.sekishu, 18, 14); shadowBox(B, x0 + 20, y0 + 2, 8, 10); house(B, x0 + 20, y0 + 2, P.kawara, 8, 10); broadleaf(B, x0 - 1, y0 + 16, 3.5, 51); }
    // 小谷SA：駐車場の白線と車
    for (const [ax, ay, bx, by] of root.MAP2D._sa) { const x0 = Math.round((ax - 600) * 0.4 * 4), y0 = Math.round((ay - 40) * 0.4 * 4), w = Math.round((bx - ax) * 1.6), h = Math.round((by - ay) * 1.6);
      box(B, x0, y0, w, h, (x, y, X, Y) => x === 0 || y === 0 || x === w - 1 || y === h - 1 ? P.white[1] : (x % 7 === 0 && (y % 14) < 10) ? P.white[2] : ramp(P.asph, 0.45, X, Y));
      for (let k = 0; k < (w * h) / 90; k++) { const x = x0 + 2 + Math.floor(hash(k, x0, 53) * (w - 6)), y = y0 + 2 + Math.floor(hash(k, y0, 55) * (h - 5)); const col = [P.red[3], P.white[3], P.glass[3], P.ripe[4], P.asph[0]][k % 5]; box(B, x, y, 5, 3, (xx, yy) => yy === 0 ? P.glass[2] : col); } }
    // ため池
    { const [cx, cy] = at0('pond'); box(B, cx - 14, cy - 9, 28, 18, (x, y, X, Y) => { const e = ((x - 14) / 14) ** 2 + ((y - 9) / 9) ** 2; return e > 1 ? 0 : e > 0.78 ? ramp(P.stone, 0.6 - (y > 9 ? 0.3 : 0), X, Y) : ramp(P.water, 0.35 + (y < 6 ? 0.2 : 0) + ((X * 3 + Y * 7) % 31 === 0 ? 0.5 : 0), X, Y); }); }
  }
  // ───── 人物の胸像（48×56）：形の目印（帽子・タオル・三角巾・烏帽子・前掛け）で見分ける ─────
  const PR = {
    hairK: R(['#0e0c12', '#1c1820', '#2e2830', '#463c44', '#5e5258']), hairG: R(['#3a3a44', '#5e5e6a', '#8a8a94', '#b4b4bc', '#dcdce0']), hairB: R(['#2a160e', '#46281a', '#663c26', '#8a5634', '#ae7446']),
    navy: R(['#10162a', '#1a2444', '#283a66', '#3a5288', '#5672a8', '#7e98c4']), olive: R(['#1e2414', '#2e3a1e', '#44542a', '#5e7038', '#7c8e4a', '#a0b066']),
    grey: R(['#22242a', '#363a42', '#4e545e', '#6a727c', '#8c949c', '#b4bac0']), pink: R(['#3a1424', '#5e2238', '#8a3650', '#b4506a', '#d47a8e', '#ecaab6']),
    green: R(['#0e2416', '#16381e', '#22502a', '#326c38', '#4a8a46', '#6aa858']), straw: R(['#4a3618', '#6e5426', '#957636', '#bb9a4c', '#dcc070', '#f2e0a0']),
    whiteC: R(['#6e7282', '#9096a6', '#b4b8c6', '#d6d8e2', '#eeeef4', '#ffffff']), asagi: R(['#10283a', '#18405a', '#22607e', '#3484a4', '#56a8c4', '#86cade']),
    orange: R(['#3a1a0a', '#6a2e10', '#9a4818', '#c86a24', '#e8923a', '#f6bc6a']), tenugui: R(['#0e1a3a', '#1a2e5e', '#28468a', '#4268b2', '#7a9ad4', '#c4d4f0']),
  };
  // 帯（ディザなし）：SFC の顔は、まだらにせず、はっきりした色の帯で塗る
  const band = (r, v) => r[Math.max(0, Math.min(r.length - 1, Math.round(v * (r.length - 1))))];
  function portrait(spec) {
    const B = new Buf(48, 56), cx = 24, cy = 26;
    const ell = (x, y, ex, ey, rx, ry) => ((x - ex) / rx) ** 2 + ((y - ey) / ry) ** 2;
    const skin = P.skin, cl = PR[spec.cloth] || PR.navy, hp = PR[spec.hair] || PR.hairK;
    // ── 服（肩・胸）：帯で塗り、しわの線を入れる
    for (let y = 41; y < 56; y++) for (let x = 1; x < 47; x++) {
      const w = 11 + (y - 41) * 1.9; if (Math.abs(x - cx) > w) continue;
      let v = 0.62 - (x - cx) / w * 0.32 - (y - 41) / 50;
      if ((x === cx - 9 + Math.round((y - 41) * 0.5) || x === cx + 10 - Math.round((y - 41) * 0.3)) && y > 45) v -= 0.25;   // しわ
      B.set(x, y, band(cl, v));
    }
    // 首（あごの影）
    for (let y = 36; y < 44; y++) for (let x = cx - 4; x <= cx + 4; x++) B.set(x, y, band(skin, y < 39 ? 0.3 : 0.45 - (x > cx + 1 ? 0.15 : 0)));
    if (spec.collar === 'v') for (let y = 41; y < 50; y++) { const d = Math.round((y - 41) * 0.55); for (let x = cx - 5 + d; x <= cx + 5 - d; x++) B.set(x, y, band(skin, 0.45 - (x > cx ? 0.12 : 0))); B.set(cx - 6 + d, y, band(cl, 0.85)); B.set(cx + 6 - d, y, band(cl, 0.2)); }
    if (spec.kimono) for (let y = 41; y < 56; y++) { const d = Math.round((y - 41) * 0.75); for (let k = 0; k < 3; k++) { B.set(cx - 6 + d + k, y, band(PR.whiteC, 0.9 - k * 0.1)); B.set(cx + 6 - d - k, y, band(PR.whiteC, 0.6 - k * 0.08)); } }
    if (spec.towel) for (let y = 39; y < 46; y++) for (let x = cx - 13; x <= cx + 13; x++) { if (Math.abs(x - cx) < 6 && y < 43) continue; if (Math.abs(x - cx) > 13 - Math.max(0, 43 - y) * 0.5) continue; B.set(x, y, band(PR.whiteC, (y < 42 ? 0.95 : 0.7) - (x > cx ? 0.25 : 0) - ((x + y) % 5 === 0 ? 0.15 : 0))); }
    if (spec.apron) for (let y = 47; y < 56; y++) for (let x = cx - 9; x <= cx + 9; x++) B.set(x, y, band(PR[spec.apron], 0.7 - (x > cx + 4 ? 0.25 : 0) - (y > 53 ? 0.1 : 0)));
    if (spec.apron && spec.straps !== false) for (let y = 41; y < 47; y++) { B.set(cx - 8, y, band(PR[spec.apron], 0.6)); B.set(cx + 8, y, band(PR[spec.apron], 0.4)); }
    if (spec.tag) { for (let y = 48; y < 51; y++) for (let x = cx + 3; x < cx + 9; x++) B.set(x, y, y === 48 ? PR.whiteC[5] : PR.whiteC[4]); B.set(cx + 4, 49, P.ink); B.set(cx + 6, 49, P.ink); }
    // ── 顔：形（丸・面長・角・細）。光は左上。明るい面・中間・影の3帯＋輪郭の濃い帯
    const fw = spec.face === 'round' ? 11 : spec.face === 'slim' ? 9 : 10, fh = spec.face === 'long' ? 14 : 13, jaw = spec.face === 'square' ? 0.55 : spec.face === 'round' ? 0.7 : 0.95;
    const inFace = (x, y) => { const t = (y - (cy - fh)) / (fh * 2); const w = fw * (t < 0.55 ? Math.sqrt(Math.max(0, 1 - ((0.55 - t) / 0.6) ** 2)) * 0.15 + 0.85 : 1 - (t - 0.55) * jaw) + 0.5; return t >= 0 && t <= 1 && Math.abs(x - cx) <= w; };
    for (let y = cy - fh; y <= cy + fh; y++) for (let x = cx - fw - 1; x <= cx + fw + 1; x++) {
      if (!inFace(x, y)) continue;
      const edgeR = !inFace(x + 1, y) || !inFace(x + 2, y), edgeB = !inFace(x, y + 1) || !inFace(x, y + 2);
      let v = 0.66;
      if (x > cx + 3) v = 0.5;            // 右半分は中間
      if (edgeR || edgeB) v = 0.33;       // 右と下のふちは影
      if (x < cx - 3 && y < cy + 2 && !(!inFace(x - 1, y))) v = 0.78;   // 左のほお・ひたいは明るい
      if (y > cy + 9 && x > cx - 2) v -= 0.1;
      B.set(x, y, band(skin, v));
    }
    // 耳
    for (const sx of [-1, 1]) for (let y = cy - 2; y <= cy + 3; y++) { const x = cx + sx * (fw + 1); B.set(x, y, band(skin, sx < 0 ? 0.62 : 0.4)); if (y > cy - 2 && y < cy + 3) B.set(x + sx, y, band(skin, sx < 0 ? 0.5 : 0.3)); B.set(x, cy, band(skin, 0.3)); }
    // ── 目：白目・黒目・光。年配は細く、若い人は大きく
    const ey = cy + 1, old = spec.age >= 60;
    for (const sx of [-1, 1]) { const ex = cx + sx * 5 - (sx > 0 ? 0 : 1);
      if (old) { B.set(ex - 1, ey, P.ink); B.set(ex, ey, P.ink); B.set(ex + 1, ey, P.ink); B.set(ex + 2, ey, band(skin, 0.3)); B.set(ex, ey + 1, band(skin, 0.4)); B.set(ex + (sx > 0 ? 2 : -1), ey - 1, band(skin, 0.35)); }   // 細い目と目尻のしわ
      else {
        for (let i = -1; i <= 2; i++) B.set(ex + i, ey - 1, P.ink);           // まぶた
        B.set(ex - 1, ey, PR.whiteC[4]); B.set(ex, ey, spec.eye || PR.hairB[1]); B.set(ex + 1, ey, spec.eye || PR.hairB[1]); B.set(ex + 2, ey, PR.whiteC[3]);
        B.set(ex, ey + 1, spec.eye || PR.hairB[0]); B.set(ex + 1, ey + 1, P.ink); B.set(ex - 1, ey + 1, band(skin, 0.45)); B.set(ex + 2, ey + 1, band(skin, 0.45));
        B.set(ex, ey, PR.whiteC[5]);                                           // 光
        if (spec.lash) B.set(ex + (sx > 0 ? 3 : -2), ey - 1, P.ink);
      }
      // 眉：太さで性格を出す
      const bc = old ? PR.hairG[3] : (spec.brow || hp)[1];
      for (let i = -1; i <= 2; i++) { B.set(ex + i, ey - 4 + (spec.browUp && ((sx < 0 && i === -1) || (sx > 0 && i === 2)) ? 1 : 0), bc); if (spec.thickBrow) B.set(ex + i, ey - 3, bc); }
    }
    // 鼻：光の当たる左と、影の右下
    B.set(cx, cy + 3, band(skin, 0.85)); B.set(cx, cy + 4, band(skin, 0.7)); B.set(cx + 1, cy + 4, band(skin, 0.3)); B.set(cx + 1, cy + 5, band(skin, 0.25)); B.set(cx, cy + 5, band(skin, 0.4));
    // 口
    const my = cy + 8;
    if (spec.smile) { for (let i = -2; i <= 2; i++) B.set(cx + i, my, P.skin[1]); B.set(cx - 3, my - 1, P.skin[1]); B.set(cx + 3, my - 1, P.skin[1]); for (let i = -1; i <= 1; i++) B.set(cx + i, my + 1, P.sekishu[4]); }
    else { for (let i = -2; i <= 1; i++) B.set(cx + i, my, P.skin[1]); B.set(cx, my + 1, band(skin, 0.4)); }
    if (spec.blush) { for (const x of [cx - 8, cx - 7, cx + 6, cx + 7]) B.set(x, cy + 5, P.sekishu[5]); }
    if (old) { B.set(cx - 7, cy + 7, band(skin, 0.4)); B.set(cx + 6, cy + 7, band(skin, 0.3)); B.set(cx - 4, cy - 6, band(skin, 0.5)); B.set(cx - 2, cy - 6, band(skin, 0.5)); }   // ほうれい線と額のしわ
    if (spec.beard) { for (let y = cy + 9; y < cy + 14; y++) for (let x = cx - 9; x <= cx + 9; x++) { if (!inFace(x, y)) continue; const edge = !inFace(x, y + 2) || !inFace(x + 2, y) || !inFace(x - 2, y); if (!edge && y < cy + 12) continue; B.set(x, y, band(PR.hairG, x < cx - 2 ? 0.6 : 0.4)); } for (let i = -3; i <= 3; i++) B.set(cx + i, my - 1, band(PR.hairG, i < 0 ? 0.6 : 0.45)); }
    // ── 髪：かたまりで塗り、流れに沿って光の筋
    if (spec.hairStyle !== 'none') for (let y = cy - fh - 5; y <= cy + 4; y++) for (let x = cx - fw - 4; x <= cx + fw + 4; x++) {
      const e = ell(x, y, cx, cy - 5, fw + 2.6, fh - 1.5); if (e > 1) continue;
      const faceIn = inFace(x, y) && y > cy - fh + (spec.hairStyle === 'fringe' ? 7 : spec.hairStyle === 'bald' ? 4 : 4);
      if (faceIn) continue;
      if (spec.hairStyle === 'bald' && y < cy - 6) continue;
      if (spec.hairStyle === 'short' && y > cy - 1 && Math.abs(x - cx) > fw + 1) continue;
      let v = 0.55 - (x - cx) / (fw * 4) - (y - (cy - fh)) / 40;
      if (e > 0.82) v -= 0.25;                                   // 外側は暗く
      const sw = Math.round((x - cx) * 0.6 + y * 0.9); if (sw % 5 === 0 && e < 0.7 && x < cx + 4) v += 0.28;   // 光の筋
      B.set(x, y, band(hp, v));
    }
    if (spec.hairStyle === 'bald') for (let y = cy - fh - 1; y < cy - 5; y++) for (let x = cx - fw; x <= cx + fw; x++) if (ell(x, y, cx, cy - 4, fw + 0.5, fh) <= 1 && !B.get(x, y)) B.set(x, y, band(skin, x < cx - 2 ? 0.85 : x > cx + 4 ? 0.4 : 0.66));   // 頭のてっぺん
    // ── かぶりもの
    const hat = spec.hat, top = cy - fh;
    const paint = (fn) => { for (let y = 0; y < 56; y++) for (let x = 0; x < 48; x++) { const c = fn(x, y); if (c) B.set(x, y, c); } };
    if (hat === 'straw') paint((x, y) => { const crown = ell(x, y, cx, top - 1, 9.5, 6.5) <= 1 && y <= top + 2, brim = y >= top + 1 && y <= top + 4 && ell(x, y, cx, top + 2.5, 19, 3.2) <= 1; if (!crown && !brim) return 0; if (crown && y >= top - 1 && y <= top) return band(PR.navy, 0.35); const weave = (x + y * 2) % 4 === 0 ? -0.18 : 0; return band(PR.straw, (crown ? 0.85 : 0.65) - (x - cx) / 40 + weave + (brim && y === top + 4 ? -0.35 : 0)); });
    if (hat === 'cap') paint((x, y) => { const crown = ell(x, y, cx, top + 2, 11.5, 7.5) <= 1 && y <= top + 3, bill = y >= top + 3 && y <= top + 5 && x > cx - 5 && x < cx + 16 && ell(x, y, cx + 5, top + 4, 11, 2.2) <= 1; if (!crown && !bill) return 0; if (crown && y === top - 3 && Math.abs(x - cx) < 3) return PR.whiteC[5]; return band(PR.green, bill ? (y === top + 5 ? 0.15 : 0.35) : 0.75 - (x - cx) / 26 - (y > top + 1 ? 0.15 : 0)); });
    if (hat === 'tenugui') paint((x, y) => { if (ell(x, y, cx, top + 3, fw + 3.2, 7.5) > 1 || y > top + 4) return (x === cx + fw + 3 || x === cx + fw + 4) && y > top + 2 && y < top + 9 ? band(PR.tenugui, 0.4) : 0; return (x * 3 + y * 2) % 7 === 0 ? PR.whiteC[4] : band(PR.tenugui, 0.7 - (x - cx) / 30 - (y > top + 2 ? 0.2 : 0)); });
    if (hat === 'sankaku') paint((x, y) => { if (ell(x, y, cx, top + 3, fw + 3.2, 7.5) > 1 || y > top + 4) return x >= cx + fw + 2 && x <= cx + fw + 5 - (y - top - 2) * 0.5 && y > top + 2 && y < top + 9 ? band(PR.whiteC, 0.55) : 0; return band(PR.whiteC, 0.95 - (x - cx) / 28 - (y > top + 2 ? 0.25 : 0) - ((x + y) % 6 === 0 ? 0.1 : 0)); });
    if (hat === 'eboshi') paint((x, y) => { const t = (y - (top - 16)) / 18; if (t < 0 || t > 1) return 0; const w = 2.5 + t * 7; if (Math.abs(x - cx + (1 - t) * 4) > w) return 0; return band(PR.hairK, 0.75 - (x - cx + (1 - t) * 4) / 16 - (y % 4 === 0 ? 0.2 : 0)); });
    // ── 輪郭：暗い側（右・下）は濃く、明るい側（左・上）は茶色で軽く
    const edge = []; for (let y = 0; y < 56; y++) for (let x = 0; x < 48; x++) if (!B.get(x, y) && (B.get(x - 1, y) || B.get(x, y - 1) || B.get(x + 1, y) || B.get(x, y + 1))) edge.push([x, y, !!(B.get(x - 1, y) || B.get(x, y - 1))]);
    for (const [x, y, dark] of edge) B.set(x, y, dark ? P.ink : H('#3a2a2a'));
    return B;
  }
  const CAST_SPEC = {
    father: { name: '父', age: 66, face: 'square', hair: 'hairG', hairStyle: 'short', hat: 'straw', cloth: 'grey', collar: 'v', beard: true },
    coop: { name: '組合長', age: 68, face: 'round', thickBrow: true, hair: 'hairG', hairStyle: 'bald', hat: 'cap', cloth: 'olive', collar: 'v', smile: true },
    senpai: { name: '先輩', age: 44, face: 'long', thickBrow: true, browUp: true, hair: 'hairK', hairStyle: 'short', cloth: 'navy', towel: true, brow: PR.hairK },
    young: { name: '移住してきた若手', age: 30, face: 'slim', hair: 'hairB', hairStyle: 'short', hat: 'tenugui', cloth: 'olive', collar: 'v', smile: true },
    shopkeeper: { name: 'お好み焼き屋のおばちゃん', age: 58, face: 'round', lash: true, hair: 'hairB', hairStyle: 'short', hat: 'sankaku', cloth: 'pink', apron: 'whiteC', smile: true, blush: true },
    priest: { name: '宮司さん', age: 62, face: 'long', hair: 'hairG', hairStyle: 'short', hat: 'eboshi', cloth: 'asagi', kimono: true },
    clerk: { name: 'ホームセンターの店員', age: 26, face: 'slim', lash: true, hair: 'hairB', hairStyle: 'fringe', cloth: 'orange', apron: 'green', tag: true, smile: true },
    me: { name: '主人公', age: 38, hair: 'hairK', hairStyle: 'short', cloth: 'navy', collar: 'v' },
    ownerOld: { name: '持ち主（近所の人）', age: 78, face: 'slim', hair: 'hairG', hairStyle: 'bald', cloth: 'grey', collar: 'v' },
    ownerHeir: { name: '持ち主（相続した人）', age: 45, hair: 'hairK', hairStyle: 'short', cloth: 'navy', collar: 'v', brow: PR.hairK },
  };
  root.SFC = { P, H, R, ramp, dith, hash, Buf, spr, blit, broadleaf, cedar, drawMap, house, portrait, CAST_SPEC };
})(typeof window !== 'undefined' ? window : globalThis);
