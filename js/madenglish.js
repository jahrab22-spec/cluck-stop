// Everything only Mad English has: a huge wild mane of red curls that bounces with every jolt, big round
// statement glasses (one big eye and one small one behind them), lashes, lips and gold hoops, and a flared
// polka-dot tea dress with puffed sleeves, a Peter Pan collar, a sash tied in a big bow and odd stockings.
// She can't keep still, and when she wins she loses it completely.
import { THREE } from './gfx.js';
import { Curls } from './glam.js';
import { hug, facing, toes, bump, jolt, band, eggAt } from './kungfu.js';

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);

/** The skirt: from the waist, flaring out to a scalloped hem. a goes round from the front, v from the hem (0) up to the waist (1). */
function skirtAt(a, v, out = 0) {
  const top = eggAt(a, -0.42, 1.04), wave = 1 + 0.05 * Math.cos(a * 10) * (1 - v), r = (0.5 - 0.3 * v ** 0.8) * wave;
  const hem = [0.03 + Math.cos(a) * r, -0.09 + 0.03 * Math.cos(a * 10) * (1 - v), Math.sin(a) * r * 0.93];
  const k = v ** 1.6, p = [hem[0] + (top[0] - hem[0]) * k, hem[1] + (top[1] - hem[1]) * v, hem[2] + (top[2] - hem[2]) * k];
  const n = new THREE.Vector3(Math.cos(a), 0.75, Math.sin(a)).normalize();
  return p.map((q, i) => q + n.getComponent(i) * out);
}

function top(b, c) {
  const [dress, deep] = c.dress;
  // The skirt, inside and out, with a darker lining and a white trim at the hem.
  const N = 40, V = [0, 0.08, 0.3, 0.6, 1];
  for (let k = 0; k < N; k++) for (let j = 0; j < V.length - 1; j++) {
    const a = (k / N) * TAU, z = ((k + 1) / N) * TAU, v0 = V[j], v1 = V[j + 1], col = j === 0 ? c.trim : dress;
    b.quad(skirtAt(a, v0), skirtAt(a, v1), skirtAt(z, v1), skirtAt(z, v0), col);
    b.quad(skirtAt(a, v0, -0.004), skirtAt(z, v0, -0.004), skirtAt(z, v1, -0.004), skirtAt(a, v1, -0.004), deep);
  }
  // Polka dots on skirt and bodice: little discs that lie flat on the cloth.
  for (let k = 0; k < 20; k++) {
    const a = k * 2.39996, v = 0.12 + ((k * 0.618) % 1) * 0.72, p = skirtAt(a, v, 0.004);
    b.add('oct', c.dots, p, [0.026, 0.004, 0.026], new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(Math.cos(a), 0.75, Math.sin(a)).normalize())).toArray().slice(0, 3));
  }
  for (let k = 0; k < 11; k++) { const a = k * 2.39996 + 0.7, y = 0.3 + ((k * 0.618) % 1) * 0.3; if (Math.abs(Math.sin(a)) < 0.35 && Math.cos(a) > 0) continue; b.add('oct', c.dots, hug(y, a, 0.003), [0.024, 0.004, 0.024], facing(a, Math.PI / 2)); }
  // The sash round the waist, tied at the back in a big bow with long tails.
  band(b, -0.5, -0.33, c.sash, 1.045);
  const bow = eggAt(Math.PI, -0.4, 1.08);
  b.add('bead', c.sash, bow, [0.05, 0.05, 0.05]);
  for (const s of [1, -1]) {
    b.add('bead', c.sash, [bow[0] - 0.03, bow[1] + 0.03, s * 0.1], [0.05, 0.08, 0.1], [s * 0.6, 0, -0.3]);
    b.add('box', c.sash, [bow[0] - 0.02, bow[1] - 0.12, s * 0.04], [0.02, 0.2, 0.06], [s * 0.15, 0, 0.25]);
  }
  // A round white collar, a red bow brooch at the throat, and little buttons down the bodice.
  for (const s of [1, -1]) b.add('bead', c.trim, [0.4, 0.735, s * 0.08], [0.06, 0.025, 0.1], [s * 0.35, 0, -0.6]);
  b.add('tube', c.trim, [0.24, 0.75, 0], [0.205, 0.03, 0.215], [0, 0, -0.28]);
  b.add('bead', c.sash, [0.455, 0.69, 0], [0.03, 0.03, 0.03]);
  for (const s of [1, -1]) b.add('bead', c.sash, [0.45, 0.69, s * 0.05], [0.025, 0.04, 0.05], [s * 0.5, 0, 0.2]);
  b.add('bead', c.gold, [0.47, 0.69, 0], [0.015, 0.02, 0.02]).add('bead', c.gem, [0.478, 0.69, 0], [0.01, 0.013, 0.013]);
  for (const y of [0.55, 0.46, 0.37]) b.add('bead', c.trim, hug(y, 0, 0.008), [0.016, 0.018, 0.018]);
}

function face(h, c) {
  // A beak open in a grin, painted lips round it.
  h.add('cone', c.beak, [0.34, -0.015, 0], [0.09, 0.24, 0.1], [0, 0, -Math.PI / 2 + 0.12]);
  h.add('cone', c.beakLow, [0.3, -0.1, 0], [0.06, 0.15, 0.07], [0, 0, -Math.PI / 2 - 0.35]);
  for (const s of [1, -1]) h.add('bead', c.lips[0], [0.29, -0.04, s * 0.04], [0.05, 0.03, 0.05], [0, -s * 0.35, 0]);
  h.add('bead', c.lips[1], [0.27, -0.115, 0], [0.05, 0.03, 0.065], [0, 0, -0.35]);
  h.add('bead', c.blush, [0.2, -0.1, 0.19], [0.045, 0.035, 0.04]).add('bead', c.blush, [0.2, -0.1, -0.19], [0.045, 0.035, 0.04]);
  // Brows that have given up agreeing, peeping over the frames.
  for (const [z, lift, tilt] of [[1, 0.12, 0.5], [-1, 0.03, -0.4]]) h.add('bead', c.brow, [0.2, 0.22 + lift * 0.5, z * 0.17], [0.07, 0.018, 0.035], [z * 0.3, z * 0.5, tilt]);
  // Big round glasses: thick frames round each eye, a bridge over the beak and arms back to her ears.
  const [frame, rim] = c.glasses, ring = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const z of [-1, 1]) {
    const d = new THREE.Vector3(0.78, 0.12, z * 0.62).normalize(), mid = new THREE.Vector3(0.15, 0.07, z * 0.19).addScaledVector(d, 0.105), R = z > 0 ? 0.15 : 0.13;
    q.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d); e.setFromQuaternion(q);
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * TAU; ring.set(0, Math.cos(a) * R, Math.sin(a) * R).applyQuaternion(q).add(mid);
      const t = new THREE.Euler().setFromQuaternion(q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(a, 0, 0))));
      h.add('box', k % 4 ? frame : rim, ring.toArray(), [0.035, 0.034, (TAU * R) / 24 + 0.008], [t.x, t.y, t.z]);
    }
    const out = new THREE.Vector3(0, 0, z * R).applyQuaternion(q).add(mid);
    h.add('box', frame, [out.x - 0.12, out.y + 0.01, out.z * 0.96], [0.26, 0.025, 0.022], [0, z * 0.25, 0]); // arm
    h.add('bead', rim, [out.x, out.y + 0.035, out.z], [0.022, 0.022, 0.022]);
  }
  h.add('box', frame, [0.31, 0.12, 0], [0.03, 0.03, 0.12]); // bridge
}

/** One big eye and one small one, looking two ways at once, both with lashes. */
function eye(w, p, z, c) {
  const big = z > 0, s = big ? 1.22 : 0.85;
  w.add('ball', '#ffffff', [0, big ? 0.01 : -0.01, 0], [0.1 * s, 0.11 * s, 0.075 * s]);
  p.add('bead', c.eye, [0.055 * s, big ? 0.01 : 0.025, z * 0.02 * s + (big ? 0 : -0.02)], [0.038 * s, 0.042 * s, 0.04 * s]);
  for (let j = 0; j < 3; j++) w.add('spike', c.lash, [0.035 - j * 0.035, 0.1 * s + 0.01, z * (0.01 + j * 0.02) * s], [0.013, 0.07 * s, 0.013], [z * (0.25 + j * 0.3), 0, 0.3 + j * 0.35]);
}

/** One springy curl from a point on the scalp, up and out, then wherever it likes: azimuth 0 at the beak. */
function curl(g, c, deg, k, { top = 0.2, lift = 0.25, out = 0.52, end = -0.3, r = 0.1, flick = 0.1, loose = 1, from = 0.12 }) {
  const a = (deg * Math.PI) / 180, x = Math.cos(a), z = Math.sin(a), X = -0.05, light = c.curl[k % 3 === 0 ? 1 : 0];
  g.ringlet([[x * from + X, top, z * from], [x * out * 0.75 + X, top + lift, z * out * 0.75], [x * out * 1.1 + X, (top + end) / 2 + 0.05, z * out * 1.1], [x * (out + flick) + X, end, z * (out + flick)]], r, light, c.curl[2], (k * 0.37) % 1, loose);
}

/** The hair: a big, wild cloud of springy red curls, piled high and bursting out at the sides, loose at the ends. */
function hair(c) {
  const g = new Curls();
  g.add('bead', c.curl[2], [-0.08, 0.12, 0], [0.31, 0.29, 0.33]).loose(0, 0);
  let k = 0;
  // Long springs round the sides and back, flaring out wide.
  for (const d of [80, 100, 122, 145, 165]) for (const s of [1, -1]) curl(g, c, d * s, k++, { end: -0.34 + (k % 3) * 0.06, out: 0.5 + (k % 2) * 0.06, r: 0.1, flick: 0.12 });
  curl(g, c, 180, k++, { end: -0.3, out: 0.48 });
  // Shorter ones over them, springing up and out for volume.
  for (const d of [62, 95, 130, 160]) for (const s of [1, -1]) curl(g, c, d * s, k++, { top: 0.27, lift: 0.3, out: 0.42, end: 0.12 + (k % 3) * 0.05, r: 0.12, flick: 0.14, loose: 0.75 });
  // A high pile on top, and a few that won't lie down at all.
  for (const d of [0, 72, 144, 216, 288]) curl(g, c, d + 20, k++, { top: 0.32, lift: 0.22, out: 0.2, end: 0.42, r: 0.115, flick: 0.1, loose: 0.4, from: 0.02 });
  for (const s of [1, -1]) curl(g, c, 45 * s, k++, { top: 0.28, lift: 0.14, out: 0.3, end: 0.2, r: 0.08, flick: 0.08, loose: 0.3, from: 0.08 }); // the fringe
  for (const z of [-1, 1]) g.hoop(c.gold, [0.0, -0.21, z * 0.27], 0.055, 0.016).loose(0.5, 0.25); // gold hoops that swing
  return g.mesh();
}

function sleeve(w, c, z) { // a puffed sleeve with a white band, then the feathered arm and hand
  w.add('bead', c.head, [-0.11, -0.12, z * 0.02], [0.22, 0.15, 0.07], [0, 0, 0.3]);
  w.add('bead', c.dress[0], [-0.02, -0.04, z * 0.03], [0.13, 0.12, 0.1]);
  w.add('tube', c.trim, [-0.08, -0.08, z * 0.03], [0.1, 0.022, 0.1], [0, 0, 0.9]);
  w.add('bead', c.head, [-0.3, -0.2, z * 0.02], [0.08, 0.07, 0.055], [0, 0, 0.45]);
  w.add('tube', c.gold, [-0.24, -0.18, z * 0.02], [0.06, 0.015, 0.06], [0, 0, 1.2]); // a bangle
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
