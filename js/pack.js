// Endless online: two to four phones run the same endless ledges at the same time, each at their own pace. Fall, get caught
// (or, in Rush, run out of time) and you are out. The last bird standing wins as soon as they are past everybody else's
// ledge. If everybody is out, the furthest wins, then the most golds, then the closest stop of the run.
// Only the sums are here, so every phone works them out the same way, and they can be tested.
import { makeRng, hashString } from './rng.js';
import { RUSH } from './rules.js';

const WORLD = 10; // ledges in a world: a ride at the end of each one (levels.js)
/**
 * How each pace plays for a computer bird. fail: the chance of going out on the first ledge, grow: how much harder each
 * ledge after that is, gold: the chance of a gold, lo..hi: seconds a ledge takes, ride: seconds more for a ride.
 */
export const PACES = {
  easy: { name: 'Easy', fail: 0.03, grow: 0.0045, gold: 0.32, lo: 2.8, hi: 5.2, ride: 7 },
  hard: { name: 'Hard', fail: 0.05, grow: 0.0075, gold: 0.26, lo: 2.3, hi: 4.2, ride: 7 },
  rush: { name: 'Rush', fail: 0.04, grow: 0.006, gold: 0.3, lo: 2.2, hi: 3.8, ride: 0 }, // the clock stops on rides
};
export const paceOf = (p) => (Object.hasOwn(PACES, p) ? p : 'easy');
const MOST = 400; // ledges a computer bird can ever get to

/**
 * A computer bird's whole run, worked out from the room's seed: every phone gets the same one. ledges[i]: when it cleared
 * ledge i (seconds from the start), and how; a: when it got there, d: how long the ledge took it (a ride comes after), for
 * its ghost (ghosts.js). out: where, when and why it went out, and a: when it got to that ledge.
 */
export function botRun(seed, k, pace = 'easy') {
  const P = PACES[paceOf(pace)], r = makeRng(hashString(`${seed}/pack/${k}/${paceOf(pace)}`)).next;
  const skill = 0.8 + r() * 0.45; // some computer birds are better than others
  const ledges = [];
  let t = 1.2 + r() * 1.4, golds = 0, best = null, clock = RUSH.seconds, out = null;
  for (let i = 0; i < MOST && !out; i++) {
    const step = P.lo + r() * (P.hi - P.lo), ride = (i + 1) % WORLD === 0 ? P.ride : 0, risk = Math.min(0.65, (P.fail + P.grow * i) / skill);
    if (pace === 'rush' && step > clock) { out = { t: t + clock, cause: 'time', a: t }; break; }
    if (r() < risk || i === MOST - 1) { out = { t: t + step * (0.45 + r() * 0.3), cause: r() < 0.55 ? 'fell' : 'fox', a: t }; break; }
    const gold = r() < Math.min(0.7, P.gold * skill), cm = gold ? 0.2 + r() * 5.5 : 6 + r() * 70, a = t;
    t += step + ride;
    if (pace === 'rush') clock += (gold ? RUSH.gold : 0) - step;
    if (gold) golds++;
    if (best === null || cm < best) best = cm;
    ledges.push({ t, gold, cm: Math.round(cm * 100) / 100, a, d: step });
  }
  return { k, skill, ledges, out: { ...out, score: ledges.length, golds, best: best === null ? null : Math.round(best * 100) / 100 } };
}
/** Where a computer bird is, t seconds in. out: it has gone out by now (the host still has the last word). */
export function botAt(plan, t) {
  let score = 0, golds = 0, best = null;
  for (const l of plan.ledges) {
    if (l.t > t) break;
    score++;
    if (l.gold) golds++;
    if (best === null || l.cm < best) best = l.cm;
  }
  return { score, golds, best, out: t >= plan.out.t };
}

/** One bird's line: { score: jumps, golds, best: closest stop cm or null, out, order: when it went out (0 first), cause }. */
export const freshBird = () => ({ score: 0, golds: 0, best: null, out: false, order: -1, cause: '' });
const closest = (b) => (b.best == null ? Infinity : b.best);
/** Better first: further, then more golds, then the closest stop, then still running, then out later. */
export function compareBirds(a, b) {
  return b.score - a.score || b.golds - a.golds || closest(a) - closest(b) || (a.out ? 1 : 0) - (b.out ? 1 : 0) || b.order - a.order;
}
/** Everybody in order, best first, with places. Level on jumps, golds and closest stop: the same place. */
export function rankPack(birds) {
  const list = birds.map((b, k) => ({ ...b, k })).sort((a, b) => compareBirds(a, b) || a.k - b.k);
  list.forEach((s, j) => {
    const p = list[j - 1];
    s.place = p && p.score === s.score && p.golds === s.golds && closest(p) === closest(s) ? p.place : j + 1;
  });
  return list;
}
/** Jumps the last bird standing needs to win: one more than anybody else made. */
export const toWin = (birds, k) => Math.max(0, ...birds.filter((_, j) => j !== k).map((b) => b.score)) + 1;
/**
 * Is it over, and who won? -1: not yet. Everybody out: the top of the standings. One left: they win once they are past
 * everybody else's jumps, and run on until then.
 */
export function packWinner(birds) {
  const alive = birds.map((b, k) => (b.out ? -1 : k)).filter((k) => k >= 0);
  if (!alive.length) return rankPack(birds)[0].k;
  if (alive.length === 1 && birds[alive[0]].score >= toWin(birds, alive[0])) return alive[0];
  return -1;
}
/** Who is in front: the most jumps, then golds. -1 if nobody has a jump yet, or the front is shared. */
export function leaderOf(birds) {
  const list = rankPack(birds);
  if (!list[0].score || (list[1] && list[1].score === list[0].score && list[1].golds === list[0].golds)) return -1;
  return list[0].k;
}
/** What a phone says about a bird, checked: an odd or old message can't break anything. null: no good. */
export function readBird(x) {
  if (!Array.isArray(x)) return null;
  const [score, golds, best] = x;
  if (!Number.isInteger(score) || score < 0 || score > 5000 || !Number.isInteger(golds) || golds < 0 || golds > score + 1) return null;
  if (best !== null && !(Number.isFinite(best) && best >= 0 && best < 5000)) return null;
  return { score, golds, best };
}
/** How a bird went out, as in "Blue fell!" */
export const CAUSES = { fell: 'fell', fox: 'got caught', time: 'ran out of time', left: 'left', gone: 'lost the line' };
export const causeOf = (c) => (Object.hasOwn(CAUSES, c) ? c : 'fell');
