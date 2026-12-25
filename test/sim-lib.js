// 試算用の遠隔の遊び方（sim.js と visit-sim.js で共有）
const AZ = require('../src/core.js');
const VISIT_PATTERNS = { none: [], newyear: ['newyear'], gw: ['gw'], both: ['newyear', 'gw'] };
function choosePlan(s, p, st) {
  const ty = AZ.CONFIG.TYPES[AZ.def(p.id).type];
  if (st === 'passive') return 'cut';
  return ty.pref;
}
function proposeAll(s, st) {
  for (const p of s.parcels) {
    if (!p.consulted || p.status === 'contract' || p.exit) continue;
    if (!p.heard) AZ.hear(s, p.id);
    if (!p.heard) continue;
    const typ = AZ.def(p.id).type;
    if (st === 'ideal') {
      if (typ === 'free' && AZ.exitEligible(s, p.id, 'refer')) { AZ.startExit(s, p.id, 'refer'); continue; }
      if (typ === 'free' && AZ.exitEligible(s, p.id, 'convert')) { AZ.startExit(s, p.id, 'convert'); continue; }
    }
    if (st === 'community') {
      if (typ === 'free' && AZ.exitEligible(s, p.id, 'refer')) { AZ.startExit(s, p.id, 'refer'); continue; }
      if (typ === 'seller' && AZ.exitEligible(s, p.id, 'lend')) { AZ.startExit(s, p.id, 'lend'); continue; }
      if (AZ.exitEligible(s, p.id, 'convert')) { AZ.startExit(s, p.id, 'convert'); continue; }
      if (AZ.exitEligible(s, p.id, 'restore')) { AZ.startExit(s, p.id, 'restore'); continue; }
    }
    if (st === 'ideal' && typ === 'free') continue;
    if (AZ.canPropose(s, p.id).ok) AZ.propose(s, p.id, choosePlan(s, p, st));
  }
}

// ───────── 遠隔の1ターン ─────────
function remoteTurn(s, st, pattern) {
  const t = s.turn;
  if (t === 7) AZ.decideVisit(s, 'newyear', pattern.includes('newyear'));
  if (t === 15) AZ.decideVisit(s, 'gw', pattern.includes('gw'));
  if (t === 13 && s.windowOpen) AZ.setPrice(s, 1.0);
  if (st === 'ideal' && t === 1) AZ.buyMech(s, 'template');
  if (st === 'community' && t === 1) AZ.buyMech(s, 'map');
  if (s.trash === 'open') AZ.handleTrash(s, st === 'ideal' || st === 'community');
  if (st === 'ideal' || st === 'community') for (const c of ['coop', 'young']) AZ.reserveRemote(s, c);
  proposeAll(s, st);
  // 見回り
  if (st === 'ideal' || st === 'community') {
    const stale = s.parcels.filter(p => p.status === 'contract' && AZ.seen(s, p.id).age >= 3 && AZ.isSummer(t)).sort((a, b) => AZ.seen(s, b.id).age - AZ.seen(s, a.id).age);
    for (const p of stale.slice(0, 2)) AZ.requestWatch(s, p.id);
    if (st === 'ideal' && s.fatherUses > 0) {
      const proc = s.parcels.find(p => p.exit && (p.exit.kind === 'lend' || p.exit.kind === 'restore') && p.exit.doneAt - t >= 3);
      if (proc) AZ.askFather(s, 'proc', proc.id);
      else if (AZ.monthOf(t) === 6 && AZ.halfOf(t) === 0) AZ.askFather(s, 'area', 2);
    }
  }
  const th = st === 'passive' ? 60 : st === 'community' ? 30 : 40;
  AZ.autoAssign(s, { threshold: th });
  AZ.advance(s);
  AZ.deliver(s, AZ.autoChoices(s, st === 'community'));
}

module.exports = { remoteTurn, proposeAll, VISIT_PATTERNS };
