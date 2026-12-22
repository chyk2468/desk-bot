// Run: node test.js   Uses its own port and PIN file; never touches the live bot.
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const data = path.join(os.tmpdir(), `deskbot-test-${process.pid}.json`), B = 'http://127.0.0.1:4748';
const env = { ...process.env, DESK_BOT_TEST: '1', DESK_BOT_DATA: data, DESK_BOT_PORT: '4748' };
const wait = ms => new Promise(r => setTimeout(r, ms));
const post = (u, b, h = {}) => fetch(B + u, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(b) });
const status = t => fetch(B + '/api/status', { headers: { 'X-Token': t || '' } }).then(r => r.json());
function hook(input) {
  const p = spawn('node', [path.join(__dirname, 'hook', 'desk-bot-approve.js')], { env }); let out = '';
  p.stdout.on('data', d => out += d);
  const done = new Promise(r => p.on('close', code => r({ code, out: out.trim() })));
  p.stdin.end(JSON.stringify(input)); return { p, done };
}
const ask = (command, tool_name = 'Bash') => hook({ tool_name, session_id: 'abcdefgh-1', cwd: 'C:\\x\\demo', tool_input: { description: 'd', command } });
const silent = { code: 0, out: '' };
let srv;
(async () => {
  assert.deepEqual(await ask('x').done, silent); console.log('ok bot off: silent');
  srv = spawn('node', ['server.js'], { env, cwd: __dirname, stdio: 'ignore' }); await wait(1200);
  assert.deepEqual(await ask('x').done, silent); console.log('ok no paired phone: silent');
  assert.equal((await post('/api/pair', { pin: '12' })).status, 403);
  const { token } = await (await post('/api/pair', { pin: '246810' })).json(); assert(token);
  assert(!fs.readFileSync(data, 'utf8').includes('246810') && !fs.readFileSync(data, 'utf8').includes(token)); console.log('ok PIN and token stored only as hashes');

  for (const b of ['allow', 'deny']) {
    const h = ask('echo \u202ehi'); await wait(600);
    const s = await status(token); assert.equal(s.asks.length, 1);
    assert(s.asks[0].detail.startsWith('command: echo \\u202ehi') && s.asks[0].detail.includes('description: d'));
    const anon = await status(); assert.deepEqual(anon.asks, []); assert.equal(anon.waiting, 1);
    assert.equal((await post('/api/decide', { id: s.asks[0].id, behavior: b })).status, 401);
    assert.equal((await post('/api/decide', { id: s.asks[0].id, behavior: b }, { 'X-Token': token })).status, 200);
    assert.equal(JSON.parse((await h.done).out).hookSpecificOutput.decision.behavior, b);
    assert.equal((await post('/api/decide', { id: s.asks[0].id, behavior: b }, { 'X-Token': token })).status, 409);
    console.log(`ok ${b}, details hidden and refused without PIN`);
  }
  for (const did of ['moved', 'slept', 'unmoved']) assert.equal((await post('/api/care', { did, from: '23:00', to: '06:00' })).status, 401);
  assert.equal((await post('/api/care', { did: 'slept', from: '23:00', to: '06:00' }, { 'X-Token': token })).status, 200); assert.equal((await status(token)).care.sleep.min, 420);
  assert(!('sleep' in (await status()).care) && !('moves' in (await status()).care)); assert(!('sleep' in await (await post('/api/care', { did: 'drank' })).json())); console.log('ok sleep and movement only for a phone with the PIN');
  assert.equal((await post('/api/body', { did: 'sick', on: true })).status, 401); assert.equal((await post('/api/body', { did: 'nonsense' }, { 'X-Token': token })).status, 400);
  assert.equal((await (await post('/api/body', { did: 'addmed', text: 'Vitamin D', time: '08:00' }, { 'X-Token': token })).json()).meds[0].text, 'Vitamin D'); const coins = (await status(token)).life.coins; assert.equal((await post('/api/body', { did: 'done', kind: 'room', min: 7 }, { 'X-Token': token })).status, 200);
  const mine = await status(token), other = await status(); assert.equal(mine.body.worked, true); assert.equal(mine.care.moves, 1); assert.equal(mine.life.coins, coins + 1); assert.equal(other.body, null); for (const k of ['past', 'sat']) assert(k in mine.care && !(k in other.care), k);
  assert.equal((await post('/api/feel', { did: 'mood', n: 4 })).status, 401); assert.equal((await post('/api/feel', { did: 'mood', n: 9 }, { 'X-Token': token })).status, 400); assert.equal((await (await post('/api/feel', { did: 'worry', text: 'Secret worry' }, { 'X-Token': token })).json()).worries.length, 1);
  assert.equal((await post('/api/feel', { did: 'mood', n: 4 }, { 'X-Token': token })).status, 200); assert.equal((await status(token)).feel.mood, 4); assert.equal((await status()).feel, null);
  assert.equal((await post('/api/mail', { did: 'person', text: 'ravi' })).status, 401); assert.equal((await post('/api/mail', { did: 'person', text: 'ravi' }, { 'X-Token': token })).status, 200); for (const b of [{ did: 'open', id: 'zz' }, { did: 'event', id: 'zz' }, { did: 'draft', id: 'zz' }, { did: 'send' }]) assert.equal((await post('/api/mail', b, { 'X-Token': token })).status, 400);
  assert.equal((await post('/api/care', { did: 'forget' })).status, 401); assert.deepEqual(await (await post('/api/ask', { past: 1 }, { 'X-Token': token })).json(), { past: [] }); assert.equal((await post('/api/ask', { past: 1 })).status, 401);
  { const h = ask('x'); await wait(600); await post('/api/feel', { did: 'quiet', min: 10 }, { 'X-Token': token }); assert.deepEqual(await h.done, silent, 'quiet time gives a waiting request back to the laptop'); assert.deepEqual(await ask('x').done, silent); assert.equal((await status(token)).asks.length, 0); await post('/api/feel', { did: 'quiet', min: 0 }, { 'X-Token': token }); }
  { const door = (url, body, h = {}) => fetch(B + url, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: B, 'X-Desk-App': '1', 'X-Desk-Window': '1', ...h }, body: JSON.stringify(body) }), today = async b => (await (await door('/api/week', b)).json()).days.at(-1);
    assert.equal((await today({})).moves, 1); assert(!('mood' in await today({}))); assert.equal((await today({ mood: true })).mood, 4); assert.equal((await door('/api/week', {}, { 'X-Desk-Window': '' })).status, 403); assert.equal((await door('/api/week', {}, { Origin: 'http://evil.example' })).status, 403); assert.equal((await fetch(B + '/api/week')).status, 404);
    assert.equal((await post('/api/songs', { did: 'add', text: 'One' })).status, 401); const list = await (await post('/api/songs', { did: 'add', text: 'One\nTwo' }, { 'X-Token': token })).json(); assert.equal(list.length, 2); assert.equal((await door('/api/songs', { did: 'play', id: list[0].id })).status, 200); assert.equal((await door('/api/songs', { did: 'play', id: 'zz' })).status, 400);
    for (const did of ['mix', 'pause', 'resume', 'next', 'back', 'seek', 'constructor']) assert.equal((await post('/api/songs', { did }, { 'X-Token': token })).status, 400, did); assert.equal((await post('/api/songs', { did: 'mix' })).status, 401); assert.equal((await fetch(B + '/api/song?part=bars&id=' + list[0].id)).status, 401); for (const q of ['part=audio&id=' + list[0].id, 'part=audio&id=../pin', 'part=__proto__&id=' + list[0].id, '']) assert.equal((await fetch(B + '/api/song?' + q, { headers: { 'X-Token': token } })).status, 404); assert.equal((await status()).songs, null); assert.equal((await status()).tune, null); console.log('ok the week and the songs: only the window and a phone with the PIN'); }
  const laptop = await (await fetch(B + '/api/app', { headers: { 'X-Desk-App': '1' } })).text(); assert(!/Vitamin|"sleep"|"past"|"moves"|Secret|worries|"feel"/.test(laptop)); console.log('ok workouts, meals and medicine only for a phone with the PIN, never for the laptop door that AI apps use');
  const k = ask('x'); await wait(600); k.p.kill(); await wait(400);
  assert.equal((await status(token)).waiting, 0); console.log('ok popup goes away when laptop answers');
  const long = ask('a'.repeat(7000)); await wait(600); const l = (await status(token)).asks[0]; assert(l.cut);
  assert.equal((await post('/api/decide', { id: l.id, behavior: 'allow' }, { 'X-Token': token })).status, 409); long.p.kill(); console.log('ok cut-off request cannot be allowed');
  assert.deepEqual(await ask('x', 'AskUserQuestion').done, silent); console.log('ok questions are left to the laptop');
  assert.equal((await post('/hook/permission', {})).status, 403);
  for (let i = 0; i < 5; i++) assert.equal((await post('/api/pair', { pin: '000000' })).status, 403);
  assert.match((await (await post('/api/pair', { pin: '246810' })).json()).error, /Too many/); console.log('ok locks after 5 wrong PINs');
})().then(() => console.log('ALL PASSED'), e => { console.error('FAILED', e); process.exitCode = 1; })
  .finally(() => { srv && srv.kill(); fs.rmSync(data, { force: true }); });
