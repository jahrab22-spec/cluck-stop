// The Golden egg by double tap: two quick taps anywhere on the game fire it, when you carry one and it can be used
// (bag.js whyNot). Only the rules are here, so node tests use them; main.js feeds in the touches and fires it.
//
// A double tap never takes a tap away from the game. Each touch goes to the game first, as it always has: a dodge, a
// flap, the anchor, a ride. Only touches the game had no use for count, and only where a tap has no other meaning:
//  - standing ('stand'): a quick tap is "Press and hold to run" and puts you back where you stood, so two of them are free.
//    It fires as the second finger lifts, once it is plainly a tap and not a run press;
//  - sliding ('slide') or on your way out ('fall': over the edge, tottering, in the fox's jaws): it fires as the second
//    finger lands. A fall won't wait for a finger to lift;
//  - anything else ('busy': running, a ride, a trick, the jetpack, a jump between ledges, a dodge): never.

/** tap: the longest a tap may be held (ms). gap: from the first lift to the second touch (ms). near: how far apart (CSS px). */
export const EGG_TAP = { tap: 180, gap: 300, near: 60 };

/** States where you are going, or gone: over the edge, tottering on it, falling, caught by the fox. */
const FALL = ['midair', 'totter', 'falling', 'caught'];

/**
 * Where a touch lands, for the egg: 'stand', 'slide', 'fall' or 'busy'.
 * g: { state, ride, rest }. ride: on a ride, the jetpack, a trick jump or a loop (they take their own taps).
 * rest: just off a ride, when a tap doesn't run yet.
 */
export function eggPhase(g) {
  if (g.ride) return 'busy';
  if (g.state === 'ready') return g.rest ? 'busy' : 'stand';
  if (g.state === 'skid') return 'slide';
  if (FALL.includes(g.state)) return 'fall';
  return 'busy';
}

/**
 * Is b, with a before it, a double tap? 'fire' now, 'wait' (standing: fire as it lifts, if it is still a tap), or ''.
 * A touch: { down, up, x, y, phase, used }. up: when it lifted (ms), undefined while it is still down. used: the game
 * took it (a dodge, a flap, the anchor, a ride tap).
 */
export function eggPair(a, b, r = EGG_TAP) {
  if (!a || !b || a.used || b.used || a.phase === 'busy' || b.phase === 'busy') return '';
  if (a.up == null || a.up - a.down > r.tap) return '';
  const gap = b.down - a.up;
  if (gap < 0 || gap > r.gap) return '';
  if (Math.hypot((b.x ?? 0) - (a.x ?? 0), (b.y ?? 0) - (a.y ?? 0)) > r.near) return '';
  if (b.phase !== 'stand') return 'fire';
  if (b.up == null) return 'wait';
  return b.up - b.down <= r.tap ? 'fire' : '';
}

/**
 * Standing with an egg you could fire: a tap that lifts within EGG_TAP.tap never runs. It is "Press and hold to run",
 * as a tap under about a tenth of a second always was, so the first of two taps can't send you off. A tap that long
 * always stopped short of the plank anyway (the first plank starts 7.5 units out; 180 ms of running gets you about 0.3),
 * and the fox had you for it.
 */
export const eggMercy = (held, r = EGG_TAP) => held >= 0 && held <= r.tap;
