// How the stunts look: a trampoline at the lip of a hole in the plank (island hop, springboard) and the zipline.
// Models and movement only. How they play is in physics.js (ledge.hops, ledge.zip).
import { Builder } from './gfx.js';
import { zipHeight, ZIP_HANG } from './physics.js';

const clamp01 = (k) => Math.max(0, Math.min(1, k));
const sagAt = (ledge, plank, x) => { const k = clamp01((x - ledge.cliff) / Math.max(0.01, ledge.edge - ledge.cliff)); return -(plank?.bounce ?? 0) * k * k; };

/* ---------- a trampoline on the plank ---------- */

/** Brighter than the one on the grass, with gold arrows pointing over the hole, so you can see it's there to jump it. */
function hops(ledge, b) {
  const pads = ledge.hops.map((at) => {
    const pb = new Builder();
    pb.add('tube', '#2fb35a', [0, 0.05, 0], [0.5, 0.1, 0.62]); // a green rim: this one is part of the stunt
    pb.add('tube', '#ffffff', [0, 0.056, 0], [0.43, 0.1, 0.55]);
    pb.add('tube', '#ff3d6e', [0, 0.062, 0], [0.37, 0.1, 0.48]);
    pb.add('tube', '#ffcf1f', [0, 0.068, 0], [0.18, 0.1, 0.22]);
    for (const z of [-0.5, 0.5]) for (const x of [-0.3, 0.3]) pb.add('tube', '#39405e', [x, -0.05, z], [0.04, 0.2, 0.04]); // little legs
    const pad = pb.mesh();
    pad.position.set(at + 0.2, 0, 0);
    return { pad, at, kick: 0 };
  });
  // Gold chevrons on the far side of the hole: where a good jump comes down.
  if (ledge.gap) for (let k = 0; k < 2; k++) for (const s of [-1, 1]) b.add('box', '#ffcf1f', [ledge.gap.b + 0.18 + k * 0.3, 0.07, s * 0.18], [0.26, 0.02, 0.09], [0, s * 0.72, 0]);
  return {
    meshes: pads.map((p) => p.pad),
    /** Somebody bounced off the one nearest x. */
    bounce(x) { const p = pads.reduce((a, q) => (Math.abs(q.at - x) < Math.abs(a.at - x) ? q : a)); p.kick = 1; },
    reset() { for (const p of pads) { p.kick = 0; p.pad.scale.set(1, 1, 1); } },
    update(dt, t, plank) {
      for (const p of pads) {
        p.kick = Math.max(0, p.kick - dt * 2.4);
        p.pad.scale.y = 1 + Math.sin(p.kick * 16) * p.kick * 1.6 + Math.sin(t * 5 + p.at) * 0.12;
        p.pad.position.y = sagAt(ledge, plank, p.at);
      }
    },
  };
}

/* ---------- zipline ---------- */

const POST = '#7a5230', CABLE = '#3a3f55', HANDLE = '#ff3d6e';
/** Two posts, a cable between them that sags a little, and a handle that runs along it. */
function zip(ledge, b, y) {
  const z = ledge.zip, top = (x) => zipHeight(z, x);
  // The near post stands on the grass with a ladder; the far one rises out of the drop, past the plank.
  const g0 = y(z.a), x0 = z.a - 0.12;
  b.add('box', POST, [x0, g0 + (z.top + 0.35) / 2, -0.12], [0.18, z.top + 0.35, 0.18]);
  b.add('box', POST, [x0, g0 + z.top + 0.25, 0], [0.5, 0.12, 0.14]);
  for (let k = 1; k < 7; k++) b.add('box', '#c69255', [x0 - 0.16, g0 + k * 0.3, -0.12], [0.05, 0.04, 0.3]);
  b.add('box', '#ffcf1f', [x0, g0 + z.top + 0.45, 0], [0.12, 0.2, 0.12]);
  const x1 = z.b + 0.1, deep = -5;
  b.add('box', POST, [x1, (deep + z.top + 0.2) / 2, 0], [0.22, z.top + 0.2 - deep, 0.22]);
  b.add('box', '#ef2f2a', [x1, z.top - 0.25, 0], [0.26, 0.16, 0.26]); // the end: you don't want to ride it this far
  b.add('box', '#ffffff', [x1, z.top - 0.45, 0], [0.26, 0.12, 0.26]);
  // The cable, in short straight bits.
  const N = 24;
  for (let k = 0; k < N; k++) {
    const a = z.a + ((z.b - z.a) * k) / N, c = z.a + ((z.b - z.a) * (k + 1)) / N, ya = top(a), yc = top(c), len = Math.hypot(c - a, yc - ya);
    b.add('box', CABLE, [(a + c) / 2, (ya + yc) / 2, 0], [len * 1.02, 0.035, 0.035], [0, 0, Math.atan2(yc - ya, c - a)]);
  }
  // Arrows on the grass under where you grab it: keep running!
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) b.add('box', k ? '#ffffff' : '#ffcf1f', [z.a - 0.75 - k * 0.62, y(z.a) + 0.012, s * 0.2], [0.56, 0.014, 0.15], [0, s * 0.72, 0]);
  const hb = new Builder();
  hb.add('box', '#d8dde8', [0, 0.06, 0], [0.26, 0.12, 0.12]); // the trolley on the cable
  hb.add('ball', '#9aa3b8', [-0.07, 0.04, 0], 0.05); hb.add('ball', '#9aa3b8', [0.07, 0.04, 0], 0.05);
  for (const s of [-1, 1]) hb.add('box', '#c9ced9', [0, -0.25, s * 0.22], [0.04, 0.5, 0.04], [s * 0.4, 0, 0]);
  hb.add('tube', HANDLE, [0, -0.5, 0], [0.05, 0.5, 0.05], [Math.PI / 2, 0, 0]); // the bar you hold
  const handle = hb.mesh();
  let at = z.a + 0.1, v = 0, held = false, told = false;
  const place = () => { handle.position.set(at, top(at), 0); handle.rotation.z = Math.atan2(top(at + 0.05) - top(at - 0.05), 0.1); };
  place();
  return {
    meshes: [handle],
    /** Where the bird is hanging, or null when nobody is: then the handle runs on along the line by itself. */
    ride(s, speed = 0) {
      if (s != null) { held = told = true; at = Math.max(z.a + 0.1, s); v = speed; } else held = false;
      place();
    },
    reset() { at = z.a + 0.1; v = 0; held = told = false; place(); },
    update(dt) {
      if (held && !told) held = false; // not told where the bird is this frame: it has let go
      told = false;
      if (held || !v) return;
      at = Math.min(z.b - 0.05, at + v * dt);
      v = at >= z.b - 0.05 ? 0 : Math.max(0, v - dt * 1.5);
      place();
    },
  };
}
/** Where the bird's toes are while it hangs at s: under the handle, rising onto it over the first bit. */
export const hangY = (z, s) => (zipHeight(z, s) - ZIP_HANG) * (1 - (1 - clamp01((s - z.a) / 0.45)) ** 2);

/** The stunts on a ledge, if it has any (gear.js adds them in). */
export function makeStuntGear(ledge, b, y) {
  const all = {};
  if (ledge.hops) all.hops = hops(ledge, b);
  if (ledge.zip) all.zip = zip(ledge, b, y);
  return all;
}
/** Keeps scenery away from the zipline's near post. */
export const stuntNear = (ledge, x) => !!ledge.zip && Math.abs(x - ledge.zip.a) < 0.7;
