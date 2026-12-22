// How long each laptop app was in front while you were there, per day. Names only, never window titles. Stays in data/apptime.json and is shown only in the laptop window.
const fs = require('fs'), { dayOf } = require('./care.js'), clean = require('./feeds/clean.js');
const AWAY = 180, KEEP = 35, NAMES = { 'Microsoft Edge': 'Edge', 'Google Chrome': 'Chrome', 'Brave Browser': 'Brave', 'Windows Explorer': 'File Explorer', 'Visual Studio Code': 'VS Code' }, SKIP = /^(LockApp|LogonUI|ShellExperienceHost|SearchHost|Idle)/i;
module.exports = function createAppTime(file) {
  let d = {}, seen = 0, saved = 0; try { d = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch {}
  const save = () => { if (file) try { fs.writeFileSync(file, JSON.stringify(d)); } catch (e) { console.error('apptime:', e.message); } };
  return {
    save,
    // Called every few seconds. A gap (the laptop slept) counts for nothing. shortcut: a film watched for over 3 minutes without a touch is not counted, ask Windows whether video plays if that matters.
    tick(now, app, idle) {
      const gone = now - seen; seen = now; const name = NAMES[app] || clean(app, 40); if (!name || SKIP.test(name) || gone > 10e3 || gone <= 0 || idle > AWAY) return;
      const day = dayOf(now), today = d[day] ||= {}; if (!Object.hasOwn(today, name) && Object.keys(today).length >= 60) return; today[name] = (Object.hasOwn(today, name) ? today[name] : 0) + gone / 1000;
      if (now - saved > 60e3) { saved = now; d = Object.fromEntries(Object.entries(d).sort().slice(-KEEP)); save(); }
    },
    // The last seven days: all minutes of each day, and the apps used most.
    view(now) {
      const days = Array.from({ length: 7 }, (_, i) => dayOf(now - (6 - i) * 864e5)), sums = new Map(); for (const day of days) for (const [k, s] of Object.entries(d[day] || {})) sums.set(k, (sums.get(k) || 0) + s);
      const mins = s => Math.round(s / 60), since = Object.keys(d).sort()[0] || '';
      return { since, days: days.map(day => mins(Object.values(d[day] || {}).reduce((a, b) => a + b, 0))), apps: [...sums].map(([name, s]) => ({ name, mins: mins(s), today: mins(d[days[6]]?.[name] || 0) })).filter(a => a.mins).sort((a, b) => b.mins - a.mins).slice(0, 8) };
    },
    forget() { d = {}; save(); return true; },
  };
};
