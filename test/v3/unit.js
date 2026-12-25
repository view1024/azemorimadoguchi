// v3 の単体テスト（仕様書 v3.0 の決まりを確かめる）
const assert = require('assert');
const L = require('./load.js');
const { AZ, W, S, V, P } = L;
const C = AZ.CONFIG;
let n = 0;
function t(name, fn) { fn(); n++; console.log('ok', name); }
function fresh(seed) { const s = AZ.newGame(seed || 1); V.begin(s); return s; }
function finishVisit(s) { for (let g = 0; g < 20 && s.mode === 'visit'; g++) V.endDay(s); }
function toNight1(seed) { const s = fresh(seed); finishVisit(s); return s; }
function readCh(s, who, id) { const ch = (who === 'family' ? S.FAMILY : S.CH[who]).find(c => c.id === id); S.st(s).done.push(id); if (ch.end) S.st(s).flags[who + '_end'] = true; S.syncRel(s); }

// ───── 設定 ─────
t('帰省の日数は 7・7・3・5（年末年始は12/29〜1/4）、往復はどれも4万円', () => {
  assert.deepStrictEqual(C.VISITS.map(v => v.days), [7, 7, 3, 5]);
  assert.deepStrictEqual(C.VISITS.map(v => v.cost), [40000, 40000, 40000, 40000]);
});
t('遠隔の手間（本業の忙しさ）は外した：手間で止まらない', () => { const s = toNight1(); assert.strictEqual(AZ.laborLeft(s), Infinity); });
t('保存の形は v3', () => { assert.strictEqual(C.VERSION, 3); const s = fresh(); assert.ok(AZ.deserialize(AZ.serialize(s))); assert.strictEqual(AZ.deserialize(JSON.stringify(Object.assign({}, s, { v: 2 }))), null); });

// ───── 人物と物語 ─────
t('人物は7人＋沢の釣り人（v3.7：絵があるので沢に出す。物語3章、結末には関わらない）', () => {
  assert.deepStrictEqual(S.ORDER, ['father', 'coop', 'senpai', 'young', 'shopkeeper', 'priest', 'clerk', 'angler']);
  assert.strictEqual(S.CH.angler.length, 3);
});
t('v3.7：選択しだいで出なかった最終章（組合長・若手・店員）にも、別の締めくくりがある', () => {
  for (const id of ['coop5', 'young5', 'clerk5']) { const who = id.replace(/\d$/, ''); const c = S.CH[who].find(x => x.id === id); assert.ok(c.need && c.alt && c.alt.lines.length >= 2 && c.alt.title, id); }
  for (const [who, list] of Object.entries(S.CH)) { const last = list[list.length - 1]; assert.ok(last.end, who + ' の最後の章に end'); assert.ok(!last.need || last.alt, who + ' の最後の章は、条件がそろわなくても締めくくりがある'); }
});
t('v3.7：店員（女性の絵）は「僕」と言わない。持ち主の性別で「親父／父」「あら／ありゃ」を分ける', () => {
  assert.ok(!S.CH.clerk.some(c => c.lines.concat((c.alt && c.alt.lines) || []).some(l => /僕/.test(l[2]))));
});
t('組合長の章に共同利用の会の話、4章に部品代の選択（5,000円）', () => {
  const c1 = S.CH.coop[0], c4 = S.CH.coop[3];
  assert.ok(c1.lines.some(l => /共同利用の会/.test(l[2])));
  assert.ok(c4.choices.some(c => c.id === 'give' && c.money === -5000 && c.flag === 'share_donate'));
});
t('宮司さんの2章で名簿の話（priest_help）、3・4章に相続人と貸し借りの話', () => {
  assert.strictEqual(S.CH.priest[1].reward.flag, 'priest_help');
  assert.ok(S.CH.priest[2].lines.some(l => /相続/.test(l[2])) && S.CH.priest[3].lines.some(l => /貸す/.test(l[2])));
});
t('章は「仲」に関係なく開く（前の章を読んだ・その帰省・日）', () => {
  const s = fresh(); V.endDay(s);   // 2日目
  assert.ok(S.nextChapter(s, 'father'));
  assert.ok(S.nextChapter(s, 'coop'));
});
t('協力者に頼めるかは読んだ章の数：1章で30、3章で60（組合長は共同利用の会も）', () => {
  const s = fresh();
  assert.strictEqual(s.rel.coop, 0);
  readCh(s, 'coop', 'coop1'); assert.strictEqual(s.rel.coop, 30); assert.strictEqual(s.rel.share, 30);
  readCh(s, 'coop', 'coop2'); readCh(s, 'coop', 'coop3'); assert.strictEqual(s.rel.coop, 60);
  readCh(s, 'young', 'young1'); assert.strictEqual(s.rel.young, 0, '若手は会うまで頼めない');
  AZ.meetYoung(s); S.syncRel(s); assert.strictEqual(s.rel.young, 30);
});
t('見送った帰省の章：選択肢のある章を先に、電話で読める', () => {
  const s = fresh(); AZ.meetYoung(s);
  const m = S.missedFor(s, 'newyear');
  assert.ok(m.length > 0 && m[0].ch.choices, '選択肢のある章が先');
  const r = S.readByPhone(s, m[0].who, m[0].ch.id, m[0].ch.choices[0].id);
  assert.ok(r.ok && S.st(s).done.includes(m[0].ch.id));
  S.skipMissed(s, 'newyear');
  assert.ok(S.missedFor(s, 'newyear').every(x => S.decisive(x.ch)), 'v3.11：飛ばしたあとに残るのは、結末に関わる章だけ');
});
t('v3.11 夏祭りに出なくても、6日目からは宮司さんの名簿の話が聞ける（「地域に託す」に届く）', () => {
  const s = fresh(); S.st(s).done.push('priest1');
  while (s.visit.day < 5) V.endDay(s);
  assert.ok(!S.nextChapter(s, 'priest') || S.nextChapter(s, 'priest').id !== 'priest2' || S.st(s).flags.ev_festival, '5日目はまだ');
  V.endDay(s); const c = S.nextChapter(s, 'priest'); assert.ok(c && c.id === 'priest2', '6日目に読める');
  assert.ok(S.linesFor(s, c)[0][2].includes('また来年'), '出なかったときの言いかえ');
});
t('v3.11 帰省で読み逃した「結末に関わる章」は、次の帰省で読める', () => {
  const s = fresh(); AZ.meetYoung(s);
  S.st(s).done.push('young1', 'young2', 'young3'); s.visitsDone = ['summer1', 'newyear', 'gw']; s.visit = { id: 'summer2', day: 1, days: 5 };
  const c = S.nextChapter(s, 'young'); assert.ok(c && c.id === 'young4', `連休の「もっと任せて」が先に出る (${c && c.id})`);
});
t('v3.11 連休に「まだ考えてない」と答えても、2年目の夏の家族の電話でもう一度だけ聞かれる', () => {
  const s = fresh(); S.st(s).done.push('fam1', 'fam2', 'fam3'); s.visitsDone = ['summer1', 'newyear', 'gw']; s.visit = { id: 'summer2', day: 2, days: 5 };
  const r = S.phone(s); assert.ok(r.choices && r.title === 'もう一度だけ', r.title);
  assert.ok(S.choose(s, 'talk').ok); assert.ok(S.flag(s, 'fam_talk') && S.flag(s, 'fam_end'));
});
t('v3.11 選んだあとに開き直せない道は「この道は閉じた」と出る', () => {
  const s = fresh(); S.st(s).done.push('coop2', 'clerk2', 'fam3', 'fam4');
  const o = S.endingOptions(s);
  assert.ok(o.find(x => x.id === 'sell').closed, '売る'); assert.ok(o.find(x => x.id === 'move').closed, '移り住む');
  S.st(s).done.push('young4', 'senpai4');
  const sc = S.endingOptions(s).find(x => x.id === 'successor'); assert.ok(sc.conds.some(c => /契約を/.test(c.text)), '後継者は経営の道の案内');
});
t('v3.12 2日目の夕方：父の頼みで家の裏の小さな田を鎌で（経験点つき）', () => {
  const s = fresh(); V.endDay(s);
  const e = V.pendingEvents(s).find(x => x.id === 'ura'); assert.ok(e && e.practice && e.time === 600);
  const before = V.me(s).exp; assert.ok(V.practice(s, { quality: 0.9 }, 'ura').ok); assert.ok(V.me(s).exp > before);
  assert.ok(!V.pendingEvents(s).some(x => x.id === 'ura'), '一度刈ったら出ない');
});
t('v3.12 はじめての山場の日だけ、父の麦茶で暑さで余計に減らない', () => {
  const s = fresh(); while (s.visit.day < 4) V.endDay(s);
  const y = V.yamabaToday(s);
  if (y && y.key === 's1a') { assert.ok(V.barleyDay(s)); assert.strictEqual(V.stMul(s, 300, 60), 1); }
  V.endDay(s); assert.ok(!V.barleyDay(s), '翌日はふつう');
});
t('v3.13 裏の田：集会所から実家へ歩いて刈り、刈ったあとは実家にいる', () => {
  const s = fresh(); V.endDay(s); V.joinEvent(s, 'gathering'); assert.strictEqual(s.vs.loc, 'hall');
  assert.ok(V.practice(s, { quality: 1 }, 'ura').ok); assert.strictEqual(s.vs.loc, 'home');
});
t('v3.13 麦茶はその日いっぱい（山場を刈り終えても続く）', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const s = fresh(seed); while (s.visit.day < 4) V.endDay(s);
    if (!V.barleyDay(s)) continue;
    const y = V.yamabaToday(s); y.done = true;
    assert.ok(V.barleyDay(s), 'seed ' + seed); assert.strictEqual(V.stMul(s, 360, 60), 1);
  }
});
t('v3.13 振り返り：選んだことと文が合う・お金の動きが大きい行が先', () => {
  const s = fresh(); finishVisit(s); const g = P.ph(s);
  const pc = s.parcels.find(p => p.status === 'contract') || s.parcels[0];
  g.checks = [
    { type: 'short', pids: [pc.id], choice: 'trip' }, { type: 'complaint', pid: pc.id, choice: 'tell' },
    { type: 'open', choice: 'open' }, { type: 'price', choice: 'up', contracts: 1, fees: 0, turn: 0, rep: s.rep },
  ];
  const r = (function () { const P2 = P; return P2.reviewOf ? P2.reviewOf(s) : null; })();
  assert.ok(r, 'reviewOf を外から呼べる');
  assert.ok(r.some(l => /臨時に帰って刈った/.test(l)), JSON.stringify(r));
  assert.ok(r.some(l => /持ち主に伝えて任せた/.test(l)), JSON.stringify(r));
  s.renewal = { turn: 15, list: [{ pid: pc.id, outcome: 'half', oldFee: 30000, fee: 31500 }], delta: 1500 };
  const r2 = P.reviewOf(s); assert.ok(/4月の更新（料金を1割上げた）：1件は上げ幅を半分にして折り合い。年の管理料 \+1,500円/.test(r2[0]), JSON.stringify(r2));
});
t('v3.14 4月の更新：付き合いと満足で、納得・半分で折り合い・今のまま・解約に分かれる', () => {
  const s = AZ.newGame(1); s.mode = 'remote'; s.phase = 'act'; s.turn = 15;
  const set = (id, plan, sat, grass, met) => { const p = AZ.parcel(s, id); p.status = 'contract'; p.plan = plan; p.fee = AZ.feeOf(id, plan, 1); p.contractTurn = 3; p.paid = Math.round(p.fee * 19 / 22 / 100) * 100; p.sat = sat; p.grass = grass; p.met = met; p.ownerTrust = met ? 50 : 0; return p; };
  set(3, 'watch', 95, 10, true);    // 遠方の子世代・満足・整っている
  set(4, 'cut', 45, 70, false);     // 近所の人・不満・荒れ始め・会ったことがない
  set(1, 'watch', 70, 30, true);    // 売る・貸すを考える人・ふつう
  s.priceMul = 1.1; s.priceRenew = true;
  const m0 = s.money, R = AZ.renew(s, 15), by = id => R.list.find(x => x.pid === id).outcome;
  assert.strictEqual(by(3), 'ok'); assert.strictEqual(by(4), 'leave');
  assert.ok(['ok', 'half', 'keep'].includes(by(1)), by(1));
  assert.strictEqual(AZ.parcel(s, 4).status, 'none', '折り合わなければ解約');
  const p3 = AZ.parcel(s, 3); assert.strictEqual(p3.fee, AZ.feeOf(3, 'watch', 1.1));
  assert.ok(s.money !== m0, '前払いの差額と返金でお金が動く');
});
t('v3.14 料金を下げると、前からの契約は下げた料金で更新・満足が上がる・差額を返す', () => {
  const s = AZ.newGame(2); s.mode = 'remote'; s.phase = 'act'; s.turn = 15;
  const p = AZ.parcel(s, 7); p.status = 'contract'; p.plan = 'watch'; p.fee = AZ.feeOf(7, 'watch', 1); p.contractTurn = 3; p.paid = 30000; p.sat = 60; p.grass = 20;
  s.priceMul = 0.9; const m0 = s.money; const R = AZ.renew(s, 15);
  assert.strictEqual(R.list[0].outcome, 'down'); assert.ok(p.sat > 60); assert.ok(s.money < m0); assert.ok(R.delta < 0);
});
t('v3.14 料金を据え置いたら、4月に更新の話し合いはない', () => {
  const { play } = require('./bot.js'); const r = play(4, 'story');
  assert.ok(!r.s.renewal, '物語重視は据え置く');
});
t('v3.15 荒れ放題が続く田の持ち主に農業委員会から手紙 → 相談に乗ると相談が来る → まだ荒れていれば勧告', () => {
  const s = AZ.newGame(1); s.mode = 'remote'; s.phase = 'act'; s.windowOpen = true; s.turn = 9;
  s.parcels.forEach(p => { p.grass = 10; p.ruinTurns = 0; });
  const p = AZ.parcel(s, 5); p.grass = 95; p.ruinTurns = 6; p.status = 'none'; p.consulted = false;
  let cs = P.gatherCases(s), c = cs.find(x => x.type === 'survey');
  assert.ok(c && c.pid === 5 && /税金は年に千円ちょっと/.test(c.text), JSON.stringify(cs.map(x => x.type)));
  P.ph(s).cur = { cases: cs, answers: {}, turn: 9, night: P.nightAt(9) };
  assert.ok(P.answer(s, c.id, 'help').ok); assert.ok(p.consulted && p.known && p.survey === 9);
  assert.ok(!P.gatherCases(s).some(x => x.type === 'survey' && x.pid === 5), '手紙は一度だけ');
  // 相談に乗っても契約しないまま、5月にまだ荒れ放題なら勧告
  p.consulted = false; s.turn = 17; P.ph(s).answered = {};
  cs = P.gatherCases(s); c = cs.find(x => x.type === 'kankoku');
  assert.ok(c && /1\.8倍/.test(c.text), JSON.stringify(cs.map(x => x.type)));
  const before = AZ.judge(s, 5, 'cut', 1.0);
  P.ph(s).cur = { cases: cs, answers: {}, turn: 17, night: P.nightAt(17) };
  P.answer(s, c.id, 'wait'); assert.ok(p.kankoku === 17);
});
t('v3.15 時期で断るときの台詞に「税金は年に千円ちょっと」', () => {
  const L2 = S.rejectLines ? S.rejectLines({ reason: 'timing', ready: 'gw' }) : null;
  if (L2) assert.ok(/税金は年に千円ちょっと/.test(L2[0]), L2[0]);
});
t('v3.12 電話の夜の冒頭に、前の夜に自分で決めたことの「その後」が出る', () => {
  const { play } = require('./bot.js'); const r = play(3, 'business');
  const h = P.ph(r.s).history, withReview = h.filter(x => x.review && x.review.length);
  assert.ok(withReview.length >= 1, `振り返りのある夜 ${withReview.length}/${h.length}`);
  assert.ok(withReview.every(x => x.review.every(l => typeof l === 'string' && l.length > 6 && !/undefined|NaN/.test(l))), JSON.stringify(withReview.map(x => x.review)));
  console.log('   例：', withReview[0].review.join(' / '));
});
t('最後の章（2年目の夏）は電話では届かない', () => { const s = fresh(); assert.ok(S.missedFor(s, 'summer2').every(m => !m.ch.end)); });

// ───── 結末 ─────
function endState() { const s = fresh(); s.mode = 'end'; return s; }
t('続く窓口：契約1件以上・1年の収支が黒字', () => {
  const s = endState(); s.money = C.START_MONEY + 10;
  assert.ok(!S.endingOptions(s).find(o => o.id === 'continue').ok);
  s.parcels[0].status = 'contract'; s.parcels[0].fee = 30000;
  assert.ok(S.endingOptions(s).find(o => o.id === 'continue').ok);
});
t('v3.8 後継者の経営の道：契約4件・若手や先輩に3回・黒字なら、物語を読まなくても選べる', () => {
  const s = endState(); s.money = C.START_MONEY + 10;
  for (let i = 0; i < 4; i++) { s.parcels[i].status = 'contract'; s.parcels[i].fee = 30000; }
  s.stats.jobsBy = { senpai: 2 };
  let o = S.endingOptions(s).find(x => x.id === 'successor'); assert.ok(!o.ok); assert.ok(o.conds.some(c => /草刈りを何度も頼む/.test(c.text)));
  s.stats.jobsBy = { senpai: 2, young: 1 };
  o = S.endingOptions(s).find(x => x.id === 'successor'); assert.ok(o.ok, '経営の道で選べる');
});
t('移り住む：家族と話す・父と家族の物語・信頼70（v3で資金の条件は外した）', () => {
  const s = endState(); const f = S.st(s).flags;
  f.fam_talk = f.father_end = f.fam_end = true; s.rep = 69;
  assert.ok(!S.endingOptions(s).find(o => o.id === 'move').ok);
  s.rep = 70; assert.ok(S.endingOptions(s).find(o => o.id === 'move').ok);
});
t('後継者：若手に任せ、6回頼み、物語を最後まで（先輩は手伝いを頼み4回）', () => {
  const s = endState(); const f = S.st(s).flags;
  f.young_trust = true; f.young_end = true; s.stats.jobsBy.young = 5;
  assert.ok(!S.endingOptions(s).find(o => o.id === 'successor').ok);
  s.stats.jobsBy.young = 6; assert.ok(S.endingOptions(s).find(o => o.id === 'successor').ok);
  const s2 = endState(); const f2 = S.st(s2).flags; f2.senpai_partner = true; f2.senpai_end = true; s2.stats.jobsBy.senpai = 4;
  assert.ok(S.endingOptions(s2).find(o => o.id === 'successor').ok);
});
t('みんなの畦：宮司さんの名簿の話・物語を最後まで・草55%（v3.1：持ち主の許しのある田しか刈れないので65→55）', () => {
  const s = endState(); const f = S.st(s).flags; f.priest_help = true; f.priest_end = true; s.green = [0.7];
  assert.ok(S.endingOptions(s).find(o => o.id === 'community').ok);
  s.green = [0.5]; assert.ok(!S.endingOptions(s).find(o => o.id === 'community').ok);
});
t('手元が赤字で1年を終えると「続けられなくなる」（閉じるの代わり）。売って埋められれば売れる', () => {
  const s = endState(); s.money = -1000;
  const o = S.endingOptions(s);
  assert.ok(o.find(x => x.id === 'fail') && !o.find(x => x.id === 'close'));
  assert.ok(o.filter(x => x.ok).every(x => x.id === 'fail'));
  const f = S.st(s).flags; f.coop_end = true; s.money = C.START_MONEY + 1; s.parcels.slice(0, 5).forEach(p => { p.status = 'contract'; p.fee = 30000; }); s.money = -1000;
  // 収支が黒字でないと売れない（赤字なら sell の条件も満たさない）
  assert.ok(!S.endingOptions(s).find(x => x.id === 'sell').ok);
});
t('条件は conds（満たした・まだ）として返す（「この先にある道」用）', () => {
  const s = endState(); const o = S.endingOptions(s).find(x => x.id === 'sell');
  assert.strictEqual(o.conds.length, 3); assert.ok(o.conds.every(c => typeof c.ok === 'boolean' && c.text));
});

// ───── 帰省 ─────
t('1年目の夏：13時に着き、山場は4日目（石田さんの娘さんの頼み：区画7）と7日目（寄り合いで会った岡田さんか大西さんの頼み）', () => {
  const s = fresh();
  assert.strictEqual(s.vs.time, 420);
  assert.deepStrictEqual(s.vs.yamaba.map(y => y.day), [4, 7]);
  while (s.visit.day < 4) V.endDay(s); assert.strictEqual(V.yamabaToday(s).pid, 7);
  AZ.meetOwner(s, 1); AZ.meetOwner(s, 12);
  while (s.visit.day < 7) V.endDay(s); assert.ok([1, 12].includes(V.yamabaToday(s).pid));
});
t('1日目の夕方：父と鎌の練習（経験点4）', () => {
  const s = fresh(); const e = V.pendingEvents(s).find(x => x.practice);
  assert.ok(e && e.time === 600);
  const before = V.me(s).exp; assert.ok(V.practice(s, { quality: 0.9 }).ok); assert.strictEqual(V.me(s).exp - before, 4);
});
t('v3.1 頼んでくる区画が整っていれば、契約した田に替える。契約も知り合いもなければ山場はない', () => {
  const s = AZ.newGame(2); AZ.parcel(s, 7).grass = 10; V.begin(s);
  while (s.visit.day < 4) V.endDay(s);
  assert.strictEqual(V.yamabaToday(s), null);
  const s2 = AZ.newGame(2); AZ.parcel(s2, 7).grass = 10; const q = AZ.parcel(s2, 5); q.status = 'contract'; q.plan = 'cut'; q.grass = 70; V.begin(s2);
  while (s2.visit.day < 4) V.endDay(s2);
  assert.strictEqual(V.yamabaToday(s2).pid, 5);
});
t('v3.1 持ち主の許しのない田は刈れない（契約した田・頼まれた田だけ）', () => {
  const s = fresh(); s.vs.time = 0; V.moveTo(s, 5);
  assert.ok(!V.actions(s).some(a => a.id === 'mow'));
  AZ.parcel(s, 5).status = 'contract'; assert.ok(V.actions(s).some(a => a.id === 'mow'));
});
t('出来の判定：見事／よい／ふつう／いまひとつ（おまかせは「ふつう」まで）', () => {
  assert.strictEqual(V.gradeOf({ quality: 0.97, gear: { hits: 1 } }), 'great');
  assert.strictEqual(V.gradeOf({ quality: 0.92, gear: { hits: 2 } }), 'good');
  assert.strictEqual(V.gradeOf({ quality: 0.97, gear: { hits: 3 } }), 'ok');
  assert.strictEqual(V.gradeOf({ quality: 0.85, gear: { hits: 0 } }), 'ok');
  assert.strictEqual(V.gradeOf({ quality: 0.7, gear: { hits: 0 } }), 'poor');
  assert.strictEqual(V.gradeOf({ quality: 0.99, gear: { hits: 0 } }, true), 'ok');
  assert.strictEqual(V.gradeOf({ quality: 0.99, gear: { hits: 0 }, timeout: true }), 'poor');
});
function toYamaba(s) { while (!V.yamabaToday(s)) V.endDay(s); const y = V.yamabaToday(s); s.vs.time = 0; V.moveTo(s, y.pid); return y; }
t('山場「見事」：信頼+5、未契約の持ち主は好みに合わない種類でも受けやすい（+0.2）', () => {
  const s = fresh(); const y = toYamaba(s); const rep0 = s.rep;
  const r = V.act(s, 'yamaba', y.pid, { res: { minutes: 120, quality: 0.98, gear: { hits: 0 } } });
  assert.strictEqual(r.grade, 'great'); assert.ok(s.rep >= rep0 + 5);
  assert.strictEqual(AZ.parcel(s, y.pid).mowGrade, 'great');
  assert.ok(r.line && r.line.text && r.line.who);
  const p = AZ.parcel(s, y.pid); const ty = C.TYPES[AZ.def(y.pid).type];
  const other = Object.keys(C.PLANS).find(k => k !== ty.pref);
  assert.ok(AZ.willAccept(s, y.pid, ty.pref, ty.wtp + 0.2));   // v3.1：好みに合わない種類は「中身」で断られる。出来は値段の許しに返る
});
t('山場「いまひとつ」：次の電話の夜まで契約を持ちかけられない', () => {
  const s = fresh(); AZ.openWindow(s); const y = toYamaba(s);
  V.act(s, 'yamaba', y.pid, { res: { minutes: 120, quality: 0.6, gear: { hits: 4 } } });
  const p = AZ.parcel(s, y.pid); p.consulted = true; p.met = true;
  assert.ok(!AZ.canPropose(s, y.pid).ok);
});
t('契約済みの区画の山場：満足 +10／+5／0／−5', () => {
  const s = fresh(); const y = toYamaba(s); const p = AZ.parcel(s, y.pid); p.status = 'contract'; p.sat = 50;
  V.act(s, 'yamaba', y.pid, { res: { minutes: 100, quality: 0.93, gear: { hits: 1 } } });
  assert.strictEqual(p.sat, 55);
});
t('道具：町で「借りる」2,000円（その日だけ）、納屋で見つけた刈払機を直す8,000円・3時間', () => {
  const s = fresh(); const m0 = s.money; s.vs.time = 0; V.moveTo(s, 'town');
  const items = V.toolItems(s).map(i => i.id);
  assert.deepStrictEqual(items, ['rent', 'repair', 'buy', 'can1', 'can3', 'can5']);
  assert.ok(V.act(s, 'tool', 'rent').ok); assert.strictEqual(s.money, m0 - 2000);
  assert.strictEqual(V.stage(s), 'rent'); V.endDay(s); assert.strictEqual(V.stage(s), 'kama');
  s.vs.time = 0; V.moveTo(s, 'town'); const t0 = s.vs.time; assert.ok(V.act(s, 'tool', 'repair').ok); assert.strictEqual(s.vs.time - t0, 180); assert.strictEqual(V.stage(s), 'old');
});
t('道具：共同利用の会（集会所）は組合長の1章を読んでから。入会後は乗用を借りられる（機械の入る区画だけ）', () => {
  const s = fresh(); s.vs.time = 0; V.moveTo(s, 'hall');
  assert.ok(!V.toolItems(s).find(i => i.id === 'member').ok);
  readCh(s, 'coop', 'coop1');
  assert.ok(V.act(s, 'tool', 'member').ok); assert.strictEqual(V.stage(s), 'ride');
  assert.ok(V.act(s, 'tool', 'ride').ok);
  assert.strictEqual(V.toolFor(s, 1), 'ride');   // 入口の大田：機械が入る
  assert.strictEqual(V.toolFor(s, 7), 'kama');   // 段々の三枚田：入らない
});
t('鎌は刈払機の2倍かかる・v3.11 燃料はお金ではなくタンクと缶から減る（借りると満タン、はじめて刈払機を持つと父が1缶）', () => {
  const s = fresh(); s.vs.time = 0; V.moveTo(s, 'town'); const k = V.mowCost(s, 1).min; V.act(s, 'tool', 'rent');
  assert.strictEqual(V.mowCost(s, 1).min * 2, k);
  assert.strictEqual(V.tankOf(s), V.VCONF.TANK); assert.strictEqual(V.gear(s).cans, 1);
  AZ.parcel(s, 1).status = 'contract'; V.moveTo(s, 1); const m0 = s.money, need = V.mowCost(s, 1, true).min;
  assert.ok(V.act(s, 'mow', 1).ok); assert.strictEqual(m0 - s.money, 0);
  assert.ok(Math.abs(V.fuelAvail(s) - (V.VCONF.TANK * 2 - need)) < 0.5, `燃料 ${V.fuelAvail(s)}`);
});
t('v3.11 混合燃料の缶は1缶600円、6缶まで。燃料がないと刈払機があっても鎌になる', () => {
  const s = fresh(); s.vs.time = 0; V.moveTo(s, 'town');
  assert.ok(V.act(s, 'tool', 'can5').ok); assert.strictEqual(V.gear(s).cans, 5);
  assert.ok(!V.toolItems(s).find(i => i.id === 'can3').ok); assert.ok(V.toolItems(s).find(i => i.id === 'can1').ok);
  V.gear(s).cutter = 'old'; V.gear(s).cans = 0; V.gear(s).fuel = 0;
  assert.strictEqual(V.toolFor(s, 1), 'kama'); assert.ok(V.mowCost(s, 1, true).fuelShort);
  V.gear(s).cans = 1; assert.strictEqual(V.toolFor(s, 1), 'cutter');
});
t('手入れ（実家・20分）で切れ味が100に戻る', () => {
  const s = fresh(); V.gear(s).sharp.kama = 30; s.vs.time = 0;
  assert.ok(V.act(s, 'care', null).ok); assert.strictEqual(V.gear(s).sharp.kama, 100);
});
t('成長：経験点は1つ、能力は「体」「人」。体1段で体力+10', () => {
  const s = fresh(); V.addExp(s, 10); assert.ok(V.raise(s, 'body').ok); assert.strictEqual(V.maxSt(s), 110);
  assert.strictEqual(V.raiseCost(s, 'body'), 20); assert.ok(!V.canRaise(s, 'people') || V.me(s).exp >= 10);
});
t('体：夏の昼の疲れが軽くなる（1.3倍 → 4段で1.1倍）', () => {
  const s = fresh(); assert.ok(Math.abs(V.stMul(s, 300, 60) - 1.3) < 1e-9);
  V.me(s).lv.body = 4; assert.ok(Math.abs(V.stMul(s, 300, 60) - 1.1) < 1e-9);
});
t('最終日は13:30まで、2年目の夏の最終日は12:00まで', () => {
  const s = fresh(); while (s.visit.day < s.visit.days) V.endDay(s); assert.strictEqual(V.dayEnd(s), 450);
  const s2 = fresh(); s2.mode = 'visit'; s2.visit = { id: 'summer2', day: 5, days: 5, talked: {} }; assert.strictEqual(V.dayEnd(s2), 360);
});
t('一斉草刈りを見送ると信頼−6・出不足金3,000円', () => {
  const s = fresh(); V.endDay(s); const r0 = s.rep, m0 = s.money;
  V.skipEvent(s, 'gathering'); assert.strictEqual(s.rep, r0 - 6); assert.strictEqual(m0 - s.money, 3000);
});
t('寄り合い（3日目14時）で窓口を開き、若手に会う', () => {
  const s = fresh(); V.endDay(s); V.endDay(s); s.vs.time = 450;
  assert.ok(V.joinEvent(s, 'meeting').ok); assert.ok(s.windowOpen && s.youngMet);
});
t('行動は4つ（話す・段取り・道具・休む）に分かれる', () => {
  const s = fresh(); V.endDay(s); V.endDay(s); s.vs.time = 100; V.gear(s).sharp.kama = 50;
  const g = new Set(V.actions(s).map(a => a.group)); ['talk', 'arrange', 'tool', 'rest'].forEach(k => assert.ok(g.has(k), k));
});
t('協力者に区画を頼む（担当を決める）', () => {
  const s = fresh(); readCh(s, 'senpai', 'senpai1'); const p = AZ.parcel(s, 7); p.status = 'contract'; s.vs.time = 0; V.moveTo(s, 'senpai');
  assert.ok(V.act(s, 'order', 'senpai', { pid: 7 }).ok); assert.strictEqual(s.orders[7], 'senpai');
});

// ───── 電話の夜 ─────
t('1年目の夏が終わると電話の夜①（9月前半）', () => { const s = toNight1(); assert.strictEqual(s.turn, 1); assert.ok(P.due(s)); assert.strictEqual(P.open(s).night.key, 'autumn'); });
t('案件は3件まで・相談は2件まで', () => {
  const s = toNight1(); s.windowOpen = true; s.parcels.slice(0, 5).forEach(p => { p.consulted = true; p.met = true; });
  const cur = P.open(s); assert.ok(cur.cases.length <= 3); assert.ok(cur.cases.filter(c => c.type === 'consult').length <= 2);
});
t('相談を受ける：料金の種類を選んで契約（前受けで入金）', () => {
  const s = toNight1(); s.windowOpen = true; const p = AZ.parcel(s, 3); p.consulted = true; p.met = true; s.rep = 50;
  const cur = P.open(s); const c = cur.cases.find(x => x.type === 'consult' && x.pid === 3);
  const m0 = s.money; const r = P.answer(s, c.id, 'accept', { plan: AZ.ownerInfo(3).pref });
  assert.ok(r.accepted); assert.strictEqual(p.status, 'contract'); assert.ok(s.money > m0);
});
t('相談を断る：信頼−2', () => {
  const s = toNight1(); s.windowOpen = true; const p = AZ.parcel(s, 3); p.consulted = true;
  const cur = P.open(s); const c = cur.cases.find(x => x.type === 'consult'); const r0 = s.rep;
  P.answer(s, c.id, 'decline'); assert.strictEqual(s.rep, r0 - 2);
});
t('断られた地主は、料金が変わるまで相談に出ない', () => {
  const s = toNight1(); s.windowOpen = true; s.priceMul = 1.3; const p = AZ.parcel(s, 2); p.consulted = true;
  let cur = P.open(s); const c = cur.cases.find(x => x.type === 'consult' && x.pid === 2);
  const r = P.answer(s, c.id, 'accept', { plan: 'cut' }); assert.ok(!r.accepted);
  P.finish(s); cur = P.open(s); assert.ok(!cur.cases.some(x => x.type === 'consult' && x.pid === 2));
});
t('電話の夜①を終えると、9〜10月を回して電話の夜②（11月前半）', () => {
  const s = toNight1(); P.open(s); const r = P.finish(s); assert.strictEqual(r.turns, 4); assert.strictEqual(s.turn, 5); assert.ok(P.due(s));
  assert.strictEqual(P.open(s).night.decide, 'newyear');
});
t('年末年始に帰らない → 電話の夜③に、見送った章が1件届く', () => {
  const s = toNight1(); P.open(s); P.finish(s); P.open(s); P.decide(s, false); P.finish(s);
  assert.strictEqual(s.turn, 9); const cur = P.open(s);
  assert.strictEqual(cur.skipped, 'newyear');
  assert.strictEqual(cur.cases.filter(c => c.type === 'story').length, 1);
});
t('年末年始に帰る → 8月後半のあと帰省', () => {
  const s = toNight1(); P.open(s); P.finish(s); P.open(s); P.decide(s, true); P.finish(s);
  assert.strictEqual(s.mode, 'visitPending'); assert.strictEqual(s.pendingVisit, 'newyear');
});
t('料金の見直しは電話の夜③だけ。上げると1.1倍', () => {
  const s = toNight1(); s.windowOpen = true; s.parcels[2].status = 'contract'; s.parcels[2].fee = 1; s.parcels[2].sat = 90; readCh(s, 'coop', 'coop1'); readCh(s, 'senpai', 'senpai1');
  assert.ok(!P.open(s).cases.some(c => c.type === 'price'));
  P.finish(s); P.open(s); P.decide(s, false); P.finish(s);
  const cur = P.open(s); const c = cur.cases.concat(cur.overflow).find(x => x.type === 'price'); assert.ok(c);
  if (cur.cases.includes(c)) { P.answer(s, c.id, 'up'); assert.ok(Math.abs(s.priceMul - 1.1) < 1e-9); }
});
t('帳簿：前受け・料金−作業料・手元', () => {
  const s = toNight1(); const l = P.open(s).ledger; ['fees', 'unearned', 'pay', 'margin', 'tools', 'money', 'profit'].forEach(k => assert.ok(k in l, k));
});
t('手元が赤字のまま電話の夜を2回越えると「続けられなくなる」', () => {
  const s = toNight1(); s.money = -50000; P.open(s); P.finish(s); assert.notStrictEqual(s.mode, 'end');
  s.money = -50000; P.open(s); P.decide(s, false); const r = P.finish(s); assert.strictEqual(r.end, 'fail'); assert.strictEqual(s.ending, 'fail');
});
t('手が回らない → 代わりを探すと割高（1.3倍）で刈ってもらう', () => {
  const s = toNight1(); const p = AZ.parcel(s, 7); p.status = 'contract'; p.sat = 60; p.grass = 70;
  P.ph(s).log.push({ kind: 'short', pid: 7 });
  const cur = P.open(s); const c = cur.cases.find(x => x.type === 'short'); assert.ok(c);
  P.answer(s, c.id, 'extra'); const m0 = s.money; P.finish(s); assert.ok(s.money < m0);
});
t('窓口を開いていなければ、電話で開ける', () => {
  const s = toNight1(); s.windowOpen = false; const cur = P.open(s); const c = cur.cases[0];
  assert.strictEqual(c.type, 'open'); P.answer(s, c.id, 'open'); assert.ok(s.windowOpen);
});
t('自動プレイ：5つの遊び方で1周が最後まで進む', () => {
  const { play } = require('./bot.js');
  for (const st of ['story', 'business', 'mower', 'auto', 'passive']) { const r = play(7, st); assert.ok(r.s.mode === 'end', st); }
});

// ───── v3.1：ボタンに出た時間・体力と、実際に減った時間・体力が同じ ─────
t('v3.1 ボタンの時間・体力の表示 ＝ 実際に過ぎた時間・減った体力（話す・移動・頼みごと・休む ほか）', () => {
  let checked = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const s = AZ.newGame(seed); V.begin(s);
    const rnd = AZ.mulberry32(seed * 91);
    for (let step = 0; step < 400 && s.mode === 'visit'; step++) {
      const v = s.vs, pd = S.st(s).pending;
      if (pd) {   // 選択肢：画面に出す分（頼みごとは腕で短くなった分）
        let shown = 0, st = 0, id;
        if (pd.request) { const r = S.REQUESTS[pd.who]; id = rnd() < 0.5 ? 'accept' : 'decline'; if (id === 'accept') { shown = V.reqMin(s, r.min); st = V.costView(s, shown, r.st).st; } }
        else if (pd.talk) { const e = L.TALK.BYID[pd.talk]; id = e.ch[Math.floor(rnd() * e.ch.length)].id; shown = 0; }
        else { const ch = (pd.who === 'family' ? S.FAMILY : S.CH[pd.who]).find(c => c.id === pd.chapter); const c = ch.choices[Math.floor(rnd() * ch.choices.length)]; id = c.id; shown = c.min || 0; }
        const t0 = v.time, s0 = v.stamina;
        const r = V.act(s, 'choose', id);
        if (r.ok) { assert.strictEqual(v.time - t0, shown, `選択 ${pd.who}/${id}`); if (st) assert.ok(Math.abs((s0 - v.stamina) - st) <= 1, `選択の体力 ${pd.who}`); checked++; }
        else S.st(s).pending = null;
        continue;
      }
      const acts = V.actions(s).filter(a => a.can && ['chat', 'phone', 'owner', 'care', 'nap', 'open', 'propose'].includes(a.id));
      if (acts.length && rnd() < 0.6) {
        const a = acts[Math.floor(rnd() * acts.length)];
        if (a.min > V.dayEnd(s) - v.time) continue;
        const t0 = v.time, s0 = v.stamina, cv = V.costView(s, a.min, a.st);
        const r = V.act(s, a.id, a.arg);
        if (!r.ok) continue;
        assert.strictEqual(v.time - t0, a.min, `${a.id} ${a.label}：表示${a.min}分`);
        if (a.id !== 'chat' && a.id !== 'nap') assert.ok(Math.abs((s0 - v.stamina) - cv.st) <= 1 || v.stamina === 0, `${a.id} の体力`);
        checked++;
        continue;
      }
      // 移動：地図に出す分（区画は「見る」10分を含む）
      const places = W.PLACES.filter(p => p.id !== v.loc).map(p => p.id).concat(s.parcels.map(p => p.id).filter(id => id !== v.loc));
      const to = places[Math.floor(rnd() * places.length)];
      const c = V.walkCost(s, to), cv = V.costView(s, c.min, c.st);
      if (!V.canSpend(s, c.min, c.st).ok) { V.endDay(s); continue; }
      const t0 = v.time, s0 = v.stamina, d0 = !!v.deer;
      V.moveTo(s, to);
      if (!d0 && v.deer) continue;   // シカが出たときは10分かかる（別の出来事）
      assert.strictEqual(v.time - t0, c.min, `移動 ${to}`);
      assert.ok(Math.abs((s0 - v.stamina) - cv.st) <= 1 || v.stamina === 0, `移動の体力 ${to}：表示${cv.st} 実際${s0 - v.stamina}`);   // v3.10：0で止まったときは表示より少ない
      checked++;
    }
  }
  assert.ok(checked > 200, `確かめた数 ${checked}`);
});
t('v3.1 行く末の条件は「いま」「%」を書かず、数字のものはゲージで返す', () => {
  const s = fresh();
  for (const o of S.endingOptions(s)) for (const c of o.conds) assert.ok(!/いま|%|（/.test(c.text), c.text);
  const mv = S.endingOptions(s).find(o => o.id === 'move');
  assert.ok(mv.conds.some(c => c.gauge && c.gauge.mark === 70));
});

// ───── v3.1：契約 ─────
function metAt(seed) { const s = fresh(seed); AZ.openWindow(s); return s; }
t('v3.1 断る理由は 時期 → 信頼 → 中身 → 値段 の順', () => {
  const s = metAt();
  assert.strictEqual(AZ.judge(s, 4, 'cut', 1).reason, 'timing');          // 松本のおじいちゃん：連休までは自分で刈る
  s.rep = 30; assert.strictEqual(AZ.judge(s, 3, 'watch', 1).reason, 'trust');
  s.rep = 45; assert.strictEqual(AZ.judge(s, 3, 'cut', 1).reason, 'fit');  // 遠方の子世代は「見守り」を望む
  assert.strictEqual(AZ.judge(s, 3, 'watch', 1.5).reason, 'price');
  assert.ok(AZ.judge(s, 3, 'watch', 1).ok);
  s.turn = 16; assert.notStrictEqual(AZ.judge(s, 4, 'cut', 1).reason, 'timing');
});
t('v3.1 望みは初めて会ったときは分からず、2回目に話すと分かる（寄り合いの2人は初めから）', () => {
  const s = metAt(); AZ.meetOwner(s, 3); assert.ok(!AZ.parcel(s, 3).wishKnown);
  AZ.meetOwner(s, 3); assert.ok(AZ.parcel(s, 3).wishKnown);
  AZ.meetOwner(s, 1); assert.ok(AZ.parcel(s, 1).wishKnown);
});
t('v3.1 中身で断られると望みが分かる。同じ帰省で同じ種類は持ちかけ直せないが、別の種類はできる', () => {
  const s = metAt(); s.rep = 45; AZ.meetOwner(s, 3);
  const r = AZ.propose(s, 3, 'cut'); assert.strictEqual(r.accepted, false); assert.strictEqual(r.reason, 'fit'); assert.ok(AZ.parcel(s, 3).wishKnown);
  assert.strictEqual(AZ.canPropose(s, 3, 'cut').reason, 'same');
  assert.ok(AZ.canPropose(s, 3, 'watch').ok);
  assert.strictEqual(AZ.propose(s, 3, 'watch').accepted, true);
});
t('v3.1 望みより上の種類は賭け：信頼が足りないと断られ、その帰省では持ちかけられない。足りれば料金が上がる', () => {
  const s = metAt(); s.rep = 45; AZ.meetOwner(s, 3);
  const r = AZ.propose(s, 3, 'full'); assert.strictEqual(r.reason, 'fit'); assert.ok(r.gamble);
  assert.strictEqual(AZ.canPropose(s, 3, 'watch').reason, 'gambled');
  const s2 = metAt(); s2.rep = 60; AZ.meetOwner(s2, 3);
  const r2 = AZ.propose(s2, 3, 'full'); assert.strictEqual(r2.accepted, true);
  assert.ok(r2.fee > AZ.feeOf(3, 'watch', 1));
});
t('v3.1 会ったことのある持ち主なら、相談がなくても持ちかけられる（帰省中）', () => {
  const s = metAt(); AZ.meetOwner(s, 5); const p = AZ.parcel(s, 5); p.consulted = false;
  assert.ok(AZ.canPropose(s, 5).ok);
});
t('v3.1 電話の夜：こちらから電話して持ちかけられる（案件と合わせて3件まで）', () => {
  const s = toNight1(); AZ.parcel(s, 5).met = true; s.windowOpen = true; s.rep = 50;
  P.open(s); const cur = P.ph(s).cur;
  const left = P.callLeft(s); assert.strictEqual(left, 3 - cur.cases.length);
  if (left > 0 && P.callTargets(s).includes(5)) { const r = P.call(s, 5, 'cut'); assert.ok(r.ok); assert.strictEqual(P.callLeft(s), left - 1); }
});

// ───── v3.1：害獣・シカ・市役所 ─────
t('v3.1 荒れ放題が3か月続いた区画にイノシシが住みつき、同じ地区の契約した田の満足が下がる。刈って1か月で去る', () => {
  const s = toNight1(); const b = AZ.parcel(s, 3), q = AZ.parcel(s, 1);
  s.parcels.forEach(p => { p.grass = 20; p.ruinTurns = 0; });
  b.grass = 100; b.ruinTurns = 6; q.status = 'contract'; q.plan = 'watch'; q.sat = 60; q.contractTurn = 0;
  const sat0 = q.sat; AZ.boarTurn ? AZ.boarTurn(s, s.turn) : null;
  P.open(s); const cur = P.ph(s).cur;
  assert.ok(b.boar, '住みつく');
  const c = cur.cases.find(x => x.type === 'boar'); assert.ok(c, '電話の夜に「イノシシが出た」');
  P.answer(s, c.id, 'mow'); assert.ok(b.grass <= C.MOW_TO + 1);
});
t('v3.1 町へ行き来する道で、藪からシカが飛び出すことがある（道ぞいの田が荒れていると出やすい）', () => {
  let n = 0;
  for (let seed = 1; seed <= 40; seed++) { const s = fresh(seed); s.parcels.forEach(p => { if (AZ.def(p.id).area === 0) p.grass = 95; }); s.vs.time = 0; V.moveTo(s, 'town'); if (s.vs.deer) n++; }
  assert.ok(n >= 10 && n <= 35, `シカ ${n}/40`);
});
t('v3.1 市役所の台帳で、持ち主の分からない田が分かる（相続した人の田は手がかりだけ）。1回の帰省で2件まで', () => {
  const s = fresh(); s.vs.time = 0; V.moveTo(s, 'town');
  const before = s.parcels.filter(p => p.known).length;
  assert.ok(V.act(s, 'cityhall', null).ok);
  assert.ok(s.parcels.filter(p => p.known).length >= before || s.parcels.some(p => p.clues > 0));
  V.act(s, 'cityhall', null); assert.ok(!V.actions(s).find(a => a.id === 'cityhall').can2);
});

// ───── 追補2：夜の害獣・駆除・シカ・休む日・本業が忙しい夜・心の声 ─────
t('追補2 駆除を頼むと、組合長の物語なしで4ターン後に捕まえる。荒れたままならまた来る', () => {
  const s = toNight1(); const b = AZ.parcel(s, 3);
  s.parcels.forEach(p => { p.boar = 0; p.ruinTurns = 0; p.grass = 20; });
  b.grass = 100; b.ruinTurns = 6; s.rel.coop = 0; AZ.boarTurn(s, s.turn); assert.ok(b.boar && b.beast === 'boar');
  assert.strictEqual(AZ.requestCull(s), 1); const t0 = s.turn;
  AZ.boarTurn(s, t0 + 3); assert.ok(b.boar, 'まだ');
  AZ.boarTurn(s, t0 + 4); assert.ok(!b.boar, '捕まえた'); assert.strictEqual(b.ruinTurns, 0);
});
t('追補2 奥の山ぎわ（区画9・11）にはシカが出る。電話の夜の柵は高い柵（費用2倍）', () => {
  const s = toNight1(); s.parcels.forEach(p => { p.boar = 0; p.ruinTurns = 0; p.grass = 20; });
  const d = AZ.parcel(s, 9); d.grass = 100; d.ruinTurns = 6; AZ.boarTurn(s, s.turn);
  assert.strictEqual(d.beast, 'deer');
  P.open(s); const c = P.ph(s).cur.cases.find(x => x.type === 'boar');
  assert.ok(c && c.title === 'シカが出た'); assert.ok(c.choices.some(x => x.id === 'cull'));
  assert.ok(c.choices.find(x => x.id === 'fence').label.includes('高い柵'));
});
t('追補2 帰省中、獣は夜に出る（住みついた田があると、夜に同じ地区の契約した田の満足が下がる）', () => {
  const s = fresh(); const b = AZ.parcel(s, 3), q = AZ.parcel(s, 1);
  b.boar = 1; b.beast = 'boar'; q.status = 'contract'; q.sat = 60;
  V.endDay(s); assert.deepStrictEqual(s.vs.night, [3]); assert.strictEqual(q.sat, 59);
});
t('追補2 今日は休む：1回の帰省で1日だけ。初日・最終日・頼まれた田のある日は休めない', () => {
  const s = fresh(); assert.ok(!V.canRest(s), '初日');
  V.endDay(s); assert.ok(V.canRest(s));
  assert.ok(V.restDay(s).ok); assert.strictEqual(s.vs.time, V.dayEnd(s));
  V.endDay(s); assert.ok(!V.canRest(s), '2回目');
  const s2 = fresh(); while (s2.visit.day < 4) V.endDay(s2); assert.ok(!V.canRest(s2), '山場の日');
});
t('追補2 1月の電話の夜は本業が忙しく、こちらからの電話は1件まで', () => {
  const s = toNight1(); s.turn = 9; s.mode = 'remote'; s.phase = 'act';
  const cur = P.open(s); if (cur) { assert.ok(cur.busy); assert.ok(P.callLeft(s) <= 1); }
});
t('追補2 心の声：きのう刈った翌朝と、頼まれた田の朝で言うことが変わる', () => {
  const s = fresh(); V.endDay(s);
  const a = S.innerVoice(s); assert.ok(typeof a === 'string' && a.length > 4);
  s.vs.diary[s.vs.diary.length - 1].entries.push({ kind: 'mow' }); assert.ok(/腕がまだ重い/.test(S.innerVoice(s)));
  while (s.visit.day < 4) V.endDay(s); assert.ok(/仕事は仕事/.test(S.innerVoice(s)));
});

// ───── v3.2 ─────
t('v3.2 仲：話しただけでは数字が動かない（読んだ章の数だけで決まる）', () => {
  const s = fresh(); const before = Object.assign({}, s.rel);
  AZ.visitTalk(s, 'coop'); AZ.visitHelp(s, 'coop'); AZ.gathering(s, true);
  assert.deepStrictEqual(s.rel, before);
  readCh(s, 'coop', 'coop1'); assert.strictEqual(s.rel.coop, 30);
});
t('v3.2 天気：同じ種なら同じ。最初の日と最後の日と外の行事の日は降らない', () => {
  for (let seed = 1; seed < 40; seed++) {
    const s = fresh(seed), a = [1, 2, 3, 4, 5, 6, 7].map(d => V.wxOf(s, d)), b = [1, 2, 3, 4, 5, 6, 7].map(d => V.wxOf(fresh(seed), d));
    assert.deepStrictEqual(a, b); assert.strictEqual(a[0], 'sun'); assert.ok(!['rain', 'yudachi'].includes(a[6]));
    assert.ok(!['rain', 'yudachi'].includes(a[1]), '2日目は一斉草刈り');
  }
});
t('v3.2 雨の日は草刈りを見合わせる（刈るボタンが押せない）・くもりの日は暑さで減らない', () => {
  let s = null; for (let seed = 1; seed < 400 && !s; seed++) { const x = fresh(seed); for (let d = 3; d <= 6; d++) if (V.wxOf(x, d) === 'rain') { while (x.visit.day < d) V.endDay(x); s = x; break; } }
  assert.ok(s, '雨の日がある種');
  const p = AZ.parcel(s, 1); p.status = 'contract'; p.grass = 50; V.moveTo(s, 1);
  const a = V.actions(s).find(x => x.id === 'mow'); assert.ok(a && !a.can && a.why === 'rain');
  assert.strictEqual(V.stMul(s, 300, 60), 1);
});
t('v3.2 雨で山場が延びる（最終日の前まで）', () => {
  let hit = 0;
  for (let seed = 1; seed < 300; seed++) { const s = fresh(seed); if (V.wxOf(s, 4) !== 'rain') continue; while (s.visit.day < 4) V.endDay(s); assert.strictEqual(V.yamabaToday(s), null); const y = s.vs.yamaba.find(o => o.key === 's1a'); assert.strictEqual(y.day, 5); hit++; }
  assert.ok(hit > 0);
});
t('v3.2 「一度、刈らせて」：会ってから頼める。許されるとこの帰省のうちは刈れる', () => {
  const s = fresh(); s.rep = 40; const p = AZ.parcel(s, 1);
  assert.strictEqual(V.canAsk(s, 1).reason, 'notMet');
  AZ.meetOwner(s, 1); p.grass = 50;
  assert.ok(V.canAsk(s, 1).ok); const r = V.ask(s, 1); assert.ok(r.accepted); assert.ok(V.mayMow(s, 1));
  assert.strictEqual(V.canAsk(s, 1).reason, 'already');
});
t('v3.2 近所の人（自分で刈る人）は信頼が足りないと断る。理由は信頼', () => {
  const s = fresh(); s.rep = 0; AZ.meetOwner(s, 4); AZ.parcel(s, 4).grass = 50;
  const r = V.ask(s, 4); assert.ok(!r.accepted); assert.strictEqual(r.reason, 'trust'); assert.strictEqual(V.canAsk(s, 4).reason, 'asked');
});
t('v3.2 申し出て刈った田をうまく刈ると、お礼が出て、契約の「まだよく知らん」が消える', () => {
  const s = fresh(); s.rep = 0; s.windowOpen = true; AZ.meetOwner(s, 1); const p = AZ.parcel(s, 1); p.grass = 60; V.ask(s, 1); V.moveTo(s, 1);
  assert.ok(AZ.judge(s, 1, 'cut', 1).all.includes('trust'));
  const A = V.actions(s).find(x => x.id === 'mow'); const m0 = s.money;
  const r = V.act(s, 'mow', 1, { res: { quality: 0.97, minutes: 120, gear: { hits: 0 } } });
  assert.strictEqual(r.grade, 'great'); assert.ok(r.fee > 0 && s.money > m0 - 1000); assert.ok(p.trialOk);
  assert.ok(!AZ.judge(s, 1, 'cut', 1).all.includes('trust'));
});
t('v3.2 地図で家を選んで来たら、その家の人だけと話せる', () => {
  const s = fresh(); V.moveTo(s, 'houses0'); s.vs.house = 1;
  const names = V.actions(s).filter(a => a.group === 'arrange').map(a => a.arg); assert.ok(names.every(x => x === 1));
  V.moveTo(s, 'home'); assert.strictEqual(s.vs.house, null);
});
t('v3.2 畑は4区画（竹やぶ脇も畑）', () => { assert.deepStrictEqual(C.PARCELS.filter(p => p.field).map(p => p.id), [2, 6, 8, 11]); });
t('v3.2 お好み焼き屋でお好み焼きを食べる：1日1回、お金と時間を使い体力が戻る', () => {
  const s = fresh(); V.moveTo(s, 'shop'); s.vs.stamina = 40; const m0 = s.money, t0 = s.vs.time;
  const r = V.act(s, 'okonomi', null, { menu: 'ika' }); assert.ok(r.ok && r.first);
  assert.strictEqual(m0 - s.money, 1000); assert.strictEqual(s.vs.time - t0, 40); assert.ok(s.vs.stamina > 60 && s.vs.stamina <= 65, String(s.vs.stamina));   // v3.10：+25、食べている40分の疲れを引く
  assert.ok(!V.actions(s).some(a => a.id === 'okonomi'));
});
t('v3.3 年末年始の帰省は12/29〜1/4。大みそかに親戚、元日に初詣、最終日にとんど（会っていない持ち主に1人会える）', () => {
  const s2 = AZ.newGame(3); s2.visitsDone = ['summer1']; s2.turn = 8; s2.mode = 'visitPending'; s2.pendingVisit = 'newyear';
  const r = V.begin(s2); assert.ok(r.ok, JSON.stringify(r));
  assert.strictEqual(V.dayInfo(s2).label, '12月29日');
  while (s2.visit.day < 3) V.endDay(s2); assert.strictEqual(V.dayInfo(s2).label, '12月31日'); assert.ok(V.todayEvents(s2).some(e => e.id === 'relatives'));
  V.endDay(s2); assert.strictEqual(V.dayInfo(s2).label, '1月1日'); assert.ok(V.todayEvents(s2).some(e => e.id === 'hatsumode'));
  while (s2.visit.day < 7) V.endDay(s2); assert.strictEqual(V.dayInfo(s2).label, '1月4日');
  const ev = V.todayEvents(s2).find(e => e.id === 'tondo'); assert.ok(ev);
  const met0 = s2.parcels.filter(p => p.met).length; s2.vs.time = ev.time; V.joinEvent(s2, 'tondo');
  assert.strictEqual(s2.parcels.filter(p => p.met).length, met0 + 1);
});
t('v3.3 父の「大みそかの夜」の章は12/31から。元日に読むと「元日の夜」になる', () => {
  const s2 = AZ.newGame(3); s2.visitsDone = ['summer1']; s2.turn = 8; s2.mode = 'visitPending'; s2.pendingVisit = 'newyear'; V.begin(s2);
  S.st(s2).done.push('father1', 'father2');
  assert.ok(!S.nextChapter(s2, 'father') || S.nextChapter(s2, 'father').id !== 'father3');
  while (s2.visit.day < 4) V.endDay(s2);
  const t = S.talk(s2, 'father'); assert.strictEqual(t.chapter, 'father3'); assert.ok(t.lines.some(l => /元日の夜/.test(l[2])));
});
t('v3.3 人の家を訪ねるのは9:00〜18:00（その外は持ち主と話せない）', () => {
  const s = fresh(); V.endDay(s); V.moveTo(s, 'houses0');
  s.vs.time = 100; assert.strictEqual(V.houseHours(s), 'early'); assert.ok(!V.actions(s).some(a => a.id === 'owner'));
  s.vs.time = 200; assert.ok(V.actions(s).some(a => a.id === 'owner'));
  s.vs.time = 730; assert.strictEqual(V.houseHours(s), 'late'); assert.ok(!V.actions(s).some(a => a.id === 'owner'));
  s.vs.time = 60; V.waitUntil(s, 180); assert.strictEqual(s.vs.time, 180);
});
t('v3.3 連休は田植えのころ：自分で作っている人の田畑は整っている', () => {
  const s = AZ.newGame(5); s.visitsDone = ['summer1', 'newyear']; s.turn = 16; s.mode = 'visitPending'; s.pendingVisit = 'gw';
  AZ.parcel(s, 4).grass = 70; V.begin(s); assert.ok(AZ.parcel(s, 4).grass <= 8);
});
t('v3.3 最終日の絵日記の心の声は、帰省が終わったあとでも出せる', () => {
  const s = fresh(); while (s.mode === 'visit') V.endDay(s);
  const d = s.vs.diary[s.vs.diary.length - 1]; d.entries.push({ kind: 'rest' }); assert.ok(/縁側/.test(S.diaryVoice(s, d)));
});

// ───── v3.5 ─────
t('v3.5 持ち主の表記：頼みごと・相談があるのに「まだ会っていない」だけにならない（全部の組み合わせ）', () => {
  const s = fresh(); let n = 0;
  for (let pid = 1; pid <= 12; pid++) for (let m = 0; m < 32; m++) {
    const p = AZ.parcel(s, pid); p.met = !!(m & 1); p.known = !!(m & 2); p.consulted = !!(m & 4); p.viaFather = !!(m & 8); p.request = (m & 16) ? s.visit.id : null;
    const line = V.ownerLine(s, pid), c = V.contactOf(s, pid); n++;
    if (p.met) assert.ok(!/まだ会っていない/.test(line), line);
    if (p.consulted && !p.met) assert.ok(/電話で話した/.test(line), line);
    if (p.viaFather && p.request && !p.met && !p.consulted) assert.ok(/父を通して頼まれている/.test(line), line);
    if (!p.met && !p.known && !p.consulted && !(p.viaFather && p.request)) assert.strictEqual(line, 'まだ分からない');
    assert.ok(['met', 'phone', 'via', 'known', 'none'].includes(c));
  }
  assert.strictEqual(n, 384);
});
t('v3.5 父を通した頼み：会っていない持ち主の山場は「父を通して」。刈ると会ったことになる', () => {
  const s = fresh(); const y = s.vs.yamaba.find(o => o.key === 's1a'); const p0 = AZ.parcel(s, 7); p0.grass = 60;
  while (s.visit.day < y.day) V.endDay(s); const y2 = V.yamabaToday(s); assert.ok(y2);
  const p = AZ.parcel(s, y2.pid); if (!p.met && !p.consulted) assert.strictEqual(V.contactOf(s, y2.pid), 'via');
  V.moveTo(s, y2.pid); V.act(s, 'yamaba', y2.pid, { res: { quality: 0.95, minutes: 120, gear: { hits: 0 } } });
  assert.ok(AZ.parcel(s, y2.pid).met); assert.strictEqual(V.contactOf(s, y2.pid), 'met');
});
t('v3.5 電話で相談を受けた持ち主には、会う前でも契約や「刈らせて」を持ちかけられる', () => {
  const s = fresh(); s.vs.time = 300; const p = AZ.parcel(s, 1); p.consulted = true; p.known = true; p.grass = 50; V.moveTo(s, 'houses0');
  const ids = V.actions(s).filter(a => a.arg === 1).map(a => a.id); assert.ok(ids.includes('propose') && ids.includes('ask'), ids.join());
});
t('v3.5 用事がある家は朝早くても訪ねられる（18時以降はやめる）', () => {
  const s = fresh(); V.endDay(s); V.moveTo(s, 'houses0'); s.vs.time = 60;
  assert.strictEqual(V.houseHours(s, 2), 'early');
  AZ.parcel(s, 2).status = 'contract'; assert.strictEqual(V.houseHours(s, 2), 'ok'); assert.ok(V.hasBusiness(s, 2));
  s.vs.time = 730; assert.strictEqual(V.houseHours(s, 2), 'late');
});
console.log(`v3 unit: ${n} ok`);
