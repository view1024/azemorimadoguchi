"""v3.14 の確認：料金の見直しの案件の文、4月の更新のあと持ち主の家でのひと言、電話の夜の振り返り
使い方: python3 -I test/v314.py dist/index.html 出力先"""
import sys, os, json
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
errors = []; res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(900)
    pg.tap('#bNew'); pg.wait_for_timeout(500)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(700)
    if pg.evaluate("document.getElementById('ovMorning').classList.contains('on')"): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    for _ in range(30):
        if pg.evaluate('window.__AZ.msgs') <= 0: break
        pg.tap('#msg'); pg.wait_for_timeout(40)
    # 4月の更新の結果を置き、会ったことのある持ち主の家へ（画面の文だけを確かめる）
    pid = pg.evaluate("""(()=>{ const S=window.__AZ.state; const p=S.parcels.find(q=>AZ.def(q.id).type==='neighbor'); p.met=true; p.known=true; S.renewal={turn:15,list:[{pid:p.id,outcome:'half',oldFee:30000,fee:31500}],delta:1500}; S.vs.time=200; S.vs.loc='houses'+AZ.def(p.id).area; S.vs.house=p.id; window.__AZ.refresh(); return p.id; })()""")
    pg.wait_for_timeout(500)
    res['house_text'] = pg.evaluate(r"(document.body.innerText.match(/[^。\n]*「[^」]*年金[^」]*」/) || [null])[0]")
    pg.screenshot(path=f'{out}/01_house_after_renewal.png')
    # 電話の夜③（料金の見直しの案件）の文
    pg.evaluate("window.__AZ.finishVisit()"); pg.wait_for_timeout(600); pg.tap('#sumNew'); pg.wait_for_timeout(900)
    res['price_case'] = pg.evaluate("(()=>{ const S=window.__AZ.state, P=window.__AZ.phone(); S.turn=9; const p=S.parcels[2]; p.status='contract'; p.plan='watch'; p.fee=42000; S.windowOpen=true; const cs=P.gatherCases(S); const c=cs.find(c=>c.type==='price'); return c ? [c.text, c.choices.map(x=>x.label+'／'+x.hints.join('・'))] : null; })()")
    res['errors'] = errors
    print(json.dumps(res, ensure_ascii=False, indent=1))
    b.close()
