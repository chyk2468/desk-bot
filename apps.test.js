// node apps.test.js   The laptop apps the phone can open. Nothing real starts: stand-ins are used, and the server runs in test mode.
// A saved Start menu id is read from a file of its own, so the test never asks Windows.
const idsFile = require('path').join(require('os').tmpdir(), `deskbot-ids-${process.pid}.json`);
require('fs').writeFileSync(idsFile, JSON.stringify({ Netflix: 'test.netflix' })); process.env.DESK_BOT_APP_IDS = idsFile;
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process'), { open, web, copy, pretend, find } = require('./apps.js');
const ok = what => console.log('ok', what);
const rig = (over = {}) => { const launched = []; return { launched, deps: { ...pretend, launch: (f, a) => launched.push([f, a]), ...over } }; };
(async () => {
  const r0 = rig(); assert.deepEqual(await open('constructor', r0.deps), { status: 400, say: '' }); assert.deepEqual(await open('../../evil', r0.deps), { status: 400, say: '' }); assert.equal(r0.launched.length, 0);
  ok('only the five known names open anything, never a program named by the phone');

  let t = rig({ now: () => 10000 });
  assert.deepEqual(await open('netflix', t.deps), { status: 200, say: 'Opening Netflix on your laptop' }); assert.deepEqual(t.launched, [['explorer.exe', ['shell:AppsFolder\\pretend.Netflix']]]);
  assert.deepEqual(await open('netflix', { ...t.deps, now: () => 11000 }), { status: 200, say: 'Already opening Netflix' }); assert.equal(t.launched.length, 1, 'a second tap in a moment does not open a second window');
  await open('netflix', { ...t.deps, now: () => 15000 }); assert.equal(t.launched.length, 2, 'a later tap opens it again');
  ok('Netflix opens, a double tap opens one window, and a later tap opens again');

  t = rig({ now: () => 20000 }); await open('youtube', t.deps); assert.deepEqual(t.launched, [['explorer.exe', ['shell:AppsFolder\\pretend.YouTube']]]);
  t = rig({ now: () => 20000 }); await open('claude', t.deps); assert.deepEqual(t.launched, [['explorer.exe', ['shell:AppsFolder\\pretend.Claude']]]);
  ok('YouTube and Claude start their installed apps');

  t = rig({ now: () => 30000, chrome: () => 'C:\\Chrome\\chrome.exe', profile: () => 'Profile 36' }); assert.deepEqual(await open('github', t.deps), { status: 200, say: 'Opening GitHub in Chrome' });
  assert.deepEqual(t.launched, [['C:\\Chrome\\chrome.exe', ['--profile-directory=Profile 36', 'https://github.com/']]]);
  t = rig({ now: () => 40000, chrome: () => 'C:\\Chrome\\chrome.exe', profile: () => '../../evil' }); await open('github', t.deps); assert.deepEqual(t.launched, [['C:\\Chrome\\chrome.exe', ['https://github.com/']]], 'a profile name that is not a profile is ignored');
  t = rig({ now: () => 50000, chrome: () => '', profile: () => '' }); assert.deepEqual(await open('github', t.deps), { status: 200, say: 'Opening GitHub' }); assert.deepEqual(t.launched, [['explorer.exe', ['https://github.com/']]], 'without Chrome, the default browser');
  ok('GitHub opens in the Chrome profile named in the config, or in the default browser');

  t = rig({ now: () => 52000 + 3000, github: () => 'some-name' }); await open('github', t.deps); assert.deepEqual(t.launched, [['explorer.exe', ['https://github.com/some-name']]]);
  t = rig({ now: () => 59000, github: () => 'x/../evil?a' }); await open('github', t.deps); assert.deepEqual(t.launched, [['explorer.exe', ['https://github.com/']]]);
  t = rig({ now: () => 59000, github: () => 'some-name', chrome: () => 'chrome.exe', profile: () => 'Profile 3' }); assert.deepEqual(await open('mail', t.deps), { status: 200, say: 'Opening your mail in Chrome' }); assert.deepEqual(t.launched, [['chrome.exe', ['--profile-directory=Profile 3', 'https://mail.google.com/mail/']]]);
  ok('GitHub opens your own page when the config names you, and Mail opens Gmail');

  t = rig({ now: () => 60000, find: async () => '' }); assert.deepEqual(await open('netflix', t.deps), { status: 404, say: 'Netflix is not installed on this laptop' }); assert.equal(t.launched.length, 0);
  ok('an app that is not installed says so, and nothing starts');

  const t0 = Date.now(); assert.equal(await find('Netflix'), 'test.netflix'); assert(Date.now() - t0 < 500, 'a saved id is used at once, without asking Windows');
  ok('a Start menu id saved earlier is used at once');

  t = rig({ chrome: () => 'chrome.exe', profile: () => 'Profile 3' }); web('https://mail.google.com/mail/#all/1', t.deps); assert.deepEqual(t.launched[0][1], ['--profile-directory=Profile 3', 'https://mail.google.com/mail/#all/1']); t = rig({ chrome: () => '', profile: () => '" --x' }); web('https://a.example/', t.deps); assert.deepEqual(t.launched, [['explorer.exe', ['https://a.example/']]]);
  { let piped = '', args; const run = (f, a, o, done) => { args = a; return { stdin: { on() {}, end(s) { piped = s; done(null); } } }; }; assert.equal(await copy('Hi"; rm -rf $(x)', run), true); assert.equal(piped, 'Hi"; rm -rf $(x)'); assert(!args.join(' ').includes('rm -rf')); assert.equal(await copy('x', (f, a, o, done) => ({ stdin: { on() {}, end() { done(new Error('no')); } } })), false); }
  ok('our own web pages open in the right Chrome, and copied words never become a command');

  const P = 4765, B = `http://127.0.0.1:${P}`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deskbot-apps-')), pinFile = path.join(dir, 'pin.json');
  const srv = spawn('node', [path.join(__dirname, 'server.js')], { stdio: 'ignore', env: { ...process.env, DESK_BOT_TEST: '1', DESK_BOT_PORT: String(P), DESK_BOT_DATA: pinFile, DESK_BOT_GMAIL_DIR: dir, DESK_BOT_CLAUDE_DIR: path.join(dir, 'projects') } });
  try {
    for (let i = 0; i < 50; i++) try { await fetch(B); break; } catch { await new Promise(r => setTimeout(r, 100)); }
    const hdr = { 'Content-Type': 'application/json' };
    const post = (body, token) => fetch(B + '/api/open', { method: 'POST', headers: { ...hdr, ...(token && { 'X-Token': token }) }, body: JSON.stringify(body) });
    const { token } = await (await fetch(B + '/api/pair', { method: 'POST', headers: hdr, body: JSON.stringify({ pin: '2468' }) })).json(); assert(token);
    assert.equal((await post({ app: 'netflix' })).status, 401, 'the phone must be paired');
    assert.equal((await post({ app: 'nope' }, token)).status, 400, 'a name it does not know');
    let r = await post({ app: 'netflix' }, token); assert.equal(r.status, 200); assert.deepEqual(await r.json(), { say: 'Opening Netflix on your laptop' });
    r = await post({ app: 'netflix' }, token); assert.deepEqual(await r.json(), { say: 'Already opening Netflix' });
    ok('the server opens an app only for a paired phone, and only by name');
    console.log('apps: ALL PASSED');
  } catch (e) { console.error('FAILED', e); process.exitCode = 1; }
  finally { srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(idsFile, { force: true }); }
})();
