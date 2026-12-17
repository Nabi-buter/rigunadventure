// =============================================================
//  GAMEPLAY: level runtime, Rigun, enemies, pickups, particles
// =============================================================
'use strict';

const L = (o) => (o && typeof o === 'object') ? (o[Save.data.settings.lang] ?? o.ko) : o;

// ---------------- Particles ----------------
class Particles {
  constructor() { this.list = []; }
  add(p) { this.list.push(Object.assign({ vx: 0, vy: 0, g: 0, life: 30, t: 0, size: 1, col: '#fff', drag: 1, kind: 'px' }, p)); }
  burst(x, y, n, opt) { for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), s = rnd(opt.smin ?? 0.5, opt.smax ?? 2); this.add(Object.assign({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (opt.up ?? 0), life: irnd(opt.lmin ?? 15, opt.lmax ?? 30) }, opt)); } }
  dust(x, y, dir = 0, n = 4, col) {
    const c = col || ['#efe6d8', '#cbbfae'];
    for (let i = 0; i < n; i++) this.add({ x: x + rnd(-4, 4), y: y - rnd(0, 2), vx: dir * rnd(0.2, 1.2) + rnd(-0.5, 0.5), vy: -rnd(0.1, 0.7), life: irnd(14, 26), col: c[i % 2], size: irnd(2, 3), drag: 0.9, kind: 'puff' });
  }
  text(x, y, str, col = '#fff') { this.add({ x, y, vy: -0.6, drag: 0.95, life: 50, kind: 'text', text: str, col }); }
  ring(x, y, r, col, life = 18) { this.add({ x, y, r, col, life, kind: 'ring' }); }
  update() {
    for (const p of this.list) {
      p.t++; p.vy += p.g; p.vx *= p.drag; p.vy *= p.drag; p.x += p.vx; p.y += p.vy;
      if (p.spin) p.a = (p.a || 0) + p.spin;
      if (p.kind === 'leaf') p.x += Math.sin(p.t * 0.05 + p.sway) * 0.5;
      if (p.floor !== undefined && p.y > p.floor) { p.y = p.floor; p.vy *= -0.4; p.vx *= 0.7; }
    }
    this.list = this.list.filter(p => p.t < p.life);
  }
  draw(ctx, cx, cy, layer = 0) {
    for (const p of this.list) {
      if ((p.layer || 0) !== layer) continue;
      const k = 1 - p.t / p.life;
      const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
      if (p.kind === 'text') { Text.draw(ctx, p.text, x, y, { size: 9, color: p.col, outline: INK, align: 'center' }); continue; }
      if (p.kind === 'img') {
        ctx.save(); ctx.translate(x, y); if (p.a) ctx.rotate(p.a); if (p.fade) ctx.globalAlpha = k;
        ctx.drawImage(p.img, -(p.img.width >> 1), -(p.img.height >> 1)); ctx.restore(); continue;
      }
      if (p.kind === 'ring') {
        const r = Math.round((1 - k * k) * p.r);
        ctx.fillStyle = p.col;
        const n = Math.max(12, r * 2 | 0);
        for (let a = 0; a < n; a++) { const an = a / n * Math.PI * 2; ctx.fillRect(x + Math.round(Math.cos(an) * r), y + Math.round(Math.sin(an) * r * (p.flat || 1)), k > 0.5 ? 2 : 1, k > 0.5 ? 2 : 1); }
        continue;
      }
      let s = p.size;
      if (p.kind === 'puff') s = Math.max(1, Math.round(p.size * (0.4 + k)));
      if (p.kind === 'leaf') { ctx.fillStyle = p.col; if ((p.t >> 4) % 2) ctx.fillRect(x, y, 2, 1); else ctx.fillRect(x, y, 1, 2); continue; }
      if (p.kind === 'mote') { ctx.globalAlpha = Math.min(1, k * 2) * (0.5 + 0.5 * Math.sin(p.t * 0.1 + p.sway)); ctx.fillStyle = p.col; ctx.fillRect(x, y, 1, 1); if (p.big) { ctx.globalAlpha *= 0.4; ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } ctx.globalAlpha = 1; continue; }
      if (p.kind === 'spark') { ctx.fillStyle = p.col; ctx.fillRect(x, y, 1, 1); if (k > 0.5) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } continue; }
      if (p.kind === 'glow') { ctx.globalAlpha = k; }
      ctx.fillStyle = p.col;
      ctx.fillRect(x - (s >> 1), y - (s >> 1), s, s);
      ctx.globalAlpha = 1;
    }
  }
}

// ---------------- Level runtime ----------------
class Level {
  constructor(def, index) {
    this.def = def; this.index = index; this.theme = def.theme;
    this.rows = def.map.map(r => r.split(''));
    this.th = this.rows.length; this.tw = this.rows[0].length;
    this.pw = this.tw * TS; this.ph = this.th * TS;
    this.crumble = new Map(); // key -> {t, state}
    this.signCount = 0;
  }
  ch(tx, ty) { if (ty < 0 || ty >= this.th || tx < 0 || tx >= this.tw) return '.'; return this.rows[ty][tx]; }
  isSolidCh(c) { return c === '#'; }
  solid(tx, ty) {
    if (tx < 0 || tx >= this.tw) return ty < this.th; // side walls
    if (ty < 0) return false;
    if (ty >= this.th) return false;
    const c = this.rows[ty][tx];
    if (c === '#' || c === 'B') return true;
    if (c === 'F') { const s = this.crumble.get(tx + ty * this.tw); return !s || s.state !== 'gone'; }
    return false;
  }
  oneWay(tx, ty) { return this.ch(tx, ty) === '='; }
  rectSolid(x, y, w, h) {
    const x0 = Math.floor(x / TS), x1 = Math.floor((x + w - 1) / TS), y0 = Math.floor(y / TS), y1 = Math.floor((y + h - 1) / TS);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.solid(tx, ty)) return true;
    return false;
  }
  hazardAt(x, y, w, h) {
    const x0 = Math.floor(x / TS), x1 = Math.floor((x + w - 1) / TS), y0 = Math.floor(y / TS), y1 = Math.floor((y + h - 1) / TS);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const c = this.ch(tx, ty);
      if (c === '^') { if (y + h > ty * TS + 8 && x + w > tx * TS + 2 && x < tx * TS + 14) return 'spike'; }
      else if (c === 'v') { if (y < ty * TS + 8 && x + w > tx * TS + 2 && x < tx * TS + 14) return 'spike'; }
      else if (c === '~') { if (y + h > ty * TS + 6) return 'liquid'; }
    }
    return null;
  }
  stepCrumble(tx, ty) {
    const k = tx + ty * this.tw; if (!this.crumble.has(k)) this.crumble.set(k, { t: 0, state: 'shake' });
  }
  updateCrumble() {
    for (const [k, s] of this.crumble) {
      s.t++;
      if (s.state === 'shake' && s.t > 26) {
        s.state = 'gone'; s.t = 0; sfx('crack');
        const tx = k % this.tw, ty = (k / this.tw) | 0;
        for (let i = 0; i < 6; i++) Game.fx.add({ x: tx * TS + rnd(2, 14), y: ty * TS + rnd(0, 6), vx: rnd(-0.6, 0.6), vy: rnd(-1, 0.5), g: 0.2, life: 40, col: THEMES[this.theme].plank[i % 3], size: 2 });
      } else if (s.state === 'gone' && s.t > 200) {
        const tx = k % this.tw, ty = (k / this.tw) | 0;
        if (!Game.player || !overlapRect(Game.player, tx * TS, ty * TS, TS, TS)) { this.crumble.delete(k); Game.fx.burst(tx * TS + 8, ty * TS + 4, 5, { col: '#fff3b0', kind: 'spark', smax: 1 }); }
      }
    }
  }
  breakBlock(tx, ty, dir = 0) {
    if (this.ch(tx, ty) !== 'B') return false;
    this.rows[ty][tx] = '.';
    sfx('break'); addShake(3);
    const T = THEMES[this.theme];
    for (let i = 0; i < 10; i++) Game.fx.add({ x: tx * TS + rnd(2, 14), y: ty * TS + rnd(2, 14), vx: rnd(-1.5, 1.5) + dir * 1.5, vy: rnd(-3.5, -1), g: 0.22, life: irnd(30, 50), col: i % 3 ? T.stone[1] : T.stone[0], size: irnd(2, 4), floor: undefined });
    Game.fx.dust(tx * TS + 8, ty * TS + 12, 0, 6);
    // hidden gems inside
    if (hash2(tx, ty, this.index) < 0.6) for (let i = 0; i < 2; i++) Game.spawn(new Gem(tx * TS + 4, ty * TS + 4, { vx: rnd(-1.2, 1.2), vy: rnd(-3.5, -2), loose: true }));
    return true;
  }
}
function overlapRect(a, x, y, w, h) { return a.x < x + w && a.x + a.w > x && a.y < y + h && a.y + a.h > y; }
function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

// ---------------- Base entity ----------------
class Ent {
  constructor(x, y, w, h) { this.x = x; this.y = y; this.w = w; this.h = h; this.vx = 0; this.vy = 0; this.t = 0; this.dead = false; this.onGround = false; this.face = 1; }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
  get bottom() { return this.y + this.h; }
  // returns true if blocked
  moveX(lv, dx) {
    const step = Math.sign(dx); let rem = Math.abs(dx);
    while (rem > 0) {
      const d = Math.min(1, rem) * step;
      if (lv.rectSolid(this.x + d, this.y, this.w, this.h)) { this.hitWallX = step; return true; }
      this.x += d; rem -= 1;
    }
    return false;
  }
  moveY(lv, dy, oneWay = true) {
    const step = Math.sign(dy); let rem = Math.abs(dy);
    while (rem > 0) {
      const d = Math.min(1, rem) * step;
      if (lv.rectSolid(this.x, this.y + d, this.w, this.h)) return true;
      if (step > 0 && oneWay && !this.dropThrough) {
        const b0 = this.y + this.h, b1 = b0 + d;
        const ty = Math.floor((b1 - 0.001) / TS);
        if (Math.floor((b0 - 0.001) / TS) < ty || b0 === ty * TS) {
          const x0 = Math.floor(this.x / TS), x1 = Math.floor((this.x + this.w - 1) / TS);
          for (let tx = x0; tx <= x1; tx++) if (lv.oneWay(tx, ty) && b0 <= ty * TS) return true;
        }
        for (const m of Game.movers) if (m.solidTop && this.x + this.w > m.x && this.x < m.x + m.w && b0 <= m.y && b1 > m.y) { this.rider = m; return true; }
      }
      this.y += d; rem -= 1;
    }
    return false;
  }
  groundCheck(lv) {
    if (lv.rectSolid(this.x, this.y + 1, this.w, this.h)) return true;
    const b = this.y + this.h;
    if (b % TS === 0) { const ty = b / TS, x0 = Math.floor(this.x / TS), x1 = Math.floor((this.x + this.w - 1) / TS); for (let tx = x0; tx <= x1; tx++) if (lv.oneWay(tx, ty)) return true; }
    for (const m of Game.movers) if (m.solidTop && this.x + this.w > m.x && this.x < m.x + m.w && Math.abs(b - m.y) < 1.01) { this.rider = m; return true; }
    return false;
  }
}

// =============================================================
//  RIGUN — the player.  Arms permanently crossed (it's cold!),
//  so he fights with his head and his butt.
// =============================================================
const PHY = { acc: 0.32, airAcc: 0.22, fric: 0.34, maxRun: 2.25, grav: 0.34, maxFall: 5.8, jumpV: -6.95, cut: 0.42, coyote: 7, buffer: 8, dashT: 13, dashV: 4.6, dashCool: 18, stompV: 7.5 };

class Player extends Ent {
  constructor(x, y) {
    super(x, y, 16, 42);
    this.maxHp = Save.data.settings.assist ? 5 : 3; this.hp = this.maxHp;
    this.state = 'normal'; this.st = 0; this.face = 1;
    this.coyote = 0; this.buf = 0; this.inv = 0; this.dashCD = 0; this.airDash = true;
    this.sx = 1; this.sy = 1; this.rot = 0; this.idleT = 0; this.trail = []; this.flash = 0;
    this.lastSafe = { x, y }; this.runT = 0; this.landT = 0; this.lookUp = 0;
  }
  get attacking() { return this.state === 'dash' || this.state === 'stomp'; }
  hurt(src, opts = {}) {
    if (this.inv > 0 || this.state === 'dead' || this.state === 'warp' || Game.cutscene) return false;
    this.hp--; this.inv = 100; this.flash = 10; Game.stats.hits++;
    sfx('hurt'); addShake(5); Engine.hitstop = 6;
    const dir = src ? Math.sign(this.cx - (src.cx ?? src.x)) || -this.face : -this.face;
    this.vx = dir * 2.6; this.vy = -3.6; this.setState('hurt');
    Game.fx.burst(this.cx, this.cy, 10, { col: '#ffffff', kind: 'spark', smax: 2.5 });
    if (this.hp <= 0) this.die();
    return true;
  }
  die() {
    this.setState('dead'); this.vx = 0; this.vy = -5; Game.stats.deaths++;
    sfx('die'); Audio2.stop(); addShake(8);
  }
  setState(s) { this.state = s; this.st = 0; }
  respawn(at) {
    this.x = at.x; this.y = at.y; this.vx = this.vy = 0; this.setState('normal'); this.inv = 90; this.rider = null;
    Game.camSnap = true;
  }
  fallOut(kind) {
    // pits & liquids: lose a heart, return to last safe ground
    if (this.state === 'dead' || this.state === 'warp') return;
    this.hp--; Game.stats.hits++; sfx('hurt'); addShake(4);
    if (kind === 'liquid') for (let i = 0; i < 14; i++) Game.fx.add({ x: this.cx + rnd(-8, 8), y: this.bottom - 4, vx: rnd(-1.5, 1.5), vy: rnd(-4, -1.5), g: 0.25, life: 40, col: THEMES[Game.level.theme].liquid.top, size: 2 });
    if (this.hp <= 0) { this.die(); return; }
    this.setState('pitwarp');
  }
  update(lv) {
    this.t++; this.st++;
    if (this.inv > 0) this.inv--;
    if (this.flash > 0) this.flash--;
    if (this.dashCD > 0) this.dashCD--;
    this.sx = approach(this.sx, 1, 0.05); this.sy = approach(this.sy, 1, 0.05);
    const ctl = !Game.cutscene;
    const L_ = ctl && Input.down('left'), R_ = ctl && Input.down('right');
    const ix = (R_ ? 1 : 0) - (L_ ? 1 : 0);
    if (ctl && Input.pressed('jump')) this.buf = PHY.buffer; else if (this.buf > 0) this.buf--;

    switch (this.state) {
      case 'dead': {
        this.vy += 0.25; this.y += this.vy; this.rot += 0.12;
        if (this.st === 70) Game.onPlayerDead();
        return;
      }
      case 'pitwarp': {
        if (this.st === 30) { this.respawn(this.lastSafe); }
        return;
      }
      case 'warp': {
        this.vx = 0; this.vy = 0; this.sx = this.sy = Math.max(0, 1 - this.st / 50);
        if (this.st % 4 === 0) Game.fx.add({ x: this.cx + rnd(-10, 10), y: this.cy + rnd(-16, 16), vx: 0, vy: -0.5, life: 30, col: '#c9a6ff', kind: 'spark' });
        return;
      }
      case 'hurt': {
        this.physics(lv, 0, 0.1);
        if (this.st > 22 && this.onGround || this.st > 45) this.setState('normal');
        return;
      }
      case 'dash': {
        const p = this.st / PHY.dashT;
        this.vx = this.face * PHY.dashV * (p < 0.7 ? 1 : 1 - (p - 0.7) * 2);
        this.vy = this.onGround ? this.vy : Math.min(this.vy + 0.05, 1);
        if (this.st % 2 === 0) this.trail.push({ x: this.x, y: this.y, face: this.face, life: 10 });
        // breakable blocks / walls
        const hx = this.face > 0 ? this.x + this.w + 1 : this.x - 2;
        const ty0 = Math.floor((this.y + 4) / TS), ty1 = Math.floor((this.y + this.h - 6) / TS);
        let broke = false;
        for (let ty = ty0; ty <= ty1; ty++) if (lv.breakBlock(Math.floor(hx / TS), ty, this.face)) broke = true;
        if (broke) { Engine.hitstop = 4; }
        const blocked = this.moveX(lv, this.vx);
        this.physicsY(lv);
        if (blocked && !broke) { this.bonk(); return; }
        if (this.st >= PHY.dashT) { this.setState('normal'); this.dashCD = PHY.dashCool; }
        if (ctl && this.buf > 0 && (this.onGround || this.coyote > 0) && this.st > 3) { this.doJump(); this.setState('normal'); this.vx = this.face * 3.3; } // dash-jump keeps momentum
        return;
      }
      case 'bonk': {
        this.physics(lv, 0, 0.12);
        if (this.st > 24) this.setState('normal');
        return;
      }
      case 'stomp': {
        if (this.st < 10) { this.vx = 0; this.vy = -1.2 + this.st * 0.12; this.rot = (this.st / 10) * Math.PI * 2 * this.face; this.y += this.vy; return; }
        this.rot = 0; this.vy = PHY.stompV; this.vx = 0; this.sy = 1.12; this.sx = 0.9;
        if (this.st % 2 === 0) this.trail.push({ x: this.x, y: this.y, face: this.face, life: 8 });
        if (this.moveY(lv, this.vy)) {
          const ty = Math.floor((this.y + this.h + 1) / TS), x0 = Math.floor(this.x / TS), x1 = Math.floor((this.x + this.w - 1) / TS);
          let broke = false;
          for (let tx = x0; tx <= x1; tx++) if (lv.breakBlock(tx, ty, 0)) broke = true;
          if (broke) { Engine.hitstop = 4; return; } // smash through and keep falling
          for (let tx = x0; tx <= x1; tx++) if (lv.ch(tx, ty) === 'F') lv.stepCrumble(tx, ty);
          this.stompLand(); return;
        }
        if (this.y > lv.ph + 40) this.fallOut('pit');
        return;
      }
    }

    // ---------------- normal ----------------
    if (ctl && Input.pressed('dash') && this.dashCD === 0 && (this.onGround || this.airDash)) {
      if (!this.onGround) this.airDash = false;
      this.setState('dash'); this.vy = this.onGround ? 0 : Math.min(this.vy, -0.5); sfx('dash');
      if (ix) this.face = ix;
      Game.fx.dust(this.cx - this.face * 6, this.bottom, -this.face, 5);
      return;
    }
    if (ctl && Input.pressed('down') && !this.onGround && this.st > 2) { this.setState('stomp'); sfx('spin'); return; }

    this.physics(lv, ix, 1);
    // facing
    if (ix) this.face = ix;
    // look up / idle
    if (this.onGround && !ix && Math.abs(this.vx) < 0.1) this.idleT++; else this.idleT = 0;
    this.lookUp = this.onGround && ctl && Input.down('up') && !ix ? this.lookUp + 1 : 0;
    // drop through one-way
    this.dropThrough = false;
    if (ctl && Input.down('down') && this.onGround && this.buf > 0) {
      const ty = Math.floor((this.y + this.h) / TS);
      const x0 = Math.floor(this.x / TS), x1 = Math.floor((this.x + this.w - 1) / TS);
      let ow = true; for (let tx = x0; tx <= x1; tx++) if (lv.solid(tx, ty)) ow = false;
      if (ow) { this.dropThrough = true; this.y += 2; this.buf = 0; this.onGround = false; this.coyote = 0; }
    }
    if (this.buf > 0 && (this.onGround || this.coyote > 0)) this.doJump();
    // variable height
    if (ctl && !Input.down('jump') && this.vy < -2 && this.jumping) { this.vy *= PHY.cut; this.jumping = false; }
  }
  doJump() {
    this.vy = PHY.jumpV; this.buf = 0; this.coyote = 0; this.onGround = false; this.jumping = true; this.rider = null;
    this.sx = 0.82; this.sy = 1.2; sfx('jump');
    Game.fx.dust(this.cx, this.bottom, 0, 6);
  }
  bounce(strong) {
    // after stomping an enemy
    const hold = Input.down('jump');
    this.vy = strong ? -7.6 : hold ? -7 : -5; this.jumping = hold; this.airDash = true;
    this.sx = 0.85; this.sy = 1.18; if (this.state === 'stomp') this.setState('normal');
  }
  bonk() {
    sfx('bonk'); addShake(3); Engine.hitstop = 3;
    this.setState('bonk'); this.vx = -this.face * 2; this.vy = -2.8;
    Game.fx.burst(this.face > 0 ? this.x + this.w : this.x, this.y + 8, 6, { col: '#ffe36b', kind: 'spark', smax: 2 });
    Game.fx.add({ x: this.cx, y: this.y - 6, life: 40, kind: 'img', img: SPR.stars, vy: -0.2 });
  }
  stompLand() {
    sfx('impact'); addShake(5); Engine.hitstop = 3;
    this.sx = 1.35; this.sy = 0.7; this.setState('normal'); this.vy = 0;
    Game.fx.dust(this.cx - 6, this.bottom, -1, 6); Game.fx.dust(this.cx + 6, this.bottom, 1, 6);
    Game.fx.ring(this.cx, this.bottom - 2, 26, '#fff3d8', 16);
    // shockwave hits grounded enemies close by
    for (const e of Game.enemies) if (!e.dead && e.onGround && Math.abs(e.cx - this.cx) < 34 && Math.abs(e.bottom - this.bottom) < 10) e.hit('stomp', Math.sign(e.cx - this.cx) || 1, this);
  }
  physicsY(lv) {
    const wasG = this.onGround;
    this.rider = null;
    if (this.moveY(lv, this.vy)) { if (this.vy > 0) { this.onGround = true; } this.vy = 0; }
    else this.onGround = this.groundCheck(lv);
    if (this.onGround) { this.coyote = PHY.coyote; this.airDash = true; } else if (this.coyote > 0) this.coyote--;
    return wasG;
  }
  physics(lv, ix, ctrlK) {
    const acc = this.onGround ? PHY.acc : PHY.airAcc;
    if (ix) this.vx = approach(this.vx, ix * PHY.maxRun, acc * ctrlK);
    else this.vx = approach(this.vx, 0, (this.onGround ? PHY.fric : 0.08));
    if (Math.abs(this.vx) > PHY.maxRun && this.onGround) this.vx = approach(this.vx, ix * PHY.maxRun, 0.15);
    // gravity (lighter at apex for floaty-but-tight feel)
    const apex = Math.abs(this.vy) < 1 && this.jumping ? 0.6 : 1;
    this.vy = Math.min(PHY.maxFall, this.vy + PHY.grav * apex);
    const prevVy = this.vy;
    if (this.moveX(lv, this.vx)) this.vx = 0;
    const wasG = this.physicsY(lv);
    if (this.onGround && !wasG) {
      // landing
      this.jumping = false;
      if (prevVy > 3) { this.sx = 1.25; this.sy = 0.78; Game.fx.dust(this.cx, this.bottom, 0, prevVy > 5 ? 8 : 4); sfx('land'); }
    }
    if (this.onGround) {
      // crumble platforms under feet
      const ty = Math.floor((this.y + this.h) / TS), x0 = Math.floor(this.x / TS), x1 = Math.floor((this.x + this.w - 1) / TS);
      for (let tx = x0; tx <= x1; tx++) if (lv.ch(tx, ty) === 'F') lv.stepCrumble(tx, ty);
      // remember safe ground (solid & not next to hazards)
      let safe = !this.rider;
      for (let tx = x0 - 1; tx <= x1 + 1; tx++) { const c = lv.ch(tx, ty); if (!(c === '#' || (c === '=' && tx >= x0 && tx <= x1))) safe = false; if (lv.ch(tx, ty - 1) === '^' || lv.ch(tx, ty) === '~') safe = false; }
      if (safe && this.t % 10 === 0) this.lastSafe = { x: this.x, y: this.y };
      // footsteps
      if (Math.abs(this.vx) > 1 && this.t % 14 === 0) { sfx('step'); Game.fx.dust(this.cx - this.face * 5, this.bottom, -this.face, 1); }
    }
    if (this.rider) {
      this.x += this.rider.dx; if (lv.rectSolid(this.x, this.y, this.w, this.h)) this.x -= this.rider.dx;
      const ny = this.rider.y - this.h;
      if (!lv.rectSolid(this.x, ny, this.w, this.h)) this.y = ny; else { this.rider = null; this.onGround = false; }
    }
  }
  post(lv) {
    // hazards & falling out
    if (this.state === 'dead' || this.state === 'pitwarp' || this.state === 'warp') return;
    if (this.y > lv.ph + 30) { this.fallOut('pit'); return; }
    const hz = lv.hazardAt(this.x + 2, this.y + 4, this.w - 4, this.h - 4);
    if (hz === 'liquid') { this.fallOut('liquid'); return; }
    if (hz === 'spike') { if (this.hurt(null)) { this.vy = -5; } }
    this.trail = this.trail.filter(t => --t.life > 0);
  }
  frameImg() {
    if (this.state === 'warp' || (this.lookUp > 8)) return CH.rigun_back_g;
    if (this.state === 'normal' && this.idleT > 150) return CH.rigun_front_g;
    return this.face > 0 ? CH.rigun_right_g : CH.rigun_left_g;
  }
  draw(ctx, camX, camY) {
    if (this.state === 'pitwarp') return;
    if (this.inv > 0 && this.state !== 'hurt' && Math.floor(this.inv / 3) % 2 && this.state !== 'dead') return;
    const im = this.frameImg();
    // afterimages
    for (const tr of this.trail) {
      const ti = tr.face > 0 ? CH.rigun_right_g : CH.rigun_left_g;
      ctx.globalAlpha = tr.life / 14;
      ctx.drawImage(this.state === 'stomp' ? ti.white : ti.white, Math.round(tr.x + this.w / 2 - ti.ax - camX), Math.round(tr.y + this.h + 2 - ti.ay - camY));
    }
    ctx.globalAlpha = 1;
    // procedural animation on the original drawing
    let bob = 0, rot = this.rot, sx = this.sx, sy = this.sy, ox = 0;
    const running = this.state === 'normal' && this.onGround && Math.abs(this.vx) > 0.4;
    if (running) {
      this.runT += Math.abs(this.vx) * 0.12;
      bob = -Math.round(Math.abs(Math.sin(this.runT * 1.6)) * 3);
      rot += Math.sin(this.runT * 1.6) * 0.07;
    } else if (this.state === 'normal' && this.onGround) {
      // idle: little cold shiver every so often
      const ph = this.t % 200;
      if (ph > 160 && ph < 190) ox = (this.t % 4 < 2 ? -1 : 1) * (Game.level.theme === 'forest' ? 0 : 1);
      bob = (this.t % 70 < 35) ? 0 : 1;
    } else if (!this.onGround && this.state === 'normal') {
      rot += clamp(this.vy * 0.025, -0.12, 0.15) * this.face;
    }
    if (this.state === 'dash') rot += this.face * 0.38;
    if (this.state === 'bonk') rot -= this.face * 0.3 * Math.max(0, 1 - this.st / 20);
    if (this.state === 'hurt') rot -= this.face * 0.25;
    const fx = Math.round(this.cx - camX) + ox, fy = Math.round(this.bottom - camY) + 2 + bob;
    ctx.save();
    ctx.translate(fx, fy);
    // pivot for rotations: torso centre
    if (rot) { ctx.translate(0, -22); ctx.rotate(rot); ctx.translate(0, 22); }
    ctx.scale(sx, sy);
    const img = this.flash > 0 ? im.white : im.img;
    ctx.drawImage(img, -Math.round(im.ax), -im.ay);
    ctx.restore();
  }
}

// =============================================================
//  ENEMIES
// =============================================================
class Enemy extends Ent {
  constructor(x, y, w, h) { super(x, y, w, h); this.hp = 1; this.flash = 0; this.face = -1; this.stompable = true; this.home = { x, y }; this.active = false; }
  get harmful() { return !this.dead; }
  hit(how, dir, p) {
    if (this.dead) return;
    this.hp--; this.flash = 8;
    if (this.hp <= 0) this.kill(how, dir);
  }
  kill(how, dir) {
    this.dead = true; Game.stats.kills++;
    sfx(how === 'stomp' ? 'stomp' : 'smack'); Engine.hitstop = 4; addShake(2);
    const spr = this.sprite();
    Game.fx.add({ x: this.cx, y: this.cy, vx: dir * 2.2, vy: -4.2, g: 0.28, life: 70, kind: 'img', img: (dir > 0 ? spr.l : spr.r), spin: dir * 0.18 });
    Game.fx.burst(this.cx, this.cy, 10, { col: '#ffffff', kind: 'spark', smax: 2.6 });
    Game.fx.ring(this.cx, this.cy, 18, '#ffffff', 12);
    // drop a gem sometimes
    if (Math.random() < 0.5) Game.spawn(new Gem(this.cx - 4, this.cy - 4, { vx: rnd(-1, 1), vy: -3, loose: true }));
  }
  sprite() { return this.frames[0]; }
  patrol(lv, speed) {
    this.vy = Math.min(this.vy + 0.3, 5);
    if (this.moveX(lv, this.face * speed)) this.face *= -1;
    else if (this.onGround) {
      // turn at ledges
      const fx = this.face > 0 ? this.x + this.w + 1 : this.x - 1;
      const ty = Math.floor((this.y + this.h + 1) / TS);
      const tx = Math.floor(fx / TS);
      if (!lv.solid(tx, ty) && !lv.oneWay(tx, ty) || lv.ch(tx, ty - 1) === '^' || lv.ch(tx, ty) === '~') this.face *= -1;
    }
    if (this.moveY(lv, this.vy)) { this.onGround = this.vy > 0; this.vy = 0; } else this.onGround = this.groundCheck(lv);
  }
  drawSpr(ctx, cx, cy, img, oy = 0) {
    const set = img;
    const im = this.flash > 0 ? set.w : (this.face > 0 ? set.r : set.l);
    ctx.save();
    const x = Math.round(this.cx - cx), y = Math.round(this.bottom - cy) + oy;
    if (this.flash > 0 && this.face < 0) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
    ctx.drawImage(im, x - (im.width >> 1), y - im.height);
    ctx.restore();
  }
  update(lv) { this.t++; if (this.flash > 0) this.flash--; }
}

class Slime extends Enemy {
  constructor(x, y) { super(x, y, 14, 11); this.frames = SPR.slime; this.hop = 0; }
  update(lv) {
    super.update(lv);
    // creeps with little hops
    const ph = this.t % 50;
    const sp = ph < 25 ? 0.55 : 0.15;
    this.patrol(lv, sp);
  }
  draw(ctx, cx, cy) { this.drawSpr(ctx, cx, cy, this.frames[(this.t / 25 | 0) % 2], 1); }
}

class Snail extends Enemy {
  constructor(x, y) { super(x, y, 16, 12); this.frames = SPR.snail; this.stompable = false; this.spiky = true; }
  update(lv) { super.update(lv); this.patrol(lv, 0.3); }
  draw(ctx, cx, cy) { this.drawSpr(ctx, cx, cy, this.frames[(this.t / 20 | 0) % 2], 1); }
}

class Bat extends Enemy {
  constructor(x, y) { super(x, y + 2, 14, 9); this.frames = SPR.bat; this.mode = 'hang'; this.baseY = y; }
  update(lv) {
    super.update(lv);
    const p = Game.player;
    if (this.mode === 'hang') {
      if (Math.abs(p.cx - this.cx) < 120 && p.cy > this.y - 20 && p.cy < this.y + 140) { this.mode = 'fly'; sfx('flap'); this.t = 0; }
      return;
    }
    const dx = p.cx - this.cx, dy = (p.y + 10) - this.cy;
    this.face = dx > 0 ? 1 : -1;
    this.vx = approach(this.vx, clamp(dx * 0.02, -1.1, 1.1), 0.04);
    this.vy = approach(this.vy, clamp(dy * 0.02, -0.8, 0.8) + Math.sin(this.t * 0.12) * 0.9, 0.06);
    this.x += this.vx; this.y += this.vy;
    if (this.t % 24 === 0) sfx('flap');
  }
  draw(ctx, cx, cy) {
    if (this.mode === 'hang') {
      // upside-down sleeping
      const im = this.frames[1].r; ctx.save(); ctx.translate(Math.round(this.cx - cx), Math.round(this.y - cy)); ctx.scale(1, -1); ctx.drawImage(im, -(im.width >> 1), -im.height); ctx.restore();
      if (this.t % 90 < 45) Text.draw(ctx, 'z', Math.round(this.cx - cx + 6), Math.round(this.y - cy - 14 - (this.t % 45) / 8), { size: 9, color: '#c9a6ff' });
      return;
    }
    this.drawSpr(ctx, cx, cy, this.frames[(this.t / 6 | 0) % 2]);
  }
}

class Goblin extends Enemy {
  constructor(x, y) { super(x, y, 14, 18); this.frames = SPR.goblin; this.hp = 1; this.push = 0; }
  // shield faces this.face — headbutts from the front are blocked
  blocks(dir) { return dir === -this.face; }
  hit(how, dir, p) {
    if (how === 'dash' && this.blocks(dir)) {
      sfx('clang'); this.vx = dir * 2.5; this.flash = 4; this.push = 20; addShake(2);
      Game.fx.burst(this.cx - dir * 6, this.cy, 8, { col: '#ffe36b', kind: 'spark', smax: 2 });
      return 'blocked';
    }
    super.hit(how, dir, p);
  }
  update(lv) {
    super.update(lv);
    const p = Game.player;
    if (this.push > 0) { this.push--; this.vx *= 0.88; this.moveX(lv, this.vx); this.vy = Math.min(this.vy + 0.3, 5); if (this.moveY(lv, this.vy)) this.vy = 0; return; }
    const near = Math.abs(p.cx - this.cx) < 150 && Math.abs(p.cy - this.cy) < 60;
    if (near) this.face = p.cx > this.cx ? 1 : -1;
    this.patrol(lv, near ? 0.7 : 0.35);
  }
  draw(ctx, cx, cy) { this.drawSpr(ctx, cx, cy, this.frames[(this.t / 12 | 0) % 2], 1); }
}

class Skeleton extends Enemy {
  constructor(x, y) { super(x, y, 12, 18); this.frames = SPR.skel; this.cool = 60 + irnd(0, 60); this.draw_ = 0; }
  update(lv) {
    super.update(lv);
    const p = Game.player;
    this.vy = Math.min(this.vy + 0.3, 5); if (this.moveY(lv, this.vy)) { this.onGround = this.vy > 0; this.vy = 0; }
    const dist = Math.abs(p.cx - this.cx);
    if (dist < 260 && Math.abs(p.cy - this.cy) < 90) {
      this.face = p.cx > this.cx ? 1 : -1;
      if (--this.cool <= 0) { this.draw_ = 30; this.cool = 130; }
    }
    if (this.draw_ > 0 && --this.draw_ === 0) { Game.spawn(new Arrow(this.cx + this.face * 8, this.y + 8, this.face)); sfx('throw'); }
  }
  draw(ctx, cx, cy) { this.drawSpr(ctx, cx, cy, this.frames[this.draw_ > 0 ? 1 : 0], 1); }
}

class Arrow extends Ent {
  constructor(x, y, dir) { super(x - 6, y, 12, 3); this.vx = dir * 3.2; this.face = dir; }
  get harmful() { return true; }
  update(lv) { this.t++; this.x += this.vx; if (lv.rectSolid(this.x, this.y, this.w, this.h) || this.t > 200) { this.dead = true; Game.fx.burst(this.cx, this.cy, 4, { col: '#9b6a43', smax: 1 }); } }
  hit(how, dir) { this.dead = true; Game.fx.burst(this.cx, this.cy, 6, { col: '#ffe36b', kind: 'spark' }); sfx('clang'); }
  draw(ctx, cx, cy) { ctx.drawImage(this.face > 0 ? SPR.arrow.r : SPR.arrow.l, Math.round(this.x - cx), Math.round(this.y - cy)); }
}

// Rotating fire chain (castle). Not killable.
class FireBar extends Ent {
  constructor(x, y, len = 4, speed = 0.025) { super(x, y, 0, 0); this.px = x + 8; this.py = y + 8; this.len = len; this.sp = speed * (hash2(x, y) < 0.5 ? 1 : -1); this.a = hash2(y, x) * 6; this.balls = []; }
  update() { this.t++; this.a += this.sp; this.balls = []; for (let i = 1; i <= this.len; i++) this.balls.push({ x: this.px + Math.cos(this.a) * i * 10, y: this.py + Math.sin(this.a) * i * 10 }); }
  touches(p) { return this.balls.some(b => b.x > p.x + 2 && b.x < p.x + p.w - 2 && b.y > p.y + 4 && b.y < p.y + p.h); }
  draw(ctx, cx, cy) {
    ctx.fillStyle = INK; ctx.fillRect(Math.round(this.px - cx) - 4, Math.round(this.py - cy) - 4, 8, 8);
    ctx.fillStyle = '#7a6a80'; ctx.fillRect(Math.round(this.px - cx) - 3, Math.round(this.py - cy) - 3, 6, 6);
    for (const b of this.balls) {
      const x = Math.round(b.x - cx), y = Math.round(b.y - cy), f = (this.t >> 2) % 2;
      ctx.fillStyle = '#c22f2f'; ctx.fillRect(x - 4, y - 4, 8, 8);
      ctx.fillStyle = '#ff8a2e'; ctx.fillRect(x - 3 + f, y - 3, 6 - f, 6);
      ctx.fillStyle = '#ffe36b'; ctx.fillRect(x - 1, y - 2, 3, 3);
      ctx.fillStyle = '#fff'; ctx.fillRect(x - 1, y - 1, 1, 1);
    }
  }
}

// Stalactite that drops when Rigun walks beneath
class Stalactite extends Ent {
  constructor(x, y) { super(x + 4, y, 8, 16); this.mode = 'hang'; this.home = { x: this.x, y }; }
  get harmful() { return this.mode === 'fall'; }
  update(lv) {
    this.t++;
    const p = Game.player;
    if (this.mode === 'hang') { if (Math.abs(p.cx - this.cx) < 24 && p.y > this.y) { this.mode = 'shake'; this.t = 0; sfx('crack'); } }
    else if (this.mode === 'shake') { if (this.t > 24) { this.mode = 'fall'; this.vy = 0; } }
    else if (this.mode === 'fall') {
      this.vy = Math.min(this.vy + 0.35, 7); this.y += this.vy;
      if (lv.rectSolid(this.x, this.y + 4, this.w, this.h - 4) || this.y > lv.ph) {
        this.mode = 'gone'; this.t = 0; sfx('shatter');
        for (let i = 0; i < 8; i++) Game.fx.add({ x: this.cx, y: this.y + 12, vx: rnd(-1.5, 1.5), vy: rnd(-2.5, -0.5), g: 0.2, life: 30, col: i % 2 ? '#7ef0ff' : '#c3b3ff', size: 2 });
      }
    } else if (this.mode === 'gone' && this.t > 240) { this.mode = 'hang'; this.x = this.home.x; this.y = this.home.y; }
  }
  draw(ctx, cx, cy) {
    if (this.mode === 'gone') return;
    const x = Math.round(this.x - cx) + (this.mode === 'shake' ? (this.t % 4 < 2 ? -1 : 1) : 0), y = Math.round(this.y - cy);
    for (let i = 0; i < 16; i++) {
      const hw = Math.max(0, Math.round((16 - i) / 16 * 4));
      ctx.fillStyle = INK; ctx.fillRect(x + 4 - hw - 1, y + i, hw * 2 + 2, 1);
      ctx.fillStyle = '#9787d8'; ctx.fillRect(x + 4 - hw, y + i, hw, 1);
      ctx.fillStyle = '#55478a'; ctx.fillRect(x + 4, y + i, hw, 1);
    }
  }
}

// =============================================================
//  PICKUPS & OBJECTS
// =============================================================
class Gem extends Ent {
  constructor(x, y, o = {}) { super(x, y, 9, 9); this.vx = o.vx || 0; this.vy = o.vy || 0; this.loose = !!o.loose; this.phase = (x + y) * 0.1; this.life = o.loose ? 600 : -1; }
  update(lv) {
    this.t++;
    if (this.loose) {
      this.vy = Math.min(this.vy + 0.22, 4); this.vx *= 0.98;
      if (this.moveX(lv, this.vx)) this.vx *= -0.6;
      if (this.moveY(lv, this.vy)) { this.vy = this.vy > 1 ? -this.vy * 0.45 : 0; this.vx *= 0.8; }
      if (--this.life <= 0) this.dead = true;
    }
    // magnet when close
    const p = Game.player, dx = p.cx - this.cx, dy = p.cy - this.cy;
    if (this.t > 20 && dx * dx + dy * dy < 30 * 30) { this.x += dx * 0.18; this.y += dy * 0.18; }
  }
  collect() {
    this.dead = true; Game.stats.gems++; sfx('coin');
    Game.fx.burst(this.cx, this.cy, 5, { col: '#c9fbff', kind: 'spark', smax: 1.5, lmax: 18 });
  }
  draw(ctx, cx, cy) {
    if (this.life > 0 && this.life < 120 && this.t % 6 < 3) return;
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy + (this.loose ? 0 : Math.sin(this.t * 0.07 + this.phase) * 1.5));
    // spinning diamond: width cycles
    const ph = Math.floor((this.t * 0.12 + this.phase)) % 6;
    const w = [4, 3, 2, 1, 2, 3][ph];
    for (let i = 0; i < 9; i++) {
      const r = i < 3 ? (i + 1) / 3 : (9 - i) / 6;
      const hw = Math.max(1, Math.round(w * r));
      ctx.fillStyle = INK; ctx.fillRect(x + 4 - hw - 1, y + i, hw * 2 + 2, 1);
    }
    for (let i = 1; i < 8; i++) {
      const r = i < 3 ? i / 3 : (8 - i) / 5.5;
      const hw = Math.max(0, Math.round(w * r) - 0);
      if (!hw) continue;
      ctx.fillStyle = i < 3 ? '#c9fbff' : '#5fd9ff'; ctx.fillRect(x + 4 - hw, y + i, hw, 1);
      ctx.fillStyle = i < 3 ? '#7ef0ff' : '#2b8fc8'; ctx.fillRect(x + 4, y + i, hw, 1);
    }
    if (ph === 0 && this.t % 60 < 6) { ctx.fillStyle = '#fff'; ctx.fillRect(x + 1, y + 2, 1, 1); ctx.fillRect(x, y + 2, 3, 1); }
  }
}

class Heart extends Ent {
  constructor(x, y) { super(x + 3, y + 4, 9, 8); }
  update() { this.t++; }
  collect() {
    const p = Game.player; if (p.hp >= p.maxHp) return false;
    this.dead = true; p.hp++; sfx('heal'); Game.fx.text(this.cx, this.y - 4, '+1', '#ff8fa0');
    Game.fx.burst(this.cx, this.cy, 8, { col: '#ff8fa0', kind: 'spark' }); return true;
  }
  draw(ctx, cx, cy) { ctx.drawImage(SPR.heart, Math.round(this.x - cx), Math.round(this.y - cy + Math.sin(this.t * 0.08) * 2)); }
}

class Shard extends Ent {
  constructor(x, y, id) { super(x + 1, y + 1, 13, 13); this.id = id; this.got = Game.stats.shards[id]; }
  update() { this.t++; if (this.t % 10 === 0) Game.fx.add({ x: this.cx + rnd(-8, 8), y: this.cy + rnd(-8, 8), vy: -0.3, life: 30, kind: 'spark', col: '#fff3b0' }); }
  collect() {
    this.dead = true; Game.stats.shards[this.id] = true; sfx('gold'); Engine.hitstop = 8;
    Game.fx.ring(this.cx, this.cy, 30, '#ffcf3f', 22); Game.fx.burst(this.cx, this.cy, 16, { col: '#ffcf3f', kind: 'spark', smax: 3 });
    Game.fx.text(this.cx, this.y - 6, L({ ko: '태양 조각!', en: 'Sun Shard!' }), '#ffe36b');
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy + Math.sin(this.t * 0.06) * 2);
    // glow halo
    glow(ctx, x + 6, y + 6, 13 + Math.sin(this.t * 0.1), '255,214,90', 0.14);
    ctx.drawImage(this.got ? SPR.shardEmpty : SPR.shard, x, y);
  }
}

class SunEmber extends Ent {
  constructor(x, y) { super(x, y, 16, 16); this.vy = -2; }
  update(lv) {
    this.t++;
    if (this.vy !== 0) { this.vy = Math.min(this.vy + 0.12, 2); if (this.moveY(lv, this.vy)) this.vy = 0; }
    if (this.t % 2 === 0) Game.fx.add({ x: this.cx + rnd(-6, 6), y: this.cy + rnd(-6, 6), vx: rnd(-0.4, 0.4), vy: -rnd(0.3, 1), life: 30, kind: 'spark', col: Math.random() < 0.5 ? '#ffcf3f' : '#ffffff' });
  }
  collect() {
    if (this.t < 60 || this.dead) return;
    this.dead = true; sfx('gold'); Engine.hitstop = 10; Game.cutscene = true;
    Game.fx.ring(this.cx, this.cy, 120, '#fff3b0', 40);
    Game.onEmber && Game.onEmber();
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.cx - cx), y = Math.round(this.cy - cy + Math.sin(this.t * 0.08) * 2), r = 9 + Math.sin(this.t * 0.2);
    glow(ctx, x, y, r * 2.2, '255,220,120', 0.2);
    drawFlame(ctx, x, y + 7, this.t, 1.6, ['#ffffff', '#fff3b0', '#ffcf3f', '#ff8a2e']);
  }
}

class Campfire extends Ent {
  constructor(x, y) { super(x - 8, y - 16, 32, 32); this.lit = false; }
  update() {
    this.t++;
    if (this.lit && this.t % 6 === 0) Game.fx.add({ x: this.cx + rnd(-3, 3), y: this.bottom - 14, vx: rnd(-0.2, 0.2), vy: -rnd(0.4, 0.9), life: 40, kind: 'spark', col: Math.random() < 0.5 ? '#ffcf3f' : '#ff8a2e', layer: 0 });
    if (!this.lit && this.t % 30 === 0) Game.fx.add({ x: this.cx + rnd(-2, 2), y: this.bottom - 8, vx: rnd(-0.1, 0.1), vy: -0.3, life: 50, kind: 'puff', col: '#8b8396', size: 3 });
  }
  activate() {
    if (this.lit) return;
    this.lit = true; sfx('checkpoint');
    const p = Game.player;
    Game.checkpoint = { x: this.cx - p.w / 2, y: this.bottom - p.h };
    if (p.hp < p.maxHp) { p.hp = p.maxHp; Game.fx.text(this.cx, this.y - 10, L({ ko: '따뜻해...', en: 'So warm...' }), '#ffcf8a'); }
    else Game.fx.text(this.cx, this.y - 10, L({ ko: '체크포인트', en: 'Checkpoint' }), '#ffcf8a');
    Game.fx.burst(this.cx, this.bottom - 10, 18, { col: '#ffcf3f', kind: 'spark', smax: 2.5, up: 1 });
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.cx - cx), y = Math.round(this.bottom - cy);
    // stones ring
    const stones = [[-11, -3], [-6, -2], [0, -2], [6, -2], [11, -3]];
    for (const [sx, sy] of stones) { ctx.fillStyle = INK; ctx.fillRect(x + sx - 3, y + sy - 2, 6, 4); ctx.fillStyle = '#8e8676'; ctx.fillRect(x + sx - 2, y + sy - 2, 4, 2); ctx.fillStyle = '#655e55'; ctx.fillRect(x + sx - 2, y + sy, 4, 1); }
    // logs (crossed)
    ctx.fillStyle = INK; ctx.fillRect(x - 9, y - 7, 18, 5);
    ctx.fillStyle = '#7a5338'; ctx.fillRect(x - 8, y - 6, 16, 3);
    ctx.fillStyle = '#c98f52'; ctx.fillRect(x - 8, y - 6, 2, 3); ctx.fillRect(x + 6, y - 6, 2, 3);
    if (this.lit) {
      // warm light pool
      glow(ctx, x, y - 12, 30 + Math.sin(this.t * 0.2) * 1.5, '255,170,70', 0.09);
      drawFlame(ctx, x, y - 6, this.t, 1.5);
    } else {
      ctx.fillStyle = '#3c3747'; ctx.fillRect(x - 3, y - 9, 6, 2);
    }
  }
}

class Spring extends Ent {
  constructor(x, y) { super(x + 1, y + 6, 14, 10); this.sq = 0; }
  update() { this.t++; if (this.sq > 0) this.sq--; }
  fire(p) {
    this.sq = 12; p.vy = -10.2; p.jumping = false; p.airDash = true; p.setState('normal'); p.sx = 0.75; p.sy = 1.3; sfx('spring');
    Game.fx.dust(this.cx, this.bottom - 4, 0, 6);
  }
  draw(ctx, cx, cy) { const im = SPR.mushroom[this.sq > 0 ? 1 : 0]; ctx.drawImage(im, Math.round(this.cx - cx - 8), Math.round(this.bottom - cy - 12)); }
}

class Sign extends Ent {
  constructor(x, y, text) { super(x, y, 16, 16); this.text = text; this.show = 0; }
  update() { this.t++; const p = Game.player; const near = Math.abs(p.cx - this.cx) < 26 && Math.abs(p.bottom - this.bottom) < 24; this.show = approach(this.show, near ? 1 : 0, 0.15); }
  draw(ctx, cx, cy) { ctx.drawImage(SPR.sign, Math.round(this.x - cx), Math.round(this.y - cy + 4)); }
  drawUI(ctx, cx, cy) {
    if (this.show <= 0) return;
    const lines = L(this.text).split('\n');
    const w = Math.max(...lines.map(l => Text.width(l))) + 14, h = lines.length * 13 + 8;
    const x = clamp(Math.round(this.cx - cx - w / 2), 4, VW - w - 4), y = Math.max(4, Math.round(this.y - cy - h - 44 + (1 - this.show) * 6));
    ctx.globalAlpha = this.show;
    ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#f6ecd2'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#d9c59c'; ctx.fillRect(x, y + h - 2, w, 2);
    lines.forEach((l, i) => Text.draw(ctx, l, x + 7, y + 4 + i * 13, { color: '#3a2a24' }));
    ctx.globalAlpha = 1;
  }
}

class Portal extends Ent {
  constructor(x, y) { super(x - 8, y - 32, 32, 48); this.open = true; }
  update() {
    this.t++;
    if (this.t % 3 === 0) { const a = rnd(0, Math.PI * 2); Game.fx.add({ x: this.cx + Math.cos(a) * 18, y: this.cy + Math.sin(a) * 24, vx: -Math.cos(a) * 0.5, vy: -Math.sin(a) * 0.6, life: 34, kind: 'spark', col: Math.random() < 0.5 ? '#c9a6ff' : '#7ef0ff' }); }
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.cx - cx), y = Math.round(this.cy - cy);
    // stone arch
    for (let a = 0; a <= 28; a++) {
      const an = Math.PI + a / 28 * Math.PI, rx = 22, ry = 30;
      const px = x + Math.round(Math.cos(an) * rx), py = y + Math.round(Math.sin(an) * ry);
      ctx.fillStyle = INK; ctx.fillRect(px - 4, py - 4, 8, 8);
    }
    for (let a = 0; a <= 28; a++) {
      const an = Math.PI + a / 28 * Math.PI, rx = 22, ry = 30;
      const px = x + Math.round(Math.cos(an) * rx), py = y + Math.round(Math.sin(an) * ry);
      ctx.fillStyle = a % 4 === 0 ? '#655e55' : '#8e8676'; ctx.fillRect(px - 3, py - 3, 6, 6);
      ctx.fillStyle = '#b7b09f'; ctx.fillRect(px - 3, py - 3, 6, 1);
    }
    for (const sx of [-22, 22]) { ctx.fillStyle = INK; ctx.fillRect(x + sx - 4, y, 8, 25); ctx.fillStyle = '#8e8676'; ctx.fillRect(x + sx - 3, y, 6, 24); ctx.fillStyle = '#655e55'; ctx.fillRect(x + sx + 1, y, 2, 24); }
    // swirling vortex
    for (let r = 17; r > 0; r -= 1) {
      const k = r / 17;
      ctx.fillStyle = ['#2a1d50', '#4b2f8a', '#7a4fd0', '#a37bff', '#c9a6ff', '#ffffff'][Math.min(5, Math.floor((1 - k) * 6 + Math.sin(this.t * 0.1 + r) * 0.6))];
      const ry = Math.round(r * 1.35);
      ctx.fillRect(x - r, y - ry + 6, r * 2, ry * 2 - 6 + 0);
    }
    for (let i = 0; i < 10; i++) {
      const a = this.t * 0.06 + i * 0.63, r = 4 + ((i * 7 + this.t * 0.3) % 13);
      ctx.fillStyle = i % 2 ? '#ffffff' : '#7ef0ff';
      ctx.fillRect(x + Math.round(Math.cos(a) * r), y + 6 + Math.round(Math.sin(a) * r * 1.3), 1, 1);
    }
  }
}

class Mover {
  // moving platform: kind 'h' or 'v'; width in tiles
  constructor(x, y, kind, w = 3, range = 3.5) { this.x0 = x; this.y0 = y; this.x = x; this.y = y; this.w = w * TS; this.h = 8; this.kind = kind; this.range = range * TS; this.t = hash2(x, y) * 400; this.dx = 0; this.solidTop = true; }
  update() {
    this.t++;
    const o = Math.sin(this.t * 0.016) * this.range;
    const nx = this.kind === 'h' ? this.x0 + o : this.x0, ny = this.kind === 'v' ? this.y0 + o : this.y0;
    this.dx = nx - this.x; this.dy = ny - this.y; this.x = nx; this.y = ny;
  }
  draw(ctx, cx, cy, T) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
    ctx.fillStyle = INK; ctx.fillRect(x, y, this.w, 9);
    ctx.fillStyle = T.plank[1]; ctx.fillRect(x + 1, y + 1, this.w - 2, 6);
    ctx.fillStyle = T.plank[0]; ctx.fillRect(x + 1, y + 1, this.w - 2, 1);
    ctx.fillStyle = T.plank[2]; ctx.fillRect(x + 1, y + 6, this.w - 2, 1);
    for (let i = 8; i < this.w; i += 16) { ctx.fillStyle = T.plank[3]; ctx.fillRect(x + i, y + 2, 1, 4); }
    // glowing rune underneath (it's magic)
    ctx.fillStyle = (this.t >> 3) % 2 ? '#7ef0ff' : '#c9a6ff';
    ctx.fillRect(x + (this.w >> 1) - 2, y + 8, 4, 2);
    ctx.fillStyle = INK; ctx.fillRect(x + (this.w >> 1) - 3, y + 10, 6, 1);
  }
}

// =============================================================
//  GAME (current run)
// =============================================================
const Game = {
  level: null, player: null, enemies: [], items: [], objs: [], movers: [], hazards: [], projectiles: [], signs: [],
  fx: null, camX: 0, camY: 0, camSnap: true, checkpoint: null, stats: null, cutscene: false, boss: null,
  load(index) {
    const def = LEVELS[index];
    const lv = this.level = new Level(def, index);
    this.enemies = []; this.items = []; this.objs = []; this.movers = []; this.hazards = []; this.projectiles = []; this.signs = [];
    this.fx = new Particles(); this.boss = null; this.cutscene = false; this.cleared = false;
    this.stats = { gems: 0, gemsTotal: 0, shards: [false, false, false], deaths: 0, hits: 0, kills: 0, time: 0 };
    let start = { x: 32, y: 32 }; let shardId = 0; const decor = [];
    for (let ty = 0; ty < lv.th; ty++) for (let tx = 0; tx < lv.tw; tx++) {
      const c = lv.rows[ty][tx], x = tx * TS, y = ty * TS;
      const clear = () => { lv.rows[ty][tx] = '.'; };
      switch (c) {
        case 'P': start = { x: x, y: y + TS - 42 }; clear(); break;
        case 'E': this.objs.push(this.portal = new Portal(x, y)); clear(); break;
        case 'C': this.objs.push(new Campfire(x, y + TS - 16)); clear(); break;
        case 'o': this.items.push(new Gem(x + 3, y + 3)); this.stats.gemsTotal++; clear(); break;
        case 'H': this.items.push(new Heart(x, y)); clear(); break;
        case '*': this.items.push(new Shard(x, y, shardId++)); clear(); break;
        case 's': this.enemies.push(new Slime(x + 1, y + 5)); clear(); break;
        case 'h': this.enemies.push(new Snail(x, y + 4)); clear(); break;
        case 'a': this.enemies.push(new Bat(x + 1, y)); clear(); break;
        case 'g': this.enemies.push(new Goblin(x + 1, y - 2)); clear(); break;
        case 'k': this.enemies.push(new Skeleton(x + 2, y - 2)); clear(); break;
        case 'w': this.hazards.push(new FireBar(x, y)); clear(); break;
        case 'D': this.hazards.push(new Stalactite(x, y)); clear(); break;
        case 'S': this.objs.push(new Spring(x, y)); clear(); break;
        case 'M': this.movers.push(new Mover(x - TS, y, 'h')); clear(); break;
        case 'V': this.movers.push(new Mover(x - TS, y, 'v')); clear(); break;
        case '?': { this.signs.push(new Sign(x, y, null)); clear(); break; }
        case 'T': case 't': case 'f': case 'm': case 'r': case 'c': case 'l': case 'n': case 'x': case 'W':
          decor.push([{ T: 'tree', t: 'bush', f: 'flower', m: 'shroom', r: 'rock', c: 'crystal', l: 'torch', n: 'chain', x: 'skull', W: 'window' }[c], tx, ty]); clear(); break;
      }
    }
    // signs read left-to-right
    this.signs.sort((a, b) => a.x - b.x).forEach((s, i) => { s.text = def.signs[i] || { ko: '...', en: '...' }; });
    this.decor = decor;
    // gems inside breakable blocks also count toward the total
    for (let ty = 0; ty < lv.th; ty++) for (let tx = 0; tx < lv.tw; tx++) if (lv.rows[ty][tx] === 'B' && hash2(tx, ty, lv.index) < 0.6) this.stats.gemsTotal += 2;
    this.player = new Player(start.x, start.y);
    this.checkpoint = { x: start.x, y: start.y };
    this.tiles = bakeLevelTiles(lv);
    this.bg = buildBackground(def.theme);
    this.camSnap = true;
    if (def.boss) this.boss = new Boss(def.boss.x * TS, def.boss.y * TS);
  },
  onBossDefeated(x, y) {
    this.items.push(new SunEmber(x - 8, y - 8));
    Audio2.jingle([['G4', 2], ['C5', 2], ['E5', 2], ['G5', 4], ['E5', 2], ['G5', 8]], 'pulse25', 0.1);
  },
  spawn(e) { if (e instanceof Gem) this.items.push(e); else this.projectiles.push(e); },
  onPlayerDead() {
    // respawn at checkpoint
    Transition.start(() => {
      const p = this.player;
      p.hp = p.maxHp; p.rot = 0; p.respawn(this.checkpoint); p.lastSafe = { x: this.checkpoint.x, y: this.checkpoint.y };
      this.projectiles = [];
      if (this.boss) this.boss.reset();
      Audio2.play(this.boss && this.boss.state !== 'wait' ? 'boss' : this.level.def.music);
    });
  },
  update() {
    const lv = this.level, p = this.player;
    if (!this.cleared && !this.cutscene) this.stats.time++;
    lv.updateCrumble();
    for (const m of this.movers) m.update();
    p.update(lv);
    p.post(lv);
    const pAlive = p.state !== 'dead' && p.state !== 'pitwarp' && p.state !== 'warp';
    // enemies
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (Math.abs(e.cx - p.cx) > VW * 0.9 && !e.active) continue; // sleep off-screen
      e.active = Math.abs(e.cx - p.cx) < VW * 0.9;
      e.update(lv);
      if (e.y > lv.ph + 50) e.dead = true;
      if (!pAlive || !overlap(e, p)) continue;
      const dirToE = Math.sign(e.cx - p.cx) || p.face;
      if (p.state === 'dash') {
        const r = e.hit('dash', p.face, p);
        if (r === 'blocked') { p.bonk(); }
        else { p.airDash = true; p.dashCD = 0; if (!p.onGround) { p.vy = -3.5; } p.setState('normal'); p.vx = -p.face * 1.2; Engine.hitstop = 5; }
        continue;
      }
      const fromAbove = p.vy > 0 && p.bottom - e.y < 12 + p.vy;
      if (p.state === 'stomp' || fromAbove) {
        if (e.spiky) { p.hurt(e); p.vy = -5; continue; }
        e.hit('stomp', dirToE, p); p.bounce(p.state === 'stomp'); continue;
      }
      if (p.hurt(e)) e.face = -dirToE;
    }
    this.enemies = this.enemies.filter(e => !e.dead);
    // hazards
    for (const h of this.hazards) {
      h.update(lv);
      if (!pAlive) continue;
      if (h instanceof FireBar) { if (h.touches(p)) p.hurt(h); }
      else if (h.harmful && overlap(h, p)) p.hurt(h);
    }
    // projectiles
    for (const pr of this.projectiles) {
      pr.update(lv);
      if (pr.dead || !pAlive) continue;
      if (overlap(pr, p)) {
        if (p.attacking && pr.hit) { pr.hit('dash', p.face); continue; }
        if (pr.harmful && p.hurt(pr)) pr.dead = true;
      }
    }
    this.projectiles = this.projectiles.filter(e => !e.dead);
    // items
    for (const it of this.items) { it.update(lv); if (pAlive && overlap(it, p) && it.collect) it.collect(); }
    this.items = this.items.filter(e => !e.dead);
    for (const o of this.objs) {
      o.update(lv);
      if (!pAlive) continue;
      if (o instanceof Campfire && overlap(o, p)) o.activate();
      if (o instanceof Spring && overlap(o, p) && p.vy >= 0 && p.bottom < o.bottom + 2) o.fire(p);
      if (o instanceof Portal && !this.cleared && Math.abs(p.cx - o.cx) < 10 && Math.abs(p.bottom - o.bottom) < 8) this.clearStage();
    }
    for (const s of this.signs) s.update();
    if (this.boss) this.boss.update(lv);
    this.ambient();
    this.fx.update();
    this.updateCamera();
  },
  ambient() {
    const th = this.level.theme, cx = this.camX, cy = this.camY, f = Engine.frame;
    if (th === 'forest' && f % 18 === 0) this.fx.add({ x: cx + rnd(0, VW + 80), y: cy - 4, vx: -rnd(0.2, 0.6), vy: rnd(0.25, 0.5), life: 600, kind: 'leaf', sway: rnd(0, 6), col: ['#8fd14f', '#c8f27a', '#ffcf3f', '#e8863a'][irnd(0, 3)] });
    if (th === 'forest' && f % 40 === 0) this.fx.add({ x: cx + rnd(0, VW), y: cy + rnd(VH * 0.4, VH * 0.85), vx: rnd(-0.2, 0.2), vy: -rnd(0.05, 0.2), life: 200, kind: 'mote', sway: rnd(0, 6), col: '#fff6a0', big: true });
    if (th === 'cave' && f % 6 === 0) this.fx.add({ x: cx + rnd(0, VW), y: cy + rnd(0, VH), vx: rnd(-0.1, 0.1), vy: -rnd(0.05, 0.25), life: irnd(120, 240), kind: 'mote', sway: rnd(0, 6), col: Math.random() < 0.6 ? '#7ef0ff' : '#c9a6ff', big: Math.random() < 0.3 });
    if ((th === 'castle' || th === 'throne') && f % 8 === 0) this.fx.add({ x: cx + rnd(0, VW), y: cy + VH + 2, vx: rnd(-0.3, 0.3), vy: -rnd(0.4, 1), life: irnd(150, 300), kind: 'mote', sway: rnd(0, 6), col: Math.random() < 0.6 ? '#ff8a2e' : '#ffcf3f' });
  },
  clearStage() {
    this.cleared = true; const p = this.player;
    p.setState('warp'); sfx('door'); Audio2.stop();
    this.stats.gems = this.stats.gems;
    setTimeout(() => Audio2.jingle([['C5', 2], ['E5', 2], ['G5', 2], ['C6', 6], ['B5', 2], ['C6', 8]], 'pulse25', 0.08), 300);
  },
  updateCamera() {
    const lv = this.level, p = this.player;
    let tx, ty;
    if (this.boss && this.boss.arena) { tx = this.boss.arena.x; ty = this.boss.arena.y; }
    else {
      const look = p.face * 34 + p.vx * 6;
      this.lookX = lerp(this.lookX || 0, look, 0.04);
      tx = p.cx + this.lookX - VW / 2;
      ty = p.bottom - VH * 0.62 + (p.lookUp > 30 ? -50 : 0);
    }
    tx = clamp(tx, 0, lv.pw - VW); ty = clamp(ty, 0, Math.max(0, lv.ph - VH));
    if (this.camSnap) { this.camX = tx; this.camY = ty; this.camSnap = false; }
    else { this.camX = lerp(this.camX, tx, 0.12); this.camY = lerp(this.camY, ty, p.onGround || p.y > this.camY + VH * 0.75 ? 0.1 : 0.04); }
  },
  draw(ctx) {
    const lv = this.level;
    const cx = Math.round(this.camX) + Engine.shakeX, cy = Math.round(this.camY) + Engine.shakeY;
    // parallax
    for (const l of this.bg) {
      const w = l.img.width;
      const ox = -Math.round((cx * l.f) % w), oy = -Math.round(Math.max(0, cy) * l.yf * 0.3);
      for (let x = ox; x < VW; x += w) ctx.drawImage(l.img, x, oy);
      if (oy < 0) { /* fill bottom */ }
    }
    // decor props behind tiles
    for (const d of this.decor) {
      const img = DECOR[d[0]]; if (!img) continue;
      const x = d[1] * TS - cx, y = d[2] * TS + TS - img.height - cy + (d[3] || 0);
      if (x > VW || x + img.width < 0) continue;
      ctx.drawImage(img, Math.round(x - (img.width >> 1) + 8), Math.round(y));
      if (d[0] === 'torch') drawFlame(ctx, Math.round(x + 8), Math.round(y + 1), Engine.frame + d[1] * 7, 1);
    }
    for (const o of this.objs) if (o instanceof Portal) o.draw(ctx, cx, cy);
    for (const m of this.movers) m.draw(ctx, cx, cy, THEMES[lv.theme]);
    // static tiles
    ctx.drawImage(this.tiles, cx, cy, VW, VH, 0, 0, VW, VH);
    this.drawDynamicTiles(ctx, cx, cy);
    for (const s of this.signs) s.draw(ctx, cx, cy);
    for (const o of this.objs) if (!(o instanceof Portal)) o.draw(ctx, cx, cy);
    for (const it of this.items) it.draw(ctx, cx, cy);
    for (const h of this.hazards) h.draw(ctx, cx, cy);
    if (this.boss) this.boss.drawBack(ctx, cx, cy);
    for (const e of this.enemies) e.draw(ctx, cx, cy);
    this.player.draw(ctx, cx, cy);
    if (this.boss) this.boss.draw(ctx, cx, cy);
    for (const pr of this.projectiles) pr.draw(ctx, cx, cy);
    this.fx.draw(ctx, cx, cy, 0);
    this.drawLiquid(ctx, cx, cy);
    this.drawLighting(ctx, cx, cy);
    for (const s of this.signs) s.drawUI(ctx, cx, cy);
  },
  drawDynamicTiles(ctx, cx, cy) {
    const lv = this.level, T = THEMES[lv.theme];
    const x0 = Math.floor(cx / TS), x1 = Math.ceil((cx + VW) / TS), y0 = Math.floor(cy / TS), y1 = Math.ceil((cy + VH) / TS);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const c = lv.ch(tx, ty), x = tx * TS - cx, y = ty * TS - cy;
      if (c === 'B') {
        ctx.fillStyle = INK; ctx.fillRect(x, y, 16, 16);
        ctx.fillStyle = T.stone[1]; ctx.fillRect(x + 1, y + 1, 14, 14);
        ctx.fillStyle = T.stone[0]; ctx.fillRect(x + 1, y + 1, 14, 2); ctx.fillRect(x + 1, y + 1, 2, 14);
        ctx.fillStyle = T.stone[2]; ctx.fillRect(x + 1, y + 13, 14, 2); ctx.fillRect(x + 13, y + 1, 2, 14);
        // crack
        ctx.fillStyle = INK; ctx.fillRect(x + 5, y + 3, 1, 3); ctx.fillRect(x + 6, y + 6, 1, 3); ctx.fillRect(x + 7, y + 8, 3, 1); ctx.fillRect(x + 10, y + 9, 1, 3); ctx.fillRect(x + 4, y + 9, 2, 1);
      } else if (c === 'F') {
        const s = lv.crumble.get(tx + ty * lv.tw);
        if (s && s.state === 'gone') { if (s.t > 170 && s.t % 6 < 3) { ctx.globalAlpha = 0.4; } else continue; }
        const sh = s && s.state === 'shake' ? (s.t % 4 < 2 ? 1 : -1) : 0;
        ctx.fillStyle = INK; ctx.fillRect(x + sh, y, 16, 8);
        ctx.fillStyle = T.plank[1]; ctx.fillRect(x + 1 + sh, y + 1, 14, 5);
        ctx.fillStyle = T.plank[0]; ctx.fillRect(x + 1 + sh, y + 1, 14, 1);
        ctx.fillStyle = T.plank[3]; ctx.fillRect(x + 5 + sh, y + 2, 1, 3); ctx.fillRect(x + 10 + sh, y + 1, 1, 2); ctx.fillRect(x + 9 + sh, y + 3, 1, 2);
        ctx.globalAlpha = 1;
      }
    }
  },
  drawLiquid(ctx, cx, cy) {
    const lv = this.level, Lq = THEMES[lv.theme].liquid;
    const x0 = Math.floor(cx / TS), x1 = Math.ceil((cx + VW) / TS), y0 = Math.floor(cy / TS), y1 = Math.ceil((cy + VH) / TS);
    const f = Engine.frame;
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (lv.ch(tx, ty) !== '~') continue;
      const x = tx * TS - cx, y = ty * TS - cy, top = lv.ch(tx, ty - 1) !== '~';
      ctx.globalAlpha = Lq.lava ? 1 : 0.82;
      ctx.fillStyle = Lq.body; ctx.fillRect(x, y + (top ? 5 : 0), 16, top ? 11 : 16);
      ctx.fillStyle = Lq.deep; if (!top) ctx.fillRect(x, y + 8, 16, 8);
      if (top) for (let i = 0; i < 16; i++) {
        const wy = Math.round(Math.sin((tx * 16 + i) * 0.35 + f * 0.08) * 1.2);
        ctx.fillStyle = Lq.top; ctx.fillRect(x + i, y + 5 + wy, 1, 2);
        if ((i + (f >> 3)) % 11 === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + i, y + 5 + wy, 1, 1); }
      }
      ctx.globalAlpha = 1;
      if (Lq.lava && top && hash2(tx, f >> 4) < 0.03) this.fx.add({ x: x + cx + rnd(0, 16), y: y + cy + 4, vy: -rnd(1, 2.4), vx: rnd(-0.3, 0.3), g: 0.1, life: 30, col: '#ffcf3f', size: 2 });
    }
  },
  drawLighting(ctx, cx, cy) {
    const theme = this.level.theme;
    if (theme !== 'cave' && theme !== 'castle' && theme !== 'throne') {
      // forest: soft god-rays
      ctx.globalAlpha = 0.07; ctx.fillStyle = '#fffbe0';
      for (let i = 0; i < 4; i++) {
        const bx = ((i * 173 - cx * 0.3) % (VW + 200) + VW + 200) % (VW + 200) - 100;
        for (let y = 0; y < VH; y += 2) ctx.fillRect(Math.round(bx + y * 0.45), y, 26, 2);
      }
      ctx.globalAlpha = 1;
      return;
    }
    // darkness with light sources (cave strongest)
    if (!this.dark) this.dark = makeCanvas(VW, VH);
    const g = this.dark.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, VW, VH);
    g.fillStyle = theme === 'cave' ? 'rgba(8,5,20,0.62)' : theme === 'throne' ? 'rgba(20,5,18,0.16)' : 'rgba(20,5,18,0.3)';
    g.fillRect(0, 0, VW, VH);
    g.globalCompositeOperation = 'destination-out';
    const light = (x, y, r) => {
      // stepped rings = pixel-art light falloff
      for (let k = 4; k >= 1; k--) {
        g.fillStyle = 'rgba(0,0,0,0.25)';
        const rr = r * k / 4;
        g.beginPath(); g.arc(Math.round(x), Math.round(y), rr, 0, Math.PI * 2); g.fill();
      }
    };
    const p = this.player;
    light(p.cx - cx, p.cy - cy, 120);
    for (const o of this.objs) { if (o instanceof Campfire && o.lit) light(o.cx - cx, o.bottom - 10 - cy, 90); if (o instanceof Portal) light(o.cx - cx, o.cy - cy, 70); }
    for (const it of this.items) if (it instanceof Shard) light(it.cx - cx, it.cy - cy, 40);
    for (const d of this.decor) if (d[0] === 'crystal' || d[0] === 'torch') light(d[1] * TS + 8 - cx, d[2] * TS - cy, d[0] === 'torch' ? 70 : 84);
    for (const h of this.hazards) if (h instanceof FireBar) light(h.px - cx, h.py - cy, 60);
    if (this.boss) light(this.boss.hx - cx, this.boss.hy - cy, 220);
    // lava glow from below
    g.fillStyle = 'rgba(0,0,0,0.5)';
    const lv = this.level;
    for (let tx = Math.floor(cx / TS); tx < (cx + VW) / TS; tx++) for (let ty = Math.floor(cy / TS); ty < (cy + VH) / TS; ty++) if (lv.ch(tx, ty) === '~' && lv.ch(tx, ty - 1) !== '~') { g.fillRect(tx * TS - cx - 8, ty * TS - cy - 30, 32, 40); }
    ctx.drawImage(this.dark, 0, 0);
  },
};
