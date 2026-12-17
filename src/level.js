'use strict';
// ---------------------------------------------------------------------------
// Level: parses an ASCII map, owns terrain, bakes the ground layer.
// ---------------------------------------------------------------------------
const TERRAIN = new Set(['.', '=', 'i', '~', '#', 'T', 'f', 'r', '_', '|', '+', ' ']);
const WALKABLE_GROUND = ['=', 'i', '_', '+', '.'];

class Level {
  constructor(def) {
    this.def = def;
    const rows = def.map;
    this.h = rows.length;
    this.w = Math.max(...rows.map((r) => r.length));
    this.t = [];
    this.spawns = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        let ch = rows[y][x] || '#';
        if (ch === ' ') ch = '.';
        this.t.push(ch);
      }
    }
    // pull entities out of the map and put ground under them
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const ch = this.t[y * this.w + x];
      if (!TERRAIN.has(ch)) {
        this.spawns.push({ ch, x, y });
        this.t[y * this.w + x] = this.groundFor(x, y, ch);
      }
    }
    this.pw = this.w * TS; this.ph = this.h * TS;
    this.theme = def.theme || {};
    this.dirty = true;
  }
  groundFor(x, y, ch) {
    if (ch === 'L' || ch === 'P') return '.';
    const count = {};
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const c = (this.def.map[y + dy] || '')[x + dx];
      if (c && WALKABLE_GROUND.includes(c)) count[c] = (count[c] || 0) + (Math.abs(dx) + Math.abs(dy) === 1 ? 2 : 1);
    }
    let best = this.def.floor || '.', bn = 0;
    for (const k in count) if (count[k] > bn) { bn = count[k]; best = k; }
    return best;
  }
  tile(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this.def.edge || '#';
    return this.t[y * this.w + x];
  }
  set(x, y, ch) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.t[y * this.w + x] = ch;
    if (this.canvas) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) this.paintTile(this.cx, x + i, y + j);
  }
  solid(x, y) { return SOLID_TILES.has(this.tile(x, y)); }
  isWater(x, y) { return this.tile(x, y) === '~'; }
  isIce(x, y) { return this.tile(x, y) === 'i'; }

  bake() {
    const [c, x] = makeCanvas(this.pw, this.ph);
    this.canvas = c; this.cx = x;
    for (let ty = 0; ty < this.h; ty++) for (let tx = 0; tx < this.w; tx++) this.paintTile(x, tx, ty);
  }
  paintTile(x, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return;
    const ch = this.tile(tx, ty), ox = tx * TS, oy = ty * TS, th = this.theme;
    switch (ch) {
      case '=': paintPave(x, ox, oy, tx, ty, th); break;
      case 'i': paintIce(x, ox, oy, tx, ty); break;
      case '~': paintWaterBase(x, ox, oy, tx, ty, this); break;
      case '_': case '+': paintFloor(x, ox, oy, tx, ty, ch); break;
      case '#': case '|':
        if (SOLID_WALL.has(this.tile(tx, ty + 1))) paintRoof(x, ox, oy, tx, ty, this, th);
        else paintFacade(x, ox, oy, tx, ty, this, th);
        break;
      case 'f': {
        const under = this.neighbourGround(tx, ty);
        this.paintGround(x, under, ox, oy, tx, ty);
        paintFence(x, ox, oy, tx, ty, this);
        break;
      }
      default: this.paintGround(x, ch === 'T' || ch === 'r' ? '.' : ch, ox, oy, tx, ty);
    }
    // soft contact shadows under walls and along the bottom of solids
    if (!SOLID_TILES.has(ch) && ch !== '~') {
      const up = this.tile(tx, ty - 1);
      if (SOLID_WALL.has(up)) { x.fillStyle = 'rgba(40,50,90,0.28)'; x.fillRect(ox, oy, TS, 4); x.fillStyle = 'rgba(40,50,90,0.14)'; x.fillRect(ox, oy + 4, TS, 3); }
    }
  }
  neighbourGround(tx, ty) {
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const c = this.tile(tx + dx, ty + dy);
      if (WALKABLE_GROUND.includes(c)) return c;
    }
    return '.';
  }
  paintGround(x, ch, ox, oy, tx, ty) {
    if (ch === '=') paintPave(x, ox, oy, tx, ty, this.theme);
    else if (ch === 'i') paintIce(x, ox, oy, tx, ty);
    else if (ch === '_' || ch === '+') paintFloor(x, ox, oy, tx, ty, ch);
    else paintSnow(x, ox, oy, tx, ty, this.theme);
  }
}
