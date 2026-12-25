/* 小谷の夏休み — 画面（サクセス型：場所の一枚絵＋立ち絵＋会話＋コマンド） */
(function () {
  'use strict';
  const SAVE_KEY = 'azemori-v3';
  const $ = id => document.getElementById(id);
  const C = AZ.CONFIG, W = WORLD, V = VISIT;
  let S = null, screenName = 'title';

  // ───── 保存 ─────
  function save() { try { if (S) localStorage.setItem(SAVE_KEY, AZ.serialize(S)); } catch (e) { /* 保存できない環境では何もしない */ } }
  function load() { try { const t = localStorage.getItem(SAVE_KEY); return t ? AZ.deserialize(t) : null; } catch (e) { return null; } }

  // ───── 設定（読んだ会話を飛ばす）と、読んだ章・見た結末 ─────
  function lsGet(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 保存できなくても困らない */ } }
  const OPT = Object.assign({ skip: false, sound: true, fs: 1.2 }, lsGet('azemori-v3-opt', {}));
  // v3.9：文字の大きさ（標準1.0・大1.2・特大1.4）。はじめは「大」
  const FS_NAME = { 1: '標準', 1.2: '大', 1.4: '特大' };
  function applyFs() { document.documentElement.style.setProperty('--fs', String(OPT.fs || 1.2)); document.documentElement.classList.toggle('fsL', (OPT.fs || 1.2) > 1.05); }   // 大・特大では、上の帯の天気は絵だけ（文字は朝の札で）
  applyFs();
  const READ = new Set(lsGet('azemori-v3-read', []));
  function markRead(id) { if (!READ.has(id)) { READ.add(id); lsSet('azemori-v3-read', [...READ]); } }

  // ───── 自前のダイアログ（キャンセル左・OK右） ─────
  function dialog(msg, buttons) {
    return new Promise(res => {
      $('dlgMsg').textContent = msg;
      const box = $('dlgBtns'); box.innerHTML = ''; box.classList.toggle('many', buttons.length > 3);
      buttons.forEach(b => {
        const el = document.createElement('button');
        el.className = 'pbtn' + (b.primary ? ' primary' : '');
        el.textContent = b.label;
        el.onclick = () => { $('dlg').classList.remove('on'); res(b.value); };
        box.appendChild(el);
      });
      $('dlg').classList.add('on');
    });
  }
  const confirmDlg = (msg, ok) => dialog(msg, [{ label: 'キャンセル', value: false }, { label: ok || 'OK', value: true, primary: true }]);
  let toastT = 0;
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1900); }
  function veil(text, on) { $('veilText').textContent = text || ''; $('veil').classList.toggle('on', on); }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const yen = n => (n < 0 ? '−' : '') + '¥' + Math.abs(Math.round(n)).toLocaleString('ja-JP');

  // ───── タイトルの箱庭（タイトル画面でだけ使う） ─────
  const world = $('world');
  let PX = 2;   // 1ドットの大きさ（CSSのpx）
  function pxSize() { PX = PIX.size($('app').clientWidth); return PX; }
  // タイトル：実際の小谷の写真（Kaz さん提供）を58色のドット絵にしたもの（tools/title_photo.py）。上は空を足して縦長に合わせる
  const TITLE_IMG = new Image(); let titleReady = false;
  TITLE_IMG.onload = () => { titleReady = true; if (screenName === 'title') bakeTitle(); };
  TITLE_IMG.src = 'data:image/png;base64,/*TITLEIMG*/';
  function bakeTitle() {
    const app = $('app'), w = app.clientWidth, h = app.clientHeight;
    pxSize();
    const lw = Math.round(w / PX), lh = Math.round(h / PX);
    const low = PIX.canvas(lw, lh), c = low.getContext('2d');
    if (!titleReady) {
      AZR.bake(w, h, AZ.newGame(7), { dpr: 1 / PX, pixel: true, month: 8, time: 0, D: 20, viewBottom: 0.72, horizon: -0.04, zoom: 1.2, panX: -0.4 });
      AZR.present(c); PIX.quantize(low, { dither: 0.5 }); PIX.show(world, low, PX); return;
    }
    // 続きのデータがあれば、そのころの季節の川（同じ場所の秋・冬）をタイトルに出す
    const sv = load(), tSea = !sv ? '' : sv.visit ? ({ newyear: 'w' }[sv.visit.id] || 's') : sv.turn >= 1 && sv.turn <= 6 ? 'a' : sv.turn >= 7 && sv.turn <= 12 ? 'w' : 's';
    const alt = tSea && window.SCENEIMG && SCENEIMG.get('title_' + tSea);
    if (alt) { c.imageSmoothingEnabled = false; const k2 = Math.max(lw / alt.naturalWidth, lh / alt.naturalHeight), sw = lw / k2, sh = lh / k2; c.drawImage(alt, (alt.naturalWidth - sw) / 2, (alt.naturalHeight - sh) * 0.6, sw, sh, 0, 0, lw, lh); PIX.show(world, low, PX); return; }
    const k = Math.max(1, lw / TITLE_IMG.width), iw = Math.round(TITLE_IMG.width * k), ih = Math.round(TITLE_IMG.height * k);
    const top = Math.max(0, lh - ih);
    // 空：写真のいちばん上の色から、上へ行くほど少し青く
    const g = c.createLinearGradient(0, 0, 0, top + 2);
    g.addColorStop(0, '#bfd0dc'); g.addColorStop(0.55, '#e4d8c4'); g.addColorStop(1, '#dfd3c0');
    c.fillStyle = g; c.fillRect(0, 0, lw, top + 2);
    PIX.quantize(low, { dither: 0.7 });
    c.imageSmoothingEnabled = false;
    c.drawImage(TITLE_IMG, Math.round((lw - iw) / 2), top, iw, ih);
    PIX.show(world, low, PX);
  }

  // ───── 一枚絵と立ち絵 ─────
  const sceneCv = $('scene'), portCv = $('portrait');
  const sceneCache = new Map();
  // 場所の絵の画像が読み込み終わったら、描きためた絵を捨てて描き直す
  if (window.SCENEIMG) SCENEIMG.onReady(() => { sceneCache.clear(); try { if (screenName === 'title') bakeTitle(); else if (S && S.mode === 'visit' && S.vs) drawStage(); } catch (e) {} });
  function season() { return { summer1: 'summer', summer2: 'summer', newyear: 'winter', gw: 'spring' }[S.visit.id]; }
  function tod(t) { return t < 120 ? 'morning' : t < 600 ? 'day' : t < 720 ? 'evening' : 'night'; }
  const TOD_NAME = { morning: '朝', day: '昼', evening: '夕方', night: '夜' };
  // v3.6：地図の下地（季節ごと）を、手のすいたときに先に作っておく（地図を開くのを速く）
  const warmed = {};
  function warmMap() { const s = season() || 'summer'; if (warmed[s]) return; warmed[s] = true; const go = () => { try { MAP2D.prewarm(s); } catch (e) { } }; if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 3000 }); else setTimeout(go, 800); }
  function drawStage() {
    if (S && S.visit) warmMap();
    const st = $('stage'), w = st.clientWidth, h = st.clientHeight;
    if (!w || !h) return;
    const loc = S.vs.loc;
    const grass = typeof loc === 'number' ? AZ.parcel(S, loc).grass : 0;
    const wx = V.weather(S), wxk = wx.raining ? (wx.id === 'snow' ? 'snow' : 'rain') : wx.id === 'yudachi' ? 'sun' : wx.id;
    const key = [loc, season(), tod(S.vs.time), Math.round(grass / 10), w, h, PX, wxk].join('|');
    let img = sceneCache.get(key);
    if (!img) {
      const o = { loc, season: season(), tod: tod(S.vs.time), grass, terrace: typeof loc === 'number' && AZ.def(loc).terrace, wx: wxk };
      img = PIX.bake(w, h, PX, (c, W2, H2) => SCENE.drawScene(c, W2, H2, o), { dither: 0.5 });
      if (sceneCache.size > 40) sceneCache.clear();
      sceneCache.set(key, img);
    }
    PIX.show(sceneCv, img, PX);
    $('placeChip').textContent = `${S.vs.house && /^houses/.test(loc) ? houseLabel(S.vs.house) : locName(loc)}・${TOD_NAME[tod(S.vs.time)]}${wx.raining ? '・' + (wx.id === 'snow' ? '雪' : '雨') : ''}`;
    const mk = typeof loc === 'string' && window.STORY ? STORY.markAt(S, loc) : '';
    const sm = $('stageMark'); sm.className = mk ? 'on' + (mk === '?' ? ' q' : '') : ''; sm.textContent = mk === '!' ? '！ 話したそうな人がいる' : mk === '?' ? '？ 頼みごと' : '';
  }
  // 地図に出す小さな顔：立ち絵の頭のところだけを切り出す
  const faceCache = new Map();
  function faceLow(look, shirt) {
    const key = look + '|' + (shirt || '');
    if (faceCache.has(key)) return faceCache.get(key);
    const src = portraitLow(look, 'normal', shirt, 40), c = src.getContext('2d'), d = c.getImageData(0, 0, src.width, src.height).data;
    let x0 = src.width, x1 = 0, y0 = src.height;
    for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if (d[(y * src.width + x) * 4 + 3] > 100) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; }
    const hh = Math.round((src.height - y0) * 0.56), w = Math.max(1, Math.min(x1 - x0 + 1, Math.round(hh * 1.1)));
    const cx = Math.round((x0 + x1) / 2), out = PIX.canvas(w, hh);
    out.getContext('2d').drawImage(src, cx - Math.floor(w / 2), y0, w, hh, 0, 0, w, hh);
    faceCache.set(key, out); return out;
  }
  let portraitKey = '';
  const portCache = new Map();
  // 立ち絵を小さく描き、減色して輪郭線を付ける
  // 立ち絵は、実写の生成画像から作ったドット絵（96×120）を使う。見た目の種類 → 絵
  const FACE_OF = { father: 'father', coop: 'coop', senpai: 'senpai', young: 'young', shopkeeper: 'shopkeeper', priest: 'priest', clerk: 'clerk', me: 'me',
    oldman: 'ownerOld', oldwoman: 'ownerOldW', midman: 'ownerHeir', midwoman: 'ownerMidW', share: 'ownerMidW', angler: 'angler' };
  // 持ち主は同じ絵を何人かで使うので、区画ごとに服の色を変える（あごより下の、肌でも白でもないところ）
  function tinted(base, shirt) {
    const n = parseInt(shirt.slice(1), 16), th = hue(n >> 16, (n >> 8) & 255, n & 255);
    const cv = PIX.canvas(base.width, base.height), c = cv.getContext('2d'); c.drawImage(base, 0, 0);
    const im = c.getImageData(0, 0, cv.width, cv.height), d = im.data, W = cv.width, y0 = Math.round(cv.height * 0.56), cx = W / 2;
    for (let y = y0; y < cv.height; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4; if (d[i + 3] < 128) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx / 255, sat = mx ? (mx - mn) / mx : 0, h0 = hue(r, g, b);
      if (v > 0.8 && sat < 0.2) continue;                                       // 白いシャツやえり
      if (v < 0.16) continue;                                                   // 輪郭や線
      const neck = Math.abs(x - cx) < W * 0.2 && y < cv.height * 0.82;          // 首のあたりの肌
      if (neck && h0 > 6 && h0 < 42 && sat > 0.22 && v > 0.38) continue;
      if (y < cv.height * 0.64 && Math.abs(x - cx) < W * 0.26) continue;        // あごの下（髪や首）
      const s2 = Math.min(0.5, Math.max(sat * 0.9, 0.22)), rgb = hsv2rgb(th, s2, v * 0.96);
      d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2];
    }
    c.putImageData(im, 0, 0); return cv;
  }
  function hue(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0; let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; return h < 0 ? h + 360 : h; }
  function hsv2rgb(h, s, v) { const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)]; }
  // 小さく出すときは整数分の一に縮める。各マスで一番多い色を採り、色を混ぜない
  function shrink(src, f) {
    const w = Math.ceil(src.width / f), h = Math.ceil(src.height / f), sd = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
    const cv = PIX.canvas(w, h), c = cv.getContext('2d'), im = c.createImageData(w, h), o = im.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const cnt = new Map(); let solid = 0;
      for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) { const sx = x * f + i, sy = y * f + j; if (sx >= src.width || sy >= src.height) continue; const q = (sy * src.width + sx) * 4; if (sd[q + 3] < 128) continue; solid++; const k = (sd[q] << 16) | (sd[q + 1] << 8) | sd[q + 2]; cnt.set(k, (cnt.get(k) || 0) + 1); }
      if (solid * 2 < f * f) continue;
      let best = 0, bn = -1; for (const [k, n] of cnt) if (n > bn) { bn = n; best = k; }
      const p = (y * w + x) * 4; o[p] = best >> 16; o[p + 1] = (best >> 8) & 255; o[p + 2] = best & 255; o[p + 3] = 255;
    }
    c.putImageData(im, 0, 0); return cv;
  }
  function photoPortrait(look, shirt, lh) {
    const id = FACE_OF[look]; if (!id || !window.FACES) return null;
    let base = FACES.get(id); if (!base) return null;
    if (shirt && /^(oldman|oldwoman|midman|midwoman)$/.test(look)) base = tinted(base, shirt);
    const f = lh >= base.height ? 1 : Math.ceil(base.height / Math.max(1, lh));
    return f > 1 ? shrink(base, f) : base;
  }
  function portraitLow(look, expr, shirt, lh) {
    const key = [look, expr, shirt || '', lh].join('|');
    let low = portCache.get(key);
    if (low) return low;
    low = photoPortrait(look, shirt, lh);
    if (low) { if (portCache.size > 60) portCache.clear(); portCache.set(key, low); return low; }
    const lw = Math.round(lh * 180 / 220);
    low = PIX.canvas(lw, lh);
    const c = low.getContext('2d'); c.setTransform(lw / 180, 0, 0, lh / 220, 0, 0);
    SCENE.drawPortrait(c, 180, 220, look, expr, shirt);
    c.setTransform(1, 0, 0, 1, 0, 0);
    PIX.quantize(low, { alpha: true, outline: '#24251f', dither: 0.25 });
    if (portCache.size > 60) portCache.clear();
    portCache.set(key, low);
    return low;
  }
  function showPortrait(p) {
    const key = p ? `${p.look}|${p.expr}|${p.shirt || ''}` : '';
    if (key === portraitKey) return;
    portraitKey = key;
    if (!p) { portCv.classList.add('off'); return; }
    const H = Math.round($('stage').clientHeight * 0.96);
    PIX.show(portCv, portraitLow(p.look, p.expr || 'normal', p.shirt, Math.round(H / PX)), PX);
    portCv.classList.remove('off');
  }

  // ───── 人物と場所 ─────
  const CNAME = { coop: '組合長', share: '共同利用の会', senpai: '先輩', young: '移住してきた若手' };
  const VILL = { shop: 'shopkeeper', shrine: 'priest', stream: 'angler' };
  function ownerP(pid, expr) { const o = SCENE.ownerLook(pid, AZ.def(pid).type); return { look: o.look, shirt: o.shirt, expr: expr || 'normal', name: W.OWNER_NAMES[pid] }; }
  function castP(id, expr) { const name = CNAME[id] || (SCENE.CAST[id] && SCENE.CAST[id].name) || ''; return { look: id, expr: expr || 'normal', name }; }
  function ambient() {
    const loc = S.vs.loc;
    if (loc === 'home') return castP('father');
    for (const [cid, pl] of Object.entries(W.CONTRACTOR_PLACE)) if (cid !== 'share' && pl === loc && (cid !== 'young' || S.youngMet)) return castP(cid);
    if (loc === 'town') return castP('clerk');
    if (VILL[loc]) return castP(VILL[loc]);
    if (/^houses/.test(loc) && S.vs.house) return V.ownerPresent(S, S.vs.house) ? ownerP(S.vs.house) : null;   // v3.7：訪ねた家の人だけ（留守なら誰も出さない）
    if (/^houses/.test(loc)) { const area = W.placeOf(loc).area; const p = S.parcels.find(q => AZ.def(q.id).area === area && V.ownerPresent(S, q.id)); if (p) return ownerP(p.id); }
    return null;
  }
  function locName(loc) { return typeof loc === 'number' ? AZ.def(loc).name : W.placeOf(loc).name; }
  const STATE_NAME = { neat: '整っている', grow: '草が伸びてきた', rough: '荒れ始めている', ruin: '荒れ放題' };
  const PLACE_TEXT = {
    home: '実家の縁側。父がうちわで風を送っている。', hall: '小谷集会所。裏に共同利用の会の草刈機がある。', shop: '駅前のお好み焼き屋。鉄板の上で、ソースの焦げるにおいがする。',
    pond: 'ため池。水面を風が渡っていく。', houses0: '入口の家々。生け垣の向こうから話し声がする。', houses1: '中ほどの家々。軒先に干し柿の棚がある。', houses2: '奥の家々。空き家が目立つ。',
    barn: '営農組合の倉庫。トラクターが並んでいる。', senpai: '先輩の家。庭で草刈機の手入れをしている。', shrine: '神社。杉の木陰が涼しい。',
    youngh: '移住してきた若手の家。古民家を自分で直したらしい。', stream: '沢。水の音が涼しい。', pass: '峠道。谷の田んぼが一望できる。', town: '町。ホームセンターと市役所がある。',
  };
  function idleText() {
    const loc = S.vs.loc;
    if (typeof loc === 'number') {
      const p = AZ.parcel(S, loc), d = AZ.def(loc);
      const who = V.ownerLine(S, loc);
      const st = p.status === 'contract' ? `契約（${C.PLANS[p.plan].name}）` : p.consulted ? '相談を受けている' : '';
      const boar = p.boar ? (p.fenced ? '。まわりに柵が張ってある' : p.beast === 'deer' ? '。稲が食いちぎられ、シカの足あとがある' : '。土が掘り返され、イノシシの足あとがある') + (p.trap ? '。箱わなが仕掛けてある' : '') : '';
      return `${d.name}。${STATE_NAME[AZ.stateOf(p.grass)]}${boar}。持ち主：${who}${st ? '。' + st : ''}`;
    }
    if (/^houses/.test(loc) && V.houseHours(S, S.vs.house) !== 'ok') return V.houseHours(S, S.vs.house) === 'early' ? `${S.vs.house ? houseLabel(S.vs.house) : PLACE_TEXT[loc]}。まだ朝早い。人の家は9時を過ぎてから訪ねよう。` : `${S.vs.house ? houseLabel(S.vs.house) : PLACE_TEXT[loc]}。夕飯どきだ。今日はもう訪ねるのはやめておこう。`;
    if (/^houses/.test(loc) && S.vs.house) {
      const pid = S.vs.house, q = AZ.parcel(S, pid), t = AZ.def(pid).type;
      if (!V.ownerPresent(S, pid)) return `${houseLabel(pid)}。${t === 'heir' ? '雨戸が閉まっている。空き家のようだ。' : '呼んでも返事がない。留守のようだ。'}`;
      if (!q.met) return `${houseLabel(pid)}。${{ phone: '電話で相談を受けた持ち主の家だ。', via: '父を通して草刈りを頼んできた持ち主の家だ。' }[V.contactOf(S, pid)] || ''}庭先で、だれかが草取りをしている。`;
      const ms = mowState(pid);
      // v3.14：4月の更新の話し合いのあと、はじめて訪ねたときの持ち主のひと言
      const rn = S.renewal && S.visit && (S.renewal.seenVisit = S.renewal.seenVisit || S.visit.id) === S.visit.id && S.renewal.list.find(x => x.pid === pid);   // 更新のあと、はじめての帰省のあいだだけ
      const rline = rn ? `${W.OWNER_NAMES[pid]}「${{ ok: '料金の話は聞いとるよ。ようしてもろうとるけえ、ええんよ。', half: '上げる言われてもねえ、うちも年金暮らしじゃけえ。半分で堪えてもろうて、助かったわ。', keep: '悪いけど、今の料金のままで頼むね。それ以上は出せんのよ。', leave: 'ごめんね。あの料金じゃと、うちには続けられんかったんよ。', down: '料金を下げてくれたんじゃね。ありがとね。' }[rn.outcome]}」` : '';
      return `${houseName(pid)}。${rline}${AZ.def(pid).name}の持ち主の家。${ms === 'ok' ? 'この帰省のうちは、田畑を刈らせてもらえる。' : q.status === 'contract' ? '' : '田畑を刈るには、まず「刈らせて」と頼んでみよう。'}`;
    }
    if (/^houses/.test(loc)) {
      const area = W.placeOf(loc).area;
      const n = S.parcels.filter(q => AZ.def(q.id).area === area && V.ownerPresent(S, q.id) && !q.met).length;
      return PLACE_TEXT[loc] + (n ? `まだ会っていない地主が${n}人いる。` : '');
    }
    return PLACE_TEXT[loc] || '';
  }

  // ───── 会話の窓 ─────
  const MSG = [];
  let typing = null;
  function say(p, text) { MSG.push({ p, text }); }
  function narr(text) { MSG.push({ p: null, text }); }
  // v3.8：下の欄の高さが変わっても、コマンドが隠れないように、すぐ下から並べる
  function fitCmds() { const m = $('msg'), c = $('cmds'); if (!m || !c) return; const was = c.style.top; c.style.top = ''; const t = m.offsetTop + m.offsetHeight + 14; if (t > c.offsetTop) c.style.top = t + 'px'; if (c.style.top !== was) c.scrollTop = 0; }
  function renderMsg() { renderMsg0(); requestAnimationFrame(fitCmds); }
  try { new ResizeObserver(() => fitCmds()).observe($('msg')); } catch (e) { /* 古い端末では描くたびに合わせるだけ */ }
  function renderMsg0() {
    const box = $('msg'), nm = $('msgName'), tx = $('msgText');
    clearInterval(typing && typing.t); typing = null;
    if (!MSG.length) {
      box.classList.add('idle');
      // 選択肢を待っているときは、問いかけの言葉を残しておく
      const pd = window.STORY && S && S.mode === 'visit' ? STORY.st(S).pending : null;
      if (pd) {
        let who = pd.who, line;
        if (pd.request) line = STORY.REQUESTS[who].text;
        else if (pd.talk) { const e = TALK.BYID[pd.talk], ls = TALK.reread(pd.talk), l = ls[ls.length - 1] || ['n', '', '']; line = l[2]; if (l[0] === 'n') who = 'n'; else if (l[0] === 'me') who = 'n'; void e; }
        else { const ch = (who === 'family' ? STORY.FAMILY : STORY.CH[who]).find(c => c.id === pd.chapter); const l = ch.lines[ch.lines.length - 1]; line = l[2]; if (l[0] === 'n') who = 'n'; }
        const P2 = STORY.PEOPLE[who] ? { look: STORY.PEOPLE[who].look, expr: 'normal', name: STORY.PEOPLE[who].name } : TALK.pidOf(who) ? ownerP(TALK.pidOf(who)) : null;
        nm.textContent = P2 ? P2.name : ''; tx.className = P2 ? '' : 'narr'; tx.textContent = line;
        showPortrait(P2 || ambient());
        $('cmds').classList.remove('wait');
        return;
      }
      nm.textContent = '';
      tx.className = 'narr'; tx.textContent = idleText();
      showPortrait(ambient());
      $('cmds').classList.remove('wait');
      return;
    }
    const m = MSG[0];
    box.classList.remove('idle');
    if (m.chg) {
      nm.textContent = ''; tx.className = 'chg';
      tx.innerHTML = m.chg.map(([t, k]) => `<span class="${k}">${t}</span>`).join('');
      $('cmds').classList.add('wait');
      return;
    }
    nm.textContent = m.p ? m.p.name : ''; nm.classList.toggle('me', !!(m.p && m.p.me));
    tx.className = m.p ? (m.p.me ? 'me' : '') : 'narr';
    showPortrait(m.p);
    $('cmds').classList.add('wait');
    // 文字を少しずつ出す（触ると全部出る）
    let i = 0; tx.textContent = '';
    const full = m.text;
    typing = { full, t: setInterval(() => { i += 1; tx.textContent = full.slice(0, i); if (i >= full.length) { clearInterval(typing.t); typing = null; } }, 25) };
  }
  function advanceMsg() {
    if (typing) { clearInterval(typing.t); $('msgText').textContent = typing.full; typing = null; return; }
    if (MSG.length) { MSG.shift(); seenLine(); renderMsg(); if (!MSG.length) afterMessages(); }
  }
  // 2周目：読んだ会話を飛ばす（設定）
  function seenLine() { /* 読んだ行は renderMsg の前に飛ばす */ }
  $('msg').onclick = advanceMsg;
  // v3.10：会話は、場所の絵や下の欄など、画面のどこを押しても進む（ボタンや上の帯は除く）
  $('visit').addEventListener('click', e => {
    if (!MSG.length && !typing) return;
    if (e.target.closest('#msg, .topbar, .over, button:not(.cmd), #dlg')) return;
    if (e.target.closest('#cmds') && !$('cmds').classList.contains('wait')) return;
    advanceMsg();
  });
  // 長押しの間は早送り
  let holdT = 0;
  $('msg').addEventListener('pointerdown', () => { clearTimeout(holdT); holdT = setTimeout(function loop() { if (!MSG.length) return; advanceMsg(); holdT = setTimeout(loop, 110); }, 450); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(k => $('msg').addEventListener(k, () => clearTimeout(holdT)));
  function afterMessages() { renderCmds(); checkNight(); }

  // ───── 数字の変化 ─────
  function snap() { return { rep: S.rep, money: S.money, st: S.vs ? S.vs.stamina : 100, exp: S.vs && V.me(S) ? V.me(S).exp : 0, ch: Object.fromEntries(STORY.ORDER.map(k => [k, STORY.chaptersRead(S, k)])), orel: Object.assign({}, STORY.st(S).rel), met: S.parcels.filter(p => p.met).length, known: S.parcels.filter(p => p.known).length, cons: S.parcels.filter(p => p.consulted).length }; }
  // パワプロのサクセスのように、会話や出来事のあとに、同じ欄で数字の変化を続けて出す（体力と時刻は上の欄で動くので出さない）
  function changes(a, b) {
    const out = [];
    const sg = d => (d > 0 ? '+' : '−') + Math.abs(d).toLocaleString('ja-JP');
    if (b.rep !== a.rep) out.push([`地域の信頼　${sg(b.rep - a.rep)}`, b.rep > a.rep ? 'up' : 'down']);
    const dm = Math.round(b.money - a.money); if (dm) out.push([`お金　${sg(dm)}円`, dm > 0 ? 'up' : 'down']);
    // v3.2：仲は数字で出さない。物語が進んだことと、がっかりさせたことだけを言葉で出す
    for (const k of Object.keys(b.ch)) if (b.ch[k] > a.ch[k]) { const pg = STORY.progress(S, k); out.push([`${CNAME[k] || STORY.PEOPLE[k].name}の話が進んだ（${pg.done}/${pg.total}）`, 'up']); }
    for (const k of Object.keys(b.orel)) if (b.orel[k] < a.orel[k]) out.push([`${STORY.PEOPLE[k].name}を、がっかりさせた`, 'down']);
    const de = Math.round(b.exp - a.exp); if (de > 0) out.push([`経験点　+${de}`, 'up']);
    if (b.known > a.known) out.push(['田の持ち主が分かった', 'info']);
    if (b.cons > a.cons) out.push(['相談を受けた', 'info']);
    return out;
  }
  function pushChanges(a, b) {
    const ch = changes(a, b);
    if (ch.length) MSG.push({ p: null, chg: ch });
    flashMeter(a.st, b.st);
  }
  function flashMeter(a, b) {
    const d = Math.round(b - a); if (!d) return;
    const el = $('tSt'); el.classList.remove('dn', 'upf'); void el.offsetWidth; el.classList.add(d < 0 ? 'dn' : 'upf');
  }

  // ───── せりふ ─────
  const CLUE_HINT = ['昔は米を作りよったはずじゃがのう', '盆には帰ってきよる言うとったかね', '名字は覚えとるんじゃが……'];
  const OWNER_LINE = {
    neighbor: ['worry', 'まだ自分で刈りよるんじゃが、もう腰がのう。春まではなんとかするよ。'],
    remote: ['worry', '盆にしか帰れんけえ、草がずっと気になっとったんよ。写真で様子が分かるなら頼みたいわ。'],
    seller: ['normal', '誰か借りてくれる人がおりゃあ、それが一番なんじゃがのう。'],
    free: ['smile', '役場の窓口で安う頼めるなら、それで十分よ。'],
    heir: ['worry', '相続はしたんですけど、どこがうちの田んぼかも分からんのです。'],
  };
  function relLine(cid) {
    const r = S.rel[cid];
    if (r >= C.REL.good) return ['smile', 'あんたの頼みなら、夏でも何とかするよ。'];
    if (r >= C.REL.work) return ['smile', '何かあったら言うてくれ。遠くからでも手伝うけえ。'];
    if (cid === 'young') return ['smile', '草刈りは好きなんです。いつでも声をかけてください。'];
    return ['normal', 'おう、帰っとったんか。親父さんは元気にしとるか。'];
  }
  function linesFor(e) {
    switch (e.kind) {
      case 'deer': narr('道の脇の藪から、シカが飛び出してきた！'); narr('急ブレーキで、ぎりぎり止まった。何年か前にも、この道でシカとぶつかったことがある。'); if (e.bush) narr('道ぞいの田が荒れて、藪が道のきわまで来ている。'); break;
      case 'cityhall': case 'cull': narr(e.text + '。'); break;
      case 'arrive': {
        const id = S.visit.id;
        say(castP('father', 'smile'), { summer1: 'おかえり。暑かったじゃろ。ゆっくりしんさい。', newyear: 'おう、寒い中よう帰ったのう。', gw: '連休か。田植えの時期に、ちょうどええわ。', summer2: 'おかえり。一年、ようやったのう。' }[id]);
        if (id === 'summer1') narr('7日間の夏休み。実家の田んぼも、谷の田んぼも、ずいぶん草が伸びていた。');
        else if (id === 'summer2') narr('5日間の夏休み。一年前に見た谷が、どう変わったか。自分の目で確かめに行こう。');
        else narr(`${S.visit.days}日間の${AZ.visitDef(id).name}。電話と写真でしか見ていなかった谷を、自分の目で見て回ろう。`);
        break;
      }
      case 'event':
        if (e.story === 'cutter') { say(castP('father', 'worry'), '納屋に古い刈払機があるんじゃが、エンジンがかからんのよ。'); say(castP('father'), '町のホームセンターで見てもろうたら、直るかもしれん。それまでは鎌じゃのう。'); narr('いま手元にあるのは鎌だけ。刈払機は、町で借りる・直す・買うことができる。'); }
        else if (e.practice && e.pkey === 'ura') { say(castP('father', 'smile'), '助かったわ。裏は狭いけえ、機械より鎌のほうが早いんよ。'); narr('石垣のきわまで刈り切った。刈払機が手に入っても、入り組んだところは鎌を持っていこう。'); }
        else if (e.practice) { say(castP('father', 'smile'), 'おう、鎌の使い方は忘れとらんかったか。'); narr('夕方、父と並んで家の前の田を刈った。手のひらに、子どもの頃の感覚が戻ってきた。'); }
        else if (/一斉草刈りに出た/.test(e.text)) { say(castP('coop', 'smile'), '朝早うからご苦労さん。若いもんがおると助かるわ。'); narr('集落の人と並んで法面を刈った。顔と名前が少し一致してきた。'); }
        else if (/寄り合い/.test(e.text)) { narr('寄り合いで、遠くからでも谷の田を預かる「窓口」の話をした。'); say(ownerP(1), '岡田です。入口の大田、誰か借りてくれりゃええんじゃが。'); say(ownerP(12), '大西です。うちの奥の大田も、同じ悩みよ。'); say(castP('young', 'smile'), 'はじめまして。去年こっちに越してきました。草刈りなら手伝えますよ。'); narr('窓口を開いた。これで地主さんからの相談を受けられる。'); }
        else if (e.tondo) {
          narr('集会所の前の田に、青竹を組んだやぐらが立っていた。しめ縄や門松、子どもの書き初めが積んである。');
          say(castP('coop', 'smile'), '火を入れるで。下がっときんさいよ。');
          narr('竹がパン、パンとはぜる。火の粉が冬の空に舞い上がった。書き初めが高く上がると、字が上手になるらしい。');
          narr('残り火で餅を焼いて食べた。これを食べると、一年、病気をせんのだそうだ。');
          if (e.clean) say(castP('coop', 'smile'), '会場の田、きれいに刈ってあったのう。燃え広がらんで助かったわ。');
          if (e.pid) say(ownerP(e.pid, 'smile'), `${W.OWNER_NAMES[e.pid]}です。火の番をしよったら、あんたの話が出てのう。`);
        }
        else if (/墓参り/.test(e.text)) { say(castP('father'), 'あそこの家も、息子さんらは大阪じゃ。相続した田んぼのことは、正月に親戚が集まったときに話が出るじゃろう。'); }
        else narr(e.text);
        break;
      case 'meet': {
        const t = AZ.def(e.pid).type, L = OWNER_LINE[t], p = AZ.parcel(S, e.pid);
        if (e.tale) { narr(`― ${W.OWNER_NAMES[e.pid]}の話「${e.tale.title}」 ―`); e.tale.lines.forEach(l => narr(l[2])); }
        else say(ownerP(e.pid, L[0]), L[1]);
        if (e.wishNew && p.status !== 'contract') say(ownerP(e.pid, 'normal'), STORY.WISH_LINES[C.TYPES[t].pref]);
        break;
      }
      case 'contract': {
        if (e.accepted) { say(ownerP(e.pid, 'smile'), e.r && e.r.gamble ? 'あんたがそこまで言うんなら、任せてみようかね。' : 'ほんなら、よろしゅう頼みます。'); narr(e.text + '。'); break; }
        const [line, fix] = STORY.rejectLines(e.r || {});
        say(ownerP(e.pid, 'worry'), line); if (fix) narr(fix);
        break;
      }
      case 'ask': { const [line, fix] = STORY.askLines(e.pid, e); say(ownerP(e.pid, e.accepted ? 'smile' : 'worry'), line); if (fix) narr(fix); break; }
      case 'order': say(castP(e.cid, 'smile'), `${AZ.def(e.pid).name}じゃな。伸びてきたら、こっちで刈っとくけえ。`); break;
      case 'open': narr(e.text + '。'); break;
      case 'chat': {
        const t = e.talk; if (!t) break;
        if (t.kind === 'chapter') narr(`― ${t.who === 'family' ? '家族' : STORY.PEOPLE[t.who].name}の物語「${t.title}」 ―`);
        if (t.kind === 'chapter' && OPT.skip && READ.has(t.chapter)) { narr(`「${t.title}」`); break; }
        if (t.kind === 'chapter') markRead(t.chapter);
        sayLines(t.lines);
        break;
      }
      case 'choice': if (e.reply) sayLines(e.reply); if (e.text) narr(e.text + '。'); break;
      case 'mow':
        if (e.yamaba) { const r = S.vs.results[S.vs.results.length - 1]; if (r && r.line) say(ownerP(e.pid, r.grade === 'poor' ? 'worry' : 'smile'), r.line.text); narr(`山場「${AZ.def(e.pid).name}」の出来：${GRADE_NAME[e.grade]}。`); if (e.item) { narr(`草の下から出てきた${e.item}を、${W.OWNER_NAMES[e.pid]}に渡した。`); say(ownerP(e.pid, 'smile'), STORY.findLine(e.pid)); } }
        else if (e.trial) { const ln = STORY.yamabaLine(e.pid, e.grade); if (ln) say(ownerP(e.pid, e.grade === 'poor' ? 'worry' : 'smile'), ln.text); narr(`${AZ.def(e.pid).name}の出来：${GRADE_NAME[e.grade]}。${e.fee ? `お礼に${e.fee.toLocaleString('ja-JP')}円をいただいた。` : ''}${e.grade === 'great' || e.grade === 'good' ? '契約の話も、聞いてもらえそうだ。' : ''}`); }
        else narr(`${AZ.def(e.pid).name}をさっと刈った。作業の前と後を写真に撮った。`);
        break;
      case 'shop': say(castP('clerk', 'smile'), { rent: '今日の閉店までに返してくださいね。', repair: 'キャブレターの掃除とプラグの交換で、ちゃんと動くようになりましたよ。', buy: 'これは軽うて振りやすいですよ。', member: '', ride: '' }[e.item] || 'ありがとうございます。'); if (e.item === 'member') narr('共同利用の会に入った。機械の入る田なら、乗用の草刈機を借りられる。'); if (e.item === 'ride') narr('乗用の草刈機を借りた。今日は機械の入る田を、半分の時間で刈れる。'); break;
      case 'care': narr(e.text + '。刃が光を返した。'); break;
      case 'okonomi': case 'yaku': break;   // 一枚絵のあとで書く
      default: if (e.text) narr(e.text);
    }
  }
  // v3.18：会話の行（自分の言葉は「自分」の名前で、相手の顔のまま）
  function sayLines(lines) {
    const pOf = (who, expr) => STORY.PEOPLE[who] ? { look: STORY.PEOPLE[who].look, expr: expr || 'normal', name: STORY.PEOPLE[who].name } : TALK.pidOf(who) ? ownerP(TALK.pidOf(who), expr || 'normal') : null;
    const w0 = (lines.find(l => pOf(l[0])) || [])[0];
    let last = w0 ? pOf(w0) : null;
    for (const [who, expr, text] of lines) {
      if (who === 'n' || who === 'family') narr(text);
      else if (who === 'me') { if (last) say(Object.assign({}, last, { name: '自分', me: true }), text); else narr(text); }
      else { last = pOf(who, expr); if (last) say(last, text); else narr(text); }
    }
  }
  const talkName = who => STORY.PEOPLE[who] ? STORY.PEOPLE[who].name : TALK.pidOf(who) ? W.OWNER_NAMES[TALK.pidOf(who)] : '';
  const GRADE_NAME = { great: '見事', good: 'よい', ok: 'ふつう', poor: 'いまひとつ' };
  // 行動の前後で増えた日誌から、会話を作る
  function runStep(fn) {
    const before = snap(), n = S.vs ? S.vs.today.length : 0, day = S.visit ? S.visit.day : null;
    const r = fn();
    if (S.mode === 'visit' && (day === null || S.visit.day === day)) for (const e of S.vs.today.slice(n)) linesFor(e);
    pushChanges(before, snap());
    return r;
  }

  // ───── コマンド ─────
  function chip(a) {
    const out = [], cv = V.costView(S, a.min || 0, a.st || 0);
    if (a.min) out.push(`${a.min}分`); else out.push('すぐ');
    if (cv.st) out.push(`体力${cv.st}`);
    if (a.price) out.push(yen(a.price));
    return out.join('・');
  }
  function nextEvent() { return V.pendingEvents(S).filter(e => V.canJoin(S, e)).sort((a, b) => a.time - b.time)[0]; }
  let cmdsKey = '';
  function renderCmds() {
    const box = $('cmds'); box.innerHTML = '';
    const ck = S && S.vs ? `${S.visit && S.visit.day}|${S.vs.loc}|${S.vs.house}` : ''; if (ck !== cmdsKey) { cmdsKey = ck; box.scrollTop = 0; }   // 場所が変わったら上から
    if (!S || S.mode !== 'visit') return;
    const add = (label, sub, cls, fn) => {
      const b = document.createElement('button'); b.className = 'pbtn cmd ' + (cls || '');
      b.innerHTML = `${label}${sub ? `<small>${sub}</small>` : ''}`; b.onclick = fn; box.appendChild(b); return b;
    };
    const chs = choicesNow();
    if (chs.length) { chs.forEach(c => add(c.label, c.sub, 'wide', () => doChoose(c.id))); return; }
    const ev = nextEvent();
    if (ev && ev.time <= S.vs.time + 20) {
      add(`${ev.name}${ev.practice ? '' : 'に出る'}`, `${W.placeOf(ev.place).name}・${V.clock(ev.time)}〜`, 'key wide', () => doJoin(ev));
      add(ev.practice ? '今日はやめておく' : '出ない', ev.skipFine ? '出不足金3,000円' : '', 'wide', () => { runStep(() => V.skipEvent(S, ev.id)); save(); refresh(); });
      return;
    }
    const acts = V.actions(S);
    // 山場（今日の大事な作業）
    for (const a of acts.filter(x => x.id === 'yamaba')) { const b = add(`山場：自分で刈る`, a.why === 'rain' ? '雨の日は見合わせ' : `${a.kind}・目安${a.min}分・体力${V.costView(S, a.min, a.st).st}${a.fuelShort ? '・燃料なし（鎌で）' : ''}`, 'key wide', () => doAct(a)); if (!a.can) b.classList.add('dim'); }
    if (ev) add(`${V.clock(ev.time)} ${ev.name}へ`, W.placeOf(ev.place).name, 'key wide', () => doJoin(ev));
    // 話す
    for (const a of acts.filter(x => x.id === 'chat')) {
      const b = add((a.mark === '!' ? '！ ' : a.mark === '?' ? '？ ' : '') + a.label, chip(a), a.mark === '!' ? 'key' : '', () => doAct(a));
      if (!a.can) b.classList.add('dim');
    }
    for (const a of acts.filter(x => x.id === 'ochat')) { const b = add(a.label, chip(a), '', () => doAct(a)); if (!a.can) b.classList.add('dim'); }   // v3.18：持ち主との世間話
    for (const a of acts.filter(x => x.id === 'phone')) { const b = add('家族に電話する', chip(a), '', () => doAct(a)); if (!a.can) b.classList.add('dim'); }
    // 刈る（さっと）
    for (const a of acts.filter(x => x.id === 'mow')) { const b = add('刈る', a.why === 'rain' ? '雨の日は見合わせ' : `目安${a.min}分・${{ kama: '鎌', cutter: '刈払機', ride: '乗用' }[a.tool]}${a.fuelShort ? '（燃料が足りない）' : ''}`, '', () => doAct(a)); if (!a.can) b.classList.add('dim'); }
    // 段取り
    const arr = acts.filter(x => x.group === 'arrange');
    if (arr.length >= 1 && arr.length <= 3) arr.forEach(a => { const b = add(a.label, chip(a), '', () => doAct(a)); if (!a.can) b.classList.add('dim'); });
    else if (arr.length) add('段取り…', `${arr.length}件`, '', () => openPick('段取り', arr.map(x => ({ label: x.label, sub: chip(x), fn: () => doAct(x), dim: !x.can }))));
    // 道具
    const tools = acts.filter(x => x.group === 'tool');
    if (tools.some(x => x.id === 'tool')) add(S.vs.loc === 'hall' ? '共同利用の会' : 'ホームセンター', S.vs.loc === 'hall' ? '乗用の草刈機' : '借りる・直す・買う', '', openShop);
    for (const a of acts.filter(x => x.id === 'cull')) { const b = add('市役所：獣の相談', `駆除を頼む・${a.min}分`, '', () => doAct(a)); if (!a.can) b.classList.add('dim'); }
    for (const a of acts.filter(x => x.id === 'cityhall')) { const b = add('市役所', `田の持ち主を調べる・${a.min}分`, '', () => { if (!a.can2) { toast('いま調べられる田はない'); return; } doAct(a); }); if (!a.can || !a.can2) b.classList.add('dim'); }
    for (const a of tools.filter(x => x.id === 'care')) { const b = add('道具の手入れ', chip(a), '', () => doAct(a)); if (!a.can) b.classList.add('dim'); }
    // 休む
    for (const a of acts.filter(x => x.group === 'rest')) { const b = add(a.label.replace(/（.*）/, ''), a.id === 'tea' ? `体力+${V.VCONF.TEA}` : a.id === 'okonomi' ? `${a.min}分・体力+${V.VCONF.OKONOMI.st}・${yen(a.price)}〜` : a.id === 'yaku' ? `${a.min}分・材料代${yen(a.price)}・ミニゲーム` : `${a.min}分・体力+${V.VCONF.NAP}`, '', () => doAct(a)); if (!a.can) b.classList.add('dim'); }
    add('移動する', '地図', '', openMove);
    const last = V.isLastNight(S);
    add(last ? (S.visit.id === 'summer2' ? '縁側へ' : '帰りの支度をする') : '今日はここまで', '', S.visit.id === 'summer2' && last ? 'key' : '', async () => {
      const ok = await confirmDlg(last ? (S.visit.id === 'summer2' ? '縁側で、この一年を思い返します。' : '荷物をまとめて、埼玉へ帰ります。') : `${V.clock(S.vs.time)}。今日はここまでにして、家に帰ります。`, last ? '進む' : '家に帰る');
      if (ok) endDayFlow();
    });
  }
  function openPick(title, items) {
    const box = $('pickBody'); box.innerHTML = `<h3>${title}</h3>`;
    const list = document.createElement('div'); list.className = 'pickList';
    items.forEach(it => {
      if (it.area) { const h = document.createElement('div'); h.className = 'pickArea'; h.textContent = it.area; list.appendChild(h); return; }
      const b = document.createElement('button'); b.className = 'pbtn pick' + (it.here ? ' here' : ''); if (it.dim) b.style.opacity = .5;
      b.innerHTML = `${it.dot ? `<i class="dot" style="background:${it.dot}"></i>` : ''}<span class="l">${it.label}${it.note ? `<small>${it.note}</small>` : ''}</span><span class="c">${it.sub || ''}</span>`;
      b.onclick = () => { $('ovPick').classList.remove('on'); it.fn(); };
      list.appendChild(b);
    });
    box.appendChild(list);
    $('ovPick').classList.add('on');
  }
  $('pickClose').onclick = () => $('ovPick').classList.remove('on');
  const GRASS_COL = { neat: '#9ad86a', grow: '#d8cc4e', rough: '#d88a36', ruin: '#a24a30' };   // v3.10：地図の中の色と同じ
  function placeNote(pl) {
    const id = pl.id;
    if (/^houses/.test(id)) { const n = S.parcels.filter(q => AZ.def(q.id).area === pl.area && V.ownerPresent(S, q.id) && !q.met).length; return n ? `まだ会っていない地主 ${n}人` : '地主の家々'; }
    if (id === 'hall') return '集会所・共同利用の会';
    for (const [cid, p] of Object.entries(W.CONTRACTOR_PLACE)) if (p === id && cid !== 'share') return cid === 'young' && !S.youngMet ? 'まだ知り合っていない' : `${CNAME[cid]}・${S.rel[cid] >= C.REL.good ? '頼りになる' : S.rel[cid] >= C.REL.work ? '仕事を頼める' : 'まだ頼めない'}`;
    if (VILL[id]) return SCENE.CAST[VILL[id]].name;
    if (id === 'home') return '父・麦茶・昼寝・道具の手入れ';
    if (id === 'town') return 'ホームセンター・店員';
    return '';
  }
  function openMove() { openMap(); }
  function openMoveList() {
    const items = [];
    ['入口', '中ほど', '奥'].forEach((areaName, a) => {
      items.push({ area: areaName });
      for (const pl of W.PLACES.filter(p => p.area === a)) {
        const c = V.walkCost(S, pl.id);
        items.push({ label: pl.name, note: placeNote(pl), sub: pl.id === S.vs.loc ? 'ここ' : `${c.min}分`, here: pl.id === S.vs.loc, dim: !V.canSpend(S, c.min, c.st).ok, fn: () => goTo(pl.id) });
      }
      for (const p of S.parcels.filter(q => AZ.def(q.id).area === a)) {
        const c = V.walkCost(S, p.id), sv = AZ.seen(S, p.id), d = AZ.def(p.id);
        const st = sv.level === 'never' ? 'まだ見ていない' : STATE_NAME[AZ.stateOf(p.grass)];
        const tag = p.status === 'contract' ? '・契約' : p.consulted ? '・相談あり' : '';
        items.push({ label: `${p.id}. ${d.name}`, note: `${st}${tag}`, dot: sv.level === 'never' ? '#c4c4bc' : GRASS_COL[AZ.stateOf(p.grass)], sub: p.id === S.vs.loc ? 'ここ' : `${c.min}分`, here: p.id === S.vs.loc, dim: !V.canSpend(S, c.min, c.st).ok, fn: () => goTo(p.id) });
      }
    });
    items.push({ area: '町' });
    const tc = V.walkCost(S, 'town');
    items.push({ label: '町', note: placeNote(W.placeOf('town')), sub: `軽トラで${tc.min}分`, dim: !V.canSpend(S, tc.min, tc.st).ok, fn: () => goTo('town') });
    openPick('どこへ行く？', items);
  }

  // ───── 行動 ─────
  async function goTo(target) {
    if (target === S.vs.loc) return;
    const r = runStep(() => V.moveTo(S, target));
    if (!r.ok) { toast(r.reason === 'stamina' ? '体力が足りない' : '今日はもう時間がない'); return; }
    await fadeStage();
    save(); refresh();
  }
  async function fadeStage() {
    const st = $('stage'); st.style.transition = 'opacity .09s'; st.style.opacity = 0.25; await sleep(90);
    drawStage(); st.style.opacity = 1;
  }
  function choicesNow() {
    if (!S || !window.STORY) return [];
    const pd = STORY.st(S).pending; if (!pd) return [];
    if (pd.request) { const r = STORY.REQUESTS[pd.who], m = V.reqMin(S, r.min); return [{ id: 'accept', label: '引き受ける', sub: `${m}分・体力${V.costView(S, m, r.st).st}` }, { id: 'decline', label: '今日は断る', sub: '' }]; }
    if (pd.talk) { const e = TALK.BYID[pd.talk]; return e ? e.ch.map(c => ({ id: c.id, label: c.lb, sub: '' })) : []; }
    const list = pd.who === 'family' ? STORY.FAMILY : STORY.CH[pd.who], ch = list.find(c => c.id === pd.chapter);
    return ch.choices.map(c => ({ id: c.id, label: c.label, sub: c.money ? `${c.money.toLocaleString('ja-JP')}円` : c.min ? `${c.min}分` : '' }));
  }
  function doChoose(id) {
    const r = runStep(() => V.act(S, 'choose', id));
    if (!r.ok) { toast(r.reason === 'time' ? '今日はもう時間がない' : r.reason === 'stamina' ? '体力が足りない' : r.reason === 'money' ? 'お金が足りない' : 'いまは選べない'); return; }
    save(); refresh();
  }
  function failMsg(r) { if (r.reason === 'asked') return 'この帰省のうちは、もう頼めない'; if (r.reason === 'already') return 'もう刈らせてもらえることになっている'; if (r.reason === 'closed') return '窓口を開いてから'; if (r.reason === 'same') return '同じ種類では、この帰省のうちは持ちかけられない'; if (r.reason === 'gambled') return 'この帰省のうちは、もう持ちかけられない'; if (r.reason === 'wait') return 'しばらく間をおこう'; return r.reason === 'stamina' ? '体力が足りない' : r.reason === 'time' ? '今日はもう時間がない' : r.reason === 'money' ? 'お金が足りない' : r.reason === 'access' ? '機械が入らない田です' : 'いまはできない'; }
  function doAct(a, opts) {
    if ((a.id === 'yamaba' || a.id === 'mow') && a.why === 'rain') { narr(V.weather(S).name === '夕立' ? '夕立だ。……濡れた法面で刈払機を振るのは危ない。今日の草刈りはやめておこう。' : '雨か。……濡れた法面は滑る。草刈りは休もう。'); renderMsg(); return; }
    if (a.id === 'yamaba' || a.id === 'mow') return openMow(a);
    if (a.id === 'propose' && !opts && a.why) { toast(failMsg({ reason: a.why })); return; }
    if (a.id === 'propose' && !opts) {
      const info = AZ.ownerInfo(a.arg);
      const p = AZ.parcel(S, a.arg), rj = p.reject && p.reject.key === AZ.whenKey(S) ? p.reject.plans : [];
      return openPick(`${W.OWNER_NAMES[a.arg]}に持ちかける`, [].concat(p.wishKnown ? [{ area: `「${STORY.WISH_SHORT[info.pref]}」` }] : [], Object.keys(C.PLANS).map(k => ({ label: C.PLANS[k].name, note: rj.includes(k) ? '断られた' : { cut: '草を刈るだけ', watch: '刈る＋写真で様子を知らせる', full: '刈る＋写真＋帳簿まで任せる' }[k], sub: `年${yen(AZ.feeOf(a.arg, k, S.priceMul))}`, dim: rj.includes(k), fn: () => doAct(a, { plan: k }) }))));
    }
    if (a.id === 'yaku' && !opts) {
      if (S.money < V.VCONF.OKONOMI.yaku) { toast('お金が足りない'); return; }
      say(castP('shopkeeper', 'smile'), '焼いてみるかね。材料代だけでええよ。へらはこれ、使いんさい。');
      OKOYAKI.open({ menu: 'soba', sound: OPT.sound ? 0.5 : 0, onDone: r => doAct(a, { grade: r.grade }) });
      return;
    }
    if (a.id === 'okonomi' && !opts) {
      const P = V.VCONF.OKONOMI.price;
      return openPick('お好み焼き屋　品書き', [{ area: '「何にする？　そばか、うどんか」' }].concat(Object.keys(P).map(k => ({ label: OKONOMI.MENU[k], note: { soba: 'いちばんふつうの一枚', udon: 'そばの代わりに、うどん', ika: 'イカ天をキャベツに混ぜて、香ばしく', negi: '上にねぎを山盛り' }[k], sub: yen(P[k]), dim: S.money < P[k], fn: () => doAct(a, { menu: k }) }))));
    }
    if (a.id === 'order' && !opts) {
      const list = S.parcels.filter(p => p.status === 'contract' && !(C.CONTRACTORS[a.arg].machine && !AZ.def(p.id).machine));
      if (!list.length) { toast('頼める契約区画がない'); return; }
      return openPick(`${CNAME[a.arg]}に頼む区画`, list.map(p => ({ label: `${p.id}. ${AZ.def(p.id).name}`, note: (S.orders && S.orders[p.id]) ? `${CNAME[S.orders[p.id]]}に頼んでいる` : '', sub: yen(AZ.jobCost(S, p.id, a.arg, 'mow', 30)) + '/回', fn: () => doAct(a, { pid: p.id }) })));
    }
    const r = runStep(() => V.act(S, a.id, a.arg, opts));
    if (!r.ok) { toast(failMsg(r)); return; }
    if (a.id === 'okonomi') { save(); refreshTop(); openOkonomi(r.menu, r.first); return; }
    if (a.id === 'yaku') narr(`自分で焼いた一枚を、へらで切って食べた。${{ great: '店で食べるのと変わらん。', good: 'なかなかの出来だ。', ok: '形はともかく、うまい。', poor: '形は崩れたが、味は悪くない。' }[r.grade]}`);
    if (a.id === 'tea') narr('冷えた麦茶を一気に飲んだ。体が少し軽くなった。');
    if (a.id === 'nap') narr('縁側で昼寝をした。風鈴の音で目が覚めた。');
    save(); refresh();
  }
  async function doJoin(ev) {
    if (ev.time > S.vs.time + 20) { const ok = await confirmDlg(`${V.clock(ev.time)}の「${ev.name}」まで待って、${W.placeOf(ev.place).name}へ行きます。`, '行く'); if (!ok) return; }
    if (ev.practice) { openPractice(ev); return; }
    const r = runStep(() => V.joinEvent(S, ev.id));
    if (!r.ok) { toast('もう間に合わない'); refresh(); return; }
    await fadeStage();
    save(); refresh();
  }
  function openMow(a) {
    const d = AZ.def(a.arg), p = AZ.parcel(S, a.arg);
    if (!V.canSpend(S, 10, a.st).ok) { toast('体力が足りない'); return; }
    const gearInfo = V.mowGear(S, a.arg);
    const y = S.vs.yamaba.find(x => x.key === a.yamaba);
    MOWER.open({
      pid: a.arg, name: a.id === 'yamaba' ? `山場：${d.name}` : d.name, size: d.size, sound: OPT.sound ? 0.5 : 0, leftTip: STORY.chaptersRead(S, 'senpai') >= 1, terrace: d.terrace, field: !!d.field, boar: !!p.boar, find: a.id === 'yamaba' ? STORY.findItem(a.arg) : null, crops: !!d.field && d.type === 'neighbor' && p.grass < 70, grass: p.grass, baseMin: a.min, tool: a.tool, gear: gearInfo, season: y ? y.season : season(),
      maxMin: V.dayEnd(S) - S.vs.time, stamina: Math.round(S.vs.stamina), stCost: Math.round(a.st * V.stMul(S, S.vs.time, a.min)),
      vendorCost: AZ.jobCost(S, a.arg, 'coop', 'mow', p.grass),
      judge: res => { const g = V.gradeOf(res, res.rest); return { grade: g, gradeName: '出来：' + GRADE_NAME[g], line: a.id === 'yamaba' ? STORY.yamabaLine(a.arg, g) : null }; },
      onDone: res => {
        if (res.cancelled) { toast('刈らずに戻った'); return; }
        const r = runStep(() => V.act(S, a.id, a.arg, { res, rest: res.rest }));
        if (!r.ok) { toast(failMsg(r)); return; }
        save(); refresh();
      },
    });
  }
  // 1日目の夕方：父と家の前の田を鎌で刈る（練習）
  function openPractice(ev) {
    MOWER.open({
      pid: 0, name: ev.field || '家の前の田（父と練習）', size: 'S', sound: OPT.sound ? 0.5 : 0, terrace: false, grass: ev.grass || 60, baseMin: 60, tool: 'kama', gear: null, season: 'summer',
      maxMin: 120, stamina: Math.round(S.vs.stamina), stCost: ev.st || 10, vendorCost: 0, ...(ev.id === 'ura' ? { seed: 7, stones: 4 } : {}),
      onDone: res => { runStep(() => V.practice(S, res, ev.id)); save(); refresh(); },
    });
  }
  let nightAsked = false;
  async function checkNight() {
    if (!S || S.mode !== 'visit' || nightAsked || MSG.length) return;
    const v = S.vs;
    if (v.restToday === S.visit.day && v.time >= V.dayEnd(S)) { v.restToday = 0; endDayFlow(); return; }
    if (v.time >= V.dayEnd(S) - 10 || v.stamina <= 2) {
      nightAsked = true;
      await dialog(v.stamina <= 2 ? 'くたくたになった。今日はここまでにしよう。' : V.isLastNight(S) ? '帰る時間になった。' : '日が暮れた。家に帰ろう。', [{ label: V.isLastNight(S) ? '進む' : '家に帰る', value: true, primary: true }]);
      nightAsked = false;
      endDayFlow();
    }
  }
  async function endDayFlow() {
    MSG.length = 0;
    const r = V.endDay(S);
    save();
    showDiary(r);
  }
  // v3.3：朝の父のひと言は季節ごとに
  const MORNING = {
    summer: ['今日はどこへ行くんね？ 暑うなる前に動いたほうがええで。', '朝ごはん、ちゃんと食べていきんさいよ。', '昨日はよう働いたのう。無理せんようにな。', '組合の倉庫に、誰かおるかもしれんで。'],
    winter: ['冷えるのう。出るんなら、ちゃんと着込んでいきんさいよ。', '朝ごはん、ちゃんと食べていきんさいよ。', '霜が下りとる。日が当たってからのほうが、田は歩きやすいで。', '人の家は、9時を過ぎてから行きんさいよ。'],
    spring: ['田植えの季節じゃ。どこの家も、朝から田に出とるで。', '朝ごはん、ちゃんと食べていきんさいよ。', '昨日はよう働いたのう。無理せんようにな。', '組合の倉庫に、誰かおるかもしれんで。'],
  };


  // ───── ホームセンター（町）と共同利用の会（集会所） ─────
  const ITEM_DESC = {
    rent: '今日1日だけ使える。燃料は満タンで借りられる。刈る時間が鎌の半分になる。',
    repair: '納屋にあった父の刈払機を直す。3時間預ける。借りるものより少し幅が広く、速い。燃料は缶から入れる。',
    buy: '軽くて刈る幅が広い（借りるものの1.5倍近く）。いちばん速く刈れる。満タンにして渡してくれる。',
    can1: '混合燃料。1缶で満タン1回分（中くらいの田1枚ほど）。6缶まで持てる。', can3: '混合燃料を3缶。1缶で満タン1回分。', can5: '混合燃料を5缶。1缶で満タン1回分。',
    member: '会に入ると、機械の入る田で乗用の草刈機を借りられる（1日2,400円）。',
    ride: '機械の入る田なら、刈払機の半分の時間で刈れる。棚田には入れない。',
  };
  const SHOP_LINE = { rent: '今日の閉店までに返してくださいね。燃料は満タンにしてあります。', repair: 'キャブレターの掃除とプラグの交換で、動くと思います。', buy: 'これは軽くて振りやすいですよ。燃料も入れておきますね。', can1: '混合燃料ですね。火の気のない所に置いてください。', can3: '3缶ですね。重いので、車まで運びましょうか。', can5: 'たくさんですね。夏の草には、それくらいあると安心です。', member: '', ride: '' };
  function openShop() {
    renderShop(null);
    $('ovShop').classList.add('on');
  }
  function renderShop(lastId) {
    const hall = S.vs.loc === 'hall';
    const st = $('shopStage'), w = st.clientWidth || 340, h = 120;
    const low = PIX.bake(w, h, PX, (c, W2, H2) => SCENE.drawScene(c, W2, H2, { loc: hall ? 'hall' : 'hc', season: season(), tod: 'day' }), { dither: 0.4 });
    PIX.show($('shopScene'), low, PX);
    PIX.show($('shopClerk'), portraitLow(hall ? 'coop' : 'clerk', lastId ? 'smile' : 'normal', null, Math.round(h / PX)), PX);
    document.querySelector('#ovShop .shopMsg b').textContent = hall ? '組合長（共同利用の会）' : 'ホームセンターの店員';
    $('shopMsg').textContent = lastId ? (SHOP_LINE[lastId] || 'ありがとの。') : hall ? '会の草刈機は、皆で直しながら使うとるんよ。' : 'いらっしゃいませ。草刈りの道具なら、こちらの棚ですよ。';
    $('shopMoney').textContent = yen(S.money);
    $('shopHave').innerHTML = `${V.VCONF.STAGES[V.stage(S)].name}<span class="pips">${'■'.repeat(V.VCONF.STAGES[V.stage(S)].lv)}${'□'.repeat(5 - V.VCONF.STAGES[V.stage(S)].lv)}</span>${hall ? '' : `<small class="fuelHave">燃料：タンク${V.cutterNow(S) ? Math.round(V.tankOf(S) / V.VCONF.TANK * 100) + '%' : '—'}・缶${V.gear(S).cans}</small>`}`;
    const box = $('shopList'); box.innerHTML = '';
    for (const it of V.toolItems(S)) {
      const b = document.createElement('button'); b.className = 'pbtn pick shopItem'; b.disabled = !it.ok;
      b.innerHTML = `<span class="l">${it.label.replace(/（.*）/, '')}<small>${ITEM_DESC[it.id]}${it.why ? `<em>${it.why}</em>` : ''}</small></span><span class="c">${yen(it.price)}</span>`;
      b.onclick = async () => {
        if (it.price >= 8000) { const ok = await confirmDlg(`${it.label.replace(/（.*）/, '')}（${yen(it.price)}）`, '払う'); if (!ok) return; }
        const r = runStep(() => V.act(S, 'tool', it.id));
        if (!r.ok) { toast(failMsg(r)); return; }
        MSG.length = 0; save(); renderShop(it.id); refreshTop();
        if (r.gift) toast('納屋にあった父の混合燃料を1缶もらった（缶+1）');
      };
      box.appendChild(b);
    }
  }
  $('shopClose').onclick = () => { $('ovShop').classList.remove('on'); refresh(); };
  function refreshTop() {
    const v = S.vs;
    paintHud();
  }

  // ───── 夜の成長（絵日記と同じ1枚の中で） ─────
  function growHtml() {
    const m = V.me(S);
    let h = `<h3 class="sub">成長</h3><div class="growRow"><span>経験点</span><b style="font-weight:400;font-size:calc(20px*var(--fs))">${m.exp}</b><label style="margin-left:auto;font-size:13px"><input type="checkbox" id="growAutoChk" ${m.auto ? 'checked' : ''}> 毎晩おまかせで上げる</label></div>`;
    for (const [key, a] of Object.entries(V.VCONF.ABIL)) {
      const lv = m.lv[key], cost = V.raiseCost(S, key), can = V.canRaise(S, key);
      h += `<div class="abil${can ? ' can' : ''}"><div class="n">${a.name}<span class="pips">${'■'.repeat(lv)}${'□'.repeat(4 - lv)}</span><small>${a.desc}</small></div><button class="pbtn${can ? ' primary' : ''}" data-raise="${key}" ${can ? '' : 'disabled'}>${cost === null ? '最大' : `上げる<small>経験点${cost}</small>`}</button></div>`;
    }
    return h;
  }
  function bindGrow(box) {
    box.querySelectorAll('[data-raise]').forEach(b => { b.onclick = () => { V.raise(S, b.dataset.raise); save(); const g = box.querySelector('.growBox'); g.innerHTML = growHtml(); bindGrow(box); }; });
    const chk = box.querySelector('#growAutoChk'); if (chk) chk.onchange = () => { V.me(S).auto = chk.checked; if (chk.checked) V.autoRaise(S); save(); const g = box.querySelector('.growBox'); g.innerHTML = growHtml(); bindGrow(box); };
  }

  // ───── 朝のカード（きょうのこと・話したそうな人・行く末） ─────
  function goalText() {
    const y = V.yamabaToday(S);
    if (y) return `山場：${AZ.def(y.pid).name}を自分で刈る（${W.OWNER_NAMES[y.pid]}の頼み）`;
    const ev = V.pendingEvents(S).sort((a, b) => a.time - b.time)[0];
    if (ev) return `${V.clock(ev.time)}から${ev.name}（${W.placeOf(ev.place).name}）に出る`;
    if (V.isLastNight(S)) return '昼過ぎに埼玉へ帰る。それまでに、やり残しを片付ける';
    return '';
  }
  // 行く末：結末の名前と ●○。full のときは条件も並べる（数字は出さず、ゲージと目盛り）
  function gaugeHtml(g) {
    if (!g) return '';
    const w = Math.max(0, Math.min(1, g.v / g.max)) * 100;
    return `<span class="gauge"><i style="width:${w}%"></i>${g.mark !== undefined ? `<u style="left:${g.mark / g.max * 100}%"></u>` : ''}</span>`;
  }
  function topRoads(n) {
    const opts = STORY.endingOptions(S).filter(o => o.id !== 'close' && o.id !== 'fail');
    const score = o => o.closed ? -1 : o.conds.filter(c => c.ok).length / Math.max(1, o.conds.length);   // 閉じた道は後ろへ
    return n ? opts.slice().sort((a, b) => score(b) - score(a)).slice(0, n) : opts;
  }
  const roadNext = o => o.ok || o.closed ? '' : (o.next || (o.conds.find(c => !c.ok) || {}).text || '');
  function roadsHtml(n) {
    const list = topRoads(n);
    // v3.5：印だけでなく、次にやることを文で出す
    return `<div class="roads${n ? ' mini' : ''}">${list.map(o => o.closed ? `<div class="road closed"><b>${o.name}</b><span class="next">${o.next}</span></div>` : `<div class="road${o.ok ? ' ok' : ''}"><b>${o.name}<span class="pips2">${o.conds.map(c => c.ok ? '●' : '○').join('')}</span></b>${n ? `<span class="next">${o.ok ? 'この道を選べる' : `次は：${o.next || (o.conds.find(c => !c.ok) || {}).text || ''}`}</span>` : o.conds.map(c => `<span class="cond${c.ok ? ' ok' : ''}">${c.ok ? '●' : '○'} ${c.text}${c.ok ? '' : gaugeHtml(c.gauge)}${!c.ok && c.how ? `<small class="how">→ ${c.how}</small>` : ''}</span>`).join('')}</div>`).join('')}</div>`;
  }
  function faceCanvas(look, mark, size) {
    const w = document.createElement('div'); w.className = 'face';
    const cv = document.createElement('canvas'); PIX.show(cv, portraitLow(look, 'smile', null, Math.round((size || 64) / PX)), PX); w.appendChild(cv);
    if (mark) { const m = document.createElement('i'); m.className = 'mark' + (mark === '?' ? ' q' : ''); m.textContent = mark === '!' ? '！' : '？'; w.appendChild(m); }
    return w;
  }
  function openMorning() {
    return new Promise(res => {
      const di = V.dayInfo(S), g = goalText();
      // v3.8：会える人だけ（まだ会っていない若手は出さない）。行く末の「次は」に出てくる人を、きょうのおすすめとして大きく
      const who = STORY.ORDER.filter(k => STORY.present(S, k) && (STORY.nextChapter(S, k) || STORY.hasRequest(S, k)));
      const nexts = topRoads(2).map(roadNext).filter(Boolean);
      let rec = who.filter(k => nexts.some(t => t.includes(STORY.PEOPLE[k].name))).slice(0, 2);
      if (!rec.length) rec = who.filter(k => STORY.nextChapter(S, k)).slice(0, 1);
      const recWhy = k => { const o = topRoads(2).find(r => roadNext(r).includes(STORY.PEOPLE[k].name)); return o ? `行く末「${o.name}」に近づく` : '話の続きがある'; };
      const box = $('mornBody');
      const wid = V.wxOf(S, S.visit.day), wxLine = { sun: '', cloud: '', yudachi: '昼すぎから夕立が来そうだ。刈るなら早めに。', rain: '一日、雨。草刈りは休み。人に会うにはいい日だ。', snow: '雪がうっすら積もっている。' }[wid];
      const yd = (S.vs.yamaba || []).find(y => y.delayed && y.day === S.visit.day && !y.done);
      box.innerHTML = `<h3>${di.label}　<span class="wxbig">${V.WX.NAME[wid]}</span></h3><div class="d">${{ summer1: '夏休み', newyear: '年末年始', gw: '連休', summer2: '夏休み' }[S.visit.id]}　${di.day}/${di.days}日目</div>
        ${wxLine ? `<div class="voice">${wxLine}</div>` : ''}${yd ? '<div class="voice">雨で延びた草刈りの頼みが、今日にずれた。</div>' : ''}
        ${g ? `<div class="goal">きょうは　${g}</div>` : ''}
        <div class="voice">${STORY.innerVoice(S)}</div>
        ${rec.length ? '<h3 class="sub rech">きょうのおすすめ</h3><div class="faces rec"></div>' : ''}${who.length > rec.length ? `<div class="othersh">${rec.length ? 'ほかに話せる人' : '話せる人'}</div><div class="faces small"></div>` : ''}
        <h3 class="sub" style="margin-top:14px">行く末</h3>${roadsHtml(2)}`;
      const put = (sel, k, size, why) => { const f = faceCanvas(STORY.PEOPLE[k].look, STORY.nextChapter(S, k) ? '!' : '?', size); f.title = STORY.PEOPLE[k].name; const nm = document.createElement('small'); nm.textContent = STORY.PEOPLE[k].name; f.appendChild(nm); if (why) { const y = document.createElement('em'); y.textContent = why; f.appendChild(y); } box.querySelector(sel).appendChild(f); };
      rec.forEach(k => put('.faces.rec', k, 96, recWhy(k)));
      who.filter(k => !rec.includes(k)).forEach(k => put('.faces.small', k, 44));
      $('ovMorning').classList.add('on');
      $('mornGo').onclick = () => { $('ovMorning').classList.remove('on'); res('go'); };
      const rb = $('mornRest'); rb.style.display = V.canRest(S) ? '' : 'none';
      rb.onclick = async () => {
        const ev = V.pendingEvents(S)[0];
        const ok = await dialog(`今日は何もしない日にする？\n1回の帰省で1日だけ。${ev ? `${ev.name}には出ない。` : ''}`, [{ label: 'やめる', value: false }, { label: '休む', value: true, primary: true }]);
        if (!ok) return;
        $('ovMorning').classList.remove('on'); res('rest');
      };
    });
  }

  // ───── 地図から移動する（谷の箱庭に印を置く） ─────
  const PIN_GLYPH = { home: 'home', hall: 'hall', shop: 'shop', pond: 'pond', barn: 'barn', senpai: 'person', shrine: 'shrine', youngh: 'person', stream: 'stream', pass: 'pass' };
  const SHORT = { home: '実家', hall: '集会所', shop: 'お好み焼き屋', pond: 'ため池', houses0: '入口の家々', barn: '組合の倉庫', senpai: '先輩', shrine: '神社', houses1: '中の家々', youngh: '移住者', stream: '沢', pass: '峠', houses2: '奥の家々' };
  let mapSel = null;
  // v3.2：持ち主の家の呼び名。分かるまでは「民家」
  function houseName(pid) { const m = /^(.+?)(さん|の|家)/.exec(W.OWNER_NAMES[pid]); return `${m ? m[1] : W.OWNER_NAMES[pid]}さん宅`; }
  function houseKnown(pid) { return V.contactOf(S, pid) !== 'none'; }
  function houseLabel(pid) { return houseKnown(pid) ? houseName(pid) : '民家'; }
  // 田畑の状態：ok 刈れる／ask 持ち主に頼めば刈れるかも／who 持ち主が分からない／none 刈る田ではない
  function mowState(pid) {
    const q = AZ.parcel(S, pid), y = V.yamabaToday(S);
    if (q.status === 'converted' || q.exit) return 'none';
    if ((y && y.pid === pid) || V.mayMow(S, pid)) return 'ok';
    return houseKnown(pid) ? 'ask' : 'who';
  }
  const MSTATE = { ok: '刈れる', ask: '頼めば', who: '？', none: '—' };
  // v3.1：真上から見た地図（実際の小谷の位置関係をもとにしたドット絵。src/map2d.js）。横に動かして見る
  function openMap() {
    const box = $('ovMap'); box.classList.add('on');
    const sea = season(), grass = {}, contract = {}, tracks = [];
    const gstate = {};
    for (const q of S.parcels) { if (AZ.seen(S, q.id).level !== 'never') { grass[q.id] = q.grass; gstate[q.id] = AZ.stateOf(q.grass); } if (q.status === 'contract') contract[q.id] = true; if (q.boar) tracks.push(q.id); }
    const state = {}; const y0 = V.yamabaToday(S);
    for (const q of S.parcels) { const ms = mowState(q.id); state[q.id] = y0 && y0.pid === q.id ? 'yamaba' : ms === 'ok' && q.status === 'contract' ? 'contract' : ms === 'none' ? null : ms; }
    const homes = {}; for (const q of S.parcels) homes[q.id] = houseKnown(q.id) ? 'known' : 'unknown';
    const low = MAP2D.draw({ season: sea, grass, gstate, contract, tracks, state, homes });
    const cv = $('mapCanvas'), MW = MAP2D.W * PX, MH = MAP2D.H * PX; PIX.show(cv, low, MW / low.width);   // v3.6：地図は1マス＝2×2画素の細かさ
    const inner = $('mapInner'), zw = $('mapZoom'); zw.style.width = MW + 'px'; zw.style.height = MH + 'px'; mapDim = [MW, MH]; applyZoom(mapZ);
    const pins = $('mapPins'); pins.innerHTML = '';
    // 選んだ区画の囲みと、山場の点滅は重ね絵で（地図は描き直さない）
    for (const id of ['mapSel', 'mapBlink']) { const o = $(id); o.width = MW; o.height = MH; o.getContext('2d').clearRect(0, 0, o.width, o.height); }
    const yp = Object.keys(state).find(k => state[k] === 'yamaba');
    if (yp) paintOutline('mapBlink', +yp, '#ffffff', false, 3);   // 山場は白い太枠の点滅
    pins.onclick = e => { if (e.target !== pins) return; const r = pins.getBoundingClientRect(), pid = MAP2D.parcelAt((e.clientX - r.left) / mapZ / PX, (e.clientY - r.top) / mapZ / PX); if (pid) selectPin(pid); };
    const at = (x, y) => [x * MAP2D.T * PX, y * MAP2D.T * PX];
    // 実在の建物は、呼び名だけの小さな札（押せない）
    const list = [], fixed = [];
    for (const [id, p] of Object.entries(MAP2D.PLACES)) if (p.real && !W.placeOf(id)) { const [x, y] = at(p.x, p.y + 1.6); fixed.push({ x, y: y + 6 }); const l = document.createElement('div'); l.className = 'mlab'; l.textContent = p.name; l.style.left = x + 'px'; l.style.top = y + 'px'; pins.appendChild(l); }
    for (const pl of W.PLACES) { const m = MAP2D.PLACES[pl.id]; if (!m || /^houses/.test(pl.id)) continue; const [x, y] = at(m.x, m.y); list.push({ id: pl.id, x, y, label: SHORT[pl.id] || pl.name, kind: 'place' }); }
    { const [x, y] = at(MAP2D.TOWN.x, MAP2D.TOWN.y); list.push({ id: 'town', x, y, label: '町へ', kind: 'town' }); }
    for (const q of S.parcels) { const h = MAP2D.HOMES[q.id]; const [x, y] = at(h.x, h.y); list.push({ id: 'h' + q.id, x, y, label: houseKnown(q.id) ? houseName(q.id) : '', kind: 'house' + (houseKnown(q.id) ? '' : ' unknown'), pid: q.id }); }
    // 田畑は、区画の形のまま押せる（印は置かない。状態は地図の枠と色で見せる）
    for (const q of S.parcels) {
      // v3.5：区画は地図の線に沿った形。押す場所は形そのもの（地図を押したドットから区画を引く）。ここには読み上げ用の小さな印だけ置く
      const cc = MAP2D.parcelCenter(q.id), [x0, y0p] = at(cc.x, cc.y);
      const b = document.createElement('button'); b.className = 'mpar' + (isHere(q.id) ? ' here' : '');
      b.style.left = (x0 - 22) + 'px'; b.style.top = (y0p - 22) + 'px'; b.style.width = '44px'; b.style.height = '44px';   // v3.10：小さい区画も押しやすく（真ん中の44px四方は必ず押せる）
      b.dataset.pin = String(q.id); b.setAttribute('aria-label', `${AZ.def(q.id).name}（${{ yamaba: '今日の山場', contract: '契約', ok: '刈ってよい', ask: '持ち主に頼めば刈れるかも', who: '持ち主が分からない' }[state[q.id]] || ''}）`);
      if (isHere(q.id)) b.innerHTML = '<i class="me">▼</i>';
      b.onclick = () => selectPin(q.id);
      pins.appendChild(b);
    }
    for (let it = 0; it < 30; it++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, need = 40, d = Math.hypot(dx, dy) || 1;   // v3.6：印＋札で背が高くなったので広めに
      if (d < need) { const k = (need - d) / 2 / d; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; }
    }
    for (let it = 0; it < 10; it++) for (const a of list) for (const f of fixed) { const dx = a.x - f.x, dy = a.y - f.y, d = Math.hypot(dx, dy) || 1; if (d < 36) { a.x += dx / d * (36 - d); a.y += dy / d * (36 - d); } }   // 実在の目印の札とも重ならない
    // 印が田畑の上に重ならないように、田畑の上のふちへ逃がす（田畑は区画の形のまま押せるため）
    const prs = S.parcels.map(q => { const r = MAP2D.PARCELS[q.id].r, [a, b2] = at(r[0], r[1]), [c2, d] = at(r[2], r[3]); return [a, b2, c2, d]; });
    for (let k = 0; k < 2; k++) for (const it of list) for (const [a, b2, c2, d] of prs) if (it.x > a - 28 && it.x < c2 + 28 && it.y > b2 && it.y < d + 22) it.y = b2 - 2;
    for (const a of list) for (const f of fixed) { const dx = a.x - f.x, dy = a.y - f.y; if (Math.abs(dx) < 34 && Math.abs(dy) < 30) a.x = f.x + (dx >= 0 ? 34 : -34); }
    // v3.6：田畑のふちへ逃がしたあとに重なった印と札を、横にずらしてほどく（札の幅を見込む）
    const FSK = OPT.fs || 1.2, wOf = it => Math.max(22, (it.label || '').length * 12 * FSK + 14 + (it.kind === 'town' ? 22 : 0) + (it.kind === 'place' && STORY.markAt(S, it.id) ? 20 : 0));
    for (let it2 = 0; it2 < 20; it2++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, need = (wOf(a) + wOf(b)) / 2 + 4;
      if (Math.abs(b.y - a.y) < 40 && Math.abs(dx) < need) { const k = (need - Math.abs(dx)) / 2, sg = dx >= 0 ? 1 : -1; a.x -= sg * k; b.x += sg * k; }
    }
    for (const a of list) for (const f of fixed) { const dx = a.x - f.x, need = wOf(a) / 2 + 26; if (a.y > f.y - 12 && a.y < f.y + 42 && Math.abs(dx) < need) a.x = f.x + (dx >= 0 ? need : -need); }   // 動かない目印の札（駅・学校など）からも離す
    for (const a of list) a.x = Math.max(wOf(a) / 2 + 2, Math.min(MW - wOf(a) / 2 - 2, a.x));   // 地図の外にはみ出さない
    for (const it of list) {
      const b = document.createElement('button');
      const here = isHere(it.id);
      b.className = `mpin ${it.kind}` + (here ? ' here' : '');
      b.style.left = it.x + 'px'; b.style.top = it.y + 'px';
      const mk = it.kind === 'place' || it.kind === 'town' ? STORY.markAt(S, it.id) : '';
      // v3.6：家と場所は丸い印（ドット絵）を札の下に
      const mkImg = it.kind.startsWith('house') ? MAP2D.markerURL(houseKnown(it.pid) ? 'gold' : 'grey', 'house', houseKnown(it.pid) ? { R: '#a8482e' } : { R: '#6a6c70' }) : it.kind === 'place' ? MAP2D.markerURL(it.id === 'home' ? 'red' : 'navy', PIN_GLYPH[it.id] || 'person', it.id === 'shrine' ? { R: '#c9c2b0' } : null)   /* 鳥居は石づくり */ : '';
      const mkSz = Math.round(17 * MAP2D.W * PX / MAP2D.FW);
      b.innerHTML = `${mkImg ? `<img class="mk" alt="" src="${mkImg}" style="width:${mkSz}px;height:${mkSz}px">` : ''}${it.label ? `<span>${it.label}</span>` : (mkImg ? '' : '<b class="dot"></b>')}${here ? '<i class="me">▼</i>' : ''}${mk ? `<i class="mark${mk === '?' ? ' q' : ''}">${mk === '!' ? '！' : '？'}</i>` : ''}`;
      b.dataset.pin = String(it.id);
      b.setAttribute('aria-label', pinName(it.id));
      if (!here && !doableAt(it.id).length) b.classList.add('dim');
      b.onclick = () => selectPin(it.id);
      pins.appendChild(b);
    }
    // いまいる所が見えるように動かす
    const sc = $('mapScroll'), me = list.find(x => isHere(x.id)) || list.find(x => x.id === S.vs.loc);
    sc.scrollLeft = me ? Math.max(0, me.x * mapZ - sc.clientWidth / 2) : 0;
    sc.scrollTop = me ? Math.max(0, me.y * mapZ - sc.clientHeight / 2) : 0;
    mapSel = null; mapIdle(); legend();
  }
  // 凡例（はじめて地図を開いたときだけ開いておく）
  function legend() {
    const box = $('mapLegend'), open = !!lsGet('azemori-v3-legend2', false);
    box.innerHTML = `<button class="lg-t" type="button">凡例 ${open ? '▲' : '▼'}</button>${open ? `<div class="lg-b">
      <div class="lg-h">中の色：草の具合</div>
      <div class="lg-row"><span><i class="sw g neat"></i>整っている</span><span><i class="sw g grow"></i>伸びてきた</span><span><i class="sw g rough"></i>荒れ始め</span><span><i class="sw g ruin"></i>荒れ放題</span></div>
      <div><i class="sw g none"></i>色なし：まだ見ていない</div>
      <div class="lg-h">枠：刈れるかどうか</div>
      <div><i class="sw yamaba"></i>白い太枠の点滅：今日の山場</div><div><i class="sw contract"></i>金の二重枠：契約した田畑</div><div><i class="sw ok"></i>白い枠：刈ってよい（頼まれた）</div>
      <div><i class="sw ask"></i>白い点線：持ち主に頼めば刈れるかも</div><div><i class="sw who"></i>枠なし：持ち主が分からない</div><div><b class="dot"></b>丸い印：持ち主の家（分かると金色と名前）</div></div>` : ''}`;
    box.querySelector('.lg-t').onclick = () => { lsSet('azemori-v3-legend2', !open); legend(); };
  }
  // ───── v3.8：おすすめの行動（誰が困っているか・何ができるか）。地図の「どこへ行く？」と、場面の下の欄で同じものを使う ─────
  let advCache = { k: '', v: [] };
  function advice(max) {
    if (!S || S.mode !== 'visit' || !S.vs || !S.visit) return [];
    // 同じ状態なら計算し直さない（地図を開くたびに家ごとの「できること」を確かめると重いので）
    const k = [S.visit.id, S.visit.day, S.vs.time, S.vs.loc, S.vs.house, Math.round(S.vs.stamina), S.money, S.vs.ate, STORY.st(S).done.length, JSON.stringify(STORY.st(S).todayCh), S.parcels.map(p => `${p.status}${p.met ? 1 : 0}${p.known ? 1 : 0}${p.wishKnown ? 1 : 0}${p.consulted ? 1 : 0}${p.boar ? 1 : 0}${p.trap || ''}${p.request || ''}${Math.round(p.grass)}`).join(',')].join('|');
    if (advCache.k === k) return advCache.v.slice(0, max || 3);
    const all = adviceAll(); advCache = { k, v: all }; return all.slice(0, max || 3);
  }
  function adviceAll() {
    const out = [], seen = new Set();
    const add = (prio, key, l1, l2, target) => { if (seen.has(key) || target === undefined || target === null) return; seen.add(key); out.push({ prio, key, l1, l2, target }); };
    const place = id => typeof id === 'number' || /^h\d+$/.test(id) ? pinName(id) : id === 'town' ? '町' : W.placeOf(id).name;
    // 1. 今日の山場
    const y = V.yamabaToday(S);
    if (y) add(100, 'y', `${W.OWNER_NAMES[y.pid]}が、${AZ.def(y.pid).name}の草に困っている`, `${AZ.def(y.pid).name}へ・今日の山場（自分で刈る）`, y.pid);
    // 2. このあとの行事
    const ev = V.pendingEvents(S).sort((a, b) => a.time - b.time)[0];
    if (ev && W.placeOf(ev.place)) add(90, 'ev', `${V.clock(ev.time)}から${ev.name}`, `${place(ev.place)}へ・${ev.practice ? (ev.id === 'ura' ? '父の頼み・鎌で石垣のきわまで' : '父と一緒に刈る（草刈りの練習）') : '出ると地域の信頼が上がる'}`, ev.place);
    // 3. 困っている持ち主・契約を持ちかけられる持ち主（その家にいるつもりで、できることを確かめる）
    const keep = { loc: S.vs.loc, house: S.vs.house };
    try {
      for (const q of S.parcels) {
        if (!houseKnown(q.id) || !V.ownerPresent(S, q.id) || q.status === 'contract') continue;
        S.vs.loc = 'houses' + AZ.def(q.id).area; S.vs.house = q.id;
        const acts = V.actions(S), nm = W.OWNER_NAMES[q.id], fd = AZ.def(q.id).name;
        const ask = acts.find(a => a.id === 'ask' && a.arg === q.id), prop = acts.find(a => a.id === 'propose' && a.arg === q.id);
        const seenIt = AZ.seen(S, q.id).level !== 'never', stt = AZ.stateOf(q.grass);
        if (q.consulted) add(75, 'c' + q.id, `${nm}から、${fd}のことで相談を受けている`, `${place('h' + q.id)}へ・話を聞いて、契約を持ちかけられる`, 'h' + q.id);
        else if (prop && q.wishKnown) add(60, 'p' + q.id, `${nm}は「${STORY.WISH_SHORT[AZ.ownerInfo(q.id).pref] || 'まとめて任せたい'}」と言っていた`, `${place('h' + q.id)}へ・契約を持ちかけられる`, 'h' + q.id);
        else if (ask && seenIt && (stt === 'rough' || stt === 'ruin')) add(70, 'a' + q.id, `${nm}の${fd}が${STATE_NAME[stt]}。手が回らないらしい`, `${place('h' + q.id)}へ・「一度、刈らせて」と頼める`, 'h' + q.id);
      }
      S.vs.loc = 'town'; S.vs.house = null;
      const ta = V.actions(S);
      const boar = S.parcels.find(p => p.boar && !p.trap);
      if (boar && ta.some(a => a.id === 'cull')) add(65, 'cull', `${AZ.def(boar.id).name}に${boar.beast === 'deer' ? 'シカ' : 'イノシシ'}が出ている`, '町へ・市役所で駆除を頼める', 'town');
      const rep = ta.find(a => a.id === 'tool' && a.arg === 'repair' && a.can);
      if (rep) add(50, 'repair', '納屋の父の古い刈払機は、エンジンがかからない', '町へ・ホームセンターで直してもらえる', 'town');
      const ch = ta.find(a => a.id === 'cityhall' && a.can2);
      if (ch && S.parcels.some(p => mowState(p.id) === 'who')) add(35, 'city', '持ち主の分からない田畑がある', '町へ・市役所の台帳で持ち主を調べられる', 'town');
    } finally { S.vs.loc = keep.loc; S.vs.house = keep.house; }
    // 4. 結末に近づく人・話の続き・頼みごと
    const roads = topRoads(2);
    for (const k of STORY.ORDER) {
      const P2 = STORY.PEOPLE[k]; if (!STORY.present(S, k) || !W.placeOf(P2.place) && P2.place !== 'town') continue;
      const road = roads.find(r => roadNext(r).includes(P2.name));
      if (STORY.nextChapter(S, k)) add(road ? 80 : 30, 'r' + k, `${P2.name}に、話の続きがある`, `${place(P2.place)}へ・${road ? `行く末「${road.name}」に近づく` : '話す'}`, P2.place);
      else if (STORY.hasRequest(S, k)) add(45, 'q' + k, `${P2.name}「${STORY.REQUESTS[k].text}」`, `${place(P2.place)}へ・頼みごとを手伝える`, P2.place);
    }
    // 5. 体
    if (S.vs.stamina < 45 && !S.vs.ate) add(55, 'eat', `体力が${Math.round(S.vs.stamina)}まで減っている`, 'お好み焼き屋へ・食べると体力が戻る（+35）', 'shop');
    return out.sort((a, b) => b.prio - a.prio).slice(0, 3).map(o => Object.assign(o, { here: isHere(o.target) }));
  }
  function adviceHtml(list, cls) { return list.map((o, i) => `<span class="adv ${cls || ''}" role="button" tabindex="0" data-adv="${i}"><b>${o.l1}</b><small>→ ${o.here ? 'ここで・' + o.l2.replace(/^.*?へ・/, '') : o.l2}</small></span>`).join(''); }
  // 地図を開き、その場所を選んだ状態にする（見える位置まで動かす）
  function focusPin(id) {
    if (!$('ovMap').classList.contains('on')) openMap();
    selectPin(id); scrollToPin(id);
  }
  // v3.9：おすすめは地図のカードの上にいつも出しておく（選んだあとも選び直せる）。選んだ行は色を変える
  function mapAdvice() {
    const adv = advice(3), box = $('mapAdv'), sel = mapSel === null ? null : String(mapSel);
    // v3.16：見出しを押すとたためる（OPT.advFold で覚える）。たたんでいるときは見出しの1行だけ
    box.classList.toggle('fold', !!OPT.advFold);
    box.innerHTML = adv.length ? `<button type="button" class="advHead" aria-expanded="${!OPT.advFold}">どこへ行く？ おすすめ${OPT.advFold ? `（${adv.length}件）` : ''}<span>${OPT.advFold ? '▲ ひらく' : '▼ たたむ'}</span></button>${adv.map((o, i) => `<button type="button" class="adv m${sel !== null && String(o.target) === sel ? ' on' : ''}${sel !== null ? ' short' : ''}" data-adv="${i}"><b>${o.l1}</b><small>→ ${o.here ? 'ここで・' + o.l2.replace(/^.*?へ・/, '') : o.l2}</small></button>`).join('')}` : '';
    box.style.display = adv.length ? '' : 'none';
    const at = performance.now();
    box.querySelectorAll('.adv').forEach(el => { el.onclick = () => { if (performance.now() - at < 350) return; focusPin(adv[+el.dataset.adv].target); }; });   // 並べ直した直後の、同じ指の二度押しは受けない
    const hd = box.querySelector('.advHead'); if (hd) hd.onclick = () => { OPT.advFold = !OPT.advFold; lsSet('azemori-v3-opt', OPT); mapAdvice(); };
    fitMapSpace();
  }
  // v3.16：下のカードに重なる分だけ、いつも地図の下に余白を足す（地図の下端をカードのすぐ上まで送れる）
  function fitMapSpace() {
    const sc = $('mapScroll'), card = $('mapCard'); if (!$('ovMap').classList.contains('on')) return;
    const sr = sc.getBoundingClientRect(), cr = card.getBoundingClientRect();
    const need = card.classList.contains('on') && cr.height ? Math.max(0, Math.round(sr.bottom - cr.top) + 12) : 0;
    $('mapInner').style.marginBottom = need + 'px';
  }
  try { new ResizeObserver(() => fitMapSpace()).observe($('mapCard')); } catch (e) { /* 古い端末では、おすすめを描き直すたびに合わせる */ }
  function mapIdle() {
    mapSel = null; mapAdvice(); markSel(null);
    const has = !!advice(3).length;
    $('mapName').textContent = has ? '' : 'どこへ行く？';
    $('mapNote').innerHTML = has ? '' : '田畑や家を押すと、できることが出る。横に動かして見る';
    $('mapCard').classList.toggle('idle', has);
    $('mapGo').style.display = 'none'; $('mapGo2').style.display = 'none';
    $('mapCard').classList.add('on');
  }
  // 選んだ場所を金色で点滅させる（区画は縁、家や場所は丸い印のまわり）
  function markSel(id) {
    document.querySelectorAll('#mapPins .mpin, #mapPins .mpar').forEach(el => el.classList.toggle('sel', id !== null && el.dataset.pin === String(id)));
    const o = $('mapSel'), g = o.getContext('2d'); g.clearRect(0, 0, o.width, o.height);
    if (typeof id !== 'number') return;
    MAP2D.outline(id, 7);   // 外側の輪を7本まで用意してから、4〜6本目を金・7本目を黒で塗る（山場の橙の輪の外側）
    MAP2D.rings(id, 7).forEach((ring, k) => { if (k < 3) return; g.fillStyle = k === 6 ? '#24251f' : '#ffd860'; for (const i of ring) { const x = i % MAP2D.W, y = (i / MAP2D.W) | 0; g.fillRect(x * PX, y * PX, PX, PX); } });
  }
  // 選んだ場所が、下のカードに隠れない高さに来るよう動かす
  function scrollToPin(id) {
    const el = document.querySelector(`#mapPins [data-pin="${String(id)}"]`), sc = $('mapScroll'); if (!el) return;
    let sr = sc.getBoundingClientRect(), cr = $('mapCard').getBoundingClientRect();
    // カードに重なる分だけ、地図の下に余白を足す（地図の下のほうの場所も、カードの上まで持ち上げられる）
    $('mapInner').style.marginBottom = Math.max(0, Math.round(sr.bottom - cr.top) + 12) + 'px';
    const visH = Math.max(80, Math.min(sr.bottom, cr.top) - sr.top);
    const px = (typeof id === 'number' ? el.offsetLeft + el.offsetWidth / 2 : el.offsetLeft) * mapZ, py = (typeof id === 'number' ? el.offsetTop + el.offsetHeight / 2 : el.offsetTop - 16) * mapZ;
    sc.scrollLeft = Math.max(0, px - sc.clientWidth / 2); sc.scrollTop = Math.max(0, py - visH / 2);
  }
  function paintOutline(cid, pid, col, dash, d) {
    const o = $(cid), g = o.getContext('2d'); g.clearRect(0, 0, o.width, o.height); if (!pid) return;
    g.fillStyle = col; for (const i of MAP2D.outline(pid, d || 2)) { const x = i % MAP2D.W, y = (i / MAP2D.W) | 0; if (dash && (x + y) % 4 > 1) continue; g.fillRect(x * PX, y * PX, PX, PX); }
  }
  function isHere(id) {
    if (typeof id === 'string' && /^h\d+$/.test(id)) { const pid = +id.slice(1); return S.vs.loc === 'houses' + AZ.def(pid).area && S.vs.house === pid; }
    return id === S.vs.loc;
  }
  function pinName(id) {
    if (typeof id === 'number') return AZ.def(id).name;
    if (/^h\d+$/.test(id)) return houseLabel(+id.slice(1));
    return W.placeOf(id).name;
  }
  // 行き先でできること（地図のカードに出す。できることがなければ印を薄くする）
  function doableAt(id) {
    const out = [];
    if (typeof id === 'number') {
      const q = AZ.parcel(S, id), y = V.yamabaToday(S), ms = mowState(id);
      if (y && y.pid === id) out.push('山場');
      else if (ms === 'ok' && q.grass >= 10) out.push('刈る');
      if (AZ.seen(S, id).level === 'never' || !(S.lookedAt && S.lookedAt[id] === S.visit.id)) out.push('見る');
      return out;
    }
    if (/^h\d+$/.test(id)) {
      const pid = +id.slice(1), q = AZ.parcel(S, pid);
      if (!V.ownerPresent(S, pid)) return out;
      const hh = V.houseHours(S, pid); if (hh === 'early') return ['9:00から訪ねられる']; if (hh === 'late') return out;
      out.push(q.met ? '話す' : '訪ねる');
      if ((q.met || q.consulted) && mowState(pid) === 'ask' && V.canAsk(S, pid).reason !== 'asked') out.push('刈らせてと頼む');
      if ((q.met || q.consulted) && AZ.canPropose(S, pid).ok) out.push('契約の話');
      return out;
    }
    const ppl = STORY.peopleAt(S, id);
    if (ppl.length) out.push('話す：' + ppl.map(k => STORY.PEOPLE[k].name).join('・'));
    for (const [cid, pl] of Object.entries(W.CONTRACTOR_PLACE)) if (pl === id && cid !== 'share' && !(cid === 'young' && !S.youngMet) && S.rel[cid] >= C.REL.work) out.push('区画を頼む');
    if (id === 'town') out.push('ホームセンター・市役所');
    if (id === 'hall') out.push('乗用の草刈機');
    if (id === 'home') out.push('休む・手入れ');
    if (id === 'shop') out.push('お好み焼き');
    for (const e of V.pendingEvents(S)) if (e.place === id && V.canJoin(S, e)) out.push(`${V.clock(e.time)} ${e.name}`);
    return out;
  }
  // 家を選んで行く：場所は「その地区の家々」、話せるのはその家の人
  async function goHouse(pid, wait) {
    const loc = 'houses' + AZ.def(pid).area;
    if (wait) { const c = S.vs.loc === loc ? 0 : V.walkCost(S, loc).min; V.waitUntil(S, V.HOUSE_HOURS[0] - c); narr('9時になるのを待ってから、出かけた。'); }
    if (S.vs.loc !== loc) { await goTo(loc); if (S.vs.loc !== loc) return; }
    S.vs.house = pid; save(); refresh();
  }
  function selectPin(id) {
    // v3.10：選んでいる場所をもう一度押すと「行く」
    if (mapSel !== null && String(id) === String(mapSel) && $('mapGo').style.display !== 'none' && !$('mapGo').disabled && performance.now() - (selectPin.t || 0) > 350) { $('mapGo').click(); return; }
    selectPin.t = performance.now();
    mapSel = id; markSel(id); mapAdvice(); $('mapCard').classList.remove('idle');
    const isHouse = typeof id === 'string' && /^h\d+$/.test(id), pid = isHouse ? +id.slice(1) : null;
    const dest = isHouse ? 'houses' + AZ.def(pid).area : id;
    const here = isHere(id), same = dest === S.vs.loc, c = V.walkCost(S, dest), can = same || V.canSpend(S, c.min, c.st).ok, cv = V.costView(S, c.min, c.st);
    let name, note, go = { label: '行く', fn: () => { closeMap(); goTo(id); } }, go2 = null;
    if (typeof id === 'number') {
      const q = AZ.parcel(S, id), d = AZ.def(id), sv = AZ.seen(S, id), ms = mowState(id);
      name = d.name;
      const st = `${sv.level === 'never' ? 'まだ見ていない' : STATE_NAME[AZ.stateOf(q.grass)]}・${{ S: '小', M: '中', L: '大' }[d.size]}${d.terrace ? '・棚田' : ''}${q.status === 'contract' ? '・契約' : ''}`;
      const owner = houseKnown(id) ? W.OWNER_NAMES[id] : '';
      const why = ms === 'ok' ? (q.status === 'contract' ? '契約した田畑。いつでも刈れる' : '持ち主に頼まれている。この帰省のうちは刈れる')
        : ms === 'ask' ? `いまは刈れない。${owner}に「一度、刈らせて」と頼むと、刈れるかもしれない`
        : ms === 'who' ? 'いまは刈れない。持ち主が分からない。民家を訪ねるか、町の市役所で調べる' : '刈る田畑ではない';
      note = `${st}<br><b class="why ${ms}">${why}</b>`;
      if (ms !== 'ok') {
        go = { label: '見に行く', fn: () => { closeMap(); goTo(id); }, plain: true };
        if (ms === 'ask') { const hc = V.walkCost(S, 'houses' + d.area); go2 = { label: `${houseName(id)}へ`, sub: S.vs.loc === 'houses' + d.area ? 'すぐ' : `${hc.min}分`, fn: () => { closeMap(); goHouse(id); } }; }
      }
    } else if (isHouse) {
      const q = AZ.parcel(S, pid), t = AZ.def(pid).type;
      name = houseLabel(pid);
      note = V.ownerPresent(S, pid) ? (houseKnown(pid) ? `${W.OWNER_NAMES[pid]}の家。${AZ.def(pid).name}の持ち主` : 'だれが住んでいるか、まだ分からない') : (houseKnown(pid) ? `${W.OWNER_NAMES[pid]}の家。` : '') + (t === 'heir' ? '空き家のようだ。持ち主は親戚の集まりで会えるかもしれない' : t === 'remote' ? '留守のようだ。持ち主はお盆と正月に帰ってくる' : '留守のようだ');
      go = { label: '行く', fn: () => { closeMap(); goHouse(pid); } };
      const hh = V.houseHours(S, pid);
      if (hh === 'ok' && V.houseHours(S) === 'early' && V.ownerPresent(S, pid)) note += '<br>頼まれごとがあるので、朝のうちに訪ねてもよい';
      if (hh === 'early' && V.ownerPresent(S, pid)) { note += '<br>まだ朝早い。人の家は9時を過ぎてから訪ねよう'; go = { label: '9:00まで待って行く', fn: () => { closeMap(); goHouse(pid, true); } }; }
      if (hh === 'late') note += '<br>夕飯どき。今日は訪ねるのをやめておこう';
    } else { const pl = W.placeOf(id); name = id === 'town' ? '町（ホームセンター・市役所）' : pl.name; note = VILL[id] || Object.values(W.CONTRACTOR_PLACE).includes(id) ? '' : placeNote(pl) || ''; }
    const dos = doableAt(id);
    $('mapName').textContent = name;
    const earlyH = isHouse && V.houseHours(S, pid) === 'early';
    $('mapNote').innerHTML = `${note}${!same && can && !earlyH ? `${note ? '<br>' : ''}${V.clock(S.vs.time + c.min)}に着く・体力${Math.round(S.vs.stamina - cv.st)}` : ''}${dos.length && !earlyH ? `<br>${dos.join('　')}` : ''}`;
    const b1 = $('mapGo'), b2 = $('mapGo2'); b1.style.display = '';
    b1.disabled = here || !can || (isHouse && V.houseHours(S, pid) === 'late');
    b1.className = 'pbtn' + (go.plain && go2 ? '' : ' primary');
    b1.innerHTML = here ? 'ここ' : can ? `${go.label}<small>${same ? 'すぐ' : c.min + '分'}</small>` : '行けない';
    b1.onclick = go.fn;
    b2.style.display = go2 ? '' : 'none';
    if (go2) { b2.className = 'pbtn primary'; b2.innerHTML = `${go2.label}<small>${go2.sub}</small>`; b2.onclick = go2.fn; }
    $('mapCard').classList.add('on');
  }
  function closeMap() { $('ovMap').classList.remove('on'); }
  // v3.10：地図の拡大縮小（1〜2倍）。2本指で広げる・つまむ、または＋－
  let mapZ = 1, mapDim = [0, 0];
  const ZMIN = 1, ZMAX = 2;
  function applyZoom(z, cx, cy) {
    const sc = $('mapScroll'), old = mapZ;
    z = Math.max(ZMIN, Math.min(ZMAX, z)); mapZ = z;
    const r = sc.getBoundingClientRect(); if (cx === undefined) { cx = r.left + sc.clientWidth / 2; cy = r.top + sc.clientHeight / 2; }
    const ux = (sc.scrollLeft + cx - r.left) / old, uy = (sc.scrollTop + cy - r.top) / old;   // 指のあいだの地図上の位置を動かさない
    $('mapZoom').style.transform = `scale(${z})`;
    $('mapInner').style.width = Math.round(mapDim[0] * z) + 'px'; $('mapInner').style.height = Math.round(mapDim[1] * z) + 'px';
    sc.scrollLeft = ux * z - (cx - r.left); sc.scrollTop = uy * z - (cy - r.top);
    $('mapZin').disabled = z >= ZMAX - 0.01; $('mapZout').disabled = z <= ZMIN + 0.01;
  }
  $('mapZin').onclick = () => applyZoom(mapZ + 0.5);
  $('mapZout').onclick = () => applyZoom(mapZ - 0.5);
  {
    const sc = $('mapScroll'); let pin = null;
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    sc.addEventListener('touchstart', e => { if (e.touches.length === 2) { pin = { d: dist(e.touches), z: mapZ }; e.preventDefault(); } }, { passive: false });
    sc.addEventListener('touchmove', e => { if (pin && e.touches.length === 2) { e.preventDefault(); applyZoom(pin.z * dist(e.touches) / pin.d, (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2); } }, { passive: false });
    sc.addEventListener('touchend', e => { if (e.touches.length < 2) pin = null; });
  }
  $('mapClose').onclick = closeMap;
  $('mapList').onclick = () => { closeMap(); openMoveList(); };

  // ───── お好み焼きの一枚絵（v3.2） ─────
  let okTimer = null;
  function openOkonomi(menu, first) {
    const box = $('ovOkonomi'), cv = $('okCanvas'), S0 = OKONOMI.STEPS.length;
    cv.width = OKONOMI.W; cv.height = OKONOMI.H; cv.style.width = '100%'; cv.style.height = 'auto';
    const ctx = cv.getContext('2d');
    let step = first ? 0 : S0, t = 0, auto = first;
    const lineOf = () => STORY.chaptersRead(S, 'shopkeeper') >= 1 ? 'おばちゃん「いつもの、焼けたよ。切るんなら、へらで食べんさい」' : 'おばちゃん「はい、お待ちどおさま。熱いけえ、へらで切って、そのまま食べんさい」';
    const paint = () => {
      OKONOMI.draw(ctx, { step, menu, t });
      // ねぎかけの仕上がりは、実際のお好み焼きの写真から作ったドット絵（上から見た盛り付け）
      const ph = step >= S0 && menu === 'negi' && window.SCENEIMG && SCENEIMG.get('okonomi');
      if (ph) { ctx.imageSmoothingEnabled = false; const s = Math.max(cv.width / ph.naturalWidth, cv.height / ph.naturalHeight), sw = cv.width / s, sh = cv.height / s; ctx.drawImage(ph, (ph.naturalWidth - sw) / 2, (ph.naturalHeight - sh) / 2, sw, sh, 0, 0, cv.width, cv.height); }
      $('okCap').innerHTML = step < S0 ? `${OKONOMI.STEPS[step]}<small>${step + 1} / ${S0}</small>` : `${OKONOMI.MENU[menu]}<small>広島風の重ね焼き</small>`;
      $('okLine').textContent = step < S0 ? '' : lineOf();
      $('okSub').style.display = step < S0 ? '' : (first ? 'none' : '');
      $('okSub').textContent = step < S0 ? 'とばす' : '焼くところを見る';
      $('okMain').textContent = step < S0 ? '次へ' : 'いただきます';
    };
    clearInterval(okTimer);
    let acc = 0;
    okTimer = setInterval(() => { t += 0.12; acc += 120; if (auto && step < S0 && acc >= 1300) { acc = 0; step++; } paint(); }, 120);
    $('okMain').onclick = () => {
      if (step < S0) { step++; acc = 0; paint(); return; }
      clearInterval(okTimer); box.classList.remove('on');
      narr(`熱々の${OKONOMI.MENU[menu]}を、へらで切って食べた。キャベツが甘い。そばがパリッと香ばしい。体力が戻ってきた。`);
      save(); refresh();
    };
    $('okSub').onclick = () => { if (step < S0) { step = S0; auto = false; } else { step = 0; auto = true; acc = 0; } paint(); };
    box.classList.add('on'); paint();
  }

  // ───── 上の帯と全体 ─────
  function refresh() {
    if (!S || S.mode !== 'visit') return;
    const v = S.vs, di = V.dayInfo(S);
    paintHud(); syncHud();
    drawStage();
    // 獣は夜に出る：朝、父が知らせる
    const nightKey = 'n' + S.visit.id + S.visit.day;
    if (S.vs.night && S.vs.night.length && !MSG.length && !announced[nightKey]) {
      announced[nightKey] = true;
      const p = AZ.parcel(S, S.vs.night[0]), nm = AZ.beastName(p);
      say(castP('father'), `夜のうちに、${AZ.def(p.id).name}のあたりが${p.beast === 'deer' ? 'シカに食われとった' : 'イノシシに掘り返されとった'}で。${p.trap ? '駆除班が箱わなを掛けてくれとるけえ、そのうち捕まるじゃろう。' : '市役所に言うて、駆除を頼まんといけんのう。'}`);
    }
    // 出来事の知らせ
    const ev = nextEvent();
    if (ev && ev.time <= v.time + 20 && !MSG.length && !announced[ev.id + S.visit.day]) {
      announced[ev.id + S.visit.day] = true;
      const who = ev.id === 'gathering' ? castP('coop') : ev.id === 'festival' ? castP('father', 'smile') : castP('father');
      say(who, { gathering: '今朝は集落の一斉草刈りじゃ。顔を出しとくと、みんな覚えてくれるで。', meeting: '14時から集会所で寄り合いがあるで。窓口の話、してみたらええ。', practice: '夕方、家の前の田を一緒に刈ろうや。鎌の使い方、忘れとらんか見ちゃる。', festival: '今夜は神社で夏祭りじゃ。若い人も来るらしいで。', grave: '今朝は墓参りに行こうや。', relatives: '夕方から親戚が集まるで。', tondo: '今朝はとんどじゃ。集会所の前の田で、正月飾りを燃やすんよ。', hatsumode: '初詣、行っとくか。', taue: '組合が田植えをするらしい。手伝うてやり。', sansai: '峠で山菜が採れるころじゃのう。' }[ev.id] || `${ev.name}があるで。`);
    }
    // 1年目の夏・2日目の朝：サルの出没の回覧板
    if (S.visit.id === 'summer1' && S.visit.day === 2 && !MSG.length && !announced.monkey) {
      announced.monkey = true;
      say(castP('father'), '回覧板が回ってきたで。サルが出たらしいわ。');
      narr('「サルの出没に注意。見かけても近づかない。目を合わせない。食べ物や生ごみを外に置かない」');
      say(castP('father'), '昔はこんなことはなかったんじゃがのう。山と田の間が、藪になってしもうたけえ。');
    }
    // 山場の頼み（その日の朝、持ち主から）
    const yy = V.yamabaToday(S);
    if (yy && !MSG.length && !announced['y' + yy.key]) {
      announced['y' + yy.key] = true;
      const [who, line] = STORY.yamabaAsk(yy.pid);
      if (who === 'father') say(castP('father'), line); else say(ownerP(who, 'worry'), line);
      narr(`${AZ.def(yy.pid).name}を刈るのを頼まれた。`);
    }
    // 雨で山場が明日に延びた
    V.yamabaToday(S);
    const dl = (S.vs.yamaba || []).find(y => y.delayed && y.day === S.visit.day + 1 && !y.done && !y.none);
    if (dl && !MSG.length && !announced['d' + dl.key + S.visit.day]) { announced['d' + dl.key + S.visit.day] = true; say(castP('father'), '雨じゃけえ、草刈りの頼みは明日でええそうな。今日はゆっくりしんさい。'); }
    renderMsg();
    renderCmds();
  }
  const announced = {};
  // v3.2：上の帯はどの画面でも同じ。帰省中は、重ねる画面を帯の下に開く
  // v3.3：帰省中も電話の夜も、上の帯は同じ1つ（中身だけ入れ替える）
  function syncHud() { const on = !!(S && screenName === 'visit'); document.body.classList.toggle('hud', on); if (on) paintHud(); }
  function paintHud() {
    if (!S) return;
    if (S.mode === 'visit' && S.vs && S.visit) {
      const v = S.vs, di = V.dayInfo(S);
      $('tDate').textContent = di.label; $('tDay').textContent = `${di.day}/${di.days}日目`;
      $('tClock').textContent = `${{ morning: '朝', day: '昼', evening: '夕', night: '夜' }[tod(v.time)]} ${V.clock(v.time)}`; drawSun(v.time);
      $('tClock').classList.toggle('late', V.dayEnd(S) - v.time <= 60);
      $('tSt').textContent = Math.round(v.stamina); $('tStBar').style.width = Math.max(0, v.stamina / V.maxSt(S) * 100) + '%';
      hudWx();
    } else {
      if (S.mode === 'end' && S.visitsDone && S.visitsDone.length) {   // v3.13：2年目の夏の最後（絵日記・結末）は電話の夜の札を出さない
        const vd = AZ.visitDef(S.visitsDone[S.visitsDone.length - 1]) || {};
        $('tDate').textContent = vd.month ? `${vd.month}月` : '8月'; $('tDay').textContent = (vd.name || '2年目の夏').replace('休み', '');
        $('tClock').textContent = '朝'; $('tClock').classList.remove('late'); drawSun(150);
        $('tSt').textContent = V.maxSt(S); $('tStBar').style.width = '100%'; drawWx('sun'); $('tWxT').textContent = '晴れ';
        $('tMoney').textContent = `${Math.round(S.money).toLocaleString('ja-JP')}円`; return;
      }
      // 電話の夜・帰省のあと：埼玉の自宅の夜
      const n = PHONE.nightAt(S.turn) || PHONE.NIGHTS.filter(x => x.turn <= S.turn).pop();
      const mon = n ? n.label : `${AZ.monthOf ? AZ.monthOf(S.turn) : ''}月`;
      $('tDate').textContent = mon; $('tDay').textContent = n ? n.name.replace(/ .*/, '') : '埼玉の自宅';
      $('tClock').textContent = '夜 21:00'; $('tClock').classList.remove('late'); drawSun(800);
      $('tSt').textContent = V.maxSt(S); $('tStBar').style.width = '100%';
      const w = (S.weather && S.weather[S.turn]) || 'sun';
      drawWx(w === 'storm' || w === 'rain' ? 'rain' : w === 'heat' ? 'sun' : (n && n.key === 'winter' && w === 'sun' ? 'cloud' : 'sun'));
      $('tWxT').textContent = { sun: '晴れ', rain: '雨', storm: '大雨', heat: '猛暑' }[w] || '晴れ';
    }
    $('tMoney').textContent = `${Math.round(S.money).toLocaleString('ja-JP')}円`;
  }
  { const mo = new MutationObserver(syncHud); document.querySelectorAll('.over').forEach(el => mo.observe(el, { attributes: true, attributeFilter: ['class'] })); }
  const WX_ICON = {
    sun: ['...........', '....aaa....', '...aaaaa...', '...aaaaa...', '...aaaaa...', '....aaa....', '...........', '...........', '...........'],
    cloud: ['...........', '....ccc....', '..ccccccc..', '.ccccccccc.', '.ccccccccc.', '..ccccccc..', '...........', '...........', '...........'],
    yudachi: ['.aaa.......', 'aaaaa.ccc..', 'aaaaccccccc', '.aaccccccc.', '....ccccc..', '...........', '...........', '...........', '...........'],
    rain: ['....ddd....', '..ddddddd..', '.ddddddddd.', '..ddddddd..', '...........', '..b..b..b..', '.b..b..b...', '...........', '..b..b..b..'],
    snow: ['....ccc....', '..ccccccc..', '.ccccccccc.', '..ccccccc..', '...........', '..w...w..w.', '.....w.....', '.w..w...w..', '...........'],
  };
  function drawWx(id) {
    const c = $('tWx').getContext('2d'); c.clearRect(0, 0, 11, 9);
    const col = { a: '#e8a038', c: '#b8b4ac', d: '#7a7c86', b: '#4c74a6', w: '#f6f4ee' };
    WX_ICON[id].forEach((row, y) => [...row].forEach((ch, x) => { if (col[ch]) { c.fillStyle = col[ch]; c.fillRect(x, y, 1, 1); } }));
  }
  function hudWx() { const w = V.weather(S); drawWx(w.raining ? (w.id === 'snow' ? 'snow' : 'rain') : w.id); $('tWxT').textContent = w.name; $('tWx').title = w.name; $('tWx').setAttribute('aria-label', w.name); }
  function drawSun(t) {
    const c = $('tSun').getContext('2d'); c.clearRect(0, 0, 15, 9);
    c.fillStyle = '#b4a888';
    for (let a = 0; a <= 12; a++) { const g = Math.PI * (1 - a / 12); c.fillRect(Math.round(7 + Math.cos(g) * 6), Math.round(8 - Math.sin(g) * 6), 1, 1); }
    const g = Math.PI * (1 - Math.min(1, t / 780));
    c.fillStyle = t < 600 ? '#e8a038' : t < 720 ? '#e07b2c' : '#5a4a7a';
    c.fillRect(Math.round(7 + Math.cos(g) * 6) - 1, Math.round(8 - Math.sin(g) * 6) - 1, 3, 3);
  }
  function show(name) {
    screenName = name; setTimeout(syncHud, 0);
    document.querySelectorAll('.screen').forEach(el => el.classList.toggle('on', el.id === name));
    world.style.visibility = name === 'title' ? 'visible' : 'hidden';
    if (name === 'title') { $('bCont').disabled = !load(); $('bYaki').style.display = lsGet('azemori-v3-seen', []).length ? '' : 'none'; const seen = lsGet('azemori-v3-seen', []); $('titleSeen').textContent = seen.length ? `見た結末 ${seen.length} / 7：${seen.map(id => STORY.ENDINGS[id].name).join('・')}` : ''; }
  }

  // ───── 絵日記 ─────
  // 作業の前と後の写真（ドット絵）
  function photoCanvas(ph) {
    const pair = document.createElement('div'); pair.className = 'pair';
    (ph.single ? [[ph.after, '']] : [[ph.before, '前'], [ph.after, '後']]).forEach(([grass, label], i) => {
      const c = document.createElement('canvas');
      const low = PIX.bake(ph.single ? 150 : 76, ph.single ? 70 : 56, PX, (g, w, h) => SCENE.drawScene(g, w, h, { loc: ph.pid, season: S.visit ? season() : 'summer', tod: 'day', grass, terrace: AZ.def(ph.pid).terrace }), { dither: 0.5 });
      PIX.show(c, low, PX);
      pair.appendChild(c);
      if (label) { const tag = document.createElement('i'); tag.textContent = label; tag.style.left = (i ? low.width * PX + 4 : 2) + 'px'; pair.appendChild(tag); }
    });
    return pair;
  }
  function showDiary(r) {
    const d = S.vs.diary[S.vs.diary.length - 1];
    if (V.me(S).auto) V.autoRaise(S);
    const box = $('diaryBody'); box.innerHTML = '';
    const h = document.createElement('h3'); h.textContent = d.label; box.appendChild(h);
    const sub = document.createElement('div'); sub.className = 'd'; sub.textContent = `${d.day}日目の絵日記`; box.appendChild(sub);
    const ul = document.createElement('ul');
    const entries = d.entries.filter(e => e.text && (e.kind !== 'chat' || e.text));
    (entries.length ? entries.slice(0, 8) : [{ text: '静かな一日だった' }]).forEach(e => { const li = document.createElement('li'); li.textContent = e.kind === 'chat' ? `「${e.text}」の話を聞いた` : e.text; if (e.story || e.yamaba) li.className = 'story'; ul.appendChild(li); });
    box.appendChild(ul);
    const dv = STORY.diaryVoice(S, d); if (dv) { const p = document.createElement('p'); p.className = 'voice'; p.textContent = dv; box.appendChild(p); }
    if (d.photos.length) {
      const ph = document.createElement('div'); ph.className = 'photos';
      d.photos.slice(-2).forEach(p => { const f = document.createElement('div'); f.className = 'photo'; f.appendChild(photoCanvas(p)); const s = document.createElement('span'); s.textContent = AZ.def(p.pid).name; f.appendChild(s); ph.appendChild(f); });
      box.appendChild(ph);
    }
    const g = document.createElement('div'); g.className = 'growBox'; g.innerHTML = growHtml(); box.appendChild(g); bindGrow(box);
    $('diaryNext').textContent = r && r.ended ? (S.mode === 'end' ? '縁側へ' : '帰りの新幹線へ') : '次の朝へ';
    $('ovDiary').classList.add('on');
    $('diaryNext').onclick = async () => {
      $('ovDiary').classList.remove('on');
      save();
      if (S.mode !== 'visit') { afterVisit(); return; }
      veil(V.dayInfo(S).label, true); await sleep(380);
      refresh(); await sleep(160); veil('', false);
      const m = await openMorning();
      if (m === 'rest') { restDayFlow(); return; }
      if (!pendingMorning() && V.barleyDay(S)) {   // v3.12：はじめての山場の朝。v3.13：涼しい日は効果の一文を出さない
        const hot = ['sun', 'yudachi'].includes(V.wxOf(S, S.visit.day)), nm = AZ.def(V.yamabaToday(S).pid).name;
        say(castP('father', 'smile'), hot ? `${nm}は日陰がないけえ、麦茶を水筒に入れといた。こまめに飲みんさいよ。今日は気張りんさい。` : `今日は曇っとるけえ、刈るにはええ日よ。麦茶を水筒に入れといたけえ、持っていきんさい。今日は気張りんさい。`);
        narr(hot ? '父の麦茶を持った。今日は暑さで体力が余計に減らない。' : '父の麦茶を持った。');
      }   // v3.12：はじめての山場の朝
      else if (!pendingMorning()) say(castP('father', 'smile'), (ML => ML[(S.visit.day - 2 + ML.length) % ML.length])(MORNING[season()]));
      refresh();
    };
  }
  // 今日は休む：家族と過ごす場面のあと、そのまま夜へ
  function restDayFlow() {
    V.restDay(S);
    const sea = season();
    say(castP('father', 'smile'), sea === 'winter' ? 'たまにはゆっくりせえ。こたつに入っとりゃええ。' : 'たまにはゆっくりせえ。田んぼは逃げりゃあせんけえ。');
    narr(sea === 'summer' ? '縁側で昼寝をして、夕方は父とスイカを食べた。' : sea === 'winter' ? 'こたつで父と正月の番組を見て、みかんを食べた。' : '父と土手を歩いて、つくしを摘んだ。');
    narr('埼玉の家族とも、少し長めに電話をした。');
    refresh();
  }
  function pendingMorning() { const ev = nextEvent(); return ev && ev.time <= S.vs.time + 20; }

  // ───── 帰省の終わり → 電話の夜 ─────
  function afterVisit() {
    if (S.mode === 'end') return S.ending ? showEndingResult() : openEnding();
    showVisitEnd();
  }
  function showVisitEnd() {
    const last = S.visitsDone[S.visitsDone.length - 1], v = AZ.visitDef(last);
    const st = S.stats.visits[last] || {};
    const contracts = S.parcels.filter(p => p.status === 'contract');
    const res = (S.vs && S.vs.results) || [];
    const box = $('sumBody');
    box.innerHTML = `<h3>${v.name}が終わった</h3>
      <p class="lead">${last === 'summer1' ? '新幹線の窓から、谷が小さくなっていく。ここから先は、埼玉の家から電話で窓口を回す。' : '帰りの車窓。次に谷を見るのは、電話の向こうの写真になる。'}</p>
      <table class="sum">
        ${res.map(r => `<tr><td>山場：${AZ.def(r.pid).name}</td><td>${GRADE_NAME[r.grade]}</td></tr>`).join('')}
        <tr><td>窓口</td><td>${S.windowOpen ? '開いている' : 'まだ開いていない'}</td></tr>
        <tr><td>契約</td><td>${contracts.length}件${st.contractsBefore !== undefined && contracts.length - st.contractsBefore ? ` <small>+${contracts.length - st.contractsBefore}</small>` : ''}</td></tr>
        <tr><td>地域の信頼</td><td>${S.rep}${st.repGain ? ` <small>${st.repGain >= 0 ? '+' : '−'}${Math.abs(st.repGain)}</small>` : ''}</td></tr>
        <tr><td>手元のお金</td><td>${yen(S.money)}</td></tr>
      </table>
      <h3 class="sub" style="margin-top:14px">行く末</h3>${roadsHtml()}`;
    $('sumTitle').style.display = 'none';
    $('sumNew').textContent = '埼玉へ'; $('sumNew').style.display = '';
    $('sumNew').onclick = () => { $('ovSum').classList.remove('on'); openPhone(); };
    $('ovSum').classList.add('on');
  }

  // ───── 電話の夜 ─────
  const SEASON_MONTH = { autumn: 9, lateautumn: 11, winter: 1, rainy: 6 };
  const FAMPHOTO = { autumn: ['ph_sep', '土手に彼岸花が咲いたで。草を刈ったあとに、ようけ出る'], lateautumn: ['ph_nov', '裏の柿が、ようなっとる。取りきれんけえ、帰ったら持って帰り'],
    winter: ['ph_jan', '梅がひとつ咲いた。寒いが、春はそこまで来とる'], rainy: ['ph_may', '下の田、水は張ったが浮き草だらけじゃ。植える人がおらんのじゃろう'] };
  const SEASON_TEXT = { autumn: '稲刈りが済んだ谷。畦の草が、もう一度伸びはじめている。', lateautumn: '柿の実が色づいた。朝晩は冷えこむらしい。', winter: '谷に霜がおりた。草は眠っている。', rainy: '梅雨の雨。一年でいちばん草が伸びる季節が来る。' };
  let PH = null;
  function phonePic(title) {
    const pic = $('phPic'), w = pic.clientWidth || 360, h = 120;
    const n = PHONE.ph(S).cur.night;
    // 谷の写真（同じ川の秋・冬、谷の全景）から。なければ箱庭
    const PP = { autumn: ['title_a', 'summer', 0.55], lateautumn: ['overview', 'winter', 0.5], winter: ['title_w', 'summer', 0.55], rainy: ['overview', 'summer', 0.5] }[n.season];
    const im = PP && window.SCENEIMG && SCENEIMG.get(PP[0]);
    if (im) {
      const lw = Math.round(w / PX), lh = Math.round(h / PX), low = PIX.canvas(lw, lh), g = low.getContext('2d');
      const k = Math.max(lw / im.naturalWidth, lh / im.naturalHeight), sw = lw / k, sh = lh / k;
      g.imageSmoothingEnabled = k < 0.75; g.imageSmoothingQuality = 'high'; g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) * PP[2], sw, sh, 0, 0, lw, lh);
      if (PP[1] !== 'summer') { const id = g.getImageData(0, 0, lw, lh); SCENE.seasonGrade(id.data, PP[1]); g.putImageData(id, 0, 0); }
      if (n.season === 'rainy') { g.save(); g.scale(1 / PX, 1 / PX); SCENE.overlay(g, w, h, { tod: 'day', wx: 'rain' }, h * 0.55); g.restore(); }
      pic.innerHTML = ''; const cv = document.createElement('canvas'); PIX.show(cv, low, PX); pic.appendChild(cv);
      const t = document.createElement('div'); t.className = 'ttl'; t.textContent = title; pic.appendChild(t); return;
    }
    AZR.bake(w, h, S, { dpr: 1 / PX, pixel: true, month: SEASON_MONTH[n.season], time: n.season === 'winter' ? 1 : 0, D: 20, viewBottom: 0.7, horizon: -0.04, zoom: 1.1, panX: -0.4 });
    const low = PIX.canvas(Math.round(w / PX), Math.round(h / PX));
    AZR.present(low.getContext('2d')); PIX.quantize(low, { dither: 0.5 });
    pic.innerHTML = ''; const cv = document.createElement('canvas'); PIX.show(cv, low, PX); pic.appendChild(cv);
    const t = document.createElement('div'); t.className = 'ttl'; t.textContent = title; pic.appendChild(t);
  }
  function openPhone() {
    if (!PHONE.due(S)) return afterPhone();
    const was = PHONE.ph(S).cur, cur = was && was.turn === S.turn ? was : PHONE.open(S);
    const firstOpen = cur.cases.findIndex(c => !cur.answers[c.id]);
    PH = was === cur && Object.keys(cur.answers).length ? (firstOpen >= 0 ? { step: 'case', i: firstOpen } : { step: 'ledger', i: 0 }) : { step: 'scene', i: 0 };
    show('visit'); $('ovPhone').classList.add('on');
    phonePic(cur.night.name);
    renderPhone();
  }
  function phoneFoot(btns) {
    const f = $('phFoot'); f.innerHTML = '';
    btns.forEach(b => { const el = document.createElement('button'); el.className = 'pbtn' + (b.primary ? ' primary' : ''); el.innerHTML = b.label; el.onclick = b.fn; f.appendChild(el); });
  }
  function renderPhone() {
    syncHud();
    const cur = PHONE.ph(S).cur, box = $('phBody'); box.scrollTop = 0;
    const n = cur.night;
    if (PH.step === 'scene') {
      const p = cur.photo, d = AZ.def(p.pid);
      box.innerHTML = `<p class="lead">${n.label}。埼玉の家の夜。${SEASON_TEXT[n.season]}</p>
        ${(cur.review || []).length ? `<div class="case review"><div class="t">前の電話の夜に決めたこと、その後</div>${cur.review.map(l => `<div class="x">・${l}</div>`).join('')}</div>` : ''}
        <div class="case"><div class="t">協力者から写真が届いた</div><div class="x">${d.name}。${STATE_NAME[p.state]}。</div><div id="phPhoto"></div></div>
        ${FAMPHOTO[n.season] ? `<div class="case"><div class="t">父から写真が届いた</div><div class="x">「${FAMPHOTO[n.season][1]}」</div><div id="phFam"></div></div>` : ''}
        ${cur.warnBroke ? `<div class="warn">手元のお金が赤字になっている。次の電話の夜までに黒字に戻さないと、窓口を続けられなくなる。</div><div class="fatherTip"><b>父</b>「赤字か……。立て直すなら、手は三つよ。<br>一つ、安うしすぎとる区画の料金を見直す。<br>二つ、高うつく頼み方を減らして、安う受けてくれる組合や先輩に回す。<br>三つ、次に帰ったとき、刈れる区画は自分で刈る」</div>` : ''}`;   // v3.8：初めて赤字のとき、父が立て直しの手を話す
      const ph = document.createElement('div'); ph.className = 'photo'; ph.appendChild(photoCanvas({ pid: p.pid, before: p.grass, after: p.grass, single: true })); $('phPhoto').appendChild(ph);
      // 父からの季節の写真：実際の小谷で撮った写真から作ったドット絵
      const fp = FAMPHOTO[n.season], fim = fp && window.SCENEIMG && SCENEIMG.get(fp[0]);
      if (fim) { const box2 = document.createElement('div'); box2.className = 'photo'; const cv = document.createElement('canvas'); const lw = Math.round(150 / PX * 2) / 2 | 0, lh = Math.round(lw * fim.naturalHeight / fim.naturalWidth); const low = PIX.canvas(lw, lh), g = low.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(fim, 0, 0, lw, lh); PIX.show(cv, low, PX); box2.appendChild(cv); $('phFam').appendChild(box2); }
      phoneFoot([{ label: cur.cases.length ? '電話に出る' : '帳簿を見る', primary: true, fn: () => { PH.step = cur.cases.length ? 'case' : 'ledger'; renderPhone(); } }]);
      return;
    }
    if (PH.step === 'case') {
      const c = cur.cases[PH.i], ans = cur.answers[c.id];
      let h = `<div class="stepDots">${cur.cases.map((x, k) => k === PH.i ? '●' : cur.answers[x.id] ? '◉' : '○').join(' ')}</div>
        <div class="case"><div class="t">${c.title}</div><div class="x">${c.text}</div>`;
      if (c.plans && !ans) h += `<div class="seg" id="phPlans">${c.plans.map(p => `<button class="pbtn${PH.plan === p.id ? ' on' : ''}" data-plan="${p.id}">${p.name}<small>年${yen(p.fee)}</small></button>`).join('')}</div>`;
      if (ans) h += `<div class="res">→ ${ans.note}</div>`;
      h += '</div>';
      box.innerHTML = h;
      box.querySelectorAll('[data-plan]').forEach(b => { b.onclick = () => { PH.plan = b.dataset.plan; renderPhone(); }; });
      if (!ans) {
        const f = $('phFoot'); f.innerHTML = ''; f.style.flexDirection = 'column';
        c.choices.forEach(ch => {
          const el = document.createElement('button'); el.className = 'pbtn wide' + (ch.money < 0 && S.money + ch.money < 0 && c.type !== 'story' ? ' dim' : '');
          el.innerHTML = `${ch.label}${ch.hints.length || ch.money ? `<small>${ch.hints.join('・')}${ch.money ? `${ch.hints.length ? '・' : ''}${yen(ch.money)}` : ''}</small>` : ''}`;
          el.onclick = () => {
            if (c.plans && ch.id === 'accept' && !PH.plan) { toast('種類を選ぶ'); return; }
            const r = PHONE.answer(S, c.id, ch.id, { plan: PH.plan });
            if (!r.ok) { toast(r.reason === 'money' ? 'お金が足りない' : 'いまは選べない'); return; }
            save(); renderPhone();
          };
          f.appendChild(el);
        });
      } else {
        $('phFoot').style.flexDirection = '';
        phoneFoot([{ label: PH.i + 1 < cur.cases.length ? '次の案件' : '帳簿を見る', primary: true, fn: () => { PH.plan = null; if (PH.i + 1 < cur.cases.length) PH.i++; else PH.step = 'ledger'; renderPhone(); } }]);
      }
      return;
    }
    $('phFoot').style.flexDirection = '';
    if (PH.step === 'ledger') {
      const l = PHONE.ledger(S), neg = x => x < 0 ? ' class="neg"' : '';
      box.innerHTML = `${cur.busy ? '<p class="voice">本業の締め切りが重なって、帰りが遅くなった。今夜は、こちらから電話するのは1件だけにしよう。</p>' : ''}<h3>帳簿</h3><table class="sum ledger">
        <tr><td>料金の入り</td><td>${yen(l.fees)}</td></tr>
        <tr><td>　うち前受け</td><td>${yen(l.unearned)}</td></tr>
        <tr><td>協力者への作業料</td><td>${yen(-l.pay)}</td></tr>
        <tr><td>料金 − 作業料</td><td${neg(l.margin)}>${yen(l.margin)}</td></tr>
        <tr><td>道具・燃料・往復・そのほか</td><td>${yen(-l.tools)}</td></tr>
        <tr><td><b style="font-weight:400">手元のお金</b></td><td${neg(l.money)}>${yen(l.money)}</td></tr>
        <tr><td>1年の収支</td><td${neg(l.profit)}>${l.profit >= 0 ? '+' : ''}${yen(l.profit)}</td></tr>
        <tr><td>契約</td><td>${l.contracts}件</td></tr></table>
        ${cur.overflow.length ? `<p class="hint">見送り：${cur.overflow.map(c => c.title).join('、')}</p>` : ''}`;
      const calls = (cur.calls || []).map(x => `<div class="res">→ ${W.OWNER_NAMES[x.pid]}：${x.accepted ? `「${C.PLANS[x.plan].name}」で契約した` : STORY.rejectLines(x)[0]}</div>`).join('');
      if (calls) box.insertAdjacentHTML('beforeend', `<h3 class="sub" style="margin-top:12px">こちらから電話</h3>${calls}`);
      const canCall = PHONE.callLeft(S) > 0 && PHONE.callTargets(S).length;
      phoneFoot([].concat(canCall ? [{ label: `こちらから電話する<small>あと${PHONE.callLeft(S)}件</small>`, fn: () => { PH.step = 'call'; PH.callPid = null; PH.plan = null; renderPhone(); } }] : [], [{ label: n.decide ? '帰省のこと' : '次へ', primary: true, fn: () => { PH.step = n.decide ? 'decide' : 'preview'; renderPhone(); } }]));
      return;
    }
    if (PH.step === 'call') {
      if (!PH.callPid) {
        box.innerHTML = `<h3>誰に電話する？</h3><div class="pickList">${PHONE.callTargets(S).map(pid => { const q = AZ.parcel(S, pid); return `<button class="pbtn pick" data-call="${pid}"><span class="l">${W.OWNER_NAMES[pid]}<small>${AZ.def(pid).name}${q.wishKnown ? `・「${STORY.WISH_SHORT[AZ.ownerInfo(pid).pref]}」` : ''}</small></span></button>`; }).join('')}</div>`;
        box.querySelectorAll('[data-call]').forEach(b => { b.onclick = () => { PH.callPid = +b.dataset.call; renderPhone(); }; });
        phoneFoot([{ label: 'もどる', fn: () => { PH.step = 'ledger'; renderPhone(); } }]);
        return;
      }
      const pid = PH.callPid, q = AZ.parcel(S, pid);
      box.innerHTML = `<h3>${W.OWNER_NAMES[pid]}に持ちかける</h3><p class="lead">${AZ.def(pid).name}${q.wishKnown ? `。「${STORY.WISH_LINES[AZ.ownerInfo(pid).pref]}」` : ''}</p>
        <div class="seg" id="phPlans">${Object.keys(C.PLANS).map(k => `<button class="pbtn${PH.plan === k ? ' on' : ''}" data-plan="${k}">${C.PLANS[k].name}<small>年${yen(AZ.feeOf(pid, k, S.priceMul))}</small></button>`).join('')}</div>`;
      box.querySelectorAll('[data-plan]').forEach(b => { b.onclick = () => { PH.plan = b.dataset.plan; renderPhone(); }; });
      phoneFoot([{ label: 'もどる', fn: () => { PH.callPid = null; renderPhone(); } }, { label: '電話する', primary: true, fn: () => {
        if (!PH.plan) { toast('種類を選ぶ'); return; }
        const r = PHONE.call(S, pid, PH.plan); if (r.ok === false) { toast(failMsg(r)); return; }
        save(); PH.step = 'ledger'; renderPhone();
      } }]);
      return;
    }
    if (PH.step === 'decide') {
      const v = AZ.visitDef(n.decide);
      box.innerHTML = `<h3>${v.name}に帰るか</h3><p class="lead">${v.days}日間。往復 ${yen(v.cost)}。<br>帰らなければ、その時期の物語は電話で1つだけ届く。</p>`;
      phoneFoot([{ label: '帰らない', fn: () => { PHONE.decide(S, false); PH.step = 'preview'; renderPhone(); } }, { label: `帰る<small>${yen(v.cost)}</small>`, fn: () => { PHONE.decide(S, true); PH.step = 'preview'; renderPhone(); } }]);
      return;
    }
    if (PH.step === 'preview') {
      box.innerHTML = `<h3>おやすみ</h3><p class="lead">${PHONE.preview(S)}</p>`;
      phoneFoot([{ label: '次へ', primary: true, fn: async () => {
        $('ovPhone').classList.remove('on');
        veil('', true); await sleep(250);
        PHONE.finish(S); save();
        veil('', false);
        afterPhone();
      } }]);
    }
  }
  async function afterPhone() {
    if (S.mode === 'end') return afterVisit();
    if (S.mode === 'remote' && PHONE.due(S)) return openPhone();
    if (S.mode === 'visitPending') return startVisit();
    if (S.mode === 'remote') { PHONE.runBlock(S); save(); return afterPhone(); }
  }
  async function startVisit() {
    MSG.length = 0;
    runStep(() => V.begin(S));
    save();
    veil(V.dayInfo(S).label, true); await sleep(320);
    show('visit'); pxSize(); refresh();
    await sleep(200); veil('', false);
    await openMorning(); refresh();
  }

  // ───── 結末 ─────
  function openEnding() {
    const box = $('sumBody');
    const opts = S.ending === 'fail' ? [{ id: 'fail', ok: true, conds: [], name: STORY.ENDINGS.fail.name, scene: STORY.ENDINGS.fail.scene }] : STORY.endingOptions(S);
    box.innerHTML = `<h3>これから、窓口をどうするか</h3><p class="lead">${S.ending === 'fail' ? '手元のお金が赤字のまま、季節がめぐった。' : '2年目の夏の最後の朝。縁側で、この一年を思い返す。開いた道から、ひとつを選ぶ。'}</p>`;
    const list = document.createElement('div'); list.className = 'pickList';
    // v3.13：開いている道を上に、まだ開いていない道はその下にまとめる
    const sorted = opts.filter(o => o.ok).concat(opts.filter(o => !o.ok));
    let shut = false;
    for (const o of sorted) {
      if (!o.ok && !shut) { shut = true; const h = document.createElement('p'); h.className = 'pickHead'; h.textContent = 'まだ開いていない道'; list.appendChild(h); }
      const b = document.createElement('button'); b.className = 'pbtn pick'; b.disabled = !o.ok;
      b.innerHTML = `<span class="l">${o.name}<small>${o.ok ? o.scene : o.conds.filter(c => !c.ok).map(c => '・' + c.text).join('<br>')}</small></span>`;
      b.onclick = async () => { const ok = await confirmDlg(`「${o.name}」を選びます。`, 'これにする'); if (!ok) return; STORY.finalize(S, o.id); saveSeen(o.id); save(); showEndingResult(); };
      list.appendChild(b);
    }
    box.appendChild(list);
    $('sumTitle').style.display = 'none'; $('sumNew').style.display = 'none';
    $('ovSum').classList.add('on');
  }
  function saveSeen(id) { try { const a = JSON.parse(localStorage.getItem('azemori-v3-seen') || '[]'); if (!a.includes(id)) a.push(id); localStorage.setItem('azemori-v3-seen', JSON.stringify(a)); } catch (e) { /* 保存できなくても困らない */ } }
  // 検証ノート：このゲームで誇張・改編していること（企画書 v3.0 §誇張・改編の明示）
  const CHANGES = [
    ['1年の長さ', '1年を少しずつ回すところを、約70分に縮めた（圧縮）'],
    ['遠隔の運営', '必要なときに随時やりとりするところを、季節ごとの「電話の夜」にまとめた（圧縮）'],
    ['自分で刈る区画', '遠くに住む本人が刈れる量は限られる。山場だけ自分で刈り、その出来が持ち主のひと言や契約に直結するのは強めている（誇張）'],
    ['契約', '書面や料金の話し合いを、数回の会話と1回の判断にした（圧縮）'],
    ['冬の山場', '冬の棚田で枯れ草と落ち枝を片付ける作業は、地域によってはあまりしない（改編）'],
    ['道具', '機種や値段はさまざまだが、5段階にした（単純化）'],
    ['窓口を売る', '小さな事業の譲渡は相手探しと手続きに時間がかかる。1年で条件がそろえば選べる（誇張）'],
    ['地域の信頼', '目に見えないものを数字にした（ゲーム化）'],
    ['人物と組織', 'すべて架空'],
  ];
  function showEndingResult() {
    const box = $('sumBody'), r = S.result || AZ.result(S), id = S.ending || r.ending, E = STORY.ENDINGS[id] || STORY.ENDINGS.close;
    if (id) saveSeen(id);   // v3.8：途中で決まる結末（続けられなくなる）も、見た結末に残す
    let scene = E.scene;
    if (id === 'continue') scene += r.green >= C.END.green ? '実家の玄関に、窓口の看板が掛かった。' : '整った区画と荒れた区画が、まだらに並んでいる。';
    // v3.11：結末に合わせた言い回し（移り住むのに「見送る人」と出ていた）。売る相手・託す相手も、読んだ物語に合わせる
    const fl = f => STORY.flag(S, f), lv = S.rep >= 80 ? 2 : S.rep >= 50 ? 1 : 0;
    const crowd = id === 'move' ? ['引っ越しは、家族だけで済ませた。', '引っ越しの日、何人かが手伝いに来てくれた。', '引っ越しの日、谷の人がたくさん手伝いに来てくれた。'][lv]
      : id === 'community' ? ['集まったのは、数人だった。', '何人かが鎌を持って集まった。', '谷の人がたくさん集まった。'][lv]
      : ['帰りの日、見送る人は少なかった。', '帰りの日、何人かが見送りに来てくれた。', '帰りの日、谷の人がたくさん見送りに来てくれた。'][lv];
    if (id === 'sell') scene = (fl('coop_plan') && fl('coop_end') ? '窓口は組合が引き取った。' : '窓口は、ホームセンターの店員が代行と一緒に引き継いだ。') + scene;
    if (id === 'successor') scene = (fl('young_trust') && fl('young_end') ? '移住してきた若手が、' : fl('senpai_partner') && fl('senpai_end') ? '先輩が、' : ((S.stats.jobsBy && S.stats.jobsBy.young) || 0) >= ((S.stats.jobsBy && S.stats.jobsBy.senpai) || 0) && S.youngMet ? '帳簿を見た若手が、' : '帳簿を見た先輩が、') + scene;
    box.innerHTML = `<h3>${E.name}</h3><div class="endScene" id="endScene"></div><p class="lead">${scene}${crowd}</p>
      <h3 style="font-size:calc(16px*var(--fs));margin-top:16px">検証ノート</h3>
      <table class="sum">
        <tr><td>1年の収支</td><td>${yen(r.profit)}${r.salePrice ? `（売れたお金 ${yen(r.salePrice)} を含む）` : ''}</td></tr>
        <tr><td>料金 − 作業料</td><td>${yen(r.margin)}</td></tr>
        <tr><td>往復の費用</td><td>${yen(r.other.travel)}</td></tr>
        <tr><td>谷の草が保たれた割合</td><td>${Math.round((r.green || 0) * 100)}%</td></tr>
        <tr><td>いちばん多いときの契約</td><td>${r.maxContracts || 0}件</td></tr>
        <tr><td>苦情</td><td>${r.complaints || 0}件</td></tr>
        <tr><td>地域の信頼</td><td>${S.rep}</td></tr>
      </table>
      <h3 class="sub" style="margin-top:14px">このゲームで変えていること</h3>
      <ul class="changes">${CHANGES.map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join('')}</ul>
      <p class="hint">料金や作業料の水準は、事業仮説の記事をもとにした仮の値です。</p>`;
    const cv = document.createElement('canvas');
    const low = PIX.bake(300, 120, PX, (c, w, h) => SCENE.drawScene(c, w, h, { loc: id === 'community' ? 'hall' : id === 'sell' ? (STORY.flag(S, 'coop_plan') ? 'barn' : 'town') : id === 'successor' ? (STORY.flag(S, 'senpai_partner') && !STORY.flag(S, 'young_trust') ? 'senpai' : 'youngh') : id === 'fail' || id === 'close' ? 'town' : 'home', season: 'summer', tod: 'evening' }), { dither: 0.5 });
    PIX.show(cv, low, PX); $('endScene').appendChild(cv);
    $('sumTitle').style.display = ''; $('sumNew').style.display = ''; $('sumNew').textContent = 'はじめから';
    $('sumNew').onclick = () => { $('ovSum').classList.remove('on'); newGame(); };
    $('ovSum').classList.add('on');
  }
  function showSummary() { afterVisit(); }

  // ───── ステータス（自分／つながり／田畑）。開いている間、時間は進まない ─────
  let stTab = 'me';
  const STATE_COL = { neat: '#9ad86a', grow: '#d8cc4e', rough: '#d88a36', ruin: '#a24a30', never: '#b4b2aa' };   // v3.10：地図の中の色と同じ
  function bar(v, max, cls) { return `<div class="pbar ${cls || ''}"><i style="width:${Math.max(0, Math.min(100, v / max * 100))}%"></i></div>`; }
  function openStatus(tab) {
    if (!S || S.mode !== 'visit') return;
    stTab = tab || stTab;
    document.querySelectorAll('#ovStatus .tabs button').forEach(b => { b.classList.toggle('on', b.dataset.tab === stTab); b.setAttribute('aria-selected', b.dataset.tab === stTab); });
    const box = $('stBody'); box.innerHTML = ''; box.scrollTop = 0;
    ({ me: statusMe, ties: statusTies, fields: statusFields })[stTab](box);
    $('ovStatus').classList.add('on');
  }
  function statusMe(box) {
    const v = S.vs, di = V.dayInfo(S);
    box.insertAdjacentHTML('beforeend', `<h3>行く末</h3>${roadsHtml()}`);
    const me = document.createElement('div'); me.className = 'me';
    const cv = document.createElement('canvas');
    PIX.show(cv, portraitLow('me', 'smile', null, Math.round(96 / PX)), PX);
    me.appendChild(cv);
    const who = document.createElement('div'); who.className = 'who';
    who.innerHTML = `<b>自分</b><div class="hint">埼玉から帰省中。${{ summer1: '夏休み', newyear: '年末年始', gw: '連休', summer2: '夏休み' }[S.visit.id]} ${di.day}/${di.days}日目・${V.clock(v.time)}</div>`;
    me.appendChild(who); box.appendChild(me);
    const m = V.me(S), g = V.gear(S), stg = V.VCONF.STAGES[V.stage(S)], cutter = V.cutterNow(S);
    const sharp = Math.round(cutter ? g.sharp.cutter : g.sharp.kama);
    box.insertAdjacentHTML('beforeend', `
      <div class="stat"><div class="row"><span>体力</span><b>${Math.round(v.stamina)} / ${V.maxSt(S)}</b></div>${bar(v.stamina, V.maxSt(S))}
        <div class="hint">麦茶で +${V.VCONF.TEA}（1日${V.VCONF.TEA_MAX}回）、実家の昼寝で +${V.VCONF.NAP}。夏の10時〜16時は疲れやすい。</div></div>
      <div class="stat"><div class="row"><span>地域の信頼</span><b>${S.rep}</b></div>${bar(S.rep, 100, 'warm')}
        <div class="hint">行事・寄り合い・頼みごと・山場の出来で上がる。</div></div>
      <div class="stat"><div class="row"><span>手元のお金</span><b>${yen(S.money)}</b></div><div class="row"><span>1年の収支</span><b>${yen(S.money - C.START_MONEY)}</b></div></div>
      <div class="stat"><div class="row"><span>能力</span><b>経験点 ${m.exp}</b></div>
        ${Object.entries(V.VCONF.ABIL).map(([k, a]) => `<div class="row"><span>${a.name}</span><b>${'■'.repeat(m.lv[k])}${'□'.repeat(4 - m.lv[k])}</b></div>`).join('')}
        <div class="hint">夜の絵日記で上げる。</div></div>
      <div class="stat"><div class="row"><span>道具</span><b>${stg.name}<span class="pips">${'■'.repeat(stg.lv)}${'□'.repeat(5 - stg.lv)}</span></b></div><div class="row"><span>切れ味</span><b>${sharp}</b></div>${bar(sharp, 100, sharp < 50 ? 'warm' : '')}
        <div class="hint">実家の納屋で手入れすると戻る（20分）。</div></div>
      <div class="stat"><div class="row"><span>窓口</span><b>${S.windowOpen ? '開いている' : 'まだ開いていない'}</b></div>
        <div class="row"><span>契約</span><b>${S.parcels.filter(p => p.status === 'contract').length}件</b></div>
        <div class="row"><span>会った地主</span><b>${S.parcels.filter(p => p.met).length} / 12</b></div></div>`);
  }
  function storyDots(pg) { return '●'.repeat(pg.done) + '×'.repeat(pg.missed || 0) + '○'.repeat(Math.max(0, pg.total - pg.done - (pg.missed || 0))); }
  function statusTies(box) {
    box.insertAdjacentHTML('beforeend', '<h3>物語</h3><p class="lead">話すたびに、その人の物語が少しずつ進む。●は読んだ章、×は見逃した章。「聞いた話」は、これまでの遊びで聞いた世間話の数。</p>');
    for (const who of [...STORY.ORDER, 'family']) {
      if (who === 'young' && !S.youngMet) continue;
      const pg = STORY.progress(S, who), p = STORY.PEOPLE[who];
      const name = who === 'family' ? '家族（電話）' : p.name;
      const where = who === 'family' ? '実家で夜に電話' : W.placeOf(p.place).name;
      const cid = p && p.cid;
      const row = document.createElement('div'); row.className = 'row2';
      row.innerHTML = `<span class="n">${name}<small>${where}${cid ? `・${S.rel[cid] >= C.REL.good ? '頼りになる' : S.rel[cid] >= C.REL.work ? '仕事を頼める' : '1章を読むと仕事を頼める'}` : ''}</small></span><span class="pips">${storyDots(pg)}</span>`;
      // v3.18：聞いた話（遊びをまたいで数える）。ボタンは名前の下の行にまとめる
      const btns = document.createElement('div'); btns.className = 'btns';
      if (who !== 'family' && TALK.has(who)) {
        const rc = TALK.record(S, who);
        row.querySelector('.n small').insertAdjacentHTML('beforeend', `<br>聞いた話 ${rc.n}／${rc.total}`);
        if (rc.n) {
          const b2 = document.createElement('button'); b2.className = 'pbtn'; b2.style.cssText = 'min-height:40px;font-size:calc(12px*var(--fs));padding:2px 8px'; b2.textContent = '聞いた話';
          b2.onclick = () => openPick(`${name}から聞いた話（${rc.n}／${rc.total}）`, rc.list.map(x => ({ label: x.title, note: '', fn: () => dialog(TALK.reread(x.id, x.choice).map(l => l[0] === 'n' ? l[2] : `${l[0] === 'me' ? '自分' : talkName(l[0])}「${l[2]}」`).join('\n'), [{ label: '閉じる', value: null, primary: true }]) })));
          btns.appendChild(b2);
        }
      }
      if (pg.read.length) {
        const b = document.createElement('button'); b.className = 'pbtn'; b.style.cssText = 'min-height:40px;font-size:calc(12px*var(--fs));padding:2px 8px'; b.textContent = '読み返す';
        b.onclick = () => openPick(`${name}の物語`, pg.read.map(c => ({ label: c.title, note: c.lines[0][2].slice(0, 22) + '…', fn: () => dialog(c.lines.map(l => l[0] === 'n' ? l[2] : `${STORY.PEOPLE[l[0]] ? STORY.PEOPLE[l[0]].name : ''}「${l[2]}」`).join('\n'), [{ label: '閉じる', value: null, primary: true }]) })));
        btns.appendChild(b);
      }
      if (btns.children.length) { row.classList.add('wrap'); row.appendChild(btns); }
      box.appendChild(row);
    }
    box.insertAdjacentHTML('beforeend', '<h3 style="margin-top:22px">地主</h3>');
    for (const p of S.parcels) {
      const d = AZ.def(p.id), ty = C.TYPES[d.type];
      const tag = p.status === 'contract' ? `<span class="tag ok">契約・${C.PLANS[p.plan].name}</span>` : p.consulted ? '<span class="tag warn">相談あり</span>' : ({ met: '<span class="tag">会った</span>', phone: '<span class="tag">電話で話した</span>', via: '<span class="tag">父を通して頼まれた</span>', known: '<span class="tag">名前だけ</span>', none: '<span class="tag">分からない</span>' })[V.contactOf(S, p.id)];
      const name = p.known || p.met ? W.OWNER_NAMES[p.id] : '持ち主が分からない';
      const sub = `${p.id}. ${d.name}${p.wishKnown && p.status !== 'contract' ? `・「${STORY.WISH_SHORT[ty.pref]}」` : ''}${p.reject && p.status !== 'contract' ? `・断られた理由：${{ timing: '時期', trust: '信頼', fit: '中身', price: '値段' }[p.reject.reason]}` : ''}`;
      const ow = 'o' + p.id, rc = TALK.has(ow) && (p.met || TALK.record(S, ow).n) ? TALK.record(S, ow) : null;
      box.insertAdjacentHTML('beforeend', `<div class="row2${rc && rc.n ? ' wrap' : ''}" data-o="${p.id}"><span class="n">${name}<small>${sub}${rc ? `<br>聞いた話 ${rc.n}／${rc.total}` : ''}</small></span>${tag}</div>`);
      if (rc && rc.n) {
        const row = box.lastElementChild, btns = document.createElement('div'); btns.className = 'btns';
        const b2 = document.createElement('button'); b2.className = 'pbtn'; b2.style.cssText = 'min-height:40px;font-size:calc(12px*var(--fs));padding:2px 8px'; b2.textContent = '聞いた話';
        b2.onclick = () => openPick(`${W.OWNER_NAMES[p.id]}から聞いた話（${rc.n}／${rc.total}）`, rc.list.map(x => ({ label: x.title, note: '', fn: () => dialog(TALK.reread(x.id, x.choice).map(l => l[0] === 'n' ? l[2] : `${l[0] === 'me' ? '自分' : talkName(l[0])}「${l[2]}」`).join('\n'), [{ label: '閉じる', value: null, primary: true }]) })));
        btns.appendChild(b2); row.appendChild(btns);
      }
    }
  }
  // 3×5ドットの数字
  const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
  function digits(c, n, x, y, col) {
    String(n).split('').forEach((ch, k) => { const g = DIG[+ch]; for (let i = 0; i < 15; i++) if (g[i] === '1') { c.fillStyle = col; c.fillRect(x + k * 4 + i % 3, y + Math.floor(i / 3), 1, 1); } });
  }
  function fieldNext(pid) {
    const q = AZ.parcel(S, pid), ms = S.mode === 'visit' ? mowState(pid) : null, y = S.mode === 'visit' ? V.yamabaToday(S) : null;
    if (y && y.pid === pid) return '今日の山場。自分で刈る';
    if (q.boar && !q.trap) return `${q.beast === 'deer' ? 'シカ' : 'イノシシ'}が出ている。市役所で駆除を頼める`;
    if (q.consulted && q.status !== 'contract') return '相談を受けている。家を訪ねて話を聞く';
    if (q.status === 'contract') return ms === 'ok' ? '契約した田畑。帰省中はいつでも刈れる' : '契約した田畑';
    if (ms === 'ok') return 'この帰省のうちは刈れる';
    if (ms === 'who') return '持ち主を探す（民家を訪ねる・市役所で調べる）';
    if (q.wishKnown && (q.status === 'none' || q.status === 'self')) return `契約を持ちかけられる（望み：${STORY.WISH_SHORT[AZ.ownerInfo(pid).pref] || ''}）`;
    if (ms === 'ask') return '持ち主に「一度、刈らせて」と頼める';
    return '';
  }
  function statusFields(box) {
    const rank = q => { const y = S.mode === 'visit' ? V.yamabaToday(S) : null, sv = AZ.seen(S, q.id).level !== 'never', st = AZ.stateOf(q.grass);
      return y && y.pid === q.id ? 0 : q.consulted && q.status !== 'contract' ? 1 : sv && st === 'ruin' ? 2 : sv && st === 'rough' ? 3 : q.status === 'contract' ? 4 : 5; };
    const list = S.parcels.slice().sort((a, b) => rank(a) - rank(b) || a.id - b.id), canGo = S.mode === 'visit';
    box.insertAdjacentHTML('beforeend', `<p class="fnote">${canGo ? '押すと、地図でその田畑を選ぶ。' : ''}気にかけたい田畑から順に並べている。</p>`);
    for (const p of list) {
      const d = AZ.def(p.id), sv = AZ.seen(S, p.id);
      const st = sv.level === 'never' ? 'まだ見ていない' : STATE_NAME[AZ.stateOf(p.grass)];
      const who = p.known || p.met ? W.OWNER_NAMES[p.id] : '持ち主不明';
      const tag = p.status === 'contract' ? `<span class="tag ok">${C.PLANS[p.plan].name}</span>` : p.consulted ? '<span class="tag warn">相談</span>' : '';
      const nx = fieldNext(p.id);
      box.insertAdjacentHTML('beforeend', `<div class="row2 frow${canGo ? ' go' : ''}" data-pid="${p.id}"><i class="dot" style="width:10px;height:10px;flex:none;background:${sv.level === 'never' ? STATE_COL.never : STATE_COL[AZ.stateOf(p.grass)]};box-shadow:0 0 0 2px #24251f"></i><span class="n">${d.name}<small>${st}・${who}${nx ? `<br><b class="fnext">→ ${nx}</b>` : ''}</small></span>${tag}</div>`);
    }
    if (canGo) box.querySelectorAll('.frow').forEach(el => { el.onclick = () => { $('ovStatus').classList.remove('on'); focusPin(+el.dataset.pid); }; });
  }
  $('bStatus').onclick = () => openStatus();
  document.querySelectorAll('#ovStatus .tabs button').forEach(b => { b.onclick = () => openStatus(b.dataset.tab); });
  $('stClose').onclick = () => $('ovStatus').classList.remove('on');
  $('stDiary').onclick = () => openDiaryBook();

  // ───── ボタン ─────
  async function newGame() {
    if (load()) { const ok = await confirmDlg('保存したデータを消して、はじめから遊びます。', 'はじめから'); if (!ok) return; }
    S = AZ.newGame(); MSG.length = 0; Object.keys(announced).forEach(k => delete announced[k]);
    await opening();
    startVisit();
  }
  // はじまり：埼玉の家で、父からの電話
  function opening() {
    return new Promise(res => {
      const pages = [
        ['埼玉の家・7月の夜', ['父から電話があった。', '「今年は、田んぼの草がひどうてのう。隣の松本さんも腰を悪うして、もう刈れんらしい」', '「遠うに住んどる人の田は、なおさらよ。誰が刈るんかのう」', '受話器を置くと、子どもが「じいちゃん、元気？」と聞いた。']],
        ['夏休み', ['農業をやめても、草刈りの責任は残る。', '谷の田んぼを、遠くからでも預かれないか。', '夏休みに7日間、小谷に帰ることにした。']],
      ];
      let k = 0;
      const render = () => {
        const [t, lines] = pages[k];
        $('phPic').innerHTML = `<div class="ttl">${t}</div>`; $('phPic').style.height = '44px';
        $('phBody').innerHTML = lines.map(l => `<p class="lead">${l}</p>`).join('');
        phoneFoot([{ label: k + 1 < pages.length ? '次へ' : '谷へ帰る', primary: true, fn: () => { if (++k < pages.length) render(); else { $('ovPhone').classList.remove('on'); $('phPic').style.height = ''; res(); } } }]);
      };
      show('visit'); $('ovPhone').classList.add('on'); render();
    });
  }
  async function cont() {
    const s = load(); if (!s) return;
    S = s; MSG.length = 0;
    show('visit'); pxSize();
    if (S.mode === 'visit') { refresh(); return; }
    // v3.13：電話の夜の途中で閉じたら、その夜をそのまま続ける（作り直すと、答えた案件がもう一度出て二重に払えた）
    afterPhone();
  }
  $('bNew').onclick = newGame;
  $('bCont').onclick = cont;
  $('bMenu').onclick = async () => {
    const r = await dialog('ほかのこと\n遊んだところまでは自動で保存される', [{ label: `読んだ会話を飛ばす：${OPT.skip ? 'オン' : 'オフ'}`, value: 'skip' }, { label: `草刈りの音：${OPT.sound ? 'オン' : 'オフ'}`, value: 'sound' }, { label: `文字の大きさ：${FS_NAME[OPT.fs] || '大'}`, value: 'fs' }, { label: 'このゲームについて', value: 'about' }, { label: 'タイトルへ', value: 'title' }, { label: '閉じる', value: null, primary: true }]);
    if (r === 'sound') { OPT.sound = !OPT.sound; lsSet('azemori-v3-opt', OPT); toast(`草刈りの音：${OPT.sound ? 'オン' : 'オフ'}`); }
    if (r === 'skip') { OPT.skip = !OPT.skip; lsSet('azemori-v3-opt', OPT); toast(`読んだ会話を飛ばす：${OPT.skip ? 'オン' : 'オフ'}`); }
    if (r === 'fs') { OPT.fs = OPT.fs === 1 ? 1.2 : OPT.fs === 1.2 ? 1.4 : 1; lsSet('azemori-v3-opt', OPT); applyFs(); if (typeof fitCmds === 'function') fitCmds(); toast(`文字の大きさ：${FS_NAME[OPT.fs]}`); $('bMenu').onclick(); return; }   // 続けて選べるよう、メニューを開き直す
    if (r === 'title') { save(); show('title'); bakeTitle(); }
    if (r === 'about') openAbout();
  };
  // v3.16：このゲームについて（題材・架空であること・素材の出どころ・書体のライセンス・制度の簡略化・保存）
  function openAbout() {
    $('aboutBody').innerHTML = `<h3>このゲームについて</h3>
      <h4>題材</h4><p>作者の note 記事「農業をやめても、草刈りの責任は残る。」で考えた、帰省しながら遠くの田畑を預かる仕事の仮説をもとにしたゲームです。</p>
      <h4>架空であること</h4><ul><li>登場する人物・団体・お店、田畑とその持ち主は、すべて架空です。</li><li>小谷の風景と地形は舞台として使っていますが、田畑の場所や持ち主は実際とは関係ありません。</li></ul>
      <h4>制度とお金</h4><ul><li>管理料・草刈り代・燃料代・固定資産税、農業委員会の意向調査や勧告、農地の貸し借りなどは、実際の制度をもとに、ゲームとして遊べるように簡単にしたり大げさにしたりしています。</li><li>実際の手続きや金額とは違います。実際のことは、お住まいの市町村や農業委員会に確かめてください。</li></ul>
      <h4>絵と素材</h4><ul><li>風景の絵：作者が撮った小谷の写真をもとに、ドット絵にしました。</li><li>人物の絵と一部の場所の絵：生成AI（Google Gemini）で作った画像をもとに、ドット絵にしました。</li><li>地図：国土地理院の地理院地図（標準地図）をもとに、土地の使われ方・道・川・建物を読み取り、ドット絵で描き直しました（国土地理院の地図を加工して作成。形や位置は簡単にしています）。<br><small>出典：国土地理院ウェブサイト（https://maps.gsi.go.jp/）</small></li></ul>
      <h4>書体</h4><p>DotGothic16<br><small>Copyright 2020 The DotGothic16 Project Authors (https://github.com/fontworks-fonts/DotGothic16)<br>SIL Open Font License, Version 1.1 のもとで使っています。</small></p>
      <h4>保存</h4><p>遊んだところまでは、この端末のブラウザの中に保存します。ブラウザの履歴やサイトのデータを消すと、続きから遊べなくなります。</p>`;
    $('aboutClose').onclick = () => $('ovAbout').classList.remove('on');
    $('ovAbout').classList.add('on'); $('aboutBody').scrollTop = 0;
  }
  $('bAbout').onclick = openAbout;
  function openDiaryBook() {
    {
      const box = $('diaryBody'); box.innerHTML = '<h3>絵日記</h3><div class="d">これまでの日々</div>';
      const ds = S.vs.diary.slice().reverse();
      if (!ds.length) box.innerHTML += '<p class="empty">まだ何も書いていない。</p>';
      ds.forEach(d => { const ul = document.createElement('ul'); ul.innerHTML = `<li class="story">${d.label}</li>` + d.entries.slice(0, 6).map(e => `<li>${e.text}</li>`).join(''); box.appendChild(ul); });
      $('diaryNext').onclick = () => $('ovDiary').classList.remove('on');
      $('diaryNext').textContent = 'もどる';
      $('ovDiary').classList.add('on');
    }
  }
  $('bYaki').onclick = () => OKOYAKI.open({ menu: 'soba', sound: OPT.sound ? 0.5 : 0, onDone: r => toast(`焼き上がり：${GRADE_NAME[r.grade]}`) });
  $('sumTitle').onclick = () => { $('ovSum').classList.remove('on'); show('title'); bakeTitle(); };
  $('sumNew').onclick = () => { $('ovSum').classList.remove('on'); newGame(); };

  let rz = 0;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (screenName === 'title') bakeTitle(); else if (S && S.mode === 'visit') { pxSize(); sceneCache.clear(); portraitKey = ''; drawStage(); renderMsg(); } }, 150); });
  show('title');
  bakeTitle();
  // テスト用の入り口
  window.__AZ = { get state() { return S; }, refresh, openStatus, get msgs() { return MSG.length; },
    // テスト用：2年目の夏の最後へ飛ぶ
    debugEnd(flags, extra) { S.mode = 'end'; S.over = true; S.vs = S.vs || {}; Object.assign(STORY.st(S).flags, flags || {}); Object.assign(S, extra || {}); S.ending = null; S.result = AZ.result(S); afterVisit(); },
    // テスト用：その帰省の d 日目の朝へ飛ぶ（本番の画面には出さない）
    jumpDay(d) { while (S.mode === 'visit' && S.visit.day < d) V.endDay(S); MSG.length = 0; refresh(); },
    finishVisit() { while (S.mode === 'visit') V.endDay(S); save(); afterVisit(); },
    phone: () => PHONE, openPhone, afterPhone, startVisit, portrait: (l, s, h) => portraitLow(l, 'normal', s, h) };
})();
