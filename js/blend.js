// The blend: what kind of ledge comes next, on a run seed made since the Hard blend (a z seed, see pieces.js) or in a room
// that picked its floors. On Hard it mixes the usual ledges, set pieces, Crazy ledges (things that throw you about) and
// Chaos ledges (two or three floors at once), with a rhythm of its own: a calm one after a wild streak, a Crazy burst now
// and then, a Chaos finale before a world ends. The first ledges, the first of each world and every ledge that shows
// something new are left as they are, so the game still teaches itself.
// No graphics here, so tests and the simulator use it too. levels.js builds what this deals, and checks it is fair.
import { hashString, makeRng } from './rng.js';
import { PIECES, piecesFor, isBlend, isNetSeed, isTrickSeed, isJumpSeed, TRICK_STUNTS, JUMP_STUNTS } from './pieces.js';
import { clashes, debutsFor, welcomes } from './levels.js';

/** The floors a room or a run can pick. 'mix' is each style as it always was, except Hard, which gets the blend. */
export const MIXES = ['mix', 'chaos', 'crazy', 'plain', 'wild'];

/** Crazy on a run: everything from duel Crazy, plus what only a run can do (the stunts, a net over a sliding plank). */
export const RUN_CRAZY = [
  ['spring'], ['spring', 'ice'], ['spring', 'water'], ['spring', 'wind'], ['spring', 'hill'], ['spring', 'chili'],
  ['net'], ['net', 'wind'], ['net', 'hill'], ['net', 'chili'], ['net', 'gap', 'long'], ['net', 'slide'],
  ['portal'], ['portal', 'ice'], ['portal', 'water'], ['portal', 'wind'], ['portal', 'crates'], ['portal', 'gap'], ['portal', 'chili'], ['portal', 'belt'],
  ['loop'], ['loop', 'chili'], ['loop', 'gap'],
  ['spring', 'hop'], ['hop', 'ice'], ['hop', 'water'], ['zip'], ['zip', 'water'], ['zip', 'ice'], ['warp', 'ice'],
];
/** And on a y seed (since the net stunts), the net stunts too: a second net, a net onto a springboard, a gold cart to slam onto. */
export const NET_CRAZY = [['net', 'nethop'], ['net', 'nethop', 'wind'], ['net', 'hop'], ['net', 'hop', 'long'], ['net', 'cart'], ['net', 'cart', 'chili']];
/** And on a w seed (since the tricks), the cannon, the rope swing and a net into the cannon. */
export const TRICK_CRAZY = [['cannon'], ['cannon', 'wind'], ['rope'], ['rope', 'ice'], ['net', 'cannon'], ['net', 'cannon', 'wind']];
/** And on a v seed (since the jumps), the fan lift, the flipper and the bounce castle. */
export const JUMP_CRAZY = [['fan'], ['fan', 'wind'], ['flipper'], ['flipper', 'ice'], ['castle'], ['castle', 'long']];
/** On Easy, Crazy is gentler: one thing to learn at a time, and nothing that has to be timed in the air. */
export const EASY_CRAZY = [['spring'], ['spring', 'water'], ['spring', 'hill'], ['portal'], ['portal', 'water'], ['portal', 'wind'], ['loop'], ['zip'], ['hop']];
/** What a Chaos ledge piles up. */
const CHAOS_KINDS = ['water', 'ice', 'mud', 'hill', 'boost', 'wind', 'belt', 'chili', 'crates', 'gap', 'slide', 'giant'];
const fits = (list) => list.every((x, i) => list.slice(i + 1).every((y) => !clashes(x, y)));
const combos = (k, from = 0) => (k === 0 ? [[]] : CHAOS_KINDS.slice(from).flatMap((x, i) => combos(k - 1, from + i + 1).map((rest) => [x, ...rest])));
let chaos2 = null, chaos3 = null; // worked out the first time (levels.js and this module need each other)
export const chaosPool = (three = true) => { chaos2 ??= combos(2).filter(fits); chaos3 ??= combos(3).filter(fits); return three ? [...chaos2, ...chaos3] : chaos2; };

/** What to say at the bottom the first times each Crazy thing turns up on a run (the stunts; duel ones are AIR_TIPS in duo.js). */
export const STUNT_TIPS = {
  hop: 'Springboard: skid onto it to jump the hole. Faster is further',
  zip: 'Zipline: hold to ride it, let go to drop. You fly on, so let go early',
  nethop: 'Net hop: ride the first net all the way down. Let go in the air off the second',
  netboard: 'Net to springboard: ride the net down, then let go so you skid onto the board',
  cart: 'Cart catch: the gold rolls on a cart. Let go in the air to slam down on it',
  cannon: 'Cannon: run in and hold still. Let go when the gauge is on gold',
  rope: 'Rope swing: hold to grab it, then let go at the top of the swing',
  netcannon: 'Net to cannon: keep holding through the throw, into the cannon, then charge it',
  fan: 'Fan lift: hold over the fan to float up. Let go a little early: you glide on',
  flipper: 'Flipper: hold to roll down it, faster and faster. Let go and it flips you',
  castle: 'Bounce castle: hold to bounce on. Let go over a cushion or the plank to drop',
};

/**
 * How each mix shares out the ledges that aren't teaching: set pieces, Crazy, Chaos and the usual kind, how often a Crazy
 * burst starts, how often the last ledge of a world is a Chaos finale, and how long a wild streak may run before a calm one.
 */
const WEIGHTS = {
  hard: {
    mix: { piece: 0.38, crazy: 0.22, chaos: 0.24, plain: 0.16, burst: 0.1, finale: 0.5, streak: 3 },
    wild: { piece: 0.34, crazy: 0.32, chaos: 0.27, plain: 0.07, burst: 0.18, finale: 0.85, streak: 4 },
    chaos: { piece: 0.2, crazy: 0.04, chaos: 0.6, plain: 0.16, burst: 0, finale: 0.9, streak: 4 },
    crazy: { piece: 0.2, crazy: 0.62, chaos: 0.04, plain: 0.14, burst: 0.2, finale: 0, streak: 4 },
  },
  easy: { // gentler: more of the usual kind between, and no set pieces
    wild: { piece: 0, crazy: 0.3, chaos: 0.25, plain: 0.45, burst: 0.06, finale: 0.4, streak: 2 },
    chaos: { piece: 0, crazy: 0, chaos: 0.42, plain: 0.58, burst: 0, finale: 0.5, streak: 2 },
    crazy: { piece: 0, crazy: 0.42, chaos: 0, plain: 0.58, burst: 0.06, finale: 0, streak: 2 },
  },
  rush: {
    wild: { piece: 0.15, crazy: 0.3, chaos: 0.3, plain: 0.25, burst: 0.12, finale: 0.6, streak: 3 },
    chaos: { piece: 0.1, crazy: 0, chaos: 0.55, plain: 0.35, burst: 0, finale: 0.7, streak: 3 },
    crazy: { piece: 0.1, crazy: 0.55, chaos: 0, plain: 0.35, burst: 0.14, finale: 0, streak: 3 },
  },
};
/** From which ledge on each kind may be dealt. */
const FROM = { crazy: 6, chaos: 5, burst: 10 };
/** From here on a Crazy burst may run on over a ledge that would have shown something new (it turns up later, in a mix). */
const BURST_OVER = 13;
/** In a room that picked its floors, the lessons kept before what it picked takes over. */
const PICKED_LESSONS = 7;
const RECENT_PIECES = 4, RECENT_FLOORS = 6;

const keyOf = (f) => [...f].sort().join();
/** The pool a Crazy or Chaos ledge is dealt from, for this style. */
const poolOf = (kind, style, seed) => (kind === 'crazy' ? (style === 'easy' ? (isJumpSeed(seed) ? [...EASY_CRAZY, ...EASY_TRICKS, ...EASY_JUMPS] : isTrickSeed(seed) ? [...EASY_CRAZY, ...EASY_TRICKS] : EASY_CRAZY) : isJumpSeed(seed) ? [...RUN_CRAZY, ...NET_CRAZY, ...TRICK_CRAZY, ...JUMP_CRAZY] : isTrickSeed(seed) ? [...RUN_CRAZY, ...NET_CRAZY, ...TRICK_CRAZY] : isNetSeed(seed) ? [...RUN_CRAZY, ...NET_CRAZY] : RUN_CRAZY) : chaosPool(style !== 'easy'));
/** Easy Crazy on a w seed: the cannon on its own (nothing in the air to time, and a gauge to watch). */
export const EASY_TRICKS = [['cannon']];
/** Easy Crazy on a v seed: the flipper too (it is on the ground, and it flips you as you let go). */
export const EASY_JUMPS = [['flipper']];

/**
 * What ledge i deals, or null when the blend has nothing to do with it (then it is built exactly as it always was).
 * { kind: 'plain' } is a ledge of the usual kind. Otherwise kind is 'piece' (with `piece`), 'crazy' or 'chaos' (with
 * `features`), or 'grass' (a Plain room: just grass). `burst`: the first of a Crazy burst, and how many in a row.
 * `finale`: a Chaos ledge that ends a world.
 *
 * opts: { style: 'easy' | 'hard' | 'rush' (nothing is Easy), mix }. With no mix, only Hard on a z seed blends.
 */
export function dealFor(seed, i, opts = {}) {
  const style = opts.style === 'hard' ? 'hard' : opts.style === 'rush' ? 'rush' : 'easy';
  let mix = opts.mix;
  if (mix != null && !MIXES.includes(mix)) mix = 'mix'; // something newer: the usual
  if (mix == null) { if (style !== 'hard' || !isBlend(seed)) return null; mix = 'mix'; }
  if (mix === 'plain') return { kind: 'grass' };
  const w = WEIGHTS[style][mix];
  if (!w) return null; // Mixed on Easy or Rush: as it always was
  return walk(seed, i, style, w, mix !== 'mix');
}

/** Every ledge from the first up to i, each one looking back at what came before. The same on every phone. */
function walk(seed, i, style, w, picked) {
  const debuts = debutsFor(seed), had = new Set();
  let pieces = [], floors = [], streak = 0, burst = 0, out = null;
  // A room that picked Chaos, Crazy or Wild wants it soon: there, only the first few lessons are kept.
  const teach = (n) => n < 3 || (!!debuts[n] && (!picked || n < PICKED_LESSONS)) || welcomes(n);
  const fits = (n) => !welcomes(n) && n % 10 !== 9 && (n >= BURST_OVER || !debuts[n]); // what a burst may go on over
  for (let n = 0; n <= i; n++) {
    const rng = makeRng(hashString(`blend/${seed}/${n}`));
    let d = { kind: 'plain' };
    if (burst > 0 && fits(n)) { d = { kind: 'crazy' }; burst--; }
    else if (teach(n)) burst = 0; // a burst never runs into an early lesson or a new world
    else if (n % 10 === 9 && n >= 9 && w.finale && rng.chance(w.finale)) d = { kind: 'chaos', finale: true };
    else if (streak >= w.streak || (streak >= w.streak - 1 && rng.chance(0.55))) d = { kind: 'plain' }; // a breather
    else if (n >= FROM.burst && w.burst && rng.chance(w.burst)) {
      let len = rng.int(2, 3);
      for (let k = 1; k < len; k++) if (!fits(n + k)) { len = k; break; }
      if (len >= 2) { d = { kind: 'crazy', burst: len }; burst = len - 1; }
    } else {
      const open = { piece: n >= 5 ? w.piece : 0, crazy: n >= FROM.crazy ? w.crazy : 0, chaos: n >= FROM.chaos ? w.chaos : 0, plain: w.plain };
      let at = rng.next() * Object.values(open).reduce((a, b) => a + b, 0);
      d = { kind: Object.keys(open).find((k) => (at -= open[k]) <= 0) ?? 'plain' };
    }
    if (d.kind === 'piece') { // the ones you haven't had this run first, and never one of the last few
      // The tricks (only a w seed has them) are new, so they come round a little more often until you have had them.
      const ok = piecesFor(seed).filter((id) => PIECES[id].min <= n && !pieces.includes(id)), weigh = (id) => (had.has(id) ? 1 : JUMP_STUNTS.includes(id) ? 7 : TRICK_STUNTS.includes(id) ? 6 : 3); // the jumps (v seeds) newer still
      let at = rng.next() * ok.reduce((a, id) => a + weigh(id), 0);
      const id = ok.find((q) => (at -= weigh(q)) <= 0) ?? ok.at(-1);
      if (id) { d.piece = id; pieces = [id, ...pieces].slice(0, RECENT_PIECES); had.add(id); } else d = { kind: 'plain' };
    }
    if (d.kind === 'crazy' || d.kind === 'chaos') {
      const pool = poolOf(d.kind, style, seed).filter((f) => !floors.includes(keyOf(f)));
      d.features = rng.pick(pool);
      floors = [keyOf(d.features), ...floors].slice(0, RECENT_FLOORS);
    }
    streak = d.kind === 'plain' ? 0 : streak + 1;
    if (n === i) out = d;
  }
  return out;
}

/** How to build a dealt Crazy or Chaos ledge: its features, and its plank. `k` counts retries, each its own deal. */
export function dealFeatures(deal, seed, i, k = 0) {
  const rng = makeRng(hashString(`dealt/${seed}/${i}/${k}`));
  // A Chaos ledge has a lot to read, so its plank is a little bigger. After a retry, a different shape.
  const size = deal.kind === 'chaos' ? rng.pick([1, 1.15, 1.15, 1.3]) : rng.pick([1, 1, 1.15]);
  return { features: deal.features, size };
}

/** A few words for the banner on a Chaos finale or a Crazy burst. */
const NAMES = { water: 'Water', ice: 'Ice', mud: 'Mud', hill: 'Hills', boost: 'Boost', wind: 'Wind', belt: 'Belt', chili: 'Chilli', crates: 'Crates', gap: 'Broken plank', slide: 'Moving plank', giant: 'Mega bird',
  spring: 'Trampoline', net: 'Bouncy net', portal: 'Portals', loop: 'Loop', hop: 'Springboard', zip: 'Zipline', hay: 'Haystack', warp: 'Wormhole', nethop: 'Second net', cart: 'Gold cart', cannon: 'Cannon', rope: 'Rope swing', fan: 'Fan lift', flipper: 'Flipper', castle: 'Bounce castle' };
export const dealLine = (features) => features.filter((f) => NAMES[f]).map((f) => (f === 'gap' && features.includes('long') ? 'Long jump' : NAMES[f])).join(' + ');
