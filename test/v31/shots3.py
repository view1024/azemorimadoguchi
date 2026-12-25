"""v3.1 段階3の画面確認：持ち主に持ちかける（断られた理由を持ち主の言葉で）／山場の頼み／電話の夜にこちらから電話
使い方: python3 -I test/v31/shots3.py dist/index.html shots/v31"""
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
        t = []
        n = 0
        while pg.evaluate('window.__AZ.msgs') > 0 and n < 40:
            t.append(pg.inner_text('#msgName') + '：' + pg.inner_text('#msgText'))
            pg.tap('#msg'); pg.wait_for_timeout(40)
            if on('dlg'): break
            if pg.evaluate('window.__AZ.msgs') > 0 and pg.evaluate("document.getElementById('msgText').classList.contains('chg')") is False: pass
            n += 1
        return t
    def cmd(text): pg.locator('#cmds .cmd', has_text=text).first.tap(); pg.wait_for_timeout(350)
    def morning():
        pg.wait_for_timeout(600)
        if on('ovMorning'): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap()
    morning(); texts()
    # 4日目：山場の頼み
    pg.evaluate('window.__AZ.jumpDay(4)'); morning()
    res['ask'] = texts(); pg.screenshot(path=f'{out}/31_ask.png')
    # 窓口を開けて、地主に持ちかける（望みと違う種類 → 中身で断られる）
    pg.evaluate("(() => { const s = window.__AZ.state; s.windowOpen = true; s.vs.time = 60; s.vs.loc = 'houses0'; AZ.meetOwner(s, 3); s.rep = 45; window.__AZ.refresh(); })()"); pg.wait_for_timeout(300)
    res['cmds'] = pg.evaluate("[...document.querySelectorAll('#cmds .cmd')].map(b=>b.innerText.replace(/\\n/g,' / '))")
    if pg.locator('#cmds .cmd', has_text='段取り').count(): cmd('段取り')
    else: pass
    if on('ovPick'):
        pg.locator('#ovPick .pbtn.pick', has_text='ため池下の田').first.tap() if pg.locator('#ovPick .pbtn.pick', has_text='ため池下の田').count() else pg.locator('#ovPick .pbtn.pick', has_text='に契約を持ちかける').first.tap()
        pg.wait_for_timeout(300)
    elif pg.locator('#cmds .cmd', has_text='に契約を持ちかける').count(): cmd('に契約を持ちかける')
    pg.wait_for_timeout(300); pg.screenshot(path=f'{out}/32_plans.png')
    res['plans'] = pg.inner_text('#pickBody') if on('ovPick') else ''
    pg.locator('#ovPick .pbtn.pick', has_text='刈るだけ').first.tap(); pg.wait_for_timeout(400)
    res['reject'] = texts(); pg.screenshot(path=f'{out}/33_after.png')
    res['errors'] = errors
    print(json.dumps(res, ensure_ascii=False, indent=1))
    b.close()
