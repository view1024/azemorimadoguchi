// 見本帳：場所の絵（季節）・畑・電話の夜・協力者の写真・草刈りの部品・生き物
// 光はいつも左上から。空はSFCのラスター（横帯）を思わせる段のグラデーション。
(function (root) {
  const { P, H, R, ramp, hash, Buf, broadleaf, cedar, portrait, CAST_SPEC } = root.SFC;
  const band = (r, v) => r[Math.max(0, Math.min(r.length - 1, Math.round(v * (r.length - 1))))];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // 1次元のなめらかな揺らぎ（山の稜線など）
  const n1 = (x, s) => { const i = Math.floor(x), f = x - i, a = hash(i, 7, s), b = hash(i + 1, 7, s), t = f * f * (3 - 2 * f); return a + (b - a) * t; };
  const n2 = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const ridge = (x, s, sc) => n1(x / sc, s) * 0.6 + n1(x / (sc * 0.4), s + 1) * 0.3 + n1(x / (sc * 0.15), s + 2) * 0.1;

  const SKY = {
    summer: R(['#1c4c9c', '#2462b4', '#2e78c8', '#4290d6', '#5ea8e0', '#82c0e8', '#acd6ee', '#d2eaf4']),
    gw: R(['#3a6cb0', '#4c80c0', '#6094cc', '#76a8d6', '#8ebcde', '#a8cee6', '#c4dfee', '#e0eef4']),
    autumn: R(['#2a5ea8', '#3470b6', '#4484c2', '#5a98cc', '#78acd4', '#9cc2dc', '#c6d8de', '#ecdcc0']),
    winter: R(['#5a6a88', '#687a96', '#7a8ca4', '#8c9eb2', '#a0b0c0', '#b4c2cc', '#c8d2d8', '#dce2e4']),
    night: R(['#05060e', '#0a0c1c', '#10142a', '#181e3a', '#22294a', '#2e365a', '#3c4468', '#4e5276']),
  };
  const MT = {   // 遠い山（空気で青く）と近い山
    far: { summer: R(['#3e6a8a', '#4c7c98', '#5e8ea6', '#76a2b6']), gw: R(['#5a7a98', '#6a8aa6', '#7c9ab2', '#90acbe']), autumn: R(['#5a6a84', '#6c7a90', '#80889c', '#969aa8']), winter: R(['#6a7890', '#7a889e', '#8c98aa', '#a4aeba']) },
    near: { summer: P.pine, gw: R(['#1a3428', '#244832', '#305e3c', '#3e7646', '#5a8e52', '#7aa864']), autumn: R(['#3a2418', '#5a3420', '#7e4a26', '#a8662e', '#c8883a', '#a89a48']), winter: R(['#2a2e36', '#3a3e48', '#4c505a', '#62666e', '#7a7e86', '#9ca0a6']) },
  };
  // 空：横帯＋帯の境だけディザ（SFCの色数で、なめらかに見せる）
  function sky(B, sea, h) { const r = SKY[sea]; for (let y = 0; y < h; y++) for (let x = 0; x < B.w; x++) B.set(x, y, ramp(r, y / h * 0.98, x, y)); }
  // 入道雲：丸のかたまりを積み、上は白、下は青灰の影
  function cumulus(B, cx, by, s, sea) {
    const pal = sea === 'winter' ? R(['#8c98aa', '#a4aebc', '#bcc4cc', '#d4d8dc', '#e8eaec']) : R(['#8aa0c4', '#a8bcd8', '#c8d6e8', '#e4ecf4', '#ffffff']);
    const blobs = []; for (let i = 0; i < 16; i++) { const a = hash(i, 3, cx), b = hash(i, 4, cx), up = i / 16; blobs.push([cx + (a - 0.5) * s * 2.4 * (1 - up * 0.5), by - s * 0.3 - up * s * 1.7 - b * s * 0.3, s * (0.32 + hash(i, 5, cx) * 0.3)]); }
    for (let y = by - s * 2.4; y <= by + 2; y++) for (let x = cx - s * 2; x <= cx + s * 2; x++) { let best = -1, nz = 0;
      for (const [bx, bY, br] of blobs) { const d = ((x - bx) ** 2 + (y - bY) ** 2) / (br * br); if (d <= 1 && y <= by) { const z = Math.sqrt(1 - d); if (z > nz) { nz = z; best = (y - bY) / br; } } }
      if (nz <= 0) continue; let v = 0.5 + nz * 0.3 - best * 0.4 - (y > by - s * 0.35 ? 0.3 : 0); if (nz < 0.25) v -= 0.12; B.set(x, y, band(pal, v)); }
  }
  function cirrus(B, y0, sea, seed) { const pal = SKY[sea]; for (let k = 0; k < 4; k++) { const x0 = hash(k, 1, seed) * B.w, y = y0 + k * 5 + (hash(k, 2, seed) * 6 | 0), len = 20 + hash(k, 3, seed) * 30; for (let i = 0; i < len; i++) { const x = (x0 + i) | 0, yy = y + (i / 9 | 0) % 2; B.set(x, yy, pal[7]); if (i % 3 && i > 2 && i < len - 3) B.set(x, yy - 1, pal[6]); } } }
  function mountains(B, sea, baseY) {
    const far = MT.far[sea], near = MT.near[sea];
    // 遠い山：稜線の傾きで、光の当たる面（左向きの斜面）と陰の面を帯で塗り分け、ひだを入れる
    const top1 = x => baseY - 26 - ridge(x, 11, 40) * 22;
    for (let x = 0; x < B.w; x++) { const t1 = top1(x), slope = top1(x + 2) - top1(x - 2);
      for (let y = Math.floor(t1); y < baseY; y++) { const dd = y - t1, r = 2 + dd * 0.6, sl = top1(x + r) - top1(x - r) + (n2(x / 9, dd / 5, 13) - 0.5) * 6; let v = sl > 0 ? 0.74 : 0.4; v -= dd / 80; if (y < t1 + 1) v = slope > 0 ? 0.95 : 0.6; B.set(x, y, band(far, v)); } }
    // 近い山：杉の森。木の三角を奥から手前へ重ねる
    const top2 = x => baseY - 8 - ridge(x + 300, 23, 30) * 16;
    for (let x = 0; x < B.w; x++) for (let y = Math.floor(top2(x)); y < baseY + 6; y++) B.set(x, y, near[1]);
    for (let row = 0; row < 5; row++) for (let x = -4; x < B.w + 4; x += 4) { const xx = x + (row % 2) * 2 + (hash(x, row, 5) * 3 | 0), ty = top2(xx) + row * 4 + hash(xx, row, 6) * 3, h = 6 + (hash(xx, row, 7) * 4 | 0);
      for (let j = 0; j < h; j++) { const w = (j * 0.42) | 0; for (let i = -w; i <= w; i++) { const v = (i < 0 ? 0.78 : i === 0 ? 0.6 : 0.36) - row * 0.07 - j / h * 0.15; B.set(xx + i, ty + j, band(near, v)); } } }
    if (sea === 'winter') for (let x = 0; x < B.w; x++) { const t1 = top1(x), sl = top1(x + 2) - top1(x - 2); const d = 3 + n1(x / 5, 77) * 6; for (let j = 0; j < d; j++) if (n2(x / 3, j / 2, 78) > 0.35 + j / d * 0.4) B.set(x, t1 + j, sl > 0 ? P.snow[4] : P.snow[2]); }
    if (sea === 'autumn') for (let k = 0; k < 160; k++) { const x = hash(k, 1, 31) * B.w | 0, t2 = top2(x), y = t2 + 2 + hash(k, 2, 31) * 14 | 0; const c = k % 3 === 0 ? P.red : R(['#3a1a08', '#6a3410', '#a05818', '#d08a28', '#f0b848', '#f8d880']); B.set(x, y, c[4]); B.set(x + 1, y, c[3]); B.set(x, y + 1, c[2]); B.set(x - 1, y + 1, c[3]); B.set(x + 1, y + 1, c[1]); }
  }
  function hasa(B, x0, y0, w) { for (let i = 0; i <= w; i += 10) for (let y = -2; y < 16; y++) { B.set(x0 + i, y0 + y, P.trunk[1]); B.set(x0 + i + 1, y0 + y, P.trunk[0]); } for (let x = -2; x < w + 4; x++) B.shade(x0 + x + 3, y0 + 16, 0.6); for (let x = 0; x < w; x++) for (let y = 2; y < 11; y++) { const v = 0.75 - y / 18 - (x % 3 === 2 ? 0.2 : 0) + (y < 4 ? 0.1 : 0); B.set(x0 + x, y0 + y, ramp(P.straw, v, x0 + x, y0 + y)); } for (let x = 0; x < w; x++) B.set(x0 + x, y0 + 11, P.straw[0]); }
  // ───────── 場面の絵（256×160）：遠景→集落→田→手前。手入れの具合（kept/light/wild/abandoned）で田の中身を変える ─────────
  const PAL = {
    goldR: R(['#3a3008', '#5e4c10', '#8a7018', '#b89a26', '#dcc03a', '#f2e06a', '#fff4a8']),      // セイタカアワダチソウ
    susuki: R(['#4a4236', '#6e6452', '#988c76', '#c0b49c', '#e0d8c4', '#f6f2e6']),               // ススキの穂
    weedS: R(['#142a12', '#1e3e18', '#2c5620', '#3e6e28', '#568a34', '#76a446', '#9cc062']),        // 夏の雑草
    weedA: R(['#2a2814', '#3e3a1a', '#585222', '#746c2e', '#928a3e', '#b0a656', '#ccc278']),       // 秋の雑草（くすんだ）
    weedW: R(['#2a2218', '#3e3222', '#58462e', '#74603c', '#927a4e', '#b09a6a', '#ccb88a']),       // 冬の枯れ草
    weedG: R(['#1a3418', '#26481e', '#346028', '#467a32', '#5e9640', '#80b254', '#a8cc72']),       // 春の若い草
    kuzu: R(['#0c2412', '#143618', '#1e4c20', '#2a642a', '#3c7e34', '#58984a', '#7cb262']),
    bamboo: R(['#1e3418', '#2c4a20', '#40642a', '#5a8236', '#7aa04a', '#a0bc66']),
    rust: R(['#2a140c', '#4a2210', '#6e3416', '#94481c', '#b46228', '#d0844a']),
    conc: R(['#3c3c40', '#56565a', '#727274', '#8e8e8e', '#aaa8a4', '#c6c4bc']),
    gravel: R(['#4a4236', '#6a604e', '#8a7e68', '#a89c84', '#c4b8a0', '#ded4be']),
    kaki: R(['#5a1e08', '#8a3210', '#bc4e18', '#e07226', '#f49a40']),
  };
  const WEED = { summer: PAL.weedS, gw: PAL.weedG, autumn: PAL.weedA, winter: PAL.weedW };

  // こんもりした草の株：3つの丸を重ね、左上を明るく、下のふちを暗く
  function clump(B, x0, y0, s, pal, seed, lift) {
    const bl = [[0, 0, 1], [-0.55, 0.25, 0.7], [0.55, 0.2, 0.75], [0.1, -0.45, 0.6]];
    for (let y = -s * 1.2; y <= s * 0.6; y++) for (let x = -s * 1.5; x <= s * 1.5; x++) { let nz = 0, inside = false;
      for (const [bx, by, br] of bl) { const d = ((x / s - bx) ** 2 + (y / s - by) ** 2) / (br * br); if (d <= 1) { inside = true; nz = Math.max(nz, Math.sqrt(1 - d)); } }
      if (!inside) continue; const X = (x0 + x) | 0, Y = (y0 + y) | 0;
      let v = 0.35 + nz * 0.3 - x / s * 0.12 - y / s * 0.18 + (lift || 0) + (hash(X >> 1, Y >> 1, seed) - 0.5) * 0.22;
      if (y > s * 0.35) v -= 0.18; B.set(X, Y, band(pal, v)); }
    // 葉先のとがり（上に2〜3本）
    if (s > 2.5) for (let k = 0; k < 3; k++) { const bx = x0 + (hash(k, 1, seed) - 0.5) * s * 2, l = s * (0.4 + hash(k, 2, seed) * 0.5); for (let j = 0; j < l; j++) B.set(bx + (k - 1) * j * 0.3, y0 - s * 0.9 - j, band(pal, 0.75 - j / l * 0.3)); }
  }
  // 背の高い穂：セイタカアワダチソウ（黄色い円すい）／ススキ（銀の弧）／枯れた茎
  function goldenrod(B, x, y, h, sea, seed) {
    const stem = sea === 'winter' ? PAL.weedW : sea === 'autumn' ? PAL.weedA : PAL.weedS; for (let j = 0; j < h; j++) B.set(x, y - j, band(stem, 0.35 + j / h * 0.25));
    if (sea === 'summer' || sea === 'gw') { for (let j = 2; j < h; j += 2) { const l = 1 + (h - j) / h * 3; for (let i = 1; i <= l; i++) { B.set(x - i, y - j + i * 0.5, band(PAL.weedS, 0.7 - i * 0.08)); B.set(x + i, y - j - 1 + i * 0.5, band(PAL.weedS, 0.42)); } } for (let i = -1; i <= 1; i++) B.set(x + i, y - h, band(PAL.weedS, 0.85)); return; }
    const pal = sea === 'winter' ? PAL.weedW : PAL.goldR, nb = 3 + (h / 8 | 0), top = h * 0.42;
    for (let b = 0; b < nb; b++) { const hy = y - h + (b / nb) * top, len = 1 + (b / nb) * h * 0.22 + hash(b, 1, seed) * 2, dir = b % 2 ? 1 : -1;
      for (let i = 0; i <= len; i++) { const xx = x + dir * i * 0.9, yy = hy + (i / len) ** 2 * len * 0.45 - i * 0.15; B.set(xx, yy, band(pal, 0.82 - (dir > 0 ? 0.22 : 0) - i / len * 0.15 + (sea === 'winter' ? -0.25 : 0))); if (i % 2 === 0) B.set(xx, yy - 1, band(pal, 0.95 - (dir > 0 ? 0.25 : 0) + (sea === 'winter' ? -0.3 : 0))); } }
    for (let j = 0; j < 3; j++) B.set(x, y - h - j, band(pal, 0.9 - j * 0.1));
  }
  function susuki(B, x, y, h, sea, seed) {
    const leaf = sea === 'winter' ? PAL.weedW : sea === 'autumn' ? PAL.weedA : PAL.weedS;
    for (let k = -2; k <= 2; k++) for (let j = 0; j < h * 0.6; j++) { const xx = x + k * j * 0.12 + Math.sign(k) * (j / h) ** 2 * h * 0.4; B.set(xx, y - j, band(leaf, 0.3 + j / h * 0.5)); }
    for (let j = 0; j < h; j++) B.set(x, y - j, band(leaf, 0.45));
    if (sea === 'autumn' || sea === 'winter') for (let k = 0; k < 5; k++) { const a = -0.5 + k * 0.25; for (let j = 0; j < h * 0.4; j++) { const xx = x + Math.sin(a) * j + (j / (h * 0.4)) ** 2 * 3, yy = y - h + j * 0.7 - Math.cos(a) * 2; B.set(xx, yy, band(PAL.susuki, (sea === 'winter' ? 0.45 : 0.85) - j / h)); } }
  }
  // クズ：三つ葉の大きな葉が重なって覆う
  function kuzuLeaf(B, x, y, s, seed) { for (const [ox, oy] of [[0, -s * 0.8], [-s * 0.75, 0.1 * s], [s * 0.75, 0.1 * s]]) for (let j = -s * 0.6; j <= s * 0.6; j++) for (let i = -s * 0.6; i <= s * 0.6; i++) { if (i * i + j * j * 1.3 > s * s * 0.36) continue; const X = x + ox + i | 0, Y = y + oy + j | 0; B.set(X, Y, band(PAL.kuzu, 0.62 - i / s * 0.3 - j / s * 0.35 + (Math.abs(i) < 0.6 ? -0.18 : 0))); } }
  // 若木（荒れて数年たった田に生える）と竹
  function sapling(B, x, y, h, seed, sea) { for (let j = 0; j < h * 0.6; j++) { const xx = x + Math.sin(j / h * 3 + seed) * h * 0.04; B.set(xx, y - j, P.trunk[3]); B.set(xx + 1, y - j, P.trunk[1]); if (j > h * 0.3 && j % 5 === 0) for (let i = 1; i < h * 0.12; i++) B.set(xx + (j % 10 ? i : -i), y - j - i * 0.7, P.trunk[2]); } const pal = sea === 'autumn' ? R(['#2a1608', '#4a2610', '#7a3e16', '#aa5a20', '#d08030', '#eaaa48', '#f6d074', '#fbe8a8', '#fff4d0']) : sea === 'winter' ? null : undefined; if (pal === null) { for (let k = 0; k < 6; k++) { let xx = x, yy = y - h * 0.45; for (let j = 0; j < h * 0.4; j++) { xx += (k - 2.5) * 0.25; yy -= 0.8; B.set(xx, yy, P.trunk[1]); } } return; } const n = 3 + (seed % 2); for (let k = 0; k < n; k++) { const ox = (hash(k, 1, seed) - 0.5) * h * 0.35, oy = -h * (0.5 + hash(k, 2, seed) * 0.35); broadleaf(B, x + ox, y + oy, Math.max(2, h * (0.08 + hash(k, 3, seed) * 0.07)), seed + k, sea === 'autumn' ? (k % 2 ? pal : R(['#2a1006', '#4a1a0a', '#7a2a10', '#a83a16', '#cc5420', '#e8782e', '#f4a04a', '#f8c478', '#fce0b0'])) : pal); } }
  function bamboo(B, x, y, h, seed) { for (let j = 0; j < h; j++) { const xx = x + Math.sin(j / h * 1.4) * h * 0.06; B.set(xx, y - j, band(PAL.bamboo, j % 7 === 0 ? 0.2 : 0.62)); B.set(xx + 1, y - j, band(PAL.bamboo, 0.38)); if (j > h * 0.45 && j % 4 === 0) for (let i = 1; i < 6; i++) { const sd = (j / 4) % 2 ? 1 : -1; B.set(xx + sd * i, y - j + i * 0.4, band(PAL.bamboo, 0.7 - i * 0.06)); B.set(xx + sd * i, y - j + i * 0.4 + 1, band(PAL.bamboo, 0.4)); } } }

  // 集落：石垣の上に、石州瓦の母屋・白壁の蔵・柿の木。電柱と電線
  function farmhouse(B, x0, y0, w, roofPal, sea, light) {
    const rh = 6, wh = 6, snowy = sea === 'winter';
    // 石垣
    for (let y = 0; y < 4; y++) for (let x = -2; x < w + 3; x++) { const st = ((x + (y % 2) * 2) % 4 === 0) || y === 0; B.set(x0 + x, y0 + rh + wh + y, st ? P.stone[1] : band(P.stone, 0.55 - x / w * 0.2 + hash(x, y, 4) * 0.2)); }
    // 壁（柱と白壁）・縁側の影
    for (let y = 0; y < wh; y++) for (let x = 1; x < w - 1; x++) { const pillar = x % 5 === 1, win = y >= 1 && y <= 3 && x % 5 >= 2 && x % 5 <= 3; let c = pillar ? P.trunk[1] : win ? (light ? (y === 1 ? H('#f6d88a') : H('#e8a850')) : (y === 1 ? P.glass[3] : P.glass[1])) : band(P.wall, 0.82 - (x > w * 0.7 ? 0.22 : 0)); if (y === wh - 1) c = P.trunk[0]; B.set(x0 + x, y0 + rh + y, c); }
    // 屋根：瓦の段（2画素ごと）・棟は明るく・両端に鬼瓦
    for (let y = 0; y < rh; y++) { const inset = Math.max(0, 3 - y); for (let x = inset - 1; x < w + 1 - inset; x++) { let v = y === 0 ? 0.92 : 0.62 - y * 0.06 - (x > w * 0.62 ? 0.2 : 0) + (x % 2 ? 0 : 0.06); if (y % 2 === 1) v -= 0.12; let c = band(roofPal, v); if (snowy && y < 3 && hash(x, y, 9) < 0.85) c = band(P.snow, 0.9 - y * 0.12 - (x > w * 0.6 ? 0.2 : 0)); B.set(x0 + x, y0 + y, c); } }
    B.set(x0 + 2, y0, roofPal[0]); B.set(x0 + w - 3, y0, roofPal[0]); B.set(x0 + 2, y0 - 1, roofPal[1]); B.set(x0 + w - 3, y0 - 1, roofPal[0]);
    for (let x = -1; x < w + 1; x++) B.set(x0 + x, y0 + rh, roofPal[0]);   // 軒
  }
  function kura(B, x0, y0, sea) { const w = 9;
    for (let y = 0; y < 4; y++) for (let x = Math.max(0, 2 - y) - 1; x < w + 1 - Math.max(0, 2 - y); x++) B.set(x0 + x, y0 + y, sea === 'winter' && y < 2 ? P.snow[4 - y] : band(P.kawara, y === 0 ? 0.9 : 0.55 - y * 0.08 - (x > 6 ? 0.2 : 0)));
    for (let y = 4; y < 14; y++) for (let x = 0; x < w; x++) { const lower = y >= 10, namako = lower && ((x + y) % 3 === 0 || (x - y + 30) % 3 === 0); B.set(x0 + x, y0 + y, lower ? (namako ? P.white[3] : H('#2a2a32')) : band(P.white, 0.85 - (x > 6 ? 0.3 : 0))); }
    B.set(x0 + 4, y0 + 6, P.ink); B.set(x0 + 5, y0 + 6, P.ink); B.set(x0 + 4, y0 + 7, P.ink); B.set(x0 + 5, y0 + 7, H('#2a2a32'));   // 小窓
  }
  function persimmon(B, x, y, sea) { if (sea === 'winter') { for (let j = 0; j < 10; j++) { B.set(x, y - j, P.trunk[1]); if (j > 4) for (const d of [-1, 1]) B.set(x + d * (j - 4), y - j - 1, P.trunk[1]); } for (const [ox, oy] of [[-4, -10], [3, -11]]) { B.set(x + ox, y + oy, PAL.kaki[3]); B.set(x + ox + 1, y + oy, PAL.kaki[2]); } return; }
    broadleaf(B, x, y - 9, 6, 71, sea === 'autumn' ? R(['#1e1a0c', '#2e2810', '#4a3c16', '#6a5420', '#8e6e2a', '#b08a38', '#c8a24a', '#dcbc66', '#ecd690']) : undefined);
    if (sea === 'autumn') for (let k = 0; k < 9; k++) { const ox = (hash(k, 1, 2) - 0.5) * 12, oy = (hash(k, 2, 2) - 0.5) * 9; B.set(x + ox, y - 9 + oy, PAL.kaki[4]); B.set(x + ox + 1, y - 9 + oy, PAL.kaki[2]); B.set(x + ox, y - 8 + oy, PAL.kaki[1]); } }
  function pole(B, x, yb, h) { for (let j = 0; j < h; j++) { B.set(x, yb - j, band(PAL.conc, 0.75)); B.set(x + 1, yb - j, band(PAL.conc, 0.35)); } for (let i = -3; i <= 4; i++) B.set(x + i, yb - h + 2, P.ink); B.set(x - 3, yb - h + 1, P.white[2]); B.set(x + 4, yb - h + 1, P.white[2]); }
  function wire(B, x1, y1, x2, y2, sag, c) { for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) { const t = (x - x1) / (x2 - x1), y = y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * sag; B.set(x, y, c); } }
  function pylon(B, x, yb, h) { for (let j = 0; j < h; j++) { const w = 1 + (j / h) * 3 | 0; B.set(x - w, yb - h + j, P.stone[2]); B.set(x + w, yb - h + j, P.stone[1]); if (j % 3 === 0) for (let i = -w; i <= w; i++) if ((i + j) % 2 === 0) B.set(x + i, yb - h + j, P.stone[3]); } for (const k of [2, 6]) for (let i = -5; i <= 5; i++) B.set(x + i, yb - h + k, P.stone[2]); }
  function birds(B, sea) { if (sea === 'winter') return; for (const [x, y] of [[178, 18], [186, 22]]) { B.set(x - 2, y - 1, P.ink); B.set(x - 1, y, P.ink); B.set(x, y, P.ink); B.set(x + 1, y, P.ink); B.set(x + 2, y - 1, P.ink); } }
  // 軽トラ（白、荷台にコンテナ）
  function keiTruck(B, x0, y0) { const W = P.white, k = P.ink;
    for (let y = 0; y < 9; y++) for (let x = 0; x < 20; x++) { let c = 0;
      if (x < 8 && y >= 1 && y < 7) c = y < 3 ? (x < 2 ? 0 : x < 7 ? P.glass[3 - (x > 4 ? 1 : 0)] : band(W, 0.6)) : band(W, 0.9 - (y > 5 ? 0.3 : 0));
      if (x >= 8 && y >= 4 && y < 7) c = y === 4 ? band(W, 0.75) : band(W, 0.55);
      if (x >= 10 && x < 18 && y >= 2 && y < 4) c = band(PAL.conc, 0.45 + (x % 2) * 0.15);   // コンテナ
      if (y === 7 && x > 0 && x < 19) c = H('#2a2a30');
      if (y >= 7 && ((x >= 2 && x <= 4) || (x >= 14 && x <= 16))) c = y === 8 && x !== 3 && x !== 15 ? k : P.stone[1];
      if (c) B.set(x0 + x, y0 + y, c); }
    for (let x = 1; x < 22; x++) B.shade(x0 + x, y0 + 9, 0.6); B.set(x0, y0 + 4, H('#f6d88a')); }
  function scarecrow(B, x, y) { for (let j = 0; j < 16; j++) B.set(x, y - j, P.trunk[2]); for (let i = -5; i <= 5; i++) B.set(x + i, y - 11, P.trunk[1]);
    for (let j = 0; j < 6; j++) for (let i = -3; i <= 3; i++) B.set(x + i, y - 11 + j, band(R(['#1a2444', '#283a66', '#3a5288', '#5672a8']), 0.6 - i * 0.08));   // はんてん
    for (let j = -3; j <= 0; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j < 6) B.set(x + i, y - 14 + j, band(P.white, 0.8 - i * 0.12));   // 顔の布
    for (let i = -5; i <= 5; i++) B.set(x + i, y - 17, band(P.straw, 0.7 - Math.abs(i) * 0.04)); for (let i = -3; i <= 3; i++) B.set(x + i, y - 18, band(P.straw, 0.85));   // 笠
    B.set(x - 1, y - 14, P.ink); B.set(x + 1, y - 14, P.ink); }
  // トタンの小屋（荒れた田では錆びて傾く）
  function shed(B, x0, y0, rusty) { const w = 16, h = 11, tilt = rusty ? 0.12 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const yy = y0 + y + (x * tilt | 0); const roof = y < 3; let c = roof ? band(rusty ? PAL.rust : PAL.conc, 0.7 - y * 0.12 - x / 40 + (x % 2 ? 0.08 : 0)) : band(rusty ? PAL.rust : PAL.conc, 0.45 - (x > 11 ? 0.15 : 0) + (x % 3 === 0 ? -0.12 : 0)); if (rusty && !roof && hash(x, y, 7) < 0.18) c = PAL.rust[5]; if (rusty && roof && x > 10 && y === 0) continue; if (!roof && x >= 5 && x <= 8 && y > 4) c = H('#141012'); B.set(x0 + x, yy, c); }
    for (let x = 0; x < w + 2; x++) B.shade(x0 + x + 1, y0 + h + (x * tilt | 0), 0.6); }

  function hamlet(B, baseY, sea, seed, night) {
    const light = sea === 'winter';
    farmhouse(B, 14, baseY - 14, 24, P.sekishu, sea, light); kura(B, 40, baseY - 16, sea); persimmon(B, 56, baseY - 1, sea);
    farmhouse(B, 70, baseY - 12, 18, P.kawara, sea, false);
    broadleaf(B, 96, baseY - 6, 5, seed + 3, sea === 'autumn' ? R(['#2a1a10', '#4a2a14', '#7a3e18', '#a8561e', '#cc7a2a', '#e8a040', '#f4c868', '#f8e0a0', '#fff0c8']) : sea === 'winter' ? R(['#1e2420', '#2c322c', '#3c443a', '#4e5848', '#606c58', '#76826a', '#8e9a80', '#a8b498', '#c4ccb4']) : undefined);
    farmhouse(B, 160, baseY - 13, 22, P.sekishu, sea, light); farmhouse(B, 190, baseY - 11, 16, P.kawara, sea, false); kura(B, 210, baseY - 15, sea); persimmon(B, 228, baseY - 1, sea);
  }
  // ───── 田：消失点へ向かう株の列。手前は一株ずつ葉を描く ─────
  function paddyField(B, sea, y0, vx, vy, stateK, xMin, xMax, seed) {
    const Hh = B.h, W = B.w;
    for (let y = y0; y < Hh; y++) { const t = (y - y0) / (Hh - y0);
      for (let x = xMin(y); x < xMax(y); x++) { const u = (x - vx) / Math.max(1, y - vy) * 12, f = ((u % 1) + 1) % 1;
        let c;
        if (sea === 'gw') { const refl = band(SKY.gw, 0.4 + (1 - t) * 0.55 + (n2(x / 14, y / 3, 4) - 0.5) * 0.15 + (y % 5 === 0 && n2(x / 6, y, 6) > 0.6 ? 0.2 : 0)); c = refl; }
        else if (sea === 'winter') c = band(P.mud, 0.42 + (1 - t) * 0.25 + (f > 0.55 ? -0.12 : 0.04) + (hash(x >> 1, y, 1) - 0.5) * 0.12);
        else { const pal = sea === 'autumn' ? P.ripe : P.rice; c = band(pal, f < 0.5 ? 0.4 + (1 - t) * 0.35 : 0.08 + (1 - t) * 0.3); if (f >= 0.6 && f < 0.7 && t > 0.6 && hash(x >> 1, y, 9) < 0.03) c = P.water[5]; }
        B.set(x, y, c); } }
    // 株：遠くから手前へ
    const plants = [];
    for (let row = -40; row <= 40; row++) { let y = y0 + 1; while (y < Hh + 6) { const t = (y - y0) / (Hh - y0), x = vx + (row + 0.28) / 12 * (y - vy); if (x > xMin(y) - 2 && x < xMax(y) + 2) plants.push([x, y, t, row]); y += Math.max(1.5, (y - vy) / 12 * 0.42); } }
    plants.sort((a, b) => a[1] - b[1]);
    for (const [x, y, t, row] of plants) {
      if (stateK === 'light' && hash(row, y | 0, 3) < 0.2) { const sp0 = (y - vy) / 12; if (sea === 'summer' || sea === 'autumn') { const L0 = sp0 * 1.25; for (let k = -1; k <= 1; k++) for (let j = 0; j < L0; j++) B.set(x + k * j * 0.18, y - j, band(PAL.weedG, 0.35 + j / L0 * 0.5)); for (let j = 0; j < sp0 * 0.4; j++) { B.set(x + 1 + j * 0.2, y - L0 - j * 0.6, band(sea === 'autumn' ? PAL.weedA : PAL.weedG, 0.8)); B.set(x - 1, y - L0 + j * 0.5, band(PAL.weedA, 0.55)); } } else clump(B, x, y - 1, sp0 * 0.45, WEED[sea], row * 7 + y, 0.15); continue; }   // ヒエ・草が混じる
      const sp = (y - vy) / 12, L = sea === 'gw' ? sp * 0.35 : sea === 'winter' ? sp * 0.18 : sp * 0.75, nL = sp > 6 ? 5 : sp > 3.5 ? 3 : 1;
      const pal = sea === 'autumn' ? P.ripe : sea === 'winter' ? P.straw : P.rice;
      for (let k = 0; k < nL; k++) { const a = (k - (nL - 1) / 2) * (sea === 'winter' ? 0.25 : 0.22) + (hash(row, k, y | 0) - 0.5) * 0.1;
        for (let j = 0; j < L; j++) { const tt = j / L, droop = sea === 'autumn' ? tt * tt * L * 0.35 * Math.sign(a || 0.1) : tt * tt * L * 0.12 * Math.sign(a); const xx = x + Math.sin(a) * j + droop, yy = y - Math.cos(a) * j * (sea === 'autumn' ? 0.8 : 1);
          B.set(xx, yy, band(pal, 0.3 + tt * 0.55 + (k < nL / 2 ? 0.1 : -0.08) + (sea === 'winter' ? 0.15 : 0))); } }
      if (sea === 'autumn' && t > 0.25) for (let k = -1; k <= 1; k += 2) { const L2 = L * 0.5; for (let j = 0; j < L2; j++) B.set(x + k * (2 + j * 0.5), y - L * 0.7 + j * 0.7, band(PAL.goldR, 0.85 - j / L2 * 0.4)); }   // 垂れた穂
      if (sea === 'gw' && t > 0.2) for (let j = 1; j < L * 0.7; j++) B.set(x + (j % 2 ? 0 : 1), y + j, band(SKY.gw, 0.15 + t * 0.15));   // 水に映る苗
      if (t > 0.3 && sea !== 'gw') B.set(x, y + 1, band(sea === 'winter' ? P.mud : P.rice, 0.1));   // 株元の影
    }
  }
  // 荒れた田：草の株・穂・クズ・若木を奥から手前へ
  function wildField(B, sea, y0, vx, vy, xMin, xMax, level, seed) {
    const pal = WEED[sea], Hh = B.h, items = [];
    for (let y = y0; y < Hh; y++) { const t = (y - y0) / (Hh - y0); for (let x = xMin(y); x < xMax(y); x++) B.set(x, y, band(pal, 0.25 + (1 - t) * 0.25 + (n2(x / 5, y / 3, seed) - 0.5) * 0.3)); }
    let y = y0 + 1; while (y < Hh + 10) { const t = (y - y0) / (Hh - y0), step = 2 + t * 13; for (let x = xMin(y) - step; x < xMax(y) + step; x += step) { const jx = x + (hash(x | 0, y | 0, seed) - 0.5) * step, r = hash(x | 0, y | 0, seed + 1); items.push([jx, y + (hash(x | 0, y | 0, seed + 2) - 0.5) * 2, t, r]); } y += 1.5 + t * 4.5; }
    items.sort((a, b) => a[1] - b[1]);
    for (const [x, y, t, r] of items) { if (x < xMin(y) - 6 || x > xMax(y) + 6) continue; const s = 1.4 + t * 7;
      if (level === 'abandoned' && r < 0.03 && t > 0.1) { sapling(B, x, y, 14 + t * 50, (x | 0) + 9, sea); continue; }
      clump(B, x, y, s, pal, (x | 0) * 3 + (y | 0), (r - 0.5) * 0.2);
      if (r > (sea === 'summer' ? 0.86 : 0.8) && sea !== 'gw') goldenrod(B, x + s * 0.3, y - s * 0.6, 6 + t * 26 + r * 6, sea, x | 0);
      else if (r > 0.6 && (sea === 'autumn' || sea === 'winter')) susuki(B, x, y - s * 0.4, 6 + t * 22, sea, x | 0);
      else if (r > 0.6 && r < 0.68 && sea === 'summer') { for (let k = 0; k < 3; k++) { const fx = x + (k - 1) * s * 0.5, fy = y - s * 1.1 - k % 2; B.set(fx, fy, P.white[4]); B.set(fx + 1, fy, P.white[3]); if (t > 0.4) { B.set(fx, fy - 1, P.white[4]); B.set(fx + 1, fy - 1, H('#f0d040')); } } }   // ヒメジョオンの白い花
      else if (r > 0.5 && r < 0.56 && sea === 'gw') { const L = 4 + t * 10; for (let j = 0; j < L; j++) B.set(x + 1 + (j / L) ** 2 * 3, y - s - j, band(PAL.weedW, 0.4 + j / L * 0.3)); }   // 去年の枯れ茎
    }
  }
  // 農道（砂利、まん中に草の筋）と用水路
  function farmRoad(B, y0, xL, xR, sea, level) {
    for (let y = y0; y < B.h; y++) { const t = (y - y0) / (B.h - y0), a = xL(y), b = xR(y), w = b - a;
      for (let x = a; x < b; x++) { const u = (x - a) / w; let c = band(PAL.gravel, 0.6 - u * 0.25 + (hash(x, y, 3) - 0.5) * 0.3); if (Math.abs(u - 0.25) < 0.06 || Math.abs(u - 0.75) < 0.06) c = band(PAL.gravel, 0.35); if (Math.abs(u - 0.5) < 0.08 + (level !== 'kept' ? 0.12 : 0)) c = band(WEED[sea], 0.45 + hash(x, y, 4) * 0.3); if (level !== 'kept' && (u < 0.15 || u > 0.85) && hash(x >> 1, y, 5) < 0.6) c = band(WEED[sea], 0.35 + hash(x, y, 6) * 0.3); if (sea === 'winter' && n2(x / 4, y / 2, 3) > 0.6) c = band(P.snow, 0.8); B.set(x, y, c); } }
  }
  function ditch(B, y0, xL, sea, level) {   // コンクリートのU字溝：手前ほど幅広く、水が流れる
    for (let y = y0; y < B.h; y++) { const t = (y - y0) / (B.h - y0), a = xL(y), w = 2 + t * 9;
      for (let x = a; x < a + w; x++) { const u = (x - a) / w; let c = u < 0.18 ? band(PAL.conc, 0.85) : u > 0.82 ? band(PAL.conc, 0.4) : level === 'kept' || level === 'light' ? band(P.water, 0.45 + (n2(x / 3, y / 2 - t * 2, 7) - 0.5) * 0.4 + (u < 0.4 ? 0.15 : 0)) : band(P.mud, 0.35 + hash(x, y, 2) * 0.2); if (sea === 'winter' && u > 0.18 && u < 0.82 && level === 'kept') c = band(P.water, 0.3); B.set(x, y, c); } }
  }
  // あぜ（土手）：草と季節の花
  function azeBank(B, y0, xa, xb, sea, level) {
    for (let y = y0; y < B.h; y++) { const t = (y - y0) / (B.h - y0), a = xa(y), b = xb(y);
      for (let x = a; x < b; x++) { const u = (x - a) / (b - a); B.set(x, y, band(WEED[sea], 0.62 - u * 0.3 + (hash(x >> 1, y, 8) - 0.5) * 0.35)); } }
    // 花：夏はツユクサ（青）、秋は彼岸花（赤）、春はタンポポ（黄）
    const fl = { summer: [H('#3a6ad8'), H('#88aaf0')], autumn: [H('#d0201a'), H('#f05a3a')], gw: [H('#f0c820'), H('#fff080')] }[sea];
    if (fl) for (let k = 0; k < (sea === 'autumn' ? 22 : 12); k++) { const y = y0 + 4 + hash(k, 1, 77) * (B.h - y0 - 4) | 0, t = (y - y0) / (B.h - y0), a = xa(y), b = xb(y), x = a + hash(k, 2, 77) * (b - a); if (sea === 'autumn' && t > 0.3) { for (let j = 0; j < 3 + t * 6; j++) B.set(x, y - j, P.grass[2]); for (let i = -2; i <= 2; i++) { B.set(x + i, y - 4 - t * 6 - Math.abs(i) * 0.6, fl[i % 2 ? 1 : 0]); B.set(x + i * 0.6, y - 5 - t * 6, fl[0]); } } else { B.set(x, y, fl[0]); B.set(x + 1, y, fl[1]); if (t > 0.5) { B.set(x, y - 1, fl[1]); B.set(x + 1, y - 1, fl[0]); } } }
    if (level === 'wild' || level === 'abandoned') for (let k = 0; k < 30; k++) { const y = y0 + 3 + hash(k, 3, 55) * (B.h - y0) | 0, t = (y - y0) / (B.h - y0); kuzuLeaf(B, xa(y) + hash(k, 4, 55) * (xb(y) - xa(y)), y, 1.5 + t * 5, k); }
  }
  // 手前の草むら（左右の下すみ）
  function foreground(B, sea, level) {
    const g = WEED[sea];
    for (let k = 0; k < 220; k++) { const side = k % 2, x = side ? B.w - 2 - (hash(k, 1, 3) * 40 | 0) : hash(k, 1, 3) * 40 | 0, h = 8 + (hash(k, 2, 3) * (level === 'kept' ? 14 : 26) | 0), lean = (hash(k, 3, 3) - 0.5) * 0.9 + (side ? -0.25 : 0.25);
      for (let j = 0; j < h; j++) { const tt = j / h, xx = (x + lean * j * tt) | 0, yy = B.h - 1 - j; B.set(xx, yy, band(g, 0.2 + tt * 0.65 + (side ? -0.08 : 0.06))); if (tt < 0.35) B.set(xx + 1, yy, g[1]); } }
    if (level !== 'kept' && sea !== 'gw') { goldenrod(B, 12, B.h, 44, sea, 3); goldenrod(B, B.w - 16, B.h, 52, sea, 5); }
    if (level === 'kept' && sea === 'autumn') for (const [x, y] of [[60, 40], [150, 30], [200, 52]]) { for (let i = -3; i <= 3; i++) B.set(x + i, y, i === 0 ? H('#c02818') : H('#e8c8c0')); B.set(x + 4, y, H('#c02818')); B.set(x + 5, y, H('#c02818')); }   // アキアカネ
  }

  function paddyScene(sea, level) {
    level = level || 'kept';
    const B = new Buf(256, 160), horizon = 74;
    sky(B, sea, horizon + 4); birds(B, sea);
    if (sea === 'summer') { cumulus(B, 64, 52, 24, sea); cumulus(B, 210, 56, 14, sea); }
    else if (sea === 'gw') cirrus(B, 10, sea, 3); else if (sea === 'autumn') cirrus(B, 6, sea, 8);
    else for (let y = 0; y < 44; y++) for (let x = 0; x < B.w; x++) { const n = n2(x / 26, y / 7, 4); if (n > 0.55) B.set(x, y, band(SKY.winter, n > 0.7 ? 0.85 : 0.68)); else if (n > 0.5) B.set(x, y, band(SKY.winter, 0.25 + y / 120)); }
    mountains(B, sea, horizon); pylon(B, 196, horizon - 14, 16);
    hamlet(B, horizon + 3, sea, 5);
    const y0 = horizon + 4, vx = 150, vy = y0 - 34;
    // 遠くの田の帯（区切りのあぜ）
    for (let y = y0; y < y0 + 4; y++) for (let x = 0; x < B.w; x++) B.set(x, y, y === y0 + 3 ? band(WEED[sea], 0.55) : sea === 'gw' ? band(SKY.gw, 0.8) : sea === 'winter' ? band(P.mud, 0.6) : band(sea === 'autumn' ? P.ripe : P.rice, 0.55 + (x % 3 === 0 ? 0.15 : 0)));
    // 区画の形：左に農道と用水路、右手前に大きな田
    const roadL = y => 70 - (y - y0) * 0.95, roadR = y => 78 - (y - y0) * 0.55, ditchL = y => roadR(y), bankA = y => roadR(y) + 2 + (y - y0) * 0.1, bankB = y => roadR(y) + 5 + (y - y0) * 0.26;
    const fieldL = y => bankB(y), fieldR = () => B.w;
    const leftL = () => 0, leftR = y => roadL(y);
    const fy0 = y0 + 4;
    if (level === 'wild' || level === 'abandoned') { wildField(B, sea, fy0, vx, vy, fieldL, fieldR, level, 11); wildField(B, sea, fy0, vx, vy, leftL, leftR, level, 13); }
    else { paddyField(B, sea, fy0, vx, vy, level, fieldL, fieldR, 11);
      // 左の田（横向きの列）
      for (let y = fy0; y < B.h; y++) { const t = (y - fy0) / (B.h - fy0); for (let x = 0; x < leftR(y); x++) { const rr = ((y - fy0) * (1 + t * 1.6)) % 3.2; B.set(x, y, sea === 'gw' ? band(SKY.gw, 0.45 + (1 - t) * 0.4 + (rr < 0.6 ? -0.25 : 0)) : sea === 'winter' ? band(P.mud, 0.5 + (rr < 1 ? 0.15 : -0.05)) : band(sea === 'autumn' ? P.ripe : P.rice, rr < 1.6 ? 0.72 - (x / 200) : 0.3)); } } }
    farmRoad(B, fy0, roadL, roadR, sea, level);
    // 電柱と電線：農道に沿って、遠いほど細く短く
    const ps = [5, 16, 38].map(d => { const y = fy0 + d, t = d / (B.h - fy0); return [roadL(y) - 4 - t * 4, y, 9 + t * 62]; });
    for (const [x, yb, h] of ps) pole(B, x | 0, yb, h);
    for (let i = 0; i < ps.length - 1; i++) { const [x1, y1, h1] = ps[i], [x2, y2, h2] = ps[i + 1]; wire(B, (x1 | 0) - 3, y1 - h1 + 1, (x2 | 0) - 3, y2 - h2 + 1, 1 + i, H('#1a1a20')); wire(B, (x1 | 0) + 4, y1 - h1 + 1, (x2 | 0) + 4, y2 - h2 + 1, 1 + i, H('#2a2a30')); }
    ditch(B, fy0, ditchL, sea, level);
    azeBank(B, fy0, y => ditchL(y) + 2 + (y - y0) * 0.1, bankB, sea, level);
    // 道具立て
    if (level === 'kept') { if (sea !== 'winter') keiTruck(B, 46, 96); if (sea === 'summer' || sea === 'autumn') scarecrow(B, 196, 118); if (sea === 'autumn') hasa(B, 120, 92, 60); if (sea === 'gw') { const x0 = 176, y1 = 90; for (let y = 0; y < 6; y++) for (let x = 0; x < 11; x++) B.set(x0 + x, y1 + y, y < 2 ? P.red[3 + (x < 5 ? 1 : 0)] : x === 1 || x === 9 ? P.ink : P.white[2]); } }
    if (level === 'abandoned') { shed(B, 150, 84, true); for (let k = 0; k < 9; k++) bamboo(B, 228 + k * 3 + (k % 2), 112 + (k % 3) * 4, 60 + k * 3, k); for (let x = 100; x < 250; x += 14) { const yb = 88 + (x - 100) * 0.06; for (let j = 0; j < 7; j++) B.set(x + (x % 28 ? j * 0.3 : 0), yb - j, P.trunk[1]); } wire(B, 100, 83, 250, 88, 4, H('#8a8a90')); }   // 錆びた小屋・竹・倒れかけた電気柵
    if (level === 'wild') { for (let x = 100; x < 250; x += 14) { const yb = 88 + (x - 100) * 0.06; for (let j = 0; j < 7; j++) B.set(x, yb - j, P.trunk[1]); } wire(B, 100, 83, 250, 88, 2, H('#9a9aa0')); { const y = fy0 + 38, x = roadL(y) - 4 - 38 / (B.h - fy0) * 4 | 0; for (let j = 0; j < 20; j++) kuzuLeaf(B, x + (j % 2 ? 2 : -1), y - j * 1.8, 2 + (j % 3) * 0.6, j); } }   // 電柱をクズがのぼる
    foreground(B, sea, level);
    if (sea === 'winter') for (let k = 0; k < 110; k++) { const x = hash(k, 1, 51) * B.w | 0, y = hash(k, 2, 51) * B.h | 0; B.set(x, y, P.snow[4]); if (k % 3 === 0) B.set(x + 1, y, P.snow[3]); }
    return B;
  }
  // 畑：畝の列。荒れると草に埋もれる
  function fieldScene(sea, level) {
    level = level || 'kept';
    const B = new Buf(256, 160), horizon = 68;
    sky(B, sea, horizon + 4); if (sea === 'summer') cumulus(B, 180, 46, 15, sea);
    mountains(B, sea, horizon); hamlet(B, horizon + 3, sea, 9);
    const y0 = horizon + 4, vx = 128, vy = y0 - 40;
    if (level === 'wild' || level === 'abandoned') { wildField(B, sea, y0, vx, vy, () => 0, () => B.w, level, 21);
      // 草に埋もれた支柱（傾く）と、破れた黒いマルチ
      for (let k = 0; k < 12; k++) { const t = 0.2 + hash(k, 1, 4) * 0.8, y = y0 + t * t * (B.h - y0), x = hash(k, 2, 4) * B.w, h = 6 + t * 26, lean = (hash(k, 3, 4) - 0.5) * 0.8; for (let j = 0; j < h; j++) { B.set(x + lean * j, y - j, P.trunk[3]); B.set(x + lean * j + 1, y - j, P.trunk[1]); } }
      for (let k = 0; k < 10; k++) { const t = 0.3 + hash(k, 5, 4) * 0.7, y = y0 + t * t * (B.h - y0), x = hash(k, 6, 4) * B.w, l = 3 + t * 14; for (let i = 0; i < l; i++) { B.set(x + i, y + Math.sin(i * 0.7) * 1.2, i % 4 ? H('#1a1a1e') : H('#4a4a54')); } }
      foreground(B, sea, level); return B; }
    for (let y = y0; y < B.h; y++) { for (let x = 0; x < B.w; x++) { const u = (x - vx) / Math.max(1, y - vy) * 6, f = ((u % 1) + 1) % 1; const ridgeTop = f > 0.2 && f < 0.75, lit = f < 0.45;
        B.set(x, y, band(P.soil, ridgeTop ? (lit ? 0.72 : 0.5) : 0.22 + (hash(x, y, 2) - 0.5) * 0.15)); } }
    for (let row = -7; row <= 7; row++) for (let k = 0; k < 16; k++) { const t = k / 15, y = y0 + 4 + t * t * (B.h - y0 - 6), x = vx + (row + 0.45) / 6 * (y - vy); if (x < -8 || x > B.w + 8) continue; const s = 1.5 + t * 7;
      if (sea === 'winter') { clump(B, x, y, s, P.grass, row * 31 + k, 0.1); if (t > 0.3) for (let j = 0; j < 2; j++) for (let i = -1; i <= 1; i++) B.set(x + i, y + s * 0.4 + j, P.white[3 - (i > 0 ? 1 : 0)]); }
      else { clump(B, x, y, s, P.leaf, row * 31 + k, 0.05); if (sea === 'summer' && t > 0.25) for (let q = 0; q < 2; q++) { const ex = x + (q ? s * 0.5 : -s * 0.4), ey = y + s * 0.1; for (let j = 0; j < 2 + s * 0.5; j++) { B.set(ex, ey + j, j === 0 ? H('#5a3c78') : H('#3c1e52')); B.set(ex + 1, ey + j, j < 1 ? H('#9e7ab8') : H('#24103a')); } B.set(ex, ey - 1, P.leaf[3]); } }
      if (t > 0.3 && sea !== 'winter') for (let j = 0; j < s * 1.6; j++) B.set(x - s * 0.9, y - j, P.trunk[3]);   // 支柱
    }
    foreground(B, sea, level);
    return B;
  }
  // 小さな数字（3×5）：写真の日付
  const DIG = { '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001', '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111', '.': '000000000000010', "'": '010010000000000' };
  function text(B, x0, y0, s, c) { [...s].forEach((ch, k) => { const g = DIG[ch]; if (!g) return; for (let i = 0; i < 15; i++) if (g[i] === '1') B.set(x0 + k * 4 + (i % 3), y0 + (i / 3 | 0), c); }); }

  // 電話の夜：埼玉の部屋。窓の外は街の灯、机の上で電話が光り、画面には小谷の谷
  function phoneNight() {
    const B = new Buf(240, 136);
    // 部屋（暗い壁、窓）
    for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) B.set(x, y, ramp(R(['#0c0a12', '#14121c', '#1c1a26', '#262230']), 0.5 - x / 600 + (y > 100 ? -0.2 : 0), x, y));
    const wx = 20, wy = 12, ww = 120, wh = 78;
    for (let y = 0; y < wh; y++) for (let x = 0; x < ww; x++) B.set(wx + x, wy + y, ramp(SKY.night, 0.35 + y / wh * 0.6, wx + x, wy + y));
    // 月と星
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { const d = x * x + y * y; if (d <= 25 && (x + 2) ** 2 + (y - 1) ** 2 > 16) B.set(wx + 96 + x, wy + 14 + y, d < 9 ? H('#fff4cc') : H('#e8d494')); }
    for (let k = 0; k < 20; k++) B.set(wx + (hash(k, 1, 7) * ww | 0), wy + (hash(k, 2, 7) * 30 | 0), hash(k, 3, 7) < 0.5 ? H('#8890b8') : H('#d8dcf0'));
    // 街：マンションと家並みのシルエット、灯りのともった窓
    const bl = [[0, 34, 22], [22, 46, 16], [38, 28, 26], [64, 40, 14], [78, 22, 18], [96, 50, 24]];
    for (const [bx, bh, bw] of bl) for (let y = wh - bh; y < wh; y++) for (let x = bx; x < bx + bw && x < ww; x++) { const win = (x - bx) % 4 === 2 && (y - (wh - bh)) % 4 === 2; const on = win && hash(x, y, 3) < 0.45; B.set(wx + x, wy + y, on ? (hash(x, y, 4) < 0.3 ? H('#f6e6a8') : H('#e8b060')) : x === bx + bw - 1 ? H('#06060c') : ramp(R(['#0a0c18', '#12162a', '#1a2038']), 0.5 - (x - bx) / bw * 0.4, x, y)); }
    // 窓わく（左上から部屋の灯り）
    for (let y = -3; y < wh + 3; y++) for (let x = -3; x < ww + 3; x++) { if (x >= 0 && x < ww && y >= 0 && y < wh && Math.abs(x - ww / 2) > 1) continue; B.set(wx + x, wy + y, ramp(R(['#2a2430', '#3a3440', '#4c4652', '#605a66']), (x < 0 || y < 0) ? 0.8 : 0.3, wx + x, wy + y)); }
    // 机
    for (let y = 104; y < B.h; y++) for (let x = 0; x < B.w; x++) B.set(x, y, ramp(R(['#1e140e', '#2c1e14', '#3c2a1a', '#4e3822']), y === 104 ? 0.9 : 0.55 - (y - 104) / 60 + ((x + y * 3) % 23 === 0 ? 0.2 : 0), x, y));
    // 電話の光（机に落ちる青い光）
    for (let y = 100; y < B.h; y++) for (let x = 140; x < 236; x++) { const d = ((x - 188) / 50) ** 2 + ((y - 118) / 18) ** 2; if (d < 1) { const c = B.get(x, y), k = (1 - d) * 0.5; const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255; B.set(x, y, (255 << 24) | (Math.min(255, b + 90 * k) << 16) | (Math.min(255, g + 60 * k) << 8) | Math.min(255, r + 30 * k)); } }
    // 電話本体（斜めに置かず、正面から）と画面に谷の地図
    const px = 160, py = 40, pw = 56, ph = 84;
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) { const r = 5, cx = x < r ? r - x : x >= pw - r ? x - (pw - r - 1) : 0, cy = y < r ? r - y : y >= ph - r ? y - (ph - r - 1) : 0; if (cx * cx + cy * cy > r * r) continue; B.set(px + x, py + y, x < 2 || y < 2 ? H('#4a4a56') : H('#16161e')); }
    const sx = px + 4, sy = py + 8, sw = pw - 8, sh = ph - 16;
    // 画面の地図：見本帳の地図（1マス4画素）を縮めて、田の多い谷の真ん中を映す
    const M = root.MAP2D; M.shapes(); const MB = phoneNight.map || (phoneNight.map = root.SFC.drawMap({ season: 'summer', state: { 1: 'ok', 3: 'contract', 7: 'yamaba' }, grass: {} }));
    let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; for (const p of Object.values(M.PARCELS)) if (p && p.cells) for (const i of p.cells) { const cx = i % M.W, cy = (i / M.W) | 0; x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy); }
    const xs = [], ys = []; for (const p of Object.values(M.PARCELS)) if (p && p.cells) for (const i of p.cells) { xs.push(i % M.W); ys.push((i / M.W) | 0); } xs.sort((a, b) => a - b); ys.sort((a, b) => a - b); const mcx = xs[xs.length >> 1] * 4, mcy = ys[ys.length >> 1] * 4, k = 2.5;
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) B.set(sx + x, sy + y, MB.get(mcx + (x - sw / 2) * k, mcy + (y - sh / 2) * k));
    for (let x = 0; x < sw; x++) for (let y = 0; y < 6; y++) B.set(sx + x, sy + y, y === 5 ? P.ink : H('#f2eee0'));   // 画面の上帯
    text(B, sx + 2, sy, "21.30", P.ink); for (let i = 0; i < 6; i++) B.set(sx + sw - 9 + i, sy + 2, i < 4 ? P.ink : P.white[1]);
    // 着信の光る輪
    for (let a = 0; a < 40; a++) { const t = a / 40 * Math.PI * 2; B.set(px + pw / 2 + Math.cos(t) * 34, py + ph / 2 + Math.sin(t) * 46, (a % 2) ? H('#5a7ac0') : 0); }
    return B;
  }
  // 協力者の写真：場面の絵に人物を立たせ、白い縁と日付
  function coopPhoto(who, sea) {
    const S = paddyScene(sea), B = new Buf(132, 112);
    B.rect(0, 0, B.w, B.h, H('#f4f0e6'));
    for (let y = 0; y < 86; y++) for (let x = 0; x < 120; x++) B.set(6 + x, 6 + y, S.get(120 + x, 34 + y));
    [[who, 2, 12], ['me', 56, 16]].forEach(([w, ox, oy]) => { const Pt = portrait(CAST_SPEC[w]); for (let y = 0; y < Pt.h; y++) for (let x = 0; x < Pt.w; x++) { const c = Pt.get(x, y); if (c && 6 + ox + x < 126 && 6 + oy + y < 92) B.set(6 + ox + x, 6 + oy + y, c); } });
    // 写真の色あせ：画面全体を少し暖色に
    for (let y = 6; y < 92; y++) for (let x = 6; x < 126; x++) { const c = B.get(x, y), r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255; B.d[y * B.w + x] = (255 << 24) | (Math.round(b * 0.88 + 10) << 16) | (Math.round(g * 0.95 + 8) << 8) | Math.min(255, Math.round(r * 1.0 + 14)); }
    text(B, 90, 99, "'27.8.14", H('#c06a2a'));
    for (let x = 0; x < B.w; x++) { B.set(x, B.h - 1, H('#c8c0b0')); } for (let y = 0; y < B.h; y++) B.set(B.w - 1, y, H('#c8c0b0'));
    return B;
  }

  // ───── 草刈りの部品（俯瞰 32×32 のタイル）と生き物 ─────
  function tile(kind, seed) {
    const B = new Buf(32, 32);
    const blade = (x0, y0, h, lean, pal, w) => { for (let j = 0; j < h; j++) { const t = j / h, x = (x0 + lean * t * t * h) | 0, y = y0 - j; for (let i = 0; i < (w || 1); i++) B.set(x + i, y, ramp(pal, 0.25 + t * 0.65 - i * 0.15, x + i, y)); } };
    if (kind === 'mud') { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const n = n1(x / 5 + y / 7, seed) * 0.6 + n1(y / 4 - x / 9, seed + 3) * 0.4; let v = 0.3 + n * 0.45; if (n > 0.72) v = 0.82; B.set(x, y, ramp(P.mud, v, x, y)); }
      for (let k = 0; k < 4; k++) { const cx = hash(k, 1, seed) * 28 + 2 | 0, cy = hash(k, 2, seed) * 28 + 2 | 0; for (let j = -1; j <= 1; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) < 3) B.set(cx + i, cy + j, j < 0 ? P.water[5] : P.water[3]); B.set(cx - 1, cy - 1, P.water[7]); } }   // 水たまり（光る）
    else { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) B.set(x, y, ramp(P.soil, 0.3 + (hash(x >> 1, y >> 1, seed) - 0.5) * 0.25, x, y)); }
    if (kind === 'grass') for (let k = 0; k < 60; k++) blade(hash(k, 1, seed) * 32, 10 + hash(k, 2, seed) * 22, 6 + hash(k, 3, seed) * 6, (hash(k, 4, seed) - 0.5) * 0.9, P.grass);
    if (kind === 'hard') for (let k = 0; k < 34; k++) { const x = hash(k, 1, seed) * 32, y = 12 + hash(k, 2, seed) * 20; blade(x, y, 10 + hash(k, 3, seed) * 8, (hash(k, 4, seed) - 0.5) * 0.4, R(['#1a2a14', '#2a3e1a', '#3e5422', '#566c2c', '#748a3a', '#98a84e']), 2); if (k % 4 === 0) for (let j = 0; j < 3; j++) B.set(x + 1 + j, y - 14 - j, P.ripe[3 - (j > 1 ? 1 : 0)]); }   // 硬い茎と穂
    if (kind === 'vine') { for (let k = 0; k < 30; k++) blade(hash(k, 1, seed) * 32, 12 + hash(k, 2, seed) * 20, 5 + hash(k, 3, seed) * 4, 0.3, P.grass);
      const VP = R(['#0e2a14', '#16401c', '#225a26', '#327432', '#4a9040', '#6cae52']);
      for (let s = 0; s < 3; s++) { let x = 2 + s * 10, y = 30; for (let i = 0; i < 40; i++) { x += Math.cos(i * 0.5 + s) * 1.1 + 0.4; y -= 0.65 + Math.sin(i * 0.7 + s) * 0.4; B.set(x, y, VP[1]); B.set(x + 1, y, VP[2]); if (i % 7 === 3) { for (let j = -2; j <= 2; j++) for (let q = -2; q <= 2; q++) if (q * q + j * j <= 5) B.set(x + q + 2, y + j - 2, ramp(VP, 0.75 - q * 0.08 - j * 0.1, x + q, y + j)); B.set(x + 2, y - 2, VP[1]); } if (i % 9 === 5) { B.set(x - 1, y - 1, VP[3]); B.set(x - 2, y - 1, VP[3]); B.set(x - 2, y - 2, VP[3]); } } } }   // つるのまき
    if (kind === 'crop') { for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const x = 4 + c * 8, y = 6 + r * 8; for (let k = 0; k < 7; k++) blade(x + (k - 3) * 0.5, y + 1, 6 + (k % 3), (k - 3) * 0.6, P.rice); } }   // 刈ってはいけない稲の株
    if (kind === 'cut') for (let k = 0; k < 90; k++) { const x = hash(k, 1, seed) * 32 | 0, y = hash(k, 2, seed) * 32 | 0, l = 2 + (hash(k, 3, seed) * 4 | 0), d = hash(k, 4, seed) < 0.5 ? 1 : -1; for (let i = 0; i < l; i++) B.set(x + i, y + (i * d / 3 | 0), ramp(P.grass, 0.4 + i / l * 0.4, x + i, y)); }   // 刈ったあと（倒れた草）
    if (kind === 'stone') { for (let k = 0; k < 40; k++) blade(hash(k, 1, seed) * 32, 12 + hash(k, 2, seed) * 20, 5 + hash(k, 3, seed) * 4, 0.2, P.grass); for (let y = -6; y <= 6; y++) for (let x = -8; x <= 8; x++) { const d = x * x / 64 + y * y / 36; if (d > 1) continue; B.set(16 + x, 18 + y, ramp(P.stone, 0.75 - x / 20 - y / 12 + (hash(x, y, 4) - 0.5) * 0.15, 16 + x, 18 + y)); } for (let x = -6; x <= 8; x++) B.set(16 + x, 25, P.stone[0]); }
    if (kind === 'wild') { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) B.set(x, y, band(PAL.weedS, 0.2 + n2(x / 4, y / 4, seed) * 0.3)); const it = []; for (let k = 0; k < 26; k++) it.push([hash(k, 1, seed) * 32, 4 + hash(k, 2, seed) * 30, hash(k, 3, seed)]); it.sort((a, b) => a[1] - b[1]); for (const [x, y, r] of it) { clump(B, x, y, 3 + r * 2, PAL.weedS, k2(x, y), 0); if (r > 0.75) goldenrod(B, x, y - 3, 14, 'summer', x | 0); } }   // 背の高い草むら
    if (kind === 'kuzu') { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) B.set(x, y, band(PAL.kuzu, 0.15 + hash(x >> 1, y >> 1, seed) * 0.15)); for (let k = 0; k < 16; k++) kuzuLeaf(B, hash(k, 1, seed) * 34 - 1, hash(k, 2, seed) * 34, 3.5 + hash(k, 3, seed) * 2, k); for (let k = 0; k < 3; k++) { const x = 6 + k * 10, y = 8 + k * 7; for (let j = 0; j < 4; j++) { B.set(x, y - j, H('#8a3a9a')); B.set(x + 1, y - j, H('#b45ac0')); } } }   // クズ（紫の花）
    return B;
  }
  const k2 = (x, y) => ((x | 0) * 13 + (y | 0) * 7);
  const C = (s) => H(s);
  const CRIT = {
    frog: { w: 16, h: 12, m: { a: C('#0a1a0c'), b: C('#1e4a1e'), c: C('#2e6e2a'), d: C('#4a9a3a'), e: C('#82c454'), f: C('#c4e88a'), k: C('#000000'), w: C('#ffffff'), y: C('#e8d060') }, r: [
      '....aa....aa....', '...aeeaaaaeea...', '..aewkeeeewkea..', '..aedeeeeeedda..', '.aeeefffffeedda.', '.adeeeffffeedcda', 'aadddeeeeeedccba', 'acdddddddddccbba', 'abcccdddddccbba.', '.aabbccccccbbaa..'.slice(0, 16), 'ab.a..aaaa..a.ba', 'a..aa......aa..a'] },
    kiji: { w: 34, h: 20, m: { a: C('#0c0a10'), r: C('#d02a20'), R: C('#f05030'), g: C('#1a5a3a'), G: C('#2e8a5a'), q: C('#5ab88a'), n: C('#1a2a5a'), N: C('#2c4a8a'), b: C('#4a2a18'), B: C('#7a4a26'), c: C('#a8703a'), C: C('#d0a060'), y: C('#e8d060'), w: C('#ffffff'), k: C('#000000') }, r: [
      '....aaa...........................', '...aRRra..........................', '..arRwkra.........................', '.yaRRrrra.........................', 'yyagGGqga.........................', '..aggGGga.........................', '..anNNNna..........aaaaa..........', '...anNNNaaaaaaaaaaaCCCcBaaaaaa....', '...abBCCCCCCCcccccCCCcBBBbbbbbBaaa', '..abBCCCcccCCCcCCCccBBBbbbbbbbbbba', '..abBcCCCCcCCcCCCCcBBBbBBbbbbbbba.', '..abbBccCCCCCCcCCcBBBbbbbaaaaaaa..', '...abbBBcccccccccBBbbbaa..........', '....abbbBBBBBBBBbbbaa.............', '.....aabbbbbbbbbbaa...............', '.......aaaaaaaaaa.................', '........ab....ab..................', '........ab....ab..................', '.......abb...abb..................', '.......a.a...a.a..................'] },
    snake: { w: 30, h: 10, m: { a: C('#0c0e08'), b: C('#2a3218'), c: C('#46522a'), d: C('#66763c'), e: C('#8a9a52'), f: C('#b8c47a'), k: C('#000000'), y: C('#e8d060'), r: C('#c83020') }, r: [
      '.....................aaaa.....', '..........aaaa......adddda....', '.aaa.....adeeda....adeykeda...', 'adeeaa..adeffeda..adeeeeeeaar.', 'adeffea.adeffeeda.adddddddaarr', '.addeeda.adeeeddaadcccccca....', '..addddaadddddcccaccbbbba.....', '...acccccccccbbbbbbbbaaa......', '....aabbbbbbbbbaaaaaaa........', '......aaaaaaaaa...............'] },
    boar: { w: 34, h: 20, m: { a: C('#0a0806'), b: C('#24180e'), c: C('#3a2816'), d: C('#56401e'), e: C('#76582a'), f: C('#9a7a42'), w: C('#e8e0cc'), k: C('#000000'), p: C('#8a5a4a'), s: C('#c8b090') }, r: [
      '...........aaaaaaaaaa.............', '........aaadeeeffeeddaaa...........', '......aaddeeffffffeeedddaa.........', '....aaddeeeffffffeeeddddddaa.......', '...addeeeeeeeeeeeeeddddddcccaa.....', '..adeeeeeeeeeeeeedddddddccccbbaa...', '.adeeeedddddddddddddccccccbbbbbaa..', 'adeeeddddddddddddccccccbbbbbbbbbbaa', 'aeeeddddddcccccccccccbbbbbbbbbbbba.', 'adeddddccccccccccbbbbbbbbbbbbbbaa..', '.addddccccccccbbbbbbbbbbbbbbaaa....', '..aadccccbbbbbbbbbbbbbbaaaaa.......', '....aacbbbbbaaaaaaaaaaa............', '.....abba..abba....abba..abba......', '.....abba..abba....abba..abba......', '.....aaa...aaa.....aaa...aaa.......', '..................................', '..................................', '..................................', '..................................'] },
  };
  const BOAR = R(['#120c08', '#24180e', '#3a2816', '#54401e', '#6e5628', '#8c7038', '#ac8e52']);
  const SNK = R(['#0e120a', '#1e2614', '#323e1e', '#4a5a2a', '#66783a', '#88984e', '#b0bc72']);
  function boarSpr() {   // 左向き。胴は楕円、背の毛は逆立ち、鼻先は明るい
    const B = new Buf(44, 26);
    const body = (x, y) => ((x - 26) / 15) ** 2 + ((y - 12) / 8.5) ** 2;
    for (let y = 0; y < 26; y++) for (let x = 0; x < 44; x++) {
      const e = body(x, y), headE = ((x - 9) / 8.5) ** 2 + ((y - 13 + (x - 9) * 0.12) / 6) ** 2, snout = x >= 1 && x <= 5 && y >= 14 && y <= 18;
      if (e > 1 && headE > 1 && !snout) continue;
      let v = 0.55 - (x - 20) / 60 - (y - 6) / 22;
      if (y < 12 - 0 && e < 1 && hash(x, y >> 1, 3) < 0.35) v += 0.18;   // 毛のつや
      if (e > 0.78 && e <= 1 && y > 12) v -= 0.25;
      if (snout) v = x === 1 ? 0.15 : 0.45;
      B.set(x, y, band(BOAR, v));
    }
    for (let x = 14; x < 38; x++) { const t = (x - 14) / 24, top = 12 - 8.5 * Math.sqrt(Math.max(0, 1 - ((x - 26) / 15) ** 2)); for (let j = 1; j <= 2 + (x % 3 === 0 ? 1 : 0); j++) B.set(x, top - j, band(BOAR, 0.25 + (x % 2) * 0.1)); }   // たてがみ
    for (const lx of [14, 19, 31, 36]) for (let y = 18; y < 25; y++) { B.set(lx, y, band(BOAR, lx < 25 ? 0.35 : 0.2)); B.set(lx + 1, y, band(BOAR, 0.12)); if (y === 24) B.set(lx - 1, y, BOAR[0]); }
    B.set(2, 15, BOAR[0]); B.set(2, 17, BOAR[0]);   // 鼻の穴
    B.set(5, 19, H('#f0e8d0')); B.set(6, 18, H('#e8dcc0')); B.set(6, 19, H('#c8b898'));   // 牙
    B.set(9, 11, P.ink); B.set(10, 11, P.ink); B.set(9, 10, H('#f0e8d0'));   // 目
    for (let y = 5; y < 9; y++) B.set(12 + (y - 5) * 0.3, y, band(BOAR, y === 5 ? 0.2 : 0.4));   // 耳
    B.set(42, 10, BOAR[1]); B.set(43, 11, BOAR[1]); B.set(43, 12, BOAR[0]);   // 尾
    outline(B, BOAR[0]); return B;
  }
  function snakeSpr() {   // 体をうねらせ、背に鎖の模様、腹は明るい
    const B = new Buf(48, 18);
    for (let i = 0; i < 46; i += 0.25) { const x = 46 - i, cy = 9 + Math.sin(i / 7.5) * 4.5, r = i < 1.5 ? 1.6 : i < 6 ? 3.2 - Math.abs(i - 3.5) * 0.3 : i < 8 ? 2.2 : i > 38 ? 1.2 + (46 - i) / 8 * 1.3 : 2.6;
      for (let j = -r; j <= r; j++) { const y = Math.round(cy + j), sp = (Math.floor(i / 3) % 2 === 0) && Math.abs(j) < 1.2 && i > 5; let v = 0.62 - j / r * 0.3 - (j > r * 0.5 ? 0.15 : 0); if (sp) v = 0.22; if (j < -r + 1) v += 0.15; B.set(x, y, band(SNK, v)); } }
    B.set(44, 8 + Math.round(Math.sin(2 / 7.5) * 4.5) - 1, H('#e8d060')); B.set(45, 8 + Math.round(Math.sin(2 / 7.5) * 4.5) - 1, P.ink);   // 目
    B.set(47, 9, H('#c83020')); B.set(47, 10, H('#c83020'));   // 舌
    outline(B, SNK[0]); return B;
  }
  function outline(B, c) { const add = []; for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) if (!B.get(x, y) && (B.get(x - 1, y) || B.get(x + 1, y) || B.get(x, y - 1) || B.get(x, y + 1))) add.push([x, y]); for (const [x, y] of add) B.set(x, y, c); }
  function critter(name) {
    if (name === 'boar') return boarSpr(); if (name === 'snake') return snakeSpr();
    const c = CRIT[name], rows = c.r.map(r => (r + '.'.repeat(c.w)).slice(0, c.w)); const s = root.SFC.spr(rows, c.m);
    const B = new Buf(c.w, c.h); root.SFC.blit(B, s, 0, 0); return B; }

  root.SCENES = { paddyScene, fieldScene, phoneNight, coopPhoto, tile, critter, text };
})(typeof window !== 'undefined' ? window : globalThis);
