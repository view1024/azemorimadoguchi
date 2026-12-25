"""v3.6 場所の絵（写真から）の確認：場所×季節×時刻×草、幅375/390/430"""
import sys, os
from playwright.sync_api import sync_playwright
from PIL import Image
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
errors = []
CASES = [('home','summer1',300),('hall','summer1',300),('shop','summer1',300),('pond','summer1',300),('houses0','summer1',300),('houses1','summer1',300),('houses2','summer1',300),
         ('shrine','summer1',300),('stream','summer1',300),('barn','summer1',300),('senpai','summer1',300),('youngh','summer1',300),('pass','summer1',300),('town','summer1',300),(7,'summer1',300),(9,'summer1',300),
         ('home','summer1',660),('houses1','summer1',800),('shrine','newyear',700),('stream','newyear',300),('stream','newyear',660),('home','newyear',60),
         ('hall','newyear',300),(4,'newyear',300),('houses2','gw',300),(9,'gw',300)]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for W in (390, 375, 430):
        ctx = b.new_context(viewport={'width': W, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True); pg = ctx.new_page()
        pg.on('pageerror', lambda e: errors.append(str(e))); pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        pg.goto('file://' + path); pg.wait_for_timeout(900)
        pg.tap('#bNew'); pg.wait_for_timeout(600)
        pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(600)
        if pg.evaluate("document.getElementById('ovMorning').classList.contains('on')"): pg.tap('#mornGo'); pg.wait_for_timeout(300)
        cases = CASES if W == 390 else CASES[:3]
        shots = []
        for i, (loc, vid, tm) in enumerate(cases):
            pg.evaluate(f"(()=>{{const S=__AZ.state; S.visit.id='{vid}'; S.vs.loc={loc if isinstance(loc,int) else repr(loc)}; S.vs.time={tm}; __AZ.refresh();}})()"); pg.wait_for_timeout(120)
            f = f'{out}/w{W}_{i:02d}.png'; pg.locator('#stage').screenshot(path=f); shots.append(f)
        ims = [Image.open(f) for f in shots]; cw, ch = ims[0].size; cols = 4
        sheet = Image.new('RGB', (cols * (cw // 2 + 6), ((len(ims) + cols - 1) // cols) * (ch // 2 + 6)), (0, 0, 0))
        for i, im in enumerate(ims): sheet.paste(im.resize((cw // 2, ch // 2)), ((i % cols) * (cw // 2 + 6), (i // cols) * (ch // 2 + 6)))
        sheet.save(f'{out}/sheet_{W}.png'); ctx.close()
    b.close()
print('errors', errors)
