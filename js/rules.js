// Game modes, the fox's patience, bites and goals. No graphics here, so tests and the simulator use it too.

import { runPath, ticksToReach } from './physics.js';
import { hashString, makeRng } from './rng.js';

export const MODES = {
  easy: { name: 'Easy', line: 'Relaxed: the fox waits, and a dodge is free.', tag: '' },
  hard: { name: 'Hard', line: 'The fox charges the moment you land.', tag: 'h' },
  rush: { name: 'Rush', line: 'Beat the clock: every gold adds time.', tag: 'r' },
  nest: { name: 'Nest', line: 'Each ledge adds corn. Bank it or lose it.', tag: 'n' },
};
export const modeByTag = (tag) => Object.keys(MODES).find((m) => MODES[m].tag === (tag ?? '')) ?? 'easy';

/** Nest: levels climb this much faster, and you lose what you haven't banked. */
export const NEST = 2;
/** And every ledge puts more in than the last one did. */
export const nestExtra = (i) => Math.min(5, Math.floor((i + 1) / 2));
export const RUSH = { seconds: 60, gold: 1.25, miss: 3, most: 4, clutch: 10 };
/**
 * Seconds a gold stop adds in Rush. Every gold in a row adds half a second more, up to `most`, so a streak is worth
 * protecting. In the last `clutch` seconds each gold adds one more on top, and double time doubles the lot.
 */
export function rushGold(combo, left = Infinity, double = false) {
  const base = Math.min(RUSH.most, RUSH.gold + 0.5 * (Math.max(1, combo) - 1)) + (left <= RUSH.clutch ? 1 : 0);
  return Math.round(base * (double ? 2 : 1) * 100) / 100;
}

/** Prizes that only turn up in Rush, on ledges the usual prizes leave free. Only a gold stop wins one. */
export const RUSH_PRIZES = {
  freeze: { name: 'Freeze', hint: 'The clock stops for 6 seconds', odds: 3, secs: 6 },
  hourglass: { name: 'Hourglass', hint: '+5 seconds, right now', odds: 3, gives: 5 },
  double: { name: 'Double time', hint: 'Your next 3 golds add twice the time', odds: 2, lasts: 3 },
};
export function rushPrizeFor(seed, ledge) {
  if (ledge.i < 2 || ledge.fog || prizeFor(seed, ledge)) return null;
  const h = hashString(`rush/${seed}/${ledge.i}`);
  if (h % 3) return null;
  let pick = makeRng(h).next() * Object.values(RUSH_PRIZES).reduce((a, p) => a + p.odds, 0);
  return Object.keys(RUSH_PRIZES).find((id) => (pick -= RUSH_PRIZES[id].odds) < 0) ?? 'freeze';
}
/**
 * A lit fuse on some Rush ledges: let go before it burns down, land, and you win `gives` seconds.
 * It makes you hurry exactly when hurrying is dangerous. Never on a plank with a prize, a moving plank, a barrier or fog.
 */
export const FUSE = { secs: 4.5, gives: 4 };
export function hasFuse(seed, ledge) {
  if (ledge.i < 3 || ledge.fog || ledge.slide || ledge.gate || prizeFor(seed, ledge) || rushPrizeFor(seed, ledge)) return false;
  return hashString(`fuse/${seed}/${ledge.i}`) % 5 === 0;
}

/** A perfect stop flings you up to this much further onto the next ledge, away from the fox. */
export const LEAP = 1.2;

/** A shorter run-up can make a slippery ledge harder to time, so there you land less far on: gold must never cost you. */
export function leapFor(ledge) {
  const window = (from) => {
    const p = runPath(ledge, ledge.edge0 + 3, from);
    return ticksToReach(ledge, p, ledge.edge0) - ticksToReach(ledge, p, ledge.cliff);
  };
  const fair = window(0) * 0.93;
  return [LEAP, 0.9, 0.6, 0.3].find((far) => window(far) >= fair) ?? 0;
}

/**
 * Seconds you can stand still before the fox gets you. On Hard it is on you as you land, so you have
 * to be holding already. A perfect stop leaves it behind for a moment, and a working barrier buys one full swing.
 */
export function grace(style, i, { lead = false, learning = false, gate = false } = {}) {
  if (style !== 'hard') return i < 9 ? 9 : Math.max(4.2, 9 - i * 0.1);
  if (gate) return 3.3;
  return (learning ? 1 : 0.2 + 0.15 * Math.exp(-i / 10)) + (lead ? 0.9 : 0);
}

/** How far onto the plank the fox can still reach. The first two ledges are safe, so nobody meets it too early. */
export function biteReach(ledge, i = ledge.i) {
  if (i < 2) return 0;
  return Math.min(0.5, 0.3 * (ledge.edge - ledge.cliff), 0.6 * (ledge.gold - ledge.cliff));
}

/** Seconds between the fox crouching and its jaws closing. `told` is how many lunges you have ever met: the first is slow, so you can learn it. */
export function dodgeTime(style, i, told) {
  if (told < 1) return 1.9;
  if (style === 'hard') return 0.34 + 0.08 * Math.exp(-i / 15);
  return told < 3 ? 1.1 : 0.58 + 0.3 * Math.exp(-i / 18);
}

/** A dodge this late and the fox sails straight past you, off the end. */
export const lateBy = (style) => (style === 'hard' ? 0.075 : 0.14);
export const AWAY = 2; // ledges until it climbs back

export const MAX_FEATHERS = 3;
/** A pile of corn on a trap, left where the fox can reach. Dare to stop on it and it's yours, but it pounces. */
export const BAIT = 8;
export function hasBait(seed, ledge) {
  if (ledge.i < 7 || ledge.tiny || ledge.seesaw || ledge.giant != null || ledge.pins || ledge.chicks || ledge.elastic || biteReach(ledge) < 0.3 || prizeFor(seed, ledge)) return false;
  return hashString(`bait/${seed}/${ledge.i}`) % 4 === 0;
}

/**
 * Prizes float over the gold tip, and only a perfect stop collects one: a dare, never a safety net.
 * `odds`: how often each turns up. `lasts`: ledges, planks or jumps it is good for. `hint` is said the first time you win one.
 */
export const PRIZES = {
  feathers: { name: 'Power feathers', hint: 'Spend them to dodge or flap', odds: 5, gives: 2 },
  paint: { name: 'Gold paint', hint: 'Bigger gold tips for 3 planks', odds: 4, lasts: 3 },
  slow: { name: 'Slow motion', hint: 'Take your time for 2 ledges', odds: 4, lasts: 2 },
  popcorn: { name: 'Popcorn', hint: 'Your next 2 gold jumps rain corn', odds: 3, lasts: 2 },
  bone: { name: 'Bone', hint: 'The fox is gone for 2 ledges', odds: 3, lasts: AWAY },
  jet: { name: 'Jetpack', hint: 'Fly right over the next 3 ledges', odds: 1.4, lasts: 3 },
};
export const SLOW_PACE = 0.6; // how fast slow motion runs
export const SHOWER = 10; // corn in a popcorn jump, instead of the usual three
const FIRST_PRIZE = 4, SPACING = 4; // one prize in every four ledges, never two in a row

/** Which prize comes up n-th. Never the same as either of the last two, so there is always something new to want. */
function prizeKind(seed, n) {
  const rng = makeRng(hashString(`prizes/${seed}`));
  let last = '', before = '';
  for (let k = 0; k <= n; k++) {
    const open = Object.entries(PRIZES).filter(([id]) => id !== last && id !== before);
    let pick = rng.next() * open.reduce((sum, [, p]) => sum + p.odds, 0);
    before = last;
    last = (open.find(([, p]) => (pick -= p.odds) < 0) ?? open[0])[0];
  }
  return last;
}
/** The prize over this ledge's plank, or null. `left`: ledges after it in this world. `lucky`: twice as many. */
export function prizeFor(seed, ledge, { left = Infinity, lucky = false } = {}) {
  const at = ledge.i - FIRST_PRIZE;
  if (at < 0 || ledge.fog) return null; // over a plank in fog it would give the game away
  const n = Math.floor(at / SPACING), spot = makeRng(hashString(`spot/${seed}/${n}`)).int(0, SPACING - 2);
  const extra = lucky && at % SPACING === (spot + 2) % SPACING;
  if (at % SPACING !== spot && !extra) return null;
  const kind = prizeKind(extra ? `${seed}/extra` : seed, n);
  return kind === 'jet' && left < PRIZES.jet.lasts + 1 ? 'slow' : kind; // it can't fly past a ride
}

/** Corn is money, not score. Hard pays double. */
export const PAY = { dodge: 1, late: 3, gate: 3, set: 3 }; // and one for each of the three on a trick jump

/**
 * The big number counts jumps, one for every ledge you get past, and nothing else. Everything clever about a landing pays
 * corn instead, on top of the corn a gold's trick jump flies you through (`TRICK_CORN`, or a popcorn shower).
 * A gold pays `gold`, and `streak` more for each gold in a row before it, up to `most` more: 1, then 2 for a streak.
 * A tiny plank pays `tiny`. Big bird, gold fever and a ×2 ledge multiply all of that (`times`). `wings`: what full wings
 * add to a gold (none: three feathers are their own reward). `extra` is chicks and pins, multiplied too. Hard doubles
 * every corn later, as it always has. Returns the corn split the way the end of a run shows it: { gold, bonus, total }.
 * Tuned with tools/simulate-players.mjs: a run pays about a quarter to a third more corn than in the points days, most
 * of it to players who string golds together.
 */
export const CORN = { gold: 1, streak: 1, most: 1, tiny: 1, wings: 0 };
export const TRICK_CORN = 3; // corn in the air on a gold's trick jump
export const trickCorn = (popcorn = false) => (popcorn ? SHOWER : TRICK_CORN);
export function landCorn({ gold = false, combo = 1, tiny = false, wings = false, extra = 0, times = 1 } = {}) {
  const g = gold ? (CORN.gold + CORN.streak * Math.min(CORN.most, Math.max(0, combo - 1))) * times : 0;
  const bonus = ((tiny ? CORN.tiny : 0) + extra) * times + (wings && gold ? CORN.wings : 0);
  return { gold: g, bonus, total: g + bonus };
}
/** Nest: every ledge puts this much in the nest, more and more as you climb, on top of what the landing pays. */
export const nestCorn = (i) => 1 + nestExtra(i);
/**
 * What a landing used to add to the score, back when it counted points. Only old dares, sent in points before the
 * counter meant jumps, are played against it.
 */
export function oldPoints({ gold = false, combo = 1, tiny = false, wings = false, extra = 0, times = 1, nest = 0 } = {}) {
  const p = (tiny ? 3 : 1) + nest;
  return (gold ? (p + Math.min(5, combo)) * times : p * times) + (wings ? 1 : 0) + extra;
}
export const NAP = 5;
export const START_JET = 4;
export const DOUBLE_JUMPS = 3; // jumps a Double jumps from the shop counts twice
/**
 * One-off power-ups from the shop. They go in your pocket (bag.js) and wait there, run after run, until you tap one in a
 * run of your own. `line`: what it does, in the shop. `use`: when you can fire it, said under it there.
 */
export const POWERS = {
  feather: { name: 'Spare feather', line: 'A feather, when you need it', use: 'Falling or bitten? It saves you', price: 10 },
  magnet: { name: 'Corn magnet', line: 'Pulls in ride corn', use: 'Lasts the rest of the run', price: 15 },
  nap: { name: 'Sleepy fox', line: `Harmless for ${NAP} ledges`, use: 'Even mid-pounce', price: 20 },
  egg: { name: 'Golden egg', line: 'Hatch back once', use: 'Fire it, and your next fall hatches you', price: 35 },
  lucky: { name: 'Lucky clover', line: 'Twice as many prizes', use: 'Lasts the rest of the run', price: 20 },
  jet: { name: 'Jetpack', line: `Fly past ${START_JET} ledges`, use: 'Before you let go, even running', price: 25 },
  fever: { name: 'Golden start', line: 'Gold fever for 4 planks', use: 'Before you let go, even running', price: 40 },
  mystery: { name: 'Mystery egg', line: '3 golds hatch a power-up', use: 'A second one hatches it at once', price: 15 }, // powerups.js
  double: { name: 'Double jumps', line: `Next ${DOUBLE_JUMPS} jumps count twice`, use: 'Any time in a run', price: 25 },
  hawk: { name: 'Hawk eye', line: 'Time slows at a gold strip', use: 'Works on your next 2 planks', price: 15 }, // powerups.js eye
  socks: { name: 'Springy socks', line: 'Too far? Spring back to gold', use: 'Works on your next 2 planks', price: 20 }, // powerups.js
};

/** Trick jumps after a perfect stop. They get sillier as the streak grows. */
export const TRICKS = ['flip', 'twirl', 'back', 'double', 'super'];
export const trickFor = (combo) => TRICKS[Math.min(combo, TRICKS.length) - 1] ?? TRICKS[0];

// One goal at a time, always just out of reach. `n` reads progress from the run (its `score` is jumps).
// Finished ones are remembered by their words, so new goals can go anywhere in the list. `was`: the words a goal had
// before, so one done under its old name stays done.
const on = (style, n) => (r) => (r.style === style ? n(r) : 0);
const within = (cm) => (r) => (r.closest != null && r.closest <= cm ? 1 : 0);
export const GOALS = [
  { text: 'Clear 4 ledges in one run', of: 4, n: (r) => r.cleared, pay: 10 },
  { text: 'Stop on the gold tip twice in a row', of: 2, n: (r) => r.bestCombo, pay: 10 },
  { text: 'Dodge a fox bite', of: 1, n: (r) => r.dodges, pay: 15 },
  { text: 'Win a prize with a gold stop', of: 1, n: (r) => r.prizes, pay: 15 },
  { text: 'Run through a power-up bubble', of: 1, n: (r) => r.pwGot ?? 0, pay: 10 },
  { text: 'Clear 7 ledges in one run', of: 7, n: (r) => r.cleared, pay: 15 },
  { text: 'Tap a power-up from your pocket', of: 1, n: (r) => r.fired ?? 0, pay: 10 },
  { text: 'Ride to a new world', of: 1, n: (r) => r.rides, pay: 20 },
  { text: 'Grab 6 corn on one ride', of: 6, n: (r) => r.corn, pay: 15 },
  { text: 'Slam onto a plank off a bouncy net', of: 1, n: (r) => r.slams, pay: 15 },
  { text: 'Bounce off a bumper', of: 1, n: (r) => r.bumps ?? 0, pay: 15 },
  { text: 'Clear 4 ledges on Hard', of: 4, n: on('hard', (r) => r.cleared), pay: 20 },
  { text: 'Hold all three feathers', of: 1, n: (r) => r.winged, pay: 20 },
  { text: 'Get 3 golds in a row', of: 3, n: (r) => r.bestCombo, pay: 20 },
  { text: 'Make 15 jumps in Rush', was: 'Score 20 in Rush', of: 15, n: on('rush', (r) => r.score), pay: 20 },
  { text: 'Stop within 8 cm of the edge', of: 1, n: within(8), pay: 20 },
  { text: 'Drop anchor right onto gold', of: 1, n: (r) => r.anchorGolds ?? 0, pay: 20 },
  { text: 'Spring back onto gold in Springy socks', of: 1, n: (r) => r.socked ?? 0, pay: 20 },
  { text: 'Slide on ice in Sticky boots', of: 1, n: (r) => r.booted ?? 0, pay: 15 },
  { text: 'Catch 20 corn from Corn rain in one run', of: 20, n: (r) => r.rained ?? 0, pay: 20 },
  { text: 'Make a doubled jump', of: 1, n: (r) => r.doubled ?? 0, pay: 15 },
  { text: 'Dodge late, send the fox overboard', of: 1, n: (r) => r.overboards, pay: 25 },
  { text: 'Set off gold fever', of: 1, n: (r) => r.fevers, pay: 30 },
  { text: 'Hatch a mystery egg', of: 1, n: (r) => r.hatched ?? 0, pay: 25 },
  { text: 'Dodge 2 bites in one run', of: 2, n: (r) => r.dodges, pay: 25 },
  { text: 'Snatch the fox’s bait', of: 1, n: (r) => r.baits, pay: 25 },
  { text: 'Win a golden egg on an edge dare', of: 1, n: (r) => r.eggs ?? 0, pay: 25 },
  { text: 'Fly with a jetpack', of: 1, n: (r) => r.jets, pay: 25 },
  { text: 'Grab all 10 corn on one ride', of: 10, n: (r) => r.corn, pay: 30 },
  { text: 'Win 3 prizes in one run', of: 3, n: (r) => r.prizes, pay: 30 },
  { text: 'Make 6 doubled jumps in one run', of: 6, n: (r) => r.doubled ?? 0, pay: 30 },
  { text: 'Clear 10 ledges on Hard', of: 10, n: on('hard', (r) => r.cleared), pay: 40 },
  { text: 'Freeze the clock in Rush', of: 1, n: on('rush', (r) => r.freezes), pay: 25 },
  { text: 'Beat a lit fuse in Rush', of: 1, n: on('rush', (r) => r.fuses), pay: 25 },
  { text: 'Make 22 jumps in Rush', was: 'Score 40 in Rush', of: 22, n: on('rush', (r) => r.score), pay: 40 },
  { text: 'Get 5 golds in a row in Rush', of: 5, n: on('rush', (r) => r.bestCombo), pay: 45 },
  { text: 'Get 8 golds in one run', of: 8, n: (r) => r.perfects, pay: 40 },
  { text: 'Stop within 3 cm of the edge', of: 1, n: within(3), pay: 40 },
  { text: 'Clear 15 ledges in one run', of: 15, n: (r) => r.cleared, pay: 40 },
  { text: 'Take 2 rides in one run', of: 2, n: (r) => r.rides, pay: 60 },
  { text: 'Clear 20 ledges on Hard', of: 20, n: on('hard', (r) => r.cleared), pay: 80 },
];
export const nextGoal = (done) => GOALS.find((g) => !done.includes(g.text) && !(g.was && done.includes(g.was)));
/** Saves used to hold how many goals were done, counted in this order. */
const FIRST_GOALS = [
  'Clear 4 ledges in one run', 'Stop on the gold tip twice in a row', 'Ride to a new world', 'Dodge a fox bite', 'Grab 6 corn on one ride',
  'Slam onto a plank off a bouncy net', 'Clear 4 ledges on Hard', 'Hold all three feathers', 'Get 3 golds in a row', 'Score 20 in Rush',
  'Stop within 8 cm of the edge', 'Dodge late, send the fox overboard', 'Set off gold fever', 'Dodge 2 bites in one run',
  'Snatch the fox’s bait', 'Take 2 rides in one run', 'Grab all 10 corn on one ride', 'Clear 10 ledges on Hard', 'Score 40 in Rush',
  'Get 8 golds in one run', 'Stop within 3 cm of the edge', 'Clear 20 ledges in one run', 'Clear 20 ledges on Hard',
];
export const goalsDone = (count) => FIRST_GOALS.slice(0, count);
