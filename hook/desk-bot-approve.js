// Claude Code PermissionRequest hook: shows the request on the desk bot and returns its answer.
// Any problem (bot off, phone away, timeout) prints nothing, so the normal laptop prompt decides.
const http = require('http');
const PORT = process.env.DESK_BOT_PORT || require('../port.js').read();
let input = '';
process.stdin.setEncoding('utf8').on('data', d => input += d).on('end', () => {
  try {
    // These two need a real answer, not a yes or no.
    if (['AskUserQuestion', 'ExitPlanMode'].includes(JSON.parse(input).tool_name)) return;
  } catch { return; }
  const req = http.request({ host: '127.0.0.1', port: PORT, path: '/hook/permission', method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Desk-Bot': '1' } }, res => {
    let out = '';
    res.setEncoding('utf8').on('data', d => out += d).on('end', () => {
      let behavior; try { behavior = JSON.parse(out).behavior; } catch {}
      if (res.statusCode !== 200 || !['allow', 'deny'].includes(behavior)) return;
      const decision = behavior === 'allow' ? { behavior } : { behavior, message: 'The user denied this from their phone.' };
      console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PermissionRequest', decision } }));
    }).on('error', () => {});
  });
  req.on('error', () => {});
  req.setTimeout(290e3, () => req.destroy());
  req.end(input);
});
