'use strict';
// ---------------------------------------------------------------------------
// Core: constants, math, input, save data, text
// ---------------------------------------------------------------------------
const W = 640, H = 360, TS = 16;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const approach = (v, t, d) => (v < t ? Math.min(v + d, t) : Math.max(v - d, t));
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry(Date.now() & 0xffff);
const rr = (a, b) => a + rnd() * (b - a);
const hash2 = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// ---------------------------------------------------------------- input
const Input = (() => {
  const down = {}, pressed = {};
  const map = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Space: 'dash', KeyX: 'dash', KeyJ: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash',
    KeyZ: 'ok', Enter: 'ok', KeyK: 'ok', KeyE: 'ok',
    Escape: 'pause', KeyP: 'pause', Backspace: 'back',
  };
  const touch = { x: 0, y: 0, active: false, dash: false, ok: false };
  let lastDevice = 'key';
  let gpPrev = {};

  window.addEventListener('keydown', (e) => {
    const a = map[e.code];
    if (a) {
      if (!down[a]) pressed[a] = true;
      down[a] = true;
      lastDevice = 'key';
      e.preventDefault();
    }
    Audio_.unlock();
  });
  window.addEventListener('keyup', (e) => {
    const a = map[e.code];
    if (a) { down[a] = false; e.preventDefault(); }
  });
  window.addEventListener('blur', () => { for (const k in down) down[k] = false; });

  function pollGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads && [...pads].find((p) => p && p.connected);
    const now = {};
    if (gp) {
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
      const b = (i) => gp.buttons[i] && gp.buttons[i].pressed;
      now.left = ax < -0.4 || b(14); now.right = ax > 0.4 || b(15);
      now.up = ay < -0.4 || b(12); now.down = ay > 0.4 || b(13);
      now.dash = b(0) || b(2) || b(5) || b(7);
      now.ok = b(0) || b(3);
      now.back = b(1);
      now.pause = b(9) || b(8);
      now.ax = ax; now.ay = ay;
      for (const k of ['left', 'right', 'up', 'down', 'dash', 'ok', 'back', 'pause']) {
        if (now[k] && !gpPrev[k]) { pressed[k] = true; lastDevice = 'pad'; }
      }
    }
    gpPrev = now;
    return now;
  }
  let gp = {};
  return {
    touch,
    update() { gp = pollGamepad(); },
    endFrame() { for (const k in pressed) pressed[k] = false; touch.okP = false; touch.dashP = false; },
    down(a) { return !!(down[a] || gp[a] || (a === 'dash' && touch.dash) || (a === 'ok' && touch.ok)); },
    pressed(a) { return !!(pressed[a] || (a === 'dash' && touch.dashP) || (a === 'ok' && touch.okP)); },
    press(a) { pressed[a] = true; },
    axis() {
      let x = (this.down('right') ? 1 : 0) - (this.down('left') ? 1 : 0);
      let y = (this.down('down') ? 1 : 0) - (this.down('up') ? 1 : 0);
      if (gp.ax !== undefined && (Math.abs(gp.ax) > 0.25 || Math.abs(gp.ay) > 0.25)) { x = gp.ax; y = gp.ay; }
      if (touch.active) { x = touch.x; y = touch.y; }
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      return { x, y };
    },
    get device() { return lastDevice; },
    set device(v) { lastDevice = v; },
  };
})();

// ---------------------------------------------------------------- save
const Save = (() => {
  const KEY = 'rigun_adventure_v2';
  const def = () => ({
    unlocked: 1, cleared: {}, best: {}, fish: {}, beaten: false,
    settings: { music: 0.7, sfx: 0.8, lang: (navigator.language || 'ko').startsWith('ko') ? 'ko' : 'en', shake: true, timer: false },
  });
  let data = def();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      data = Object.assign(def(), d);
      data.settings = Object.assign(def().settings, d.settings || {});
    }
  } catch (e) { /* private mode */ }
  return {
    get d() { return data; },
    write() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { } },
    reset() { const s = data.settings; data = def(); data.settings = s; this.write(); },
    fishCount(stage) { return (data.fish[stage] || []).length; },
    totalFish() { let n = 0; for (const k in data.fish) n += data.fish[k].length; return n; },
  };
})();

function T(key, ...args) {
  const L = Save.d.settings.lang;
  let s = (TEXT[L] && TEXT[L][key]) || TEXT.ko[key] || key;
  args.forEach((a, i) => { s = s.replace('{' + i + '}', a); });
  return s;
}

function fmtTime(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60), c = Math.floor((t * 100) % 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}
