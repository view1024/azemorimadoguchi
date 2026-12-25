// 単一HTMLにまとめる：node build.js → dist/index.html と dist/小谷の夏休み.html
// 文字はドット書体（DotGothic16, OFL）から、ゲームで使う文字だけを残して埋め込む（tools/font.py、fonttools が要る）
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const read = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
let html = read('shell.html');
const parts = { CORE: 'core.js', WORLD: 'world.js', VISIT: 'visit.js', STORY: 'story.js', PHONE: 'phone.js', PIXEL: 'pixel.js', MAP2D: 'map2d.js', OKONOMI: 'okonomi.js', OKOYAKI: 'okoyaki.js', RENDER: 'render.js', SCENEIMG: 'scenes_img.js', SCENE: 'scene.js', MOW: 'mow3d.js', FACES: 'faces.js', APP: 'app.js' };
for (const [k, f] of Object.entries(parts)) html = html.replace(`/*${k}*/`, () => read(f));
// v3.18：会話の仕組み（talk.js）と、人ごとの会話（src/talk/*.js）
html = html.replace('/*TALK*/', () => [read('talk.js'), ...fs.readdirSync(path.join(__dirname, 'src', 'talk')).filter(f => f.endsWith('.js')).sort().map(f => read('talk/' + f))].join('\n'));
html = html.replace('/*TITLEIMG*/', () => fs.readFileSync(path.join(__dirname, 'assets', 'title_odani.png')).toString('base64'));
const txt = path.join(__dirname, 'dist', '.chars.txt'), b64 = path.join(__dirname, 'dist', '.font.b64');
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(txt, html);
execFileSync('python3', [path.join(__dirname, 'tools', 'font.py'), txt, path.join(__dirname, 'assets', 'DotGothic16.ttf'), b64], { stdio: 'inherit' });
html = html.replace('/*FONT*/', () => fs.readFileSync(b64, 'utf8'));
fs.unlinkSync(txt); fs.unlinkSync(b64);
fs.writeFileSync(path.join(__dirname, 'dist', 'index.html'), html);
fs.writeFileSync(path.join(__dirname, 'index.html'), html);   // GitHub Pages（main の / から公開）用に、いちばん上にも置く
fs.writeFileSync(path.join(__dirname, 'dist', '小谷の夏休み.html'), html);
console.log('built', (html.length / 1024).toFixed(1), 'KB');
