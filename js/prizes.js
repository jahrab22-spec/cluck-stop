// The things you can win: models for the prizes over the gold tip, the fox's trap and the jetpack.
// What they do is in main.js, and how often they turn up is in rules.js.
import { THREE, Builder } from './gfx.js';

/** A golden feather, standing up. */
function feather(b, x, z, turn) {
  b.add('ball', '#ffcf1f', [x, 0.12, z], [0.14, 0.36, 0.06], turn).add('ball', '#fff0a8', [x, 0.2, z], [0.055, 0.25, 0.075], turn).add('tube', '#d98a12', [x - Math.sin(turn[2]) * -0.3, -0.24, z], [0.026, 0.26, 0.026], turn);
}
const MODELS = {
  feathers(b) {
    feather(b, -0.13, 0.03, [0, 0, 0.42]);
    feather(b, 0.13, -0.03, [0, 0, -0.42]);
  },
  paint(b) {
    b.add('tube', '#5b7fd1', [0, -0.07, 0], [0.23, 0.36, 0.23]);
    b.add('tube', '#dfe8f5', [0, 0.11, 0], [0.255, 0.05, 0.255]);
    b.add('tube', '#ffcf1f', [0, 0.125, 0], [0.215, 0.05, 0.215]);
    for (const [a, h] of [[0.3, 0.2], [1.5, 0.13], [2.5, 0.24], [3.7, 0.15], [4.9, 0.22]]) b.add('ball', '#ffcf1f', [Math.cos(a) * 0.225, 0.1 - h / 2, Math.sin(a) * 0.225], [0.055, h * 0.62, 0.055]); // drips
    for (let k = 0; k < 7; k++) { const a = (k / 6) * Math.PI; b.add('ball', '#39405e', [Math.cos(a) * 0.25, 0.12 + Math.sin(a) * 0.22, 0], 0.03); }
    b.add('tube', '#e0567a', [0.1, 0.3, 0.02], [0.032, 0.36, 0.032], [0, 0, -0.5]); // brush handle
  },
  slow(b) {
    b.add('tube', '#ef2f2a', [0, -0.03, 0], [0.31, 0.13, 0.31], [Math.PI / 2, 0, 0]);
    b.add('tube', '#ffffff', [0, -0.03, 0], [0.245, 0.15, 0.245], [Math.PI / 2, 0, 0]);
    b.add('tube', '#ef2f2a', [0, 0.32, 0], [0.05, 0.12, 0.05]);
    b.add('box', '#39405e', [0, 0.4, 0], [0.19, 0.07, 0.1]);
    for (const z of [-0.085, 0.085]) {
      b.add('box', '#2a1a3a', [0, 0.05, z], [0.045, 0.2, 0.02]);
      b.add('box', '#2a1a3a', [0.06, -0.06, z], [0.15, 0.045, 0.02], [0, 0, -0.5]);
      b.add('tube', '#2a1a3a', [0, -0.03, z], [0.04, 0.02, 0.04], [Math.PI / 2, 0, 0]);
    }
  },
  popcorn(b) {
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832; b.add('box', k % 2 ? '#ffffff' : '#ef2f2a', [Math.cos(a) * 0.19, -0.12, Math.sin(a) * 0.19], [0.04, 0.38, 0.17], [0, -a, 0]); }
    b.add('tube', '#ffe9b8', [0, 0.05, 0], [0.2, 0.06, 0.2]);
    const pops = [[0, 0.17, 0, 0.13], [0.13, 0.13, 0.08, 0.1], [-0.13, 0.13, 0.05, 0.1], [0.05, 0.13, -0.14, 0.1], [-0.08, 0.13, -0.11, 0.09], [-0.03, 0.13, 0.15, 0.09], [0.07, 0.27, 0.04, 0.08], [-0.07, 0.26, -0.03, 0.08]];
    pops.forEach(([x, y, z, s], k) => b.add('blob', k % 3 === 1 ? '#ffe27a' : '#fffdf2', [x, y, z], [s, s * 0.9, s], [k, k * 2, 0]));
  },
  bone(b) {
    b.add('tube', '#ffffff', [0, 0, 0], [0.09, 0.42, 0.09], [0, 0, Math.PI / 2]);
    for (const x of [-0.23, 0.23]) for (const y of [-0.095, 0.095]) b.add('ball', '#ffffff', [x, y, 0], [0.125, 0.115, 0.115]);
    b.add('tube', '#ff5b96', [0, 0, 0], [0.105, 0.12, 0.105], [0, 0, Math.PI / 2]); // a ribbon round the middle
    for (const s of [-1, 1]) b.add('ball', '#ff5b96', [s * 0.09, 0.15, 0], [0.09, 0.055, 0.05], [0, 0, s * 0.5]);
  },
  jet(b) { pack(b, 1.2); flames(b, 1.2, 0); },
  /* Rush only: icy blue, so you can tell at a glance they are about the clock. */
  freeze(b) {
    b.add('tube', '#5cc4ff', [0, -0.03, 0], [0.31, 0.13, 0.31], [Math.PI / 2, 0, 0]);
    b.add('tube', '#eefaff', [0, -0.03, 0], [0.245, 0.15, 0.245], [Math.PI / 2, 0, 0]);
    b.add('tube', '#5cc4ff', [0, 0.32, 0], [0.05, 0.12, 0.05]);
    b.add('box', '#39405e', [0, 0.4, 0], [0.19, 0.07, 0.1]);
    for (const z of [-0.085, 0.085]) { // hands stuck at twelve
      b.add('box', '#2a1a3a', [0, 0.06, z], [0.045, 0.2, 0.02]);
      b.add('tube', '#2a1a3a', [0, -0.03, z], [0.04, 0.02, 0.04], [Math.PI / 2, 0, 0]);
    }
    for (const [x, h] of [[-0.2, 0.16], [-0.08, 0.24], [0.05, 0.13], [0.17, 0.2]]) b.add('spike', '#bfeaff', [x, -0.3 - h / 2, 0], [0.04, h, 0.04], [Math.PI, 0, 0]); // icicles
    for (const [x, y] of [[-0.27, 0.2], [0.27, 0.16], [0.2, -0.24]]) b.add('oct', '#dff6ff', [x, y, 0.05], [0.07, 0.07, 0.07], [0.6, 0.4, 0.8]);
  },
  hourglass(b) {
    for (const y of [-0.33, 0.33]) b.add('tube', '#a8673a', [0, y, 0], [0.26, 0.06, 0.26]);
    for (const a of [0.5, 2.6, 4.7]) b.add('tube', '#7a4524', [Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22], [0.025, 0.62, 0.025]);
    b.add('cone', '#dff2ff', [0, 0.15, 0], [0.2, 0.32, 0.2], [Math.PI, 0, 0]);
    b.add('cone', '#dff2ff', [0, -0.15, 0], [0.2, 0.32, 0.2]);
    b.add('cone', '#ffcf1f', [0, -0.2, 0], [0.15, 0.2, 0.15]); // sand
    b.add('cone', '#ffcf1f', [0, 0.1, 0], [0.09, 0.12, 0.09], [Math.PI, 0, 0]);
  },
  double(b) {
    for (const [x, y, s] of [[-0.12, 0.08, 0.8], [0.12, -0.06, 1]]) {
      b.add('tube', '#ffcf1f', [x, y, 0], [0.24 * s, 0.1, 0.24 * s], [Math.PI / 2, 0, 0]);
      b.add('tube', '#ffffff', [x, y, 0.01], [0.19 * s, 0.11, 0.19 * s], [Math.PI / 2, 0, 0]);
      b.add('tube', '#ffcf1f', [x, y + 0.27 * s, 0], [0.04, 0.1, 0.04]);
      b.add('box', '#2a1a3a', [x, y + 0.05 * s, 0.07], [0.035, 0.13 * s, 0.02]);
      b.add('box', '#2a1a3a', [x + 0.05 * s, y, 0.07], [0.11 * s, 0.035, 0.02]);
    }
  },
};
function pack(b, k) {
  b.add('box', '#ffcf1f', [0, 0.02 * k, 0], [0.09 * k, 0.16 * k, 0.3 * k]);
  for (const z of [-0.14 * k, 0.14 * k]) {
    b.add('tube', '#ef2f2a', [0, 0, z], [0.115 * k, 0.34 * k, 0.115 * k]);
    b.add('tube', '#ffffff', [0, 0.05 * k, z], [0.12 * k, 0.07 * k, 0.12 * k]);
    b.add('ball', '#ef2f2a', [0, 0.17 * k, z], [0.115 * k, 0.12 * k, 0.115 * k]);
    b.add('tube', '#39405e', [0, -0.2 * k, z], [0.085 * k, 0.09 * k, 0.085 * k]);
  }
}
function flames(b, k, y) {
  for (const z of [-0.14 * k, 0.14 * k]) {
    b.add('cone', '#ff7a1a', [0, y - 0.33 * k, z], [0.085 * k, 0.24 * k, 0.085 * k], [Math.PI, 0, 0]);
    b.add('cone', '#ffe36b', [0, y - 0.29 * k, z], [0.05 * k, 0.16 * k, 0.05 * k], [Math.PI, 0, 0]);
  }
}

const hoop = new THREE.TorusGeometry(0.5, 0.05, 8, 30);
const pane = new THREE.CircleGeometry(0.48, 30);
const gold = new THREE.MeshBasicMaterial({ color: '#ffcf1f' });
const rare = new THREE.MeshBasicMaterial({ color: '#ff4fa0' });
const ice = new THREE.MeshBasicMaterial({ color: '#5cc4ff' });
const CLOCKS = ['freeze', 'hourglass', 'double'];
const glass = new THREE.MeshBasicMaterial({ color: '#2a1a3a', transparent: true, opacity: 0.34, depthWrite: false });

/** A prize spinning inside a hoop that faces the play camera, so it looks the same size and shape from the start of every ledge. */
export function makePrize(kind, facing) {
  const root = new THREE.Group(), face = new THREE.Group(), tilt = new THREE.Group();
  const b = new Builder();
  MODELS[kind](b);
  const item = b.mesh();
  const ring = new THREE.Mesh(hoop, kind === 'jet' ? rare : CLOCKS.includes(kind) ? ice : gold), back = new THREE.Mesh(pane, glass);
  ring.castShadow = true;
  back.position.z = -0.06;
  face.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), facing);
  face.add(ring, back);
  tilt.rotation.set(-0.55, Math.atan2(facing.x, facing.z), 0, 'YXZ'); // leaning back to look up at you
  tilt.add(item);
  root.add(face, tilt);
  root.scale.setScalar(1.12);
  return {
    kind, root, item,
    update(t) {
      item.rotation.set(0, Math.sin(t * 2.1) * 0.75, Math.sin(t * 2.7) * 0.1); // rocks rather than spins, so flat things never go edge-on
      ring.scale.setScalar(1 + Math.sin(t * 5) * 0.045);
    },
    /** Out of its hoop, on its way to you. */
    free() { face.visible = false; },
    dispose() { root.removeFromParent(); item.geometry.dispose(); },
  };
}

/* ---------- the fox's trap ---------- */

const zone = new THREE.PlaneGeometry(1, 1.95).rotateX(-Math.PI / 2);
const zoneInk = new THREE.MeshBasicMaterial({ color: '#ff5a1f', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
/** Corn on a mousetrap at the start of the plank. The painted strip is exactly how far the fox can reach. */
export function makeTrap() {
  const root = new THREE.Group(), side = new THREE.Group();
  const base = new Builder().add('box', '#e8b877', [0, 0.03, 0], [0.4, 0.06, 0.62]).add('box', '#c98f4c', [0, 0.062, 0], [0.34, 0.006, 0.56]).add('tube', '#7d8aa0', [0, 0.1, 0], [0.045, 0.6, 0.045], [Math.PI / 2, 0, 0]).mesh();
  const heap = new Builder();
  for (const [x, y, z, a] of [[0.14, 0.13, -0.09, 0.3], [0.14, 0.13, 0.1, -0.25], [0.15, 0.24, 0, 0.05]]) {
    heap.add('ball', '#ffcf1f', [x, y, z], [0.075, 0.085, 0.17], [0, a, 0]).add('ball', '#ffe36b', [x, y + 0.035, z], [0.05, 0.06, 0.13], [0, a, 0]);
    heap.add('ball', '#58bf3f', [x + Math.sin(a) * 0.15, y - 0.01, z + 0.15], [0.06, 0.05, 0.08], [0, a, 0]);
  }
  const corn = heap.mesh();
  // The spring arm, cocked back away from the corn.
  const jaw = new Builder();
  for (const z of [-0.25, 0.25]) jaw.add('box', '#dfe6ef', [0.15, 0, z], [0.3, 0.035, 0.035]);
  jaw.add('box', '#dfe6ef', [0.3, 0, 0], [0.035, 0.035, 0.53]);
  const arm = jaw.mesh();
  arm.position.y = 0.1;
  arm.rotation.z = Math.PI - 0.18;
  const strip = new THREE.Mesh(zone, zoneInk);
  strip.position.y = 0.012;
  side.add(base, corn, arm);
  side.position.z = 0.6; // to one side, so you don't run through it
  root.add(side, strip);
  let shut = 0;
  const self = {
    root, corn, taken: false, // once taken, the corn is on its way to you
    snap() { shut = Math.max(shut, 0.001); },
    /** `reach`: how far onto the plank the fox can get right now. */
    update(dt, t, reach) {
      strip.scale.x = Math.max(0.01, reach);
      strip.position.x = reach / 2;
      strip.visible = !shut;
      side.position.x = Math.max(0.2, reach / 2);
      if (!self.taken) corn.position.y = 0.012 + Math.sin(t * 5) * 0.012;
      if (shut) { shut = Math.min(1, shut + dt * 11); arm.rotation.z = (Math.PI - 0.18) * (1 - shut); }
    },
    dispose() { root.removeFromParent(); for (const m of [base, corn, arm]) m.geometry.dispose(); },
  };
  return self;
}

/** The pack you wear while flying. */
export function makePack() {
  const b = new Builder();
  pack(b, 1.25);
  const m = b.mesh();
  m.position.set(-0.4, 0.86, 0);
  m.rotation.z = 0.35;
  return m;
}

/* ---------- power-ups: bubbles on the run-up (powerups.js), and what they put on the plank ---------- */

/** The thing inside each bubble. Big, simple shapes, so you can tell them apart at a glance from the start of the ledge. */
const POWER_MODELS = {
  eye(b) { // a big cartoon eye
    b.add('ball', '#ffffff', [0, 0, 0], [0.27, 0.22, 0.12]);
    b.add('ball', '#22c9a6', [0, 0, 0.07], [0.13, 0.13, 0.07]);
    b.add('ball', '#14202a', [0, 0, 0.11], [0.065, 0.065, 0.04]);
    b.add('ball', '#ffffff', [0.035, 0.04, 0.14], [0.025, 0.025, 0.015]);
    b.add('box', '#2a1a3a', [0, 0.25, 0.02], [0.3, 0.05, 0.05], [0, 0, 0.12]); // a determined brow
  },
  anchor(b) {
    const ink = '#4a5a78', steel = '#9fb2d4';
    b.add('tube', steel, [0, 0.02, 0], [0.045, 0.5, 0.045]);
    b.add('box', ink, [0, 0.19, 0], [0.26, 0.05, 0.06]); // the stock
    b.add('tube', steel, [0, 0.31, 0], [0.075, 0.03, 0.075], [Math.PI / 2, 0, 0]); // the ring
    b.add('tube', steel, [0, -0.2, 0], [0.04, 0.42, 0.04], [0, 0, Math.PI / 2]); // the arms
    for (const s of [-1, 1]) {
      b.add('tube', steel, [s * 0.19, -0.15, 0], [0.04, 0.12, 0.04], [0, 0, s * -0.4]);
      b.add('cone', ink, [s * 0.22, -0.07, 0], [0.07, 0.12, 0.05], [0, 0, s * -0.35]); // flukes
    }
  },
  bumper(b) { // a striped pinball bumper on two springs
    for (let k = 0; k < 5; k++) b.add('tube', k % 2 ? '#ffffff' : '#ff5a4f', [-0.24 + k * 0.12, 0.08, 0], [0.09, 0.12, 0.09], [0, 0, Math.PI / 2]);
    for (const x of [-0.16, 0.16]) for (let k = 0; k < 3; k++) b.add('tube', '#c9d1de', [x, -0.06 - k * 0.07, 0], [0.06, 0.025, 0.06]);
    b.add('box', '#39405e', [0, -0.27, 0], [0.48, 0.05, 0.12]);
  },
  twin(b) { // two gold coins
    for (const [x, y, s] of [[-0.12, 0.07, 0.85], [0.12, -0.06, 1]]) {
      b.add('tube', '#ffcf1f', [x, y, 0], [0.19 * s, 0.06, 0.19 * s], [Math.PI / 2, 0, 0]);
      b.add('tube', '#fff0a8', [x, y, 0.01], [0.13 * s, 0.065, 0.13 * s], [Math.PI / 2, 0, 0]);
      b.add('box', '#e0a000', [x, y, 0.045], [0.04 * s, 0.13 * s, 0.01]);
    }
  },
  double(b) { // Double jumps: a pink badge that says ×2
    b.add('tube', '#f0479b', [0, 0, -0.02], [0.27, 0.06, 0.27], [Math.PI / 2, 0, 0]);
    b.add('tube', '#ffd1e8', [0, 0, -0.005], [0.22, 0.062, 0.22], [Math.PI / 2, 0, 0]);
    const w = '#2a1a3a', z = 0.04, t = 0.045;
    for (const a of [0.785, -0.785]) b.add('box', w, [-0.1, -0.01, z], [0.15, t, 0.03], [0, 0, a]); // the ×
    for (const [x, y, sx, sy] of [[0.09, 0.09, 0.12, t], [0.135, 0.045, t, 0.1], [0.09, 0, 0.12, t], [0.045, -0.045, t, 0.1], [0.09, -0.09, 0.12, t]]) b.add('box', w, [x, y, z], [sx, sy, 0.03]); // the 2
  },
  socks(b) { // Springy socks: a striped sock on a spring
    const k = 1.45, at = (x, y) => [x * k, y * k, 0], sz = (x, y, z) => [x * k, y * k, z * k];
    b.add('tube', '#35c46a', at(-0.05, 0.1), sz(0.13, 0.3, 0.13)); // the leg
    b.add('ball', '#35c46a', at(0.05, -0.06), sz(0.2, 0.1, 0.12)); // the foot
    for (const y of [0.05, 0.13, 0.21]) b.add('tube', '#ffffff', at(-0.05, y), sz(0.135, 0.035, 0.135));
    b.add('tube', '#eafff0', at(-0.05, 0.26), sz(0.15, 0.04, 0.15)); // the cuff
    for (let n = 0; n < 3; n++) b.add('tube', '#c9d1de', at(0.04, -0.17 - n * 0.055), sz(0.09 - n * 0.006, 0.022, 0.09 - n * 0.006)); // the spring
  },
  boots(b) { // Sticky boots: a brown boot with studs under it
    const k = 1.3, at = (x, y, z = 0) => [x * k, y * k, z * k], sz = (x, y, z) => [x * k, y * k, z * k];
    b.add('box', '#c07a3a', at(-0.06, 0.08), sz(0.17, 0.3, 0.15)); // the shaft
    b.add('box', '#e0a060', at(-0.06, 0.24), sz(0.2, 0.05, 0.17)); // the cuff
    b.add('box', '#c07a3a', at(0.05, -0.1), sz(0.34, 0.13, 0.16)); // the foot
    b.add('box', '#4a2e1a', at(0.05, -0.18), sz(0.37, 0.04, 0.17)); // the sole
    for (const x of [-0.08, 0.04, 0.16]) b.add('cone', '#4a2e1a', at(x, -0.225), sz(0.04, 0.05, 0.04), [Math.PI, 0, 0]); // studs
    b.add('box', '#ffe0b0', at(0.02, -0.06, 0.085), sz(0.1, 0.02, 0.01)); // laces
  },
  rain(b) { // Corn rain: a little cloud raining corn
    const k = 1.35;
    for (const [x, y, r] of [[-0.13, 0.12, 0.12], [0.02, 0.17, 0.15], [0.15, 0.11, 0.11], [0.02, 0.08, 0.13]]) b.add('ball', '#cfdcf5', [x * k, y * k, 0], [r * k, r * 0.85 * k, r * 0.8 * k]);
    for (const [x, y] of [[-0.14, -0.08], [0.0, -0.13], [0.13, -0.06], [-0.07, -0.24], [0.08, -0.22]]) b.add('ball', '#ffcf1f', [x * k, y * k, 0.03], [0.06 * k, 0.08 * k, 0.05 * k]);
  },
  mystery(b) { // a speckled egg
    b.add('ball', '#c9a8ff', [0, 0, 0], [0.2, 0.27, 0.2]);
    for (const [x, y, z, c] of [[0.1, 0.12, 0.13, '#ff7fbf'], [-0.12, 0.02, 0.13, '#ffe36b'], [0.05, -0.12, 0.16, '#6be0ff'], [-0.03, 0.2, 0.09, '#ffe36b'], [0.15, -0.04, 0.09, '#6be0ff'], [-0.1, -0.15, 0.1, '#ff7fbf']]) b.add('ball', c, [x, y, z], [0.045, 0.045, 0.03]);
  },
};
const orbBall = new THREE.SphereGeometry(0.46, 24, 16);
const orbRim = new THREE.TorusGeometry(0.46, 0.028, 8, 36);
const shine = new THREE.SphereGeometry(0.07, 10, 8);
const white = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 });
/** A power-up's bubble: see-through, in its own colour, with the thing itself turning inside. Faces the play camera like a prize. */
export function makeOrb(kind, facing, color) {
  const root = new THREE.Group(), face = new THREE.Group(), tilt = new THREE.Group();
  const b = new Builder();
  POWER_MODELS[kind](b);
  const item = b.mesh();
  const glass = new THREE.Mesh(orbBall, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false }));
  const rim = new THREE.Mesh(orbRim, new THREE.MeshBasicMaterial({ color }));
  const dot = new THREE.Mesh(shine, white);
  dot.position.set(-0.2, 0.22, 0.3);
  face.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), facing);
  face.add(rim, dot);
  tilt.rotation.set(-0.45, Math.atan2(facing.x, facing.z), 0, 'YXZ');
  tilt.add(item);
  root.add(glass, face, tilt);
  root.scale.setScalar(1.2);
  return {
    kind, root, item,
    update(t) {
      item.rotation.set(0, Math.sin(t * 2.3) * 0.7, Math.sin(t * 2.9) * 0.12);
      glass.scale.setScalar(1 + Math.sin(t * 4.2) * 0.04);
      rim.scale.setScalar(1 + Math.sin(t * 4.2) * 0.04);
    },
    /** Popped: the bubble goes, the thing flies to you. */
    pop() { glass.visible = face.visible = false; },
    dispose() { root.removeFromParent(); item.geometry.dispose(); glass.material.dispose(); rim.material.dispose(); },
  };
}

/**
 * Hawk eye: a gold strip across the run-up, where letting go stops you on gold. Length 1 (scale it), laid flat, with a
 * teal rim so it never reads as part of the plank. `focus`: time is slowed right now, let go: it glows and breathes.
 */
export function makeEyeStrip(width = 1.66) {
  const root = new THREE.Group();
  const gold = new THREE.Mesh(new THREE.BoxGeometry(1, 0.02, width), new THREE.MeshBasicMaterial({ color: '#ffcf1f', transparent: true, opacity: 0.92 }));
  const rim = new THREE.Mesh(new THREE.BoxGeometry(1, 0.012, width + 0.12), new THREE.MeshBasicMaterial({ color: '#22c9a6' }));
  const ends = [-0.5, 0.5].map((x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, width + 0.12), new THREE.MeshBasicMaterial({ color: '#ffffff' })); m.position.x = x; return m; });
  rim.position.y = -0.004;
  const bar = new THREE.Group(); // scaled to the strip's length; the white ends keep their width
  bar.add(rim, gold);
  const posts = new Builder(); // a gold post with a flag each side, so the strip can be seen from the start of the ledge
  for (const s of [-1, 1]) {
    posts.add('tube', '#ffcf1f', [0, 0.3, s * (width / 2 + 0.08)], [0.05, 0.6, 0.05]);
    posts.add('box', '#ffcf1f', [0.13, 0.52, s * (width / 2 + 0.08)], [0.24, 0.15, 0.02]);
    posts.add('ball', '#22c9a6', [0, 0.62, s * (width / 2 + 0.08)], 0.06);
  }
  const flags = posts.mesh();
  root.add(bar, ...ends, flags);
  root.renderOrder = 3;
  return {
    root,
    /** From a to b along the ground (x), sloping by `tilt` radians. */
    place(len, tilt = 0) { bar.scale.x = Math.max(0.2, len); ends[0].position.x = -bar.scale.x / 2; ends[1].position.x = bar.scale.x / 2; root.rotation.z = tilt; },
    update(t, focus) {
      gold.material.color.setHSL(0.13, 1, focus ? 0.6 + Math.sin(t * 14) * 0.08 : 0.55 + Math.sin(t * 5) * 0.04);
      for (const e of ends) e.scale.y = focus ? 1.6 : 1;
      flags.scale.y = focus ? 1.15 + Math.sin(t * 14) * 0.06 : 1;
    },
    dispose() { root.removeFromParent(); flags.geometry.dispose(); for (const m of [gold, rim, ...ends]) { m.geometry.dispose(); m.material.dispose(); } },
  };
}

/**
 * Springy socks: a green springboard past the edge, as far out as a stop still springs you back (SOCK_REACH). See-through,
 * so the drop still shows. It squashes when it throws you back.
 */
export function makeSockPad(reach, width = 1.5) {
  const root = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.BoxGeometry(reach, 0.03, width), new THREE.MeshBasicMaterial({ color: '#35c46a', transparent: true, opacity: 0.55, depthWrite: false }));
  pad.position.x = reach / 2;
  const coils = new Builder();
  for (const z of [-width * 0.35, width * 0.35]) for (let k = 0; k < 4; k++) coils.add('tube', '#c9d1de', [reach * 0.6, -0.06 - k * 0.07, z], [0.07, 0.025, 0.07]);
  const springs = coils.mesh();
  const lip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, width), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  lip.position.x = reach;
  root.add(pad, springs, lip);
  let wob = 0;
  return {
    root,
    hit() { wob = 1; },
    update(dt, t) {
      wob = Math.max(0, wob - dt * 1.8);
      const k = Math.sin(t * 30) * wob;
      pad.position.y = -0.05 * wob + k * 0.03;
      lip.position.y = pad.position.y;
      springs.scale.y = 1 - 0.35 * wob + k * 0.12;
      pad.material.opacity = 0.5 + Math.sin(t * 4) * 0.08;
    },
    dispose() { root.removeFromParent(); pad.geometry.dispose(); pad.material.dispose(); springs.geometry.dispose(); lip.geometry.dispose(); lip.material.dispose(); },
  };
}

/** The bumper: a striped rail on springs just past the edge of the plank. It squashes and wobbles when it bounces you. */
export function makeRail(width = 1.7) {
  const root = new THREE.Group(), rail = new Builder();
  const n = 9;
  for (let k = 0; k < n; k++) rail.add('tube', k % 2 ? '#ffffff' : '#ff5a4f', [0, 0, -width / 2 + (k + 0.5) * (width / n)], [0.085, width / n, 0.085], [Math.PI / 2, 0, 0]);
  for (const z of [-width / 2, width / 2]) rail.add('ball', '#ff5a4f', [0, 0, z], 0.1);
  const bar = rail.mesh(), legs = new Builder();
  for (const z of [-width * 0.36, width * 0.36]) for (let k = 0; k < 3; k++) legs.add('tube', '#c9d1de', [0, 0.05 + k * 0.07, z], [0.05, 0.03, 0.05]);
  const springs = legs.mesh();
  bar.position.y = 0.28;
  root.add(bar, springs);
  let wob = 0;
  return {
    root,
    hit() { wob = 1; },
    update(dt, t) {
      wob = Math.max(0, wob - dt * 1.6);
      const k = Math.sin(t * 34) * wob;
      bar.position.x = -0.12 * wob + k * 0.04;
      bar.scale.set(1 + 0.4 * wob, 1, 1);
      springs.scale.y = 1 - 0.3 * wob + k * 0.1;
    },
    dispose() { root.removeFromParent(); bar.geometry.dispose(); springs.geometry.dispose(); },
  };
}

/** Twin gold: a second gold patch laid over the boards, exactly as long as it counts. */
export function makeTwinPatch(length, width = 1.66) {
  const root = new THREE.Group();
  const gold = new THREE.Mesh(new THREE.BoxGeometry(length, 0.02, width), new THREE.MeshBasicMaterial({ color: '#ffcf1f' }));
  const edge = new THREE.Mesh(new THREE.BoxGeometry(length + 0.06, 0.012, width + 0.06), new THREE.MeshBasicMaterial({ color: '#d97a00' })); // an outline, so it never reads as part of the tip
  edge.position.y = -0.004;
  root.add(edge, gold);
  return {
    root,
    update(t) { gold.material.color.setHSL(0.13, 1, 0.56 + Math.sin(t * 5) * 0.06); },
    dispose() { root.removeFromParent(); gold.geometry.dispose(); edge.geometry.dispose(); gold.material.dispose(); edge.material.dispose(); },
  };
}

/** The anchor that drops behind you and digs into the boards. */
export function makeAnchor() {
  const b = new Builder();
  POWER_MODELS.anchor(b);
  const m = b.mesh();
  m.scale.setScalar(1.7);
  return m;
}
/** Just the thing inside a bubble, for flying to the bird and for hatching out of an egg. */
export function makePowerItem(kind) {
  const b = new Builder();
  POWER_MODELS[kind](b);
  return b.mesh();
}
