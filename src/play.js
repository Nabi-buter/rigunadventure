'use strict';
// ---------------------------------------------------------------------------
// Play scene: runs one stage.
// ---------------------------------------------------------------------------
class Play {
  constructor(stageIndex) {
    this.si = stageIndex;
    this.def = LEVELS[stageIndex];
    this.level = new Level(this.def);
    this.level.bake();
    this.ents = []; this.parts = []; this.shots = []; this.prints = []; this.toasts = [];
    this.time = 0; this.clock = 0; this.hs = 0;
    this.shakeT = 0; this.shakeA = 0;
    this.stats = { hits: 0, freezes: 0, splashes: 0, kills: 0, lit: 0 };
    this.fishGot = new Set(Save.d.fish[this.def.id] || []);
    this.fishTotal = 0; this.fishNew = 0;
    this.won = false; this.dialog = null; this.paused = false; this.pauseMenu = null;
    this.gust = 0; this.gustT = this.def.wind ? this.def.wind.every * 0.6 : 0; this.gustWarn = 0;
    this.chill = 0; this.focus = null; this.banner = 3.2; this.fadeIn = 1; this.fadeOut = 0; this.next = null;
    this.snow = [];
    for (let i = 0; i < (this.def.snow || 90); i++) this.snow.push({ x: rr(0, W), y: rr(0, H), z: rr(0.3, 1), ph: rr(0, 6) });
    let signI = 0, heatI = 0;
    for (const s of this.level.spawns) {
      const cx = s.x * TS + 8, by = s.y * TS + 16, my = s.y * TS + 12;
      switch (s.ch) {
        case 'p': this.player = new Player(cx, my); break;
        case 'H': this.ents.push(new Heater(cx, by - 2, heatI++)); break;
        case '1': case '2': case '3': case '4': this.ents.push(new Brazier(cx, by - 2, +s.ch)); break;
        case '!': case '@': case '$': case '%': this.ents.push(new Gate(cx, by, '!@$%'.indexOf(s.ch) + 1)); break;
        case 'x': this.ents.push(new Cracked(cx, by)); break;
        case 'B': { const b = new IceBlock(cx, by); b.origin = { x: cx, y: by }; this.ents.push(b); break; }
        case 'F': {
          const id = s.x + ',' + s.y; this.fishTotal++;
          this.ents.push(new Pickup(cx, my + 2, 'fish', id, this.fishGot.has(id))); break;
        }
        case 'h': this.ents.push(new Pickup(cx, my + 2, 'hot')); break;
        case 'v': this.ents.push(new Vending(cx, by - 2)); break;
        case 'P': this.ents.push(new Sign(cx, by - 3, (this.def.signs || [])[signI++] || ['...'])); break;
        case 'L': this.ents.push(new Lamp(cx, by - 4)); break;
        case 'E': this.ents.push(new Exit(cx, by)); break;
        case 'S': this.ents.push(new Snowman(cx, by - 3)); break;
        case 'o': this.ents.push(new Roller(cx, my)); break;
        case 'w': this.ents.push(new Wisp(cx, my)); break;
        case 'D': this.bossSpawn = { x: cx, y: by }; break;
        case 'X': this.boilerSpawn = { x: cx, y: by }; break;
      }
    }
    for (let y = 0; y < this.level.h; y++) for (let x = 0; x < this.level.w; x++) {
      const ch = this.level.tile(x, y);
      if (ch === 'T') this.ents.push(new Tree(x * TS + 8, y * TS + 15, x * 31 + y));
      if (ch === 'r') this.ents.push(new Rock(x * TS + 8, y * TS + 15));
    }
    this.checkpoint = null;
    this.respawnAt = { x: this.player.x, y: this.player.y };
    this.cam = { x: this.player.x - W / 2, y: this.player.y - H / 2 };
    this.clampCam(this.cam);
    this.light = makeCanvas(W / 2, H / 2);
    if (this.def.boss) this.boss = new Donggyu(this);
    Audio_.playMusic(this.def.music);
    if (this.def.intro && !this.boss) this.say(this.def.intro.map(([who, k]) => ({ who, text: T(k) })));
  }

  // ------------------------------------------------------------ services used by entities
  get inputLocked() { return !!this.dialog || this.dlgCd > 0 || this.won || !!this.focus || (this.boss && this.boss.locked); }
  shake(a, t) { if (!Save.d.settings.shake) return; this.shakeA = Math.max(this.shakeA, a); this.shakeT = Math.max(this.shakeT, t); }
  hitstop(t) { this.hs = Math.max(this.hs, t); }
  burst(x, y, n, colors, sp) {
    for (let i = 0; i < n; i++) this.parts.push(new Particle({ x, y, vx: rr(-sp, sp), vy: rr(-sp, sp), life: rr(0.3, 0.8), color: colors[i % colors.length], size: Math.random() < 0.3 ? 2 : 1, drag: 0.06 }));
  }
  toast(msg, t = 1.5) { this.toasts = this.toasts.filter((x) => x.msg !== msg); this.toasts.push({ msg, t, max: t }); }
  say(lines, done) {
    this.dialog = new Dialogue(lines, () => { this.dialog = null; this.dlgCd = 0.2; if (done) done(); });
  }
  collide(e) {
    const b = e.box;
    const x0 = Math.floor(b.x / TS), x1 = Math.floor((b.x + b.w - 0.01) / TS);
    const y0 = Math.floor(b.y / TS), y1 = Math.floor((b.y + b.h - 0.01) / TS);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.level.solid(tx, ty)) return true;
    for (const o of this.ents) {
      if (o === e || !o.solid || o.dead) continue;
      if (o instanceof Gate && o.open) continue;
      if (overlap(b, o.box)) return o;
    }
    if (this.boss) { const h = this.boss.collide(b); if (h) return h; }
    return false;
  }
  blockedFor(e) {
    const b = e.box;
    const x0 = Math.floor(b.x / TS), x1 = Math.floor((b.x + b.w - 0.01) / TS);
    const y0 = Math.floor(b.y / TS), y1 = Math.floor((b.y + b.h - 0.01) / TS);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.level.solid(tx, ty) || this.level.isWater(tx, ty)) return true;
    for (const o of this.ents) if (o !== e && o.solid && !o.dead && !(o instanceof Gate && o.open) && overlap(b, o.box)) return true;
    return false;
  }
  entityFloorAt() { return false; }
  heatSources() {
    const out = [];
    for (const e of this.ents) if (e.heat && !e.dead) out.push(e);
    if (this.boss && this.boss.heatSource) out.push(this.boss.heatSource);
    return out;
  }
  nearestHeat(x, y) {
    let best = null;
    for (const e of this.heatSources()) {
      const d = dist(x, y, e.x, e.y);
      if (!best || d - e.heat < best.d - best.r) best = { x: e.x, y: e.y, d: d || 0.01, r: e.heat, e };
    }
    return best;
  }
  heatAt(x, y, k = 1) { const h = this.nearestHeat(x, y); return h && h.d < h.r * k; }
  los(x0, y0, x1, y1) {
    const n = Math.ceil(dist(x0, y0, x1, y1) / 6);
    for (let i = 1; i < n; i++) {
      const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n);
      if (this.level.solid(Math.floor(x / TS), Math.floor((y + 10) / TS))) return false;
    }
    return true;
  }
  sheltered(x, y) {
    const w = this.def.wind;
    for (let k = 1; k <= 3; k++) {
      const tx = Math.floor((x - w.x * k * TS) / TS), ty = Math.floor((y - 4 - w.y * k * TS) / TS);
      if (this.level.solid(tx, ty)) return true;
      for (const e of this.ents) if (e.solid && !e.dead && !(e instanceof Gate && e.open) && e.box && Math.floor((e.box.x + 1) / TS) === tx && Math.floor((e.box.y + e.box.h - 1) / TS) === ty) return true;
    }
    return false;
  }
  onBrazierLit(b) {
    const group = this.ents.filter((e) => e instanceof Brazier && e.group === b.group);
    if (this.boss) { this.boss.onBrazierLit(b); return; }
    const gates = this.ents.filter((e) => e instanceof Gate && e.group === b.group && !e.open);
    if (group.every((e) => e.lit) && gates.length) {
      const gx = gates.reduce((s, e) => s + e.x, 0) / gates.length, gy = gates.reduce((s, e) => s + e.y, 0) / gates.length;
      this.focus = { x: gx, y: gy - 8, t: 0, dur: 1.9, gates };
    } else if (!group.every((e) => e.lit)) {
      const left = group.filter((e) => !e.lit).length;
      this.toast(T('braziersLeft', left), 1.6);
    }
  }
  collectFish(p) {
    if (!this.fishGot.has(p.id)) {
      this.fishGot.add(p.id); this.fishNew++;
      Save.d.fish[this.def.id] = [...this.fishGot];
      Save.write();
      this.toast(T('fishGet', this.fishGot.size, this.fishTotal), 1.8);
    } else this.toast(T('fishAgain'), 1.2);
  }
  setCheckpoint(h) {
    if (this.checkpoint === h) return;
    this.checkpoint = h;
    this.respawnAt = { x: h.x, y: h.y + 14 };
    if (this.level.solid(Math.floor(h.x / TS), Math.floor((h.y + 14) / TS))) this.respawnAt.y = h.y - 18;
    Audio_.sfx('checkpoint');
    this.toast(T('checkpoint'), 1.6);
  }
  respawn() {
    const p = this.player;
    this.fadeOut = 0.001;
    this.next = () => {
      p.x = this.respawnAt.x; p.y = this.respawnAt.y; p.vx = p.vy = 0;
      p.warmth = 100; p.state = 'normal'; p.iframes = 1.2; p.ember = 0;
      this.shots = [];
      this.resetBlocks();
      if (this.boss) this.boss.onPlayerRespawn();
      this.fadeOut = 0; this.fadeIn = 1;
      this.cam.x = p.x - W / 2; this.cam.y = p.y - H / 2; this.clampCam(this.cam);
    };
  }
  resetBlocks() {
    // blocks that were pushed but never became a bridge go back where they started
    for (const b of this.ents) {
      if (!(b instanceof IceBlock) || b.sink) continue;
      const o = b.origin;
      b.moving = null;
      if (b.x === o.x && b.y === o.y) continue;
      const tx = Math.floor(o.x / TS), ty = Math.floor((o.y - 1) / TS);
      const box = { x: tx * TS + 1, y: ty * TS + 1, w: TS - 2, h: TS - 2 };
      if (this.ents.some((e) => e !== b && e.solid && !e.dead && overlap(box, e.box))) continue;
      this.burst(b.x, b.y - 8, 8, ['#c4ecfb', '#ffffff'], 40);
      b.x = o.x; b.y = o.y; b.tx = tx; b.ty = ty;
    }
  }
  finish(exit) {
    this.won = true;
    const p = this.player;
    p.state = 'exit';
    Audio_.stopMusic(); Audio_.sfx('win');
    this.winT = 0;
    this.exitAt = exit;
  }
  complete() {
    const id = this.def.id;
    const d = Save.d;
    d.cleared[id] = true;
    d.unlocked = Math.max(d.unlocked, this.si + 2);
    const prev = d.best[id];
    const isBest = !prev || this.clock < prev;
    if (isBest) d.best[id] = this.clock;
    Save.write();
    Game.set(new Results(this, isBest));
  }

  // ------------------------------------------------------------ update
  clampCam(cam) {
    const L = this.level;
    if (L.pw <= W) cam.x = (L.pw - W) / 2; else cam.x = clamp(cam.x, 0, L.pw - W);
    if (L.ph <= H) cam.y = (L.ph - H) / 2; else cam.y = clamp(cam.y, 0, L.ph - H);
  }
  update(dt) {
    if (this.paused) { this.pauseMenu.update(dt); return; }
    if (Input.pressed('pause') && !this.won && this.fadeOut === 0) { this.openPause(); return; }
    if (this.fadeOut > 0) {
      this.fadeOut += dt * 2.2;
      if (this.fadeOut >= 1 && this.next) { const n = this.next; this.next = null; n(); }
      return;
    }
    this.fadeIn = Math.max(0, this.fadeIn - dt * 2);
    if (this.hs > 0) { this.hs -= dt; return; }
    this.time += dt;
    if (!this.won && !this.dialog && !this.focus) this.clock += dt;
    this.banner = Math.max(0, this.banner - dt);

    this.dlgCd = Math.max(0, (this.dlgCd || 0) - dt);
    if (this.dialog) { this.dialog.update(dt); }

    // gate focus pan
    if (this.focus) {
      const f = this.focus;
      f.t += dt;
      if (f.t > 0.6 && !f.opened) { f.opened = true; for (const g of f.gates) g.open = true; Audio_.sfx('gate'); this.shake(2, 0.4); }
      if (f.t > f.dur) this.focus = null;
    }

    // wind
    const wd = this.def.wind;
    if (wd) {
      if (this.gust > 0) {
        this.gustLeft -= dt;
        this.gust = this.gustLeft > 0 ? Math.min(1, this.gust + dt * 2) : Math.max(0, this.gust - dt * 2);
        if (this.gust <= 0) this.gustT = wd.every;
      } else {
        this.gustT -= dt;
        if (this.gustT < 1.4 && this.gustWarn <= 0 && !this.dialog) { this.gustWarn = 1.4; Audio_.sfx('wind'); }
        if (this.gustT <= 0) { this.gust = 0.01; this.gustLeft = wd.dur; this.gustWarn = 0; }
      }
      if (this.gustWarn > 0) this.gustWarn -= dt;
    }

    const p = this.player;
    // warmth: heat sources, cold drain
    if (!this.won && p.state !== 'frozen' && p.state !== 'splash' && !this.dialog) {
      const h = this.nearestHeat(p.x, p.y);
      p.warming = !!(h && h.d < h.r);
      if (p.warming) {
        p.warmth = Math.min(100, p.warmth + 34 * dt);
        if (p.ember <= 0) Audio_.sfx('ember', 0.5);
        p.ember = EMBER_MAX;
        if (h.e instanceof Heater) this.setCheckpoint(h.e);
        if (Math.random() < dt * 6) this.parts.push(new Particle({ x: p.x + rr(-8, 8), y: p.y - rr(10, 40), vy: -18, life: 0.7, color: '#ffb347', size: 1 }));
      } else {
        let drain = this.def.cold || 1.5;
        if (this.gust > 0 && !this.sheltered(p.x, p.y)) drain *= 2.6;
        if (this.boss) drain *= this.boss.coldMul();
        p.warmth -= drain * dt;
        if (p.ember > 0) { p.ember -= dt; if (p.ember <= 0) { this.toast(T('emberOut'), 1.2); Audio_.sfx('poof'); } }
      }
      if (p.warming && !p.wasWarming) Audio_.sfx('warm', 0.6);
      p.wasWarming = p.warming;
      if (p.warmth <= 0 && p.state !== 'frozen') p.freeze(this);
      if (p.warmth < 25) { p.lowBeat -= dt; if (p.lowBeat <= 0) { p.lowBeat = 0.4 + p.warmth / 40; Audio_.sfx('heartbeat'); } }
    }
    this.chill = Math.max(0, this.chill - dt * 2);

    // interact
    if (!this.inputLocked && Input.pressed('ok')) {
      const it = this.interactable();
      if (it) it.interact(this);
    }

    p.update(dt, this);
    for (const e of this.ents) if (!e.dead) e.update(dt, this);
    if (this.boss) this.boss.update(dt);
    for (const s of this.shots) s.update(dt, this);
    this.ents = this.ents.filter((e) => !e.dead);
    this.shots = this.shots.filter((s) => !s.dead);
    this.parts = this.parts.filter((q) => q.update(dt));
    if (this.parts.length > 900) this.parts.splice(0, this.parts.length - 900);
    for (const f of this.prints) f.t -= dt;
    this.prints = this.prints.filter((f) => f.t > 0);
    for (const t of this.toasts) t.t -= dt;
    this.toasts = this.toasts.filter((t) => t.t > 0);

    // exit walk-in
    if (this.won && this.exitAt) {
      this.winT += dt;
      const e = this.exitAt;
      p.x = approach(p.x, e.x, 40 * dt); p.y = approach(p.y, e.y - 6, 40 * dt);
      p.dir = 'up'; p.anim(dt, 40);
      if (this.winT > 1.3 && !this.fadeOut) { this.fadeOut = 0.001; this.next = () => this.complete(); }
    }

    // camera
    const tgt = this.focus ? { x: this.focus.x - W / 2, y: this.focus.y - H / 2 } : (this.boss && this.boss.camTarget) ? this.boss.camTarget : { x: p.x - W / 2 + (p.dir === 'left' ? -24 : p.dir === 'right' ? 24 : 0), y: p.y - 24 - H / 2 + (p.dir === 'up' ? -16 : p.dir === 'down' ? 16 : 0) };
    this.clampCam(tgt);
    const k = 1 - Math.pow(this.focus ? 0.02 : 0.004, dt);
    this.cam.x = lerp(this.cam.x, tgt.x, k); this.cam.y = lerp(this.cam.y, tgt.y, k);
    if (this.shakeT > 0) { this.shakeT -= dt; if (this.shakeT <= 0) this.shakeA = 0; }

    // snow
    const wx = wd ? wd.x * (40 + this.gust * 260) : 0, wy = wd ? wd.y * (20 + this.gust * 140) : 0;
    for (const s of this.snow) {
      s.y += (14 + s.z * 22) * dt + wy * s.z * dt; s.x += Math.sin(this.time * 1.3 + s.ph) * 8 * dt * s.z + wx * s.z * dt;
      if (s.y > H + 4) { s.y = -4; s.x = rr(0, W); } if (s.x < -10) s.x += W + 20; if (s.x > W + 10) s.x -= W + 20;
    }
  }
  interactable() {
    const p = this.player;
    let best = null, bd = 26;
    for (const e of this.ents) {
      if (!e.interact) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  openPause() {
    this.paused = true;
    Audio_.fade(0.35, 0.2);
    Audio_.sfx('select');
    const close = () => { this.paused = false; Audio_.fade(1, 0.2); };
    this.pauseMenu = new Menu([
      { label: () => T('resume'), action: close },
      { label: () => T('retryCheckpoint'), action: () => { close(); this.player.freeze(this); } },
      { label: () => T('restartStage'), action: () => { close(); Game.set(new Play(this.si)); } },
      { label: () => T('options'), action: () => { Game.push(new Options()); } },
      { label: () => T('quitTitle'), action: () => { close(); Game.set(new Title()); } },
    ], { back: close });
    this.pauseMenu.update = ((orig) => (dt) => { if (Input.pressed('pause')) { close(); return; } orig.call(this.pauseMenu, dt); })(this.pauseMenu.update);
  }

  // ------------------------------------------------------------ draw
  draw(c) {
    const L = this.level;
    let sx = 0, sy = 0;
    if (this.shakeT > 0) { sx = Math.round(rr(-1, 1) * this.shakeA); sy = Math.round(rr(-1, 1) * this.shakeA); }
    const cx = Math.round(this.cam.x) + sx, cy = Math.round(this.cam.y) + sy;
    c.fillStyle = this.def.bg || '#0e1024'; c.fillRect(0, 0, W, H);
    c.save();
    c.translate(-cx, -cy);
    c.drawImage(L.canvas, 0, 0);
    this.drawWater(c, cx, cy);
    // footprints
    for (const f of this.prints) {
      c.globalAlpha = Math.min(1, f.t / 4) * 0.55;
      c.fillStyle = '#93a8c8';
      c.fillRect(Math.round(f.x - 1), Math.round(f.y - 1), 3, 2);
      c.fillStyle = '#b8c8de'; c.fillRect(Math.round(f.x - 1), Math.round(f.y - 2), 3, 1);
    }
    c.globalAlpha = 1;
    if (this.boss) this.boss.drawFloor(c);
    // y-sorted world
    const vis = [];
    for (const e of this.ents) if (e.x > cx - 60 && e.x < cx + W + 60 && e.y > cy - 20 && e.y < cy + H + 80) vis.push(e);
    vis.push(this.player);
    if (this.boss) for (const b of this.boss.sortables()) vis.push(b);
    vis.sort((a, b) => a.sortY - b.sortY);
    for (const e of vis) e.draw(c, this);
    for (const s of this.shots) s.draw(c, this);
    for (const q of this.parts) q.draw(c);
    if (this.boss) this.boss.drawOver(c);
    c.restore();

    this.drawLight(c, cx, cy);
    this.drawSnow(c);
    if (this.chill > 0) { c.fillStyle = `rgba(160,210,255,${this.chill * 0.18})`; c.fillRect(0, 0, W, H); }
    this.drawVignette(c);
    this.drawHUD(c);
    if (this.dialog) this.dialog.draw(c);
    if (this.boss) this.boss.drawUI(c);
    // fades
    const fa = Math.max(this.fadeIn, Math.min(1, this.fadeOut));
    if (fa > 0) { c.fillStyle = `rgba(8,10,24,${fa})`; c.fillRect(0, 0, W, H); }
    if (this.paused) this.drawPause(c);
  }
  drawWater(c, cx, cy) {
    const L = this.level, t = this.time;
    const x0 = Math.max(0, Math.floor(cx / TS)), x1 = Math.min(L.w - 1, Math.floor((cx + W) / TS));
    const y0 = Math.max(0, Math.floor(cy / TS)), y1 = Math.min(L.h - 1, Math.floor((cy + H) / TS));
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (L.tile(tx, ty) !== '~') continue;
      for (let k = 0; k < 3; k++) {
        const ph = hash2(tx, ty, k + 90);
        const px_ = ((ph * 16 + t * (6 + k * 3)) % 18) - 2;
        const py = 4 + k * 4 + Math.round(Math.sin(t * 2 + ph * 6));
        if (px_ < 0 || px_ > 12) continue;
        c.fillStyle = k === 1 ? '#5f8fc4' : '#3f6aa0';
        c.fillRect(tx * TS + Math.round(px_), ty * TS + py, 4, 1);
      }
      if (hash2(tx, ty, Math.floor(t * 2)) < 0.04) { c.fillStyle = '#c4ecfb'; c.fillRect(tx * TS + Math.floor(hash2(tx, ty, 99) * 14), ty * TS + 6 + Math.floor(hash2(ty, tx, 98) * 8), 1, 1); }
    }
  }
  drawLight(c, cx, cy) {
    const dark = this.boss ? this.boss.darkness() : (this.def.dark || 0);
    if (dark <= 0) return;
    const [lc, lx] = this.light;
    lx.globalCompositeOperation = 'source-over';
    lx.clearRect(0, 0, W / 2, H / 2);
    lx.fillStyle = this.def.ambient || 'rgb(10,14,42)';
    lx.globalAlpha = dark; lx.fillRect(0, 0, W / 2, H / 2); lx.globalAlpha = 1;
    lx.globalCompositeOperation = 'destination-out';
    const lights = [];
    const p = this.player;
    lights.push({ x: p.x, y: p.y - 22, r: p.ember > 0 ? 62 : 44, k: 0.85 });
    for (const e of this.ents) if (e.light) lights.push({ x: e.x, y: e.y - (e instanceof Lamp ? 36 : 12), r: e.light * (0.96 + Math.sin(this.time * 9 + e.x) * 0.04), k: 1 });
    for (const e of this.ents) if (e instanceof Exit) lights.push({ x: e.x, y: e.y - 10, r: 50, k: 0.8 });
    if (this.boss) for (const l of this.boss.lights()) lights.push(l);
    for (const l of lights) {
      const x = (l.x - cx) / 2, y = (l.y - cy) / 2, r = l.r / 2;
      if (x < -r || y < -r || x > W / 2 + r || y > H / 2 + r) continue;
      const g = lx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${l.k})`); g.addColorStop(0.55, `rgba(0,0,0,${l.k * 0.7})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      lx.fillStyle = g; lx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    c.drawImage(lc, 0, 0, W, H);
    // warm additive glow
    c.globalCompositeOperation = 'lighter';
    for (const e of this.ents) {
      if (!(e.heat || e instanceof Lamp)) continue;
      const x = e.x - cx, y = e.y - cy - (e instanceof Lamp ? 36 : 12), r = (e.heat ? 52 : 30);
      if (x < -r || y < -r || x > W + r || y > H + r) continue;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, e instanceof Lamp ? 'rgba(255,220,150,0.16)' : 'rgba(255,140,60,0.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    if (this.boss) this.boss.drawGlow(c, cx, cy);
    c.globalCompositeOperation = 'source-over';
  }
  drawSnow(c) {
    const g = this.gust;
    for (const s of this.snow) {
      c.fillStyle = s.z > 0.75 ? '#ffffff' : '#c9d8ff';
      c.globalAlpha = 0.5 + s.z * 0.5;
      const sz = s.z > 0.8 ? 2 : 1;
      if (g > 0.3) c.fillRect(Math.round(s.x), Math.round(s.y), Math.round(3 + g * 6 * s.z), 1);
      else c.fillRect(Math.round(s.x), Math.round(s.y), sz, sz);
    }
    c.globalAlpha = 1;
    if (g > 0) { c.fillStyle = `rgba(220,235,255,${g * 0.16})`; c.fillRect(0, 0, W, H); }
  }
  drawVignette(c) {
    if (!this.vig) {
      const [v, vx] = makeCanvas(W, H);
      const g = vx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.62);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(6,8,26,0.55)');
      vx.fillStyle = g; vx.fillRect(0, 0, W, H);
      this.vig = v;
    }
    c.drawImage(this.vig, 0, 0);
    const p = this.player;
    if (p.warmth < 30 && !this.won) {
      const a = (30 - p.warmth) / 30 * (0.5 + Math.sin(this.time * 6) * 0.15);
      c.globalAlpha = a; c.fillStyle = '#9fd8ff';
      for (let i = 0; i < 6; i++) { c.fillRect(0, i * 2, W, 1); c.fillRect(0, H - 1 - i * 2, W, 1); c.fillRect(i * 2, 0, 1, H); c.fillRect(W - 1 - i * 2, 0, 1, H); }
      c.globalAlpha = 1;
    }
  }
  drawHUD(c) {
    const p = this.player;
    // thermometer
    const x = 12, y = 12;
    panel(c, x, y, 150, 26, { snow: true });
    // bulb icon
    const warm = p.warmth / 100;
    const col = warm > 0.6 ? '#ff8a3d' : warm > 0.3 ? '#ffd166' : '#84c6ea';
    c.fillStyle = PAL.k; c.fillRect(x + 7, y + 6, 6, 14); c.fillRect(x + 6, y + 14, 8, 8);
    c.fillStyle = '#f4f8ff'; c.fillRect(x + 8, y + 7, 4, 8);
    c.fillStyle = col; c.fillRect(x + 7, y + 15, 6, 6); c.fillRect(x + 9, y + 10, 2, 6);
    // bar
    const bx = x + 20, by = y + 9, bw = 120;
    c.fillStyle = PAL.k; c.fillRect(bx - 1, by - 1, bw + 2, 10);
    c.fillStyle = '#26305a'; c.fillRect(bx, by, bw, 8);
    const fw = Math.round(bw * clamp(warm, 0, 1));
    const grad = c.createLinearGradient(bx, 0, bx + bw, 0);
    grad.addColorStop(0, '#84c6ea'); grad.addColorStop(0.35, '#ffd166'); grad.addColorStop(1, '#ff6a3d');
    c.fillStyle = grad; c.fillRect(bx, by, fw, 8);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(bx, by, fw, 2);
    for (let i = 1; i < 4; i++) { c.fillStyle = 'rgba(14,16,36,0.5)'; c.fillRect(bx + i * 30, by, 1, 8); }
    if (p.warming) { c.fillStyle = '#fff3b0'; const ax = bx + fw - 3 + Math.round(Math.sin(this.time * 10)); c.fillRect(ax, by - 3, 2, 2); }
    // ember slot
    if (p.ember > 0) {
      panel(c, x + 156, y, 26, 26, { snow: false, fill: '#3a1f1a' });
      if (p.ember > 3 || Math.floor(this.time * 8) % 2) c.drawImage(SPR.ember, x + 166, y + 8);
      const k = p.ember / EMBER_MAX;
      c.fillStyle = '#ffb347'; c.fillRect(x + 160, y + 21, Math.round(18 * k), 2);
    }
    // fish counter
    if (this.fishTotal) {
      const s = `${this.fishGot.size}/${this.fishTotal}`;
      const w = measure(c, s) + 34;
      panel(c, W - 12 - w, y, w, 26, { snow: true });
      c.drawImage(SPR.fish, W - 12 - w + 6, y + 9);
      text(c, s, W - 12 - w + 25, y + 7, { color: '#fff3b0' });
    }
    if (Save.d.settings.timer) text(c, fmtTime(this.clock), W - 14, y + 32, { align: 'right', small: true, size: 10, color: '#c9d8ff' });
    // stage banner
    if (this.banner > 0 && !this.boss) {
      const a = Math.min(1, this.banner, (3.2 - this.banner) * 3);
      c.globalAlpha = a;
      const title = T(this.def.name);
      text(c, T('stageN', this.si + 1), W / 2, 92, { align: 'center', color: '#a9bdd8', size: 12 });
      text(c, title, W / 2, 108, { align: 'center', color: '#fff3b0', size: 24, outline: 1 });
      c.globalAlpha = 1;
    }
    // toasts
    this.toasts.forEach((t, i) => {
      const a = Math.min(1, t.t * 3, (t.max - t.t) * 6);
      c.globalAlpha = a;
      const w = measure(c, t.msg) + 20;
      panel(c, W / 2 - w / 2, H - 120 - i * 26 - (this.dialog ? 40 : 0), w, 22, { snow: false, fill: '#1d2445' });
      text(c, t.msg, W / 2, H - 115 - i * 26 - (this.dialog ? 40 : 0), { align: 'center', color: '#fff3b0' });
      c.globalAlpha = 1;
    });
    // interact prompt
    if (!this.inputLocked) {
      const it = this.interactable();
      if (it) {
        const k = Input.device === 'pad' ? 'Ⓐ' : 'Z';
        const s = `${k} ${it instanceof Sign ? T('read') : T('use')}`;
        const sx = Math.round(it.x - this.cam.x), sy = Math.round(it.y - this.cam.y - 44);
        const w = measure(c, s, 10, true) + 10;
        c.fillStyle = 'rgba(14,16,36,0.8)'; c.fillRect(sx - w / 2, sy, w, 15);
        text(c, s, sx, sy + 2, { align: 'center', small: true, size: 10, color: '#fff3b0', shadow: false });
      }
    }
    // gust indicator
    if (this.def.wind && (this.gust > 0 || this.gustWarn > 0)) {
      const sh = this.sheltered(p.x, p.y);
      const s = this.gust > 0 ? (sh ? T('sheltered') : T('gust')) : T('gustWarn');
      text(c, s, W / 2, 46, { align: 'center', color: sh ? '#9ee36b' : '#c4ecfb', outline: 1 });
    }
  }
  drawPause(c) {
    c.fillStyle = 'rgba(8,10,28,0.72)'; c.fillRect(0, 0, W, H);
    panel(c, W / 2 - 110, 90, 220, 170);
    text(c, T('paused'), W / 2, 104, { align: 'center', color: '#fff3b0', size: 12 });
    this.pauseMenu.draw(c, W / 2 - 70, 134, { lh: 22 });
    text(c, T(this.def.name) + '  ·  ' + fmtTime(this.clock), W / 2, 274, { align: 'center', small: true, size: 10, color: '#a9bdd8' });
  }
}
