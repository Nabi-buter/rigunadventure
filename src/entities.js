'use strict';
// ---------------------------------------------------------------------------
// Entities. Positions are the point where the thing touches the ground.
// ---------------------------------------------------------------------------
const EMBER_MAX = 11;

class Ent {
  constructor(x, y) { this.x = x; this.y = y; this.dead = false; this.solid = false; this.hw = 7; this.hh = 6; }
  get box() { return { x: this.x - this.hw, y: this.y - this.hh, w: this.hw * 2, h: this.hh }; }
  update() { }
  draw() { }
  get sortY() { return this.y; }
}

// ---------------------------------------------------------------- particles
class Particle {
  constructor(o) {
    Object.assign(this, { vx: 0, vy: 0, z: 0, vz: 0, g: 0, life: 1, size: 1, color: '#fff', drag: 0, fade: true, shape: 'sq' }, o);
    this.max = this.life;
  }
  update(dt) {
    this.life -= dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.drag) { const d = Math.pow(1 - this.drag, dt * 60); this.vx *= d; this.vy *= d; }
    if (this.g) {
      this.vz -= this.g * dt; this.z += this.vz * dt;
      if (this.z < 0) { this.z = 0; this.vz *= -0.35; this.vx *= 0.6; this.vy *= 0.6; }
    }
    return this.life > 0;
  }
  draw(c) {
    const a = this.fade ? clamp(this.life / this.max, 0, 1) : 1;
    c.globalAlpha = a * (this.alpha || 1);
    c.fillStyle = this.color;
    const s = this.grow ? Math.round(this.size * (1 + (1 - this.life / this.max) * this.grow)) : this.size;
    c.fillRect(Math.round(this.x - s / 2), Math.round(this.y - this.z - s / 2), s, s);
    c.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- player
class Player extends Ent {
  constructor(x, y) {
    super(x, y);
    this.hw = 6; this.hh = 7;
    this.vx = 0; this.vy = 0;
    this.dir = 'down';
    this.state = 'normal';
    this.warmth = 100;
    this.ember = 0;
    this.iframes = 0; this.dashT = 0; this.dashCd = 0; this.dashDir = { x: 0, y: 1 };
    this.phase = 0; this.bob = 0; this.stepDist = 0; this.printSide = 0;
    this.breathT = 1; this.shiverT = 0; this.shx = 0;
    this.trail = []; this.trailT = 0;
    this.stateT = 0; this.flash = 0;
    this.safe = { x, y };
    this.warming = false;
    this.wasWarming = false;
    this.lowBeat = 0;
    this.hitThisDash = new Set();
  }
  sprite() { return 'rigun_' + (this.dir === 'down' ? 'front' : this.dir === 'up' ? 'back' : this.dir); }
  faceFrom(x, y) {
    if (Math.abs(x) > Math.abs(y) * 1.1) this.dir = x < 0 ? 'left' : 'right';
    else if (Math.abs(y) > 0.01) this.dir = y < 0 ? 'up' : 'down';
  }
  hurt(g, dmg, fromX, fromY, kb = 120) {
    if (this.iframes > 0 || this.state === 'dash' || this.state === 'frozen' || this.state === 'splash' || g.won) return false;
    this.warmth -= dmg;
    g.stats.hits++;
    this.iframes = 1.1; this.flash = 0.12;
    const d = Math.hypot(this.x - fromX, this.y - fromY) || 1;
    this.vx = (this.x - fromX) / d * kb; this.vy = (this.y - fromY) / d * kb;
    this.state = 'hurt'; this.stateT = 0.22;
    if (this.ember > 0) { this.ember = 0; g.burst(this.x, this.y - 50, 8, ['#ff8a3d', '#ffd166', '#888'], 50); g.toast(T('emberLost'), 1.2); }
    Audio_.sfx('hurt');
    g.shake(4, 0.2); g.hitstop(0.06);
    if (this.warmth <= 0) this.freeze(g);
    return true;
  }
  freeze(g) {
    this.warmth = 0; this.state = 'frozen'; this.stateT = 2.2; this.vx = this.vy = 0;
    g.stats.freezes++;
    Audio_.sfx('freeze');
    g.shake(3, 0.4);
    g.burst(this.x, this.y - 25, 24, ['#ffffff', '#c4ecfb', '#84c6ea'], 70);
  }
  update(dt, g) {
    const lvl = g.level;
    this.iframes = Math.max(0, this.iframes - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.stateT -= dt;

    if (this.state === 'frozen') {
      if (this.stateT <= 0) g.respawn();
      return;
    }
    if (this.state === 'splash') {
      if (this.stateT <= 0) {
        this.state = 'normal'; this.x = this.safe.x; this.y = this.safe.y; this.vx = this.vy = 0;
        this.iframes = 1.0;
        if (this.warmth <= 0) this.freeze(g);
      }
      return;
    }
    if (this.state === 'exit' || this.state === 'cutscene') { this.anim(dt, 0); return; }

    const ax = g.inputLocked ? { x: 0, y: 0 } : Input.axis();
    const onIce = lvl.isIce(Math.floor(this.x / TS), Math.floor((this.y - 2) / TS));
    let moving = Math.hypot(ax.x, ax.y) > 0.15;

    if (this.state === 'dash') {
      const sp = 265 * (this.stateT > 0.05 ? 1 : 0.6);
      this.vx = this.dashDir.x * sp; this.vy = this.dashDir.y * sp;
      this.trailT -= dt;
      if (this.trailT <= 0) { this.trailT = 0.025; this.trail.push({ x: this.x, y: this.y, s: this.sprite(), a: 0.5 }); }
      if (Math.random() < 0.7) g.parts.push(new Particle({ x: this.x + rr(-5, 5), y: this.y - rr(0, 4), vx: -this.vx * 0.15 + rr(-20, 20), vy: -this.vy * 0.15 + rr(-10, 10), life: rr(0.25, 0.45), color: Math.random() < 0.5 ? '#ffffff' : '#d6e2f2', size: rr(1, 3) | 0, drag: 0.08 }));
      if (this.stateT <= 0) { this.state = 'normal'; if (onIce) { this.vx *= 0.55; this.vy *= 0.55; } else { this.vx *= 0.2; this.vy *= 0.2; } }
    } else if (this.state === 'hurt') {
      this.vx = approach(this.vx, 0, 500 * dt); this.vy = approach(this.vy, 0, 500 * dt);
      if (this.stateT <= 0) this.state = 'normal';
    } else {
      const speed = 80;
      if (onIce) {
        this.vx += ax.x * 260 * dt; this.vy += ax.y * 260 * dt;
        const f = Math.pow(0.55, dt);
        this.vx *= f; this.vy *= f;
        const s = Math.hypot(this.vx, this.vy);
        if (s > 130) { this.vx *= 130 / s; this.vy *= 130 / s; }
      } else {
        this.vx = approach(this.vx, ax.x * speed, 1100 * dt);
        this.vy = approach(this.vy, ax.y * speed, 1100 * dt);
      }
      if (moving) this.faceFrom(ax.x, ax.y);
      if (!g.inputLocked && Input.pressed('dash') && this.dashCd <= 0) {
        let dx = ax.x, dy = ax.y;
        if (!moving) { dx = this.dir === 'left' ? -1 : this.dir === 'right' ? 1 : 0; dy = this.dir === 'up' ? -1 : this.dir === 'down' ? 1 : 0; }
        const l = Math.hypot(dx, dy) || 1;
        this.dashDir = { x: dx / l, y: dy / l };
        this.faceFrom(dx, dy);
        this.state = 'dash'; this.stateT = 0.19; this.dashCd = 0.42;
        this.hitThisDash.clear();
        Audio_.sfx('dash');
        g.burst(this.x, this.y, 6, ['#ffffff', '#d6e2f2'], 40);
      }
    }

    // wind gusts
    if (g.gust > 0 && this.state !== 'dash') {
      const sh = g.sheltered(this.x, this.y);
      if (!sh) { this.vx += g.level.def.wind.x * 140 * dt * g.gust; this.vy += g.level.def.wind.y * 140 * dt * g.gust; }
    }

    const spd = Math.hypot(this.vx, this.vy);
    this.moveAndCollide(g, this.vx * dt, this.vy * dt);

    // water
    const ftx = Math.floor(this.x / TS), fty = Math.floor((this.y - 3) / TS);
    if (lvl.isWater(ftx, fty) && !g.entityFloorAt(ftx, fty)) {
      this.state = 'splash'; this.stateT = 0.9; this.warmth -= 20; this.ember = 0;
      g.stats.splashes++;
      Audio_.sfx('splash'); g.shake(3, 0.2);
      for (let i = 0; i < 26; i++) g.parts.push(new Particle({ x: this.x, y: this.y, vx: rr(-60, 60), vy: rr(-30, 30), vz: rr(60, 160), g: 400, life: rr(0.5, 1), color: i % 3 ? '#84c6ea' : '#ffffff', size: 2 }));
      g.toast(T('splash'), 1.4);
      return;
    }
    if (!onIce && this.state === 'normal' && this.safeSpot(lvl)) { this.safe.x = this.x; this.safe.y = this.y; }

    this.anim(dt, this.state === 'dash' ? 0 : spd);

    // footprints & steps
    if (spd > 10 && this.state === 'normal') {
      this.stepDist += spd * dt;
      if (this.stepDist > 9) {
        this.stepDist = 0; this.printSide ^= 1;
        const ground = lvl.tile(ftx, fty);
        if (ground === '.') {
          const nx = -this.vy / (spd || 1), ny = this.vx / (spd || 1);
          g.prints.push({ x: this.x + nx * (this.printSide ? 2.5 : -2.5), y: this.y - 1 + ny * (this.printSide ? 2.5 : -2.5), t: 18 });
          if (g.prints.length > 260) g.prints.shift();
          Audio_.sfx('step', 0.08);
        } else if (ground === 'i') Audio_.sfx('stepIce', 0.12);
        else Audio_.sfx('step', 0.12);
      }
    }
    // breath
    this.breathT -= dt;
    if (this.breathT <= 0) {
      this.breathT = this.warmth < 35 ? 0.9 : 1.7;
      const m = this.mouth();
      for (let i = 0; i < 5; i++) g.parts.push(new Particle({ x: m.x + rr(-1, 1), y: m.y + rr(-1, 1), vx: m.dx * rr(8, 18) + rr(-4, 4), vy: m.dy * rr(4, 10) - rr(4, 10), life: rr(0.6, 1.1), color: '#ffffff', size: 2, alpha: 0.55, drag: 0.03, grow: 1 }));
    }
    // shiver when cold
    this.shiverT -= dt;
    if (this.shiverT <= 0) { this.shiverT = 0.05; this.shx = this.warmth < 30 && this.state !== 'dash' ? (this.shx > 0 ? -1 : 1) : 0; }
    // trail fade
    for (const t of this.trail) t.a -= dt * 2.5;
    this.trail = this.trail.filter((t) => t.a > 0);
  }
  safeSpot(lvl) {
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const tx = Math.floor((this.x + i * 10) / TS), ty = Math.floor((this.y - 3 + j * 10) / TS);
      if (lvl.isWater(tx, ty)) return false;
    }
    return true;
  }
  mouth() {
    const h = IMG[this.sprite()] ? IMG[this.sprite()].height : 56;
    switch (this.dir) {
      case 'left': return { x: this.x - 16, y: this.y - h * 0.55, dx: -1, dy: 0 };
      case 'right': return { x: this.x + 16, y: this.y - h * 0.55, dx: 1, dy: 0 };
      case 'up': return { x: this.x + 4, y: this.y - h * 0.62, dx: 0, dy: -1 };
      default: return { x: this.x + 1, y: this.y - h * 0.5, dx: 0, dy: 1 };
    }
  }
  anim(dt, spd) {
    if (spd > 12) { this.phase += spd * dt * 0.16; this.bob = Math.abs(Math.sin(this.phase)) * 2.2; }
    else { this.phase = 0; this.bob = approach(this.bob, 0, dt * 20); }
  }
  moveAndCollide(g, dx, dy) {
    const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4) || 1;
    for (let s = 0; s < steps; s++) {
      this.x += dx / steps;
      let hit = g.collide(this);
      if (hit) {
        this.x -= dx / steps;
        if (this.state === 'dash') { this.dashHit(g, hit, dx > 0 ? 1 : -1, 0); }
        else if (this.state === 'normal' && Math.abs(dy) < 0.01) this.nudge(g, 0, 1, dx);
        if (g.level.isIce(Math.floor(this.x / TS), Math.floor((this.y - 2) / TS))) this.vx *= -0.2; else this.vx = 0;
        dx = 0;
      }
      this.y += dy / steps;
      hit = g.collide(this);
      if (hit) {
        this.y -= dy / steps;
        if (this.state === 'dash') { this.dashHit(g, hit, 0, dy > 0 ? 1 : -1); }
        else if (this.state === 'normal' && Math.abs(dx) < 0.01) this.nudge(g, 1, 0, dy);
        if (g.level.isIce(Math.floor(this.x / TS), Math.floor((this.y - 2) / TS))) this.vy *= -0.2; else this.vy = 0;
        dy = 0;
      }
    }
  }
  // corner sliding so the player doesn't snag on tile corners
  nudge(g, ax, ay, d) {
    for (const o of [1, -1]) {
      for (let k = 1; k <= 5; k++) {
        const ox = this.x, oy = this.y;
        this.x += ax * o * k; this.y += ay * o * k;
        this.x += ay * sign(d) * 1; this.y += ax * sign(d) * 1;
        if (!g.collide(this)) { this.x = ox + ax * o * 1.2 + ay * sign(d); this.y = oy + ay * o * 1.2 + ax * sign(d); if (g.collide(this)) { this.x = ox; this.y = oy; } return; }
        this.x = ox; this.y = oy;
      }
    }
  }
  dashHit(g, hit, dx, dy) {
    if (hit && hit !== true && hit.onDash && !this.hitThisDash.has(hit)) {
      this.hitThisDash.add(hit);
      hit.onDash(g, this, dx || Math.round(this.dashDir.x), dy || Math.round(this.dashDir.y));
    } else if (!this.hitThisDash.has('wall')) {
      this.hitThisDash.add('wall');
      Audio_.sfx('bump'); g.shake(2, 0.1);
      g.burst(this.x + dx * 8, this.y - 8 + dy * 6, 5, ['#ffffff', '#d6e2f2'], 40);
    }
    this.state = 'normal'; this.stateT = 0;
    this.vx = -dx * 60; this.vy = -dy * 60;
  }
  draw(c, g) {
    const key = this.sprite();
    const img = IMG[key];
    if (!img) return;
    // shadow
    c.fillStyle = 'rgba(30,40,80,0.28)';
    c.beginPath(); c.ellipse(Math.round(this.x), Math.round(this.y), 11, 4, 0, 0, Math.PI * 2); c.fill();
    for (const t of this.trail) {
      const im = COLD[t.s];
      c.globalAlpha = t.a * 0.5;
      c.drawImage(im, Math.round(t.x - im.width / 2), Math.round(t.y - im.height + 2));
    }
    c.globalAlpha = 1;
    if (this.state === 'splash') {
      const k = clamp(this.stateT / 0.9, 0, 1);
      const sink = Math.round((1 - k) * img.height * 0.9);
      c.save();
      c.beginPath(); c.rect(this.x - 40, this.y - img.height - 20, 80, img.height + 18); c.clip();
      c.drawImage(img, Math.round(this.x - img.width / 2), Math.round(this.y - img.height + 2 + sink));
      c.restore();
      return;
    }
    if (this.iframes > 0 && this.state !== 'frozen' && Math.floor(this.iframes * 16) % 2 === 0) return;
    let sx = 1, sy = 1;
    if (this.state === 'dash') { sx = 1.08; sy = 0.92; }
    const bob = Math.round(this.bob);
    const w = Math.round(img.width * sx), h = Math.round(img.height * sy);
    const x = Math.round(this.x - w / 2 + this.shx), y = Math.round(this.y - h + 2 - bob);
    c.drawImage(img, x, y, w, h);
    // the colder he gets, the bluer he gets
    const cold = this.state === 'frozen' ? 0.75 : clamp((45 - this.warmth) / 45, 0, 1) * 0.42;
    if (cold > 0.01) { c.globalAlpha = cold; c.drawImage(COLD[key], x, y, w, h); c.globalAlpha = 1; }
    if (this.flash > 0) c.drawImage(WHITE[key], x, y, w, h);
    if (this.state === 'frozen') {
      // ice shell
      c.globalAlpha = 0.55; c.fillStyle = '#c4ecfb';
      c.fillRect(x - 3, y - 3, w + 6, h + 4);
      c.globalAlpha = 1; c.strokeStyle = '#ffffff'; c.lineWidth = 1;
      c.strokeRect(x - 2.5, y - 2.5, w + 5, h + 3);
      c.fillStyle = '#ffffff'; c.fillRect(x, y, 3, 8); c.fillRect(x + 4, y, 6, 2);
    }
    // ember above head
    if (this.ember > 0) {
      const e = SPR.ember, t = g.time;
      const ey = y - 12 + Math.sin(t * 5) * 1.5;
      if (this.ember > 3 || Math.floor(t * 8) % 2) c.drawImage(e, Math.round(this.x - 3), Math.round(ey));
      // timer pips
      const n = Math.ceil(this.ember / EMBER_MAX * 6);
      for (let i = 0; i < 6; i++) { c.fillStyle = i < n ? '#ffb347' : 'rgba(0,0,0,0.35)'; c.fillRect(Math.round(this.x - 6 + i * 2), Math.round(ey + 9), 1, 1); }
    }
  }
}

// ---------------------------------------------------------------- props
class Heater extends Ent {
  constructor(x, y, id) { super(x, y); this.solid = true; this.hw = 7; this.hh = 7; this.heat = 46; this.light = 84; this.id = id; this.t = rr(0, 10); this.boiler = false; }
  update(dt, g) {
    this.t += dt;
    if (Math.random() < dt * 3) g.parts.push(new Particle({ x: this.x + rr(-3, 3), y: this.y - 20, vy: -rr(8, 16), vx: rr(-3, 3), life: rr(0.8, 1.4), color: '#ffffff', alpha: 0.35, size: 2, grow: 1.5 }));
    if (Math.random() < dt * 2) g.parts.push(new Particle({ x: this.x + rr(-4, 4), y: this.y - 10, vy: -rr(10, 22), vx: rr(-6, 6), life: rr(0.4, 0.8), color: Math.random() < 0.5 ? '#ffd166' : '#ff8a3d', size: 1 }));
  }
  draw(c, g) {
    const s = SPR.heater;
    c.fillStyle = 'rgba(30,40,80,0.3)'; c.beginPath(); c.ellipse(this.x, this.y, 9, 3, 0, 0, 7); c.fill();
    c.drawImage(s, Math.round(this.x - 8), Math.round(this.y - s.height + 2));
    // flicker inside the window
    if (Math.sin(this.t * 13) + Math.sin(this.t * 7.3) > 0.6) { c.fillStyle = '#fff8dc'; c.fillRect(Math.round(this.x - 2), Math.round(this.y - s.height + 12), 4, 2); }
    if (g.checkpoint === this) {
      c.fillStyle = '#ffd166';
      const b = Math.round(Math.sin(g.time * 3) * 1);
      c.fillRect(Math.round(this.x - 1), Math.round(this.y - s.height - 4 + b), 3, 3);
    }
  }
}

class Brazier extends Ent {
  constructor(x, y, group) { super(x, y); this.solid = true; this.hw = 7; this.hh = 7; this.group = group; this.lit = false; this.t = rr(0, 9); this.heat = 0; this.light = 0; this.litT = 0; }
  ignite(g, quiet) {
    if (this.lit) return;
    this.lit = true; this.heat = 38; this.light = 72; this.litT = 0;
    if (!quiet) {
      Audio_.sfx('ignite'); g.shake(2, 0.2);
      for (let i = 0; i < 24; i++) g.parts.push(new Particle({ x: this.x + rr(-6, 6), y: this.y - 16, vx: rr(-40, 40), vy: rr(-80, -20), life: rr(0.4, 0.9), color: ['#ffd166', '#ff8a3d', '#d9432f'][i % 3], size: 2, drag: 0.05 }));
      g.onBrazierLit(this);
    }
  }
  douse(g) {
    if (!this.lit) return;
    this.lit = false; this.heat = 0; this.light = 0;
    for (let i = 0; i < 14; i++) g.parts.push(new Particle({ x: this.x + rr(-6, 6), y: this.y - 16, vx: rr(-15, 15), vy: rr(-30, -10), life: rr(0.8, 1.4), color: '#9aa4b8', size: 2, grow: 1, alpha: 0.6 }));
    Audio_.sfx('poof');
  }
  update(dt, g) {
    this.t += dt; this.litT += dt;
    const p = g.player;
    if (!this.lit && p.ember > 0 && dist(p.x, p.y, this.x, this.y) < 24 && p.state !== 'frozen') {
      p.ember = 0;
      this.ignite(g);
      g.stats.lit++;
    }
    if (this.lit && Math.random() < dt * 14) {
      g.parts.push(new Particle({ x: this.x + rr(-5, 5), y: this.y - 15, vx: rr(-6, 6), vy: -rr(20, 45), life: rr(0.3, 0.7), color: ['#ffd166', '#ff8a3d', '#fff3b0'][Math.floor(rr(0, 3))], size: Math.random() < 0.3 ? 2 : 1 }));
    }
  }
  draw(c, g) {
    const s = SPR.drum;
    c.fillStyle = 'rgba(30,40,80,0.3)'; c.beginPath(); c.ellipse(this.x, this.y, 9, 3, 0, 0, 7); c.fill();
    const x = Math.round(this.x - 8), y = Math.round(this.y - s.height + 1);
    c.drawImage(s, x, y);
    if (this.lit) {
      // hand-animated flame: three layered tongues
      const t = this.t;
      const fl = (ox, h, col, ph) => {
        const hh = Math.round(h + Math.sin(t * 11 + ph) * 2 + Math.sin(t * 17 + ph) * 1);
        c.fillStyle = col;
        for (let i = 0; i < hh; i++) {
          const wdt = Math.max(1, Math.round((1 - i / hh) * 4 + Math.sin(t * 9 + i + ph) * 0.6));
          c.fillRect(x + ox - Math.floor(wdt / 2) + Math.round(Math.sin(t * 6 + i * 0.6 + ph) * (i / hh) * 1.5), y - i, wdt, 1);
        }
      };
      fl(5, 9, '#d9432f', 0); fl(11, 8, '#d9432f', 2); fl(8, 12, '#ff8a3d', 1);
      fl(6, 7, '#ffd166', 3); fl(10, 6, '#ffd166', 4); fl(8, 5, '#fff3b0', 5);
      c.fillStyle = '#ffd166'; c.fillRect(x + 3, y + 3, 2, 2); c.fillRect(x + 11, y + 3, 2, 2);
      c.fillRect(x + 3, y + 7, 2, 2); c.fillRect(x + 11, y + 7, 2, 2);
    } else {
      // cold drum: frost lip + group marks
      c.fillStyle = '#c4ecfb'; c.fillRect(x + 2, y, 12, 1);
      c.fillStyle = '#9aa4b8'; c.fillRect(x + 4, y + 1, 8, 1);
      if (g.time % 1.6 < 0.8 && g.player.ember > 0 && dist(g.player.x, g.player.y, this.x, this.y) < 90) {
        c.fillStyle = '#ffd166'; c.fillRect(x + 7, y - 6, 2, 3);
      }
    }
  }
}

class Gate extends Ent {
  constructor(x, y, group) { super(x, y); this.solid = true; this.hw = 8; this.hh = 16; this.group = group; this.open = false; this.anim = 0; }
  get box() { return { x: this.x - 8, y: this.y - 16, w: 16, h: 16 }; }
  update(dt) { if (this.open) this.anim = Math.min(1, this.anim + dt * 2); }
  get sortY() { return this.y - 8; }
  draw(c) {
    const x = Math.round(this.x - 8), y = Math.round(this.y - 16);
    if (this.anim >= 1) { c.drawImage(SPR.gateOpen, x, y); return; }
    const h = Math.round(16 * (1 - this.anim));
    if (this.anim > 0) {
      c.drawImage(SPR.gateClosed, 0, 16 - h, 16, h, x, y, 16, h);
      c.drawImage(SPR.gateOpen, x, y);
    } else c.drawImage(SPR.gateClosed, x, y);
  }
}

class Cracked extends Ent {
  constructor(x, y) { super(x, y); this.solid = true; this.hw = 8; this.hh = 16; }
  get box() { return { x: this.x - 8, y: this.y - 16, w: 16, h: 16 }; }
  get sortY() { return this.y - 8; }
  onDash(g) {
    this.dead = true;
    Audio_.sfx('crack'); g.shake(3, 0.15); g.hitstop(0.05);
    for (let i = 0; i < 22; i++) g.parts.push(new Particle({ x: this.x + rr(-7, 7), y: this.y - rr(0, 4), vx: rr(-70, 70), vy: rr(-40, 40), vz: rr(40, 140), z: rr(2, 14), g: 380, life: rr(0.5, 1.1), color: ['#c4ecfb', '#84c6ea', '#ffffff', '#4f90c8'][i % 4], size: i % 3 ? 2 : 3 }));
  }
  draw(c) { c.drawImage(SPR.crack, Math.round(this.x - 8), Math.round(this.y - 16)); }
}

class IceBlock extends Ent {
  constructor(x, y) { super(x, y); this.solid = true; this.tx = Math.floor(x / TS); this.ty = Math.floor((y - 1) / TS); this.moving = null; this.hw = 8; this.hh = 16; this.sink = 0; }
  get box() { return { x: this.x - 8, y: this.y - 16, w: 16, h: 16 }; }
  get sortY() { return this.y - 8; }
  onDash(g, p, dx, dy) {
    if (this.moving || this.sink) return;
    if (Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0;
    if (!dx && !dy) return;
    if (!this.canEnter(g, this.tx + dx, this.ty + dy)) { Audio_.sfx('bump'); g.shake(1, 0.1); return; }
    this.moving = { dx, dy };
    Audio_.sfx('slide');
    g.shake(2, 0.1);
  }
  canEnter(g, tx, ty) {
    if (g.level.solid(tx, ty)) return false;
    const b = { x: tx * TS + 1, y: ty * TS + 1, w: TS - 2, h: TS - 2 };
    for (const e of g.ents) if (e !== this && e.solid && !e.dead && overlap(b, e.box)) return false;
    if (overlap(b, g.player.box)) return false;
    return true;
  }
  update(dt, g) {
    if (this.sink) {
      this.sink += dt * 2.5;
      if (this.sink >= 1) {
        this.dead = true;
        g.level.set(this.tx, this.ty, 'i');
        g.burst(this.x, this.y - 4, 14, ['#c4ecfb', '#ffffff'], 50);
      }
      return;
    }
    if (!this.moving) return;
    const { dx, dy } = this.moving;
    const tgtX = (this.tx + dx) * TS + 8, tgtY = (this.ty + dy) * TS + 16;
    const sp = 230 * dt;
    this.x = approach(this.x, tgtX, sp); this.y = approach(this.y, tgtY, sp);
    // squash enemies in the way
    for (const e of g.ents) if (e.enemy && !e.dead && overlap(this.box, e.box)) e.kill(g, dx, dy);
    if (Math.random() < 0.5) g.parts.push(new Particle({ x: this.x - dx * 8 + rr(-4, 4), y: this.y - 1, vx: -dx * 20, vy: -dy * 20, life: 0.4, color: '#ffffff', size: 1 }));
    if (this.x === tgtX && this.y === tgtY) {
      this.tx += dx; this.ty += dy;
      if (g.level.isWater(this.tx, this.ty)) {
        this.moving = null; this.sink = 0.01;
        Audio_.sfx('splash'); g.shake(2, 0.15);
        for (let i = 0; i < 16; i++) g.parts.push(new Particle({ x: this.x, y: this.y - 8, vx: rr(-50, 50), vy: rr(-20, 20), vz: rr(50, 120), g: 400, life: rr(0.5, 0.9), color: i % 2 ? '#84c6ea' : '#ffffff', size: 2 }));
        return;
      }
      if (!this.canEnter(g, this.tx + dx, this.ty + dy)) { this.moving = null; Audio_.sfx('bump'); g.shake(1, 0.08); }
    }
  }
  draw(c) {
    const x = Math.round(this.x - 8), y = Math.round(this.y - 16);
    if (this.sink) {
      const h = Math.round(16 * (1 - this.sink));
      c.drawImage(SPR.block, 0, 0, 16, h, x, y + 16 - h, 16, h);
      return;
    }
    c.fillStyle = 'rgba(30,40,80,0.25)'; c.fillRect(x + 1, y + 15, 15, 2);
    c.drawImage(SPR.block, x, y);
  }
}

class Pickup extends Ent {
  constructor(x, y, kind, id, ghost) { super(x, y); this.kind = kind; this.id = id; this.ghost = ghost; this.t = rr(0, 6); this.hw = 6; this.hh = 8; }
  update(dt, g) {
    this.t += dt;
    const p = g.player;
    if (p.state !== 'frozen' && p.state !== 'splash' && dist(p.x, p.y - 4, this.x, this.y - 4) < 13) {
      this.dead = true;
      if (this.kind === 'fish') {
        Audio_.sfx('fish');
        g.collectFish(this);
        g.burst(this.x, this.y - 8, 14, ['#ffd166', '#dc9a4c', '#fff3b0'], 60);
      } else {
        Audio_.sfx('pickup');
        p.warmth = Math.min(100, p.warmth + 40);
        g.toast(T('hotpack'), 1.2);
        g.burst(this.x, this.y - 8, 10, ['#ff8a3d', '#ffd166'], 50);
      }
    }
    if (this.kind === 'fish' && !this.ghost && Math.random() < dt * 2) g.parts.push(new Particle({ x: this.x + rr(-5, 5), y: this.y - 10, vy: -12, life: 0.9, color: '#fff3b0', size: 1 }));
  }
  draw(c) {
    const s = this.kind === 'fish' ? SPR.fish : SPR.hotpack;
    const b = Math.round(Math.sin(this.t * 3) * 2);
    c.fillStyle = 'rgba(30,40,80,0.25)'; c.fillRect(Math.round(this.x - 4), Math.round(this.y - 1), 8, 2);
    if (this.ghost) c.globalAlpha = 0.45;
    c.drawImage(s, Math.round(this.x - s.width / 2), Math.round(this.y - s.height - 5 + b));
    c.globalAlpha = 1;
  }
}

class Vending extends Ent {
  constructor(x, y) { super(x, y); this.solid = true; this.hw = 8; this.hh = 7; this.used = false; this.light = 40; this.lightColor = 'cool'; }
  interact(g) {
    if (this.used) { g.toast(T('soldOut'), 1.2); Audio_.sfx('bump'); return; }
    this.used = true;
    Audio_.sfx('vend');
    g.player.warmth = 100;
    g.toast(T('coffee'), 1.8);
    for (let i = 0; i < 6; i++) g.parts.push(new Particle({ x: this.x + rr(-3, 3), y: this.y + 4, vy: -rr(10, 20), life: rr(0.8, 1.4), color: '#ffffff', alpha: 0.5, size: 2, grow: 1.5 }));
  }
  onDash(g) { this.interact(g); }
  draw(c, g) {
    const s = SPR.vending;
    c.drawImage(s, Math.round(this.x - 8), Math.round(this.y - s.height + 2));
    const x = Math.round(this.x - 8), y = Math.round(this.y - s.height + 2);
    c.fillStyle = this.used ? '#d9432f' : (Math.floor(g.time * 2) % 2 ? '#9ee36b' : '#5c9a3a');
    c.fillRect(x + 11, y + 14, 2, 1);
    // snow cap
    c.fillStyle = PAL.w; c.fillRect(x, y - 2, 16, 2); c.fillStyle = PAL.S; c.fillRect(x + 1, y - 1, 14, 1);
  }
}

class Sign extends Ent {
  constructor(x, y, text) { super(x, y); this.solid = true; this.hw = 6; this.hh = 5; this.text = text; }
  interact(g) { g.say(this.text.map((k) => ({ who: 'sign', text: T(k) }))); }
  draw(c) { c.drawImage(SPR.sign, Math.round(this.x - 7), Math.round(this.y - SPR.sign.height + 2)); }
}

class Lamp extends Ent {
  constructor(x, y) { super(x, y); this.solid = true; this.hw = 3; this.hh = 4; this.light = 64; this.on = true; }
  draw(c, g) { drawLamp(c, Math.round(this.x), Math.round(this.y), this.on, g.time); }
}

class Tree extends Ent {
  constructor(x, y, seed) { super(x, y); this.seed = seed; }
  draw(c) { drawTree(c, Math.round(this.x), Math.round(this.y), this.seed); }
}
class Rock extends Ent {
  constructor(x, y) { super(x, y); }
  get sortY() { return this.y - 2; }
  draw(c) { c.drawImage(SPR.rock, Math.round(this.x - 8), Math.round(this.y - SPR.rock.height + 1)); }
}

class Exit extends Ent {
  constructor(x, y) { super(x, y); this.t = 0; this.light = 50; }
  get sortY() { return this.y - 16; }
  update(dt, g) {
    this.t += dt;
    const p = g.player;
    if (!g.won && p.state === 'normal' && dist(p.x, p.y, this.x, this.y - 8) < 10) g.finish(this);
  }
  draw(c) {
    c.drawImage(SPR.stairs, Math.round(this.x - 8), Math.round(this.y - 15));
    const b = Math.round(Math.sin(this.t * 4) * 2);
    // bobbing arrow
    const ax = Math.round(this.x), ay = Math.round(this.y - 26 + b);
    c.fillStyle = PAL.k; c.fillRect(ax - 4, ay - 1, 9, 5); c.fillRect(ax - 2, ay + 4, 5, 2); c.fillRect(ax - 1, ay + 6, 3, 1);
    c.fillStyle = '#ffd166'; c.fillRect(ax - 3, ay, 7, 3); c.fillRect(ax - 1, ay + 3, 3, 2); c.fillRect(ax, ay + 5, 1, 1);
  }
}

// ---------------------------------------------------------------- enemies
class Enemy extends Ent {
  constructor(x, y) { super(x, y); this.enemy = true; this.vx = 0; this.vy = 0; this.flash = 0; }
  kill(g, dx, dy) {
    if (this.dead) return;
    this.dead = true;
    g.stats.kills++;
    Audio_.sfx('poof'); g.shake(2, 0.12); g.hitstop(0.05);
    for (let i = 0; i < 18; i++) g.parts.push(new Particle({ x: this.x + rr(-6, 6), y: this.y - rr(2, 10), vx: rr(-60, 60) + dx * 60, vy: rr(-40, 40) + dy * 60, vz: rr(30, 120), g: 380, life: rr(0.4, 1), color: i % 3 ? '#ffffff' : '#a9bdd8', size: i % 4 ? 2 : 3 }));
  }
  onDash(g, p, dx, dy) { this.kill(g, dx, dy); }
  moveTo(g, dx, dy) {
    this.x += dx;
    if (g.blockedFor(this)) this.x -= dx, this.vx *= -0.5;
    this.y += dy;
    if (g.blockedFor(this)) this.y -= dy, this.vy *= -0.5;
  }
  touch(g, dmg) {
    const p = g.player;
    if (p.state === 'dash' && overlap(this.box, p.box)) { this.onDash(g, p, sign(p.dashDir.x), sign(p.dashDir.y)); return; }
    if (overlap(this.box, p.box)) p.hurt(g, dmg, this.x, this.y);
  }
}

class Roller extends Enemy {
  constructor(x, y) { super(x, y); this.hw = 6; this.hh = 8; this.rot = 0; this.home = { x, y }; this.wt = rr(0, 2); this.dx = 0; this.dy = 0; }
  update(dt, g) {
    const p = g.player;
    const d = dist(p.x, p.y, this.x, this.y);
    let tx = 0, ty = 0, sp = 0;
    if (d < 120 && p.state !== 'frozen' && !g.heatAt(this.x, this.y, 0.7)) { tx = (p.x - this.x) / d; ty = (p.y - this.y) / d; sp = 46; }
    else {
      this.wt -= dt;
      if (this.wt <= 0) { this.wt = rr(1, 2.5); const a = rr(0, 6.28); this.dx = Math.cos(a); this.dy = Math.sin(a); if (dist(this.x, this.y, this.home.x, this.home.y) > 40) { const hd = dist(this.x, this.y, this.home.x, this.home.y); this.dx = (this.home.x - this.x) / hd; this.dy = (this.home.y - this.y) / hd; } }
      tx = this.dx; ty = this.dy; sp = 16;
    }
    // heat pushes snowballs away
    const h = g.nearestHeat(this.x, this.y);
    if (h && h.d < h.r + 8) { tx = (this.x - h.x) / h.d; ty = (this.y - h.y) / h.d; sp = 40; }
    this.vx = approach(this.vx, tx * sp, 160 * dt); this.vy = approach(this.vy, ty * sp, 160 * dt);
    this.moveTo(g, this.vx * dt, this.vy * dt);
    this.rot += (Math.abs(this.vx) + Math.abs(this.vy)) * dt * 0.2;
    this.touch(g, 14);
  }
  draw(c) {
    const s = SPR.roller;
    c.fillStyle = 'rgba(30,40,80,0.28)'; c.beginPath(); c.ellipse(this.x, this.y, 7, 2.5, 0, 0, 7); c.fill();
    const b = Math.round(Math.abs(Math.sin(this.rot * 2)) * 1.5);
    c.drawImage(s, Math.round(this.x - 7), Math.round(this.y - 14 - b));
  }
}

class Snowman extends Enemy {
  constructor(x, y) { super(x, y); this.solid = true; this.hw = 7; this.hh = 6; this.cd = rr(1, 2); this.wind = 0; }
  update(dt, g) {
    const p = g.player;
    const d = dist(p.x, p.y, this.x, this.y);
    if (this.wind > 0) {
      this.wind -= dt;
      if (this.wind <= 0) {
        const tx = p.x, ty = p.y - 10;
        const sx = this.x + (p.x < this.x ? -9 : 9), sy = this.y - 14;
        const dd = dist(sx, sy, tx, ty) || 1;
        g.shots.push(new Shot(sx, sy, (tx - sx) / dd * 115, (ty - sy) / dd * 115, 'snowball', 12));
        Audio_.sfx('throw');
        this.cd = rr(1.8, 2.6);
      }
    } else if (d < 165 && p.state !== 'frozen') {
      this.cd -= dt;
      if (this.cd <= 0 && g.los(this.x, this.y - 12, p.x, p.y - 10)) this.wind = 0.45;
    }
    if (overlap(this.box, p.box) && p.state !== 'dash') p.hurt(g, 10, this.x, this.y);
  }
  kill(g, dx, dy) {
    super.kill(g, dx, dy);
    // the head pops off and rolls away
    g.parts.push(new Particle({ x: this.x, y: this.y - 18, vx: dx * 70 + rr(-20, 20), vy: dy * 70 + rr(-10, 10), vz: 110, g: 300, life: 1.4, color: '#f4f8ff', size: 6, fade: true }));
  }
  draw(c) {
    const s = SPR.snowman;
    c.fillStyle = 'rgba(30,40,80,0.3)'; c.beginPath(); c.ellipse(this.x, this.y, 9, 3, 0, 0, 7); c.fill();
    const sh = this.wind > 0 ? Math.round(Math.sin(this.wind * 60)) : 0;
    c.drawImage(s, Math.round(this.x - 8 + sh), Math.round(this.y - s.height + 1));
  }
}

class Wisp extends Enemy {
  constructor(x, y) { super(x, y); this.hw = 6; this.hh = 8; this.t = rr(0, 6); this.home = { x, y }; this.light = 0; }
  update(dt, g) {
    this.t += dt;
    const p = g.player;
    const d = dist(p.x, p.y, this.x, this.y);
    let tx = 0, ty = 0;
    if (d < 150 && p.state !== 'frozen') { tx = (p.x - this.x) / d * 30; ty = (p.y - this.y) / d * 30; }
    else { tx = (this.home.x - this.x) * 0.5; ty = (this.home.y - this.y) * 0.5; }
    tx += Math.cos(this.t * 1.7) * 18; ty += Math.sin(this.t * 2.3) * 12;
    const h = g.nearestHeat(this.x, this.y);
    if (h && h.d < h.r + 14) { tx = (this.x - h.x) / h.d * 60; ty = (this.y - h.y) / h.d * 60; }
    this.vx = approach(this.vx, tx, 90 * dt); this.vy = approach(this.vy, ty, 90 * dt);
    this.x += this.vx * dt; this.y += this.vy * dt;
    // chilling aura
    if (d < 40 && p.state !== 'frozen' && p.state !== 'splash') { p.warmth -= 9 * dt; g.chill = Math.max(g.chill, 1 - d / 40); }
    if (Math.random() < dt * 8) g.parts.push(new Particle({ x: this.x + rr(-6, 6), y: this.y - 12 + rr(-4, 4), vx: rr(-8, 8), vy: rr(-4, 8), life: 0.7, color: '#c9d8ff', size: 1, alpha: 0.7 }));
    this.touch(g, 10);
  }
  draw(c) {
    const s = SPR.wisp;
    const hover = Math.sin(this.t * 3) * 3;
    c.fillStyle = 'rgba(30,40,80,0.18)'; c.beginPath(); c.ellipse(this.x, this.y, 6, 2, 0, 0, 7); c.fill();
    c.globalAlpha = 0.85 + Math.sin(this.t * 7) * 0.1;
    c.drawImage(s, Math.round(this.x - 8), Math.round(this.y - 22 + hover));
    c.globalAlpha = 1;
  }
}

class Shot {
  constructor(x, y, vx, vy, kind, dmg) { Object.assign(this, { x, y, vx, vy, kind, dmg, dead: false, t: 0, z: 10 }); }
  update(dt, g) {
    this.t += dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    const tx = Math.floor(this.x / TS), ty = Math.floor((this.y + this.z) / TS);
    if (g.level.solid(tx, ty) || this.t > 4) return this.pop(g);
    for (const e of g.ents) if (e.solid && !e.dead && !e.enemy && overlap({ x: this.x - 2, y: this.y + this.z - 2, w: 4, h: 4 }, e.box)) return this.pop(g);
    const p = g.player;
    if (Math.abs(p.x - this.x) < 8 && this.y + this.z > p.y - 10 && this.y + this.z < p.y + 4 && p.state !== 'frozen') {
      if (p.hurt(g, this.dmg, this.x - this.vx * 0.1, this.y + this.z - this.vy * 0.1, 90)) this.pop(g);
    }
  }
  pop(g) {
    this.dead = true;
    for (let i = 0; i < 8; i++) g.parts.push(new Particle({ x: this.x, y: this.y, vx: rr(-40, 40), vy: rr(-40, 40), life: rr(0.2, 0.5), color: this.kind === 'pellet' ? '#84c6ea' : '#ffffff', size: 2 }));
  }
  draw(c) {
    c.fillStyle = 'rgba(30,40,80,0.25)'; c.fillRect(Math.round(this.x - 2), Math.round(this.y + this.z), 4, 2);
    const x = Math.round(this.x), y = Math.round(this.y);
    if (this.kind === 'pellet') {
      c.fillStyle = PAL.k; c.fillRect(x - 3, y - 2, 6, 5); c.fillRect(x - 2, y - 3, 4, 7);
      c.fillStyle = '#84c6ea'; c.fillRect(x - 2, y - 2, 4, 4); c.fillStyle = '#ffffff'; c.fillRect(x - 1, y - 2, 2, 1);
    } else {
      c.fillStyle = PAL.k; c.fillRect(x - 3, y - 2, 6, 5); c.fillRect(x - 2, y - 3, 4, 7);
      c.fillStyle = '#ffffff'; c.fillRect(x - 2, y - 2, 4, 4); c.fillStyle = PAL.S; c.fillRect(x, y + 1, 2, 1);
    }
  }
}
