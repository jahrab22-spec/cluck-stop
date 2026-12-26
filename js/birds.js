// The flock: every bird is assembled from the same parts with different settings.
import { THREE, Builder } from './gfx.js';
import { makeLocs, trackTop, trackSleeve, trackLeg } from './rasta.js';
import { chefFace, makeWhiskers, chefTop, chefSleeve, chefLeg, ratTail, chefMoves } from './abdula.js';
import { makeHair, makeSwing, makeUp, makeEyes, setEye, dress, bustle, sleeve, boot, makeFlair } from './glam.js';
import { kungfu } from './kungfu.js';
import { madenglish } from './madenglish.js';
import { nanoo } from './nanoo.js';
import { kay } from './kay.js';
// Runners with a kit of their own: each brings its clothes, face, eyes, hair and moves (see kungfu.js for the shape of one).
const KIT = { kungfu, madenglish, nanoo, kay };

export const FLOCK = [
  { id: 'hen', name: 'Henrietta', at: 0, line: 'Nerves of eggshell.', body: '#ffffff', wing: '#e9eef5', beak: '#ff9d1c', leg: '#ff9d1c', comb: '#f0352b', tail: 'fan', tailColor: '#ffffff' },
  { id: 'rooster', name: 'Big Kev', at: 30, line: 'Thinks the cliff should move.', body: '#d9572b', wing: '#8f2f1c', beak: '#ffc21a', leg: '#ffc21a', comb: '#ff2a2a', bigComb: true, tail: 'plume', tailColor: '#14655a', chest: '#f6a53a' },
  { id: 'duck', name: 'Sir Quacks', at: 80, line: 'Could fly. Forgot.', body: '#ffd52e', wing: '#f5bd12', beak: '#ff7d1a', leg: '#ff7d1a', bill: true, tail: 'flick', tailColor: '#ffd52e' },
  { id: 'penguin', name: 'Slippy', at: 160, line: 'Finds ice relaxing.', body: '#2b3350', wing: '#1f263e', beak: '#ffa51f', leg: '#ffa51f', chest: '#ffffff', face: '#ffffff', tail: 'stub', tailColor: '#1f263e' },
  { id: 'flamingo', name: 'Flo', at: 280, line: 'Stops on one leg. Shows off.', body: '#ff7fae', wing: '#ff5b96', beak: '#2e2733', leg: '#ff5b96', neck: 0.42, legs: 0.25, tail: 'flick', tailColor: '#ff5b96', small: true },
  { id: 'kungfu', name: 'Kung Fu', at: 380, line: 'Stops like a falling leaf.', body: '#7a1a36', wing: '#7a1a36', head: '#fbefd6', beak: '#ffb52e', leg: '#ffb52e', tail: 'none', tailColor: '#fff4df', kit: 'kungfu', voice: ['whoosh'],
    tip: '#e8a33a', wattle: '#ff3a30', brow: '#4a3324', braid: ['#2a1b14', '#4a3226'], satin: '#1b1219', vest: '#3a2430', shirt: '#fbf8f0', tie: '#ffc83d', square: '#ffc83d', gold: '#ffc83d', pants: '#2a1a24', shoe: '#15121a' },
  { id: 'turkey', name: 'Gravy', at: 450, line: 'Has nothing left to lose.', body: '#7c4a33', wing: '#5f3524', beak: '#ffc861', leg: '#e88b3c', comb: '#ff4b3e', tail: 'wheel', tailColor: '#e07a2d', head: '#6fb7d6' },
  { id: 'nanoo', name: 'Nanoo', at: 500, line: "Cliff's not going anywhere.", body: '#7fa67b', wing: '#7fa67b', head: '#c98445', beak: '#ffb52e', beak2: '#8a4a22', leg: '#ffb52e', tail: 'stub', tailColor: '#5f8a5c', kit: 'nanoo', voice: ['cluck', 0.72],
    eye: '#2a1810', lash: '#5a3420', hoodie: ['#7fa67b', '#5f8a5c'], string: '#fbf6ea', tip: '#f0b429', patch: '#f0b429', hat: ['#f0b429', '#d99a17', '#c88a10'], shades: ['#1d1626', '#ff7a3a'], sock: '#fbf6ea', slide: ['#22262e', '#2fb5a8'] },
  { id: 'glam', name: 'Pumpkin', at: 550, line: 'Never out of season.', body: '#ffdf3d', wing: '#ffdf3d', beak: '#ff8a2a', leg: '#ffdf3d', legs: 0.05, tail: 'bustle', tailColor: '#ffc527', glam: true, eye: ['#a5602a', '#4a2412'],
    curl: ['#472419', '#eda547', '#1b0d10'], lid: ['#c4662a', '#ffdf3d'], lips: ['#b3134f', '#dd3f78'], blush: '#ff8a5c', jacket: ['#12a274', '#07694d'], skirt: ['#ffd93b', '#f7b81c'], trim: '#fff6dc', gold: '#ffbe2e', gem: '#1fc79a', bag: ['#07694d', '#ffbe2e'], bow: '#0f8a63', boots: ['#12a274', '#ffbe2e'] },
  { id: 'rasta', name: 'Irie', at: 620, line: 'No rush. Every ledge is fine.', body: '#262a36', wing: '#262a36', head: '#96603a', beak: '#ffb52e', leg: '#ffb52e', tail: 'flick', tailColor: '#96603a', track: true,
    locs: ['#5a3724', '#33200f'], flag: ['#e8322f', '#ffc928', '#1f9d49'], trim: '#ffc928' },
  { id: 'kay', name: 'Kay', at: 660, line: 'Fresh cut. Fresher stops.', body: '#2547c9', wing: '#f3e9d2', head: '#c98445', beak: '#ffc21a', leg: '#ffc21a', tail: 'flick', tailColor: '#2547c9', kit: 'kay', voice: ['stomp'],
    hair: '#2a1b14', hairTop: '#3a281e', coil: '#4d3627', fade: '#33261f', rib: ['#2547c9', '#fbf6ea'], letter: '#f3e9d2', edge: '#e8322f', gold: '#ffc83d', joggers: '#2b2d38', kicks: ['#fbfbf7', '#e8322f', '#d9d6cc'] },
  { id: 'robot', name: 'CL-UK 3000', at: 700, line: 'Calculated it. Still fell.', body: '#b8c6d6', wing: '#8093a8', beak: '#ffcf1f', leg: '#5d6d80', comb: '#22d3c5', tail: 'antenna', tailColor: '#22d3c5', eye: '#22d3c5', boxy: true },
  { id: 'madenglish', name: 'Mad English', at: 780, line: 'Mad as a box of frogs.', body: '#6b3fc4', wing: '#6b3fc4', head: '#5c3523', beak: '#ffb52e', beakLow: '#e88f1c', leg: '#5c3523', tail: 'stub', tailColor: '#4a2a8c', kit: 'madenglish', voice: ['yelp'],
    eye: '#1d1626', curl: ['#c8141d', '#ec3d3a', '#5c0a10'], brow: '#b8301a', blush: '#a84c60', lips: ['#b3134f', '#dd3f78'], lash: '#120a10', gem: '#1fc79a', gold: '#ffc83d', dress: ['#6b3fc4', '#4a2a8c'], dots: '#ffd23a', sash: '#e8322f', trim: '#fff8ee', glasses: ['#18bfb3', '#0e7f78'], socks: [['#d2232f', '#ffffff'], ['#2c9a4c', '#ffd23a']] },
  { id: 'chef', name: 'Adoula', at: 850, line: 'Every stop, plated perfectly.', body: '#f7f5ef', wing: '#f7f5ef', head: '#8a5a3c', muzzle: '#b98a66', beak: '#eea0a6', leg: '#eea0a6', tail: 'rat', tailColor: '#eea0a6', chef: true,
    beard: ['#1c120d', '#3a271c'], hat: '#ffffff', shemagh: ['#d8282f', '#fbf7f0'], button: '#2b2420', trousers: ['#2d2f3a', '#f0eee8'] },
  { id: 'golden', name: 'The Goose', at: 1000, line: 'Worth more than you.', body: '#ffcb1f', wing: '#f2ab00', beak: '#ff7d1a', leg: '#ff7d1a', neck: 0.3, bill: true, tail: 'flick', tailColor: '#ffe37a', crown: true, chest: '#ffe37a' },
];
export const birdById = (id) => FLOCK.find((b) => b.id === id) ?? FLOCK[0];

const S = 1.12; // overall size

/** The leg and its foot side on, as (x, y) points in the leg's own space, each only once, so they are cheap to turn. */
function footOutline(g) {
  const pts = new Map(), p = new THREE.Vector3();
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  g.traverse((o) => {
    if (!o.geometry) return;
    const at = o.geometry.attributes.position, m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    for (let k = 0; k < at.count; k++) { p.fromBufferAttribute(at, k).applyMatrix4(m); pts.set(`${Math.round(p.x * 2000)},${Math.round(p.y * 2000)}`, [p.x, p.y]); }
  });
  return [...pts.values()];
}
/** Where the feet are, side on, in the bird's own space: the lowest point (sole), the back of what is down there (heel) and the front (toe). */
function feetAt(soles, legs, legLen, lean, rest = false) {
  const cl = Math.cos(lean), sl = Math.sin(lean), all = [];
  soles.forEach((pts, k) => {
    const a = rest ? 0 : legs[k].rotation.z, ca = Math.cos(a), sa = Math.sin(a), lx = legs[k].position.x, ly = rest ? legLen : legs[k].position.y;
    for (const [x, y] of pts) { const px = ca * x - sa * y + lx, py = sa * x + ca * y + ly; all.push(cl * px - sl * py, sl * px + cl * py); }
  });
  let sole = Infinity;
  for (let i = 1; i < all.length; i += 2) sole = Math.min(sole, all[i]);
  let heel = Infinity, toe = -Infinity;
  for (let i = 0; i < all.length; i += 2) if (all[i + 1] < sole + 0.025) { heel = Math.min(heel, all[i]); toe = Math.max(toe, all[i]); }
  return { sole, heel, toe };
}

export function makeBird(id) {
  const c = birdById(id), kit = KIT[c.kit];
  const root = new THREE.Group();
  const lean = new THREE.Group(); // pivots at the toes
  const body = new THREE.Group();
  const head = new THREE.Group();
  root.add(lean);
  lean.add(body);
  root.scale.setScalar(S);

  const legLen = 0.27 + (c.legs ?? 0);
  const neck = c.neck ?? 0;
  const k = c.small ? 0.84 : 1;
  const main = c.boxy ? 'box' : 'ball';
  const bs = c.boxy ? [0.72, 0.62, 0.62] : [0.45 * k, 0.4 * k, 0.38 * k];

  const b = new Builder();
  b.add(main, c.skirt?.[0] ?? c.body, [0, 0.33 * k, 0], bs, [0, 0, 0.18]); // under a gown it is a petticoat, for when she flips
  if (c.chest) b.add('ball', c.chest, [0.12, 0.3 * k, 0], [0.37 * k, 0.33 * k, 0.33 * k], [0, 0, 0.2]);
  if (!c.boxy) b.add('ball', c.body, [0.19, 0.58 * k, 0], [0.25 * k, 0.32, 0.26 * k], [0, 0, -0.35]);
  if (neck) b.add('tube', c.body, [0.27, 0.7 + neck / 2, 0], [0.095, neck + 0.3, 0.095], [0, 0, -0.06]);
  if (c.boxy) {
    b.add('tube', '#ffcf1f', [0.37, 0.4, 0], [0.11, 0.04, 0.11], [0, 0, Math.PI / 2]);
    for (const z of [-0.2, 0.2]) b.add('ball', '#5d6d80', [-0.34, 0.5, z], 0.045);
  }
  if (c.glam) dress(b, c);
  if (c.track) trackTop(b, c);
  if (c.chef) chefTop(b, c);
  kit?.top?.(b, c);
  // The tail is its own piece, because the fox can bite it off.
  const hull = b.mesh();
  const t = c.tailColor;
  const plume = new Builder();
  if (c.tail === 'fan') for (const [z, h] of [[-0.13, 0.27], [0, 0.35], [0.13, 0.27]]) plume.add('ball', t, [-0.43, 0.6, z], [0.12, h, 0.08], [z * 2, 0, 0.75]);
  if (c.tail === 'plume') for (let q = 0; q < 5; q++) plume.add('ball', q % 2 ? '#0f4d5a' : t, [-0.5 - q * 0.035, 0.76 - q * 0.1, (q % 2 ? 0.07 : -0.05)], [0.1, 0.44 - q * 0.03, 0.06], [0, 0, 0.55 + q * 0.22]);
  if (c.tail === 'flick') plume.add('cone', t, [-0.47 * k, 0.5 * k, 0], [0.15, 0.34, 0.17], [0, 0, 0.95]);
  if (c.tail === 'stub') plume.add('cone', t, [-0.42, 0.2, 0], [0.13, 0.26, 0.16], [0, 0, 1.7]);
  if (c.tail === 'wheel') for (let q = -3; q <= 3; q++) {
    plume.add('ball', t, [-0.4, 0.62 + Math.cos(q * 0.42) * 0.36, Math.sin(q * 0.42) * 0.5], [0.05, 0.34, 0.12], [q * 0.42, 0, 0]);
    plume.add('ball', '#fff0cf', [-0.41, 0.62 + Math.cos(q * 0.42) * 0.62, Math.sin(q * 0.42) * 0.76], [0.045, 0.07, 0.085], [q * 0.42, 0, 0]);
  }
  if (c.tail === 'antenna') { plume.add('tube', '#5d6d80', [-0.42, 0.75, 0], [0.022, 0.42, 0.022], [0, 0, 0.4]); plume.add('ball', t, [-0.51, 0.97, 0], 0.075); }
  if (c.tail === 'bustle') bustle(plume, c);
  if (c.tail === 'rat') ratTail(plume);
  kit?.tail?.(plume, c);
  const tailMesh = plume.mesh();
  const sore = new Builder().add('ball', '#ff9db0', [-0.4 * k, 0.42 * k, 0], [0.13, 0.16, 0.17]).add('box', '#fff3d6', [-0.52 * k, 0.45 * k, 0], [0.03, 0.05, 0.19], [0.7, 0, 0]).add('box', '#fff3d6', [-0.52 * k, 0.45 * k, 0], [0.03, 0.05, 0.19], [-0.7, 0, 0]).mesh();
  sore.visible = false;
  body.add(hull, tailMesh, sore);

  // Head
  const h = new Builder();
  const hc = c.head ?? c.body;
  h.add(main, hc, [0, 0, 0], c.boxy ? [0.46, 0.4, 0.46] : 0.265);
  if (c.face) h.add('ball', c.face, [0.07, -0.02, 0], [0.225, 0.2, 0.235]);
  if (c.bill) h.add('ball', c.beak, [0.31, -0.055, 0], [0.19, 0.05, 0.13]);
  else if (c.glam) makeUp(h, c);
  else if (c.chef) chefFace(h, c);
  else if (kit?.face) kit.face(h, c);
  else if (c.id === 'flamingo') { h.add('ball', '#ffe3ec', [0.27, -0.04, 0], [0.1, 0.07, 0.07]); h.add('cone', c.beak, [0.37, -0.12, 0], [0.065, 0.18, 0.065], [0, 0, Math.PI + 0.35]); }
  else h.add('cone', c.beak, [0.33, -0.04, 0], [0.095, 0.22, 0.1], [0, 0, -Math.PI / 2]);
  if (c.comb) {
    const m = c.bigComb ? 1.45 : 1;
    for (const [x, y, r] of [[-0.12, 0.25, 0.075], [0, 0.29, 0.095], [0.12, 0.26, 0.075]]) h.add(c.boxy ? 'box' : 'ball', c.comb, [x, y + (m - 1) * 0.08, 0], [r * m * (c.boxy ? 1.4 : 1), r * 1.25 * m, 0.055 * m]);
    h.add('ball', c.comb, [0.24, -0.2, 0], [0.06, 0.1 * m, 0.06]);
  }
  if (c.crown) {
    h.add('tube', '#ff4b6e', [0, 0.28, 0], [0.15, 0.1, 0.15]);
    for (let q = 0; q < 5; q++) h.add('cone', '#ff4b6e', [Math.cos(q * 1.257) * 0.12, 0.38, Math.sin(q * 1.257) * 0.12], [0.045, 0.14, 0.045]);
  }
  head.add(h.mesh());
  const whisk = c.chef ? makeWhiskers() : null;
  if (whisk) head.add(whisk);
  const eyes = c.glam ? makeEyes(head, c) : [];
  if (!c.glam) for (const z of [-1, 1]) {
    const e = new THREE.Group();
    const wb = new Builder(), pb = new Builder();
    if (kit?.eye) kit.eye(wb, pb, z, c);
    else { wb.add('ball', '#ffffff', [0, 0, 0], [0.1, 0.11, 0.075]); pb.add('ball', c.eye ?? '#1d1626', [0.055, 0, z * 0.035], [0.055, 0.062, 0.05]); }
    const w = wb.mesh({ receive: false, cast: false }), p = pb.mesh({ receive: false, cast: false });
    e.add(w, p);
    e.position.set(0.15, 0.065, z * 0.19);
    head.add(e);
    eyes.push({ e, p });
  }
  head.position.set(0.31, (neck ? 0.86 + neck : 0.9 * (c.small ? 0.94 : 1)), 0);
  body.add(head);
  const swing = c.glam || c.track || kit?.hair ? makeSwing() : null, flair = c.glam ? makeFlair() : null;
  if (c.glam) head.add(makeHair(c));
  if (c.track) head.add(makeLocs(c));
  if (kit?.hair) head.add(kit.hair(c));

  // Wings and legs pivot at the shoulder and hip.
  const wings = [-1, 1].map((z) => {
    const g = new THREE.Group();
    const w = new Builder();
    if (c.glam) sleeve(w, c, z);
    else if (c.track) trackSleeve(w, c, z);
    else if (c.chef) chefSleeve(w, c, z);
    else if (kit?.sleeve) kit.sleeve(w, c, z);
    else w.add(main, c.wing, [-0.1, -0.13, z * 0.02], c.boxy ? [0.42, 0.3, 0.07] : [0.27 * k, 0.2 * k, 0.07], [0, 0, 0.3]);
    g.add(w.mesh());
    g.position.set(0.02, 0.47 * k, z * 0.35 * k);
    body.add(g);
    return g;
  });
  const legs = [-1, 1].map((z) => {
    const g = new THREE.Group();
    const l = new Builder();
    if (c.glam) boot(l, c, legLen);
    else if (c.track) trackLeg(l, c, legLen, z);
    else if (c.chef) chefLeg(l, c, legLen, z);
    else if (kit?.leg) kit.leg(l, c, legLen, z);
    else l.add('tube', c.leg, [0, -legLen / 2, 0], [0.036, legLen, 0.036]);
    if (!c.glam && !c.track && !c.chef && !kit?.leg) for (const q of [-0.5, 0, 0.5]) l.add('ball', c.leg, [0.08, -legLen + 0.022, q * 0.12], [0.11, 0.028, 0.034], [0, -q, 0]);
    g.add(l.mesh());
    g.position.set(0, legLen, z * 0.15);
    lean.add(g);
    return g;
  });

  const st = { pose: 'idle', lean: 0, flap: 0, squash: 1, eye: 1, look: 0, phase: 0, turn: 0, blink: 2, plant: 0 };
  const ease = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
  // The outline of each foot, side on, so a skid can keep its heels on the plank (see plant below).
  const soles = legs.map(footOutline);
  const rest = feetAt(soles, legs, legLen, 0, true);

  return {
    root, id: c.id, info: c, state: st,
    /**
     * How far the heels are behind the point a stop is measured at (the toes), in world units, as the bird is drawn now,
     * big bird included. off: how far behind that point the game puts the bird's root, at normal size (0.2 everywhere).
     * While it skids the heels stay right there too (see plant), so a line drawn there is under the heels all the way.
     */
    heelBack(off = 0.2) { return (off / S - rest.heel) * root.scale.x; },
    grow(k) { root.scale.setScalar(S * k); },
    /** The fox takes the tail, a gold stop grows it back. */
    tail(on) { tailMesh.visible = on; sore.visible = !on; },
    /** pose: idle | run | skid | teeter | air | panic | cheer */
    update(dt, t, pose, speed = 0) {
      st.since = pose === st.pose ? (st.since ?? 0) + dt : 0; // how long in this pose, for moves that tell a little story
      st.pose = pose;
      let lean01 = 0, flap = 0, eye = 1, squash = 1, bob = 0, l0 = 0, l1 = 0, look = 0, nod = 0, roll = 0;
      if (pose === 'idle') {
        bob = Math.sin(t * 3.2) * 0.018; squash = 1 + Math.sin(t * 3.2) * 0.02;
        nod = Math.sin(t * 0.9) > 0.86 ? -0.55 : 0; look = Math.sin(t * 0.7) * 0.35;
      } else if (pose === 'run') {
        st.phase += dt * (5 + speed * 2.5);
        const p = st.phase;
        l0 = Math.sin(p) * 1.05; l1 = -l0;
        bob = Math.abs(Math.sin(p)) * 0.1; lean01 = -0.12 - speed * 0.022;
        flap = 0.25 + Math.sin(p * 2) * 0.2 + speed * 0.03; nod = Math.sin(p * 2) * 0.12; eye = 1.05;
      } else if (pose === 'skid') {
        lean01 = 0.36 + Math.sin(t * 60) * 0.02; l0 = 0.72; l1 = 0.95; flap = 1.45 + Math.sin(t * 34) * 0.35; eye = 1.42; squash = 0.93; nod = -0.12;
      } else if (pose === 'teeter') {
        const w = Math.sin(t * 9.5);
        lean01 = -0.2 + w * 0.24; l0 = 0.25 - w * 0.2; l1 = 0.1; flap = 1.55 + Math.sin(t * 42) * 0.75; eye = 1.55; nod = -0.2 - w * 0.2; roll = Math.sin(t * 6) * 0.08;
      } else if (pose === 'air') {
        flap = 1.3 + Math.sin(t * 40) * 0.8; l0 = -0.5; l1 = -0.8; lean01 = -0.08; squash = 1.05;
      } else if (pose === 'slam') { // wings in, feet first
        flap = 0.1; l0 = 0.5; l1 = 0.35; lean01 = 0.12; squash = 1.3; eye = 1.6; nod = -0.3;
      } else if (pose === 'fly') { // superbird
        flap = 1.35 + Math.sin(t * 24) * 0.35; l0 = -1.3; l1 = -1.45; lean01 = -1.0; eye = 1.35; nod = 0.7; squash = 1.05;
      } else if (pose === 'ride') {
        flap = 1.1 + Math.sin(t * 13) * 0.5; l0 = 0.35; l1 = -0.35; lean01 = -0.14 + Math.sin(t * 5) * 0.05; eye = 1.25; nod = Math.sin(t * 6) * 0.12; bob = Math.abs(Math.sin(t * 6.5)) * 0.05;
      } else if (pose === 'panic') {
        flap = 1.5 + Math.sin(t * 55) * 1; l0 = Math.sin(t * 32) * 1.1; l1 = -l0; eye = 1.7; look = 1.7; lean01 = 0.1;
      } else if (pose === 'scared') { // frozen, looking back at the fox
        look = 2.3; eye = 1.75; squash = 0.92 + Math.sin(t * 50) * 0.02; flap = 0.5 + Math.sin(t * 46) * 0.25; roll = Math.sin(t * 38) * 0.03; l0 = 0.15; l1 = -0.15; lean01 = -0.12;
      } else if (pose === 'cheer') {
        bob = Math.abs(Math.sin(t * 11)) * 0.26; flap = 1.5 + Math.sin(t * 30) * 0.5; squash = 1 + Math.sin(t * 22) * 0.06; look = 1.1; nod = 0.15;
      }
      if (c.track && pose === 'cheer') { // a skank, knees up on the offbeat
        const q = Math.sin(t * 9), up = Math.max(0, q), dn = Math.max(0, -q);
        l0 = up * 1.05; l1 = dn * 1.05; bob = Math.abs(q) * 0.13; roll = q * 0.17; flap = 0.75 + q * 0.45; lean01 = -0.1; squash = 1 + Math.abs(q) * 0.05; look = 0.5 + q * 0.3; nod = -0.12 * Math.abs(q);
      } else if (c.track && pose === 'idle') { nod = Math.sin(t * 5.2) * 0.13; roll = Math.sin(t * 2.6) * 0.035; }
      const chef = c.chef ? chefMoves(pose, t) : null;
      if (chef?.bob != null) ({ bob, roll, look, flap, l0, l1, lean: lean01 } = chef);
      if (chef?.nod != null) nod = chef.nod;
      const mv = kit?.moves?.(pose, t, st, speed);
      if (mv) ({ bob = bob, roll = roll, look = look, flap = flap, l0 = l0, l1 = l1, lean: lean01 = lean01, nod = nod, squash = squash, eye = eye } = mv);
      const sass = flair?.(dt, pose);
      if (sass) { look += (sass.look - look) * sass.on; nod += (sass.nod - nod) * sass.on; flap += sass.arm * 0.45; }
      const f = pose === 'run' ? 30 : 18;
      st.lean = ease(st.lean, lean01, 14, dt);
      st.flap = ease(st.flap, flap, 30, dt);
      st.squash = ease(st.squash, squash, 16, dt);
      st.eye = ease(st.eye, eye, 18, dt);
      st.look = ease(st.look, look, 10, dt);
      lean.rotation.z = st.lean;
      lean.rotation.x = roll;
      body.position.set(-0.05, legLen + bob, 0);
      body.scale.set(1 / Math.sqrt(st.squash), st.squash, 1 / Math.sqrt(st.squash));
      head.rotation.set(0, -st.look, ease(head.rotation.z, nod - st.lean * 0.6, 14, dt));
      st.wing = ease(st.wing ?? 0, st.flap, f, dt);
      wings[0].rotation.x = st.wing;
      wings[1].rotation.x = -wings[0].rotation.x;
      if (c.chef) { // the spoon hand goes up on its own, and the whiskers twitch with each sniff
        st.spoon = ease(st.spoon ?? 0, chef?.spoon ?? 0, 16, dt);
        wings[1].rotation.x -= st.spoon;
        const sniff = chef?.sniff ? Math.sin(t * 44) : 0;
        whisk.rotation.set(Math.sin(t * 9) * 0.05 + sniff * 0.18, 0, sniff * 0.12);
      }
      legs[0].rotation.z = ease(legs[0].rotation.z, l0, f, dt);
      legs[1].rotation.z = ease(legs[1].rotation.z, l1, f, dt);
      // A skid digs its heels in, toes up. Swinging the legs forward would lift the feet off the plank and walk the heels
      // forward, so the whole bird sits back and down until its heels are on the plank where they were standing: the heel
      // line stays a foot's length behind where the toes will come down, and the feet never float.
      st.plant = ease(st.plant, pose === 'skid' ? 1 : 0, pose === 'skid' ? 30 : 8, dt);
      if (st.plant > 0.002) {
        const now = feetAt(soles, legs, legLen, st.lean);
        lean.position.set((rest.heel - now.heel) * st.plant, (rest.sole - now.sole) * st.plant, 0);
      } else if (lean.position.x || lean.position.y) lean.position.set(0, 0, 0);
      if (kit) { // what a kit adds: wings swung forward (a punch, a point, a thumbs up), legs apart, a twist and a tilt
        const r = mv?.snap ?? 16, wz = mv?.wz ?? [0, 0];
        for (const q of [0, 1]) { wings[q].rotation.z = ease(wings[q].rotation.z, wz[q], r, dt); wings[q].rotation.x += (q ? -1 : 1) * (mv?.wx?.[q] ?? 0); }
        const lx = ease(legs[0].rotation.x, mv?.lx ?? 0, 14, dt);
        legs[0].rotation.x = lx; legs[1].rotation.x = -lx;
        st.twist = ease(st.twist ?? 0, mv?.twist ?? 0, 10, dt); body.rotation.y = st.twist;
        st.tilt = ease(st.tilt ?? 0, mv?.tilt ?? 0, 10, dt); head.rotation.x = st.tilt;
        swing?.update(dt, head, root.scale.x);
      }
      if (c.track) swing.update(dt, head, root.scale.x); // Irie's locs swing too
      st.blink -= dt;
      const shut = st.blink < 0.1 && st.eye < 1.2;
      if (st.blink < 0) st.blink = 1.6 + (t % 1) * 2.4;
      if (!sass) { for (const { e } of eyes) e.scale.set(st.eye, shut ? 0.12 : st.eye, st.eye); return; }
      // Heavy lids when she is at ease, wide open when she isn't.
      for (let k = 0; k < 2; k++) setEye(eyes[k], 1 + (st.eye - 1) * 0.5, shut || (sass.wink && k) ? 0 : 1.22 + (st.eye - 1) * 1.6);
      body.rotation.x = sass.hip; head.rotation.x = -sass.hip * 1.3;
      wings[1].rotation.x -= sass.arm * 2.2; // one hand in her hair
      swing.update(dt, head, root.scale.x);
    },
    dispose() {
      root.removeFromParent();
      root.traverse((o) => o.geometry?.dispose());
    },
  };
}

export function makeFox() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  const tail = new THREE.Group();
  root.add(body);
  const O = '#f47a20', D = '#3b2026', W = '#fff4e6';
  const b = new Builder();
  b.add('ball', O, [0, 0, 0], [0.62, 0.29, 0.28]);
  b.add('ball', O, [0.36, 0.06, 0], [0.32, 0.32, 0.3]);
  b.add('ball', W, [0.5, -0.05, 0], [0.24, 0.25, 0.22]);
  body.add(b.mesh());
  const h = new Builder();
  h.add('ball', O, [0, 0, 0], [0.31, 0.27, 0.33]);
  h.add('cone', O, [0.33, -0.07, 0], [0.15, 0.36, 0.17], [0, 0, -Math.PI / 2 - 0.08]);
  h.add('ball', W, [0.13, -0.12, 0.14], [0.22, 0.13, 0.15]);
  h.add('ball', W, [0.13, -0.12, -0.14], [0.22, 0.13, 0.15]);
  h.add('ball', D, [0.52, -0.09, 0], 0.062);
  for (const z of [-1, 1]) {
    h.add('spike', O, [-0.06, 0.31, z * 0.2], [0.13, 0.34, 0.11], [z * 0.2, 0, 0]);
    h.add('spike', D, [-0.03, 0.4, z * 0.215], [0.075, 0.2, 0.07], [z * 0.2, 0, 0]);
  }
  head.add(h.mesh());
  const lids = [];
  for (const z of [-1, 1]) {
    const e = new Builder().add('ball', '#ffffff', [0, 0, 0], [0.06, 0.08, 0.055]).add('ball', D, [0.036, 0, z * 0.015], [0.036, 0.045, 0.036]).mesh({ cast: false, receive: false });
    e.position.set(0.23, 0.07, z * 0.15);
    const brow = new Builder().add('box', D, [0, 0, 0], [0.04, 0.03, 0.11], [z * 0.45, 0, 0]).mesh({ cast: false, receive: false });
    brow.position.set(0.25, 0.145, z * 0.15);
    head.add(e, brow);
    lids.push(e);
  }
  head.position.set(0.66, 0.3, 0);
  body.add(head);
  tail.add(new Builder().add('ball', O, [-0.36, 0.05, 0], [0.42, 0.19, 0.19]).add('ball', W, [-0.7, 0.06, 0], [0.19, 0.15, 0.15]).mesh());
  tail.position.set(-0.52, 0.08, 0);
  body.add(tail);
  const legs = [[0.38, -0.17], [0.38, 0.17], [-0.38, -0.17], [-0.38, 0.17]].map(([x, z]) => {
    const g = new THREE.Group();
    g.add(new Builder().add('tube', O, [0, -0.12, 0], [0.075, 0.26, 0.075]).add('ball', D, [0.03, -0.29, 0], [0.1, 0.08, 0.08]).mesh());
    g.position.set(x, 0.36, z);
    root.add(g);
    return g;
  });
  const st = { phase: 0 };
  const ease = (a, b2, r, dt) => a + (b2 - a) * (1 - Math.exp(-r * dt));
  root.scale.setScalar(1.12);
  return {
    root,
    /** pose: sleep | prowl | run | stalk | leap | flop | brake | sulk | smug */
    update(dt, t, pose, speed = 0) {
      let by = 0.46, ry = 0, hn = 0, hy = 0, tl = Math.sin(t * 3) * 0.2, lids01 = 1, amp = 0, sq = 1;
      if (pose === 'sleep') { by = 0.24; hn = -0.35; lids01 = 0.1; sq = 1 + Math.sin(t * 2) * 0.05; tl = 1.1; }
      if (pose === 'prowl') { by = 0.38 + Math.sin(t * 5) * 0.015; hn = -0.12; amp = 0.28; st.phase += dt * 6; tl = Math.sin(t * 7) * 0.45; }
      if (pose === 'run') { st.phase += dt * (6 + speed * 1.9); amp = 0.95; by = 0.46 + Math.abs(Math.sin(st.phase)) * 0.12; ry = Math.sin(st.phase) * 0.1; tl = Math.sin(st.phase) * 0.3; }
      if (pose === 'brake') { by = 0.4; ry = 0.18; hn = 0.1; }
      if (pose === 'sulk') { by = 0.42; hn = -0.1 + Math.sin(t * 12) * 0.05; hy = Math.sin(t * 5) * 0.35; tl = Math.sin(t * 14) * 0.5; }
      if (pose === 'stalk') { by = 0.27; ry = -0.12; hn = 0.16; tl = Math.sin(t * 22) * 0.6; sq = 1 + Math.sin(t * 30) * 0.03; }
      if (pose === 'flop') { by = 0.16; ry = -0.05; hn = -0.45 + Math.sin(t * 9) * 0.05; hy = Math.sin(t * 9) * 0.5; sq = 0.72; lids01 = 0.35; tl = 0; }
      if (pose === 'leap') { by = 0.5; ry = 0.12; amp = 0; }
      if (pose === 'smug') { by = 0.44; hn = 0.22; hy = 1.35; tl = Math.sin(t * 5) * 0.7; }
      body.position.y = ease(body.position.y, by, 16, dt);
      body.rotation.z = ease(body.rotation.z, ry, 14, dt);
      body.scale.y = sq;
      head.rotation.z = ease(head.rotation.z, hn, 10, dt);
      head.rotation.y = ease(head.rotation.y, -hy, 10, dt);
      tail.rotation.y = ease(tail.rotation.y, tl, 12, dt);
      lids.forEach((l) => { l.scale.y = lids01; });
      const p = st.phase;
      const spread = pose === 'leap' ? 0.9 : pose === 'flop' ? 1.35 : pose === 'stalk' ? 0.8 : pose === 'brake' ? 0.6 : 0;
      legs.forEach((g, i) => {
        const front = i < 2;
        const swing = amp ? Math.sin(p + (front ? 0 : Math.PI) + (i % 2) * 0.5) * amp : front ? spread : -spread * (pose === 'brake' ? -0.7 : 1);
        g.rotation.z = ease(g.rotation.z, pose === 'sleep' ? 1.35 : swing, 26, dt);
      });
    },
  };
}
