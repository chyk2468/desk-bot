# Code map

Desk Bot is one Node program on the laptop and one web page on the phone. There is no build step and no package to install.

## From the phone to the laptop and back

```text
phone: public/index.html                 laptop window: public/app.html
        |  asks /api/status again and again       |  /api/app, /api/week
        |  sends taps to /api/...                 |  (only from this laptop)
        v                                         v
                      server.js
   checks the address, then the PIN token, then hands over
        |               |                |               |
   life, care,      mailbox,         brain.js        apps, visit,
   body, feel       feeds/, gmail    tools.js        buttons.ps1
        |               |                |               |
     data/*.json     internet        Groq or Claude   the laptop itself
```

1. The phone asks `/api/status`. If nothing changed, the server holds the answer for up to 1.5 seconds, so news arrives quickly.
2. `sendStatus()` in `server.js` collects a view from every module. Without a valid token, the personal parts are left out.
3. On the phone, `mind.js` turns that into one mood, one sentence and maybe a card. `index.html` draws the page and `bot.js` moves the robot.
4. A tap is sent to one address, such as `/api/life` or `/api/mail`. `post()` in `server.js` checks the token and calls the module's `act()`.

Most modules look the same: `createX(file)` gives `view()` to read, `act()` to change, and sometimes `tick()` to let time pass. They save themselves in `data/`.

The port is 4747. If it is taken at the first start, it is 4757, 4767 or 4777, and the choice is kept in `data/port`.

## The server

| File | What it does |
|---|---|
| `server.js` | The doors: addresses, who may call what, the status answer |
| `port.js` | Which port to use, and where that is kept |
| `addresses.js` | Which network addresses of the laptop the phone can use |
| `approvals.js` | The PIN, paired phones, and Claude Code requests waiting for Allow or Deny |
| `settings.js` | Keeps the settings; the list of them is in `public/options.js` |
| `switch.js` | Tries several ways to get the same thing and uses the first that works |

## You and your day

| File | What it does |
|---|---|
| `life.js` | To-dos, focus timer, nudges, coins, what you told it to remember |
| `care.js` | Water, breaks, movement and sleep |
| `body.js` | Workouts, meals and medicine |
| `feel.js` | Moods, worries, good things, people to call |
| `gmail.js` | Google sign-in; reads mail and calendar, can never send |
| `mailbox.js` | Which mail to show, what is for later, one line and a first answer for each |
| `songs.js` | Your list of songs, your own files, and what to play now |
| `tunes.js` | Gets one song ready: sound, picture, bars, beat, and what it feels like (chill, groove, bass or hype) |
| `jukebox.js` | Plays your songs through the laptop's speakers; the phone is the remote |

## The laptop

| File | What it does |
|---|---|
| `apptiles.js` | The list of apps each user adds in the laptop window (Settings > Apps) |
| `apps.js` | Opens an app or a page on the laptop |
| `apptime.js` | Minutes per app, for Your week |
| `downloads.js` | Notices finished downloads, by name and size only |
| `beat.js` | Finds the beat of the music in loudness numbers |
| `visit.js` | Sends the robot onto the laptop screen |
| `claude.js` | What Claude Code is doing, from its session logs |
| `usage.js` | Claude plan limits |
| `stats.js` | Battery and idle time on Mac and Linux |

The `.ps1` files do the same kind of work where Windows needs PowerShell:

| File | What it does |
|---|---|
| `stats.ps1` | App in front, idle time, battery |
| `media.ps1`, `titles.ps1` | What is playing, and a backup way to find out |
| `beat.ps1` | How loud the laptop is |
| `buttons.ps1` | Presses a music or volume button, or locks the laptop |
| `notify.ps1` | WhatsApp notifications |
| `place.ps1` | Rough location for the weather |
| `hotspot.ps1` | Turns the laptop's hotspot on |
| `visit.ps1` | Draws the robot on the laptop screen |
| `autostart.ps1`, `desktop-icon.ps1` | Start at sign-in, and the icon on the Desktop |

## AI

| File | What it does |
|---|---|
| `brain.js` | Decides who does a request: plain rules, Groq, or Claude |
| `tools.js` | What an AI may do, shared by `brain.js` and `mcp.js` |
| `ask.js` | Asks Claude a question, with every tool off |
| `mcp.js` | Lets AI apps on this laptop use the bot |
| `hook/desk-bot-approve.js` | Claude Code starts this to ask the phone for Allow or Deny |

## Sources, in `feeds/`

| File | What it does |
|---|---|
| `index.js` | Lists every source; add a new one here |
| `weather.js`, `news.js`, `github.js`, `music.js`, `chats.js` | One source each |
| `net.js` | Reads a public web address |
| `reader.js` | Keeps a PowerShell script running and listens to it |
| `clean.js` | Makes outside text short and plain. Use it for every word from outside. |
| `samples.json` | Saved answers for the tests |

## The pages, in `public/`

| File | What it does |
|---|---|
| `index.html` | The phone page: every screen, card and game |
| `app.html` | The laptop window |
| `mind.js` | What the robot feels and says, and why. Its rules are in `design/CASES.md`. |
| `bot.js` | Builds and moves the 3D robot |
| `sky.js` | The sky behind it |
| `options.js` | Every setting and its choices |
| `meals.js`, `moves.js` | Meal and medicine cards; guided moves |
| `when.js` | Finds the day and time in a to-do |
| `icons.js`, `sfx.js` | Icons; sounds made in code |
| `glass.css`, `glass.js` | The look shared by both pages |
| `qr.js` | The QR code for the phone |
| `bots.html`, `bots.js` | A gallery of other robot designs; not used by the app |
| `vendor/` | Three.js. Do not edit. |

The server only serves files it saw in `public/` when it started. Restart it after adding one.

## Everything else

| Place | What it is |
|---|---|
| `*.test.js`, `test.js` | Tests, next to the file they check. `test.js` checks the server. |
| `dev.js` | A test copy on port 4748. It shows `next/` instead of `public/` if that folder exists. |
| `design/camera.js` | Photographs and measures every screen (`npm run look`) |
| `visit/` | Pictures of the walking robot, drawn by `visit/make.js` |
| `guide/` | Pictures for the README |
| `installer/` | Builds `Desk-Bot-Setup.exe` |
| `install.ps1`, `install.sh` | The one-line installers |
| `Dockerfile`, `compose.yaml` | The Docker copy: one port for the laptop, one for the phone |
| `data/` | Your private files. Made at the first start, never committed. |

## Where do I change ...

- **what the robot says or when:** `public/mind.js`, then `mind.test.js` and `design/CASES.md`
- **a pose:** `STATES` in `public/bot.js`
- **a setting:** `public/options.js`
- **something an AI can do:** `tools.js`, then `brain.js` for the robot's own brain
- **a new source:** a file in `feeds/`, then `feeds/index.js`
