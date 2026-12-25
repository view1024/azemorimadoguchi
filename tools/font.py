# 使う文字だけを残したドット書体（woff2）を作り、base64で書き出す
import sys, base64, io
from fontTools import subset
from fontTools.ttLib import TTFont
text = open(sys.argv[1], encoding='utf-8').read()
chars = set(text)
for a, b in [(0x20, 0x7e), (0x3040, 0x309f), (0x30a0, 0x30ff), (0xff01, 0xff5e), (0x3000, 0x303f)]:
    chars.update(chr(c) for c in range(a, b + 1))
chars.update('ー…・「」『』（）〜！？％＋−×÷→←↑↓▼▲●○◆■□★☆♪')
chars = ''.join(sorted(c for c in chars if ord(c) >= 0x20))
opts = subset.Options(); opts.flavor = 'woff2'; opts.layout_features = []; opts.hinting = False; opts.name_IDs = ['*']; opts.notdef_outline = True
f = TTFont(sys.argv[2])
s = subset.Subsetter(opts); s.populate(text=chars); s.subset(f)
buf = io.BytesIO(); f.flavor = 'woff2'; f.save(buf)
open(sys.argv[3], 'w').write(base64.b64encode(buf.getvalue()).decode())
print('font', len(chars), 'chars', round(len(buf.getvalue()) / 1024, 1), 'KB')
