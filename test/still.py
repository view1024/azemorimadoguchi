"""箱庭の静止画を1枚撮る（描画ループを止め、指定の状態で1回だけ描く）
使い方: python3 -I test/still.py <dist/index.html> <出力png> [月] [幅] [高さ]
"""
import sys, os, json, time
from playwright.sync_api import sync_playwright

page_path = os.path.abspath(sys.argv[1]); out = sys.argv[2]
month = int(sys.argv[3]) if len(sys.argv) > 3 else 8
W = int(sys.argv[4]) if len(sys.argv) > 4 else 390
H = int(sys.argv[5]) if len(sys.argv) > 5 else 844
grass = {1: 8, 2: 92, 3: 20, 4: 35, 5: 30, 6: 70, 7: 12, 8: 38, 9: 64, 10: 88, 11: 100, 12: 15}
status = {1: 'contract', 3: 'contract', 7: 'contract', 12: 'lent', 5: 'referred', 4: 'self', 8: 'self'}
parcels = [{'id': i, 'grass': grass[i], 'status': status.get(i, 'none')} for i in range(1, 13)]
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': W, 'height': H}, device_scale_factor=2)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.add_init_script('window.__AZ_STILL = true; window.__VIEW = ' + (sys.argv[6] if len(sys.argv) > 6 else '{}') + ';')
    pg.goto('file://' + page_path)
    pg.wait_for_timeout(500)
    t0 = time.time()
    pg.evaluate("""([parcels, month, W, H]) => {
      document.querySelectorAll('.screen').forEach(e => e.classList.remove('on'));
      const cv = document.getElementById('world'); const ctx = cv.getContext('2d');
      cv.width = W * 2; cv.height = H * 2;
      AZR.render(ctx, W, H, { parcels }, Object.assign({ time: 2.3, month, dpr: 2 }, window.__VIEW || {}));
    }""", [parcels, month, W, H])
    ms = (time.time() - t0) * 1000
    pg.screenshot(path=out)
    b.close()
print(json.dumps({'errors': errors, 'render_ms': round(ms)}))
