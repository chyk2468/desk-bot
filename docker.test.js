// node docker.test.js   The two doors of the Docker copy, tried without Docker. Uses its own ports and files.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const P = 4760, L = `http://127.0.0.1:${P}`, F = `http://127.0.0.1:${P + 1}`, pin = path.join(os.tmpdir(), `deskbot-docker-${process.pid}.json`);
const srv = spawn('node', ['server.js'], { cwd: __dirname, stdio: 'ignore', env: { ...process.env, DESK_BOT_DOCKER: '1', DESK_BOT_TEST: '1', DESK_BOT_CODE: '1', DESK_BOT_ADDRESS: '192.168.1.9', DESK_BOT_PORT: String(P), DESK_BOT_DATA: pin, DESK_BOT_GMAIL_DIR: os.tmpdir() } });
process.on('exit', () => { srv.kill(); fs.rmSync(pin, { force: true }); });
const post = (u, b, h) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(b) }).then(r => r.status), app = { 'X-Desk-App': '1', 'X-Desk-Window': '1' };
(async () => {
  for (let i = 0; i < 50; i++) try { await fetch(F); break; } catch { await new Promise(r => setTimeout(r, 100)); }
  assert.equal((await fetch(F)).status, 200); assert.equal((await fetch(F + '/api/app', { headers: app })).status, 403, 'a phone cannot use the laptop app');
  assert.equal(await post(F + '/api/app', { to: 'life', did: 'todo', text: 'x' }, { ...app, Origin: L }), 403); assert.equal(await post(F + '/api/pair', { pin: '246810' }), 403, 'the code from the laptop is missing');
  for (const door of [L, F]) assert.equal(await post(door + '/hook/permission', {}, { 'X-Desk-Bot': '1' }), 403, 'requests stay on the laptop');
  const a = await (await fetch(L + '/api/app', { headers: app })).json(); assert.deepEqual(a.links, [`http://192.168.1.9:${P + 1}`]); assert.equal(await post(L + '/api/app', { to: 'life', did: 'todo', text: 'x' }, { ...app, Origin: L }), 200); assert.equal(await post(F + '/api/pair', { pin: '246810', code: a.code }), 200);
  console.log('docker doors: ok'); process.exit();
})().catch(e => { console.error(e); process.exit(1); });
