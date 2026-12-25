"""v3.1 段階4a の画面確認：草刈りの場面（目盛り・当てた回数・隠れた石・刈り残しの光・全景・結果）
使い方: python3 -I test/v31/shots4.py dist/index.html shots/v31"""
import sys, os, json
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
errors = []; res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(1200)
    def on(id): return pg.evaluate(f"document.getElementById('{id}').classList.contains('on')")
    def adv():
        n = 0
        while pg.evaluate('window.__AZ.msgs') > 0 and n < 60:
            pg.tap('#msg'); pg.wait_for_timeout(40)
            if on('dlg'): break
            n += 1
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap()
    pg.wait_for_timeout(600)
    if on('ovMorning'): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    adv()
    # 区画1を契約にして、刈払機を持たせ、区画1で「刈る」
    pg.evaluate("(() => { const s = window.__AZ.state; const q = AZ.parcel(s, 1); q.status = 'contract'; q.plan = 'cut'; q.grass = 70; VISIT.gear(s).cutter = 'new'; s.vs.time = 60; s.vs.loc = 1; STORY.st(s).done.push('senpai1'); window.__AZ.refresh(); })()"); pg.wait_for_timeout(400)
    adv()
    res['cmds'] = pg.evaluate("[...document.querySelectorAll('#cmds .cmd')].map(b=>b.innerText.replace(/\\n/g,' / '))")
    import re; pg.locator('#cmds .cmd').filter(has_text=re.compile('^刈る')).first.tap(); pg.wait_for_timeout(900)
    res['mow_on'] = on('mow')
    # 少し歩かせる（ゆっくり → 速く）
    pg.evaluate("(() => { const F = MOWER._state(); for (let k = 0; k < 90; k++) MOWSIM.step(F, 1/30, 0.2, -0.35); })()"); pg.wait_for_timeout(500)
    pg.screenshot(path=f'{out}/41_mow_start.png')
    pg.evaluate("(() => { const F = MOWER._state(); MOWSIM.autoPlay(F, 72); })()"); pg.wait_for_timeout(700)
    pg.screenshot(path=f'{out}/42_mow_glow.png')
    res['hud'] = pg.inner_text('.mhud')
    pg.evaluate("MOWER._end(false)"); pg.wait_for_timeout(700); pg.screenshot(path=f'{out}/43_outro.png')
    pg.wait_for_timeout(1600); pg.screenshot(path=f'{out}/44_result.png')
    res['result'] = pg.inner_text('#mwResult')
    pg.tap('#mwROk'); pg.wait_for_timeout(500); adv()
    res['errors'] = errors
    print(json.dumps(res, ensure_ascii=False, indent=1))
    b.close()
