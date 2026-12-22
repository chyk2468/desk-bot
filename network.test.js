// node network.test.js   What somebody else on the same Wi-Fi can and cannot do. Uses its own port and files.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const P = 4758, B = `http://127.0.0.1:${P}`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deskbot-net-')), logs = path.join(dir, 'projects', 'demo'); fs.mkdirSync(logs, { recursive: true });
fs.writeFileSync(path.join(logs, 'aaaaaaaa-1.jsonl'), [{ type: 'custom-title', customTitle: 'Secret plan' }, { type: 'user', message: { content: 'go' } }].map(o => JSON.stringify(o)).join('\n') + '\n');
const srv = spawn('node', ['server.js'], { cwd: __dirname, stdio: 'ignore', env: { ...process.env, DESK_BOT_TEST: '1', DESK_BOT_PORT: String(P), DESK_BOT_NETWORK: 'wifi', DESK_BOT_CODE: '1', DESK_BOT_DATA: path.join(dir, 'pin.json'), DESK_BOT_GMAIL_DIR: dir, DESK_BOT_CLAUDE_DIR: path.join(dir, 'projects') } });
process.on('exit', () => { srv.kill(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} });
const host = h => new Promise((ok, no) => http.get(B, { headers: { Host: h } }, r => { r.resume(); ok(r.statusCode); }).on('error', no));
const pair = (o = {}) => fetch(B + '/api/pair', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: '246810', ...o }) }), app = h => fetch(B + '/api/app', { headers: { 'X-Desk-App': '1', ...h } }).then(r => r.json()), status = t => fetch(B + '/api/status', { headers: { 'X-Token': t || '' } }).then(r => r.json());
(async () => {
  for (let i = 0; i < 50; i++) try { await fetch(B); break; } catch { await new Promise(r => setTimeout(r, 100)); }
  const name = os.hostname().replace(/\.local$/i, '');
  for (const good of [`127.0.0.1:${P}`, `localhost:${P}`, `192.168.1.5:${P}`, `10.0.0.9:${P}`, `${name}.local:${P}`]) assert.equal(await host(good), 200, good);
  for (const bad of [`evil.example:${P}`, `10.evil.example:${P}`, `192.168.1.5.evil.example:${P}`, `other-${name}.local:${P}`, '192.168.1.5:80', `8.8.8.8:${P}`]) assert.equal(await host(bad), 403, bad);
  assert.equal((await app()).code, null, 'an AI app does not see the code'); assert.equal((await status()).needCode, true);
  const a = await app({ 'X-Desk-Window': '1' }); assert.match(a.code, /^\d{6}$/); assert.equal(a.pin, false);
  for (const o of [{}, { code: '12' }, { code: { toString: 1 } }]) { const r = await pair(o); assert.equal(r.status, 403, 'a stranger cannot choose the first PIN'); assert.equal((await r.json()).code, true); }
  for (const pin of [{ toString: 1 }, 246810, null, '1234']) assert.equal((await pair({ pin, code: a.code })).status, 403); assert.equal((await fetch(B)).status, 200, 'odd input does not stop the server');
  const { token } = await (await pair({ code: a.code })).json(); assert(token, 'the owner can, with the code from the laptop'); assert.equal((await app({ 'X-Desk-Window': '1' })).code, null);
  assert.equal((await status()).claude[0].title, 'Claude', 'no titles without the PIN'); assert.equal((await status(token)).claude[0].title, 'Secret plan');
  for (const url of a.links.filter(u => /\d:\d+$/.test(u) && !/local/.test(u))) { const r = await fetch(url, { signal: AbortSignal.timeout(3000) }); assert.equal(r.status, 200, url); assert.equal((await fetch(url + '/api/app', { headers: { 'X-Desk-App': '1' } })).status, 403, 'the laptop app is for this laptop only'); }
  // Port and addresses, without touching this computer's own.
  const { choose, read } = require('./port.js'), { addresses } = require('./addresses.js'), card = (address, o) => [{ family: 'IPv4', address, mac: 'aa:bb:cc:00:11:22', netmask: '255.255.255.0', ...o }], d = n => { const p = path.join(dir, n); fs.mkdirSync(p); return p; }, one = d('p1'), two = d('p2');
  assert.equal(choose(one, p => p !== 4747), 4757); assert.equal(choose(one, () => true), 4757, 'the port stays the same'); assert.equal(read(one), 4757); fs.writeFileSync(path.join(two, 'pin.json'), '{}'); assert.equal(choose(two, () => false), 4747, 'a phone that knows the address keeps it');
  assert.deepEqual(addresses({ 'Some VPN 5': card('10.9.0.2'), 'Quick Link': card('10.5.0.2', { netmask: '255.255.255.255' }), 'Local Area Connection* 2': card('192.168.137.1'), 'Wi-Fi': card('192.168.1.20'), 'vEthernet (WSL)': card('172.20.0.1'), 'Loopback': card('127.0.0.1') }), ['192.168.1.20', '192.168.137.1', '10.5.0.2']);
  console.log(`network: ok, ${a.links.length} address(es)`); process.exit();
})().catch(e => { console.error(e); process.exit(1); });
