// Ledges, scenery, planks and clouds.
import { THREE, Builder, SHAPES, paintInstanced } from './gfx.js';
import { heightAt, gateDrop, PAD_HEIGHT, SEESAW_TILT } from './physics.js';
import { WORLD } from './levels.js';
import { hashString, makeRng } from './rng.js';
import { makeGear, gearCuts, gearLane, gearNear } from './gear.js';

export const BACK = -3.2; // where each ledge starts, behind the bird
export const GAP = 2.3;
/** How far the top of the plank boards sits below the ledge's floor line: the boards are 0.13 thick, centred 0.075 down. */
export const PLANK_TOP = 0.01;
const HALF = 1.5;
const LANE = 1.22;

export { WORLD };

export const BIOMES = [
  {
    name: 'Meadow', sky: ['#2fb4ea', '#c3f4e4'], sun: '#fff6cf', dusk: ['#5a78d6', '#ffc58f', '#ffe08a'],
    top: ['#93d94a', '#84cc3d'], lip: '#57a32a', rock: ['#d08a57', '#b96f44', '#e3a873'], scene: 'meadow',
  },
  {
    name: 'Canyon', sky: ['#ff7a4d', '#ffe09a'], sun: '#fff3c4', dusk: ['#a83f6b', '#ffab6b', '#ffd27a'],
    top: ['#ffcf6b', '#f8c055'], lip: '#dd9434', rock: ['#c9523c', '#ac4034', '#e2744f'], scene: 'canyon',
  },
  {
    name: 'High Seas', sky: ['#1aa3e8', '#e6fbff'], sun: '#fffbe0', dusk: ['#3f6fd0', '#ffd9a0', '#ffe39a'],
    top: ['#ecd2a0', '#e0c48e'], lip: '#fff3d6', rock: ['#8e4726', '#73361c', '#a35730'], scene: 'sea',
  },
  {
    name: 'Blossom', sky: ['#f56f9f', '#ffe7dc'], sun: '#ffffff', dusk: ['#8f5fc4', '#ffc2b0', '#fff0c4'],
    top: ['#b6e07c', '#a7d56c'], lip: '#74ad4c', rock: ['#9a7396', '#836083', '#b58fae'], scene: 'blossom',
  },
  {
    name: 'Snowline', sky: ['#3d7fd9', '#d9f1ff'], sun: '#ffffff', dusk: ['#4b55b8', '#f3cfe6', '#ffe9d0'],
    top: ['#c4dff2', '#b0d2ec'], lip: '#86b4d8', rock: ['#6d87b5', '#5b739f', '#8aa3cc'], scene: 'snow',
  },
  {
    name: 'Midnight', sky: ['#10153f', '#4a5cc0'], sun: '#fff9dc', dusk: ['#2a2468', '#b36bb8', '#fff0c0'], // here, the first light
    top: ['#45b39d', '#3aa28d'], lip: '#27786c', rock: ['#514f97', '#413f7e', '#6a68b4'], scene: 'night',
  },
  {
    name: 'Ember', sky: ['#4a1030', '#ff6b3d'], sun: '#ffd27a', dusk: ['#241238', '#d8433f', '#ffb05a'],
    top: ['#7b5a6b', '#6e4f60'], lip: '#ff8a3d', rock: ['#3f2b3c', '#332231', '#533a4d'], scene: 'ember',
  },
];
/** Every run starts in the meadow, then goes round the other worlds in its own order. */
export function biomeFor(i, seed = '') {
  const r = makeRng(hashString(`worlds/${seed}`)), left = BIOMES.slice(1), order = [BIOMES[0]];
  while (left.length) order.push(...left.splice(r.int(0, left.length - 1), 1));
  return order[Math.floor(i / WORLD) % order.length];
}

const PATCH = { water: ['#2f97e6', '#2788d6'], ice: ['#d9f7ff', '#c2effc'], mud: ['#7a4727', '#6c3d20'] };

const SNOW_ICE = ['#6fd6ff', '#55c4f4']; // stands out against white ground

/* ---------- scenery ---------- */

const scenery = {
  meadow(b, r, x, z, y) {
    if (z < 0 && r.chance(0.5)) {
      const h = r.range(0.9, 1.4);
      b.add('tube', '#8a5a34', [x, y + h * 0.3, z], [0.09, h * 0.6, 0.09]);
      b.add('blob', '#4fa83a', [x, y + h, z], [0.5, 0.55, 0.45], [0, r.range(0, 3), 0]);
      b.add('blob', '#62bb47', [x - 0.12, y + h + 0.28, z + 0.05], [0.34, 0.34, 0.32]);
    } else if (r.chance(0.6)) {
      for (let k = 0; k < 3; k++) {
        const dx = r.range(-0.25, 0.25), dz = r.range(-0.08, 0.08);
        b.add('tube', '#4c9a2c', [x + dx, y + 0.1, z + dz], [0.018, 0.2, 0.018]);
        b.add('ball', r.pick(['#ffffff', '#ffd83d', '#ff7bac']), [x + dx, y + 0.22, z + dz], [0.065, 0.045, 0.065]);
      }
    } else {
      b.add('tube', '#efc75e', [x, y + 0.24, z * 0.97], [0.24, 0.42, 0.24], [Math.PI / 2, 0, 0]);
      b.add('tube', '#d9a93f', [x, y + 0.24, z * 0.97], [0.15, 0.43, 0.15], [Math.PI / 2, 0, 0]);
    }
  },
  canyon(b, r, x, z, y) {
    if (z < 0 && r.chance(0.6)) {
      const h = r.range(0.8, 1.3);
      b.add('tube', '#4f9b5b', [x, y + h / 2, z], [0.15, h, 0.15]);
      b.add('ball', '#4f9b5b', [x, y + h, z], 0.15);
      b.add('tube', '#4f9b5b', [x + 0.22, y + h * 0.55, z], [0.08, 0.3, 0.08], [0, 0, Math.PI / 2]);
      b.add('tube', '#4f9b5b', [x + 0.34, y + h * 0.7, z], [0.08, 0.34, 0.08]);
      b.add('ball', '#4f9b5b', [x + 0.34, y + h * 0.86, z], 0.08);
      b.add('ball', '#ff5d8f', [x, y + h + 0.15, z], [0.09, 0.06, 0.09]);
    } else {
      b.add('blob', '#d9824f', [x, y + 0.08, z], [r.range(0.15, 0.28), r.range(0.12, 0.24), 0.17], [0, r.range(0, 3), 0]);
    }
  },
  blossom(b, r, x, z, y) {
    if (z < 0 && r.chance(0.6)) {
      const h = r.range(1, 1.5);
      b.add('tube', '#6d4a52', [x, y + h * 0.35, z], [0.08, h * 0.7, 0.08], [0, 0, 0.12]);
      b.add('blob', '#ff9ec4', [x, y + h, z], [0.52, 0.42, 0.45]);
      b.add('blob', '#ffc2da', [x + 0.24, y + h + 0.22, z], [0.33, 0.28, 0.3]);
      b.add('blob', '#ff86b5', [x - 0.28, y + h - 0.08, z + 0.05], [0.3, 0.25, 0.28]);
    } else {
      for (let k = 0; k < 4; k++) b.add('ball', '#ffb3d1', [x + r.range(-0.4, 0.4), y + 0.012, z * r.range(0.9, 1)], [0.07, 0.014, 0.05]);
    }
  },
  snow(b, r, x, z, y) {
    if (z < 0 && r.chance(0.65)) {
      const h = r.range(1.1, 1.7);
      b.add('tube', '#6b4a3a', [x, y + 0.12, z], [0.08, 0.24, 0.08]);
      for (let k = 0; k < 3; k++) {
        const w = 0.48 - k * 0.12;
        b.add('spike', '#2f7f78', [x, y + 0.35 + k * h * 0.24, z], [w, h * 0.42, w * 0.9]);
        b.add('spike', '#f6fbff', [x, y + 0.43 + k * h * 0.24, z], [w * 0.62, h * 0.28, w * 0.56]);
      }
    } else {
      b.add('ball', '#ffffff', [x, y + 0.02, z], [r.range(0.2, 0.4), 0.14, 0.2]);
    }
  },
  sea(b, r, x, z, y) {
    const zz = z * 0.94;
    if (r.chance(0.42)) { // barrel
      b.add('tube', '#a4622f', [x, y + 0.24, zz], [0.19, 0.48, 0.19]);
      for (const h of [0.1, 0.38]) b.add('tube', '#39405e', [x, y + h, zz], [0.205, 0.05, 0.205]);
    } else if (r.chance(0.5)) { // crate
      b.add('box', '#c98d4d', [x, y + 0.19, zz], [0.36, 0.38, 0.32], [0, r.range(-0.3, 0.3), 0]);
      if (z < 0) b.add('box', '#b57a3e', [x + 0.05, y + 0.5, zz], [0.26, 0.24, 0.24], [0, r.range(-0.5, 0.5), 0]);
    } else { // cannon, pointing out to sea
      const s = Math.sign(z);
      b.add('box', '#7a4526', [x, y + 0.12, zz], [0.26, 0.16, 0.3]);
      b.add('tube', '#2b3048', [x, y + 0.29, zz + s * 0.12], [0.12, 0.56, 0.12], [Math.PI / 2 - s * 0.08, 0, 0]);
      b.add('ball', '#2b3048', [x, y + 0.29, zz - s * 0.16], 0.13);
    }
  },
  palm(b, r, x, z, y) {
    const h = r.range(1.5, 2.3), lean = r.range(-0.25, 0.25);
    b.add('tube', '#a4713f', [x + lean * 0.5, y + h / 2, z], [0.09, h, 0.09], [0, 0, -lean]);
    for (let k = 0; k < 6; k++) { const a = k * 1.047; b.add('ball', k % 2 ? '#3fae4a' : '#57c457', [x + lean + Math.cos(a) * 0.45, y + h - 0.08, z + Math.sin(a) * 0.45], [0.5, 0.06, 0.16], [0, -a, 0]); }
    b.add('ball', '#7a4526', [x + lean, y + h - 0.14, z + 0.1], 0.1);
  },
  night(b, r, x, z, y) {
    const h = z < 0 ? r.range(0.4, 0.95) : r.range(0.16, 0.28);
    const c = r.pick(['#ff7bd1', '#7be8ff', '#ffe066']);
    b.add('tube', '#e9e4ff', [x, y + h / 2, z], [h * 0.13, h, h * 0.13]);
    b.add('ball', c, [x, y + h, z], [h * 0.48, h * 0.32, h * 0.48]);
    b.add('ball', '#ffffff', [x - h * 0.2, y + h * 1.22, z + h * 0.15], [h * 0.09, h * 0.06, h * 0.09]);
  },
  ember(b, r, x, z, y) {
    if (z < 0 && r.chance(0.6)) {
      const h = r.range(0.7, 1.4);
      b.add('spike', '#2b1c29', [x, y + h / 2, z], [0.26, h, 0.26], [r.range(-0.1, 0.1), 0, r.range(-0.2, 0.2)]);
      b.add('spike', '#ff8a3d', [x + 0.24, y + h * 0.2, z + 0.06], [0.11, h * 0.45, 0.11], [0, 0, -0.2]);
    } else {
      b.add('blob', '#ff9a45', [x, y + 0.02, z], [0.18, 0.05, 0.13]);
      b.add('blob', '#2b1c29', [x + 0.2, y + 0.06, z], [0.14, 0.13, 0.12]);
    }
  },
};

/** A little floating island in a world's colours, for flying past. */
export function islet(b, r, biome, x, y, z, size) {
  b.at = [x, y, z];
  b.add('tube', biome.top[0], [0, 0, 0], [size, 0.24, size]);
  b.add('tube', biome.lip, [0, -0.2, 0], [size * 1.02, 0.22, size * 1.02]);
  b.add('spike', biome.rock[0], [0, -0.3 - size * 0.75, 0], [size * 0.95, size * 1.5, size * 0.95], [Math.PI, r.range(0, 3), 0]);
  b.add('blob', biome.rock[1], [size * 0.35, -0.55, size * 0.2], [size * 0.5, size * 0.4, size * 0.5]);
  const kind = biome.scene === 'sea' ? 'palm' : biome.scene;
  for (let k = 0; k < Math.max(1, Math.round(size * 1.6)); k++) {
    const a = r.range(0, 6.28), d = r.range(0, size * 0.65);
    scenery[kind](b, r, Math.cos(a) * d, -Math.abs(Math.sin(a) * d) - 0.01, 0.1);
  }
  b.at = [0, 0, 0];
}

/** A rock arch to fly through. */
export function arch(b, r, biome, x, y, z = 0) {
  const R = 9, H = 12.2; // tall enough that the camera clears it too, even when you fly as high as you can
  const lump = (py, pz, s) => {
    b.add('blob', r.pick(biome.rock), [x + r.range(-0.3, 0.3), y + py, z + pz], [s, s * r.range(0.9, 1.15), s], [r.range(0, 3), r.range(0, 3), 0]);
  };
  for (let k = 0; k <= 19; k++) { const a = (k / 19) * Math.PI; lump(Math.sin(a) * H, Math.cos(a) * R, r.range(0.95, 1.3)); }
  for (let k = 1; k < 7; k++) for (const s of [-1, 1]) lump(-k * 1.35, s * (R + k * 0.12), r.range(1, 1.5));
  for (let k = 6; k <= 13; k++) { const a = (k / 19) * Math.PI; b.add('blob', biome.top[k % 2], [x, y + Math.sin(a) * H + 0.95, z + Math.cos(a) * R], [0.95, 0.4, 1.05]); }
}

/* ---------- corn ---------- */

export function cornShape() {
  const cb = new Builder();
  // Rings of kernels round a tall cob, with the husk peeled back at the bottom.
  for (let k = 0; k < 7; k++) {
    const h = -0.2 + k * 0.1, w = 0.145 * Math.sqrt(1 - ((h + 0.02) / 0.52) ** 2);
    cb.add('tube', k % 2 ? '#ffd83d' : '#ffbf0f', [0, h + 0.1, 0], [w + 0.02, 0.092, w + 0.02]);
  }
  cb.add('ball', '#ffd83d', [0, 0.54, 0], [0.09, 0.09, 0.09]);
  for (const s of [0, 1.57, 3.14, 4.71]) cb.add('ball', s % 3 ? '#4fae38' : '#67c94b', [Math.cos(s) * 0.15, -0.06, Math.sin(s) * 0.15], [0.09, 0.27, 0.09], [Math.sin(s) * 0.35, 0, -Math.cos(s) * 0.35]);
  cb.add('tube', '#4fae38', [0, -0.3, 0], [0.04, 0.16, 0.04]);
  return cb;
}

/* ---------- antibiotic ---------- */

/** A fat two-tone capsule with a white plus on the red half. Its front is +z. */
export function capsuleShape() {
  const cb = new Builder();
  const R = 0.21, H = 0.24;
  cb.add('tube', '#ffffff', [0, -H / 2, 0], [R, H, R]).add('ball', '#ffffff', [0, -H, 0], R);
  cb.add('tube', '#f0202c', [0, H / 2, 0], [R * 1.06, H, R * 1.06]).add('ball', '#f0202c', [0, H, 0], R * 1.06);
  cb.add('box', '#ffffff', [0, H * 0.85, R * 0.98], [0.25, 0.085, 0.06]).add('box', '#ffffff', [0, H * 0.85, R * 0.98], [0.085, 0.25, 0.06]);
  cb.add('ball', '#c9d6e6', [-0.09, -H * 0.8, R * 0.86], [0.035, 0.11, 0.03]).add('ball', '#ff9aa0', [-0.13, H * 1.25, R * 0.6], [0.03, 0.08, 0.03], [0, 0, 0.3]); // shine
  return cb;
}
const TO_CAMERA = -1.2; // turned this far, a thing's front faces the play camera

/* ---------- stop sign lettering ---------- */

const signShape = new THREE.PlaneGeometry(0.54, 0.27);
let signMat = null;
function signPaint() {
  if (signMat) return signMat;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 128);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '92px "Titan One", sans-serif';
    g.fillText('STOP', 128, 68, 250);
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.load('92px "Titan One"').then(draw, () => {});
  signMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
  return signMat;
}

const mastAt = (ledge) => ledge.cliff * 0.52;
/** Mast, sail, flag and rails: what turns a ledge into a pirate ship. */
function rig(b, r, ledge, y) {
  const end = ledge.cliff - 0.05;
  for (const [z, h] of [[-1.47, 0.46], [1.47, 0.3]]) {
    for (let x = BACK + 0.15; x < end - 0.5; x += 0.95) b.add('box', '#8e4726', [x, y(x) + h / 2, z], [0.09, h, 0.09]);
    if (ledge.hills.length) for (let x = BACK + 0.4; x < end - 0.4; x += 0.5) b.add('box', '#b5652f', [x, y(x) + h, z], [0.56, 0.08, 0.13], [0, 0, Math.atan((y(x + 0.1) - y(x - 0.1)) / 0.2)]);
    else b.add('box', '#b5652f', [(BACK + end) / 2 - 0.2, h, z], [end - BACK - 0.4, 0.08, 0.13]);
  }
  // The sail hangs out over the water, so it never hides the deck.
  const mx = mastAt(ledge), mz = -1.62;
  b.add('tube', '#8a5a34', [mx, 2.6, mz], [0.11, 5.6, 0.11]);
  for (const [h, w] of [[4.7, 1.9], [2.2, 2.7]]) b.add('tube', '#6d4426', [mx, h, mz - w * 0.42], [0.06, w, 0.06], [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 6; k++) { // billowing canvas, in strips
    const h = 2.4 + k * 0.4, w = 2.5 - k * 0.14, puff = Math.sin(((k + 0.5) / 6) * Math.PI) * 0.5;
    b.add('box', k % 2 ? '#ffffff' : '#ef5350', [mx + 0.14 + puff, h, mz - w * 0.42], [0.07, 0.42, w], [0, 0, Math.cos(((k + 0.5) / 6) * Math.PI) * -0.5]);
  }
  b.add('ball', '#8a5a34', [mx, 5.0, mz], [0.24, 0.14, 0.24]);
  b.add('box', '#23283f', [mx - 0.42, 5.42, mz], [0.8, 0.46, 0.04], [0, 0.35, 0.05]);
  b.add('ball', '#ffffff', [mx - 0.42, 5.46, mz + 0.03], [0.13, 0.13, 0.06]);
}

/* ---------- ledges ---------- */

export function buildLedge(ledge, seed) {
  const biome = ledge.world == null ? biomeFor(ledge.i, seed) : BIOMES[ledge.world];
  const r = makeRng(hashString(`look/${seed}/${ledge.i}`));
  const group = new THREE.Group();
  const b = new Builder();
  const y = (x) => heightAt(ledge, x);
  const floors = ledge.patches.filter((p) => !p.tide); // the tide comes and goes, so it is drawn on its own (gear.js)
  const patchAt = (x) => floors.find((p) => x > p.a && x < p.b);

  // Top surface, mown in one-metre stripes so distance can be read at a glance.
  const cuts = new Set([BACK, ledge.cliff, ...gearCuts(ledge)]);
  for (let x = Math.ceil(BACK * 2) / 2; x < ledge.cliff; x += 0.5) cuts.add(x);
  for (const p of floors) { cuts.add(p.a); cuts.add(p.b); }
  for (const h of ledge.hills) for (let x = h.a; x < h.b; x += 0.25) cuts.add(x);
  const xs = [...cuts].sort((p, q) => p - q).filter((x, k, a) => !k || x - a[k - 1] > 0.02);
  for (let k = 0; k < xs.length - 1; k++) {
    const x0 = xs[k], x1 = xs[k + 1], mid = (x0 + x1) / 2;
    const stripe = Math.abs(Math.floor(mid)) % 2;
    const y0 = y(x0), y1 = y(x1);
    const patch = patchAt(mid), gear = gearLane(ledge, mid, stripe);
    const lane = patch ? (patch.type === 'ice' && biome.scene === 'snow' ? SNOW_ICE : PATCH[patch.type])[stripe] : gear ?? biome.top[stripe];
    const strip = (z0, z1, c) => b.quad([x0, y0, z1], [x1, y1, z1], [x1, y1, z0], [x0, y0, z0], c);
    strip(-HALF, -LANE, biome.top[stripe]);
    if (gear !== null) strip(-LANE, LANE, lane); // null is a hole
    strip(LANE, HALF, biome.top[stripe]);
  }

  // Every floor has its own look, so you can read the slide before you run.
  for (const p of floors) {
    const w = p.b - p.a;
    const spot = (m) => [r.range(p.a + m, p.b - m), r.range(-0.9, 0.9)];
    if (p.type === 'water') {
      for (let k = 0; k < Math.round(w * 2.2); k++) { // ripples
        const [px, pz] = spot(0.35), s = r.range(0.14, 0.28);
        b.add('tube', '#8fd3ff', [px, 0.006, pz], [s, 0.006, s]);
        b.add('tube', '#2f97e6', [px, 0.009, pz], [s * 0.78, 0.006, s * 0.78]);
      }
      for (const z of [-1.02, 1.02]) { // lily pads keep to the sides
        const px = r.range(p.a + 0.3, p.b - 0.3);
        b.add('tube', '#43b35a', [px, 0.02, z], [0.2, 0.025, 0.2]);
        if (r.chance(0.6)) b.add('ball', '#ff9ccb', [px, 0.07, z], [0.08, 0.06, 0.08]);
      }
      for (const z of [-LANE, LANE]) b.add('box', '#f3dfa6', [(p.a + p.b) / 2, 0.004, z], [w, 0.03, 0.09]);
      for (const x of [p.a, p.b]) b.add('box', '#f3dfa6', [x, 0.004, 0], [0.09, 0.03, LANE * 2 + 0.09]);
    } else if (p.type === 'ice') {
      for (let k = 0; k < Math.round(w * 1.6); k++) { // cracks and glints
        const [px, pz] = spot(0.3), yaw = r.range(0, 3.1);
        b.add('box', '#5cc4e8', [px, 0.006, pz], [0.022, 0.008, r.range(0.35, 0.7)], [0, yaw, 0]);
        b.add('box', '#5cc4e8', [px + 0.07, 0.006, pz + 0.05], [0.02, 0.008, r.range(0.2, 0.35)], [0, yaw + 0.9, 0]);
        b.add('box', '#ffffff', [px + 0.3, 0.008, pz - 0.2], [0.05, 0.01, r.range(0.2, 0.4)], [0, 0.6, 0]);
      }
      for (const z of [-1.3, 1.3]) for (let x = p.a + 0.15; x < p.b; x += r.range(0.45, 0.8)) { // crystals
        const h = z < 0 ? r.range(0.3, 0.7) : r.range(0.12, 0.26);
        b.add('spike', r.pick(['#9fe6ff', '#7fd6f7', '#ffffff']), [x, h / 2, z], [0.1, h, 0.1], [r.range(-0.2, 0.2), 0, r.range(-0.25, 0.25)]);
      }
    } else {
      for (let k = 0; k < Math.round(w * 5); k++) {
        const [px, pz] = spot(0.15);
        b.add('ball', r.pick(['#8d5732', '#5c3319', '#93603a']), [px, 0.01, pz], [r.range(0.1, 0.22), r.range(0.04, 0.09), r.range(0.09, 0.17)]);
      }
    }
  }

  // Cliff walls: a grass lip, then strata that melt into the sky.
  const ring = [];
  const steps = Math.max(4, Math.round(ledge.cliff - BACK));
  for (let k = 0; k <= steps; k++) ring.push([BACK + ((ledge.cliff - BACK) * k) / steps, HALF, 0, 1]);
  ring.push([ledge.cliff, 0, 1, 0]);
  for (let k = steps; k >= 0; k--) ring.push([BACK + ((ledge.cliff - BACK) * k) / steps, -HALF, 0, -1]);
  ring.push([BACK, 0, -1, 0]);
  const ship = biome.scene === 'sea';
  const levels = ship ? [0, -0.3, -0.75, -1.35, -2.1, -3.4] : [0, -0.4, -1.4, -2.7, -4.6, -7.6, -13];
  const bulge = ship ? [0, 0.12, 0.14, 0.02, -0.22, -0.7] : [0, 0.05, -0.08, -0.16, -0.22, -0.4, -0.7];
  const rows = levels.map((ly, k) => ring.map(([rx, rz, nx, nz]) => {
    const j = k < 2 || ship ? 0 : r.range(-0.1, 0.1);
    const drop = ship ? 0 : k === 1 ? r.range(-0.12, 0.14) : k > 1 ? r.range(-0.15, 0.15) : 0;
    const inset = bulge[k] + j;
    const ny = k < 2 ? y(rx) + ly : ly;
    return [rx + nx * inset + (nz ? (k > 1 ? j * 0.6 : 0) : 0), ny + drop, rz + nz * inset];
  }));
  for (let k = 0; k < levels.length - 1; k++) {
    const c = k === 0 ? biome.lip : biome.rock[(k - 1) % 3];
    for (let q = 0; q < ring.length; q++) {
      const n = (q + 1) % ring.length;
      b.quad(rows[k + 1][q], rows[k + 1][n], rows[k][n], rows[k][q], c);
    }
  }

  if (ship) rig(b, r, ledge, y);

  // The trampoline and the barrier's post stand on the ground; their moving parts come later.
  const clear = (x) => gearNear(ledge, x) || (ledge.gate && Math.abs(x - ledge.gate.at) < 0.7) || (ledge.spring != null && Math.abs(x - ledge.spring) < 0.8) || (ledge.net != null && x > ledge.net - 1.2 && x < ledge.net + 2) || (ship && Math.abs(x - mastAt(ledge)) < 0.7);
  if (ledge.net != null) for (let k = 0; k < 3; k++) { // arrows on the ground: run into it!
    const ax = ledge.net - 0.75 - k * 0.62, ay = y(ax) + 0.012;
    for (const s of [-1, 1]) b.add('box', k ? '#ffffff' : '#ffcf1f', [ax, ay, s * 0.2], [0.56, 0.014, 0.15], [0, s * 0.72, 0]);
  }
  if (ledge.gate) {
    const gx = ledge.gate.at;
    b.add('box', '#ffffff', [gx - 0.42, 0.006, 0], [0.09, 0.012, LANE * 2]);
    b.add('box', '#39405e', [gx, 0.36, -1.36], [0.22, 0.72, 0.22]);
    b.add('box', '#ffcf1f', [gx, 0.76, -1.36], [0.27, 0.12, 0.27]);
  }

  // Scenery stays off the lane.
  for (let x = BACK + 0.5; x < ledge.cliff - 1.2; x += r.range(1.1, 2.3)) if (patchAt(x)?.type !== 'ice' && !clear(x)) scenery[biome.scene](b, r, x, -1.38, y(x));
  for (let x = BACK + 0.9; x < ledge.cliff - 1; x += r.range(2, 3.6)) if (!patchAt(x) && !clear(x)) scenery[biome.scene](b, r, x, 1.37, y(x));

  // The stop sign marks where solid ground ends.
  const sx = ledge.cliff - 0.18;
  b.add('tube', '#e8edf2', [sx, 0.55, -1.36], [0.035, 1.1, 0.035]);
  b.add('oct', '#ffffff', [sx, 1.25, -1.36], [0.36, 0.05, 0.36], [0, Math.PI / 8, Math.PI / 2]);
  b.add('oct', '#ef2f2a', [sx - 0.02, 1.25, -1.36], [0.31, 0.055, 0.31], [0, Math.PI / 8, Math.PI / 2]);
  const word = new THREE.Mesh(signShape, signPaint());
  const yaw = Math.PI / 8; // the sign is turned a little towards the camera
  word.position.set(sx - 0.02 - 0.034 * Math.cos(yaw), 1.25, -1.36 + 0.034 * Math.sin(yaw));
  word.rotation.y = yaw - Math.PI / 2;
  group.add(word);

  // Struts hold up the plank.
  const see = ledge.seesaw, middle = ledge.edge0 - ledge.cliff, rise = see ? SEESAW_TILT * middle : 0;
  const reach = see ? middle : Math.max(0.3, Math.min((ledge.gap?.a ?? ledge.edge0) - (ledge.slide?.amp ?? 0) - ledge.cliff - 0.3, 1.6));
  for (const z of [-0.75, 0.75]) {
    const up = 0.9 + (see ? rise - 0.1 : 0), len = Math.hypot(reach, up);
    b.add('box', '#8b5a33', [ledge.cliff + reach / 2, -1.15 + up / 2, z], [len, 0.12, 0.12], [0, 0, Math.atan2(up, reach)]);
    if (ledge.gap) b.add('box', '#8b5a33', [(ledge.cliff + ledge.edge0) / 2, -0.2, z], [middle, 0.09, 0.09]); // rails carry the far piece
  }
  if (see) { // what it rocks on
    b.add('tube', '#ffffff', [ledge.edge0, rise - 0.19, 0], [0.12, 2.3, 0.12], [Math.PI / 2, 0, 0]);
    for (const z of [-1.15, 1.15]) b.add('ball', '#ff3d6e', [ledge.edge0, rise - 0.19, z], 0.17);
  }
  const gear = makeGear(ledge, group, b, y, biome);
  const ground = b.mesh();
  group.add(ground);

  // Plank boards are separate so they can shake loose and fall.
  const boards = [];
  const lay = (from, to, colors, far = false) => {
    const n = Math.max(1, Math.round((to - from) / 0.3));
    for (let k = 0; k < n; k++) {
      boards.push({ x: from + ((k + 0.5) * (to - from)) / n, w: (to - from) / n - 0.025, z: 0, d: 1.95, c: colors[k % colors.length], y: 0, vy: 0, rz: 0, rx: 0, t: Infinity, spin: r.range(-2, 2), far });
    }
  };
  /** Splintered ends either side of a hole. `way` is 1 on the near side of it, -1 on the far side. */
  const snapOff = (x, way, colors) => {
    for (let k = 0; k < 7; k++) {
      const w = r.range(0.06, 0.24);
      boards.push({ x: x + (way * w) / 2, w, z: (k - 3) * 0.278, d: 0.26, c: colors[k % 2], y: 0, vy: 0, rz: 0, rx: 0, t: Infinity, spin: r.range(-2, 2) });
    }
  };
  const cr = ledge.crumble;
  const GOLD = ['#ffcf1f', '#ffbe0a'];
  const wood = cr ? ['#a59a92', '#8d827c'] : ledge.slide ? ['#e0567a', '#ffffff'] : ledge.tiny ? ['#8d62c9', '#7a50b8'] : ['#c98a4e', '#b97a40'];
  if (ledge.slide) lay(ledge.cliff - ledge.slide.amp - 0.1, ledge.cliff, wood); // tucked under the grass
  if (cr) lay(ledge.cliff, ledge.edge0, wood); // the gold tip moves back as boards drop
  else {
    if (see) lay(ledge.cliff, see.hold, ['#ef4a3c', '#ffffff'], true); // neither end of a see-saw will hold you
    // A drawbridge's far part, and a gold cart, are drawn on their own (gear.js)
    const end = ledge.bridge?.at ?? ledge.edge0, from = ledge.cart ? end : Math.min(ledge.gold0, end);
    const isle = (ledge.hops || ledge.nets) && ledge.gap ? ['#74c94a', '#63b83c'] : wood; // a stunt's near bit is a grassy island: safe to stop on, and the trampoline on its lip throws you on
    lay(see?.hold ?? ledge.cliff, ledge.gap?.a ?? from, isle);
    if (ledge.gap && from > ledge.gap.b + 0.05) lay(ledge.gap.b, from, wood); // the far bit before its gold tip: wood you can stop on
    if (from < end) lay(from, end, GOLD);
    if (see) lay(ledge.edge0, ledge.edge0 + see.far, ['#ef4a3c', '#ffffff'], true);
    if (ledge.gap) { snapOff(ledge.gap.a, 1, isle); snapOff(ledge.gap.b, -1, GOLD); }
  }
  const plank = new THREE.InstancedMesh(SHAPES.box, paintInstanced, boards.length);
  plank.castShadow = true;
  plank.receiveShadow = true;
  plank.frustumCulled = false;
  boards.forEach((bd, k) => plank.setColorAt(k, new THREE.Color(bd.c)));
  group.add(plank);

  let goldBoards = cr ? Math.round((ledge.edge0 - ledge.gold0) / cr.board) : 0;
  const tint = new THREE.Color();
  const paintBoard = (k, c) => { plank.setColorAt(k, tint.set(c)); plank.instanceColor.needsUpdate = true; };

  let chili = null;
  if (ledge.chili != null) {
    const cb = new Builder();
    cb.add('ball', '#ff2d1a', [0, 0.06, 0], [0.15, 0.2, 0.15]);
    cb.add('ball', '#ff2d1a', [0.05, -0.12, 0], [0.11, 0.17, 0.11], [0, 0, 0.35]);
    cb.add('cone', '#ff2d1a', [0.16, -0.31, 0], [0.075, 0.24, 0.075], [0, 0, Math.PI + 0.6]);
    cb.add('ball', '#46a83a', [0, 0.23, 0], [0.1, 0.05, 0.1]);
    cb.add('tube', '#46a83a', [-0.02, 0.32, 0], [0.025, 0.16, 0.025], [0, 0, 0.3]);
    chili = cb.mesh();
    chili.scale.setScalar(1.35);
    chili.position.set(ledge.chili + 0.2, y(ledge.chili) + 0.75, 0);
    group.add(chili);
  }

  let pill = null;
  if (ledge.giant != null) {
    pill = capsuleShape().mesh();
    pill.scale.setScalar(1.6);
    pill.rotation.order = 'YXZ';
    pill.position.set(ledge.giant + 0.2, y(ledge.giant) + 0.85, 0);
    group.add(pill);
  }

  let pad = null;
  if (ledge.spring != null) { // a trampoline, flat on the ground
    const pb = new Builder();
    pb.add('tube', '#ff3d6e', [0, 0.05, 0], [0.78, 0.1, 0.78]);
    pb.add('tube', '#ffffff', [0, 0.056, 0], [0.68, 0.1, 0.68]);
    pb.add('tube', '#2b6cf0', [0, 0.062, 0], [0.6, 0.1, 0.6]);
    pb.add('tube', '#ffcf1f', [0, 0.068, 0], [0.3, 0.1, 0.3]);
    pb.add('tube', '#2b6cf0', [0, 0.074, 0], [0.15, 0.1, 0.15]);
    pad = pb.mesh();
    pad.position.set(ledge.spring + 0.2, y(ledge.spring), 0);
    group.add(pad);
  }
  if (ledge.net != null) { // a net slung between four posts, hung on its own so it can stretch
    const nx = 0.95, nz = 1.12, mid = ledge.net + 0.62, gy = y(ledge.net);
    const dip = (x, z) => -0.2 * (1 - (x / nx) ** 2) * (1 - (z / nz) ** 2);
    b.add('box', '#33224a', [mid, gy + 0.012, 0], [nx * 2, 0.02, nz * 2]);
    for (const x of [-nx, nx]) for (const z of [-nz, nz]) {
      b.add('tube', '#ffffff', [mid + x, gy + 0.3, z], [0.075, 0.6, 0.075]);
      b.add('tube', '#ff3d9a', [mid + x, gy + 0.3, z], [0.085, 0.16, 0.085]);
      b.add('ball', '#ff3d9a', [mid + x, gy + 0.63, z], 0.12);
    }
    const nb = new Builder();
    for (const z of [-nz, nz]) nb.add('box', '#ff3d9a', [0, 0, z], [nx * 2, 0.09, 0.09]);
    for (const x of [-nx, nx]) nb.add('box', '#ff3d9a', [x, 0, 0], [0.09, 0.09, nz * 2]);
    const rope = (x0, z0, x1, z1) => {
      const h0 = dip(x0, z0), h1 = dip(x1, z1), len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(h1 - h0, len);
      const at = [(x0 + x1) / 2, (h0 + h1) / 2, (z0 + z1) / 2];
      if (z0 === z1) nb.add('box', '#ffffff', at, [len * 1.05, 0.035, 0.045], [0, 0, a]); else nb.add('box', '#ffffff', at, [0.045, 0.035, len * 1.05], [-a, 0, 0]);
    };
    const N = 6;
    for (let q = 1; q < N; q++) for (let k = 0; k < N; k++) {
      const u = (n, h) => -h + (2 * h * n) / N;
      rope(u(k, nx), u(q, nz), u(k + 1, nx), u(q, nz));
      rope(u(q, nx), u(k, nz), u(q, nx), u(k + 1, nz));
    }
    pad = nb.mesh();
    pad.position.set(mid, gy + PAD_HEIGHT + 0.06, 0);
    group.add(pad);
  }

  let arm = null;
  if (ledge.gate) {
    const ab = new Builder();
    for (let k = 0; k < 7; k++) ab.add('box', k % 2 ? '#ffffff' : '#ef2f2a', [0, 0, 0.12 + k * 0.38], [0.13, 0.15, 0.38]);
    ab.add('ball', '#ff5a3c', [0, 0, 2.6], 0.12);
    arm = ab.mesh();
    arm.position.set(ledge.gate.at, 0.62, -1.36);
    group.add(arm);
  }

  // Fog sits over the brink and the whole plank. The stop sign pokes out of it.
  let fog = null;
  const puffs = [];
  if (ledge.fog) {
    for (let x = ledge.cliff - 0.7; x < ledge.edge0 + 1; x += 0.5) for (let z = -1.25; z < 1.4; z += 0.62) {
      puffs.push({ x: x + r.range(-0.14, 0.14), y: r.range(0.12, 0.42), z: z + r.range(-0.12, 0.12), s: r.range(0.46, 0.7), p: r.range(0, 6.3) });
    }
    fog = new THREE.InstancedMesh(SHAPES.blob, new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.16 }), puffs.length);
    fog.frustumCulled = false;
    group.add(fog);
  }
  let fogK = 1;

  let lost = 0;
  let fever = false;
  let painted = false;
  let broken = false;
  let kick = 0;
  const dress = () => { // repaint after boards drop, or when fever turns them all gold
    boards.forEach((bd, k) => paintBoard(k, (fever && !bd.far) || (cr && k >= boards.length - lost - goldBoards) ? GOLD[k % 2] : bd.c));
  };
  if (cr) dress();

  // A see-saw waits with its near end down, levels off as you reach the middle, and tips if you pass it.
  const lean = see ? Math.atan(SEESAW_TILT) : 0;
  let tip = lean, tipV = 0;

  const self = {
    ledge, group, biome, chili, pill, boards, gear, plank,
    rider: null, // where the bird is on a see-saw, if it is on it
    get tip() { return tip; },
    /** How high the plank is at s. Only a see-saw's changes. */
    deck: (s) => (see && s > ledge.cliff ? rise + (s - ledge.edge0) * Math.tan(tip) : 0),
    end: ledge.edge0 + (see?.far ?? 0),
    fogged: true, // cleared when you let go, so you can watch the stop
    shaky: false, // the next board is about to drop
    get fever() { return fever; },
    get lost() { return lost; },
    setFever() { fever = true; dress(); },
    get painted() { return painted; },
    /** Gold paint: the gold tip doubles. It grows by whole boards, so what you see is exactly what counts. False if there is nothing left to paint. */
    paint() {
      if (ledge.cart || ledge.bridge) return false; // their gold is not on the boards
      const near = ledge.gap?.b ?? see?.hold ?? ledge.cliff; // gold only goes where it counts
      const wood = boards.filter((bd) => !bd.far && bd.x > near && bd.x < ledge.gold0), tip = ledge.edge0 - ledge.gold0;
      let n = Math.min(Math.max(1, Math.round(tip / (wood[0]?.w ?? 1))), Math.max(1, Math.floor(wood.length * 0.6)), wood.length);
      if (!n) return false;
      painted = true;
      const from = wood[wood.length - n];
      ledge.gold0 = from.x - (wood.length > n ? (from.x - wood[wood.length - n - 1].x) / 2 : from.x - near);
      ledge.gold = ledge.edge - (ledge.edge0 - ledge.gold0);
      if (cr) goldBoards += n; else boards.forEach((bd, k) => { if (!bd.far && bd.x > ledge.gold0) bd.c = GOLD[k % 2]; });
      dress();
      return true;
    },
    setGate(k) { if (arm) arm.rotation.x = -(1 - k) * 1.42; },
    spring() { kick = 1; },
    x: 0, y: 0, bounce: 0,
    extras: [], // the prize and the trap main.js hangs on this ledge
    place(x, wy) { self.x = x; self.y = wy; group.position.set(x, wy, 0); },
    height: (s) => (s > ledge.cliff ? self.deck(s) : y(s)),
    /** How far the plank has sunk at s under a bird: the boards bend as the square of the reach (the bird rides it down). */
    sag(s) {
      if (see || s <= ledge.cliff) return 0;
      const k = clamp01((s - ledge.cliff) / Math.max(0.01, ledge.edge - ledge.cliff));
      return self.bounce * k * k;
    },
    /**
     * The top of whatever is under s, as it is drawn this frame: the grass, or the board there, sunk with the sag (each
     * board sits level at the sag of its middle) or tipped with a see-saw. Lines and skid marks lie on it.
     */
    top(s) {
      if (s <= ledge.cliff) return y(s);
      if (see) return self.deck(s) - PLANK_TOP * Math.cos(tip);
      const shift = cr ? 0 : ledge.edge - ledge.edge0;
      for (const bd of boards) if (!bd.far && bd.z === 0 && Math.abs(bd.x + shift - s) <= bd.w / 2 + 0.013) return bd.y - PLANK_TOP - self.sag(bd.x + shift);
      return -PLANK_TOP - self.sag(s);
    },
    /** The colour of the floor at s, for a skid mark to sink into: the board there, or the plain grass stripe. Null on anything else. */
    floorColor(s) {
      if (s > ledge.cliff) {
        const shift = cr ? 0 : ledge.edge - ledge.edge0;
        for (const bd of boards) if (!bd.far && bd.z === 0 && Math.abs(bd.x + shift - s) <= bd.w / 2 + 0.013) return bd.c;
        return null;
      }
      return patchAt(s) || gearLane(ledge, s, 0) !== undefined ? null : biome.top[Math.abs(Math.floor(s)) % 2];
    },
    /** Which way that top slopes at s, radians. Boards stay level as they sink, so only the grass and a see-saw lean. */
    tilt(s) {
      if (s > ledge.cliff) return see ? tip : 0;
      return Math.atan((y(s + 0.04) - y(s - 0.04)) / 0.08);
    },
    breakPlank() { broken = true; boards.forEach((bd, k) => { if (bd.t === Infinity) bd.t = 0.05 * (boards.length - k); }); },
    update(dt, t) {
      if (cr && !broken) {
        const gone = Math.round((ledge.edge0 - ledge.edge) / cr.board);
        if (gone !== lost) {
          lost = gone;
          boards.forEach((bd, k) => {
            if (k >= boards.length - lost) { if (bd.t === Infinity) bd.t = 0; } else Object.assign(bd, { t: Infinity, y: 0, vy: 0, rz: 0, rx: 0 });
          });
          dress();
        }
      }
      gear.update(dt, t, self);
      if (see) {
        const at = self.rider, want = at == null ? lean + Math.sin(t * 2.2) * 0.035 : at > ledge.edge ? -0.75 : lean * clamp01((ledge.edge - at) / (ledge.edge - see.hold));
        tipV += ((want - tip) * (want < 0 ? 30 : 160) - tipV * (want < 0 ? 5 : 15)) * dt;
        tip += tipV * dt;
      }
      const shift = cr ? 0 : ledge.edge - ledge.edge0, cos = Math.cos(tip), sin = Math.sin(tip);
      for (let k = 0; k < boards.length; k++) {
        const bd = boards[k];
        if (bd.t !== Infinity) {
          bd.t -= dt;
          if (bd.t <= 0) { bd.vy -= 22 * dt; bd.y += bd.vy * dt; bd.rz += bd.spin * dt * 2; bd.rx += bd.spin * dt; }
        }
        // The tip sags under the bird's weight.
        const reach01 = clamp01((bd.x + shift - ledge.cliff) / Math.max(0.01, ledge.edge - ledge.cliff));
        const sag = -self.bounce * reach01 * reach01 + (self.shaky && k === boards.length - lost - 1 ? Math.sin(t * 55) * 0.03 : 0);
        if (see) { const d = bd.x - ledge.edge0; _o.position.set(ledge.edge0 + d * cos + 0.075 * sin, rise + d * sin - 0.075 * cos + bd.y, 0); }
        else _o.position.set(bd.x + shift, -0.075 + bd.y + sag, bd.z);
        _o.rotation.set(bd.rx, 0, bd.rz + (see ? tip : 0));
        _o.scale.set(bd.w, 0.13, bd.d);
        _o.updateMatrix();
        plank.setMatrixAt(k, _o.matrix);
      }
      plank.instanceMatrix.needsUpdate = true;
      if (chili) {
        chili.rotation.y = t * 2.6;
        chili.position.y = y(ledge.chili) + 0.75 + Math.sin(t * 4) * 0.08;
      }
      if (pill) {
        pill.rotation.set(-0.6, TO_CAMERA + Math.sin(t * 2.2) * 0.45, -0.62 + Math.sin(t * 3.1) * 0.12); // rocks, so the plus always shows
        pill.position.y = y(ledge.giant) + 0.85 + Math.sin(t * 4) * 0.08;
      }
      if (pad) {
        kick = Math.max(0, kick - dt * 2.4);
        pad.scale.y = ledge.net != null ? 1 - Math.sin(kick * 22) * kick * 3.4 + Math.sin(t * 4) * 0.12 // the mesh flings from a dip to a dome
          : 1 + Math.sin(kick * 16) * kick * 1.6 + Math.sin(t * 5) * 0.12;
      }
      if (fog) {
        fogK += ((self.fogged ? 1 : 0) - fogK) * (1 - Math.exp(-(self.fogged ? 5 : 11) * dt));
        puffs.forEach((p, k) => {
          _o.position.set(p.x + Math.sin(t * 0.7 + p.p) * 0.1, p.y + (1 - fogK) * 0.9 + Math.sin(t * 1.1 + p.p) * 0.05, p.z);
          _o.rotation.set(0, p.p, 0);
          _o.scale.setScalar(Math.max(0.0001, p.s * fogK));
          _o.updateMatrix();
          fog.setMatrixAt(k, _o.matrix);
        });
        fog.instanceMatrix.needsUpdate = true;
        fog.visible = fogK > 0.02;
      }
    },
    dispose() {
      group.removeFromParent();
      ground.geometry.dispose();
      for (const m of [chili, pill, pad, arm]) m?.geometry.dispose();
      gear.dispose();
      if (fog) { fog.material.dispose(); fog.dispose(); }
      for (const e of self.extras) e.dispose();
      plank.dispose();
    },
  };
  self.setGate(gateDrop(ledge, 0));
  self.update(0, 0);
  return self;
}
const _o = new THREE.Object3D();
const clamp01 = (k) => Math.max(0, Math.min(1, k));

/* ---------- clouds ---------- */

export function makeClouds(scene, count = 11) {
  const r = makeRng(77);
  const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 });
  const items = [];
  for (let i = 0; i < count; i++) {
    const b = new Builder();
    const n = r.int(3, 5);
    for (let k = 0; k < n; k++) {
      b.add('blob', '#ffffff', [(k - n / 2) * 0.75, r.range(-0.1, 0.25), r.range(-0.3, 0.3)], [r.range(0.6, 1), r.range(0.4, 0.65), r.range(0.55, 0.85)], [0, r.range(0, 3), 0]);
    }
    const m = b.mesh({ cast: false, receive: false, material: mat });
    m.scale.setScalar(r.range(0.7, 1.5));
    const side = i % 2 ? 1 : -1;
    m.position.set(r.range(-12, 34), r.range(-9.5, -5), side * r.range(3.2, 11));
    m.rotation.y = r.range(-0.4, 0.4);
    scene.add(m);
    items.push({ m, v: r.range(0.1, 0.35), dy: m.position.y });
  }
  const want = new THREE.Color('#ffffff');
  return {
    tint(hex, instant) { want.set(hex); if (instant) mat.color.copy(want); },
    update(dt, focusX, groundY) {
      mat.color.lerp(want, 1 - Math.exp(-dt * 3));
      for (const c of items) {
        c.m.position.x -= c.v * dt;
        c.m.position.y += (groundY + c.dy - c.m.position.y) * Math.min(1, dt * 2);
        if (c.m.position.x < focusX - 18) c.m.position.x += 48;
        if (c.m.position.x > focusX + 30) c.m.position.x -= 48;
      }
    },
  };
}
