/* 小谷の夏休み — 場所の一枚絵と人物の立ち絵（画像を使わず、平らな色面でコードで描く） */
(function (root) {
  'use strict';
  const TOD = {
    morning: { sky: ['#9cc7e8', '#e9f1e6'], tint: 'rgba(120,160,220,0.10)', sun: '#fff3c8', light: 1.0 },
    day: { sky: ['#6fa9dc', '#cfe6f2'], tint: null, sun: '#fffbe6', light: 1.05 },
    evening: { sky: ['#f0a066', '#f7d6a0'], tint: 'rgba(255,130,60,0.16)', sun: '#ffd48a', light: 0.95 },
    night: { sky: ['#1d2748', '#3a4a72'], tint: 'rgba(20,30,70,0.42)', sun: '#f4f0d8', light: 0.7 },
  };
  const SEASON = {
    summer: { grass: '#7fb04e', grass2: '#5f9440', far: '#7d9bb0', far2: '#5f8a78', tree: '#4f8a46', tree2: '#3c7038', soil: '#a89060', field: '#86bb54' },
    winter: { grass: '#b4a57a', grass2: '#9c8c64', far: '#8c98a8', far2: '#7d8678', tree: '#5d7458', tree2: '#4a5e48', soil: '#9c8460', field: '#c2ad7c' },
    spring: { grass: '#9ccc68', grass2: '#7fb454', far: '#8eaccc', far2: '#78a084', tree: '#6faa5a', tree2: '#5a9450', soil: '#a88c5c', field: '#9fc7d6' },
  };
  function hash(a, b) { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function poly(c, pts, fill) { c.fillStyle = fill; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); }
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, Math.round(r * k))); g = Math.max(0, Math.min(255, Math.round(g * k))); b = Math.max(0, Math.min(255, Math.round(b * k)));
    return `rgb(${r},${g},${b})`;
  }

  function sign(c, text, x, y, px, col) {
    const k = c.getTransform ? Math.abs(c.getTransform().a) : 1;
    c.fillStyle = col || '#fff';
    if (px * k >= 10) { c.font = `bold ${px}px sans-serif`; c.textAlign = 'center'; c.fillText(text, x, y); return; }
    const n = text.length, cw = px * 0.92, x0 = x - n * cw / 2;
    for (let i = 0; i < n; i++) c.fillRect(x0 + i * cw + cw * 0.18, y - px * 0.72, cw * 0.64, px * 0.6);
  }

  // ───── 景色の土台 ─────
  function backdrop(c, w, h, o, horizon) {
    const T = TOD[o.tod], Sn = SEASON[o.season];
    const g = c.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, T.sky[0]); g.addColorStop(1, T.sky[1]);
    c.fillStyle = g; c.fillRect(0, 0, w, horizon + 2);
    // 太陽・月
    const sx = o.tod === 'morning' ? w * 0.18 : o.tod === 'evening' ? w * 0.82 : w * 0.7;
    const sy = o.tod === 'day' ? h * 0.12 : o.tod === 'night' ? h * 0.14 : horizon * 0.62;
    const dull = o.wx && o.wx !== 'sun';   // v3.2：くもり・雨・雪の日は太陽を出さず、空を灰色に寄せる
    if (dull) { c.fillStyle = o.wx === 'cloud' ? 'rgba(170,176,178,.45)' : 'rgba(120,128,136,.62)'; c.fillRect(0, 0, w, horizon + 2); }
    if (!dull || o.tod === 'night') c.fillStyle = T.sun; else c.fillStyle = 'rgba(0,0,0,0)';
    c.globalAlpha = o.tod === 'night' ? 0.95 : 0.9; c.beginPath(); c.arc(sx, sy, h * (o.tod === 'night' ? 0.035 : 0.05), 0, 7); c.fill(); c.globalAlpha = 1;
    if (o.tod === 'night') for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(255,255,240,.8)'; c.fillRect(hash(i, 1) * w, hash(i, 2) * horizon * 0.7, 1.4, 1.4); }
    // 雲
    if (o.tod !== 'night') {
      c.fillStyle = dull ? (o.wx === 'cloud' ? 'rgba(214,216,214,.9)' : 'rgba(150,156,162,.95)') : o.tod === 'evening' ? 'rgba(255,230,210,.75)' : 'rgba(255,255,255,.8)';
      for (let i = 0; i < (dull ? 6 : 3); i++) {
        const cx = ((dull ? 0.02 + i * 0.18 : 0.15 + i * 0.33) + hash(i, o.seed || 3) * 0.1) * w, cy = horizon * (0.25 + hash(i, 9) * 0.25), s = w * (0.07 + hash(i, 5) * 0.04);
        c.beginPath(); c.ellipse(cx, cy, s * 1.6, s * 0.45, 0, 0, 7); c.ellipse(cx - s * 0.5, cy - s * 0.25, s * 0.7, s * 0.45, 0, 0, 7); c.ellipse(cx + s * 0.4, cy - s * 0.3, s * 0.8, s * 0.5, 0, 0, 7); c.fill();
      }
    }
    // 遠くの山（2重）
    const ridge = (base, amp, col, seed) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, horizon + 2);
      for (let x = 0; x <= w; x += 6) c.lineTo(x, base - amp * (0.55 + 0.45 * Math.sin(x / w * 5.3 + seed) * Math.cos(x / w * 2.1 + seed * 2)));
      c.lineTo(w, horizon + 2); c.closePath(); c.fill();
    };
    ridge(horizon - h * 0.02, h * 0.16, shade(Sn.far, T.light), 1.3);
    ridge(horizon + 2, h * 0.11, shade(Sn.far2, T.light), 4.1);
    // 地面
    const gg = c.createLinearGradient(0, horizon, 0, h);
    gg.addColorStop(0, shade(Sn.grass, T.light * 0.95)); gg.addColorStop(1, shade(Sn.grass2, T.light));
    c.fillStyle = gg; c.fillRect(0, horizon, w, h - horizon);
  }
  function tree(c, x, y, s, col, col2) {
    c.fillStyle = '#6b4f36'; c.fillRect(x - s * 0.06, y - s * 0.5, s * 0.12, s * 0.5);
    c.fillStyle = col2; c.beginPath(); c.arc(x + s * 0.1, y - s * 0.75, s * 0.42, 0, 7); c.fill();
    c.fillStyle = col; c.beginPath(); c.arc(x - s * 0.08, y - s * 0.85, s * 0.38, 0, 7); c.arc(x + s * 0.2, y - s * 0.98, s * 0.3, 0, 7); c.fill();
  }
  function cedar(c, x, y, s, col) { poly(c, [x, y - s * 1.6, x - s * 0.32, y, x + s * 0.32, y], col); c.fillStyle = '#5a4030'; c.fillRect(x - s * 0.04, y, s * 0.08, s * 0.12); }
  function shadowEl(c, x, y, rx, ry) { c.fillStyle = 'rgba(30,40,20,.18)'; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }
  // 瓦屋根の家
  function house(c, x, y, w, h, o, opts) {
    opts = opts || {};
    const wall = opts.wall || '#e9e0cc', roof = opts.roof || '#4d5868', wood = '#7a5a3e';
    shadowEl(c, x + w / 2, y + 2, w * 0.62, h * 0.08);
    c.fillStyle = wall; c.fillRect(x, y - h, w, h);
    c.fillStyle = wood; for (let i = 0; i <= 4; i++) c.fillRect(x + i * w / 4 - 1.5, y - h, 3, h);
    c.fillRect(x, y - h * 0.52, w, 3);
    // 窓・戸
    const lit = o.tod === 'night' || o.tod === 'evening';
    c.fillStyle = lit ? '#ffd98a' : '#b9c6c8';
    c.fillRect(x + w * 0.08, y - h * 0.45, w * 0.32, h * 0.36);
    c.fillRect(x + w * 0.58, y - h * 0.45, w * 0.32, h * 0.36);
    c.strokeStyle = wood; c.lineWidth = 1.5;
    for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(x + w * 0.08 + i * w * 0.107, y - h * 0.45); c.lineTo(x + w * 0.08 + i * w * 0.107, y - h * 0.09); c.stroke(); }
    // 屋根（反りのある切妻）
    const rh = h * 0.75, ov = w * 0.1;
    c.fillStyle = roof; c.beginPath();
    c.moveTo(x - ov, y - h); c.quadraticCurveTo(x + w * 0.25, y - h - rh * 0.55, x + w * 0.5, y - h - rh);
    c.quadraticCurveTo(x + w * 0.75, y - h - rh * 0.55, x + w + ov, y - h); c.closePath(); c.fill();
    c.fillStyle = shade(roof.length === 7 ? roof : '#4d5868', 1.25); c.fillRect(x - ov, y - h - 3, w + ov * 2, 4);
    if (opts.engawa) { c.fillStyle = '#9a7650'; c.fillRect(x - w * 0.04, y - h * 0.08, w * 1.08, h * 0.08); }
  }
  function people(c, x, y, s, col) { // 背景の小さな人
    c.fillStyle = col; c.fillRect(x - s * 0.15, y - s * 0.75, s * 0.3, s * 0.45);
    c.fillStyle = '#f0c9a0'; c.beginPath(); c.arc(x, y - s * 0.88, s * 0.14, 0, 7); c.fill();
    c.fillStyle = '#3a4050'; c.fillRect(x - s * 0.13, y - s * 0.3, s * 0.1, s * 0.3); c.fillRect(x + s * 0.03, y - s * 0.3, s * 0.1, s * 0.3);
  }
  function fieldRows(c, w, h, top, o, grass, terrace) {
    const Sn = SEASON[o.season], T = TOD[o.tod];
    const g = grass === undefined ? 20 : grass;
    const col = o.season === 'winter' ? Sn.field : g >= 85 ? '#9a9450' : g >= 60 ? '#6c9a44' : g >= 30 ? '#76ad4c' : Sn.field;
    if (terrace) {
      const bands = 4;
      for (let i = 0; i < bands; i++) {
        const y0 = top + (h - top) * i / bands, y1 = top + (h - top) * (i + 1) / bands;
        c.fillStyle = shade(col.startsWith('#') ? col : '#76ad4c', T.light * (0.92 + i * 0.03)); c.fillRect(0, y0, w, y1 - y0);
        c.fillStyle = shade('#8a8270', T.light); c.fillRect(0, y1 - 6, w, 6);
        for (let k = 0; k < 14; k++) { c.fillStyle = shade('#a39b86', T.light); c.fillRect(hash(i, k) * w, y1 - 6, 10, 3); }
      }
    } else {
      c.fillStyle = shade(col.startsWith('#') ? col : '#76ad4c', T.light); c.fillRect(0, top, w, h - top);
      c.fillStyle = shade('#a38a5c', T.light); c.fillRect(0, top, w, 5);
    }
    if (o.season === 'spring' && g < 30) { c.fillStyle = 'rgba(160,210,230,.55)'; c.fillRect(0, top + 6, w, h - top - 6); }
    // 草のかたまり：伸びているほど高く、多く
    const n = Math.round(18 + g * 0.9);
    for (let i = 0; i < n; i++) {
      const fx = hash(i, 11) * w, fy = top + 10 + Math.pow(hash(i, 12), 0.8) * (h - top - 14);
      const depth = (fy - top) / (h - top);
      const L = (4 + g * 0.42) * (0.5 + depth * 0.8);
      const tip = g >= 85 ? '#c7b86e' : g >= 60 ? '#9cc35a' : '#b6d870';
      c.strokeStyle = shade(tip.length === 7 ? tip : '#b6d870', T.light); c.lineWidth = 1 + depth * 1.4; c.lineCap = 'round';
      for (let j = -1; j <= 1; j++) { c.beginPath(); c.moveTo(fx + j * 2, fy); c.quadraticCurveTo(fx + j * L * 0.15, fy - L * 0.6, fx + j * L * 0.35, fy - L); c.stroke(); }
      if (g >= 60 && i % 5 === 0) { c.fillStyle = '#e8d9a0'; c.beginPath(); c.arc(fx + L * 0.3, fy - L, 1.6 + depth, 0, 7); c.fill(); }
    }
    if (g < 30 && o.season !== 'spring') { c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 2; for (let y = top + 12; y < h; y += 14) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 6); c.stroke(); } }
  }

  // ───── 場所ごとの絵 ─────
  const DRAW = {
    home(c, w, h, o) {
      const gy = h * 0.82, Sn = SEASON[o.season];
      tree(c, w * 0.1, gy - 4, h * 0.42, Sn.tree, Sn.tree2);
      if (o.season !== 'spring') { c.fillStyle = o.season === 'winter' ? '#e07b2c' : '#5f9440'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(w * 0.06 + hash(i, 4) * w * 0.12, gy - h * 0.38 + hash(i, 6) * h * 0.14, 3, 0, 7); c.fill(); } }
      house(c, w * 0.18, gy, w * 0.48, h * 0.3, o, { engawa: true });
      // 軽トラ
      const tx = w * 0.64, ty = gy + h * 0.04;
      shadowEl(c, tx + 22, ty + 2, 28, 4);
      c.fillStyle = '#f4f4f0'; c.fillRect(tx, ty - 16, 18, 14); c.fillRect(tx + 18, ty - 10, 26, 8);
      c.fillStyle = '#9cc4d8'; c.fillRect(tx + 3, ty - 14, 12, 6);
      c.fillStyle = '#2a2a2a'; c.beginPath(); c.arc(tx + 8, ty - 1, 4, 0, 7); c.arc(tx + 36, ty - 1, 4, 0, 7); c.fill();
    },
    hall(c, w, h, o) {
      const gy = h * 0.82;
      shadowEl(c, w * 0.38, gy + 2, w * 0.36, 7);
      c.fillStyle = '#efe9da'; c.fillRect(w * 0.06, gy - h * 0.22, w * 0.62, h * 0.22);
      poly(c, [w * 0.02, gy - h * 0.22, w * 0.37, gy - h * 0.38, w * 0.72, gy - h * 0.22], '#8a4a3a');
      c.fillStyle = o.tod === 'night' ? '#ffd98a' : '#a9bcc2'; for (let i = 0; i < 4; i++) c.fillRect(w * (0.1 + i * 0.14), gy - h * 0.16, w * 0.09, h * 0.09);
      c.fillStyle = '#6b4f36'; c.fillRect(w * 0.3, gy - h * 0.29, w * 0.14, h * 0.05);
      sign(c, '小谷集会所', w * 0.37, gy - h * 0.255, Math.round(h * 0.035));
      // 掲示板
      c.fillStyle = '#6b4f36'; c.fillRect(w * 0.74, gy - h * 0.16, 3, h * 0.16); c.fillRect(w * 0.86, gy - h * 0.16, 3, h * 0.16);
      c.fillStyle = '#d8cba8'; c.fillRect(w * 0.72, gy - h * 0.2, w * 0.17, h * 0.08);
      c.fillStyle = '#fff'; c.fillRect(w * 0.735, gy - h * 0.19, w * 0.05, h * 0.05); c.fillStyle = '#f3e3b0'; c.fillRect(w * 0.8, gy - h * 0.19, w * 0.07, h * 0.04);
    },
    shop(c, w, h, o) {
      const gy = h * 0.82;
      shadowEl(c, w * 0.34, gy + 2, w * 0.3, 7);
      c.fillStyle = '#e8dcc0'; c.fillRect(w * 0.08, gy - h * 0.26, w * 0.5, h * 0.26);
      poly(c, [w * 0.04, gy - h * 0.26, w * 0.33, gy - h * 0.4, w * 0.62, gy - h * 0.26], '#55606e');
      for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fdfaf2' : '#3f7fae'; c.fillRect(w * 0.06 + i * w * 0.068, gy - h * 0.2, w * 0.068, h * 0.05); }
      c.fillStyle = o.tod === 'night' ? '#ffd98a' : '#d9e6e8'; c.fillRect(w * 0.12, gy - h * 0.14, w * 0.42, h * 0.12);
      c.fillStyle = '#7a5a3e'; c.fillRect(w * 0.18, gy - h * 0.305, w * 0.3, h * 0.045);
      sign(c, 'お好み焼', w * 0.33, gy - h * 0.272, Math.round(h * 0.034));
      c.fillStyle = '#c8402e'; c.fillRect(w * 0.6, gy - h * 0.2, w * 0.07, h * 0.2); c.fillStyle = '#f6e8d0'; c.fillRect(w * 0.61, gy - h * 0.18, w * 0.05, h * 0.07);
    },
    houses(c, w, h, o) {
      const gy = h * 0.8, Sn = SEASON[o.season];
      tree(c, w * 0.62, gy - 10, h * 0.3, Sn.tree, Sn.tree2);
      house(c, w * 0.04, gy - 10, w * 0.32, h * 0.2, o, { roof: '#5a5f6e' });
      house(c, w * 0.34, gy + 4, w * 0.34, h * 0.22, o, { roof: '#6a4c3c', wall: '#ece4d2' });
      c.fillStyle = Sn.tree2; for (let i = 0; i < 10; i++) { c.beginPath(); c.arc(w * 0.02 + i * w * 0.07, gy + h * 0.1, h * 0.04, 0, 7); c.fill(); }
    },
    barn(c, w, h, o) {
      const gy = h * 0.82;
      shadowEl(c, w * 0.33, gy + 2, w * 0.33, 8);
      c.fillStyle = '#a4aab0'; c.fillRect(w * 0.04, gy - h * 0.3, w * 0.58, h * 0.3);
      c.fillStyle = '#8d949a'; for (let x = w * 0.04; x < w * 0.62; x += 7) c.fillRect(x, gy - h * 0.3, 2, h * 0.3);
      c.fillStyle = '#7c848a'; c.beginPath(); c.moveTo(w * 0.01, gy - h * 0.3); c.quadraticCurveTo(w * 0.33, gy - h * 0.48, w * 0.65, gy - h * 0.3); c.closePath(); c.fill();
      c.fillStyle = '#4a5054'; c.fillRect(w * 0.2, gy - h * 0.22, w * 0.26, h * 0.22);
      sign(c, '小谷営農組合', w * 0.33, gy - h * 0.25, Math.round(h * 0.032));
      // トラクター
      const tx = w * 0.66, ty = gy + h * 0.04;
      shadowEl(c, tx + 26, ty + 2, 30, 5);
      c.fillStyle = '#e07b2c'; c.fillRect(tx, ty - 22, 36, 14); c.fillRect(tx + 22, ty - 36, 14, 16);
      c.fillStyle = '#9cc4d8'; c.fillRect(tx + 24, ty - 34, 10, 8);
      c.fillStyle = '#222'; c.beginPath(); c.arc(tx + 30, ty - 6, 11, 0, 7); c.fill(); c.beginPath(); c.arc(tx + 6, ty - 4, 6, 0, 7); c.fill();
      c.fillStyle = '#e8c040'; c.beginPath(); c.arc(tx + 30, ty - 6, 4, 0, 7); c.fill();
    },
    house1(c, w, h, o) { // 先輩の家
      const gy = h * 0.82, Sn = SEASON[o.season];
      house(c, w * 0.12, gy, w * 0.5, h * 0.3, o, { roof: '#4a4e58' });
      tree(c, w * 0.72, gy, h * 0.36, Sn.tree, Sn.tree2);
      c.fillStyle = '#6b4f36'; c.fillRect(w * 0.02, gy - h * 0.08, w * 0.08, h * 0.08);
    },
    house2(c, w, h, o) { // 移住者の家
      const gy = h * 0.82, Sn = SEASON[o.season];
      tree(c, w * 0.06, gy, h * 0.32, Sn.tree, Sn.tree2);
      house(c, w * 0.16, gy, w * 0.46, h * 0.28, o, { roof: '#3f6e96', wall: '#f2ece0' });
      // 自転車
      const bx = w * 0.66, by = gy;
      c.strokeStyle = '#2b3a4a'; c.lineWidth = 2;
      c.beginPath(); c.arc(bx, by - 8, 8, 0, 7); c.stroke(); c.beginPath(); c.arc(bx + 26, by - 8, 8, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(bx, by - 8); c.lineTo(bx + 12, by - 22); c.lineTo(bx + 26, by - 8); c.moveTo(bx + 12, by - 22); c.lineTo(bx + 22, by - 24); c.stroke();
      c.fillStyle = '#d24a3a'; c.fillRect(bx + 8, by - 26, 8, 3);
    },
    shrine(c, w, h, o) {
      const gy = h * 0.84, Sn = SEASON[o.season];
      for (let i = 0; i < 7; i++) cedar(c, w * (0.02 + i * 0.1), gy - h * 0.12 + (i % 2) * 6, h * (0.34 + hash(i, 2) * 0.1), shade(i % 2 ? '#3f6a4a' : '#355c40', TOD[o.tod].light));
      // 石段
      for (let i = 0; i < 5; i++) { c.fillStyle = shade('#b8b2a4', TOD[o.tod].light * (0.9 + i * 0.03)); c.fillRect(w * 0.22 - i * 6, gy - h * 0.16 + i * h * 0.035, w * 0.24 + i * 12, h * 0.035); }
      // 鳥居（石づくり）
      const tx = w * 0.18, tw = w * 0.36, th = h * 0.4;
      c.fillStyle = '#a8a294';
      c.fillRect(tx + tw * 0.12, gy - th, tw * 0.07, th); c.fillRect(tx + tw * 0.81, gy - th, tw * 0.07, th);
      c.fillRect(tx + tw * 0.04, gy - th * 0.8, tw * 0.92, th * 0.06);
      c.fillStyle = '#2a2a2a'; c.beginPath(); c.moveTo(tx - tw * 0.04, gy - th - 6); c.quadraticCurveTo(tx + tw / 2, gy - th + 4, tx + tw * 1.04, gy - th - 6); c.lineTo(tx + tw * 1.02, gy - th + 4); c.quadraticCurveTo(tx + tw / 2, gy - th + 12, tx - tw * 0.02, gy - th + 4); c.closePath(); c.fill();
      c.fillStyle = Sn.tree2;
    },
    water(c, w, h, o, opt) {
      const T = TOD[o.tod], Sn = SEASON[o.season], top = h * 0.66;
      c.fillStyle = shade(o.tod === 'evening' ? '#d9a27a' : '#6f9fbe', T.light); c.fillRect(0, top, w, h * 0.24);
      c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.5;
      for (let i = 0; i < 12; i++) { const x = hash(i, 3) * w, y = top + 6 + hash(i, 4) * h * 0.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 18, y); c.stroke(); }
      for (let i = 0; i < 5; i++) { c.fillStyle = shade('#8e8a80', T.light); c.beginPath(); c.ellipse(w * (0.05 + i * 0.12), top + h * 0.22, 14, 8, 0, 0, 7); c.fill(); }
      for (let i = 0; i < 12; i++) { c.strokeStyle = shade(Sn.tree, T.light); c.lineWidth = 2; const x = w * 0.6 + hash(i, 7) * w * 0.4; c.beginPath(); c.moveTo(x, top + 4); c.lineTo(x + 3, top - 22 - hash(i, 8) * 14); c.stroke(); }
      if (opt === 'stream') for (let i = 0; i < 4; i++) cedar(c, w * (0.06 + i * 0.12), top - 2, h * 0.3, shade('#3f6a4a', T.light));
    },
    pass(c, w, h, o) {
      const T = TOD[o.tod], Sn = SEASON[o.season];
      // 眼下の谷の田んぼ
      for (let i = 0; i < 9; i++) { c.fillStyle = shade(i % 2 ? Sn.field : Sn.grass, T.light * 0.95); c.fillRect(w * (0.3 + (i % 3) * 0.18), h * (0.6 + Math.floor(i / 3) * 0.05), w * 0.16, h * 0.04); }
      c.fillStyle = shade('#c2b08a', T.light); c.beginPath(); c.moveTo(w * 0.05, h); c.quadraticCurveTo(w * 0.3, h * 0.8, w * 0.18, h * 0.7); c.lineTo(w * 0.24, h * 0.7); c.quadraticCurveTo(w * 0.42, h * 0.82, w * 0.3, h); c.closePath(); c.fill();
      c.fillStyle = '#e8e8e0'; for (let i = 0; i < 6; i++) c.fillRect(w * (0.32 + i * 0.03), h * (0.84 + i * 0.02), 3, 12);
      for (let i = 0; i < 3; i++) cedar(c, w * (0.8 + i * 0.07), h * 0.76, h * 0.32, shade('#3f6a4a', T.light));
    },
    hc(c, w, h, o) {   // ホームセンターの売り場
      c.fillStyle = '#e9e4d6'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#d6d0c0'; for (let x = 0; x < w; x += w / 8) c.fillRect(x, 0, 2, h * 0.72);
      c.fillStyle = '#e07b2c'; c.fillRect(0, 0, w, h * 0.12);
      sign(c, '園芸・農業用品', w * 0.3, h * 0.09, Math.round(h * 0.07), '#fff');
      // 棚
      for (let r = 0; r < 3; r++) {
        const y = h * (0.22 + r * 0.17);
        c.fillStyle = '#9a7650'; c.fillRect(w * 0.02, y + h * 0.12, w * 0.62, h * 0.025);
        for (let k = 0; k < 9; k++) {
          const col = ['#c8402e', '#3f6e96', '#f0c060', '#5a9a44', '#e07b2c', '#8e8f8a'][(k + r * 2) % 6];
          const bw = w * 0.055, bh = h * (0.07 + hash(k, r) * 0.04);
          c.fillStyle = col; c.fillRect(w * 0.04 + k * w * 0.067, y + h * 0.12 - bh, bw, bh);
          c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(w * 0.04 + k * w * 0.067, y + h * 0.12 - bh, bw, bh * 0.25);
        }
      }
      // 展示の刈払機（斜めに立てかけ）
      c.strokeStyle = '#6b6e73'; c.lineWidth = Math.max(2, w * 0.006);
      for (let i = 0; i < 3; i++) { const x = w * (0.7 + i * 0.08); c.beginPath(); c.moveTo(x, h * 0.2); c.lineTo(x + w * 0.04, h * 0.86); c.stroke(); c.fillStyle = '#e07b2c'; c.fillRect(x - w * 0.015, h * 0.26, w * 0.04, h * 0.06); c.fillStyle = '#b4b2aa'; c.beginPath(); c.ellipse(x + w * 0.04, h * 0.87, w * 0.03, h * 0.015, 0, 0, 7); c.fill(); }
      c.fillStyle = '#b8b2a2'; c.fillRect(0, h * 0.88, w, h * 0.12);
    },
    town(c, w, h, o) {
      const gy = h * 0.84, lit = o.tod === 'night' || o.tod === 'evening';
      shadowEl(c, w * 0.3, gy + 2, w * 0.28, 7);
      c.fillStyle = '#d6d2c8'; c.fillRect(w * 0.06, gy - h * 0.42, w * 0.44, h * 0.42);
      c.fillStyle = lit ? '#ffd98a' : '#9fb6c4'; for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) c.fillRect(w * (0.09 + k * 0.08), gy - h * (0.38 - r * 0.09), w * 0.05, h * 0.05);
      c.fillStyle = '#4a5a6a'; c.fillRect(w * 0.06, gy - h * 0.45, w * 0.44, h * 0.03);
      sign(c, '市役所 支所', w * 0.28, gy - h * 0.455, Math.round(h * 0.03));
      c.fillStyle = '#ece6da'; c.fillRect(w * 0.55, gy - h * 0.24, w * 0.4, h * 0.24);
      c.fillStyle = '#e07b2c'; c.fillRect(w * 0.55, gy - h * 0.27, w * 0.4, h * 0.05);
      sign(c, 'ホームセンター', w * 0.75, gy - h * 0.235, Math.round(h * 0.03));
      c.fillStyle = shade('#7d8a90', 1); c.fillRect(0, gy, w, h * 0.06);
    },
  };
  const KIND = { home: 'home', hall: 'hall', shop: 'shop', houses0: 'houses', houses1: 'houses', houses2: 'houses', barn: 'barn', senpai: 'house1', youngh: 'house2', shrine: 'shrine', pond: 'water', stream: 'water', pass: 'pass', town: 'town', hc: 'hc' };

  // 一枚絵を描く。o = { loc, season, tod, grass, terrace }
  // ───── 写真・生成画像から作った場所の絵（v3.6） ─────
  // 場所と季節・時刻・草の伸びで絵を選ぶ。なければ null（これまでの描き方に戻る）
  function photoKey(o) {
    const loc = o.loc, sea = o.season, eve = o.tod === 'evening' || o.tod === 'night';
    if (typeof loc === 'number') { const g = o.grass || 0, lv = g < 30 ? 0 : g < 55 ? 1 : g < 80 ? 2 : 3; const fld = root.AZ && root.AZ.def && (root.AZ.def(loc) || {}).field; return { k: sea === 'winter' && lv < 2 ? 'f0_w' : (fld ? 'h' : 'f') + lv, flip: loc % 2 === 1, own: sea === 'winter' && lv < 2 }; }
    if (loc === 'shrine' && sea === 'winter' && eve) return { k: 'shrine_n', own: true };
    if (loc === 'stream' && sea === 'winter') return { k: eve ? 'stream_we' : 'stream_w', own: true };
    if (loc === 'home' && sea === 'winter' && o.tod === 'morning') return { k: 'home_w', own: true };
    const map = { home: 'home', hall: 'hall', shop: 'shop', pond: 'pond', houses0: 'houses0', houses1: 'houses1', houses2: 'houses2', barn: 'barn', senpai: 'senpai', youngh: 'youngh', pass: 'pass', town: 'town', hc: 'town', shrine: 'shrine', stream: 'stream' };
    return map[loc] ? { k: map[loc] } : null;
  }
  // 季節の色：冬は緑を枯れ色に寄せて少し青く暗く、春は若い緑に
  function seasonGrade(d, sea) {
    if (sea === 'summer') return;
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i], g = d[i + 1], b = d[i + 2]; const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      const green = g >= r && g > b && mx - mn > 18;
      if (sea === 'winter') {
        if (green) { const l = (r + g + b) / 3, t = Math.min(1, (g - Math.max(r, b)) / 40 + 0.4); r = r + (l * 1.12 - r) * t; g = g + (l * 1.0 - g) * t; b = b + (l * 0.72 - b) * t; }
        r *= 0.94; g *= 0.96; b = b * 0.98 + 6;
      } else if (green) { r = r * 0.92 + 8; g = Math.min(255, g * 1.08 + 6); b *= 0.9; }
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
  }
  function drawPhoto(c, w, h, o) {
    if (!root.SCENEIMG) return false;
    const pk = photoKey(o); if (!pk) return false;
    const im = root.SCENEIMG.get(pk.k); if (!im) return false;
    const cv = c.canvas, tw = cv.width, th = cv.height, IW = im.naturalWidth, IH = im.naturalHeight;
    let s = Math.max(tw / IW, th / IH); if (s > 0.75 && s <= 1) s = 1;       // ほぼ同じ大きさなら縮めずに真ん中を切り出す
    const sw = Math.min(IW, tw / s), sh = Math.min(IH, th / s), sx = (IW - sw) / 2, sy = (IH - sh) * (typeof o.loc === 'number' ? 0.7 : 0.45);
    const g = cv.getContext('2d'); g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = s < 0.75; g.imageSmoothingQuality = 'high';   // 大きく縮めるとき（電話の写真・結末の絵）は、間引かずになめらかに縮める
    if (pk.flip) { g.translate(tw, 0); g.scale(-1, 1); }
    g.drawImage(im, sx, sy, sw, sh, 0, 0, tw, th); g.restore();
    if (!pk.own && o.season !== 'summer') { const id = g.getImageData(0, 0, tw, th); seasonGrade(id.data, o.season); g.putImageData(id, 0, 0); }
    return true;
  }
  function drawScene(c, w, h, o) {
    if (drawPhoto(c, w, h, o)) { overlay(c, w, h, o, h * 0.55); return 'raw'; }
    const field = typeof o.loc === 'number';
    const horizon = h * (field ? 0.42 : 0.55);
    backdrop(c, w, h, o, horizon);
    if (field) fieldRows(c, w, h, h * 0.46, o, o.grass, o.terrace);
    else {
      const k = KIND[o.loc];
      if (k === 'water') DRAW.water(c, w, h, o, o.loc);
      else if (DRAW[k]) DRAW[k](c, w, h, o);
    }
    overlay(c, w, h, o, horizon);
  }
  function overlay(c, w, h, o, horizon) {
    if (TOD[o.tod] && TOD[o.tod].tint) { c.fillStyle = TOD[o.tod].tint; c.fillRect(0, 0, w, h); }
    // v3.2：雨と雪
    if (o.wx === 'rain') {
      c.fillStyle = 'rgba(60,70,84,.22)'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(214,226,240,.7)'; c.lineWidth = 1;
      for (let i = 0; i < 90; i++) { const x = hash(i, 41) * (w + 20) - 10, y = hash(i, 43) * h, l = h * (0.04 + hash(i, 47) * 0.03); c.beginPath(); c.moveTo(x, y); c.lineTo(x - l * 0.25, y + l); c.stroke(); }
    } else if (o.wx === 'snow') {
      c.fillStyle = 'rgba(240,244,248,.28)'; c.fillRect(0, horizon, w, h - horizon);
      c.fillStyle = 'rgba(255,255,255,.9)';
      for (let i = 0; i < 70; i++) { const x = hash(i, 51) * w, y = hash(i, 53) * h, r = 1 + hash(i, 57) * 1.5; c.fillRect(x, y, r, r); }
    }
  }

  // ───── 立ち絵 ─────
  const CAST = {
    clerk: { name: 'ホームセンターの店員', skin: '#f0caa8', hair: '#3a2e28', hairStyle: 'short', shirt: '#f3eee0', apron: '#e07b2c', age: 'young' },
    me: { name: '自分', skin: '#ecc39c', hair: '#2a2420', hairStyle: 'short', shirt: '#3f6e96', towel: true, age: 'mid' },
    father: { name: '父', skin: '#e2b48c', hair: '#b8b4ac', hairStyle: 'short', shirt: '#8d9694', cap: '#55604f', age: 'old' },
    coop: { name: '組合長', skin: '#d9a77e', hair: '#6a6a66', hairStyle: 'short', shirt: '#5f8a4a', cap: '#2f5f38', age: 'old', mustache: true },
    share: { name: '共同利用の会の人', skin: '#ecc4a0', hair: '#3a2e28', hairStyle: 'bob', shirt: '#f4f1e8', over: '#4c74a6', age: 'mid' },
    senpai: { name: '先輩', skin: '#cf9a6e', hair: '#3a3530', hairStyle: 'short', shirt: '#c9c1a8', towel: true, age: 'mid' },
    young: { name: '移住してきた若手', skin: '#f2cfa8', hair: '#2a2420', hairStyle: 'short', shirt: '#e08a3c', band: '#c0392b', age: 'young' },
    shopkeeper: { name: 'お好み焼き屋のおばちゃん', skin: '#ecc8a4', hair: '#6b5a52', hairStyle: 'bun', shirt: '#b8a0c8', apron: '#7a5a9a', age: 'old', female: true },
    priest: { name: '神社の宮司さん', skin: '#e2b896', hair: '#9a968e', hairStyle: 'short', shirt: '#f6f4ee', collar: '#3f7f7a', age: 'old' },
    angler: { name: '沢の釣り人', skin: '#d6a47a', hair: '#3a3530', hairStyle: 'short', shirt: '#8a8a64', hat: '#b8a878', age: 'mid' },
    oldman: { skin: '#e0b088', hair: '#c4c0b8', hairStyle: 'bald', shirt: '#8a6a4a', glasses: true, age: 'old' },
    oldwoman: { skin: '#eec8a6', hair: '#d0ccc4', hairStyle: 'perm', shirt: '#c97a7a', age: 'old', female: true },
    midman: { skin: '#e6bb94', hair: '#2e2a28', hairStyle: 'short', shirt: '#5a7a9a', age: 'mid' },
    midwoman: { skin: '#f0caa8', hair: '#4a3428', hairStyle: 'pony', shirt: '#d8b46a', age: 'mid', female: true },
  };
  const SHIRTS = ['#8a6a4a', '#5a7a9a', '#c97a7a', '#7a9a6a', '#9a7ab0', '#c8a050'];
  function drawPortrait(c, w, h, id, expr, tintShirt) {
    const P = Object.assign({}, CAST[id] || CAST.midman);
    if (tintShirt) P.shirt = tintShirt;
    const cx = w * 0.5, hr = w * 0.22, hy = h * 0.4;
    c.clearRect(0, 0, w, h);
    // 体
    c.fillStyle = P.shirt; c.beginPath(); c.moveTo(cx - w * 0.42, h); c.quadraticCurveTo(cx - w * 0.4, h * 0.66, cx, h * 0.64); c.quadraticCurveTo(cx + w * 0.4, h * 0.66, cx + w * 0.42, h); c.closePath(); c.fill();
    if (P.over) { c.fillStyle = P.over; c.fillRect(cx - w * 0.22, h * 0.74, w * 0.44, h * 0.26); c.fillRect(cx - w * 0.2, h * 0.66, w * 0.06, h * 0.1); c.fillRect(cx + w * 0.14, h * 0.66, w * 0.06, h * 0.1); }
    if (P.apron) { c.fillStyle = P.apron; c.fillRect(cx - w * 0.2, h * 0.72, w * 0.4, h * 0.28); }
    if (P.collar) { c.fillStyle = P.collar; poly(c, [cx - w * 0.12, h * 0.64, cx, h * 0.8, cx + w * 0.12, h * 0.64, cx + w * 0.06, h * 0.64, cx, h * 0.72, cx - w * 0.06, h * 0.64], P.collar); }
    // 首
    c.fillStyle = shade(P.skin, 0.9); c.fillRect(cx - w * 0.07, hy + hr * 0.7, w * 0.14, h * 0.14);
    // 髪（後ろ）
    if (P.hairStyle === 'bob') { c.fillStyle = P.hair; rr(c, cx - hr * 1.2, hy - hr * 0.95, hr * 2.4, hr * 1.55, hr * 0.6); c.fill(); }
    if (P.hairStyle === 'perm') { c.fillStyle = P.hair; c.beginPath(); c.ellipse(cx, hy - hr * 0.35, hr * 1.25, hr * 0.9, 0, 0, 7); c.fill(); }
    if (P.hairStyle === 'pony') { c.fillStyle = P.hair; c.beginPath(); c.ellipse(cx + hr * 1.05, hy + hr * 0.4, hr * 0.28, hr * 0.7, -0.3, 0, 7); c.fill(); }
    // 顔
    c.fillStyle = P.skin; c.beginPath(); c.ellipse(cx, hy, hr, hr * 1.1, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(cx - hr, hy + hr * 0.1, hr * 0.16, hr * 0.24, 0, 0, 7); c.ellipse(cx + hr, hy + hr * 0.1, hr * 0.16, hr * 0.24, 0, 0, 7); c.fill();
    // 髪（前）
    c.fillStyle = P.hair;
    if (P.hairStyle === 'short') { c.beginPath(); c.ellipse(cx, hy - hr * 0.62, hr * 1.02, hr * 0.56, 0, Math.PI, 0); c.fill(); c.fillRect(cx - hr * 1.0, hy - hr * 0.66, hr * 0.22, hr * 0.62); c.fillRect(cx + hr * 0.78, hy - hr * 0.66, hr * 0.22, hr * 0.62); }
    if (P.hairStyle === 'bald') { c.fillRect(cx - hr * 1.02, hy - hr * 0.3, hr * 0.2, hr * 0.5); c.fillRect(cx + hr * 0.82, hy - hr * 0.3, hr * 0.2, hr * 0.5); }
    if (P.hairStyle === 'bob' || P.hairStyle === 'pony') { c.beginPath(); c.ellipse(cx, hy - hr * 0.55, hr * 1.06, hr * 0.62, 0, Math.PI, 0); c.fill(); c.beginPath(); c.moveTo(cx - hr * 1.05, hy - hr * 0.55); c.quadraticCurveTo(cx - hr * 0.2, hy - hr * 0.05, cx + hr * 0.3, hy - hr * 0.62); c.fill(); }
    if (P.hairStyle === 'perm' || P.hairStyle === 'bun') { for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(cx - hr * 0.9 + i * hr * 0.3, hy - hr * 0.82 + Math.abs(i - 3) * hr * 0.08, hr * 0.26, 0, 7); c.fill(); } }
    if (P.hairStyle === 'bun') { c.beginPath(); c.arc(cx, hy - hr * 1.2, hr * 0.32, 0, 7); c.fill(); }
    // かぶりもの
    if (P.cap) { c.fillStyle = P.cap; c.beginPath(); c.ellipse(cx, hy - hr * 0.7, hr * 1.04, hr * 0.5, 0, Math.PI, 0); c.fill(); c.fillRect(cx - hr * 1.06, hy - hr * 0.74, hr * 1.5, hr * 0.14); c.beginPath(); c.ellipse(cx + hr * 0.7, hy - hr * 0.66, hr * 0.6, hr * 0.13, 0.05, 0, 7); c.fill(); }
    if (P.towel) { c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(cx, hy - hr * 0.68, hr * 1.06, hr * 0.48, 0, Math.PI, 0); c.fill(); c.fillRect(cx - hr * 1.06, hy - hr * 0.72, hr * 2.12, hr * 0.18); c.fillStyle = '#4c74a6'; c.fillRect(cx - hr * 1.06, hy - hr * 0.62, hr * 2.12, hr * 0.05); }
    if (P.band) { c.fillStyle = P.band; c.fillRect(cx - hr * 1.04, hy - hr * 0.6, hr * 2.08, hr * 0.2); c.beginPath(); c.moveTo(cx + hr * 1.0, hy - hr * 0.52); c.lineTo(cx + hr * 1.4, hy - hr * 0.3); c.lineTo(cx + hr * 1.3, hy - hr * 0.6); c.fill(); }
    if (P.hat) { c.fillStyle = P.hat; c.beginPath(); c.ellipse(cx, hy - hr * 0.62, hr * 1.4, hr * 0.22, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(cx, hy - hr * 0.8, hr * 0.92, hr * 0.5, 0, Math.PI, 0); c.fill(); }
    // 表情
    const ink = '#2b2622';
    const eyeY = hy + hr * 0.08, ex = hr * 0.4;
    c.fillStyle = ink;
    if (expr === 'smile') { c.strokeStyle = ink; c.lineWidth = Math.max(2, hr * 0.09); c.lineCap = 'round'; [cx - ex, cx + ex].forEach(x => { c.beginPath(); c.arc(x, eyeY + hr * 0.05, hr * 0.13, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }); }
    else [cx - ex, cx + ex].forEach(x => { c.beginPath(); c.ellipse(x, eyeY, hr * 0.08, hr * 0.12, 0, 0, 7); c.fill(); });
    c.strokeStyle = shade(P.hair === '#e8e4dc' || P.hair === '#d0ccc4' ? '#8a8680' : P.hair, 0.9); c.lineWidth = Math.max(2, hr * 0.08); c.lineCap = 'round';
    [-1, 1].forEach(s => { c.beginPath(); const bx = cx + s * ex, by = eyeY - hr * 0.3; if (expr === 'worry') { c.moveTo(bx - s * hr * 0.2, by - hr * 0.02); c.lineTo(bx + s * hr * 0.14, by + hr * 0.08); } else { c.moveTo(bx - hr * 0.18, by + hr * 0.03); c.lineTo(bx + hr * 0.18, by); } c.stroke(); });
    if (P.glasses) { c.strokeStyle = '#3a3a3a'; c.lineWidth = Math.max(1.5, hr * 0.05); [cx - ex, cx + ex].forEach(x => { c.beginPath(); c.arc(x, eyeY, hr * 0.24, 0, 7); c.stroke(); }); c.beginPath(); c.moveTo(cx - ex + hr * 0.24, eyeY); c.lineTo(cx + ex - hr * 0.24, eyeY); c.stroke(); }
    if (P.age === 'old') { c.strokeStyle = shade(P.skin, 0.8); c.lineWidth = 1.5; [cx - ex, cx + ex].forEach(x => { c.beginPath(); c.moveTo(x - hr * 0.32 * Math.sign(x - cx), eyeY + hr * 0.1); c.lineTo(x - hr * 0.42 * Math.sign(x - cx), eyeY + hr * 0.18); c.stroke(); }); }
    c.fillStyle = 'rgba(230,120,110,.28)'; c.beginPath(); c.ellipse(cx - hr * 0.6, hy + hr * 0.38, hr * 0.2, hr * 0.1, 0, 0, 7); c.ellipse(cx + hr * 0.6, hy + hr * 0.38, hr * 0.2, hr * 0.1, 0, 0, 7); c.fill();
    if (P.mustache) { c.fillStyle = P.hair; c.beginPath(); c.ellipse(cx, hy + hr * 0.5, hr * 0.32, hr * 0.09, 0, 0, 7); c.fill(); }
    c.strokeStyle = '#8a3a30'; c.lineWidth = Math.max(2, hr * 0.08); c.lineCap = 'round';
    c.beginPath();
    if (expr === 'smile') c.arc(cx, hy + hr * 0.5, hr * 0.26, Math.PI * 0.15, Math.PI * 0.85);
    else if (expr === 'worry') c.arc(cx, hy + hr * 0.82, hr * 0.22, Math.PI * 1.2, Math.PI * 1.8);
    else { c.moveTo(cx - hr * 0.16, hy + hr * 0.66); c.lineTo(cx + hr * 0.16, hy + hr * 0.66); }
    c.stroke();
  }
  function ownerLook(pid, type) {
    // 名前に合わせる（娘さん・おばあちゃんは女性、息子さん・おじいちゃんは男性）
    const BY_PID = { 1: 'oldman', 2: 'oldwoman', 3: 'midman', 4: 'oldman', 5: 'oldman', 6: 'midwoman', 7: 'midwoman', 8: 'oldwoman', 9: 'midman', 10: 'midman', 11: 'midwoman', 12: 'oldman' };
    const look = BY_PID[pid] || { neighbor: pid % 2 ? 'oldman' : 'oldwoman', remote: pid % 2 ? 'midman' : 'midwoman', seller: 'oldman', free: 'oldwoman', heir: pid % 2 ? 'midman' : 'midwoman' }[type] || 'midman';
    return { look, shirt: SHIRTS[pid % SHIRTS.length] };
  }
  root.SCENE = { drawScene, drawPortrait, ownerLook, CAST, TOD, SEASON, seasonGrade, overlay };
})(typeof window !== 'undefined' ? window : globalThis);
