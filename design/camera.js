// Photographs every screen with made-up data and measures it: words cut off, buttons outside the screen, pages wider than the screen.
//   node design/camera.js [folder with the pages] [folder for the pictures] [part of a name]
// It needs Microsoft Edge or Chrome, and never touches your own data: the server below answers with invented people only.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), PORT = 4771, DBG = 4772, H = 3600e3, wait = ms => new Promise(r => setTimeout(r, ms));
const BROWSER = [process.env.BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(f => f && fs.existsSync(f));
const at = (h, m = 0) => new Date(2026, 11, 22, h, m).getTime();
const sess = (o = {}) => ({ id: 'aaaaaaaa', title: 'Fix the checkout page', state: 'working', age: 4, kind: 'work', errs: 0, hard: 0, took: 60, errAgo: null, fixedAgo: null, ...o });
const src = (id, name, state, via = '', note = '') => ({ id, name, state, via, note, at: 0 });
const base = t => ({ pin: true, paired: true, asks: [], waiting: 0, claude: [], cpu: 23, ram: 61, idle: 5, battery: 79, plugged: true, app: 'Visual Studio Code',
  care: { day: '2026-12-22', drinks: 3, goal: 6, thirsty: false, rest: '', worked: 40, moves: 4, moveGoal: 8, sleep: { from: at(0, 5), to: at(6, 35), min: 390 } }, chats: [], news: [{ title: 'Space agency shows first pictures from the new telescope', source: 'BBC News' }],
  life: { day: '2026-12-22', todos: [{ id: '1', text: 'Submit the DBMS assignment', done: false }, { id: '2', text: 'Call home', done: false }, { id: '3', text: 'Book train tickets', done: true }], coins: 46, streak: 5, owned: ['glasses'], worn: '', shop: { glasses: 30, cap: 40, bow: 40, headphones: 60, crown: 150 }, me: { name: 'Asha', birthday: '3-21', city: 'Pune', bed: '23:30', met: true, wants: [] }, done: 1, jobs: 4, nudge: '', focus: null, focusEnded: '', festival: '' },
  usage: { session: { pct: 42, resets: t + 2.2 * H }, week: { pct: 61, resets: t + 52 * H } },
  mail: { state: 'on', unread: 2, items: [{ id: 'm1', from: 'Placement Cell', subject: 'Interview slot confirmed for Thursday, please bring two copies of your resume', at: t - H, unread: true, reply: true }, { id: 'm2', from: 'GitHub', subject: '[shop] Run failed: tests on main', at: t - 2 * H, unread: true, reply: false }, { id: 'm3', from: 'Ravi Kumar', subject: 'Notes for the exam', at: t - 30 * H, unread: false, reply: true }] },
  events: { state: 'on', items: [{ id: 'e1', title: 'Project review with Prof. Mehta', allDay: false, start: t + 1.5 * H, end: t + 2.5 * H }, { id: 'e2', title: 'Gym', allDay: false, start: t + 7 * H, end: t + 8 * H }] },
  weather: { city: 'Pune', temp: 27, feels: 29, hi: 31, lo: 19, code: 'clouds', isDay: new Date(t).getHours() > 6 && new Date(t).getHours() < 18, sunrise: at(6, 40), sunset: at(18, 5), rainAt: null, hours: Array.from({ length: 12 }, (_, i) => ({ t: t + (i + 1) * H, temp: 27, code: 'clouds', rain: 5 })), via: 'Open-Meteo', at: t },
  music: null, beat: null, github: null, talk: null, download: null, note: null, settings: null,
  sources: [src('weather', 'Weather', 'on', 'Open-Meteo'), src('music', 'Music', 'on', 'Windows', 'Nothing is playing.'), src('mail', 'Gmail', 'on', 'Google'), src('calendar', 'Calendar', 'on', 'Google'), src('chats', 'WhatsApp', 'on', 'Windows notifications'), src('news', 'News', 'on', 'BBC News'), src('github', 'GitHub', 'on', 'your GitHub login'), src('limits', 'Claude limits', 'on', 'Claude Code'), src('claude', 'Claude sessions', 'on', 'Session logs'), src('laptop', 'Laptop', 'on', 'Windows')] });
const L = [896, 414], S = [896, 366], P = [414, 848], A = [1180, 780];
const SETUP = s => { s.sources[6].state = 'setup'; s.sources[6].note = 'On the laptop, install the GitHub CLI and run gh auth login'; };
const nudge = n => s => { s.life.nudge = n; };
// name, size, hour, change of state, script on the page, settings
const J = [
 ['01-home-calm', L, 10.57], ['02-home-claude-working', L, 10.57, s => { s.claude = [sess(), sess({ id: 'b', title: 'Write the project report', state: 'done', age: 300 })]; }],
 ['03-card-water', L, 11, s => { s.care.thirsty = true; }], ['04-card-break', L, 15, s => { s.care.rest = 'long'; s.care.worked = 95; }], ['05-card-stretch', L, 15, nudge('stretch')], ['06-eyes', L, 15.3, nudge('eyes')],
 ['07-card-meal', L, 12.2, null, '', { mess: 'on' }], ['08-card-meeting', L, 10.57, s => { s.events.items[0].start = at(10, 42); }], ['09-morning-brief', L, 8, nudge('brief')], ['10-end-of-day', L, 23.05, nudge('wrap')], ['11-bedtime', L, 23.5, nudge('bed')],
 ['12-focus-running', L, 16, s => { s.life.focus = { kind: 'work', left: 1090 }; }], ['13-new-mail', L, 10.57, s => { s.mail.items.shift(); }, 'NEWMAIL'], ['14-low-battery', L, 17, s => { s.battery = 14; s.plugged = false; }], ['15-laptop-off', L, 18.2, s => { s.OFF = 1; }], ['16-first-run-no-pin', L, 10.57, s => { s.pin = s.paired = false; s.life = s.usage = s.mail = s.events = s.weather = s.sources = null; }],
 ['17-night-home', L, 21.07], ['18-you-are-away', L, 14, s => { s.idle = 900; }],
 ['25-tap-water', L, 10.57, null, `$('#s-water').click()`], ['26-tap-move', S, 10.57, null, `$('#s-move').click()`], ['27-sleep', L, 10.57, null, `$('#s-sleep').click()`], ['28-sleep-unknown', L, 10.57, s => { s.care.sleep = { from: null, to: at(8), min: 0, unsure: true }; }, `$('#s-sleep').click()`],
 ['29-needs-you', L, 10.57, SETUP], ['19-long-names', L, 10.57, s => { s.events.items[0].title = 'Project review with Professor Radhakrishnan and the whole team'; s.events.items[0].start = at(13); s.life.todos[0].text = 'Submit the database management systems assignment to the college portal'; }], ['1a-late-night', L, 23.2], ['1b-only-to-dos', L, 10.57, s => { s.events.items = []; s.mail.items = []; }], ['1c-first-meeting', L, 10.57, s => { s.life.me.met = false; }],
 ['1d-meeting-name', L, 10.57, null, 'meet()'], ['1e-meeting-help', L, 10.57, null, `meet();document.querySelector('#play .go').click();document.querySelector('#play .go').click()`], ['1f-short-help', S, 10.57, null, `meet();document.querySelector('#play .go').click();document.querySelector('#play .go').click()`], ['1g-eyes-done', L, 15.3, nudge('eyes'), '', null, 0, '', 26e3], ['1h-upright-eyes', P, 15.3, nudge('eyes')], ['1i-no-mail', L, 10.57, s => { s.mail = null; s.sources[2].state = 'setup'; s.sources[2].note = 'Sign in again on the laptop'; }], ['1j-24-hours', L, 10.57, null, '', { hours: '24' }],
 ['20-page-today', L, 10.57, null, 'goTo("today","instant")'], ['21-page-today-empty', L, 10.57, s => { s.life.todos = []; s.events.items = []; }, 'goTo("today","instant")'], ['22-page-music', L, 19.07, s => { s.music = { id: 'x', title: 'A Long Example Song Title', artist: 'Example Artist', album: 'Example', app: 'Spotify', playing: true, pos: 65e3, dur: 239e3, art: false, via: 'Windows' }; }, 'goTo("music","instant")'], ['23-page-claude', L, 10.57, s => { s.claude = [sess(), sess({ id: 'b', title: 'Write the project report', state: 'done', age: 300 })]; }, 'goTo("claude","instant")'],
 ['30-menu', L, 10.57, null, 'things()'], ['31-todos', L, 10.57, null, 'todos()'], ['32-todos-empty', L, 10.57, s => { s.life.todos = []; }, 'todos()'], ['33-focus-pick', L, 10.57, null, 'focusPage()'], ['34-ask-claude', L, 10.57, null, 'askPage()'], ['35-calendar', L, 10.57, null, 'calendar()'], ['36-laptop-buttons', L, 10.57, null, 'laptop()'], ['37-outfits', L, 10.57, null, 'shop()'], ['38-about-me', L, 10.57, null, 'about()'], ['3a-help-with', L, 10.57, null, 'helpPage()'], ['3b-short-about', S, 10.57, null, 'about()'], ['39-mail-list', L, 10.57, null, 'openMail()'],
 ['40-play', L, 10.57, null, 'toys()'], ['41-breathing', L, 21.07, null, 'breathe()', null, 3500], ['42-joke', L, 10.57, null, 'joke()', null, 1500], ['43-high-five', L, 10.57, null, 'five()'],
 ...['Look', 'On screen', 'Reminders', 'Sound', 'Robot', 'Connections'].map((t, i) => [`5${i}-settings-${t.toLowerCase().replace(' ', '-')}`, L, 10.57, null, `$('#gear').click(); tab='${t}'; drawRows()`]), ['57-settings-needs-you', L, 10.57, SETUP, `$('#gear').click()`], ['58-settings-short', S, 10.57, null, `$('#gear').click()`], ['56-settings-meals', L, 10.57, null, `$('#gear').click(); tab='Reminders'; drawRows(); $('#rows').scrollTop=400`],
 ['60-pin-pad', L, 10.57, s => { s.pin = s.paired = false; s.life = s.usage = s.mail = s.events = s.weather = s.sources = null; }, 'openPin()'], ['61-allow-request', L, 10.57, s => { s.waiting = 1; s.claude = [sess({ state: 'asking' })]; s.asks = [{ id: 'q', tool: 'Bash', folder: 'shop', session: 'aaaaaaaa', detail: 'command: npm run build && npm run deploy -- --env staging\ndescription: Build and deploy to staging', cut: false, waited: 8 }]; }],
 ['70-short-home', S, 10.57], ['71-short-today', S, 10.57, null, 'goTo("today","instant")'], ['72-short-water', S, 11, s => { s.care.thirsty = true; }], ['73-short-claude', S, 10.57, s => { s.claude = [sess(), sess({ id: 'b', state: 'done', age: 300 })]; }, 'goTo("claude","instant")'], ['75-upright-home', P, 10.57], ['76-upright-today', P, 10.57, null, 'goTo("today","instant")'],['77-upright-claude', P, 10.57, null, 'goTo("claude","instant")'], ['78-upright-settings', P, 10.57, SETUP, `$('#gear').click()`], ['79-upright-menu', P, 10.57, null, 'things()'],
 ...['To-dos', 'Focus', 'Reminders', 'Robot', 'Outfits', 'On screen', 'Popups and sound', 'About me', 'Brain', 'Phone'].map((t, i) => [`8${i}-laptop-app-${t.toLowerCase().replace(/ /g, '-')}`, A, 10.57, null, `here='${t}'; draw(true)`, null, 0, 'app.html']),
];
const states = new Map(), clock = j => at(Math.floor(j[2]), Math.round(j[2] % 1 * 60));
async function shoot({ pages = path.join(ROOT, 'public'), out = path.join(ROOT, 'old-look', 'shots'), only = '' } = {}) {
const PUB = path.resolve(pages), OUT = path.resolve(out), jobs = J.filter(j => new RegExp(only).test(j[0])); fs.mkdirSync(OUT, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };
const server = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), id = /job=(\w[\w-]*)/.exec(q.headers.cookie || '')?.[1] || q.headers['x-job'], s = states.get(id);
  const json = o => { r.setHeader('Content-Type', 'application/json'); r.end(JSON.stringify(o)); };
  if (u.pathname === '/api/status') return s?.OFF && s.n++ > 3 ? q.destroy() : setTimeout(() => json({ v: 1, k: Math.random() + '', ...s }), 250);
  if (u.pathname === '/api/app') return json({ pin: true, links: ['http://192.168.1.20:4747'], life: s.life, care: s.care, brain: { state: 'off', last: null, models: [{ id: 'openai/gpt-oss-120b', left: null, limit: 1000, rests: 0 }] }, settings: { at: 0, cfg: { back: 'sky', dusk: 'on', brain: 'on', body: 'silver', side: 'left', hours: '12', claude: 'on', mail: 'name', chat: 'name', water: 'on', rest: 'on', mess: 'on', lock: 'off', meals: {}, sound: 'full', voice: 'off', daily: 'on', stats: 'on', app: 'on', visit: 'on' } }, weather: s.weather, phone: true });
  if (u.pathname.startsWith('/api/')) return json({});
  const f = path.join(PUB, u.pathname === '/' ? 'index.html' : u.pathname); if (!f.startsWith(PUB) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
}).listen(PORT, '127.0.0.1');
const AUDIT = `(() => { const W = innerWidth, HH = innerHeight, vis = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && r.left < W && r.right > 0 && r.top < HH && r.bottom > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .05 && !e.closest('[hidden]'); };
 const name = e => (e.ariaLabel || e.textContent || e.id || e.tagName).trim().slice(0, 28), out = { small: [], tiny: [], cut: [], off: [] }, scrolls = e => { for (let p = e.parentElement; p; p = p.parentElement) if (p.id !== 'ui' && /auto|scroll/.test(getComputedStyle(p).overflow)) return true; }; // inside a list you can move, half a row is fine

 for (const e of document.querySelectorAll('.page')) if (vis(e) && e.getBoundingClientRect().width > W + 1) out.off.push(e.id + ' is wider than the screen');
 for (const e of document.querySelectorAll('button,input')) if (vis(e)) { const r = e.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) out.small.push(name(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); if ((r.bottom > HH + 1 || r.right > W + 1) && !scrolls(e)) out.off.push(name(e)); }
 for (const e of document.querySelectorAll('body *')) { if (!vis(e) || !e.childNodes.length || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue; const f = parseFloat(getComputedStyle(e).fontSize); if (f < 13) out.tiny.push(name(e) + ' ' + f); if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') out.cut.push(name(e));
  if (e.scrollHeight > e.clientHeight + f * .5 && getComputedStyle(e).overflowY === 'hidden') out.cut.push('below: ' + name(e)); }
 for (const e of document.querySelectorAll('.in')) if (vis(e) && e.scrollHeight > e.clientHeight + 2) out.off.push('page taller than screen by ' + (e.scrollHeight - e.clientHeight));
 return JSON.stringify(out); })()`;
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-bot-')), edge = spawn(BROWSER, ['--headless=new', `--remote-debugging-port=${DBG}`, `--user-data-dir=${prof}`, '--no-first-run', '--mute-audio', '--hide-scrollbars', '--disable-extensions', 'about:blank'], { stdio: 'ignore' });
  process.on('exit', () => edge.kill());
  let ver; for (let i = 0; i < 120 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${DBG}/json/version`)).json(); } catch { await wait(250); } }
  const ws = new WebSocket(ver.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; }); let n = 0; const back = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { back.get(d.id)?.(d); back.delete(d.id); } };
  const cdp = (method, params = {}, sessionId) => new Promise(ok => { const id = ++n; back.set(id, d => ok(d.result || { error: d.error })); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  const audit = {}, queue = [...jobs], wrong = [];
  async function worker() {
    for (let j; (j = queue.shift());) {
      const [name, size, , change, script, cfg, extra = 0, page = '', first = 5200] = j, t = clock(j), s = base(t); s.n = 0;
      if (script === 'NEWMAIL') states.set(name, s); change?.(s); if (!s.paired) for (const k of ['sleep', 'moves', 'moveGoal']) delete s.care[k]; states.set(name, s); // like the real server
      const { browserContextId } = await cdp('Target.createBrowserContext'), { targetId } = await cdp('Target.createTarget', { url: 'about:blank', browserContextId }), { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true }), c = (m, p) => cdp(m, p, sessionId), ev = x => c('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true });
      await c('Page.enable'); await c('Emulation.setDeviceMetricsOverride', { width: size[0], height: size[1], deviceScaleFactor: 2, mobile: page ? false : true }); await c('Emulation.setFocusEmulationEnabled', { enabled: true });
      await c('Network.setCookie', { name: 'job', value: name, url: `http://127.0.0.1:${PORT}` });
      await c('Page.addScriptToEvaluateOnNewDocument', { source: `{ const D = Date, off = ${t} - D.now(); globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now() + off); } static now() { return D.now() + off; } }; try { localStorage.token = 'x'; localStorage.greeted = '2026-12-22'; localStorage.sized = 1; localStorage.deskbot = ${JSON.stringify(JSON.stringify({ mess: 'off', ...cfg }))}; } catch {} }` });
      await c('Page.navigate', { url: `http://127.0.0.1:${PORT}/${page}` }); await wait(s.OFF ? 11000 : first);
      if (script === 'NEWMAIL') { s.mail.items.unshift({ id: 'new', from: 'Placement Cell', subject: 'Interview slot confirmed', at: t, unread: true, reply: true }); await wait(3800); }
      else if (script) { const r = await ev((page ? '' : 'touchedAt = Date.now();') + script + ';0'); // as if you had just tapped it
        if (r.exceptionDetails) wrong.push(`${name}: ${r.exceptionDetails.exception?.description?.slice(0, 160)}`); await wait(1600 + extra); }
      audit[name] = JSON.parse((await ev(AUDIT)).result?.value || '{}');
      const shot = await c('Page.captureScreenshot', { format: 'png' }); if (shot.data) fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(shot.data, 'base64')); else wrong.push(name + ': no picture');
      for (const [k, list] of Object.entries(audit[name])) if (k !== 'small' && k !== 'tiny') for (const x of list) wrong.push(`${name}: ${k}: ${x}`);
      await cdp('Target.closeTarget', { targetId }); await cdp('Target.disposeBrowserContext', { browserContextId });
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  await cdp('Browser.close'); await new Promise(ok => { edge.exitCode !== null ? ok() : edge.once('exit', ok); setTimeout(ok, 5000); }); server.close(); server.closeAllConnections();
  try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} // the browser may still hold a file; Windows clears its temp folder itself
  fs.writeFileSync(path.join(OUT, 'audit.json'), JSON.stringify(audit, null, 1)); return { count: jobs.length, wrong, audit };
}
module.exports = { shoot, BROWSER };
if (require.main === module) shoot({ pages: process.argv[2], out: process.argv[3], only: process.argv[4] }).then(r => { console.log(`${r.count} pictures`); for (const w of r.wrong) console.log(w); process.exit(r.wrong.length ? 1 : 0); });
