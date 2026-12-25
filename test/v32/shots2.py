"""v3.2 段階3〜4の画面確認：お好み焼き（品書き・焼く順・仕上がり）・畑の草刈り・雨の日・とんど
使い方: python3 -I test/v32/shots2.py dist/index.html shots/v32"""
import sys, os, json, re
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
            pg.tap('#msg'); pg.wait_for_timeout(30); pg.tap('#msg'); pg.wait_for_timeout(30)
            t.append(pg.inner_text('#msgText')[:80])
            if on('dlg'): break
            n += 1
        return t
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(600)
    if on('ovMorning'): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    texts()
    # お好み焼き屋へ
    pg.evaluate("(() => { const s = window.__AZ.state; s.vs.loc = 'shop'; s.vs.stamina = 50; window.__AZ.refresh(); })()"); pg.wait_for_timeout(300); texts()
    res['shop_cmds'] = pg.inner_text('#cmds')
    pg.locator('#cmds .cmd', has_text='お好み焼きを食べる').first.tap(); pg.wait_for_timeout(300)
    res['menu'] = pg.inner_text('#pickBody')
    pg.screenshot(path=f'{out}/20_menu.png')
    pg.locator('#pickBody .pbtn', has_text='イカ天').first.tap(); pg.wait_for_timeout(700)
    res['ok_on'] = on('ovOkonomi')
    pg.screenshot(path=f'{out}/21_okonomi_step.png')
    for k in range(4): pg.tap('#okMain'); pg.wait_for_timeout(150)
    pg.screenshot(path=f'{out}/22_okonomi_step5.png')
    pg.tap('#okSub'); pg.wait_for_timeout(400)
    res['ok_final'] = pg.inner_text('#ovOkonomi .body')
    pg.screenshot(path=f'{out}/23_okonomi_final.png')
    pg.tap('#okMain'); pg.wait_for_timeout(300)
    res['after_eat'] = texts()
    res['hud'] = pg.inner_text('.hud')
    # 畑（作っている畑：8）の草刈り
    pg.evaluate("(() => { const s = window.__AZ.state; const q = AZ.parcel(s, 8); q.status = 'contract'; q.plan = 'cut'; q.grass = 50; s.vs.loc = 8; s.vs.stamina = 100; window.__AZ.refresh(); })()"); pg.wait_for_timeout(300); texts()
    loc = pg.locator('#cmds .cmd').filter(has_text=re.compile('^刈る'))
    if loc.count(): loc.first.tap(); pg.wait_for_timeout(1200); pg.screenshot(path=f'{out}/24_field_mow.png'); res['mow_on'] = on('mow')
    pg.evaluate("document.getElementById('mwStop') && document.getElementById('mwStop').click()"); pg.wait_for_timeout(600)
    if on('dlg'): pg.locator('#dlgBtns .pbtn').last.tap(); pg.wait_for_timeout(800)
    if pg.is_visible('#mwROk'): pg.tap('#mwROk'); pg.wait_for_timeout(500)
    texts()
    # 雨の日
    rain = pg.evaluate("(() => { const s = window.__AZ.state; for (let d = 3; d <= 6; d++) if (VISIT.wxOf(s, d) === 'rain') return d; for (let d = 3; d <= 6; d++) if (VISIT.wxOf(s, d) === 'yudachi') return -d; return 0; })()")
    res['rain_day'] = rain
    if rain:
        pg.evaluate(f"(() => {{ const s = window.__AZ.state; s.visit.day = {abs(rain)}; s.vs.time = {600 if rain < 0 else 120}; s.vs.loc = 8; window.__AZ.refresh(); }})()"); pg.wait_for_timeout(400); texts()
        res['rain_hud'] = pg.inner_text('.hud .r')
        res['rain_cmds'] = pg.inner_text('#cmds')
        pg.screenshot(path=f'{out}/25_rain.png')
    b.close()
res['errors'] = errors
print(json.dumps(res, ensure_ascii=False, indent=1))
