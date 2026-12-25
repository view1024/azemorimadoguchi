"""v3.12 ヒットストップ：石に当てた直後、主人公が数コマ止まる（使い方: python3 -I test/v312_hitstop.py dist/index.html）"""
import sys, os, json
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(1000)
    pg.evaluate("MOWER.open({pid:0,name:'試し',size:'S',sound:0,terrace:false,grass:60,baseMin:60,tool:'cutter',gear:{tool:'cutter',skillLv:0,stage:'old',kama:{min:480,sharp:100,wear:0.5},cutter:{min:240,sharp:100,wear:0.25,fuel:160,tank:160,fills:2,kind:'old',parts:[],rented:false,width:1.09,speed:1.08,slope:null}},season:'summer',maxMin:120,stamina:100,stCost:10,vendorCost:0,seed:7,stones:4,onDone:()=>{}})")
    pg.wait_for_timeout(600)
    r = pg.evaluate("""() => new Promise(res => {
      const F = MOWER._state(); let si = -1; for (let i = 0; i < F.stone.length; i++) if (F.stone[i]) { si = i; break; }
      const sx = si % F.cols, sy = Math.floor(si / F.cols); F.px = sx + 0.5; F.py = sy + 3.6;
      const log = []; const t0 = performance.now(); const h0 = F.hits;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
      (function f() { log.push([+(performance.now() - t0).toFixed(0), +F.py.toFixed(3), F.hits]); if (log.length < 80) requestAnimationFrame(f); else { window.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp' })); res({ log, h0 }); } })();
    })""")
    log = r['log']; hi = next((i for i, x in enumerate(log) if x[2] > r['h0']), None)
    still = 0
    if hi is not None:
        for i in range(hi + 1, min(hi + 12, len(log))):
            if abs(log[i][1] - log[i - 1][1]) < 1e-6: still += 1
            else: break
    print(log[:6], log[-3:]); print(json.dumps({'hit_frame': hi, 'stopped_frames_after_hit': still, 'stopped_ms': (log[hi + still][0] - log[hi][0]) if hi is not None else None, 'errors': errors}, ensure_ascii=False))
    b.close()
