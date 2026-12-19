// Finds the beat in a stream of loudness numbers, one every 20 ms. hear(state, numbers, now) gives the new state; beat(state, now) what to dance to, or null.
const STEP = 20, KEEP = 400, SLOW = 70, FAST = 175;
// The next number expected soon: straight line between two neighbours.
const at = (a, x) => { const i = Math.floor(x), f = x - i; return i < 0 || i + 1 >= a.length ? 0 : a[i] * (1 - f) + a[i + 1] * f; };

function find(v) {
  // Only sudden rises count, compared with what is usual just around them.
  const rise = v.map((x, i) => i < 2 ? 0 : Math.max(0, x - Math.max(v[i - 1], v[i - 2]) * .98)), on = rise.map((x, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - 25); k < Math.min(v.length, i + 26); k++, n++) s += rise[k]; return Math.max(0, x - s / n); });
  const all = on.reduce((a, b) => a + b * b, 0); if (!all) return null;
  const raw = on.map((x, i) => .25 * (on[i - 1] || 0) + .5 * x + .25 * (on[i + 1] || 0)), mid = raw.reduce((a, b) => a + b, 0) / raw.length, soft = raw.map(x => x - mid), same = soft.reduce((a, b) => a + b * b, 0);
  let best = null;
  for (let bpm = SLOW; bpm <= FAST; bpm += .5) {
    // A real beat also fits two, three and four beats later, which also makes the speed exact.
    const gap = 60000 / bpm / STEP; let fit = 0; for (let m = 1; m <= 4; m++) { let s = 0; for (let i = Math.ceil(gap * m) + 1; i < soft.length; i++) s += soft[i] * at(soft, i - gap * m); fit += s / same * soft.length / (soft.length - gap * m) / 4; }
    const score = fit * Math.exp(-.5 * (Math.log2(bpm / 118) / .9) ** 2); if (!best || score > best.score) best = { bpm, gap, fit, score };
  }
  if (best.fit < .22) return null;
  let top = -1, phase = 0; for (let p = 0; p < best.gap; p += .5) { let s = 0; for (let x = soft.length - 1 - p; x > 0; x -= best.gap) s += at(soft, x); if (s > top) { top = s; phase = p; } }
  return { bpm: best.bpm, ago: phase * STEP };
}

function hear(state, numbers, now) {
  const v = [...(state?.v || []), ...numbers.filter(Number.isFinite)].slice(-KEEP), loud = Math.max(...v.slice(-100), 0);
  const got = v.length >= 250 && loud > .004 ? find(v) : null, old = state?.got;
  // One odd stretch does not stop the dance: the last beat is believed for 6 more seconds.
  return { v, loud, got: got ? { bpm: got.bpm, at: now - got.ago, seen: now } : old && now - old.seen < 6000 && loud > .004 ? old : null };
}
const beat = (s, now) => s?.got ? { bpm: s.got.bpm, ago: Math.round((now - s.got.at) % (60000 / s.got.bpm)), size: Math.round(Math.min(1, Math.sqrt(s.loud)) * 100) / 100 } : null;
module.exports = { hear, beat };
