/* 小谷の夏休み — ドット絵の土台（小さく描く → 決めた色に減らす → 輪郭線 → 整数倍で拡大） */
(function (root) {
  'use strict';
  // 色の表（夏の田舎を描くのに足りる58色）
  const HEX = [
    '#14161a', '#24251f', '#2b2a26', '#3a3a40', '#4a4e58', '#6b6e73', '#8e8f8a', '#b4b2aa', '#d6d2c6', '#f3eee0', '#ffffff',
    '#f8dcbc', '#ecc39c', '#d9a37a', '#b97d58', '#8a5a3e',
    '#4a3224', '#5e3f2c', '#7a5a3e', '#9a7650', '#b8935e', '#d6b87e',
    '#172a1e', '#1f3a28', '#2f5a34', '#3e7a3f', '#5a9a44', '#7fb64e', '#a6d064', '#cfe58c',
    '#5c5a30', '#8a8248', '#b4a85c', '#e0cc7a', '#f4e4a0', '#f0c060', '#e8a038',
    '#e07b2c', '#c8402e', '#8a3a30', '#e06a5a', '#f2a090', '#e8a0a8',
    '#121a33', '#1d2748', '#2e3e6c', '#2a3a50', '#3f6e96', '#5d8fbe', '#8ab8de', '#bfe0f2', '#6f9fbe',
    '#3a2e52', '#5a4a7a', '#9a7ab0', '#c8b0d8', '#3f7f7a', '#6aa8a0',
  ];
  const RGB = HEX.map(h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; });
  const U32 = RGB.map(([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0);
  function u32(hex) { const n = parseInt(hex.slice(1), 16); return (255 << 24 | (n & 255) << 16 | ((n >> 8) & 255) << 8 | (n >> 16)) >>> 0; }
  // 近い色を引く表（各色5ビット＝32段）
  let LUT = null;
  function nearest(r, g, b) {
    let best = 0, bd = 1e9;
    for (let i = 0; i < RGB.length; i++) {
      const c = RGB[i], dr = r - c[0], dg = g - c[1], db = b - c[2];
      const rm = (r + c[0]) / 2;
      const d = (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function lut() {
    if (LUT) return LUT;
    LUT = new Uint8Array(32768);
    for (let r = 0; r < 32; r++) for (let g = 0; g < 32; g++) for (let b = 0; b < 32; b++) LUT[(r << 10) | (g << 5) | b] = nearest(r * 8 + 4, g * 8 + 4, b * 8 + 4);
    return LUT;
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v / 16 - 0.5));

  // 1ドットの大きさ（CSSのpx）。横180ドット前後になるように選ぶ
  function size(cssW) { return Math.max(2, Math.round((cssW || 360) / 180)); }

  // 描いた絵を色の表に減らす。opts: { alpha: 透明を残す, outline: 輪郭の色, dither: 0〜1 }
  function quantize(cv, opts) {
    opts = opts || {};
    const c = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const img = c.getImageData(0, 0, w, h), d = img.data;
    const L = lut(), amp = (opts.dither === undefined ? 0.6 : opts.dither) * 20;
    const out = new Uint32Array(d.buffer);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = d[i + 3];
      if (opts.alpha && a < 110) { out[y * w + x] = 0; continue; }
      const t = BAYER[(y & 3) * 4 + (x & 3)] * amp;
      let r = d[i] + t, g = d[i + 1] + t, b = d[i + 2] + t;
      r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; b = b < 0 ? 0 : b > 255 ? 255 : b;
      out[y * w + x] = U32[L[((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)]];
    }
    if (opts.outline) {
      const ol = u32(opts.outline), src = out.slice();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (src[y * w + x]) continue;
        if ((x > 0 && src[y * w + x - 1]) || (x < w - 1 && src[y * w + x + 1]) || (y > 0 && src[(y - 1) * w + x]) || (y < h - 1 && src[(y + 1) * w + x])) out[y * w + x] = ol;
      }
    }
    c.putImageData(img, 0, 0);
    return cv;
  }
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }
  // 小さく描いて減色する。draw(ctx, cssW, cssH) はCSSの大きさのつもりで描けばよい
  function bake(cssW, cssH, P, draw, opts) {
    const lw = Math.ceil(cssW / P), lh = Math.ceil(cssH / P);
    const cv = canvas(lw, lh), c = cv.getContext('2d');
    c.setTransform(1 / P, 0, 0, 1 / P, 0, 0);
    const r = draw(c, cssW, cssH);
    c.setTransform(1, 0, 0, 1, 0, 0);
    return r === 'raw' ? cv : quantize(cv, opts);   // 写真から作った絵は、もう色が整っているので減色しない
  }
  // 見せる側の canvas に、小さな絵をそのまま置く（拡大は CSS の image-rendering で、ぼかさずに行う）
  function show(dst, low, P) {
    dst.width = low.width; dst.height = low.height;
    const c = dst.getContext('2d'); c.imageSmoothingEnabled = false; c.clearRect(0, 0, low.width, low.height); c.drawImage(low, 0, 0);
    dst.style.width = low.width * P + 'px'; dst.style.height = low.height * P + 'px';
  }
  root.PIX = { HEX, RGB, U32, u32, nearest, quantize, canvas, bake, show, size };
})(typeof window !== 'undefined' ? window : globalThis);
