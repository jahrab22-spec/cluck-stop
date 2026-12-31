// Four newer obstacles and two little surprises. Pure: no rendering, no DOM, so tests use it too.
//
// tide    the water at the brink floods in and drains away. The more of it there is, the sooner you let go.
//         It holds still when you let go, like the moving plank.
// bridge  the far end of the plank is a drawbridge. Up, it is a wall that catches you, but the gold is on it.
//         Down, the gold is yours to reach, and so is the drop. It locks when you let go.
// cart    the gold rides a cart that keeps rolling while you slide. Stop where it is going to be.
// bubble  inside the bubble time runs at half speed. The plank is tiny, but you get as long to land it.
//
// Twists that turn up on a plain ledge now and then: a ×2 ledge, and an edge dare for a golden egg.
import { hashString, makeRng } from './rng.js';
import { skidPath, CM_PER_UNIT } from './physics.js';

export const TWISTS = ['tide', 'bridge', 'cart', 'bubble'];
export const BUBBLE_SLOW = 0.5; // how fast time runs inside the bubble

const wave = (sec, period, phase) => 0.5 - 0.5 * Math.cos((2 * Math.PI * sec) / period + phase);

/* ---------- tide ---------- */

export const tideWidth = (t, sec) => t.lo + (t.hi - t.lo) * wave(sec, t.period, t.phase);
/** Puts the water where it is at `sec`. */
export function setTide(L, sec) {
  const t = L.tide;
  if (!t) return;
  t.w = tideWidth(t, sec);
  const p = L.patches.find((q) => q.tide);
  if (p) p.a = L.cliff - t.w;
}

/* ---------- drawbridge ---------- */

const LIFT = 0.34; // seconds to go up or down
/** How far up the drawbridge is at `sec`: 0 down, 1 up. */
export function bridgeLift(b, sec) {
  const at = (((sec + b.phase) % b.period) + b.period) % b.period, up = b.period * b.share;
  const ease = (k) => k * k * (3 - 2 * k);
  if (at < up) return 1;
  if (at < up + LIFT) return 1 - ease((at - up) / LIFT);
  if (at > b.period - LIFT) return ease((at - (b.period - LIFT)) / LIFT);
  return 0;
}
/** Up or down for good, as you let go or run onto it. Up, it is a wall you stop against. */
export function lockBridge(L, sec) {
  const b = L.bridge;
  if (!b || b.locked) return;
  b.up = bridgeLift(b, sec) >= 0.5;
  b.locked = true;
  L.wall = b.up ? b.at : null;
}
export function unlockBridge(L) { if (L.bridge) { L.bridge.locked = false; L.bridge.up = false; L.wall = null; } }

/* ---------- gold cart ---------- */

/** Middle of the cart at `sec`. */
export const cartAt = (c, sec) => c.lo + c.len / 2 + (c.hi - c.lo - c.len) * wave(sec, c.period, c.phase);
export function setCart(L, sec) {
  const c = L.cart;
  if (!c) return;
  c.x = cartAt(c, sec);
  c.a = c.x - c.len / 2;
  c.b = c.x + c.len / 2;
}

/* ---------- all of them ---------- */

/** Before you let go: things that move, move. `sec` on the ledge's own clock. */
export function tickTwists(L, sec) {
  if (L.tide && !L.tide.locked) setTide(L, sec);
  if (L.bridge && !L.bridge.locked) L.bridge.k = bridgeLift(L.bridge, sec);
  if (L.cart && !L.cart.locked) { setCart(L, sec); L.cart.show = L.cart.x; }
}
/** Back to how it was before the run, for another go at the same ledge. */
export function resetTwists(L) {
  if (L.tide) L.tide.locked = false;
  unlockBridge(L);
  if (L.cart) L.cart.locked = false;
}
/** Letting go: the tide and the bridge hold where they are. */
export function lockTwists(L, sec) {
  if (L.tide) { setTide(L, sec); L.tide.locked = true; }
  if (L.bridge && !L.bridge.locked) lockBridge(L, sec);
}
/** Once the slide is known: where the cart will be as you come to rest. Seconds of skid in `slideSecs`. */
export function landCart(L, sec, slideSecs) {
  const c = L.cart;
  if (!c) return;
  setCart(L, sec + slideSecs);
  Object.assign(c, { locked: true, rel: sec, slide: slideSecs, show: cartAt(c, sec) });
}
/** While you slide, the cart is drawn rolling on to where it will stop. `secs` into the slide. */
export function rollCart(L, secs) {
  const c = L.cart;
  if (c?.locked) c.show = cartAt(c, c.rel + Math.min(secs, c.slide));
}

/**
 * The same ledge as it will be if you let go at `sec`, for planning a stop (the autopilot and tests).
 * `n` ticks held so far. Returns a copy, and the cart's span when the slide ends, if there is one.
 */
export function asAt(L, sec) {
  const C = { ...L, patches: L.patches.map((p) => ({ ...p })), tide: L.tide && { ...L.tide }, bridge: L.bridge && { ...L.bridge }, cart: L.cart && { ...L.cart } };
  if (C.tide) setTide(C, sec);
  if (C.bridge) lockBridge(C, sec);
  return C;
}
/** Where the cart's middle will be at the end of a slide from (s, v) let go at `sec`. */
export function cartWhenStopped(L, sec, s, v, air = 0, arc = 0) {
  const k = skidPath(L, s, v, air, arc);
  return cartAt(L.cart, sec + (k.s.length - 1) / 480);
}

/** Lessons shown the first few times. [what it is, what to do] */
export const TWIST_INTRO = {
  tide: ['Tide!', 'More water: let go sooner'],
  bridge: ['Drawbridge!', 'Up, it catches you. Down: gold'],
  cart: ['Gold cart!', 'Stop where the cart is going'],
  bubble: ['Slow-mo bubble!', 'Tiny plank, but time slows'],
  double: ['×2 ledge!', 'Stop on gold to grab double corn'],
  dare: ['Edge dare!', 'Stop right by the edge for a golden egg'],
};
export const LESSONS = 3; // ledges of each with a live hint at the bottom

/** The live hint at the bottom of the screen while you learn one. [text, lit] or null. */
export function twistCoach(L, { state, inBubble }) {
  if (L.tide && ['ready', 'run'].includes(state)) return [L.tide.w > (L.tide.lo + L.tide.hi) / 2 ? 'Tide’s in: let go sooner' : 'Tide’s out: let go later', 0];
  if (L.bridge && ['ready', 'run'].includes(state)) return [L.bridge.k > 0.5 ? 'Up: it’ll catch you' : 'Down: go for the gold', L.bridge.k > 0.5 ? 0 : 1];
  if (L.cart && ['ready', 'run'].includes(state)) return ['Stop where the cart is going', 0];
  if (L.bubble && state === 'run' && inBubble) return ['Slow-mo! Take your time', 1];
  return null;
}

/* ---------- little twists ---------- */

export const DOUBLE_CORN = 6; // a gold on a ×2 ledge pays this as well
export const EGG_CORN = 12; // the golden egg for the edge dare
/** How close to the edge the dare is, in cm. A share of the gold tip, so it is a dare but never a lottery. */
export const dareCm = (L) => Math.max(6, Math.round(((L.edge0 - L.gold0) * CM_PER_UNIT * 0.45) / 2) * 2);

/**
 * What little twist this ledge has: 'double', 'dare' or ''. The same for everyone on the same ledges, never early,
 * never on a ledge that opens a world, and never where the plank moves or hides.
 */
export function twistFor(seed, L) {
  const i = L.i;
  if (i < 5 || i % 10 === 0 || L.fog || L.dark) return '';
  const rng = makeRng(hashString(`twist/${seed}/${i}`));
  const roll = rng.next();
  if (roll < 1 / 9) return 'double';
  const still = !L.slide && !L.crumble && !L.cart && !L.bridge && !L.gap && !L.seesaw && !L.elastic && !L.net && !L.loop;
  if (i >= 8 && still && roll < 1 / 9 + 1 / 5) return 'dare';
  return '';
}
/** Prizes float over a gold tip that stays put. */
export const noPrize = (L) => !!(L.cart || L.bridge);
