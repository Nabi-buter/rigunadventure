'use strict';
// ---------------------------------------------------------------------------
// Front-end scenes: title, story, options, stage select, results, ending.
// ---------------------------------------------------------------------------

// A reusable snowy night backdrop (town silhouette, moon, falling snow)
class Backdrop {
  constructor(seed = 3, warm = 0) {
    this.t = 0; this.warm = warm;
    this.snow = [];
    for (let i = 0; i < 140; i++) this.snow.push({ x: rr(0, W), y: rr(0, H), z: rr(0.2, 1), ph: rr(0, 6) });
    const [c, x] = makeCanvas(W, H);
    this.c = c;
    const R = mulberry(seed);
    // sky gradient in bands (pixel-art style, no smooth gradient)
    const sky = warm ? ['#2a2446', '#4a3456', '#7a4a5a', '#b0645a', '#e08a5a', '#f4b46a'] : ['#0b0f26', '#111737', '#172046', '#1d2a55', '#243463', '#2b3d70'];
    const bh = 34;
    sky.forEach((col, i) => { x.fillStyle = col; x.fillRect(0, i * bh, W, bh + 1); });
    // dithered band edges
    for (let i = 1; i < sky.length; i++) for (let X = 0; X < W; X += 2) { x.fillStyle = sky[i]; x.fillRect(X + (i % 2), i * bh - 1, 1, 1); x.fillStyle = sky[i - 1]; x.fillRect(X + 1 - (i % 2), i * bh, 1, 1); }
    x.fillStyle = sky[sky.length - 1]; x.fillRect(0, sky.length * bh, W, H);
    // stars
    if (!warm) for (let i = 0; i < 90; i++) { x.fillStyle = R() < 0.2 ? '#fff3b0' : '#c9d8ff'; x.fillRect(Math.floor(R() * W), Math.floor(R() * 170), 1, 1); }
    // moon / sun
    if (!warm) {
      const mx = 520, my = 62;
      for (let yy = -16; yy <= 16; yy++) for (let xx = -16; xx <= 16; xx++) {
        const d = Math.hypot(xx, yy);
        if (d < 15.5) { x.fillStyle = Math.hypot(xx + 5, yy - 3) < 4 || Math.hypot(xx - 6, yy + 6) < 3 ? '#d8deea' : '#f4f2e6'; x.fillRect(mx + xx, my + yy, 1, 1); }
        else if (d < 22 && (xx + yy) % 2 === 0) { x.fillStyle = 'rgba(244,242,230,0.12)'; x.fillRect(mx + xx, my + yy, 1, 1); }
      }
    } else {
      const mx = 320, my = 236;
      for (let yy = -30; yy <= 0; yy++) for (let xx = -30; xx <= 30; xx++) if (Math.hypot(xx, yy) < 29) { x.fillStyle = '#ffe4a0'; x.fillRect(mx + xx, my + yy, 1, 1); }
    }
    // far skyline
    const layer = (base, hmin, hmax, col, winCol, lit) => {
      let X = -10;
      while (X < W) {
        const w = 18 + Math.floor(R() * 34), h = hmin + Math.floor(R() * (hmax - hmin));
        x.fillStyle = col; x.fillRect(X, base - h, w, h + 200);
        // roof snow
        x.fillStyle = warm ? '#f8e6d0' : '#c9d8ff'; x.fillRect(X, base - h, w, 2);
        if (R() < 0.3) { x.fillStyle = col; x.fillRect(X + 4, base - h - 8, 3, 8); }
        for (let wy = base - h + 6; wy < base - 6; wy += 7) for (let wx = X + 3; wx < X + w - 4; wx += 6) {
          if (R() < lit) { x.fillStyle = winCol; x.fillRect(wx, wy, 3, 3); }
        }
        X += w + Math.floor(R() * 4);
      }
    };
    layer(250, 40, 110, warm ? '#4a3048' : '#151b3a', warm ? '#ffd27a' : '#2a3560', warm ? 0.5 : 0.25);
    layer(290, 30, 80, warm ? '#3a2438' : '#10142c', warm ? '#ffcf7a' : '#ffcf7a', warm ? 0.45 : 0.12);
    // snowy ground
    x.fillStyle = warm ? '#f8e6d0' : '#c9d8ff'; x.fillRect(0, 290, W, 70);
    x.fillStyle = warm ? '#e8c8b0' : '#a9bdd8'; for (let i = 0; i < 120; i++) x.fillRect(Math.floor(R() * W), 292 + Math.floor(R() * 66), 2 + Math.floor(R() * 6), 1);
    x.fillStyle = warm ? '#ffffff' : '#f4f8ff'; x.fillRect(0, 290, W, 2);
  }
  update(dt) {
    this.t += dt;
    for (const s of this.snow) { s.y += (10 + s.z * 20) * dt; s.x += Math.sin(this.t + s.ph) * 6 * dt * s.z; if (s.y > H) { s.y = -2; s.x = rr(0, W); } }
  }
  draw(c) {
    c.drawImage(this.c, 0, 0);
    for (const s of this.snow) { c.globalAlpha = 0.4 + s.z * 0.6; c.fillStyle = this.warm ? '#fff3e0' : '#ffffff'; const z = s.z > 0.8 ? 2 : 1; c.fillRect(Math.round(s.x), Math.round(s.y), z, z); }
    c.globalAlpha = 1;
  }
}

function drawLogo(c, x, y, t) {
  // logo: two lines, chunky outline, frost on top
  const line1 = 'RIGUN', line2 = 'ADVENTURE';
  const draw = (s, yy, size, col) => {
    c.font = `${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'top';
    c.fillStyle = '#0e1024';
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 3; dy++) c.fillText(s, x + dx, yy + dy);
    c.fillStyle = '#5c79b8'; c.fillText(s, x, yy + 2);
    c.fillStyle = col; c.fillText(s, x, yy);
  };
  draw(line1, y, 48, '#f4f8ff');
  draw(line2, y + 46, 24, '#ffd166');
  // icicles hanging from RIGUN
  c.fillStyle = '#c4ecfb';
  const w = measure(c, line1, 48);
  for (let i = 0; i < 9; i++) {
    const ix = Math.round(x - w / 2 + 10 + i * (w - 20) / 8), len = 3 + ((i * 7) % 5);
    c.fillRect(ix, y + 44, 2, len); c.fillRect(ix, y + 44 + len, 1, 2);
  }
  text(c, T('subtitle'), x, y + 78, { align: 'center', color: '#c9d8ff', size: 12 });
}

// ---------------------------------------------------------------- title
class Title {
  constructor() {
    this.bd = new Backdrop(7);
    this.t = 0;
    this.build();
    Audio_.playMusic('title');
    this.rx = 120;
  }
  build() {
    const d = Save.d;
    const hasProgress = d.unlocked > 1 || Object.keys(d.cleared).length;
    this.menu = new Menu([
      { label: () => (hasProgress ? T('continue') : T('newGame')), action: () => this.start(hasProgress) },
      { label: () => T('newGame'), hidden: !hasProgress, action: () => this.confirmNew() },
      { label: () => T('stageSelect'), hidden: !hasProgress, action: () => Game.push(new StageSelect()) },
      { label: () => T('options'), action: () => Game.push(new Options()) },
      { label: () => T('credits'), action: () => Game.set(new Credits(false)) },
    ]);
  }
  start(cont) {
    if (!cont) { Game.set(new Story(() => Game.set(new Play(0)))); return; }
    const d = Save.d;
    const next = Math.min(d.unlocked, LEVELS.length) - 1;
    Game.set(new Play(next));
  }
  confirmNew() {
    Game.push(new Confirm(T('confirmNew'), () => { Save.reset(); Game.set(new Story(() => Game.set(new Play(0)))); }));
  }
  update(dt) {
    this.t += dt; this.bd.update(dt);
    this.menu.update(dt);
  }
  draw(c) {
    this.bd.draw(c);
    drawLogo(c, W / 2, 34, this.t);
    // Rigun stands in the snow, shivering
    const im = IMG.rigun_front_l;
    if (im) {
      const sh = Math.floor(this.t * 20) % 2 ? 1 : 0;
      c.fillStyle = 'rgba(30,40,80,0.35)'; c.beginPath(); c.ellipse(150, 318, 26, 6, 0, 0, 7); c.fill();
      c.drawImage(im, Math.round(150 - im.width / 2 + sh), 318 - im.height + 2);
      // breath
      const bt = this.t % 2.2;
      if (bt < 1) { c.globalAlpha = 0.5 * (1 - bt); c.fillStyle = '#ffffff'; c.fillRect(Math.round(156 + bt * 14), Math.round(262 - bt * 10), 3 + Math.round(bt * 4), 2 + Math.round(bt * 3)); c.globalAlpha = 1; }
    }
    // Donggyu peeks from behind a building
    const dg = IMG.dg_head;
    if (dg) {
      const peek = Math.max(0, Math.sin(this.t * 0.6)) ;
      const k = clamp((peek - 0.6) / 0.4, 0, 1);
      c.save(); c.beginPath(); c.rect(560, 180, 80, 112); c.clip();
      c.drawImage(dg, Math.round(640 - dg.width * 0.55 * k), 200);
      c.restore();
    }
    // menu
    panel(c, W / 2 - 80, 190, 160, 116, { fill: 'rgba(22,28,62,0.92)' });
    this.menu.draw(c, W / 2 - 50, 206, { lh: 19 });
    text(c, T('controlsHint'), W / 2, H - 18, { align: 'center', small: true, size: 10, color: '#8f9fcf' });
    text(c, 'v1.0', W - 8, H - 14, { align: 'right', small: true, size: 10, color: '#5a6488' });
    if (Save.d.beaten) text(c, `${T('fishTotal')} ${Save.totalFish()}/${TOTAL_FISH}`, 8, H - 14, { small: true, size: 10, color: '#ffd166' });
  }
}

class Confirm {
  constructor(msg, yes) {
    this.msg = msg; this.overlay = true;
    this.menu = new Menu([
      { label: () => T('no'), action: () => Game.pop() },
      { label: () => T('yes'), action: () => { Game.pop(); yes(); } },
    ], { back: () => Game.pop() });
  }
  update(dt) { this.menu.update(dt); }
  draw(c) {
    c.fillStyle = 'rgba(8,10,28,0.7)'; c.fillRect(0, 0, W, H);
    panel(c, W / 2 - 150, 120, 300, 110);
    const lines = wrap(c, this.msg, 270);
    lines.forEach((l, i) => text(c, l, W / 2, 136 + i * 16, { align: 'center' }));
    this.menu.draw(c, W / 2 - 20, 186, { lh: 18 });
  }
}

// ---------------------------------------------------------------- options
class Options {
  constructor() {
    this.overlay = true;
    const s = Save.d.settings;
    const vol = (k) => ({
      label: () => `${T(k)}   ${'■'.repeat(Math.round(s[k] * 10))}${'□'.repeat(10 - Math.round(s[k] * 10))}`,
      adjust: (d) => { s[k] = clamp(Math.round(s[k] * 10 + d) / 10, 0, 1); Audio_.applyVolumes(); Save.write(); if (k === 'sfx') Audio_.sfx('pickup'); },
    });
    this.menu = new Menu([
      vol('music'), vol('sfx'),
      { label: () => `${T('language')}   ${s.lang === 'ko' ? '한국어' : 'English'}`, adjust: () => { s.lang = s.lang === 'ko' ? 'en' : 'ko'; Save.write(); } },
      { label: () => `${T('screenShake')}   ${s.shake ? T('on') : T('off')}`, adjust: () => { s.shake = !s.shake; Save.write(); } },
      { label: () => `${T('speedTimer')}   ${s.timer ? T('on') : T('off')}`, adjust: () => { s.timer = !s.timer; Save.write(); } },
      { label: () => T('fullscreen'), action: () => toggleFullscreen() },
      { label: () => T('back'), action: () => Game.pop() },
    ], { back: () => Game.pop(), noDashSelect: true });
  }
  update(dt) { if (Input.pressed('pause')) { Game.pop(); return; } this.menu.update(dt); }
  draw(c) {
    c.fillStyle = 'rgba(8,10,28,0.78)'; c.fillRect(0, 0, W, H);
    panel(c, W / 2 - 150, 70, 300, 200);
    text(c, T('options'), W / 2, 84, { align: 'center', color: '#fff3b0' });
    this.menu.draw(c, W / 2 - 110, 112, { lh: 20 });
    text(c, T('optionsHint'), W / 2, 280, { align: 'center', small: true, size: 10, color: '#8f9fcf' });
  }
}
function toggleFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement) (el.requestFullscreen || el.webkitRequestFullscreen || (() => { })).call(el);
  else (document.exitFullscreen || document.webkitExitFullscreen || (() => { })).call(document);
}

// ---------------------------------------------------------------- stage select
class StageSelect {
  constructor() {
    this.overlay = true;
    const d = Save.d;
    this.menu = new Menu([
      ...LEVELS.map((L, i) => ({
        label: () => {
          const ok = i < d.unlocked;
          if (!ok) return `${i + 1}. ???`;
          const best = d.best[L.id] ? '  ' + fmtTime(d.best[L.id]) : '';
          return `${i + 1}. ${T(L.name)}${best}`;
        },
        disabled: i >= d.unlocked,
        action: () => { Game.set(new Play(i)); },
      })),
      { label: () => T('back'), action: () => Game.pop() },
    ], { back: () => Game.pop() });
  }
  update(dt) { this.menu.update(dt); }
  draw(c) {
    c.fillStyle = 'rgba(8,10,28,0.78)'; c.fillRect(0, 0, W, H);
    panel(c, W / 2 - 170, 80, 340, 180);
    text(c, T('stageSelect'), W / 2, 94, { align: 'center', color: '#fff3b0' });
    this.menu.draw(c, W / 2 - 130, 122, { lh: 22 });
    const i = this.menu.i;
    if (i < LEVELS.length && i < Save.d.unlocked) {
      const L = LEVELS[i];
      const n = Save.fishCount(L.id), tot = countFish(L);
      if (tot) { c.drawImage(SPR.fish, W / 2 + 92, 236); text(c, `${n}/${tot}`, W / 2 + 110, 233, { color: '#ffd166' }); }
    }
  }
}
function countFish(L) { return L.map.join('').split('F').length - 1; }

// ---------------------------------------------------------------- story
class Story {
  constructor(done) {
    this.done = done;
    this.bd = new Backdrop(11);
    this.i = 0; this.t = 0; this.chars = 0;
    this.pages = [
      { k: 'story1', art: 'town' },
      { k: 'story2', art: 'boiler' },
      { k: 'story3', art: 'rigun' },
      { k: 'story4', art: 'dg' },
      { k: 'story5', art: 'rigunBack' },
    ];
    Audio_.playMusic('title');
  }
  update(dt) {
    this.t += dt; this.bd.update(dt);
    const s = T(this.pages[this.i].k);
    if (this.chars < s.length) { const b = Math.floor(this.chars); this.chars += dt * 30; if (Math.floor(this.chars) !== b) Audio_.sfx('blip', 0.05); }
    if (Input.pressed('pause')) { this.done(); return; }
    if (Input.pressed('ok') || Input.pressed('dash')) {
      if (this.chars < s.length) this.chars = s.length;
      else { this.i++; this.chars = 0; this.t = 0; Audio_.sfx('menu'); if (this.i >= this.pages.length) this.done(); }
    }
  }
  draw(c) {
    const P = this.pages[this.i];
    if (!P) return;
    this.bd.draw(c);
    const a = Math.min(1, this.t * 2);
    c.globalAlpha = a;
    // art in a framed window
    const fx = 150, fy = 28, fw = 340, fh = 220;
    panel(c, fx - 4, fy - 4, fw + 8, fh + 8, { fill: '#0e1024' });
    c.save(); c.beginPath(); c.rect(fx, fy, fw, fh); c.clip();
    c.drawImage(this.bd.c, 120, 100, fw, fh, fx, fy, fw, fh);
    const cx = fx + fw / 2, by = fy + fh - 16;
    if (P.art === 'town') {
      for (let i = 0; i < 40; i++) { c.fillStyle = '#ffffff'; c.fillRect(fx + ((i * 97 + this.t * 20 * (1 + i % 3)) % fw), fy + ((i * 53 + this.t * 30 * (1 + i % 2)) % fh), 1, 1); }
      text(c, '-12°C', fx + fw - 12, fy + 10, { align: 'right', color: '#c4ecfb', size: 24, outline: 1 });
    } else if (P.art === 'boiler') {
      c.fillStyle = '#2a2d3c'; c.fillRect(fx, fy, fw, fh);
      c.fillStyle = '#3b3f52'; c.fillRect(fx, by - 10, fw, 40);
      drawBoiler(c, cx, by, false, this.t);
      // the switch clicking off
      const k = Math.min(1, this.t * 1.5);
      text(c, k < 1 ? '' : T('click'), cx + 46, by - 70, { color: '#ffd166', size: 12, outline: 1 });
    } else if (P.art === 'rigun') {
      const im = IMG.rigun_front_l;
      const sh = Math.floor(this.t * 22) % 2;
      c.drawImage(im, Math.round(cx - im.width / 2 + sh), by - im.height + 8);
      text(c, T('brrr'), cx + 56, by - 92, { color: '#c4ecfb', size: 12, outline: 1 });
    } else if (P.art === 'dg') {
      const im = IMG.dg_full || IMG.dg_head;
      const b = Math.round(Math.sin(this.t * 3) * 2);
      c.drawImage(IMG.dg_head, Math.round(cx - IMG.dg_head.width / 2), by - 120 + b);
      c.drawImage(IMG.dg_fist, Math.round(cx - 100), by - 64 + Math.round(Math.sin(this.t * 3 + 1) * 3));
      c.drawImage(IMG.dg_finger, Math.round(cx + 60), by - 70 + Math.round(Math.sin(this.t * 3 + 2) * 3));
      text(c, T('kkk'), cx + 50, by - 128, { color: '#fff3b0', size: 12, outline: 1 });
    } else if (P.art === 'rigunBack') {
      const im = IMG.rigun_back_l;
      const walk = Math.abs(Math.sin(this.t * 4)) * 2;
      c.drawImage(im, Math.round(cx - im.width / 2), Math.round(by - im.height + 8 - walk));
    }
    c.restore();
    // caption
    const s = T(P.k).slice(0, Math.floor(this.chars));
    const lines = wrap(c, s, 440);
    lines.forEach((l, i) => text(c, l, W / 2, 270 + i * 18, { align: 'center', outline: 1 }));
    c.globalAlpha = 1;
    text(c, T('skip'), W - 10, H - 16, { align: 'right', small: true, size: 10, color: '#8f9fcf' });
    for (let i = 0; i < this.pages.length; i++) { c.fillStyle = i === this.i ? '#ffd166' : '#3a4670'; c.fillRect(W / 2 - this.pages.length * 5 + i * 10, H - 14, 6, 2); }
  }
}

// ---------------------------------------------------------------- results
class Results {
  constructor(play, isBest) {
    this.p = play; this.isBest = isBest; this.t = 0;
    this.bd = new Backdrop(play.si + 20);
    const last = play.si + 1 >= LEVELS.length;
    this.menu = new Menu([
      { label: () => T('nextStage'), action: () => this.next() },
      { label: () => T('retryStage'), action: () => Game.set(new Play(play.si)) },
      { label: () => T('quitTitle'), action: () => Game.set(new Title()) },
    ]);
    this.last = last;
    Audio_.playMusic('title');
  }
  next() {
    const n = this.p.si + 1;
    const L = LEVELS[n];
    if (L && L.preStory) Game.set(new Interlude(L.preStory, () => Game.set(new Play(n))));
    else Game.set(new Play(n));
  }
  update(dt) { this.t += dt; this.bd.update(dt); if (this.t > 0.8) this.menu.update(dt); }
  draw(c) {
    this.bd.draw(c);
    const p = this.p;
    panel(c, W / 2 - 170, 40, 340, 270);
    text(c, T('stageClear'), W / 2, 56, { align: 'center', color: '#a9bdd8' });
    text(c, T(p.def.name), W / 2, 72, { align: 'center', color: '#fff3b0', size: 24, outline: 1 });
    const rows = [
      [T('time'), fmtTime(p.clock) + (this.isBest ? '  ★' + T('best') : '')],
      [T('fishbread'), `${p.fishGot.size} / ${p.fishTotal}`],
      [T('freezes'), String(p.stats.freezes)],
      [T('enemies'), String(p.stats.kills)],
    ];
    rows.forEach(([a, b], i) => {
      const k = clamp((this.t - 0.2 - i * 0.15) * 4, 0, 1);
      c.globalAlpha = k;
      text(c, a, W / 2 - 130, 116 + i * 22, { color: '#c9d8ff' });
      text(c, b, W / 2 + 130, 116 + i * 22, { align: 'right', color: i === 1 && p.fishGot.size === p.fishTotal ? '#ffd166' : '#f4f8ff' });
      c.globalAlpha = 1;
    });
    if (p.fishGot.size === p.fishTotal && p.fishTotal) text(c, T('allFish'), W / 2, 206, { align: 'center', color: '#ffd166', small: true, size: 10 });
    if (this.t > 0.8) this.menu.draw(c, W / 2 - 60, 228, { lh: 20 });
    const im = IMG.rigun_right;
    if (im) c.drawImage(im, W / 2 + 120, 300 - im.height + Math.round(Math.abs(Math.sin(this.t * 6)) * -2));
  }
}

class Interlude {
  constructor(lines, done) {
    this.bd = new Backdrop(31);
    this.done = done;
    this.dlg = new Dialogue(lines.map(([who, k]) => ({ who, text: T(k) })), done);
  }
  update(dt) { this.bd.update(dt); this.dlg.update(dt); if (Input.pressed('pause')) this.done(); }
  draw(c) {
    this.bd.draw(c);
    const im = IMG.rigun_right_l;
    if (im) c.drawImage(im, 120, 292 - im.height);
    this.dlg.draw(c);
  }
}

// ---------------------------------------------------------------- ending
class Ending {
  constructor(play) {
    this.p = play; this.t = 0; this.i = 0; this.chars = 0;
    this.bd = new Backdrop(5, 1);
    this.pages = ['end1', 'end2', 'end3', 'end4'];
    const all = Save.totalFish() >= TOTAL_FISH;
    if (all) this.pages.push('endFish');
    this.all = all;
    Audio_.playMusic('ending');
  }
  update(dt) {
    this.t += dt; this.bd.update(dt);
    const s = T(this.pages[this.i]);
    if (this.chars < s.length) this.chars += dt * 24;
    if (Input.pressed('ok') || Input.pressed('dash')) {
      if (this.chars < s.length) this.chars = s.length;
      else { this.i++; this.chars = 0; Audio_.sfx('menu'); if (this.i >= this.pages.length) Game.set(new Credits(true)); }
    }
  }
  draw(c) {
    this.bd.draw(c);
    // warm windows flicker on across the town
    const im = IMG.rigun_back_l;
    const key = this.pages[this.i];
    if (key === 'endFish') {
      const r = IMG.rigun_right_l, d = IMG.dg_head;
      c.drawImage(r, 200, 292 - r.height);
      c.drawImage(d, 360, 292 - d.height - 10);
      c.drawImage(SPR.fish, 300, 230 + Math.round(Math.sin(this.t * 4) * 2));
      c.drawImage(SPR.fish, 316, 236 + Math.round(Math.sin(this.t * 4 + 1) * 2));
    } else if (im) {
      c.drawImage(im, Math.round(W / 2 - im.width / 2), 300 - im.height);
    }
    // steam rising from chimneys
    for (let i = 0; i < 12; i++) {
      const x = 40 + i * 52, ph = (this.t * 0.4 + i * 0.37) % 1;
      c.globalAlpha = 0.4 * (1 - ph); c.fillStyle = '#ffffff';
      c.fillRect(x + Math.round(Math.sin(ph * 6 + i) * 4), 200 - Math.round(ph * 60), 3 + Math.round(ph * 4), 2 + Math.round(ph * 3));
    }
    c.globalAlpha = 1;
    const s = T(key).slice(0, Math.floor(this.chars));
    panel(c, 60, 300, W - 120, 46, { fill: 'rgba(40,26,50,0.92)' });
    wrap(c, s, W - 150).forEach((l, i) => text(c, l, W / 2, 308 + i * 16, { align: 'center' }));
  }
}

class Credits {
  constructor(afterEnding) {
    this.after = afterEnding; this.t = 0; this.bd = new Backdrop(9, afterEnding ? 1 : 0);
    if (!afterEnding) Audio_.playMusic('title');
    this.lines = [
      ['h', 'RIGUN ADVENTURE'], ['s', T('subtitle')], ['', ''],
      ['t', T('crDesign')], ['', 'Rigun Adventure Team'], ['', ''],
      ['t', T('crChars')], ['', T('crCharsBy')], ['', ''],
      ['t', T('crArt')], ['', T('crArtBy')], ['', ''],
      ['t', T('crMusic')], ['', T('crMusicBy')], ['', ''],
      ['t', T('crFont')], ['', 'Galmuri by Minseo Lee (SIL OFL 1.1)'], ['', ''],
      ['t', T('crThanks')], ['', T('crThanksBy')], ['', ''], ['', ''],
    ];
    if (afterEnding) {
      const d = Save.d;
      let tot = 0; for (const L of LEVELS) tot += d.best[L.id] || 0;
      this.lines.push(['t', T('yourRecord')], ['', `${T('fishbread')} ${Save.totalFish()} / ${TOTAL_FISH}`], ['', `${T('bestTotal')} ${fmtTime(tot)}`], ['', ''], ['', ''], ['h', T('theEnd')]);
    }
  }
  update(dt) {
    this.t += dt; this.bd.update(dt);
    const speed = Input.down('ok') || Input.down('dash') ? 90 : 22;
    this.scroll = (this.scroll || 0) + dt * speed;
    if (Input.pressed('pause') || Input.pressed('back') || this.scroll > this.lines.length * 20 + H + 40) Game.set(new Title());
  }
  draw(c) {
    this.bd.draw(c);
    c.fillStyle = 'rgba(8,10,28,0.45)'; c.fillRect(0, 0, W, H);
    this.lines.forEach(([k, s], i) => {
      const y = H + 10 + i * 20 - this.scroll;
      if (y < -30 || y > H + 10) return;
      if (k === 'h') text(c, s, W / 2, y, { align: 'center', size: 24, color: '#ffd166', outline: 1 });
      else if (k === 't') text(c, s, W / 2, y, { align: 'center', color: '#a9bdd8', small: true, size: 10 });
      else text(c, s, W / 2, y, { align: 'center', color: k === 's' ? '#c9d8ff' : '#f4f8ff' });
    });
    const im = IMG.rigun_front;
    if (im) c.drawImage(im, W - 60, H - im.height - 8 + (Math.floor(this.t * 20) % 2));
  }
}
