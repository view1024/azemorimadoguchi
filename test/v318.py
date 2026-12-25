"""v3.18 の確認：会話（自分の言葉・返事の選択肢・反応）、6回目のひと言、つながりの「聞いた話」と読み返し
使い方: python3 -I test/v318.py dist/index.html 出力先 [幅 高さ 文字]"""
import sys, os, json
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
W = int(sys.argv[3]) if len(sys.argv) > 3 else 390; H = int(sys.argv[4]) if len(sys.argv) > 4 else 844; FS = sys.argv[5] if len(sys.argv) > 5 else None
errors = []; res = {}
def drain(pg, shots=None, name=''):
    seen = []
    for i in range(60):
        if pg.evaluate('window.__AZ.msgs') <= 0: break
        nm = pg.evaluate("document.getElementById('msgName').textContent"); tx = pg.evaluate("document.getElementById('msgText').textContent")
        seen.append([nm, tx])
        if shots is not None and nm == '自分' and name not in shots:
            pg.wait_for_timeout(900); pg.screenshot(path=f'{out}/{name}.png'); shots.add(name)
            pg.tap('#msg'); pg.wait_for_timeout(40); continue
        pg.tap('#msg'); pg.wait_for_timeout(30); pg.tap('#msg'); pg.wait_for_timeout(30)
    return seen
def cmd(pg, text):
    btns = pg.locator('#cmds button.cmd')
    for i in range(btns.count()):
        if text in btns.nth(i).inner_text(): t = btns.nth(i).inner_text(); btns.nth(i).tap(); pg.wait_for_timeout(250); return t
    return None
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(900)
    if FS: pg.evaluate(f"localStorage.setItem('azemori-opt', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('azemori-opt')||'{{}}'),{{fs:{FS}}})))"); pg.reload(); pg.wait_for_timeout(900)
    pg.tap('#bNew'); pg.wait_for_timeout(500)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(700)
    if pg.evaluate("document.getElementById('ovMorning').classList.contains('on')"): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    drain(pg)
    # お好み焼き屋へ（9:20）
    pg.evaluate("(()=>{ const S=window.__AZ.state; S.vs.events.practice='skipped'; S.vs.time=200; S.vs.loc='shop'; window.__AZ.refresh(); })()"); pg.wait_for_timeout(400)
    shots = set(); log = []
    for k in range(7):
        label = cmd(pg, 'おばちゃんと話す')
        if not label: break
        seen = drain(pg, shots, '01_me_line')
        chs = pg.locator('#cmds button.cmd.wide')
        rec = {'button': label.replace('\n', ' '), 'lines': len(seen), 'first': seen[0][1][:24] if seen else ''}
        if pg.evaluate("!!(window.STORY.st(window.__AZ.state).pending)"):
            if 'choice' not in shots: pg.screenshot(path=f'{out}/02_choice.png'); shots.add('choice')
            rec['choices'] = [chs.nth(i).inner_text() for i in range(chs.count())]
            chs.first.tap(); pg.wait_for_timeout(250)
            rec['reply'] = drain(pg)
        log.append(rec)
    res['talks'] = log
    pg.screenshot(path=f'{out}/03_after_talks.png')
    # 翌日：お好み焼きを食べたあとに話す → 返事の選択肢（sh088）
    pg.evaluate("window.__AZ.jumpDay(2)"); pg.wait_for_timeout(300)
    if pg.evaluate("document.getElementById('ovMorning').classList.contains('on')"): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    drain(pg)
    pg.evaluate("(()=>{ const S=window.__AZ.state; for (const e of VISIT.pendingEvents(S)) VISIT.skipEvent(S, e.id); S.vs.time=300; S.vs.loc='shop'; VISIT.act(S,'okonomi',null); window.__AZ.refresh(); })()"); pg.wait_for_timeout(300)
    drain(pg)
    cmd(pg, 'おばちゃんと話す'); seen = drain(pg)
    res['choice_talk'] = seen
    chs = pg.locator('#cmds button.cmd.wide')
    res['choices'] = [chs.nth(i).inner_text() for i in range(chs.count())]
    pg.screenshot(path=f'{out}/02_choice.png')
    if chs.count(): chs.nth(1).tap(); pg.wait_for_timeout(300); res['reply'] = drain(pg)
    # つながり → 聞いた話 → 読み返し
    pg.evaluate("window.__AZ.openStatus('ties')"); pg.wait_for_timeout(400)
    res['ties_text'] = pg.evaluate(r"(document.getElementById('stBody').innerText.match(/お好み焼き屋のおばちゃん[^\n]*\n[^\n]*\n[^\n]*/)||[''])[0]")
    pg.screenshot(path=f'{out}/04_ties.png')
    bt = pg.locator('#stBody button', has_text='聞いた話')
    res['heard_buttons'] = bt.count()
    if bt.count():
        bt.first.tap(); pg.wait_for_timeout(300); pg.screenshot(path=f'{out}/05_heard_list.png')
        res['pick_title'] = pg.evaluate("document.querySelector('#pickBody h3').textContent")
        pg.locator('#pickBody .pick').first.tap(); pg.wait_for_timeout(300); pg.screenshot(path=f'{out}/06_reread.png')
        res['reread'] = pg.evaluate("(document.querySelector('#dlg') && document.querySelector('#dlg').innerText || '').slice(0,200)")
    res['errors'] = errors
    print(json.dumps(res, ensure_ascii=False, indent=1))
    b.close()
