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
    # はじまり
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.screenshot(path=f'{out}/00_opening.png')
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap()
    morning('01_morning_day1'); adv('02_arrive', 0)
    res['day1_cmds'] = cmds()
    pg.screenshot(path=f'{out}/03_home_cmds.png')
    # 夕方の練習
    cmd('父と家の前の田を刈る'); dlg_ok(); pg.wait_for_timeout(600)
    res['practice_open'] = on('mow')
    pg.screenshot(path=f'{out}/04_practice.png')
    pg.evaluate('MOWSIM.autoPlay(MOWER._state(), 200); MOWER._end(false)'); pg.wait_for_timeout(2300)
    pg.screenshot(path=f'{out}/05_practice_result.png')
    pg.tap('#mwROk'); pg.wait_for_timeout(400); adv()
    endday('06_diary_grow')
    morning('07_morning_day2'); adv()
    res['day2_cmds'] = cmds()
    if pg.locator('#cmds .cmd', has_text='一斉草刈り').count(): cmd('一斉草刈り'); adv()
    mapgo('お好み焼き屋'); adv()
    cmd('お好み焼き屋のおばちゃんと話す'); adv('08_chapter', 1)
    # 4日目：山場
    pg.evaluate('window.__AZ.jumpDay(4)'); pg.wait_for_timeout(400); adv()
    mapgo('段々の三枚田'); adv()
    res['yamaba_cmds'] = cmds()
    pg.screenshot(path=f'{out}/09_yamaba_cmds.png')
    pg.evaluate('window.__AZ.state.vs.stamina = 200')   # v3.11：鎌の山場は体力を使い切るので、このあとの画面を撮るために多めにしておく
    cmd('山場'); pg.wait_for_timeout(700)
    pg.screenshot(path=f'{out}/10_yamaba_scene.png')
    pg.evaluate('MOWSIM.autoPlay(MOWER._state(), 300); MOWER._end(false)'); pg.wait_for_timeout(600)
    pg.screenshot(path=f'{out}/11_yamaba_result.png')
    res['grade'] = pg.inner_text('#mwRGrade'); res['grade_line'] = pg.inner_text('#mwRNote')
    pg.tap('#mwROk'); pg.wait_for_timeout(400); adv('12_owner_line', 0)
    if pg.evaluate("document.getElementById('dlg').classList.contains('on')"):   # v3.11：体力が尽きたときの確かめ
        res['dlg'] = pg.inner_text('#dlgMsg'); print('DLG', res['dlg'].replace('\n', ' '), pg.evaluate("[...document.querySelectorAll('#dlgBtns .pbtn')].map(b=>b.innerText)")); pg.locator('#dlgBtns .pbtn').first.tap(); pg.wait_for_timeout(400); adv()
    # ステータス
    pg.tap('#bStatus'); pg.wait_for_timeout(400); pg.screenshot(path=f'{out}/13_status_roads.png')
    pg.locator('#ovStatus .tabs button[data-tab="ties"]').tap(); pg.wait_for_timeout(300); pg.screenshot(path=f'{out}/14_status_ties.png')
    pg.tap('#stClose'); pg.wait_for_timeout(200)
    # 帰省の終わり → 電話の夜
    pg.evaluate('window.__AZ.finishVisit()'); pg.wait_for_timeout(600)
    pg.screenshot(path=f'{out}/15_visit_end.png')
    pg.tap('#sumNew'); pg.wait_for_timeout(900)
    pg.screenshot(path=f'{out}/16_phone_scene.png')
    def phone_night(prefix, go=True):
        k = 0
        for _ in range(30):
            if not on('ovPhone'): break
            btns = pg.evaluate("[...document.querySelectorAll('#phFoot .pbtn')].map(b=>b.innerText)")
            if k < 6: pg.screenshot(path=f'{out}/{prefix}_{k}.png')
            k += 1
            if any('帰る' in x for x in btns) and any('帰らない' in x for x in btns):
                pg.locator('#phFoot .pbtn', has_text='帰る' if go else '帰らない').last.tap() if go else pg.locator('#phFoot .pbtn', has_text='帰らない').first.tap()
            elif pg.locator('#phPlans .pbtn').count() and not pg.locator('#phPlans .pbtn.on').count(): pg.locator('#phPlans .pbtn').nth(1).tap()
            elif pg.locator('#phFoot .pbtn.primary').count(): pg.locator('#phFoot .pbtn.primary').first.tap()
            else: pg.locator('#phFoot .pbtn:not(.dim)').first.tap()
            pg.wait_for_timeout(500)
    phone_night('17_phone1')
    phone_night('18_phone2', go=True)
    pg.wait_for_timeout(800)
    res['mode_after'] = pg.evaluate('window.__AZ.state.mode'); res['visit'] = pg.evaluate('window.__AZ.state.visit && window.__AZ.state.visit.id')
    morning('19_morning_newyear'); adv()
    pg.screenshot(path=f'{out}/20_newyear.png')
    res['errors'] = errors
    print(json.dumps(res, ensure_ascii=False, indent=1))
    b.close()
