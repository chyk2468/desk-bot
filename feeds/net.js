// Reads a public address. Sends nothing about the owner: no cookies, no contact details, only a plain program name.
const MAX = 2e6;
async function text(url, signal) {
  const r = await fetch(url, { signal, headers: { 'User-Agent': 'DeskBot/3 (small desk display)' } });
  if (!r.ok) { r.body?.cancel().catch(() => {}); throw new Error(`answered ${r.status}`); }
  const parts = []; let size = 0;
  for await (const c of r.body) { if ((size += c.length) > MAX) throw new Error('answer too big'); parts.push(c); }
  return Buffer.concat(parts).toString('utf8');
}
module.exports = { text, json: async (url, signal) => JSON.parse(await text(url, signal)) };
