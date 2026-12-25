# 人物の立ち絵（実写の生成画像 → ドット絵）
- 元画像：assets/faces_src/<id>.jpg（Geminiで実写風に生成、4:5、無地ベージュ背景）
- 変換：tools/art/deform_b.py <元画像> <出力> 0.10 0.25 36 2 0.95
  - 2026-12-23 決定：デフォルメ「弱」（頭+10%、目の周り+25%、ならし2回、36色、体の横幅95%）
  - 128×160、背景透明、輪郭1画素（左上は濃い、右下は茶）
- 必要なもの：rembg（isnet-general-use）、OpenCV の YuNet 顔検出モデル（/home/claude/models/yunet.onnx）

## 2026-12-23 決定：本採用は assets/faces_dot（96×120・22色のドット絵）
- 変換：tools/art/pixelart.py <元画像> <出力> 96 120 22（デフォルメ弱、色を混ぜずに縮める、明暗の境目に線）
- 仕上げ：tools/art/touchup.py（組合長の眼鏡、若手の手ぬぐいの水玉を描き足し）
