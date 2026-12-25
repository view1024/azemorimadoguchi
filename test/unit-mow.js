// 草刈りの場面の、動きと刈り取りのテスト（描画なし）
const M = require('../src/mow3d.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('NG', m); } };
for (const size of ['S', 'M', 'L']) for (const tool of ['kama', 'kariharai', 'ride']) for (const terrace of [false, true]) {
  if (tool === 'ride' && size !== 'L') continue;
  const o = { pid: 3, size, terrace, grass: 70, baseMin: 150, maxMin: 9999, tool };
  const F = M.makeField(o);
  const sec = M.autoPlay(F, 600);
  ok(F.cutN === F.total, `${size}/${tool}/${terrace} 全部刈れる (${F.cutN}/${F.total})`);
  const r = M.outcome(F, false);
  ok(r.quality === 1, 'quality 1');
  ok(r.minutes === 150 + F.stonesTaken * 10, `時間は 目安×割合＋石10分 (${r.minutes})`);
  console.log(size, tool, terrace ? '棚田' : '平地', `自動 ${sec.toFixed(0)}秒`, `石${F.stonesTaken}`);
}
// 水路と畦は越えられない
{ const F = M.makeField({ pid: 1, size: 'M', grass: 50, baseMin: 150, maxMin: 999, tool: 'kariharai' });
  for (let i = 0; i < 300; i++) M.step(F, 1 / 30, 0, 1);
  ok(F.py < F.rows - 1, '水路へは入れない');
  for (let i = 0; i < 600; i++) M.step(F, 1 / 30, -1, 0);
  ok(F.px >= 0.29, '左の畦を越えない');
  for (let i = 0; i < 900; i++) M.step(F, 1 / 30, 0, -1);
  ok(F.py >= 0.29, '上の畦を越えない'); }
// 半分刈ってやめたときの時間と、残りを刈るの時間（いまの計算と同じ式）
{ const F = M.makeField({ pid: 2, size: 'S', grass: 50, baseMin: 100, maxMin: 999, tool: 'kariharai' });
  F.cutN = Math.round(F.total / 2); F.minAcc = 100 * F.cutN / F.total;
  const a = M.outcome(F, false), b = M.outcome(F, true);
  ok(a.minutes === Math.round(100 * F.cutN / F.total / 10) * 10, '途中までの時間');
  let st = 0; F.stone.forEach(v => st += v);
  ok(b.minutes === a.minutes + Math.round(100 * (1 - F.cutN / F.total) * 1.5 / 10) * 10 + st * 10, '残りを刈るは1.5倍＋石');
  ok(b.quality === 1, '残りを刈ると刈った割合100%'); }
// 法面は歩くのが遅い
{ const F = M.makeField({ pid: 2, size: 'M', terrace: true, grass: 50, baseMin: 100, maxMin: 999, tool: 'kariharai' });
  F.stone.fill(0); F.hid.fill(0);
  F.px = 5.5; F.py = 3.5; const x0 = F.px; M.step(F, 0.1, 1, 0); const slow = F.px - x0;
  F.px = 5.5; F.py = 5.5; const x1 = F.px; M.step(F, 0.1, 1, 0); const fast = F.px - x1;
  ok(slow < fast * 0.7, '法面は遅い'); }
// v2.3：道具の情報があるとき
const gearOf = (tool, extra) => Object.assign({ tool, skillLv: 0, goggles: false, kama: { min: 180, sharp: 100, wear: 0.5 }, cutter: { min: 90, sharp: 100, wear: 0.25, fuel: 60, tank: 60, fills: 2, kind: 'new', parts: [], width: 1, speed: 1, slope: null } }, extra || {});
{ const F = M.makeField({ pid: 2, size: 'S', grass: 50, maxMin: 999, gear: gearOf('cutter') });
  M.autoPlay(F, 600);
  ok(F.cutN === F.total, '刈払機で全部刈れる');
  const r = M.outcome(F, false);
  ok(r.gear.cutterSharp < 100 && r.gear.cutterSharp > 40, `刈ると切れ味が落ちる (${r.gear.cutterSharp})`);   // v3.11：自動の道順はきわを右の刃で刈るので、少し多めに減る
  ok(Math.abs(r.gear.fuelUsed - F.minAcc) < 1, '刈った分だけ燃料を使う'); }
{ const F = M.makeField({ pid: 2, size: 'M', grass: 50, maxMin: 999, gear: gearOf('cutter', { cutter: { min: 150, sharp: 100, wear: 0.25, fuel: 20, tank: 60, fills: 0, kind: 'old', parts: [], width: 0.9, speed: 1, slope: null } }) });
  for (let i = 0; i < 3000 && !F.outOfFuel; i++) M.step(F, 1 / 30, i % 600 < 300 ? 1 : -1, 0), F.py -= (i % 300 === 0 ? 1 : 0);
  ok(F.outOfFuel, '燃料が尽きると止まる');
  const n = F.cutN; for (let i = 0; i < 60; i++) M.step(F, 1 / 30, 0, -1);
  ok(F.cutN === n, '燃料切れのあいだは刈れない');
  ok(!M.refuel(F), '缶がなければ足せない'); M.switchToKama(F);
  for (let i = 0; i < 60; i++) M.step(F, 1 / 30, 0, -1);
  ok(F.cutN > n && M.outcome(F, false).gear.kamaUsed, '鎌に持ち替えれば刈れる'); }
{ const a = M.makeField({ pid: 2, size: 'S', grass: 50, maxMin: 999, gear: gearOf('kama', { kama: { min: 180, sharp: 30, wear: 0.5 } }) });
  const b = M.makeField({ pid: 2, size: 'S', grass: 50, maxMin: 999, gear: gearOf('kama') });
  M.autoPlay(a, 600); M.autoPlay(b, 600);
  ok(M.used(a) > M.used(b) * 1.3, `切れ味が悪いと時間がかかる (${M.used(a)} > ${M.used(b)})`); }
{ const F = M.makeField({ pid: 3, size: 'M', grass: 50, maxMin: 999, gear: gearOf('cutter') });
  let i = 0; for (; i < F.stone.length && !F.stone[i]; i++);
  F.px = i % F.cols + 0.5; F.py = Math.floor(i / F.cols) + 1.6; M.step(F, 0.01, 0, 0);
  ok(F.nearStone === i, '石の近くでは、指を離していても「どける」の対象がある');
  const sh = F.sharp.cutter; for (let k = 0; k < 10; k++) M.step(F, 1 / 30, 0, -1);
  ok(F.sharp.cutter <= sh - 4, '刃が石に当たると切れ味が落ちる（正面・左側は −4）'); }
// v3.1：刈払機は刃の右側で当たると大きく跳ねる（−10）。隠れた石はゆっくり進むと見つかる
{ const F = M.makeField({ pid: 3, size: 'M', grass: 50, maxMin: 999, gear: gearOf('cutter') });
  F.stone.fill(0); F.hid.fill(0);
  const sx = 5, sy = 5, i = sy * F.cols + sx; F.stone[i] = 1;
  F.face = 0; F.px = sx + 0.5 - 0.55; F.py = sy + 0.5 + 0.35;   // 石が右前にある
  const sh = F.sharp.cutter; for (let k = 0; k < 6; k++) M.step(F, 1 / 30, 0, -0.9);
  ok(F.sharp.cutter <= sh - 10 && F.hitsRight === 1, `右側で当たると −10 (${sh - F.sharp.cutter})`); }
{ const F = M.makeField({ pid: 3, size: 'M', grass: 50, maxMin: 999, gear: gearOf('cutter') });
  F.stone.fill(0); F.hid.fill(0);
  const i = 4 * F.cols + 5; F.stone[i] = 1; F.hid[i] = 1;
  F.px = 5.5; F.py = 6.0; M.step(F, 1 / 30, 0, -0.4);
  ok(F.hid[i] === 0 && F.found === 1, 'ゆっくり近づくと、1.5マス先の隠れた石が見つかる');
  const G = M.makeField({ pid: 3, size: 'M', grass: 50, maxMin: 999, gear: gearOf('cutter') });
  G.stone.fill(0); G.hid.fill(0); G.stone[i] = 1; G.hid[i] = 1;
  G.px = 5.5; G.py = 6.0; M.step(G, 1 / 30, 0, -1);
  ok(G.hid[i] === 1, '速く進むと、同じ距離では気づかない'); }
// v3.11：刈っている途中の持ち替え・きわ
{ const F = M.makeField({ pid: 3, size: 'M', grass: 50, maxMin: 999, gear: gearOf('cutter') });
  ok(M.canSwap(F) === 'kama', '刈払機から鎌に持ち替えられる');
  const u0 = M.used(F); ok(M.swapTool(F) === 'kama' && F.cur === 'kama', '持ち替えた'); ok(M.canSwap(F) === 'cutter', '刈払機に戻せる');
  ok(M.used(F) === u0 + 1, `持ち替えは1分 (${M.used(F) - u0})`);
  let kw = 0; for (let i = 0; i < F.kiwa.length; i++) kw += F.kiwa[i]; ok(kw >= F.cols, `きわがある (${kw})`);
  const frames = swap => { const G = M.makeField({ pid: 3, size: 'M', grass: 50, maxMin: 999, gear: gearOf('cutter') }); if (swap) M.swapTool(G); const x = 4, i = (G.rows - 2) * G.cols + x; G.stone.fill(0); G.px = x + 0.5; G.py = G.rows - 1.5 - (swap ? 0.3 : 0.5); G.face = 2; let n = 0; while (!G.cut[i] && n < 900) { M.step(G, 1 / 30, 0, 0.001); n++; } return n; };
  const a = frames(false), b = frames(true);
  ok(a > b * 1.5, `きわは鎌のほうが早い（刈払機 ${a}／鎌 ${b} フレーム）`); }
{ const F = M.makeField({ pid: 3, size: 'M', grass: 50, maxMin: 999, gear: gearOf('kama') });
  ok(M.canSwap(F) === null, '鎌だけで来たときは持ち替えない'); }
console.log(`mow: ${pass} ok, ${fail} ng`);
process.exit(fail ? 1 : 0);
