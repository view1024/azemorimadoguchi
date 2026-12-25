# 場所の絵（写真・生成画像）→ assets/scenes_dot/*.png（224×176・44色）→ src/scenes_img.js（PNG を base64 で埋め込む）
# 見出しの「仮」は、まだ専用の画像がなく、近い画像で代用しているもの
import os, sys, json, base64, io
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'art'))
import scene2px_v2 as scene2px
R = os.path.join(os.path.dirname(__file__), '..'); S = os.path.join(R, 'assets', 'scenes_src'); D = os.path.join(R, 'assets', 'scenes_dot'); os.makedirs(D, exist_ok=True)
W, H = 224, 176
# id: (元画像, 切り出し(左,上,右,下 の割合), 左右反転, メモ)
M = {
    'home': ('g_home.jpg', None, False, ''), 'home_w': ('p02.jpg', (0, 0.25, 1, 0.85), False, '雪の庭'),
    'hall': ('g_hall.jpg', None, False, ''), 'shop': ('g_shop.jpg', None, False, ''), 'pond': ('g_pond.jpg', None, False, ''),
    'houses0': ('g_houses0.jpg', None, False, ''), 'houses1': ('g_houses1.jpg', None, False, ''), 'houses2': ('g_houses2.jpg', None, False, ''),
    'barn': ('g_barn.jpg', None, False, ''), 'overview': ('g_overview.jpg', None, False, '谷の全景'), 'senpai': ('g_senpai.jpg', None, False, ''), 'youngh': ('g_youngh.jpg', None, False, ''),
    'pass': ('g_pass.jpg', None, False, ''), 'town': ('g_town.jpg', None, False, ''),
    'shrine': ('g_shrine_stone.jpg', None, False, ''), 'shrine_n': ('p19_shrine_night_clean.jpg', None, False, '初詣の夜'),
    'stream': ('g_stream.jpg', None, False, ''), 'stream_w': ('p03.jpg', (0, 0.36, 1, 0.86), False, '雪の暮れ'), 'stream_we': ('p01.jpg', (0, 0.3, 1, 0.9), False, '雪の夕方'),
    'f0': ('g_f0.jpg', None, False, '手入れ'), 'f1': ('g_f1.jpg', None, False, '少し荒れ'), 'f2': ('g_f2.jpg', None, False, '荒れ'), 'f3': ('g_f3.jpg', None, False, '耕作放棄'),
    'h0': ('g_h0.jpg', None, False, '畑 手入れ'), 'h1': ('g_h1.jpg', None, False, '畑 少し荒れ'), 'h2': ('g_h2.jpg', None, False, '畑 荒れ'), 'h3': ('g_h3.jpg', None, False, '畑 耕作放棄'),
    'f0_w': ('p03.jpg', (0, 0.52, 0.48, 0.8), False, '冬の田'),
    'okonomi': ('p12.jpg', (0, 0.12, 1, 0.88), False, 'お好み焼き'),
    # 電話の夜に父から届く季節の写真
    'ph_sep': ('p10.jpg', (0, 0.3, 1, 0.95), False, '9月 彼岸花の土手'), 'ph_nov': ('p18_kaki.jpg', None, False, '11月 柿'), 'ph_jan': ('p06.jpg', (0, 0.1, 1, 0.75), False, '1月 梅'), 'ph_may': ('p07.jpg', None, False, '5月 浮き草の田'),
    # タイトル（縦長）：川の同じ場所の秋と冬
    'title_a': ('p14.jpg', None, False, 'タイトル 秋', (196, 262)), 'title_w': ('p01.jpg', None, False, 'タイトル 冬', (196, 262)), 'title_s': ('g_river_s.jpg', None, False, 'タイトル 夏', (196, 262)),
}
out = {}
for k, v in M.items():
    src, box, flip, note = v[:4]; w0, h0 = v[4] if len(v) > 4 else (W, H)
    im = Image.open(os.path.join(S, src)).convert('RGB'); w, h = im.size
    if box: im = im.crop((int(w * box[0]), int(h * box[1]), int(w * box[2]), int(h * box[3])))
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    tmp = '/tmp/_scn.jpg'; im.save(tmp, quality=95)
    png = os.path.join(D, k + '.png')
    if not (os.path.exists(png) and len(sys.argv) > 1 and k not in sys.argv[1:]): scene2px.convert(tmp, png, w0, h0, 56, 0.5)
    b = io.BytesIO(); Image.open(png).convert('RGB').quantize(colors=56, method=Image.Quantize.MAXCOVERAGE, dither=Image.Dither.NONE).save(b, 'PNG', optimize=True)
    out[k] = base64.b64encode(b.getvalue()).decode()
    print(k, len(out[k]) // 1024, 'KB', note)
js = """// 場所の絵（写真・生成画像から作ったドット絵 224×176）。tools/scenes_pack.py が作る。手で書き換えない
(function (root) {
  const DATA = %s;
  const IMG = {}; let ready = 0; const total = Object.keys(DATA).length, waiters = [];
  if (typeof Image !== 'undefined') for (const [k, b] of Object.entries(DATA)) { const im = new Image(); im.onload = () => { if (++ready === total) waiters.splice(0).forEach(f => f()); }; im.src = 'data:image/png;base64,' + b; IMG[k] = im; }
  function get(k) { const im = IMG[k]; return im && im.complete && im.naturalWidth ? im : null; }
  root.SCENEIMG = { get, onReady(f) { if (ready === total) f(); else waiters.push(f); }, get ready() { return ready === total; } };
})(typeof window !== 'undefined' ? window : globalThis);
""" % json.dumps(out, separators=(',', ':'))
open(os.path.join(R, 'src', 'scenes_img.js'), 'w').write(js)
print('scenes_img.js', len(js) // 1024, 'KB')
