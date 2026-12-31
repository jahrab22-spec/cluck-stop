// How the tide, the drawbridge, the gold cart and the slow-mo bubble look, and the signs for the little twists.
// Models and movement only. How each one plays is in twists.js.
import { THREE, Builder, SHAPES } from './gfx.js';
import { cartAt, dareCm } from './twists.js';
import { CM_PER_UNIT } from './physics.js';

const LANE = 1.22;
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const _o = new THREE.Object3D();
const GOLD = ['#ffcf1f', '#ffbe0a'];
const WOOD = ['#c98a4e', '#b97a40'];

/** How far the plank's end dips under the bird, at x. The same sag the boards get in world.js. */
const sagAt = (ledge, plank, x) => { const k = clamp01((x - ledge.cliff) / Math.max(0.01, ledge.edge - ledge.cliff)); return -(plank?.bounce ?? 0) * k * k; };

/* ---------- tide ---------- */

const water = new THREE.MeshLambertMaterial({ color: '#2f97e6', transparent: true, opacity: 0.9 });
const shallows = new THREE.MeshLambertMaterial({ color: '#7fd0ff', transparent: true, opacity: 0.85 });
const foamMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95 });
function tide(ledge, b) {
  const t = ledge.tide, x1 = ledge.cliff, x0 = x1 - t.hi - 0.18;
  // A beach the water runs up: sand, a darker line where the highest tide reaches, and a gauge post.
  b.add('box', '#f2dca0', [(x0 + x1) / 2, 0.005, 0], [x1 - x0, 0.012, LANE * 2]);
  b.add('box', '#d8bd7c', [x1 - t.hi - 0.05, 0.007, 0], [0.1, 0.012, LANE * 2]);
  for (let k = 0; k < 7; k++) b.add('ball', k % 2 ? '#ff9ccb' : '#ffffff', [x0 + 0.25 + ((k * 0.37) % (t.hi - 0.1)), 0.02, (k % 2 ? 1 : -1) * (0.95 + (k % 3) * 0.06)], [0.06, 0.03, 0.05]);
  const gx = x1 - t.hi * 0.55;
  b.add('tube', '#ffffff', [gx, 0.45, -1.36], [0.06, 0.9, 0.06]);
  for (let k = 0; k < 4; k++) b.add('tube', '#2b6cf0', [gx, 0.12 + k * 0.22, -1.36], [0.066, 0.08, 0.066]);
  const sea = new THREE.Mesh(SHAPES.box, water), edge = new THREE.Mesh(SHAPES.box, shallows), foam = new THREE.Mesh(SHAPES.box, foamMat);
  const fall = new THREE.Mesh(SHAPES.box, water); // the sea spills over the brink
  fall.position.set(x1 + 0.03, -0.42, 0);
  fall.scale.set(0.07, 0.86, LANE * 2);
  for (const m of [sea, edge, foam]) m.receiveShadow = true;
  return {
    meshes: [sea, edge, foam, fall],
    dispose() {},
    update(dt, t2) {
      const w = t.w, wob = Math.sin(t2 * 5) * 0.03;
      sea.position.set(x1 - w / 2, 0.016, 0);
      sea.scale.set(Math.max(0.01, w), 0.02, LANE * 2);
      edge.position.set(x1 - w + 0.16, 0.018, 0);
      edge.scale.set(0.3, 0.022, LANE * 2);
      foam.position.set(x1 - w - 0.02 + wob, 0.022, 0);
      foam.scale.set(0.1 + Math.abs(wob), 0.026, LANE * 2.02);
    },
  };
}

/* ---------- drawbridge ---------- */

const RISE = 1.38; // radians, all the way up
const chainMat = new THREE.MeshLambertMaterial({ color: '#2a2d3c' });
function bridge(ledge, b) {
  const { at } = ledge.bridge, leaf = ledge.edge0 - at, tip = ledge.edge0 - ledge.gold0, H = 1.2, Z = 1.1;
  for (const z of [-Z, Z]) { // two posts, each with a pulley for the chain
    b.add('box', '#5a3b22', [at, -0.05 + H / 2, z], [0.16, H + 0.1, 0.16]);
    b.add('tube', '#ffcf1f', [at, H, z], [0.13, 0.08, 0.13], [Math.PI / 2, 0, 0]);
    b.add('box', '#ef2f2a', [at, H * 0.62, z], [0.17, 0.1, 0.17]);
  }
  b.add('tube', '#39405e', [at, -0.05, 0], [0.07, Z * 2, 0.07], [Math.PI / 2, 0, 0]);
  const lb = new Builder(), n = Math.max(2, Math.round((leaf - tip) / 0.3));
  for (let k = 0; k < n; k++) lb.add('box', WOOD[k % 2], [((k + 0.5) * (leaf - tip)) / n, -0.065, 0], [(leaf - tip) / n - 0.025, 0.13, 1.95]);
  const g = Math.max(1, Math.round(tip / 0.3));
  for (let k = 0; k < g; k++) lb.add('box', GOLD[k % 2], [leaf - tip + ((k + 0.5) * tip) / g, -0.065, 0], [tip / g - 0.025, 0.13, 1.95]);
  for (const z of [-1, 1]) for (let k = 0; k < 4; k++) lb.add('box', k % 2 ? '#ffffff' : '#ef2f2a', [((k + 0.5) * leaf) / 4, -0.14, z * 0.95], [leaf / 4, 0.04, 0.05]); // a barrier's stripes underneath
  const deck = lb.mesh(), chains = [0, 1].map(() => new THREE.Mesh(SHAPES.box, chainMat));
  chains.forEach((c) => { c.castShadow = true; });
  deck.position.set(at, -0.0, 0);
  let angle = 0, wobble = 0;
  return {
    meshes: [deck, ...chains],
    /** Something just hit it. */
    bump(power = 1) { wobble = Math.max(wobble, 0.12 * power); },
    update(dt, t, plank) {
      const B = ledge.bridge, want = (B.locked ? (B.up ? 1 : 0) : B.k) * RISE;
      angle += (want - angle) * (1 - Math.exp(-(B.locked ? 26 : 18) * dt));
      wobble = Math.max(0, wobble - dt * 0.5);
      const dip = angle < 0.05 ? sagAt(ledge, plank, ledge.edge0) * 0.6 : 0; // the bird's weight bends it a little
      deck.rotation.z = angle + Math.sin(t * 40) * wobble + Math.atan2(dip, leaf);
      const a = deck.rotation.z, tx = at + Math.cos(a) * leaf, ty = Math.sin(a) * leaf - 0.04;
      chains.forEach((c, k) => {
        c.visible = true;
        const z = (k ? 1 : -1) * Z, dx = tx - at, dy = ty - H, len = Math.hypot(dx, dy);
        c.position.set((at + tx) / 2, (H + ty) / 2, z * 0.93);
        c.rotation.set(0, 0, Math.atan2(dy, dx));
        c.scale.set(len, 0.035, 0.035);
      });
    },
    dispose() { deck.geometry.dispose(); },
  };
}

/* ---------- gold cart ---------- */

function cart(ledge, b) {
  const c = ledge.cart, rails = new THREE.InstancedMesh(SHAPES.box, new THREE.MeshLambertMaterial({ color: '#59607e' }), 2 * 8);
  rails.frustumCulled = false;
  rails.receiveShadow = true;
  const cb = new Builder(), L = c.len;
  cb.add('box', GOLD[0], [0, 0.07, 0], [L, 0.06, 1.4]);
  for (let k = 1; k < Math.max(2, Math.round(L / 0.12)); k++) cb.add('box', GOLD[1], [-L / 2 + (k * L) / Math.max(2, Math.round(L / 0.12)), 0.102, 0], [0.025, 0.006, 1.36]);
  for (const x of [-L / 2, L / 2]) cb.add('box', '#ef2f2a', [x, 0.12, 0], [0.05, 0.13, 1.44]);
  for (const x of [-L / 2 + 0.07, L / 2 - 0.07]) for (const z of [-0.5, 0.5]) { cb.add('tube', '#2a2d3c', [x, 0.04, z * 1.06], [0.055, 0.05, 0.055], [Math.PI / 2, 0, 0]); cb.add('tube', '#c4cce4', [x, 0.04, z * 1.12], [0.025, 0.02, 0.025], [Math.PI / 2, 0, 0]); }
  cb.add('tube', '#ffffff', [-L / 2 + 0.04, 0.45, -0.66], [0.022, 0.7, 0.022]);
  cb.add('box', '#ffcf1f', [-L / 2 + 0.17, 0.72, -0.66], [0.24, 0.16, 0.02]);
  cb.add('ball', '#ffcf1f', [-L / 2 + 0.04, 0.83, -0.66], 0.05);
  const body = cb.mesh();
  // Stoppers at each end of the rails, so you can see how far it goes.
  for (const x of [c.lo, c.hi]) for (const z of [-0.5, 0.5]) b.add('box', '#ef2f2a', [x, 0.04, z], [0.06, 0.08, 0.1]);
  let shown = NaN, glow = 0;
  return {
    meshes: [rails, body],
    /** A gold stop on it. */
    win() { glow = 1; },
    update(dt, t, plank) {
      for (let k = 0; k < 8; k++) for (const [q, z] of [-0.5, 0.5].entries()) {
        const x0 = c.lo + ((c.hi - c.lo) * k) / 8, x1 = c.lo + ((c.hi - c.lo) * (k + 1)) / 8, y0 = sagAt(ledge, plank, x0), y1 = sagAt(ledge, plank, x1);
        _o.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.006, z);
        _o.rotation.set(0, 0, Math.atan2(y1 - y0, x1 - x0));
        _o.scale.set(x1 - x0 + 0.01, 0.025, 0.05);
        _o.updateMatrix();
        rails.setMatrixAt(k * 2 + q, _o.matrix);
      }
      rails.instanceMatrix.needsUpdate = true;
      const x = c.show ?? c.x ?? cartAt(c, t);
      const v = Number.isNaN(shown) ? 0 : (x - shown) / Math.max(dt, 1e-3);
      shown = x;
      glow = Math.max(0, glow - dt * 1.5);
      body.position.set(x, sagAt(ledge, plank, x), 0);
      body.rotation.set(0, 0, Math.max(-0.08, Math.min(0.08, -v * 0.03))); // leans into where it is going
      body.scale.setScalar(1 + glow * 0.12 * Math.sin(t * 30));
    },
    dispose() { rails.dispose(); rails.material.dispose(); body.geometry.dispose(); },
  };
}

/* ---------- slow-mo bubble ---------- */

// A soap film: clear where you look straight through it, bright and rainbow-tinted round its rim, so it shows over snow or sky.
const film = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  transparent: true, depthWrite: false, opacity: 0.2, // (opacity only tells sight tests it is see-through)
  vertexShader: `varying vec3 vN; varying vec3 vV; varying float vH;
    void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vH = position.y; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float uTime; varying vec3 vN; varying vec3 vV; varying float vH;
    void main() {
      float rim = 1.0 - abs(dot(normalize(vN), normalize(vV)));
      float h = rim * 2.2 + vH * 1.5 + uTime * 0.25;
      vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + h));
      vec3 c = mix(vec3(0.82, 0.95, 1.0), mix(vec3(1.0), rainbow, 0.55), smoothstep(0.2, 0.9, rim));
      gl_FragColor = vec4(c, 0.07 + 0.78 * pow(rim, 2.4));
    }`,
});
const sheen = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false });
function bubble(ledge, b) {
  const x0 = ledge.bubble.a, x1 = ledge.edge0 + 0.5, mid = (x0 + x1) / 2, rx = (x1 - x0) / 2, ry = 1.9, rz = 1.75;
  const dome = new THREE.Mesh(SHAPES.dome, film), glints = [0, 1, 2].map(() => new THREE.Mesh(SHAPES.bead, sheen));
  dome.renderOrder = 2;
  glints.forEach((g) => { g.renderOrder = 3; });
  // A ring of lights where it starts, and a clock sign.
  const N = 22, beads = new THREE.InstancedMesh(SHAPES.bead, new THREE.MeshBasicMaterial({ color: '#7fe8ff' }), N);
  beads.frustumCulled = false;
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2;
    _o.position.set(mid + Math.cos(a) * rx, 0.03, Math.sin(a) * rz);
    _o.scale.setScalar(0.06);
    _o.rotation.set(0, 0, 0);
    _o.updateMatrix();
    beads.setMatrixAt(k, _o.matrix);
  }
  b.add('box', '#9fdcff', [x0 + 0.05, 0.008, 0], [0.12, 0.012, LANE * 2]);
  const sx = x0 + 0.35;
  b.add('tube', '#e8edf2', [sx, 0.55, -1.36], [0.035, 1.1, 0.035]);
  b.add('tube', '#2b6cf0', [sx, 1.28, -1.36], [0.27, 0.06, 0.27], [Math.PI / 2, 0, 0]);
  b.add('tube', '#ffffff', [sx - 0.02, 1.28, -1.36], [0.22, 0.065, 0.22], [Math.PI / 2, 0, 0]);
  b.add('box', '#1d1626', [sx - 0.06, 1.33, -1.36], [0.03, 0.1, 0.02]);
  b.add('box', '#1d1626', [sx - 0.06, 1.28, -1.32], [0.03, 0.02, 0.09]);
  let pop = 0;
  return {
    meshes: [dome, ...glints, beads],
    /** The bird just went in. */
    wobble() { pop = 1; },
    update(dt, t) {
      pop = Math.max(0, pop - dt * 1.4);
      const w = Math.sin(t * 2.3) * 0.02 + Math.sin(t * 18) * pop * 0.05;
      dome.position.set(mid, 0, 0);
      dome.scale.set(rx * (1 + w), ry * (1 - w), rz * (1 + w));
      film.uniforms.uTime.value = t;
      glints.forEach((g, k) => {
        const a = 0.9 + k * 0.32 + Math.sin(t * 0.8 + k) * 0.05, e = 0.75 - k * 0.12;
        g.position.set(mid - Math.cos(a) * rx * 0.75, Math.sin(e) * ry * 0.95, rz * 0.62 - k * 0.15);
        g.scale.set(0.24 - k * 0.06, 0.07, 0.05);
        g.rotation.set(0, 0.4, 0.7);
      });
    },
    dispose() { beads.dispose(); beads.material.dispose(); },
  };
}

/** Everything a ledge needs for these, or nothing. Parts that never move go into `b` with the ground. */
export function makeTwistGear(ledge, b) {
  const all = {};
  if (ledge.tide) all.tide = tide(ledge, b);
  if (ledge.bridge) all.bridge = bridge(ledge, b);
  if (ledge.cart) all.cart = cart(ledge, b);
  if (ledge.bubble) all.bubble = bubble(ledge, b);
  return all;
}

/* ---------- signs for the little twists ---------- */

function label(text, color, w = 256, h = 128, size = 92) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${size}px "Titan One", sans-serif`;
    g.lineWidth = size * 0.16; g.strokeStyle = '#3a1d5c'; g.lineJoin = 'round';
    g.strokeText(text, w / 2, h / 2 + 4, w - 10);
    g.fillStyle = color;
    g.fillText(text, w / 2, h / 2 + 4, w - 10);
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.load(`${size}px "Titan One"`).then(draw, () => {});
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
}

/**
 * The sign over a ×2 ledge, or the line and flag of an edge dare. `facing`: towards the play camera.
 * Returns { root, update(dt, t), win(), dispose() }.
 */
export function makeTwistSign(kind, ledge, facing) {
  const root = new THREE.Group(), parts = [];
  if (kind === 'double') {
    // A card hanging over the gold tip, at a prize's height: stop on gold and it flies to you with the double corn.
    // main.js sets `at` every frame ({ x, y }: over the tip, lifted above a prize if the ledge has one too).
    const mat = label('×2', '#ffe14d'), card = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65), mat);
    card.renderOrder = 4;
    root.add(card);
    parts.push(card);
    let taken = false;
    const sign = {
      root, card, at: null,
      update(dt, t) {
        if (taken) return;
        const x = sign.at?.x ?? ledge.edge - Math.min(0.24, (ledge.edge - ledge.gold) / 2), y = sign.at?.y ?? 1.24;
        card.position.set(x, y + 0.1 + Math.sin(t * 3) * 0.06, 0);
        card.lookAt(_o.position.copy(card.getWorldPosition(_o.position)).add(facing));
        card.scale.setScalar(1 + Math.sin(t * 6) * 0.05);
      },
      /** Taken: main.js flies the card over. */
      win() { taken = true; },
      dispose() { card.geometry.dispose(); mat.map.dispose(); mat.dispose(); },
    };
    return sign;
  }
  // The dare: a red line across the plank this far from the edge, and a flag saying how far.
  const cm = dareCm(ledge), at = ledge.edge0 - cm / CM_PER_UNIT;
  const db = new Builder();
  db.add('box', '#ef2f2a', [at, 0.006, 0], [0.035, 0.012, 1.9]);
  for (let k = 0; k < 6; k++) db.add('box', '#ffffff', [at, 0.008, -0.8 + k * 0.32], [0.037, 0.012, 0.12]);
  db.add('tube', '#ffffff', [ledge.edge0 - 0.04, 0.5, -1.0], [0.025, 1, 0.025]);
  const line = db.mesh();
  const mat = label(`${cm} cm`, '#ffffff', 256, 128, 78), flag = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.43), mat);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.5), new THREE.MeshBasicMaterial({ color: '#ef2f2a', side: THREE.DoubleSide }));
  flag.renderOrder = 4;
  root.add(line, cloth, flag);
  const egg = new THREE.Mesh(SHAPES.ball, new THREE.MeshLambertMaterial({ color: '#ffd23a', emissive: '#a86b00', emissiveIntensity: 0.4 }));
  egg.scale.set(0.18, 0.235, 0.18);
  root.add(egg);
  let taken = false;
  return {
    root, egg,
    update(dt, t) {
      const fx = ledge.edge0 + 0.42, wave = Math.sin(t * 5) * 0.06;
      cloth.position.set(fx, 0.78, -1.0); cloth.rotation.set(0, -0.35 + wave, wave * 0.5);
      flag.position.set(fx + 0.01, 0.78, -0.98); flag.rotation.copy(cloth.rotation);
      if (taken) return;
      egg.position.set(ledge.edge0 - 0.12, 1.15 + Math.sin(t * 3) * 0.06, 0);
      egg.rotation.y = t * 2;
    },
    /** It's yours: main.js flies the egg over. */
    win() { taken = true; },
    dispose() { line.geometry.dispose(); flag.geometry.dispose(); cloth.geometry.dispose(); cloth.material.dispose(); mat.map.dispose(); mat.dispose(); egg.material.dispose(); },
  };
}
