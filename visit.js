// Sends the robot over to the laptop screen. start(what, done): done(ms) once it is on its way, done(0) when it stays home.
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), clean = require('./feeds/clean.js');
let out = null, lastAt = 0;
// News shares one door: at most one visit every 5 minutes, so it stays a nice surprise. Care has its own timers, so it neither waits for news nor holds it up. A try-out may come any time.
const GAP = 300e3, NEWS = ['mail', 'wave'], CARE = ['water', 'stretch', 'rest', 'eyes'];
function check(b) {
  const text = clean(String(b.text ?? ''), 140); if (!text || ![...NEWS, ...CARE].includes(b.kind) || !/^[a-z]+$/.test(b.body) || !fs.existsSync(path.join(__dirname, 'visit', b.body, 'walk.png'))) return null;
  return { text, kind: b.kind, body: b.body, side: b.side === 'left' ? 'left' : 'right' };
}
function start(b, done, run = () => spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'visit.ps1')], { windowsHide: true })) {
  const what = check(b); if (!what || process.platform !== 'win32' || out || !b.trial && NEWS.includes(b.kind) && Date.now() - lastAt < GAP) return done(0);
  const me = out = run(); let buf = '', said = false; const say = ms => { if (!said) { said = true; done(ms); } }, slow = setTimeout(() => { say(0); me.kill(); }, 9000), long = setTimeout(() => me.kill(), 60e3);
  me.stdout.setEncoding('utf8').on('data', d => { buf += d; const m = /^go (\d+)/m.exec(buf); if (m && !said) { clearTimeout(slow); if (NEWS.includes(b.kind)) lastAt = Date.now(); say(+m[1]); } });
  me.stderr.on('data', d => console.error('visit:', String(d).trim().slice(0, 200))); me.on('error', e => console.error('visit:', e.message));
  me.on('close', () => { clearTimeout(slow); clearTimeout(long); out = null; say(0); }); me.stdin.on('error', () => {}); me.stdin.end(JSON.stringify(what) + '\n');
}
module.exports = { start, check };
