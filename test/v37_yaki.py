"""v3.7.1 お好み焼きのミニゲーム：画面の上で指を動かして、7工程を通して焼く（タップ・長押し・トントンだけ）
指は少しぶれる（タップで最大6px、長押しで最大10px）ようにして、スマホの指を再現する。
使い方: python3 -I test/v37_yaki.py dist/index.html shots/v37yaki [幅] [上手=1/下手=0] [腕前の経験点]"""
import sys, os, math, json, random
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
W = int(sys.argv[3]) if len(sys.argv) > 3 else 390
GOOD = (sys.argv[4] != '0') if len(sys.argv) > 4 else True
random.seed(7)
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': W, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(1200)
    pg.evaluate("xp => localStorage.setItem('azemori-yaki', JSON.stringify({n: 0, xp: xp, best: 0, assist: null}))", int(sys.argv[5]) if len(sys.argv) > 5 else 0)
    pg.evaluate("OKOYAKI.open({ menu: 'soba', sound: 0, onDone: r => { window.__yaki = r; } })")
    pg.wait_for_timeout(700)
    if pg.evaluate("OKOYAKI._state().phase") == 'menu': pg.screenshot(path=f'{out}/menu_{W}.png'); pg.locator('#ykMain').click(); pg.wait_for_timeout(200)
    box = pg.locator('#ykCanvas').bounding_box()
    sx, sy = box['width'] / 200, box['height'] / 132
    PAD = os.environ.get('PAD') == '1'   # v3.9：下の「操作の枠」で操作する
    pb = pg.locator('#ykPad').bounding_box()
    def P(x, y):
        if PAD:   # 枠の位置 → 山の上の位置（okoyaki.js の onPad の逆）
            u = min(.92, max(.08, (x - (96 - 50 * 0.8)) / (50 * 1.6))); v = min(.92, max(.08, (y - (60 - 15 * 0.6)) / (15 * 1.2)))   # 枠のふちは避ける
            return pb['x'] + u * pb['width'], pb['y'] + v * pb['height']
        return box['x'] + x * sx, box['y'] + y * sy
    m = pg.mouse
    def wob(px): return random.uniform(-px, px)
    def tap(x, y):   # 指のぶれ：押してから離すまでに数px動く
        m.move(*P(x, y)); m.down(); m.move(*P(x, y)); X, Y = P(x, y); m.move(X + wob(6), Y + wob(6)); pg.wait_for_timeout(60); m.up()
    def dtap(x, y): tap(x, y); pg.wait_for_timeout(160); tap(x + 2, y + 1)
    def st(expr): return pg.evaluate(f"(() => {{ const s = OKOYAKI._state(); return {expr}; }})()")
    def wait_until(expr, ms=8000):
        t = 0
        while t < ms and not st(expr): pg.wait_for_timeout(30); t += 30
    def hold_until(x, y, expr, ms=6000):
        m.move(*P(x, y)); m.down(); X, Y = P(x, y); t = 0
        while t < ms and not st(expr): m.move(X + wob(10), Y + wob(10)); pg.wait_for_timeout(30); t += 30
        m.up()
    def shot(name): pg.screenshot(path=f'{out}/{name}_{W}.png')
    def start():
        if st('s.phase') == 'card': tap(100, 66)
    def go_next():
        pg.wait_for_timeout(500); shot(f's{st("s.i") + 1}_done'); tap(100, 66); pg.wait_for_timeout(300)
    # 1 生地：長押し → 点線で離す
    pg.wait_for_timeout(500); shot('s1_card'); start(); pg.wait_for_timeout(200)
    hold_until(96, 62, "s.r >= " + ("0.97" if GOOD else "0.6")); wait_until("s.phase === 'done'", 2000); go_next()
    # 2 キャベツ（長押し）→ もやし → 豚3枚
    shot('s2_card'); start(); pg.wait_for_timeout(150)
    hold_until(96, 60, "s.amt >= " + ("0.93" if GOOD else "1.3")); pg.wait_for_timeout(150)
    shot('s2_play'); tap(96, 50); pg.wait_for_timeout(150)
    for x in ([70, 96, 122] if GOOD else [90, 94, 98]): tap(x, 50); pg.wait_for_timeout(150)
    wait_until("s.phase === 'done'", 2000); go_next()
    # 3 返す（目盛りが緑のとき）
    shot('s3_card'); start(); pg.wait_for_timeout(100)
    wait_until("s.t >= s.ideal - 0.2" if GOOD else "s.t >= 0.6", 9000); shot('s3_play'); dtap(96, 62)
    wait_until("s.phase === 'done'", 2000); go_next()
    # 4 押さえる
    shot('s4_card'); start(); pg.wait_for_timeout(200)
    for _ in range(1 if GOOD else 3): tap(96, 50); pg.wait_for_timeout(250)
    shot('s4_play'); wait_until("s.phase === 'done'", 7000); go_next()
    # 5 そば：緑でタップ
    shot('s5_card'); start(); pg.wait_for_timeout(100)
    wait_until("s.t >= s.ideal - 0.2" if GOOD else "s.t >= 0.5", 9000); shot('s5_play'); print('soba before', st('[s.phase, s.t, s.ideal]')); tap(50, 70); print('soba after', st('[s.phase, s.t, s.ideal, s.anim]'))
    wait_until("s.phase === 'done'", 2000); go_next()
    # 6 卵：割る → 長押し → 緑でトントン
    shot('s6_card'); start(); pg.wait_for_timeout(150)
    tap(74, 68); pg.wait_for_timeout(200)
    hold_until(74, 68, "s.r >= " + ("0.97" if GOOD else "0.6")); pg.wait_for_timeout(150)
    wait_until("s.sub === 'set' && s.t >= s.ideal - 0.2" if GOOD else "s.sub === 'set'", 9000); shot('s6_play'); dtap(74, 68)
    wait_until("s.phase === 'done'", 2000); go_next()
    # 7 ソース：長押し → 点線で離す → 青のり
    shot('s7_card'); start(); pg.wait_for_timeout(150)
    hold_until(96, 58, "s.r >= " + ("0.97" if GOOD else "1.3")); pg.wait_for_timeout(150); shot('s7_play')
    for x in (80, 100, 120): tap(x, 56); pg.wait_for_timeout(150)
    wait_until("s.phase === 'done'", 2500); go_next()
    pg.wait_for_timeout(400); shot('result')
    res = pg.evaluate("(() => { const s = OKOYAKI._state(); return s ? { scores: s.scores.map(v => +v.toFixed(2)), grade: s.grade, skill: s.sk } : null; })()")
    print(json.dumps(res, ensure_ascii=False))
    pg.locator('#ykMain').tap(); pg.wait_for_timeout(200)
    print('done', pg.evaluate('window.__yaki'))
    print('errors', errors)
