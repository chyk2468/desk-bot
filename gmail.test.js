// Run: node gmail.test.js   Talks to a fake Google on this laptop, never the real one.
// With --serve it stays up so the screen can be looked at.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), { spawn } = require('child_process');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deskbot-gmail-')), B = 'http://127.0.0.1:4748', G = 'http://127.0.0.1:4749';
const SCOPE = 'https://www.googleapis.com/auth/gmail.metadata', READ = 'https://www.googleapis.com/auth/gmail.readonly', b64 = s => Buffer.from(s).toString('base64url');
const msg = (id, labels, from, subject, extra = {}, days = 0) => ({ id, labelIds: labels, internalDate: String(Date.now() - days * 864e5),
  payload: { headers: Object.entries({ From: from, Subject: subject, ...extra }).map(([name, value]) => ({ name, value })) } });
const CAL = 'https://www.googleapis.com/auth/calendar.events.readonly', iso = m => new Date(Date.now() + m * 60e3).toISOString();
const EVENTS = [{ id: 'e1', summary: 'Stand-up', start: { dateTime: iso(8) }, end: { dateTime: iso(30) } }, { id: 'e2', summary: 'No thanks', start: { dateTime: iso(60) }, end: { dateTime: iso(90) }, attendees: [{ self: true, responseStatus: 'declined' }] }, { id: 'e3', status: 'cancelled' }, { id: 'e4', summary: 'Over', start: { dateTime: iso(-50) }, end: { dateTime: iso(-20) } }, { id: 'e5', start: { date: iso(1440).slice(0, 10) }, end: { date: iso(2880).slice(0, 10) } }];
const THREADS = {
  person: [msg('p1', ['INBOX', 'UNREAD'], '"Asha Rao" <asha@example.com>', 'Can we meet on Monday?')],
  answered: [msg('a1', ['INBOX'], 'Ravi <ravi@example.com>', 'Hi'), msg('a2', ['SENT'], 'me@example.com', 'Re: Hi')],
  draft: [msg('d1', ['INBOX'], 'Kiran <kiran@example.com>', 'Project files'), msg('d2', ['DRAFT'], 'me@example.com', 'Re: Project files')],
  promo: [msg('o1', ['INBOX', 'UNREAD', 'CATEGORY_PROMOTIONS'], 'Shop <hi@shop.example>', 'Sale')],
  list: [msg('l1', ['INBOX', 'UNREAD'], 'News <news@site.example>', 'Weekly', { 'List-Unsubscribe': '<x>' })],
  noreply: [msg('n1', ['INBOX', 'UNREAD'], 'Bank <no-reply@bank.example>', 'Statement')],
  old: [msg('x1', ['INBOX'], 'Old <old@example.com>', 'Long ago', {}, 30)],
};
let scope = SCOPE, revoked = false, askedFormat = new Set(), verifierOk = false;
const fake = http.createServer((q, r) => {
  const u = new URL(q.url, G), send = (o, c = 200) => { r.writeHead(c, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(o)); };
  if (u.pathname === '/token') { let s = ''; q.on('data', d => s += d).on('end', () => {
    const p = new URLSearchParams(s); if (p.get('code_verifier')) verifierOk = true;
    if (revoked) return send({ error: 'invalid_grant' }, 400);
    send({ access_token: 'at', expires_in: 3600, scope, ...(p.get('code') ? { refresh_token: 'rt' } : {}) }); }); return; }
  if (q.headers.authorization !== 'Bearer at') return send({}, 401);
  if (u.pathname === '/calendar') return send({ items: EVENTS });
  if (u.pathname === '/gmail/profile') return send({ emailAddress: 'me@example.com' });
  if (u.pathname === '/gmail/threads') return send({ threads: Object.keys(THREADS).map(id => ({ id, historyId: '1' })) });
  askedFormat.add(u.searchParams.get('format')); const list = THREADS[u.pathname.split('/').pop()];
  send({ messages: u.searchParams.get('format') !== 'full' ? list : list.map(m => ({ ...m, payload: { ...m.payload, mimeType: 'multipart/mixed', parts: [{ mimeType: 'text/html', body: { data: b64('<style>x{}</style><p>Room&nbsp;204 &amp; bring your ID</p><p>10 &lt; 11</p>\nOn Mon, 3 Aug 2026 at 10:00, Me <me@example.com> wrote:\n> old words') } }, { filename: 'form.pdf', body: {} }] } })) });
}).listen(4749, '127.0.0.1');
const wait = ms => new Promise(r => setTimeout(r, ms)), go = u => fetch(u, { redirect: 'manual' });
const env = { ...process.env, DESK_BOT_TEST: '1', DESK_BOT_GOOGLE: G, DESK_BOT_GMAIL_DIR: dir, DESK_BOT_DATA: path.join(dir, 'pin.json'), DESK_BOT_CLAUDE: path.join(dir, 'no-claude.exe') };
let srv; const boot = async () => { srv = spawn('node', ['server.js'], { env, cwd: __dirname, stdio: 'ignore' }); await wait(1200); };
const signIn = async (q = '') => { const to = new URL((await go(B + '/google/connect' + q)).headers.get('location')); return { to, res: await go(`${to.searchParams.get('redirect_uri')}?code=c&state=${to.searchParams.get('state')}`) }; };
(async () => {
  await boot();
  const { token } = await (await fetch(B + '/api/pair', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"pin":"246810"}' })).json();
  const status = t => fetch(B + '/api/status', { headers: { 'X-Token': t } }).then(r => r.json());
  assert.equal((await status(token)).mail.state, 'off'); assert.equal((await go(B + '/google/connect')).status, 400); console.log('ok clear message before setup');
  fs.writeFileSync(path.join(dir, 'client_secret_x.json'), JSON.stringify({ installed: { client_id: 'id', client_secret: 's' } }));
  assert.equal((await go('http://localhost:4748/google/connect')).status, 403);
  assert.equal((await go(B + '/google/callback?code=c&state=bad')).status, 400); console.log('ok forged sign-in refused');
  scope = 'openid'; assert.equal((await signIn()).res.status, 400); scope = SCOPE; console.log('ok unticked Gmail box explained');
  const { to, res } = await signIn(); assert.equal(res.status, 200); assert.equal(to.searchParams.get('scope'), `${SCOPE} ${CAL}`); assert(verifierOk);
  await wait(700);
  assert.equal((await status(token)).events.state, 'off'); console.log('ok mail still works if only Gmail is ticked');
  scope = `${SCOPE} ${CAL}`; assert.match(await (await signIn()).res.text(), /Calendar are connected/); await wait(900);
  const ev = (await status(token)).events; assert.deepEqual(ev.items.map(e => [e.id, e.title, e.allDay]), [['e1', 'Stand-up', false], ['e5', 'Busy', true]]); assert.equal((await status('')).events, null); console.log('ok declined, cancelled and finished events are left out; nothing without PIN');
  const m = (await status(token)).mail; assert.equal(m.state, 'on'); assert.equal(m.unread, 4);
  assert.deepEqual(m.items.map(i => [i.from, i.reply]).sort(), [['Asha Rao', true], ['Kiran', true]]); assert.deepEqual(m.machines, { count: 3, names: ['Shop', 'News', 'Bank'] }); assert.equal(m.canRead, false); console.log('ok only real people need a reply, and machine mail is one line');
  assert.deepEqual([...askedFormat], ['metadata']); assert.equal((await status('')).mail, null); console.log('ok no mail text asked for, nothing shown without PIN');
  // Reading the text: only after a second sign-in that asks for it.
  scope = `${SCOPE} ${CAL}`; assert.equal((await signIn('?read=1')).res.status, 400); scope = `${READ} ${CAL}`; const wide = await signIn('?read=1'); assert.equal(wide.to.searchParams.get('scope'), scope); assert.equal(wide.res.status, 200); await wait(900);
  assert.equal((await status(token)).mail.canRead, true); assert.deepEqual([...askedFormat], ['metadata']); console.log('ok the permission alone reads nothing');
  process.env.DESK_BOT_GMAIL_DIR = dir; process.env.DESK_BOT_TEST = '1'; process.env.DESK_BOT_GOOGLE = G; const box = require('./gmail.js'), t = await box.text('person');
  assert.deepEqual([t.text, t.files, t.subject], ['Room 204 & bring your ID\n10 < 11', ['form.pdf'], 'Can we meet on Monday?']); console.log('ok a mail becomes plain words, without the older mail below it');
  if (process.argv.includes('--serve')) { console.log('serving'); await wait(90e3); return; }
  srv.kill(); revoked = true; await boot(); await wait(400);
  assert.equal((await status(token)).mail.state, 'expired'); console.log('ok expired sign-in noticed after restart');
})().then(() => console.log('ALL PASSED'), e => { console.error('FAILED', e); process.exitCode = 1; })
  .finally(() => { srv?.kill(); fake.close(); fake.closeAllConnections(); fs.rmSync(dir, { recursive: true, force: true }); });
