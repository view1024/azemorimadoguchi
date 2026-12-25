"""草刈りの場面の滑らかさ（CPU 4倍遅く）と、会話・コマンドの反応
使い方: python3 -I test/perf4.py dist/index.html"""
import sys, os, json
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); out = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(1200)
    cdp = ctx.new_cdp_session(pg)
    pg.tap('#bNew'); pg.wait_for_timeout(900)
    while pg.evaluate('window.__AZ.msgs') > 0: pg.tap('#msg'); pg.wait_for_timeout(40); pg.tap('#msg'); pg.wait_for_timeout(40)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
    # 会話・コマンドの反応（ページの中で測る）
    out['map_open_ms'] = pg.evaluate("""(()=>{const t=performance.now();[...document.querySelectorAll('#cmds .cmd')].find(b=>b.textContent.includes('移動する')).click();return Math.round(performance.now()-t)})()""")
    pg.wait_for_timeout(300)
    out['pin_ms'] = pg.evaluate("""(()=>{const t=performance.now();document.querySelector('#mapPins .mpin[aria-label="入口の大田"]').click();return Math.round(performance.now()-t)})()""")
    out['go_ms'] = pg.evaluate("""(()=>{const t=performance.now();document.getElementById('mapGo').click();return Math.round(performance.now()-t)})()""")
    pg.wait_for_timeout(600)
    while pg.evaluate('window.__AZ.msgs') > 0: pg.tap('#msg'); pg.wait_for_timeout(60)
    out['shop_ms'] = pg.evaluate("""(()=>{window.__AZ.state.vs.loc='town';window.__AZ.refresh();const t=performance.now();[...document.querySelectorAll('#cmds .cmd')].find(b=>b.textContent.includes('ホームセンター')).click();return Math.round(performance.now()-t)})()""")
    pg.evaluate("document.getElementById('shopClose').click();window.__AZ.state.vs.loc=1;window.__AZ.refresh()")
    out['chat_ms'] = pg.evaluate("""(()=>{window.__AZ.state.vs.loc='shop';window.__AZ.refresh();const b=[...document.querySelectorAll('#cmds .cmd')].find(b=>b.textContent.includes('商店のおばあちゃんと話す'));const t=performance.now();b.click();return Math.round(performance.now()-t)})()""")
    pg.evaluate("window.__AZ.state.vs.loc=1;window.__AZ.refresh()")
    out['status_ms'] = pg.evaluate("""(()=>{const t=performance.now();document.getElementById('bStatus').click();return Math.round(performance.now()-t)})()""")
    pg.evaluate("document.getElementById('stClose').click()")
    out['mow_open_ms'] = pg.evaluate("""(()=>{const t=performance.now();[...document.querySelectorAll('#cmds .cmd')].find(b=>b.textContent.includes('刈る')).click();return Math.round(performance.now()-t)})()""")
    pg.wait_for_timeout(800)
    # 指で右へ引っぱったまま、2.5秒のあいだのコマ数を数える
    box = pg.evaluate("(()=>{const r=document.getElementById('mowCanvas').getBoundingClientRect();return [r.width,r.height]})()")
    cx, cy = box[0] / 2, box[1] / 2
    pg.evaluate("window.__fr=[];(function f(t){window.__fr.push(t);if(window.__fr.length<2000)requestAnimationFrame(f)})(performance.now())")
    pg.mouse.move(cx, cy); pg.mouse.down(); pg.mouse.move(cx + 50, cy, steps=3)
    pg.wait_for_timeout(1200); pg.mouse.move(cx, cy + 50, steps=2); pg.wait_for_timeout(600); pg.mouse.move(cx - 50, cy, steps=2); pg.wait_for_timeout(700)
    pg.mouse.up()
    fr = pg.evaluate("(()=>{const a=window.__fr;const d=[];for(let i=1;i<a.length;i++)d.push(a[i]-a[i-1]);d.sort((x,y)=>x-y);return {frames:a.length,sec:(a[a.length-1]-a[0])/1000,median:d[Math.floor(d.length/2)],p95:d[Math.floor(d.length*0.95)]}})()")
    out['mow_fps'] = round(fr['frames'] / fr['sec'], 1); out['frame_median_ms'] = round(fr['median'], 1); out['frame_p95_ms'] = round(fr['p95'], 1)
    out['cut'] = pg.evaluate("MOWER._state().cutN")
    # 1コマの描画にかかる時間（ページの中で直接測る）
    out['errors'] = errs
    b.close()
print(json.dumps(out, ensure_ascii=False))
