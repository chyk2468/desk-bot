// Looks after the person at the laptop: water, breaks and a morning hello.
// tick() gets the time and how long the laptop has been idle; everything else is worked out from that.
const fs = require('fs');
const MIN = 60e3, GOAL = 6, EVERY = 90 * MIN, FROM = 10, TO = 21, AWAY = 5 * 60, BREAK_AFTER = 90 * MIN, BREAK_QUIET = 60 * MIN;

module.exports = function createCare(file) {
  let d = {}; try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  const save = () => { if (file) try { fs.writeFileSync(file, JSON.stringify(d)); } catch (e) { console.error('care:', e.message); } };
  const day = now => { const t = new Date(now - 5 * 3600e3); return `${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()}`; };  // a day starts at 5 AM
  let view = {};

  function tick(now, idle, errs = 0) {
    if (idle == null) return view;
    const here = idle < AWAY, hour = new Date(now).getHours();
    if (d.day !== day(now)) { if (!here) return view; d = { day: day(now), drinks: 0, first: now, workSince: now, seen: now }; save(); }
    // A five-minute gap, or the laptop being off, counts as a break.
    if (!here || now - (d.seen || 0) > AWAY * 1000) { d.workSince = null; d.breakAt = null; d.dueAt = null; }
    if (here) { d.workSince ||= now; d.seen = now; }

    // Water: from the last glass, or half an hour after the day starts.
    const next = Math.max(d.last ? d.last + EVERY : d.first + 30 * MIN, d.snooze || 0);
    const wanted = here && hour >= FROM && hour < TO && d.drinks < GOAL && now >= next;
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

    view = { day: d.day, drinks: d.drinks, goal: GOAL, thirsty: !!d.dueAt, rest: d.breakAt ? d.why : '', worked: Math.round(worked / MIN) };
    return view;
  }
  function act(what, now) {
    if (what === 'drank') { d.drinks = Math.min(GOAL, (d.drinks || 0) + 1); d.last = now; d.snooze = null; d.dueAt = d.wantAt = null; }
    else if (what === 'later') { d.snooze = now + 20 * MIN; d.dueAt = d.wantAt = null; }
    else if (what === 'rested') { d.breakAt = null; d.breakQuiet = now + BREAK_QUIET; }
    else if (what === 'undrank') { if (!d.drinks) return false; d.drinks--; }
    else return false;
    save(); view = { ...view, drinks: d.drinks, thirsty: !!d.dueAt, rest: d.breakAt ? d.why : '' }; return true;
  }
  return { tick, act, view: () => view, save };
};
