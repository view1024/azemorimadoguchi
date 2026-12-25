/* 小谷の夏休み — 計算の核 v2（画面に依存しない）
 * 遠隔の部の経営計算と、帰省の部から呼ぶ「現地でできること」の土台。
 * ブラウザでは window.AZ、Node では module.exports として使う。
 * 数値はすべて CONFIG にまとめる。調整は CONFIG の書き換えだけで行う。
 *
 * 時間の数え方：遠隔のターン t = 1..22（R1 = 2026年9月前半 … R22 = 2027年7月後半）。
 * 帰省は「t の後」に入る。1年目の夏 = 0 の後、年末年始 = 8 の後、GW = 16 の後、2年目の夏 = 22 の後。
 * 情報の新しさは「now()」（遠隔中は t、帰省中は t + 0.5）との差で測る。
 */
(function (root) {
  'use strict';

  // ───────────────────────── 設定表 ─────────────────────────
  const CONFIG = {
    VERSION: 3,
    YEAR0: 2026,
    TURNS: 22,
    START_MONEY: 100000,
    OPENING_COST: 30000,
    START_REP: 40,
    // 本業の忙しさ：月ごとの1ターンの手間
    LABOR_BY_MONTH: { 9: 8, 10: 8, 11: 8, 12: 6, 1: 8, 2: 8, 3: 6, 4: 8, 5: 9, 6: 8, 7: 7, 8: 7 },
    // 1ターン（半月）あたりの草の伸び（月ごと）。帰省中は1日あたり 1/15
    GROWTH: { 3: 2, 4: 4, 5: 7, 6: 10, 7: 12, 8: 12, 9: 8, 10: 4, 11: 1, 12: 0, 1: 0, 2: 0 },
    USE_MUL: { fallow: 1.0, idle: 1.3 },
    MANAGED_MUL: 0.3,
    RAIN_MUL: 1.3,
    TH: { grow: 30, rough: 60, ruin: 85 },
    MOW_TO: 5,
    SELF_CAP: 40,
    SIZE: { S: 0.6, M: 1.0, L: 1.6 },
    MACHINE_L: 1.3,
    TERRACE: 1.4,
    ROUGH_COST: 1.3,
    PLANS: {
      cut: { base: 30000, name: '刈るだけ' },
      watch: { base: 42000, name: '見守り' },
      full: { base: 60000, name: 'まるごと' },
    },
    BROKE_GRACE: 99,             // v3：判定は電話の夜の回数で行う（phone.js）
    BROKE_NIGHTS: 2,             // 赤字のまま電話の夜を2回越えると「続けられなくなる」
    PREPAID: true,               // 管理料は契約時に1年分（2年目の夏まで）を受け取る
    PRICE_STEPS: [0.8, 0.9, 1.0, 1.1, 1.2, 1.3],
    PRICE_TURNS: [13],
    // v3.14：春（4月）の契約の更新。料金を見直したら、前からの契約は更新のときに持ち主と話し合いになる。
    //   納得（新しい料金）／半分で折り合い／今の料金のまま／解約、の4つ。付き合いの深さ・満足・草の具合・払える額で決まる
    RENEW: { turn: 15, sat: { ok: -2, half: -4, keep: -6, down: 5 }, keepFloor: -0.06, jitter: 0.06, base: -0.05 },            // 遠隔で料金を見直せるターン（1年目の夏の最終日の夜にも決められる）
    TYPES: {
      neighbor: { name: '自分で刈る近所の人', wtp: 0.9, pref: 'cut', meet: ['summer1', 'newyear', 'gw', 'summer2'] },
      remote: { name: '遠方の子世代', wtp: 1.2, pref: 'watch', meet: ['summer1', 'newyear'] },
      heir: { name: '相続したばかりの人', wtp: 1.1, pref: 'full', meet: ['newyear'] },
      seller: { name: '売る・貸すを考える人', wtp: 1.0, pref: 'watch', meet: ['summer1', 'newyear', 'gw', 'summer2'] },
      free: { name: '無料窓口で十分な人', wtp: 0.7, pref: 'cut', meet: ['summer1', 'newyear', 'gw', 'summer2'] },
    },
    NOT_PREF_PENALTY: 0.1,
    // v3.1：持ち主ごとの決まり。rep＝契約に要る地域の信頼、ready＝自分で刈れるうちは頼まない（その帰省の時期から）、open＝初めて会ったときに望みを話す
    OWNER_RULES: {
      1: { rep: 45, open: true }, 2: { rep: 35 }, 3: { rep: 40 }, 4: { rep: 40, ready: 'gw' }, 5: { rep: 38 }, 6: { rep: 50 },
      7: { rep: 42 }, 8: { rep: 40, ready: 'newyear' }, 9: { rep: 50 }, 10: { rep: 42 }, 11: { rep: 50 }, 12: { rep: 45, open: true },
    },
    GAMBLE_REP: 15,
    // v3.1：害獣。荒れ放題が6ターン（3か月）続いた区画にイノシシが住みつく（同時に2か所まで）。刈って見通しがよくなり1か月たつと去る
    BOAR: { settle: 6, leave: 2, max: 2, sat: -2, rep: -1, fence: 8000, fenceCoop: 5000, deerFence: 2, trap: 4, trapCoop: 2, deer: [9, 11] },   // trap：駆除を頼んでから捕まえるまでのターン（組合長の物語が進むと早い）。deer：奥の山ぎわでシカが出る区画   // 柵は市の補助で、自己負担を減らした額   // 望みより上の種類は、信頼がこれだけ上回っていれば受けてもらえることがある
    CONTRACTORS: {
      coop: { name: '谷の営農組合', unit: 6000, machine: true, cap: 3, summer: 1 },
      share: { name: '機械を共同で使う会', unit: 7000, machine: true, cap: 2, summer: 2, oddOnly: true },
      senpai: { name: '元気な先輩たち', unit: 9000, machine: false, cap: 2, summer: 2, heatOff: true },
      young: { name: '移住してきた若手', unit: 11000, machine: false, cap: 2, summer: 2, photoFree: true },
    },
    // 協力者との仲
    REL: {
      start: { coop: 20, share: 0, senpai: 10, young: 0 },
      work: 30,      // 遠隔で仕事を頼める
      good: 60,      // 頼りになる（繁忙期の枠+1、写真を自分から送る）
      talk: 4, help: 10, gather: 5, goodJob: 3, overbook: -20,
      decay: 0,      // v3：仲は物語の進み（読んだ章の数）から決まるので、時間では下がらない
    },
    // 地域の信頼
    TRUST: { visit: 5, event: 3, help: 2, clean: 5, complaint: -3, cancel: -5, gatherSkip: -3, referral: 60, trashLeft: -5 },
    OWNER_TRUST: { meet: 40, talk: 10 },
    SAT: {
      start: 50, startPref: 60, hear: 10, met: 10, delivered: 5, missing: -15, extraPhoto: 8,
      rough: -5, ruin: -15, complaint: -10, reject: -10, billRestore: -30,
      cancel: 20, referral: 80,
    },
    LABOR: {
      hearRemote: 3, propose: 1, area: 1, job: 0.5, photo: 1, ledger: 0.5, winter: 0.5,
      record: 2, trash: 1, restoreWork: 2, convert: 2, refer: 1, reserve: 3,
    },
    COMPLAINT_COST: 2000,
    TEMPLATE_WINTER: 0.5,
    MECHS: {
      template: { name: '写真報告のひな形', cost: 10000 },
      map: { name: '区画地図', cost: 10000 },
    },
    WATCH: { labor: 0.5, cost: 2000, perContractor: 2 },
    FATHER: { uses: 3, labor: 1, shorten: 2 },
    PROC: { labor: 3, turns: 4, visitLeft: 1 },   // 貸し出す・整え直すの手続き
    LEND_REL: 60, BORROWERS: ['coop', 'young'],
    RESTORE: { from: 9, to: 16, max: 2, cost: 60000 },
    PEAK: { months: [6, 7], mul: 1.3 },   // 繁忙期の割増（夏の予約をした協力者には付かない）
    RENT: { day: 3000, member: 10000, memberDisc: 0.8 },
    RESERVE: { from: 13, to: 16, remoteRel: 60, visitRel: 30 },
    EXITS: {
      lend: { rep: 8, sat: 20, satSeller: 30, grass: 10 },
      restore: { rep: 10, sat: 20, grass: 5 },
      convert: { rep: 0, sat: 10 },
      refer: { rep: 5, repFree: 10, sat: 10 },
    },
    LETTER: { turn: 3, n: 2 },
    REFERRAL_EVERY: 4,
    HOUR: { labor: 0.5, visitDay: 10 },
    END: { profit: 0, green: 0.55 },
    VISITS: [
      { id: 'summer1', after: 0, days: 7, cost: 40000, month: 8, name: '1年目の夏休み' },
      { id: 'newyear', after: 8, days: 7, cost: 40000, month: 12, name: '年末年始', optional: true, decideAt: 5, noGrow: true },
      { id: 'gw', after: 16, days: 3, cost: 40000, month: 5, name: 'ゴールデンウィーク', optional: true, decideAt: 9 },
      { id: 'summer2', after: 22, days: 5, cost: 40000, month: 8, name: '2年目の夏休み' },
    ],
    WEATHER_TABLE: [
      { months: [3, 4, 5], p: { sun: 0.7, rain: 0.3 } },
      { months: [6], p: { sun: 0.3, rain: 0.5, storm: 0.2 } },
      { months: [7], half: 0, p: { sun: 0.4, rain: 0.4, storm: 0.2 } },
      { months: [7], half: 1, p: { sun: 0.4, storm: 0.1, heat: 0.5 } },
      { months: [8], p: { sun: 0.4, storm: 0.1, heat: 0.5 } },
      { months: [9], p: { sun: 0.5, rain: 0.3, storm: 0.2 } },
      { months: [10, 11, 12, 1, 2], p: { sun: 0.8, rain: 0.2 } },
    ],
    PARCELS: [
      { id: 1, name: '入口の大田', area: 0, size: 'L', machine: true, terrace: false, use: 'fallow', grass: 30, type: 'seller' },
      { id: 2, name: '県道ぞいの畑', field: true, area: 0, size: 'S', machine: true, terrace: false, use: 'idle', grass: 45, type: 'free' },
      { id: 3, name: 'ため池下の田', area: 0, size: 'M', machine: true, terrace: false, use: 'fallow', grass: 40, type: 'remote' },
      { id: 4, name: 'お地蔵さんの田', area: 0, size: 'S', machine: false, terrace: true, use: 'fallow', grass: 15, type: 'neighbor' },
      { id: 5, name: '中ほどの長田', area: 1, size: 'L', machine: true, terrace: false, use: 'fallow', grass: 30, type: 'free' },
      { id: 6, name: '竹やぶ脇の畑', field: true, area: 1, size: 'M', machine: false, terrace: false, use: 'idle', grass: 60, type: 'heir' },
      { id: 7, name: '段々の三枚田', area: 1, size: 'M', machine: false, terrace: true, use: 'fallow', grass: 45, type: 'remote' },
      { id: 8, name: '柿の木の畑', field: true, area: 1, size: 'S', machine: true, terrace: false, use: 'fallow', grass: 15, type: 'neighbor' },
      { id: 9, name: '奥の棚田', area: 2, size: 'M', machine: false, terrace: true, use: 'idle', grass: 55, type: 'heir' },
      { id: 10, name: '沢沿いの田', area: 2, size: 'S', machine: false, terrace: false, use: 'idle', grass: 65, type: 'remote' },
      { id: 11, name: '峠道の畑', field: true, area: 2, size: 'S', machine: false, terrace: false, use: 'idle', grass: 75, type: 'heir' },
      { id: 12, name: '奥の大田', area: 2, size: 'L', machine: true, terrace: false, use: 'fallow', grass: 35, type: 'seller' },
    ],
    AREAS: ['入口', '中ほど', '奥'],
    // 地主が相談したくなるターン（会っているか、聞き込みで分かっていれば相談が届く）
    NEED_AT: { 1: 1, 3: 1, 7: 2, 12: 2, 2: 3, 5: 3, 6: 4, 10: 11, 9: 9, 11: 15, 4: 13, 8: 17 },
    // 相談が来るまで地主が自分で刈っている区画（区画ID → 自分で刈るのをやめるターン）
    SELF_UNTIL: { 4: 13, 8: 17 },
  };

  // ───────────────────────── 乱数 ─────────────────────────
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ───────────────────────── 暦 ─────────────────────────
  function monthOf(t) { return ((8 + Math.floor((t - 1) / 2)) % 12) + 1; }
  function halfOf(t) { return (t - 1) % 2; }
  function yearOf(t) { return monthOf(t) >= 9 ? CONFIG.YEAR0 : CONFIG.YEAR0 + 1; }
  function isSummer(t) { const m = monthOf(t); return m >= 6 && m <= 9; }
  function isWinterReport(t) { const m = monthOf(t); return (m >= 11 || m <= 3) && t % 2 === 0; }
  function turnLabel(t) { return `${monthOf(t)}月${halfOf(t) ? '後半' : '前半'}`; }
  function laborCapOf(t) { return CONFIG.LABOR_BY_MONTH[monthOf(t)]; }
  const visitDef = id => CONFIG.VISITS.find(v => v.id === id);

  function genWeather(rng) {
    const w = [null];
    for (let t = 1; t <= CONFIG.TURNS; t++) {
      const m = monthOf(t), h = halfOf(t);
      const row = CONFIG.WEATHER_TABLE.find(r => r.months.includes(m) && (r.half === undefined || r.half === h));
      const p = Object.assign({}, row.p);
      if (w[t - 1] === 'storm' && p.storm) { const x = p.storm; delete p.storm; p.sun = (p.sun || 0) + x; }
      const x = rng(); let acc = 0, pick = 'sun';
      for (const k of Object.keys(p)) { acc += p[k]; if (x < acc) { pick = k; break; } }
      w.push(pick);
    }
    return w;
  }

  // ───────────────────────── 状態 ─────────────────────────
  function newGame(seed) {
    if (seed === undefined) seed = (Math.random() * 2 ** 31) | 0;
    const rng = mulberry32(seed);
    const s = {
      v: CONFIG.VERSION, seed, turn: 0, mode: 'visitPending', pendingVisit: 'summer1', visit: null,
      phase: 'idle', over: false,
      money: CONFIG.START_MONEY, rep: CONFIG.START_REP, priceMul: 1.0, windowOpen: false,
      laborUsed: 0, records: 0, recordedThisTurn: false,
      mechs: { template: false, map: false, member: false },
      rel: Object.assign({}, CONFIG.REL.start),
      youngMet: false, restoreKnown: false, fatherUses: CONFIG.FATHER.uses,
      plannedVisits: {}, visitsDone: [], reserved: {}, coopOverbooked: false,
      weather: genWeather(rng),
      parcels: CONFIG.PARCELS.map(p => ({
        id: p.id, grass: p.grass, status: CONFIG.SELF_UNTIL[p.id] ? 'self' : 'none',
        // 地主
        met: false, known: false, clues: 0, ownerTrust: 0,
        consulted: false, heard: false, needAt: CONFIG.NEED_AT[p.id], lostNeed: false,
        // 契約
        plan: null, fee: 0, sat: null, preSat: 0, contractTurn: null, noProposeUntil: 0,
        roughTurns: 0, ruinTurns: 0, referredBySat: false, exit: null, mowedThisTurn: false, rice: false,
        // 情報
        seenAt: null, seenGrass: null,
      })),
      jobs: [], carry: [], restoreUsed: 0, watches: [],
      trash: null, cards: [], log: [], pendingReports: [],
      green: [], greenSummer: [], lastReferral: -99,
      stats: {
        fees: 0, pay: { coop: 0, share: 0, senpai: 0, young: 0 }, jobsBy: { coop: 0, share: 0, senpai: 0, young: 0 }, opening: 0, restore: 0, mech: 0,
        travel: 0, rent: 0, watch: 0, apology: 0, gatherFine: 0,
        labor: { hear: 0, arrange: 0, report: 0, exit: 0, record: 0, watch: 0, other: 0 },
        visitDays: 0, visits: { summer1: null, newyear: null, gw: null, summer2: null },
        maxContracts: 0, contractTurns: 0, mows: 0, selfMows: 0, complaints: 0, missing: 0, cancels: 0,
        exits: { lend: 0, restore: 0, convert: 0, refer: 0 },
        consults: 0, lostConsults: 0, staleTurns: 0, staleComplaints: 0,
      },
    };
    return s;
  }

  const P = (s, id) => s.parcels.find(p => p.id === id);
  const D = id => CONFIG.PARCELS.find(p => p.id === id);
  function log(s, kind, text, extra) { s.log.push(Object.assign({ t: s.turn, kind, text }, extra || {})); }
  function card(s, kind, data) { s.cards.push(Object.assign({ kind, t: s.turn }, data)); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function now(s) { return s.mode === 'visit' ? s.turn + 0.5 : s.turn; }
  function addRep(s, d) { s.rep = clamp(s.rep + d, 0, 100); }
  function addRel(s, cid, d) { s.rel[cid] = clamp((s.rel[cid] || 0) + d, 0, 100); }
  function relTier(v) { return v >= CONFIG.REL.good ? 3 : v >= CONFIG.REL.work ? 2 : v >= 1 ? 1 : 0; }

  function stateOf(g) {
    if (g >= CONFIG.TH.ruin) return 'ruin';
    if (g >= CONFIG.TH.rough) return 'rough';
    if (g >= CONFIG.TH.grow) return 'grow';
    return 'neat';
  }
  // 見えている草の様子（情報の新しさを含む）
  function seen(s, pid) {
    const p = P(s, pid);
    if (p.seenAt === null) return { grass: null, age: Infinity, level: 'never' };
    const age = now(s) - p.seenAt;
    const level = age < 2 ? 'fresh' : age < 4 ? 'fading' : 'stale';
    return { grass: p.seenGrass, age, level };
  }
  function see(s, pid) { const p = P(s, pid); p.seenAt = now(s); p.seenGrass = p.grass; }
  function ownerReachable(p) { return p.met || p.known; }

  // ───────────────────────── 帰省 ─────────────────────────
  function decideVisit(s, vid, go) {
    const v = visitDef(vid);
    if (!v || !v.optional || s.mode !== 'remote' || s.turn !== v.decideAt) return { ok: false, reason: 'notNow' };
    s.plannedVisits[vid] = !!go;
    log(s, 'decide', `${v.name}に${go ? '帰る' : '帰らない'}`);
    return { ok: true };
  }
  function visitStart(s) {
    if (s.mode !== 'visitPending') return { ok: false };
    const v = visitDef(s.pendingVisit);
    s.mode = 'visit'; s.pendingVisit = null;
    s.visit = { id: v.id, day: 1, days: v.days, talked: {}, helped: {}, rentToday: false };
    s.money -= v.cost; s.stats.travel += v.cost;
    addRep(s, CONFIG.TRUST.visit);
    s.stats.visits[v.id] = { start: { money: s.money + v.cost, rep: s.rep - CONFIG.TRUST.visit }, contractsBefore: s.parcels.filter(p => p.status === 'contract').length };
    if (v.id === 'newyear') s.restoreKnown = true;   // 集会所の掲示で整備事業を知る
    log(s, 'visit', `${v.name}の帰省（往復${v.cost}円）`);
    return { ok: true, visit: v };
  }
  // 1日が終わる：草が伸びる
  function visitNextDay(s) {
    if (s.mode !== 'visit') return { ok: false };
    const v = visitDef(s.visit.id);
    if (!v.noGrow) {
      const g = CONFIG.GROWTH[v.month] / 15;
      for (const p of s.parcels) growParcel(s, p, g, 1);
    }
    s.stats.visitDays++;
    s.visit.talked = {}; s.visit.rentToday = false;
    if (s.visit.day >= s.visit.days) return visitEnd(s);
    s.visit.day++;
    return { ok: true, day: s.visit.day };
  }
  function visitEnd(s) {
    const v = visitDef(s.visit.id);
    s.visitsDone.push(v.id);
    const st = s.stats.visits[v.id];
    st.contractsAfter = s.parcels.filter(p => p.status === 'contract').length;
    st.repGain = s.rep - st.start.rep;
    recordGreen(s, v.month >= 6 && v.month <= 9);
    s.visit = null;
    if (v.id === 'summer2') { s.mode = 'end'; s.over = true; s.phase = 'end'; s.result = result(s); return { ok: true, end: true }; }
    s.mode = 'remote';
    s.turn++;
    beginTurn(s);
    return { ok: true };
  }
  function inVisit(s, ids) { return s.mode === 'visit' && (!ids || ids.includes(s.visit.id)); }
  function canMeet(s, pid) {
    if (s.mode !== 'visit') return false;
    return CONFIG.TYPES[D(pid).type].meet.includes(s.visit.id);
  }
  // 地主に会う（訪ねる）：相談が始まり、聞き取りも済む
  function meetOwner(s, pid) {
    const p = P(s, pid);
    if (!canMeet(s, pid)) return { ok: false, reason: 'away' };
    const first = !p.met;
    p.met = true; p.known = true; p.rejectedMul = undefined;
    if (!first || (CONFIG.OWNER_RULES[pid] || {}).open) p.wishKnown = true;   // 2回目に話すと（寄り合いの2人は初めから）望みが分かる
    if (first) p.ownerTrust = Math.max(p.ownerTrust, CONFIG.OWNER_TRUST.meet);
    else p.ownerTrust = clamp(p.ownerTrust + CONFIG.OWNER_TRUST.talk, 0, 100);
    if (p.status === 'contract') { p.sat = clamp(p.sat + CONFIG.SAT.met, 0, 100); return { ok: true, contract: true }; }
    if (p.status === 'self') return { ok: true, self: true };
    if (p.status === 'none' && !p.exit) {
      if (!p.consulted) { p.consulted = true; s.stats.consults++; log(s, 'consult', `${D(pid).name}の地主と会って相談`, { pid }); }
      if (!p.heard) { p.heard = true; p.preSat += CONFIG.SAT.hear; }
    }
    return { ok: true, info: ownerInfo(pid) };
  }
  // 聞き込みで地主の手がかりを得る（3つで分かる）。相続した人は遠方に住んでいて、
  // 近所の聞き込みでは分からない（墓参りや親戚の集まり、父の知らせ、紹介でだけ分かる）
  function addClue(s, pid, n, source) {
    const p = P(s, pid);
    if (p.known) return { ok: true, known: true };
    if (D(pid).type === 'heir' && source !== 'grave') return { ok: false, reason: 'heir' };
    p.clues += n || 1;
    if (p.clues >= 3) { p.known = true; log(s, 'known', `${D(pid).name}の地主が分かった`, { pid }); }
    return { ok: true, known: p.known, clues: p.clues };
  }
  function visitTalk(s, cid) {
    if (s.mode !== 'visit') return { ok: false };
    if (cid === 'young' && !s.youngMet) return { ok: false, reason: 'unknown' };
    if (s.visit.talked[cid]) return { ok: false, reason: 'already' };
    s.visit.talked[cid] = true; if (!s.story) addRel(s, cid, CONFIG.REL.talk); return { ok: true };   // v3.2：物語がある遊びでは、仲は読んだ章の数だけで決まる
  }
  function visitHelp(s, cid) {
    if (s.mode !== 'visit') return { ok: false };
    if (cid === 'young' && !s.youngMet) return { ok: false, reason: 'unknown' };
    if (!s.story) addRel(s, cid, CONFIG.REL.help); addRep(s, CONFIG.TRUST.help); return { ok: true };
  }
  function meetYoung(s) { s.youngMet = true; return { ok: true }; }
  // 集落の一斉草刈り
  function gathering(s, attend) {
    if (s.mode !== 'visit') return { ok: false };
    if (attend) {
      addRep(s, CONFIG.TRUST.visit);
      if (!s.story) { ['coop', 'share', 'senpai'].forEach(c => addRel(s, c, CONFIG.REL.gather)); if (s.youngMet) addRel(s, 'young', CONFIG.REL.gather); }
    } else {
      s.money -= 3000; s.stats.gatherFine += 3000; addRep(s, CONFIG.TRUST.gatherSkip);
    }
    return { ok: true };
  }
  // 自分で刈る（quality 0..1：刈った割合）
  function selfMow(s, pid, quality) {
    if (s.mode !== 'visit') return { ok: false };
    const p = P(s, pid); const q = quality === undefined ? 1 : quality;
    if (p.status === 'converted') return { ok: false };
    p.grass = Math.round((CONFIG.MOW_TO + (1 - q) * p.grass * 0.6) * 10) / 10;
    see(s, pid); s.stats.selfMows++;
    if (p.status === 'contract') p.sat = clamp(p.sat + CONFIG.SAT.delivered, 0, 100);
    else if (p.met || p.known) p.preSat += 5;
    return { ok: true, grass: p.grass };
  }
  function rentMachine(s) {
    if (s.mode !== 'visit' || s.visit.rentToday) return { ok: false };
    if (s.rel.share < CONFIG.REL.work) return { ok: false, reason: 'rel' };
    s.money -= CONFIG.RENT.day; s.stats.rent += CONFIG.RENT.day; s.visit.rentToday = true; return { ok: true };
  }
  function joinShare(s) {
    if (s.mechs.member) return { ok: false, reason: 'already' };
    if (s.rel.share < CONFIG.REL.work) return { ok: false, reason: 'rel' };
    s.money -= CONFIG.RENT.member; s.stats.mech += CONFIG.RENT.member; s.mechs.member = true; return { ok: true };
  }
  // 窓口を開く（1年目の夏の最終日の夜。開かなかった場合は次の帰省で開ける）
  function openWindow(s, priceMul) {
    if (s.windowOpen) return { ok: false, reason: 'already' };
    if (s.mode !== 'visit') return { ok: false, reason: 'notNow' };   // v3：帰省中ならいつでも開ける（寄り合いで開くのがふつう）
    s.windowOpen = true; s.money -= CONFIG.OPENING_COST; s.stats.opening += CONFIG.OPENING_COST;
    if (priceMul !== undefined && CONFIG.PRICE_STEPS.some(x => Math.abs(x - priceMul) < 1e-9)) s.priceMul = priceMul;
    log(s, 'open', '窓口を開いた');
    return { ok: true };
  }
  // 帰省中に手続きを進める（関係者と顔を合わせる）
  function procVisit(s, pid) {
    const p = P(s, pid);
    if (s.mode !== 'visit' || !p.exit || !(p.exit.kind === 'lend' || p.exit.kind === 'restore')) return { ok: false };
    const target = s.turn + CONFIG.PROC.visitLeft;
    if (p.exit.doneAt > target) p.exit.doneAt = target;
    return { ok: true, doneAt: p.exit.doneAt };
  }
  // GWの帰省で夏の予約
  function reserveVisit(s, cid) {
    if (!inVisit(s, ['gw'])) return { ok: false };
    if (s.rel[cid] < CONFIG.RESERVE.visitRel || s.reserved[cid]) return { ok: false };
    s.reserved[cid] = true; return { ok: true };
  }
  // 年末年始：相続の相談（最大2件）
  function newYearHeirs(s) {
    if (!inVisit(s, ['newyear'])) return [];
    const out = [];
    const heirs = s.parcels.filter(q => D(q.id).type === 'heir' && !q.consulted && q.status === 'none').sort((a, b) => (b.letterHeir ? 1 : 0) - (a.letterHeir ? 1 : 0));
    for (const p of heirs.slice(0, 2)) {
      p.known = true; p.met = true; p.ownerTrust = CONFIG.OWNER_TRUST.meet;
      p.consulted = true; p.heard = true; p.preSat += CONFIG.SAT.hear; s.stats.consults++;
      out.push(p.id); log(s, 'consult', `親戚の集まりで${D(p.id).name}の相続の相談`, { pid: p.id });
    }
    return out;
  }

  // ───────────────────────── 遠隔：ターン開始 ─────────────────────────
  function beginTurn(s) {
    const t = s.turn;
    s.phase = 'act';
    s.cards = [];
    s.laborUsed = 0;
    s.recordedThisTurn = false;
    s.coopOverbooked = false;
    s.watches = [];
    s.parcels.forEach(p => { p.mowedThisTurn = false; });
    s.jobs = s.carry.map(j => Object.assign({}, j, { prepaid: true }));
    s.carry = [];
    if (s.apology) { const a = Math.min(s.apology, laborCapOf(t)); s.laborUsed += a; s.stats.labor.other += a; s.apology = 0; }
    // 協力者との仲は、会わないと少しずつ薄れる
    Object.keys(s.rel).forEach(c => { if (s.rel[c] > CONFIG.REL.work) s.rel[c] = Math.max(CONFIG.REL.work, s.rel[c] - CONFIG.REL.decay); });
    // 手続きの完了
    s.parcels.forEach(p => { if (p.exit && p.exit.doneAt <= t) finishExit(s, p); });

    if (t === 1) card(s, 'story', { key: 'remoteStart' });
    if (CONFIG.PRICE_TURNS.includes(t) && s.windowOpen) card(s, 'price', {});
    const nyDecide = visitDef('newyear').decideAt, gwDecide = visitDef('gw').decideAt;
    if (t === nyDecide) card(s, 'decide', { vid: 'newyear' });
    if (t === gwDecide) card(s, 'decide', { vid: 'gw' });
    if (t === 10 && !s.restoreKnown) { s.restoreKnown = true; card(s, 'story', { key: 'restoreNotice' }); }
    if (t === 10 && !s.visitsDone.includes('newyear')) fatherHeirNews(s);
    if (t === 5) { s.trash = 'open'; card(s, 'trash', { pid: 2 }); }

    // 地主が自分で刈るのをやめる
    s.parcels.forEach(p => { if (p.status === 'self' && CONFIG.SELF_UNTIL[p.id] === t) p.status = 'none'; });
    // 農業委員会からの手紙
    if (t === CONFIG.LETTER.turn) letters(s);
    // 相談の到着
    s.parcels.forEach(p => {
      if (p.consulted || p.status !== 'none' || p.exit) return;
      if (p.needAt !== null && p.needAt <= t) {
        if (ownerReachable(p)) consultArrive(s, p, p.met ? 'met' : 'known');
        else if (!p.lostNeed) { p.lostNeed = true; s.stats.lostConsults++; }
      }
    });
    // 紹介（地域の信頼が高いと、会っていない地主からも相談が来る）
    if (s.rep >= CONFIG.TRUST.referral && t - s.lastReferral >= CONFIG.REFERRAL_EVERY) {
      const cand = s.parcels.find(p => !p.consulted && p.status === 'none' && !p.exit && !ownerReachable(p) && D(p.id).type !== 'heir' && (p.lostNeed || p.needAt <= t + 4));
      if (cand) { cand.known = true; consultArrive(s, cand, 'referral'); s.lastReferral = t; }
    }
    if (!s.windowOpen) s.cards = s.cards.filter(c => c.kind !== 'consult');
  }
  function consultArrive(s, p, why) {
    if (!s.windowOpen) { return; }
    p.consulted = true; s.stats.consults++;
    card(s, 'consult', { pid: p.id, why });
    log(s, 'consult', `${D(p.id).name}の地主から相談`, { pid: p.id, why });
  }
  function letters(s) {
    const cands = s.parcels.filter(p => p.status === 'none' && !p.consulted && !p.exit).sort((a, b) => b.grass - a.grass).slice(0, CONFIG.LETTER.n);
    for (const p of cands) {
      card(s, 'letter', { pid: p.id }); p.survey = s.turn;   // v3.15：この手紙が農業委員会の「意向調査」。荒れたままなら5月に勧告（phone.js）
      const heir = D(p.id).type === 'heir';
      if (ownerReachable(p) || (s.rep >= CONFIG.TRUST.referral && !heir)) { p.known = true; consultArrive(s, p, 'letter'); }
      else if (heir) { p.letterHeir = true; log(s, 'letter', `${D(p.id).name}の相続人に農業委員会から手紙（年末年始に帰ってくるらしいと父から聞いた）`, { pid: p.id }); }
      else { p.known = true; p.needAt = Math.min(p.needAt, s.turn + 2); log(s, 'letter', `${D(p.id).name}の地主に農業委員会から手紙（父から聞いた）`, { pid: p.id }); }
    }
  }
  function fatherHeirNews(s) {
    const p = s.parcels.find(q => D(q.id).type === 'heir' && !q.consulted && q.status === 'none');
    if (p) { p.known = true; consultArrive(s, p, 'father'); }
  }

  // ───────────────────────── 手間 ─────────────────────────
  function jobLabor(s) {
    const areas = new Set(); let n = 0;
    s.jobs.forEach(j => { if (!j.prepaid) { areas.add(D(j.pid).area); n += j.kind === 'restore' ? CONFIG.LABOR.restoreWork / CONFIG.LABOR.job : 1; } });
    const areaCost = s.mechs.map ? CONFIG.LABOR.area / 2 : CONFIG.LABOR.area;
    return areas.size * areaCost + n * CONFIG.LABOR.job + s.watches.length * CONFIG.WATCH.labor;
  }
  function laborCap(s) { return Infinity; }   // v3：遠隔の手間は「1回の電話の夜で決められるのは3件まで」で表す
  function laborLeft(s) { return laborCap(s) - s.laborUsed - jobLabor(s); }
  function spend(s, amount, cat) {
    if (s.mode === 'visit') return true;
    if (laborLeft(s) + 1e-9 < amount) return false;
    s.laborUsed += amount; s.stats.labor[cat] += amount; return true;
  }

  // ───────────────────────── 地主とのやり取り ─────────────────────────
  function hear(s, pid) {
    const p = P(s, pid);
    if (!p.consulted || p.heard) return { ok: false, reason: 'already' };
    const cost = p.met ? 0 : CONFIG.LABOR.hearRemote;
    if (!spend(s, cost, 'hear')) return { ok: false, reason: 'labor' };
    p.heard = true; p.preSat += CONFIG.SAT.hear;
    log(s, 'hear', `${D(pid).name}の地主に聞き取り`, { pid });
    return { ok: true, info: ownerInfo(pid) };
  }
  function ownerInfo(pid) { const ty = CONFIG.TYPES[D(pid).type]; return { type: D(pid).type, typeName: ty.name, wtp: ty.wtp, pref: ty.pref }; }
  function feeOf(pid, plan, mul) { return Math.round(CONFIG.PLANS[plan].base * CONFIG.SIZE[D(pid).size] * mul / 100) * 100; }

  // v3.1：いつ持ちかけたか（同じ帰省・同じ電話の夜のうちは、同じ種類で持ちかけ直せない）
  function whenKey(s) { return s.mode === 'visit' && s.visit ? 'v:' + s.visit.id : 't:' + s.turn; }
  const PLAN_ORDER = { cut: 0, watch: 1, full: 2 };
  function canPropose(s, pid, plan) {
    const p = P(s, pid);
    if (!s.windowOpen) return { ok: false, reason: 'closed' };
    if (!p.met && !p.consulted) return { ok: false, reason: 'notMet' };
    if (p.status !== 'none' && p.status !== 'self') return { ok: false, reason: 'status' };
    if (p.exit) return { ok: false, reason: 'exit' };
    if (now(s) < p.noProposeUntil) return { ok: false, reason: 'wait' };
    const rj = p.reject;
    if (rj && rj.key === whenKey(s)) {
      if (rj.gamble) return { ok: false, reason: 'gambled' };
      if (plan && rj.plans.includes(plan)) return { ok: false, reason: 'same' };
      if (!plan && Object.keys(CONFIG.PLANS).every(k => rj.plans.includes(k))) return { ok: false, reason: 'same' };
    }
    return { ok: true };
  }
  // 持ち主の判断：時期 → 信頼 → 中身 → 値段 の順に確かめ、最初に引っかかったものを理由にする
  function judge(s, pid, plan, mul) {
    const ty = CONFIG.TYPES[D(pid).type], R = CONFIG.OWNER_RULES[pid] || { rep: 0 }, p = P(s, pid), all = [];
    let ready = null, want = null, gamble = false;
    if (R.ready) { const v = CONFIG.VISITS.find(x => x.id === R.ready); if (s.turn < v.after) { all.push('timing'); ready = R.ready; } }
    const bonus = { great: 10, good: 5 }[p.mowGrade] || 0;   // 山場をきれいに刈ってもらった持ち主は、少し早く信頼してくれる
    if (s.rep + bonus < R.rep && !p.trialOk) all.push('trust');   // v3.2：一度うまく刈ってみせた持ち主は「まだよく知らん」と言わない
    const d = PLAN_ORDER[plan] - PLAN_ORDER[ty.pref];
    let limit = ty.wtp + (p.met ? 0.05 : 0) + (p.kankoku ? 0.05 : 0) + ({ great: 0.2, good: 0.1 }[p.mowGrade] || 0) + (s.me && s.me.lv && s.me.lv.people ? 0.03 * s.me.lv.people : 0);
    if (d < 0) { all.push('fit'); want = ty.pref; }
    if (d > 0) {   // 望みより上の種類：信頼が十分なら受けてもらえる（賭け）
      gamble = true;
      if (s.rep + bonus < R.rep + CONFIG.GAMBLE_REP) { all.push('fit'); want = ty.pref; }
      limit -= CONFIG.NOT_PREF_PENALTY / 2;
    }
    if (mul > limit + 1e-9) all.push('price');
    if (!all.length) return { ok: true, gamble, all };
    return { ok: false, reason: all[0], all, ready, want, gamble: gamble && all[0] === 'fit' ? true : gamble };
  }
  function willAccept(s, pid, plan, mul) { return judge(s, pid, plan, mul).ok; }
  function propose(s, pid, plan) {
    const c = canPropose(s, pid, plan); if (!c.ok) return c;
    const p = P(s, pid), j = judge(s, pid, plan, s.priceMul);
    if (j.ok) {
      p.status = 'contract'; p.plan = plan; p.fee = feeOf(pid, plan, s.priceMul); p.contractTurn = s.turn; p.reject = null; p.wishKnown = true;
      if (CONFIG.PREPAID) { const pay = prepaidOf(p.fee, s.turn); s.money += pay; s.stats.fees += pay; p.paid = pay; }
      const pref = CONFIG.TYPES[D(pid).type].pref === plan;
      p.sat = clamp((pref || j.gamble ? CONFIG.SAT.startPref : CONFIG.SAT.start) + p.preSat, 0, 100);
      log(s, 'contract', `${D(pid).name}と${CONFIG.PLANS[plan].name}で契約（年${p.fee}円）`, { pid });
      return { ok: true, accepted: true, fee: p.fee, gamble: j.gamble };
    }
    const key = whenKey(s);
    if (!p.reject || p.reject.key !== key) p.reject = { key, plans: [] };
    p.reject.plans.push(plan); p.reject.reason = j.reason; if (j.gamble) p.reject.gamble = true;
    if (j.reason === 'fit') p.wishKnown = true;   // 中身が合わないと、何を望んでいるかを言ってくれる
    log(s, 'reject', `${D(pid).name}の地主に断られた`, { pid, reason: j.reason });
    return { ok: true, accepted: false, reason: j.reason, want: j.want, ready: j.ready, gamble: j.gamble };
  }
  function setPrice(s, mul) {
    if (!(s.mode === 'remote' && CONFIG.PRICE_TURNS.includes(s.turn))) return { ok: false, reason: 'turn' };
    if (!CONFIG.PRICE_STEPS.some(x => Math.abs(x - mul) < 1e-9)) return { ok: false, reason: 'value' };
    s.priceMul = mul; return { ok: true };
  }

  // ───────────────────────── 協力者と手配 ─────────────────────────
  function capOf(s, cid) {
    const c = CONFIG.CONTRACTORS[cid], t = s.turn;
    if (s.rel[cid] < CONFIG.REL.work) return 0;
    if (cid === 'young' && !s.youngMet) return 0;
    if (c.oddOnly && t % 2 === 0) return 0;
    if (c.heatOff && s.weather[t] === 'heat') return 0;
    let cap = isSummer(t) ? c.summer : c.cap;
    if (isSummer(t)) {
      if (s.rel[cid] >= CONFIG.REL.good) cap += 1;
      if (s.reserved[cid] && monthOf(t) >= 5 && monthOf(t) <= 8) cap += 1;
      if (cid === 'coop' && s.rep >= CONFIG.TRUST.referral) cap += 1;
    }
    return cap;
  }
  function usedOf(s, cid) { return s.jobs.filter(j => j.cid === cid).length; }
  function jobCost(s, pid, cid, kind, grass) {
    const d = D(pid), c = CONFIG.CONTRACTORS[cid];
    if (kind === 'restore') return Math.round(CONFIG.RESTORE.cost * CONFIG.SIZE[d.size]);
    let size = CONFIG.SIZE[d.size];
    if (c.machine && d.size === 'L') size = CONFIG.MACHINE_L;
    let cost = c.unit * size;
    if (d.terrace) cost *= CONFIG.TERRACE;
    if (stateOf(grass) === 'rough') cost *= CONFIG.ROUGH_COST;
    if (s && s.mechs.member && d.size === 'L') cost *= CONFIG.RENT.memberDisc;
    if (s && s.mode === 'remote' && CONFIG.PEAK.months.includes(monthOf(s.turn)) && !s.reserved[cid]) cost *= CONFIG.PEAK.mul;
    return Math.round(cost / 100) * 100;
  }
  function canAssign(s, pid, cid, kind) {
    kind = kind || 'mow';
    const p = P(s, pid), d = D(pid), c = CONFIG.CONTRACTORS[cid];
    if (!c) return { ok: false, reason: 'unknown' };
    if (s.mode !== 'remote' || s.phase !== 'act') return { ok: false, reason: 'phase' };
    if (p.status !== 'contract') return { ok: false, reason: 'notContract' };
    if (p.exit) return { ok: false, reason: 'exit' };
    if (s.jobs.some(j => j.pid === pid)) return { ok: false, reason: 'already' };
    const st = stateOf(p.grass);
    if (kind === 'mow' && st === 'ruin') return { ok: false, reason: 'ruin' };
    if (kind === 'restore') { if (st !== 'ruin') return { ok: false, reason: 'notRuin' }; if (!(cid === 'coop' || cid === 'senpai')) return { ok: false, reason: 'contractor' }; }
    if (c.machine && !d.machine) return { ok: false, reason: 'access' };
    if (s.rel[cid] < CONFIG.REL.work) return { ok: false, reason: 'rel' };
    const cap = capOf(s, cid), used = usedOf(s, cid);
    let overbook = false;
    if (used >= cap) {
      if (cid === 'coop' && isSummer(s.turn) && !s.coopOverbooked && cap > 0) overbook = true;
      else return { ok: false, reason: cap === 0 ? 'off' : 'full' };
    }
    const before = jobLabor(s);
    s.jobs.push({ pid, cid, kind });
    const after = jobLabor(s);
    s.jobs.pop();
    const need = after - before;
    if (laborLeft(s) + 1e-9 < need) return { ok: false, reason: 'labor', labor: need };
    return { ok: true, cost: jobCost(s, pid, cid, kind, p.grass), labor: need, overbook };
  }
  function assign(s, pid, cid, opts) {
    opts = opts || {};
    const kind = opts.kind || 'mow';
    const c = canAssign(s, pid, cid, kind); if (!c.ok) return c;
    const job = { pid, cid, kind, payBy: opts.payBy || 'self' };
    if (c.overbook) { s.coopOverbooked = true; job.overbook = true; }
    s.jobs.push(job);
    return Object.assign({ ok: true }, c);
  }
  function unassign(s, pid) {
    const i = s.jobs.findIndex(j => j.pid === pid && !j.prepaid);
    if (i < 0) return { ok: false };
    if (s.jobs[i].overbook) s.coopOverbooked = false;
    s.jobs.splice(i, 1); return { ok: true };
  }
  // 見回りを頼む
  function watchCap(s) { return Object.keys(CONFIG.CONTRACTORS).filter(c => s.rel[c] >= CONFIG.REL.work && (c !== 'young' || s.youngMet)).length * CONFIG.WATCH.perContractor; }
  function requestWatch(s, pid) {
    if (s.mode !== 'remote' || s.phase !== 'act') return { ok: false, reason: 'phase' };
    if (s.watches.includes(pid)) return { ok: false, reason: 'already' };
    if (s.watches.length >= watchCap(s)) return { ok: false, reason: 'cap' };
    if (laborLeft(s) + 1e-9 < CONFIG.WATCH.labor) return { ok: false, reason: 'labor' };
    s.watches.push(pid); return { ok: true };
  }
  // 父に頼む：kind = 'area'（地区の見回り）| 'proc'（手続きの代わり）
  function askFather(s, kind, arg) {
    if (s.mode !== 'remote' || s.fatherUses <= 0) return { ok: false, reason: 'uses' };
    if (laborLeft(s) + 1e-9 < CONFIG.FATHER.labor) return { ok: false, reason: 'labor' };
    if (kind === 'area') {
      spend(s, CONFIG.FATHER.labor, 'other');
      s.parcels.filter(p => D(p.id).area === arg).forEach(p => see(s, p.id));
    } else if (kind === 'proc') {
      const p = P(s, arg);
      if (!p.exit || !(p.exit.kind === 'lend' || p.exit.kind === 'restore')) return { ok: false, reason: 'noProc' };
      spend(s, CONFIG.FATHER.labor, 'other');
      p.exit.doneAt = Math.max(s.turn + 1, p.exit.doneAt - CONFIG.FATHER.shorten);
    } else return { ok: false };
    s.fatherUses--; return { ok: true };
  }
  // 見えている情報だけを使ったおまかせ手配（試算用・画面の「おまかせ」用）
  function autoAssign(s, opts) {
    opts = opts || {};
    const th = opts.threshold || 40;
    const targets = s.parcels.filter(p => {
      if (p.status !== 'contract' || p.exit || s.jobs.some(j => j.pid === p.id)) return false;
      const sv = seen(s, p.id);
      if (sv.grass === null) return true;
      const est = sv.grass + growthEstimate(s, p.id, sv.age);
      return est >= th && stateOf(p.grass) !== 'ruin';
    }).sort((a, b) => (seen(s, b.id).grass || 100) - (seen(s, a.id).grass || 100));
    const done = [];
    for (const p of targets) {
      if (stateOf(p.grass) === 'ruin') continue;
      const options = Object.keys(CONFIG.CONTRACTORS)
        .map(cid => ({ cid, r: canAssign(s, p.id, cid) })).filter(o => o.r.ok && !o.r.overbook)
        .sort((a, b) => a.r.cost - b.r.cost);
      if (!options.length) continue;
      assign(s, p.id, options[0].cid); done.push(p.id);
    }
    return done;
  }
  // 情報が古いときの見込み（月の伸びの平均で推定）
  function growthEstimate(s, pid, age) {
    if (!isFinite(age)) return 0;
    const d = D(pid); let g = 0; const k = Math.floor(age);
    for (let i = 0; i < k; i++) { const t = Math.max(1, s.turn - i); g += CONFIG.GROWTH[monthOf(t)] * CONFIG.USE_MUL[d.use]; }
    return g;
  }

  // ───────────────────────── その他の操作 ─────────────────────────
  function record(s) {
    if (s.recordedThisTurn) return { ok: false, reason: 'already' };
    if (!spend(s, CONFIG.LABOR.record, 'record')) return { ok: false, reason: 'labor' };
    s.records++; s.recordedThisTurn = true; return { ok: true };
  }
  function handleTrash(s, clean) {
    if (s.trash !== 'open') return { ok: false };
    if (clean) {
      if (!spend(s, CONFIG.LABOR.trash, 'other')) return { ok: false, reason: 'labor' };
      addRep(s, CONFIG.TRUST.clean); s.trash = 'cleaned';
    } else { addRep(s, CONFIG.TRUST.trashLeft); s.trash = 'left'; }
    return { ok: true };
  }
  function buyMech(s, key) {
    if (s.mechs[key]) return { ok: false, reason: 'already' };
    if (key === 'member') return joinShare(s);
    const m = CONFIG.MECHS[key]; if (!m) return { ok: false };
    s.money -= m.cost; s.stats.mech += m.cost; s.mechs[key] = true;
    return { ok: true };
  }
  // 遠隔で夏の予約（仲60以上）
  function reserveRemote(s, cid) {
    if (s.mode !== 'remote' || s.turn < CONFIG.RESERVE.from || s.turn > CONFIG.RESERVE.to) return { ok: false, reason: 'turn' };
    if (s.rel[cid] < CONFIG.RESERVE.remoteRel || s.reserved[cid]) return { ok: false, reason: 'rel' };
    if (!spend(s, CONFIG.LABOR.reserve, 'other')) return { ok: false, reason: 'labor' };
    s.reserved[cid] = true; return { ok: true };
  }

  // ───────────────────────── 出口 ─────────────────────────
  function borrower(s) { return CONFIG.BORROWERS.find(c => s.rel[c] >= CONFIG.LEND_REL && (c !== 'young' || s.youngMet)) || null; }
  function exitEligible(s, pid, kind) {
    const p = P(s, pid), d = D(pid);
    if (!p.consulted || p.exit) return false;
    if (!(p.status === 'none' || p.status === 'contract' || p.status === 'self')) return false;
    if (s.jobs.some(j => j.pid === pid)) return false;
    const st = stateOf(p.grass);
    if (kind === 'lend') return (d.machine || d.size !== 'S') && st !== 'ruin' && !!borrower(s);
    if (kind === 'restore') return s.restoreKnown && s.turn >= CONFIG.RESTORE.from && s.turn <= CONFIG.RESTORE.to && s.restoreUsed < CONFIG.RESTORE.max && (st === 'rough' || st === 'ruin');
    if (kind === 'convert') return d.size === 'S' && !d.machine && (d.use === 'idle' || st === 'ruin');
    if (kind === 'refer') return d.size === 'L' && d.machine;
    return false;
  }
  function exitLabor(s, pid, kind) {
    const base = { lend: CONFIG.PROC.labor, restore: CONFIG.PROC.labor, convert: CONFIG.LABOR.convert, refer: CONFIG.LABOR.refer }[kind];
    const p = P(s, pid);
    const disc = p.plan === 'full' && p.status === 'contract' && kind !== 'refer' ? 1 : 0;
    return s.mode === 'visit' ? 0 : Math.max(0, base - disc);
  }
  function startExit(s, pid, kind) {
    if (!exitEligible(s, pid, kind)) return { ok: false, reason: 'eligible' };
    const lab = exitLabor(s, pid, kind);
    if (!spend(s, lab, 'exit')) return { ok: false, reason: 'labor' };
    const p = P(s, pid);
    const wasContract = p.status === 'contract';
    if (kind === 'lend' || kind === 'restore') {
      const left = s.mode === 'visit' ? CONFIG.PROC.visitLeft : CONFIG.PROC.turns;
      p.exit = { kind, doneAt: s.turn + left, borrower: kind === 'lend' ? borrower(s) : null };
      if (kind === 'restore') s.restoreUsed++;
    } else {
      p.exit = { kind, doneAt: s.turn }; finishExit(s, p);
    }
    if (wasContract) { p.contractEnd = s.turn; refund(s, p, s.turn); }
    s.stats.exits[kind]++;
    log(s, 'exit', `${D(pid).name}の手続きを始めた（${kind}）`, { pid, kind });
    return { ok: true, labor: lab, wasContract };
  }
  // 前払い：2年目の夏までの残りの期間の分を受け取る
  function prepaidOf(fee, t) { return Math.round(fee * Math.max(0, CONFIG.TURNS - t) / CONFIG.TURNS / 100) * 100; }
  // 前払いの管理料のうち、残りの期間の分を返す
  function refund(s, p, t) {
    if (!CONFIG.PREPAID || !p.fee) return;
    const r = Math.min(p.paid || 0, prepaidOf(p.fee, t));
    s.money -= r; s.stats.fees -= r; s.stats.refund = (s.stats.refund || 0) + r;
  }
  function finishExit(s, p) {
    const E = CONFIG.EXITS, kind = p.exit.kind, typ = D(p.id).type;
    const satGain = kind === 'lend' ? (typ === 'seller' ? E.lend.satSeller : E.lend.sat) : E[kind].sat;
    if (p.sat !== null) p.sat = clamp(p.sat + satGain, 0, 100);
    if (kind === 'lend') { p.status = 'lent'; p.grass = Math.min(p.grass, E.lend.grass); addRep(s, E.lend.rep); if (monthOf(s.turn) >= 3 && monthOf(s.turn) <= 5) p.rice = true; }
    if (kind === 'restore') { p.status = 'restored'; p.grass = E.restore.grass; addRep(s, E.restore.rep); }
    if (kind === 'convert') { p.status = 'converted'; addRep(s, E.convert.rep); }
    if (kind === 'refer') { p.status = 'referred'; p.grass = Math.min(p.grass, CONFIG.SELF_CAP); addRep(s, typ === 'free' ? E.refer.repFree : E.refer.rep); }
    p.exit = null; p.plan = null;
    log(s, 'exitDone', `${D(p.id).name}の手続きが終わった（${kind}）`, { pid: p.id, kind });
  }

  // ───────────────────────── 半月を進める ─────────────────────────
  // v3.14：更新の話し合いで、持ち主がどこまで受け入れるか（値上げ幅に対するゆとり。0.1 なら1割まで納得）
  function renewRoom(s, p) {
    const ty = CONFIG.TYPES[D(p.id).type], R = CONFIG.RENEW;
    const st = stateOf(p.grass);
    let room = R.base                                               // 値上げは、だれでも気が進まない
      + (ty.wtp - 1) * 0.5                                            // 払える額（遠方の子世代はゆとり、無料窓口で十分な人は渋い）
      + ((p.sat === null ? 50 : p.sat) - 70) / 250                    // 満足（100で+0.12、50で−0.08）
      + (p.met ? 0.03 : 0) + Math.min(0.04, (p.ownerTrust || 0) / 2000)  // 会って話したことがあるか
      + ({ neat: 0.03, grow: 0, rough: -0.05, ruin: -0.1 }[st] || 0)   // いまの草の具合
      + ({ great: 0.05, good: 0.02 }[p.mowGrade] || 0)                 // 自分で刈ってみせた出来
      + (s.me && s.me.lv && s.me.lv.people ? 0.01 * s.me.lv.people : 0);
    room += (mulberry32((s.seed || 1) * 131 + p.id * 17)() - 0.5) * 2 * R.jitter;   // 持ち主の懐具合など、こちらから見えない事情
    return room;
  }
  function renew(s, t) {
    const R = CONFIG.RENEW, out = [];
    let delta = 0;
    for (const p of s.parcels) {
      if (p.status !== 'contract' || !p.fee || p.contractTurn >= R.turn) continue;
      const base = feeOf(p.id, p.plan, 1) || 1, oldMul = p.fee / base, newMul = s.priceMul;
      if (Math.abs(newMul - oldMul) < 0.005) continue;
      const oldFee = p.fee; let outcome, fee = oldFee;
      if (newMul < oldMul) { outcome = 'down'; fee = feeOf(p.id, p.plan, newMul); }
      else {
        const rise = newMul / oldMul - 1, room = renewRoom(s, p);
        outcome = room >= rise ? 'ok' : room >= rise / 2 ? 'half' : room >= R.keepFloor ? 'keep' : 'leave';
        if (outcome === 'ok') fee = feeOf(p.id, p.plan, newMul);
        if (outcome === 'half') fee = feeOf(p.id, p.plan, (oldMul + newMul) / 2);
      }
      if (outcome === 'leave') {
        refund(s, p, t);
        delta -= oldFee;
        p.status = 'none'; p.plan = null; p.noProposeUntil = t + 4; addRep(s, CONFIG.TRUST.cancel); s.stats.cancels++;
        log(s, 'renew', `${D(p.id).name}：料金の折り合いがつかず、更新しなかった`, { pid: p.id, outcome, oldFee, fee: 0 });
      } else {
        if (fee !== oldFee) {   // 前払いの残りの期間の分を、差額だけ受け取る（下げたときは返す）
          const d = prepaidOf(fee, t) - prepaidOf(oldFee, t);
          s.money += d; s.stats.fees += d; p.paid = (p.paid || 0) + d; p.fee = fee;
        }
        delta += fee - oldFee;
        p.sat = clamp((p.sat === null ? 50 : p.sat) + R.sat[outcome], 0, 100);
        log(s, 'renew', `${D(p.id).name}：${{ ok: '新しい料金で更新', half: '上げ幅を半分にして更新', keep: '今の料金のままで更新', down: '下げた料金で更新' }[outcome]}`, { pid: p.id, outcome, oldFee, fee });
      }
      out.push({ pid: p.id, outcome, oldFee, fee: outcome === 'leave' ? 0 : fee });
    }
    s.renewal = { turn: t, mul: s.priceMul, list: out, delta };
    return s.renewal;
  }
  function advance(s) {
    if (s.mode !== 'remote' || s.phase !== 'act') return { ok: false };
    const t = s.turn, storm = s.weather[t] === 'storm';
    if (t === CONFIG.RENEW.turn && s.priceRenew && !s.renewal) renew(s, t);
    const done = [];
    s.stats.labor.arrange += jobLabor(s) - s.watches.length * CONFIG.WATCH.labor;
    s.stats.labor.watch += s.watches.length * CONFIG.WATCH.labor;
    if (storm) {
      s.carry = s.jobs.map(j => Object.assign({}, j));
      log(s, 'storm', `大雨で作業を${s.carry.length}件持ち越し`);
    } else {
      for (const j of s.jobs) {
        const p = P(s, j.pid);
        const cost = jobCost(s, j.pid, j.cid, j.kind, p.grass);
        let payer = 'self';
        if (j.kind === 'restore' && j.payBy === 'owner') { payer = 'owner'; p.sat = clamp(p.sat + CONFIG.SAT.billRestore, 0, 100); }
        if (payer === 'self' && !j.prepaid) { s.money -= cost; if (j.kind === 'restore') s.stats.restore += cost; else s.stats.pay[j.cid] += cost; }
        p.grass = CONFIG.MOW_TO; p.mowedThisTurn = true; see(s, p.id);
        if (j.overbook) addRel(s, j.cid, CONFIG.REL.overbook);
        else if (!isSummer(t)) addRel(s, j.cid, CONFIG.REL.goodJob);
        s.stats.mows++;
        if (s.stats.jobsBy) s.stats.jobsBy[j.cid] = (s.stats.jobsBy[j.cid] || 0) + 1;
        done.push(j);
      }
      s.jobs = [];
      // 見回り
      for (const pid of s.watches) { s.money -= CONFIG.WATCH.cost; s.stats.watch += CONFIG.WATCH.cost; see(s, pid); }
    }
    if (storm) { s.watches.forEach(pid => see(s, pid)); s.money -= s.watches.length * CONFIG.WATCH.cost; s.stats.watch += s.watches.length * CONFIG.WATCH.cost; }
    // 仲60以上の協力者は、近くの区画の写真を自分から送ってくれる
    const goodOnes = Object.keys(CONFIG.CONTRACTORS).filter(c => s.rel[c] >= CONFIG.REL.good);
    if (goodOnes.length) {
      const stale = s.parcels.filter(p => p.status === 'contract').sort((a, b) => seen(s, b.id).age - seen(s, a.id).age).slice(0, goodOnes.length);
      stale.forEach(p => see(s, p.id));
    }
    // 報告
    const reps = [];
    for (const j of done) {
      const p = P(s, j.pid);
      if (p.status !== 'contract') continue;
      const freePhoto = CONFIG.CONTRACTORS[j.cid].photoFree;
      const photoCost = freePhoto ? 0 : (s.mechs.template ? CONFIG.LABOR.photo / 2 : CONFIG.LABOR.photo);
      reps.push({ pid: p.id, kind: 'mow', photoRequired: p.plan !== 'cut', ledgerRequired: p.plan === 'full', photoCost, ledgerCost: CONFIG.LABOR.ledger });
    }
    if (isWinterReport(t)) {
      s.parcels.filter(p => p.status === 'contract' && p.plan !== 'cut' && !p.mowedThisTurn).forEach(p => {
        reps.push({ pid: p.id, kind: 'winter', photoRequired: true, ledgerRequired: false, photoCost: s.mechs.template ? CONFIG.TEMPLATE_WINTER : CONFIG.LABOR.winter, ledgerCost: 0 });
      });
    }
    s.pendingReports = reps;
    s.phase = 'report';
    return { ok: true, storm, done, reports: reps };
  }
  function deliver(s, choices) {
    if (s.phase !== 'report') return { ok: false };
    choices = choices || {};
    const results = [];
    for (const r of s.pendingReports) {
      const p = P(s, r.pid);
      const ch = choices[r.pid] || {};
      let cost = 0;
      const wantPhoto = r.photoRequired || ch.photo;
      if (wantPhoto) cost += r.photoCost;
      if (r.ledgerRequired) cost += r.ledgerCost;
      const can = wantPhoto && (ch.send !== false) && laborLeft(s) + 1e-9 >= cost;
      if (r.photoRequired || r.ledgerRequired) {
        if (can && ch.send !== false) {
          spend(s, cost, 'report'); p.sat = clamp(p.sat + CONFIG.SAT.delivered, 0, 100); results.push({ pid: r.pid, delivered: true });
          if (r.kind === 'winter') see(s, r.pid);
        } else { p.sat = clamp(p.sat + CONFIG.SAT.missing, 0, 100); s.stats.missing++; results.push({ pid: r.pid, delivered: false }); }
      } else if (ch.photo && laborLeft(s) + 1e-9 >= r.photoCost) {
        spend(s, r.photoCost, 'report'); p.sat = clamp(p.sat + CONFIG.SAT.extraPhoto, 0, 100); results.push({ pid: r.pid, delivered: true, extra: true });
      } else results.push({ pid: r.pid, delivered: true, short: true });
    }
    s.pendingReports = [];
    settle(s);
    return { ok: true, results };
  }
  function autoChoices(s, extraPhotos) {
    const ch = {}; let left = laborLeft(s);
    for (const r of s.pendingReports.filter(r => r.photoRequired || r.ledgerRequired)) {
      const c = r.photoCost + (r.ledgerRequired ? r.ledgerCost : 0);
      if (left + 1e-9 >= c) { ch[r.pid] = { send: true }; left -= c; } else ch[r.pid] = { send: false };
    }
    if (extraPhotos) for (const r of s.pendingReports.filter(r => !r.photoRequired)) { if (left + 1e-9 >= r.photoCost) { ch[r.pid] = { photo: true }; left -= r.photoCost; } }
    return ch;
  }

  // 草が伸びる（mul = 1ターン分に対する割合）
  function growParcel(s, p, amount) {
    const d = D(p.id);
    if (p.status === 'converted') return;
    let mul = CONFIG.USE_MUL[d.use];
    if (p.status === 'lent' || p.status === 'restored') mul = CONFIG.MANAGED_MUL;
    p.grass = Math.min(100, p.grass + amount * mul);
    if ((p.status === 'self' || p.status === 'referred') && p.grass > CONFIG.SELF_CAP) p.grass = 10;
    p.grass = Math.round(p.grass * 10) / 10;
  }

  // 害獣（イノシシ）：住みつく・周りに被害・去る
  function beastName(p) { return p.beast === 'deer' ? 'シカ' : 'イノシシ'; }
  // 市役所に駆除を頼む（費用はかからない。駆除班が箱わなを仕掛け、1〜2か月で捕まえる）
  function requestCull(s) {
    const list = s.parcels.filter(p => p.boar && !p.trap);
    for (const p of list) { p.trap = s.turn; log(s, 'cull', `市役所に${D(p.id).name}の${beastName(p)}の駆除を頼んだ`, { pid: p.id }); }
    return list.length;
  }
  function boarTurn(s, t) {
    const B = CONFIG.BOAR;
    for (const p of s.parcels) {
      if (!p.boar && p.ruinTurns >= B.settle && p.status !== 'converted' && s.parcels.filter(q => q.boar).length < B.max) { p.boar = t; p.boarClear = 0; p.beast = B.deer.includes(p.id) ? 'deer' : 'boar'; log(s, 'boar', `${D(p.id).name}に${beastName(p)}が住みついた`, { pid: p.id }); s.stats.boars = (s.stats.boars || 0) + 1; }
      else if (p.boar && p.trap && t - p.trap >= (s.rel && s.rel.coop >= CONFIG.REL.good ? B.trapCoop : B.trap)) {
        // 駆除班が箱わなで捕まえた。ただし田が荒れたままなら、いずれ別の獣が来る
        log(s, 'caught', `駆除班が${D(p.id).name}の${beastName(p)}を捕まえた`, { pid: p.id }); p.boar = 0; p.trap = 0; p.fenced = false; p.ruinTurns = 0; addRep(s, 1);
      }
      else if (p.boar) {
        p.boarClear = stateOf(p.grass) === 'neat' || stateOf(p.grass) === 'grow' ? (p.boarClear || 0) + 1 : 0;
        if (p.boarClear >= B.leave) { p.boar = 0; p.fenced = false; log(s, 'boarGone', `${D(p.id).name}からイノシシが去った`, { pid: p.id }); }
      }
    }
    // 被害：同じ地区の契約した区画の満足が下がり、谷の信頼も少し下がる（柵を張った区画のまわりは除く）
    const active = s.parcels.filter(p => p.boar && !p.fenced);
    for (const b of active) {
      const area = D(b.id).area;
      for (const q of s.parcels) if (q.status === 'contract' && D(q.id).area === area) q.sat = clamp(q.sat + B.sat, 0, 100);
      if (t % 4 === 0) addRep(s, B.rep);
    }
  }
  function settle(s) {
    const t = s.turn, m = monthOf(t), w = s.weather[t];
    const rainMul = (w === 'rain' || w === 'storm') ? CONFIG.RAIN_MUL : 1;
    for (const p of s.parcels) {
      if (!p.mowedThisTurn) growParcel(s, p, CONFIG.GROWTH[m] * rainMul);
      const st = stateOf(p.grass);
      p.roughTurns = st === 'rough' ? p.roughTurns + 1 : 0;
      p.ruinTurns = st === 'ruin' ? p.ruinTurns + 1 : 0;
      // v3.1：契約したばかりの田（2か月まで）は、荒れていても持ち主は待ってくれる（最初の草刈りまでの猶予）
      if (p.status === 'contract' && s.turn - (p.contractTurn || 0) >= 4) {
        if (seen(s, p.id).level === 'stale') s.stats.staleTurns++;
        if (st === 'rough') p.sat += CONFIG.SAT.rough;
        if (st === 'ruin') p.sat += CONFIG.SAT.ruin;
        if ((st === 'rough' && p.roughTurns >= 2) || st === 'ruin') {
          p.sat += CONFIG.SAT.complaint; addRep(s, CONFIG.TRUST.complaint); s.stats.complaints++;
          if (seen(s, p.id).level !== 'fresh') s.stats.staleComplaints++;
          s.money -= CONFIG.COMPLAINT_COST; s.stats.apology += CONFIG.COMPLAINT_COST;
          see(s, p.id);   // 苦情で様子が分かる
          card(s, 'complaint', { pid: p.id });
        }
        p.sat = clamp(p.sat, 0, 100);
      }
    }
    // 入金（契約の翌ターンから。帰省中の契約は次の遠隔ターンから）
    let fees = 0, active = 0;
    for (const p of s.parcels) {
      if (!CONFIG.PREPAID && p.status === 'contract' && p.contractTurn < t) fees += p.fee / CONFIG.TURNS;
      if (p.status === 'contract') active++;
    }
    fees = Math.round(fees);
    s.money += fees; s.stats.fees += fees;
    s.stats.maxContracts = Math.max(s.stats.maxContracts, active);
    s.stats.contractTurns += active;
    // 解約と紹介
    for (const p of s.parcels.filter(p => p.status === 'contract')) {
      if (p.sat < CONFIG.SAT.cancel) {
        refund(s, p, t);
        p.status = 'none'; p.plan = null; p.noProposeUntil = t + 4; addRep(s, CONFIG.TRUST.cancel); s.stats.cancels++;
        card(s, 'cancel', { pid: p.id }); log(s, 'cancel', `${D(p.id).name}が解約`, { pid: p.id });
      } else if (p.sat >= CONFIG.SAT.referral && !p.referredBySat) {
        p.referredBySat = true;
        const cand = s.parcels.find(q => !q.consulted && q.status === 'none' && !ownerReachable(q) && D(q.id).type !== 'heir');
        if (cand) { cand.known = true; if (cand.needAt > t + 1) cand.needAt = t + 1; }
      }
    }
    if (s.trash === 'open') { addRep(s, CONFIG.TRUST.trashLeft); s.trash = 'left'; }
    boarTurn(s, t);
    recordGreen(s, isSummer(t));
    // 資金が尽きた：0を下回ったターンから、あと2ターンのうちに戻せなければ「続けられなくなる」
    if (s.money < 0) {
      s.brokeTurns = (s.brokeTurns || 0) + 1;
      if (s.brokeTurns > CONFIG.BROKE_GRACE) { s.mode = 'end'; s.over = true; s.phase = 'end'; s.result = result(s); s.result.ending = 'fail'; s.ending = 'fail'; return; }
      card(s, 'broke', { left: CONFIG.BROKE_GRACE + 1 - s.brokeTurns });
    } else s.brokeTurns = 0;

    // 次へ
    const next = CONFIG.VISITS.find(v => v.after === t);
    if (next && (!next.optional || s.plannedVisits[next.id])) {
      s.mode = 'visitPending'; s.pendingVisit = next.id; s.phase = 'idle';
      return;
    }
    s.turn++;
    beginTurn(s);
  }
  function recordGreen(s, summer) {
    const counted = s.parcels.filter(p => p.status !== 'converted');
    const g = counted.filter(p => p.grass < CONFIG.TH.rough).length / counted.length;
    s.green.push(g); if (summer) s.greenSummer.push(g);
  }

  // ───────────────────────── 結末と検証ノート ─────────────────────────
  function result(s) {
    const profit = s.money - CONFIG.START_MONEY;
    const green = s.green.reduce((a, b) => a + b, 0) / s.green.length;
    const summer = s.greenSummer.length ? s.greenSummer.reduce((a, b) => a + b, 0) / s.greenSummer.length : 0;
    const black = profit >= CONFIG.END.profit, neat = green >= CONFIG.END.green;
    const ending = black && neat ? 'continue' : black ? 'select' : neat ? 'community' : 'restart';
    const pay = Object.values(s.stats.pay).reduce((a, b) => a + b, 0);
    const laborTotal = Object.values(s.stats.labor).reduce((a, b) => a + b, 0);
    const hours = laborTotal * CONFIG.HOUR.labor + s.stats.visitDays * CONFIG.HOUR.visitDay;
    const contracts = s.parcels.filter(p => p.status === 'contract');
    return {
      ending, profit, green, greenSummer: summer,
      fees: s.stats.fees, pay, payBy: s.stats.pay, margin: s.stats.fees - pay,
      other: { opening: s.stats.opening, restore: s.stats.restore, mech: s.stats.mech, travel: s.stats.travel, rent: s.stats.rent, watch: s.stats.watch, apology: s.stats.apology, gatherFine: s.stats.gatherFine },
      labor: s.stats.labor, laborTotal, hours, hourly: hours ? Math.round(profit / hours) : 0,
      maxContracts: s.stats.maxContracts, finalContracts: contracts.length,
      plans: contracts.reduce((a, p) => (a[p.plan] = (a[p.plan] || 0) + 1, a), {}),
      exits: s.stats.exits, complaints: s.stats.complaints, staleComplaints: s.stats.staleComplaints,
      missing: s.stats.missing, cancels: s.stats.cancels,
      consults: s.stats.consults, lostConsults: s.stats.lostConsults,
      visits: s.visitsDone.slice(), rep: s.rep, rel: Object.assign({}, s.rel),
    };
  }

  // ───────────────────────── 保存 ─────────────────────────
  function serialize(s) { return JSON.stringify(s); }
  function deserialize(str) {
    try { const s = JSON.parse(str); if (!s || s.v !== CONFIG.VERSION) return null; return s; } catch (e) { return null; }
  }

  const AZ = {
    CONFIG, mulberry32, renew, renewRoom, consultArrive, monthOf, halfOf, yearOf, isSummer, turnLabel, laborCapOf, stateOf, visitDef, relTier,
    newGame, now, seen, see, decideVisit, visitStart, visitNextDay, canMeet, meetOwner, addClue, visitTalk, visitHelp,
    meetYoung, gathering, selfMow, rentMachine, joinShare, openWindow, procVisit, reserveVisit, newYearHeirs, addRep, addRel,
    hear, propose, setPrice, canPropose, willAccept, judge, whenKey, boarTurn, beastName, requestCull, ownerInfo, feeOf,
    capOf, usedOf, jobCost, canAssign, assign, unassign, autoAssign, laborLeft, jobLabor, watchCap, requestWatch, askFather,
    record, handleTrash, buyMech, reserveRemote, borrower, exitEligible, exitLabor, startExit,
    advance, deliver, autoChoices, result, serialize, deserialize,
    parcel: P, def: D,
  };
  root.AZ = AZ;
  if (typeof module !== 'undefined' && module.exports) module.exports = AZ;
})(typeof window !== 'undefined' ? window : globalThis);
