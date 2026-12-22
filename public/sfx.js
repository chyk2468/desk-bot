// Every sound is made in code. playSound(ctx, out, name) schedules one; SOUNDS lists them.
(function (root) {
  function kit(c, out) {
    const t0 = c.currentTime + .01;
    const env = (at, len, vol) => { const g = c.createGain(); g.gain.setValueAtTime(.0001, t0 + at); g.gain.exponentialRampToValueAtTime(vol, t0 + at + Math.min(.015, len / 3)); g.gain.exponentialRampToValueAtTime(.0001, t0 + at + len); g.connect(out); return g; };
    // A note that can slide from one pitch to another.
    const n = (f, at = 0, len = .15, vol = .2, to = f, type = 'triangle') => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t0 + at); o.frequency.exponentialRampToValueAtTime(to, t0 + at + len); o.connect(env(at, len, vol)); o.start(t0 + at); o.stop(t0 + at + len + .02); };
    // Filtered noise: taps, paper, whooshes.
    const h = (at = 0, len = .05, vol = .15, freq = 2500, to = freq, q = 1) => { const b = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t0 + at); f.frequency.exponentialRampToValueAtTime(to, t0 + at + len); s.connect(f).connect(env(at, len, vol)); s.start(t0 + at); };
    return { n, h };
  }
  const up = (n, list, gap = .09, len = .18, vol = .18) => list.forEach((f, i) => n(f, i * gap, len, vol));
  const S = {
    work: ({ h }) => [0, .09, .16, .28, .35, .47].forEach((t, i) => h(t, .03, .1, 1800 + i % 3 * 500)), focus: ({ n }) => n(330, 0, .6, .12, 440, 'sine'),
    read: ({ h }) => { h(0, .16, .16, 1800, 4200); h(.2, .1, .08, 3000, 1500); }, brief: ({ h, n }) => { h(0, .22, .18, 1500, 4500); up(n, [523, 659, 784], .12); }, diary: ({ h, n }) => { h(0, .16, .13, 1800, 4000); n(392, .15, .4, .12, 523, 'sine'); },
    search: ({ n }) => { n(700, 0, .1, .12, 1100, 'sine'); n(900, .16, .1, .12, 1400, 'sine'); }, think: ({ n }) => { n(420, 0, .16, .12, 480, 'sine'); n(480, .22, .2, .12, 400, 'sine'); },
    ask: ({ n }) => { [0, .45].forEach(t => { n(784, t, .14, .3); n(1047, t + .14, .22, .3); }); }, impatient: ({ n, h }) => { [0, .18, .36].forEach(t => h(t, .05, .25, 500, 250)); n(600, .55, .25, .24, 800); }, question: ({ n }) => { n(440, 0, .14, .24); n(523, .15, .28, .24, 880); }, quiet: ({ n }) => n(392, 0, .4, .14, 330, 'sine'),
    worried: ({ n }) => { n(440, 0, .18, .2, 370); n(370, .2, .3, .2, 277); }, dizzy: ({ n }) => [0, .18, .36, .54].forEach((t, i) => n(i % 2 ? 420 : 760, t, .18, .16, i % 2 ? 760 : 380, 'sine')), relieved: ({ n, h }) => { h(0, .5, .12, 2200, 500); n(523, .35, .35, .14, 659, 'sine'); },
    excited: ({ n }) => up(n, [523, 659, 784, 1047], .08, .22, .22), done: ({ n }) => up(n, [523, 659, 784, 1047], .08, .22, .22), proud: ({ n }) => { up(n, [392, 523, 659], .13, .2, .22); n(784, .4, .55, .24); n(1047, .4, .55, .14); }, tick: ({ h, n }) => { h(0, .07, .35, 300, 150); up(n, [988, 1319], .09, .22, .2); },
    surprised: ({ n }) => n(400, 0, .22, .24, 1200, 'sine'), mail: ({ n }) => up(n, [880, 1109, 1319], .1, .3, .2), chat: ({ n }) => { n(660, 0, .09, .24, 990, 'sine'); n(880, .12, .12, .24, 1320, 'sine'); }, meeting: ({ n }) => [0, .3, .6].forEach(t => { n(1047, t, .25, .26); n(1568, t, .25, .12); }), guilty: ({ n }) => n(500, 0, .35, .12, 350, 'sine'),
    thirsty: ({ n }) => [0, .13, .26, .39].forEach((t, i) => n(320 + i * 70, t, .1, .26, 640 + i * 90, 'sine')), hungry: ({ n }) => { n(95, 0, .5, .3, 60, 'sawtooth'); n(120, .45, .35, .2, 70, 'sawtooth'); }, eat: ({ h }) => [0, .25, .5, .75].forEach(t => h(t, .09, .3, 1200, 500)), eyes: ({ n }) => { n(659, 0, .8, .14, 659, 'sine'); n(988, .15, .8, .09, 988, 'sine'); }, stretch: ({ n }) => n(300, 0, .7, .16, 700, 'sine'), breathe: ({ n }) => n(262, 0, 1.2, .12, 392, 'sine'),
    hurry: ({ n }) => [0, .3].forEach(t => { n(880, t, .1, .24); n(1175, t + .11, .14, .24); }), spin: ({ n, h }) => { n(400, 0, .5, .2, 1300, 'sine'); h(0, .5, .08, 900, 3200); }, jump: ({ n }) => { n(260, 0, .22, .28, 760, 'sine'); n(300, .5, .12, .2, 160, 'sine'); },
    wave: ({ n }) => { n(660, 0, .14, .2, 880, 'sine'); n(990, .18, .2, .2, 880, 'sine'); }, bow: ({ n }) => { n(784, 0, .25, .18, 523, 'sine'); n(659, .4, .3, .18); },
    trophy: ({ n }) => { up(n, [523, 659, 784], .12, .2, .22); [784, 1047, 1319].forEach(f => n(f, .42, .7, .14)); }, helmet: ({ h, n }) => { [0, .2].forEach(t => h(t, .06, .4, 900, 400)); n(294, .42, .25, .2, 262); },
    charge: ({ n }) => { n(180, 0, .7, .2, 720, 'sine'); up(n, [784, 1047, 1319], .08, .2, .18); }, parcel: ({ h, n }) => { h(.8, .12, .4, 320, 120); n(659, 1.0, .12, .2); n(988, 1.12, .25, .2); },
    wake: ({ n }) => { n(262, 1.2, .9, .12, 523, 'sine'); },
    in: ({ n }) => n(174, 0, 3.6, .1, 262, 'sine'), out: ({ n }) => n(262, 0, 3.8, .09, 164, 'sine'), listen: ({ n }) => up(n, [523, 659], .2, .5, .13), hug: ({ n }) => up(n, [392, 494, 587], .22, .6, .12), keep: ({ n }) => { n(440, 0, .35, .13, 330, 'sine'); n(330, .3, .6, .12, 262, 'sine'); }, stay: ({ n }) => n(262, 0, 1.4, .08, 220, 'sine'),
    sit: ({ n, h }) => { h(0, .45, .1, 1800, 500); n(392, .2, .5, .13, 294, 'sine'); }, med: ({ n }) => up(n, [659, 784, 659], .16, .28, .2),
    sleep: ({ n }) => { n(330, 0, .5, .12, 262, 'sine'); n(262, .5, .7, .1, 196, 'sine'); }, bedtime: ({ n }) => [659, 587, 523, 392].forEach((f, i) => n(f, i * .28, .5, .13, f, 'sine')), yawn: ({ n }) => { n(260, 0, .4, .14, 420, 'sine'); n(420, .4, .7, .12, 180, 'sine'); },
    welcome: ({ n }) => up(n, [587, 740, 880], .1, .24, .2), shy: ({ n }) => { n(700, 0, .12, .16, 950, 'sine'); n(850, .16, .2, .16, 1150, 'sine'); }, laugh: ({ n }) => [0, .11, .22, .33, .44].forEach((t, i) => n(760 - i * 45, t, .09, .2, 900 - i * 45)), annoyed: ({ n }) => { n(170, 0, .16, .24, 140, 'sawtooth'); n(150, .2, .28, .24, 110, 'sawtooth'); },
    five: ({ n }) => n(500, 0, .2, .18, 750), press: ({ h, n }) => { h(0, .05, .4, 260, 160); n(220, .03, .1, .22, 160); }, answer: ({ h, n }) => { h(0, .25, .15, 1500, 4000); up(n, [659, 880], .14, .3); }, shake: ({ h }) => h(0, .12, .12, 900, 1800), show: ({ n }) => { n(660, 0, .1, .2); n(990, .1, .25, .2); }, catch: ({ n }) => up(n, [784, 988, 1175], .07),
    lowbatt: ({ n }) => { n(440, 0, .22, .22, 330); n(330, .28, .4, .22, 196); }, sweat: ({ h }) => [0, .22, .44].forEach(t => h(t, .16, .13, 1200, 2200)), offline: ({ n }) => n(520, 0, .7, .2, 90, 'sine'),
    allow: ({ n }) => up(n, [659, 988], .08, .18, .24), deny: ({ n }) => { n(392, 0, .12, .22); n(294, .13, .22, .22); }, tap: ({ h }) => h(0, .025, .16, 1800), coin: ({ n }) => { n(988, 0, .07, .2, 988, 'square'); n(1319, .07, .3, .16, 1319, 'square'); },
  };
  root.SOUNDS = Object.keys(S);
  root.playSound = (c, out, name) => { if (!Object.hasOwn(S, name)) return false; S[name](kit(c, out)); return true; };
})(window);
