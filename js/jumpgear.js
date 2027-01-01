// How the jumps look (v seeds, and the course maker): a big fan blowing up out of a hole, a pinball flipper, a bounce castle.
// Models and movement only. How they play is in physics.js (ledge.fan, ledge.flipper, ledge.castle); how they are built is
// in tricks.js. trickgear.js adds them to a ledge beside the cannon and the rope swing.
import { THREE, Builder, SHAPES, paintInstanced } from './gfx.js';
import { runPath, stopPoint, judge, FAN, FLIPPER, FLIP_TOP, fanRise, flipX, CASTLE_H } from './physics.js';

const _o = new THREE.Object3D(), _c = new THREE.Color();
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const put = (m, k, x, y, z, sx, sy, sz, rz = 0) => {
  _o.position.set(x, y, z); _o.rotation.set(0, 0, rz); _o.scale.set(sx, sy, sz); _o.updateMatrix();
  m.setMatrixAt(k, _o.matrix);
};
const boxes = (n) => { const m = new THREE.InstancedMesh(SHAPES.box, paintInstanced, n); m.frustumCulled = false; for (let k = 0; k < n; k++) m.setColorAt(k, _c.set('#ffffff')); return m; };
/** What letting go at tick n gives: '' (short, or the hole), 'safe', 'gold' or 'over' (too much). As trickgear.js. */
const SHADE = { gold: '#ffcf1f', safe: '#5fd63c', over: '#ff4b3e', '': '#c4cce4' };
function kindAt(ledge, path, n) {
  const s = stopPoint(ledge, path, n), v = judge(ledge, s);
  return v === 'perfect' ? 'gold' : v === 'safe' ? (ledge.gap && s < ledge.gap.a + 0.01 ? '' : 'safe') : v === 'fall' && s > ledge.edge ? 'over' : '';
}
/** Gold arrows on the lip, pointing at the thing: keep running, holding. */
function arrows(b, x, y) {
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) b.add('box', k ? '#ffffff' : '#ffcf1f', [x - 0.45 - k * 0.5, y + 0.012, s * 0.2], [0.46, 0.014, 0.13], [0, s * 0.72, 0]);
}

/* ---------- the fan lift ---------- */

const POLE = 16;
/**
 * A big fan down in the hole, its blades spinning, with streaks of wind rising over it. Beside it a striped pole shows how
 * high it lifts you and what letting go at each height gives: green lands on the plank, gold is the gold, red is too far.
 */
function fan(ledge, b, y) {
  const f = ledge.fan, reach = f.drift * f.fill / 480, cx = f.a + Math.max(0.5, reach * 0.55), deep = -1.15;
  arrows(b, f.a, y(f.a - 0.5));
  // The housing: a wide drum down in the hole, a rim, a grille across it.
  b.add('tube', '#39405e', [cx, deep - 0.45, 0], [1.05, 0.9, 1.05]);
  b.add('tube', '#e8eef8', [cx, deep, 0], [1.12, 0.1, 1.12]);
  for (let k = -3; k <= 3; k++) b.add('box', '#c4cce4', [cx + k * 0.3, deep + 0.06, 0], [0.03, 0.03, 2.1 * Math.sqrt(1 - (k / 3.6) ** 2)]);
  for (const z of [-1.15, 1.15]) b.add('box', '#2a2150', [cx, deep / 2 - 0.2, z], [0.18, -deep + 0.7, 0.18]); // its legs up to the plank
  // The pole, at the far side of the lane, with a band for each height.
  const px = f.a + 0.2, pz = -1.05, top = f.top + 0.35;
  b.add('box', '#2a2150', [px, top / 2, pz], [0.16, top, 0.3]);
  b.add('ball', '#4fb8e8', [px, top + 0.12, pz], 0.14);
  const blades = new Builder();
  for (let k = 0; k < 4; k++) blades.add('box', k % 2 ? '#4fb8e8' : '#ffffff', [0, 0, 0], [1.9, 0.05, 0.32], [0.25, (k * Math.PI) / 4, 0]);
  blades.add('tube', '#ffcf1f', [0, 0.03, 0], [0.2, 0.1, 0.2]);
  const spin = blades.mesh();
  spin.position.set(cx, deep - 0.08, 0);
  const STREAKS = 14, wind = boxes(STREAKS + POLE + 1);
  for (let q = 0; q < STREAKS; q++) wind.setColorAt(q, _c.set('#ffffff'));
  let kinds = [], lifted = -1, t0 = 0;
  const paint = (path) => {
    const n0 = path.air.indexOf(FAN);
    kinds = Array.from({ length: POLE }, (_, q) => (n0 < 0 ? '' : kindAt(ledge, path, Math.round(n0 + ((q + 0.5) / POLE) * f.fill))));
  };
  paint(runPath(ledge, f.a + 30));
  return {
    meshes: [spin, wind],
    paint,
    /** How far up the fan has you, 0 to 1, every frame while it does (or null). */
    lift(k) { lifted = k ?? -1; },
    reset() { lifted = -1; },
    update(dt, t) {
      t0 += dt * (lifted >= 0 ? 16 : 9);
      spin.rotation.y = t0;
      for (let q = 0; q < STREAKS; q++) { // wind rising out of it, faster while it holds you
        const ph = (q * 0.37 + t * (lifted >= 0 ? 0.9 : 0.55)) % 1, x = cx + ((q * 0.61) % 1 - 0.5) * 1.5, z = ((q * 0.43) % 1 - 0.5) * 1.4;
        put(wind, q, x, deep + 0.2 + ph * (f.top + 1.4), z, 0.045, 0.4 + 0.2 * Math.sin(q), 0.045);
      }
      for (let q = 0; q < POLE; q++) { // the bands, each at the height letting go there would be
        const h = fanRise(f, ((q + 0.5) / POLE) * f.fill), kind = kinds[q], on = lifted >= 0 && q <= Math.floor(lifted * POLE);
        put(wind, STREAKS + q, px + 0.09, Math.max(0.05, h), pz + 0.03, 0.05, 0.13, 0.42 * (on ? 1.15 : 0.85));
        if (kind === 'gold' && !on) wind.setColorAt(STREAKS + q, _c.set(SHADE.gold).lerp(new THREE.Color('#ffffff'), 0.35 + 0.35 * Math.sin(t * 8)));
        else wind.setColorAt(STREAKS + q, _c.set(SHADE[kind]).multiplyScalar(on ? 1 : 0.7));
      }
      const k = Math.max(0, lifted); // the pointer: where you are
      put(wind, STREAKS + POLE, px + 0.12, fanRise(f, k * f.fill) + 0.02, pz + 0.3, 0.2, 0.08, 0.08, 0);
      wind.setColorAt(STREAKS + POLE, _c.set(lifted >= 0 ? '#ffffff' : '#39405e'));
      wind.instanceMatrix.needsUpdate = wind.instanceColor.needsUpdate = true;
    },
  };
}

/* ---------- the flipper ---------- */

const LIGHTS = 9;
/**
 * A pinball flipper on a post at the end of the lip, sloping down over the hole, with lights along it (what letting go there
 * gives) and two bumpers either side that light up. When it flips it swings up and back down.
 */
function flipper(ledge, b, y) {
  const f = ledge.flipper, tilt = Math.atan2(FLIP_TOP, f.len);
  arrows(b, f.a, y(f.a - 0.5));
  b.add('box', '#39405e', [f.a, FLIP_TOP / 2 - 0.5, 0], [0.3, FLIP_TOP + 1, 0.3]); // its post, down into the hole
  b.add('tube', '#e8eef8', [f.a, FLIP_TOP - 0.02, 0], [0.24, 0.12, 0.24]);
  // Bumpers either side of the hole, on posts: mushroom caps with a lit ring.
  const bx = f.a + f.len * 0.7, bumps = [];
  for (const z of [-1.15, 1.15]) {
    b.add('box', '#2a2150', [bx, -0.6, z], [0.12, 1.5, 0.12]);
    b.add('tube', '#e8eef8', [bx, 0.2, z], [0.32, 0.12, 0.32]);
    const cap = new Builder();
    cap.add('tube', '#e84f9a', [0, 0, 0], [0.3, 0.2, 0.3]);
    cap.add('ball', '#ffffff', [0, 0.1, 0], [0.22, 0.08, 0.22]);
    const m = cap.mesh(); m.position.set(bx, 0.36, z); bumps.push(m);
  }
  // The bat: a unit along +x from its pivot, tapered, so it can turn about the pivot.
  const bat = new Builder(), L0 = f.len + 0.12;
  bat.add('ball', '#e84f9a', [0, 0, 0], [0.2, 0.14, 0.34]);
  bat.add('box', '#e84f9a', [L0 / 2, -0.02, 0], [L0, 0.12, 0.5]);
  bat.add('box', '#ffffff', [L0 / 2, 0.045, 0.27], [L0, 0.04, 0.04]);
  bat.add('box', '#ffffff', [L0 / 2, 0.045, -0.27], [L0, 0.04, 0.04]);
  bat.add('ball', '#e84f9a', [L0, -0.02, 0], [0.1, 0.07, 0.22]);
  const arm = bat.mesh();
  arm.position.set(f.a, FLIP_TOP, 0);
  arm.rotation.z = -tilt;
  const lights = boxes(LIGHTS);
  let kinds = [], kick = 0, rolled = -1;
  const paint = (path) => {
    const n0 = path.air.indexOf(FLIPPER);
    // each light sits where you would be, rolling, and says what letting go there gives
    kinds = Array.from({ length: LIGHTS }, (_, q) => (n0 < 0 ? '' : kindAt(ledge, path, Math.round(n0 + Math.sqrt((q + 0.5) / LIGHTS) * f.fill))));
  };
  paint(runPath(ledge, f.a + 30));
  return {
    meshes: [arm, lights, ...bumps],
    paint,
    /** Where the ball is on it, every frame while it rolls (or null). */
    roll(s) { rolled = s ?? -1; },
    /** It flipped. */
    flip() { kick = 1; rolled = -1; },
    reset() { kick = 0; rolled = -1; },
    update(dt, t) {
      kick = Math.max(0, kick - dt * 2.6);
      const up = kick > 0.75 ? (1 - kick) / 0.25 : kick / 0.75; // snaps up, eases back down
      arm.rotation.z = -tilt + up * (tilt + 0.55);
      for (const m of bumps) { const lit = rolled >= 0 || kick > 0; m.scale.setScalar(lit ? 1 + 0.08 * Math.sin(t * 24) : 1); }
      for (let q = 0; q < LIGHTS; q++) {
        const k = (q + 0.5) / LIGHTS, x = f.len * k, c = Math.cos(arm.rotation.z), s = Math.sin(arm.rotation.z);
        const on = rolled >= 0 && rolled >= f.a + x, kind = kinds[q];
        put(lights, q, f.a + x * c - 0.0, FLIP_TOP + x * s + 0.05, 0, 0.09, 0.03, on ? 0.34 : 0.26, arm.rotation.z);
        if (kind === 'gold' && !on) lights.setColorAt(q, _c.set(SHADE.gold).lerp(new THREE.Color('#ffffff'), 0.35 + 0.35 * Math.sin(t * 8)));
        else lights.setColorAt(q, _c.set(SHADE[kind]).multiplyScalar(on ? 1.1 : 0.75));
      }
      lights.instanceMatrix.needsUpdate = lights.instanceColor.needsUpdate = true;
    },
  };
}
/** Where the ball is along the flipper after n ticks on it (for tests and the picture). */
export const flipperBall = (f, n) => flipX(f, n);

/* ---------- the bounce castle ---------- */

const WALLS = ['#ff5c5c', '#ffcf1f', '#4fb8e8', '#5fd63c'];
/**
 * An inflatable castle: a big cushion at the end of the lip, with turrets at its corners, and puffy cushions on posts over the
 * hole. Each one squashes as you bounce off it.
 */
function castle(ledge, b, y) {
  const c = ledge.castle, tops = [];
  arrows(b, c.q[0], y(c.q[0] - 0.5));
  c.pads.forEach(([a, e], k) => {
    const mid = (a + e) / 2, w = e - a;
    if (k) b.add('box', '#2a2150', [mid, -0.75, 0], [0.16, 1.5, 0.16]); // a post up out of the hole
    const m = new Builder(), col = WALLS[k % WALLS.length];
    // puffy: it stands up off the plank, so your toes sink into it
    m.add('box', col, [0, 0.02, 0], [w, 0.3, 1.5]);
    m.add('box', '#ffffff', [0, 0.175, 0], [w * 0.86, 0.02, 1.3]);
    for (const x of [-w / 2, w / 2]) m.add('tube', col, [x, 0.02, 0], [0.08, 1.5, 0.08], [Math.PI / 2, 0, 0]); // rounded ends
    for (const z of [-0.62, 0.62]) for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) { // turrets
      m.add('tube', WALLS[(k + 1) % WALLS.length], [x, 0.38, z], [0.09, 0.62, 0.09]);
      m.add('cone', '#ff5c5c', [x, 0.78, z], [0.11, 0.2, 0.11]);
    }
    for (const z of [-0.66, 0.66]) m.add('box', col, [0, 0.3, z], [w, 0.26, 0.1]); // low walls either side
    const mesh = m.mesh();
    mesh.position.set(mid, 0, 0);
    tops.push({ mesh, at: mid, squash: 0 });
  });
  const tall = new Builder(); // a flag over the last cushion, where the last bounce starts
  tall.add('tube', '#ffffff', [0, 0.55, -0.62], [0.02, 0.6, 0.02]);
  tall.add('box', '#ffcf1f', [0.14, 0.75, -0.62], [0.26, 0.16, 0.02]);
  const flag = tall.mesh();
  flag.position.set(c.q.at(-1), 0.25, 0);
  return {
    meshes: [...tops.map((q) => q.mesh), flag],
    /** Bounced off the cushion nearest s. */
    bounce(s) { const q = tops.reduce((a, q) => (Math.abs(q.at - s) < Math.abs(a.at - s) ? q : a), tops[0]); q.squash = 1; },
    reset() { for (const q of tops) q.squash = 0; },
    update(dt, t) {
      for (const q of tops) {
        q.squash = Math.max(0, q.squash - dt * 3.5);
        const wob = q.squash * Math.cos(q.squash * 9);
        q.mesh.scale.set(1 + 0.1 * wob, 1 - 0.35 * wob + 0.015 * Math.sin(t * 3 + q.at), 1 + 0.1 * wob);
      }
      flag.rotation.y = Math.sin(t * 2) * 0.2;
    },
  };
}
/** How high a castle bounce has you, for the picture (physics.js bounceY). */
export const CASTLE_TOP = CASTLE_H;

/** The jumps on a ledge, if it has any (trickgear.js adds them in). */
export function makeJumpGear(ledge, b, y) {
  const all = {};
  if (ledge.fan) all.fan = fan(ledge, b, y);
  if (ledge.flipper) all.flipper = flipper(ledge, b, y);
  if (ledge.castle) all.castle = castle(ledge, b, y);
  return all;
}
/** Keeps scenery away from them. */
export const jumpNear = (ledge, x) => (!!ledge.fan && Math.abs(x - ledge.fan.a) < 0.8) || (!!ledge.flipper && Math.abs(x - ledge.flipper.a) < 0.8) || (!!ledge.castle && Math.abs(x - ledge.castle.q[0]) < 0.8);
void clamp01;
