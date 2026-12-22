// node mcp.test.js   Talks to mcp.js the way an AI app does, with its own test copy of the bot.
const assert = require('assert'), os = require('os'), path = require('path'), { spawn } = require('child_process');
const PORT = '4757', B = `http://127.0.0.1:${PORT}`, env = { ...process.env, DESK_BOT_PORT: PORT }, kids = []; process.on('exit', () => kids.forEach(k => k.kill()));
const run = (file, extra, stdio) => { const p = spawn('node', [file], { cwd: __dirname, env: { ...env, ...extra }, stdio }); kids.push(p); return p; };
(async () => {
  const p = run('mcp.js', {}, ['pipe', 'pipe', 'inherit']); let buf = '', n = 0; const wait = new Map(), odd = [];
  p.stdout.setEncoding('utf8').on('data', d => { const l = (buf += d).split('\n'); buf = l.pop(); for (const x of l) { const m = JSON.parse(x); assert.equal(m.jsonrpc, '2.0'); wait.has(m.id) ? wait.get(m.id)(m) : odd.push(m); } });
  const ask = (method, params) => new Promise(ok => { const id = ++n; wait.set(id, ok); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  const call = async (name, a) => { const { result: r } = await ask('tools/call', { name, arguments: a }); return r.isError ? { error: r.content[0].text } : JSON.parse(r.content[0].text); };

  const hi = (await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'tester', title: 'Tester' } })).result; assert.equal(hi.protocolVersion, '2025-06-18'); assert(hi.capabilities.tools);
  assert.equal((await ask('initialize', { protocolVersion: '1999-01-01', clientInfo: { name: 'Tester' } })).result.protocolVersion, '2025-11-25');
  p.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n'); p.stdin.write('not json\n'); assert.deepEqual((await ask('ping')).result, {}); assert.equal(odd.length, 1); assert.equal(odd[0].error.code, -32700);
  const { tools } = (await ask('tools/list')).result; assert.equal(tools.length, 11); for (const t of tools) assert(t.description && t.inputSchema.type === 'object' && t.inputSchema.required.every(k => t.inputSchema.properties[k]), t.name); assert(!/allow|approve|pin|mail_|lock/.test(tools.map(t => t.name).join()));
  assert.equal((await ask('nope')).error.code, -32601); assert.equal((await ask('tools/call', { name: 'constructor' })).error.code, -32602); assert.match((await call('get_desk')).error, /not running/);

  run('server.js', { DESK_BOT_TEST: '1', DESK_BOT_DATA: path.join(os.tmpdir(), `deskbot-mcp-${process.pid}.json`) }, 'ignore'); for (let i = 0; i < 50; i++) try { await fetch(B); break; } catch { await new Promise(r => setTimeout(r, 100)); }
  const { token } = await (await fetch(B + '/api/pair', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"pin":"246810"}' })).json(), phone = t => fetch(B + '/api/status', { headers: { 'X-Token': t || '' } }).then(r => r.json());
  const [todo] = (await call('add_todo', { text: 'Buy milk \u0c2a\u0c3e\u0c32\u0c41' })).todos; assert.equal(todo.text, 'Buy milk \u0c2a\u0c3e\u0c32\u0c41'); assert.equal((await call('edit_todo', { id: todo.id, text: 'Buy curd' })).todos[0].text, 'Buy curd');
  assert.equal((await call('finish_todo', { id: todo.id })).coins, 3); assert.match((await call('finish_todo', { id: todo.id })).error, /did not accept/); assert.deepEqual((await call('remove_todo', { id: todo.id })).todos, []);
  assert.equal((await call('start_focus', { minutes: 25 })).focus.minutes_left, 25); assert.equal((await call('stop_focus')).focus, null);
  await call('set_meal_time', { meal: 'lunch', opens: '12:15', closes: '14:00' }); assert.deepEqual((await call('set_meal_time', { meal: 'dinner', opens: '19:30', closes: '21:00' })).meal_times.lunch, ['12:15', '14:00'], 'the other meals stay');
  assert.equal((await call('change_setting', { name: 'body', value: 'pink' })).settings.body, 'pink'); assert.match((await call('change_setting', { name: 'body', value: 'green' })).error, /silver/);
  for (const [name, a, why] of [['add_todo', {}, /missing/], ['add_todo', { text: ' ' }, /text/], ['add_todo', { text: 'x'.repeat(121) }, /120/], ['start_focus', { minutes: 500 }, /5 to 90/], ['start_focus', { minutes: '25' }, /whole number/], ['set_meal_time', { meal: 'tea', opens: '10:00', closes: '11:00' }, /can be/], ['set_meal_time', { meal: 'lunch', opens: '2pm', closes: '15:00' }, /14:00/], ['set_meal_time', { meal: 'lunch', opens: '15:00', closes: '14:00' }, /start before/], ['stop_focus', { pin: 1 }, /not an input/]]) assert.match((await call(name, a)).error, why);
  await call('robot_say', { message: 'The build is done', mood: 'proud' }); const { note } = await phone(token); assert.deepEqual([note.text, note.mood, note.from], ['The build is done', 'proud', 'Tester']); assert.equal((await phone()).note, null, 'not without the PIN');
  const all = JSON.stringify(await call('get_desk')); assert(!/birthday|"city"|2468|mail_items/.test(all), 'nothing private'); p.stdin.end(); await new Promise(r => p.on('close', r));
  console.log('mcp: ok'); process.exit();
})().catch(e => { console.error(e); process.exit(1); });
