'use strict';
// ---------------------------------------------------------------------------
// Boot, main loop, scene stack, screen scaling, touch controls.
// ---------------------------------------------------------------------------
const TOTAL_FISH = LEVELS.reduce((n, L) => n + countFish(L), 0);

const Game = {
  stack: [],
  set(s) { this.stack = [s]; },
  push(s) { this.stack.push(s); },
  pop() { this.stack.pop(); },
  get top() { return this.stack[this.stack.length - 1]; },
};

class Boot {
  constructor() { this.t = 0; this.bd = new Backdrop(7); }
  update(dt) {
    this.t += dt; this.bd.update(dt);
    if (Input.pressed('ok') || Input.pressed('dash') || this.clicked) { Audio_.unlock(); Game.set(new Title()); }
  }
  draw(c) {
    this.bd.draw(c);
    drawLogo(c, W / 2, 70, this.t);
    if (Math.floor(this.t * 2) % 2 === 0) text(c, T('pressStart'), W / 2, 240, { align: 'center', color: '#fff3b0', outline: 1 });
  }
}

(function main() {
  const canvas = document.getElementById('game');
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  c.imageSmoothingEnabled = false;

  function fit() {
    const vw = window.innerWidth, vh = window.innerHeight;
    let s = Math.min(vw / W, vh / H);
    if (s >= 1) s = Math.max(1, Math.floor(s * 4) / 4); // prefer clean multiples
    if (s >= 2) s = Math.floor(s);
    canvas.style.width = Math.round(W * s) + 'px';
    canvas.style.height = Math.round(H * s) + 'px';
  }
  window.addEventListener('resize', fit); fit();

  // touch controls (shown only on touch devices)
  const touchUI = document.getElementById('touch');
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    touchUI.style.display = 'block';
    const stick = document.getElementById('stick'), knob = document.getElementById('knob');
    let sid = null, cx = 0, cy = 0;
    stick.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0]; sid = t.identifier;
      const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      Input.touch.active = true; Input.device = 'touch'; Audio_.unlock(); move(t); e.preventDefault();
    }, { passive: false });
    const move = (t) => {
      let dx = (t.clientX - cx) / 40, dy = (t.clientY - cy) / 40;
      const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      Input.touch.x = Math.abs(dx) > 0.2 ? dx : 0; Input.touch.y = Math.abs(dy) > 0.2 ? dy : 0;
      knob.style.transform = `translate(${dx * 30}px, ${dy * 30}px)`;
      // menus use discrete presses
      const now = { up: dy < -0.6, down: dy > 0.6, left: dx < -0.6, right: dx > 0.6 };
      for (const k in now) { if (now[k] && !move.prev[k]) Input.press(k); }
      move.prev = now;
    };
    move.prev = {};
    window.addEventListener('touchmove', (e) => { for (const t of e.changedTouches) if (t.identifier === sid) { move(t); e.preventDefault(); } }, { passive: false });
    window.addEventListener('touchend', (e) => { for (const t of e.changedTouches) if (t.identifier === sid) { sid = null; Input.touch.active = false; Input.touch.x = Input.touch.y = 0; knob.style.transform = ''; move.prev = {}; } });
    const btn = (id, key) => {
      const el = document.getElementById(id);
      el.addEventListener('touchstart', (e) => { Input.touch[key] = true; Input.touch[key + 'P'] = true; Audio_.unlock(); e.preventDefault(); }, { passive: false });
      el.addEventListener('touchend', (e) => { Input.touch[key] = false; e.preventDefault(); }, { passive: false });
    };
    btn('bdash', 'dash'); btn('bok', 'ok');
    document.getElementById('bpause').addEventListener('touchstart', (e) => { Input.press('pause'); e.preventDefault(); }, { passive: false });
  }
  canvas.addEventListener('mousedown', () => { Audio_.unlock(); const b = Game.top; if (b instanceof Boot) b.clicked = true; });

  let last = performance.now(), acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000; last = now;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 5) {
      Input.update();
      const top = Game.top;
      if (top) top.update(STEP);
      Input.endFrame();
      acc -= STEP; n++;
    }
    if (n === 5) acc = 0;
    // draw: underlying scene first if the top one is an overlay
    const st = Game.stack;
    let from = st.length - 1;
    while (from > 0 && st[from].overlay) from--;
    for (let i = from; i < st.length; i++) st[i].draw(c);
  }

  c.fillStyle = '#0b0f26'; c.fillRect(0, 0, W, H);
  const fontsReady = document.fonts ? Promise.all([document.fonts.load(`12px ${FONT}`), document.fonts.load(`10px ${FONT_S}`), document.fonts.load('48px ' + FONT)]).catch(() => { }) : Promise.resolve();
  Promise.all([loadArt(), fontsReady]).then(() => {
    Game.set(new Boot());
    if (window.__autostart) { Audio_.unlock(); window.__autostart(Game); }
    requestAnimationFrame(frame);
  });
  window.__game = Game;
})();
