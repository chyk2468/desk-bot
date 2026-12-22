// The 3D robot. Everything is modelled in code, so there is no model file to load.
// show(state) picks what it acts out, act(name) plays a short one-off move on top.
// Phones keep vendor files for a week. After changing one, raise its ?number.
import * as THREE from './vendor/three.module.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js?2';

const { sin, cos, abs, max, min, exp, PI } = Math;
const V = (o, x, y, z) => (o.position.set(x, y, z), o);

export function createBot(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 1, 60), calm = matchMedia('(prefers-reduced-motion: reduce)');

  // A photo studio: dark walls in the colour of the sky, with white soft boxes that draw long clean highlights on the shell.
  const studio = (wall, boxes) => {
    const s = new THREE.Scene(), ball = new THREE.SphereGeometry(14, 24, 16), p = ball.attributes.position, c = new THREE.Color(wall), shade = [];
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 14, k = y < 0 ? .1 + .35 * exp(y * 6) : .45 + .4 * (1 - y); shade.push(c.r * k, c.g * k, c.b * k); }
    ball.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3)); s.add(new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    for (const [w, h, x, y, z, power] of [[7, 4.5, -1.5, 9, 3, 9], [1.6, 8, -9, 2.5, 3.5, 8], [.8, 8, 9, 2, 1.5, 7], [6, 1.2, 0, -1.2, 11, .5]]) {
      const m = V(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), x, y, z); m.material.color.set(boxes).multiplyScalar(power); m.lookAt(0, 1, 0); s.add(m); }
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, .015); pm.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return rt;
  };
  let room = studio('#8fb4dc', '#ffffff'); scene.environment = room.texture;

  const key = V(new THREE.DirectionalLight('#ffffff', 1.75), -4, 7, 6.5);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.bias = -.0005; key.shadow.normalBias = .03;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5.5, bottom: -2, near: 2, far: 18 });
  const rim = V(new THREE.DirectionalLight('#ffffff', 3), 4.5, 3, -4), back = V(new THREE.DirectionalLight('#bcdcff', 3), -4.5, 4.5, -4.5), fill = new THREE.HemisphereLight('#ffffff', '#8890a0', .5);
  scene.add(key, rim, back, fill);

  // ---- Materials ----
  const std = (color, roughness = .5, o) => new THREE.MeshStandardMaterial({ color, roughness, ...o });
  const shell = new THREE.MeshPhysicalMaterial({ color: '#fff3dd', roughness: .42, clearcoat: 1, clearcoatRoughness: .07 });
  const accent = std('#c6c9d1', .24, { metalness: .92 }), cloth = std('#4b5f8f', .9), dark = std('#1d1e23', .5), paper = std('#f7f7f9', .8), red = std('#e5484d', .45);
  // Its own, very weak reflection: a bright one would wash out the face when the head tilts.
  const glass = std('#05070b', .16, { envMap: scene.environment, envMapIntensity: .3 });
  const stageMat = std('#1d1e22', .3, { metalness: .6 }), glow = new THREE.MeshBasicMaterial({ color: '#8ff0d0', toneMapped: false });

  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => {
    const m = V(new THREE.Mesh(geo, mat), x, y, z); m.castShadow = m.receiveShadow = true; parent?.add(m); return m;
  };
  const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 6, r);
  const group = (x, y, z, parent) => { const g = V(new THREE.Group(), x, y, z); parent?.add(g); return g; };
  const drawn = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, g, t };
  };
  const plane = (w, h, map, parent, x, y, z, o) => {
    const m = V(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, ...o })), x, y, z);
    parent.add(m); return m;
  };
  const FONT = '-apple-system, system-ui, sans-serif';

  // Many small parts of one material become a single mesh, so the phone has less to draw.
  const solid = (mat, parent, parts) => {
    const pos = [], nor = [], idx = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (const [geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx] of parts) {
      geo.applyMatrix4(m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
      const at = pos.length / 3, n = geo.attributes.position.count; for (const v of geo.attributes.position.array) pos.push(v); for (const v of geo.attributes.normal.array) nor.push(v);
      if (geo.index) for (const i of geo.index.array) idx.push(i + at); else for (let i = 0; i < n; i++) idx.push(i + at);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return mesh(g, mat, 0, 0, 0, parent);
  };
  const tube = (r1, r2, h, n = 32) => new THREE.CylinderGeometry(r1, r2, h, n), ball = r => new THREE.SphereGeometry(r, 32, 22), ring = (r, t) => new THREE.TorusGeometry(r, t, 14, 56), pill = (r, h) => new THREE.CapsuleGeometry(r, h, 8, 22);
  const halo = drawn(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (let i = 0; i <= 10; i++) r.addColorStop(i / 10, `rgba(255,255,255,${(exp(-i * .42) - exp(-4.2)) * (1 - i / 10)})`); g.fillStyle = r; g.fillRect(0, 0, w, w); }).t;
  const blooms = [], bloom = (size, power, parent, x, y, z) => { const s = V(new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, toneMapped: false })), x, y, z); s.scale.setScalar(size); s.userData.power = power; parent.add(s); blooms.push(s); return s; };

  // ---- Floor: polished, seen only by what it does to light. It draws the robot's reflection, its soft shadow and the status ring. ----
  const EYE_Y = 1.9, mirror = new THREE.PerspectiveCamera(), mirrored = new THREE.WebGLRenderTarget(400, 144, { type: THREE.HalfFloatType });
  const floorMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true,
    uniforms: { map: { value: mirrored.texture }, proj: { value: new THREE.Matrix4() }, tone: { value: new THREE.Color() }, pulse: { value: 1 }, gloss: { value: .5 }, dim: { value: 1 }, blobs: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, eye: { value: new THREE.Vector3() } },
    vertexShader: 'uniform mat4 proj; varying vec4 vUv4; varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.)).xyz; vUv4 = proj * vec4(vP, 1.); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
    fragmentShader: `uniform sampler2D map; uniform vec3 tone, eye; uniform float pulse, gloss, dim; uniform vec4 blobs[4]; varying vec4 vUv4; varying vec3 vP;
      void main() {
        // How far below the feet this spot looks: the reflection gets softer and weaker with it.
        float deep = eye.y * (1. - eye.z / max(.1, eye.z - vP.z)) * -1., side = smoothstep(2.65, 2., abs(vP.x));
        vec2 uv = vUv4.xy / vUv4.w; float soft = .004 + .022 * clamp(deep, 0., 1.2); vec4 r = vec4(0.);
        for (int i = 0; i < 12; i++) { float a = float(i) * 2.4, k = sqrt((float(i) + .5) / 12.); r += texture2D(map, uv + vec2(cos(a) * .62, sin(a) * 1.5) * k * soft); } r /= 12.;
        float fade = gloss * side * exp(-max(deep, 0.) * 1.35) * smoothstep(1.25, .7, deep);
        gl_FragColor = vec4(r.rgb / max(r.a, .001), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 col = gl_FragColor.rgb; float a = r.a * fade, dark = 0.;
        for (int i = 0; i < 4; i++) { vec2 d = (vP.xz - blobs[i].xy) / blobs[i].z; dark = 1. - (1. - dark) * (1. - blobs[i].w * exp(-dot(d, d) * 1.7)); }
        dark *= side; float R = length(vP.xz), w = fwidth(R) * .8;
        float line = exp(-pow((R - 1.72) / (.014 + w), 2.)), air = exp(-pow((R - 1.72) / .22, 2.)) * .2 + exp(-R * R * .42) * .16; vec3 light = tone * (line * .95 * (.45 + .55 * smoothstep(-1.7, 1.7, vP.z)) + air) * pulse * dim * side;
        vec3 sum = col * a + light; float A = max(max(sum.r, sum.g), sum.b); gl_FragColor = vec4(min(sum, 1.), min(1., max(A, 1. - (1. - a) * (1. - dark))));
      }` });
  const floor = V(new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1).rotateX(-PI / 2), floorMat), 0, 0, 0); floor.renderOrder = -1; scene.add(floor);

  // ---- Robot ----
  const rig = group(0, 0, 0, scene), feet = [], HIP = .78;
  const rr = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2;
    s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y).lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y); return s; };
  const slab = (w, h, r, depth, bevel = 0) => new THREE.ExtrudeGeometry(rr(w, h, r), { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 6, curveSegments: 28 });
  const legs = [], rubber = std('#ff9f5a', .7);
  for (const s of [-1, 1]) {
    const leg = group(0, HIP, 0, rig); legs.push(leg); // Each leg swings from the hip when it walks.
    solid(dark, leg, [[pill(.12, .36), s * .4, .4 - HIP, 0], [ball(.15), s * .4, .62 - HIP, 0]]);
    const foot = group(s * .42, -HIP, -.3, leg); feet.push(foot);
    mesh(box(.5, .24, 1.04, .11), shell, 0, .13, .4, foot);
    mesh(box(.52, .07, 1.05, .03), dark, 0, .035, .4, foot);
    mesh(box(.3, .02, .42, .01), rubber, 0, -.004, .62, foot); mesh(box(.26, .02, .24, .01), rubber, 0, -.004, .14, foot); // The soles show when it sits down.
  }
  const torso = group(0, .6, 0, rig);
  mesh(box(1.52, 1.36, 1.18, .54), shell, 0, .68, 0, torso); mesh(box(1.0, .4, .8, .18), dark, 0, .02, 0, torso);
  mesh(ring(.205, .034), accent, 0, .74, .585, torso);
  const heart = mesh(new THREE.CircleGeometry(.175, 40), glow, 0, .74, .596, torso); heart.castShadow = false; bloom(.95, .5, torso, 0, .74, .68);
  solid(dark, torso, [[tube(.27, .33, .34), 0, 1.4, 0], [ring(.29, .03), 0, 1.36, 0, PI / 2], [ring(.285, .03), 0, 1.43, 0, PI / 2]]);

  const head = group(0, 1.48, 0, torso);
  mesh(box(2.3, 1.64, 1.6, .68), shell, 0, .83, 0, head);
  mesh(slab(1.8, 1.16, .47, .03, .02), accent, 0, .82, .765, head);
  mesh(slab(1.66, 1.02, .41, .05, .05), glass, 0, .82, .755, head);
  for (const s of [-1, 1]) {
    solid(dark, head, [[tube(.35, .37, .14, 48), s * 1.18, .83, 0, 0, 0, PI / 2], [tube(.2, .2, .03, 40), s * 1.27, .83, 0, 0, 0, PI / 2]]);
    mesh(ring(.335, .026), accent, s * 1.25, .83, 0, head).rotation.y = PI / 2;
    mesh(ring(.245, .024), glow, s * 1.262, .83, 0, head).rotation.y = PI / 2; bloom(.8, .3, head, s * 1.36, .83, 0);
  }
  // A hairline where the two halves of the shell meet, like on any well-made thing.
  const seam = (w, h, r, y, parent) => { const s = new THREE.Shape(), x = w / 2 - r, k = h / 2 - r; s.absarc(x, k, r, 0, PI / 2).absarc(-x, k, r, PI / 2, PI).absarc(-x, -k, r, PI, PI * 1.5).absarc(x, -k, r, PI * 1.5, PI * 2);
    const m = mesh(new THREE.ExtrudeGeometry(s, { depth: .011, bevelEnabled: false, curveSegments: 40 }), std('#8d8578', .8), 0, y, -.02, parent); m.castShadow = false; };
  seam(2.306, 1.646, .683, .83, head); seam(1.526, 1.366, .543, .68, torso);
  const antenna = group(0, 1.62, 0, head);
  solid(accent, antenna, [[tube(.022, .03, .3, 18), 0, .15, 0], [tube(.085, .11, .05, 28), 0, .03, 0]]);
  mesh(ball(.085), glow, 0, .35, 0, antenna); bloom(.75, .6, antenna, 0, .35, .05);

  const face = drawn(512, 324, () => {}); plane(1.62, 1.025, face.t, head, 0, .82, .862);
  // A window of light on the visor, the way curved glass catches a soft box.
  plane(1.7, 1.06, drawn(425, 265, (g, w, h) => { g.beginPath(); g.roundRect(5, 5, w - 10, h - 10, 100); g.clip(); const l = g.createLinearGradient(w * .1, 0, w * .42, h * .8); l.addColorStop(0, 'rgba(225,238,255,.3)'); l.addColorStop(.5, 'rgba(225,238,255,.07)'); l.addColorStop(1, 'rgba(225,238,255,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * .66, 0); g.bezierCurveTo(w * .5, h * .35, w * .22, h * .55, 0, h * .72); g.fill(); }).t, head, 0, .82, .866);

  const arm = side => {
    const shoulder = group(side * .82, .98, 0, torso);
    solid(dark, shoulder, [[ball(.185)], [pill(.108, .34), 0, -.27, 0], [ball(.14), 0, -.53, 0]]);
    mesh(ring(.15, .022), accent, 0, -.17, 0, shoulder).rotation.x = PI / 2;
    const elbow = group(0, -.55, 0, shoulder);
    mesh(new THREE.LatheGeometry([[0, .04], [.1, .035], [.15, -.0], [.178, -.08], [.185, -.2], [.172, -.34], [.14, -.43], [.11, -.45], [0, -.45]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 36), shell, 0, 0, 0, elbow);
    mesh(ring(.112, .02), accent, 0, -.455, 0, elbow).rotation.x = PI / 2;
    const hand = group(0, -.56, 0, elbow);
    mesh(ball(.12), dark, 0, .04, 0, hand); mesh(box(.3, .28, .16, .08), dark, 0, -.13, 0, hand);
    // A thumb on the inside, and four fingers from the palm, the outer ones shorter. The curl below closes them all.
    const th = -side * .5; solid(dark, hand, [[pill(.05, .08), -side * .17 + .09 * sin(th), -.1 - .09 * cos(th), .03, 0, 0, th]]);
    const fingers = group(0, -.26, 0, hand);
    solid(dark, fingers, [[.17, .04, -.105], [.2, .042, -.035], [.22, .044, .035], [.19, .042, .1]].map(([L, r, x]) => [pill(r, L - 2 * r), x, -L / 2, 0]));
    return { side, shoulder, elbow, hand, fingers, curl: -.6 };
  };
  const A = arm(-1), B = arm(1);

  // ---- Props. Each one pops in only while its action needs it. ----
  const props = {}, prop = (name, parent, x, y, z) => { const g = group(x, y, z, parent); g.visible = false; g.scale.setScalar(.001); g.userData = { size: { v: .001 }, speed: { v: 0 } }; props[name] = g; return g; };

  const desk = prop('desk', rig, 0, 0, 1.28);
  mesh(box(1.95, .12, 1.05, .05), stageMat, 0, .9, 0, desk); mesh(new THREE.CylinderGeometry(.09, .09, .86, 16), dark, 0, .43, .1, desk); mesh(new THREE.CylinderGeometry(.42, .46, .08, 32), dark, 0, .04, .1, desk);
  mesh(box(1.25, .06, .78, .025), dark, 0, .99, -.02, desk);
  const lid = group(0, 1.02, .37, desk); lid.rotation.x = .3; mesh(box(1.25, .82, .05, .025), accent, 0, .41, 0, lid);
  const logo = mesh(new THREE.CircleGeometry(.1, 28), glow, 0, .43, .027, lid); logo.castShadow = false;
  const screenLight = V(new THREE.PointLight('#9be8ff', 0, 4), 0, 1.5, .1); desk.add(screenLight);

  // The sign hangs from the raised hand and is turned back upright.
  const sign = prop('sign', B.hand, 0, 0, 0); sign.rotation.z = -2.62;
  mesh(new THREE.CylinderGeometry(.05, .05, 1.1, 12), dark, .08, .4, 0, sign).rotation.z = -.15;
  mesh(box(1.5, 1.05, .12, .055), accent, .17, 1.37, 0, sign); mesh(box(1.34, .89, .13, .06), paper, .17, 1.37, .01, sign);
  const signArt = drawn(512, 340, () => {}); plane(1.3, .86, signArt.t, sign, .17, 1.37, .08);

  const mail = prop('mail', rig, 0, 1.5, 1.15);
  mesh(box(1.4, .92, .1, .045), paper, 0, 0, 0, mail);
  plane(1.36, .88, drawn(512, 330, (g, w, h) => { g.strokeStyle = '#c9b892'; g.lineWidth = 9; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(10, 14); g.lineTo(w / 2, h * .6); g.lineTo(w - 10, 14); g.moveTo(10, h - 12); g.lineTo(w * .36, h * .45); g.moveTo(w - 10, h - 12); g.lineTo(w * .64, h * .45); g.stroke(); }).t, mail, 0, 0, .053);
  // The flap folds back over the top edge, then the letter slides out with the sender's name on it.
  const flap = group(0, .45, .06, mail), fold = new THREE.Shape(); fold.moveTo(-.68, 0).lineTo(.68, 0).lineTo(0, -.56).lineTo(-.68, 0);
  mesh(new THREE.ExtrudeGeometry(fold, { depth: .02, bevelEnabled: false }), std('#e9e9ee', .8), 0, 0, 0, flap); mesh(new THREE.CylinderGeometry(.13, .13, .05, 28), red, 0, -.5, .03, flap).rotation.x = PI / 2;
  const letter = group(0, 0, -.035, mail); mesh(box(1.22, .8, .02, .01), paper, 0, 0, 0, letter); const letterArt = drawn(512, 336, () => {}); plane(1.2, .78, letterArt.t, letter, 0, 0, .013);

  const parcel = prop('parcel', rig, 0, 1.5, 1.15); mesh(box(1.15, .95, .85, .05), std('#c99a63', .85), 0, 0, 0, parcel); mesh(box(.2, .97, .87, .03), std('#e8d3a8', .6), 0, 0, 0, parcel);
  const arrow = new THREE.Shape(); arrow.moveTo(-.07, .2).lineTo(.07, .2).lineTo(.07, 0).lineTo(.18, 0).lineTo(0, -.2).lineTo(-.18, 0).lineTo(-.07, 0).lineTo(-.07, .2);
  mesh(new THREE.ExtrudeGeometry(arrow, { depth: .02, bevelEnabled: false }), dark, .34, -.14, .425, parcel);

  const gilt = std('#ffc83d', .25, { metalness: .75 }), trophy = prop('trophy', rig, 0, 1.52, 1.15), turned = p => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 40);
  mesh(turned([[0, 0], [.1, .02], [.26, .16], [.38, .42], [.4, .72], [.36, .72], [.33, .44], [.2, .2], [0, .12]]), gilt, 0, 0, 0, trophy); mesh(turned([[0, -.34], [.16, -.34], [.07, -.2], [.06, 0], [0, 0]]), gilt, 0, 0, 0, trophy); mesh(box(.5, .18, .5, .04), dark, 0, -.42, 0, trophy);
  for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(.17, .035, 12, 28, PI), gilt, s * .37, .46, 0, trophy).rotation.z = -s * PI / 2;
  // A builder's helmet: work to do.
  const helmet = prop('helmet', head, 0, 1.36, 0), shellHat = std('#ffb31a', .35); mesh(new THREE.SphereGeometry(.98, 40, 20, 0, PI * 2, 0, PI / 2), shellHat, 0, 0, 0, helmet).scale.set(1, .66, .86); mesh(new THREE.CylinderGeometry(1.06, 1.1, .07, 48), shellHat, 0, .02, .1, helmet).scale.z = .95; for (const x of [-.3, 0, .3]) mesh(new THREE.TorusGeometry(.97, .045, 10, 40, PI), shellHat, x * .9, 0, 0, helmet).rotation.y = PI / 2; for (const x of [-.27, .27]) helmet.children.at(x < 0 ? -3 : -1).scale.set(.84, .64, 1); helmet.children.at(-2).scale.set(.89, .69, 1);

  const power = prop('power', rig, 0, 1.42, 1.2); mesh(box(.95, 1.3, .5, .12), dark, 0, 0, 0, power); mesh(box(.4, .16, .3, .05), accent, 0, .7, 0, power);
  const charge = mesh(box(.75, 1.1, .5, .06), new THREE.MeshBasicMaterial({ color: '#30d158', toneMapped: false }), 0, 0, .04, power); charge.castShadow = false;

  const cell = prop('cell', rig, 0, 1.28, 1.2); cell.rotation.z = .12;
  mesh(new THREE.CylinderGeometry(.36, .36, .86, 36), paper, 0, 0, 0, cell); mesh(new THREE.CylinderGeometry(.367, .367, .2, 36), red, 0, -.27, 0, cell);
  for (const y of [-.43, .43]) mesh(new THREE.CylinderGeometry(.38, .38, .09, 36), dark, 0, y, 0, cell); mesh(new THREE.CylinderGeometry(.14, .14, .14, 24), dark, 0, .53, 0, cell);

  const book = prop('book', rig, 0, 1.42, 1.02); book.rotation.x = -.35;
  for (const s of [-1, 1]) { const half = group(0, 0, 0, book); half.rotation.y = s * .32; mesh(box(.78, 1.0, .07, .03), accent, s * .39, 0, 0, half); mesh(box(.7, .9, .09, .03), paper, s * .37, 0, -.05, half); }
  mesh(box(.12, 1.0, .09, .04), dark, 0, 0, .01, book);
  const leaf = group(0, 0, -.1, book); mesh(box(.66, .86, .015, .006), paper, .34, 0, 0, leaf);

  const lens = prop('lens', rig, .78, 1.98, 1.12); lens.rotation.z = .32;
  mesh(new THREE.CylinderGeometry(.06, .075, .6, 16), dark, 0, .1, 0, lens); mesh(new THREE.TorusGeometry(.4, .065, 14, 40), accent, 0, .8, 0, lens);
  const lensGlass = mesh(new THREE.CircleGeometry(.38, 36), new THREE.MeshPhysicalMaterial({ color: '#dff6ff', transparent: true, opacity: .16, roughness: .05, depthWrite: false }), 0, .8, 0, lens); lensGlass.castShadow = false; lensGlass.renderOrder = 3;

  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffe27a', toneMapped: false }), idea = prop('idea', rig, 1.02, 4.12, .2);
  mesh(new THREE.SphereGeometry(.21, 28, 22), bulbMat, 0, .06, 0, idea).castShadow = false; mesh(new THREE.CylinderGeometry(.11, .085, .15, 20), dark, 0, -.19, 0, idea);

  const water = prop('water', rig, 0, 1.42, 1.14);
  mesh(new THREE.CylinderGeometry(.4, .31, .95, 36, 1, true), new THREE.MeshPhysicalMaterial({ color: '#e9fbff', transparent: true, opacity: .35, roughness: .05, depthWrite: false, side: THREE.DoubleSide }), 0, 0, 0, water).castShadow = false;
  mesh(new THREE.CylinderGeometry(.36, .295, .68, 36), std('#4fc3f7', .15), 0, -.1, 0, water); mesh(new THREE.CylinderGeometry(.035, .035, 1.2, 12), red, .1, .3, 0, water).rotation.z = -.22;

  const snack = prop('snack', rig, 0, 2.42, 1.42); snack.rotation.z = PI / 2 - .2;
  mesh(new THREE.CylinderGeometry(.17, .17, .5, 28), std('#5fd38a', .4), 0, 0, 0, snack); for (const y of [-.26, .26]) mesh(new THREE.CylinderGeometry(.18, .18, .07, 28), dark, 0, y, 0, snack); mesh(new THREE.CylinderGeometry(.07, .07, .09, 18), dark, 0, .33, 0, snack);

  const chat = prop('chat', rig, 1.6, 3.6, .3), green = std('#37c871', .45);
  mesh(box(1.15, .8, .22, .1), green, 0, 0, 0, chat); const tip = mesh(new THREE.ConeGeometry(.18, .4, 4), green, -.35, -.55, 0, chat); tip.rotation.z = PI - .35; tip.scale.z = .5;
  const dots = [-1, 0, 1].map(k => mesh(new THREE.SphereGeometry(.1, 18, 14), paper, k * .28, 0, .12, chat));

  // ---- Props for the daily-life actions ----
  const lines = (g, w, h, title) => { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h); g.fillStyle = '#23262e'; g.font = `800 64px ${FONT}`; g.textAlign = 'center'; g.fillText(title, w / 2, 74); g.fillStyle = '#b9b2a3'; for (let i = 0; i < 6; i++) g.fillRect(36, 110 + i * 36, (w - 72) * (i % 3 === 2 ? .6 : 1), 12); };
  const news = prop('news', rig, 0, 1.5, 1.12); news.rotation.x = -.25; mesh(box(1.7, 1.15, .05, .02), paper, 0, 0, 0, news); plane(1.6, 1.06, drawn(512, 340, (g, w, h) => lines(g, w, h, 'TODAY')).t, news, 0, 0, .03);
  const board = prop('board', rig, -.1, 1.5, 1.12); mesh(box(1.1, 1.35, .08, .04), accent, 0, 0, 0, board); mesh(box(.94, 1.12, .09, .03), paper, 0, -.05, .01, board); mesh(box(.4, .14, .14, .04), dark, 0, .64, .03, board);
  const boardArt = drawn(256, 300, (g, w) => { g.strokeStyle = '#37c871'; g.lineWidth = 34; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(55, 160); g.lineTo(110, 215); g.lineTo(205, 90); g.stroke(); }); const tickMark = plane(.8, .94, boardArt.t, board, 0, -.05, .07);
  const plate = prop('plate', rig, 0, 1.25, 1.12); plate.rotation.x = .5; mesh(new THREE.CylinderGeometry(.62, .42, .12, 40), paper, 0, 0, 0, plate); mesh(new THREE.CylinderGeometry(.4, .4, .02, 36), std('#e7dcc6', .8), 0, .065, 0, plate); mesh(box(.07, .9, .05, .02), std('#c9ced8', .3), .86, .3, 0, plate);
  // Rice, a curry, greens and an egg: something you would want to eat.
  mesh(new THREE.SphereGeometry(.21, 28, 14, 0, PI * 2, 0, PI / 2), std('#fffdf6', .9), -.15, .07, -.08, plate).scale.y = .8; mesh(new THREE.CylinderGeometry(.17, .15, .06, 28), std('#e8842c', .35), .19, .09, -.1, plate); solid(std('#c2541b', .4), plate, [[ball(.05), .14, .12, -.14], [ball(.045), .25, .12, -.07], [ball(.04), .2, .12, -.02]]);
  solid(std('#4fb14a', .7), plate, [[ball(.075), -.12, .1, .21], [ball(.065), -.02, .1, .25], [ball(.06), -.2, .1, .15], [ball(.055), -.07, .15, .2]]); mesh(new THREE.CylinderGeometry(.11, .11, .035, 24), std('#ffffff', .6), .17, .09, .18, plate); mesh(new THREE.SphereGeometry(.055, 18, 10, 0, PI * 2, 0, PI / 2), std('#ffc02e', .4), .17, .1, .18, plate);
  const candle = prop('candle', rig, .95, 1.75, .95); mesh(new THREE.CylinderGeometry(.13, .13, .5, 24), paper, 0, 0, 0, candle); mesh(new THREE.CylinderGeometry(.28, .22, .07, 28), accent, 0, -.27, 0, candle); mesh(new THREE.CylinderGeometry(.012, .012, .1, 8), dark, 0, .29, 0, candle);
  // A flame has a tip, a glowing body and a pale heart.
  const drop = k => new THREE.LatheGeometry([[0, -.1], [.055, -.08], [.085, -.02], [.075, .05], [.045, .13], [.018, .2], [0, .26]].map(([x, y]) => new THREE.Vector2(x * k, y * k)), 24), flame = group(0, .38, 0, candle);
  mesh(drop(1), new THREE.MeshBasicMaterial({ color: '#ff9a2e', toneMapped: false }), 0, 0, 0, flame).castShadow = false; mesh(drop(.58), new THREE.MeshBasicMaterial({ color: '#fff0b8', toneMapped: false }), 0, -.02, .05, flame).castShadow = false;
  const warm = V(new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: '#ffb052', transparent: true, depthWrite: false, toneMapped: false, opacity: .75 })), 0, .42, .02); warm.scale.setScalar(1.1); candle.add(warm);
  const scroll = prop('scroll', rig, 0, 1.55, 1.12); mesh(box(1.25, 1.2, .04, .02), paper, 0, 0, 0, scroll); for (const y of [-.62, .62]) mesh(new THREE.CylinderGeometry(.09, .09, 1.5, 20), accent, 0, y, 0, scroll).rotation.z = PI / 2; plane(1.1, 1.0, drawn(400, 360, (g, w, h) => { g.fillStyle = '#b9b2a3'; for (let i = 0; i < 7; i++) g.fillRect(30, 34 + i * 45, (w - 60) * (i % 3 === 2 ? .55 : 1), 14); }).t, scroll, 0, 0, .03);
  const big = prop('button', rig, .45, 0, 1.3); mesh(new THREE.CylinderGeometry(.5, .56, .95, 36), dark, 0, .48, 0, big); const knob = mesh(new THREE.CylinderGeometry(.36, .36, .22, 36), red, 0, 1.05, 0, big);
  const glassTime = prop('timer', rig, 1.5, .0, .9); for (const y of [.06, .94]) mesh(new THREE.CylinderGeometry(.27, .27, .09, 28), accent, 0, y, 0, glassTime); const sand = std('#ffd166', .7); mesh(new THREE.ConeGeometry(.2, .4, 28), sand, 0, .3, 0, glassTime); mesh(new THREE.ConeGeometry(.2, .4, 28), sand, 0, .7, 0, glassTime).rotation.x = PI;

  // ---- Things it wears, and festival decorations ----
  const wear = {}, put = (n, parent, x, y, z) => { const g = group(x, y, z, parent); g.visible = false; wear[n] = g; return g; };
  const gl = put('glasses', head, 0, .86, .93); for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(.31, .04, 12, 36), dark, s * .36, 0, 0, gl); mesh(box(.14, .05, .05, .02), dark, 0, .04, 0, gl);
  const hat = put('cap', head, 0, 1.5, 0); mesh(new THREE.SphereGeometry(.78, 36, 18, 0, PI * 2, 0, PI / 2), cloth, 0, 0, 0, hat).scale.set(1, .62, 1); mesh(new THREE.CylinderGeometry(.5, .5, .06, 32), cloth, 0, .03, .68, hat).scale.set(1.1, 1, .8);
  const bow = put('bow', torso, 0, 1.28, .56); for (const s of [-1, 1]) mesh(new THREE.ConeGeometry(.2, .36, 20), red, s * .2, 0, 0, bow).rotation.z = s * PI / 2; mesh(new THREE.SphereGeometry(.1, 16, 12), red, 0, 0, .03, bow);
  const ph = put('headphones', head, 0, .83, 0); mesh(new THREE.TorusGeometry(1.28, .08, 14, 40, PI), dark, 0, .05, 0, ph); for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.4, .4, .2, 30), dark, s * 1.34, 0, 0, ph).rotation.z = PI / 2;
  const tie = put('tie', torso, 0, 1.2, .6), cut = p => { const q = new THREE.Shape(); p.forEach(([x, y], i) => i ? q.lineTo(x, y) : q.moveTo(x, y)); q.closePath(); return new THREE.ExtrudeGeometry(q, { depth: .03, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 3 }); }, silk = std('#c8283a', .45);
  mesh(cut([[-.12, .09], [.12, .09], [.075, -.09], [-.075, -.09]]), silk, 0, 0, .02, tie); mesh(cut([[-.07, -.1], [.07, -.1], [.165, -.68], [0, -.86], [-.165, -.68]]), silk, 0, 0, 0, tie);
  for (const y of [-.3, -.46, -.62]) { const w = .07 + (-.1 - y) * .164; mesh(cut([[-w, y - .035], [w, y + .035], [w, y + .075], [-w, y + .005]]), std('#ffd9a0', .5), 0, 0, .012, tie); }
  const wrist = put('watch', A.elbow, 0, -.42, 0); mesh(new THREE.CylinderGeometry(.21, .21, .12, 28), dark, 0, 0, 0, wrist); mesh(new THREE.CylinderGeometry(.14, .14, .05, 28), std('#ffc83d', .3), 0, 0, .21, wrist).rotation.x = PI / 2;
  const gold = std('#ffc83d', .3, { metalness: .5 }), cr = put('crown', head, 0, 1.66, 0); mesh(new THREE.CylinderGeometry(.55, .5, .24, 36), gold, 0, 0, 0, cr); for (let i = 0; i < 6; i++) { const a = i * PI / 3; mesh(new THREE.ConeGeometry(.13, .34, 14), gold, sin(a) * .47, .26, cos(a) * .47, cr); }
  const xm = put('xmas', head, 0, 1.5, 0); mesh(new THREE.TorusGeometry(.6, .14, 14, 36), paper, 0, .05, 0, xm).rotation.x = PI / 2; mesh(new THREE.ConeGeometry(.6, .95, 32), red, 0, .5, 0, xm); mesh(new THREE.SphereGeometry(.17, 18, 14), paper, 0, 1.0, 0, xm);
  const pt = put('party', head, 0, 1.5, 0); mesh(new THREE.ConeGeometry(.45, .95, 32), std('#ff9ec4', .5), 0, .45, 0, pt); mesh(new THREE.SphereGeometry(.14, 18, 14), gold, 0, .95, 0, pt);
  const dy = put('diwali', scene, 0, 0, 0), flames = []; for (const x of [-1.5, -.9, .95, 1.55]) { mesh(new THREE.SphereGeometry(.2, 24, 12, 0, PI * 2, PI / 2, PI / 2), std('#b5562b', .8), x, .2, 1.25 - abs(x) * .25, dy); const f = mesh(new THREE.SphereGeometry(.08, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffd166', toneMapped: false }), x, .3, 1.25 - abs(x) * .25, dy); f.castShadow = false; flames.push(f); }
  const kt = put('kite', scene, -1.75, 3.6, -.3); const kite = mesh(new THREE.BoxGeometry(.62, .62, .03), red, 0, 0, 0, kt); kite.rotation.z = PI / 4; mesh(new THREE.BoxGeometry(.3, .3, .04), gold, 0, 0, 0, kt).rotation.z = PI / 4;
  const fg = put('flag', scene, -1.6, 0, .4); mesh(new THREE.CylinderGeometry(.035, .035, 2.6, 12), dark, 0, 1.3, 0, fg); ['#ff9933', '#ffffff', '#138808'].forEach((c, i) => mesh(new THREE.BoxGeometry(.8, .18, .03), std(c, .7), .42, 2.45 - i * .18, 0, fg));
  const pk = put('pumpkin', scene, -1.4, .3, .9); mesh(new THREE.SphereGeometry(.4, 28, 20), std('#f28c28', .6), 0, 0, 0, pk).scale.y = .8; mesh(new THREE.CylinderGeometry(.05, .07, .2, 10), std('#4c7a34', .8), 0, .38, 0, pk);
  // For exercise: a band that follows the round of the head, a mat, and a wall to push against.
  { const pos = [], idx = [], N = 80, rows = 5; for (let j = 0; j <= rows; j++) { const y = 1.35 + j / rows * .19, k = Math.sqrt(.4624 - (y - .97) ** 2) + .05; for (let i = 0; i <= N; i++) { const a = i / N * PI * 2; pos.push(Math.sign(Math.round(cos(a) * 1e6)) * .47 + cos(a) * k, y, Math.sign(Math.round(sin(a) * 1e6)) * .12 + sin(a) * k); } }
    for (let j = 0; j < rows; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i; idx.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); mesh(g, std('#ff5a4f', .8, { side: THREE.DoubleSide }), 0, 0, 0, put('headband', head, 0, 0, 0)); }
  mesh(box(3, .05, 2.5, .02), std('#5b6fd8', .85), 0, .025, .35, prop('mat', scene, 0, 0, 0)); const wall = prop('wall', scene, 0, 0, 0); wall.rotation.y = 1.1; mesh(box(1.3, 2.9, .1, .04), std('#8f9ab8', .9), 0, 1.45, 1.84, wall);
  const HEADGEAR = ['cap', 'crown', 'xmas', 'party'], PARTY = { xmas: 'xmas', birthday: 'party', newyear: 'party', diwali: 'diwali', kite: 'kite', flag: 'flag', pumpkin: 'pumpkin' };
  let outfit = '', festive = '', talking = 0;

  const cap = prop('cap', head, .1, 1.52, -.05); cap.rotation.z = -.12;
  mesh(new THREE.TorusGeometry(.6, .13, 14, 36), paper, 0, .05, 0, cap).rotation.x = PI / 2;
  // Bend the cone over so it flops like a sleeping cap.
  const flop = new THREE.ConeGeometry(.6, 1.5, 36, 16), fp = flop.attributes.position;
  for (let i = 0; i < fp.count; i++) { const u = (fp.getY(i) + .75) / 1.5; fp.setXYZ(i, fp.getX(i) + u * u * 1.15, u * 1.5 - u * u * u * 1.15, fp.getZ(i)); }
  flop.computeVertexNormals(); mesh(flop, cloth, 0, .05, 0, cap); mesh(new THREE.SphereGeometry(.2, 20, 16), paper, 1.17, .36, 0, cap);

  // ---- Little things that float up: code, Zs, dots ----
  const glyph = {}, art = (txt, color) => glyph[txt + color] ||= drawn(128, 128, (g, w, h) => {
    g.fillStyle = color; g.translate(64, 64);
    if (txt === 'drop') { g.beginPath(); g.moveTo(0, -46); g.bezierCurveTo(14, -18, 32, 0, 32, 18); g.arc(0, 18, 32, 0, PI); g.bezierCurveTo(-32, 0, -14, -18, 0, -46); return g.fill(); }
    if (txt === 'star' || txt === 'spark') { g.beginPath(); const n = txt === 'star' ? 5 : 4, q = txt === 'star' ? .5 : .28; for (let i = 0; i < n * 2; i++) { const a = i * PI / n - PI / 2, R = i % 2 ? 52 * q : 52; g.lineTo(cos(a) * R, sin(a) * R); } g.closePath(); g.lineJoin = 'round'; g.strokeStyle = color; g.lineWidth = 8; g.stroke(); return g.fill(); }
    if (txt === 'heart') { g.beginPath(); g.moveTo(0, 42); g.bezierCurveTo(-64, -4, -42, -50, 0, -20); g.bezierCurveTo(42, -50, 64, -4, 0, 42); return g.fill(); }
    if (txt === 'puff') { for (const [x, y, k] of [[-18, 8, 26], [16, 12, 28], [2, -14, 30]]) { g.beginPath(); g.arc(x, y, k, 0, 7); g.fill(); } return; }
    g.translate(-64, -64); g.font = `800 ${txt.length > 1 ? 74 : 108}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(txt, w / 2, h / 2 + 6); }).t;
  const floats = Array.from({ length: 5 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false })); s.visible = false; scene.add(s); return { s, i, n: -1 }; });

  const CONFETTI = 70, paperBits = new THREE.InstancedMesh(new THREE.PlaneGeometry(.13, .2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), CONFETTI);
  const bits = Array.from({ length: CONFETTI }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, r: Math.random() * 6 })), dummy = new THREE.Object3D();
  ['#0a84ff', '#30d158', '#ffd60a', '#ff6482', '#f5f5f7'].forEach((c, k, all) => { for (let i = k; i < CONFETTI; i += all.length) paperBits.setColorAt(i, new THREE.Color(c)); });
  paperBits.visible = false; paperBits.frustumCulled = false; scene.add(paperBits);
  const burst = () => { for (const b of bits) { const a = Math.random() * PI * 2, v = .8 + Math.random() * 1.6; Object.assign(b, { x: 0, y: 3, z: .8, vx: cos(a) * v, vz: sin(a) * v * .5, vy: 3.5 + Math.random() * 3 }); } };

  // ---- Actions ----
  // Pose: a*/b* = viewer-left/right arm (x swing, o out, e elbow, z elbow sideways), h* = head, t* = torso, y = height, yaw = turn.
  const REST = { ax: -.05, ao: .16, ae: -.25, az: 0, bx: -.05, bo: .16, be: -.25, bz: 0, hx: 0, hy: 0, hz: 0, tx: 0, tz: 0, y: 0, yaw: 0, sq: 0, foot: 0,
    // For the exercises: ty = the back turns, sh = shoulders up, wr/wz = wrists, la/lb = legs from the hip, split = legs apart, sit, toe = up on the toes, lean = the whole body, ex/ey = only the eyes.
    ty: 0, sh: 0, wr: 0, wz: 0, la: 0, lb: 0, split: 0, sit: 0, toe: 0, lean: 0, ex: 0, ey: 0 };
  // Nothing here may reach the text: run the overlap check in README after changing a pose.
  const beat = (t, every, len) => { const k = t % every; return k < len ? sin(k / len * PI) : 0; };
  const FLY = .85, WAKE = 3.4; // seconds until something thrown lands in its hands; until it switches the sky on
  // Looks up with open hands, and pulls them in just before the catch.
  const reach = t => { const k = t > FLY - .15 ? .4 : 1; return { yaw: .12, hx: -.26 * k, ax: -.98 - .75 * k, ae: -.5, ao: .12 * k, bx: -.98 - .75 * k, be: -.5, bo: .12 * k, y: -.06 * k, sq: .04 * k }; };
  // The dance counts beats: real ones while tempo() knows the song, two a second otherwise.
  const song = { on: false, bpm: 120, at: 0, size: 1, count: 0 };
  // Exercises are slow and even, so you can follow. wave: there and back in so many seconds. hold: goes up, stays, comes down.
  const wave = (t, sec) => sin(t / sec * PI * 2), up = v => max(0, v), hold = (t, sec) => { const v = max(0, min(1, .5 + wave(t, sec) * .9)); return v * v * (3 - 2 * v); };
  const move = (pose, o) => ({ light: '#ff9f5a', eye: 'happy', mouth: 'smile', pose, ...o }), OUT = { yaw: .25, ax: -.7, ae: -1.35, ao: .3, bx: -.7, be: -1.35, bo: .3 }, FLOOR = { sit: 1, la: -1.3, lb: -1.3, split: .3 }, SPORT = { gear: 'headband', eye: 'focus', brow: 'up' }, EYES = { light: '#64d2ff', near: 1.07, eye: 'round' };
  const knees = (t, sec, k) => { const w = wave(t, sec); return { la: -up(w) * k, lb: -up(-w) * k, ax: -.1 - up(-w) * .9, bx: -.1 - up(w) * .9, ae: -.9, be: -.9 }; };
  const STATES = {
    'n-side': move(t => ({ hz: wave(t, 6) * .46 })), 'n-turn': move(t => ({ hy: wave(t, 6) * .85 })), 'n-nod': move(t => ({ hx: .06 + wave(t, 6) * .36 }), { eye: 'closed' }), 'n-shrug': move(t => { const k = hold(t, 4); return { sh: k * .32, ao: .16 + k * .22, hx: k * .12, sq: k * -.03 }; }),
    'b-tall': move(t => { const k = hold(t, 6); return { ao: 1.5 + k * 1.15, bo: 1.5 + k * 1.15, az: .2, bz: .2, sq: -.06 * k, hx: -.14 * k, toe: .1 * k }; }), 'b-lean': move(t => { const w = wave(t, 7); return { tz: w * .26, hz: w * .16, bo: .2 + up(w) * 2.5, bz: up(w) * .6, ao: .2 + up(-w) * 2.5, az: up(-w) * .6 }; }),
    'b-twist': move(t => { const w = wave(t, 6); return { ty: w * .75, hy: w * .2, ax: -1, bx: -1, ae: -1.35, be: -1.35, ao: -.3, bo: -.3 }; }), 'b-open': move(t => { const k = hold(t, 6); return { yaw: .5, ax: .95 * k, bx: .95 * k, ao: .3 + .35 * k, bo: .3 + .35 * k, tx: -.13 * k, hx: -.2 * k, sq: -.03 * k }; }, { eye: 'closed' }),
    'b-post': move(t => { const k = hold(t, 6), s = 1 - k; return { yaw: .55, tx: .3 * s - .04 * k, hx: .3 * s - .05 * k, sq: .06 * s - .05 * k, ax: -.35 * s + .15 * k, bx: -.35 * s + .15 * k, sh: .05 * k }; }, { eye: t => hold(t, 6) > .5 ? 'happy' : 'half' }),
    'w-fist': move(() => ({ ...OUT, wr: -.2 }), { grip: t => wave(t, 4) > 0 ? -1.7 : .3 }), 'w-bend': move(t => ({ ...OUT, wr: wave(t, 4) * .85 }), { grip: () => 0 }), 'w-circle': move(t => ({ ...OUT, wr: wave(t, 3) * .6, wz: cos(t / 3 * PI * 2) * .6 }), { grip: () => -.9 }), 'w-shake': move(t => ({ ...OUT, ae: -.9, be: -.9, wr: sin(t * 16) * .55, wz: sin(t * 13) * .3, y: abs(sin(t * 8)) * .02 }), { mouth: 'grin', grip: () => -.3 }),
    'l-knee': move(t => knees(t, 4, 1.05)), 'l-squat': move(t => { const k = hold(t, 4); return { y: -.3 * k, ax: -.1 - 1.35 * k, bx: -.1 - 1.35 * k, ae: -.1, be: -.1, tx: .16 * k, hx: -.1 * k }; }), 'l-toes': move(t => { const k = hold(t, 5); return { toe: .3 * k, ao: .2 + .4 * k, bo: .2 + .4 * k, sq: -.03 * k }; }), 'l-march': move(t => ({ ...knees(t, 1.6, .8), y: abs(wave(t, 1.6)) * .03 }), { mouth: 'grin' }),
    'e-far': move(t => ({ bx: -1.95, be: -1.35, bo: -.45, hy: wave(t, 9) * .3, ex: wave(t, 9) * 14, tx: .05 }), EYES), 'e-side': move(t => ({ ex: wave(t, 5) * 46 }), EYES), 'e-up': move(t => ({ ey: -wave(t, 5) * 34 }), EYES), 'e-blink': move(() => ({ ao: .2, bo: .2 }), { ...EYES, eye: t => t % 3 > 1.5 ? 'closed' : 'round' }),
    'r-jack': move(t => { const k = abs(wave(t, 2)), hop = abs(wave(t, 1)); return { ao: .25 + k * 2.2, bo: .25 + k * 2.2, split: k * .3, y: hop * .16 }; }, { ...SPORT, mouth: 'grin' }), 'r-push': move(t => { const k = hold(t, 3); return { yaw: 1.1, lean: .05 + .1 * k, ax: -1.5 + .75 * k, bx: -1.5 + .75 * k, ae: -.1 - .95 * k, be: -.1 - .95 * k, ao: .12, bo: .12, wr: -1.2 }; }, { ...SPORT, mouth: 'flat', props: ['wall'] }),
    'r-knees': move(t => ({ ...knees(t, .9, 1.1), y: abs(wave(t, .9)) * .08 }), { ...SPORT, mouth: 'open' }), 'r-back': move(t => { const w = wave(t, 5), k = abs(w); return { yaw: .5, la: up(w) * .75, lb: up(-w) * .75, y: -.2 * k, tx: .1 * k, ax: -.5 * k, bx: -.5 * k, ae: -1.2, be: -1.2 }; }, { ...SPORT, mouth: 'smile' }),
    'r-situp': move(t => { const k = hold(t, 4); return { ...FLOOR, yaw: .6, tx: -.62 + .72 * k, hx: .1 * (1 - k), ax: -1.3, bx: -1.3, ae: -1.7, be: -1.7, ao: -.2, bo: -.2 }; }, { ...SPORT, mouth: 'flat', props: ['mat'] }), 'r-seat': move(t => { const w = wave(t, 3); return { ...FLOOR, tx: -.12, ty: w * .8, ax: -.8, bx: -.8, ae: -.7, be: -.7, ao: -.35, bo: -.35 }; }, { ...SPORT, mouth: 'smile', props: ['mat'] }),
    'r-punch': move(t => { const w = wave(t, 1.3), a = up(w), b = up(-w); return { yaw: .65, ty: (b - a) * -.3, ax: -.95 - .5 * a, bx: -.95 - .5 * b, ae: -1.7 + 1.6 * a, be: -1.7 + 1.6 * b, ao: -.05, bo: -.05, y: abs(w) * .03 }; }, { ...SPORT, mouth: 'open', grip: () => -1.7 }),
    // You have worked long: it sits down and waits for you to do the same.
    sit: { light: '#ff9f5a', eye: 'half', mouth: 'smile', float: ['puff'], pose: t => ({ ...FLOOR, yaw: .2, tx: -.08 + sin(t * 1.2) * .02, ax: -.35, bx: -.35, ao: .3, bo: .3, hx: .1 + beat(t, 6, 1.6) * .12, hz: sin(t * .7) * .1 }) },
    // For the mind: it sits with you, listens, takes a worry and keeps it, and looks for the five senses.
    stay: { light: '#ffb98a', eye: t => t % 9 < 6.5 ? 'half' : 'closed', mouth: 'smile', dim: .72, pose: t => { const k = .5 - cos(t / 10 * PI * 2) / 2; return { ...FLOOR, yaw: .25, tx: -.04 - k * .05, sq: -.03 * k, sh: .05 * k, ax: -.5, bx: -.5, ae: -.35, be: -.35, ao: .22, bo: .22, hx: .08 - k * .05, hz: .07 + sin(t * .25) * .06, hy: .12 }; } },
    listen: { light: '#ff8fa8', eye: t => t % 6 < 4.4 ? 'open' : 'happy', mouth: 'smile', brow: 'up', blush: 1, pose: t => ({ yaw: .12, hz: .2 + sin(t * .8) * .05, hx: .04 + beat(t, 6, 1.4) * .1, hy: .1, ax: -1.05, ae: -1.5, ao: -.35, bx: -1.05, be: -1.5, bo: -.35, y: sin(t * 1.2) * .012 }) },
    hug: { light: '#ff8fa8', eye: t => t < 1 ? 'happy' : 'closed', mouth: 'smile', blush: 2, float: ['heart', 'heart'], pose: t => { const k = ease(seg(t, .5, 1.6)); return { yaw: .08, ax: -1.15 - .15 * k, bx: -1.15 - .15 * k, ae: -.25 - 1.25 * k, be: -.25 - 1.25 * k, ao: .75 - 1.2 * k, bo: .75 - 1.2 * k, hx: .05 + .14 * k, hz: .1 * k + sin(t * 1.1) * .06 * k, tz: sin(t * 1.1) * .035 * k, sh: .08 * k }; } },
    keep: { light: '#ffb98a', eye: t => t % 7 < 5 ? 'happy' : 'closed', mouth: 'smile', blush: 1, props: ['parcel'], pose: t => ({ yaw: .12, ax: -.95, ae: -.5, ao: .02, bx: -.95, be: -.5, bo: .02, tx: -.05, hx: .16, hz: .1 + sin(t * .9) * .05, tz: sin(t * .9) * .03 }) },
    'g-see': move(t => ({ bx: -1.95, be: -1.35, bo: -.45, hy: wave(t, 8) * .55, yaw: wave(t, 8) * .25, tx: .06 }), { light: '#64d2ff', eye: 'round', brow: 'up' }),
    'g-hear': move(t => ({ bo: 1.35, bz: 2.05, bx: -.35, be: -.3, hz: -.22, hy: -.3 + wave(t, 7) * .12, tz: -.06 }), { light: '#bf8cff', eye: t => t % 6 < 3.6 ? 'side' : 'closed' }),
    'g-feel': move(t => ({ yaw: .1, ax: -.95, ae: -.8, ao: -.35, bx: -.95 + wave(t, 2.6) * .1, be: -.95, bo: -.4 + wave(t, 2.6) * .1, hx: .26 }), { grip: t => -.3 + wave(t, 2.6) * .3 }),
    'g-smell': move(t => { const k = hold(t, 6); return { hx: -.2 * k, sq: -.05 * k, sh: .1 * k, ax: -.35, bx: -.35, ao: .3 + .15 * k, bo: .3 + .15 * k }; }, { light: '#30d158', eye: 'closed', blush: 1, float: ['puff'] }),
    'g-taste': { like: 'eat' },
    med: { like: 'thirsty', light: '#ff8fa8', eye: 'round', mouth: 'smile' },
    idle: { light: '#dfe9ff', eye: 'open', mouth: 'smile', pose: t => {
      const wave = beat(t + 2, 17, 2.6), stretch = beat(t + 9, 29, 3);
      return { hy: sin(t * .4) * .28 + sin(t * .17) * .15, hz: sin(t * .31) * .07, hx: sin(t * .23) * .05, yaw: sin(t * .2) * .12 + .12,
        bo: .16 + wave * 2.1 + stretch * 2.4, bz: wave * (.5 + sin(t * 11) * .35), ao: .16 + stretch * 2.4, y: stretch * .06 }; } },
    work: { light: '#64d2ff', eye: 'focus', mouth: 'flat', props: ['desk'], float: ['</>', '{ }'], pose: t => {
      const look = beat(t, 9, 1.8), k = 1 - look * .8;
      return { yaw: .78, tx: .07, ax: -.72 + sin(t * 17) * .06 * k, ae: -.92 + sin(t * 17 + 1) * .13 * k, ao: -.3, bx: -.72 + sin(t * 14 + 2) * .06 * k, be: -.92 + sin(t * 14) * .13 * k, bo: -.3,
        hx: .2 * k, hy: -.2 + sin(t * 1.3) * .1 - look * .45, hz: sin(t * 3.1) * .03, y: abs(sin(t * 3.1)) * .02 }; } },
    ask: { near: 1.05, light: '#ff9f0a', eye: 'wide', mouth: 'open', props: ['sign'], sign: 'OK?', pose: t => {
      const hop = max(0, sin(t * 5.2)), calm = .55 + .45 * sin(t * .9) ** 2;
      return { yaw: .1, y: hop * .26 * calm, sq: (1 - hop) * .05 * calm, bo: 2.05 + sin(t * 5.2) * .1, bz: .57, bx: -.3, ao: 2.2 + sin(t * 10.4) * .28, az: .35 + sin(t * 10.4) * .4, ax: -.2,
        hz: sin(t * 2.6) * .11, hy: .1, hx: -.06 }; } },
    question: { like: 'ask', sign: '?' },
    quiet: { light: '#ff9f0a', eye: 'side', mouth: 'flat', float: ['.', '.', '.'], pose: t => ({ yaw: .25, bx: -1.15, be: -2.2, bo: -.55, ax: -.55, ae: -1.35, ao: -.35, hz: .16 + sin(t * .8) * .04, hx: .05 + beat(t, 3.4, .5) * .12, hy: .2 + sin(t * .5) * .12 }) },
    done: { light: '#30d158', eye: 'happy', mouth: 'grin', confetti: true, pose: t => {
      const hop = abs(sin(t * 4)); return { y: hop * .42, sq: (1 - hop) * .07, ao: 2.45 + sin(t * 8) * .2, bo: 2.45 - sin(t * 8) * .2, az: .3, bz: .3, hz: sin(t * 4) * .13, hx: -.12, yaw: sin(t * 2) * .3 }; } },
    mail: { light: '#ff6482', eye: t => t < FLY ? 'wide' : t < 2.1 ? 'read' : 'happy', mouth: t => t < FLY ? 'open' : 'smile', props: ['mail'], near: 1.04, pose: t => t < FLY ? reach(t) : { yaw: .15, ax: -.98, ae: -.55, ao: -.02, bx: -.98, be: -.55, bo: -.02, y: t > 2.4 ? abs(sin(t * 3.4)) * .07 : 0, hz: t > 2.4 ? sin(t * 3.4) * .08 : .06, hx: t < 2.4 ? .2 : .04 } },
    parcel: { light: '#64d2ff', eye: t => t < FLY ? 'wide' : 'happy', mouth: t => t < FLY ? 'open' : 'grin', brow: 'up', props: ['parcel'], pose: t => t < FLY ? reach(t) : { yaw: .12, ax: -.95, ae: -.5, ao: .02, bx: -.95, be: -.5, bo: .02, tx: -.05, y: abs(sin(t * 3)) * .05, hz: sin(t * 3) * .07 } },
    trophy: { light: '#ffd60a', eye: t => t % 4 < 2.4 ? 'star' : 'happy', mouth: 'grin', brow: 'up', blush: 1, props: ['trophy'], orbit: ['spark', 'spark', 'spark'], pose: t => { const hop = abs(sin(t * 4)) * max(0, 1 - t / 6); return { yaw: sin(t * 1.1) * .22, ax: -1.02, ae: -.62, ao: -.42, bx: -1.02, be: -.62, bo: -.42, tx: -.08, y: hop * .2, sq: (1 - hop) * .03, hx: -.12, hz: sin(t * 2) * .06 }; } },
    helmet: { light: '#ff9f0a', eye: 'focus', mouth: 'flat', brow: 'angry', props: ['helmet'], pose: t => ({ yaw: .12, ao: .8, az: -1.55, bo: .8, bz: -1.55, hx: .04 + beat(t, 3, .6) * .12, hy: sin(t * .8) * .15, foot: max(0, sin(t * 7)) * .25 }) },
    charge: { light: '#30d158', eye: t => t < 1.4 ? 'round' : 'star', mouth: 'grin', brow: 'up', props: ['power'], orbit: ['spark', 'spark', 'spark'], pose: t => { const up = min(1, t / 1.6); return { yaw: .1, ax: -.95, ae: -.5, ao: -.02, bx: -.95, be: -.5, bo: -.02, y: sin(t * 40) * .006 * up - .05 * (1 - up), sq: -.05 * up, hx: .14 - up * .22, hz: sin(t * 2.2) * .06 }; } },
    // Morning: asleep, a long stretch, then it throws the light on.
    wake: { light: '#ffc27a', eye: t => t < 1.4 ? 'closed' : t < 2.9 ? 'half' : 'happy', mouth: t => t < 1.4 ? 'tiny' : t < 2.9 ? 'yawn' : 'grin', dim: t => t < WAKE ? .42 : 1, pose: t => {
      if (t < 1.4) return { yaw: .15, tx: .1, hx: .34, hz: .18, y: -.12 }; if (t < 2.9) { const k = sin(min(1, (t - 1.4) / 1.5) * PI * .5); return { ao: .2 + 2.4 * k, bo: .2 + 2.4 * k, az: .25, bz: .25, hx: -.2 * k, hz: sin(t * 3) * .12, sq: -.07 * k, y: .03 * k }; }
      return t < WAKE ? { ao: .3, bx: -.4, be: -1.1, bo: -.1, hx: .08, y: -.09, sq: .05 } : { ao: .9, az: .5, bo: 2.5 - beat(t - WAKE, 9, 1) * .2, bz: .3, hx: -.1, y: abs(sin((t - WAKE) * 5)) * .25 * exp(-(t - WAKE) * 1.3), hz: -.08 }; } },
    lowbatt: { near: 1.05, light: '#ff453a', eye: 'sad', mouth: 'frown', props: ['cell'], pose: t => ({ yaw: .12, ax: -.95, ae: -.5, ao: -.22, bx: -.95, be: -.5, bo: -.22, tx: .12, hx: .16 + sin(t * 1.1) * .05, hz: sin(t * .9) * .08, y: -.05 }) },
    sleep: { near: 1.04, light: '#4d6f8f', eye: 'closed', mouth: 'tiny', props: ['cap'], float: ['Z', 'z', 'Z'], dim: .55, pose: t => ({ yaw: .2, tx: .1 + sin(t * 1.1) * .025, hx: .34 + sin(t * 1.1) * .05, hz: .2, ao: .05, bo: .05, y: -.12 + sin(t * 1.1) * .015 }) },
    offline: { light: '#9fb4d8', eye: 'side', mouth: 'tiny', float: ['?'], dim: .8, pose: t => ({ yaw: sin(t * .5) * .35, hy: sin(t * .9) * .5, hx: .12, ao: .5, ae: -1, az: .5, bo: .5, be: -1, bz: .5 }) },
  
    // ---- Expressions with a cause. look(t) changes the face over time. ----
    read: { light: '#64d2ff', eye: 'read', mouth: 'flat', props: ['book'], pose: t => ({ yaw: .3, ax: -.95, ae: -.62, ao: -.1, bx: -.95 - beat(t + 1, 6, .9) * .3, be: -.62 - beat(t + 1, 6, .9) * .5, bo: -.1, hx: .24, hy: -.16 + sin(t * .9) * .05, hz: sin(t * .5) * .05 }) },
    search: { light: '#64d2ff', eye: 'search', mouth: 'small', brow: 'one', props: ['lens'], pose: t => ({ yaw: .1 + sin(t * .9) * .5, tx: .1, bx: -1.6, be: -1.0, bo: -.06, ao: .2, hx: .06, hz: sin(t * .9 + 1) * .1, y: abs(sin(t * 3.6)) * .03 }) },
    think: { light: '#bf8cff', eye: 'up', mouth: 'small', brow: 'one', props: ['idea'], pose: t => ({ yaw: .2, bx: -1.15, be: -2.2, bo: -.55, ax: -.6, ae: -1.2, ao: -.2, az: -.6, hx: -.12, hy: .22 + sin(t * .6) * .12, hz: .14 + sin(t * .45) * .07 }) },
    impatient: { near: 1.07, light: '#ff9f0a', eye: 'half', mouth: 'flat', brow: 'angry', props: ['sign'], sign: 'OK?', pose: t => ({ yaw: .15, bo: 2.05, bz: .57, bx: -.3, ao: .78, az: -1.55, hz: -.1, hy: sin(t * .7) * .25, hx: .05, foot: max(0, sin(t * 9)) * .42 }) },
    worried: { light: '#ff9f0a', eye: 'wide', mouth: 'wobble', brow: 'worry', float: ['drop'], pose: t => ({ ax: -1.4, ae: -1.5, ao: -.16, bx: -1.4, be: -1.5, bo: -.16, hz: sin(t * 5) * .05, hx: .08, tz: sin(t * 2.5) * .03, y: sin(t * 22) * .006 }) },
    dizzy: { light: '#bf8cff', eye: 'spiral', mouth: 'wobble', brow: 'worry', orbit: ['star', 'star', 'star'], pose: t => ({ tx: cos(t * 2.4) * .1, tz: sin(t * 2.4) * .14, hz: sin(t * 2.4 - .6) * .22, hx: cos(t * 2.4 - .6) * .13, ao: .7 + sin(t * 2.4) * .3, bo: .7 - sin(t * 2.4) * .3, yaw: sin(t * 1.2) * .2 }) },
    relieved: { light: '#30d158', eye: 'closed', mouth: 'smile', brow: 'up', float: ['puff'], blush: 1, pose: t => { const out = min(1, t / 1.2); return { y: (1 - out) * .1, sq: out * .05, bx: -1.95, be: -1.35, bo: -.45 + sin(t * 2.6) * .3, ao: .22, hx: .1 * out, hz: sin(t * 1.3) * .08 }; } },
    proud: { light: '#ffd60a', eye: t => t % 4 < 2.6 ? 'happy' : 'star', mouth: 'grin', brow: 'up', orbit: ['spark', 'spark', 'spark'], blush: 1, pose: t => ({ ao: .8, az: -1.6, bo: .8, bz: -1.6, hx: -.2, yaw: .1 + sin(t * .9) * .25, tx: -.07, y: .03 + sin(t * 1.8) * .03 }) },
    excited: { like: 'done', eye: 'star', brow: 'up', light: '#ffd60a' },
    surprised: { near: 1.05, light: '#ff6482', eye: 'round', mouth: 'open', brow: 'up', pose: t => { const k = Math.exp(-t * 2.2); return { y: k * abs(sin(t * 9)) * .5, ao: 1.0 + k, ae: -.9, az: .6, bo: 1.0 + k, be: -.9, bz: .6, hx: -.14, sq: -k * .06 }; } },
    guilty: { light: '#ff6482', eye: 'side', mouth: 'wobble', brow: 'worry', blush: 1, pose: t => ({ yaw: -.15, ax: -.72, ae: -1.0, ao: -.45, bx: -.72 + sin(t * 6) * .06, be: -1.0, bo: -.45, hx: .2, hy: .3 + sin(t * .8) * .1, hz: -.12, foot: max(0, sin(t * 2)) * .25 }) },
    sweat: { light: '#ff9f0a', eye: 'half', mouth: 'tongue', brow: 'worry', float: ['drop', 'drop'], blush: 1, pose: t => ({ bx: -1.7, be: -1.2, bo: -.1 + sin(t * 13) * .28, ao: .35, hx: .06, hz: sin(t * 1.6) * .08, tx: .05, y: sin(t * 5) * .012, sq: sin(t * 5) * .015 }) },
    yawn: { light: '#9fb4d8', eye: t => beat(t, 5, 3) > .25 ? 'closed' : 'half', mouth: t => beat(t, 5, 3) > .2 ? 'yawn' : 'tiny', pose: t => { const k = beat(t, 5, 3); return { hx: .1 - k * .42, ao: .16 + k * 2.3, bx: -.05 - k * 1.9, be: -.25 - k * 1.1, bo: .1 - k * .3, sq: -k * .05, hz: sin(t * .8) * .1, y: -.03 }; } },
    welcome: { light: '#30d158', eye: 'happy', mouth: 'grin', brow: 'up', blush: 1, float: ['heart', 'heart'], pose: t => { const hop = abs(sin(t * 5.5)) * Math.exp(-t * .35); return { y: hop * .34, sq: (1 - hop) * .04, ao: 2.2 + sin(t * 11) * .35, bo: 2.2 - sin(t * 11) * .35, az: .4, bz: .4, hz: sin(t * 5.5) * .1, yaw: .1 }; } },
    thirsty: { light: '#64d2ff', eye: t => t % 5 < 3.4 ? 'round' : 'happy', mouth: t => t % 5 < 3.4 ? 'smile' : 'grin', brow: 'up', props: ['water'], pose: t => ({ yaw: .1, ax: -.98, ae: -.55, ao: -.2, bx: -.98, be: -.55, bo: -.2, hz: sin(t * 1.8) * .12, y: abs(sin(t * 2.4)) * .06 }) },
    shy: { light: '#ff6482', eye: 'happy', mouth: 'smile', blush: 2, float: ['heart', 'heart', 'heart'], pose: t => ({ yaw: sin(t * 1.6) * .28, ax: -1.35, ae: -1.6, ao: -.12, bx: -1.35, be: -1.6, bo: -.12, hx: .14, hz: .16 + sin(t * 1.6) * .1, tz: sin(t * 1.6) * .05 }) },
    laugh: { light: '#ffd60a', eye: 'squint', mouth: 'grin', blush: 1, pose: t => ({ ax: -.85, ae: -1.0, ao: -.4, bx: -.85, be: -1.0, bo: -.4, tx: .1 + sin(t * 17) * .03, tz: sin(t * 8) * .07, hz: sin(t * 17) * .07, hx: -.16, y: abs(sin(t * 8.5)) * .12, foot: max(0, sin(t * 8.5)) * .3 }) },
    chat: { light: '#30d158', eye: 'happy', mouth: 'smile', brow: 'up', props: ['chat'], pose: t => ({ yaw: .12, bo: 2.0 + sin(t * 4) * .06, bz: .35, bx: -.25, ao: .8, az: -1.5, hy: .04, hz: -.1 + sin(t * 2) * .05, y: abs(sin(t * 4)) * .08 }) },
    dance: { light: '#ff6482', eye: t => t % 4 < 2 ? 'happy' : 'star', mouth: 'grin', blush: 1, float: ['♪', '♫', '♪'], pose: t => {
      const b = song.count * PI, part = Math.floor(song.count / 8) % 3, s = sin(b), h = abs(sin(b)), base = { y: h * .16 * song.size, sq: (1 - h) * .06, hz: s * .16, tz: s * .07 };
      return part === 0 ? { ...base, yaw: s * .35, ao: 1.5 + s * .9, bo: 1.5 - s * .9, az: .5, bz: .5 }
        : part === 1 ? { ...base, yaw: sin(b / 2) * .9, ax: -1.2 + s * .5, bx: -1.2 - s * .5, ae: -1.1, be: -1.1, ao: -.1, bo: -.1 }
          : { ...base, yaw: .1, ao: 2.5, az: .2 + s * .5, bo: 2.5, bz: .2 - s * .5, foot: h * .4 }; } },
    breathe: { light: '#64d2ff', eye: 'closed', mouth: () => lung.now > .5 ? 'small' : 'smile', pose: () => ({ ao: .2 + lung.now * 1.5, bo: .2 + lung.now * 1.5, az: lung.now * .5, bz: lung.now * .5, sq: -lung.now * .07, y: lung.now * .02, hx: .08 - lung.now * .2 }) },
    five: { light: '#ffd60a', eye: 'round', mouth: 'smile', brow: 'up', pose: t => ({ yaw: .05, bx: -1.95, be: -.35, bo: .3 + sin(t * 3) * .08, ao: .7, az: -1.4, hz: -.1, y: abs(sin(t * 3)) * .07 }) },
    eat: { light: '#30d158', eye: t => t % 1.2 < .6 ? 'happy' : 'closed', mouth: t => t % .5 < .25 ? 'open' : 'tiny', blush: 1, props: ['snack'], pose: t => ({ ax: -1.45, ae: -1.2, ao: -.32, bx: -1.45, be: -1.2, bo: -.32, hx: .06 + abs(sin(t * 6)) * .06, hz: sin(t * 2) * .06 }) },
    shake: { light: '#ffd60a', eye: 'focus', mouth: 'flat', brow: 'angry', pose: t => ({ yaw: .2, bx: -1.1 - abs(sin(t * 8)) * .55, be: -.9, bo: -.1, ao: .3, hx: .08, y: abs(sin(t * 8)) * .07 }) },
    show: { like: 'ask', light: '#ffd60a', eye: 'round', mouth: 'smile', brow: 'up', sign: '?' },
    catch: { light: '#ffd60a', eye: 'round', mouth: 'grin', brow: 'up', pose: t => ({ ao: .9 + sin(t * 6) * .2, bo: .9 - sin(t * 6) * .2, az: .6, bz: .6, y: abs(sin(t * 6)) * .07 }) },
    brief: { light: '#bf8cff', eye: 'read', mouth: 'smile', brow: 'up', props: ['news'], pose: t => ({ yaw: .2, ax: -.95, ae: -.62, ao: -.1, bx: -.95, be: -.62, bo: -.1, hx: .12 + beat(t, 5, 1.4) * -.12, hy: -.08, y: sin(t * 1.5) * .02 }) },
    diary: { light: '#bf8cff', eye: 'happy', mouth: 'smile', props: ['book'], float: ['heart'], pose: t => ({ yaw: .25, ax: -.95, ae: -.62, ao: -.1, bx: -.95, be: -.62, bo: -.1, hx: .22, hz: sin(t * .9) * .07 }) },
    tick: { light: '#30d158', eye: 'happy', mouth: 'grin', brow: 'up', props: ['board'], pose: t => ({ yaw: .12, ax: -.95, ae: -.62, ao: -.1, bx: -.95, be: -.62, bo: -.1, y: abs(sin(t * 5)) * .1, hz: sin(t * 2.5) * .08 }) },
    focus: { light: '#64d2ff', eye: 'focus', mouth: 'small', props: ['desk'], gear: 'headphones', pose: t => ({ yaw: .78, tx: .07, ax: -.72 + sin(t * 15) * .05, ae: -.92 + sin(t * 15 + 1) * .1, ao: -.3, bx: -.72, be: -.92 + sin(t * 13) * .1, bo: -.3, hx: .18 + sin(t * 4) * .05, hy: -.2, hz: sin(t * 2) * .04 }) },
    hungry: { light: '#ff9f0a', eye: t => t % 5 < 3.6 ? 'round' : 'happy', mouth: 'tongue', brow: 'up', props: ['plate'], pose: t => ({ yaw: .1, ax: -.95, ae: -.62, ao: -.1, bx: -.95, be: -.62, bo: -.1, hx: .2, hz: sin(t * 1.4) * .1, sq: abs(sin(t * 2.2)) * .04 }) },
    hurry: { near: 1.06, light: '#ff453a', eye: 'wide', mouth: 'open', brow: 'worry', props: ['plate'], float: ['drop', 'drop'], pose: t => ({ yaw: .1 + sin(t * 2.2) * .2, ax: -.95, ae: -.62, ao: -.1, bx: -.95, be: -.62, bo: -.1, hx: -.04, hz: sin(t * 6) * .07, y: abs(sin(t * 6)) * .13, foot: max(0, sin(t * 12)) * .3 }) },
    eyes: { light: '#64d2ff', eye: t => t < .8 ? 'round' : 'closed', mouth: 'smile', pose: t => ({ yaw: .08, hx: .1 + sin(t * 1.5) * .03, ax: -.7, ae: -.95, ao: -.12, bx: -.7, be: -.95, bo: -.12, tx: sin(t * 1.5) * .02, y: sin(t * 1.5) * .025 }) },
    stretch: { light: '#64d2ff', eye: t => t % 6 < 3 ? 'happy' : 'closed', mouth: 'grin', blush: 1, pose: t => { const s = sin(t * PI / 3), up = t % 12 < 6; return up ? { ao: 2.6, bo: 2.6, az: .25, bz: .25, tz: s * .22, hz: s * .18, y: .03 } : { ao: .2, bo: .2, hz: s * .42, hx: cos(t * PI / 3) * .16 }; } },
    bedtime: { light: '#9fb4d8', eye: 'half', mouth: 'tiny', props: ['cap', 'candle'], dim: .7, pose: t => ({ yaw: .15, bx: -.95, be: -.8, bo: .12, ao: .1, hx: .14 + sin(t * .9) * .06, hz: .12 }) },
    answer: { light: '#bf8cff', eye: 'happy', mouth: 'smile', brow: 'up', props: ['scroll'], pose: t => ({ yaw: .15, ax: -.95, ae: -.62, ao: -.1, bx: -.95, be: -.62, bo: -.1, hz: sin(t * 1.3) * .06 }) },
    press: { light: '#ff9f0a', eye: 'focus', mouth: 'grin', brow: 'up', props: ['button'], pose: t => { const k = beat(t, .9, .45); return { yaw: .1, tx: .05 + k * .1, bx: -1.5 + k * .7, be: -.2, bo: -.2, ao: .5, y: k * -.04 }; } },
    sing: { like: 'dance' },
    meeting: { near: 1.05, light: '#ffd60a', eye: t => t % 3 < 2 ? 'wide' : 'side', mouth: 'small', brow: 'up', gear: ['tie', 'watch'], pose: t => ({ yaw: .1, ax: -1.25, ae: -1.15, ao: -.25, bx: -1.05 + sin(t * 7) * .12, be: -1.25, bo: -.45, hx: .1, hz: -.1, foot: max(0, sin(t * 7)) * .3, y: abs(sin(t * 3.5)) * .03 }) },
    annoyed: { light: '#ff453a', eye: 'half', mouth: 'frown', brow: 'angry', float: ['puff'], pose: t => ({ yaw: -.42, ao: .78, az: -1.55, bo: .78, bz: -1.55, hy: -.12 + beat(t, 3, .8) * .5, hx: -.06, foot: max(0, sin(t * 8)) * .4 }) },
  };
  const seg = (k, a, b) => max(0, min(1, (k - a) / (b - a))), hill = (k, a, b) => sin(seg(k, a, b) * PI), ease = u => u * u * (3 - 2 * u);
  function leap(k, p, up, down, high) { const u = seg(k, up, down); p.y += 4 * u * (1 - u) * high - .13 * hill(k, 0, up * 1.25) - .12 * hill(k, down, 1); p.sq += .06 * hill(k, 0, up * 1.2) - .05 * hill(k, up, up + .2) + .09 * hill(k, down - .01, min(1, down + .2)); }
  let page = 1; // which side the text is on
  const ACTS = {
    // Both gather first, fly on a true arc, and land with their full weight.
    spin: [1.35, (k, p) => { const u = seg(k, .2, .74), air = seg(k, .24, .7); p.yaw += -.42 * hill(k, 0, .3) + ease(u) * PI * 2; leap(k, p, .22, .72, .5); const e = hill(k, .16, .84); p.ao += e * 1.5; p.bo += e * 1.5; p.hy += .3 * hill(air, 0, 1); }, 'happy', 'grin'],
    jump: [1.25, (k, p) => { leap(k, p, .24, .7, .52); const back = hill(k, 0, .28), e = hill(k, .2, .78); p.ax += back * .7; p.bx += back * .7; p.ao += e * 1.5; p.bo += e * 1.5; p.hx -= e * .12; }, 'happy', 'grin'],
    // Small signs of life. No face of their own, so they go with whatever it feels.
    clock: [2.8, (k, p) => { const e = min(1, k * 5, (1 - k) * 4); p.yaw += e * .28 * page; p.hy += e * .34 * page; p.hx -= e * .1; p.hz += e * .08 * page; }],
    tap: [2.2, (k, p) => { const e = min(1, k * 6, (1 - k) * 6); p.foot += max(0, sin(k * PI * 8)) * .4 * e; p.hz += sin(k * PI * 8) * .035 * e; p.hx += e * .05; }],
    peek: [2.2, (k, p) => { const e = min(1, k * 6, (1 - k) * 3.5); p.yaw += e * .3 * page; p.hy += e * .3 * page; p.hx += e * .16; p.hz += e * .12 * page; p.tx += e * .07; }],
    wave: [1.9, (k, p) => { const e = min(1, k * 6, (1 - k) * 6); p.bo += e * (2.15 - p.bo); p.bz += e * (.4 + sin(k * 32) * .35 - p.bz); p.hz -= e * .12; }, 'happy', 'grin'],
    bow: [1.8, (k, p) => { const e = min(1, k * 4, (1 - k) * 4) ** 2; p.tx += e * .42; p.hx += e * .3; p.bx -= e * .9; p.be -= e * 1.2; p.bo -= e * .4; }, 'closed', 'smile'],
    nod: [1.5, (k, p) => { p.hx += sin(k * PI * 6) * .3 * (1 - k); p.bx -= sin(k * PI) * 1.3; p.be -= sin(k * PI) * .9; }, 'happy', 'grin'],
    shake: [1.3, (k, p) => { p.hy += sin(k * PI * 6) * .5 * (1 - k); p.ax -= sin(k * PI) * .9; p.bx -= sin(k * PI) * .9; p.ao -= sin(k * PI) * .5; p.bo -= sin(k * PI) * .5; }, 'closed', 'flat'],
    giggle: [1.2, (k, p) => { p.hz += sin(k * 42) * .12 * (1 - k); p.tz += sin(k * 42) * .06 * (1 - k); p.y += abs(sin(k * 21)) * .12 * (1 - k); p.ax -= sin(k * PI) * .9; p.ae -= sin(k * PI) * 1.1; p.bx -= sin(k * PI) * .9; p.be -= sin(k * PI) * 1.1; }, 'happy', 'grin'],
  };

  // ---- Face ----
  let faceKey = ''; const pale = new THREE.Color(), white = new THREE.Color('#ffffff');
  const EYE = { wide: [88, 124], round: [116, 116], focus: [78, 70], side: [72, 88], sad: [76, 92], half: [84, 96], read: [66, 84], up: [78, 100], search: [70, 92] };
  function drawFace(eye, mouth, brow, blush, blink, gx, gy, color, t) {
    const q = v => Math.round(v * 2) / 2; gx = q(gx); gy = q(gy); blink = Math.round(blink * 12) / 12;
    // Only faces that move by themselves need redrawing every frame.
    const phase = eye === 'spiral' ? t * 3 : eye === 'read' ? (t * .55) % 1 : ['wobble', 'tongue'].includes(mouth) ? t * 6 : eye === 'star' ? sin(t * 6) : 0;
    const k = [eye, mouth, brow, blush, blink, gx, gy, color, phase.toFixed(2)].join(); if (k === faceKey) return; faceKey = k;
    if (eye === 'read') { gx += phase * 44 - 22; gy += 12; } if (eye === 'up') { gx += 14; gy -= 20; }
    const { g, c, t: tex } = face; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.translate(256 + gx, 150 + gy);
    // Near-white, with the status colour as the glow.
    g.fillStyle = g.strokeStyle = '#' + pale.set(color).lerp(white, .5).getHexString(); g.lineCap = g.lineJoin = 'round'; g.shadowColor = color; g.shadowBlur = 34;
    const line = (...p) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
    for (const s of [-1, 1]) {
      g.save(); g.translate(s * 108, brow ? 8 : 0); g.lineWidth = 20;
      const arc = (y, R, a0, a1) => { g.beginPath(); g.arc(0, y, R, a0, a1); g.stroke(); };
      if (eye === 'happy') arc(26, 46, PI * 1.12, PI * 1.88);
      else if (eye === 'closed') arc(-22, 44, PI * .15, PI * .85);
      else if (eye === 'cross') { line([-28, -28], [28, 28]); line([28, -28], [-28, 28]); }
      else if (eye === 'squint') line([-s * 30, -32], [s * 26, 0], [-s * 30, 32]);
      else if (eye === 'spiral') { g.lineWidth = 11; g.rotate(s * phase); g.beginPath(); for (let i = 0; i < 64; i++) { const a0 = i * .25, R = 4 + i * .84; g.lineTo(cos(a0) * R, sin(a0) * R); } g.stroke(); }
      else if (eye === 'star') { g.rotate(phase * .12); g.beginPath(); for (let i = 0; i < 10; i++) { const a0 = i * PI / 5 - PI / 2, R = (i % 2 ? 28 : 60) * (1 + phase * .05); g.lineTo(cos(a0) * R, sin(a0) * R); } g.closePath(); g.lineWidth = 12; g.stroke(); g.fill(); }
      else {
        let [w, h] = EYE[eye] || [64, 108]; if (eye === 'search' && s > 0) { w = 108; h = 124; }
        const hh = max(12, h * blink), ox = eye === 'side' ? 16 : 0;
        g.beginPath(); g.roundRect(-w / 2 + ox, -hh / 2, w, hh, min(w, hh) / 2); g.fill();
        g.shadowBlur = 0; g.globalCompositeOperation = 'destination-out';
        if (eye === 'sad') { g.beginPath(); g.moveTo(-80, -90); g.lineTo(80, -90); g.lineTo(80, s > 0 ? 22 : -12); g.lineTo(-80, s > 0 ? -12 : 22); g.closePath(); g.fill(); }
        else if (eye === 'half') { g.fillRect(-80, -90, 160, 84); }
      }
      g.restore();
      if (brow) {
        g.save(); g.translate(s * 108, -82); g.lineWidth = 10;
        // inner end y, outer end y
        const [inner, outer] = { up: [-10, -6], angry: [16, -10], worry: [-14, 12], one: s > 0 ? [-18, -14] : [8, 6] }[brow];
        g.beginPath(); g.moveTo(-s * 36, inner); g.quadraticCurveTo(0, (inner + outer) / 2 - (brow === 'angry' ? 0 : 10), s * 36, outer); g.stroke(); g.restore();
      }
      if (blush) { g.save(); g.shadowBlur = 0; g.fillStyle = '#ff7f9f'; g.globalAlpha = blush > 1 ? .75 : .45; g.beginPath(); g.ellipse(s * 178, 66, 30, 17, 0, 0, 7); g.fill(); g.restore(); }
    }
    g.lineWidth = 11; g.beginPath();
    if (mouth === 'smile') { g.arc(0, 66, 34, PI * .2, PI * .8); g.stroke(); }
    else if (mouth === 'grin') { g.arc(0, 68, 38, 0, PI); g.closePath(); g.fill(); }
    else if (mouth === 'open') { g.ellipse(0, 92, 20, 24, 0, 0, 7); g.fill(); }
    else if (mouth === 'yawn') { g.ellipse(0, 88, 34, 46, 0, 0, 7); g.fill(); }
    else if (mouth === 'frown') { g.arc(0, 122, 34, PI * 1.22, PI * 1.78); g.stroke(); }
    else if (mouth === 'wobble') { for (let i = 0; i <= 16; i++) g.lineTo(-34 + i * 4.25, 94 + sin(i * .95 + phase) * 7); g.stroke(); }
    else if (mouth === 'tongue') { g.arc(0, 72, 32, 0, PI); g.closePath(); g.fill(); g.shadowBlur = 0; g.fillStyle = '#ff6f91'; g.beginPath(); g.ellipse(0, 106 + sin(phase) * 5, 17, 22, 0, 0, 7); g.fill(); }
    else { const w = { tiny: 8, small: 13 }[mouth] || 22; g.moveTo(-w, 92); g.lineTo(w, 92); g.stroke(); }
    tex.needsUpdate = true;
  }
  let signText = '', shownSign = '?'; const lung = { now: 0, to: 0 };
  function drawSign(text) {
    if (text === signText) return; signText = text;
    const { g, c, t } = signArt; g.clearRect(0, 0, c.width, c.height); g.font = `800 ${text.length > 1 ? 215 : 300}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#23262e'; g.fillText(text, 256, 188); t.needsUpdate = true;
  }

  // ---- Loop ----
  let name = 'idle', since = 0, act = null, clock = 0, last = 0, blinkAt = 2, dimNow = 1, gaze = { x: 0, y: 0, tx: 0, ty: 0, until: 0 };
  const HEAD_PROP = () => props.cap.visible || props.helmet.visible;
  let fidget = 0, lastY = 0, falling = 0, stride = 0, near = 1, storm = () => 0; const extra = {}, rest = {}, drag = { x: 0, v: 0 }, gone = { x: 0, to: 0, at: 0, turn: 0, step: 0, pace: 0 };
  function let_go() { for (const k in extra) { rest[k] = (rest[k] || 0) + extra[k]; extra[k] = 0; } if (rest.yaw) rest.yaw -= Math.round(rest.yaw / (PI * 2)) * PI * 2; } // a full turn is no turn
  let sender = '', shownSender = null;
  function drawLetter() {
    if (sender === shownSender) return; shownSender = sender; const { g, c, t } = letterArt; g.fillStyle = '#fffaf0'; g.fillRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.fillStyle = '#23262e';
    let size = 84; do g.font = `700 ${size}px ${FONT}`; while (g.measureText(sender).width > 440 && (size -= 4) > 40);
    let text = sender; if (g.measureText(text).width > 440) { while (text.length > 1 && g.measureText(text + '…').width > 440) text = text.slice(0, -1); text = text.trim() + '…'; } g.fillText(text, 256, 120);
    g.fillStyle = '#c9c3b5'; for (const [y, w] of [[178, 400], [220, 400], [262, 250]]) g.fillRect(56, y, w, 12); t.needsUpdate = true;
  }
  const pose = { ...REST }, speed = Object.fromEntries(Object.keys(REST).map(k => [k, 0])), lightNow = new THREE.Color('#dfe9ff'), tmp = new THREE.Color(), stats = { fps: 0 };
  let frames = 0, counted = 0, lastBurst = 0, swapAt = 0, edge = 9, before = 'idle', glance = { x: 0, y: 0, at: 3 }, eyes = { x: 0, y: 0 }, whip = { x: 0, z: 0, vx: 0, vz: 0 };
  // Every joint is a spring [stiffness, damping]: it starts gently, runs a hair past its goal and settles.
  const SPRING = { hx: [10, .8], hy: [8.5, .85], hz: [9, .75], y: [22, .8], sq: [20, .6], foot: [24, .8], yaw: [9, .85], tx: [10, .75], tz: [10, .7] };
  const spring = (o, v, k, goal, dt, [w, z] = [13, .74]) => { v[k] += (w * w * (goal - o[k]) - 2 * z * w * v[k]) * dt; o[k] += v[k] * dt; };
  const get = n => { const s = STATES[n]; return s.like ? { ...STATES[s.like], ...s } : s; };

  function step(dt) {
    clock += dt; const S = get(name), t = clock - since, beats = song.bpm / 60;
    song.count += dt * (song.on ? beats : 2);
    if (song.on) { const want = ((performance.now() + 70 - song.at) / 1000 * beats) % 1, off = want - song.count % 1; song.count += (off - Math.round(off)) * (1 - exp(-dt * 2.5)); } // 70 ms: the springs arrive that much late
    if (name === 'idle' && !act && !gone.to && clock > fidget && !calm.matches) { const all = ['clock', 'tap', 'peek']; if (fidget) act = { def: ACTS[all[Math.floor(Math.random() * 3)]], at: clock }; fidget = clock + 22 + Math.random() * 30; }
    const dim = (typeof S.dim === 'function' ? S.dim(t) : S.dim) || 1, target = { ...REST, ...S.pose(t) };
    const soft = 1 - exp(-dt * 9), parts = Math.ceil(dt / .012), h = dt / parts, drift = calm.matches ? 0 : 1;
    // Reduced motion: the same poses, without the bouncing.
    if (!drift) { target.y *= .25; target.foot *= .3; }
    // Now and then it looks at something: the eyes jump first, the head follows a moment later.
    if (clock > glance.at) { const away = name === 'idle' && glance.x === 0; glance = { x: away ? (Math.random() - .5) * 1.5 : 0, y: away ? (Math.random() - .6) * .7 : 0, at: clock + (away ? 1 + Math.random() * 1.8 : 2.5 + Math.random() * 4) }; }
    if (name !== 'idle') glance.x = glance.y = 0;
    target.hy += (gaze.tx * .55 + glance.x * .4) * 1; target.hx += gaze.ty * .3 + glance.y * .22;
    for (let i = 0; i < parts; i++) {
      for (const k in pose) spring(pose, speed, k, target[k], h, SPRING[k]);
      whip.vx += (-speed.hx * 34 - speed.y * 26 - 480 * whip.x - 5.5 * whip.vx) * h; whip.vz += (-(speed.hz + speed.tz) * 60 - 480 * whip.z - 5.5 * whip.vz) * h; whip.x += whip.vx * h; whip.z += whip.vz * h;
    }
    const at = v => typeof v === 'function' ? v(t) : v;
    const p = { ...pose }, F = t < .075 ? get(before) : S; // the old face stays until the blink hides the change
    let eye = at(F.eye), mouth = at(F.mouth), brow = F.brow || '', blush = F.blush || 0;
    // What a move adds is remembered, so one that ends or is cut off fades out from where it was and nothing jumps.
    const left = exp(-dt * 8); for (const k in rest) rest[k] *= left;
    if (act) { const k = (clock - act.at) / act.def[0]; if (k >= 1) { let_go(); act = null; } else { act.def[1](k, p); for (const j in pose) extra[j] = p[j] - pose[j]; if (act.def[2]) { eye = act.def[2]; mouth = act.def[3]; brow = ''; } } }
    for (const k in rest) p[k] += rest[k];
    // Arms and head are loose weights: they lag behind a jump and swing on a little after the landing.
    const fall = (p.y - lastY) / dt; lastY = p.y; for (let i = 0; i < parts; i++) { drag.v += (-fall * 11 - 120 * drag.x - 9 * drag.v) * h; drag.x += drag.v * h; }
    if (fall < -.5) falling = fall; else if (falling && p.y < .05) { speed.sq += min(2.2, -falling * .7); speed.hx += min(1.6, -falling * .5); falling = 0; }
    const loose = max(-.3, min(.42, drag.x)) * drift;
    // Walking off the phone and back.
    gone.x += max(-1, min(1, (gone.to - gone.x) / .6)) * dt * 1.9 * ease(min(1, (clock - gone.at) / .7)); if (abs(gone.to - gone.x) < .02) gone.x = gone.to;
    const going = gone.to - gone.x, walk = gone.pace ? 1 : min(1, abs(going) / .5); gone.turn += (walk * (gone.pace || Math.sign(going)) - gone.turn) * (1 - exp(-dt * 7)); const w = abs(gone.turn);
    gone.step += dt * 8.4 * w; p.yaw = p.yaw * (1 - w) + gone.turn * PI * .42; const st = sin(gone.step) * w;
    if (w > .01) { p.y += abs(cos(gone.step)) * .07 * w; p.tz -= st * .05; p.tx += .07 * w; for (const q of ['a', 'b']) { const m = q === 'a' ? 1 : -1, u = 1 - w * .9; p[q + 'x'] = p[q + 'x'] * u + m * st * .6; p[q + 'o'] = p[q + 'o'] * u + .12 * w; p[q + 'e'] = p[q + 'e'] * u - .4 * w; p[q + 'z'] *= u; } }
    // Turning on the spot takes little steps.
    const spinning = min(1, max(0, abs(speed.yaw) - .25) * .9) * (1 - w) * drift; stride += dt * (6 + abs(speed.yaw) * 3);
    if (clock > gaze.until) { gaze.tx = gaze.ty = 0; }
    const quick = 1 - exp(-dt * 24), clampTo = (v, m) => max(-m, min(m, v));
    eyes.x += (clampTo((target.hy - pose.hy + target.yaw - pose.yaw) * 70 + (gaze.tx + glance.x) * 26, 34) - eyes.x) * quick; eyes.y += (clampTo((target.hx - pose.hx) * 60 + (gaze.ty + glance.y) * 20, 20) - eyes.y) * quick;

    // Breathing runs from the chest to the shoulders to the head, and the weight moves slowly from foot to foot.
    const deep = dim < 1 ? 1.6 : 1, breath = sin(clock * 1.7) * deep, later = sin(clock * 1.7 - .7) * deep, lean = (sin(clock * .43) + .5 * sin(clock * .71 + 1)) * drift * (1 - min(1, abs(pose.y) * 6)), sink = min(0, p.y);
    rig.position.set(gone.x, max(0, p.y) + sin(max(0, p.toe)) * .92 + sin(max(0, p.lean)) * .62, 0); rig.rotation.set(p.lean, p.yaw, 0, 'YXZ'); legs.forEach((l, i) => { const m = i ? -1 : 1; l.rotation.x = -m * st * .55 + (i ? p.lb : p.la); l.rotation.z = -m * p.split; l.position.y = HIP - p.sit * .36 + max(0, m * cos(gone.step)) * .12 * w + max(0, m * sin(stride)) * .09 * spinning; }); torso.position.set(lean * .03, .6 + sink - p.sit * .48, 0); torso.rotation.set(p.tx, lean * .012 + p.ty, p.tz - lean * .016);
    feet[1].rotation.x = -p.foot - max(0, p.y) * .35 + p.toe - p.lb * (.95 - p.sit * .6); feet[0].rotation.x = -max(0, p.y) * .35 + p.toe - p.la * (.95 - p.sit * .6);
    torso.scale.set(1 + p.sq * .6 + breath * .0035, 1 - p.sq + breath * .006, 1 + p.sq * .6 + breath * .009);
    head.position.y = 1.48 + later * .007; head.rotation.set(p.hx + later * .006 - loose * .22, p.hy, p.hz + lean * .012); antenna.rotation.set(clampTo(whip.x, .6), 0, clampTo(whip.z, .6));
    const fling = min(.35, abs(speed.yaw) * .05) * drift, holds = S.props?.some(x => !['cap', 'helmet', 'idea', 'chat', 'button', 'timer', 'mat', 'wall'].includes(x));
    for (const [a, q] of [[A, 'a'], [B, 'b']]) {
      a.shoulder.position.y = .98 + later * .011 + p.sh; a.hand.rotation.set(p.wr, 0, a.side * p.wz); a.shoulder.rotation.set(p[q + 'x'] + breath * .006, 0, a.side * (p[q + 'o'] + fling + later * .012 + loose * (holds ? .12 : 1))); a.elbow.rotation.set(p[q + 'e'] * (p[q + 'o'] > 1.2 ? .1 : 1), 0, a.side * p[q + 'z']);
      a.curl += ((S.grip ? S.grip(t) : p[q + 'o'] > 1.2 && !(S.sign && a === B) ? -.08 : S.props?.some(x => x === 'desk' || x === 'button') ? .55 : holds || S.sign && a === B ? -1.25 : -.6 + later * .05) - a.curl) * soft; a.fingers.rotation.x = a.curl;
    }

    antenna.visible = !S.props?.some(n => n === 'cap' || n === 'helmet');
    const leave = 1 - exp(-dt * 26);
    for (const n in props) { const g = props[n], want = S.props?.includes(n) && (w < .3 || n === 'cap' || n === 'helmet'), to = want && clock > swapAt ? 1 : .001, u = g.userData; if (want) for (let i = 0; i < parts; i++) spring(u.size, u.speed, 'v', to, h, [15, .72]); else { u.size.v += (to - u.size.v) * leave; u.speed.v = 0; } const v = max(.001, u.size.v); g.scale.setScalar(v); g.visible = v > .02; }
    if (S.sign) drawSign(name === 'show' ? shownSign : S.sign);
    lung.now += (lung.to - lung.now) * (1 - Math.exp(-dt * 1.1));
    if (props.snack.visible) props.snack.scale.y *= max(.35, 1 - t * .13);
    if (props.chat.visible) dots.forEach((q, i) => { q.position.y = max(0, sin(t * 5 - i * .9)) * .12; });
    if (props.book.visible) { const k = (t + 1) % 6; leaf.visible = k < .9; leaf.rotation.y = -.3 - min(1, k / .9) * (PI - .6); }
    if (props.idea.visible) { const on = t % 5 > 3.2; bulbMat.color.copy(lightNow).multiplyScalar(on ? 1 : .35); props.idea.position.y = 4.12 + sin(t * 1.5) * .06; }
    for (const n in wear) wear[n].visible = n === outfit || n === PARTY[festive] || n === S.gear || (Array.isArray(S.gear) && S.gear.includes(n));
    // One thing on the head at a time: the sleeping cap first, then the festival hat, then the outfit.
    const hats = HEADGEAR.filter(n => wear[n].visible); if (HEAD_PROP()) hats.forEach(n => { wear[n].visible = false; }); else if (hats.length > 1) wear[outfit].visible = false;
    if (hats.length) antenna.visible = false;
    flames.forEach((f, i) => f.scale.setScalar(1 + sin(clock * 9 + i * 2) * .15)); flame.scale.set(1 + sin(clock * 7) * .05, 1.05 + sin(clock * 11) * .12, 1); flame.rotation.z = sin(clock * 5) * .08;
    if (kt.visible) { kt.position.y = 3.6 + sin(clock * 1.3) * .15; kt.rotation.z = sin(clock * 1.7) * .2; }
    if (props.board.visible) tickMark.scale.setScalar(min(1, max(.01, (t - .5) * 4)));
    if (props.button.visible) knob.position.y = 1.05 - beat(t, .9, .45) * .13;
    if (clock < talking) mouth = sin(clock * 19) + sin(clock * 11) > .1 ? 'open' : 'small';
    // Thrown in from above, on an arc, turning over once. The catch gives a little.
    for (const n of ['mail', 'parcel']) if (props[n].visible && S.props?.includes(n)) { const u = min(1, t / FLY), q = t - FLY, give = q > 0 ? sin(q * 11) * exp(-q * 5) * .16 : 0; props[n].position.set(.35 * page * (1 - u), (n === 'mail' ? 1.12 : 1.5) + (1 - u * u) * (n === 'mail' ? 4.3 : 3.9) - give, 1.15); props[n].rotation.set(-.12 + (1 - u) * 1.4, 0, (1 - u) * PI * 1.6 * page + (q > 1.6 ? sin(t * 3.4) * .06 : 0)); if (q > 0 && q <= dt) { speed.y -= 1.1; speed.sq += 1.3; speed.hx += 1.2; } }
    if (props.mail.visible) { const open = ease(seg(t, 1.15, 1.6)), out = ease(seg(t, 1.5, 2.2)); flap.rotation.x = -open * 3.35; flap.position.z = .06 - open * .14; letter.position.y = out * .44; drawLetter(); }
    if (props.power.visible) { const v = max(.06, ease(seg(t, .3, 2.2))); charge.scale.y = v; charge.position.y = -.55 * (1 - v); }
    screenLight.intensity = props.desk.visible ? 3.2 + sin(clock * 9) * .5 : 0;

    const flash = storm(); // Lightning outside lights its edges too.
    const zoom = calm.matches ? 1 : S.near || 1; near += (zoom - near) * (1 - exp(-dt * 1.6)); if (abs(camera.zoom - near) > .0004) { camera.zoom = near; camera.updateProjectionMatrix(); }
    const pulse = S.eye === 'wide' ? .75 + .25 * sin(clock * 9) : 1;
    lightNow.lerp(tmp.set(S.light), soft); glow.color.copy(lightNow).multiplyScalar(pulse);
    dimNow += (dim - dimNow) * soft * .4; const turn = 1 - exp(-dt / 1.1);
    for (const k of ['keyI', 'backI', 'envI', 'fillI', 'gloss']) lit[k] += (look[k] - lit[k]) * turn; key.color.lerp(look.key, turn); back.color.lerp(look.back, turn); fill.color.lerp(look.back, turn);
    key.intensity = lit.keyI * dimNow; back.intensity = lit.backI * dimNow; fill.intensity = lit.fillI * dimNow; scene.environmentIntensity = lit.envI * (.4 + .6 * dimNow); rim.intensity = 3.4 * dimNow + flash * 9; back.intensity += flash * 7;
    rim.color.copy(lightNow).lerp(white, .2); // The status light also catches the robot's edge.
    for (const b of blooms) { b.material.color.copy(lightNow); b.material.opacity = b.userData.power * pulse * (.5 + .5 * dimNow) * lit.bloom; } lit.bloom += (look.bloom - lit.bloom) * turn;

    if (clock > blinkAt + .2) blinkAt = clock + (Math.random() < .16 ? .06 : 1.8 + Math.random() * 4);
    const shut = clock - blinkAt, b = shut > 0 ? shut < .07 ? 1 - shut / .07 : min(1, (shut - .07) / .13) : 1; // closes fast, opens softer
    drawFace(eye, mouth, brow, blush, min(1, b), eyes.x + sin(clock * .7) * 3 + p.ex, eyes.y + p.ey, S.light, t);

    floats.forEach(f => {
      if (S.orbit) {
        const a = t * (name === 'dizzy' ? 3 : 1.4) + f.i * PI * 2 / S.orbit.length; f.s.visible = f.i < S.orbit.length; if (!f.s.visible) return;
        f.s.material.map = art(S.orbit[f.i], '#ffd166'); f.s.material.opacity = name === 'dizzy' ? 1 : .55 + .45 * sin(t * 5 + f.i * 2);
        f.s.scale.setScalar(.42); f.s.position.set(gone.x + cos(a) * 1.55, 4.05 + sin(a * 2) * .08, sin(a) * 1.2); return;
      }
      const list = S.float, every = 3.2, u = t / every - f.i / (list?.length || 1), on = list && f.i < list.length && u > 0; f.s.visible = !!on;
      if (!on) return; const k = u % 1, side = name === 'work';
      f.s.material.map = art(list[f.i], { '♪': '#ffd166', '♫': '#8ff0d0', drop: '#7fd8ff', heart: '#ff7f9f', puff: '#e8f1f2' }[list[f.i]] || S.light); f.s.material.opacity = sin(k * PI) * .95;
      const size = name === 'sleep' ? .3 + k * .35 : name === 'work' ? .4 : .45;
      f.s.scale.setScalar(size * (name === 'quiet' ? 1.3 : 1));
      if (list[f.i] === 'drop') { f.s.scale.setScalar(.34); return f.s.position.set(gone.x + (f.i % 2 ? -1 : 1) * (1.25 + k * .25), 3.5 - k * k * 1.2, .9); }
      f.s.position.set(gone.x + (side ? min(1.95, edge - .35) + sin(k * 5 + f.i * 3) * .1 : min(1.25 + k * .5, edge - .4) + sin(k * 6 + f.i) * .08), side ? 1.9 + k * 1.9 : 3.2 + k * 1.1, side ? 1.2 : .7);
    });

    const round = S.confetti ? since + Math.floor(t / 6) : 0; if (round && round !== lastBurst) burst(); lastBurst = round;
    paperBits.visible = !!S.confetti && !gone.x;
    if (S.confetti) { bits.forEach((q, i) => { q.vy -= 5 * dt; q.vy = max(q.vy, -1.5); q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; dummy.position.set(q.x * .8 + sin(clock * 3 + q.r) * .08, q.y, q.z); dummy.rotation.set(clock * 4 + q.r, clock * 3 + q.r, 0); dummy.scale.setScalar(q.y < 0 || q.z > 3 || abs(q.x) * .8 + .25 > (edge - .35) * (1 - q.z / camera.position.z) ? .001 : 1); dummy.updateMatrix(); paperBits.setMatrixAt(i, dummy.matrix); }); paperBits.instanceMatrix.needsUpdate = true; }

    // Shadows on the floor follow the feet, and spread and fade as it jumps.
    const U = floorMat.uniforms, air = max(0, p.y), c = cos(p.yaw), s2 = sin(p.yaw), thin = 1 / (1 + air * 5), stand = ['desk', 'button', 'timer'].find(x => props[x].visible);
    [-1, 1].forEach((q, i) => U.blobs.value[i].set(gone.x + c * q * .42 + s2 * .12, -s2 * q * .42 + c * .12, .5 + air * .7, .62 * thin)); U.blobs.value[2].set(gone.x, .05, 1.25 + air, .4 * thin);
    const at0 = stand && props[stand].position; U.blobs.value[3].set(at0 ? at0.x * c + at0.z * s2 : 0, at0 ? at0.z * c - at0.x * s2 : 0, .62, at0 ? .5 * props[stand].scale.x : 0);
    U.tone.value.copy(lightNow).convertLinearToSRGB(); U.pulse.value = pulse; U.gloss.value = lit.gloss; U.dim.value = (.45 + .55 * dimNow) * lit.bloom;
    const off = [floor, paperBits, ...blooms, ...floats.map(f => f.s)].filter(o => o.visible); off.forEach(o => { o.visible = false; });
    renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(mirrored); renderer.clear(); renderer.render(scene, mirror); renderer.setRenderTarget(null); off.forEach(o => { o.visible = true; });
    renderer.render(scene, camera);
  }

  // How the sky outside lights it. light() only names the goal; step() gets there slowly.
  const look = { key: new THREE.Color('#fff8ee'), back: new THREE.Color('#bcdcff'), keyI: 1.9, backI: 3, envI: .5, fillI: .5, gloss: .68, bloom: .8 }, lit = { ...look }; let lookKey = '';
  function light({ isDay = true, code = 'clear', warmth = 0 }) {
    warmth = Math.round(max(0, min(1, warmth)) * 5) / 5; const id = [!!isDay, code, warmth].join(); if (id === lookKey) return; lookKey = id;
    const grey = { clouds: .3, rain: .7, storm: .85, snow: .55, fog: .65 }[code] || 0, w = warmth * (1 - grey * .6), day = isDay || w > .5 ? 1 : 0;
    look.key.set(day ? '#fff8ee' : '#dbe5ff').lerp(tmp.set('#ffc592'), w * .5); look.back.set(day ? '#bcdcff' : '#7196ff').lerp(tmp.set('#ff9d6a'), w * .9).lerp(tmp.set('#c8d4e4'), grey * .6);
    const wall = tmp.set(day ? '#9cc0e8' : '#31456f').lerp(new THREE.Color('#e0a08a'), w * .5).lerp(new THREE.Color(day ? '#a9b3c0' : '#3a4558'), grey * .7).getStyle();
    Object.assign(look, { keyI: (day ? 1.95 : 1.35) * (1 - grey * .25), backI: (day ? 3 : 2.6) * (1 - grey * .45) + w * 1.2, envI: day ? .5 : .42, fillI: day ? .5 : .32, gloss: code === 'rain' || code === 'storm' ? .85 : .68, bloom: day ? .75 : 1 });
    const old = room; room = studio(wall, '#' + look.key.clone().lerp(white, .4).getHexString()); scene.environment = glass.envMap = room.texture; old.dispose();
  }
  function loop(now) {
    requestAnimationFrame(loop);
    // 30 frames a second is smooth enough here and keeps a phone that runs all day cool.
    if (now - last < 31) return; const dt = min((now - last) / 1000, .1); last = now; step(dt);
    frames++; if (now - counted > 3000) { stats.fps = Math.round(frames * 1000 / (now - counted)); frames = 0; counted = now; }
  }

  // Put the robot's middle at (fx, fy) of the screen, inside a box fw x fh of it.
  let spot = [.25, .5, .45, 1];
  function frame(...a) {
    if (a.length) spot = a; const w = innerWidth, h = innerHeight, [fx, fy, fw, fh] = spot;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    page = fx < .5 ? 1 : fx > .5 ? -1 : 0;
    const H = max(5.7 / fh, 5.1 * h / (w * fw)), D = H / 2 / Math.tan(camera.fov * PI / 360); camera.position.set(0, EYE_Y, D);
    // The mirror camera stands as far below the floor as the real one is above it, and looks only at the strip that shows.
    const m = 1 / D; mirror.position.set(0, -EYE_Y, D); mirror.projectionMatrix.makePerspective(-2.5 * m, 2.5 * m, (EYE_Y + 1.35) * m, (EYE_Y - .45) * m, 1, 60); mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert(); mirror.updateMatrixWorld();
    floor.scale.z = .42 * D + 2.6; floor.position.z = floor.scale.z / 2 - 2.6;
    const B = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); floorMat.uniforms.proj.value.copy(B).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse); floorMat.uniforms.eye.value.copy(camera.position);
    // How far from the robot's middle things may go before they reach the text.
    edge = w * fw / 2 / (h / H) * .94 - .2;
    camera.setViewOffset(w, h, w * (.5 - fx), h * (.5 - fy), w, h); camera.updateProjectionMatrix();
  }
  const caster = new THREE.Raycaster(), point = new THREE.Vector2();
  addEventListener('resize', () => frame());
  frame(); requestAnimationFrame(loop);

  return {
    stats, frame, states: Object.keys(STATES), step,
    show(n) { if (n === name || !STATES[n]) return; // The sign waits for the arm, or it swings out over the page.
      const old = get(name).props || [], next = get(n).props || []; swapAt = next.includes('sign') && !old.includes('sign') ? clock + .34 : old.some(x => !next.includes(x)) ? clock + .2 : 0; before = name; name = n; since = clock; blinkAt = clock;
      if (!calm.matches) { speed.sq += 2.6; speed.hx += .9; } }, // a small dip before every change, like drawing breath
    act(n) { let_go(); act = { def: ACTS[n], at: clock }; },
    // Walks out past its own edge of the phone (never across the page), or back in. Gives the seconds it takes.
    walk(away) { gone.to = away ? -(page || 1) * (edge + 3) : 0; gone.at = clock; return (abs(gone.to - gone.x) + 1) / 1.9; },
    // For the pictures of it walking on the laptop: steps on the spot, with no floor.
    march(dir) { gone.pace = dir; gone.step = 0; floor.visible = false; },
    // bpm 0 means there is no clear beat. at: performance.now() of any beat. size: how loud, 0 to 1.
    tempo(bpm, at, size = 1) { song.on = bpm > 0; if (song.on) { song.bpm = bpm; song.at = at; } song.size = song.on ? .75 + size * .6 : 1; },
    from(name) { sender = name || ''; }, lightning(f) { storm = f; },
    look(x, y) { gaze.tx = x; gaze.ty = y; gaze.until = clock + 2; },
    // What is under this point of the screen: 'head', 'tummy' (the rest of the body) or ''. A finger is wide, so it also looks just beside it.
    hit(x, y) {
      for (const [a, b] of [[0, 0], [-14, 0], [14, 0], [0, -14], [0, 14]]) {
        caster.setFromCamera(point.set((x + a) / innerWidth * 2 - 1, 1 - (y + b) / innerHeight * 2), camera);
        for (const { object } of caster.intersectObject(rig, true)) { const line = []; for (let o = object; o; o = o.parent) line.push(o); if (object.isMesh && line.every(o => o.visible)) return line.includes(head) ? 'head' : 'tummy'; }
      }
      return '';
    },
    wear(item, festival) { outfit = item || ''; festive = festival || ''; }, talk(seconds) { talking = clock + seconds; },
    lungs(v) { lung.to = v; }, sign(v) { shownSign = v; },
    light, colors({ body }) { shell.color.set(body); }, tone: n => get(n).light,
  };
}
