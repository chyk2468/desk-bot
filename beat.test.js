// node beat.test.js
const assert = require('assert'), { hear, beat } = require('./beat.js');
let seed = 1; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
// A made-up song: a drum on every beat, quieter hits between, and noise. Returns what is heard after `sec` seconds.
function play({ bpm, vol = .6, noise = .12, first = 130, sec = 10, drum = true }) {
  const gap = 60000 / bpm; let s, now = 1e6, list = [];
  for (let i = 0; i < sec * 50; i++) { const t = i * 20 - first, since = ((t % gap) + gap) % gap, half = ((t + gap / 2) % gap + gap) % gap; list.push(drum ? vol * Math.max(Math.exp(-since / 90), .45 * Math.exp(-half / 50), noise + random() * noise) : vol * (.5 + random() * .1)); now += 20; if (list.length === 20) { s = hear(s, list, now); list = []; } }
  return { s, now, since: ((now - 1e6 - first) % gap + gap) % gap, gap };
}
for (const bpm of [84, 96, 120, 128, 150]) for (const vol of [.9, .03]) {
  const r = play({ bpm, vol }), b = beat(r.s, r.now); assert(b, `${bpm} at ${vol}: no beat`);
  assert(Math.abs(b.bpm - bpm) < 1.5, `${bpm} at ${vol}: heard ${b.bpm}`);
  const off = Math.abs(b.ago - r.since), wrong = Math.min(off, r.gap - off); assert(wrong < 45, `${bpm}: ${wrong} ms off the beat`);
}
assert.equal(beat(play({ bpm: 100, drum: false }).s, 0), null, 'steady noise has no beat');
assert.equal(beat(play({ bpm: 120, vol: 0 }).s, 0), null, 'silence has no beat');
assert.equal(beat(play({ bpm: 120, sec: 3 }).s, 0), null, 'three seconds is too short to tell');
{ // The music stops: the dance goes on for a moment, then ends.
  let { s, now } = play({ bpm: 120 }); s = hear(s, Array(20).fill(0), now += 400); assert(beat(s, now)); for (let i = 0; i < 25; i++) s = hear(s, Array(20).fill(0), now += 400); assert.equal(beat(s, now), null);
}
assert.equal(beat(undefined, 0), null);
const t0 = process.hrtime.bigint(); play({ bpm: 120, sec: 20 }); const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 50; assert(ms < 60, `one look takes ${ms.toFixed(1)} ms`);
console.log(`beat: ok (${ms.toFixed(1)} ms a look)`);
