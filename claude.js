// Reads Claude Code's own session logs (read-only) and says what each recent session is doing.
// Only the title and state leave this file, never any message text.
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = process.env.DESK_BOT_TEST && process.env.DESK_BOT_CLAUDE_DIR || path.join(os.homedir(), '.claude', 'projects');
const RECENT = 60 * 60e3, QUIET = 60e3, cache = new Map();

function tail(file, size, bytes) {
  const fd = fs.openSync(file, 'r');
  try {
    const n = Math.min(size, bytes), buf = Buffer.alloc(n);
    fs.readSync(fd, buf, 0, n, size - n);
    return buf.toString('utf8').split('\n').slice(n < size ? 1 : 0);
  } finally { fs.closeSync(fd); }
}

// Which kind of work a tool is, so the robot can act it out.
function kindOf(name = '') {
  if (/^(Read|Grep|Glob|LS|NotebookRead)$|read_file|get_page_text|read_page/.test(name)) return 'read';
  if (/^(WebSearch|WebFetch)$|search|browser|chrome|navigate/i.test(name)) return 'search';
  return 'work';
}

function read(file, size, oldTitle) {
  let title = oldTitle, last = null, errs = 0, errAt = 0, fixedAt = 0, hard = 0, began = 0;
  for (const bytes of [256e3, 4e6]) {
    errs = errAt = fixedAt = hard = began = 0;
    for (const line of tail(file, size, bytes)) {
      let d; try { d = JSON.parse(line); } catch { continue; }
      if (d.type === 'custom-title' && d.customTitle) title = d.customTitle;
      else if (d.type === 'ai-title' && d.aiTitle) title = title || d.aiTitle;
      if ((d.type === 'user' || d.type === 'assistant') && !d.isMeta && !d.isSidechain && d.message) {
        last = d;
        const at = Date.parse(d.timestamp) || 0, c = d.message.content;
        const results = d.type === 'user' && Array.isArray(c) ? c.filter(b => b.type === 'tool_result') : [];
        if (d.type === 'user' && !results.length) { began = at; errs = 0; }
        if (results.some(b => b.is_error)) { errs++; errAt = at; }
        else if (results.length) { if (errs) { fixedAt = at; hard = errs; } errs = 0; }
      }
    }
    if (last && title) break;
  }
  if (!last) return { title, state: 'done' };
  const facts = { errs, errAt, fixedAt, hard, took: began ? Math.round(((Date.parse(last.timestamp) || began) - began) / 1000) : 0 };
  return { title, ...stateOf(last), ...facts };
}

function stateOf(last) {
  const c = last.message.content, blocks = Array.isArray(c) ? c : [{ type: 'text', text: String(c) }];
  if (last.type === 'user') {
    const stopped = blocks.some(b => b.type === 'text' && /^\[Request interrupted/.test(b.text || ''));
    return { state: stopped ? 'done' : 'working', kind: 'think' };
  }
  if (blocks.some(b => b.type === 'tool_use' && ['AskUserQuestion', 'ExitPlanMode'].includes(b.name))) return { state: 'asking' };
  const tool = blocks.some(b => b.type === 'tool_use'), used = blocks.filter(b => b.type === 'tool_use').pop();
  const ended = ['end_turn', 'stop_sequence', 'max_tokens', 'refusal'].includes(last.message.stop_reason);
  return { state: ended ? 'done' : 'working', tool, kind: used ? kindOf(used.name) : 'think' };
}

module.exports = sessions; sessions.ROOT = ROOT;
function sessions() {
  const now = Date.now(), out = [];
  let dirs = []; try { dirs = fs.readdirSync(ROOT, { withFileTypes: true }); } catch {}
  for (const dir of dirs) {
    if (!dir.isDirectory()) continue;
    let files = []; try { files = fs.readdirSync(path.join(ROOT, dir.name)); } catch {}
    for (const f of files) {
      if (!f.endsWith('.jsonl')) continue;
      const file = path.join(ROOT, dir.name, f);
      try {
        const s = fs.statSync(file), age = now - s.mtimeMs;
        if (age > RECENT) { cache.delete(file); continue; }
        let e = cache.get(file);
        if (!e || e.size !== s.size || e.mtime !== s.mtimeMs) {
          e = { size: s.size, mtime: s.mtimeMs, ...read(file, s.size, e && e.title) };
          cache.set(file, e);
        }
        // A tool call that stays silent is either waiting for an OK or just slow; the log can't tell which.
        const state = e.state === 'working' && age > QUIET ? (e.tool ? 'quiet' : age > 10 * QUIET ? 'done' : 'working') : e.state;
        out.push({ id: f.slice(0, 8), title: (e.title || 'Untitled session').slice(0, 80), state, age: Math.round(age / 1000), kind: e.kind || 'work', errs: e.errs || 0, hard: e.hard || 0, took: e.took || 0,
          errAgo: e.errAt ? Math.round((now - e.errAt) / 1000) : null, fixedAgo: e.fixedAt ? Math.round((now - e.fixedAt) / 1000) : null });
      } catch {}
    }
  }
  const rank = { asking: 0, quiet: 1, working: 2, done: 3 };
  return out.sort((a, b) => rank[a.state] - rank[b.state] || a.age - b.age).slice(0, 4);
}
