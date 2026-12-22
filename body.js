// Workouts, meals and medicine. All of it stays in data/body.json, goes only to a phone with the PIN, and is never sent to an AI.
// act() is called by the phone. b.at says when it was tapped: with the laptop off, the phone keeps it and sends it later.
const fs = require('fs'), clean = require('./feeds/clean.js'), { dayOf } = require('./care.js');
const DAY = 864e5, isTime = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const MEALS = ['breakfast', 'lunch', 'snacks', 'dinner'], ATE = ['well', 'small', 'skipped'], EVENT = ['going', 'no', 'done', 'short', 'missed'], WORK = ['gym', 'room', 'set'];
const whole = (v, from, to) => Number.isInteger(v) && v >= from && v <= to, trim = (o, n) => Object.fromEntries(Object.entries(o).slice(-n));

module.exports = function createBody(file) {
  const START = { goal: 0, coffee: '', travel: 15, meds: [], sick: '', log: [], meals: {}, events: {} };
  let d = {}; try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  d = { ...structuredClone(START), ...d };
  const save = () => { if (file) try { fs.writeFileSync(file, JSON.stringify(d)); } catch (e) { console.error('body:', e.message); } };
  const add = (now, kind, more) => { d.log = [...d.log, { at: Math.max(now, (d.log.at(-1)?.at || 0) + 1), day: dayOf(now), kind, ...more }].slice(-1500); };
  const med = b => d.meds.find(m => m.id === b.id);
  const acts = {
    plan: b => { if (whole(b.goal, 0, 7)) d.goal = b.goal; if (b.coffee === '' || isTime(b.coffee)) d.coffee = b.coffee; if (whole(b.travel, 0, 120)) d.travel = b.travel; },
    addmed: (b, now) => { const text = clean(String(b.text ?? ''), 40); if (!text || !isTime(b.time) || d.meds.length >= 8) return false; d.meds.push({ id: now.toString(36) + d.meds.length, text, time: b.time, taken: '', later: 0 }); },
    dropmed: b => { const n = d.meds.length; d.meds = d.meds.filter(m => m.id !== b.id); return n !== d.meds.length; },
    took: (b, now) => { const m = med(b); if (!m) return false; m.taken = b.on === false ? '' : dayOf(now); m.later = 0; },
    medlater: (b, now) => { const m = med(b); if (!m) return false; m.later = now + 15 * 60e3; },
    sick: (b, now) => { d.sick = b.on === true ? dayOf(now) : ''; },
    // A second tap takes the rest day back.
    rest: (b, now) => { const day = dayOf(now), left = d.log.filter(x => !(x.day === day && x.kind === 'rest')); if (left.length < d.log.length) d.log = left; else add(now, 'rest'); },
    done: (b, now) => { if (!['gym', 'room'].includes(b.kind)) return false; add(now, b.kind, whole(b.min, 1, 300) ? { min: b.min } : {}); },
    set: (b, now) => { const name = clean(String(b.name ?? ''), 30); if (!name || !whole(b.sets, 1, 20) || !whole(b.reps, 1, 100) || !(b.kg >= 0 && b.kg <= 500)) return false; add(now, 'set', { name, sets: b.sets, reps: b.reps, kg: Math.round(b.kg * 10) / 10 }); },
    unset: b => { const n = d.log.length; d.log = d.log.filter(x => x.at !== b.id); return n !== d.log.length; },
    ate: (b, now) => { if (!MEALS.includes(b.meal) || !ATE.includes(b.how)) return false; const day = dayOf(now); d.meals = trim({ ...d.meals, [day]: { ...d.meals[day], [b.meal]: b.how } }, 60); },
    forget: () => { d = structuredClone(START); },
    event: (b, now) => { if (typeof b.id !== 'string' || !b.id || b.id.length > 200 || !EVENT.includes(b.how)) return false; const k = '#' + b.id, was = d.events[k]; d.events = trim({ ...d.events, [k]: b.how }, 60); if (['done', 'short'].includes(b.how) && !['done', 'short'].includes(was)) add(now, 'gym', b.how === 'short' ? { short: true } : {}); },
  };
  return {
    save, workDays: () => new Set(d.log.filter(x => WORK.includes(x.kind)).map(x => x.day)),
    act(b, now) { if (Number.isFinite(b.at) && b.at <= now && now - b.at < DAY) now = b.at; if (!Object.hasOwn(acts, b.did) || acts[b.did](b, now) === false) return false; save(); return true; },
    view(now) {
      const has = (day, kinds) => d.log.some(x => x.day === day && kinds.includes(x.kind)), about = t => ({ day: dayOf(t), work: has(dayOf(t), WORK), rest: has(dayOf(t), ['rest']), meals: d.meals[dayOf(t)] || {} });
      // The week starts on Monday, and a day starts at 5 AM.
      const gone = (new Date(now - 5 * 3600e3).getDay() + 6) % 7, week = Array.from({ length: gone + 1 }, (_, i) => about(now - i * DAY)), today = about(now), lifts = new Map();
      for (const x of d.log) if (x.kind === 'set') { const k = x.name.toLowerCase(), old = lifts.get(k); lifts.delete(k); lifts.set(k, { ...x, best: Math.max(x.kg, old?.best || 0) }); }
      return { goal: d.goal, coffee: d.coffee, travel: d.travel, meds: d.meds, sick: d.sick === dayOf(now), worked: today.work, rested: today.rest, done: week.filter(x => x.work).length, rests: week.filter(x => x.rest && !x.work).length, left: 7 - gone,
        days: Array.from({ length: 7 }, (_, i) => about(now - (6 - i) * DAY)), lifts: [...lifts.values()].reverse().slice(0, 12), events: d.events };
    },
  };
};
