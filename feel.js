// How your days felt, worries kept until tomorrow, good things, and who to talk to. All of it stays in data/feel.json,
// goes only to a phone with the PIN (the moods of one week also to the laptop window, when you click Show there), and is never sent to an AI or to anyone else.
const fs = require('fs'), clean = require('./feeds/clean.js'), { dayOf } = require('./care.js');
const MIN = 60e3, DAY = 864e5, whole = (v, from, to) => Number.isInteger(v) && v >= from && v <= to, text = (v, n) => clean(typeof v === 'string' ? v : '', n);
const mean = list => list.reduce((n, x) => n + x, 0) / list.length;

module.exports = function createFeel(file) {
  const EMPTY = { moods: {}, skipped: '', goods: [], worries: [], calm: {}, quiet: 0, person: { name: '', phone: '' }, help: { name: '', phone: '' } };
  let d = {}; try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {} d = { ...structuredClone(EMPTY), ...d };
  const save = () => { if (file) try { fs.writeFileSync(file, JSON.stringify(d)); } catch (e) { console.error('feel:', e.message); } };
  const trim = (o, n) => Object.fromEntries(Object.entries(o).slice(-n)), id = (now, list) => now.toString(36) + '-' + list.length;
  const recent = (day, now) => Array.from({ length: 42 }, (_, i) => dayOf(now - i * DAY)).includes(day), drop = (k, b) => { const n = d[k].length; d[k] = d[k].filter(x => x.id !== b.id); return n !== d[k].length; };
  const contact = b => { const phone = text(b.phone, 24); return phone && !/^\+?[\d ()-]{3,}$/.test(phone) ? null : { name: text(b.name, 40), phone }; };
  const acts = {
    // n: 1 awful to 5 great, 0 takes it back. b.day: an earlier day, from the month page.
    mood: (b, now) => { const day = b.day ?? dayOf(now); if (!whole(b.n, 0, 5) || !recent(day, now)) return false; const { [day]: _, ...rest } = d.moods; d.moods = b.n ? trim({ ...rest, [day]: b.n }, 400) : rest; },
    skip: (b, now) => { d.skipped = dayOf(now); },
    good: (b, now) => { const t = text(b.text, 140); if (!t) return false; d.goods = [...d.goods, { id: id(now, d.goods), day: dayOf(now), text: t }].slice(-400); },
    ungood: b => drop('goods', b),
    worry: (b, now) => { const t = text(b.text, 300); if (!t || d.worries.length >= 20) return false; d.worries.push({ id: id(now, d.worries), day: dayOf(now), text: t }); },
    letgo: b => drop('worries', b),
    // Everything handed back today goes away until tomorrow.
    keep: (b, now) => { for (const w of d.worries) w.day = dayOf(now); },
    quiet: (b, now) => { if (!whole(b.min, 0, 60)) return false; d.quiet = b.min ? now + b.min * MIN : 0; },
    calm: (b, now) => { if (!whole(b.min, 1, 60)) return false; const day = dayOf(now); d.calm = trim({ ...d.calm, [day]: (d.calm[day] || 0) + b.min }, 400); },
    person: b => { const c = contact(b); if (!c) return false; d.person = c; }, help: b => { const c = contact(b); if (!c) return false; d.help = c; },
    forget: () => { d = { ...structuredClone(EMPTY), person: d.person, help: d.help }; },
  };
  // What goes with your better days: only after two weeks, only with four days on each side, and only a clear difference. It is a hint, not proof.
  function links(past, worked) {
    const rows = Object.entries(d.moods).map(([day, n]) => ({ n, day, ...past.find(p => p.day === day) })); if (rows.length < 14) return [];
    const ways = { sleep: r => r.sleep?.min ? r.sleep.min >= 420 : null, move: r => r.moves == null ? null : r.moves >= 4, water: r => r.drinks == null ? null : r.drinks >= 5, sport: r => worked.has(r.day), calm: r => !!d.calm[r.day] };
    return Object.entries(ways).map(([k, is]) => { const yes = rows.filter(r => is(r) === true).map(r => r.n), no = rows.filter(r => is(r) === false).map(r => r.n); return [k, yes.length >= 4 && no.length >= 4 ? mean(yes) - mean(no) : 0]; }).filter(x => x[1] >= .6).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]);
  }
  return {
    save, quiet: now => d.quiet > now,
    act(b, now) { if (Number.isFinite(b.at) && b.at <= now && now - b.at < DAY) now = b.at; if (!Object.hasOwn(acts, b.did) || acts[b.did](b, now) === false) return false; save(); return true; },
    // past: the finished days from care.js. worked: the days with sport.
    view(now, past = [], worked = new Set()) {
      const today = dayOf(now), low = Array.from({ length: 7 }, (_, i) => d.moods[dayOf(now - i * DAY)]).filter(n => n <= 2).length;
      return { today, mood: d.moods[today] || 0, asked: !!d.moods[today] || d.skipped === today, heavy: low >= 3, moods: trim(d.moods, 60), count: Object.keys(d.moods).length, goods: d.goods.slice(-60), good: d.goods.some(g => g.day === today), calm: d.calm[today] || 0,
        worries: d.worries, due: d.worries.filter(w => w.day !== today).length, quiet: Math.max(0, Math.round((d.quiet - now) / 1000)), person: d.person, help: d.help, links: links(past, worked) };
    },
  };
};
