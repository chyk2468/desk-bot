# Security

## Report a problem

Please report it privately, not in an issue: open the [Security tab](https://github.com/chyk2468/desk-bot/security) and choose **Report a vulnerability**, or go straight to [the form](https://github.com/chyk2468/desk-bot/security/advisories/new).

Say which version you have, what an attacker can do, and the steps to repeat it. Leave out your own PIN, keys and mail. This is a small project run in spare time, so an answer can take some days.

Fixes go into the newest release only. Please update before you report.

## What counts

- Seeing personal data, or answering a Claude Code request, without the PIN
- Getting past the one-time code for the first phone, or guessing the PIN faster than the limits allow
- Making the laptop run or open something its owner did not add
- A website you visit reading from Desk Bot or controlling it
- Stopping the server with one or a few requests
- Text from mail, news, a song or a notification that runs as code, or makes the AI act without asking
- Health or mood data reaching an AI
- A problem in the installer or the release files

## Known limits

These are known, so there is no need to report them:

- **The phone talks to the laptop over plain http.** Somebody who can read the traffic on your network can read what is sent, including the PIN. Use a home network you trust. On a shared one, use the laptop's own hotspot (Windows).
- **Programs you run as yourself can read `data/`.** It holds your to-dos, sign-ins and keys as ordinary files. Desk Bot cannot protect them from other programs on your own account.
- **Without the PIN, others on the network can still open the page.** They see the robot and things such as the battery level and whether Claude is working, and can press the water and break buttons. They see no names, mail or to-dos.
- **Flooding the network** with a great deal of traffic can slow it down.

## For users

- The first phone needs the one-time code from the laptop window. Do not share that code.
- New PINs have 6 to 8 digits. Avoid birthdays and 123456.
- Never send anybody your `data` folder. Read `data/bot.log` before you share lines from it.
- Download only from the [releases page](https://github.com/chyk2468/desk-bot/releases).
