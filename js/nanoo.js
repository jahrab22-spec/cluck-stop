// Everything only Nanoo has: a slouchy knitted beanie that flops as he goes, shades pushed up on it,
// sleepy half-shut eyes, a loose hoodie with the hood bunched behind and the strings hanging,
// socks and sliders. He sways and nods to something only he can hear, and wins with a slow thumbs up.
import { THREE } from './gfx.js';
import { Curls } from './glam.js';
import { hug, facing, dangle, toes, bump, band } from './kungfu.js';

const TAU = Math.PI * 2;

function top(b, c) {
  const [, dark] = c.hoodie;
  // The hood, bunched up behind the neck.
  b.add('ball', dark, [0.03, 0.74, 0], [0.16, 0.13, 0.27], [0, 0, -0.5]).add('ball', c.body, [0.07, 0.8, 0], [0.12, 0.1, 0.22], [0, 0, -0.5]);
  b.add('tube', c.body, [0.24, 0.735, 0], [0.205, 0.08, 0.215], [0, 0, -0.28]); // neckline
  // Drawstrings, a little uneven, with their tips.
  for (const [s, len] of [[1, 0.17], [-1, 0.13]]) { b.add('tube', c.string, [0.43, 0.66 - len / 2, s * 0.05], [0.009, len, 0.009], [0, 0, 0.12]); b.add('tube', c.tip, [0.44 - len * 0.12, 0.66 - len - 0.01, s * 0.05], [0.013, 0.035, 0.013], [0, 0, 0.12]); }
  // The front pocket, and a little patch on the chest.
  b.add('box', dark, hug(0.27, 0, -0.005), [0.03, 0.15, 0.3], facing(0, -0.2));
  b.add('box', dark, hug(0.35, 0, 0.004), [0.012, 0.012, 0.3], facing(0, -0.25));
  b.add('bead', c.patch, hug(0.52, 0.55, 0.004), [0.006, 0.04, 0.04], facing(0.55));
  // Ribbed hem, worn loose.
  band(b, -0.92, -0.7, dark, 1.04);
}

function face(h, c) {
  h.add('cone', c.beak, [0.33, -0.05, 0], [0.095, 0.21, 0.1], [0, 0, -Math.PI / 2 - 0.08]);
  h.add('bead', c.beak2, [0.29, -0.115, 0], [0.06, 0.02, 0.07]); // a lazy little smile
  // The beanie's cuff, the crown that slouches into the swinging part, and shades resting on the cuff.
  h.add('tube', c.hat[1], [-0.01, 0.16, 0], [0.272, 0.09, 0.272], [0, 0, 0.12]);
  for (let q = 0; q < 18; q++) { const a = (q / 18) * TAU; h.add('box', c.hat[2], [-0.01 + Math.cos(a) * 0.272, 0.16 + Math.cos(a) * 0.033, Math.sin(a) * 0.272], [0.016, 0.088, 0.016], [0, -a, 0.12]); }
  h.add('ball', c.hat[0], [-0.04, 0.23, 0], [0.265, 0.15, 0.265], [0, 0, 0.12]);
  for (const z of [-1, 1]) {
    h.add('tube', c.shades[0], [0.235, 0.255, z * 0.1], [0.075, 0.025, 0.075], [0, 0, -0.95]);
    h.add('tube', c.shades[1], [0.245, 0.262, z * 0.1], [0.062, 0.02, 0.062], [0, 0, -0.95]);
    h.add('box', c.shades[0], [0.17, 0.235, z * 0.2], [0.13, 0.016, 0.016], [0, z * 0.35, 0.3]);
  }
  h.add('box', c.shades[0], [0.245, 0.262, 0], [0.016, 0.016, 0.06], [0, 0, -0.95]);
}

/** Heavy lids, half down, in his own feathers; they blink with the eye. */
function eye(w, p, z, c) {
  w.add('ball', '#ffffff', [0, 0, 0], [0.1, 0.11, 0.075]);
  w.add('dome', c.head, [0.004, 0, 0], [0.108, 0.118, 0.082], [0, 0, -0.42]);
  w.add('tube', c.lash, [0.004, 0, 0], [0.108, 0.008, 0.082], [0, 0, -0.42]);
  p.add('ball', c.eye, [0.06, -0.025, z * 0.03], [0.05, 0.055, 0.048]);
}

function hair(c) { // the slouch at the back of the beanie, which lolls about
  const g = new Curls(), from = [0.0, 0.28, 0];
  dangle(g, from, 0.1, 0.42, 0.4, 'ball', c.hat[0], [-0.2, 0.25, 0], [0.2, 0.17, 0.215], [0, 0, 0.75]);
  dangle(g, from, 0.1, 0.42, 0.6, 'bead', c.hat[0], [-0.32, 0.17, 0], [0.12, 0.11, 0.14], [0, 0, 1.0]);
  for (let k = 0; k < 5; k++) dangle(g, from, 0.1, 0.42, 0.5, 'box', c.hat[2], [-0.16 - k * 0.04, 0.37 - k * 0.055, 0], [0.012, 0.012, 0.36 - k * 0.04], [0, 0, 0.75 + k * 0.08]);
  return g.mesh();
}

function sleeve(w, c, z) { // a baggy sleeve, ribbed cuff, and on one hand a thumb ready to go up
  w.add('ball', c.wing, [-0.09, -0.11, z * 0.02], [0.27, 0.2, 0.095], [0, 0, 0.3]);
  w.add('tube', c.hoodie[1], [-0.26, -0.19, z * 0.02], [0.07, 0.05, 0.07], [0, 0, 1.2]);
  w.add('bead', c.head, [-0.315, -0.22, z * 0.02], [0.07, 0.065, 0.06], [0, 0, 0.45]);
  if (z > 0) w.add('bead', c.head, [-0.29, -0.28, z * 0.02], [0.022, 0.05, 0.024], [0, 0, 0.45]);
}

function leg(l, c, legLen, z) { // bird legs, slouchy socks and a pair of sliders
  const y = -legLen;
  l.add('tube', c.leg, [0, -legLen / 2, 0], [0.036, legLen, 0.036]);
  l.add('tube', c.sock, [0, y + 0.075, 0], [0.052, 0.09, 0.052]).add('bead', c.sock, [0, y + 0.13, 0], [0.06, 0.03, 0.06]);
  l.add('tube', c.hat[0], [0, y + 0.115, 0], [0.054, 0.012, 0.054]);
  l.add('box', c.slide[0], [0.045, y + 0.004, 0], [0.25, 0.02, 0.14]);
  l.add('box', c.slide[1], [0.07, y + 0.035, 0], [0.085, 0.04, 0.15]);
  toes(l, c, legLen);
}

/*
 * He sways and nods slowly, head on one side. Running, he hardly bothers with his wings. A fall barely bothers him.
 * Winning: a slow thumbs up with a nod, then a shrug.
 */
function moves(pose, t, st) {
  if (pose === 'idle') return { roll: Math.sin(t * 1.2) * 0.05, bob: Math.sin(t * 2.4) * 0.012, nod: Math.sin(t * 2.4) * 0.09 - 0.04, look: 0.35 + Math.sin(t * 0.45) * 0.25, flap: 0.05, lean: 0.04, tilt: 0.16 + Math.sin(t * 1.2) * 0.05, twist: Math.sin(t * 1.2) * 0.08 };
  if (pose === 'run') return { flap: 0.12 + Math.sin(st.phase * 2) * 0.05, tilt: 0.12, nod: Math.sin(st.phase) * 0.06 };
  if (pose === 'panic' || pose === 'scared') return { flap: 0.6 + Math.sin(t * 9) * 0.3, l0: Math.sin(t * 9) * 0.5, l1: -Math.sin(t * 9) * 0.5, eye: 1.1, look: 0.6, tilt: 0.2 };
  if (pose !== 'cheer') return null;
  const s = st.since % 3.4;
  if (s < 2.2) { // thumbs up, slowly, with a nod
    const k = Math.min(1, s / 0.3);
    return { wz: [0.1, 2.55 * k], wx: [0, 0.2 * k], flap: 0.1, look: 0.95, nod: Math.sin(t * 3) * 0.1 + 0.05, roll: Math.sin(t * 1.8) * 0.06, bob: Math.abs(Math.sin(t * 3)) * 0.03, lean: 0.05, tilt: 0.22, snap: 10 };
  }
  const sh = bump(s, 2.2, 3.4); // and a shrug: no big deal
  return { flap: 0.15 + sh * 0.9, wz: [0.5 * sh, 0.5 * sh], look: 0.9, tilt: 0.3 * sh, nod: 0.12 * sh, bob: sh * 0.03, snap: 8 };
}

export const nanoo = { top, face, eye, hair, sleeve, leg, moves };
