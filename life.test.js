// Run: node life.test.js   Plays days in fast-forward and checks the personal features.
const assert = require('assert'), createLife = require('./life.js'), MIN = 60e3;
const at = (h, m = 0, d = 18, mo = 11) => new Date(2026, mo, d, h, m).getTime(), hm = t => new Date(t).toTimeString().slice(0, 5), ok = (...a) => console.log('ok', ...a);
const typing = t => t / 5000 % 6 ? 1 : 6; // a short pause every half minute
function run(l, from, to, idle = typing, card = () => false) { const log = []; let was = ''; for (let t = from; t <= to; t += 5000) { l.tick(t, idle(t), card(t)); const n = l.view(t).nudge; if (n && n !== was) log.push([n, t]); was = n; } return log; }
let l = createLife(), log = run(l, at(9), at(23, 59)); const of = k => log.filter(x => x[0] === k).map(x => x[1]);
for (const k of ['brief', 'wrap', 'bed']) assert.equal(of(k).length, 1, k); ok('once a day each:', ['brief', 'wrap', 'bed'].map(k => `${k} ${hm(of(k)[0])}`).join(', '));
assert(of('eyes').length > 10 && of('stretch').length >= 8); ok('eyes every 20 minutes, a move after 50 minutes of sitting:', of('eyes').length, of('stretch').length);
assert.equal(run(createLife(), at(9), at(18), () => 900).length, 0); ok('silent while away');
assert.equal(run(createLife(), at(9), at(11), () => 1, () => true).length, 0); ok('never talks over a water or break question');
l = createLife(); l.act({ did: 'me', bed: '00:30' }, 0); log = run(l, at(22), at(1, 0, 19)); assert(['00:30', '00:31'].includes(hm(log.find(x => x[0] === 'bed')[1]))); ok('a bedtime after midnight works');
l = createLife(); l.tick(at(10), 1); l.act({ did: 'ok' }, at(10)); l.act({ did: 'focus', minutes: 25 }, at(10)); log = run(l, at(10), at(10, 24)); assert.equal(log.length, 0); assert.equal(l.view(at(10, 24)).focus.kind, 'work');
run(l, at(10, 24), at(10, 26)); assert.equal(l.view(at(10, 26)).focus.kind, 'rest'); assert.equal(l.view(at(10, 26)).coins, 5); run(l, at(10, 26), at(10, 31)); assert.equal(l.view(at(10, 31)).focus, null); ok('focus is quiet, then rests, then ends');
l = createLife(); assert(!l.act({ did: 'todo', text: '  ' }, 0)); assert(l.act({ did: 'todo', text: 'Call home' }, 0)); const id = l.view(0).todos[0].id; assert(l.act({ did: 'finish', id }, 0)); assert(!l.act({ did: 'finish', id }, 0)); assert.equal(l.view(0).coins, 3); ok('finishing a to-do pays once');
assert(!l.act({ did: 'wear', item: 'crown' }, 0)); assert(!l.act({ did: 'wear', item: 'constructor' }, 0)); assert(!l.act({ did: 'constructor' }, 0)); for (let i = 0; i < 40; i++) l.jobDone(); assert(l.act({ did: 'wear', item: 'glasses' }, 0)); assert.equal(l.view(0).coins, 13); l.act({ did: 'wear', item: '' }, 0); assert(l.act({ did: 'wear', item: 'glasses' }, 0)); assert.equal(l.view(0).coins, 13); ok('outfits cost coins once');
l = createLife(); for (const day of [18, 19, 20]) l.tick(at(10, 0, day), 1); assert.equal(l.view(0).streak, 3); l.tick(at(10, 0, 23), 1); assert.equal(l.view(0).streak, 1); ok('streak counts days in a row');
l.act({ did: 'me', birthday: '03-07' }, 0); assert.equal(l.view(at(9, 0, 7, 2)).festival, 'birthday'); assert.equal(l.view(at(9, 0, 25)).festival, 'xmas'); assert.equal(l.view(at(9, 0, 18)).festival, ''); ok('birthday and festivals');
{ const L = createLife(); L.act({ did: 'todo', text: 'Pay rent' }, 0); const t = L.view(0).todos[0]; L.act({ did: 'finish', id: t.id }, 0); const paid = L.view(0).coins;
  assert(L.act({ did: 'reopen', id: t.id }, 0)); assert.equal(L.view(0).todos[0].done, false); assert.equal(L.view(0).coins, Math.max(0, paid - 3)); assert(!L.act({ did: 'reopen', id: t.id }, 0), 'only a finished to-do reopens');
  L.act({ did: 'remove', id: t.id }, 0); assert.equal(L.view(0).todos.length, 0); assert(L.act({ did: 'restore', id: t.id, text: t.text, done: false }, 0)); assert.deepEqual(L.view(0).todos.map(x => [x.id, x.text]), [[t.id, 'Pay rent']]);
  assert(!L.act({ did: 'restore', id: t.id, text: 'again' }, 0), 'the same id cannot come back twice'); assert(!L.act({ did: 'restore', id: 'new', text: '  ' }, 0), 'empty text is refused'); assert(!L.act({ did: 'restore', id: 5, text: 'x' }, 0), 'the id must be text');
  ok('to-dos: reopen takes the coins back, and a removal can be taken back once'); }
{ const L = createLife(), me = () => L.view(0).me; assert(!me().met); assert(L.act({ did: 'me', name: 'Asha', bed: '22:45', wants: ['water', 'sleep', 'nonsense', 'water', 5], met: true }, 0)); assert.deepEqual([me().name, me().bed, me().wants, me().met], ['Asha', '22:45', ['sleep', 'water'], true]);
  L.act({ did: 'me', wants: 'all' }, 0); assert.deepEqual(me().wants, ['sleep', 'water']); L.act({ did: 'me', city: 'Pune' }, 0); assert.equal(me().met, true); ok('the first meeting is remembered, and only real choices count'); }
{ let L = createLife(); L.tick(at(9), 1); assert.equal(L.view(at(9)).nudge, ''); L.tick(at(9, 5), 1); assert.equal(L.view(at(9, 5)).nudge, ''); L.tick(at(9, 6), 6); assert.equal(L.view(at(9, 6)).nudge, 'brief'); ok('it waits for a pause in typing');
  L = createLife(); log = run(L, at(9), at(9, 30), () => 1); assert.equal(hm(log[0][1]), '09:10'); ok('but not longer than 10 minutes');
  L = createLife(); log = []; for (let t = at(9), was = ''; t < at(21); t += 5000) { L.tick(t, typing(t)); const n = L.view(t).nudge; if (n === 'stretch' && was !== n) { log.push(t); L.act({ did: 'skip' }, t); } was = n; } assert.equal(log.length, 3); assert((log[0] - at(9)) / MIN >= 50 && (log[0] - at(9)) / MIN < 60); ok('"Not now" three times: no more moving today');
  L.tick(at(8, 0, 19), 6); log = run(L, at(8, 0, 19), at(10, 0, 19)); assert(log.some(x => x[0] === 'stretch')); ok('tomorrow it asks again');
  L = createLife(); log = []; for (let t = at(9), was = ''; t < at(12); t += 5000) { L.tick(t, typing(t), false, true); const n = L.view(t).nudge; if (n !== was) log.push(n); was = n; } assert(!log.includes('stretch') && log.includes('eyes')); ok('unwell: nothing asks you to move'); }
console.log('ALL PASSED');
