// =============================================================
//  BOSS — Demon King DOUNGGYU (마왕 동규)
//  Built from the original drawing split into its three parts:
//  the head, the fist and the "finger" hand.  Readable, fair
//  patterns with clear tells:
//   - FIST SLAM : shadow tracks you -> slam. Fist gets stuck: hit it!
//   - SWEEP     : fist sweeps the floor -> jump / use the ledges
//   - FINGER BOLT: purple orbs. Headbutt one to send it back at his face!
//   - HEAD RAM  : (phase 2+) he rams across, crashes, gets dizzy: hit the head!
// =============================================================
'use strict';

class Orb extends Ent {
  constructor(x, y, vx, vy) { super(x - 5, y - 5, 10, 10); this.vx = vx; this.vy = vy; this.reflected = false; }
  get harmful() { return !this.reflected; }
  update(lv) {
    this.t++;
    if (this.reflected) {
      const b = Game.boss, dx = b.hx - this.cx, dy = b.hy - this.cy, d = Math.hypot(dx, dy) || 1;
      this.vx = approach(this.vx, dx / d * 6, 0.6); this.vy = approach(this.vy, dy / d * 6, 0.6);
      if (d < 36 && b.state !== 'dead' && b.state !== 'intro') { this.dead = true; b.damage(1, 'orb'); }
    }
    this.x += this.vx; this.y += this.vy;
    if (this.t % 2 === 0) Game.fx.add({ x: this.cx, y: this.cy, life: 14, kind: 'glow', col: this.reflected ? '#7ef0ff' : '#b07bff', size: 3 });
    if (!this.reflected && (lv.rectSolid(this.x + 2, this.y + 2, 6, 6) || this.t > 400)) { this.dead = true; Game.fx.burst(this.cx, this.cy, 6, { col: '#c9a6ff', kind: 'spark' }); }
  }
  hit(how, dir) {
    if (this.reflected) return;
    this.reflected = true; this.vx = dir * 3; this.vy = -4; sfx('reflect'); Engine.hitstop = 6;
    Game.fx.ring(this.cx, this.cy, 16, '#7ef0ff', 14);
    Game.fx.text(this.cx, this.y - 8, L({ ko: '반사!', en: 'Reflect!' }), '#7ef0ff');
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.cx - cx), y = Math.round(this.cy - cy), f = (this.t >> 2) % 2;
    const c = this.reflected ? ['#1d3f7a', '#36b5e0', '#c9fbff'] : ['#3b275e', '#8b5fbf', '#e8d4ff'];
    ctx.fillStyle = INK; ctx.fillRect(x - 5, y - 4, 10, 8); ctx.fillRect(x - 4, y - 5, 8, 10);
    ctx.fillStyle = c[0]; ctx.fillRect(x - 4, y - 3, 8, 6); ctx.fillRect(x - 3, y - 4, 6, 8);
    ctx.fillStyle = c[1]; ctx.fillRect(x - 3 + f, y - 3, 5, 5);
    ctx.fillStyle = c[2]; ctx.fillRect(x - 2, y - 2, 2, 2);
  }
}

class ShockWave extends Ent {
  constructor(x, floorY, dir) { super(x - 6, floorY - 14, 12, 14); this.vx = dir * 2.6; }
  get harmful() { return true; }
  update(lv) {
    this.t++; this.x += this.vx;
    if (lv.rectSolid(this.x, this.y, this.w, this.h - 2) || this.t > 240) this.dead = true;
    if (this.t % 3 === 0) Game.fx.add({ x: this.cx + rnd(-3, 3), y: this.bottom - rnd(0, 6), vx: rnd(-0.3, 0.3), vy: -rnd(0.5, 1.4), g: 0.08, life: 16, col: '#ffcf8a', size: 2 });
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.bottom - cy);
    const hs = [5, 10, 14, 11, 7, 4];
    hs.forEach((h, i) => { const hh = h + ((this.t >> 2) + i) % 2; ctx.fillStyle = INK; ctx.fillRect(x + i * 2 - 1, y - hh - 1, 4, hh + 1); });
    hs.forEach((h, i) => { const hh = h + ((this.t >> 2) + i) % 2; ctx.fillStyle = i % 2 ? '#ff8a2e' : '#ffcf3f'; ctx.fillRect(x + i * 2, y - hh, 2, hh); });
  }
}

class Boss {
  constructor(x, y) {
    this.arena = { x: x, y: y }; // camera top-left
    this.floorY = y + 14 * TS;
    this.maxHp = 18; this.hp = this.maxHp;
    this.reset(true);
  }
  reset(first) {
    if (!first && this.state === 'dead') return;
    const ax = this.arena.x, ay = this.arena.y;
    this.homeX = ax + VW / 2; this.homeY = ay + 78;
    this.hx = this.homeX; this.hy = first ? ay - 120 : this.homeY; this.hrot = 0; this.hsx = 1; this.hsy = 1;
    this.fist = { x: ax + 110, y: ay + 150, vx: 0, vy: 0, state: 'idle', t: 0, rot: 0 };
    this.fing = { x: ax + VW - 110, y: ay + 150, state: 'idle', t: 0, rot: 0, aim: 0, charge: 0 };
    this.state = first ? 'wait' : 'idle'; this.st = 0; this.t = 0; this.flash = 0; this.fflash = 0;
    this.queue = []; this.bubble = null; this.phase = this.hp <= 6 ? 3 : this.hp <= 12 ? 2 : 1;
    this.dizzy = 0;
    if (!first) this.phase = this.hp <= 6 ? 3 : this.hp <= 12 ? 2 : 1; // damage dealt is kept when Rigun falls
  }
  say(ko, en, t = 90) { this.bubble = { text: { ko, en }, t }; }
  setState(s) { this.state = s; this.st = 0; }
  get headR() { return this.state === 'ram' ? 28 : 32; }
  headHits(p) { const dx = clamp(this.hx, p.x, p.x + p.w) - this.hx, dy = clamp(this.hy, p.y, p.y + p.h) - this.hy; return dx * dx + dy * dy < this.headR * this.headR; }
  fistBox() { return { x: this.fist.x - 22, y: this.fist.y - 18, w: 44, h: 36 }; }
  fingBox() { return { x: this.fing.x - 18, y: this.fing.y - 24, w: 36, h: 48 }; }
  damage(n, how) {
    if (this.state === 'dead' || this.state === 'intro' || this.state === 'wait') return;
    this.hp = Math.max(0, this.hp - n); this.flash = 14; sfx('bosshit'); addShake(6); Engine.hitstop = 8;
    Game.fx.burst(this.hx, this.hy, 14, { col: '#ffffff', kind: 'spark', smax: 3 });
    const lines = [['아얏!', 'Ow!'], ['이 자식이!', 'You punk!'], ['반칙이야!', 'No fair!'], ['내 코!!', 'My nose!!'], ['크윽...', 'Ugh...']];
    const l = lines[irnd(0, lines.length - 1)]; this.say(l[0], l[1], 60);
    if (this.hp <= 0) { this.die(); return; }
    const np = this.hp <= 6 ? 3 : this.hp <= 12 ? 2 : 1;
    if (np !== this.phase) {
      this.phase = np; this.queue = [];
      if (np === 2) this.say('좋아... 이제 진심이다!', 'Fine... now I\'m serious!', 110);
      if (np === 3) this.say('화났다!!! 진짜 화났다!!!', 'NOW I\'M MAD!!!', 110);
      sfx('roar'); addShake(8);
      this.setState('rage');
    }
  }
  die() {
    this.setState('dead'); Audio2.stop(); sfx('roar');
    Game.projectiles = []; Game.cutscene = true;
    this.say('크아악... 이, 이럴 수가...!', 'Nooo... this can\'t be...!', 140);
  }
  nextAttack() {
    if (!this.queue.length) {
      const P = {
        1: ['slam', 'bolt', 'slam', 'sweep', 'bolt', 'taunt'],
        2: ['slam', 'bolt', 'ram', 'sweep', 'slam', 'bolt', 'ram'],
        3: ['slam', 'rain', 'ram', 'bolt', 'sweep', 'slam', 'ram'],
      }[this.phase];
      this.queue = P.slice();
    }
    const a = this.queue.shift();
    this.setState(a);
  }
  // ------------------------------------------------------------
  update(lv) {
    this.t++; this.st++;
    if (this.flash > 0) this.flash--;
    if (this.fflash > 0) this.fflash--;
    if (this.bubble && --this.bubble.t <= 0) this.bubble = null;
    const p = Game.player, F = this.fist, G = this.fing, ax = this.arena.x, ay = this.arena.y;
    const spd = this.phase === 3 ? 1.35 : this.phase === 2 ? 1.15 : 1;
    const idleHands = (k = 0.08) => {
      F.x = lerp(F.x, ax + 104 + Math.sin(this.t * 0.03) * 6, k); F.y = lerp(F.y, ay + 150 + Math.sin(this.t * 0.05) * 6, k); F.rot = lerp(F.rot, 0, 0.1);
      G.x = lerp(G.x, ax + VW - 104 + Math.sin(this.t * 0.03 + 2) * 6, k); G.y = lerp(G.y, ay + 146 + Math.sin(this.t * 0.05 + 1) * 6, k); G.rot = lerp(G.rot, 0, 0.1);
    };
    const idleHead = (k = 0.06) => { this.hx = lerp(this.hx, this.homeX + Math.sin(this.t * 0.02) * 30, k); this.hy = lerp(this.hy, this.homeY + Math.sin(this.t * 0.04) * 5, k); this.hrot = lerp(this.hrot, Math.sin(this.t * 0.03) * 0.05, 0.1); };
    this.hsx = approach(this.hsx, 1, 0.03); this.hsy = approach(this.hsy, 1, 0.03);

    switch (this.state) {
      case 'wait': F.x = ax + 104; G.x = ax + VW - 104; F.y = G.y = ay - 90; this.hy = ay - 120; return; // hidden until the cutscene
      case 'intro': {
        idleHands(0.05);
        this.hy = lerp(this.hy, this.homeY, 0.04); this.hx = this.homeX;
        if (this.st === 40) { sfx('laugh'); }
        return;
      }
      case 'idle': {
        idleHands(); idleHead();
        if (this.st > (this.phase === 1 ? 60 : 38)) this.nextAttack();
        break;
      }
      case 'rage': {
        idleHands(); this.hx = lerp(this.hx, this.homeX, 0.1); this.hy = lerp(this.hy, this.homeY, 0.1);
        this.hrot = Math.sin(this.st * 0.8) * 0.08; if (this.st % 10 === 0) addShake(3);
        if (this.st > 90) this.setState('idle');
        break;
      }
      case 'slam': {
        idleHead();
        G.x = lerp(G.x, ax + VW - 90, 0.05); G.y = lerp(G.y, ay + 140, 0.05);
        const track = 56 / spd | 0;
        if (this.st < track) { F.x = lerp(F.x, p.cx, 0.12 * spd); F.y = lerp(F.y, ay + 70, 0.1); F.rot = lerp(F.rot, -0.3, 0.1); if (this.st === 1) sfx('whoosh'); }
        else if (this.st < track + 14) { F.y -= 0.6; F.x += (this.st % 2 ? 1 : -1); }
        else if (F.state !== 'stuck') {
          F.y += 10; F.rot = lerp(F.rot, 0.2, 0.3);
          if (F.y + 18 >= this.floorY) {
            F.y = this.floorY - 18; F.state = 'stuck'; F.t = 0; sfx('impact'); addShake(9); Engine.hitstop = 4;
            Game.fx.dust(F.x - 16, this.floorY, -1, 8); Game.fx.dust(F.x + 16, this.floorY, 1, 8);
            if (this.phase >= 2) { Game.spawn(new ShockWave(F.x - 24, this.floorY, -1)); Game.spawn(new ShockWave(F.x + 24, this.floorY, 1)); }
          }
        }
        if (F.state === 'stuck') {
          F.t++;
          if (F.t % 8 === 0) Game.fx.add({ x: F.x + rnd(-20, 20), y: F.y - 20, vy: -0.4, life: 24, kind: 'spark', col: '#ffe36b' });
          // double slam in phase 3
          if (F.t > (this.phase === 3 ? 60 : 95)) { F.state = 'idle'; if (this.phase === 3 && !this.secondSlam) { this.secondSlam = true; this.st = 0; } else { this.secondSlam = false; this.setState('idle'); } }
        }
        break;
      }
      case 'sweep': {
        idleHead();
        const side = this.sweepSide ?? (this.sweepSide = p.cx < ax + VW / 2 ? 1 : -1); // start on far side
        const sx = side > 0 ? ax + VW - 40 : ax + 40;
        G.x = lerp(G.x, ax + VW / 2, 0.04); G.y = lerp(G.y, ay + 60, 0.04);
        if (this.st < 50) { F.x = lerp(F.x, sx, 0.1); F.y = lerp(F.y, this.floorY - 20, 0.1); F.rot = lerp(F.rot, side > 0 ? 0 : 0, 0.1); if (this.st > 34) F.x += this.st % 2 ? 2 : -2; }
        else if (this.st < 50 + 120) {
          F.x -= side * 5.2 * spd; if (this.st % 3 === 0) Game.fx.dust(F.x + side * 18, this.floorY, side, 2);
          if (this.st === 51) sfx('whoosh');
          if (F.x < ax + 30 || F.x > ax + VW - 30) { this.st = 50 + 120; addShake(4); sfx('bonk'); }
        } else { this.sweepSide = undefined; this.setState('idle'); }
        break;
      }
      case 'bolt': {
        idleHead();
        F.x = lerp(F.x, ax + 90, 0.05); F.y = lerp(F.y, ay + 140, 0.05);
        G.x = lerp(G.x, ax + VW - 96, 0.08); G.y = lerp(G.y, ay + 92, 0.08);
        const ang = Math.atan2(p.cy - G.y, p.cx - G.x);
        G.aim = ang; { let tr = ang + Math.PI / 2; while (tr > Math.PI) tr -= Math.PI * 2; while (tr < -Math.PI) tr += Math.PI * 2; G.rot = lerp(G.rot, tr, 0.12); } // the finger points at Rigun
        G.charge = this.st < 46 ? this.st / 46 : 0;
        if (this.st === 2) this.say(['이거나 먹어라!', '받아라~!', '훗.'][irnd(0, 2)], ['Eat this!', 'Catch~!', 'Heh.'][irnd(0, 2)], 60);
        if (this.st % 4 === 0 && this.st < 46) Game.fx.add({ x: G.x + Math.cos(ang) * 30 + rnd(-6, 6), y: G.y + Math.sin(ang) * 30 + rnd(-6, 6), vx: -Math.cos(ang) * 0.8, vy: -Math.sin(ang) * 0.8, life: 14, kind: 'spark', col: '#c9a6ff' });
        const shots = this.phase === 1 ? [0] : this.phase === 2 ? [-0.25, 0, 0.25] : [-0.4, -0.2, 0, 0.2, 0.4];
        const fireAt = [46, 76, 106];
        const volleys = this.phase === 1 ? 3 : 2;
        for (let v = 0; v < volleys; v++) if (this.st === fireAt[v]) {
          sfx('zap'); G.x -= Math.cos(ang) * 8; G.y -= Math.sin(ang) * 8;
          for (const s of shots) { const a = ang + s; Game.spawn(new Orb(G.x + Math.cos(ang) * 28, G.y + Math.sin(ang) * 28, Math.cos(a) * 2.6, Math.sin(a) * 2.6)); }
        }
        if (this.st > fireAt[volleys - 1] + 40) this.setState('idle');
        break;
      }
      case 'rain': {
        // phase 3: orbs fall from above
        idleHands(); this.hx = lerp(this.hx, this.homeX, 0.06); this.hy = lerp(this.hy, ay + 50, 0.06);
        if (this.st === 2) this.say('하늘에서 벌이 내린다!', 'Rain of punishment!', 70);
        if (this.st > 30 && this.st < 170 && this.st % 14 === 0) { const x = ax + 24 + ((this.st * 53) % (VW - 48)); Game.spawn(new Orb(x, ay - 10, 0, 2.2)); sfx('zap'); }
        if (this.st > 200) this.setState('idle');
        break;
      }
      case 'ram': {
        idleHands(0.05);
        const side = this.ramSide ?? (this.ramSide = p.cx < ax + VW / 2 ? 1 : -1);
        const tx = side > 0 ? ax + VW - 60 : ax + 60;
        if (this.st < 60) {
          this.hx = lerp(this.hx, tx, 0.07); this.hy = lerp(this.hy, this.floorY - 30, 0.07);
          this.hrot = lerp(this.hrot, -side * 0.25, 0.1);
          if (this.st === 30) { this.say('비켜라아아!', 'Outta my waaay!', 50); sfx('roar'); }
          if (this.st > 40) this.hx += this.st % 2 ? 2 : -2;
        } else if (this.st < 60 + 200) {
          this.hx -= side * 5.5 * spd; this.hrot += -side * 0.0;
          if (this.st % 2 === 0) Game.fx.dust(this.hx + side * 30, this.floorY, side, 2);
          if ((side > 0 && this.hx < ax + 50) || (side < 0 && this.hx > ax + VW - 50)) {
            this.ramSide = undefined; sfx('impact'); addShake(10); Engine.hitstop = 6;
            this.hsx = 1.25; this.hsy = 0.8; this.setState('dizzy'); this.dizzy = this.phase === 3 ? 130 : 160;
            Game.fx.burst(this.hx - side * 40, this.hy, 12, { col: '#ffe36b', kind: 'spark', smax: 3 });
          }
        }
        break;
      }
      case 'taunt': {
        // phase 1: he gets cocky and comes down low — free hits!
        idleHands(0.05);
        this.hx = lerp(this.hx, ax + VW / 2, 0.05); this.hy = lerp(this.hy, this.floorY - 44, 0.05);
        G.x = lerp(G.x, this.hx + 60, 0.08); G.y = lerp(G.y, this.hy - 30 + Math.sin(this.st * 0.4) * 4, 0.1);
        if (this.st === 30) { this.say('크크크! 덤벼봐~ 팔짱이나 풀고!', 'Hehehe! Come on~ uncross those arms!', 100); sfx('laugh'); }
        this.hrot = Math.sin(this.st * 0.2) * 0.08;
        if (this.st > 220) this.setState('idle');
        break;
      }
      case 'dizzy': {
        this.hy = lerp(this.hy, this.floorY - 40, 0.2); this.hrot = Math.sin(this.st * 0.15) * 0.15;
        idleHands(0.04);
        if (this.st % 12 === 0) Game.fx.add({ x: this.hx + Math.cos(this.st * 0.2) * 30, y: this.hy - 48, life: 20, kind: 'spark', col: '#ffe36b' });
        if (this.st > this.dizzy) { this.setState('idle'); this.say('으으... 어지러...', 'Ugh... so dizzy...', 50); }
        break;
      }
      case 'dead': {
        this.hrot = Math.sin(this.st * 0.5) * 0.1; this.hx += Math.sin(this.st * 1.3) * 1.5;
        F.y += 1.5; G.y += 1.5; F.rot += 0.02; G.rot -= 0.02;
        if (this.st % 8 === 0) { sfx('smack'); Game.fx.burst(this.hx + rnd(-40, 40), this.hy + rnd(-40, 40), 10, { col: ['#ffffff', '#ffcf3f', '#ff8a2e'][irnd(0, 2)], kind: 'spark', smax: 3 }); addShake(4); }
        if (this.st === 150) { this.gone = true; sfx('boom'); addShake(14); Game.fx.ring(this.hx, this.hy, 80, '#ffffff', 30); Game.fx.burst(this.hx, this.hy, 40, { col: '#ffcf3f', kind: 'spark', smax: 5 }); }
        if (this.st === 210) Game.onBossDefeated(this.hx, this.hy);
        return;
      }
    }
    // ---------- interactions with Rigun ----------
    if (p.state === 'dead' || p.state === 'pitwarp') return;
    // head
    if (this.headHits(p)) {
      const vuln = this.state === 'dizzy' || this.state === 'taunt';
      if (vuln && (p.state === 'dash' || p.state === 'stomp' || (p.vy > 0 && p.bottom < this.hy - 10))) {
        this.damage(this.state === 'dizzy' ? 2 : 1, 'head');
        if (p.state === 'dash') { p.setState('normal'); p.vx = -p.face * 3; p.vy = -4; } else p.bounce(true);
        if (this.state === 'dizzy') { this.dizzy = Math.min(this.dizzy, this.st + 30); }
        else if (this.state === 'taunt') { this.setState('idle'); this.say('앗 따거!', 'OUCH!', 50); }
        p.inv = Math.max(p.inv, 30);
      } else if (!vuln) p.hurt({ cx: this.hx });
      else if (vuln) { /* touching a dazed head is safe */ }
    }
    // fist
    const fb = this.fistBox();
    if (overlap(p, fb)) {
      if (F.state === 'stuck') {
        if (p.state === 'dash' || p.state === 'stomp' || (p.vy > 0 && p.bottom < fb.y + 10)) {
          this.damage(1, 'fist'); this.fflash = 12; F.state = 'idle'; this.secondSlam = false; this.setState('idle'); F.y -= 10;
          if (p.state === 'dash') { p.setState('normal'); p.vx = -p.face * 3; p.vy = -4; } else p.bounce(true);
          p.inv = Math.max(p.inv, 30);
        }
      } else p.hurt({ cx: F.x });
    }
    if (overlap(p, this.fingBox())) p.hurt({ cx: G.x });
  }
  // ------------------------------------------------------------
  drawPart(ctx, im, x, y, rot, sx, sy, flash, flipX) {
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); if (rot) ctx.rotate(rot); ctx.scale(flipX ? -sx : sx, sy);
    ctx.drawImage(flash ? im.white : (this.phase === 3 && this.t % 40 < 4 ? im.red : im.img), -Math.round(im.ax), -Math.round(im.ay));
    ctx.restore();
  }
  drawBack(ctx, cx, cy) {
    if (this.gone) return;
    // floor shadows
    const F = this.fist;
    const sh = (x, w) => { ctx.fillStyle = 'rgba(10,4,14,0.45)'; ctx.fillRect(Math.round(x - w / 2 - cx), Math.round(this.floorY - 3 - cy), Math.round(w), 3); ctx.fillRect(Math.round(x - w / 2 + 3 - cx), Math.round(this.floorY - 4 - cy), Math.round(w - 6), 1); };
    if (this.state !== 'wait') {
      const k = clamp(1 - (this.floorY - F.y) / 220, 0.3, 1); sh(F.x, 44 * k);
      sh(this.hx, 70 * clamp(1 - (this.floorY - this.hy) / 260, 0.3, 1));
    }
  }
  draw(ctx, cx, cy) {
    if (this.gone || this.state === 'wait') return;
    const F = this.fist, G = this.fing;
    // dark aura
    if (this.state !== 'wait') {
      for (let i = 0; i < 3; i++) { const a = this.t * 0.05 + i * 2.1; ctx.fillStyle = 'rgba(120,40,160,0.25)'; ctx.fillRect(Math.round(this.hx + Math.cos(a) * 46 - cx), Math.round(this.hy + Math.sin(a) * 40 - cy), 3, 3); }
    }
    this.drawPart(ctx, CH.dg_head_g, this.hx - cx, this.hy - cy, this.hrot, this.hsx, this.hsy, this.flash > 0 && this.flash % 4 < 2);
    // charging glow on fingertip
    if (G.charge > 0) {
      const tx = G.x + Math.cos(G.aim) * 30 - cx, ty = G.y + Math.sin(G.aim) * 30 - cy, r = 2 + G.charge * 6 + Math.sin(this.t) * 1;
      ctx.fillStyle = '#b07bff'; ctx.fillRect(Math.round(tx - r), Math.round(ty - r), Math.round(r * 2), Math.round(r * 2));
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(tx - r / 2), Math.round(ty - r / 2), Math.round(r), Math.round(r));
    }
    this.drawPart(ctx, CH.dg_fist_g, F.x - cx + (F.state === 'stuck' && F.t < 10 ? rnd(-1, 1) : 0), F.y - cy, F.rot, 1, 1, this.fflash > 0 && this.fflash % 4 < 2);
    this.drawPart(ctx, CH.dg_finger_g, G.x - cx, G.y - cy, G.rot, 1, 1, false);
    if (F.state === 'stuck') {
      // "hit me" cue
      const k = (this.t >> 3) % 2;
      Text.draw(ctx, '!', Math.round(F.x - cx), Math.round(F.y - cy - 40 - k), { size: 11, color: '#ffe36b', outline: INK, align: 'center' });
    }
    if (this.state === 'dizzy') {
      for (let i = 0; i < 3; i++) { const a = this.t * 0.12 + i * 2.1; ctx.drawImage(SPR.star, Math.round(this.hx + Math.cos(a) * 34 - cx - 3), Math.round(this.hy - 52 + Math.sin(a) * 6 - cy)); }
    }
    if (this.bubble) {
      const txt = L(this.bubble.text);
      const w = Text.width(txt) + 12, x = clamp(Math.round(this.hx - cx - w / 2), 4, VW - w - 4), y = Math.round(this.hy - cy - 72);
      const yy = Math.max(4, y);
      ctx.fillStyle = INK; ctx.fillRect(x - 1, yy - 1, w + 2, 18);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, yy, w, 16);
      Text.draw(ctx, txt, x + 6, yy + 2, { color: '#8e1e33' });
    }
  }
  drawHUD(ctx) {
    if (this.state === 'wait' || this.gone) return;
    const w = 220, x = (VW - w) >> 1, y = VH - 20;
    Text.draw(ctx, L({ ko: '마왕 동규', en: 'Demon King Dounggyu' }), VW / 2, y - 13, { color: '#ffd0d8', outline: INK, align: 'center' });
    ctx.fillStyle = INK; ctx.fillRect(x - 2, y - 2, w + 4, 10);
    ctx.fillStyle = '#3c1424'; ctx.fillRect(x, y, w, 6);
    const k = this.hp / this.maxHp;
    this.hpShow = this.hpShow === undefined ? k : approach(this.hpShow, k, 0.006);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, Math.round(w * this.hpShow), 6);
    ctx.fillStyle = '#e8364f'; ctx.fillRect(x, y, Math.round(w * k), 6);
    ctx.fillStyle = '#ff8090'; ctx.fillRect(x, y, Math.round(w * k), 2);
    for (const t of [6, 12]) { ctx.fillStyle = INK; ctx.fillRect(x + Math.round(w * t / this.maxHp), y, 1, 6); }
  }
}
