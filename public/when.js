// Finds the day and time in a to-do: "DBMS Friday 5pm" becomes "DBMS", Friday at 5:00 PM. Used by the phone (to show it while you type) and by the laptop.
(function (root) {
  const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const M = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)', PRE = '(?:(?:by|on|before|due|this) )?';
  const TIME = '(?:(?:at|by|before) )?(?:(\\d{1,2})(?:[:.](\\d{2}))? ?(am|pm)|([01]?\\d|2[0-3]):([0-5]\\d))', at0 = (now, add = 0) => { const t = new Date(now); t.setHours(0, 0, 0, 0); t.setDate(t.getDate() + add); return t; };
  // Short names like "sat" and "sun" are also plain words, so they count only after "on" or "by", before a time, or at the end.
  const SHORT = `(?:(?:by|on|before|due|this) (sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)|(sun|mon|tues?|wed|thu(?:rs?)?|fri|sat)(?= ${TIME}|$))`;
  const RULES = [
    ['in (\\d{1,3}|an?) (min(?:ute)?s?|hours?|hrs?|days?|weeks?)', (m, now) => { const n = +m[1] || 1, u = m[2][0]; return u === 'm' || u === 'h' ? { at: Math.ceil((now + n * (u === 'm' ? 6e4 : 36e5)) / 6e4) * 6e4 } : { day: at0(now, n * (u === 'w' ? 7 : 1)) }; }],
    [`${PRE}(?:the )?day after tomorrow`, (m, now) => ({ day: at0(now, 2) })], [`${PRE}(?:tomorrow|tmrw?|tmw)`, (m, now) => ({ day: at0(now, 1) })],
    [`${PRE}tonight`, (m, now) => ({ day: at0(now), time: [20, 0] })], [`${PRE}today`, (m, now) => ({ day: at0(now) })],
    // "next Friday" is the one in the week after this one, when this week still has a Friday.
    [`${PRE}(next )?(${DAYS.join('|')})`, (m, now) => weekday(DAYS.indexOf(m[2]), now, m[1])], [`(?:(?:by|on|before|due) )?next (sun|mon|tue|wed|thu|fri|sat)`, (m, now) => weekday(DAYS.findIndex(d => d.startsWith(m[1])), now, true)], [SHORT, (m, now) => weekday(DAYS.findIndex(d => d.startsWith((m[1] || m[2]).slice(0, 3))), now)],
    [`${PRE}(\\d{1,2})(?:st|nd|rd|th)? ${M}`, (m, now) => date(+m[1], MONTHS.indexOf(m[2].slice(0, 3)), now)], [`${PRE}${M} (\\d{1,2})(?:st|nd|rd|th)?`, (m, now) => date(+m[2], MONTHS.indexOf(m[1].slice(0, 3)), now)],
    ['(?:by|on|before|due) (\\d{1,2})/(\\d{1,2})', (m, now) => date(+m[1], m[2] - 1, now)],
  ].map(([re, f]) => [new RegExp(`(?:^|\\s)${re}(?=[\\s,.!]|$)`, 'i'), f]);
  const CLOCK = [[new RegExp(`(?:^|[\\s,])${TIME}(?=[\\s,.!]|$)`, 'i'), m => { if (m[4]) return [+m[4], +m[5]]; const h = +m[1], mm = +(m[2] || 0); return h < 1 || h > 12 || mm > 59 ? null : [h % 12 + (/pm/i.test(m[3]) ? 12 : 0), mm]; }],
    // "at 5" is the afternoon, "at 9" the morning.
    [/(?:^|[\s,])at (\d{1,2})(?=[\s,.!]|$)/i, m => +m[1] >= 1 && +m[1] <= 12 ? [m[1] < 8 ? +m[1] + 12 : +m[1], 0] : null], [/(?:^|[\s,])(?:at |by )?noon(?=[\s,.!]|$)/i, () => [12, 0]]];
  function weekday(n, now, next) { let add = (n - new Date(now).getDay() + 7) % 7; const left = (7 - new Date(now).getDay()) % 7; if (next && add <= left) add += 7; return { day: at0(now, add), week: !next && add === 0 }; }
  function date(d, m, now) { const t = at0(now), y = t.getFullYear(), make = y => new Date(y, m, d), ok = make(y); if (m < 0 || m > 11 || d < 1 || ok.getMonth() !== m) return null; return { day: ok < t ? make(y + 1) : ok }; }
  // Gives { text, at, allDay }, or only { text } when there is no day or time in it. With allDay, `at` is the end of that day.
  function parse(raw, now) {
    let text = String(raw ?? '').trim(), low = text.toLowerCase(), found = null, time = null;
    const take = m => { text = text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length); low = text.toLowerCase(); };
    for (const [re, f] of RULES) { const m = re.exec(low), r = m && f(m, now); if (r) { found = r; take(m); break; } }
    if (!found?.at) for (const [re, f] of CLOCK) { const m = re.exec(low), r = m && f(m); if (r) { time = r; take(m); break; } }
    if (!found && !time) return { text: String(raw ?? '').trim() };
    time ||= found?.time; let at = found?.at;
    if (!at) { const d = new Date(found?.day || at0(now)); d.setHours(...(time || [23, 59]), 0, 0); if (time && +d <= now && (!found || found.week)) d.setDate(d.getDate() + (found ? 7 : 1)); at = +d; }
    text = text.replace(/\s+/g, ' ').replace(/\s+([,.!])/g, '$1').replace(/^[\s,]+|[\s,]+$/g, '').replace(/ (?:by|on|at|due|before|for)$/i, '');
    return { text: text || String(raw).trim(), at, ...(!time && !found?.at && { allDay: true }) };
  }
  // The order you would do them in: due within two days first, then those without a day, then the later ones. Finished ones go last.
  const byDay = (list, now) => { const rank = t => t.done ? 3 : !t.at ? 1 : t.at - now < 48 * 36e5 ? 0 : 2; return [...list || []].sort((a, b) => rank(a) - rank(b) || (rank(a) % 2 ? 0 : a.at - b.at)); };
  Object.assign(root, { parseWhen: parse, byDay });
})(typeof window === 'undefined' ? module.exports : window);
