// random-input stress test: node tools/monkey.js <stage> <seconds>
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const srv = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200); fs.createReadStream(f).pipe(res); }).listen(0, async () => {
  const [, , stage, secs] = process.argv;
  const b = await chromium.launch(); const pg = await b.newPage();
  let errs = 0;
  pg.on('pageerror', e => { errs++; if (errs < 5) console.log('ERR', e.message, e.stack.split('\n').slice(0, 3).join(' | ')); });
  await pg.goto(`http://localhost:${srv.address().port}/index.html?stage=${stage}`);
  await pg.waitForTimeout(2000);
  const keys = ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'KeyZ', 'KeyZ', 'KeyX', 'ArrowDown', 'ArrowUp'];
  const end = Date.now() + (+secs) * 1000; let n = 0;
  while (Date.now() < end) {
    const k = keys[Math.floor(Math.random() * keys.length)];
    await pg.keyboard.down(k); await pg.waitForTimeout(50 + Math.random() * 400); await pg.keyboard.up(k);
    if (++n % 20 === 0) {
      const st = await pg.evaluate(() => { const p = Game.player; if (Game.boss && Game.boss.state === 'wait') { p.x = Game.boss.arena.x + 100; } if (p.hp <= 1) p.hp = 3; return [Math.round(p.x / 16), Math.round(p.y / 16), p.state, p.hp, Game.stats.gems, Game.boss ? Game.boss.state + ':' + Game.boss.hp : '', isNaN(p.x + p.y) ? 'NaN!' : '']; });
      console.log(JSON.stringify(st));
    }
  }
  console.log('errors', errs);
  await b.close(); srv.close();
});
