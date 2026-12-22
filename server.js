// Desk bot server. Always reachable from this laptop. The phone comes in through the laptop's own Windows hotspot,
// or through the home Wi-Fi when data/config.json says {"network":"wifi"} (always so on Mac and Linux).
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
const { spawn, execFile } = require('child_process');
const sessions = require('./claude.js');
const apps = require('./apps.js'), createTiles = require('./apptiles.js');
const approvals = require('./approvals.js'), gmail = require('./gmail.js'), createCare = require('./care.js'), createLife = require('./life.js'), createBody = require('./body.js'), createFeel = require('./feel.js'), createMailbox = require('./mailbox.js'), asker = require('./ask.js'), createBrain = require('./brain.js'), usage = require('./usage.js'), createFeeds = require('./feeds/index.js'), downloads = require('./downloads.js'), visit = require('./visit.js'), createSettings = require('./settings.js'), clean = require('./feeds/clean.js'), stats = require('./stats.js');
// DESK_BOT_TEST lets tests answer from this laptop. It never runs on the port the real hook uses.
const TEST = !!process.env.DESK_BOT_TEST;
const DATA = path.join(__dirname, 'data');
if (!TEST) { fs.mkdirSync(DATA, { recursive: true }); try { fs.chmodSync(DATA, 0o700); } catch {} }
// Inside Docker everyone seems to come from the same address, so the laptop and the phone each get their own door.
const DOCKER = !!process.env.DESK_BOT_DOCKER;
const PORT = TEST ? +process.env.DESK_BOT_PORT || 4748 : DOCKER ? 4747 : require('./port.js').choose(DATA), HOTSPOT = '192.168.137.1', WINDOWS = process.platform === 'win32';
const PHONE_PORT = DOCKER ? PORT + 1 : PORT;
// Docker may give the two doors other numbers on the outside.
const OUTSIDE = { [PHONE_PORT]: DOCKER && +process.env.DESK_BOT_PHONE_PORT || PHONE_PORT, [PORT]: DOCKER && +process.env.DESK_BOT_APP_PORT || PORT }, SELF = `http://127.0.0.1:${OUTSIDE[PORT]}`;
let network = process.env.DESK_BOT_NETWORK; if (!TEST) try { network ||= JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'config.json'), 'utf8')).network; } catch {}
const WIFI = !WINDOWS || network === 'wifi', { PRIVATE, addresses: usable } = require('./addresses.js');
const NAME = `${os.hostname().replace(/\.local$/i, '')}.local`.toLowerCase();
const addresses = () => usable(os.networkInterfaces(), WIFI ? '' : HOTSPOT);
// Another website can point its own name at this laptop, but it cannot pretend to be a plain private address.
function goodHost(host, port) { const [name, p] = String(host).toLowerCase().split(':'); return +p === OUTSIDE[port] && (['localhost', '127.0.0.1'].includes(name) || PRIVATE.test(name) || WIFI && !DOCKER && name === NAME); }
const onLaptop = req => DOCKER ? req.socket.localPort === PORT : req.socket.remoteAddress === '127.0.0.1' || Object.values(os.networkInterfaces()).flat().some(a => a.address === req.socket.remoteAddress);
const local = req => DOCKER ? onLaptop(req) : req.socket.remoteAddress === '127.0.0.1';
const PUBLIC = path.join(__dirname, TEST && process.env.DESK_BOT_PUBLIC || 'public');
const TYPES = { '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2' };
// Only files found in the public folder at startup can ever be served.
const FILES = new Map(fs.readdirSync(PUBLIC, { recursive: true }).filter(f => TYPES[path.extname(f)]).map(f => ['/' + f.replace(/\\/g, '/'), path.join(PUBLIC, f)]));
FILES.set('/', FILES.get('/index.html'));

// Auto-start has no window, so keep a small log file.
if (!TEST) {
  const LOG = path.join(__dirname, 'data', 'bot.log');
  let size = 0; try { size = fs.statSync(LOG).size; } catch {}
  for (const k of ['log', 'error']) {
    const say = console[k];
    console[k] = (...a) => { say(...a); const line = `${new Date().toLocaleString()} ${a.join(' ')}\n`;
      // Whatever a stranger on the network sends, the two files stay small.
      try { if ((size += line.length) > 1e6) { fs.renameSync(LOG, LOG + '.old'); size = line.length; } fs.appendFileSync(LOG, line); } catch {} };
  }
}

// The apps on the phone's Apps page. A test copy uses made-up apps and starts nothing.
const tiles = createTiles({ file: TEST ? process.env.DESK_BOT_TILES : path.join(DATA, 'tiles.json'), icons: TEST ? process.env.DESK_BOT_ICONS : path.join(DATA, 'icons'), start: () => apps.older(DATA) }), appDeps = !TEST ? undefined : process.env.DESK_BOT_LOOK ? apps.look : apps.pretend;
const care = createCare(TEST ? process.env.DESK_BOT_CARE : path.join(__dirname, 'data', 'care.json'), () => settings.view().cfg);
setInterval(() => { if (Date.now() - deskAt < 15000) care.tick(Date.now(), desk.idle, claude.reduce((n, s) => n + s.errs + (s.fixedAgo !== null && s.fixedAgo < 600 ? s.hard : 0), 0), { bed: life.view(Date.now()).me.bed, guess: process.platform !== 'win32', sick: body.view(Date.now()).sick }); }, 3000);
setInterval(care.save, 60e3);
const life = createLife(TEST ? process.env.DESK_BOT_LIFE : path.join(__dirname, 'data', 'life.json'));
const body = createBody(TEST ? process.env.DESK_BOT_BODY : path.join(__dirname, 'data', 'body.json'));
const feel = createFeel(TEST ? process.env.DESK_BOT_FEEL : path.join(__dirname, 'data', 'feel.json')), feelView = () => feel.view(Date.now(), care.past(), body.workDays());
const settings = createSettings(TEST ? process.env.DESK_BOT_SETTINGS : path.join(__dirname, 'data', 'settings.json'), require(path.join(PUBLIC, 'options.js')));
// Who may read the text of the mails is the owner's own choice, and only that one gets it: Claude or Groq, never both.
const readers = { claude: async (system, words) => { const r = await asker.ask(words, undefined, system); return r.ok ? r.a : ''; }, groq: (system, words) => brain.write(system, words) };
const mailbox = createMailbox({ file: TEST ? process.env.DESK_BOT_MAIL : path.join(__dirname, 'data', 'mail.json'), box: gmail, ask: () => readers[settings.view().cfg.reader] || null, name: () => life.view(Date.now()).me.name });
setInterval(() => mailbox.tick(Date.now()), 3000);
function setCfg(b, now) { const was = settings.view().cfg, ok = settings.set(b, now), is = settings.view().cfg; if (is.reader !== was.reader) mailbox.unread(); if (is.news !== was.news) feeds.newsChanged(); return ok; }
// A test copy stays off the internet and reads no apps unless it is asked to use the real sources.
const REAL = !TEST || !!process.env.DESK_BOT_USAGE;
if (REAL) { usage.start(); downloads.start(); }
const feeds = createFeeds({ google: `${SELF.slice(7)}/google/connect`, settings: () => settings.view().cfg, city: () => life.view(Date.now()).me.city, gmail, usage, claude: () => ({ at: scanAt, missing: scanAt && !fs.existsSync(sessions.ROOT) }), laptopAt: () => deskAt, skip: TEST && process.env.DESK_BOT_SKIP ? process.env.DESK_BOT_SKIP.split(',') : [] });
const wasWorking = new Set();
setInterval(() => {
  if (Date.now() - deskAt < 15000) life.tick(Date.now(), desk.idle, !!(care.view().thirsty || care.view().rest || approvals.count() || feel.quiet(Date.now())), body.view(Date.now()).sick);
  for (const s of claude) { if (s.state === 'working') wasWorking.add(s.id); else if (s.state === 'done' && wasWorking.delete(s.id)) life.jobDone(); }
}, 2000);
const BUTTONS = ['play', 'next', 'back', 'louder', 'quieter', 'mute', 'lock'];
function press(key) {
  if (!BUTTONS.includes(key) || !WINDOWS) return false;
  if (!TEST) execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'buttons.ps1'), '-Key', key], { windowsHide: true, timeout: 10e3 }, e => e && console.error('button:', e.message));
  return true;
}

const VERSION = require('./package.json').version, updates = require('./updates.js')(VERSION); if (REAL && !TEST) updates.start();
let desk = {}, deskAt = 0, cpu = 0, claude = [], scanAt = 0, child;
const reports = new Map();

let deaf = 0; // how often stats.ps1 ended without a single answer
function watchDesk() {
  // Some work laptops do not allow PowerShell scripts. Then the robot goes by the clock, so reminders still come.
  if (!WINDOWS || deaf >= 3) { if (deaf === 3) console.error('stats: Windows does not allow the script, so I go by the clock'); const look = () => stats.read().then(d => { desk = d; deskAt = Date.now(); setTimeout(look, 3000); }); return look(); }
  child = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'stats.ps1')], { windowsHide: true });
  let buf = '', heard = false;
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', d => {
    const lines = (buf += d).split('\n');
    buf = lines.pop();
    for (const l of lines) try { desk = JSON.parse(l); deskAt = Date.now(); heard = true; deaf = 0; } catch {}
  });
  child.stderr.on('data', d => console.error('stats:', String(d).trim()));
  child.on('error', e => console.error('stats:', e.message));
  child.on('close', () => { if (!heard) deaf++; setTimeout(watchDesk, 5000); });
}

const cpuTimes = () => os.cpus().reduce((a, { times: t }) => {
  a.idle += t.idle; a.all += t.user + t.nice + t.sys + t.irq + t.idle; return a;
}, { idle: 0, all: 0 });
let last = cpuTimes();
setInterval(() => {
  const now = cpuTimes(), all = now.all - last.all;
  if (all > 0) cpu = Math.round(100 * (1 - (now.idle - last.idle) / all));
  last = now;
}, 2000);

const scan = () => { try { claude = sessions(); scanAt = Date.now(); } catch (e) { console.error('claude:', e.message); } };
scan(); setInterval(scan, 3000);
// Look again the moment Claude writes to a log, at most about 4 times a second.
let soon = null;
try { fs.watch(sessions.ROOT, { recursive: true }, () => { soon ||= setTimeout(() => { soon = null; scan(); }, 250); }).on('error', e => console.error('watch:', e.message)); }
catch (e) { console.error('watch:', e.message); }

// What the robot reacts to. A phone that already has this is answered as soon as it changes.
const HOLD = 1500;
const lifeKey = () => { const v = life.view(Date.now()); return [v.nudge, v.focus?.kind, v.focusEnded, v.coins, v.todos.map(t => t.id + t.done + (t.at || '')).join(), v.worn, v.ask?.id, v.facts.length, (gmail.events().items || []).map(e => e.id + e.start).join(), (t => [t.state, t.id, t.steps?.length, t.ask?.id])(brain.view())].join(); };
const moment = paired => [claude.map(s => s.id + s.state + s.kind + s.errs).join(), approvals.count(), paired ? approvals.list().map(a => a.id).join() : '', paired ? mailbox.key() + feeds.chats.view().map(c => c.id).join() : '', care.view().thirsty, care.view().rest, care.view().drinks, desk.plugged, paired ? `${care.view().moves} ${care.view().sleep?.min} ` + lifeKey() + (downloads.latest()?.id || '') + settings.view().at + '.' + tiles.key() + 's' + songs.key() + '.' + jukebox.key() + (latestNote()?.id || '') : '', paired ? feeds.key(Date.now()) : ''].join('|');
function whenChanged(req, known, paired, done) {
  const until = Date.now() + HOLD;
  (function check() {
    if (req.destroyed) return;
    if (known === null || moment(paired) !== known || Date.now() > until) return done();
    setTimeout(check, 60);
  })();
}

// Each screen describes itself while polling, so problems on the phone show up in this log.
const phones = new Map();
function seen(req) {
  if (onLaptop(req)) return; const ip = req.socket.remoteAddress;
  const p = phones.get(ip);
  if (p?.away) console.log(`phone ${ip} is back after ${Math.round((Date.now() - p.at) / 1000)}s`);
  phones.set(ip, { at: Date.now(), away: false });
}
// A phone that stops asking has its screen off, or the page closed.
setInterval(() => { for (const [ip, p] of phones) if (!p.away && Date.now() - p.at > 15e3) { p.away = true; console.log(`phone ${ip} went quiet: screen off or page closed`); } }, 5000);
function report(req, query) {
  seen(req); const ip = req.socket.remoteAddress;
  const r = query.get('r'); if (!r) return;
  const line = JSON.stringify(r.slice(0, 300));
  if (reports.get(ip) === line) return;
  reports.set(ip, line); console.log(`screen ${ip} ${line}`);
}

function json(res, code, body) {
  res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body));
}
function readBody(req, res, done) {
  let s = '';
  req.setEncoding('utf8').on('data', d => { if ((s += d).length > 5e6) req.destroy(); })
    .on('end', () => { let b; try { b = JSON.parse(s); } catch {} if (!b || typeof b !== 'object') return json(res, 400, {});
      // Odd input must never stop the robot.
      Promise.resolve().then(() => done(b)).catch(e => { console.error('request:', req.url.split('?')[0], e.message); if (!res.headersSent) json(res, 500, {}); }); });
}
const fromApp = req => local(req) && req.headers['x-desk-app'] === '1';
// Something an AI app wants the robot to say. It always carries the name of who said it.
const MOODS = { hello: 'welcome', happy: 'excited', proud: 'proud', worried: 'worried', thinking: 'think', love: 'shy' }; let note = null;
function hearNote(b, now) { const text = clean(b.text, 120); if (!text) return false; note = { id: Math.max(now, (note?.id || 0) + 1), text, mood: Object.hasOwn(MOODS, b.mood) ? MOODS[b.mood] : 'welcome', from: clean(b.from, 24) || 'An AI' }; return true; }
const latestNote = () => note && Date.now() - note.id < 60e3 ? note : null;
// Your days and what you got ready are for the phone only.
const appLife = () => { const { past, prep, ...rest } = life.view(Date.now()); return rest; };
const appView = () => ({ pin: approvals.hasPin(), links: DOCKER ? [`http://${process.env.DESK_BOT_ADDRESS || "<this laptop's address>"}:${OUTSIDE[PHONE_PORT]}`] : [...addresses().filter(a => doors.has(a)), ...(WIFI && doors.size > 1 ? [NAME] : [])].map(a => `http://${a}:${PORT}`), life: appLife(), care: careFor(false), settings: settings.view(), weather: feeds.weatherView(Date.now()), version: VERSION, update: updates.latest(), phone: [...phones.values()].some(p => !p.away), brain: brain.status() });
// The changes the laptop app, AI apps and the brain may make. Never approvals or the PIN.
function change(b) {
  const now = Date.now(), ok = b.to === 'say' ? hearNote(b, now) : b.to === 'life' ? life.act(b, now) : b.to === 'care' ? ['drank', 'undrank'].includes(b.did) && care.act(b.did, now) : b.to === 'settings' && setCfg(b.set, now);
  if (ok && b.did === 'me') feeds.weather.cityChanged(); return ok;
}
const brain = createBrain({ file: TEST ? process.env.DESK_BOT_BRAIN : path.join(__dirname, 'data', 'brain.json'), url: TEST ? process.env.DESK_BOT_GROQ : undefined, ask: asker.ask, press, open: words => { const t = tiles.match(words); return t && !DOCKER ? apps.open(t, appDeps) : { status: 404, say: 'That app is not on the Apps page. The owner can add it in the laptop window: Settings, then Apps.' }; }, appName: words => tiles.match(words)?.name || '',
  bot: async b => { if (b && !change(b)) throw new Error('Desk Bot did not accept that.'); return appView(); }, look: () => ({ events: gmail.events(), mail: mailbox.view(Date.now()), shareText: settings.view().cfg.reader === 'groq', music: feeds.music.view(Date.now()) }), facts: () => life.view(Date.now()).facts.map(f => f.text) });
const appTime = require('./apptime.js')(TEST ? '' : path.join(__dirname, 'data', 'apptime.json')), MUSIC = TEST ? process.env.DESK_BOT_MUSIC || '' : path.join(os.homedir(), 'Music', 'Desk Bot'), KEPT = TEST ? process.env.DESK_BOT_KEPT || '' : path.join(DATA, 'music'), songs = require('./songs.js')(TEST ? '' : path.join(__dirname, 'data', 'songs.json'), { dir: KEPT, folder: MUSIC }), jukebox = require('./jukebox.js')({ songs, start: TEST && !process.env.DESK_BOT_LOUD ? () => () => {} : undefined, hush: () => { if (feeds.music.view(Date.now())?.playing) press('play'); } }), { dayOf } = require('./care.js');
setInterval(() => songs.tick(Date.now()), 4000);
setInterval(() => { if (REAL && Date.now() - deskAt < 15000) appTime.tick(Date.now(), desk.app, desk.idle); }, 2000);
// The last seven days for the window on this laptop. AI apps use /api/app and never get this. Moods come only when you click Show.
const week = mood => { const now = Date.now(), c = care.view(), L = life.view(now), old = new Map([...care.past(), c].map(d => [d.day || dayOf(now), d])), done = new Map([...L.past, { ...L }].map(d => [d.day, d])), days = Array.from({ length: 7 }, (_, i) => dayOf(now - (6 - i) * 864e5)), moods = mood ? feel.view(now).moods : {}, t = appTime.view(now);
  return { days: days.map((day, i) => ({ day, sleep: old.get(day)?.sleep?.min || 0, moves: old.get(day)?.moves || 0, drinks: old.get(day)?.drinks || 0, focus: done.get(day)?.mins || 0, laptop: t.days[i], ...(mood && { mood: moods[day] || 0 }) })), moveGoal: c.moveGoal || 8, goal: c.goal || 6, apps: t.apps, since: t.since }; };
const changeSongs = b => { const now = Date.now(), s = songs.view(); return b.did === 'list' || (b.did === 'add' ? songs.add(b.text, now) : b.did === 'rename' ? songs.rename(b.id, b.text) : b.did === 'remove' ? songs.remove(b.id) : b.did === 'restore' ? songs.restore(b.song, b.at) : b.did === 'kind' ? songs.kind(b.id, b.kind) : b.did === 'retry' ? songs.retry(b.id) : b.did === 'play' && !songs.part(b.id, 'audio') ? !!songs.url(b.id) && show(songs.url(b.id)) : !DOCKER && jukebox.does(b.did) && jukebox.act(b)); };
// Your own song files go here. The folder is made the first time you ask for it.
function openMusic() { if (DOCKER || !MUSIC) return false; fs.mkdirSync(MUSIC, { recursive: true }); if (!TEST) execFile(WINDOWS ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open', [MUSIC], () => {}); return true; }
async function changeTiles(b) {
  if (b.did === 'list') return {};
  if (b.did === 'search') try { return { found: (await apps.search(b.text, appDeps)).map(a => ({ name: a.name, id: a.id })) }; } catch (e) { console.error('apps:', e.message.split('\n')[0]); return { problem: 'Windows did not give its list of apps. Paste a web address instead.' }; }
  if (b.did === 'add') {
    const app = b.app ? await apps.byId(String(b.app), appDeps) : null; if (b.app && !app) return { problem: 'That app is not installed on this laptop.' };
    const r = tiles.add({ app, web: b.web, name: b.name }); if (r.problem) return r;
    if (tiles.picture(r.tile.id) && await apps.picture(r.tile, tiles.picture(r.tile.id), appDeps)) tiles.changed();
    return { added: r.tile.id };
  }
  if (b.did === 'remove') { const gone = tiles.remove(b.id); return gone ? { gone } : { problem: 'That app is gone already.' }; }
  const ok = b.did === 'rename' ? tiles.rename(b.id, b.name) : b.did === 'move' ? tiles.move(b.id, +b.by) : b.did === 'restore' && !!b.gone && tiles.restore(b.gone);
  return ok ? {} : { problem: 'That did not work. Try again.' };
}
const fromWindow = req => fromApp(req) && req.headers['x-desk-window'] === '1';
const show = url => !DOCKER && (apps.web(url, TEST ? { ...apps.pretend, launch: (f, a) => console.log('would open', a.at(-1)) } : undefined), true), copy = text => TEST ? Promise.resolve(true) : WINDOWS ? apps.copy(text) : Promise.resolve(false);
// The calendar page opens filled in, and nothing is saved until you press Save on it.
const stamp = (ms, day) => { const t = new Date(ms), p = n => String(n).padStart(2, '0'), d = `${t.getFullYear()}${p(t.getMonth() + 1)}${p(t.getDate())}`; return day ? d : `${d}T${p(t.getHours())}${p(t.getMinutes())}00`; };
const google = {
  who: o => gmail.address() ? { ...o, authuser: gmail.address() } : o,
  mail: thread => `https://mail.google.com/mail/?${new URLSearchParams(google.who({}))}#all/${thread}`,
  event: e => `https://calendar.google.com/calendar/render?${new URLSearchParams(google.who({ action: 'TEMPLATE', text: e.title, dates: `${stamp(e.start, e.allDay)}/${stamp(e.end, e.allDay)}`, ...(e.place && { location: e.place }) }))}`,
};
function post(req, res, url) {
  const ip = req.socket.remoteAddress, laptop = onLaptop(req);
  if (url === '/hook/permission') {
    // In Docker a program on the laptop could come in through the phone's door, so requests are left to the laptop there.
    if (DOCKER || !local(req) || !req.headers['x-desk-bot']) return json(res, 403, {});
    return readBody(req, res, b => { if (feel.quiet(Date.now())) { res.writeHead(204); return res.end(); } approvals.ask(b, res); });
  }
  // The app window on this laptop: to-dos, water and settings, never approvals or the PIN. Browsers always name the page a POST comes from, so no website can use it.
  if (url === '/api/app') {
    if (!fromApp(req) || req.headers.origin !== SELF) return json(res, 403, {});
    return readBody(req, res, async b => {
      if (b.to === 'brain') { const problem = await brain.setKey(b.key); return json(res, problem ? 400 : 200, { ...appView(), problem }); }
      json(res, change(b) ? 200 : 400, appView());
    });
  }
  if (url === '/api/week' || url === '/api/songs' && fromWindow(req)) {
    if (!fromWindow(req) || req.headers.origin !== SELF) return json(res, 403, {});
    return readBody(req, res, b => { if (url === '/api/songs') return json(res, (b.did === 'folder' ? openMusic() : changeSongs(b)) ? 200 : 400, songs.view()); if (b.did === 'forgetapps') appTime.forget(); json(res, 200, week(b.mood === true)); });
  }
  // The laptop window edits the Apps page. AI apps and phones never reach this.
  if (url === '/api/apps') {
    if (!fromWindow(req) || req.headers.origin !== SELF) return json(res, 403, {});
    return readBody(req, res, async b => { const r = await changeTiles(b); json(res, r.problem ? 400 : 200, { tiles: tiles.list(), max: tiles.MAX, here: !DOCKER, search: WINDOWS || process.platform === 'darwin', ...r }); });
  }
  // Only a phone may set the PIN or answer, so nothing running on the laptop (Claude included) can approve itself.
  if (laptop && !TEST) return console.log('refused: answer sent from the laptop'), json(res, 403, { error: 'Do this on your phone.' });
  if (!/^application\/json/.test(req.headers['content-type'] || '')) return json(res, 415, {});
  if (url === '/api/pair') return readBody(req, res, b => { const r = approvals.pair(b.pin, ip, b.code); console.log(`pair ${ip} ${r.error || 'ok'}`); json(res, r.error ? 403 : 200, r); });
  if (url === '/api/care') {
    const paired = approvals.isPaired(req.headers['x-token']);
    // Anyone may press the water and break buttons. Sleep and movement belong to a phone with the PIN.
    return readBody(req, res, b => { if (!paired && ['moved', 'unmoved', 'slept', 'forget'].includes(b.did)) return json(res, 401, {}); json(res, care.act(b.did, Date.now(), b) ? 200 : 400, careFor(paired)); });
  }
  if (TEST && url === '/api/test-chat') return readBody(req, res, b => { feeds.chats.add(b); json(res, 200, {}); });
  if (url === '/api/visit') {
    if (!approvals.isPaired(req.headers['x-token'])) return json(res, 401, {});
    // A test copy leaves the laptop's screen alone unless it is told not to.
    return readBody(req, res, b => TEST && !process.env.DESK_BOT_VISIT ? json(res, 200, { ms: 0 }) : visit.start(b, ms => json(res, 200, { ms })));
  }
  // Workouts, meals and medicine. A finished exercise also fills the Move ring.
  if (url === '/api/body') {
    if (!approvals.isPaired(req.headers['x-token'])) return json(res, 401, {});
    return readBody(req, res, b => { const now = Date.now(), ok = b.did === 'moved' || body.act(b, now); if (b.did === 'moved' || ok && b.did === 'done' && b.kind === 'room') { care.act('moved', now); life.moved(); } json(res, ok ? 200 : 400, body.view(now)); });
  }
  // Moods, worries and good things. During quiet time Claude's requests go to the laptop.
  if (url === '/api/feel') {
    if (!approvals.isPaired(req.headers['x-token'])) return json(res, 401, {});
    return readBody(req, res, b => { const ok = feel.act(b, Date.now()); if (ok && b.did === 'quiet' && b.min) approvals.release(); json(res, ok ? 200 : 400, feelView()); });
  }
  if (url === '/api/settings') {
    if (!approvals.isPaired(req.headers['x-token'])) return json(res, 401, {});
    return readBody(req, res, b => { const ok = setCfg(b, Date.now()); json(res, ok ? 200 : 400, settings.view()); });
  }
  // Opens one of the owner's tiles. The phone sends only its id; what it starts was chosen in the laptop window.
  if (url === '/api/open') {
    if (!approvals.isPaired(req.headers['x-token'])) return json(res, 401, {});
    return readBody(req, res, b => { const r = DOCKER ? { status: 404, say: 'Docker cannot open apps' } : apps.open(typeof b.app === 'string' ? tiles.get(b.app) : null, appDeps); json(res, r.status, { say: r.say }); });
  }
  // Mail: who matters, later, done, a first answer, and opening things on the laptop. Nothing here can send a mail.
  if (url === '/api/mail') {
    if (!approvals.isPaired(req.headers['x-token'])) return json(res, 401, {});
    return readBody(req, res, async b => {
      const now = Date.now(), done = (ok, more) => json(res, ok ? 200 : 400, { mail: mailbox.view(now), ...more });
      try {
        if (b.did === 'draft') { const text = await mailbox.draft(b.id, typeof b.how === 'string' ? b.how : ''); return done(!!text, { text }); }
        // Our own pages only: the phone names a mail, and the address is made here.
        if (b.did === 'signin') { show(`${SELF}/google/connect${b.read === true ? '?read=1' : ''}`); return done(!DOCKER); }
        if (b.did === 'open') { const thread = mailbox.thread(b.id), reply = typeof b.text === 'string' ? b.text.trim().slice(0, 5000) : ''; if (!/^[\w-]{1,64}$/.test(thread)) return done(false); const copied = !!reply && await copy(reply); return done(show(google.mail(thread)), { copied }); }
        if (b.did === 'event') { const e = mailbox.event(b.id); if (!e) return done(false); return done(show(google.event(e))); }
      } catch (e) { console.error('mailbox:', e.message); return done(false); }
      done(mailbox.act(b, now));
    });
  }
  if (url === '/api/songs') {
    if (!approvals.isPaired(req.headers['x-token'])) return json(res, 401, {});
    return readBody(req, res, b => json(res, changeSongs(b) ? 200 : 400, songs.view()));
  }
  if (url === '/api/ask') {
    if (!approvals.isPaired(req.headers['x-token'])) return json(res, 401, {});
    return readBody(req, res, b => { const r = b.past ? json(res, 200, { past: brain.past() }) : b.forget ? brain.forget() : b.clear ? brain.clear() : 'yes' in b ? brain.answer(b.id, b.yes) : brain.ask(b.q); if (!b.past) json(res, r ? 200 : 400, { id: +r }); });
  }
  if (['/api/life', '/api/press'].includes(url)) {
    if (!approvals.isPaired(req.headers['x-token'])) return json(res, 401, {});
    return readBody(req, res, b => {
      const ok = url === '/api/life' ? life.act(b, Date.now()) : press(b.key);
      if (ok && b.did === 'me') feeds.weather.cityChanged();
      json(res, ok ? 200 : 400, url === '/api/life' ? life.view(Date.now()) : {});
    });
  }
  if (url === '/api/decide') {
    if (!approvals.isPaired(req.headers['x-token'])) return json(res, 401, {});
    return readBody(req, res, b => { const ok = approvals.decide(String(b.id), b.behavior); console.log(`answer from phone: ${b.behavior === 'allow' ? 'ALLOW' : b.behavior === 'deny' ? 'DENY' : 'unknown'}${ok ? '' : ' (too late)'}`); json(res, ok ? 200 : 409, {}); });
  }
  json(res, 404, {});
}

// How long you slept and moved is only for a phone with the PIN.
const careFor = paired => { const { sleep, moves, moveGoal, sat, past, ...rest } = care.view(); return paired ? care.view() : rest; };
function sendStatus(req, res) {
  res.setHeader('Content-Type', 'application/json');
  let v = 0; try { v = Math.max(...['/', '/bot.js', '/sky.js', '/mind.js', '/icons.js', '/sfx.js', '/meals.js', '/options.js', '/moves.js', '/when.js', '/glass.css', '/glass.js'].filter(f => FILES.has(f)).map(f => fs.statSync(FILES.get(f)).mtimeMs)); } catch {}
  const paired = approvals.isPaired(req.headers['x-token']), waiting = approvals.sessionIds();
  const fresh = Date.now() - deskAt < 15000;
  return res.end(JSON.stringify({ v, k: moment(paired), cpu, pin: approvals.hasPin(), waiting: approvals.count(), paired, asks: paired ? approvals.list() : [], mail: paired ? mailbox.view(Date.now()) : null, chats: paired ? feeds.chats.view() : [], events: paired ? gmail.events() : null, care: careFor(paired), life: paired ? life.view(Date.now()) : null, body: paired ? body.view(Date.now()) : null, feel: paired ? feelView() : null, talk: paired ? brain.view() : null, download: paired ? downloads.latest() : null, settings: paired ? settings.view() : null, note: paired ? latestNote() : null, songs: paired ? songs.key() : null, tune: paired ? jukebox.view() : null, tiles: paired && !DOCKER ? tiles.names() : null, needCode: !!approvals.code(), usage: paired ? usage.view() : null, ...(paired ? feeds.view(Date.now()) : { weather: null, music: null, beat: null, news: null, github: null, sources: null }),
    claude: claude.map(s => ({ ...s, ...(waiting.has(s.id) && { state: 'asking' }), ...(!paired && { title: 'Claude' }) })), ram: Math.round(100 * (1 - os.freemem() / os.totalmem())), ...(fresh ? desk : {}), ...(!paired && { app: '' }) }));
}

function handle(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  // Refusing unknown Host names stops other websites reading this through DNS tricks.
  if (!goodHost(req.headers.host, req.socket.localPort)) { res.writeHead(403); return res.end(); }
  const [url, query] = req.url.split('?');
  if (req.method === 'POST') return post(req, res, url);
  if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
  if (url === '/google/connect' || url === '/google/callback') {
    if (`http://${req.headers.host}` !== SELF) { res.writeHead(403); return res.end(`Open ${SELF}/google/connect on the laptop`); }
    return url === '/google/connect' ? gmail.connect(res, SELF, new URLSearchParams(query).get('read') === '1') : gmail.callback(res, new URLSearchParams(query));
  }
  if (url === '/api/app') { if (!fromApp(req)) return json(res, 403, {}); return json(res, 200, { ...appView(), code: fromWindow(req) ? approvals.code() : null }); }
  if (url === '/api/status') {
    const q = new URLSearchParams(query);
    report(req, q);
    return whenChanged(req, q.get('k'), approvals.isPaired(req.headers['x-token']), () => sendStatus(req, res));
  }
  if (url === '/api/icon') {
    if (!approvals.isPaired(req.headers['x-token'])) return json(res, 401, {});
    const icon = tiles.icon(String(new URLSearchParams(query).get('id'))); if (!icon) return json(res, 404, {});
    res.writeHead(200, { 'Content-Type': icon.type, 'Content-Length': icon.body.length, 'X-Content-Type-Options': 'nosniff' }); return res.end(icon.body);
  }
  if (url === '/api/art') {
    if (!approvals.isPaired(req.headers['x-token'])) return json(res, 401, {});
    const art = feeds.music.art(new URLSearchParams(query).get('id'));
    if (!art) return json(res, 404, {});
    res.writeHead(200, { 'Content-Type': art.type, 'Content-Length': art.body.length, 'X-Content-Type-Options': 'nosniff' }); return res.end(art.body);
  }
  // For the phone: the picture of a song, or how its bars move. The sound stays on the laptop.
  if (url === '/api/song') {
    if (!approvals.isPaired(req.headers['x-token'])) return json(res, 401, {});
    const q = new URLSearchParams(query), part = q.get('part') !== 'audio' && songs.part(q.get('id'), q.get('part')); if (!part) return json(res, 404, {});
    return fs.readFile(part.file, (e, body) => { if (e) return json(res, 404, {}); res.writeHead(200, { 'Content-Type': part.type, 'Content-Length': body.length, 'X-Content-Type-Options': 'nosniff' }); res.end(body); });
  }
  const file = FILES.get(url);
  if (url === '/' && !onLaptop(req)) console.log(`phone ${req.socket.remoteAddress} opened the page`);
  if (file) {
    return fs.readFile(file, (e, data) => {
      if (e) { res.writeHead(500); return res.end('file missing'); }
      res.setHeader('Content-Type', TYPES[path.extname(file)]);
      // The library and fonts never change, so the phone can keep them.
      if (/^\/(vendor|fonts)\//.test(url)) res.setHeader('Cache-Control', 'max-age=604800');
      res.end(data);
    });
  }
  res.writeHead(404); res.end();
}

const doors = new Map();
function listen(host, port = PORT) {
  const s = http.createServer(handle);
  s.on('error', e => {
    console.error(e.code === 'EADDRINUSE' ? `${host}: another program (or another Desk Bot) already uses port ${port}` : `${host}: ${e.code}`);
    // Another copy of the bot is already running; leave it alone.
    if (host === '127.0.0.1' || DOCKER) process.exit(1);
    doors.delete(host);
  });
  s.on('listening', () => console.log(`http://${host}:${port}`));
  doors.set(host, s); s.listen(port, host);
}

// The hotspot and Wi-Fi addresses come and go, so open and close with them.
let lastTick = Date.now();
const hotspotUp = () => Object.values(os.networkInterfaces()).flat().some(a => a.address === HOTSPOT);
function watchNetwork() {
  const now = addresses();
  for (const a of now) if (!doors.has(a)) listen(a);
  for (const [a, s] of doors) if (a !== '127.0.0.1' && !now.includes(a)) { console.log(`${a} went away`); s.close(); s.closeAllConnections(); doors.delete(a); }
  // A long gap means the laptop was asleep, which can switch the hotspot off.
  if (Date.now() - lastTick > 60e3) startHotspot(10);
  lastTick = Date.now();
}
// Only runs at startup and after sleep, so switching the hotspot off by hand still works.
function startHotspot(tries) {
  if (TEST || WIFI || !tries || hotspotUp()) return;
  execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'hotspot.ps1')], { windowsHide: true, timeout: 60e3 }, (e, out) => {
    console.log('hotspot:', String(out).trim() || (e && e.message));
    if (e) setTimeout(() => startHotspot(tries - 1), 30e3);
  });
}

process.on('exit', () => { jukebox.halt(); care.save(); life.save(); child && child.kill(); });
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit());
// Tiles carried over from an older version get their pictures now.
if (!TEST) (async () => { for (const t of tiles.list()) if (!t.icon && await apps.picture(tiles.get(t.id), tiles.picture(t.id))) tiles.changed(); })();
watchDesk();
gmail.start();
feeds.start(REAL);
if (DOCKER) { listen('0.0.0.0'); listen('0.0.0.0', PHONE_PORT); }
else { listen('127.0.0.1'); watchNetwork(); setInterval(watchNetwork, 2000); startHotspot(10); } // often, so the phone gets in right after the laptop starts
