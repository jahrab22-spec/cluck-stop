// Everything only Mad English has: an explosion of red hair that flies about with every jolt, one big eye
// behind a monocle and one small one, lashes, lips and gold hoops, wild brows, a tweed jacket with a watch
// chain and a brooch, a floppy pussy-bow blouse, a pleated tweed skirt and odd stockings.
// She can't keep still, and when she wins she loses it completely.
import { THREE } from './gfx.js';
import { Curls } from './glam.js';
import { hug, facing, dangle, toes, bump, jolt, band, eggAt } from './kungfu.js';

const TAU = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);
const turnTo = (d) => new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d)).toArray().slice(0, 3);

function top(b, c) {
  const [light, dark] = c.tweed;
  // Tweed: a loose check of darker and lighter threads round the waistcoat.
  for (const v of [-0.75, -0.4, -0.05, 0.3, 0.65]) band(b, v, v + 0.025, light, 1.022);
  for (let q = 0; q < 14; q++) { const a = (q / 14) * TAU + 0.11, w = 0.035; for (let k = 0; k < 8; k++) { const v = -0.95 + k * 0.24, u = v + 0.24; b.quad(eggAt(a, v, 1.024), eggAt(a, u, 1.024), eggAt(a + w, u, 1.024), eggAt(a + w, v, 1.024), k % 2 ? dark : light); } }
  // The blouse showing in a V above the buttons, its collar, and a big spotted pussy bow with long tails.
  b.add('cone', c.shirt, hug(0.56, 0, -0.012), [0.11, 0.3, 0.03], [0.3, Math.PI / 2, Math.PI]);
  b.add('tube', c.shirt, [0.235, 0.745, 0], [0.2, 0.08, 0.21], [0, 0, -0.28]);
  for (const s of [1, -1]) b.add('cone', c.shirt, [0.43, 0.73, s * 0.06], [0.045, 0.1, 0.02], [s * 0.7, 0, Math.PI - 0.5]);
  const knot = [0.46, 0.7, 0];
  b.add('bead', c.bow[0], knot, [0.04, 0.04, 0.04]);
  for (const s of [1, -1]) {
    b.add('bead', c.bow[0], [knot[0] - 0.015, knot[1] + 0.01, s * 0.08], [0.04, 0.06, 0.065], [s * 0.5, 0, 0.2]); // the loops
    b.add('blob', c.bow[1], [knot[0] + 0.022, knot[1] + 0.025, s * 0.085], 0.012).add('blob', c.bow[1], [knot[0] + 0.02, knot[1] - 0.02, s * 0.11], 0.012);
    b.add('box', c.bow[0], [knot[0] + 0.005, knot[1] - 0.1, s * 0.03], [0.018, 0.17, 0.045], [s * 0.15, 0, -0.32]); // and the tails
  }
  b.add('bead', c.brass, hug(0.62, 0.42, 0.02), [0.022, 0.03, 0.03]).add('bead', c.gem, hug(0.62, 0.42, 0.035), [0.012, 0.018, 0.018]); // brooch
  // Brass buttons down the front, two pockets and a watch chain swinging between them.
  for (const y of [0.45, 0.35, 0.25, 0.15]) b.add('bead', c.brass, hug(y, 0, 0.01), [0.02, 0.022, 0.022]);
  for (const s of [1, -1]) b.add('box', dark, hug(0.2, s * 0.62, 0.005), [0.012, 0.022, 0.11], facing(s * 0.62, 0.15));
  for (let k = 0; k <= 8; k++) { const s = k / 8, a = -0.62 + s * 0.62, y = 0.2 - Math.sin(s * Math.PI) * 0.06 + s * 0.05; b.add('blob', c.brass, hug(y, a, 0.012), 0.01); }
  b.add('tube', c.brass, hug(0.2, -0.62, 0.02), [0.03, 0.012, 0.03], [0, 0, Math.PI / 2 - 0.1]); // the watch peeping out
  b.add('tube', dark, [0.02, 0.0, 0], [0.25, 0.05, 0.22], [0, 0, 0.18]); // hem
  // A pleated tweed skirt, flaring out below the jacket.
  b.add('cone', c.pleats, [0.03, 0.04, 0], [0.4, 0.34, 0.37]);
  for (let q = 0; q < 16; q++) { const a = (q / 16) * TAU; b.add('box', q % 2 ? dark : light, [0.03 + Math.cos(a) * 0.3, -0.04, Math.sin(a) * 0.28], [0.012, 0.17, 0.012], [Math.sin(a) * -0.86, 0, Math.cos(a) * 0.86].map((r, i) => (i === 1 ? 0 : r))); }
  b.add('tube', dark, [0.03, -0.125, 0], [0.4, 0.016, 0.37]);
}

function face(h, c) {
  // A beak open in a grin, painted lips round it.
  h.add('cone', c.beak, [0.34, -0.015, 0], [0.09, 0.24, 0.1], [0, 0, -Math.PI / 2 + 0.12]);
  h.add('cone', c.beakLow, [0.3, -0.1, 0], [0.06, 0.15, 0.07], [0, 0, -Math.PI / 2 - 0.35]);
  // Brows that have given up agreeing: one shot up, the other down in a scowl.
  for (const [z, lift, tilt] of [[1, 0.1, 0.5], [-1, -0.02, -0.4]]) for (let k = 0; k < 4; k++) h.add('spike', c.hair[k % 3], [0.18 + k * 0.012, 0.2 + lift + (k - 1.5) * tilt * 0.018, z * (0.22 - k * 0.025)], [0.025, 0.09, 0.025], [z * 0.4, 0, -1.2 + k * 0.25 + tilt * 0.4]);
  for (const s of [1, -1]) h.add('bead', c.lips[0], [0.29, -0.04, s * 0.04], [0.05, 0.03, 0.05], [0, -s * 0.35, 0]);
  h.add('bead', c.lips[1], [0.27, -0.115, 0], [0.05, 0.03, 0.065], [0, 0, -0.35]);
  h.add('bead', c.blush, [0.2, -0.1, 0.19], [0.045, 0.035, 0.04]).add('bead', c.blush, [0.2, -0.1, -0.19], [0.045, 0.035, 0.04]);
}

/** One big eye behind a monocle (towards you) and one small one, looking two ways at once. */
function eye(w, p, z, c) {
  const big = z > 0, s = big ? 1.3 : 0.82;
  w.add('ball', '#ffffff', [0, big ? 0.01 : -0.01, 0], [0.1 * s, 0.11 * s, 0.075 * s]);
  p.add('ball', c.eye, [0.055 * s, big ? 0.01 : 0.025, z * 0.02 * s + (big ? 0 : -0.02)], [0.038 * s, 0.042 * s, 0.04 * s]);
  for (let j = 0; j < 3; j++) w.add('spike', c.lash, [0.035 - j * 0.035, 0.1 * s + 0.01, z * (0.01 + j * 0.02) * s], [0.013, 0.07 * s, 0.013], [z * (0.25 + j * 0.3), 0, 0.3 + j * 0.35]); // lashes
  if (!big) return;
  for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; w.add('box', c.brass, [0.075, 0.01 + Math.cos(a) * 0.13, Math.sin(a) * 0.13], [0.022, 0.022, 0.04], [-a, 0, 0]); }
  for (let k = 1; k < 6; k++) w.add('blob', c.brass, [0.07 - k * 0.025, -0.14 - k * 0.03, 0.04 + k * 0.015], 0.008); // and its cord
}

/** The hair: a pile of red tufts, flying out every way but the face, all of it loose at the ends. */
function hair(c) {
  const g = new Curls(), from = [-0.02, 0.05, 0];
  g.add('ball', c.hair[2], [-0.06, 0.09, 0], [0.275, 0.25, 0.285]).loose(0, 0);
  const N = 44, d = new THREE.Vector3(), bend = new THREE.Vector3();
  for (let k = 0; k < N; k++) {
    const y = 1 - ((k + 0.5) / N) * 1.5, r = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.39996;
    d.set(Math.cos(a) * r, y, Math.sin(a) * r);
    if (d.x > 0.2 && d.y < 0.66) continue; // keep the face clear
    if (d.y < -0.3 && d.x > -0.6) continue;
    const side = Math.abs(d.z), len = (0.15 + (((k * 37) % 11) / 11) * 0.12) * (1 + side * 0.7), fat = 0.075 + (((k * 53) % 7) / 7) * 0.04, late = (k * 0.37) % 1, col = c.hair[k % 3];
    d.x -= 0.12; d.y += 0.1; d.normalize();
    const base = [from[0] + d.x * 0.2, from[1] + d.y * 0.2, from[2] + d.z * 0.2];
    // Each tuft is a fat root and a tip kinked off to one side, so it looks frizzed rather than spiked.
    dangle(g, from, 0.2, 0.55, late, 'cone', col, base.map((p, i) => p + d.getComponent(i) * len * 0.3), [fat, len * 0.6, fat], turnTo(d));
    bend.set(Math.sin(k * 1.7), Math.cos(k * 2.3) * 0.5, Math.cos(k * 1.7)).cross(d).normalize().multiplyScalar(0.55).add(d).normalize();
    const tip = base.map((p, i) => p + d.getComponent(i) * len * 0.55 + bend.getComponent(i) * len * 0.25);
    dangle(g, from, 0.2, 0.55, late, 'spike', c.hair[(k + 1) % 3], tip, [fat * 0.62, len * 0.55, fat * 0.62], turnTo(bend));
  }
  // Frizz: puffs piled on the sides and the back.
  for (let k = 0; k < 16; k++) { const a = 1.0 + (k / 16) * 4.3, y = 0.05 + ((k * 7) % 5) * 0.06; dangle(g, from, 0.15, 0.5, (k * 0.29) % 1, 'blob', c.hair[(k + 2) % 3], [-0.1 + Math.cos(a) * 0.24, y, Math.sin(a) * 0.29], [0.1, 0.09, 0.1]); }
  for (const z of [-1, 1]) g.hoop(c.brass, [0.0, -0.2, z * 0.27], 0.055, 0.016).loose(0.5, 0.25); // gold hoops that swing
  return g.mesh();
}

function sleeve(w, c, z) { // tweed sleeve, a frill of blouse at the wrist, a feathered hand
  w.add('ball', c.wing, [-0.09, -0.11, z * 0.02], [0.25, 0.19, 0.085], [0, 0, 0.3]);
  w.add('tube', c.shirt, [-0.25, -0.18, z * 0.02], [0.075, 0.04, 0.075], [0, 0, 1.2]);
  for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; w.add('blob', c.shirt, [-0.27, -0.19 + Math.cos(a) * 0.05, z * 0.02 + Math.sin(a) * 0.05], 0.022); }
  w.add('bead', c.head, [-0.3, -0.2, z * 0.02], [0.08, 0.07, 0.055], [0, 0, 0.45]);
}

function leg(l, c, legLen, z) { // odd stockings: one striped red, one green with spots
  const y = -legLen;
  l.add('tube', c.leg, [0, -legLen / 2, 0], [0.036, legLen, 0.036]);
  const sock = z > 0 ? c.socks[0] : c.socks[1];
  l.add('tube', sock[0], [0, y + 0.1, 0], [0.055, 0.13, 0.055]).add('tube', sock[0], [0, y + 0.17, 0], [0.065, 0.025, 0.065]);
  for (const k of [0, 1, 2]) l.add('tube', sock[1], [0, y + 0.06 + k * 0.04, 0], z > 0 ? [0.058, 0.014, 0.058] : [0.03, 0.014, 0.058]);
  toes(l, c, legLen);
}

/*
 * He twitches: the head snaps to a new place every quarter second, an eye flickers, and every so often he jumps
 * as if struck by an idea. A win sets him off: a startled leap, then hopping, flailing and cackling with the hair going everywhere.
 */
function moves(pose, t, st) {
  if (pose === 'idle') {
    const idea = t % 3.7 < 0.3;
    return { look: 0.2 + jolt(t, 4) * 0.7, nod: jolt(t, 4, 3) * 0.18 + (idea ? 0.25 : 0), bob: Math.sin(t * 41) * 0.005 + (idea ? 0.04 : 0), roll: jolt(t, 3, 7) * 0.035, flap: idea ? 1.4 : 0.2 + Math.abs(jolt(t, 2, 5)) * 0.25, eye: idea ? 1.35 : 1 + Math.max(0, jolt(t, 5, 9)) * 0.12, tilt: jolt(t, 2.5, 11) * 0.2, wz: [jolt(t, 2, 13) * 0.4, 0.3], snap: 30 };
  }
  if (pose === 'run') { const p = st.phase; return { wz: [Math.sin(p) * 1.3 + 0.4, -Math.sin(p) * 1.3 + 0.4], flap: 0.9 + Math.sin(p * 3) * 0.4, look: jolt(t, 5) * 0.4, snap: 24 }; }
  if (pose === 'skid') return { tilt: Math.sin(t * 30) * 0.2, wz: [1.6, -0.6] };
  if (pose !== 'cheer') return null;
  const s = st.since;
  if (s < 0.35) return { bob: bump(s, 0, 0.35) * 0.32, eye: 1.6, flap: 2.6, look: 1.0, nod: 0.3, squash: 1.12 };
  const h = Math.sin(t * 14);
  return { bob: Math.abs(h) * 0.24, squash: 1 + Math.abs(h) * 0.08, flap: 2.0 + Math.sin(t * 23) * 0.6, wz: [Math.sin(t * 17) * 1.5, Math.cos(t * 17) * 1.5], snap: 30, look: 0.9 + Math.sin(t * 9) * 0.8, nod: 0.25 + Math.sin(t * 31) * 0.12, roll: Math.sin(t * 7) * 0.14, l0: Math.max(0, h) * 0.9, l1: Math.max(0, -h) * 0.9, tilt: Math.sin(t * 11) * 0.25, eye: 1.4 };
}

export const madenglish = { top, face, eye, hair, sleeve, leg, moves };
