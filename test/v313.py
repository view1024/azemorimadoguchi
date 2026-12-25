"""v3.13 の確認：電話の夜の途中で閉じて再開／上の帯の幅／結末の上の帯と並び
使い方: python3 -I test/v313.py dist/index.html 出力先"""
import sys, os, json
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
errors = []; res = {}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 360, 'height': 740}, device_scale_factor=2, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto('file://' + path); pg.wait_for_timeout(900)
    pg.tap('#bNew'); pg.wait_for_timeout(500)
    pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(200); pg.locator('#phFoot .pbtn').first.tap(); pg.wait_for_timeout(700)
    # 上の帯（帰省中・幅360・文字 大）
    def hudclip():
        return pg.evaluate("""(()=>{ const o=[]; for (const id of ['tSt','tMoney','tDate','tClock']) { const e=document.getElementById(id); const r=e.getBoundingClientRect(); const h=document.querySelector('.hud').getBoundingClientRect(); if (r.right > h.right - 2 || e.scrollWidth > e.clientWidth + 1) o.push(id); } return o; })()""")
    if pg.evaluate("document.getElementById('ovMorning').classList.contains('on')"): pg.tap('#mornGo'); pg.wait_for_timeout(300)
    res['hud_visit_clipped'] = hudclip()
    pg.screenshot(path=f'{out}/01_hud_visit.png', clip={'x': 0, 'y': 0, 'width': 360, 'height': 80})
    # 電話の夜へ
    pg.evaluate('window.__AZ.finishVisit()'); pg.wait_for_timeout(600); pg.tap('#sumNew'); pg.wait_for_timeout(900)
    res['hud_phone_clipped'] = hudclip()
    pg.locator('#phFoot .pbtn.primary').first.tap(); pg.wait_for_timeout(400)
    cases = pg.evaluate("window.__AZ.phone().ph(window.__AZ.state).cur.cases.map(c=>c.type)")
    res['cases'] = cases
    # 最初の（物語でない）案件に、お金が動く答えで答える
    pg.evaluate("""(()=>{ const S=window.__AZ.state, P=window.__AZ.phone(), cur=P.ph(S).cur; const c=cur.cases.find(c=>c.type!=='story'); const ch=c.choices.find(x=>x.money<0)||c.choices[0]; window.__ans=[c.id,ch.id]; return P.answer(S,c.id,ch.id,{plan:'cut'}); })()""")
    m0 = pg.evaluate("window.__AZ.state.money"); r0 = pg.evaluate("window.__AZ.state.rep")
    pg.evaluate("localStorage.setItem('azemori-v3', AZ.serialize(window.__AZ.state))")   # 画面で答えたときと同じく保存
    pg.reload(); pg.wait_for_timeout(900)
    pg.tap('#bCont'); pg.wait_for_timeout(900)
    st = pg.evaluate("(()=>{ const S=window.__AZ.state, P=window.__AZ.phone(), cur=P.ph(S).cur; return { mode:S.mode, money:S.money, rep:S.rep, cur: !!cur, answered: cur ? Object.keys(cur.answers) : null, phoneOn: document.getElementById('ovPhone').classList.contains('on') }; })()")
    res['resume'] = st; res['before'] = {'money': m0, 'rep': r0}
    again = pg.evaluate("(()=>{ const S=window.__AZ.state, P=window.__AZ.phone(); const cur=P.ph(S).cur, id=Object.keys(cur.answers)[0], c=cur.cases.find(x=>x.id===id); return P.answer(S,id,c.choices[0].id,{plan:'cut'}); })()")
    res['answer_again'] = again
    pg.screenshot(path=f'{out}/02_phone_resume.png')
    # 結末の場面（赤字）：上の帯と並び
    pg.evaluate("window.__AZ.debugEnd({}, {money: -17200, visitsDone: ['summer1','newyear','gw','summer2']})"); pg.wait_for_timeout(900)
    res['end_hud'] = pg.evaluate("[document.getElementById('tDate').textContent, document.getElementById('tDay').textContent, document.getElementById('tClock').textContent]")
    res['end_first'] = pg.evaluate("(()=>{ const b=[...document.querySelectorAll('#sumBody .pickList .pbtn')]; return b.length ? [b[0].innerText.split('\\n')[0], b[0].disabled, Math.round(b[0].getBoundingClientRect().top)] : null; })()")
    pg.screenshot(path=f'{out}/03_end.png')
    res['errors'] = errors
    print(json.dumps(res, ensure_ascii=False, indent=1))
    b.close()
