// Weather without keys, in one shape whoever answers. Only a city name or coordinates rounded to 0.1 ever leave the laptop.
const net = require('./net.js'), clean = require('./clean.js'), createSwitch = require('../switch.js');
const HOUR = 3600e3, DAY = 24 * HOUR, KEEP = 30;
const num = v => { const n = typeof v === 'string' && v.trim() ? +v : v; return typeof n === 'number' && Number.isFinite(n) ? n : null; };
const round = v => num(v) === null ? null : Math.round(num(v)), tenth = v => Math.round(v * 10) / 10;

// Each service has its own weather numbers or words.
const wmo = c => c === null ? 'clouds' : c <= 1 ? 'clear' : c <= 3 ? 'clouds' : c === 45 || c === 48 ? 'fog' : c >= 95 ? 'storm' : c >= 71 && c <= 77 || c === 85 || c === 86 ? 'snow' : c >= 51 ? 'rain' : 'clouds';
const FOG = [143, 149, 248, 260], STORM = [200, 386, 389, 392, 395], SNOW = [179, 182, 227, 230, 317, 320, 323, 326, 329, 332, 335, 338, 350, 362, 365, 368, 371, 374, 377];
const wwo = c => c === 113 ? 'clear' : FOG.includes(c) ? 'fog' : STORM.includes(c) ? 'storm' : SNOW.includes(c) ? 'snow' : c >= 176 ? 'rain' : 'clouds';
const met = s => /thunder/.test(s) ? 'storm' : /snow|sleet/.test(s) ? 'snow' : /rain/.test(s) ? 'rain' : /fog/.test(s) ? 'fog' : /^(clearsky|fair)/.test(s) ? 'clear' : 'clouds';

// Sunrise and sunset of the day around `now`, from the usual sunrise equation (good to a few minutes).
function sun(lat, lon, now) {
  const r = Math.PI / 180, j = now / DAY + 2440587.5 - 2451545, t = Math.round(j + lon / 360) - lon / 360, M = (357.5291 + 0.98560028 * t) * r;
  const L = M + (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M) + 282.9372) * r, noon = t + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const d = Math.asin(Math.sin(L) * Math.sin(23.4397 * r)), w = Math.acos((Math.sin(-0.833 * r) - Math.sin(lat * r) * Math.sin(d)) / (Math.cos(lat * r) * Math.cos(d))) / r / 360;
  const ms = x => Number.isFinite(x) ? Math.round((x + 2451545 - 2440587.5) * DAY) : null;
  return { sunrise: ms(noon - w), sunset: ms(noon + w) };
}

function fromOpenMeteo(j, now) {
  const c = j.current, h = j.hourly, d = j.daily, ms = v => num(v) === null ? null : v * 1000;
  return { temp: round(c.temperature_2m), feels: round(c.apparent_temperature), hi: round(d.temperature_2m_max[0]), lo: round(d.temperature_2m_min[0]), code: wmo(num(c.weather_code)), sunrise: ms(d.sunrise[0]), sunset: ms(d.sunset[0]),
    hours: h.time.map((t, i) => ({ t: t * 1000, temp: round(h.temperature_2m[i]), code: wmo(num(h.weather_code[i])), rain: round(h.precipitation_probability?.[i]) })).filter(x => x.t > now - HOUR && x.temp !== null).slice(0, KEEP) };
}
// wttr.in talks in the city's own clock, without naming its zone, and in steps of 3 hours. Its sunrise against the real one gives the zone.
function fromWttr(j, now, place) {
  const c = j.current_condition[0], light = sun(place.lat, place.lon, now), m = /^(\d+):(\d+) ([AP])M$/.exec(j.weather[0].astronomy[0].sunrise);
  const rise = (m[1] % 12 + (m[3] === 'P' ? 12 : 0)) * HOUR + m[2] * 60e3, gap = Math.round((rise - light.sunrise % DAY) / 900e3) * 900e3, off = (gap + 10 * HOUR + DAY) % DAY - 10 * HOUR;
  const steps = j.weather.flatMap(d => d.hourly.map(h => ({ t: Date.parse(`${d.date}T00:00Z`) + h.time / 100 * HOUR - off, temp: num(h.tempC), code: wwo(num(h.weatherCode)), rain: round(h.chanceofrain) }))), hours = [];
  steps.forEach((a, i) => { const b = steps[i + 1] || a; for (let k = 0; k < 3; k++) hours.push({ ...a, t: a.t + k * HOUR, temp: Math.round(a.temp + (b.temp - a.temp) * k / 3) }); });
  const today = new Date(now + off).toISOString().slice(0, 10), d = j.weather.find(x => x.date === today) || j.weather[0];
  return { temp: round(c.temp_C), feels: round(c.FeelsLikeC), hi: round(d.maxtempC), lo: round(d.mintempC), code: wwo(num(c.weatherCode)), ...light, hours: hours.filter(x => x.t > now - HOUR).slice(0, KEEP) };
}
// MET Norway gives no chance of rain for most of the world, so `rain` is null there and the symbol decides.
function fromMet(j, now, place) {
  const list = j.properties.timeseries.map(x => ({ t: Date.parse(x.time), d: x.data.instant.details, next: x.data.next_1_hours || x.data.next_6_hours })).filter(x => x.t > now - HOUR && x.next);
  const c = list[0].d, T = c.air_temperature, day = list.filter(x => x.t < now + DAY).map(x => x.d.air_temperature);
  const damp = c.relative_humidity / 100 * 6.105 * Math.exp(17.27 * T / (237.7 + T));  // the Australian "feels like" formula
  return { temp: round(T), feels: round(T + 0.33 * damp - 0.7 * c.wind_speed - 4) ?? round(T), hi: round(Math.max(...day)), lo: round(Math.min(...day)), code: met(list[0].next.summary.symbol_code), ...sun(place.lat, place.lon, now),
    hours: list.map(x => ({ t: x.t, temp: round(x.d.air_temperature), code: met(x.next.summary.symbol_code), rain: null })).slice(0, KEEP) };
}
const good = w => !!w && num(w.temp) !== null && Math.abs(w.temp) < 70 && Array.isArray(w.hours) && w.hours.length > 0 && w.hours.every(h => num(h.t) !== null && num(h.temp) !== null);

function spot(city, lat, lon, guess = false) {
  lat = num(lat); lon = num(lon); city = clean(city, 40);
  return city && lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { city, lat: tenth(lat), lon: tenth(lon), guess } : undefined;
}
// "Hyderabad, Telangana": the part after the comma picks between places with the same name.
function fromGeocoder(j, typed) {
  const [, ...hints] = typed.toLowerCase().split(',').map(s => s.trim()).filter(Boolean), all = j.results || [];
  const p = all.find(r => hints.length && hints.every(h => [r.country, r.country_code, r.admin1, r.admin2].some(x => String(x || '').toLowerCase() === h))) || all[0];
  return spot(p?.name, p?.latitude, p?.longitude);
}
// What the screen gets. Hours already gone are dropped, so an old answer stays true for as long as it can.
function view(w, now) {
  if (!w) return null;
  const hours = w.hours.filter(h => h.t > now).slice(0, 12), wet = hours.find(h => h.rain === null ? ['rain', 'storm'].includes(h.code) : h.rain >= 50 && h.code !== 'snow');
  const hour = new Date(now).getHours(), isDay = w.sunrise && w.sunset ? (((now - w.sunrise) % DAY) + DAY) % DAY < w.sunset - w.sunrise : hour >= 6 && hour < 18;
  return { city: w.city, temp: w.temp, feels: w.feels, hi: w.hi, lo: w.lo, code: w.code, isDay, sunrise: w.sunrise, sunset: w.sunset, rainAt: wet ? wet.t : null, hours, via: w.via, at: w.at };
}

// where: a reader that says the laptop's own place, already rounded. A city typed in About me still comes first.
function createWeather({ city, where = null, pick = w => w }) {
  const typed = () => String(city() || '').trim(), enc = encodeURIComponent, names = {};
  async function here(s) {
    const { lat, lon } = await where.latest(s), at = `${lat},${lon}`;
    try { names[at] ||= clean((await net.json(`https://wttr.in/${at}?format=j1`, s)).nearest_area[0].areaName[0].value, 40); } catch {}
    const p = spot(names[at] || 'Near you', lat, lon); return p && { ...p, here: true };
  }
  const place = createSwitch({ id: 'place', name: 'Place', every: HOUR, staleAfter: Infinity, timeout: 20e3, good: p => !!p, onChange: () => weather.reset(), ways: pick([
    { name: 'Open-Meteo places', when: typed, get: async s => fromGeocoder(await net.json(`https://geocoding-api.open-meteo.com/v1/search?count=10&language=en&name=${enc(typed().split(',')[0].trim())}`, s), typed()) },
    { name: 'wttr.in places', when: typed, get: async s => { const a = (await net.json(`https://wttr.in/${enc(typed())}?format=j1`, s)).nearest_area[0]; return spot(typed(), a.latitude, a.longitude); } },
    { name: 'Windows location', when: () => !!where, get: here },
    { name: 'ipwho.is', get: async s => { const p = await net.json('https://ipwho.is/', s); return spot(p.city, p.latitude, p.longitude, true); } },
    { name: 'GeoJS', get: async s => { const p = await net.json('https://get.geojs.io/v1/ip/geo.json', s); return spot(p.city, p.latitude, p.longitude, true); } },
  ]) });
  const way = (name, url, shape) => ({ name, when: () => !!place.value(), async get(s) { const p = place.value(), j = await net.json(url(p), s), now = Date.now(); return { city: p.city, ...shape(j, now, p), via: name, at: now }; } });
  const weather = createSwitch({ id: 'weather', name: 'Weather', every: 900e3, staleAfter: 6 * HOUR, timeout: 12e3, good,
    setup: () => place.ran() && !place.value() && !typed() ? 'Add your city in About me.' : '',
    note: state => { const p = place.value(); if (typed() && p?.here) return `"${typed()}" was not found, so this is for where the laptop is.`; return ['on', 'backup'].includes(state) && p?.guess ? `${p.city} is a guess from your internet connection. ${typed() ? `"${typed()}" was not found.` : 'You can change it in About me.'}` : ''; },
    ways: pick([
      way('Open-Meteo', p => `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&current=temperature_2m,apparent_temperature,weather_code&hourly=temperature_2m,weather_code,precipitation_probability&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&timeformat=unixtime&timezone=auto&forecast_days=3`, fromOpenMeteo),
      way('wttr.in', p => `https://wttr.in/${p.lat},${p.lon}?format=j1`, fromWttr),
      way('MET Norway', p => `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${p.lat}&lon=${p.lon}`, fromMet),
    ]) });
  let was = typed();
  return { ...weather, start() { place.start(); weather.start(); }, view: now => view(weather.value(), now),
    cityChanged() { if (typed() === was) return; was = typed(); place.reset(); weather.reset(); } };
}
module.exports = { createWeather, fromOpenMeteo, fromWttr, fromMet, fromGeocoder, spot, good, view, sun };
