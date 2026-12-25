// Everything only Irie has: locs that swing, a knitted tam, a tracksuit and a skank for a win.
import { THREE } from './gfx.js';
import { Curls } from './glam.js';

const TAU = Math.PI * 2;
/** One loc down the curve a, b, c, d: a soft rope, a little knobbly, with a bead near its end. */
function loc(g, pts, r, light, dark, late, bead) {
  const path = new THREE.CubicBezierCurve3(...pts.map((p) => new THREE.Vector3(...p))), N = 6, M = 9, hi = new THREE.Color(light), lo = new THREE.Color(dark);
  const side = new THREE.Vector3(0.3, 0.1, 1).normalize(), rings = [];
  for (let k = 0; k <= M; k++) {
    const s = k / M, t = path.getTangentAt(s), n = new THREE.Vector3().crossVectors(side, t).normalize(), m = new THREE.Vector3().crossVectors(t, n), at = path.getPointAt(s);
    const fat = r * (k === M ? 0.35 : 1 - 0.18 * s) * (k % 2 ? 1.12 : 0.92);
    rings.push(Array.from({ length: N }, (_, q) => { const a = (q / N) * TAU, out = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(m, Math.sin(a)); return { p: at.clone().addScaledVector(out, fat), n: out, c: k % 2 ? hi : lo, w: s ** 1.4 }; }));
  }
  for (let k = 0; k < M; k++) for (let q = 0; q < N; q++) {
    const a = rings[k][q], b = rings[k][(q + 1) % N], c = rings[k + 1][(q + 1) % N], d = rings[k + 1][q];
    for (const v of [a, b, c, a, c, d]) g.point(v.p, v.n, v.c, v.w, late);
  }
  if (bead) { const w = 0.82 ** 1.4; g.loose(w, late).add('tube', bead, path.getPointAt(0.82).toArray(), [r * 1.25, 0.03, r * 1.25]).loose(w, late); }
}
export function makeLocs(c) {
  const g = new Curls(), beads = [c.flag[0], null, c.flag[1], null, c.flag[2], null, null];
  let k = 0;
  for (const [ring, n, from, drop, r] of [[0.3, 10, 66, -0.42, 0.058], [0.25, 7, 84, -0.27, 0.062]]) for (let q = 0; q < n; q++) {
    const a = ((from + ((360 - from * 2) * q) / (n - 1)) * Math.PI) / 180, x = Math.cos(a), z = Math.sin(a), end = drop + ((q * 7) % 3) * 0.045;
    loc(g, [[x * ring * 0.75 - 0.03, 0.16, z * ring * 0.8], [x * (ring + 0.1) - 0.03, 0.12, z * (ring + 0.1)], [x * (ring + 0.12) - 0.03, -0.1, z * (ring + 0.1)], [x * (ring + 0.13) - 0.04, end, z * (ring + 0.09)]], r, c.locs[0], c.locs[1], (k * 0.37) % 1, beads[k++ % beads.length]);
  }
  // The tam: red, gold and green rounds, slouching at the back.
  const [red, gold, green] = c.flag, tip = [0, 0, 0.16];
  g.loose(0, 0);
  g.add('tube', '#1c1a20', [-0.01, 0.17, 0], [0.272, 0.045, 0.278], tip);
  g.add('ball', red, [-0.035, 0.225, 0], [0.315, 0.085, 0.322], tip).add('ball', gold, [-0.055, 0.285, 0], [0.32, 0.09, 0.325], tip).add('ball', green, [-0.085, 0.345, 0], [0.285, 0.1, 0.29], tip);
  g.add('ball', red, [-0.115, 0.405, 0], [0.18, 0.075, 0.185], tip).add('ball', gold, [-0.125, 0.45, 0], [0.085, 0.05, 0.085], tip);
  return g.mesh();
}

/** The top half of the tracksuit, zip, stripes and the headphones round the neck. */
export function trackTop(b, c) {
  const [red, gold, green] = c.flag, tip = [0, 0, 0.18];
  // Three bands that hug the body all the way round.
  const at = (a, v) => { const x = 0.468 * Math.cos(v) * Math.cos(a), y = 0.415 * Math.sin(v), z = 0.397 * Math.cos(v) * Math.sin(a), c0 = Math.cos(0.18), s0 = Math.sin(0.18); return [x * c0 - y * s0, 0.33 + x * s0 + y * c0, z]; };
  [red, gold, green].forEach((col, k) => { const v = 0.16 - k * 0.13; for (let q = 0; q < 30; q++) { const a = (q / 30) * TAU, z = a + TAU / 30; b.quad(at(a, v), at(a, v + 0.115), at(z, v + 0.115), at(z, v), col); } });
  b.add('tube', c.trim, [0.02, 0.0, 0], [0.24, 0.05, 0.21], tip); // hem
  b.add('tube', c.wing, [0.235, 0.735, 0], [0.205, 0.1, 0.215], [0, 0, -0.28]).add('tube', c.trim, [0.248, 0.782, 0], [0.208, 0.018, 0.218], [0, 0, -0.28]); // collar
  for (let k = 0; k < 7; k++) { const a = -0.55 + k * 0.23; b.add('box', '#f2f4f8', [0.06 + Math.cos(a) * 0.4, 0.4 + Math.sin(a) * 0.36, 0], [0.03, 0.06, 0.028], [0, 0, a]); } // zip
  b.add('tube', '#2b2d38', [0.2, 0.81, 0], [0.262, 0.03, 0.275], [0, 0, -0.3]);
  for (const s of [1, -1]) b.add('tube', gold, [0.37, 0.71, s * 0.2], [0.082, 0.07, 0.082], [Math.PI / 2, 0.5 * s, 0]).add('tube', '#1c1a20', [0.375, 0.71, s * 0.232], [0.06, 0.05, 0.06], [Math.PI / 2, 0.5 * s, 0]);
}
export function trackSleeve(w, c, z) {
  w.add('ball', c.wing, [-0.09, -0.11, z * 0.02], [0.25, 0.19, 0.085], [0, 0, 0.3]).add('ball', c.head, [-0.29, -0.19, z * 0.02], [0.12, 0.085, 0.055], [0, 0, 0.45]);
  c.flag.forEach((col, k) => w.add('ball', col, [-0.055 - k * 0.012, -0.055 - k * 0.055, z * 0.055], [0.2 - k * 0.012, 0.02, 0.062], [0, 0, 0.34]));
}
export function trackLeg(l, c, legLen, z) {
  const y = -legLen, h = legLen - 0.09;
  l.add('tube', c.wing, [0, -h / 2, 0], [0.088, h + 0.04, 0.088]).add('tube', c.wing, [0, y + 0.115, 0], [0.096, 0.05, 0.096]);
  c.flag.forEach((col, k) => l.add('box', col, [0.03 - k * 0.03, -h / 2, z * 0.084], [0.026, h, 0.018]));
  l.add('bead', '#ffffff', [0.065, y + 0.075, 0], [0.12, 0.058, 0.077]).add('tube', c.flag[0], [0.105, y + 0.018, 0], [0.085, 0.036, 0.08]).add('box', c.flag[0], [0.02, y + 0.018, 0], [0.18, 0.036, 0.155]);
  l.add('bead', c.flag[2], [0.03, y + 0.085, z * 0.055], [0.05, 0.022, 0.03]);
}
