// Tricks (w seeds, and the course maker): the cannon, the rope swing, and a net that throws you into the cannon.
// How each is built, for levels.js (a run) and courses.js (the maker). No graphics here, so tests use it too.
// How they play is in physics.js (ledge.cannon, ledge.rope); how they look is in trickgear.js.
//
// Each one wants something new of your finger:
//   Cannon         hold STILL. You are in the cannon and nothing moves but its gauge: let go when it is on the gold.
//   Rope swing     hold to grab the rope, then wait: it swings you down and up, slowing at the top. Let go up there.
//   Net to cannon  ride the net's throw without letting go, keep holding as you land and run into the cannon, then charge it.
import { runPath, stopPoint, skidPath, ticksToReach, CANNON, ROPE, THROW_TICKS, FAN, FLIPPER, TICK, FLOP_K, FLOP_TICKS } from './physics.js';

const MIN_PLANK = 0.75, MIN_GOLD = 0.22;
/** Where a run first comes down from a throw, still running (as levels.js). */
function landing(p) {
  for (let n = 1; n < p.s.length; n++) if (p.air[n - 1] > 0 && !(p.air[n] > 0)) return p.s[n];
  return p.s.at(-1);
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/**
 * The far plank of a trick, from where you would come down and stop for each tick of it. `n0`: the first tick of the trick
 * (in the cannon, on the rope), `n1` its last. The last tenth or so is too much, then it goes off by itself. Sets the hole's
 * far side (where the shortest throw that lands comes down), edge and gold, and says how long the plank came out.
 * safe, gold: the windows wanted, in ticks.
 */
function farPlank(L, p, n0, n1, safe, gold) {
  L.gap.b = L.gap.a; // no hole while it is worked out
  const down = (n) => skidPath(L, p.s[n], p.v[n], p.air[n], 0).s[THROW_TICKS]; // where a throw from tick n comes down
  const edgeN = n0 + Math.round((n1 - n0) * 0.88), edge = stopPoint(L, p, edgeN);
  // The plank has to be big enough to see and land on: if the window is too short for that, it is a little longer.
  let farN = Math.max(n0 + Math.round((n1 - n0) * 0.3), edgeN - safe);
  while (farN > n0 + 2 && edge - down(farN) < MIN_PLANK) farN -= 2;
  const b = down(farN);
  L.edge = edge;
  L.gold = Math.max(b + 0.3, Math.min(stopPoint(L, p, edgeN - gold), edge - MIN_GOLD));
  L.gap.b = b;
  L.safeTicks = [farN, edgeN];
  L.goldTicks = [ticksToReach(L, p, L.gold), edgeN];
  return edge - b;
}

/**
 * The cannon at the brink, with a little lip of plank, a hole, and the plank across it. A puff (let go at once) plops you on
 * the lip; a little more and you come down in the hole; then the plank, the gold at its end, and too much. With a net on the
 * lane, the cannon stands where its throw comes down, so you have to ride the throw out and run on into it.
 * opts: safe, gold (ticks), len (how long the far plank should come out), wind (for nothing: it is already on the ledge).
 */
export function cannonPlank(L, { safe, gold, len = 1.3 } = {}) {
  if (L.net != null) L.cliff = landing(runPath(L, L.cliff + 16)) + 0.75 + 0.4; // you land running, then 0.75 to the mouth
  const at = L.cliff - 0.4;
  L.cannon = { at, fill: 360, lo: 1.5, hi: 9.5 };
  L.gap = { a: L.cliff + 0.6, b: L.cliff + 2 };
  for (let k = 0; k < 4; k++) {
    const p = runPath(L, at + 30), n0 = p.air.indexOf(CANNON);
    const got = farPlank(L, p, n0, n0 + L.cannon.fill, safe, gold);
    if (k === 3 || Math.abs(got - len) < 0.08) break;
    L.cannon.fill = Math.round(clamp((L.cannon.fill * got) / len, Math.max(250, safe / 0.55), 900)); // a slower gauge spreads the shots out
  }
  return L;
}

/**
 * A rope swing at the end of a little lip of plank, over a hole to the plank. Stop on the lip, safe; skid off it, in the hole.
 * Grab the rope and let go soon and you come down in the hole; up the swing, on the plank; at the very top, too far.
 */
export function ropePlank(L, { safe, gold, len = 1.3 } = {}) {
  const a = L.cliff + 0.55, r = { a, len: 2.2, th0: -0.6, th1: 0.85, swing: 460, lo: 2, hi: 7.2 };
  r.px = a - r.len * Math.sin(r.th0);
  L.rope = r;
  L.gap = { a: a + 0.05, b: a + 3 };
  for (let k = 0; k < 4; k++) {
    const p = runPath(L, a + 30), n0 = p.air.indexOf(ROPE);
    const got = farPlank(L, p, n0, n0 + r.swing, safe, gold);
    if (k === 3 || Math.abs(got - len) < 0.08) break;
    r.swing = Math.round(clamp((r.swing * got) / len, Math.max(380, safe / 0.55), 720)); // never a frantic swing
  }
  return L;
}


/* ---------- jumps (v seeds): the fan lift, the flipper and the bounce castle ---------- */
// Each wants something new of your finger again:
//   Fan lift       hold to rise: the fan lifts you, fast and then slower. Let go and you glide on, so let go a little early.
//   Flipper        hold to roll down it, faster and faster. Let go and it flips you: wait, but not until it is too late.
//   Bounce castle  hold to keep bouncing, cushion to cushion, to a beat. Let go and you flop straight down: over the plank.

/**
 * A big fan down in a hole at the end of a little lip of plank. Skid off the lip and you are in the hole. Run over it holding
 * and it lifts you; let go soon and you glide into the hole, higher up onto the plank, and at the very top it blows you off.
 */
export function fanPlank(L, { safe, gold, len = 1.3 } = {}) {
  const a = L.cliff + 0.55, f = { a, drift: 1.2, top: 2.3, fill: 430, lo: 2.2, hi: 7.4 };
  L.fan = f;
  L.gap = { a: a + 0.02, b: a + 3 };
  for (let k = 0; k < 4; k++) {
    const p = runPath(L, a + 30), n0 = p.air.indexOf(FAN);
    const got = farPlank(L, p, n0, n0 + f.fill, safe, gold);
    if (k === 3 || Math.abs(got - len) < 0.08) break;
    f.fill = Math.round(clamp((f.fill * got) / len, Math.max(320, safe / 0.5), 900)); // a slower rise spreads the glides out
  }
  return L;
}

/**
 * A pinball flipper at the end of a little lip, sloping down over a hole to the plank. Skid onto it and you roll off it into
 * the hole (a drain). Run onto it holding and you roll down it, faster and faster: let go and it flips you, harder the nearer
 * the tip. Reach the tip and it kicks you far too hard.
 */
export function flipperPlank(L, { safe, gold, len = 1.3 } = {}) {
  const a = L.cliff + 0.5, f = { a, len: 1.15, fill: 420, lo: 2.4, hi: 8.2 };
  L.flipper = f;
  L.gap = { a: a + 0.02, b: a + 3 };
  for (let k = 0; k < 4; k++) {
    const p = runPath(L, a + 30), n0 = p.air.indexOf(FLIPPER);
    const got = farPlank(L, p, n0, n0 + f.fill, safe, gold);
    if (k === 3 || Math.abs(got - len) < 0.08) break;
    f.fill = Math.round(clamp((f.fill * got) / len, Math.max(340, safe / 0.4), 1000)); // it speeds up, so the gold is late: a slower roll keeps it fair
  }
  return L;
}

export const PAD = 0.35, CUSHION = 0.62, HOLE = 0.34; // the first cushion (at the lip), one on a post, and the hole before the plank
/**
 * A bounce castle: a big cushion at the end of a little lip, more cushions on posts over a hole, then the plank. Skid onto the
 * first and it holds you. Hold and you bounce from one to the next at the castle's own pace; let go and you flop down where you
 * are: on a cushion, safe; between, down the hole; over the plank, onto it. Ride the last bounce out and you are past the end.
 * The plank is as long as the safe window wants (at least MIN_PLANK), and the last bounce just long enough for it.
 * opts: safe, gold (ticks), n (cushions, 2 or 3).
 */
export function castlePlank(L, { safe, gold, n = 3 } = {}) {
  const u = 3.6, step = u * TICK, flop = u * FLOP_K * FLOP_TICKS * TICK;
  safe = Math.min(Math.max(safe, Math.ceil(MIN_PLANK / step)), 150); // the plank has to be big enough to land on, and no bigger than the castle has room for
  const onCushion = Math.floor((CUSHION / 2 - flop) / step), hole = Math.ceil(HOLE / step), spare = 34; // ticks of the last bounce
  const fly = Math.max(150, onCushion + hole + safe + spare), D = fly * step, q1 = L.cliff + 0.5;
  const q = Array.from({ length: n }, (_, k) => q1 + k * D);
  L.castle = { q, pads: q.map((x, k) => (k ? [x - CUSHION / 2, x + CUSHION / 2] : [x, x + PAD])), u, fly };
  const last = q.at(-1), b = last + CUSHION / 2 + HOLE;
  L.gap = { a: q1 + PAD, b };
  const p = runPath(L, last + D + 6), n0 = p.air.findIndex((a, m) => a < 0 && p.s[m] >= last), nb = ticksToReach(L, p, b + 1e-6);
  const edgeN = Math.min(nb + safe, n0 + fly - spare);
  L.edge = stopPoint(L, p, edgeN);
  L.gold = Math.max(b + 0.3, Math.min(stopPoint(L, p, edgeN - gold), L.edge - MIN_GOLD));
  L.safeTicks = [ticksToReach(L, p, L.cliff), edgeN];
  L.goldTicks = [ticksToReach(L, p, L.gold), edgeN];
  return L;
}
