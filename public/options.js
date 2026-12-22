// Every setting and what it may be, shared by the phone page, the laptop app and the server.
(function (root) {
  const BODIES = { silver: '#f3f4f6', starlight: '#f0e6d8', blue: '#9db8d2', pink: '#f0cdd2', graphite: '#55575e' };
  const OPTIONS = {
    back: ['Background', [['sky', 'Real sky'], ['black', 'Black']]],
    dusk: ['Warmer and dimmer at night', [['on', 'On'], ['off', 'Off']]],
    body: ['Robot colour', Object.keys(BODIES).map(k => [k, '', BODIES[k]])],
    side: ['Robot side', [['left', 'Left'], ['right', 'Right']]],
    hours: ['Clock', [['12', '12-hour'], ['24', '24-hour']]],
    claude: ['Claude sessions and limits', [['on', 'Show'], ['off', 'Hide']]],
    mail: ['New mail popup', [['name', 'Subject if starred'], ['full', 'Always subject'], ['off', 'Hide mail']]],
    mailtime: ['When mail from people pops up', [['each', 'As it comes'], ['two', 'At 11 AM and 5 PM']]],
    chat: ['WhatsApp popup', [['name', 'Sender only'], ['full', 'Sender and message'], ['off', 'Hide']]],
    sound: ['Sound effects', [['full', 'All'], ['some', 'Important only'], ['off', 'Off']]],
    voice: ['Robot speaks out loud', [['off', 'Off'], ['on', 'On']]],
    daily: ['Stretch, eye rest and bedtime', [['on', 'On'], ['off', 'Off']]],
    water: ['Water reminders', [['on', 'On'], ['off', 'Off']]],
    rest: ['Break ideas', [['on', 'On'], ['off', 'Off']]],
    mess: ['Meal reminders', [['on', 'On'], ['off', 'Off']]],
    lock: ["Lock laptop when tapping 'Going now'", [['on', 'On'], ['off', 'Off']]],
    stats: ['CPU, RAM and battery in Connections', [['on', 'Show'], ['off', 'Hide']]],
    visit: ['Robot visits the laptop screen', [['on', 'On'], ['off', 'Off']]],
    app: ['Name of the app in use', [['on', 'Show'], ['off', 'Hide']]],
    reader: ['Who may read mail text', [['off', 'Nobody'], ['claude', 'Claude'], ['groq', 'Groq']]],
    glasses: ['Glasses of water a day', ['4', '5', '6', '7', '8', '10', '12'].map(n => [n, n])],
    movegoal: ['Times to move a day', ['4', '6', '8', '10', '12'].map(n => [n, n])],
    news: ['News', [['auto', 'Auto'], ['india', 'India'], ['world', 'World'], ['off', 'Off']]],
    units: ['Temperature', [['auto', 'Auto'], ['c', '°C'], ['f', '°F']]],
    brain: ['Groq may see your mail and calendar', [['off', 'Off'], ['on', 'On']]],
  };
  const NORMAL = { glasses: '6', movegoal: '8', news: 'auto', units: 'auto', back: 'sky', dusk: 'on', body: 'silver', side: 'left', hours: '12', claude: 'on', mail: 'name', mailtime: 'each', chat: 'name', water: 'on', rest: 'on', mess: 'on', lock: 'off', meals: {}, sound: 'full', voice: 'off', daily: 'on', stats: 'on', app: 'on', visit: 'on', brain: 'off', reader: 'off' };
  // Everything is written in English, so dates are too: the English of this device, or the one of India for owners there.
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone, own = typeof navigator === 'undefined' ? Intl.DateTimeFormat().resolvedOptions().locale : navigator.language;
  const LOCALE = /Kolkata|Calcutta/.test(zone) ? 'en-IN' : /^en\b/.test(own) ? own : 'en-GB';
  const degrees = (v, w) => `${Math.round(w?.f ? v * 9 / 5 + 32 : v)}°`;
  const isTime = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
  // Keeps only settings that exist, with values they may have.
  function allowed(o) {
    const out = {}; if (!o || typeof o !== 'object') return out;
    for (const k of Object.keys(OPTIONS)) if (Object.hasOwn(o, k) && OPTIONS[k][1].some(([v]) => v === o[k])) out[k] = o[k];
    if (o.meals && typeof o.meals === 'object') out.meals = Object.fromEntries(['breakfast', 'lunch', 'snacks', 'dinner'].filter(m => Array.isArray(o.meals[m]) && o.meals[m].slice(0, 2).every(isTime) && o.meals[m][0] < o.meals[m][1]).map(m => [m, o.meals[m].slice(0, 2)]));
    return out;
  }
  Object.assign(root, { BODIES, OPTIONS, NORMAL, LOCALE, degrees, allowed });
})(typeof window === 'undefined' ? module.exports : window);
