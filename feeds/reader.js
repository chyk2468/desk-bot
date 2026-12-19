// Keeps one PowerShell script running and remembers what it last said. It starts when somebody asks, and the switch decides how often to ask again.
const { spawn } = require('child_process'), path = require('path');
const FRESH = 60e3, kids = new Set();
process.on('exit', () => kids.forEach(k => k.kill()));
const powershell = script => spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, '..', script)], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });

// take(state, line) gives the new state. idle: stop after this long without being asked.
module.exports = function createReader(script, { take, idle = 0, run = () => powershell(script) }) {
  let p = null, state, last = 0, asked = 0, waiting = [];
  const answer = e => { const w = waiting; waiting = []; for (const x of w) e ? x.no(e) : x.ok(state); };
  function start() {
    const me = p = run(); let buf = ''; kids.add(me); last = Date.now(); state = undefined;
    const gone = why => { kids.delete(me); if (p === me) { p = null; answer(new Error(why)); } };
    me.stdout.setEncoding('utf8').on('data', d => {
      const lines = (buf += d).split('\n'); buf = lines.pop();
      if (buf.length > 6e6) return me.kill();
      for (const l of lines) {
        let m; try { m = JSON.parse(l); } catch { continue; }
        if (p !== me || !m) continue;
        last = Date.now(); state = take(state, m); answer();
      }
      if (idle && Date.now() - asked > idle) me.kill();
    });
    me.stderr.on('data', d => console.error(`${script}:`, String(d).trim().slice(0, 200)));
    me.on('error', e => gone(e.message)); me.on('close', () => gone('the reader stopped'));
  }
  return {
    async latest(signal) {
      asked = Date.now();
      // A healthy script speaks at least every 30 seconds, so a silent one is stuck.
      if (p && asked - last > FRESH) { const old = p; p = null; old.kill(); }
      if (!p) start();
      if (state !== undefined) return state;
      return new Promise((ok, no) => { waiting.push({ ok, no }); signal?.addEventListener('abort', () => no(new Error('too slow')), { once: true }); });
    },
  };
};
