/* 小谷の夏休み — 箱庭の描画
 * 谷を手前から奥へ見通す疑似3Dの透視図。高さは格子の角ごとに持ち、
 * 区画の中は平らにして、棚田の段差や畦の法面を自然に出す。
 */
(function (root) {
  'use strict';
  const OX = 6, OY = 3;          // 周囲の林と手前の余白
  const GX = 22 + OX * 2, GY = 26 + OY + 2;

  // 区画の配置（x, y, 幅, 奥行き, 段数）
  const LAYOUT = {
    1: { x: 7, y: 1, w: 6, h: 3 },
    2: { x: 14, y: 1, w: 2, h: 2 },
    3: { x: 7, y: 5, w: 4, h: 3 },
    4: { x: 3, y: 5, w: 3, h: 3, steps: 3 },
    5: { x: 10, y: 9, w: 6, h: 4 },
    6: { x: 7, y: 9, w: 3, h: 3 },
    7: { x: 2, y: 12, w: 4, h: 4, steps: 4 },
    8: { x: 7, y: 13, w: 3, h: 2 },
    9: { x: 2, y: 17, w: 4, h: 3, steps: 3 },
    10: { x: 12, y: 16, w: 3, h: 2 },
    11: { x: 17, y: 19, w: 2, h: 2 },
    12: { x: 7, y: 20, w: 6, h: 3 },
  };

  const PALETTE = {
    spring: { skyT: '#9fc4e8', skyB: '#f4e6d0', light: 'rgba(255,236,200,0.10)', ground: [128, 160, 92], forest: [70, 112, 70], road: [176, 160, 128], water: [120, 168, 196], neat: [150, 196, 96], tip: [190, 214, 120], mtn: '#8aa3b8' },
    summer: { skyT: '#5d9fe0', skyB: '#e9f1f4', light: 'rgba(255,246,214,0.12)', ground: [96, 142, 66], forest: [44, 92, 52], road: [184, 166, 130], water: [86, 150, 186], neat: [118, 184, 74], tip: [160, 210, 96], mtn: '#6f8fa8' },
    autumn: { skyT: '#7fa8d6', skyB: '#f6dcc0', light: 'rgba(255,210,160,0.14)', ground: [146, 140, 80], forest: [120, 96, 52], road: [180, 156, 120], water: [104, 146, 170], neat: [160, 170, 90], tip: [206, 180, 96], mtn: '#8c8fa6' },
    winter: { skyT: '#b4c6d8', skyB: '#eef0f2', light: 'rgba(230,240,255,0.10)', ground: [168, 164, 140], forest: [82, 96, 84], road: [190, 182, 166], water: [140, 164, 180], neat: [176, 172, 132], tip: [206, 200, 170], mtn: '#a4b0bc' },
  };
  function seasonOf(m) { return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'; }

  // 決まった乱数（描画のゆらぎ用）
  function hash(a, b, c) { let h = (a * 374761393 + b * 668265263 + (c || 0) * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  // ───────── 地形 ─────────
  function buildWorld() {
    const LAY = {};
    for (const id in LAYOUT) { const L = LAYOUT[id]; LAY[id] = Object.assign({}, L, { x: L.x + OX, y: L.y + OY }); }
    const cell = [];
    for (let x = 0; x < GX; x++) { cell.push([]); for (let y = 0; y < GY; y++) cell[x].push({ t: 'ground' }); }
    const base = (X, Y) => {
      const x = X - OX, y = Y - OY;
      let z = 0;
      if (x < 6.5) z += Math.pow(6.5 - x, 1.4) * 0.62;
      if (x > 16.5) z += Math.pow(x - 16.5, 1.4) * 0.62;
      if (y > 23) z += (y - 23) * 0.6;
      z += (hash(X, Y, 7) - 0.5) * 0.12;
      return z;
    };
    const h = [];
    for (let x = 0; x <= GX; x++) { h.push([]); for (let y = 0; y <= GY; y++) h[x].push(base(x, y)); }
    // 区画を平らに（棚田は段ごとに）
    for (const id in LAY) {
      const L = LAY[id];
      const steps = L.steps || 1;
      for (let k = 0; k < steps; k++) {
        const y0 = L.y + Math.floor(k * L.h / steps), y1 = L.y + Math.floor((k + 1) * L.h / steps);
        // 棚田は谷側から山側へ一段ずつ上がる（xの段）
        let z;
        if (steps > 1) {
          const xs = L.x < 10 + OX ? L.x + L.w : L.x;
          z = base(xs, (y0 + y1) / 2) + k * 0.02;
        } else z = base(L.x + L.w / 2, L.y + L.h / 2);
        for (let x = L.x; x <= L.x + L.w; x++) for (let y = y0; y <= y1; y++) h[x][y] = z;
        for (let x = L.x; x < L.x + L.w; x++) for (let y = y0; y < y1; y++) cell[x][y] = { t: 'parcel', id: +id, row: k };
      }
      if (steps > 1) {
        // 段ごとに x 方向で高さを変える（谷から山へ階段状）
        for (let x = L.x; x <= L.x + L.w; x++) {
          const k = L.x < 10 + OX ? (L.x + L.w - x) : (x - L.x);
          for (let y = L.y; y <= L.y + L.h; y++) h[x][y] = base(L.x < 10 + OX ? L.x + L.w : L.x, y) + Math.floor(k) * 0.55;
        }
      }
    }
    // 道・水・林
    for (let y = 0; y < GY; y++) { if (cell[6 + OX][y].t === 'ground') cell[6 + OX][y] = { t: 'road' }; }
    for (let x = 0; x < GX; x++) if (cell[x][OY].t === 'ground' && x > 6 + OX && x < 16 + OX) cell[x][OY] = { t: 'road' };
    for (let x = 0; x < GX; x++) if (cell[x][OY - 2].t === 'ground') cell[x][OY - 2] = { t: 'road' };
    for (let x = 11; x <= 13; x++) for (let y = 5; y <= 7; y++) if (cell[x + OX][y + OY].t === 'ground') cell[x + OX][y + OY] = { t: 'water' };
    for (let y = 8; y < GY; y++) { const x = 15 + OX + Math.round(Math.sin(y * 0.5) * 0.6); if (cell[x] && cell[x][y + OY] && cell[x][y + OY].t === 'ground') cell[x][y + OY] = { t: 'stream' }; }
    for (let X = 0; X < GX; X++) for (let Y = 0; Y < GY; Y++) {
      const c = cell[X][Y], x = X - OX, y = Y - OY;
      if (c.t !== 'ground') continue;
      if (x <= 1 || x >= 19 || y >= 24 || (x <= 2 && hash(X, Y, 3) < 0.7) || (x >= 18 && hash(X, Y, 4) < 0.6)) c.t = 'forest';
      else if (x >= 3 && x <= 5 && y >= 9 && y <= 11) c.t = 'bamboo';
    }
    // 家と小物（村の場所から作る）
    const props = [{ k: 'jizo', x: 6.4, y: 6.2 }, { k: 'truck', x: 5.0, y: 2.4 }];
    const places = (root.WORLD && root.WORLD.PLACES) || [];
    for (const pl of places) {
      if (!pl.kind) continue;
      if (pl.kind === 'houses') { props.push({ k: 'house', x: pl.gx - 0.7, y: pl.gy - 0.3 }); props.push({ k: 'house', x: pl.gx + 0.6, y: pl.gy + 0.2 }); }
      else props.push({ k: pl.kind, x: pl.gx, y: pl.gy });
    }
    props.forEach(pr => { pr.x += OX; pr.y += OY; });
    return { cell, h, props, LAY };
  }

  // ───────── 投影 ─────────
  function camera(W, H, opts) {
    const D = opts.D || 13, xc = GX / 2 + (opts.panX || 0), yOff = OY - 1 + (opts.panY || 0), zoom = opts.zoom || 1;
    const F = 1.25 * W * D / 22 * zoom;
    const hy = H * (opts.horizon || 0.10);
    const camH = (H * (opts.viewBottom || 0.97) - hy) * D / F;
    return function (x, y, z) {
      const depth = (y - yOff) + D;
      const sc = F / Math.max(depth, 1);
      return [W / 2 + (x - xc) * sc, hy + (camH - z * 1.0) * sc, sc];
    };
  }

  function rgb(c, k) { k = k === undefined ? 1 : k; return `rgb(${Math.round(c[0] * k)},${Math.round(c[1] * k)},${Math.round(c[2] * k)})`; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  function grassColor(pal, g) {
    const neat = pal.neat, rough = [70, 110, 48], ruin = [150, 132, 70];
    if (g < 30) return mix(neat, [104, 160, 64], g / 30);
    if (g < 60) return mix([104, 160, 64], rough, (g - 30) / 30);
    if (g < 85) return mix(rough, [104, 112, 52], (g - 60) / 25);
    return mix([104, 112, 52], ruin, Math.min(1, (g - 85) / 15));
  }

  // ───────── 描画 ─────────
  let world = null, buf = null, blurBuf = null, maskBuf = null;
  function render(ctx, W, H, state, opts) {
    opts = opts || {};
    if (!world) world = buildWorld();
    const time = opts.time || 0;
    const month = opts.month || 7;
    const pal = PALETTE[seasonOf(month)];
    const P = camera(W, H, opts);
    const parcels = {};
    (state ? state.parcels : []).forEach(p => { parcels[p.id] = p; });

    const dpr = opts.dpr || 1, PIXEL = !!opts.pixel;
    if (!buf) { buf = document.createElement('canvas'); blurBuf = document.createElement('canvas'); maskBuf = document.createElement('canvas'); }
    const bw = Math.round(W * dpr), bh = Math.round(H * dpr);
    // 大きさが変わったときだけ作り直す（毎回の確保は重い）
    if (buf.width !== bw || buf.height !== bh) {
      buf.width = bw; buf.height = bh; maskBuf.width = bw; maskBuf.height = bh;
      blurBuf.width = Math.max(1, Math.round(bw / 4)); blurBuf.height = Math.max(1, Math.round(bh / 4));
    }
    const c = buf.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, bw, bh);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 空と遠景の山
    const sky = c.createLinearGradient(0, 0, 0, H * 0.45);
    sky.addColorStop(0, pal.skyT); sky.addColorStop(1, pal.skyB);
    c.fillStyle = sky; c.fillRect(0, 0, W, H);
    c.save(); c.filter = PIXEL ? 'none' : 'blur(6px)'; c.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 5; i++) { const cx = ((hash(i, 1, 2) * W * 1.4 + time * 4 * (0.5 + hash(i, 2, 3))) % (W * 1.4)) - W * 0.2, cy = H * (0.04 + hash(i, 3, 4) * 0.12); for (let k = 0; k < 4; k++) { c.beginPath(); c.ellipse(cx + k * W * 0.05, cy + Math.sin(k) * 4, W * 0.07, H * 0.018, 0, 0, 7); c.fill(); } }
    c.restore();
    c.save(); c.filter = PIXEL ? 'none' : 'blur(2px)';
    [[0.14, 0.55, pal.mtn, 0.9], [0.18, 0.75, mixHex(pal.mtn, '#3f6050', 0.4), 1]].forEach(([top, amp, col, a], i) => {
      c.fillStyle = col; c.globalAlpha = a; c.beginPath(); c.moveTo(0, H * 0.32);
      for (let x = 0; x <= W; x += 8) c.lineTo(x, H * top + Math.sin(x * 0.012 + i * 2) * H * 0.03 * amp + Math.sin(x * 0.031 + i) * H * 0.012 + H * 0.05 * i);
      c.lineTo(W, H * 0.4); c.lineTo(0, H * 0.4); c.closePath(); c.fill();
    });
    c.restore(); c.globalAlpha = 1;

    const light = [-0.55, -0.3, 0.78];
    const pickPolys = [];
    // 奥の行から手前へ
    for (let y = GY - 1; y >= 0; y--) {
      for (let x = 0; x < GX; x++) {
        const cl = world.cell[x][y];
        const z00 = world.h[x][y], z10 = world.h[x + 1][y], z01 = world.h[x][y + 1], z11 = world.h[x + 1][y + 1];
        const a = P(x, y, z00), b = P(x + 1, y, z10), d = P(x + 1, y + 1, z11), e = P(x, y + 1, z01);
        // 面の向きで明るさ
        const dzdx = ((z10 - z00) + (z11 - z01)) / 2, dzdy = ((z01 - z00) + (z11 - z10)) / 2;
        const nl = Math.hypot(dzdx, dzdy, 1);
        let shade = ((-dzdx) * light[0] + (-dzdy) * light[1] + light[2]) / nl;
        shade = 0.72 + shade * 0.4;
        let col;
        if (cl.t === 'parcel') {
          const p = parcels[cl.id];
          const g = p ? p.grass : 20;
          if (p && p.status === 'lent' && month >= 6 && month <= 10) col = month >= 9 ? [214, 182, 84] : [112, 170, 70];
          else if (p && p.status === 'converted') col = [118, 104, 76];
          else col = grassColor(pal, g);
        } else if (cl.t === 'road') col = pal.road;
        else if (cl.t === 'water') col = pal.water;
        else if (cl.t === 'stream') col = mix(pal.water, pal.ground, 0.25);
        else if (cl.t === 'forest') col = mix(pal.forest, pal.ground, 0.3);
        else if (cl.t === 'bamboo') col = mix(pal.forest, [120, 150, 70], 0.4);
        else col = pal.ground;
        // 遠いほど空気の色へ
        const fog = Math.min(0.5, Math.max(0, (y - OY) / 26 * 0.5)) * (PIXEL ? 0.4 : 1);
        col = mix(col.map(v => v * shade), [220, 228, 232], fog);
        c.fillStyle = rgb(col);
        c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath(); c.fill();
        c.strokeStyle = rgb(col); c.lineWidth = 0.6; c.stroke();
        if (cl.t === 'water' || cl.t === 'stream') {
          c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 0.8 * a[2] / 20;
          const wy = (a[1] + e[1]) / 2 + Math.sin(time * 1.2 + x) * 1.2;
          c.beginPath(); c.moveTo(a[0] + 2, wy); c.lineTo(b[0] - 2, wy); c.stroke();
        }
        if (cl.t === 'parcel') {
          drawBlades(c, a, b, d, e, parcels[cl.id], x, y, time, pal, month, fog);
          (pickPolys[cl.id] = pickPolys[cl.id] || []).push([a, b, d, e]);
          // 畦（区画の縁）
          const L = world.LAY[cl.id];
          c.strokeStyle = rgb(mix([196, 186, 140].map(v => v * shade), [220, 228, 232], fog)); c.lineWidth = Math.max(0.6, a[2] * 0.05);
          c.beginPath();
          if (y === L.y) { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); }
          if (y === L.y + L.h - 1) { c.moveTo(e[0], e[1]); c.lineTo(d[0], d[1]); }
          if (x === L.x) { c.moveTo(a[0], a[1]); c.lineTo(e[0], e[1]); }
          if (x === L.x + L.w - 1) { c.moveTo(b[0], b[1]); c.lineTo(d[0], d[1]); }
          c.stroke();
        }
      }
      // この行の木と小物
      for (let x = 0; x < GX; x++) {
        const cl = world.cell[x][y];
        if (cl.t === 'forest' || cl.t === 'bamboo') {
          const n = cl.t === 'bamboo' ? 4 : 2;
          for (let k = 0; k < n; k++) {
            const tx = x + 0.2 + hash(x, y, k) * 0.6, ty = y + 0.2 + hash(y, x, k + 9) * 0.6;
            const tz = world.h[Math.round(tx)][Math.round(ty)];
            const p = P(tx, ty, tz);
            drawTree(c, p, cl.t, pal, hash(x, y, k + 3), time, Math.min(0.5, Math.max(0, (ty - OY) / 26 * 0.5)), month);
          }
        }
      }
      for (const pr of world.props) if (Math.floor(pr.y) === y) drawProp(c, P, pr, pal, Math.min(0.5, Math.max(0, (pr.y - OY) / 26 * 0.5)));
    }

    // 合成：手前と奥をぼかし（ティルトシフト）、光のにじみ、色味、周辺減光
    const bc = blurBuf.getContext('2d');
    bc.setTransform(1, 0, 0, 1, 0, 0);
    bc.clearRect(0, 0, blurBuf.width, blurBuf.height);
    bc.filter = 'blur(1px)'; bc.drawImage(buf, 0, 0, blurBuf.width, blurBuf.height); bc.filter = 'none';
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(buf, 0, 0);
    if (PIXEL) { ctx.restore(); return { P }; }   // ドット絵では、ぼかしや光のにじみを使わない
    // ティルトシフト：上端と下端にぼかしを重ねる
    const tw = buf.width, th = buf.height;
    const mask = maskBuf;
    const mc = mask.getContext('2d');
    mc.globalCompositeOperation = 'source-over'; mc.clearRect(0, 0, tw, th);
    mc.drawImage(blurBuf, 0, 0, tw, th);
    mc.globalCompositeOperation = 'destination-in';
    const tg = mc.createLinearGradient(0, 0, 0, th);
    tg.addColorStop(0, 'rgba(0,0,0,1)'); tg.addColorStop(0.28, 'rgba(0,0,0,0)'); tg.addColorStop(0.82, 'rgba(0,0,0,0)'); tg.addColorStop(1, 'rgba(0,0,0,0.9)');
    mc.fillStyle = tg; mc.fillRect(0, 0, tw, th);
    ctx.drawImage(mask, 0, 0);
    // 光のにじみ
    ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.22;
    ctx.drawImage(blurBuf, 0, 0, tw, th);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // 日差しの色
    const sun = ctx.createRadialGradient(tw * 0.15, th * 0.05, 0, tw * 0.15, th * 0.05, tw * 1.1);
    sun.addColorStop(0, 'rgba(255,240,200,0.28)'); sun.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, tw, th);
    // 周辺減光
    const vg = ctx.createRadialGradient(tw / 2, th * 0.55, Math.min(tw, th) * 0.35, tw / 2, th * 0.55, Math.max(tw, th) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,24,30,0.38)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, tw, th);
    ctx.restore();
    return { pick: pickPolys, P };
  }

  function lerp2(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  function drawBlades(c, a, b, d, e, p, x, y, time, pal, month, fog) {
    if (!p) return;
    const g = p.grass, sc = a[2];
    if (p.status === 'converted') {
      for (let k = 0; k < 3; k++) { const u = hash(x, y, k), v = hash(y, x, k); const q = lerp2(lerp2(a, b, u), lerp2(e, d, u), v); c.fillStyle = '#4f7a3a'; c.beginPath(); c.arc(q[0], q[1] - sc * 0.12, sc * 0.08, 0, Math.PI * 2); c.fill(); }
      return;
    }
    const n = Math.round(Math.min(14, 4 + sc * 0.35));
    const len = (0.04 + g * 0.0042) * sc;
    const base = grassColor(pal, g);
    const tipC = g >= 85 ? [196, 176, 96] : g >= 60 ? [120, 150, 60] : pal.tip;
    const lent = p.status === 'lent' && month >= 6 && month <= 10;
    c.lineWidth = Math.max(0.5, sc * 0.022);
    for (let k = 0; k < n; k++) {
      const u = hash(x * 13 + k, y, 1), v = hash(y * 7 + k, x, 2);
      const q = lerp2(lerp2(a, b, u), lerp2(e, d, u), v);
      const L = len * (0.6 + hash(k, x, y) * 0.7);
      const sway = Math.sin(time * 1.6 + x * 0.7 + y * 0.4 + k) * L * (0.12 + g * 0.002);
      const col = mix(mix(base, tipC, hash(k, y, x)), [220, 228, 232], fog);
      c.strokeStyle = rgb(lent ? (month >= 9 ? [226, 190, 80] : [120, 180, 72]) : col);
      c.beginPath(); c.moveTo(q[0], q[1]); c.quadraticCurveTo(q[0] + sway * 0.3, q[1] - L * 0.6, q[0] + sway, q[1] - L); c.stroke();
      if (g >= 60 && k % 5 === 0 && !lent) { c.fillStyle = rgb(mix([214, 200, 140], [220, 228, 232], fog)); c.fillRect(q[0] + sway - 1, q[1] - L - 2, 2, 3); }
    }
  }

  function drawTree(c, p, kind, pal, r, time, fog, month) {
    const sc = p[2];
    if (kind === 'bamboo') {
      c.strokeStyle = rgb(mix([96, 140, 70], [220, 228, 232], fog)); c.lineWidth = Math.max(1, sc * 0.05);
      const sw = Math.sin(time + r * 6) * sc * 0.06;
      c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(p[0], p[1] - sc * 0.9, p[0] + sw, p[1] - sc * 1.5); c.stroke();
      c.fillStyle = rgb(mix([110, 156, 76], [220, 228, 232], fog)); c.beginPath(); c.ellipse(p[0] + sw, p[1] - sc * 1.4, sc * 0.25, sc * 0.18, 0, 0, Math.PI * 2); c.fill();
      return;
    }
    const hgt = sc * (0.9 + r * 0.6), w = sc * (0.35 + r * 0.15);
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.ellipse(p[0] + w * 0.4, p[1], w * 0.9, w * 0.3, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = rgb(mix([80, 60, 40], [220, 228, 232], fog)); c.fillRect(p[0] - sc * 0.03, p[1] - hgt * 0.35, sc * 0.06, hgt * 0.35);
    let leaf = r < 0.5 ? pal.forest : mix(pal.forest, [60, 110, 60], 0.5);
    if (seasonOf(month) === 'autumn' && r > 0.7) leaf = [190, 96, 52];
    const lc = mix(leaf, [220, 228, 232], fog);
    if (r < 0.55) { // 杉
      c.fillStyle = rgb(lc); c.beginPath(); c.moveTo(p[0], p[1] - hgt); c.lineTo(p[0] + w, p[1] - hgt * 0.25); c.lineTo(p[0] - w, p[1] - hgt * 0.25); c.closePath(); c.fill();
      c.fillStyle = rgb(lc, 1.15); c.beginPath(); c.moveTo(p[0], p[1] - hgt); c.lineTo(p[0] - w * 0.2, p[1] - hgt * 0.5); c.lineTo(p[0] - w, p[1] - hgt * 0.25); c.closePath(); c.fill();
    } else { // 広葉樹
      c.fillStyle = rgb(lc); c.beginPath(); c.arc(p[0], p[1] - hgt * 0.6, w, 0, Math.PI * 2); c.fill();
      c.fillStyle = rgb(lc, 1.18); c.beginPath(); c.arc(p[0] - w * 0.3, p[1] - hgt * 0.7, w * 0.55, 0, Math.PI * 2); c.fill();
    }
  }

  function drawProp(c, P, pr, pal, fog) {
    const z = world.h[Math.round(pr.x)][Math.round(pr.y)];
    const p = P(pr.x, pr.y, z), sc = p[2];
    const f = col => rgb(mix(col, [220, 228, 232], fog));
    if (pr.k === 'torii') {
      const w = sc * 0.8, h = sc * 0.9;
      c.fillStyle = 'rgba(0,0,0,0.18)'; c.beginPath(); c.ellipse(p[0], p[1] + 1, w * 0.6, sc * 0.12, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = f([168, 162, 148]);   // 石の鳥居
      c.fillRect(p[0] - w * 0.38, p[1] - h, sc * 0.08, h); c.fillRect(p[0] + w * 0.3, p[1] - h, sc * 0.08, h);
      c.fillRect(p[0] - w * 0.55, p[1] - h - sc * 0.08, w * 1.1, sc * 0.1); c.fillRect(p[0] - w * 0.45, p[1] - h * 0.72, w * 0.9, sc * 0.06);
      return;
    }
    if (pr.k === 'barn') {
      const w = sc * 1.5, h = sc * 0.7;
      c.fillStyle = 'rgba(0,0,0,0.2)'; c.beginPath(); c.ellipse(p[0] + w * 0.2, p[1] + 2, w * 0.7, sc * 0.18, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = f([150, 156, 160]); c.fillRect(p[0] - w / 2, p[1] - h, w, h);
      c.fillStyle = f([96, 100, 104]); c.fillRect(p[0] - w * 0.3, p[1] - h * 0.75, w * 0.6, h * 0.75);
      c.fillStyle = f([110, 118, 124]); c.beginPath(); c.moveTo(p[0] - w * 0.56, p[1] - h); c.quadraticCurveTo(p[0], p[1] - h - sc * 0.55, p[0] + w * 0.56, p[1] - h); c.closePath(); c.fill();
      return;
    }
    if (pr.k === 'shop') {
      const w = sc * 0.95, h = sc * 0.55;
      c.fillStyle = 'rgba(0,0,0,0.2)'; c.beginPath(); c.ellipse(p[0] + w * 0.2, p[1] + 2, w * 0.8, sc * 0.18, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = f([232, 220, 196]); c.fillRect(p[0] - w / 2, p[1] - h, w, h);
      for (let i = 0; i < 5; i++) { c.fillStyle = f(i % 2 ? [255, 250, 240] : [58, 120, 160]); c.fillRect(p[0] - w / 2 + i * w / 5, p[1] - h * 0.72, w / 5, h * 0.16); }
      c.fillStyle = f([80, 84, 96]); c.beginPath(); c.moveTo(p[0] - w * 0.6, p[1] - h); c.lineTo(p[0], p[1] - h - sc * 0.4); c.lineTo(p[0] + w * 0.6, p[1] - h); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,230,160,0.85)'; c.fillRect(p[0] - w * 0.3, p[1] - h * 0.5, w * 0.6, h * 0.36);
      return;
    }
    if (pr.k === 'house' || pr.k === 'center' || pr.k === 'house2') {
      const w = sc * (pr.k === 'center' ? 1.3 : 0.9), h = sc * 0.55;
      c.fillStyle = 'rgba(0,0,0,0.2)'; c.beginPath(); c.ellipse(p[0] + w * 0.2, p[1] + 2, w * 0.8, sc * 0.18, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = f([226, 214, 190]); c.fillRect(p[0] - w / 2, p[1] - h, w, h);
      c.fillStyle = f([120, 96, 70]); c.fillRect(p[0] - w * 0.12, p[1] - h * 0.6, w * 0.24, h * 0.6);
      c.fillStyle = f(pr.k === 'center' ? [150, 70, 54] : pr.k === 'house2' ? [64, 110, 150] : [72, 78, 92]);
      c.beginPath(); c.moveTo(p[0] - w * 0.62, p[1] - h); c.lineTo(p[0], p[1] - h - sc * 0.45); c.lineTo(p[0] + w * 0.62, p[1] - h); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,230,160,0.8)'; c.fillRect(p[0] + w * 0.22, p[1] - h * 0.7, w * 0.14, h * 0.25);
    } else if (pr.k === 'jizo') {
      c.fillStyle = f([150, 150, 146]); c.beginPath(); c.ellipse(p[0], p[1] - sc * 0.14, sc * 0.07, sc * 0.14, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#c0392b'; c.fillRect(p[0] - sc * 0.07, p[1] - sc * 0.14, sc * 0.14, sc * 0.05);
    } else if (pr.k === 'truck') {
      const w = sc * 0.7, h = sc * 0.28;
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(p[0] - w / 2, p[1] - 1, w, 3);
      c.fillStyle = f([236, 236, 230]); c.fillRect(p[0] - w / 2, p[1] - h, w * 0.6, h * 0.55); c.fillRect(p[0] + w * 0.1, p[1] - h * 1.3, w * 0.4, h * 1.1);
      c.fillStyle = f([120, 170, 210]); c.fillRect(p[0] + w * 0.15, p[1] - h * 1.2, w * 0.3, h * 0.4);
      c.fillStyle = '#222'; c.beginPath(); c.arc(p[0] - w * 0.3, p[1], h * 0.22, 0, 7); c.arc(p[0] + w * 0.3, p[1], h * 0.22, 0, 7); c.fill();
    }
  }
  function mixHex(a, b, t) { const pa = [1, 3, 5].map(i => parseInt(a.substr(i, 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.substr(i, 2), 16)); return rgb(mix(pa, pb, t)); }

  // 景色を別の画面に焼いておき、毎フレームはそれを貼るだけにする
  let baked = null, bakedP = null, bakedKey = '';
  function bake(W, H, state, opts) {
    opts = opts || {};
    const dpr = opts.dpr || 1;
    if (!baked) baked = document.createElement('canvas');
    const bw = Math.round(W * dpr), bh = Math.round(H * dpr);
    if (baked.width !== bw || baked.height !== bh) { baked.width = bw; baked.height = bh; }
    const r = render(baked.getContext('2d'), W, H, state, opts);
    bakedP = r.P; bakedKey = opts.key || '';
    return r;
  }
  function present(ctx) { if (!baked) return; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(baked, 0, 0); }
  // 格子座標（区画や場所の座標）→ 画面の座標
  function toScreen(gx, gy) {
    if (!bakedP || !world) return null;
    const X = gx + OX, Y = gy + OY;
    const xi = Math.max(0, Math.min(GX, Math.round(X))), yi = Math.max(0, Math.min(GY, Math.round(Y)));
    return bakedP(X, Y, world.h[xi][yi]);
  }
  function bakedKeyOf() { return bakedKey; }
  root.AZR = { render, bake, present, toScreen, bakedKeyOf, LAYOUT, seasonOf };
})(typeof window !== 'undefined' ? window : globalThis);
