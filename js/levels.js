// Ledge generator. Difficulty is set in milliseconds of release window, then the
// physics is solved backwards to find how long the safe plank has to be.
import { hashString, makeRng } from './rng.js';
import { runPath, stopPoint, ticksToReach, TICK, AIR_TICKS, TICKS_PER_MS } from './physics.js';

export const DAILY_LEDGES = 5;

export function difficulty(i) {
  return {
    safeMs: 70 + 66 * Math.exp(-i / 45) + 404 * Math.exp(-i / 9),
    goldMs: 34 + 78 * Math.exp(-i / 24),
    vmax: 5.6 + 2.3 * (1 - Math.exp(-i / 28)),
  };
}

const MIN_PLANK = 0.75; // the bird has to visibly fit on it
const MIN_GOLD = 0.22; // and the gold tip has to be big enough to see and aim for

const snap = (x) => Math.round(x * 2) / 2;

// Every mechanic debuts alone, so the game teaches itself. Water and mud always come
// first; the rest are shuffled within their tier, so no two runs unfold the same way.
export const TIERS = [['water'], ['mud'], ['spring', 'slide', 'hill'], ['ice', 'crumble', 'giant', 'chili', 'net'], ['gate', 'fog', 'wind']];
const DEBUT_AT = [2, 4, 6, 7, 9, 10, 12, 13, 15, 16, 18, 20, 22];
const FLOORS = ['water', 'ice', 'mud'];

/** Pairs that would be unfair, unreadable or pointless together. */
const CLASHES = [['slide', 'crumble'], ['slide', 'fog'], ['crumble', 'fog'], ['chili', 'giant'], ['gate', 'hill'],
  ['spring', 'mud'], ['spring', 'slide'], ['spring', 'crumble'], ['spring', 'fog'], ['spring', 'net'], ['net', 'water'], ['net', 'ice'], ['net', 'mud']];
export const clashes = (a, b) => CLASHES.some((p) => p.includes(a) && p.includes(b));

export function debutsFor(seed) {
  const rng = makeRng(hashString(`deck/${seed}`));
  const order = TIERS.flatMap((tier) => {
    const left = [...tier];
    const out = [];
    while (left.length) out.push(left.splice(rng.int(0, left.length - 1), 1)[0]);
    return out;
  });
  return Object.fromEntries(DEBUT_AT.map((at, k) => [at, order[k]]));
}

function chooseFeatures(i, rng, debuts) {
  if (debuts[i]) return [debuts[i]];
  let open = Object.entries(debuts).filter(([at]) => i > at).map(([, f]) => f);
  if (!open.length || rng.chance(i < 12 ? 0.12 : 0.05)) return [];
  const want = i > 26 && rng.chance(0.4) ? 3 : i > 11 && rng.chance(0.55) ? 2 : 1;
  const out = [];
  while (out.length < want && open.length) {
    // Floors come up twice as often: they are the heart of it.
    const f = rng.pick(open.flatMap((g) => (FLOORS.includes(g) ? [g, g] : [g])));
    out.push(f);
    open = open.filter((g) => g !== f && !clashes(f, g));
  }
  return out;
}

export function makeLedge(seed, i, opts = {}) {
  const rng = makeRng(hashString(`${seed}/${i}`));
  const level = opts.level ?? i;
  const d = difficulty(level);
  const debuts = opts.features ? {} : debutsFor(seed);
  const features = opts.features ?? chooseFeatures(level, rng, debuts);
  const has = (f) => features.includes(f);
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
  const pad = has('spring') ? rng.range(0.9, 1.5) : 0; // the trampoline sits just before the brink
  const need = start + (pad ? pad + 0.9 : 0) + spans.reduce((sum, p) => sum + p.w + p.after, 0);
  let cliff = Math.max(level < 2 ? 8.5 + level : rng.range(7.5, 12), need) + rng.range(0, 0.49);
  const spring = pad ? cliff - pad : null;
  let to = pad ? spring - 0.6 : cliff;
  for (const p of spans) {
    to -= p.after;
    patches.unshift({ a: to - p.w, b: to, type: p.type });
    to -= p.w;
  }
  const chili = has('chili') ? snap(rng.range(2.5, 4)) + (gate ? 2 : 0) : null;
  const giant = has('giant') ? snap(rng.range(2.5, 4)) + (gate ? 2 : 0) : null;
  const wind = has('wind') ? (debuts[level] === 'wind' || rng.chance(0.5) ? 1 : -1) * rng.range(1.8, 2.8) : 0;

  const ledge = { i, level, cliff, patches, hills, chili, giant, wind, gate, spring, net: null, fog: has('fog'), slide: null, crumble: null, vmax: d.vmax, features };

  if (has('net')) {
    // The brink sits about halfway along the flight, so you have to come down early to land.
    const at = Math.max(start + 1.2, rng.range(5, 6.8)) + rng.range(0, 0.49);
    const run = runPath(ledge, at);
    ledge.net = at;
    const flight = (run.v.at(-1) + 0.3 * wind) * AIR_TICKS * TICK;
    ledge.cliff = cliff = at + flight * rng.range(0.42, 0.56);
  }

  // Plank lengths vary around the curve. A tiny plank pays extra.
  const debut = !!debuts[level];
  const size = level < 3 || debut || has('fog') ? 1 : rng.pick([0.68, 0.85, 1, 1, 1.15, 1.35]);
  const safeMs = Math.max(58, d.safeMs * size * (debut ? 1.15 : 1) * (ledge.fog ? 1.2 : 1) * (ledge.net && !debut ? 0.85 : 1));
  const path = runPath(ledge, cliff + 9);
  const first = ticksToReach(ledge, path, cliff);
  let safe = Math.round(safeMs * TICKS_PER_MS);
  while (stopPoint(ledge, path, first + safe) - cliff < MIN_PLANK) safe++;
  // A full-speed launch must always be too much, or you could let go in the air and be fine.
  if (spring) safe = Math.min(safe, path.s.findIndex((s) => s >= spring - 0.35) - first);
  const gold = Math.round(Math.min(d.goldMs, safeMs * 0.42) * TICKS_PER_MS);
  ledge.edge = ledge.edge0 = stopPoint(ledge, path, first + safe);
  ledge.gold = ledge.gold0 = Math.min(stopPoint(ledge, path, first + safe - gold), ledge.edge - MIN_GOLD);
  ledge.safeTicks = [first, first + safe];
  ledge.goldTicks = [ticksToReach(ledge, path, ledge.gold), first + safe];
  ledge.tiny = size < 0.8;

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
  return ledge;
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
