"""v3.4 段階4b の画面確認：硬い草・つる・生き物・見つけもの
使い方: python3 -I test/v34/shots4b.py dist/index.html shots/v34"""
import sys, os, json, re
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
errors = []; res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True).new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.goto('file://' + path); pg.wait_for_timeout(1200)
    on = lambda i: pg.evaluate(f"document.getElementById('{i}').classList.contains('on')")
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(600)
    if on('ovMorning'): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    # 山場（4日目、区画7）へ
    pg.evaluate("window.__AZ.jumpDay(4)"); pg.wait_for_timeout(400)
    if on('ovMorning'): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    for _ in range(40):
        if pg.evaluate('window.__AZ.msgs') > 0: pg.tap('#msg'); pg.wait_for_timeout(30)
    pg.evaluate("(() => { const s = window.__AZ.state; const y = VISIT.yamabaToday(s); s.vs.loc = y.pid; AZ.parcel(s, y.pid).grass = 80; window.__AZ.refresh(); })()"); pg.wait_for_timeout(300)
    for _ in range(40):
        if pg.evaluate('window.__AZ.msgs') > 0: pg.tap('#msg'); pg.wait_for_timeout(30)
    pg.locator('#cmds .cmd', has_text='山場').first.tap(); pg.wait_for_timeout(1500)
    res['kinds'] = pg.evaluate("(() => { const F = MOWER._state(); return [[...F.kind].filter(k => k === 1).length, [...F.kind].filter(k => k === 2).length, F.critters.length, F.findAt, F.o.find]; })()")
    pg.screenshot(path=f'{out}/40_mow_kinds.png')
    # 生き物の近くへ
    pg.evaluate("(() => { const F = MOWER._state(); const c = F.critters[0]; F.px = Math.min(F.cols - 0.6, c.x + 1.2); F.py = c.y; })()"); pg.wait_for_timeout(500)
    pg.screenshot(path=f'{out}/41_critter.png')
    pg.evaluate('MOWSIM.autoPlay(MOWER._state(), 600); MOWER._end(false)'); pg.wait_for_timeout(2600)
    pg.tap('#mwROk'); pg.wait_for_timeout(600)
    t = []
    for _ in range(40):
        if pg.evaluate('window.__AZ.msgs') > 0:
            pg.tap('#msg'); pg.wait_for_timeout(30); pg.tap('#msg'); pg.wait_for_timeout(30); t.append(pg.inner_text('#msgText')[:70])
    res['after'] = t
    b.close()
res['errors'] = errors
print(json.dumps(res, ensure_ascii=False, indent=1))
