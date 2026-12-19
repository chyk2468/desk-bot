// The settings of the phone and the laptop app, kept on the laptop. Whoever changed a setting last wins, one setting at a time.
const fs = require('fs');
module.exports = function createSettings(file, { NORMAL, allowed }) {
  let d = {}; try { d = JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch {}
  d = { at: +d.at || 0, cfg: { ...NORMAL, ...allowed(d.cfg) } };
  return {
    // at 0 means the phone has never told its settings.
    view: () => d,
    set(changes, now) {
      const good = allowed(changes); if (!Object.keys(good).length) return false;
      d = { at: Math.max(now, d.at + 1), cfg: { ...d.cfg, ...good } };
      if (file) try { fs.writeFileSync(file, JSON.stringify(d)); } catch (e) { console.error('settings:', e.message); }
      return true;
    },
  };
};
