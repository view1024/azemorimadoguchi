"""v3.6 草刈りの場面の確認：写真から拾った草の色・見本帳の地面・生き物・紺のポロシャツと麦わら帽子
使い方: python3 -I test/v36_mow.py dist/index.html shots/v36mow"""
import sys, os
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
errors = []
CASES = [('f1_summer', dict(pid=3, grass=45, season='summer', field=False)), ('f3_summer', dict(pid=4, grass=92, season='summer', field=False, boar=True)),
         ('h2_summer', dict(pid=2, grass=70, season='summer', field=True)), ('f2_spring', dict(pid=5, grass=65, season='spring', field=False)),
         ('f2_winter', dict(pid=7, grass=60, season='winter', field=False))]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(1500)
    pg.evaluate("localStorage.setItem('azemori-mowtip','1')")
    for name, o in CASES:
        pg.evaluate("""o => { MOWER.open(Object.assign({ name: 'テスト', size: 'M', sound: 0, terrace: false, baseMin: 60, tool: 'cutter', gear: null, maxMin: 300, stamina: 100, stCost: 10, vendorCost: 0, onDone: () => {} }, o)); }""", o)
        pg.wait_for_timeout(500)
        # 生き物を主人公の前に置き、少し歩いて驚かせる
        pg.evaluate("""() => { const F = MOWER._state(); for (const [k, c] of F.critters.entries()) { c.x = F.px + 0.6 + k * 0.9; c.y = F.py - 1.6 - k * 0.5; } }""")
        pg.keyboard.down('ArrowUp'); pg.wait_for_timeout(700); pg.keyboard.up('ArrowUp'); pg.wait_for_timeout(150)
        pg.screenshot(path=f'{out}/{name}.png')
        if o.get('boar'):
            pg.evaluate("() => { const F = MOWER._state(); F.bedSeen = true; F.boarT = 0.6; }"); pg.wait_for_timeout(250); pg.screenshot(path=f'{out}/{name}_boar.png')
        fps = pg.evaluate("""() => new Promise(r => { let n = 0; const t0 = performance.now(); function f() { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else r(n); } requestAnimationFrame(f); })""")
        print(name, 'fps', fps)
        pg.evaluate("() => { const F = MOWER._state(); MOWER._end && MOWER._end(false); }"); pg.wait_for_timeout(300)
        pg.goto('file://' + path); pg.wait_for_timeout(1300)
    print('errors', errors)
