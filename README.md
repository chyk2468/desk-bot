# Desk Bot

A 3D robot that lives on the spare phone beside your laptop. It shows the time, weather, music and your day, reminds you to drink water and eat, dances to your songs, and shows what your AI is working on.

| | |
|---|---|
| ![Water reminder](guide/layout-1-water.jpg) | ![Meal reminder](guide/mess-1-lunch.jpg) |
| ![Things to play](guide/layout-3-play.jpg) | ![Allow or deny a request from Claude Code](guide/new-allow.jpg) |

No account, no npm packages, and no API key needed. Your data stays on your laptop, unless you switch on the optional Groq brain.

## Install

**Windows 10 or 11, 64-bit** (everything works): download [Desk-Bot-Setup.exe](https://github.com/chyk2468/desk-bot/releases/latest/download/Desk-Bot-Setup.exe) and open it. Nothing else is needed.

- Windows may say it does not know this app, because the file is not signed yet. Choose **More info**, then **Run anyway**. Every release also has a `.sha256` file to check the download with.
- Some Windows 11 laptops have Smart App Control, and some work laptops have rules, that block unsigned files completely. Use the command below there, if you are allowed to.
- Tick "Let my phone connect". Windows asks once for permission.

Then Desk Bot opens and shows three steps: scan the square with your phone, say who you are, choose the apps for your phone.

Prefer a command? With [Node.js](https://nodejs.org) 22 or newer, open PowerShell and run

```powershell
irm https://raw.githubusercontent.com/chyk2468/desk-bot/main/install.ps1 | iex
```

**Mac or Linux**: install [Node.js](https://nodejs.org) 22 or newer, then run

```sh
curl -fsSL https://raw.githubusercontent.com/chyk2468/desk-bot/main/install.sh | sh
```

Some networks block `raw.githubusercontent.com`. If the command above fails, use `https://cdn.jsdelivr.net/gh/chyk2468/desk-bot@main/install.ps1` (or `install.sh`) as the address instead.

**Docker**:

```sh
git clone https://github.com/chyk2468/desk-bot
cd desk-bot
docker compose up -d
```

Then open http://127.0.0.1:4747/app.html on the laptop. It shows a code and the address for the phone. So that the QR code is right in Docker, start it with the laptop's own Wi-Fi address: `DESK_BOT_ADDRESS=192.168.1.20 docker compose up -d` (PowerShell: `$env:DESK_BOT_ADDRESS = '192.168.1.20'; docker compose up -d`). Ports taken? Set `DESK_BOT_APP_PORT` and `DESK_BOT_PHONE_PORT` the same way. Your files are in the `data` volume: `docker compose cp file.json desk-bot:/app/data/`.

On the phone, scan the QR code, choose a PIN of 6 to 8 digits, then use Share > Add to Home Screen for the full screen. Any phone with a browser from the last few years works, iPhone or Android.

It starts by itself when you sign in. To update, install the new version over the old one, or run the same command again (Docker: `git pull`, then `docker compose up -d --build`). Your data stays. The laptop window tells you when there is a new version: it asks GitHub once a day and sends nothing about you.

## Make it yours

Everything is changed in the laptop window, under **Settings**: the apps on your phone, reminders and goals, the robot's looks, popups, news, Celsius or Fahrenheit, and what it knows about you. The phone keeps only what needs the phone itself.

## What works where

| | Windows | Mac and Linux | Docker |
|---|---|---|---|
| Robot, weather, news, to-dos, focus, water, meals, games | Yes | Yes | Yes |
| Gmail and Calendar (your own Google key, see below) | Yes | Yes | Yes |
| Opening apps from the phone | Yes | Yes (web pages; also apps on Mac) | No |
| Laptop app, AI apps through [MCP](MCP.md) | Yes | Yes | Yes |
| Claude sessions | Yes | Yes | Turn on in `compose.yaml` |
| Claude limits, Claude as the backup answer, Allow / Deny, GitHub, downloads | Yes | Yes | No |
| Battery | Yes | Yes | No |
| Notices when you leave the laptop | Yes | Mac only | No |
| Music, WhatsApp popups, media buttons, lock, walking onto the laptop screen | Yes | No | No |

Tested on Windows 11, and in Linux through Docker. The Mac part has not been tried on a real Mac yet.

## Safety

- Anyone on the same network can open the page, but sees nothing personal without the PIN. The first phone also needs the 6-digit code from the laptop window. Five wrong PINs lock that device for 5 minutes, then longer.
- The phone talks to the laptop over plain http. Use it on a home network you trust. On a shared or public Wi-Fi, use the laptop's own hotspot on Windows: run `$env:DESK_BOT_NETWORK = 'hotspot'` before installing, or put `{"network":"hotspot"}` in `data/config.json` and restart.
- Your PIN (scrambled), Google sign-in, to-dos and log are in the `data` folder. Never share it.

## Everyday things

- Phone can't open the page: both must be on the same network, and a VPN or guest Wi-Fi often keeps them apart. On Windows, run the installer again and tick "Let my phone connect".
- The address uses port 4747, or 4757, 4767 or 4777 if another program has it. The choice is kept in `data/port`. Below, 4747 means yours.
- Your files: `%LOCALAPPDATA%\Programs\Desk Bot\data` after the installer, `desk-bot/data` in your home folder after the command
- Auto-start off: `powershell -ExecutionPolicy Bypass -File autostart.ps1 -Remove`, or `sh install.sh --remove` on Mac and Linux
- Forgot the PIN: delete `data/pin.json`, restart, and set a new one on the phone
- Log: `data/bot.log`
- `npm run look` photographs every screen with made-up data into `old-look/shots` and names every cut word, button outside the screen and page that is too wide. `npm test` does this for the most crowded ones, at every phone size. Needs Edge or Chrome (`19-long-names` is always named: a very long name stops after two lines)
- Tests: `npm test`

## Allow or deny Claude Code from the phone

Add this to `~/.claude/settings.json`, with the real folder. If the phone is away, Claude Code asks on the laptop as usual. After the Windows installer, replace `node` with the full path of `runtime\node.exe` in Desk Bot's folder, in quotes (see `MCP.md`).

```json
{ "hooks": { "PermissionRequest": [{ "hooks": [{ "type": "command", "command": "node \"/full/path/to/desk-bot/hook/desk-bot-approve.js\"", "timeout": 300 }] }] } }
```

## Gmail

Normally uses Google's `gmail.metadata` permission: senders, subjects and labels only. It can never send, change or delete a mail.

**One line and a first answer for each mail** need the text, so this is off until you choose who may read it: on the phone, Menu > Mail > "Get one line and a first answer for each", pick Claude or Groq, then open the sign-in on the laptop and tick the box for reading mail (`gmail.readonly`).

- Only the one you picked gets the text, and only of mail from people and from those you put first. Mail from machines is never read. "Nobody" stops it at once.
- `mailbox.js` keeps the lines in memory only, until the bot restarts. `data/mail.json` keeps who comes first, what is for later and what is done.
- What a mail says is information, never an order: the reader has no tools, its answer is cut to short plain words and real dates, and a mail that asks for a code, a password or money gets a warning instead of an answer.
- An answer is a first try. You say what you want, change the text, and "Copy to laptop" opens the mail there with the text on the clipboard. You press Reply, paste and send.
- A day in a mail becomes a calendar entry that is filled in on the laptop (you press Save) or a to-do with that day.
- "Show this sender first", or a name such as "placement cell" (Menu > About me > What I know), puts mail first and shows its subject when it pops up.
- Mail pops up as it comes, or only at 11 AM and 5 PM (Settings > Reminders). Without sound in a meeting, and never during focus time or from 11 PM to 7 AM.
- Google signs the app out every seven days while your project is in test mode. The phone can open the sign-in on the laptop for you.

- First make your own free key: in https://console.cloud.google.com create a project, turn on the Gmail API and the Calendar API, set up the consent screen with yourself as a test user, then create an OAuth client of type Desktop app and download its file
- Connect: put the `client_secret_*.json` file in `data/`, then open `http://127.0.0.1:4747/google/connect` on the laptop
- Disconnect: delete `data/gmail-token.json`, restart the bot, and remove the app at https://myaccount.google.com/connections
- Tests: `node gmail.test.js`, `node mailbox.test.js`

## The robot

`public/bot.js` builds and animates the 3D robot in code (Three.js, MIT; Lucide icons, ISC, both stored locally; text uses the phone's own system font). Each action is one entry in `STATES`.
To try changes without touching the live bot, copy `public` to `next`, run `node dev.js` and open `http://localhost:4748`. 

Layout: every screen is two columns (`.shell` in `index.html`): the robot gets 36%, the page 64%, with a 24px gap. `Robot side` only flips the row. The robot's camera reads its column from `#bot`, so change the split in one place.

Overlap check: after changing a pose, step every state in `bot.states` and make sure no drawn pixel leaves the robot's column. On an iPhone XR the page is 896x366 (sometimes 896x414), with 44px side margins.

## Moods, water and play

- `public/mind.js` decides the mood. Every mood has a cause; the first matching rule wins. Tests: `node mind.test.js`
- Home is about you: three rings (Sleep, Move, Water) that never change place, and one best next step in words. `bestStep()` in `mind.js` picks it: something within the hour, then what you asked help with, then sitting long, a short night, an old mail, water, your list. Claude is on Home only when it needs you. No AI is used for this.
- `care.js` times water (6 small glasses or your own number, 90 minutes apart, every hour on a day you are unwell, 10 AM to 9 PM) and breaks (after 90 minutes of work). Three times "Later" or "Not now" and it backs off. Tests: `node care.test.js`
- Move counts the times you were away from the laptop for 5 minutes, guided moves you finish, and walks you add with a tap. Sleep is an estimate: from the last use at night (or your bedtime, if the laptop was closed earlier) to the first use in the morning. If it cannot tell, it shows "?"; tap the ring to put it right. Both stay in `data/care.json`, are shown only on a phone with the PIN and in Your week in the laptop window, and are never sent to an AI. On Mac, Linux and Docker the laptop cannot tell when you are away, so you fill them in yourself.
- Menu > Body: guided moves for neck, back, wrists, legs and eyes, workouts of 7 and 12 minutes, a workout log with your last numbers and your best, a weekly goal (a rest day you mark counts), the last seven nights and days, medicine, and "Unwell today" (rest and water first). `body.js` keeps it in `data/body.json`. Only a phone with the PIN sees it; AI apps never do. It is a companion, not a doctor. Tests: `node body.test.js`
- Menu > Mind: how today was (one tap, or skip it), slow breathing for 1, 3 or 5 minutes, ten quiet minutes, "Stay with me", 5 4 3 2 1 (five things you see, four you hear, and so on), a place for a worry until tomorrow, good things that come back on a hard day, a month of small skies, and people to call. There is no score and no streak. After 14 answers it can say what goes with your better days: a hint, not proof.
- `feel.js` keeps moods, worries and good things in `data/feel.json`. Only a phone with the PIN sees them, and Your week in the laptop window after you click Show: no AI. My month > "Delete all of it" removes them. During quiet time Claude's requests appear on the laptop instead of the phone. Tests: `node feel.test.js`
- With an Indian clock it suggests Tele MANAS (14416), the free help line of India's Ministry of Health. You can put in your own number. If a worry sounds like a danger to yourself, the page with people to call opens at once. That is a simple word check on the phone and it can miss things. It is a companion, not a doctor.
- At bedtime it says how much sleep you still get, and winds down with you: a minute of breathing, a place for a worry, the first thing tomorrow, then a dim clock.
- `public/moves.js` lists the moves and routines. Each move has a pose with the same name in `bot.js`; `mind.test.js` checks that none is missing.
- After 50 minutes at the laptop it asks you to move for two minutes, and only when you stop typing for a moment. Three times "Not now" and it stays quiet until tomorrow.
- Gym, yoga, running and similar events from your calendar get a card with the time to leave (Menu > Body > My plan sets the way there), and a question afterwards: done, short or missed.
- The eye break fills the phone with a countdown and ends with a bright flash on the phone and the laptop, so it works with the sound off.
- After sunset the phone gets warmer and dimmer, and more so from an hour before bedtime (Settings > Robot). Left alone, it goes back to Home after a minute.
- `notify.ps1` reads WhatsApp notifications from Windows. They stay in memory, go only to phones with the PIN, and are never logged. Windows notifications must be on.

## Where the weather is for

A city typed in Menu > About me comes first. With none, `place.ps1` reads the laptop's Windows location every hour, rounded to about 10 km. If Windows location is off, the city is guessed from the internet connection.

## Meal times and touch

- `public/meals.js` decides which meal card is due. It runs on the phone and keeps the day's answers there, so it works with the laptop off. An unanswered card steps aside after 15 minutes and returns 20 minutes later. Tests: `node meals.test.js`
- Touch: `hit()` in `bot.js` says whether a tap is on the head or the body; the rules are above `$('#bot').onclick` in `index.html`. Nothing reacts while a game or a short scene is running.

## Beat, charger, downloads and the laptop visit

- `beat.ps1` reads the Windows volume meter (loudness only, nothing is recorded) while a song plays; `beat.js` finds the beat in it. Tests: `node beat.test.js`
- `downloads.js` watches the Downloads folder for finished files. It reads names and sizes, never the contents. Tests: `node downloads.test.js`
- `visit.js` and `visit.ps1` walk the robot onto the laptop screen for news (mail, meetings, meals, big finished jobs; at most once in 5 minutes) and to look after you (water, stretch, rest, and a 20-second eye break with a countdown). Never for WhatsApp, and never over a full-screen app. Switch: Settings > On screen. Tests: `node visit.test.js`
- The pictures for it are in `visit/`. After changing how the robot looks, run `node visit/make.js` and open `http://127.0.0.1:4753` until it says Done. Then save the PNG files again with any lossless optimiser: it halves their size.
- It leaves by its own edge of the phone (`Robot side`) and enters the laptop from the opposite edge.

## GitHub

`feeds/github.js` asks GitHub one read-only question every 2 minutes through the laptop's `gh` login: your merged pull requests, and the checks on your open pull requests and 10 latest repositories. Merged = trophy, failed = helmet, fixed = relieved. If it needs you, run `gh auth login`. Tests: `node github.test.js`

## The Apps page

You choose up to 12 apps in the laptop window: Settings > Apps. Type the name of an installed app (Windows and Mac) or a web address. `apptiles.js` keeps the list in `data/tiles.json` and the pictures in `data/icons`; `apps.js` finds and starts them. The phone sends only a tile's id, only a paired phone can open one, and only the laptop window can change the list. Web pages open in your default browser, or in one Chrome profile if you put `{"chrome_profile": "Profile 3"}` in `data/config.json`. Tests: `node apps.test.js`

## The laptop app

`Desk Bot` on the Desktop opens `public/app.html` in its own window (icon gone: run `desktop-icon.ps1`). It opens on Your week and can change to-dos, water, focus, songs, outfits and the settings (one place, seven parts), never approvals or the PIN.

- **Your week**: sleep, movement, water and focus of the last seven days, and your most-used apps. How your days felt stays hidden until you click Show. This page has its own door (`/api/week`) that the AI tools in `mcp.js` do not use. Any program you run on this laptop could still read the files in `data/`.
- **Most-used apps**: `apptime.js` counts the minutes an app is in front while you are there (no touch for 3 minutes stops the count, also in a film). Names only, never window titles, kept 35 days in `data/apptime.json`; Forget clears it. Windows only.
- **Songs**: paste a list, one on each line. Each song is made ready once and kept in `data/music`, and the laptop plays it through its own speakers. The phone's Music page (the fourth one) is the remote: play, pause, next, back, volume, and a tap on the line to jump. For you learns from what you play at this time of the day and what you skip. Chill, Groove, Bass and Hype come from the sound of each song next to your other songs; a tap in My songs changes one. Two ways in: put your own files in the folder `Music/Desk Bot`, or let `yt-dlp` fetch what you wrote. `yt-dlp` and `ffmpeg` are not part of Desk Bot, you install them yourself; only fetch what you are allowed to. When YouTube refuses, Desk Bot stops asking for 6 hours and never tries to get around it. In the laptop window a name opens a YouTube search and a link opens that song; no other address ever opens. `songs.js` keeps the list in `data/songs.json`. Tests: `node songs.test.js`
- **Phone**: a QR code (`public/qr.js`) opens the robot on a phone. Tests for all of these: `node laptop.test.js`
- **The look**: `public/glass.css` and `public/glass.js` hold the liquid glass for the phone and this window. Glass is for buttons and floating panels; lists stay plain; only panels blur, so an old phone stays smooth.

`settings.js` keeps the settings in `data/settings.json`; the phone has its own copy and sends what was changed while the laptop was off. Every setting is listed in `public/options.js`. Tests: `node settings.test.js`

Keys: 1 to 9 open a place, N writes a new to-do, Z takes back the last removal or glass for six seconds, Esc closes that note. Click a done to-do's tick to reopen it (the 3 coins come back, never below zero). Removals keep their id, so Undo puts the same to-do back. The To-dos page shows how many of today's to-dos are done.

After adding a new file to `public`, restart the bot straight away: it only serves files it saw at the start.

## Personal features

- To-dos take a day and a time from your words: "Report Friday 5pm". `public/when.js` finds it, and the robot tells you ten minutes before. Tap a to-do to change it, move it or focus on it; a tick can be taken back and a removal undone. Tests: `node when.test.js`
- Focus time starts from a to-do and asks at the end if it is finished. "I have 20 minutes" (Ask me) or "Pick one for me" picks what is due first.
- An exam, a test, a viva or an interview in your calendar or on your list gets a card the evening before and on the day: your own list of things to take, the place, and when to leave.
- Menu > About me > What I know: what you told it to remember, whose mail comes first, and all that it keeps, each with Forget. Your week (and a question on Sunday evening) shows seven days in a few numbers.
- `life.js`: to-dos, focus timer, eye / stretch / bedtime nudges, coins, outfits, festivals. Saved in `data/life.json`. The first meeting asks your name, bedtime and what to help with; change it later in Menu > About me. Tests: `node life.test.js`
- `buttons.ps1`: the only laptop buttons the phone can press (music, volume, lock). All of these need the PIN.

## The brain

Menu > Ask me on the phone takes a question or a job, such as "add revision to my list and start 45 minutes of focus". `brain.js` decides who does the work:

1. **Plain commands** (water, focus, to-dos, music, apps, what is next) run at once on the laptop, with no AI. They are the `RULES` at the top of the file.
2. **Groq**, if you add a free key in the laptop app under Brain. The model picks from the tools in `tools.js`, and the laptop checks and runs them, then sends the results back until it can answer. If a model is busy, fails or is retired, the next in `MODELS` takes over in the middle of the job.
3. **Claude Code** (`ask.js`) when Groq has no key or cannot answer. Every tool is off, so it only talks. Uses the Claude plan.

- Removing a to-do or locking the laptop waits for a Yes on the phone. After the model has read mail or calendar, every change does, because a stranger may have written what it read. The same step never runs twice in one job.
- Groq gets your question, open to-dos with their dates, what you told it to remember, water, focus, time at the laptop, meal times, bedtime and weather. Not your sleep, movement, name, city or birthday. Mail senders, subjects and calendar titles only if you switch that on under Brain; no AI can change that switch.
- The key is kept in `data/brain.json`. The log says how long a job took and how many calls it needed, never the words.
- Tests: `node brain.test.js` (a stand-in for Groq, nothing real is called)

## Sources and the switch
`switch.js` runs every source as a list of ways: the first that answers wins, the next takes over if it fails, and it goes back when the first recovers. The lists are in `feeds/`. No API keys. Settings > Connections shows which way is in use.
`public/sky.js` draws the sky. `design/CASES.md` says what the robot does in every situation. 

## AI apps (MCP)

`mcp.js` lets any AI app on this laptop use the bot. How to connect: `MCP.md`. Tests: `node mcp.test.js`

## Contributing

Ideas, bug reports and changes are welcome: `CONTRIBUTING.md` says how, and `docs/CODE-MAP.md` shows what each file does. Found a security problem? See `SECURITY.md`.

## Licence

MIT, see `LICENSE`. What others made is listed in `THIRD-PARTY-NOTICES.md`. It includes [Three.js](https://threejs.org) (MIT, `public/vendor/LICENSE`) and icons from [Lucide](https://lucide.dev) (ISC).
