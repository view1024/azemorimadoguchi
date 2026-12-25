"""v2.3 の画面確認：地図→ホームセンター（直す・燃料）→刈払機で刈る→石→夜の成長→2日目以降→まとめ
使い方: python3 -I test/shot5.py dist/index.html shots/v5"""
import sys, os, json
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
errors = []; res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(1200)
    def adv(shot=None):
        n = 0
        while pg.evaluate('window.__AZ.msgs') > 0 and n < 30:
            if shot and n == 0: pg.wait_for_timeout(350); pg.screenshot(path=f'{out}/{shot}.png')
            pg.tap('#msg'); pg.wait_for_timeout(60); pg.tap('#msg'); pg.wait_for_timeout(60); n += 1
        return n
    def cmd(text): pg.locator('#cmds .cmd', has_text=text).first.tap(); pg.wait_for_timeout(400)
    def mapgo(sel):
        cmd('移動する'); pg.wait_for_timeout(300)
        pg.locator(sel).first.tap(); pg.wait_for_timeout(150); pg.tap('#mapGo'); pg.wait_for_timeout(500)
    pg.tap('#bNew'); pg.wait_for_timeout(1000)
    res['arrive_msgs'] = adv('01_arrive')
    cmd('移動する'); pg.wait_for_timeout(300); pg.screenshot(path=f'{out}/02_map.png')
    pg.locator('#mapPins .mpin[aria-label="入口の大田"]').tap(); pg.wait_for_timeout(200); pg.screenshot(path=f'{out}/03_map_card.png')
    pg.tap('#mapTown'); pg.wait_for_timeout(150); pg.tap('#mapGo'); pg.wait_for_timeout(600)
    adv(); pg.screenshot(path=f'{out}/04_town.png')
    cmd('道具を借りる'); pg.wait_for_timeout(300); pg.screenshot(path=f'{out}/05_shop.png')
    pg.locator('#shopList .shopItem', has_text='父の古い刈払機を直す').tap(); pg.wait_for_timeout(300)
    pg.locator('#shopList .shopItem', has_text='混合燃料').tap(); pg.wait_for_timeout(300)
    pg.screenshot(path=f'{out}/06_shop_bought.png')
    res['money_after_shop'] = pg.evaluate('window.__AZ.state.money')
    pg.tap('#shopClose'); pg.wait_for_timeout(300); adv()
    mapgo('#mapPins .mpin[aria-label="県道ぞいの畑"]'); adv()
    pg.screenshot(path=f'{out}/07_field.png')
    cmd('刈る'); pg.wait_for_timeout(700)
    w, h = pg.evaluate("(()=>{const r=document.getElementById('mowCanvas').getBoundingClientRect();return [r.width,r.height]})()")
    cx, cy = w / 2, h / 2
    def hold(dx, dy, ms):
        pg.mouse.move(cx, cy); pg.mouse.down(); pg.mouse.move(cx + dx, cy + dy, steps=4); pg.wait_for_timeout(ms); pg.mouse.up()
    # 石の近くへ連れていく（直接置いて、指を離した状態で「どける」が出ているか）
    pg.evaluate("(()=>{const F=MOWER._state();let i=0;for(;i<F.stone.length&&!F.stone[i];i++);F.px=i%F.cols+0.5;F.py=Math.floor(i/F.cols)+1.55;})()")
    hold(0, -50, 400); pg.wait_for_timeout(300)
    res['stone_button_after_release'] = pg.evaluate("document.getElementById('mwStone').classList.contains('on')")
    pg.screenshot(path=f'{out}/08_mow_stone.png')
    pg.tap('#mwStone'); pg.wait_for_timeout(200)
    res['stones_taken'] = pg.evaluate("MOWER._state().stonesTaken")
    hold(60, 0, 1200); hold(0, 60, 400)
    pg.mouse.move(cx, cy); pg.mouse.down(); pg.mouse.move(cx - 50, cy, steps=3); pg.wait_for_timeout(600)
    pg.screenshot(path=f'{out}/09_mow_cutter.png'); pg.mouse.up()
    res['mow'] = pg.evaluate("(()=>{const F=MOWER._state();return {tool:F.cur,cut:F.cutN,total:F.total,fuel:Math.round(F.fuel),sharp:Math.round(F.sharp.cutter)}})()")
    pg.tap('#mwStop'); pg.wait_for_timeout(500); pg.screenshot(path=f'{out}/10_result.png')
    pg.tap('#mwROk'); pg.wait_for_timeout(400); adv()
    res['gear'] = pg.evaluate("JSON.stringify(window.__AZ.state.gear)")
    pg.tap('#bStatus'); pg.wait_for_timeout(300); pg.screenshot(path=f'{out}/11_status_me.png'); pg.tap('#stClose')
    cmd('今日はここまで'); pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(600)
    pg.tap('#diaryNext'); pg.wait_for_timeout(500)
    pg.screenshot(path=f'{out}/12_grow.png')
    res['grow_open'] = pg.evaluate("document.getElementById('ovGrow').classList.contains('on')")
    pg.tap('#growAuto'); pg.wait_for_timeout(200); pg.screenshot(path=f'{out}/13_grow_auto.png')
    pg.tap('#growDone'); pg.wait_for_timeout(900)
    res['lv'] = pg.evaluate("JSON.stringify(window.__AZ.state.me)")
    for d in range(9):
        if pg.evaluate("window.__AZ.state.visit.day===window.__AZ.state.visit.days"): break
        adv()
        if pg.locator('#cmds .cmd', has_text='出ない').count(): cmd('出ない'); adv()
        cmd('今日はここまで'); pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(400)
        pg.tap('#diaryNext'); pg.wait_for_timeout(400)
        if pg.evaluate("document.getElementById('ovGrow').classList.contains('on')"): pg.tap('#growDone'); pg.wait_for_timeout(300)
        pg.wait_for_timeout(600)
    adv(); cmd('最後の夜へ'); pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(500)
    pg.tap('#planDone'); pg.tap('#dlgBtns .pbtn.primary'); pg.wait_for_timeout(500)
    pg.tap('#diaryNext'); pg.wait_for_timeout(500)
    res['summary'] = pg.evaluate("document.getElementById('ovSum').classList.contains('on')")
    b.close()
res['errors'] = errors
print(json.dumps(res, ensure_ascii=False))
