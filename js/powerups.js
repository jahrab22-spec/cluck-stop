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
  eye: { name: 'Hawk eye', hint: 'Time slows at the gold strip: let go on it', short: 'Let go on the gold strip', how: 'auto', use: 'Works by itself: time slows at the gold strip', lasts: 2, odds: 3, color: '#22c9a6' },
  anchor: { name: 'Anchor', hint: 'Let go, then tap to stop dead', short: 'Tap in a slide to stop', how: 'tap', use: 'You tap: let go, then tap the screen to stop dead', lasts: 2, odds: 3, color: '#4f7de8' },
  bumper: { name: 'Bumper', hint: 'Go too far and it bounces you back, once', short: 'Overshoot? Bounce back', how: 'auto', use: 'Works by itself: overshoot and it bounces you back', lasts: 3, odds: 3, color: '#ff5a4f' },
  twin: { name: 'Twin gold', hint: 'A second gold spot, far from the edge', short: 'A second gold spot', how: 'auto', use: 'Works by itself: a second gold spot to stop on', lasts: 2, odds: 3, color: '#ffa41f' },
  mystery: { name: 'Mystery egg', hint: '3 golds hatch it into a power-up', short: '3 golds hatch it', how: 'auto', use: 'Works by itself: 3 golds hatch it into a power-up', golds: 3, odds: 2, color: '#a46bff' },
  // Double jumps: counted in jumps, not planks. Every jump you make while it lasts adds 2 to the big number, whatever the
  // plank (a loop, fog, a ledge flown over by jetpack): a jump is a jump. Bubbles only on double seeds (isDoubleSeed).
  double: { name: 'Double jumps', hint: 'Your next 3 jumps count twice', short: 'Jumps count twice', how: 'auto', use: 'Works by itself: every jump adds 2 while it lasts', lasts: 3, odds: 2, color: '#f0479b', jumps: true },
  // Since pw3 seeds (isPw3Seed): three that each change where you aim.
  // Springy socks: a little too far springs you back onto the gold, so aim long. Every go on the plank, not once.
  socks: { name: 'Springy socks', hint: 'A little too far? You spring back onto gold', short: 'Just over springs you to gold', how: 'auto', use: 'Works by itself: a bit too far springs you to gold', lasts: 2, odds: 3, color: '#35c46a' },
  // Sticky boots: wait for a plank with ice or a puddle on it, and there you slide as far as on grass.
  boots: { name: 'Sticky boots', hint: 'Ice and puddles grip like grass', short: 'Ice and puddles grip like grass', how: 'auto', use: 'Works by itself: ice and puddles grip like grass', lasts: 2, odds: 2, color: '#c07a3a' },
  // Corn rain: every stop pays corn, more the closer to the edge. Corn never touches the score.
  rain: { name: 'Corn rain', hint: 'Every stop pays corn: the closer, the more', short: 'Closer stops pay corn', how: 'auto', use: 'Works by itself: the closer you stop, the more corn', lasts: 3, odds: 3, color: '#e3b41b' },
};
/** What a power seed made before Double jumps deals, in the order it always dealt them. Its bubbles never change. */
export const POWER_KINDS = ['eye', 'anchor', 'bumper', 'twin', 'mystery'];
/** What a mystery egg can hatch into, on such a seed. */
export const HATCHES = POWER_KINDS.filter((k) => k !== 'mystery');
/** A double seed deals Double jumps as well, from bubbles and out of mystery eggs. */
export const DOUBLE_KINDS = [...POWER_KINDS, 'double'];
export const DOUBLE_HATCHES = [...HATCHES, 'double'];
/** A pw3 seed deals those and Springy socks, Sticky boots and Corn rain. */
export const PW3_KINDS = [...DOUBLE_KINDS, 'socks', 'boots', 'rain'];
export const PW3_HATCHES = [...DOUBLE_HATCHES, 'socks', 'boots', 'rain'];
/** The most Double jumps you can have stacked up, however many you grab or fire. */
export const MAX_DOUBLE = 6;
export const FIRST_POWER = 3; // never on the first ledges: there is enough to learn there
export const POWER_EVERY = 6; // one bubble in every six ledges, at a spot of its own

/* ---------- which seeds carry them ---------- */

const ABC = 'abcdefghijklmnopqrstuvwxyz0123456789';
const CHECK = 3; // letters at the end of the seed that say "power-ups". One old seed in 46656 looks like one by chance
const tag = (head) => { const h = hashString(`powers/${head}`); let s = ''; for (let k = 0; k < CHECK; k++) s += ABC[Math.floor(h / 36 ** k) % 36]; return s; };
const tag2 = (head) => { const h = hashString(`powers2/${head}`); let s = ''; for (let k = 0; k < CHECK; k++) s += ABC[Math.floor(h / 36 ** k) % 36]; return s; };
const tag3 = (head) => { const h = hashString(`powers3/${head}`); let s = ''; for (let k = 0; k < CHECK; k++) s += ABC[Math.floor(h / 36 ** k) % 36]; return s; };
const shaped = (seed) => typeof seed === 'string' && /^[a-z][a-z0-9]{10}$/.test(seed);
const oldMark = (seed) => shaped(seed) && seed.slice(-CHECK) === tag(seed.slice(0, -CHECK));
/**
 * A double seed: a power seed made since Double jumps, with a check of its own. It deals every power-up an older power
 * seed does, plus Double jumps. A phone from before them sees no power-ups on it at all, so the host deals one only when
 * every phone in the room says 'double' (main.js CAN). A seed whose two marks happen to agree counts as the older kind.
 */
export const isDoubleSeed = (seed) => shaped(seed) && !oldMark(seed) && seed.slice(-CHECK) === tag2(seed.slice(0, -CHECK));
/**
 * A pw3 seed: a power seed made since Springy socks, Sticky boots and Corn rain, with a check of its own. It deals all a
 * double seed does, plus those three. Older phones see no power-ups on it at all, so the host deals one only when every
 * phone in the room says 'pw3' (main.js CAN). A seed whose marks happen to agree with an older kind counts as that kind.
 */
export const isPw3Seed = (seed) => shaped(seed) && !oldMark(seed) && !isDoubleSeed(seed) && seed.slice(-CHECK) === tag3(seed.slice(0, -CHECK));
/** A run seed made since power-ups: eleven letters and digits whose last three are worked out from the rest. */
export const isPowerSeed = (seed) => oldMark(seed) || isDoubleSeed(seed) || isPw3Seed(seed);
/** Marks a fresh run seed as one that carries power-ups (as they were before Double jumps). Anything else comes back as it was. */
export const powerSeed = (seed) => (shaped(seed) ? seed.slice(0, -CHECK) + tag(seed.slice(0, -CHECK)) : seed);
/** Marks a fresh run seed as a double seed (or, the one time in 46656 that the marks agree, an older power seed). */
export const doubleSeed = (seed) => (shaped(seed) ? seed.slice(0, -CHECK) + tag2(seed.slice(0, -CHECK)) : seed);
/** Marks a fresh run seed as a pw3 seed (or, the rare time the marks agree, an older kind). */
export const pw3Seed = (seed) => (shaped(seed) ? seed.slice(0, -CHECK) + tag3(seed.slice(0, -CHECK)) : seed);
/** What this seed's bubbles are dealt from, and what its mystery eggs hatch into. */
export const kindsFor = (seed) => (isPw3Seed(seed) ? PW3_KINDS : isDoubleSeed(seed) ? DOUBLE_KINDS : POWER_KINDS);
export const hatchesFor = (seed) => (isPw3Seed(seed) ? PW3_HATCHES : isDoubleSeed(seed) ? DOUBLE_HATCHES : HATCHES);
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
  if (kind === 'eye') return !L.fog && !L.dark && !odd(L) && L.net == null && !L.cart && !L.bridge && !L.tide && !L.slide && !L.crumble && !L.gate && !L.bubble; // the strip would give fog and lights out away, and can't follow a plank that moves or changes while you run
  if (kind === 'anchor') return !odd(L) && !L.cart; // the cart is timed to your slide
  if (kind === 'bumper') return !L.fog && !odd(L) && L.net == null && !L.cart && !L.bridge;
  if (kind === 'socks') return !L.fog && !odd(L) && L.net == null && !L.cart && !L.bridge && !L.wall;
  if (kind === 'boots') return !L.fog && !odd(L) && L.net == null && !L.cart && slippery(L); // it waits for ice or a puddle
  if (kind === 'rain') return !odd(L) && !L.cart; // corn for any stop, fog and all
  if (kind === 'double') return false; // counted on jumps (main.js jumped), never used up by a plank
  if (kind === 'twin') return !L.fog && !fever && !odd(L) && !L.cart && !L.bridge && !L.slide && !L.gap && !!twinSpot(L);
  return false;
}

/* ---------- Hawk eye ---------- */

// A gold strip painted on the run-up: every spot where letting go stops you on gold (the gold tip's shadow, moved back
// by the slide). As your feet reach it, time slows right down: let go on the strip. It used to be a ring running a
// reaction time ahead of you, white, amber, then gold, and players couldn't read it. A fixed strip and a slow-down need
// no reading at all.
//
// It only ever changes the clock, never the physics: a go slows and the ledge's clock with it (moving planks, barriers),
// just as a slow-mo bubble does, so every stop is one the same hold would make at full speed, on every phone.
// The slow-down starts a reaction time (in slowed seconds) before the middle of the strip, so a finger that lets go
// when it feels time slow lands on the middle of the gold, and a finger that watches the strip lands on it too.
export const EYE_SLOW = 0.25; // how fast the ledge's clock runs at the strip
export const EYE_REACT = 0.25; // seconds: about how long a finger takes to react to the slow-down
export const EYE_AFTER = 30; // ticks past the strip that it stays slow, then full speed again
const TPS = 480; // ticks a second (physics.js)
const verdictAt = (L, path, m, twin, fever) => {
  const s = stopPoint(L, path, m);
  let end = judge(L, s);
  if (end === 'safe' && (fever || inTwin(twin, s))) end = 'perfect';
  return end;
};
/**
 * The strip: the first run of hold lengths (ticks) that stop on gold. { a, b, c } (first, last, middle), or null if no
 * hold does (the gold is out of reach). Only holds you could still make count: from tick `from` on, on the ground.
 */
export function eyeWindow(L, path, { twin = null, fever = false, from = 0 } = {}) {
  const last = path.s.length - 1, at = (n) => verdictAt(L, path, n, twin, fever);
  let k = -1;
  for (let n = Math.max(0, from); n <= last; n += 4) { // the narrowest windows are about 14 ticks
    if (path.s[n] > L.edge) break;
    const e = at(n);
    if (e === 'perfect') { k = n; break; }
  }
  if (k < 0) { // between two samples, or at the very end
    for (let n = Math.max(0, from); n <= last && path.s[n] <= L.edge; n++) if (at(n) === 'perfect') { k = n; break; }
    if (k < 0) return null;
  }
  let a = k, b = k;
  while (a > from && at(a - 1) === 'perfect') a--;
  while (b < last && path.s[b + 1] <= L.edge && at(b + 1) === 'perfect') b++;
  return { a, b, c: Math.round((a + b) / 2) };
}
/** The tick that time starts slowing: a reaction time, in slowed seconds, before the middle of the strip. */
export const eyeCue = (w, slow = EYE_SLOW) => Math.max(0, w.c - Math.round(EYE_REACT * slow * TPS));
/** Is the clock slowed at tick n of the go? */
export const eyeSlowAt = (w, n) => !!w && n >= eyeCue(w) && n <= w.b + EYE_AFTER;
/**
 * A finger that lets go `react` seconds (real time) after time slows: which tick that is. The clock runs at `slow` from
 * the cue on, so `react` real seconds are `react * slow` seconds of the go.
 */
export const eyeLetGo = (w, react, slow = EYE_SLOW) => {
  const cue = eyeCue(w, slow), n = cue + Math.round(react * slow * TPS);
  return n <= w.b + EYE_AFTER ? n : w.b + EYE_AFTER + Math.round((react - (w.b + EYE_AFTER - cue) / (slow * TPS)) * TPS);
};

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
/**
 * A tap in a slide while you carry an Anchor: what is it for? A feather answers a tap in a slide too, with a hop forward,
 * and a hop forward is the last thing a tap meant to stop you wants: it used to take over whenever the anchor couldn't
 * dig in that instant (in the air, a hair from the end of the slide, the bumper waiting, a second nervous tap, the plank
 * you grabbed it on). So with an anchor in hand a tap in a slide is the anchor's, and a feather flaps only when that is
 * what saves you: the slide ends short, where the fox is. Over the edge you are not sliding any more (totter, midair),
 * and the tap there is the feather's flap back, as always.
 * s: { carried: anchors left, here: it works on this plank, used: down (or waiting to go down) on this go already,
 *      ground: feet on the plank so it can dig in now, back: the bumper is bouncing you back, short: the slide ends
 *      short, feathers, fits: an anchor can work on this kind of plank at all (powerWorks) }
 * Returns 'drop' (now), 'arm' (it drops the moment your feet are on the plank), 'eat' (the tap does nothing) or 'pass'
 * (not the anchor's: the tap does what it did before there were anchors).
 */
export function anchorTap(s) {
  if (!(s.carried > 0)) return 'pass';
  if (s.short && s.feathers > 0) return 'pass'; // stopping short: the flap forward is what helps, the anchor never would
  if (!s.here) return s.fits ? 'eat' : 'pass'; // grabbed on this plank: from the next one. A loop, a see-saw...: as before
  if (s.used || s.back) return 'eat';
  return s.ground ? 'drop' : 'arm';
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
 * to bumpTo (or `to`). `sk` may be null when you held on over the edge: then it starts at the edge with speed v.
 */
export function bumpSkid(L, sk, v = 4, to = bumpTo(L)) {
  const edge = L.edge - 0.02;
  let j = sk ? sk.s.findIndex((s) => s >= edge) : -1;
  const base = sk && j >= 0 ? { s: sk.s.slice(0, j + 1), v: sk.v.slice(0, j + 1), air: sk.air.slice(0, j + 1), arc: sk.arc.slice(0, j + 1) } : { s: [edge], v: [v], air: [0], arc: [0] };
  if (j < 0) j = 0;
  const from = base.s[base.s.length - 1], hit = base.v[base.v.length - 1];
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

/* ---------- Springy socks ---------- */

export const SOCK_REACH = 0.5; // units past the edge (25 cm) that still spring you back
/** Where the socks land you: the middle of the gold tip. */
export const sockTo = (L) => (L.gold + L.edge) / 2;
/** Would this stop spring you back? Over the edge, but by no more than SOCK_REACH. */
export const sockCatch = (L, stop) => stop > L.edge && stop - L.edge <= SOCK_REACH;
/**
 * A slide that stops a little past the edge, with Springy socks on: the same slide up to the edge, then a spring back
 * onto the middle of the gold tip. A gold stop, streak and all.
 */
export function sockSkid(L, sk) {
  const b = bumpSkid(L, sk, 4, sockTo(L));
  return { ...b, socked: b.bumped, bumped: undefined };
}

/* ---------- Sticky boots ---------- */

const SLICK = ['ice', 'water'];
/** Ice or a puddle anywhere you could be sliding on this plank: from a little before it to the edge. */
export const slippery = (L) => !!L?.patches?.some((p) => SLICK.includes(p.type) && p.b > L.cliff - 3 && p.a < L.edge);
/** The same ledge as your boots feel it: no ice, no puddles (mud is still mud). For the slide only: it's the same plank. */
export const grippy = (L) => ({ ...L, patches: (L.patches ?? []).filter((p) => !SLICK.includes(p.type)) });

/* ---------- Corn rain ---------- */

/** Corn for a stop with Corn rain on: the closer to the edge, the more. cm: from your toes to the edge. */
export function rainCorn(cm, gold = false) {
  if (!(cm >= 0)) return 0;
  const n = cm <= 5 ? 12 : cm <= 15 ? 8 : cm <= 30 ? 5 : cm <= 60 ? 3 : 1;
  return gold ? Math.max(n, 5) : n;
}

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
