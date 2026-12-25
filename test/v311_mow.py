"""v3.11 草刈りの場面：道具の差・持ち替え・きわ・勢い・1列すっきり・矢印・締めくくり"""
import os, sys
os.makedirs('/tmp/v311', exist_ok=True)
from playwright.sync_api import sync_playwright
G = """{ tool: 'cutter', stage: 'old', skillLv: 0, kama: { min: 300, sharp: 100, wear: 0.5 }, cutter: { min: 150, sharp: 100, wear: 0.25, fuel: 160, tank: 160, fills: 2, kind: 'old', parts: [], width: 1.2 / 1.1, speed: 2.6 / 2.4, slope: null } }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2).new_page()
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + os.path.abspath('dist/index.html')); pg.wait_for_timeout(900)
    pg.evaluate("localStorage.setItem('azemori-mowtip','1'); localStorage.setItem('azemori-lasttool', JSON.stringify({ st: 'rent', p: { r: 1.1, sp: 2.4 } }))")
    pg.evaluate(f"() => MOWER.open({{ name: '段々の三枚田', pid: 7, size: 'M', grass: 70, season: 'summer', sound: 0, terrace: false, baseMin: 150, tool: 'cutter', gear: {G}, maxMin: 600, stamina: 100, stCost: 10, vendorCost: 0, onDone: () => {{}} }})")
    pg.wait_for_timeout(1200); news = pg.inner_text('#mwFlash'); print('news:', news)
    if '倍' not in news: errs.append('新しい道具の差が出ない')
    pg.screenshot(path='/tmp/v311/m0.png')
    # 水路ぎわ（きわ）を刈払機で進む → 合図
    pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(1400); pg.keyboard.up('ArrowRight')
    print('hint:', pg.inner_text('#mwFlash'), 'pulse', pg.evaluate("document.getElementById('mwSwap').className"))
    pg.screenshot(path='/tmp/v311/m1.png')
    sw = pg.inner_text('#mwSwap'); u0 = pg.evaluate('MOWER._state().swaps')
    pg.click('#mwSwap'); pg.wait_for_timeout(200)
    print('swap label', sw.replace('\n', ''), '->', pg.evaluate('MOWER._state().cur'), 'swaps', pg.evaluate('MOWER._state().swaps'))
    if pg.evaluate('MOWER._state().cur') != 'kama': errs.append('鎌に持ち替えられない')
    pg.click('#mwSwap'); pg.wait_for_timeout(200)
    if pg.evaluate('MOWER._state().cur') != 'cutter': errs.append('刈払機に戻せない')
    # 斜めに倒しても横にまっすぐ進む
    y0 = pg.evaluate('MOWER._state().py'); pg.keyboard.down('ArrowUp'); pg.wait_for_timeout(500); pg.keyboard.up('ArrowUp')
    pg.evaluate("() => { const F = MOWER._state(); for (let y = F.rows - 3; y >= 0; y--) for (let x = 0; x < F.cols; x++) { const i = y * F.cols + x; if (y > 3 && !F.stone[i]) { F.cut[i] = 1; } } let n = 0; for (let i = 0; i < F.cut.length; i++) if (F.cut[i] && F.type[i] !== 1) n++; F.cutN = n; }")
    pg.wait_for_timeout(100)
    pg.keyboard.down('ArrowLeft'); pg.wait_for_timeout(900)
    flow = pg.evaluate('MOWER._state().flow'); pg.screenshot(path='/tmp/v311/m2.png'); pg.keyboard.up('ArrowLeft')
    print('flow', round(flow, 2), 'rowsDone', pg.evaluate('[...MOWER._state().rowDone].filter(Boolean).length'), 'ratio', pg.evaluate('MOWER._state().cutN / MOWER._state().total'))
    pg.wait_for_timeout(3500); pg.screenshot(path='/tmp/v311/m3_arrow.png')
    fps = pg.evaluate("() => new Promise(r => { let n = 0; const t0 = performance.now(); function f() { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else r(n); } requestAnimationFrame(f); })")
    print('fps', fps)
    # 全部刈って締めくくり
    pg.evaluate("() => { const F = MOWER._state(); for (let i = 0; i < F.cut.length; i++) if (F.type[i] !== 1 && !F.stone[i]) F.cut[i] = 1; F.stone.fill(0); F.cutN = F.total - 1; }")
    pg.keyboard.down('ArrowDown'); pg.wait_for_timeout(300); pg.keyboard.up('ArrowDown')
    pg.evaluate("() => { const F = MOWER._state(); F.cutN = F.total; }")
    pg.wait_for_timeout(900); pg.screenshot(path='/tmp/v311/m4_shine.png')
    pg.wait_for_timeout(1500); pg.screenshot(path='/tmp/v311/m5_result.png')
    print('result:', pg.inner_text('#mwRCost').replace('\n', ' / '))
    print('errors', errs)
