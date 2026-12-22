// Asks Claude a question. Every tool is off and no settings are loaded, so it can only answer in text.
const { spawn, execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
let exe = process.env.DESK_BOT_TEST && process.env.DESK_BOT_CLAUDE || '';
function find() {
  if (exe) return exe;
  const windows = process.platform === 'win32', known = path.join(os.homedir(), '.local', 'bin', windows ? 'claude.exe' : 'claude');
  if (fs.existsSync(known)) return exe = known;
  try { exe = execFileSync(windows ? 'where.exe' : 'which', ['claude'], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).split(/\r?\n/).find(l => !windows || /\.exe$/i.test(l)) || ''; } catch {}
  return exe;
}
const ROBOT = 'You are a small friendly desk robot. Answer in plain English, in at most 60 words, without markdown. If you cannot know something, such as live news, say so. Right now you can only talk: if you are asked to do something, such as adding a to-do or opening an app, say you cannot do that just now. Never say it is done.';
// Gives { ok, a }. It never throws. The signal stops it early. system: another job than being the robot, with room for a longer answer.
const ask = (q, signal, system) => new Promise(end => {
  if (!find()) return end({ ok: false, a: 'Claude was not found on the laptop.' });
  const env = { ...process.env }; delete env.CLAUDECODE; delete env.CLAUDE_CODE_ENTRYPOINT;
  const p = spawn(exe, ['-p', '--model', 'haiku', '--tools', '', '--strict-mcp-config', '--setting-sources', '', '--no-session-persistence',
    '--system-prompt', system || ROBOT],
  { cwd: os.tmpdir(), env, windowsHide: true });
  let out = ''; const stop = () => p.kill(), t = setTimeout(() => { p.kill(); end({ ok: false, a: 'That took too long. Try again.' }); }, 60e3);
  signal?.addEventListener('abort', stop, { once: true });
  p.stdout.setEncoding('utf8').on('data', d => { out += d; }); p.stdin.on('error', () => {}); p.stdin.end(q);
  p.on('error', () => { clearTimeout(t); end({ ok: false, a: 'I could not reach Claude.' }); });
  p.on('close', code => { clearTimeout(t); signal?.removeEventListener('abort', stop); out = out.trim(); end(code === 0 && out ? { ok: true, a: out.slice(0, system ? 4000 : 900) } : { ok: false, a: 'Claude could not answer just now.' }); });
});
module.exports = { find, ask };
