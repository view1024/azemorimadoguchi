const cv = document.getElementById('c'), dpr = 2; cv.width = 390 * dpr; cv.height = 844 * dpr;
const ctx = cv.getContext('2d');
const q = new URLSearchParams(location.search);
const s = AZ.newGame(1);
const t0 = performance.now();
AZR.bake(390, 844, s, { dpr, month: 8, panY: +q.get('pan') || 0, zoom: +q.get('zoom') || 1, viewBottom: +q.get('vb') || 0.66, horizon: +q.get('hz') || 0.10, D: +q.get('D') || 13 });
window.__ms = performance.now() - t0;
AZR.present(ctx);
ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = '11px sans-serif';
for (const p of WORLD.PLACES) { const sp = AZR.toScreen(p.gx, p.gy); if (!sp) continue; ctx.fillStyle = '#fff'; ctx.fillRect(sp[0] - 2, sp[1] - 2, 4, 4); ctx.fillText(p.name, sp[0] + 4, sp[1]); }
for (const id in WORLD.PARCEL_POS) { const pp = WORLD.PARCEL_POS[id]; const sp = AZR.toScreen(pp.gx, pp.gy); ctx.fillStyle = '#ff0'; ctx.fillText('#' + id, sp[0], sp[1]); }
