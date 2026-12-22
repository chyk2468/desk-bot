// Top headlines from public RSS feeds. Only plain, short text comes out.
const net = require('./net.js'), clean = require('./clean.js'), createSwitch = require('../switch.js');
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d', ndash: '\u2013', mdash: '\u2014', hellip: '\u2026' };
const decode = s => s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}));/gi, (all, d, x, n) => {
  if (n) return Object.hasOwn(NAMED, n) ? NAMED[n] : all;
  const c = d ? +d : parseInt(x, 16); return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : ' ';
});
// Cut by position rather than with one big pattern, so a broken or hostile feed cannot make this slow.
function parse(xml, source) {
  const out = [];
  for (const item of String(xml).split(/<item[\s>]/).slice(1, 41)) {
    const a = item.indexOf('<title'), b = item.indexOf('>', a), c = item.indexOf('</title>', b);
    if (a < 0 || b < 0 || c < 0 || c - b > 4000) continue;
    const raw = item.slice(b + 1, c).trim(), inner = raw.startsWith('<![CDATA[') ? raw.slice(9).replace(/\]\]>$/, '') : raw;
    const title = clean(decode(inner).replace(/<\/?[a-z][^<>]*>/gi, ''), 140);
    if (title.length > 8 && !out.some(x => x.title === title)) out.push({ title, source });
    if (out.length === 5) break;
  }
  return out;
}
const INDIA = /Kolkata|Calcutta/.test(Intl.DateTimeFormat().resolvedOptions().timeZone);
const way = (name, url, when) => ({ name, when, get: async s => parse(await net.text(url, s), name) });
// want(): auto (by the time zone), india, world or off.
const createNews = ({ pick = w => w, want = () => 'auto' } = {}) => { const home = () => want() === 'india' || want() === 'auto' && INDIA, world = () => want() !== 'off' && !home(); return createSwitch({ id: 'news', name: 'News', every: 900e3, staleAfter: 12 * 3600e3, timeout: 12e3, good: v => v.length > 0, ways: pick([
  way('The Hindu', 'https://www.thehindu.com/news/national/feeder/default.rss', home),
  way('Times of India', 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms', home),
  way('BBC News', 'https://feeds.bbci.co.uk/news/world/asia/india/rss.xml', home),
  way('BBC News', 'https://feeds.bbci.co.uk/news/world/rss.xml', world),
  way('The Guardian', 'https://www.theguardian.com/world/rss', world),
]) }); };
module.exports = { createNews, parse };
