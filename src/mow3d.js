/* 小谷の夏休み — 草刈りの場面（斜め上から見下ろす立体的なドット絵。主人公を仮想スティックで動かして刈る） */
(function (root) {
  'use strict';
  function hash(a, b, c) { let h = (a * 374761393 + b * 668265263 + (c || 0) * 1274126177) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  // ═════════ 動きと刈り取り（描画なし。Node でも試せる） ═════════
  const GRID = { S: [9, 12], M: [11, 15], L: [13, 19] };          // 横×縦のマス（いちばん下の1列は水路）
  const TOOLS = {
    // v3.11：道具の差を手ざわりで分かるほど大きく（中くらいの田で 鎌70秒・借りた刈払機40秒・古い34秒・新しい22秒・乗用12秒が目安）
    kama: { name: '鎌', r: 0.7, speed: 1.9, cut: 0.10 },
    kariharai: { name: '刈払機', r: 1.1, speed: 2.4, cut: 0.06 },
    ride: { name: '乗用の草刈機', r: 2.2, speed: 3.6, cut: 0.03 },
  };
  const SLOPE = { speed: 0.55, cut: 3, kama: 1.3 };   // 法面は歩くのが遅く、刈るのに3倍かかる（v3.11：鎌なら1.3倍）
  const KIWA = { cut: 3, min: 3 };   // v3.11：きわを刈払機・乗用で刈ると、手もとでも遊びの中でも3倍かかる（鎌ならふつう。目安の時間は、刈払機できわまで刈ったとき）
  const T_GRASS = 0, T_DITCH = 1, T_SLOPE = 2, T_MUD = 3;
  const MUD = { speed: 0.6 };   // 春のぬかるみ：歩くのが遅い

  const sharpMul = sh => sh >= 50 ? 1 : sh >= 20 ? 1.5 : 2.5;
  const shp = (F, cur) => cur === 'ride' || F.sharp[cur] === undefined ? 100 : F.sharp[cur];
  const TOOLNAME = { kama: 'kama', cutter: 'kariharai', ride: 'ride', kariharai: 'kariharai' };
  function makeField(o) {
    const [cols, rows] = GRID[o.size] || GRID.M;
    const F = { o, cols, rows, type: new Uint8Array(cols * rows), cut: new Uint8Array(cols * rows), prog: new Float32Array(cols * rows), dir: new Uint8Array(cols * rows), stone: new Uint8Array(cols * rows), total: 0, cutN: 0, stonesTaken: 0, events: [], blockStone: -1, nearStone: -1,
      minAcc: 0, refuels: 0, fillsUsed: 0, outOfFuel: false, kamaUsed: false, hitCD: 0, hits: 0, hitsRight: 0, found: 0, fuelUsed: 0 };
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      if (y === rows - 1) { F.type[i] = T_DITCH; continue; }
      F.type[i] = o.terrace && y % 4 === 3 ? T_SLOPE : T_GRASS;
      if (o.season === 'spring' && F.type[i] === T_GRASS && hash(x + 3, y + 5, 11) < 0.22) F.type[i] = T_MUD;
      F.total++;
    }
    const nStone = o.stones || (o.size === 'S' ? 2 : o.size === 'M' ? 3 : 4);
    for (let k = 0, tries = 0; k < nStone && tries < 50; tries++) {
      const sd = o.seed || o.pid || 1, x = 1 + Math.floor(hash(sd, tries, 5) * (cols - 2)), y = 1 + Math.floor(hash(sd, tries, 9) * (rows - 4));
      const i = y * cols + x;
      if (F.stone[i] || F.type[i] === T_DITCH) continue;
      F.stone[i] = 1; k++;
    }
    // v3.1：草に隠れた石・空き缶・木片（ゆっくり進むと見つかる。速く刈ると見つける前に刃が当たる）
    F.hid = new Uint8Array(cols * rows); F.okind = new Uint8Array(cols * rows);
    if (o.season !== 'winter') {
      const nHid = o.size === 'S' ? 1 : o.size === 'M' ? 2 : 3;
      for (let k = 0, tries = 0; k < nHid && tries < 80; tries++) {
        const x = Math.floor(hash(o.pid || 1, tries, 21) * cols), y = 1 + Math.floor(hash(o.pid || 1, tries, 23) * (rows - 4));
        const i = y * cols + x;
        if (F.stone[i] || F.type[i] === T_DITCH || (Math.abs(x + 0.5 - Math.min(cols - 0.6, 1.5)) < 2 && y > rows - 4)) continue;
        F.stone[i] = 1; F.hid[i] = 1; F.okind[i] = Math.floor(hash(x, y, 25) * 3); k++;
      }
    }
    // v3.2：畑。作っている畑（o.crops）は畝に野菜が並び、刃を当てると「当てた」に数える。畝は越えられない（端をまわる）
    if (o.crops && o.season !== 'winter') {
      F.crop = new Uint8Array(cols * rows);
      for (let y = 1; y <= rows - 4; y++) if (y % 3 === 1) for (let x = 1; x < cols - 1; x++) {
        const i = y * cols + x;
        if (F.stone[i] || F.type[i] !== T_GRASS) continue;
        F.crop[i] = 1; F.total--;
      }
    }
    // v3.4：草の種類（夏）。硬い草（セイタカアワダチソウ・篠竹）は刈るのに時間がかかり刃が減る。つる（クズ）は刈払機に巻き付く
    F.kind = new Uint8Array(cols * rows);
    const nearStart = (x, y) => Math.abs(x + 0.5 - Math.min(cols - 0.6, 1.5)) < 2 && y > rows - 4;
    if (o.season === 'summer' && o.pid) {
      for (let y = 0; y < rows - 1; y++) for (let x = 0; x < cols; x++) {
        const i = y * cols + x; if (F.type[i] !== T_GRASS || F.stone[i] || (F.crop && F.crop[i]) || nearStart(x, y)) continue;
        const n = hash((x >> 1) + o.pid * 7, (y >> 1) + o.pid * 3, 41), edge = x === 0 || x === cols - 1 || y === 0;
        if (edge && (o.grass || 0) >= 40 && hash(x, y, 43 + o.pid) < 0.5) F.kind[i] = 2;
        else if (n < 0.14 + ((o.grass || 0) >= 60 ? 0.1 : 0)) F.kind[i] = 1;
      }
    }
    F.wrap = 0; F.wrapped = false; F.unwraps = 0;
    // 生き物（夏と春）：近づくと逃げる。罰はない
    F.critters = [];
    const ckinds = { summer: ['frog', 'kiji', 'snake'], spring: ['frog', 'kiji'] }[o.season];
    if (ckinds && o.pid) for (let k = 0, tries = 0; k < (o.size === 'L' ? 3 : 2) && tries < 40; tries++) {
      const x = Math.floor(hash(o.pid, tries, 51) * cols), y = 1 + Math.floor(hash(o.pid, tries, 53) * (rows - 4)), i = y * cols + x;
      if (F.stone[i] || F.type[i] === T_DITCH || nearStart(x, y)) continue;
      F.critters.push({ x: x + 0.5, y: y + 0.5, kind: ckinds[(k + o.pid) % ckinds.length], on: false, age: 0 }); k++;
    }
    // イノシシの寝床の跡（住みついた区画）
    if (o.boar) {
      const bx = Math.max(1, Math.floor(cols / 2) - 1), by = 1 + Math.floor(rows / 4);
      F.bed = new Uint8Array(cols * rows);
      for (let y = by; y < by + 2; y++) for (let x = bx; x < bx + 3; x++) { const i = y * cols + x; if (F.type[i] !== T_GRASS || F.stone[i]) continue; F.bed[i] = 1; F.cut[i] = 1; F.cutN++; }
      F.bedSeen = false;
    }
    // 見つけもの（山場で1つ。持ち主にまつわる物が草の下から出てくる）
    F.findAt = -1; F.foundItem = false;
    if (o.find) for (let tries = 0; tries < 60; tries++) {
      const x = Math.floor(hash(o.pid, tries, 61) * cols), y = 1 + Math.floor(hash(o.pid, tries, 63) * (rows - 5)), i = y * cols + x;
      if (F.stone[i] || F.type[i] === T_DITCH || F.cut[i] || nearStart(x, y)) continue;
      F.findAt = i; break;
    }
    // v3.11：きわ（水路ぎわの1列・四隅・石のまわり）。刈払機だと3倍の時間がかかり、刃の右側で触れると跳ねる。鎌ならふつう
    F.kiwa = new Uint8Array(cols * rows);
    for (let y = 0; y < rows - 1; y++) for (let x = 0; x < cols; x++) {
      const i = y * cols + x; if (F.type[i] === T_DITCH || (F.crop && F.crop[i])) continue;
      const corner = (x === 0 || x === cols - 1) && (y === 0 || y === rows - 2);
      let nearStone = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = idx(F, x + dx, y + dy); if (j >= 0 && F.stone[j] && !F.hid[j]) nearStone = true; }
      if (y === rows - 2 || corner || nearStone) F.kiwa[i] = 1;
    }
    F.swaps = 0; F.kiwaHits = 0;
    F.wTotal = 0; for (let i = 0; i < cols * rows; i++) if (F.type[i] !== T_DITCH && !(F.crop && F.crop[i])) F.wTotal += F.kiwa[i] ? KIWA.min : 1;
    // 道具：o.gear（帰省の計算 mowGear の結果）があれば、切れ味・燃料・部品・腕を使う。なければ目安時間だけで動く
    const g = o.gear;
    F.cur = g ? g.tool : (o.tool === 'kariharai' ? 'cutter' : o.tool || 'cutter');
    F.startTool = F.cur;
    F.sharp = { kama: g ? g.kama.sharp : 100, cutter: g && g.cutter ? g.cutter.sharp : 100 };
    F.fuel = g && g.cutter ? g.cutter.fuel : Infinity; F.fills = g && g.cutter ? g.cutter.fills : 0;
    if (g && F.cur === 'cutter' && F.fuel <= 0 && F.fills > 0) refuel(F);
    setTool(F, F.cur);
    F.px = Math.min(cols - 0.6, 1.5); F.py = rows - 1.6; F.face = 2; F.moving = false;
    return F;
  }
  function setTool(F, cur) {
    const g = F.o.gear, sk = 1 + 0.05 * (g ? g.skillLv : 0);
    F.cur = cur;
    const base = TOOLS[TOOLNAME[cur]];
    F.tool = Object.assign({}, base);
    if (g && cur === 'cutter') { F.tool.r = base.r * g.cutter.width; F.tool.speed = base.speed * g.cutter.speed; F.tool.slope = g.cutter.slope; }
    F.tool.speed *= sk * (F.o.stamina !== undefined && F.o.stamina < 25 ? 0.8 : 1);   // v3.10：体力25未満は足が重い（速さ0.8倍）
    if (cur === 'kama') F.kamaUsed = F.kamaUsed || F.startTool !== 'kama';
  }
  // 1マスあたりの分（切れ味100のとき）
  function tileMin(F, cur) {
    const g = F.o.gear;
    const n = cur === 'kama' ? F.total : (F.wTotal || F.total);   // 刈払機・乗用は、きわを3倍に数えたマス数で割る（全部を刈払機で刈ると目安どおり）
    if (!g) return F.o.baseMin / n;
    return (cur === 'ride' ? g.ride.min : cur === 'kama' ? g.kama.min : g.cutter.min) / n;
  }
  // 残りの見積もり用：きわを数えない1マスあたりの分
  function tileMinPlain(F, cur) { const g = F.o.gear; if (!g) return F.o.baseMin / F.total; return (cur === 'ride' ? g.ride.min : cur === 'kama' ? g.kama.min : g.cutter.min) / F.total; }
  function wearOf(F, cur) { const g = F.o.gear; return !g || cur === 'ride' ? 0 : cur === 'kama' ? g.kama.wear : g.cutter.wear; }
  function refuel(F) { if (F.fills <= 0) return false; F.fills--; F.fillsUsed++; F.refuels++; F.fuel = F.o.gear.cutter.tank; F.outOfFuel = false; return true; }
  function switchToKama(F) { setTool(F, 'kama'); F.outOfFuel = false; }
  // v3.11：刈っている途中の持ち替え（遊びの中で1分）。戻せるのは、はじめに持ってきた刈払機・乗用
  function canSwap(F) { if (F.cur !== 'kama') return 'kama'; const st = F.startTool; if (st === 'ride') return 'ride'; if (st === 'cutter' && (F.fuel > 0 || F.fills > 0)) return 'cutter'; return null; }
  function swapTool(F) {
    const to = canSwap(F); if (!to) return null;
    if (to === 'cutter' && F.fuel <= 0) refuel(F);
    setTool(F, to); F.outOfFuel = false; F.wrapped = false; F.wrap = 0; F.swaps++; return to;
  }
  const idx = (F, x, y) => (x < 0 || y < 0 || x >= F.cols || y >= F.rows) ? -1 : y * F.cols + x;
  function solid(F, x, y) {
    const i = idx(F, x, y);
    if (i < 0) return true;                         // 畦の外へは出られない
    return F.type[i] === T_DITCH || F.stone[i] === 1 || !!(F.crop && F.crop[i]);
  }
  const RAD = 0.3;
  function blockedAt(F, x, y) {
    const pts = [[x - RAD, y - RAD], [x + RAD, y - RAD], [x - RAD, y + RAD], [x + RAD, y + RAD]];
    for (const [a, b] of pts) { const tx = Math.floor(a), ty = Math.floor(b); if (solid(F, tx, ty)) return idx(F, tx, ty); }
    return null;
  }
  // 1コマ分すすめる。ix, iy は -1〜1 の入力
  const RIGHT = [[1, 0], [0, 1], [-1, 0], [0, -1]];   // 向きごとの「右」（上・右・下・左を向いたとき）
  const SLOW = 0.6, SEE_SLOW = 1.7, SEE_FAST = 0.85;
  function step(F, dt, ix, iy) {
    const mag = Math.min(1, Math.hypot(ix, iy));
    F.moving = mag > 0.15; F.slow = mag <= SLOW;
    F.blockStone = -1;
    F.hitCD = Math.max(0, F.hitCD - dt);
    if (F.moving) {
      const ti = idx(F, Math.floor(F.px), Math.floor(F.py));
      const sp = F.tool.speed * (F.boost || 1) * mag * (ti >= 0 && F.type[ti] === T_SLOPE ? (F.tool.slope || SLOPE.speed) : ti >= 0 && F.type[ti] === T_MUD ? MUD.speed : 1);
      const vx = ix / Math.max(mag, 1e-6) * sp * dt, vy = iy / Math.max(mag, 1e-6) * sp * dt;
      if (Math.abs(ix) > Math.abs(iy)) F.face = ix > 0 ? 1 : 3; else F.face = iy > 0 ? 2 : 0;
      let b = blockedAt(F, F.px + vx, F.py);
      if (b === null) F.px += vx; else if (b >= 0 && F.stone[b]) F.blockStone = b;
      b = blockedAt(F, F.px, F.py + vy);
      if (b === null) F.py += vy; else if (b >= 0 && F.stone[b]) F.blockStone = b;
    }
    // 近くの石（指を離しても「どける」を出し続けるため、入力とは関係なく探す）
    F.nearStone = -1; let nd = 1.25;
    for (let y = Math.floor(F.py) - 1; y <= Math.floor(F.py) + 1; y++) for (let x = Math.floor(F.px) - 1; x <= Math.floor(F.px) + 1; x++) {
      const i = idx(F, x, y); if (i < 0 || !F.stone[i]) continue;
      const d = Math.hypot(x + 0.5 - F.px, y + 0.5 - F.py); if (d < nd) { nd = d; F.nearStone = i; }
    }
    // 隠れたものを見つける（ゆっくりなら遠くから、速いと目の前まで来ないと気づかない）
    const see = F.slow ? SEE_SLOW : SEE_FAST;
    for (let y = Math.floor(F.py - 2); y <= Math.floor(F.py + 2); y++) for (let x = Math.floor(F.px - 2); x <= Math.floor(F.px + 2); x++) {
      const i = idx(F, x, y); if (i < 0 || !F.hid[i]) continue;
      if (Math.hypot(x + 0.5 - F.px, y + 0.5 - F.py) < see) { F.hid[i] = 0; F.found++; F.events.push({ x: x + 0.5, y: y + 0.5, reveal: true, kind: F.okind[i] }); }
    }
    for (const c of F.critters) if (!c.on && Math.hypot(c.x - F.px, c.y - F.py) < 1.7) { c.on = true; F.events.push({ x: c.x, y: c.y, critter: c.kind }); }
    if (F.bed && !F.bedSeen) { const i = idx(F, Math.floor(F.px), Math.floor(F.py - 1)); if (i >= 0 && F.bed[i] || (idx(F, Math.floor(F.px), Math.floor(F.py)) >= 0 && F.bed[idx(F, Math.floor(F.px), Math.floor(F.py))])) { F.bedSeen = true; F.events.push({ x: F.px, y: F.py, bed: true }); } }
    if (F.cur === 'cutter' && F.outOfFuel) return;   // 燃料切れ：エンジンが止まっている
    if (F.wrapped) return;                           // つるが巻き付いて、刃が回らない
    // 刃の届く範囲を刈る（刈払機・草刈機は進む向きの少し前、鎌は手もと）。刈払機は左前で刈る（刃が反時計回り）
    const r = F.tool.r, rv = RIGHT[F.face], lean = F.cur === 'cutter' ? -0.22 : 0;
    const fx = [0, 1, 0, -1][F.face] * r * 0.25 + rv[0] * r * lean, fy = [-1, 0, 1, 0][F.face] * r * 0.25 + rv[1] * r * lean;
    const cx = F.px + fx, cy = F.py + fy;
    const tm = tileMin(F, F.cur), wr = wearOf(F, F.cur);
    for (let y = Math.floor(cy - r); y <= Math.floor(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.floor(cx + r); x++) {
      const i = idx(F, x, y);
      if (i < 0 || F.cut[i] || F.type[i] === T_DITCH) continue;
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (F.crop && F.crop[i]) {   // 畝の野菜：刃のまん中寄りで触れると傷める（鎌は手もとなので当てにくい）
        if (F.crop[i] === 1 && F.moving && d < r * 0.55 && F.hitCD <= 0 && wr > 0) { F.crop[i] = 2; F.hitCD = 0.8; F.hits++; F.events.push({ x: x + 0.5, y: y + 0.5, hit: true, side: '', dmg: 0, kind: 3, crop: true }); }
        continue;
      }
      if (F.stone[i]) {   // 刃が石に当たる。刈払機は刃の右側で当たると大きく跳ねる（キックバック）
        if (F.moving && d < r * 0.75 && F.hitCD <= 0 && wr > 0) {
          const side = (x + 0.5 - F.px) * rv[0] + (y + 0.5 - F.py) * rv[1] > 0.15 ? 'right' : 'left';
          const dmg = F.cur === 'cutter' ? (side === 'right' ? 10 : 4) : 6;
          F.sharp[F.cur] = Math.max(0, F.sharp[F.cur] - dmg); F.hitCD = 0.8; F.hits++; if (side === 'right' && F.cur === 'cutter') F.hitsRight++;
          const was = F.hid[i]; F.hid[i] = 0;
          F.events.push({ x: x + 0.5, y: y + 0.5, hit: true, side: F.cur === 'cutter' ? side : '', dmg, kind: F.okind[i], wasHidden: !!was });
        }
        continue;
      }
      if (d > r) continue;
      const kw = F.kiwa[i] && F.cur !== 'kama' ? KIWA.cut : 1, sl = F.type[i] === T_SLOPE ? (F.cur === 'kama' ? SLOPE.kama : SLOPE.cut) : 1;
      // きわを刈払機の刃の右側で刈ると、あぜや石に当たって跳ねる（刈払機は左側で刈るもの）
      if (F.kiwa[i] && F.cur === 'cutter' && F.moving && F.hitCD <= 0 && wr > 0 && (x + 0.5 - F.px) * rv[0] + (y + 0.5 - F.py) * rv[1] > 0.25) {
        if (!F.kiwaWarned) { F.kiwaWarned = true; F.hitCD = 1.2; F.events.push({ x: x + 0.5, y: y + 0.5, kiwaWarn: true }); continue; }   // 最初の1回は「危ない」だけ（数えない）
        F.sharp.cutter = Math.max(0, F.sharp.cutter - 3); F.hitCD = 1.2; F.hits++; F.kiwaHits++; F.hitsRight++;
        F.events.push({ x: x + 0.5, y: y + 0.5, hit: true, side: 'right', dmg: 3, kind: 0, kiwa: true });
      }
      F.prog[i] += dt / (F.tool.cut * sl * kw * (F.kind[i] === 1 ? 1.8 : F.kind[i] === 2 ? 1.3 : 1) * sharpMul(shp(F, F.cur)));
      if (F.prog[i] >= 1) {
        F.cut[i] = 1; F.cutN++; F.dir[i] = F.face;
        const m = tm * sharpMul(shp(F, F.cur)) * (F.kind[i] === 1 ? 1.5 : F.kind[i] === 2 ? 1.2 : 1) * (F.kiwa[i] && F.cur !== 'kama' ? KIWA.min : 1);
        F.minAcc += m;
        if (wr) F.sharp[F.cur] = Math.max(0, F.sharp[F.cur] - wr * (F.kind[i] === 1 ? 2 : 1));
        if (i === F.findAt) { F.foundItem = true; F.events.push({ x: x + 0.5, y: y + 0.5, find: true }); }
        if (F.kind[i] === 2 && F.cur !== 'kama' && ++F.wrap >= 4) { F.wrapped = true; F.events.push({ x: x + 0.5, y: y + 0.5, wrap: true }); F.events.push({ x: x + 0.5, y: y + 0.5 }); return; }
        if (F.cur === 'cutter' && F.o.gear) { F.fuel -= m; F.fuelUsed += m; if (F.fuel <= 0) { F.fuel = 0; F.outOfFuel = true; } }
        F.events.push({ x: x + 0.5, y: y + 0.5 });
        if (F.outOfFuel) return;
      }
    }
  }
  function unwrap(F) { if (!F.wrapped) return false; F.wrapped = false; F.wrap = 0; F.unwraps++; return true; }   // エンジンを止めて、巻き付いたつるを外す（+5分）
  function removeStone(F, i) { if (i < 0 || !F.stone[i]) return false; F.stone[i] = 0; F.stonesTaken++; return true; }
  function ratio(F) { return F.cutN / F.total; }
  function used(F) { return Math.round(F.minAcc / 10) * 10 + F.stonesTaken * 10 + F.refuels * 5 + (F.unwraps || 0) * 5 + (F.swaps || 0); }
  // 残りを刈るときに使う道具（燃料が尽きて缶もなければ鎌）
  function restTool(F) { return F.cur === 'cutter' && F.o.gear && F.fuel <= 0 && F.fills <= 0 ? 'kama' : F.cur; }
  function restMin(F) {
    let stones = 0; for (let i = 0; i < F.stone.length; i++) stones += F.stone[i];
    const t = restTool(F);
    return Math.round(tileMinPlain(F, t) * sharpMul(shp(F, t)) * (F.total - F.cutN) * 1.5 / 10) * 10 + stones * 10;
  }
  // 結果を、計算の側に渡す形にする
  function outcome(F, rest) {
    let minutes = used(F), quality = ratio(F);
    const out = { kamaSharp: Math.round(F.sharp.kama), cutterSharp: Math.round(F.sharp.cutter), fuel: F.fuel === Infinity ? undefined : Math.round(F.fuel), fillsUsed: F.fillsUsed, kamaUsed: F.kamaUsed || F.startTool === 'kama', fuelUsed: F.fuelUsed, hits: F.hits, hitsRight: F.hitsRight, found: F.found, item: F.foundItem ? F.o.find : null, unwraps: F.unwraps || 0, critters: F.critters.filter(c => c.on).map(c => c.kind), bed: !!F.bedSeen };
    if (rest) {
      const rm = restMin(F), left = F.total - F.cutN, t = restTool(F);
      minutes += rm; quality = 1;
      if (F.o.gear && t !== 'ride') {
        const k = t === 'kama' ? 'kamaSharp' : 'cutterSharp';
        out[k] = Math.max(0, Math.round(out[k] - left * wearOf(F, t)));
        if (t === 'kama') out.kamaUsed = true;
        if (t === 'cutter') { let need = tileMinPlain(F, 'cutter') * left, fuel = F.fuel, fills = F.fills; while (need > 0 && (fuel > 0 || fills > 0)) { if (fuel <= 0) { fills--; out.fillsUsed++; fuel = F.o.gear.cutter.tank; } const u = Math.min(need, fuel); fuel -= u; need -= u; out.fuelUsed += u; } out.fuel = Math.round(fuel); }
      }
    }
    if (minutes > F.o.maxMin) minutes = F.o.maxMin;
    if (minutes < 10) minutes = 10;
    return Object.assign({ minutes, quality: Math.round(quality * 100) / 100, cancelled: quality < 0.05 && !rest, tool: F.startTool === 'cutter' ? 'cutter' : F.startTool, gear: out });
  }
  // テスト用：決まった道順で全部刈る自動の操作
  function autoPlay(F, maxSec) {
    const dt = 1 / 30; let t = 0;
    const lanes = [];
    const w = Math.max(0.8, F.tool.r * 1.4);
    for (let y = F.rows - 1.6; y > 0.2; y -= w) lanes.push(Math.max(0.35, y));
    lanes.push(0.35);
    let lane = 0, dirx = 1, stuck = 0;
    while (t < maxSec && F.cutN < F.total) {
      t += dt;
      if (lane >= lanes.length) {   // 取り残しの区画へまっすぐ向かう
        for (let i = 0; i < F.stone.length; i++) if (F.stone[i]) removeStone(F, i);
        let best = -1, bd = 1e9;
        for (let i = 0; i < F.cut.length; i++) if (!F.cut[i] && F.type[i] !== T_DITCH) { const d = Math.hypot(i % F.cols + 0.5 - F.px, Math.floor(i / F.cols) + 0.5 - F.py); if (d < bd) { bd = d; best = i; } }
        if (best < 0) break;
        if (F.outOfFuel) { if (!refuel(F)) switchToKama(F); }
        if (F.wrapped) unwrap(F);
        const gx = best % F.cols + 0.5, gy = Math.floor(best / F.cols) + 0.5;
        const ax = Math.abs(gx - F.px) > 0.05 ? Math.sign(gx - F.px) : 0, ay = Math.abs(gy - F.py) > 0.05 ? Math.sign(gy - F.py) : 0;
        step(F, dt, ax, ay);
        continue;
      }
      if (F.outOfFuel) { if (!refuel(F)) switchToKama(F); }
      if (F.wrapped) unwrap(F);
      const ty = lanes[lane];
      let ix = dirx, iy = 0;
      if (Math.abs(F.py - ty) > 0.08) { ix = 0; iy = Math.sign(ty - F.py); }
      const ox = F.px, oy = F.py;
      step(F, dt, ix, iy);
      if (F.blockStone >= 0) removeStone(F, F.blockStone);
      if (iy === 0 && ((dirx > 0 && F.px >= F.cols - 0.35) || (dirx < 0 && F.px <= 0.35))) { dirx = -dirx; lane++; }
      if (Math.hypot(F.px - ox, F.py - oy) < 1e-4 && F.blockStone < 0) { if (++stuck > 20) { lane++; dirx = -dirx; stuck = 0; } } else stuck = 0;
    }
    return t;
  }
  const SIM = { GRID, TOOLS, makeField, step, removeStone, unwrap, ratio, used, restMin, outcome, autoPlay, refuel, switchToKama, sharpMul, canSwap, swapTool };
  root.MOWSIM = SIM;
  if (typeof module !== 'undefined' && module.exports) { module.exports = SIM; return; }

  // ═════════ ここから画面（ブラウザだけ） ═════════
  const $ = id => document.getElementById(id);
  const U = h => PIX.u32(h);
  const COL = {
    ink: U('#24251f'), shadow: U('#172a1e'), white: U('#f3eee0'), haze: U('#bfe0f2'),
    soil: U('#9a7650'), soil2: U('#7a5a3e'), soil3: U('#b8935e'),
    g0: U('#1f3a28'), g1: U('#2f5a34'), g2: U('#3e7a3f'), g3: U('#5a9a44'), g4: U('#7fb64e'), g5: U('#a6d064'), g6: U('#cfe58c'),
    straw0: U('#5c5a30'), straw1: U('#8a8248'), straw2: U('#b4a85c'), straw3: U('#e0cc7a'), straw4: U('#f4e4a0'),
    water: U('#3f6e96'), water2: U('#5d8fbe'), water3: U('#8ab8de'), conc: U('#b4b2aa'), conc2: U('#8e8f8a'), conc3: U('#6b6e73'),
    stone: U('#8e8f8a'), stoneHi: U('#b4b2aa'), stoneLo: U('#6b6e73'), stoneInk: U('#3a3a40'),
    road: U('#6b6e73'), road2: U('#8e8f8a'), wall: U('#8e8f8a'), wall2: U('#6b6e73'),
    steel: U('#b4b2aa'), steel2: U('#6b6e73'), orange: U('#e07b2c'), orange2: U('#c8402e'), tire: U('#2b2a26'), yellow: U('#f0c060'),
  };
  // v3.6：草の色を、その区画の荒れ具合の写真（場所の絵）から拾う。写真がまだ読めていなければ、元の色のまま
  const COL0 = Object.assign({}, COL);
  function lum(r, g, b) { return r * 0.3 + g * 0.59 + b * 0.11; }
  function photoGreens(o) {
    for (const k of ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6']) COL[k] = COL0[k];
    if (o.season === 'winter' || !root.SCENEIMG || typeof document === 'undefined') return false;
    const g = o.grass || 0, lv = g < 30 ? 0 : g < 55 ? 1 : g < 80 ? 2 : 3, im = root.SCENEIMG.get((o.field ? 'h' : 'f') + lv);
    if (!im) return false;
    const w = 112, h = 88, c = document.createElement('canvas'); c.width = w; c.height = h;
    const x2 = c.getContext('2d'); x2.drawImage(im, 0, 0, w, h);
    const d = x2.getImageData(0, Math.round(h * 0.42), w, h - Math.round(h * 0.42)).data, px = [];
    for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2], L = lum(r, gg, b); if (gg >= r - 4 && gg >= b + 6 && L > 18 && L < 230) px.push([L, r, gg, b]); }
    if (px.length < 300) return false;
    px.sort((a, b) => a[0] - b[0]);
    const q = [0.04, 0.16, 0.3, 0.46, 0.62, 0.78, 0.93], out = [];
    for (let k = 0; k < 7; k++) {
      // 前後の数画素の平均。SFCらしく少しだけ鮮やかに
      const i0 = Math.floor(q[k] * (px.length - 1)), a = [0, 0, 0]; let n = 0;
      for (let j = Math.max(0, i0 - 6); j <= Math.min(px.length - 1, i0 + 6); j++) { a[0] += px[j][1]; a[1] += px[j][2]; a[2] += px[j][3]; n++; }
      let [r, gg, b] = a.map(v => v / n); const m = (r + gg + b) / 3; r = m + (r - m) * 1.25; gg = m + (gg - m) * 1.25; b = m + (b - m) * 1.25;
      const lift = 1 + k * 0.03; out.push([r * lift, gg * lift, b * lift].map(v => Math.max(0, Math.min(255, Math.round(v)))));
    }
    for (let k = 1; k < 7; k++) if (lum(...out[k]) < lum(...out[k - 1]) + 12) out[k] = out[k].map(v => Math.min(255, v + 14));   // 段がつぶれないように
    // 写真の色と、元のドット絵の色を半分ずつ（写真の空気感と、SFC らしい鮮やかさの両方）
    const BASEG = ['#1f3a28', '#2f5a34', '#3e7a3f', '#5a9a44', '#7fb64e', '#a6d064', '#cfe58c'];
    out.forEach((rgb, k) => { const b0 = BASEG[k], m = [1, 3, 5].map(j => parseInt(b0.substr(j, 2), 16)); COL['g' + k] = U('#' + rgb.map((v, j) => Math.round(v * 0.5 + m[j] * 0.5).toString(16).padStart(2, '0')).join('')); });
    return true;
  }
  // ───── 主人公のドット絵（16×20）。左半分を書いて左右に写す向きもある ─────
  const SPAL = { k: '#24251f', s: '#ecc39c', S: '#d9a37a', h: '#e0cc7a', H: '#b4a85c', r: '#c8402e', w: '#f3eee0', b: '#2e3e6c', B: '#1c2644', p: '#4a4e58', P: '#3a3a40', o: '#2b2a26', g: '#f0c060' };
  const mirrorHalf = rows => rows.map(r => r + r.split('').reverse().join(''));
  const DOWN = mirrorHalf(['......kk', '....kkhh', '...khhhh', '..khhhhh', '.kHrrrrr', 'kHHHHHHH', '.kkSssss', '..ksskss', '..ksssss', '...kSsss', '..kwwwww', '.kbbwbbb', 'kbbbbbbb', 'ksbbbbbb', 'kSkBbbbb', '.kkppppp', '..kppppp', '..kppk..', '..kppk..', '..kook..']);
  const UP = mirrorHalf(['......kk', '....kkhh', '...khhhh', '..khhhhh', '.kHrrrrr', 'kHHHHHHH', '.kkSSSSS', '..kwwwww', '.kbbbbbb', 'kbbbbbbb', 'kbbbbbbb', 'ksbbbbbb', 'kSkBbbbb', '.kBBBBBB', '.kkppppp', '..kppppp', '..kppk..', '..kppk..', '..kppk..', '..kook..']);
  const SIDE = ['....kkkk........', '..kkhhhhkk......', '.khhhhhhhhk.....', '.khhhhhhhhhk....', '.kHrrrrrrrrHk...', 'kHHHHHHHHHHHHHk.', '.kkkSsssssskk...', '...kSsssksk.....', '...kSssssssk....', '....kSssskk.....', '...kwwwwwk......', '..kbbbwbbbk.....', '..kbbbbbbbk.....', '..kbbbbbbssk....', '..kBbbbbBkk.....', '..kkppppkk......', '...kppppk.......', '...kpkkpk.......', '...kpk.kpk......', '..kook.kook.....'];
  const legs = (rows, a) => rows.slice(0, 17).concat(a);
  const STEP_D = ['..kppk....kppk..', '..kook....kppk..', '...kk.....kook..'];
  const STEP_S = ['...kppppk.......', '...kpppk........', '...kookk........'];
  function sprite(rows) {
    const h = rows.length, w = rows[0].length, px = new Uint32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const ch = rows[y][x]; px[y * w + x] = SPAL[ch] ? U(SPAL[ch]) : 0; }
    return { w, h, px };
  }
  function flip(sp) { const out = new Uint32Array(sp.px.length); for (let y = 0; y < sp.h; y++) for (let x = 0; x < sp.w; x++) out[y * sp.w + x] = sp.px[y * sp.w + sp.w - 1 - x]; return { w: sp.w, h: sp.h, px: out }; }
  let SPR = null;
  function sprites() {
    if (SPR) return SPR;
    const d = [sprite(DOWN), sprite(legs(DOWN, STEP_D))], u = [sprite(UP), sprite(legs(UP, STEP_D))], r = [sprite(SIDE), sprite(legs(SIDE, STEP_S))];
    d.push(flip(d[1])); u.push(flip(u[1])); r.push(r[1]);
    SPR = { 0: u, 1: r, 2: d, 3: r.map(flip) };
    return SPR;
  }

  // ───── 画面の状態 ─────
  const IDLE_STAND = 0.25, IDLE_MOVE = 0.5;
  const SNAP = Math.tan(20 * Math.PI / 180), FLOW_BOOST = 0.18;   // まっすぐ進む補助の角度、勢いでの速さの上乗せ（最大18%）
  const STICK_R = 20;
  let flowIdle = 0, noCutT = 0, sweeps = [], milestone = 0, kiwaHinted = false, shineT = -1, swapPulseT = 0, hitStop = 0;   // v3.12 hitStop：石・きわに当てた瞬間に止める時間（秒）
    // 操作の輪の半径（ドット）。v3.10：16→20   // エンジンをかけているだけで減る燃料（分／秒。立ち止まり・歩き）
  let fuelWarn1 = false, fuelWarn2 = false, fuelFlashed = false, F, opt, cv, ctx, LW, LH, P, buf, img, TEX, TW, TH, raf = 0, last = 0, t = 0, parts = [], stick = null, keys = {}, cam = { x: 0, y: 0 }, ended = false, hudT = 0, tipShown = false;
  const TEXR = 16, MAR = 9;   // 1マス16テクセル、区画の外に9マスぶんの景色

  function grassCols(g) {
    if (F && F.o.season === 'winter') return [COL.straw0, COL.straw1, COL.straw3, COL.straw4];   // 冬の枯れ草
    if (g >= 85) return [COL.straw0, COL.straw1, COL.straw3, COL.straw4];
    if (g >= 60) return [COL.g0, COL.g2, COL.g4, COL.straw3];
    if (g >= 30) return [COL.g1, COL.g3, COL.g5, 0];
    return [COL.g2, COL.g4, COL.g6, 0];
  }
  // ───── 地面の模様（区画の外も含めて、1マス16テクセルで焼いておく） ─────
  function buildTexture() {
    TW = (F.cols + MAR * 2) * TEXR; TH = (F.rows + MAR * 2) * TEXR;
    TEX = new Uint32Array(TW * TH);
    for (let ty = -MAR; ty < F.rows + MAR; ty++) for (let tx = -MAR; tx < F.cols + MAR; tx++) paintTile(tx, ty);
  }
  function put(tx, ty, u, v, c) { TEX[((ty + MAR) * TEXR + v) * TW + (tx + MAR) * TEXR + u] = c; }
  function paintTile(tx, ty) {
    const inField = tx >= 0 && ty >= 0 && tx < F.cols && ty < F.rows;
    const i = inField ? ty * F.cols + tx : -1;
    for (let v = 0; v < TEXR; v++) for (let u = 0; u < TEXR; u++) {
      const n = hash(tx * 16 + (u >> 1), ty * 16 + (v >> 1), 7);
      let c;
      if (inField) {
        const ty_ = F.type[i];
        if (ty_ === T_DITCH) {
          c = v < 3 ? COL.conc : v > 12 ? COL.conc3 : v < 5 || v > 10 ? COL.conc2 : (v === 7 && n < 0.5) ? COL.water2 : COL.water;
        } else if (F.bed && F.bed[i]) {
          c = n < 0.3 ? COL.soil2 : n < 0.8 ? COL.soil : COL.straw2;   // イノシシが寝て草が倒れ、土が見える
        } else if (F.cut[i]) {
          // v3.11：刈った跡は明るく、刈った向きに沿った筋（芝生のような縞）がはっきり出る
          const light = F.dir[i] === 0 || F.dir[i] === 1, band = (F.dir[i] === 1 || F.dir[i] === 3) ? (v >> 2) & 1 : (u >> 2) & 1;
          c = light ? (band ? COL.g6 : COL.g5) : (band ? COL.g5 : COL.g4);
          if (n < 0.015) c = COL.white; else if (n > 0.96) c = COL.g3;
          if (F.kiwa[i] && n > 0.93) c = COL.soil3;
          if (ty_ === T_SLOPE) c = v < 3 ? COL.g5 : v > 12 ? COL.g3 : (n < 0.15 ? COL.straw2 : COL.g4);
        } else if (ty_ === T_MUD) {
          c = n < 0.12 ? COL.water : n < 0.5 ? COL.soil2 : COL.soil3;
        } else if (F.o.season === 'winter') {
          c = n < 0.3 ? COL.straw1 : n < 0.85 ? COL.soil : COL.straw3;
        } else if (ty_ === T_SLOPE) {
          c = v < 3 ? COL.g3 : v > 12 ? COL.g0 : n < 0.2 ? COL.g1 : COL.g2;
        } else {
          c = F.o.grass >= 60 ? (n < 0.25 ? COL.g0 : COL.g1) : (n < 0.25 ? COL.g1 : COL.g2);
          if (F.kiwa[i]) { const m = hash(tx * 16 + u, ty * 16 + v, 31); if (m < 0.07) c = COL.conc2; else if (m < 0.1) c = COL.stoneHi || COL.conc; else if (m < 0.16) c = COL.soil2; }   // きわ：根もとに小石と土
        }
      } else if (tx === -1 || tx === F.cols || ty === -1 || ty === F.rows) {
        // 畦：土の道と、両側の草
        const edgeU = tx === -1 ? u > 12 : tx === F.cols ? u < 3 : false;
        const edgeV = ty === -1 ? v > 12 : ty === F.rows ? v < 3 : false;
        c = (edgeU || edgeV) ? (n < 0.5 ? COL.g2 : COL.g3) : n < 0.2 ? COL.soil2 : n > 0.85 ? COL.soil3 : COL.soil;
      } else if (ty > F.rows) {
        // 下は舗装の農道
        c = ty === F.rows + 1 && v < 2 ? COL.white : n < 0.15 ? COL.road2 : COL.road;
      } else if (F.o.terrace && ty < -1) {
        // 棚田：上の段の石積み
        if (ty === -2) { const row = v >> 2, off = row % 2 ? 4 : 0; c = (v & 3) === 3 || ((u + off) & 7) === 7 ? COL.wall2 : COL.wall; }
        else c = n < 0.3 ? COL.g1 : COL.g2;
      } else {
        // となりの田んぼ（稲の列）
        const rowLine = (v % 5) === 0;
        if (F.o.season === 'spring') c = rowLine && (u % 4) < 2 ? COL.g4 : n < 0.1 ? COL.water2 : COL.water;   // 連休は田植えのころ：水を張って苗が並ぶ
        else c = rowLine ? COL.g4 : n < 0.03 ? COL.water : COL.g3;
      }
      put(tx, ty, u, v, c);
    }
    if (inField) decorate(tx, ty, i);
  }
  // v3.6：見本帳の地面（ぬかるみ・草・硬い草・つる・刈ったあと）を、1マス16テクセルに描き足す
  function decorate(tx, ty, i) {
    const ty_ = F.type[i]; if (ty_ === T_DITCH || (F.bed && F.bed[i])) return;
    const h = (k, s) => hash(tx * 31 + k, ty * 17 + s, 97);
    const pp = (u, v, c) => { u |= 0; v |= 0; if (u >= 0 && v >= 0 && u < TEXR && v < TEXR && c) put(tx, ty, u, v, c); };
    const stroke = (u, v, len, dx, dy, cols) => { for (let j = 0; j < len; j++) pp(u + dx * j, v + dy * j, cols[Math.min(cols.length - 1, Math.floor(j / len * cols.length))]); };
    if (F.cut[i]) {   // 刈ったあと：倒れた草の筋。刈った向きにそろう
      const horiz = F.dir[i] === 1 || F.dir[i] === 3;
      for (let k = 0; k < 11; k++) { const len = 2 + Math.floor(h(k, 3) * 3), sgn = h(k, 4) < 0.5 ? 1 : -1; stroke(h(k, 1) * 16, h(k, 2) * 16, len, horiz ? 1 : sgn / 3, horiz ? sgn / 3 : 1, [COL.g3, COL.g5, COL.g6]); }
      return;
    }
    if (ty_ === T_MUD) {   // ぬかるみ：水たまりが光る
      for (let k = 0; k < 2; k++) { const cu = 2 + Math.floor(h(k, 5) * 11), cv2 = 2 + Math.floor(h(k, 6) * 11); for (let j = -1; j <= 1; j++) for (let q = -2; q <= 2; q++) if (Math.abs(q) + Math.abs(j) < 3) pp(cu + q, cv2 + j, j < 0 ? COL.water2 : COL.water); pp(cu - 1, cv2 - 1, COL.water3); }
      return;
    }
    if (F.o.season === 'winter') return;
    const kd = F.kind[i];
    if (kd === 2) {   // つる：茎がはい回り、ところどころに広い葉
      let u = h(0, 7) * 4, v = 15;
      for (let j = 0; j < 22; j++) { u += Math.cos(j * 0.6 + tx) * 0.9 + 0.45; v -= 0.65; pp(u, v, COL.g0); if (j % 6 === 3) { for (let q = -1; q <= 1; q++) for (let r = -1; r <= 1; r++) pp(u + q + 1, v + r - 1, q + r < 0 ? COL.g3 : COL.g2); pp(u + 1, v - 1, COL.g1); } }
      return;
    }
    // 草の根もと：短い葉の筋（硬い草は太く、穂の色がまじる）
    const n = kd === 1 ? 7 : 12, cols = kd === 1 ? [COL.g0, COL.g2, COL.straw2] : [COL.g0, COL.g1, COL.g2];
    for (let k = 0; k < n; k++) { const u = h(k, 1) * 16, v = 4 + h(k, 2) * 12, len = 2 + Math.floor(h(k, 3) * 3), lean = (h(k, 4) - 0.5) * 0.6; for (let j = 0; j < len; j++) { pp(u + lean * j, v - j, cols[Math.min(2, Math.floor(j / len * 3))]); if (kd === 1 && j < len / 2) pp(u + lean * j + 1, v - j, COL.g0); } }
  }

  // ───── 画面の大きさ ─────
  let K, D, HOR, YP, Q0, T, ZOOM = 1;
  function layout() {
    const w = cv.clientWidth || window.innerWidth, h = cv.clientHeight || window.innerHeight;
    P = PIX.size(w);
    LW = Math.ceil(w / P); LH = Math.ceil(h / P);
    cv.width = LW; cv.height = LH; cv.style.width = LW * P + 'px'; cv.style.height = LH * P + 'px';
    img = ctx.createImageData(LW, LH); buf = new Uint32Array(img.data.buffer);
    T = Math.round(LW / 11 * ZOOM);    // 主人公のいる行で、1マスが何ドットか（刈り終わりは引いて全景）
    YP = Math.round(LH * 0.64);
    HOR = -1.5 * LH;
    Q0 = YP - HOR;
    K = T / Q0;
    D = Q0 * Q0 / (0.72 * T);
  }
  // 地面の位置 → 画面のドット
  function toScreen(wx, wy) {
    const den = D / Q0 - (wy - cam.y);
    if (den <= 0) return null;
    const q = D / den, s = q * K;
    return { x: LW / 2 + (wx - cam.x) * s, y: HOR + q, s };
  }

  // ───── 1コマ描く ─────
  function setPx(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < LW && y < LH && c) buf[y * LW + x] = c; }
  function blade(bx, by, L, lean, cols, wide) {
    for (let i = 0; i < L; i++) {
      const k = i / L, x = bx + Math.round(lean * k * k);
      const c = k < 0.35 ? cols[0] : k < 0.75 ? cols[1] : cols[2];
      setPx(x, by - i, c);
      if (wide && k < 0.5) setPx(x + 1, by - i, cols[0]);
    }
  }
  function ellipse(cx, cy, rx, ry, c, c2, c3, ink) {
    for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) {
      const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      if (d > 1) continue;
      let col = c;
      if (ink && d > 0.72) col = ink; else if (c2 && x + y < -rx * 0.4) col = c2; else if (c3 && x + y > rx * 0.5) col = c3;
      setPx(cx + x, cy + y, col);
    }
  }
  function shadowAt(cx, cy, rx, ry) {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) setPx(cx + x, cy + y, COL.shadow);
  }
  function blit(sp, x0, y0, maxRows) {
    const hh = Math.min(sp.h, maxRows || sp.h);
    for (let y = 0; y < hh; y++) for (let x = 0; x < sp.w; x++) { const c = sp.px[y * sp.w + x]; if (c) setPx(x0 + x, y0 + y, c); }
  }
  function drawFloor() {
    const water = Math.floor(t * 3) % 4;
    for (let y = 0; y < LH; y++) {
      const q = y - HOR, s = q * K;
      const wy = cam.y - (D / q - D / Q0);
      const tv = Math.floor((wy + MAR) * TEXR);
      let row = -1;
      if (tv >= 0 && tv < TH) row = tv * TW;
      const inv = 1 / s;
      let wx = cam.x + (0 - LW / 2) * inv;
      const o = y * LW;
      for (let x = 0; x < LW; x++, wx += inv) {
        const tu = Math.floor((wx + MAR) * TEXR);
        let c = (row < 0 || tu < 0 || tu >= TW) ? COL.g2 : TEX[row + tu];
        if (c === COL.water && ((x + y + water) & 7) === 0) c = COL.water2;
        buf[o + x] = c;
      }
    }
    // 遠くはかすむ
    const hz = Math.round(LH * 0.07);
    for (let y = 0; y < hz; y++) for (let x = 0; x < LW; x++) if (hash(x & 3, y & 3, 1) < (1 - y / hz) * 0.85) buf[y * LW + x] = COL.haze;
  }
  function tileBlades(tx, ty, pass) {
    const p0 = toScreen(tx, ty), p1 = toScreen(tx + 1, ty + 1);
    if (!p0 || !p1) return;
    if (p1.y < -4 || p0.y > LH + 24) return;
    const inField = tx >= 0 && ty >= 0 && tx < F.cols && ty < F.rows;
    let n, hgt, cols, prog = 0, hidCue = false, glow = false, kd = 0;
    if (inField) {
      const i = ty * F.cols + tx;
      if (F.type[i] === T_DITCH) return;
      if (F.stone[i] && !F.hid[i]) { if ((ty + 0.62 >= F.py) === (pass === 1)) drawStone(tx, ty); return; }
      if (F.crop && F.crop[i]) { if ((ty + 0.6 >= F.py) === (pass === 1)) drawCrop(tx, ty, F.crop[i] === 2); return; }
      if (F.cut[i]) {   // 刈り株
        if (pass !== 0) return;
        if (F.bed && F.bed[i]) return;   // 寝床の跡は土の色だけ
        for (let k = 0; k < 3; k++) { const p = toScreen(tx + 0.2 + hash(tx, ty, k) * 0.6, ty + 0.2 + hash(ty, tx, k + 3) * 0.6); if (p) { setPx(p.x, p.y, COL.g3); setPx(p.x, p.y - 1, COL.g6); } }
        return;
      }
      n = 6; hgt = 0.22 + F.o.grass / 100 * 0.78; cols = grassCols(F.o.grass); prog = F.prog[i];
      kd = F.kind[i];
      if (F.kind[i] === 1) { n = 4; hgt *= 1.45; cols = [COL.g1, COL.g3, COL.g4, COL.straw3]; }          // 硬い草：背が高く、茎が太い
      else if (F.kind[i] === 2) { n = 9; hgt *= 0.62; cols = [COL.g0, COL.g1, COL.g2, COL.g3]; }         // つる：低く、葉が重なる
      if (F.hid[i]) { hidCue = (Math.floor(t * 1.6 + tx * 0.3) % 3) === 0; hgt *= 1.12; }   // 草が不自然に盛り上がり、ときどき石の色がのぞく
      glow = !F.stone[i] && F.cutN / F.total >= 0.9 && (Math.floor(t * 3) % 2) === 0;   // 残りわずか：刈り残しがほのかに光る
      if (F.type[i] === T_SLOPE) hgt *= 0.75;
    } else {
      const levee = ((tx === -1 || tx === F.cols) && ty >= -1 && ty <= F.rows) || ((ty === -1 || ty === F.rows) && tx >= -1 && tx <= F.cols);
      if (levee) { if (hash(tx, ty, 2) >= 0.5) return; n = 2; hgt = 0.3; cols = [COL.g1, COL.g3, COL.g5]; }
      else if (ty > F.rows) return;                                   // 農道
      else if (F.o.terrace && ty < -1 && tx >= -1 && tx <= F.cols) { if (ty === -2) return; n = 3; hgt = 0.5; cols = [COL.g0, COL.g2, COL.g4]; }
      else if (F.o.season === 'spring') { if (hash(tx, ty, 4) < 0.4) return; n = 2; hgt = 0.14; cols = [COL.g3, COL.g4, COL.g5]; }   // 植えたばかりの苗
      else { n = 3; hgt = 0.42; cols = [COL.g1, COL.g3, COL.g5]; }    // となりの田んぼの稲
    }
    for (let k = 0; k < n; k++) {
      const u = 0.12 + hash(tx, ty, k) * 0.76, v = (k + 0.5) / n * 0.9 + 0.05;
      const by = ty + v;
      if ((by >= F.py) !== (pass === 1)) continue;
      const p = toScreen(tx + u, by);
      if (!p) continue;
      const L = Math.max(2, Math.round(hgt * p.s * 0.9 * (1 - prog * 0.6) * (0.75 + hash(k, tx, ty) * 0.5)));
      const lean = Math.sin(t * 2.2 + tx * 0.7 + ty * 0.4 + k) * L * 0.22 + (hash(ty, k, tx) - 0.5) * L * 0.3;
      blade(Math.round(p.x), Math.round(p.y), L, lean, cols, p.s >= 15);
      if (cols[3] && k % 3 === 0) setPx(p.x + Math.round(lean), p.y - L, cols[3]);
      if (kd === 1 && k % 2 === 0 && prog < 0.5) { const hx = p.x + Math.round(lean), hy = p.y - L; setPx(hx, hy - 1, COL.yellow); setPx(hx + 1, hy - 1, COL.yellow); setPx(hx, hy - 2, COL.straw3); setPx(hx - 1, hy, COL.yellow); }   // 硬い草の穂（黄色）
      if (kd === 2 && prog < 0.5) { const hx = p.x + Math.round(lean * 0.5), hy = p.y - L; for (let u = -1; u <= 1; u++) { setPx(hx + u, hy, COL.g3); setPx(hx + u, hy + 1, COL.g2); } setPx(hx, hy - 1, COL.g4); }   // つるの広い葉
      if (hidCue && k === 2) { setPx(p.x - 1, p.y - 1, COL.stoneHi); setPx(p.x, p.y - 1, COL.stoneHi); setPx(p.x, p.y, COL.stone); }
      if (glow && k % 2 === 0) { setPx(p.x + Math.round(lean), p.y - L, COL.yellow); setPx(p.x + Math.round(lean), p.y - L - 1, COL.white); }
    }
  }
  const CROP_FRUIT = [U('#5a4a7a'), U('#c8402e'), U('#3e7a3f')];   // なす・トマト・きゅうり
  function drawCrop(tx, ty, hurt) {   // 畝の野菜（盛り土と株）
    const p = toScreen(tx + 0.5, ty + 0.6); if (!p) return;
    const w = Math.max(3, Math.round(p.s * 0.55)), x0 = Math.round(p.x - w), y0 = Math.round(p.y);
    for (let x = 0; x < w * 2; x++) { setPx(x0 + x, y0 + 1, COL.soil2); setPx(x0 + x, y0, COL.soil3); setPx(x0 + x, y0 - 1, COL.soil); }
    const L = Math.max(4, Math.round(p.s * (hurt ? 0.35 : 0.85)));
    for (let k = -2; k <= 2; k++) blade(Math.round(p.x + k * w * 0.28), y0 - 1, Math.round(L * (1 - Math.abs(k) * 0.18)), k * L * 0.28, hurt ? [COL.g3, COL.g4, COL.yellow] : [COL.g1, COL.g2, COL.g3], p.s >= 15);
    if (!hurt) { const sx = Math.round(p.x + w * 0.5), H2 = Math.round(L * 1.25); for (let k = 0; k < H2; k++) setPx(sx, y0 - 1 - k, k % 4 === 0 ? COL.soil3 : COL.soil2); for (let k = -2; k <= 2; k++) setPx(sx + k, y0 - H2, COL.soil2); }   // 支柱
    if (!hurt) for (let k = 0; k < 4; k++) { const lx = Math.round(p.x + (hash(tx, ty, k + 5) - 0.5) * w * 1.4), ly = y0 - 2 - Math.round(hash(ty, tx, k + 9) * L * 0.8); setPx(lx, ly, COL.g5); setPx(lx + 1, ly, COL.g4); setPx(lx, ly + 1, COL.g4); }   // 広い葉
    if (!hurt && p.s >= 8) { const f = CROP_FRUIT[(tx * 7 + ty) % 3], fx = Math.round(p.x + (hash(tx, ty, 3) - 0.5) * w), fy = y0 - Math.round(L * 0.45); setPx(fx, fy, f); setPx(fx, fy + 1, f); if (p.s >= 14) { setPx(fx + 1, fy, f); setPx(fx + 1, fy + 1, f); } }
  }
  function drawStone(tx, ty) {
    const p = toScreen(tx + 0.5, ty + 0.62);
    if (!p) return;
    if (F.o.season === 'winter') {   // 冬は落ち枝
      const L = Math.max(4, Math.round(p.s * 0.8)), x0 = Math.round(p.x - L / 2), y0 = Math.round(p.y);
      shadowAt(Math.round(p.x + 1), y0 + 2, Math.round(L / 2), 1);
      for (let k = 0; k < L; k++) { setPx(x0 + k, y0 - Math.round(k * 0.25), COL.stoneInk); setPx(x0 + k, y0 - 1 - Math.round(k * 0.25), COL.soil3); }
      for (let k = 0; k < L / 3; k++) setPx(x0 + Math.round(L * 0.45) + k, y0 - Math.round(L * 0.11) - k, COL.stoneInk);
      return;
    }
    const rx = Math.max(2, p.s * 0.34), ry = Math.max(2, p.s * 0.22);
    shadowAt(Math.round(p.x + 1), Math.round(p.y + ry * 0.6), Math.round(rx), Math.max(1, Math.round(ry * 0.5)));
    ellipse(Math.round(p.x), Math.round(p.y - ry * 0.4), rx, ry, COL.stone, COL.stoneHi, COL.stoneLo, COL.stoneInk);
  }
  // ───── 生き物のドット絵（見本帳から。カエル・キジ・ヘビ・イノシシ）─────
  const CRITR = {
    frog: { w: 16, h: 12, m: { a: '#0a1a0c', b: '#1e4a1e', c: '#2e6e2a', d: '#4a9a3a', e: '#82c454', f: '#c4e88a', k: '#000000', w: '#ffffff', y: '#e8d060' }, r: [
      '....aa....aa....', '...aeeaaaaeea...', '..aewkeeeewkea..', '..aedeeeeeedda..', '.aeeefffffeedda.', '.adeeeffffeedcda', 'aadddeeeeeedccba', 'acdddddddddccbba', 'abcccdddddccbba.', '.aabbccccccbbaa..'.slice(0, 16), 'ab.a..aaaa..a.ba', 'a..aa......aa..a'] },
    kiji: { w: 34, h: 20, m: { a: '#0c0a10', r: '#d02a20', R: '#f05030', g: '#1a5a3a', G: '#2e8a5a', q: '#5ab88a', n: '#1a2a5a', N: '#2c4a8a', b: '#4a2a18', B: '#7a4a26', c: '#a8703a', C: '#d0a060', y: '#e8d060', w: '#ffffff', k: '#000000' }, r: [
      '....aaa...........................', '...aRRra..........................', '..arRwkra.........................', '.yaRRrrra.........................', 'yyagGGqga.........................', '..aggGGga.........................', '..anNNNna..........aaaaa..........', '...anNNNaaaaaaaaaaaCCCcBaaaaaa....', '...abBCCCCCCCcccccCCCcBBBbbbbbBaaa', '..abBCCCcccCCCcCCCccBBBbbbbbbbbbba', '..abBcCCCCcCCcCCCCcBBBbBBbbbbbbba.', '..abbBccCCCCCCcCCcBBBbbbbaaaaaaa..', '...abbBBcccccccccBBbbbaa..........', '....abbbBBBBBBBBbbbaa.............', '.....aabbbbbbbbbbaa...............', '.......aaaaaaaaaa.................', '........ab....ab..................', '........ab....ab..................', '.......abb...abb..................', '.......a.a...a.a..................'] },
  };
  const bandC = (r, v) => r[Math.max(0, Math.min(r.length - 1, Math.round(v * (r.length - 1))))];
  function SBuf(w, h) { const b = { w, h, px: new Uint32Array(w * h) }; b.set = (x, y, c) => { x |= 0; y |= 0; if (c && x >= 0 && y >= 0 && x < w && y < h) b.px[y * w + x] = c; }; b.get = (x, y) => { x |= 0; y |= 0; return x >= 0 && y >= 0 && x < w && y < h ? b.px[y * w + x] : 0; }; return b; }
  function outlineB(B, c) { const add = []; for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) if (!B.get(x, y) && (B.get(x - 1, y) || B.get(x + 1, y) || B.get(x, y - 1) || B.get(x, y + 1))) add.push([x, y]); for (const [x, y] of add) B.set(x, y, c); }
  function boarB() {   // 左向き。胴は楕円、背の毛は逆立ち、鼻先は明るい
    const BO = ['#120c08', '#24180e', '#3a2816', '#54401e', '#6e5628', '#8c7038', '#ac8e52'].map(U), B = SBuf(44, 26);
    for (let y = 0; y < 26; y++) for (let x = 0; x < 44; x++) {
      const e = ((x - 26) / 15) ** 2 + ((y - 12) / 8.5) ** 2, headE = ((x - 9) / 8.5) ** 2 + ((y - 13 + (x - 9) * 0.12) / 6) ** 2, snout = x >= 1 && x <= 5 && y >= 14 && y <= 18;
      if (e > 1 && headE > 1 && !snout) continue;
      let v = 0.55 - (x - 20) / 60 - (y - 6) / 22;
      if (y < 12 && e < 1 && hash(x, y >> 1, 3) < 0.35) v += 0.18;
      if (e > 0.78 && e <= 1 && y > 12) v -= 0.25;
      if (snout) v = x === 1 ? 0.15 : 0.45;
      B.set(x, y, bandC(BO, v));
    }
    for (let x = 14; x < 38; x++) { const top = 12 - 8.5 * Math.sqrt(Math.max(0, 1 - ((x - 26) / 15) ** 2)); for (let j = 1; j <= 2 + (x % 3 === 0 ? 1 : 0); j++) B.set(x, top - j, bandC(BO, 0.25 + (x % 2) * 0.1)); }
    for (const lx of [14, 19, 31, 36]) for (let y = 18; y < 25; y++) { B.set(lx, y, bandC(BO, lx < 25 ? 0.35 : 0.2)); B.set(lx + 1, y, bandC(BO, 0.12)); if (y === 24) B.set(lx - 1, y, BO[0]); }
    B.set(2, 15, BO[0]); B.set(2, 17, BO[0]); B.set(5, 19, U('#f0e8d0')); B.set(6, 18, U('#e8dcc0')); B.set(6, 19, U('#c8b898'));
    B.set(9, 11, COL.ink); B.set(10, 11, COL.ink); B.set(9, 10, U('#f0e8d0'));
    for (let y = 5; y < 9; y++) B.set(12 + (y - 5) * 0.3, y, bandC(BO, y === 5 ? 0.2 : 0.4));
    B.set(42, 10, BO[1]); B.set(43, 11, BO[1]); B.set(43, 12, BO[0]);
    outlineB(B, BO[0]); return B;
  }
  function snakeB() {   // 体をうねらせ、背に鎖の模様、腹は明るい（頭は右）
    const SN = ['#0e120a', '#1e2614', '#323e1e', '#4a5a2a', '#66783a', '#88984e', '#b0bc72'].map(U), B = SBuf(48, 18);
    for (let i = 0; i < 46; i += 0.25) { const x = 46 - i, cy = 9 + Math.sin(i / 7.5) * 4.5, r = i < 1.5 ? 1.6 : i < 6 ? 3.2 - Math.abs(i - 3.5) * 0.3 : i < 8 ? 2.2 : i > 38 ? 1.2 + (46 - i) / 8 * 1.3 : 2.6;
      for (let j = -r; j <= r; j++) { const y = Math.round(cy + j), sp = (Math.floor(i / 3) % 2 === 0) && Math.abs(j) < 1.2 && i > 5; let v = 0.62 - j / r * 0.3 - (j > r * 0.5 ? 0.15 : 0); if (sp) v = 0.22; if (j < -r + 1) v += 0.15; B.set(x, y, bandC(SN, v)); } }
    const ey = 8 + Math.round(Math.sin(2 / 7.5) * 4.5) - 1; B.set(44, ey, U('#e8d060')); B.set(45, ey, COL.ink); B.set(47, 9, U('#c83020')); B.set(47, 10, U('#c83020'));
    outlineB(B, SN[0]); return B;
  }
  function rowsB(def) { const B = SBuf(def.w, def.h), m = {}; for (const k in def.m) m[k] = U(def.m[k]); def.r.forEach((r, y) => { r = (r + '.'.repeat(def.w)).slice(0, def.w); for (let x = 0; x < def.w; x++) if (m[r[x]]) B.set(x, y, m[r[x]]); }); return B; }
  // 半分の大きさ（2×2 で多い色。透明が多ければ透明）
  function halfB(S) { const w = S.w >> 1, h = S.h >> 1, B = SBuf(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = [S.get(x * 2, y * 2), S.get(x * 2 + 1, y * 2), S.get(x * 2, y * 2 + 1), S.get(x * 2 + 1, y * 2 + 1)], z = c.filter(v => v); if (z.length < 2) continue; const cnt = {}; let best = z[0]; for (const v of z) { cnt[v] = (cnt[v] || 0) + 1; if (cnt[v] > cnt[best]) best = v; } B.set(x, y, best); } return B; }
  let CSPR = null;
  function critSpr() {
    if (CSPR) return CSPR;
    const mk = (S, tile) => ({ full: S, half: halfB(S), tile });   // tile：主人公の行で、1マスに対する幅
    CSPR = { frog: mk(rowsB(CRITR.frog), 0.5), kiji: mk(rowsB(CRITR.kiji), 1.05), snake: mk(snakeB(), 1.3), boar: mk(boarB(), 1.6) };
    return CSPR;
  }
  // 大きさ sc（元の画素に対する倍率）で、足もと (cx, by) に描く。flip で左右反転
  function blitScaled(S, cx, by, sc, flipX) {
    const w = Math.max(1, Math.round(S.w * sc)), h = Math.max(1, Math.round(S.h * sc)), x0 = Math.round(cx - w / 2), y0 = Math.round(by - h);
    for (let y = 0; y < h; y++) { const sy = Math.min(S.h - 1, Math.floor(y / sc)); for (let x = 0; x < w; x++) { let sx = Math.min(S.w - 1, Math.floor(x / sc)); if (flipX) sx = S.w - 1 - sx; const c = S.px[sy * S.w + sx]; if (c) setPx(x0 + x, y0 + y, c); } }
  }
  function drawCritter(kind, p, lift, flipX) {
    const C = critSpr()[kind], want = C.tile * p.s, S = want / C.full.w < 0.7 ? C.half : C.full;
    shadowAt(Math.round(p.x), Math.round(p.y), Math.max(2, Math.round(want * 0.24)), Math.max(1, Math.round(want * 0.07)));
    blitScaled(S, p.x, p.y - lift, want / S.w, flipX);
  }
  // 生き物：近づくと逃げる（カエルは跳ね、キジは飛び立ち、ヘビは草へ）
  function drawCritters(dt) {
    for (const c of F.critters) {
      if (c.on) c.age += dt; if (c.age > 1.4) continue;
      const a = c.age, dir = c.x < F.px ? -1 : 1;
      const wx = c.x + dir * a * (c.kind === 'kiji' ? 1.2 : c.kind === 'frog' ? 1.6 : 1.0), wy = c.y - (c.kind === 'frog' ? Math.abs(Math.sin(a * 9)) * 0.35 : 0);
      const p = toScreen(wx, wy); if (!p) continue;
      const lift = c.kind === 'kiji' ? Math.round(a * a * p.s * 2.2) : 0;
      if (!c.on) { if (c.kind === 'frog' && Math.floor(t * 2 + c.x) % 3 === 0) setPx(p.x, p.y - 2, COL.g4); continue; }   // 気づく前は草の中にちらりと
      drawCritter(c.kind, p, lift, c.kind === 'snake' ? dir < 0 : dir > 0);
      if (c.kind === 'kiji' && Math.floor(t * 12) % 2) { const w = Math.round(p.s * 0.5); for (let x = -w; x <= w; x++) setPx(p.x + x, p.y - lift - Math.round(p.s * 0.55) - (Math.abs(x) > w / 2 ? 1 : 0), COL.ink); }   // はばたき
    }
  }
  // イノシシ：寝床の跡を見つけると、遠くの藪のきわを走って逃げていく（見た目だけ）
  function drawBoar(dt) {
    if (!F.bed || !F.bedSeen) return;
    F.boarT = (F.boarT || 0) + dt; const a = F.boarT; if (a > 2.4) return;
    const p = toScreen(-1 + a * (F.cols + 3) / 2.2, -1.6); if (!p) return;
    drawCritter('boar', p, Math.round(Math.abs(Math.sin(a * 14)) * p.s * 0.08), true);
  }
  function drawPlayer() {
    const p = toScreen(F.px, F.py);
    if (!p) return;
    const x = Math.round(p.x), y = Math.round(p.y);
    const sp = sprites()[F.face][F.moving ? [0, 1, 0, 2][((Math.floor(t * 8) % 4) + 4) % 4] : 0];
    const tool = TOOLNAME[F.cur];
    if (tool === 'ride') {
      shadowAt(x, y + 1, 11, 3);
      // 草刈機：オレンジの車体と黒い車輪
      const flipX = F.face === 3;
      for (let yy = -8; yy <= 0; yy++) for (let xx = -10; xx <= 10; xx++) {
        let c = yy < -6 ? COL.orange : yy > -2 ? COL.orange2 : COL.orange;
        if (Math.abs(xx) === 10 || yy === -8 || yy === 0) c = COL.ink;
        setPx(x + xx, y + yy - 1, c);
      }
      for (const wx of [-8, 7]) for (let yy = -2; yy <= 1; yy++) for (let xx = 0; xx < 3; xx++) setPx(x + (flipX ? -wx - 2 : wx) + xx, y + yy, COL.tire);
      setPx(x - 3, y - 6, COL.yellow); setPx(x - 2, y - 6, COL.yellow);
      blit(sp, x - 8, y - 9 - 13, 15);
      // 刃のまわりの草くず
      if (F.moving && Math.floor(t * 20) % 2) setPx(x + (F.face === 1 ? 11 : F.face === 3 ? -11 : 0), y - 2, COL.g6);
      return;
    }
    shadowAt(x, y, 5, 2);
    blit(sp, x - 8, y - sp.h + 1);
    const hx = [0, 6, 0, -6][F.face], hy = [-14, -6, -6, -6][F.face];
    if (tool === 'kariharai') {
      // 刈払機：手もとから前へ伸びる竿と、回る刃
      const dx = [0, 1, 0, -1][F.face], dy = [-1, 0, 1, 0][F.face];
      const ex = x + dx * 12 + (dy ? 4 : 0), ey = y + dy * 5 - 1;
      const sx = x + (dx ? dx * 4 : 5), sy = y - 8;
      const n = Math.max(Math.abs(ex - sx), Math.abs(ey - sy));
      for (let i = 0; i <= n; i++) setPx(sx + (ex - sx) * i / n, sy + (ey - sy) * i / n, COL.steel2);
      const spin = Math.floor(t * 30) % 2;
      for (let a = 0; a < 8; a++) { const ang = a / 8 * Math.PI * 2; setPx(ex + Math.cos(ang) * 4, ey + Math.sin(ang) * 1.6, (a + spin) % 2 ? COL.steel : COL.steel2); }
      setPx(ex, ey, COL.ink);
      // 先輩に教わったコツ：刃の左側で刈る（当たる場所に印）
      if (opt.leftTip && Math.floor(t * 4) % 2 === 0) { const lx = [-1, 0, 1, 0][F.face], ly = [0, -1, 0, 1][F.face]; for (let a = -2; a <= 2; a++) setPx(ex + lx * 5 + (lx ? 0 : a), ey + ly * 2 + (ly ? 0 : a * 0.5), COL.yellow); }
      if (F.face === 0) blit(sp, x - 8, y - sp.h + 1);   // 背中向きは体を前に
    } else {
      // 鎌：手もとで振る
      const swing = F.moving ? Math.sin(t * 14) : 0;
      const kx = x + hx + Math.round(swing * 2), ky = y + hy + 2;
      setPx(kx, ky, COL.soil2); setPx(kx, ky + 1, COL.soil2);
      for (let i = 0; i < 4; i++) setPx(kx + (F.face === 3 ? -i : i), ky - 1 + (i > 2 ? 1 : 0), COL.steel);
    }
  }
  // 農道に止めた軽トラ（ドット絵）
  const TRUCK = ['....kkkkkkkk........', '...kwwwwwwwk........', '..kwbbbbbbwk........', '..kwbbbbbbwkkkkkkkkk', '.kwwwwwwwwwkwwwwwwwk', '.kwwwwwwwwwkwwwwwwwk', '.kwwwwwwwwwkwwwwwwwk', '.kssswwwwwwkssssssssk', '.kkookkkkkkkkkookkkk.', '...oo.........oo....'];
  let truckSp = null;
  function drawTruck() {
    if (!truckSp) { const pal = { k: '#24251f', w: '#f3eee0', b: '#8ab8de', s: '#b4b2aa', o: '#2b2a26' }; truckSp = { w: 20, h: TRUCK.length, px: new Uint32Array(20 * TRUCK.length) }; TRUCK.forEach((r, y) => { for (let x = 0; x < 20; x++) { const ch = r[x]; truckSp.px[y * 20 + x] = pal[ch] ? U(pal[ch]) : 0; } }); }
    const p = toScreen(0.6, F.rows + 1.8);
    if (!p || p.y > LH + 12) return;
    shadowAt(Math.round(p.x) + 9, Math.round(p.y) + 1, 11, 2);
    blit(truckSp, Math.round(p.x), Math.round(p.y) - truckSp.h + 1);
  }
  function drawParticles(dt) {
    parts = parts.filter(p => (p.life -= dt) > 0);
    for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 140 * dt; setPx(p.x, p.y, p.c); if (p.big) setPx(p.x + 1, p.y, p.c); }
  }
  // 刃の届く範囲（足もとの薄い輪）。刈払機は左前を明るく、右側は橙（右で当てると跳ねる）
  function drawReach() {
    if (shineT >= 0 || F.cur === 'ride' || (F.cur === 'cutter' && F.outOfFuel)) return;
    const r = F.tool.r, rv = RIGHT[F.face], lean = F.cur === 'cutter' ? -0.22 : 0;
    const cx = F.px + [0, 1, 0, -1][F.face] * r * 0.25 + rv[0] * r * lean, cy = F.py + [-1, 0, 1, 0][F.face] * r * 0.25 + rv[1] * r * lean;
    for (let a = 0; a < 40; a++) {
      if (a % 2) continue;
      const ang = a / 40 * Math.PI * 2, wx = cx + Math.cos(ang) * r, wy = cy + Math.sin(ang) * r, p = toScreen(wx, wy); if (!p) continue;
      const right = (wx - F.px) * rv[0] + (wy - F.py) * rv[1] > 0.15;
      setPx(p.x, p.y, F.cur === 'cutter' && right ? COL.orange : COL.white);
    }
  }
  // 勢い：主人公の頭の上の小さな火の粉（5つまで）
  function drawFlowPips() {
    if (F.flow < 0.15) return;
    const p = toScreen(F.px, F.py); if (!p) return;
    const n = Math.min(5, Math.ceil(F.flow * 5)), y = Math.round(p.y - p.s * 1.55), x0 = Math.round(p.x - n * 2);
    for (let k = 0; k < n; k++) { const fl = (Math.floor(t * 10) + k) % 3 === 0; setPx(x0 + k * 4, y, fl ? COL.white : COL.yellow); setPx(x0 + k * 4 + 1, y, COL.yellow); setPx(x0 + k * 4, y - 1, COL.orange); }
  }
  // 1列すっきりの光の帯
  function drawSweeps(dt) {
    for (const w of sweeps) {
      w.k += dt / 0.5; const pos = w.k * (F.cols + 2) - 1;
      for (let x = Math.floor(pos - 1); x <= Math.ceil(pos); x++) {
        if (x < 0 || x >= F.cols) continue;
        for (let k = 0; k < 5; k++) { const p = toScreen(x + hash(x, w.y, k) , w.y + 0.2 + k * 0.15); if (p) { setPx(p.x, p.y, COL.white); setPx(p.x + 1, p.y, COL.yellow); setPx(p.x, p.y - 1, COL.white); } }
      }
    }
    sweeps = sweeps.filter(w => w.k < 1);
  }
  // 刈り上がったときの締めくくり：刈った筋が斜めに光っていく
  function drawShine() {
    if (shineT < 0) return;
    const wave = shineT * (F.cols + F.rows + 2) - 1;
    for (let y = 0; y < F.rows - 1; y++) for (let x = 0; x < F.cols; x++) {
      const d = x + y - wave; if (d < -1 || d > 0) continue;
      const i = y * F.cols + x; if (!F.cut[i]) continue;
      for (let k = 0; k < 3; k++) { const p = toScreen(x + 0.2 + hash(x, y, k + 9) * 0.6, y + 0.2 + hash(y, x, k + 4) * 0.6); if (p) { setPx(p.x, p.y, COL.white); setPx(p.x, p.y - 1, COL.yellow); } }
    }
  }
  // 残りへの矢印：85%を超えたか、3秒刈れていないとき、近くの刈り残しを指す
  function drawArrow() {
    if (shineT >= 0 || !(ratio(F) >= 0.85 || noCutT > 3)) return;
    let best = null, bd = 1e9;
    for (let y = 0; y < F.rows; y++) for (let x = 0; x < F.cols; x++) { const i = y * F.cols + x; if (F.cut[i] || F.type[i] === T_DITCH || F.stone[i] || (F.crop && F.crop[i])) continue; const d = Math.hypot(x + 0.5 - F.px, y + 0.5 - F.py); if (d < bd) { bd = d; best = [x + 0.5, y + 0.5]; } }
    if (!best || bd < 1.3) return;
    const dx = (best[0] - F.px) / bd, dy = (best[1] - F.py) / bd, bob = Math.sin(t * 6) * 0.08;
    const tip = toScreen(F.px + dx * (1.25 + bob), F.py + dy * (1.25 + bob)), base = toScreen(F.px + dx * (0.75 + bob), F.py + dy * (0.75 + bob));
    if (!tip || !base) return;
    const vx = tip.x - base.x, vy = tip.y - base.y, L = Math.hypot(vx, vy) || 1, ux = vx / L, uy = vy / L;
    for (let k = 0; k <= L; k++) { setPx(base.x + ux * k, base.y + uy * k, COL.yellow); setPx(base.x + ux * k + 1, base.y + uy * k, COL.ink); }
    for (let k = 1; k <= 4; k++) { setPx(tip.x - ux * k - uy * k, tip.y - uy * k + ux * k, COL.yellow); setPx(tip.x - ux * k + uy * k, tip.y - uy * k - ux * k, COL.yellow); }
  }
  function drawStick() {
    if (!stick) return;
    const ox = stick.ox / P, oy = stick.oy / P, R = STICK_R;
    for (let a = 0; a < 64; a++) { const ang = a / 64 * Math.PI * 2; setPx(ox + Math.cos(ang) * (R + 1), oy + Math.sin(ang) * (R + 1), COL.ink); if (a % 2 === 0) setPx(ox + Math.cos(ang) * R, oy + Math.sin(ang) * R, COL.white); }   // 輪（黒いふちで、明るい地面でも見える）
    const kx = ox + (stick.kx || 0) * R, ky = oy + (stick.ky || 0) * R;
    ellipse(Math.round(kx), Math.round(ky), 6, 6, COL.white, null, null, COL.ink);
  }
  function render(dt) {
    drawFloor();
    // 奥の列から手前へ。主人公の足もとより奥 → 主人公 → 手前
    const r0 = Math.floor(cam.y - 14), r1 = Math.ceil(cam.y + 8);
    const c0 = Math.floor(cam.x - LW / 2 / (T * 0.55)) - 1, c1 = Math.ceil(cam.x + LW / 2 / (T * 0.55)) + 1;
    const pr = Math.floor(F.py);
    for (let ty = r0; ty <= Math.min(r1, pr + 1); ty++) for (let tx = c0; tx <= c1; tx++) tileBlades(tx, ty, 0);
    drawCritters(dt);
    drawBoar(dt);
    drawReach();
    drawPlayer();
    drawFlowPips();
    for (let ty = pr; ty <= r1; ty++) for (let tx = c0; tx <= c1; tx++) tileBlades(tx, ty, 1);
    drawTruck();
    drawParticles(dt);
    drawSweeps(dt);
    drawShine();
    drawArrow();
    drawStick();
    ctx.putImageData(img, 0, 0);
  }

  // ───── 進行 ─────
  function frame(now) {
    if (!F || ended) { raf = 0; return; }
    // v3.13：開いた直後のコマは now が last より前になることがあり、負の dt で歩く絵の番号が範囲外になって場面が止まっていた
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000 || 0.016)); last = Math.max(last, now); t += dt;
    // v3.12：ヒットストップ。当たった瞬間の絵を2〜3コマ止めて、手ごたえを伝える（遊びの中の時間も止まる）
    if (hitStop > 0) { hitStop -= dt; render(0); raf = requestAnimationFrame(frame); return; }
    let ix = 0, iy = 0;
    if (stick) { ix = stick.vx; iy = stick.vy; }
    if (keys.ArrowLeft || keys.a) ix = -1; if (keys.ArrowRight || keys.d) ix = 1; if (keys.ArrowUp || keys.w) iy = -1; if (keys.ArrowDown || keys.s) iy = 1;
    // v3.11：横か縦から20°以内なら、まっすぐ進む（列がそろう）
    if (ix || iy) { const m = Math.hypot(ix, iy); if (Math.abs(iy) < Math.abs(ix) * SNAP) { ix = Math.sign(ix) * m; iy = 0; } else if (Math.abs(ix) < Math.abs(iy) * SNAP) { iy = Math.sign(iy) * m; ix = 0; } }
    const before = F.cutN;
    step(F, dt, ix, iy);
    // 刈れたマスの模様を描き直し、草くずを飛ばす
    for (const e of F.events) {
      if (e.kiwaWarn) { hitStop = Math.max(hitStop, 0.05); flash('危ない！ きわを刃の右側で刈りかけた。刈払機は左側で刈る（次からは当てたに数える）'); SND.hit(false); shake(2); continue; }
      if (e.wrap) { F.flow = 0; flash('つるが刃に巻き付いた！ エンジンを止めて外す（鎌なら巻き付かない）'); SND.hit(false); shake(2); shownFuel = null; stoneUI(); hud(); continue; }
      if (e.find) { flash(`草の下から、${opt.find}が出てきた`); SND.blip(); continue; }
      if (e.bed) { flash('草が丸く倒れている。イノシシの寝床の跡だ'); continue; }
      if (e.critter) { flash({ frog: 'カエルが跳ねて逃げた', kiji: 'キジが飛び立った！', snake: 'ヘビが草の中へ逃げていった' }[e.critter]); SND.blip(); continue; }
      if (e.reveal) {
        flash(['草の中に石があった', '草の中に空き缶があった', '草の中に木片があった'][e.kind] || '草の中に石があった');
        SND.blip(); continue;
      }
      if (e.hit) {
        F.flow = 0;   // 当てると勢いは消える
        hitStop = Math.max(hitStop, e.crop ? 0.05 : (e.side === 'right' || e.kiwa) ? 0.1 : 0.067);   // 右側・きわは3コマ、ほかは2コマほど
        const p = toScreen(e.x, e.y), big = e.side === 'right';
        if (e.kiwa) { if (p) for (let k = 0; k < 10; k++) parts.push({ x: p.x, y: p.y - 3, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 70, life: 0.25 + Math.random() * 0.15, c: k % 2 ? COL.soil3 : COL.white }); flash('ガキン！ きわを刃の右側で刈った（左側で刈るか、鎌に持ち替える）'); SND.hit(true); shake(3); if (navigator.vibrate) navigator.vibrate(50); hud(); continue; }
        if (p) for (let k = 0; k < (big ? 14 : 8); k++) parts.push({ x: p.x, y: p.y - 3, vx: (Math.random() - 0.5) * (big ? 140 : 90), vy: -60 - Math.random() * (big ? 90 : 50), life: 0.25 + Math.random() * 0.15, c: k % 2 ? COL.yellow : COL.white });
        if (e.crop) { flash('しまった！ 畝の野菜に刃が触れた'); SND.hit(false); shake(2); hud(); continue; }
        const what = opt.season === 'winter' ? '枝' : (['石', '空き缶', '木片'][e.kind] || '石');
        flash(big ? `ガキン！ 刃の右側で${what}に当たって跳ねた` : e.wasHidden ? `カキン！ 草に隠れた${what}に当たった` : `カキン！ ${what}に当たった`);
        SND.hit(big); shake(big ? 4 : 2);
        if (navigator.vibrate) navigator.vibrate(big ? 60 : 30);
        hud();
        continue;
      }
      paintTile(Math.floor(e.x), Math.floor(e.y));
      rowCheck(Math.floor(e.y));
      const p = toScreen(e.x, e.y);
      if (p) for (let k = 0; k < 4 + Math.round(F.flow * 6); k++) parts.push({ x: p.x + (Math.random() - 0.5) * p.s * 0.6, y: p.y - 2, vx: (Math.random() - 0.5) * 50, vy: -40 - Math.random() * 40, life: 0.35 + Math.random() * 0.25, c: [COL.g6, COL.g5, COL.straw3][k % 3], big: k === 0 });
    }
    F.events.length = 0;
    if (F.cutN !== before) { SND.cut(F.cutN - before, F.flow); if (navigator.vibrate && Math.random() < 0.08) navigator.vibrate(3); }
    // v3.11：勢い。止まらず・当てずに刈り続けるとたまり、少し速くなる。0.7秒刈れないと抜けていく
    if (F.cutN !== before) { F.flow = Math.min(1, F.flow + 0.045 * (F.cutN - before)); flowIdle = 0; noCutT = 0; }
    else { flowIdle += dt; noCutT += dt; if (flowIdle > 0.7) F.flow = Math.max(0, F.flow - dt * 1.4); }
    F.boost = 1 + FLOW_BOOST * F.flow;
    // 区切り（4分の1ごと）
    const rq = ratio(F), ms = rq >= 0.75 ? 3 : rq >= 0.5 ? 2 : rq >= 0.25 ? 1 : 0;
    if (ms > milestone && rq < 1) { milestone = ms; flash(['', '4分の1、刈れた', '半分、刈れた', 'あと4分の1'][ms]); SND.chime(ms); }
    kiwaHint();
    if (swapPulseT > 0) { swapPulseT -= dt; if (swapPulseT <= 0) $('mwSwap').classList.remove('pulse'); }
    SND.engine(F.moving ? Math.min(1, Math.hypot(ix, iy)) : 0, F.cur === 'cutter' && F.outOfFuel);
    // v3.10：エンジンがかかっている間は、刈っていなくても少しずつ燃料が減る（ゲージがいつも動いて見える）
    if (F.cur === 'cutter' && F.o.gear && F.o.gear.cutter && !F.outOfFuel && !F.wrapped && F.fuel > 0 && F.fuel !== Infinity) {
      const idle = (F.moving ? IDLE_MOVE : IDLE_STAND) * dt;
      F.fuel = Math.max(0, F.fuel - idle); F.fuelUsed += idle; if (F.fuel <= 0) F.outOfFuel = true;
      const r = F.fuel / F.o.gear.cutter.tank;
      if (r < 0.25 && !fuelWarn1) { fuelWarn1 = true; flash('燃料が少ない（のこり4分の1）'); }
      if (r < 0.1 && !fuelWarn2) { fuelWarn2 = true; flash('燃料がもうすぐ切れる'); if (navigator.vibrate) navigator.vibrate([20, 60, 20]); }
    }
    // カメラは主人公をゆっくり追う
    const half = LW / 2 / T;
    let tx = F.px;
    if (F.cols < half * 2 - 1) tx = F.cols / 2; else tx = Math.max(half - 1.2, Math.min(F.cols - half + 1.2, F.px));
    const ty = Math.max(3, Math.min(F.rows - 4.5, F.py));
    cam.x += (tx - cam.x) * Math.min(1, dt * 6); cam.y += (ty - cam.y) * Math.min(1, dt * 6);
    render(dt);
    if (F.outOfFuel && !fuelFlashed) { fuelFlashed = true; flash('エンジンが止まった'); if (navigator.vibrate) navigator.vibrate(120); hud(); }
    $('mwOut').classList.toggle('on', F.cur === 'cutter' && F.outOfFuel);   // 燃料切れの札（画面の真ん中）
    hudT -= dt; if (hudT <= 0 || F.cutN !== before) { hud(); hudT = 0.25; }
    stoneUI();
    if (F.cutN >= F.total && !ended) { endMow(false, 'すっかり刈り上がった。'); return; }
    if (used(F) >= opt.maxMin && !ended) { endMow(false, '日が暮れてきた。今日はここまで。'); return; }
    raf = requestAnimationFrame(frame);
  }

  // ───── 表示と操作 ─────
  // 出来の目安：刈った割合（ゲージの目盛り）と、当てた回数
  const GRADE_RULE = [['見事', 0.95, 1], ['よい', 0.90, 2], ['ふつう', 0.80, 99]];
  function hud() {
    const pct = Math.round(ratio(F) * 100);
    $('mwPct').textContent = pct + '%';
    $('mwBar').style.width = pct + '%';
    $('mwTime').textContent = `${used(F)}分`;
    $('mwDusk').textContent = `${Math.max(0, opt.maxMin - used(F))}分`;
    $('mwSt').textContent = `${opt.stamina}`;
    const sh = F.cur === 'ride' ? 100 : F.sharp[F.cur];
    $('mwSharpBar').style.width = sh + '%'; $('mwSharpBar').parentNode.parentNode.classList.toggle('low', sh < 50);
    const showFuel = F.cur === 'cutter' && F.o.gear && F.o.gear.cutter;
    $('mwFuelBox').style.display = showFuel ? '' : 'none';
    if (showFuel) { const r = Math.max(0, F.fuel / F.o.gear.cutter.tank); $('mwFuelBar').style.width = r * 100 + '%'; $('mwFuelBox').classList.toggle('low', r < 0.25 && r >= 0.1); $('mwFuelBox').classList.toggle('empty', r < 0.1); $('mwFuelN').textContent = F.fuel <= 0 ? '空' : `あと約${Math.ceil(F.fuel)}分`; $('mwFills').textContent = `缶${F.fills}`; }
    $('mwSharpN').textContent = Math.round(sh) + '';
    $('mwTool').textContent = { kama: '鎌', cutter: '刈払機', ride: '乗用の草刈機' }[F.cur] + (opt.terrace ? '・棚田' : '');
    const sw = canSwap(F), sb = $('mwSwap');
    sb.style.display = sw ? '' : 'none';
    if (sw) sb.innerHTML = sw === 'kama' ? '鎌に<br>持ち替える' : sw === 'ride' ? '乗用に<br>戻る' : '刈払機に<br>戻す';
    $('mwHits').textContent = F.hits ? '●'.repeat(Math.min(F.hits, 6)) : '—';
    $('mwHits').parentNode.classList.toggle('low', F.hits > 2);
  }
  let shownStone = -2, shownFuel = null;
  // 石の近くにいる間は「どける」を出し続ける（指を離しても消えない）。燃料切れのときは「燃料を入れる／鎌に持ち替える」
  function stoneUI() {
    const fuelState = F.wrapped ? 'wrap' : F.cur === 'cutter' && F.outOfFuel ? (F.fills > 0 ? 'refuel' : 'kama') : '';
    if (fuelState !== shownFuel) {
      shownFuel = fuelState;
      const b = $('mwFuel');
      b.classList.toggle('on', !!fuelState);
      b.innerHTML = fuelState === 'wrap' ? 'つるを外す<small>エンジンを止めて・+5分</small>' : fuelState === 'refuel' ? `燃料を入れる<small>+5分・残り${F.fills}回分</small>` : '鎌に持ち替える<small>燃料の缶がない</small>';
    }
    const ns = fuelState ? -1 : F.nearStone;
    if (ns === shownStone) return;
    shownStone = ns;
    $('mwStone').classList.toggle('on', ns >= 0);
  }
  function down(e) {
    if (ended) return;
    e.preventDefault();
    cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
    const r = cv.getBoundingClientRect();
    stick = { id: e.pointerId, ox: e.clientX - r.left, oy: e.clientY - r.top, vx: 0, vy: 0 };
    hideTip();
  }
  function move(e) {
    if (!stick || e.pointerId !== stick.id) return;
    const r = cv.getBoundingClientRect();
    let dx = e.clientX - r.left - stick.ox, dy = e.clientY - r.top - stick.oy;
    const R = STICK_R * P; let m = Math.hypot(dx, dy);
    // v3.10：輪の外まで指が出たら、輪の中心が指についてくる（指を戻さなくても向きを変えられる）
    if (m > R) { const k = (m - R) / m; stick.ox += dx * k; stick.oy += dy * k; dx -= dx * k; dy -= dy * k; m = R; }
    // 小さなぶれでは動かない遊び（15%）。輪の6割まで倒せばほぼ全速
    const a = m / R, v = a < 0.15 ? 0 : Math.min(1, (a - 0.15) / 0.45);
    stick.kx = dx / R; stick.ky = dy / R;
    stick.vx = m ? dx / m * v : 0; stick.vy = m ? dy / m * v : 0;
  }
  function up(e) { if (stick && e.pointerId === stick.id) stick = null; }
  function keydown(e) { if ($('mow').classList.contains('on')) { keys[e.key] = true; if (e.key.startsWith('Arrow')) e.preventDefault(); hideTip(); } }
  function keyup(e) { keys[e.key] = false; }
  function hideTip() { if (tipShown) { $('mwTip').classList.remove('on'); tipShown = false; try { localStorage.setItem('azemori-mowtip', '1'); } catch (er) { /* 保存できなくても困らない */ } } }

  function open(o) {
    opt = o;
    F = makeField(o);
    cv = $('mowCanvas'); ctx = cv.getContext('2d');
    $('mow').classList.add('on');
    layout();
    photoGreens(o);
    buildTexture();
    cam.x = F.cols / 2; cam.y = Math.max(3, Math.min(F.rows - 4.5, F.py));
    ended = false; parts = []; stick = null; keys = {}; t = 0; shownStone = -2;
    $('mwTitle').textContent = o.name;
    if (o.stamina !== undefined && o.stamina < 25) setTimeout(() => { if (!ended) flash('疲れて足が重い（体力25未満は動きが遅い）'); }, 400);
    if (F.crop) setTimeout(() => { if (!ended) flash('畝に野菜が育っている。刃を当てないように（きわは鎌が安全）'); }, 1600);
    else if (F.kind.some(k => k === 2) && F.cur !== 'kama') setTimeout(() => { if (!ended) flash('ふちにつる（クズ）がある。刈払機に巻き付きやすい。鎌なら巻き付かない'); }, 1600);
    else if (F.kind.some(k => k === 1)) setTimeout(() => { if (!ended) flash('黄色い穂の草は硬い。刈るのに時間がかかり、刃も減る'); }, 1600);
    $('mwStone').innerHTML = o.season === 'winter' ? '枝をどける<small>+10分</small>' : '石をどける<small>+10分</small>';
    $('mwBase').textContent = `目安 ${o.baseMin}分`;
    fuelFlashed = false; fuelWarn1 = false; fuelWarn2 = false; shownFuel = null;
    F.flow = 0; F.boost = 1; flowIdle = 0; noCutT = 0; sweeps = []; milestone = 0; hitStop = 0; kiwaHinted = false; shineT = -1; swapPulseT = 0; F.rowDone = new Uint8Array(F.rows);
    toolNews(o);
    $('mwStCost').textContent = `刈り終えると −${o.stCost}`;
    $('mwResult').classList.remove('on');
    let seen = false; try { seen = !!localStorage.getItem('azemori-mowtip'); } catch (er) { /* なし */ }
    tipShown = !seen; $('mwTip').classList.toggle('on', tipShown);
    hud();
    cv.onpointerdown = down; cv.onpointermove = move; cv.onpointerup = cv.onpointercancel = up;
    window.addEventListener('keydown', keydown); window.addEventListener('keyup', keyup);
    $('mwStop').onclick = () => endMow(false);
    SND.setVol(o.sound === undefined ? 0.5 : o.sound); SND.open(F.cur);
    $('mwStone').onclick = () => { if (removeStone(F, F.nearStone)) { F.nearStone = -1; shownStone = -2; stoneUI(); hud(); flash(opt.season === 'winter' ? '枝をどけた　+10分' : 'どけた　+10分'); } };
    $('mwSwap').onclick = () => {
      if (ended) return;
      const to = swapTool(F); if (!to) return;
      SND.tool(to); shownFuel = null; stoneUI(); hud();
      flash(to === 'kama' ? '鎌に持ち替えた　+1分' : to === 'ride' ? '乗用に戻った　+1分' : '刈払機に戻した　+1分');
      $('mwSwap').classList.remove('pulse');
    };
    $('mwFuel').onclick = () => {
      if (F.wrapped) { unwrap(F); flash('つるを外した　+5分'); shownFuel = null; stoneUI(); hud(); return; }
      if (F.fills > 0) { refuel(F); flash('燃料を入れた　+5分'); fuelFlashed = false; fuelWarn1 = false; fuelWarn2 = false; } else { switchToKama(F); SND.tool('kama'); flash('鎌に持ち替えた'); }
      shownFuel = null; stoneUI(); hud();
    };
    last = performance.now();
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  // ───── 音（Web Audio で作る。音のファイルは使わない） ─────
  const SND = (() => {
    let ac = null, master = null, eng = null, engG = null, engF = null, lastCut = 0, vol = 0.5, noise = null;
    function init() {
      if (ac || !vol) return;
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; return; }
      master = ac.createGain(); master.gain.value = 0.35 * vol; master.connect(ac.destination);
      const n = ac.sampleRate * 0.3; noise = ac.createBuffer(1, n, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    function startEngine(on) {
      if (!ac) return;
      if (on && !eng) { eng = ac.createOscillator(); eng.type = 'sawtooth'; engF = ac.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 520; engG = ac.createGain(); engG.gain.value = 0; eng.connect(engF); engF.connect(engG); engG.connect(master); eng.frequency.value = 62; eng.start(); }
      if (!on && eng) { try { eng.stop(); } catch (e) { /* 止まっている */ } eng = null; }
    }
    return {
      setVol(v) { vol = v; if (master) master.gain.value = 0.35 * vol; },
      open(tool) { if (!vol) return; init(); if (!ac) return; if (ac.state === 'suspended') ac.resume(); startEngine(tool === 'cutter' || tool === 'ride'); },
      close() { startEngine(false); if (ac && ac.state === 'running') ac.suspend(); },
      tool(tool) { if (ac) startEngine(tool === 'cutter' || tool === 'ride'); },
      engine(m, stopped) { if (!eng) return; const now = ac.currentTime, f = stopped ? 0 : 58 + 70 * m; eng.frequency.setTargetAtTime(Math.max(30, f), now, 0.08); engG.gain.setTargetAtTime(stopped ? 0 : 0.10 + 0.08 * m, now, 0.08); },
      cut(n, flow) {
        if (!ac) return; const now = ac.currentTime; if (now - lastCut < 0.045) return; lastCut = now;
        const src = ac.createBufferSource(); src.buffer = noise; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = (2400 + Math.random() * 1600) * (1 + 0.45 * (flow || 0)); bp.Q.value = 1.4;   // 勢いがつくと高く軽い音
        const g = ac.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.16 + 0.04 * Math.min(3, n), now + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
        src.connect(bp); bp.connect(g); g.connect(master); src.start(now, Math.random() * 0.2, 0.08);
      },
      hit(big) {
        if (!ac) return; const now = ac.currentTime;
        for (const [f, a] of [[2100, 0.22], [3170, 0.14], [big ? 1300 : 4400, 0.1]]) { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = f; const g = ac.createGain(); g.gain.setValueAtTime(a, now); g.gain.exponentialRampToValueAtTime(0.0001, now + (big ? 0.35 : 0.22)); o.connect(g); g.connect(master); o.start(now); o.stop(now + 0.4); }
      },
      blip() { if (!ac) return; const now = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(660, now); o.frequency.setValueAtTime(990, now + 0.06); g.gain.setValueAtTime(0.18, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16); o.connect(g); g.connect(master); o.start(now); o.stop(now + 0.2); },
      chime(n) { if (!ac) return; const now = ac.currentTime; [784, 988, 1175].slice(0, Math.max(1, n)).forEach((f, k) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, now + k * 0.07); g.gain.exponentialRampToValueAtTime(0.14, now + k * 0.07 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + k * 0.07 + 0.25); o.connect(g); g.connect(master); o.start(now + k * 0.07); o.stop(now + k * 0.07 + 0.3); }); },
      ring() { if (!ac) return; const now = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = 1568; g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.12, now + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45); o.connect(g); g.connect(master); o.start(now); o.stop(now + 0.5); },
      fanfare() { if (!ac) return; const now = ac.currentTime; [523, 659, 784, 1047].forEach((f, k) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, now + k * 0.11); g.gain.exponentialRampToValueAtTime(0.12, now + k * 0.11 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + k * 0.11 + 0.2); o.connect(g); g.connect(master); o.start(now + k * 0.11); o.stop(now + k * 0.11 + 0.25); }); },
    };
  })();
  function shake(px) { cv.style.transform = `translate(${px}px,${-px / 2}px)`; clearTimeout(shake.t); shake.t = setTimeout(() => { cv.style.transform = `translate(${-px / 2}px,${px / 2}px)`; shake.t = setTimeout(() => { cv.style.transform = ''; }, 60); }, 60); }
  function flash(text) { const el = $('mwFlash'); el.textContent = text; el.style.top = Math.round(document.querySelector('.mhud').getBoundingClientRect().bottom + 14) + 'px';   // 上の札のすぐ下（文字の大きさで札の高さが変わる）
    el.classList.add('on'); clearTimeout(flash.t); flash.t = setTimeout(() => el.classList.remove('on'), 1300); }
  // 1列すっきり：横1列を刈り切ると、光の帯が走ってチンと鳴る
  function rowCheck(y) {
    if (y < 0 || y >= F.rows - 1 || F.rowDone[y]) return;
    for (let x = 0; x < F.cols; x++) { const i = y * F.cols + x; if (F.type[i] === T_DITCH || F.stone[i] || (F.crop && F.crop[i])) continue; if (!F.cut[i]) return; }
    F.rowDone[y] = 1; sweeps.push({ y, k: 0 }); SND.ring();
  }
  // 刈払機・乗用のまま、鎌の向いている所（きわ・法面・畝のまわり・つる）に入ったら、一度だけ知らせる
  function kiwaHint() {
    if (kiwaHinted || F.cur === 'kama' || !canSwap(F) || t < 3 || !F.moving) return;   // 始まってすぐのお知らせと重ならないように
    const i = idx(F, Math.floor(F.px), Math.floor(F.py)); if (i < 0) return;
    const nearCrop = F.crop && [[0, 1], [0, -1]].some(([dx, dy]) => { const j = idx(F, Math.floor(F.px) + dx, Math.floor(F.py) + dy); return j >= 0 && F.crop[j]; });
    if ((F.kiwa[i] && !F.cut[i]) || F.type[i] === T_SLOPE || nearCrop || F.kind[i] === 2) {
      kiwaHinted = true; flash(F.type[i] === T_SLOPE ? '法面は鎌が早い（左下で持ち替え）' : nearCrop ? '畝のまわりは鎌が安全（左下で持ち替え）' : F.kind[i] === 2 ? 'つるは鎌なら巻き付かない（左下で持ち替え）' : 'きわは鎌が早い（左下で持ち替え）');
      $('mwSwap').classList.add('pulse'); swapPulseT = 2.4;
    }
  }
  // 新しい道具で初めて刈るとき、前の道具との差を出す
  const STAGE_NAME = { kama: '鎌', rent: '借りた刈払機', old: '父の古い刈払機', new: '新しい刈払機', ride: '乗用の草刈機' }, STAGE_LV = { kama: 1, rent: 2, old: 3, new: 4, ride: 5 };
  function toolPower(g, st) { const tl = st === 'kama' ? TOOLS.kama : st === 'ride' ? TOOLS.ride : TOOLS.kariharai; const c = g && g.cutter && st !== 'kama' && st !== 'ride' ? g.cutter : { width: 1, speed: 1 }; return { r: tl.r * c.width, sp: tl.speed * c.speed }; }
  function toolNews(o) {
    const g = o.gear; if (!g || !g.stage) return;
    let last = null; try { last = JSON.parse(localStorage.getItem('azemori-lasttool') || 'null'); } catch (er) { /* なし */ }
    const st = g.tool === 'kama' ? 'kama' : g.tool === 'ride' ? 'ride' : g.stage;
    if (last && STAGE_LV[st] > STAGE_LV[last.st]) {
      const a = toolPower(g, st), b = last.p, rw = a.r / b.r, rs = a.sp / b.sp;
      setTimeout(() => { if (!ended) flash(`${STAGE_NAME[st]}：刈る幅 ${rw.toFixed(1)}倍・速さ ${rs.toFixed(1)}倍（${STAGE_NAME[last.st]}と比べて）`); }, 900);
    }
    if (!last || STAGE_LV[st] >= STAGE_LV[last.st]) try { localStorage.setItem('azemori-lasttool', JSON.stringify({ st, p: toolPower(g, st) })); } catch (er) { /* 保存できなくても困らない */ }
  }
  function endMow(rest, note) {
    if (ended) return;
    ended = true; cancelAnimationFrame(raf); raf = 0; stick = null;
    const res = outcome(F, rest);
    res.rest = !!rest;
    if (!rest && used(F) >= F.o.maxMin && F.cutN < F.total) res.timeout = true;   // 日が暮れた
    SND.engine(0, true);
    if (res.cancelled) { close(); opt.onDone(res); return; }
    outro(() => showResult(res, note));
  }
  // 刈り終わりの見せ場：上へ引いて区画の全景を見せる
  function outro(done) {
    if (F.cutN >= F.total) SND.fanfare();
    shineT = 0;
    const t0 = performance.now(), dur = 1300, zEnd = Math.max(0.42, Math.min(0.8, 8.5 / (F.rows + 1))), cy0 = cam.y, cx0 = cam.x;
    function f(now) {
      const k = Math.min(1, (now - t0) / dur), e = k * k * (3 - 2 * k);
      ZOOM = 1 + (zEnd - 1) * e; layout();
      cam.y = cy0 + (F.rows * 0.42 - cy0) * e; cam.x = cx0 + (F.cols / 2 - cx0) * e;
      t += 0.016; shineT = F.cutN >= F.total ? Math.min(1, k * 1.25) : -1; render(0.016);
      if (k < 1) requestAnimationFrame(f); else setTimeout(() => { shineT = -1; done(); }, 350);
    }
    requestAnimationFrame(f);
  }
  function close() {
    SND.close(); ZOOM = 1; cv.style.transform = '';
    $('mow').classList.remove('on'); $('mwResult').classList.remove('on');
    cv.onpointerdown = cv.onpointermove = cv.onpointerup = cv.onpointercancel = null;
    window.removeEventListener('keydown', keydown); window.removeEventListener('keyup', keyup);
  }
  // ───── 結果（パワプロの練習のあとのような画面） ─────
  function showResult(res, note) {
    const after = Math.round((5 + (1 - res.quality) * opt.grass * 0.6) * 10) / 10;
    const ph = $('mwPhotos'); ph.innerHTML = '';
    [[opt.grass, '前'], [after, '後']].forEach(([g, l]) => {
      const f = document.createElement('div'); f.className = 'ph';
      const c = document.createElement('canvas');
      const low = PIX.bake(132, 92, 2, (cc, w, h) => SCENE.drawScene(cc, w, h, { loc: opt.pid, season: opt.season, tod: 'day', grass: g, terrace: opt.terrace }), { dither: 0.5 });
      PIX.show(c, low, 2);
      const s = document.createElement('span'); s.textContent = l;
      f.appendChild(c); f.appendChild(s); ph.appendChild(f);
    });
    $('mwRPct').textContent = Math.round(res.quality * 100) + '%';
    $('mwRMin').textContent = res.minutes + '分';
    $('mwRHits').textContent = (res.gear.hits || 0) + '回';
    $('mwRRule').innerHTML = GRADE_RULE.map(([n, q, h]) => `<span${res.quality >= q && (res.gear.hits || 0) <= h ? ' class="ok"' : ''}>${n}：${Math.round(q * 100)}%以上${h < 99 ? `・当てたのは${h}回まで` : ''}</span>`).join('');
    const J = opt.judge ? opt.judge(res) : null;   // 山場：出来と持ち主のひと言を先に見せる
    $('mwRGrade').textContent = J ? J.gradeName : '';
    $('mwRGrade').className = J ? 'grade g-' + J.grade : '';
    $('mwRNote').innerHTML = J && J.line ? `<b>${J.line.who}</b>「${J.line.text}」` : (note || (res.quality >= 1 ? 'きれいに刈り上がった。' : res.quality >= 0.8 ? 'だいたい刈れた。' : '刈り残しがある。'));
    const g = res.gear;
    const selfTxt = F.startTool === 'ride' ? '自分で刈った費用：乗用の借り賃' : F.startTool === 'cutter' ? `自分で刈った費用：燃料（タンクの残り ${Math.round(Math.max(0, F.fuel) / F.o.gear.cutter.tank * 100)}%・缶 ${F.fills}）` : '自分で刈った費用：なし（鎌）';
    const kamaMin = F.o.gear && F.startTool !== 'kama' ? Math.round(F.o.gear.kama.min * res.quality / 10) * 10 : 0;
    $('mwRCost').innerHTML = (kamaMin ? `鎌だけで刈ると：約${kamaMin}分（いまの道具で${res.minutes}分）<br>` : '') + (opt.vendorCost ? `協力者に頼むと：1回 約${opt.vendorCost.toLocaleString('ja-JP')}円<br>` : '') + selfTxt + (g.hits ? `<br>刃が${opt.season === 'winter' ? '枝' : '石'}に${g.hits}回当たった` : '');
    $('mwResult').classList.add('on');
    $('mwROk').onclick = () => { close(); opt.onDone(res); };
  }
  root.MOWER = { open, _state: () => F, _end: endMow };
})(typeof window !== 'undefined' ? window : globalThis);
