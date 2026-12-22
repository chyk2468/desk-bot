// Looks after the person at the laptop: water, breaks, movement, sleep, sitting time and a morning hello.
// tick() gets the time and how long the laptop has been idle; everything else is worked out from that.
const fs = require('fs');
const MIN = 60e3, HOUR = 60 * MIN, GOAL = 6, MOVES = 8, EVERY = 90 * MIN, FROM = 10, TO = 21, AWAY = 5 * 60, BREAK_AFTER = 90 * MIN, BREAK_QUIET = 60 * MIN;

// A day starts at 5 AM, so a late night still belongs to the day before.
const day = now => { const t = new Date(now - 5 * 3600e3); return `${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()}`; };

module.exports = function createCare(file, wants = () => ({})) {
  let d = {}; try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  const save = () => { if (file) try { fs.writeFileSync(file, JSON.stringify(d)); } catch (e) { console.error('care:', e.message); } };
  let view = {};
  const goal = () => +wants().glasses || GOAL;
  const isTime = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
  // The last time the clock showed hh:mm before `now`.
  const lastTime = (hm, now) => { const t = new Date(now); t.setHours(...hm.split(':').map(Number), 0, 0); if (+t > now) t.setDate(t.getDate() - 1); return +t; };
  const self = () => ({ moves: d.moves || 0, moveGoal: +wants().movegoal || MOVES, sleep: d.sleep || null, sat: Math.round((d.sat || 0) / MIN), past: (d.past || []).slice(-6) });

  // A pause between two uses of the laptop is either the night or a walk away from the desk.
  function away(from, to, bed) {
    [from, to] = [from, to].map(t => Math.round(t / MIN) * MIN);
    const h = new Date(to).getHours();
    if (to - from >= 3 * HOUR && h >= 3 && h < 16 && !(d.sleep && from - d.sleep.to < 8 * HOUR)) {
      // Closing the laptop at 7 PM is not going to sleep, so the night starts at your bedtime at the earliest.
      const start = Math.max(from, lastTime(bed, to)), min = Math.round((to - start) / MIN);
      d.sleep = min >= 120 && min <= 660 ? { from: start, to, min } : { to, min: 0, unsure: true };
    } else d.moves = Math.min(20, (d.moves || 0) + 1);
  }

  // Starts when you first touch the laptop, or first tell the phone something, whichever comes first.
  function newDay(now) {
    const past = [...d.past || [], ...(d.day ? [{ day: d.day, drinks: d.drinks || 0, moves: d.moves || 0, sat: Math.round((d.sat || 0) / MIN), sleep: d.sleep?.min ? d.sleep : null }] : [])].slice(-35);
    d = { past, day: day(now), drinks: 0, first: now, workSince: now, seen: d.seen, used: d.used, ...(d.sleep && now - d.sleep.to < 3 * HOUR && { sleep: d.sleep }) }; save();
  }
  // o.bed: your bedtime. o.sick: unwell today, so water comes every hour. o.guess: this laptop cannot tell whether you are there, so nothing is worked out from pauses.
  function tick(now, idle, errs = 0, o = {}) {
    if (idle == null) return view;
    const here = idle < AWAY, hour = new Date(now).getHours();
    if (d.day !== day(now)) { if (!here) return view; newDay(now); }
    if (here) { const used = now - idle * 1000; if (d.used && used - d.used >= AWAY * 1000 && !o.guess) { away(d.used, used, o.bed || '23:30'); save(); } d.used = used; }
    // A five-minute gap, or the laptop being off, counts as a break.
    if (!here || now - (d.seen || 0) > AWAY * 1000) { d.workSince = null; d.breakAt = null; d.dueAt = null; }
    if (here && now - d.seen <= AWAY * 1000) d.sat = (d.sat || 0) + now - d.seen;
    if (here) { d.workSince ||= now; d.seen = now; }

    // Water: from the last glass, or half an hour after the day starts.
    const next = Math.max(d.last ? d.last + (o.sick ? 60 * MIN : EVERY) : d.first + 30 * MIN, d.snooze || 0);
    const wanted = here && hour >= FROM && hour < TO && d.drinks < goal() && now >= next;
    if (!wanted) { d.wantAt = null; d.dueAt = null; }
    else {
      d.wantAt ||= now;
      // Wait for a short pause in typing, but not longer than 15 minutes.
      if (!d.dueAt && (idle >= 8 || now - d.wantAt > 15 * MIN)) d.dueAt = now;
      // Ignored for 10 minutes: stop asking and try again in half an hour.
      if (d.dueAt && now - d.dueAt > 10 * MIN) { d.snooze = now + 30 * MIN; d.dueAt = null; d.wantAt = null; }
    }

    // Breaks: long work, or a rough hour with many errors, or very late at night.
    const worked = here && d.workSince ? now - d.workSince : 0, late = hour < 5;
    const why = worked >= BREAK_AFTER ? 'long' : late && worked >= 45 * MIN ? 'late' : errs >= 5 && worked >= 20 * MIN ? 'rough' : '';
    if (!why || d.dueAt || now < (d.breakQuiet || 0)) d.breakAt = null;
    else if (!d.breakAt && idle >= 5) { d.breakAt = now; d.why = why; }
    else if (d.breakAt && now - d.breakAt > 5 * MIN) { d.breakAt = null; d.breakQuiet = now + BREAK_QUIET; }

    view = { day: d.day, drinks: d.drinks, goal: goal(), thirsty: !!d.dueAt, rest: d.breakAt ? d.why : '', worked: Math.round(worked / MIN), ...self() };
    return view;
  }
  function act(what, now, b = {}) {
    if (d.day !== day(now) && ['drank', 'moved', 'slept'].includes(what)) newDay(now);
    if (what === 'drank') { d.drinks = Math.min(goal(), (d.drinks || 0) + 1); d.last = now; d.snooze = null; d.laters = 0; d.dueAt = d.wantAt = null; }
    // Said "Later" three times: it takes the hint.
    else if (what === 'later') { d.laters = (d.laters || 0) + 1; d.snooze = now + (d.laters < 3 ? 20 : 120) * MIN; d.dueAt = d.wantAt = null; }
    else if (what === 'rested') { d.breakAt = null; d.breakQuiet = now + BREAK_QUIET; }
    else if (what === 'notnow') { d.breakAt = null; d.nots = (d.nots || 0) + 1; d.breakQuiet = d.nots < 3 ? now + BREAK_QUIET : lastTime('05:00', now) + 24 * HOUR; }
    else if (what === 'undrank') { if (!d.drinks) return false; d.drinks--; }
    else if (what === 'moved') d.moves = Math.min(20, (d.moves || 0) + 1);
    else if (what === 'unmoved') { if (!d.moves) return false; d.moves--; }
    else if (what === 'slept') {
      if (!isTime(b.from) || !isTime(b.to)) return false; const to = lastTime(b.to, now), from = lastTime(b.from, to - 1), min = Math.round((to - from) / MIN);
      if (min < 60 || min > 16 * 60) return false; d.sleep = { from, to, min, own: true };
    }
    else if (what === 'forget') { d.past = []; d.sleep = null; }
    else return false;
    save(); view = { ...view, ...self(), day: d.day, drinks: d.drinks || 0, thirsty: !!d.dueAt, rest: d.breakAt ? d.why : '' }; return true;
  }
  return { tick, act, view: () => view, save, past: () => d.past || [] };
};
module.exports.dayOf = day;
