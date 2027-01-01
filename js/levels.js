// Ledge generator. Difficulty is set in milliseconds of release window, then the
// physics is solved backwards to find how long the safe plank has to be.
import { hashString, makeRng } from './rng.js';
import { runPath, stopPoint, ticksToReach, targetSpeed, TICK, AIR_TICKS, TICKS_PER_MS, BOOST, SPRING_TICKS, onCushion } from './physics.js';
import { BUBBLE_SLOW, setCart } from './twists.js';
import { isFresh, pieceFor, pieceFeatures, STUNTS, TRICK_STUNTS, JUMP_STUNTS } from './pieces.js';
import { dealFor, dealFeatures } from './blend.js';
import { cannonPlank, ropePlank, fanPlank, flipperPlank, castlePlank } from './tricks.js';

export const DAILY_LEDGES = 5;
export const WORLD = 10; // ledges in each world

export function difficulty(i) {
  return {
    safeMs: 70 + 66 * Math.exp(-i / 45) + 404 * Math.exp(-i / 9),
    goldMs: 34 + 78 * Math.exp(-i / 24),
    vmax: 5.6 + 2.3 * (1 - Math.exp(-i / 28)),
  };
}

const MIN_PLANK = 0.75; // the bird has to visibly fit on it
const MIN_GOLD = 0.22; // and the gold tip has to be big enough to see and aim for
export const HOP_PAD = 0.45; // a trampoline on the plank, from where it throws you to the lip of its hole

const snap = (x) => Math.round(x * 2) / 2;

// Every mechanic debuts alone, so the game teaches itself. Water and mud always come first. After
// that each run deals its own hand: a tier has more in it than there are turns for it, and whatever
// is left over goes back in with the next one. So two runs in a row show you different things.
export const TIERS = [['water'], ['mud'], ['spring', 'slide', 'hill', 'belt', 'crates', 'seesaw', 'chicks', 'pins', 'bubble'],
  ['ice', 'crumble', 'giant', 'chili', 'net', 'boost', 'portal', 'loop', 'gap', 'elastic', 'tide', 'cart', 'bridge'], ['gate', 'fog', 'wind', 'dark']];
const DEALT = [1, 1, 4, 7, Infinity]; // how many of each tier (and the leftovers) before the next joins in
const DEBUT_AT = [2, 4, 6, 7, 9, 11, 12, 14, 15, 17, 18, 21, 22, 24, 26, 27, 29, 32, 34, 36, 38, 41, 43, 45, 47, 49, 51, 53];
const FLOORS = ['water', 'ice', 'mud'];
/** All that may greet you in a new world: nothing hidden, nothing timed. */
export const GENTLE = ['water', 'mud', 'hill', 'belt', 'crates', 'chicks', 'pins'];
export const welcomes = (i) => i > 0 && i % WORLD === 0;

/** Pairs that would be unfair, unreadable or pointless together. */
const CLASHES = [['slide', 'crumble'], ['slide', 'fog'], ['crumble', 'fog'], ['chili', 'giant'], ['gate', 'hill'],
  ['spring', 'mud'], ['spring', 'slide'], ['spring', 'crumble'], ['spring', 'fog'], ['spring', 'net'], ['net', 'water'], ['net', 'ice'], ['net', 'mud'],
  // one kind of plank at a time
  ...['seesaw', 'gap'].flatMap((p) => ['slide', 'crumble', 'fog', 'spring', 'net', 'mud'].map((f) => [p, f])), ['seesaw', 'gap'], ['gap', 'giant'],
  // one contraption before the brink, and a clear view of it
  ...['belt', 'boost', 'crates', 'portal'].flatMap((p) => ['spring', 'net', 'mud', 'loop'].map((f) => [p, f])),
  ['belt', 'boost'], ['belt', 'ice'], ['belt', 'water'], ['boost', 'ice'], ['boost', 'water'], ['boost', 'chili'], ['boost', 'giant'], ['boost', 'wind'], ['portal', 'hill'], ['portal', 'fog'], ['portal', 'giant'],
  // a rubber band has the last stretch to itself
  ...['spring', 'net', 'loop', 'seesaw', 'gap', 'crates', 'belt', 'boost', 'portal', 'crumble', 'slide', 'fog', 'giant'].map((f) => ['elastic', f]),
  // chicks can't jump, and pins need a plank that stays put and that you can see
  ...['spring', 'net', 'loop', 'seesaw', 'gap', 'portal', 'elastic', 'giant', 'pins', 'chili'].map((f) => ['chicks', f]),
  ...['seesaw', 'gap', 'slide', 'crumble', 'fog', 'net', 'elastic'].map((f) => ['pins', f]),
  // in the dark you only have your memory, so nothing may move or need watching
  ...['fog', 'gate', 'net', 'loop', 'crumble', 'slide', 'portal', 'seesaw', 'gap'].map((f) => ['dark', f]),
  // the band on a loop is painted for one plank, and a mega bird won't fit in it
  ...['spring', 'net', 'water', 'ice', 'mud', 'hill', 'slide', 'crumble', 'seesaw', 'gap', 'giant', 'wind'].map((f) => ['loop', f]),
  // the tide owns the ground at the brink, and one thing that moves with time is enough to watch
  // (and on a hill, letting go later could stop you a hair shorter as it goes out)
  ...['water', 'ice', 'mud', 'hill', 'belt', 'boost', 'crates', 'portal', 'spring', 'net', 'loop', 'elastic', 'fog', 'dark', 'slide', 'crumble', 'gate', 'bubble', 'cart', 'bridge'].map((f) => ['tide', f]),
  // the drawbridge and the cart are planks of their own
  ...['seesaw', 'gap', 'slide', 'crumble', 'fog', 'dark', 'spring', 'net', 'loop', 'elastic', 'pins', 'chicks', 'bubble'].map((f) => ['cart', f]), ['cart', 'bridge'],
  ...['seesaw', 'gap', 'slide', 'crumble', 'fog', 'dark', 'spring', 'net', 'loop', 'elastic', 'pins', 'bubble'].map((f) => ['bridge', f]),
  // slow motion stretches the moment you decide in, so nothing else may keep its own time there
  ...['fog', 'dark', 'slide', 'crumble', 'gate', 'net', 'spring', 'loop', 'portal', 'gap'].map((f) => ['bubble', f]),
  // stunts: a trampoline at a hole in the plank, and the zipline. Each owns the plank, and you have to see it all
  ...['gap', 'seesaw', 'slide', 'crumble', 'fog', 'dark', 'net', 'loop', 'elastic', 'pins', 'chicks', 'cart', 'bridge', 'bubble', 'tide', 'hay', 'warp', 'giant', 'barrel', 'mud', 'zip'].map((f) => ['hop', f]),
  ...['spring', 'net', 'loop', 'portal', 'belt', 'boost', 'crates', 'hay', 'barrel', 'gate', 'hill', 'seesaw', 'slide', 'crumble', 'elastic', 'chicks', 'pins', 'tide', 'cart', 'bridge', 'bubble', 'fog', 'dark', 'giant', 'chili', 'warp'].map((f) => ['zip', f]),
  // tricks (w seeds): the cannon and the rope swing own the plank too, and the cannon stops you, so nothing between it and the brink
  ...['gap', 'seesaw', 'slide', 'crumble', 'fog', 'dark', 'loop', 'elastic', 'pins', 'chicks', 'cart', 'bridge', 'bubble', 'tide', 'hay', 'warp', 'giant', 'barrel', 'zip', 'hop', 'nethop', 'spring', 'portal', 'belt', 'boost', 'crates', 'gate', 'rope', 'mud', 'water', 'ice'].map((f) => ['cannon', f]),
  ...['gap', 'seesaw', 'slide', 'crumble', 'fog', 'dark', 'loop', 'elastic', 'pins', 'chicks', 'cart', 'bridge', 'bubble', 'tide', 'hay', 'warp', 'giant', 'barrel', 'zip', 'hop', 'nethop', 'spring', 'net', 'portal', 'belt', 'boost', 'crates', 'gate', 'mud'].map((f) => ['rope', f]),
  // jumps (v seeds): the fan, the flipper and the bounce castle own the plank as well, and each other
  ...['fan', 'flipper', 'castle'].flatMap((j) => ['gap', 'seesaw', 'slide', 'crumble', 'fog', 'dark', 'loop', 'elastic', 'pins', 'chicks', 'cart', 'bridge', 'bubble', 'tide', 'hay', 'warp', 'giant', 'barrel', 'zip', 'hop', 'nethop', 'spring', 'net', 'portal', 'belt', 'boost', 'crates', 'gate', 'mud', 'cannon', 'rope', 'fan', 'flipper', 'castle'].filter((f) => f !== j).map((f) => [j, f]))];
// Looked up, not searched: it is asked thousands of times for every ledge built. The same answers as CLASHES.some(pair has both).
const CLASH_KEYS = new Set(CLASHES.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`])), CLASHING = new Set(CLASHES.flat());
export const clashes = (a, b) => (a === b ? CLASHING.has(a) : CLASH_KEYS.has(`${a}|${b}`));

export function debutsFor(seed) {
  const rng = makeRng(hashString(`deck/${seed}`));
  const order = [];
  let left = [];
  TIERS.forEach((tier, t) => {
    left = left.concat(tier);
    for (let n = 0; n < DEALT[t] && left.length; n++) order.push(left.splice(rng.int(0, left.length - 1), 1)[0]);
  });
  return Object.fromEntries(DEBUT_AT.map((at, k) => [at, order[k]]));
}

/** What is on every ledge up to `i`. Each choice looks back at the ones before, so what you haven't seen for a while comes round again. */
function featuresUpTo(seed, i, debuts) {
  const all = [], last = {}, times = {};
  for (let n = 0; n <= i; n++) {
    const rng = makeRng(hashString(`mix/${seed}/${n}`));
    let f = [];
    if (debuts[n]) f = [debuts[n]];
    else {
      const quiet = welcomes(n);
      let open = Object.keys(times).filter((g) => !quiet || GENTLE.includes(g));
      const want = !open.length || rng.chance(n < 12 ? 0.12 : 0.05) ? 0 : quiet ? 1 : n > 26 && rng.chance(0.5) ? 3 : n > 11 && rng.chance(0.62) ? 2 : 1;
      while (f.length < want && open.length) {
        // Longest unseen first, and a new one comes back soon so it sinks in. Floors are the heart of it.
        const weigh = (g) => { const ago = n - last[g]; return (ago < 2 ? 0.15 : Math.min(ago, 9)) * (times[g] === 1 ? 1.8 : 1) * (FLOORS.includes(g) ? 1.7 : 1); };
        let at = rng.next() * open.reduce((sum, g) => sum + weigh(g), 0);
        const g = open.find((q) => (at -= weigh(q)) <= 0) ?? open.at(-1);
        f.push(g);
        open = open.filter((q) => q !== g && !clashes(g, q));
      }
    }
    for (const g of f) { last[g] = n; times[g] = (times[g] ?? 0) + 1; }
    all.push(f);
  }
  return all;
}
export const featuresFor = (seed, i) => featuresUpTo(seed, i, debutsFor(seed))[i];

/** opts: { level, features, length (run-up to the brink), size (plank, 1 normal) }, all optional. */
export function makeLedge(seed, i, opts = {}) {
  // A run seed made since the Hard blend (or a room that picked its floors) deals its own mix: set pieces, Crazy and Chaos
  // ledges between the usual ones. Anything that doesn't come out fair is dealt as usual instead.
  // dealFor says null when none of that applies, and 'plain' for a ledge of the usual kind.
  const deal = !opts.features && opts.level == null ? dealFor(seed, i, opts) : null;
  if (deal && deal.kind !== 'plain') {
    const L = deal.kind === 'piece' ? pieceLedge(seed, i, deal.piece) : dealtLedge(seed, i, deal);
    if (L) return Object.assign(L, deal.burst ? { burst: deal.burst } : {}, deal.finale ? { finale: true } : {});
    if (deal.kind === 'grass') return makeLedge(seed, i, { features: [] });
  }
  // A fresh Hard seed (newer phones only) now and then deals a set piece instead. Everything else is built as it always was.
  if (opts.style === 'hard' && !opts.features && opts.level == null && isFresh(seed) && !deal) {
    const piece = pieceFor(seed, i, debutsFor(seed));
    if (piece) {
      const L = pieceLedge(seed, i, piece);
      if (L) return L;
    }
  }
  const rng = makeRng(hashString(`${seed}/${i}`));
  const level = opts.level ?? i;
  const d = difficulty(level);
  const debuts = opts.features ? {} : debutsFor(seed);
  const features = opts.features ?? featuresFor(seed, level);
  const has = (f) => features.includes(f);
  const welcome = !opts.features && welcomes(i);
  const floors = features.filter((f) => FLOORS.includes(f)).sort((a, b) => (a === 'mud' ? -1 : b === 'mud' ? 1 : 0));

  const patches = [];
  const hills = [];
  let start = 2.5; // clear run-up before anything happens
  let gate = null;
  if (has('gate')) {
    const period = rng.range(2.3, 2.9);
    gate = { at: rng.range(3.2, 4.2), period, shut: period * 0.42, phase: rng.range(0, period) };
    start = gate.at + 1;
  }
  if (has('hill')) {
    const w = snap(rng.range(4.5, floors.length ? 5.5 : 7));
    const h = rng.range(0.1, 0.15) * w * (rng.chance(0.25) ? -1 : 1);
    const at = start + snap(rng.range(0, 1));
    hills.push({ a: at, b: at + w, h });
    start = at + w + 0.5;
  }

  // Floors are laid backwards from the brink, so they always sit in the braking zone.
  const spans = floors.map((type) => ({
    type,
    w: type === 'mud' ? rng.range(1.1, 1.8) : rng.range(1.9, 3.1),
    // Mud runs right to the brink. With grass after it, you could just brake on that.
    after: type === 'mud' ? 0 : rng.range(0.2, 0.6),
  }));
  spans.unshift(...contraptions(has, rng, d.vmax ** 2 / 15.2));
  if (has('barrel')) spans.push({ type: 'barrel', w: 0.7, after: rng.range(0.4, 0.8) }); // behind everything else: bump it, then slide on with what it left you
  const tide = has('tide') ? { lo: rng.range(0.3, 0.45), hi: rng.range(2.3, 2.8), period: rng.range(3.5, 4.3), phase: rng.range(0, 6.28), locked: false } : null;
  const pad = has('spring') ? rng.range(0.9, 1.5) : 0; // the trampoline sits just before the brink
  const need = start + (pad ? pad + 0.9 : 0) + spans.reduce((sum, p) => sum + p.w + p.after, 0) + (has('portal') ? 1.8 : 0) + (tide ? tide.hi + 0.4 : 0) + (has('zip') ? 9 : 0); // a portal cuts the run short; a zipline needs a long one
  let cliff = Math.max(opts.length ?? (level < 2 ? 8.5 + level : rng.range(7.5, 12)), need) + rng.range(0, 0.49); // opts.length: a run-up chosen elsewhere (the duel)
  const spring = pad ? cliff - pad : null;
  let to = pad ? spring - 0.6 : cliff;
  const gear = { belt: null, boosts: null, crates: null, portal: null, loop: null, seesaw: null, gap: null, elastic: null };
  let barrel = null;
  for (const p of spans) {
    to -= p.after;
    if (p.type === 'belt') gear.belt = { a: to - p.w, b: to, v: p.v };
    else if (p.type === 'boost') gear.boosts = [to - p.w, to];
    else if (p.type === 'crates') gear.crates = { at: to, cost: 0 };
    else if (p.type === 'portal') gear.portal = { a: to - p.w, b: to };
    else if (p.type === 'barrel') barrel = { at: to - p.w };
    else patches.unshift({ a: to - p.w, b: to, type: p.type });
    to -= p.w;
  }
  const chili = has('chili') ? snap(rng.range(2.5, 4)) + (gate ? 2 : 0) : null;
  const giant = has('giant') ? snap(rng.range(2.5, 4)) + (gate ? 2 : 0) : null;
  const wind = has('wind') ? (debuts[level] === 'wind' || rng.chance(0.5) ? 1 : -1) * rng.range(1.8, 2.8) : 0;

  if (tide) { // sized with the water half way in. It floods right up to the brink
    tide.w = (tide.lo + tide.hi) / 2;
    patches.push({ a: cliff - tide.w, b: cliff, type: 'water', tide: true });
  }
  const ledge = { i, level, cliff, patches, hills, tide, chili, giant, wind, gate, spring, net: null, fog: has('fog'), slide: null, crumble: null, ...gear, vmax: d.vmax, features };
  if (barrel) ledge.barrel = barrel;
  // Crates cost a share of the speed you arrive with, so a full run always gets through and a slow skid never does.
  if (ledge.crates) ledge.crates.cost = 0.42 * targetSpeed(ledge, ledge.crates.at) ** 2;


  if (has('net')) {
    // The brink sits about halfway along the flight, so you have to come down early to land.
    const at = Math.max(start + 1.2, rng.range(5, 6.8)) + rng.range(0, 0.49);
    const run = runPath(ledge, at);
    ledge.net = at;
    const flight = (run.v.at(-1) + 0.3 * wind) * AIR_TICKS * TICK;
    // Net stunts: the throw lands you on an island (the near bit), so the brink is just before where it comes down.
    // Ride it out: let go in the air and you mostly slam down short of it.
    if (has('nethop') || has('hop')) ledge.cliff = cliff = at + flight - rng.range(0.5, 0.85);
    else ledge.cliff = cliff = at + flight * rng.range(0.42, 0.56);
  }

  if (has('loop')) {
    // The brink is placed so that the moment to let go is on your way round, never before or after.
    const at = Math.max(start + 2.4, rng.range(5, 6.4)) + rng.range(0, 0.49);
    ledge.loop = { at };
    const { arc } = runPath(ledge, at + 0.5), on = arc.findIndex((t) => t > 0), round = arc.filter((t) => t > 0).length;
    // It throws you well clear, so it never stands between you and the plank.
    const off = Math.min(on + round * rng.range(0.42, 0.66), on + round - d.safeMs * 1.35 * TICKS_PER_MS - 20);
    ledge.cliff = cliff = Math.max(at + 3.5, stopPoint(ledge, runPath(ledge, at + 0.5), Math.round(off)));
  }

  if (has('zip')) {
    // A zipline from a post on the run-up out over the plank. Grab it running and it carries you; let go and you drop, flying
    // on, so you let go well before the plank. It starts far enough back that letting go the moment you grab it is short.
    ledge.zip = { a: Math.max(start + 1.2, cliff - 7), b: cliff + 40, top: rng.range(2.3, 2.55) }; // its far post is set once the plank is
    for (let k = 0; k < 4; k++) {
      const p = runPath(ledge, ledge.zip.a + 1), grab = p.s.findIndex((x) => x >= ledge.zip.a) + 1;
      const over = stopPoint(ledge, p, Math.min(grab, p.s.length - 1)) - (cliff - rng.range(0.7, 1.4));
      if (over <= 0) break;
      ledge.zip.a = Math.max(start + 1.2, ledge.zip.a - over);
    }
  }

  if (has('seesaw')) { // only its middle will hold you, so that is what gets sized
    const end = rng.range(0.9, 1.3);
    ledge.seesaw = { hold: cliff + end, far: end };
  }
  if (has('elastic')) ledge.elastic = { at: cliff - rng.range(1.1, 1.7) };
  const from = ledge.seesaw?.hold ?? cliff;

  // Plank lengths vary around the curve. A tiny plank pays extra.
  const debut = !!debuts[level];
  let size = opts.size ?? (level < 3 || debut || has('fog') || has('dark') ? 1 : rng.pick([0.68, 0.85, 1, 1, 1.15, 1.35])); // opts.size: a plank size chosen elsewhere (the duel)
  if (welcome || ledge.seesaw || has('gap')) size = Math.max(welcome ? 1 : 0.85, size);
  const slowK = has('bubble') ? BUBBLE_SLOW : 1; // in slow motion a plank half as long takes as long to land on
  const safeMs = Math.max(58, d.safeMs * size * (debut || welcome ? 1.15 : 1) * (ledge.fog || has('dark') ? 1.2 : 1) * (ledge.net && !debut ? 0.85 : 1)) * slowK;
  const path = runPath(ledge, cliff + 9);
  const first = ticksToReach(ledge, path, cliff);
  let safe = Math.round(safeMs * TICKS_PER_MS);
  while (stopPoint(ledge, path, first + safe) - from < (ledge.seesaw ? 0.55 : MIN_PLANK)) safe++; // there is more see-saw either side
  // A full-speed launch must always be too much, or you could let go in the air and be fine.
  if (spring) safe = Math.min(safe, path.s.findIndex((s) => s >= spring - 0.35) - first);
  const gold = Math.round(Math.min(d.goldMs * slowK, safeMs * 0.42) * TICKS_PER_MS);
  ledge.edge = ledge.edge0 = stopPoint(ledge, path, first + safe);
  ledge.gold = ledge.gold0 = Math.min(stopPoint(ledge, path, first + safe - gold), ledge.edge - MIN_GOLD);
  if (Object.values(gear).some(Boolean) || ledge.loop) ledge.gold = ledge.gold0 = Math.max(ledge.gold, from + (ledge.seesaw ? 0.3 : 0.35)); // always some plain wood to aim past
  ledge.safeTicks = [first, first + safe];
  ledge.goldTicks = [ticksToReach(ledge, path, ledge.gold), first + safe];
  ledge.tiny = size < 0.8;
  if (has('bubble')) ledge.bubble = { slow: BUBBLE_SLOW, a: Math.max(0.5, path.s[first] - 1.4) }; // you are well inside before the moment comes
  if (has('cart')) {
    // The gold rides a cart up and down the plank, beyond the fox's reach. It is a little longer than a gold tip, as it moves.
    const len = Math.max(0.3, (ledge.edge0 - ledge.gold0) * 1.15), lo = cliff + 0.6;
    ledge.edge = ledge.edge0 = Math.max(ledge.edge0, lo + len + rng.range(0.85, 1.2));
    ledge.gold = ledge.gold0 = ledge.edge0 - len;
    ledge.cart = { lo, hi: ledge.edge0, len, period: rng.range(2.2, 2.9), phase: rng.range(0, 6.28), locked: false };
    setCart(ledge, 0);
    Object.assign(ledge.cart, { a: ledge.gold0, b: ledge.edge0 }); // judged at the far end until it is played
    ledge.safeTicks = [first, ticksToReach(ledge, path, ledge.edge0) - 1];
    ledge.goldTicks = [ticksToReach(ledge, path, ledge.gold0), ledge.safeTicks[1]];
    ledge.tiny = false;
  }
  if (has('bridge')) {
    // The far part of the plank is a drawbridge with the gold at its end. What is left is still a plank you can stop on.
    const plank = ledge.edge0 - cliff, tip = ledge.edge0 - ledge.gold0, leaf = Math.max(tip + 0.25, Math.min(0.95, Math.max(0.6, plank * 0.5)) * rng.range(0.92, 1)), at = cliff + Math.max(0.8, plank - leaf);
    ledge.edge = ledge.edge0 = at + leaf;
    ledge.gold = ledge.gold0 = ledge.edge0 - tip;
    ledge.bridge = { at, period: rng.range(2.7, 3.4), share: 0.44, phase: rng.range(0, 3.4), k: 0, up: false, locked: false };
    ledge.wall = null;
    ledge.safeTicks = [first, ticksToReach(ledge, path, ledge.edge0) - 1];
    ledge.goldTicks = [ticksToReach(ledge, path, ledge.gold0), ledge.safeTicks[1]];
    ledge.tiny = false;
  }

  if (has('hay')) {
    // A haystack on the plank. Reach it slowly and it catches you, a safe stop. Fast, you burst through and keep going for the gold beyond.
    const at = cliff + Math.max(0.5, Math.min(1, (ledge.edge0 - cliff) * rng.range(0.35, 0.55)));
    ledge.hay = { at, cost: rng.range(0.3, 0.4) * targetSpeed(ledge, at) ** 2 };
    const p = runPath(ledge, cliff + 12), burst = ticksToReach(ledge, p, at + 1e-4);
    let post = Math.round(safeMs * rng.range(0.5, 0.65) * TICKS_PER_MS);
    while (stopPoint(ledge, p, burst + post) - at < 0.7) post++; // room past it for plain wood and the gold
    ledge.edge = ledge.edge0 = stopPoint(ledge, p, burst + post);
    ledge.gold = ledge.gold0 = Math.max(at + 0.3, Math.min(stopPoint(ledge, p, burst + post - gold), ledge.edge0 - MIN_GOLD));
    ledge.safeTicks = [first, ticksToReach(ledge, p, ledge.edge0) - 1];
    ledge.goldTicks = [ticksToReach(ledge, p, ledge.gold0), ledge.safeTicks[1]];
    ledge.tiny = false;
  }
  if (has('warp')) {
    // A portal on the plank, over a hole far too long to slide across. Stop short of it, safe; slide into it and you pop out on the gold beyond.
    const a = ledge.edge0, b = a + rng.range(1.5, 2.2);
    ledge.portal = { a, b };
    ledge.gap = { a, b };
    const p = runPath(ledge, b + 9), far = ticksToReach(ledge, p, b), room = Math.round(d.goldMs * 1.3 * TICKS_PER_MS);
    ledge.gold = ledge.gold0 = b;
    ledge.edge = ledge.edge0 = Math.max(stopPoint(ledge, p, far + room), b + 0.5);
    ledge.safeTicks = [first, far - 1];
    ledge.goldTicks = [far, ticksToReach(ledge, p, ledge.edge0) - 1];
    ledge.tiny = false;
  }
  if (has('gap')) {
    // A plank with a hole in it. The near part is the safe stop, and the gold is on the far side. A long one is a leap of faith.
    const a = ledge.edge0, b = a + (has('long') ? rng.range(1.5, 2.1) : rng.range(0.7, 1.05));
    ledge.gap = { a, b }; // first: off a zipline, coming down in it is a fall (it changes nothing else)
    const far = ticksToReach(ledge, path, b), room = Math.round(d.goldMs * 1.25 * TICKS_PER_MS);
    ledge.gold = ledge.gold0 = b;
    ledge.edge = ledge.edge0 = Math.max(stopPoint(ledge, path, far + room), b + 0.45);
    ledge.goldTicks = [far, ticksToReach(ledge, path, ledge.edge0) - 1];
  }
  if (has('slide')) {
    const plank = ledge.edge0 - cliff;
    const amp = Math.min(1.3, Math.max(0.5, plank * 0.4));
    // Stretch the average so that, pulled right in, there is still room to land.
    const reach = Math.max(0, amp + (ledge.edge0 - ledge.gold0) + 0.3 - plank);
    ledge.edge0 += reach;
    ledge.gold0 += reach;
    ledge.edge = ledge.edge0;
    ledge.gold = ledge.gold0;
    ledge.slide = { amp, period: 3.6 - 1.1 * (1 - Math.exp(-level / 30)), phase: rng.range(0, 6.28) };
  }
  if (has('crumble')) {
    // Starts long and loses a board at a time, down to a plank that is still fair.
    const board = 0.3;
    const plank = ledge.edge0 - cliff;
    const goldLen = Math.max(1, Math.round((ledge.edge0 - ledge.gold0) / board)) * board;
    const n = Math.min(21, Math.ceil((plank * 1.35) / board) + 3); // any longer and the tip is off the screen
    const least = Math.max(plank * 0.75, goldLen + 0.45, MIN_PLANK);
    ledge.edge = ledge.edge0 = cliff + n * board;
    ledge.gold = ledge.gold0 = ledge.edge0 - goldLen;
    ledge.crumble = { board, n, delay: 0.9, every: 0.55, most: Math.max(2, Math.floor((n * board - least) / board)) };
    ledge.tiny = false;
  }
  if (has('hop')) {
    // Stunts: a trampoline at the lip of a hole in the plank. Stop before it and you are safe on the near bit: an island, after
    // a trampoline before the cliff that you can hit flat out. Skid onto it and it throws you over the hole, further the faster
    // you reach it, so when you let go decides how far the second jump goes. Too weak and you come down in the hole.
    const full = runPath(ledge, cliff + 12);
    let land = cliff + 0.15;
    if (spring != null) { const n = full.s.findIndex((x) => x >= spring); land = Math.max(land, spring + full.v[n] * SPRING_TICKS * TICK); }
    if (ledge.net != null) land = Math.max(land, landing(full)); // net stunts: where the throw puts you down, still running
    // After a first trampoline the island is short, so a launch from it still has some go in it; you choose before it.
    const two = spring != null || ledge.net != null;
    const at = land + (two ? rng.range(0.45, 0.75) : rng.range(0.75, 1.1)), a = at + HOP_PAD;
    const b = a + (has('long') ? rng.range(1.25, 1.6) : two ? rng.range(0.7, 1) : rng.range(0.8, 1.15));
    ledge.hops = [at];
    ledge.gap = { a, b };
    const p = runPath(ledge, b + 14), far = ticksToReach(ledge, p, b + 1e-6);
    // Let go in the air and you fly on just the same, so where that takes you has to be over the edge: a full-speed launch
    // is always too much. Then the far bit is as long as the window wants, up to that.
    const up = ledge.net != null ? p.air.findIndex((x, n) => x > 0 && p.s[n] >= at - 1e-9) : p.air.findIndex((x) => x > 0); // after a net: off the trampoline, not the throw
    const flat = stopPoint(ledge, p, up + 1) - 0.3;
    let post = Math.round(safeMs * 0.8 * TICKS_PER_MS);
    while (stopPoint(ledge, p, far + post) - b < MIN_PLANK) post++;
    ledge.edge = ledge.edge0 = Math.min(stopPoint(ledge, p, far + post), flat);
    post = Math.min(post, ticksToReach(ledge, p, ledge.edge0) - far);
    ledge.gold = ledge.gold0 = Math.max(b + 0.25, Math.min(stopPoint(ledge, p, far + post - gold), ledge.edge0 - MIN_GOLD));
    ledge.safeTicks = [ticksToReach(ledge, p, cliff), ticksToReach(ledge, p, at) - 1]; // the near bit
    ledge.goldTicks = [ticksToReach(ledge, p, ledge.gold0), far + post];
    ledge.tiny = false;
  }
  if (has('nethop') && ledge.net != null) {
    // Net hop: the net on the grass throws you onto an island. Ride it out (let go in the air and you slam down short of it),
    // keep running, and a second net on the island's far lip throws you over a hole to the plank. Let go in that throw for the
    // gold. Let go on the island instead and the second net catches you: a safe stop.
    const full = runPath(ledge, cliff + 14), land = landing(full);
    const at = land + rng.range(1, 1.35), a = at + 0.08;
    ledge.nets = [at];
    const p0 = runPath(ledge, at + 0.01), u = p0.v.at(-1), flight = (u + 0.3 * wind) * AIR_TICKS * TICK;
    const b = at + flight * rng.range(0.36, 0.44);
    ledge.gap = { a, b };
    const p = runPath(ledge, at + flight + 2), far = ticksToReach(ledge, p, b + 1e-6);
    let post = Math.round(safeMs * 0.75 * TICKS_PER_MS);
    while (stopPoint(ledge, p, far + post) - b < MIN_PLANK) post++;
    // Ride the second throw all the way down and you are past the end.
    const down = p.s.findIndex((x, n) => n > far && p.air[n] === 0 && x > b);
    ledge.edge = ledge.edge0 = Math.min(stopPoint(ledge, p, far + post), (down > 0 ? p.s[down] : at + flight) - 0.6);
    post = Math.min(post, ticksToReach(ledge, p, ledge.edge0) - far);
    ledge.gold = ledge.gold0 = Math.max(b + 0.3, Math.min(stopPoint(ledge, p, far + post - gold), ledge.edge0 - MIN_GOLD));
    ledge.safeTicks = [ticksToReach(ledge, p, cliff), far + post];
    ledge.goldTicks = [ticksToReach(ledge, p, ledge.gold0), far + post];
    ledge.tiny = false;
  }
  if (has('cannon') || has('rope')) {
    // Tricks (w seeds): the cannon at the brink, or the rope swing, over a hole to a plank (tricks.js). How long you hold in
    // the cannon, or on the rope, sets how far it throws you, so the windows are in ticks of that.
    const want = { safe: Math.round(safeMs * TICKS_PER_MS), gold, len: 1.3 * size };
    if (has('cannon')) cannonPlank(ledge, want); else ropePlank(ledge, want);
    ledge.edge0 = ledge.edge; ledge.gold0 = ledge.gold;
    ledge.tiny = false;
  }
  if (has('fan') || has('flipper') || has('castle')) {
    // Jumps (v seeds): the fan lift, the flipper, the bounce castle, over a hole to a plank (tricks.js). Windows in ticks, as the
    // tricks; these are new to read, so the plank never goes below about a tenth of a second, whatever the level.
    const want = { safe: Math.round(Math.max(safeMs, 110) * TICKS_PER_MS), gold: Math.max(gold, Math.round(34 * TICKS_PER_MS)), len: 1.3 * size, n: has('long') ? 3 : 2 };
    if (has('fan')) fanPlank(ledge, want); else if (has('flipper')) flipperPlank(ledge, want); else castlePlank(ledge, want);
    ledge.edge0 = ledge.edge; ledge.gold0 = ledge.gold;
    ledge.tiny = false;
  }
  if (ledge.zip) ledge.zip.b = Math.max(ledge.edge0, ledge.gap?.b ?? 0) + 0.9; // the far post, out past the plank
  ledge.dark = has('dark');
  if (has('chicks')) ledge.chicks = chickTrail(ledge);
  if (has('pins')) ledge.pins = pinRows(ledge);
  return ledge;
}

/** Where a run first comes down from a throw or a bounce, still running. */
function landing(p) {
  for (let n = 1; n < p.s.length; n++) if (p.air[n - 1] > 0 && !(p.air[n] > 0)) return p.s[n];
  return p.s.at(-1);
}

/** How far behind your toes each chick is. It is home if that puts it on the plank. A gold stop always brings home all three. */
const chickTrail = (ledge) => { const k = Math.min(1, ((ledge.gold0 - ledge.cliff) * 0.95) / 0.86); return [0.42 * k, 0.62 * k, 0.86 * k]; };
/** Rows of one, two and three pins that lead up to the gold tip, so a gold stop is a strike. */
function pinRows(ledge) {
  const last = ledge.gold0 - 0.1, rows = [];
  for (let k = 0; k < 3 && last - k * 0.3 > ledge.cliff + 0.15; k++) rows.unshift(last - k * 0.3);
  return rows.length ? rows : [last];
}

/** What stands between the floors and the brink, nearest the brink first. `reach` is how far a skid goes on grass. */
function contraptions(has, rng, reach) {
  const out = [];
  const slowest = Math.max(1.6, 7.6 * (has('giant') ? 0.6 : 1) - (has('wind') ? 2.8 : 0)); // the least your feet can grip here
  if (has('crates')) out.push({ type: 'crates', w: 0.8, after: rng.range(1.55, 1.95) });
  // Touching a boost strip or being carried off a belt must never be enough by itself.
  if (has('boost')) out.push({ type: 'boost', w: 1.35, after: out.length ? 0.7 : BOOST / 2 / slowest + rng.range(0.2, 0.5) });
  if (has('belt')) {
    const on = rng.chance(0.55), v = on ? rng.range(2.2, 2.8) : -rng.range(1.9, 2.4);
    out.push({ type: 'belt', v, w: on ? rng.range(2.4, 3.2) : rng.range(2.6, 3.3), after: out.length ? 0.6 : on ? (v * v) / 2 / slowest + rng.range(0.25, 0.6) : rng.range(0.15, 0.4) });
  }
  if (has('portal')) out.push({ type: 'portal', w: rng.range(2.8, 3.6), after: out.length ? 0.7 : reach * rng.range(0.42, 0.58) });
  return out;
}

// Five ledges a day, each drawn from its own pool, so the week has variety.
const DAILY_POOLS = [
  { level: 6, from: [['water'], ['mud'], ['ice']] },
  { level: 10, from: [['spring'], ['slide'], ['crumble']] },
  { level: 12, from: [['hill', 'ice'], ['giant', 'water'], ['chili', 'mud']] },
  { level: 14, from: [['gate', 'water'], ['fog'], ['wind', 'mud'], ['net']] },
  { level: 20, from: [['chili', 'water'], ['spring', 'ice'], ['giant', 'slide'], ['net', 'slide']] },
];

export function dailyLedge(dateKey, i) {
  const { level, from } = DAILY_POOLS[i];
  const features = makeRng(hashString(`pool/${dateKey}/${i}`)).pick(from);
  return makeLedge(`daily/${dateKey}`, i, { level, features });
}

/** Local calendar day, so the daily turns over at the player's own midnight. */
export function todayKey(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function dailyNumber(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 11, 22)) / 864e5);
}

/* ---------- set pieces (fresh Hard seeds only) ---------- */

/**
 * Where you would stop for every hold, and what that stop is worth. Used to check a set piece is fair before it is dealt:
 * a later let-go always stops you further on, there is room to land and a gold to aim for, and holding on is never enough.
 */
export function windows(L, step = 2) {
  const path = runPath(L, Math.max(L.edge0, L.edge) + 4), out = { safe: 0, gold: 0, monotone: true, lastFalls: true, runs: [] };
  let before = -Infinity, was = '';
  for (let n = 30; n < path.s.length; n += step) {
    const s = stopPoint(L, path, n), v = s > L.edge ? 'fall' : L.castle && onCushion(L, s) ? 'safe' : L.gap && s > L.gap.a && s < L.gap.b ? 'fall' : s < L.cliff ? 'short' : s >= Math.max(L.gold, L.gap?.b ?? 0) ? 'perfect' : 'safe';
    if (s < before - 1e-6) out.monotone = false;
    before = s;
    if (v === 'safe' || v === 'perfect') out.safe += step;
    if (v === 'perfect') out.gold += step;
    if (v !== was) { out.runs.push([v, n]); was = v; }
  }
  out.lastFalls = was === 'fall';
  out.safeMs = out.safe / TICKS_PER_MS;
  out.goldMs = out.gold / TICKS_PER_MS;
  return out;
}

/** Fair enough to deal: a later let-go always stops further on, there is room to land and a gold, and holding on falls. */
const dealable = (L) => { const w = windows(L); return w.monotone && w.lastFalls && w.safeMs >= 55 && w.goldMs >= 14 && L.edge - L.cliff <= 7.5 && stuntFair(L, w); };
/** And for the stunts: a gold that is a real decision (no long stretch where it makes no odds when you let go), and room to land past the hole. */
const stuntFair = (L, w) => w.goldMs <= 190 && (!(L.hops || L.zip || L.nets || L.cannon || L.rope || L.fan || L.flipper || L.castle) || !L.gap || L.edge0 - L.gap.b >= 0.7);

/** A Crazy or Chaos ledge from the blend (blend.js), or null if none of a few tries came out fair. */
function dealtLedge(seed, i, deal) {
  if (deal.kind === 'grass') return null;
  for (let k = 0; k < 5; k++) {
    const { features, size } = dealFeatures(deal, seed, i, k);
    const L = makeLedge(`${seed}/${deal.kind}${k || ''}`, i, { features, size });
    if (dealable(L)) return Object.assign(L, { i, deal: deal.kind });
  }
  return null;
}

/** A set piece's ledge, or null if this one didn't come out fair (then the usual ledge is dealt). */
export function pieceLedge(seed, i, piece) {
  for (let k = 0; k < 6; k++) {
    const { features, size, tweak } = pieceFeatures(piece, seed, i, k);
    const L = makeLedge(`${seed}/${piece}${k || ''}`, i, { features, size });
    if (tweak && !tweak(L)) continue;
    const w = windows(L);
    if (!w.monotone || !w.lastFalls || w.safeMs < 55 || w.goldMs < 14 || L.edge - L.cliff > 7.5) continue;
    if ((STUNTS.includes(piece) || TRICK_STUNTS.includes(piece) || JUMP_STUNTS.includes(piece)) && !stuntFair(L, w)) continue;
    return Object.assign(L, { i, piece });
  }
  return null;
}
