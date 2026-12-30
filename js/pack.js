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
 * A computer bird's run, worked out from the room's seed: every phone gets the same one. ledges[i]: when it cleared
 * ledge i (seconds from the start), and how; a: when it began the go that cleared it, d: how long that go took (a ride
 * comes after), for its ghost (ghosts.js). out: where, when and why it went out, and a: when it got to that ledge; null
 * while it is still running and nobody has dealt that far.
 *
 * It is dealt a ledge at a time (dealBot), each at a tempo: how long its goes take, as a percent of its own pace. At 100
 * every time, it is the run every phone has always played (botRun). The tempo only ever stretches or shortens the time a
 * go takes, and a little the chance of a gold: never which ledge it goes out on, so a computer bird keeps its character.
 */
export function botPlan(seed, k, pace = 'easy') {
  const p = paceOf(pace), r = makeRng(hashString(`${seed}/pack/${k}/${p}`)).next;
  const skill = 0.8 + r() * 0.45; // some computer birds are better than others
  const t = 1.2 + r() * 1.4, plan = { k, skill, ledges: [], out: null };
  if (p === 'rush') plan.start = t; // its clock starts running here
  // How far it has got, for the next deal. Not enumerable: a plan compares and copies as the plain run it always was.
  Object.defineProperty(plan, 'deal', { value: { r, pace: p, t, golds: 0, best: null, clock: RUSH.seconds, combo: 0, tempos: [] }, enumerable: false });
  return plan;
}
/** The tempos a plan may be dealt at, in percent: slower than 100 is a longer think, faster a quicker one. */
export const TEMPO = { min: 70, max: 200 };
export const tempoOf = (f) => (Number.isInteger(f) && f >= TEMPO.min && f <= TEMPO.max ? f : 100);
const finish = (plan, out) => { const s = plan.deal; plan.out = { ...out, score: plan.ledges.length, golds: s.golds, best: s.best === null ? null : Math.round(s.best * 100) / 100 }; return false; };
/** It plays it safe when it is held back (a little less greedy for gold): only past its own pace, so never with no band. */
const safer = (f, pace) => { const pull = f / BAND.base[pace]; return pull > 1 ? Math.max(0.8, 1 - (pull - 1) / 2.5) : 1; };
/**
 * Deal the plan's next ledge at tempo f (percent). Every phone that deals the same tempos in the same order gets the same
 * run. Returns true while it is still running, false once it is out (plan.out says where, when and why).
 */
export function dealBot(plan, f = 100) {
  const s = plan.deal;
  if (plan.out || !s) return false;
  f = tempoOf(f);
  s.tempos.push(f);
  const P = PACES[s.pace], r = s.r, i = plan.ledges.length, x = f / 100, push = (gold, cm, a, d, extra = {}) => {
    if (gold) s.golds++;
    if (s.best === null || cm < s.best) s.best = cm;
    plan.ledges.push({ t: s.t, gold, cm: Math.round(cm * 100) / 100, a, d, ...extra });
  };
  if (s.pace !== 'rush') {
    const step = (P.lo + r() * (P.hi - P.lo)) * x, ride = (i + 1) % WORLD === 0 ? P.ride : 0, risk = Math.min(0.65, (P.fail + P.grow * i) / plan.skill);
    if (r() < risk || i === MOST - 1) return finish(plan, { t: s.t + step * (0.45 + r() * 0.3), cause: r() < 0.55 ? 'fell' : 'fox', a: s.t });
    const gold = r() < Math.min(0.7, P.gold * plan.skill) * safer(f, s.pace), cm = gold ? 0.2 + r() * 5.5 : 6 + r() * 70, a = s.t;
    s.t += step + ride;
    push(gold, cm, a, step);
    return true;
  }
  // Rush, played as a person plays it: a miss costs RUSH.miss seconds and it has another go at the same ledge, a gold adds
  // time (more for a streak, more in the last seconds), and the clock stops on rides. It is out only when its clock is.
  // ledges[i].c: seconds left on its clock when it cleared ledge i, for the strip.
  const risk = Math.min(0.6, (P.fail * 2.5 + P.grow * i) / plan.skill);
  if (i >= MOST) return finish(plan, { t: s.t, cause: 'time', a: s.t });
  for (let tries = 0; ; tries++) {
    const step = (P.lo + r() * (P.hi - P.lo)) * x;
    if (step > s.clock) return finish(plan, { t: s.t + s.clock, cause: 'time', a: s.t });
    if (tries < 6 && r() < risk) { // a miss: back to the start of the ledge, and 3 s off the clock
      const lost = step * (0.5 + r() * 0.3);
      s.t += lost; s.clock -= lost + RUSH.miss; s.combo = 0;
      if (s.clock <= 0) return finish(plan, { t: s.t, cause: 'time', a: s.t - lost }); // the penalty empties the clock
      continue;
    }
    const gold = r() < Math.min(0.7, P.gold * plan.skill) * safer(f, s.pace), cm = gold ? 0.2 + r() * 5.5 : 6 + r() * 70, a = s.t;
    s.clock -= step;
    s.combo = gold ? s.combo + 1 : 0;
    if (gold) s.clock += rushGold(s.combo, s.clock);
    s.t += step + ((i + 1) % WORLD === 0 ? P.ride : 0);
    push(gold, cm, a, step, { c: Math.round(s.clock * 100) / 100 });
    return true;
  }
}
/** When a plan starts its next ledge (seconds on the room's clock), and which one. null: it is out, or fully dealt. */
export const botNext = (plan) => (plan.out || !plan.deal ? null : { i: plan.ledges.length, at: plan.deal.t });
/** The tempos a plan was dealt at, in order. */
export const botTempos = (plan) => plan.deal?.tempos.slice() ?? [];
/** A computer bird's whole run at its own pace, as every phone has always played it: no rubber band. */
export function botRun(seed, k, pace = 'easy') {
  const plan = botPlan(seed, k, pace);
  while (dealBot(plan, 100));
  return plan;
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
  const end = plan.out?.t ?? Infinity, at = { score, golds, best, out: t >= end };
  if (plan.start == null) return at;
  // Rush: its clock. Past the last ledge dealt, it runs down from there (and never further than where it went out).
  if (last?.c != null) at.left = at.out ? 0 : Math.max(0, Math.min(end - t, last.c - Math.max(0, t - last.t)));
  else at.left = at.out ? 0 : Math.max(0, Math.min(end - t, RUSH.seconds - Math.max(0, t - plan.start))); // before its first ledge: its clock runs from the start
  return at;
}

/* ---------- the rubber band: computer birds keep it close ----------
   A computer bird that gets ahead of the people takes its time (a longer think, and it plays it a bit safer); one that falls
   well behind all of them hurries a little. Only the pace of its goes changes, never how far it gets: the ledge each one
   goes out on is still its own, from the seed, so a really good player still outlasts them and a bad run still loses.
   The host deals each computer bird's next ledge a moment before it starts it (BAND.lead seconds), from the jumps of the
   people still running as the host knows them, and tells every phone the tempo ('xt'). Every phone deals the same tempos
   in the same order (dealBot), so every phone has the same run, table and ghosts. */
export const BAND = {
  /** Its own pace, by the game's pace: people take longer than a computer bird's bare go (they look before they press). */
  base: { easy: 116, hard: 132, rush: 138 },
  /** Ahead of the front person by 1, 2, 3 or more jumps: this much slower. */
  ahead: [100, 120, 140, 155],
  /** Behind the last person by 2 or 3 or more: this much quicker (1 behind is still with them). */
  behind: [100, 100, 88, 80],
  /** Seconds before it starts a ledge that the host deals it, so every phone hears in time. */
  lead: 1.5,
};
/**
 * The tempo for a computer bird's next ledge, in percent: its pace, pulled by how it stands against the people still
 * running. jumps: its jumps so far. people: the jumps of each person still running (none: no pull, it runs at its pace).
 */
export function bandTempo(jumps, people, pace = 'easy') {
  const base = BAND.base[paceOf(pace)];
  if (!people?.length) return base;
  const ahead = jumps - Math.max(...people), behind = Math.min(...people) - jumps, at = (list, d) => list[Math.max(0, Math.min(list.length - 1, d))];
  const pull = ahead > 0 ? at(BAND.ahead, ahead) : behind > 0 ? at(BAND.behind, behind) : 100;
  return Math.max(TEMPO.min, Math.min(TEMPO.max, Math.round((base * pull) / 100)));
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
