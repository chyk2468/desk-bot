// Plays your songs through the laptop's speakers with ffplay (it comes with ffmpeg). The phone and the laptop window only tell it what to do.
const { spawn } = require('child_process');
// Starts one song at a second. heard(seconds) comes many times a second, ended(ok, missing) once.
function speaker(file, from, heard, ended) {
  const p = spawn('ffplay', ['-nodisp', '-autoexit', '-loglevel', 'quiet', '-stats', '-ss', String(from), file], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  p.stderr.setEncoding('utf8').on('data', d => { const all = [...d.matchAll(/(\d+\.\d+) +(?:[AMV]-|[AMV]{1,2}:)/g)]; if (all.length) heard(+all.at(-1)[1]); });
  let over = false; const end = (...a) => { if (!over) { over = true; ended(...a); } }; p.on('error', e => end(false, e.code === 'ENOENT')); p.on('exit', code => end(code === 0));
  return () => { over = true; p.kill(); };
}
module.exports = function createJukebox({ songs, start = speaker, hush = () => {}, clock = Date.now }) {
  let id = '', stop = null, at = 0, seen = 0, counted = false, sounding = false, mix = '', past = [], turn = 0, begun = 0, problem = '';
  const song = () => id && songs.view().find(s => s.id === id && s.state === 'ready'), pos = () => stop && sounding ? at + Math.min(5, (clock() - seen) / 1000) : at;
  const halt = () => { if (stop) { at = pos(); stop(); stop = null; } };
  function run(from) {
    const part = songs.part(id, 'audio'), me = ++turn; if (!part) return false; if (!stop) hush(); else stop(); at = from; begun = clock(); sounding = false; problem = '';
    stop = start(part.file, from, s => { if (me !== begunBy) return; at = s; seen = clock(); if (!sounding) { sounding = true; turn++; } if (!counted && s > 30) { counted = true; songs.heard(id, clock()); } }, (ok, missing) => {
      if (me !== begunBy) return; const early = clock() - begun < 2000; stop = null; turn++; if (missing) problem = 'tools'; if (!ok || early) return; // A song that cannot play must not start a race through the list.
      if (!counted) songs.heard(id, clock()); if (!go(songs.pick({ kind: mix, avoid: past }, clock()))) at = 0; });
    begunBy = me; return true;
  }
  let begunBy = 0;
  function go(next, remember = true) { if (!next || !songs.part(next, 'audio')) return false; id = next; counted = false; if (remember && past.at(-1) !== next) past = [...past, next].slice(-40); return run(0); }
  // Leaving a song in its first half minute says it did not fit now.
  const left = () => { if (stop && !counted && pos() < 30) songs.skipped(id, clock()); };
  const acts = {
    mix: b => { const kind = typeof b.kind === 'string' ? b.kind : '', next = songs.pick({ kind, avoid: past }, clock()); if (!next) return false; mix = kind; return go(next); },
    play: b => b.id === id && song() ? acts[stop ? 'pause' : 'resume']() : (mix = '', go(b.id)),
    pause: () => { if (!stop) return false; halt(); turn++; return true; },
    resume: () => !stop && !!song() && run(at),
    next: () => { left(); return go(songs.pick({ kind: mix, avoid: past }, clock())); },
    back: () => { if (!song()) return false; if (pos() > 4 || past.length < 2) return run(0); past.pop(); return go(past.at(-1), false); },
    seek: b => { const s = song(); if (!s || !Number.isFinite(b.to)) return false; const to = Math.max(0, Math.min(s.dur / 1000 - 1, b.to)); if (stop) return run(to); at = to; turn++; return true; },
  };
  return {
    does: did => Object.hasOwn(acts, did), act: b => acts[b.did](b), key: () => turn, halt,
    view() { const s = song(); if (!s) { if (stop) halt(); return problem ? { problem } : null; } return { id, title: s.name, artist: s.artist, art: s.art, dur: s.dur, kind: s.kind, bpm: s.bpm, pos: Math.round(pos() * 1000), playing: !!stop, loading: !!stop && !sounding, mix, problem }; },
  };
};
module.exports.speaker = speaker;
