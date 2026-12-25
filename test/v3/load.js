// v3 の計算モジュールを Node で読み込む
const path = require('path');
const R = p => path.join(process.env.AZ_SRC || path.join(__dirname, '../../src'), p);
for (const k of ['TALK', 'AZ', 'WORLD', 'STORY', 'VISIT', 'PHONE', 'MOWSIM']) delete globalThis[k];
['core.js', 'world.js', 'story.js', 'visit.js', 'phone.js', 'mow3d.js'].forEach(f => delete require.cache[R(f)]);
const fs = require('fs');
delete require.cache[R('talk.js')]; globalThis.TALK = require(R('talk.js'));
for (const f of fs.readdirSync(R('talk')).filter(f => f.endsWith('.js')).sort()) { delete require.cache[R('talk/' + f)]; require(R('talk/' + f)); }
globalThis.AZ = require(R('core.js'));
globalThis.WORLD = require(R('world.js'));
globalThis.STORY = require(R('story.js'));
globalThis.VISIT = require(R('visit.js'));
globalThis.PHONE = require(R('phone.js'));
globalThis.MOWSIM = require(R('mow3d.js'));
module.exports = { TALK: globalThis.TALK, AZ: globalThis.AZ, W: globalThis.WORLD, S: globalThis.STORY, V: globalThis.VISIT, P: globalThis.PHONE, M: globalThis.MOWSIM };
