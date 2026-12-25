// 帰省の自動試算：visit.js の行動を自動で選んで遊ぶ。
// 1) 1年目の夏9日で、会える地主・頼める協力者・刈れる区画の数を数える（全部は回れないことを確かめる）
// 2) 帰省を visit.js で遊び、遠隔は sim.js と同じ「選んで受ける」で1年を通す
global.AZ = require('../src/core.js');
global.WORLD = require('../src/world.js');
const V = require('../src/visit.js'); global.VISIT = V;
const STORY = require('../src/story.js');
const AZ = global.AZ, W = global.WORLD;
const C = AZ.CONFIG;

const STYLES = {
  story: { gear: 'repair', story: 60, req: 18, owner: 20, clue: 5, talk: 10, help: 10, mowC: 1 / 3, mowN: 1 / 8, clean: 12, office: 20, reserve: 25 },
  balanced: { gear: 'repair', story: 15, req: 6, owner: 30, clue: 8, talk: 8, help: 15, mowC: 1 / 3, mowN: 1 / 6, clean: 12, office: 20, reserve: 25 },
  mower: { gear: 'buy', story: 5, req: 2, owner: 15, clue: 3, talk: 4, help: 6, mowC: 1 / 1.5, mowN: 1 / 3, clean: 6, office: 10, reserve: 25 },
  social: { gear: 'none', story: 30, req: 12, owner: 40, clue: 12, talk: 12, help: 22, mowC: 1 / 6, mowN: 1 / 12, clean: 15, office: 20, reserve: 25 },
};

function valueOf(s, a, w) {
  const p = typeof a.arg === 'number' ? AZ.parcel(s, a.arg) : null;
  switch (a.id) {
    case 'visitOwner': return p.status === 'none' || p.status === 'self' ? w.owner : w.owner / 3;
    case 'talkOwner': return p.status === 'contract' ? 4 : 1;
    case 'inquire': return w.clue;
    case 'talk': return s.rel[a.arg] < 60 ? w.talk : 2;
    case 'chat': { if (a.mark === '!') return w.story; if (a.mark === '?') return w.req; const g = STORY.st(s); return g.talked[a.arg] === s.visit.id + ':' + s.visit.day ? 0 : STORY.relOf(s, a.arg) < 60 ? w.talk * 0.6 : 1; }
    case 'phone': return w.story;
    case 'help': return s.rel[a.arg] < 60 ? w.help : 1;
    case 'mow': { if (p.grass < 30) return 0; return p.status === 'contract' ? p.grass * w.mowC : (p.met || p.known) ? p.grass * w.mowN : p.grass * w.mowN / 2; }
    case 'clean': return w.clean;
    case 'office': return w.office;
    case 'officeStart': return 0;
    case 'reserve': return w.reserve;
    case 'rent': return 0;
    case 'buy': case 'sharpen': case 'blade': return 0;
    case 'member': return 0;
    case 'tea': return s.vs.stamina < 75 ? 50 : 0;
    case 'nap': return s.vs.stamina < 35 && s.vs.time < 540 ? 20 : 0;
    case 'detour': return s.vs.stamina < 50 ? 3 : 0.5;
  }
  return 0;
}
// すべての場所を見渡して、価値÷時間が最も高い行動を選ぶ
function bestMove(s, w) {
  const v = s.vs, here = v.loc;
  const locs = W.PLACES.map(p => p.id).concat(s.parcels.map(p => p.id));
  let best = null;
  for (const loc of locs) {
    if (loc === 'town' && !V.dayInfo(s).office) continue;
    const walk = W.walkMinutes(here, loc);
    v.loc = loc; const acts = V.actions(s); v.loc = here;
    for (const a of acts) {
      const val = valueOf(s, a, w); if (val <= 0) continue;
      const cost = walk + a.min + 5;
      if (!V.canSpend(s, walk + a.min, a.st + walk / 10).ok) continue;
      const score = val / cost;
      if (!best || score > best.score) best = { loc, a, score };
    }
  }
  return best;
}
function endDayAuto(s) { if (V.isLastNight(s)) lastNight(s); V.autoRaise(s); V.endDay(s); }
// 道具の方針：none=鎌だけ／repair=父の刈払機を直す／buy=新しく買う／rent=毎日借りる
const BOUGHT = {};
function gearPolicy(s, mode, key) {
  if (mode === 'none' || s.vs.time > 120) return;
  const day = s.visit.id + s.visit.day; if (BOUGHT[key] === day) return;
  const g = V.gear(s), list = [];
  if (!g.cutter) { if (mode === 'repair' && g.oldFound) list.push('repair'); if (mode === 'buy') list.push('buyCutter'); if (mode === 'rent') list.push('rentCutter'); }
  const willHave = g.cutter || list.length;
  if (willHave && g.stock.fuel < 2) list.push('fuel', 'fuel');
  const c = V.cutterNow(s); if (c && c.sharp < 50 && !g.stock.blade) list.push('blade');
  if (!list.length) return;
  BOUGHT[key] = day;
  if (!V.moveTo(s, 'town').ok) return;
  for (const id of list) V.act(s, 'buy', id);
  const c2 = V.cutterNow(s); if (c2 && c2.sharp < 80 && g.stock.blade) V.act(s, 'blade', null);
}
function playVisitAuto(s, style) {
  const w = STYLES[style];
  V.begin(s);
  let guard = 0; const key = Math.random();
  while (s.mode === 'visit' && guard++ < 2000) {
    gearPolicy(s, w.gear, key);
    // 出来事：時刻が近ければ出る
    const ev = V.pendingEvents(s).find(e => V.canJoin(s, e) && e.time - s.vs.time <= 60);
    if (ev) { V.joinEvent(s, ev.id); continue; }
    const nextEv = V.pendingEvents(s).filter(e => V.canJoin(s, e)).sort((a, b) => a.time - b.time)[0];
    const m = bestMove(s, w);
    if (m && (!nextEv || s.vs.time + W.walkMinutes(s.vs.loc, m.loc) + m.a.min <= nextEv.time + 20)) {
      if (m.loc !== s.vs.loc) { const r = V.moveTo(s, m.loc); if (!r.ok) { endDayAuto(s); continue; } }
      if (m.a.id === 'mow' && AZ.def(m.a.arg).size === 'L' && AZ.def(m.a.arg).machine && s.rel.share >= C.REL.work && !s.visit.rentToday && style !== 'social') AZ.rentMachine(s);
      const r = V.act(s, m.a.id, m.a.arg); if (!r.ok) { endDayAuto(s); continue; }
      const pd = STORY.st(s).pending;
      if (pd) { const c = pd.request ? (w.req >= 6 && V.act(s, 'choose', 'accept').ok ? null : 'decline') : (r.talk && r.talk.choices ? r.talk.choices[(s.seed + STORY.st(s).done.length) % r.talk.choices.length].id : 'decline'); if (c) V.act(s, 'choose', c); if (STORY.st(s).pending) V.act(s, 'choose', 'decline'); }
      continue;
    }
    if (nextEv) { V.joinEvent(s, nextEv.id); continue; }
    endDayAuto(s);
  }
}
function lastNight(s) {
  if (!s.windowOpen) AZ.openWindow(s, 1.0);
  if (!s.windowOpen) return;
  for (const p of s.parcels) {
    if (!p.consulted || p.status === 'contract' || p.exit) continue;
    const typ = AZ.def(p.id).type;
    if (typ === 'free' && AZ.exitEligible(s, p.id, 'refer')) { AZ.startExit(s, p.id, 'refer'); continue; }
    if (typ === 'free' && AZ.exitEligible(s, p.id, 'convert')) { AZ.startExit(s, p.id, 'convert'); continue; }
    if (typ === 'free') continue;
    if (AZ.canPropose(s, p.id).ok) AZ.propose(s, p.id, C.TYPES[typ].pref);
  }
}

// ── 1) 1年目の夏9日の数え上げ ──
const rows = [];
for (const style of Object.keys(STYLES)) {
  const agg = { met: 0, known: 0, work: 0, mowed: 0, gathering: 0, festival: 0, contracts: 0, minLeft: 0, stamina0: 0 };
  const N = 50;
  for (let i = 1; i <= N; i++) {
    const s = AZ.newGame(i * 31);
    playVisitAuto(s, style);
    agg.met += s.parcels.filter(p => p.met).length;
    agg.known += s.parcels.filter(p => p.known).length;
    agg.work += Object.keys(s.rel).filter(c => s.rel[c] >= C.REL.work).length;
    agg.mowed += new Set(s.vs.diary.flatMap(d => d.entries.filter(e => e.kind === 'mow').map(e => e.pid))).size;
    agg.gathering += s.vs.events.gathering === 'joined' ? 1 : 0;
    agg.contracts += s.parcels.filter(p => p.status === 'contract').length;
  }
  Object.keys(agg).forEach(k => agg[k] = +(agg[k] / N).toFixed(1));
  rows.push(Object.assign({ style }, agg));
}
console.log('1年目の夏9日（50回の平均）');
console.table(rows.map(r => ({ 遊び方: r.style, 会った地主: r.met, 分かった地主: r.known, 頼める協力者: r.work, 刈った区画: r.mowed, 一斉草刈り: r.gathering, 契約: r.contracts })));

// ── 2) 1年を通す ──
const SIM = require('./sim-lib.js');
const year = [];
for (const style of Object.keys(STYLES)) for (const vp of ['none', 'newyear', 'both']) {
  const rs = [];
  for (let i = 1; i <= 50; i++) {
    const s = AZ.newGame(i * 7919);
    let g = 0;
    while (!s.over && g++ < 200) {
      if (s.mode === 'visitPending') playVisitAuto(s, style);
      else {
        if (style === 'story' && (STORY.flag(s, 'young_promise') || STORY.flag(s, 'young_trust')) && s.stats.jobsBy.young < 7) for (const p of s.parcels.filter(q => q.status === 'contract' && q.grass >= 35)) { if (!AZ.assign(s, p.id, 'young').ok) break; }
        SIM.remoteTurn(s, 'ideal', SIM.VISIT_PATTERNS[vp]);
      }
    }
    rs.push(s.result);
    const opts = s.ending === 'fail' ? [] : STORY.endingOptions(s).filter(o => o.ok && o.id !== 'close').map(o => o.id);
    if (s.ending === 'fail') opts.push('fail');
    rs[rs.length - 1].open = opts;
  }
  const avg = k => rs.reduce((a, r) => a + r[k], 0) / rs.length;
  const ends = rs.reduce((a, r) => (a[r.ending] = (a[r.ending] || 0) + 1, a), {});
  const reach = {}; rs.forEach(r => r.open.forEach(o => reach[o] = (reach[o] || 0) + 1));
  year.push({ 遊び方: style, 帰省: vp, 選べる道: +(rs.reduce((a, r) => a + r.open.length, 0) / rs.length).toFixed(1), 届いた道: Object.entries(reach).map(([k, n]) => `${k}${n}`).join(' '), 収支: Math.round(avg('profit')), 緑: +(avg('green') * 100).toFixed(1), 契約: +avg('maxContracts').toFixed(1), 信頼: Math.round(rs.reduce((a, r) => a + r.rep, 0) / rs.length) });
}
console.log('帰省をvisit.jsで遊んだ1年（遠隔は「選んで受ける」、50回の平均）');
console.table(year);
