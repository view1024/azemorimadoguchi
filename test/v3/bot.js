// v3 の自動プレイ（試算用）。遊び方：story（物語重視）／business（経営重視）／mower（草刈り重視）／auto（おまかせ）／passive（何もしない）
const L = require('./load.js');
const { AZ, W, S, V, P } = L;

// 遊び方ごとの、物語の選択肢の好み
const PICK = {
  story: { father1: 'help', father3: 'entrust', coop2: 'yes', coop4: 'give', senpai2: 'listen', senpai4: 'partner', young2: 'promise', young4: 'trust', shop2: 'yes', clerk2: 'partner', fam3: 'talk' },
  business: { father1: 'vendor', father3: 'entrust', coop2: 'yes', coop4: 'no', senpai4: 'client', young2: 'promise', young4: 'trust', shop2: 'yes', clerk2: 'partner', fam3: 'not' },
  mower: { father1: 'help', father3: 'entrust', coop2: 'no', coop4: 'give', senpai4: 'partner', young2: 'care', young4: 'wait', shop2: 'yes', clerk2: 'rival', fam3: 'talk' },
  auto: {}, passive: {}, careless: { coop4: 'give', young4: 'trust', fam3: 'talk' },
};
function T(st, taps, lines, sec) { st.taps += taps || 0; st.lines += lines || 0; st.sec += (taps || 0) * 2.2 + (lines || 0) * 2.6 + (sec || 0); }

let RND = null;   // 網羅の確認用：RANDPICK=1 のとき選択肢をでたらめに選ぶ
function chooseFor(style, chId, choices) {
  if (RND) return choices[Math.floor(RND() * choices.length)].id;
  const want = PICK[style][chId];
  if (want && choices.some(c => c.id === want)) return want;
  return choices[0].id;
}
function doTalk(s, st, style, t) {
  if (!t) return;
  T(st, 1, t.lines ? t.lines.length : 1);
  if (t.choices) {
    const g = S.st(s);
    const id = t.kind === 'request' ? (style === 'story' || style === 'mower' ? 'accept' : 'decline') : chooseFor(style, t.chapter, t.choices);
    let r = V.act(s, 'choose', id);
    if (!r.ok) r = V.act(s, 'choose', t.choices[t.choices.length - 1].id);
    if (!r.ok && g.pending) g.pending = null;
    T(st, 1, 0);
  }
}
function go(s, st, to) { const r = V.moveTo(s, to); if (r.ok) T(st, 2, 0); return r.ok; }

function visitDay(s, st, style) {
  const v = s.vs, rnd = AZ.mulberry32(s.seed * 97 + s.visit.day * 13 + s.visit.id.length)();
  T(st, 1, 2);  // 朝のカード
  // 1) 決まった出来事
  for (const e of V.pendingEvents(s)) {
    if (style === 'passive' && !e.practice) { V.skipEvent(s, e.id); continue; }
    if (e.practice && e.id === 'practice') { V.practice(s, { quality: 0.9 }, e.id); T(st, 2, 2, 60); continue; }
    if (V.canJoin(s, e) && e.time >= v.time) { /* 時刻まで他のことをしてから */ }
  }
  const joinDue = () => { for (const e of V.pendingEvents(s)) if (e.practice && V.canJoin(s, e) && v.time + 40 >= e.time) { V.practice(s, { quality: 0.9 }, e.id); T(st, 2, 2, 45); } else if (!e.practice && V.canJoin(s, e) && v.time + 40 >= e.time) { if (style === 'passive') { V.skipEvent(s, e.id); continue; } V.joinEvent(s, e.id); T(st, 2, 2); } };
  joinDue();
  // 2) 道具
  const g = V.gear(s);
  const wantTool = style === 'mower' || style === 'business' || style === 'careless' || (style === 'story' && s.visit.id !== 'summer1');
  if (wantTool && !g.cutter && g.oldFound && s.money > 40000 && v.time < 400) { if (go(s, st, 'town')) { const r = V.act(s, 'tool', 'repair'); if (r.ok) T(st, 2, 1); } }
  if ((style === 'mower' && s.money > 70000 || style === 'careless') && g.cutter !== 'new' && s.visit.id !== 'summer1') { if (go(s, st, 'town')) { V.act(s, 'tool', 'buy'); T(st, 2, 1); } }
  if ((style === 'mower' && s.money > 40000 || style === 'careless') && !g.member && s.rel.share >= 30) { if (go(s, st, 'hall')) { V.act(s, 'tool', 'member'); T(st, 2, 1); } }
  if (!g.cutter && !V.cutterNow(s) && V.yamabaToday(s) && (style === 'mower') && s.money > 20000) { if (go(s, st, 'town')) { V.act(s, 'tool', 'rent'); T(st, 2, 1); } }
  // v3.11：燃料の缶を買い置く（刈払機があり、燃料が満タン2回分を切ったら、町で3缶）
  if (V.cutterNow(s) && V.fuelAvail(s) < V.VCONF.TANK * 2 && s.money > 15000 && v.time < 480 && style !== 'passive') { if (v.loc === 'town' || go(s, st, 'town')) { const n = g.cans <= 3 ? 'can3' : 'can1'; if (V.act(s, 'tool', n).ok) T(st, 2, 1); } }
  joinDue();
  // 3) 山場
  const y = V.yamabaToday(s);
  if (y && style !== 'passive') {
    if (g.sharp.cutter < 60 || g.sharp.kama < 60) { if (go(s, st, 'home')) { V.act(s, 'care', null); T(st, 2, 0); } }
    if (go(s, st, y.pid)) {
      const A = V.actions(s).find(a => a.id === 'yamaba');
      if (A) {
        const q = style === 'mower' ? 0.97 + rnd * 0.03 : style === 'auto' ? 0.9 : 0.88 + rnd * 0.1;
        const hits = style === 'mower' ? (rnd < 0.7 ? 0 : 1) : Math.floor(rnd * 3);
        const res = { minutes: A.min, quality: q, gear: { hits, kamaUsed: A.tool === 'kama', kamaSharp: Math.max(0, g.sharp.kama - 30), cutterSharp: Math.max(0, g.sharp.cutter - 25) } };
        const r = V.act(s, 'yamaba', y.pid, { res, rest: style === 'auto' });
        T(st, 3, 2, style === 'auto' ? 10 : 130);
        st.grades.push(r.grade);
      }
    }
  }
  joinDue();
  // 4) 人と話す（印のある人）
  const talkAll = style === 'story' || style === 'careless' ? 9 : style === 'business' ? 6 : style === 'mower' ? 4 : style === 'auto' ? 4 : 0;
  let talked = 0;
  const order = ['home', 'barn', 'senpai', 'youngh', 'shop', 'shrine', 'town'];
  for (const loc of order) {
    if (talked >= talkAll) break;
    const who = S.peopleAt(s, loc).filter(w => S.nextChapter(s, w) || (style === 'story' && S.hasRequest(s, w)));
    if (!who.length) continue;
    if (loc === 'town' && v.time > 500) continue;
    if (!go(s, st, loc)) continue;
    for (const w of who) { let r = V.act(s, 'chat', w); if (r.ok) { doTalk(s, st, style, r.talk); talked++; } if (r.ok && r.talk.kind === 'chatter' && S.nextChapter(s, w)) { r = V.act(s, 'chat', w); if (r.ok) doTalk(s, st, style, r.talk); } joinDue(); }   // v3.18：最初のひと言（first）のあとに章
  }
  // 5) 持ち主と段取り
  if (style === 'story' || style === 'business' || style === 'mower' || style === 'careless') {
    for (const area of ['houses0', 'houses1', 'houses2']) {
      const place = W.placeOf(area);
      const has = s.parcels.some(p => AZ.def(p.id).area === place.area && V.ownerPresent(s, p.id) && (!s.visit.talked['o' + p.id] || (p.met && AZ.canPropose(s, p.id).ok)));
      if (!has || !go(s, st, area)) continue;
      for (const a of V.actions(s).filter(a => a.id === 'owner')) { const r = V.act(s, 'owner', a.arg); if (r.ok) T(st, 2, 2); }
      for (const a of V.actions(s).filter(a => a.id === 'propose')) { const r = V.act(s, 'propose', a.arg, { plan: AZ.ownerInfo(a.arg).pref }); if (r.ok !== false) T(st, 3, 1); }
      joinDue();
    }
    if (!s.windowOpen) { if (go(s, st, 'home')) { V.act(s, 'open', null); T(st, 2, 1); } }
  }
  // 6) 家族への電話
  if (style !== 'passive') { if (v.time < 640) { /* 夕方まで待つ */ v.time = Math.max(v.time, Math.min(640, V.dayEnd(s) - 20)); } if (go(s, st, 'home')) { const a = V.actions(s).find(x => x.id === 'phone'); if (a) { const r = V.act(s, 'phone', null); if (r.ok) doTalk(s, st, style, r.talk); } } }
  joinDue();
  // 7) さっと刈る（草刈り重視）
  // 7) さっと刈る：契約した区画（協力者に払う分が浮く）
  const nMow = { mower: 2, business: 2, story: 1, auto: 0, passive: 0, careless: 0 }[style];
  for (const p of s.parcels.filter(p => p.status === 'contract' && p.grass >= 25).sort((a, b) => b.grass - a.grass).slice(0, nMow)) { if (go(s, st, p.id)) { const r = V.act(s, 'mow', p.id); if (r.ok) T(st, 2, 1); } }
  // 夜
  V.autoRaise(s);
  T(st, 1, 1);
  return V.endDay(s);
}

function phoneNight(s, st, style) {
  const cur = P.open(s); if (!cur) return;
  T(st, 2, 3, 6);
  // v3.8：HEED=1 のとき、おまかせの人も「赤字の電話の夜」に父の三つの手を聞いてからは、手間を惜しまない返事をする
  if (cur.warnBroke) s._heed = true;
  const heed = process.env.HEED === '1' && s._heed;
  for (const c of cur.cases) {
    let id;
    if (style === 'passive') id = c.choices[c.choices.length - 1].id;
    else if (c.type === 'open') id = 'open';
    else if (c.type === 'story') id = chooseFor(style, c.chapter, c.choices);
    else if (c.type === 'consult') id = 'accept';
    else if (c.type === 'boar') { const area = AZ.def(c.pid).area, hit = s.parcels.some(q => q.status === 'contract' && AZ.def(q.id).area === area); const cull = c.choices.some(x => x.id === 'cull'); id = style === 'mower' && hit ? 'mow' : style === 'auto' || style === 'careless' ? 'wait' : cull ? 'cull' : hit ? 'fence' : 'wait'; }
    else if (c.type === 'exit') id = c.choices.some(x => x.id === 'lend') && style !== 'auto' ? 'lend' : style === 'careless' ? c.choices[0].id : 'later';
    else if (c.type === 'short') id = style === 'careless' ? 'trip' : style === 'auto' && !heed ? 'giveup' : 'extra';
    else if (c.type === 'complaint') id = style === 'auto' && !heed ? 'tell' : 'fix';
    else if (c.type === 'rain') id = style === 'auto' && !heed ? 'wait' : 'extra';
    else if (c.type === 'survey' || c.type === 'kankoku') id = style === 'business' || style === 'auto' ? 'wait' : 'help';   // 経営重視は荒れた田を抱えない
    else if (c.type === 'price') id = style === 'business' ? 'up' : style === 'careless' ? 'down' : 'keep';
    else if (c.type === 'community') id = style === 'story' || style === 'careless' ? 'send' : style === 'business' ? 'donate' : 'skip';
    else id = c.choices[0].id;
    let r = P.answer(s, c.id, id, { plan: c.plans ? AZ.ownerInfo(c.pid).pref : undefined });   // 相談の電話では望みが分かる
    if (!r.ok) r = P.answer(s, c.id, c.choices[c.choices.length - 1].id);
    T(st, 2, 2, 8);
  }
  // v3.1：こちらから電話して持ちかける（望みが分かっている持ち主に、望みの種類で。断られた理由がそのままなら掛けない）
  if (style === 'business' || style === 'story' || style === 'mower') {
    for (const pid of P.callTargets(s)) {
      if (P.callLeft(s) <= 0) break;
      const q = AZ.parcel(s, pid); if (!q.wishKnown) continue;
      const pref = AZ.ownerInfo(pid).pref; if (!AZ.judge(s, pid, pref, s.priceMul).ok && q.reject) continue;
      P.call(s, pid, pref); T(st, 2, 2, 8);
    }
  }
  if (cur.night.decide) {
    const v = cur.night.decide;
    const goV = style === 'passive' ? false : style === 'business' ? v === 'gw' : style === 'auto' ? v === 'newyear' : true;
    P.decide(s, goV);
  }
  T(st, 2, 6, 6);   // 帳簿と予告
  return P.finish(s);
}

function play(seed, style) {
  RND = process.env.RANDPICK ? L.AZ.mulberry32(seed * 7717 + 13) : null;
  const s = AZ.newGame(seed);
  const st = { taps: 0, lines: 0, sec: 60, grades: [], days: 0 };
  T(st, 3, 12);   // はじまり
  for (let guard = 0; guard < 200 && s.mode !== 'end'; guard++) {
    if (s.mode === 'visitPending') { V.begin(s); continue; }
    if (s.mode === 'visit') { visitDay(s, st, style); st.days++; continue; }
    if (s.mode === 'remote') { if (P.due(s)) phoneNight(s, st, style); else P.runBlock(s); continue; }
  }
  const opts = s.ending === 'fail' ? [] : S.endingOptions(s);
  const open = opts.filter(o => o.ok && o.id !== 'close' && o.id !== 'fail').map(o => o.id);
  if (opts.some(o => o.id === 'fail')) s.ending = 'fail';
  T(st, 3, 10);
  return { s, st, open, fail: s.ending === 'fail', minutes: st.sec / 60 };
}
module.exports = { play, phoneNight, doTalk };
if (require.main === module) {
  const r = play(Number(process.argv[2] || 1), process.argv[3] || 'story');
  console.log(r.open, r.fail, Math.round(r.minutes), r.st, r.s.money, r.s.rep, r.s.parcels.filter(p => p.status === 'contract').length, r.s.visitsDone);
}
