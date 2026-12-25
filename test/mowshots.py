"""道具ごと・棚田の草刈りの見た目を撮る"""
import sys, os
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for vw, tag in [(390, 'phone'), (560, 'wide')]:
        ctx = b.new_context(viewport={'width': vw, 'height': 844}, device_scale_factor=2)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto('file://' + path); pg.wait_for_timeout(1000)
        for tool, size, terrace, grass in [('kariharai', 'M', True, 90), ('ride', 'L', False, 65)]:
            pg.evaluate(f"""MOWER.open({{pid:5,name:'試し',size:'{size}',terrace:{str(terrace).lower()},grass:{grass},baseMin:150,maxMin:400,tool:'{tool}',season:'summer',stamina:80,stCost:40,vendorCost:9000,onDone:()=>{{}}}})""")
            pg.wait_for_timeout(300)
            for k, d in [('ArrowUp', 900), ('ArrowRight', 1000), ('ArrowDown', 500)]:
                pg.keyboard.down(k); pg.wait_for_timeout(d); pg.keyboard.up(k)
            pg.keyboard.down('ArrowRight'); pg.wait_for_timeout(300)
            pg.screenshot(path=f'{out}/{tag}_{tool}.png')
            pg.keyboard.up('ArrowRight')
            pg.evaluate("MOWER._end(false)"); pg.wait_for_timeout(200); pg.evaluate("document.getElementById('mwROk').click()")
        print(tag, errs)
        ctx.close()
    b.close()
