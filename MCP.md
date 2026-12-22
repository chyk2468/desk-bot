# Connect Desk Bot to an AI app

Desk Bot has an MCP server: `mcp.js`. The AI app must run on this laptop. It starts the server by itself, and no key is needed. In the commands below, write the real folder: after the one-line install it is `C:/Users/<you>/desk-bot/mcp.js` on Windows and `~/desk-bot/mcp.js` on Mac and Linux. It needs Node.js on the laptop, also when the bot runs in Docker.

**Installed with Desk-Bot-Setup.exe?** Node.js is inside. In the commands below, replace `node` with `"C:/Users/<you>/AppData/Local/Programs/Desk Bot/runtime/node.exe"` and use `"C:/Users/<you>/AppData/Local/Programs/Desk Bot/mcp.js"`, with the quotes.

**Claude Code**

```sh
claude mcp add --scope user desk-bot -- node /full/path/to/desk-bot/mcp.js
```

**Codex**

```sh
codex mcp add desk-bot -- node /full/path/to/desk-bot/mcp.js
```

**Gemini CLI**

```sh
gemini mcp add --scope user desk-bot node /full/path/to/desk-bot/mcp.js
```

**Claude Desktop, Cursor and most others**: add this inside their MCP settings file, then restart the app.

```json
{
  "mcpServers": {
    "desk-bot": { "command": "node", "args": ["/full/path/to/desk-bot/mcp.js"] }
  }
}
```

## What an AI can do

See the desk, make the robot say something, add / edit / finish / remove to-dos, start and stop focus, count water, change meal times and settings.

It cannot allow or deny Claude's requests, see the PIN, read mail, or see your name, city and birthday. What it reads goes to that AI's company, like anything else you give it.

AI apps that live only on the web (like ChatGPT in a browser) cannot reach this laptop.

Tests: `node mcp.test.js`
