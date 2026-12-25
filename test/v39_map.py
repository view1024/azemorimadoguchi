"""v3.9 地図のおすすめ：選んだあとも一覧が残る・選んだ場所が点滅・山場がいちばん上・場面の下の欄にはおすすめを出さない
使い方: python3 -I test/v39_map.py [幅] [高さ] [文字倍率]"""
import os, sys
os.makedirs('/tmp/v39', exist_ok=True)
from playwright.sync_api import sync_playwright
W=int(sys.argv[1]) if len(sys.argv)>1 else 390; H=int(sys.argv[2]) if len(sys.argv)>2 else 844; FS=sys.argv[3] if len(sys.argv)>3 else None
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); ctx=b.new_context(viewport={'width':W,'height':H},device_scale_factor=2,is_mobile=True,has_touch=True)
    if FS: ctx.add_init_script(f"localStorage.setItem('azemori-v3-opt', JSON.stringify({{fs:{FS}}}))")
    pg=ctx.new_page()
    errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto('file://'+os.path.abspath('dist/index.html')); pg.wait_for_timeout(1200)
    tag=f'{W}' + (f'_fs{FS}' if FS else '')
    pg.screenshot(path=f'/tmp/v39/title_{tag}.png')
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(600)
    def adv():
        for _ in range(60):
            if pg.evaluate('window.__AZ.msgs')==0: break
            pg.tap('#msgName' if pg.is_visible('#msgName') else '#msg', force=True); pg.wait_for_timeout(30)
    if pg.evaluate("document.getElementById('ovMorning').classList.contains('on')"): pg.screenshot(path=f'/tmp/v39/morning_{tag}.png'); pg.tap('#mornGo'); pg.wait_for_timeout(300)
    adv(); pg.screenshot(path=f'/tmp/v39/main_{tag}.png')
    if pg.locator('#msgText .adv').count(): errs.append('場面の下の欄にまだおすすめがある')
    pg.evaluate('window.__AZ.jumpDay(4)'); pg.wait_for_timeout(500)
    if pg.evaluate("document.getElementById('ovMorning').classList.contains('on')"): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    adv(); pg.screenshot(path=f'/tmp/v39/main4_{tag}.png')
    pg.locator('#cmds .cmd', has_text='移動する').first.tap(); pg.wait_for_timeout(600); pg.screenshot(path=f'/tmp/v39/map_{tag}.png')
    items=pg.evaluate("[...document.querySelectorAll('#mapAdv .adv')].map(e=>e.innerText.replace(/\\n/g,' / '))"); print('map adv', items)
    y = pg.evaluate("(()=>{ const y=VISIT.yamabaToday(window.__AZ.state); return y ? y.pid : null; })()")
    if y and (not items or '今日の山場' not in items[0]): errs.append('山場がいちばん上に出ていない')
    if len(items)>=2:
        pg.evaluate("window.__clk=[]; document.addEventListener('click', e => window.__clk.push((e.target.closest('[data-adv],[data-pin]')||e.target).outerHTML.slice(0,60)+'@'+e.clientY), true)")
        pg.locator('#mapAdv .adv').first.tap(); pg.wait_for_timeout(500)
        print('clicks', pg.evaluate('window.__clk')); pg.screenshot(path=f'/tmp/v39/map_sel1_{tag}.png')
        n2=pg.locator('#mapAdv .adv').count(); on=pg.evaluate("[...document.querySelectorAll('#mapAdv .adv')].findIndex(e=>e.classList.contains('on'))")
        sel=pg.evaluate("[...document.querySelectorAll('#mapPins .sel')].map(e=>e.dataset.pin)")
        anim=pg.evaluate("getComputedStyle(document.getElementById('mapSel')).animationName")
        px=pg.evaluate("""(()=>{const o=document.getElementById('mapSel'); const d=o.getContext('2d').getImageData(0,0,o.width,o.height).data; let n=0; for(let i=3;i<d.length;i+=4) if(d[i]) n++; return [o.width,o.height,o.getBoundingClientRect().width,n]})()"""); print('mapSel px', px)
        if not px[3] and pg.evaluate("[...document.querySelectorAll('#mapPins .sel')].some(e=>/^\\d+$/.test(e.dataset.pin))"): errs.append('選んだ区画の縁が描かれていない')   # 区画を選んだときだけ（雨で山場がない日は、いちばん上が人の話になる）
        print('after select: items',n2,'on',on,'sel',sel,'name',pg.inner_text('#mapName'),'anim',anim)
        if n2!=len(items): errs.append('選んだあとにおすすめが消えた')
        if on!=0: errs.append('選んだおすすめが強調されていない')
        if not sel: errs.append('地図で選んだ場所に印がない')
        # 選んだ場所がカードに隠れていない
        vis=pg.evaluate("""(()=>{const e=document.querySelector('#mapPins .sel'); const r=e.getBoundingClientRect(), c=document.getElementById('mapCard').getBoundingClientRect(), s=document.getElementById('mapScroll').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), Math.round(c.top), Math.round(s.top)]})()""")
        print('sel rect', vis)
        if vis[1] > vis[2]+4 or vis[0] < vis[3]-4: errs.append('選んだ場所がカードに隠れている')
        pg.wait_for_timeout(450); pg.screenshot(path=f'/tmp/v39/map_sel1b_{tag}.png')
        pg.evaluate("document.getElementById('mapSel').style.animation='none'"); pg.screenshot(path=f'/tmp/v39/map_sel1c_{tag}.png'); pg.evaluate("document.getElementById('mapSel').style.animation=''")
        pg.locator('#mapAdv .adv').nth(1).tap(); pg.wait_for_timeout(500); pg.screenshot(path=f'/tmp/v39/map_sel2_{tag}.png')
        on2=pg.evaluate("[...document.querySelectorAll('#mapAdv .adv')].findIndex(e=>e.classList.contains('on'))"); print('reselect on', on2, pg.inner_text('#mapName'))
        if on2!=1: errs.append('選び直せない')
    # はみ出し：横にはみ出している要素
    def over(where):
        o=pg.evaluate("""(()=>{const out=[]; for(const e of document.querySelectorAll('body *')){ if(!e.offsetParent) continue; const cs=getComputedStyle(e); if(cs.overflowX!=='visible') continue; if(e.scrollWidth>e.clientWidth+2 && e.clientWidth>0 && !['CANVAS','IMG'].includes(e.tagName) && e.children.length===0) out.push((e.id||e.className||e.tagName)+':'+e.innerText.slice(0,14)); const r=e.getBoundingClientRect(); if(r.width>0 && (r.right>innerWidth+1) && !e.closest('#mapScroll') && !e.closest('#world') ) out.push('外:'+(e.id||e.className||e.tagName)+':'+(e.innerText||'').slice(0,14)); } return out.slice(0,12)})()""")
        if o: print('overflow', where, o)
    over('map'); pg.tap('#mapClose'); pg.wait_for_timeout(300); over('main')
    pg.tap('#bStatus'); pg.wait_for_timeout(300); pg.screenshot(path=f'/tmp/v39/status_{tag}.png'); over('status')
    pg.locator('#ovStatus .tabs button[data-tab=fields]').tap(); pg.wait_for_timeout(300); pg.screenshot(path=f'/tmp/v39/fields_{tag}.png'); over('fields')
    print('errors',errs)
