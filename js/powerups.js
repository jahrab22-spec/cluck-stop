// Power-ups: bubbles floating over the run-up that you grab by running through them. Each one changes how you play the
// next ledges, rather than paying corn. Only the rules are here (no graphics), so tests use them too. The bubbles are
// drawn in prizes.js, and main.js does what they say.
//
// They are dealt from the run's seed, so every phone with the same seed has the same bubbles on the same ledges: a friend
// replaying your dare, and everybody in an online room, meets exactly the ones you did. Only seeds made since power-ups
// carry them (isPowerSeed): an older seed, an old dare or a room with an older phone in it plays as it always has.
import { hashString, makeRng } from './rng.js';
import { prizeFor } from './rules.js';
import { stopPoint, judge, CM_PER_UNIT } from './physics.js';

/**
 * lasts: planks it works on, counted from the next one you land on. A plank it can't work on (a loop, fog, a see-saw...)
 * doesn't use it up: it waits. The bumper works once in that time. The mystery egg hatches after `golds` gold stops.
 * odds: how often each turns up. color: the bubble, the HUD chip and the pop.
 * how: 'auto' works by itself once you have it, 'tap' needs a tap from you (only the Anchor). use: that, said in one line,
 * the first times you pick one up and in the shop. The HUD chip says AUTO or TAP.
 */
export const POWERUPS = {
  eye: { name: 'Hawk eye', hint: 'A ring runs ahead to where you’ll stop. Let go when it’s gold', short: 'See where you’ll stop', how: 'auto', use: 'Works by itself: a ring shows where you’ll stop', lasts: 2, odds: 3, color: '#22c9a6' },
  anchor: { name: 'Anchor', hint: 'Let go, then tap to stop dead', short: 'Tap in a slide to stop', how: 'tap', use: 'You tap: let go, then tap the screen to stop dead', lasts: 2, odds: 3, color: '#4f7de8' },
  bumper: { name: 'Bumper', hint: 'Works by itself: go too far and it bounces you back', short: 'Overshoot? Bounce back', how: 'auto', use: 'Works by itself: overshoot and it bounces you back', lasts: 3, odds: 3, color: '#ff5a4f' },
  twin: { name: 'Twin gold', hint: 'A second gold spot, far from the edge', short: 'A second gold spot', how: 'auto', use: 'Works by itself: a second gold spot to stop on', lasts: 2, odds: 3, color: '#ffa41f' },
  mystery: { name: 'Mystery egg', hint: '3 golds hatch it into a power-up', short: '3 golds hatch it', how: 'auto', use: 'Works by itself: 3 golds hatch it into a power-up', golds: 3, odds: 2, color: '#a46bff' },
  // Double jumps: counted in jumps, not planks. Every jump you make while it lasts adds 2 to the big number, whatever the
  // plank (a loop, fog, a ledge flown over by jetpack): a jump is a jump. Bubbles only on double seeds (isDoubleSeed).
  double: { name: 'Double jumps', hint: 'Your next 3 jumps count twice', short: 'Jumps count twice', how: 'auto', use: 'Works by itself: every jump adds 2 while it lasts', lasts: 3, odds: 2, color: '#f0479b', jumps: true },
};
/** What a power seed made before Double jumps deals, in the order it always dealt them. Its bubbles never change. */
export const POWER_KINDS = ['eye', 'anchor', 'bumper', 'twin', 'mystery'];
/** What a mystery egg can hatch into, on such a seed. */
export const HATCHES = POWER_KINDS.filter((k) => k !== 'mystery');
/** A double seed deals Double jumps as well, from bubbles and out of mystery eggs. */
export const DOUBLE_KINDS = [...POWER_KINDS, 'double'];
export const DOUBLE_HATCHES = [...HATCHES, 'double'];
/** The most Double jumps you can have stacked up, however many you grab or fire. */
export const MAX_DOUBLE = 6;
export const FIRST_POWER = 3; // never on the first ledges: there is enough to learn there
export const POWER_EVERY = 6; // one bubble in every six ledges, at a spot of its own

/* ---------- which seeds carry them ---------- */

const ABC = 'abcdefghijklmnopqrstuvwxyz0123456789';
const CHECK = 3; // letters at the end of the seed that say "power-ups". One old seed in 46656 looks like one by chance
const tag = (head) => { const h = hashString(`powers/${head}`); let s = ''; for (let k = 0; k < CHECK; k++) s += ABC[Math.floor(h / 36 ** k) % 36]; return s; };
const tag2 = (head) => { const h = hashString(`powers2/${head}`); let s = ''; for (let k = 0; k < CHECK; k++) s += ABC[Math.floor(h / 36 ** k) % 36]; return s; };
const shaped = (seed) => typeof seed === 'string' && /^[a-z][a-z0-9]{10}$/.test(seed);
const oldMark = (seed) => shaped(seed) && seed.slice(-CHECK) === tag(seed.slice(0, -CHECK));
/**
 * A double seed: a power seed made since Double jumps, with a check of its own. It deals every power-up an older power
 * seed does, plus Double jumps. A phone from before them sees no power-ups on it at all, so the host deals one only when
 * every phone in the room says 'double' (main.js CAN). A seed whose two marks happen to agree counts as the older kind.
 */
export const isDoubleSeed = (seed) => shaped(seed) && !oldMark(seed) && seed.slice(-CHECK) === tag2(seed.slice(0, -CHECK));
/** A run seed made since power-ups: eleven letters and digits whose last three are worked out from the rest. */
export const isPowerSeed = (seed) => oldMark(seed) || isDoubleSeed(seed);
/** Marks a fresh run seed as one that carries power-ups (as they were before Double jumps). Anything else comes back as it was. */
export const powerSeed = (seed) => (shaped(seed) ? seed.slice(0, -CHECK) + tag(seed.slice(0, -CHECK)) : seed);
/** Marks a fresh run seed as a double seed (or, the one time in 46656 that the marks agree, an older power seed). */
export const doubleSeed = (seed) => (shaped(seed) ? seed.slice(0, -CHECK) + tag2(seed.slice(0, -CHECK)) : seed);
/** What this seed's bubbles are dealt from, and what its mystery eggs hatch into. */
export const kindsFor = (seed) => (isDoubleSeed(seed) ? DOUBLE_KINDS : POWER_KINDS);
export const hatchesFor = (seed) => (isDoubleSeed(seed) ? DOUBLE_HATCHES : HATCHES);
/** The same seed with its marks rubbed out: for a room with a phone in it that knows nothing of power-ups. */
export function plainSeed(seed) {
  if (!isPowerSeed(seed)) return seed;
  const head = seed.slice(0, -1);
  for (const ch of ABC) if (!isPowerSeed(head + ch)) return head + ch;
  return seed;
}

/* ---------- where they turn up ---------- */

/** Which one comes up n-th. Never the same twice in a row. */
function powerKind(seed, n) {
  const rng = makeRng(hashString(`powerups/${seed}`)), kinds = kindsFor(seed);
  let last = '';
  for (let k = 0; k <= n; k++) {
    const open = kinds.filter((id) => id !== last);
    let pick = rng.next() * open.reduce((sum, id) => sum + POWERUPS[id].odds, 0);
    last = open.find((id) => (pick -= POWERUPS[id].odds) < 0) ?? open[0];
  }
  return last;
}
/** Which ledge of block n has its bubble: a spot dealt from the seed, moved on past any ledge with a prize. -1: none. */
function spotOf(seed, n) {
  const first = makeRng(hashString(`pwspot/${seed}/${n}`)).int(0, POWER_EVERY - 1);
  for (let k = 0; k < POWER_EVERY; k++) {
    const j = (first + k) % POWER_EVERY, i = FIRST_POWER + n * POWER_EVERY + j;
    if (!prizeFor(seed, { i, fog: false }, { lucky: true })) return j; // a prize only ever needs i (and fog, which only ever takes one away)
  }
  return -1;
}
/**
 * The bubble over this ledge's run-up, or null. Never in fog, and never on a ledge that has (or with a lucky clover could
 * have) a prize over its gold tip: one thing to want at a time.
 */
export const powerKindFor = (seed, n) => powerKind(seed, n);
export function powerFor(seed, ledge) {
  if (!isPowerSeed(seed) || !ledge || ledge.i < FIRST_POWER || ledge.fog) return null;
  const at = ledge.i - FIRST_POWER, n = Math.floor(at / POWER_EVERY);
  return spotOf(seed, n) === at % POWER_EVERY ? powerKind(seed, n) : null;
}
/** What a mystery egg hatches into, on the ledge where the last gold was. The same for everybody on that seed. */
export const hatchFor = (seed, i) => { const h = hatchesFor(seed); return h[makeRng(hashString(`hatch/${seed}/${i}`)).int(0, h.length - 1)]; };

/** Where along the run-up the bubble floats: well before the plank, and clear of the chilli, the pill and the barrier. */
export function orbAt(ledge) {
  const lo = 2.2, hi = Math.max(lo, ledge.cliff - 1.4);
  let s = Math.min(hi, Math.max(lo, ledge.cliff * 0.42));
  const things = [ledge.chili, ledge.giant, ledge.net, ledge.spring, ledge.gate?.at, ledge.crates?.at, ledge.hay?.at, ledge.barrel?.at].filter((x) => Number.isFinite(x));
  for (const x of things) if (Math.abs(s - x) < 0.7) s = x - 0.9 >= 1.6 ? x - 0.9 : x + 0.9;
  return s;
}

/* ---------- which planks each one works on ---------- */

const odd = (L) => !!(L.loop || L.zip || L.hops || L.portal || L.seesaw || L.elastic); // you fly, loop or tip: none of them would be honest there
/** Can this power-up work on this plank? If not, it waits for the next one. fever: the whole plank is gold already. */
export function powerWorks(kind, L, { fever = false } = {}) {
  if (!L) return false;
  if (kind === 'eye') return !L.fog && !L.dark && !odd(L) && L.net == null && !L.cart && !L.bridge && !L.tide; // the ring would give fog and lights out away
  if (kind === 'anchor') return !odd(L) && !L.cart; // the cart is timed to your slide
  if (kind === 'bumper') return !L.fog && !odd(L) && L.net == null && !L.cart && !L.bridge;
  if (kind === 'double') return false; // counted on jumps (main.js jumped), never used up by a plank
  if (kind === 'twin') return !L.fog && !fever && !odd(L) && !L.cart && !L.bridge && !L.slide && !L.gap && !!twinSpot(L);
  return false;
}

/* ---------- Hawk eye ---------- */

// The ring runs ahead of you by a reaction time: it shows where you will stop if you let go when you SEE it, not where
// letting go this very instant would. A gold window is only a few hundredths of a second long, and nobody reacts that
// fast, so a ring showing "now" always turned gold too late. It goes amber just before it turns gold: get ready.
export const EYE_LEAD = 0.25; // seconds: about how long a finger takes to react to the ring
export const EYE_READY = 0.3; // seconds before gold that the ring turns amber
const TPS = 480; // ticks a second (physics.js)
/** The lead in ticks. rate: how fast the ledge's clock runs (below 1 in slow motion), so the lead is the same in seconds. */
export const eyeLead = (rate = 1, secs = EYE_LEAD) => Math.max(0, Math.round(secs * TPS * Math.max(0, rate)));
const verdictAt = (L, path, m, twin, fever) => {
  const s = stopPoint(L, path, m);
  let end = judge(L, s);
  if (end === 'safe' && (fever || inTwin(twin, s))) end = 'perfect';
  return { s, end };
};
/**
 * The ring the Hawk eye draws: where letting go `lead` ticks after tick n would stop you, and how that would be judged.
 * soon: not gold yet, but gold within `ready` ticks more (the amber "get ready").
 */
export function eyeRing(L, path, n, { twin = null, fever = false, lead = 0, ready = 0 } = {}) {
  const last = path.s.length - 1, m = Math.min(last, Math.max(0, n + lead));
  const r = verdictAt(L, path, m, twin, fever);
  r.soon = false;
  if (r.end !== 'perfect' && r.end !== 'fall' && ready > 0) {
    const step = Math.max(1, Math.min(6, Math.round(ready / 24))); // finer than the shortest gold window
    for (let k = m + step; k <= Math.min(last, m + ready); k += step) {
      const e = verdictAt(L, path, k, twin, fever).end;
      if (e === 'perfect') { r.soon = true; break; }
      if (e === 'fall') break;
    }
  }
  return r;
}

/* ---------- Anchor ---------- */

export const ANCHOR_DECEL = 60; // units a second, every second: from full speed you stop in about 15 cm
/**
 * The rest of a slide once the anchor drops at tick k of skid `sk`: you keep what you have done, then stop dead.
 * Returns a skid in the same shape (s, v, air, arc), or null if you are not on the ground there.
 */
export function anchorSkid(sk, k) {
  const at = Math.max(0, Math.min(sk.s.length - 1, Math.floor(k)));
  if (sk.air[at] || sk.arc[at]) return null;
  const out = { ...sk, s: sk.s.slice(0, at + 1), v: sk.v.slice(0, at + 1), air: sk.air.slice(0, at + 1), arc: sk.arc.slice(0, at + 1), anchored: at };
  let s = sk.s[at], v = Math.max(0, sk.v[at]);
  while (v > 0) {
    v = Math.max(0, v - ANCHOR_DECEL / 480);
    s += v / 480;
    out.s.push(s); out.v.push(v); out.air.push(0); out.arc.push(0);
  }
  return out;
}

/* ---------- Bumper ---------- */

export const BUMP_TICKS = 200; // the bounce back takes this long
/** Where the bumper bounces you to: back on the plank, just short of the gold tip (never into a hole). */
export function bumpTo(L) {
  const near = Math.max(L.cliff, L.gap?.b ?? -Infinity);
  const want = L.gold - 0.08;
  return want > near + 0.1 ? want : (near + L.gold) / 2;
}
/**
 * A slide that would go over the edge, with the bumper there instead: the same slide up to the edge, then a bounce back
 * to bumpTo. `sk` may be null when you held on over the edge: then it starts at the edge with speed v.
 */
export function bumpSkid(L, sk, v = 4) {
  const edge = L.edge - 0.02;
  let j = sk ? sk.s.findIndex((s) => s >= edge) : -1;
  const base = sk && j >= 0 ? { s: sk.s.slice(0, j + 1), v: sk.v.slice(0, j + 1), air: sk.air.slice(0, j + 1), arc: sk.arc.slice(0, j + 1) } : { s: [edge], v: [v], air: [0], arc: [0] };
  if (j < 0) j = 0;
  const to = bumpTo(L), from = base.s[base.s.length - 1], hit = base.v[base.v.length - 1];
  for (let k = 1; k <= BUMP_TICKS; k++) {
    const t = k / BUMP_TICKS, e = 1 - (1 - t) ** 3; // fast off the bumper, easing to a stop
    base.s.push(from + (to - from) * e);
    base.v.push(-((from - to) * 3 * (1 - t) ** 2 * 480) / BUMP_TICKS); // backwards
    base.air.push(0); base.arc.push(0);
  }
  return { ...(sk ?? {}), ...base, slam: 0, flap: 0, bumped: j, hit };
}

/* ---------- Twin gold ---------- */

/**
 * The second gold spot: as long as the gold tip (never more than a third of the plank before it), centred two fifths of
 * the way from the start of the plank to the gold. { a, b } in s, or null if the plank is too short to have one.
 */
export function twinSpot(L) {
  const near = L.cliff, room = (L.gold0 ?? L.gold) - near, tip = (L.edge0 ?? L.edge) - (L.gold0 ?? L.gold);
  const w = Math.min(tip, room * 0.34), c = near + room * 0.42;
  if (room < 0.42 || w < 0.12) return null;
  return { a: c - w / 2, b: c + w / 2 };
}
export const inTwin = (spot, s) => !!spot && s >= spot.a && s <= spot.b;
/** The verdict on a stop with Twin gold on this plank: a stop on the second spot is gold too. */
export function twinJudge(L, stop, spot) {
  const v = judge(L, stop);
  return v === 'safe' && inTwin(spot, stop) ? 'perfect' : v;
}
/** How far a stop was from the nearest gold spot, in cm, for "so close" messages. */
export const twinMiss = (spot, s) => (!spot ? Infinity : Math.max(0, spot.a - s, s - spot.b) * CM_PER_UNIT);

/* ---------- Double jumps ---------- */

/**
 * One more jump on the counter: 1, or 2 while Double jumps lasts (and one fewer to go). Changes the run's score, cleared,
 * doubled and pw.double. `alone`: a Close Call or the daily, where nothing doubles. Returns what it added.
 */
export function countJump(run, alone = false) {
  const twice = !alone && (run.pw?.double ?? 0) > 0;
  run.score += twice ? 2 : 1;
  run.cleared = (run.cleared ?? 0) + 1;
  if (twice) { run.pw.double--; run.doubled = (run.doubled ?? 0) + 1; }
  return twice ? 2 : 1;
}
/** What the end card says under the jumps: "(6 doubled)", or nothing. */
export const doubledNote = (n) => (n > 0 ? `(${n} doubled)` : '');
