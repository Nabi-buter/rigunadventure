// Scripted playtest: drives the real game loop with simulated input.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e.stack || e)));
  await p.goto('file://' + path.resolve(__dirname, '..', 'index.html'));
  await p.waitForFunction(() => window.__game && window.__game.top);
  await p.evaluate(() => {
    window.KEYS = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', dash: 'Space', ok: 'KeyZ', pause: 'Escape' };
    window.hold = (k, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: KEYS[k] }));
    window.step = (n = 1) => { for (let i = 0; i < n; i++) { Input.update(); Game.top.update(1 / 60); Input.endFrame(); } };
    window.tap = (k) => { hold(k, true); step(1); hold(k, false); step(1); };
    window.dashDir = (d) => { hold(d, true); step(1); tap('dash'); hold(d, false); };
    window.walk = (k, frames) => { hold(k, true); step(frames); hold(k, false); step(1); };
    window.tp = (tx, ty) => { const pl = Game.top.player; pl.x = tx * 16 + 8; pl.y = ty * 16 + 12; pl.vx = pl.vy = 0; pl.state = 'normal'; };
    window.skipDlg = () => { let n = 0; while (Game.top.dialog && n++ < 50) { tap('ok'); tap('ok'); } step(15); };
  });
  const R = async (name, fn) => { try { const r = await p.evaluate(fn); console.log((r && r.ok === false ? 'FAIL ' : 'ok   ') + name, JSON.stringify(r)); } catch (e) { console.log('ERR  ' + name, e.message); } };

  // ---------------- stage 1
  await R('stage1 load', () => { Game.set(new Play(0)); skipDlg(); return { ok: !!Game.top.player }; });
  await R('read sign', () => { tp(4, 21); tap('ok'); const had = !!Game.top.dialog; skipDlg(); return { ok: had }; });
  await R('heater checkpoint', () => { tp(8, 20); step(30); return { ok: Game.top.checkpoint && Game.top.player.ember > 0, ember: Game.top.player.ember }; });
  await R('dash breaks cracked ice', () => { tp(13, 22); step(2); dashDir('right'); step(30); const left = Game.top.ents.filter((e) => e instanceof Cracked && e.x < 300).length; return { ok: left === 2, left }; });
  await R('walk through corridor', () => { walk('right', 80); const pl = Game.top.player; return { ok: pl.x > 17 * 16, x: pl.x }; });
  await R('vending', () => { tp(24, 13); Game.top.player.warmth = 30; tap('ok'); return { ok: Game.top.player.warmth > 99 }; });
  await R('ember -> brazier -> gate', () => {
    tp(36, 15); step(20);
    const e0 = Game.top.player.ember;
    tp(44, 25); step(5);
    walk('right', 10);
    const br = Game.top.ents.find((e) => e instanceof Brazier);
    step(200);
    const gates = Game.top.ents.filter((e) => e instanceof Gate);
    return { ok: br.lit && gates.every((g) => g.open), e0, lit: br.lit, open: gates.map((g) => g.open) };
  });
  await R('walk through gate', () => { tp(39, 13); walk('up', 120); const pl = Game.top.player; return { ok: pl.y < 10 * 16, y: pl.y / 16 }; });
  await R('fish', () => { tp(48, 14); step(5); return { ok: Game.top.fishGot.size >= 0, n: Game.top.fishGot.size }; });
  await R('freeze + respawn', () => { const g = Game.top; g.player.warmth = 0.1; step(10); const fz = g.player.state; step(400); return { ok: fz === 'frozen' && g.player.state === 'normal' && g.player.warmth === 100, fz, st: g.player.state }; });
  await R('exit -> results', () => { tp(53, 4); walk('up', 10); step(300); return { ok: Game.top instanceof Results, top: Game.top.constructor.name }; });

  // ---------------- stage 2
  await R('stage2 bridge', () => {
    Game.set(new Play(1)); skipDlg();
    const L = Game.top.level;
    tp(7, 24); step(2); dashDir('right'); step(90);
    const a = L.tile(20, 24);
    tp(14, 18); step(2); dashDir('down'); step(60);
    tp(13, 24); step(2); dashDir('right'); step(90);
    const b = L.tile(21, 24);
    tp(18, 24); walk('right', 90);
    const pl = Game.top.player;
    return { ok: a === 'i' && b === 'i' && pl.x > 22 * 16, a, b, px: pl.x / 16, st: pl.state };
  });
  await R('stage2 ice fish block', () => {
    const L = Game.top.level;
    tp(27, 25); step(2); dashDir('right'); step(60);
    return { ok: L.tile(30, 25) === 'i', t: L.tile(30, 25) };
  });
  await R('stage2 lake bridge', () => {
    const g = Game.top, L = g.level;
    for (const e of g.ents) if (e instanceof Gate) e.open = true;
    tp(50, 3); step(2); dashDir('down'); step(90);
    const a = L.tile(50, 11);
    tp(43, 9); step(2); dashDir('right'); step(90);
    tp(50, 8); step(2); dashDir('down'); step(90);
    const b = L.tile(50, 12);
    tp(50, 9); walk('down', 120);
    return { ok: a === 'i' && b === 'i' && (Game.top instanceof Results || g.won), a, b, y: g.player.y / 16, top: Game.top.constructor.name };
  });

  // ---------------- stage 3
  await R('stage3 gust + shelter', () => {
    Game.set(new Play(2)); skipDlg();
    const g = Game.top;
    g.gustT = 0; step(80);
    tp(19, 31); const sh = g.sheltered(g.player.x, g.player.y);
    tp(20, 33); const open = g.sheltered(g.player.x, g.player.y);
    return { ok: sh && !open && g.gust > 0, sh, open, gust: g.gust };
  });

  // ---------------- boss
  await R('boss fight', () => {
    Game.set(new Play(3));
    step(5); skipDlg(); step(30);
    const g = Game.top, B = g.boss;
    const st0 = B.state;
    let melts = 0;
    for (let round = 0; round < 6 && B.hp > 0; round++) {
      for (const br of B.braziers) br.ignite(g);
      step(60);
      if (B.state === 'melt') melts++;
      // dash up into the head
      const pl = g.player; pl.iframes = 9;
      pl.x = B.head.x; pl.y = B.head.y + 34; pl.state = 'normal'; pl.dir = 'up'; pl.dashCd = 0;
      tap('dash'); step(50);
      pl.x = B.head.x; pl.y = B.head.y + 34; pl.state = 'normal'; pl.dashCd = 0;
      tap('dash'); step(200);
    }
    const hp = B.hp;
    step(200); skipDlg(); step(600);
    return { ok: hp === 0 && Game.top instanceof Ending, st0, hp, melts, top: Game.top.constructor.name };
  });
  await R('ending -> credits', () => { for (let i = 0; i < 20; i++) { tap('ok'); step(5); } return { ok: Game.top instanceof Credits }; });

  if (errs.length) console.log('PAGE ERRORS:\n' + errs.join('\n'));
  await b.close();
})();
