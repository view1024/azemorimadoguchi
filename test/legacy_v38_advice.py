"""v3.8 おすすめの行動：地図の「どこへ行く？」・場面の下の欄・田畑の一覧。山場の日は山場がいちばん上、済んだものは消える
使い方: python3 -I test/v38_advice.py [幅] [高さ]"""
import os, sys
os.makedirs('/tmp/v38adv', exist_ok=True)
from playwright.sync_api import sync_playwright
W=int(sys.argv[1]) if len(sys.argv)>1 else 390
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); pg=b.new_context(viewport={'width':W,'height':int(sys.argv[2]) if len(sys.argv)>2 else 844},device_scale_factor=2,is_mobile=True,has_touch=True).new_page()
    errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto('file://'+os.path.abspath('dist/index.html')); pg.wait_for_timeout(1200)
    pg.tap('#bNew'); pg.wait_for_timeout(600)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(600)
    def adv():
        for _ in range(60):
            if pg.evaluate('window.__AZ.msgs')==0: break
            pg.tap('#msg'); pg.wait_for_timeout(30)
    if pg.evaluate("document.getElementById('ovMorning').classList.contains('on')"): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    adv(); pg.screenshot(path=f'/tmp/v38adv/adv_main_{W}.png')
    pg.locator('#cmds .cmd', has_text='移動する').first.tap(); pg.wait_for_timeout(600); pg.screenshot(path=f'/tmp/v38adv/adv_map_{W}.png')
    n=pg.locator('#mapNote .adv').count(); print('map adv', n, pg.evaluate("[...document.querySelectorAll('#mapNote .adv')].map(e=>e.innerText.replace(/\\n/g,' / '))"))
    if n: pg.locator('#mapNote .adv').first.tap(); pg.wait_for_timeout(400); pg.screenshot(path=f'/tmp/v38adv/adv_map_sel_{W}.png'); print('sel', pg.inner_text('#mapName'))
    pg.tap('#mapClose'); pg.wait_for_timeout(300)
    # 2日目に進めて、おすすめが変わるか
    pg.evaluate('window.__AZ.jumpDay(3)'); pg.wait_for_timeout(500)
    if pg.evaluate("document.getElementById('ovMorning').classList.contains('on')"): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    adv(); pg.screenshot(path=f'/tmp/v38adv/adv_main3_{W}.png')
    print('rects', pg.evaluate("(()=>{const m=document.getElementById('msg').getBoundingClientRect(), c=document.getElementById('cmds'); const r=c.getBoundingClientRect(); return [m.bottom, r.top, c.scrollTop, c.style.top, getComputedStyle(c).paddingTop]})()"))
    print('main adv', pg.evaluate("[...document.querySelectorAll('#msgText .adv')].map(e=>e.innerText.replace(/\\n/g,' / '))"))
    pg.tap('#bStatus'); pg.wait_for_timeout(300); pg.locator('#ovStatus .tabs button[data-tab=fields]').tap(); pg.wait_for_timeout(300); pg.screenshot(path=f'/tmp/v38adv/adv_fields_{W}.png')
    pg.locator('#ovStatus .frow').first.tap(); pg.wait_for_timeout(500); pg.screenshot(path=f'/tmp/v38adv/adv_fields_go_{W}.png'); print('from list', pg.inner_text('#mapName'))
    # 山場の日（1年目の夏は4日目）：山場がいちばん上
    pg.tap('#mapClose') if pg.evaluate("document.getElementById('ovMap').classList.contains('on')") else None
    pg.evaluate('window.__AZ.jumpDay(4)'); pg.wait_for_timeout(500)
    if pg.evaluate("document.getElementById('ovMorning').classList.contains('on')"): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    adv()
    top = pg.evaluate("(()=>{ const e=document.querySelector('#msgText .adv'); return e ? e.innerText : ''; })()")
    y = pg.evaluate("(()=>{ const y=VISIT.yamabaToday(window.__AZ.state); return y ? y.pid : null; })()")
    print('yamaba', y, 'top:', top.replace('\n',' / '))
    if y and '今日の山場' not in top: errs.append('山場がいちばん上に出ていない')
    # 済んだものは消える：おすすめにある人と話すと、その人のおすすめが消える
    who = pg.evaluate("(()=>{ const S=window.__AZ.state; return STORY.ORDER.find(k=>STORY.present(S,k)&&STORY.nextChapter(S,k)&&STORY.PEOPLE[k].place===S.vs.loc) || null; })()")
    if who:
        name = pg.evaluate(f"STORY.PEOPLE['{who}'].name")
        pg.locator('#cmds .cmd', has_text=name+'と話す').first.tap(); pg.wait_for_timeout(300); adv()
        for _ in range(3):
            if pg.evaluate("document.getElementById('dlg').classList.contains('on')"): pg.locator('#dlgBtns .pbtn').first.tap(); pg.wait_for_timeout(300); adv()
        left = pg.evaluate(f"[...document.querySelectorAll('#msgText .adv')].some(e=>e.innerText.includes('{name}に、話の続き'))")
        print('talked', name, 'still listed:', left)
        if left: errs.append('話したあとも、おすすめに残っている')
    print('errors',errs)
