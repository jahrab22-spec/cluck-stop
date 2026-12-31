// Duel: two to four birds on one ledge, a lane each, all running at once. Stop closest to the edge without falling and you win.
import { THREE } from './gfx.js';
import { makeBird } from './birds.js';
import { makeRng, hashString } from './rng.js';
import { runPath, skidPath, judge, edgeCm, ticksToReach, stopPoint, TICKS_PER_MS, CM_PER_UNIT, isZero, springHeight, flightHeight, AIR_TICKS, PAD_HEIGHT, LOOP_R } from './physics.js';
import { makeLedge, clashes, windows, WORLD } from './levels.js';
import { BIOMES } from './world.js';
import { isFresh } from './pieces.js';

export const SIDES = [{ name: 'Red', color: '#ff3b3b' }, { name: 'Blue', color: '#2f7bff' }, { name: 'Green', color: '#35c04a' }, { name: 'Pink', color: '#ff62b8' }];
export const DUO_WINS = 3;
export const MAX_PLAYERS = 4;
/** How long a match is: first to this many round wins. */
export const MATCH_LENGTHS = [1, 3, 5, 7];
const Z = 0.52;
/** Where each bird's lane is, across the ledge. Two keep the lanes they always had. */
export const laneZ = (k, n) => (n <= 2 ? (k ? Z : -Z) : (k - (n - 1) / 2) * (n === 3 ? 0.8 : 0.6));
/** With more than two, the birds are a little smaller so that four fit side by side. */
export const birdSize = (n) => (n <= 2 ? 1 : n === 3 ? 0.88 : 0.8);
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
const smooth = (x) => x * x * (3 - 2 * x);
const gauss = (r = Math.random) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());
/**
 * What can turn up in a duel: everything that every bird can share fairly at once. Left out: what moves on its own clock
 * (sliding or crumbling planks, gates, tides, drawbridges, carts), what throws you in the air (springs, nets, loops,
 * portals), what hides the brink (fog, lights out), and what changes one bird but not another (the mega pill).
 */
export const DUEL_KINDS = ['water', 'ice', 'mud', 'hill', 'boost', 'wind', 'belt', 'chili', 'crates', 'gap'];
const fits = (list) => list.every((x, i) => list.slice(i + 1).every((y) => !clashes(x, y)));
const combos = (k, from = 0) => (k === 0 ? [[]] : DUEL_KINDS.slice(from).flatMap((x, i) => combos(k - 1, from + i + 1).map((rest) => [x, ...rest]))).filter(fits);
/** Mixed deals one or two things a round; Chaos two or three. */
export const MIX_POOL = [...combos(1), ...combos(2)];
export const CHAOS_POOL = [...combos(2), ...combos(3)];
/** Kept for older callers: the plain grass first round. */
export const DUO_FLOORS = [[], ...MIX_POOL];
export const CHAOS_FLOORS = CHAOS_POOL;
/** Which floors a match deals. Plain: grass only, pure nerve (but the run and the plank still change). */
export const FLOOR_MIXES = { mix: { name: 'Mixed', line: 'A new floor each round. Whoever did worst picks it.' }, chaos: { name: 'Chaos', line: 'Two or three floors at once, every round.' }, crazy: { name: 'Crazy', line: 'Trampolines, bouncy nets, portals and loops, every round.' }, plain: { name: 'Plain', line: 'Just grass. Nothing to blame but your thumb.' } };
/* ---------- wild Chaos (fresh seeds only, protocol 7) ---------- */
/**
 * Chaos on a match with a fresh seed deals set pieces made for a plank every lane shares, between the usual two-and-three
 * floor mixes: a wormhole over a hole, a haystack that catches the slow, a barrel that steals your speed, a long jump.
 * Older seeds deal exactly the Chaos they always did, so an older phone never builds a different plank.
 */
export const WILD_POOL = [
  ['warp'], ['warp', 'ice'], ['warp', 'wind'], ['warp', 'hill'],
  ['hay'], ['hay', 'water'], ['boost', 'hay'], ['chili', 'hay'], ['crates', 'hay'], ['belt', 'hay'], ['hay', 'wind'],
  ['barrel', 'ice'], ['barrel', 'water'], ['barrel', 'gap'], ['barrel', 'hill'], ['barrel', 'wind'], ['barrel', 'belt'],
  ['boost', 'gap', 'long'], ['gap', 'long', 'wind'], ['crates', 'gap', 'long'], ['gap', 'hill', 'long'],
];
const wild = (seed, mix) => mix === 'chaos' && isFresh(seed);
/** Set pieces and the old mixes taking turns, so a wild round is never far away and no two rounds feel the same. */
function wildDeck(seed) {
  const rng = makeRng(hashString(`${seed}/wild`)), deal = (pool) => { const left = [...pool], out = []; while (left.length) out.push(...left.splice(rng.int(0, left.length - 1), 1)); return out; };
  const a = deal(WILD_POOL), b = deal(CHAOS_POOL.filter((f) => f.length === 3)), out = [];
  for (let k = 0; k < Math.max(a.length, b.length); k++) { if (a[k]) out.push(a[k]); if (k % 2 && b[k]) out.push(b[k]); }
  return out;
}
/* ---------- end wild Chaos ---------- */
/* ---------- Crazy floors (protocol 9) ---------- */
/**
 * Crazy: every round something that throws you about, on a plank every lane shares: trampolines, bouncy nets, portals and
 * loops, sometimes with ice, wind, chilli or a hole in the plank, plus the wild Chaos set pieces. Every bird runs the same
 * path, so the same timing still gives the same stop; each one is checked fair before it is dealt (duoLedge).
 */
export const AIRBORNE = ['spring', 'net', 'portal', 'loop'];
export const CRAZY_POOL = [
  ['spring'], ['spring', 'ice'], ['spring', 'water'], ['spring', 'wind'], ['spring', 'hill'], ['spring', 'chili'],
  ['net'], ['net', 'wind'], ['net', 'hill'], ['net', 'chili'], ['net', 'gap', 'long'],
  ['portal'], ['portal', 'ice'], ['portal', 'water'], ['portal', 'wind'], ['portal', 'crates'], ['portal', 'gap'], ['portal', 'chili'], ['portal', 'belt'],
  ['loop'], ['loop', 'chili'], ['loop', 'gap'],
  ['warp'], ['warp', 'ice'], ['boost', 'gap', 'long'], ['spring', 'hay'],
];
const airborne = (f) => f.some((x) => AIRBORNE.includes(x));
/** What to do on each of the Crazy things, said on screen the first few times. */
export const AIR_TIPS = {
  spring: 'Trampoline: let go before it, or you fly off',
  net: 'Net: hold on through it, let go in the air when the ring turns gold',
  portal: 'Portal: in at the blue one, out at the orange one, just as fast',
  loop: 'Loop: hold on to get round, let go on the way',
};
/* ---------- end Crazy floors ---------- */
const keyOf = (f) => [...f].sort().join();
const KNOWN = new Set([[], ...MIX_POOL, ...CHAOS_POOL, ...WILD_POOL, ...CRAZY_POOL].map(keyOf));
export const knownFloor = (f) => Array.isArray(f) && f.every((x) => typeof x === 'string') && KNOWN.has(keyOf(f));

const FLOORS = { water: ['Water', '#3fa8f0'], ice: ['Ice', '#c9f3ff'], mud: ['Mud', '#8d5732'], hill: ['Hills', '#4fa52a'], boost: ['Boost', '#27d3ff'], wind: ['Wind', '#dfe9f5'], belt: ['Belt', '#59607c'], chili: ['Chilli', '#ff5a1f'], crates: ['Crates', '#d9a05b'], gap: ['Broken plank', '#6b4424'],
  warp: ['Wormhole', '#9a6bff'], hay: ['Haystack', '#f2cf63'], barrel: ['Barrel', '#d68c48'], // wild Chaos
  spring: ['Trampoline', '#ff7a3d'], net: ['Bouncy net', '#ff62b8'], portal: ['Portals', '#4fb8ff'], loop: ['Loop', '#ffd21f'] }; // Crazy
const shown = (list) => list.filter((f) => f !== 'long').map((f) => (f === 'gap' && list.includes('long') ? ['Long jump', '#4a2e18'] : FLOORS[f]));
/** What a floor is called, and its colours for the card. */
export const floorName = (list) => (list.length ? shown(list).map((f) => f[0]).join(' + ') : 'Grass');
export const floorColors = (list) => (list.length ? shown(list).map((f) => f[1]) : ['#7ed13f']);
/** A match's own shuffled deck of floors. Cards are dealt from it in turn, so nothing comes round twice in a match. */
function deckFor(seed, mix) {
  if (wild(seed, mix)) return wildDeck(seed);
  const rng = makeRng(hashString(`${seed}/deck/${mix}`)), left = [...(mix === 'chaos' ? CHAOS_POOL : mix === 'crazy' ? CRAZY_POOL : MIX_POOL)], out = [];
  while (left.length) out.push(...left.splice(rng.int(0, left.length - 1), 1));
  return out;
}
/** What the first round is played on. */
export const firstFloor = (seed, mix = 'mix') => (mix === 'plain' ? [] : deckFor(seed, mix)[0]);
/** The three floors to choose from next. The same on every phone, never the one you just had, and new every round. */
export function floorCards(seed, round, had, mix = 'mix') {
  if (mix === 'plain') return [[]];
  const deck = deckFor(seed, mix), out = [];
  for (let k = 1 + round * 3; out.length < 3; k++) { const f = deck[k % deck.length]; if (keyOf(f) !== keyOf(had) && !out.some((o) => keyOf(o) === keyOf(f))) out.push(f); }
  return out;
}

/**
 * The shape of a round's ledge, apart from its floor: how far you run, how fast, how big the plank is and where in the world
 * you are. Seeded by the match and the round, so every phone builds the same one from the plan it already shares.
 */
export function duoShape(seed, round, decider = false, game = 'classic') {
  if (game === 'stampede') return herdShape(seed, round);
  const rng = makeRng(hashString(`${seed}/shape${round}`));
  const level = decider ? rng.int(15, 24) : rng.int(4, Math.min(20, 11 + round * 2)); // speed and nerve
  const length = rng.pick([7, 8, 9.5, 11, 12.5, 14, 16]) + rng.range(0, 0.9); // the run-up
  const size = decider ? rng.pick([0.68, 0.75, 0.85]) : rng.pick([0.68, 0.8, 0.9, 1, 1, 1.15, 1.35, 1.6]); // the plank
  const world = rng.int(0, BIOMES.length - 1);
  return { level, length, size, world };
}
/**
 * Stampede: one ledge after another, harder each time (faster, a smaller window to let go in), with a new world every
 * HERD_WORLD ledges in an order of the match's own. The first two are big and gentle, to get everybody going.
 */
export const HERD_WORLD = 5;
export function herdShape(seed, round) {
  const rng = makeRng(hashString(`${seed}/herd${round}`)), worlds = makeRng(hashString(`${seed}/herd/worlds`)), order = BIOMES.map((_, k) => k);
  for (let k = order.length - 1; k > 0; k--) { const j = worlds.int(0, k); [order[k], order[j]] = [order[j], order[k]]; }
  const level = Math.min(44, 2 + Math.floor(round * 1.4) + rng.int(0, 2));
  const length = rng.pick([7, 8, 9.5, 11, 12.5, 14]) + rng.range(0, 0.9);
  const late = Math.max(0.55, 1 - 0.02 * Math.max(0, round - 28)); // once it is as fast as it gets, the plank shrinks a little every ledge, so a stampede always ends
  const size = round < 2 ? 1.25 : rng.pick([0.8, 0.9, 1, 1, 1.15, 1.35]) * late;
  return { level, length, size, world: order[Math.floor(round / HERD_WORLD) % order.length] };
}
/** A round's ledge: the same on every phone, for the same plan. */
export function duoLedge({ seed, round, floor, decider, game }) {
  const shape = duoShape(seed, round, decider, game);
  const build = (k) => ({ ...makeLedge(`${seed}/duo${round}${k ? `/${k}` : ''}`, shape.level, { features: floor, length: shape.length, size: shape.size }), i: round * WORLD, world: shape.world, shape });
  if (!airborne(floor)) return build(0); // everything from before Crazy is built exactly as it always was
  // Crazy: a few tries for one that is fair to every lane (later always further, room to land, a gold, holding on falls).
  let best = null, most = -1;
  for (let k = 0; k < 8; k++) {
    const L = build(k), w = windows(L);
    if (w.monotone && w.lastFalls && w.safeMs >= 55 && w.goldMs >= 14 && L.edge - L.cliff < 7.5) return L;
    if (w.monotone && w.safeMs > most) { best = L; most = w.safeMs; }
  }
  return best ?? build(0);
}
/** A few words on what makes this round different, for the banner. */
export function roundLine(L) {
  const bits = [], plank = L.edge - L.cliff;
  if (L.cliff < 9) bits.push('short run'); else if (L.cliff > 14) bits.push('long run');
  if (plank < 1.05) bits.push('tiny plank'); else if (plank > 2.3) bits.push('big plank');
  if (L.wind > 0) bits.push('wind behind'); else if (L.wind < 0) bits.push('headwind');
  if (L.vmax > 7.2) bits.push('fast');
  const text = bits.slice(0, 2).join(', ');
  return text ? text[0].toUpperCase() + text.slice(1) : '';
}
/** The last plank, when it is level pegging at the top, is a shorter one. out: players who have left. */
export function isDecider(wins, to = DUO_WINS, out = []) {
  if (to < 2) return false;
  const live = wins.filter((_, k) => !out[k]);
  return Math.max(...live) === to - 1 && live.filter((w) => w === to - 1).length >= 2;
}
/** Who won the match, or -1. */
export const championOf = (wins, to = DUO_WINS) => wins.findIndex((w) => w >= to);
/**
 * One round. cms: how far from the edge each stopped, Infinity for a fall. The closest wins it, unless it's a tie.
 * Whoever did worst picks the next floor (a fall is the worst; then fewer wins; then the first lane). -1 when nobody can.
 */
export function roundResult(cms, wins, out = []) {
  const live = cms.map((c, k) => (out[k] ? Infinity : c)), best = Math.min(...live), at = live.flatMap((c, k) => (c === best ? [k] : []));
  const won = best === Infinity || at.length > 1 ? -1 : at[0];
  if (won < 0) return { won, picker: -1 };
  let picker = -1;
  live.forEach((c, k) => {
    if (k === won || out[k]) return;
    if (picker < 0 || c > live[picker] || (c === live[picker] && wins[k] < wins[picker])) picker = k;
  });
  return { won, picker };
}
/** How close a round has to be for its slow-motion replay, cm: the top two this near each other, or a toenail over the edge. */
export const FILM_CM = 3, FILM_OVER_CM = 1;
/**
 * Is this round worth the slow-motion replay? cms: how far from the edge each one stopped (Infinity for no stop on the plank);
 * over: how far past the edge each one that went over would have stopped, cm (Infinity for everybody else).
 * Returns who to film: a, the closest (or the one a toenail over), b, who they were up against (-1: nobody), or null.
 */
export function filmOf(cms, over = []) {
  const order = cms.map((c, k) => [c, k]).filter(([c]) => Number.isFinite(c)).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const zero = order.length > 0 && isZero(order[0][0]); // ZERO: dead on the edge (or the gold line) is always filmed
  if (order.length > 1 && order[1][0] - order[0][0] <= FILM_CM) return { a: order[0][1], b: order[1][1], by: order[1][0] - order[0][0], level: order[1][0] - order[0][0] < 0.005, over: false, zero };
  if (zero) return { a: order[0][1], b: order[1]?.[1] ?? -1, by: order[1] ? order[1][0] - order[0][0] : 0, level: false, over: false, zero };
  const near = over.map((c, k) => [c, k]).filter(([c]) => c <= FILM_OVER_CM).sort((x, y) => x[0] - y[0])[0];
  if (near) return { a: near[1], b: order[0]?.[1] ?? -1, by: near[0], level: false, over: true };
  return null;
}
/** Everybody in order for the podium: most wins first. Ties share a place. Players who left come last. */
export function standings(wins, out = []) {
  const order = wins.map((w, k) => k).sort((a, b) => (out[a] ? 1 : 0) - (out[b] ? 1 : 0) || wins[b] - wins[a] || a - b);
  return order.map((k) => ({ k, wins: wins[k], out: !!out[k], place: out[k] ? 0 : 1 + wins.filter((w, j) => !out[j] && w > wins[k]).length }));
}

/* ---------- the other games: Bullseye and Knockout. Classic is everything above, unchanged ---------- */

/**
 * What a duel is played for. Each one changes when you let go: Classic, as close to the edge as you dare; Bullseye, on a gold
 * line that moves every round, so the same nerve is no use twice; Knockout, just don't be the worst, every round.
 */
export const GAMES = {
  classic: { name: 'Classic', line: 'Closest to the edge wins the round.' },
  bullseye: { name: 'Bullseye', line: 'A gold line on the plank, somewhere new each round. Closest to it wins, short or long.' },
  knockout: { name: 'Knockout', line: 'Worst bird each round is out. Last bird standing wins.' },
  stampede: { name: 'Stampede', line: 'Endless ledges, everyone on the same plank at once, harder every time. Fall and you lose a heart. Last bird standing wins.' },
};
/** A game that this version knows, or Classic. */
export const gameOf = (g) => (Object.hasOwn(GAMES, g) ? g : 'classic');
/**
 * Bullseye: where the gold line is this round, as a stop at the toes, along the ledge. Somewhere from a fifth of the way along
 * the plank to most of the way, the same on every phone. Always on plain wood: never on the gold tip (so the two golds are
 * never muddled), and with a broken plank, on the near part, before the hole (past it is all gold).
 */
export function bullseyeAt(seed, round, L) {
  const rng = makeRng(hashString(`${seed}/bull${round}`)), end = L.gap ? L.gap.a : L.edge, wood = L.gap ? L.gap.a - 0.08 : L.gold - 0.06;
  return Math.max(L.cliff + 0.06, Math.min(wood, L.cliff + (end - L.cliff) * rng.range(0.2, 0.85)));
}
/** How far a stop is from the gold line, cm, either side. */
export const lineCm = (target, stop) => Math.abs(stop - target) * CM_PER_UNIT;
/**
 * Knockout: who goes out after a round. cms: how well each did (smaller is better, Infinity for a fall or short). The worst
 * of those still in goes; if several tie for worst, nobody does. -1 for nobody.
 */
export function knockedOut(cms, out = []) {
  const live = cms.flatMap((c, k) => (out[k] ? [] : [k]));
  if (live.length < 2) return -1;
  const worst = Math.max(...live.map((k) => cms[k])), at = live.filter((k) => cms[k] === worst);
  return at.length === 1 ? at[0] : -1;
}
/**
 * Knockout, as it is played now: how badly each did, smaller is better. On the plank: cm from the edge. Short of the plank:
 * behind anybody on it, by how far short. Slid off after letting go: behind that, by how far they slid. Never let go in time
 * (ran off the end): the worst of all. Every phone works this out from the same stops.
 */
export const KO_SHORT = 1e4, KO_FELL = 1e6;
export function koBad(L, q) {
  if (!q) return Infinity;
  if (q.verdict === 'safe' || q.verdict === 'perfect') return edgeCm(L, q.stop);
  if (q.verdict === 'short' && Number.isFinite(q.stop)) return KO_SHORT + edgeCm(L, q.stop);
  if (q.verdict === 'fall' && q.skid && Number.isFinite(q.stop)) return KO_FELL + q.stop * CM_PER_UNIT;
  return Infinity;
}
/**
 * Knockout, as it is played now: who goes out after a round, from koBad. The worst of those still in goes, and if several
 * tie for worst, they all go. Nobody goes when nobody is on the plank (everybody fell or stopped short: again), or when
 * everybody still in is level. [] for nobody.
 */
export function knockedOutAll(bad, out = []) {
  const live = bad.flatMap((c, k) => (out[k] ? [] : [k]));
  if (live.length < 2 || !live.some((k) => bad[k] < KO_SHORT)) return [];
  const worst = Math.max(...live.map((k) => bad[k])), at = live.filter((k) => bad[k] === worst);
  return at.length < live.length ? at : [];
}
/** The last bird left, or -1 while two or more are still in. */
export const lastStanding = (out) => { const live = out.flatMap((o, k) => (o ? [] : [k])); return live.length === 1 ? live[0] : -1; };
/**
 * The Knockout podium: the last bird standing, then whoever went out last, and so on back to the first out. ko: who went out
 * and when, in order ([{ k, round }]). Anybody else (they left, or lost the line) comes last without a place.
 */
export function koStandings(champion, ko, n) {
  const gone = [...ko].reverse(), seen = new Set([champion, ...gone.map((o) => o.k)]);
  const rows = [{ k: champion, out: false, place: 1, round: -1 }, ...gone.map((o) => ({ k: o.k, out: false, place: 2 + ko.filter((x) => x.round > o.round).length, round: o.round }))]; // out in the same round: the same place
  for (let k = 0; k < n; k++) if (!seen.has(k)) rows.push({ k, out: true, place: 0, round: -1 });
  return rows.filter((r) => r.k >= 0);
}
/** A knock-out list from another phone, checked: [[lane, round], …], each lane once. */
export function knownKo(list, n = 4) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const e of list) if (Array.isArray(e) && Number.isInteger(e[0]) && e[0] >= 0 && e[0] < n && Number.isInteger(e[1]) && e[1] >= 0 && e[1] <= 500 && !out.some((o) => o.k === e[0])) out.push({ k: e[0], round: e[1] });
  return out.length < n ? out : [];
}
/** How good a computer bird is, by lane: a little different each, so three of them never move as one. Smaller is steadier. */
export const BOT_SKILL = [1, 1, 1.3, 0.8];
/**
 * When a computer bird lets go in a duel round, in ticks after GO. It means to stop close (or on the line), and is only as
 * steady as the match makes it. From the seed, the round and the match score, so every phone plays it the same way.
 * rule 1 (as it always was): the steadier the more the best person has won. rule 2, a gentle rubber band on the score: it
 * starts a little looser than a person who plays every day, firms up as people win rounds, and when the computer birds are
 * the ones ahead it wobbles a little more, so a match against the computer stays close without ever handing it over.
 * A Stampede gets harder by itself, for computer birds too.
 */
export function botAim({ L, path, seed, round, b, wins, bots, rule = 1, bull = false, target = 0, stamp = false }) {
  const r = makeRng(hashString(`${seed}/bot${round}/${b}`)).next, best = Math.max(0, ...wins.filter((_, k) => !bots.includes(k)));
  const want = 0.1 + Math.abs(gauss(r)) * 0.32;
  let steady = stamp ? 22 + 0.6 * Math.max(0, round - 15) : 34 - 7 * Math.min(3, best);
  if (rule === 2 && !stamp) {
    const theirs = Math.max(0, ...wins.filter((_, k) => bots.includes(k))), lead = theirs - best; // > 0: the computer birds are ahead
    steady = 46 - 6 * Math.min(3, best) + (lead > 0 ? 8 * Math.min(2, lead) : 0);
  }
  return Math.max(60, ticksToReach(L, path, bull ? target + gauss(r) * 0.03 : L.edge - want) + gauss(r) * steady * BOT_SKILL[b] * TICKS_PER_MS);
}
/* ---------- Stampede: endless ledges, every bird on the same plank ---------- */
/** Hearts each bird starts with. Fall, stop short or never let go: one less. A gold stop wins one back, up to this many. */
export const HEARTS = 3;
/** Points for a stop: on the plank 1, on the gold 2, and 1 more for the closest of the round. */
export const HERD_POINTS = { safe: 1, perfect: 2, closest: 1 };
/**
 * Who has won a Stampede, or -1 while it goes on. out: who is out (out of hearts, or gone). It ends when one bird is left,
 * or when no person is left in (the computer birds don't play on for nobody): then the best of those left on points. If
 * the last ones all go out on the same ledge, the most points of them wins; level on points, whoever did best on that
 * ledge, which is the later of them in ko (they go in worst first).
 */
export function stampedeChampion(wins, ko, out, bots = []) {
  const n = wins.length, live = Array.from({ length: n }, (_, k) => k).filter((k) => !out[k]), people = live.filter((k) => !bots.includes(k));
  if (live.length > 1 && people.length) return -1;
  const top = (list) => list.reduce((b, k) => (b < 0 || wins[k] > wins[b] ? k : b), -1);
  if (live.length) return top(live);
  if (!ko.length) return -1;
  const last = Math.max(...ko.map((o) => o.round));
  return top(ko.filter((o) => o.round === last).map((o) => o.k).reverse()); // the best of that ledge first
}
/**
 * The Stampede podium: the winner, then anybody else still in by points, then the rest in the order they went out, the
 * last one out first (and the best of a ledge first). Each row carries its points and the ledge it went out on.
 */
export function stampedeStandings(champion, wins, ko, n) {
  const order = [champion], gone = [...ko].reverse().map((o) => o.k);
  const still = Array.from({ length: n }, (_, k) => k).filter((k) => k !== champion && !gone.includes(k)).sort((a, b) => wins[b] - wins[a]);
  for (const k of [...still, ...gone]) if (k >= 0 && !order.includes(k)) order.push(k);
  return order.filter((k) => k >= 0).map((k, i) => ({ k, out: false, place: i + 1, round: ko.find((o) => o.k === k)?.round ?? -1, pts: wins[k] }));
}
/** Hearts from another phone, checked: one per lane, 0 to HEARTS. */
export const knownHearts = (list, n) => Array.from({ length: n }, (_, k) => (Array.isArray(list) && Number.isInteger(list[k]) ? Math.max(0, Math.min(HEARTS, list[k])) : HEARTS));
/* ---------- end Stampede ---------- */
/** A gold line across the plank, for Bullseye. Gold, wider and brighter than anybody's flag, with a target on a post at the far side. */
export function makeTarget() {
  const g = new THREE.Group(), gold = new THREE.MeshBasicMaterial({ color: '#ffd21f' }), ink = new THREE.MeshBasicMaterial({ color: '#2a1a3a' });
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.016, 2.2), gold), edge = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.008, 2.24), ink);
  line.position.y = 0.01; edge.position.y = 0.004;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 8), ink), board = new THREE.Group();
  const rings = [[0.2, ink], [0.17, gold], [0.11, ink], [0.08, gold], [0.03, ink]].map(([r, m], i) => { const d = new THREE.Mesh(new THREE.CircleGeometry(r, 28), m); d.position.z = i * 0.002; return d; });
  board.add(...rings);
  post.position.set(0, 0.31, -1.16); board.position.set(0, 0.74, -1.16); board.rotation.y = Math.PI / 2 - 0.5; // turned a little towards the camera
  g.add(line, edge, post, board);
  g.userData.free = () => { for (const o of [line, edge, post, ...rings]) o.geometry.dispose(); gold.dispose(); ink.dispose(); };
  return g;
}

/** A coloured ring that shows whose bird is whose. */
export function makeRing(color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.46, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false }));
  m.renderOrder = 2;
  return m;
}
/** A flag stuck in the plank where somebody's toes stopped, with a line across to read it by. */
export function makeFlag(color) {
  const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color }), pole = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.98, 0, 0, 0.6, 0, -0.44, 0.79, 0], 3));
  cloth.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  mat.side = THREE.DoubleSide;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6), pole), flag = new THREE.Mesh(cloth, mat), line = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 1.9), mat);
  // The line lies on the boards (the group stands on their top): a dark edge either side keeps it crisp on any wood.
  const ink = new THREE.MeshBasicMaterial({ color: '#2a1a3a' }), edge = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.006, 1.92), ink);
  stick.position.set(0, 0.5, -0.86); flag.position.z = -0.86; line.position.y = 0.008; edge.position.y = 0.003;
  g.add(stick, flag, line, edge);
  g.userData.free = () => { cloth.dispose(); stick.geometry.dispose(); line.geometry.dispose(); edge.geometry.dispose(); mat.dispose(); pole.dispose(); ink.dispose(); };
  return g;
}

/**
 * g: { scene, cur(), sound, screech, buzz, fx, pop, banner, toast, pads, plan, cards(list, chooser, yours), chosen(i), next(floor, by), over(winner, wins), react(k, i),
 *      bird, other (or others: a bird id per lane), names, n, to, out, robot, contraptions, wins }
 * far: { me, host, send(...), here(ts), rtt } when the others are on other phones. Each phone times its own thumb, so the
 * line can be as slow as it likes: what the others did arrives a moment later, and their birds are eased to where they belong.
 * Every message ends with the lane it is about; the host passes each one on to the other guests.
 * Without it, everybody is on this phone and the first player is the bird already in the game.
 */
export function makeDuo(g) {
  const far = g.far ?? null, me = far?.me ?? 0, mine = (k) => !far || k === me;
  const n = Math.max(2, Math.min(MAX_PLAYERS, g.n ?? g.wins?.length ?? 2)), to = g.to ?? DUO_WINS, ids = g.others ?? [null, g.other];
  const birds = Array.from({ length: n }, (_, k) => (k === me ? g.bird : makeBird(ids[k] ?? 'hen')));
  birds.forEach((b, k) => { if (k !== me) g.scene.add(b.root); b.grow?.(birdSize(n)); });
  const z = (k) => laneZ(k, n);
  const name = (k) => g.names?.[k] || SIDES[k].name;
  const who = (k) => (g.robot ? (n === 2 ? ['You', 'Computer'][k] : k ? SIDES[k].name : 'You') : far ? (k === me ? 'You' : n === 2 ? 'They' : name(k)) : SIDES[k].name);
  const wins2 = (k) => `${who(k)} ${who(k) === 'You' || who(k) === 'They' ? 'win' : 'wins'} it!`;
  const rings = SIDES.slice(0, n).map((s) => { const r = makeRing(s.color); r.scale.setScalar(n <= 2 ? 1 : n === 3 ? 0.85 : 0.64); g.scene.add(r); return r; });
  const wins = [...(g.wins ?? Array(n).fill(0))], held = Array(n).fill(false), out = Array.from({ length: n }, (_, k) => !!g.out?.[k] && k !== me), flags = [];
  let film = null; // a close round, played again in slow motion before the next one (filmOf)
  let p = [], phase = 'wait', clock = 0, t0 = 0, path = null, rate = 1, said = 0, told = {}, aim = 0, goAt = 0, now0 = 0, won = -1, picker = -1, cards = [], chosen = -1, early = [], runEarly = [], pickEarly = null, hotSaid = false;
  const L = () => g.cur().ledge, round = () => g.plan().round, mix = () => g.plan().mix ?? 'mix';
  // The game. Bullseye: a gold line to stop on (target: a stop at the toes). Knockout: the worst goes out (koList, in order),
  // you too, after which you watch. Against the computer every lane but yours is a computer bird (bots).
  const game = gameOf(g.game), bull = game === 'bullseye', isKo = game === 'knockout', koList = (g.ko ?? []).filter((o) => o.k >= 0 && o.k < n);
  // Online, the host says which Knockout rule the room plays (g.koRule 2: every phone in it knows the new one); an older host says none.
  const koNew = !far || g.koRule === 2;
  // Online, the host can fill empty seats with computer birds (g.bots): every phone plays them alike, from the match seed, with no messages.
  const bots = g.robot ? Array.from({ length: n - 1 }, (_, i) => i + 1) : (g.bots ?? []).filter((k, i, a) => Number.isInteger(k) && k > 0 && k < n && k !== me && a.indexOf(k) === i), koed = (k) => koList.some((o) => o.k === k);
  for (const o of koList) out[o.k] = true;
  // Stampede: endless ledges, hearts instead of a knock-out every round. Who is out goes in koList as in a Knockout.
  const stamp = game === 'stampede', hp = knownHearts(g.hp, n);
  for (const o of koList) hp[o.k] = 0;
  const people = () => Array.from({ length: n }, (_, k) => k).filter((k) => !bots.includes(k));
  // Crazy: where you'd land if you let go now, while you're in the air off a net (one ring per bird held on this phone).
  const aims = [];
  const heel = () => Math.min(...birds.map((b) => b.heelBack?.() ?? 0)); // one length for every lane, as the photo finish has it
  const tgt = bull ? makeTarget() : null;
  if (tgt) g.scene.add(tgt);
  let target = 0, leaving = [];

  function begin() {
    path = runPath(L(), L().edge + 2);
    if (bull) target = bullseyeAt(g.plan().seed, round(), L());
    for (const f of flags.splice(0)) { g.scene.remove(f); f.userData.free(); }
    line();
    chosen = -1; pickEarly = null; // last round's card is no reason to turn this round's pick away
    if (far) { for (let k = 0; k < n; k++) if (k !== me) held[k] = bots.includes(k); if (held[me]) far.send('h', round(), 1, me); const q = early; early = []; q.forEach(hear); }
  }
  /** Everybody back on the line. */
  function line() {
    p = birds.map((_, k) => ({ st: out[k] ? 'out' : 'wait', s: 0, v: 0, n: 0, at: 0, skid: null, stop: 0, verdict: '', off: 0, fx: 0, fy: 0, vy: 0, step: 0, spin: 0, hot: false }));
    birds.forEach((b, k) => { b.root.visible = !out[k]; b.root.rotation.set(0, 0, 0); });
    if (g.cur().chili) g.cur().chili.visible = true;
    phase = 'wait'; clock = 0; rate = 1; said = 0; told = {}; runEarly = []; hotSaid = false;
    if (bots.length) { aim = []; for (const b of bots) aim[b] = botAim({ L: L(), path, seed: g.plan().seed, round: round(), b, wins, bots, rule: g.plan().botRule ?? 1, bull, target, stamp }); }
    show();
  }
  function show() {
    const pads = g.pads;
    if (!pads) return;
    while (pads.children.length < n) { const d = document.createElement('div'); d.append(document.createElement('b'), document.createElement('small')); pads.append(d); }
    pads.dataset.n = n;
    [...pads.children].forEach((d, k) => {
      d.hidden = k >= n || (g.robot && k !== 0);
      if (k >= n) return;
      d.style.setProperty('--p', SIDES[k].color);
      d.classList.toggle('down', held[k]);
      d.classList.toggle('away', out[k]);
      d.children[0].textContent = isKo ? (out[k] ? 'OUT' : 'IN') : stamp && out[k] ? 'OUT' : wins[k];
      d.children[1].textContent = out[k] ? (koed(k) ? (g.robot && !k ? 'You' : far ? (k === me ? 'You' : name(k)) : n > 2 ? name(k) : SIDES[k].name) : 'Away') : phase !== 'wait' ? (g.robot ? 'You' : far ? (k === me ? 'You' : n === 2 ? 'Them' : name(k)) : SIDES[k].name) : held[k] ? 'Ready!' : g.robot ? 'Hold to start' : mine(k) ? 'Hold' : n > 2 ? name(k) : 'Not ready';
      d.classList.toggle('them', !mine(k));
      let pips = d.querySelector('.pips');
      if (!pips) { pips = document.createElement('span'); pips.className = 'pips'; d.append(pips); }
      const many = stamp ? HEARTS : to, lit = stamp ? hp[k] : wins[k]; // Stampede: hearts left
      if (pips.childElementCount !== many) pips.replaceChildren(...Array.from({ length: many }, () => document.createElement('i')));
      [...pips.children].forEach((x, i) => x.classList.toggle('on', i < lit));
      pips.classList.toggle('hearts', stamp);
      pips.hidden = stamp ? false : to < 2 || to > 7 || isKo;
    });
  }
  /** Up in the air off a net at tick n of the run: past the end of the plank is not yet a fall (you can still slam down). */
  const aloft = (n) => L().net != null && path.air[n] > 0 && path.s[n] < L().edge + 1.3;
  /**
   * How a bird sits off the boards: up off a trampoline or a net (with a somersault off the net), slamming back down,
   * stepping up onto the net, or round a loop. From the same paths everybody shares, so it looks the same on every phone.
   */
  function lift(q, at) {
    const led = L(), none = { y: 0, flip: 0, arc: 0, air: 0 };
    let air = 0, arc = 0;
    if (q.st === 'run') { air = path.air[at] ?? 0; arc = path.arc[at] ?? 0; }
    else if (q.st === 'skid' && q.skid) {
      const i = Math.min(q.skid.s.length - 1, Math.floor(q.at));
      if (q.skid.slam && i < q.skid.slam) { const f = i / q.skid.slam; return { ...none, y: q.skid.from * (1 - f * f), air: 1, slam: true }; }
      air = q.skid.air[i] ?? 0; arc = q.skid.arc[i] ?? 0;
    } else if (q.st !== 'wait' && q.st !== 'stop') return none;
    if (arc > 0 && led.loop) return { ...none, arc };
    if (air > 0) return led.net != null ? { ...none, air, y: flightHeight(air), flip: -Math.PI * 4 * smooth(Math.min(1, (1 - air / AIR_TICKS) * 1.08)) } : { ...none, air, y: springHeight(air, q.v) };
    if (led.net != null && q.s <= led.net + 1e-6) return { ...none, y: PAD_HEIGHT * smooth(Math.max(0, Math.min(1, (q.s - led.net + 0.6) / 0.5))) };
    return none;
  }
  /** The moments of a bouncy ride, with a sound and a puff: off the trampoline or the net, round the loop, through a portal, down again. */
  function bumps(q, k, up, was, c, zk) {
    const led = L(), x = c.x + q.s;
    const first = (what) => { const yes = !told[what]; told[what] = true; return yes; }, loud = (what) => first(what) || mine(k); // one of each sound a round, and always your own
    if (up.air && !was.air && !up.slam) {
      g.spring?.();
      if (led.net != null) { if (first('pop net')) g.pop?.('Boiiing!', '', 'gold'); if (loud('net')) g.sound.twang?.(); g.fx.puff(c.x + led.net + 0.5, c.y + PAD_HEIGHT, zk, 6, '#ffffff', 0.9); }
      else { if (first('pop spring')) g.pop?.('Boing!'); if (loud('spring')) g.sound.boing?.(); g.fx.puff(c.x + (led.spring ?? q.s), c.y, zk, 5, '#ffffff', 0.8); }
      if (mine(k)) g.buzz('heavy');
    } else if (!up.air && was.air) { // down again
      if (was.slam || led.net != null) { if (loud('slam')) g.sound.slam?.(); g.fx.ring?.(x, c.y, 12, '#f0c48a', 0.7); if (mine(k)) g.buzz('heavy'); }
      else { if (loud('land')) g.sound.land?.(); g.fx.dust(x, c.y, zk, 5, '#d9a368', 0.9); }
    }
    if (up.arc && !was.arc) { if (first('pop loop')) g.pop?.('Wheee!'); if (loud('loop')) g.sound.loop?.(); if (mine(k)) g.buzz('heavy'); }
    if (led.portal && q.last < led.portal.a && q.s >= led.portal.b - 1e-6) { // through the portal
      g.fx.puff(c.x + led.portal.a, c.y + 0.6, zk, 5, '#8fd6ff', 0.8); g.fx.puff(c.x + led.portal.b, c.y + 0.6, zk, 6, '#ffc067', 0.9);
      if (q.st !== 'run' && loud('portal')) g.sound.portal?.(); // a run is heard by the lead bird's portal already
      if (mine(k)) g.buzz('heavy');
    }
  }
  /** Where a bird stands, from its spot along the ledge and how it sits off the boards. */
  function place(b, q, k, c, up, extra = 0) {
    const led = L(), zk = z(k), mid = 0.55 * birdSize(n);
    if (up.arc && led.loop) { // feet on the inside of the track
      const a = up.arc / LOOP_R, co = Math.cos(a), si = Math.sin(a);
      b.root.position.set(c.x + led.loop.at + LOOP_R * si - 0.2 * co, c.y + LOOP_R * (1 - co) - 0.2 * si, zk);
      b.root.rotation.z = a;
      return true;
    }
    b.root.position.set(c.x + q.s - 0.2 + Math.sin(up.flip) * mid, c.y + c.height(Math.min(q.s, led.edge)) - (c.sag?.(q.s) ?? 0) + up.y + extra + mid * (1 - Math.cos(up.flip)), zk);
    if (up.flip) { b.root.rotation.z = up.flip; return true; }
    return false;
  }
  /** While you're up off a net and still holding, a ring where you'd come down if you let go now: gold when that's on the plank. */
  function aimAt(k, q, up, at, c) {
    let r = aims[k];
    const show = L().net != null && q.st === 'run' && up.air > 0 && !up.slam && mine(k) && !bots.includes(k) && (!far || k === me);
    if (!show) { if (r) r.visible = false; return; }
    if (!r) { r = aims[k] = makeRing('#ffffff'); r.material.depthTest = false; r.renderOrder = 3; g.scene.add(r); }
    const s = stopPoint(L(), path, at), end = judge(L(), s), on = end === 'safe' || end === 'perfect';
    if (on && !r.userData.on) g.sound.ding?.();
    r.userData.on = on;
    r.visible = true;
    r.material.color.set(on ? '#ffcf1f' : s > L().edge ? '#ff4b3e' : '#ffffff');
    r.position.set(c.x + s - 0.1, c.y + (s < L().cliff ? c.height(s) : 0) + 0.04, z(k));
    r.scale.setScalar((n <= 2 ? 1 : 0.7) * (on ? 1.25 : 1));
  }
  function drop(q, k, v) {
    q.st = 'fall'; q.verdict = 'fall'; q.fx = q.s; q.fy = 0; q.vy = 1.5; q.v = Math.min(4, v);
    g.sound.gasp(); if (mine(k)) g.buzz('lose');
  }
  function letGo(k, ts) {
    const q = p[k];
    if (q.st !== 'run') return;
    q.n = Math.max(0, Math.min(path.s.length - 1, Math.round((ts - t0) * TICKS_PER_MS)));
    q.s = path.s[q.n];
    const say = bots.includes(k) ? null : far; // every phone plays the computer birds itself
    if (q.s > L().edge && !aloft(q.n)) { q.s = L().edge; drop(q, k, path.v[q.n]); say?.send('r', round(), -1, 0, 'fall', k); return; }
    q.skid = skidPath(L(), q.s, path.v[q.n], path.air[q.n], path.arc[q.n]);
    q.stop = q.skid.s.at(-1);
    q.verdict = judge(L(), q.stop);
    q.at = 0; q.st = 'skid';
    say?.send('r', round(), q.n, q.stop, q.verdict, k);
  }
  /** What another phone says its player did. Their bird has run on a little while the news was on its way. */
  function theyLetGo([, , at, stop, verdict], k) {
    const q = p[k];
    if (!q || q.st !== 'run' || !Number.isInteger(at) || at >= path.s.length) return;
    if (at < 0 || (path.s[at] > L().edge && !aloft(at))) { drop(q, k, path.v[path.s.findIndex((s) => s > L().edge)] ?? 3); return; }
    q.n = at;
    q.skid = skidPath(L(), path.s[at], path.v[at], path.air[at], path.arc[at]);
    q.stop = q.skid.s.at(-1);
    q.verdict = judge(L(), q.stop);
    if (Number.isFinite(stop) && Math.abs(stop - q.stop) < 0.3 && ['safe', 'perfect', 'short', 'fall'].includes(verdict)) { q.stop = stop; q.verdict = verdict; } // theirs is the one that counts
    q.at = Math.max(0, (now0 - t0) * TICKS_PER_MS - at);
    q.off = q.s - q.skid.s[Math.min(q.skid.s.length - 1, Math.floor(q.at))];
    q.st = 'skid';
  }
  function count(at) { phase = 'count'; clock = 0; goAt = at; document.getElementById('banner').style.color = ''; g.banner('Ready…'); show(); }
  function allReady() {
    if (phase !== 'wait' || !held.every((h, k) => h || out[k] || bots.includes(k))) return; // computer birds are always ready
    if (!far) count(performance.now() + 900 + Math.random() * 900);
    else if (far.host) { const at = performance.now() + 1000 + Math.min(500, far.rtt || 0) + Math.random() * 900; far.send('g', round(), at); count(at); }
  }
  function falseStart(text) { line(); g.banner(''); document.getElementById('banner').className = ''; g.toast(text); }
  /** News from another phone: [kind, round, ..., lane]. Anything for a later round waits until this phone gets there. */
  function hear(m) {
    if (!far || !Number.isInteger(m[1]) || m[1] < round()) return;
    if (m[1] > round()) { if (early.length < 40) early.push(m); hurry(); return; } // somebody is on the next round already
    const lane = (i) => { const k = m[i]; return Number.isInteger(k) && k >= 0 && k < n ? k : n === 2 ? 1 - me : -1; }; // an older game says nothing: with two, it's the other one
    if (m[0] === 'h') {
      const k = lane(3);
      if (k < 0 || k === me || out[k] || bots.includes(k)) return;
      if (m[2]) { held[k] = true; if (phase === 'wait') g.sound.cluck(0.9); allReady(); } else { held[k] = false; if (phase === 'count' || (phase === 'run' && clock < 1.5)) falseStart(`${n === 2 ? 'They' : who(k)} let go before GO. Again!`); }
    } else if (m[0] === 'g' && !far.host && Number.isFinite(m[2]) && phase === 'wait' && (held[me] || out[me])) count(Math.min(far.here(m[2]), performance.now() + 4000));
    else if (m[0] === 'r') { const k = lane(5); if (k < 0 || k === me || bots.includes(k)) return; if (phase === 'run') theyLetGo(m, k); else if (phase === 'count' && runEarly.length < n) runEarly.push([m, k]); }
    else if (m[0] === 'k') choose(m[2], true, lane(3));
    show();
  }
  /** Whoever did worst picks the next floor. */
  function deal() {
    phase = 'pick'; clock = 0; chosen = -1;
    cards = floorCards(g.plan().seed, round(), g.plan().floor, mix());
    if (stamp) { cards = cards.slice(0, 1); chosen = 0; clock = 9; return; } // a Stampede never stops to pick: on to the next ledge
    if (won < 0 || picker < 0 || mix() === 'plain') { chosen = 0; clock = 9; return; } // nobody lost, so chance decides
    g.cards(cards, picker, g.robot ? picker === 0 : mine(picker));
    if (pickEarly) { const [i, by] = pickEarly; pickEarly = null; choose(i, true, by); }
  }
  function choose(i, theirs = false, by = picker) {
    if (!Number.isInteger(i) || i < 0 || i > 2 || chosen >= 0) return;
    if (phase !== 'pick') { if (theirs && (phase === 'done' || phase === 'run')) { pickEarly = [i, by]; hurry(); } return; } // picked while this phone was still on the replay (or the round)
    if (!cards[i] || (far && theirs && (by !== picker || mine(picker)))) return;
    chosen = i; clock = 0;
    if (far && !theirs) far.send('k', round(), i, picker);
    g.chosen(i);
    g.sound.tap();
  }
  function score() {
    cards = floorCards(g.plan().seed, round(), g.plan().floor, mix());
    const cm = p.map((q, k) => (!out[k] && (q.verdict === 'safe' || q.verdict === 'perfect') ? (bull ? lineCm(target, q.stop) : edgeCm(L(), q.stop)) : Infinity));
    phase = 'done'; clock = 0;
    ({ won, picker } = roundResult(cm, wins, out));
    if (isKo) { queueFilm(cm); koScore(cm); return; } // the replay first: it needs who was still in when the round began
    if (stamp) { queueFilm(cm); herdScore(cm); return; }
    const fmt = (c) => (c === Infinity ? '' : `${c < 10 ? c.toFixed(1) : Math.round(c)} cm`);
    p.forEach((q, k) => { if (cm[k] < Infinity && !q.flag) plant(q, k); });
    queueFilm(cm);
    if (won < 0) { const none = cm.every((c) => c === Infinity); g.banner(none ? 'Nobody!' : 'Dead level!', '', none ? 'No point for that' : 'Go again'); g.sound.clunk(); show(); return; }
    wins[won]++;
    p[won].won = true;
    const next = Math.min(...cm.filter((c, k) => k !== won));
    const gap = bull ? `${fmt(cm[won])} from the line${next === Infinity ? '' : `, against ${fmt(next)}`}` : next === Infinity ? fmt(cm[won]) : `${fmt(cm[won])} against ${fmt(next)}`;
    if (isZero(cm[won])) { g.banner(`${who(won)} hit ZERO!`, 'go', bull ? 'Dead on the gold line' : '0.0 cm, dead on the edge'); g.zero?.(won); } else g.banner(wins2(won), 'go', gap);
    document.getElementById('banner').style.color = SIDES[won].color;
    if (g.robot || far ? won === me : true) { g.sound.perfect(1 + wins[won]); g.buzz('win'); } else g.sound.clunk();
    if (g.robot && n === 2) g.react(1, won ? (cm[1] < 12 ? 3 : 0) : cm[0] < 12 ? 2 : 4);
    g.fx.confetti(g.cur().x + p[won].stop, g.cur().y, z(won), 26);
    show();
  }
  /**
   * Knockout: the round is about the worst, not the best. Whoever did worst is out, on every phone alike (each works it out
   * from the same stops). Nobody gets a point: the match is won by being the last bird left.
   */
  function koScore(cm) {
    const fmt = (c) => `${c < 10 ? c.toFixed(1) : Math.round(c)} cm`, one = koNew ? -1 : knockedOut(cm, out);
    const gone = koNew ? knockedOutAll(p.map((q) => koBad(L(), q)), out) : one < 0 ? [] : [one];
    p.forEach((q, k) => { if (cm[k] < Infinity && !q.flag) plant(q, k); });
    if (won >= 0) { p[won].won = true; g.fx.confetti(g.cur().x + p[won].stop, g.cur().y, z(won), 16); }
    const best = won >= 0 ? `${who(won)} closest, ${fmt(cm[won])}` : '';
    if (!gone.length) {
      const none = cm.every((c, k) => out[k] || c === Infinity);
      g.banner(won >= 0 ? wins2(won) : none ? 'Nobody!' : 'Dead level!', '', none ? 'Everybody fell: nobody is out' : `${best ? `${best} · ` : ''}Level at the bottom: nobody is out`);
      g.sound.clunk(); show(); return;
    }
    for (const k of gone) { out[k] = true; held[k] = false; koList.push({ k, round: round() }); }
    leaving = [...gone];
    const left = out.filter((o) => !o).length, names = gone.map(who), you = gone.some((k) => mine(k) && (g.robot || far));
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0], are = names.length > 1 || names[0] === 'You' || names[0] === 'They';
    g.banner(list === 'You' ? 'You\u2019re out!' : `${list} ${are ? 'are' : 'is'} out!`, '', left === 1 ? 'Last bird standing!' : `${best ? `${best} · ` : ''}${left} left`);
    document.getElementById('banner').style.color = SIDES[gone[0]].color;
    if (you) { g.sound.gasp(); g.buzz('lose'); } else if (g.robot || far) { g.sound.safe(); g.buzz('light'); } else g.sound.clunk();
    show();
  }
  /**
   * Stampede: no round is won or lost, it is about staying in. On the plank: a point, two on the gold, one more for the
   * closest. Fall, stop short or never let go: a heart gone, and with none left you are out. A gold stop wins a heart back.
   * Every phone works it out alike from the same stops.
   */
  function herdScore(cm) {
    const bad = p.map((q) => koBad(L(), q)), hurt = [], healed = [], gone = [];
    p.forEach((q, k) => {
      if (out[k]) return;
      if (cm[k] < Infinity) {
        wins[k] += q.verdict === 'perfect' ? HERD_POINTS.perfect : HERD_POINTS.safe;
        if (q.verdict === 'perfect' && hp[k] < HEARTS) { hp[k]++; healed.push(k); }
        if (!q.flag) plant(q, k);
      } else if (--hp[k] <= 0) gone.push(k); else hurt.push(k);
    });
    if (won >= 0) { wins[won] += HERD_POINTS.closest; p[won].won = true; g.fx.confetti(g.cur().x + p[won].stop, g.cur().y, z(won), 18); }
    gone.sort((a, b) => wins[a] - wins[b] || bad[b] - bad[a]); // worst first, so the best of a ledge is last in the list
    for (const k of gone) { hp[k] = 0; out[k] = true; held[k] = false; koList.push({ k, round: round() }); }
    leaving = [...gone];
    const left = out.filter((o) => !o).length, list = (ks) => { const w = ks.map(who); return w.length > 1 ? `${w.slice(0, -1).join(', ')} and ${w.at(-1)}` : w[0]; };
    const are = (ks) => ks.length > 1 || who(ks[0]) === 'You' || who(ks[0]) === 'They';
    const bits = [];
    if (won >= 0) bits.push(`${who(won)} closest, +${HERD_POINTS.closest}`);
    if (hurt.length) bits.push(`${list(hurt)} ${are(hurt) ? 'lose' : 'loses'} a heart`);
    if (healed.length) bits.push(`${list(healed)}: gold, a heart back`);
    const you = (ks) => ks.some((k) => mine(k) && (g.robot || far));
    if (gone.length) {
      const all = left === 0 || !people().some((k) => !out[k]);
      g.banner(list(gone) === 'You' ? 'You\u2019re out!' : `${list(gone)} ${are(gone) ? 'are' : 'is'} out!`, '', all ? 'That\u2019s the end of the stampede' : left === 1 ? 'Last bird standing!' : `${bits.length ? `${bits[0]} · ` : ''}${left} left`);
      document.getElementById('banner').style.color = SIDES[gone[0]].color;
    } else if (won >= 0 && isZero(cm[won])) { g.banner(`${who(won)} hit ZERO!`, 'go', '0.0 cm, dead on the edge'); g.zero?.(won); }
    else g.banner(won >= 0 ? `${who(won)} closest!` : cm.some((c) => c < Infinity) ? 'Safe!' : 'Ouch!', won >= 0 ? 'go' : '', bits.slice(won >= 0 ? 1 : 0).join(' · ') || (won >= 0 ? `+${HERD_POINTS.closest} for the closest` : 'Everybody lost a heart'));
    if (won >= 0 && !gone.length) document.getElementById('banner').style.color = SIDES[won].color;
    if (you(gone) || you(hurt)) { g.sound.gasp(); g.buzz('lose'); } else if (you(healed)) { g.sound.perfect(2); g.buzz('win'); } else if (won >= 0 && (g.robot || far ? mine(won) : true)) { g.sound.perfect(1); g.buzz('win'); } else g.sound.safe();
    show();
  }
  /** Knockout, every frame: the bird that went out goes in a puff, and once you are out the computer birds play on without you. */
  function koStep() {
    if (phase === 'done' && leaving.length && clock > 0.9 && !film) { // after the replay, if there is one
      for (const k of leaving.splice(0)) {
        const b = birds[k], q = p[k];
        if (b.root.visible) { g.fx.puff(b.root.position.x, b.root.position.y + 0.4, z(k), 14, SIDES[k].color, 1.6); g.sound.poof(); }
        q.st = 'out'; b.root.visible = false; rings[k].visible = false;
      }
      show();
    }
    // (still holding from the round you went out in, or not: either way they start it, once, and the count takes it from there)
    if (bots.length && phase === 'wait' && clock > 1.4 && (far ? far.host : out[me]) && held.every((h, k) => h || out[k] || bots.includes(k))) { if (!far) for (const b of bots) held[b] = true; g.sound.cluck(0.9); allReady(); show(); }
  }
  /**
   * A close round gets its replay: the last moments of every slide again, in slow motion, filmed down by the toes. It plays
   * from the paths everybody already has (each bird's run and skid, tick by tick), so it is the same on every phone.
   */
  function queueFilm(cm) {
    film = null;
    if (g.films === false) return;
    const over = p.map((q, k) => (!out[k] && q.verdict === 'fall' && q.skid && q.stop > L().edge ? (q.stop - L().edge) * CM_PER_UNIT : Infinity));
    const pick = filmOf(cm, over);
    if (!pick || !p[pick.a].skid) return;
    const ends = [pick.a, pick.b].filter((k) => k >= 0 && p[k].skid).map((k) => p[k].n + p[k].skid.s.length - 1);
    const T1 = Math.max(...ends);
    film = { ...pick, T0: Math.max(0, T1 - 620), T: Math.max(0, T1 - 620), T1, pace: 0.7, end: 0, wait: 1.25, started: false, time: 0, s: p.map((q) => q.s), from: p.map((q) => (q.skid ? q.n : Infinity)), cms: cm, overCm: over[pick.a], was: out.slice() }; // was: who was already out before this round
  }
  /** Where a bird was at tick T of this round, by the paths: running, then skidding. */
  const filmAt = (q, T) => {
    if (!q.skid || T < q.n) { const i = Math.min(path.s.length - 1, Math.max(0, Math.floor(T))); return { s: path.s[i], v: path.v[i], pose: 'run' }; }
    const i = Math.min(q.skid.s.length - 1, Math.floor(T - q.n));
    return { s: q.skid.s[i], v: q.skid.v[i], pose: i < q.skid.s.length - 1 ? 'skid' : 'teeter' };
  };
  function rollFilm(dt, time) {
    const f = film, c = g.cur(), led = c.ledge;
    if (!f.started) { f.started = true; flags.forEach((x) => { x.visible = false; }); if (tgt) tgt.visible = false; g.filmStart?.(f); } // the film draws its own lines, at the toes
    const left = (f.T1 - f.T) / 480;
    f.pace = f.T < f.T1 ? Math.max(0.09, Math.min(0.75, 0.09 + 0.55 * left)) : 1;
    if (f.T < f.T1) f.T = Math.min(f.T1, f.T + dt * 480 * f.pace); else f.end += dt;
    f.time += dt;
    const slowly = dt * (f.T < f.T1 ? Math.max(0.2, f.pace) : 0.6); // the birds move in slow motion too
    let lead = 0;
    p.forEach((q, k) => {
      const b = birds[k], zk = z(k);
      if (f.was[k] || q.st === 'out') { b.root.visible = false; rings[k].visible = false; return; } // a bird knocked out this round is in its own replay
      let { s, v, pose } = filmAt(q, f.T), drop = 0;
      if (s > led.edge) { // over the edge: a toenail over teeters, then goes; anybody further is long gone
        if (q.verdict !== 'fall' || k !== f.a) { b.root.visible = false; rings[k].visible = false; f.s[k] = s; return; }
        s = led.edge; pose = 'teeter'; v = 0;
        if (f.end > 0.95) drop = f.end - 0.95;
      }
      b.root.visible = true;
      b.root.position.set(c.x + s - 0.2 + drop * 0.8, c.y + c.height(Math.min(s, led.edge)) - (c.sag?.(s) ?? 0) - 11 * drop * drop, zk);
      b.root.rotation.set(0, 0, drop ? -Math.min(1.6, drop * 5) : 0);
      b.update(slowly, time, drop ? 'panic' : pose, v);
      rings[k].visible = !drop;
      rings[k].position.set(c.x + s - 0.2, c.y + c.height(Math.min(s, led.edge)) - (c.sag?.(Math.min(s, led.edge)) ?? 0) + 0.03, zk);
      f.s[k] = q.verdict === 'fall' && k === f.a ? Math.min(filmAt(q, f.T).s, led.edge + (f.overCm ?? 0) / CM_PER_UNIT) : s;
      lead = Math.max(lead, s);
    });
    g.screech(0);
    if (f.end > 2.7) endFilm(!!f.hurry); // cut short: not a clip worth keeping
    return lead;
  }
  /**
   * The others have moved on (somebody skipped the replay and the floor is picked, or the next round has begun): no more slow
   * motion here. The film jumps to its end, shows the photo a moment and goes; one not yet begun is dropped.
   */
  function hurry() {
    if (!film || phase !== 'done') return;
    if (!film.started) { film = null; clock = Math.max(clock, 1.9); return; }
    if (film.hurry) return;
    film.hurry = true; film.T = film.T1; film.end = Math.max(film.end, 1.6);
  }
  /** The replay is over (or skipped): everybody back where they really are, and on to the next round. */
  function endFilm(skipped) {
    const f = film;
    if (!f) return;
    film = null;
    flags.forEach((x) => { x.visible = true; });
    if (tgt) tgt.visible = true;
    p.forEach((q, k) => { const b = birds[k]; b.root.rotation.set(0, 0, 0); if (q.st === 'fall' || q.st === 'out') b.root.visible = false; });
    if (f.started) g.filmEnd?.(skipped);
    clock = Math.max(clock, f.hurry || pickEarly ? 2.3 : 1.9); // the floor is already picked: straight to it
  }
  /** A flag where somebody stopped. The photo finish stands it under their heels, on the boards, every frame after. */
  function plant(q, k) {
    const f = makeFlag(SIDES[k].color), c = g.cur(), at = q.stop - (bull ? heel() : birds[k].heelBack?.() ?? 0);
    f.position.set(c.x + at, c.y + (c.top?.(at) ?? 0), n > 2 ? z(k) : 0);
    if (n > 2) f.scale.set(1, 1, 0.3);
    g.scene.add(f); flags.push(f); q.flag = f;
  }
  /** Somebody's phone went quiet (on) or came back (off). Away, they sit out: no point, never waited for. */
  function setOut(k, on) {
    if (!Number.isInteger(k) || k < 0 || k >= n || k === me || out[k] === !!on || koed(k)) return;
    out[k] = !!on;
    const q = p[k], b = birds[k], c = g.cur();
    if (on) {
      held[k] = false;
      if (q && q.st !== 'stop' && q.st !== 'fall') { if (b.root.visible) g.fx.puff(b.root.position.x, b.root.position.y + 0.4, z(k), 10, '#ffffff', 1.4); q.st = 'out'; q.verdict = ''; b.root.visible = false; }
      allReady();
    } else if (q && phase === 'wait' && q.st === 'out') { q.st = 'wait'; q.s = 0; b.root.visible = true; b.root.position.set(c.x - 0.2, c.y + c.height(0), z(k)); }
    show();
  }

  return {
    begin, wins, birds, held, out, n, to, robot: g.robot, far: !!far, me, hear, setOut, who, name, game, ko: koList, bots, hp,
    /** Bullseye: the gold line, as a stop at the toes, along the ledge. */
    get target() { return bull ? target : null; },
    /** Knockout: down to the last two, for the final. */
    get final() { return isKo && n > 2 && out.filter((o) => !o).length === 2; },
    choose: (i) => { if (g.robot ? picker === 0 : mine(picker)) choose(i); },
    get cards() { return phase === 'pick' ? cards : null; },
    get phase() { return phase; },
    /** The slow-motion replay of a close round, while it plays: who (a, b), where everybody is (s), the tick (T of T0 to T1). */
    get film() { return film?.started ? film : null; },
    skipFilm() { if (film?.started && film.time > 0.4) endFilm(true); },
    get picker() { return picker; },
    get players() { return p.map((q) => ({ st: q.st, s: q.s, stop: q.stop, verdict: q.verdict, hot: q.hot })); },
    get t0() { return t0; },
    /** The flag in lane k, once that bird has stopped on the plank. */
    flagOf: (k) => p[k]?.flag ?? null,
    get path() { return path; },
    /** Where the camera looks, and how near. */
    get view() {
      const on = p.filter((q) => q.st !== 'fall' && q.st !== 'out'), all = on.length ? on : p, mid = all.reduce((a, q) => a + Math.min(q.s, L().edge), 0) / all.length;
      const ss = all.map((q) => q.s), spread = Math.max(...ss) - Math.min(...ss), wide = n > 2 ? 1.18 : 1;
      return phase === 'done' || phase === 'pick' ? { x: L().edge - 1, z: 0.6 * wide, ahead: 0.3 } : phase === 'run' && rate < 1 ? { x: L().edge - 1, z: (0.6 + spread * 0.08) * wide, ahead: 0.6 } : { x: mid, z: wide, ahead: phase === 'run' ? 3.6 : 4.2 };
    },
    press(k, ts) {
      if (film?.started) { this.skipFilm(); return; } // a tap skips the replay
      if (held[k] || !mine(k) || out[k]) return;
      held[k] = true;
      if (phase === 'wait') far?.send('h', round(), 1, k);
      if (!far) for (const b of bots) held[b] = true;
      if (phase === 'wait') { g.sound.cluck(k ? 0.9 : 1.2); allReady(); }
      show();
    },
    release(k, ts) {
      if (!held[k] || !mine(k)) return;
      held[k] = false;
      if (phase === 'wait' || phase === 'count') far?.send('h', round(), 0, k);
      if (!far) for (const b of bots) held[b] = false;
      if (phase === 'count') { falseStart('Too early! Keep holding until it says GO'); }
      else if (phase === 'run') letGo(k, ts);
      show();
    },
    letAllGo() { if (far) { this.release(me, performance.now()); return; } held.fill(false); if (phase === 'count') phase = 'wait'; if (phase === 'run') begin(); show(); },
    step(dt, now, time) {
      const c = g.cur(), led = c.ledge;
      clock += dt;
      now0 = now;
      if (phase === 'pick') {
        if (chosen >= 0) { if (clock > 0.75) { phase = 'wait'; g.next(cards[chosen], won < 0 || picker < 0 ? -1 : picker); return 0; } }
        else if (bots.includes(picker)) { if (clock > 1.2) choose(Math.floor(makeRng(hashString(`${g.plan().seed}/pick${round()}`)).next() * cards.length), true, picker); } else if (clock > 7 && (mine(picker) || (far?.host && out[picker]))) choose(Math.floor(Math.random() * cards.length)); // the host picks for somebody who went quiet
      }
      if (phase === 'count' && now >= goAt) {
        phase = 'run'; clock = 0; t0 = goAt; p.forEach((q) => { if (q.st !== 'out') q.st = 'run'; });
        document.getElementById('banner').style.color = ''; g.banner('GO!', 'go'); g.sound.go(); g.buzz('heavy'); show();
        const q = runEarly; runEarly = []; for (const [m, k] of q) theyLetGo(m, k);
      }
      if (phase === 'run') {
        for (const b of bots) if (p[b].st === 'run' && (now - t0) * TICKS_PER_MS >= aim[b]) letGo(b, t0 + aim[b] / TICKS_PER_MS);
        const running = p.some((q) => q.st === 'run'), close = p.some((q) => q.st === 'skid' && q.v < 3.4 && Math.min(q.stop, led.edge) - q.s < 0.9 && q.stop > led.cliff);
        rate = running ? 1 : Math.min(close ? 0.36 : 1, g.pace?.() ?? 1); // never while somebody still has to time it
        if (bull && !running && p.some((q) => q.st === 'skid' && q.v < 3.4 && q.verdict !== 'fall' && Math.abs(q.stop - target) < 0.3 && Math.abs(q.stop - q.s) < 0.9)) rate = Math.min(rate, 0.36); // sliding onto the line
        if (rate < 1 && !g.beating?.()) { said -= dt; if (said <= 0) { g.sound.tension(1); said = 0.3; } }
      } else rate = 1;
      if (film && phase === 'done' && clock > film.wait) return rollFilm(dt, time);
      let lead = null, rub = 0;
      p.forEach((q, k) => {
        const b = birds[k], zk = z(k);
        let pose = 'idle';
        if (q.st === 'out') { b.root.visible = false; rings[k].visible = false; return; }
        if (q.st === 'run') {
          const at = Math.min(path.s.length - 1, Math.max(0, Math.floor((now - t0) * TICKS_PER_MS)));
          q.step += path.s[at] - q.s; q.s = path.s[at]; q.v = path.v[at]; pose = 'run';
          if (q.step > 0.75) { q.step = 0; g.sound.step(q.v, q.s > led.cliff); g.fx.dust(c.x + q.s - 0.3, c.y + c.height(q.s), zk, 1, c.biome.top[0], 0.8); }
          if (q.s > led.edge && !aloft(at)) { if (mine(k)) { drop(q, k, q.v); far?.send('r', round(), -1, 0, 'fall', k); } else { q.s = led.edge; q.v = 0.6; pose = 'teeter'; } } // is it over? Their phone knows
        } else if (q.st === 'skid') {
          q.at += dt * rate * 480;
          const at = Math.min(q.skid.s.length - 1, Math.floor(q.at));
          q.off *= Math.exp(-dt * 8);
          q.s = q.skid.s[at] + (q.verdict === 'fall' ? 0 : q.off); q.v = q.skid.v[at]; pose = 'skid'; rub = Math.max(rub, q.v);
          if (Math.random() < dt * 40 * rate && q.v > 0.6 && !g.beating?.()) g.fx.dust(c.x + q.s, c.y + c.height(q.s), zk, 1, c.biome.top[0], 0.7);
          if (q.verdict === 'fall' && q.s > led.edge) drop(q, k, Math.max(0.8, q.v));
          else if (q.verdict === 'fall' && led.gap && at >= q.skid.s.length - 1 && q.s > led.gap.a && q.s < led.gap.b) drop(q, k, 0.6); // straight down the hole
          else if (at >= q.skid.s.length - 1 && Math.abs(q.off) < 0.02) { q.st = 'stop'; q.v = 0; q.s = q.stop; if (q.verdict === 'short') g.sound.cluck(0.7); else { g.sound.safe(); if (!out[k] && q.verdict !== 'fall') plant(q, k); } }
        }
        // The chilli: whoever runs through it gets the turbo the physics already gave them, and you can see and hear it.
        if (led.chili != null && !q.hot && (q.st === 'run' || q.st === 'skid') && q.s >= led.chili) {
          q.hot = true;
          if (c.chili) c.chili.visible = false;
          if (!hotSaid || mine(k)) g.sound.chili?.();
          if (mine(k)) g.buzz('heavy');
          if (!hotSaid) { hotSaid = true; g.pop?.('Chilli!', '', 'bad'); }
        }
        if (q.hot && (q.st === 'run' || (q.st === 'skid' && q.v > 1.5))) g.fx.flame(c.x + q.s - 0.4, c.y + c.height(Math.min(q.s, led.edge)) + 0.1, zk);
        if (q.st === 'stop') pose = phase === 'done' || phase === 'pick' ? (q.won ? 'cheer' : 'scared') : q.stop > led.cliff ? 'teeter' : 'idle';
        if (q.st === 'fall') {
          q.vy -= 22 * dt; q.fy += q.vy * dt; q.fx += q.v * dt;
          b.root.position.set(c.x + q.fx - 0.2, c.y + q.fy, zk);
          b.root.rotation.z -= dt * 5;
          if (q.fy < -10 && b.root.visible) { b.root.visible = false; g.sound.poof(); g.fx.puff(c.x + q.fx, c.y - 9.5, zk, 12, '#ffffff', 2); }
          b.update(dt, time, 'panic', 0);
        } else {
          const at = q.st === 'run' ? Math.min(path.s.length - 1, Math.max(0, Math.floor((now - t0) * TICKS_PER_MS))) : 0;
          const up = lift(q, at), was = q.up ?? up;
          bumps(q, k, up, was, c, zk);
          q.up = up; q.last = q.s;
          const hop = !up.air && led.gap && (q.st === 'run' || q.st === 'skid') && q.s > led.gap.a && q.s < led.gap.b ? Math.sin((Math.PI * (q.s - led.gap.a)) / (led.gap.b - led.gap.a)) * 0.32 : 0; // a hop over the hole
          // down with the boards as they bend; up off a trampoline or a net; round a loop
          if (!place(b, q, k, c, up, hop)) b.root.rotation.z = damp(b.root.rotation.z, q.s < led.cliff ? Math.atan((c.height(q.s + 0.05) - c.height(q.s - 0.05)) / 0.1) : 0, 20, dt);
          aimAt(k, q, up, at, c);
          b.update(dt, time, up.air && !up.slam ? 'air' : up.slam ? 'panic' : pose, q.v);
          if (!lead || q.s > lead.s) lead = q;
        }
        rings[k].visible = q.st !== 'fall' && !q.up?.arc && !(q.up?.y > 0.6);
        rings[k].position.set(c.x + q.s - 0.2, c.y + c.height(Math.min(q.s, led.edge)) - (c.sag?.(Math.min(q.s, led.edge)) ?? 0) + 0.03, zk);
      });
      g.screech(rub * 0.8);
      if (lead && phase === 'run') g.contraptions(lead.s, lead.v, dt * rate);
      if (phase === 'run' && p.every((q) => q.st === 'stop' || q.st === 'out' || (q.st === 'fall' && q.fy < -2.5))) score();
      if (tgt) { const at = target - heel(); tgt.position.set(c.x + at, c.y + (c.top?.(at) ?? 0), 0); tgt.rotation.z = c.tilt?.(at) ?? 0; } // on the boards as they bend
      if (isKo || stamp) koStep();
      if (phase === 'done' && clock > 2.3 && !film) { const champion = isKo ? lastStanding(out) : stamp ? stampedeChampion(wins, koList, out, bots) : championOf(wins, to); if (champion >= 0) { phase = 'over'; g.over(champion, wins); } else deal(); }
      return lead?.s ?? 0;
    },
    dispose() {
      if (film?.started) g.filmEnd?.(true);
      film = null;
      birds.forEach((b, k) => { if (k === me) return; g.scene.remove(b.root); b.dispose(); });
      g.scene.remove(...rings);
      for (const r of rings) { r.geometry.dispose(); r.material.dispose(); }
      for (const f of flags) { g.scene.remove(f); f.userData.free(); }
      for (const r of aims) if (r) { g.scene.remove(r); r.geometry.dispose(); r.material.dispose(); }
      if (tgt) { g.scene.remove(tgt); tgt.userData.free(); }
      g.bird.root.position.z = 0;
      g.bird.root.visible = true;
      g.bird.grow?.(1);
    },
  };
}
