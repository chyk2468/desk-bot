// What is playing on the laptop, with its picture. Read only: the buttons are in buttons.ps1.
const crypto = require('crypto'), clean = require('./clean.js'), createReader = require('./reader.js'), createSwitch = require('../switch.js');
const FORGET = 600e3, MAX_ART = 3e6, MEDIA = 'Windows media';
const APPS = [[/spotify/i, 'Spotify'], [/chrome/i, 'Chrome'], [/edge/i, 'Edge'], [/firefox|308046B0AF4A39CB/i, 'Firefox'], [/brave/i, 'Brave'], [/opera/i, 'Opera'], [/vlc/i, 'VLC'], [/applemusic/i, 'Apple Music'], [/zune/i, 'Media Player']];
const appName = id => APPS.find(([p]) => p.test(id))?.[1] || clean(String(id || '').replace(/!.*$/, '').split('\\').pop().replace(/\.exe$/i, '').split('_')[0].split('.').pop(), 30) || 'Laptop';

// pos and dur are in milliseconds, like every other time in /api/status.
function track(o, now) {
  const t = { title: clean(o.title, 120), artist: clean(o.artist, 120), album: clean(o.album, 120), app: o.app, playing: !!o.playing, pos: o.pos >= 0 && o.dur > 0 ? Math.round(Math.min(o.pos, o.dur)) : null, dur: o.dur > 0 ? Math.round(o.dur) : null, art: false, got: now };
  return t.title ? { id: crypto.createHash('sha1').update([t.app, t.title, t.artist, t.album].join('\n')).digest('hex').slice(0, 12), ...t } : null;
}
// Only real pictures are served, whatever the app claims they are.
function kind(b) {
  const s = b.toString('latin1', 0, 12);
  return s.startsWith('\x89PNG') ? 'image/png' : s.startsWith('\xff\xd8\xff') ? 'image/jpeg' : s.startsWith('GIF8') ? 'image/gif' : s.startsWith('BM') ? 'image/bmp' : s.startsWith('RIFF') && s.endsWith('WEBP') ? 'image/webp' : null;
}

// Window titles tell the song, but not the position, the picture, or (except in Spotify) whether it is paused.
function fromTitles(windows, now = Date.now()) {
  for (const { app, title } of windows) {
    const t = clean(title, 300); let m;
    if (app === 'Spotify') { if (m = /^(.+?) - (.+)$/.exec(t)) return track({ app, artist: m[1], title: m[2], playing: true }, now); }
    else if (m = /^(.+) - VLC media player$/.exec(t)) return track({ app: 'VLC', title: m[1].replace(/\.[a-z0-9]{2,4}$/i, ''), playing: true }, now);
    else if (m = /^(?:\(\d+\+?\) )?(.+) - YouTube(?: Music)?(?: and \d+ more pages?)? [-\u2013\u2014] /.exec(t)) return track({ app: 'YouTube', title: m[1], playing: true }, now);
  }
  return null;
}

function createMusic({ titles, pick = w => w, reader }) {
  const art = new Map(); let pausedAt = 0;
  reader ||= createReader('media.ps1', { take(s, m) {
    let t = s ?? null;
    if ('track' in m) { const n = m.track && track({ ...m.track, app: appName(m.track.app) }, Date.now()); if (n) n.art = art.has(n.id); t = n; }
    if (typeof m.picture === 'string' && t) {
      const body = Buffer.from(m.picture, 'base64'), type = body.length <= MAX_ART && kind(body);
      if (type) { art.delete(t.id); art.set(t.id, { type, body }); if (art.size > 3) art.delete(art.keys().next().value); t = { ...t, art: true }; }
    }
    if (!m.beat) setImmediate(() => music.refresh(MEDIA));
    return t;
  } });
  const music = createSwitch({ id: 'music', name: 'Music', every: 5e3, staleAfter: 20e3, timeout: 10e3, cool: 5e3, maxCool: 300e3, good: v => v === null || !!v.title,
    note: (state, via) => state === 'on' && !music.value() ? 'Nothing is playing.' : state === 'backup' ? 'Only window titles can be read, so there is no picture or position.' : '',
    onChange: v => { pausedAt = v && !v.playing ? pausedAt || Date.now() : 0; },
    ways: pick([{ name: MEDIA, get: s => reader.latest(s) }, { name: 'Window titles', get: async s => fromTitles(await titles.latest(s)) }]) });
  return { ...music, art: id => art.get(id),
    view(now) {
      // A song left paused for long is not "now playing" any more.
      const v = music.value(); if (!v || pausedAt && now - pausedAt > FORGET) return null;
      const { got, ...t } = v;
      return { ...t, pos: t.playing && t.pos !== null ? Math.min(t.dur, t.pos + Math.max(0, now - got)) : t.pos, via: music.status().via };
    } };
}
module.exports = { createMusic, fromTitles, appName, kind };
