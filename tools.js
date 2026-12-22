// What an AI may do with Desk Bot, in one place: the robot's own brain (brain.js) and AI apps (mcp.js) use the same tools.
const { OPTIONS, allowed } = require('./public/options.js'), { MEALS } = require('./public/meals.js');
const MOODS = ['hello', 'happy', 'proud', 'worried', 'thinking', 'love'];
// Only the owner decides who sees the mail, so no AI can change these settings.
const { brain, reader, ...SETTINGS } = OPTIONS;
const text = (description, o) => ({ type: 'string', description, ...o }), ids = { id: text('The id of the to-do, from get_desk') }, time = d => text(d, { pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' });
const READ = { readOnlyHint: true, openWorldHint: false }, SAFE = { readOnlyHint: false, destructiveHint: false, openWorldHint: false }, values = Object.entries(SETTINGS).map(([k, [label, opts]]) => `${k} (${label}): ${opts.map(o => o[0]).join(', ')}`).join('; ');
// name: [what it is for, inputs, run, hints, inputs that must be there (all when missing)]
// bot(change) makes the change and gives the desk back; who() names the AI that speaks through the robot.
const createTools = (bot, who) => ({
  get_desk: ['See the to-do list with ids, focus timer, water, meal times, weather, settings, and whether the phone is connected.', {}, () => bot(), READ],
  robot_say: ['Make the desk robot say a short message on its phone screen, for example when a long job is done. It waits while the owner is in a focus session or a meeting, and is dropped if it cannot be shown within a minute.', { message: text('What to say, in a few words', { maxLength: 120 }), mood: text('How the robot acts', { enum: MOODS }) },
    a => bot({ to: 'say', text: a.message, mood: a.mood, from: who() }), SAFE, ['message']],
  add_todo: ['Add a to-do. A day or time in the words, like "tomorrow 5pm" or "on Friday", becomes its date.', { text: text('The to-do', { maxLength: 120 }) }, a => bot({ to: 'life', did: 'todo', text: a.text, quick: true }), SAFE],
  finish_todo: ['Mark a to-do as done. Only when the owner says it is done.', ids, a => bot({ to: 'life', did: 'finish', id: a.id }), SAFE],
  edit_todo: ['Change the words of a to-do.', { ...ids, text: text('The new words', { maxLength: 120 }) }, a => bot({ to: 'life', did: 'rename', id: a.id, text: a.text }), SAFE],
  remove_todo: ['Delete a to-do. This cannot be undone.', ids, a => bot({ to: 'life', did: 'remove', id: a.id }), { ...SAFE, destructiveHint: true }],
  start_focus: ['Start the focus timer. The robot holds back popups until it ends.', { minutes: { type: 'integer', minimum: 5, maximum: 90, description: 'How long' } }, a => bot({ to: 'life', did: 'focus', minutes: a.minutes }), SAFE],
  stop_focus: ['Stop the focus timer.', {}, () => bot({ to: 'life', did: 'unfocus' }), SAFE],
  drank_water: ['Count one glass of water.', {}, () => bot({ to: 'care', did: 'drank' }), SAFE],
  set_meal_time: ['Change when a meal starts and ends.', { meal: text('Which meal', { enum: Object.keys(MEALS) }), opens: time('24-hour time, like 12:00'), closes: time('24-hour time, like 14:00') }, async a => {
    if (a.opens >= a.closes) throw new Error('It must start before it ends.'); const now = (await bot()).settings.cfg.meals; return bot({ to: 'settings', set: { meals: { ...now, [a.meal]: [a.opens, a.closes] } } }); }, SAFE],
  change_setting: [`Change one setting of the robot. Settings and their values: ${values}.`, { name: text('Which setting', { enum: Object.keys(SETTINGS) }), value: text('The new value') }, a => {
    if (!(a.name in allowed({ [a.name]: a.value }))) throw new Error(`${a.name} can be: ${SETTINGS[a.name][1].map(o => o[0]).join(', ')}`); return bot({ to: 'settings', set: { [a.name]: a.value } }); }, SAFE],
});
const need = tool => tool[4] || Object.keys(tool[1]);
// Checks what an AI sent before anything runs. Gives the problem in words, or nothing.
function wrong(name, tool, a) {
  const props = tool[1]; for (const k of need(tool)) if (a[k] === undefined) return `${k} is missing`;
  for (const k in a) { const p = props[k], v = a[k]; if (!Object.hasOwn(props, k)) return `${k} is not an input of ${name}`; if (p.type === 'string' ? typeof v !== 'string' || !v.trim() : !Number.isInteger(v)) return `${k} must be a ${p.type === 'string' ? 'text' : 'whole number'}`;
    if (p.enum && !p.enum.includes(v)) return `${k} can be: ${p.enum.join(', ')}`; if (p.maxLength && v.length > p.maxLength) return `${k} can have at most ${p.maxLength} characters`; if (p.pattern && !new RegExp(p.pattern).test(v)) return `${k} must look like 14:00`; if (p.minimum && (v < p.minimum || v > p.maximum)) return `${k} must be ${p.minimum} to ${p.maximum}`; }
  return '';
}
const schema = tool => ({ type: 'object', properties: tool[1], required: need(tool), additionalProperties: false });
module.exports = { createTools, wrong, schema, text, READ, SAFE, SETTINGS };
