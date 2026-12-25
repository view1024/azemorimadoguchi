// v3.7.1 お好み焼きのミニゲーム：判定の計算（Node で実行）
const fs = require('fs');
global.window = undefined;
new Function(fs.readFileSync(__dirname + '/../src/okoyaki.js', 'utf8'))();
const C = globalThis.OKOYAKI._calc, S = globalThis.OKOYAKI.STEPS; let ok = 0, ng = 0;
const t = (name, cond) => { if (cond) ok++; else { ng++; console.log('NG', name); } };
// 操作は3つだけ（スライドがない）
t('no slide', S.every(s => s.ops.every(o => !/スライド/.test(o))));
t('7 steps', S.length === 7);
// 時機：見習いは ±0.7秒が満点（ちょうどの幅 1.4秒）
t('timing perfect', C.timing(3.5, 3.2, 1) === 1 && C.timing(2.9, 3.2, 1) === 1 && C.timing(3.7, 3.2, 1) < 1);
t('timing good', C.timing(3.8, 3.2, 1) > 0.6 && C.timing(3.8, 3.2, 1) < 0.8);
t('timing far', C.timing(4.5, 3.2, 1) === 0);
t('timing tighter with rank', C.timing(3.8, 3.2, 0.65) < C.timing(3.8, 3.2, 1));
t('window', Math.abs(C.winOf(1) - 0.35) < 1e-9 && C.winOf(0.65) < 0.25);
// 広げる：点線（1.0）で離す
t('spread perfect', C.spreadScore(1.03, 1) === 1 && C.spreadScore(0.965, 1) === 1 && C.spreadScore(1.06, 1) < 1);
t('spread small', C.spreadScore(0.75, 1) < 0.5);
t('spread over', C.spreadScore(1.15, 1) < 0.35);
t('spread tighter', C.spreadScore(1.08, 0.65) < 1);
// キャベツと豚
t('cab ideal', C.cabScore(0.95, [60, 85, 110], 50, 128, 1) >= 0.99);
t('cab pork overlap', C.cabScore(0.95, [80, 82, 84], 50, 128, 1) < 0.75);
t('cab too much', C.cabScore(1.35, [60, 85, 110], 50, 128, 1) < 0.75);
// 押さえる
t('press once', C.pressScore(1) === 1);
t('press none', C.pressScore(0) < 1 && C.pressScore(0) > C.pressScore(2));
t('press many', C.pressScore(4) < 0.45);
// 卵
t('egg good', C.eggScore(1, 2.8, 2.8, 1) === 1);
t('egg small', C.eggScore(0.6, 2.8, 2.8, 1) < 0.8);
// 星・判定・出来・腕前
t('stars', C.starsOf(0.95) === 3 && C.starsOf(0.75) === 2 && C.starsOf(0.5) === 1 && C.starsOf(0.2) === 0);
t('judge words', C.judgeOf(0.95)[0] === 'ちょうど！' && C.judgeOf(0.3)[1] === 'bad');
t('grade', C.gradeOf(0.9) === 'great' && C.gradeOf(0.72) === 'good' && C.gradeOf(0.55) === 'ok' && C.gradeOf(0.3) === 'poor');
t('rank', C.rankOf(0) === 0 && C.rankOf(30) === 1 && C.rankOf(79) === 1 && C.rankOf(80) === 2);
console.log(`yaki: ${ok} ok, ${ng} ng`);
process.exit(ng ? 1 : 0);
