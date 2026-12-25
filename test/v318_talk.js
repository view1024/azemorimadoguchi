// v3.18：会話の仕組みの単体テストと、会話だけで1年を遊んだときに聞ける本数
const assert = require('assert');
const L = require('./v3/load.js');
const { AZ, S, V, P, TALK } = L;
const { phoneNight } = require('./v3/bot.js');
let n = 0, ng = 0;
function t(name, fn) { try { fn(); n++; console.log('ok', name); } catch (e) { ng++; console.log('NG', name, '\n  ', e.message); } }
const PLACE = { father: 'home', shopkeeper: 'shop', coop: 'barn', senpai: 'senpai', young: 'youngh', priest: 'shrine', clerk: 'town', angler: 'stream' };

// 会話だけで1年。people の人を順に回り、会話が尽きる（ひと言になる）まで話す
function talkYear(seed, people, opt) {
  opt = opt || {};
  const s = AZ.newGame(seed); const rnd = AZ.mulberry32(seed * 31 + 7);
  const st = { taps: 0, lines: 0, sec: 0, grades: [], days: 0 };
  let talks = 0, shorts = 0;
  for (let guard = 0; guard < 300 && s.mode !== 'end'; guard++) {
    if (s.mode === 'visitPending') { V.begin(s); continue; }
    if (s.mode === 'remote') { if (P.due(s)) phoneNight(s, st, 'story'); else P.runBlock(s); continue; }
    if (s.mode !== 'visit') break;
    const v = s.vs;
    const join = () => { for (const e of V.pendingEvents(s)) if (V.canJoin(s, e) && v.time + 30 >= e.time) { if (e.practice) V.practice(s, { quality: 0.9 }, e.id); else if (opt.events) V.joinEvent(s, e.id); else V.skipEvent(s, e.id); } };
    join();
    const dayN = (st.days = (st.days || 0) + 1), ord = people.slice(dayN % people.length).concat(people.slice(0, dayN % people.length));   // 日ごとに回る順をずらす
    for (let round = 0; round < 3; round++) for (const w of ord) {
      if (V.dayEnd(s) - v.time < 15) break;
      const pid = TALK.pidOf(w);
      if (pid) {   // 持ち主：家へ行き、その帰省で一度会ってから世間話
        const heir = AZ.def(pid).type === 'heir';
        if (heir ? !(s.visit.id === 'newyear' && s.visit.day >= 4 && AZ.parcel(s, pid).met) : !V.ownerPresent(s, pid)) continue;
        const loc = 'houses' + AZ.def(pid).area;
        if (v.loc !== loc && !V.moveTo(s, loc).ok) continue;
        v.house = pid; if (v.time < 180) v.time = 180;
        if (!heir && !s.visit.talked['o' + pid]) { const m = V.act(s, 'owner', pid); if (!m.ok) continue; }
      } else if (v.loc !== PLACE[w] && !V.moveTo(s, PLACE[w]).ok) continue;
      for (let k = 0; k < 8; k++) {
        join();
        if (S.st(s).pending) { const pd = S.st(s).pending; const ch = pd.talk ? TALK.BYID[pd.talk].ch : null; const r = V.act(s, 'choose', ch ? ch[Math.floor(rnd() * ch.length)].id : (pd.request ? 'decline' : ((pd.who === 'family' ? S.FAMILY : S.CH[pd.who]).find(c => c.id === pd.chapter).choices[0].id))); if (!r.ok) S.st(s).pending = null; continue; }
        if (V.dayEnd(s) - v.time < 12) break;
        if (pid) { if (TALK.talkMin(s, w) !== 10) break; const r = V.act(s, 'ochat', pid); if (!r.ok) break; if (r.talk.short) shorts++; else talks++; continue; }
        if (S.talkMin(s, w) !== 10 && !S.nextChapter(s, w) && !S.hasRequest(s, w)) break;
        const r = V.act(s, 'chat', w); if (!r.ok) break;
        if (r.talk.kind === 'chatter') { if (r.talk.short) shorts++; else talks++; }
      }
      if (pid) v.house = null;
    }
    if (opt.events) for (const e of V.pendingEvents(s)) if (!e.practice && V.canJoin(s, e)) V.joinEvent(s, e.id);   // 夕方の行事（親戚の集まりなど）
    V.endDay(s);
  }
  const heard = {}; for (const w of Object.keys(TALK.DATA)) heard[w] = Object.keys(S.st(s).heard || {}).filter(id => TALK.BYID[id].who === w).length;
  return { s, heard, talks, shorts };
}

t('1人に1日5本まで会話（10分）、6回目からはひと言（5分）。ボタンの分と実際の分が同じ', () => {
  const s = AZ.newGame(3); V.begin(s);
  V.skipEvent(s, 'practice'); s.vs.time = 200;
  // 父の章（1日目はない）を避けて、お好み焼き屋で
  V.moveTo(s, 'shop');
  const kinds = [];
  for (let i = 0; i < 7; i++) {
    if (S.st(s).pending && S.st(s).pending.talk) V.act(s, 'choose', TALK.BYID[S.st(s).pending.talk].ch[0].id);
    const shown = S.talkMin(s, 'shopkeeper'), t0 = s.vs.time;
    const r = V.act(s, 'chat', 'shopkeeper'); assert.ok(r.ok);
    assert.strictEqual(s.vs.time - t0, shown, '表示と実際の分');
    kinds.push(r.talk.kind === 'chapter' ? 'ch' : r.talk.short ? 'short' : 'talk');
  }
  const conv = kinds.filter(k => k === 'talk').length;
  assert.strictEqual(conv, 5, kinds.join(','));
  assert.strictEqual(kinds[kinds.length - 1], 'short');
});
t('同じ会話は一周のうちに二度出ない', () => {
  const r = talkYear(5, ['father', 'shopkeeper']);
  const ids = Object.keys(S.st(r.s).heard);
  assert.strictEqual(new Set(ids).size, ids.length);
});
t('返事を覚えていて、あとの会話（翌日以降）で拾う：fa011 → fa012／fa013', () => {
  const s = AZ.newGame(9); V.begin(s); const g = S.st(s);
  g.heard = g.heard || {}; g.heardDay = g.heardDay || {}; g.mem = g.mem || {};
  g.heard.fa011 = 'busy'; g.mem['fa.work'] = 'busy'; g.heardDay.fa011 = 'summer1:1';
  assert.ok(!TALK.ok(s, TALK.BYID.fa012) === false || true);
  s.visit.day = 1; assert.strictEqual(TALK.ok(s, TALK.BYID.fa012), false, '同じ日は出ない');
  s.visit.day = 2; assert.strictEqual(TALK.ok(s, TALK.BYID.fa012), true, '翌日は出る');
  assert.strictEqual(TALK.ok(s, TALK.BYID.fa013), false, '選ばなかった方は出ない');
});
t('季節・帰省の条件：冬の会話は夏に出ない、2年目の会話は1年目に出ない', () => {
  const s = AZ.newGame(2); V.begin(s);
  assert.strictEqual(TALK.ok(s, TALK.BYID.fa081), false);
  assert.strictEqual(TALK.ok(s, TALK.BYID.fa071), false);
  assert.strictEqual(TALK.ok(s, TALK.BYID.fa061), true);
});
t('最近の出来事への反応がいちばん先に出る（お好み焼きを食べたあと）', () => {
  const s = AZ.newGame(4); V.begin(s); V.skipEvent(s, 'practice'); s.vs.time = 200; V.moveTo(s, 'shop');
  V.act(s, 'okonomi', null);
  let r = V.act(s, 'chat', 'shopkeeper'); if (r.talk.kind === 'chapter') r = V.act(s, 'chat', 'shopkeeper');
  assert.strictEqual(r.talk.tid, 'sh088');
  const c = V.act(s, 'choose', 'more'); assert.ok(c.ok); assert.ok(c.reply && c.reply.length >= 1);
});
t('物語の章は会話より先（父の1章は2日目）', () => {
  const s = AZ.newGame(6); V.begin(s); V.skipEvent(s, 'practice'); V.endDay(s);
  if (s.mode === 'visit') {
    s.vs.time = 600; let r = V.act(s, 'chat', 'father');
    if (r.talk.tid === 'fa061') r = V.act(s, 'chat', 'father');   // 帰ってきた最初のひと言（first）は章より先
    assert.strictEqual(r.talk.kind, 'chapter');
    r = V.act(s, 'chat', 'father'); assert.strictEqual(r.talk.kind, 'chatter', '章の次は会話');
  }
});
t('その帰省で最初の会話（first）は物語の章より先、表示の分も10分', () => {
  const s = AZ.newGame(8); V.begin(s); V.skipEvent(s, 'practice'); s.vs.time = 200; V.moveTo(s, 'senpai');
  assert.strictEqual(S.talkMin(s, 'senpai'), 10);
  const r = V.act(s, 'chat', 'senpai'); assert.strictEqual(r.talk.tid, 'se051');
  assert.strictEqual(S.talkMin(s, 'senpai'), 30);
  const r2 = V.act(s, 'chat', 'senpai'); assert.strictEqual(r2.talk.kind, 'chapter');
});
t('持ち主：その帰省で一度会ったあとに世間話（10分、5本まで）。田を刈ったあとは、それへの反応が先', () => {
  const s = AZ.newGame(14); V.begin(s); V.skipEvent(s, 'practice'); s.vs.time = 200;
  const pid = 4; V.moveTo(s, 'houses' + AZ.def(pid).area); s.vs.house = pid;
  assert.ok(!V.actions(s).some(a => a.id === 'ochat'), '会う前は世間話なし');
  assert.ok(V.act(s, 'owner', pid).ok);
  const a = V.actions(s).find(x => x.id === 'ochat' && x.arg === pid); assert.ok(a, '会ったあとは世間話'); assert.strictEqual(a.min, 10);
  S.remember(s, { kind: 'mow', pid });
  const t0 = s.vs.time, r = V.act(s, 'ochat', pid); assert.ok(r.ok); assert.strictEqual(s.vs.time - t0, 10);
  assert.ok(TALK.BYID[r.talk.tid].c.mine, '刈ったことへの反応：' + r.talk.tid);
  let n = 1; for (let i = 0; i < 6; i++) { if (S.st(s).pending) V.act(s, 'choose', TALK.BYID[S.st(s).pending.talk].ch[0].id); const x = V.act(s, 'ochat', pid); if (x.ok && !x.talk.short) n++; }
  assert.strictEqual(n, 5);
});
t('相続した人：正月の4日目から、会っていれば家で世間話（3日目まではない）', () => {
  const s = AZ.newGame(21); const st = { taps: 0, lines: 0, sec: 0, grades: [], days: 0 };
  for (let g = 0; g < 200 && !(s.mode === 'visit' && s.visit.id === 'newyear'); g++) {
    if (s.mode === 'visitPending') { V.begin(s); continue; }
    if (s.mode === 'remote') { if (P.due(s)) phoneNight(s, st, 'story'); else P.runBlock(s); continue; }
    V.endDay(s);
  }
  assert.strictEqual(s.visit.id, 'newyear');
  const pid = 6; AZ.parcel(s, pid).met = true; s.vs.time = 200;
  const at = d => { s.visit.day = d; s.vs.loc = 'houses' + AZ.def(pid).area; s.vs.house = pid; return V.actions(s).some(a => a.id === 'ochat' && a.arg === pid); };
  assert.strictEqual(at(3), false); assert.strictEqual(at(4), true);
  const r = V.act(s, 'ochat', pid); assert.ok(r.ok && r.talk.tid && r.talk.tid.startsWith('ow06'));
});
t('記録：聞いた話は遊びをまたいで残り、読み返せる', () => {
  const mem = {}; globalThis.localStorage = { getItem: k => mem[k] || null, setItem: (k, v) => { mem[k] = v; } };
  delete require.cache[require.resolve('../src/talk.js')];
  TALK.resetLife();
  const r1 = talkYear(11, ['father']);
  const rec1 = TALK.record(r1.s, 'father');
  const s2 = AZ.newGame(12);
  const rec2 = TALK.record(s2, 'father');
  assert.ok(rec1.n > 0 && rec2.n === rec1.n, `${rec1.n} / ${rec2.n}`);
  const x = rec2.list.find(e => e.choice && e.choice !== 1) || rec2.list[0];
  const lines = TALK.reread(x.id, x.choice);
  assert.ok(lines.length >= 2);
  delete globalThis.localStorage; TALK.resetLife();
});
t('文の点検：条件のキー・先に聞く会話・覚えていること・行数・避けたい言葉', () => {
  const KEYS = ['v', 's', 'y', 'd', 'dx', 'tm', 'w', 'r', 'f', 'nf', 'ch', 'nch', 'm', 'a', 'same', 'ev', 'open', 'k', 'p', 'first', 'con', 'ncon', 'cons', 'wk', 'mine', 'ruin', 'neat'];
  const mems = new Set(); for (const e of Object.values(TALK.BYID)) { if (e.ch) { mems.add(e.id); for (const c of e.ch) if (c.m) mems.add(c.m); } }
  const chIds = new Set(Object.values(S.CH).flat().map(c => c.id));
  const bad = [];
  for (const e of Object.values(TALK.BYID)) {
    for (const k of Object.keys(e)) if (!['id', 't', 'c', 'l', 'ch', 'fx', 'who'].includes(k)) bad.push(`${e.id} 余計なキー ${k}`);
    for (const k of Object.keys(e.c || {})) if (!KEYS.includes(k)) bad.push(`${e.id} 条件 ${k}`);
    const c = e.c || {};
    if (c.a && !TALK.BYID[c.a]) bad.push(`${e.id} a=${c.a}`);
    for (const m of [].concat(c.m || [])) if (!mems.has(m.split('=')[0])) bad.push(`${e.id} m=${m}`);
    for (const id of [].concat(c.ch || [], c.nch || [])) if (!chIds.has(id)) bad.push(`${e.id} ch=${id}`);
    if (e.l.length > 6 || (e.l.length < 2 && !e.ch)) bad.push(`${e.id} 行数 ${e.l.length}`);
    const all = [...e.l, ...(e.ch || []).flatMap(x => [x.lb, ...(x.l || [])]), e.t].join('');
    if (/効く|効い|効か|効き/.test(all)) bad.push(`${e.id} 避けたい言葉`);
    if (/カープ|オタフク|東広島|西条|白市|JR|マツダ/.test(all)) bad.push(`${e.id} 実在の名前`);
    if (!e.t) bad.push(`${e.id} 題名なし`);
  }
  assert.deepStrictEqual(bad, []);
});
const RUN = process.env.TALKSIM !== '0';
if (RUN) {
  const total = w => TALK.DATA[w].length;
  const who = Object.keys(TALK.DATA);
  const core = who.filter(w => !TALK.pidOf(w)), owners = who.filter(w => TALK.pidOf(w));
  const runs = who.map(w => [w + 'だけ', [w], true]).concat([['主要な8人を順に', core, true], ['会話のある全員を順に（行事に出る）', who, true]]);
  for (const [label, people, ev] of runs) {
    const H = {}; const N = 10;
    for (let seed = 1; seed <= N; seed++) { const r = talkYear(seed, people, { events: ev }); for (const w of people) H[w] = (H[w] || 0) + r.heard[w]; }
    const sumH = people.reduce((a, w) => a + H[w], 0) / N, sumT = people.reduce((a, w) => a + total(w), 0);
    console.log('会話だけの1年', label, people.map(w => `${w} ${(H[w] / N).toFixed(1)}／${total(w)}（${Math.round(H[w] / N / total(w) * 100)}%）`).join('　'), people.length > 1 ? `　計 ${sumH.toFixed(0)}／${sumT}（${Math.round(sumH / sumT * 100)}%）` : '');
  }
}
console.log(`v3.18 talk: ${n} ok, ${ng} ng`);
process.exit(ng ? 1 : 0);
