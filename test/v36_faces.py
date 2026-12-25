"""v3.6 立ち絵の差し替えの確認：会話の場面（幅375/390/430）、持ち主の服の色違い、小さく出すとき"""
import sys, os, base64
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for W in (375, 390, 430):
        ctx = b.new_context(viewport={'width': W, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True); pg = ctx.new_page()
        pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        pg.goto('file://' + path); pg.wait_for_timeout(900)
        pg.tap('#bNew'); pg.wait_for_timeout(600)
        pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(600)
        if pg.evaluate("document.getElementById('ovMorning').classList.contains('on')"): pg.tap('#mornGo'); pg.wait_for_timeout(300)
        pg.screenshot(path=f'{out}/talk_{W}.png')
        if W == 390:
            for loc in ('shop', 'shrine'):
                pg.evaluate(f"(()=>{{const S=__AZ.state; S.vs.loc='{loc}'; __AZ.refresh();}})()"); pg.wait_for_timeout(300)
                pg.screenshot(path=f'{out}/loc_{loc}.png', clip={'x': 0, 'y': 60, 'width': W, 'height': 360})
            # 持ち主の色違いと、小さく出したとき
            d = pg.evaluate("""(()=>{const SH=['#8a6a4a','#5a7a9a','#c97a7a','#7a9a6a','#9a7ab0','#c8a050'];const L=['oldman','oldwoman','midman','midwoman'];
              const cv=document.createElement('canvas');cv.width=6*100;cv.height=4*124+70;const c=cv.getContext('2d');c.fillStyle='#d2c498';c.fillRect(0,0,cv.width,cv.height);
              L.forEach((l,r)=>SH.forEach((s,i)=>c.drawImage(__AZ.portrait(l,s,150),i*100+2,r*124+2)));
              ['father','coop','clerk','me','priest','young'].forEach((l,i)=>{c.drawImage(__AZ.portrait(l,null,40),i*100+2,4*124+4)});
              return cv.toDataURL();})()""")
            open(f'{out}/owners.png', 'wb').write(base64.b64decode(d.split(',')[1]))
        ctx.close()
    b.close()
print('errors', errors)
