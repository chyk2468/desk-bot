// node stats.test.js
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { mac, linux } = require('./stats.js'), noon = new Date(2026, 5, 1, 12).getTime(), night = new Date(2026, 5, 1, 3).getTime();
const batt = " -InternalBattery-0 (id=1)\t82%; discharging; 4:10 remaining present: true\n";
assert.deepEqual(mac("Now drawing from 'Battery Power'\n" + batt, '  | "HIDIdleTime" = 42000000000', noon), { app: '', idle: 42, battery: 82, plugged: false });
assert.deepEqual(mac("Now drawing from 'AC Power'\n", '', noon), { app: '', idle: 10, battery: null, plugged: true }, 'a desktop Mac has no battery');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deskbot-power-')), put = (d, o) => { fs.mkdirSync(path.join(root, d), { recursive: true }); for (const k in o) fs.writeFileSync(path.join(root, d, k), o[k] + '\n'); };
assert.deepEqual(linux(root, night), { app: '', idle: 9999, battery: null, plugged: true });
put('hidpp_battery_0', { type: 'Battery', scope: 'Device', capacity: 5, status: 'Discharging' }); put('BAT0', { type: 'Battery', capacity: 61, status: 'Discharging' }); assert.deepEqual(linux(root, noon), { app: '', idle: 10, battery: 61, plugged: false });
put('BAT0', { status: 'Charging' }); assert.equal(linux(root, noon).plugged, true); fs.rmSync(root, { recursive: true }); console.log('stats: ok');
