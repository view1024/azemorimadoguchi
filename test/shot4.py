"""サクセス型の画面の確認：タイトル→会話→移動→訪ねる→刈る→絵日記→一斉草刈り→最後の夜→まとめ
使い方: python3 -I test/shot3.py dist/index.html shots/v3
"""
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
    def adv(shot=None):
        n = 0
        while pg.evaluate('window.__AZ.msgs') > 0 and n < 30:
            if shot and n == 0: pg.wait_for_timeout(350); pg.screenshot(path=f'{out}/{shot}.png')
            pg.tap('#msg'); pg.wait_for_timeout(60); pg.tap('#msg'); pg.wait_for_timeout(60); n += 1
        return n
    def cmd(text):
        pg.locator('#cmds .cmd', has_text=text).first.tap(); pg.wait_for_timeout(350)
    def pick(text):
        pg.locator('#pickBody .pick', has_text=text).first.tap(); pg.wait_for_timeout(450)
    pg.screenshot(path=f'{out}/01_title.png')
    pg.tap('#bNew'); pg.wait_for_timeout(1000)
    res['arrive_msgs'] = adv('02_arrive')
    pg.screenshot(path=f'{out}/03_home_idle.png')
    cmd('移動する'); pg.screenshot(path=f'{out}/04_move.png'); pick('入口の家々')
    pg.screenshot(path=f'{out}/05_houses.png')
    cmd('訪ねる'); pg.screenshot(path=f'{out}/06_pick_owner.png'); pg.locator('#pickBody .pick').first.tap(); pg.wait_for_timeout(500)
    res['meet_msgs'] = adv('07_meet')
    cmd('移動する'); pick('県道ぞいの畑'); pg.screenshot(path=f'{out}/08_field.png')
    pg.tap('#bStatus'); pg.wait_for_timeout(300); pg.screenshot(path=f'{out}/08b_status_me.png')
    pg.locator('#ovStatus .tabs button', has_text='つながり').tap(); pg.wait_for_timeout(250); pg.screenshot(path=f'{out}/08c_status_ties.png')
    pg.locator('#ovStatus .tabs button', has_text='田んぼ').tap(); pg.wait_for_timeout(250); pg.screenshot(path=f'{out}/08d_status_fields.png')
    pg.tap('#stClose'); pg.wait_for_timeout(200)
    cmd('刈る'); pg.wait_for_timeout(700)
    pg.screenshot(path=f'{out}/08e_mow_start.png')
    w, h = pg.evaluate("(()=>{const r=document.getElementById('mowCanvas').getBoundingClientRect();return [r.width,r.height]})()")
    cx, cy = w / 2, h / 2
    def hold(dx, dy, ms):
        pg.mouse.move(cx, cy); pg.mouse.down(); pg.mouse.move(cx + dx, cy + dy, steps=4); pg.wait_for_timeout(ms); pg.mouse.up()
    hold(60, 0, 1500); hold(0, -60, 500); hold(-60, 0, 1200)
    pg.mouse.move(cx, cy); pg.mouse.down(); pg.mouse.move(cx + 40, cy - 30, steps=3); pg.wait_for_timeout(500)
    pg.screenshot(path=f'{out}/08f_mow_mid.png')
    pg.mouse.up()
    res['mow_state'] = pg.evaluate("(()=>{const F=MOWER._state();return {cut:F.cutN,total:F.total,x:F.px,y:F.py}})()")
    pg.tap('#mwStop'); pg.wait_for_timeout(500)
    pg.screenshot(path=f'{out}/08g_mow_result.png')
    pg.tap('#mwROk'); pg.wait_for_timeout(500)
    res['mow_msgs'] = adv('09_after_mow')
    cmd('移動する'); pick('商店'); cmd('聞き込む'); pg.locator('#pickBody .pick').first.tap(); pg.wait_for_timeout(400)
    adv('10_inquire')
    cmd('今日はここまで'); pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(600)
    pg.screenshot(path=f'{out}/11_diary.png')
    pg.tap('#diaryNext'); pg.wait_for_timeout(1000)
    adv('12_day2_morning')
    pg.screenshot(path=f'{out}/13_event_cmds.png')
    cmd('一斉草刈りに出る'); pg.wait_for_timeout(400)
    res['gathering_msgs'] = adv('14_gathering')
    res['clock'] = pg.inner_text('#tClock')
    for d in range(8):
        if pg.evaluate("window.__AZ.state.visit.day===window.__AZ.state.visit.days"): break
        adv()
        cmd('今日はここまで'); pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(400)
        pg.tap('#diaryNext'); pg.wait_for_timeout(800)
        adv()
        # 出来事の知らせのときは「出ない」
        if pg.locator('#cmds .cmd', has_text='出ない').count(): cmd('出ない'); adv()
    res['day'] = pg.evaluate("window.__AZ.state.visit.day")
    adv(); cmd('最後の夜へ'); pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(500)
    pg.locator('#planBody .pbtn.primary').first.tap(); pg.wait_for_timeout(300)
    seg = pg.locator('#planBody .card .seg .pbtn:not([disabled])')
    if seg.count() > 1: seg.nth(1).tap(); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{out}/15_plan.png')
    pg.tap('#planDone'); pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(500)
    pg.tap('#diaryNext'); pg.wait_for_timeout(500)
    pg.screenshot(path=f'{out}/16_summary.png')
    res['summary'] = pg.evaluate("document.getElementById('ovSum').classList.contains('on')")
    b.close()
res['errors'] = errors
print(json.dumps(res, ensure_ascii=False))
