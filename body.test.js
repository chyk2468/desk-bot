// Run: node body.test.js   Workouts, meals and medicine: what is kept, what counts for the week, and what is refused.
const test = require('node:test'), assert = require('assert'), createBody = require('./body.js'), createCare = require('./care.js'), { dueMed } = require(require('fs').existsSync('./next') ? './next/meals.js' : './public/meals.js');
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(), WED = 23; // 21 December 2026 is a Monday
test('a week: workouts and rest days, from Monday', () => {
  const b = createBody(), act = (o, t) => b.act(o, t); assert(act({ did: 'plan', goal: 3, travel: 20, coffee: '16:00' }, at(WED, 9)));
  act({ did: 'done', kind: 'room', min: 7 }, at(20, 18)); act({ did: 'done', kind: 'gym' }, at(21, 18)); act({ did: 'rest' }, at(22, 18)); act({ did: 'set', name: 'Squat', sets: 3, reps: 10, kg: 40 }, at(WED, 18)); act({ did: 'done', kind: 'room', min: 7 }, at(WED, 19));
  let v = b.view(at(WED, 20)); assert.deepEqual([v.goal, v.travel, v.coffee, v.done, v.rests, v.left, v.worked, v.rested], [3, 20, '16:00', 2, 1, 5, true, false], 'Sunday is last week, and two on one day are one day');
  assert.deepEqual(v.days.map(x => x.work ? 'W' : x.rest ? 'R' : '-').join(''), '---WWRW'); assert.equal(v.days.at(-1).day, '2026-12-23');
  v = b.view(at(24, 3)); assert.equal(v.days.at(-1).day, '2026-12-23', '3 AM still belongs to the day before'); assert.equal(b.view(at(28, 9)).done, 0, 'a new week');
  act({ did: 'rest' }, at(22, 19)); assert.equal(b.view(at(WED, 20)).rests, 0, 'a second tap takes it back');
});
test('exercises remember the last time and the best', () => {
  const b = createBody(), S = (name, kg, t) => b.act({ did: 'set', name, sets: 3, reps: 8, kg }, t); S('Bench press', 40, at(20, 18)); S('Row', 30, at(20, 18, 5)); S('bench press', 45, at(21, 18)); S('Bench press', 42.5, at(22, 18));
  const v = b.view(at(22, 19)); assert.deepEqual(v.lifts.map(x => [x.name, x.kg, x.best]), [['Bench press', 42.5, 45], ['Row', 30, 30]]); assert(b.act({ did: 'unset', id: v.lifts[0].at }, at(22, 19))); assert.equal(b.view(at(22, 19)).lifts[0].kg, 45); assert(!b.act({ did: 'unset', id: 1 }, at(22, 19)));
  for (const bad of [{ name: '' }, { name: 'x', sets: 0, reps: 8, kg: 1 }, { name: 'x', sets: 3, reps: 8 }, { name: 'x', sets: 3, reps: 8, kg: -1 }, { name: 'x', sets: 3, reps: 8, kg: '40' + 'x' }, { name: 'x', sets: 2.5, reps: 8, kg: 1 }]) assert(!b.act({ did: 'set', ...bad }, at(22, 19)), JSON.stringify(bad));
});
test('medicine: due at its time, steps aside, and stays gone once taken', () => {
  const b = createBody(); assert(b.act({ did: 'addmed', text: ' Vitamin D ', time: '08:00' }, at(22, 7))); for (const bad of [{ text: 'x', time: '8' }, { text: '', time: '08:00' }, { time: '08:00' }]) assert(!b.act({ did: 'addmed', ...bad }, at(22, 7)));
  const due = t => dueMed(b.view(t).meds, t)?.text, id = b.view(0).meds[0].id; assert.equal(due(at(22, 7, 59)), undefined); assert.equal(due(at(22, 8)), 'Vitamin D'); assert.equal(due(at(22, 8, 20)), undefined, 'ignored for 15 minutes: steps aside'); assert.equal(due(at(22, 8, 36)), 'Vitamin D'); assert.equal(due(at(22, 11, 1)), undefined, 'three hours late: it stops asking');
  b.act({ did: 'medlater', id }, at(22, 8, 1)); assert.equal(due(at(22, 8, 10)), undefined); assert.equal(due(at(22, 8, 37)), 'Vitamin D');
  b.act({ did: 'took', id }, at(22, 8, 40)); assert.equal(due(at(22, 8, 41)), undefined); assert.equal(due(at(23, 8, 1)), 'Vitamin D', 'tomorrow again'); b.act({ did: 'took', id, on: false }, at(22, 8, 42)); assert.equal(due(at(22, 8, 42)), 'Vitamin D', 'a wrong tap can be taken back');
  b.act({ did: 'addmed', text: 'Night', time: '00:30' }, at(22, 9)); const night = b.view(0).meds[1]; assert.equal(dueMed([night], at(23, 0, 31))?.text, 'Night'); b.act({ did: 'took', id: night.id }, at(23, 0, 32)); assert.equal(dueMed([b.view(0).meds[1]], at(23, 0, 33)), null); assert.equal(dueMed([b.view(0).meds[1]], at(24, 0, 33))?.text, 'Night');
  for (let i = 0; i < 9; i++) b.act({ did: 'addmed', text: 'x', time: '09:00' }, at(22, 10) + i); assert.equal(b.view(0).meds.length, 8); assert(b.act({ did: 'dropmed', id }, 0)); assert(!b.act({ did: 'dropmed', id }, 0)); assert.equal(dueMed(undefined, at(22, 8)), null);
});
test('meals, unwell days and gym events', () => {
  const b = createBody(), T = at(22, 13); assert(b.act({ did: 'ate', meal: 'lunch', how: 'small' }, T)); assert(!b.act({ did: 'ate', meal: 'lunch', how: 'badly' }, T)); assert(!b.act({ did: 'ate', meal: '__proto__', how: 'well' }, T)); assert.deepEqual(b.view(T).days.at(-1).meals, { lunch: 'small' });
  b.act({ did: 'sick', on: true }, T); assert.equal(b.view(T).sick, true); assert.equal(b.view(at(23, 9)).sick, false, 'only for today'); b.act({ did: 'sick', on: false }, T); assert.equal(b.view(T).sick, false);
  b.act({ did: 'event', id: 'g1', how: 'going' }, T); assert.equal(b.view(T).done, 0); b.act({ did: 'event', id: 'g1', how: 'short' }, T); b.act({ did: 'event', id: 'g1', how: 'done' }, T); assert.equal(b.view(T).done, 1); assert.equal(b.view(T).worked, true); b.act({ did: 'event', id: 'g2', how: 'missed' }, T); assert.equal(b.view(T).done, 1);
  for (const bad of [{ did: 'event', id: 5, how: 'done' }, { did: 'event', id: 'x', how: 'no way' }, { did: 'constructor' }, { did: 'done', kind: 'chess' }, {}]) assert(!b.act(bad, T), JSON.stringify(bad)); b.act({ did: 'event', id: '__proto__', how: 'going' }, T); assert.equal(b.view(T).events['#__proto__'], 'going');
});
test('a tap made while the laptop was off keeps its own time, but nobody can write the future or last month', () => {
  const b = createBody(); b.act({ did: 'done', kind: 'gym', at: at(21, 20) }, at(22, 9)); assert.deepEqual(b.view(at(22, 9)).days.slice(-2).map(x => x.work), [true, false]);
  b.act({ did: 'done', kind: 'gym', at: at(25, 9) }, at(22, 9)); assert.equal(b.view(at(22, 9)).worked, true); b.act({ did: 'rest', at: at(1, 9) }, at(22, 9)); assert.equal(b.view(at(22, 9)).rested, true);
});
test('it is all still there after a restart', () => { const fs = require('fs'), f = require('path').join(require('os').tmpdir(), `body-${process.pid}.json`); createBody(f).act({ did: 'plan', goal: 4 }, at(22, 9)); assert.equal(createBody(f).view(at(22, 9)).goal, 4); fs.writeFileSync(f, '{broken'); assert.equal(createBody(f).view(at(22, 9)).goal, 0); fs.rmSync(f); });
test('sitting time, the last days, and water every hour when unwell', () => {
  const c = createCare(), run = (a, b, o = { bed: '23:30' }) => { let v; for (let t = a; t <= b; t += 30e3) v = c.tick(t, 9, 0, o); return v; }; let v = run(at(21, 10), at(21, 11)); assert.equal(v.sat, 60); run(at(21, 12), at(21, 12, 30)); c.act('drank', at(21, 12, 30)); v = run(at(21, 13), at(21, 13)); assert.equal(v.sat, 90, 'time away is not sitting'); assert.deepEqual(v.past, []);
  v = run(at(22, 9), at(22, 9, 5)); assert.equal(v.past.length, 1); assert.deepEqual([v.past[0].day, v.past[0].drinks, v.past[0].moves, v.past[0].sat], ['2026-12-21', 1, 2, 90]); assert(v.sleep.min > 0); assert.equal(v.sat, 5);
  c.act('drank', at(22, 10)); assert.equal(run(at(22, 10), at(22, 11, 1), { sick: true }).thirsty, true); const d = createCare(); d.act('drank', at(22, 10)); let w; for (let t = at(22, 10); t <= at(22, 11, 1); t += 30e3) w = d.tick(t, 9); assert.equal(w.thirsty, false);
});
