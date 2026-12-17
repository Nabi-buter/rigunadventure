// usage: node tools/play.js <query> <out.png> [script-json]
// script: [[ms, action, arg], ...] actions: down KEY, up KEY, wait, shot NAME, eval CODE
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(root, p);
  if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  const ext = path.extname(f);
  res.writeHead(200, { 'Content-Type': { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png' }[ext] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0, async () => {
  const port = srv.address().port;
  const [, , q, out, scriptArg] = process.argv;
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 768, height: 432 } });
  pg.on('console', m => console.log('console:', m.text()));
  pg.on('pageerror', e => console.log('ERR', e.message, e.stack && e.stack.split('\n').slice(0,3).join(' | ')));
  await pg.goto(`http://localhost:${port}/index.html${q || ''}`);
  await pg.waitForTimeout(800);
  const script = scriptArg ? JSON.parse(fs.existsSync(scriptArg) ? fs.readFileSync(scriptArg, 'utf8') : scriptArg) : [];
  let n = 0;
  for (const [ms, act, arg] of script) {
    if (ms) await pg.waitForTimeout(ms);
    if (act === 'down') await pg.keyboard.down(arg);
    else if (act === 'up') await pg.keyboard.up(arg);
    else if (act === 'press') await pg.keyboard.press(arg);
    else if (act === 'shot') await pg.screenshot({ path: arg });
    else if (act === 'raw') { const u = await pg.evaluate(() => Engine.buf.toDataURL()); fs.writeFileSync(arg, Buffer.from(u.split(',')[1], 'base64')); }
    else if (act === 'eval') console.log('eval:', JSON.stringify(await pg.evaluate(arg)));
  }
  if (out) await pg.screenshot({ path: out });
  await b.close(); srv.close();
});
