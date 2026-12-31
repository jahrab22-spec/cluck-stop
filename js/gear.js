// Contraptions on the lane: belts, boost strips, portals, crates and loops.
// Models and movement only. How each one plays is in physics.js.
import { THREE, Builder, SHAPES, paint, paintInstanced } from './gfx.js';
import { LOOP_R, LOOP_LENGTH, runPath, stopPoint } from './physics.js';
import { makeTwistGear } from './twistgear.js';
import { makeStuntGear, stuntNear } from './stuntgear.js';
import { makeTrickGear, trickNear } from './trickgear.js';
import { makeRng, hashString } from './rng.js';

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
  g.add(dots, bit.mesh({ material: swirl }), bit.mesh({ material: haze }), new THREE.InstancedMesh(bit.mesh().geometry, paint, 1));
  return g;
}

/** Where the lane's surface has to be cut. */
export function gearCuts(ledge) {
  const p = ledge.portal;
  return [...(ledge.belt ? [ledge.belt.a, ledge.belt.b] : []), ...(p ? [p.a + PIT, p.b - PIT] : [])].filter((x) => x < ledge.cliff); // a portal on the plank (a wormhole) cuts no grass
}
/** Lane colour at x if a contraption changes it. null is a hole. */
export function gearLane(ledge, x, stripe) {
  const p = ledge.portal;
  if (p && p.a < ledge.cliff && x > p.a + PIT && x < p.b - PIT) return null;
  return ledge.belt && x > ledge.belt.a && x < ledge.belt.b ? RUBBER[stripe] : undefined;
}
/** Keeps scenery out of the way. */
export function gearNear(ledge, x) {
  const near = (at, d) => at != null && Math.abs(x - at) < d;
  return stuntNear(ledge, x) || trickNear(ledge, x) || near(ledge.elastic?.at, 0.5) || near(ledge.portal?.a, 0.6) || near(ledge.portal?.b, 0.6) || near(ledge.loop?.at, 2) || (ledge.crates && near(ledge.crates.at + 0.4, 0.8)) || near(ledge.barrel?.at, 0.8) || near(ledge.hay?.at, 0.8);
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
  const x0 = ends[0] + PIT, x1 = ends[1] - PIT, deep = -3.4, onPlank = ends[0] >= ledge.cliff;
  // The hole between them, so you can see there is no other way across. On the plank (a wormhole) the broken plank is the hole.
  if (!onPlank) for (const [i, h] of [0, -0.35, -1.4, deep].entries()) {
    if (!i) continue;
    const top = [0, -0.35, -1.4, deep][i - 1], c = i === 1 ? biome.lip : biome.rock[i % 3];
    b.quad([x0, h, -LANE], [x1, h, -LANE], [x1, top, -LANE], [x0, top, -LANE], c);
    b.quad([x1, h, LANE], [x0, h, LANE], [x0, top, LANE], [x1, top, LANE], c);
    b.quad([x0, h, LANE], [x0, h, -LANE], [x0, top, -LANE], [x0, top, LANE], c);
    b.quad([x1, h, -LANE], [x1, h, LANE], [x1, top, LANE], [x1, top, -LANE], c);
  }
  if (!onPlank) { b.quad([x0, deep, LANE], [x1, deep, LANE], [x1, deep, -LANE], [x0, deep, -LANE], '#1d1436'); arrows(b, ends[0], y); }
  const discs = ends.map((x, e) => {
    const [main, light, dark] = HUES[e], RING = RINGS[e] * (onPlank ? 0.72 : 1), up = RING - (e ? 0.16 : 0.04); // smaller on a plank, so you can see the hole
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

/* ---------- haystack ---------- */

const STRAW = ['#f2cf63', '#e5b847', '#d9a63a', '#fff0a0'];
/** A big round-shouldered bale across the plank. It squashes when it catches you, and bursts into straw when you go through. */
function hay(ledge) {
  const x = ledge.hay.at + 0.36, g = new THREE.Group(), b = new Builder();
  const R = 0.36, up = R + 0.02, side = [Math.PI / 2, 0, 0]; // a round bale on its side, rolled across the plank
  b.add('tube', STRAW[0], [0, up, 0], [R, 1.62, R], side);
  for (const z of [-0.81, 0.81]) for (const [k, rr] of [0.86, 0.6, 0.34].entries()) b.add('tube', STRAW[k % 2 ? 2 : 1], [0, up, z * (1 + k * 0.006)], [R * rr, 0.02, R * rr], side); // the rolled-up rings at each end
  for (const z of [-0.45, 0.45]) b.add('tube', '#c0712f', [0, up, z], [R * 1.03, 0.05, R * 1.03], side); // twine
  const r = makeRng(hashString(`hay/${ledge.hay.at.toFixed(3)}`));
  for (let k = 0; k < 22; k++) { const a = r.range(-1.4, 1.4); b.add('box', r.pick(STRAW), [Math.sin(a) * R * 1.02, up + Math.cos(a) * R * 1.02, r.range(-0.78, 0.78)], [r.range(0.14, 0.26), 0.03, 0.04], [r.range(-0.6, 0.6), r.range(-1.2, 1.2), -a + r.range(-0.5, 0.5)]); } // stray straws
  for (let k = 0; k < 6; k++) b.add('spike', r.pick(STRAW), [r.range(-0.12, 0.12), up + R + 0.04, r.range(-0.7, 0.7)], [0.05, 0.14, 0.05], [r.range(-0.5, 0.5), 0, r.range(-0.5, 0.5)]); // tufts on top
  const bale = b.mesh();
  g.add(bale);
  g.position.x = x;
  const bits = boxes(28, paintInstanced), fly = [];
  bits.visible = false;
  for (let k = 0; k < 28; k++) bits.setColorAt(k, _c.set(STRAW[k % 4]));
  let squash = 0, t0 = 0, gone = false;
  return {
    meshes: [g, bits],
    /** Slowed to a stop in it. */
    catch() { squash = 1; },
    /** Burst through at speed v. */
    burst(v) {
      gone = true; bale.visible = false; bits.visible = true; t0 = 0;
      fly.length = 0;
      for (let k = 0; k < 28; k++) fly.push({ x: x + r.range(-0.3, 0.3), y: r.range(0.1, 0.5), z: r.range(-0.8, 0.8), vx: v * r.range(0.2, 0.9), vy: r.range(1, 4), vz: r.range(-3, 3), a: r.range(-8, 8) });
    },
    dispose() { bale.geometry.dispose(); bits.dispose(); },
    reset() { gone = false; squash = 0; bale.visible = true; bits.visible = false; g.scale.set(1, 1, 1); },
    update(dt) {
      if (squash > 0) { squash = Math.max(0, squash - dt * 2); const k = Math.sin(squash * 18) * squash; g.scale.set(1 + k * 0.12, 1 - k * 0.2, 1 + k * 0.05); }
      if (!gone || !bits.visible) return;
      t0 += dt;
      const size = clamp01((1.3 - t0) / 0.5);
      fly.forEach((q, k) => {
        q.vy -= 6 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vx *= 1 - dt * 1.5;
        put(bits, k, q.x, Math.max(0.02, q.y), q.z, 0.22 * size, 0.03 * size, 0.05 * size, q.a * t0, q.a * t0 * 0.6, 0);
      });
      bits.instanceMatrix.needsUpdate = true;
      if (size <= 0) bits.visible = false;
    },
  };
}

/* ---------- barrel ---------- */

/** A barrel on its side across the lane. Bump it and it rolls off ahead of you, over the brink and away: it shows you the drop. */
function barrel(ledge, y) {
  const R = 0.3, at = ledge.barrel.at, b = new Builder();
  b.add('tube', '#d68c48', [0, 0, 0], [R, 0.86, R], [Math.PI / 2, 0, 0]);
  b.add('tube', '#e9a25a', [0, 0, 0], [R * 1.06, 0.3, R * 1.06], [Math.PI / 2, 0, 0]); // the bulge
  for (const z of [-0.36, -0.14, 0.14, 0.36]) b.add('tube', '#5a4652', [0, 0, z], [R * (Math.abs(z) > 0.2 ? 1.03 : 1.09), 0.045, R * (Math.abs(z) > 0.2 ? 1.03 : 1.09)], [Math.PI / 2, 0, 0]); // hoops
  for (const z of [-0.44, 0.44]) { b.add('tube', '#9a5c2c', [0, 0, z], [R * 0.9, 0.02, R * 0.9], [Math.PI / 2, 0, 0]); b.add('box', '#7a4520', [0, 0, z * 1.01], [R * 1.5, 0.05, 0.02]); } // lids, with a plank across
  const m = b.mesh();
  const ground = (x) => (x <= ledge.cliff ? y(x) : 0);
  let x = at + R, vx = 0, vy = 0, h = 0, roll = 0, falling = false, wobble = 0;
  const place = () => { m.position.set(x, h + R, 0); m.rotation.z = -roll; };
  place();
  return {
    meshes: [m],
    /** Bumped at speed v: it takes the rest of your run with it. */
    bump(v) { vx = Math.max(2.4, v * 1.15 + 1); wobble = 0; },
    nudge() { wobble = 1; },
    reset() { x = at + R; vx = vy = h = roll = 0; falling = false; m.visible = true; m.rotation.set(0, 0, 0); place(); },
    update(dt) {
      if (wobble > 0) { wobble = Math.max(0, wobble - dt * 2.5); m.rotation.z = Math.sin(wobble * 20) * wobble * 0.15; }
      if (!vx) return;
      x += vx * dt;
      roll += (vx * dt) / R;
      const hole = ledge.gap && x > ledge.gap.a + 0.1 && x < ledge.gap.b - 0.1;
      if (!falling && (x > ledge.edge + 0.15 || hole)) falling = true;
      if (falling) { vy -= 14 * dt; h += vy * dt; vx *= 1 - dt * 0.6; if (h < -9) { m.visible = false; vx = 0; } }
      else { h = ground(x); vx = Math.max(1.2, vx - dt * 0.8); }
      place();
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

/* ---------- rubber band ---------- */

/** Two posts with a fat band between them. You run into it chest first and take it with you. */
function elastic(ledge, b) {
  const { at } = ledge.elastic, X = at + 0.12, Z = 1.12, H = 0.52, m = boxes(5, paintInstanced);
  m.castShadow = true;
  for (const z of [-Z, Z]) {
    b.add('tube', '#8b5a33', [X, 0.42, z], [0.085, 0.84, 0.085]).add('tube', '#ffffff', [X, 0.72, z], [0.095, 0.1, 0.095]).add('ball', '#ff3d9a', [X, 0.88, z], 0.12).add('box', '#5f3b20', [X, 0.04, z], [0.3, 0.08, 0.26]);
  }
  m.setColorAt(4, _c.set('#ffffff'));
  let pull = 0, twang = 0, cut = false;
  return {
    meshes: [m],
    /** How far she has taken it past the posts. */
    stretch(d) { if (pull > 0.4 && d <= 0) twang = 1; pull = Math.max(0, d); },
    snap() { cut = true; twang = 1; },
    get broken() { return cut; },
    reset() { pull = twang = 0; cut = false; },
    update(dt, t) {
      twang = Math.max(0, twang - dt * 1.6);
      const shake = Math.sin(t * 48) * twang * 0.12, thin = 0.13 / Math.sqrt(1 + pull * 0.7), hue = clamp01(pull / 3);
      for (const [k, z] of [-Z, Z].entries()) for (const half of [0, 1]) {
        const id = k * 2 + half;
        if (cut) { // two ends, flapping
          const a = Math.sin(t * 20 + k * 2 + half) * (0.3 + twang), len = 0.34;
          put(m, id, X + (half + 0.5) * len * 0.5 * Math.cos(a), H - 0.1 - half * 0.18, z * (0.95 - half * 0.08), len, 0.07, 0.07, 0, 0, a - 0.9);
        } else {
          const tip = [X + pull + shake, H, 0], x0 = X + (tip[0] - X) * (half / 2), z0 = z * (1 - half / 2), x1 = X + (tip[0] - X) * ((half + 1) / 2), z1 = z * (1 - (half + 1) / 2);
          put(m, id, (x0 + x1) / 2, H, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) * 1.03, thin * 1.5, thin, 0, -Math.atan2(z1 - z0, x1 - x0), 0);
        }
        m.setColorAt(id, _c.set('#ff3d9a').lerp(_d.set('#ffe14d'), hue));
      }
      put(m, 4, X + pull + shake + 0.02, H, 0, 0.09, cut ? 0 : 0.26, cut ? 0 : 0.34);
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    },
  };
}

/* ---------- bowling pins ---------- */

let pinShape = null, chickShape = null;
function pins(ledge) {
  pinShape ??= new Builder().add('ball', '#ffffff', [0, 0.16, 0], [0.085, 0.16, 0.085]).add('tube', '#ffffff', [0, 0.31, 0], [0.042, 0.14, 0.042]).add('ball', '#ffffff', [0, 0.41, 0], [0.058, 0.07, 0.058]).add('tube', '#ef2f2a', [0, 0.315, 0], [0.047, 0.05, 0.047]).mesh().geometry;
  const at = ledge.pins.flatMap((x, r) => { const n = r + 4 - ledge.pins.length - (3 - ledge.pins.length); return Array.from({ length: n }, (_, k) => ({ row: r, x, z: (k - (n - 1) / 2) * 0.42 })); });
  const m = new THREE.InstancedMesh(pinShape, paint, at.length);
  m.castShadow = true;
  m.frustumCulled = false;
  const R = (a, b) => a + Math.random() * (b - a);
  return {
    meshes: [m], shared: true,
    get size() { return at.length; },
    /** Knocks over what your toes have reached. Returns how many went, just now. */
    hit(s, v) {
      let n = 0;
      for (const p of at) if (!p.fly && s >= p.x - 0.04) { n++; p.fly = { x: p.x, y: 0, z: p.z, vx: (v + 1.5) * R(0.7, 1.3), vy: R(2.2, 4.6), vz: (p.z + R(-0.25, 0.25)) * R(4, 8), a: 0, b: 0, va: R(-12, -5), vb: R(-7, 7), t: 0 }; }
      return n;
    },
    get down() { return at.filter((p) => p.fly).length; },
    reset() { for (const p of at) p.fly = null; },
    update(dt) {
      at.forEach((p, k) => {
        const f = p.fly;
        if (!f) { put(m, k, p.x, 0, p.z, 1, 1, 1); return; }
        f.t += dt; f.vy -= 14 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.a += f.va * dt; f.b += f.vb * dt;
        const s = clamp01((1.5 - f.t) / 0.5);
        put(m, k, f.x, f.y + 0.1, f.z, s, s, s, f.b, 0, f.a);
      });
      m.instanceMatrix.needsUpdate = true;
    },
  };
}

/* ---------- chicks ---------- */

function chicks(ledge, y) {
  chickShape ??= new Builder().add('ball', '#ffe14d', [-0.02, 0.15, 0], [0.13, 0.115, 0.115]).add('ball', '#ffe76b', [0.07, 0.27, 0], 0.088).add('cone', '#ff8a1f', [0.17, 0.262, 0], [0.028, 0.06, 0.03], [0, 0, -Math.PI / 2])
    .add('ball', '#1d1626', [0.13, 0.295, 0.055], 0.018).add('ball', '#1d1626', [0.13, 0.295, -0.055], 0.018).add('cone', '#ffd021', [-0.15, 0.2, 0], [0.04, 0.09, 0.05], [0, 0, 1.1])
    .add('ball', '#ffd021', [-0.03, 0.16, 0.11], [0.07, 0.05, 0.025]).add('ball', '#ffd021', [-0.03, 0.16, -0.11], [0.07, 0.05, 0.025]).add('box', '#ff8a1f', [0.01, 0.02, 0.05], [0.07, 0.035, 0.03]).add('box', '#ff8a1f', [0.01, 0.02, -0.05], [0.07, 0.035, 0.03]).mesh().geometry;
  const off = ledge.chicks, Z = [-0.44, 0.44, 0], m = new THREE.InstancedMesh(chickShape, paint, off.length), at = off.map(() => 0);
  m.castShadow = true;
  m.frustumCulled = false;
  let lead = 0, mood = 'wait', since = 0;
  return {
    meshes: [m], shared: true,
    /** mood: wait | run | home | away. At `home` the ones on the plank dance and the rest flutter about on the grass. */
    follow(s, to) { lead = s ?? lead; if (to !== mood) { mood = to; since = 0; } },
    reset() { at.fill(NaN); mood = 'wait'; },
    home: (stop) => off.filter((d) => stop - d >= ledge.cliff).length,
    update(dt, t) {
      since += dt;
      off.forEach((d, k) => {
        const want = lead - d, fast = mood === 'run';
        const was = Number.isNaN(at[k]) ? want : at[k];
        at[k] = fast ? Math.max(was, Math.min(want, was + (want - was) * (1 - Math.exp(-(13 - k * 2) * dt)))) : was + (want - was) * (1 - Math.exp(-9 * dt));
        const x = at[k], on = x >= ledge.cliff - 0.05, hop = mood === 'home' || mood === 'away' ? Math.abs(Math.sin(t * (on ? 11 : 15) + k)) * (on ? 0.22 : 0.1) : fast ? Math.abs(Math.sin(t * 21 + k * 2)) * 0.1 : Math.max(0, Math.sin(t * 5 + k * 2.1)) * 0.03;
        const up = mood === 'away' && on ? since * since * 5 + since * 1.5 : 0, s = mood === 'away' ? clamp01(1.3 - since * 1.6) : 1;
        put(m, k, x + up * 0.3, y(x) + hop + up, Z[k], s, s, s, 0, mood === 'home' && on ? Math.sin(t * 9 + k) * 0.7 : mood === 'home' ? Math.PI * 0.2 * Math.sin(t * 13) : 0, fast ? -0.12 : 0);
      });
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
  if (ledge.hay) all.hay = hay(ledge);
  if (ledge.barrel) all.barrel = barrel(ledge, y);
  if (ledge.loop) all.loop = loop(ledge, b, y);
  if (ledge.elastic) all.elastic = elastic(ledge, b);
  if (ledge.pins) all.pins = pins(ledge);
  if (ledge.chicks) all.chicks = chicks(ledge, y);
  Object.assign(all, makeTwistGear(ledge, b)); // the tide, the drawbridge, the gold cart and the slow-mo bubble
  Object.assign(all, makeStuntGear(ledge, b, y)); // a trampoline on the plank, the zipline
  Object.assign(all, makeTrickGear(ledge, b, y)); // the cannon, the rope swing
  const list = Object.values(all);
  for (const g of list) group.add(...g.meshes);
  return {
    ...all,
    reset() { for (const g of list) g.reset?.(); },
    update(dt, t, plank) { for (const g of list) g.update(dt, t, plank); },
    dispose() { for (const g of list) if (g.dispose) g.dispose(); else for (const m of g.meshes) if (m.isInstancedMesh) m.dispose(); else m.geometry.dispose(); },
  };
}
