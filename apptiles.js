// The apps on the phone's Apps page. The owner chooses them in the laptop window; the phone and AI apps can only open one by its id.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const MAX = 12, clean = require('./feeds/clean.js');
const ID = /^[a-z\d-]{1,40}$/;
// Only plain web addresses. A name and password inside the address would end up on the screen, so those are refused.
function address(text) {
  const s = String(text ?? '').trim(); if (!s || s.length > 500 || /\s/.test(s)) return '';
  const full = /^[a-z][a-z\d+.-]*:/i.test(s) && !/^[^/:]+:\d+(\/|$)/.test(s) ? s : 'https://' + s;
  let u; try { u = new URL(full); } catch { return ''; }
  return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password && (u.hostname.includes('.') || u.hostname === 'localhost') && u.href.length <= 500 ? u.href : '';
}
const nameOf = url => { const h = new URL(url).hostname.replace(/^www\./, ''), w = h.split('.'); const n = w.length > 2 && w[0].length > 2 ? w[0] : w.at(-2) || h; return { github: 'GitHub', youtube: 'YouTube', linkedin: 'LinkedIn', chatgpt: 'ChatGPT', leetcode: 'LeetCode' }[n] || n[0].toUpperCase() + n.slice(1); };
const isTile = t => t && typeof t === 'object' && ID.test(t.id) && typeof t.name === 'string' && !!t.name && (typeof t.app === 'string' && !!t.app || !!address(t.web));

module.exports = function createTiles({ file, icons, start = () => [] }) {
  let tiles = [], stamp = 1;
  const save = () => { stamp++; if (file) try { fs.writeFileSync(file, JSON.stringify({ tiles }, null, 1)); } catch (e) { console.error('tiles:', e.message); } };
  try { tiles = JSON.parse(fs.readFileSync(file, 'utf8')).tiles.filter(isTile).slice(0, MAX); } catch { if (file && !fs.existsSync(file)) { tiles = start().filter(isTile); if (tiles.length) save(); } }
  const picture = id => icons && ID.test(id) ? path.join(icons, id) : '';
  const icon = id => { try { return tiles.some(t => t.id === id) ? readable(fs.readFileSync(picture(id))) : null; } catch { return null; } };
  const at = id => tiles.findIndex(t => t.id === id);
  return {
    MAX, picture, icon,
    key: () => stamp, get: id => tiles[at(id)],
    // The phone gets names only, never what a tile starts.
    names: () => tiles.map(t => ({ id: t.id, name: t.name, icon: !!icon(t.id) })),
    list: () => tiles.map(t => { const i = icon(t.id); return { id: t.id, name: t.name, web: t.web || '', icon: i ? `data:${i.type};base64,${i.body.toString('base64')}` : '' }; }),
    // app: one entry of the laptop's own Start menu list, or web: an address. Gives the new tile, or words about the problem.
    add({ app, web, name }) {
      if (tiles.length >= MAX) return { problem: `There is room for ${MAX} apps. Remove one first.` };
      const url = app ? '' : address(web); if (!app && !url) return { problem: 'That is not a web address. Try something like github.com/your-name' };
      if (tiles.some(t => app ? t.app === app.id : t.web === url)) return { problem: 'That one is already on the page.' };
      const tile = { id: crypto.randomBytes(5).toString('hex'), name: clean(name || app?.name || nameOf(url), 24), ...(app ? { app: app.id } : { web: url }) };
      if (!isTile(tile)) return { problem: 'That did not work. Try another name.' };
      tiles.push(tile); save(); return { tile };
    },
    rename(id, name) { const t = tiles[at(id)], n = clean(name, 24); if (!t || !n) return false; t.name = n; save(); return true; },
    move(id, by) { const i = at(id), to = i + (by < 0 ? -1 : 1); if (i < 0 || to < 0 || to >= tiles.length) return false; tiles.splice(to, 0, ...tiles.splice(i, 1)); save(); return true; },
    // The picture stays until the tile is really gone, so Undo brings everything back.
    remove(id) { const i = at(id); if (i < 0) return null; const [t] = tiles.splice(i, 1); save(); return { tile: t, at: i }; },
    restore({ tile, at: i }) { if (!isTile(tile) || at(tile.id) >= 0 || tiles.length >= MAX) return false; tiles.splice(Math.max(0, Math.min(tiles.length, i | 0)), 0, tile); save(); return true; },
    changed: save,
    // Finds the app the owner means: "open my gmail" fits a tile called Gmail or Mail.
    match(words) {
      const w = String(words ?? '').toLowerCase().replace(/^(?:my|the) /, '').replace(/ app$/, '').trim(); if (w.length < 2) return null;
      const n = t => t.name.toLowerCase(); return tiles.find(t => n(t) === w) || tiles.find(t => n(t).startsWith(w + ' ')) || tiles.find(t => n(t).length > 3 && new RegExp(`(^|\\s)g?${n(t).replace(/[^\p{L}\d ]/gu, '.')}$`, 'u').test(w)) || null;
    },
  };
};
// Judged by the first bytes, never by the name. SVG can carry a script, so it is not taken.
function readable(body) {
  if (!body.length || body.length > 200e3) return null;
  const type = body.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'image/png' : body.readUInt32BE(0) === 0x100 && body.length > 22 ? 'image/x-icon' : body.readUInt16BE(0) === 0xffd8 ? 'image/jpeg' : '';
  return type ? { type, body } : null;
}
Object.assign(module.exports, { address, readable, MAX });
