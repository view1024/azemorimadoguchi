/* 小谷の夏休み — お好み焼き屋の一枚絵（広島風の重ね焼き）
 * 鉄板の上で焼けていく順を短く見せ、最後に一切れを切った仕上がりを大きく出す。
 * 色は pixel.js の58色だけを使い、1ドットずつ置く（減色のにじみを出さないため）。商品名やソースの銘柄は描かない。 */
(function (root) {
  'use strict';
  const W = 200, H = 132;
  // 色（すべて58色の表にある色）
  const K = {
    ink: '#14161a', steel0: '#24251f', steel1: '#2b2a26', steel2: '#3a3a40', steel3: '#4a4e58', steel4: '#6b6e73', shine: '#b4b2aa', white: '#f3eee0', pure: '#ffffff',
    wood0: '#5e3f2c', wood1: '#7a5a3e', wood2: '#9a7650',
    crepe0: '#b97d58', crepe1: '#d6b87e', crepe2: '#e0cc7a', crepe3: '#f4e4a0',
    cab0: '#a6d064', cab1: '#cfe58c', cab2: '#f4e4a0', cab3: '#7fb64e',
    pork0: '#e8a0a8', pork1: '#f2a090', fat: '#f8dcbc', porkCrisp: '#d9a37a',
    soba0: '#b8935e', soba1: '#d6b87e', soba2: '#7a5a3e', soba3: '#9a7650',
    udon0: '#f4e4a0', udon1: '#e0cc7a',
    egg0: '#f0c060', egg1: '#e8a038', egg2: '#f4e4a0', eggW: '#f3eee0',
    sauce0: '#4a3224', sauce1: '#5e3f2c', sauce2: '#8a5a3e', sauce3: '#b97d58',
    nori0: '#2f5a34', nori1: '#5a9a44', negi0: '#7fb64e', negi1: '#cfe58c', negi2: '#3e7a3f',
    ika0: '#e8a038', ika1: '#f0c060', ten: '#d6b87e', powder: '#9a7650', hera: '#8e8f8a', heraHi: '#d6d2c6', heraLo: '#4a4e58', handle: '#8a5a3e',
  };
  function hash(a, b, c) { let h = (a * 374761393 + b * 668265263 + (c || 0) * 1274126177) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  let ctx = null;
  const px = (x, y, col) => { if (x < 0 || y < 0 || x >= W || y >= H) return; ctx.fillStyle = col; ctx.fillRect(x | 0, y | 0, 1, 1); };
  // 鉄板とカウンター
  function teppan() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let c;
      if (y >= 116) c = y === 116 ? K.ink : y < 120 ? K.steel3 : ((x + (y >> 1) * 7) % 23 === 0 ? K.wood0 : (y % 5 === 0 ? K.wood2 : K.wood1));
      else {
        const band = Math.sin((x * 0.9 + y * 3.1) * 0.06) > 0.86;   // ななめの光の帯
        c = band ? K.steel2 : hash(x >> 1, y >> 1, 3) < 0.5 ? K.steel1 : K.steel0;
        if (hash(x, y, 7) < 0.012) c = K.steel4;                       // 油の粒の光
        if (y === 115) c = K.steel3;
      }
      px(x, y, c);
    }
  }
  // 楕円のふち
  const CX = 96, CY = 62, RX = 64, RY = 24;
  const inE = (x, y, cx, cy, rx, ry) => { const dx = (x - cx) / rx, dy = (y - cy) / ry; return dx * dx + dy * dy <= 1; };
  function shadow(cx, cy, rx, ry) { for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) if (inE(x, y, cx, cy, rx, ry) && (x + y) % 2 === 0) px(x, y, K.ink); }
  // 生地（うすい円）
  function crepe(cx, cy, rx, ry, opts) {
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
      if (!inE(x, y, cx, cy, rx, ry)) continue;
      const edge = !inE(x, y, cx, cy, rx - 2, ry - 1), n = hash(x, y, 11);
      let c = edge ? (n < 0.5 ? K.crepe0 : K.crepe1) : n < 0.08 ? K.crepe1 : K.crepe2;
      if (opts && opts.powder && n > 0.9) c = K.powder;
      px(x, y, c);
    }
  }
  // 山（キャベツなど）の高さ
  const domeH = (x, cx, rx, h) => { const d = (x - cx) / rx; return d * d >= 1 ? 0 : h * Math.sqrt(1 - d * d); };
  function dome(cx, cy, rx, ry, h, paint) {
    for (let x = cx - rx; x <= cx + rx; x++) {
      const hh = domeH(x, cx, rx, h), dy = ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));
      for (let y = Math.round(cy - dy - hh); y <= Math.round(cy + dy - hh * 0.25); y++) paint(x, y, (y - (cy - dy - hh)) / Math.max(1, dy * 2 + hh * 0.75), hh);
    }
  }
  const cabbage = (x, y, f) => { const n = hash((x + y) >> 1, y, 13); px(x, y, f < 0.15 ? (n < 0.5 ? K.cab2 : K.cab1) : n < 0.35 ? K.cab0 : n < 0.8 ? K.cab1 : n < 0.93 ? K.cab2 : K.cab3); };
  function sprouts(cx, cy, rx, ry, h) {
    for (let k = 0; k < 46; k++) {
      const x = cx - rx * 0.8 + hash(k, 1, 21) * rx * 1.6, top = cy - ry * 0.5 - domeH(x, cx, rx, h) + hash(k, 2, 21) * ry * 0.8;
      const L = 3 + Math.floor(hash(k, 3, 21) * 4), dir = hash(k, 4, 21) < 0.5 ? -1 : 1;
      for (let i = 0; i < L; i++) px(x + i * dir * 0.6, top + i * 0.4, i === 0 ? K.crepe3 : K.white);
    }
    for (let k = 0; k < 40; k++) { const x = cx - rx * 0.85 + hash(k, 5, 23) * rx * 1.7, y = cy - ry * 0.4 - domeH(x, cx, rx, h) + hash(k, 6, 23) * ry * 0.9; px(x, y, K.ten); px(x + 1, y, K.crepe1); }
  }
  function porkStrips(cx, cy, rx, ry, h) {
    for (let k = 0; k < 5; k++) {
      const x0 = cx - rx * 0.62 + k * rx * 0.3, y0 = cy - ry * 0.25 - domeH(x0 + 6, cx, rx, h) + (k % 2) * 3;
      for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) px(x0 + i, y0 + j + i * 0.12, j === 1 ? K.fat : (i + j) % 5 === 0 ? K.porkCrisp : (i % 3 ? K.pork0 : K.pork1));
    }
  }
  function noodles(cx, cy, rx, ry, udon) {
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
      if (!inE(x, y, cx, cy, rx, ry)) continue;
      const w = Math.sin((x * 0.8 + Math.sin(y * 1.7) * 3) * (udon ? 0.5 : 1.1)), n = hash(x, y, 31);
      px(x, y, udon ? (w > 0.2 ? K.udon0 : K.udon1) : n < 0.1 ? K.soba2 : w > 0.35 ? K.soba1 : w > -0.4 ? K.soba0 : K.soba3);
    }
  }
  function eggDisk(cx, cy, rx, ry) {
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
      if (!inE(x, y, cx, cy, rx, ry)) continue;
      const n = hash(x >> 1, y >> 1, 41), edge = !inE(x, y, cx, cy, rx - 2, ry - 1);
      px(x, y, edge ? K.egg1 : n < 0.22 ? K.eggW : n < 0.32 ? K.egg2 : K.egg0);
    }
  }
  // 重ね焼きの層（上から）。th は層の厚さの合計
  // v3.3：自分で焼いたときの出来（Q）。null ならお店の一枚
  let Q = null;
  function layers(menu) {
    const cab = Q ? Math.round(5 + 6 * Math.min(1, Q.cabAmt)) : 9;
    const L = [['sauce', 2], ['egg', 3], [menu === 'udon' ? 'udon' : 'soba', 6], ['pork', 2], ['cab', cab], ['sprout', 2], ['crepe', 2]];
    return L;
  }
  function layerCol(name, x, y, menu) {
    const n = hash(x >> 1, y, 51);   // 横に2ドットずつ：細切りの筋に見せる
    switch (name) {
      case 'sauce': return n < 0.3 ? K.sauce2 : K.sauce1;
      case 'egg': return n < 0.25 ? K.eggW : n < 0.4 ? K.egg2 : n < 0.85 ? K.egg0 : K.egg1;
      case 'soba': { const w = Math.sin(x * 1.3 + Math.sin(y * 2.1) * 2); if (Q && Q.soba === 'burnt') return n < 0.5 ? K.sauce0 : K.soba2; if (Q && Q.soba === 'soft') return w > 0 ? K.crepe3 : K.crepe2; return n < 0.12 ? K.soba2 : w > 0.3 ? K.soba1 : w > -0.5 ? K.soba0 : K.soba3; }
      case 'udon': return Math.sin(x * 0.7 + y) > 0 ? K.udon0 : K.udon1;
      case 'pork': return n < 0.3 ? K.fat : n < 0.75 ? K.pork0 : K.pork1;
      case 'cab': if (menu === 'ika' && n > 0.9) return n > 0.95 ? K.ika0 : K.ika1; return n < 0.3 ? K.cab2 : n < 0.75 ? K.cab1 : n < 0.92 ? K.cab0 : K.white;
      case 'sprout': return n < 0.5 ? K.white : K.ten;
      default: return n < 0.35 ? K.crepe0 : K.crepe1;
    }
  }
  function layerAt(off, menu) { let acc = 0; for (const [nm, t] of layers(menu)) { acc += t; if (off < acc) return nm; } return 'crepe'; }
  const thOf = () => layers('soba').reduce((a, l) => a + l[1], 0);
  let TH = 26;
  // 仕上がり：手前の一切れを切り分けた形。上はソースと青のり（ねぎ）
  function finished(menu, cut) {
    TH = thOf();
    const cx = CX, cy = CY - 4 + (26 - TH), rx = RX, ry = RY;
    const a1 = Math.PI * 0.30, a2 = Math.PI * 0.62;               // 切った扇形（手前やや右）
    const inCut = (x, y) => { if (!cut) return false; let a = Math.atan2((y - cy) / ry, (x - cx) / rx); return a > a1 && a < a2; };
    shadow(cx + 2, cy + TH + 2, rx + 2, ry);
    // 横の面（手前の半分）
    for (let x = cx - rx; x <= cx + rx; x++) {
      const dy = ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2)), yt = Math.round(cy + dy);
      if (inCut(x, yt - 1)) continue;
      for (let o = 0; o < TH; o++) { const nm = layerAt(o, menu); px(x, yt + o, o === TH - 1 ? K.crepe0 : layerCol(nm, x, yt + o, menu)); }
      if (hash(x >> 1, 3, 77) < 0.35) { px(x, yt + 7, K.soba2); px(x, yt + 8, K.soba3); }   // そばの焦げた端がはみ出す
      if (Math.abs(x - cx) > rx - 3) for (let o = 2; o < TH - 2; o++) px(x, yt + o, K.ink);
      px(x, yt + TH, K.ink);
    }
    // 切り口（2面）
    if (cut) for (const a of [a2, a1]) {
      const ex = cx + rx * Math.cos(a), ey = cy + ry * Math.sin(a), x0 = Math.min(cx, ex), x1 = Math.max(cx, ex);
      for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
        const t = (x - cx) / ((ex - cx) || 1), yt = Math.round(cy + (ey - cy) * Math.max(0, Math.min(1, t)));
        for (let o = 0; o < TH; o++) px(x, yt + o, layerCol(layerAt(o, menu), x * 3, o * 5 + (a === a1 ? 7 : 0), menu));
        px(x, yt + TH, K.ink);
      }
      for (let o = 0; o <= TH; o++) px(cx, cy + o, K.ink);           // 真ん中の角
    }
    // 上の面：ソースのつや、青のり
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
      if (!inE(x, y, cx, cy, rx, ry) || inCut(x, y)) continue;
      const rim = !inE(x, y, cx, cy, rx - 2, ry - 1), n = hash(x, y, 61);
      // はけで塗ったソース：中心から外へ向かう筋と、左上の光
      const ang = Math.atan2((y - cy) / ry, (x - cx) / rx), rr = Math.hypot((x - cx) / rx, (y - cy) / ry);
      const brush = Math.sin(ang * 13 + rr * 7) > 0.86;
      const hl = ((x - cx + rx * 0.35) / (rx * 0.42)) ** 2 + ((y - cy + ry * 0.45) / (ry * 0.3)) ** 2;
      let c = rim ? (hash(x >> 1, y, 62) < 0.55 ? K.soba1 : K.sauce0) : hl < 0.3 ? (n < 0.12 ? K.white : K.sauce3) : hl < 1 ? (brush ? K.sauce3 : K.sauce2) : brush ? K.sauce2 : rr > 0.86 ? K.sauce0 : K.sauce1;
      if (!rim && hl >= 0.35 && hash(x >> 1, y >> 1, 63) > 0.93) c = hash(x, y, 64) > 0.5 ? K.nori1 : K.nori0;
      if (Q && !rim && hash(x >> 2, y >> 1, 65) > Q.sauce) c = hash(x, y, 66) < 0.6 ? K.egg0 : K.egg1;   // 塗りむら：卵がのぞく
      if (Q && rim && hash(x, y, 67) > 0.35 + 0.65 * Q.crepe) continue;                                    // 生地のふちが欠ける
      px(x, y, c);
    }
    if (menu === 'negi') for (let k = 0; k < 260; k++) {
      const a = hash(k, 1, 71) * Math.PI * 2, r = Math.sqrt(hash(k, 2, 71)), x = cx - 8 + Math.cos(a) * r * 30, y = cy - 6 + Math.sin(a) * r * 11 - (1 - r) * 5;
      if (inCut(x, y)) continue;
      px(x, y, hash(k, 3, 71) < 0.45 ? K.negi0 : hash(k, 3, 71) < 0.8 ? K.negi1 : K.negi2);
    }
    // 外のふち
    for (let a = 0; a < Math.PI * 2; a += 0.01) { const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry); if (!inCut(x, y) && y <= cy) px(x, y - 1, K.ink); }
  }
  // へら（右手前に置く）
  function hera(x0, y0) {
    for (let i = 0; i < 26; i++) for (let j = 0; j < 9; j++) { const x = x0 + i, y = y0 + j - i * 0.28; px(x, y, j === 0 ? K.heraHi : j === 8 ? K.heraLo : (i + j) % 7 === 0 ? K.shine : K.hera); }
    for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) px(x0 + 26 + i, y0 + 2 + j - (26 + i) * 0.28, j === 0 ? K.wood2 : K.handle);
  }
  function steam(t, cx, top) {   // 湯気：上がりながら揺れて、薄れる
    for (let k = 0; k < 5; k++) {
      const ph = (t * 0.55 + k * 0.2) % 1, x0 = cx - 36 + k * 18, y0 = top - ph * 30;
      if (ph > 0.85) continue;
      for (let i = 0; i < 12; i++) { const x = x0 + Math.sin(i * 0.5 + ph * 6 + k) * 3, y = y0 - i; if ((i + k) % 3 === 2 && ph > 0.5) continue; px(x, y, ph < 0.45 ? K.white : K.shine); if (ph < 0.3) px(x + 1, y, K.shine); }
    }
  }
  // 焼く順（文はゲームの画面で出す）
  const STEPS = [
    '生地を、鉄板に薄くまるくのばす', '魚粉をふる', 'キャベツを山盛りに', 'もやしと天かすをのせる', '豚バラを並べる',
    'ひっくり返して、じっくり蒸し焼き', 'となりで、そばをパリッと焼く', '卵を割って広げ、そばと重ねる', 'もう一度ひっくり返す', 'ソースを塗る', '青のりをふって、できあがり',
  ];
  function draw(c, opt) {
    ctx = c; Q = opt.q || null; TH = 26;
    if (opt.only === 'teppan') { teppan(); return; } const st = opt.step === undefined ? STEPS.length : opt.step, menu = opt.menu || 'soba', t = opt.t || 0;
    teppan();
    if (st >= STEPS.length) {
      if (Q && Q.flip < 0.6) for (let k = 0; k < 40 * (1 - Q.flip); k++) { const a = hash(k, 1, 91) * 6.28, r = 1.05 + hash(k, 2, 91) * 0.25, x = CX + Math.cos(a) * RX * r, y = CY + 14 + Math.sin(a) * RY * r; px(x, y, K.cab1); px(x + 1, y, K.cab0); }   // 返し損ねてこぼれたキャベツ
      finished(menu, !Q || opt.cut !== false); hera(130, 108); steam(t, CX, CY - RY - 8); return;
    }
    if (st <= 4) {
      shadow(CX + 2, CY + 4, RX - 6, RY - 4);
      crepe(CX, CY, RX - 8, RY - 5, { powder: st >= 1 });
      if (st >= 2) dome(CX, CY - 2, RX - 14, RY - 9, 22, cabbage);
      if (st >= 3) sprouts(CX, CY - 2, RX - 14, RY - 9, 22);
      if (st >= 4) porkStrips(CX, CY - 2, RX - 14, RY - 9, 22);
      return;
    }
    if (st === 5) {
      shadow(CX + 2, CY + 4, RX - 8, RY - 4);
      dome(CX, CY, RX - 12, RY - 7, 18, (x, y, f) => { const n = hash(x, y, 81); px(x, y, f < 0.08 ? K.crepe0 : n < 0.1 ? K.crepe0 : n < 0.6 ? K.crepe1 : K.crepe2); });
      steam(t, CX, CY - 30);
      return;
    }
    if (st === 6) {
      noodles(CX - 46, CY + 8, 34, 13, menu === 'udon');
      dome(CX + 40, CY - 4, 40, 13, 16, (x, y, f) => { const n = hash(x, y, 81); px(x, y, n < 0.12 ? K.crepe0 : n < 0.6 ? K.crepe1 : K.crepe2); });
      steam(t, CX - 46, CY - 6);
      return;
    }
    if (st === 7) {
      eggDisk(CX, CY + 4, RX - 6, RY - 3);
      noodles(CX, CY + 1, RX - 14, RY - 8, menu === 'udon');
      dome(CX, CY - 4, RX - 18, RY - 10, 14, (x, y) => { const n = hash(x, y, 81); px(x, y, n < 0.12 ? K.crepe0 : n < 0.6 ? K.crepe1 : K.crepe2); });
      return;
    }
    // 8〜10：重ね焼きの円柱。上は卵 → ソース → 青のり
    shadow(CX + 2, CY + TH, RX, RY);
    for (let x = CX - RX; x <= CX + RX; x++) { const dy = RY * Math.sqrt(Math.max(0, 1 - ((x - CX) / RX) ** 2)), yt = Math.round(CY - 4 + dy); for (let o = 0; o < TH; o++) px(x, yt + o, layerCol(layerAt(o + (st === 8 ? 2 : 0), menu), x, yt + o, menu)); }
    for (let y = CY - 4 - RY; y <= CY - 4 + RY; y++) for (let x = CX - RX; x <= CX + RX; x++) {
      if (!inE(x, y, CX, CY - 4, RX, RY)) continue;
      const n = hash(x, y, 91);
      px(x, y, st === 8 ? (n < 0.25 ? K.eggW : n < 0.85 ? K.egg0 : K.egg1) : st === 10 && n > 0.9 ? K.nori0 : n < 0.3 ? K.sauce2 : K.sauce1);
    }
    steam(t, CX, CY - RY - 8);
  }
  const MENU = { soba: '肉玉そば', udon: '肉玉うどん', ika: 'イカ天入り', negi: 'ねぎかけ' };
  // v3.7：自分で焼く場面（okoyaki.js）が、部品を直接使って途中の様子を描くための口
  const _p = { begin: c => { ctx = c; Q = null; TH = 26; }, px: (x, y, c) => px(x, y, c), teppan, crepe, dome, domeH, cabbage, sprouts, noodles, eggDisk, hera, steam, shadow, inE, hash, layerCol, layerAt };
  root.OKONOMI = { W, H, STEPS, MENU, draw, K, CX, CY, RX, RY, _p };
})(typeof window !== 'undefined' ? window : globalThis);
