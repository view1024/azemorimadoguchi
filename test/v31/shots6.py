"""追補2の画面確認：朝の心の声・今日は休む・絵日記の心の声・夜の獣の知らせ・市役所で駆除の相談
使い方: python3 -I test/v31/shots6.py dist/index.html shots/v31"""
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
            t.append((pg.inner_text('#msgName') + '：' + pg.inner_text('#msgText'))[:70]); pg.tap('#msg'); pg.wait_for_timeout(40)
            if on('dlg'): break
            n += 1
        return t
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(600)
    if on('ovMorning'): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    texts()
    # 区画3にイノシシ、区画1を契約にして、今日を終える（絵日記 → 次の朝）
    pg.evaluate("(() => { const s = window.__AZ.state; const b = AZ.parcel(s, 3); b.boar = 1; b.beast = 'boar'; const q = AZ.parcel(s, 1); q.status = 'contract'; q.plan = 'cut'; window.__AZ.refresh(); })()"); pg.wait_for_timeout(400)
    for k in range(6):
        if on('ovDiary'): break
        if on('dlg'): pg.locator('#dlgBtns .pbtn').last.tap(); pg.wait_for_timeout(600); continue
        texts()
        if pg.locator('#cmds .cmd', has_text='今日はここまで').count(): pg.locator('#cmds .cmd', has_text='今日はここまで').first.tap(); pg.wait_for_timeout(600)
        elif pg.locator('#cmds .cmd', has_text='出ない').count(): pg.locator('#cmds .cmd', has_text='出ない').first.tap(); pg.wait_for_timeout(600)
    res['diary'] = pg.inner_text('#diaryBody')[:200] if on('ovDiary') else 'no diary'
    pg.tap('#diaryNext'); pg.wait_for_timeout(1400)
    res['morning'] = pg.inner_text('#mornBody') if on('ovMorning') else 'no morning'
    res['rest_btn'] = pg.is_visible('#mornRest')
    pg.screenshot(path=f'{out}/61_morning.png')
    pg.tap('#mornGo'); pg.wait_for_timeout(500)
    res['night_news'] = texts()
    # 2日目を終えて、3日目の朝に「休む」
    for k in range(10):
        if on('ovDiary'): break
        if on('dlg'): pg.locator('#dlgBtns .pbtn').last.tap(); pg.wait_for_timeout(600); continue
        texts()
        if pg.locator('#cmds .cmd', has_text='今日はここまで').count(): pg.locator('#cmds .cmd', has_text='今日はここまで').first.tap(); pg.wait_for_timeout(600)
        elif pg.locator('#cmds .cmd', has_text='出ない').count(): pg.locator('#cmds .cmd', has_text='出ない').first.tap(); pg.wait_for_timeout(600)
    pg.tap('#diaryNext'); pg.wait_for_timeout(1400)
    if on('ovMorning'):
        pg.tap('#mornRest'); pg.wait_for_timeout(300)
        if on('dlg'): pg.locator('#dlgBtns .pbtn.primary').tap(); pg.wait_for_timeout(500)
    res['rest_texts'] = texts(); pg.wait_for_timeout(1000)
    res['rest_diary'] = pg.inner_text('#diaryBody')[:200] if on('ovDiary') else 'no diary'
    pg.screenshot(path=f'{out}/62_rest_diary.png')
    res['errors'] = errors
    print(json.dumps(res, ensure_ascii=False, indent=1))
    b.close()
