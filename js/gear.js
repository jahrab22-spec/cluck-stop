// Contraptions on the lane: belts, boost strips, portals, crates and loops.
// Models and movement only. How each one plays is in physics.js.
import { THREE, Builder, SHAPES, paintInstanced } from './gfx.js';
import { LOOP_R, LOOP_LENGTH, runPath, stopPoint } from './physics.js';

const LANE = 1.22;
const RUBBER = ['#474d70', '#3f4565'];
const PANEL = '#2a2150';
const NEON = ['#27f3ff', '#ff5cf4'];
const PIT = 0.34; // the hole starts this far behind each ring
const STEP = 0.62; // between arrows on a belt
const RAIL = 40; // pieces in each rail of a loop
const RUNGS = 10;

const _o = new THREE.Object3D();
const _c = new THREE.Color();
const _d = new THREE.Color();
// These two ignore the light, so they glow in every world.
const neon = new THREE.MeshBasicMaterial();
const swirl = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
const haze = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false });
const clamp01 = (k) => Math.max(0, Math.min(1, k));

/** Shown to the renderer once at the start, so the first belt or portal doesn't stutter. */
export function warmGear() {
  const g = new THREE.Group(), bit = new Builder().add('box', '#ffffff', [0, 0, 0], 0.01);
  const dots = new THREE.InstancedMesh(SHAPES.box, neon, 1);
  dots.setColorAt(0, _c.set('#ffffff'));
  g.add(dots, bit.mesh({ material: swirl }), bit.mesh({ material: haze }));
  return g;
}

/** Where the lane's surface has to be cut. */
export function gearCuts(ledge) {
  const p = ledge.portal;
  return [...(ledge.belt ? [ledge.belt.a, ledge.belt.b] : []), ...(p ? [p.a + PIT, p.b - PIT] : [])];
}
/** Lane colour at x if a contraption changes it. null is a hole. */
export function gearLane(ledge, x, stripe) {
  const p = ledge.portal;
  if (p && x > p.a + PIT && x < p.b - PIT) return null;
  return ledge.belt && x > ledge.belt.a && x < ledge.belt.b ? RUBBER[stripe] : undefined;
}
/** Keeps scenery out of the way. */
export function gearNear(ledge, x) {
  const near = (at, d) => at != null && Math.abs(x - at) < d;
  return near(ledge.portal?.a, 0.6) || near(ledge.portal?.b, 0.6) || near(ledge.loop?.at, 2) || (ledge.crates && near(ledge.crates.at + 0.4, 0.8));
}

const boxes = (n, material) => {
  const m = new THREE.InstancedMesh(SHAPES.box, material, n);
  m.frustumCulled = false;
  for (let k = 0; k < n; k++) m.setColorAt(k, _c.set('#ffffff'));
  return m;
};
const put = (m, k, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => {
  _o.position.set(x, y, z);
  _o.rotation.set(rx, ry, rz);
  _o.scale.set(sx, sy, sz);
  _o.updateMatrix();
  m.setMatrixAt(k, _o.matrix);
};
/** Arrows painted on the ground: run into it! */
function arrows(b, x, y) {
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) b.add('box', k ? '#ffffff' : '#ffcf1f', [x - 0.75 - k * 0.62, y(x) + 0.012, s * 0.2], [0.56, 0.014, 0.15], [0, s * 0.72, 0]);
}

/* ---------- belt ---------- */

function belt(ledge, b) {
  const { a, b: end, v } = ledge.belt, mid = (a + end) / 2, w = end - a, on = v > 0;
  for (const z of [-LANE - 0.03, LANE + 0.03]) {
    b.add('box', '#e8edf6', [mid, 0.06, z], [w + 0.24, 0.13, 0.13]);
    for (let x = a + 0.2; x < end; x += 0.5) b.add('box', on ? '#ffcf1f' : '#ff4b3e', [x, 0.128, z], [0.26, 0.012, 0.135]);
  }
  for (const x of [a, end]) {
    b.add('tube', '#c4cce4', [x, 0.02, 0], [0.1, LANE * 2, 0.1], [Math.PI / 2, 0, 0]);
    for (const z of [-0.8, 0, 0.8]) b.add('tube', '#8a94b8', [x, 0.02, z], [0.106, 0.1, 0.106], [Math.PI / 2, 0, 0]);
  }
  const n = Math.ceil(w / STEP) + 1, span = n * STEP, m = boxes(n * 3, paintInstanced);
  m.receiveShadow = true;
  for (let k = 0; k < n; k++) for (let q = 0; q < 3; q++) m.setColorAt(k * 3 + q, _c.set(q === 2 ? '#2f3450' : on ? '#ffd83d' : '#ff6a55'));
  let roll = 0;
  return {
    meshes: [m],
    update(dt) {
      roll += v * dt; // exactly as fast as it carries you
      for (let k = 0; k < n; k++) {
        const x = (((k * STEP + roll) % span) + span) % span;
        const show = clamp01(Math.min(x - 0.1, w - 0.1 - x) / 0.2), slat = clamp01(Math.min((x + STEP / 2) - 0.1, w - 0.1 - x - STEP / 2) / 0.1);
        for (let q = 0; q < 2; q++) put(m, k * 3 + q, a + x, 0.012, (q ? 1 : -1) * 0.3, 0.62 * show, 0.014, 0.17 * show, 0, (q ? 1 : -1) * (on ? 0.8 : -0.8), 0);
        put(m, k * 3 + 2, a + x + STEP / 2, 0.006, 0, 0.05 * slat, 0.01, LANE * 1.96 * slat);
      }
      m.instanceMatrix.needsUpdate = true;
    },
  };
}

/* ---------- boost strips ---------- */

function boosts(ledge, b) {
  const list = ledge.boosts, m = boxes(list.length * 6, neon), flash = list.map(() => 0);
  for (const at of list) {
    b.add('box', PANEL, [at + 0.18, 0.014, 0], [0.94, 0.04, LANE * 1.92]);
    for (const z of [-LANE - 0.02, LANE + 0.02]) b.add('box', '#ffffff', [at + 0.18, 0.05, z], [1, 0.1, 0.1]);
  }
  return {
    meshes: [m],
    burst(k) { flash[k] = 1; },
    update(dt, t) {
      list.forEach((at, k) => {
        flash[k] = Math.max(0, flash[k] - dt * 2.2);
        for (let q = 0; q < 3; q++) { // lights running forwards
          const lit = Math.max(flash[k], 0.5 + 0.5 * Math.sin(t * 9 - q * 1.5 - k * 2)), big = 1 + flash[k] * 0.5;
          for (const s of [0, 1]) {
            const id = k * 6 + q * 2 + s;
            m.setColorAt(id, _c.set(NEON[k % 2]).lerp(_d.set('#ffffff'), lit * 0.75));
            put(m, id, at - 0.1 + q * 0.3, 0.045 + flash[k] * 0.1, (s ? 1 : -1) * 0.4, 0.96 * big, 0.02, 0.11 + lit * 0.07, 0, (s ? 1 : -1) * 0.62, 0);
          }
        }
      });
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    },
  };
}

/* ---------- portals ---------- */

const RINGS = [1.16, 0.8]; // the way out is smaller, so it hides less of what is beyond it
const HUES = [['#2b8cff', '#8fd6ff', '#1b56d8'], ['#ff8a1f', '#ffd487', '#e85a10']];
function portal(ledge, b, y, biome) {
  const ends = [ledge.portal.a, ledge.portal.b];
  const x0 = ends[0] + PIT, x1 = ends[1] - PIT, deep = -3.4;
  // The hole between them, so you can see there is no other way across.
  for (const [i, h] of [0, -0.35, -1.4, deep].entries()) {
    if (!i) continue;
    const top = [0, -0.35, -1.4, deep][i - 1], c = i === 1 ? biome.lip : biome.rock[i % 3];
    b.quad([x0, h, -LANE], [x1, h, -LANE], [x1, top, -LANE], [x0, top, -LANE], c);
    b.quad([x1, h, LANE], [x0, h, LANE], [x0, top, LANE], [x1, top, LANE], c);
    b.quad([x0, h, LANE], [x0, h, -LANE], [x0, top, -LANE], [x0, top, LANE], c);
    b.quad([x1, h, -LANE], [x1, h, LANE], [x1, top, LANE], [x1, top, -LANE], c);
  }
  b.quad([x0, deep, LANE], [x1, deep, LANE], [x1, deep, -LANE], [x0, deep, -LANE], '#1d1436');
  arrows(b, ends[0], y);
  const discs = ends.map((x, e) => {
    const [main, light, dark] = HUES[e], RING = RINGS[e], up = RING - (e ? 0.16 : 0.04);
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      b.add('box', k % 2 ? main : light, [x, up + Math.cos(a) * RING, Math.sin(a) * RING], [e ? 0.12 : 0.2, e ? 0.12 : 0.18, 0.335 * RING], [a, 0, 0]);
    }
    for (const z of [-0.62, 0.62]) b.add('box', '#39405e', [x, 0.05, z], [0.5, 0.12, 0.3]);
    const s = new Builder(); // a spiral
    const R = 5, A = 18, at = (r, k) => { const a = (k / A + r * 0.055) * Math.PI * 2, d = (r / R) * (RING - 0.06); return [0, Math.cos(a) * d, Math.sin(a) * d]; };
    for (let r = 0; r < R; r++) for (let k = 0; k < A; k++) {
      const c = [light, main, dark][Math.floor(k / 2) % 3];
      if (r) s.quad(at(r, k), at(r + 1, k), at(r + 1, k + 1), at(r, k + 1), c); else s.tri(at(0, 0), at(1, k), at(1, k + 1), c);
    }
    const disc = s.mesh({ cast: false, receive: false, material: e ? haze : swirl });
    disc.position.set(x, up, 0);
    return disc;
  });
  let pop = 0;
  return {
    meshes: discs,
    burst() { pop = 1; },
    update(dt, t) {
      pop = Math.max(0, pop - dt * 2.6);
      discs.forEach((d, e) => { d.rotation.x = (e ? -1 : 1) * t * 3.4; d.scale.setScalar(1 + Math.sin(pop * 14) * pop * 0.25); });
    },
  };
}

/* ---------- crates ---------- */

const WOOD = ['#e3a860', '#d4954c', '#b87634'];
function crates(ledge) {
  const front = ledge.crates.at + 0.1, bits = [];
  for (const [x, y, z, s] of [[0.33, 0.33, -0.76, 0.66], [0.33, 0.33, 0, 0.66], [0.33, 0.33, 0.76, 0.66]]) { // low, so you can see over them
    const add = (dx, dy, dz, w, h, d, c) => bits.push({ x: front + x + dx * s, y: y + dy * s, z: z + dz * s, w: w * s, h: h * s, d: d * s, c });
    for (const q of [-1, 1]) {
      add(0, 0, q * 0.45, 0.96, 0.96, 0.06, WOOD[1]);
      add(q * 0.45, 0, 0, 0.06, 0.96, 0.86, WOOD[0]);
      add(q * 0.24, 0.45, 0, 0.44, 0.06, 0.96, WOOD[0]);
      for (const e of [-1, 1]) { add(q * 0.45, 0, e * 0.45, 0.14, 1, 0.14, WOOD[2]); add(q * 0.45, e * 0.45, 0, 0.14, 0.12, 0.9, WOOD[2]); }
    }
  }
  const m = boxes(bits.length, paintInstanced), turn = bits.map(() => [0, 0, 0]);
  m.castShadow = m.receiveShadow = true;
  bits.forEach((p, k) => m.setColorAt(k, _c.set(p.c)));
  let fly = null, t0 = 0, wobble = 0;
  const lay = () => { bits.forEach((p, k) => put(m, k, p.x, p.y, p.z, p.w, p.h, p.d)); m.instanceMatrix.needsUpdate = true; };
  lay();
  const R = (a, b) => a + Math.random() * (b - a);
  return {
    meshes: [m],
    /** speed: how hard they were hit. 0 is only a knock. */
    smash(speed) {
      if (!speed) { wobble = 1; return; }
      t0 = 0;
      fly = bits.map((p) => ({ x: p.x, y: p.y, z: p.z, vx: speed * R(0.3, 1.2), vy: R(1.5, 5.5), vz: (p.z + R(-0.2, 0.2)) * R(4, 9), a: R(-9, 9), b: R(-9, 9) })); // out to the sides, so they don't hide the bird
    },
    reset() { fly = null; m.visible = true; turn.forEach((r) => r.fill(0)); lay(); },
    update(dt) {
      if (wobble > 0) {
        wobble = Math.max(0, wobble - dt * 2.4);
        m.position.x = Math.sin(wobble * 26) * wobble * 0.07;
      }
      if (!fly || !m.visible) return;
      t0 += dt;
      const size = clamp01((0.75 - t0) / 0.4);
      fly.forEach((q, k) => {
        q.vy -= 17 * dt;
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        if (q.y < 0.06 && q.vy < 0 && q.x < ledge.edge && Math.abs(q.z) < 1.4) { q.y = 0.06; q.vy *= -0.4; q.vx *= 0.7; q.vz *= 0.7; }
        turn[k][0] += q.a * dt; turn[k][1] += q.b * dt;
        const p = bits[k];
        put(m, k, q.x, q.y, q.z, p.w * size, p.h * size, p.d * size, turn[k][0], turn[k][1], 0);
      });
      m.instanceMatrix.needsUpdate = true;
      if (size <= 0) m.visible = false;
    },
  };
}

/* ---------- loop ---------- */

/** Where on the loop to let go: gold for the gold tip, green for anywhere else on the plank. */
export function bandAt(ledge, path, turn) {
  const n = path.arc.findIndex((t) => t >= turn && t > 0);
  if (n < 0) return '';
  const s = stopPoint(ledge, path, n);
  return s < ledge.cliff || s > ledge.edge || (ledge.gap && s > ledge.gap.a && s < ledge.gap.b) ? '' : s >= ledge.gold ? 'gold' : 'safe';
}

/** Two thin rails and a few rungs, so the bird is never lost behind it. */
function loop(ledge, b, y) {
  const { at } = ledge.loop, r = LOOP_R + 0.03, W = 0.62, m = boxes(RAIL * 2 + RUNGS, paintInstanced);
  m.castShadow = true;
  arrows(b, at - 0.2, y);
  for (const z of [-W - 0.12, W + 0.12]) for (const e of [-1, 1]) { // legs
    b.add('tube', '#e8edf6', [at + e * (r + 0.2), LOOP_R / 2, z], [0.045, Math.hypot(LOOP_R, 0.36), 0.045], [0, 0, e * Math.atan2(0.36, LOOP_R)]);
    b.add('box', '#39405e', [at + e * (r + 0.38), 0.04, z], [0.26, 0.08, 0.2]);
  }
  const kinds = [];
  const paint = (path) => {
    for (let k = 0; k < RAIL; k++) {
      const kind = kinds[k] = bandAt(ledge, path, ((k + 0.5) / RAIL) * LOOP_LENGTH);
      for (const q of [0, 1]) m.setColorAt(k * 2 + q, _c.set(kind === 'gold' ? '#ffcf1f' : kind === 'safe' ? '#5fd63c' : k % 4 < 2 ? '#ffffff' : '#ff3d6e'));
    }
    for (let k = 0; k < RUNGS; k++) {
      const kind = kinds[Math.floor(((k + 0.5) / RUNGS) * RAIL)];
      m.setColorAt(RAIL * 2 + k, _c.set(kind === 'gold' ? '#ffcf1f' : kind === 'safe' ? '#5fd63c' : '#c4cce4'));
    }
    m.instanceColor.needsUpdate = true;
  };
  paint(runPath(ledge, at + 0.5));
  return {
    meshes: [m],
    paint,
    update(dt, t) {
      for (let k = 0; k < RAIL; k++) {
        const a = ((k + 0.5) / RAIL) * Math.PI * 2, kind = kinds[k], fat = kind === 'gold' ? 0.2 + Math.sin(t * 9) * 0.03 : kind ? 0.14 : 0.08;
        for (const q of [0, 1]) put(m, k * 2 + q, at + Math.sin(a) * r, LOOP_R - Math.cos(a) * r, q ? W : -W, 0.225, fat, fat, 0, 0, a);
      }
      for (let k = 0; k < RUNGS; k++) {
        const a = ((k + 0.5) / RUNGS) * Math.PI * 2;
        put(m, RAIL * 2 + k, at + Math.sin(a) * r, LOOP_R - Math.cos(a) * r, 0, 0.07, 0.04, W * 2, 0, 0, a);
      }
      m.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Everything a ledge needs, or null. Parts that never move go into `b` with the ground. */
export function makeGear(ledge, group, b, y, biome) {
  const all = {};
  if (ledge.belt) all.belt = belt(ledge, b);
  if (ledge.boosts) all.boost = boosts(ledge, b);
  if (ledge.portal) all.portal = portal(ledge, b, y, biome);
  if (ledge.crates) all.crates = crates(ledge);
  if (ledge.loop) all.loop = loop(ledge, b, y);
  const list = Object.values(all);
  for (const g of list) group.add(...g.meshes);
  return {
    ...all,
    reset() { for (const g of list) g.reset?.(); },
    update(dt, t) { for (const g of list) g.update(dt, t); },
    dispose() { for (const g of list) for (const m of g.meshes) if (m.isInstancedMesh) m.dispose(); else m.geometry.dispose(); },
  };
}
