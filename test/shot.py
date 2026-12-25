"""画面の確認：タイトル・本編・結末をスマホの大きさで撮影し、コンソールのエラーを集める
使い方: python3 -I test/shot.py <dist/index.html> <出力フォルダ>
"""
import sys, os, json
from playwright.sync_api import sync_playwright

page_path = os.path.abspath(sys.argv[1])
out = sys.argv[2]
os.makedirs(out, exist_ok=True)
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + page_path)
    pg.wait_for_timeout(1200)
    pg.screenshot(path=f'{out}/1_title.png')
    pg.click('#bNew')
    pg.wait_for_timeout(600)
    pg.screenshot(path=f'{out}/2_main.png')
    # 半月を進める（確認ダイアログ）
    pg.click('#bNext'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{out}/3_dialog.png')
    pg.click('#dlgBtns .btn.primary'); pg.wait_for_timeout(300)
    # 家ボタン→タイトル→つづきから で同じターン
    turn_before = pg.evaluate('window.__AZ.state.turn')
    pg.click('#bHome'); pg.wait_for_timeout(200)
    cont_enabled = pg.evaluate('!document.getElementById("bCont").disabled')
    pg.reload(); pg.wait_for_timeout(800)
    pg.click('#bCont'); pg.wait_for_timeout(300)
    turn_after = pg.evaluate('window.__AZ.state.turn')
    # 最後まで進めて結末
    for _ in range(30):
        if pg.evaluate('window.__AZ.state.over'): break
        pg.click('#bNext'); pg.wait_for_timeout(60)
        pg.click('#dlgBtns .btn.primary'); pg.wait_for_timeout(60)
    pg.wait_for_timeout(300)
    pg.screenshot(path=f'{out}/4_ending.png')
    ending_on = pg.evaluate('document.getElementById("ending").classList.contains("on")')
    b.close()
print(json.dumps({'errors': errors, 'resume_same_turn': turn_before == turn_after, 'turn': turn_after, 'continue_enabled': cont_enabled, 'ending_shown': ending_on}, ensure_ascii=False))
