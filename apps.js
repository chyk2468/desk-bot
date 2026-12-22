// Starts apps and web pages on this computer, lists what is installed, and finds pictures for them.
// The phone sends only the id of a tile (apptiles.js). What a tile starts was chosen in the laptop window, so nothing else from the phone is ever run.
const { execFile, spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const { address, readable } = require('./apptiles.js');
const CONFIG = path.join(__dirname, 'data', 'config.json'), WAIT = 2500; // a second tap within this time does not open a second window
const CHROME = ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'].map(k => process.env[k]).filter(Boolean).map(p => path.join(p, 'Google', 'Chrome', 'Application', 'chrome.exe'));
const OS = process.platform, last = new Map();

const shell = (args, timeout = 20e3) => new Promise((ok, no) => execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'apps.ps1'), ...args], { windowsHide: true, timeout, maxBuffer: 5e6 }, (e, out) => e ? no(e) : ok(out)));
// Web links, helpers and uninstallers also live in the Start menu. They are not apps anyone wants on a robot.
const NOISE = /uninstall|readme|release notes|documentation|\bmanual\b|\bhelp\b|website|web site|\bfaq\b/i;
const useful = list => list.filter(a => typeof a?.name === 'string' && typeof a.id === 'string' && a.name && a.id && a.id.length < 400 && !/["\u0000-\u001f]|^[a-z]+:\/\//i.test(a.id) && !NOISE.test(a.name));
const macApps = () => ['/Applications', '/System/Applications', path.join(os.homedir(), 'Applications')].flatMap(d => { try { return fs.readdirSync(d).filter(f => f.endsWith('.app')).map(f => ({ name: f.slice(0, -4), id: path.join(d, f) })); } catch { return []; } });
let known = null, asking = null; // Windows takes about 3 seconds to list its apps, so the answer is kept for 5 minutes

const real = {
  os: OS,
  // Starts a program and lets it run on its own; the server does not wait for it.
  launch: (file, args) => { const c = spawn(file, args, { detached: true, stdio: 'ignore', windowsHide: true }); c.on('error', e => console.error('open:', e.message)); c.unref(); },
  // An owner with several Chrome profiles can name one in data/config.json as "chrome_profile" (for example "Profile 3").
  profile: () => { try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')).chrome_profile || ''; } catch { return ''; } },
  chrome: () => CHROME.find(p => fs.existsSync(p)) || '',
  async installed() {
    if (known && Date.now() - known.at < 300e3) return known.list;
    asking ||= (OS === 'win32' ? shell([]).then(out => JSON.parse(out)) : Promise.resolve(OS === 'darwin' ? macApps() : [])).then(list => { known = { at: Date.now(), list: useful(list) }; return known.list; }).finally(() => { asking = null; });
    return asking;
  },
  icon: (id, file) => OS === 'win32' ? shell(['-Icon', id, '-Out', file]) : Promise.reject(new Error('no pictures here')),
  fetch: (...a) => fetch(...a),
};

// Opens a web page in the owner's Chrome profile when one is named, or else in the default browser.
function web(url, deps = real) {
  const named = String(deps.profile()), chrome = /^(Default|Profile \d+)$/.test(named) ? deps.chrome() : '';
  if (chrome) return deps.launch(chrome, [`--profile-directory=${named}`, url]);
  deps.launch({ win32: 'explorer.exe', darwin: 'open' }[deps.os] || 'xdg-open', [url]);
}
// Starts a tile. Gives the status for the phone and the words the robot says back.
function open(tile, deps = real) {
  if (!tile) return { status: 400, say: '' };
  const now = (deps.now || Date.now)(); if (last.has(tile.id) && now - last.get(tile.id) < WAIT) return { status: 200, say: `Already opening ${tile.name}` };
  if (tile.web) web(tile.web, deps);
  else if (deps.os === 'win32') deps.launch('explorer.exe', [`shell:AppsFolder\\${tile.app}`]);
  else if (deps.os === 'darwin') deps.launch('open', [tile.app]);
  else return { status: 404, say: `${tile.name} does not open on this computer` };
  last.set(tile.id, now); return { status: 200, say: `Opening ${tile.name} on your laptop` };
}

// With words: the apps whose name fits. Without: well-known ones that are installed, as a start.
const POPULAR = ['WhatsApp', 'Spotify', 'YouTube', 'Netflix', 'Claude', 'Google Chrome', 'Visual Studio Code', 'Discord', 'Telegram', 'Telegram Desktop', 'Notion', 'Microsoft Teams', 'Steam', 'Outlook', 'Word', 'Excel', 'Firefox', 'Microsoft Edge', 'Calculator'];
async function search(words, deps = real) {
  const all = await deps.installed(), w = String(words ?? '').trim().toLowerCase();
  if (!w) return POPULAR.map(n => all.find(a => a.name === n)).filter(Boolean).slice(0, 6);
  const rank = a => { const n = a.name.toLowerCase(); return n === w ? 0 : n.startsWith(w) ? 1 : n.includes(' ' + w) ? 2 : n.includes(w) ? 3 : 9; };
  return all.map(a => [rank(a), a]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0] || a[1].name.length - b[1].name.length).slice(0, 8).map(([, a]) => a);
}
// An id counts only when it is in this computer's own list.
const byId = async (id, deps = real) => (await deps.installed()).find(a => a.id === id) || null;

async function download(url, max, deps) {
  const r = await deps.fetch(url, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Mozilla/5.0 Desk-Bot' } }); if (!r.ok) throw new Error(`answered ${r.status}`);
  const parts = []; let size = 0; for await (const p of r.body) { parts.push(p); if ((size += p.length) > max) break; } return { body: Buffer.concat(parts), url: r.url || url };
}
// The biggest picture a site offers for a home screen, or else its small icon.
async function siteIcon(url, deps = real) {
  const tries = [];
  try {
    const page = await download(url, 300e3, deps), html = page.body.toString('utf8');
    for (const [tag] of html.matchAll(/<link\b[^>]{0,600}>/gi)) {
      const get = k => new RegExp(`\\b${k}\\s*=\\s*["']?([^"'\\s>]+)`, 'i').exec(tag)?.[1] || '', rel = /\brel\s*=\s*["']([^"']+)/i.exec(tag)?.[1] || get('rel'); if (!/icon/i.test(rel) || /mask/i.test(rel) || !get('href')) continue;
      try { tries.push([/apple-touch/i.test(rel) ? 180 : parseInt(get('sizes')) || 16, new URL(get('href').replace(/&amp;/g, '&'), page.url).href]); } catch {}
    }
  } catch {}
  const root = new URL(url).origin, list = [...tries.sort((a, b) => b[0] - a[0]).map(t => t[1]).slice(0, 4), root + '/apple-touch-icon.png', root + '/favicon.ico'];
  for (const u of list) if (address(u)) try { const { body } = await download(u, 250e3, deps); if (readable(body)) return body; } catch {}
  return null;
}
// Saves a picture for a tile. A tile without one shows its first letter.
async function picture(tile, file, deps = real) {
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); if (tile.app) await deps.icon(tile.app, file); else { const body = await siteIcon(tile.web, deps); if (!body) return false; fs.writeFileSync(file, body); } return true; }
  catch (e) { console.error('icon:', e.message.split('\n')[0]); return false; }
}

// Puts words on the laptop's clipboard. They go in through the pipe, so nothing in them can run.
const COPY = '[Console]::InputEncoding = New-Object System.Text.UTF8Encoding $false; Set-Clipboard -Value ([Console]::In.ReadToEnd())';
const copy = (text, run = execFile) => new Promise(ok => { const p = run('powershell.exe', ['-NoProfile', '-STA', '-Command', COPY], { windowsHide: true, timeout: 15e3 }, e => ok(!e)); p.stdin?.on('error', () => {}); p.stdin?.end(text); });

// Before version 1.1 the five apps were fixed. An older copy keeps them, with the owner's own GitHub page.
function older(dir) {
  const read = f => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return {}; } }; if (!fs.existsSync(path.join(dir, 'pin.json'))) return [];
  const ids = read('apps.json'), me = String(read('config.json').github || '');
  return [...['Netflix', 'YouTube', 'Claude'].map(n => ({ id: n.toLowerCase(), name: n, app: ids[n] })), { id: 'github', name: 'GitHub', web: 'https://github.com/' + (/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(me) ? me : '') }, { id: 'mail', name: 'Mail', web: 'https://mail.google.com/mail/' }].filter(t => t.app || t.web);
}

// For tests and the test copy: nothing starts, and three made-up apps are installed.
// For the test copy a developer runs: the real list and pictures, but nothing opens.
const look = { ...real, launch: (f, a) => console.log('would open', a.at(-1)) };
const pretend = { os: 'win32', launch: () => {}, profile: () => '', chrome: () => '', installed: async () => [{ name: 'Spotify', id: 'test.spotify' }, { name: 'Sample Notes', id: 'test.notes' }, { name: 'WhatsApp', id: 'test!whatsapp' }], icon: async () => { throw new Error('no pictures in a test'); }, fetch: async () => { throw new Error('no internet in a test'); } };
module.exports = { open, web, copy, search, byId, picture, siteIcon, older, useful, pretend, look };
