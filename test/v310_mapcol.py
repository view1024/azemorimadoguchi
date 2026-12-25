"""v3.10 地図の中の色（草の具合）と枠、凡例、訪ねられない家の札。使い方: python3 -I test/v310_mapcol.py [幅]"""
import os, sys
os.makedirs('/tmp/v310', exist_ok=True)
from playwright.sync_api import sync_playwright
W = int(sys.argv[1]) if len(sys.argv) > 1 else 390
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_context(viewport={'width': W, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True).new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + os.path.abspath('dist/index.html')); pg.wait_for_timeout(1000)
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(600)
    for _ in range(3):
        if pg.evaluate("document.getElementById('ovMorning').classList.contains('on')"): pg.tap('#mornGo'); pg.wait_for_timeout(300)
        for _ in range(60):
            if pg.evaluate('window.__AZ.msgs') == 0: break
            pg.tap('#msg', force=True); pg.wait_for_timeout(30)
    # 区画ごとに草の具合を4段階に振り、すべて見たことにする。時刻は夜（家は訪ねられない）
    pg.evaluate("""() => { const S = window.__AZ.state; S.parcels.forEach((q, i) => { q.grass = [10, 40, 70, 95][i % 4]; AZ.see(S, q.id); if (i % 2 === 0) q.known = true; }); S.vs.time = 740; }""")
    pg.evaluate("localStorage.setItem('azemori-v3-legend2', 'true')")
    pg.locator('#cmds .cmd', has_text='移動する').first.tap(); pg.wait_for_timeout(700)
    pg.screenshot(path=f'/tmp/v310/mapcol_{W}.png')
    pg.evaluate("localStorage.setItem('azemori-v3-legend2', 'false')"); pg.locator('#mapLegend .lg-t').tap(); pg.wait_for_timeout(200)
    pg.evaluate("(() => { const el = document.querySelector('#mapPins [data-pin=\"7\"]'), sc = document.getElementById('mapScroll'); sc.scrollLeft = el.offsetLeft - sc.clientWidth / 2; sc.scrollTop = el.offsetTop - 160; })()"); pg.wait_for_timeout(200)
    pg.screenshot(path=f'/tmp/v310/mapcol2_{W}.png')
    lab = pg.evaluate("""[...document.querySelectorAll('#mapPins .mpin.house.dim span')].map(e => [e.textContent, getComputedStyle(e).color, getComputedStyle(e.closest('.mpin')).opacity])""")
    print('dim house labels', lab[:4])
    if any(float(x[2]) < 1 for x in lab): errs.append('訪ねられない家の札が薄い')
    print('errors', errs)
