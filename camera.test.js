// Looks at the most crowded screens in a real browser, at every phone size, and fails when a word is cut, a button is outside the screen or a page is too wide.
// All screens, with pictures to look at: npm run look
const test = require('node:test'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { shoot, BROWSER } = require('./design/camera.js');
test('nothing is cut or off the screen', { skip: !BROWSER && 'needs Microsoft Edge or Chrome' }, async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'desk-bot-look-'));
  try { const r = await shoot({ pages: path.join(__dirname, fs.existsSync(path.join(__dirname, 'next')) ? 'next' : 'public'), out, only: '^(01|1b|1f|20|23|25|29|38|51|70|71|73|75|76|77|78|82|92|95|99|9d|9n|9o|9q|a1|b5|c0|c6|d4|e1|e2|f1|31|39|g0|g2|h0|i1|j1|k1|k3|l1|80|85|8f|8h|8j|m2|m4|n0|n1|n5|o0|o3|o5|p0|q0|3c)-' }); assert.equal(r.count, 60); assert.deepEqual(r.wrong, []); }
  finally { fs.rmSync(out, { recursive: true, force: true }); }
});
