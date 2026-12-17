// plays the boss fight with a simple scripted bot (through the touch-input channel) to check it is beatable
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const srv = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200); fs.createReadStream(f).pipe(res); }).listen(0, async () => {
  const b = await chromium.launch(); const pg = await b.newPage();
  pg.on('pageerror', e => console.log('ERR', e.message));
  await pg.goto(`http://localhost:${srv.address().port}/index.html?stage=3`);
  await pg.waitForTimeout(2000);
  await pg.evaluate(() => { Game.player.x = 38 * 16; Game.player.y = 14 * 16 - 42; Game.camSnap = true; });
  await pg.waitForTimeout(2500);
  for (let i = 0; i < 12; i++) { await pg.keyboard.press('KeyZ'); await pg.waitForTimeout(150); }
  await pg.evaluate(() => {
    window.botLog = { hits: 0, deaths: 0 };
    let lastHp = Game.player.hp, jumpHold = 0;
    setInterval(() => {
      const B = Game.boss, p = Game.player, F = B.fist, act = {};
      if (!B || B.state === 'dead') { Input.touch = {}; return; }
      if (p.hp < lastHp) window.botLog.hits++; lastHp = p.hp;
      const go = (x) => { if (x > p.cx + 6) act.right = true; else if (x < p.cx - 6) act.left = true; };
      const face = (x) => { if (x > p.cx) act.right = true; else act.left = true; };
      const orb = Game.projectiles.find(o => o.constructor.name === 'Orb' && !o.reflected && Math.hypot(o.cx - p.cx, o.cy - p.cy) < 46);
      if (orb) { face(orb.cx); if (p.dashCD === 0 && p.state === 'normal') act.dash = true; }
      else if (F.state === 'stuck') { go(F.x); if (Math.abs(F.x - p.cx) < 44 && p.state === 'normal') { face(F.x); act.dash = true; } }
      else if (B.state === 'dizzy' || B.state === 'taunt') { go(B.hx); if (Math.abs(B.hx - p.cx) < 50 && p.state === 'normal') { face(B.hx); act.dash = true; } }
      else if (B.state === 'sweep' && B.st > 45 && Math.abs(F.x - p.cx) < 70) { act.jump = true; }
      else if (B.state === 'ram' && B.st > 50 && Math.abs(B.hx - p.cx) < 90) { act.jump = true; }
      else if (B.state === 'slam' && B.st > 40) { go(F.x + (p.cx < F.x ? -80 : 80)); }
      else if (Game.projectiles.some(o => o.constructor.name === 'ShockWave' && Math.abs(o.cx - p.cx) < 40)) act.jump = true;
      else go(B.arena.x + 240 + Math.sin(Date.now() / 900) * 120);
      if (act.jump) { jumpHold++; if (jumpHold > 20) { act.jump = false; jumpHold = 0; } } else jumpHold = 0;
      Input.touch = act;
    }, 16);
  });
  for (let s = 0; s < 36; s++) {
    await pg.waitForTimeout(5000);
    const r = await pg.evaluate(() => { const p = Game.player; if (p.hp <= 1 && p.state !== 'dead') p.hp = 3; return [Game.boss.state, Game.boss.hp, Game.boss.phase, window.botLog.hits, Engine.scene.constructor.name]; });
    console.log(s * 5 + 5 + 's', JSON.stringify(r));
    if (r[0] === 'dead' || r[4] !== 'GameScene') break;
  }
  await b.close(); srv.close();
});
