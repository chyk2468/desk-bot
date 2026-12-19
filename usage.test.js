// Run: node usage.test.js
const assert = require('assert'), { parse } = require('./usage.js');
const now = +new Date(2026, 11, 19, 0, 50), at = (...a) => +new Date(...a);
const text = `You are currently using your subscription to power your Claude Code usage

Current session: 24% used · 2h 15m of 5h · resets Dec 19, 3:10am (Asia/Kolkata)
Current week (all models): 50% used · day 6 of 7 · resets Dec 20, 9:30pm (Asia/Kolkata)
Current week (Opus): 80% used · resets Dec 20, 9:30pm (Asia/Kolkata)

Last 24h · 454 requests
  89%  Start fresh`;
assert.deepEqual(parse(text, now), { session: { pct: 24, resets: at(2026, 11, 19, 3, 10) }, week: { pct: 50, resets: at(2026, 11, 20, 21, 30) } }); console.log('ok reads both limits');
assert.equal(parse('Current session: 5% used · resets 3pm (X)', now).session.resets, at(2026, 11, 19, 15, 0));
assert.equal(parse('Current session: 5% used · resets 12:10am (X)', now).session.resets, at(2026, 11, 20, 0, 10)); console.log('ok a time without a date is the next one');
assert.equal(parse('Current week (all models): 9% used · resets Jan 2, 12am (X)', at(2026, 11, 30)).week.resets, at(2027, 0, 2)); console.log('ok new year');
assert.deepEqual(parse('Current session: 0% used', now), { session: { pct: 0, resets: null }, week: null }); console.log('ok no reset time');
assert.equal(parse('Please sign in', now), null); console.log('ok anything else shows nothing\nALL PASSED');
