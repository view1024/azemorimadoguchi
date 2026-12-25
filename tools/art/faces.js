// 人物の胸像 64×80：顔は楕円体の法線から陰影を出し、目・鼻・口・髪の流れ・服のしわを描き込む。光は左上。
(function (root) {
  const { H, R, hash } = root.SFC;
  const Buf = root.SFC.Buf;
  const band = (r, v) => r[Math.max(0, Math.min(r.length - 1, Math.round(v * (r.length - 1))))];
  const SK = R(['#3a1812', '#62281c', '#8e4028', '#b85e3c', '#d47e56', '#e89e74', '#f4bc94', '#fcd8b8', '#fff0de']);
  const SKO = H('#4a1e16'), INK = H('#140c10');
  const HAIR = {
    black: R(['#0a080c', '#16121a', '#221c28', '#322a38', '#463c4e', '#5e5468', '#7a7088']),
    grey: R(['#2a2a32', '#44444e', '#62626c', '#82828c', '#a4a4ac', '#c6c6cc', '#e6e6ea']),
    brown: R(['#1e0e08', '#341a0e', '#4e2a16', '#6a3c20', '#8a522c', '#aa6c3c', '#c88c54']),
    salt: R(['#1e1c22', '#34323a', '#4e4c56', '#6c6a74', '#908e98', '#b4b2bc', '#d8d6de']),
  };
  const CL = {
    grey: R(['#1a1c22', '#2a2e36', '#3e444e', '#545c68', '#6e7884', '#8c96a0', '#b0b8c0']),
    olive: R(['#161a0e', '#242c16', '#364220', '#4a5a2c', '#62763a', '#80944c', '#a2b266']),
    navy: R(['#0a0e1c', '#121a32', '#1c2a4c', '#283c68', '#3a5488', '#5672a8', '#7e98c6']),
    pink: R(['#2e0e1a', '#4e1a2c', '#742a42', '#9a3c58', '#bc5672', '#d87a92', '#f0a8ba']),
    white: R(['#6a6e7c', '#8a8e9c', '#a8acb8', '#c4c8d2', '#dcdee6', '#eeeff4', '#ffffff']),
    asagi: R(['#0c2232', '#14364a', '#1e5066', '#2c6c84', '#448ca2', '#68acbe', '#98ccda']),
    orange: R(['#2e1206', '#56220a', '#80360e', '#a84c14', '#cc6a20', '#e48e36', '#f4b464']),
    green: R(['#0a1c10', '#123018', '#1c4624', '#285e30', '#387a3e', '#509652', '#72b26c']),
    beige: R(['#2a2016', '#463828', '#665238', '#86704c', '#a68e64', '#c4ac82', '#e0cca4']),
    straw: R(['#3a2a10', '#5c461c', '#82662a', '#a8883c', '#caa852', '#e4c674', '#f6e2a4']),
    tenugui: R(['#0a1430', '#122250', '#1c3478', '#2a4ca0', '#4a70c4', '#86a4e0', '#cad8f4']),
    black: R(['#08080c', '#121218', '#1e1e26', '#2c2c36', '#3e3e4a', '#545462', '#6e6e7e']),
  };

  function portrait(sp) {
    const W = 64, Hh = 80, B = new Buf(W, Hh), cx = 32;
    const old = sp.age >= 60, mid = sp.age >= 40 && sp.age < 60, fem = !!sp.fem;
    // ── 顔の形：行ごとの半幅
    const top = 15, fh = sp.face === 'long' ? 16.5 : 15, bot = Math.round(top + fh * 2);
    const fw = sp.face === 'round' ? 15 : sp.face === 'slim' ? 12.5 : sp.face === 'square' ? 14.5 : 13.5;
    const chin = sp.face === 'square' ? 6.5 : sp.face === 'round' ? 6 : sp.face === 'slim' ? 3 : 4.5;
    const hw = y => { const t = (y - top) / (bot - top); if (t < 0 || t > 1) return -1;
      if (t < 0.42) return fw * Math.sqrt(Math.max(0.05, 1 - ((0.42 - t) / 0.47) ** 2));
      if (t < 0.68) return fw * (1 - (t - 0.42) * 0.25);
      const u = (t - 0.68) / 0.32, a = fw * (1 - 0.26 * 0.25); return a + (chin - a) * Math.pow(u, sp.face === 'square' ? 2.2 : sp.face === 'round' ? 1.4 : 1.05); };
    const inF = (x, y) => { const w = hw(y); return w > 0 && Math.abs(x + 0.5 - cx) <= w; };
    const eyeY = top + Math.round(fh * 1.02), browY = eyeY - 4, noseY = eyeY + 6 + (sp.face === 'long' ? 1 : 0), mouthY = noseY + 4, ex = sp.face === 'slim' ? 5 : 5.5;

    // ── 首と服（先に描く。顔が上に重なる）
    const neckW = fem ? 5.5 : 7;
    for (let y = bot - 8; y < bot + 9; y++) for (let x = Math.round(cx - neckW); x <= cx + neckW; x++) { let v = 0.5 - (x - cx) / neckW * 0.15; if (y < bot + 3) v = 0.22; B.set(x, y, band(SK, v)); }
    outfit(B, sp, cx, bot + 6);
    // ── 顔の陰影
    for (let y = top; y <= bot; y++) for (let x = 0; x < W; x++) { if (!inF(x, y)) continue;
      const w = hw(y), nx = (x + 0.5 - cx) / w, ny = (y - (top + fh * 0.95)) / (fh * 1.05), nz = Math.sqrt(Math.max(0, 1 - nx * nx * 0.88 - ny * ny * 0.55));
      let l = -0.55 * nx - 0.42 * ny + 0.72 * nz;
      let v = 0.38 + l * 0.48;
      if (nx > 0.78 && y > eyeY) v += 0.08;                                          // 右のあごの照り返し
      if (Math.abs(x - (cx - ex)) < 3.5 && Math.abs(y - eyeY) < 2.5) v -= 0.08;          // 目のくぼみ
      if (Math.abs(x - (cx + ex)) < 3.5 && Math.abs(y - eyeY) < 2.5) v -= 0.1;
      if (y > mouthY + 2 && y < mouthY + 5 && Math.abs(x - cx) < 4) v -= 0.12;          // 下唇の下の影
      if (y > bot - 2) v -= 0.1;
      if (x - cx < -w * 0.35 && y > eyeY + 2 && y < noseY + 2) v += 0.07;               // ほお骨の光
      B.set(x, y, band(SK, v)); }
    // 耳
    for (const sd of [-1, 1]) { const x0 = cx + sd * (hw(eyeY + 2) + 0.5); for (let y = eyeY - 1; y <= eyeY + 6; y++) { const d = y < eyeY + 1 ? 1 : y > eyeY + 4 ? 1 : 2; for (let i = 0; i < d + (y > eyeY && y < eyeY + 5 ? 1 : 0); i++) B.set(x0 + sd * i, y, band(SK, sd < 0 ? (i === 1 ? 0.45 : 0.62) : (i === 1 ? 0.2 : 0.35))); } B.set(x0 + sd, eyeY + 2, band(SK, sd < 0 ? 0.3 : 0.15)); }
    // ── 目・眉
    for (const sd of [-1, 1]) { const ox = Math.round(cx + sd * ex) - (sd < 0 ? 1 : 0);
      if (old) {   // 細い目：まぶたの線と、目じりのしわ、下のたるみ
        for (let i = -2; i <= 2; i++) B.set(ox + i, eyeY, i === 0 || i === sd ? INK : band(SK, 0.12));
        B.set(ox + 1 * sd, eyeY + 1, H('#3a2018')); for (let i = -2; i <= 1; i++) B.set(ox + i * sd, eyeY - 1, band(SK, 0.32));
        B.set(ox + sd * 3, eyeY - 1, band(SK, 0.28)); B.set(ox + sd * 3, eyeY + 1, band(SK, 0.28)); B.set(ox + sd * 4, eyeY, band(SK, 0.3));
        for (let i = -1; i <= 1; i++) B.set(ox + i, eyeY + 2, band(SK, 0.35));
      } else {
        const o = sd, iris = sp.eye || H('#3a2416'), iris2 = H('#5e3c24');
        for (let i = -2; i <= 2; i++) B.set(ox + i, eyeY - 1, INK);                                   // 上まぶた
        B.set(ox + 3 * o, eyeY, INK); if (fem || sp.lash) { B.set(ox + 3 * o, eyeY - 1, INK); B.set(ox + 4 * o, eyeY - 2, INK); }   // 目じり
        B.set(ox - 2 * o, eyeY, o < 0 ? H('#e4d8d0') : H('#f4ece6'));                                 // 目がしら側の白目
        B.set(ox - o, eyeY, iris); B.set(ox, eyeY, iris); B.set(ox + o, eyeY, iris2); B.set(ox + 2 * o, eyeY, o < 0 ? H('#f0e6de') : H('#c8bab2'));
        B.set(Math.min(ox - o, ox), eyeY, H('#ffffff'));                                              // 光（左上から）
        B.set(ox - o, eyeY + 1, iris2); B.set(ox, eyeY + 1, INK); B.set(ox + o, eyeY + 1, band(SK, 0.4)); B.set(ox - 2 * o, eyeY + 1, band(SK, 0.45));
        for (let i = -1; i <= 1; i++) B.set(ox + i, eyeY + 2, band(SK, o < 0 ? 0.72 : 0.55));         // 下まぶたの明るい線
        for (let i = -1; i <= 1; i++) B.set(ox + i, eyeY - 2, band(SK, o < 0 ? 0.45 : 0.3));          // 二重の線
        if (mid) B.set(ox + 3 * o, eyeY + 1, band(SK, 0.35));
      }
      // 眉：目がしら側が太く、目じりへ細くなる
      const bc = old ? HAIR.grey : HAIR[sp.hairPal || 'black'];
      for (let i = -1; i <= 3; i++) { const xi = ox + i * sd, dy = sp.browUp ? (i === 3 ? -1 : 0) : (i === 3 ? 1 : 0); B.set(xi, browY + dy, band(bc, old ? 0.75 : 0.22)); if (i < 2 || sp.thickBrow) B.set(xi, browY + dy + 1, band(bc, old ? 0.55 : 0.35)); }
    }
    // ── 鼻：鼻すじの光・右の影・小鼻と鼻の下の影
    for (let y = eyeY + 1; y < noseY; y++) { B.set(cx - 1, y, band(SK, 0.88)); if (y > eyeY + 3) B.set(cx + 1, y, band(SK, 0.42)); }
    B.set(cx - 2, noseY, band(SK, 0.45)); B.set(cx - 1, noseY, band(SK, 0.7)); B.set(cx, noseY, band(SK, 0.5)); B.set(cx + 1, noseY, band(SK, 0.3)); B.set(cx + 2, noseY, band(SK, 0.25));
    B.set(cx - 1, noseY + 1, band(SK, 0.3)); B.set(cx, noseY + 1, band(SK, 0.22)); B.set(cx + 1, noseY + 1, band(SK, 0.3)); B.set(cx + 2, noseY - 1, band(SK, 0.32)); B.set(cx - 2, noseY - 1, band(SK, 0.55));
    if ((old || mid) && !fem) { for (let k = 0; k < 4; k++) { B.set(cx - 5 - k * 0.4, noseY + 1 + k, band(SK, 0.38)); B.set(cx + 5 + k * 0.4, noseY + 1 + k, band(SK, 0.25)); } }   // ほうれい線
    // ── 口
    const lipU = fem ? H('#a83c3c') : band(SK, 0.22), lipL = fem ? H('#d86a62') : band(SK, 0.55);
    if (sp.smile) { for (let i = -3; i <= 3; i++) B.set(cx + i, mouthY - (Math.abs(i) === 3 ? 1 : 0), Math.abs(i) === 3 ? band(SK, 0.25) : H('#6a2620')); for (let i = -1; i <= 1; i++) B.set(cx + i, mouthY + 1, fem ? lipL : band(SK, 0.62)); B.set(cx - 4, mouthY - 2, band(SK, 0.45)); B.set(cx + 4, mouthY - 2, band(SK, 0.3)); }
    else { for (let i = -3; i <= 2; i++) B.set(cx + i, mouthY, i === -3 || i === 2 ? band(SK, 0.25) : H('#5a2a1e')); for (let i = -2; i <= 1; i++) B.set(cx + i, mouthY - 1, lipU); for (let i = -1; i <= 1; i++) B.set(cx + i, mouthY + 1, lipL); }
    if (fem || sp.blush) for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) B.set(cx + sx * (ex + 1) + i - 1, noseY - 1, H(sx < 0 ? '#f0907a' : '#d8705c'));
    if (old) { for (let i = -3; i <= 2; i++) B.set(cx + i, browY - 3 + (Math.abs(i) > 2 ? 1 : 0), band(SK, 0.48)); for (let i = -2; i <= 1; i++) B.set(cx + i, browY - 6, band(SK, 0.52)); }   // 額のしわ
    // ── ひげ
    if (sp.beard) { for (let y = noseY + 2; y <= bot; y++) for (let x = 0; x < W; x++) { if (!inF(x, y)) continue; const w = hw(y), ax = Math.abs(x + 0.5 - cx); const must = (y >= mouthY + 2) || (y === noseY + 2 && ax < 5) || (y > noseY + 2 && ax > w - 3); if (!must) continue; if (y === mouthY || (y === mouthY + 1 && ax < 3)) continue; B.set(x, y, band(HAIR.grey, 0.62 - (x - cx) / 40 + ((x * 3 + y * 5) % 7 === 0 ? -0.2 : 0) + (y > bot - 2 ? -0.15 : 0))); } }
    if (sp.stubble) for (let y = mouthY + 2; y <= bot; y++) for (let x = 0; x < W; x++) if (inF(x, y) && (x + y) % 2 === 0) B.set(x, y, band(SK, 0.3));
    // ── 髪
    hair(B, sp, cx, top, bot, fh, fw, hw, inF, eyeY);
    hat(B, sp, cx, top, fw);
    if (sp.glasses) glasses(B, cx, ex, eyeY);
    // ── 輪郭：暗い側は濃く、明るい側は茶色
    const add = []; for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (!B.get(x, y)) { const L = B.get(x - 1, y), U = B.get(x, y - 1), Rr = B.get(x + 1, y), D = B.get(x, y + 1); if (L || U || Rr || D) add.push([x, y, !!(L || U)]); }
    for (const [x, y, dark] of add) B.set(x, y, dark ? INK : H('#3a2420'));
    return B;
  }

  function hair(B, sp, cx, top, bot, fh, fw, hw, inF, eyeY) {
    const st = sp.hairStyle; if (st === 'none') return;
    const pal = HAIR[sp.hairPal || 'black'];
    const rx = fw + 3, ry = fh * 0.95 + 2;
    const inMass = (x, y) => { const nx = (x + 0.5 - cx) / rx, ny = (y - (top + fh * 0.72)) / ry; return nx * nx + ny * ny <= 1; };
    const hairline = x => { const ax = Math.abs(x + 0.5 - cx);
      if (st === 'bald') return ax > fw - 3.5 ? top + 7 : top - 20;   // 横だけ残る
      if (st === 'fringe' || st === 'bob') return top + 9 + (ax > fw - 4 ? 5 : 0) + (((x + 1) % 4) === 0 ? 1 : 0);
      if (st === 'bun' || st === 'long') return top + 7 + (ax < 4 ? -1 : 0) + (ax > fw - 3 ? 7 : 0);
      if (st === 'crop') return top + 6 + (ax > fw - 3 ? 4 : 0);
      return top + 7 + (ax < 3 && st === 'part' ? 1 : 0) + (ax > fw - 3 ? 6 : 0); };
    const dirAt = (x, y) => Math.atan2(y - (top - 4), x + 0.5 - cx - 2);     // つむじ（左寄り）から放射
    for (let y = top - 6; y <= (st === 'long' ? bot + 10 : st === 'bob' ? eyeY + 11 : eyeY + 6); y++) for (let x = 0; x < B.w; x++) {
      const adx = Math.abs(x + 0.5 - cx), bobSide = st === 'bob' && adx <= fw + 2.5 - Math.max(0, y - eyeY - 7) * 0.8 && adx > fw - 3.5 && y > top + 6;
      if (!inMass(x, y) && !bobSide && !(st === 'long' && adx < fw + 3 && y > top + 8 && y < bot + 10)) continue;
      const face = inF(x, y) && y >= hairline(x) && !(bobSide && adx > fw - 2.5);
      if (face) continue;
      if (st === 'bald' && (y < top + 6 || Math.abs(x + 0.5 - cx) < fw - 3)) continue;
      if ((st === 'short' || st === 'part' || st === 'crop' || st === 'bald') && y > eyeY + 1 && Math.abs(x + 0.5 - cx) > fw) continue;
      const nx = (x + 0.5 - cx) / rx, ny = (y - (top + fh * 0.6)) / ry, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      let v = 0.2 + (-0.5 * nx - 0.5 * ny + 0.7 * nz) * 0.5;
      // 束の流れ：方向に沿った縞で、束と束のすき間を暗く
      const a = dirAt(x, y), r = Math.hypot(x - cx, y - top + 4), s = Math.sin(a * 9 + r * 0.15 + hash(Math.round(a * 9), 1, 3) * 2);
      if (s > 0.6) v += 0.12; else if (s < -0.7) v -= 0.14;
      // 天使の輪：左上の弧に光
      const ring = Math.abs(r - fh * 0.75); if (ring < 1.6 && x < cx + 3 && y < top + 10) v += 0.28 - ring * 0.1;
      if (st === 'bald' || sp.age >= 60) v += 0.05;
      B.set(x, y, band(pal, v)); }
    // 前髪の毛先（短い髪は細かいギザギザ）
    if (st !== 'bald') for (let x = cx - fw; x <= cx + fw; x++) { const y = hairline(x); if (st !== 'fringe' && st !== 'bob' && hash(x, 1, 7) < 0.45 && inF(x, y)) { B.set(x, y, band(pal, 0.3));  } const ys = Math.max(hairline(x - 1), y, hairline(x + 1)) + 1; if (inF(x, ys) && st !== 'fringe' && st !== 'bob') B.set(x, ys, band(SK, 0.3)); }   // 髪が額に落とす影
    if (st === 'bald') for (let y = top - 1; y < top + 10; y++) for (let x = 0; x < B.w; x++) { const nx = (x + 0.5 - cx) / (fw - 0.5), ny = (y - (top + 9)) / 10.5; if (nx * nx + ny * ny > 1 || B.get(x, y)) continue; const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)); let v = 0.25 + (-0.55 * nx - 0.5 * ny + 0.6 * nz) * 0.65; if (Math.abs(x - (cx - 5)) < 2 && Math.abs(y - (top + 2)) < 1.5) v = 0.98; B.set(x, y, band(SK, v)); }
    if (st === 'bun' && !sp.hat) { for (let y = top - 10; y < top - 2; y++) for (let x = cx - 5; x <= cx + 5; x++) { const nx = (x - cx) / 5, ny = (y - (top - 6)) / 4; if (nx * nx + ny * ny > 1) continue; B.set(x, y, band(pal, 0.45 - nx * 0.3 - ny * 0.2 + ((x + y) % 3 === 0 ? 0.12 : 0))); } }
    if (st === 'pony') { for (let y = top + 4; y < top + 34; y++) { const w = 3 - (y - top - 4) / 12; for (let x = cx + fw + 1; x < cx + fw + 1 + w * 2; x++) B.set(x + Math.sin(y / 5) * 1.5, y, band(pal, 0.35 - (x - cx - fw) * 0.05 + (y % 4 === 0 ? 0.12 : 0))); } }
  }

  function hat(B, sp, cx, top, fw) {
    const h = sp.hat; if (!h) return;
    const P2 = (pal, fn) => { for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) { const v = fn(x, y); if (v !== null && v !== undefined) B.set(x, y, typeof v === 'number' ? band(pal, v) : v); } };
    const ell = (x, y, ex, ey, rx, ry) => ((x + 0.5 - ex) / rx) ** 2 + ((y - ey) / ry) ** 2;
    if (h === 'straw') {   // 麦わら帽子：編み目、紺のリボン、つばの影
      P2(CL.straw, (x, y) => { const crown = ell(x, y, cx, top + 1, fw - 1, 9) <= 1 && y <= top + 4, brim = ell(x, y, cx, top + 5, fw + 13, 4.2) <= 1 && y >= top + 3;
        if (!crown && !brim) return null; if (crown && y >= top + 1 && y <= top + 3) return band(CL.navy, 0.45 - (x - cx) / 40);
        const weave = ((x + (y % 2) * 2) % 4 === 0) ? -0.16 : ((x + y) % 4 === 1 ? 0.08 : 0); let v = crown ? 0.78 - (x - cx) / 30 - (y - top + 8) / 40 : 0.62 - (x - cx) / 50 - (y - top - 3) / 12; if (brim && y > top + 7) v -= 0.3; return v + weave; });
      for (let x = cx - fw - 8; x <= cx + fw + 8; x++) for (let y = top + 9; y < top + 13; y++) if (B.get(x, y)) B.shade(x, y, 0.25);   // つばの影が顔へ
    }
    if (h === 'cap') {   // 作業帽：つば、前の布の継ぎ目、小さな記章（文字なし）
      P2(CL.green, (x, y) => { const crown = ell(x, y, cx, top + 5, fw + 1.5, 10) <= 1 && y <= top + 7, bill = y >= top + 6 && y <= top + 9 && ell(x, y, cx + 3, top + 7, fw + 4, 3) <= 1; if (!crown && !bill) return null;
        if (bill) return y === top + 9 ? 0.1 : 0.32 - (x - cx) / 60; let v = 0.72 - (x + 0.5 - cx) / (fw * 3) - (y - top + 4) / 30; if (Math.abs(x - cx) < 1 && y < top + 6) v -= 0.18; if (Math.abs(x - (cx - 6)) < 0.6) v -= 0.1; return v; });
      for (let y = top - 1; y < top + 3; y++) for (let x = cx - 3; x <= cx + 2; x++) B.set(x, y, y === top - 1 || y === top + 2 ? CL.white[3] : (x + y) % 2 ? CL.orange[4] : CL.white[5]);
      B.set(cx, top - 5, CL.green[2]);
      for (let x = cx - fw - 3; x <= cx + fw + 6; x++) if (B.get(x, top + 10)) B.shade(x, top + 10, 0.35);
    }
    if (h === 'tenugui') {   // 手ぬぐい（豆しぼり）を巻く。結び目は右後ろ
      P2(CL.tenugui, (x, y) => { if (ell(x, y, cx, top + 5, fw + 2.5, 10) > 1 || y > top + 8) return null; const dot = ((x * 3 + y * 5) % 9 === 0) || ((x * 3 + y * 5) % 9 === 1 && y % 2 === 0); if (dot) return CL.white[5]; return 0.7 - (x + 0.5 - cx) / (fw * 3) - (y - top + 4) / 24 + (y === top + 8 ? -0.2 : 0); });
      for (let y = top + 3; y < top + 12; y++) for (let i = 0; i < 3; i++) { const x = cx + fw + 2 + i + (y - top - 3) * 0.25; B.set(x, y, band(CL.tenugui, 0.5 - i * 0.12 + (y % 3 === 0 ? 0.15 : 0))); }
    }
    if (h === 'sankaku') {   // 三角巾（白）。後ろで結ぶ
      P2(CL.white, (x, y) => { if (ell(x, y, cx, top + 4, fw + 2.5, 10) > 1 || y > top + 7) return null; return 0.9 - (x + 0.5 - cx) / (fw * 2.6) - (y - top + 5) / 40 + ((x - y) % 6 === 0 ? -0.12 : 0) + (y === top + 7 ? -0.25 : 0); });
      for (let y = top + 3; y < top + 11; y++) for (let i = 0; i < 4 - (y - top - 3) * 0.4; i++) B.set(cx + fw + 2 + i, y, band(CL.white, 0.55 - i * 0.08));
    }
    if (h === 'eboshi') {   // 烏帽子：黒い漆の照り、縦のしわ
      P2(CL.black, (x, y) => { const t = (y - (top - 20)) / 26; if (t < 0 || t > 1) return null; const w = 3 + t * (fw - 2), lean = (1 - t) * 6; const dx = x + 0.5 - cx + lean; if (Math.abs(dx) > w) return null; let v = 0.6 - dx / (w * 2.2) - t * 0.2; if (Math.abs(dx + w * 0.4) < 0.8) v += 0.35; if ((Math.round(dx) + 30) % 4 === 0) v -= 0.12; return v; });
      for (let y = top + 4; y < top + 20; y++) { B.set(cx - fw + 2, y, CL.white[4]); B.set(cx + fw - 2, y, CL.white[2]); }   // ひも（あごへ）
    }
  }
  function glasses(B, cx, ex, eyeY) { const c = H('#3a2a1e'), g = H('#c8d8e8');
    for (const sd of [-1, 1]) { const ox = Math.round(cx + sd * ex) - (sd < 0 ? 1 : 0); for (let i = -3; i <= 3; i++) { B.set(ox + i, eyeY - 2, c); B.set(ox + i, eyeY + 3, c); } for (let j = -2; j <= 3; j++) { B.set(ox - 3, eyeY + j, c); B.set(ox + 3, eyeY + j, c); } B.set(ox - 2, eyeY - 1, g); }
    for (let x = cx - 2; x <= cx + 1; x++) B.set(x, eyeY - 1, c); }

  // ── 服：肩の形・光・しわ・えり。種類ごとに
  function outfit(B, sp, cx, y0) {
    const pal = CL[sp.cloth] || CL.navy, W = B.w;
    const sh = y => y < y0 ? -1 : Math.min(31, 17 + (y - y0) * 2.2);
    for (let y = y0; y < B.h; y++) { const w = sh(y); for (let x = 0; x < W; x++) { const dx = x + 0.5 - cx; if (Math.abs(dx) > w) continue;
      let v = 0.58 - dx / 31 * 0.32 - (y - y0) / 70;
      if (Math.abs(dx) > w - 2.5) v -= 0.18;                                          // 肩の丸み
      const f1 = Math.abs(dx - (-13 + (y - y0) * 0.35)), f2 = Math.abs(dx - (12 - (y - y0) * 0.25));   // しわ
      if (f1 < 0.6 && y > y0 + 12) v -= 0.18; if (f1 > 0.6 && f1 < 1.6 && y > y0 + 12) v += 0.08; if (f2 < 0.6 && y > y0 + 8) v -= 0.22;
      if (Math.abs(dx + 24) < 0.6 && y > y0 + 8) v -= 0.2;                              // 袖の付け根
      if (Math.abs(dx - 24) < 0.6 && y > y0 + 8) v -= 0.25;
      B.set(x, y, band(pal, v)); } }
    const t = sp.outfit || 'v';
    const neck = (w0, depth, fill) => { for (let y = y0 - 1; y < y0 + depth; y++) { const w = w0 * (1 - (y - y0 + 1) / depth); for (let x = Math.ceil(cx - w); x <= cx + w; x++) B.set(x, y, fill(x, y)); } };
    const skinV = (x, y) => band(SK, 0.55 - (x - cx) / 20 - (y - y0) / 30);
    if (t === 'v' || t === 'jacket') {   // 作業着：V字のえりと、えりの返し、胸ポケット
      neck(7, 12, skinV); for (let y = y0 - 1; y < y0 + 12; y++) { const w = 7 * (1 - (y - y0 + 1) / 12); for (let k = 1; k <= 3; k++) { B.set(cx - w - k, y, band(pal, 0.85 - k * 0.1)); B.set(cx + w + k, y, band(pal, 0.4 - k * 0.06)); } }
      for (let y = y0 + 14; y < y0 + 21; y++) for (let x = cx - 16; x < cx - 7; x++) { let v = 0.55; if (y === y0 + 14) v = 0.78; else if (y === y0 + 17) v = 0.25; else if (y < y0 + 17) v = 0.62; if (x === cx - 8) v -= 0.2; B.set(x, y, band(pal, v)); } B.set(cx - 12, y0 + 16, CL.white[2]);
      if (t === 'jacket') for (let y = y0 + 12; y < B.h; y++) { B.set(cx, y, band(pal, 0.2)); if (y % 5 === 0) B.set(cx + 1, y, CL.white[2]); }
      if (sp.patch) for (let y = y0 + 7; y < y0 + 11; y++) for (let x = cx + 8; x < cx + 14; x++) B.set(x, y, y === y0 + 7 || x === cx + 8 ? CL.white[5] : (x + y) % 3 ? CL.orange[4] : CL.white[4]);
    }
    if (t === 'tshirt') { neck(6, 4, skinV); for (let x = cx - 7; x <= cx + 7; x++) B.set(x, y0 + 3 - Math.round(Math.abs(x - cx) * 0.4), band(pal, x < cx ? 0.75 : 0.35)); }
    if (t === 'polo') { neck(5, 6, skinV); for (const sd of [-1, 1]) for (let y = y0 - 1; y < y0 + 5; y++) for (let i = 0; i < 6 - (y - y0); i++) B.set(cx + sd * (5 + i - (y - y0) * 0.6), y, band(pal, sd < 0 ? 0.82 - i * 0.05 : 0.42 - i * 0.04)); for (let y = y0 + 5; y < y0 + 13; y++) { B.set(cx - 1, y, band(pal, 0.25)); B.set(cx + 1, y, band(pal, 0.3)); if (y % 3 === 0) B.set(cx, y, CL.white[5]); } }
    if (t === 'cardigan') { neck(8, 16, (x, y) => band(CL.white, 0.75 - (x - cx) / 20)); for (let y = y0 + 2; y < B.h; y++) { const w = Math.max(0, 8 * (1 - (y - y0) / 16)); B.set(cx - w - 1, y, band(pal, 0.85)); B.set(cx + w + 1, y, band(pal, 0.25)); if (y > y0 + 16 && y % 5 === 0) B.set(cx, y, CL.beige[5]); } for (let x = cx - 4; x <= cx + 4; x++) B.set(x, y0, band(CL.white, 0.55)); }
    if (t === 'shirt') {   // シャツ＋上着（相続した持ち主：町の服）
      neck(4, 8, (x, y) => band(CL.white, 0.85 - (x - cx) / 14)); for (const sd of [-1, 1]) for (let y = y0 - 2; y < y0 + 4; y++) for (let i = 0; i < 4; i++) B.set(cx + sd * (3 + i + (y - y0) * 0.5), y, band(CL.white, sd < 0 ? 0.95 : 0.6));
      for (let y = y0; y < B.h; y++) { const w = 3.5 + (y - y0) * 0.22; for (let x = cx - w; x <= cx + w; x++) B.set(x, y, band(CL.white, 0.8 - (x - cx) / 20)); for (let k = 0; k < 3; k++) { B.set(cx - w - k, y, band(pal, 0.75 - k * 0.1)); B.set(cx + w + k, y, band(pal, 0.3)); } }
      for (let y = y0 + 4; y < B.h; y++) B.set(cx, y, y % 4 ? CL.white[3] : CL.white[1]);
    }
    if (t === 'kimono') {   // 白衣に浅葱の上衣。えりは右前（見る側からは左が上）
      for (let y = y0 - 2; y < B.h; y++) { const d = Math.min(5.5, (y - y0 + 2) * 0.6); if ((y - y0 + 2) * 0.6 > 5.5) { for (let k = 0; k < 4; k++) B.set(cx - 2 + k + (y - y0 - 7) * 0.4, y, band(CL.white, 0.9 - k * 0.08)); continue; } for (let k = 0; k < 4; k++) { B.set(cx - 7 + d + k, y, band(CL.white, 0.95 - k * 0.06)); B.set(cx + 7 - d - k, y, band(CL.white, 0.62 - k * 0.05)); } for (let x = Math.ceil(cx - 7 + d + 4); x <= cx + 7 - d - 4; x++) B.set(x, y, band(SK, 0.45)); }
    }
    if (sp.towel) for (let y = y0 - 3; y < y0 + 10; y++) for (let x = cx - 19; x <= cx + 19; x++) { const dx = Math.abs(x + 0.5 - cx); const inner = 6.5 - Math.max(0, y - y0) * 0.6, outer = 19 - Math.max(0, y0 + 2 - y) * 2.2; if (dx < inner || dx > outer) continue; if (y > y0 + 4 && dx > 10 - (y - y0 - 4) * 0.4) continue;
      const pile = ((x * 2 + y) % 3 === 0) ? -0.1 : 0; B.set(x, y, band(CL.white, 0.9 - (x - cx) / 40 - (y > y0 + 2 ? 0.2 : 0) + pile + (dx > outer - 1.5 ? -0.3 : 0))); }
    if (sp.apron) { const ap = CL[sp.apron]; for (let y = y0 + 12; y < B.h; y++) { const w = 13 + (y - y0 - 12) * 0.3; for (let x = Math.ceil(cx - w); x <= cx + w; x++) B.set(x, y, band(ap, 0.82 - (x - cx) / 40 - (y === y0 + 12 ? -0.1 : 0) + ((x - cx + 30) % 9 === 0 ? -0.15 : 0))); }
      for (let y = y0; y < y0 + 12; y++) { B.set(cx - 10 + (y - y0) * 0.1, y, band(ap, 0.7)); B.set(cx - 9 + (y - y0) * 0.1, y, band(ap, 0.55)); B.set(cx + 9 - (y - y0) * 0.1, y, band(ap, 0.35)); B.set(cx + 10 - (y - y0) * 0.1, y, band(ap, 0.25)); }
      if (sp.pocket) for (let x = cx - 6; x <= cx + 6; x++) B.set(x, y0 + 17, band(ap, 0.45)); }
    if (sp.tag) for (let y = y0 + 14; y < y0 + 18; y++) for (let x = cx + 5; x < cx + 13; x++) B.set(x, y, y === y0 + 14 ? CL.white[6] : x === cx + 12 ? CL.white[2] : (y === y0 + 16 && x > cx + 6 && x < cx + 11 && x % 2) ? INK : CL.white[5]);
  }

  const CAST = {
    father: { name: '父', age: 66, face: 'square', hairPal: 'grey', hairStyle: 'crop', hat: 'straw', cloth: 'grey', outfit: 'v', beard: true },
    coop: { name: '組合長', age: 68, face: 'round', thickBrow: true, hairPal: 'grey', hairStyle: 'bald', hat: 'cap', cloth: 'olive', outfit: 'jacket', patch: true, smile: true, glasses: true },
    senpai: { name: '先輩', age: 44, face: 'long', thickBrow: true, browUp: true, hairPal: 'black', hairStyle: 'crop', cloth: 'navy', outfit: 'tshirt', towel: true, stubble: true },
    young: { name: '移住してきた若手', age: 30, face: 'slim', hairPal: 'brown', hairStyle: 'short', hat: 'tenugui', cloth: 'olive', outfit: 'v', smile: true },
    shopkeeper: { name: 'お好み焼き屋のおばちゃん', age: 58, fem: true, face: 'round', hairPal: 'brown', hairStyle: 'bun', hat: 'sankaku', cloth: 'pink', outfit: 'tshirt', apron: 'white', pocket: true, smile: true },
    priest: { name: '宮司さん', age: 62, face: 'long', hairPal: 'grey', hairStyle: 'short', hat: 'eboshi', cloth: 'asagi', outfit: 'kimono' },
    clerk: { name: 'ホームセンターの店員', age: 26, fem: true, face: 'slim', hairPal: 'brown', hairStyle: 'bob', cloth: 'orange', outfit: 'polo', apron: 'green', tag: true, smile: true },
    me: { name: '主人公', age: 38, face: 'oval', hairPal: 'black', hairStyle: 'part', cloth: 'navy', outfit: 'polo' },
    ownerOld: { name: '持ち主（近所の人）', age: 78, face: 'slim', hairPal: 'grey', hairStyle: 'bald', cloth: 'beige', outfit: 'cardigan' },
    ownerHeir: { name: '持ち主（相続した人）', age: 45, face: 'oval', hairPal: 'salt', hairStyle: 'part', cloth: 'grey', outfit: 'shirt', glasses: true },
  };
  root.SFC.portrait = portrait; root.SFC.CAST_SPEC = CAST;
})(typeof window !== 'undefined' ? window : globalThis);
