// Run: node mind.test.js   Checks that each feeling has its cause, and that the important one wins.
const assert = require('assert'), fs = require('fs'), path = require('path');
const { createMind } = require(fs.existsSync(path.join(__dirname, 'next')) ? './next/mind.js' : './public/mind.js');
const T = +new Date(2001, 8, 9, 10, 48, 20), S = (o = {}) => ({ id: 'a', state: 'working', kind: 'work', errs: 0, hard: 0, took: 60, fixedAgo: null, errAgo: null, ...o });
const R = (claude, o = {}) => ({ claude, cpu: 10, battery: 80, plugged: true, idle: 0, app: 'Code', asks: [], waiting: 0, paired: true, pin: true, mail: { state: 'on', items: [] }, ...o });
// Plays reports one second apart and returns the mood after the last one, plus `later` ms.
function play(reports, { later = 0, hour = 14, touch } = {}) {
  const m = createMind(); let now = T, st; for (st of reports) { now += 1000; m.notice(st, now); m.decide({ st, online: true, list: st.claude, now, hour }); }
  (touch || []).forEach((w, i) => m.touch(w, now + i * 100)); now += later;
  return m.decide({ st, online: true, list: st.claude.filter(s => s.state !== 'done'), now, hour });
}
const is = (what, got, mood) => { assert.equal(got.mood, mood, `${what}: expected ${mood}, got ${got.mood}`); console.log(`ok ${mood.padEnd(10)} ${what}`); };
const mail = (id, o) => ({ id, from: 'Asha', subject: 'Hi', unread: true, reply: true, at: T, ...o }), M = (...items) => ({ mail: { state: 'on', items } });
is('nothing going on', play([R([])]), 'idle');
for (const k of ['read', 'search', 'work']) is(`Claude kind ${k}`, play([R([S({ kind: k })])]), k);
is('thinking a long time', play([R([S()]), ...Array(7).fill(R([S({ kind: 'think' })]))]), 'think');
is('thinking only briefly between steps', play([R([S({ kind: 'read' })]), R([S({ kind: 'think' })])]), 'read');
is('quick switches do not flicker', play([R([S({ kind: 'read' })]), R([S({ kind: 'work' })]), R([S({ kind: 'search' })])]), 'read');
is('a real change comes through', play([R([S({ kind: 'read' })]), ...Array(6).fill(R([S({ kind: 'work' })]))]), 'work');
is('one error', play([R([S()]), R([S({ errs: 1 })])]), 'worried');
is('back to work after the worry', play([R([S()]), R([S({ errs: 1 })])], { later: 6000 }), 'work');
{ const d = play([R([S()]), R([S({ errs: 1 })])]); assert(d.say && !/error/i.test(d.say), 'an error is only a face: ' + d.say); console.log('ok  an error never takes the words'); }
is('three errors', play([R([S({ errs: 2 })]), R([S({ errs: 3 })])]), 'dizzy');
is('works after errors', play([R([S({ errs: 3 })]), R([S({ errs: 0, fixedAgo: 1 })])]), 'relieved');
is('new prompt after errors is not a fix', play([R([S({ errs: 3 })]), R([S({ errs: 0 })])]), 'work');
is('quick job done', play([R([S()]), R([S({ state: 'done' })])]), 'excited');
is('long job done', play([R([S({ took: 700 })]), R([S({ state: 'done', took: 700 })])]), 'proud');
is('new work ends the party', play([R([S()]), R([S({ state: 'done' })]), R([S()])]), 'work');
is('new mail', play([R([]), R([], M(mail('1')))]), 'surprised');
is('mail a moment later', play([R([]), R([], M(mail('1')))], { later: 4000 }), 'mail');
is('old mail at start is not news', play([R([], M(mail('1')))]), 'idle');
is('request pending', play([R([S()], { asks: [{ waited: 5 }], waiting: 1 })]), 'ask');
is('request pending over a minute', play([R([S()], { asks: [{ waited: 75 }], waiting: 1 })]), 'impatient');
is('request beats an error', play([R([S()]), R([S({ errs: 1 })], { asks: [{ waited: 5 }], waiting: 1 })]), 'ask');
is('laptop hot', play([...Array(13).fill(R([], { cpu: 95 }))]), 'sweat');
is('battery low', play([R([], { battery: 15, plugged: false })]), 'lowbatt');
const U = pct => ({ usage: { session: { pct, resets: T + 1e7 }, week: null } });
is('Claude limit used up', play([R([], U(100))]), 'lowbatt');
is('used up, but still working', play([R([S()], U(100))], { later: 60000 }), 'work');
is('plenty of limit left', play([R([], U(50))]), 'idle');
is('limit has reset since the last reading', play([R([], U(100))], { later: 2e7 }), 'idle');
is('away', play([R([], { idle: 400 })]), 'sleep');
is('came back', play([R([], { idle: 400 }), R([], { idle: 2 })]), 'welcome');
is('petted', play([R([])], { touch: ['head'] }), 'shy');
is('tickled', play([R([])], { touch: ['tummy'] }), 'laugh');
is('poked too much', play([R([])], { touch: Array(6).fill('tummy') }), 'annoyed');
const care = o => ({ care: { drinks: 1, goal: 6, thirsty: false, rest: '', worked: 95, ...o } }), chat = id => ({ id, from: 'Ravi', text: 'hi', at: T });
is('water time, even while working', play([R([S()], care({ thirsty: true }))]), 'thirsty');
is('a request beats water', play([R([S()], { ...care({ thirsty: true }), asks: [{ waited: 5 }], waiting: 1 })]), 'ask');
is('break time', play([R([S()], care({ rest: 'long' }))]), 'sit');
is('WhatsApp message', play([R([], { chats: [] }), R([], { chats: [chat('1')] })]), 'chat');
is('old WhatsApp at start is not news', play([R([], { chats: [chat('1')] })]), 'idle');
{ const m = createMind(); m.notice(R([], { chats: [] }), T); const a = m.notice(R([], { chats: [chat('1')] }), T + 1e3), b = m.notice(R([], { chats: [chat('2'), chat('1')] }), T + 3e3); assert.equal(a, 'chat'); assert.equal(b, ''); console.log('ok chat       a burst of messages chimes once'); }
const L = o => ({ life: { todos: [], done: 2, jobs: 1, me: {}, nudge: '', focus: null, focusEnded: '', ...o } });
for (const [n, mood] of [['brief', 'brief'], ['eyes', 'eyes'], ['stretch', 'stretch'], ['wrap', 'diary'], ['bed', 'bedtime']]) is('nudge ' + n, play([R([S()], L({ nudge: n }))]), mood);
is('focus timer', play([R([S()], L({ focus: { kind: 'work', left: 600 } }))]), 'focus');
is('a request beats focus', play([R([S()], { ...L({ focus: { kind: 'work', left: 600 } }), asks: [{ waited: 5 }], waiting: 1 })]), 'ask');
const V = (min, o) => ({ events: { state: 'on', items: [{ id: 'e', title: 'Stand-up', start: T + min * 60e3, end: T + 99 * 60e3, ...o }] } });
is('meeting in 8 minutes', play([R([S()], V(8))]), 'meeting');
is('meeting in an hour is not urgent', play([R([], V(60))]), 'idle');
is('all-day events do not alarm', play([R([], V(5, { allDay: true }))]), 'idle');
is('a request beats a meeting', play([R([S()], { ...V(8), asks: [{ waited: 5 }], waiting: 1 })]), 'ask');
// Timed asides: look across a whole cycle
const across = (st, hour, span) => { const m = createMind(), out = new Set(); m.notice(st, T); for (let n = T; n < T + span; n += 2000) out.add(m.decide({ st, online: true, list: st.claude, now: n, hour }).mood); return out; };
assert(across(R([S()]), 1, 24e4).has('yawn') && !across(R([S()]), 14, 24e4).has('yawn')); console.log('ok yawn       only after midnight');
// ---- Collisions and the new contract fields. Every row here is a row in design/CASES.md ----
const HR = 3600e3, st0 = R([]), says = (what, got, mood, text, more = {}) => { is(what, got, mood); assert(got.say.includes(text), `${what}: "${got.say}" should have "${text}"`); for (const k in more) assert.equal(got[k], more[k], `${what}: ${k}`); };
// Steps through time like the page does, about once a second. at(second) gives the report for that moment.
function run(at, secs, { hour = 14, m = createMind(), from = T, opts = {} } = {}) {
  const log = []; for (let i = 0; i <= secs; i++) { const now = from + i * 1000, st = at(i); if (st) m.notice(st, now); log.push({ i, ...m.decide({ st: st || st0, online: !!st, list: st?.claude.filter(s => s.state !== 'done') || [], now, hour, ...opts }) }); } return log;
}
const count = (log, test) => log.filter((d, i) => test(d) && !(i && test(log[i - 1]))).length; // how many separate times
const none = { asks: [], waiting: 0 }, ask = { asks: [{ id: 'q', waited: 5 }], waiting: 1 }, W = o => ({ weather: { city: 'X', temp: 31, feels: 33, code: 'clouds', rainAt: null, hours: [], at: T, ...o } }), song = { id: '1', title: 'Song', artist: 'Band', playing: true };
const src = (state, o) => ({ id: 'wa', name: 'WhatsApp', state, note: 'Allow notifications in Windows', ...o }), low = { battery: 8, plugged: false };

says('laptop not reachable', createMind().decide({ st: st0, online: false, list: [], now: T, hour: 9 }), 'offline', "can't reach");
says('first seconds, nothing known yet', createMind().decide({ st: null, online: true, list: [], now: T, hour: 9 }), 'idle', 'Looking for');
says('phone reconnects', run(i => i < 3 || i > 20 ? st0 : null, 21).pop(), 'welcome', 'connected again');
assert(!run(i => i < 3 || i > 6 ? st0 : null, 9).some(d => d.mood === 'welcome')); console.log('ok            a short gap is not announced');
says('first run, no PIN yet', play([R([], { paired: false, pin: false, mail: null })]), 'idle', 'set a PIN');
says('phone without the PIN', play([R([], { paired: false, mail: null })]), 'idle', 'enter your PIN');
says('request on a phone without the PIN', play([R([], { paired: false, waiting: 1 })]), 'ask', 'PIN', { urgent: true });
is('old chats after entering the PIN are not news', play([R([], { paired: false, chats: [] }), R([], { chats: [chat('1')] })]), 'idle');

const asking = S({ state: 'asking' });
says('question', play([R([asking])]), 'question', 'laptop', { link: 'claude', page: 'claude' });
is('question is seen when the list is hidden', createMind().decide({ st: R([asking]), online: true, list: [], now: T, hour: 9 }), 'question');
is('a fresh question beats a meeting', play([R([asking], V(8))]), 'question');
is('after a minute the meeting wins', run(() => R([asking], V(8)), 70).pop(), 'meeting');
is('a question beats low battery', play([R([asking], low)]), 'question');
says('meeting about to start may interrupt a game', play([R([], V(1))]), 'meeting', '1 minute', { urgent: true, card: 'meeting' });
is('meeting beats low battery, water and a break', play([R([], { ...V(8), ...low, ...care({ thirsty: true, rest: 'long' }) })]), 'meeting');
{ const m = createMind(), two = { events: { state: 'on', items: [V(5).events.items[0], { ...V(6).events.items[0], id: 'f', title: 'Review' }] } }, st = R([], two), d = () => m.decide({ st, online: true, list: [], now: T, hour: 9 }); assert(d().say.includes('Stand-up')); m.gotIt(); says('two meetings: Got it shows the next one', d(), 'meeting', 'Review'); m.gotIt(); is('both meetings seen', d(), 'idle'); }
const live = V(-5, { end: T + 30 * 60e3 });
says('in a meeting', play([R([], live)]), 'idle', 'In Stand-up until', { quiet: true });
is('in a meeting, water and breaks wait', play([R([], { ...live, ...care({ thirsty: true, rest: 'long' }), ...L({ nudge: 'stretch' }) })]), 'idle');
says('in a meeting, a message shows without sound', play([R([], { chats: [], ...live }), R([], { chats: [chat('1')], ...live })]), 'chat', 'Ravi', { quiet: true });
is('an all-afternoon block is not a meeting', play([R([], { ...V(-5, { end: T + 5 * HR }), ...care({ thirsty: true }) })]), 'thirsty');
const focus = L({ focus: { kind: 'work', left: 600 } });
for (const [n, o] of [['water', care({ thirsty: true })], ['a break', care({ rest: 'long' })], ['rain', W({ rainAt: T + HR })], ['music', { music: song }]]) is(`focus time holds back ${n}`, play([R([], { ...focus, ...o })]), 'focus');
{ const m = createMind(); m.notice(R([], { chats: [], ...focus }), T); assert.equal(m.notice(R([], { chats: [chat('1')], ...focus }), T + 1e3), ''); is('focus time holds back a message', m.decide({ st: R([], { chats: [chat('1')], ...focus }), online: true, list: [], now: T + 1e3, hour: 9 }), 'focus'); is('and shows it afterwards', m.decide({ st: R([], { chats: [chat('1')] }), online: true, list: [], now: T + 60e3, hour: 9 }), 'chat'); }
is('a meeting beats focus time', play([R([], { ...focus, ...V(8) })]), 'meeting');
is('rest after focus', play([R([], L({ focus: { kind: 'rest', left: 100 } }))]), 'stretch');
is('focus just ended', play([R([], L({ focusEnded: 'work', focus: { kind: 'rest', left: 300 } }))]), 'proud');
is('thinking about your question', play([R([], { talk: { state: 'thinking' } })]), 'think');
is('waiting for your Yes or No', play([R([], { talk: { state: 'confirm' } })]), 'question');

{ const log = run(() => R([], { ...low, battery: 15 }), 600); assert(log[0].mood === 'lowbatt' && log.filter(d => d.mood === 'lowbatt').length < 90); console.log('ok lowbatt    warns, then only reminds'); }
is('battery almost empty stays', run(() => R([], { ...low, battery: 4 }), 100).pop(), 'lowbatt');
is('charging is fine', play([R([], { battery: 4, plugged: true })]), 'idle');
{ const c = care({ thirsty: true }), log = run(i => R([], { ...c, chats: i < 2 ? [] : [chat('1')] }), 30); assert.deepEqual([...new Set(log.map(d => d.mood))], ['thirsty', 'chat']); assert.equal(count(log, d => d.mood === 'chat'), 1); assert.equal(log.filter(d => d.mood === 'chat').length, 10); is('a message over a water card, then the card returns', log.pop(), 'thirsty'); }
{ const log = run(i => R([], { chats: i < 2 ? [] : [chat('1')], ...(i >= 2 && i < 40 ? ask : none) }), 42); says('a message during a request waits for its turn', log.pop(), 'chat', 'Ravi'); }
says('two people write at once', play([R([], { chats: [] }), R([], { chats: [chat('1'), { id: '2', from: 'Asha', at: T }] })]), 'chat', 'and 1 more');
{ const log = run(i => R(i % 6 < 3 ? [S()] : [], { chats: i < 1 ? [] : [chat('1')] }), 60); assert.equal(count(log, d => d.mood === 'chat'), 1); console.log('ok chat       does not come and go while Claude starts and stops'); }
is('mail and WhatsApp together: WhatsApp first', play([R([], { chats: [] }), R([], { chats: [chat('1')], ...M(mail('1')) })]), 'chat');
says('message without a name', play([R([], { chats: [] }), R([], { chats: [{ id: '1' }] })]), 'chat', 'someone');
for (const key of ['water', 'rest', 'daily']) is(`reminder switched off: ${key}`, createMind().decide({ st: R([], { ...care({ thirsty: key === 'water', rest: key === 'rest' ? 'long' : '' }), ...L({ nudge: key === 'daily' ? 'stretch' : '' }) }), online: true, list: [], now: T, hour: 9, [key]: 'off' }), 'idle');
is('water beats a nudge', play([R([], { ...care({ thirsty: true }), ...L({ nudge: 'stretch' }) })]), 'thirsty');
is('a break beats a nudge', play([R([], { ...care({ rest: 'long' }), ...L({ nudge: 'stretch' }) })]), 'sit');

// The mess
const meal = (stage, o) => ({ id: 'lunch', name: 'Lunch', stage, to: T + HR, left: 30, ...o }), dine = (m, st, meal, now = T, o) => m.decide({ st, online: true, list: [], now, hour: 12, meal, ...o });
says('mess opens', dine(createMind(), R([]), meal('start')), 'hungry', 'Lunch time! Go eat', { card: 'meal' }); says('mess closes soon', dine(createMind(), R([]), meal('soon')), 'hurry', 'Lunch ends in 30 mins — hurry up!', { card: 'meal' }); says('at the mess', dine(createMind(), R([]), meal('going')), 'eat', 'Enjoy your lunch', { card: 'meal' });
is('a meal works with the laptop off', dine(createMind(), null, meal('start'), T, { online: false }), 'hungry'); is('a request beats a meal', dine(createMind(), R([], ask), meal('soon')), 'ask');
is('focus time holds back an open mess', dine(createMind(), R([], focus), meal('start')), 'focus'); { const d = dine(createMind(), R([], focus), meal('soon')); is('but not one that is closing', d, 'hurry'); assert(!d.quiet); } says('in a meeting the warning makes no sound', dine(createMind(), R([], live), meal('soon')), 'hurry', 'ends in', { quiet: true });
{ const m = createMind(), wet = R([], care({ thirsty: true })), dry = R([], care({})); is('a meal beats water', dine(m, wet, meal('start')), 'hungry'); dine(m, dry, meal('start'), T + 12 * 60e3); is('water comes right after the meal', dine(m, dry, null, T + 12 * 60e3 + 1e3), 'thirsty'); is('until the glass is drunk', dine(m, R([], care({ drinks: 2 })), null, T + 13 * 60e3), 'idle'); is('still owed', dine(m, dry, null, T + 13 * 60e3), 'thirsty'); m.watered(); is('or put off', dine(m, dry, null, T + 13 * 60e3), 'idle'); }

// Touch
{ const m = createMind(), st = R([], care({ thirsty: true })); m.touch('head', T); says('petting keeps the card and its words', dine(m, st, null, T + 100), 'shy', 'Water time', { card: 'water' }); }
{ const m = createMind(); m.touch('tummy', T); m.touch('tummy', T + 1500); is('slow taps only tickle', (m.touch('tummy', T + 3000), dine(m, R([]), null, T + 3100)), 'laugh'); m.touch('tummy', T + 3300); m.touch('tummy', T + 3400); is('three within 2 seconds', dine(m, R([]), null, T + 3500), 'annoyed'); assert.equal(m.touch('head', T + 5000), ''); is('sulks for 5 seconds', dine(m, R([]), null, T + 8200), 'annoyed'); is('then it is over', dine(m, R([]), null, T + 8400), 'idle'); }
{ const m = createMind(); for (let i = 0; i < 9; i++) m.touch('head', T + i * 100); is('petting never annoys', dine(m, R([]), null, T + 900), 'shy'); m.touch('fun', T + 1000, 'Boing!'); says('a trick', dine(m, R([]), null, T + 1100), 'idle', 'Boing!'); is('a request beats touching', dine(m, R([], ask), null, T + 1200), 'ask'); }

// Weather
const rain = W({ rainAt: T + 2 * HR });
says('rain soon', play([R([S()], rain)]), 'brief', 'Take an umbrella', { page: undefined, link: undefined });
{ const log = run(() => R([], rain), 1200); assert.equal(count(log, d => /umbrella/.test(d.say)), 1); console.log('ok brief      rain is said once'); }
{ const box = {}; run(() => R([], rain), 30, { m: createMind(box) }); assert(!run(() => R([], rain), 30, { m: createMind(box), from: T + 60e3 }).some(d => /umbrella/.test(d.say))); console.log('ok            and not again after the page refreshes'); }
{ const log = run(i => R([], { ...rain, ...(i > 3 && i < 30 ? ask : none) }), 40); says('rain cut short by a request gets another go', log[31], 'brief', 'umbrella'); }
says('rain any minute', play([R([], W({ rainAt: T + 5 * 60e3 }))]), 'brief', 'any minute');
for (const [n, o, h] of [['rain far away', { rainAt: T + 6 * HR }, 14], ['rain already here', { code: 'rain', rainAt: T + HR }, 14], ['rain has started', { rainAt: T - 1 }, 14], ['rain at night', { rainAt: T + HR }, 23], ['an old forecast', { rainAt: T + HR, at: T - 5 * HR }, 14], ['hot at night', { feels: 44 }, 21]]) is(`no warning: ${n}`, play([R([], W(o))], { hour: h }), 'idle');
is('no weather for an empty chair', play([R([], { ...rain, idle: 400 })]), 'sleep');
says('storm coming', play([R([], W({ rainAt: T + HR, hours: [{ t: T + HR, code: 'storm' }] }))]), 'worried', 'Storm around');
says('storm now', play([R([], W({ code: 'storm' }))]), 'worried', 'Stay safe');
says('very hot', play([R([], W({ feels: 43.4 }))]), 'sweat', '43°');
is('a request beats a storm', play([R([], { ...W({ code: 'storm' }), ...ask })]), 'ask');
is('a meeting beats rain', play([R([], { ...rain, ...V(5) })]), 'meeting');
says('weather in the brief', play([R([], { ...rain, ...L({ nudge: 'brief', todos: [{ done: false }] }) })], { hour: 9 }), 'brief', '31° and cloudy, rain around', { card: 'nudge', page: 'today' });
assert(!run(i => R([], { ...rain, ...L({ nudge: i < 5 ? 'brief' : '' }) }), 30, { hour: 9 }).some(d => /umbrella/.test(d.say))); console.log('ok            the brief already said it');
says('brief without weather or plans', play([R([], L({ nudge: 'brief' }))], { hour: 9 }), 'brief', 'Good morning! Nothing planned today');

// Music
says('music and nothing else', play([R([], { music: song })]), 'sing', 'Playing Song by Band', { link: 'music', page: undefined });
says('song without an artist', play([R([], { music: { playing: true, title: '' } })]), 'sing', 'Playing music');
is('paused music', play([R([], { music: { ...song, playing: false } })]), 'idle');
is('Claude working beats music', play([R([S()], { music: song })]), 'work');
is('music beats a nap', play([R([], { music: song, idle: 900 })]), 'sing');
assert.equal(count(run(i => R([], { music: i % 20 < 3 ? null : song }), 100, { from: T }).slice(4), d => d.mood === 'sing'), 1); console.log('ok sing       a gap between songs does not flicker');

// Claude limits
says('limit used up says when it is back', play([R([], U(100))]), 'lowbatt', 'used up. Back', { page: 'claude' });
{ const log = run(() => R([], U(100)), 1200); assert.equal(count(log, d => d.mood === 'lowbatt'), 1); says('then only words, so the rest can be seen', log.pop(), 'idle', 'used up'); }
says('limit nearly used', play([R([S()], U(92))]), 'lowbatt', 'is at 92%. Resets');
says('limit is fresh again', play([R([], U(97)), R([], U(2))]), 'welcome', 'fresh again');

// Sources
// They show as a small badge on Settings (index.html). The robot keeps its face and its words.
for (const [n, o] of [['needs you', { sources: [src('setup')] }], ['is on backup', { sources: [src('backup')] }], ['is stale', { sources: [src('stale'), src('stale', { id: 'b' })] }], ['is signed out', { mail: { state: 'expired' } }]]) { const d = play([R([], o)]); is(`a source that ${n} changes nothing here`, d, 'idle'); assert(!/needs you|Gmail|WhatsApp/.test(d.say) && !d.link && !d.page, d.say); }
is('everything missing', play([{ claude: [], weather: null, music: null, news: null, sources: null, mail: null, events: null, life: null, usage: null }]), 'idle');

// ---- One best next step. The robot may be busy, its words are about you. ----
{
  const at = (h, m = 0) => new Date(2026, 11, 22, h, m).getTime(), todo = (...t) => t.map((text, i) => ({ id: 't' + i, text, done: false })), day = (o = {}, life = {}) => R([], { care: { drinks: 6, goal: 6, worked: 10 }, life: { todos: [], me: { name: 'Asha', met: true, bed: '23:30' }, ...life }, ...o });
  const step = (st, t, o) => { const m = createMind(); m.notice(st, t); return m.decide({ st, online: true, list: st.claude, now: t, hour: new Date(t).getHours(), ...o }); }, ev = (title, t) => ({ id: 'e1', title, start: t, end: t + HR });
  const cal = (...items) => ({ events: { state: 'on', items } }), wrote = (h, o) => ({ mail: { state: 'on', items: [mail('m', { from: 'Ravi', at: at(15) - h * HR, unread: false, ...o })] } });
  says('something soon comes first', step(day(cal(ev('Project review', at(15, 40))), { todos: todo('Buy milk') }), at(15)), 'idle', 'Project review at 3:40 PM, in 40 minutes', { link: 'today', about: 'e1' });
  says('24-hour clock is used in words too', step(day(cal(ev('Project review', at(15, 40)))), at(15), { clock24: true }), 'idle', 'at 15:40,');
  says('then your list', step(day(cal(ev('Gym', at(19))), { todos: todo('Buy milk', 'Call home') }), at(15)), 'idle', 'Next: Buy milk', { about: 't0' });
  says('Claude works, the words stay yours', step({ ...day({}, { todos: todo('Buy milk') }), claude: [S()] }, at(15)), 'work', 'Next: Buy milk');
  says('sitting for long', step(day({ care: { drinks: 6, goal: 6, worked: 55 } }, { todos: todo('Buy milk') }), at(15)), 'idle', "You've been sitting for 55 minutes");
  says('and it does not nag all hour', step(day({ care: { drinks: 6, goal: 6, worked: 70 } }, { todos: todo('Buy milk') }), at(15)), 'idle', 'Next: Buy milk');
  says('behind on water', step(day({ care: { drinks: 1, goal: 6, worked: 5 } }, { todos: todo('Buy milk') }), at(16, 5)), 'idle', '1 of 6 glasses');
  says('water in time is not mentioned', step(day({ care: { drinks: 3, goal: 6, worked: 5 } }, { todos: todo('Buy milk') }), at(16, 5)), 'idle', 'Next: Buy milk');
  says('a mail that waits over a day', step(day(wrote(30), { todos: todo('Buy milk') }), at(15)), 'idle', 'Reply to Ravi', { link: 'mail' });
  says('a new mail waits behind your list', step(day(wrote(2), { todos: todo('Buy milk') }), at(15)), 'idle', 'Next: Buy milk'); says('and comes when the list is empty', step(day(wrote(2)), at(15)), 'idle', 'Ravi is waiting for your reply');
  says('hidden mail stays hidden', step(day(wrote(30)), at(15), { mail: 'off' }), 'idle', 'Code');
  says('what you asked help with comes first', step(day(wrote(30), { todos: todo('Buy milk'), me: { name: 'Asha', met: true, bed: '23:30', wants: ['focus'] } }), at(15)), 'idle', 'Next: Buy milk');
  says('just after bedtime too', step(day({}, { todos: todo('Buy milk') }), at(23, 45)), 'idle', "It's 11:45 PM. Sleep is the best next step");
  says('just before it, nothing new starts', step(day({}, { todos: todo('Buy milk') }), at(23)), 'idle', 'Bedtime is at 11:30 PM. Start to slow down');
  says('past bedtime only sleep counts', step(day({}, { todos: todo('Buy milk') }), at(1, 21)), 'idle', "It's 1:21 AM. Sleep is the best next step");
  says('a short night, in the evening', step(day({ care: { drinks: 6, goal: 6, worked: 5, sleep: { min: 290, to: at(7) } } }, { todos: todo('Buy milk') }), at(20, 30)), 'idle', 'You slept about 5 hours');
  says('everything done', step(day({}, { done: 3, todos: [{ id: 'd', text: 'x', done: true }] }), at(15)), 'idle', 'Your list is done'); says('nothing at all', step(day(), at(15)), 'idle', "You're in Code"); says('music dances, the words stay yours', step(day({ music: song }, { todos: todo('Buy milk') }), at(15)), 'sing', 'Next: Buy milk');
  const fresh = day({}, { me: { name: '', bed: '23:30' } }), box = {}, m = createMind(box), see = t => m.decide({ st: fresh, online: true, list: [], now: t, hour: 15 });
  says('a first meeting', see(at(15)), 'welcome', 'not met properly', { card: 'meet' }); is('it steps aside after ten minutes', see(at(15, 11)), 'idle'); is('and asks again tomorrow', see(at(15) + 24 * HR), 'welcome'); m.later(at(15) + 24 * HR + 5e3); is('"Later" works at once', see(at(15) + 24 * HR + 6e3), 'idle');
  says('someone whose name it has is asked only what to help with', step(day({}, { me: { name: 'Asha', bed: '23:30' } }), at(15)), 'welcome', 'Hi, Asha! What should I help you with?', { card: 'meet' }); is('or who said no name', step(day({}, { me: { name: '', met: true, bed: '23:30' } }), at(15)), 'idle');
}

// ---- Mail and assistant ----
{
  const at = (h, m = 0, d = 22) => new Date(2026, 11, d, h, m).getTime(), box = (...items) => ({ mail: { state: 'on', items } }), who = (id, o) => mail(id, { reply: false, ...o }), day = (o = {}, life = {}) => R([], { care: { drinks: 6, goal: 6 }, life: { todos: [], me: { name: 'Asha', met: true, bed: '23:30' }, prep: {}, ...life }, ...o });
  const pop = (item, t = at(15), o = {}, onTime = true) => { const m = createMind(); m.notice(day(), t, true, true, onTime); m.notice(day(box(item)), t + 1000, true, true, onTime); const g = s => m.decide({ st: day(box(item)), online: true, list: [], now: t + s, hour: new Date(t + s).getHours(), ...o }); g(1000); return g(5000); }, step = (st, t, m = createMind()) => { m.notice(st, t); return m.decide({ st, online: true, list: [], now: t, hour: new Date(t).getHours() }); };
  says('a mail pops up without its words', pop(who('1', { subject: 'Secret' })), 'mail', 'New mail from Asha', { card: 'mail', key: '1' }); assert(!/Secret/.test(pop(who('1', { subject: 'Secret', line: 'Secret' })).say));
  says('somebody who matters: what it says', pop(who('1', { vip: true, line: 'The interview is on Thursday' })), 'mail', 'Asha: The interview is on Thursday'); says('or the subject', pop(who('1', { vip: true })), 'mail', 'Asha: Hi');
  is('at 3 AM it waits', pop(who('1'), at(3) + 30e3), 'idle'); is('two moments a day: others wait', pop(who('1'), at(15), {}, false), 'idle'); is('who matters does not', pop(who('1', { vip: true }), at(15), {}, false), 'mail');
  { const m = createMind(), st = day(box(mail('1', { from: 'Ravi', unread: false }), mail('2', { from: 'Kiran', unread: false }))), d = step(st, at(11, 5), m); says('mail time at 11', d, 'mail', 'Mail time. Ravi and Kiran wait for your answer', { card: 'mailtime' }); m.later(at(11, 5) + 1000, d.key); is('"Not now" is enough', step(st, at(11, 6), m), 'idle'); says('again at 5 PM', step(st, at(17, 1), m), 'mail', 'Mail time'); is('never in between', step(st, at(14)), 'idle'); }
  // To-dos with a day or a time.
  const T1 = (text, t, o) => ({ id: text, text, done: false, at: t, ...o });
  says('what is due comes first', step(day({}, { todos: [{ id: 'a', text: 'Buy milk' }, T1('DBMS', at(17))] }), at(15)), 'idle', 'DBMS is due at 5:00 PM', { about: 'DBMS' }); says('late ones say so', step(day({}, { todos: [T1('DBMS', at(9))] }), at(15)), 'idle', 'DBMS is late'); says('next week waits behind the rest', step(day({}, { todos: [T1('Later', at(9, 0, 30)), { id: 'a', text: 'Buy milk' }] }), at(15)), 'idle', 'Next: Buy milk');
  says('its time has come', step(day({}, { todos: [T1('Call the bank', at(15, 5))] }), at(15)), 'meeting', 'Call the bank at 3:05 PM', { card: 'due', key: 'Call the bank' }); says('focus names what it is for', step(day({}, { focus: { kind: 'work', left: 1200, on: 'DBMS' } }), at(15)), 'focus', 'DBMS. 20 min left'); says('and asks if it is finished', step(day({}, { ask: { id: 'x', text: 'DBMS' }, focus: { kind: 'rest', left: 200 } }), at(15)), 'question', 'Is “DBMS” finished?', { card: 'focusdone' });
  // Exams and interviews.
  const ev = (title, t) => ({ events: { state: 'on', items: [{ id: 'e', title, start: t, end: t + 36e5, place: 'Room 4' }] } }), exam = ev('DBMS exam', at(10, 0, 23)), k = 'e' + at(10, 0, 23);
  says('the evening before an exam', step(day(exam), at(18)), 'keep', 'DBMS exam is tomorrow at 10:00 AM. Shall we get everything ready?', { card: 'prep', key: k }); assert.notEqual(step(day(exam), at(15)).card, 'prep'); assert.notEqual(step(day(exam, { prep: { ['#' + k]: { ready: true } } }), at(18)).card, 'prep'); assert.notEqual(step(day(ev('Latest news', at(10, 0, 23))), at(18)).card, 'prep');
  says('on the day', step(day(exam), at(8, 0, 23)), 'meeting', 'Do you have everything?', { card: 'prep' }); says('time to leave', step(day(exam, { prep: { ['#' + k]: { ready: true, way: 40 } } }), at(9, 5, 23)), 'meeting', 'Leave by 9:20 AM', { card: 'prepgo' });
  says('an interview on your list counts too', step(day({}, { todos: [T1('Interview TCS', at(9, 0, 23))] }), at(19)), 'keep', 'Interview TCS is tomorrow');
  // Names in the morning, Sunday, and something it remembers.
  says('the brief has names', step(day({ ...ev('Project review', at(12)), ...box(mail('1', { from: 'Ravi' }), mail('2', { from: 'Kiran' })) }, { nudge: 'brief', todos: [{ id: 'a', text: 'Buy milk' }, T1('DBMS', at(17))] }), at(9)), 'brief', 'Today: Project review at 12:00 PM, DBMS, answer Ravi and 1 more');
  says('Sunday', step(day({}, { nudge: 'review' }), at(17, 0, 20)), 'diary', 'Sunday, Asha. Shall we look at your week?', { card: 'nudge' });
  const calm = Math.ceil(at(15) / 3e5) * 3e5; says('it remembers', step(day({}, { facts: [{ id: 'f', text: 'my roll number is 42' }] }), calm + 5000), 'idle', 'You told me: my roll number is 42'); says('and only for a moment', step(day({}, { facts: [{ id: 'f', text: 'x' }] }), calm + 20000), 'idle', "You're in Code");
}

// Night: nobody is at the desk, so no sound
{ const n = new Date(T); n.setHours(3); const m = createMind(); m.notice(R([], { chats: [], idle: 4000 }), +n); assert.equal(m.notice(R([], { chats: [chat('1')], idle: 4000 }), +n + 1e3), ''); says('a request at 3 AM, nobody here', m.decide({ st: R([], { ...ask, idle: 4000 }), online: true, list: [], now: +n + 2e3, hour: 3 }), 'ask', 'OK', { quiet: true }); }

// ---- Thousands of mixed reports. Seeded, so a failure can be repeated. ----
{
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)], may = (v, p = .5) => rnd() < p ? v() : pick([null, undefined]);
  const STATES = new Set([...fs.readFileSync(path.join(__dirname, fs.existsSync(path.join(__dirname, 'next')) ? 'next' : 'public', 'bot.js'), 'utf8').split('const STATES = {')[1].split('\n  };')[0].matchAll(/^ {4}(\w+): \{/gm)].map(x => x[1])); assert(STATES.size > 40);
  const PAGES = new Set([undefined, 'today', 'music', 'claude', 'mail', 'todos', 'mind']), CARDS = new Set([undefined, 'water', 'rest', 'meeting', 'nudge', 'meal', 'meet', 'mood', 'worry', 'mail', 'mailtime', 'due', 'prep', 'prepgo', 'focusdone']);
  const word = () => pick(['Asha', 'A very long name that goes on and on and on, really on', '', null, undefined, 'తెలుగు', '🎵🎵']);
  const tried = new Set(); let m, now = T, st = null, n = 0;
  for (let i = 0; i < 20000; i++) {
    if (i % 400 === 0) m = createMind({}); now += pick([50, 1000, 1500, 1500, 60e3, 30 * 60e3]);
    if (!st || rnd() < .4) st = { paired: rnd() < .9, pin: rnd() < .8, waiting: pick([0, 0, 1]), asks: rnd() < .12 ? [{ id: 'q', waited: pick([0, 59, 60, 4000, undefined]) }] : pick([[], undefined]), cpu: pick([5, 99, null]), battery: pick([80, 80, 80, 18, 9, 3, null, undefined]), plugged: pick([true, false, null]), idle: pick([0, 0, 2, 400, 5000, null, undefined]), app: word(),
      claude: Array.from({ length: pick([0, 0, 1, 3]) }, (_, j) => S({ id: 's' + j, state: pick(['working', 'done', 'quiet', 'asking']), kind: pick(['read', 'work', 'search', 'think', undefined]), errs: pick([0, 1, 2, 4]), fixedAgo: pick([null, undefined, 1]), took: pick([0, 900, null, undefined]) })),
      mail: may(() => ({ state: pick(['on', 'on', 'loading', 'expired', 'error']), ...(rnd() < .8 && { items: Array.from({ length: pick([0, 2]) }, () => ({ id: pick(['1', '2', String(i)]), from: word(), subject: word(), unread: rnd() < .5, reply: rnd() < .5, vip: rnd() < .3, line: word(), at: now - pick([0, 3e8]) })) }) })),
      chats: may(() => Array.from({ length: pick([0, 1, 2]) }, () => ({ id: pick(['1', String(i)]), from: word(), text: word(), at: now }))), events: may(() => ({ state: 'on', items: Array.from({ length: pick([0, 1, 2]) }, (_, j) => ({ id: 'e' + j, title: word(), allDay: rnd() < .1, start: now + pick([-6e5, -6e4, 1e5, 5e5, 5e6]), end: now + pick([6e5, 4e6, 3e7]) })) })),
      care: may(() => ({ drinks: pick([0, 3, undefined]), goal: pick([6, undefined]), thirsty: rnd() < .2, rest: pick(['', '', '', 'long', 'late', 'rough', 'other']), worked: pick([95, 55, undefined]), sleep: pick([null, undefined, { min: 300, to: now }, { min: 0, unsure: true, to: now }]) })), talk: may(() => ({ state: pick(['idle', 'idle', 'thinking']) })),
      life: may(() => ({ todos: pick([[], [{ done: false }], [{ id: 't', text: word(), done: false }], [{ id: 'u', text: pick(['Exam', word()]), done: false, at: now + pick([-1e8, -1e5, 1e5, 4e7, 9e8]), allDay: rnd() < .3 }], undefined]), facts: pick([undefined, [], [{ id: 'f', text: word() }]]), past: pick([undefined, [], [{ day: 'x', done: 3 }]]), ask: rnd() < .02 ? { id: 'u', text: word() } : null, prep: pick([undefined, {}]), done: pick([1, undefined]), jobs: pick([1, undefined]), me: pick([{}, { name: word(), bed: '23:30', wants: pick([undefined, ['water', 'mail'], ['nonsense']]) }, undefined]), nudge: pick(['', '', '', 'brief', 'eyes', 'stretch', 'wrap', 'bed', 'review', 'other']), focus: may(() => ({ kind: pick(['work', 'rest']), left: pick([1, 600, undefined]) }), .2), focusEnded: pick(['', '', '', '', 'work', 'rest']) })),
      feel: may(() => ({ today: 'd' + (i >> 6), asked: rnd() < .4, due: pick([0, 0, 1, 3]), calm: 0 })),
      usage: may(() => ({ session: may(() => ({ pct: pick([5, 92, 100]), resets: pick([null, now + 1e7, now - 1]) })), week: may(() => ({ pct: pick([5, 95, 100]), resets: pick([null, now + 3e8]) })) })),
      weather: may(() => ({ temp: pick([31.4, null, undefined]), feels: pick([20, 44.6, null]), code: pick(['clear', 'clouds', 'rain', 'storm', 'snow', 'fog', null]), rainAt: pick([null, undefined, now + 1e5, now + 6e6, now + 3e7]), hours: pick([undefined, [], [{ t: now + 36e5, code: 'storm' }]]), at: pick([now, undefined, now - 3e7]) })),
      music: may(() => ({ title: word(), artist: word(), playing: rnd() < .7 })), news: may(() => []), note: may(() => ({ id: i, from: word(), text: word(), mood: pick(['welcome', 'excited', 'shy']) })), github: may(() => ({ id: i, kind: pick(['merged', 'failed', 'fixed']), repo: word(), title: word() })), sources: may(() => Array.from({ length: 3 }, (_, j) => ({ id: 's' + j, name: word(), state: pick(['on', 'backup', 'stale', 'off', 'setup']), note: word() }))) };
    const online = rnd() > .04, hour = new Date(now).getHours(); if (online) { const h = m.notice(st, now, rnd() < .9, rnd() < .9, rnd() < .5); assert(['', 'mail', 'chat'].includes(h)); }
    if (rnd() < .03) m.touch(pick(['head', 'tummy']), now); if (rnd() < .02) m.gotIt();
    const list = rnd() < .2 ? [] : st.claude.filter(s => s.state !== 'done').slice(0, 1);
    const d = m.decide({ st, online, list, now, hour, mail: pick(['name', 'full', 'off']), chat: pick(['name', 'full', 'off']), daily: pick(['on', 'on', 'off']), clock24: rnd() < .5, meal: rnd() < .1 ? meal(pick(['start', 'soon', 'going'])) : null }), where = `step ${i}: ${JSON.stringify(d)}`;
    assert(STATES.has(d.mood), 'unknown state, ' + where); assert(typeof d.say === 'string' && d.say.trim() && d.say.length < 190, 'words, ' + where); assert(!/undefined|null|NaN|Invalid|\[object/.test(d.say), 'bad words, ' + where);
    assert(PAGES.has(d.page) && PAGES.has(d.link) && CARDS.has(d.card), where);
    if (online && st.asks?.length) { n++; assert(['ask', 'impatient'].includes(d.mood) && d.urgent && !d.card, 'request must win, ' + where); }
    tried.add(d.mood);
  }
  assert(n > 1000); console.log(`ok            20,000 mixed reports, ${n} with a request, ${tried.size} different moods`);
}
console.log('ALL PASSED');

// ---- Charger and downloads ----
{
  const T = new Date(2026, 11, 19, 15, 0).getTime(), m = createMind(), st = o => ({ idle: 1, paired: true, claude: [], battery: 43, plugged: false, ...o }), see = (o, at) => { const s = st(o); m.notice(s, at); return m.decide({ st: s, online: true, now: at, hour: 15 }); };
  const ok = require('assert'); see({ download: { id: 1, name: 'old.zip' } }, T); ok.notEqual(see({ download: { id: 1, name: 'old.zip' } }, T + 1000).mood, 'parcel', 'a file from before is not news');
  const up = see({ plugged: true }, T + 2000); ok.equal(up.mood, 'charge'); ok.match(up.say, /43%/);
  ok.notEqual(see({ plugged: true }, T + 9000).mood, 'charge'); see({}, T + 10000); ok.notEqual(see({ plugged: true }, T + 11000).mood, 'charge', 'a loose cable does not repeat it');
  const got = see({ plugged: true, download: { id: 2, name: 'notes.pdf' } }, T + 12000); ok.equal(got.mood, 'parcel'); ok.match(got.say, /notes\.pdf/); ok.notEqual(see({ plugged: true, download: { id: 2, name: 'notes.pdf' } }, T + 21000).mood, 'parcel');
  const code = (github, at) => see({ plugged: true, github }, at); code(null, T + 22000); const won = code({ id: 5, kind: 'merged', repo: 'shop', title: 'Add login' }, T + 23000); ok.equal(won.mood, 'trophy'); ok.equal(won.say, 'Merged! Add login (shop)');
  ok.notEqual(code({ id: 5, kind: 'merged', repo: 'shop', title: 'Add login' }, T + 34000).mood, 'trophy', 'once'); const red = code({ id: 6, kind: 'failed', repo: 'shop', title: '' }, T + 35000); ok.equal(red.mood, 'helmet'); ok.equal(red.say, 'Checks failed: shop'); ok.equal(code({ id: 7, kind: 'fixed', repo: 'shop', title: '' }, T + 36000).mood, 'relieved');
  const from = (s, at) => { m.notice(s, at); return m.decide({ st: s, online: true, now: at, hour: 15 }); }, mail = i => st({ plugged: true, mail: { state: 'on', unread: i.length, items: i } });
  from(mail([]), T + 50000); const letter = from(mail([{ id: 'a', from: 'Asha', subject: 'Hi', unread: true, at: T }]), T + 51000); ok.equal(letter.from, 'Asha', 'the letter carries the sender');
  const ai = (note, at, o) => { const s = st({ plugged: true, note, ...o }); m.notice(s, at); return m.decide({ st: s, online: true, now: at, hour: 15 }); }, hi = { id: 9, from: 'Claude', mood: 'proud', text: 'The build is done' }, deep = { life: { focus: { kind: 'work', left: 600 } } };
  ok.equal(ai(null, T + 200000).mood, 'idle'); ok.equal(ai(hi, T + 201000, deep).mood, 'focus', 'an AI waits for focus time'); const said = ai(hi, T + 220000); ok.equal(said.mood, 'proud'); ok.equal(said.say, 'Claude: The build is done'); ok.equal(ai(hi, T + 233000).mood, 'idle', 'said once');
  ok.equal(ai({ ...hi, id: 10 }, T + 240000, deep).mood, 'focus'); ok.equal(ai(null, T + 301000).mood, 'idle', 'too old to say');
  console.log('charger, downloads, letter, AI: ok');
}

// ---- The body: medicine, sport, coffee, fresh air and days when you are unwell ----
{ const at = (h, m = 0, s = 0) => new Date(2026, 11, 22, h, m, s).getTime(), B = o => ({ goal: 0, coffee: '', travel: 15, meds: [], sick: false, worked: false, rested: false, done: 0, rests: 0, left: 6, events: {}, ...o });
  const day = (o = {}, body) => R([], { care: { drinks: 6, goal: 6, worked: 5 }, life: { todos: [{ id: 't', text: 'Buy milk', done: false }], me: { met: true, bed: '23:30' } }, body: B(body), ...o }), m = () => createMind(), ask = (M, st, now, more) => M.decide({ st, online: true, now, hour: new Date(now).getHours(), ...more }), eq = assert.equal;
  const pill = { id: 'p', text: 'Vitamin D', time: '08:00' }; let d = ask(m(), day(), at(8, 1), { med: pill }); eq(d.mood, 'med'); eq(d.card, 'med'); eq(d.say, 'Time for Vitamin D'); assert.match(d.why, /8:00 AM/);
  eq(ask(m(), day(), at(8, 1), { med: pill, meal: { id: 'breakfast', name: 'Breakfast', stage: 'start' } }).card, 'med', 'medicine before the meal'); eq(ask(m(), day({ life: { focus: { kind: 'work', left: 60 } } }), at(8, 1), { med: pill }).mood, 'focus', 'it waits for focus time'); { const M = m(); ask(M, day(), at(8)); eq(M.decide({ st: day(), online: false, now: at(8, 1), hour: 8, med: pill }).card, 'med', 'also with the laptop off'); }
  const gym = { id: 'g', title: 'Gym', start: at(18), end: at(19) }, cal = (...items) => ({ events: { state: 'on', items } }), k = 'g' + gym.start;
  { const M = m(); eq(ask(M, day(cal(gym)), at(17, 25)).card, undefined); d = ask(M, day(cal(gym)), at(17, 31)); eq(d.card, 'gym'); eq(d.key, k); eq(d.say, 'Gym at 6:00 PM. Leave by 5:45 PM'); eq(ask(M, day(cal(gym)), at(17, 46)).say, 'Time to leave for Gym. It starts at 6:00 PM');
    eq(ask(M, day(cal(gym), { events: { ['#' + k]: 'going' } }), at(17, 52)).card, undefined, 'answered: no second meeting card'); eq(ask(M, day(cal(gym), { events: { ['#' + k]: 'no' } }), at(18, 5)).mood, 'idle'); eq(ask(M, day(cal(gym), { travel: 40 }), at(17, 10)).say, 'Gym at 6:00 PM. Leave by 5:20 PM');
    d = ask(M, day(cal(), { events: { ['#' + k]: 'going' } }), at(19, 40)); eq(d.card, 'gymdone'); eq(d.say, 'How was Gym?'); eq(ask(M, day(cal(), { events: { ['#' + k]: 'done' } }), at(19, 41)).card, undefined); eq(ask(M, day(cal()), at(22, 30)).card, undefined, 'hours later it does not ask'); }
  { const M = m(); ask(M, day(cal(gym)), at(17, 31)); ask(M, day(cal()), at(17, 35)); eq(ask(M, day(cal()), at(19, 10)).card, undefined, 'a cancelled one is not asked about'); eq(ask(m(), day(cal(gym), { sick: true }), at(17, 31)).card, undefined, 'unwell: no gym'); eq(ask(m(), day(cal({ ...gym, title: 'Stand-up' })), at(17, 55)).card, 'meeting', 'a call is still a call'); eq(ask(m(), { ...day(cal(gym)), body: undefined }, at(17, 55)).card, 'meeting', 'an older laptop still warns'); }
  { const M = m(); d = ask(M, day({}, { coffee: '16:00' }), at(16, 0, 5)); eq(d.mood, 'thirsty'); eq(d.card, undefined); assert.match(d.say, /water instead of coffee/); eq(ask(M, day({}, { coffee: '16:00' }), at(16, 2)).mood, 'idle', 'said once'); const dry = { care: { drinks: 2, goal: 6, thirsty: true } }; assert.match(ask(m(), day(dry, { coffee: '16:00' }), at(17)).say, /^Water, not coffee! Glass 3/); assert.match(ask(m(), day(dry, { coffee: '16:00' }), at(15)).say, /^Water time!/); }
  const nice = { weather: { code: 'clear', temp: 24, feels: 25, at: at(10) }, care: { drinks: 6, goal: 6, worked: 40 } }; { const M = m(); d = ask(M, day(nice), at(10, 30)); eq(d.mood, 'relieved'); assert.match(d.say, /24° and clear.*fresh air/); eq(d.page, undefined); eq(ask(M, day(nice), at(11)).mood, 'idle', 'once a day'); eq(ask(m(), day({ ...nice, care: { worked: 5 } }), at(10, 30)).mood, 'idle', 'not when you just sat down'); eq(ask(m(), day(nice, { sick: true }), at(10, 30)).mood, 'idle'); eq(ask(m(), day({ ...nice, care: { ...nice.care, rest: 'long' } }), at(10, 30)).mood, 'sit', 'a break comes first'); eq(ask(m(), day({ ...nice, weather: { ...nice.weather, feels: 38 } }), at(10, 30)).mood, 'idle'); }
  d = ask(m(), day({}, { sick: true }), at(15)); assert.match(d.say, /^Rest today/); eq(d.link, 'body'); assert.match(ask(m(), day({}, { goal: 4, done: 2, rests: 1, left: 1 }), at(18)).say, /^3 of 4 this week/); assert.match(ask(m(), day({}, { goal: 4, done: 2, left: 5 }), at(18)).say, /^Next: Buy milk/, 'days left: no hurry'); assert.match(ask(m(), day({}, { goal: 4, done: 3, left: 1, rested: true }), at(18)).say, /^Next/);
  console.log('ok  medicine, sport, coffee, fresh air, unwell days'); }

// ---- Mind: the evening question, a worry coming back, and what bedtime says ----
{ const F = (o = {}) => ({ today: 'd', asked: false, due: 0, calm: 0, ...o }), at = (h, m = 0, d = 22) => new Date(2026, 11, d, h, m).getTime(), life = (o = {}) => ({ todos: [], me: { name: 'Asha', met: true, bed: '23:30', ...o }, nudge: '' }), care = { past: [18, 19, 20, 21].map(d => ({ sleep: { to: at(6, 40 + d - 18, d) } })) };
  const ask = (now, feel, o = {}, daily = 'on') => createMind().decide({ st: R([], { feel, life: life(), ...o }), online: true, list: [], now, hour: new Date(now).getHours(), daily });
  assert.notEqual(ask(at(21, 20), F()).card, 'mood'); for (const t of [at(21, 40), at(23, 50), at(1, 0, 23)]) says('the evening question', ask(t, F()), 'listen', 'How was today, Asha?', { card: 'mood' });
  for (const [what, d] of [['answered or skipped', ask(at(22), F({ asked: true }))], ['turned off', ask(at(22), F(), {}, 'off')], ['away', ask(at(22), F(), { idle: 400 })], ['in the afternoon', ask(at(15), F())], ['long after bedtime', ask(at(4, 30, 23), F())], ['nothing known', ask(at(22), null)]]) assert.notEqual(d.card, 'mood', what);
  { const m = createMind(), d = now => m.decide({ st: R([], { feel: F(), life: life() }), online: true, list: [], now, hour: 22, daily: 'on' }); for (let t = at(22); t < at(22, 16); t += 60e3) d(t); assert.notEqual(d(at(22, 17)).card, 'mood', 'steps aside after 15 minutes'); }
  says('a worry comes back', ask(at(10), F({ due: 2 })), 'keep', 'You left 2 things', { card: 'worry' }); assert.notEqual(ask(at(21), F({ due: 1 })).card, 'worry', 'never in the evening'); assert(!/exam/.test(JSON.stringify(ask(at(10), { ...F({ due: 1 }), worries: [{ text: 'exam' }] }))), 'its words stay off Home');
  const bed = (now, o = {}) => ask(now, F({ asked: true }), { life: { ...life(), nudge: 'bed' }, care, ...o }); says('bedtime says what sleep you still get', bed(at(1, 21, 23)), 'bedtime', 'Asleep by 1:45 AM, you still get 4½ hours', { card: 'nudge' }); says('in the evening', bed(at(23, 31)), 'bedtime', 'Asleep by 11:45 PM, you get 6½ hours');
  says('an early event counts', bed(at(23, 31), { events: { state: 'on', items: [{ id: 'x', title: 'Train', start: at(5, 45, 23), end: at(8, 0, 23) }] } }), 'bedtime', 'you get 5 hours'); says('mornings not known yet', bed(at(23, 31), { care: {} }), 'bedtime', 'slow down'); says('too late to count', bed(at(4, 0, 23)), 'bedtime', 'slow down');
  says('a calmer mind, if you asked for it', ask(at(15), F(), { life: life({ wants: ['mind'] }) }), 'idle', 'slow breathing', { link: 'mind' }); assert(!/breathing/.test(ask(at(15), F()).say)); }

// ---- The guided moves: every one has a name, a line on how, a pose, and a place in a routine ----
{ const dir = fs.existsSync(path.join(__dirname, 'next')) ? 'next' : 'public', { MOVES, ROUTINES } = require(`./${dir}/moves.js`), bot = fs.readFileSync(path.join(__dirname, dir, 'bot.js'), 'utf8'), used = new Set(Object.values(ROUTINES).flatMap(r => r[3]));
  for (const [id, [name, how]] of Object.entries(MOVES)) { assert(name && how, id); assert(bot.includes(`'${id}': move(`), id + ' has no pose'); assert(used.has(id), id + ' is in no routine'); } for (const id of used) assert(MOVES[id], id);
  const long = k => { const [, work, ready, list] = ROUTINES[k]; return (work + ready) * list.length; }; assert.equal(long('quick'), 120); assert.equal(long('desk'), 182); assert.equal(long('room7'), 420); assert(Math.abs(long('room12') - 720) < 40, String(long('room12'))); console.log('ok  guided moves:', used.size); }
