// Decides what the robot feels, and why. Nothing here is random: every mood comes from something that happened.
// Short events (an error, a finish, a hello) play once and end. If several things are true, the first rule below wins.
// design/CASES.md lists every case and the order.
(function (root) {
  const { LOCALE, degrees } = typeof window === 'undefined' ? require('./options.js') : root;
  const MIN = 60e3, HOUR = 60 * MIN, LONG_TASK = 300, AWAY = 300, HOLD_THINK = 4000, HOLD_KIND = 5000, SOON = 3 * HOUR, POPUP_WAIT = 10 * MIN, ASLEEP = 1800;
  const mins = s => !(s >= 90) ? 'a minute' : `${Math.round(s / 60)} minutes`;
  const some = (n, w) => `${n} ${w}${n === 1 ? '' : w === 'glass' ? 'es' : 's'}`;
  // Text from outside: never shows "undefined", and never cuts an emoji in half.
  const txt = (v, other, n = 40) => { const a = [...String(v ?? '').trim()]; return !a.length ? other : a.length > n ? a.slice(0, n - 1).join('').trim() + '…' : a.join(''); };
  // The same look as every time on the page: 7:00 PM, or 19:00 with the 24-hour clock.
  let h24 = false;
  const clock = ms => { const d = new Date(ms), h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0'); return h24 ? `${String(h).padStart(2, '0')}:${m}` : `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`; };
  const hhmm = s => { const [h, m] = String(s || '23:30').split(':').map(Number); return new Date(2000, 0, 1, h, m); };
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  const when = (ms, now) => (sameDay(ms, now) ? '' : new Date(ms).toLocaleDateString(LOCALE, { weekday: 'short' }) + ', ') + clock(ms);
  const around = ms => clock(Math.round(ms / HOUR * 2) / 2 * HOUR);
  const timed = st => (st.events?.items || []).filter(e => !e.allDay);
  // Sport in the calendar is not a call: it gets a card with the time to leave, and a question afterwards.
  const isGym = e => /\b(gym|work ?out|yoga|pilates|running|swim(ming)?|football|badminton|fitness|crossfit|zumba|cycling)\b/i.test(e.title || '');
  // An exam or an interview needs papers, a way there and a good night before. It may be in the calendar or on your list.
  const byDay = typeof window === 'undefined' ? require('./when.js').byDay : root.byDay, INTERVIEW = /\binterviews?\b/i, EXAM = /\b(exams?|test|quiz|viva|mid-?sem|end-?sem|mid-?terms?|finals)\b/i;
  const bigDays = (st, now) => [...timed(st).filter(e => e.end > now).map(e => ({ id: e.id + e.start, title: e.title, start: e.start, place: e.place || '' })), ...(st.life?.todos || []).filter(t => !t.done && t.at > now && !t.allDay && t.at - now < 36 * HOUR).map(t => ({ id: t.id + t.at, title: t.text, start: t.at, place: '' }))]
    .map(e => ({ ...e, kind: INTERVIEW.test(e.title) ? 'interview' : EXAM.test(e.title) ? 'exam' : '' })).filter(e => e.kind).sort((a, b) => a.start - b.start);
  const two = list => list.length > 2 ? `${list[0]} and ${list.length - 1} more` : list.join(' and ');
  // Longer blocks are usually "Work" or "Holiday", not a call.
  const inMeeting = (st, now) => timed(st).find(e => e.start <= now && now < e.end && e.end - e.start <= 2 * HOUR && !isGym(e));
  const asleep = (st, now) => new Date(now).getHours() < 6 && st.idle >= ASLEEP;
  const hushed = (st, now) => st.life?.focus?.kind === 'work' || !!inMeeting(st, now) || asleep(st, now);
  const LIMITS = { session: '5-hour', week: 'Weekly' }, SKY = { clear: 'clear', clouds: 'cloudy', rain: 'raining', storm: 'stormy', snow: 'snowing', fog: 'foggy' };

  // `store` (localStorage) remembers what was already said, so a page refresh does not say it again.
  Object.assign(root, { bigDays });
  root.createMind = function (store) {
    const seen = new Map(), knownMail = new Set(), knownChats = new Set(), gotIt = new Set(), pct = {};
    let events = [], mailReady = false, chatReady = false, newChat = null, wasIdle = 0, hotSince = 0, newMail = null, kind = 'think', thinkSince = 0, kindSince = 0, taps = [];
    let turn = 0, lowAt = 0, lowStep = 0, askedAt = 0, lostAt = 0, tune = null, meeting = null, owed = null, plugged = null, chargedAt = 0, gotFile = 0, fileReady = false, gotCode = 0, codeReady = false, gotNote = 0, noteReady = false, notes = null;
    let told = {}; try { told = JSON.parse(store?.told || '{}') || {}; } catch {}
    const happen = (name, now, ms, say, extra) => { events = events.filter(e => e.name !== name); events.push({ name, at: now, until: now + ms, say, ...extra }); };
    const end = (...names) => { events = events.filter(e => !names.includes(e.name)); };

    const save = () => { try { if (store) store.told = JSON.stringify(told, (k, v) => k === 'turn' || k === 'seen' ? undefined : v); } catch {} };

    // True for `ms`, then not again until `again` has passed. If something more important cut it short, it gets another go.
    function tell(key, now, ms, again = Infinity) {
      let t = told[key];
      if (!t || now - t.at >= again || now < t.at || (t.turn && turn - t.turn > 1 && t.seen - t.at < ms / 2)) {
        t = told[key] = { at: now };
        for (const k in told) if (now - told[k].at > 14 * 24 * HOUR) delete told[k];
        save();
      }
      if (now - t.at >= ms) return false;
      t.seen = now; t.turn = turn; return true;
    }
    // A message keeps its place for 10 minutes while something more important is on screen. Once its time is up it never returns.
    function popup(p, now, ms) {
      if (!p || p.over) return false;
      if (!p.shown) { if (now - p.at > POPUP_WAIT) { p.over = true; return false; } p.shown = now; }
      return now - p.shown < ms || !(p.over = true);
    }

    // Called once for every new report from the laptop. Returns 'mail' or 'chat' when there is a new one, for the chime.
    // onTime: mail pops up as it comes. Otherwise only from people who matter; the rest waits for 11 AM and 5 PM.
    function notice(st, now, showMail = true, showChat = true, onTime = true) {
      let heard = '';
      for (const s of st.claude || []) {
        const was = seen.get(s.id); seen.set(s.id, s); if (!was) continue;
        if (s.state === 'done' && ['working', 'quiet'].includes(was.state)) {
          end('worried', 'dizzy', 'relieved');
          if (s.took >= LONG_TASK) happen('proud', now, 14000, `Big job done! That took ${mins(s.took)}`, { finish: true });
          else happen('excited', now, 10000, 'Claude just finished!', { finish: true });
        }
        if (s.state === 'working' && was.state !== 'working') end('proud', 'excited');
        if (s.errs > was.errs) s.errs >= 3 ? (end('worried'), happen('dizzy', now, 7000, '', { face: true })) : happen('worried', now, 5000, '', { face: true });
        if (was.errs >= 2 && s.errs === 0 && s.state === 'working' && s.fixedAgo != null && s.fixedAgo < 15) { end('worried', 'dizzy'); happen('relieved', now, 4500, '', { face: true }); }
      }
      const m = st.mail;
      if (m && m.state === 'on') {
        const items = m.items || [], fresh = items.filter(i => i.unread && !knownMail.has(i.id));
        const h = new Date(now).getHours(), late = h >= 23 || h < 7, now5 = fresh.filter(i => onTime || i.vip); // At night it waits for the morning.
        if (mailReady && showMail && !late && now5.length) { newMail = { ...now5[0], more: now5.length - 1, at: now }; heard = 'mail'; }
        items.forEach(i => knownMail.add(i.id)); mailReady = true;
      }
      // Without the PIN the list is always empty, so it must not count as "nothing new yet".
      if (st.chats && st.paired !== false) {
        const fresh = st.chats.filter(c => !knownChats.has(c.id));
        if (chatReady && showChat && fresh.length) {
          const old = newChat && now - newChat.at <= 60000 ? newChat : null, waiting = newChat && !newChat.shown && !newChat.over ? [...newChat.others, newChat.from] : [];
          // One chime for a burst of messages from the same person.
          if (!old || old.from !== fresh[0].from) heard = 'chat';
          newChat = { ...fresh[0], at: now, others: new Set([...waiting, ...fresh.map(c => c.from)].filter(f => f !== fresh[0].from)) };
        }
        st.chats.forEach(c => knownChats.add(c.id)); chatReady = true;
      }
      for (const k in LIMITS) {
        const u = st.usage?.[k]; if (!u) continue;
        if (pct[k] >= 90 && u.pct < 50) happen('welcome', now, 8000, `Your ${LIMITS[k].toLowerCase()} Claude limit is fresh again`);
        pct[k] = u.pct;
      }
      if (st.idle != null) { if (wasIdle >= AWAY && st.idle < 30) happen('welcome', now, 6000, 'Welcome back!'); wasIdle = st.idle; }
      // The charger going in, and a finished download. The first report only says how things already are.
      if (st.plugged != null) { if (plugged === false && st.plugged && !(now - chargedAt < 10 * MIN)) { chargedAt = now; happen('charge', now, 5500, `Power's on!${st.battery > 0 && st.battery < 100 ? ` Charging from ${st.battery}%` : ''}`); } plugged = st.plugged; }
      if (st.paired) { const d = st.download; if (d && d.id !== gotFile && fileReady) happen('parcel', now, 8000, `Download finished: ${txt(d.name, 'your file', 40)}`); if (d) gotFile = d.id; fileReady = true; }
      if (st.paired) {
        const g = st.github, of = g && (g.title ? `${txt(g.title, '', 45)} (${txt(g.repo, 'GitHub', 25)})` : txt(g.repo, 'your code', 30));
        if (g && g.id !== gotCode && codeReady) g.kind === 'merged' ? happen('trophy', now, 10000, `Merged! ${of}`) : g.kind === 'failed' ? happen('helmet', now, 10000, `Checks failed: ${of}`) : (end('helmet'), happen('relieved', now, 6000, `Checks pass again: ${of}`));
        if (g) gotCode = g.id; codeReady = true;
        // An AI app has something to say. It keeps its place for a minute while something more important is on screen.
        const a = st.note; if (a && a.id !== gotNote && noteReady) notes = { ...a, till: now + 60000 }; if (a) gotNote = a.id; noteReady = true;
      }
      hotSince = st.cpu >= 85 ? hotSince || now : 0;
      return hushed(st, now) ? '' : heard;
    }

    // Petting the head, tickling the body, too much poking, or a small trick ("fun"). Returns the mood, or '' while it sulks.
    function touch(where, now, say) {
      if (events.some(e => e.name === 'annoyed' && now < e.until)) return '';
      const feel = (name, ms, words) => { end('shy', 'laugh', 'idle'); happen(name, now, ms, words, { touch: true }); return name; };
      if (where === 'fun') return feel('idle', 2500, say);
      if (where === 'head') return feel('shy', 3500, 'Aww, thank you');
      taps = taps.filter(t => now - t < 2000); taps.push(now); if (taps.length < 3) return feel('laugh', 3000, 'Haha, that tickles!');
      taps = []; return feel('annoyed', 5000, 'Okay, okay! Enough poking!');
    }

    // What Claude is doing. An action stays for at least 5 seconds, so the robot isn't jumping between props.
    function activity(list, now) {
      const s = list.find(x => x.state === 'working'); if (!s) return null;
      thinkSince = s.kind === 'think' ? thinkSince || now : 0;
      const want = s.kind === 'think' && now - thinkSince <= HOLD_THINK ? kind : s.kind;
      if (want !== kind && now - kindSince >= HOLD_KIND) { kind = want; kindSince = now; }
      return { read: ['read', 'Claude is reading files'], search: ['search', 'Claude is looking things up'], think: ['think', 'Claude is thinking'], work: ['work', 'Claude is working'] }[kind] || ['work', 'Claude is working'];
    }

    // Weather worth a word. Each is said once, for 20 seconds, and only to someone at the laptop.
    function sky(w, now, hour, brief, stuck) {
      if (!w || (w.at && now - w.at > SOON)) return null;
      const storm = w.code === 'storm' ? now : (w.hours || []).find(h => h.code === 'storm' && h.t > now - HOUR && h.t - now <= SOON)?.t;
      if (storm) return tell('storm', now, 20000, 6 * HOUR) ? ['worried', storm <= now ? 'Storm outside. Stay safe' : `Storm around ${around(storm)}. Stay in if you can`, 'storm'] : null;
      if (brief || hour < 6 || hour >= 22) return null;
      const left = w.rainAt - now, dry = !['rain', 'storm', 'snow'].includes(w.code);
      if (w.rainAt && dry && left > 0 && left <= SOON && tell('rain', now, 20000, 6 * HOUR)) return ['brief', left < 20 * MIN ? 'Rain any minute now. Take an umbrella' : `Rain around ${around(w.rainAt)}. Take an umbrella`, 'rain'];
      if (w.feels >= 40 && hour >= 9 && hour < 18 && tell('hot', now, 20000, 20 * HOUR)) return ['sweat', `Feels like ${degrees(w.feels, w)} outside. Stay cool and drink water`, 'hot'];
      // Nice outside and sitting for a while: once a day.
      if (stuck && ['clear', 'clouds'].includes(w.code) && w.feels >= 14 && w.feels <= 33 && hour >= 8 && hour < 17 && !(left > 0 && left <= SOON) && tell('air', now, 20000, 20 * HOUR)) return ['relieved', `${degrees(w.temp ?? w.feels, w)} and ${SKY[w.code]}. Time for fresh air?`];
      return null;
    }

    // Sport from the calendar: when to leave, from 15 minutes before that until you answer, and how it was, up to 3 hours after.
    function gymCard(st, now, here) {
      const B = st.body; if (!B) return null; const all = timed(st).filter(isGym), answer = k => B.events?.['#' + k];
      for (const k in told) if (k.startsWith('gym ') && told[k].start > now && st.events?.state === 'on' && !all.some(e => 'gym ' + e.id + e.start === k)) delete told[k]; // It was moved or cancelled.
      for (const e of all) {
        const k = e.id + e.start, leave = e.start - (B.travel ?? 15) * MIN, t = txt(e.title, 'The gym'); if (B.sick || now < leave - 15 * MIN || now >= e.end) continue;
        if (!told['gym ' + k]) { told['gym ' + k] = { at: now, start: e.start, end: e.end, title: t }; save(); }
        if (!answer(k) && now < e.start + 10 * MIN) return { mood: 'meeting', say: now < leave ? `${t} at ${clock(e.start)}. Leave by ${clock(leave)}` : `Time to leave for ${t}. It starts at ${clock(e.start)}`, card: 'gym', key: k, link: 'today' };
      }
      const past = here && Object.keys(told).find(k => k.startsWith('gym ') && now >= told[k].end && now - told[k].end < 3 * HOUR && [undefined, 'going'].includes(answer(k.slice(4))));
      return past ? { mood: 'welcome', say: `How was ${told[past].title}?`, card: 'gymdone', key: past.slice(4) } : null;
    }

    // The evening before: papers and the way there. On the day: when to leave.
    function prepCard(st, now, here) {
      const L = st.life; if (!L || !here) return null;
      for (const e of bigDays(st, now)) {
        const p = L.prep?.['#' + e.id] || {}, t = txt(e.title, 'Your exam', 44), leave = e.start - (p.way || 0) * MIN, h = new Date(now).getHours(), key = 'prep ' + e.id;
        if (sameDay(e.start, now)) { if (p.way && now >= leave - 20 * MIN && now < Math.min(leave + 5 * MIN, e.start) && tell(key + ' go', now, 10 * MIN)) return { mood: 'meeting', say: `${t} at ${clock(e.start)}. Leave by ${clock(leave)}`, card: 'prepgo', key: e.id }; if (!p.ready && e.start - now < 4 * HOUR && leave - now > 25 * MIN && tell(key + ' day', now, 10 * MIN)) return { mood: 'meeting', say: `${t} at ${clock(e.start)}. Do you have everything?`, card: 'prep', key: e.id }; }
        else if (!p.ready && h >= 17 && e.start - now < 20 * HOUR && tell(key, now, 10 * MIN, 90 * MIN)) return { mood: 'keep', say: `${t} is tomorrow at ${clock(e.start)}. Shall we get everything ready?`, card: 'prep', key: e.id };
      }
      return null;
    }

    function choose({ st, online, list = [], now, hour, mail = 'name', chat = 'name', app = 'on', water = 'on', rest = 'on', daily = 'on', meal = null, med = null, clock24 = false }) {
      h24 = clock24;
      events = events.filter(e => now < e.until);
      const on = n => events.find(e => e.name === n), M = (mood, say, o) => ({ mood, say, ...o });
      const name = st?.life?.me?.name, eat = () => meal.stage === 'going' ? M('eat', `Enjoy your ${meal.name === 'Snacks' ? 'snack' : meal.name.toLowerCase()}. Tap when back`, { card: 'meal' }) : meal.stage === 'soon' ? M('hurry', `${meal.name} ${meal.name === 'Snacks' ? 'end' : 'ends'} in ${meal.left} min${meal.left === 1 ? '' : 's'} — hurry up!`, { card: 'meal', loud: true })
        : M('hungry', `${meal.name === 'Snacks' ? 'Snack' : meal.name} time${name ? ', ' + txt(name, '', 20) : ''}! Go eat`, { card: 'meal' });
      const pill = () => M('med', `Time for ${txt(med.text, 'your medicine')}`, { card: 'med', why: `You asked me to remind you at ${clock(hhmm(med.time))}` });
      if (med && !online && st) { lostAt ||= now; return pill(); }
      if (meal && (!online || !st)) { if (st) lostAt ||= now; return eat(); } // Meals don't need the laptop.
      if (!online) { if (st) lostAt ||= now; return M('offline', "I can't reach your laptop. Is it awake, and on the same network as me?"); }
      if (!st) return M('idle', 'Looking for your laptop…');
      if (lostAt) { if (now - lostAt > 10000) happen('welcome', now, 4000, 'There you are! We are connected again'); lostAt = 0; }
      const busy = activity(list, now), every = (sec, len) => now / 1000 % sec < len, here = st.idle != null && st.idle < AWAY;

      // 1. Claude needs you
      const ask = (st.asks || [])[0];
      if (ask && ask.waited >= 60) return M('impatient', `Claude has been waiting ${mins(ask.waited)} for your OK`, { urgent: true });
      if (ask) return M('ask', 'Hey! Claude needs your OK', { urgent: true });
      if (st.waiting && !st.paired) return M('ask', st.pin ? 'Claude needs your OK. Tap me for the PIN' : 'Claude needs your OK. Tap me to set a PIN', { urgent: true });
      // Looks at every session: the list on screen may be hidden or cut short.
      askedAt = (st.claude || list).some(s => s.state === 'asking') ? askedAt || now : 0;
      const question = askedAt && M('question', 'Claude asked you something. Answer on the laptop', { link: 'claude', open: 'question' });
      if (question && now - askedAt < 60000) return question;

      // 2. Things with a time
      const c = st.care || {}, L = st.life, me = L?.me?.name ? ', ' + txt(L.me.name, '', 20) : '';
      if (st.talk?.state === 'confirm') return M('question', 'Is that OK? Tap Yes or No');
      if (st.talk?.state === 'thinking') return M('think', 'Let me think…');
      if (L?.focusEnded) return M(L.focusEnded === 'work' ? 'proud' : 'welcome', L.focusEnded === 'work' ? 'Focus done! Plus 5 coins. Rest 5 minutes' : 'Break over. Ready when you are');
      if (L?.ask) return M('question', `Is “${txt(L.ask.text, 'it', 50)}” finished?`, { card: 'focusdone', key: L.ask.id });
      // A meeting warns from 10 minutes before until 2 minutes after it starts, unless you said "Got it".
      meeting = timed(st).find(e => e.start - now <= 10 * MIN && now - e.start < 2 * MIN && !(st.body && isGym(e)) && !gotIt.has(e.id + e.start)) || null;
      if (meeting) { const m = Math.ceil((meeting.start - now) / MIN), t = txt(meeting.title, 'Your meeting'); return M('meeting', m > 0 ? `${t} in ${m} minute${m === 1 ? '' : 's'}` : `${t} is starting now`, { card: 'meeting', link: 'today', urgent: m <= 2 }); }
      const B = st.body, sport = gymCard(st, now, here); if (sport?.card === 'gym') return sport;
      if (question) return question;
      // Battery: loud when it gets low, then a reminder now and then, so it never blocks everything else.
      const b = st.battery, step = b == null || b > 20 || st.plugged ? 0 : b <= 5 ? 3 : b <= 10 ? 2 : 1;
      if (step > lowStep) lowAt = now; lowStep = step;
      if (step) { const first = step === 3 || now - lowAt < 30000; if (first || every(step === 2 ? 120 : 300, 15)) return M('lowbatt', `Laptop battery is at ${b}%. Plug it in!`, { urgent: step === 3, quiet: !first }); }

      // Focus time and meetings: everything below waits, except a meal that is about to close. Mail and chats stay counted on their pages.
      const call = inMeeting(st, now), focus = L?.focus?.kind === 'work', food = meal && (meal.stage !== 'start' || !call && !focus);
      if (focus) return food ? eat() : M('focus', L.focus.on ? `${txt(L.focus.on, 'Focus', 50)}. ${Math.ceil((L.focus.left || 0) / 60)} min left` : `Focus time: ${Math.ceil((L.focus.left || 0) / 60)} min left`);
      // A glass asked for while the meal card was up comes right after it.
      if (food && c.thirsty) owed = { drinks: c.drinks }; if (food && owed) owed.until = now + 10 * MIN;
      const thirsty = (c.thirsty || owed && owed.drinks === c.drinks && now < owed.until) && water === 'on' && !call, tired = c.rest && rest === 'on' && !call, nudge = daily === 'on' && !call && L?.nudge;

      // A to-do with a time, from ten minutes before it.
      const task = !call && here && (L?.todos || []).find(t => !t.done && t.at && !t.allDay && now >= t.at - 10 * MIN && now < t.at + 30 * MIN && tell(`due ${t.id}${t.at}`, now, 10 * MIN));
      if (task) return M('meeting', now < task.at ? `${txt(task.text, 'Your to-do', 60)} at ${clock(task.at)}` : `It's time: ${txt(task.text, 'your to-do', 60)}`, { card: 'due', key: task.id });
      const ready = !call && prepCard(st, now, here); if (ready) return ready;

      // 3. Messages, then looking after you
      const short = busy || food || thirsty || tired || nudge;
      if (chat !== 'off' && popup(newChat, now, short ? 10000 : 40000)) {
        const n = newChat.others.size;
        return M('chat', `WhatsApp from ${txt(newChat.from, 'someone', 30)}${n ? ` and ${n} more` : chat === 'full' && newChat.text ? ': ' + txt(newChat.text, '', 70) : ''}`);
      }
      if (mail !== 'off' && popup(newMail, now, short ? 8000 : 45000)) {
        // What it says, or the subject, only for people who matter, unless you always want it.
        const m = (st.mail?.items || []).find(i => i.id === newMail.id); if (!m && st.mail?.state === 'on') newMail.over = true;
        else { const i = m || newMail, words = (mail === 'full' || i.vip) && (i.line || i.subject), who = txt(i.from, 'someone', 30), text = words ? `${who.replace(/^s(?=omeone$)/, 'S')}: ${txt(words, '', 80)}` : `New mail from ${who}${newMail.more ? ` and ${newMail.more} more` : ''}`;
          return M(now - newMail.shown < 2500 ? 'surprised' : 'mail', text, { link: 'mail', about: i.id, from: who, card: 'mail', key: i.id }); }
      }
      if (med && !call) return pill();
      if (food) return eat();
      const late = B?.coffee && hour >= 5 ? hour * 60 + new Date(now).getMinutes() - hhmm(B.coffee).getHours() * 60 - hhmm(B.coffee).getMinutes() : -1; // minutes since "no more coffee"
      if (thirsty) return M('thirsty', c.drinks ? `${late >= 0 ? 'Water, not coffee!' : 'Water time!'} Glass ${c.drinks + 1} of ${c.goal || 6}` : 'Water time! First small glass of the day', { card: 'water', why: B?.sick ? 'You are unwell today, so I ask every hour' : 'Your last glass was over 90 minutes ago. I ask between 10 AM and 9 PM' });

      // Two mail moments a day, only when somebody waits for an answer.
      const answer = (st.mail?.items || []).filter(i => i.reply), at = hour === 11 ? 'mail11 ' : hour === 17 ? 'mail17 ' : '';
      if (at && mail !== 'off' && here && !call && answer.length && tell(at + new Date(now).toDateString(), now, 10 * MIN)) return M('mail', `Mail time. ${two([...new Set(answer.map(i => txt(i.from, 'Someone', 24)))])} ${new Set(answer.map(i => i.from)).size > 1 ? 'wait' : 'waits'} for your answer`, { card: 'mailtime', key: at + new Date(now).toDateString() });

      // 4. Things that just happened
      if (notes && now > (notes.shown ? notes.shown + 12000 : notes.till)) notes = null;
      if (notes) { notes.shown ||= now; return M(notes.mood, `${txt(notes.from, 'An AI', 24)}: ${txt(notes.text, 'Hello', 120)}`); }
      for (const n of ['relieved', 'dizzy', 'worried', 'trophy', 'helmet', 'welcome', 'charge', 'parcel']) { const e = on(n); if (e && !e.face) return M(n, e.say); }
      const fin = events.find(e => e.finish); if (fin) { if (!busy || now - fin.at < 4000) return M(fin.name, fin.say, { link: 'claude' }); end(fin.name); }
      const w = here && !call && sky(st.weather, now, hour, nudge === 'brief', rest === 'on' && !c.rest && c.worked >= 30 && !B?.sick); if (w) return M(w[0], w[1]);
      if (here && !call && late >= 0 && late < 30 && tell('coffee', now, 20000, 20 * HOUR)) return M('thirsty', `It's ${clock(now)}. From now on, water instead of coffee`);
      if (sport && !call && tell('ask ' + sport.key, now, 15 * MIN, HOUR)) return sport;
      if (tired) return M('sit', { long: `You've worked ${c.worked || 90} minutes. Take a little rest`, late: "It's really late. Tiny break, then sleep?", rough: 'Rough patch, huh? Tiny break?' }[c.rest] || 'Tiny break?', { card: 'rest', why: 'You have been at the laptop for a while. Being away for 5 minutes counts as a break' });
      if (nudge) {
        const N = { brief: () => ['brief', brief(st, now, hour, me)],
          eyes: () => ['eyes', 'Close your eyes for 20 seconds'], stretch: () => ['stretch', 'Time to move! Two minutes with me?'], wrap: () => ['diary', `Today: ${some(L.done || 0, 'to-do')} and ${some(L.jobs || 0, 'Claude job')} done, ${some(c.drinks || 0, 'glass')} of water`], bed: () => ['bedtime', night(st, now, me)], review: () => ['diary', `Sunday${me}. Shall we look at your week?`] };
        if (Object.hasOwn(N, nudge)) return M(...N[nudge](), { card: nudge === 'eyes' ? undefined : 'nudge', why: { eyes: 'Your eyes need a rest after every 20 minutes at a screen', stretch: 'You have been at the laptop for 50 minutes without a break', wrap: 'Your bedtime is close, so here is your day', bed: wakeAt(st, now)?.why || `You told me your bedtime is ${clock(hhmm(L.me?.bed))}` }[nudge], ...(nudge === 'brief' && { link: 'today', open: 'brief' }) });
      }
      // How was today: from two hours before bedtime, once, and it steps aside. A worry comes back the next day, without its words.
      const F = st.feel, before = L?.me?.bed ? (hhmm(L.me.bed) - hhmm(`${hour}:${new Date(now).getMinutes()}`)) / MIN : 0, evening = (before + 1440) % 1440 <= 120 || (hour >= 20 || hour < 5) && (1440 - before) % 1440 <= 240;
      if (F && here && !call && daily === 'on' && evening && !F.asked && tell('mood ' + F.today, now, 15 * MIN, HOUR)) return M('listen', `How was today${me}?`, { card: 'mood', why: 'One tap, or skip it. It stays on your laptop, and no AI sees it' });
      if (F?.due && here && !call && hour >= 9 && hour < 20 && tell('worry ' + F.today, now, 10 * MIN, 4 * HOUR)) return M('keep', `You left ${F.due === 1 ? 'something' : F.due + ' things'} with me. Look at ${F.due === 1 ? 'it' : 'them'} now?`, { card: 'worry', why: 'You put it down on another day, so I kept it until today' });
      // The first meeting: name, bedtime and what to help with. It steps aside after 10 minutes and asks again the next day.
      if (here && !call && L?.me?.bed && !L.me.met && tell('meet', now, 10 * MIN, 24 * HOUR)) return M('welcome', L.me.name ? `Hi${me}! What should I help you with?` : "Hi! We have not met properly. What's your name?", { card: 'meet' });
      if (L?.focus) return M('stretch', `Rest time: ${Math.ceil((L.focus.left || 0) / 60)} min left`);

      // 5. What is going on, with a short aside now and then when it is really true
      if (here && hour < 5 && every(240, 6)) return M('yawn', "It's past midnight. Sleep soon?", { quiet: true });
      if (hotSince && now - hotSince > 10000 && (!busy || every(90, 8))) return M('sweat', 'Phew, your laptop is working really hard', { quiet: !!busy });
      const full = Object.keys(LIMITS).map(k => ({ ...st.usage?.[k], name: LIMITS[k] })).filter(u => u.pct >= 90 && (!u.resets || u.resets > now)).sort((x, y) => y.pct - x.pct || (y.resets || 0) - (x.resets || 0));
      for (const u of full) {
        const out = u.pct >= 100, key = `limit ${u.name} ${out ? 'out' : 'near'}`;
        // Said once per window. The gauge, and the words when nothing else is going on, keep showing it.
        if (tell(key, now, out ? 30000 : 15000, u.resets ? Math.max(HOUR, u.resets - (told[key]?.at || now)) : 5 * HOUR)) return M('lowbatt', `${u.name} Claude limit ${out ? 'is used up' : `is at ${u.pct}%`}${u.resets ? `. ${out ? 'Back' : 'Resets'} ${when(u.resets, now)}` : ''}`, { link: 'claude', open: key });
      }
      // From here on the words are about you. Claude working or music playing only changes how the robot looks.
      const next = st.paired !== false && here && !call ? bestStep(st, now, hour, { mail, water, rest }) : null;
      // Claude's mistakes and repairs are only a face. Its own page has the details.
      if (busy) return M(events.find(e => e.face)?.name || busy[0], next?.say || (st.paired === false ? busy[1] : resting(st, app)), next || { link: 'claude' });
      if (list.some(s => s.state === 'quiet')) return M('quiet', 'Claude went quiet. It may need your OK', { link: 'claude' });
      if (call) return M('idle', `In ${txt(call.title, 'a meeting')} until ${clock(call.end)}`, { link: 'today' });
      if (st.paired === false) return M('idle', st.pin ? 'Tap me and enter your PIN to see everything' : 'Hi! Tap me to set a PIN');
      // A short gap between two songs is not the end of the music.
      if (st.music?.playing) tune = { ...st.music, at: now }; else if (tune && now - tune.at > 5000) tune = null;
      if (tune) return next ? M('sing', next.say, next) : M('sing', `Playing ${txt(tune.title, 'music')}${tune.artist ? ' by ' + txt(tune.artist, '', 30) : ''}`, { link: 'music' });
      if (!here && st.idle != null) return M('sleep', "You're away, so I'm napping");
      if (next) return M('idle', next.say, next);
      if (full[0]?.pct >= 100) return M('idle', `Claude limit is used up${full[0].resets ? `. Back ${when(full[0].resets, now)}` : ''}`, { link: 'claude' });
      return M('idle', recall(st, now) || resting(st, app));
    }
    // Now and then something true that it remembers, when nothing else is going on.
    const recall = (st, now) => { const f = st.life?.facts || [], y = st.life?.past?.at(-1), all = [...f.map(x => `You told me: ${txt(x.text, '', 90)}`), ...(y?.done ? [`Yesterday you finished ${some(y.done, 'to-do')}`] : [])]; return all.length && now % (5 * MIN) < 15000 ? all[Math.floor(now / (5 * MIN)) % all.length] : ''; };
    const resting = (st, app) => app === 'on' && st.app ? `You're in ${txt(st.app, 'an app')}` : 'All good';

    // The one thing that helps most right now, in a sentence. Something with a time comes first, then what you asked help with, then the rest in this order.
    function bestStep(st, now, hour, { mail, water, rest }) {
      const L = st.life || {}, c = st.care || {}, me = L.me || {}, bed = hhmm(me.bed), why = `You told me your bedtime is ${clock(bed)}`;
      // Minutes until bedtime, around the clock: 11:50 PM and 1:20 AM both come after a bedtime of 11:30 PM.
      const till = me.bed ? (bed.getHours() * 60 + bed.getMinutes() - hour * 60 - new Date(now).getMinutes() + 1440) % 1440 : 720, night = hour < 5 || hour >= 20;
      if (night && (till > 1080 || !till)) return { say: `It's ${clock(now)}. Sleep is the best next step`, why };
      const coming = timed(st).filter(e => e.start > now && sameDay(e.start, now)).sort((a, b) => a.start - b.start)[0], at = coming && `${txt(coming.title, 'Your event', 60)} at ${clock(coming.start)}`, soon = coming && Math.ceil((coming.start - now) / MIN);
      if (soon <= 60) return { say: `${at}, in ${some(soon, 'minute')}`, link: 'today', about: coming.id };
      if (night && till <= 45) return { say: `Bedtime is at ${clock(bed)}. Start to slow down`, why };
      const waits = mail !== 'off' && st.mail?.state === 'on' ? (st.mail.items || []).filter(i => i.reply).sort((a, b) => a.at - b.at) : [], old = waits.find(i => now - i.at > 24 * HOUR), from = i => txt(i.from, 'someone', 30);
      const B = st.body; if (B?.sick) return { say: 'Rest today. Water, food and sleep come first', why: 'You told me you are unwell. Menu, Body, Unwell today turns it off', link: 'body' };
      const good = (B?.done || 0) + (B?.rests || 0), todo = byDay(L.todos, now).find(t => !t.done), owed = todo?.at && todo.at - now < 24 * HOUR, glasses = c.drinks || 0, goal = c.goal || 6, due = Math.min(1, (hour + new Date(now).getMinutes() / 60 - 10) / 11) * goal;
      const steps = [
        ['focus', owed && todo.at < now + 3 * HOUR, () => ({ say: `${txt(todo.text, 'Your to-do', 60)}${todo.at < now ? ' is late. Do it now, or give it a new day' : todo.allDay ? ' is due today' : ` is due at ${clock(todo.at)}`}`, link: 'todos', about: todo.id })],
        ['move', rest === 'on' && c.worked >= 50 && c.worked < 65, () => ({ say: `You've been sitting for ${c.worked} minutes. Stand up for two`, why: 'Being away from the laptop for 5 minutes fills the Move ring' })],
        ['move', B?.goal > good && B.goal - good >= B.left && !B.worked && !B.rested && hour >= 17 && hour < 22, () => ({ say: `${good} of ${B.goal} this week. A 7-minute workout fits in today`, link: 'body' })],
        ['mind', me.wants?.includes('mind') && !st.feel?.calm && hour >= 13 && hour < 19, () => ({ say: 'One minute of slow breathing fits in here', link: 'mind' })],
        ['sleep', hour >= 20 && c.sleep?.min > 0 && c.sleep.min < 360, () => ({ say: `You slept about ${some(Math.round(c.sleep.min / 60), 'hour')}. Try for bed by ${clock(hhmm(me.bed))}`, why: 'Worked out from when you last used the laptop. Tap the Sleep ring to change it' })],
        ['mail', old, () => ({ say: `Reply to ${from(old)}. It has waited ${some(Math.floor((now - old.at) / (24 * HOUR)), 'day')}`, link: 'mail', about: old.id })],
        ['water', water === 'on' && c.goal && hour >= 10 && hour < 21 && glasses < goal && glasses < due - 1.5, () => ({ say: `Drink a glass of water. ${glasses} of ${goal} glasses so far`, why: 'Tap the Water ring when you have finished it' })],
        ['focus', todo, () => ({ say: `Next: ${txt(todo.text, 'your first to-do', 60)}${owed ? todo.at < now ? '. It is late' : sameDay(todo.at, now) ? todo.allDay ? '. Due today' : `, by ${clock(todo.at)}` : '. Due tomorrow' : ''}`, link: 'todos', about: todo.id })],
        ['mail', waits.length, () => ({ say: `${from(waits[0])} is waiting for your reply`, link: 'mail', about: waits[0].id })],
      ].filter(s => s[1]), want = Array.isArray(me.wants) ? steps.find(s => me.wants.includes(s[0])) : null;
      if (steps.length) return (want || steps[0])[2]();
      return coming ? { say: at, link: 'today', about: coming.id } : L.done > 0 && (L.todos || []).length && !st.music?.playing ? { say: 'Your list is done. Well done today' } : null;
    }

    // When the next day starts: an early event tomorrow, or when you usually open the laptop. Unknown until it has seen three mornings.
    function wakeAt(st, now) {
      const next = (h, m) => { const t = new Date(now); t.setHours(h, m, 0, 0); if (+t <= now) t.setDate(t.getDate() + 1); return +t; }, early = timed(st).find(e => e.start > now && e.start - now < 16 * HOUR && new Date(e.start).getHours() < 12 && new Date(e.start).getHours() >= 5);
      const ups = [...st.care?.past || [], st.care || {}].map(p => p.sleep?.to).filter(Boolean).map(t => new Date(t).getHours() * 60 + new Date(t).getMinutes()).sort((a, b) => a - b), mid = ups[ups.length >> 1], usual = ups.length >= 3 ? next(Math.floor(mid / 60), mid % 60) : Infinity, first = early ? early.start - HOUR : Infinity;
      return Math.min(usual, first) === Infinity ? null : first < usual ? { at: first, why: `${txt(early.title, 'Your first event', 40)} is at ${clock(early.start)}, and I left an hour to get ready` } : { at: usual, why: `You usually start around ${clock(Math.round(usual / 9e5) * 9e5)}` };
    }
    function night(st, now, me) {
      const by = Math.ceil((now + 10 * MIN) / 9e5) * 9e5, wake = wakeAt(st, now), half = wake ? Math.floor((wake.at - by) / HOUR * 2) / 2 : 0, whole = Math.floor(half);
      return half >= 3 && half <= 11 ? `Asleep by ${clock(by)}, you ${new Date(now).getHours() < 5 ? 'still ' : ''}get ${half % 1 ? whole + '½' : whole} hours` : `Bedtime${me}. Shall we slow down together?`;
    }
    function brief(st, now, hour, me) {
      // Names, not counts: the first event, the to-do that comes first, and who waits for an answer.
      const w = st.weather, parts = [], first = timed(st).filter(e => e.start > now && sameDay(e.start, now)).sort((a, b) => a.start - b.start)[0], todo = byDay(st.life.todos, now).find(t => !t.done), waits = st.mail?.state === 'on' ? [...new Set((st.mail.items || []).filter(i => i.reply).map(i => txt(i.from, 'someone', 20)))] : [];
      if (first) parts.push(`${txt(first.title, 'your event', 34)} at ${clock(first.start)}`); if (todo) parts.push(txt(todo.text, 'your to-do', 34)); if (waits.length) parts.push(`answer ${waits[0]}${waits.length > 1 ? ` and ${waits.length - 1} more` : ''}`);
      if (parts.length > 2 && parts.join().length > 62) parts.pop(); // Two lines are read, four are not. The mail comes at 11.
      const rain = w?.rainAt > now && sameDay(w.rainAt, now) && w.code !== 'rain' && w.code !== 'storm';
      if (rain && w.rainAt - now <= SOON) told.rain = { at: now - 20000 }; // The brief said it already.
      return `${hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Hello'}${me}! ${w && Number.isFinite(w.temp) ? `${degrees(w.temp, w)}${SKY[w.code] ? ' and ' + SKY[w.code] : ''}${rain ? `, rain around ${around(w.rainAt)}` : ''}. ` : ''}${parts.length ? 'Today: ' + parts.join(', ') : 'Nothing planned today'}`;
    }

    // Adds `page`: open this page now. Only for the first 20 seconds, and for one reason at most once an hour.
    function decide(input) {
      turn++; const { open, loud, ...d } = choose(input);
      // Being touched changes the face at once. Words and buttons that wait for an answer stay.
      const felt = input.st && input.online && !d.urgent && events.find(e => e.touch); if (felt) return { ...d, mood: felt.name, ...(!d.card && { say: felt.say, link: undefined, why: undefined, about: undefined }) };
      if (open && tell('page ' + open, input.now, 20000, HOUR)) d.page = d.link;
      if (input.st && input.online && (asleep(input.st, input.now) || (!d.urgent && !(loud && !inMeeting(input.st, input.now)) && hushed(input.st, input.now) && !['meeting', 'question', 'lowbatt'].includes(d.mood)))) d.quiet = true;
      return d;
    }
    // Without an argument it means the meeting on screen.
    // "Later" on the first meeting: not again until tomorrow.
    const later = (now, key = 'meet') => { for (const k of [key, ...Object.keys(told).filter(k => k.startsWith(key + ' '))]) told[k] = { at: now - 15 * MIN }; save(); };
    return { notice, touch, decide, later, popped: () => { if (newMail) newMail.over = true; }, watered: () => { owed = null; }, kind: () => kind, gotIt: (e = meeting) => { if (e) gotIt.add(e.id + e.start); } };
  };
})(typeof window === 'undefined' ? module.exports : window);
