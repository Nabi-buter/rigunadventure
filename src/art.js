// =============================================================
//  ART: pixel painter, hand-authored sprite grids, tile baking,
//  parallax backgrounds and decor.  Everything here is pixel
//  art built at load time — no smoothing, curated palettes.
//  (The two main characters are NOT drawn here: they come from
//  the original drawings, see chardata.js / tools/build_sprites.py)
// =============================================================
'use strict';

function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const _rgbCache = {};
function hexToRgb(h) {
  if (_rgbCache[h]) return _rgbCache[h];
  const s = h.replace('#', '');
  return (_rgbCache[h] = [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]);
}
function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const BAYER4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const bayer = (x, y) => (BAYER4[y & 3][x & 3] + 0.5) / 16;
// cheap value noise
function hash2(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s = 0, o = 3) { let t = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { t += vnoise(x * f, y * f, s + i * 17) * a; a *= 0.5; f *= 2; } return t / (1 - Math.pow(0.5, o)); }

// ---------- Pixel painter over ImageData ----------
class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.c = makeCanvas(w, h); this.g = this.c.getContext('2d'); this.id = this.g.createImageData(w, h); this.d = this.id.data; }
  set(x, y, col, a = 255) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h || !col) return;
    const c = typeof col === 'string' ? hexToRgb(col) : col, i = (y * this.w + x) * 4;
    if (a < 255 && this.d[i + 3]) { const k = a / 255; this.d[i] += (c[0] - this.d[i]) * k; this.d[i + 1] += (c[1] - this.d[i + 1]) * k; this.d[i + 2] += (c[2] - this.d[i + 2]) * k; return; }
    this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = a;
  }
  a(x, y) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0; return this.d[(y * this.w + x) * 4 + 3]; }
  rgb(x, y) { const i = ((y | 0) * this.w + (x | 0)) * 4; return [this.d[i], this.d[i + 1], this.d[i + 2]]; }
  rect(x, y, w, h, col) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, col); }
  disc(cx, cy, r, col, fn) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy; if (dx * dx + dy * dy <= r * r) this.set(x, y, fn ? fn(x, y, dx, dy) : col);
    }
  }
  ellipse(cx, cy, rx, ry, col, fn) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) this.set(x, y, fn ? fn(x, y, dx, dy) : col);
    }
  }
  line(x0, y0, x1, y1, col) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (; ;) { this.set(x0, y0, col); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  // outline every opaque region with col (outside, 4-neighbour)
  outline(col) {
    const m = new Uint8Array(this.w * this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!this.a(x, y) && (this.a(x + 1, y) || this.a(x - 1, y) || this.a(x, y + 1) || this.a(x, y - 1))) m[y * this.w + x] = 1;
    for (let i = 0; i < m.length; i++) if (m[i]) this.set(i % this.w, (i / this.w) | 0, col);
  }
  done() { this.g.putImageData(this.id, 0, 0); return this.c; }
}

// ---------- Global palette for hand-authored grids ----------
const INK = '#1b1424';
const GP = {
  k: INK, K: '#2e2338', '.': null,
  // greens (slime / goblin)
  g: '#7fd35b', G: '#4ea443', d: '#2d7039', D: '#1d4a2f', l: '#d8ff9e',
  // purples (bat / wisp)
  p: '#8b5fbf', P: '#5d3d8f', q: '#3b275e', Q: '#b993e6',
  // reds / oranges
  r: '#ff4d5e', R: '#b82e45', o: '#ff9a3c', O: '#c2562a', y: '#ffd84d', Y: '#ffefa6',
  // browns
  b: '#9b6a43', B: '#6b4530', n: '#45291f', N: '#2c1b17',
  // greys / bone / steel
  w: '#ffffff', W: '#e9e4dc', s: '#c3bcc7', S: '#8b8396', m: '#5d566a', M: '#3c3747',
  // blues / cyan
  c: '#7ef0ff', C: '#36b5e0', u: '#2a6fb3', U: '#1d3f7a',
  // skin-ish (goblin face)
  e: '#b8e07a', E: '#80b04a',
  // gold
  a: '#ffcf3f', A: '#e0902a', z: '#fff3b0', Z: '#a5571d',
};
function grid(src, pal = GP) {
  const rows = src.split('\n').filter(r => r.trim().length).map(r => r.replace(/^\s+/, '').replace(/\s+$/, ''));
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  const p = new Pix(w, h);
  rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) { const col = pal[r[x]]; if (col) p.set(x, y, col); } });
  return p.done();
}
function flipX(img) { const c = makeCanvas(img.width, img.height), g = c.getContext('2d'); g.translate(img.width, 0); g.scale(-1, 1); g.drawImage(img, 0, 0); return c; }
function tint(img, col) { const c = makeCanvas(img.width, img.height), g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); return c; }
function pair(img) { return { r: img, l: flipX(img), w: tint(img, '#ffffff') }; }

// =============================================================
//  SPRITES
// =============================================================
const SPR = {};
const CH = {}; // character images from the original drawings

function loadCharacters() {
  const jobs = [];
  for (const k in CHARDATA) {
    const d = CHARDATA[k];
    jobs.push(new Promise(res => {
      const im = new Image();
      im.onload = () => {
        const c = makeCanvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0);
        CH[k] = { img: c, white: tint(c, '#ffffff'), red: tint(c, '#ff3048'), dark: tint(c, '#1b1424'), ax: d.ax, ay: d.ay, w: d.w, h: d.h };
        res();
      };
      im.onerror = res; im.src = d.url;
    }));
  }
  return Promise.all(jobs);
}

function buildSprites() {
  // ---- Slime (2 frames) ----
  SPR.slime = [grid(`
    .....kkkkkk.....
    ...kkggggggkk...
    ..kglwgggggggk..
    .kglwggggggggGk.
    .kgggggggggggGk.
    kgggkkggggkkgGGk
    kgggkwggggkwgGGk
    kggggggggggggGGk
    kGgggggrrgggGGGk
    kGGGgggggggGGGdk
    .kdddGGGGGGddddk
    ..kkkkkkkkkkkkk.`), grid(`
    ................
    ......kkkkk.....
    ...kkkgggggkkk..
    ..kglwggggggggk.
    .kglwgggggggggGk
    kggggkkgggkkgGGk
    kggggkwgggkwgGGk
    kgggggggggggGGGk
    kGGggggrrgggGGdk
    kdGGGGGGGGGGGddk
    .kkkkkkkkkkkkkk.`)].map(pair);
  // ---- Thorn snail: spiky shell, safe only to headbutt ----
  SPR.snail = [grid(`
    .......k..k.......
    ......kwk.kwk.k...
    ..k...ksk.ksk.kwk.
    .kwk.kQPPkkPPkksk.
    .ksk.kQQPPPPPPPPk.
    ..kPkQPPqqqqPPPPPk
    ..kPQPqqkkkqqPPPPk
    ...kPPqk.kkqqPPPk.
    ...kPPqqkkqqPPPPk.
    kk.kkPPPqqqPPPPkk.
    kekkkkkPPPPPPkkeek
    keEeekkkkkkkkeeeEk
    kEEEEEEEEEEEEEEEEk
    .kkkkkkkkkkkkkkkk.`), grid(`
    ..................
    .......k..k.......
    ......kwk.kwk.k...
    ..k...ksk.ksk.kwk.
    .kwk.kQPPkkPPkksk.
    .ksk.kQQPPPPPPPPk.
    ..kPkQPPqqqqPPPPPk
    ..kPQPqqkkkqqPPPPk
    ...kPPqk.kkqqPPPk.
    kk.kPPPqqqqqPPPkk.
    kekkkkkPPPPPPkkeek
    keEEekkkkkkkkeeeEk
    kEEEEEEEEEEEEEEEEk`)].map(pair);
  // ---- Bat (2 frames) ----
  SPR.bat = [grid(`
    k...............k
    kk.............kk
    kQk...k...k...kQk
    kpQk..kk.kk..kQpk
    kppQk.kpkpk.kQppk
    .kppQkpPpPpkQppk.
    .kpppQPrPrPQpppk.
    ..kkppPPPPPppkk..
    ....kkPwPwPkk....
    ......kkkkk......`), grid(`
    ......k...k......
    ......kk.kk......
    .....kkpkpkk.....
    ..kkkQpPpPpQkkk..
    .kQQppPrPrPppQQk.
    kQppppPPPPPppppQk
    kpppkkPwPwPkkpppk
    kppk..kkkkk..kppk
    kpk...........kpk
    kk.............kk`)].map(pair);
  // ---- Goblin with round shield (faces right). Shield blocks headbutts from the front ----
  SPR.goblin = [grid(`
    ....kkkkkk......
    ...kSsssssk.....
    ..kSswsssssk....
    ..kSsssssssk....
    ..kMSSSSSSSk....
    ..keeeeeeeek....
    .keekeeeekek....
    .keeeEeeeeEkk...
    ..keeerrreekbk..
    ...kkeeeekkbBbk.
    ..kmmMMMMmkbaBbk
    .kemmMMMMmkbBbBk
    .keemmMMmmkbaBbk
    ..kkmmmmmmkbBbBk
    ...kMMMMMMkbaBbk
    ...kMMkkMMkkbBk.
    ...knnk.knnk.k..
    ..kNNNk.kNNNk...
    ..kkkkk.kkkkk...`), grid(`
    ................
    ....kkkkkk......
    ...kSsssssk.....
    ..kSswsssssk....
    ..kSsssssssk....
    ..kMSSSSSSSk....
    ..keeeeeeeek....
    .keekeeeekek....
    .keeeEeeeeEkk...
    ..keeerrreekbk..
    ...kkeeeekkbBbk.
    ..kmmMMMMmkbaBbk
    .kemmMMMMmkbBbBk
    .keemmMMmmkbaBbk
    ..kkmmmmmmkbBbBk
    ...kMMMMMMkbaBbk
    ..knnkkkknnkbBk.
    .kNNNk..kNNNkk..`)].map(pair);
  // ---- Skeleton archer (faces right) ----
  SPR.skel = [grid(`
    ....kkkkk.......
    ...kWWWWWk......
    ..kWwWWWWWk.....
    ..kWWkkWkkk..k..
    ..kWWkrWkrk.kbk.
    ..kWWWWWWWk.kb.k
    ...kWkWkWk..kb.k
    ....kkkkk...kb.k
    ...kSkWkSk.kbk.k
    ..kSWkWkWSkkbk.k
    ..kWkWWWkWWWWk.k
    ...kkWkWkkkbk..k
    ....kWWWk..kb..k
    ....kSkSk..kbk.k
    ....kWkWk...kb.k
    ...kWk.kWk..kbkk
    ...kWk.kWk...kk.
    ..kWWk.kWWk.....
    ..kkkk.kkkk.....`), grid(`
    ....kkkkk.......
    ...kWWWWWk......
    ..kWwWWWWWk.....
    ..kWWkkWkkk...k.
    ..kWWkrWkrk..kbk
    ..kWWWWWWWk.kbk.
    ...kWkWkWk..kbk.
    ....kkkkk..kbk..
    ...kSkWkSkkWWWWk
    ..kSWkWkWSWWkbk.
    ..kWkWWWkWkkkbk.
    ...kkWkWkk...kbk
    ....kWWWk.....kb
    ....kSkSk.....kb
    ....kWkWk.....kb
    ...kWk.kWk....kk
    ...kWk.kWk......
    ..kWWk.kWWk.....
    ..kkkk.kkkk.....`)].map(pair);
  // ---- small things ----
  SPR.heart = grid(`
    .kk...kk.
    krrk.kwrk
    krrrkrrrk
    kRrrrrrrk
    .kRrrrrk.
    ..kRrrk..
    ...kRk...
    ....k....`);
  SPR.heartEmpty = grid(`
    .kk...kk.
    kMMk.kMMk
    kMmMkMmMk
    kMmmmmmMk
    .kMmmmMk.
    ..kMmMk..
    ...kMk...
    ....k....`);
  SPR.shard = grid(`
    ......k......
    .....kzk.....
    .....kzk.....
    ....kzaak....
    kkkkzzaaAkkkk
    kzzzzaaaaAAAk
    .kkzaaaaaAkk.
    ...kaaaaAk...
    ...kaAkAAk...
    ..kaAk.kAAk..
    ..kAk...kAk..
    .kAk.....kAk.
    .kk.......kk.`);
  SPR.shardEmpty = tint(SPR.shard, '#3c3747');
  SPR.gemIcon = grid(`
    ..kkkkk..
    .kcwcCCk.
    kcwcccCuk
    kkkkkkkkk
    .kccCCuk.
    ..kcCuk..
    ...kuk...
    ....k....`);
  SPR.arrow = pair(grid(`
    k.k......kk.
    .kbbbbbbbbsk
    k.k......kk.`));
  SPR.sign = grid(`
    .kkkkkkkkkkkkkk.
    kbbbbbbbbbbbbbbk
    kbBnnnnnnnnnnBbk
    kbbbbbbbbbbbbbbk
    kbBnnnnnnnnBbbbk
    kbbbbbbbbbbbbbbk
    kBBBBBBBBBBBBBBk
    .kkkkkkbBkkkkkk.
    ......kbBk......
    ......kbBk......
    ......kbBk......
    .....kbbBBk.....`);
  SPR.star = grid(`
    ...k...
    ..kyk..
    kkkykkk
    kyyyyyk
    .kyyyk.
    .kykyk.
    .kk.kk.`);
  SPR.stars = (() => { const c = makeCanvas(22, 8), g = c.getContext('2d'); g.drawImage(SPR.star, 0, 1); g.drawImage(SPR.star, 8, 0); g.drawImage(SPR.star, 15, 1); return c; })();
  SPR.mushroom = [grid(`
    ....kkkkkkkk....
    ..kkrrwwrrrrkk..
    .krrrwwwrrrwwrk.
    krrrrrrrrrrwwrrk
    kRrwwrrrrrrrrrRk
    kRRwwrrrrwwrrRRk
    .kRRRRRRRRRRRRk.
    ..kkkkWWWWkkkk..
    .....kWWsWk.....
    .....kWWsWk.....
    ....kkWWsWkk....
    ....kkkkkkkk....`), grid(`
    ................
    ................
    ....kkkkkkkk....
    .kkkrrwwrrrrkkk.
    krrrrwwwrrrwwrrk
    kRrwwrrrrrrrrrRk
    kRRRRRRRRRRRRRRk
    .kkkkkkkkkkkkkk.
    .....kWWsWk.....
    ....kkWWsWkk....
    ....kkkkkkkk....
    ................`)];
}

// =============================================================
//  THEMES
// =============================================================
const THEMES = {
  forest: {
    name: 'forest', fog: '#cfe9d8',
    grass: ['#c8f27a', '#8fd14f', '#5fae3c', '#3c8233', '#275e2a'],
    dirt: ['#8a5e3e', '#6e4a33', '#553826', '#3f2a1f', '#2c1d17'],
    stone: ['#b7b09f', '#8e8676', '#655e55'],
    edge: '#1e1416', liquid: { top: '#9ef0d8', body: '#3fa58e', deep: '#246b63', hurt: true },
    plank: ['#c98f52', '#9b6a3c', '#6b4527', '#43291a'],
    spike: ['#e8e2d0', '#a89f8a', '#5e5648'],
  },
  cave: {
    name: 'cave', fog: '#3a2f63',
    grass: ['#d6ccff', '#aa9cee', '#8474c8', '#63559e', '#463a78'],
    dirt: ['#6e62a0', '#584c88', '#45396e', '#332a56', '#231d3e'],
    stone: ['#8c86b8', '#625b8e', '#433d68'],
    edge: '#110d1e', liquid: { top: '#b4f3ff', body: '#3c8fc8', deep: '#22508a', hurt: true },
    plank: ['#c2b8e6', '#9488c4', '#685d98', '#3f3666'],
    spike: ['#c9fbff', '#7ee0f2', '#3a8fb8'],
  },
  castle: {
    name: 'castle', fog: '#4a1d2e',
    grass: ['#b9a7b8', '#8f7c90', '#6c5a70', '#4e3f54', '#33283a'],
    dirt: ['#6c5a70', '#574760', '#45384d', '#33293b', '#22192a'],
    stone: ['#a796a8', '#7a6a80', '#55475d'],
    edge: '#140c16', liquid: { top: '#fff1a0', body: '#ff7a2e', deep: '#c22f2f', hurt: true, lava: true },
    plank: ['#a06a45', '#7a4b30', '#55311f', '#341b12'],
    spike: ['#e9e4f0', '#a89cb5', '#5e5470'],
  },
};
THEMES.throne = Object.assign({}, THEMES.castle, { name: 'throne' });

// =============================================================
//  TILE BAKING — the whole static tile layer of a level is painted
//  once into a canvas, so every pixel can look at its neighbours.
// =============================================================
function bakeLevelTiles(lv) {
  const T = THEMES[lv.theme], W = lv.tw * TS, H = lv.th * TS;
  const P = new Pix(W, H);
  const solidAt = (tx, ty) => tx < 0 || tx >= lv.tw ? lv.isSolidCh(lv.ch(clamp(tx, 0, lv.tw - 1), ty)) : ty >= lv.th ? lv.isSolidCh(lv.ch(tx, lv.th - 1)) : ty < 0 ? false : lv.isSolidCh(lv.ch(tx, ty));
  const ground = (tx, ty) => { const c = tx < 0 || tx >= lv.tw ? lv.ch(clamp(tx, 0, lv.tw - 1), ty) : lv.ch(tx, ty); return c === '#'; };
  // per-pixel "depth below surface" for every column
  const depth = new Int16Array(W * H);
  for (let x = 0; x < W; x++) {
    let d = 0;
    for (let y = 0; y < H; y++) { const tx = (x / TS) | 0, ty = (y / TS) | 0; if (ground(tx, ty)) { d++; depth[y * W + x] = d; } else d = 0; }
  }
  // horizontal distance to air (for side shading)
  const sideD = (x, y) => {
    let best = 99; const ty = (y / TS) | 0;
    for (let k = 1; k < 12; k++) { if (!ground(((x - k) / TS) | 0, ty) || !ground(((x + k) / TS) | 0, ty)) { best = k; break; } }
    return best;
  };
  const seed = lv.index * 977 + 13;
  const th = T.name;
  // back wall behind enclosed pockets (air with a ground lid that does not reach the top of the map)
  for (let tx = 0; tx < lv.tw; tx++) {
    let lidTop = -1, inLid = false;
    for (let ty = 0; ty < lv.th; ty++) {
      const gnd = ground(tx, ty);
      if (gnd && !inLid) { inLid = true; lidTop = ty; }
      if (!gnd && inLid) inLid = false;
      if (!gnd && lidTop > 2 && !inLid) {
        // only if there is ground below too (a pocket, not an overhang)
        let floor = false; for (let k = ty + 1; k < Math.min(lv.th, ty + 6); k++) if (ground(tx, k)) { floor = true; break; }
        if (!floor) continue;
        for (let y = ty * TS; y < ty * TS + TS; y++) for (let x = tx * TS; x < tx * TS + TS; x++) {
          const n = fbm(x / 9, y / 9, seed + 40, 2);
          const base = th === 'castle' || th === 'throne' ? ((y % 8 === 7 || ((x + ((y / 8 | 0) % 2) * 8) % 16) === 15) ? T.dirt[4] : T.dirt[3]) : (n > 0.55 ? T.dirt[3] : T.dirt[4]);
          P.set(x, y, mixHex(base, '#000000', 0.25));
        }
      }
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const tx = (x / TS) | 0, ty = (y / TS) | 0;
    if (!ground(tx, ty)) continue;
    const d = depth[y * W + x];
    const sd = sideD(x, y);
    // surface wobble so the grass line is organic
    const wob = Math.round(vnoise(x / 5, 0, seed) * 2.4);
    let col;
    if (th === 'castle' || th === 'throne') {
      // masonry
      const by = y % 8, row = (y / 8) | 0, off = row % 2 ? 8 : 0, bx = (x + off) % 16;
      const bid = hash2(((x + off) / 16) | 0, row, seed);
      const dd = Math.min(d, sd * 2);
      let tone = dd < 3 ? 0 : dd < 20 ? 1 : dd < 56 ? 2 : 3;
      if (bayer(x, y) < ((dd % 20) / 20) * 0.5 && tone < 3 && dd >= 3) tone++;
      col = T.dirt[tone];
      if (bid < 0.18 && tone > 0) col = mixHex(col, '#2a1d30', 0.25);
      if (bid > 0.85 && tone < 3) col = mixHex(col, '#8a7a8e', 0.15);
      if (by === 7 || bx === 15) col = T.dirt[Math.min(4, tone + 2)];
      else if ((by === 0 || bx === 0) && tone < 3) col = mixHex(col, '#ffffff', 0.08);
      if (d <= 4) col = d === 1 ? T.stone[0] : d === 4 ? T.edge : T.stone[1];
      if (d <= 3 && x % 24 === 0) col = T.stone[2];
    } else {
      const dd = Math.min(d - wob, sd * 3 + 2);
      let tone = dd < 8 ? 0 : dd < 22 ? 1 : dd < 44 ? 2 : dd < 80 ? 3 : 4;
      const band = [8, 22, 44, 80, 999][tone], prev = [0, 8, 22, 44, 80][tone];
      if (tone < 4 && bayer(x, y) < Math.max(0, (dd - (band - 5)) / 5)) tone++;
      col = T.dirt[tone];
      // texture: noise speckle
      const n = fbm(x / 7, y / 7, seed, 2);
      if (n > 0.68 && tone < 4) col = T.dirt[tone + 1];
      else if (n < 0.24 && tone > 0) col = mixHex(col, T.dirt[tone - 1], 0.6);
      // surface layer (grass / moss / crystal crust)
      const gl = 5 + wob;
      if (d <= gl) {
        const gt = d <= 1 ? 0 : d <= 2 ? 1 : d <= gl - 2 ? 2 : d <= gl - 1 ? 3 : 4;
        col = T.grass[gt];
        if (gt === 2 && hash2(x, y, seed + 3) < 0.12) col = T.grass[1];
      } else if (d <= gl + 1) col = T.dirt[3];
    }
    // side & bottom rims
    const left = !ground(((x - 1) / TS) | 0, ty) || x === 0 && false, right = !ground(((x + 1) / TS) | 0, ty);
    const below = !ground(tx, ((y + 1) / TS) | 0);
    if (left || right || below) col = T.edge;
    else {
      const l2 = !ground(((x - 2) / TS) | 0, ty), r2 = !ground(((x + 2) / TS) | 0, ty), b2 = !ground(tx, ((y + 2) / TS) | 0);
      if (b2) col = mixHex(col, T.edge, 0.55);
      else if (l2 && d > 3) col = mixHex(col, '#ffffff', 0.1);
      else if (r2 && d > 3) col = mixHex(col, T.edge, 0.35);
    }
    P.set(x, y, col);
  }
  // round off outer top corners (1px notch + 2px) for organic silhouettes
  for (let ty = 0; ty < lv.th; ty++) for (let tx = 0; tx < lv.tw; tx++) {
    if (!ground(tx, ty) || ground(tx, ty - 1)) continue;
    const x0 = tx * TS, y0 = ty * TS;
    if (!solidAt(tx - 1, ty)) { P.set(x0, y0, null); P.d[(y0 * W + x0) * 4 + 3] = 0; P.d[(y0 * W + x0 + 1) * 4 + 3] = 0; P.d[((y0 + 1) * W + x0) * 4 + 3] = 0; P.set(x0 + 1, y0 + 1, T.edge); P.set(x0 + 2, y0, T.edge); P.set(x0, y0 + 2, T.edge); }
    if (!solidAt(tx + 1, ty)) { const xr = x0 + TS - 1; P.d[(y0 * W + xr) * 4 + 3] = 0; P.d[(y0 * W + xr - 1) * 4 + 3] = 0; P.d[((y0 + 1) * W + xr) * 4 + 3] = 0; P.set(xr - 1, y0 + 1, T.edge); P.set(xr - 2, y0, T.edge); P.set(xr, y0 + 2, T.edge); }
  }
  // surface decoration: grass blades / crystals / cracks along exposed tops
  for (let ty = 0; ty < lv.th; ty++) for (let tx = 0; tx < lv.tw; tx++) {
    if (!ground(tx, ty) || ground(tx, ty - 1) || lv.isSolidCh(lv.ch(tx, ty - 1))) continue;
    const x0 = tx * TS, y0 = ty * TS;
    for (let i = 1; i < TS - 1; i++) {
      const x = x0 + i, r = hash2(x, ty, seed + 5);
      if (th === 'forest') {
        if (r < 0.45) { const h = 1 + ((r * 7) | 0) % 3; for (let k = 1; k <= h; k++) P.set(x, y0 - k, k === h ? T.grass[0] : T.grass[1]); }
        if (r > 0.965) { P.set(x, y0 - 3, hash2(x, 1, seed) < 0.5 ? '#ffe36b' : '#ff8fb0'); P.set(x, y0 - 2, T.grass[2]); P.set(x, y0 - 1, T.grass[2]); }
      } else if (th === 'cave') {
        if (r < 0.15) { P.set(x, y0 - 1, T.grass[1]); }
        if (r > 0.94 && i > 2 && i < 13) { for (let k = 1; k <= 4; k++) { P.set(x, y0 - k, k > 3 ? '#e6fcff' : '#7ef0ff'); if (k < 3) P.set(x + 1, y0 - k, '#36b5e0'); } P.set(x - 1, y0 - 1, '#36b5e0'); }
      } else {
        if (r > 0.9) P.set(x, y0 + 2, T.edge);
      }
    }
  }
  // hanging roots / drips under ceilings
  for (let ty = 0; ty < lv.th; ty++) for (let tx = 0; tx < lv.tw; tx++) {
    if (!ground(tx, ty) || ground(tx, ty + 1) || lv.isSolidCh(lv.ch(tx, ty + 1)) || ty + 1 >= lv.th) continue;
    const y0 = ty * TS + TS;
    for (let i = 2; i < TS - 2; i++) {
      const x = tx * TS + i, r = hash2(x, ty, seed + 9);
      if (th === 'forest' && r < 0.09) { const h = 2 + ((r * 100) | 0) % 6; for (let k = 0; k < h; k++) P.set(x + (k > 3 ? 1 : 0), y0 + k, k === h - 1 ? T.grass[1] : T.dirt[3]); }
      if (th === 'cave' && r < 0.07) { const h = 2 + ((r * 100) | 0) % 5; for (let k = 0; k < h; k++) { P.set(x, y0 + k, T.dirt[2]); if (k < h - 2) P.set(x + 1, y0 + k, T.dirt[3]); } }
      if ((th === 'castle' || th === 'throne') && r < 0.03) { for (let k = 0; k < 5; k++) P.set(x, y0 + k, k % 2 ? '#3c3747' : '#5d566a'); }
    }
  }
  // stones embedded in dirt (forest/cave)
  if (th === 'forest' || th === 'cave') {
    const R = mulberry32(seed);
    for (let n = 0; n < lv.tw * lv.th * 0.05; n++) {
      const x = (R() * W) | 0, y = (R() * H) | 0;
      if (depth[y * W + x] < 14 || sideD(x, y) < 6) continue;
      const rx = 2 + R() * 3, ry = 1.5 + R() * 2;
      let ok = true;
      for (let j = -3; j <= 3 && ok; j++) for (let i = -5; i <= 5; i++) if (depth[clamp(y + j, 0, H - 1) * W + clamp(x + i, 0, W - 1)] < 10) { ok = false; break; }
      if (!ok) continue;
      P.ellipse(x, y, rx + 1, ry + 1, null, (px, py) => mixHex(rgbToHex(P.rgb(px, py)), T.edge, 0.45));
      P.ellipse(x, y, rx, ry, null, (px, py, dx, dy) => dy < -0.3 && dx < 0.4 ? T.stone[0] : dy > 0.4 ? T.stone[2] : T.stone[1]);
    }
  }
  // one-way platforms & spikes & solid blocks other than '#'
  for (let ty = 0; ty < lv.th; ty++) for (let tx = 0; tx < lv.tw; tx++) {
    const c = lv.ch(tx, ty), x0 = tx * TS, y0 = ty * TS;
    if (c === '=') drawPlank(P, T, x0, y0, lv.ch(tx - 1, ty) !== '=', lv.ch(tx + 1, ty) !== '=');
    else if (c === '^') drawSpike(P, T, x0, y0, 1);
    else if (c === 'v') drawSpike(P, T, x0, y0, -1);
  }
  return P.done();
}
function rgbToHex(c) { return '#' + c.map(v => (v | 0).toString(16).padStart(2, '0')).join(''); }

function drawPlank(P, T, x0, y0, capL, capR) {
  const pl = T.plank;
  for (let y = 0; y < 7; y++) for (let x = 0; x < TS; x++) {
    let col = y === 0 ? T.edge : y === 1 ? pl[0] : y < 5 ? pl[1] : y === 5 ? pl[2] : T.edge;
    if (y > 1 && y < 5 && hash2(x0 + x, y, 7) < 0.12) col = pl[2];
    if ((x0 + x) % 8 === 0 && y > 0 && y < 6) col = pl[3];
    P.set(x0 + x, y0 + y, col);
  }
  if (capL) for (let y = 0; y < 7; y++) P.set(x0, y0 + y, T.edge);
  if (capR) for (let y = 0; y < 7; y++) P.set(x0 + TS - 1, y0 + y, T.edge);
  // support brackets
  if (T.name === 'forest' || T.name === 'castle' || T.name === 'throne') {
    for (const bx of [3, 12]) for (let y = 7; y < 10; y++) { P.set(x0 + bx, y0 + y, T.edge); P.set(x0 + bx - 1 + (y - 7), y0 + y, pl[2]); }
  } else {
    for (let y = 7; y < 9; y++) for (let x = 2; x < 14; x++) if (hash2(x0 + x, y, 3) < 0.5 - (y - 7) * 0.25) P.set(x0 + x, y0 + y, pl[3]);
  }
}
function drawSpike(P, T, x0, y0, dir) {
  const s = T.spike;
  for (let k = 0; k < 2; k++) {
    const bx = x0 + k * 8;
    for (let y = 0; y < 10; y++) {
      const hw = Math.floor((y + 1) * 4 / 10);
      for (let x = -hw; x <= hw; x++) {
        const px = bx + 4 + x - (x >= 0 ? 0 : 0), py = dir > 0 ? y0 + 6 + y : y0 + 9 - y;
        const col = x === -hw || x === hw ? T.edge : x < 0 ? s[0] : x === 0 ? s[1] : s[2];
        P.set(px, py, col);
      }
    }
  }
  const by = dir > 0 ? y0 + 15 : y0;
  for (let x = 0; x < TS; x++) P.set(x0 + x, by, T.edge);
}

// =============================================================
//  BACKGROUNDS (parallax layers, each tileable horizontally)
// =============================================================
function skyGradient(P, stops, h) {
  // stops: [[pos, hex]...] ; ordered dithering between bands
  for (let y = 0; y < h; y++) {
    const t = y / (h - 1);
    let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
    const [p0, c0] = stops[i], [p1, c1] = stops[i + 1];
    const k = clamp((t - p0) / (p1 - p0), 0, 1);
    const steps = 5, q = k * steps, lo = Math.floor(q), fr = q - lo;
    for (let x = 0; x < P.w; x++) {
      const s = lo + (bayer(x, y) < fr ? 1 : 0);
      P.set(x, y, mixHex(c0, c1, Math.min(1, s / steps)));
    }
  }
}
function ridge(P, base, amp, freq, seed, col, colTop, oct = 4) {
  const W = P.w;
  for (let x = 0; x < W; x++) {
    // tileable noise: blend sampling around a circle
    const a = x / W * Math.PI * 2;
    const n = fbm(Math.cos(a) * freq + 50, Math.sin(a) * freq + 50, seed, oct);
    const top = Math.round(base - n * amp);
    for (let y = top; y < P.h; y++) P.set(x, y, y - top < 2 && colTop ? colTop : col);
  }
}
function treeLine(P, base, seed, cols, size, density) {
  const R = mulberry32(seed), W = P.w;
  const n = Math.floor(W / size * density);
  for (let i = 0; i < n; i++) {
    const x = R() * W, h = size * (1.2 + R() * 1.4), w = size * (0.55 + R() * 0.3);
    // conifer silhouette, wrapped
    for (let y = 0; y < h; y++) {
      const t = y / h, hw = Math.max(0.5, w * t * (0.85 + 0.15 * Math.sin(y * 1.7 + i)));
      const jag = (y % 4 < 2) ? 0 : -1;
      for (let dx = -hw + jag; dx <= hw - jag; dx++) {
        const px = ((Math.round(x + dx) % W) + W) % W;
        const lit = dx < -hw * 0.2 && t > 0.15;
        P.set(px, Math.round(base - h + y), lit ? cols[1] : cols[0]);
      }
    }
    for (let y = 0; y < size * 0.6; y++) P.set(Math.round(x) % W, Math.round(base + y), cols[0]);
  }
}
function roundTrees(P, base, seed, cols, size, count) {
  const R = mulberry32(seed), W = P.w;
  for (let i = 0; i < count; i++) {
    const x = R() * W, r = size * (0.7 + R() * 0.6), cy = base - r * 1.6 - R() * size * 0.5;
    // trunk
    for (let y = Math.round(cy); y < P.h; y++) for (let dx = -2; dx <= 2; dx++) P.set(((Math.round(x + dx) % W) + W) % W, y, dx < 0 ? cols[3] : cols[4]);
    // canopy blobs
    for (let b = 0; b < 7; b++) {
      const bx = x + (R() - 0.5) * r * 1.8, by = cy + (R() - 0.6) * r, br = r * (0.45 + R() * 0.35);
      for (let y = Math.floor(by - br); y <= by + br; y++) for (let xx = Math.floor(bx - br); xx <= bx + br; xx++) {
        const dx = xx + 0.5 - bx, dy = y + 0.5 - by; if (dx * dx + dy * dy > br * br) continue;
        const l = (-dx - dy) / br; // light from upper-left
        const col = l > 0.75 ? cols[0] : l > 0.1 + (bayer(xx, y) - 0.5) * 0.3 ? cols[1] : cols[2];
        P.set(((xx % W) + W) % W, y, col);
      }
    }
  }
}

function buildBackground(theme) {
  const W = 960, H = VH;
  const layers = [];
  const L = (factor, fn, yf = 0.15) => { const P = new Pix(W, H); fn(P); layers.push({ img: P.done(), f: factor, yf }); };
  if (theme === 'forest') {
    L(0, P => {
      skyGradient(P, [[0, '#5fb3e6'], [0.45, '#9fd8ef'], [0.75, '#e4f6e9'], [1, '#f4fbe8']], H);
      // soft clouds
      const R = mulberry32(4);
      for (let i = 0; i < 9; i++) {
        const cx = R() * W, cy = 20 + R() * 70, s = 10 + R() * 18;
        for (let b = 0; b < 6; b++) { const bx = cx + (b - 3) * s * 0.6, by = cy - Math.sin(b / 5 * Math.PI) * s * 0.5; P.disc(bx, by, s * (0.5 + 0.3 * Math.sin(b * 2.1 + i)), null, (x, y, dx, dy) => dy > s * 0.15 ? '#dbeef7' : '#ffffff'); }
        for (let x = cx - s * 2.4; x < cx + s * 2.2; x++) P.set(((x | 0) + W) % W, cy + s * 0.35 | 0, '#c6e3f0');
      }
    }, 0.02);
    L(0.08, P => { ridge(P, 165, 60, 1.1, 11, '#a9cfe0', '#c8e3ee'); ridge(P, 185, 40, 1.8, 12, '#93c0d4', '#a9cfe0'); }, 0.05);
    L(0.2, P => { treeLine(P, 200, 21, ['#6aa79a', '#7db8a6'], 16, 1.6); for (let y = 200; y < H; y++) for (let x = 0; x < W; x++) P.set(x, y, '#6aa79a'); }, 0.1);
    L(0.4, P => { treeLine(P, 222, 31, ['#3f7a62', '#4d8f70'], 22, 1.2); for (let y = 222; y < H; y++) for (let x = 0; x < W; x++) P.set(x, y, '#3f7a62'); }, 0.18);
    L(0.65, P => { roundTrees(P, 250, 41, ['#4f9b4f', '#3a7f43', '#2b6038', '#3a2a24', '#2a1d1a'], 26, 7); for (let y = 246; y < H; y++) for (let x = 0; x < W; x++) P.set(x, y, '#2b6038'); }, 0.28);
  } else if (theme === 'cave') {
    L(0, P => { skyGradient(P, [[0, '#120d24'], [0.5, '#221a44'], [1, '#362a62']], H); }, 0);
    L(0.15, P => {
      const R = mulberry32(5);
      // far stalactites / pillars
      for (let i = 0; i < 26; i++) {
        const x = R() * W, w = 6 + R() * 18, h = 40 + R() * 110;
        for (let y = 0; y < h; y++) { const hw = w * (1 - y / h); for (let dx = -hw; dx <= hw; dx++) P.set(((x + dx | 0) + W) % W, y, dx < -hw * 0.4 ? '#3a3068' : '#2c2454'); }
      }
      for (let i = 0; i < 20; i++) {
        const x = R() * W, w = 8 + R() * 22, h = 30 + R() * 90;
        for (let y = 0; y < h; y++) { const hw = w * (1 - y / h); for (let dx = -hw; dx <= hw; dx++) P.set(((x + dx | 0) + W) % W, H - y, dx < -hw * 0.4 ? '#2f2758' : '#251e48'); }
      }
    }, 0.1);
    L(0.35, P => {
      ridge(P, 230, 50, 2.2, 7, '#1d173a', '#2b2350');
      const R = mulberry32(9);
      for (let i = 0; i < 14; i++) { // glowing crystal clusters far away
        const x = R() * W | 0, y = 200 + R() * 60 | 0, s = 3 + R() * 5;
        for (let k = 0; k < 3; k++) { const ox = x + (k - 1) * s, hh = s * (2 - Math.abs(k - 1) * 0.7) * 1.6; for (let yy = 0; yy < hh; yy++) { const hw = Math.max(0, s * 0.45 * (1 - yy / hh)); for (let dx = -hw; dx <= hw; dx++) P.set(ox + dx | 0, y - yy, dx < 0 ? '#5fd9ff' : '#3a9fd6'); } }
      }
    }, 0.2);
    L(0.6, P => {
      const R = mulberry32(17);
      for (let i = 0; i < 10; i++) {
        const x = R() * W, w = 10 + R() * 14, h = 30 + R() * 50;
        for (let y = 0; y < h; y++) { const hw = w * (1 - y / h) * (1 + 0.15 * Math.sin(y * 0.7)); for (let dx = -hw; dx <= hw; dx++) P.set(((x + dx | 0) + W) % W, y, dx < -hw * 0.3 ? '#3a3168' : dx > hw * 0.5 ? '#16112c' : '#272048'); }
      }
    }, 0.3);
  } else { // castle / throne
    const red = theme === 'throne';
    L(0, P => {
      skyGradient(P, red ? [[0, '#120818'], [0.5, '#3b1238'], [1, '#7a2240']] : [[0, '#1a0f2e'], [0.55, '#4b1d48'], [0.85, '#9a3a48'], [1, '#e0704a']], H);
      // moon
      if (!red) { P.disc(380, 58, 26, null, (x, y, dx, dy) => (dx + 6) * (dx + 6) + (dy - 4) * (dy - 4) < 60 ? '#f2d7b0' : dx < -8 ? '#fff6da' : '#ffe9c4'); }
      const R = mulberry32(3);
      for (let i = 0; i < 90; i++) { const x = R() * W | 0, y = R() * 120 | 0; P.set(x, y, R() < 0.3 ? '#ffffff' : '#c9a6d8'); }
    }, 0.02);
    L(0.12, P => {
      ridge(P, 200, 50, 1.4, 3, red ? '#2a0f26' : '#3a1838');
      // far castle spires
      const R = mulberry32(8);
      for (let i = 0; i < 7; i++) {
        const x = R() * W | 0, w = 10 + R() * 14 | 0, h = 60 + R() * 70 | 0, base = 205;
        for (let y = base - h; y < base; y++) for (let dx = 0; dx < w; dx++) P.set(x + dx, y, red ? '#2a0f26' : '#3a1838');
        for (let y = 0; y < w; y++) for (let dx = -2 + y * 0.5; dx < w + 2 - y * 0.5; dx++) P.set(x + dx | 0, base - h - y, red ? '#2a0f26' : '#3a1838');
        for (let k = 0; k < 4; k++) { const wy = base - h + 10 + k * 14; if (wy < base - 6 && R() < 0.7) { P.set(x + (w >> 1), wy, '#ffb347'); P.set(x + (w >> 1), wy + 1, '#ff8a3d'); } }
      }
    }, 0.08);
    L(0.45, P => {
      // colonnade
      for (let x0 = 0; x0 < W; x0 += 120) {
        for (let y = 70; y < H; y++) for (let dx = 0; dx < 22; dx++) { const col = dx < 4 ? '#3b2a44' : dx > 17 ? '#1a1220' : '#2a1d31'; P.set(x0 + dx, y, col); }
        for (let dx = -4; dx < 26; dx++) { P.set(x0 + dx, 70, '#4a3656'); P.set(x0 + dx, 71, '#3b2a44'); P.set(x0 + dx, 72, '#1a1220'); }
        // banner
        const bx = x0 + 52;
        for (let y = 84; y < 150; y++) for (let dx = 0; dx < 18; dx++) {
          const tail = y > 138 && Math.abs(dx - 8.5) < (y - 138) * 0.8; if (tail) continue;
          P.set(bx + dx, y, dx === 0 || dx === 17 ? '#5e1424' : '#8e1e33');
        }
        for (let dx = -2; dx < 20; dx++) P.set(bx + dx, 83, '#c9a24a');
        // emblem: a fist (Dounggyu's crest)
        P.disc(bx + 9, 106, 4.5, '#c9a24a'); P.rect(bx + 6, 100, 7, 3, '#c9a24a');
      }
    }, 0.2);
  }
  return layers;
}

// =============================================================
//  DECOR (big props placed in the map, drawn behind tiles)
// =============================================================
const DECOR = {};
function buildDecor() {
  // big oak
  {
    const P = new Pix(96, 112), R = mulberry32(77);
    const cols = ['#a8e06a', '#6cc24a', '#43963d', '#2c6a35', '#1d4a2a'];
    for (let y = 60; y < 112; y++) for (let x = -7; x <= 7; x++) {
      const w = 7 + (y > 100 ? (y - 100) * 0.9 : 0); if (Math.abs(x) > w) continue;
      P.set(48 + x, y, Math.abs(x) >= w - 0.5 ? INK : x < -3 ? '#7a5338' : x < 2 ? '#5b3c2a' : '#432b20');
    }
    for (let y = 64; y < 108; y += 5) P.line(44 + (y % 3), y, 45 + (y % 3), y + 2, '#432b20');
    const blobs = [[48, 38, 30], [28, 52, 20], [70, 50, 22], [40, 22, 20], [60, 26, 20], [48, 58, 18]];
    for (const [bx, by, br] of blobs) P.disc(bx, by, br + 1, INK);
    for (const [bx, by, br] of blobs) P.disc(bx, by, br, null, (x, y, dx, dy) => {
      const l = (-dx * 0.7 - dy) / br + (fbm(x / 6, y / 6, 3) - 0.5) * 0.7;
      return l > 0.8 ? cols[0] : l > 0.25 ? cols[1] : l > -0.35 ? cols[2] : cols[3];
    });
    for (let i = 0; i < 40; i++) { const x = 20 + R() * 56 | 0, y = 14 + R() * 50 | 0; if (P.a(x, y)) P.set(x, y, R() < 0.5 ? cols[0] : cols[3]); }
    DECOR.tree = P.done();
  }
  // bush
  {
    const P = new Pix(40, 22);
    const blobs = [[12, 14, 9], [24, 11, 11], [33, 15, 7]];
    for (const [bx, by, br] of blobs) P.disc(bx, by, br + 1, INK);
    for (const [bx, by, br] of blobs) P.disc(bx, by, br, null, (x, y, dx, dy) => { const l = (-dx * 0.6 - dy) / br + (hash2(x, y, 1) - 0.5) * 0.3; return l > 0.6 ? '#9ee063' : l > 0 ? '#5fb544' : '#3a8438'; });
    for (let x = 0; x < 40; x++) for (let y = 19; y < 22; y++) if (P.a(x, y)) P.set(x, y, INK);
    P.set(16, 9, '#ff8fb0'); P.set(27, 6, '#ffe36b'); P.set(31, 12, '#ff8fb0');
    DECOR.bush = P.done();
  }
  // flowers / grass tufts (small)
  DECOR.flower = grid(`
    .k.....k.
    kyk...krk
    .k..k..k.
    .d.krk.d.
    .d..k..d.
    ..d.d.d..
    ..ddddd..`, Object.assign({}, GP, { d: '#3c8233', y: '#ffe36b', r: '#ff8fb0' }));
  DECOR.shroom = grid(`
    ..kkkk.....
    .kQqQQk....
    kQQQqQQk...
    kkkkkkkk.kk
    ..kWk...kQQk
    ..kWk..kkkkk
    ..kWk...kWk.
    ..kWk...kWk.`, Object.assign({}, GP, { Q: '#e86a6a', q: '#ffffff' }));
  DECOR.rock = grid(`
    ....kkkkk....
    ..kksssSSkk..
    .kssssSSSSSk.
    ksssSSSSSSmmk
    kSSSSSSSmmmmk
    .kkkkkkkkkkk.`);
  // cave crystal cluster
  {
    const P = new Pix(30, 34);
    const sh = [[15, 34, 5, 30], [8, 34, 4, 20], [22, 34, 4, 22], [4, 34, 3, 11], [26, 34, 3, 12]];
    for (const [x, b, hw, h] of sh) for (let y = 0; y < h; y++) {
      const w = y < 4 ? hw * y / 4 : hw; for (let dx = -w; dx <= w; dx++) P.set(x + dx, b - h + y, dx < -w * 0.2 ? '#bff8ff' : dx < w * 0.5 ? '#5fd9ff' : '#2b8fc8');
    }
    P.outline(INK);
    DECOR.crystal = P.done();
  }
  // castle torch bracket (flame drawn live)
  DECOR.torch = grid(`
    .kkkkk.
    kMSsSMk
    .kMSMk.
    ..kmk..
    ..kmk..
    .kkmkk.
    .kMmMk.
    ..kkk..`);
  // chain
  DECOR.chain = grid(`
    .kk.
    k..k
    kssk
    .kk.
    .ks.
    .kk.
    k..k
    kssk
    .kk.
    .ks.`);
  // skull pile
  DECOR.skull = grid(`
    ..kkkk...
    .kWWWWk..
    kWkkWkkk.
    kWkrWkrk.
    .kWWWWk..
    ..kWkWkkk
    .kkkkkWWk
    kWWWWkkkk`);
  // castle window (stained glass) — large
  {
    const P = new Pix(28, 48);
    for (let y = 0; y < 48; y++) for (let x = 0; x < 28; x++) {
      const top = y < 14 ? Math.sqrt(Math.max(0, 14 * 14 - (y - 14) * (y - 14))) : 14;
      const dx = Math.abs(x - 13.5); if (dx > top) continue;
      const edge = dx > top - 2 || y > 45;
      const pane = ((x / 7 | 0) + (y / 9 | 0)) % 3;
      P.set(x, y, edge ? '#3b2a44' : (x % 7 === 0 || y % 9 === 0) ? '#1a1220' : ['#6a3f9a', '#b04060', '#3f6fb0'][pane]);
    }
    DECOR.window = P.done();
  }
}

// =============================================================
//  Procedural animated bits drawn at runtime
// =============================================================
function fillDisc(ctx, cx, cy, r, col, sy = 1) {
  ctx.fillStyle = col; cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
  for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); ctx.fillRect(cx - w, cy + Math.round(dy * sy), w * 2, Math.max(1, Math.round(sy))); }
}
// soft pixel glow: 3 stepped translucent discs
function glow(ctx, x, y, r, rgb, a = 0.12, sy = 1) {
  for (let k = 3; k >= 1; k--) fillDisc(ctx, x, y, r * k / 3, `rgba(${rgb},${a})`, sy);
}
function drawFlame(ctx, x, y, t, scale = 1, cols = ['#fff3b0', '#ffcf3f', '#ff8a2e', '#c22f2f']) {
  // layered flicker flame made of pixel rows
  const h = Math.round(10 * scale);
  for (let i = 0; i < h; i++) {
    const k = i / h;
    const w = Math.max(1, Math.round((1 - k) * (4 + Math.sin(t * 0.3 + i) * 0.8) * scale));
    const sway = Math.round(Math.sin(t * 0.18 + i * 0.6) * k * 2 * scale);
    for (let layer = 0; layer < 4; layer++) {
      const lw = Math.round(w * (1 - layer * 0.28));
      if (lw <= 0 || (layer > 1 && k > 0.6)) continue;
      ctx.fillStyle = cols[3 - layer];
      ctx.fillRect(x - lw + sway, y - i, lw * 2, 1);
    }
  }
}
