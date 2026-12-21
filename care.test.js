// Run: node care.test.js   Plays whole days in fast-forward and checks water and break timing.
const assert = require('assert'), createCare = require('./care.js'), MIN = 60e3;
const at = (h, m = 0, d = 18) => new Date(2026, 11, d, h, m).getTime(), clock = t => new Date(t).toTimeString().slice(0, 5);
// Runs minute by minute (30 s steps). person(t) gives idle seconds; react(view, t, care) may press buttons.
function day(from, to, person, react = () => {}, errs = () => 0) {
  const c = createCare(), log = []; let was = {};
  for (let t = from; t <= to; t += 30e3) { const v = c.tick(t, person(t), errs(t)); if (v.thirsty && !was.thirsty) log.push(['water', t]); if (v.rest && !was.rest) log.push(['rest:' + v.rest, t]); was = { ...v }; react(v, t, c); }
  return { log, c, water: log.filter(l => l[0] === 'water').map(l => l[1]), rest: log.filter(l => l[0] !== 'water') };
}
const ok = (what, extra = '') => console.log('ok', what, extra), typing = t => (t / 30e3) % 4 === 0 ? 10 : 1, drink = (v, t, c) => { if (v.thirsty) c.act('drank', t); if (v.rest) c.act('rested', t); };

let r = day(at(9), at(23), typing, drink);
assert.equal(r.water.length, 6); assert(r.water.every(t => t >= at(10) && t < at(21))); for (let i = 1; i < 6; i++) assert(r.water[i] - r.water[i - 1] >= 90 * MIN);
ok('a full day gives 6 glasses, 90 minutes apart:', r.water.map(clock).join(' '));
assert(r.rest.length >= 4); for (let i = 1; i < r.rest.length; i++) assert(r.rest[i][1] - r.rest[i - 1][1] >= 60 * MIN); ok('long work offers breaks at least an hour apart:', r.rest.map(x => clock(x[1])).join(' '));
assert(r.rest.every(x => r.water.every(w => w !== x[1]))); ok('water and break never ask together');

assert.equal(day(at(22), at(23, 59), typing).water.length, 0); ok('no water after 9 PM');
assert.equal(day(at(9), at(18), () => 900).log.length, 0); ok('silent while you are away');
r = day(at(10), at(11, 30), () => 1); assert(r.water[0] - at(10, 30) >= 15 * MIN); ok('waits up to 15 minutes for a pause in typing, then asks:', clock(r.water[0]));
r = day(at(10), at(13), typing, () => {}); assert(r.water.length >= 2 && r.water[1] - r.water[0] >= 40 * MIN); ok('ignored: goes quiet, asks again later:', r.water.map(clock).join(' '));
let later = 0; r = day(at(10), at(11, 20), typing, (v, t, c) => { if (v.thirsty && !later) { later = t; c.act('later', t); } }); assert(r.water[1] - later >= 20 * MIN && r.water[1] - later < 25 * MIN); ok('"Later" waits 20 minutes');
r = day(at(10), at(13), t => (t - at(10)) % (60 * MIN) > 53 * MIN ? 400 : typing(t), drink); assert.equal(r.rest.length, 0); ok('real breaks reset the work timer');
r = day(at(10), at(10, 50), typing, drink, () => 6); assert.equal(r.rest[0][0], 'rest:rough'); ok('many errors offer a break sooner:', clock(r.rest[0][1]));
r = day(at(0, 10), at(1, 10), typing, drink); assert.equal(r.rest[0][0], 'rest:late'); ok('late night offers a break sooner');
const c = createCare(); c.tick(at(20), 1); c.act('drank', at(20)); assert.equal(c.tick(at(1, 0, 19), 1).drinks, 1); assert.equal(c.tick(at(8, 0, 19), 1).drinks, 0); ok('the count resets in the morning, not at midnight');
{ const k = createCare(); k.tick(at(20), 1); assert(!k.act('undrank', at(20)), 'nothing to take back'); k.act('drank', at(20)); assert(k.act('undrank', at(20))); assert.equal(k.view().drinks, 0); ok('a glass counted by mistake can be taken back, never below zero'); }
console.log('ALL PASSED');
