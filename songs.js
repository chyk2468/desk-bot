// Your songs in one place. A song is a name, or a link to YouTube or Spotify. Kept in data/songs.json. Playing one opens it on the laptop.
const fs = require('fs'), clean = require('./feeds/clean.js');
const HOSTS = /^(www\.|m\.|music\.)?(youtube\.com|youtu\.be)$|^open\.spotify\.com$/;
const linkOf = t => { try { const u = new URL(t); return u.protocol === 'https:' && !u.username && !u.port && HOSTS.test(u.hostname) ? u.href : ''; } catch { return ''; } };
module.exports = function createSongs(file) {
  let d = []; try { const v = JSON.parse(fs.readFileSync(file, 'utf8')); if (Array.isArray(v)) d = v; } catch {}
  const save = () => { if (file) try { fs.writeFileSync(file, JSON.stringify(d)); } catch (e) { console.error('songs:', e.message); } return true; }, find = id => d.find(s => s.id === id);
  return {
    view: () => d,
    // Many at once: one song on each line.
    add(text, now) {
      const lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean), before = d.length;
      for (const l of lines) { const link = linkOf(l), name = clean(l.replace(/^(\d+[.)]|[-*•])\s+/, ''), 120); if (!name || /^https?:/i.test(l) && !link || d.length >= 300 || d.some(s => s.name.toLowerCase() === (link ? l : name).toLowerCase() || link && s.link === link)) continue; d.push({ id: `${now.toString(36)}-${d.length}`, name: link ? link.replace(/^https:\/\/(www\.)?/, '').slice(0, 60) : name, link }); }
      return d.length > before && save();
    },
    rename(id, text) { const s = find(id), name = clean(text, 120); if (!s || !name) return false; s.name = name; return save(); },
    remove(id) { const n = d.length; d = d.filter(s => s.id !== id); return n !== d.length && save(); },
    restore(s, i) { if (!s || typeof s.id !== 'string' || find(s.id) || d.length >= 300) return false; const name = clean(s.name, 120); if (!name) return false; d.splice(Number.isInteger(i) ? i : d.length, 0, { id: s.id.slice(0, 24), name, link: linkOf(s.link) }); return save(); },
    // The only addresses that ever open: the saved link, or a search on YouTube.
    url: id => { const s = find(id); return s ? s.link || `https://www.youtube.com/results?${new URLSearchParams({ search_query: s.name })}` : ''; },
  };
};
