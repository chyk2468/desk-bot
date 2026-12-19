// Outside text is only ever shown, so make it plain and short: no control, invisible or direction-changing characters.
module.exports = (v, max) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]+/g, ' ')
  .replace(/[\u00ad\u200b\u2060-\u2064\ufeff]+/g, '').replace(/\s{2,}/g, ' ').trim().slice(0, max).toWellFormed();
