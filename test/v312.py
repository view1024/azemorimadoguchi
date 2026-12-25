"""v3 の画面確認：はじまり→朝のカード→練習の草刈り→絵日記と成長→山場→ステータス→帰省の終わり→電話の夜①②→年末年始
使い方: python3 -I test/v3/shots.py dist/index.html shots/v3"""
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
    def adv(shot=None, at=0):
        n = 0
        while pg.evaluate('window.__AZ.msgs') > 0 and n < 60:
            if shot and n == at: pg.wait_for_timeout(500); pg.screenshot(path=f'{out}/{shot}.png')
            pg.tap('#msg'); pg.wait_for_timeout(40)
            if on('dlg'): break
            pg.tap('#msg'); pg.wait_for_timeout(40); n += 1
        return n
    def cmd(text): pg.locator('#cmds .cmd', has_text=text).first.tap(); pg.wait_for_timeout(350)
    def cmds(): return pg.evaluate("[...document.querySelectorAll('#cmds .cmd')].map(b=>b.innerText.replace(/\\n/g,' / '))")
    def dlg_ok():
        if on('dlg'): pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(400)
    def mapgo(label):
        cmd('移動する'); pg.wait_for_timeout(300)
        pg.locator(f'#mapPins .mpin[aria-label="{label}"], #mapPins .mpar[aria-label^="{label}（"]').first.tap(); pg.wait_for_timeout(120); pg.tap('#mapGo'); pg.wait_for_timeout(500)
    def morning(shot=None):
        pg.wait_for_timeout(700)
        if on('ovMorning'):
            if shot: pg.screenshot(path=f'{out}/{shot}.png')
            pg.tap('#mornGo'); pg.wait_for_timeout(300)
    def endday(shot=None):
        cmd('今日はここまで' if pg.locator('#cmds .cmd', has_text='今日はここまで').count() else '帰りの支度'); dlg_ok(); pg.wait_for_timeout(500)
        if shot: pg.screenshot(path=f'{out}/{shot}.png')
        pg.tap('#diaryNext'); pg.wait_for_timeout(300)
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap()
    morning(); adv()
    pg.evaluate('window.__AZ.jumpDay(2)'); pg.wait_for_timeout(400); adv()
    if pg.locator('#cmds .cmd', has_text='一斉草刈り').count(): cmd('一斉草刈り'); adv()
    res['day2_cmds'] = cmds(); pg.screenshot(path=f'{out}/01_day2_cmds.png')
    cmd('父の頼み'); dlg_ok(); pg.wait_for_timeout(700)
    res['ura_open'] = on('mow'); res['ura_name'] = pg.evaluate("document.querySelector('#mow') && document.querySelector('#mow').innerText.slice(0,60)")
    res['ura_stones'] = pg.evaluate("(()=>{const F=MOWER._state();let n=0;for(const v of F.stone)n+=v;return n})()")
    pg.screenshot(path=f'{out}/02_ura_scene.png')
    pg.evaluate('MOWSIM.autoPlay(MOWER._state(), 300); MOWER._end(false)'); pg.wait_for_timeout(2300)
    pg.screenshot(path=f'{out}/03_ura_result.png')
    pg.tap('#mwROk'); pg.wait_for_timeout(400)
    lines = []
    for _ in range(12):
        if pg.evaluate('window.__AZ.msgs') <= 0 and not pg.inner_text('#msg').strip(): break
        lines.append(pg.inner_text('#msg').replace('\n', ' ')); pg.tap('#msg'); pg.wait_for_timeout(120)
        if on('dlg'): break
    res['ura_lines'] = lines[:4]
    # 4日目の朝（山場の日）：父の麦茶
    pg.evaluate('window.__AZ.jumpDay(3)'); pg.wait_for_timeout(400); adv()
    endday(); morning()
    pg.wait_for_timeout(300); pg.screenshot(path=f'{out}/04_barley_morning.png')
    lines = []
    for _ in range(14):
        lines.append(pg.inner_text('#msg').replace('\n', ' '))
        if '気張りんさい' in lines[-1] and '▼' in lines[-1]: pg.screenshot(path=f'{out}/04_barley_morning.png')
        pg.tap('#msg'); pg.wait_for_timeout(150)
    res['day4_lines'] = [l for i, l in enumerate(lines) if i == len(lines) - 1 or not lines[i + 1].startswith(l.rstrip(' ▼'))]
    res['barley'] = pg.evaluate('VISIT.barleyDay(window.__AZ.state)')
    # 電話の夜①で決めて、帰らずに電話の夜②へ
    pg.evaluate('window.__AZ.finishVisit()'); pg.wait_for_timeout(600)
    pg.tap('#sumNew'); pg.wait_for_timeout(900)
    def phone_night(prefix, go=True, shots=6):
        k = 0
        for _ in range(30):
            if not on('ovPhone'): break
            btns = pg.evaluate("[...document.querySelectorAll('#phFoot .pbtn')].map(b=>b.innerText)")
            if k < shots: pg.screenshot(path=f'{out}/{prefix}_{k}.png')
            rv = pg.evaluate("[...document.querySelectorAll('#phBody .case.review .x')].map(e=>e.innerText)")
            if rv and not res.get('review'): res['review'] = rv; pg.screenshot(path=f'{out}/06_phone_review.png')
            k += 1
            if any('帰る' in x for x in btns) and any('帰らない' in x for x in btns):
                pg.locator('#phFoot .pbtn', has_text='帰る').last.tap() if go else pg.locator('#phFoot .pbtn', has_text='帰らない').first.tap()
            elif pg.locator('#phPlans .pbtn').count() and not pg.locator('#phPlans .pbtn.on').count(): pg.locator('#phPlans .pbtn').nth(1).tap()
            elif pg.locator('#phFoot .pbtn.primary').count(): pg.locator('#phFoot .pbtn.primary').first.tap()
            else: pg.locator('#phFoot .pbtn:not(.dim)').first.tap()
            pg.wait_for_timeout(500)
    phone_night('05_phone1', go=False, shots=0)
    pg.wait_for_timeout(900)
    res['mode2'] = pg.evaluate('window.__AZ.state.mode')
    res['errors'] = errors
    print(json.dumps(res, ensure_ascii=False, indent=1))
    b.close()
