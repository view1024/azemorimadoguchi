/* 小谷の夏休み — 帰省の部の計算 v3（画面に依存しない）
 * 時刻（6:00からの分）、体力、居場所、4つの行動（話す・田を見る・段取り・道具）、
 * 山場の草刈り、成長（経験点1つ・能力2つ）、道具の段階。
 * 経営の状態は AZ（core.js）の関数を通して変える。
 */
(function (root) {
  'use strict';
  const AZ = root.AZ, W = root.WORLD;

  const VCONF = {
    DAY_END: 780,                 // 19:00
    LAST_END: 450,                // 最終日は 13:30 に帰る
    END_DAY_END: 360,             // 2年目の夏の最終日は昼まで（結末を選ぶ）
    STAMINA: 100,
    TEA: 10, TEA_MAX: 2, NAP: 20, NAP_MIN: 60,   // v3.10：回復を控えめに（麦茶15→10・昼寝30→20）
    HEAT_MUL: 1.3, HEAT_FROM: 240, HEAT_TO: 600,   // 夏の10:00〜16:00は体力の減りが1.3倍
    MIN: { talk: 20, owner: 30, propose: 30, ask: 10, order: 10, look: 10, care: 20, open: 30, cityhall: 40 },
    MOW_MIN: { S: 90, M: 150, L: 240 },
    MOW_ST: { S: 30, M: 50, L: 70 },   // v3.10：25/40/55 → 30/50/70
    HOURLY: 4,                    // 動いている間の疲れ（1時間あたり）
    TIRED: 25,                    // これより少ないと、刈る速さ0.8倍（さっと刈るのは時間1.25倍）
    TERRACE_MUL: 1.25,
    SEASON_MUL: { newyear: 0.6, gw: 0.7 },   // 冬の枯れ草・春の伸び始めの草は、夏より早く刈れる
    ARRIVE: { summer1: 420, newyear: 420, gw: 300, summer2: 300 },
    // 遠方の子世代が帰ってきている日（お盆・正月）
    REMOTE_DAYS: { summer1: [4, 5, 6], newyear: [2, 3, 4, 5, 6], gw: [], summer2: [] },   // 遠方の子世代は12/30〜1/3に帰っている
    // 道具の段階（仕様書§成長・道具の段階・お金）。mul は「さっと刈る」ときの時間の倍率
    STAGES: {
      kama: { lv: 1, name: '鎌', mul: 2.0 },
      rent: { lv: 2, name: '借りた刈払機', mul: 1.0, price: 2000, width: 1.0, speed: 1.0 },
      old: { lv: 3, name: '父の古い刈払機', mul: 1.0, price: 8000, min: 180, width: 1.2 / 1.1, speed: 2.6 / 2.4 },     // v3.11：直した古い刈払機は、借りるものより少しよい
      new: { lv: 4, name: '新しい刈払機', mul: 0.75, price: 25000, width: 1.6 / 1.1, speed: 3.0 / 2.4 },             // v3.11：幅1.5倍近く・速さ1.25倍
      ride: { lv: 5, name: '乗用の草刈機', mul: 0.5, price: 10000, day: 2400 },
    },
    TANK: 160,                    // v3.11：満タン1回で刈払機をおよそ160分（中くらいの田1枚）。1缶＝満タン1回分
    CAN: 600, CAN_MAX: 6,          // v3.11：混合燃料の缶（1缶で満タン1回分）。刈るたびの燃料代400円はやめた
    WEAR: { kama: 0.5, cutter: 0.25, stone: 6 },
    // 主人公の成長：経験点は1つ。能力は「体」と「人」（Lv0〜4）
    ABIL: {
      body: { name: '体', cost: [10, 20, 35, 55], desc: '体力の上限 +10・夏の昼の疲れが少し軽くなる・刈る速さ +5%' },
      people: { name: '人', cost: [10, 20, 35, 55], desc: '契約を受けてもらいやすい・うわさが聞ける・頼みごとが早く済む' },
    },
    EXP: { yamaba: { S: 5, M: 8, L: 12 }, quick: { S: 3, M: 5, L: 8 }, request: 6, event: 4, chapter: 2, talk: 1, practice: 4 },
    // 山場（仕様書§山場の草刈り）。day は起きる日（2年目の夏は2〜4日目のどこでも）
    YAMABA: {
      // v3.1：山場は持ち主からの頼み。cand＝頼んでくる区画の候補、need＝頼むのに要るもの（met：会っている）。だめなら契約した田、次に会った人の田
      summer1: [{ key: 's1a', cand: [7], day: 4, kind: '石田さんの娘さんの頼み' }, { key: 's1b', cand: [1, 12], need: 'met', day: 7, kind: '持ち主の頼み' }],
      newyear: [{ key: 'ny', cand: [9], day: 5, kind: '上田家の相続人の頼み', season: 'winter' }],
      gw: [{ key: 'gw', cand: [4], day: 3, kind: '松本のおじいちゃんの頼み', season: 'spring' }],
      summer2: [{ key: 's2', cand: [], day: [2, 3, 4], kind: '契約した田' }],
    },
    GRADE: {   // 出来の判定（刈り残しの割合と、石・枝に当てた回数）
      great: { left: 0.05, hits: 1 }, good: { left: 0.10, hits: 2 }, ok: { left: 0.20 },
    },
    // sat は「刈った」ことの +5（core の selfMow）に足す分。合わせて +10／+5／0／−5
    GRADE_FX: { great: { rep: 5, sat: 5 }, good: { rep: 3, sat: 0 }, ok: { rep: 1, sat: -5 }, poor: { rep: 0, sat: -10 } },
    GATHER_SKIP: -6,
    OKONOMI: { price: { soba: 850, udon: 850, ika: 1000, negi: 1050 }, min: 40, st: 25, yaku: 600, yakuSt: { great: 35, good: 30, ok: 25, poor: 20 } },   // v3.10：35→25   // v3.2：お好み焼き（昼ごはんの扱いで1日1回）
    SPOT: 0.4,   // 頼まれて刈った1回分の草刈り代（「刈るだけ」の年額に対する割合）
  };

  // v3.2：帰省中の天気（日ごと。種から決まるので、同じ遊びなら同じ天気）
  const WX = {
    P: { summer: [['sun', 0.5], ['cloud', 0.25], ['yudachi', 0.15], ['rain', 0.10]], winter: [['sun', 0.45], ['cloud', 0.35], ['rain', 0.10], ['snow', 0.10]], spring: [['sun', 0.5], ['cloud', 0.3], ['rain', 0.2]] },
    YUDACHI_FROM: 540,   // 夕立は15:00から
    OUTDOOR: ['gathering', 'taue', 'festival', 'tondo', 'practice', 'sansai'],   // 外の行事の日は降らせない
    NAME: { sun: '晴れ', cloud: 'くもり', yudachi: '晴れのち夕立', rain: '雨', snow: '雪' },
  };
  // その日の出来事。time は 6:00 からの分、dur は分
  const EVENTS = {
    summer1: {
      1: [{ id: 'kariharai', time: 0, place: 'home', dur: 0, auto: true, name: '納屋の刈払機' }, { id: 'practice', time: 600, place: 'home', dur: 60, st: 10, name: '父と家の前の田を刈る', practice: true }],
      // v3.12：2日目の夕方、父の頼みで実家の裏の小さな田を鎌で刈る（刈払機を手にする前の、鎌と石・きわの練習）
      2: [{ id: 'gathering', time: 0, place: 'hall', dur: 180, st: 30, name: '集落の一斉草刈り', skipFine: true },
        { id: 'ura', time: 600, place: 'home', dur: 45, st: 8, name: '父の頼み：家の裏の小さな田', practice: true, field: '家の裏の小さな田（父の頼み）', grass: 80, note: '夕方、父に頼まれて家の裏の小さな田を鎌で刈った。「石垣のきわは、鎌がええんよ」と父が言った' }],
      3: [{ id: 'meeting', time: 480, place: 'hall', dur: 90, name: '集会所の寄り合い' }],
      5: [{ id: 'festival', time: 690, place: 'shrine', dur: 90, name: '夏祭り' }],
      6: [{ id: 'grave', time: 60, place: 'shrine', dur: 60, name: 'お盆の墓参り' }],
    },
    newyear: {
      // v3.3：年末年始は12/29〜1/4の7日間。小谷のとんどは1月14日ごろだが、遊びでは1月4日に前倒しした
      2: [{ id: 'mochi', time: 180, place: 'hall', dur: 120, st: 15, name: '餅つき' }],
      3: [{ id: 'relatives', time: 660, place: 'home', dur: 120, name: '大みそかの親戚の集まり' }],
      4: [{ id: 'hatsumode', time: 60, place: 'shrine', dur: 60, name: '初詣' }],
      7: [{ id: 'tondo', time: 120, place: 'hall', dur: 120, st: 10, name: 'とんど' }],
    },
    gw: {
      2: [{ id: 'taue', time: 120, place: 'barn', dur: 240, st: 30, name: '営農組合の田植え' }],
      3: [{ id: 'sansai', time: 0, place: 'pass', dur: 90, st: 10, name: '山菜採り' }],
    },
    summer2: {
      1: [{ id: 'gathering', time: 480, place: 'hall', dur: 180, st: 30, name: '集落の一斉草刈り', skipFine: true }],
    },
  };

  const ST = () => root.STORY;
  function vs(s) { return s.vs; }
  // 帰省をまたいで残るもの：道具（s.gear）と主人公（s.me）
  function gear(s) {
    if (!s.gear || s.gear.v !== 3) s.gear = { v: 3, cutter: null, oldFound: false, member: false, rent: null, ride: null, sharp: { kama: 100, cutter: 100 } };
    const g = s.gear;
    if (g.fuel === undefined) { g.fuel = 0; g.cans = 0; g.gotCan = false; g.rentTank = 0; }   // v3.11：燃料はタンクの残り（分）と、買い置きの缶
    return g;
  }
  // v3.11：いま使う刈払機のタンク（借りたものは借りた日のタンク、自分のものは持ち越し）
  function tankOf(s) { const g = gear(s); return cutterNow(s) === 'rent' && !g.cutter ? g.rentTank : g.fuel; }
  function setTank(s, v) { const g = gear(s); if (cutterNow(s) === 'rent' && !g.cutter) g.rentTank = v; else g.fuel = v; }
  function fuelAvail(s) { return tankOf(s) + gear(s).cans * VCONF.TANK; }
  // 燃料を使う（タンク → 缶の順に、缶はタンクに入れて使う）
  function useFuel(s, min) {
    const g = gear(s); let t = tankOf(s), need = min;
    while (need > 0) { if (t <= 0) { if (g.cans <= 0) break; g.cans--; t = VCONF.TANK; } const u = Math.min(t, need); t -= u; need -= u; }
    setTank(s, Math.round(t * 10) / 10); return need <= 0;
  }
  function me(s) {
    if (!s.me || s.me.v !== 3) s.me = { v: 3, exp: 0, lv: { body: 0, people: 0 }, auto: false };
    return s.me;
  }
  function addExp(s, n) { me(s).exp += Math.round(n); }
  function maxSt(s) { return VCONF.STAMINA + 10 * me(s).lv.body; }
  const dayKey = s => s.visit ? `${s.visit.id}:${s.visit.day}` : '';
  function vid(s) { return s.visit ? s.visit.id : null; }
  // いま使える刈払機（自分のもの、なければ今日借りたもの）：'old' | 'new' | 'rent' | null
  function cutterNow(s) {
    const g = gear(s);
    if (g.cutter) return g.cutter;
    if (g.rent === dayKey(s)) return 'rent';
    return null;
  }
  function rideToday(s) { return gear(s).member && gear(s).ride === dayKey(s); }
  // いちばん上の道具の段階（ステータス用）
  function stage(s) {
    const g = gear(s);
    if (g.member) return 'ride';
    if (g.cutter === 'new') return 'new';
    if (g.cutter === 'old') return 'old';
    if (g.rent === dayKey(s)) return 'rent';
    return 'kama';
  }
  // この区画で使う道具：'ride' | 'cutter' | 'kama'
  function toolFor(s, pid) {
    const d = AZ.def(pid);
    if (rideToday(s) && d.machine) return 'ride';
    return cutterNow(s) && fuelAvail(s) >= 5 ? 'cutter' : 'kama';   // v3.11：燃料がなければ鎌
  }
  // さっと刈る：刈払機の燃料が足りないときは鎌（時間2倍）
  function quickTool(s, pid) {
    const t = toolFor(s, pid); if (t !== 'cutter') return t;
    const need = baseMin(s, pid) * VCONF.STAGES[cutterNow(s)].mul * sharpMul(gear(s).sharp.cutter);
    return fuelAvail(s) >= need ? 'cutter' : 'kama';
  }
  function sharpMul(sh) { return sh >= 50 ? 1 : sh >= 20 ? 1.5 : 2.5; }
  function sharpOf(s, tool) { return tool === 'ride' ? 100 : gear(s).sharp[tool]; }
  function toolMul(s, tool) {
    if (tool === 'ride') return VCONF.STAGES.ride.mul;
    if (tool === 'kama') return VCONF.STAGES.kama.mul;
    return VCONF.STAGES[cutterNow(s)].mul;
  }
  // 区画の目安時間（切れ味100・腕を含む）
  function baseMin(s, pid) {
    const d = AZ.def(pid);
    return VCONF.MOW_MIN[d.size] * (d.terrace ? VCONF.TERRACE_MUL : 1) * (1 - 0.05 * me(s).lv.body) * (VCONF.SEASON_MUL[vid(s)] || 1);
  }
  // 草刈りの場面に渡す道具の情報（MOWSIM の o.gear）
  function mowGear(s, pid) {
    const tool = toolFor(s, pid), base = baseMin(s, pid), g = gear(s), c = cutterNow(s);
    const out = { tool, skillLv: me(s).lv.body, stage: stage(s), kama: { min: base * VCONF.STAGES.kama.mul, sharp: g.sharp.kama, wear: VCONF.WEAR.kama } };
    if (c) {
      const sg = VCONF.STAGES[c];
      out.cutter = { min: base * sg.mul, sharp: g.sharp.cutter, wear: VCONF.WEAR.cutter, fuel: tankOf(s), tank: VCONF.TANK, fills: g.cans, kind: c, parts: [], rented: c === 'rent', width: sg.width, speed: sg.speed, slope: null };
    }
    if (tool === 'ride') out.ride = { min: base * VCONF.STAGES.ride.mul };
    return out;
  }
  function clock(min) { const h = 6 + Math.floor(min / 60), m = min % 60; return `${h}:${String(m).padStart(2, '0')}`; }
  function isSummerVisit(s) { const v = vid(s); return v === 'summer1' || v === 'summer2'; }
  // v3.12：はじめての山場の日は、父の麦茶で暑さに負けない（体力が暑さで余計に減らない。2回目からはふつう）
  // v3.13：麦茶をもらった日を覚え、山場を刈り終えたあともその日いっぱい続ける
  function barleyDay(s) {
    if (s.mode !== 'visit' || !s.visit || !s.vs) return false;
    if (s.vs.barley === s.visit.day) return true;
    const y = s.visit.id === 'summer1' ? yamabaToday(s) : null;
    if (y && y.key === 's1a') { s.vs.barley = s.visit.day; return true; }
    return false;
  }
  function stMul(s, from, dur) {
    if (!isSummerVisit(s)) return 1;
    if (barleyDay(s)) return 1;
    if (s.visit && !['sun', 'yudachi'].includes(wxOf(s, s.visit.day))) return 1;   // くもりや雨の日は暑さで減らない
    const a = Math.max(from, VCONF.HEAT_FROM), b = Math.min(from + dur, VCONF.HEAT_TO);
    const inHeat = Math.max(0, b - a) / Math.max(1, dur);
    const heat = VCONF.HEAT_MUL - 0.05 * me(s).lv.body;
    return 1 + (heat - 1) * inHeat;
  }
  function dayEnd(s) {
    if (!s.visit) return VCONF.DAY_END;
    if (s.visit.day < s.visit.days) return VCONF.DAY_END;
    return s.visit.id === 'summer2' ? VCONF.END_DAY_END : VCONF.LAST_END;
  }

  // ───────── 山場 ─────────
  // その帰省の山場の一覧（区画は決まっているが、すでに整っていれば、いちばん荒れた区画に替える）
  function mostOvergrown(s, except) {
    const cand = s.parcels.filter(p => p.status !== 'converted' && !(except || []).includes(p.id)).sort((a, b) => b.grass - a.grass || (b.id === 12) - (a.id === 12));
    return cand.length ? cand[0].id : 12;
  }
  function planYamaba(s) {
    return (VCONF.YAMABA[vid(s)] || []).map(y => ({ key: y.key, pid: null, cand: y.cand, need: y.need, day: y.day, kind: y.kind, season: y.season || 'summer', done: null }));
  }
  // その日になったら、頼んでくる持ち主を決める（持ち主の許しのある田だけを刈る）
  function resolveYamaba(s, y) {
    if (y.pid !== null || y.none) return;
    const used = vs(s).yamaba.filter(o => o.pid !== null).map(o => o.pid);
    const needOf = pid => typeof y.need === 'object' && y.need ? y.need[pid] : y.need;
    const okP = pid => { const p = AZ.parcel(s, pid), n = needOf(pid); return p.status !== 'converted' && !p.exit && !used.includes(pid) && p.grass >= 30 && (!n || (n === 'met' && (p.met || p.consulted)) || (n === 'known' && p.known)); };
    // 候補の順に見る（持ち主が分かった相続人の田を先に。同じ順位なら荒れている方）
    let pid = y.cand.filter(okP)[0];
    if (pid !== undefined && y.cand.length > 2) { const rest = y.cand.slice(y.cand.indexOf(pid)).filter(okP); if (needOf(pid) !== 'known') pid = rest.sort((a, b) => AZ.parcel(s, b).grass - AZ.parcel(s, a).grass)[0]; }
    let kind = y.kind;
    if (!pid) {
      const pool = s.parcels.filter(p => p.status === 'contract' && !used.includes(p.id)).sort((a, b) => b.grass - a.grass);
      const pool2 = s.parcels.filter(p => (p.met || p.consulted) && p.status !== 'converted' && !p.exit && !used.includes(p.id)).sort((a, b) => b.grass - a.grass);
      const q = pool[0] || pool2[0];
      if (q) { pid = q.id; kind = `${W.OWNER_NAMES[pid]}の頼み`; }
    }
    if (!pid) { y.none = true; return; }
    y.pid = pid; y.kind = kind;
    const rp = AZ.parcel(s, pid); rp.request = s.visit.id;   // 持ち主に頼まれた（この帰省のうちは刈ってよい）
    if (!rp.met && !rp.consulted) { rp.known = true; rp.viaFather = true; }   // v3.5：会っていない持ち主の頼みは、父を通して届く
  }
  // v3.5：持ち主との関わり方（表記をそろえるため1か所で決める）
  //   met 会った／phone 電話で話した（相談）／via 父を通して頼まれている／known 名前は分かった／none 分からない
  function contactOf(s, pid) { const p = AZ.parcel(s, pid); return p.met ? 'met' : p.consulted ? 'phone' : p.viaFather && p.request ? 'via' : p.known ? 'known' : 'none'; }
  const talked = p => !!(p.met || p.consulted);
  function ownerLine(s, pid) {
    const n = W.OWNER_NAMES[pid];
    return { met: n, phone: `${n}（電話で話した。まだ会っていない）`, via: `${n}（父を通して頼まれている。まだ会っていない）`, known: `${n}（まだ会っていない）`, none: 'まだ分からない' }[contactOf(s, pid)];
  }
  // v3.5：はっきりした用事がある家は、朝早くても訪ねてよい（今日の山場・「刈らせて」の許し・相談・契約）
  function hasBusiness(s, pid) {
    const p = AZ.parcel(s, pid), y = yamabaToday(s);
    return !!((y && y.pid === pid) || (s.visit && p.request === s.visit.id) || (p.consulted && p.status !== 'contract' && !p.exit) || p.status === 'contract');
  }
  function yamabaToday(s) {
    const v = vs(s); if (!v || !v.yamaba) return null;
    // 雨の日の山場は、持ち主が「雨じゃけえ明日でええよ」と1日延ばす（最終日は降らない）
    for (const o of v.yamaba) if (!o.done && !o.none && o.day === s.visit.day && wxOf(s, s.visit.day) === 'rain' && s.visit.day < s.visit.days) { o.day++; o.delayed = true; }
    const y = v.yamaba.find(y => !y.done && !y.none && (Array.isArray(y.day) ? y.day.includes(s.visit.day) && wxOf(s, s.visit.day) !== 'rain' : y.day === s.visit.day));
    if (!y) return null;
    resolveYamaba(s, y);
    return y.none ? null : y;
  }
  // v3.3：人の家を訪ねるのは 9:00〜18:00（早朝と夕飯どきは訪ねない）
  const HOUSE_HOURS = [180, 720];
  function houseHours(s, pid) { const t = vs(s).time; return t >= HOUSE_HOURS[1] ? 'late' : t < HOUSE_HOURS[0] && !(pid && hasBusiness(s, pid)) ? 'early' : 'ok'; }
  function waitUntil(s, t) { const v = vs(s); if (t > v.time) spendTime(s, Math.min(t, dayEnd(s)) - v.time, 0); }
  // v3.2：持ち主に「一度、刈らせて」と申し出る（契約の前の段）。契約より許しやすい
  function canAsk(s, pid) {
    const p = AZ.parcel(s, pid), R = AZ.CONFIG.OWNER_RULES[pid] || { rep: 0 };
    if (!p.met && !p.consulted) return { ok: false, reason: 'notMet' };
    if (p.status === 'contract' || p.status === 'converted' || p.exit) return { ok: false, reason: 'status' };
    if (s.visit && p.request === s.visit.id) return { ok: false, reason: 'already' };
    if (s.visit && p.askNo === s.visit.id) return { ok: false, reason: 'asked' };
    if (p.grass < 30) return { ok: false, reason: 'short' };
    const bonus = { great: 10, good: 5 }[p.mowGrade] || 0;
    if (AZ.def(pid).type === 'neighbor' && s.rep + bonus < R.rep - 10) return { ok: false, reason: 'trust' };
    return { ok: true };
  }
  function ask(s, pid) {
    const c = canAsk(s, pid);
    if (!c.ok && c.reason !== 'trust' && c.reason !== 'short') return c;
    const p = AZ.parcel(s, pid);
    if (c.ok) { p.request = s.visit.id; p.asked = s.visit.id; }
    else p.askNo = s.visit.id;
    return { ok: true, accepted: c.ok, reason: c.reason };
  }
  // 刈ってよい田：契約した田、持ち主に頼まれた田
  function mayMow(s, pid) { const p = AZ.parcel(s, pid); return p.status === 'contract' || (s.visit && p.request === s.visit.id); }
  // 出来の判定：res = MOWSIM.outcome（quality=刈った割合、gear.hits=当てた回数）。おまかせ（rest）は「ふつう」まで
  function gradeOf(res, rest) {
    const left = 1 - (res.quality === undefined ? 1 : res.quality), hits = (res.gear && res.gear.hits) || 0, G = VCONF.GRADE;
    if (res.timeout) return 'poor';
    if (!rest && left < G.great.left && hits <= G.great.hits) return 'great';
    if (!rest && left < G.good.left && hits <= G.good.hits) return 'good';
    if (rest || left < G.ok.left) return 'ok';
    return 'poor';
  }

  // ───────── 始まりと1日の区切り ─────────
  function begin(s) {
    const r = AZ.visitStart(s); if (!r.ok) return r;
    const id = vid(s);
    s.vs = {
      time: VCONF.ARRIVE[id], stamina: maxSt(s), loc: 'home', tea: 0,
      diary: [], today: [], events: {}, photos: [], yamaba: null, results: [],
    };
    s.vs.yamaba = planYamaba(s);
    // v3.3：連休は田植えのころ。自分で作っている人の田畑は、田植えに合わせてきれいに整えてある
    if (id === 'gw') for (const p of s.parcels) if ((AZ.def(p.id).type === 'neighbor' || p.status === 'self') && p.status !== 'converted' && !p.exit) p.grass = Math.min(p.grass, 8);
    note(s, 'arrive', `${AZ.visitDef(id).name}、小谷に帰ってきた`);
    if (ST()) { ST().syncRel(s); ST().morning(s); }
    runAutoEvents(s);
    return { ok: true };
  }
  function note(s, kind, text, extra) {
    s.vs.today.push(Object.assign({ kind, text, time: s.vs.time }, extra || {}));
    const S = ST(); if (S && ['mow', 'shop', 'help', 'event', 'okonomi', 'yaku', 'contract'].includes(kind)) S.remember(s, Object.assign({ kind }, extra || {}));
  }
  function dayInfo(s) {
    const id = vid(s), d = s.visit.day, v = AZ.visitDef(id);
    const base = { summer1: [8, 10], newyear: [12, 29], gw: [5, 2], summer2: [8, 11] }[id];
    let m = base[0], day = base[1] + d - 1;
    if (id === 'newyear' && day > 31) { m = 1; day -= 31; }
    return { day: d, days: s.visit.days, month: m, date: day, label: `${m}月${day}日`, visitName: v.name, last: d === s.visit.days, end: dayEnd(s) };
  }
  function wxOf(s, day) {
    const id = vid(s); if (!id) return 'sun';
    const sea = { summer1: 'summer', summer2: 'summer', newyear: 'winter', gw: 'spring' }[id];
    const r = AZ.mulberry32((s.seed || 1) * 97 + ['summer1', 'newyear', 'gw', 'summer2'].indexOf(id) * 1013 + day * 31)();
    let w = 'sun', acc = 0; for (const [k, p] of WX.P[sea]) { acc += p; if (r < acc) { w = k; break; } }
    const last = day === s.visit.days, ev = (EVENTS[id] && EVENTS[id][day]) || [];
    if ((w === 'rain' || w === 'yudachi') && (last || ev.some(e => WX.OUTDOOR.includes(e.id)))) w = 'cloud';
    if (id === 'summer1' && day <= 2) w = day === 1 ? 'sun' : w === 'rain' ? 'cloud' : w;   // はじめの日は晴れ（遊び方を覚えるため）
    return w;
  }
  // いまの天気（夕立は15:00から雨）
  function weather(s) { const w = wxOf(s, s.visit.day); return { id: w, raining: w === 'rain' || (w === 'yudachi' && vs(s).time >= WX.YUDACHI_FROM), name: w === 'yudachi' && vs(s).time >= WX.YUDACHI_FROM ? '夕立' : WX.NAME[w] }; }
  function todayEvents(s) { return (EVENTS[vid(s)] && EVENTS[vid(s)][s.visit.day]) || []; }
  function pendingEvents(s) { return todayEvents(s).filter(e => !e.auto && !s.vs.events[e.id]); }
  function runAutoEvents(s) {
    for (const e of todayEvents(s).filter(e => e.auto && !s.vs.events[e.id])) {
      if (e.time > s.vs.time) continue;
      s.vs.events[e.id] = 'done';
      if (e.id === 'kariharai') { gear(s).oldFound = true; note(s, 'event', '納屋に父の古い刈払機があった。エンジンがかからない。町のホームセンターで直せるかもしれない', { story: 'cutter' }); }
    }
  }
  function endDay(s) {
    const v = vs(s);
    for (const e of todayEvents(s)) {
      if (e.auto && !v.events[e.id]) v.events[e.id] = 'done';
      if (!e.auto && !v.events[e.id]) { v.events[e.id] = 'skipped'; if (e.skipFine) skipFine(s, e); }
    }
    // 山場を見送った（その日のうちに刈らなかった）
    // 夕立で刈れなかった山場は、翌日に延ばす（最終日の前まで）
    for (const y of v.yamaba) if (!y.done && !y.none && y.day === s.visit.day && wxOf(s, s.visit.day) === 'yudachi' && s.visit.day < s.visit.days) { y.day++; y.delayed = true; }
    for (const y of v.yamaba) if (!y.done && (Array.isArray(y.day) ? y.day[y.day.length - 1] === s.visit.day : y.day === s.visit.day)) y.done = 'skipped';
    // 獣は夜に出る：住みついた田のまわりが、夜のうちに荒らされる（柵のあるところは除く）
    v.night = [];
    for (const p of s.parcels) if (p.boar && !p.fenced) {
      v.night.push(p.id);
      for (const q of s.parcels) if (q.status === 'contract' && AZ.def(q.id).area === AZ.def(p.id).area) q.sat = Math.max(0, q.sat - 1);
    }
    v.diary.push({ day: s.visit.day, label: dayInfo(s).label, sea: { summer1: 'summer', summer2: 'summer', newyear: 'winter', gw: 'spring' }[vid(s)], entries: v.today.slice(), photos: v.photos.slice() });
    v.today = []; v.photos = [];
    const r = AZ.visitNextDay(s);
    if (s.mode !== 'visit') return Object.assign({ ended: true }, r);
    v.time = 0; v.stamina = maxSt(s); v.tea = 0; v.ate = false; v.loc = 'home'; v.house = null;
    if (ST()) ST().morning(s);
    runAutoEvents(s);
    return { ok: true, day: s.visit.day };
  }
  // v3.1：今日は休む（1回の帰省で1日だけ。頼まれた田のある日と、最初と最後の日は休めない）
  function canRest(s) {
    const v = vs(s);
    if (!v || v.restUsed || s.visit.day === 1 || isLastNight(s)) return false;
    if (v.yamaba.some(y => !y.done && (Array.isArray(y.day) ? y.day.includes(s.visit.day) : y.day === s.visit.day))) return false;
    return true;
  }
  function restDay(s) {
    if (!canRest(s)) return { ok: false, reason: 'rest' };
    const v = vs(s); v.restUsed = true; v.restToday = s.visit.day;
    note(s, 'rest', '今日は何もしない日にした');
    v.time = dayEnd(s); v.stamina = maxSt(s);
    return { ok: true };
  }
  function skipFine(s, e) {
    AZ.gathering(s, false);
    AZ.addRep(s, VCONF.GATHER_SKIP - AZ.CONFIG.TRUST.gatherSkip);   // 見送ると信頼が大きく下がる
    note(s, 'event', `${e.name}に出なかった（出不足金3,000円）`);
  }

  // ───────── 時間と体力 ─────────
  function canSpend(s, min, st) {
    const v = vs(s);
    if (v.time + min > dayEnd(s)) return { ok: false, reason: 'time' };
    if (st && v.stamina - st * stMul(s, v.time, min) < 0) return { ok: false, reason: 'stamina' };   // 動いている間の疲れは止める理由にしない（0で止まるだけ）
    return { ok: true };
  }
  function spendTime(s, min, st) {
    const v = vs(s);
    // v3.10：動いている間は、何をしていても少しずつ疲れる（1時間に3。夏の昼は暑さの分だけ多い）。これで体力が尽きて止まることはない
    const drain = min / 60 * VCONF.HOURLY;
    v.stamina = Math.max(0, Math.round((v.stamina - ((st || 0) + drain) * stMul(s, v.time, min)) * 10) / 10);
    v.time += min;
    runAutoEvents(s);
  }
  // ボタンに出す時間と体力（夏の昼の体力の減りを入れた、実際に減る値）
  function costView(s, min, st) { const v = vs(s), all = (st || 0) + min / 60 * VCONF.HOURLY; return { min, st: all >= 1 ? Math.round(all * stMul(s, v.time, min)) : 0 }; }   // v3.10：動いている間の疲れも含めて見せる
  function walkCost(s, to) { const min = W.walkMinutes(vs(s).loc, to) + (typeof to === 'number' ? VCONF.MIN.look : 0); return { min, st: Math.round(W.walkMinutes(vs(s).loc, to) / 10) }; }
  // 移動。区画へ行くと「田を見る」（10分）までする
  function moveTo(s, to) {
    const c = walkCost(s, to);
    const ok = canSpend(s, c.min, c.st); if (!ok.ok) return ok;
    const from = vs(s).loc;
    spendTime(s, c.min, c.st); vs(s).loc = to; vs(s).house = null;
    // v3.1：町へ行き来する道で、藪からシカが飛び出してくることがある（道ぞいの田が荒れていると出やすい）
    if ((to === 'town' || from === 'town') && !vs(s).deer) {
      const bush = s.parcels.filter(p => AZ.def(p.id).area === 0 && (AZ.stateOf(p.grass) === 'rough' || AZ.stateOf(p.grass) === 'ruin')).length;
      const rnd = AZ.mulberry32((s.seed || 1) * 131 + s.turn * 17 + s.visit.day * 7 + vs(s).time)();
      if (rnd < 0.08 + 0.12 * bush) { vs(s).deer = true; spendTime(s, 10, 3); note(s, 'deer', '町へ向かう道で、藪からシカが飛び出してきた。急ブレーキで止まった', { bush }); }
    }
    if (typeof to === 'number') { AZ.see(s, to); markSeen(s, to); }
    // v3.11：寄り合いに出なかったときも、移住者の家を訪ねれば若手と知り合える（若手の物語と「後継者に託す」が閉じないように）
    if (to === 'youngh' && !s.youngMet) { AZ.meetYoung(s); note(s, 'event', '移住してきた若手の家を訪ねた。玄関に、田んぼの写真がずらりと貼ってあった'); }
    else { const area = W.areaOfLoc(to); if (area < 3) s.parcels.filter(p => AZ.def(p.id).area === area).forEach(p => { if (AZ.seen(s, p.id).level === 'never') AZ.see(s, p.id); }); }
    return { ok: true, min: c.min };
  }
  // 前の帰省からの変化を見る（答え合わせ）
  function markSeen(s, pid) {
    const g = s.lookedAt || (s.lookedAt = {});
    g[pid] = s.visit ? s.visit.id : '';
  }

  // ───────── 今いる場所でできること ─────────
  function ownerPresent(s, pid) {
    const t = AZ.def(pid).type;
    if (!AZ.canMeet(s, pid)) return false;
    if (t === 'remote') return VCONF.REMOTE_DAYS[vid(s)].includes(s.visit.day) || (wxOf(s, s.visit.day) === 'rain' && VCONF.REMOTE_DAYS[vid(s)].length > 0);   // 雨の日は家にいる
    if (t === 'heir') return false;     // 相続人は親戚の集まりでだけ会える
    return true;
  }
  function mowCost(s, pid, quick) {
    const d = AZ.def(pid), tool = quick ? quickTool(s, pid) : toolFor(s, pid);
    const min = baseMin(s, pid) * toolMul(s, tool) * sharpMul(sharpOf(s, tool)) * (s.visit && wxOf(s, s.visit.day) === 'snow' ? 1.2 : 1) * (s.vs && s.vs.stamina < VCONF.TIRED ? 1.25 : 1);
    return { min: Math.round(min / 10) * 10, st: VCONF.MOW_ST[d.size], tool, fuelShort: !!cutterNow(s) && tool === 'kama' && !(rideToday(s) && d.machine) };
  }
  // 道具：ホームセンター（町）と共同利用の会（集会所）
  function toolItems(s) {
    const g = gear(s), S = VCONF.STAGES, out = [], loc = vs(s).loc;
    const add = (id, label, price, min, ok, why) => out.push({ id, label, price, min: min || 0, ok: ok && s.money >= price, why: !ok ? why : s.money < price ? 'お金が足りない' : '' });
    if (loc === 'town') {
      add('rent', `刈払機を借りる（今日だけ・${S.rent.price.toLocaleString()}円）`, S.rent.price, 10, !g.cutter && g.rent !== dayKey(s), g.cutter ? '自分の刈払機がある' : '今日はもう借りている');
      if (g.oldFound) add('repair', `父の古い刈払機を直す（${S.old.price.toLocaleString()}円・3時間）`, S.old.price, S.old.min, !g.cutter, '刈払機はもう持っている');
      add('buy', `新しい刈払機を買う（${S.new.price.toLocaleString()}円）`, S.new.price, 10, g.cutter !== 'new', 'もう持っている');
      // v3.11：混合燃料の缶（1缶で満タン1回分）。6缶まで持てる
      for (const n of [1, 3, 5]) add('can' + n, `混合燃料を${n}缶買う（${(VCONF.CAN * n).toLocaleString()}円・いま${g.cans}缶）`, VCONF.CAN * n, 0, g.cans + n <= VCONF.CAN_MAX, `持てるのは${VCONF.CAN_MAX}缶まで（いま${g.cans}缶）`);
    }
    if (loc === 'hall') {
      const ok = s.rel && s.rel.share >= AZ.CONFIG.REL.work;
      if (!g.member) add('member', `共同利用の会に入る（${S.ride.price.toLocaleString()}円）`, S.ride.price, 10, ok, '組合長の話を聞いてから');
      else add('ride', `乗用の草刈機を借りる（今日・${S.ride.day.toLocaleString()}円）`, S.ride.day, 10, g.ride !== dayKey(s), '今日はもう借りている');
    }
    return out;
  }
  function actions(s) {
    const v = vs(s), loc = v.loc, out = [], g = gear(s);
    const add = (id, label, min, st, arg, extra) => out.push(Object.assign({ id, label, min, st: st || 0, arg, can: canSpend(s, min, st).ok }, extra || {}));
    if (typeof loc === 'number') {
      const p = AZ.parcel(s, loc), y = yamabaToday(s);
      const wet = weather(s).raining;
      if (y && y.pid === loc) { const c = mowCost(s, loc); add('yamaba', '自分で刈る（山場）', c.min, c.st, loc, { mow: true, tool: c.tool, yamaba: y.key, kind: y.kind, fuelShort: c.fuelShort }); }
      else if (p.status !== 'converted' && p.grass >= 10 && mayMow(s, loc)) { const c = mowCost(s, loc, true); add('mow', 'さっと刈る', c.min, c.st, loc, { mow: true, tool: c.tool, fuelShort: c.fuelShort }); }
      if (wet) for (const a of out) if (a.mow) { a.can = false; a.why = 'rain'; }
    } else {
      // 話す（物語の章・頼みごと・おすそわけ・世間話）
      if (ST()) for (const who of ST().peopleAt(s, loc)) {
        const mark = ST().nextChapter(s, who) ? '!' : ST().hasRequest(s, who) ? '?' : '';
        add('chat', `${ST().PEOPLE[who].name}と話す`, ST().talkMin(s, who), 0, who, { mark, group: 'talk' });
      }
      if (loc === 'home' && v.time >= 600 && ST() && ST().canPhone(s)) add('phone', '家族に電話する', ST().phoneMin(s), 0, null, { group: 'talk' });
      // 段取り：持ち主（家々）と協力者
      if (/^houses/.test(loc)) {
        const place = W.placeOf(loc);
        for (const p of s.parcels.filter(q => AZ.def(q.id).area === place.area)) {
          if (v.house && p.id !== v.house) continue;   // v3.2：地図で家を選んで来たときは、その家の人だけ
          if (houseHours(s, p.id) !== 'ok') continue;     // v3.3：早朝と夕飯どきは訪ねない（v3.5：用事があれば朝でも）
          // v3.18：相続した人は、正月の親戚の集まりで会ったあと（4日目から）、家で世間話ができる（契約などの段取りは今までどおり電話の夜）
          if (AZ.def(p.id).type === 'heir' && p.met && vid(s) === 'newyear' && s.visit.day >= 4 && root.TALK && root.TALK.has('o' + p.id)) { add('ochat', `${W.OWNER_NAMES[p.id]}と話す`, root.TALK.talkMin(s, 'o' + p.id), 0, p.id, { group: 'talk' }); continue; }
          if (!ownerPresent(s, p.id)) continue;
          const name = W.OWNER_NAMES[p.id];
          if (!s.visit.talked['o' + p.id]) add('owner', `${name}と話す`, VCONF.MIN.owner, 0, p.id, { group: 'arrange' });
          else if (p.met && root.TALK && root.TALK.has('o' + p.id)) add('ochat', `${name}と話す`, root.TALK.talkMin(s, 'o' + p.id), 0, p.id, { group: 'talk' });   // v3.18：その帰省で一度会ったあとは、世間話（1日5本まで）
          if (talked(p) && (p.status === 'none' || p.status === 'self') && !p.exit) { const cp = AZ.canPropose(s, p.id); add('propose', `${name}に契約を持ちかける`, VCONF.MIN.propose, 0, p.id, { group: 'arrange', plans: true, why: cp.ok ? '' : cp.reason }); if (!cp.ok) out[out.length - 1].can = false; }
          if (talked(p) && p.status !== 'contract' && p.status !== 'converted' && !p.exit && !(s.visit && p.request === s.visit.id)) { const ca = canAsk(s, p.id); add('ask', `${name}に「刈らせて」と頼む`, VCONF.MIN.ask, 0, p.id, { group: 'arrange', why: ca.ok ? '' : ca.reason }); if (!ca.ok && !['trust', 'short'].includes(ca.reason)) out[out.length - 1].can = false; }
        }
      }
      for (const [cid, pl] of Object.entries(W.CONTRACTOR_PLACE)) {
        if (pl !== loc || cid === 'share') continue;
        if (cid === 'young' && !s.youngMet) continue;
        if (s.rel[cid] >= AZ.CONFIG.REL.work && s.parcels.some(p => p.status === 'contract')) add('order', `${AZ.CONFIG.CONTRACTORS[cid].name}に区画を頼む`, VCONF.MIN.order, 0, cid, { group: 'arrange', pick: true });
      }
      if (loc === 'home' && !s.windowOpen && (vid(s) !== 'summer1' || s.visit.day >= 3)) add('open', `窓口を開く（${AZ.CONFIG.OPENING_COST.toLocaleString()}円）`, VCONF.MIN.open, 0, null, { group: 'arrange' });
      // 道具
      if (loc === 'town') add('cityhall', '市役所で田の持ち主を調べる', VCONF.MIN.cityhall, 0, null, { group: 'tool', can2: cityhallTarget(s) !== null });
      if (loc === 'town' && s.parcels.some(p => p.boar && !p.trap)) add('cull', '市役所で獣の被害を相談する', VCONF.MIN.cityhall, 0, null, { group: 'tool' });
      for (const it of toolItems(s)) out.push({ id: 'tool', label: it.label, min: it.min, st: 0, arg: it.id, can: it.ok && canSpend(s, it.min, 0).ok, price: it.price, why: it.why, group: 'tool' });
      if (loc === 'home' && (g.sharp.kama < 100 || (g.cutter && g.sharp.cutter < 100))) add('care', '道具の手入れ（切れ味を戻す）', VCONF.MIN.care, 0, null, { group: 'tool' });
      // 休む
      if (loc === 'shop' && !v.ate && ST() && ST().chaptersRead(s, 'shopkeeper') >= 2) add('yaku', '自分で焼かせてもらう', VCONF.OKONOMI.min, 0, null, { group: 'rest', price: VCONF.OKONOMI.yaku });   // v3.3：おばちゃんの話を2章読むと
      if (loc === 'shop' && !v.ate) add('okonomi', 'お好み焼きを食べる', VCONF.OKONOMI.min, 0, null, { group: 'rest', price: VCONF.OKONOMI.price.soba });
      if ((loc === 'home' || loc === 'shop') && v.tea < VCONF.TEA_MAX) add('tea', '麦茶を飲む（体力+15）', 0, 0, null, { group: 'rest' });
      if (loc === 'home') add('nap', '昼寝する（体力+30）', VCONF.NAP_MIN, 0, null, { group: 'rest' });
    }
    return out;
  }

  // ───────── 行動する ─────────
  function chooseStory(s, arg) {
    const g = ST().st(s), pd = g.pending; if (!pd) return { ok: false, reason: 'nothing' };
    if (pd.request && arg === 'accept') { const r = ST().REQUESTS[pd.who], c = canSpend(s, reqMin(s, r.min), r.st); if (!c.ok) return c; }
    if (!pd.request && !pd.talk) { const list = pd.who === 'family' ? ST().FAMILY : ST().CH[pd.who]; const ch = list.find(c => c.id === pd.chapter); const cc = ch && (pd.again ? ch.again.choices : ch.choices || []).find(x => x.id === arg); if (cc && cc.min) { const c = canSpend(s, cc.min, 0); if (!c.ok) return c; } if (cc && cc.money && s.money + cc.money < 0) return { ok: false, reason: 'money' }; }
    const r = ST().choose(s, arg); if (!r.ok) return r;
    const min = r.accepted ? reqMin(s, r.min) : r.min;
    if (min || r.st) spendTime(s, min, r.st);
    note(s, 'choice', r.note || '', { accepted: r.accepted, reply: r.reply });
    return r;
  }
  function reqMin(s, m) { return Math.round(m * (1 - 0.1 * me(s).lv.people) / 5) * 5; }
  function act(s, id, arg, opts) {
    opts = opts || {};
    const v = vs(s), C = AZ.CONFIG;
    if (id === 'choose') return chooseStory(s, arg);
    const A = actions(s).find(a => a.id === id && JSON.stringify(a.arg) === JSON.stringify(arg));
    if (!A) return { ok: false, reason: 'unavailable' };
    if (id === 'tool') return useTool(s, arg);
    if (id === 'chat' || id === 'phone' || id === 'ochat') {
      const c0 = canSpend(s, 5, 0); if (!c0.ok) return c0;
      const t = id === 'chat' ? ST().talk(s, arg) : id === 'ochat' ? root.TALK.talk(s, 'o' + arg) : ST().phone(s);
      spendTime(s, Math.min(t.min, dayEnd(s) - v.time), 0);
      if (t.kind === 'chapter') addExp(s, VCONF.EXP.chapter); else if (t.kind === 'chatter' && t.min >= 10) addExp(s, VCONF.EXP.talk);
      note(s, 'chat', t.title || '', { talk: t });
      return { ok: true, talk: t };
    }
    if (id === 'mow' || id === 'yamaba') return mow(s, id, arg, A, opts);
    if (id === 'propose') {
      const c = canSpend(s, A.min, 0); if (!c.ok) return c;
      spendTime(s, A.min, 0);
      const plan = opts.plan || AZ.ownerInfo(arg).pref;
      const r = AZ.propose(s, arg, plan);
      if (r.ok === false) return r;
      note(s, 'contract', r.accepted ? `${W.OWNER_NAMES[arg]}と「${C.PLANS[plan].name}」で契約した` : `${W.OWNER_NAMES[arg]}に契約を断られた`, { pid: arg, accepted: r.accepted, r });
      return r;
    }
    if (id === 'order') {
      const pid = opts.pid; const p = pid && AZ.parcel(s, pid);
      if (!p || p.status !== 'contract') return { ok: false, reason: 'pid' };
      if (C.CONTRACTORS[arg].machine && !AZ.def(pid).machine) return { ok: false, reason: 'access' };
      const c = canSpend(s, A.min, 0); if (!c.ok) return c;
      spendTime(s, A.min, 0);
      s.orders = s.orders || {}; s.orders[pid] = arg;
      note(s, 'order', `${AZ.def(pid).name}を${C.CONTRACTORS[arg].name}に頼んだ`, { pid, cid: arg });
      return { ok: true };
    }
    if (id === 'okonomi' && s.money < VCONF.OKONOMI.price[(opts && opts.menu) || 'soba']) return { ok: false, reason: 'money' };
    if (id === 'yaku' && s.money < VCONF.OKONOMI.yaku) return { ok: false, reason: 'money' };
    const c = canSpend(s, A.min, A.st); if (!c.ok) return c;
    spendTime(s, A.min, A.st);
    switch (id) {
      case 'owner': {
        const first = !AZ.parcel(s, arg).met, knew = !!AZ.parcel(s, arg).wishKnown;
        addExp(s, VCONF.EXP.talk); const r = AZ.meetOwner(s, arg); s.visit.talked['o' + arg] = true;
        r.wishNew = !knew && !!AZ.parcel(s, arg).wishKnown;
        const tale = !first && ST() && ST().ownerTale(s, arg);
        note(s, 'meet', `${W.OWNER_NAMES[arg]}と話した`, { pid: arg, tale, wishNew: r.wishNew, first });
        return Object.assign({ ok: true, first, tale }, r);
      }
      case 'okonomi': {
        const menu = (opts && opts.menu) || 'soba', price = VCONF.OKONOMI.price[menu];
        if (s.money < price) return { ok: false, reason: 'money' };
        s.money -= price; v.ate = true; v.stamina = Math.min(maxSt(s), v.stamina + VCONF.OKONOMI.st);
        s.okonomiN = (s.okonomiN || 0) + 1;
        note(s, 'okonomi', 'お好み焼き屋で、お好み焼きを食べた', { menu, price, first: s.okonomiN === 1 });
        return { ok: true, menu, first: s.okonomiN === 1 };
      }
      case 'yaku': {   // 自分で焼いた一枚（出来は画面のミニゲームで決まる）
        const grade = (opts && opts.grade) || 'ok';
        if (s.money < VCONF.OKONOMI.yaku) return { ok: false, reason: 'money' };
        s.money -= VCONF.OKONOMI.yaku; v.ate = true; v.stamina = Math.min(maxSt(s), v.stamina + VCONF.OKONOMI.yakuSt[grade]);
        s.yakuBest = Math.max(s.yakuBest || 0, ['poor', 'ok', 'good', 'great'].indexOf(grade));
        note(s, 'yaku', 'お好み焼き屋の鉄板で、自分でお好み焼きを焼かせてもらった', { grade });
        return { ok: true, grade };
      }
      case 'ask': {
        const r = ask(s, arg);
        if (r.ok === false) return r;
        note(s, 'ask', r.accepted ? `${W.OWNER_NAMES[arg]}に、${AZ.def(arg).name}を一度刈らせてもらえることになった` : `${W.OWNER_NAMES[arg]}に、刈らせてほしいと頼んだが断られた`, { pid: arg, accepted: r.accepted, reason: r.reason });
        return Object.assign({ ok: true }, r);
      }
      case 'open': AZ.openWindow(s); note(s, 'open', '窓口を開いた。地主さんからの相談を受けられる'); break;
      case 'cull': {
        const n = AZ.requestCull(s);
        note(s, 'cull', n ? '市役所の窓口で獣の被害を相談した。駆除班が箱わなを仕掛けてくれることになった' : '市役所で相談したが、もう駆除を頼んである', { n });
        break;
      }
      case 'cityhall': {
        // 市役所の農地の台帳で、持ち主の分からない田を1つ調べる。相続した人の田は、名義が亡くなった親のままのことが多い
        const pid = cityhallTarget(s);
        if (pid === null) { note(s, 'cityhall', '市役所で台帳を見たが、新しく分かることはなかった'); break; }
        if (AZ.def(pid).type === 'heir') { AZ.addClue(s, pid, 1, 'grave'); note(s, 'cityhall', `${AZ.def(pid).name}は、名義が亡くなった人のままだった。親戚に聞けば分かるかもしれない`, { pid }); }
        else { AZ.parcel(s, pid).known = true; note(s, 'cityhall', `市役所の台帳で、${AZ.def(pid).name}の持ち主が分かった`, { pid }); }
        s.visit.cityhall = (s.visit.cityhall || 0) + 1;
        break;
      }
      case 'care': { const g = gear(s); g.sharp.kama = 100; g.sharp.cutter = 100; note(s, 'care', '納屋で道具の手入れをした'); break; }
      case 'tea': v.tea++; v.stamina = Math.min(maxSt(s), v.stamina + VCONF.TEA); break;
      case 'nap': v.stamina = Math.min(maxSt(s), v.stamina + VCONF.NAP); break;
    }
    return { ok: true };
  }
  function cityhallTarget(s) {
    if (s.visit && (s.visit.cityhall || 0) >= 2) return null;   // 1回の帰省で2件まで
    const q = s.parcels.find(p => !p.known && p.status !== 'converted');
    return q ? q.id : null;
  }
  function useTool(s, id) {
    const it = toolItems(s).find(x => x.id === id);
    if (!it || !it.ok) return { ok: false, reason: it ? it.why : 'unavailable' };
    const c = canSpend(s, it.min, 0); if (!c.ok) return c;
    const g = gear(s);
    s.money -= it.price; s.stats.mech += it.price;
    spendTime(s, it.min, 0);
    switch (id) {
      case 'rent': g.rent = dayKey(s); g.sharp.cutter = 100; g.rentTank = VCONF.TANK; break;   // 借りると満タン
      case 'repair': g.cutter = 'old'; g.sharp.cutter = 100; break;
      case 'buy': g.cutter = 'new'; g.sharp.cutter = 100; if (g.fuel <= 0) g.fuel = VCONF.TANK; break;   // 新品は店で満タンにしてくれる
      case 'can1': g.cans += 1; break;
      case 'can3': g.cans += 3; break;
      case 'can5': g.cans += 5; break;
      case 'member': g.member = true; s.mechs.member = true; break;
      case 'ride': g.ride = dayKey(s); break;
    }
    let gift = false;
    if (['rent', 'repair', 'buy'].includes(id) && !g.gotCan) { g.gotCan = true; g.cans += 1; gift = true; }   // はじめて刈払機を手にしたとき、父が納屋の燃料を1缶くれる
    if (/^can/.test(id)) s.stats.fuel = (s.stats.fuel || 0) + it.price;
    note(s, 'shop', it.label.replace(/（.*）/, ''), { item: id, gift });
    return { ok: true, gift };
  }
  // 刈る：'mow'（さっと刈る：場面なし）／'yamaba'（自分で刈る：opts.res に草刈りの場面の結果）
  function mow(s, id, pid, A, opts) {
    const v = vs(s), d = AZ.def(pid), res = opts.res, g = gear(s);
    const tool = A.tool;
    let min = A.min, q = id === 'mow' ? 0.9 : 1;
    if (res) { min = Math.max(10, Math.round(res.minutes / 10) * 10); q = res.quality; }
    min = Math.min(min, dayEnd(s) - v.time);
    const c = canSpend(s, Math.max(0, min), A.st); if (!c.ok && !res) return c;
    const before = AZ.parcel(s, pid).grass;
    // 道具の減り
    if (res && res.gear) { if (res.gear.kamaUsed) g.sharp.kama = res.gear.kamaSharp; if (tool === 'cutter') g.sharp.cutter = res.gear.cutterSharp; }
    else if (tool !== 'ride') { const tiles = { S: 99, M: 154, L: 234 }[d.size] * q; g.sharp[tool] = Math.max(0, g.sharp[tool] - tiles * VCONF.WEAR[tool]); }
    // v3.11：燃料はお金ではなく、タンクと買い置きの缶から減る（場面で刈ったときは場面の残りをそのまま）
    if (res && res.gear && res.gear.fuel !== undefined && cutterNow(s)) { setTank(s, Math.max(0, res.gear.fuel)); g.cans = Math.max(0, g.cans - (res.gear.fillsUsed || 0)); }
    else if (tool === 'cutter' && !res) useFuel(s, min);
    spendTime(s, Math.max(0, min), A.st);
    AZ.selfMow(s, pid, q);
    const after = AZ.parcel(s, pid).grass;
    v.photos.push({ pid, before, after });
    if (id === 'mow') {
      addExp(s, VCONF.EXP.quick[d.size] * q);
      const p0 = AZ.parcel(s, pid);
      // v3.2：申し出て刈らせてもらった田は、出来を見てもらう（よければお礼と信頼。契約の「まだよく知らん」が消える）
      if (p0.asked === s.visit.id && p0.status !== 'contract' && res) {
        const grade = gradeOf(res, opts.rest), fx = VCONF.GRADE_FX[grade];
        AZ.addRep(s, fx.rep); p0.mowGrade = grade; p0.asked = 'done';
        let fee = 0;
        if (grade === 'great' || grade === 'good') { fee = Math.round(AZ.feeOf(pid, 'cut', 1) * VCONF.SPOT / 100) * 100; s.money += fee; s.stats.fees += fee; s.stats.spot = (s.stats.spot || 0) + fee; p0.trialOk = true; }
        if (grade === 'poor') p0.noProposeUntil = s.turn + 1.5;
        note(s, 'mow', `${d.name}を刈らせてもらった`, { pid, before, after, grade, trial: true, fee });
        return { ok: true, grade, trial: true, fee, line: ST() ? ST().yamabaLine(pid, grade) : null };
      }
      note(s, 'mow', `${d.name}をさっと刈った`, { pid, before, after });
      return { ok: true };
    }
    // 山場の出来
    const y = v.yamaba.find(x => x.key === A.yamaba);
    const grade = res ? gradeOf(res, opts.rest) : 'ok';
    y.done = grade;
    const fx = VCONF.GRADE_FX[grade], p = AZ.parcel(s, pid);
    AZ.addRep(s, fx.rep);
    if (p.status === 'contract') p.sat = Math.max(0, Math.min(100, p.sat + fx.sat));
    else {
      // v3.1：頼まれて刈った田は、1回分の草刈り代をもらう（出来が「よい」以上のとき）
      if (grade === 'great' || grade === 'good') { const fee = Math.round(AZ.feeOf(pid, 'cut', 1) * VCONF.SPOT / 100) * 100; s.money += fee; s.stats.fees += fee; s.stats.spot = (s.stats.spot || 0) + fee; y.fee = fee; }
      p.mowGrade = grade;
      if (grade === 'poor') p.noProposeUntil = s.turn + 1.5;
      if (grade === 'great' || grade === 'good') { p.known = true; if (!p.consulted && p.status === 'none') { p.consulted = true; p.heard = true; s.stats.consults++; } }
    }
    addExp(s, VCONF.EXP.yamaba[d.size] * Math.max(0.5, q));
    const line = ST() ? ST().yamabaLine(pid, grade) : null;
    v.results.push({ key: y.key, pid, grade, line });
    { const q = AZ.parcel(s, pid); if (!q.met) { q.met = true; q.known = true; q.viaFather = false; } }   // v3.5：刈ったあと持ち主がお礼に来て、その場で話す
    const item = res && res.gear && res.gear.item;
    if (item) { s.found = s.found || []; s.found.push({ pid, item }); }
    note(s, 'mow', `${d.name}を自分で刈った（山場）${item ? `。草の下から${item}が出てきた` : ''}`, { pid, before, after, grade, yamaba: true, item });
    return { ok: true, grade, line };
  }
  // 1日目の夕方：父と家の前の田を鎌で刈る（区画には数えない。操作の練習）
  function practice(s, res, eid) {
    const e = todayEvents(s).find(x => x.practice && (!eid || x.id === eid) && !s.vs.events[x.id]);
    if (!e || s.vs.events[e.id]) return { ok: false };
    s.vs.events[e.id] = 'joined';
    // v3.13：その場所（実家）へ歩いてから刈る。刈ったあとは実家にいる
    const walk = s.vs.time === 0 || s.vs.loc === e.place ? 0 : W.walkMinutes(s.vs.loc, e.place);
    s.vs.time = Math.max(s.vs.time + walk, e.time); s.vs.loc = e.place; s.vs.house = null;
    spendTime(s, e.dur, e.st);
    addExp(s, VCONF.EXP.practice);
    note(s, 'event', e.note || '夕方、父と家の前の田を鎌で刈った。「腰が楽じゃ」と父が笑った', { practice: true, pkey: e.id, quality: res ? res.quality : 1 });
    return { ok: true };
  }

  // ───────── 出来事に出る ─────────
  function canJoin(s, e) { return !s.vs.events[e.id] && s.vs.time <= e.time + 30 && e.time + e.dur <= dayEnd(s) + 60; }
  function joinEvent(s, eid) {
    const e = todayEvents(s).find(x => x.id === eid);
    if (!e || e.auto || !canJoin(s, e)) return { ok: false };
    if (e.practice) return practice(s, null, e.id);
    const v = vs(s), C = AZ.CONFIG;
    const walk = v.time === 0 ? 0 : W.walkMinutes(v.loc, e.place);
    v.time = Math.max(v.time + walk, e.time);
    v.loc = e.place;
    spendTime(s, e.dur, e.st || 0);
    v.time = Math.min(v.time, dayEnd(s));
    v.events[e.id] = 'joined';
    if (ST()) { ST().remember(s, { kind: 'event', ev: e.id, joined: true }); ST().st(s).flags['ev_' + e.id] = true; }
    addExp(s, VCONF.EXP.event);
    switch (e.id) {
      case 'gathering': AZ.gathering(s, true); s.parcels.filter(p => AZ.def(p.id).area === 0).forEach(p => AZ.see(s, p.id)); note(s, 'event', '集落の一斉草刈りに出た。法面を村の人と並んで刈った'); break;
      case 'meeting':
        [1, 12].forEach(pid => AZ.meetOwner(s, pid)); AZ.meetYoung(s); AZ.addRep(s, C.TRUST.event);
        if (!s.windowOpen) AZ.openWindow(s);
        if (ST()) ST().syncRel(s);
        note(s, 'event', '寄り合いで窓口の話をした。岡田さんと大西さん、移住してきた若手に会った'); break;
      case 'festival': AZ.addRep(s, C.TRUST.event); note(s, 'event', '夏祭りに出た。浴衣の子どもたちが走り回っていた'); break;
      case 'grave': s.parcels.filter(p => AZ.def(p.id).type === 'heir').forEach(p => AZ.addClue(s, p.id, 1, 'grave')); AZ.addRep(s, C.TRUST.event); note(s, 'event', '墓参りで、空き家になった家の話を聞いた'); break;
      case 'mochi': AZ.addRep(s, C.TRUST.event); note(s, 'event', '集会所の餅つきに出た'); break;
      case 'relatives': { const ids = AZ.newYearHeirs(s); note(s, 'event', ids.length ? `親戚の集まりで、相続した田んぼの相談を${ids.length}件受けた` : '親戚の集まりに出た', { pids: ids }); break; }
      case 'hatsumode': AZ.addRep(s, C.TRUST.event); note(s, 'event', '神社に初詣に行った'); break;
      case 'tondo': {
        // 正月飾りを燃やす。集落の人が集まるので、まだ会っていない持ち主に1人会える。会場の大田がきれいだと喜ばれる
        AZ.addRep(s, C.TRUST.event);
        const venue = AZ.parcel(s, 1), clean = venue.grass < 30;
        if (clean) AZ.addRep(s, 2);
        const cand = s.parcels.filter(p => !p.met && AZ.def(p.id).type !== 'heir' && p.status !== 'converted').map(p => p.id);
        const pid = cand.length ? cand[0] : null;
        if (pid !== null) AZ.meetOwner(s, pid);
        note(s, 'event', 'とんどに出た', { tondo: true, clean, pid });
        break;
      }
      case 'taue': AZ.addRep(s, C.TRUST.help); note(s, 'event', '営農組合の田植えを手伝った'); break;
      case 'sansai': v.stamina = Math.min(maxSt(s), v.stamina + 10); note(s, 'event', '峠道で山菜を採った'); break;
    }
    return { ok: true };
  }
  function skipEvent(s, eid) {
    const e = todayEvents(s).find(x => x.id === eid);
    if (!e || s.vs.events[eid]) return { ok: false };
    s.vs.events[eid] = 'skipped';
    if (ST()) ST().remember(s, { kind: 'event', ev: eid, joined: false });
    if (e.skipFine) skipFine(s, e);
    return { ok: true };
  }

  // ───────── 主人公の成長（夜に経験点で能力を上げる） ─────────
  function raiseCost(s, key) { const lv = me(s).lv[key]; return lv >= 4 ? null : VCONF.ABIL[key].cost[lv]; }
  function canRaise(s, key) { const c = raiseCost(s, key); return c !== null && me(s).exp >= c; }
  function raise(s, key) {
    if (!canRaise(s, key)) return { ok: false };
    const m = me(s); m.exp -= raiseCost(s, key); m.lv[key]++;
    if (key === 'body' && s.vs) s.vs.stamina = Math.min(maxSt(s), s.vs.stamina + 10);
    return { ok: true, lv: m.lv[key] };
  }
  // おまかせ：低いほうから順に
  function autoRaise(s) {
    const got = [];
    for (let guard = 0; guard < 10; guard++) {
      const keys = Object.keys(VCONF.ABIL).filter(k => canRaise(s, k)).sort((a, b) => me(s).lv[a] - me(s).lv[b]);
      if (!keys.length) break;
      raise(s, keys[0]); got.push(keys[0]);
    }
    return got;
  }
  function isLastNight(s) { return s.mode === 'visit' && s.visit.day === s.visit.days; }

  const VISIT = { barleyDay, tankOf, fuelAvail, quickTool, VCONF, EVENTS, WX, wxOf, weather, begin, endDay, dayInfo, dayEnd, todayEvents, pendingEvents, canJoin, joinEvent, skipEvent, practice, actions, act, moveTo, walkCost, costView, reqMin, mowCost, canSpend, ownerPresent, clock, isLastNight, stMul,
    gear, me, addExp, maxSt, cutterNow, stage, toolFor, mowGear, toolItems, sharpMul, gradeOf, planYamaba, yamabaToday, mayMow, canRest, restDay, raiseCost, canRaise, raise, autoRaise, canAsk, ask, houseHours, waitUntil, HOUSE_HOURS, contactOf, ownerLine, hasBusiness };
  root.VISIT = VISIT;
  if (typeof module !== 'undefined' && module.exports) module.exports = VISIT;
})(typeof window !== 'undefined' ? window : globalThis);
