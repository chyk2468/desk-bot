// One switch for every source: ways are tried in order, the first good answer wins, and it goes back to the first choice when that recovers.
// A way is { name, get(signal), when? }. get() gives the answer, null for "nothing right now", or throws. A source is just a list of ways.
const CLOCK = { now: Date.now, set: setTimeout, clear: clearTimeout };
const NOTES = { on: '', backup: 'The first choice is not answering, so a backup is in use.', stale: 'Showing the last good answer.', off: 'No answer right now. Trying again by itself.' };

// setup(): what the owner must do, or ''. note(state, via): extra words. good(value): is it usable. at(value): when it was true.
module.exports = function createSwitch({ id, name, every = 60e3, staleAfter = 3600e3, timeout = 10e3, cool = 30e3, maxCool = 1800e3, ways,
  setup = () => '', note = () => '', good = () => true, at: timeOf, onChange = () => {}, log = console.error, clock = CLOCK }) {
  const health = new Map(ways.map(w => [w, { fails: 0, until: 0, busy: false }]));
  let value = null, text = 'null', used = null, at = 0, asked = 0, missed = false, ran = false;
  let on = false, running = null, again = false, timer, stop = null, turn = 0;
  const usable = () => ways.filter(w => !w.when || w.when());
  const alive = () => !!used && clock.now() - at < staleAfter;
  const safe = (f, or) => { try { return f() ?? or; } catch { return or; } };

  function attempt(way) {
    const h = health.get(way), mine = stop = new AbortController(); let late;
    h.busy = true;
    const work = (async () => way.get(mine.signal))(), free = () => { h.busy = false; };
    work.then(free, free);
    return Promise.race([work, new Promise((_, no) => { late = clock.set(() => { no(new Error('too slow')); mine.abort(); }, timeout); })]).finally(() => clock.clear(late));
  }
  function keep(way, got) {
    const t = JSON.stringify(got), changed = t !== text || !used;
    value = got; text = t; used = way; missed = false; asked = clock.now(); at = safe(() => timeOf?.(got), asked);
    if (changed) safe(() => onChange(got));
  }
  async function run(force) {
    const mine = turn;
    for (const way of usable()) {
      const h = health.get(way);
      // A backup that answered lately is not asked again just because the first choice is being retried.
      if (way === used && !missed && !force && clock.now() - asked < every * 0.9) return;
      // A call that ignored its time limit may still be going; never start a second one beside it.
      if (h.busy || clock.now() < h.until) continue;
      let got, error;
      try { got = await attempt(way); if (got === undefined || !good(got)) error = new Error('no usable answer'); } catch (e) { error = e || new Error('failed'); }
      if (mine !== turn) return;
      if (!error) { if (h.fails) log(`${id}: ${way.name} works again`); h.fails = h.until = 0; return keep(way, got); }
      if (!h.fails++) log(`${id}: ${way.name}: ${String(error.message || error).slice(0, 120)}`);
      h.until = clock.now() + Math.min(maxCool, cool * 2 ** (h.fails - 1));
    }
    missed = true;
  }
  // Wait the normal time, or less when a better way than the one in use may be tried sooner.
  function plan() {
    if (!on) return;
    const list = usable(), better = missed || !used ? list : list.slice(0, Math.max(0, list.indexOf(used))), now = clock.now();
    const waits = better.map(w => health.get(w).until - now).filter(ms => ms > 0);
    timer = clock.set(() => go(false), Math.max(50, Math.min(every, ...waits)));
  }
  function go(force) {
    if (running) { again ||= force; return running; }
    clock.clear(timer);
    return running = run(force).catch(e => log(`${id}: ${e.message}`)).then(() => {
      running = null; ran = true;
      if (again) { again = false; return go(true); }
      plan();
    });
  }
  return {
    start() { if (!on) { on = true; go(true); } },
    stop() { on = false; clock.clear(timer); stop?.abort(); },
    // Naming a way says "this one is alive", so its waiting time is dropped.
    refresh(way) { for (const [w, h] of health) if (w.name === way) h.fails = h.until = 0; return go(true); },
    // Forget everything, for when the question itself changed (a new city).
    reset() {
      turn++; value = null; text = 'null'; used = null; at = asked = 0; missed = ran = false;
      for (const h of health.values()) h.fails = h.until = 0;
      stop?.abort(); return on ? go(true) : Promise.resolve();
    },
    value: () => alive() ? value : null,
    ran: () => ran,
    status() {
      const ask = missed || !used ? safe(setup, '') : '', ok = alive();
      const state = ask ? 'setup' : !ok ? 'off' : missed ? 'stale' : used === usable()[0] ? 'on' : 'backup', via = ok ? used.name : null;
      const idle = state === 'off' && !ran ? (on ? 'Starting.' : 'Not started.') : '';
      return { id, name, state, via, at: at || null, note: ask || idle || safe(() => note(state, via), '') || NOTES[state] };
    },
  };
};
