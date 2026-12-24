// Everything only Pumpkin has: corkscrew curls that swing, make-up, an outfit and the attitude.
import { THREE, Builder, fading } from './gfx.js';

const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
const lo = new THREE.Color(), hi = new THREE.Color();
/** Adds a shape that fades from one colour at its bottom to another at its top. */
function sheen(b, shape, from, to, at, size, turn) {
  const n = b.pos.length, y = Array.isArray(size) ? size[1] : size, k0 = shape === 'dome' ? 0 : -1;
  b.add(shape, from, at, size, turn);
  lo.set(from); hi.set(to);
  for (let i = n; i < b.pos.length; i += 3) { const k = Math.max(0, Math.min(1, ((b.pos[i + 1] - at[1]) / y - k0) / (1 - k0))); for (const [j, q] of ['r', 'g', 'b'].entries()) b.col[i + j] = lo[q] + (hi[q] - lo[q]) * k; }
  return b;
}

/* ---------- curls: one mesh, bent on the graphics chip, so every ringlet can bounce for one draw call ---------- */

const swing = { uSwing: { value: new THREE.Vector3() }, uLate: { value: new THREE.Vector3() }, uTwist: { value: new THREE.Vector3() }, uFlare: { value: 0 } };
// Shared by every Pumpkin and never disposed, so opening the shop doesn't rebuild it. Each one sets its swing just before it is drawn.
const curlPaint = fading(new THREE.MeshLambertMaterial({ vertexColors: true }));
const fade = curlPaint.onBeforeCompile;
curlPaint.onBeforeCompile = (sh) => {
  fade(sh);
  Object.assign(sh.uniforms, swing);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec2 hang; uniform vec3 uSwing, uLate, uTwist; uniform float uFlare;')
    .replace('#include <begin_vertex>', `vec3 transformed = position + hang.x * (mix(uSwing, uLate, hang.y) + cross(uTwist, position) + vec3(position.x, abs(position.y) * 0.5, position.z) * uFlare);`);
};

/** Like Builder, but every point also knows how loosely it hangs (0 to 1) and how late it follows. */
class Curls extends Builder {
  constructor() { super(); this.hang = []; }
  loose(w, late) { while (this.hang.length < (this.pos.length / 3) * 2) this.hang.push(w, late); return this; }
  point(p, n, c, w, late) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(c.r, c.g, c.b); this.hang.push(w, late); }

  /** A corkscrew down the curve a, b, c, d: a coiled ridge with a dark valley between the turns. */
  ringlet([a, b, c, d], r, light, dark, late, loose = 1, cuff = null) {
    const N = 8, path = new THREE.CubicBezierCurve3(...[a, b, c, d].map((p) => new THREE.Vector3(...p))), turns = Math.round((path.getLength() / r / 1.35) * N) / N;
    const side = new THREE.Vector3(d[2] - a[2], 0, a[0] - d[0]).normalize(), L = new THREE.Color(light), D = new THREE.Color(dark);
    const at = (i, off) => { // off: -0.5 and 0.5 are the valleys, 0 the ridge
      const s = Math.max(0, Math.min(1, (i / N + off) / turns)), t = path.getTangentAt(s), n = new THREE.Vector3().crossVectors(side, t).normalize(), m = new THREE.Vector3().crossVectors(t, n);
      const ang = (i / N) * TAU, out = n.multiplyScalar(Math.cos(ang)).addScaledVector(m, Math.sin(ang));
      const fat = r * (1 - 0.3 * s * s) * Math.min(1, 0.6 + s * 4) * Math.min(1, (1 - s) * turns * 1.3);
      return { p: path.getPointAt(s).addScaledVector(out, fat * (off ? 0.55 : 1)), n: off ? out.clone().multiplyScalar(0.5).addScaledVector(t, Math.sign(off) * 0.85).normalize() : out, c: off ? D : L, w: loose * s ** 1.4 };
    };
    for (let i = 0; i < turns * N; i++) for (const off of [-0.5, 0.5]) {
      const q = [at(i, 0), at(i + 1, 0), at(i + 1, off), at(i, off)];
      for (const k of off > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) this.point(q[k].p, q[k].n, q[k].c, q[k].w, late);
    }
    if (cuff) { // a gold ring round the curl
      const s = 0.68, t = path.getTangentAt(s), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), t));
      this.loose(loose * s ** 1.4, late).add('tube', cuff, path.getPointAt(s).toArray(), [r * 0.9, 0.045, r * 0.9], [e.x, e.y, e.z]).loose(loose * s ** 1.4, late);
    }
    return this;
  }

  hoop(color, at, r, thick) {
    for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; this.add('box', color, [at[0] + Math.sin(a) * r, at[1] + Math.cos(a) * r, at[2]], [r * 0.5, thick, thick], [0, 0, -a]); }
    return this;
  }

  mesh(o) {
    this.loose(0, 0);
    const m = super.mesh({ ...o, material: curlPaint });
    m.geometry.setAttribute('hang', new THREE.Float32BufferAttribute(this.hang, 2));
    return m;
  }
}

/** Azimuths run from 0 at the beak to 180 at the back of the head. */
function ringletAt(g, deg, late, c, { top = 0.22, lift = 0.3, out = 0.46, end = -0.36, r = 0.1, flick = 0.03, loose = 1, from = 0.1, cuff }) {
  const a = (deg * Math.PI) / 180, x = Math.cos(a), z = Math.sin(a), X = -0.04;
  g.ringlet([[x * from + X, top, z * from], [x * out * 0.8 + X, top + lift, z * out * 0.8], [x * out * 1.15 + X, 0.12, z * out * 1.15], [x * (out + flick) + X, end, z * (out + flick)]], r, c.curl[late > 0.6 ? 1 : 0], c.curl[2], late, loose, cuff && c.gold);
}

/** A fine gold chain over the front of the curls, with a drop on the forehead. */
function headpiece(g, c) {
  const p = new THREE.Vector3(), t = new THREE.Vector3(), chain = (pts, links) => {
    const path = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));
    for (let k = 0; k < links; k++) { path.getPointAt((k + 0.5) / links, p); path.getTangentAt((k + 0.5) / links, t); g.add('box', c.gold, p.toArray(), [0.027, 0.027, 0.027 + (k % 2) * 0.022], [Math.PI / 4, 0, 0].map((r, i) => (i ? 0 : r + Math.atan2(-t.y, t.z)))); }
  };
  chain([[-0.02, 0.12, -0.52], [0.03, 0.36, -0.42], [0.06, 0.465, -0.2], [0.07, 0.49, 0], [0.06, 0.465, 0.2], [0.03, 0.36, 0.42], [-0.02, 0.12, 0.52]], 31);
  for (const [x, y] of [[0.12, 0.485], [0.17, 0.455], [0.215, 0.41], [0.248, 0.36], [0.27, 0.305]]) g.add('box', c.gold, [x, y, 0], [0.03, 0.036, 0.03], [0, Math.PI / 4, 0.8]);
  g.add('bead', c.gold, [0.282, 0.245, 0], [0.03, 0.05, 0.045]).add('bead', c.gem, [0.298, 0.243, 0], [0.026, 0.033, 0.029]).add('cone', c.gold, [0.285, 0.18, 0], [0.018, 0.05, 0.022], [Math.PI, 0, 0]).loose(0.05, 0);
}

export function makeHair(c) {
  const g = new Curls();
  g.add('bead', c.curl[2], [-0.135, 0.06, 0], [0.3, 0.3, 0.315]).loose(0, 0);
  // Long ones all round, shorter ones over them for volume, and a pile on top.
  for (const [k, d] of [84, 113, 142].entries()) for (const s of [1, -1]) ringletAt(g, d * s, (k * 0.37 + (s > 0 ? 0 : 0.5)) % 1, c, { end: -0.4 + k * 0.05, r: 0.108, out: 0.5, flick: 0.07, cuff: (k + s) % 2 === 0 || k === 2 });
  ringletAt(g, 180, 0.7, c, { end: -0.27, r: 0.108, out: 0.47, flick: 0.06 });
  for (const [k, d] of [72, 112, 156].entries()) for (const s of [1, -1]) ringletAt(g, d * s, (k * 0.41 + (s > 0 ? 0.65 : 0.1)) % 1, c, { top: 0.27, lift: 0.29, out: 0.45, end: -0.02, r: 0.132, flick: 0.16, loose: 0.8 });
  for (const [k, d] of [60, 180, 300].entries()) ringletAt(g, d, (k * 0.45) % 1, c, { top: 0.3, lift: 0.26, out: 0.17, end: 0.26, r: 0.115, flick: 0.08, loose: 0.35, from: 0 });
  for (const s of [1, -1]) ringletAt(g, 50 * s, s > 0 ? 0.7 : 0.2, c, { top: 0.27, lift: 0.18, out: 0.29, end: 0.17, r: 0.08, flick: 0.06, loose: 0.3, from: 0.06 }); // the fringe
  for (const s of [1, -1]) g.hoop(c.gold, [0.09, -0.27, s * 0.31], 0.092, 0.021).loose(0.55, 0.2);
  headpiece(g, c);
  return g.mesh();
}

/* ---------- how the curls move: they hang from the head on a spring and see only where it went ---------- */

const DOWN = new THREE.Vector3(0, -1, 0);
export function makeSwing() {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  const at = V(), was = V(), v = V(), v0 = V(), x = V(), xv = V(), aim = V(), turn = V(), turn0 = V(), tw = V(), twv = V(), late = V(), q = Q(), q0 = Q(), qi = Q(), dq = Q();
  let fresh = true, flare = 0;
  return {
    /** head: where the hair hangs. size: how big the bird is right now. */
    update(dt, head, size) {
      head.getWorldQuaternion(q);
      at.setFromMatrixPosition(head.matrixWorld);
      qi.copy(q).invert();
      if (fresh) { fresh = false; was.copy(at); q0.copy(q); }
      if (dt > 0) {
        const h = Math.min(dt, 0.034), soft = calm?.matches ? 0.4 : 1;
        v.subVectors(at, was).divideScalar(dt * size).clampLength(0, 13);
        dq.copy(q0).invert().multiply(q);
        turn.set(dq.x, dq.y, dq.z).multiplyScalar((dq.w < 0 ? -2 : 2) / dt).clampLength(0, 16);
        // Left behind by every change of speed, blown back by the wind, always hanging down.
        aim.copy(DOWN).applyQuaternion(q).negate().add(DOWN).multiplyScalar(0.09).addScaledVector(v, -0.011 * soft);
        xv.addScaledVector(v0.sub(v), 0.5 * soft).addScaledVector(aim.sub(x), 190 * h).multiplyScalar(Math.exp(-10 * h));
        x.addScaledVector(xv, h).clampLength(0, 0.2);
        twv.addScaledVector(turn0.sub(turn), 0.55 * soft).addScaledVector(tw, -150 * h).multiplyScalar(Math.exp(-9 * h));
        tw.addScaledVector(twv, h).clampLength(0, 0.55);
        flare += (Math.min(0.42, turn.y * turn.y * 0.004) * soft - flare) * (1 - Math.exp(-7 * h));
        v0.copy(v); turn0.copy(turn); was.copy(at); q0.copy(q);
        late.lerp(aim.copy(x).applyQuaternion(qi), 1 - Math.exp(-11 * h));
      }
      swing.uSwing.value.copy(x).applyQuaternion(qi);
      swing.uLate.value.copy(late);
      swing.uTwist.value.copy(tw);
      swing.uFlare.value = flare;
    },
  };
}

/* ---------- face ---------- */

export function makeUp(h, c) {
  h.add('ball', c.body, [-0.015, -0.015, 0], [0.25, 0.25, 0.305]); // a wider face, so the kohl has somewhere to go
  h.add('cone', c.beak, [0.33, -0.035, 0], [0.075, 0.16, 0.09], [0, 0, -Math.PI / 2 - 0.1]);
  for (const s of [1, -1]) {
    h.add('bead', c.lips[0], [0.345, -0.103, s * 0.036], [0.056, 0.032, 0.056], [0, -s * 0.35, 0]);
    h.add('bead', c.blush, [0.215, -0.095, s * 0.18], [0.045, 0.04, 0.055]);
  }
  h.add('bead', c.lips[1], [0.335, -0.148, 0], [0.06, 0.038, 0.073]);
  h.add('bead', '#ffffff', [0.392, -0.092, 0.04], [0.01, 0.009, 0.02]).add('bead', '#ffffff', [0.386, -0.14, 0.028], [0.012, 0.009, 0.026]);
  h.add('bead', c.curl[2], [0.262, -0.155, 0.105], 0.012);
}

const EYE = [0.075, 0.122, 0.128];
/** A round patch on a ball of radius r, facing (yaw, pitch) and w wide. */
function patch(b, color, r, yaw, pitch, w) {
  const f = new THREE.Vector3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)), u = new THREE.Vector3(-Math.sin(yaw), 0, Math.cos(yaw)), v = new THREE.Vector3().crossVectors(u, f);
  const at = (a, k) => f.clone().multiplyScalar(Math.cos(w * k)).addScaledVector(u, Math.sin(w * k) * Math.cos(a)).addScaledVector(v, Math.sin(w * k) * Math.sin(a)).multiplyScalar(r).toArray();
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, z = a + TAU / 16; b.tri(at(0, 0), at(z, 0.6), at(a, 0.6), color); b.quad(at(a, 0.6), at(z, 0.6), at(z, 1), at(a, 1), color); }
  return b;
}
/** Almond eyes, modelled as round ones and squashed. The lid is a half shell that tips forward to close and back when she is startled. */
export function makeEyes(head, c) {
  return [-1, 1].map((s) => {
    const e = new THREE.Group(), out = { receive: false, cast: false }, ink = '#1d1026';
    const b = new Builder().add('ball', '#ffffff', [0, 0, 0], 1);
    patch(b, c.eye[1], 1.03, -s * 0.14, -0.1, 0.8); patch(b, c.eye[0], 1.045, -s * 0.14, -0.1, 0.68); patch(b, ink, 1.06, -s * 0.14, -0.1, 0.42); patch(b, '#ffffff', 1.075, 0.1, 0.2, 0.17); patch(b, '#ffffff', 1.075, -0.32, -0.36, 0.09);
    const rim = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r * s], under = (a, r, y) => { const [x, q, z] = rim(a, r, y); return [x * 0.34 + q * 0.94, q * 0.34 - x * 0.94, z]; }; // tipped down to the lower edge
    for (let k = 0; k < 4; k++) { const a = 0.15 + k * 0.3, p = [under(a, 1.05, -0.03), under(a + 0.3, 1.05, -0.03), under(a + 0.3, 1.05, 0.01 + k * 0.025), under(a, 1.05, -0.015 + k * 0.025)]; if (s > 0) b.quad(p[1], p[0], p[3], p[2], ink); else b.quad(p[0], p[1], p[2], p[3], ink); }
    e.add(b.mesh(out));
    const l = sheen(new Builder(), 'dome', c.lid[0], c.lid[1], [0, 0, 0], 1.13);
    for (let k = 0; k < 10; k++) { // a liner along the edge, thicker towards the outer corner
      const a = -1.35 + k * 0.3, b = a + 0.3, f = (q) => 0.1 + 0.1 * Math.max(0, q), p = [rim(a, 1.16, -0.06), rim(b, 1.16, -0.06), rim(b, 1.2, f(b)), rim(a, 1.2, f(a))];
      if (s > 0) l.quad(p[1], p[0], p[3], p[2], ink); else l.quad(p[0], p[1], p[2], p[3], ink);
    }
    for (const [a, len, up] of [[1.5, 1.1, 0.35], [1.12, 1.1, 0.75], [0.72, 0.9, 1]]) { const [x, , z] = rim(a, 1.12 + len * 0.36, 0); l.add('spike', ink, [x, 0.06 + up * len * 0.42, z], [0.13, len, 0.13], [s * (Math.PI / 2 - up) * Math.sin(a), 0, -(Math.PI / 2 - up) * Math.cos(a)]); }
    { const [x, , z] = rim(1.4, 1.42, 0); l.add('spike', ink, [x, 0.13, z], [0.24, 0.95, 0.17], [s * 1.12, 0, -0.1]); } // the wing
    const lid = l.mesh(out);
    e.add(lid);
    e.position.set(0.2, 0.06, s * 0.16);
    e.rotation.set(s * 0.32, -s * 0.64, 0, 'YXZ'); // lids slope down and out: dreamy, not cross
    head.add(e);
    return { e, lid };
  });
}
/** open: 0 shut, 1 at ease, more when startled. */
export function setEye({ e, lid }, size, open) {
  e.scale.set(EYE[0] * size, EYE[1] * size, EYE[2] * size);
  lid.rotation.z = -0.86 + Math.min(1.5, open) * 1.42;
}

/* ---------- outfit ---------- */

/** Cloth wrapped round her. rows go from the hem up: height, centre, half length, half width. open: how much of the front is left bare. */
function cloth(rows, open = 0, waves = 0) {
  return (a, v, out = 0) => { // a: 0 to 1 round from the front, v: 0 to 1 from hem to top
    const q = Math.max(0, Math.min(rows.length - 1.0001, v * (rows.length - 1))), i = Math.floor(q), f = q - i, r = rows[i].map((n, k) => n + (rows[i + 1][k] - n) * f), ang = open + a * (TAU - open * 2);
    const w = 1 + waves * Math.cos(ang * 9) * (1 - v), slope = (rows[i][2] - rows[i + 1][2]) / (rows[i + 1][0] - rows[i][0]), x = Math.cos(ang), z = Math.sin(ang), n = new THREE.Vector3(x / r[2], slope / r[2], z / r[3]).normalize();
    return { p: [r[1] + x * r[2] * w + n.x * out, r[0] + x * r[2] * 0.12 + n.y * out, z * r[3] * w + n.z * out], n: n.toArray() };
  };
}
/** Fills the cloth between two heights. shade picks the colour, low and high. */
function sew(b, at, N, v0, v1, low, high, a0 = 0, a1 = 1, out = 0) {
  lo.set(low); hi.set(high);
  for (let k = 0; k < N; k++) {
    const a = a0 + ((a1 - a0) * k) / N, z = a0 + ((a1 - a0) * (k + 1)) / N, q = [at(a, v0, out), at(a, v1, out), at(z, v1, out), at(z, v0, out)];
    for (const j of [0, 1, 2, 0, 2, 3]) { const c = j === 1 || j === 2 ? hi : lo; b.pos.push(...q[j].p); b.nor.push(...q[j].n); b.col.push(c.r, c.g, c.b); }
  }
}
/** An embroidered diamond that follows the cloth. */
function stitch(b, at, color, a, v, w, h) {
  const m = at(a, v, 0.022).p, p = [at(a - w, v, 0.013).p, at(a, v + h, 0.013).p, at(a + w, v, 0.013).p, at(a, v - h, 0.013).p];
  for (let k = 0; k < 4; k++) b.tri(m, p[k], p[(k + 1) % 4], color);
}
/** An embroidered drop, point up, like the one on her forehead. */
function drop(b, at, color, a, v, w, h, out) {
  const p = (k) => { const q = (k / 14) * TAU; return at(a + Math.sin(q) * Math.sin(q / 2) ** 1.4 * w * 1.2, v + Math.cos(q) * h, out).p; }, m = at(a, v - h * 0.25, out + 0.004).p;
  for (let k = 0; k < 14; k++) b.tri(m, p(k), p(k + 1), color);
}

/** An open cropped jacket and a flowing skirt, both edged in gold, with layered necklaces and a little bag. */
export function dress(b, c) {
  const [light, deep] = c.jacket, coat = cloth([[0.5, 0.01, 0.505, 0.43], [0.58, 0.035, 0.465, 0.395], [0.67, 0.075, 0.4, 0.34], [0.75, 0.11, 0.315, 0.28], [0.81, 0.135, 0.235, 0.23]], 0.72);
  const gown = cloth([[0.26, -0.01, 0.478, 0.413], [0.36, 0.002, 0.478, 0.413], [0.48, 0.005, 0.48, 0.402], [0.59, 0.075, 0.41, 0.345], [0.69, 0.15, 0.3, 0.27]]);
  sew(b, gown, 24, 0, 1, c.skirt[0], c.skirt[0]);
  for (const [v0, v1, l, h] of [[0.12, 0.4, deep, deep], [0.4, 0.92, deep, light]]) sew(b, coat, 22, v0, v1, l, h, 0.04, 0.96);
  sew(b, coat, 22, 0, 0.12, c.gold, c.gold); sew(b, coat, 22, 0.92, 1, c.gold, c.gold);
  for (const a of [0, 0.96]) sew(b, coat, 1, 0.12, 0.92, c.gold, c.gold, a, a + 0.04);
  // A gold band down the front of the gown, as on a caftan, and drops embroidered on the back of the jacket.
  sew(b, gown, 2, 0, 0.93, c.trim, c.trim, -0.017, 0.017, 0.012);
  drop(b, coat, c.gold, 0.5, 0.5, 0.085, 0.33, 0.012); drop(b, coat, deep, 0.5, 0.47, 0.06, 0.23, 0.02); drop(b, coat, c.gold, 0.5, 0.42, 0.032, 0.12, 0.028);
  for (const s of [1, -1]) {
    drop(b, coat, c.gold, 0.5 + s * 0.115, 0.42, 0.034, 0.16, 0.014);
    for (let k = 1; k < 7; k++) stitch(b, coat, c.gold, 0.5 + s * (k - 0.5) * 0.062, 0.18, 0.012, 0.04);
  }
  // Cut straighter in front, so the hem doesn't look over an edge her toes haven't reached.
  const skirt = cloth([[-0.03, -0.055, 0.555, 0.555], [0.05, -0.045, 0.54, 0.525], [0.15, -0.03, 0.51, 0.465], [0.27, -0.01, 0.475, 0.41]], 0, 0.045);
  sew(b, skirt, 36, 0.1, 0.36, c.skirt[1], c.skirt[0]); sew(b, skirt, 36, 0.36, 1, c.skirt[0], c.skirt[0]); sew(b, skirt, 36, 0, 0.1, c.trim, c.trim);
  sew(b, (a, v) => { const q = skirt(1 - a, v); return { p: q.p, n: q.n.map((n) => -n) }; }, 18, 0, 1, c.skirt[1], c.skirt[1]); // the lining
  sew(b, skirt, 2, 0, 1, c.trim, c.trim, -0.018, 0.018, 0.012);
  for (let k = 0; k < 18; k++) stitch(b, skirt, c.jacket[0], (k + 0.5) / 18, 0.25, 0.013, 0.075);
  for (const v of [0.3, 0.55, 0.8]) stitch(b, skirt, c.jacket[0], 0, v, 0.009, 0.07);
  b.add('tube', c.trim, [-0.01, 0.275, 0], [0.5, 0.05, 0.434], [0, 0, 0.12]);
  for (const [r, y, n] of [[0.2, 0.71, 9], [0.27, 0.65, 11]]) for (let k = 0; k < n; k++) { const a = -1.15 + (k / (n - 1)) * 2.3, d = Math.cos(a); b.add('box', c.gold, [0.2 + d * (r + 0.05), y - d * (r * 0.42), Math.sin(a) * (r + 0.02)], [0.03, 0.036, 0.036], [Math.PI / 4, -a, 0]); }
  b.add('bead', c.gold, [0.515, 0.505, 0], [0.025, 0.045, 0.045]).add('bead', c.jacket[0], [0.533, 0.505, 0], [0.015, 0.026, 0.026]);
  b.add('box', c.bag[0], [-0.3, 0.2, 0.47], [0.19, 0.14, 0.07], [0, 0.5, 0]).add('box', c.bag[1], [-0.305, 0.235, 0.483], [0.2, 0.06, 0.075], [0, 0.5, 0]);
}

/** A fan of her own yellow feathers, dipped in emerald, laid flat so it reads from above and tied on with a sash. */
export function bustle(b, c) {
  hi.set(c.jacket[0]);
  for (const k of [-3, 3, -2, 2, -1, 1, 0]) {
    const len = 0.29 - Math.abs(k) * 0.022, a = k * 0.27, x = Math.cos(a), z = Math.sin(a), from = b.pos.length;
    b.add('bead', k % 2 ? c.tailColor : c.body, [-0.4 - x * len, 0.45 - Math.abs(k) * 0.012, z * len], [0.035, len, 0.085], [0, a, 1.35]);
    for (let i = from; i < b.pos.length; i += 3) if (-(b.pos[i] + 0.4) * x + b.pos[i + 2] * z > len * 1.75) b.col.splice(i, 3, hi.r, hi.g, hi.b); // the dipped tip
  }
  for (const s of [1, -1]) b.add('bead', c.bow, [-0.47, 0.5, s * 0.115], [0.05, 0.06, 0.12], [s * 0.3, s * 0.35, 0.5]).add('box', c.bow, [-0.57, 0.485, s * 0.06], [0.2, 0.025, 0.06], [0, s * -0.35, 0.22]);
  b.add('bead', c.gold, [-0.49, 0.5, 0], 0.05);
}

/** A wide sleeve edged in gold, two bangles, and the wing tip below them. */
export function sleeve(w, c, z) {
  const along = (d) => [0.03 - d * 0.72, 0.03 - d * 0.69, z * 0.03], turn = [0, 0, -0.806];
  w.add('bead', c.wing, along(0.33), [0.085, 0.17, 0.055], turn).add('bead', c.jacket[0], along(0.04), [0.13, 0.12, 0.095]);
  sheen(w, 'cone', c.jacket[1], c.jacket[0], along(0.13), [0.155, 0.28, 0.125], turn);
  w.add('tube', c.gold, along(0.262), [0.16, 0.035, 0.13], turn);
  for (const d of [0.315, 0.36]) w.add('tube', c.gold, along(d), [0.095, 0.018, 0.068], turn);
}

/** Platform boots. The toe is exactly where every other bird's toe is, because that is what gets measured. */
export function boot(l, c, legLen) {
  const y = -legLen;
  l.add('tube', c.leg, [0, -legLen / 2, 0], [0.04, legLen, 0.04]);
  l.add('tube', c.boots[0], [0, y + 0.16, 0], [0.075, 0.18, 0.075]);
  l.add('bead', c.boots[0], [0.07, y + 0.1, 0], [0.115, 0.06, 0.07]);
  l.add('tube', c.boots[1], [0.105, y + 0.03, 0], [0.085, 0.07, 0.075]).add('box', c.boots[1], [-0.03, y + 0.045, 0], [0.08, 0.1, 0.11]);
  l.add('tube', c.gold, [0, y + 0.25, 0], [0.082, 0.03, 0.082]);
}

/* ---------- attitude ---------- */

/** Every few seconds with nothing to do: a dip, a hair flip, then a pose with a wink. Straight after a gold stop, too. */
export function makeFlair() {
  const f = { look: 0, nod: 0, hip: 0, arm: 0, wink: false, on: 0 };
  let idle = 0, proud = false;
  const between = (a, b, k) => { const x = Math.max(0, Math.min(1, (k - a) / (b - a))); return x * x * (3 - 2 * x); };
  return (dt, pose) => {
    if (pose === 'teeter') proud = true;
    if (pose !== 'idle') { idle = 0; if (pose === 'run') proud = false; }
    else if (idle === 0 && proud) { idle = 1.2; proud = false; } else idle += dt;
    const k = calm?.matches || idle < 1.3 ? -1 : (idle - 1.3) % 6.5;
    const dip = between(0, 0.28, k) * (1 - between(0.3, 0.46, k)), toss = between(0.3, 0.46, k), pose01 = between(0, 0.15, k) * (1 - between(1.7, 2, k)), ease = 1 - Math.exp(-16 * dt);
    f.on = pose01;
    f.look = -0.8 * dip + 0.85 * toss * (1 - between(0.75, 1, k) * 0.7);
    f.nod = -0.34 * dip + 0.42 * toss * (1 - between(0.6, 0.95, k) * 0.7);
    f.hip += ((-0.12 * dip + 0.2 * toss) * pose01 - f.hip) * ease; // these two keep easing if she has to run
    f.arm += (between(0.2, 0.4, k) * pose01 - f.arm) * ease;
    f.wink = k > 1 && k < 1.35;
    return f;
  };
}
