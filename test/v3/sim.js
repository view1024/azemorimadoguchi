// v3 の自動試算：遊び方ごとに N 回、1周を最後まで計算だけで回す
const { play } = require('./bot.js');
const N = Number(process.argv[2] || 50);
const styles = (process.argv[3] || 'story,business,mower,auto,passive').split(',');
const all = {};
for (const st of styles) {
  const cnt = {}, mins = [], profit = []; let fail = 0, openSum = 0, closeOnly = 0;
  for (let seed = 1; seed <= N; seed++) {
    const r = play(seed, st);
    // v3.8：途中で決まる「続けられなくなる」に加え、赤字で1年を終えたもの（選べるのは続けられなくなるだけ）も数える
    if (r.fail || r.s.money < 0) fail++; else if (!r.open.length) closeOnly++;
    r.open.forEach(o => cnt[o] = (cnt[o] || 0) + 1);
    openSum += r.open.length; mins.push(r.minutes); profit.push(r.s.money - 100000);
  }
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  all[st] = { open: +(openSum / N).toFixed(2), fail, closeOnly, cnt, min: Math.round(avg(mins)), profit: Math.round(avg(profit)) };
  console.log(st.padEnd(9), 'open', all[st].open, 'fail', fail, 'closeOnly', closeOnly, 'min', all[st].min, 'profit', all[st].profit, JSON.stringify(cnt));
}
module.exports = all;
