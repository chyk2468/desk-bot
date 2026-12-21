// The laptop apps the phone can open: Netflix and YouTube from the Start menu, GitHub in Chrome.
// The phone sends only a name (netflix, youtube or github). The command for each is fixed here, so nothing else from the phone is ever run.
const { execFile, spawn } = require('child_process'), fs = require('fs'), path = require('path');
const APPS = { netflix: { label: 'Netflix', store: 'Netflix' }, youtube: { label: 'YouTube', store: 'YouTube' }, github: { label: 'GitHub', web: 'https://github.com/' } };
const CONFIG = path.join(__dirname, 'data', 'config.json'), WAIT = 2500; // a second tap within this time does not open a second window
const CHROME = ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'].map(k => process.env[k]).filter(Boolean).map(p => path.join(p, 'Google', 'Chrome', 'Application', 'chrome.exe'));
const last = new Map(), ids = new Map();

const real = {
  // The Start menu id of a Windows app, found by its name. Once found, it is kept.
  find: name => ids.get(name) ?? new Promise(ok => execFile('powershell.exe', ['-NoProfile', '-Command', `Get-StartApps | Where-Object { $_.Name -eq '${name}' } | Select-Object -First 1 -ExpandProperty AppID`], { windowsHide: true, timeout: 15e3 }, (e, out) => { const id = String(out || '').trim(); if (id) ids.set(name, id); ok(id); })),
  // Starts a program and lets it run on its own; the server does not wait for it.
  launch: (file, args) => { const c = spawn(file, args, { detached: true, stdio: 'ignore', windowsHide: true }); c.on('error', () => {}); c.unref(); },
  // The Chrome profile of the owner's mail, named in data/config.json as "chrome_profile" (for example "Profile 3").
  profile: () => { try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')).chrome_profile || ''; } catch { return ''; } },
  chrome: () => CHROME.find(p => fs.existsSync(p)) || '',
};

// Starts the app. Gives the status for the phone and the words the robot says back.
async function open(key, deps = real) {
  const app = Object.hasOwn(APPS, key) ? APPS[key] : null; if (!app) return { status: 400, say: '' };
  const now = (deps.now || Date.now)();
  if (last.has(key) && now - last.get(key) < WAIT) return { status: 200, say: `Already opening ${app.label}` };
  if (app.web) {
    const chrome = deps.chrome(), named = String(deps.profile()), profile = /^(Default|Profile \d+)$/.test(named) ? named : '';
    deps.launch(chrome || 'explorer.exe', chrome ? [...(profile ? [`--profile-directory=${profile}`] : []), app.web] : [app.web]);
    last.set(key, now);
    return { status: 200, say: chrome ? `Opening ${app.label} in Chrome` : `Opening ${app.label}` };
  }
  const id = await deps.find(app.store);
  if (!id) return { status: 404, say: `${app.label} is not installed on this laptop` };
  deps.launch('explorer.exe', [`shell:AppsFolder\\${id}`]); last.set(key, now);
  return { status: 200, say: `Opening ${app.label} on your laptop` };
}

// For tests and the test copy: nothing starts, and every Windows app counts as installed except one named "Missing".
const pretend = { find: async name => (name === 'Missing' ? '' : `pretend.${name}`), launch: () => {}, profile: () => '', chrome: () => '' };
module.exports = { open, APPS, pretend };
