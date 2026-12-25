// 自動試算：帰省の仕方4通り × 経営の仕方4通り × 各100回
// 帰省の部は段階1で visit.js に置き換わる。ここでは「1日600分の持ち時間」で行動を選ぶ簡易モデルで試算する。
const AZ = require('../src/core.js');
const C = AZ.CONFIG;
const N = +(process.argv[2] || 100);

const VISIT_PATTERNS = { none: [], newyear: ['newyear'], gw: ['gw'], both: ['newyear', 'gw'] };
const AREA_WALK = 30;

// ───────── 帰省の簡易モデル ─────────
function playVisit(s, st) {
  const v = s.visit;
  const parcels = s.parcels;
  const dayPlan = () => ({ min: 600 });
  while (s.mode === 'visit') {
    const day = s.visit.day, id = s.visit.id;
    const d = dayPlan();
    const use = m => { if (d.min < m) return false; d.min -= m; return true; };
    // 決まった出来事
    if (id === 'summer1' && day === 2) { AZ.gathering(s, st !== 'skipper'); d.min -= 180; }
    if (id === 'summer2' && day === 1) { AZ.gathering(s, true); d.min -= 180; }
    if (id === 'summer1' && day === 3) { [1, 12].forEach(pid => AZ.meetOwner(s, pid)); d.min -= 120; }
    if (id === 'summer1' && day === 5) { AZ.meetYoung(s); AZ.addRep(s, C.TRUST.event); d.min -= 180; }
    if (id === 'summer1' && day === 6) { parcels.filter(p => AZ.def(p.id).type === 'heir').forEach(p => AZ.addClue(s, p.id, 1, 'grave')); d.min -= 120; }
    if (id === 'newyear' && day === 3) { AZ.addRep(s, C.TRUST.event); d.min -= 180; }
    if (id === 'newyear' && day === 5) { AZ.newYearHeirs(s); d.min -= 240; }
    if (id === 'gw' && day === 2) { AZ.addRel(s, 'coop', C.REL.help); d.min -= 240; }
    if (id === 'gw' && day === 5) { ['coop', 'share', 'senpai', 'young'].forEach(c => AZ.reserveVisit(s, c)); d.min -= 60; }
    // 地区を歩いて見る
    const walkAreas = st === 'passive' ? (day === 1 ? [0] : []) : [0, 1, 2];
    for (const a of walkAreas) { if (!use(AREA_WALK)) break; parcels.filter(p => AZ.def(p.id).area === a).forEach(p => AZ.see(s, p.id)); }
    if (st !== 'passive') {
      // 会える地主に会う
      for (const p of parcels) if (!p.met && AZ.canMeet(s, p.id) && use(30)) AZ.meetOwner(s, p.id);
      // 聞き込み
      for (const p of parcels.filter(q => !q.known && AZ.def(q.id).type !== 'heir')) { if (!use(30)) break; AZ.addClue(s, p.id, s.rep >= C.TRUST.referral ? 2 : 1); }
      // 協力者と話す・手伝う
      for (const c of ['coop', 'share', 'senpai', 'young']) if (use(20)) AZ.visitTalk(s, c);
      const helpTargets = st === 'community' ? ['coop', 'young', 'senpai', 'share'] : st === 'ideal' ? ['coop', 'young', 'share'] : ['coop'];
      for (const c of helpTargets) if ((s.rel[c] < 65) && use(120)) AZ.visitHelp(s, c);
      // 手続き
      for (const p of parcels.filter(q => q.exit && (q.exit.kind === 'lend' || q.exit.kind === 'restore'))) if (use(120)) AZ.procVisit(s, p.id);
      // 自分で刈る：草の多い順
      const mowList = parcels.filter(p => p.status !== 'converted' && p.grass >= 30 && (st === 'community' || p.status === 'contract' || st === 'ideal'))
        .sort((a, b) => b.grass - a.grass);
      for (const p of mowList) {
        const size = AZ.def(p.id).size;
        let m = size === 'S' ? 60 : size === 'M' ? 120 : 180;
        if (size === 'L' && AZ.def(p.id).machine && s.rel.share >= C.REL.work && !s.visit.rentToday && st === 'ideal') { AZ.rentMachine(s); }
        if (size === 'L' && s.visit.rentToday) m = 90;
        if (!use(m)) continue;
        AZ.selfMow(s, p.id, 0.9);
      }
    }
    // 窓口を開く
    if (!s.windowOpen && (id !== 'summer1' || day === s.visit.days)) AZ.openWindow(s, 1.0);
    // 相談に応える
    if (s.windowOpen) proposeAll(s, st);
    if (st === 'ideal' && !s.mechs.member && s.rel.share >= C.REL.work && s.visit.id !== 'summer1') AZ.joinShare(s);
    AZ.visitNextDay(s);
  }
}

const { remoteTurn, proposeAll } = require('./sim-lib.js');
function play(seed, st, patternKey) {
  const pattern = VISIT_PATTERNS[patternKey];
  const s = AZ.newGame(seed);
  let guard = 0;
  while (!s.over && guard++ < 200) {
    if (s.mode === 'visitPending') { AZ.visitStart(s); playVisit(s, st); }
    else if (s.mode === 'remote') remoteTurn(s, st, pattern);
  }
  return s.result;
}

if (process.env.TRACE) {
  const [st, vp, seed] = process.env.TRACE.split(',');
  const pattern = VISIT_PATTERNS[vp]; const s = AZ.newGame(+seed);
  while (!s.over) { if (s.mode === 'visitPending') { AZ.visitStart(s); playVisit(s, st); } else remoteTurn(s, st, pattern); }
  s.log.forEach(l => console.log(l.t, l.kind, l.text));
  console.log(s.result); process.exit(0);
}
const STRATS = ['passive', 'all', 'ideal', 'community'];
const rows = [];
const endings = { continue: 0, select: 0, community: 0, restart: 0, fail: 0 };
for (const st of STRATS) for (const vp of Object.keys(VISIT_PATTERNS)) {
  const rs = []; for (let i = 1; i <= N; i++) rs.push(play(i * 7919 + (+process.env.OFFSET || 0), st, vp));
  const avg = k => rs.reduce((a, r) => a + r[k], 0) / rs.length;
  const ends = rs.reduce((a, r) => (a[r.ending] = (a[r.ending] || 0) + 1, a), {});
  Object.keys(ends).forEach(k => endings[k] += ends[k]);
  rows.push({ st, vp, profit: Math.round(avg('profit')), green: +(avg('green') * 100).toFixed(1), hourly: Math.round(avg('hourly')), contracts: +avg('maxContracts').toFixed(1), complaints: +avg('complaints').toFixed(1), lost: +avg('lostConsults').toFixed(1), travel: Math.round(rs.reduce((a, r) => a + r.other.travel, 0) / rs.length), fees: Math.round(avg('fees')), pay: Math.round(avg('pay')), ends });
}
console.table(rows.map(r => ({ 経営: r.st, 帰省: r.vp, 収支: r.profit, 緑: r.green, 時給: r.hourly, 契約: r.contracts, 苦情: r.complaints, 逃した相談: r.lost, 往復: r.travel, 料金: r.fees, 作業費: r.pay, 結末: JSON.stringify(r.ends) })));
console.log('結末の合計', endings);
// 判定
const reach = Object.values(endings).every(x => x > 0);
const dom = STRATS.map(st => {
  const rr = rows.filter(r => r.st === st);
  const best = rr.slice().sort((a, b) => (b.profit / 1000 + b.green) - (a.profit / 1000 + a.green))[0];
  return { st, best: best.vp };
});
console.log('数字の4つの結末と「続けられなくなる」に届く:', reach);
console.log('経営ごとの最良の帰省（収支千円+緑%で比較）:', dom.map(d => `${d.st}=${d.best}`).join(', '));
require('fs').mkdirSync(__dirname + '/../shots', { recursive: true });
require('fs').writeFileSync(__dirname + '/../shots/sim2.json', JSON.stringify(rows, null, 1));
