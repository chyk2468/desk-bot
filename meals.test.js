// Run: node meals.test.js   Plays days in fast-forward and checks the mess reminders.
const assert = require('assert'), { createMeals, mealTimes } = require(`./${require('fs').existsSync('./next') ? 'next' : 'public'}/meals.js`), MIN = 60e3, ok = w => console.log('ok', w);
const at = (h, m = 0, day = 19) => new Date(2026, 11, day, h, m).getTime(), T = mealTimes(), say = (x, now, t = T) => { const r = x.due(now, t); return r ? `${r.id} ${r.stage}` : ''; };
for (const [h, m, want] of [[6, 59, ''], [7, 0, 'breakfast start'], [8, 30, 'breakfast soon'], [9, 0, ''], [11, 59, ''], [12, 0, 'lunch start'], [13, 30, 'lunch soon'], [14, 0, ''], [16, 59, ''], [17, 0, 'snacks start'], [18, 0, 'snacks soon'], [18, 30, ''], [19, 0, 'dinner start'], [20, 30, 'dinner soon'], [21, 0, '']]) assert.equal(say(createMeals(), at(h, m)), want, `${h}:${m}`);
ok('every meal opens, warns 30 minutes before it closes, and ends on time');
let x = createMeals(); x.due(at(12), T); x.set('lunch', 'snoozed', at(12, 2)); assert.equal(say(x, at(12, 21)), ''); assert.equal(say(x, at(12, 22)), 'lunch start'); ok('snooze is 20 minutes');
x.set('lunch', 'snoozed', at(13, 20)); assert.equal(say(x, at(13, 29)), ''); assert.equal(say(x, at(13, 30)), 'lunch soon'); assert.equal(x.due(at(13, 30), T).left, 30); ok('the closing warning ends an earlier snooze');
x.set('lunch', 'snoozed', at(13, 32)); assert.equal(say(x, at(13, 51)), ''); assert.equal(say(x, at(13, 52)), 'lunch soon'); ok('the warning itself can be snoozed');
x.set('lunch', 'done', at(13, 53)); for (let t = at(13, 53); t < at(17); t += MIN) assert.equal(say(x, t), ''); ok('done stays done');
const store = {}; x = createMeals(store); x.set('lunch', 'done', at(12, 1)); x = createMeals(store); assert.equal(say(x, at(13, 40)), ''); assert.equal(say(x, at(12, 0, 20)), 'lunch start'); ok('a refresh remembers, midnight resets');
x = createMeals(); x.set('lunch', 'going', at(12, 5)); assert.equal(say(x, at(13, 45)), 'lunch going'); assert.equal(say(x, at(14, 59)), 'lunch going'); assert.equal(say(x, at(15)), ''); ok('going gives no warning, and is forgotten an hour after closing');
x = createMeals(); x.set('snacks', 'going', at(18, 20)); assert.equal(say(x, at(19)), 'dinner start'); x.set('dinner', 'snoozed', at(19, 1)); assert.equal(say(x, at(19, 5)), ''); ok('a new meal replaces the last one');
x = createMeals(); x.due(at(12), T); assert.equal(say(x, at(12, 14)), 'lunch start'); assert.equal(say(x, at(12, 15)), ''); assert.equal(say(x, at(12, 35)), 'lunch start'); ok('ignored: steps aside, then asks again');
assert.deepEqual(mealTimes({ lunch: ['13:00', '15:00'], dinner: ['21:00', '20:00'], snacks: ['x', '18:00'], breakfast: null }), { ...T, lunch: ['13:00', '15:00'] }); assert.equal(say(createMeals(), at(14, 45), mealTimes({ lunch: ['13:00', '15:00'] })), 'lunch soon'); ok('your own times work, broken ones are ignored');
assert.equal(say(createMeals({ meals: '{bad' }), at(12)), 'lunch start'); assert.equal(say(createMeals({ get meals() { throw 1; }, set meals(v) { throw 1; } }), at(12)), 'lunch start'); ok('a broken or full store does no harm');
console.log('ALL PASSED');
