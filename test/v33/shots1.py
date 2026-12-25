"""v3.3 の画面確認：上の帯がどの画面でも同じか（画像で比べる）・地図の枠と色・家の訪問時間・お好み焼きを自分で焼く
使い方: python3 -I test/v33/shots1.py dist/index.html shots/v33 [幅]"""
import sys, os, json, math
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
W = int(sys.argv[3]) if len(sys.argv) > 3 else 390
errors = []; res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': W, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(1200)
    def on(id): return pg.evaluate(f"document.getElementById('{id}').classList.contains('on')")
    def adv():
        n = 0
        while pg.evaluate('window.__AZ.msgs') > 0 and n < 60:
            pg.tap('#msg'); pg.wait_for_timeout(30); n += 1
            if on('dlg'): break
    def hdr(name):
        f = f'{out}/hdr_{name}.png'; pg.screenshot(path=f, clip={'x': 0, 'y': 0, 'width': W, 'height': 64}); return f
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(600)
    if on('ovMorning'): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    adv()
    shots = {'visit': hdr('visit')}
    pg.locator('#cmds .cmd', has_text='移動する').first.tap(); pg.wait_for_timeout(500); shots['map'] = hdr('map')
    pg.screenshot(path=f'{out}/10_map.png')
    pg.locator('#mapPins .mpar[data-pin="1"]').tap(); pg.wait_for_timeout(200); res['card1'] = pg.inner_text('#mapCard')
    pg.tap('#mapList'); pg.wait_for_timeout(300); shots['list'] = hdr('list'); pg.tap('#pickClose'); pg.wait_for_timeout(200)
    pg.tap('#bStatus'); pg.wait_for_timeout(300); shots['status'] = hdr('status')
    pg.evaluate("document.querySelectorAll('.over.on').forEach(e => e.classList.remove('on'))"); pg.wait_for_timeout(200)
    diffs = {}
    base = Image.open(shots['visit']).convert('RGB')
    for k, f in shots.items():
        im = Image.open(f).convert('RGB'); bb = ImageChops.difference(base, im).getbbox(); diffs[k] = bb
    res['header_diff'] = diffs
    # 早朝に家を選ぶ
    pg.evaluate("(() => { const s = window.__AZ.state; VISIT.endDay(s); s.vs.time = 60; AZ.meetOwner(s, 1); window.__AZ.refresh(); })()"); pg.wait_for_timeout(300)
    if on('ovMorning'): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    adv()
    pg.locator('#cmds .cmd', has_text='移動する').first.tap(); pg.wait_for_timeout(500)
    pg.locator('#mapPins .mpin[data-pin="h1"]').tap(); pg.wait_for_timeout(200)
    res['house_early'] = pg.inner_text('#mapCard')
    pg.screenshot(path=f'{out}/11_house_early.png')
    pg.tap('#mapGo'); pg.wait_for_timeout(900); adv()
    res['after_wait'] = pg.evaluate("VISIT.clock(window.__AZ.state.vs.time)") + ' / ' + pg.inner_text('#cmds')[:120]
    # お好み焼きを自分で焼く
    pg.evaluate("(() => { const s = window.__AZ.state; STORY.st(s).done.push('shop1', 'shop2'); s.vs.loc = 'shop'; s.vs.stamina = 50; window.__AZ.refresh(); })()"); pg.wait_for_timeout(300); adv()
    pg.locator('#cmds .cmd', has_text='自分で焼かせて').first.tap(); pg.wait_for_timeout(500)
    res['yaki_on'] = on('ovYaki'); shots2 = {}
    box = pg.locator('#ykCanvas').bounding_box()
    cx, cy = box['x'] + box['width'] * 96 / 200, box['y'] + box['height'] * 62 / 132
    pg.screenshot(path=f'{out}/20_yaki_crepe0.png')
    # v3.7：7工程。札をタップで始め、判定は試験用の口で済ませる（指の動きは test/v37_yaki.py で確かめる）
    for k in range(7):
        pg.evaluate("OKOYAKI._start()"); pg.wait_for_timeout(250)
        if k == 0: pg.screenshot(path=f'{out}/21_yaki_crepe.png')
        pg.evaluate("OKOYAKI._finish(0.85)"); pg.wait_for_timeout(450)
        pg.evaluate("OKOYAKI._next()"); pg.wait_for_timeout(250)
    pg.wait_for_timeout(600)
    res['yaki_result'] = pg.inner_text('#ovYaki .ykwrap')
    pg.screenshot(path=f'{out}/26_yaki_result.png')
    pg.tap('#ykMain'); pg.wait_for_timeout(400); adv()
    res['after_yaki'] = pg.evaluate("[window.__AZ.state.vs.stamina, window.__AZ.state.money]")
    # 電話の夜の帯
    pg.evaluate("(() => { const s = window.__AZ.state; while (s.mode === 'visit') VISIT.endDay(s); })()")
    pg.evaluate("window.__AZ.openPhone()"); pg.wait_for_timeout(600)
    res['phone_hud'] = pg.inner_text('.hud'); res['phone_class'] = pg.evaluate('document.body.className')
    pg.screenshot(path=f'{out}/30_phone.png')
    b.close()
res['errors'] = errors
print(json.dumps(res, ensure_ascii=False, indent=1))
