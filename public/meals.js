// Meal times: which meal card is due right now. It runs on the phone, so it works with the laptop off.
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
  Object.assign(root, { MEALS, mealTimes, createMeals });
})(typeof window === 'undefined' ? module.exports : window);
