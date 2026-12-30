// Pure ledge physics. No rendering, no DOM: tests and the difficulty simulator use it too.
//
// The bird moves along one axis, s (its toes). Holding runs, letting go skids.
// Every force depends only on s and v, and running never brakes harder than
// skidding would, so letting go later ALWAYS stops you farther along. That is
// what makes the game fair, and lets us measure difficulty in milliseconds.

export const TICK = 1 / 480;
export const TICKS_PER_MS = 0.48;
export const CM_PER_UNIT = 50;

const ACCEL = 9;
const BRAKE = 7.6;
const GRAVITY = 9.8;
const MIN_DECEL = 1.6;

export const SURFACES = {
  grass: { grip: 1, pace: 1 },
  water: { grip: 0.4, pace: 1 },
  ice: { grip: 0.17, pace: 1 },
  mud: { grip: 2.7, pace: 0.66 },
};

export function surfaceAt(ledge, s) {
  for (const p of ledge.patches) if (s >= p.a && s < p.b) return p.type;
  return 'grass';
}

// Surfaces blend over a short strip at their borders. A hard border would let the
// fixed time step cross it unevenly and turn a later release into a shorter stop.
const BLEND = 0.12;
function surfaceValue(ledge, s, key) {
  let value = 1;
  for (const p of ledge.patches) {
    if (s <= p.a - BLEND || s >= p.b + BLEND) continue;
    const into = Math.min((s - p.a + BLEND) / (2 * BLEND), (p.b + BLEND - s) / (2 * BLEND), 1);
    const k = into * into * (3 - 2 * into);
    value += (SURFACES[p.type][key] - 1) * k;
  }
  return value;
}

export function heightAt(ledge, s) {
  let y = 0;
  for (const h of ledge.hills) {
    if (s <= h.a || s >= h.b) continue;
    y += h.h * (0.5 - 0.5 * Math.cos((2 * Math.PI * (s - h.a)) / (h.b - h.a)));
  }
  return y;
}

export const SEESAW_TILT = 0.3;
export function slopeAt(ledge, s) {
  let d = 0;
  for (const h of ledge.hills) {
    if (s <= h.a || s >= h.b) continue;
    const w = h.b - h.a;
    d += ((h.h * Math.PI) / w) * Math.sin((2 * Math.PI * (s - h.a)) / w);
  }
  if (ledge.seesaw && s > ledge.cliff) { // a ramp up to its middle
    const k = Math.min(1, (s - ledge.cliff) / 0.25);
    d += SEESAW_TILT * k * k * (3 - 2 * k);
  }
  return d;
}

// A rubber band across the lane (ledge.elastic.at). Push through it and it slows you more the further it
// stretches, then pulls you back part of the way. So you can go right past the edge and still be safe.
const STRETCH = 1.3;
export const RECOIL = 0.72; // how much of the stretch you keep
const TWANG = 230; // ticks it takes to pull you back

export function skidDecel(ledge, s) {
  let grip = surfaceValue(ledge, s, 'grip');
  if (ledge.giant != null && s >= ledge.giant) grip *= 0.6;
  const band = ledge.elastic && s > ledge.elastic.at ? STRETCH * (s - ledge.elastic.at) : 0;
  return Math.max(MIN_DECEL, BRAKE * grip + GRAVITY * slopeAt(ledge, s) - (ledge.wind ?? 0) + band);
}

export function targetSpeed(ledge, s) {
  let v = ledge.vmax * surfaceValue(ledge, s, 'pace') * (1 - 0.45 * slopeAt(ledge, s));
  if (ledge.chili != null && s >= ledge.chili) v *= 1.4;
  if (ledge.wind) v *= 1 + 0.03 * ledge.wind;
  return v;
}

// Two bouncy things. A trampoline (ledge.spring) launches you whether you are running or
// skidding, always for the same time, so arriving faster carries you further.
export const SPRING_TICKS = 173;
export const springHeight = (air, speed) => (air > 0 ? Math.sin(Math.PI * (1 - air / SPRING_TICKS)) * (0.45 + speed * 0.13) : 0);

// A net (ledge.net) throws you high if you are still holding when you hit it. Letting go in
// the air slams you down, so the one decision in the game moves off the ground.
// Skid into it instead and it just swallows you.
export const AIR_TICKS = 552;
export const AIR_HEIGHT = 3.3;
export const PAD_HEIGHT = 0.34;
export const SLAM_TICKS = 62;
const airSpeed = (ledge, u) => Math.max(2.5, u + 0.3 * (ledge.wind ?? 0));

/** Height above the ground off a net, with `air` ticks of flight left. */
export function flightHeight(air) {
  if (air <= 0) return 0;
  const p = 1 - air / AIR_TICKS;
  return PAD_HEIGHT * (1 - p) + AIR_HEIGHT * Math.sin(Math.PI * p);
}

// Things on the track. All of them depend only on where you are and how fast, so letting go later
// still always stops you further on.
//
// belt   { a, b, v }     the ground itself moves. Forwards, it carries you off its end however slowly
//                        you go. Backwards, you can't stop on it: it drags you back to its start
// boosts [at, ...]       each strip kicks you on, running or skidding
// crates { at, cost }    smashing through takes energy, and too little of it stops you dead
// portal { a, b }        in at a, out at b, at the same speed
// loop   { at }          round once, then it throws you out fast. Letting go inside it slows you for the rest of the way
// seesaw { hold, far }   a ramp up to its middle. Stop before `hold` and you slide back down it; pass the edge (its middle) and it tips
// hay    { at, cost }    a haystack on the plank. Reach it slowly and it catches you; fast, and you burst through it with less
// barrel { at }          a barrel in the lane. Bump it and it rolls off with part of your speed, running or skidding
// hops   [at, ...]       more trampolines (stunts: island hop, springboard). They sit at the lip of a hole in the plank
//                        (ledge.gap): touch down in the hole and you are in it, so a hop too weak to cross it is a fall
// zip    { a, b, top }   a zipline. Reach a still holding and you hang from it, carried along at the speed you grabbed it
//                        (a little faster). Let go and you drop, flying on, and land in a roll. Never let go and it takes
//                        you to its far post, past the plank, and off. While you hang, path.air is ZIP (-1)
export const BOOST = 13; // speed squared
export const LOOP_R = 1.3;
export const BARREL_KEEP = 0.62; // the share of your speed you keep when you bump the barrel
export const LOOP_LENGTH = 2 * Math.PI * LOOP_R;
const LOOP_CRAWL = 1.3; // once over the top, you always come down the other side
const LOOP_THROW = 42; // speed squared
const loopDrag = (ledge, turn) => (ledge.giant != null ? 0.6 : 1) * (4.6 + 0.6 * Math.sin(turn / LOOP_R));

/* ---------- stunts: more trampolines, and the zipline ---------- */
export const ZIP = -1; // path.air while hanging from the zipline
export const ZIP_KICK = 1.1; // grabbing it gives you a little more speed
export const ZIP_MIN = 4.5; // and never less than this, so a slow grab still flies
export const DROP_TICKS = 150; // the fall from the line to the ground
export const ZIP_HANG = 1.15; // from the line down to your toes
export const ZIP_LAND = 0.6; // the share of your speed you keep as you land and roll. Still always further than letting go just before it
/** How high the line is at s, above the ground at its posts. It sags a little in the middle. */
export function zipHeight(zip, s) {
  const k = Math.max(0, Math.min(1, (s - zip.a) / (zip.b - zip.a)));
  return zip.top - 0.45 * k - 0.25 * Math.sin(Math.PI * k);
}
/** Touching down in the hole a hop, a drop or a throw was meant to clear: you are in it (a plain broken plank you can skid across). */
const inHole = (ledge, x) => !!(ledge.hops || ledge.zip || ledge.nets) && !!ledge.gap && x > ledge.gap.a && x < ledge.gap.b;

/* ---------- net stunts: a second net (ledge.nets), and a trampoline on a ledge with a net ---------- */
// ledge.nets [at, ...]  more nets, past the first (ledge.net). Each throws you if you are still holding, and catches you
//                       (you stop dead at it) if you skid into it. Let go in a throw and you slam down; slam into a hole
//                       and you are in it.
// A trampoline (ledge.hops) on a ledge with a net: run onto it still holding and it is a trampoline's short hop, not a
// net's throw. path.air says so by counting it above AIR_TICKS, so letting go in it flies on as off any trampoline.
/** A flight off a trampoline on a ledge with a net, as path.air counts it. Every other flight is counted as it always was. */
export const HOP_AIR = AIR_TICKS;
/** What kind of flight path.air is on this ledge: 'net', 'spring' (a trampoline) or '' on the ground, and the ticks left. */
export function airOf(ledge, air) {
  if (!(air > 0)) return { kind: '', left: 0 };
  if (ledge.net != null && air > HOP_AIR) return { kind: 'spring', left: air - HOP_AIR };
  return { kind: ledge.net != null ? 'net' : 'spring', left: air };
}

const beltGrip = (c) => (c > 0 ? 0.65 : c < 0 ? 1.6 : 1); // carried along, or fighting it

/** How fast the ground is moving at s. */
export const beltAt = (ledge, s) => (ledge.belt && s >= ledge.belt.a && s < ledge.belt.b ? ledge.belt.v : 0);

/** Everything that acts the instant your toes reach it, nearest first. */
function trackOf(ledge) {
  const t = [];
  if (ledge.net != null) t.push({ at: ledge.net, kind: 'net' });
  else if (ledge.spring != null) t.push({ at: ledge.spring, kind: 'spring' });
  if (ledge.loop) t.push({ at: ledge.loop.at, kind: 'loop' });
  if (ledge.portal) t.push({ at: ledge.portal.a, kind: 'portal' });
  if (ledge.crates) t.push({ at: ledge.crates.at, kind: 'crates' });
  if (ledge.hay) t.push({ at: ledge.hay.at, kind: 'hay' });
  if (ledge.barrel) t.push({ at: ledge.barrel.at, kind: 'barrel' });
  if (ledge.boosts) for (const at of ledge.boosts) t.push({ at, kind: 'boost' });
  if (ledge.belt) t.push({ at: ledge.belt.a, kind: 'belt' }, { at: ledge.belt.b, kind: 'belt' });
  if (ledge.hops) for (const at of ledge.hops) t.push({ at, kind: 'spring' });
  if (ledge.nets) for (const at of ledge.nets) t.push({ at, kind: 'net' });
  return t.length > 1 ? t.sort((p, q) => p.at - q.at) : t;
}
const kicked = (u, energy) => Math.sqrt(Math.max(0, u * u + energy));

/** The spot `d` further along the track, or behind if it is negative. A portal joins its two ends. */
export function along(ledge, s, d) {
  const p = ledge.portal, to = s + d;
  if (!p) return to;
  if (s < p.a && to >= p.a) return to + p.b - p.a;
  return s >= p.b && to < p.b ? to - (p.b - p.a) : to;
}

/** Running path from standstill at `from` until the toes pass `until`. Index = ticks held. */
export function runPath(ledge, until, from = 0) {
  const s = [from];
  const v = [0];
  const air = [0]; // ticks of flight left
  const arc = [0]; // how far round a loop
  const net = ledge.net != null;
  const track = trackOf(ledge);
  let x = from;
  let u = 0;
  let fly = 0;
  let turn = 0;
  let k = 0;
  const zip = ledge.zip;
  let hang = false;
  let hop = false; // on a ledge with a net: this flight is a trampoline's, not a throw
  for (let n = 0; n < 480 * 12 && x < until; n++) {
    if (zip && !hang && fly <= 0 && turn <= 0 && x >= zip.a && x < zip.b) { hang = true; u = Math.max(ZIP_MIN, u * ZIP_KICK); }
    if (hang) { // carried along the line, at the speed you grabbed it
      x += u * TICK;
      while (k < track.length && track[k].at <= x) k++; // nothing on the ground can reach you up there
      s.push(x); v.push(u); air.push(ZIP); arc.push(0); // past its far post you are off the end of it, and falling
      continue;
    }
    if (fly > 0) {
      fly--;
      x += (net && !hop ? airSpeed(ledge, u) : u) * TICK;
    } else if (turn > 0) {
      u = Math.max(u, Math.min(targetSpeed(ledge, x), u + ACCEL * TICK));
      turn += u * TICK;
      if (turn >= LOOP_LENGTH) { turn = 0; u = kicked(u, LOOP_THROW); }
    } else {
      while (k < track.length && track[k].at <= x) k++;
      const want = targetSpeed(ledge, x) + beltAt(ledge, x), was = u;
      if (want >= u) u = Math.min(want, u + ACCEL * TICK);
      else u = Math.max(want, u - Math.min(6, 0.9 * skidDecel(ledge, x)) * TICK);
      const to = x + u * TICK, hit = k < track.length && to >= track[k].at ? track[k] : null;
      if (hit) { // it acts on the speed you had right there
        u = was + ((u - was) * (hit.at - x)) / (to - x);
        x = hit.at;
        hop = false;
        if (hit.kind === 'net') fly = AIR_TICKS;
        else if (hit.kind === 'spring') { fly = SPRING_TICKS; hop = net; }
        else if (hit.kind === 'loop') turn = 1e-9;
        else if (hit.kind === 'portal') x = ledge.portal.b;
        else if (hit.kind === 'boost') u = kicked(u, BOOST);
        else if (hit.kind === 'crates') u = Math.max(2.5, kicked(u, -ledge.crates.cost));
        else if (hit.kind === 'hay') u = Math.max(2.5, kicked(u, -ledge.hay.cost));
        else if (hit.kind === 'barrel') u *= BARREL_KEEP;
      } else x = to;
    }
    s.push(x);
    v.push(u);
    air.push(hop && fly > 0 ? fly + HOP_AIR : fly);
    arc.push(turn);
  }
  return { s, v, air, arc };
}

function slide(ledge, s0, v0, fly, turn, out) {
  const net = ledge.net != null;
  const track = trackOf(ledge);
  let x = s0;
  let u = v0;
  let grip = 1;
  let k = 0;
  const log = () => { if (out) { out.s.push(x); out.v.push(u); out.air.push(fly); out.arc.push(turn); } };
  if (net && fly > HOP_AIR) fly -= HOP_AIR; // let go off a trampoline on a ledge with a net: you fly on, as off any trampoline
  else if (net && fly > 0) {
    fly = 0;
    const vx = airSpeed(ledge, v0);
    for (let q = SLAM_TICKS - 1; q >= 0; q--) {
      x += vx * 0.45 * TICK;
      if (out) { out.s.push(x); out.v.push(vx * 0.45); out.air.push(q); out.arc.push(0); }
    }
    u = vx * 0.35;
    grip = 1.6; // a belly flop doesn't slide far
    if (ledge.nets && inHole(ledge, x)) { log(); return x; } // slammed down into the hole
  }
  if (ledge.zip && fly === ZIP) { // let go of the zipline: drop, flying on as fast as you were going, and land in a roll
    fly = 0;
    for (let q = DROP_TICKS - 1; q >= 0; q--) {
      x += u * TICK;
      if (out) { out.s.push(x); out.v.push(u); out.air.push(q); out.arc.push(0); }
    }
    if (inHole(ledge, x)) { log(); return x; } // dropped into the hole
    u *= ZIP_LAND;
    while (k < track.length && track[k].at <= x) k++;
  }
  while (u > 0 || beltAt(ledge, x)) {
    while (k < track.length && track[k].at <= x) k++;
    if (fly > 0) {
      fly--;
      x += u * TICK;
      if (!fly && inHole(ledge, x)) { u = 0; log(); break; } // came down in the hole
    } else if (turn > 0) {
      const a = loopDrag(ledge, turn), over = turn > LOOP_LENGTH / 2;
      const slower = Math.max(over ? LOOP_CRAWL : 0, u - a * TICK);
      const to = turn + slower * TICK;
      if (slower <= 0) { // not enough to get over the top: back down to the foot of it
        for (u = 0; turn > 0;) { u -= 9 * TICK; turn = Math.max(0, turn + u * TICK); log(); }
        u = 0;
      } else if (to >= LOOP_LENGTH) {
        u = kicked(Math.max(LOOP_CRAWL, kicked(u, -2 * a * (LOOP_LENGTH - turn))), LOOP_THROW);
        turn = 0;
      } else { u = slower; turn = to; }
    } else {
      const c = beltAt(ledge, x), a = grip * skidDecel(ledge, x) * beltGrip(c);
      const slower = u >= c ? Math.max(c, u - a * TICK) : Math.min(c, u + a * TICK);
      const to = x + slower * TICK, hit = k < track.length && to >= track[k].at ? track[k] : null;
      if (hit) {
        // Work out the exact speed on arrival, so the time step can't blur what happens next.
        const at = kicked(u, (u >= c ? -2 : 2) * a * (hit.at - x));
        u = c > 0 ? (u >= c ? Math.max(c, at) : Math.min(c, at)) : at;
        x = hit.at;
        if (hit.kind === 'net') u = 0;
        else if (hit.kind === 'spring') fly = SPRING_TICKS;
        else if (hit.kind === 'loop') turn = u > 0 ? 1e-9 : 0;
        else if (hit.kind === 'portal') x = ledge.portal.b;
        else if (hit.kind === 'boost') u = kicked(u, BOOST);
        else if (hit.kind === 'crates') u = kicked(u, -ledge.crates.cost);
        else if (hit.kind === 'hay') u = kicked(u, -ledge.hay.cost); // too little left and you stop in the straw
        else if (hit.kind === 'barrel') u *= BARREL_KEEP;
      } else {
        u = slower;
        x = to;
        if (c < 0 && x <= ledge.belt.a) { x = ledge.belt.a; u = 0; log(); break; } // dragged all the way back
        if (inHole(ledge, x)) { x = ledge.gap.a + 1e-6; u = 0; log(); break; } // slid into the hole: in at its lip
      }
    }
    if (ledge.wall != null && x >= ledge.wall) { x = ledge.wall; u = 0; log(); break; } // a raised drawbridge: thud, and there you stay
    log();
  }
  if (ledge.elastic && x > ledge.elastic.at) {
    const rest = ledge.elastic.at + (x - ledge.elastic.at) * RECOIL, d = x - rest;
    if (out) {
      out.top = out.s.length - 1;
      for (let q = 1; q <= TWANG; q++) { const e = q / TWANG, to = rest + d * (1 - e) * Math.exp(-3.2 * e) * Math.cos(8.5 * e); u = (to - x) / TICK; x = to; log(); }
    }
    return rest;
  }
  if (ledge.seesaw && x >= ledge.cliff && x < ledge.seesaw.hold) { // back down the ramp, to a hair short of the plank
    const foot = ledge.cliff - 1e-6;
    if (out) while (x > foot) { u -= 5 * TICK; x = Math.max(foot, x + u * TICK); log(); }
    return foot;
  }
  return x;
}

/** Skid path after letting go at (s0, v0). Carries on past the edge; the caller judges it. */
export function skidPath(ledge, s0, v0, fly = 0, turn = 0) {
  const drop = ledge.zip && fly === ZIP ? DROP_TICKS : 0; // off the zipline: shown as a drop from the line
  const slam = ledge.net != null && fly > 0 && fly <= HOP_AIR ? SLAM_TICKS : drop;
  const out = { s: [s0], v: [v0], air: [slam || fly], arc: [turn], slam, from: drop ? zipHeight(ledge.zip, s0) - ZIP_HANG : slam ? flightHeight(fly) : 0, drop: !!drop };
  slide(ledge, s0, v0, fly, turn, out);
  return out;
}

export function stopPoint(ledge, path, ticks) {
  const n = Math.max(0, Math.min(path.s.length - 1, ticks));
  return slide(ledge, path.s[n], path.v[n], path.air[n], path.arc[n], null);
}

/** First hold length (ticks) that stops at or past `target`. */
export function ticksToReach(ledge, path, target) {
  let lo = 0;
  let hi = path.s.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (stopPoint(ledge, path, mid) >= target) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** Moving planks slide in and out, and crumbling ones lose boards, until the player lets go. `sec` counts from landing. */
export function edgeAt(ledge, sec) {
  const m = ledge.slide;
  if (m) return ledge.edge0 + m.amp * Math.sin((2 * Math.PI * sec) / m.period + m.phase);
  const c = ledge.crumble;
  if (c) return ledge.edge0 - c.board * Math.max(0, Math.min(c.most, Math.floor((sec - c.delay) / c.every) + 1));
  return ledge.edge0;
}
export function setPlank(ledge, sec) {
  ledge.edge = edgeAt(ledge, sec);
  ledge.gold = ledge.edge - (ledge.edge0 - ledge.gold0);
}

/** The barrier: how far down it is, 0 (up) to 1 (across the lane). It only blocks when fully down. */
export const GATE_REACH = 0.3;
export function gateDrop(ledge, sec) {
  const g = ledge.gate;
  if (!g || g.off) return 0; // off: the arm stays up
  const at = (((sec + g.phase) % g.period) + g.period) % g.period;
  if (at < g.shut) return 1;
  if (at < g.shut + 0.2) return 1 - (at - g.shut) / 0.2;
  if (at > g.period - 0.25) return 1 - (g.period - at) / 0.25;
  return 0;
}
/** Would a run started at `sec` hit the barrier? Returns the tick, or -1. */
export function gateHit(ledge, path, sec, upTo = Infinity) {
  if (!ledge.gate || ledge.gate.off) return -1;
  for (let n = 0; n < path.s.length && n <= upTo; n++) {
    const d = path.s[n] - ledge.gate.at;
    if (d > GATE_REACH) return -1;
    if (d > -GATE_REACH && gateDrop(ledge, sec + n * TICK) === 1) return n;
  }
  return -1;
}

/** A flap: a short hop forward in mid-skid, then the skid carries on from there. */
export const FLAP_TICKS = 125;
export const FLAP_REACH = 1.1;
export function flapPath(ledge, s0, v0) {
  if (ledge.elastic) ledge = { ...ledge, elastic: null }; // it snaps
  const s = [];
  const v = [];
  const air = [];
  v0 = Math.max(0, v0); // a belt may be dragging you backwards
  for (let k = 0; k < FLAP_TICKS; k++) {
    s.push(along(ledge, s0, (FLAP_REACH * k) / FLAP_TICKS));
    v.push(v0);
    air.push(0);
  }
  const rest = skidPath(ledge, along(ledge, s0, FLAP_REACH), v0);
  return { s: s.concat(rest.s), v: v.concat(rest.v), air: air.concat(rest.air), arc: air.concat(rest.arc), flap: FLAP_TICKS };
}

/** 'short' (the fox gets you), 'safe', 'perfect' or 'fall'. */
export function judge(ledge, stop) {
  if (stop > ledge.edge) return 'fall';
  if (ledge.gap && stop > ledge.gap.a && stop < ledge.gap.b) return 'fall'; // a broken plank: straight down the hole
  if (stop < ledge.cliff) return 'short';
  if (ledge.cart) return stop >= ledge.cart.a && stop <= ledge.cart.b ? 'perfect' : 'safe'; // the gold is wherever the cart is
  return stop >= Math.max(ledge.gold, ledge.gap?.b ?? 0) ? 'perfect' : 'safe'; // a longer gold tip never reaches back over the hole
}

/** ZERO: a stop that reads 0.0 cm, toes right on the edge. About one tick in eight of those that stop within 3 cm. */
export const ZERO_CM = 0.05;
export const isZero = (cm) => Number.isFinite(cm) && cm >= 0 && cm < ZERO_CM;

export function edgeCm(ledge, stop) {
  return Math.max(0, (ledge.edge - stop) * CM_PER_UNIT);
}
