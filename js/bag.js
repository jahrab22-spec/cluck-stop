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
