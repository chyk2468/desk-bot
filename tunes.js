// Gets one song from your list onto this laptop with yt-dlp, with its picture, and listens to it once: how high each bar stands, where the beat is, and what it feels like.
// yt-dlp and ffmpeg are not part of Desk Bot. Without them the list still works, only nothing is downloaded.
const fs = require('fs'), path = require('path'), { execFile, spawn } = require('child_process'), clean = require('./feeds/clean.js'), { hear, beat } = require('./beat.js');
const RATE = 11025, SIZE = 512, HOP = 551, FPS = RATE / HOP, EDGES = [40, 100, 200, 400, 800, 1500, 2600, 4000, 5500], BARS = EDGES.length - 1, LONGEST = 900, YOUTUBE = /^https:\/\/((www|m|music)\.)?(youtube\.com|youtu\.be)\//;

// Strengths of the low to high sounds in one short piece (a plain FFT, done in place).
const COS = Float64Array.from({ length: SIZE / 2 }, (_, i) => Math.cos(2 * Math.PI * i / SIZE)), SIN = Float64Array.from({ length: SIZE / 2 }, (_, i) => Math.sin(2 * Math.PI * i / SIZE)), HANN = Float64Array.from({ length: SIZE }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / SIZE));
const FLIP = Uint16Array.from({ length: SIZE }, (_, i) => parseInt(i.toString(2).padStart(9, '0').split('').reverse().join(''), 2));
const BINS = EDGES.map(f => Math.round(f * SIZE / RATE));
function bands(pcm, from) {
  const re = new Float64Array(SIZE), im = new Float64Array(SIZE); for (let i = 0; i < SIZE; i++) re[FLIP[i]] = (pcm[from + i] || 0) / 32768 * HANN[i];
  for (let n = 2; n <= SIZE; n *= 2) for (let i = 0; i < SIZE; i += n) for (let k = 0; k < n / 2; k++) {
    const a = i + k, b = a + n / 2, c = COS[k * SIZE / n], s = SIN[k * SIZE / n], x = re[b] * c + im[b] * s, y = im[b] * c - re[b] * s; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
  }
  return Array.from({ length: BARS }, (_, b) => { let e = 0; for (let i = BINS[b]; i < BINS[b + 1]; i++) e += re[i] ** 2 + im[i] ** 2; return Math.sqrt(e); });
}
const breath = () => new Promise(r => setImmediate(r)), top = (list, share) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * share)] || 0, mean = l => l.reduce((a, b) => a + b, 0) / (l.length || 1);

// pcm: the whole song, one channel, 11025 numbers a second. bars: one letter (0-9, a-z) for each bar, 20 times a second. beats: [speed, ms since the last beat] every 5 seconds.
async function listen(pcm) {
  const frames = [], loud = [], step = RATE / 50;
  for (let i = 0; i < pcm.length; i += HOP) { frames.push(bands(pcm, i)); if (frames.length % 200 === 0) await breath(); } // the robot keeps answering meanwhile
  for (let i = 0; i + step <= pcm.length; i += step) { let e = 0; for (let k = i | 0; k < (i + step | 0); k++) e += (pcm[k] / 32768) ** 2; loud.push(Math.sqrt(e / step)); }
  const full = Array.from({ length: BARS }, (_, b) => top(frames.map(f => f[b]), .97) || 1);
  const bars = frames.map(f => f.map((v, b) => Math.min(35, Math.round(35 * (v / full[b]) ** .65)).toString(36)).join('')).join('');
  const beats = []; for (let t = 5; t * 50 <= loud.length + 249; t += 5) { const b = beat(hear(null, loud.slice(Math.max(0, t * 50 - 400), t * 50), t * 1000), t * 1000); beats.push(b ? [b.bpm, b.ago] : null); await breath(); }
  return { bars, beats, sound: feelOf(frames, loud, beats) };
}
// Numbers that describe one song. They only mean something next to the other songs of the same list: see vibes().
function feelOf(frames, loud, beats) {
  const level = 20 * Math.log10(mean(loud) + 1e-6), sum = f => f.reduce((a, b) => a + b, 0), part = pick => mean(frames.map(f => sum(f) > .01 ? sum(pick(f)) / sum(f) : 0));
  const hits = mean(loud.map((v, i) => i < 3 ? 0 : Math.max(0, v - Math.max(loud[i - 1], loud[i - 2], loud[i - 3])))) / (mean(loud) + 1e-6);
  // Half and double speed are the same beat to a dancer, so every speed is brought between 80 and 160.
  const speeds = beats.filter(Boolean).map(b => { let v = b[0]; while (v < 80) v *= 2; while (v >= 160) v /= 2; return v; }), bpm = Math.round(top(speeds, .5)), steady = speeds.filter(v => Math.abs(v - bpm) < 3).length / (beats.length || 1);
  return Object.fromEntries(Object.entries({ level, bright: part(f => f.slice(5)), bass: part(f => f.slice(0, 2)), hits, bpm, steady }).map(([k, v]) => [k, Math.round(v * 1000) / 1000]));
}
const VIBES = ['chill', 'groove', 'bass', 'hype'];
// Which vibe each song has, by its place among your own songs: modern songs are all loud, so fixed limits would call every one of them the same.
function vibes(list) {
  const rank = k => { const all = list.map(s => s[k]); return list.map(s => all.length < 2 ? .5 : (all.filter(v => v < s[k]).length + (all.filter(v => v === s[k]).length - 1) / 2) / (all.length - 1)); }, R = Object.fromEntries(['level', 'bright', 'bass', 'hits', 'bpm', 'steady'].map(k => [k, rank(k)]));
  const push = list.map((_, i) => .35 * R.level[i] + .25 * R.bright[i] + .2 * R.bpm[i] + .2 * R.hits[i]), order = push.map(v => list.length < 2 ? .5 : push.filter(x => x < v).length / (list.length - 1));
  return list.map((_, i) => { const score = { hype: order[i], groove: .7 * R.steady[i] + .3 * R.hits[i], bass: R.bass[i], chill: 1 - order[i] }; return { kind: Object.keys(score).reduce((a, b) => score[b] > score[a] + 1e-9 ? b : a), energy: Math.round(order[i] * 100) }; });
}

const run = (file, args, timeout) => new Promise(done => execFile(file, args, { windowsHide: true, timeout, maxBuffer: 4e6, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }, (e, out, err) => done({ e, out: String(out), err: String(err) })));
const read = file => new Promise((ok, no) => {
  const p = spawn('ffmpeg', ['-v', 'error', '-i', file, '-t', String(LONGEST), '-ac', '1', '-ar', String(RATE), '-f', 's16le', '-'], { windowsHide: true }), parts = [];
  p.stdout.on('data', d => parts.push(d)); p.on('error', no); p.on('close', code => { const b = Buffer.concat(parts); code || b.length < RATE * 2 ? no(new Error('bad file')) : ok(new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~1)))); });
});
// Problems the owner can do something about. Everything else is "failed".
class Trouble extends Error { constructor(why) { super(why); this.why = why; } }
const check = r => { if (r.e?.code === 'ENOENT') throw new Trouble('tools'); };
// "Song (Official Video) | Film | 4K" becomes "Song".
const tidy = t => { const short = t.replace(/[([{][^)\]}]*\b(official|video|audio|lyric\w*|hd|4k|full|visuali[sz]er|remaster\w*)\b[^)\]}]*[)\]}]/gi, '').split(/\s[|｜]\s?|\s\/\/\s/)[0].replace(/\s+/g, ' ').trim(); return clean(short || t, 90); };

// Asks YouTube once, as yt-dlp does by itself. When YouTube refuses, that is its answer: nothing here tries to look like a person.
async function fromWeb(song, out) {
  if (song.link && !YOUTUBE.test(song.link)) throw new Trouble('link');
  const r = await run('yt-dlp', ['--no-warnings', '--no-playlist', '-f', 'bestaudio[ext=m4a]/bestaudio', '-x', '--audio-format', 'm4a', '--write-thumbnail', '--convert-thumbnails', 'jpg', '--match-filter', `duration<${LONGEST} & !is_live`, '--max-downloads', '1', '--max-filesize', '40M', '--no-simulate', '--force-overwrites',
    '--print', 'after_move:%(.{title,track,artist,channel})j', '-o', out + '.%(ext)s', '--', song.link || `ytsearch1:${song.name}`], 240e3); check(r);
  if (!fs.existsSync(out + '.m4a')) { if (/not a bot|HTTP Error (403|429)/i.test(r.err)) throw new Trouble('youtube'); if (/ffmpeg|ffprobe/i.test(r.err) && /not found|install/i.test(r.err)) throw new Trouble('tools'); console.error('songs:', r.err.trim().split('\n').at(-1).slice(0, 200)); throw new Trouble('failed'); }
  let v = {}; try { v = JSON.parse(r.out.trim().split('\n').at(-1)); } catch {}
  return { title: tidy(String(v.track || v.title || song.name)), artist: clean(String(v.artist || v.channel || '').replace(/ - Topic$/, ''), 60) };
}
// A file of your own, with the name, the artist and the picture that are inside it.
async function fromFile(file, out) {
  const r = await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vn', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out + '.m4a'], 120e3); check(r); if (r.e) throw new Trouble('file');
  await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-an', '-frames:v', '1', '-vf', "scale='min(720,iw)':-2", out + '.jpg'], 30e3); // many files have no picture
  const tags = (await run('ffmpeg', ['-v', 'error', '-i', file, '-f', 'ffmetadata', '-'], 15e3)).out, tag = k => new RegExp(`^${k}=(.*)$`, 'im').exec(tags)?.[1].replace(/\\(.)/g, '$1') || '';
  return { title: tidy(tag('title') || path.parse(file).name), artist: clean(tag('artist'), 60) };
}
async function keep(pcm, out) { const { sound, ...look } = await listen(pcm); fs.writeFileSync(out + '.json', JSON.stringify({ fps: FPS, ...look })); return sound; }
// Listens again to a song that is here already.
const again = async out => keep(await read(out + '.m4a'), out);
// Makes out.m4a, out.json and, when there is a picture, out.jpg.
async function get(song, out, file) {
  const about = await (file ? fromFile(file, out) : fromWeb(song, out)); let pcm; try { pcm = await read(out + '.m4a'); } catch (e) { throw new Trouble(e.code === 'ENOENT' ? 'tools' : 'file'); }
  return { ...about, dur: Math.round(pcm.length / RATE * 1000), sound: await keep(pcm, out), art: fs.existsSync(out + '.jpg') };
}
module.exports = { get, again, listen, read, tidy, vibes, VIBES, RATE, BARS };
