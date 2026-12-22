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
// ---- Sleep and movement, worked out from the times the laptop was used ----
// uses: [from, to] pairs with typing in between; everything else is an empty chair.
function live(uses, o = { bed: '23:30' }) { const c = createCare(); let v; for (const [a, b] of uses) for (let t = a; t <= b; t += 30e3) v = c.tick(t, 1, 0, o); return { c, v: v || c.view() }; }
const D = (h, m, d = 18) => at(h, m, d), hm = t => clock(t);
{ let r = live([[D(20), D(1, 20, 19)], [D(8, 5, 19), D(8, 10, 19)]]); assert.equal(hm(r.v.sleep.from), '01:20'); assert.equal(hm(r.v.sleep.to), '08:05'); assert.equal(r.v.sleep.min, 405); ok('a late night: asleep from the last use to the first use:', r.v.sleep.min / 60, 'h');
  assert.equal(r.v.moves, 0, 'waking up is not a walk'); assert.equal(r.v.moveGoal, 8);
  r = live([[D(18), D(19)], [D(7, 0, 19), D(7, 5, 19)]]); assert.equal(hm(r.v.sleep.from), '23:30'); ok('laptop closed early: counted from your bedtime, not from the evening');
  r = live([[D(18), D(19)], [D(14, 0, 19), D(14, 5, 19)]]); assert(r.v.sleep.unsure); assert.equal(r.v.sleep.min, 0); ok('first use at 2 PM: it does not guess, it asks');
  r = live([[D(20), D(23)], [D(9, 0, 19), D(9, 30, 19)], [D(14, 30, 19), D(14, 35, 19)]]); assert.equal(hm(r.v.sleep.to), '09:00'); assert.equal(r.v.moves, 1); ok('hours in class are not a second sleep');
  r = live([[D(20), D(22, 30)], [D(4, 30, 19), D(5, 10, 19)]]); assert.equal(hm(r.v.sleep.to), '04:30'); assert.equal(r.v.sleep.min, 300); ok('up before 5 AM: the night is kept when the new day starts');
  r = live([[D(20), D(5, 30, 19)], [D(12, 0, 19), D(12, 5, 19)]]); assert.equal(r.v.sleep.min, 390); ok('asleep only after 5 AM still counts');
  r = live([[D(20), D(23)], [D(8, 0, 19), D(8, 5, 19)]], { bed: '23:30', guess: true }); assert(!r.v.sleep); assert.equal(r.v.moves, 0); ok('a laptop that cannot tell whether you are there claims nothing');
  r = live([[D(10), D(10, 30)], [D(10, 33), D(11)], [D(11, 6), D(11, 30)], [D(12, 15), D(12, 20)]]); assert.equal(r.v.moves, 2); ok('five minutes away is one movement, three minutes is none');
  const k = r.c, now = D(12, 21); assert(k.act('moved', now)); assert.equal(k.view().moves, 3); assert(k.act('unmoved', now)); assert.equal(k.view().moves, 2); for (let i = 0; i < 30; i++) k.act('unmoved', now); assert.equal(k.view().moves, 0); assert(!k.act('unmoved', now)); ok('a walk you add can be taken back, never below zero');
  assert(k.act('slept', now, { from: '23:45', to: '06:30' })); assert.equal(k.view().sleep.min, 405); assert(k.view().sleep.own); assert.equal(k.tick(now + 1000, 1).sleep.min, 405);
  for (const bad of [{}, { from: '25:00', to: '06:00' }, { from: '06:00', to: '06:00' }, { from: '06:30', to: '06:40' }, { from: 5, to: '06:00' }]) assert(!k.act('slept', now, bad), JSON.stringify(bad)); assert.equal(k.view().sleep.min, 405); ok('you can put the night right, and nonsense is refused');
  const f = require('path').join(require('os').tmpdir(), `care-${process.pid}.json`), a1 = createCare(f); for (let t = D(22); t <= D(23); t += 30e3) a1.tick(t, 1); a1.save(); const v = createCare(f).tick(D(7, 0, 19), 1, 0, { bed: '23:00' }); assert.equal(v.sleep.min, 480); require('fs').rmSync(f); ok('a laptop switched off at night counts the same'); }
// ---- "Not now" three times: it backs off ----
{ const c = createCare(); c.tick(D(10), 1); c.act('later', D(10, 40)); const asked = (from, to) => { let n = 0, was = false; for (let t = from; t <= to; t += 30e3) { const w = c.tick(t, 10).thirsty; if (w && !was) n++; was = w; } return n; };
  assert.equal(asked(D(10, 41), D(11, 5)), 1); c.act('later', D(11, 5)); c.act('later', D(11, 6)); assert.equal(asked(D(11, 7), D(13)), 0); assert.equal(asked(D(13, 1), D(13, 10)), 1); ok('three times "Later": water waits two hours');
  c.act('drank', D(13, 11)); c.act('later', D(14, 50)); assert.equal(asked(D(14, 51), D(15, 15)), 1); ok('a glass starts the count again'); }
{ const c = createCare(); let n = 0; for (let t = D(9); t < D(20); t += 30e3) if (c.tick(t, 6).rest) { n++; c.act('notnow', t); } assert.equal(n, 3); ok('three times "Not now": no more break ideas today'); }
{ const c = createCare(); c.act('moved', D(9)); c.tick(D(9, 1), 1); assert.equal(c.view().moves, 1); c.act('drank', D(9, 2)); c.act('drank', D(7, 0, 19)); c.act('moved', D(7, 0, 19)); const v = c.tick(D(7, 1, 19), 1); assert.equal(v.drinks, 1); assert.equal(v.moves, 1); assert.equal(v.past.at(-1).drinks, 1); assert.equal(v.past.at(-1).moves, 1); ok('a glass or a walk before you touch the laptop counts for today, not yesterday'); }
console.log('ALL PASSED');
