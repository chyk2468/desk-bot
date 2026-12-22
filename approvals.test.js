// node approvals.test.js
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
// A wrong PIN locks only the device that sent it, for longer each time, and all of them together have a limit.
{ process.env.DESK_BOT_TEST = '1'; process.env.DESK_BOT_DATA = path.join(os.tmpdir(), `deskbot-lock-${process.pid}.json`); const real = Date.now; let now = real(); Date.now = () => now;
  const A = require('./approvals.js'), bad = (n, who) => { let r; for (let i = 0; i < n; i++) r = A.pair('999999', who); return r; }; assert(A.pair('246810', 'me').token);
  bad(5, 'x'); assert.match(A.pair('246810', 'x').error, /Wait 5/); assert(A.pair('246810', 'me').token, 'the owner still gets in'); now += 301e3; bad(5, 'x'); assert.match(A.pair('246810', 'x').error, /Wait 10/);
  for (let i = 0; i < 30; i++) bad(1, 'many' + i); assert.match(A.pair('246810', 'new').error, /Too many/); now += 901e3; assert(A.pair('246810', 'new').token); Date.now = real; fs.rmSync(process.env.DESK_BOT_DATA, { force: true }); console.log('approvals: wrong PINs lock one device, not the owner'); }
process.exit(); // approvals.js keeps a timer
