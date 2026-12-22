// Permission requests waiting for the phone, and the PIN that protects answering them.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const FILE = process.env.DESK_BOT_DATA || path.join(__dirname, 'data', 'pin.json');
let saved = {}; try { saved = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
const pending = new Map();
let wrong = 0, lockedUntil = 0, phoneSeen = 0;

const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const hashPin = (pin, salt) => crypto.scryptSync(pin, salt, 32).toString('hex');
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Show every field of the request, so nothing Claude asked for is hidden on the phone.
const MAX = 6000;
function describe(input) {
  const rank = k => ['command', 'file_path', 'url'].includes(k) ? 0 : 1;
  const text = Object.entries(input || {}).sort((a, b) => rank(a[0]) - rank(b[0]))
    .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v, null, 1)}`).join('\n')
    // Make invisible and direction-changing characters visible.
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g,
      c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  return { detail: text.slice(0, MAX), cut: text.length > MAX };
}

module.exports = {
  hasPin: () => !!saved.pin,
  count: () => pending.size,
  sessionIds: () => new Set([...pending.values()].map(p => p.session)),
  isPaired(token) {
    const ok = !!token && (saved.tokens || []).includes(sha(token));
    if (ok) phoneSeen = Date.now();
    return ok;
  },
  list: () => [...pending.values()].map(({ res, at, ...p }) => ({ ...p, waited: Math.round((Date.now() - at) / 1000) })),
  // Quiet time on the phone: Claude asks on the laptop instead.
  release() { for (const p of pending.values()) { p.res.writeHead(204); p.res.end(); } pending.clear(); },
  ask(body, res) {
    // No paired phone is watching, so don't make Claude wait for one.
    if (Date.now() - phoneSeen > 15000) { res.writeHead(204); return res.end(); }
    const id = crypto.randomUUID();
    pending.set(id, { id, at: Date.now(), tool: String(body.tool_name), folder: path.basename(String(body.cwd || '')),
      session: String(body.session_id || '').slice(0, 8), ...describe(body.tool_input), res });
    // The hook is stopped once the laptop answers; drop the popup then.
    res.on('close', () => pending.delete(id));
  },
  decide(id, behavior) {
    const p = pending.get(id);
    if (!p || !['allow', 'deny'].includes(behavior) || (p.cut && behavior === 'allow')) return false;
    pending.delete(id);
    p.res.setHeader('Content-Type', 'application/json');
    p.res.end(JSON.stringify({ behavior }));
    return true;
  },
  // The first PIN sent becomes the PIN. After that it must match.
  pair(pin) {
    if (Date.now() < lockedUntil) return { error: 'Too many tries. Wait 5 minutes.' };
    if (!/^\d{4,8}$/.test(pin)) return { error: 'Use 4 to 8 digits.' };
    if (!saved.pin) {
      const salt = crypto.randomBytes(16).toString('hex');
      saved = { salt, pin: hashPin(pin, salt), tokens: [] };
    } else if (!same(hashPin(pin, saved.salt), saved.pin)) {
      if (++wrong >= 5) { wrong = 0; lockedUntil = Date.now() + 5 * 60e3; }
      return { error: 'Wrong PIN.' };
    }
    wrong = 0;
    const token = crypto.randomBytes(32).toString('hex');
    saved.tokens = [...saved.tokens, sha(token)].slice(-5);
    fs.writeFileSync(FILE, JSON.stringify(saved));
    phoneSeen = Date.now();
    return { token };
  },
};
