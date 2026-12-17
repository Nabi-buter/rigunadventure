'use strict';
// ---------------------------------------------------------------------------
// Boss: Donggyu. His head and two hands (fist + finger) are the three parts
// of the original drawing, moved independently.
// ---------------------------------------------------------------------------
class Part {
  constructor(img, x, y, z) { this.img = img; this.x = x; this.y = y; this.z = z; this.flash = 0; this.sx = 0; }
  get sortY() { return this.y; }
}

class Donggyu {
  constructor(g) {
    this.g = g;
    const sp = g.bossSpawn || { x: 320, y: 130 };
    this.home = { x: sp.x, y: sp.y };
    this.head = new Part('dg_head', sp.x, sp.y, 34);
    this.fist = new Part('dg_fist', sp.x - 86, sp.y + 22, 26);
    this.finger = new Part('dg_finger', sp.x + 86, sp.y + 22, 26);
    this.fist.home = { dx: -86, dy: 22 }; this.finger.home = { dx: 86, dy: 22 };
    for (const p of [this.head, this.fist, this.finger]) { p.draw = (c) => this.drawPart(c, p); }
    this.hp = 6; this.maxHp = 6;
    this.state = 'intro'; this.st = 0; this.cd = 2.2; this.t = 0;
    this.waves = []; this.bubble = null; this.hitCd = 0; this.introDone = false;
    this.red = silhouette(IMG.dg_head, '#ff5a3d');
    this.boilerOn = false; this.boilerT = 0;
    this.braziers = g.ents.filter((e) => e instanceof Brazier);
    this.heater = g.ents.find((e) => e instanceof Heater);
    if (this.heater) g.checkpoint = this.heater, g.respawnAt = { x: this.heater.x, y: this.heater.y + 16 };
    this.locked = true;
    this.barShown = 0;
    this.melts = 0;
    const boiler = g.boilerSpawn || { x: sp.x, y: 64 };
    this.boiler = boiler;
    Audio_.playMusic('boiler');
  }
  get phase() { return this.hp > 4 ? 1 : this.hp > 2 ? 2 : 3; }
  coldMul() { return this.boilerOn ? 0 : 1 + (this.phase - 1) * 0.25; }
  darkness() { return this.boilerOn ? Math.max(0, 0.5 - this.boilerT * 0.3) : this.state === 'melt' ? 0.3 : 0.5; }
  startIntro() {
    const g = this.g;
    g.say([
      ['dg', 'bi1'], ['rigun', 'bi2'], ['dg', 'bi3'], ['dg', 'bi4'], ['rigun', 'bi5'],
    ].map(([who, k]) => ({ who, text: T(k) })), () => {
      this.locked = false; this.state = 'idle'; this.cd = 1.2;
      Audio_.playMusic('boss');
      g.toast(T('bossHint'), 3.5);
      this.say('taunt0');
    });
  }
  say(key, t = 2.2) { this.bubble = { text: T(key), t, max: t }; }
  onPlayerRespawn() {
    for (const b of this.braziers) b.douse(this.g);
    this.g.ents = this.g.ents.filter((e) => !(e instanceof Roller));
    if (this.state !== 'dead' && this.state !== 'intro') { this.state = 'return'; this.st = 0; }
    this.waves = [];
    this.say('tauntRespawn');
  }
  onBrazierLit() {
    const lit = this.braziers.filter((b) => b.lit).length;
    if (lit >= this.braziers.length && this.state !== 'melt' && this.state !== 'dead') this.startMelt();
    else this.g.toast(T('braziersLeft', this.braziers.length - lit), 1.4);
  }
  startMelt() {
    this.state = 'melt'; this.st = 0; this.meltHits = 0; this.melts++;
    this.g.ents = this.g.ents.filter((e) => !(e instanceof Roller));
    this.g.shots = [];
    Audio_.sfx('boil');
    this.say('meltCry', 2.4);
    if (this.melts === 1) this.g.toast(T('meltHint'), 3);
  }
  // ------------------------------------------------------------ update
  update(dt) {
    const g = this.g, p = g.player, H_ = this.head;
    this.t += dt; this.st += dt;
    this.hitCd = Math.max(0, this.hitCd - dt);
    for (const q of [H_, this.fist, this.finger]) q.flash = Math.max(0, q.flash - dt);
    if (this.bubble) { this.bubble.t -= dt; if (this.bubble.t <= 0) this.bubble = null; }
    this.barShown = approach(this.barShown, this.state === 'intro' ? 0 : 1, dt * 2);
    for (const w of this.waves) {
      w.r += w.sp * dt; w.life -= dt;
      const d = dist(p.x, p.y, w.x, w.y);
      if (!w.hit && w.dmg && Math.abs(d - w.r) < 7 && w.r > 18) { if (p.hurt(g, w.dmg, w.x, w.y, 150)) w.hit = true; }
      if (w.push && Math.abs(d - w.r) < 14 && d > 1) { p.vx += (p.x - w.x) / d * 900 * dt; p.vy += (p.y - w.y) / d * 900 * dt; }
    }
    this.waves = this.waves.filter((w) => w.life > 0);

    const bob = Math.sin(this.t * 2) * 3;
    const ph = this.phase;
    switch (this.state) {
      case 'intro':
        if (!this.introStarted) { this.introStarted = true; this.startIntro(); }
        H_.z = 34 + bob; this.restHands(dt, bob);
        break;
      case 'idle': {
        H_.x = lerp(H_.x, this.home.x + Math.sin(this.t * 0.7) * 50, dt * 2);
        H_.y = lerp(H_.y, this.home.y, dt * 3);
        H_.z = lerp(H_.z, 34 + bob, dt * 4);
        this.restHands(dt, bob);
        this.cd -= dt;
        if (this.cd <= 0 && !g.dialog) this.pickAttack();
        break;
      }
      case 'return': {
        H_.x = lerp(H_.x, this.home.x, dt * 4); H_.y = lerp(H_.y, this.home.y, dt * 4); H_.z = lerp(H_.z, 34, dt * 4);
        this.restHands(dt, bob, 6);
        if (this.st > 0.8) { this.state = 'idle'; this.cd = 1.0; }
        break;
      }
      case 'slam': this.updSlam(dt); this.restHand(this.finger, dt, bob); H_.z = lerp(H_.z, 34 + bob, dt * 4); break;
      case 'flick': this.updFlick(dt); this.restHand(this.fist, dt, bob); H_.z = lerp(H_.z, 34 + bob, dt * 4); break;
      case 'breath': this.updBreath(dt); this.restHands(dt, bob); break;
      case 'summon': {
        H_.sx = Math.round(Math.sin(this.st * 50) * 2);
        this.restHands(dt, bob);
        if (this.st > 0.5 && !this.summoned) {
          this.summoned = true; H_.sx = 0;
          for (let i = 0; i < (ph >= 3 ? 3 : 2); i++) {
            const r = new Roller(rr(100, 540), rr(110, 180));
            g.ents.push(r);
            g.burst(r.x, r.y - 6, 12, ['#ffffff', '#c4ecfb'], 60);
          }
          Audio_.sfx('poof');
        }
        if (this.st > 1.1) this.toIdle();
        break;
      }
      case 'melt': {
        // sinks to the floor, sweating
        H_.z = lerp(H_.z, 0, dt * 5);
        H_.y = lerp(H_.y, this.home.y + 26, dt * 4);
        H_.sx = Math.round(Math.sin(this.t * 40) * (this.hitCd > 0 ? 2 : 0.6));
        for (const hnd of [this.fist, this.finger]) { hnd.z = lerp(hnd.z, 0, dt * 6); hnd.y = lerp(hnd.y, this.home.y + 40, dt * 4); }
        if (Math.random() < dt * 10) g.parts.push(new Particle({ x: H_.x + rr(-30, 30), y: H_.y - H_.z - rr(30, 70), vx: rr(-20, 20), vy: rr(10, 30), g: 0, life: 0.7, color: '#84c6ea', size: 2 }));
        if (Math.random() < dt * 6) g.parts.push(new Particle({ x: H_.x + rr(-34, 34), y: H_.y - rr(10, 60), vy: -rr(10, 25), life: 1, color: '#ffffff', alpha: 0.4, size: 2, grow: 1.5 }));
        // dash hits
        const hb = { x: H_.x - 32, y: H_.y - 22, w: 64, h: 26 };
        if (p.state === 'dash' && this.hitCd <= 0 && overlap(p.box, hb)) this.takeHit(p);
        const window = 7.5 - ph * 0.5;
        if (this.st > window || this.meltHits >= 2) this.endMelt();
        break;
      }
      case 'rage': {
        H_.z = lerp(H_.z, 40, dt * 4); H_.y = lerp(H_.y, this.home.y, dt * 4); H_.x = lerp(H_.x, this.home.x, dt * 4);
        H_.sx = this.st < 1.1 ? Math.round(Math.sin(this.st * 60) * 3) : 0;
        this.restHands(dt, bob, 5);
        if (this.st > 1.1 && !this.raged) {
          this.raged = true;
          Audio_.sfx('roar'); g.shake(6, 0.6);
          for (const b of this.braziers) b.douse(g);
          this.waves.push({ x: H_.x, y: H_.y + 10, r: 0, sp: 260, life: 1.4, push: true, color: '#c4ecfb' });
          for (let i = 0; i < 40; i++) { const a = rr(0, 6.28); g.parts.push(new Particle({ x: H_.x, y: H_.y, vx: Math.cos(a) * rr(80, 220), vy: Math.sin(a) * rr(60, 160), life: rr(0.6, 1.2), color: i % 2 ? '#ffffff' : '#c4ecfb', size: 2, drag: 0.03 })); }
        }
        if (this.st > 2.2) { this.toIdle(); this.cd = 1.6; }
        break;
      }
      case 'dead': this.updDead(dt); break;
    }
    // resting fist is an obstacle you can bump
    if (this.boilerOn) { this.boilerT += dt; }
  }
  toIdle() { this.state = 'idle'; this.st = 0; this.cd = [0, 1.5, 1.15, 0.85][this.phase]; this.head.sx = 0; }
  restHand(h, dt, bob, k = 4) {
    const H_ = this.head;
    const sway = Math.sin(this.t * 2.4 + (h === this.fist ? 0 : 2)) * 3;
    h.x = lerp(h.x, H_.x + h.home.dx, dt * k); h.y = lerp(h.y, H_.y + h.home.dy, dt * k); h.z = lerp(h.z, 26 + bob + sway, dt * k);
  }
  restHands(dt, bob, k) { this.restHand(this.fist, dt, bob, k); this.restHand(this.finger, dt, bob, k); }
  pickAttack() {
    const g = this.g, ph = this.phase;
    const lit = this.braziers.filter((b) => b.lit);
    const pool = ['slam', 'flick'];
    if (ph >= 2 && lit.length) pool.push('breath', 'breath');
    if (ph >= 2 && g.ents.filter((e) => e instanceof Roller).length < 2) pool.push('summon');
    let a = pool[Math.floor(rnd() * pool.length)];
    if (a === this.last && rnd() < 0.6) a = pool[Math.floor(rnd() * pool.length)];
    this.last = a;
    this.state = a; this.st = 0; this.summoned = false;
    if (a === 'slam') { this.slams = ph >= 3 ? 2 : 1; this.fist.mode = 'rise'; }
    if (a === 'flick') { this.volleys = ph >= 2 ? 2 : 1; this.finger.mode = 'move'; }
    if (a === 'breath') { this.target = lit[Math.floor(rnd() * lit.length)] || null; this.blown = false; Audio_.sfx('inhale'); this.say('tauntBreath', 1.6); }
    if (a === 'slam' && rnd() < 0.4) this.say('tauntSlam', 1.6);
    if (a === 'flick' && rnd() < 0.5) this.say('tauntFlick', 1.6);
  }
  updSlam(dt) {
    const g = this.g, p = g.player, f = this.fist, ph = this.phase;
    if (f.mode === 'rise') {
      f.z = lerp(f.z, 90, dt * 6);
      f.x = lerp(f.x, p.x, dt * 3); f.y = lerp(f.y, p.y, dt * 3);
      if (this.st > 0.35) { f.mode = 'track'; this.st = 0; }
    } else if (f.mode === 'track') {
      const k = ph >= 3 ? 6 : 4.5;
      f.x = lerp(f.x, p.x, dt * k); f.y = lerp(f.y, p.y, dt * k);
      f.z = 90 + Math.sin(this.t * 10) * 2;
      if (this.st > (ph >= 3 ? 0.75 : 1.0)) { f.mode = 'lock'; this.st = 0; }
    } else if (f.mode === 'lock') {
      f.sx = Math.round(Math.sin(this.st * 70));
      if (this.st > 0.25) { f.mode = 'drop'; this.st = 0; f.sx = 0; }
    } else if (f.mode === 'drop') {
      f.z = Math.max(0, f.z - dt * 900);
      if (f.z <= 0) {
        f.mode = 'stuck'; this.st = 0;
        Audio_.sfx('slam'); g.shake(6, 0.3); g.hitstop(0.04);
        if (dist(p.x, p.y, f.x, f.y) < 22) p.hurt(g, 22, f.x, f.y - 1, 200);
        this.waves.push({ x: f.x, y: f.y, r: 4, sp: 170, life: 0.55, dmg: 12, color: '#ffffff' });
        for (let i = 0; i < 26; i++) { const a = rr(0, 6.28); g.parts.push(new Particle({ x: f.x + Math.cos(a) * 14, y: f.y + Math.sin(a) * 6, vx: Math.cos(a) * rr(40, 120), vy: Math.sin(a) * rr(20, 60), vz: rr(30, 90), g: 300, life: rr(0.4, 0.9), color: i % 2 ? '#ffffff' : '#a9bdd8', size: 2 })); }
      }
    } else if (f.mode === 'stuck') {
      if (overlap(p.box, { x: f.x - 18, y: f.y - 10, w: 36, h: 12 }) && p.state !== 'dash') p.hurt(g, 8, f.x, f.y - 6, 120);
      if (this.st > (ph >= 3 ? 0.45 : 0.7)) {
        this.slams--;
        if (this.slams > 0) { f.mode = 'rise'; this.st = 0; } else { f.mode = 'back'; this.st = 0; }
      }
    } else if (f.mode === 'back') {
      this.restHand(f, dt, 0, 5);
      if (this.st > 0.6) { f.mode = null; this.toIdle(); }
    }
  }
  updFlick(dt) {
    const g = this.g, p = g.player, h = this.finger, ph = this.phase;
    if (h.mode === 'move') {
      // hover beside the player, out of dash range-ish
      const ang = Math.atan2(this.head.y - p.y, this.head.x - p.x) + (this.volleys % 2 ? 0.6 : -0.6);
      const tx = p.x + Math.cos(ang) * 110, ty = clamp(p.y + Math.sin(ang) * 80, 90, 320);
      h.x = lerp(h.x, tx, dt * 4); h.y = lerp(h.y, ty, dt * 4); h.z = lerp(h.z, 22, dt * 4);
      if (this.st > 0.7) { h.mode = 'aim'; this.st = 0; }
    } else if (h.mode === 'aim') {
      h.sx = Math.round(Math.sin(this.st * 60));
      if (Math.random() < dt * 30) g.parts.push(new Particle({ x: h.x + rr(-6, 6), y: h.y - h.z - rr(20, 40), vx: rr(-10, 10), vy: rr(-10, 10), life: 0.3, color: '#c4ecfb', size: 1 }));
      if (this.st > 0.55) {
        h.sx = 0;
        const n = [0, 3, 5, 7][ph], sp = [0, 115, 135, 150][ph], spread = 0.22;
        const sx = h.x, sy = h.y - h.z - 18;
        const base = Math.atan2(p.y - 8 - sy, p.x - sx);
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * spread;
          g.shots.push(new Shot(sx, sy, Math.cos(a) * sp, Math.sin(a) * sp, 'pellet', 12));
        }
        Audio_.sfx('flick'); g.shake(2, 0.1);
        h.mode = 'recoil'; this.st = 0;
      }
    } else if (h.mode === 'recoil') {
      h.z = lerp(h.z, 34, dt * 8);
      if (this.st > 0.4) {
        this.volleys--;
        if (this.volleys > 0) { h.mode = 'move'; this.st = 0; } else { h.mode = 'back'; this.st = 0; }
      }
    } else if (h.mode === 'back') {
      this.restHand(h, dt, 0, 5);
      if (this.st > 0.5) { h.mode = null; this.toIdle(); }
    }
  }
  updBreath(dt) {
    const g = this.g, H_ = this.head, p = g.player;
    const tgt = this.target && this.target.lit ? this.target : null;
    const tx = tgt ? tgt.x : p.x, ty = tgt ? tgt.y : p.y;
    const mx = H_.x, my = H_.y - H_.z - 18;
    if (this.st < 0.9) {
      H_.sx = Math.round(Math.sin(this.st * 40));
      if (Math.random() < dt * 40) { const a = rr(0, 6.28), r = rr(40, 70); g.parts.push(new Particle({ x: mx + Math.cos(a) * r, y: my + Math.sin(a) * r, vx: -Math.cos(a) * r * 2, vy: -Math.sin(a) * r * 2, life: 0.45, color: '#c4ecfb', size: 1 })); }
    } else if (this.st < 2.0) {
      H_.sx = 0;
      if (!this.blowStart) { this.blowStart = true; Audio_.sfx('blow'); }
      const d = dist(mx, my, tx, ty) || 1;
      const ux = (tx - mx) / d, uy = (ty - my) / d;
      for (let i = 0; i < 4; i++) g.parts.push(new Particle({ x: mx, y: my, vx: ux * rr(160, 240) + rr(-30, 30), vy: uy * rr(160, 240) + rr(-30, 30), life: d / 200, color: i % 2 ? '#ffffff' : '#c4ecfb', size: 2, alpha: 0.8 }));
      // pushes the player if caught in the stream
      const pd = dist(mx, my, p.x, p.y - 10) || 1;
      const dot = ((p.x - mx) * ux + (p.y - 10 - my) * uy) / pd;
      if (dot > 0.95 && pd < d + 20) { p.vx += ux * 500 * dt; p.vy += uy * 500 * dt; p.warmth -= 10 * dt; g.chill = 1; }
      if (tgt && this.st > 1.5 && !this.blown) { this.blown = true; tgt.douse(g); this.say('tauntDouse', 1.5); }
    } else { this.blowStart = false; this.toIdle(); }
  }
  takeHit(p) {
    const g = this.g, H_ = this.head;
    this.hp--; this.meltHits++; this.hitCd = 0.7;
    H_.flash = 0.15;
    Audio_.sfx('bossHit'); g.shake(7, 0.35); g.hitstop(0.12);
    p.state = 'normal'; p.vx = -p.dashDir.x * 160; p.vy = -p.dashDir.y * 160 + 60; p.iframes = 0.6;
    for (let i = 0; i < 30; i++) g.parts.push(new Particle({ x: H_.x + rr(-20, 20), y: H_.y - rr(10, 50), vx: rr(-120, 120), vy: rr(-120, 60), life: rr(0.4, 0.9), color: ['#ffd166', '#ffffff', '#ff8a3d'][i % 3], size: 2, drag: 0.04 }));
    this.say(this.hp > 0 ? 'ouch' + (this.hp % 3) : 'ouchFinal', 1.4);
    if (this.hp <= 0) { this.state = 'dead'; this.st = 0; this.locked = true; Audio_.stopMusic(); g.stats.bossTime = g.clock; }
  }
  endMelt() {
    if (this.hp <= 0) return;
    const before = this.phaseAt;
    this.state = 'rage'; this.st = 0; this.raged = false;
    this.say(this.phase === 2 && before !== 2 ? 'phase2' : this.phase === 3 && before !== 3 ? 'phase3' : 'tauntRage', 2.0);
    this.phaseAt = this.phase;
  }
  updDead(dt) {
    const g = this.g, H_ = this.head;
    if (this.st < 2.4) {
      H_.sx = Math.round(Math.sin(this.st * 50) * 3);
      if (Math.random() < dt * 20) g.burst(H_.x + rr(-30, 30), H_.y - rr(10, 60), 6, ['#ffffff', '#ffd166', '#ff8a3d'], 60);
      if (Math.random() < dt * 6) { Audio_.sfx('poof', 0.1); g.shake(3, 0.1); }
      H_.z = lerp(H_.z, 0, dt * 3);
    } else if (!this.talked) {
      this.talked = true; H_.sx = 0;
      g.say([['dg', 'bd1'], ['dg', 'bd2'], ['rigun', 'bd3'], ['dg', 'bd4']].map(([who, k]) => ({ who, text: T(k) })), () => {
        this.boilerOn = true; this.boilerT = 0;
        Audio_.sfx('boil'); Audio_.sfx('checkpoint'); g.shake(4, 1.2);
        Audio_.playMusic('ending');
        this.endT = 0;
      });
    }
    if (this.boilerOn) {
      this.endT += dt;
      if (Math.random() < dt * 30) g.parts.push(new Particle({ x: rr(0, W), y: rr(60, H), vy: -rr(10, 30), life: rr(1, 2), color: Math.random() < 0.5 ? '#ffd166' : '#ff8a3d', size: 1 }));
      if (this.endT > 4 && !g.fadeOut) {
        g.won = true;
        g.fadeOut = 0.001;
        g.next = () => {
          const d = Save.d;
          d.cleared[g.def.id] = true; d.beaten = true;
          if (!d.best[g.def.id] || g.clock < d.best[g.def.id]) d.best[g.def.id] = g.clock;
          Save.write();
          Game.set(new Ending(g));
        };
      }
    }
  }
  collide() { return false; }
  get heatSource() { return this.boilerOn ? { x: this.boiler.x, y: this.boiler.y, heat: 999 } : null; }
  sortables() { return [this.head, this.fist, this.finger]; }
  lights() {
    const out = [];
    if (this.boilerOn) out.push({ x: this.boiler.x, y: this.boiler.y, r: 200 + this.boilerT * 160, k: 1 });
    if (this.state === 'melt') out.push({ x: this.head.x, y: this.head.y - 30, r: 90, k: 0.8 });
    return out;
  }
  // ------------------------------------------------------------ drawing
  drawFloor(c) {
    // boiler on the back wall
    drawBoiler(c, Math.round(this.boiler.x), Math.round(this.boiler.y), this.boilerOn, this.t);
    for (const w of this.waves) {
      c.globalAlpha = clamp(w.life * 2, 0, 1) * 0.9;
      c.strokeStyle = w.color; c.lineWidth = 2;
      c.beginPath(); c.ellipse(Math.round(w.x), Math.round(w.y), w.r, w.r * 0.5, 0, 0, 7); c.stroke();
      c.globalAlpha = 1;
    }
    // shadows of the floating parts (they grow as a part comes down)
    for (const p of [this.head, this.fist, this.finger]) {
      const big = p === this.head ? 30 : 16;
      const k = clamp(1 - p.z / 140, 0.35, 1);
      c.fillStyle = p === this.fist && (this.fist.mode === 'track' || this.fist.mode === 'lock') ? 'rgba(120,20,40,0.45)' : 'rgba(20,24,50,0.35)';
      c.beginPath(); c.ellipse(Math.round(p.x), Math.round(p.y), big * k, big * k * 0.35, 0, 0, 7); c.fill();
    }
  }
  drawPart(c, p) {
    const img = IMG[p.img];
    if (!img) return;
    const x = Math.round(p.x - img.width / 2 + p.sx), y = Math.round(p.y - p.z - img.height + 4);
    c.drawImage(img, x, y);
    if (p === this.head && this.state === 'melt') {
      c.globalAlpha = 0.18 + Math.sin(this.t * 10) * 0.08; c.drawImage(this.red, x, y); c.globalAlpha = 1;
    }
    if (p.flash > 0) c.drawImage(WHITE[p.img], x, y);
    if (p === this.head && this.state === 'melt') {
      // sweat drops
      for (let i = 0; i < 3; i++) {
        const ph = (this.t * 1.5 + i * 0.33) % 1;
        c.fillStyle = '#84c6ea';
        c.fillRect(x + 12 + i * 26, y + 20 + Math.round(ph * 24), 2, 3);
        c.fillStyle = '#ffffff'; c.fillRect(x + 12 + i * 26, y + 20 + Math.round(ph * 24), 1, 1);
      }
    }
    if (p === this.head && this.state === 'dead' && this.st > 1) {
      // dizzy stars
      for (let i = 0; i < 3; i++) {
        const a = this.t * 4 + i * 2.1;
        const sx = Math.round(p.x + Math.cos(a) * 34), sy = Math.round(y + 6 + Math.sin(a) * 8);
        c.fillStyle = '#ffd166'; c.fillRect(sx - 1, sy, 3, 1); c.fillRect(sx, sy - 1, 1, 3);
      }
    }
  }
  drawOver(c) {
    if (this.bubble && this.state !== 'intro') {
      const b = this.bubble, H_ = this.head;
      const a = Math.min(1, b.t * 4, (b.max - b.t) * 8);
      c.globalAlpha = a;
      const w = measure(c, b.text) + 16;
      const x = Math.round(clamp(H_.x + 50, 10, W - w - 10)), y = Math.round(H_.y - H_.z - 100);
      c.fillStyle = '#0e1024'; c.fillRect(x - 1, y - 1, w + 2, 22);
      c.fillStyle = '#f4f8ff'; c.fillRect(x, y, w, 20);
      c.fillRect(x + 6, y + 20, 4, 3); c.fillRect(x + 4, y + 23, 3, 2);
      text(c, b.text, x + 8, y + 4, { color: '#1b1d2e', shadow: false });
      c.globalAlpha = 1;
    }
  }
  drawGlow(c, cx, cy) {
    if (this.boilerOn) {
      const r = 120 + this.boilerT * 120;
      const g = c.createRadialGradient(this.boiler.x - cx, this.boiler.y - cy, 0, this.boiler.x - cx, this.boiler.y - cy, r);
      g.addColorStop(0, 'rgba(255,160,80,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
  }
  drawUI(c) {
    if (this.barShown <= 0 || this.state === 'dead') return;
    c.globalAlpha = this.barShown;
    const w = 260, x = W / 2 - w / 2, y = H - 30;
    panel(c, x - 8, y - 18, w + 16, 36, { snow: false, fill: '#2a1426' });
    text(c, T('nameDg') + ' — ' + T('bossTitle'), W / 2, y - 14, { align: 'center', small: true, size: 10, color: '#ffb0b0' });
    c.fillStyle = PAL.k; c.fillRect(x - 1, y - 1, w + 2, 10);
    c.fillStyle = '#3a2030'; c.fillRect(x, y, w, 8);
    const k = this.hp / this.maxHp;
    c.fillStyle = '#d9432f'; c.fillRect(x, y, Math.round(w * k), 8);
    c.fillStyle = '#ff8a7a'; c.fillRect(x, y, Math.round(w * k), 2);
    for (let i = 1; i < this.maxHp; i++) { c.fillStyle = PAL.k; c.fillRect(x + Math.round(w * i / this.maxHp), y, 1, 8); }
    c.globalAlpha = 1;
  }
}

function drawBoiler(c, x, y, on, t) {
  // big boiler, drawn to the pixel; (x, y) is the bottom centre
  const r = (X, Y, w, h, col) => { c.fillStyle = col; c.fillRect(x + X, y + Y, w, h); };
  // pipes into the ceiling
  r(-34, -96, 8, 40, PAL.k); r(-33, -96, 6, 40, '#7a6a5a'); r(-32, -96, 2, 40, '#9a8a72');
  r(26, -96, 8, 46, PAL.k); r(27, -96, 6, 46, '#7a6a5a'); r(28, -96, 2, 46, '#9a8a72');
  // tank
  r(-30, -64, 60, 62, PAL.k);
  r(-29, -63, 58, 60, '#5e6478');
  r(-29, -63, 58, 4, '#8a91a6'); r(-29, -59, 3, 56, '#757c92'); r(25, -59, 4, 56, '#454a5c');
  for (let i = 0; i < 4; i++) { r(-29, -50 + i * 12, 58, 1, '#454a5c'); for (let j = -26; j < 26; j += 8) r(j, -48 + i * 12, 1, 1, '#a0a8bc'); }
  // gauge
  r(-22, -56, 14, 14, PAL.k); r(-21, -55, 12, 12, '#e8e0cc'); r(-21, -55, 12, 2, '#fff8e8');
  const ang = on ? -0.4 + Math.sin(t * 3) * 0.1 : 2.6;
  for (let i = 0; i < 5; i++) r(-15 + Math.round(Math.cos(ang) * i), -49 + Math.round(-Math.sin(ang) * i), 1, 1, '#d9432f');
  // burner window
  r(-10, -30, 26, 18, PAL.k);
  r(-9, -29, 24, 16, on ? '#ff8a3d' : '#1e2236');
  if (on) {
    for (let i = 0; i < 6; i++) { const h = 6 + Math.round(Math.sin(t * 12 + i) * 3); r(-8 + i * 4, -13 - h, 3, h, i % 2 ? '#ffd166' : '#fff3b0'); }
  } else { r(-7, -27, 6, 2, '#2e3450'); r(4, -20, 8, 1, '#2e3450'); }
  r(-9, -29, 24, 1, 'rgba(255,255,255,0.3)');
  // label plate
  r(18, -40, 8, 6, PAL.k); r(19, -39, 6, 4, on ? '#9ee36b' : '#d9432f');
  // feet
  r(-28, -2, 10, 4, PAL.k); r(18, -2, 10, 4, PAL.k);
  // frost while off
  if (!on) { r(-29, -63, 58, 2, '#c4ecfb'); r(-29, -61, 20, 1, '#ffffff'); r(10, -61, 12, 1, '#c4ecfb'); }
}
