// node downloads.test.js
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { watchFolder } = require('./downloads.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deskbot-dl-')), f = n => path.join(dir, n), heard = [], wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  fs.writeFileSync(f('old.pdf'), 'x'); await wait(50); const stop = watchFolder(dir, n => heard.push(n), 60);
  fs.writeFileSync(f('Unconfirmed 1.crdownload'), 'abc'); await wait(200); assert.deepEqual(heard, [], 'still downloading');
  fs.renameSync(f('Unconfirmed 1.crdownload'), f('notes.pdf')); await wait(300); assert.deepEqual(heard, ['notes.pdf']);
  // Firefox: an empty file first, with a .part beside it.
  fs.writeFileSync(f('song.mp3'), ''); fs.writeFileSync(f('song.mp3.part'), 'a'); await wait(250); assert.equal(heard.length, 1);
  fs.writeFileSync(f('song.mp3'), 'abc'); fs.unlinkSync(f('song.mp3.part')); await wait(350); assert.deepEqual(heard, ['notes.pdf', 'song.mp3']);
  // Deleting a file or making a folder is not a download.
  fs.unlinkSync(f('old.pdf')); fs.mkdirSync(f('folder')); await wait(250); assert.equal(heard.length, 2);
  stop(); fs.rmSync(dir, { recursive: true }); console.log('downloads: ok');
})().catch(e => { console.error(e); process.exit(1); });
