/* 小谷の夏休み — 刈る画面（区画を真上から見て、指でなぞって刈る） */
(function (root) {
  'use strict';
  const GRID = { S: [8, 10], M: [10, 13], L: [12, 16] };
  function hash(a, b, c) { let h = (a * 374761393 + b * 668265263 + (c || 0) * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  let cv, ctx, bg, layer, lctx, W, H, dpr, cells, cols, rows, cs, ox, oy, opt, done, cutN, total, stonesTaken, particles, raf, lastPt, tipTimer;
  const $ = id => document.getElementById(id);

  function open(o) {
    opt = o;
    cv = $('mowCanvas'); ctx = cv.getContext('2d');
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = cv.clientWidth || window.innerWidth; H = cv.clientHeight || window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    [cols, rows] = GRID[o.size];
    cs = Math.floor(Math.min((W - 28) / cols, (H - 230) / rows));
    ox = Math.round((W - cols * cs) / 2); oy = Math.round(110 + (H - 230 - rows * cs) / 2);
    cells = []; cutN = 0; total = 0; stonesTaken = 0; particles = [];
    const nStone = o.size === 'S' ? 2 : o.size === 'M' ? 3 : 4;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const ditch = y === rows - 1;
      const slope = o.terrace && y % 4 === 3;
      const c = { x, y, ditch, hp: slope ? 2 : 1, cut: false, stone: false, slope };
      if (!ditch) total++;
      cells.push(c);
    }
    for (let k = 0; k < nStone; k++) {
      const i = Math.floor(hash(o.pid, k, 5) * (cols * (rows - 1)));
      if (!cells[i].ditch) cells[i].stone = true;
    }
    paintBackground();
    layer = layer || document.createElement('canvas');
    layer.width = cv.width; layer.height = cv.height; lctx = layer.getContext('2d');
    lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.drawImage(bg, 0, 0);
    cells.forEach(drawCell);
    draw();
    $('mwTitle').textContent = o.name;
    hud();
    $('mwTip').style.opacity = 1;
    clearTimeout(tipTimer); tipTimer = setTimeout(() => { $('mwTip').style.opacity = 0; }, 2600);
    $('mow').classList.add('on');
    cv.onpointerdown = down; cv.onpointermove = move; cv.onpointerup = cv.onpointercancel = up;
    $('mwStop').onclick = () => finish(false);
    $('mwRest').onclick = () => finish(true);
  }
  function used() { return Math.round(opt.baseMin * (cutN / total) / 10) * 10 + stonesTaken * 10; }
  function restMin() {
    const left = cells.filter(c => !c.ditch && !c.cut).length / total;
    const stones = cells.filter(c => c.stone).length;
    return Math.round(opt.baseMin * left * 1.5 / 10) * 10 + stones * 10;
  }
  function hud() {
    const pct = Math.round(cutN / total * 100);
    $('mwPct').textContent = pct + '%';
    $('mwSub').textContent = `${used()}分（目安 ${opt.baseMin}分）・あと ${Math.max(0, opt.maxMin - used())}分で日が暮れる`;
    const r = restMin();
    const can = used() + r <= opt.maxMin;
    $('mwRest').disabled = !can || pct >= 100;
    $('mwRest').innerHTML = pct >= 100 ? '刈り終えた' : can ? `残りを刈る<br><small style="font-weight:600;font-size:calc(12px*var(--fs))">+${r}分</small>` : '日暮れまでに<br>終わらない';
    $('mwStop').innerHTML = pct >= 100 ? '刈り終えた' : 'ここまでにする';
    if (pct >= 100) { $('mwStop').classList.add('primary'); } else $('mwStop').classList.remove('primary');
  }
  function finish(rest) {
    let minutes = used(), quality = cutN / total;
    if (rest) { minutes += restMin(); quality = 1; }
    if (minutes > opt.maxMin) minutes = opt.maxMin;
    if (minutes < 10) minutes = 10;
    cancelAnimationFrame(raf); raf = 0;
    $('mow').classList.remove('on');
    cv.onpointerdown = cv.onpointermove = cv.onpointerup = cv.onpointercancel = null;
    opt.onDone({ minutes, quality: Math.round(quality * 100) / 100, cancelled: quality < 0.05 && !rest });
  }

  // ───── 描画 ─────
  function cellColor(c) {
    const g = opt.grass;
    if (c.cut) return [176, 196, 112];
    if (g >= 85) return [132, 128, 64];
    if (g >= 60) return [86, 120, 52];
    if (g >= 30) return [92, 146, 58];
    return [120, 172, 76];
  }
  function paintBackground() {
    bg = bg || document.createElement('canvas');
    bg.width = cv.width; bg.height = cv.height;
    const b = bg.getContext('2d');
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gr = b.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#2c3d2f'); gr.addColorStop(1, '#1c271f');
    b.fillStyle = gr; b.fillRect(0, 0, W, H);
    // 畦（区画の周り）
    b.fillStyle = '#9a8a5e'; roundRect(b, ox - 10, oy - 10, cols * cs + 20, rows * cs + 20, 10); b.fill();
    b.fillStyle = '#6f8f44'; roundRect(b, ox - 6, oy - 6, cols * cs + 12, rows * cs + 12, 8); b.fill();
  }
  function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function drawCell(c) {
    const x = ox + c.x * cs, y = oy + c.y * cs;
    const ctx = lctx;
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (c.ditch) {
      ctx.fillStyle = '#5d8fa8'; ctx.fillRect(x, y, cs, cs);
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + 3, y + cs * 0.4); ctx.lineTo(x + cs - 3, y + cs * 0.4); ctx.stroke();
      ctx.restore(); return;
    }
    const col = cellColor(c);
    ctx.fillStyle = `rgb(${col[0] - 18},${col[1] - 22},${col[2] - 14})`; ctx.fillRect(x, y, cs, cs);
    if (c.slope) { ctx.fillStyle = 'rgba(60,40,20,.18)'; ctx.fillRect(x, y, cs, cs); }
    const g = c.cut ? 4 : Math.max(8, opt.grass);
    const n = c.cut ? 4 : 3;
    const tip = c.cut ? [200, 214, 136] : g >= 85 ? [170, 160, 90] : g >= 60 ? [128, 168, 70] : [150, 204, 92];
    ctx.lineCap = 'round';
    for (let k = 0; k < n; k++) {
      const u = hash(c.x, c.y, k), v = hash(c.y, c.x, k + 3);
      const bx = x + cs * (0.18 + u * 0.64), by = y + cs * (0.55 + v * 0.4);
      const len = (c.cut ? 0.12 : 0.28 + g * 0.0065) * cs * (0.8 + hash(k, c.x, c.y) * 0.4);
      ctx.lineWidth = Math.max(1, cs * 0.045);
      for (let j = -1; j <= 1; j++) {
        const lean = j * 0.22 + (hash(c.x, k, j + 5) - 0.5) * 0.2;
        ctx.strokeStyle = `rgb(${tip[0] - (j === 0 ? 0 : 18)},${tip[1] - (j === 0 ? 0 : 14)},${tip[2] - 10})`;
        ctx.beginPath(); ctx.moveTo(bx + j * cs * 0.03, by);
        ctx.quadraticCurveTo(bx + lean * len * 0.3, by - len * 0.6, bx + lean * len, by - len); ctx.stroke();
      }
      if (!c.cut && g >= 60 && k === 0) { ctx.fillStyle = '#e2d39a'; ctx.beginPath(); ctx.arc(bx + 0.22 * len, by - len, Math.max(1.2, cs * 0.05), 0, 7); ctx.fill(); }
    }
    if (c.hp === 1 && c.slope && !c.cut) { ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x, y, cs, cs); }
    if (c.stone) {
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x + cs / 2 + 2, y + cs / 2 + 3, cs * 0.3, cs * 0.18, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#9c9a94'; ctx.beginPath(); ctx.ellipse(x + cs / 2, y + cs / 2, cs * 0.3, cs * 0.22, -0.3, 0, 7); ctx.fill();
      ctx.fillStyle = '#c4c2bc'; ctx.beginPath(); ctx.ellipse(x + cs / 2 - cs * 0.08, y + cs / 2 - cs * 0.06, cs * 0.12, cs * 0.07, -0.3, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(layer, 0, 0);
  }
  function frame() {
    // 草の切れ端だけを動かす
    draw();
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    particles = particles.filter(p => (p.life -= 1) > 0);
    for (const p of particles) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.25;
      ctx.globalAlpha = Math.min(1, p.life / 12);
      ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 2.5, 2.5);
    }
    ctx.restore();
    raf = particles.length ? requestAnimationFrame(frame) : 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  // ───── 指の操作 ─────
  function pt(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function cellAt(x, y) {
    const cx = Math.floor((x - ox) / cs), cy = Math.floor((y - oy) / cs);
    if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) return null;
    return cells[cy * cols + cx];
  }
  function down(e) {
    e.preventDefault(); cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
    const p = pt(e); lastPt = p;
    const c = cellAt(p.x, p.y);
    if (c && c.stone) { c.stone = false; stonesTaken++; drawCell(c); draw(); hud(); toastStone(); return; }
    cutAlong(p, p);
  }
  function move(e) { if (!lastPt) return; const p = pt(e); cutAlong(lastPt, p); lastPt = p; }
  function up() { lastPt = null; }
  function toastStone() { $('mwTip').textContent = '石をどけた（+10分）'; $('mwTip').style.opacity = 1; clearTimeout(tipTimer); tipTimer = setTimeout(() => { $('mwTip').style.opacity = 0; }, 1200); }
  function cutAlong(a, b) {
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (cs * 0.4)));
    let changed = false;
    for (let i = 0; i <= steps; i++) {
      const x = a.x + (b.x - a.x) * i / steps, y = a.y + (b.y - a.y) * i / steps;
      const r = cs * 0.75;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const c = cellAt(x + dx * cs * 0.5, y + dy * cs * 0.5);
        if (!c || c.cut || c.ditch || c.stone) continue;
        const cx = ox + (c.x + 0.5) * cs, cy = oy + (c.y + 0.5) * cs;
        if (Math.hypot(cx - x, cy - y) > r) continue;
        c.hp--; changed = true;
        if (c.hp <= 0) {
          c.cut = true; cutN++;
          for (let k = 0; k < 3; k++) particles.push({ x: cx, y: cy, vx: (Math.random() - 0.5) * 3, vy: -1.5 - Math.random() * 2, life: 18, c: Math.random() < 0.5 ? '#9cc860' : '#cfe08c' });
        }
        drawCell(c);
      }
    }
    if (changed) { hud(); if (!particles.length) draw(); kick(); if (navigator.vibrate && Math.random() < 0.15) navigator.vibrate(4); }
  }

  root.MOWER = { open };
})(typeof window !== 'undefined' ? window : globalThis);
