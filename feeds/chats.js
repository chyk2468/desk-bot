// WhatsApp messages, kept in memory only and never written to the log.
const createReader = require('./reader.js'), createSwitch = require('../switch.js'), clean = require('./clean.js');
const NOTES = 'Windows notifications';
// The number of unread chats in a title such as "(3) WhatsApp"; null when no WhatsApp window is open.
function unread(windows) {
  const found = windows.map(w => /^(?:\((\d{1,4})\+?\) )?WhatsApp(?: Web| Business)?(?:$| and \d+ more pages?| [-\u2013\u2014] )/.exec(clean(w.title, 300))).filter(Boolean);
  return found.length ? Math.max(...found.map(m => +m[1] || 0)) : null;
}
function createChats({ titles, pick = w => w, reader }) {
  let list = [], access = '', count = 0, rose = 0;
  const add = m => { list = [{ id: m.id, from: String(m.from).slice(0, 60), text: String(m.text || '').slice(0, 200), at: Date.now() }, ...list.filter(c => c.id !== m.id)].slice(0, 15); };
  reader ||= createReader('notify.ps1', { take(s, m) {
    if (m.access) { if (access !== m.access) console.log('whatsapp: notification access', m.access); access = m.access; }
    else if (m.id && m.from) { add(m); console.log('whatsapp: a message arrived'); setImmediate(() => chats.refresh(NOTES)); }
    return { access };
  } });
  const chats = createSwitch({ id: 'chats', name: 'WhatsApp', every: 5e3, staleAfter: 600e3, timeout: 15e3, cool: 5e3, maxCool: 600e3,
    setup: () => access && access !== 'Allowed' ? 'On the laptop, allow notification access in Settings, Privacy & security, Notifications.' : '',
    note: state => state === 'backup' ? 'Only the unread number is known, while a WhatsApp window is open.' : '',
    ways: pick([
      { name: NOTES, async get(s) { const r = await reader.latest(s); if (r.access !== 'Allowed') throw new Error(`notification access ${r.access || 'unknown'}`); return list; } },
      { name: 'Window titles', async get(s) {
        const n = unread(await titles.latest(s)); if (n === null) throw new Error('no WhatsApp window');
        // A new id means a new message to the robot, so it only changes when the number goes up.
        if (n > count) rose = Date.now(); count = n;
        return n ? [{ id: `wa-${rose}`, from: 'WhatsApp', text: `${n} unread message${n > 1 ? 's' : ''}`, at: rose }, ...list] : list;
      } },
    ]) });
  return { ...chats, add, view: () => chats.value() ?? list };
}
module.exports = { createChats, unread };
