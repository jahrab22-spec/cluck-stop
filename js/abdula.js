// Everything only Abdula has: a rat chef with a full, neatly shaped beard, a tall toque,
// a red-and-white checked shemagh for a neckerchief, a wooden spoon and a long pink tail.
import { THREE, Builder } from './gfx.js';

const TAU = Math.PI * 2;
const PINK = '#eea0a6', PINK_DARK = '#d97f88', WOOD = '#c98b4f', WOOD_DARK = '#8f5a2c';

/** The snout, nose, ears, brows, beard and toque. h is the head's builder, already holding the head ball. */
export function chefFace(h, c) {
  const fur = c.head, [beard, beardHi] = c.beard, hat = c.hat;
  // Snout: a soft wedge forward, a pink nose on the end.
  h.add('ball', fur, [0.25, -0.05, 0], [0.24, 0.135, 0.15]);
  h.add('bead', c.muzzle, [0.38, -0.07, 0], [0.16, 0.075, 0.09], [0, 0, -0.08]);
  h.add('bead', PINK, [0.535, -0.05, 0], [0.055, 0.048, 0.06]);
  h.add('bead', '#3b1f22', [0.42, -0.13, 0], [0.05, 0.014, 0.035]); // a smile under it all
  // Big round ears, tipped outwards, with pink inside.
  for (const z of [-1, 1]) {
    const turn = new THREE.Euler(z * 0.45, z * -0.55, 0), out = new THREE.Vector3(1, 0, 0).applyEuler(turn);
    const at = [-0.07, 0.17, z * 0.245];
    h.add('bead', fur, at, [0.045, 0.15, 0.15], turn.toArray().slice(0, 3));
    h.add('bead', PINK, [at[0] + out.x * 0.03, at[1] + out.y * 0.03, at[2] + out.z * 0.03], [0.025, 0.105, 0.105], turn.toArray().slice(0, 3));
  }
  // Thick brows, so he can look serious about seasoning.
  for (const z of [-1, 1]) h.add('bead', beard, [0.205, 0.185, z * 0.165], [0.085, 0.03, 0.065], [z * 0.25, 0, -0.15]);
  // The beard: full along the jaw from ear to ear, trimmed to a short point at the chin.
  h.add('ball', beard, [0.1, -0.16, 0], [0.21, 0.15, 0.235]);
  for (const z of [-1, 1]) {
    h.add('bead', beard, [0.02, -0.06, z * 0.205], [0.11, 0.15, 0.075], [z * 0.2, 0, 0.15]); // sideburn into cheek
    h.add('bead', beard, [0.16, -0.12, z * 0.16], [0.12, 0.11, 0.09]);
  }
  h.add('bead', beard, [0.21, -0.27, 0], [0.13, 0.12, 0.15], [0, 0, 0.35]);
  h.add('bead', beard, [0.25, -0.35, 0], [0.07, 0.07, 0.085], [0, 0, 0.4]);
  // Little curls catching the light, so it reads as hair and not a mask.
  for (let q = 0; q < 9; q++) {
    const a = -1.1 + (q / 8) * 2.2, z = Math.sin(a) * 0.2, y = -0.2 - Math.cos(a) * 0.07;
    h.add('blob', beardHi, [0.18 + Math.cos(a) * 0.05, y, z], [0.04, 0.03, 0.035]);
  }
  // The moustache sits on top of the snout's lower edge and joins the beard.
  for (const z of [-1, 1]) h.add('bead', beard, [0.4, -0.115, z * 0.055], [0.09, 0.03, 0.06], [z * 0.5, 0, -0.3]);
  // The toque: a band, then a tall pleated puff.
  h.add('tube', hat, [-0.02, 0.235, 0], [0.235, 0.12, 0.235], [0, 0, 0.1]);
  h.add('tube', '#e6e1d6', [-0.015, 0.18, 0], [0.24, 0.015, 0.24], [0, 0, 0.1]);
  h.add('ball', hat, [-0.06, 0.42, 0], [0.27, 0.17, 0.27], [0, 0, 0.1]);
  for (let q = 0; q < 6; q++) {
    const a = (q / 6) * TAU;
    h.add('bead', hat, [-0.065 + Math.cos(a) * 0.15, 0.45, Math.sin(a) * 0.15], [0.14, 0.15, 0.14]);
  }
  h.add('bead', hat, [-0.075, 0.55, 0], [0.18, 0.11, 0.18]);
}

/** Whiskers live apart from the head so they can twitch when he sniffs. */
export function makeWhiskers() {
  const w = new Builder();
  for (const z of [-1, 1]) for (const [y, fan] of [[0.02, 0.25], [-0.01, 0], [-0.04, -0.22]]) {
    w.add('box', '#f6efe6', [0.05, y, z * 0.1], [0.24, 0.007, 0.007], [z * fan * 0.6, z * -0.75, fan * 0.3]);
  }
  const g = new THREE.Group();
  g.add(w.mesh({ cast: false, receive: false }));
  g.position.set(0.43, -0.07, 0);
  return g;
}

// A point on the body's main egg, so trim can hug it: a goes round, v goes up.
const onBody = (a, v, grow = 1) => {
  const x = 0.45 * grow * Math.cos(v) * Math.cos(a), y = 0.4 * grow * Math.sin(v), z = 0.38 * grow * Math.cos(v) * Math.sin(a), c0 = Math.cos(0.18), s0 = Math.sin(0.18);
  return [x * c0 - y * s0, 0.33 + x * s0 + y * c0, z];
};

/** The chef's jacket on top of the white body: double row of buttons, a hem and the shemagh at the neck. */
export function chefTop(b, c) {
  const [red, white] = c.shemagh;
  b.add('tube', '#e6e1d6', [0.02, 0.0, 0], [0.25, 0.05, 0.22], [0, 0, 0.18]); // hem
  // The jacket wraps across, so the buttons sit off centre in two rows.
  for (const a of [0.12, 0.42]) for (const v of [-0.15, 0.1, 0.33]) b.add('blob', c.button, onBody(a, v, 1.02), [0.03, 0.03, 0.03]);
  for (let q = 0; q <= 8; q++) { const v = -0.35 + q * 0.09; b.add('box', '#e6e1d6', onBody(0.27 - v * 0.15, v, 1.015), [0.02, 0.06, 0.012], [0, -0.3, 0]); } // the fold line
  // The shemagh: checked red and white round the neck, knotted at the front with two tails.
  const ring = new THREE.Euler(0, 0, -0.28), hub = new THREE.Vector3(0.235, 0.735, 0);
  for (let row = 0; row < 2; row++) for (let q = 0; q < 18; q++) {
    const a = (q / 18) * TAU, p = new THREE.Vector3(Math.cos(a) * 0.215, -0.03 + row * 0.055, Math.sin(a) * 0.225).applyEuler(ring).add(hub);
    b.add('box', (q + row) % 2 ? red : white, p.toArray(), [0.078, 0.058, 0.078], [0, -a, -0.28]);
  }
  b.add('bead', red, [0.45, 0.67, 0], [0.065, 0.06, 0.075]); // the knot
  for (const z of [-1, 1]) {
    b.add('cone', red, [0.48, 0.55, z * 0.05], [0.07, 0.19, 0.035], [z * 0.25, 0, Math.PI - 0.25]);
    for (const d of [0.05, 0.11]) b.add('blob', white, [0.47 + d * 0.25, 0.62 - d, z * (0.05 + d * 0.06)], [0.014, 0.014, 0.03]);
  }
}

/** Sleeve and paw; the hand with z = 1 holds the wooden spoon. */
export function chefSleeve(w, c, z) {
  w.add('ball', c.body, [-0.09, -0.11, z * 0.02], [0.25, 0.19, 0.09], [0, 0, 0.3]);
  w.add('tube', '#e6e1d6', [-0.24, -0.17, z * 0.02], [0.075, 0.04, 0.075], [0, 0, 1.2]); // cuff
  w.add('bead', c.head, [-0.3, -0.2, z * 0.025], [0.085, 0.07, 0.06], [0, 0, 0.45]);
  for (const q of [-1, 0, 1]) w.add('blob', PINK, [-0.36, -0.22 + q * 0.025, z * 0.03], [0.025, 0.016, 0.02]);
  if (z !== 1) return;
  w.add('tube', WOOD, [-0.24, -0.38, z * 0.065], [0.02, 0.36, 0.02], [0, 0, -0.45]);
  w.add('bead', WOOD, [-0.16, -0.565, z * 0.065], [0.06, 0.085, 0.035], [0, 0, -0.45]);
  w.add('bead', WOOD_DARK, [-0.155, -0.57, z * 0.085], [0.04, 0.06, 0.012], [0, 0, -0.45]);
}

/** Checked chef trousers and long pink rat feet. */
export function chefLeg(l, c, legLen, z) {
  const y = -legLen, h = legLen - 0.06;
  l.add('tube', c.trousers[0], [0, -h / 2, 0], [0.09, h, 0.09]);
  for (let q = 0; q < 4; q++) for (let s = 0; s < 4; s++) {
    const a = (s / 4) * TAU + (q % 2) * 0.8;
    l.add('box', c.trousers[1], [Math.cos(a) * 0.088, -0.04 - q * (h / 4.2), Math.sin(a) * 0.088], [0.03, 0.03, 0.012], [0, -a + Math.PI / 2, 0]);
  }
  l.add('tube', PINK_DARK, [0.01, y + 0.06, 0], [0.04, 0.08, 0.04]);
  l.add('bead', PINK, [0.06, y + 0.025, 0], [0.13, 0.03, 0.055]);
  for (const q of [-1, 0, 1]) l.add('blob', PINK, [0.165, y + 0.022, q * 0.03], [0.025, 0.02, 0.016]);
}

/** A long, tapering pink tail that curls up behind him; the fox's favourite. */
export function ratTail(t) {
  const P = (s) => [-0.4 - s * 0.62, 0.22 + Math.sin(s * 2.2) * 0.32 - s * s * 0.1, Math.sin(s * 3) * 0.06];
  const N = 12;
  for (let q = 0; q < N; q++) {
    const a = P(q / N), b = P((q + 1) / N), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
    const r = 0.038 - (q / N) * 0.026, turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize()));
    t.add('tube', q % 2 ? PINK : PINK_DARK, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [r, len * 1.08, r], [turn.x, turn.y, turn.z]);
  }
  t.add('bead', PINK, P(1), 0.013);
}

/**
 * Abdula's own moves. Cheering, he waves the spoon over his head and does a proud little stir-step;
 * standing about, he sniffs the air now and then and his whiskers twitch.
 * Returns the numbers birds.js uses, or null to leave the pose as it was.
 */
export function chefMoves(pose, t) {
  if (pose === 'cheer') {
    const q = Math.sin(t * 7);
    return { bob: Math.abs(q) * 0.15, roll: Math.sin(t * 3.5) * 0.1, look: 0.9, nod: 0.12 + q * 0.06, flap: 0.35, l0: Math.max(0, q) * 0.6, l1: Math.max(0, -q) * 0.6, lean: -0.05, spoon: 3.0 + Math.sin(t * 13) * 0.4, sniff: 0 };
  }
  if (pose === 'idle') {
    const s = (t % 3.4) < 0.55 ? 1 : 0; // a quick sniff every few seconds
    return { sniff: s, nod: s ? Math.sin(t * 38) * 0.05 + 0.08 : null };
  }
  if (pose === 'run') return { spoon: 0.15, sniff: 0 };
  return null;
}
