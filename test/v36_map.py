"""v3.6 地図の確認：衛星写真から読み直した細かい地図（季節3つ・草の伸び・枠）と、ゲームの中の見え方
使い方: python3 -I test/v36_map.py dist/index.html shots/v36map [幅]"""
import sys, os, base64, time
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
W = int(sys.argv[3]) if len(sys.argv) > 3 else 390
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': W, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(1200)
    for s in ['summer', 'winter', 'spring']:
        d = pg.evaluate("""s => { const g = {1: 10, 2: 40, 3: 70, 4: 95, 5: 50, 6: 20, 7: 88, 8: 65, 9: 30, 10: 75, 11: 15, 12: 92};
          const st = {1: 'ok', 2: 'ask', 3: 'contract', 4: 'yamaba', 7: 'ok', 12: 'ask'};
          const t = performance.now(); const cv = MAP2D.draw({season: s, grass: g, state: st, tracks: [10], homes: {2: 'unknown', 5: 'unknown', 9: 'unknown', 11: 'unknown'}}); const ms = performance.now() - t;
          const t2 = performance.now(); MAP2D.draw({season: s, grass: g, state: st}); const ms2 = performance.now() - t2;
          return [cv.toDataURL(), ms, ms2]; }""", s)
        open(f'{out}/map_{s}.png', 'wb').write(base64.b64decode(d[0].split(',')[1])); print(s, 'first %.0f ms, again %.0f ms' % (d[1], d[2]))
    def on(id): return pg.evaluate(f"document.getElementById('{id}').classList.contains('on')")
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(600)
    if on('ovMorning'): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    n = 0
    while pg.evaluate('window.__AZ.msgs') > 0 and n < 60: pg.tap('#msg'); pg.wait_for_timeout(30); n += 1
    pg.evaluate("() => { const S = window.__AZ.state; for (const q of S.parcels) if (q.id % 3 === 1) q.known = true; }")
    t = time.time(); pg.locator('#cmds .cmd', has_text='移動する').first.tap(); pg.wait_for_timeout(600)
    pg.screenshot(path=f'{out}/game_map_{W}.png')
    pg.locator('#mapPins .mpar[data-pin="1"]').tap(); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{out}/game_map_sel_{W}.png')
    print('errors', errors)
