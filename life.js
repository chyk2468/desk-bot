// The personal side of the bot: to-dos, focus timer, daily nudges, coins and what it knows about you.
// tick() gets the time and how long the laptop has been idle; act() is called by a phone with the PIN.
const fs = require('fs'), path = require('path');
const { parseWhen } = require(path.join(__dirname, process.env.DESK_BOT_TEST && process.env.DESK_BOT_PUBLIC || (fs.existsSync(path.join(__dirname, 'public', 'when.js')) ? 'public' : 'next'), 'when.js'));
const MIN = 60e3, GAP = 8 * MIN, SIT = 50 * MIN, PAUSE = 5, WAIT = 10 * MIN, SHOW = { eyes: 35e3, stretch: 5 * MIN, bed: 10 * MIN, brief: 10 * MIN, wrap: 10 * MIN, review: 10 * MIN };
const SHOP = { glasses: 30, cap: 40, bow: 40, headphones: 60, crown: 150 };
const FESTIVALS = { '1-1': 'newyear', '1-14': 'kite', '1-15': 'kite', '1-26': 'flag', '8-15': 'flag', '10-31': 'pumpkin', '12-24': 'xmas', '12-25': 'xmas', '12-31': 'newyear' };
// Diwali follows the moon, so the dates are listed.
const DIWALI = ['2027-10-29', '2028-10-17', '2029-11-5'];
// Kite day, Diwali and the flag days are India's own.
if (!/Kolkata|Calcutta/.test(Intl.DateTimeFormat().resolvedOptions().timeZone)) { for (const day of ['1-14', '1-15', '1-26', '8-15']) delete FESTIVALS[day]; DIWALI.length = 0; }
const WANTS = ['sleep', 'move', 'mind', 'water', 'focus', 'mail'];
const PACKS = { exam: ['Hall ticket', 'ID card', 'Pens and a pencil', 'Calculator', 'Water bottle'], interview: ['Two copies of your resume', 'ID card', 'Clothes ready', 'Notebook and pen', 'Phone charged'] };
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const isTime = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

module.exports = function createLife(file) {
  let d = {}; try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  d = { todos: [], coins: 0, streak: 0, owned: [], worn: '', said: {}, done: 0, jobs: 0, mins: 0, me: {}, facts: [], past: [], packs: {}, prep: {}, ...d };
  d.me = { name: '', birthday: '', city: '', bed: '23:30', ...d.me };
  const save = () => { if (file) try { fs.writeFileSync(file, JSON.stringify(d)); } catch (e) { console.error('life:', e.message); } };
  const dayOf = now => { const t = new Date(now - 5 * 3600e3); return `${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()}`; };  // a day starts at 5 AM
  // Minutes since 5 AM, so a bedtime after midnight still belongs to the same day.
  const clock = now => { const t = new Date(now); return (t.getHours() * 60 + t.getMinutes() + 1140) % 1440; };
  const mark = s => { const [h, m] = s.split(':').map(Number); return (h * 60 + m + 1140) % 1440; };
  let nudge = null, lastNudge = 0, workSince = 0, eyesAt = 0, stretchAt = 0, seen = 0, waitAt = 0;

  // sick: unwell today, so nothing asks you to move.
  function tick(now, idle, busyCard = false, sick = false) {
    if (idle == null) return;
    const here = idle < 300, day = dayOf(now);
    if (here && d.day !== day) {
      const before = d.day; if (before) d.past = [...d.past, { day: before, done: d.done, jobs: d.jobs, mins: d.mins }].slice(-35); d.mins = 0; d.streak = before && dayOf(now - 864e5) === before ? d.streak + 1 : 1;
      d.day = day; d.said = {}; d.skips = 0; d.done = 0; d.jobs = 0; d.todos = d.todos.filter(t => !t.done); save();
    }
    if (!here || now - seen > 300e3) workSince = eyesAt = stretchAt = now; if (here) seen = now;
    if (d.focus && now >= d.focus.until) {
      const work = d.focus.kind === 'work'; if (work) { d.coins += 5; d.mins += d.focus.min || 0; const t = d.todos.find(x => x.id === d.focus.id); d.ask = t && !t.done ? t.id : ''; } else d.ask = '';
      d.focus = work ? { kind: 'rest', until: now + 5 * MIN } : null; d.focusEnded = { kind: work ? 'work' : 'rest', at: now }; save();
    }
    if (nudge && (now - nudge.at > SHOW[nudge.kind] || !here)) { if (nudge.kind !== 'eyes') lastNudge = now; nudge = null; }
    // One thing at a time, never over a water or break question, and never during focus time.
    if (nudge || !here || busyCard || d.focus?.kind === 'work') return;
    const c = clock(now), bed = mark(d.me.bed), due = (kind, from, len) => !d.said[kind] && c >= from && c < from + len;
    const kind = due('brief', 0, 420) ? 'brief' : now - lastNudge < GAP ? '' : due('wrap', Math.max(0, bed - 30), 30) ? 'wrap' : due('bed', bed, 240) && now >= (d.bedAt || 0) ? 'bed'
      : new Date(now).getDay() === 0 && due('review', 720, 240) ? 'review' // Sunday from 5 PM
      : now - stretchAt >= SIT && !sick && (d.skips || 0) < 3 ? 'stretch' : now - eyesAt >= 20 * MIN ? 'eyes' : '';
    if (!kind) { waitAt = 0; return; }
    // Never in the middle of a sentence: it waits for a short pause in typing, but not longer than 10 minutes.
    waitAt ||= now; if (idle < PAUSE && now - waitAt < WAIT) return;
    waitAt = 0; nudge = { kind, at: now }; if (kind === 'stretch') stretchAt = eyesAt = now; else if (kind === 'eyes') eyesAt = now; else { d.said[kind] = 1; save(); }
  }

  const day0 = (b, now) => Number.isFinite(b.at) && b.at > now - 400 * 864e5 && b.at < Math.max(now, Date.now()) + 800 * 864e5 ? { at: b.at, ...(b.allDay === true && { allDay: true }) } : {};
  const acts = {
    // quick: a day or time in the words becomes the date. Otherwise the words stay as they are.
    todo: (b, now) => { const p = b.quick ? parseWhen(clean(b.text, 160), now) : { text: b.text, ...day0(b, now) }, text = clean(p.text, 120); if (!text || d.todos.length >= 50) return false; d.todos.push({ id: Date.now().toString(36) + d.todos.length, text, done: false, ...(p.at && { at: p.at }), ...(p.allDay && { allDay: true }) }); },
    // Another day for a to-do, or none.
    move: (b, now) => { const t = d.todos.find(x => x.id === b.id), to = day0(b, now); if (!t || b.at && !to.at) return false; delete t.at; delete t.allDay; Object.assign(t, to); },
    rename: b => { const t = d.todos.find(x => x.id === b.id), text = clean(b.text, 120); if (!t || !text) return false; t.text = text; },
    finish: b => { const t = d.todos.find(x => x.id === b.id); if (!t || t.done) return false; t.done = true; d.done++; d.coins += 3; },
    // After the focus time: the to-do is not finished yet.
    notyet: () => { if (!d.ask) return false; d.ask = ''; },
    remove: b => { const n = d.todos.length; d.todos = d.todos.filter(x => x.id !== b.id); return n !== d.todos.length; },
    // Taking back a removal keeps the id and whether it was done. A removal never paid anything, so nothing is paid twice.
    restore: b => { const text = clean(b.text, 120); if (!text || typeof b.id !== 'string' || !b.id || d.todos.length >= 50 || d.todos.some(x => x.id === b.id)) return false; d.todos.push({ id: b.id.slice(0, 40), text, done: b.done === true, ...day0(b, 0) }); },
    // Reopening takes back the 3 coins that finishing gave, and never goes below zero.
    reopen: b => { const t = d.todos.find(x => x.id === b.id); if (!t || !t.done) return false; t.done = false; d.done = Math.max(0, d.done - 1); d.coins = Math.max(0, d.coins - 3); },
    focus: (b, now) => { const m = Math.min(90, Math.max(5, Math.round(+b.minutes) || 25)); d.focus = { kind: 'work', until: now + m * MIN, min: m, id: d.todos.some(t => t.id === b.id && !t.done) ? b.id : '' }; d.ask = ''; nudge = null; },
    unfocus: () => { d.focus = null; },
    ok: (b, now) => { if (!nudge) return false; nudge = null; lastNudge = now; },
    // 15 more minutes: bedtime comes back then.
    bedlater: (b, now) => { if (nudge?.kind !== 'bed') return false; d.bedAt = now + 15 * MIN; delete d.said.bed; return acts.ok(b, now); },
    // "Not now" to moving, three times: no more of it today.
    skip: (b, now) => { if (nudge?.kind === 'stretch') d.skips = (d.skips || 0) + 1; return acts.ok(b, now); },
    // What you want it to remember. The robot's brain sees these when you ask it something.
    fact: (b, now) => { const text = clean(b.text, 140); if (!text || d.facts.length >= 30 || d.facts.some(f => f.text === text)) return false; d.facts.push({ id: now.toString(36) + '-' + d.facts.length, text }); },
    unfact: b => { const n = d.facts.length; d.facts = d.facts.filter(f => f.id !== b.id); return n !== d.facts.length; },
    // Getting ready for an exam or an interview: your own list for each kind, and the ticks, the way there and "all set" for each event.
    pack: b => { if (!Object.hasOwn(PACKS, b.kind) || !Array.isArray(b.items) || b.items.length > 20) return false; d.packs[b.kind] = [...new Set(b.items.map(i => clean(i, 40)).filter(Boolean))]; },
    prep: b => { if (typeof b.id !== 'string' || !b.id || b.id.length > 200) return false; const k = '#' + b.id, p = { ticks: [], ready: false, way: 0, ...d.prep[k] };
      if (Array.isArray(b.ticks)) p.ticks = b.ticks.slice(0, 20).map(i => clean(i, 40)); if (typeof b.ready === 'boolean') p.ready = b.ready; if (Number.isInteger(b.way) && b.way >= 0 && b.way <= 240) p.way = b.way; const { [k]: _, ...rest } = d.prep; d.prep = Object.fromEntries([...Object.entries(rest), [k, p]].slice(-40)); },
    forget: b => { if (b.what === 'me') d.me = { name: '', birthday: '', city: '', bed: '23:30', met: true }; else if (b.what === 'facts') d.facts = []; else if (b.what === 'todos') { d.todos = []; d.ask = ''; } else if (b.what === 'days') { d.past = []; d.prep = {}; d.packs = {}; } else return false; },
    wear: b => { if (b.item === '') { d.worn = ''; return; } if (!Object.hasOwn(SHOP, b.item)) return false; if (!d.owned.includes(b.item)) { if (d.coins < SHOP[b.item]) return false; d.coins -= SHOP[b.item]; d.owned.push(b.item); } d.worn = b.item; },
    me: b => { if (isTime(b.bed)) d.me.bed = b.bed; if (b.met === true) d.me.met = true; if (Array.isArray(b.wants)) d.me.wants = WANTS.filter(w => b.wants.includes(w)); for (const k of ['name', 'city']) if (k in b) d.me[k] = clean(b[k], 40); if ('birthday' in b && (b.birthday === '' || /^(0?[1-9]|1[0-2])-(0?[1-9]|[12]\d|3[01])$/.test(b.birthday))) d.me.birthday = b.birthday.replace(/\b0/g, ''); },
  };
  return {
    tick, save,
    act(b, now) { if (!Object.hasOwn(acts, b.did) || acts[b.did](b, now) === false) return false; save(); return true; },
    moved() { d.coins += 1; save(); },
    jobDone() { d.jobs++; d.coins += 1; save(); },
    view(now) {
      const t = new Date(now), md = `${t.getMonth() + 1}-${t.getDate()}`;
      return { day: d.day, todos: d.todos, coins: d.coins, streak: d.streak, owned: d.owned, worn: d.worn, shop: SHOP, me: d.me, done: d.done, jobs: d.jobs, nudge: nudge?.kind || '', facts: d.facts, past: d.past.slice(-6), mins: d.mins, packs: { ...PACKS, ...d.packs }, prep: d.prep, ask: d.focus?.kind === 'rest' && d.todos.find(t => t.id === d.ask && !t.done) || null,
        focus: d.focus ? { kind: d.focus.kind, left: Math.max(0, Math.round((d.focus.until - now) / 1000)), on: d.focus.id && d.todos.find(t => t.id === d.focus.id)?.text || '' } : null, focusEnded: d.focusEnded && now - d.focusEnded.at < 8000 ? d.focusEnded.kind : '',
        festival: d.me.birthday === md ? 'birthday' : DIWALI.includes(`${t.getFullYear()}-${md}`) ? 'diwali' : FESTIVALS[md] || '' };
    },
  };
};
