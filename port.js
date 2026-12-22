// The port Desk Bot answers on: 4747, or the first free one of the others if a different program had it at the first start. Kept in data/port.
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const CHOICES = [4747, 4757, 4767, 4777], at = dir => path.join(dir, 'port');
function read(dir) { try { const n = +fs.readFileSync(at(dir), 'utf8'); return CHOICES.includes(n) ? n : 0; } catch { return 0; } }
// Asks a short helper, so the server knows its port before it starts anything else.
const PROBE = `const net = require('net'), p = +process.argv[1], c = net.connect(p, '127.0.0.1');
c.setTimeout(700, () => process.exit(1)).on('connect', () => process.exit(1)).on('error', () => net.createServer().on('error', () => process.exit(1)).listen(p, '127.0.0.1', () => process.exit(0)));`;
const free = port => spawnSync(process.execPath, ['-e', PROBE, String(port)], { windowsHide: true, timeout: 5000 }).status === 0;
function choose(dir, isFree = free) {
  const known = read(dir); if (known) return known;
  // A copy that already knows a phone keeps the address the phone knows.
  const port = fs.existsSync(path.join(dir, 'pin.json')) ? 4747 : CHOICES.find(isFree) || 4747;
  try { fs.writeFileSync(at(dir), String(port)); } catch {}
  return port;
}
module.exports = { choose, read: (dir = path.join(__dirname, 'data')) => read(dir) || 4747 };
