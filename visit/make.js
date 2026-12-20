// Draws the pictures of the robot walking on the laptop. Run it again after changing how the robot looks:
// node visit/make.js, then open http://127.0.0.1:4753 in a browser and wait for "Done".
const http = require('http'), fs = require('fs'), path = require('path'), PUBLIC = path.join(__dirname, '..', fs.existsSync(path.join(__dirname, '..', 'next')) ? 'next' : 'public');
const PAGE = `<!DOCTYPE html><title>Drawing</title><body style="margin:0;background:#456;color:#fff"><canvas id="c" style="position:fixed;inset:0;width:100%;height:100%"></canvas><p id="p" style="position:fixed;margin:4px;font:14px system-ui"></p>
<script type="importmap">{ "imports": { "three": "/vendor/three.module.js" } }</script><script type="module">
import { createBot } from '/bot.js';
const W = 270, H = 324, FPS = 15, COLOURS = ${JSON.stringify(require(path.join(PUBLIC, 'options.js')).BODIES)}, c = document.querySelector('#c'), p = document.querySelector('#p');
window.requestAnimationFrame = () => 0; // Only this page moves time.
Object.defineProperty(window, 'innerWidth', { value: 500 }); Object.defineProperty(window, 'innerHeight', { value: 600 });
const bot = createBot(c), run = s => { for (let i = 0; i < s * 60; i++) bot.step(1 / 60); };
bot.frame(.5, .5, 1, 1); bot.light({ isDay: true, code: 'clear', warmth: 0 });
// Eight pictures in a row. The walk is exactly one cycle of its legs, so it repeats without a jump.
async function clip(colour, name, n, step) {
  const sheet = document.createElement('canvas'); sheet.width = W * 8; sheet.height = H * Math.ceil(n / 8); const g = sheet.getContext('2d'); g.imageSmoothingQuality = 'high';
  for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) bot.step(step / 4); g.drawImage(c, i % 8 * W, Math.floor(i / 8) * H, W, H); }
  // Colours in steps of 4 look the same and take half the space.
  const d = g.getImageData(0, 0, sheet.width, sheet.height), v = d.data; for (let i = 0; i < v.length; i += 4) { if (v[i + 3] < 4) v[i] = v[i + 1] = v[i + 2] = v[i + 3] = 0; else for (let k = 0; k < 4; k++) if (v[i + k] < 252) v[i + k] = (v[i + k] + 2) & 252; } g.putImageData(d, 0, 0);
  const r = await fetch('/save?name=' + colour + '/' + name, { method: 'POST', body: await new Promise(ok => sheet.toBlob(ok)) }); if (!r.ok) throw new Error('not saved');
}
// The app's icon: its face on a piece of sky.
{
  bot.colors({ body: COLOURS.silver }); bot.show('welcome'); run(4); bot.march(0); run(.1);
  const o = document.createElement('canvas'); o.width = o.height = 256; const g = o.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 256); sky.addColorStop(0, '#0a4fd6'); sky.addColorStop(1, '#7fc0ff');
  g.fillStyle = sky; g.beginPath(); g.roundRect(8, 8, 240, 240, 56); g.fill(); g.clip(); g.imageSmoothingQuality = 'high'; const k = c.width / 500; g.drawImage(c, 115 * k, 95 * k, 270 * k, 270 * k, 8, 8, 240, 240);
  await fetch('/save?name=icon', { method: 'POST', body: await new Promise(ok => o.toBlob(ok)) });
}
if (!location.search.includes('icon')) for (const [colour, body] of Object.entries(COLOURS)) {
  p.textContent = colour; bot.colors({ body });
  for (const [kind, mood, n] of [['mail', 'mail', 72], ['wave', 'welcome', 72], ['water', 'thirsty', 48], ['stretch', 'stretch', 48], ['rest', 'yawn', 48], ['eyes', 'eyes', 48]]) {
    bot.show('idle'); run(1); bot.march(-1); run(2); if (kind === 'mail') await clip(colour, 'walk', 16, Math.PI * 2 / 8.4 / 16);
    bot.march(0); bot.show(mood); await clip(colour, kind, n, 1 / FPS);
    bot.show('idle'); bot.march(1); if (kind !== 'wave') run(.2); await clip(colour, kind + '-go', 8, 1 / FPS);
  }
}
p.textContent = 'Done'; document.title = 'Done';
</script>`;
http.createServer((req, res) => {
  const [url, q] = req.url.split('?');
  if (req.method === 'POST' && url === '/save') {
    const name = new URLSearchParams(q).get('name'); if (!/^(icon|[a-z]+\/[a-z-]+)$/.test(name) || req.headers.origin !== 'http://127.0.0.1:4753') { res.writeHead(400); return res.end(); }
    const file = path.join(name === 'icon' ? PUBLIC : __dirname, name + '.png'); fs.mkdirSync(path.dirname(file), { recursive: true }); return req.pipe(fs.createWriteStream(file)).on('finish', () => res.end('ok'));
  }
  if (url === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.end(PAGE); }
  const file = path.join(PUBLIC, url); if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.setHeader('Content-Type', 'text/javascript'); fs.createReadStream(file).pipe(res);
}).listen(4753, '127.0.0.1', () => console.log('http://127.0.0.1:4753'));
