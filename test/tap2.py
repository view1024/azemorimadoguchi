"""タップの反応時間（スマホ相当：CPUを4倍遅くして測る）
使い方: python3 -I test/tap2.py dist/index.html
"""
import sys, os, json, time
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1])
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    cdp = ctx.new_cdp_session(pg); cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    pg.goto('file://' + path); pg.wait_for_timeout(2500)
    def measure(name, action, cond):
        t = time.time(); action(); pg.wait_for_function(cond, timeout=20000); res[name] = round((time.time() - t) * 1000)
    measure('start_ms', lambda: pg.tap('#bNew'), "document.getElementById('visit').classList.contains('on') && !document.getElementById('veil').classList.contains('on')")
    pg.wait_for_timeout(800)
    measure('select_pin_ms', lambda: pg.tap('.pin[data-id="houses0"]'), "document.getElementById('shTitle').textContent==='入口の家々'")
    measure('walk_tap_ms', lambda: pg.tap('#acts .act.go'), "document.getElementById('tClock').textContent==='13:10'")
    pg.wait_for_timeout(1500)
    measure('act_ms', lambda: pg.locator('#acts .act:not([disabled])').first.tap(), "document.getElementById('tClock').textContent==='13:40'")
    pg.wait_for_timeout(500)
    measure('end_day_dialog_ms', lambda: pg.tap('#bEnd'), "document.getElementById('dlg').classList.contains('on')")
    measure('diary_ms', lambda: pg.tap('#dlgBtns .btn.primary'), "document.getElementById('ovDiary').classList.contains('on')")
    measure('next_day_ms', lambda: pg.tap('#diaryNext'), "!document.getElementById('veil').classList.contains('on') && document.getElementById('tClock').textContent==='6:00'")
    b.close()
res['errors'] = errs
print(json.dumps(res, ensure_ascii=False))
