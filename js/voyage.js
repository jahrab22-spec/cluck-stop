// The rides between worlds. The last ledge of a world has something waiting beyond its plank:
// land, hop on, and off you go. Every ride plays by its own one-button rules (see GAMES), and
// both the ride and the world it takes you to are shuffled for each run.
import { THREE, Builder, SHAPES, paint } from './gfx.js';
import { islet, arch, cornShape, WORLD } from './world.js';
import { BUILD } from './mounts.js';
import { spring } from './motion.js';
import { hashString, makeRng } from './rng.js';
import { makeLandmark } from './landmarks.js';

export const CORN = 10;
const LENGTH = 88; // from one world to the next
const BOARD = { crouch: 0.1, fly: 0.48, off: 0.82 }; // seconds: wind up, jump on, and away
const WALL = 0.5; // the cloud bank between the two worlds is this far along
const TAU = Math.PI * 2;
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
const GOLD = '#ffcf1f';

export const RIDES = {
  plane: { name: 'biplane', verb: 'Fly to', tip: 'Fly up and down to grab the corn' },
  cannon: { name: 'cannons', verb: 'Blast off to', tip: 'Tap to fire when it lines up' },
  whale: { name: 'whale', verb: 'Ride the whale to', tip: 'Hold to dive, let go to leap' },
  dragon: { name: 'dragon', verb: 'Ride the dragon to', tip: 'Tap to swap sides. Mind the storms' },
  rocket: { name: 'rocket', verb: 'Rocket to', tip: 'Tap as you pass through each ring' },
  comet: { name: 'shooting star', verb: 'Surf the star to', tip: 'Jump the meteors' },
  phoenix: { name: 'phoenix', verb: 'Ride the phoenix to', tip: 'It has your corn! Tap fast to shake it off' },
  sling: { name: 'slingshot', verb: 'Sling yourself to', tip: 'Hold to pull back. Let go when the dots turn gold' },
  swing: { name: 'balloon swing', verb: 'Swing to', tip: 'Hold to hook a balloon. Let go to fly' },
  coaster: { name: 'rollercoaster', verb: 'Coast to', tip: 'Hold to brake on the red. Let go on the gold' },
  snowboard: { name: 'snowboard', verb: 'Board to', tip: 'Hold in the air to flip. Let go to land flat' },
  trampoline: { name: 'trampolines', verb: 'Bounce to', tip: 'Tap as you land on each one. Never in the air' },
  hotair: { name: 'hot-air balloon', verb: 'Float to', tip: 'Tap to drop a sandbag on each basket. Drop early!' },
  raft: { name: 'river raft', verb: 'Raft to', tip: 'Hold to paddle right. Let go and the river pulls you left' },
  bubble: { name: 'bubble', verb: 'Bubble to', tip: 'Tap to pop your bubble and drop. Tap again to blow a new one' },
  pogo: { name: 'pogo stick', verb: 'Pogo to', tip: 'Hold to squash the spring. Let go on the gold' },
};
export const KINDS = Object.keys(RIDES);
/** The rides since the river raft. Only a seed with the rides mark (rideSeed) deals them, so every older seed keeps its rides. */
export const NEW_RIDES = ['raft', 'bubble', 'pogo'];
const OLD_KINDS = KINDS.filter((k) => !NEW_RIDES.includes(k));
const ABC = 'abcdefghijklmnopqrstuvwxyz0123456789';
const shaped = (seed) => typeof seed === 'string' && /^[a-z][a-z0-9]{10}$/.test(seed);
// Three letters in the middle of a run seed, worked out from the five before them. They come before the power-ups' own three
// letters at the end (powerups.js), which are worked out from everything before those, so the two marks never get in each
// other's way. One older seed in 46656 looks like one by chance.
const rideTag = (seed) => { const h = hashString(`rides3/${seed.slice(0, 5)}`); let t = ''; for (let k = 0; k < 3; k++) t += ABC[Math.floor(h / 36 ** k) % 36]; return t; };
/** A run seed made since the new rides (see rideSeed). */
export const isRideSeed = (seed) => shaped(seed) && seed.slice(5, 8) === rideTag(seed);
/** Marks a fresh run seed as one that deals the new rides too. Mark it before the power-ups do. Anything else comes back as it was. */
export const rideSeed = (seed) => (shaped(seed) ? seed.slice(0, 5) + rideTag(seed) + seed.slice(8) : seed);
/** Which rides this seed deals. */
export const kindsFor = (seed) => (isRideSeed(seed) ? KINDS : OLD_KINDS);
/** What the newer rides' moments sound and look like: a sound from audio.js (and what to pass it), a buzz, a shake, a pop. */
export const CUES = {
  brake: { sound: 'brake' },
  air: { sound: 'whoosh', buzz: 'light', pop: 'Airtime!', cls: 'gold' },
  loop: { sound: 'loop', buzz: 'heavy', shake: 0.2, pop: 'Loop the loop!', cls: 'gold' },
  stretch: { sound: 'stretch' },
  twang: { sound: 'twang', buzz: 'heavy', shake: 0.25 },
  huge: { sound: 'trick', arg: 3, buzz: 'win', shake: 0.3, pop: 'Full power!', cls: 'gold' },
  catch: { sound: 'hay', buzz: 'light' },
  hook: { sound: 'clunk', buzz: 'light' },
  fling: { sound: 'whoosh' },
  great: { sound: 'trick', arg: 2, buzz: 'heavy', pop: 'Great swing!', cls: 'gold' },
  bounce: { sound: 'hay', arg: true, buzz: 'light' },
  // The snowboard: off the kicker, each flip round, and how you came down.
  ollie: { sound: 'whoosh' },
  flip: { sound: 'tap' },
  stomp1: { sound: 'trick', arg: 1, buzz: 'heavy', pop: 'Backflip!', cls: 'gold' },
  stomp2: { sound: 'trick', arg: 3, buzz: 'win', shake: 0.25, pop: 'Double backflip!', cls: 'gold' },
  short: { sound: 'land', buzz: 'light', pop: 'Big ones want two flips' },
  plain: { sound: 'land', pop: 'Hold in the air to flip' },
  wipe: { sound: 'poof', buzz: 'lose', shake: 0.35, pop: 'Wipeout!', cls: 'bad' },
  // The trampolines: each good bounce goes higher.
  ...Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`boing${n}`, { sound: 'sproing', arg: n, buzz: n > 2 ? 'heavy' : 'light', pop: n > 1 ? (n === 5 ? 'Sky high!' : `Bounce ×${n}`) : '', cls: 'gold' }])),
  sag: { sound: 'hay' },
  flop: { sound: 'flop', buzz: 'lose', pop: 'Too soon! Tap as you land', cls: 'bad' },
  // The hot-air balloon.
  drop: { sound: 'clunk' },
  hit: { sound: 'hay', arg: true, buzz: 'heavy', shake: 0.12, pop: 'Got it!', cls: 'gold' },
  bullseye: { sound: 'trick', arg: 2, buzz: 'win', shake: 0.15, pop: 'Bullseye!', cls: 'gold' },
  miss: { sound: 'splat' },
  // The river raft (its splashes and rocks are main.js's 'plunge', 'breach' and 'bump').
  gate: { buzz: 'light' },
  gatemiss: { sound: 'splat', pop: 'Missed a gate', cls: 'bad' },
  over: { sound: 'whoosh', buzz: 'heavy', pop: 'Over the falls!', cls: 'gold' },
  geyser: { sound: 'trick', arg: 2, buzz: 'heavy', shake: 0.25, pop: 'Geyser!', cls: 'gold' },
  // The bubble.
  bpop: { sound: 'bloop', buzz: 'light' },
  blow: { sound: 'blow' },
  cloudbounce: { sound: 'hay', buzz: 'lose', pop: 'Blow a bubble sooner', cls: 'bad' },
  burst: { sound: 'bloop', arg: 1, buzz: 'light' },
  // The pogo stick.
  squash: { sound: 'stretch' },
  spring: { sound: 'sproing', arg: 2 },
  pbull: { sound: 'trick', arg: 1, buzz: 'heavy', pop: 'Bullseye!', cls: 'gold' },
  pland: { sound: 'land', buzz: 'light', pop: 'Land on the gold' },
  pshort: { sound: 'flop', buzz: 'lose', pop: 'Too short! Hold longer', cls: 'bad' },
  plong: { sound: 'flop', buzz: 'lose', pop: 'Too far! Let go sooner', cls: 'bad' },
  rescue: { sound: 'hay' },
  mega: { sound: 'trick', arg: 4, buzz: 'win', shake: 0.3, pop: 'Mega bounce! Triple flip!', cls: 'gold' },
  launch: { sound: 'sproing', arg: 4, buzz: 'heavy' },
};

/** Which ride waits before ledge i. All of them come round before any repeats, in an order set by the seed. */
export function rideFor(seed, i) {
  const kinds = kindsFor(seed), n = Math.floor(i / WORLD) - 1, r = makeRng(hashString(`rides/${seed}/${Math.floor(n / kinds.length)}`));
  const left = [...kinds], order = [];
  while (left.length) order.push(...left.splice(r.int(0, left.length - 1), 1));
  return order[n % kinds.length];
}

export const cloudStuff = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.16 });
const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });

/*
 * How each ride plays. A game gets the route (`way`) and a rider `s` to move:
 *   s.u  how far along, 0 to 1     s.x s.y s.z  where it is     s.tilt s.roll s.yaw  which way up
 *   s.spin s.twirl  stunts, on top of the leaning
 * Nothing to hit, dodge or collect may sit in or just past the cloud bank (WALL): you have to see it coming.
 * and returns:
 *   step(dt, held, t)  move the rider        press()   a finger went down
 *   coach(held)        what the finger at the bottom of the screen says
 *   want()             'down', 'up' or 'tap': what a perfect player would do now (for the autopilot)
 *   view               camera: from where, how far ahead it looks, how close, how wide
 */
const GAMES = {
  /** Hold to climb, let go to dip. */
  plane(way, s) {
    const { r, corn } = way, ARCHES = [0.24, 0.7], T = 5.4;
    const y = (u) => way.y(u) + Math.sin(Math.PI * u) * 5 + Math.sin(TAU * 1.5 * u) * 1.1;
    const phase = r.range(0, TAU), step = r.range(0.85, 1.15) * r.pick([-1, 1]);
    for (let k = 0; k < CORN; k++) { const u = k < 5 ? 0.15 + k * 0.07 : 0.64 + (k - 5) * 0.06; way.corn_(way.x(u), y(u) + Math.sin(phase + (u - 0.15) * 11.5 * step) * 1.45, 0, u); }
    let off = 0, v = 0, stick = 0;
    return {
      seconds: T, y, arches: ARCHES,
      step(dt, held) {
        s.u = Math.min(1, s.u + way.pace(dt) / T);
        stick += ((held ? 27 : -23) - stick) * (1 - Math.exp(-45 * dt)); // the engine takes a moment to answer
        v += (stick - v * 3.6 - Math.sign(off) * Math.max(0, Math.abs(off) - 2) * 130) * dt; // and leans back in at the top and bottom
        off = clamp(off + v * dt, 2.6);
        const ease = way.ease(s.u);
        s.x = way.x(s.u); s.y = y(s.u) + off * ease;
        s.tilt = Math.atan(way.slope(y, s.u)) * 0.8 + v * 0.045 * ease;
        s.spin = way.calm ? 0 : TAU * smooth(clamp01((s.u - 0.47) / 0.13)); // a victory roll into the new world
        if (s.u > 0.47 && !s.rolled) { s.rolled = true; way.emit('roll'); }
      },
      coach: (held) => ['Hold: fly up', 'Let go: dip', held ? 0 : 1, held ? 'down' : ''],
      want() { const c = corn.find((k) => k.u > s.u + 0.012); return c && c.home.y - 0.6 - y(c.u) - off > 0 ? 'down' : 'up'; }, // where it hangs, even if the magnet has it
      // Low enough to follow the bird through an arch, and a little later than the bird.
      get view() { return ARCHES.some((a) => s.u > a - 0.06 && s.u < a + 0.19) ? { from: [-12, 1.9, 1.3], ahead: 3.4, z: 0.7 } : { from: [-12, 4.3, 1.5], ahead: 3.4, z: 0.7 }; },
    };
  },

  /** From cannon to cannon. Each one swings: tap to fire when it lines up with the corn. */
  cannon(way, s) {
    const { r } = way, side = r.pick([-1, 1]), HIT = 0.2;
    const stops = [0, 0.21, 0.41, 0.67, 1].map((f, k) => new THREE.Vector3(lerp(way.dock.x, way.end.x, f), way.y(f) + (k % 4 ? r.range(1, 2.4) : 0), k % 4 ? (k % 2 ? 1 : -1) * side * r.range(2.8, 3.8) : 0));
    const HIGH = 3.4;
    const spot = (k, q, miss, out) => {
      const a = stops[k], b = stops[k + 1], len = b.x - a.x;
      return out.set(lerp(a.x, b.x, q), lerp(a.y, b.y, q) + Math.sin(q * Math.PI) * HIGH, lerp(a.z, b.z, q) + Math.sin(q * Math.PI) * Math.tan(miss) * len * 0.45);
    };
    const at = new THREE.Vector3();
    [[0.38, 0.62], [0.27, 0.5, 0.73], [0.27, 0.5, 0.73], [0.36, 0.6]].forEach((qs, k) => { for (const q of qs) { spot(k, q, 0, at); way.corn_(at.x, at.y - 0.2, at.z); } });
    const guns = stops.slice(0, 4).map((p, k) => {
      const g = k ? BUILD.cannon(true) : way.mount;
      if (k) { g.root.position.copy(p); way.all.add(g.root); }
      const to = stops[k + 1], face = Math.atan2(to.z - p.z, to.x - p.x);
      if (k) g.root.rotation.y = -face;
      return { g, face, phase: r.range(0, 1) < 0.5 ? -Math.PI / 2 : Math.PI / 2, w: 2.7 + k * 0.22 };
    });
    // Dots show where it points, along the path the bird would take.
    const dots = Array.from({ length: 7 }, (_, k) => { const m = new THREE.Mesh(SHAPES.ball, glow('#ffffff')); m.scale.setScalar(0.24 - k * 0.018); m.visible = false; way.all.add(m); return m; });
    let k = 0, clock = 0.3, flying = false, miss = 0, tap = false, lined = false;
    const err = () => 0.62 * Math.sin(guns[k].phase + clock * guns[k].w);
    return {
      seconds: 9, middle: spot(2, 0.35, 0, new THREE.Vector3()), room: 7.4,
      press() { tap = true; },
      step(dt, held, t) {
        clock += dt;
        if (!flying) {
          const g = guns[k], e = err(), on = Math.abs(e) < HIT;
          g.g.root.rotation.y = -(g.face + e);
          if (on && !lined) way.emit('line');
          lined = on;
          s.hide = true;
          s.x = stops[k].x; s.y = stops[k].y + 1.1 * smooth(clamp01(clock / 0.25)); s.z = stops[k].z;
          dots.forEach((m, n) => {
            spot(k, 0.13 + n * 0.055, e, m.position);
            m.visible = clock > 0.12;
            m.material.color.set(on ? GOLD : '#ffffff');
          });
          if ((tap && clock > 0.12) || clock > 2.6) {
            miss = on ? 0 : e;
            flying = true; clock = 0; lined = false;
            g.g.fire();
            for (const m of dots) m.visible = false;
            s.hide = false; s.tilt = 0.5; s.yaw = -g.face;
            way.emit(k ? 'shot' : 'go');
            if (on) way.emit('bull');
            way.fx?.puff(s.x + 1.5, s.y + 1.2, s.z, 20, '#ffffff', 2.2);
          }
          tap = false;
        } else {
          const len = stops[k + 1].x - stops[k].x, w = clamp01(clock / (0.5 + len * 0.013 + (k === 3 ? 0.08 : 0)));
          const q = k === 3 ? w * (1.5 + w * (-0.3 - 0.2 * w)) : w; // the last shot runs out of puff, ready to land
          spot(k, q, miss, at);
          s.x = at.x; s.y = at.y + 1.1 * (1 - q); s.z = at.z;
          s.tilt = Math.cos(q * Math.PI) * 0.5;
          s.spin = way.calm ? 0 : TAU * smooth(q) * (k % 2 ? 1 : -1);
          s.yaw = -guns[k].face * (1 - q);
          if (w >= 1) { k++; flying = false; clock = 0; tap = false; if (k < 4) { way.emit('load'); guns[k].g.fire(); } }
        }
        for (const g of guns) g.g.update(t, flying ? 1 : 0.4, dt);
        s.u = k >= 4 ? 1 : clamp01((s.x - way.dock.x) / (way.end.x - way.dock.x));
      },
      get still() { return !flying; },
      coach: () => (flying ? [] : lined ? ['Now!', '', 0, 'tap big'] : ['Tap when it turns gold', '', 0, '']),
      want: () => (!flying && Math.abs(err()) < 0.09 ? 'tap' : 'up'),
      view: { from: [-12, 7, 0.8], ahead: 5.5, z: 0.84, side: 0.75 },
    };
  },

  /** A dolphin of a whale. Hold to dive, let go to burst out and leap. */
  whale(way, s) {
    const { r } = way, T = 6.05, FLOOR = -2.45, leaps = [1.65, 3.75, 5.15];
    const y = (u) => way.y(u);
    // Corn hangs along the leap you would make by letting go at the right moment.
    leaps.forEach((mid, k) => { for (const d of k === 1 ? [-0.27, -0.09, 0.09, 0.27] : [-0.2, 0, 0.2]) { const u = (mid + d) / T; way.corn_(way.x(u), y(u) + 2.15 - 13 * d * d, 0, u); } });
    // The surface: a see-through river in the sky with foam along its banks.
    const river = new Builder();
    const LAST = 0.92; // it stops short of the new ledge, so no water lies over the lane
    for (let k = 0; k < 40; k++) { const a = -0.02 + k / 40 * LAST, b = a + LAST / 40; river.quad([way.x(a), y(a) + 0.35, 4], [way.x(b), y(b) + 0.35, 4], [way.x(b), y(b) + 0.35, -4], [way.x(a), y(a) + 0.35, -4], k % 2 ? '#8fdcff' : '#a9e6ff'); }
    const water = river.mesh({ cast: false, receive: false, material: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false }) });
    water.renderOrder = 2;
    way.all.add(water);
    way.puffs(84, (k, o) => { const u = (k / 84) * 0.9; const near = k % 2; o.position.set(way.x(u) + r.range(-0.8, 0.8), y(u) + (near ? -0.25 : r.range(-0.1, 0.4)), near ? r.range(4.2, 5.4) : -r.range(3.7, 5)); o.scale.set(r.range(0.9, 1.6), near ? r.range(0.3, 0.45) : r.range(0.5, 0.9), r.range(0.6, 1)); });
    let h = 0, v = 0, time = 0, wet = true;
    return {
      seconds: T, y, wall: 0.45,
      step(dt, held) {
        time += way.pace(dt);
        s.u = Math.min(1, time / T);
        const ease = way.ease(s.u);
        for (let n = 0; n < 2; n++) { // small steps, so every leap is the same height on every phone
          const d = dt / 2;
          v += (h < 0 ? (held ? -34 : 32) - v * 0.9 : held ? -48 : -30) * d;
          if (h < FLOOR) v += ((FLOOR - h) * 100 - v * 9) * d; // the deep pushes back
          h += v * d;
        }
        if (wet && h > 0.25) { wet = false; if (v > 5) way.emit('breach'); }
        else if (!wet && h < 0) { wet = true; if (v < -5) way.emit('plunge'); else v *= 0.5; }
        s.x = way.x(s.u); s.y = y(s.u) + h * ease;
        s.tilt = Math.atan2(v, 19) * ease * 1.1;
      },
      coach: (held) => ['Hold: dive', 'Let go: leap', held ? 0 : 1, held ? 'down' : ''],
      want() { const next = leaps.find((l) => l > time + 0.8); return next && next - time < 1.55 ? 'down' : 'up'; },
      view: { from: [-10.5, 4.4, 5.2], ahead: 3.6, z: 0.88 },
    };
  },

  /** Two lanes. Tap to swing across, and stay out of the storms. */
  dragon(way, s) {
    const { r } = way, Z = 1.8, T = 5.6;
    const y = (u) => way.y(u) + Math.sin(Math.PI * u) * 3.6 + Math.sin(TAU * 1.5 * u) * 0.6;
    let lane = r.pick([-1, 1]);
    const start = -lane, rows = [];
    [0.15, 0.27, 0.385, 0.64, 0.75, 0.855].forEach((u, k) => {
      if (k && (k !== 3 || r.chance(0.5))) lane = -lane;
      for (let n = 0; n < (k % 5 ? 2 : 1); n++) way.corn_(way.x(u) + n * 1.7, y(u), lane * Z, u);
      rows.push({ u, lane, x: way.x(u), storm: null, hit: false });
    });
    const gates = new Builder();
    for (const row of rows) { // lanterns either side of each row, and a thundercloud in the wrong lane
      const gx = row.x - 1.2, gy = y(row.u) - 1.4;
      for (const q of [-1, 1]) {
        gates.add('tube', '#e2392f', [gx, gy + 1.2, q * 4.3], [0.2, 4.4, 0.2]).add('tube', '#2a1a3a', [gx, gy - 1, q * 4.3], [0.28, 0.5, 0.28]).add('box', '#2a1a3a', [gx, gy + 3.4, q * 3.9], [0.26, 0.2, 1.9]);
        gates.add('tube', GOLD, [gx, gy + 3, q * 3.3], [0.24, 0.16, 0.24]).add('ball', '#ff5a3c', [gx, gy + 2.5, q * 3.3], [0.52, 0.5, 0.52]).add('tube', GOLD, [gx, gy + 1.98, q * 3.3], [0.24, 0.14, 0.24]).add('tube', '#ff5a3c', [gx, gy + 1.68, q * 3.3], [0.06, 0.45, 0.06]);
      }
      const c = new Builder();
      for (const [x, yy, z, q] of [[0, 0, 0, 0.95], [0.6, 0.1, 0.5, 0.7], [-0.5, 0.15, -0.5, 0.75], [0.1, 0.4, 0.1, 0.72], [-0.3, 0, 0.65, 0.6]]) c.add('blob', q > 0.72 ? '#5d5f86' : '#74779f', [x, yy, z], [q, q * 0.72, q]);
      for (const [z, q] of [[-0.35, 1], [0.5, 0.75]]) c.add('box', GOLD, [-0.3, -0.72 * q, z], [0.1, 0.62 * q, 0.2 * q], [0.55, 0, 0]).add('box', GOLD, [-0.3, -1.02 * q, z + 0.03], [0.1, 0.16 * q, 0.46 * q]).add('box', GOLD, [-0.3, -1.32 * q, z + 0.02], [0.1, 0.62 * q, 0.16 * q], [0.55, 0, 0]);
      row.storm = c.mesh();
      row.storm.position.set(row.x + 0.8, y(row.u) + 0.7, -row.lane * Z);
      way.all.add(row.storm);
      way.mind('storm', row.x, y(row.u) + 0.7, -row.lane * Z);
    }
    way.all.add(gates.mesh());
    let want = start, stun = 0, vz = 0;
    const past = [];
    s.z = 0;
    const links = [];
    way.mount.sway = (k) => { // each part of the body is where the head was, but never comes apart from the one in front
      const x = s.x + 0.55 - k * 0.68, front = k ? links[k - 1] : 0;
      const p = past.find((q) => q.x <= x) ?? past[past.length - 1];
      return (links[k] = front + clamp((p ? p.z - s.z : 0) - front, 0.42));
    };
    return {
      seconds: T, y,
      press() { want = -want; way.emit('swap'); },
      step(dt, held, t) {
        stun = Math.max(0, stun - dt);
        s.u = Math.min(1, s.u + (way.pace(dt) / T) * (stun ? 0.55 : 1));
        const to = want * Z * way.ease(s.u);
        for (let n = 0; n < 2; n++) { vz += ((to - s.z) * 289 - vz * 25) * dt / 2; s.z += vz * dt / 2; } // swings across, a touch past, and back
        s.x = way.x(s.u); s.y = y(s.u);
        s.tilt = Math.atan(way.slope(y, s.u)) * 0.8;
        s.yaw = -clamp(vz * 0.04, 0.55); s.roll = clamp(vz * 0.05, 0.75);
        s.shudder = stun ? Math.sin(t * 60) * 0.2 : 0;
        past.unshift({ x: s.x, z: s.z });
        while (past.length > 60 || (past.length > 2 && past[past.length - 2].x < s.x - 7)) past.pop();
        for (const q of rows) {
          q.storm.position.y = y(q.u) + 0.7 + Math.sin(t * 3 + q.x) * 0.12;
          if (q.hit || Math.abs(q.storm.position.x - s.x) > 1.3 || Math.abs(q.storm.position.z - s.z) > 1.35) continue;
          q.hit = true; stun = 0.45; q.storm.visible = false;
          way.fx?.puff(q.storm.position.x, s.y + 0.5, s.z, 12, '#74779f', 1.6);
          way.emit('zap');
        }
      },
      spoiled: () => rows.some((q) => q.hit), // a perfect ride stays out of every storm
      coach: () => ['Tap to swap sides', '', 0, 'tap'],
      want() { const q = rows.find((k) => k.u > s.u + 0.004); return q && q.lane !== want && s.u > (rows[rows.indexOf(q) - 1]?.u ?? 0) + 0.035 ? 'tap' : 'up'; },
      view: { from: [-12, 5.4, 0.4], ahead: 5, z: 0.78 },
    };
  },

  /** Rings, closer and closer together. Tap inside one and it slings you at the next. */
  rocket(way, s) {
    const x = (u) => lerp(way.dock.x, way.end.x, u - Math.sin(TAU * u) * 0.035);
    const y = (u) => way.y(u) + Math.sin(Math.PI * u) * 6;
    const NEAR = 2.5, torus = way.own(new THREE.TorusGeometry(1, 0.075, 8, 30).rotateY(Math.PI / 2));
    const rings = [0.17, 0.285, 0.39, 0.67, 0.815].map((u) => {
      const p = new THREE.Vector3(x(u), y(u) + 0.35, 0), hoop = new THREE.Mesh(torus, glow('#ffffff')), cue = new THREE.Mesh(torus, glow(GOLD, 0.85));
      for (const m of [hoop, cue]) { m.position.copy(p); way.all.add(m); }
      const own = [-0.75, 0.75].map((z) => way.corn_(p.x, p.y - 0.6, z, u, true));
      way.mind('ring', p.x, p.y, 0);
      return { u, x: p.x, hoop, cue, own, state: '' };
    });
    let boost = 0, thrust = 0, chain = 0, turns = 0;
    const whirl = spring(0, 9);
    return {
      seconds: 5, y, x, early: 1.6, // it only gets faster, so the clouds have to part sooner
      press() {
        const q = rings.find((k) => !k.state && k.x > s.x - NEAR);
        if (!q || q.x - s.x > 11) return;
        if (q.x - s.x > NEAR) { q.state = 'miss'; chain = 0; way.emit('fizzle'); return; } // too soon, and that one's gone
        q.state = 'hit';
        for (const c of q.own) c.fly = true;
        thrust = Math.min(1.5, thrust + 0.62);
        s.chain = ++chain;
        turns++;
        way.emit('boost');
        way.fx?.ring(q.x, s.y, 18, GOLD, 1.3);
      },
      step(dt) {
        thrust *= Math.exp(-0.75 * dt);
        boost += (thrust - boost) * (1 - Math.exp(-13 * dt)); // a shove, not a jump
        s.u = Math.min(1, s.u + (way.pace(dt) / 6.4) * (1 + (s.u > 0.86 ? boost * 0.4 : boost)));
        s.boost = boost;
        s.x = x(s.u); s.y = y(s.u);
        s.tilt = Math.atan((y(s.u + 0.004) - y(s.u - 0.004)) / (x(s.u + 0.004) - x(s.u - 0.004))) * 0.8;
        s.spin = way.calm ? 0 : whirl.to(TAU * turns, dt);
        const next = rings.find((q) => !q.state);
        for (const q of rings) {
          if (!q.state && q.x < s.x - NEAR) { q.state = 'miss'; chain = 0; }
          const d = clamp01((q.x - s.x) / 22);
          if (q.state === 'hit') { q.hoop.scale.multiplyScalar(1 + dt * 3); q.hoop.material.color.set(GOLD); q.cue.visible = false; if (q.hoop.scale.x > 6) q.hoop.visible = false; }
          else {
            q.hoop.scale.setScalar(2.1);
            q.hoop.material.color.set(q.state ? '#8a90b8' : Math.abs(q.x - s.x) < NEAR ? GOLD : '#ffffff');
            q.cue.visible = q === next && d < 1;
            q.cue.scale.setScalar(2.1 + d * 5.5); // closes in as you get there
          }
        }
      },
      feat: { word: 'Rings', of: rings.length, have: () => rings.filter((q) => q.state === 'hit').length },
      coach: () => (rings.some((q) => !q.state && Math.abs(q.x - s.x) < NEAR) ? ['Now!', '', 0, 'tap big'] : ['Tap inside each ring', '', 0, '']),
      want: () => (rings.some((q) => !q.state && Math.abs(q.x - s.x) < 0.9) ? 'tap' : 'up'),
      get view() { return { from: [-12, 2.5, 1.1], ahead: 4.2, z: 0.66, lens: 38 + boost * 13 }; },
    };
  },

  /** Surfing a rainbow with meteors in the way. Tap to hop, hold to leap. */
  comet(way, s) {
    const { r } = way, T = 5.8;
    const y = (u) => way.y(u) + Math.sin(Math.PI * u) * 4 + Math.sin(TAU * 2.5 * u) * 0.8;
    const rail = new Builder(), bands = ['#ff4b5e', '#ff9d2e', '#ffe14a', '#5fd35a', '#3fa9ff', '#a06bff'];
    for (let k = 0; k < 72; k++) {
      const a = 0.012 + (k / 72) * 0.95, b = a + 0.95 / 72;
      bands.forEach((c, n) => { const z0 = 1.2 - n * 0.4, z1 = z0 - 0.4; rail.quad([way.x(a), y(a) - 0.32, z0], [way.x(b), y(b) - 0.32, z0], [way.x(b), y(b) - 0.32, z1], [way.x(a), y(a) - 0.32, z1], c); });
    }
    way.all.add(rail.mesh({ cast: false, receive: false, material: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }) }));
    const rocks = [0.16, 0.28, 0.41, 0.655, 0.81].map((u, k) => {
      const tall = k === 2 || k === 4 || (k === 3 && r.chance(0.4)), size = tall ? 1.15 : 0.68;
      const b = new Builder().add('blob', '#6b4a5e', [0, 0, 0], [size, size * 1.1, size], [r.range(0, 3), r.range(0, 3), 0]).add('blob', '#ff7a2e', [size * 0.35, size * 0.3, size * 0.3], size * 0.62).add('blob', '#ffd04a', [size * 0.2, -size * 0.35, -size * 0.5], size * 0.45);
      const m = b.mesh();
      m.position.set(way.x(u), y(u) + size * 0.75 - 0.3, 0);
      way.all.add(m);
      way.mind('meteor', way.x(u), m.position.y, 0);
      const own = [-0.9, 0.9].map((d) => way.corn_(way.x(u) + d, y(u) + (tall ? 2.5 : 1.75), 0, u));
      return { u, m, own, tall, high: tall ? 1.55 : 0.85, wide: size * 0.75, hit: false };
    });
    let j = 0, v = 0, buffer = 0, stun = 0, spin = 0;
    return {
      seconds: T, y, early: 1.35,
      press() { buffer = 0.13; },
      step(dt, held, t) {
        stun = Math.max(0, stun - dt); buffer = Math.max(0, buffer - dt);
        s.u = Math.min(1, s.u + (way.pace(dt) / T) * (stun ? 0.6 : 1));
        if (buffer && j <= 0.02) { v = 10.6; buffer = 0; spin = way.calm ? 0 : 1; way.emit('jump'); }
        if (j > 0 || v > 0) {
          for (let n = 0; n < 2; n++) { v -= (held && v > 0 ? 20 : 37) * dt / 2; j += v * dt / 2; }
          if (j <= 0) { way.dip(v * 0.22); j = v = 0; way.emit('grind'); }
        }
        spin = Math.max(0, spin - dt * 1.7);
        s.x = way.x(s.u); s.y = y(s.u) + j;
        s.air = j > 0;
        s.tilt = Math.atan(way.slope(y, s.u)) * (j ? 0.5 : 1);
        s.roll = Math.sin(t * 2.2) * 0.16; s.shudder = stun ? Math.sin(t * 50) * 0.25 : 0; s.twirl = TAU * smooth(spin);
        for (const q of rocks) {
          q.m.rotation.y = t * 1.5;
          if (q.hit || Math.abs(q.m.position.x - s.x) > q.wide + 0.4 || j > q.high) continue;
          q.hit = true; stun = 0.4; q.m.visible = false;
          if (!way.magnet) for (const c of q.own) { c.tied = true; if (!c.got) c.m.visible = false; } // and its corn goes flying
          way.fx?.puff(q.m.position.x, s.y + 0.4, 0, 14, '#ff8a3d', 1.6);
          way.emit('bump');
        }
      },
      coach: (held) => ['Tap: hop', 'Hold: big leap', held ? 1 : 0, held ? 'down' : 'tap'],
      want() { const q = rocks.find((k) => k.m.position.x > s.x); if (!q) return 'up'; const d = (q.m.position.x - s.x) / Math.max(4, way.speed(s.u) / T); return (j <= 0.02 && v <= 0 ? d < (q.tall ? 0.45 : 0.3) : v > 0 && q.tall) ? 'down' : 'up'; },
      view: { from: [-11.5, 5, 4], ahead: 4.6, z: 0.88 }, // round far enough that the next meteor comes down the screen, not in from the side
    };
  },

  /** The fox has filled its pockets. Tap as fast as you can to shake the corn out of it, then the fox off. */
  phoenix(way, s) {
    const T = 5.9, EACH = 2;
    const y = (u) => way.y(u) + Math.sin(Math.PI * u) * 5;
    const held = Array.from({ length: CORN }, () => { const c = way.corn_(0, 0, 0, 0, true); c.m.visible = false; return c; });
    let off = 0, v = 0, taps = 0, jolt = 0, side = 1, drip = 0;
    const loose = () => {
      const c = held.find((k) => !k.fly && !k.got);
      if (!c) return;
      c.m.position.copy(way.fox.p); c.m.position.y += 0.4; c.m.visible = true; c.fly = true; c.slow = 0.12;
      if (!held.some((k) => !k.fly && !k.got)) { s.dropped = true; way.emit('foxoff'); }
    };
    return {
      seconds: T, y, front: 0.86,
      press() {
        if (s.u > 0.87) return;
        jolt = 1; side = -side; v += 3.4;
        way.emit('flap');
        if (++taps % EACH === 0) loose();
      },
      step(dt, down, t) {
        s.u = Math.min(1, s.u + way.pace(dt) / T);
        if (way.magnet && s.u > 0.1 && (drip += dt) > 0.36) { drip = 0; loose(); }
        jolt = Math.max(0, jolt - dt * 5.5);
        v += (-off * 7 - 5 - v * 2.6) * dt; // sinks if you stop, climbs if you don't
        off = clamp(off + v * dt, 2.4);
        const ease = way.ease(s.u);
        s.x = way.x(s.u); s.y = y(s.u) + off * ease;
        s.tilt = Math.atan(way.slope(y, s.u)) * 0.7 + v * 0.03;
        s.roll = way.calm ? 0 : side * jolt * 0.42;
        s.yaw = side * jolt * 0.2;
        s.jolt = jolt * side;
      },
      coach: () => (s.dropped ? [] : [`Tap fast! ${way.corn.filter((c) => c.got).length} of ${CORN}`, '', 0, 'tap big']),
      want: () => (jolt < 0.35 && !s.dropped ? 'tap' : 'up'),
      view: { from: [10.5, 4.6, 5.8], ahead: -0.55, z: 0.74 }, // face to face, with the fox on behind
    };
  },

  /**
   * A rollercoaster: a clanking lift hill, two drops, two bends and a loop. Hold to brake on the red track,
   * or the bends throw you out wide of the corn; let go on the gold, and you fly up out of your seat over the tops.
   */
  coaster(way, s) {
    const { r, dock, end } = way, turn = r.pick([-1, 1]), X0 = dock.x - 2.6, X1 = end.x; // turn: which bend swings wider (both swing away from the camera)
    const xf = (f) => lerp(X0, X1, f), base = (x) => lerp(dock.y, end.y, clamp01((x - dock.x) / (end.x - dock.x)));
    // Key by key, every one a top, a bottom or a flat, and the track eases from one to the next:
    // [how far along, how high above the line between the worlds, how far out to the side]
    const R = 3.1, LOOP = 0.845, ROLL = 3.2; // the loop: how big, where it starts, and how far on it comes out
    const keys = [[0, 0, 0], [0.04, 0, 0], [0.11, 4.6, 0], [0.19, -0.8, 0], [0.255, 1.8, 0], [0.315, -0.2, 0], [0.37, 0.4, -3.6 - turn * 0.8], [0.425, 0.2, 0], [0.515, 3.4, 0],
      [0.59, -1, 0], [0.655, 1.8, 0], [0.705, -0.3, 0], [0.765, 0.3, -3.6 + turn * 0.8], [0.81, -1.2, -0.6], [LOOP, -2.2, -0.6], [LOOP + ROLL / (X1 - X0), -2.2, 0.6], [0.94, -0.4, 0], [1, end.y - base(X1), 0]];
    const ease = (a, b, k) => lerp(a, b, (1 - Math.cos(Math.PI * k)) / 2);
    const pts = [], round = []; // round: how far round the loop, 0 before it and a whole turn after
    for (let n = 0; n < keys.length - 1; n++) {
      const [fa, ha, za] = keys[n], [fb, hb, zb] = keys[n + 1], xa = xf(fa), xb = xf(fb);
      if (fa === LOOP) { // coming out a little to one side, so it misses itself
        for (let k = 0; k < 96; k++) { const q = k / 96, a = TAU * q; pts.push(new THREE.Vector3(xa + ROLL * q + R * Math.sin(a), base(xa) + ha + R * (1 - Math.cos(a)), lerp(za, zb, smooth(q)))); round.push(a); }
        continue;
      }
      const m = Math.max(4, Math.ceil((xb - xa) / 0.3));
      for (let k = 0; k < m; k++) { const q = k / m, x = lerp(xa, xb, q); pts.push(new THREE.Vector3(x, base(x) + ease(ha, hb, q), ease(za, zb, q))); round.push(fa > LOOP ? TAU : 0); }
    }
    pts.push(new THREE.Vector3(X1, end.y, 0)); round.push(TAU);
    const N = pts.length, looping = (k) => round[k] > 0 && round[k] < TAU;
    // How far along each point is, which way the track runs there, and which way is up, banked into the bends.
    const dist = [0], T = [], side = [], up = [], pitch = [], bend = [], out = [], air = [];
    for (let k = 1; k < N; k++) dist.push(dist[k - 1] + pts[k].distanceTo(pts[k - 1]));
    const S = dist[N - 1], Z = new THREE.Vector3(0, 0, 1), turnK = new THREE.Vector3();
    for (let k = 0; k < N; k++) T.push(new THREE.Vector3().subVectors(pts[Math.min(N - 1, k + 1)], pts[Math.max(0, k - 1)]).normalize());
    for (let k = 0; k < N; k++) {
      const t = T[k], sd = Z.clone().addScaledVector(t, -t.dot(Z)).normalize(), u0 = new THREE.Vector3().crossVectors(sd, t);
      const a = Math.min(N - 1, k + 3), b = Math.max(0, k - 3);
      turnK.subVectors(T[a], T[b]).divideScalar(Math.max(0.01, dist[a] - dist[b]));
      const lat = looping(k) ? 0 : turnK.dot(sd), bank = clamp(lat * 3.2, 0.62);
      side.push(sd.clone().multiplyScalar(Math.cos(bank)).addScaledVector(u0, -Math.sin(bank)));
      up.push(u0.clone().multiplyScalar(Math.cos(bank)).addScaledVector(sd, Math.sin(bank)));
      bend.push(clamp01(Math.abs(lat) * 7)); out.push(lat > 0.004 ? -1 : lat < -0.004 ? 1 : 0);
      const p = Math.atan2(t.y, t.x);
      pitch.push(k ? pitch[k - 1] + Math.atan2(Math.sin(p - pitch[k - 1]), Math.cos(p - pitch[k - 1])) : p); // unwound, so a loop counts up a whole turn
    }
    const byX = (x) => { let k = 0; while (k < N - 1 && (pts[k + 1].x < x || looping(k))) k++; return k; };
    const at = (d) => { // the two points either side of d, and how far between them
      let lo = 0, hi = N - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (dist[m] <= d) lo = m; else hi = m; }
      return [lo, hi, clamp01((d - dist[lo]) / Math.max(1e-6, dist[hi] - dist[lo]))];
    };
    // Lifting out of your seat over the two tops after the drops.
    const crests = [0.255, 0.655].map((f) => byX(xf(f)));
    for (let k = 0; k < N; k++) air.push(looping(k) ? 0 : crests.reduce((m, c) => Math.max(m, smooth(clamp01(1 - Math.abs(pts[k].x - pts[c].x + 0.5) / 3.4))), 0));
    const along = (x) => { const k = byX(x); return dist[k] + clamp01((x - pts[k].x) / (pts[k + 1].x - pts[k].x)) * (dist[k + 1] - dist[k]); };
    const d0 = along(dock.x), top = along(xf(0.11));
    const loopIn = dist[round.findIndex((a) => a > 0)], loopOut = dist[round.findIndex((a) => a >= TAU)];
    const zones = [0.37, 0.765].map((f) => { const k = byX(xf(f)); return { k, out: out[k] || 1, from: dist[k] - 4.2, to: dist[k] + 4.2 }; }); // brake through these

    // The track: two rails, a spine and the sleepers. Red and white where you brake, gold where you fly.
    const red = (d) => zones.some((z) => d > z.from - 1.5 && d < z.to + 0.5), gold = (k) => air[k] > 0.3;
    const tube = (line, radius, color) => {
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), N * 2, radius, 6, false), c = new THREE.Color(), cols = [];
      for (let k = 0; k <= N * 2; k++) { c.set(color(Math.min(N - 1, Math.round(k / 2)))); for (let q = 0; q <= 6; q++) cols.push(c.r, c.g, c.b); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      const m = new THREE.Mesh(way.own(g), paint);
      m.receiveShadow = true;
      way.all.add(m);
    };
    for (const q of [-0.5, 0.5]) tube(pts.map((p, k) => p.clone().addScaledVector(side[k], q)), 0.085, (k) => (red(dist[k]) ? (Math.floor(dist[k] / 1.2) % 2 ? '#ffffff' : '#e2392f') : gold(k) ? GOLD : '#c9d3e6'));
    tube(pts.map((p, k) => p.clone().addScaledVector(up[k], -0.36)), 0.15, (k) => (red(dist[k]) ? '#b5262a' : gold(k) ? '#e0a21a' : '#39405e'));
    const ties = new Builder(), basis = new THREE.Matrix4(), ex = new THREE.Euler(), put = (k, d) => pts[k].clone().addScaledVector(up[k], d).toArray();
    for (let d = 0.6, n = 0; d < S - 0.3; d += 1.05, n++) {
      const [k] = at(d);
      basis.makeBasis(T[k], up[k], side[k]); ex.setFromRotationMatrix(basis);
      ties.add('box', red(d) ? (n % 2 ? '#ffffff' : '#e2392f') : gold(k) ? '#ffe066' : '#8b5a33', put(k, -0.16), [0.2, 0.1, 1.28], [ex.x, ex.y, ex.z]);
      ties.add('box', '#39405e', put(k, -0.27), [0.14, 0.2, 0.14], [ex.x, ex.y, ex.z]);
    }
    for (const z of zones) { // chevrons on the outside of the bend, before you get there
      const [k] = at(z.from - 1.5), o = z.out, p = pts[k];
      ties.add('tube', '#39405e', [p.x, p.y + 0.3, p.z + o * 1.3], [0.06, 1.6, 0.06]);
      for (let n = 0; n < 3; n++) ties.add('box', n % 2 ? '#ffffff' : '#e2392f', [p.x - 0.02, p.y + 1.2, p.z + o * (1.0 + n * 0.3)], [0.06, 0.62, 0.26], [0, 0, 0]).add('box', n % 2 ? '#ffffff' : '#e2392f', [p.x - 0.02, p.y + 1.35, p.z + o * (1.0 + n * 0.3) + o * 0.1], [0.06, 0.22, 0.3], [o * 0.7, 0, 0]);
    }
    const props = [0.205, 0.33, 0.44, 0.6, 0.715, 0.94].map((f) => byX(xf(f)));
    for (const k of props) ties.add('tube', '#c9d3e6', [pts[k].x, pts[k].y - 2.5, pts[k].z], [0.11, 4.2, 0.11]);
    way.puffs(props.length * 3, (n, o) => { const p = pts[props[Math.floor(n / 3)]]; o.position.set(p.x + ((n % 3) - 1) * 0.8, p.y - 4.7 + r.range(-0.2, 0.2), p.z + r.range(-0.6, 0.6)); o.scale.set(r.range(0.9, 1.3), r.range(0.5, 0.7), r.range(0.8, 1.1)); });
    ties.add('box', '#ffcf1f', [X1 + 0.2, end.y + 0.3, 0], [0.3, 0.55, 1.5]).add('box', '#2a1a3a', [X1 + 0.2, end.y + 0.3, 0], [0.32, 0.16, 1.52]); // buffers
    way.all.add(ties.mesh());

    // Corn: three then two over the tops, two then three tucked in on the inside of each bend.
    [[0, [-1.3, 0, 1.3]], [1, [-1, 1]]].forEach(([n, xs]) => { for (const dx of xs) { const k = byX(pts[crests[n]].x + dx); way.corn_(pts[k].x, pts[k].y + 1.75, pts[k].z, (dist[k] - d0) / (S - d0)); } });
    zones.forEach((z, n) => { for (const dd of n ? [-1, 0, 1] : [-0.7, 0.7]) { const [k] = at(dist[z.k] + dd); way.corn_(pts[k].x, pts[k].y + 0.05, pts[k].z - z.out * 0.3, (dist[k] - d0) / (S - d0)); } });

    let d = d0, rode = 0, high = false, looped = false, thrown = 1;
    const pace = spring(1, 5.5), lift = spring(0, 13, 0.55), wide = spring(0, 15, 0.7), _p = new THREE.Vector3();
    s.pop = new THREE.Vector3();
    /** How fast the car runs here, before the brakes: clanking up the lift hill, then gravity takes over. */
    const speedAt = (k, dd) => {
      const v = dd < top ? 10 : Math.max(looping(k) ? 15 : 0, 14 + 2.4 * (4.8 - (pts[k].y - base(pts[k].x))));
      return v * lerp(1, 0.5, smooth(clamp01((dd - (S - 8)) / 8))); // and rolls in gently at the end
    };
    const want = () => (zones.some((z) => d > z.from - 7 && d < z.to) ? 'down' : 'up');
    return {
      seconds: 6.2, y: (u) => pts[byX(way.x(u))].y, early: 1.3,
      press() { if (d > top) way.emit('brake'); },
      step(dt, held) {
        rode += dt;
        pace.to(held && d > top ? 0.58 : 1, dt);
        const [k, k2, q] = at(d), v = speedAt(k, d) * pace.x * smooth(clamp01(rode / 0.7));
        d = Math.min(S, d + v * dt);
        _p.lerpVectors(pts[k], pts[k2], q);
        s.x = _p.x; s.y = _p.y; s.z = _p.z;
        s.u = clamp01((d - d0) / (S - d0));
        const a = lerp(round[k], round[k2], q), inLoop = looping(k);
        s.flip = a; // straight on, so the turn never lags behind the track
        s.tilt = lerp(pitch[k], pitch[k2], q) - a;
        s.yaw = inLoop ? 0 : -Math.atan2(T[k].z, T[k].x);
        // Too fast round a bend and it throws you out wide; fast over a top and you lift right out of your seat.
        const z = zones.find((q) => d > q.from - 5.5 && d < q.to + 2), lean = wide.to(z ? smooth(clamp01((d - z.from + 5.5) / 2.5)) * smooth(clamp01((z.to + 2 - d) / 3)) * clamp01((pace.x - 0.72) / 0.2) : 0, dt), fly = lift.to(air[k] * clamp01((pace.x - 0.8) / 0.16) * 1.9, dt);
        const o = z?.out ?? thrown;
        thrown = o;
        s.pop.set(0, fly + lean * 1.75, o * lean * 1.3);
        s.roll = inLoop ? 0 : Math.asin(clamp(up[k].z, 0.99)) - o * lean * 0.45;
        s.air = fly > 0.45 || lean > 0.4;
        if (fly > 0.8 && !high) way.emit('air');
        high = fly > 0.8;
        if (!looped && d > loopIn - 1) { looped = true; way.emit('loop'); }
        s.boost = held ? 0 : clamp01((v - 14) / 12) * 0.6;
        s.brake = held && d > top;
      },
      coach: () => (want() === 'down' ? ['Hold: brake on the red', '', 0, 'down'] : ['Let go: fly on the gold', '', 0, '']),
      want,
      get view() { return d > loopIn - 7 && d < loopOut + 2 ? { from: [-7, 3.8, 9], ahead: 2, z: 1 } : { from: [-11.5, 5.4, 4.2], ahead: 4.4, z: 0.86, side: 0.7 }; },
    };
  },
  /**
   * Giant slingshots, sling to sling. Hold to pull back: the further back, the higher it throws you.
   * Let go as the dots turn gold and you fly the arc the corn hangs on. The last one is a big one.
   */
  sling(way, s) {
    const { r, dock, end } = way, side = r.pick([-1, 1]), PULL = 1.1, NEAR = 0.11; // power a second, and how close counts
    const H = (p) => lerp(1, 7.6, p); // how high an arc that power throws you
    const aim = [r.range(0.42, 0.58), r.range(0.3, 0.62), r.range(0.5, 0.72), r.range(0.9, 0.94)]; // the last one: nearly all the way
    const roots = [0, 0.21, 0.41, 0.67].map((f, k) => (k ? new THREE.Vector3(lerp(dock.x, end.x, f), way.y(f) - 1.9 + r.range(0.4, 1.4), (k % 2 ? 1 : -1) * side * r.range(2.4, 3.2)) : dock.clone()));
    const pouch = (k, back = 0, out = new THREE.Vector3()) => { // where the pouch is, pulled back that far
      if (k > 3) return out.copy(end);
      const g = slings[k], a = roots[k];
      return out.set(a.x + Math.cos(g.face) * (0.12 - back * 1.7), a.y + 2 - back * 0.35, a.z + Math.sin(g.face) * (0.12 - back * 1.7));
    };
    const slings = roots.map((p, k) => {
      const g = k ? BUILD.sling(true) : way.mount;
      if (k) { g.root.position.copy(p); way.all.add(g.root); }
      return { g, face: 0 };
    });
    const rest = roots.map((_, k) => pouch(k));
    for (let k = 0; k < 4; k++) { // each one faces the next
      const to = k < 3 ? rest[k + 1] : end;
      slings[k].face = Math.atan2(to.z - rest[k].z, to.x - rest[k].x);
      slings[k].g.root.rotation.y = -slings[k].face;
      rest[k] = pouch(k);
    }
    rest.push(end.clone());
    const arc = (k, q, h, from, out) => out.set(lerp(from.x, rest[k + 1].x, q), lerp(from.y, rest[k + 1].y, q) + Math.sin(q * Math.PI) * h, lerp(from.z, rest[k + 1].z, q));
    const at = new THREE.Vector3();
    [[0.3, 0.5, 0.7], [0.38, 0.62], [0.38, 0.62], [0.27, 0.5, 0.73]].forEach((qs, k) => { const from = pouch(k, aim[k]); for (const q of qs) { arc(k, q, H(aim[k]), from, at); way.corn_(at.x, at.y - 0.25, at.z, clamp01((at.x - dock.x) / (end.x - dock.x))); } });
    // Dots show the arc you'd fly if you let go now. Gold when it runs through the corn.
    const dots = Array.from({ length: 9 }, (_, n) => { const m = new THREE.Mesh(SHAPES.ball, glow('#ffffff')); m.scale.setScalar(0.22 - n * 0.013); m.visible = false; way.all.add(m); return m; });
    let k = 0, clock = 0, p = 0, full = 0, pulling = false, flying = false, from = new THREE.Vector3(), h = 0, len = 1, catchV = 0, near = false;
    const back = spring(0, 16, 0.7), give = spring(0, 10, 0.32), foxAt = new THREE.Vector3(), lead = new THREE.Vector3();
    const tiltAt = (pp) => -0.25 - pp * 0.35; // leaning back into the band
    s.yaw = -slings[0].face; s.tilt = tiltAt(0); s.pose = 'ride'; s.fox = foxAt;
    pouch(0, 0, at); s.x = at.x; s.y = at.y; s.z = at.z; foxAt.set(at.x - 0.7, at.y - 0.8, at.z);
    const fire = () => {
      flying = true; clock = 0; pulling = false;
      from.copy(pouch(k, back.x)); h = H(p); len = rest[k + 1].distanceTo(from);
      near = Math.abs(p - aim[k]) < NEAR;
      slings[k].g.fire(); back.kick(-28); // the pouch snaps forward and wobbles
      way.emit(k ? 'twang' : 'go');
      if (near && k) way.emit(k === 3 ? 'huge' : 'bull'); // not on the first: the ride's name is still up
      for (const m of dots) m.visible = false;
    };
    return {
      seconds: 9, middle: arc(2, 0.35, H(aim[2]), pouch(2, aim[2]), new THREE.Vector3()), room: 7.4,
      press() { if (!flying && k < 4 && clock > 0.15) { pulling = true; way.emit('stretch'); } },
      step(dt, held, t) {
        clock += dt;
        for (const q of slings) q.g.update(t, 0, dt);
        if (k > 3) return;
        if (!flying) {
          if (!pulling && held && clock > 0.15) { pulling = true; way.emit('stretch'); } // still holding as it caught you
          if (pulling && held && p < 1) { p = Math.min(1, p + dt * PULL); full = 0; }
          else if (pulling && held && (full += dt) < 0.9) { /* stretched all the way: it can't hold for long */ }
          else if (pulling || clock > 2.4) { if (!pulling) p = 0.12; fire(); } // let go, or the band slips
          if (!flying) {
            back.to(pulling ? p : 0, dt);
            const g = give.to(0, dt);
            pouch(k, back.x - g, at);
            s.x = at.x; s.y = at.y; s.z = at.z;
            s.tilt = lerp(s.tilt, tiltAt(back.x), 1 - Math.exp(-14 * dt)); s.yaw = -slings[k].face; s.spin = 0; s.pose = 'ride';
            slings[k].g.pull(0.12 - (back.x - g) * 1.7, 2 - (back.x - g) * 0.35);
            const on = pulling && Math.abs(p - aim[k]) < NEAR;
            from.copy(at);
            dots.forEach((m, n) => { arc(k, 0.07 + n * 0.06, H(p), from, m.position); m.visible = pulling && p > 0.04; m.material.color.set(on ? GOLD : '#ffffff'); });
            if (on && !s.gold) way.emit('line');
            s.gold = on;
          }
        }
        if (flying) {
          const d = 0.36 + len * 0.011 + h * 0.045, w = clamp01(clock / d);
          const q = k === 3 ? w * (1.4 + w * (-0.1 - 0.3 * w)) : w * (1.3 + w * (-0.1 - 0.2 * w)); // off like a shot, slowing as the next pouch takes you (and the last one, to set you down)
          arc(k, q, h, from, at);
          lead.set(s.x, s.y, s.z);
          s.x = at.x; s.y = at.y; s.z = at.z;
          const slope = Math.cos(q * Math.PI) * h * Math.PI / Math.max(1, rest[k + 1].x - from.x);
          s.tilt = lerp(lerp(tiltAt(p), Math.atan(slope) * 0.7, smooth(clamp01(w / 0.15))), tiltAt(0), smooth(clamp01((w - 0.85) / 0.15))); s.pose = 'fly';
          s.yaw = -lerp(slings[k].face, slings[Math.min(3, k + 1)].face, smooth(w));
          s.spin = way.calm ? 0 : TAU * smooth(clamp01((w - 0.1) / 0.75)) * (k % 2 ? 1 : -1);
          slings[k].g.pull(0.12 + Math.sin(clock * 30) * 0.3 * Math.exp(-clock * 6), 2);
          if (w >= 1) {
            catchV = dt ? Math.min(12, at.distanceTo(lead) / dt) : 0;
            k++; flying = false; clock = 0; p = 0; back.set(0); s.gold = false;
            if (k < 4) { give.set(0); give.kick(-catchV * 0.11); way.emit('catch'); }
          }
        }
        // The fox hangs on behind, a little late.
        lead.set(s.x - Math.cos(slings[Math.min(3, k)].face) * 0.75, s.y - 0.75, s.z - Math.sin(slings[Math.min(3, k)].face) * 0.75);
        foxAt.lerp(lead, 1 - Math.exp(-(flying ? 9 : 16) * dt));
        s.foxSpin = flying ? -t * 6 : 1.05 + Math.sin(t * 9) * 0.2;
        s.u = k >= 4 ? 1 : clamp01((s.x - dock.x) / (end.x - dock.x));
      },
      get still() { return !flying; },
      coach: () => (flying ? [] : !pulling ? ['Hold to pull back', '', 0, 'down'] : s.gold ? ['', 'Let go!', 1, 'big'] : ['Keep pulling…', 'Let go on gold', 0, 'down']),
      want: () => (flying || clock < 0.16 ? 'up' : !pulling ? 'down' : p < aim[k] - 0.02 ? 'down' : 'up'),
      get view() { return k === 3 ? { from: [-12, 4.2, 1.6], ahead: 6.5, z: 1.08, side: 0.72 } : { from: [-12, 6.4, 1.6], ahead: 5.2, z: 0.86, side: 0.72 }; }, // pulls back for the big one
    };
  },
  /**
   * Swinging from balloon to balloon on a trapeze. Hold to hook the next balloon, let go to fly off it.
   * Let go as you swing up past the gold and you sail high through the corn; miss, and the clouds bounce you on.
   */
  swing(way, s) {
    const { r, dock, end } = way, G = 28, REACH = 12.5, LET = 0.55, ROPE = 6.3, SWOOP = 22; // gravity, how far the hook reaches, the best moment to let go
    const fs = [0, 0.19, 0.33, 0.6, 0.77];
    const anchors = fs.map((f, k) => ({ x: k ? lerp(dock.x, end.x, f) : dock.x + 4.2, y: (k ? way.y(f) : dock.y) + (k ? 6.4 + r.range(-0.5, 0.5) : 6.4), z: 0, phase: r.range(0, TAU) }));
    const floor = (x) => lerp(dock.y, end.y, clamp01((x - dock.x) / (end.x - dock.x))) - 3.1;
    const sim = (st, dt, held) => { // one step of the swing. st: { p, v, hook, len, gripped, landing }
      const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
      for (let q = 0; q < n; q++) {
        let ax = 0, ay = -G;
        if (st.hook >= 0) {
          const A = anchors[st.hook], dx = st.p.x - A.x, dy = st.p.y - A.y, d = Math.hypot(dx, dy), nx = dx / d, ny = dy / d;
          st.len += (ROPE - st.len) * Math.min(1, h * 5); // it reels in, or pays out, to the same length every time
          if (d > st.len) { const pull = (d - st.len) * 320 + (st.v.x * nx + st.v.y * ny) * 30; ax -= nx * pull; ay -= ny * pull; }
          const sp = Math.hypot(st.v.x, st.v.y) || 1, e = (sp * sp) / 2 + G * (st.p.y - A.y), want = (SWOOP * SWOOP) / 2 - G * ROPE;
          const push = clamp((want - e) * 0.9, 16) * (st.v.x > 0 ? 1 : 0.3); // pumps up to the same swing every time, however you came in
          ax += (st.v.x / sp) * push; ay += (st.v.y / sp) * push;
        } else {
          ax -= st.v.x * 0.06; ay -= st.v.y * 0.06;
          const f = floor(st.p.x);
          if (st.p.y < f) { ay += (f - st.p.y) * 70 - st.v.y * 6; ax += Math.max(0, 11 - st.v.x) * 4; } // a cloud bounces you on
        }
        if (st.v.x < 9) ax += (9 - st.v.x) * 3; // never stops going forward
        st.v.x += ax * h; st.v.y += ay * h;
        st.p.x += st.v.x * h; st.p.y += st.v.y * h;
      }
    };
    const angle = (st) => { const A = anchors[st.hook]; return Math.atan2(st.p.x - A.x, A.y - st.p.y); };
    const next = (st) => anchors.findIndex((A) => A.x > st.p.x + 0.8);
    /** What a perfect player would do. */
    const best = (st) => {
      if (st.hook >= 0) return angle(st) > LET && st.v.y > 0 ? 'up' : 'down';
      const k = next(st), A = anchors[k];
      return A && Math.hypot(A.x - st.p.x, A.y - st.p.y) < REACH && st.p.x > A.x - 7.5 && A.y > st.p.y + 1 ? 'down' : 'up';
    };
    const start = () => ({ p: new THREE.Vector3(dock.x, dock.y, 0), v: new THREE.Vector3(), hook: 0, len: Math.hypot(anchors[0].x - dock.x, anchors[0].y - dock.y), gripped: false, landing: null, t: 0 });
    const act = (st, held, dt) => { // the finger, and what it does to the rope
      if (st.landing) return;
      if (st.hook >= 0) {
        if (held) st.gripped = true;
        if ((!held && st.gripped) || angle(st) > 1.25) { const a = angle(st); st.good = a > LET - 0.1 && a < 1.22 && st.v.y > 0 && held === false; st.from = st.hook; st.hook = -1; return 'fling'; }
      } else if (held) {
        const k = next(st), A = anchors[k];
        if (A && Math.hypot(A.x - st.p.x, A.y - st.p.y) < REACH && A.y > st.p.y + 1) { st.hook = k; st.len = Math.hypot(A.x - st.p.x, A.y - st.p.y); st.gripped = true; return 'hook'; }
      }
    };
    const LAND = 0.9; // from here it brings you in to the new ledge, however you are flying
    const glide = (st, dt) => {
      const L = st.landing;
      L.t += dt;
      const w = clamp01(L.t / L.d), a = w * w, b = a * w;
      for (const c of ['x', 'y']) {
        st.p[c] = (2 * b - 3 * a + 1) * L.p[c] + (b - 2 * a + w) * L.d * L.v[c] + (3 * a - 2 * b) * end[c] + (b - a) * L.d * L.out[c];
        st.v[c] = ((6 * a - 6 * w) * L.p[c] + (3 * a - 4 * w + 1) * L.d * L.v[c] + (6 * w - 6 * a) * end[c] + (3 * a - 2 * w) * L.d * L.out[c]) / L.d;
      }
      return w >= 1;
    };
    const land = (st) => {
      const d = clamp(st.p.distanceTo(end) / Math.max(9, st.v.length()) * 1.25, 2.2);
      st.landing = { p: st.p.clone(), v: st.v.clone(), out: new THREE.Vector3(7, -1, 0), d: Math.max(0.6, d), t: 0 };
      st.hook = -1;
    };
    /** One frame of the ride. Returns 'hook', 'fling', or nothing. */
    const tick = (st, held, dt) => {
      st.t += dt;
      if (st.landing) { glide(st, dt); return; }
      const ev = act(st, held, dt);
      sim(st, dt * smooth(clamp01(st.t / 0.35)), held); // it gathers itself for a moment, then swings
      if ((st.p.x - dock.x) / (end.x - dock.x) > LAND && st.hook < 0) land(st);
      return ev;
    };
    // Play it through once, perfectly, and hang the corn near the top of each flight.
    const test = start(), flights = [];
    for (let n = 0, flight = null; n < 60 * 14 && !(test.landing && test.landing.t >= test.landing.d); n++) {
      const ev = tick(test, best(test) === 'down', 1 / 60);
      if (ev === 'fling') flights.push(flight = { top: null, from: test.from });
      if (ev === 'hook') { if (flight && !flight.top) flight.top = { p: test.p.clone(), v: test.v.clone() }; flight = null; }
      if (flight && test.v.y <= 0 && !flight.top) flight.top = { p: test.p.clone(), v: test.v.clone() };
    }
    // Each balloon keeps two corn up on the arc ahead of it. Let go on the gold and they fly to you.
    const prize = anchors.map((A, k) => {
      const f = flights.find((q) => q.from === k && q.top), top = f ? f.top.p : new THREE.Vector3(A.x + 6, A.y - 1.2, 0), vx = f ? f.top.v.x : 12;
      return [-0.12, 0.12].map((dt) => way.corn_(top.x + vx * dt, top.y - 0.3 - Math.abs(dt) * 1.4, 0, clamp01((top.x - dock.x) / (end.x - dock.x)), true));
    });
    // The balloons, with a gold hook below each basket.
    const torus = way.own(new THREE.TorusGeometry(0.42, 0.07, 6, 18));
    const colors = [['#ef3b36', '#ffffff'], ['#3fa9ff', '#ffe14a'], ['#5fd35a', '#ffffff'], ['#a06bff', '#ffcf1f'], ['#ff8f3d', '#ffffff']];
    for (const [k, A] of anchors.entries()) {
      const b = new Builder(), [c1, c2] = colors[k % colors.length];
      b.add('ball', c1, [0, 3.6, 0], [1.75, 2.0, 1.75]);
      for (let n = 0; n < 4; n++) b.add('ball', c2, [0, 3.6, 0], [1.77, 2.02, 0.36], [0, (n * Math.PI) / 4, 0]);
      b.add('cone', c1, [0, 1.75, 0], [1.05, 1.1, 1.05], [Math.PI, 0, 0]);
      b.add('box', '#9a5b2e', [0, 0.72, 0], [0.75, 0.55, 0.75]).add('box', '#7a4526', [0, 1.02, 0], [0.82, 0.1, 0.82]);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add('tube', '#d9c08a', [x * 0.34, 1.32, z * 0.34], [0.025, 0.65, 0.025]);
      b.add('tube', '#d9c08a', [0, 0.28, 0], [0.03, 0.4, 0.03]);
      const m = b.mesh(), hook = new THREE.Mesh(torus, glow(GOLD));
      hook.position.set(0, 0, 0);
      const g = new THREE.Group(); g.add(m, hook); g.position.set(A.x, A.y, 0);
      way.all.add(g);
      A.g = g; A.hook = hook;
      if (k) way.mind('balloon', A.x, A.y, 0);
    }
    // The rope, from the bar up to the hook.
    const rope = new THREE.Mesh(SHAPES.tube, new THREE.MeshLambertMaterial({ color: '#f2e3bd' }));
    way.all.add(rope);
    const st = start(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    let shoot = 1, bob = 0, lean = 0, greats = 0;
    const turn = spring(-Math.atan2(anchors[0].x - dock.x, anchors[0].y - dock.y), 14, 0.6);
    const setRope = (from, to, k) => {
      _b.subVectors(to, from).multiplyScalar(k);
      rope.position.copy(from).addScaledVector(_b, 0.5);
      rope.scale.set(0.045, Math.max(0.01, _b.length()), 0.045);
      rope.quaternion.setFromUnitVectors(Y, _b.clone().normalize());
    };
    s.tilt = turn.x;
    return {
      seconds: 6.4, y: (u) => way.y(u) - 2.6, middle: { y: way.y(0.45) + 2.5, z: 0 }, wall: 0.45, early: 1.5, // the islands sit low, under the clouds you bounce on
      press() { const ev = act(st, true, 0); if (ev === 'hook') { way.emit(ev); shoot = 0; } },
      step(dt, held, t) {
        for (const A of anchors) { A.g.position.y = A.y + Math.sin(t * 1.3 + A.phase) * 0.18; A.g.rotation.y = Math.sin(t * 0.7 + A.phase) * 0.3; }
        const ev = tick(st, held, dt);
        if (ev) { way.emit(ev); if (ev === 'hook') shoot = 0; }
        if (ev === 'fling' && st.good) { for (const c of prize[st.from]) c.fly = true; greats++; way.emit('great'); }
        if (!st.landing && st.p.y < floor(st.p.x) + 0.3 && st.v.y > 2 && !bob) { bob = 0.5; way.emit('bounce'); }
        bob = Math.max(0, bob - dt);
        s.x = st.p.x; s.y = st.p.y; s.z = 0;
        s.u = st.landing && st.landing.t >= st.landing.d ? 1 : Math.min(0.999, clamp01((st.p.x - dock.x) / (end.x - dock.x)));
        // The bar hangs along the rope; flying free, it trails a little behind.
        const A = st.hook >= 0 ? anchors[st.hook] : null;
        s.tilt = turn.to(A ? -Math.atan2(A.g.position.x - st.p.x, A.g.position.y - st.p.y) : -clamp(st.v.x * 0.02 - st.v.y * 0.03, 0.5), dt);
        s.air = !A;
        shoot = Math.min(1, shoot + dt * 9);
        rope.visible = !!A || shoot < 1;
        for (const [k, B] of anchors.entries()) { // the hook you can reach next glows
          const on = k === (st.hook >= 0 ? -1 : next(st)) && Math.hypot(B.x - st.p.x, B.y - st.p.y) < REACH;
          B.hook.material.color.set(on ? GOLD : k === st.hook ? '#ffffff' : '#c9b27a');
          B.hook.scale.setScalar(on ? 1.25 + Math.sin(t * 12) * 0.12 : 1);
        }
        s.gold = A && angle(st) > LET - 0.08 && st.v.y > 0;
        lean = st.v.x;
      },
      coach: () => {
        if (st.landing) return [];
        const w = best(st);
        return st.hook >= 0 ? (w === 'up' ? ['', 'Let go now!', 1, 'big'] : ['Hold on…', 'Let go on the up', 0, 'down']) : w === 'down' ? ['Hold: hook it!', '', 0, 'down big'] : ['Hold to hook a balloon', '', 0, ''];
      },
      want: () => best(st),
      feat: { word: 'Swings', of: anchors.length, have: () => greats },
      after() { const A = st.hook >= 0 ? anchors[st.hook] : null; if (A) setRope(way.mount.root.localToWorld(_a.set(0, 1.66, 0)), A.hook.getWorldPosition(_c), smooth(shoot)); }, // once the bar is where it hangs this frame
      view: { from: [-12, 3.4, 3], ahead: 4.6, z: 0.9, side: 0.6 }, // from behind, a little to one side: on a phone the next balloon is up ahead
    };
  },

  /**
   * Down a ribbon of snow and over four kickers. Hold in the air to backflip; let go to open out and land flat.
   * Come down with the finger still on, or crooked, and you wipe out. Small kickers want one flip, the big ones two.
   * The corn waits on each landing, and only comes to you if you land your flips clean.
   */
  snowboard(way, s) {
    const { r } = way, T = 6.6, rate = 1 / T, G = 40, W = 14, SPIN = 25, OPEN = 15, FLAT = 1.1, AIM = 0.5, KL = 0.03, AHEAD = 0.2;
    // gravity, how fast you flip, how fast it winds up and how fast it stops once you let go, how far off flat still lands,
    // where a perfect player aims (a little short), how long a kicker is, and how early a perfect player holds before one
    const y = (u) => way.y(u) - Math.sin(Math.PI * u) * 2.4 + Math.sin(TAU * 2 * u) * 0.3;
    const ramps = [];
    let lip = 0.1;
    for (const [n, big] of (r.chance(0.5) ? [false, true, false, true] : [true, false, false, true]).entries()) {
      if (n === 2) lip = Math.max(lip, 0.57); // a run on the snow while the clouds part
      const h = big ? 1 : 0.6, v = big ? 20 : 12.5;
      // Jump it once at full pace, to find where you come down and how high you go.
      let yy = y(lip) + h, vv = v, u = lip, top = { u: lip, y: yy };
      for (let q = 0; q < 600; q++) { vv -= G / 120; yy += vv / 120; u += rate / 120; if (yy > top.y) top = { u, y: yy }; if (vv < 0 && yy <= y(u)) break; }
      ramps.push({ lip, h, v, need: big ? 2 : 1, land: u, top, rings: [], corn: [] });
      lip = u + 0.045;
    }
    const kick = (u) => { for (const q of ramps) if (u > q.lip - KL && u < q.lip) return q.h * ((u - q.lip + KL) / KL) ** 2; return 0; };
    const ground = (u) => y(u) + kick(u);
    // The snow, the kickers on it, and banks of snow along both sides.
    const snow = new Builder(), Z = 2.4;
    for (let k = 0; k < 90; k++) { const a = -0.02 + (k / 90) * 0.95, b = a + 0.95 / 90; snow.quad([way.x(a), y(a), Z], [way.x(b), y(b), Z], [way.x(b), y(b), -Z], [way.x(a), y(a), -Z], k % 2 ? '#e9f3ff' : '#d3e6fa'); } // a touch blue, so it shows against the clouds
    const torus = way.own(new THREE.TorusGeometry(1, 0.07, 8, 28).rotateY(Math.PI / 2));
    for (const q of ramps) {
      for (let k = 0; k < 8; k++) {
        const a = q.lip - KL + (k / 8) * KL, b = a + KL / 8, xa = way.x(a), xb = way.x(b), ya = y(a), yb = y(b), ta = ya + kick(a + 1e-6), tb = yb + (k === 7 ? q.h : kick(b));
        snow.quad([xa, ta, 1.3], [xb, tb, 1.3], [xb, tb, -1.3], [xa, ta, -1.3], k % 2 ? '#d3eaff' : '#c4e2ff');
        for (const z of [1.3, -1.3]) snow.quad([xa, ya, z], [xb, yb, z], [xb, tb, z], [xa, ta, z], '#9cc8ee');
      }
      const X = way.x(q.lip), Y = y(q.lip);
      snow.quad([X, Y, 1.3], [X, Y + q.h, 1.3], [X, Y + q.h, -1.3], [X, Y, -1.3], '#9cc8ee');
      snow.add('box', GOLD, [X - 0.05, Y + q.h, 0], [0.14, 0.08, 2.64]);
      way.mind('kicker', X, Y + q.h, 0);
      // A gold ring to flip through for each flip it wants. They light up as you go round.
      for (let n = 0; n < q.need; n++) {
        const m = new THREE.Mesh(torus, glow('#ffffff'));
        m.position.set(way.x(q.top.u) + (q.need > 1 ? (n - 0.5) * 2.2 : 0), q.top.y + 0.7, 0);
        m.scale.setScalar(1.45);
        way.all.add(m);
        q.rings.push(m);
      }
      for (let n = 0; n < q.need + 1; n++) { const u = q.land + 0.012 + n * 0.014; q.corn.push(way.corn_(way.x(u), y(u) + 0.25, 0, u, true)); }
    }
    way.all.add(snow.mesh({ cast: false, material: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) }));
    way.puffs(80, (k, o) => { const u = (k / 80) * 0.93, side = k % 2 ? 1 : -1; o.position.set(way.x(u) + r.range(-0.6, 0.6), y(u) - 0.3, side * r.range(2.6, 3.3)); o.scale.set(r.range(0.9, 1.5), r.range(0.4, 0.65), r.range(0.5, 0.8)); });

    let k = 0, air = false, ya = 0, va = 0, a = 0, w = 0, base = 0, rest = 0, stun = 0, wob = 0, turns = 0, stomped = 0;
    const final = () => a + w / OPEN - base; // how far round you will have gone, if you let go now
    const left = () => (va + Math.sqrt(Math.max(0, va * va + 2 * G * (ya - y(s.u))))) / G; // seconds until you come down
    const land = (held) => {
      const q = ramps[k - 1], f = final(), n = Math.round(f / TAU), clean = !held && Math.abs(f - n * TAU) < FLAT;
      air = false; w = 0;
      way.dip(Math.max(-3, va * 0.1));
      if (!clean) {
        rest = base + Math.round((a - base) / TAU) * TAU; stun = 0.55; wob = 1;
        if (!way.magnet) for (const c of q.corn) { c.tied = true; c.m.visible = false; }
        for (const g of q.rings) g.material.color.set('#8a90b8');
        way.fx?.puff(s.x, s.y + 0.3, 0, 16, '#ffffff', 1.8);
        way.emit('wipe');
        return;
      }
      rest = base + n * TAU;
      const earn = n >= q.need ? q.corn.length : n === 1 ? 1 : 0;
      if (n >= q.need) stomped++;
      q.corn.forEach((c, m) => { if (m < earn) c.fly = true; else if (!way.magnet) c.m.visible = false; });
      q.rings.forEach((g, m) => { if (m < n) g.userData.pop = true; });
      way.fx?.puff(s.x, s.y, 0, 8, '#ffffff', 1.2);
      way.emit(n >= 2 ? 'stomp2' : n === 1 ? (q.need > 1 ? 'short' : 'stomp1') : 'plain');
    };
    return {
      seconds: T, y, tally: 0.94, early: 1.3,
      feat: { word: 'Landings', of: ramps.length, have: () => stomped },
      step(dt, held, t) {
        stun = Math.max(0, stun - dt); wob = Math.max(0, wob - dt * 2);
        s.u = Math.min(1, s.u + way.pace(dt) * rate * (stun ? 0.6 : 1));
        const q = ramps[k];
        if (!air && q && s.u >= q.lip) { // off the lip
          air = true; k++; ya = y(q.lip) + q.h; va = q.v; base = rest; a = rest; turns = 0;
          way.emit('ollie');
          way.fx?.puff(s.x, s.y, 0, 6, '#ffffff', 1);
        }
        if (air) {
          for (let n = 0; n < 2; n++) { const h = dt / 2; va -= G * h; ya += va * h; w += ((held ? W : 0) - w) * (1 - Math.exp(-(held ? SPIN : OPEN) * h)); a += w * h; }
          const on = ramps[k - 1];
          if (a - base > (turns + 1) * TAU - 0.4) { const g = on.rings[turns++]; if (g) g.material.color.set(GOLD); way.emit('flip'); }
          if (va < 0 && ya <= y(s.u)) land(held);
        } else a += (rest - a) * (1 - Math.exp(-(stun ? 9 : 18) * dt));
        s.x = way.x(s.u); s.y = air ? Math.max(ya, y(s.u)) : ground(s.u); s.z = 0;
        s.tilt = air ? Math.atan2(va, way.speed(s.u) * rate) * 0.35 : Math.atan(way.slope(ground, s.u)) * 0.9;
        s.flip = a; s.air = air;
        s.roll = air ? 0 : Math.sin(t * 2.3) * 0.1;
        s.shudder = wob ? Math.sin(t * 50) * 0.3 * wob : 0;
        for (const p of ramps) for (const g of p.rings) if (g.userData.pop && g.visible) { g.scale.multiplyScalar(1 + dt * 3); if (g.scale.x > 6) g.visible = false; }
      },
      coach(held) {
        if (air) {
          const q = ramps[k - 1], f = final();
          if (!held) return ['Hold: flip', 'Let go: land flat', 1, ''];
          return f >= q.need * TAU - FLAT + 0.2 ? ['', 'Let go!', 1, 'big'] : [q.need > 1 && final() < TAU ? 'Hold: two flips' : 'Keep holding…', 'Let go to land', 0, 'down'];
        }
        const q = ramps[k];
        return q && (q.lip - s.u) / rate < 0.55 ? [q.need > 1 ? 'Big one! Hold to flip twice' : 'Hold as you jump', '', 0, 'down'] : ['Hold in the air: flip', 'Let go: land flat', held ? 0 : 1, ''];
      },
      want() {
        if (air) return final() < ramps[k - 1].need * TAU - AIM && left() > 0.2 ? 'down' : 'up';
        const q = ramps[k];
        return q && (q.lip - s.u) / rate < AHEAD ? 'down' : 'up';
      },
      view: { from: [-11, 3.4, 6], ahead: 4.4, z: 0.92, side: 0.6 }, // from the side, so you see yourself go round
    };
  },

  /**
   * A row of trampolines across the sky. Tap as you land on each one and the next bounce goes higher; tap in the air
   * and you flop. The corn hangs where a chain of good bounces takes you, so every bounce counts.
   */
  trampoline(way, s) {
    const { r, dock, end } = way, G = 50, TOP = 5, EARLY = 0.08, DOWN = 0.11, C = 0.3;
    const H = (L) => 1.5 + 1.2 * L; // how high a bounce goes at each level
    const pads = [{ g: way.mount, top: new THREE.Vector3(dock.x, dock.y + 0.05, 0) }];
    for (const f of [0.165, 0.33, 0.5, 0.665, 0.81]) {
      const g = BUILD.trampoline(true), p = new THREE.Vector3(lerp(dock.x, end.x, f), way.y(f) + r.range(-0.7, 1.1), 0);
      g.root.position.copy(p); way.all.add(g.root);
      way.mind('trampoline', p.x, p.y, 0);
      pads.push({ g, top: p.clone().setY(p.y + 0.05) });
    }
    pads.push({ g: null, top: end.clone() });
    const LAST = pads.length - 2; // the hop off the last one, onto the new world
    const flight = (k, L) => {
      const a = pads[k].top, b = pads[k + 1].top;
      if (k === LAST) { const h = 2.4, D = 0.9; return { k, L: 0, a, b, h, D, x0: a.x + C, x1: b.x, up: (2 * (b.y - a.y) + 6.75 * h) / D, down: 0, off: true }; } // up, over, and down soft onto the new world
      const h = H(L), D = Math.sqrt((8 * h) / G);
      return { k, L, a, b, h, D, x0: a.x + C, x1: b.x - C, up: (b.y - a.y + 4 * h) / D, down: (b.y - a.y - 4 * h) / D };
    };
    const arc = (f, q, out) => out.set(lerp(f.x0, f.x1, q), f.off ? f.a.y + (f.b.y - f.a.y) * (2 * q - q * q) + 6.75 * f.h * q * (1 - q) ** 2 : lerp(f.a.y, f.b.y, q) + 4 * f.h * q * (1 - q), 0);
    const at = new THREE.Vector3();
    for (let k = 0; k < LAST; k++) { const f = flight(k, k + 1); for (const q of [0.36, 0.64]) { arc(f, q, at); way.corn_(at.x, at.y, 0, clamp01((at.x - dock.x) / (end.x - dock.x))); } }

    let k = 0, onBed = true, decided = false, first = true, done = false, clock = 0, L = 0, tapped = false, early = false, f = null, A = 0.75, Dn = 0.42, D2 = 0, depth = 0;
    const foxAt = new THREE.Vector3(dock.x - 1.2, dock.y - 0.7, 0), lead = new THREE.Vector3();
    s.x = pads[0].top.x; s.y = pads[0].top.y; s.z = 0; s.pose = 'ride'; s.fox = foxAt;
    const bottom = () => { // as low as it goes: how you tapped sets how high you go
      decided = true;
      if (tapped && !early) { L = Math.min(TOP, L + 1); way.emit(`boing${L}`); }
      else if (early) { L = 0; way.emit('flop'); }
      else { L = Math.max(0, L - 1); way.emit('sag'); }
      s.chain = L;
      f = flight(k, L);
      D2 = (A * Math.PI) / (2 * f.up);
    };
    const now = () => (onBed && !decided && !tapped) || (!onBed && f && k < LAST && !tapped && !early && f.D - clock <= EARLY);
    return {
      seconds: 6.5, middle: { y: pads[3].top.y + 3, z: 0 }, room: 7.5, early: 1.45,
      press() {
        if (done) return;
        if (onBed && !decided) { tapped = true; return; }
        if (onBed) return; // on the way back up: too late for this one, too soon for the next
        if (f.D - clock <= EARLY) tapped = true;
        else if (k < LAST && !tapped) early = true;
      },
      step(dt, held, t) {
        clock += dt;
        if (onBed) {
          const pad = pads[k];
          if (!decided) {
            const q = clamp01(clock / Dn);
            depth = first ? A * smooth(q) : A * Math.sin((Math.PI / 2) * q);
            s.x = lerp(pad.top.x - (first ? 0 : C), pad.top.x, q);
            if (clock >= Dn) { clock -= Dn; bottom(); }
          }
          if (decided) {
            const q = clamp01(clock / D2);
            depth = A * Math.cos((Math.PI / 2) * q);
            s.x = lerp(pad.top.x, pad.top.x + C, q);
            if (clock >= D2) { clock -= D2; onBed = false; tapped = early = first = false; depth = 0; }
          }
          s.y = pad.top.y - depth;
          pad.g.sink(depth);
          s.squash = 1 - depth * 0.22; s.pose = 'ride'; s.tilt = 0; s.spin = 0;
        }
        if (!onBed && !done) {
          const q = clamp01(clock / f.D);
          arc(f, q, at); s.x = at.x; s.y = at.y;
          s.squash = 1; s.pose = 'air';
          const trick = smooth(clamp01((q - 0.15) / 0.7)); // high bounces turn tricks: a flip, then a twist on top
          s.tilt = way.calm || f.L < 3 ? 0 : -TAU * trick;
          s.spin = way.calm || f.L < TOP ? 0 : TAU * trick;
          if (q >= 1) {
            clock -= f.D; k++;
            if (k > LAST) done = true;
            else { onBed = true; decided = false; A = Math.max(0.3, (-f.down * DOWN * 2) / Math.PI); Dn = DOWN; }
          }
        }
        s.u = done ? 1 : Math.min(0.999, clamp01((s.x - dock.x) / (end.x - dock.x)));
        lead.set(s.x - 1.5, s.y - 0.4, s.z - 0.9); // the fox bounces along behind, a little late
        foxAt.lerp(lead, 1 - Math.exp(-6 * dt));
        s.foxSpin = 1 + Math.sin(t * 7) * 0.3;
        for (const p of pads) p.g?.update(t, 0, dt);
      },
      coach: () => (done || (!onBed && k === LAST) ? [] : now() ? ['Now!', '', 0, 'tap big'] : [L ? `Tap as you land · ×${L}` : 'Tap as you land', '', 0, '']),
      want: () => ((onBed && !decided && !tapped) || (!onBed && f && k < LAST && !tapped && !early && f.D - clock <= 0.05) ? 'tap' : 'up'),
      get high() { return L; },
      view: { from: [-12, 3.2, 4.5], ahead: 4.2, z: 0.98 },
    };
  },

  /**
   * A hot-air balloon over a sea of cloud, with baskets riding on it. Tap to drop a sandbag: it flies on as it falls,
   * so drop it well before you get there. Every bag you drop makes you lighter and higher, so the next one falls longer.
   */
  hotair(way, s) {
    const { r, dock, end } = way, T = 6.8, G = 22, DRAG = 0.5, HIT = 2.2, LIFT = 0.5, BAGS = 7, BAG = -0.5;
    const x = (u) => lerp(dock.x, end.x, u - Math.sin(TAU * u) * 0.04); // a steadier speed than most, for aiming
    const cruise = (u) => way.y(u) + Math.sin(Math.PI * u) * 2.6;
    const deck = (xx) => { const u = clamp01((xx - dock.x) / (end.x - dock.x)); return way.y(u) - 5.8 + Math.sin(TAU * 1.5 * u) * 0.4; };
    const targets = [0.18, 0.28, 0.37, 0.72, 0.84].map((f, k) => { // well clear of the clouds: you drop long before you get there
      const X = x(f), A = k < 2 ? 0 : r.range(1.2, 2) * r.pick([-1, 1]), w = r.range(1.4, 1.9), ph = r.range(0, TAU); // the first two sit still
      const b = new Builder();
      for (const [dx, dy, dz, q] of [[0, -0.5, 0, 1.4], [1.1, -0.6, 0.6, 1], [-1.1, -0.55, -0.5, 1.05], [0.4, -0.7, -1.1, 0.9], [-0.5, -0.65, 1.1, 0.95]]) b.add('blob', '#ffffff', [dx, dy, dz], [q, q * 0.6, q]);
      b.add('tube', '#b5803a', [0, 0.1, 0], [0.95, 0.6, 0.95]).add('tube', '#7a4526', [0, 0.42, 0], [1.02, 0.09, 1.02]);
      for (const yy of [-0.05, 0.22]) b.add('tube', '#9a5b2e', [0, yy, 0], [0.97, 0.06, 0.97]);
      b.add('tube', '#e2392f', [0, 0.47, 0], [0.88, 0.03, 0.88]).add('tube', '#ffffff', [0, 0.48, 0], [0.58, 0.03, 0.58]).add('tube', '#e2392f', [0, 0.49, 0], [0.28, 0.03, 0.28]);
      const g = b.mesh(), y0 = deck(X);
      g.position.set(X, y0, 0);
      way.all.add(g);
      way.mind('basket', X, y0, 0);
      const own = [-0.35, 0.35].map((dx) => way.corn_(X + dx, y0 + 0.15, 0, f, true));
      return { g, own, y0, ph, X, A, hit: false, aimed: false, burst: 0, off: -99, was: -99, at: (tt) => X + A * Math.sin(w * tt + ph) };
    });
    way.puffs(60, (k, o) => { const u = 0.08 + (k / 60) * 0.84; o.position.set(x(u) + r.range(-1, 1), deck(x(u)) - r.range(0.8, 1.6), (k % 2 ? 1 : -1) * r.range(1.5, 6)); o.scale.set(r.range(1.4, 2.4), r.range(0.5, 0.8), r.range(1, 1.6)); });
    // Where a bag let go now would come down: a ring on the clouds.
    const ring = new THREE.Mesh(way.own(new THREE.TorusGeometry(0.9, 0.1, 6, 24).rotateX(Math.PI / 2)), glow('#e2392f', 0.9)); // red, like the targets, to show on the white
    ring.visible = false;
    way.all.add(ring);
    const bagGeo = way.own(new Builder().add('ball', '#c8a46a', [0, 0, 0], [0.24, 0.28, 0.24]).add('tube', '#7a4526', [0, 0.26, 0], [0.08, 0.1, 0.08]).mesh().geometry);
    let tt = 0, bags = BAGS, liftTo = 0, lastX = dock.x, lastY = dock.y;
    const vel = new THREE.Vector3(), lift = spring(0, 3, 0.8), falling = [], pred = { x: 0, t: 0 };
    way.mount.bags(BAGS);
    const predict = () => {
      let tf = 0.8, px = s.x;
      for (let n = 0; n < 3; n++) { px = s.x + (vel.x * (1 - Math.exp(-DRAG * tf))) / DRAG; const h = s.y + BAG - (deck(px) + 0.45); tf = (vel.y + Math.sqrt(Math.max(0, vel.y * vel.y + 2 * G * h))) / G; }
      pred.x = px; pred.t = tf;
      return pred;
    };
    const ready = () => bags > 0 && s.u < 0.86 && tt > 0.15;
    return {
      // The islands sit far below the cloud deck, out of the way of the baskets. The last corn comes up late.
      seconds: T, x, y: (u) => way.y(u) - 10, tally: 0.93, middle: { y: cruise(0.5) - 2, z: 0 }, room: 8, early: 1.5,
      press() {
        if (!ready()) return;
        bags--; way.mount.bags(bags); way.mount.burn();
        const m = new THREE.Mesh(bagGeo, paint);
        m.position.set(s.x, s.y + BAG, s.z);
        way.all.add(m);
        const p = predict(), q = targets.find((g) => !g.hit && !g.aimed && Math.abs(p.x - g.at(tt + p.t)) < HIT);
        if (q) q.aimed = true;
        falling.push({ m, v: vel.clone(), q, done: false });
        liftTo += LIFT; // lighter, so up you go
        way.dip(1.4);
        way.emit('drop');
      },
      step(dt, held, t) {
        tt += dt;
        s.u = Math.min(1, s.u + way.pace(dt) / T);
        const settle = 1 - smooth(clamp01((s.u - 0.84) / 0.16)); // and down again, onto the new world
        s.x = x(s.u); s.y = cruise(s.u) + lift.to(liftTo, dt) * settle; s.z = 0;
        if (dt) vel.set((s.x - lastX) / dt, (s.y - lastY) / dt, 0);
        lastX = s.x; lastY = s.y;
        s.tilt = Math.sin(t * 1.3) * 0.05; s.roll = Math.sin(t * 0.9) * 0.07;
        for (const q of targets) {
          const xx = q.at(tt), yy = q.y0 + Math.sin(t * 1.7 + q.ph) * 0.12;
          q.g.position.set(xx, yy, 0);
          q.own.forEach((c, n) => { if (!c.fly && !c.got) c.m.position.set(xx + (n ? 0.35 : -0.35), yy + 0.75, 0); });
          if (q.burst) { q.burst = Math.max(0, q.burst - dt * 3); q.g.scale.setScalar(1 + Math.sin(q.burst * Math.PI) * 0.25); }
        }
        for (const b of falling) {
          if (b.done) continue;
          for (let n = 0; n < 2; n++) { const h = dt / 2; b.v.x *= Math.exp(-DRAG * h); b.v.y -= G * h; b.m.position.x += b.v.x * h; b.m.position.y += b.v.y * h; }
          b.m.rotation.z -= dt * 3;
          const p = b.m.position;
          if (p.y > deck(p.x) + 0.45) continue;
          b.done = true; b.m.visible = false;
          let best = null, gap = HIT;
          for (const q of targets) { const d = Math.abs(p.x - q.at(tt)); if (!q.hit && d < gap) { best = q; gap = d; } }
          if (best) {
            best.hit = true; best.burst = 1;
            for (const c of best.own) c.fly = true;
            way.fx?.confetti(p.x, p.y + 0.6, 0, 10);
            way.emit(gap < 0.6 ? 'bullseye' : 'hit');
          } else {
            if (b.q) b.q.aimed = false;
            way.fx?.puff(p.x, p.y + 0.3, 0, 10, '#ffffff', 1.3);
            way.emit('miss');
          }
        }
        const p = predict();
        ring.position.set(p.x, deck(p.x) + 0.5, 0);
        ring.visible = ready();
        for (const q of targets) { q.was = q.off; q.off = p.x - q.at(tt + p.t); } // how far past each basket a bag let go now would land
      },
      coach: () => (!bags || s.u > 0.84 ? [] : bags === BAGS ? ['Tap: drop a bag', 'Drop it early', 0, 'tap'] : [`Tap: drop a bag`, `${bags} left`, 0, 'tap']),
      // The frame a bag let go would come down on a basket (where it will be by then).
      want: () => (ready() && targets.some((q) => !q.hit && !q.aimed && q.off >= -0.14 && q.was < -0.14) ? 'tap' : 'up'),
      get bags() { return bags; },
      feat: { word: 'Baskets', of: targets.length, have: () => targets.filter((q) => q.hit).length },
      /** No perfect any more: more baskets left than bags, or one is behind you with nothing on its way down. */
      spoiled() {
        const air = falling.filter((b) => !b.done).length, open = targets.filter((q) => !q.hit);
        return open.length > bags + air || (!air && open.length > 0 && (s.u >= 0.86 || open.some((q) => pred.x > q.X + Math.abs(q.A) + HIT)));
      },
      view: { from: [-8.5, 6.2, 6.5], ahead: 5.5, z: 1.05, lens: 42 }, // up and back, looking down: the baskets ahead stay on a phone screen however high you go
    };
  },
  /**
   * A river in the sky. Hold to paddle right; let go and the current sweeps you back left. Steer through five slalom gates
   * and keep off the rocks along the banks. Halfway it pours over a waterfall, down through the clouds and under a rainbow,
   * and at the end a geyser throws you up onto the new world.
   */
  raft(way, s) {
    const { r, end } = way, T = 6.5, W = 3, V = 5.4, GATE = 0.95, LIP = 0.41, FOOT = 0.49, RISE = 3.5, DROP = 4.4, JET = 0.87, BANK = 4.3;
    // A sky river can run uphill. The bottom of the falls stays above the High Seas' water.
    const hi = way.dock.y, lo = hi + RISE - DROP;
    /** The water: a long gentle run up to the lip, over the falls, along the bottom, and up the geyser. */
    const y = (u) => {
      if (u < LIP) return hi + RISE * smooth(u / LIP);
      if (u < FOOT) { const q = (u - LIP) / (FOOT - LIP); return hi + RISE - DROP * smooth(q); } // over the lip, and down into the pool below
      if (u < JET) return lo + 0.5 * ((u - FOOT) / (JET - FOOT));
      const q = Math.min(1, (u - JET) / (1 - JET));
      return lerp(lo + 0.5, end.y, q * (2 - q)) + 2.6 * Math.sin(Math.PI * q) * (1 - q);
    };
    // The gates swap from side to side, never out by the banks: you have to steer to every one.
    let side = r.pick([-1, 1]);
    const gates = [0.13, 0.25, 0.36, 0.63, 0.76].map((u, k) => {
      side = -side;
      const z = k === 2 ? r.range(-0.4, 0.4) : side * r.range(1.1, 1.6), x = way.x(u), yy = y(u);
      for (const d of [-0.011, 0.011]) way.corn_(way.x(u + d), y(u + d), z, u + d);
      const b = new Builder();
      for (const q of [-1, 1]) for (let n = 0; n < 4; n++) b.add('tube', n % 2 ? '#ffffff' : '#e2392f', [x, yy + 0.05 + n * 0.55, z + q * 1.2], [0.11, 0.55, 0.11]);
      for (const q of [-1, 1]) b.add('ball', '#ffcf1f', [x, yy + 0.05, z + q * 1.2], [0.3, 0.2, 0.3]);
      way.all.add(b.mesh());
      const banner = new THREE.Mesh(SHAPES.box, glow('#ffffff'));
      banner.position.set(x, yy + 2.35, z); banner.scale.set(0.08, 0.42, 2.5);
      way.all.add(banner);
      way.mind('gate', x, yy + 1.2, z);
      return { u, x, z, banner, done: false, ok: false };
    });
    // Rocks out by the banks, where the current (or paddling too long) takes you.
    side = r.pick([-1, 1]);
    const rocks = [0.19, 0.305, 0.565, 0.695, 0.825].map((u) => {
      side = -side;
      const z = side * (W + r.range(-0.05, 0.15)), x = way.x(u), yy = y(u), b = new Builder();
      b.add('blob', '#8d8fa6', [0, 0.1, 0], [0.95, 0.75, 0.9]).add('blob', '#6f7190', [0.35, 0.35, -0.25], [0.55, 0.5, 0.55]).add('blob', '#ffffff', [-0.2, -0.15, 0], [1.25, 0.18, 1.15]);
      const m = b.mesh(); m.position.set(x, yy, z); way.all.add(m);
      way.mind('rock', x, yy + 0.3, z);
      return { x, z, hit: false };
    });
    // The river itself, and foam along both banks.
    const river = new Builder(), N = 90;
    for (let k = 0; k < N; k++) {
      const a = -0.02 + (k / N) * (JET + 0.03), b = a + (JET + 0.03) / N, ya = y(Math.max(0, a)) - 0.08, yb = y(b) - 0.08, fall = a >= LIP && a < FOOT;
      const c = fall ? (k % 2 ? '#d9f3ff' : '#bfe8ff') : k % 2 ? '#5fc4f0' : '#7fd2f5';
      river.quad([way.x(a), ya, BANK], [way.x(b), yb, BANK], [way.x(b), yb, -BANK], [way.x(a), ya, -BANK], c);
    }
    const water = river.mesh({ cast: false, receive: false, material: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide }) });
    water.renderOrder = 2;
    way.all.add(water);
    way.puffs(96, (k, o) => { const u = (k / 96) * JET, q = k % 2 ? 1 : -1; o.position.set(way.x(u) + r.range(-0.6, 0.6), y(u) - 0.2, q * r.range(BANK + 0.1, BANK + 0.8)); o.scale.set(r.range(0.9, 1.5), r.range(0.3, 0.5), r.range(0.5, 0.8)); });
    way.puffs(18, (k, o) => { o.position.set(way.x(FOOT) + r.range(-1.5, 3), lo + r.range(-0.3, 0.6), r.range(-BANK, BANK)); o.scale.set(r.range(1.2, 2), r.range(0.5, 0.9), r.range(1, 1.6)); }); // spray at the foot of the falls
    // A rainbow over the foot of the falls, to ride out under.
    ['#ff5a5a', '#ff9d2e', '#ffe14a', '#6fd16f', '#3fa9ff', '#9a6cff'].forEach((c, n) => {
      const bow = new THREE.Mesh(way.own(new THREE.TorusGeometry(9.2 - n * 0.32, 0.17, 5, 40, Math.PI).rotateY(Math.PI / 2)), glow(c, 0.55));
      bow.position.set(way.x(FOOT) + 7, lo - 1.5, 0);
      way.all.add(bow);
    });
    // The geyser: a column of water under you, once you get there.
    const jet = new THREE.Mesh(SHAPES.tube, glow('#cdefff', 0.75));
    jet.visible = false;
    way.all.add(jet);

    let z = 0, vz = 0, stun = 0, spin = 0, bumps = 0, over = false, down = false, spout = false;
    return {
      seconds: T, y, wall: 0.47, middle: { y: (hi + lo) / 2, z: 0 }, room: 7, early: 1.35, tally: 0.9,
      feat: { word: 'Gates', of: gates.length, have: () => gates.filter((g) => g.ok).length },
      spoiled: () => bumps > 0 || gates.some((g) => g.done && !g.ok), // a perfect ride goes through every gate and touches no rock
      step(dt, held, t) {
        stun = Math.max(0, stun - dt);
        s.u = Math.min(1, s.u + (way.pace(dt) / T) * (stun ? 0.7 : 1));
        const ease = way.ease(s.u);
        vz += ((held ? V : -V) - vz) * (1 - Math.exp(-9 * dt)); // the paddle takes a stroke or two to bite, and so does the current
        z += vz * dt * ease;
        if (z > W) { z = W; vz = Math.min(vz, 0); }
        if (z < -W) { z = -W; vz = Math.max(vz, 0); }
        const home = smooth(clamp01((s.u - JET) / (1 - JET))); // up the geyser, into the middle, onto the new ledge
        s.x = way.x(s.u); s.y = y(s.u) + (s.u < LIP || (s.u > FOOT && s.u < JET) ? Math.sin(t * 5 + s.x * 0.4) * 0.07 * ease : 0); s.z = z * (1 - home);
        s.tilt = clamp(Math.atan(way.slope(y, s.u)), 0.8) * 0.9;
        s.roll = (clamp(vz * 0.05, 0.3) + Math.sin(t * 3.1) * 0.05) * ease;
        s.yaw = -clamp(vz * 0.05, 0.3) * ease;
        spin *= Math.exp(-3 * dt);
        s.twirl = spin;
        s.air = s.u > LIP + 0.01 && s.u < FOOT;
        way.mount.stroke?.(held && ease > 0.5);
        if (!over && s.u > LIP) { over = true; way.emit('over'); }
        if (!down && s.u > FOOT) { down = true; way.dip(-3.5); way.emit('plunge'); }
        if (!spout && s.u > JET) { spout = true; way.dip(2); way.emit('geyser'); way.emit('breach'); }
        jet.visible = spout && s.u < 0.985;
        if (jet.visible) { const top = s.y - 0.15, foot = lo - 7; jet.position.set(s.x - 0.2, (top + foot) / 2, s.z); jet.scale.set(1.05 + Math.sin(t * 30) * 0.06, top - foot, 1.05); }
        for (const g of gates) {
          if (g.done || s.x < g.x) continue;
          g.done = true; g.ok = Math.abs(s.z - g.z) < GATE;
          g.banner.material.color.set(g.ok ? GOLD : '#8a90b8');
          way.emit(g.ok ? 'gate' : 'gatemiss');
        }
        for (const q of rocks) {
          if (q.hit || Math.abs(q.x - s.x) > 1.3 || Math.abs(q.z - s.z) > 1) continue;
          q.hit = true; bumps++; stun = 0.45; spin += (q.z > 0 ? 1 : -1) * 2.4;
          vz = -Math.sign(q.z) * 4;
          way.fx?.puff(q.x, s.y + 0.4, q.z, 10, '#ffffff', 1.4);
          way.emit('bump');
        }
      },
      coach: (held) => ['Hold: paddle right', 'Let go: drift left', held ? 0 : 1, held ? 'down' : ''],
      // Steers for the next gate, a moment ahead of where it drifts to.
      want() { const g = gates.find((q) => !q.done), to = g ? g.z : 0; return z + vz * 0.12 < to ? 'down' : 'up'; },
      view: { from: [-11, 6.4, 0.4], ahead: 5, z: 1, side: 0.2 }, // from behind and well back, so both banks and their rocks are on a phone screen
    };
  },

  /**
   * Floating in a soap bubble. Tap to pop it and drop like a stone; tap again to blow a new one, which catches you and
   * floats you back up. The corn hangs low, in dips: pop to dive down to it, and blow a bubble in time to sweep through.
   */
  bubble(way, s) {
    const { r, dock, end } = way, T = 6.4, G = 26, UP = 2.6, CATCH = 5.5, TOP = 3, FLOOR = -4.4, TERM = -15, HOME = 0.88;
    const base = (u) => way.y(u) + 0.4 + Math.sin(Math.PI * u) * 1.2;
    /** One small step of floating or falling. p: { h, v, on } (on: in a bubble). */
    const fly = (p, dt) => {
      if (p.on) p.v += (UP * clamp((TOP - p.h) / 1.3, 1) - p.v) * (1 - Math.exp(-CATCH * dt)); // the bubble catches you, then floats up to the top
      else p.v = Math.max(TERM, p.v - G * dt);
      p.h += p.v * dt;
      if (p.h < FLOOR) { p.h = FLOOR; p.v = 6; p.on = true; p.bounced = true; } // a cloud bounces you back up, in a new bubble
    };
    // Four dives, worked out by floating the ride through once: pop here, blow a new bubble then.
    const dives = [0.16, 0.3, 0.61, 0.77].map((u) => ({ u: u + r.range(-0.012, 0.012), fall: r.range(0.3, 0.46), back: 0, low: null, path: [] }));
    {
      const p = { h: 0, v: 0, on: true }, H = 1 / 120;
      let u = 0, c = 0, d = null, tt = 0;
      while (u < HOME) {
        c += H; u += (H * smooth(clamp01(c / 0.5))) / T; tt += H;
        const next = dives.find((q) => q.pop == null && u >= q.u);
        if (next && p.on) { // never so deep that the clouds below would have to bounce you
          d = next; d.pop = u; d.t0 = tt; p.on = false;
          const room = p.h - (FLOOR + 1.5);
          d.fall = Math.max(0.16, Math.min(d.fall, (-4.73 + Math.sqrt(4.73 ** 2 + 52 * Math.max(0, room))) / 26));
        }
        if (d && !p.on && tt - d.t0 >= d.fall) { p.on = true; d.back = u; }
        fly(p, H);
        if (d && tt - d.t0 < d.fall + 0.7) { d.path.push({ u, h: p.h, t: tt }); if (!d.low || p.h < d.low.h) d.low = { u, h: p.h, t: tt }; }
      }
    }
    // The corn: at the bottom of each dive, and either side of it.
    [[-0.13, 0.08, 0.36], [-0.1, 0.28], [-0.1, 0.28], [-0.13, 0.08, 0.36]].forEach((ts, k) => {
      const d = dives[k];
      for (const dt of ts) { const q = d.path.reduce((a, b) => (Math.abs(b.t - d.low.t - dt) < Math.abs(a.t - d.low.t - dt) ? b : a)); way.corn_(way.x(q.u), base(q.u) + q.h, 0, q.u); }
    });
    // Your bubble: see-through, with a shine and a rainbow rim.
    const ball = new THREE.Group(), skin = new THREE.Mesh(SHAPES.ball, glow('#d8f4ff', 0.26)), shine = new THREE.Mesh(SHAPES.bead, glow('#ffffff', 0.85));
    const rims = ['#ff9ec4', '#9fe6ff', '#fff3a0'].map((c, n) => { const m = new THREE.Mesh(way.own(new THREE.TorusGeometry(1, 0.025, 4, 32)), glow(c, 0.5)); m.rotation.set(n * 1.1, n * 0.7, 0); return m; });
    skin.renderOrder = 3;
    shine.position.set(-0.42, 0.5, 0.55); shine.scale.set(0.2, 0.13, 0.1);
    ball.add(skin, shine, ...rims);
    ball.scale.setScalar(0.001);
    way.all.add(ball);
    // Bubbles everywhere, drifting up past you, thickest where the clouds part.
    const SUDS = 46, suds = way.puffs(SUDS, () => {}, SHAPES.bead, glow('#e6f7ff', 0.35)), o = new THREE.Object3D();
    const blobs = Array.from({ length: SUDS }, (_, k) => { const u = k < 16 ? r.range(0.42, 0.62) : r.range(0.05, 0.95); return { x: way.x(u) + r.range(-2, 2), y: base(u) + r.range(-6, 4), z: r.range(3, 9) * r.pick([-1, 1]), s: r.range(0.25, 0.8), w: r.range(0.8, 1.6) }; });

    const p = { h: 0, v: 0, on: true }, foxAt = new THREE.Vector3(dock.x - 1, dock.y, 0), lead = new THREE.Vector3();
    let size = 0, gone = 0, burst = false, bounced = 0, clock = 0;
    const planned = (u) => !dives.some((d) => u >= d.pop && u < d.back); // in a bubble, if you play it perfectly
    s.x = dock.x; s.y = base(0); s.z = 0; s.pose = 'ride'; s.fox = foxAt;
    return {
      seconds: T, tally: 0.9, wall: 0.56, middle: { y: base(0.56) + 0.5, z: 0 }, room: 7.5, y: (u) => base(u) - 4,
      press() {
        if (s.u > HOME || s.u < 0.02 || burst) return;
        p.on = !p.on;
        if (p.on) { size = 0.35; way.emit('blow'); }
        else { gone = 1; way.fx?.puff(s.x + 0.3, s.y + 0.6, 0, 10, '#e6f7ff', 1.3); way.emit('bpop'); }
      },
      step(dt, held, t) {
        clock += dt;
        s.u = Math.min(1, s.u + way.pace(dt) / T);
        if (s.u > HOME && !p.on) { p.on = true; size = 0.35; way.emit('blow'); } // a new bubble, to float you in to land
        if (!burst) for (let n = 0; n < 2; n++) fly(p, dt / 2); // once it bursts you are stepping off
        if (p.bounced) { p.bounced = false; bounced++; size = 0.35; way.fx?.puff(s.x, s.y - 0.4, 0, 14, '#ffffff', 1.6); way.emit('cloudbounce'); }
        const k = smooth(clamp01((s.u - HOME) / (1 - HOME)));
        s.x = way.x(s.u); s.y = lerp(base(s.u) + p.h, end.y, k); s.z = 0;
        s.pose = p.on ? 'ride' : 'air';
        s.tilt = p.on ? Math.sin(t * 2.2) * 0.08 : clamp(p.v * -0.03, 0.4);
        s.spin = 0; s.yaw = 0;
        s.squash = p.on ? 1 + Math.sin(t * 7) * 0.04 : 1;
        if (!burst && s.u > 0.985) { burst = true; p.on = false; gone = 1; way.fx?.confetti(s.x, s.y + 0.6, 0, 12); way.emit('burst'); }
        // The bubble grows when blown, wobbles, and splits when popped.
        if (p.on) { size += (1 - size) * (1 - Math.exp(-11 * dt)); gone = 0; } else gone = Math.max(0, gone - dt * 7);
        const sz = p.on ? size : 1 + (1 - gone) * 0.5, wob = 1 + Math.sin(t * 9) * 0.04 + (p.on ? clamp(-p.v * 0.02, 0.15) : 0);
        ball.visible = p.on || gone > 0;
        ball.position.set(s.x + 0.1, s.y + 0.62, 0);
        ball.scale.set(1.25 * sz * wob, (1.25 * sz) / wob, 1.25 * sz * wob);
        skin.material.opacity = p.on ? 0.26 : 0.26 * gone;
        rims.forEach((m, n) => { m.rotation.y += dt * (0.8 + n * 0.5); m.material.opacity = p.on ? 0.5 : 0.5 * gone; });
        blobs.forEach((b, n) => { const yy = b.y + ((clock * b.w + n) % 10); o.position.set(b.x, yy, b.z); o.scale.setScalar(b.s); o.updateMatrix(); suds.setMatrixAt(n, o.matrix); });
        suds.instanceMatrix.needsUpdate = true;
        lead.set(s.x - 0.3, s.y - (p.on ? 0.75 : 0.25), -0.5); // the fox hangs on under your bubble, and falls with you
        foxAt.lerp(lead, 1 - Math.exp(-9 * dt));
        foxAt.x += (lead.x - foxAt.x) * (1 - Math.exp(-40 * dt)); // keeping up: it only swings up and down
        s.foxSpin = 0.4 + Math.sin(t * 5) * 0.35;
      },
      coach: () => (s.u > HOME ? [] : p.on ? ['Tap: pop!', 'Dive to the corn', 0, 'tap'] : ['Tap: new bubble', '', 0, 'tap big']),
      want: () => (s.u > 0.02 && s.u < HOME && planned(s.u) !== p.on ? 'tap' : 'up'),
      get bounced() { return bounced; },
      view: { from: [-10.5, 3.6, 6.2], ahead: 4.2, z: 0.95 },
    };
  },

  /**
   * A pogo stick, from drum to drum. Hold to squash the spring: a ring slides out over the next drum, to show where you will
   * come down. Let go with it on the gold, and the corn on the way is yours. The last drum is a giant spring: come down on its
   * gold and it fires you up and over in a triple flip, onto the new world.
   */
  pogo(way, s) {
    const { r, dock, end } = way, D0 = 7, CH = 11, HOLD = 0.95, BULL = 0.8, PAD = 2.1, IDLE = 1.15, AIM = 0.3, F = 0.85, SET = 0.09;
    const reach = (th) => D0 + CH * th; // how far a bounce goes, for how long you held
    const pads = [];
    let px = dock.x;
    for (let k = -1; k < 4; k++) { // the first stands on its own rock, just past the plank; the rest float on clouds
      if (k >= 0) px += r.range(10.5, 14);
      const f = (px - dock.x) / (end.x - dock.x), big = k === 3, yy = k < 0 ? dock.y : way.y(f) + r.range(-0.6, 1.1) + (big ? 0.5 : 0);
      const b = new Builder();
      if (k < 0) b.add('blob', '#c9523c', [0, -1.7, 0], [1.8, 1.2, 1.6]).add('blob', '#ac4034', [0.2, -2.8, 0.1], [1.1, 1.3, 1]);
      else for (const [x, y0, z, q] of [[-1, -1.5, -0.7, 1.1], [0.9, -1.55, 0.7, 1.15], [0.1, -1.8, -1.1, 0.9], [-0.5, -1.7, 1.1, 0.95], [1.2, -1.6, -0.5, 0.85]]) b.add('blob', '#ffffff', [x, y0 - (big ? 1.2 : 0), z], [q, q * 0.7, q]);
      const top = new Builder();
      if (big) {
        top.add('tube', '#ffffff', [0, 0, 0], [PAD, 0.12, PAD]).add('tube', '#e2392f', [0, 0.01, 0], [1.35, 0.12, 1.35]).add('tube', GOLD, [0, 0.02, 0], [BULL, 0.12, BULL]);
        for (let n = 0; n < 5; n++) b.add('tube', n % 2 ? '#c9d3e6' : '#8f9bb8', [0, -0.35 - n * 0.42, 0], [1.6 - n * 0.05, 0.2, 1.6 - n * 0.05]);
      } else {
        b.add('tube', '#e2392f', [0, -0.38, 0], [PAD, 0.7, PAD]).add('tube', '#ffffff', [0, -0.38, 0], [PAD + 0.02, 0.16, PAD + 0.02]).add('tube', '#ffcf1f', [0, -0.75, 0], [PAD + 0.04, 0.08, PAD + 0.04]);
        top.add('tube', '#ffffff', [0, 0, 0], [PAD - 0.06, 0.08, PAD - 0.06]).add('tube', '#e2392f', [0, 0.01, 0], [1.35, 0.08, 1.35]).add('tube', GOLD, [0, 0.02, 0], [BULL, 0.08, BULL]);
      }
      const g = new THREE.Group(), face = top.mesh({ cast: false });
      face.position.y = -0.04;
      g.add(b.mesh(), face);
      g.position.set(px, yy, 0);
      way.all.add(g);
      if (k >= 0) way.mind(big ? 'spring' : 'drum', px, yy, 0);
      pads.push({ x: px, y: yy, g, big, sink: 0 });
    }
    const jump = (ax, ay, D, by, h, tf) => ({ ax, ay, D, by, h, tf });
    const arc = (j, q) => (j.soft // up, over, and down soft onto the new world
      ? [j.ax + j.D * (q * 0.45 + q * (2 - q) * 0.55), j.ay + (j.by - j.ay) * q * (2 - q) + 6.75 * j.h * q * (1 - q) ** 2]
      : [j.ax + j.D * q, j.ay + (j.by - j.ay) * q + 4 * j.h * q * (1 - q)]);
    const hop = (ax, ay, D, by) => jump(ax, ay, D, by, 0.022 * D * D, 0.42 + 0.02 * D); // the farther, the higher: a long one sails over the corn
    // The corn hangs on the bounce from the middle of each drum to the middle of the next.
    for (let k = 0; k < 4; k++) { const a = pads[k], b = pads[k + 1], j = hop(a.x, a.y, b.x - a.x, b.y); for (const q of [0.38, 0.64]) { const [x, yy] = arc(j, q); way.corn_(x, yy + F, 0, (x - dock.x) / (end.x - dock.x)); } }
    const mega = (x, yy, bull) => ({ ...jump(x, yy, end.x - x, end.y - F, bull ? 6.5 : 3.6, bull ? 1.22 : 1.05), soft: true });
    const last = pads[4], prize = [0.3, 0.52].map((q) => { const [x, yy] = arc(mega(last.x, last.y, true), q); return way.corn_(x, yy + F, 0, (x - dock.x) / (end.x - dock.x), true, false); }); // the giant spring's: they fly to you for its gold
    // Where you would come down if you let go now: a ring on the next drum.
    const ring = new THREE.Mesh(way.own(new THREE.TorusGeometry(0.55, 0.13, 6, 24).rotateX(Math.PI / 2)), glow('#ffffff'));
    ring.visible = false;
    way.all.add(ring);

    let k = 0, mode = 'pad', clock = 0, th = 0, charging = false, tapped = false, j = null, bulls = 0, missed = 0, flips = 0, done = false, lastU = 0, from = null;
    s.x = dock.x; s.y = dock.y + F; s.z = 0;
    const land = (x) => { // on a drum: how near the gold?
      const pad = pads[k + 1], dx = x - pad.x;
      if (Math.abs(dx) > PAD) return false;
      k++; mode = 'pad'; clock = 0; th = 0; charging = tapped = false;
      pad.sink = 1; way.dip(-2.2);
      const bull = Math.abs(dx) < BULL;
      if (bull) bulls++; else missed++;
      way.fx?.puff(x, pad.y + 0.1, 0, bull ? 10 : 5, bull ? GOLD : '#ffffff', 1.2);
      if (bull) way.fx?.confetti(x, pad.y + 0.8, 0, 8);
      way.emit(bull ? 'pbull' : 'pland');
      if (pad.big) { mode = 'spring'; s.bull = bull; }
      return true;
    };
    const go = (D, quiet = false) => {
      const a = pads[k], b = pads[k + 1];
      j = hop(s.x, a.y, D, b.y); mode = 'air'; clock = 0; charging = false; ring.visible = false;
      flips = D > 12.2 ? 1 : 0;
      a.sink = 0.6;
      if (!quiet) way.emit('spring');
    };
    return {
      seconds: 7, x: (u) => lerp(dock.x, end.x, u), y: (u) => way.y(u) - 1, wall: 0.53, middle: { y: lerp(dock.y, end.y, 0.55) + 2, z: 0 }, room: 7.5, early: 1.6, tally: 0.93,
      feat: { word: 'Bullseyes', of: 4, have: () => bulls },
      spoiled: () => missed > 0, // a perfect ride comes down on every gold
      press() { if (mode === 'pad' && !charging) tapped = true; },
      get still() { return mode === 'pad' || mode === 'spring'; },
      step(dt, held, t) {
        clock += dt;
        for (const q of pads) { q.sink = Math.max(0, q.sink - dt * 4); q.g.scale.y = 1 - Math.sin(q.sink * Math.PI) * (q.big ? 0.3 : 0.12); q.g.position.y = q.y - Math.sin(q.sink * Math.PI) * 0.1; }
        if (mode === 'pad') {
          const pad = pads[k];
          if (held && clock > SET) { if (!charging) way.emit('squash'); charging = true; th = Math.min(HOLD, th + dt); }
          if (charging && (!held || th >= HOLD)) go(reach(th));
          else if (tapped && !held && clock > SET) go(reach(0)); // just a tap: a little hop
          else if (!charging && clock > IDLE) go(3.5, true); // standing about: it topples off
          else {
            const sq = charging ? smooth(th / HOLD) * 0.45 : Math.abs(Math.sin(clock * 7)) * 0.06;
            s.y = pad.y + F - sq; s.squash = 1 - sq * 0.3;
            s.tilt = charging ? -0.12 * (th / HOLD) : 0; s.flip = 0;
            way.mount.squash?.(sq);
            if (charging) {
              const xl = s.x + reach(th), off = Math.abs(xl - pads[k + 1].x);
              ring.visible = true; ring.position.set(xl, pads[k + 1].y + 0.22, 0);
              ring.material.color.set(off < BULL ? '#ffffff' : off < PAD ? '#2a2f55' : '#ff5a5a'); // white on the gold, dark on the drum, red off it
              ring.scale.setScalar(off < BULL ? 1.25 + Math.sin(t * 20) * 0.08 : 1);
            }
          }
        }
        if (mode === 'air' || mode === 'fall') {
          const q = clock / j.tf, [x, yy] = arc(j, q);
          s.x = x; s.y = yy + F; s.squash = 1;
          s.tilt = -0.25; s.flip = -TAU * flips * smooth(clamp01((q - 0.1) / 0.75)) * (way.calm ? 0 : 1); // a long one turns a front flip
          way.mount.squash?.(0);
          if (mode === 'air' && q >= 1) { s.y = j.by + F; if (!land(x)) { mode = 'fall'; missed++; way.emit(j.D < pads[k + 1].x - j.ax ? 'pshort' : 'plong'); } }
          else if (mode === 'fall' && yy < j.by - 2.2) { mode = 'save'; clock = 0; from = [s.x, s.y]; way.fx?.puff(s.x, s.y - 0.5, 0, 14, '#ffffff', 1.6); way.emit('rescue'); }
        }
        if (mode === 'save') { // a cloud bounces you up onto the drum you missed
          const q = clamp01(clock / 0.6), pad = pads[k + 1];
          s.x = lerp(from[0], pad.x, smooth(q)); s.y = from[1] + (pad.y + F - from[1]) * (1 - (1 - q) ** 2) + 1.4 * Math.sin(Math.PI * q);
          s.tilt = -0.25 * (1 - q); s.flip = 0;
          if (q >= 1) { k++; mode = pad.big ? 'spring' : 'pad'; clock = 0; th = 0; charging = tapped = false; s.bull = false; pad.sink = 1; }
        }
        if (mode === 'spring') { // the giant spring winds down under you, and lets go
          const pad = pads[k], q = clamp01(clock / 0.32);
          s.y = pad.y + F - Math.sin(q * Math.PI) * 0.5; s.tilt = 0; s.flip = 0;
          pad.sink = Math.max(pad.sink, 0.5);
          if (q >= 1) {
            j = mega(s.x, pad.y, s.bull); mode = 'mega'; clock = 0; flips = s.bull ? 3 : 1;
            for (const c of prize) { if (s.bull) c.fly = true; else if (!way.magnet) c.m.visible = false; }
            way.dip(3);
            way.emit(s.bull ? 'mega' : 'launch');
          }
        }
        if (mode === 'mega') {
          const q = clamp01(clock / j.tf), [x, yy] = arc(j, q);
          s.x = x; s.y = yy + F;
          const turn = smooth(clamp01((q - 0.08) / 0.78)) * (way.calm ? 0 : 1);
          s.tilt = 0; s.flip = -TAU * flips * turn; s.spin = s.bull ? TAU * turn : 0; // three flips and a twist
          if (q >= 1) { done = true; s.flip = 0; s.spin = 0; }
        }
        s.air = mode !== 'pad' && mode !== 'spring';
        lastU = Math.max(lastU, done ? 1 : Math.min(0.999, clamp01((s.x - dock.x) / (end.x - dock.x))));
        s.u = lastU;
        way.mount.update?.(t, 0, 0);
      },
      coach() {
        if (done || mode === 'mega' || mode === 'spring') return [];
        if (mode !== 'pad') return ['Hold to squash the spring', 'Let go on the gold', 0, ''];
        if (!charging) return ['Hold to squash the spring', 'Let go on the gold', 0, 'down'];
        const off = Math.abs(s.x + reach(th) - pads[k + 1].x);
        return off < BULL ? ['', 'Let go!', 1, 'big'] : ['Keep holding…', 'Let go on the gold', 0, 'down'];
      },
      // Holds from the moment it lands, and lets go a touch short of the middle of the gold.
      want() {
        if (mode !== 'pad' || clock < SET + 0.02) return 'up';
        return !charging || s.x + reach(th) < pads[k + 1].x - AIM ? 'down' : 'up';
      },
      view: { from: [-11, 3.6, 6.4], ahead: 5.2, z: 1.02 },
    };
  },
};
const clamp = (k, m) => Math.max(-m, Math.min(m, k));

/* ---------- the journey ---------- */

const _to = new THREE.Vector3(), _was = new THREE.Vector3(), UP = new THREE.Quaternion(), ZERO = new THREE.Vector3(), BLOBS = 64;
export function makeVoyage({ scene, from, to, x0, y0, rise = 0, seed, kind, calm = false, judged = true }) { // judged: false when it is only being shown (spectating), so no perfect ride
  const r = makeRng(hashString(`voyage/${seed}`));
  const v = BUILD[kind]();
  const root = v.root;
  const all = new THREE.Group();
  all.add(root);
  scene.add(all);

  const dock = new THREE.Vector3(x0 + v.dock[0], y0 + v.dock[1], 0);
  const x1 = x0 + LENGTH, y1 = y0 + rise; // where the next world's first ledge begins
  const end = new THREE.Vector3(x1 - 2.6, y1 + 2.5, 0);
  const geo = cornShape().mesh().geometry;
  const corn = [], hazards = [], owned = [geo], banks = [], events = [], pressed = [];
  const bird = { p: new THREE.Vector3(), q: new THREE.Quaternion(), pose: 'air', show: true, squash: 1 };
  const fox = { p: new THREE.Vector3(), q: new THREE.Quaternion(), pose: 'leap', show: true };
  const s = { u: 0, x: dock.x, y: dock.y, z: 0, tilt: 0, roll: 0, yaw: 0, spin: 0, twirl: 0, shudder: 0 };
  const o = new THREE.Object3D();
  let phaseName = 'dock';
  let clock = 0;

  // The weight of it. The ride dips when you land on it, leans into its turns, and rocks back after.
  const dip = spring(0, 11, 0.32), pull = spring(0, 8, 0.62), idle = spring(1, 7);
  const tilt = spring(0, 13, 0.55), roll = spring(0, 13, 0.5), yaw = spring(0, 14, 0.7);
  const nod = spring(0, 10, 0.42), sway = spring(0, 10, 0.42), puff = spring(1, 19, 0.38); // the bird on top, always a beat behind
  let back = 0;

  const way = {
    r, all, dock, end, corn, calm, mount: v, fox, fx: null, magnet: false, pulling: false,
    // It hits full speed in the middle, and eases off to drop you.
    x: (u) => lerp(dock.x, end.x, u - Math.sin(TAU * u) * 0.09),
    y: (u) => lerp(dock.y, end.y, u),
    speed: (u) => (end.x - dock.x) * (1 - Math.cos(TAU * u) * 0.565), // per whole ride
    slope: (y, u) => (y(u + 0.004) - y(u - 0.004)) / Math.max(0.1, way.x(u + 0.004) - way.x(u - 0.004)),
    /** Time as the ride feels it: gathers way from a standstill, instead of starting at full tilt. */
    pace: (dt) => dt * smooth(clamp01(clock / 0.5)),
    ease: (u) => smooth(clamp01(u / 0.08)) * smooth(clamp01((1 - u) / 0.12)), // no steering while docking
    dip: (k) => dip.kick(k),
    emit: (e) => events.push(e),
    /** Anything you have to react to. Tests check that you always see it in good time. */
    mind: (kind, x, y, z = 0) => hazards.push({ kind, x, y, z }),
    own: (g) => { owned.push(g); return g; },
    /** Hangs up a corn. A tied one can't be flown into: the game lets it go. */
    corn_(x, y, z = 0, u = 0, tied = false, seen = true) { // seen: false for one that only ever comes to you (nothing to aim at)
      const m = new THREE.Mesh(geo, paint);
      m.position.set(x, y + 0.6, z);
      m.scale.setScalar(2);
      all.add(m);
      let flying = false;
      // earned: won by your own play (flown into, or let go by the ride for something you did). The magnet's pull doesn't count.
      const c = { m, u, tied, slow: 0, got: false, earned: false, home: m.position.clone(), get fly() { return flying; }, set fly(on) { if (on && !way.pulling) c.earned = true; flying = on; } };
      corn.push(c);
      if (seen) way.mind('corn', x, y + 0.6, z);
      return c;
    },
    puffs(n, put, shape = SHAPES.blob, stuff = cloudStuff) {
      const bank = new THREE.InstancedMesh(shape, stuff, n);
      bank.frustumCulled = false;
      for (let k = 0; k < n; k++) { o.rotation.set(0, r.range(0, 3), 0); put(k, o); o.updateMatrix(); bank.setMatrixAt(k, o.matrix); }
      all.add(bank);
      banks.push(bank);
      return bank;
    },
  };
  const game = GAMES[kind](way, s);
  const yAt = game.y ?? way.y;

  // Islands of the old world, a bank of cloud, then islands of the new one. Built a piece
  // at a time while the ride waits, so landing on the last ledge doesn't stutter.
  const scenery = [];
  const jobs = [from, to].map((biome, half) => () => {
    const b = new Builder();
    for (let k = 0; k < 9; k++) {
      const u = half * 0.5 + 0.11 + k * 0.038, side = k % 2 ? 1 : -1;
      const low = biome.scene === 'sea';
      islet(b, r, biome, way.x(u) + r.range(-1, 1), low ? y0 - 2.5 : yAt(u) - r.range(1.5, 6), side * r.range(7.5, 14), r.range(1.1, 2.5));
    }
    if (game.arches) arch(b, r, biome, way.x(game.arches[half]), yAt(game.arches[half]));
    const m = b.mesh();
    all.add(m);
    scenery.push(m);
  });
  let rest = 0;

  // The next world's landmark, far behind its first ledge. It rises out of the clouds as they part.
  const mark = makeLandmark(to), MARK = { x: x1 + 12, y: y1 - 5, z: -9 }, rising = spring(0, 2.4, 0.5);
  mark.group.position.set(MARK.x, MARK.y - 22, MARK.z);
  mark.group.rotation.y = 0.5;
  all.add(mark.group);
  function raise(dt, t) {
    const up = rising.to(wall.on && phaseName !== 'leave' ? 1 : 0, dt, phaseName === 'leave' ? 1.6 : 2.4);
    mark.group.position.y = MARK.y - 22 * (1 - up);
    mark.update(dt, t, Math.max(0, up));
  }

  /*
   * The cloud bank hides the next world, then draws back like curtains well before you reach it, so you
   * always see what is coming. Filmed from the front it does the opposite: it billows up behind you.
   */
  const wall = { x: (game.x ?? way.x)(game.wall ?? WALL), y: game.middle?.y ?? yAt(game.wall ?? WALL), z: game.middle?.z ?? 0, k: 0, since: 0, on: false, done: false };
  const blobs = Array.from({ length: BLOBS }, () => { const y = r.range(-9, 9), z = r.range(-10, 10); return { x: r.range(-2.5, 4), a: Math.atan2(y, z), r: Math.hypot(y, z), size: r.range(1.5, 3.2), turn: r.range(0, 3) }; });
  wall.bank = way.puffs(BLOBS, () => {});
  function curtain(dt, speed) {
    if (wall.done) return;
    const left = wall.x - s.x; // how far off it is
    if (!wall.on && left < (game.front ? speed * 0.2 : Math.max(9, speed * (game.early ?? 1.15)))) { wall.on = true; events.push('world'); }
    if (wall.on) wall.k = Math.min(1, wall.k + dt / (game.front ? 0.9 : 0.62));
    else if (wall.drawn) return;
    wall.drawn = true;
    const k = smooth(wall.k), behind = game.front ? clamp01((wall.k - 0.3) / 0.7) : 0, past = game.front ? 1 : clamp01(1 + (left - 1) / 6);
    for (let n = 0; n < BLOBS; n++) {
      const b = blobs[n], open = game.front ? 0 : k, out = lerp(b.r, (game.room ?? 6) + b.r * 0.45 + b.size * 0.45, open), a = b.a + open * 0.5; // big ones go farther, so none hangs into the gap
      const size = game.front ? smooth(behind) : lerp(1, 0.68, open) * past;
      o.position.set(wall.x + b.x - (game.front ? 7 : 0), wall.y + open * 1.4 + Math.sin(a) * out, wall.z + Math.cos(a) * out);
      o.rotation.set(0, b.turn, 0);
      o.scale.setScalar(Math.max(0.0001, b.size * size));
      o.updateMatrix();
      wall.bank.setMatrixAt(n, o.matrix);
    }
    wall.bank.instanceMatrix.needsUpdate = true;
    wall.bank.visible = game.front ? wall.k > 0.3 : past > 0;
    if (game.front ? wall.k >= 1 : !past) wall.done = true;
  }

  let go = 0;
  let got = 0;
  let from0 = null, fox0 = null, foxV = null, aboard = false, grip = 0;
  let away = null;
  /*
   * A perfect ride: every corn won by your own play (the phoenix: every corn shaken out of the fox). It shakes the
   * fox off for a few ledges. `lost` goes up the moment it can't happen any more, so the counter can grey out.
   */
  const perfect = { have: 0, lost: false, done: false };
  function judge() {
    if (perfect.done || !judged) return;
    perfect.have = corn.filter((c) => c.earned).length;
    if (perfect.lost) return; // and it stays lost
    if (kind === 'phoenix' ? s.dropped : perfect.have >= CORN) { perfect.done = true; s.dropped = true; events.push('perfect'); return; }
    perfect.lost = kind === 'phoenix' ? s.u > 0.87 : !!game.spoiled?.() || corn.some((c) => !c.earned && !(c.tied && game.spoiled) && ((!c.m.visible && !c.fly && !c.got) || c.home.x < s.x - 3.2));
    if (perfect.lost) events.push('imperfect');
  }
  /** Shaken loose: it hops off the back and tumbles away below. */
  function shed(dt, t) {
    foxV ??= new THREE.Vector3((game.still ? 0 : Math.max(0, drift.x)) - 3, kind === 'phoenix' ? 6 : 4.5, 2.5);
    foxV.y -= (kind === 'phoenix' ? 22 : 28) * dt; // a perfect ride ends soon after: it has to be seen to fall
    fox.p.addScaledVector(foxV, dt);
    fox.q.setFromEuler(e.set(t * 5, 0, t * -9)); fox.pose = 'flop';
    fox.show = !self.noFox && fox.p.y > s.y - 14;
  }
  const seat = new THREE.Vector3(), tail = new THREE.Vector3(), drift = new THREE.Vector3(), rootDrift = new THREE.Vector3(), rootWas = new THREE.Vector3();
  const e = new THREE.Euler(), lean = new THREE.Quaternion();

  /** Puts the ride where the game says, with everything its springs have to add. */
  function hang(dt, t) {
    const at = v.stays ? dock : s, calmly = idle.to(phaseName === 'dock' ? 1 : 0, dt);
    rootWas.copy(root.position);
    root.position.set(at.x + (v.stays ? 0 : pull.to(back, dt)) + (v.shiver && phaseName !== 'dock' ? Math.sin(t * 80) * v.shiver * 0.5 * go : 0), at.y + dip.to(0, dt) + Math.sin(t * 2.1) * 0.13 * calmly, at.z);
    if (dt) rootDrift.subVectors(root.position, rootWas).divideScalar(dt);
    if (!v.stays) root.rotation.set(roll.to(s.roll, dt) + s.spin + s.shudder + Math.sin(t * 2) * 0.045, yaw.to(s.yaw, dt) + s.twirl, tilt.to(s.tilt, dt) + (s.flip ?? 0) + Math.sin(t * 1.7) * 0.03 * calmly, 'YZX');
    root.updateMatrixWorld(true);
    seat.set(...v.seat); root.localToWorld(seat);
    tail.set(...v.tail); root.localToWorld(tail);
  }
  /** Sits the bird on the ride. It leans a little late, like anybody standing on something that moves. */
  function perch(dt) {
    bird.p.copy(seat);
    if (s.pop) bird.p.add(s.pop); // thrown up out of the seat, or out to the side
    nod.to(tilt.x, dt); sway.to(roll.x, dt);
    bird.q.copy(root.quaternion).multiply(lean.setFromEuler(e.set(clamp(sway.x - roll.x, 0.4), 0, clamp(nod.x - tilt.x, 0.4), 'XYZ')));
  }
  /** The fox hangs on by its teeth. It swings down from where it landed, rather than snapping there. */
  function dangle(dt, t) {
    grip = Math.min(1, grip + dt * 3.2);
    const k = smooth(grip);
    fox.p.copy(tail); fox.p.y -= (kind === 'phoenix' ? 0.25 : 0.75) * k;
    fox.q.setFromEuler(e.set((roll.x + s.spin + Math.sin(t * 6) * 0.2 + (s.jolt ?? 0) * 1.1) * k, 0, tilt.x + (1.05 + Math.sin(t * 9) * 0.22 + Math.abs(s.jolt ?? 0) * 0.5) * k, 'XYZ'));
    fox.pose = 'leap';
  }
  root.position.copy(dock);
  v.update(0, 0, 0);
  curtain(0, 0);

  const self = {
    kind, root, bird, fox, x1, y1, corn, hazards, scenery, drift, wall, landmark: mark, name: to.name, tip: RIDES[kind].tip, ride: RIDES[kind].name,
    label: `${RIDES[kind].verb} ${['Meadow', 'Canyon', 'High Seas'].includes(to.name) ? 'the ' : ''}${to.name}`,
    noFox: false, // it was knocked off before you left
    get phase() { return phaseName; },
    get u() { return s.u; },
    get got() { return got; },
    get chain() { return s.chain ?? 0; },
    get foxOff() { return !!s.dropped; },
    /** How fast the fox is falling, once it has been shaken off, so it can carry on falling after you land. */
    get foxFall() { return foxV; },
    /** How the perfect ride is going: have (of `of`), what it counts, and whether it is still on. */
    get perfect() { const f = game.feat; return { have: f ? f.have() : perfect.have, of: f ? f.of : CORN, word: f?.word ?? '', lost: perfect.lost, done: perfect.done }; },
    get speed() { return phaseName === 'ride' ? (game.still ? 0 : 1 - Math.cos(TAU * clamp01(s.u)) * 0.56) : 0; },
    /** How it is filmed. The camera starts to swing round as you land on the ride, and back before it drops you. */
    get view() { return (phaseName === 'ride' && s.u < (game.front ?? 0.92)) || (phaseName === 'board' && aboard) ? game.view : null; },
    /** 0 to 1 and back, as the new world opens up. */
    get reveal() { return wall.on ? Math.sin(Math.PI * clamp01(wall.since / 1.5)) : 0; },
    coach: (held) => (phaseName === 'ride' && s.u < 0.88 ? game.coach(held) : []),
    want: () => (phaseName === 'ride' ? game.want() : 'up'),
    set magnet(on) { way.magnet = on; },
    /** What a press sets off (a boost, a swap, a bag let go) is kept for the next frame's events, so it isn't lost. */
    press() { if (phaseName !== 'ride') return; const n = events.length; game.press?.(); pressed.push(...events.splice(n)); },
    begin(b, f) { while (jobs.length) jobs.shift()(); phaseName = 'board'; clock = 0; from0 = b.clone(); fox0 = f.clone(); bird.p.copy(b); },
    /** It banks away to the left and out of sight, so nothing hangs over the lane you have to read. */
    leave() { phaseName = 'leave'; clock = 0; away = rootDrift.clone(); back = 0; dip.kick(-3); wall.done = true; wall.bank.visible = false; },

    /** Moves everything on a frame. Returns what happened, as a list of names. */
    update(dt, t, held, fx) {
      events.length = 0;
      events.push(...pressed.splice(0));
      way.fx = fx;
      clock += dt;
      if (wall.on) wall.since += dt;
      raise(dt, t);
      for (const c of corn) if (!c.got) c.m.rotation.y = t * 3 + c.m.position.x * 0.5;
      if (phaseName === 'dock') {
        hang(dt, t);
        v.update(t, 0, dt);
        if (jobs.length && ++rest % 5 === 0) jobs.shift()();
        return events;
      }
      _was.copy(bird.p);
      if (phaseName === 'board') {
        const { crouch, fly, off } = BOARD;
        const n = clamp01((clock - crouch) / fly), k = (n < 0.2 ? n * n * 2.5 : n - 0.1) / 0.9; // pushes off, then sails
        go = clamp01(clock / off) * 0.35;
        v.update(t, go, dt);
        hang(dt, t);
        bird.squash = puff.to(clock < crouch ? 0.68 : k < 1 ? 1.12 : 1, dt);
        if (k < 1) { // down, up and over
          bird.p.lerpVectors(from0, seat, k); bird.p.y += 4 * k * (1 - k) * 1.75;
          bird.q.setFromEuler(e.set(0, 0, v.stays ? -TAU * smooth(k) : clock < crouch ? 0.16 : (0.5 - k) * 0.7));
          if (!v.stays) bird.q.slerp(root.quaternion, k * k);
          bird.pose = clock < crouch ? 'idle' : 'air';
        } else {
          if (!aboard) {
            aboard = true;
            dip.kick(v.stays ? -1.5 : -4.6); tilt.kick(1.6); puff.kick(-9); // it sinks under you, then winds up to go
            back = v.stays ? 0 : -0.5;
            if (v.stays) v.fire();
            events.push('aboard');
          }
          if (v.open) { bird.p.set(s.x, s.y, s.z); bird.q.setFromEuler(e.set(0, s.yaw, s.tilt, 'YZX')); bird.pose = 'ride'; } // sat in the pouch, in sight
          else if (v.stays) { bird.show = false; bird.p.lerpVectors(seat, _to.set(dock.x, dock.y + 1.1, 0), smooth(clamp01((clock - crouch - fly) / (off - crouch - fly)))); }
          else { perch(dt); bird.pose = 'ride'; }
        }
        const kf = clamp01((clock - crouch - 0.12) / 0.5); // and the fox right after you
        if (kf < 1) {
          fox.p.lerpVectors(fox0, tail, kf); fox.p.y += 4 * kf * (1 - kf) * 1.95;
          fox.q.identity(); fox.pose = 'leap';
        } else {
          if (!grip) { dip.kick(-1.8); tilt.kick(1.1); }
          dangle(dt, t);
        }
        fox.show = !self.noFox && !(v.stays && !v.open && kf >= 1);
        if (dt) drift.subVectors(bird.p, _was).divideScalar(dt);
        if (clock > off) {
          phaseName = 'ride';
          clock = back = 0;
          if (v.stays) { if (!v.open) events.push('fuse'); }
          else { events.push('go'); tilt.kick(1.4); puff.kick(3); }
          if (kind === 'whale') fx?.splash(dock.x, dock.y + 0.4, 4, 34);
        }
        return events;
      }
      if (phaseName === 'leave') {
        away.x += (8 - away.x) * Math.min(1, dt * 2); away.y += (1.5 - away.y) * Math.min(1, dt * 3); away.z -= (14 + clock * 60) * dt;
        s.x += away.x * dt; s.y += away.y * dt; s.z += away.z * dt;
        s.roll = -0.95; s.yaw = 0.6; s.tilt = 0.12; s.shudder = 0;
        if (!v.stays && clock < 1.6) { hang(dt, t); v.update(t, 1, dt); if (clock < 0.7) self.trail(fx, dt, t); } else root.visible = false;
        return events;
      }

      /* riding */
      const before = s.u;
      go = Math.min(1, 0.4 + clock * 1.2);
      game.step(dt, held, t);
      bird.squash = puff.to(s.squash ?? 1, dt);
      if (v.stays) { // the bird is the cannonball
        hang(dt, t);
        bird.show = !s.hide;
        bird.p.set(s.x, s.y, s.z);
        bird.q.setFromEuler(e.set(s.spin, s.yaw, s.tilt, 'YZX'));
        bird.pose = s.pose ?? 'fly';
        fox.show = !s.hide && !self.noFox;
        if (s.dropped) shed(dt, t);
        else if (s.fox) { fox.p.copy(s.fox); fox.q.setFromEuler(e.set(0, 0, s.foxSpin ?? 0)); } // the game says where it hangs on
        else { fox.p.set(s.x - 2.5, s.y - 0.2 + Math.sin(t * 5) * 0.4, s.z + Math.sin(t * 3) * 0.7); fox.q.setFromEuler(e.set(0, 0, t * -6)); }
        if (!s.dropped) fox.pose = 'leap';
      } else {
        v.update(t, go + (s.boost ?? 0), dt);
        hang(dt, t);
        perch(dt);
        game.after?.(dt, t);
        bird.pose = s.air ? 'air' : 'ride';
        if (s.dropped) shed(dt, t); // shaken loose
        else { fox.show = !self.noFox; dangle(dt, t); }
      }
      if (dt && s.u < 1) drift.subVectors(bird.p, _was).divideScalar(dt);
      curtain(dt, Math.max(0, drift.x));
      self.trail(fx, dt, t);
      for (const c of corn) { // flying through where it hung is yours, even if the magnet took it on ahead
        if (c.earned || c.tied) continue;
        const p = c.home, o = s.pop ?? ZERO;
        if (Math.abs(p.x - s.x - o.x - 0.3) <= 1.25 && Math.abs(p.y - s.y - o.y - 0.6) <= 1.1 && Math.abs(p.z - s.z - o.z) <= 1.1) c.earned = true;
      }
      for (const c of corn) {
        if (c.got) continue;
        const p = c.m.position, o = s.pop ?? ZERO, dx = p.x - s.x - o.x - 0.3, dy = p.y - s.y - o.y - 0.6, dz = p.z - s.z - o.z;
        if (way.magnet && dx < 5 && kind !== 'phoenix' && !c.fly) { way.pulling = true; c.fly = true; way.pulling = false; }
        if (c.fly) {
          c.slow = Math.min(1, c.slow + dt * 3);
          p.x += (way.speed(s.u) / game.seconds) * dt * (game.still ? 0 : 1); // keep up while it flies in
          p.lerp(_to.set(s.x + 0.3, s.y + 0.9, s.z), 1 - Math.exp(-(kind === 'phoenix' ? 9 * c.slow : 13) * dt));
          c.flyT = (c.flyT ?? 0) + dt; // the ride's own drift can hold it just out of reach while you wait (the cannons): it always arrives
          if (p.distanceTo(_to) > 1.1 && c.flyT < 0.8) continue;
        } else if (c.tied || Math.abs(dx) > 1.25 || Math.abs(dy) > 1.1 || Math.abs(dz) > 1.1) continue;
        c.got = true;
        c.m.visible = false;
        got++;
        self.last = p;
        events.push('corn');
      }
      judge();
      const crossed = (k) => before < k && s.u >= k;
      if (way.magnet && crossed(game.tally ?? 0.89)) for (const c of corn) if (!c.got) { c.got = true; c.m.visible = false; got++; events.push('corn'); } // the magnet promises every corn, even one still on its way
      if (crossed(game.tally ?? 0.89)) events.push('tally'); // some rides land their last corn late
      if (s.u >= 1) events.push('arrive');
      return events;
    },

    trail(fx, dt, t) {
      if (!fx || Math.random() > dt * 60) return;
      const p = v.stays ? bird.p : root.position;
      const [x, y, z] = [p.x, p.y, p.z];
      if (kind === 'plane') for (const q of [-2, 2]) fx.trail(x - 0.4, y + 0.9, z + q, '#ffffff', 0.1, 0.8, 0.03);
      if (kind === 'cannon' && phaseName === 'ride') {
        if (s.hide) fx.trail(x - 0.75, y + 0.1, z, Math.random() < 0.5 ? '#ffe066' : '#ff7a1c', 0.09, 0.3, 0.1);
        else { fx.flame(x - 0.7, y - 0.2, z); fx.trail(x - 1, y + 0.2, z, '#ffffff', 0.26, 0.6, 0.15); }
      }
      if (kind === 'whale') { if (Math.random() < 0.3) fx.trail(x + 1.4, y + 1.7, z, Math.random() < 0.5 ? '#ffffff' : '#8fd3ff', 0.15, 0.7, 0.3); fx.trail(x - 3.2, y - 0.1, z, '#8fd3ff', 0.13, 0.5, 0.5); }
      if (kind === 'dragon') fx.feathers(x - 3, y + 0.2, z, 1, Math.random() < 0.6 ? '#ff9ec4' : '#ffcf1f');
      if (kind === 'rocket') { fx.flame(x - 2.3, y - 0.5, z); fx.trail(x - 3, y, z, Math.random() < 0.5 ? '#ffffff' : (s.boost ?? 0) > 0.5 ? GOLD : '#cfd6e2', 0.22, 0.6, 0.2); }
      if (kind === 'comet') { fx.trail(x - 2, y, z, ['#ffffff', '#ffe066', '#9fe6ff'][Math.floor(Math.random() * 3)], 0.14, 0.9, 0.7); }
      if (kind === 'coaster') { if (s.brake) for (const q of [-0.5, 0.5]) fx.trail(x - 0.6, y + 0.05, z + q, Math.random() < 0.5 ? '#ffe066' : '#ff9d2e', 0.07, 0.25, 0.3); else if ((s.boost ?? 0) > 0.3) fx.trail(x - 1.2, y + 0.5, z, '#ffffff', 0.12, 0.4, 0.2); }
      if (kind === 'sling' && phaseName === 'ride' && !game.still) fx.trail(x - 0.5, y + 0.2, z, ['#ffffff', '#ffe066', '#ff9ec4'][Math.floor(Math.random() * 3)], 0.13, 0.5, 0.15);
      if (kind === 'swing' && s.air) fx.trail(x - 0.3, y + 0.4, z, Math.random() < 0.5 ? '#ffffff' : '#ffe9a3', 0.1, 0.5, 0.2);
      if (kind === 'snowboard' && phaseName === 'ride') { if (!s.air) fx.trail(x - 1.1, y + 0.1, z + (Math.random() - 0.5) * 0.8, Math.random() < 0.6 ? '#ffffff' : '#dcecff', 0.2, 0.5, 0.45); else if (Math.random() < 0.4) fx.trail(x, y + 0.4, z, '#ffffff', 0.1, 0.4, 0.3); }
      if (kind === 'trampoline' && phaseName === 'ride' && (game.high ?? 0) >= 3 && bird.pose === 'air') fx.trail(x - 0.3, y + 0.5, z, Math.random() < 0.5 ? GOLD : '#ffffff', 0.12, 0.5, 0.25);
      if (kind === 'hotair' && phaseName === 'ride' && Math.random() < 0.25) fx.trail(x, y + 4.6, z, '#ffffff', 0.12, 0.8, 0.3);
      if (kind === 'raft' && phaseName === 'ride') fx.trail(x - 1.2, y + 0.05, z + (Math.random() - 0.5) * 1.6, '#ffffff', 0.16, 0.5, 0.3); // a wake
      if (kind === 'bubble' && phaseName === 'ride' && Math.random() < 0.3) fx.trail(x + (Math.random() - 0.5) * 1.5, y + 0.6, z, '#e6f7ff', 0.08, 0.9, 0.8);
      if (kind === 'pogo' && phaseName === 'ride' && bird.pose === 'air' && Math.random() < 0.5) fx.trail(x, y, z, Math.random() < 0.5 ? GOLD : '#ffffff', 0.1, 0.4, 0.2);
      if (kind === 'phoenix') { fx.flame(x - 1.8, y - 0.5, z); fx.trail(x - 0.3, y, z + (Math.random() < 0.5 ? -2 : 2), Math.random() < 0.5 ? '#ff4a1c' : '#ffb01f', 0.15, 0.6, 0.3); }
    },

    dispose() {
      all.removeFromParent();
      const shared = new Set([...Object.values(SHAPES), ...owned]);
      all.traverse((m) => { if (m.geometry && !shared.has(m.geometry)) m.geometry.dispose(); });
      owned.forEach((g) => g.dispose());
      banks.forEach((b) => b.dispose());
    },
  };
  return self;
}
