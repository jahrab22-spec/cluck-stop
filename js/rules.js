// Game modes, the fox's patience, bites and goals. No graphics here, so tests and the simulator use it too.

import { runPath, ticksToReach } from './physics.js';
import { hashString } from './rng.js';

export const MODES = {
  easy: { name: 'Easy', line: 'Take your time. The fox waits.', tag: '' },
  hard: { name: 'Hard', line: 'The fox charges the moment you land.', tag: 'h' },
  rush: { name: 'Rush', line: '60 seconds. Gold adds time, falls cost it.', tag: 'r' },
};
export const modeByTag = (tag) => Object.keys(MODES).find((m) => MODES[m].tag === (tag ?? '')) ?? 'easy';

export const RUSH = { seconds: 60, gold: 1.5, miss: 3 };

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
/** Two golden feathers left where the fox can reach. Stop on them and they're yours, but it pounces. */
export const BAIT = 2;
export function hasBait(seed, ledge) {
  if (ledge.i < 7 || ledge.tiny || ledge.giant != null || biteReach(ledge) < 0.3) return false;
  return hashString(`bait/${seed}/${ledge.i}`) % 4 === 0;
}

/** Corn is money, not score. Hard pays double. */
export const PAY = { dodge: 1, late: 3, gate: 3 }; // and one for each of the three on a trick jump
export const NAP = 5;
/** One-off power-ups: buy one and it is used up on your next run. */
export const POWERS = {
  feather: { name: 'Spare feather', line: 'Start with a feather', price: 10 },
  magnet: { name: 'Corn magnet', line: 'Pulls in ride corn', price: 15 },
  nap: { name: 'Sleepy fox', line: `Harmless for ${NAP} ledges`, price: 20 },
  egg: { name: 'Golden egg', line: 'Hatch back once', price: 35 },
};

/** Trick jumps after a perfect stop. They get sillier as the streak grows. */
export const TRICKS = ['flip', 'twirl', 'back', 'double', 'super'];
export const trickFor = (combo) => TRICKS[Math.min(combo, TRICKS.length) - 1] ?? TRICKS[0];

// One goal at a time, always just out of reach. `n` reads progress from the run.
const on = (style, n) => (r) => (r.style === style ? n(r) : 0);
const within = (cm) => (r) => (r.closest != null && r.closest <= cm ? 1 : 0);
export const GOALS = [
  { text: 'Clear 4 ledges in one run', of: 4, n: (r) => r.cleared, pay: 10 },
  { text: 'Stop on the gold tip twice in a row', of: 2, n: (r) => r.bestCombo, pay: 10 },
  { text: 'Ride to a new world', of: 1, n: (r) => r.rides, pay: 15 },
  { text: 'Dodge a fox bite', of: 1, n: (r) => r.dodges, pay: 15 },
  { text: 'Grab 6 corn on one ride', of: 6, n: (r) => r.corn, pay: 15 },
  { text: 'Slam onto a plank off a bouncy net', of: 1, n: (r) => r.slams, pay: 15 },
  { text: 'Clear 4 ledges on Hard', of: 4, n: on('hard', (r) => r.cleared), pay: 20 },
  { text: 'Hold all three feathers', of: 1, n: (r) => r.winged, pay: 20 },
  { text: 'Get 3 golds in a row', of: 3, n: (r) => r.bestCombo, pay: 20 },
  { text: 'Score 20 in Rush', of: 20, n: on('rush', (r) => r.score), pay: 20 },
  { text: 'Stop within 8 cm of the edge', of: 1, n: within(8), pay: 20 },
  { text: 'Dodge late, send the fox overboard', of: 1, n: (r) => r.overboards, pay: 25 },
  { text: 'Set off gold fever', of: 1, n: (r) => r.fevers, pay: 30 },
  { text: 'Dodge 2 bites in one run', of: 2, n: (r) => r.dodges, pay: 25 },
  { text: 'Snatch the fox’s bait', of: 1, n: (r) => r.baits, pay: 25 },
  { text: 'Take 2 rides in one run', of: 2, n: (r) => r.rides, pay: 30 },
  { text: 'Grab all 10 corn on one ride', of: 10, n: (r) => r.corn, pay: 30 },
  { text: 'Clear 10 ledges on Hard', of: 10, n: on('hard', (r) => r.cleared), pay: 40 },
  { text: 'Score 40 in Rush', of: 40, n: on('rush', (r) => r.score), pay: 40 },
  { text: 'Get 8 golds in one run', of: 8, n: (r) => r.perfects, pay: 40 },
  { text: 'Stop within 3 cm of the edge', of: 1, n: within(3), pay: 40 },
  { text: 'Clear 20 ledges in one run', of: 20, n: (r) => r.cleared, pay: 50 },
  { text: 'Clear 20 ledges on Hard', of: 20, n: on('hard', (r) => r.cleared), pay: 80 },
];
