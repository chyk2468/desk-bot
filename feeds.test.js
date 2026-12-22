// Run: node feeds.test.js   Uses saved answers (feeds/samples.json) and a pretend internet. Never goes online and starts no reader.
Object.defineProperty(process, 'platform', { value: 'win32' }); process.env.TZ = 'Asia/Kolkata'; // the same on every computer
const assert = require('assert'), { EventEmitter } = require('events'), S = require('./feeds/samples.json');
const W = require('./feeds/weather.js'), N = require('./feeds/news.js'), M = require('./feeds/music.js'), C = require('./feeds/chats.js'), createReader = require('./feeds/reader.js'), createFeeds = require('./feeds/index.js');
const ok = what => console.log('ok', what), wait = ms => new Promise(r => setTimeout(r, ms)), H = 3600e3, copy = x => structuredClone(x), quiet = console.error; console.error = () => {};
const bad = f => { let v; try { v = f(); } catch { return true; } return !W.good(v); };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
// A pretend PowerShell script: say() prints a line.
function script() { const p = new EventEmitter(); p.stdout = new EventEmitter(); p.stderr = new EventEmitter(); p.stdout.setEncoding = () => p.stdout; p.kill = () => setImmediate(() => p.emit('close')); p.say = o => p.stdout.emit('data', JSON.stringify(o) + '\n'); return p; }

(async () => {
  const day = 24 * H, shapes = { 'Open-Meteo': j => W.fromOpenMeteo(j, S.now), 'wttr.in': j => W.fromWttr(j, S.now, S.place), 'MET Norway': j => W.fromMet(j, S.now, S.place) };
  const given = { 'Open-Meteo': S.openMeteo, 'wttr.in': S.wttr, 'MET Norway': S.met }, all = {};
  for (const [name, f] of Object.entries(shapes)) {
    const w = all[name] = f(copy(given[name])); assert(W.good(w), name);
    const v = W.view({ city: 'X', via: name, at: S.now, ...w }, S.now);
    assert.deepEqual(Object.keys(v), ['city', 'temp', 'feels', 'hi', 'lo', 'code', 'isDay', 'sunrise', 'sunset', 'rainAt', 'hours', 'via', 'at']);
    assert.equal(v.hours.length, 12); v.hours.forEach((h, i) => { assert.deepEqual(Object.keys(h), ['t', 'temp', 'code', 'rain']); assert(h.t > S.now && h.t <= S.now + 13 * H && (!i || h.t - v.hours[i - 1].t === H)); });
    assert(v.lo <= v.hi && v.isDay === false && v.sunrise > S.now);
    for (const junk of [null, {}, [], '<html>', { error: true, reason: 'x' }]) assert(bad(() => f(junk)), `${name} junk`);
  }
  for (const k of ['Open-Meteo', 'wttr.in', 'MET Norway']) assert(Math.abs(all[k].sunrise - all['Open-Meteo'].sunrise) < 5 * 60e3 && Math.abs(all[k].sunset - all['Open-Meteo'].sunset) < 5 * 60e3 && Math.abs(all[k].temp - all['Open-Meteo'].temp) <= 4, k);
  ok('three weather services give the same shape, and nearly the same weather; broken answers are refused');
  let j = copy(S.openMeteo); j.current.temperature_2m = null; assert(bad(() => shapes['Open-Meteo'](j))); j = copy(S.openMeteo); j.current.temperature_2m = '<b>'; assert(bad(() => shapes['Open-Meteo'](j))); j = copy(S.openMeteo); j.hourly.time = []; assert(bad(() => shapes['Open-Meteo'](j))); j = copy(S.met); j.properties.timeseries = []; assert(bad(() => shapes['MET Norway'](j))); j = copy(S.wttr); j.weather = []; assert(bad(() => shapes['wttr.in'](j)));
  ok('empty or half-filled weather is refused');
  const w = { city: 'X', temp: 1, code: 'clear', sunrise: S.now - 2 * H, sunset: S.now + 9 * H, hours: Array.from({ length: 20 }, (_, i) => ({ t: S.now + i * H, temp: 1, code: 'clouds', rain: i === 5 ? 60 : 10 })) };
  assert.equal(W.view(w, S.now).rainAt, S.now + 5 * H); assert.equal(W.view(w, S.now + 5 * H).rainAt, null); assert.equal(W.view(w, S.now + 5 * H).hours[0].t, S.now + 6 * H);
  assert.equal(W.view(w, S.now).isDay, true); assert.equal(W.view(w, S.now + 10 * H).isDay, false); assert.equal(W.view(w, S.now + day).isDay, true);
  w.hours = w.hours.map((h, i) => ({ ...h, rain: null, code: i === 3 ? 'rain' : 'clouds' })); assert.equal(W.view(w, S.now).rainAt, S.now + 3 * H); assert.equal(W.view(null, 1), null);
  ok('rain time, day or night, and past hours are worked out at the moment of showing');
  assert.deepEqual(W.fromGeocoder(S.geocoder, 'hyderabad'), { city: 'Hyderabad', lat: 17.4, lon: 78.5, guess: false }); assert.equal(W.fromGeocoder(S.geocoder, 'Hyderabad, Pakistan').lon, 68.4); assert.equal(W.fromGeocoder({}, 'zzz'), undefined); assert.equal(W.spot('X', 'abc', 1), undefined); assert.equal(W.spot('X', 91, 1), undefined);
  ok('a city becomes one place, rounded to 0.1');

  // The whole weather source against a pretend internet, taking servers away one at a time.
  const asked = []; let down = [], city = '';
  const reply = { 'geocoding-api.open-meteo.com': () => S.geocoder, 'api.open-meteo.com': () => S.openMeteo, 'wttr.in': () => S.wttr, 'api.met.no': () => S.met, 'ipwho.is': () => ({ city: 'Guessville', latitude: 17.44, longitude: 78.46 }), 'get.geojs.io': () => ({ city: 'Geotown', latitude: '17.44', longitude: '78.46' }) };
  const realFetch = globalThis.fetch, realNow = Date.now;
  globalThis.fetch = async (url, o) => { const h = new URL(url).host; asked.push(url); assert.deepEqual(Object.keys(o.headers), ['User-Agent']); if (!reply[h] || down.includes(h)) throw new Error('fetch failed'); return new Response(JSON.stringify(reply[h]())); };
  Date.now = () => S.now + 1000;
  const run = async (where, gone) => { city = where; down = gone; asked.length = 0; const x = W.createWeather({ city: () => city }); x.start(); await wait(60); x.stop(); return { s: x.status(), v: x.view(S.now), x }; };
  let r = await run('Hyderabad', []); assert.deepEqual([r.s.state, r.v.via, r.v.city, r.s.note], ['on', 'Open-Meteo', 'Hyderabad', '']); assert(asked[1].includes('latitude=17.4&longitude=78.5&'));
  r = await run('Hyderabad', ['api.open-meteo.com']); assert.deepEqual([r.s.state, r.v.via], ['backup', 'wttr.in']);
  r = await run('Hyderabad', ['api.open-meteo.com', 'wttr.in']); assert.deepEqual([r.s.state, r.v.via], ['backup', 'MET Norway']);
  r = await run('Hyderabad', ['geocoding-api.open-meteo.com']); assert.equal(r.s.state, 'on'); assert.equal(r.v.city, 'Hyderabad');
  r = await run('', []); assert.match(r.s.note, /Guessville is a guess/); assert.equal(r.v.city, 'Guessville');
  r = await run('', ['ipwho.is']); assert.equal(r.v.city, 'Geotown');
  r = await run('', ['ipwho.is', 'get.geojs.io']); assert.deepEqual([r.s.state, r.s.note, r.v], ['setup', 'Add your city in About me.', null]);
  r = await run('Hyderabad', Object.keys(reply)); assert.equal(r.s.state, 'off'); ok('weather falls back service by service; asks for a city only when it has none');
  const at = async (where, typed, gone = []) => { city = typed; down = gone; asked.length = 0; const x = W.createWeather({ city: () => city, where: { latest: where } }); x.start(); await wait(60); x.stop(); return { s: x.status(), v: x.view(S.now) }; }, laptop = async () => ({ lat: 12.8, lon: 80.2 });
  r = await at(laptop, ''); assert.deepEqual([r.v.city, r.s.note], [S.wttr.nearest_area[0].areaName[0].value, '']); assert(asked[0].includes('wttr.in/12.8,80.2?') && asked[1].includes('latitude=12.8&longitude=80.2&') && asked.length === 2);
  r = await at(laptop, '', ['wttr.in']); assert.deepEqual([r.v.city, r.s.state], ['Near you', 'on']);
  r = await at(laptop, 'Hyderabad'); assert.equal(r.v.city, 'Hyderabad');
  r = await at(laptop, 'Zzz', ['geocoding-api.open-meteo.com', 'wttr.in']); assert.match(r.s.note, /"Zzz" was not found/);
  r = await at(async () => { throw new Error('the reader stopped'); }, ''); assert.equal(r.v.city, 'Guessville'); ok("the laptop's own place comes after a typed city and before the internet guess");
  down = []; city = ''; const x = W.createWeather({ city: () => city }); x.start(); await wait(60); city = 'Hyderabad'; asked.length = 0; x.cityChanged(); assert.equal(x.view(S.now), null); await wait(60); assert.equal(x.view(S.now).city, 'Hyderabad'); assert.equal(asked.length, 2); x.cityChanged(); await wait(20); assert.equal(asked.length, 2); x.stop(); ok('a new city replaces the old weather at once');

  const rss = (...t) => `<?xml version="1.0"?><rss><channel><title>The paper itself</title>${t.map(x => `<item><title>${x}</title><link>https://x.example</link></item>`).join('')}</channel></rss>`;
  assert.deepEqual(N.parse(rss('Rain &amp; wind hit the coast', '<![CDATA[ Minister&#8217;s plan: &#x20B9;500 for all ]]>', '<![CDATA[<b>Bold</b> <img src=x onerror=alert(1)>headline here]]>'), 'P'), [{ title: 'Rain & wind hit the coast', source: 'P' }, { title: 'Minister\u2019s plan: \u20b9500 for all', source: 'P' }, { title: 'Bold headline here', source: 'P' }]);
  const many = N.parse(rss(...Array.from({ length: 9 }, (_, i) => `Headline number ${i} ${'x'.repeat(300)}`), 'a'), 'P'); assert.equal(many.length, 5); assert(many.every(n => n.title.length <= 140)); assert.equal(N.parse(rss('Same headline twice', 'Same headline twice'), 'P').length, 1);
  assert.equal(N.parse(rss('Hidden \u202etxet\u0007 &#0; &#x110000; here'), 'P')[0].title, 'Hidden txet here');
  for (const junk of ['', '<html>blocked</html>', '<rss><channel></channel></rss>', '<item><title>no end', null, undefined, '<item>'.repeat(3e5)]) { const t = performance.now(); assert.deepEqual(N.parse(junk, 'P'), []); assert(performance.now() - t < 500); }
  Date.now = realNow; const sent = { 'www.thehindu.com': rss('A headline from The Hindu'), 'timesofindia.indiatimes.com': rss('A headline from the Times'), 'feeds.bbci.co.uk': rss('A headline from the BBC') };
  globalThis.fetch = async url => { const b = sent[new URL(url).host]; if (b === undefined) throw new Error('fetch failed'); return new Response(b); };
  for (const [host, name] of [['www.thehindu.com', 'The Hindu'], ['timesofindia.indiatimes.com', 'Times of India'], ['feeds.bbci.co.uk', 'BBC News']]) { const n = N.createNews(); n.start(); await wait(20); n.stop(); assert.equal(n.status().via, name); assert.equal(n.value()[0].source, name); sent[host] = '<html>'; }
  ok('news: three papers, plain short text, broken feeds move on to the next');
  globalThis.fetch = async () => new Response('x'.repeat(3e6)); await assert.rejects(require('./feeds/net.js').text('https://x.example'), /too big/); globalThis.fetch = async () => new Response('', { status: 429 }); await assert.rejects(require('./feeds/net.js').text('https://x.example'), /429/); globalThis.fetch = () => { throw new Error('a test went online'); };
  ok('huge answers and refusals are failures');

  const T = (title, app = '') => M.fromTitles([{ app, title }], 5);
  assert.deepEqual([T('Asha - Monsoon - Live', 'Spotify').artist, T('Asha - Monsoon - Live', 'Spotify').title], ['Asha', 'Monsoon - Live']); assert.equal(T('Spotify Premium', 'Spotify'), null);
  for (const t of ['Song A - YouTube - Google Chrome', '(12) Song A - YouTube - Google Chrome', 'Song A - YouTube and 3 more pages - Personal - Microsoft\u200b Edge', 'Song A - YouTube \u2014 Mozilla Firefox', 'Song A - YouTube Music - Google Chrome']) assert.deepEqual([T(t)?.title, T(t)?.app, T(t)?.art, T(t)?.pos], ['Song A', 'YouTube', false, null], t);
  assert.equal(T('YouTube - Google Chrome'), null); assert.equal(T('film.mkv - VLC media player').title, 'film'); assert.equal(T('VLC media player'), null); assert.equal(M.fromTitles([]), null);
  assert.deepEqual(['Spotify.exe', 'SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify', 'Chrome', 'MSEdge', '308046B0AF4A39CB', 'C:\\x\\My Player.exe', ''].map(M.appName), ['Spotify', 'Spotify', 'Chrome', 'Edge', 'Firefox', 'My Player', 'Laptop']);
  assert.equal(M.kind(PNG), 'image/png'); assert.equal(M.kind(Buffer.from('<svg onload=x>....')), null); assert.equal(M.kind(Buffer.alloc(0)), null); ok('songs are read from window titles; only real pictures count as pictures');

  // Music and chats with pretend scripts in place of PowerShell.
  const cp = require('child_process'), made = []; cp.spawn = (_, args) => { const p = script(); p.file = args.at(-1).split(/[\\/]/).pop(); made.push(p); return p; };
  for (const k of Object.keys(require.cache)) if (/feeds[\\/][^\\/]*\.js$/.test(k)) delete require.cache[k];
  const of = f => made.filter(p => p.file === f).at(-1), gmail = { status: () => ({ state: 'expired' }), events: () => ({ state: 'error' }), okAt: () => ({ mail: 0, calendar: 0 }) };
  const F = require('./feeds/index.js')({ google: '127.0.0.1:1/google/connect', city: () => '', gmail, usage: { info: () => ({ at: realNow(), missing: false, failed: false }) }, claude: () => ({ at: realNow(), missing: false }), laptopAt: realNow }); F.start(true); await wait(20);
  const source = id => F.view(realNow()).sources.find(s => s.id === id);
  of('media.ps1').say({ track: null }); of('notify.ps1').say({ access: 'Allowed' }); await wait(20); assert.equal(F.view(realNow()).music, null); assert.deepEqual([source('music').state, source('music').note], ['on', 'Nothing is playing.']); assert.equal(source('chats').state, 'on'); assert(!of('titles.ps1'));
  let key = F.key(realNow()); of('media.ps1').say({ track: { app: 'Spotify.exe', title: 'Monsoon', artist: 'Asha', album: 'Rain', playing: true, pos: 1000, dur: 200000 } }); await wait(20); let m = F.view(realNow() + 5000).music;
  assert.deepEqual(Object.keys(m), ['id', 'title', 'artist', 'album', 'app', 'playing', 'pos', 'dur', 'art', 'via']); assert(m.pos >= 6000 && m.pos < 6200 && m.art === false && m.app === 'Spotify'); assert.notEqual(F.key(realNow()), key); assert.equal(F.music.art(m.id), undefined);
  key = F.key(realNow()); of('media.ps1').say({ picture: Buffer.from('<svg>not a picture</svg>').toString('base64') }); await wait(20); assert.equal(F.view(realNow()).music.art, false); of('media.ps1').say({ picture: PNG.toString('base64') }); await wait(20); assert.equal(F.view(realNow()).music.art, true); assert.deepEqual(F.music.art(m.id), { type: 'image/png', body: PNG }); assert.notEqual(F.key(realNow()), key);
  of('media.ps1').say({ track: { app: 'Spotify.exe', title: 'Monsoon', artist: 'Asha', album: 'Rain', playing: false, pos: 9000, dur: 200000 } }); await wait(20); assert.deepEqual([F.view(realNow() + 60e3).music.pos, F.view(realNow()).music.art], [9000, true]); assert.equal(F.view(realNow() + 11 * 60e3).music, null); ok('music: position moves on its own, picture arrives later, a long pause ends it, changes are told at once');
  of('media.ps1').emit('close'); F.music.refresh(); await wait(20); of('media.ps1').emit('close'); await wait(20); of('titles.ps1').say({ windows: [{ app: 'Spotify', title: 'Asha - Monsoon' }, { app: '', title: '(3) WhatsApp - Google Chrome' }] }); await wait(20); assert.deepEqual([source('music').state, F.view(realNow()).music.title, F.view(realNow()).music.via], ['backup', 'Monsoon', 'Window titles']); ok('music: window titles take over when the Windows reader dies');
  of('notify.ps1').say({ id: '7', from: 'Asha', text: 'hello' }); await wait(20); assert.deepEqual(F.chats.view().map(c => [c.id, c.from, c.text]), [['7', 'Asha', 'hello']]);
  of('notify.ps1').say({ access: 'Denied' }); F.chats.refresh(); await wait(20); let c = F.chats.view(); assert.deepEqual([source('chats').state, c[0].from, c[0].text, c[1].from], ['backup', 'WhatsApp', '3 unread messages', 'Asha']);
  const titles = async (...t) => { of('titles.ps1').say({ windows: t.map(title => ({ app: '', title })) }); await F.chats.refresh(); await wait(5); return F.chats.view()[0]; };
  assert.equal((await titles('(2) WhatsApp')).id, c[0].id); assert.notEqual((await titles('(4) WhatsApp')).id, c[0].id); assert.equal((await titles('WhatsApp')).id, '7'); await titles(); assert.equal(source('chats').state, 'setup');
  assert.equal(C.unread([{ title: '(99+) WhatsApp' }]), 99); assert.equal(C.unread([{ title: 'WhatsApp tips - Google Chrome' }]), null); assert.equal(C.unread([]), null); ok('chats: the unread number takes over, and the owner is told how to allow notifications');
  assert.match(source('mail').note, /expired.*127\.0\.0\.1:1\/google\/connect/); assert.equal(source('mail').state, 'setup'); assert.equal(source('calendar').state, 'setup'); assert.deepEqual(['limits', 'claude', 'laptop'].map(i => source(i).state), ['on', 'on', 'on']); ok('mail, calendar, limits, Claude and laptop report honestly');

  const count = made.length, quietOne = require('./feeds/index.js')({ google: '127.0.0.1:1/google/connect', city: () => '', gmail, usage: { info: () => ({}) }, claude: () => ({ missing: true }), laptopAt: () => 0 }); quietOne.start(false); await wait(20); const st = Object.fromEntries(quietOne.view(1).sources.map(s => [s.id, s])); assert.equal(made.length, count); assert.equal(st.weather.note, 'Not started.'); assert.equal(st.claude.state, 'setup'); assert.equal(st.laptop.state, 'off'); ok('test mode starts no reader and stays offline');
  globalThis.fetch = realFetch;
})().then(() => { console.log('ALL PASSED'); process.exit(); }, e => { console.error = quiet; console.error('FAILED', e); process.exit(1); });
