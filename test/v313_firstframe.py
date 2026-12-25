"""v3.13：草刈りの場面を開いた最初のコマで経過時間が負になっても止まらない（使い方: python3 -I test/v313_firstframe.py dist/index.html）"""
import sys, os, json
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); errs = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(900)
    r = pg.evaluate("""() => new Promise(res => {
      const real = performance.now.bind(performance); performance.now = () => real() + 80;   // 開いた時刻を、最初のコマより後ろにずらす
      MOWER.open({pid:0,name:'試し',size:'S',sound:0,terrace:false,grass:60,baseMin:60,tool:'kama',gear:null,season:'summer',maxMin:120,stamina:100,stCost:10,vendorCost:0,onDone:()=>{}});
      performance.now = real;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      const F = MOWER._state(), x0 = F.px;
      setTimeout(() => { window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight' })); res({ moved: +(MOWER._state().px - x0).toFixed(2) }); }, 700);
    })""")
    print(json.dumps({'moved': r['moved'], 'errors': errs}, ensure_ascii=False))
    b.close()
