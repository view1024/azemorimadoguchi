"""v3.1 地図（真上から見た小谷）・回覧板・町（ホームセンターと市役所）・シカ の画面確認
使い方: python3 -I test/v31/shots5.py dist/index.html shots/v31"""
import sys, os, json
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
errors = []; res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(1200)
    def on(id): return pg.evaluate(f"document.getElementById('{id}').classList.contains('on')")
    def texts():
        t = []; n = 0
        while pg.evaluate('window.__AZ.msgs') > 0 and n < 40:
            t.append((pg.inner_text('#msgName') + '：' + pg.inner_text('#msgText'))[:60]); pg.tap('#msg'); pg.wait_for_timeout(40)
            if on('dlg'): break
            n += 1
        return t
    def morning():
        pg.wait_for_timeout(600)
        if on('ovMorning'): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap()
    morning(); texts()
    pg.evaluate('window.__AZ.jumpDay(2)'); morning()
    res['day2'] = texts()
    if pg.locator('#cmds .cmd', has_text='出ない').count(): pg.locator('#cmds .cmd', has_text='出ない').first.tap(); pg.wait_for_timeout(300); texts()
    pg.locator('#cmds .cmd', has_text='移動する').first.tap(); pg.wait_for_timeout(700)
    pg.screenshot(path=f'{out}/51_map.png')
    pg.evaluate("document.getElementById('mapScroll').scrollLeft = 400"); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{out}/52_map_east.png')
    pg.tap('#mapTown'); pg.wait_for_timeout(300); res['town_card'] = pg.inner_text('#mapCard')
    pg.tap('#mapGo'); pg.wait_for_timeout(600); res['road'] = texts()
    res['town_cmds'] = pg.evaluate("[...document.querySelectorAll('#cmds .cmd')].map(b=>b.innerText.replace(/\\n/g,' / '))")
    pg.locator('#cmds .cmd', has_text='市役所').first.tap(); pg.wait_for_timeout(400); res['cityhall'] = texts()
    pg.screenshot(path=f'{out}/53_town.png')
    res['errors'] = errors
    print(json.dumps(res, ensure_ascii=False, indent=1))
    b.close()
