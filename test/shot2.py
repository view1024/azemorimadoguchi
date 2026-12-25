"""画面の確認（中間提示①）：タイトル→帰省の部→歩く→行動→刈る→絵日記→最後の夜→まとめ
使い方: python3 -I test/shot2.py dist/index.html shots/v2
"""
import sys, os, json, time
from playwright.sync_api import sync_playwright
page_path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
errors = []
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + page_path); pg.wait_for_timeout(1200)
    pg.screenshot(path=f'{out}/01_title.png')
    pg.tap('#bNew'); pg.wait_for_timeout(1500)
    pg.screenshot(path=f'{out}/02_visit.png')
    # 家々（入口）を選んで歩く
    pg.tap('.pin[data-id="houses0"]'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{out}/03_select.png')
    pg.tap('#acts .act.go'); pg.wait_for_timeout(1300)
    pg.screenshot(path=f'{out}/04_arrived.png')
    # 地主を訪ねる
    btn = pg.locator('#acts .act:not([disabled])').first; btn.tap(); pg.wait_for_timeout(500)
    pg.screenshot(path=f'{out}/05_after_act.png')
    # 区画2へ行って刈る（1日目は鎌）
    pg.tap('.pin[data-id="2"]'); pg.wait_for_timeout(150); pg.tap('#acts .act.go'); pg.wait_for_timeout(1300)
    mow = pg.locator('#acts .act', has_text='刈る').first; mow.tap(); pg.wait_for_timeout(500)
    pg.screenshot(path=f'{out}/06_mow.png')
    box = pg.evaluate("(()=>{const r=document.getElementById('mowCanvas').getBoundingClientRect();return [r.width,r.height]})()")
    w,h = box
    for row in range(14):
        y = 140 + row * (h-260)/14
        pg.mouse.move(20, y); pg.mouse.down(); pg.mouse.move(w-20, y, steps=12); pg.mouse.up()
    pg.wait_for_timeout(300)
    pg.screenshot(path=f'{out}/07_mowed.png')
    res['mow_pct'] = pg.inner_text('#mwPct')
    pg.tap('#mwStop'); pg.wait_for_timeout(1500)
    pg.screenshot(path=f'{out}/08_after_mow.png')
    # 今日はここまで → 絵日記
    pg.tap('#bEnd'); pg.wait_for_timeout(200); pg.tap('#dlgBtns .btn.primary'); pg.wait_for_timeout(600)
    pg.screenshot(path=f'{out}/09_diary.png')
    pg.tap('#diaryNext'); pg.wait_for_timeout(1800)
    pg.screenshot(path=f'{out}/10_day2.png')
    res['banner'] = pg.evaluate("document.getElementById('evBanner').classList.contains('on')")
    # 一斉草刈りに出る
    pg.tap('#evBtns .btn.primary'); pg.wait_for_timeout(800)
    pg.screenshot(path=f'{out}/11_gathering.png')
    res['clock_after_gathering'] = pg.inner_text('#tClock')
    # 9日目まで進める
    for d in range(8):
        if pg.evaluate("window.__AZ.state.visit && window.__AZ.state.visit.day===window.__AZ.state.visit.days"): break
        pg.tap('#bEnd'); pg.wait_for_timeout(150); pg.tap('#dlgBtns .btn.primary'); pg.wait_for_timeout(400)
        pg.tap('#diaryNext'); pg.wait_for_timeout(1100)
    res['day'] = pg.evaluate("window.__AZ.state.visit.day")
    pg.tap('#bEnd'); pg.wait_for_timeout(150); pg.tap('#dlgBtns .btn.primary'); pg.wait_for_timeout(500)
    pg.screenshot(path=f'{out}/12_plan.png')
    pg.locator('#planBody .btn.primary').first.tap(); pg.wait_for_timeout(400)
    pg.screenshot(path=f'{out}/13_plan_open.png')
    # 最初の相談に、希望のプランで応える
    seg = pg.locator('#planBody .card .seg button:not([disabled])')
    if seg.count() > 1: seg.nth(1).tap(); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{out}/14_plan_contract.png')
    pg.tap('#planDone'); pg.wait_for_timeout(150); pg.tap('#dlgBtns .btn.primary'); pg.wait_for_timeout(500)
    pg.tap('#diaryNext'); pg.wait_for_timeout(500)
    pg.screenshot(path=f'{out}/15_summary.png')
    res['summary'] = pg.evaluate("document.getElementById('ovSum').classList.contains('on')")
    res['mode'] = pg.evaluate("window.__AZ.state.mode")
    # 再読み込み→つづきから
    pg.reload(); pg.wait_for_timeout(900)
    res['cont_enabled'] = pg.evaluate("!document.getElementById('bCont').disabled")
    b.close()
res['errors'] = errors
print(json.dumps(res, ensure_ascii=False))
