# Every situation, and what wins

Decided in `public/mind.js`, checked in `mind.test.js`. Rows marked *page* are decided by `index.html`, rows marked *server* by `server.js`, `care.js` or `life.js`.

## Order (first true one wins)
1. Laptop not reachable
2. Claude needs Allow or Deny
3. You touched the robot (3 to 5 seconds)
4. Claude asked a question, first minute
5. Your question to Claude is being answered; focus timer just ended (8 seconds)
6. Meeting card: 10 minutes before to 2 minutes after the start, until "Got it". Sport: from 15 minutes before you must leave until you answer
7. Claude's question, after the first minute
8. Battery: first 30 seconds of 20% and of 10%, then short reminders; all the time at 5%
9. Focus time is over and it was for a to-do: is it finished?
10. **Focus time. Everything below waits.**
11. A to-do with a time, from 10 minutes before to 30 after; an exam or interview: the evening before, on the day, and when to leave
12. WhatsApp, then mail; at 11 AM and 5 PM who waits for an answer
13. Medicine card, then the meal card, then the water card
14. Fixed, errors, welcome back, Claude finished
15. Weather: storm, rain soon, very hot; fresh air once a day after 30 minutes of sitting
16. No more coffee (once), how the gym was (at most once an hour); break card; after the daily nudges, how was today, a worry from another day, the first meeting
17. Meals, eyes, stretch, morning brief, end of day, bedtime
18. Short asides: past midnight, laptop hot, Claude limit
19. What Claude is doing; Claude went quiet
20. In a meeting; PIN missing
21. The best next step (`bestStep()`): the words are about you, even while Claude works or music plays
22. Music
23. You are away
24. Calm: limit used up, or the app you are in

## What `decide()` returns
`mood` and `say` always; the rest only when needed.

| Field | Meaning for the page |
|---|---|
| `card` | `water`, `rest`, `meeting`, `meal`, `med`, `gym`, `gymdone`, `meet`, `mood`, `worry` or `nudge`: show its buttons, on any page |
| `why` | Why it says this. Tapping the words shows it. |
| `about` | The id of the event or to-do in the words, so Home does not show it twice |
| `page` | Go to this page now: `today`, `claude` (`music` and `mail` are possible names). There for at most 20 seconds and once an hour per reason; go back to Home when it disappears. Ignore it if the screen was touched in the last 60 seconds, a panel or game is open, or a text box is in use. |
| `link` | Tapping the words opens this page (`mail` is the mail list, `todos` the to-do list, `body` and `mind` their menus). There as long as the words are. |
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
| Reading, searching, thinking, writing | read, search, think, work | your best next step: only the robot's look shows Claude | none | soft, at most every 20 s | tap: claude |
| Went quiet | quiet | Claude went quiet. It may need your OK | none | quiet | tap: claude |
| One error; three in a row; fixed | worried; dizzy; relieved | your best next step: only the face shows it | none | its own | stays |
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
| Break | sit | You've worked 95 minutes. Take a little rest | Move, Breathe, Play, Not now (no Move when unwell) | sit | any |
| 50 minutes of sitting, and a pause in typing | stretch | Time to move! Two minutes with me? | Move with me, Not now (3 times: quiet until tomorrow) | stretch | any |
| Guided moves | each move has its own | 1 of 5; the name, how, and what comes next | Stop, Skip this one | a beep for the last 3 seconds | stays; a request from Claude stops the clock |
| Medicine time | med, for 15 minutes, again after 20, up to 3 hours | Time for Vitamin D | Taken (with Undo), 15m later | med | any, also with the laptop off |
| Gym or other sport in the calendar | meeting | Gym at 6:00 PM. Leave by 5:45 PM | I'm going, Not today | meeting | any |
| It is over, up to 3 hours | welcome | How was Gym? | Done, Short one, Missed it | welcome | any |
| The week's goal is reached; a new best weight | trophy, 8 s | Your week is full! 4 of 4 | none; Undo for a new best | trophy | stays |
| Unwell today | calm | Rest today. Water, food and sleep come first | none | none | tap: Body |
| Meal starts | hungry | Lunch time, Asha! Go eat (Until 2:00 PM) | Going now, I ate, Skip, 20m later | hungry | any |
| Meal ends within 30 minutes | hurry | Lunch ends in 30 mins — hurry up! | Going now, I ate, Skip, 20m later | hurry, also in focus time | any |
| Eating | eat | Enjoy your lunch. Tap when back | I'm back, then: Ate well, Something small, Skipped | eat | any |
| Eyes | eyes | Close your eyes for 20 seconds | none | its own | any |
| Morning brief | brief | Good morning! 31° and cloudy, rain around 5 PM. Today: Project review at 12:00 PM, DBMS, answer Ravi and 1 more | Okay, My to-dos | brief | today |
| End of day | diary | Today: 3 to-dos and 2 Claude jobs done, 5 glasses of water | Okay | its own | any |
| Bedtime | bedtime | Asleep by 11:45 PM, you get 6½ hours (an early event or your usual mornings; without them: Shall we slow down together?) | Wind down with me, 15 more minutes | its own | any |
| Wind down (*page*) | breathe; keep; bedtime; sleep | One minute of breathing; Anything on your mind for tomorrow?; Tomorrow starts with...; Good night | Leave it with me, Nothing; Good night | soft | a dim clock until a touch, medicine, or the morning |
| From 2 hours before bedtime to 4 hours after, once | listen, 15 min, again after an hour | How was today, Asha? | five faces, Skip | listen | any |
| Okay, good or great | relieved or laugh | I'm glad. One good thing from today? | Write it down, Not now | its own | stays |
| Low or awful | hug, 2 min | Some days are heavy. You wrote on Sunday: "..." | Breathe, Stay with me, Talk to someone | hug | stays |
| Third hard day in a week | hug | It has been hard for some days. Talking to someone can really help | the same, Talk to someone first | hug | stays |
| A worry from another day, 9 AM to 8 PM | keep, 10 min, again after 4 hours | You left something with me. Look at it now? (never its words) | Look now, Keep until tomorrow | keep | any |
| I need a minute; Stay with me (*page*, *server*) | stay | 8 quiet minutes left; I'm here | none; a tap on the words ends it | none | a meeting in 2 minutes or a battery at 5% still comes. Claude asks on the laptop |
| Slow breathing: in 4 seconds, out 6 | breathe | Breathe in; Breathe out | none; a tap on the words stops it | two soft tones | stays |
| Focus time | focus | DBMS assignment. 12 min left | none | none | stays |
| Focus time for a to-do is over | question | Is “DBMS assignment” finished? | Yes, done; Not yet | question | any |
| A to-do with a time, 10 minutes before | meeting | Call the bank at 3:05 PM | Done, In an hour | meeting | any |
| Exam or interview tomorrow, from 5 PM; again after 90 minutes | keep, 10 min | DBMS exam is tomorrow at 10:00 AM. Shall we get everything ready? | Get ready, Later | keep | any |
| Exam or interview today, when not all set; 20 minutes before you must leave | meeting | DBMS exam at 10:00 AM. Leave by 9:20 AM | On my way, My list | meeting | any |
| Sunday from 5 PM, once | diary | Sunday, Asha. Shall we look at your week? | Look at it, Not now | its own | any |
| Focus ended | proud | Focus done! Plus 5 coins. Rest 5 minutes | none | proud | stays |
| WhatsApp | chat | WhatsApp from Ravi and 1 more | none | chat | tap: today |
| Mail, not from 11 PM to 7 AM | surprised, then mail | New mail from Asha; for people who come first: Asha: what it says, or the subject | Open it, Later | surprised, mail | any |
| 11 AM and 5 PM, only if somebody waits | mail | Mail time. Ravi and Kiran wait for your answer | Look now, Not now | mail | any |
| Reply over a day late | calm | Reply to Asha. It has waited 2 days | none | none | tap: mail |
| First time, or before you said what to help with | welcome, 10 minutes, once a day | Hi! We have not met properly. What's your name? | Let's start, Later | welcome | any |
| Nothing urgent | calm | the best next step; with none, now and then one true thing it remembers | none | none | tap: what it is about, or why |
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
| A source is on, on backup, stale or off | none | none | none | none | Settings > Connections shows it |
| Source needs you | none: it never uses the robot's face or words | none | none | none | amber dot on Settings |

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
| Every 20 minutes of work | walks over and closes its eyes with you; the phone shows only the countdown | Close your eyes for 20 seconds, a countdown, then Done! Open your eyes | Skip | chime, and a bright flash on both screens | stays |
| Your pull request is merged | trophy, 10 s | Merged! Add login (shop) | none | its own | stays |
| Checks fail, or pass again | helmet, 10 s; relieved, 6 s | Checks failed: shop; Checks pass again: shop | none | its own | stays |
