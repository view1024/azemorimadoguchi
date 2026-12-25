// v3.4 段階4b：草の種類・つるの巻き付き・見つけもの・生き物・寝床の跡
const assert = require('assert');
global.window = globalThis;
require('../src/mow3d.js');
const M = globalThis.MOWSIM;
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const gear = { tool: 'cutter', skillLv: 0, goggles: false, kama: { min: 180, sharp: 100, wear: 0.5 }, cutter: { min: 90, sharp: 100, wear: 0.25, fuel: 999, tank: 999, fills: 2, kind: 'new', parts: [], width: 1, speed: 1, slope: null } };
t('夏の区画には硬い草とつるが混ざる（冬・春・練習にはない）', () => {
  const F = M.makeField({ pid: 6, size: 'M', grass: 70, season: 'summer', maxMin: 999, gear });
  assert.ok(F.kind.some(k => k === 1) && F.kind.some(k => k === 2));
  assert.ok(!M.makeField({ pid: 6, size: 'M', grass: 70, season: 'winter', maxMin: 999, gear }).kind.some(k => k));
  assert.ok(!M.makeField({ pid: 0, size: 'S', grass: 70, season: 'summer', maxMin: 999 }).kind.some(k => k));
});
t('つるを刈払機で刈り続けると巻き付いて止まり、外すと+5分で動く', () => {
  const F = M.makeField({ pid: 6, size: 'M', grass: 70, season: 'summer', maxMin: 999, gear });
  M.autoPlay(F, 600);
  assert.ok(F.unwraps > 0, '巻き付いた');
  const G = M.makeField({ pid: 6, size: 'M', grass: 70, season: 'summer', maxMin: 999, gear }); G.wrapped = true; const u0 = M.used(G); assert.ok(M.unwrap(G)); assert.strictEqual(M.used(G), u0 + 5); assert.ok(!G.wrapped);
  const K = M.makeField({ pid: 6, size: 'M', grass: 70, season: 'summer', maxMin: 999, gear: Object.assign({}, gear, { tool: 'kama' }) }); M.autoPlay(K, 900); assert.strictEqual(K.unwraps, 0, '鎌は巻き付かない');
});
t('自動で刈りきれる（巻き付いても外して進む）', () => {
  const F = M.makeField({ pid: 6, size: 'L', grass: 80, season: 'summer', maxMin: 999, gear });
  M.autoPlay(F, 600); assert.strictEqual(F.cutN, F.total);
});
t('山場の見つけもの：その場所を刈ると出てくる', () => {
  const F = M.makeField({ pid: 9, size: 'M', grass: 60, season: 'winter', maxMin: 999, gear, find: '境の杭' });
  assert.ok(F.findAt >= 0); M.autoPlay(F, 600); const o = M.outcome(F); assert.strictEqual(o.gear.item, '境の杭');
});
t('生き物は近づくと逃げる。寝床の跡は最初から倒れている', () => {
  const F = M.makeField({ pid: 7, size: 'L', grass: 60, season: 'summer', maxMin: 999, gear, boar: true });
  assert.ok(F.critters.length >= 2 && F.bed.some(v => v)); M.autoPlay(F, 600);
  const o = M.outcome(F); assert.ok(o.gear.critters.length >= 1); assert.ok(o.gear.bed);
});
console.log(`unit-4b: ${n} ok`);
