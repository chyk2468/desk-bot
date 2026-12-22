// node apps.test.js   The apps an owner puts on the phone. Nothing real starts: stand-ins are used, and the server runs in test mode.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const { open, web, copy, search, byId, siteIcon, older, useful, pretend } = require('./apps.js'), createTiles = require('./apptiles.js'), { address, readable } = createTiles, { newer } = require('./updates.js');
const ok = what => console.log('ok', what), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deskbot-apps-'));
const rig = (over = {}) => { const launched = []; return { launched, deps: { ...pretend, launch: (f, a) => launched.push([f, a]), ...over } }; };
const PNG = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(40)]);
(async () => {
  for (const good of ['github.com/some-name', 'https://a.example/x?y=1', 'http://localhost:3000', '192.168.1.4:8123']) assert(address(good), good);
  for (const bad of ['', 'spotify', 'javascript:alert(1)', 'file:///c:/x', 'ms-settings:display', 'https://me:secret@a.example', 'a b.com', 'https://a.example/' + 'x'.repeat(600), null, {}]) assert.equal(address(bad), '', String(bad));
  ok('only plain web addresses are taken');

  const file = path.join(dir, 'tiles.json'), icons = path.join(dir, 'icons'), make = (o = {}) => createTiles({ file, icons, ...o }); let t = make(); fs.mkdirSync(icons);
  const a = t.add({ app: { name: 'Spotify', id: 'x.spotify' } }).tile, b = t.add({ web: 'github.com/some-name' }).tile; assert.equal(b.name, 'GitHub'); assert.equal(b.web, 'https://github.com/some-name');
  assert.match(t.add({ web: 'https://github.com/some-name' }).problem, /already/); assert.match(t.add({ web: 'nope' }).problem, /web address/);
  assert(t.rename(b.id, '  My\u202e code ')); assert.equal(t.get(b.id).name, 'My code'); assert.equal(t.rename(b.id, ' '), false); assert(t.move(b.id, -1)); assert.equal(t.move(b.id, -1), false); assert.deepEqual(t.names().map(x => x.name), ['My code', 'Spotify']);
  const gone = t.remove(b.id); assert.equal(t.names().length, 1); assert(t.restore(gone)); assert.deepEqual(t.names().map(x => x.name), ['My code', 'Spotify']); assert.equal(t.restore(gone), false); assert.equal(t.restore({ tile: { id: '../x', name: 'x', web: 'https://a.example' }, at: 0 }), false);
  assert.equal(JSON.stringify(t.names()).includes('github.com'), false, 'the phone never sees what a tile starts'); assert.deepEqual(make().names(), t.names(), 'kept on the disk');
  for (let i = 0; t.names().length < 12; i++) assert(t.add({ web: `a${i}.example` }).tile); assert.match(t.add({ web: 'last.example' }).problem, /room for 12/);
  ok('add, rename, move, remove, undo, at most 12, and kept after a restart');

  fs.writeFileSync(path.join(icons, a.id), PNG); assert.equal(t.icon(a.id).type, 'image/png'); assert.equal(t.icon('../tiles.json'), null); assert.equal(readable(Buffer.from('<svg onload=alert(1)>')), null); assert.equal(readable(Buffer.alloc(0)), null); assert.equal(readable(Buffer.concat([PNG, Buffer.alloc(3e5)])), null);
  const site = pages => ({ ...pretend, fetch: async u => { const v = pages[u]; return { ok: v !== undefined, status: 404, url: u, body: (async function* () { yield Buffer.from(v); })() }; } });
  assert.deepEqual(await siteIcon('https://a.example/me', site({ 'https://a.example/me': '<link rel="icon" href="/s.ico" sizes="16x16"><link rel="apple-touch-icon" href="/big.png">', 'https://a.example/big.png': PNG })), PNG); assert.deepEqual(await siteIcon('https://a.example/me', site({ 'https://a.example/favicon.ico': PNG })), PNG);
  assert.equal(await siteIcon('https://a.example/', site({ 'https://a.example/': '<link rel=icon href="javascript:x">', 'https://a.example/favicon.ico': '<svg/>' })), null);
  ok('icons are judged by what is in them, and a site gives its biggest one');

  const m = createTiles({}); m.add({ web: 'mail.google.com', name: 'Mail' }); m.add({ web: 'n.example', name: 'Netflix' }); m.add({ web: 'v.example', name: 'Visual Studio Code' });
  for (const [w, n] of [['gmail', 'Mail'], ['my gmail', 'Mail'], ['mail', 'Mail'], ['NETFLIX', 'Netflix'], ['the netflix app', 'Netflix'], ['visual studio', 'Visual Studio Code']]) assert.equal(m.match(w)?.name, n, w); for (const w of ['the discussion', 'x', '', 'net', 'my email settings']) assert.equal(m.match(w), null, w);
  ok('spoken names find the right app, and other words find none');

  assert.deepEqual(open(null), { status: 400, say: '' }); let r = rig({ now: () => 10000 }); const S = { id: 'aa', name: 'Spotify', app: 'x.spotify' };
  assert.deepEqual(open(S, r.deps), { status: 200, say: 'Opening Spotify on your laptop' }); assert.deepEqual(r.launched, [['explorer.exe', ['shell:AppsFolder\\x.spotify']]]);
  assert.deepEqual(open(S, { ...r.deps, now: () => 11000 }), { status: 200, say: 'Already opening Spotify' }); assert.equal(r.launched.length, 1, 'a double tap opens one window'); open(S, { ...r.deps, now: () => 15000 }); assert.equal(r.launched.length, 2);
  const W = { id: 'bb', name: 'W', web: 'https://a.example/' }, go = o => { const x = rig({ now: () => 1e6 * Math.random() * 1e6, ...o }); const v = open({ ...W, id: 'w' + Math.random() }, x.deps); return [x.launched[0], v]; };
  assert.deepEqual(go({ chrome: () => 'c.exe', profile: () => 'Profile 5' })[0], ['c.exe', ['--profile-directory=Profile 5', W.web]]); assert.deepEqual(go({ chrome: () => 'c.exe' })[0], ['explorer.exe', [W.web]], 'no profile named: the default browser'); assert.deepEqual(go({ chrome: () => 'c.exe', profile: () => '" --x' })[0], ['explorer.exe', [W.web]]);
  assert.deepEqual(go({ os: 'darwin' })[0], ['open', [W.web]]); assert.deepEqual(go({ os: 'linux' })[0], ['xdg-open', [W.web]]); assert.equal(open({ ...S, id: 'zz' }, rig({ os: 'linux' }).deps).status, 404);
  ok('apps and pages open the right way on Windows, Mac and Linux');

  assert.deepEqual((await search('spot', pretend)).map(x => x.name), ['Spotify']); assert.deepEqual((await search('', pretend)).map(x => x.name), ['WhatsApp', 'Spotify']); assert.equal(await byId('cmd.exe', pretend), null); assert.equal((await byId('test.notes', pretend)).name, 'Sample Notes');
  assert.deepEqual(useful([{ name: 'A', id: 'a' }, { name: 'Uninstall A', id: 'b' }, { name: 'A Website', id: 'c' }, { name: 'D', id: 'https://d.example' }, { name: 'E', id: 'e" x' }, { name: 5, id: 'f' }, null]).map(x => x.name), ['A']);
  const old = path.join(dir, 'old'); fs.mkdirSync(old); assert.deepEqual(older(old), [], 'a new owner starts with an empty page'); fs.writeFileSync(path.join(old, 'pin.json'), '{}'); fs.writeFileSync(path.join(old, 'apps.json'), '{"Netflix":"n.id"}'); fs.writeFileSync(path.join(old, 'config.json'), '{"github":"some-name"}');
  assert.deepEqual(createTiles({ file: path.join(old, 'tiles.json'), start: () => older(old) }).list().map(x => x.name + x.web), ['Netflix', 'GitHubhttps://github.com/some-name', 'Mailhttps://mail.google.com/mail/']); ok('search, and an older copy keeps its apps');

  assert(newer('v1.2.0', '1.1.9') && newer('2.0.0', '1.9.9') && !newer('1.1.0', '1.1.0') && !newer('1.0.9', '1.1.0') && !newer('<b>', '1.0.0') && !newer(undefined, '1.0.0')); ok('only a newer version is announced');

  r = rig({ chrome: () => 'chrome.exe', profile: () => 'Profile 3' }); web('https://mail.google.com/mail/#all/1', r.deps); assert.deepEqual(r.launched[0][1], ['--profile-directory=Profile 3', 'https://mail.google.com/mail/#all/1']);
  { let piped = '', args; const run = (f, x, o, done) => { args = x; return { stdin: { on() {}, end(s) { piped = s; done(null); } } }; }; assert.equal(await copy('Hi"; rm -rf $(x)', run), true); assert.equal(piped, 'Hi"; rm -rf $(x)'); assert(!args.join(' ').includes('rm -rf')); assert.equal(await copy('x', (f, x, o, done) => ({ stdin: { on() {}, end() { done(new Error('no')); } } })), false); }
  ok('copied words never become a command');

  const P = 4765, B = `http://127.0.0.1:${P}`;
  const srv = spawn('node', [path.join(__dirname, 'server.js')], { stdio: 'ignore', env: { ...process.env, DESK_BOT_TEST: '1', DESK_BOT_PORT: String(P), DESK_BOT_DATA: path.join(dir, 'pin.json'), DESK_BOT_GMAIL_DIR: dir, DESK_BOT_CLAUDE_DIR: path.join(dir, 'projects') } });
  try {
    for (let i = 0; i < 50; i++) try { await fetch(B); break; } catch { await new Promise(x => setTimeout(x, 100)); }
    const send = (url, body, h) => fetch(B + url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(body) }), W2 = { Origin: B, 'X-Desk-App': '1', 'X-Desk-Window': '1' }, edit = b => send('/api/apps', b, W2);
    const { token } = await (await send('/api/pair', { pin: '246810' })).json(), me = { 'X-Token': token }; assert(token);
    for (const h of [me, { ...W2, Origin: 'https://evil.example' }, { ...W2, 'X-Desk-Window': '' }, { 'X-Desk-Window': '1', Origin: B }]) assert.equal((await send('/api/apps', { did: 'add', web: 'a.example' }, h)).status, 403, 'only the laptop window edits');
    assert.equal((await edit({ did: 'add', app: 'cmd.exe' })).status, 400); const v = await (await edit({ did: 'add', app: 'test.spotify' })).json(); assert.equal(v.tiles[0].name, 'Spotify'); assert.equal((await (await edit({ did: 'search', text: 'note' })).json()).found[0].name, 'Sample Notes');
    const id = v.tiles[0].id, status = h => fetch(B + '/api/status', { headers: h }).then(x => x.json()); assert.deepEqual((await status(me)).tiles, [{ id, name: 'Spotify', icon: false }]); assert.equal((await status({})).tiles, null);
    assert.equal((await send('/api/open', { app: id })).status, 401); for (const bad of ['nope', 'test.spotify', { toString: 1 }, null]) assert.equal((await send('/api/open', { app: bad }, me)).status, 400); assert.deepEqual(await (await send('/api/open', { app: id }, me)).json(), { say: 'Opening Spotify on your laptop' });
    assert.equal((await fetch(B + '/api/icon?id=' + id)).status, 401); assert.equal((await fetch(B + '/api/icon?id=' + id, { headers: me })).status, 404); assert.equal((await fetch(B + '/api/icon?id=../pin.json', { headers: me })).status, 404);
    ok('the server: only the window edits, only a paired phone opens, and only by id');
    console.log('apps: ALL PASSED');
  } catch (e) { console.error('FAILED', e); process.exitCode = 1; }
  finally { srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
})().catch(e => { console.error('FAILED', e); process.exit(1); });
