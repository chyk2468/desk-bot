# Every situation, and what wins

Decided in `next/mind.js`, checked in `mind.test.js`. Rows marked *page* are decided by `index.html`, rows marked *server* by `server.js`, `care.js` or `life.js`.

## Order (first true one wins)
1. Laptop not reachable
2. Claude needs Allow or Deny
3. You touched the robot (3 to 5 seconds)
4. Claude asked a question, first minute
5. Your question to Claude is being answered; focus timer just ended (8 seconds)
6. Meeting card: 10 minutes before to 2 minutes after the start, until "Got it"
7. Claude's question, after the first minute
8. Battery: first 30 seconds of 20% and of 10%, then short reminders; all the time at 5%
9. **Focus time. Everything below waits.**
10. WhatsApp, then mail
11. Water card
12. Fixed, errors, welcome back, Claude finished
13. Weather: storm, rain soon, very hot
14. Break card
15. Meals, eyes, stretch, morning brief, end of day, bedtime
16. Short asides: past midnight, laptop hot, Claude limit
17. What Claude is doing; Claude went quiet
18. In a meeting; PIN missing
19. Someone waits for a reply; a source needs you; no fresh updates
20. Music
21. You are away
22. Calm: limit used up, or the app you are in

## What `decide()` returns
`mood` and `say` always; the rest only when needed.

| Field | Meaning for the page |
|---|---|
| `card` | `water`, `rest`, `meeting`, `meal` or `nudge`: show its buttons, on any page |
| `page` | Go to this page now: `today`, `claude`, `connections` (`music` and `mail` are possible names). There for at most 20 seconds and once an hour per reason; go back to Home when it disappears. Ignore it if the screen was touched in the last 60 seconds, a panel or game is open, or a text box is in use. |
| `link` | Tapping the words opens this page (`mail` is the mail list). There as long as the words are. |
| `quiet` | No sound and no voice for this mood |
| `urgent` | May break into a game. Everything else waits until the game ends. |

Use `createMind(localStorage)`, so a refresh does not repeat what was said. `gotIt()` without an argument means the meeting on screen.

## Claude
| Situation | Mood | Words | Card | Sound | Page |
|---|---|---|---|---|---|
| Wants to use a tool | ask | Hey! Claude needs your OK | Allow popup | ask | any, urgent |
| Same, over a minute | impatient | Claude has been waiting 2 minutes for your OK | Allow popup | impatient | any, urgent |
| Same, phone has no PIN | ask | Claude needs your OK. Tap me for the PIN | none | ask | any, urgent |
| Question on the laptop | question | Claude asked you something. Answer on the laptop | none | question | claude |
| Reading, searching, thinking, writing | read, search, think, work | Claude is reading files | none | soft, at most every 20 s | tap: claude |
| Went quiet | quiet | Claude went quiet. It may need your OK | none | quiet | tap: claude |
| One error; three in a row; fixed | worried; dizzy; relieved | Uh oh, an error. Claude is on it | none | its own | stays |
| Short job done; long job done | excited; proud | Claude just finished! | none | its own | tap: claude |
| Limit at 90% | lowbatt, 15 s, once per window | 5-hour Claude limit is at 92%. Resets 5:30 PM | none | lowbatt | claude |
| Limit used up | lowbatt, 30 s, once per window; then calm | Weekly Claude limit is used up. Back Thu, 5:30 PM | none | lowbatt | claude |
| Limit starts again | welcome | Your 5-hour Claude limit is fresh again | none | welcome | stays |

## Your day
| Situation | Mood | Words | Card | Sound | Page |
|---|---|---|---|---|---|
| Meeting soon | meeting | Stand-up in 8 minutes | Got it | meeting | tap: today; urgent in the last 2 minutes |
| Two meetings at once | meeting | The next one shows after "Got it" | Got it | none again | tap: today |
| In a meeting (2 hours or shorter) | calm | In Stand-up until 3:30 PM | none | none | tap: today |
| Water | thirsty | Water time! Glass 2 of 6 | Drank it, Later | thirsty | any |
| Break | dance | You've worked 95 minutes. Take a little rest | Breathe, Play, Joke, Not now | dance has none | any |
| Meal starts | hungry | Lunch time, Asha! Go eat (Until 2:00 PM) | Going now, Done, 20m later | hungry | any |
| Meal ends within 30 minutes | hurry | Lunch ends in 30 mins — hurry up! | Going now, Done, 20m later | hurry, also in focus time | any |
| Eating | eat | Enjoy your lunch. Tap when back | I'm back | eat | any |
| Eyes; stretch | eyes; stretch | Close your eyes for 20 seconds | none; Okay | its own | any |
| Morning brief | brief | Good morning! 31° and cloudy, rain around 5 PM. Today: 2 meetings, 1 to-do | Okay, My to-dos | brief | today |
| End of day; bedtime | diary; bedtime | Bedtime. Tomorrow is a new day | Okay | its own | any |
| Focus time | focus | Focus time: 12 min left | none | none | stays |
| Focus ended | proud | Focus done! Plus 5 coins. Rest 5 minutes | none | proud | stays |
| WhatsApp | chat | WhatsApp from Ravi and 1 more | none | chat | tap: today |
| Mail | surprised, then mail | New mail from Asha | none | surprised, mail | tap: mail |
| Reply over a day late | guilty, 10 s every 15 minutes | Asha is still waiting for your reply | none | none | tap: mail |
| Mail, WhatsApp, meals, water or breaks switched off | none | none | none | none | none |

## Weather and music
| Situation | Mood | Words | Card | Sound | Page |
|---|---|---|---|---|---|
| Rain within 3 hours, dry now, 6 AM to 10 PM | brief, 20 s, once | Rain around 5 PM. Take an umbrella | none | brief | today |
| Storm within 3 hours, or now | worried, 20 s, once | Storm around 6 PM. Stay in if you can | none | worried | today |
| Feels 40° or more, 9 AM to 6 PM | sweat, 20 s, once a day | Feels like 43° outside. Stay cool and drink water | none | sweat | today |
| Already raining, snow, fog | none: the sky shows it | none | none | none | none |
| Forecast older than 3 hours, or nobody here | no warning | none | none | none | none |
| Music and nothing else | sing (a gentle dance) | Playing Song by Band | none | none, never over music | tap: music |
| Gap between songs | stays for 5 s | stays | none | none | stays |

## Laptop, phone and connections
| Situation | Mood | Words | Card | Sound | Page |
|---|---|---|---|---|---|
| Laptop off, asleep, or hotspot off | offline | I can't reach your laptop. Is it awake, and on the same network as me? | none | offline | stays |
| A short gap (3 missed answers) | unchanged | unchanged | none | none | stays |
| Connected again after 10 s or more | welcome, 4 s | There you are! We are connected again | none | welcome | stays |
| First seconds | idle | Looking for your laptop… | none | none | home |
| First run, no PIN | idle | Hi! Tap me to set a PIN | none | none | tap robot: PIN |
| PIN exists, not on this phone | idle | Tap me and enter your PIN to see everything | none | none | tap robot: PIN |
| You are away (5 minutes) | sleep | You're away, so I'm napping | none | sleep | home |
| You are back | welcome | Welcome back! | none | welcome | home |
| Battery 20%, 10%, 5% | lowbatt | Laptop battery is at 15%. Plug it in! | none | first time only | urgent at 5% |
| Laptop very busy for 10 s | sweat | Phew, your laptop is working really hard | none | once | stays |
| Past midnight | yawn, 6 s every 4 minutes | It's past midnight. Sleep soon? | none | none | stays |
| Source on, on backup, off, or one stale | none | none | none | none | Connections shows it |
| Source needs you | quiet, 12 s; each once a week, never two in 12 hours | WhatsApp needs you: (its note) | none | none | connections |
| Two or more stale (internet down) | quiet, 12 s, every 6 hours | No fresh updates right now. Showing the last ones | none | none | tap: connections |

## Two things at once
- **Message while a water or break card is up:** the message takes 8 to 10 seconds, then the card returns.
- **Message while Claude asks, a meeting card is up, or focus time runs:** it keeps its place for 10 minutes, then shows.
- **Two people write:** the newest name "and 1 more".
- **Meeting running:** water, breaks, meals and weather wait. Messages show without sound.
- **Night (midnight to 6) and nobody at the laptop for 30 minutes:** everything still shows, nothing makes a sound, Claude's requests included.
- **Game in progress** (*page*): only `urgent` breaks in. Wanted from the page, not built yet: today only Claude's request does.
- **Popup while typing** (*page*): the Allow popup opens over the box, its buttons wait 0.9 seconds, and the typed text should still be there afterwards. Wanted, not built yet: a page refresh waits until the box is closed.
- **Reminder while a card is up** (*server*): `life.js` sends no new one over a water or break card.
- **Phone screen was off** (*page*): the first answer brings everything up to date. Old mail and chats are not announced as new.

## Laptop events and the visit
| Situation | Mood | Words | Card | Sound | Page |
|---|---|---|---|---|---|
| Charger goes in (once in 10 minutes) | charge, 5.5 s | Power's on! Charging from 43% | none | its own | stays |
| A download finishes | parcel, 8 s | Download finished: notes.pdf | none | its own | stays |
| First hello of the day, before noon | wake, then the sky comes on | Good morning! I'm right here with you | none | its own | stays |
| Mail, meeting, meal, or a big job done, while you are at the laptop | walks to the laptop screen | the same words, in a bubble | stays on the phone | none | stays |
| Water, stretch or a rest is due, while you are at the laptop | walks over with a glass, its arms up, or a yawn | the same words, in a bubble | stays on the phone | its own | stays |
| Every 20 minutes of work | walks over and closes its eyes with you | Close your eyes for 20 seconds, a countdown, then Done! Open your eyes | none | chime when the 20 seconds are over | stays |
| Your pull request is merged | trophy, 10 s | Merged! Add login (shop) | none | its own | stays |
| Checks fail, or pass again | helmet, 10 s; relieved, 6 s | Checks failed: shop; Checks pass again: shop | none | its own | stays |
