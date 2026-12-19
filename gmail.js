// Gmail status through the "metadata" permission: senders, subjects and labels.
// Google does not let this permission read mail text, send, or delete anything.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const TEST = process.env.DESK_BOT_TEST && process.env.DESK_BOT_GOOGLE;
const AUTH = TEST ? `${TEST}/auth` : 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN = TEST ? `${TEST}/token` : 'https://oauth2.googleapis.com/token';
const API = TEST ? `${TEST}/gmail` : 'https://gmail.googleapis.com/gmail/v1/users/me';
const CAL = TEST ? `${TEST}/calendar` : 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const SCOPE = 'https://www.googleapis.com/auth/gmail.metadata';
// View events only. It cannot add, change or delete anything.
const CAL_SCOPE = 'https://www.googleapis.com/auth/calendar.events.readonly';
const DIR = process.env.DESK_BOT_GMAIL_DIR || path.join(__dirname, 'data');
const SAVED = path.join(DIR, 'gmail-token.json');
const DAYS = 7, EVERY = 60e3;

let saved = null; try { saved = JSON.parse(fs.readFileSync(SAVED, 'utf8')); } catch {}
let access = null, login = null, mail = { state: saved ? 'loading' : 'off' }, timer;
const threads = new Map(), okAt = { mail: 0, calendar: 0 };  // when Google last answered

function client() {
  const f = fs.readdirSync(DIR).find(n => /^client_secret.*\.json$/.test(n));
  return f ? JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).installed : null;
}
async function token(params) {
  const c = client(); if (!c) throw new Error('client file missing');
  const r = await fetch(TOKEN, { method: 'POST', signal: AbortSignal.timeout(15e3),
    body: new URLSearchParams({ client_id: c.client_id, client_secret: c.client_secret, ...params }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`Google said ${j.error || r.status}`), { code: j.error });
  access = { token: j.access_token, until: Date.now() + (j.expires_in - 60) * 1000 };
  return j;
}
async function get(url, base = API) {
  if (!access || Date.now() > access.until) await token({ grant_type: 'refresh_token', refresh_token: saved.refresh });
  const r = await fetch(base + url, { headers: { Authorization: `Bearer ${access.token}` }, signal: AbortSignal.timeout(15e3) });
  if (r.status === 401) access = null;
  if (!r.ok) throw new Error(`${base === CAL ? 'Calendar' : 'Gmail'} said ${r.status}`);
  return r.json();
}

const header = (m, name) => (m.payload?.headers || []).find(h => h.name.toLowerCase() === name)?.value || '';
const sender = from => (from.replace(/<[^>]*>/, '').replace(/"/g, '').trim() || from.replace(/[<>]/g, '')).slice(0, 60);

// A thread needs a reply when a person, not a mailing system, wrote to you last.
function summarize(t) {
  const msgs = (t.messages || []).filter(m => !m.labelIds?.includes('DRAFT'));
  const m = msgs[msgs.length - 1]; if (!m) return null;
  const labels = m.labelIds || [], from = header(m, 'from'), at = Number(m.internalDate);
  const bulk = labels.some(l => /^CATEGORY_(PROMOTIONS|SOCIAL|UPDATES|FORUMS)$/.test(l))
    || header(m, 'list-unsubscribe') || header(m, 'list-id') || /bulk|list|junk/i.test(header(m, 'precedence'))
    || /^auto-/i.test(header(m, 'auto-submitted'))
    || /(no-?reply|do-?not-?reply|notifications?|mailer-daemon|alerts?|newsletter)[^@<]*@/i.test(from);
  return { id: m.id, from: sender(from), subject: (header(m, 'subject') || '(no subject)').slice(0, 140), at,
    unread: msgs.some(x => x.labelIds?.includes('UNREAD')),
    reply: !labels.includes('SENT') && !bulk && Date.now() - at < DAYS * 864e5 };
}

let events = { state: saved?.calendar ? 'loading' : 'off' };
async function refreshEvents() {
  if (!saved?.calendar) return;
  try {
    const now = Date.now(), q = new URLSearchParams({ timeMin: new Date(now - 3600e3).toISOString(), timeMax: new Date(now + 36 * 3600e3).toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '25',
      fields: 'items(id,summary,status,start,end,attendees(self,responseStatus))' });
    const list = (await get(`?${q}`, CAL)).items || [];
    okAt.calendar = Date.now();
    if (events.state !== 'on') console.log('calendar: connected');
    events = { state: 'on', items: list.filter(e => e.status !== 'cancelled' && !(e.attendees || []).some(a => a.self && a.responseStatus === 'declined')).map(e => ({ id: e.id, title: String(e.summary || 'Busy').slice(0, 100),
      allDay: !e.start?.dateTime, start: Date.parse(e.start?.dateTime || `${e.start?.date}T00:00`), end: Date.parse(e.end?.dateTime || `${e.end?.date}T00:00`) })).filter(e => e.end > now) };
  } catch (e) {
    if (events.error !== e.message) console.error('calendar:', e.message);
    events = { ...events, error: e.message, state: events.state === 'on' ? 'on' : 'error' };
  }
}

async function refresh() {
  clearTimeout(timer);
  if (!saved) return;
  try {
    const fields = ['From', 'Subject', 'List-Unsubscribe', 'List-Id', 'Precedence', 'Auto-Submitted'].map(h => `&metadataHeaders=${h}`).join('');
    const list = await get('/threads?labelIds=INBOX&maxResults=25');
    const items = [];
    for (const { id, historyId } of list.threads || []) {
      let t = threads.get(id);
      if (!t || t.historyId !== historyId) { t = { historyId, sum: summarize(await get(`/threads/${id}?format=metadata${fields}`)) }; threads.set(id, t); }
      if (t.sum) items.push(t.sum);
    }
    const keep = new Set((list.threads || []).map(t => t.id));
    for (const id of threads.keys()) if (!keep.has(id)) threads.delete(id);
    okAt.mail = Date.now();
    if (mail.state !== 'on') console.log('gmail: connected');
    mail = { state: 'on', unread: items.filter(i => i.unread && Date.now() - i.at < 864e5).length, items: items.filter(i => i.unread || i.reply).sort((a, b) => b.at - a.at).slice(0, 12) };
  } catch (e) {
    if (mail.error !== e.message) console.error('gmail:', e.message);
    // Google no longer accepts the saved sign-in, so only signing in again helps.
    mail = { ...mail, error: e.message, state: e.code === 'invalid_grant' ? 'expired' : mail.state === 'on' ? 'on' : 'error' };
  }
  await refreshEvents();
  timer = setTimeout(refresh, EVERY);
}

const page = (res, code, title, text) => {
  res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!DOCTYPE html><meta name="viewport" content="width=device-width"><title>${title}</title><body style="font:20px/1.5 system-ui;background:#100e0c;color:#f5efe6;max-width:34em;margin:15vh auto;padding:0 24px"><h1 style="color:#ffb454">${title}</h1><p>${text}`);
};

module.exports = {
  start: refresh,
  status: () => mail,
  events: () => events,
  okAt: () => okAt,
  // Both pages are only served to a browser on this laptop.
  connect(res, origin) {
    const c = client();
    if (!c) return page(res, 400, 'One file is missing', 'Put the client_secret file you downloaded from Google into the data folder inside desk-bot, then reload this page.');
    const verifier = crypto.randomBytes(32).toString('base64url'), state = crypto.randomBytes(16).toString('hex');
    login = { verifier, state, redirect: `${origin}/google/callback`, until: Date.now() + 10 * 60e3 };
    res.writeHead(302, { Location: `${AUTH}?` + new URLSearchParams({ client_id: c.client_id, redirect_uri: login.redirect, response_type: 'code', scope: `${SCOPE} ${CAL_SCOPE}`,
      state, access_type: 'offline', prompt: 'consent', code_challenge_method: 'S256', code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url') }) });
    res.end();
  },
  async callback(res, query) {
    const l = login; login = null;
    if (!l || Date.now() > l.until || query.get('state') !== l.state) return page(res, 400, 'Please start again', 'This sign-in is old. Open /google/connect again.');
    if (!query.get('code')) return page(res, 400, 'Not connected', 'Google sign-in was cancelled.');
    try {
      const j = await token({ grant_type: 'authorization_code', code: query.get('code'), redirect_uri: l.redirect, code_verifier: l.verifier });
      if (!j.refresh_token || !(j.scope || '').split(' ').includes(SCOPE)) return page(res, 400, 'Not connected', 'The Gmail box was not ticked on the Google page. Open /google/connect again and tick it.');
      const calendar = j.scope.split(' ').includes(CAL_SCOPE);
      saved = { refresh: j.refresh_token, calendar }; events = { state: calendar ? 'loading' : 'off' }; fs.writeFileSync(SAVED, JSON.stringify(saved), { mode: 0o600 });
      threads.clear(); mail = { state: 'loading' }; refresh();
      page(res, 200, calendar ? 'Gmail and Calendar are connected' : 'Gmail is connected', calendar ? 'Your desk bot will show mail and meetings in a few seconds. You can close this tab.' : 'The Calendar box was not ticked, so only mail is connected. Open /google/connect again and tick both boxes to add it.');
    } catch (e) { console.error('gmail:', e.message); page(res, 502, 'Not connected', 'Google refused the sign-in. The reason is in data/bot.log.'); }
  },
};
