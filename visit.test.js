// node visit.test.js
Object.defineProperty(process, 'platform', { value: 'win32' }); process.env.TZ = 'Asia/Kolkata'; // the same on every computer
const assert = require('assert'), { EventEmitter } = require('events'), { start, check } = require('./visit.js');
const good = { kind: 'mail', text: 'New mail from Asha', body: 'silver', side: 'right' };
assert.deepEqual(check(good), good); assert.equal(check({ ...good, body: '../data' }), null); assert.equal(check({ ...good, body: 'gold' }), null); assert.equal(check({ ...good, kind: 'walk' }), null); assert.equal(check({ ...good, text: '' }), null); assert.equal(check({ ...good, text: 'x'.repeat(999) }).text.length, 140);
const fake = says => { const p = new EventEmitter(), io = () => Object.assign(new EventEmitter(), { setEncoding() { return this; } }); Object.assign(p, { stdout: io(), stderr: io(), stdin: Object.assign(new EventEmitter(), { end(s) { p.sent = s; setImmediate(() => { p.stdout.emit('data', says); if (says.startsWith('no')) p.emit('close'); }); } }), kill() { p.emit('close'); } }); return p; };
const go = (b, says) => new Promise(ok => { const p = fake(says); start(b, ms => ok([ms, p]), () => p); });
(async () => {
  assert.equal((await go(good, 'no 2\r\n'))[0], 0, 'a full-screen app keeps it home');
  const [ms, p] = await go(good, 'go 12200\r\n'); assert.equal(ms, 12200, 'and being sent home does not count as a visit'); assert.equal(JSON.parse(p.sent).text, good.text);
  assert.equal((await go(good, 'go 1\r\n'))[0], 0, 'already there'); p.emit('close'); assert.equal((await go(good, 'go 1\r\n'))[0], 0, 'too soon'); const t = await go({ ...good, trial: true }, 'go 5\r\n'); assert.equal(t[0], 5); t[1].emit('close');
  const w = await go({ ...good, kind: 'water' }, 'go 7\r\n'); assert.equal(w[0], 7, 'care does not wait for news'); w[1].emit('close'); const m = await go({ ...good, kind: 'eyes' }, 'go 8\r\n'); assert.equal(m[0], 8); m[1].emit('close');
  console.log('visit: ok'); process.exit();
})().catch(e => { console.error(e); process.exit(1); });
