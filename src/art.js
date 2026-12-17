'use strict';
// ---------------------------------------------------------------------------
// Pixel art: hand-placed sprites (character grids) and the tile painter.
// Everything except Rigun and Donggyu is drawn here, pixel by pixel.
// ---------------------------------------------------------------------------
const PAL = {
  k: '#1b1d2e', K: '#2c3150', w: '#f4f8ff', s: '#d6e2f2', S: '#a9bdd8', b: '#7d92b8', B: '#58698f',
  i: '#c4ecfb', I: '#84c6ea', j: '#4f90c8', J: '#2f5f99',
  r: '#d9432f', R: '#8e2a2a', o: '#ff8a3d', y: '#ffd166', Y: '#fff3b0', q: '#ffe9c4',
  n: '#7a5038', N: '#4b3026', d: '#a06a44',
  g: '#7a8494', G: '#4e5666', m: '#a9b2c0', M: '#cfd6e0',
  c: '#dc9a4c', C: '#a3602c', x: '#f2c27a',
  v: '#3f7a62', V: '#24493f', u: '#62a37f', e: '#162038',
  p: '#e88ca0', t: '#3a7fc0', T: '#245a92', l: '#9ee36b', z: '#c9d8ff',
};

const GRIDS = {
  roller: [
    '....kkkkkk....',
    '..kkwwwwwwkk..',
    '.kwwwwwwwwwwk.',
    '.kwwkwwwwkwwk.',
    'kwwwwkwwkwwwsk',
    'kwwwwkwwkwwwsk',
    'kwwwwkwwkwwssk',
    'kswwwwwwwwwssk',
    'kswwwkkkkwwssk',
    'kswwkwwwwkwssk',
    '.ksswwwwwsssk.',
    '.kSssssssssSk.',
    '..kkSSSSSSkk..',
    '....kkkkkk....',
  ],
  snowman: [
    '.....kkkkkk.....',
    '....kwwwwwsk....',
    '...kwwkwwkwsk...',
    '...kwwkwwkwsk...',
    '...kwwwoowwsk...',
    '...kswwwoooo k..',
    '....kRrrrrRk....',
    '...kRrrrrrrRk...',
    'n..kwwwRrwwssk.n',
    '.n.kwwwRrwwwsk.n',
    '..nkwwwwkwwwskn.',
    '..kwnwwwwwwwsnk.',
    '.kwwwwwwkwwwwssk',
    '.kwwwwwwwwwwwssk',
    'kwwwwwwwkwwwwwsk',
    'kwwwwwwwwwwwwssk',
    'kswwwwwwwwwwwssk',
    'kswwwwwwkwwwsssk',
    'kSswwwwwwwwsssSk',
    '.kSssswwwsssSSk.',
    '..kkSSSSSSSSkk..',
    '....kkkkkkkk....',
  ],
  snowmanHeadless: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '....kkkkkkkk....',
    'n..kwwwsswwssk.n',
    '.n.kwwwRrwwwsk.n',
    '..nkwwwwkwwwskn.',
    '..kwnwwwwwwwsnk.',
    '.kwwwwwwkwwwwssk',
    '.kwwwwwwwwwwwssk',
    'kwwwwwwwkwwwwwsk',
    'kwwwwwwwwwwwwssk',
    'kswwwwwwwwwwwssk',
    'kswwwwwwkwwwsssk',
    'kSswwwwwwwwsssSk',
    '.kSssswwwsssSSk.',
    '..kkSSSSSSSSkk..',
    '....kkkkkkkk....',
  ],
  wisp: [
    '.....kkkkk......',
    '...kkzzzzzkk....',
    '..kzzwwwwwzzk...',
    '.kzwwwwwwwwwzk..',
    '.kzwkkwwwkkwzk..',
    'kzwwkkwwwkkwwzk.',
    'kzwwwwwwwwwwwzk.',
    'kzwwwwkkkwwwwzk.',
    '.kzwwwwwwwwwzk..',
    '.kzzwwwwwwwzzk..',
    '..kzzwwwwwzzzk..',
    '...kzzzwwzzzk...',
    '....kzzzzzzk.k..',
    '.....kzzzzk.kzk.',
    '......kkzzk.kz..',
    '........kk...k..',
  ],
  heater: [
    '.....kkkkkk.....',
    '...kkGgggggGkk..',
    '..kGgmMMMMmggGk.',
    '..kGmkGkGkGkmGk.',
    '..kGgmmmmmmmgGk.',
    '..kkGGGGGGGGGkk.',
    '..kgmMmggggmmgk.',
    '..kgkkkkkkkkkgk.',
    '..kgkyoyoyoyokg.',
    '..kgkoyYYYYyokg.',
    '..kgkyYqqqqYykg.',
    '..kgkoyYYYYyokg.',
    '..kgkyoyoyoyokg.',
    '..kgkkkkkkkkkgk.',
    '..kgmmgggggmmgk.',
    '..kgggGGGGGgggk.',
    '..kGgggggggggGk.',
    '..kkGGGGGGGGGkk.',
    '...kk.kkkkk.kk..',
    '...k.........k..',
  ],
  heaterOff: [
    '.....kkkkkk.....',
    '...kkGgggggGkk..',
    '..kGgmMMMMmggGk.',
    '..kGmkGkGkGkmGk.',
    '..kGgmmmmmmmgGk.',
    '..kkGGGGGGGGGkk.',
    '..kgmMmggggmmgk.',
    '..kgkkkkkkkkkgk.',
    '..kgkGeGeGeGekg.',
    '..kgkeGeeeeGekg.',
    '..kgkGeeeeeeGkg.',
    '..kgkeGeeeeGekg.',
    '..kgkGeGeGeGekg.',
    '..kgkkkkkkkkkgk.',
    '..kgmmgggggmmgk.',
    '..kgggGGGGGgggk.',
    '..kGgggggggggGk.',
    '..kkGGGGGGGGGkk.',
    '...kk.kkkkk.kk..',
    '...k.........k..',
  ],
  drum: [
    '..kkkkkkkkkkkk..',
    '.kNnnnnnnnnnnNk.',
    '.kNNNNNNNNNNNNk.',
    '.kndCCdnndCCdnk.',
    '.kndkkdnndkkdnk.',
    '.kNNNNNNNNNNNNk.',
    '.kndnndnndnndnk.',
    '.knnkkdnndkkdnk.',
    '.kndkkdnndkkdnk.',
    '.kNNNNNNNNNNNNk.',
    '.kndnndnndnndnk.',
    '.kndnndnndnndnk.',
    '.kNnnnnnnnnnnNk.',
    '..kkkkkkkkkkkk..',
  ],
  vending: [
    'kkkkkkkkkkkkkkkk',
    'kTttttttttttttTk',
    'kTYYYYYYYYYYYYTk',
    'kTtttttttttttTTk',
    'kTkkkkkkkkkkkkTk',
    'kTkrkokykrkokTTk',
    'kTkRkCkckRkCkTTk',
    'kTkkkkkkkkkkkkTk',
    'kTkokrkokykrkTTk',
    'kTkCkRkCkckRkTTk',
    'kTkkkkkkkkkkkkTk',
    'kTklklklklklkTTk',
    'kTttttttttttttTk',
    'kTtMMMMMMtkkktTk',
    'kTtMggggMtkykTTk',
    'kTtMMMMMMtkkktTk',
    'kTttttttttttttTk',
    'kTtttttttttttTTk',
    'kTtkkkkkkkkkttTk',
    'kTtkeeeeeeeekTTk',
    'kTtkkkkkkkkkttTk',
    'kTTTTTTTTTTTTTTk',
    'kkkkkkkkkkkkkkkk',
  ],
  sign: [
    '.kkkkkkkkkkkkk..',
    'kwwwwwwwwwwwwsk.',
    'kdddddddddddddk.',
    'kdnnnnnnnnnnndk.',
    'kdnddddddddndk..',
    'kdnnnnnnnnnnndk.',
    'kdnddddddddddk..',
    'kdddddddddddddk.',
    '.kkkkkkkkkkkkk..',
    '......kNk.......',
    '......kNk.......',
    '......kNk.......',
    '.....kSNSk......',
    '......kkk.......',
  ],
  fish: [
    '.....kkkkk.....',
    '...kkcxxxckk.k.',
    '..kcxcxcxccCkck',
    '.kcxkcxcxcxccCk',
    'kcxxccxcxcxccCk',
    '.kccccccccccCck',
    '..kCcccccccCkck',
    '...kkCCCCCkk.k.',
    '.....kkkkk.....',
  ],
  hotpack: [
    '.kkkkkkkkk.',
    'kwwwwwwwwsk',
    'kwrrrrrrwsk',
    'kwrYyyyrwsk',
    'kwryooyrwsk',
    'kwryooyrwsk',
    'kwrYyyyrwsk',
    'kwrrrrrrwsk',
    'kwwwwwwwwsk',
    'kssssssssSk',
    '.kkkkkkkkk.',
  ],
  ember: [
    '...y...',
    '..yYy..',
    '.yYqYo.',
    '.oYqYo.',
    'royYyor',
    '.rooor.',
    '..rrr..',
  ],
  crack: [
    'kkkkkkkkkkkkkkkk',
    'kiiiiiiiIiiiiiIk',
    'kiwwiiiIjIiiiiIk',
    'kiwiiiijIiiiiIIk',
    'kiiiiijIIiiiiIIk',
    'kiiiIjjIiijjIIIk',
    'kiiIjiIIijIiIIIk',
    'kiIjiiIIjIIIIIjk',
    'kiIIiiIjIIIIIIjk',
    'kiIIiijIIIIjjIjk',
    'kiIIIjIIIIjIIIjk',
    'kIIIjIIIIjIIIjjk',
    'kIIIjIIIIIIIjjjk',
    'kJjjjjjjjjjjjjJk',
    'kJJJJJJJJJJJJJJk',
    'kkkkkkkkkkkkkkkk',
  ],
  block: [
    'kkkkkkkkkkkkkkkk',
    'kwwwwwwwwwwwwwik',
    'kwiiiiiiiiiiiiIk',
    'kwiwwiiiiiiiiiIk',
    'kwiwiiiiiiiiiiIk',
    'kwiiiiiiiiiiiiIk',
    'kwiiiiiiiiiiiiIk',
    'kwiiiiiiiiiiiwIk',
    'kwiiiiiiiiiiwiIk',
    'kwiiiiiiiiiiiiIk',
    'kwiiiiiiiiiiiiIk',
    'kiIIIIIIIIIIIIjk',
    'kjjjjjjjjjjjjjJk',
    'kJJJJJJJJJJJJJJk',
    'kkkkkkkkkkkkkkkk',
  ],
  gateClosed: [
    'kkkkkkkkkkkkkkkk',
    'kGGGGGGGGGGGGGGk',
    'kgmgmgmgmgmgmgmk',
    'kGkGkGkGkGkGkGkk',
    'kgmgmgmgmgmgmgmk',
    'kGkGkGkGkGkGkGkk',
    'kgmgmgmgmgmgmgmk',
    'kGkGkGkGkGkGkGkk',
    'kgmgmgmgmgmgmgmk',
    'kGkGkGkGkGkGkGkk',
    'kgmgmgmgmgmgmgmk',
    'kGkGkGkGkGkGkGkk',
    'kgmgmgmgmgmgmgmk',
    'kGGGGGGGGGGGGGGk',
    'kSSbSSbSSbSSbSSk',
    'kkkkkkkkkkkkkkkk',
  ],
  gateOpen: [
    'kkkkkkkkkkkkkkkk',
    'kGGGGGGGGGGGGGGk',
    'kgmgmgmgmgmgmgmk',
    'kGGGGGGGGGGGGGGk',
    'kkkkkkkkkkkkkkkk',
  ],
  rock: [
    '....kkkkkkk.....',
    '..kkwwwwwwwkk...',
    '.kwwwwwwwwwwsk..',
    'kwwwwwwwwwwwsskk',
    'kwwswwwwwwsssSgk',
    'kgsSswwwssSSSgGk',
    'kgggSSsssSSggGGk',
    'kGggggggggggGGGk',
    'kGGgggmggggGGGek',
    '.kGGGgggggGGGek.',
    '..kkeeeeeeeekk..',
    '....kkkkkkkk....',
  ],
  stairs: [
    'kkkkkkkkkkkkkkkk',
    'kmMMMMMMMMMMMMmk',
    'kGGGGGGGGGGGGGGk',
    'kgmmmmmmmmmmmmgk',
    'kGGGGGGGGGGGGGGk',
    'kGgggggggggggggk',
    'keGGGGGGGGGGGGek',
    'keGgggggggggggek',
    'keeGGGGGGGGGGeek',
    'keeGgggggggggeek',
    'keeeGGGGGGGGeeek',
    'keeeeeeeeeeeeeek',
    'keeeeeeeeeeeeeek',
    'kkkkkkkkkkkkkkkk',
  ],
  boiler: [
    '......kkkkkkkkkkkkkkkkkkkk......',
    '....kkGGGGGGGGGGGGGGGGGGGGkk....',
    '...kGgggmmmmmmmmmmmmmmmmgggGk...',
    '..kGgmmMMMMMMMMMMMMMMMMMMmmgGk..',
    '..kGgmMkkkkkkkkkkkkkkkkkkMmgGk..',
    '..kGgmMkeeeeeeeeeeeeeeeekMmgGk..',
    '..kGgmMkeGeGeGeGeGeGeGeekMmgGk..',
    '..kGgmMkeeeeeeeeeeeeeeeekMmgGk..',
    '..kGgmMkkkkkkkkkkkkkkkkkkMmgGk..',
    '..kGgmmmmmmmmmmmmmmmmmmmmmmgGk..',
    '..kGggggggggggggggggggggggggGk..',
    '..kkGGGGGGGGGGGGGGGGGGGGGGGGkk..',
    '..kGgMmkkkkk.kGGk.kkkkkmMgggGk..',
    '..kGgMkrRRRrk.kk.krRRRrkMgggGk..',
    '..kGgMkRkkkRk....kRkkkRkMgggGk..',
    '..kGgMkrRRRrk....krRRRrkMgggGk..',
    '..kGgMmkkkkk......kkkkkmMgggGk..',
    '..kGggggggggggggggggggggggggGk..',
    '..kGgggggggggggggggggggggggggGk.',
    '..kkGGGGGGGGGGGGGGGGGGGGGGGGkk..',
    '...kkkkkkkkkkkkkkkkkkkkkkkkkk...',
  ],
};

const SPR = {};          // canvases built from grids
const IMG = {};          // character images (from SPRITE_DATA)
const WHITE = {};        // white silhouettes for hit flashes
const COLD = {};         // icy-blue silhouettes for the cold tint

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  return [c, x];
}

function gridToCanvas(rows, pal = PAL) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const [c, x] = makeCanvas(w, h);
  rows.forEach((row, y) => {
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === '.' || ch === ' ') continue;
      x.fillStyle = pal[ch] || '#ff00ff';
      x.fillRect(i, y, 1, 1);
    }
  });
  return c;
}
function silhouette(img, color) {
  const [c, x] = makeCanvas(img.width, img.height);
  x.drawImage(img, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return c;
}
function flipH(img) {
  const [c, x] = makeCanvas(img.width, img.height);
  x.translate(img.width, 0); x.scale(-1, 1); x.drawImage(img, 0, 0);
  return c;
}

function loadArt() {
  for (const k in GRIDS) SPR[k] = gridToCanvas(GRIDS[k]);
  SPR.fishSmall = SPR.fish;
  const jobs = Object.entries(SPRITE_DATA).map(([k, src]) => new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      // draw into a canvas so silhouettes work everywhere (including file://)
      const [c, x] = makeCanvas(im.width, im.height);
      x.drawImage(im, 0, 0);
      IMG[k] = c;
      WHITE[k] = silhouette(c, '#ffffff');
      COLD[k] = silhouette(c, '#8fd3ff');
      res();
    };
    im.onerror = res;
    im.src = src;
  }));
  for (const k of ['roller', 'snowman', 'snowmanHeadless', 'wisp']) WHITE[k] = silhouette(SPR[k], '#ffffff');
  return Promise.all(jobs);
}

// ---------------------------------------------------------------- tile painter
// Map chars that are ground/terrain:
//  .  snow     =  pavement   i  ice   ~  water   #  building   T  tree   f  fence
//  r  rock     _  boiler-room floor   |  boiler-room wall    +  grate floor
const SOLID_TILES = new Set(['#', 'T', 'f', 'r', '|']);

function px(x, X, Y, c) { x.fillStyle = c; x.fillRect(X, Y, 1, 1); }
function rect(x, X, Y, w, h, c) { x.fillStyle = c; x.fillRect(X, Y, w, h); }

function paintSnow(x, ox, oy, tx, ty, theme) {
  const base = theme.snow || PAL.w;
  rect(x, ox, oy, TS, TS, base);
  for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
    const h = hash2(tx * TS + i, ty * TS + j, 7);
    if (h < 0.05) px(x, ox + i, oy + j, theme.snow2 || PAL.s);
    else if (h > 0.997) px(x, ox + i, oy + j, '#ffffff');
  }
  // soft drifts: small curved shadows
  const d = hash2(tx, ty, 3);
  if (d < 0.18) {
    const cx = ox + 3 + Math.floor(hash2(tx, ty, 4) * 9), cy = oy + 5 + Math.floor(hash2(tx, ty, 5) * 8);
    rect(x, cx, cy, 5, 1, theme.snow2 || PAL.s);
    rect(x, cx + 1, cy + 1, 3, 1, theme.snow3 || PAL.S);
    rect(x, cx - 1, cy - 1, 1, 1, '#ffffff');
  } else if (d > 0.93) {
    // tiny tuft of dead grass poking through
    const cx = ox + 4 + Math.floor(hash2(tx, ty, 6) * 8), cy = oy + 6 + Math.floor(hash2(tx, ty, 8) * 6);
    px(x, cx, cy, '#8c7a5a'); px(x, cx + 1, cy - 1, '#a08c66'); px(x, cx + 2, cy, '#8c7a5a'); px(x, cx + 1, cy + 1, PAL.S);
  }
}
function paintPave(x, ox, oy, tx, ty, theme) {
  const a = theme.pave || '#8f9bb3', b = theme.pave2 || '#76829c', c = theme.pave3 || '#a9b4c8';
  rect(x, ox, oy, TS, TS, a);
  // 8x8 slabs, offset every other row
  const off = (ty % 2) * 4;
  for (let i = 0; i < TS; i++) { px(x, ox + i, oy + 7, b); px(x, ox + i, oy + 15, b); }
  for (let j = 0; j < 8; j++) { px(x, ox + ((off + 0) % 16), oy + j, b); px(x, ox + ((off + 8) % 16), oy + j, b); }
  for (let j = 8; j < 16; j++) { px(x, ox + ((off + 4) % 16), oy + j, b); px(x, ox + ((off + 12) % 16), oy + j, b); }
  for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
    const h = hash2(tx * TS + i, ty * TS + j, 11);
    if (h < 0.1) px(x, ox + i, oy + j, c);
    else if (h > 0.975) px(x, ox + i, oy + j, PAL.w);
  }
}
function paintIce(x, ox, oy, tx, ty) {
  rect(x, ox, oy, TS, TS, PAL.I);
  for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
    const h = hash2(tx * TS + i, ty * TS + j, 21);
    if (h < 0.08) px(x, ox + i, oy + j, PAL.i);
    else if (h > 0.96) px(x, ox + i, oy + j, '#9ed4f0');
  }
  // diagonal glints, continuous across tiles
  for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
    const gx = tx * TS + i, gy = ty * TS + j;
    const d = (gx + gy) % 37;
    if (d === 0 || (d === 2 && hash2(gx, gy, 2) > 0.4)) px(x, ox + i, oy + j, PAL.i);
    if (d === 1) px(x, ox + i, oy + j, PAL.w);
  }
  if (hash2(tx, ty, 23) < 0.25) {
    const cx = ox + 2 + Math.floor(hash2(tx, ty, 24) * 10), cy = oy + 2 + Math.floor(hash2(tx, ty, 25) * 10);
    px(x, cx, cy, PAL.j); px(x, cx + 1, cy + 1, PAL.j); px(x, cx + 2, cy + 1, PAL.j); px(x, cx + 3, cy + 2, '#6aaedc');
  }
}
function paintWaterBase(x, ox, oy, tx, ty, lvl) {
  rect(x, ox, oy, TS, TS, '#284b7e');
  for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
    if (hash2(tx * TS + i, ty * TS + j, 31) < 0.06) px(x, ox + i, oy + j, '#21406c');
  }
  // bank: snow lip + shadow on the water under it
  const up = lvl.tile(tx, ty - 1);
  if (up !== '~') {
    rect(x, ox, oy, TS, 3, '#1c3358');
    rect(x, ox, oy, TS, 1, PAL.S);
    for (let i = 0; i < TS; i++) if (hash2(tx * TS + i, ty, 33) < 0.5) px(x, ox + i, oy + 1, PAL.b);
  }
  const L = lvl.tile(tx - 1, ty), R = lvl.tile(tx + 1, ty), D = lvl.tile(tx, ty + 1);
  if (L !== '~') rect(x, ox, oy, 1, TS, '#1c3358');
  if (R !== '~') rect(x, ox + TS - 1, oy, 1, TS, '#1c3358');
  if (D !== '~') { rect(x, ox, oy + TS - 2, TS, 2, '#3d6aa3'); rect(x, ox, oy + TS - 1, TS, 1, PAL.S); }
}
function vnoise(x, y, s, sc) {
  // smooth value noise for large snow patches
  const X = Math.floor(x / sc), Y = Math.floor(y / sc), fx = x / sc - X, fy = y / sc - Y;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(X, Y, s), b = hash2(X + 1, Y, s), c = hash2(X, Y + 1, s), d = hash2(X + 1, Y + 1, s);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
function paintRoof(x, ox, oy, tx, ty, lvl, theme) {
  const isW = (a, b) => SOLID_WALL.has(lvl.tile(a, b));
  const boiler = lvl.tile(tx, ty) === '|';
  const base = boiler ? '#2a2d3c' : theme.roof || '#353f66', line = boiler ? '#22242f' : '#2a3252', hi = boiler ? '#33374a' : '#46527e';
  for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
    const gx = tx * TS + i, gy = ty * TS + j;
    let col = (gy % 6 === 5) ? line : ((gx + (Math.floor(gy / 6) % 2) * 5) % 10 === 0 ? line : base);
    if (gy % 6 === 0) col = hi;
    if (!boiler) {
      // snow settles on each shingle row's upper edge
      const n = vnoise(gx, gy, 5, 9);
      if (gy % 6 === 0 && n > 0.35) col = n > 0.6 ? '#e4ecf8' : '#a9bdd8';
      else if (gy % 6 === 1 && n > 0.62) col = '#8d9fc4';
      else if (hash2(gx, gy, 41) < 0.025) col = '#c9d8ff';
    }
    x.fillStyle = col; x.fillRect(ox + i, oy + j, 1, 1);
  }
  // occasional chimney / vent on big roofs
  if (!boiler && isW(tx - 1, ty) && isW(tx + 1, ty) && isW(tx, ty - 1) && isW(tx, ty + 1) && hash2(tx, ty, 44) < 0.07) {
    rect(x, ox + 4, oy + 2, 8, 11, PAL.k);
    rect(x, ox + 5, oy + 5, 6, 7, '#7a4038'); rect(x, ox + 5, oy + 8, 6, 1, '#3e2226'); rect(x, ox + 8, oy + 5, 1, 3, '#3e2226');
    rect(x, ox + 4, oy + 2, 8, 3, '#f4f8ff'); rect(x, ox + 5, oy + 4, 6, 1, '#a9bdd8');
    rect(x, ox + 4, oy + 13, 8, 1, 'rgba(10,12,30,0.5)');
  }
  // edges: snow lip + outline where the block ends
  if (!isW(tx, ty - 1)) { rect(x, ox, oy, TS, 1, PAL.k); rect(x, ox, oy + 1, TS, 3, boiler ? '#4a4f63' : '#f4f8ff'); rect(x, ox, oy + 4, TS, 1, boiler ? '#33374a' : '#a9bdd8'); }
  if (!isW(tx - 1, ty)) { rect(x, ox, oy, 1, TS, PAL.k); rect(x, ox + 1, oy, 2, TS, boiler ? '#4a4f63' : '#d6e2f2'); }
  if (!isW(tx + 1, ty)) { rect(x, ox + TS - 1, oy, 1, TS, PAL.k); rect(x, ox + TS - 2, oy, 1, TS, boiler ? '#22242f' : '#8d9fc4'); }
  if (!isW(tx, ty + 1)) { rect(x, ox, oy + TS - 2, TS, 2, '#f4f8ff'); rect(x, ox, oy + TS - 1, TS, 1, '#a9bdd8'); }
}
const SOLID_WALL = new Set(['#', '|']);
function paintFacade(x, ox, oy, tx, ty, lvl, theme) {
  const ch = lvl.tile(tx, ty);
  const isW = (a, b) => SOLID_WALL.has(lvl.tile(a, b));
  if (ch === '|') {
    // boiler room: concrete with pipes
    rect(x, ox, oy, TS, TS, '#4a4f63');
    for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) if (hash2(tx * TS + i, ty * TS + j, 51) < 0.08) px(x, ox + i, oy + j, '#3e4256');
    rect(x, ox, oy + 3, TS, 3, '#7a6a5a'); rect(x, ox, oy + 3, TS, 1, '#9a8a72'); rect(x, ox, oy + 5, TS, 1, '#4a3a30');
    if (tx % 4 === 0) { rect(x, ox + 6, oy + 2, 4, 5, '#8a7a62'); px(x, ox + 7, oy + 3, '#c9b89a'); }
    rect(x, ox, oy + TS - 2, TS, 2, '#2a2d3c');
  } else {
    // brick facade
    const br = theme.brick || '#7a4038', br2 = theme.brick2 || '#5c2c2a', mo = theme.mortar || '#3e2226';
    rect(x, ox, oy, TS, TS, br);
    for (let row = 0; row < 4; row++) {
      const y0 = oy + row * 4;
      rect(x, ox, y0 + 3, TS, 1, mo);
      const off = ((row + ty) % 2) * 4;
      for (let i = off; i < TS; i += 8) rect(x, ox + i, y0, 1, 3, mo);
      for (let i = 0; i < TS; i++) if (hash2(tx * TS + i, ty * 4 + row, 52) < 0.12) px(x, ox + i, y0 + 1, br2);
    }
    // windows: some lit warm, most dark and frosted
    const wh = hash2(tx, ty, 53);
    const L = isW(tx - 1, ty) && !isW(tx - 1, ty + 1), R = isW(tx + 1, ty) && !isW(tx + 1, ty + 1);
    if (wh < 0.55 && L && R) {
      const lit = hash2(tx, ty, 54) < (theme.lit || 0.35);
      rect(x, ox + 3, oy + 2, 10, 10, PAL.k);
      rect(x, ox + 4, oy + 3, 8, 8, lit ? '#ffcf7a' : '#2b3656');
      if (lit) { rect(x, ox + 4, oy + 3, 8, 2, '#ffe9b0'); rect(x, ox + 4, oy + 9, 8, 2, '#f0a85a'); }
      else { px(x, ox + 5, oy + 4, '#5c6f9e'); px(x, ox + 6, oy + 4, '#46598a'); px(x, ox + 5, oy + 5, '#46598a'); }
      rect(x, ox + 7, oy + 3, 2, 8, PAL.k); rect(x, ox + 4, oy + 6, 8, 1, PAL.k);
      rect(x, ox + 3, oy + 11, 10, 2, PAL.w); rect(x, ox + 3, oy + 12, 10, 1, PAL.S);
    }
    // snow-dusted ground line
    rect(x, ox, oy + TS - 1, TS, 1, '#2a1a1e');
  }
  if (!isW(tx - 1, ty)) rect(x, ox, oy, 1, TS, PAL.k);
  if (!isW(tx + 1, ty)) rect(x, ox + TS - 1, oy, 1, TS, PAL.k);
}
function paintFence(x, ox, oy, tx, ty, lvl) {
  const isF = (a, b) => lvl.tile(a, b) === 'f';
  const l = isF(tx - 1, ty), r = isF(tx + 1, ty), u = isF(tx, ty - 1), d = isF(tx, ty + 1);
  if (u || d) {
    // vertical run: a post line seen from above
    rect(x, ox + 6, oy, 4, TS, PAL.k);
    rect(x, ox + 7, oy, 2, TS, PAL.n);
    rect(x, ox + 7, oy, 1, TS, PAL.d);
    for (let j = 0; j < TS; j += 6) rect(x, ox + 7, oy + j, 2, 2, PAL.w);
    if (!l && !r) return;
  }
  // horizontal rails + pickets
  const x0 = l ? 0 : 5, x1 = r ? TS : 11;
  rect(x, ox + x0, oy + 6, x1 - x0, 2, PAL.k); rect(x, ox + x0, oy + 10, x1 - x0, 2, PAL.k);
  rect(x, ox + x0, oy + 6, x1 - x0, 1, PAL.n); rect(x, ox + x0, oy + 10, x1 - x0, 1, PAL.n);
  for (const pxx of [2, 9]) {
    if (pxx < x0 - 1 || pxx > x1) continue;
    rect(x, ox + pxx - 1, oy + 2, 5, 13, PAL.k);
    rect(x, ox + pxx, oy + 3, 3, 11, PAL.d);
    rect(x, ox + pxx, oy + 3, 1, 11, '#c08a5e');
    rect(x, ox + pxx + 2, oy + 3, 1, 11, PAL.n);
    rect(x, ox + pxx, oy + 2, 3, 2, PAL.w);
    px(x, ox + pxx + 1, oy + 1, PAL.k);
    rect(x, ox + pxx, oy + 14, 3, 1, PAL.S);
  }
}
function paintFloor(x, ox, oy, tx, ty, kind) {
  if (kind === '_') {
    rect(x, ox, oy, TS, TS, '#3b3f52');
    for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
      const h = hash2(tx * TS + i, ty * TS + j, 61);
      if (h < 0.08) px(x, ox + i, oy + j, '#33374a'); else if (h > 0.97) px(x, ox + i, oy + j, '#4a4f66');
    }
    rect(x, ox, oy, TS, 1, '#33374a'); rect(x, ox, oy, 1, TS, '#33374a');
    if (hash2(tx, ty, 62) < 0.15) { rect(x, ox + 4, oy + 6, 6, 1, PAL.S); rect(x, ox + 5, oy + 7, 3, 1, PAL.b); }
  } else {
    // metal grate
    rect(x, ox, oy, TS, TS, '#2d3142');
    for (let j = 1; j < TS; j += 3) rect(x, ox + 1, oy + j, TS - 2, 1, '#555b72');
    rect(x, ox, oy, TS, 1, '#1e2130'); rect(x, ox, oy, 1, TS, '#1e2130');
  }
}

// tall props drawn in the sorted pass ------------------------------------
function drawTree(x, cx, by, seed) {
  // snowy pine, ~24x38, base at (cx, by)
  const h = 46 + Math.floor(hash2(seed, 1, 71) * 8);
  rect(x, cx - 3, by - 7, 6, 8, PAL.k);
  rect(x, cx - 2, by - 7, 4, 7, PAL.N);
  rect(x, cx - 1, by - 7, 1, 7, PAL.n);
  const tiers = 4;
  for (let t = 0; t < tiers; t++) {
    const ty = by - 6 - t * ((h - 8) / tiers) - 2;
    const wdt = 13 - t * 2.4;
    for (let r = 0; r < 12; r++) {
      const w2 = Math.round(wdt * (r + 2) / 12);
      const y = Math.round(ty - 11 + r);
      rect(x, cx - w2 - 1, y, w2 * 2 + 2, 1, PAL.k);
    }
    for (let r = 0; r < 11; r++) {
      const w2 = Math.round(wdt * (r + 2) / 12);
      const y = Math.round(ty - 11 + r);
      rect(x, cx - w2, y, w2 * 2, 1, PAL.v);
      rect(x, cx, y, w2, 1, PAL.V);
      // snow on the upper-left side of every tier
      if (r < 5) rect(x, cx - w2, y, Math.max(1, w2 + 2 - r), 1, r === 0 ? '#ffffff' : PAL.w);
      else if (r < 8) px(x, cx - w2, y, PAL.s);
      if (r > 6 && (r + t) % 3 === 0) px(x, cx + w2 - 2, y, '#1a3a32');
    }
    rect(x, cx - Math.round(wdt) + 1, Math.round(ty), Math.round(wdt) * 2 - 2, 1, PAL.w);
  }
  px(x, cx, by - h + 1, PAL.k); px(x, cx, by - h + 2, PAL.w);
}
function drawLamp(x, cx, by, on, t) {
  rect(x, cx - 3, by - 3, 6, 3, PAL.k); rect(x, cx - 2, by - 3, 4, 2, PAL.G);
  rect(x, cx - 1, by - 34, 3, 32, PAL.k); rect(x, cx, by - 34, 1, 32, PAL.G);
  rect(x, cx - 5, by - 38, 11, 5, PAL.k);
  rect(x, cx - 4, by - 37, 9, 3, on ? '#fff0b8' : '#4e5666');
  rect(x, cx - 5, by - 40, 11, 2, PAL.w);
  rect(x, cx - 4, by - 41, 9, 1, PAL.w);
  if (on) px(x, cx - 2, by - 36, '#ffffff');
}
