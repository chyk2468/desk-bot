// Decides what the robot feels, and why. Nothing here is random: every mood comes from something that happened.
// Short events (an error, a finish, a hello) play once and end. If several things are true, the first rule below wins.
// design/CASES.md lists every case and the order.
(function (root) {
  const MIN = 60e3, HOUR = 60 * MIN, LONG_TASK = 300, AWAY = 300, HOLD_THINK = 4000, HOLD_KIND = 5000, SOON = 3 * HOUR, POPUP_WAIT = 10 * MIN, ASLEEP = 1800;
  const mins = s => !(s >= 90) ? 'a minute' : `${Math.round(s / 60)} minutes`;
  const some = (n, w) => `${n} ${w}${n === 1 ? '' : w === 'glass' ? 'es' : 's'}`;
  // Text from outside: never shows "undefined", and never cuts an emoji in half.
  const txt = (v, other, n = 40) => { const a = [...String(v ?? '').trim()]; return !a.length ? other : a.length > n ? a.slice(0, n - 1).join('').trim() + '…' : a.join(''); };
  const clock = ms => { const d = new Date(ms), h = d.getHours(), m = d.getMinutes(); return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  const when = (ms, now) => (sameDay(ms, now) ? '' : new Date(ms).toLocaleDateString('en-IN', { weekday: 'short' }) + ', ') + clock(ms);
  const around = ms => clock(Math.round(ms / HOUR * 2) / 2 * HOUR);
  const timed = st => (st.events?.items || []).filter(e => !e.allDay);
  // Longer blocks are usually "Work" or "Holiday", not a call.
  const inMeeting = (st, now) => timed(st).find(e => e.start <= now && now < e.end && e.end - e.start <= 2 * HOUR);
  const asleep = (st, now) => new Date(now).getHours() < 6 && st.idle >= ASLEEP;
  const hushed = (st, now) => st.life?.focus?.kind === 'work' || !!inMeeting(st, now) || asleep(st, now);
  const LIMITS = { session: '5-hour', week: 'Weekly' }, SKY = { clear: 'clear', clouds: 'cloudy', rain: 'raining', storm: 'stormy', snow: 'snowing', fog: 'foggy' };

  // `store` (localStorage) remembers what was already said, so a page refresh does not say it again.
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
    function notice(st, now, showMail = true, showChat = true) {
      let heard = '';
      for (const s of st.claude || []) {
        const was = seen.get(s.id); seen.set(s.id, s); if (!was) continue;
        if (s.state === 'done' && ['working', 'quiet'].includes(was.state)) {
          end('worried', 'dizzy', 'relieved');
          if (s.took >= LONG_TASK) happen('proud', now, 14000, `Big job done! That took ${mins(s.took)}`, { finish: true });
          else happen('excited', now, 10000, 'Claude just finished!', { finish: true });
        }
        if (s.state === 'working' && was.state !== 'working') end('proud', 'excited');
        if (s.errs > was.errs) s.errs >= 3 ? (end('worried'), happen('dizzy', now, 7000, `${s.errs} errors in a row. My head is spinning`)) : happen('worried', now, 5000, 'Uh oh, an error. Claude is on it');
        if (was.errs >= 2 && s.errs === 0 && s.state === 'working' && s.fixedAgo != null && s.fixedAgo < 15) { end('worried', 'dizzy'); happen('relieved', now, 4500, 'Phew! It works now'); }
      }
      const m = st.mail;
      if (m && m.state === 'on') {
        const items = m.items || [], fresh = items.filter(i => i.unread && !knownMail.has(i.id));
        if (mailReady && showMail && fresh.length) { newMail = { ...fresh[0], more: fresh.length - 1, at: now }; heard = 'mail'; }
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
    function sky(w, now, hour, brief) {
      if (!w || (w.at && now - w.at > SOON)) return null;
      const storm = w.code === 'storm' ? now : (w.hours || []).find(h => h.code === 'storm' && h.t > now - HOUR && h.t - now <= SOON)?.t;
      if (storm) return tell('storm', now, 20000, 6 * HOUR) ? ['worried', storm <= now ? 'Storm outside. Stay safe' : `Storm around ${around(storm)}. Stay in if you can`, 'storm'] : null;
      if (brief || hour < 6 || hour >= 22) return null;
      const left = w.rainAt - now, dry = !['rain', 'storm', 'snow'].includes(w.code);
      if (w.rainAt && dry && left > 0 && left <= SOON && tell('rain', now, 20000, 6 * HOUR)) return ['brief', left < 20 * MIN ? 'Rain any minute now. Take an umbrella' : `Rain around ${around(w.rainAt)}. Take an umbrella`, 'rain'];
      if (w.feels >= 40 && hour >= 9 && hour < 18 && tell('hot', now, 20000, 20 * HOUR)) return ['sweat', `Feels like ${Math.round(w.feels)}° outside. Stay cool and drink water`, 'hot'];
      return null;
    }

    function choose({ st, online, list = [], now, hour, mail = 'name', chat = 'name', app = 'on', water = 'on', rest = 'on', daily = 'on', meal = null }) {
      events = events.filter(e => now < e.until);
      const on = n => events.find(e => e.name === n), M = (mood, say, o) => ({ mood, say, ...o });
      const name = st?.life?.me?.name, eat = () => meal.stage === 'going' ? M('eat', `Enjoy your ${meal.name === 'Snacks' ? 'snack' : meal.name.toLowerCase()}. Tap when back`, { card: 'meal' }) : meal.stage === 'soon' ? M('hurry', `${meal.name} ${meal.name === 'Snacks' ? 'end' : 'ends'} in ${meal.left} min${meal.left === 1 ? '' : 's'} — hurry up!`, { card: 'meal', loud: true })
        : M('hungry', `${meal.name === 'Snacks' ? 'Snack' : meal.name} time${name ? ', ' + txt(name, '', 20) : ''}! Go eat`, { card: 'meal' });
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
      // A meeting warns from 10 minutes before until 2 minutes after it starts, unless you said "Got it".
      meeting = timed(st).find(e => e.start - now <= 10 * MIN && now - e.start < 2 * MIN && !gotIt.has(e.id + e.start)) || null;
      if (meeting) { const m = Math.ceil((meeting.start - now) / MIN), t = txt(meeting.title, 'Your meeting'); return M('meeting', m > 0 ? `${t} in ${m} minute${m === 1 ? '' : 's'}` : `${t} is starting now`, { card: 'meeting', link: 'today', urgent: m <= 2 }); }
      if (question) return question;
      // Battery: loud when it gets low, then a reminder now and then, so it never blocks everything else.
      const b = st.battery, step = b == null || b > 20 || st.plugged ? 0 : b <= 5 ? 3 : b <= 10 ? 2 : 1;
      if (step > lowStep) lowAt = now; lowStep = step;
      if (step) { const first = step === 3 || now - lowAt < 30000; if (first || every(step === 2 ? 120 : 300, 15)) return M('lowbatt', `Laptop battery is at ${b}%. Plug it in!`, { urgent: step === 3, quiet: !first }); }

      // Focus time and meetings: everything below waits, except a meal that is about to close. Mail and chats stay counted on their pages.
      const call = inMeeting(st, now), focus = L?.focus?.kind === 'work', food = meal && (meal.stage !== 'start' || !call && !focus);
      if (focus) return food ? eat() : M('focus', `Focus time: ${Math.ceil((L.focus.left || 0) / 60)} min left`);
      // A glass asked for while the meal card was up comes right after it.
      if (food && c.thirsty) owed = { drinks: c.drinks }; if (food && owed) owed.until = now + 10 * MIN;
      const thirsty = (c.thirsty || owed && owed.drinks === c.drinks && now < owed.until) && water === 'on' && !call, tired = c.rest && rest === 'on' && !call, nudge = daily === 'on' && !call && L?.nudge;

      // 3. Messages, then looking after you
      const short = busy || food || thirsty || tired || nudge;
      if (chat !== 'off' && popup(newChat, now, short ? 10000 : 40000)) {
        const n = newChat.others.size;
        return M('chat', `WhatsApp from ${txt(newChat.from, 'someone', 30)}${n ? ` and ${n} more` : chat === 'full' && newChat.text ? ': ' + txt(newChat.text, '', 70) : ''}`, { link: 'today' });
      }
      if (mail !== 'off' && popup(newMail, now, short ? 8000 : 45000)) {
        const text = `New mail from ${txt(newMail.from, 'someone', 30)}${mail === 'full' && newMail.subject ? ': ' + txt(newMail.subject, '', 60) : ''}${newMail.more ? ` and ${newMail.more} more` : ''}`;
        return M(now - newMail.shown < 2500 ? 'surprised' : 'mail', text, { link: 'mail', from: txt(newMail.from, '', 30) });
      }
      if (food) return eat();
      if (thirsty) return M('thirsty', c.drinks ? `Water time! Glass ${c.drinks + 1} of ${c.goal || 6}` : 'Water time! First small glass of the day', { card: 'water' });

      // 4. Things that just happened
      if (notes && now > (notes.shown ? notes.shown + 12000 : notes.till)) notes = null;
      if (notes) { notes.shown ||= now; return M(notes.mood, `${txt(notes.from, 'An AI', 24)}: ${txt(notes.text, 'Hello', 120)}`); }
      for (const n of ['relieved', 'dizzy', 'worried', 'trophy', 'helmet', 'welcome', 'charge', 'parcel']) { const e = on(n); if (e) return M(n, e.say); }
      const fin = events.find(e => e.finish); if (fin) { if (!busy || now - fin.at < 4000) return M(fin.name, fin.say, { link: 'claude' }); end(fin.name); }
      const w = here && !call && sky(st.weather, now, hour, nudge === 'brief'); if (w) return M(w[0], w[1], { link: 'today', open: w[2] });
      if (tired) return M('dance', { long: `You've worked ${c.worked || 90} minutes. Take a little rest`, late: "It's really late. Tiny break, then sleep?", rough: 'Rough patch, huh? Tiny break?' }[c.rest] || 'Tiny break?', { card: 'rest' });
      if (nudge) {
        const N = { brief: () => ['brief', brief(st, now, hour, me)],
          eyes: () => ['eyes', 'Close your eyes for 20 seconds'], stretch: () => ['stretch', 'Stretch with me! Arms up, then neck'], wrap: () => ['diary', `Today: ${some(L.done || 0, 'to-do')} and ${some(L.jobs || 0, 'Claude job')} done, ${some(c.drinks || 0, 'glass')} of water`], bed: () => ['bedtime', `Bedtime${me}. Tomorrow is a new day`] };
        if (Object.hasOwn(N, nudge)) return M(...N[nudge](), { card: nudge === 'eyes' ? undefined : 'nudge', ...(nudge === 'brief' && { link: 'today', open: 'brief' }) });
      }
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
      if (busy) return M(...busy, { link: 'claude' });
      if (list.some(s => s.state === 'quiet')) return M('quiet', 'Claude went quiet. It may need your OK', { link: 'claude' });
      if (call) return M('idle', `In ${txt(call.title, 'a meeting')} until ${clock(call.end)}`, { link: 'today' });
      if (st.paired === false) return M('idle', st.pin ? 'Tap me and enter your PIN to see everything' : 'Hi! Tap me to set a PIN');
      const late = here && mail !== 'off' && st.mail?.state === 'on' && (st.mail.items || []).filter(i => i.reply && now - i.at > 24 * HOUR).pop();
      if (late && every(900, 10)) return M('guilty', `${txt(late.from, 'Someone', 30)} is still waiting for your reply`, { link: 'mail', quiet: true });
      const s = here && trouble(st, now); if (s) return s;
      // A short gap between two songs is not the end of the music.
      if (st.music?.playing) tune = { ...st.music, at: now }; else if (tune && now - tune.at > 5000) tune = null;
      if (tune) return M('sing', `Playing ${txt(tune.title, 'music')}${tune.artist ? ' by ' + txt(tune.artist, '', 30) : ''}`, { link: 'music' });
      if (!here && st.idle != null) return M('sleep', "You're away, so I'm napping");
      if (full[0]?.pct >= 100) return M('idle', `Claude limit is used up${full[0].resets ? `. Back ${when(full[0].resets, now)}` : ''}`, { link: 'claude' });
      return M('idle', app === 'on' && st.app ? `You're in ${txt(st.app, 'an app')}` : 'All good');
    }

    function brief(st, now, hour, me) {
      const w = st.weather, parts = [], later = timed(st).filter(e => e.start > now && sameDay(e.start, now)).length;
      const todo = (st.life.todos || []).filter(t => !t.done).length, replies = st.mail?.state === 'on' ? (st.mail.items || []).filter(i => i.reply).length : 0;
      if (later) parts.push(some(later, 'meeting')); if (todo) parts.push(some(todo, 'to-do')); if (replies) parts.push(`${some(replies, 'mail')} to reply`);
      const rain = w?.rainAt > now && sameDay(w.rainAt, now) && w.code !== 'rain' && w.code !== 'storm';
      if (rain && w.rainAt - now <= SOON) told.rain = { at: now - 20000 }; // The brief said it already.
      return `${hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Hello'}${me}! ${w && Number.isFinite(w.temp) ? `${Math.round(w.temp)}°${SKY[w.code] ? ' and ' + SKY[w.code] : ''}${rain ? `, rain around ${around(w.rainAt)}` : ''}. ` : ''}${parts.length ? 'Today: ' + parts.join(', ') : 'Nothing planned today'}`;
    }

    // One calm mention when a source needs the owner: each at most once a week, and never two within 12 hours.
    // Being on backup needs nothing from anyone, so it is only shown on the Connections page.
    function trouble(st, now) {
      const all = st.sources || [], setup = all.filter(s => s.state === 'setup');
      if (!setup.length && st.mail?.state === 'expired') setup.push({ id: 'mail', name: 'Gmail', note: 'Sign in again on the laptop' });
      const key = s => 'setup ' + s.id, s = setup.find(x => told[key(x)]?.at > now - 12000) || (!(now - told.setup?.at < 12 * HOUR) && setup.find(x => !(now - told[key(x)]?.at < 7 * 24 * HOUR)));
      const extra = { link: 'connections', quiet: true };
      if (s && tell(key(s), now, 12000, 7 * 24 * HOUR)) { if (!(now - told.setup?.at < 12000)) { told.setup = { at: now }; save(); } return { mood: 'quiet', say: `${txt(s.name, 'One connection')} needs you: ${txt(s.note, 'see Connections', 70)}`, open: key(s), ...extra }; }
      if (all.filter(x => x.state === 'stale').length > 1 && tell('stale', now, 12000, 6 * HOUR)) return { mood: 'quiet', say: 'No fresh updates right now. Showing the last ones', ...extra };
      return null;
    }

    // Adds `page`: open this page now. Only for the first 20 seconds, and for one reason at most once an hour.
    function decide(input) {
      turn++; const { open, loud, ...d } = choose(input);
      // Being touched changes the face at once. Words and buttons that wait for an answer stay.
      const felt = input.st && input.online && !d.urgent && events.find(e => e.touch); if (felt) return { ...d, mood: felt.name, ...(!d.card && { say: felt.say, link: undefined }) };
      if (open && tell('page ' + open, input.now, 20000, HOUR)) d.page = d.link;
      if (input.st && input.online && (asleep(input.st, input.now) || (!d.urgent && !(loud && !inMeeting(input.st, input.now)) && hushed(input.st, input.now) && !['meeting', 'question', 'lowbatt'].includes(d.mood)))) d.quiet = true;
      return d;
    }
    // Without an argument it means the meeting on screen.
    return { notice, touch, decide, watered: () => { owed = null; }, kind: () => kind, gotIt: (e = meeting) => { if (e) gotIt.add(e.id + e.start); } };
  };
})(typeof window === 'undefined' ? module.exports : window);
