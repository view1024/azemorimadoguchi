"""v3 の通し確認：はじめから結末まで画面で進める（帰省の中は試験用の入口で早送り。電話の夜はタップで進める）
使い方: python3 -I test/v3/full.py dist/index.html shots/v3full [go|skip]"""
import sys, os, json
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
GO = (sys.argv[3] if len(sys.argv) > 3 else 'go') == 'go'
errors = []; res = {'phones': 0, 'visits': [], 'yamaba': []}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(1200)
    def on(id): return pg.evaluate(f"document.getElementById('{id}').classList.contains('on')")
    def adv():
        n = 0
        while pg.evaluate('window.__AZ.msgs') > 0 and n < 80:
            pg.tap('#msg'); pg.wait_for_timeout(30)
            if on('dlg'): break
            pg.tap('#msg'); pg.wait_for_timeout(30); n += 1
    def morning():
        pg.wait_for_timeout(600)
        if on('ovMorning'): pg.tap('#mornGo'); pg.wait_for_timeout(250)
    def cmd(text): pg.locator('#cmds .cmd', has_text=text).first.tap(); pg.wait_for_timeout(350)
    def mapgo(label):
        cmd('移動する'); pg.wait_for_timeout(300)
        pg.locator(f'#mapPins .mpin[aria-label="{label}"], #mapPins .mpar[aria-label^="{label}（"]').first.tap(); pg.wait_for_timeout(120); pg.tap('#mapGo'); pg.wait_for_timeout(500)
    def yamaba(day, shot):
        pg.evaluate(f'window.__AZ.jumpDay({day})'); pg.wait_for_timeout(300); adv()
        y = pg.evaluate('(() => { const s = window.__AZ.state; const y = VISIT.yamabaToday(s); return y ? [y.pid, AZ.def(y.pid).name] : null; })()')
        if not y: return
        for _ in range(3):
            if pg.locator('#cmds .cmd', has_text='出ない').count(): cmd('出ない'); adv()
        mapgo(y[1]); adv()
        for _ in range(3):
            if pg.locator('#cmds .cmd', has_text='出ない').count(): cmd('出ない'); adv()
        cmd('山場'); pg.wait_for_timeout(800)
        pg.screenshot(path=f'{out}/{shot}_scene.png')
        pg.evaluate('MOWSIM.autoPlay(MOWER._state(), 400); MOWER._end(false)'); pg.wait_for_timeout(2300)
        pg.screenshot(path=f'{out}/{shot}_result.png')
        res['yamaba'].append(pg.inner_text('#mwRGrade'))
        pg.tap('#mwROk'); pg.wait_for_timeout(300); adv()
    def phone(k):
        for _ in range(40):
            if not on('ovPhone'): return
            btns = pg.evaluate("[...document.querySelectorAll('#phFoot .pbtn')].map(b=>b.innerText)")
            if any('帰らない' in x for x in btns):
                (pg.locator('#phFoot .pbtn').last if GO else pg.locator('#phFoot .pbtn', has_text='帰らない').first).tap()
            elif pg.locator('#phPlans .pbtn').count() and not pg.locator('#phPlans .pbtn.on').count(): pg.locator('#phPlans .pbtn').nth(1).tap()
            elif pg.locator('#phFoot .pbtn.primary').count(): pg.locator('#phFoot .pbtn.primary').first.tap()
            else: pg.locator('#phFoot .pbtn:not(.dim)').first.tap()
            pg.wait_for_timeout(350)
    pg.tap('#bNew'); pg.wait_for_timeout(500)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(150); pg.locator('#phFoot .pbtn').first.tap()
    morning(); adv()
    for step in range(12):
        mode = pg.evaluate('window.__AZ.state.mode')
        if mode == 'visit':
            vid = pg.evaluate('window.__AZ.state.visit.id'); res['visits'].append(vid)
            if vid == 'newyear': yamaba(3, 'ny')
            if vid == 'gw': yamaba(3, 'gw')
            if vid == 'summer2': yamaba(2, 's2')
            for _ in range(3):
                if on('dlg'): pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(500)
                if on('ovDiary'): pg.tap('#diaryNext'); pg.wait_for_timeout(900)
                morning(); adv()
            # v3.3：最終日は画面から「帰りの支度」を押して、絵日記を通して帰る（早送りで飛ばさない）
            if pg.evaluate('window.__AZ.state.mode') == 'visit':
                pg.evaluate('window.__AZ.jumpDay(window.__AZ.state.visit.days)'); pg.wait_for_timeout(400); morning(); adv()
                for _ in range(8):
                    if pg.evaluate('window.__AZ.state.mode') != 'visit' and not on('ovDiary') and not on('ovGrow'): break
                    if on('dlg'): pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(700); continue
                    if on('ovDiary'): pg.tap('#diaryNext'); pg.wait_for_timeout(900); continue
                    if on('ovGrow'): pg.tap('#growDone'); pg.wait_for_timeout(700); continue
                    adv()
                    loc = pg.locator('#cmds .cmd', has_text='帰りの支度')
                    if not loc.count(): loc = pg.locator('#cmds .cmd', has_text='縁側へ')
                    if not loc.count(): loc = pg.locator('#cmds .cmd', has_text='出ない')
                    if loc.count(): loc.first.tap(); pg.wait_for_timeout(600)
                res.setdefault('lastday', []).append(vid + ':' + pg.evaluate('window.__AZ.state.mode'))
            if pg.evaluate('window.__AZ.state.mode') == 'visit': pg.evaluate('window.__AZ.finishVisit()'); pg.wait_for_timeout(600)
            if vid == 'summer2': break
            pg.screenshot(path=f'{out}/end_{vid}.png')
            pg.tap('#sumNew'); pg.wait_for_timeout(900)
        if on('ovPhone'):
            res['phones'] += 1; pg.screenshot(path=f'{out}/phone_{res["phones"]}.png'); phone(res['phones']); pg.wait_for_timeout(900)
            morning(); adv()
        if pg.evaluate('window.__AZ.state.mode') == 'end': break
    pg.wait_for_timeout(600)
    pg.screenshot(path=f'{out}/ending_choose.png')
    res['ending_opts'] = pg.evaluate("[...document.querySelectorAll('#sumBody .pick')].map(b=>(b.disabled?'×':'○')+b.innerText.split('\\n')[0])")
    btn = pg.locator('#sumBody .pick:not([disabled])').first
    if btn.count():   # 「続けられなくなる」は途中で決まる結末なので、選ぶ画面がない
        btn.tap(); pg.wait_for_timeout(300); pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(700)
    else: res['forced_ending'] = True
    pg.screenshot(path=f'{out}/ending_result.png', full_page=False)
    res['ending'] = pg.evaluate('window.__AZ.state.ending')
    # タイトルへ戻って、見た結末が出るか
    pg.tap('#sumTitle'); pg.wait_for_timeout(800); res['title_seen'] = pg.inner_text('#titleSeen')
    res['errors'] = errors
    print(json.dumps(res, ensure_ascii=False, indent=1))
    b.close()
