// The song list: getting songs ready, your own files, what to play now, and what one song sounds like.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), createSongs = require('./songs.js'), tunes = require('./tunes.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-bot-songs-')), kept = path.join(dir, 'kept'), folder = path.join(dir, 'mine'), file = path.join(dir, 's.json'), at = (day, h, m = 0) => +new Date(2026, 11, day, h, m);
const trouble = why => Object.assign(new Error(why), { why });
(async () => {
  let asked = [], answer = {}; const get = async (s, out, f) => { asked.push(s.name); const a = answer[s.name]; if (a instanceof Error) throw a; fs.writeFileSync(out + '.m4a', f || 'web'); return { title: s.name, artist: 'Band', dur: 1000, kind: 'medium', art: false, ...a }; };
  const make = () => createSongs(file, { dir: kept, folder, get }), T = at(22, 10); let s = make();
  s.add('One\nTwo\nThree', T); answer = { One: { kind: 'soft' }, Two: trouble('failed'), Three: { kind: 'hard' } }; for (let i = 0; i < 5; i++) await s.tick(T);
  assert.deepEqual(s.view().map(x => x.state), ['ready', 'failed', 'ready']); assert.deepEqual(asked, ['One', 'Two', 'Three']); const [one, two, three] = s.view().map(x => x.id);
  assert(s.part(one, 'audio')); assert.equal(s.part(two, 'audio'), null); for (const x of ['../s', '__proto__', null]) { assert.equal(s.part(x, 'audio'), null); assert.equal(s.part(one, x), null); } console.log('ok songs get ready one by one, and only ready ones play');
  assert(s.kind(three, 'medium')); assert(!s.kind(three, 'loud')); assert(!s.heard(two, T)); assert.equal(s.pick({ kind: 'hard' }, T), null); assert.equal(s.pick({ kind: 'soft' }, T), one); s.kind(three, 'hard');
  for (const d of [18, 19, 20]) { s.heard(one, at(d, 22, 40)); s.heard(three, at(d, 7, 10)); } s.heard(three, at(21, 7)); s.heard(three, at(21, 7, 30));
  assert.equal(s.pick({}, at(22, 23, 30)), one); assert.equal(s.pick({}, at(22, 0, 5)), one, 'the clock goes round midnight'); assert.equal(s.pick({}, at(22, 7, 20)), three); assert.equal(s.pick({ avoid: [three] }, at(22, 7, 20)), one); assert(s.pick({ avoid: [one, three] }, T)); assert.equal(s.pick({ kind: 'soft', avoid: [one] }, T), one, 'the only one plays again'); console.log('ok what to play depends on the time of day');
  // YouTube says no: it is asked once, then left alone for hours. A tap asks again.
  s.add('Four\nFive', T); answer.Four = trouble('youtube'); asked = []; for (let i = 0; i < 4; i++) await s.tick(Date.now()); assert.deepEqual(asked, ['Four']); assert.deepEqual(s.view().slice(3).map(x => [x.state, x.why]), [['waiting', 'youtube'], ['waiting', 'youtube']]);
  // Your own files: a half-copied one waits, a known name fills its song, a removed one stays away and is never deleted.
  fs.mkdirSync(folder); fs.writeFileSync(path.join(folder, 'Band - Four.mp3'), 'x'); fs.writeFileSync(path.join(folder, 'New song.flac'), 'y'); fs.writeFileSync(path.join(folder, 'notes.txt'), 'z'); delete answer.Four; for (let i = 0; i < 5; i++) await s.tick(Date.now());
  assert.deepEqual(s.view().map(x => [x.name, x.state]), [['One', 'ready'], ['Two', 'failed'], ['Three', 'ready'], ['Four', 'ready'], ['Five', 'waiting'], ['New song', 'ready']]);
  const own = s.view()[5]; assert(s.remove(own.id)); for (let i = 0; i < 3; i++) await s.tick(Date.now()); assert.equal(s.view().length, 5); assert(fs.existsSync(path.join(folder, 'New song.flac'))); assert(s.restore(own, 5)); assert.equal(s.view()[5].state, 'ready');
  for (const id of ['../../x', 'a/b', 5]) assert(!s.restore({ id, name: 'x' }, 0)); console.log('ok your own files join the list, and nothing leaves its folder');
  s.remove(one); s = make(); assert.equal(s.view().length, 5); assert(!fs.existsSync(path.join(kept, one + '.m4a'))); assert.equal(s.view()[0].state, 'waiting', 'a new start tries again'); assert.equal(s.pick({}, at(22, 7)), three, 'what you heard is remembered'); console.log('ok a restart keeps the songs and clears what you removed');
  // What a song sounds like.
  const sound = f => Int16Array.from({ length: tunes.RATE * 12 }, (_, i) => Math.max(-1, Math.min(1, f(i / tunes.RATE))) * 32767), S = (f, t) => Math.sin(2 * Math.PI * f * t); let n = 1; const noise = () => (n = n * 16807 % 2147483647) / 1073741823 - 1;
  const calm = await tunes.listen(sound(t => .06 * (S(220, t) + S(330, t)))), wild = await tunes.listen(sound(t => { const p = t % .5; return .7 * Math.exp(-p * 18) * S(60, p) + .3 * Math.sign(S(110, t)) + .25 * noise(); }));
  assert.equal(tunes.kindOf(calm), 'soft'); assert.equal(tunes.kindOf(wild), 'hard'); assert(wild.beats.some(b => b && Math.abs(b[0] - 120) < 2)); assert.equal(calm.bars.length, Math.ceil(tunes.RATE * 12 / 551) * tunes.BARS); assert.match(wild.bars, /^[0-9a-z]+$/);
  const quiet = await tunes.listen(new Int16Array(tunes.RATE * 3)); assert.match(quiet.bars, /^0+$/); assert.equal(tunes.kindOf(quiet), 'soft');
  assert.equal(tunes.tidy('Naatu Naatu (Official Video) | RRR | 4K'), 'Naatu Naatu'); assert.equal(tunes.tidy('Song [Lyrical Video]'), 'Song'); assert.equal(tunes.tidy('(Official Video)'), '(Official Video)'); console.log('ok soft and hard, the beat, and short names');
})().then(() => console.log('ALL PASSED'), e => { console.error('FAILED', e); process.exitCode = 1; }).finally(() => fs.rmSync(dir, { recursive: true, force: true }));
