/* 小谷の夏休み — お好み焼きを自分で焼く（v3.7.1：操作を絞った版）
 * 広島風の重ね焼きを、本物の手順のまま7工程で焼く：生地 → キャベツと具 → 返す → 押さえて待つ → そば → 卵と重ねて返す → ソースと青のり。
 * 操作はタップ・長押し・トントン（2回）の3つだけ。広げる工程は「長押しで広がり、点線で離す」にそろえ、焼き具合は目盛り（見習い・一人前）で見る。
 * 工程ごとに手順の札（見習いはお手本の指つき）を出し、タップするまで始めない。焼くたびに腕前（見習い → 一人前 → 看板の腕）が上がり、補助が減る。
 * 出来は草刈りと同じ4段階（見事・よい・ふつう・いまひとつ）で本編に返す。失敗しても食べられる。 */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const O = () => root.OKONOMI, P = () => root.OKONOMI._p;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // ghost：お手本の指の動き（hold＝長押し、tap、double＝トントン）
  const STEPS = [
    { key: 'crepe', cap: '生地をのばす', how: '長押しすると、お玉の生地が丸く広がる。点線の円に届いたら指を離す', ops: ['長押し', '点線で離す'], ghost: 'hold' },
    { key: 'cab', cap: 'キャベツと具を盛る', how: '長押しでキャベツを山盛りに。点線の高さで指を離す。続けてタップで、もやしと天かす、豚バラ3枚を「川」の字に並べる', ops: ['長押し', '点線で離す', 'タップ'], ghost: 'hold' },
    { key: 'flip1', cap: 'ひっくり返す', how: '生地のふちが焼けていく。上の目盛りが緑の範囲に入ったら、へら2本で一気に返す', ops: ['緑でトントン'], ghost: 'double' },
    { key: 'press', cap: '形を整えて、待つ', how: 'へらで軽く1回だけ押さえる。あとは触らずに、キャベツのかさが半分になるまで待つ', ops: ['タップ1回', '待つ'], ghost: 'tap' },
    { key: 'soba', cap: 'そばを焼く', how: 'そばが焼けていく。上の目盛りが緑の範囲に入ったらタップで、本体をそばの上にのせる', ops: ['緑でタップ'], ghost: 'tap' },
    { key: 'egg', cap: '卵と重ねて返す', how: 'タップで卵を割り、長押しで丸く広げて点線で離す。目盛りが緑に入ったら、トントンで重ねて返す', ops: ['タップ', '長押し', '点線で離す', '緑でトントン'], ghost: 'tap' },
    { key: 'sauce', cap: 'ソースを塗って仕上げる', how: '長押しすると、はけでソースが真ん中から塗り広がる。ふちの点線で指を離す。最後にタップで青のりをふる', ops: ['長押し', '点線で離す', 'タップ'], ghost: 'hold' },
  ];
  // おばちゃんのひと言（いちばん惜しかった工程へ）
  const ADVICE = {
    crepe: 'おばちゃん「生地は点線のとこまで。薄う丸う、が大事なんよ」',
    cab: 'おばちゃん「キャベツは思い切って山にしんさい。豚は『川』の字よ。重ねんように」',
    flip1: 'おばちゃん「ふちがきつね色になったら返すんよ。目盛りの緑を見んさい」',
    press: 'おばちゃん「押さえんのよ。軽う一回で形を整えて、あとはじっと待つ」',
    soba: 'おばちゃん「そばはパリッとするまで待ちんさい。早いと柔いし、遅いと焦げる」',
    egg: 'おばちゃん「卵は丸う広げて、白身のふちが固まったら重ねるんよ」',
    sauce: 'おばちゃん「ソースはふちまで。はみ出したら鉄板で焦げるけえね」',
  };
  // ───── 腕前（保存する。本編でもタイトルの「おまけ」でも同じ） ─────
  const SKEY = 'azemori-yaki';
  const RANKS = [{ name: '見習い', tol: 1, next: 30 }, { name: '一人前', tol: 0.8, next: 80 }, { name: '看板の腕', tol: 0.65, next: null }];
  const rankOf = xp => xp >= 80 ? 2 : xp >= 30 ? 1 : 0;
  function loadSkill() { const d = { n: 0, xp: 0, best: 0, assist: null }; try { return Object.assign(d, JSON.parse(localStorage.getItem(SKEY) || '{}')); } catch (e) { return d; } }
  function saveSkill(s) { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) { } }
  // ───── 判定（Node でも試せる、純粋な計算） ─────
  const starsOf = sc => sc >= 0.9 ? 3 : sc >= 0.7 ? 2 : sc >= 0.45 ? 1 : 0;
  const judgeOf = sc => sc >= 0.9 ? ['ちょうど！', 'perfect'] : sc >= 0.7 ? ['よし', 'good'] : sc >= 0.45 ? ['まあまあ', 'ok'] : ['あと少し', 'bad'];
  const tighten = (s, tol) => clamp(1 - (1 - s) / tol, 0, 1);
  // 時機：ちょうどの時刻 ideal から ±0.7秒（見習い。一人前 ±0.56、看板 ±0.46）なら満点、3秒ずれると0
  const winOf = tol => 0.35 * tol;   // v3.10：ちょうどの幅を半分に（見習い±0.35秒・一人前±0.28・看板±0.23）
  function timing(t, ideal, tol) { const d = Math.abs(t - ideal), p = winOf(tol), g = 1.2 * tol; /* 1.2秒ずれたら0点 */ return d <= p ? 1 : clamp(1 - (d - p) / (g - p), 0, 1); }
  // 広げる：点線（r=1）で離すのがちょうど。±7%（見習い）なら満点、±40%で0
  function spreadScore(r, tol) { const d = Math.abs(r - 1), p = 0.04 * tol, g = 0.2 * tol; /* 点線の±4%で満点 */ return d <= p ? 1 : clamp(1 - (d - p) / (g - p), 0, 1); }
  // キャベツの量（0.95 がちょうど）と、豚3枚の並び（間が12ドット以上あいて、山の上にある）
  function cabScore(amt, porkXs, lo, hi, tol) {
    const a = clamp(1 - Math.abs(amt - 0.95) / 0.4, 0, 1);
    const xs = porkXs.slice().sort((p, q) => p - q); let pk = xs.length ? xs.filter(x => x >= lo && x <= hi).length / 3 : 0;
    for (let i = 1; i < xs.length; i++) pk *= 0.55 + 0.45 * clamp((xs[i] - xs[i - 1] - 4) / 8, 0, 1);
    return tighten(0.6 * a + 0.4 * pk, tol);
  }
  const pressScore = n => n === 1 ? 1 : n === 0 ? 0.75 : n === 2 ? 0.55 : 0.3;
  const eggScore = (r, t, ideal, tol) => 0.4 * spreadScore(r, tol) + 0.6 * timing(t, ideal, tol);
  const gradeOf = avg => avg >= 0.85 ? 'great' : avg >= 0.7 ? 'good' : avg >= 0.5 ? 'ok' : 'poor';

  let st = null, raf = 0, ac = null;
  function snd(kind) {
    if (!st || !st.sound) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    if (ac.state === 'suspended') ac.resume();
    const now = ac.currentTime, g = ac.createGain(); g.connect(ac.destination);
    const noise = (dur, freq, vol) => { const n = Math.floor(ac.sampleRate * dur), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.2 ? 1 : 0.3); const src = ac.createBufferSource(), f = ac.createBiquadFilter(); src.buffer = b; f.type = 'highpass'; f.frequency.value = freq; src.connect(f); f.connect(g); g.gain.setValueAtTime(vol * st.sound, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur); src.start(now); };
    if (kind === 'sizzle') return noise(0.6, 3000, 0.06);
    if (kind === 'jyu') return noise(1.1, 1800, 0.16);          // 返したとき・押さえたときの「ジュッ」
    if (kind === 'hera') return noise(0.08, 5000, 0.12);        // へらが鉄板に当たる音
    const tone = (f, t0, d) => { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(now + t0); o.stop(now + t0 + d); };
    g.gain.setValueAtTime(0.07 * st.sound, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    if (kind === 'perfect') { tone(880, 0, 0.09); tone(1320, 0.09, 0.16); }
    else tone(kind === 'good' ? 880 : kind === 'bad' ? 180 : 520, 0, 0.18);
  }

  // ───── 形 ─────

  // ───── 形 ─────
  const G = () => { const o = O(); return { CX: o.CX, CY: o.CY, RX: o.RX, RY: o.RY }; };
  const CREPE = () => { const g = G(); return [g.CX, g.CY, g.RX - 8, g.RY - 5]; };
  const PILE = () => { const g = G(); return [g.CX, g.CY - 2, g.RX - 14, g.RY - 9]; };
  const EGG = () => { const g = G(); return [g.CX - 22, g.CY + 6, 44, 16]; };
  const TOP = () => { const g = G(); return [g.CX, g.CY - 4, g.RX - 2, g.RY - 1]; };
  function inE(x, y, cx, cy, rx, ry) { const a = (x - cx) / rx, b = (y - cy) / ry; return a * a + b * b <= 1; }
  // 広がる速さ（点線まで約1.6秒）と、長押しの最大
  const SPREAD = 0.62, RMAX = 1.35;

  // ───── 開く ─────
  function open(opt) {
    const sk = loadSkill(), rank = rankOf(sk.xp);
    st = {
      menu: opt.menu || 'soba', sound: opt.sound || 0, done: opt.onDone, i: 0, scores: [], sk, rank, tol: RANKS[rank].tol,
      q: { crepe: 1, cabAmt: 0.8, flip: 1, soba: 'good', sauce: 1 }, t: 0, phase: 'card', clock: 0, crepeR: 1,
    };
    const W = O().W, H = O().H, cv = $('ykCanvas');
    cv.width = W; cv.height = H; cv.style.touchAction = 'none';   // v3.9：大きさは CSS（左右と下の台を少し切って、画面の幅いっぱいに）
    st.ctx = cv.getContext('2d');
    const fc = $('ykFinger'); if (fc) { fc.width = 26; fc.height = 30; st.fctx = fc.getContext('2d'); }
    bindGestures(cv, $('ykPad'));
    $('ovYaki').classList.add('on');
    if (rank === 2 && st.menu === 'soba') pickMenu(); else enter(0);
    cancelAnimationFrame(raf); let last = performance.now();
    const loop = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; tick(dt); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
  }
  function close() { cancelAnimationFrame(raf); raf = 0; $('ovYaki').classList.remove('on'); }
  const assistOn = () => st.sk.assist === null ? st.rank < 2 : !!st.sk.assist;   // 補助（目盛り・1回タップで返す）：看板の腕で消える
  const fullAssist = () => st.sk.assist === null ? st.rank === 0 : !!st.sk.assist; // お手本の指・おばちゃんの合図：見習いだけ

  function pickMenu() {
    st.phase = 'menu';
    $('ykCap').innerHTML = `今日はどれを焼く？<small>腕前：看板の腕。おばちゃんが品書きに一つ足してくれた</small>`;
    $('ykGauge').innerHTML = ''; $('ykLine').textContent = 'おばちゃん「あんたにはイカ天入りも任せるわ」'; tip('');
    const main = $('ykMain'), sub = $('ykSub');
    main.disabled = false; main.textContent = '肉玉そば'; main.onclick = () => { st.menu = 'soba'; enter(0); };
    sub.style.display = ''; sub.textContent = 'おすすめ：イカ天入り'; sub.onclick = () => { st.menu = 'ika'; enter(0); };
  }

  // ───── 手順の札 → 操作 → 結果 ─────
  function enter(i) {
    Object.assign(st, { i, t: 0, phase: 'card', sub: '', hold: false, amt: 0, r: 0, pork: [], top: false, sprouts: false, presses: 0, anim: null, egg: false, nori: [], flipped: false, cued: false, cardT: 0 });
    const s = STEPS[i];
    st.ideal = { flip1: 3.4 + Math.random() * 1.2, soba: 3.6 + Math.random() * 1.0, egg: 2.4 + Math.random() * 0.8 }[s.key] || 0;
    const skip = st.rank === 2 && !assistOn();   // 看板の腕は札を出さずに続けて焼ける
    const r = RANKS[st.rank], toNext = r.next ? `（あと${Math.max(0, r.next - st.sk.xp)}で${RANKS[st.rank + 1].name}）` : '';
    $('ykCap').innerHTML = `${s.cap}<small>${i + 1} / ${STEPS.length}　腕前：${r.name}${toNext}</small>`;
    $('ykGauge').innerHTML = `<div class="ykops">${s.ops.map(o => `<b>${noMeter(o, s.key)}</b>`).join('<i>→</i>')}</div>`;
    $('ykLine').textContent = meterOn() ? s.how : (HOW_EYE[s.key] || s.how);
    judge('');
    const main = $('ykMain'), sub = $('ykSub');
    main.disabled = false; main.textContent = 'はじめる'; main.onclick = () => start();
    sub.style.display = ''; sub.textContent = `補助：${assistOn() ? 'あり' : 'なし'}`;
    sub.onclick = () => { st.sk.assist = !assistOn(); saveSkill(st.sk); sub.textContent = `補助：${assistOn() ? 'あり' : 'なし'}`; };
    tip('枠か鉄板をタップしてはじめる');
    if (skip) start();
  }
  function start() {
    if (!st || st.phase !== 'card') return;
    st.phase = 'play'; st.t = 0; st.sub = { egg: 'crack', sauce: 'spread' }[STEPS[st.i].key] || '';
    const main = $('ykMain'), sub = $('ykSub');
    main.disabled = true; main.textContent = '枠の中で操作する'; main.onclick = null; sub.style.display = 'none';
    $('ykLine').textContent = ''; tip(''); subTip(); snd('sizzle');
  }
  const flipWord = () => assistOn() ? 'タップ（トントンでも）' : 'トントン';
  // v3.10：一人前からは目盛りがないので、見て合わせる合図の言葉に
  const CUE = { flip1: 'ふちが焼けて湯気が立ったら', soba: '焼き色がついたら', egg: '白身のふちが固まったら' };
  const cueOf = k => meterOn() ? '緑に入ったら' : CUE[k] + '、';
  const noMeter = (o, k) => meterOn() ? o : o.replace(/^緑で/, { flip1: '湯気で', soba: '焼き色で', egg: '白身で' }[k] || '見て');
  const HOW_EYE = {
    flip1: '生地のふちが焼けていく。ふちがきつね色になって湯気が立ったら、へら2本で一気に返す',
    soba: 'そばが焼けていく。焼き色がしっかりついたらタップで、本体をそばの上にのせる',
    egg: 'タップで卵を割り、長押しで丸く広げて点線で離す。白身のふちが固まったら、トントンで重ねて返す',
  };
  function subTip() {
    const k = STEPS[st.i].key, w = {
      crepe: '長押しで広げて、点線で離す',
      cab: st.top ? `タップで${st.sprouts ? `豚バラを並べる（${st.pork.length} / 3）` : 'もやしと天かすをのせる'}` : '長押しで盛って、点線の高さで離す',
      flip1: `${cueOf('flip1')}${flipWord()}で返す`,
      press: st.presses ? 'あとは触らずに待つ' : 'タップで軽く1回押さえる',
      soba: `${cueOf('soba')}タップでのせる`,
      egg: st.sub === 'crack' ? 'タップで卵を割る' : st.sub === 'spread' ? '長押しで広げて、点線で離す' : `${cueOf('egg')}${flipWord()}で重ねて返す`,
      sauce: st.sub === 'nori' ? 'タップで青のりをふる' : '長押しで塗り広げて、ふちの点線で離す',
    }[k];
    $('ykGauge').innerHTML = `<div class="ykbig">${GWORD[gestNow()]}</div><div class="ykops now"><b>${w}</b></div>`;
    fitPad();
  }
  const GWORD = { hold: '長押し', tap: 'タップ', double: 'トントン' };
  // いまの指：長押し・タップ・トントン（枠の中の指の絵と、大きな文字で見せる）
  function gestNow() {
    if (st.phase === 'card') return STEPS[st.i].ghost;
    const k = STEPS[st.i].key;
    if (k === 'cab' && st.top) return 'tap';
    if (holdable()) return 'hold';
    if (k === 'flip1' || (k === 'egg' && st.sub === 'set')) return assistOn() ? 'tap' : 'double';
    return 'tap';
  }
  function tip(t) { const e = $('ykTip'); if (e) { e.textContent = t; e.style.display = t ? '' : 'none'; } fitPad(); }
  // 背の低い画面で枠に入りきらないときは、指の絵 → 合図の札の順に省く
  function fitPad() {
    const pad = $('ykPad'); if (!pad) return;
    requestAnimationFrame(() => { pad.classList.remove('tight', 'tight2'); if (pad.scrollHeight > pad.clientHeight + 2) { pad.classList.add('tight'); if (pad.scrollHeight > pad.clientHeight + 2) pad.classList.add('tight2'); } });
  }
  function judge(t, cls) { const e = $('ykJudge'); if (!e) return; e.className = t ? 'show ' + (cls || '') : ''; e.textContent = t; }
  // 目盛りを出すか（見習い・一人前、または補助あり）
  const meterOn = () => fullAssist();   // v3.10：焼け具合の目盛りは見習いだけ（一人前からは色と湯気で）
  // いまの工程が時機を見る段か。その時刻と、ちょうど
  function timed() { const k = STEPS[st.i].key; return k === 'flip1' || k === 'soba' || (k === 'egg' && st.sub === 'set'); }

  function finishStep(scIn) {
    if (!st || st.phase !== 'play' && st.phase !== 'anim') return;
    const s = STEPS[st.i]; let sc = 0, msg = '';
    if (typeof scIn === 'number') sc = scIn;
    else if (s.key === 'crepe') { sc = spreadScore(st.r, st.tol); st.crepeR = st.r; st.q.crepe = sc; msg = Math.abs(st.r - 1) < 0.08 ? 'まん丸で薄い。いい生地' : st.r > 1 ? '広げすぎて、薄く破れそう' : '少し小さく、厚めになった'; }
    else if (s.key === 'cab') { const [cx, , rx] = PILE(); st.porkKeep = st.pork.slice(); st.cabH = st.amt; sc = cabScore(st.amt, st.pork, cx - rx + 4, cx + rx - 18, st.tol); st.q.cabAmt = clamp(st.amt / 1.2, 0, 1); msg = st.amt > 1.25 ? '盛りすぎて、こぼれた' : st.amt < 0.6 ? 'キャベツが少ない' : sc > 0.85 ? '山盛り。豚もきれいに「川」の字' : '盛れた。豚の並びはもう少し'; }
    else if (s.key === 'flip1') { sc = timing(st.t, st.ideal, st.tol); st.q.flip = Math.min(st.q.flip, sc); msg = st.t < st.ideal - winOf(st.tol) ? 'まだ生地が柔らかく、キャベツがこぼれた' : st.t > st.ideal + winOf(st.tol) ? 'ふちが焦げかけた' : 'くるっと、きれいに返った'; }
    else if (s.key === 'press') { sc = pressScore(st.presses); msg = st.presses === 1 ? 'かさが落ち着いて、きれいな形' : st.presses === 0 ? '形が少しいびつ' : 'おばちゃん「押さえんのよ！」'; }
    else if (s.key === 'soba') { sc = timing(st.t, st.ideal, st.tol); st.q.soba = st.t < st.ideal - winOf(st.tol) * 1.6 ? 'soft' : st.t > st.ideal + winOf(st.tol) * 1.8 ? 'burnt' : 'good'; msg = st.q.soba === 'good' ? (sc > 0.9 ? 'パリッと、香ばしい' : '少し早め（遅め）だが、いい色') : st.q.soba === 'soft' ? 'まだ柔らかい' : '少し焦げた'; }
    else if (s.key === 'egg') { sc = eggScore(st.r, st.t, st.ideal, st.tol); st.q.flip = Math.min(st.q.flip, timing(st.t, st.ideal, st.tol)); msg = st.t < st.ideal - winOf(st.tol) ? '白身がゆるく、少し流れた' : st.t > st.ideal + winOf(st.tol) ? '卵が固くなりすぎた' : Math.abs(st.r - 1) > 0.15 ? '卵の大きさが合わない' : '卵がぴったり重なった'; }
    else if (s.key === 'sauce') { sc = spreadScore(st.r, st.tol); st.q.sauce = clamp(st.r, 0, 1); msg = sc > 0.9 ? 'ふちまでむらなく塗れた。青のりもふった' : st.r > 1 ? 'ソースが鉄板にはみ出した' : 'ふちまで塗れていない'; }
    sc = clamp(sc, 0, 1);
    st.scores[st.i] = sc; st.phase = 'done'; st.doneAt = st.clock;
    const [jt, jc] = judgeOf(sc); judge(jt, jc); snd(jc === 'perfect' ? 'perfect' : sc > 0.6 ? 'good' : 'bad');
    $('ykLine').textContent = msg;
    $('ykGauge').innerHTML = `<div class="ykstars">${'★'.repeat(starsOf(sc))}${'☆'.repeat(3 - starsOf(sc))}</div>`;
    fitPad();
    const main = $('ykMain'); main.disabled = false; main.textContent = st.i + 1 < STEPS.length ? '次へ' : '焼き上がりを見る'; main.onclick = () => next();
    tip('');
  }
  function next() {
    if (!st || st.phase !== 'done' || st.clock - st.doneAt < 0.35) return;   // 判定の直後の指は受けない
    judge('');
    if (st.i + 1 < STEPS.length) enter(st.i + 1); else result();
  }
  function result() {
    const avg = st.scores.reduce((a, b) => a + b, 0) / st.scores.length, grade = gradeOf(avg);
    const stars = st.scores.reduce((a, b) => a + starsOf(b), 0), before = st.rank;
    st.sk.n++; st.sk.xp += stars; const isBest = avg > st.sk.best + 1e-6; if (isBest) st.sk.best = avg; saveSkill(st.sk);
    const after = rankOf(st.sk.xp);
    st.phase = 'result'; st.grade = grade; st.score = avg; st.t = 0;
    const name = { great: '見事', good: 'よい', ok: 'ふつう', poor: 'いまひとつ' }[grade];
    $('ykCap').innerHTML = `焼き上がり：${name}<small>${O().MENU[st.menu]}・広島風の重ね焼き　★${stars} / 21${isBest ? '　自己ベスト！' : ''}</small>`;
    $('ykGauge').innerHTML = `<div class="ykscore">${STEPS.map((s, i) => `<span>${['生地', '盛る', '返す', '押さえる', 'そば', '卵', 'ソース'][i]}<b>${'★'.repeat(starsOf(st.scores[i]))}${'☆'.repeat(3 - starsOf(st.scores[i]))}</b></span>`).join('')}</div>`;
    let worst = 0; st.scores.forEach((v, i) => { if (v < st.scores[worst]) worst = i; });
    const line = { great: 'おばちゃん「あんた、うちで焼きんさいや。わたしより上手じゃわ」', good: 'おばちゃん「上等、上等。そばがよう焼けとる」', ok: 'おばちゃん「はじめてにしちゃ、ようできとる」', poor: 'おばちゃん「ええんよ、ええんよ。形は崩れても味は一緒じゃけえ」' }[grade];
    const up = after > before ? `　腕前が「${RANKS[after].name}」に上がった（${after === 1 ? 'お手本の指とおばちゃんの合図がなくなる' : '焼け具合の目盛りと手順の札がなくなる'}）` : '';
    $('ykLine').textContent = (st.scores[worst] < 0.9 ? ADVICE[STEPS[worst].key] : line) + up;
    tip(''); judge('');
    const main = $('ykMain'), sub = $('ykSub'); sub.style.display = 'none';
    main.disabled = false; main.textContent = 'いただきます'; main.onclick = () => { const r = { grade, score: avg }; const cb = st.done; close(); st = null; if (cb) cb(r); };
    snd(grade === 'poor' ? 'bad' : 'good');
  }

  // ───── 指の動き（鉄板の上）：タップ・ダブルタップ・長押し・スライド ─────

  // ───── 指（鉄板の上）：タップ・長押し・トントン。指が少し動いても受け取る ─────
  const TAP_MOVE = 8, TAP_MS = 450, HOLD_MOVE = 12, DBL_MS = 600, DBL_DIST = 60;   // 低い解像度のドット（1ドット≒スマホで1.7px）
  // v3.9：鉄板の上でも、下の「操作の枠」でも同じ指を受ける（枠で押すと、指で鉄板が隠れない）
  function bindGestures(cv, pad) {
    const W = O().W, H = O().H;
    const onCanvas = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
    // 枠の中の位置は、盛った山の上の位置に置きかえる（豚バラ・青のりを置く場所）
    const onPad = e => { const r = pad.getBoundingClientRect(), u = clamp((e.clientX - r.left) / r.width, 0, 1), v = clamp((e.clientY - r.top) / r.height, 0, 1), [cx, cy, rx, ry] = PILE(); return [cx - rx * 0.8 + u * rx * 1.6, cy - ry * 0.6 + v * ry * 1.2]; };
    let g = null, lastTap = null;
    const down = (el, toXY) => e => {
      e.preventDefault(); el.setPointerCapture && el.setPointerCapture(e.pointerId);
      const [x, y] = toXY(e); g = { x0: x, y0: y, x, y, t0: performance.now(), far: 0, toXY, sx: e.clientX, sy: e.clientY };
      if (pad) pad.classList.add('down');
    };
    // 動いた距離は画面の上の指の距離で見る（枠と鉄板で、同じだけ動けば同じ）
    const move = e => { if (!g) return; const [x, y] = g.toXY(e); g.x = x; g.y = y; g.far = Math.max(g.far, Math.hypot(e.clientX - g.sx, e.clientY - g.sy) * (O().W / 330)); };
    const up = () => {
      if (pad) pad.classList.remove('down');
      if (!g) return; const now = performance.now(), gg = g; g = null;
      if (!st) return;
      const wasHold = st.hold; if (st.phase === 'play') release();
      if (wasHold || gg.far > TAP_MOVE || now - gg.t0 > TAP_MS) return;
      if (st.phase === 'card') { start(); lastTap = null; return; }
      if (st.phase === 'done') { next(); lastTap = null; return; }
      if (st.phase !== 'play') return;
      const dbl = timed() && lastTap && now - lastTap.t < DBL_MS && Math.hypot(gg.x0 - lastTap.x, gg.y0 - lastTap.y) < DBL_DIST;
      lastTap = dbl ? null : { t: now, x: gg.x0, y: gg.y0 };
      if (dbl) doubleTap(); else tap(gg.x0, gg.y0);
    };
    for (const [el, f] of [[cv, onCanvas], [pad, onPad]]) { if (!el) continue; el.onpointerdown = down(el, f); el.onpointermove = move; el.onpointerup = el.onpointercancel = up; }
    st.gest = () => g;
  }
  // 長押しで広がる／盛れる工程か
  function holdable() { const k = STEPS[st.i].key; return k === 'crepe' || (k === 'cab' && !st.top) || (k === 'egg' && st.sub === 'spread') || (k === 'sauce' && st.sub === 'spread'); }
  function release() {
    if (!st.hold) return; st.hold = false; const k = STEPS[st.i].key;
    if (k === 'crepe') finishStep();
    if (k === 'cab') { if (st.amt > 0.1) { st.top = true; subTip(); } }
    if (k === 'egg') { st.sub = 'set'; st.t = 0; subTip(); }
    if (k === 'sauce') { st.sub = 'nori'; subTip(); }
  }
  function tap(x, y) {
    const k = STEPS[st.i].key;
    if (k === 'cab' && st.top) {
      if (!st.sprouts) { st.sprouts = true; snd('hera'); subTip(); return; }
      if (st.pork.length < 3) { st.pork.push(Math.round(x) - 8); snd('jyu'); subTip(); }
      if (st.pork.length >= 3) setTimeout(() => st && STEPS[st.i].key === 'cab' && st.phase === 'play' && finishStep(), 350);
      return;
    }
    if (k === 'press') { st.presses++; st.pressT = st.clock; snd('jyu'); subTip(); return; }
    if (k === 'soba') { st.anim = { kind: 'place', t: 0 }; st.phase = 'anim'; snd('hera'); return; }
    if (k === 'egg' && st.sub === 'crack') { st.sub = 'spread'; snd('sizzle'); subTip(); return; }
    if (k === 'sauce' && st.sub === 'nori') { st.nori.push([x, y]); snd('hera'); clearTimeout(st.noriTO); if (st.nori.length >= 3) finishStep(); else st.noriTO = setTimeout(() => st && st.sub === 'nori' && st.phase === 'play' && finishStep(), 1400); return; }
    if (k === 'flip1' || (k === 'egg' && st.sub === 'set')) { if (assistOn()) flip(); else tipFlash('2回つづけてトントン'); }
  }
  function doubleTap() { const k = STEPS[st.i].key; if (k === 'flip1' || (k === 'egg' && st.sub === 'set')) flip(); }
  function flip() { if (st.phase !== 'play') return; st.anim = { kind: 'flip', t: 0 }; st.phase = 'anim'; snd('hera'); }
  function tipFlash(t) { tip(t); clearTimeout(st.tipTO); st.tipTO = setTimeout(() => st && st.phase === 'play' && tip(''), 900); }

  // ───── 毎フレーム ─────
  function tick(dt) {
    if (!st) return; st.clock += dt;
    const s = STEPS[st.i];
    if (st.phase === 'card') st.cardT += dt;
    if (st.phase === 'play') st.t += dt;
    if (st.phase === 'play') {
      const gg = st.gest && st.gest();
      // 長押し：指を置いて0.15秒たち、大きく動いていなければ
      if (gg && holdable() && gg.far <= HOLD_MOVE && performance.now() - gg.t0 > 150) {
        if (!st.hold) { st.hold = true; if (s.key === 'egg' || s.key === 'sauce') st.r = Math.max(st.r, 0.15); }
        if (s.key === 'cab') { st.amt = Math.min(RMAX, st.amt + dt * 0.42); if (Math.random() < 0.12) snd('sizzle'); if (st.amt >= RMAX) release(); }
        else { st.r = Math.min(RMAX, st.r + dt * SPREAD); if (Math.random() < 0.1) snd('sizzle'); if (st.r >= RMAX) release(); }
      }
      // ちょうどに入ったら、見習いにはおばちゃんが声をかける
      if (timed() && fullAssist() && !st.cued && st.t >= st.ideal - winOf(st.tol) + 0.15) { st.cued = true; tipFlash('おばちゃん「そろそろよ」'); }
      if (s.key === 'flip1' && st.t > st.ideal + 3.2) { st.flipped = true; finishStep(); }   // 焦げる前に、おばちゃんが返してくれる
      if (s.key === 'press' && st.t > 4.8) finishStep();
      if (s.key === 'soba' && st.t > st.ideal + 3.2) finishStep();
      if (s.key === 'egg' && st.sub === 'set' && st.t > st.ideal + 3.2) finishStep();
    }
    if (st.phase === 'anim') {
      st.anim.t += dt;
      if (st.anim.t > 0.6) { const a = st.anim; st.anim = null; if (a.kind === 'flip') { st.flipped = true; snd('jyu'); } finishStep(); }
    }
    draw(); drawFinger(dt);
  }
  // 枠の中の指の絵：長押し・タップ・トントンをして見せる。緑に入ったら枠を光らせる
  function drawFinger(dt) {
    const pad = $('ykPad'); if (!pad) return;
    const show = st.phase === 'card' || st.phase === 'play';
    pad.classList.toggle('done', !show);
    const ready = st.phase === 'play' && timed() && meterOn() && Math.abs(st.t - st.ideal) <= winOf(st.tol);
    pad.classList.toggle('ready', ready);
    const c = st.fctx; if (!c) return;
    c.clearRect(0, 0, 26, 30); if (!show) return;
    st.fT = ((st.fT || 0) + dt) % 1.8;
    const K = O().K, kind = gestNow(), T = st.fT, held = st.hold || (st.gest && st.gest());
    let dn; if (held) dn = true; else if (!fullAssist()) dn = false; else if (kind === 'hold') dn = T > 0.25 && T < 1.35; else if (kind === 'tap') dn = T > 0.4 && T < 0.55; else dn = (T > 0.35 && T < 0.47) || (T > 0.62 && T < 0.74);
    const fx = 5, fy = dn ? 8 : 2;
    if (dn) { const rr = kind === 'hold' && !held ? 3 + (T - 0.25) * 6 : 5; c.fillStyle = K.ink; for (let a = 0; a < 6.28; a += 0.25) c.fillRect(Math.round(8 + Math.cos(a) * rr * 1.4), Math.round(9 + Math.sin(a) * rr * 0.55), 1, 1); }
    FINGER.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') { c.fillStyle = r[i] === 'k' ? K.ink : K.white; c.fillRect(fx + i * 2, fy + j * 2, 2, 2); } });
  }
  const SOBA_COL = b => { const K = O().K; return b < 0.55 ? K.crepe3 : b < 0.8 ? K.crepe2 : b < 1.18 ? K.soba0 : b < 1.45 ? K.soba2 : K.sauce0; };
  const EDGE_COL = b => { const K = O().K; return b < 0.5 ? K.crepe3 : b < 0.82 ? K.crepe1 : b < 1.2 ? K.crepe0 : b < 1.5 ? K.soba2 : K.sauce0; };
  const EGG_EDGE = b => { const K = O().K; return b < 0.45 ? K.white : b < 0.8 ? K.eggW : b < 1.2 ? K.egg2 : b < 1.5 ? K.egg1 : K.sauce3; };
  function swatch(px, col, label) {   // 右上の色の見本（補助）
    const K = O().K; for (let y = 4; y < 14; y++) for (let x = 182; x < 196; x++) px(x, y, (x === 182 || x === 195 || y === 4 || y === 13) ? K.ink : col);
  }
  function dotted(px, cx, cy, rx, ry) { const K = O().K; for (let a = 0; a < 6.28; a += 0.07) if (Math.round(a * 14) % 2) px(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), K.shine); }
  function hline(px, x0, x1, y) { const K = O().K; for (let x = x0; x <= x1; x += 2) px(x, y, K.shine); }
  // 生地（広げた大きさの円。ふちは焼き色）
  function crepeDisc(px, r, b) {
    const K = O().K, p = P(), [cx, cy, rx0, ry0] = CREPE(), rx = rx0 * r, ry = ry0 * r;
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      if (!inE(x, y, cx, cy, rx, ry)) continue;
      const edge = !inE(x, y, cx, cy, rx - 2, ry - 1); let c = p.hash(x, y, 3) < (r < 0.9 ? 0.16 : 0.05) ? K.crepe1 : K.crepe2;   // 小さいと厚く、むらが出る
      if (b !== undefined && edge) c = EDGE_COL(b); else if (edge) c = K.crepe1; else if (b !== undefined && p.hash(x, y, 5) < 0.05) c = K.powder;
      if (r > 1.12 && edge && p.hash(x, y, 6) < 0.3) continue;   // 広げすぎ：ふちが破れる
      px(x, y, c);
    }
  }
  function porkAt(px, x0, h) {
    // 豚バラ：赤身と脂の縞、ふちは少し焼けた色（山の上に寝かせる）
    const K = O().K, [cx, cy, rx, ry] = PILE(), y0 = Math.round(cy - ry * 0.55 - P().domeH(x0 + 8, cx, rx, h));
    for (let i = -1; i < 18; i++) for (let j = -1; j < 6; j++) { const x = x0 + i, y = Math.round(y0 + j + i * 0.1); px(x, y, i < 0 || i > 16 || j < 0 || j > 4 ? K.porkCrisp : j === 1 || j === 3 ? K.fat : (i + j) % 6 === 0 ? K.pork1 : K.pork0); }
  }
  function heraPair(px, t) {   // へら2本が左右から差しこまれる
    const K = O().K, g = G(), k = clamp(t / 0.25, 0, 1), y0 = g.CY + 10;
    for (const side of [-1, 1]) { const xe = g.CX + side * (g.RX + 30 - k * 34); for (let i = 0; i < 30; i++) for (let j = 0; j < 5; j++) { const x = xe + side * i, y = y0 + j - (side < 0 ? 0 : 0); px(x, y, j === 0 ? K.heraHi : j === 4 ? K.heraLo : i > 20 ? K.handle : K.hera); } }
  }
  function ladle(px, x, y) { const K = O().K; for (let dy = -3; dy <= 3; dy++) for (let dx = -7; dx <= 7; dx++) if (dx * dx / 49 + dy * dy / 9 <= 1) px(x + dx, y + dy, dx * dx / 49 + dy * dy / 9 > 0.6 ? K.steel4 : K.shine); for (let i = 0; i < 14; i++) px(x + 7 + i, y - 2 - i * 0.6, K.steel4); }
  function brush(px, x, y) { const K = O().K; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) px(x - 3 + i, y - 2 + j, j < 2 ? K.sauce0 : K.wood2); for (let i = 0; i < 12; i++) px(x + 3 + i, y - 3 - i * 0.5, K.handle); }
  // 焼け具合の目盛り（上）：左が生、右が焦げ。緑の枠がちょうど、白い針がいま
  function meter(px, kind) {
    const K = O().K, x0 = 46, x1 = 154, y0 = 4, y1 = 11, span = st.ideal * 2, col = kind === 'egg' ? EGG_EDGE : kind === 'soba' ? SOBA_COL : EDGE_COL;
    for (let x = x0; x <= x1; x++) { const b = (x - x0) / (x1 - x0) * span / st.ideal; for (let y = y0; y <= y1; y++) px(x, y, y === y0 || y === y1 || x === x0 || x === x1 ? K.ink : col(b)); }
    const w = winOf(st.tol), a = Math.round(x0 + (st.ideal - w) / span * (x1 - x0)), b2 = Math.round(x0 + (st.ideal + w) / span * (x1 - x0)), GR = '#7fb64e';
    for (let x = a; x <= b2; x++) { px(x, y0 - 1, GR); px(x, y1 + 1, GR); } for (let y = y0 - 1; y <= y1 + 1; y++) { px(a, y, GR); px(b2, y, GR); }
    const n = Math.round(x0 + clamp(st.t / span, 0, 1) * (x1 - x0)); for (let y = y0 - 3; y <= y1 + 3; y++) { px(n, y, K.pure); if (y === y0 - 3 || y === y1 + 3) { px(n - 1, y, K.pure); px(n + 1, y, K.pure); } }
  }
  // お手本の指（札の間、見習いだけ）：半透明の人差し指が、長押し・タップ・トントンをして見せる
  const FINGER = ['..kk..', '.kwwk.', '.kwwk.', '.kwwk.', '.kwwkkk.', '.kwwwwwk', 'kwwwwwwk', 'kwwwwwwk', '.kwwwwk.', '..kwwk..'];
  function ghost(c, px) {
    const K = O().K, g = G(), kind = STEPS[st.i].ghost, T = st.cardT % 1.8;
    let down = false; if (kind === 'hold') down = T > 0.25 && T < 1.35; else if (kind === 'tap') down = T > 0.4 && T < 0.55; else down = (T > 0.35 && T < 0.47) || (T > 0.62 && T < 0.74);
    const fx = g.CX + 4, fy = g.CY - 6 + (down ? 0 : -6);
    c.save(); c.globalAlpha = 0.75;
    if (down) { const rr = kind === 'hold' ? 4 + (T - 0.25) * 14 : 7; for (let a = 0; a < 6.28; a += 0.12) px(Math.round(fx + 2 + Math.cos(a) * rr * 1.7), Math.round(fy + Math.sin(a) * rr * 0.7), K.pure); }
    FINGER.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') { const col = r[i] === 'k' ? K.ink : K.white; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) px(fx - 2 + i * 2 + u, fy + j * 2 + v, col); } });   // 2倍の大きさで
    c.restore();
  }
  function draw() {
    const c = st.ctx, p = P(), K = O().K, px = p.px, g = G();
    if (st.phase === 'result') { O().draw(c, { menu: st.menu, q: st.q, t: st.t += 0.016 }); return; }
    if (st.phase === 'menu') { O().draw(c, { menu: 'ika', t: st.clock }); return; }
    p.begin(c); p.teppan();
    const s = STEPS[st.i], showMeter = meterOn() && (st.phase === 'play' || st.phase === 'anim') && timed();
    const [pcx, pcy, prx, pry] = PILE();
    if (s.key === 'crepe') {
      dotted(px, ...CREPE());
      if (st.r > 0.02) crepeDisc(px, st.r);
      if (st.hold) ladle(px, g.CX + 10, g.CY - 14);
    } else if (s.key === 'cab' || (s.key === 'flip1' && !st.flipped)) {
      const b = s.key === 'flip1' ? st.t / st.ideal : undefined, hh = 22 * Math.min(1.2, s.key === 'cab' ? st.amt : st.cabH || 1);
      p.shadow(g.CX + 2, g.CY + 4, g.RX - 6, g.RY - 4);
      crepeDisc(px, Math.min(1.1, st.crepeR || 1), b === undefined ? 0.3 : b);
      if (hh > 1) p.dome(pcx, pcy, prx, pry, hh, p.cabbage);
      if (st.amt > 1.15 && s.key === 'cab') for (let k = 0; k < 30; k++) { const an = p.hash(k, 1, 9) * 6.28, x = pcx + Math.cos(an) * (prx + 6 + p.hash(k, 2, 9) * 8), y = pcy + 8 + Math.sin(an) * (pry + 4); px(x, y, K.cab1); px(x + 1, y, K.cab0); }   // こぼれたキャベツ
      if (s.key === 'cab' && !st.top) hline(px, pcx - prx, pcx + prx, Math.round(pcy - pry - 22 * 0.95));   // 点線の高さ
      if (st.sprouts || s.key === 'flip1') p.sprouts(pcx, pcy, prx, pry, hh);
      for (const x of (s.key === 'cab' ? st.pork : st.porkKeep || [])) porkAt(px, x, hh);
      if (s.key === 'flip1') { p.steam(st.clock, g.CX, g.CY - 30 + Math.min(14, st.t * 3)); if (st.t < st.ideal * 0.7) p.steam(st.clock + 0.5, g.CX + 8, g.CY - 34); if (st.anim) heraPair(px, st.anim.t); }
    } else if (s.key === 'flip1' || s.key === 'press') {
      const base = s.key === 'press' ? Math.max(0, 1 - 0.5 * Math.min(1, st.t / 4.5)) : 1, pr = st.presses ? Math.pow(0.86, Math.min(3, st.presses)) : 1, h = 18 * base * pr;
      const bad = (st.scores[2] !== undefined ? st.scores[2] : 1) < 0.6;
      p.shadow(g.CX + 2, g.CY + 4, g.RX - 8, g.RY - 4);
      if (bad) for (let k = 0; k < 26; k++) { const an = p.hash(k, 1, 19) * 6.28, x = g.CX + Math.cos(an) * (g.RX - 4 + p.hash(k, 2, 19) * 10), y = g.CY + 10 + Math.sin(an) * (g.RY + 2); px(x, y, K.cab1); px(x + 1, y, K.cab0); }
      p.dome(g.CX, g.CY, g.RX - 12, g.RY - 7, Math.max(6, h), (x, y, f) => { const n = p.hash(x, y, 81); px(x, y, f < 0.08 ? K.crepe0 : n < 0.1 ? K.crepe0 : n < 0.6 ? K.crepe1 : K.crepe2); });
      if (s.key === 'press') hline(px, g.CX - g.RX + 12, g.CX + g.RX - 12, Math.round(g.CY - g.RY + 7 - 9));   // かさ半分の線
      p.steam(st.clock, g.CX, g.CY - 26);
      if (s.key === 'press' && st.pressT !== undefined && st.clock - st.pressT < 0.25) { const y = Math.round(g.CY - g.RY + 7 - h - 4); for (let i = -20; i <= 20; i++) for (let j = 0; j < 4; j++) px(g.CX + i, y + j, j === 0 ? K.heraHi : j === 3 ? K.heraLo : K.hera); }
    } else if (s.key === 'soba') {
      const b = st.t / st.ideal, nx = g.CX - 46, ny = g.CY + 8, nrx = 34, nry = 13;
      const ac2 = st.anim && st.anim.kind === 'place' ? clamp(st.anim.t / 0.5, 0, 1) : 0;
      for (let y = ny - nry; y <= ny + nry; y++) for (let x = nx - nrx; x <= nx + nrx; x++) {
        if (!inE(x, y, nx, ny, nrx, nry)) continue; const w = Math.sin((x * 1.1 + Math.sin(y * 1.7) * 3) * 1.6), n = p.hash(x, y, 31);
        px(x, y, n < 0.08 ? K.soba2 : w > 0.35 ? SOBA_COL(b) : w > -0.4 ? SOBA_COL(b * 0.9) : K.soba3);
      }
      const dx = Math.round(nx * ac2 + (g.CX + 40) * (1 - ac2)), dy = Math.round((ny - 10) * ac2 + (g.CY - 4) * (1 - ac2));
      p.dome(dx, dy, ac2 ? 30 : 40, 13, 16 * 0.6, (x, y) => { const n = p.hash(x, y, 81); px(x, y, n < 0.12 ? K.crepe0 : n < 0.6 ? K.crepe1 : K.crepe2); });
      p.steam(st.clock, nx, ny - 14);
    } else if (s.key === 'egg') {
      const [ex, ey, erx, ery] = EGG(), b = st.sub === 'set' ? st.t / st.ideal : 0;
      p.noodles(g.CX + 66, g.CY + 6, 26, 10, st.menu === 'udon');
      p.dome(g.CX + 66, g.CY + 2, 22, 8, 10, (x, y) => { const n = p.hash(x, y, 81); px(x, y, n < 0.12 ? K.crepe0 : n < 0.6 ? K.crepe1 : K.crepe2); });
      if (st.sub !== 'set') dotted(px, ex, ey, erx, ery);
      if (st.sub !== 'crack') {
        const r = Math.max(0.15, st.r), rx = erx * r, ry = ery * r;
        for (let y = Math.floor(ey - ry); y <= ey + ry; y++) for (let x = Math.floor(ex - rx); x <= ex + rx; x++) {
          if (!inE(x, y, ex, ey, rx, ry)) continue; const edge = !inE(x, y, ex, ey, rx - 2, ry - 1), n = p.hash(x >> 1, y >> 1, 41);
          px(x, y, edge ? (st.sub === 'set' ? EGG_EDGE(b) : K.white) : r < 0.35 ? (inE(x, y, ex, ey, 4, 3) ? K.egg0 : K.white) : n < 0.3 ? K.eggW : n < 0.45 ? K.egg2 : K.egg0);
        }
      }
      if (st.sub === 'set') p.steam(st.clock, ex, ey - 12);
      if (st.anim) heraPair(px, st.anim.t);
    } else if (s.key === 'sauce') {
      O().draw(c, { step: 8, menu: st.menu, t: st.clock }); p.begin(c);
      const [tx, ty, trx, try_] = TOP(); dotted(px, tx, ty, trx, try_);
      if (st.r > 0.02) { const rx = trx * st.r, ry = try_ * st.r; for (let y = Math.floor(ty - ry); y <= ty + ry; y++) for (let x = Math.floor(tx - rx); x <= tx + rx; x++) { if (!inE(x, y, tx, ty, rx, ry)) continue; const out = !inE(x, y, tx, ty, trx, try_); px(x, y, out ? K.sauce0 : Math.sin(Math.atan2((y - ty) / try_, (x - tx) / trx) * 13 + Math.hypot((x - tx) / trx, (y - ty) / try_) * 7) > 0.8 ? K.sauce2 : K.sauce1); } }
      for (const [x, y] of st.nori) for (let k = 0; k < 16; k++) { const xx = x + (p.hash(k, x | 0, 3) - 0.5) * 22, yy = y + (p.hash(k, y | 0, 4) - 0.5) * 9; if (inE(xx, yy, tx, ty, trx, try_)) px(xx, yy, k % 3 ? K.nori0 : K.nori1); }
      if (st.hold) brush(px, tx + 8, ty - 6);
    }
    if (showMeter) meter(px, s.key === 'egg' ? 'egg' : s.key === 'soba' ? 'soba' : 'crepe');
  }
  root.OKOYAKI = {
    open, close, STEPS, RANKS, _state: () => st, _finish: sc => finishStep(sc), _next: next, _start: start,
    _calc: { timing, spreadScore, cabScore, pressScore, eggScore, starsOf, judgeOf, gradeOf, rankOf, tighten, winOf },
  };
})(typeof window !== 'undefined' ? window : globalThis);
