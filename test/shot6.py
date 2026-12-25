"""v2.4 の画面確認：話す（章・選択・世間話）→地図の印→つながりの物語→電話→夏のまとめ（この先にある道）→結末を選ぶ→検証ノート
使い方: python3 -I test/shot6.py dist/index.html shots/v6"""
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
    def adv(shot=None, at=0):
        n = 0
        while pg.evaluate('window.__AZ.msgs') > 0 and n < 40:
            if shot and n == at: pg.wait_for_timeout(350); pg.screenshot(path=f'{out}/{shot}.png')
            pg.tap('#msg'); pg.wait_for_timeout(50); pg.tap('#msg'); pg.wait_for_timeout(50); n += 1
        return n
    def cmd(text): pg.locator('#cmds .cmd', has_text=text).first.tap(); pg.wait_for_timeout(350)
    def cmds(): return pg.evaluate("[...document.querySelectorAll('#cmds .cmd')].map(b=>b.innerText.replace(/\\n/g,' / '))")
    def mapgo(label):
        cmd('移動する'); pg.wait_for_timeout(250)
        pg.locator(f'#mapPins .mpin[aria-label="{label}"]').first.tap(); pg.wait_for_timeout(120); pg.tap('#mapGo'); pg.wait_for_timeout(450)
    pg.tap('#bNew'); pg.wait_for_timeout(1000); adv()
    res['home_cmds'] = cmds()
    cmd('移動する'); pg.wait_for_timeout(300); pg.screenshot(path=f'{out}/01_map_marks.png')
    res['map_marks'] = pg.evaluate("[...document.querySelectorAll('#mapPins .mpin')].filter(e=>e.querySelector('.mark')).map(e=>e.getAttribute('aria-label'))")
    pg.tap('#mapClose'); pg.wait_for_timeout(200)
    mapgo('商店'); adv()
    pg.screenshot(path=f'{out}/02_shop_cmds.png')
    cmd('商店のおばあちゃんと話す'); res['chapter_msgs'] = adv('03_chapter', 1)
    cmd('商店のおばあちゃんと話す'); adv('04_chatter', 0)
    # 2日目：父の章（選択肢）
    cmd('今日はここまで'); pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(500)
    pg.tap('#diaryNext'); pg.wait_for_timeout(400)
    if pg.evaluate("document.getElementById('ovGrow').classList.contains('on')"): pg.tap('#growDone')
    pg.wait_for_timeout(900); adv()
    if pg.locator('#cmds .cmd', has_text='出ない').count(): cmd('出ない'); adv()
    cmd('父と話す'); adv()
    pg.screenshot(path=f'{out}/05_choices.png')
    res['choices'] = cmds()
    pg.locator('#cmds .cmd').first.tap(); pg.wait_for_timeout(300); adv()
    res['flags_after_choice'] = pg.evaluate("JSON.stringify(window.__AZ.state.story.flags)")
    pg.tap('#bStatus'); pg.wait_for_timeout(250); pg.locator('#ovStatus .tabs button', has_text='つながり').tap(); pg.wait_for_timeout(250)
    pg.screenshot(path=f'{out}/06_status_story.png')
    pg.locator('#stBody .row2 .pbtn', has_text='読み返す').first.tap(); pg.wait_for_timeout(250)
    pg.locator('#pickBody .pick').first.tap(); pg.wait_for_timeout(250); pg.screenshot(path=f'{out}/07_reread.png')
    pg.tap('#dlgBtns .pbtn'); pg.wait_for_timeout(150); pg.tap('#stClose'); pg.wait_for_timeout(150)
    # 夕方に電話
    pg.evaluate("window.__AZ.state.vs.time=650; window.__AZ.refresh()"); pg.wait_for_timeout(200)
    res['phone_cmd'] = any('家族に電話する' in c for c in cmds())
    cmd('家族に電話する'); adv('08_phone', 1)
    # 残りの日を進める
    for d in range(9):
        if pg.evaluate("window.__AZ.state.visit.day===window.__AZ.state.visit.days"): break
        cmd('今日はここまで'); pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(400)
        pg.tap('#diaryNext'); pg.wait_for_timeout(400)
        if pg.evaluate("document.getElementById('ovGrow').classList.contains('on')"): pg.tap('#growDone')
        pg.wait_for_timeout(700); adv()
        if pg.locator('#cmds .cmd', has_text='出ない').count(): cmd('出ない'); adv()
    cmd('最後の夜へ'); pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(500)
    pg.tap('#planDone'); pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(500)
    pg.tap('#diaryNext'); pg.wait_for_timeout(500)
    pg.screenshot(path=f'{out}/09_summary.png', full_page=True)
    pg.evaluate("document.querySelector('#sumBody').scrollTop=9999"); pg.wait_for_timeout(150); pg.screenshot(path=f'{out}/09b_summary_roads.png')
    res['roads'] = pg.evaluate("document.querySelectorAll('#sumBody .road').length")
    # 結末を選ぶ（テスト用の飛び先）
    pg.evaluate("window.__AZ.debugEnd({coop_end:true, priest_end:true, father_end:true, fam_end:true}, {rep: 85})"); pg.wait_for_timeout(400)
    pg.screenshot(path=f'{out}/10_ending_choice.png')
    res['ending_options'] = pg.evaluate("[...document.querySelectorAll('#sumBody .pick')].map(b=>(b.disabled?'×':'○')+b.querySelector('.l').firstChild.textContent)")
    pg.locator('#sumBody .pick:not([disabled])').first.tap(); pg.wait_for_timeout(200); pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(500)
    pg.screenshot(path=f'{out}/11_ending_result.png')
    res['ending'] = pg.evaluate("window.__AZ.state.ending")
    b.close()
res['errors'] = errors
print(json.dumps(res, ensure_ascii=False, indent=0))
