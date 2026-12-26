// Everything only Kung Fu has: a pale rooster in a sharp three-piece suit (satin lapels, a red silk tie with a
// gold bar, a pocket square, gold cufflinks shaped like frog buttons, polished shoes) and neat cornrows,
// a ready stance when he waits and a crane kick, a bow and a flurry of punches when he wins.
//
// A kit is what a runner brings to birds.js, every part optional:
//   top(b, c)          clothes on the body          tail(t, c)        a tail of its own
//   face(h, c)         beak, brows, hats            eye(white, pupil, z, c)  how each eye is built
//   hair(c)            one swinging mesh on the head (a Curls), so it costs one draw
//   sleeve(w, c, z)    wing and hand                leg(l, c, legLen, z)  leg and foot; toes must end at x 0.19, soles at -legLen - 0.006
//   moves(pose, t, st, speed)  numbers to change in the pose: bob roll look flap l0 l1 lean nod squash eye,
//                      and the extras wz (two wing swings forward), wx (two wing lifts), lx (legs apart), twist, tilt, snap (how fast wings get there)
import { THREE } from './gfx.js';
import { Curls } from './glam.js';

const TAU = Math.PI * 2;

/* ---------- shared by the kits ---------- */

// The body is two eggs: the belly and the chest under the head. Both in body space.
const EGGS = [[[0, 0.33, 0], [0.45, 0.4, 0.38], 0.18], [[0.19, 0.58, 0], [0.25, 0.32, 0.26], -0.35]];
const inside = (x, y, z, grow) => EGGS.some(([[cx, cy, cz], [rx, ry, rz], a]) => {
  const dx = x - cx, dy = y - cy, c = Math.cos(a), s = Math.sin(a), u = dx * c + dy * s, v = -dx * s + dy * c;
  return (u / (rx * grow)) ** 2 + (v / (ry * grow)) ** 2 + ((z - cz) / (rz * grow)) ** 2 <= 1;
});
/** A point on the body's surface at height y, round from the front by angle a, lifted off it by out. */
export function hug(y, a, out = 0.008) {
  const dx = Math.cos(a), dz = Math.sin(a);
  for (let s = 0.75; s > 0; s -= 0.002) if (inside(0.1 + dx * s, y, dz * s, 1.0)) return [0.1 + dx * (s + out), y, dz * (s + out)];
  return [0.1, y, 0];
}
/** A band that wraps the belly egg all the way round, from v0 to v1 (angles up its side, 0 at the middle). */
export const eggAt = (a, v, grow = 1.035) => { const x = 0.45 * grow * Math.cos(v) * Math.cos(a), y = 0.4 * grow * Math.sin(v), z = 0.38 * grow * Math.cos(v) * Math.sin(a), c0 = Math.cos(0.18), s0 = Math.sin(0.18); return [x * c0 - y * s0, 0.33 + x * s0 + y * c0, z]; };
export function band(b, v0, v1, color, grow = 1.035) {
  const at = (a, v) => eggAt(a, v, grow);
  for (let q = 0; q < 30; q++) { const a = (q / 30) * TAU, z = a + TAU / 30; b.quad(at(a, v0), at(a, v1), at(z, v1), at(z, v0), color); }
  return b;
}
/** The way out of the body at that point, as a turn that stands a flat thing up on it (its face looking out along x). */
export const facing = (a, tip = 0) => [0, -a, tip];

/** A flat strip down the curve a, b, c, d that flutters: loose at its end, fixed where it starts. */
export function ribbon(g, pts, width, color, late, side = [0, 1, 0], loose = 1) {
  const path = new THREE.CubicBezierCurve3(...pts.map((p) => new THREE.Vector3(...p))), N = 9, col = new THREE.Color(color), sd = new THREE.Vector3(...side).normalize();
  const row = (k) => {
    const s = k / N, p = path.getPointAt(s), t = path.getTangentAt(s), w = width * (1 - 0.3 * s);
    const n = new THREE.Vector3().crossVectors(t, sd).normalize(), across = new THREE.Vector3().crossVectors(n, t).normalize(); // square to the strip, so it keeps its width
    return { a: p.clone().addScaledVector(across, w / 2), b: p.clone().addScaledVector(across, -w / 2), n, w: loose * s ** 1.3 };
  };
  for (let k = 0; k < N; k++) {
    const p = row(k), q = row(k + 1), back = p.n.clone().negate(), back2 = q.n.clone().negate();
    for (const [v, n, w] of [[p.a, p.n, p.w], [p.b, p.n, p.w], [q.b, q.n, q.w], [p.a, p.n, p.w], [q.b, q.n, q.w], [q.a, q.n, q.w]]) g.point(v, n, col, w, late);
    for (const [v, n, w] of [[p.a, back, p.w], [q.b, back2, q.w], [p.b, back, p.w], [p.a, back, p.w], [q.a, back2, q.w], [q.b, back2, q.w]]) g.point(v, n, col, w, late);
  }
  return g;
}

/** A shape added to a Curls whose points hang looser the further they are from `from` (0 at r0, 1 at r1). */
export function dangle(g, from, r0, r1, late, shape, color, at, size, turn) {
  g.loose(0, 0);
  const n = g.pos.length;
  g.add(shape, color, at, size, turn);
  for (let i = n; i < g.pos.length; i += 3) {
    const d = Math.hypot(g.pos[i] - from[0], g.pos[i + 1] - from[1], g.pos[i + 2] - from[2]);
    g.hang.push(Math.max(0, Math.min(1, (d - r0) / (r1 - r0))) ** 1.2, late);
  }
  return g;
}

/** Three bird toes, the same as everyone's, so a stop is measured at the same place. */
export function toes(l, c, legLen, shape = 'bead') {
  for (const q of [-0.5, 0, 0.5]) l.add(shape, c.leg, [0.08, -legLen + 0.022, q * 0.12], [0.11, 0.028, 0.034], [0, -q, 0]);
}

/** A smooth 0 to 1 to 0 over a stretch of time. */
export const bump = (s, from, to) => (s < from || s > to ? 0 : Math.sin(((s - from) / (to - from)) * Math.PI));
/** A number that jumps to a new random value every step, the same for the same step. */
export const jolt = (t, rate, seed = 0) => { const k = Math.floor(t * rate) + seed * 101; const x = Math.sin(k * 127.1 + seed * 311.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };

/* ---------- Kung Fu ---------- */

/** A turn that stands a flat thing on the chest at angle a, then leans it by roll in the plane of the chest. */
const onChest = (a, roll) => new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(roll, 0, 0)))).toArray().slice(0, 3);

function top(b, c) {
  const [satin, vest] = [c.satin, c.vest];
  // Collar of the jacket round the neck, the shirt collar standing above it.
  b.add('tube', c.body, [0.235, 0.735, 0], [0.207, 0.08, 0.217], [0, 0, -0.28]).add('tube', c.shirt, [0.25, 0.785, 0], [0.2, 0.035, 0.21], [0, 0, -0.28]);
  // The shirt in a deep V, the waistcoat across its foot, the tie down the middle.
  b.add('cone', c.shirt, hug(0.57, 0, -0.012), [0.15, 0.34, 0.03], [0.3, Math.PI / 2, Math.PI]);
  b.add('cone', vest, hug(0.47, 0, -0.004), [0.1, 0.16, 0.02], [0.3, Math.PI / 2, Math.PI]);
  for (const y of [0.5, 0.44]) b.add('bead', c.gold, hug(y, 0, 0.012), [0.012, 0.014, 0.014]);
  b.add('bead', c.tie, hug(0.69, 0, 0.012), [0.03, 0.03, 0.035]);
  b.add('box', c.tie, hug(0.6, 0, 0.01), [0.014, 0.17, 0.045], facing(0, -0.28));
  b.add('box', c.gold, hug(0.6, 0, 0.022), [0.01, 0.01, 0.06], facing(0, -0.28)); // tie bar
  for (const s of [1, -1]) b.add('cone', c.shirt, [0.43, 0.735, s * 0.06], [0.045, 0.1, 0.02], [s * 0.7, 0, Math.PI - 0.5]); // collar points
  // Satin lapels down the edges of the V, a gold pin in one.
  for (const s of [1, -1]) b.add('box', satin, hug(0.56, s * 0.17, 0.008), [0.018, 0.34, 0.075], onChest(s * 0.17, s * 0.36));
  b.add('bead', c.gold, hug(0.63, 0.36, 0.02), [0.018, 0.022, 0.022]);
  // Two buttons below the V, a pocket square peeping out, pocket flaps lower down.
  for (const y of [0.34, 0.24]) b.add('bead', satin, hug(y, 0, 0.008), [0.022, 0.024, 0.024]);
  b.add('box', satin, hug(0.5, 0.62, 0.004), [0.012, 0.016, 0.1], facing(0.62, -0.2));
  for (const [dy, dz, r] of [[0.03, -0.02, 0.25], [0.035, 0.02, -0.3], [0.025, 0.04, 0.5]]) { const p = hug(0.5, 0.62, 0.01); b.add('spike', c.square, [p[0] - 0.01, p[1] + dy, p[2] + dz], [0.025, 0.06, 0.012], [0, -0.62, r]); }
  for (const s of [1, -1]) b.add('box', satin, hug(0.2, s * 0.75, 0.004), [0.012, 0.025, 0.12], facing(s * 0.75, 0.1));
  // A seam down the back and a vent, so he looks tailored from behind too.
  for (let k = 0; k < 6; k++) b.add('box', satin, hug(0.55 - k * 0.09, Math.PI, 0.002), [0.008, 0.09, 0.012], facing(Math.PI));
  b.add('tube', c.body, [0.02, 0.0, 0], [0.25, 0.05, 0.22], [0, 0, 0.18]); // hem
}

function tail(t, c) { // pale sickle feathers with dark tips, swept up out of the jacket's vent
  for (let q = 0; q < 5; q++) {
    const z = (q - 2) * 0.05, s = 1 - Math.abs(q - 2) * 0.14;
    t.add('ball', c.tailColor, [-0.5 - q * 0.01, 0.74 - Math.abs(q - 2) * 0.05, z], [0.09, 0.42 * s, 0.05], [z * 2.5, 0, 0.7 + q * 0.12]);
    const turn = [z * 2.5, 0, 0.7 + q * 0.12], end = new THREE.Vector3(0, 0.42 * s * 0.8, 0).applyEuler(new THREE.Euler(...turn));
    t.add('bead', c.tip, [-0.5 - q * 0.01 + end.x, 0.74 - Math.abs(q - 2) * 0.05 + end.y, z + end.z], [0.055, 0.11 * s, 0.042], turn);
  }
}

function face(h, c) {
  h.add('cone', c.beak, [0.33, -0.04, 0], [0.095, 0.22, 0.1], [0, 0, -Math.PI / 2]);
  h.add('bead', c.wattle, [0.25, -0.17, 0], [0.035, 0.06, 0.035]); // a small wattle, kept neat
  // Brows down and in: he is concentrating.
  for (const z of [-1, 1]) h.add('box', c.brow, [0.205, 0.165, z * 0.165], [0.1, 0.03, 0.05], [z * 0.3, z * 0.55, -0.45]);
}

/** Cornrows: tight braided rows from the hairline straight back over the head, ending in short plaits at the nape. */
function hair(c) {
  const g = new Curls(), R = 0.27, rows = [-0.6, -0.3, 0, 0.3, 0.6];
  const at = (th, ph) => new THREE.Vector3(Math.cos(th) * Math.cos(ph) * R, Math.sin(th) * Math.cos(ph) * R, Math.sin(ph) * R);
  const m = new THREE.Matrix4(), e = new THREE.Euler(), tt = new THREE.Vector3(), n = new THREE.Vector3(), bn = new THREE.Vector3();
  g.loose(0, 0);
  rows.forEach((ph, r) => {
    const from = 0.75 + Math.abs(ph) * 0.35, to = 3.75 - Math.abs(ph) * 0.25, N = Math.round((to - from) / 0.15);
    for (let k = 0; k <= N; k++) {
      const th = from + ((to - from) * k) / N, p = at(th, ph);
      tt.subVectors(at(th + 0.01, ph), p).normalize(); n.copy(p).normalize(); bn.crossVectors(tt, n);
      const lean = (k % 2 ? 0.55 : -0.55), x = tt.clone().multiplyScalar(Math.cos(lean)).addScaledVector(bn, Math.sin(lean)), z = new THREE.Vector3().crossVectors(x, n);
      e.setFromRotationMatrix(m.makeBasis(x, n, z));
      g.add('oct', k % 2 ? c.braid[0] : c.braid[1], p.addScaledVector(n, 0.004).toArray(), [0.034, 0.02, 0.022], [e.x, e.y, e.z]);
    }
    // the end of the row, a short plait that swings at the nape
    const p = at(to, ph), d = new THREE.Vector3(-0.35, -1, ph * 0.4).normalize();
    for (let k = 1; k <= 3; k++) dangle(g, p.toArray(), 0, 0.12, (r * 0.31) % 1, 'blob', k % 2 ? c.braid[1] : c.braid[0], p.clone().addScaledVector(d, k * 0.03).toArray(), [0.02, 0.026, 0.02]);
    dangle(g, p.toArray(), 0, 0.12, (r * 0.31) % 1, 'bead', c.gold, p.clone().addScaledVector(d, 0.12).toArray(), [0.018, 0.022, 0.018]);
  });
  return g.mesh();
}

function sleeve(w, c, z) { // suit sleeve, a line of white shirt cuff with a gold cufflink, a fist
  w.add('ball', c.wing, [-0.09, -0.11, z * 0.02], [0.25, 0.19, 0.088], [0, 0, 0.3]);
  w.add('tube', c.shirt, [-0.26, -0.185, z * 0.02], [0.065, 0.035, 0.065], [0, 0, 1.2]);
  w.add('bead', c.gold, [-0.255, -0.19, z * 0.075], [0.015, 0.015, 0.01]);
  w.add('bead', c.head, [-0.315, -0.215, z * 0.025], [0.07, 0.065, 0.06], [0, 0, 0.45]);
}

function leg(l, c, legLen, z) { // trousers with a crease, polished shoes that catch the light
  const y = -legLen;
  l.add('tube', c.pants, [0, -0.09, 0], [0.085, 0.18, 0.085]).add('tube', c.pants, [0, y + 0.09, 0], [0.07, 0.1, 0.07]);
  l.add('box', c.satin, [0.075, -0.13, 0], [0.008, 0.22, 0.01]);
  l.add('bead', c.shoe, [0.06, y + 0.038, 0], [0.13, 0.038, 0.075]);
  l.add('bead', '#ffffff', [0.12, y + 0.06, z * 0.02], [0.03, 0.01, 0.018]); // shine
  l.add('bead', '#2a2026', [0.06, y + 0.006, 0], [0.13, 0.014, 0.078]);
}

/*
 * Waiting, he holds a ready stance: feet apart, low, one fist forward, and now and then a quick punch.
 * Winning, he jumps into a crane kick, holds it, bows with fist in palm, then lets off a flurry of punches.
 */
function moves(pose, t, st) {
  if (pose === 'idle') {
    const jab = t % 4.6 < 0.28;
    return { lx: 0.2, bob: -0.035 + Math.sin(t * 2.2) * 0.008, flap: 0.3, wz: jab ? [1.3, 2.45] : [1.4, 2.0], snap: jab ? 40 : 14, look: 0.3 + Math.sin(t * 0.6) * 0.12, nod: jab ? -0.06 : 0, squash: 1 + Math.sin(t * 2.2) * 0.012 };
  }
  if (pose === 'run') return { wz: [-0.8, -0.8], flap: 0.2 + Math.sin(st.phase * 2) * 0.08 };
  if (pose !== 'cheer') return null;
  const s = st.since % 3.2;
  if (s < 1.15) { // the crane: up on one leg, wings high, a snap kick in the middle
    const kick = bump(s, 0.45, 0.8);
    return { bob: bump(s, 0, 0.36) * 0.28 + 0.03, l1: 1.3 + kick * 0.6, l0: 0, flap: 0.55 - kick * 0.2, wz: [-1.95 + kick * 0.3, -1.95 + kick * 0.3], lean: -0.04, look: 0.9, nod: 0.1, roll: Math.sin(t * 5) * 0.04, eye: 1.05 };
  }
  if (s < 2.1) { // the bow, fist in palm
    const b = bump(s, 1.15, 2.1);
    return { lean: -0.2 * b, nod: -0.45 * b, wz: [2.1, 2.1], flap: -0.38, look: 0.9, bob: 0, eye: 1 - b * 0.3, snap: 20 };
  }
  const p = Math.sin(t * 19); // the flurry
  return { wz: p > 0 ? [1.0, 2.4] : [2.4, 1.0], snap: 45, flap: 0.25, lx: 0.2, bob: -0.03, look: 0.95, twist: p * 0.12, nod: 0.05, eye: 1.15 };
}

export const kungfu = { top, tail, face, hair, sleeve, leg, moves };
