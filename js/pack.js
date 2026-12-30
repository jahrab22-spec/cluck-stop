// Endless online, and the two races built on it: two to four phones run the same endless ledges at the same time, each at
// their own pace, with the others as ghosts. Each game has its own win rule (GAMES):
//   Endless: fall, get caught (or, in Rush, run out of time) and you are out. The last bird standing wins as soon as they
//     are past everybody else's ledge. If everybody is out, the furthest wins, then the most golds, then the closest stop.
//   Rush race: everybody's own 60-second Rush. When every clock is out, the most jumps wins, then the most golds; level on
//     both is a draw. Whoever leaves or loses the line comes after everybody who played to the end.
//   Last bird: Hard ledges. The first to fall is out, and the last bird standing wins at once.
// Only the sums are here, so every phone works them out the same way, and they can be tested.
import { makeRng, hashString } from './rng.js';
import { RUSH, rushGold } from './rules.js';

const WORLD = 10; // ledges in a world: a ride at the end of each one (levels.js)
/**
 * How each pace plays for a computer bird. fail: the chance of going out on the first ledge, grow: how much harder each
 * ledge after that is, gold: the chance of a gold, lo..hi: seconds a ledge takes, ride: seconds more for a ride.
 */
export const PACES = {
  easy: { name: 'Easy', fail: 0.03, grow: 0.0045, gold: 0.32, lo: 2.8, hi: 5.2, ride: 7 },
  hard: { name: 'Hard', fail: 0.05, grow: 0.0075, gold: 0.26, lo: 2.3, hi: 4.2, ride: 7 },
  rush: { name: 'Rush', fail: 0.04, grow: 0.006, gold: 0.3, lo: 2.2, hi: 3.8, ride: 7 }, // the Rush clock stops on rides, the room's doesn't
};
export const paceOf = (p) => (Object.hasOwn(PACES, p) ? p : 'easy');
/**
 * The games played on these endless ledges, online. pace: the one it is always played at (Endless lets the host pick).
 * ver: the PROTOCOL a phone needs for it; an older phone is asked to update.
 */
export const GAMES = {
  endless: { name: 'Endless', pace: null, ver: 10 },
  rush: { name: 'Rush race', pace: 'rush', ver: 10 },
  last: { name: 'Last bird', pace: 'hard', ver: 10 },
};
export const packGameOf = (g) => (Object.hasOwn(GAMES, g) ? g : 'endless');
export const isPackGame = (g) => Object.hasOwn(GAMES, g);
/** The pace a game is played at: a race has its own, Endless the one picked. */
export const paceFor = (game, pace) => GAMES[packGameOf(game)].pace ?? paceOf(pace);
const went = (c) => c === 'left' || c === 'gone'; // left the game, rather than played it to the end
const MOST = 400; // ledges a computer bird can ever get to

/**
 * A computer bird's whole run, worked out from the room's seed: every phone gets the same one. ledges[i]: when it cleared
 * ledge i (seconds from the start), and how; a: when it began the go that cleared it, d: how long that go took (a ride
 * comes after), for its ghost (ghosts.js). out: where, when and why it went out, and a: when it got to that ledge.
 */
export function botRun(seed, k, pace = 'easy') {
  if (paceOf(pace) === 'rush') return rushRun(seed, k);
  const P = PACES[paceOf(pace)], r = makeRng(hashString(`${seed}/pack/${k}/${paceOf(pace)}`)).next;
  const skill = 0.8 + r() * 0.45; // some computer birds are better than others
  const ledges = [];
  let t = 1.2 + r() * 1.4, golds = 0, best = null, out = null;
  for (let i = 0; i < MOST && !out; i++) {
    const step = P.lo + r() * (P.hi - P.lo), ride = (i + 1) % WORLD === 0 ? P.ride : 0, risk = Math.min(0.65, (P.fail + P.grow * i) / skill);
    if (r() < risk || i === MOST - 1) { out = { t: t + step * (0.45 + r() * 0.3), cause: r() < 0.55 ? 'fell' : 'fox', a: t }; break; }
    const gold = r() < Math.min(0.7, P.gold * skill), cm = gold ? 0.2 + r() * 5.5 : 6 + r() * 70, a = t;
    t += step + ride;
    if (gold) golds++;
    if (best === null || cm < best) best = cm;
    ledges.push({ t, gold, cm: Math.round(cm * 100) / 100, a, d: step });
  }
  return { k, skill, ledges, out: { ...out, score: ledges.length, golds, best: best === null ? null : Math.round(best * 100) / 100 } };
}
/**
 * A computer bird's Rush, played as a person plays it: a miss costs RUSH.miss seconds and it has another go at the same
 * ledge, a gold adds time (more for a streak, more in the last seconds), and the clock stops on rides. It is out only when
 * its clock is. ledges[i].c: seconds left on its clock when it cleared ledge i, for the strip.
 */
function rushRun(seed, k) {
  const P = PACES.rush, r = makeRng(hashString(`${seed}/pack/${k}/rush`)).next;
  const skill = 0.8 + r() * 0.45;
  const ledges = [];
  let t = 1.2 + r() * 1.4, golds = 0, best = null, clock = RUSH.seconds, combo = 0, out = null;
  const start = t; // its clock starts running here
  for (let i = 0; i < MOST && !out; i++) {
    const risk = Math.min(0.6, (P.fail * 2.5 + P.grow * i) / skill);
    for (let tries = 0; !out; tries++) {
      const step = P.lo + r() * (P.hi - P.lo);
      if (step > clock) { out = { t: t + clock, cause: 'time', a: t }; break; }
      if (tries < 6 && r() < risk) { // a miss: back to the start of the ledge, and 3 s off the clock
        const lost = step * (0.5 + r() * 0.3);
        t += lost; clock -= lost + RUSH.miss; combo = 0;
        if (clock <= 0) out = { t, cause: 'time', a: t - lost }; // the penalty empties the clock
        continue;
      }
      const gold = r() < Math.min(0.7, P.gold * skill), cm = gold ? 0.2 + r() * 5.5 : 6 + r() * 70, a = t;
      clock -= step;
      combo = gold ? combo + 1 : 0;
      if (gold) clock += rushGold(combo, clock);
      t += step + ((i + 1) % WORLD === 0 ? P.ride : 0);
      if (gold) golds++;
      if (best === null || cm < best) best = cm;
      ledges.push({ t, gold, cm: Math.round(cm * 100) / 100, a, d: step, c: Math.round(clock * 100) / 100 });
      break;
    }
  }
  return { k, skill, start, ledges, out: { ...out, score: ledges.length, golds, best: best === null ? null : Math.round(best * 100) / 100 } };
}
/** Where a computer bird is, t seconds in. out: it has gone out by now (the host still has the last word). left: its Rush clock. */
export function botAt(plan, t) {
  let score = 0, golds = 0, best = null, last = null;
  for (const l of plan.ledges) {
    if (l.t > t) break;
    score++;
    if (l.gold) golds++;
    if (best === null || l.cm < best) best = l.cm;
    last = l;
  }
  const at = { score, golds, best, out: t >= plan.out.t };
  if (plan.out.cause === 'time' && last?.c != null) at.left = at.out ? 0 : Math.max(0, Math.min(plan.out.t - t, last.c - Math.max(0, t - last.t)));
  else if (plan.out.cause === 'time' && plan.start != null) at.left = at.out ? 0 : Math.max(0, Math.min(plan.out.t - t, RUSH.seconds - Math.max(0, t - plan.start))); // before its first ledge: its clock runs from the start
  return at;
}

/** One bird's line: { score: jumps, golds, best: closest stop cm or null, out, order: when it went out (0 first), cause }. */
export const freshBird = () => ({ score: 0, golds: 0, best: null, out: false, order: -1, cause: '' });
const closest = (b) => (b.best == null ? Infinity : b.best);
const runs = (b) => (b.out ? 1 : 0);
/**
 * Better first. Endless: further, then more golds, then the closest stop, then still running, then out later.
 * Rush race: whoever played to the end, then more jumps, then more golds. Last bird: still standing, then out later.
 */
export function compareBirds(a, b, game = 'endless') {
  if (game === 'rush') return (went(a.cause) ? 1 : 0) - (went(b.cause) ? 1 : 0) || b.score - a.score || b.golds - a.golds || runs(a) - runs(b) || b.order - a.order;
  if (game === 'last') return runs(a) - runs(b) || b.order - a.order || b.score - a.score || b.golds - a.golds || closest(a) - closest(b);
  return b.score - a.score || b.golds - a.golds || closest(a) - closest(b) || runs(a) - runs(b) || b.order - a.order;
}
/** Level, so the same place. Last bird: everybody still standing is level; once out, each has a place of its own. */
const level = (p, s, game) => (game === 'rush' ? went(p.cause) === went(s.cause) && p.score === s.score && p.golds === s.golds
  : game === 'last' ? !p.out && !s.out
    : p.score === s.score && p.golds === s.golds && closest(p) === closest(s));
/** Everybody in order, best first, with places. */
export function rankPack(birds, game = 'endless') {
  const g = packGameOf(game), list = birds.map((b, k) => ({ ...b, k })).sort((a, b) => compareBirds(a, b, g) || a.k - b.k);
  list.forEach((s, j) => {
    const p = list[j - 1];
    s.place = p && level(p, s, g) ? p.place : j + 1;
  });
  return list;
}
/** Jumps the last bird standing needs to win: one more than anybody else made. */
export const toWin = (birds, k) => Math.max(0, ...birds.filter((_, j) => j !== k).map((b) => b.score)) + 1;
/**
 * Is it over, and who won? -1: not yet. Everybody out: the top of the standings.
 * Endless, one left: they win once they are past everybody else's jumps, and run on until then.
 * Rush race: not until every clock is out. Last bird: the one left wins at once.
 */
export function packWinner(birds, game = 'endless') {
  const g = packGameOf(game), alive = birds.map((b, k) => (b.out ? -1 : k)).filter((k) => k >= 0);
  if (!alive.length) return rankPack(birds, g)[0].k;
  if (g === 'last' && alive.length === 1 && birds.length > 1) return alive[0];
  if (g === 'endless' && alive.length === 1 && birds[alive[0]].score >= toWin(birds, alive[0])) return alive[0];
  return -1;
}
/** Everybody who won: one, or in a Rush race everybody level at the top (a draw). Empty: not over yet. */
export function packWinners(birds, game = 'endless') {
  const g = packGameOf(game), w = packWinner(birds, g);
  if (w < 0) return [];
  if (g !== 'rush') return [w];
  return rankPack(birds, g).filter((s) => s.place === 1).map((s) => s.k);
}
/** Who is in front: the most jumps, then golds. -1 if nobody has a jump yet, or the front is shared. */
export function leaderOf(birds) {
  const list = rankPack(birds);
  if (!list[0].score || (list[1] && list[1].score === list[0].score && list[1].golds === list[0].golds)) return -1;
  return list[0].k;
}
/** Who just passed whom, for "Ann passed you!": pairs [k, j] where k went from level with or behind j to in front. */
export function passes(was, now) {
  const out = [];
  for (let k = 0; k < now.length; k++) for (let j = 0; j < now.length; j++) if (k !== j && now[k] > now[j] && was[k] <= was[j] && now[j] > 0) out.push([k, j]);
  return out;
}
/**
 * A few lines about the game for the end card, so there is something to want back: the closest stop, the most golds, and
 * how near you came to the bird above you. names: one per lane. me: your lane.
 */
export function recapPack(birds, names, me, game = 'endless') {
  const g = packGameOf(game), list = rankPack(birds, g), lines = [], who = (k) => (k === me ? 'You' : names[k] ?? 'Them');
  const stops = birds.map((b, k) => ({ k, cm: b.best })).filter((s) => s.cm != null).sort((a, b) => a.cm - b.cm);
  if (stops.length) lines.push(`Closest stop: ${who(stops[0].k)}, ${stops[0].cm < 0.05 ? '0.0' : stops[0].cm.toFixed(1)} cm`);
  const gold = [...birds.keys()].sort((a, b) => birds[b].golds - birds[a].golds);
  if (birds[gold[0]]?.golds > 0 && (gold.length < 2 || birds[gold[1]].golds < birds[gold[0]].golds)) lines.push(`Most golds: ${who(gold[0])} ★${birds[gold[0]].golds}`);
  const j = list.findIndex((s) => s.k === me), mine = list[j], above = j > 0 ? list[j - 1] : null;
  if (mine && above && above.place < mine.place && g !== 'last' && !went(mine.cause)) {
    const d = above.score - mine.score;
    if (d === 0) lines.push(`Level on jumps with ${who(above.k)}: ${g === 'rush' ? 'golds' : 'golds or the closest stop'} split you`);
    else if (d > 0 && d <= 2) lines.push(`Just ${d} ${d === 1 ? 'jump' : 'jumps'} off ${who(above.k)}`);
  }
  return lines.slice(0, 3);
}
/**
 * A short print of the first few ledges. A guest checks it against the host's before it plays, so a phone that builds
 * different ledges (another levels.js under the same protocol) is asked to update instead of racing on other ledges.
 */
export function ledgePrint(ledges) {
  return ledges.map((L) => [L.edge0 ?? L.edge, L.cliff, L.world].map((v) => (Number.isFinite(v) ? Math.round(v * 100) : 0)).join('.')).join('/');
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
