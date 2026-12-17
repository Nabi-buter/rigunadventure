// Reachability check: every exit and fish-bread must be reachable from the start.
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'maps.js'), 'utf8');
const MAPS = eval(src.replace('const MAPS =', '(') .replace(/;\s*$/, ')'));
const bridges = { park: [[20, 24], [21, 24], [30, 25], [50, 11], [50, 12]] };
const SOLID = new Set('#Tfr|H1234vPLB'.split(''));
let bad = 0;
for (const [name, rows] of Object.entries(MAPS)) {
  const h = rows.length, w = rows[0].length;
  const g = rows.map((r) => r.split(''));
  for (const [x, y] of bridges[name] || []) g[y][x] = 'i';
  let start; const fish = [], braz = {}, exits = [];
  g.forEach((r, y) => r.forEach((c, x) => {
    if (c === 'p') start = [x, y];
    if (c === 'F') fish.push([x, y]);
    if (c === 'E') exits.push([x, y]);
    if ('1234'.includes(c)) (braz[c] = braz[c] || []).push([x, y]);
  }));
  const open = new Set();
  let seen;
  for (let iter = 0; iter < 6; iter++) {
    seen = new Set([start + '']);
    const q = [start];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, c = (g[ny] || [])[nx];
        if (!c || seen.has(nx + ',' + ny)) continue;
        if (SOLID.has(c) || c === '~') continue;
        const gi = '!@$%'.indexOf(c);
        if (gi >= 0 && !open.has(gi + 1)) continue;
        seen.add(nx + ',' + ny); q.push([nx, ny]);
      }
    }
    // a brazier group is "lightable" if every brazier has a reachable neighbour
    for (const k in braz) {
      if (braz[k].every(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => seen.has(x + dx + ',' + (y + dy))))) open.add(+k);
    }
  }
  const miss = [...fish, ...exits].filter(([x, y]) => !seen.has(x + ',' + y));
  const unlit = Object.keys(braz).filter((k) => !open.has(+k));
  console.log(`${name}: ${fish.length} fish, ${exits.length} exit, gates open ${[...open]}, unreachable ${JSON.stringify(miss)}, unlit groups ${unlit}`);
  if (miss.length || unlit.length) bad++;
}
process.exit(bad ? 1 : 0);
