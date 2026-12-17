// validates level geometry: node tools/check_levels.js
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../src/levels.js', 'utf8');
let LEVELS;
try { LEVELS = new Function(src + ';return LEVELS;')(); } catch (e) { console.log('ERROR', e.message); process.exit(1); }
LEVELS.forEach((lv, i) => {
  const w = lv.map[0].length;
  const bad = lv.map.map((r, j) => r.length !== w ? j + ':' + r.length : null).filter(Boolean);
  const cnt = {}; for (const r of lv.map) for (const c of r) cnt[c] = (cnt[c] || 0) + 1;
  console.log('level', i, 'size', w, 'x', lv.map.length, 'bad', bad.join(','), 'P', cnt.P, 'E', cnt.E || 0, 'shards', cnt['*'] || 0, 'gems', cnt.o, 'signs', cnt['?'] || 0, '/', lv.signs.length, 'C', cnt.C || 0);
});
