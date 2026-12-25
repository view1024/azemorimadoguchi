# assets/faces_dot/*.png → src/faces.js（色の表＋画素の番号を連長で縮めて base64。読み込み時にすぐ絵にできる）
import base64, json, os, sys
from PIL import Image
D = os.path.join(os.path.dirname(__file__), '..', 'assets', 'faces_dot')
out = {}
for f in sorted(os.listdir(D)):
    if not f.endswith('.png'): continue
    im = Image.open(os.path.join(D, f)).convert('RGBA'); w, h = im.size; px = list(im.getdata())
    pal = []; idx = []
    for r, g, b, a in px:
        if a < 128: idx.append(255); continue
        c = '%02x%02x%02x' % (r, g, b)
        if c not in pal: pal.append(c)
        idx.append(pal.index(c))
    assert len(pal) < 255, f
    rle = bytearray(); i = 0
    while i < len(idx):
        v = idx[i]; n = 1
        while i + n < len(idx) and idx[i + n] == v and n < 255: n += 1
        rle += bytes([n, v]); i += n
    out[f[:-4]] = {'w': w, 'h': h, 'p': ''.join(pal), 'd': base64.b64encode(bytes(rle)).decode()}
js = """// 人物の立ち絵（実写の生成画像から作ったドット絵 96×120）。tools/faces_pack.py が作る。手で書き換えない
(function (root) {
  const DATA = %s;
  const cache = {};
  function get(id) {
    if (cache[id]) return cache[id];
    const f = DATA[id]; if (!f) return null;
    const cv = root.PIX.canvas(f.w, f.h), c = cv.getContext('2d'), img = c.createImageData(f.w, f.h), o = img.data;
    const pal = []; for (let i = 0; i < f.p.length; i += 6) pal.push([parseInt(f.p.substr(i, 2), 16), parseInt(f.p.substr(i + 2, 2), 16), parseInt(f.p.substr(i + 4, 2), 16)]);
    const bin = atob(f.d); let k = 0;
    for (let i = 0; i < bin.length; i += 2) { const n = bin.charCodeAt(i), v = bin.charCodeAt(i + 1); for (let j = 0; j < n; j++, k++) { if (v === 255) continue; const q = k * 4; o[q] = pal[v][0]; o[q + 1] = pal[v][1]; o[q + 2] = pal[v][2]; o[q + 3] = 255; } }
    c.putImageData(img, 0, 0); cache[id] = cv; return cv;
  }
  root.FACES = { get, ids: Object.keys(DATA) };
})(typeof window !== 'undefined' ? window : globalThis);
""" % json.dumps(out, separators=(',', ':'))
open(os.path.join(os.path.dirname(__file__), '..', 'src', 'faces.js'), 'w').write(js)
print('faces.js', len(js) // 1024, 'KB', list(out))
