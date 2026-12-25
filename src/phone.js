/* 小谷の夏休み — 電話の夜（遠隔の部）の計算 v3（画面に依存しない）
 * 遠隔の計算（半月ごとの22ターン）は core.js のまま。プレイヤーが決める場面だけを
 * 季節ごとの「電話の夜」4回にまとめ、次の電話の夜（または帰省）までのターンを自動で回す。
 * 1回の電話の夜で決められる案件は3件まで（物語と家族は合わせて1件まで）。
 */
(function (root) {
  'use strict';
  const AZ = root.AZ, W = root.WORLD;
  const C = AZ.CONFIG;
  const ST = () => root.STORY;

  const PCONF = {
    BUSY_TURN: 9,   // 電話の夜③（1月）は本業が忙しい
    NIGHTS: [
      { turn: 1, key: 'autumn', name: '電話の夜① 初秋', season: 'autumn', label: '9月' },
      { turn: 5, key: 'lateautumn', name: '電話の夜② 晩秋', season: 'lateautumn', label: '11月', decide: 'newyear' },
      { turn: 9, key: 'winter', name: '電話の夜③ 早春', season: 'winter', label: '1月', decide: 'gw', price: true },
      { turn: 17, key: 'rainy', name: '電話の夜④ 梅雨', season: 'rainy', label: '5月' },
    ],
    MAX_CASES: 3,
    MOW_AT: 48,               // 協力者が刈りに行く草の目安
    SHORT_AT: 55,             // 手が回らなかったと記録する草の目安
    EXTRA_MUL: 1.3,           // 代わりを探したときの作業料
    TRIP: 40000,              // 臨時に帰る往復
    DONATE: 5000,
    DECLINE_REP: -2, COMMUNITY_SKIP_REP: -5, COMMUNITY_REP: { send: 3, donate: 2 },
    GIVEUP_SAT: -15,
    PRIORITY: { open: 0, story: 1, boar: 2, consult: 3, exit: 4, short: 5, complaint: 6, rain: 7, kankoku: 8, survey: 8, price: 9, community: 10 },
    // v3.15：農業委員会。荒れ放題が続く田の持ち主に「意向調査」の手紙（1月の夜から）、それでも荒れたままなら「勧告」（5月の夜。税が約1.8倍）
    SURVEY: { from: 9, ruin: 4 }, KANKOKU: { turn: 17 }, SURVEY_REP: 1,
  };

  function ph(s) {
    if (!s.phone) s.phone = { done: [], log: [], broke: 0, extra: false, snap: snapOf(s), history: [], answered: {} };
    return s.phone;
  }
  function snapOf(s) {
    const st = s.stats, pay = Object.values(st.pay).reduce((a, b) => a + b, 0);
    return { fees: st.fees, pay, mech: st.mech, travel: st.travel, apology: st.apology + st.gatherFine, restore: st.restore, money: s.money, other: (st.opening || 0) + (st.rent || 0) + (st.watch || 0) + (st.other || 0) };
  }
  const nightAt = t => PCONF.NIGHTS.find(n => n.turn === t);
  // いま電話の夜か
  function due(s) { return s.mode === 'remote' && s.phase === 'act' && !!nightAt(s.turn) && !ph(s).done.includes(s.turn); }
  // 前の帰省（見送ったかどうか）
  function skippedVisit(s, t) {
    if (t === 9 && !s.visitsDone.includes('newyear')) return 'newyear';
    if (t === 17 && !s.visitsDone.includes('gw')) return 'gw';
    return null;
  }

  // ───────── 案件を集める ─────────
  function gatherCases(s) {
    const g = ph(s), night = nightAt(s.turn), out = [];
    const add = (c) => out.push(Object.assign({ id: c.type + ':' + (c.pid || c.who || '') + ':' + out.length }, c));
    if (!s.windowOpen) add({ type: 'open', title: '窓口を開いていない', text: `寄り合いに出られず、まだ窓口を開いていない。開くと、地主さんからの相談を受けられる（${C.OPENING_COST.toLocaleString()}円）。`, choices: [ch('open', '窓口を開く', ['相談が受けられる ↑'], -C.OPENING_COST), ch('wait', '次の帰省まで待つ', ['相談を逃す恐れ'])] });
    // 物語：見送った帰省の章（1件まで）
    const sk = skippedVisit(s, s.turn);
    // v3.11：見送った帰省の章に加え、帰省で読み逃した「結末に関わる章」も電話で届く（1回に1章ずつ）
    const storyCases = [];
    if (sk && ST()) { const m = ST().missedFor(s, sk)[0]; if (m) storyCases.push(m); }
    if (ST() && !storyCases.length) { const m = ST().missedFor(s, 'decisive')[0]; if (m) storyCases.push(m); }   // 物語と家族は合わせて1件まで
    for (const m of storyCases) {
      {
        const who = m.who === 'family' ? '家族' : ST().PEOPLE[m.who].name, ls = ST().linesFor(s, m.ch);
        add({ type: 'story', who: m.who, chapter: m.ch.id, title: `${who}から電話：${m.ch.title}`, lines: ls, text: ls.map(l => l[2]).join(''), choices: m.ch.choices ? m.ch.choices.map(c => ch(c.id, c.label, [], c.money || 0)) : [ch('ok', '話を聞いた', [])] });
      }
    }
    // 地主からの相談（記録された相談と、相談済みで未契約の地主）
    // 断られた地主は、料金が変わるまで（または次に会うまで）相談に出さない
    const consults = s.parcels.filter(p => p.consulted && AZ.canPropose(s, p.id).ok && !sameReason(s, p));
    for (const p of consults) {
      const d = AZ.def(p.id), info = AZ.ownerInfo(p.id), why = (g.log.find(l => l.kind === 'consult' && l.pid === p.id) || {}).why;
      const plans = Object.keys(C.PLANS).map(k => ({ id: k, name: C.PLANS[k].name, fee: AZ.feeOf(p.id, k, s.priceMul) }));
      add({ type: 'consult', pid: p.id, title: why === 'referral' ? `紹介：${W.OWNER_NAMES[p.id]}から相談` : `${W.OWNER_NAMES[p.id]}から相談`, text: consultText(s, p, why), plans,
        choices: [ch('accept', '受ける', ['売上 ↑', '手が回らない恐れ']), ch('later', '次の帰省で会ってから', ['相談が冷める恐れ']), ch('decline', '断る', ['地域の信頼が少し下がる'])] });
    }
    // 貸したい・売りたい・整え直したい（相続人・売る貸すを考える地主）
    for (const p of s.parcels) {
      const typ = AZ.def(p.id).type;
      if (!(typ === 'heir' || typ === 'seller') || !p.consulted || p.exit) continue;
      if (g.answered['exit:' + p.id]) continue;
      const lend = AZ.exitEligible(s, p.id, 'lend'), restore = AZ.exitEligible(s, p.id, 'restore');
      if (!lend && !restore) continue;
      const cs = [];
      if (lend) cs.push(ch('lend', `${AZ.borrower(s) === 'young' ? '若手' : '組合'}に貸す間に立つ`, ['地域の信頼 ↑', '持ち主が喜ぶ']));
      if (restore) cs.push(ch('restore', '整え直す', ['地域の信頼 ↑'], -Math.round(C.RESTORE.cost * C.SIZE[AZ.def(p.id).size])));
      cs.push(ch('later', '今は見送る', []));
      add({ type: 'exit', pid: p.id, title: `${W.OWNER_NAMES[p.id]}：${typ === 'heir' ? '相続した田をどうするか' : '貸すか売るか'}`, text: `${AZ.def(p.id).name}のこと。「${typ === 'heir' ? '遠くて、どうしたらええか分からんのです' : '誰か使うてくれる人がおればええんじゃが'}」`, choices: cs });
    }
    // v3.15：農業委員会からの手紙（1回の電話の夜に1件まで）
    if (s.windowOpen && s.turn >= PCONF.SURVEY.from) {
      const ruin = p => p.status === 'none' && !p.exit && AZ.stateOf(p.grass) === 'ruin';
      const kk = s.turn >= PCONF.KANKOKU.turn ? s.parcels.find(p => ruin(p) && p.survey && p.survey < s.turn && !p.kankoku && !g.answered['kankoku:' + p.id]) : null;
      const sv = kk ? null : s.parcels.find(p => ruin(p) && !p.survey && !p.consulted && (p.ruinTurns || 0) >= PCONF.SURVEY.ruin && !g.answered['survey:' + p.id]);
      const p = kk || sv;
      if (p) {
        const d = AZ.def(p.id), own = W.OWNER_NAMES[p.id], direct = p.met || p.known;
        const who = direct ? `${own}から電話。` : `父から電話。「${d.name}の持ち主のところに、農業委員会から手紙が来たらしいで。」そのあと、持ち主から電話があった。`;
        const text = kk
          ? `${who}「農業委員会から『勧告』いうのが来たんよ。${d.name}を放っとるけえ、来年から税金が1.8倍くらいになるんじゃと。いうても年に二千円ほどなんじゃけど、役所から言われるとねえ……」`
          : `${who}「農業委員会から、${d.name}をこれからどうするつもりか、聞く手紙が来たんよ。田んぼの税金は年に千円ちょっとじゃけえ、急がんで放っとったんじゃけど、手紙が来ると気になってね。」`;
        add({ type: kk ? 'kankoku' : 'survey', pid: p.id, title: kk ? `${own}に農業委員会から勧告` : `${own}に農業委員会から手紙`, text,
          choices: [ch('help', '相談に乗る', ['相談が来る', '地域の信頼 ↑', '荒れたまま預かると不満が出る']), ch('wait', '今は様子を見る', [])] });
      }
    }
    // 手が回らなかった区画（前の期間に記録）
    const shorts = uniq(g.log.filter(l => l.kind === 'short').map(l => l.pid)).filter(pid => AZ.parcel(s, pid).status === 'contract');
    if (shorts.length) add({ type: 'short', pids: shorts, title: '協力者の手が足りない', text: `繁忙期で、${shorts.map(pid => AZ.def(pid).name).join('・')}まで手が回らなかったと連絡があった。`, choices: [ch('extra', '代わりを探す', ['草は保てる', '作業料が3割増し']), ch('trip', '臨時に帰って刈る', ['草は保てる', '地域の信頼 ↑'], -PCONF.TRIP), ch('giveup', '今季はあきらめる', ['持ち主の満足 ↓'])] });
    // 苦情
    const comps = uniq(g.log.filter(l => l.kind === 'complaint').map(l => l.pid)).filter(pid => AZ.parcel(s, pid).status === 'contract');
    for (const pid of comps) add({ type: 'complaint', pid, title: `${AZ.def(pid).name}の隣から`, text: `「${AZ.def(pid).name}の草が伸びて、虫が出て困っとるんよ」と、近所の人から電話があった。`, choices: [ch('fix', '謝って追加で刈ってもらう', ['持ち主の満足を取り戻す'], -(C.COMPLAINT_COST)), ch('tell', '持ち主に伝えて任せる', ['持ち主の満足は戻らない'])] });
    // 長雨・台風
    const rains = g.log.filter(l => l.kind === 'weather');
    if (rains.length && s.parcels.some(p => p.status === 'contract' && p.grass >= 35)) add({ type: 'rain', title: rains.some(r => r.w === 'storm') ? '台風のあと' : '長雨のあと', text: '雨続きで、契約した区画の草が一気に伸びたと、協力者から写真が届いた。', choices: [ch('extra', '追加で刈ってもらう', ['草は保てる', '費用 ↑']), ch('wait', '次の作業まで待つ', ['荒れる恐れ'])] });
    // 害獣：イノシシが出た（荒れ放題の区画に住みついた）
    const boars = s.parcels.filter(p => p.boar && !p.fenced && !g.answered['boar:' + p.id + ':' + p.boar]);
    if (boars.length) {
      const b = boars[0], d = AZ.def(b.id), coopOk = s.rel && s.rel.coop >= C.REL.good, deer = b.beast === 'deer', nm = AZ.beastName(b);
      const fence = (coopOk ? C.BOAR.fenceCoop : C.BOAR.fence) * (deer ? C.BOAR.deerFence : 1), mowCost = cheapestCost(s, b.id);
      const choices = [ch('mow', '協力者に急いで刈ってもらう', [`見通しがよくなり、${nm}が去る`, '地域の信頼 ↑'], -mowCost), ch('fence', deer ? '集落の人と高い柵を張る' : '集落の人と柵を張る', [deer ? 'シカは低い柵を跳び越える' : coopOk ? '組合長が段取りしてくれる' : '費用は集落と分ける', 'まわりの被害が止まる'], -fence)];
      if (!b.trap) choices.push(ch('cull', '市役所に駆除を頼む', ['費用はかからない', coopOk ? '集落の見回りがあり、1か月ほど' : '捕まえるまで2か月ほど']));
      choices.push(ch('wait', '様子を見る', ['被害が広がる恐れ']));
      add({ type: 'boar', pid: b.id, key: 'boar:' + b.id + ':' + b.boar, title: `${nm}が出た`, text: `${d.name}が荒れ放題で、${nm}が住みついたらしい。夜のうちに、まわりの田んぼが${deer ? '食い荒らされた' : '掘り返された'}と、近所の人から電話があった。`, choices });
    }
    // 料金の見直し
    if (night && night.price && s.windowOpen && s.parcels.some(p => p.status === 'contract')) add({ type: 'price', title: '料金の見直し', text: '4月に契約の更新がある。料金を変えるなら、今のうちに持ち主へ知らせておく。上げると、更新のときに一人ずつ話し合いになる。満足していない人や、付き合いの浅い人とは折り合わないこともある。', choices: [ch('keep', '据え置く', []), ch('up', '1割上げる', ['更新で売上 ↑', '折り合わない人も', '新しい相談が決まりにくい']), ch('down', '1割下げる', ['持ち主の満足 ↑', '相談が決まりやすい', '売上 ↓'])] });
    // 地域から
    if (night && (night.key === 'autumn' || night.key === 'winter')) add({ type: 'community', title: night.key === 'autumn' ? '秋祭りの寄付' : '春の共同作業', text: night.key === 'autumn' ? '宮司さんから、秋祭りの準備に人手か寄付をお願いできないかと連絡があった。' : '組合長から、春の水路の共同作業に人を出せないかと相談があった。',
      choices: [ch('send', '協力者に出てもらう', ['地域の信頼 ↑'], -6000), ch('donate', '寄付する', ['地域の信頼 ↑'], -PCONF.DONATE), ch('skip', '今回は見送る', ['地域の信頼 ↓'])] });
    out.sort((a, b) => PCONF.PRIORITY[a.type] - PCONF.PRIORITY[b.type]);
    return out;
  }
  // 前に断られた理由が、まだそのままなら相談に出さない（料金を下げた、信頼が上がった、時期が来た、などで変わる）
  function sameReason(s, p) {
    if (!p.reject) return false;
    const j = AZ.judge(s, p.id, AZ.ownerInfo(p.id).pref, s.priceMul);
    return !j.ok && j.all.includes(p.reject.reason);
  }
  // v3.1：こちらから電話して持ちかけられる持ち主（会ったことがあり、今夜の案件に出ていない人）
  function callTargets(s) {
    const cur = ph(s).cur; if (!cur) return [];
    const inCases = new Set(cur.cases.filter(c => c.pid).map(c => c.pid));
    return s.parcels.filter(p => (p.met || p.consulted) && !inCases.has(p.id) && AZ.canPropose(s, p.id).ok).map(p => p.id);
  }
  function callLeft(s) { const cur = ph(s).cur; if (!cur) return 0; const nc = cur.cases.filter(c => c.type !== 'survey' && c.type !== 'kankoku').length, cap = cur.busy ? 1 : PCONF.MAX_CASES - nc; return Math.max(0, Math.min(cap, PCONF.MAX_CASES - nc) - (cur.calls || []).length); }
  function call(s, pid, plan) {
    const cur = ph(s).cur; if (!cur || callLeft(s) <= 0) return { ok: false, reason: 'full' };
    if (!callTargets(s).includes(pid)) return { ok: false, reason: 'target' };
    const r = AZ.propose(s, pid, plan); if (r.ok === false) return r;
    (cur.calls = cur.calls || []).push({ pid, plan, accepted: r.accepted, reason: r.reason });
    return Object.assign({ ok: true }, r);
  }
  function ch(id, label, hints, money) { return { id, label, hints: hints || [], money: money || 0 }; }
  function uniq(a) { return Array.from(new Set(a)); }
  function consultText(s, p, why) {
    const info = AZ.ownerInfo(p.id), d = AZ.def(p.id);
    const lead = { referral: '満足しとる地主さんからの紹介で、', letter: '農業委員会から手紙が届いたそうで、', father: '父から聞いた話で、' }[why] || '';
    const need = { neighbor: '「自分で刈るのが、もうしんどうなってきてのう」', remote: '「遠くに住んどって、なかなか帰れんのよ」', heir: '「相続したばかりで、どうしたらええか分からんのです」', seller: '「売るか貸すか考えとる間だけでも、草を頼めんかね」', free: '「たまに刈ってもらえりゃ十分なんじゃが」' }[info.type];
    p.wishKnown = true;   // 相談の電話では、望みを話してくれる
    return `${lead}${d.name}のこと。${need}${ST() ? '「' + ST().WISH_LINES[info.pref] + '」' : ''}`;
  }

  // ───────── 電話の夜を開く ─────────
  function open(s) {
    if (!due(s)) return null;
    const g = ph(s), night = nightAt(s.turn);
    if (ST()) ST().syncRel(s);
    // 赤字のまま電話の夜を越える回数
    const warnBroke = s.money < 0;
    const all = gatherCases(s);
    let storyUsed = false; const shown = [], overflow = [];
    let consultN = 0;
    for (const c of all) {
      if (c.type === 'story') { if (storyUsed) continue; storyUsed = true; }
      if (c.type === 'consult' && ++consultN > 2) { overflow.push(c); continue; }   // 相談は1回2件まで（ほかの案件も見えるように）
      if (c.type === 'survey' || c.type === 'kankoku') { shown.push(c); continue; }   // v3.15：農業委員会の手紙は短いので、3件の枠の外（1回に1件まで）
      if (shown.length < PCONF.MAX_CASES) shown.push(c); else overflow.push(c);
    }
    const sk = skippedVisit(s, s.turn);
    // v3.1：1月の電話の夜は本業が忙しい夜。こちらから電話できるのは1件まで
    g.cur = { turn: s.turn, night, cases: shown, overflow, answers: {}, warnBroke, skipped: sk, ledger: ledger(s), photo: photoOf(s), busy: s.turn === PCONF.BUSY_TURN, review: reviewOf(s), rep0: s.rep };
    return g.cur;
  }
  // v3.12：前の電話の夜に自分で決めたことの「その後」（1件1行）
  const SNAME = { neat: '整っている', grow: '草が伸びてきた', rough: '荒れ始めている', ruin: '荒れ放題' };
  // 契約している区画の、年の管理料の合計
  function feeSum(s) { return s.parcels.filter(p => p.status === 'contract').reduce((a, p) => a + (p.fee || 0), 0); }
  const yen = n => (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('ja-JP') + '円';
  const dyen = n => (n >= 0 ? '+' : '−') + Math.abs(Math.round(n)).toLocaleString('ja-JP') + '円';
  // v3.13：お金の動きを添え、動きの大きい行から並べる（{ t: 文, m: 年の管理料の増減 }）
  function reviewOf(s) {
    const g = ph(s); if (!g.checks || !g.checks.length) return [];
    const P = id => AZ.parcel(s, id), nm = id => AZ.def(id).name, st = id => SNAME[AZ.stateOf(P(id).grass)], own = id => W.OWNER_NAMES[id];
    const nC = s.parcels.filter(p => p.status === 'contract').length, fNow = feeSum(s);
    const out = [];
    for (const c of g.checks) {
      let t = '', m = 0;
      switch (c.type) {
        case 'consult': case 'call': {
          const p = P(c.pid), on = p.status === 'contract';
          if (c.type === 'call' || c.choice === 'accept') {
            if (on) { m = p.fee || 0; t = `${own(c.pid)}との契約は続いている（年の管理料 ${yen(m)}）。${nm(c.pid)}は${st(c.pid)}`; }
            else t = `${own(c.pid)}との契約は切れていた。${nm(c.pid)}は${st(c.pid)}`;
          } else if (c.choice === 'later') {
            if (on) { m = p.fee || 0; t = `${own(c.pid)}とは、会って話して契約できた（年の管理料 ${yen(m)}）`; }
            else t = `${own(c.pid)}には、まだ返事を待ってもらっている。${nm(c.pid)}は${st(c.pid)}`;
          } else t = `${own(c.pid)}の相談を断った。${nm(c.pid)}は${st(c.pid)}`;
          break;
        }
        case 'price': {
          // v3.14：4月の更新の話し合いの結果
          const how = c.choice === 'up' ? '1割上げた' : c.choice === 'down' ? '1割下げた' : '据え置いた';
          const R = s.renewal;
          if (c.choice === 'keep' || !R) { t = `料金を${how}。${nC === c.contracts ? `契約は${nC}件のまま` : `契約が${c.contracts}件から${nC}件に`}`; break; }
          const n = k => R.list.filter(x => x.outcome === k).length, left = R.list.filter(x => x.outcome === 'leave').map(x => own(x.pid));
          const parts = c.choice === 'down' ? [`${n('down')}件を下げた料金で更新`] : [n('ok') && `${n('ok')}件は新しい料金`, n('half') && `${n('half')}件は上げ幅を半分にして折り合い`, n('keep') && `${n('keep')}件は今の料金のまま`, n('leave') && `${left.join('・')}とは折り合わず解約`].filter(Boolean);
          m = R.delta;
          t = `4月の更新（料金を${how}）：${parts.length ? parts.join('、') : '前からの契約はなかった'}。年の管理料 ${dyen(m)}`;
          break;
        }
        case 'survey': case 'kankoku': {
          const p = P(c.pid), what = c.type === 'kankoku' ? '勧告' : '手紙';
          if (p.status === 'contract') { m = p.fee || 0; t = `農業委員会の${what}をきっかけに、${own(c.pid)}と契約した（年の管理料 ${yen(m)}）`; }
          else if (c.choice === 'help') t = `農業委員会の${what}のあと、${own(c.pid)}の相談に乗った。${nm(c.pid)}は${st(c.pid)}`;
          else t = `${nm(c.pid)}は、農業委員会の${what}のあとも${st(c.pid)}`;
          break;
        }
        case 'boar': { const p = P(c.pid); t = `${nm(c.pid)}の${p.beast === 'deer' ? 'シカ' : 'イノシシ'}は、${p.boar ? (p.trap ? 'まだいる（わなを仕掛けている）' : 'まだいる') : 'いなくなった'}`; break; }
        case 'complaint': {
          const ok = ['neat', 'grow'].includes(AZ.stateOf(P(c.pid).grass));
          t = c.choice === 'fix' ? `${nm(c.pid)}の苦情は、${ok ? '追加で刈っておさまった' : '追加で刈ったが、また草が伸びている'}` : `${nm(c.pid)}の苦情は、持ち主に伝えて任せた。いまは${st(c.pid)}`;
          break;
        }
        case 'short': {
          const what = { extra: '代わりの人が刈った', trip: '臨時に帰って刈った', giveup: '今季はあきらめた' }[c.choice] || '';
          t = (c.pids || []).map(id => `${nm(id)}は${st(id)}`).join('、') + (what ? `（${what}）` : '');
          break;
        }
        case 'rain': { const cs = s.parcels.filter(p => p.status === 'contract'), ok = cs.filter(p => AZ.stateOf(p.grass) === 'neat').length; t = `長雨のあと${c.choice === 'extra' ? '追加で刈った' : '様子を見た'}。契約した区画は${cs.length}件中${ok}件が整っている`; break; }
        case 'community': t = `${c.title}：${c.choice === 'skip' ? '見送った' : c.choice === 'donate' ? '寄付した' : '協力者に出てもらった'}。${s.rep === c.rep ? `地域の信頼は${s.rep}のまま` : `地域の信頼が${c.rep}から${s.rep}に`}`; break;
        case 'exit': { const p = P(c.pid); t = `${nm(c.pid)}：${p.exit ? '手続きが進んでいる' : p.status === 'converted' ? '貸し出した' : '手続きはまだ始まっていない'}`; break; }
        case 'open': { if (c.choice !== 'open') break; const n = s.parcels.filter(p => p.consulted).length; if (n) t = `窓口を開いた。相談が${n}件来た`; break; }
        default: break;
      }
      if (t) out.push({ t, m });
    }
    return out.map((x, i) => [x, i]).sort((a, b) => Math.abs(b[0].m) - Math.abs(a[0].m) || a[1] - b[1]).slice(0, 4).map(x => x[0].t);
  }
  // 協力者が送ってくる写真（いちばん気になる契約区画）
  function photoOf(s) {
    const cs = s.parcels.filter(p => p.status === 'contract').sort((a, b) => b.grass - a.grass);
    const p = cs[0] || s.parcels.slice().sort((a, b) => b.grass - a.grass)[0];
    return { pid: p.id, grass: p.grass, state: AZ.stateOf(p.grass) };
  }
  // 案件に答える（opts.plan：相談を受けるときの料金の種類）
  function answer(s, caseId, choiceId, opts) {
    const g = ph(s), cur = g.cur; if (!cur) return { ok: false };
    const c = cur.cases.find(x => x.id === caseId); if (!c) return { ok: false, reason: 'case' };
    if (cur.answers[caseId]) return { ok: false, reason: 'already' };
    const choice = c.choices.find(x => x.id === choiceId); if (!choice) return { ok: false, reason: 'choice' };
    if (choice.money < 0 && s.money + choice.money < 0 && c.type !== 'story') return { ok: false, reason: 'money' };
    const r = apply(s, c, choiceId, opts || {});
    cur.answers[caseId] = { choice: choiceId, note: r.note };
    return Object.assign({ ok: true }, r);
  }
  function apply(s, c, id, opts) {
    const g = ph(s), C2 = C;
    switch (c.type) {
      case 'open': if (id === 'open') { s.windowOpen = true; s.money -= C2.OPENING_COST; s.stats.opening += C2.OPENING_COST; return { note: '電話で窓口を開いた' }; } return { note: '窓口は次の帰省で開くことにした' };
      case 'story': { const r = ST().readByPhone(s, c.who, c.chapter, id); return { note: r.note }; }
      case 'consult': {
        const p = AZ.parcel(s, c.pid);
        if (id === 'accept') {
          const plan = opts.plan || AZ.ownerInfo(c.pid).pref;
          const r = AZ.propose(s, c.pid, plan);
          if (r.ok === false) return { note: `${W.OWNER_NAMES[c.pid]}には、今夜は持ちかけられない`, accepted: false };
          return { note: r.accepted ? `${W.OWNER_NAMES[c.pid]}と「${C2.PLANS[plan].name}」で契約した（年${r.fee.toLocaleString()}円）` : `${W.OWNER_NAMES[c.pid]}「${ST() ? ST().rejectLines(r)[0] : ''}」`, accepted: !!r.accepted };
        }
        if (id === 'decline') { AZ.addRep(s, PCONF.DECLINE_REP); p.noProposeUntil = s.turn + 8; p.consulted = false; return { note: `${W.OWNER_NAMES[c.pid]}の相談を断った` }; }
        p.noProposeUntil = s.turn + 0.5; return { note: `${W.OWNER_NAMES[c.pid]}には、次の帰省で会うことにした` };
      }
      case 'exit': {
        g.answered['exit:' + c.pid] = true;
        if (id === 'lend' || id === 'restore') { const r = AZ.startExit(s, c.pid, id); return { note: r.ok ? `${AZ.def(c.pid).name}の${id === 'lend' ? '貸し出し' : '整え直し'}の手続きを始めた` : '手続きは始められなかった' }; }
        return { note: '今は見送った' };
      }
      case 'boar': {
        g.answered[c.key] = true;
        const p = AZ.parcel(s, c.pid);
        if (id === 'mow') { const cost = cheapestCost(s, c.pid); s.money -= cost; s.stats.pay.coop += cost; p.grass = C2.MOW_TO; p.mowedThisTurn = true; p.ruinTurns = 0; AZ.addRep(s, 2); return { note: `${AZ.def(c.pid).name}を刈ってもらった。見通しがよくなった` }; }
        if (id === 'cull') { AZ.requestCull(s); return { note: '市役所に駆除を頼んだ。駆除班が箱わなを仕掛けてくれる' }; }
        if (id === 'fence') { const f = (s.rel && s.rel.coop >= C2.REL.good ? C2.BOAR.fenceCoop : C2.BOAR.fence) * (p.beast === 'deer' ? C2.BOAR.deerFence : 1); s.money -= f; s.stats.mech += f; p.fenced = true; AZ.addRep(s, 1); return { note: '集落の人と、田んぼのまわりに柵を張った' }; }
        // 様子を見る：同じ地区のほかの区画にも被害
        s.parcels.filter(q => q.status === 'contract' && AZ.def(q.id).area === AZ.def(c.pid).area).forEach(q => { q.sat = Math.max(0, q.sat - 5); });
        return { note: '様子を見ることにした。被害は続いている' };
      }
      case 'short': {
        if (id === 'extra') { g.extra = true; return { note: '代わりの人を探してもらうことにした' }; }
        if (id === 'trip') { s.money -= PCONF.TRIP; s.stats.travel += PCONF.TRIP; c.pids.forEach(pid => { AZ.parcel(s, pid).grass = C2.MOW_TO; AZ.see(s, pid); }); AZ.addRep(s, 2); return { note: '週末に臨時で帰って、自分で刈った' }; }
        c.pids.forEach(pid => { const p = AZ.parcel(s, pid); p.sat = Math.max(0, p.sat + PCONF.GIVEUP_SAT); }); return { note: '今季はあきらめた' };
      }
      case 'complaint': {
        const p = AZ.parcel(s, c.pid);
        if (id === 'fix') { const cost = cheapestCost(s, c.pid); s.money -= C2.COMPLAINT_COST + cost; s.stats.apology += C2.COMPLAINT_COST + cost; p.grass = C2.MOW_TO; AZ.see(s, c.pid); p.sat = Math.min(100, p.sat + 10); return { note: '謝って、すぐに刈ってもらった' }; }
        return { note: '持ち主に伝えた' };
      }
      case 'rain': {
        if (id === 'extra') { let paid = 0; s.parcels.filter(p => p.status === 'contract' && p.grass >= 35).sort((a, b) => b.grass - a.grass).slice(0, 2).forEach(p => { const cost = cheapestCost(s, p.id); s.money -= cost; paid += cost; s.stats.pay.coop += cost; p.grass = C2.MOW_TO; AZ.see(s, p.id); }); return { note: `追加で刈ってもらった（${paid.toLocaleString()}円）` }; }
        return { note: '次の作業まで待つことにした' };
      }
      case 'price': { const m = { keep: 1, up: 1.1, down: 0.9 }[id]; s.priceMul = Math.round(s.priceMul * m * 100) / 100; s.priceMul = Math.max(0.8, Math.min(1.3, s.priceMul)); if (id !== 'keep') s.priceRenew = true; /* v3.14：4月の更新で話し合う */ return { note: id === 'keep' ? '料金は据え置いた' : `料金を1割${id === 'up' ? '上げた' : '下げた'}` }; }
      case 'survey': case 'kankoku': {   // v3.15：農業委員会の手紙。どちらを選んでも、手紙が届いたことは残る
        const p = AZ.parcel(s, c.pid); g.answered[c.type + ':' + c.pid] = true;
        if (c.type === 'survey') p.survey = s.turn; else p.kankoku = s.turn;
        if (id === 'help') { p.known = true; AZ.consultArrive(s, p, c.type); AZ.addRep(s, PCONF.SURVEY_REP); return { note: `${AZ.def(c.pid).name}の持ち主の相談に乗ることにした` }; }
        return { note: `${AZ.def(c.pid).name}は、様子を見ることにした` };
      }
      case 'community': {
        if (id === 'send') { s.money -= 6000; s.stats.pay.coop += 6000; AZ.addRep(s, PCONF.COMMUNITY_REP.send); return { note: '協力者に出てもらった' }; }
        if (id === 'donate') { s.money -= PCONF.DONATE; s.stats.other = (s.stats.other || 0) + PCONF.DONATE; AZ.addRep(s, PCONF.COMMUNITY_REP.donate); return { note: '寄付をした' }; }
        AZ.addRep(s, PCONF.COMMUNITY_SKIP_REP); return { note: '今回は見送った' };
      }
    }
    return { note: '' };
  }
  function cheapestCost(s, pid) {
    const d = AZ.def(pid);
    const ok = Object.keys(C.CONTRACTORS).filter(cid => !(C.CONTRACTORS[cid].machine && !d.machine));
    return Math.min(...ok.map(cid => AZ.jobCost(s, pid, cid, 'mow', AZ.parcel(s, pid).grass)));
  }
  // 帳簿（前の電話の夜からの分）
  function ledger(s) {
    const g = ph(s), a = g.snap, b = snapOf(s);
    const unearned = s.parcels.filter(p => p.status === 'contract' && p.fee).reduce((x, p) => x + Math.round(p.fee * Math.max(0, C.TURNS - s.turn) / C.TURNS / 100) * 100, 0);
    const fees = b.fees - a.fees, pay = b.pay - a.pay;
    return { fees, unearned, pay, margin: fees - pay, tools: (b.mech - a.mech) + (b.travel - a.travel) + (b.other - a.other) + (b.apology - a.apology) + (b.restore - a.restore), money: s.money, profit: s.money - C.START_MONEY, contracts: s.parcels.filter(p => p.status === 'contract').length };
  }
  // 帰省に行くか決める（電話の夜②で年末年始、③でGW）
  function decide(s, go) {
    const cur = ph(s).cur; if (!cur || !cur.night.decide) return { ok: false };
    const r = AZ.decideVisit(s, cur.night.decide, go);
    cur.decided = go;
    return r;
  }
  // 次の帰省の予告
  function preview(s) {
    const cur = ph(s).cur, n = cur.night;
    const next = n.key === 'autumn' ? null : n.key === 'lateautumn' ? 'newyear' : n.key === 'winter' ? 'gw' : 'summer2';
    const go = next === 'summer2' || (next && s.plannedVisits[next]);
    const contracts = s.parcels.filter(p => p.status === 'contract').length;
    if (!next) return '次の電話の夜は11月。窓口の最初の秋が過ぎていく。';
    if (!go) return `${AZ.visitDef(next).name}は帰らない。谷の様子は、次の電話の夜に写真で見る。`;
    if (next === 'summer2') return `次は2年目の夏。1年の答え合わせ。契約した${contracts}件の区画を、自分の目で見に行く。`;
    return `次は${AZ.visitDef(next).name}。契約した${contracts}件の区画が、どうなっているか見に行ける。`;
  }

  // ───────── 電話の夜を終えて、次の場面までターンを回す ─────────
  function finish(s) {
    const g = ph(s), cur = g.cur; if (!cur) return { ok: false };
    // 答えなかった案件は標準の扱い（相談は次まで待ってもらう、ほかは何もしない）
    for (const c of cur.cases) if (!cur.answers[c.id]) {
      const def = { survey: 'wait', kankoku: 'wait', boar: 'wait', open: 'wait', story: c.choices[c.choices.length - 1].id, consult: 'later', exit: 'later', short: 'giveup', complaint: 'tell', rain: 'wait', price: 'keep', community: 'skip' }[c.type];
      cur.answers[c.id] = { choice: def, note: apply(s, c, def, {}).note, auto: true };
    }
    if (cur.skipped && ST()) ST().skipMissed(s, cur.skipped);
    if (cur.night.decide && cur.decided === undefined) decide(s, false);
    // 赤字のまま電話の夜を越える
    if (s.money < 0) g.broke++; else g.broke = 0;
    g.history.push({ turn: cur.turn, key: cur.night.key, answers: cur.answers, ledger: cur.ledger, broke: g.broke, review: cur.review || [] });
    // v3.12：自分で決めた案件を覚えておき、次の電話の夜の冒頭で「その後」を1件1行で返す（判断の手応え）
    const nContract = () => s.parcels.filter(p => p.status === 'contract').length;
    const fees = feeSum(s);
    g.checks = cur.cases.filter(c => cur.answers[c.id] && !cur.answers[c.id].auto && c.type !== 'story').map(c => ({ type: c.type, pid: c.pid, pids: c.pids, title: c.title, choice: cur.answers[c.id].choice, fees, turn: cur.turn, rep: cur.rep0 !== undefined ? cur.rep0 : s.rep, contracts: nContract() }))
      .concat((cur.calls || []).filter(x => x.accepted).map(x => ({ type: 'call', pid: x.pid, plan: x.plan, fees, rep: s.rep, contracts: nContract() })));
    g.done.push(cur.turn);
    g.cur = null;
    if (g.broke >= C.BROKE_NIGHTS) { endFail(s); return { ok: true, end: 'fail' }; }
    g.log = []; g.snap = snapOf(s);
    return runBlock(s);
  }
  function endFail(s) { s.mode = 'end'; s.over = true; s.phase = 'end'; s.result = AZ.result(s); s.result.ending = 'fail'; s.ending = 'fail'; }
  // 半月ごとの計算を、次の電話の夜（または帰省・終わり）まで回す
  function runBlock(s) {
    const g = ph(s); let n = 0;
    for (let guard = 0; guard < 30; guard++) {
      if (s.mode !== 'remote') break;
      if (n > 0 && nightAt(s.turn) && !g.done.includes(s.turn)) break;
      if (ST()) ST().syncRel(s);
      arrange(s);
      const w = s.weather[s.turn];
      if (w === 'rain' || w === 'storm') g.log.push({ kind: 'weather', w, t: s.turn });
      AZ.advance(s);
      AZ.deliver(s, AZ.autoChoices(s, false));
      for (const cd of collectCards(s)) g.log.push(cd);
      n++;
    }
    g.extra = false;
    return { ok: true, turns: n, mode: s.mode, pendingVisit: s.pendingVisit };
  }
  // ターンの中で起きたこと（core のカード）を記録する
  function collectCards(s) {
    const out = [];
    for (const c of s.cards || []) {
      if (c.kind === 'consult') out.push({ kind: 'consult', pid: c.pid, why: c.why, t: c.t });
      if (c.kind === 'complaint') out.push({ kind: 'complaint', pid: c.pid, t: c.t });
      if (c.kind === 'cancel') out.push({ kind: 'cancel', pid: c.pid, t: c.t });
      if (c.kind === 'letter') out.push({ kind: 'letter', pid: c.pid, t: c.t });
    }
    s.cards = [];
    return out;
  }
  // 標準の段取り：草が伸びた契約区画を、頼んだ協力者（なければ安い順）に回す
  function arrange(s) {
    const g = ph(s), orders = s.orders || {};
    const m = AZ.monthOf(s.turn), grow = C.GROWTH[m];
    const targets = s.parcels.filter(p => p.status === 'contract' && !p.exit && !s.jobs.some(j => j.pid === p.id))
      .filter(p => p.grass + grow * C.USE_MUL[AZ.def(p.id).use] >= PCONF.MOW_AT).sort((a, b) => b.grass - a.grass);
    for (const p of targets) {
      if (AZ.stateOf(p.grass) === 'ruin') { g.log.push({ kind: 'short', pid: p.id, t: s.turn }); if (!g.extra) continue; }
      const pref = orders[p.id];
      const opts = Object.keys(C.CONTRACTORS).map(cid => ({ cid, r: AZ.canAssign(s, p.id, cid) })).filter(o => o.r.ok && !o.r.overbook).sort((a, b) => (b.cid === pref) - (a.cid === pref) || a.r.cost - b.r.cost);
      if (opts.length) { AZ.assign(s, p.id, opts[0].cid); continue; }
      if (g.extra) {   // 代わりを探す：割高で刈ってもらう
        const cost = Math.round(cheapestCost(s, p.id) * PCONF.EXTRA_MUL / 100) * 100;
        s.money -= cost; s.stats.pay.coop += cost; p.grass = C.MOW_TO; p.mowedThisTurn = true; AZ.see(s, p.id); s.stats.mows++;
        continue;
      }
      if (p.grass >= PCONF.SHORT_AT || p.grass + grow >= PCONF.SHORT_AT + 10) g.log.push({ kind: 'short', pid: p.id, t: s.turn });
    }
  }

  const PHONE = { reviewOf, callTargets, callLeft, call, PCONF, NIGHTS: PCONF.NIGHTS, ph, due, open, answer, finish, decide, preview, ledger, runBlock, gatherCases, nightAt };
  root.PHONE = PHONE;
  if (typeof module !== 'undefined' && module.exports) module.exports = PHONE;
})(typeof window !== 'undefined' ? window : globalThis);
