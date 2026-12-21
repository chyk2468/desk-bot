// node settings.test.js   Uses its own port and files; never touches the live bot.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const O = require('./public/options.js'), createSettings = require('./settings.js'), file = path.join(os.tmpdir(), `deskbot-set-${process.pid}.json`);
for (const k in O.OPTIONS) assert(O.OPTIONS[k][1].some(([v]) => v === O.NORMAL[k]), `${k} starts with a value it may have`);
{ const s = createSettings(file, O); assert.equal(s.view().at, 0); assert(s.set({ body: 'pink', pin: '1', water: 'maybe', meals: { lunch: ['12:15', '14:00'], dinner: ['21:00', '19:00'], tea: ['10:00', '11:00'] } }, 5));
  assert.deepEqual([s.view().cfg.body, s.view().cfg.water, s.view().cfg.pin, s.view().cfg.meals], ['pink', 'on', undefined, { lunch: ['12:15', '14:00'] }]);
  for (const junk of [null, 5, 'x', [], {}, { pin: 1 }, { __proto__: { body: 'blue' } }, { constructor: 'x' }]) assert.equal(s.set(junk, 9), false);
  s.set({ side: 'right' }, 1); assert.equal(s.view().at, 6, 'a later change always has a later number'); assert.equal(createSettings(file, O).view().cfg.side, 'right', 'kept after a restart'); }
fs.writeFileSync(file, '{broken'); assert.equal(createSettings(file, O).view().cfg.body, 'silver');
(async () => {
  const P = 4756, B = `http://127.0.0.1:${P}`, srv = spawn('node', ['server.js'], { cwd: __dirname, stdio: 'ignore', env: { ...process.env, DESK_BOT_TEST: '1', DESK_BOT_PORT: String(P), DESK_BOT_DATA: file + '.pin' } }); process.on('exit', () => srv.kill());
  for (let i = 0; i < 50; i++) try { await fetch(B); break; } catch { await new Promise(r => setTimeout(r, 100)); }
  const post = (b, h) => fetch(B + '/api/app', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Desk-App': '1', Origin: B, ...h }, body: JSON.stringify(b) }), todo = { to: 'life', did: 'todo', text: 'Buy milk' };
  const r = await post(todo); assert.equal(r.status, 200); const t = (await r.json()).life.todos[0]; assert.equal(t.text, 'Buy milk');
  assert.equal((await (await post({ to: 'life', did: 'rename', id: t.id, text: 'Buy curd' })).json()).life.todos[0].text, 'Buy curd'); assert.equal((await post({ to: 'life', did: 'rename', id: t.id, text: ' ' })).status, 400);
  assert.equal((await post(todo, { Origin: 'https://evil.example' })).status, 403, 'no website can use it'); assert.equal((await post(todo, { 'X-Desk-App': '' })).status, 403); assert.equal((await fetch(B + '/api/app')).status, 403);
  for (const b of [{ to: 'decide', id: '1', behavior: 'allow' }, { to: 'pair', pin: '1234' }, { to: 'press', key: 'lock' }, { to: 'care', did: 'later' }, {}]) assert.equal((await post(b)).status, 400, 'the app cannot do ' + b.to);
  assert.equal((await post({ to: 'care', did: 'drank' })).status, 200); assert.equal((await post({ to: 'care', did: 'undrank' })).status, 200, 'the laptop app can take back a glass');
  assert.equal((await fetch(B + '/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"body":"blue"}' })).status, 401, 'a phone needs the PIN'); assert.equal((await (await fetch(B + '/api/status')).json()).settings, null);
  for (const f of [file, file + '.pin']) fs.rmSync(f, { force: true }); console.log('settings and app: ok'); process.exit();
})().catch(e => { console.error(e); process.exit(1); });
