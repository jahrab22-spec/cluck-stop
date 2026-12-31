// Tricks (w seeds, and the course maker): the cannon, the rope swing, and a net that throws you into the cannon.
// How each is built, for levels.js (a run) and courses.js (the maker). No graphics here, so tests use it too.
// How they play is in physics.js (ledge.cannon, ledge.rope); how they look is in trickgear.js.
//
// Each one wants something new of your finger:
//   Cannon         hold STILL. You are in the cannon and nothing moves but its gauge: let go when it is on the gold.
//   Rope swing     hold to grab the rope, then wait: it swings you down and up, slowing at the top. Let go up there.
//   Net to cannon  ride the net's throw without letting go, keep holding as you land and run into the cannon, then charge it.
import { runPath, stopPoint, skidPath, ticksToReach, CANNON, ROPE, THROW_TICKS } from './physics.js';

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

