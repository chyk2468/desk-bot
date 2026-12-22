// Battery, charger and idle time on Mac and Linux, in the same shape stats.ps1 prints on Windows.
const fs = require('fs'), path = require('path'), { execFile } = require('child_process');
const run = (cmd, args) => new Promise(ok => execFile(cmd, args, { timeout: 2500 }, (e, out) => ok(e ? '' : out)));
// shortcut: Linux and Docker do not say whether you are there, so 8 AM to 11 PM counts as there; add xprintidle if reminders come to an empty desk.
const guess = now => { const h = new Date(now).getHours(); return h >= 8 && h < 23 ? 10 : 9999; };

function mac(power, input, now) {
  const pct = /(\d+)%/.exec(power), idle = /"HIDIdleTime"\s*=\s*(\d+)/.exec(input);
  return { app: '', idle: idle ? Math.round(idle[1] / 1e9) : guess(now), battery: pct ? +pct[1] : null, plugged: /'AC Power'/.test(power) };
}
function linux(root, now) {
  const get = (d, f) => { try { return fs.readFileSync(path.join(root, d, f), 'utf8').trim(); } catch { return ''; } };
  let all = []; try { all = fs.readdirSync(root); } catch {}
  // scope "Device" is the battery of a mouse or a keyboard.
  const bat = all.find(d => get(d, 'type') === 'Battery' && get(d, 'scope') !== 'Device' && get(d, 'capacity')), state = bat && get(bat, 'status');
  return { app: '', idle: guess(now), battery: bat ? +get(bat, 'capacity') : null, plugged: !bat || ['Charging', 'Full', 'Not charging'].includes(state) };
}
module.exports = { mac, linux,
  read: async () => process.platform === 'win32' ? { app: '', idle: guess(Date.now()), battery: null, plugged: true } : process.platform === 'darwin' ? mac(...await Promise.all([run('pmset', ['-g', 'batt']), run('ioreg', ['-c', 'IOHIDSystem', '-d', '4'])]), Date.now()) : linux('/sys/class/power_supply', Date.now()) };
