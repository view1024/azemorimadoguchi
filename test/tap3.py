"""サクセス型の画面のタップ反応時間（CPUを4倍遅くして測る）"""
import sys, os, json, time
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    cdp = ctx.new_cdp_session(pg); cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    pg.goto('file://' + path); pg.wait_for_timeout(2500)
    def m(name, act, cond):
        t = time.time(); act(); pg.wait_for_function(cond, timeout=20000); res[name] = round((time.time() - t) * 1000)
    m('start_ms', lambda: pg.tap('#bNew'), "document.getElementById('visit').classList.contains('on') && !document.getElementById('veil').classList.contains('on')")
    m('msg_skip_ms', lambda: pg.tap('#msg'), "document.getElementById('msgText').textContent.length > 20")
    while pg.evaluate('window.__AZ.msgs') > 0: pg.tap('#msg'); pg.wait_for_timeout(80); pg.tap('#msg'); pg.wait_for_timeout(80)
    m('open_move_ms', lambda: pg.locator('#cmds .cmd', has_text='移動する').first.tap(), "document.getElementById('ovPick').classList.contains('on')")
    m('move_ms', lambda: pg.locator('#pickBody .pick', has_text='入口の家々').first.tap(), "document.getElementById('placeChip').textContent.startsWith('入口の家々')")
    pg.wait_for_timeout(300)
    m('open_pick_ms', lambda: pg.locator('#cmds .cmd', has_text='訪ねる').first.tap(), "document.getElementById('ovPick').classList.contains('on')")
    m('act_ms', lambda: pg.locator('#pickBody .pick').first.tap(), "window.__AZ.msgs > 0")
    m('msg_next_ms', lambda: (pg.tap('#msg'), pg.tap('#msg')), "window.__AZ.msgs === 1")
    while pg.evaluate('window.__AZ.msgs') > 0: pg.tap('#msg'); pg.wait_for_timeout(80); pg.tap('#msg'); pg.wait_for_timeout(80)
    m('end_day_dialog_ms', lambda: pg.locator('#cmds .cmd', has_text='今日はここまで').first.tap(), "document.getElementById('dlg').classList.contains('on')")
    m('diary_ms', lambda: pg.tap('#dlgBtns .btn.primary'), "document.getElementById('ovDiary').classList.contains('on')")
    m('next_day_ms', lambda: pg.tap('#diaryNext'), "!document.getElementById('veil').classList.contains('on') && document.getElementById('tClock').textContent.includes('6:00')")
    b.close()
res['errors'] = errs
print(json.dumps(res, ensure_ascii=False))
