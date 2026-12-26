// Everything only Kay has: a tall flat-topped high-top with a sharp line and faded sides, a varsity jacket
// with cream sleeves, striped ribbing and a big K, joggers and chunky high-top trainers.
// He nods to the beat while he waits, sprints like a pro, and wins by raising the roof and pointing at you.
import { THREE } from './gfx.js';
import { hug, facing, bump } from './kungfu.js';

const TAU = Math.PI * 2;
const lo = new THREE.Color(), hi = new THREE.Color();
/** Recolours what was just added so it fades from one colour at y0 to another at y1. */
function fadeUp(b, n, from, to, y0, y1, ox = 0) {
  lo.set(from); hi.set(to);
  for (let i = n; i < b.pos.length; i += 3) { const k = Math.max(0, Math.min(1, (b.pos[i + 1] - ox - y0) / (y1 - y0))) ** 0.8; for (const [j, q] of ['r', 'g', 'b'].entries()) b.col[i + j] = lo[q] + (hi[q] - lo[q]) * k; }
}

function top(b, c) {
  const [rib0, rib1] = c.rib;
  // Striped ribbing at the collar and the hem.
  b.add('tube', rib0, [0.235, 0.74, 0], [0.207, 0.09, 0.217], [0, 0, -0.28]).add('tube', rib1, [0.243, 0.762, 0], [0.209, 0.018, 0.219], [0, 0, -0.28]).add('tube', rib1, [0.229, 0.72, 0], [0.209, 0.018, 0.219], [0, 0, -0.28]);
  b.add('tube', rib0, [0.02, 0.0, 0], [0.255, 0.07, 0.225], [0, 0, 0.18]).add('tube', rib1, [0.022, 0.005, 0], [0.258, 0.016, 0.228], [0, 0, 0.18]);
  // Snaps down the front.
  for (const y of [0.56, 0.44, 0.32, 0.2, 0.09]) b.add('bead', rib1, hug(y, 0, 0.006), [0.018, 0.022, 0.022]);
  // The K on his chest, in cream with a red edge, on the side you can see. Each stroke: across, up, length, lean.
  const a = 0.52, onChest = (u, y, out) => hug(y, a - u / 0.42, out), turn = (u, roll) => new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -(a - u / 0.42), 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(roll, 0, 0)))).toArray().slice(0, 3);
  for (const [u, y, h, roll] of [[-0.035, 0.4, 0.17, 0], [0.014, 0.443, 0.115, -0.72], [0.014, 0.357, 0.115, 0.72]]) {
    b.add('box', c.edge, onChest(u, y, 0.004), [0.012, h + 0.024, 0.052], turn(u, roll));
    b.add('box', c.letter, onChest(u, y, 0.011), [0.012, h, 0.03], turn(u, roll));
  }
  // A chain, thin and gold.
  for (let k = 0; k <= 12; k++) { const s = k / 12, q = (s - 0.5) * 1.7; b.add('blob', c.gold, hug(0.62 - Math.cos(q * 1.1) * 0.08, q * 0.45, 0.012), 0.011); }
}

function face(h, c) {
  h.add('cone', c.beak, [0.33, -0.04, 0], [0.095, 0.22, 0.1], [0, 0, -Math.PI / 2]);
  for (const [z, up] of [[-1, 0], [1, 0.015]]) h.add('box', c.hair, [0.2, 0.165 + up, z * 0.165], [0.09, 0.026, 0.05], [z * 0.25, z * 0.5, 0.05 + up * 6]); // brows: level, one up a touch
  // The fade: dark at the top of the sides and back, melting into feathers lower down; the face stays clear.
  const n = h.pos.length;
  h.add('dome', c.fade, [0.035, 0.07, 0], [0.281, 0.281, 0.281], [0, 0, Math.PI / 2 + 0.2]);
  fadeUp(h, n, c.head, c.fade, -0.14, 0.08);
  // The top: tall, flat, flaring a little as it goes up, with a crisp line where it meets the fade, and coils all over it.
  for (const [r, y, ht] of [[0.226, 0.27, 0.15], [0.236, 0.39, 0.12], [0.244, 0.485, 0.1]]) h.add('oct', c.hair, [-0.015 + (y - 0.27) * 0.12, y, 0], [r, ht, r * 1.06], [0, 0, 0.06]);
  h.add('oct', c.hairTop, [0.012, 0.536, 0], [0.234, 0.008, 0.25], [0, 0, 0.06]);
  for (let k = 0; k < 40; k++) {
    const a = k * 2.39996, y = 0.21 + ((k * 0.618) % 1) * 0.31, r = 0.226 + (y - 0.21) * 0.06;
    h.add('blob', k % 3 ? c.hairTop : c.coil, [-0.015 + (y - 0.27) * 0.12 + Math.cos(a) * r, y, Math.sin(a) * r * 1.06], [0.032, 0.028, 0.032]);
  }
  for (let k = 0; k < 10; k++) { const a = k * 2.4 + 0.3, q = Math.sqrt((k + 0.5) / 10) * 0.19; h.add('blob', c.coil, [0.012 + Math.cos(a) * q, 0.54, Math.sin(a) * q], [0.035, 0.014, 0.035]); }
  h.add('oct', c.fade, [-0.025, 0.2, 0], [0.232, 0.012, 0.246], [0, 0, 0.06]);
}

function sleeve(w, c, z) { // cream leather sleeve, striped cuff, a hand
  w.add('ball', c.wing, [-0.09, -0.11, z * 0.02], [0.255, 0.19, 0.09], [0, 0, 0.3]);
  w.add('tube', c.rib[0], [-0.255, -0.185, z * 0.02], [0.07, 0.06, 0.07], [0, 0, 1.2]).add('tube', c.rib[1], [-0.245, -0.18, z * 0.02], [0.072, 0.012, 0.072], [0, 0, 1.2]);
  w.add('bead', c.head, [-0.31, -0.215, z * 0.02], [0.07, 0.065, 0.058], [0, 0, 0.45]);
}

function leg(l, c, legLen, z) { // joggers, then big trainers: high collar, a stripe, a fat sole
  const y = -legLen, [white, accent, sole] = c.kicks;
  l.add('tube', c.joggers, [0, -0.07, 0], [0.085, 0.16, 0.085]);
  l.add('tube', c.joggers, [0, y + 0.13, 0], [0.068, 0.04, 0.068]);
  l.add('tube', white, [0, y + 0.085, 0], [0.07, 0.07, 0.07]).add('tube', accent, [0, y + 0.118, 0], [0.072, 0.014, 0.072]);
  l.add('bead', white, [0.055, y + 0.05, 0], [0.12, 0.05, 0.078]);
  l.add('bead', white, [0.12, y + 0.04, 0], [0.07, 0.04, 0.072]);
  for (const s of [1, -1]) l.add('box', accent, [0.05, y + 0.055, s * 0.073], [0.12, 0.022, 0.008], [0, 0, 0.3]);
  l.add('box', sole, [0.055, y + 0.012, 0], [0.27, 0.036, 0.16]);
  l.add('box', accent, [-0.07, y + 0.08, 0], [0.025, 0.05, 0.05]); // heel tab
}

/*
 * Waiting: a nod on every beat, leaning back a little, and every few seconds a point your way.
 * Running: arms pumping like a sprinter. Winning: a hop, raising the roof, then a lean back and a point.
 */
function moves(pose, t, st) {
  if (pose === 'idle') {
    const beat = Math.abs(Math.sin(t * 4.2)), point = t % 5.2 > 4.2;
    return { nod: -beat * 0.12 + 0.05, bob: -beat * 0.015, lean: 0.03, flap: 0.3, look: point ? 1.0 : 0.25 + Math.sin(t * 0.5) * 0.2, wz: point ? [0.1, 2.15] : [0, 0], snap: 22, twist: Math.sin(t * 2.1) * 0.06, tilt: point ? 0 : 0.06 };
  }
  if (pose === 'run') { const p = Math.sin(st.phase); return { wz: [p * 1.1 + 0.3, -p * 1.1 + 0.3], flap: 0.12, snap: 30 }; }
  if (pose !== 'cheer') return null;
  const s = st.since % 3;
  if (s < 1.7) {
    const beat = Math.sin(t * 9);
    return { bob: bump(s, 0, 0.3) * 0.22 + Math.abs(beat) * 0.07, flap: 0.45, wz: [-2.45 + Math.max(0, beat) * 0.35, -2.45 + Math.max(0, -beat) * 0.35], look: 0.9, nod: 0.15 - Math.abs(beat) * 0.12, twist: Math.sin(t * 4.5) * 0.25, roll: Math.sin(t * 4.5) * 0.07, l0: Math.max(0, beat) * 0.45, l1: Math.max(0, -beat) * 0.45, snap: 24 };
  }
  return { wz: [0.2, 2.2], flap: 0.35, look: 1.0, lean: 0.08, nod: 0.18, tilt: -0.12, snap: 18, bob: 0 };
}

export const kay = { top, face, sleeve, leg, moves };
