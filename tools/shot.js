// Headless screenshots: node tools/shot.js <out.png> [js to run after boot] [wait ms]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const out = process.argv[2] || 'shot.png';
  const script = process.argv[3] || '';
  const wait = +(process.argv[4] || 1500);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  await p.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await p.waitForFunction(() => window.__game && window.__game.top);
  await p.evaluate(() => {
    window.KEYS = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', dash: 'Space', ok: 'KeyZ', pause: 'Escape' };
    window.hold = (k, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: KEYS[k] }));
    window.step = (n = 1) => { for (let i = 0; i < n; i++) { Input.update(); Game.top.update(1 / 60); Input.endFrame(); } };
    window.tap = (k) => { hold(k, true); step(1); hold(k, false); step(1); };
    window.tp = (tx, ty) => { const pl = Game.top.player; pl.x = tx * 16 + 8; pl.y = ty * 16 + 12; pl.vx = pl.vy = 0; pl.state = 'normal'; };
    window.skipDlg = () => { let n = 0; while (Game.top.dialog && n++ < 50) { tap('ok'); tap('ok'); } step(15); };
    Save.d.settings.lang = 'ko';
  });
  if (script) await p.evaluate(script);
  await p.waitForTimeout(wait);
  await p.screenshot({ path: out });
  if (errs.length) console.log('ERRORS:\n' + errs.join('\n'));
  await b.close();
})();
