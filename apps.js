// The laptop apps the phone can open: Netflix, YouTube and Claude from the Start menu, GitHub and Gmail in Chrome.
// The phone sends only a name (netflix, youtube, claude, github or mail). The command for each is fixed here, so nothing else from the phone is ever run.
const { execFile, spawn } = require('child_process'), fs = require('fs'), path = require('path');
const APPS = { netflix: { label: 'Netflix', store: 'Netflix' }, youtube: { label: 'YouTube', store: 'YouTube' }, claude: { label: 'Claude', store: 'Claude' }, github: { label: 'GitHub', web: 'https://github.com/' }, mail: { label: 'your mail', web: 'https://mail.google.com/mail/' } };
const CONFIG = path.join(__dirname, 'data', 'config.json'), WAIT = 2500; // a second tap within this time does not open a second window
const CHROME = ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'].map(k => process.env[k]).filter(Boolean).map(p => path.join(p, 'Google', 'Chrome', 'Application', 'chrome.exe'));
const last = new Map(), ids = new Map();

// Windows takes about 3 seconds to list its Start menu apps, so each id is looked up once and kept in data/apps.json.
const IDS_FILE = process.env.DESK_BOT_APP_IDS || path.join(__dirname, 'data', 'apps.json'), pending = new Map();
try { for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(IDS_FILE, 'utf8')))) if (typeof v === 'string' && v) ids.set(k, v); } catch {}
const lookup = name => new Promise(ok => execFile('powershell.exe', ['-NoProfile', '-Command', `Get-StartApps | Where-Object { $_.Name -eq '${name}' } | Select-Object -First 1 -ExpandProperty AppID`], { windowsHide: true, timeout: 15e3 }, (e, out) => ok(String(out || '').trim())));
function find(name) {
  if (ids.has(name)) return Promise.resolve(ids.get(name));
  if (!pending.has(name)) pending.set(name, lookup(name).then(id => {
    pending.delete(name);
    if (id) { ids.set(name, id); try { fs.writeFileSync(IDS_FILE, JSON.stringify(Object.fromEntries(ids))); } catch {} }
    return id;
  }));
  return pending.get(name);
}
// Looks up the Windows apps in the background when the server starts, so the first tap is already quick.
function warm() { for (const app of Object.values(APPS)) if (app.store) find(app.store); }

const real = {
  // The Start menu id of a Windows app, found by its name. Once found, it is kept.
  find,
  // Starts a program and lets it run on its own; the server does not wait for it.
  launch: (file, args) => { const c = spawn(file, args, { detached: true, stdio: 'ignore', windowsHide: true }); c.on('error', () => {}); c.unref(); },
  // The Chrome profile of the owner's mail, named in data/config.json as "chrome_profile" (for example "Profile 3").
  profile: () => { try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')).chrome_profile || ''; } catch { return ''; } },
  // The owner's GitHub name, in data/config.json as "github". Their own page opens then, not GitHub's front page.
  github: () => { try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')).github || ''; } catch { return ''; } },
  chrome: () => CHROME.find(p => fs.existsSync(p)) || '',
};

// Starts the app. Gives the status for the phone and the words the robot says back.
async function open(key, deps = real) {
  const app = Object.hasOwn(APPS, key) ? APPS[key] : null; if (!app) return { status: 400, say: '' };
  const now = (deps.now || Date.now)();
  if (last.has(key) && now - last.get(key) < WAIT) return { status: 200, say: `Already opening ${app.label}` };
  if (app.web) {
    const chrome = deps.chrome(), named = String(deps.profile()), profile = /^(Default|Profile \d+)$/.test(named) ? named : '';
    const who = key === 'github' ? String(deps.github()) : '', url = app.web + (/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(who) ? who : '');
    deps.launch(chrome || 'explorer.exe', chrome ? [...(profile ? [`--profile-directory=${profile}`] : []), url] : [url]);
    last.set(key, now);
    return { status: 200, say: chrome ? `Opening ${app.label} in Chrome` : `Opening ${app.label}` };
  }
  const id = await deps.find(app.store);
  if (!id) return { status: 404, say: `${app.label} is not installed on this laptop` };
  deps.launch('explorer.exe', [`shell:AppsFolder\\${id}`]); last.set(key, now);
  return { status: 200, say: `Opening ${app.label} on your laptop` };
}

// Opens one of our own Google pages for the owner, in the Chrome window of their mail. Only the server makes these addresses, never the phone.
function web(url, deps = real) { const chrome = deps.chrome(), named = String(deps.profile()); deps.launch(chrome || 'explorer.exe', [...(chrome && /^(Default|Profile \d+)$/.test(named) ? [`--profile-directory=${named}`] : []), url]); }
// Puts words on the laptop's clipboard. They go in through the pipe, so nothing in them can run.
const COPY = '[Console]::InputEncoding = New-Object System.Text.UTF8Encoding $false; Set-Clipboard -Value ([Console]::In.ReadToEnd())';
const copy = (text, run = execFile) => new Promise(ok => { const p = run('powershell.exe', ['-NoProfile', '-STA', '-Command', COPY], { windowsHide: true, timeout: 15e3 }, e => ok(!e)); p.stdin?.on('error', () => {}); p.stdin?.end(text); });

// For tests and the test copy: nothing starts, and every Windows app counts as installed except one named "Missing".
const pretend = { find: async name => (name === 'Missing' ? '' : `pretend.${name}`), launch: () => {}, profile: () => '', github: () => '', chrome: () => '' };
module.exports = { open, web, copy, APPS, pretend, find, warm };
