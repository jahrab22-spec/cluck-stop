// Your pocket: power-ups bought in the shop wait here, run after run, until you tap one in a run of your own.
// Only the rules are here (no screen), so tests use them too. main.js draws the buttons and does what each one says.
//
// They are fired only in your own Endless runs (Easy, Hard, Rush, Nest). The daily, dares, Close Call and every online
// game are the same for everybody, so the pocket stays shut there: nothing you bought can change a score somebody else
// is playing against.
import { POWERS, MAX_FEATHERS } from './rules.js';
import { MAX_DOUBLE } from './powerups.js';

export const BAG_KINDS = Object.keys(POWERS);
export const MAX_BAG = 5; // of each kind
/** The states where a run is over, or as good as: nothing can be fired. */
const DONE = ['over'];
/** States where you are already on your way out: too late to put the fox to sleep. */
const GONE = ['caught', 'midair', 'totter', 'falling', 'rescue'];

/** How many of each you carry, from a save. Unknown kinds and bad numbers are dropped. */
export function cleanBag(bag) {
  const out = {};
  for (const id of BAG_KINDS) { const n = Math.floor(Number(bag?.[id]) || 0); if (n > 0) out[id] = Math.min(MAX_BAG * 2, n); }
  return out;
}
/**
 * A save from before the pocket kept what it had bought for its next run in `kit` (id: true). Those are still yours:
 * each one moves into the pocket, on top of whatever is there, and kit is emptied so it never happens twice.
 */
export function migrateBag(saved) {
  const bag = cleanBag(saved.bag);
  for (const [id, on] of Object.entries(saved.kit ?? {})) if (on && POWERS[id]) bag[id] = (bag[id] ?? 0) + 1;
  return { bag, kit: {} };
}
export const count = (bag, id) => bag?.[id] ?? 0;
export const total = (bag) => BAG_KINDS.reduce((a, id) => a + count(bag, id), 0);
/** What you carry, in the shop's order: [[id, n], ...]. */
export const carried = (bag) => BAG_KINDS.filter((id) => count(bag, id) > 0).map((id) => [id, count(bag, id)]);

/** Buy one more. Returns '' when bought, else why not: 'full' or 'corn'. */
export function buy(save, id) {
  const p = POWERS[id];
  if (!p) return 'none';
  if (count(save.bag, id) >= MAX_BAG) return 'full';
  if (save.corn < p.price) return 'corn';
  save.bag = { ...save.bag, [id]: count(save.bag, id) + 1 };
  save.corn -= p.price;
  return '';
}
/** Changed your mind in the shop: one goes back for what it cost. */
export function giveBack(save, id) {
  if (count(save.bag, id) < 1) return false;
  save.bag = { ...save.bag, [id]: count(save.bag, id) - 1 };
  if (!save.bag[id]) delete save.bag[id];
  save.corn += POWERS[id].price;
  return true;
}
/** Out of the pocket and used. */
export function take(save, id) {
  if (count(save.bag, id) < 1) return false;
  save.bag = { ...save.bag, [id]: count(save.bag, id) - 1 };
  if (!save.bag[id]) delete save.bag[id];
  return true;
}

/**
 * Can it be fired right now? '' if it can, otherwise the reason, said when you tap a greyed-out button.
 * s, what the run is doing: { solo, state, feathers, napping, lunging, magnet, lucky, egg, fever, before, jetRoom, double }.
 * solo: your own Endless run, on the play screen, not paused or a replay. before: you haven't let go on this plank yet
 * (standing on it, or running), so a golden start or a jetpack can't change a slide that is already under way.
 * jetRoom: the jetpack has its ledges before the next ride. lunging: the fox is crouching to bite and you still can dodge.
 */
export function whyNot(id, s) {
  if (!POWERS[id]) return 'Not a power-up';
  if (!s.solo) return 'Only in your own runs';
  if (DONE.includes(s.state)) return 'The run is over';
  switch (id) {
    case 'feather': return s.feathers >= MAX_FEATHERS ? 'Your wings are full' : '';
    case 'magnet': return s.magnet ? 'Already pulling corn in' : '';
    case 'nap': return s.napping ? 'The fox is asleep already' : GONE.includes(s.state) ? 'Too late for that' : s.state === 'lunge' && !s.lunging ? 'Too late for that' : '';
    case 'egg': return s.egg ? 'Your egg is ready already' : '';
    case 'lucky': return s.lucky ? 'Already lucky this run' : '';
    case 'jet': return !s.before ? 'Before you let go: on a plank, or running' : !s.jetRoom ? 'A ride is coming. Fly after it' : '';
    case 'fever': return !s.before ? 'Before you let go: on a plank, or running' : s.fever ? 'This plank is gold already' : '';
    case 'mystery': return '';
    case 'double': return (s.double ?? 0) >= MAX_DOUBLE ? 'Stacked up already' : '';
    default: return '';
  }
}
export const canFire = (id, s) => !whyNot(id, s);

/* ---------- By your thumb: the quick slot ---------- */
// Played with one thumb, the pocket lives in one place on the thumb's side (the shop's "By your thumb"): standing on a
// plank, what you carry sits in a short column there; once you let go, one big button (the quick slot) offers what suits
// that moment, and nothing shows while you run. main.js draws them and feeds in the moment; the rules are here.

/** States where you are going, or gone: over the edge, tottering on it, falling, in the fox's jaws. */
const FALLING = ['midair', 'totter', 'falling', 'caught'];

/**
 * Where a run is, for the pocket: 'stand' (on a plank, before you run), 'run' (holding to run), 'slide' (let go, sliding),
 * 'pounce' (the fox is crouched to bite and you can still dodge), 'fall' (over the edge, tottering, falling, in its
 * jaws), or '' for anything else (a ride, the jetpack, a jump between ledges, a trick: they take their own taps).
 * g: { state, ride, before, lunging } as bagNow() has them, ride: on a ride, the jetpack, a trick jump or a loop.
 */
export function momentOf(g) {
  if (g.ride) return '';
  if (g.state === 'ready') return g.before ? 'stand' : '';
  if (g.state === 'run') return g.before ? 'run' : '';
  if (g.state === 'skid') return 'slide';
  if (g.state === 'lunge') return g.lunging ? 'pounce' : '';
  if (FALLING.includes(g.state)) return 'fall';
  return '';
}

/**
 * What suits each moment, best first. Sliding: a spare feather (you have none to flap with), then the Sleepy fox (a slide
 * that stops short is a bite), then Double jumps (the jump you are finishing counts twice). The fox mid-pounce: put it to
 * sleep, else a feather dodges. Over the edge: a feather flaps you back, else the Golden egg hatches you back.
 */
export const QUICK = { slide: ['feather', 'nap', 'double'], pounce: ['nap', 'feather'], fall: ['feather', 'egg'] };
export const QUICK_MAX = 2;

/**
 * The quick slot: which of what you carry to offer right now, best first, at most QUICK_MAX ([] hides it).
 * s: what whyNot reads, plus { moment, tapFree, flap }.
 *  - tapFree: a tap on the game would do nothing now (no feather to flap or dodge with, no anchor to drop). Only then does
 *    the slot show, so it never takes a tap the game had a use for.
 *  - flap: a feather would be spent at once (over the edge in time, or in the jaws in time). Too late, and a feather is
 *    no help: the egg is all that is left.
 */
export function forMoment(s, bag) {
  const want = QUICK[s.moment];
  if (!want || !s.tapFree) return [];
  return want.filter((id) => count(bag, id) > 0 && canFire(id, s) && !(id === 'feather' && s.moment === 'fall' && !s.flap)).slice(0, QUICK_MAX);
}

/** The first few times the slot shows, what a tap on it does, by it. */
export const QUICK_SAY = {
  slide: { feather: 'Tap for a spare feather!', nap: 'Tap to put the fox to sleep!', double: 'Tap: this jump counts twice!' },
  pounce: { nap: 'Tap to put the fox to sleep!', feather: 'Tap to dodge with a feather!' },
  fall: { feather: 'Tap to flap back up!', egg: 'Tap: your egg hatches you back!' },
};
export const quickSay = (moment, id) => QUICK_SAY[moment]?.[id] ?? `Tap: ${POWERS[id]?.name ?? 'power-up'}!`;
