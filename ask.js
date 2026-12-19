// Asks Claude a question from the phone. Every tool is off and no settings are loaded, so it can only answer in text.
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
let exe = process.env.DESK_BOT_TEST && process.env.DESK_BOT_CLAUDE || '', now = { state: 'idle' };
function find() {
  if (exe) return exe;
  const windows = process.platform === 'win32', known = path.join(os.homedir(), '.local', 'bin', windows ? 'claude.exe' : 'claude');
  if (fs.existsSync(known)) return exe = known;
  try { exe = execFileSync(windows ? 'where.exe' : 'which', ['claude'], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).split(/\r?\n/).find(l => !windows || /\.exe$/i.test(l)) || ''; } catch {}
  return exe;
}
module.exports = {
  find,
  status: () => now,
  clear() { if (now.state !== 'thinking') now = { state: 'idle' }; },
  ask(question) {
    const q = String(question || '').trim().slice(0, 600);
    if (!q || now.state === 'thinking') return false;
    if (!find()) { now = { state: 'error', q, a: 'Claude was not found on the laptop.' }; return true; }
    const id = Date.now(); now = { state: 'thinking', id, q };
    const env = { ...process.env }; delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
    const p = spawn(exe, ['-p', '--model', 'haiku', '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence',
      '--system-prompt', 'You are a small friendly desk robot. Answer in plain English, in at most 60 words, without markdown. If you cannot know something, such as live news, say so.'],
    { cwd: os.tmpdir(), env, windowsHide: true });
    let out = ''; const end = (state, a) => { if (now.id === id && now.state === 'thinking') now = { state, id, q, a }; };
    p.stdout.setEncoding('utf8').on('data', d => { out += d; }); p.stdin.on('error', () => {}); p.stdin.end(q);
    const t = setTimeout(() => { p.kill(); end('error', 'That took too long. Try again.'); }, 60e3);
    p.on('error', () => { clearTimeout(t); end('error', 'I could not reach Claude.'); });
    p.on('close', code => { clearTimeout(t); out = out.trim(); code === 0 && out ? end('done', out.slice(0, 900)) : end('error', 'Claude could not answer just now.'); });
    return true;
  },
};
