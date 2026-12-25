"""v3 の速さ：CPU を4倍遅くして、主な画面の切り替えにかかる時間を測る"""
import sys, os, json
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); res = {}; errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(1200)
    pg.tap('#bNew'); pg.wait_for_timeout(400); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(150); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(800)
    pg.tap('#mornGo'); pg.wait_for_timeout(300)
    cdp = ctx.new_cdp_session(pg); cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    def t(js):
        return pg.evaluate(f"(() => {{ const t0 = performance.now(); {js}; return Math.round(performance.now() - t0); }})()")
    res['status'] = t("document.getElementById('bStatus').click()"); pg.wait_for_timeout(200); pg.evaluate("document.getElementById('stClose').click()")
    res['map'] = t("[...document.querySelectorAll('#cmds .cmd')].find(b=>b.innerText.includes('移動する')).click()"); pg.wait_for_timeout(200); pg.evaluate("document.getElementById('mapClose').click()")
    res['refresh'] = t("window.__AZ.refresh()")
    pg.evaluate("window.__AZ.state.vs.loc = 'town'"); res['shop'] = t("[...document.querySelectorAll('#cmds .cmd')].length; window.__AZ.refresh(); [...document.querySelectorAll('#cmds .cmd')].find(b=>b.innerText.includes('ホームセンター')).click()")
    pg.wait_for_timeout(200); pg.evaluate("document.getElementById('shopClose').click()")
    pg.evaluate("window.__AZ.finishVisit()"); pg.wait_for_timeout(500)
    res['phone_open'] = t("document.getElementById('sumNew').click()")
    res['phone_step'] = t("document.querySelector('#phFoot .pbtn').click()")
    res['errors'] = errors
    print(json.dumps(res, ensure_ascii=False))
    b.close()
