const fs=require('fs'),path=require('path');const R=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
let h=R('mihon_shell.html');
const safe=s=>s.replace(/<\/script/gi,'<\\/script');
h=h.replace('<script>/*MAP2D*/</script>',()=>'<script>'+safe(R('../../src/map2d.js'))+'</script>').replace('<script>/*SFC*/</script>',()=>'<script>'+safe(R('sfc.js'))+'</script>').replace('<script>/*FACES*/</script>',()=>'<script>'+safe(R('faces.js'))+'</script>').replace('<script>/*SCENES*/</script>',()=>'<script>'+safe(R('scenes.js'))+'</script>');
fs.mkdirSync(path.join(__dirname,'../../dist'),{recursive:true});fs.writeFileSync(path.join(__dirname,'../../dist/art_gallery.html'),h);console.log('bytes',h.length);
