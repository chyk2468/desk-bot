// Your songs in one place, kept in data/songs.json. A song is a name, a link, or a file you put in the folder Music > Desk Bot.
// Each one is made ready once (tunes.js) and kept in data/music, so jukebox.js can play it. One that is not ready opens on YouTube instead.
const fs = require('fs'), path = require('path'), clean = require('./feeds/clean.js'), { VIBES, vibes } = require('./tunes.js');
const HOSTS = /^(www\.|m\.|music\.)?(youtube\.com|youtu\.be)$|^open\.spotify\.com$/, SOUND = /\.(mp3|m4a|aac|flac|wav|ogg|opus|wma)$/i, MAX = 300, HOUR = 3600e3, PARTS = { audio: ['.m4a', 'audio/mp4'], art: ['.jpg', 'image/jpeg'], bars: ['.json', 'application/json'] };
const linkOf = t => { try { const u = new URL(t); return u.protocol === 'https:' && !u.username && !u.port && HOSTS.test(u.hostname) ? u.href : ''; } catch { return ''; } };
const plain = t => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim(), okId = id => typeof id === 'string' && /^[\w-]{1,24}$/.test(id);
// Minutes between two times of the day, however many days apart.
const clockGap = (a, b) => { const m = t => new Date(t).getHours() * 60 + new Date(t).getMinutes(), d = Math.abs(m(a) - m(b)); return Math.min(d, 1440 - d); };

// dir: where the ready songs are kept. folder: where you put your own files. get: makes one ready (tests give their own).
module.exports = function createSongs(file, { dir = '', folder = '', get = require('./tunes.js').get, again = require('./tunes.js').again } = {}) {
  let d = []; try { const v = JSON.parse(fs.readFileSync(file, 'utf8')); if (Array.isArray(v)) d = v.filter(s => s && okId(s.id)); } catch {}
  let busy = '', turn = Date.now(), webRests = 0, seen = new Map(); const gone = new Map(), out = id => path.join(dir, id);
  const save = () => { turn++; if (file) try { fs.writeFileSync(file, JSON.stringify(d)); } catch (e) { console.error('songs:', e.message); } return true; }, find = id => d.find(s => s.id === id && !s.hidden), shown = () => d.filter(s => !s.hidden);
  // The vibe of each ready song: what you chose yourself, or its place among your other songs.
  let felt = new Map(), feltAt = 0;
  function feels() { if (feltAt !== turn) { const l = shown().filter(s => s.ready && s.sound), v = vibes(l.map(s => s.sound)); felt = new Map(l.map((s, i) => [s.id, { ...v[i], bpm: s.sound.bpm }])); feltAt = turn; } return felt; }
  const kindOf = s => s.mine || feels().get(s.id)?.kind || '';
  const fresh = (now, o) => { let n = d.length; while (d.some(s => s.id === `${now.toString(36)}-${n}`)) n++; d.push({ id: `${now.toString(36)}-${n}`, link: '', ...o }); return d.at(-1); };
  if (dir) { // A new start tries again what went wrong, and clears the files of songs you took off the list.
    fs.mkdirSync(dir, { recursive: true }); for (const s of d) { delete s.why; delete s.kind; if (s.ready && !fs.existsSync(out(s.id) + '.m4a')) delete s.ready; }
    for (const f of fs.readdirSync(dir)) if (!find(f.split('.')[0])) try { fs.unlinkSync(path.join(dir, f)); } catch {}
  }
  // New files in your folder join the list, or fill in the song with that name. A file still being copied waits for the next look.
  function look(now) {
    let names = []; try { names = fs.readdirSync(folder).filter(f => SOUND.test(f)); } catch { return; }
    for (const f of names) {
      let size = 0; try { size = fs.statSync(path.join(folder, f)).size; } catch { continue; }
      if (d.some(s => s.file === f) || shown().length >= MAX) continue; if (!size || seen.get(f) !== size) { seen.set(f, size); continue; }
      const name = clean(path.parse(f).name, 120) || 'Song', same = shown().find(s => !s.ready && !s.file && busy !== s.id && plain(s.name) && ` ${plain(name)} `.includes(` ${plain(s.name)} `));
      if (same) { same.file = f; delete same.why; } else fresh(now, { name, file: f }); save();
    }
  }
  const songs = {
    // What the pages see. state: ready, getting, waiting or failed (why: tools, link, youtube, file, failed).
    view: () => shown().map(({ id, name, link, title, artist, dur, art, ready, why, file, mine }) => ({ id, name: title || name, link, artist: artist || '', dur: dur || 0, kind: ready ? kindOf({ id, mine }) : '', bpm: ready && feels().get(id)?.bpm || 0, energy: ready && feels().get(id)?.energy || 0, art: !!art, own: !!file, state: ready ? 'ready' : busy === id ? 'getting' : why ? 'failed' : 'waiting', why: ready ? '' : why || (!file && webRests > Date.now() ? 'youtube' : '') })),
    key: () => turn,
    // Many at once: one song on each line.
    add(text, now) {
      const lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean), before = d.length;
      for (const l of lines) { const link = linkOf(l), name = clean(l.replace(/^(\d+[.)]|[-*•])\s+/, ''), 120); if (!name || /^https?:/i.test(l) && !link || shown().length >= MAX || shown().some(s => s.name.toLowerCase() === (link ? l : name).toLowerCase() || link && s.link === link)) continue; fresh(now, { name: link ? link.replace(/^https:\/\/(www\.)?/, '').slice(0, 60) : name, link }); }
      return d.length > before && save();
    },
    rename(id, text) { const s = find(id), name = clean(text, 120); if (!s || !name) return false; s.name = name; if (s.title) s.title = name; return save(); },
    // Your own file is never deleted: its song is only hidden, so it does not come back by itself.
    remove(id) { const s = find(id); if (!s) return false; gone.set(id, s); if (s.file) s.hidden = true; else d = d.filter(x => x !== s); return save(); },
    restore(s, i) {
      if (!s || !okId(s.id) || find(s.id) || shown().length >= MAX) return false; const old = gone.get(s.id), name = clean(s.name, 120); if (!name) return false;
      d = d.filter(x => x.id !== s.id); const { hidden, ...kept } = old || {}; d.splice(Number.isInteger(i) ? i : d.length, 0, { ...kept, id: s.id, name: old?.name || name, link: linkOf(s.link) }); return save();
    },
    kind(id, k) { const s = find(id); if (!s || !VIBES.includes(k)) return false; s.mine = k; return save(); },
    retry(id) { const s = find(id); if (!s || s.ready) return false; delete s.why; webRests = 0; return save(); },
    heard(id, now) { const s = find(id); if (!s?.ready) return false; s.plays = [...(s.plays || []), now].slice(-60); return save(); },
    skipped(id, now) { const s = find(id); if (!s?.ready) return false; s.skips = [...(s.skips || []), now].slice(-20); return save(); },
    // The song for you: what you usually play around this time comes first, then that vibe, then what you play most. Songs you skip come less often. avoid: what was just on.
    pick({ kind, avoid } = {}, now, rnd = Math.random) {
      let list = shown().filter(s => s.ready && (!VIBES.includes(kind) || kindOf(s) === kind)); if (!list.length) return null;
      const skip = (Array.isArray(avoid) ? avoid : []).slice(-Math.min(12, list.length - 1)); if (list.length > 1) list = list.filter(s => !skip.includes(s.id));
      const h = new Date(now).getHours(), late = h >= 22 || h < 6, near = s => (s.plays || []).filter(t => clockGap(t, now) <= 90).length, usual = {}; for (const s of shown()) if (s.ready) usual[kindOf(s)] = (usual[kindOf(s)] || 0) + near(s);
      const total = Object.values(usual).reduce((a, b) => a + b, 0) || 1, score = s => 5 * near(s) + (s.plays || []).length + 4 * (usual[kindOf(s)] || 0) / total - 3 * (s.skips || []).filter(t => now - t < 30 * 24 * HOUR).length + (late && kindOf(s) === 'chill' ? 2 : 0) + 2 * rnd();
      return list.map(s => [score(s), s.id]).sort((a, b) => b[0] - a[0])[0][1];
    },
    part(id, what) { const s = find(id), [end] = Object.hasOwn(PARTS, what) ? PARTS[what] : []; return s?.ready && end ? { file: out(id) + end, type: PARTS[what][1] } : null; },
    // One song at a time, so the laptop stays quick and YouTube is not pressed.
    async tick(now) {
      if (!dir || busy) return; look(now); const old = shown().find(s => s.ready && !s.sound && !s.deaf);
      if (old) { busy = old.id; try { old.sound = await again(out(old.id)); } catch { old.deaf = true; } busy = ''; return void save(); }
      const s = shown().find(s => !s.ready && !s.why && (s.file || now > webRests)); if (!s) return;
      busy = s.id; turn++; let v, why = 'failed'; try { v = await get(s, out(s.id), s.file && path.join(folder, s.file)); } catch (e) { why = e.why || 'failed'; if (!e.why) console.error('songs:', e.message); }
      busy = ''; if (v) Object.assign(s, v, { ready: true }); else if (why === 'youtube') webRests = now + 6 * HOUR; else s.why = why; save();
    },
    // The only addresses that ever open: the saved link, or a search on YouTube.
    url: id => { const s = find(id); return s ? s.link || `https://www.youtube.com/results?${new URLSearchParams({ search_query: s.name })}` : ''; },
  };
  return songs;
};
