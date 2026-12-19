// Notices when a file has finished arriving in the Downloads folder. It looks at names and sizes only and never opens a file.
const fs = require('fs'), path = require('path'), os = require('os'), { execFile } = require('child_process');
const PART = /\.(crdownload|part|partial|tmp|temp|download|opdownload|!ut)$/i, NEW = 120e3;

// say(name) is called once for every finished file. Returns a way to stop.
function watchFolder(dir, say, wait = 1500) {
  const busy = new Set(), told = new Map();
  const size = f => { try { const s = fs.statSync(f); return s.isFile() ? { size: s.size, at: Math.max(s.birthtimeMs, s.ctimeMs) } : null; } catch { return null; } };
  const w = fs.watch(dir, (event, name) => {
    name = name && String(name); if (event !== 'rename' || !name || PART.test(name) || name.startsWith('.') || name === 'desktop.ini' || busy.has(name)) return;
    const file = path.join(dir, name); busy.add(name);
    // Finished means: the size stayed the same, and the browser's temporary file beside it is gone.
    (function look(before, tries) {
      setTimeout(() => {
        const s = size(file); if (!s || Date.now() - s.at > NEW && !before) return busy.delete(name);
        if (tries < 400 && (!s.size || s.size !== before || fs.existsSync(file + '.part'))) return look(s.size, tries + 1);
        busy.delete(name); if (s.size && !(Date.now() - told.get(name) < 5000)) { told.set(name, Date.now()); if (told.size > 50) told.delete(told.keys().next().value); say(name); }
      }, wait).unref();
    })(0, 0);
  });
  w.on('error', e => console.error('downloads:', e.message)); return () => w.close();
}

let last = null;
function start() {
  // The folder may have been moved, for example to another drive.
  execFile('reg.exe', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders', '/v', '{374DE290-123F-4565-9164-39C4925E467B}'], { windowsHide: true, timeout: 5e3 }, (e, out) => {
    const said = /REG_(?:EXPAND_)?SZ\s+(.+?)\r?\n/.exec(out || '')?.[1].replace(/%(\w+)%/g, (_, k) => process.env[k] || ''), dir = said && fs.existsSync(said) ? said : path.join(os.homedir(), 'Downloads');
    try { watchFolder(dir, name => { last = { id: Date.now(), name: name.replace(/[\u0000-\u001f]/g, ' ').slice(0, 80) }; }); } catch (e) { console.error('downloads:', e.message); }
  });
}
module.exports = { start, watchFolder, latest: () => last && Date.now() - last.id < 60e3 ? last : null };
