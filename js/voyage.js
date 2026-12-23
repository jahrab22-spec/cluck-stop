// The rides between worlds. The last ledge of a world has something waiting beyond its plank:
// land, hop on, and off you go. Every ride plays by its own one-button rules (see GAMES), and
// both the ride and the world it takes you to are shuffled for each run.
import { THREE, Builder, SHAPES, paint } from './gfx.js';
import { islet, arch, cornShape, WORLD } from './world.js';
import { BUILD } from './mounts.js';
import { hashString, makeRng } from './rng.js';

export const CORN = 10;
const LENGTH = 88; // from one world to the next
const BOARD = 0.62;
const TAU = Math.PI * 2;
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
const GOLD = '#ffcf1f';

export const RIDES = {
  plane: { verb: 'Fly to', tip: 'Fly up and down to grab the corn' },
  cannon: { verb: 'Blast off to', tip: 'Tap to fire when it lines up' },
  whale: { verb: 'Ride the whale to', tip: 'Hold to dive, let go to leap' },
  dragon: { verb: 'Ride the dragon to', tip: 'Tap to swap sides. Mind the storms' },
  rocket: { verb: 'Rocket to', tip: 'Tap as you pass through each ring' },
  comet: { verb: 'Surf the star to', tip: 'Jump the meteors' },
  phoenix: { verb: 'Ride the phoenix to', tip: 'It has your corn! Tap fast to shake it off' },
};
export const KINDS = Object.keys(RIDES);

/** Which ride waits before ledge i. All seven come round before any repeats, in an order set by the seed. */
export function rideFor(seed, i) {
  const n = Math.floor(i / WORLD) - 1, r = makeRng(hashString(`rides/${seed}/${Math.floor(n / KINDS.length)}`));
  const left = [...KINDS], order = [];
  while (left.length) order.push(...left.splice(r.int(0, left.length - 1), 1));
  return order[n % KINDS.length];
}

export const cloudStuff = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.16 });
const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });

/*
 * How each ride plays. A game gets the route (`way`) and a rider `s` to move:
 *   s.u  how far along, 0 to 1     s.x s.y s.z  where it is     s.tilt s.roll s.yaw  which way up
 * and returns:
 *   step(dt, held, t)  move the rider        press()   a finger went down
 *   coach(held)        what the finger at the bottom of the screen says
 *   want()             'down', 'up' or 'tap': what a perfect player would do now (for the autopilot)
 *   view               camera: from where, how far ahead it looks, how close, how wide
 */
const GAMES = {
  /** Hold to climb, let go to dip. */
  plane(way, s) {
    const { r, corn } = way, ARCHES = [0.24, 0.7];
    const y = (u) => way.y(u) + Math.sin(Math.PI * u) * 5 + Math.sin(TAU * 1.5 * u) * 1.1;
    const phase = r.range(0, TAU), step = r.range(0.85, 1.15) * r.pick([-1, 1]);
    for (let k = 0; k < CORN; k++) { const u = 0.17 + (0.68 * k) / (CORN - 1); way.corn_(way.x(u), y(u) + Math.sin(phase + k * step) * 1.6, 0, u); }
    let off = 0, v = 0;
    return {
      seconds: 5.6, y, arches: ARCHES,
      step(dt, held) {
        s.u = Math.min(1, s.u + dt / 5.6);
        v += ((held ? 30 : -24) - v * 3.1) * dt;
        off += v * dt;
        if (off > 2.3) { off = 2.3; v = Math.min(0, v); }
        if (off < -2.3) { off = -2.3; v = Math.max(0, v); }
        const ease = way.ease(s.u);
        s.x = way.x(s.u); s.y = y(s.u) + off * ease;
        s.tilt = Math.atan(way.slope(y, s.u)) * 0.8 + v * 0.045 * ease;
        s.roll = way.calm ? 0 : TAU * smooth(clamp01((s.u - 0.56) / 0.13));
        if (s.u > 0.56 && !s.rolled) { s.rolled = true; way.emit('roll'); }
      },
      coach: (held) => ['Hold: fly up', 'Let go: dip', held ? 0 : 1, held ? 'down' : ''],
      want() { const c = corn.find((k) => k.u > s.u + 0.012); return c && c.m.position.y - 0.6 - y(c.u) - off > 0 ? 'down' : 'up'; },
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
    let k = 0, clock = 0, flying = false, miss = 0, tap = false, lined = false;
    const err = () => 0.62 * Math.sin(guns[k].phase + clock * guns[k].w);
    return {
      seconds: 9, loose: true,
      press() { tap = true; },
      step(dt, held, t) {
        clock += dt;
        if (!flying) {
          const g = guns[k], e = err(), on = Math.abs(e) < HIT;
          g.g.root.rotation.y = -(g.face + e);
          if (on && !lined) way.emit('line');
          lined = on;
          s.hide = true;
          s.x = stops[k].x; s.y = stops[k].y; s.z = stops[k].z;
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
            s.hide = false;
            way.emit(k ? 'shot' : 'go');
            if (on) way.emit('bull');
            way.fx?.puff(s.x + 1.5, s.y + 1.2, s.z, 20, '#ffffff', 2.2);
          }
          tap = false;
        } else {
          const len = stops[k + 1].x - stops[k].x, q = clamp01(clock / (0.5 + len * 0.013));
          spot(k, q, miss, at);
          s.x = at.x; s.y = at.y + 1.1 * (1 - q); s.z = at.z;
          s.tilt = Math.cos(q * Math.PI) * 0.5;
          s.roll = way.calm ? 0 : TAU * smooth(q) * (k % 2 ? 1 : -1);
          s.yaw = -guns[k].face * (1 - q);
          if (q >= 1) { k++; flying = false; clock = 0; tap = false; if (k < 4) { way.emit('load'); guns[k].g.fire(); } }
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
    const { r } = way, T = 6.3, DEEP = -2.8, leaps = [1.75, 3.6, 5.2];
    const y = (u) => way.y(u);
    // Corn hangs along the leap you would make by letting go at the right moment.
    leaps.forEach((mid, k) => { for (const d of k === 1 ? [-0.27, -0.09, 0.09, 0.27] : [-0.2, 0, 0.2]) { const u = (mid + d) / T; way.corn_(way.x(u), y(u) + 2.15 - 13 * d * d, 0, u); } });
    // The surface: a see-through river in the sky with foam along its banks.
    const river = new Builder();
    for (let k = 0; k < 40; k++) { const a = -0.02 + k / 40 * 0.99, b = a + 0.99 / 40; river.quad([way.x(a), y(a) + 0.35, 4], [way.x(b), y(b) + 0.35, 4], [way.x(b), y(b) + 0.35, -4], [way.x(a), y(a) + 0.35, -4], k % 2 ? '#8fdcff' : '#a9e6ff'); }
    const water = river.mesh({ cast: false, receive: false, material: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false }) });
    water.renderOrder = 2;
    way.all.add(water);
    way.puffs(84, (k, o) => { const u = k / 84; const near = k % 2; o.position.set(way.x(u) + r.range(-0.8, 0.8), y(u) + (near ? -0.25 : r.range(-0.1, 0.4)), near ? r.range(4.2, 5.4) : -r.range(3.7, 5)); o.scale.set(r.range(0.9, 1.6), near ? r.range(0.3, 0.45) : r.range(0.5, 0.9), r.range(0.6, 1)); });
    let h = 0, v = 0, time = 0, wet = true;
    return {
      seconds: T, y,
      step(dt, held) {
        time += dt;
        s.u = Math.min(1, time / T);
        const ease = way.ease(s.u);
        for (let n = 0; n < 2; n++) { // small steps, so every leap is the same height on every phone
          const d = dt / 2;
          v += (h < 0 ? (held ? -34 : 32) - v * 0.9 : held ? -48 : -30) * d;
          h += v * d;
          if (h < DEEP) { h = DEEP; v = Math.max(0, v); }
        }
        if (wet && h > 0.25) { wet = false; if (v > 5) way.emit('breach'); }
        else if (!wet && h < 0) { wet = true; if (v < -5) way.emit('plunge'); else v *= 0.5; }
        s.x = way.x(s.u); s.y = y(s.u) + h * ease;
        s.tilt = Math.atan2(v, 19) * ease * 1.1;
      },
      coach: (held) => ['Hold: dive', 'Let go: leap', held ? 0 : 1, held ? 'down' : ''],
      want() { const next = leaps.find((l) => l > time + 0.8); return next && next - time < 1.55 ? 'down' : 'up'; },
      view: { from: [-10, 4.2, 6], ahead: 3, z: 0.86 },
    };
  },

  /** Two lanes. Tap to swing across, and stay out of the storms. */
  dragon(way, s) {
    const { r } = way, Z = 1.8, T = 5.9;
    const y = (u) => way.y(u) + Math.sin(Math.PI * u) * 3.6 + Math.sin(TAU * 1.5 * u) * 0.6;
    let lane = r.pick([-1, 1]);
    const start = -lane, rows = [];
    [0.16, 0.29, 0.42, 0.57, 0.7, 0.83].forEach((u, k) => {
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
    }
    way.all.add(gates.mesh());
    let want = start, stun = 0;
    const past = [];
    s.z = 0;
    way.mount.sway = (k) => { // each part of the body is where the head was
      const x = s.x + 0.55 - k * 0.68;
      const p = past.find((q) => q.x <= x) ?? past[past.length - 1];
      return p ? p.z - s.z : 0;
    };
    return {
      seconds: T, y,
      press() { want = -want; way.emit('swap'); },
      step(dt, held, t) {
        stun = Math.max(0, stun - dt);
        s.u = Math.min(1, s.u + (dt / T) * (stun ? 0.55 : 1));
        const to = s.u > 0.9 ? 0 : want * Z * clamp01(s.u / 0.05);
        const dz = (to - s.z) * (1 - Math.exp(-10.5 * dt));
        s.z += dz;
        s.x = way.x(s.u); s.y = y(s.u);
        s.tilt = Math.atan(way.slope(y, s.u)) * 0.8;
        s.yaw = -clamp((to - s.z) * 0.28, 0.5); s.roll = clamp((to - s.z) * 0.3, 0.6) + (stun ? Math.sin(t * 60) * 0.2 : 0);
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
    const rings = [0.2, 0.33, 0.44, 0.63, 0.8].map((u) => {
      const p = new THREE.Vector3(x(u), y(u) + 0.35, 0), hoop = new THREE.Mesh(torus, glow('#ffffff')), cue = new THREE.Mesh(torus, glow(GOLD, 0.85));
      for (const m of [hoop, cue]) { m.position.copy(p); way.all.add(m); }
      const own = [-0.75, 0.75].map((z) => way.corn_(p.x, p.y - 0.6, z, u, true));
      return { u, x: p.x, hoop, cue, own, state: '' };
    });
    let boost = 0, chain = 0, spin = 0;
    return {
      seconds: 5, y, x,
      press() {
        const q = rings.find((k) => !k.state && k.x > s.x - NEAR);
        if (!q || q.x - s.x > 11) return;
        if (q.x - s.x > NEAR) { q.state = 'miss'; chain = 0; way.emit('fizzle'); return; } // too soon, and that one's gone
        q.state = 'hit';
        for (const c of q.own) c.fly = true;
        boost = Math.min(1.5, boost + 0.62);
        s.chain = ++chain;
        spin = 1;
        way.emit('boost');
        way.fx?.ring(q.x, s.y, 18, GOLD, 1.3);
      },
      step(dt) {
        boost *= Math.exp(-0.75 * dt);
        s.u = Math.min(1, s.u + (dt / 6.6) * (1 + (s.u > 0.86 ? boost * 0.4 : boost)));
        s.boost = boost;
        s.x = x(s.u); s.y = y(s.u);
        s.tilt = Math.atan((y(s.u + 0.004) - y(s.u - 0.004)) / (x(s.u + 0.004) - x(s.u - 0.004))) * 0.8;
        spin = Math.max(0, spin - dt * 1.9);
        s.roll = way.calm ? 0 : TAU * smooth(spin) * (chain % 2 ? 1 : -1);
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
      coach: () => (rings.some((q) => !q.state && Math.abs(q.x - s.x) < NEAR) ? ['Now!', '', 0, 'tap big'] : ['Tap inside each ring', '', 0, '']),
      want: () => (rings.some((q) => !q.state && Math.abs(q.x - s.x) < 0.9) ? 'tap' : 'up'),
      get view() { return { from: [-12, 2.5, 1.1], ahead: 4.2, z: 0.66, lens: 38 + boost * 13 }; },
    };
  },

  /** Surfing a rainbow with meteors in the way. Tap to hop, hold to leap. */
  comet(way, s) {
    const { r } = way, T = 6;
    const y = (u) => way.y(u) + Math.sin(Math.PI * u) * 4 + Math.sin(TAU * 2.5 * u) * 0.8;
    const rail = new Builder(), bands = ['#ff4b5e', '#ff9d2e', '#ffe14a', '#5fd35a', '#3fa9ff', '#a06bff'];
    for (let k = 0; k < 72; k++) {
      const a = 0.012 + (k / 72) * 0.95, b = a + 0.95 / 72;
      bands.forEach((c, n) => { const z0 = 1.2 - n * 0.4, z1 = z0 - 0.4; rail.quad([way.x(a), y(a) - 0.32, z0], [way.x(b), y(b) - 0.32, z0], [way.x(b), y(b) - 0.32, z1], [way.x(a), y(a) - 0.32, z1], c); });
    }
    way.all.add(rail.mesh({ cast: false, receive: false, material: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }) }));
    const rocks = [0.165, 0.3, 0.435, 0.61, 0.775].map((u, k) => {
      const tall = k === 2 || k === 4 || (k === 3 && r.chance(0.4)), size = tall ? 1.15 : 0.68;
      const b = new Builder().add('blob', '#6b4a5e', [0, 0, 0], [size, size * 1.1, size], [r.range(0, 3), r.range(0, 3), 0]).add('blob', '#ff7a2e', [size * 0.35, size * 0.3, size * 0.3], size * 0.62).add('blob', '#ffd04a', [size * 0.2, -size * 0.35, -size * 0.5], size * 0.45);
      const m = b.mesh();
      m.position.set(way.x(u), y(u) + size * 0.75 - 0.3, 0);
      way.all.add(m);
      const own = [-0.9, 0.9].map((d) => way.corn_(way.x(u) + d, y(u) + (tall ? 2.5 : 1.75), 0, u));
      return { u, m, own, tall, high: tall ? 1.75 : 0.85, wide: size * 0.75, hit: false };
    });
    let j = 0, v = 0, buffer = 0, stun = 0, spin = 0;
    return {
      seconds: T, y,
      press() { buffer = 0.13; },
      step(dt, held, t) {
        stun = Math.max(0, stun - dt); buffer = Math.max(0, buffer - dt);
        s.u = Math.min(1, s.u + (dt / T) * (stun ? 0.6 : 1));
        if (buffer && j <= 0.02) { v = 10.6; buffer = 0; spin = way.calm ? 0 : 1; way.emit('jump'); }
        if (j > 0 || v > 0) {
          for (let n = 0; n < 2; n++) { v -= (held && v > 0 ? 20 : 37) * dt / 2; j += v * dt / 2; }
          if (j <= 0) { j = v = 0; way.emit('grind'); }
        }
        spin = Math.max(0, spin - dt * 1.7);
        s.x = way.x(s.u); s.y = y(s.u) + j;
        s.air = j > 0;
        s.tilt = Math.atan(way.slope(y, s.u)) * (j ? 0.5 : 1);
        s.roll = Math.sin(t * 2.2) * 0.1 + (stun ? Math.sin(t * 50) * 0.25 : 0); s.yaw = TAU * smooth(spin);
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
      view: { from: [-10.5, 4.6, 5.6], ahead: 3.6, z: 0.82 },
    };
  },

  /** The fox has filled its pockets. Tap as fast as you can to shake the corn out of it, then the fox off. */
  phoenix(way, s) {
    const T = 6.1, EACH = 2;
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
      seconds: T, y, front: 0.85,
      press() {
        if (s.u > 0.88) return;
        jolt = 1; side = -side; v += 3.4;
        way.emit('flap');
        if (++taps % EACH === 0) loose();
      },
      step(dt, down, t) {
        s.u = Math.min(1, s.u + dt / T);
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
};
const clamp = (k, m) => Math.max(-m, Math.min(m, k));

/* ---------- the journey ---------- */

const _to = new THREE.Vector3();
export function makeVoyage({ scene, from, to, x0, y0, rise = 0, seed, kind, calm = false }) {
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
  const corn = [], owned = [geo], banks = [], events = [];
  const bird = { p: new THREE.Vector3(), q: new THREE.Quaternion(), pose: 'air', show: true };
  const fox = { p: new THREE.Vector3(), q: new THREE.Quaternion(), pose: 'leap', show: true };
  const s = { u: 0, x: dock.x, y: dock.y, z: 0, tilt: 0, roll: 0, yaw: 0 };
  const o = new THREE.Object3D();

  const way = {
    r, all, dock, end, corn, calm, mount: v, fox, fx: null, magnet: false,
    // It pulls away, hits full speed in the middle, and eases off to drop you.
    x: (u) => lerp(dock.x, end.x, u - Math.sin(TAU * u) * 0.09),
    y: (u) => lerp(dock.y, end.y, u),
    speed: (u) => (end.x - dock.x) * (1 - Math.cos(TAU * u) * 0.565), // per whole ride
    slope: (y, u) => (y(u + 0.004) - y(u - 0.004)) / Math.max(0.1, way.x(u + 0.004) - way.x(u - 0.004)),
    ease: (u) => clamp01(u / 0.06) * clamp01((1 - u) / 0.09), // no steering while docking
    emit: (e) => events.push(e),
    own: (g) => { owned.push(g); return g; },
    /** Hangs up a corn. A tied one can't be flown into: the game lets it go. */
    corn_(x, y, z = 0, u = 0, tied = false) {
      const m = new THREE.Mesh(geo, paint);
      m.position.set(x, y + 0.6, z);
      m.scale.setScalar(2);
      all.add(m);
      const c = { m, u, tied, fly: false, slow: 0, got: false };
      corn.push(c);
      return c;
    },
    puffs(n, put, parting = false) {
      const bank = new THREE.InstancedMesh(SHAPES.blob, cloudStuff, n);
      bank.frustumCulled = false;
      for (let k = 0; k < n; k++) { o.rotation.set(0, r.range(0, 3), 0); put(k, o); o.updateMatrix(); bank.setMatrixAt(k, o.matrix); }
      all.add(bank);
      banks.push(bank);
      if (parting) way.wall = { bank, was: bank.instanceMatrix.array.slice(), done: 0 };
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
  way.puffs(64, (k, q) => { q.position.set(way.x(0.5) + r.range(-2.5, 4), yAt(0.5) + r.range(-9, 9), r.range(-10, 10)); q.scale.setScalar(r.range(1.5, 3.2)); }, true);

  function part() {
    const { bank, was } = way.wall, a = bank.instanceMatrix.array, line = s.x + (game.front ? 13 : 1.5);
    if (line < way.x(0.5) - 6 || way.wall.done > 1) return;
    let left = 0;
    for (let k = 0; k < 64; k++) {
      const n = k * 16, q = clamp01((was[n + 12] - line) / 3 + 1);
      if (q > 0) left++;
      for (const m of [0, 1, 2, 4, 5, 6, 8, 9, 10]) a[n + m] = was[n + m] * q;
    }
    if (!left) { way.wall.done++; bank.visible = false; }
    bank.instanceMatrix.needsUpdate = true;
  }

  let phaseName = 'dock';
  let clock = 0;
  let go = 0;
  let got = 0;
  let from0 = null, fox0 = null, foxV = null;
  let away = null;
  const seat = new THREE.Vector3(), tail = new THREE.Vector3();
  const e = new THREE.Euler();

  function place() {
    root.updateMatrixWorld(true);
    seat.set(...v.seat); root.localToWorld(seat);
    tail.set(...v.tail); root.localToWorld(tail);
  }
  root.position.copy(dock);
  v.update(0, 0, 0);

  const self = {
    kind, bird, fox, x1, y1, corn, scenery, name: to.name, tip: RIDES[kind].tip,
    label: `${RIDES[kind].verb} ${['Meadow', 'Canyon', 'High Seas'].includes(to.name) ? 'the ' : ''}${to.name}`,
    noFox: false, // it was knocked off before you left
    get phase() { return phaseName; },
    get u() { return s.u; },
    get got() { return got; },
    get chain() { return s.chain ?? 0; },
    get foxOff() { return !!s.dropped; },
    get speed() { return phaseName === 'ride' ? (game.still ? 0 : 1 - Math.cos(TAU * clamp01(s.u)) * 0.56) : 0; },
    get view() { return phaseName === 'ride' && s.u < (game.front ?? 0.93) ? game.view : null; },
    coach: (held) => (phaseName === 'ride' && s.u < 0.88 ? game.coach(held) : []),
    want: () => (phaseName === 'ride' ? game.want() : 'up'),
    set magnet(on) { way.magnet = on; },
    press() { if (phaseName === 'ride') game.press?.(); },
    begin(b, f) { while (jobs.length) jobs.shift()(); phaseName = 'board'; clock = 0; from0 = b.clone(); fox0 = f.clone(); },
    leave() { phaseName = 'leave'; clock = 0; away = new THREE.Vector3(13, 3, -3); },

    /** Moves everything on a frame. Returns what happened, as a list of names. */
    update(dt, t, held, fx) {
      events.length = 0;
      way.fx = fx;
      clock += dt;
      for (const c of corn) if (!c.got) c.m.rotation.y = t * 3 + c.m.position.x * 0.5;
      if (phaseName === 'dock') {
        root.position.set(dock.x, dock.y + Math.sin(t * 2.1) * 0.13, 0);
        root.rotation.set(Math.sin(t * 1.3) * 0.04, 0, v.stays ? 0 : Math.sin(t * 1.7) * 0.03);
        v.update(t, 0, dt);
        if (jobs.length && ++rest % 5 === 0) jobs.shift()();
        return events;
      }
      if (phaseName === 'board') {
        const k = clamp01(clock / BOARD);
        go = k * 0.3;
        v.update(t, go, dt);
        if (!v.stays) root.position.y = lerp(root.position.y, dock.y - Math.sin(k * Math.PI) * 0.1 - (k > 0.92 ? 0.25 : 0), Math.min(1, dt * 14));
        place();
        bird.p.lerpVectors(from0, seat, k); bird.p.y += Math.sin(k * Math.PI) * 1.7;
        bird.q.setFromEuler(e.set(0, 0, v.stays ? -k * 5.2 : 0)); bird.pose = 'air';
        const kf = clamp01((clock - 0.16) / BOARD);
        fox.p.lerpVectors(fox0, tail, kf); fox.p.y += Math.sin(kf * Math.PI) * 1.9;
        fox.q.identity(); fox.pose = 'leap';
        fox.show = !self.noFox && !(v.stays && kf >= 1);
        if (v.stays) bird.show = k < 1; // into the barrel, one after the other
        if (clock > BOARD + 0.16) {
          phaseName = 'ride';
          clock = 0;
          bird.show = true;
          if (v.stays) events.push('fuse');
          else events.push('go');
          if (kind === 'whale') fx?.splash(dock.x, dock.y + 0.4, 4, 34);
        }
        return events;
      }
      if (phaseName === 'leave') {
        away.y += dt * 9; away.z -= dt * 12;
        if (!v.stays) { root.position.addScaledVector(away, dt); root.rotation.z = lerp(root.rotation.z, 0.5, dt * 3); root.rotation.x = lerp(root.rotation.x, -0.5, dt * 3); }
        v.update(t, 1, dt);
        self.trail(fx, dt, t);
        return events;
      }

      /* riding */
      const before = s.u;
      go = Math.min(1, 0.4 + clock * 1.2);
      game.step(dt, held, t);
      part();
      if (v.stays) { // the bird is the cannonball
        bird.show = !s.hide;
        bird.p.set(s.x, s.y, s.z);
        bird.q.setFromEuler(e.set(s.roll, s.yaw, s.tilt, 'YZX'));
        bird.pose = 'fly';
        fox.show = !s.hide && !self.noFox;
        fox.p.set(s.x - 2.5, s.y - 0.2 + Math.sin(t * 5) * 0.4, s.z + Math.sin(t * 3) * 0.7);
        fox.q.setFromEuler(e.set(0, 0, t * -6)); fox.pose = 'leap';
      } else {
        root.position.set(s.x + (v.shiver ? Math.sin(t * 80) * v.shiver * 0.5 : 0), s.y, s.z);
        root.rotation.set(s.roll + Math.sin(t * 2) * 0.05, s.yaw, s.tilt, 'YZX');
        v.update(t, go + (s.boost ?? 0), dt);
        place();
        bird.p.copy(seat); bird.q.copy(root.quaternion); bird.pose = s.air ? 'air' : 'ride';
        if (s.dropped) { // shaken loose
          foxV ??= new THREE.Vector3(-3, 6, 2.5);
          foxV.y -= 22 * dt;
          fox.p.x += (way.speed(s.u) / game.seconds + foxV.x) * dt; fox.p.y += foxV.y * dt; fox.p.z += foxV.z * dt;
          fox.q.setFromEuler(e.set(t * 5, 0, t * -9)); fox.pose = 'flop';
          fox.show = fox.p.y > s.y - 14;
        } else {
          fox.show = !self.noFox;
          fox.p.copy(tail); fox.p.y -= kind === 'phoenix' ? 0.25 : 0.75; fox.q.setFromEuler(e.set(s.roll + Math.sin(t * 6) * 0.2 + (s.jolt ?? 0) * 1.1, 0, s.tilt + 1.05 + Math.sin(t * 9) * 0.22 + Math.abs(s.jolt ?? 0) * 0.5)); // hanging on by its teeth
          fox.pose = 'leap';
        }
      }
      self.trail(fx, dt, t);
      for (const c of corn) {
        if (c.got) continue;
        const p = c.m.position, dx = p.x - s.x - 0.3, dy = p.y - s.y - 0.6, dz = p.z - s.z;
        if (way.magnet && dx < 5 && kind !== 'phoenix') c.fly = true;
        if (c.fly) {
          c.slow = Math.min(1, c.slow + dt * 3);
          p.x += (way.speed(s.u) / game.seconds) * dt * (game.still ? 0 : 1); // keep up while it flies in
          p.lerp(_to.set(s.x + 0.3, s.y + 0.9, s.z), 1 - Math.exp(-(kind === 'phoenix' ? 9 * c.slow : 13) * dt));
          if (p.distanceTo(_to) > 1.1) continue;
        } else if (c.tied || Math.abs(dx) > 1.25 || Math.abs(dy) > 1.1 || Math.abs(dz) > 1.1) continue;
        c.got = true;
        c.m.visible = false;
        got++;
        self.last = p;
        events.push('corn');
      }
      const crossed = (k) => before < k && s.u >= k;
      if (crossed(0.455)) events.push('wall');
      if (crossed(0.485)) events.push('world');
      if (crossed(0.89)) events.push('tally');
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
