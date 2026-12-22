// Runs a test copy of the bot on port 4748, showing the page from the "next" folder (or "public").
const fs = require('fs'), path = require('path');
process.env.DESK_BOT_TEST = process.env.DESK_BOT_USAGE = '1';
process.env.DESK_BOT_DATA = path.join(require('os').tmpdir(), `deskbot-dev-${process.pid}.json`);
// The same first start a new owner sees: a code for the phone, and an empty Apps page.
process.env.DESK_BOT_CODE = process.env.DESK_BOT_LOOK = '1';
process.env.DESK_BOT_TILES = path.join(require('os').tmpdir(), `deskbot-dev-${process.pid}-tiles.json`);
process.env.DESK_BOT_ICONS = path.join(require('os').tmpdir(), `deskbot-dev-${process.pid}-icons`);
process.env.DESK_BOT_GMAIL_DIR = require('os').tmpdir();
process.env.DESK_BOT_PUBLIC = fs.existsSync(path.join(__dirname, 'next')) ? 'next' : 'public';
require('./server.js');
