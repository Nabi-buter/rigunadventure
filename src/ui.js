'use strict';
// ---------------------------------------------------------------------------
// UI helpers: pixel text, panels, dialogue box, menus.
// ---------------------------------------------------------------------------
const FONT = 'Galmuri11';
const FONT_S = 'Galmuri9';

function text(c, str, x, y, o = {}) {
  const size = o.size || 12;
  c.font = `${size}px ${o.small ? FONT_S : FONT}`;
  c.textBaseline = 'top';
  c.textAlign = o.align || 'left';
  x = Math.round(x); y = Math.round(y);
  if (o.shadow !== false) {
    c.fillStyle = o.shadowColor || 'rgba(14,16,34,0.85)';
    if (o.outline) {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) c.fillText(str, x + dx * (o.outline), y + dy * (o.outline));
    }
    c.fillText(str, x, y + (o.outline ? o.outline + 1 : 1));
  }
  c.fillStyle = o.color || '#f4f8ff';
  c.fillText(str, x, y);
  return c.measureText(str).width;
}
function measure(c, str, size = 12, small) { c.font = `${size}px ${small ? FONT_S : FONT}`; return c.measureText(str).width; }

function wrap(c, str, maxW, size = 12) {
  c.font = `${size}px ${FONT}`;
  const out = [];
  for (const para of str.split('\n')) {
    let line = '';
    // Korean wraps per character cluster; keep words together where spaces exist
    const tokens = para.split(/(\s+)/);
    for (const tk of tokens) {
      const test = line + tk;
      if (c.measureText(test).width > maxW && line.trim()) {
        out.push(line.trimEnd());
        line = tk.trimStart();
        while (c.measureText(line).width > maxW) {
          let i = line.length;
          while (i > 1 && c.measureText(line.slice(0, i)).width > maxW) i--;
          out.push(line.slice(0, i)); line = line.slice(i);
        }
      } else line = test;
    }
    out.push(line);
  }
  return out;
}

// 9-slice-ish frame drawn with rects (crisp at any size)
function panel(c, x, y, w, h, o = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  c.fillStyle = '#0e1024'; c.fillRect(x + 1, y, w - 2, h); c.fillRect(x, y + 1, w, h - 2);
  c.fillStyle = o.fill || '#1d2445'; c.fillRect(x + 2, y + 2, w - 4, h - 4);
  c.fillStyle = o.edge || '#c9d8ff'; c.fillRect(x + 2, y + 1, w - 4, 1); c.fillRect(x + 1, y + 2, 1, h - 4);
  c.fillStyle = o.edge2 || '#6a78b0'; c.fillRect(x + 2, y + h - 2, w - 4, 1); c.fillRect(x + w - 2, y + 2, 1, h - 4);
  if (o.snow !== false) {
    // snow sitting on the frame
    c.fillStyle = '#f4f8ff';
    c.fillRect(x + 3, y - 1, w - 6, 2);
    for (let i = 4; i < w - 6; i += 7) { const hh = (Math.sin(i * 12.9898 + w) * 43758.5453 % 1 + 1) % 1; c.fillRect(x + i, y - 2, 3 + Math.floor(hh * 4), 1); }
    c.fillStyle = '#a9bdd8'; c.fillRect(x + 3, y + 1, w - 6, 1);
  }
}

// ---------------------------------------------------------------- dialogue
class Dialogue {
  constructor(lines, onDone) {
    this.lines = lines; this.i = 0; this.shown = 0; this.onDone = onDone; this.t = 0; this.done = false;
  }
  get line() { return this.lines[this.i]; }
  update(dt) {
    this.t += dt;
    const L = this.line;
    if (!L) return;
    const full = L.text.length;
    if (this.shown < full) {
      const before = Math.floor(this.shown);
      this.shown = Math.min(full, this.shown + dt * (L.speed || 42));
      if (Math.floor(this.shown) !== before && L.text[Math.floor(this.shown) - 1] !== ' ') Audio_.sfx(L.who === 'dg' ? 'blipDg' : 'blip', 0.04);
    }
    if (Input.pressed('ok') || Input.pressed('dash')) {
      if (this.shown < full) this.shown = full;
      else {
        this.i++; this.shown = 0;
        Audio_.sfx('menu');
        if (this.i >= this.lines.length) { this.done = true; if (this.onDone) this.onDone(); }
      }
    }
  }
  draw(c) {
    const L = this.line;
    if (!L) return;
    const bx = 70, by = H - 92, bw = W - 140, bh = 78;
    panel(c, bx, by, bw, bh);
    let tx = bx + 14;
    const portrait = L.who === 'rigun' ? 'rigun_front_l' : L.who === 'dg' ? 'dg_head' : null;
    if (portrait && IMG[portrait]) {
      const im = IMG[portrait];
      c.fillStyle = '#121734'; c.fillRect(bx + 8, by + 8, 62, 62);
      c.save(); c.beginPath(); c.rect(bx + 8, by + 8, 62, 62); c.clip();
      const bounce = (L.who === 'dg' && this.shown < L.text.length) ? Math.round(Math.sin(this.t * 30)) : 0;
      if (L.who === 'rigun') c.drawImage(im, 0, 0, im.width, 62, Math.round(bx + 39 - im.width / 2), by + 9 + bounce, im.width, 62);
      else c.drawImage(im, 0, 0, im.width, im.height, bx + 10, by + 8 + bounce, 58, 58 * im.height / im.width);
      c.restore();
      tx = bx + 80;
      const name = L.who === 'rigun' ? T('nameRigun') : T('nameDg');
      panel(c, bx + 6, by - 14, measure(c, name) + 16, 18, { fill: L.who === 'dg' ? '#5c2430' : '#24406a', snow: false });
      text(c, name, bx + 14, by - 11, { color: '#fff3b0' });
    }
    const lines = wrap(c, L.text.slice(0, Math.floor(this.shown)), bx + bw - tx - 14, 12);
    lines.forEach((ln, i) => text(c, ln, tx, by + 12 + i * 17));
    if (this.shown >= L.text.length && Math.floor(this.t * 3) % 2) {
      c.fillStyle = '#fff3b0';
      c.fillRect(bx + bw - 16, by + bh - 12, 6, 2); c.fillRect(bx + bw - 15, by + bh - 10, 4, 1); c.fillRect(bx + bw - 14, by + bh - 9, 2, 1);
    }
  }
}

// ---------------------------------------------------------------- menu
class Menu {
  constructor(items, o = {}) { this.items = items; this.i = 0; this.o = o; this.t = 0; }
  update(dt) {
    this.t += dt;
    const n = this.items.length;
    const vis = (k) => !this.items[k].hidden;
    if (Input.pressed('down')) { do { this.i = (this.i + 1) % n; } while (!vis(this.i)); Audio_.sfx('menu'); }
    if (Input.pressed('up')) { do { this.i = (this.i + n - 1) % n; } while (!vis(this.i)); Audio_.sfx('menu'); }
    const it = this.items[this.i];
    if (it.adjust) {
      if (Input.pressed('left')) { it.adjust(-1); Audio_.sfx('menu'); }
      if (Input.pressed('right')) { it.adjust(1); Audio_.sfx('menu'); }
    }
    if (Input.pressed('ok') || (Input.pressed('dash') && !this.o.noDashSelect)) {
      if (it.disabled) { Audio_.sfx('bump'); return; }
      if (it.action) { Audio_.sfx('select'); it.action(); }
      else if (it.adjust) { it.adjust(1); Audio_.sfx('menu'); }
    }
    if (Input.pressed('back') && this.o.back) { Audio_.sfx('menu'); this.o.back(); }
  }
  draw(c, x, y, o = {}) {
    const lh = o.lh || 20;
    let k = 0;
    this.items.forEach((it, i) => {
      if (it.hidden) return;
      const sel = i === this.i;
      const label = typeof it.label === 'function' ? it.label() : it.label;
      const yy = y + k * lh;
      const col = it.disabled ? '#5a6488' : sel ? '#fff3b0' : '#c9d8ff';
      const w = text(c, label, x + (sel ? 2 : 0), yy, { align: o.align || 'left', color: col, outline: o.outline ? 1 : 0 });
      if (sel) {
        const bx = o.align === 'center' ? x - w / 2 - 14 : x - 14;
        const b = Math.round(Math.sin(this.t * 8));
        c.fillStyle = '#ffd166';
        c.fillRect(bx + b, yy + 3, 2, 7); c.fillRect(bx + 2 + b, yy + 4, 2, 5); c.fillRect(bx + 4 + b, yy + 5, 2, 3);
      }
      k++;
    });
  }
}
