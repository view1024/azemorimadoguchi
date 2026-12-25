"""v3.1 段階1の画面確認：朝のカード／変化を会話の欄に／ボタンの色／地図の時刻と体力・着く時刻・できること／ステータスの行く末
使い方: python3 -I test/v31/shots1.py dist/index.html shots/v31"""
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
    def adv(shot_chg=None):
        n = 0
        while pg.evaluate('window.__AZ.msgs') > 0 and n < 60:
            if shot_chg and pg.evaluate("document.getElementById('msgText').classList.contains('chg')"):
                pg.wait_for_timeout(200); pg.screenshot(path=f'{out}/{shot_chg}.png'); res.setdefault('chg', []).append(pg.inner_text('#msgText')); shot_chg = None
            pg.tap('#msg'); pg.wait_for_timeout(40)
            if on('dlg'): break
            pg.tap('#msg'); pg.wait_for_timeout(40); n += 1
    def cmd(text): pg.locator('#cmds .cmd', has_text=text).first.tap(); pg.wait_for_timeout(350)
    def cmds(): return pg.evaluate("[...document.querySelectorAll('#cmds .cmd')].map(b=>(b.classList.contains('key')?'[緑]':'')+b.innerText.replace(/\\n/g,' / '))")
    def dlg_ok():
        if on('dlg'): pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(400)
    def morning(shot=None):
        pg.wait_for_timeout(700)
        if on('ovMorning'):
            if shot: pg.screenshot(path=f'{out}/{shot}.png')
            pg.tap('#mornGo'); pg.wait_for_timeout(300)
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap()
    morning('01_morning'); adv()
    res['home_cmds'] = cmds(); pg.screenshot(path=f'{out}/02_cmds.png')
    cmd('父と話す'); adv('03_change_line')
    pg.evaluate('window.__AZ.jumpDay(2)'); pg.wait_for_timeout(400); morning('04_morning_d2'); adv()
    res['d2_cmds'] = cmds()
    if pg.locator('#cmds .cmd', has_text='出ない').count(): cmd('出ない'); adv()
    # 地図：時刻と体力・着く時刻・できること
    cmd('移動する'); pg.wait_for_timeout(400)
    res['mini_on'] = on('mini') if False else pg.evaluate("document.getElementById('mini').classList.contains('on')")
    pg.locator('#mapPins .mpin[aria-label="お好み焼き屋"]').first.tap(); pg.wait_for_timeout(200)
    res['map_card'] = pg.inner_text('#mapCard'); pg.screenshot(path=f'{out}/05_map_card.png')
    pg.tap('#mapGo'); pg.wait_for_timeout(500); adv()
    cmd('お好み焼き屋のおばちゃんと話す'); adv('06_after_chapter')
    res['after_cmds'] = cmds()
    if pg.locator('#cmds .cmd.wide').count(): pg.screenshot(path=f'{out}/07_choices.png')
    pg.tap('#bStatus'); pg.wait_for_timeout(400); pg.screenshot(path=f'{out}/08_status_roads.png')
    res['mini_status'] = pg.evaluate("document.getElementById('mini').classList.contains('on')")
    res['errors'] = errors
    print(json.dumps(res, ensure_ascii=False, indent=1))
    b.close()
