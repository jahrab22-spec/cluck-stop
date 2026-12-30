// How the stunts look: a trampoline at the lip of a hole in the plank (island hop, springboard), the zipline, and the
// second net of a net hop. Models and movement only. How they play is in physics.js (ledge.hops, ledge.zip, ledge.nets).
import { Builder } from './gfx.js';
import { zipHeight, ZIP_HANG, PAD_HEIGHT } from './physics.js';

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

/* ---------- the second net (net hop) ---------- */

/**
 * A net on the island's far lip, out over the hole, in the same pink as the one on the grass so you know it throws you too.
 * Gold arrows run up to it across the island: keep running! Its far posts stand down in the hole.
 */
function nets(ledge, b) {
  const nx = 0.8, nz = 1.05, dip = (x, z) => -0.18 * (1 - (x / nx) ** 2) * (1 - (z / nz) ** 2);
  const all = ledge.nets.map((at) => {
    const mid = at + 0.55;
    for (const x of [-nx, nx]) for (const z of [-nz, nz]) {
      const foot = x < 0 ? 0 : -2.2; // the far posts go down into the hole
      b.add('tube', '#ffffff', [mid + x, (foot + 0.6) / 2, z], [0.075, 0.6 - foot, 0.075]);
      b.add('tube', '#ff3d9a', [mid + x, 0.3, z], [0.085, 0.16, 0.085]);
      b.add('ball', '#ff3d9a', [mid + x, 0.63, z], 0.12);
    }
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { // arrows on the island: keep running into it
      const ax = at - 0.35 - k * 0.42;
      if (ax > ledge.cliff + 0.15) b.add('box', k ? '#ffffff' : '#ffcf1f', [ax, 0.012, s * 0.2], [0.36, 0.014, 0.12], [0, s * 0.72, 0]);
    }
    const nb = new Builder();
    for (const z of [-nz, nz]) nb.add('box', '#ff3d9a', [0, 0, z], [nx * 2, 0.09, 0.09]);
    for (const x of [-nx, nx]) nb.add('box', '#ff3d9a', [x, 0, 0], [0.09, 0.09, nz * 2]);
    const N = 6, u = (n, h) => -h + (2 * h * n) / N;
    const rope = (x0, z0, x1, z1) => {
      const h0 = dip(x0, z0), h1 = dip(x1, z1), len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(h1 - h0, len), c = [(x0 + x1) / 2, (h0 + h1) / 2, (z0 + z1) / 2];
      if (z0 === z1) nb.add('box', '#ffffff', c, [len * 1.05, 0.035, 0.045], [0, 0, a]); else nb.add('box', '#ffffff', c, [0.045, 0.035, len * 1.05], [-a, 0, 0]);
    };
    for (let q = 1; q < N; q++) for (let k = 0; k < N; k++) { rope(u(k, nx), u(q, nz), u(k + 1, nx), u(q, nz)); rope(u(q, nx), u(k, nz), u(q, nx), u(k + 1, nz)); }
    const pad = nb.mesh();
    pad.position.set(mid, PAD_HEIGHT + 0.06, 0);
    return { pad, at, kick: 0 };
  });
  return {
    meshes: all.map((n) => n.pad),
    /** Somebody hit the one nearest x: thrown, or caught. */
    bounce(x) { const n = all.reduce((a, q) => (Math.abs(q.at - x) < Math.abs(a.at - x) ? q : a)); n.kick = 1; },
    reset() { for (const n of all) { n.kick = 0; n.pad.scale.set(1, 1, 1); } },
    update(dt, t) {
      for (const n of all) {
        n.kick = Math.max(0, n.kick - dt * 2.4);
        n.pad.scale.y = 1 - Math.sin(n.kick * 22) * n.kick * 3.4 + Math.sin(t * 4 + n.at) * 0.12; // flings from a dip to a dome, as the first one does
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
  if (ledge.nets) all.nets = nets(ledge, b);
  return all;
}
/** Keeps scenery away from the zipline's near post. */
export const stuntNear = (ledge, x) => !!ledge.zip && Math.abs(x - ledge.zip.a) < 0.7;
