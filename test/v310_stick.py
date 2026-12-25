"""v3.10 草刈りの操作の輪：遊び・速さの曲線・中心が指についてくる"""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2).new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + os.path.abspath('dist/index.html')); pg.wait_for_timeout(900)
    pg.evaluate("localStorage.setItem('azemori-mowtip','1')")
    pg.evaluate("""() => MOWER.open({ name: 'テスト', size: 'M', sound: 0, terrace: false, baseMin: 150, tool: 'kama', gear: null, maxMin: 600, stamina: 100, stCost: 10, vendorCost: 0, onDone: () => {} })""")
    pg.wait_for_timeout(600)
    P = lambda: pg.evaluate("(() => { const F = MOWER._state(); return [F.px, F.py]; })()")
    x0, y0 = 200, 500
    pg.mouse.move(x0, y0); pg.mouse.down(); pg.mouse.move(x0 + 6, y0, steps=3)   # 小さなぶれ（約0.1）
    a = P(); pg.wait_for_timeout(500); b2 = P()
    print('small jitter moved', round(abs(b2[0] - a[0]), 3))
    if abs(b2[0] - a[0]) > 0.01: errs.append('小さなぶれで動いた')
    pg.mouse.move(x0 + 60, y0, steps=4); a = P(); pg.wait_for_timeout(500); b2 = P(); v1 = b2[0] - a[0]
    print('60% push speed', round(v1, 3))
    pg.mouse.move(x0 + 200, y0, steps=6); pg.wait_for_timeout(50)
    pg.screenshot(path='/tmp/v310/stick.png')
    # 指を大きく右へ出したあと、少し左へ戻すだけで左へ向く（中心がついてきている）
    pg.mouse.move(x0 + 200 - 50, y0, steps=4); a = P(); pg.wait_for_timeout(400); b2 = P()
    print('after overshoot, small pull back dx', round(b2[0] - a[0], 3))
    if not (b2[0] - a[0] < -0.05): errs.append('中心が指についてきていない')
    pg.mouse.up()
    print('errors', errs)
