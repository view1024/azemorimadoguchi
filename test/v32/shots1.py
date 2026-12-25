"""v3.2 段階1〜3の画面確認：上の帯・天気・地図（民家・田畑の印・橋の町へ）・申し出
使い方: python3 -I test/v32/shots1.py dist/index.html shots/v32"""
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
            t.append((pg.inner_text('#msgName') + '：' + pg.inner_text('#msgText'))[:90]); pg.tap('#msg'); pg.wait_for_timeout(40)
            if on('dlg'): break
            n += 1
        return t
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(600)
    if on('ovMorning'): pg.screenshot(path=f'{out}/10_morning.png'); pg.tap('#mornGo'); pg.wait_for_timeout(300)
    res['arrive'] = texts()
    pg.screenshot(path=f'{out}/11_visit.png')
    res['hud'] = pg.inner_text('.hud')
    # 地図
    pg.locator('#cmds .cmd', has_text='移動する').first.tap(); pg.wait_for_timeout(500)
    res['hud_on_map'] = pg.evaluate("getComputedStyle(document.querySelector('.topbar')).zIndex + ' ' + document.body.className")
    pg.screenshot(path=f'{out}/12_map.png')
    res['pins'] = pg.evaluate("[...document.querySelectorAll('#mapPins .mpin')].map(b => b.className.replace('mpin ','') + ':' + b.innerText.replace(/\\n/g,'')).join(' | ')")
    # 田（頼めば）を選ぶ：持ち主を会ったことにしておく
    pg.evaluate("(() => { const s = window.__AZ.state; AZ.parcel(s, 1).met = true; AZ.parcel(s, 1).known = true; })()")
    pg.tap('#mapClose'); pg.wait_for_timeout(200)
    pg.locator('#cmds .cmd', has_text='移動する').first.tap(); pg.wait_for_timeout(500)
    pg.locator('#mapPins .mpin[data-pin="1"]').tap(); pg.wait_for_timeout(200)
    res['card1'] = pg.inner_text('#mapCard')
    pg.screenshot(path=f'{out}/13_card_ask.png')
    pg.locator('#mapPins .mpin[data-pin="5"]').tap(); pg.wait_for_timeout(200)
    res['card5'] = pg.inner_text('#mapCard')
    pg.locator('#mapPins .mpin[data-pin="town"]').tap(); pg.wait_for_timeout(200)
    res['cardTown'] = pg.inner_text('#mapCard')
    pg.locator('#mapPins .mpin[data-pin="1"]').tap(); pg.wait_for_timeout(200)
    pg.tap('#mapGo2'); pg.wait_for_timeout(900)
    res['at_house'] = texts()
    res['cmds_house'] = pg.inner_text('#cmds')
    pg.screenshot(path=f'{out}/14_house.png')
    loc = pg.locator('#cmds .cmd', has_text='刈らせて')
    if loc.count():
        loc.first.tap(); pg.wait_for_timeout(500); res['ask'] = texts()
    res['cmds_after'] = pg.inner_text('#cmds')
    pg.locator('#cmds .cmd', has_text='移動する').first.tap(); pg.wait_for_timeout(500)
    pg.locator('#mapPins .mpin[data-pin="1"]').tap(); pg.wait_for_timeout(200)
    res['card1_after'] = pg.inner_text('#mapCard')
    pg.screenshot(path=f'{out}/15_map_after.png')
    # 雨の日の帯
    pg.tap('#mapClose'); pg.wait_for_timeout(200)
    res['wx_days'] = pg.evaluate("(() => { const s = window.__AZ.state; return [1,2,3,4,5,6,7].map(d => VISIT.wxOf(s, d)).join(','); })()")
    b.close()
res['errors'] = errors
print(json.dumps(res, ensure_ascii=False, indent=1))
