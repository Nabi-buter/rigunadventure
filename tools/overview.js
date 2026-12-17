// renders a whole level to one PNG (scaled 1x): node tools/overview.js <stage> <out.png>
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(root, p); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200); fs.createReadStream(f).pipe(res);
}).listen(0, async () => {
  const [, , lvl, out] = process.argv;
  const b = await chromium.launch(); const pg = await b.newPage();
  pg.on('pageerror', e => console.log('ERR', e.message));
  await pg.goto(`http://localhost:${srv.address().port}/index.html?stage=${lvl}`);
  await pg.waitForTimeout(1500);
  const url = await pg.evaluate(() => {
    const lv = Game.level; const c = document.createElement('canvas'); c.width = lv.pw; c.height = lv.ph;
    const ctx = c.getContext('2d');
    Game.cutscene = true;
    for (let x = 0; x < lv.pw; x += VW) for (let y = 0; y < lv.ph; y += VH) {
      const cx = Math.min(x, lv.pw - VW), cy = Math.min(y, Math.max(0, lv.ph - VH));
      Game.camX = cx; Game.camY = cy;
      const t = document.createElement('canvas'); t.width = VW; t.height = VH; const g = t.getContext('2d'); g.imageSmoothingEnabled = false;
      Engine.shakeX = Engine.shakeY = 0;
      Game.draw(g);
      ctx.drawImage(t, cx, cy);
    }
    ctx.fillStyle = '#fff'; for (let x = 0; x < lv.pw; x += 160) { ctx.fillRect(x, 0, 1, 8); }
    return c.toDataURL();
  });
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  await b.close(); srv.close();
});
