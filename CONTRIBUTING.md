# Helping with Desk Bot

Thank you for looking. Small changes are welcome, and so are bug reports and questions.

## Start in five minutes

You need [Node.js](https://nodejs.org) 22 or newer. There is nothing else to install.

```sh
git clone --depth 1 https://github.com/chyk2468/desk-bot
cd desk-bot
node dev.js
```

`--depth 1` matters: the full history holds many old pictures and is about 130 MB.

Then open these on the same computer:

- `http://127.0.0.1:4748` is the phone page
- `http://127.0.0.1:4748/app.html` is the laptop window

`dev.js` runs a test copy. It has its own port and throwaway data, so a Desk Bot you already use is not touched. It does read some real things on your computer, such as the song that is playing, WhatsApp notifications, the names of new downloads and Claude Code sessions, so look before you share a screenshot.

New to the code? Read [docs/CODE-MAP.md](docs/CODE-MAP.md) first. [design/CASES.md](design/CASES.md) lists what the robot does in every situation.

## Check your change

| Command | What it does |
|---|---|
| `npm test` | Runs every test. The screen check needs Edge or Chrome, takes a minute or two, and is skipped without one. |
| `node care.test.js` | Runs one test file. Most parts have one with the same name. |
| `npm run look` | Photographs every screen with invented data into `old-look/shots` and names cut words and buttons outside the screen. `19-long-names` is always named; that one is expected. |

GitHub runs the tests on Windows and Linux for every pull request.

## Rules that keep it safe and small

- **No npm packages at run time.** Node's own parts are enough so far. If you think one is needed, open an issue first.
- **Health and mood stay private.** Sleep, movement, workouts, medicine, moods and worries never go to an AI, and never to the tools in `mcp.js`.
- **The phone never sends anything that is run.** It sends a name or an id, and the laptop decides what that means. No commands, paths or free web addresses from the phone.
- **Personal data needs the PIN.** A phone without it must not see any.
- **Text from outside is only text.** Mail, news, songs and notifications go through `feeds/clean.js` and onto the page with `textContent`, never as HTML.
- **Never commit `data/`**, a Google client file, a key or a real person's details. Use invented people in tests and pictures.
- **No company logos in the repo.** App icons come from the user's own computer or from the site.

## Style

- Match the file you edit: compact lines, single quotes. Please do not run a formatter over a whole file, or your real change is hard to find.
- Leave `public/vendor` as it is. Those files are copies of Three.js.
- Plain, short English on screen and in comments. Say why, not what.

## Send it

1. For anything big, open an issue first, so no work is wasted.
2. Fork the repo and make a branch.
3. Keep to one change. Add or update a test when behaviour changes.
4. Run `npm test`.
5. Open a pull request. Say what changed, why, and what you tried it on. Add a picture if the screen changed.

Your change is shared under the project's [MIT licence](LICENSE).

## Good first ideas

- Try it on an Android phone and report what looks wrong
- Try it on a real Mac: it has not been tested on one yet
- Try the installer on Windows 10
- Start on translations: all words are in English today, so open an issue first to agree on how

Found a security problem? Please do not open an issue. See [SECURITY.md](SECURITY.md).
