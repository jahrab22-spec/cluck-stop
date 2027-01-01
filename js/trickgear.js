// How the tricks look (w seeds, and the course maker): a circus cannon with its gauge, and a rope swing on a tall frame.
// Models and movement only. How they play is in physics.js (ledge.cannon, ledge.rope); how they are built is in tricks.js.
import { THREE, Builder, SHAPES, paintInstanced } from './gfx.js';
import { runPath, stopPoint, judge, CANNON, CANNON_TOP, ropeAt, ropeTop, ROPE_HANG } from './physics.js';
import { makeJumpGear, jumpNear } from './jumpgear.js'; // the jumps (v seeds)

const _o = new THREE.Object3D(), _c = new THREE.Color();
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const put = (m, k, x, y, z, sx, sy, sz, rz = 0) => {
  _o.position.set(x, y, z); _o.rotation.set(0, 0, rz); _o.scale.set(sx, sy, sz); _o.updateMatrix();
  m.setMatrixAt(k, _o.matrix);
};
const boxes = (n) => { const m = new THREE.InstancedMesh(SHAPES.box, paintInstanced, n); m.frustumCulled = false; for (let k = 0; k < n; k++) m.setColorAt(k, _c.set('#ffffff')); return m; };
/** What letting go at each point of a trick gives: '' (short, or the hole), 'safe', 'gold' or 'over' (too much). */
const KIND = { perfect: 'gold', safe: 'safe', fall: '', short: '' };
const SHADE = { gold: '#ffcf1f', safe: '#5fd63c', over: '#ff4b3e', '': '#c4cce4' };
function bands(ledge, path, n0, n1, count) {
  const out = [];
  let seenPlank = false;
  for (let q = 0; q < count; q++) {
    const n = Math.round(n0 + ((q + 0.5) / count) * (n1 - n0)), v = judge(ledge, stopPoint(ledge, path, n));
    if (v === 'safe' || v === 'perfect') seenPlank = seenPlank || ledge.gap == null || stopPoint(ledge, path, n) > ledge.gap.b;
    out.push(v === 'fall' && seenPlank ? 'over' : KIND[v]);
  }
  return out;
}

/* ---------- the cannon ---------- */

const SEGS = 18;
/**
 * A red circus cannon on two wheels at the brink, pointing up over the hole, with a gauge beside it that fills while you hold
 * inside. Its bands say what letting go then would do: green on the plank, gold for the gold, red for too much.
 */
function cannon(ledge, b, y) {
  const c = ledge.cannon, x = c.at, g = y(x), tilt = 0.32;
  // Wheels and the carriage.
  for (const z of [-0.42, 0.42]) {
    b.add('tube', '#ffcf1f', [x - 0.25, g + 0.3, z], [0.3, 0.08, 0.3], [Math.PI / 2, 0, 0]);
    b.add('tube', '#7a3f1d', [x - 0.25, g + 0.3, z * 1.06], [0.12, 0.1, 0.12], [Math.PI / 2, 0, 0]);
    for (let k = 0; k < 4; k++) b.add('box', '#7a3f1d', [x - 0.25, g + 0.3, z], [0.05, 0.56, 0.05], [0, 0, (k * Math.PI) / 4]);
  }
  b.add('box', '#5b3a24', [x - 0.3, g + 0.18, 0], [0.9, 0.1, 0.62]);
  // Gold arrows on the grass: run in!
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) b.add('box', k ? '#ffffff' : '#ffcf1f', [x - 1.1 - k * 0.55, g + 0.012, s * 0.2], [0.5, 0.014, 0.14], [0, s * 0.72, 0]);
  // The gauge: a post beside it, with a lit band for each stretch of charge.
  // On the near side of the lane, where the stop sign can't hide it.
  const gx = x - 0.35, gz = 1.02, h0 = g + 0.3, h1 = g + 2.3;
  b.add('box', '#2a2150', [gx, (h0 + h1) / 2, gz], [0.2, h1 - h0 + 0.2, 0.5]); // its face looks back down the lane, at you
  b.add('box', '#ffffff', [gx, h1 + 0.16, gz], [0.24, 0.1, 0.58]);
  b.add('ball', '#ffcf1f', [gx, h1 + 0.3, gz], 0.12);
  b.add('box', '#39405e', [gx, g + 0.14, gz], [0.5, 0.28, 0.3]);
  // The barrel turns about its back end, so it can kick when it fires.
  const bb = new Builder(), L0 = 1.25;
  bb.add('tube', '#e8334a', [L0 / 2 - 0.25, 0, 0], [0.33, L0, 0.33], [0, 0, Math.PI / 2]);
  for (const at of [0.05, 0.5, 0.85]) bb.add('tube', '#ffcf1f', [at - 0.25 + 0.1, 0, 0], [0.35, 0.08, 0.35], [0, 0, Math.PI / 2]); // gold bands
  bb.add('tube', '#ffcf1f', [L0 - 0.25, 0, 0], [0.4, 0.12, 0.4], [0, 0, Math.PI / 2]); // the mouth's rim
  bb.add('tube', '#24203a', [L0 - 0.18, 0, 0], [0.28, 0.02, 0.28], [0, 0, Math.PI / 2]); // and the dark inside
  bb.add('ball', '#e8334a', [-0.25, 0, 0], 0.33);
  bb.add('ball', '#39405e', [-0.55, 0, 0], 0.09); // the fuse
  for (let k = 0; k < 5; k++) bb.add('bead', '#ffffff', [0.15 + k * 0.17, 0.27, 0.22], 0.045); // stars
  const barrel = bb.mesh();
  const hb = new Builder(); // somebody peeking out of the mouth while it charges
  hb.add('ball', '#ffffff', [0, 0, 0], 0.2);
  hb.add('cone', '#ff9a1f', [0.2, -0.02, 0], [0.07, 0.14, 0.07], [0, 0, -Math.PI / 2]);
  hb.add('ball', '#ef2f2a', [0.02, 0.2, 0], [0.06, 0.09, 0.05]);
  for (const z of [-0.09, 0.09]) hb.add('bead', '#24203a', [0.13, 0.06, z], 0.035);
  const head = hb.mesh();
  head.visible = false;
  const base = [x - 0.25, g + CANNON_TOP - 0.05];
  barrel.position.set(base[0], base[1], 0);
  barrel.rotation.z = tilt;
  const m = boxes(SEGS + 1);
  let kinds = [], k = 0, held = false, told = false, kick = 0;
  const paint = (path) => {
    const n0 = path.air.indexOf(CANNON);
    kinds = n0 < 0 ? Array(SEGS).fill('') : bands(ledge, path, n0, n0 + c.fill, SEGS);
    kinds.forEach((kind, q) => m.setColorAt(q, _c.set(SHADE[kind])));
    m.setColorAt(SEGS, _c.set('#ffffff'));
    m.instanceColor.needsUpdate = true;
  };
  paint(runPath(ledge, x + 30));
  const segH = (h1 - h0) / SEGS;
  return {
    meshes: [barrel, m, head],
    paint,
    /** How full it is, 0 to 1, while somebody is in it (call every frame), or null. */
    charge(f) { if (f != null) { held = told = true; k = f; } },
    /** It went off. */
    fire() { kick = 1; k = 0; },
    reset() { k = kick = 0; held = told = false; },
    update(dt, t) {
      if (held && !told) held = false;
      told = false;
      kick = Math.max(0, kick - dt * 3);
      const shake = held ? Math.sin(t * 60) * 0.012 * (0.4 + k) : 0;
      barrel.rotation.z = tilt + shake * 2 - kick * 0.25;
      barrel.position.set(base[0] - kick * 0.12, base[1] + shake, 0);
      const swell = 1 + (held ? 0.05 * k + Math.sin(t * 30) * 0.015 : 0) + kick * 0.2;
      barrel.scale.set(1, swell, swell);
      head.visible = held;
      if (held) { const out = 0.78 + 0.08 * Math.sin(t * 7), a = barrel.rotation.z; head.position.set(barrel.position.x + Math.cos(a) * out, barrel.position.y + Math.sin(a) * out + 0.26 + 0.05 * k, 0); head.rotation.z = a * 0.5 + Math.sin(t * 5) * 0.15; }
      const lit = held ? Math.floor(k * SEGS) : -1;
      for (let q = 0; q < SEGS; q++) {
        const on = q <= lit, top = q === lit, kind = kinds[q], fat = on ? (top ? 1.25 + Math.sin(t * 20) * 0.08 : 1) : 0.62;
        put(m, q, gx - 0.11 - (on ? 0.02 : 0), h0 + segH * (q + 0.5), gz, 0.04 + (on ? 0.04 : 0), segH * 0.78, 0.38 * fat);
        if (kind === 'gold' && !on) m.setColorAt(q, _c.set(SHADE.gold).lerp(new THREE.Color('#ffffff'), 0.35 + 0.35 * Math.sin(t * 8)));
        else m.setColorAt(q, _c.set(SHADE[kind]).multiplyScalar(on ? 1 : 0.7));
      }
      const tip = held ? k : 0; // the pointer beside the gauge
      put(m, SEGS, gx - 0.12, h0 + (h1 - h0) * tip, gz - 0.36, 0.08, 0.2, 0.2, 0); _o.rotation.set(Math.PI / 4, 0, 0); _o.updateMatrix(); m.setMatrixAt(SEGS, _o.matrix);
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    },
  };
}

/* ---------- the rope swing ---------- */

/**
 * A tall wooden frame over the hole with a thick rope on it, hooked back on a post at the end of the lip. Gold arrows run up to
 * the hook: keep running! On the frame's crossbar, the swing's top is marked gold: let go up there.
 */
function rope(ledge, b, y) {
  const r = ledge.rope, top = ropeTop(r), px = r.px, deep = -5;
  for (const z of [-1.2, 1.2]) {
    b.add('box', '#7a5230', [px, (deep + top + 0.25) / 2, z], [0.2, top + 0.25 - deep, 0.2]);
    b.add('box', '#5b3a24', [px, top + 0.2, z], [0.32, 0.12, 0.32]);
  }
  b.add('tube', '#8b5a33', [px, top + 0.12, 0], [0.11, 2.6, 0.11], [Math.PI / 2, 0, 0]); // the crossbar
  for (const z of [-0.6, 0.6]) b.add('tube', '#ffcf1f', [px, top + 0.12, z], [0.13, 0.12, 0.13], [Math.PI / 2, 0, 0]);
  // The hook post at the end of the lip, and arrows up to it.
  const hx = r.a - 0.2, g = y(hx);
  b.add('box', '#7a5230', [hx, g + 0.6, -0.55], [0.12, 1.2, 0.12]);
  b.add('box', '#ffcf1f', [hx, g + 1.22, -0.55], [0.16, 0.08, 0.16]);
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) b.add('box', k ? '#ffffff' : '#ffcf1f', [r.a - 0.65 - k * 0.55, y(r.a - 0.65) + 0.012, s * 0.2], [0.5, 0.014, 0.14], [0, s * 0.72, 0]);
  // A gold flag at the top of the swing's far end: that is where to let go.
  const fx = px + r.len * Math.sin(r.th1) + 0.15;
  b.add('tube', '#ffffff', [fx, top - 0.2, -1.2], [0.025, 0.7, 0.025]);
  b.add('box', '#ffcf1f', [fx + 0.16, top + 0.05, -1.2], [0.3, 0.2, 0.02]);
  // The rope itself: a unit along -y, turned about the pivot, and a knot at the bottom to hold.
  const rb = new Builder();
  rb.add('tube', '#c9a05a', [0, -0.5, 0], [0.045, 1, 0.045]);
  for (let k = 1; k < 8; k++) rb.add('tube', '#a37a3c', [0, -k / 8, 0], [0.05, 0.02, 0.05]); // twists in it
  const line = rb.mesh();
  const kb = new Builder();
  kb.add('ball', '#a37a3c', [0, 0, 0], 0.09);
  kb.add('tube', '#ff3d6e', [0, 0.05, 0], [0.035, 0.36, 0.035], [Math.PI / 2, 0, 0]); // a bar to grab
  const knot = kb.mesh();
  let ang = r.th0, vel = 0, held = false, told = false, loose = false;
  const place = () => {
    const len = r.len + 0.1;
    line.position.set(px, top, 0);
    line.rotation.z = ang;
    line.scale.set(1, len, 1);
    knot.position.set(px + Math.sin(ang) * len, top - Math.cos(ang) * len, 0);
  };
  place();
  return {
    meshes: [line, knot],
    /** Where the bird is hanging, every frame while it does; null once it has let go. */
    ride(s) { if (s != null) { held = told = true; loose = true; ang = ropeAt(r, s); vel = 0; } place(); },
    reset() { ang = r.th0; vel = 0; held = told = loose = false; place(); },
    update(dt) {
      if (held && !told) held = false; // not told this frame: let go, so it swings on by itself
      told = false;
      if (!held && loose) { // a pendulum, slowly settling
        vel += -9.8 / r.len * Math.sin(ang) * dt;
        vel *= 1 - dt * 0.35;
        ang += vel * dt;
      }
      place();
    },
  };
}
/** Where the bird's toes are while it hangs from the rope at s. */
export const swingY = (r, s) => ropeTop(r) - r.len * Math.cos(ropeAt(r, s)) - ROPE_HANG;

/** The tricks on a ledge, if it has any (gear.js adds them in). */
export function makeTrickGear(ledge, b, y) {
  const all = {};
  if (ledge.cannon) all.cannon = cannon(ledge, b, y);
  if (ledge.rope) all.rope = rope(ledge, b, y);
  Object.assign(all, makeJumpGear(ledge, b, y)); // the fan lift, the flipper, the bounce castle
  return all;
}
/** Keeps scenery away from the cannon and the rope's hook. */
export const trickNear = (ledge, x) => (!!ledge.cannon && Math.abs(x - ledge.cannon.at) < 1.2) || (!!ledge.rope && Math.abs(x - ledge.rope.a) < 0.8) || jumpNear(ledge, x);
