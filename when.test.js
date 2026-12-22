// Run: node when.test.js   Days and times in a to-do.
const fs = require('fs'), path = require('path'), assert = require('assert'), { parseWhen } = require(`./${fs.existsSync(path.join(__dirname, 'next')) ? 'next' : 'public'}/when.js`);
const now = new Date(2026, 11, 22, 10, 34).getTime(); // a Tuesday
const is = (raw, text, d, h, m = 0, month = 11, year = 2026) => { const r = parseWhen(raw, now); assert.equal(r.text, text, raw); assert.equal(r.at, d ? new Date(year, month, d, h ?? 23, h == null ? 59 : m).getTime() : undefined, `${raw}: ${new Date(r.at)}`); assert.equal(!!r.allDay, !!d && h == null, raw); };
is('DBMS Friday 5pm', 'DBMS', 25, 17); is('Submit report by Friday', 'Submit report', 25); is('Call home tomorrow at 7:30 pm', 'Call home', 23, 19, 30); is('call mom at 5', 'call mom', 22, 17); is('gym at 9', 'gym', 23, 9);
is('Pay rent 1 jan', 'Pay rent', 1, null, 0, 0, 2027); is('Pay rent on 31/12', 'Pay rent', 31); is('Meet Ravi next Friday', 'Meet Ravi', 32); is('Exam dec 24 9:30am', 'Exam', 24, 9, 30); is('Print hall ticket tonight', 'Print hall ticket', 22, 20);
is('tea in 2 hours', 'tea', 22, 12, 34); is('Tuesday 9am standup', 'standup', 29, 9); is('Tuesday 5pm standup', 'standup', 22, 17); is('lab wed', 'lab', 23); is('Friday', 'Friday', 25); is('book train for 15:45', 'book train', 22, 15, 45); is('fees by the day after tomorrow', 'fees', 24);
// Plain words and numbers stay as they are.
for (const t of ['Buy sun cream', 'Read chapter 1/2', 'Solve 5 problems', 'He sat down', 'Fix bug 42', 'May the force', 'Buy 3 at the shop', 'Run 25:99', '']) is(t, t);
for (const v of [null, undefined, 7, 'x'.repeat(5000), '31 feb party', 'at 99pm']) { const r = parseWhen(v, now); assert(typeof r.text === 'string' && !('at' in r), String(v).slice(0, 20)); }
console.log('ALL PASSED');
