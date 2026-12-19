// The living sky behind everything: one small shader for light, clouds and stars, and a few
// pre-drawn picture layers for rain and snow that the phone's compositor moves for free.
// set() says what it should be; it then drifts there slowly by itself.
const { min, max, round, sin, cos, PI, floor, abs, exp, random } = Math;
const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255);
const mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
const ease = (a, b, v) => { const k = min(1, max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

// Sky colours by minutes before (-) or after (+) the sun crosses the horizon:
// top, upper, low, at the horizon, and the light around the sun.
const HOURS = [
  [-95, '#030717', '#08112e', '#102250', '#234078', '#3a5c9c'],
  [-58, '#060d28', '#101d4e', '#26377a', '#4f5599', '#7567ae'],
  [-26, '#0d1740', '#262f6c', '#6a4b8c', '#d0707c', '#ff8f66'],
  [-4, '#152a60', '#3d4b8c', '#a8628a', '#ff9160', '#ffb469'],
  [22, '#1c427f', '#4a6ba6', '#cf9486', '#ffbd78', '#ffd894'],
  [65, '#1a5bb2', '#3f88d4', '#86b8e6', '#f2dab2', '#ffedc4'],
  [125, '#1559bd', '#2c80e0', '#62acf0', '#c8e6fb', '#fffaf0'],
].map(([m, ...c]) => [m, c.map(hex)]);

// cover: how much cloud, grey: how little colour is left, gain: brightness, haze: mist at the horizon, wind: cloud speed.
const AIR = {
  clear: { cover: .16, grey: 0, gain: 1, haze: .12, wind: .5, fog: 0 },
  clouds: { cover: .62, grey: .3, gain: .92, haze: .3, wind: .8, fog: 0 },
  rain: { cover: .97, grey: .74, gain: .82, haze: .62, wind: 1.2, fog: 0 },
  storm: { cover: 1, grey: .68, gain: .72, haze: .5, wind: 1.9, fog: 0 },
  snow: { cover: .93, grey: .74, gain: .98, haze: .8, wind: .5, fog: .12 },
  fog: { cover: .7, grey: .8, gain: .86, haze: 1, wind: .35, fog: 1 },
};
// White text needs a background no brighter than .183 for 4.5:1. The rest is spare.
const CAP = .16;

const FRAG = `precision highp float;
uniform vec2 size; uniform float time, cover, grey, gain, haze, fog, night, hz, seed, flash, age, side, tall;
uniform vec3 c0, c1, c2, c3, c4, tone; uniform vec2 sun, spot, moon; uniform sampler2D tex;
float n(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return texture2D(tex, (i + f + .5) / 256.).r; }
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= .5; } return v; }
float fbm3(vec2 p) { float v = 0., a = .55; for (int i = 0; i < 3; i++) { v += a * n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= .5; } return v; }
float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
vec3 ramp(float h, float off) { // h: 0 at the horizon, 1 at the top. off: away from the sun, where the glow turns cool
  vec3 c = mix(mix(c3, c2 * .92, off), mix(c2, mix(c1, c2, .45), off), smoothstep(0., .34, h)); c = mix(c, c1, smoothstep(.14, .72, h)); return mix(c, c0, smoothstep(.5, 1.08, h)); }
float stars(vec2 px, float cell, float keep) { vec2 id = floor(px / cell), f = px - id * cell; float r = hash(id + cell);
  if (r < keep) return 0.; vec2 at = (.2 + .6 * vec2(hash(id + 7.1), hash(id + 3.7))) * cell; float d = length(f - at), b = (r - keep) / (1. - keep);
  return exp(-d * d * 1.3) * (.34 + .9 * b * b) * (.78 + .22 * sin(time * (.5 + r * 1.3) + r * 90.)); }
void main() {
  vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y), uv = px / size; float asp = size.x / size.y;
  float h = (hz - uv.y) / hz, under = step(h, 0.), H = abs(h);
  if (under > .5) H = -h * (1. - hz < .4 ? .85 : .45); // the polished floor shows the sky upside down
  float orb = 0.; vec2 q = vec2(uv.x * asp, uv.y), s = vec2(sun.x * asp, sun.y); if (under > .5) s.y = 2. * hz - s.y;
  float clear = 1. - smoothstep(.2, .95, cover);
  // One slow fade from the bright side (the robot) to the deep side (the text), so no edge is ever seen.
  float off = tall > .5 ? smoothstep(-.1, .3, uv.y - spot.y) : smoothstep(-.12, .42, (uv.x - spot.x) * side);
  // The ramp leans towards the sun, so light comes from one side like it does outside.
  float lean = exp(-pow(abs(uv.x - spot.x) * 1.5, 2.));
  vec3 col = ramp(clamp(H * mix(1.22, .92, lean), 0., 1.2), off);
  float d = length((q - s) * vec2(1., 1.25)), low = 1. - smoothstep(0., .55, hz - sun.y);
  float wide = exp(-d * 2.6), near = exp(-d * 7.5), day = 1. - night;
  col += c4 * (wide * .34 + near * .42) * mix(.25, 1., clear) * day * (1. - .45 * fog);
  // A quiet band of light that lies along the horizon.
  col = mix(col, mix(c3 * 1.04, c2, off * .8), exp(-H * 13.) * (.35 + .4 * low * day));
  float unit = tall > .5 ? .5 : 1., far = length(q - s) / unit, disc = smoothstep(.04, .024, far); col += c4 * exp(-far * 17.) * .7 * clear * day * (1. - under); col = mix(col, vec3(1.25, 1.22, 1.14), disc * clear * clear * (1. - fog) * day * (1. - under)); orb = max(disc, exp(-far * 12.)) * clear * day * (1. - under);
  if (night > .01 && under < .5) {
    float band = fbm3(q * 2.2 + vec2(3., q.x * 1.1)); vec2 e = q - vec2(.62 * asp, 0.); float milk = exp(-pow((e.x * .52 + e.y - .12) * 3.4, 2.)) * smoothstep(.3, .8, band);
    float st = stars(px, 31., .45) + stars(px + 400., 15., .8) * .45 + stars(px + 90., 9., .86) * .25 * (.35 + milk * 2.);
    float sky = night * clear * smoothstep(.04, .5, h);
    col += (vec3(.86, .91, 1.) * st * .95 + vec3(.1, .125, .2) * milk * .62) * sky;
    vec2 m = (q - vec2(moon.x * asp, moon.y)) / (.038 * unit); float r2 = dot(m, m), r = sqrt(r2);
    col += vec3(.42, .52, .78) * (exp(-r * .42) * .3 + exp(-r * .13) * .13) * night * mix(.35, 1., clear);
    if (r < 1.08) { float e2 = sqrt(max(0., 1. - m.y * m.y)), k = cos(age * 6.28318) * e2, x = age < .5 ? m.x - k : -m.x - k;
      float maria = smoothstep(.35, .72, fbm3(m * 1.5 + 5.)); vec3 face = vec3(1.08, 1.06, 1.) * (1. - .24 * maria) * (.82 + .18 * sqrt(max(0., 1. - r2)));
      col = mix(col, mix(col * .7 + .03, face, smoothstep(-.09, .14, x)), orb = smoothstep(1.05, .95, r) * night * mix(.12, 1., clear)); }
  }
  // Clouds lie on a flat ceiling seen in perspective, and are lit by comparing with the cloud a step closer to the sun.
  float up = max(h, 0.), k = 1. / (up + .34); vec2 cp = vec2((uv.x - .5) * asp * k, k * 1.9) * 1.7 + vec2(seed, seed * .37);
  if (under < .5) {
    vec2 warp = vec2(n(cp * 1.3 + time * .004), n(cp * 1.3 + 40.)) * mix(.45, .22, cover); float f = fbm(cp + warp);
    vec2 to = normalize(vec2(s.x - q.x, (q.y - s.y) * 1.4) + .001) * .13; float g = fbm3(cp + warp + to);
    float edge = mix(.66, .2, cover), a = smoothstep(edge, edge + mix(.2, .34, cover), f);
    float lit = clamp(.52 + (f - g) * 3.4, 0., 1.);
    vec3 body = mix(c0, c1, .6), shade = mix(body, vec3(dot(body, vec3(.33))), .35) * mix(1.15, .8, cover) + c2 * .12, top = mix(c2, mix(c4, c3, off * .8), mix(.62, .35, night)) * mix(1.04, .92, cover);
    top += c4 * near * .5 * day; vec3 cc = mix(shade, top, lit * lit * (3. - 2. * lit) * mix(1., .62, cover * grey));
    cc += flash * vec3(.55, .62, .85) * exp(-pow((uv.x - spot.x - .1) * 3., 2.)) * (.3 + f);
    col = mix(col, cc, a * smoothstep(.0, .3, h) * mix(.86, .95, cover) * (1. - fog * .55));
  }
  vec3 mist = mix(c3, vec3(dot(c3, vec3(.3, .5, .2))), .5 + .5 * grey); float drift = fbm3(vec2(q.x * 1.3 + time * .012 + seed, uv.y * 3.6 - time * .003));
  col = mix(col, mist * (.72 + .5 * drift), clamp(haze * exp(-H * 4.2) * .75 + fog * (.6 + .34 * smoothstep(.25, .8, drift)), 0., .96));
  col = mix(col, vec3(dot(col, vec3(.25, .55, .2))) * vec3(.86, .99, 1.2), grey * .9) * gain;
  // Floor: less and less of the sky the closer it comes to us.
  if (under > .5) { float f = clamp((uv.y - hz) / (1. - hz), 0., 1.); col *= mix(1., mix(.3, .2, night), pow(f, .6)); }
  float by = length((uv - spot) * vec2(asp, 1.15)); col += tone * exp(-by * by * 4.5) * .075;
  // Where text lives, brightness is gently held down so white always reads.
  col = mix(vec3(dot(col, vec3(.25, .6, .15))), col, 1. + .4 * off * (1. - night)); col *= mix(1., mix(.94, .72, night), off); col = max(col, 0.); vec3 lin = pow(col, vec3(2.2)); float away = tall > .5 ? smoothstep(-.06, .2, uv.y - spot.y) : smoothstep(-.2, .2, (uv.x - spot.x) * side);
  float L = dot(lin, vec3(.2126, .7152, .0722)), cap = mix(mix(.5, .32, grey) + orb * .5, ${CAP}, away), knee = cap * .55;
  if (L > knee) lin *= (knee + (cap - knee) * (1. - exp(-(L - knee) / (cap - knee)))) / L;
  col = pow(lin, vec3(1. / 2.2));
  gl_FragColor = vec4(col + (hash(px + fract(time) * 61.) + hash(px + 19.) - 1.) / 255., 1.); // grain hides banding
}`;

export function createSky(element) {
  const root = document.documentElement.style, still = matchMedia('(prefers-reduced-motion: reduce)');
  Object.assign(element.style, { overflow: 'hidden', contain: 'strict' });
  const canvas = document.createElement('canvas'); canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  const veil = document.createElement('div'); veil.style.cssText = 'position:absolute;inset:0;transition:opacity 2.5s'; element.append(canvas, veil);

  // ---- What the sky should look like right now ----
  let want = null, is = null, code = 'clear', spot = null, alive = true, last = 0, time = 40, timer = 0, flashAt = 9, told = '';
  function read(o) {
    const now = +(o.now ?? Date.now()), DAY = 864e5; let rise = +o.sunrise, set = +o.sunset;
    if (!rise || !set || set <= rise) { const d = new Date(now); rise = d.setHours(6, 15, 0, 0); set = d.setHours(18, 10, 0, 0); }
    // Yesterday's sunrise is as good as today's, so a stale forecast still works.
    let noon = (rise + set) / 2; noon += round((now - noon) / DAY) * DAY; const half = (set - rise) / 2, m = (half - abs(now - noon)) / 6e4, f = min(1.1, max(-.1, (now - noon + half) / (2 * half)));
    let i = HOURS.findIndex(h => h[0] > m); if (i < 0) i = HOURS.length; const a = HOURS[max(0, i - 1)], b = HOURS[min(HOURS.length - 1, i)], k = a === b ? 0 : (m - a[0]) / (b[0] - a[0]);
    const c = a[1].map((v, j) => mix(v, b[1][j], k)); if (now < noon && m < 60) { c[3] = mix(c[3], hex('#ffb3a0'), .22 * ease(-40, 0, m)); } // mornings are pinker
    const air = AIR[code = AIR[o.code] ? o.code : 'clear'], [fx, fy, , fh] = spot = o.spot?.length > 3 ? o.spot : (innerHeight > innerWidth ? [.5, .255, .95, .46] : [.213, .5, .45, 1]), tall = fx === .5, side = fx > .5 ? -1 : 1, hz = fy + fh * .285;
    const deep = mix(c[0], c[1], .5).map(v => v * .5), light = ease(-60, 40, m);
    return { c0: c[0], c1: c[1], c2: c[2], c3: c[3], c4: c[4], tone: o.tone ? hex(o.tone) : [0, 0, 0], ...air, night: 1 - ease(-62, -18, m), hz, tall: +tall, side, spot: [fx, fy],
      sun: [fx + side * (-.16 + .13 * f), hz - (m < 0 ? m / 60 * .5 : sin(PI * min(1, max(0, f))) ** .8 * (hz + .07))], moon: [fx - side * (tall ? .36 : .148), tall ? .1 : .17],
      age: ((now / DAY - 10962.76) / 29.530588) % 1, glass: [...mix([.36, .44, .62], deep, light), mix(.16, .34, light)], warm: ease(-45, -5, m) * (1 - ease(30, 110, m)) };
  }

  // ---- Shader ----
  let gl, at;
  function start() {
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) return canvas.hidden = true;
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }'], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error('sky:', gl.getShaderInfoLog(s)); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { gl = null; return canvas.hidden = true; }
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
    const px = new Uint8Array(65536); for (let i = 0, r = 7; i < 65536; i++) { r = (r * 16807) % 2147483647; px[i] = r >> 8; }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 256, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, px); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    at = {}; for (const n of 'size time cover grey gain haze fog night hz seed flash age side tall c0 c1 c2 c3 c4 tone sun spot moon'.split(' ')) at[n] = gl.getUniformLocation(p, n);
    canvas.hidden = false; resize();
  }
  // One dot per CSS pixel is plenty for something this soft.
  function resize() { const k = min(1, 960 / max(innerWidth, innerHeight)); canvas.width = round(innerWidth * k); canvas.height = round(innerHeight * k); gl?.viewport(0, 0, canvas.width, canvas.height); }
  function paint(flash) {
    if (!gl || gl.isContextLost()) return;
    const put = { size: [canvas.width, canvas.height], time, seed: seed, flash, ...is };
    for (const n in at) { const v = put[n]; if (Array.isArray(v)) gl[`uniform${v.length}fv`](at[n], v); else gl.uniform1f(at[n], v); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  let seed = 3, bright = 0;
  function step(dt) {
    if (!is) return; time += dt; seed += dt * is.wind * .011;
    const k = 1 - exp(-dt / 1.6); for (const n in want) is[n] = ['age', 'hz', 'side', 'tall', 'spot'].includes(n) ? want[n] : mix(is[n], want[n], k);
    // Lightning is a soft glow inside the cloud, never a strobe.
    if (code === 'storm' && time > flashAt + 1.4) flashAt = time + 7 + random() * 12; const f = time - flashAt, flash = code === 'storm' && f > 0 && !still.matches ? exp(-f * 4) * min(1, f * 9) * .9 : 0;
    bright = flash; tell(); paint(flash);
  }
  function tell() {
    const [r, g, b, a] = is.glass, v = `rgba(${[r, g, b].map(x => round(x * 255)).join(', ')}, ${a.toFixed(2)})`; if (v === told) return; told = v;
    root.setProperty('--glass', v); root.setProperty('--on-sky', '#ffffff');
    // Same colours without the shader: seen only when WebGL is missing or was taken away.
    const held = c => { let l = c.map(x => (mix(x, c[0] * .25 + c[1] * .55 + c[2] * .2, is.grey * .8) * is.gain) ** 2.2); const L = l[0] * .2126 + l[1] * .7152 + l[2] * .0722; if (L > CAP) l = l.map(x => x * CAP / L); return `rgb(${l.map(x => round(x ** (1 / 2.2) * 255))})`; };
    const y = p => `${(is.hz * p * 100).toFixed(1)}%`; element.style.background = `linear-gradient(${held(is.c0)} 0, ${held(is.c1)} ${y(.42)}, ${held(is.c2)} ${y(.76)}, ${held(is.c3)} ${y(1)}, ${held(is.c1.map(x => x * .6))} ${y(1.05)}, ${held(is.c0.map(x => x * .5))} 100%)`;
  }

  // ---- Rain and snow: near, middle and far pictures, each sliding past at its own speed ----
  let falling = '';
  function fall() {
    const kind = { rain: 'rain', storm: 'rain', snow: 'snow' }[code] || '', key = [kind, code === 'storm', innerWidth, innerHeight, spot].join(); if (key === falling) return; falling = key;
    const old = [...veil.children]; old.forEach(e => { e.style.opacity = 0; setTimeout(() => e.remove(), 2600); }); if (!kind) return;
    const W = innerWidth, T = 512, rows = Math.ceil(innerHeight / T) + 1, heavy = code === 'storm' ? 1.5 : 1, snow = kind === 'snow', night = want.night;
    for (const [z, n, speed] of snow ? [[.4, 150, 15], [.7, 110, 10.5], [1.15, 26, 7.5]] : [[.35, 210, 1.15], [.6, 110, .82], [1, 46, .6]]) {
      const box = document.createElement('div'), c = document.createElement('canvas'), q = z > .5 ? 2 : 1; box.style.cssText = `position:absolute;left:-60px;top:${-T}px;opacity:0;transition:opacity 2.5s`;
      c.width = (W + 120) * q; c.height = T * rows * q; c.style.cssText = `display:block;width:${W + 120}px;height:${T * rows}px`; const g = c.getContext('2d'); g.scale(q, q); g.lineCap = 'round';
      const lean = code === 'storm' ? .2 : .09;
      for (let i = 0; i < n * heavy * W / 900; i++) {
        const x = random() * (W + 120), y = random() * T, v = .5 + random() * .5, text = spot[0] === .5 ? 1 : ease(.12, .24, ((x - 60) / W - spot[0]) * (spot[0] > .5 ? -1 : 1));
        // Dimmer behind the text, so letters stay crisp.
        const a = v * (snow ? (.34 + z * .5) * (1 - text * .62) : (.1 + z * .24) * (1 - text * .5)) * (1 - night * .35);
        for (let r = -1; r <= rows; r++) { const Y = y + r * T;
          if (snow) { const R = z * 2.5 * (.6 + v * .6), d = g.createRadialGradient(x, Y, 0, x, Y, R); d.addColorStop(0, `rgba(255,255,255,${a})`); d.addColorStop(z > 1 ? .35 : .55, `rgba(255,255,255,${a * .75})`); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(x - R, Y - R, R * 2, R * 2); }
          else { const l = (16 + 46 * z) * (.6 + v * .6), d = g.createLinearGradient(x, Y - l, x, Y); d.addColorStop(0, 'rgba(205,222,245,0)'); d.addColorStop(1, `rgba(214,228,248,${a})`); g.strokeStyle = d; g.lineWidth = .5 + z * .8; g.beginPath(); g.moveTo(x + l * lean, Y - l); g.lineTo(x, Y); g.stroke(); } }
      }
      box.append(c); veil.append(box); requestAnimationFrame(() => { box.style.opacity = 1; });
      if (still.matches) continue;
      c.animate([{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(${snow ? 0 : -T * lean}px,${T}px,0)` }], { duration: speed * 1000 * (snow ? 1 : 1 / heavy ** .4), iterations: Infinity });
      if (snow) box.animate([{ transform: 'translateX(-14px)' }, { transform: 'translateX(14px)' }], { duration: 5200 + z * 2600, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    }
  }

  // ---- Loop: 12 pictures a second, and nothing at all while the page is hidden ----
  function loop() {
    if (!alive) return; const now = performance.now(), dt = min(.25, (now - last) / 1000); last = now;
    if (!document.hidden && element.clientWidth) step(still.matches ? 10 : dt);
    timer = setTimeout(loop, still.matches ? 30000 : 83);
  }
  const wake = () => { if (!document.hidden && alive) { clearTimeout(timer); last = performance.now(); loop(); } };
  const turned = () => { resize(); if (want) { falling = ''; api.set(asked); step(0); } };
  let asked = {};
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); canvas.hidden = true; });
  canvas.addEventListener('webglcontextrestored', () => { start(); step(0); });
  document.addEventListener('visibilitychange', wake); addEventListener('resize', turned);
  start();

  const api = {
    // spot is optional: the same numbers given to bot.frame(), so the light stays behind the robot when it changes sides.
    set(o) { asked = { ...asked, ...o }; const first = !want; want = read(asked); if (first) { is = { ...want }; last = performance.now(); fall(); step(0); loop(); } else fall(); },
    stop() { alive = false; clearTimeout(timer); document.removeEventListener('visibilitychange', wake); removeEventListener('resize', turned); gl?.getExtension('WEBGL_lose_context')?.loseContext(); canvas.remove(); veil.remove(); },
    // How golden the light is, 0 to 1: hand it to bot.light({ warmth }).
    get warmth() { return want ? want.warm * (1 - want.grey * .6) : 0; },
    // How bright the lightning is right now, 0 to 1.
    get flash() { return bright; },
    step, canvas,
  };
  return api;
}
