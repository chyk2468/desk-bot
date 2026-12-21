// Run: node speed.test.js   Times how fast the phone hears about Claude starting and stopping, using made-up logs.
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deskbot-speed-')), logs = path.join(dir, 'projects', 'demo'), B = 'http://127.0.0.1:4748';
fs.mkdirSync(logs, { recursive: true }); const log = path.join(logs, 'aaaaaaaa-1.jsonl');
const add = o => fs.appendFileSync(log, JSON.stringify(o) + '\n'), wait = ms => new Promise(r => setTimeout(r, ms));
const user = { type: 'user', message: { content: 'go' } }, end = { type: 'assistant', message: { stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] } };
add({ type: 'custom-title', customTitle: 'Demo' }); add(end);
const srv = spawn('node', ['server.js'], { cwd: __dirname, stdio: 'ignore', env: { ...process.env, DESK_BOT_TEST: '1', DESK_BOT_DATA: path.join(dir, 'pin.json'), DESK_BOT_GMAIL_DIR: dir, DESK_BOT_CLAUDE_DIR: path.join(dir, 'projects') } });
const get = k => fetch(B + '/api/status' + (k === undefined ? '' : '?k=' + encodeURIComponent(k))).then(r => r.json());
(async () => {
  await wait(1200); let s = await get(); for (let quiet = 0; quiet < 10;) { await wait(300); const p = await get(); quiet = p.k === s.k ? quiet + 1 : 0; s = p; } assert.equal(s.claude[0].state, 'done'); // the sources settle a few seconds after start
  const t = Date.now(); await get(s.k); assert(Date.now() - t > 1300); console.log('ok waits quietly when nothing changes');
  for (const [what, line] of [['working', user], ['done', end], ['working', user], ['done', end]]) {
    const at = Date.now(); add(line); do s = await get(s.k); while (s.claude[0].state !== what && Date.now() - at < 5000);
    const ms = Date.now() - at; assert.equal(s.claude[0].state, what); assert(ms < 1000, `${what} took ${ms}ms`); console.log(`ok "${what}" reached the phone in ${ms}ms`); await wait(300);
  }
})().then(() => console.log('ALL PASSED'), e => { console.error('FAILED', e); process.exitCode = 1; }).finally(() => { srv.kill(); setTimeout(() => fs.rmSync(dir, { recursive: true, force: true }), 300); });
