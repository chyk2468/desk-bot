// Every source of the bot in one place. To add one, add its list of ways here.
const createSwitch = require('../switch.js'), createReader = require('./reader.js'), { hear, beat } = require('../beat.js');
const { createWeather } = require('./weather.js'), { createNews } = require('./news.js'), { createMusic } = require('./music.js'), { createChats } = require('./chats.js'), { createGithub } = require('./github.js');

// The older parts fetch for themselves, so their switch only checks how old their last good answer is.
const watch = o => createSwitch({ every: 3e3, cool: 3e3, maxCool: 3e3, log: () => {}, at: v => v, ...o });
const since = (at, max) => { if (!at || Date.now() - at > max) throw new Error('nothing new'); return at; };

// Docker has no gh and no Claude Code inside, so it does not ask you to set them up.
const WINDOWS = process.platform === 'win32', DOCKER = !!process.env.DESK_BOT_DOCKER;
// gmail, usage, claude() and laptopAt() only report how they are doing. skip: names of ways to switch off, so a test can prove the next one takes over.
module.exports = function createFeeds({ port, city, gmail, usage, claude, laptopAt, skip = [] }) {
  const pick = ways => ways.map(w => skip.includes(w.name) ? { ...w, get() { throw new Error('switched off for a test'); } } : w);
  const titles = createReader('titles.ps1', { take: (s, m) => m.windows || s, idle: 60e3 });
  const weather = createWeather({ city, pick, where: WINDOWS ? createReader('place.ps1', { take: (s, m) => m }) : null }), news = createNews({ pick }), music = createMusic({ titles, pick }), chats = createChats({ titles, pick }), github = createGithub({ pick });

  // The meter runs only while a song plays and a phone is looking. If Windows won't give it, the robot dances to its own count.
  const sound = createReader('beat.ps1', { take: (s, m) => hear(s, m.v || [], Date.now()), idle: 15e3 }); let heard = null, quietTill = 0, live = false;
  function tempo(playing, now) {
    if (!live || !playing || now < quietTill) return null;
    sound.latest().then(s => { heard = s; }, () => { heard = null; quietTill = Date.now() + 300e3; }); return beat(heard, now);
  }

  const open = `open 127.0.0.1:${port}/google/connect on the laptop.`;
  const signIn = { expired: `Google sign-in has expired: ${open}`, off: `Sign in to Google once: ${open}` };
  const google = (id, name, now, extra = () => '') => watch({ id, name, setup: () => signIn[gmail.status().state] || extra(), ways: pick([{ name: 'Google', get() { const v = now(); if (v.error || v.state !== 'on') throw new Error(v.state); return since(gmail.okAt()[id], 300e3); } }]) });
  const mail = google('mail', 'Gmail', gmail.status), calendar = google('calendar', 'Calendar', gmail.events, () => gmail.events().state === 'off' ? `Tick the Calendar box: ${open}` : '');
  const limits = watch({ id: 'limits', name: 'Claude limits', staleAfter: 1800e3, setup: () => usage.info().missing ? 'Install Claude Code on the laptop.' : '', ways: pick([{ name: 'Claude Code', get: () => since(usage.info().failed ? 0 : usage.info().at, 660e3) }]) });
  const sessions = watch({ id: 'claude', name: 'Claude sessions', staleAfter: 60e3, setup: () => claude().missing ? 'Open Claude Code once on the laptop.' : '', ways: pick([{ name: 'Session logs', get: () => since(claude().missing ? 0 : claude().at, 15e3) }]) });
  const laptop = watch({ id: 'laptop', name: 'Laptop', staleAfter: 60e3, ways: pick([{ name: { win32: 'Windows', darwin: 'macOS' }[process.platform] || 'Linux', get: () => since(laptopAt(), 15e3) }]) });

  // Music and chats are read from Windows itself, so other systems go without.
  const outside = [weather, ...(WINDOWS ? [music, chats] : []), news, github], all = [weather, ...(WINDOWS ? [music] : []), mail, calendar, ...(WINDOWS ? [chats] : []), news, github, limits, sessions, laptop];
  return {
    weather, music, chats,
    // real = false leaves out everything that needs the internet or a reader.
    start(real) { live = real; for (const s of all) if (real || !outside.includes(s)) s.start(); },
    view: now => { const m = music.view(now); return { weather: weather.view(now), music: m, beat: tempo(m?.playing, now), news: news.value(), github: github.latest(now), sources: all.map(s => s.status()).filter(s => !(DOCKER && s.state === 'setup' && ['github', 'limits', 'claude'].includes(s.id))) }; },
    // Changes when the screen should hear about it at once.
    key(now) {
      const w = weather.view(now), m = music.view(now);
      return [w && [w.city, w.temp, w.code, w.isDay, w.rainAt], m && [m.id, m.playing, m.art], news.value()?.[0]?.title, github.latest(now)?.id, all.map(s => { const { state, via, note } = s.status(); return state + via + note; })].join();
    },
  };
};
