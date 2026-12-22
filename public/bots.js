// A gallery of candidate characters. Each builder returns a tick(t) for its idle motion.
import * as THREE from './vendor/three.module.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js?2';
import { RoomEnvironment } from './vendor/RoomEnvironment.js?2';
const { sin, cos, abs, PI } = Math;

const mat = (color, roughness = .5, o) => new THREE.MeshStandardMaterial({ color, roughness, ...o });
const shiny = (color, o) => new THREE.MeshPhysicalMaterial({ color, roughness: .35, clearcoat: .7, clearcoatRoughness: .25, ...o });
const glow = color => new THREE.MeshBasicMaterial({ color, toneMapped: false });
const black = new THREE.MeshPhysicalMaterial({ color: '#15121a', roughness: .12, clearcoat: 1 }), white = mat('#fffaf2', .6), spec = glow('#ffffff');
const add = (p, geo, m, x = 0, y = 0, z = 0, s) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); if (s) o.scale.set(...s); o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial; p.add(o); return o; };
const ball = new THREE.SphereGeometry(1, 40, 28);
const ell = (p, m, x, y, z, a, b = a, c = a) => add(p, ball, m, x, y, z, [a, b, c]);
const box = (p, m, x, y, z, w, h, d, r) => add(p, new RoundedBoxGeometry(w, h, d, 6, r), m, x, y, z);
const cyl = (p, m, x, y, z, r1, r2, h, n = 28) => add(p, new THREE.CylinderGeometry(r1, r2, h, n), m, x, y, z);
const pill = (p, m, x, y, z, r, l) => add(p, new THREE.CapsuleGeometry(r, l, 10, 22), m, x, y, z);
const ring = (p, m, x, y, z, R, r, arc = PI * 2) => add(p, new THREE.TorusGeometry(R, r, 14, 48, arc), m, x, y, z);
const tube = (p, m, pts, r) => add(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(a => new THREE.Vector3(...a))), 40, r, 14), m);
const group = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
const smile = (p, m, x, y, z, R = .16, r = .03) => { const s = ring(p, m, x, y, z, R, r, PI * .7); s.rotation.z = PI * 1.15; return s; };
// Shiny bead eye with highlights, in its own group so it can blink.
const bead = (p, x, y, z, r, tall = 1.15) => { const g = group(p, x, y, z); ell(g, black, 0, 0, 0, r, r * tall, r * .6); ell(g, spec, r * .32, r * .42, r * .5, r * .27); ell(g, spec, -r * .3, -r * .35, r * .52, r * .12); return g; };
const limb = (p, side, x, y, z, m, hand, r = .17, len = .5) => { const g = group(p, side * x, y, z); pill(g, m, 0, -len / 2 - r * .4, 0, r, len); ell(g, hand, 0, -len - r * 1.1, 0, r * 1.25); return g; };
const blink = (eyes, t, o = 0) => { const k = (t + o) % 4.2; const s = k < .16 ? abs(k / .08 - 1) : 1; eyes.forEach(e => { e.scale.y = Math.max(.08, s); }); };

export const BOTS = [
  { name: 'Cat', bg: '#1f4b63', build(p) {
    const fur = mat('#f59a45', .75), cream = mat('#fff0d8', .8), stripe = mat('#d06f22', .8), pink = mat('#ff9aa5', .6);
    ell(p, fur, 0, 1.12, 0, .88, 1.02, .76); ell(p, cream, 0, 1.05, .26, .6, .78, .56);
    for (const s of [-1, 1]) { ell(p, fur, s * .5, .2, .22, .32, .22, .46); ell(p, cream, s * .5, .17, .5, .22, .15, .2); }
    const h = group(p, 0, 2.55, 0); ell(h, fur, 0, 0, 0, 1.2, .98, .95); ell(h, cream, 0, -.3, .5, .66, .5, .52);
    for (const s of [-1, 1]) { const e = add(h, new THREE.ConeGeometry(.42, .78, 32), fur, s * .74, .88, 0, [1, 1, .55]); e.rotation.z = -s * .32; const i = add(h, new THREE.ConeGeometry(.25, .5, 32), pink, s * .73, .83, .13, [1, 1, .5]); i.rotation.z = -s * .32;
      for (const k of [-1, 0, 1]) { const w = cyl(h, white, s * 1.05, -.22 + k * .12, .62, .012, .012, .7, 6); w.rotation.z = PI / 2 + s * k * .16; w.rotation.y = s * .35; }
      for (const k of [0, 1]) ell(h, stripe, s * 1.1, .12 - k * .26, .26, .12, .06, .26).rotation.y = s * .4; }
    for (const k of [-1, 0, 1]) ell(h, stripe, k * .24, .86 - abs(k) * .05, .4, .07, .24, .1).rotation.x = -.75;
    const eyes = [bead(h, -.46, .08, .82, .24), bead(h, .46, .08, .82, .24)]; ell(h, pink, 0, -.14, 1.0, .1, .075, .08); smile(h, black, -.13, -.2, 1.0, .13, .024); smile(h, black, .13, -.2, 1.0, .13, .024);
    const a = [limb(p, -1, .76, 1.68, .1, fur, cream), limb(p, 1, .76, 1.68, .1, fur, cream)], tail = group(p, .3, .45, -.55); tube(tail, fur, [[0, 0, 0], [.75, .1, -.2], [1.15, .7, -.15], [1.0, 1.35, 0], [1.3, 1.75, .05]], .15); ell(tail, cream, 1.3, 1.78, .05, .19);
    return t => { h.rotation.z = sin(t * .9) * .07; h.rotation.y = sin(t * .5) * .2; tail.rotation.y = sin(t * 1.6) * .3; a[0].rotation.z = -.3; a[1].rotation.z = 2.5 + sin(t * 7) * .25; blink(eyes, t); }; } },
  { name: 'Panda', bg: '#2f6b4b', build(p) {
    const w = mat('#fffaf0', .8), b = mat('#2a2830', .75), green = mat('#7cc04b', .5), pink = mat('#ffb3ba', .8);
    ell(p, w, 0, 1.12, 0, 1.02, 1.08, .88); ell(p, b, 0, 1.68, 0, .9, .46, .8);
    for (const s of [-1, 1]) { ell(p, b, s * .58, .3, .4, .4, .4, .42); ell(p, pink, s * .58, .3, .8, .2, .2, .05); }
    const h = group(p, 0, 2.62, .05); ell(h, w, 0, 0, 0, 1.28, 1.05, 1);
    for (const s of [-1, 1]) { ell(h, b, s * .95, .82, -.05, .38, .38, .26); const q = ell(h, b, s * .5, .02, .78, .31, .38, .2); q.rotation.z = s * .5; ell(h, pink, s * .88, -.32, .66, .16, .1, .08); }
    const eyes = [bead(h, -.46, .06, .95, .16, 1), bead(h, .46, .06, .95, .16, 1)]; ell(h, w, 0, -.3, .78, .4, .28, .28); ell(h, black, 0, -.18, 1.04, .12, .08, .07); smile(h, black, 0, -.24, 1.05, .14, .026);
    const a = [limb(p, -1, .84, 1.75, .15, b, b, .24, .45), limb(p, 1, .84, 1.75, .15, b, b, .24, .45)];
    const bam = group(a[1], 0, -.75, .15); for (let i = 0; i < 4; i++) { cyl(bam, green, 0, -.7 + i * .5, 0, .085, .085, .47); ring(bam, green, 0, -.46 + i * .5, 0, .085, .025).rotation.x = PI / 2; } for (const s of [-1, 1]) { const l = ell(bam, green, s * .2, 1.0, 0, .26, .07, .1); l.rotation.z = s * .6; }
    return t => { h.rotation.z = sin(t * .8) * .09; a[0].rotation.z = -.55; a[1].rotation.set(-1.25 + sin(t * 2) * .12, 0, .15); bam.rotation.x = 1.25; p.rotation.z = sin(t * .8) * .03; blink(eyes, t, 1); }; } },
  { name: 'Astronaut', bg: '#1c2149', build(p) {
    const suit = shiny('#f4f2ee'), org = mat('#ff6b35', .45), grey = mat('#8b90a5', .5), visor = new THREE.MeshPhysicalMaterial({ color: '#0d1638', roughness: .08, clearcoat: 1, envMapIntensity: 1.6 }), eye = glow('#7ee8ff');
    box(p, grey, 0, 1.5, -.62, 1.25, 1.35, .6, .2); box(p, suit, 0, 1.35, 0, 1.5, 1.45, 1.1, .5);
    for (const s of [-1, 1]) { pill(p, suit, s * .4, .5, 0, .3, .3); ring(p, org, s * .4, .5, 0, .3, .05).rotation.x = PI / 2; box(p, grey, s * .42, .17, .12, .6, .34, .85, .16); }
    box(p, grey, 0, 1.45, .55, .8, .5, .16, .07); ['#ff5a5f', '#ffd166', '#62d98b'].forEach((c, i) => ell(p, glow(c), -.22 + i * .22, 1.52, .64, .065)); box(p, org, 0, 1.33, .63, .5, .07, .03, .012);
    ring(p, org, 0, 2.06, 0, .62, .1).rotation.x = PI / 2;
    const h = group(p, 0, 2.85, 0); ell(h, suit, 0, 0, 0, 1.12, 1.05, 1.05); ell(h, org, 0, 0, .36, .96, .78, .78); ell(h, visor, 0, 0, .48, .86, .67, .76);
    for (const s of [-1, 1]) cyl(h, grey, s * 1.12, 0, 0, .26, .26, .18).rotation.z = PI / 2; cyl(h, grey, .75, .95, -.1, .03, .03, .6); ell(h, glow('#ff5a5f'), .75, 1.28, -.1, .09);
    const eyes = [-1, 1].map(s => { const g = group(h, s * .3, .04, 1.235); ell(g, eye, 0, 0, 0, .12, .19, .03); return g; }); smile(h, eye, 0, -.14, 1.235, .14, .032);
    const a = [limb(p, -1, .82, 1.85, 0, suit, org, .24, .5), limb(p, 1, .82, 1.85, 0, suit, org, .24, .5)];
    return t => { p.position.y = .2 + sin(t * 1.2) * .14; p.rotation.z = sin(t * .7) * .06; h.rotation.y = sin(t * .5) * .25; a[0].rotation.z = -.7 + sin(t) * .1; a[1].rotation.z = 2.3 + sin(t * 5) * .2; blink(eyes, t, 2); }; } },
  { name: 'Dino', turn: .6, bg: '#6b3f73', build(p) {
    const g1 = mat('#62c370', .6), bel = mat('#f6eeb4', .7), sp = mat('#ff8a3d', .55), pink = mat('#ff9aa5', .7);
    ell(p, g1, 0, 1.15, 0, .95, 1.1, .88); ell(p, bel, 0, 1.05, .3, .68, .88, .65);
    const tail = group(p, 0, .6, -.5); for (let i = 0; i < 9; i++) { const r = .52 - i * .052; ell(tail, g1, i * .12, -.08 + i * i * .011, -i * .2, r); if (i % 2 === 0) { const c = add(tail, new THREE.ConeGeometry(.13, .28, 20), sp, i * .12, r + i * i * .011, -i * .2); c.rotation.x = -.5; } }
    for (const s of [-1, 1]) { ell(p, g1, s * .55, .32, .18, .38, .34, .52); for (const k of [-1, 0, 1]) ell(p, bel, s * .55 + k * .18, .14, .66, .08, .07, .08); }
    const h = group(p, 0, 2.6, .05); ell(h, g1, 0, .12, 0, 1.05, .92, .92); ell(h, g1, 0, -.22, .62, .86, .56, .68); ell(h, bel, 0, -.45, .6, .76, .36, .62);
    for (const s of [-1, 1]) { ell(h, black, s * .2, .06, 1.22, .05, .04, .04); ell(h, pink, s * .78, -.12, .85, .14, .09, .09); }
    const eyes = [bead(h, -.52, .42, .74, .24), bead(h, .52, .42, .74, .24)]; const m = smile(h, black, 0, -.08, 1.2, .36, .03); m.rotation.x = .15; for (const s of [-1, 1]) add(h, new THREE.ConeGeometry(.06, .12, 12), white, s * .2, -.46, 1.17).rotation.x = PI;
    for (let i = 0; i < 4; i++) { const a = -.15 - i * .5, c = add(h, new THREE.ConeGeometry(.2 - i * .01, .46, 24), sp, 0, .12 + cos(a) * 1.05, sin(a) * 1.02, [1, 1, 1]); c.rotation.x = a; }
    const a = [limb(p, -1, .78, 1.6, .35, g1, g1, .15, .26), limb(p, 1, .78, 1.6, .35, g1, g1, .15, .26)];
    return t => { p.position.y = abs(sin(t * 2.2)) * .1; h.rotation.x = sin(t * 2.2) * .04; h.rotation.y = sin(t * .6) * .22; tail.rotation.y = sin(t * 2.2) * .25; a.forEach((q, i) => { q.rotation.set(-1.1 + sin(t * 4.4 + i) * .2, 0, (i ? 1 : -1) * .3); }); blink(eyes, t, 3); }; } },
  { name: 'Ghost', bg: '#3a2c6e', build(p) {
    const b = shiny('#efe9ff', { roughness: .45 }), bl = mat('#ffb0c8', .8), mouth = mat('#5b3a8c', .5);
    const pts = [[0, 2.35], [.45, 2.28], [.85, 2.02], [1.08, 1.6], [1.14, 1.0], [1.16, .3], [1.26, -.35], [1.2, -.5], [1.0, -.42], [0, -.2]].map(([x, y]) => new THREE.Vector2(x, y)), geo = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(60), 72), q = geo.attributes.position, base = q.array.slice();
    const g = group(p, 0, 1.2, 0), body = add(g, geo, b); body.material.side = THREE.DoubleSide;
    const eyes = [bead(g, -.4, 1.35, .98, .2, 1.35), bead(g, .4, 1.35, .98, .2, 1.35)]; ell(g, mouth, 0, .98, 1.15, .14, .17, .06); for (const s of [-1, 1]) ell(g, bl, s * .7, 1.06, .85, .17, .1, .08);
    const a = [-1, 1].map(s => { const r = group(g, s * 1.02, .95, .2); ell(r, b, s * .28, 0, 0, .4, .21, .21); return r; });
    return t => { for (let i = 0; i < q.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2], k = Math.max(0, (.9 - y) / 1.4), an = Math.atan2(z, x), w = sin(an * 6 + t * 2.4) * .13 * k * k; q.setXYZ(i, x * (1 + w * .5), y + w, z * (1 + w * .5)); } q.needsUpdate = true; geo.computeVertexNormals();
      g.position.y = 1.25 + sin(t * 1.5) * .16; g.rotation.z = sin(t * .9) * .07; g.rotation.y = sin(t * .6) * .25; a[0].rotation.z = -.5 + sin(t * 2) * .2; a[1].rotation.z = .6 + sin(t * 6) * .3; blink(eyes, t, .5); }; } },
  { name: 'Retro TV', bg: '#8a3324', build(p) {
    const c = shiny('#2fa39a'), cr = mat('#ffe9c4', .5), dk = mat('#26242c', .5), scr = new THREE.MeshPhysicalMaterial({ color: '#101a1c', roughness: .15, clearcoat: 1 }), g = glow('#ffe08a'), shoe = mat('#ffc233', .45);
    for (const s of [-1, 1]) { cyl(p, dk, s * .45, .75, 0, .07, .07, 1.1); box(p, shoe, s * .48, .16, .14, .46, .32, .78, .15); box(p, cr, s * .48, .04, .14, .5, .09, .82, .04); }
    const b = group(p, 0, 2.25, 0); box(b, c, 0, 0, 0, 2.7, 2.0, 1.25, .3); box(b, cr, -.3, 0, .6, 1.85, 1.6, .16, .07); box(b, scr, -.3, 0, .66, 1.62, 1.36, .16, .07);
    for (const y of [.5, .08]) { cyl(b, cr, .98, y, .66, .15, .15, .16).rotation.x = PI / 2; box(b, dk, .98, y, .75, .04, .2, .03, .01); } for (let i = 0; i < 4; i++) box(b, dk, .98, -.32 - i * .11, .63, .36, .045, .03, .012);
    for (const s of [-1, 1]) { const r = cyl(b, dk, s * .34, 1.36, 0, .028, .028, 1.0, 10); r.rotation.z = -s * .6; ell(b, shoe, s * .63, 1.78, 0, .09); } ell(b, dk, 0, .98, 0, .24, .14, .24);
    const eyes = [-1, 1].map(s => { const e = group(b, -.3 + s * .36, .14, .75); box(e, g, 0, 0, 0, .22, .4, .02, .008); return e; }); for (const [x, y] of [[-.24, -.3], [-.12, -.38], [0, -.38], [.12, -.38], [.24, -.3]]) box(b, g, -.3 + x, y, .75, .11, .09, .02, .008);
    const a = [-1, 1].map(s => { const r = group(p, s * 1.36, 2.1, 0); tube(r, dk, [[0, 0, 0], [s * .35, -.2, .05], [s * .4, -.6, .15]], .06); ell(r, white, s * .4, -.74, .16, .21); ell(r, white, s * .24, -.68, .24, .09); return r; });
    return t => { b.rotation.z = sin(t * 2) * .05; b.position.y = 2.25 + abs(sin(t * 2)) * .06; a[0].rotation.z = sin(t * 2) * .12; a[1].rotation.z = 1.9 + sin(t * 6) * .25; blink(eyes, t, 1.7); }; } },
  { name: 'One-eye', bg: '#b8641e', build(p) {
    const r = shiny('#e23f4e'), dk = mat('#2a2830', .5), st = mat('#c9ced8', .3, { metalness: .7 }), w = shiny('#ffffff'), iris = mat('#3aa7e0', .3), tyre = mat('#2a2830', .85);
    const wheel = group(p, 0, .58, 0); ring(wheel, tyre, 0, 0, 0, .42, .17).rotation.y = PI / 2; const hub = cyl(wheel, st, 0, 0, 0, .26, .26, .2); hub.rotation.z = PI / 2; for (let i = 0; i < 5; i++) { const q = cyl(wheel, st, 0, sin(i * 1.257) * .24, cos(i * 1.257) * .24, .04, .04, .4, 10); q.rotation.x = PI / 2 - i * 1.257; }
    for (const s of [-1, 1]) pill(p, st, s * .3, .95, 0, .07, .6);
    const b = group(p, 0, 2.35, 0); ell(b, r, 0, 0, 0, 1.22, 1.22, 1.15); ring(b, dk, 0, .1, .86, .8, .1); const eye = group(b, 0, .1, .66); ell(eye, w, 0, 0, 0, .8, .8, .7); ell(eye, iris, 0, 0, .52, .4, .4, .24); ell(eye, black, 0, 0, .66, .23, .23, .14); ell(eye, spec, .14, .16, .79, .075);
    const lid = add(b, new THREE.SphereGeometry(.85, 40, 20, 0, PI * 2, 0, PI / 2), r, 0, .1, .66, [1, 1, .9]); smile(b, dk, 0, -.7, .98, .22, .04).rotation.x = .5;
    const sp = group(b, 0, 1.2, 0); for (const [x, z, h] of [[-.16, -.3, .42], [0, 0, .6], [.17, -.3, .4]]) { const q = cyl(sp, dk, x, h / 2 - .08, 0, .02, .035, h, 8); q.rotation.z = z * 1.2 * Math.sign(x || 1); }
    const a = [-1, 1].map(s => { const g = group(b, s * 1.15, -.1, .1); pill(g, st, 0, -.4, 0, .075, .6); const c = group(g, 0, -.85, 0); ell(c, dk, 0, 0, 0, .15); for (const k of [-1, 1]) { const f = pill(c, r, k * .13, -.2, 0, .065, .2); f.rotation.z = k * .3; } return g; });
    return t => { wheel.rotation.x = sin(t * 1.3) * .9; p.position.z = sin(t * 1.3) * .18; b.rotation.z = sin(t * 1.1) * .07; b.rotation.x = cos(t * 1.3) * .06; eye.rotation.set(sin(t * .7) * .15, sin(t * .9) * .4, 0); const k = (t + 2.4) % 4.2, c = k < .22 ? 1 - abs(k / .11 - 1) : 0; lid.rotation.x = -.75 + c * 2; a[0].rotation.z = -.5 + sin(t * 1.3) * .2; a[1].rotation.z = 2.2 + sin(t * 5) * .25; }; } },
  { name: 'Planet bot', bg: '#12554f', build(p) {
    const b = shiny('#8f7bf0'), lt = shiny('#c9bdff'), y = mat('#ffcf4d', .4), dk = mat('#26243a', .5), scr = new THREE.MeshPhysicalMaterial({ color: '#12102a', roughness: .12, clearcoat: 1 }), g = glow('#9dffcf');
    const r = group(p, 0, 2.1, 0); ell(r, b, 0, 0, 0, 1.25, 1.2, 1.2); ell(r, lt, 0, .12, .52, .98, .8, .84); ell(r, scr, 0, .12, .66, .84, .64, .78);
    const eyes = [-1, 1].map(s => { const e = group(r, s * .32, .18, 1.425); ell(e, g, 0, 0, 0, .13, .2, .03); return e; }); smile(r, g, 0, -.02, 1.43, .14, .032);
    const orbit = group(r, 0, -.12, 0); orbit.rotation.set(.22, 0, -.2); const o = ring(orbit, y, 0, 0, 0, 1.72, .11); o.rotation.x = PI / 2; o.scale.z = .5; const moon = ell(orbit, white, 1.72, 0, 0, .17);
    cyl(r, dk, 0, 1.35, 0, .05, .07, .4); const prop = group(r, 0, 1.58, 0); for (const s of [-1, 1]) ell(prop, y, s * .42, 0, 0, .42, .04, .13).rotation.x = s * .25; ell(prop, dk, 0, 0, 0, .1);
    const a = [-1, 1].map(s => { const h = group(p, s * 1.75, 1.3, .65); ell(h, lt, 0, 0, 0, .27, .25, .25); ell(h, lt, -s * .2, .14, .06, .1); return h; });
    return t => { r.position.y = 2.15 + sin(t * 1.7) * .13; r.rotation.y = sin(t * .6) * .22; r.rotation.z = sin(t * .9) * .05; prop.rotation.y = t * 14; moon.position.set(cos(t * 1.4) * 1.72, 0, sin(t * 1.4) * 1.72); a[0].position.y = 1.25 + sin(t * 1.7 + 1) * .12; a[1].position.set(1.8 + sin(t * 6) * .12, 2.7 + sin(t * 1.7) * .1, .6); blink(eyes, t, 2.9); }; } },
];

export function gallery(canvas, cells) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' }); R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setScissorTest(true);
  R.shadowMap.enabled = true; R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.05;
  const pm = new THREE.PMREMGenerator(R), env = pm.fromScene(new RoomEnvironment(), .04).texture;
  const items = BOTS.map(b => {
    const scene = new THREE.Scene(); scene.background = new THREE.Color(b.bg); scene.environment = env; scene.environmentIntensity = .6;
    const key = new THREE.DirectionalLight('#fff1dc', 2.4); key.position.set(-4, 8, 6); key.castShadow = true; key.shadow.mapSize.set(512, 512); key.shadow.radius = 4; key.shadow.normalBias = .04; key.shadow.bias = -.0006; Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -3, near: 2, far: 18 });
    const rim = new THREE.DirectionalLight('#fff', 1.7); rim.position.set(4, 4, -5); scene.add(key, rim);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.42, .3, 64), mat(new THREE.Color(b.bg).lerp(new THREE.Color('#fff'), .16), .85)); floor.position.y = -.15; floor.receiveShadow = true; scene.add(floor);
    const spin = new THREE.Group(), g = new THREE.Group(); spin.add(g); scene.add(spin); const tick = b.build(g); const cam = new THREE.PerspectiveCamera(24, 1, 1, 60); return { scene, spin, tick, cam };
  });
  let last = 0;
  (function loop(now) {
    requestAnimationFrame(loop); if (now - last < 31) return; last = now; const t = now / 1000, list = cells(), W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== Math.round(W * R.getPixelRatio()) || canvas.height !== Math.round(H * R.getPixelRatio())) R.setSize(W, H, false);
    for (const c of list) { const it = items[c.i], top = c.top; it.tick(t + c.i * 1.3); it.spin.rotation.y = c.turn ?? BOTS[c.i].turn ?? .12; it.cam.aspect = c.w / c.h; const h = Math.max(5.3, 4.9 * c.h / c.w); it.cam.position.set(0, 2.7, h / 2 / Math.tan(12 * PI / 180)); it.cam.lookAt(0, 1.95, 0); it.cam.updateProjectionMatrix();
      const y = H - top - c.h; R.setViewport(c.left, y, c.w, c.h); R.setScissor(c.left, y, c.w, c.h); R.render(it.scene, it.cam); }
  })(0);
}
