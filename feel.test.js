// Run: node feel.test.js   How the days felt, worries, good things: what is kept, when a worry comes back, and what is refused.
const test = require('node:test'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), createFeel = require('./feel.js');
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
test('one answer a day, and it can be changed, skipped or taken back', () => {
  const f = createFeel(), T = at(22, 21); assert.equal(f.view(T).asked, false); assert(f.act({ did: 'mood', n: 4 }, T)); assert.deepEqual([f.view(T).mood, f.view(T).asked], [4, true]);
  assert.equal(f.view(at(23, 2)).mood, 4, '2 AM still belongs to the day before'); assert.equal(f.view(at(23, 9)).asked, false); f.act({ did: 'mood', n: 2, day: '2026-12-20' }, T); assert.equal(f.view(T).moods['2026-12-20'], 2); f.act({ did: 'mood', n: 0 }, T); assert.equal(f.view(T).asked, false);
  f.act({ did: 'skip' }, T); assert.deepEqual([f.view(T).mood, f.view(T).asked], [0, true]);
  for (const bad of [{ n: 6 }, { n: -1 }, { n: 2.5 }, { n: '4' }, {}, { n: 3, day: '2025-1-1' }, { n: 3, day: '__proto__' }, { n: 3, day: '2026-12-23' }]) assert(!f.act({ did: 'mood', ...bad }, T), JSON.stringify(bad));
});
test('a worry stays away until tomorrow', () => {
  const f = createFeel(), T = at(22, 23); assert(f.act({ did: 'worry', text: ' The exam ' }, T)); let v = f.view(T); assert.deepEqual([v.worries[0].text, v.due], ['The exam', 0]); assert.equal(f.view(at(23, 3)).due, 0, 'the same night'); assert.equal(f.view(at(23, 9)).due, 1);
  f.act({ did: 'keep' }, at(23, 9)); assert.equal(f.view(at(23, 20)).due, 0); assert.equal(f.view(at(24, 9)).due, 1); assert(f.act({ did: 'letgo', id: v.worries[0].id }, at(24, 9))); assert(!f.act({ did: 'letgo', id: v.worries[0].id }, at(24, 9))); assert.equal(f.view(at(24, 9)).worries.length, 0);
  for (let i = 0; i < 22; i++) f.act({ did: 'worry', text: 'x' }, T + i); assert.equal(f.view(T).worries.length, 20); assert.equal(new Set(f.view(T).worries.map(w => w.id)).size, 20); assert(!f.act({ did: 'worry', text: { a: 1 } }, T)); assert(!f.act({ did: 'good', text: '  ' }, T));
});
test('hard days are noticed, quiet time ends by itself, contacts are checked', () => {
  const f = createFeel(), T = at(22, 21); for (const [d, n] of [[22, 2], [21, 1], [20, 4]]) f.act({ did: 'mood', n, day: `2026-12-${d}` }, T); assert.equal(f.view(T).heavy, false); f.act({ did: 'mood', n: 2, day: '2026-12-18' }, T); assert.equal(f.view(T).heavy, true); assert.equal(f.view(at(26, 21)).heavy, false);
  f.act({ did: 'quiet', min: 10 }, T); assert(f.quiet(T + 9 * 60e3)); assert(!f.quiet(T + 10 * 60e3)); f.act({ did: 'quiet', min: 0 }, T); assert(!f.quiet(T + 1)); assert(!f.act({ did: 'quiet', min: 600 }, T));
  assert(f.act({ did: 'person', name: 'Ravi', phone: '+91 98765 43210' }, T)); assert(!f.act({ did: 'person', name: 'x', phone: 'javascript:alert(1)' }, T)); assert(f.act({ did: 'help', name: '', phone: '' }, T)); assert(!f.act({ did: 'constructor' }, T));
  f.act({ did: 'good', text: 'Tea with Ravi' }, T); assert(f.view(T).good); f.act({ did: 'forget' }, T); assert.deepEqual([f.view(T).count, f.view(T).goods.length, f.view(T).person.name], [0, 0, 'Ravi']);
});
test('links need two weeks, both kinds of days and a clear difference', () => {
  const f = createFeel(), T = at(22, 21), past = []; for (let i = 0; i < 13; i++) { const day = `2026-12-${9 + i}`, good = i % 2 === 0; f.act({ did: 'mood', n: good ? 5 : 3, day }, T); past.push({ day, moves: 6, drinks: 5, sleep: { min: good ? 450 : 330 } }); }
  assert.deepEqual(f.view(T, past).links, []); f.act({ did: 'mood', n: 4 }, T); assert.deepEqual(f.view(T, past).links, ['sleep']); assert.deepEqual(f.view(T, past.map(p => ({ ...p, sleep: null }))).links, []);
});
test('it survives a restart and a broken file', () => {
  const file = path.join(os.tmpdir(), `feel-${process.pid}.json`); try { const f = createFeel(file); f.act({ did: 'worry', text: 'x' }, at(22, 23)); assert.equal(createFeel(file).view(at(23, 9)).due, 1); fs.writeFileSync(file, '{broken'); assert.equal(createFeel(file).view(0).count, 0); } finally { fs.rmSync(file, { force: true }); }
});
