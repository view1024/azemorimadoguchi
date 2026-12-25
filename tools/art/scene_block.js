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
    const stem = sea === 'winter' ? PAL.weedW : PAL.weedA; for (let j = 0; j < h; j++) B.set(x, y - j, band(stem, 0.35 + j / h * 0.2));
    if (sea === 'summer' || sea === 'gw') { for (let j = 0; j < h * 0.6; j += 2) { B.set(x - 1, y - j - 1, band(PAL.weedS, 0.6)); B.set(x + 1, y - j - 2, band(PAL.weedS, 0.4)); } return; }
    const ph = Math.max(3, h * 0.45), pal = sea === 'winter' ? PAL.weedW : PAL.goldR;
    for (let j = 0; j < ph; j++) { const w = (j / ph) * h * 0.18 + 0.6; for (let i = -w; i <= w; i++) { if (hash(x + i | 0, y - h + j, seed) < 0.25) continue; B.set(x + i, y - h + j, band(pal, 0.75 - i / (w + 1) * 0.35 - j / ph * 0.2 + (sea === 'winter' ? -0.2 : 0))); } }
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
  function sapling(B, x, y, h, seed, sea) { for (let j = 0; j < h * 0.45; j++) { B.set(x, y - j, P.trunk[2]); B.set(x + 1, y - j, P.trunk[0]); } const pal = sea === 'autumn' ? R(['#2a1608', '#4a2610', '#7a3e16', '#aa5a20', '#d08030', '#eaaa48', '#f6d074', '#fbe8a8', '#fff4d0']) : sea === 'winter' ? null : undefined; if (pal === null) { for (let k = 0; k < 6; k++) { let xx = x, yy = y - h * 0.45; for (let j = 0; j < h * 0.4; j++) { xx += (k - 2.5) * 0.25; yy -= 0.8; B.set(xx, yy, P.trunk[1]); } } return; } broadleaf(B, x, y - h * 0.65, Math.max(3, h * 0.32), seed, pal); }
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
    // 電柱と電線（遠い→近い）
    const ps = [[110, baseY + 2, 18], [138, baseY + 6, 22], [124, baseY + 22, 34], [96, baseY + 52, 52]];
    for (const [x, yb, h] of ps) pole(B, x, yb, h);
    for (let i = 0; i < ps.length - 1; i++) { const [x1, y1, h1] = ps[i], [x2, y2, h2] = ps[i + 1]; wire(B, x1 - 3, y1 - h1 + 1, x2 - 3, y2 - h2 + 1, 2 + i, H('#1a1a20')); wire(B, x1 + 4, y1 - h1 + 1, x2 + 4, y2 - h2 + 1, 2 + i, H('#1a1a20')); }
  }

  // ───── 田：消失点へ向かう株の列。手前は一株ずつ葉を描く ─────
  function paddyField(B, sea, y0, vx, vy, stateK, xMin, xMax, seed) {
    const Hh = B.h, W = B.w;
    for (let y = y0; y < Hh; y++) { const t = (y - y0) / (Hh - y0);
      for (let x = xMin(y); x < xMax(y); x++) { const u = (x - vx) / Math.max(1, y - vy) * 12, f = ((u % 1) + 1) % 1;
        let c;
        if (sea === 'gw') { const refl = band(SKY.gw, 0.4 + (1 - t) * 0.55 + (n2(x / 14, y / 3, 4) - 0.5) * 0.15 + (y % 5 === 0 && n2(x / 6, y, 6) > 0.6 ? 0.2 : 0)); c = refl; }
        else if (sea === 'winter') c = band(P.mud, 0.42 + (1 - t) * 0.25 + (f > 0.55 ? -0.12 : 0.04) + (hash(x >> 1, y, 1) - 0.5) * 0.12);
        else { const pal = sea === 'autumn' ? P.ripe : P.rice; c = band(pal, f < 0.55 ? 0.45 + (1 - t) * 0.3 : 0.15 + (1 - t) * 0.2); if (f >= 0.55 && t > 0.5 && hash(x >> 1, y, 9) < 0.1) c = P.water[4]; }
        B.set(x, y, c); } }
    // 株：遠くから手前へ
    const plants = [];
    for (let row = -40; row <= 40; row++) { let y = y0 + 1; while (y < Hh + 6) { const t = (y - y0) / (Hh - y0), x = vx + (row + 0.28) / 12 * (y - vy); if (x > xMin(y) - 2 && x < xMax(y) + 2) plants.push([x, y, t, row]); y += 1.2 + t * 5.5; } }
    plants.sort((a, b) => a[1] - b[1]);
    for (const [x, y, t, row] of plants) {
      if (stateK === 'light' && hash(row, y | 0, 3) < 0.12) { clump(B, x, y - 1, 1.2 + t * 4, WEED[sea === 'gw' ? 'gw' : sea], row * 7 + y, 0.15); continue; }   // ヒエ・草が混じる
      const L = sea === 'gw' ? 1 + t * 4 : sea === 'winter' ? 0.6 + t * 2 : 2 + t * 10, nL = t > 0.35 ? 5 : t > 0.12 ? 3 : 1;
      const pal = sea === 'autumn' ? P.ripe : sea === 'winter' ? P.straw : P.rice;
      for (let k = 0; k < nL; k++) { const a = (k - (nL - 1) / 2) * (sea === 'winter' ? 0.25 : 0.32) + (hash(row, k, y | 0) - 0.5) * 0.15;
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
      if (level === 'abandoned' && r < 0.035 && t > 0.15) { sapling(B, x, y, 16 + t * 40, (x | 0) + 9, sea); continue; }
      clump(B, x, y, s, pal, (x | 0) * 3 + (y | 0), (r - 0.5) * 0.2);
      if (r > 0.72 && sea !== 'gw') goldenrod(B, x + s * 0.3, y - s * 0.6, 6 + t * 26 + r * 6, sea, x | 0);
      else if (r > 0.6 && (sea === 'autumn' || sea === 'winter')) susuki(B, x, y - s * 0.4, 6 + t * 22, sea, x | 0);
      else if (r > 0.55 && sea === 'summer') { for (let k = 0; k < 3; k++) { const fx = x + (k - 1) * s * 0.5, fy = y - s * 1.1 - k % 2; B.set(fx, fy, P.white[4]); B.set(fx + 1, fy, P.white[3]); if (t > 0.4) { B.set(fx, fy - 1, P.white[4]); B.set(fx + 1, fy - 1, H('#f0d040')); } } }   // ヒメジョオンの白い花
      else if (r > 0.5 && sea === 'gw') { for (let j = 0; j < 4 + t * 10; j++) B.set(x + 1, y - s - j, band(PAL.weedW, 0.5)); }   // 去年の枯れ茎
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
    if (fl) for (let k = 0; k < 40; k++) { const y = y0 + 4 + hash(k, 1, 77) * (B.h - y0 - 4) | 0, t = (y - y0) / (B.h - y0), a = xa(y), b = xb(y), x = a + hash(k, 2, 77) * (b - a); if (sea === 'autumn' && t > 0.3) { for (let j = 0; j < 3 + t * 6; j++) B.set(x, y - j, P.grass[2]); for (let i = -2; i <= 2; i++) { B.set(x + i, y - 4 - t * 6 - Math.abs(i) * 0.6, fl[i % 2 ? 1 : 0]); B.set(x + i * 0.6, y - 5 - t * 6, fl[0]); } } else { B.set(x, y, fl[0]); B.set(x + 1, y, fl[1]); if (t > 0.5) { B.set(x, y - 1, fl[1]); B.set(x + 1, y - 1, fl[0]); } } }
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
    ditch(B, fy0, ditchL, sea, level);
    azeBank(B, fy0, y => ditchL(y) + 2 + (y - y0) * 0.1, bankB, sea, level);
    // 道具立て
    if (level === 'kept') { if (sea !== 'winter') keiTruck(B, 46, 96); if (sea === 'summer' || sea === 'autumn') scarecrow(B, 196, 118); if (sea === 'autumn') hasa(B, 120, 92, 60); if (sea === 'gw') { const x0 = 176, y1 = 90; for (let y = 0; y < 6; y++) for (let x = 0; x < 11; x++) B.set(x0 + x, y1 + y, y < 2 ? P.red[3 + (x < 5 ? 1 : 0)] : x === 1 || x === 9 ? P.ink : P.white[2]); } }
    if (level === 'abandoned') { shed(B, 22, 96, true); for (let k = 0; k < 9; k++) bamboo(B, 228 + k * 3 + (k % 2), 112 + (k % 3) * 4, 60 + k * 3, k); for (let x = 100; x < 250; x += 14) { const yb = 88 + (x - 100) * 0.06; for (let j = 0; j < 7; j++) B.set(x + (x % 28 ? j * 0.3 : 0), yb - j, P.trunk[1]); } wire(B, 100, 83, 250, 88, 4, H('#8a8a90')); }   // 錆びた小屋・竹・倒れかけた電気柵
    if (level === 'wild') { for (let x = 100; x < 250; x += 14) { const yb = 88 + (x - 100) * 0.06; for (let j = 0; j < 7; j++) B.set(x, yb - j, P.trunk[1]); } wire(B, 100, 83, 250, 88, 2, H('#9a9aa0')); kuzuLeaf(B, 96, 40, 4, 1); for (let j = 0; j < 22; j++) kuzuLeaf(B, 97 + (j % 2) * 2, 100 - j * 2.2, 2.2 + (j % 3) * 0.5, j); }   // 電柱をクズがのぼる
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
    if (level === 'wild' || level === 'abandoned') { wildField(B, sea, y0, vx, vy, () => 0, () => B.w, level, 21); foreground(B, sea, level); return B; }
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
