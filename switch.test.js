// Run: node switch.test.js   Checks the switch with made-up ways and a made-up clock. Takes no real time.
const assert = require('assert'), createSwitch = require('./switch.js');
function fakeClock() {
  let now = 1e9, n = 0; const list = new Map(), settle = async () => { for (let i = 0; i < 30; i++) await null; };
  return { now: () => now, set: (f, ms) => { list.set(++n, { f, t: now + ms }); return n; }, clear: id => list.delete(id),
    async go(ms) {
      const end = now + ms; await settle();
      for (;;) { const next = [...list].filter(([, x]) => x.t <= end).sort((a, b) => a[1].t - b[1].t)[0]; if (!next) break; list.delete(next[0]); now = next[1].t; next[1].f(); await settle(); }
      now = end;
    } };
}
// Each way answers with whatever `does` says at that moment, and counts how often it was asked.
function make(names, o = {}) {
  const clock = fakeClock(), does = {}, calls = {}, lines = [];
  const ways = names.map(name => { does[name] = () => name; calls[name] = []; return { name, get(signal) { calls[name].push(clock.now()); return does[name](signal); } }; });
  return { clock, does, calls, lines, s: createSwitch({ id: 't', name: 'Test', every: 60e3, staleAfter: 300e3, timeout: 5e3, cool: 10e3, maxCool: 80e3, ways, clock, log: l => lines.push(l), ...o }) };
}
const fail = () => { throw new Error('broken'); }, is = (s, state, via, value) => { const x = s.status(); assert.deepEqual([x.state, x.via, s.value()], [state, via, value]); assert.deepEqual(Object.keys(x), ['id', 'name', 'state', 'via', 'at', 'note']); };
const tests = {
  async 'the first choice wins and backups are not asked'() { const { s, clock, calls } = make(['A', 'B']); is(s, 'off', null, null); s.start(); await clock.go(0); is(s, 'on', 'A', 'A'); assert.equal(calls.B.length, 0); await clock.go(120e3); assert.equal(calls.A.length, 3); },
  async 'falls through in order'() { const { s, clock, does } = make(['A', 'B', 'C']); does.A = does.B = fail; s.start(); await clock.go(0); is(s, 'backup', 'C', 'C'); assert(s.status().note); },
  async 'goes back to the first choice when it recovers, without asking the backup more often'() {
    const { s, clock, does, calls } = make(['A', 'B']); does.A = fail; s.start(); await clock.go(35e3); assert.equal(calls.A.length, 3); assert.equal(calls.B.length, 1); is(s, 'backup', 'B', 'B');
    does.A = () => 'A'; await clock.go(40e3); is(s, 'on', 'A', 'A'); },
  async 'waits grow and stop growing at the limit'() { const { s, clock, does, calls } = make(['A'], { every: 1e6 }); does.A = fail; s.start(); await clock.go(400e3); const gaps = calls.A.slice(1).map((t, i) => (t - calls.A[i]) / 1e3); assert.deepEqual(gaps.slice(0, 6), [10, 20, 40, 80, 80, 80]); },
  async 'stale, then off, then on again'() {
    const { s, clock, does } = make(['A']); s.start(); await clock.go(0); const at = s.status().at; does.A = fail; await clock.go(61e3); is(s, 'stale', 'A', 'A'); assert.equal(s.status().at, at);
    await clock.go(250e3); is(s, 'off', null, null); does.A = () => 'A2'; await clock.go(81e3); is(s, 'on', 'A', 'A2'); },
  async 'a way that never answers is cut off and told to stop'() { const { s, clock, does } = make(['A', 'B']); let told = false; does.A = sig => new Promise((_, no) => sig.addEventListener('abort', () => { told = true; no(new Error('x')); })); s.start(); await clock.go(4e3); is(s, 'off', null, null); await clock.go(2e3); is(s, 'backup', 'B', 'B'); assert(told); },
  async 'never two calls at once, even to a way that ignores its time limit'() {
    const { s, clock, does, calls } = make(['A', 'B']); let let_go; does.A = () => new Promise(ok => { let_go = ok; }); s.start(); s.refresh(); s.refresh(); await clock.go(0); assert.equal(calls.A.length, 1);
    await clock.go(600e3); assert.equal(calls.A.length, 1); is(s, 'backup', 'B', 'B'); let_go('late'); does.A = () => 'A'; await clock.go(81e3); is(s, 'on', 'A', 'A'); },
  async 'junk is a failure, null is an answer'() {
    for (const junk of [() => undefined, () => Promise.reject(undefined), () => { throw null; }, () => ({ bad: 1 })]) { const { s, clock, does } = make(['A', 'B'], { good: v => v === null || v.length > 0 }); does.A = junk; s.start(); await clock.go(0); is(s, 'backup', 'B', 'B'); }
    const { s, clock, does } = make(['A', 'B']); does.A = () => null; s.start(); await clock.go(0); is(s, 'on', 'A', null); },
  async 'helpers that throw do no harm'() { const { s, clock, does } = make(['A'], { onChange: fail, note: fail, setup: fail, at: fail, good: v => v.x.y }); does.A = () => 'q'; s.start(); await clock.go(0); is(s, 'off', null, null); },
  async 'setup is asked for only when nothing works'() { let need = 'Do this.'; const { s, clock, does } = make(['A'], { setup: () => need }); s.start(); await clock.go(0); is(s, 'on', 'A', 'A'); does.A = fail; await clock.go(60e3); assert.deepEqual([s.status().state, s.status().note], ['setup', 'Do this.']); need = ''; assert.equal(s.status().state, 'stale'); },
  async 'ways that do not apply are skipped and are not the first choice'() { let use = false; const clock = fakeClock(), s = createSwitch({ id: 't', name: 'T', clock, ways: [{ name: 'A', when: () => use, get: () => 'A' }, { name: 'B', get: () => 'B' }] }); s.start(); await clock.go(0); is(s, 'on', 'B', 'B'); use = true; await clock.go(60e3); is(s, 'on', 'A', 'A'); },
  async 'a way that says it is alive is asked at once'() { const { s, clock, does, calls } = make(['A', 'B']); does.A = fail; s.start(); await clock.go(0); does.A = () => 'A'; s.refresh(); await clock.go(0); assert.equal(calls.A.length, 1); s.refresh('A'); await clock.go(0); is(s, 'on', 'A', 'A'); },
  async 'reset drops an answer that was still on its way'() { const { s, clock, does } = make(['A']); let first; does.A = () => new Promise(ok => { first = ok; }); s.start(); await clock.go(0); does.A = () => 'new'; s.reset(); first('old'); await clock.go(0); is(s, 'on', 'A', 'new'); },
  async 'tells about changes only'() { const seen = [], { s, clock } = make(['A'], { onChange: v => seen.push(v) }); s.start(); await clock.go(200e3); assert.deepEqual(seen, ['A']); },
  async 'stop stops, and a problem is logged once, not every time'() { const { s, clock, does, calls, lines } = make(['A']); does.A = fail; s.start(); await clock.go(300e3); assert.equal(lines.length, 1); s.stop(); const n = calls.A.length; await clock.go(900e3); assert.equal(calls.A.length, n); },
};
(async () => { for (const [name, f] of Object.entries(tests)) { try { await f(); } catch (e) { e.message = `${name}: ${e.message}`; throw e; } console.log('ok', name); } })()
  .then(() => console.log('ALL PASSED'), e => { console.error('FAILED', e); process.exitCode = 1; });
