// Looks once a day whether a newer Desk Bot is out, and tells only the laptop window. It downloads nothing and sends nothing about you.
const PAGE = 'https://github.com/chyk2468/desk-bot/releases/latest', API = 'https://api.github.com/repos/chyk2468/desk-bot/releases/latest', DAY = 864e5;
const parts = v => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(v))?.slice(1).map(Number);
const newer = (a, b) => { const x = parts(a), y = parts(b); if (!x || !y) return false; const i = x.findIndex((n, k) => n !== y[k]); return i >= 0 && x[i] > y[i]; };
module.exports = (mine, get = fetch) => {
  let found = null;
  const look = async () => { try { const r = await get(API, { signal: AbortSignal.timeout(10e3), headers: { 'User-Agent': 'desk-bot', Accept: 'application/vnd.github+json' } }); const tag = r.ok && (await r.json()).tag_name; found = newer(tag, mine) ? { version: tag.replace(/^v/, ''), url: PAGE } : null; } catch {} };
  return { look, latest: () => found, start() { setTimeout(look, 60e3).unref(); setInterval(look, DAY).unref(); } };
};
module.exports.newer = newer;
