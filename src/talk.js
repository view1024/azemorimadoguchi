/* 小谷の夏休み — 住民との会話（v3.18）
   物語の章・頼みごと・おすそわけのうしろにある「世間話」を、条件つきの会話の束にする。
   ・1人に1日5本まで会話（10分）。6回目からは短いひと言（5分）
   ・会話は3〜6行。ときどき主人公の返事を2つから選び、相手はそれを覚えていて、あとの会話で拾う
   ・聞いた話は一周の中で二度は出ない。聞いた記録は遊びをまたいで残す（localStorage 'azemori-heard'）
   会話の書き方（src/talk/*.js）：
     { id, t: 題名, c: { 出る条件 }, l: [行...], ch: [{ id, lb: 返事, l: [相手の反応...] }], fx: { 役立ち } }
     行の頭の記号：'>' 自分、'*' 地の文、'+' 相手（笑顔）、'-' 相手（困り顔）、記号なしは相手（ふつう）
     {p} は最近刈った田畑の名前
   出る条件 c：
     v: 帰省（'summer1' など、配列も可）、s: 季節（summer/winter/spring）、y: 年（1／2）、d: 何日目以降、dx: 何日目まで
     tm: 時間帯（am 〜12時／pm 12〜16時／eve 16時〜）、w: 天気（sun/cloud/rain/snow/yudachi。rain は雨と夕立の降っている間）
     r: 仲の深さ（0 初対面／1 顔なじみ／2 本音）、f: 物語の印、nf: 付いていない印、ch: 読んだ章、nch: 読んでいない章
     m: 覚えていること（'key=値'）、a: 先に聞いた会話（same:true なら同じ日でも続けて出る）
     ev: 最近の出来事（mow／mowgood／mowpoor／okonomi／yaku／yakugood／yakupoor／cutter／gathering／nogathering／festival／meeting／contract／boar／tired）
     open: 窓口を開いた、k: 契約の数以上、p: 出やすさ（0〜1。その日ごとに決まる）、first: その帰省で最初に出す
     持ち主だけ：con 契約している、ncon していない、cons 相談を受けた、wk 望みを聞いた、mine その人の田畑を最近刈った、ruin 荒れている、neat 整っている */
(function (root) {
  'use strict';
  const DATA = {}, SHORT = {}, BYID = {};
  const PER_DAY = 5;
  function add(who, list) { (DATA[who] = DATA[who] || []).push(...list.map(e => Object.assign(e, { who }))); for (const e of list) { if (BYID[e.id]) throw new Error('会話の id が重なっている：' + e.id); BYID[e.id] = e; } }
  function addShort(who, list) { (SHORT[who] = SHORT[who] || []).push(...list.map(x => typeof x === 'string' ? { l: x } : x)); }
  const has = who => !!(DATA[who] && DATA[who].length);
  // 持ち主の会話は who を 'o' + 区画の番号にする（例：'o4' は松本のおじいちゃん）
  const pidOf = who => /^o\d+$/.test(who) ? +who.slice(1) : null;

  // ───── 記録 ─────
  const LS = 'azemori-heard';
  let life = null;
  function lifeRec() {
    if (life) return life;
    life = {};
    try { life = JSON.parse(root.localStorage.getItem(LS) || '{}') || {}; } catch (e) { life = {}; }
    return life;
  }
  function lifeSave() { try { root.localStorage.setItem(LS, JSON.stringify(life)); } catch (e) { /* 保存できない端末では、その遊びの中だけ */ } }
  function g(s) {
    const st = root.STORY.st(s);
    if (!st.heard) st.heard = {};      // その遊びで聞いた話（id → 選んだ返事 or 1）と、聞いた日
    if (!st.mem) st.mem = {};          // 覚えていること
    if (!st.tday) st.tday = {};        // 人ごとの、その日に話した数
    if (!st.heardDay) st.heardDay = {};
    return st;
  }
  function mark(s, e, val) {
    const st = g(s); st.heard[e.id] = val || st.heard[e.id] || 1; st.heardDay[e.id] = dayKey(s);
    const L = lifeRec(); L[e.id] = val || L[e.id] || 1; lifeSave();
  }

  // ───── 条件 ─────
  const dayKey = s => s.visit ? `${s.visit.id}:${s.visit.day}` : 'remote';
  const SEASON = { summer1: 'summer', summer2: 'summer', newyear: 'winter', gw: 'spring' };
  const arr = x => Array.isArray(x) ? x : [x];
  function band(s) { const t = s.vs.time; return t < 360 ? 'am' : t < 600 ? 'pm' : 'eve'; }   // time は 6:00 からの分
  function closeness(s, who) {
    const st = g(s), n = Object.keys(st.heard).filter(id => BYID[id] && BYID[id].who === who).length;
    const pid = pidOf(who), q = pid && s.parcels ? root.AZ.parcel(s, pid) : null;
    const sc = n + (pid ? (q && q.status === 'contract' ? 8 : 0) + (q && q.trialOk ? 4 : 0) : 4 * root.STORY.chaptersRead(s, who));
    return sc >= 30 ? 2 : sc >= 10 ? 1 : 0;
  }
  function recent(s) { const st = root.STORY.st(s); return (st.recent || []).filter(r => r.vid === (s.visit && s.visit.id)); }
  function evMatch(s, ev) {
    const R = recent(s).slice(-6);
    switch (ev) {
      case 'mow': return R.some(r => r.kind === 'mow' && r.pid);
      case 'mowgood': return R.some(r => r.kind === 'mow' && r.pid && (r.grade === 'great' || r.grade === 'good'));
      case 'mowpoor': return R.some(r => r.kind === 'mow' && r.pid && r.grade === 'poor');
      case 'okonomi': return R.some(r => r.kind === 'okonomi');
      case 'yaku': return R.some(r => r.kind === 'yaku');
      case 'yakugood': return R.some(r => r.kind === 'yaku' && (r.grade === 'great' || r.grade === 'good'));
      case 'yakupoor': return R.some(r => r.kind === 'yaku' && r.grade === 'poor');
      case 'cutter': return R.some(r => r.kind === 'shop' && (r.item === 'buy' || r.item === 'repair'));
      case 'gathering': return R.some(r => r.kind === 'event' && r.ev === 'gathering' && r.joined);
      case 'nogathering': return R.some(r => r.kind === 'event' && r.ev === 'gathering' && r.joined === false);
      case 'festival': return R.some(r => r.kind === 'event' && r.ev === 'festival' && r.joined);
      case 'meeting': return R.some(r => r.kind === 'event' && r.ev === 'meeting' && r.joined);
      case 'contract': return R.some(r => r.kind === 'contract' && r.accepted);
      case 'boar': return s.parcels.some(p => p.boar && !p.trap);
      case 'tired': return s.vs.stamina < 30;
    }
    return false;
  }
  function seeded(s, e) { let h = 0; for (const ch of e.id) h = (h * 31 + ch.charCodeAt(0)) | 0; return root.AZ.mulberry32(((s.seed || 1) * 131 + h * 7 + (s.visit ? s.visit.day * 977 + s.visit.id.length * 61 : 0)) >>> 0)(); }
  function ok(s, e) {
    const c = e.c || {}, v = s.visit; if (!v) return false;
    const st = g(s);
    if (st.heard[e.id]) return false;
    if (c.v && !arr(c.v).includes(v.id)) return false;
    if (c.s && !arr(c.s).includes(SEASON[v.id])) return false;
    if (c.y && (v.id === 'summer2' ? 2 : 1) !== c.y) return false;
    if (c.d && v.day < c.d) return false;
    if (c.dx && v.day > c.dx) return false;
    if (c.tm && !arr(c.tm).includes(band(s))) return false;
    if (c.w) { const w = root.VISIT.weather(s); const ws = arr(c.w); if (!((ws.includes(w.id) && (w.id !== 'yudachi' || w.raining)) || (ws.includes('rain') && w.raining))) return false; }   // 夕立は降りだしてから
    if (c.r && closeness(s, e.who) < c.r) return false;
    if (c.f && !arr(c.f).every(f => root.STORY.flag(s, f))) return false;
    if (c.nf && arr(c.nf).some(f => root.STORY.flag(s, f))) return false;
    if (c.ch && !arr(c.ch).every(id => root.STORY.done(s, id))) return false;
    if (c.ch && (root.STORY.st(s).todayCh || {})[e.who] === dayKey(s)) return false;   // 章の話を受ける会話は、その章を読んだ日には出さない（「この前言うた」が数分後にならないように）
    if (c.nch && arr(c.nch).some(id => root.STORY.done(s, id))) return false;
    if (c.m) for (const m of arr(c.m)) { const [k, val] = m.split('='); if (val === undefined ? !st.mem[k] : st.mem[k] !== val) return false; }
    if (c.a) { if (!st.heard[c.a]) return false; if (!c.same && st.heardDay[c.a] === dayKey(s)) return false; }
    if (c.ev && !evMatch(s, c.ev)) return false;
    if (c.open && !s.windowOpen) return false;
    const pid = pidOf(e.who);
    if (pid) {   // 持ち主の会話だけの条件：con 契約している、ncon 契約していない、cons 相談を受けた、mine その人の田畑を最近刈った、wk 望みを聞いた、ruin その田畑が荒れている、neat 整っている
      const q = root.AZ.parcel(s, pid), stt = root.AZ.stateOf(q.grass);
      if (c.con && q.status !== 'contract') return false;
      if (c.ncon && q.status === 'contract') return false;
      if (c.cons && !q.consulted) return false;
      if (c.wk && !q.wishKnown) return false;
      if (c.mine && !recent(s).slice(-6).some(r => r.kind === 'mow' && r.pid === pid)) return false;
      if (c.ruin && !(stt === 'rough' || stt === 'ruin')) return false;
      if (c.neat && stt !== 'neat') return false;
    }
    if (c.k && s.parcels.filter(p => p.status === 'contract').length < c.k) return false;
    if (c.p && seeded(s, e) > c.p) return false;
    return true;
  }
  // 選ぶ順：最近の出来事への反応 → 続き物の続き（同じ日の続きを先に）→ 条件の合う珍しい会話 → その帰省・季節だけの会話 → ふだんの会話
  const SPECIFIC = ['first', 'con', 'ncon', 'cons', 'wk', 'mine', 'ruin', 'neat', 'tm', 'w', 'f', 'ch', 'm', 'open', 'k', 'p', 'r'];
  function rank(s, e) {
    const c = e.c || {};
    if (c.first) return 6;
    if (c.mine) return 5;   // その帰省で最初に交わす会話（「よう帰ったのう」など）
    if (c.ev) return 5;
    if (c.a) return g(s).heardDay[c.a] === dayKey(s) ? 4.5 : 4;
    if (SPECIFIC.some(k => c[k] !== undefined)) return 3;
    if (c.v || c.y || c.dx) return 2;
    if (c.s) return 1;
    return 0;
  }
  function pick(s, who) {
    const list = (DATA[who] || []).filter(e => ok(s, e));
    if (!list.length) return null;
    let best = -1; for (const e of list) best = Math.max(best, rank(s, e));
    const top = list.filter(e => rank(s, e) === best);
    // 同じ順位の中では、その日の種で選ぶ（同じ遊びなら同じ並び）
    const st = g(s), n = Object.keys(st.heard).length;
    const r = root.AZ.mulberry32(((s.seed || 1) * 7 + n * 101 + who.length * 13) >>> 0)();
    return top[Math.floor(r * top.length)];
  }
  function shortLine(s, who) {
    const pool = (SHORT[who] || []).filter(x => !x.c || ok(s, { id: '_', who, c: x.c }));
    if (!pool.length) return null;
    const st = g(s); st.shortIdx = (st.shortIdx || 0) + 1;
    const r = root.AZ.mulberry32(((s.seed || 1) * 3 + st.shortIdx * 17 + who.length) >>> 0)();
    return pool[Math.floor(r * pool.length)].l;
  }

  // ───── 行を読める形に ─────
  function fill(s, text) {
    if (text.indexOf('{p}') >= 0) {
      const r = recent(s).slice().reverse().find(x => x.kind === 'mow' && x.pid);
      text = text.replace(/\{p\}/g, r ? root.AZ.def(r.pid).name : '田んぼ');
    }
    return text;
  }
  function toLines(s, who, ls) {
    return ls.map(x => {
      const c = x[0];
      if (c === '>') return ['me', 'normal', fill(s, x.slice(1))];
      if (c === '*') return ['n', '', fill(s, x.slice(1))];
      if (c === '+') return [who, 'smile', fill(s, x.slice(1))];
      if (c === '-') return [who, 'worry', fill(s, x.slice(1))];
      return [who, 'normal', fill(s, x)];
    });
  }
  function applyFx(s, who, fx) {
    if (!fx) return;
    if (fx.exp) root.VISIT.addExp(s, fx.exp);
    if (fx.st && s.vs) s.vs.stamina = Math.min(root.VISIT.maxSt(s), s.vs.stamina + fx.st);
    if (fx.clue) { const q = s.parcels.find(p => !p.known && root.AZ.def(p.id).type !== 'heir'); if (q) root.AZ.addClue(s, q.id, 1, 'rumor'); }
  }

  // ───── 話す（STORY.talk の世間話の代わり）─────
  // 戻り値：{ kind:'chatter', who, lines, choices?, min, title?, tid? } か null（この人の会話がまだない）
  function talk(s, who) {
    if (!has(who)) return null;
    const st = g(s), k = dayKey(s);
    const td = st.tday[who] && st.tday[who].k === k ? st.tday[who] : (st.tday[who] = { k, n: 0 });
    td.n++;
    if (td.n <= PER_DAY) {
      const e = pick(s, who);
      if (e) {
        mark(s, e);
        applyFx(s, who, e.fx);
        const out = { kind: 'chatter', who, lines: toLines(s, who, e.l), min: 10, title: e.t, tid: e.id };
        if (e.ch) { st.pending = { who, talk: e.id }; out.choices = e.ch.map(c => ({ id: c.id, label: c.lb })); }
        return out;
      }
    }
    const one = shortLine(s, who) || '……。';
    return { kind: 'chatter', who, lines: toLines(s, who, [one]), min: 5, short: true };
  }
  // 返事を選んだ
  function choose(s, pd, id) {
    const e = BYID[pd.talk], c = e && e.ch && e.ch.find(x => x.id === id);
    if (!c) return { ok: false };
    const st = g(s);
    st.mem[e.id] = id;
    if (c.m) st.mem[c.m] = id;
    mark(s, e, id);
    if (root.STORY.PEOPLE[e.who]) root.STORY.addRelTo(s, e.who, 1);
    return { ok: true, note: '', min: 0, st: 0, reply: toLines(s, e.who, c.l || []) };
  }
  // その帰省で最初に交わす会話が残っているか（物語の章より先に出す）
  function firstPending(s, who) {
    if (!has(who)) return null;
    const st = g(s), td = st.tday[who];
    if (td && td.k === dayKey(s) && td.n >= PER_DAY) return null;
    return (DATA[who] || []).find(e => e.c && e.c.first && ok(s, e)) || null;
  }
  // 「話す」に何分かかるか
  function talkMin(s, who) {
    if (!has(who)) return null;
    const st = g(s), td = st.tday[who], n = td && td.k === dayKey(s) ? td.n : 0;
    return n < PER_DAY && pick(s, who) ? 10 : 5;
  }

  // ───── つながりの画面 ─────
  function record(s, who) {
    const list = DATA[who] || [], L = lifeRec(), st = s ? g(s) : { heard: {} };
    const heard = list.filter(e => L[e.id] || st.heard[e.id]);
    return { total: list.length, n: heard.length, run: list.filter(e => st.heard[e.id]).length, list: heard.map(e => ({ id: e.id, title: e.t, choice: L[e.id] !== 1 ? L[e.id] : st.heard[e.id] })) };
  }
  // 読み返し用の行（選んだ返事と、その反応もつける）
  function reread(id, choice) {
    const e = BYID[id]; if (!e) return [];
    const fake = { vs: null, parcels: [] };
    const out = e.l.map(x => x.replace(/\{p\}/g, '田んぼ'));
    const c = e.ch && e.ch.find(x => x.id === choice);
    if (c) { out.push('>' + c.lb); out.push(...(c.l || [])); }
    return toLines(fake, e.who, out);
  }
  function stats() { const o = {}; for (const k of Object.keys(DATA)) o[k] = { talks: DATA[k].length, short: (SHORT[k] || []).length }; return o; }
  function resetLife() { life = {}; lifeSave(); }

  const TALK = { add, addShort, has, pidOf, firstPending, talk, choose, talkMin, pick, ok, record, reread, closeness, stats, resetLife, DATA, SHORT, BYID, PER_DAY };
  root.TALK = TALK;
  if (typeof module !== 'undefined') module.exports = TALK;
})(typeof window !== 'undefined' ? window : globalThis);
