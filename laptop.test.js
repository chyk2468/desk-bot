const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), createAppTime = require('./apptime.js'), createSongs = require('./songs.js');
const { qr } = require(fs.existsSync(path.join(__dirname, 'next/qr.js')) ? './next/qr.js' : './public/qr.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-bot-laptop-')), T = new Date(2026, 11, 22, 10).getTime();
// Time in apps
const f = path.join(dir, 'a.json'), a = createAppTime(f); a.tick(T, 'Google Chrome', 0);
for (let i = 1; i <= 100; i++) a.tick(T + i * 6000, i <= 60 ? 'Google Chrome' : 'Figma', 0);
let v = a.view(T); assert.deepEqual(v.apps, [{ name: 'Chrome', mins: 6, today: 6 }, { name: 'Figma', mins: 4, today: 4 }]); assert.equal(v.days[6], 10);
a.tick(T + 606e3, 'Figma', 999); a.tick(T + 9e6, 'Figma', 0); a.tick(T + 9e6 + 3000, '__proto__', 0); a.tick(T + 9e6 + 6000, 'LockApp.exe', 0); assert.equal(a.view(T).days[6], 10);
a.save(); assert.equal(createAppTime(f).view(T).apps.length, 2); assert.equal(a.view(T + 8 * 864e5).apps.length, 0); a.forget(); assert.equal(createAppTime(f).view(T).apps.length, 0);
// Songs
const g = path.join(dir, 's.json'), s = createSongs(g);
assert(s.add('1. Samajavaragamana\n- Naatu Naatu\n\nnaatu naatu\nhttps://youtu.be/abc?x=1&y=2\nhttps://evil.example/x\nfile:///c:/x\njavascript:alert(1)', T)); assert.deepEqual(s.view().map(x => x.name), ['Samajavaragamana', 'Naatu Naatu', 'youtu.be/abc?x=1&y=2', 'file:///c:/x', 'javascript:alert(1)']);
assert.equal(s.url(s.view()[2].id), 'https://youtu.be/abc?x=1&y=2'); for (const x of s.view()) assert.match(s.url(x.id), /^https:\/\/(www\.youtube\.com|youtu\.be)\//); assert.equal(s.url('nope'), '');
const one = s.view()[0]; assert(s.remove(one.id)); assert(!s.remove(one.id)); assert(s.restore({ ...one, link: 'https://evil.example/' }, 0)); assert.equal(s.view()[0].link, ''); assert(s.rename(one.id, 'New')); assert.equal(createSongs(g).view()[0].name, 'New'); assert(!s.add('  \n', T));
// QR: the right size, its three corners, and nothing left empty. A real reader was tried on it too (see README).
const m = qr('http://192.168.137.1:4747'); assert.equal(m.length, 29); assert(m.every(r => r.length === 29 && r.every(x => typeof x === 'boolean'))); assert.equal(qr('x'.repeat(54)), null);
assert.equal(require('crypto').createHash('sha256').update(m.map(r => r.map(Number).join('')).join()).digest('hex').slice(0, 12), 'ec7cf252d2a4');
fs.rmSync(dir, { recursive: true, force: true }); console.log('ALL PASSED');
