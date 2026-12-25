"""画面の乱打：見えている押せるものをでたらめに押し続け、例外と「押せるものがない」詰まりを集める
使い方: python3 -I test/v312_monkey.py dist/index.html 歩数 乱数 [幅 高さ]"""
import sys, os, json, random
from playwright.sync_api import sync_playwright
path = os.path.abspath(sys.argv[1]); N = int(sys.argv[2]); seed = int(sys.argv[3])
W = int(sys.argv[4]) if len(sys.argv) > 4 else 390; H = int(sys.argv[5]) if len(sys.argv) > 5 else 844
rnd = random.Random(seed); errors = []; stuck = []; trail = []
PICK = """() => {
  const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > innerHeight) return false;
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.pointerEvents === 'none' || +cs.opacity < 0.05) return false;
    const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
    const t = document.elementFromPoint(x, y); return t && (t === e || e.contains(t)); };
  document.querySelectorAll('[data-mk]').forEach(e => delete e.dataset.mk);
  const els = [...document.querySelectorAll('button, .mpin, .mpar, [role=button], #msg, canvas')].filter(e => !e.disabled && vis(e));
  return els.map((e, i) => { e.dataset.mk = i; const r = e.getBoundingClientRect(); return { i, w: (/primary|key/.test(e.className) ? 5 : 1) * (/^(bMenu|bStatus|tWx|stClose)$/.test(e.id) ? 0.15 : 1) * (e.id === 'msg' ? 3 : 1), tag: e.tagName, id: e.id, cls: (e.className && e.className.baseVal === undefined ? e.className : '').slice(0, 30), txt: (e.innerText || e.getAttribute('aria-label') || '').slice(0, 24).replace(/\\n/g, ' ') }; });
}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=1, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(('console', m.text, list(trail[-6:]))) if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errors.append(('pageerror', str(e)[:300] + ' || ' + (e.stack or '')[:700], list(trail[-12:]))))
    pg.add_init_script(f"Math.random = (() => {{ let a = {seed} >>> 0; return () => {{ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }}; }})();")
    pg.goto('file://' + path); pg.wait_for_timeout(1000)
    empty = 0; modes = {}
    for step in range(N):
        try:
            if step % 50 == 0: pass
            st = pg.evaluate("(()=>{const S=window.__AZ&&window.__AZ.state;return S?[S.mode,S.visit&&S.visit.id,S.visit&&S.visit.day,S.turn]:null})()")
            k = json.dumps(st); modes[k] = modes.get(k, 0) + 1
            if st and st[0] == 'end' and 'endseen' not in globals():
                globals()['endseen'] = 1; pg.wait_for_timeout(600); pg.screenshot(path=f'/tmp/mk/end_{seed}.png'); trail.append('ENDSCREEN ' + pg.evaluate("[...document.querySelectorAll('.ov.on, [id^=ov].on')].map(e=>e.id).join(',')"))
            if pg.evaluate("document.getElementById('mow') && document.getElementById('mow').classList.contains('on') && window.MOWER && MOWER._state && !!MOWER._state()"):
                if rnd.random() < 0.7:
                    pg.evaluate("MOWSIM.autoPlay(MOWER._state(), 60 + Math.random()*400); MOWER._end(false)"); pg.wait_for_timeout(300); trail.append('mow:auto'); continue
            els = pg.evaluate(PICK)
            if not els:
                empty += 1
                if empty >= 8: stuck.append({'step': step, 'state': st, 'trail': list(trail[-6:])}); empty = 0; pg.mouse.click(W / 2, H / 2)
                pg.wait_for_timeout(150); continue
            empty = 0
            # 戻る系に偏りすぎないよう、タイトルへ・最初から は低い確率
            cands = [e for e in els if not any(w in e['txt'] for w in ('タイトルへ', 'データを消す') + (() if st is None else ('はじめから', '最初から')))] or els
            e = rnd.choices(cands, weights=[c['w'] for c in cands])[0]
            trail.append(f"{st and st[0]}:{e['id'] or e['cls']}:{e['txt']}")
            pg.locator(f"[data-mk='{e['i']}']").first.tap(timeout=1500, force=True)
            pg.wait_for_timeout(rnd.choice([30, 80, 200]))
        except Exception as ex:
            msg = str(ex).split('\n')[0][:160]
            if 'Timeout' not in msg and 'not attached' not in msg and 'detached' not in msg: errors.append(('driver', msg, list(trail[-4:])))
    pg.screenshot(path=f'/tmp/mk/final_{seed}.png')
    final = pg.evaluate("(()=>{const S=window.__AZ&&window.__AZ.state;return S?{mode:S.mode,turn:S.turn,visit:S.visit&&S.visit.id,day:S.visit&&S.visit.day,ending:S.ending}:null})()")
    print(json.dumps({'seed': seed, 'final': final, 'states': len(modes), 'stuck': stuck[:5], 'errors': errors[:12], 'nerr': len(errors), 'trail': trail[-15:]}, ensure_ascii=False, indent=1))
    b.close()
