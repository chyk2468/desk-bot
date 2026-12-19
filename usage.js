// Claude plan limits, read from Claude's own "/usage" command. That command is free: it never calls a model.
const { execFile } = require('child_process'), os = require('os'), asker = require('./ask.js');
const MONTHS = 'JanFebMarAprMayJunJulAugSepOctNovDec';
let last = null, at = 0, missing = false, failed = false;

// "Dec 19, 3:10am" or just "3:10am", in this laptop's time.
function when(text, now) {
  const m = /(?:([A-Z][a-z]{2}) (\d+)\D+?)?(\d+)(?::(\d+))?(am|pm)/.exec(text || ''); if (!m) return null;
  const d = new Date(now); d.setHours(m[3] % 12 + (m[5] === 'pm' ? 12 : 0), +m[4] || 0, 0, 0);
  if (m[1]) { d.setMonth(MONTHS.indexOf(m[1]) / 3, +m[2]); if (d < now - 30 * 864e5) d.setFullYear(d.getFullYear() + 1); } else if (d < now) d.setDate(d.getDate() + 1);
  return +d;
}
function parse(text, now) {
  const get = name => { const m = new RegExp(`^Current ${name}[^:\\n]*: (\\d+)% used(.*)`, 'm').exec(text); return m && { pct: +m[1], resets: when(m[2].split('resets')[1], now) }; };
  const session = get('session'), week = get('week \\(all models\\)'); return session || week ? { session, week } : null;
}
function read() {
  const exe = asker.find(); missing = !exe; if (!exe) return;
  const env = { ...process.env }; delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
  execFile(exe, ['-p', '/usage', '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence'], { cwd: os.tmpdir(), env, windowsHide: true, timeout: 30e3 }, (e, out) => {
    const u = !e && parse(out, Date.now()); failed = !u; if (u) { last = u; at = Date.now(); } else console.error('usage: could not read it', e ? e.code || e.signal || '' : '');
  }).stdin.end();
}
module.exports = {
  parse,
  // Half an hour without a good reading: show nothing rather than an old number.
  view: () => Date.now() - at < 1800e3 ? last : null,
  info: () => ({ at, missing, failed }),
  start() { read(); setInterval(read, 300e3); },
};
