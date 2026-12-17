// =============================================================
//  Engine core: canvas, fixed-step loop, input, text, save data
// =============================================================
'use strict';

const VW = 480, VH = 270, TS = 16;

const Engine = {
  canvas: null, ctx: null, scale: 1,
  scene: null, nextScene: null,
  frame: 0, shake: 0, shakeX: 0, shakeY: 0, hitstop: 0,
  fade: null,
};

// ---------- RNG (seeded, deterministic for art) ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rnd = (a, b) => a + Math.random() * (b - a);
const irnd = (a, b) => Math.floor(rnd(a, b + 1));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const approach = (v, t, d) => v < t ? Math.min(v + d, t) : Math.max(v - d, t);
const ease = { outCubic: t => 1 - Math.pow(1 - t, 3), inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2, outBack: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); } };

// ---------- Save data ----------
const SAVE_KEY = 'rigun_adventure_fantasy_v1';
const Save = {
  data: null,
  defaults() {
    return {
      unlocked: 1, introSeen: false, cleared: false,
      best: {}, // stageIndex -> {time, bung, bungTotal, gold:[bool,bool,bool], deaths, rank}
      settings: { music: 0.7, sfx: 0.8, shake: true, lang: 'ko', assist: false },
    };
  },
  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      this.data = raw ? Object.assign(this.defaults(), JSON.parse(raw)) : this.defaults();
      this.data.settings = Object.assign(this.defaults().settings, this.data.settings);
    } catch (e) { this.data = this.defaults(); }
  },
  write() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { } },
  reset() { const s = this.data.settings; this.data = this.defaults(); this.data.settings = s; this.write(); },
};

// ---------- Input ----------
const KEYMAP = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'],
  jump: ['KeyZ', 'Space', 'KeyK'], dash: ['KeyX', 'KeyJ', 'ShiftLeft'],
  ok: ['Enter', 'KeyZ', 'Space'], back: ['Escape', 'KeyX', 'Backspace'], pause: ['Escape', 'Enter', 'KeyP'],
};
const Input = {
  keys: {}, hits: {}, prev: {}, cur: {}, touch: {}, pad: {}, lastDevice: 'kb', anyPressed: false,
  init() {
    addEventListener('keydown', e => {
      if (e.code === 'F11' || e.code === 'F12' || e.metaKey || e.ctrlKey) return;
      this.keys[e.code] = true; this.hits[e.code] = true; this.lastDevice = 'kb'; e.preventDefault();
      Audio2.unlock();
    });
    addEventListener('keyup', e => { this.keys[e.code] = false; });
    addEventListener('blur', () => { this.keys = {}; });
  },
  poll() {
    this.prev = this.cur;
    const c = {};
    // 'hits' latches taps shorter than one frame so no press is ever lost
    for (const a in KEYMAP) c[a] = KEYMAP[a].some(k => this.keys[k] || this.hits[k]) || !!this.touch[a];
    this.hits = {};
    // gamepad
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const b = i => p.buttons[i] && p.buttons[i].pressed;
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      const g = {
        left: b(14) || ax < -0.4, right: b(15) || ax > 0.4, up: b(12) || ay < -0.5, down: b(13) || ay > 0.5,
        jump: b(0), dash: b(2) || b(1) || b(5) || b(7), ok: b(0), back: b(1), pause: b(9),
      };
      for (const k in g) if (g[k]) { c[k] = true; this.lastDevice = 'pad'; }
    }
    this.cur = c;
    this.anyPressed = Object.keys(c).some(k => c[k] && !this.prev[k]);
  },
  down(a) { return !!this.cur[a]; },
  pressed(a) { return !!this.cur[a] && !this.prev[a]; },
  released(a) { return !this.cur[a] && !!this.prev[a]; },
};

// ---------- Touch controls ----------
const Touch = {
  enabled: false, buttons: [],
  init() {
    const cv = Engine.canvas;
    const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    if (!isTouch) return;
    this.enabled = true;
    const update = (e) => {
      e.preventDefault();
      Audio2.unlock();
      const r = cv.getBoundingClientRect();
      const act = {};
      for (const t of e.touches) {
        const x = (t.clientX - r.left) / r.width * VW, y = (t.clientY - r.top) / r.height * VH;
        for (const b of this.buttons) if (Math.hypot(x - b.x, y - b.y) < b.r + 6) { for (const a of b.acts) act[a] = true; }
        if (!this.buttons.some(b => Math.hypot(x - b.x, y - b.y) < b.r + 6) && e.type === 'touchstart') act.ok = true;
      }
      Input.touch = act;
      Input.lastDevice = 'touch';
    };
    cv.addEventListener('touchstart', update, { passive: false });
    cv.addEventListener('touchmove', update, { passive: false });
    cv.addEventListener('touchend', update, { passive: false });
    cv.addEventListener('touchcancel', update, { passive: false });
    this.buttons = [
      { x: 34, y: 226, r: 19, acts: ['left'], label: '◀' },
      { x: 86, y: 226, r: 19, acts: ['right'], label: '▶' },
      { x: 60, y: 190, r: 15, acts: ['up'], label: '▲' },
      { x: 60, y: 256, r: 12, acts: ['down'], label: '▼' },
      { x: 442, y: 214, r: 22, acts: ['jump', 'ok'], label: 'A' },
      { x: 392, y: 238, r: 18, acts: ['dash'], label: 'B' },
      { x: 456, y: 18, r: 11, acts: ['pause'], label: 'II' },
    ];
  },
  draw(ctx) {
    if (!this.enabled || Input.lastDevice !== 'touch') return;
    ctx.save();
    for (const b of this.buttons) {
      const on = b.acts.some(a => Input.touch[a]);
      ctx.globalAlpha = on ? 0.55 : 0.28;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.9;
      Text.draw(ctx, b.label, b.x, b.y - 6, { color: '#17111a', align: 'center' });
    }
    ctx.restore();
  },
};

// ---------- Pixel text (thresholded Galmuri so it stays crisp) ----------
const Text = {
  cache: new Map(),
  fonts: { 11: '12px Galmuri11', 9: '10px Galmuri9', 22: '24px Galmuri11', 33: '36px Galmuri11' },
  lineH: { 11: 13, 9: 11, 22: 26, 33: 38 },
  render(str, size, color) {
    const key = str + '|' + size + '|' + color;
    let c = this.cache.get(key);
    if (c) return c;
    if (size === 22 || size === 33) {
      const base = this.render(str, 11, color), k = size === 22 ? 2 : 3;
      c = makeCanvas(base.width * k, base.height * k);
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      g.drawImage(base, 0, 0, c.width, c.height);
      this.cache.set(key, c);
      return c;
    }
    const font = this.fonts[size];
    const m = makeCanvas(1, 1).getContext('2d');
    m.font = font;
    const w = Math.ceil(m.measureText(str).width) + 2, h = this.lineH[size] + 3;
    c = makeCanvas(Math.max(1, w), h);
    const x = c.getContext('2d');
    x.font = font; x.textBaseline = 'top'; x.fillStyle = color;
    x.fillText(str, 0, 1); // 1px headroom: some glyphs start above the 'top' line
    const id = x.getImageData(0, 0, c.width, c.height);
    const rgb = hexToRgb(color);
    for (let i = 0; i < id.data.length; i += 4) {
      const a = id.data[i + 3];
      if (a >= 110) { id.data[i] = rgb[0]; id.data[i + 1] = rgb[1]; id.data[i + 2] = rgb[2]; id.data[i + 3] = 255; }
      else id.data[i + 3] = 0;
    }
    x.putImageData(id, 0, 0);
    if (this.cache.size > 1500) this.cache.clear();
    this.cache.set(key, c);
    return c;
  },
  width(str, size = 11) { const k = size === 22 ? 2 : size === 33 ? 3 : 1; return this.render(str, size, '#ffffff').width - 2 * k; },
  // opts: color, size, align, shadow (color), outline (color)
  draw(ctx, str, x, y, o = {}) {
    str = String(str);
    const size = o.size || 11, color = o.color || '#ffffff';
    const img = this.render(str, size, color);
    let dx = Math.round(x), dy = Math.round(y);
    const w = this.width(str, size);
    if (o.align === 'center') dx = Math.round(x - w / 2);
    else if (o.align === 'right') dx = Math.round(x - w);
    if (o.outline) {
      const ol = this.render(str, size, o.outline);
      const k = size === 22 ? 2 : size === 33 ? 3 : 1;
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) ctx.drawImage(ol, dx + ox * k, dy + oy * k);
      if (o.shadow) ctx.drawImage(this.render(str, size, o.shadow), dx, dy + 2);
    } else if (o.shadow) {
      ctx.drawImage(this.render(str, size, o.shadow), dx + 1, dy + 1);
    }
    ctx.drawImage(img, dx, dy);
    return w;
  },
  // simple word wrap (handles Korean by characters)
  wrap(str, maxW, size = 11) {
    const out = [];
    for (const para of str.split('\n')) {
      let line = '';
      const tokens = para.split(/(\s+)/);
      for (const tk of tokens) {
        if (this.width(line + tk, size) <= maxW) { line += tk; continue; }
        if (this.width(tk, size) > maxW) {
          for (const ch of tk) { if (this.width(line + ch, size) > maxW) { out.push(line); line = ''; } line += ch; }
        } else { out.push(line.trimEnd()); line = tk.trimStart(); }
      }
      out.push(line);
    }
    return out;
  },
};

// ---------- Screen transitions (pixel iris / diamond wipe) ----------
const Transition = {
  t: 0, dir: 0, cb: null, speed: 0.045, cx: VW / 2, cy: VH / 2,
  start(cb, cx, cy) { if (this.dir) return; this.dir = 1; this.t = 0; this.cb = cb; this.cx = cx ?? VW / 2; this.cy = cy ?? VH / 2; },
  update() {
    if (!this.dir) return;
    this.t += this.speed * this.dir;
    if (this.dir === 1 && this.t >= 1) { this.t = 1; const cb = this.cb; this.cb = null; cb && cb(); this.dir = -1; this.cx = VW / 2; this.cy = VH / 2; }
    else if (this.dir === -1 && this.t <= 0) { this.t = 0; this.dir = 0; }
  },
  get active() { return this.dir !== 0; },
  draw(ctx) {
    if (!this.t) return;
    // diamond tiles closing
    const S = 16;
    ctx.fillStyle = '#0b0910';
    for (let y = 0; y < VH + S; y += S) for (let x = 0; x < VW + S; x += S) {
      const d = (Math.abs(x - this.cx) + Math.abs(y - this.cy)) / (VW * 0.9);
      const local = clamp(this.t * 2.2 - (this.dir === 1 ? d : 1 - d) * 1.2, 0, 1);
      const r = Math.ceil(local * S * 0.75);
      if (r <= 0) continue;
      ctx.beginPath();
      ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
      ctx.fill();
    }
  },
};

function setScene(s, transition = true, cx, cy) {
  if (transition) Transition.start(() => { Engine.scene = s; s.enter && s.enter(); }, cx, cy);
  else { Engine.scene = s; s.enter && s.enter(); }
}

function addShake(n) { if (Save.data.settings.shake) Engine.shake = Math.max(Engine.shake, n); }

// ---------- Main loop ----------
function resize() {
  // The game renders at VW x VH. It is blitted to the visible canvas at an
  // integer factor (crisp, even pixels) and that canvas is then fitted to the
  // window, so text and sprites never lose rows at fractional window sizes.
  const fit = Math.min(innerWidth / VW, innerHeight / VH);
  const s = Math.floor(fit);
  const exact = s >= 1 && fit - s < 0.08;
  const k = clamp(exact ? s : Math.ceil(fit), 1, 6);
  Engine.scale = fit;
  const cv = Engine.view;
  if (cv.width !== VW * k) { cv.width = VW * k; cv.height = VH * k; }
  Engine.vctx = cv.getContext('2d'); Engine.vctx.imageSmoothingEnabled = false;
  const cssScale = exact ? s : fit;
  cv.style.width = Math.floor(VW * cssScale) + 'px';
  cv.style.height = Math.floor(VH * cssScale) + 'px';
  cv.style.imageRendering = exact ? 'pixelated' : 'auto';
  Engine.k = k;
}

function startEngine(firstScene) {
  Engine.view = document.getElementById('game');
  Engine.canvas = Engine.view; // input/touch use the visible canvas rect
  Engine.buf = makeCanvas(VW, VH);
  Engine.ctx = Engine.buf.getContext('2d');
  Engine.ctx.imageSmoothingEnabled = false;
  addEventListener('resize', resize); resize();
  Input.init(); Touch.init();
  Engine.scene = firstScene; firstScene.enter && firstScene.enter();
  let acc = 0, last = performance.now();
  const STEP = 1000 / 60;
  function tick(now) {
    acc += Math.min(100, now - last); last = now;
    while (acc >= STEP) {
      acc -= STEP;
      Input.poll();
      Engine.frame++;
      if (Engine.hitstop > 0) Engine.hitstop--;
      else if (Engine.scene) Engine.scene.update();
      Transition.update();
      if (Engine.shake > 0) {
        Engine.shakeX = Math.round(rnd(-1, 1) * Engine.shake); Engine.shakeY = Math.round(rnd(-1, 1) * Engine.shake);
        Engine.shake = Math.max(0, Engine.shake - 0.35);
      } else { Engine.shakeX = Engine.shakeY = 0; }
    }
    const ctx = Engine.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (Engine.scene) Engine.scene.draw(ctx);
    Transition.draw(ctx);
    Touch.draw(ctx);
    Engine.vctx.drawImage(Engine.buf, 0, 0, VW * Engine.k, VH * Engine.k);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
