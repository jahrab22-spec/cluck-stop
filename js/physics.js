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

export function slopeAt(ledge, s) {
  let d = 0;
  for (const h of ledge.hills) {
    if (s <= h.a || s >= h.b) continue;
    const w = h.b - h.a;
    d += ((h.h * Math.PI) / w) * Math.sin((2 * Math.PI * (s - h.a)) / w);
  }
  return d;
}

export function skidDecel(ledge, s) {
  let grip = surfaceValue(ledge, s, 'grip');
  if (ledge.giant != null && s >= ledge.giant) grip *= 0.6;
  return Math.max(MIN_DECEL, BRAKE * grip + GRAVITY * slopeAt(ledge, s) - (ledge.wind ?? 0));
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

/** Running path from standstill at `from` until the toes pass `until`. Index = ticks held. */
export function runPath(ledge, until, from = 0) {
  const s = [from];
  const v = [0];
  const air = [0]; // ticks of flight left
  const net = ledge.net != null;
  const pad = ledge.net ?? ledge.spring ?? Infinity;
  let x = from;
  let u = 0;
  let fly = 0;
  for (let n = 0; n < 480 * 12 && x < until; n++) {
    if (fly > 0) {
      fly--;
      x += (net ? airSpeed(ledge, u) : u) * TICK;
    } else {
      const want = targetSpeed(ledge, x), was = u;
      if (want >= u) u = Math.min(want, u + ACCEL * TICK);
      else u = Math.max(want, u - Math.min(6, 0.9 * skidDecel(ledge, x)) * TICK);
      const to = x + u * TICK;
      if (x < pad && to >= pad) { u = was + ((u - was) * (pad - x)) / (to - x); x = pad; fly = net ? AIR_TICKS : SPRING_TICKS; } else x = to; // launch at the speed it had right at the pad
    }
    s.push(x);
    v.push(u);
    air.push(fly);
  }
  return { s, v, air };
}

function slide(ledge, s0, v0, fly, out) {
  const net = ledge.net != null;
  const pad = net ? (fly > 0 ? Infinity : ledge.net) : ledge.spring ?? Infinity;
  let x = s0;
  let u = v0;
  let grip = 1;
  if (net && fly > 0) {
    fly = 0;
    const vx = airSpeed(ledge, v0);
    for (let k = SLAM_TICKS - 1; k >= 0; k--) {
      x += vx * 0.45 * TICK;
      if (out) { out.s.push(x); out.v.push(vx * 0.45); out.air.push(k); }
    }
    u = vx * 0.35;
    grip = 1.6; // a belly flop doesn't slide far
  }
  while (u > 0) {
    if (fly > 0) {
      fly--;
      x += u * TICK;
    } else {
      const a = grip * skidDecel(ledge, x);
      const slower = Math.max(0, u - a * TICK);
      const to = x + slower * TICK;
      if (x < pad && to >= pad) {
        // Work out the exact speed at the pad, so the time step can't blur the launch.
        if (net) u = 0; else { u = Math.sqrt(Math.max(0, u * u - 2 * a * (pad - x))); fly = SPRING_TICKS; }
        x = pad;
      } else {
        u = slower;
        x = to;
      }
    }
    if (out) { out.s.push(x); out.v.push(u); out.air.push(fly); }
  }
  return x;
}

/** Skid path after letting go at (s0, v0). Carries on past the edge; the caller judges it. */
export function skidPath(ledge, s0, v0, fly = 0) {
  const slam = ledge.net != null && fly > 0 ? SLAM_TICKS : 0;
  const out = { s: [s0], v: [v0], air: [slam || fly], slam, from: slam ? flightHeight(fly) : 0 };
  slide(ledge, s0, v0, fly, out);
  return out;
}

export function stopPoint(ledge, path, ticks) {
  const n = Math.max(0, Math.min(path.s.length - 1, ticks));
  return slide(ledge, path.s[n], path.v[n], path.air[n], null);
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
  const s = [];
  const v = [];
  const air = [];
  for (let k = 0; k < FLAP_TICKS; k++) {
    s.push(s0 + (FLAP_REACH * k) / FLAP_TICKS);
    v.push(v0);
    air.push(0);
  }
  const rest = skidPath(ledge, s0 + FLAP_REACH, v0);
  return { s: s.concat(rest.s), v: v.concat(rest.v), air: air.concat(rest.air), flap: FLAP_TICKS };
}

/** 'short' (the fox gets you), 'safe', 'perfect' or 'fall'. */
export function judge(ledge, stop) {
  if (stop > ledge.edge) return 'fall';
  if (stop < ledge.cliff) return 'short';
  return stop >= ledge.gold ? 'perfect' : 'safe';
}

export function edgeCm(ledge, stop) {
  return Math.max(0, (ledge.edge - stop) * CM_PER_UNIT);
}
