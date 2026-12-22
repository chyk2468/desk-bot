// Meal times and medicine: which card is due right now. It runs on the phone, so it works with the laptop off.
// Each meal of the day is pending, snoozed, going or done. All of them start again at midnight.
(function (root) {
  const MIN = 60e3, LAST = 30 * MIN, SNOOZE = 20 * MIN, SHOW = 15 * MIN, AFTER = 60 * MIN;
  const MEALS = { breakfast: ['Breakfast', '07:00', '09:00'], lunch: ['Lunch', '12:00', '14:00'], snacks: ['Snacks', '17:00', '18:30'], dinner: ['Dinner', '19:00', '21:00'] };
  const isTime = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v), at = (now, t) => new Date(now).setHours(...t.split(':').map(Number), 0, 0);
  // Saved times, or the normal ones where nothing usable was saved.
  const mealTimes = saved => Object.fromEntries(Object.entries(MEALS).map(([id, [, from, to]]) => { const s = saved?.[id]; return [id, isTime(s?.[0]) && isTime(s?.[1]) && s[0] < s[1] ? [s[0], s[1]] : [from, to]]; }));

  function createMeals(store) {
    let d = {}; try { d = JSON.parse(store?.meals || '{}') || {}; } catch {}
    const put = (now, id, v) => { d = { ...today(now), [id]: v }; try { if (store) store.meals = JSON.stringify(d); } catch {} };
    const today = now => { const day = new Date(now).toDateString(); return d.day === day ? d : d = { day }; };
    return {
      // { id, name, stage, to, left } or null. stage: start, soon (closes within 30 minutes) or going.
      due(now, times) {
        // Only the latest meal that has opened counts, so dinner replaces a forgotten snack.
        const open = Object.keys(MEALS).map(id => ({ id, from: at(now, times[id][0]), to: at(now, times[id][1]) })).filter(m => m.from <= now).sort((a, b) => b.from - a.from)[0];
        if (!open) return null;
        const { id, from, to } = open, t = today(now)[id], as = stage => ({ id, name: MEALS[id][0], stage, to, left: Math.ceil((to - now) / MIN) });
        if (t?.s === 'done') return null;
        if (t?.s === 'going') return now < to + AFTER ? as('going') : null;
        if (now >= to) return null;
        const last = Math.max(from, to - LAST), asleep = t?.s === 'snoozed' && now < t.until;
        // The closing warning ends a snooze that began before it.
        if (now >= last) return asleep && t.at >= last ? null : as('soon');
        if (asleep) return null;
        if (!t) put(now, id, { s: 'pending', at: now });
        // Ignored for 15 minutes: step aside for 20, then ask again, so it never blocks the screen for two hours.
        const since = t ? t.until || t.at : now;
        return (now - since) % (SHOW + SNOOZE) < SHOW ? as('start') : null;
      },
      set(id, s, now) { put(now, id, { s, at: now, ...(s === 'snoozed' && { until: now + SNOOZE }) }); },
    };
  }
  // The day as the laptop writes it. It starts at 5 AM.
  const dayOf = now => { const t = new Date(now - 5 * 60 * MIN); return `${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()}`; };
  // Medicine: the first one whose time has come and is not taken yet, for up to 3 hours. Like a meal it asks for 15 minutes, then steps aside for 20.
  function dueMed(meds, now) {
    const early = new Date(now - 5 * 60 * MIN), day = dayOf(now), since = t => { const [h, m] = t.split(':').map(Number); return early.getHours() * 60 + early.getMinutes() - (h * 60 + m + 1140) % 1440; };
    return (meds || []).filter(m => { const late = since(m.time); return m.taken !== day && late >= 0 && late < 180 && late % 35 < 15 && now >= (m.later || 0); }).sort((a, b) => since(b.time) - since(a.time))[0] || null;
  }
  Object.assign(root, { MEALS, mealTimes, createMeals, dueMed, dayOf });
})(typeof window === 'undefined' ? module.exports : window);
