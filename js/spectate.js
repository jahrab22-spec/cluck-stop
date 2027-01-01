// Spectating, online: once you are out of an Endless game (or any race on the Endless engine), you watch the rest live,
// one bird at a time, as the full bird on its own ledge. Nothing new has to travel for that: every phone builds the same
// ledges from the seed, a person's goes already arrive as press and let-go (ghosts.js), and computer birds run from the
// seed (pack.js). It is only drawn: it never changes anybody's run, result or the table.
//
// It is filmed like a sports feed, a moment behind live (DELAY), so the director always knows what comes next: when they
// hop on, when they come out of a ride, whether the slide ends on the brink. Every jump, bounce, net throw, zipline, skid,
// slam, totter and fall is worked out from the same physics as your own run (physics.js paths, through ghosts.js), and the
// ledge is drawn and moved by the same world.js gear. Rides between worlds are the real rides (voyage.js), steered the way
// a perfect player would (their own want()), and timed to end when the bird really comes out the other side.
//
// The top half is sums only (tested in node); makeSpectator() below draws.
import { makeBird, makeFox } from './birds.js';
import { goAt } from './ghosts.js';
import { LOOP_R, ZIP, ZIP_HANG, AIR_TICKS, PAD_HEIGHT, CM_PER_UNIT, flightHeight, springHeight, airOf, zipHeight, slopeAt, setPlank, gateDrop, isZero, surfaceAt, beltAt } from './physics.js';
import { CANNON, ROPE, THROWN, THROW_TICKS, thrownLeft, autoToss, tossHeight, ropeY, ropeAt } from './physics.js'; // tricks: the cannon and the rope swing
import { tickTwists } from './twists.js';
import { GAP, BACK, WORLD } from './world.js';
import { makeVoyage, rideFor, CUES } from './voyage.js';
import { leapFor } from './rules.js';

/** Who you can watch: every bird still running but you, in lane order. line: pack.js birds. */
export function watchable(line, me) {
  const out = [];
  (line ?? []).forEach((b, k) => { if (k !== me && b && !b.out) out.push(k); });
  return out;
}
/** Who to watch first: the one in front (most jumps, then golds), or the lowest lane if level. -1: nobody left. */
export function firstTarget(line, me) {
  const list = watchable(line, me);
  if (!list.length) return -1;
  return list.reduce((a, k) => (line[k].score > line[a].score || (line[k].score === line[a].score && line[k].golds > line[a].golds) ? k : a), list[0]);
}
/** The next bird to watch, dir 1 or -1, round and round; from a bird that is gone, the one after where it was. */
export function stepTarget(line, me, cur, dir = 1) {
  const list = watchable(line, me), n = line?.length ?? 0;
  if (!list.length) return -1;
  const from = Number.isInteger(cur) && cur >= 0 && cur < n ? cur : dir > 0 ? -1 : n;
  for (let j = 1; j <= n; j++) {
    const k = (((from + dir * j) % n) + n) % n;
    if (list.includes(k)) return k;
  }
  return list[0];
}
/** A 'zw' (I'm watching lane k, or -1 for nobody) as it arrives, checked. null: no good. */
export function readWatch(x, n) {
  if (!Array.isArray(x) || x[0] !== 'w') return null;
  const k = x[1];
  return Number.isInteger(k) && k >= -1 && k < n ? k : null;
}
/** Who is watching bird k: lanes that are out and said they watch k. watching[j]: who lane j watches, or -1. */
export function watchersOf(watching, line, k) {
  const out = [];
  (watching ?? []).forEach((w, j) => { if (w === k && j !== k && line?.[j]?.out) out.push(j); });
  return out;
}
/** How a go looks as a bird: the poses birds.js knows. */
export function poseOf(at, how) {
  if (!at) return 'idle';
  if (at.phase === 'run') return at.h > 0.05 ? 'air' : 'run';
  if (at.phase === 'skid') return at.air === 'slam' || at.air === 'drop' ? 'slam' : at.h > 0.05 ? 'air' : at.v < 0 ? 'panic' : 'skid';
  if (at.phase === 'totter') return 'teeter';
  if (at.phase === 'fall' || at.phase === 'midair' || at.phase === 'caught' || (at.phase === 'rest' && how === 'c')) return 'panic';
  if (at.phase === 'rest' && how === 'p') return at.cm != null && at.cm < 2 ? 'teeter' : 'cheer';
  if (at.phase === 'rest' && how === 's') return 'cheer';
  return 'idle';
}

/* ---------- the broadcast: a moment behind live ---------- */

/** Seconds the feed runs behind live, so the director knows what comes next. */
export const DELAY = 1.8;
/** A value as it was a moment ago: put(t, v) as it changes, at(t) what it was then. Times in ms. */
export function makeLag(keep = 20000) {
  const q = [];
  return {
    put(t, v) {
      if (q.length && q[q.length - 1][1] === v) return;
      q.push([t, v]);
      while (q.length > 2 && q[1][0] < t - keep) q.shift();
    },
    at(t) { let v = q.length ? q[0][1] : undefined; for (const [s, x] of q) { if (s <= t) v = x; else break; } return v; },
    /** When it first was v or more (numbers), or null. */
    when(v) { for (const [s, x] of q) if (x >= v) return s; return null; },
    get last() { return q.length ? q[q.length - 1][1] : undefined; },
    clear() { q.length = 0; },
  };
}
/** The room's clock (pack.js vt) as it read at a moment in the past: samples of [ms, vt], read back in between. */
export function makeClock(keep = 20000) {
  const q = [];
  return {
    put(t, vt) { if (q.length && t <= q[q.length - 1][0]) return; q.push([t, vt]); while (q.length > 2 && q[1][0] < t - keep) q.shift(); },
    at(t) {
      if (!q.length) return 0;
      if (t <= q[0][0]) return q[0][1];
      for (let j = 1; j < q.length; j++) if (q[j][0] >= t) { const [a, x] = q[j - 1], [b, y] = q[j]; return x + ((y - x) * (t - a)) / Math.max(1e-9, b - a); }
      return q[q.length - 1][1];
    },
    clear() { q.length = 0; },
  };
}
/**
 * How fast the feed's own clock runs this frame: slow motion on a close one, then a little faster until it is back to
 * DELAY behind live. lag: how far behind live it is now (s). slow: a close one is on.
 */
export function feedRate(lag, slow) {
  if (slow) return 0.32;
  if (lag > DELAY * 4) return 8; // far behind (a switch, a stall): straight back to live
  return Math.max(0.6, Math.min(1.6, 1 + (lag - DELAY) * 0.6));
}

/* ---------- a go, filmed ---------- */

const TPS = 480;
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const TOTTER = 0.8, MIDAIR = 0.62, CHOMP = 0.3; // as long as your own (main.js)
const TURN = Math.PI * 2;
/** A throw from the cannon or the rope, k (0 to 1) of the way: the somersault your own bird does (main.js tossFrame). */
const tossFlip = (k) => -TURN * smooth(clamp01(k * 1.1));
/** Hanging from the zipline: toes this far up (stuntgear.js hangY, here so node can test it). */
const hangY = (z, s) => (zipHeight(z, s) - ZIP_HANG) * (1 - (1 - clamp01((s - z.a) / 0.45)) ** 2);
/** The lip they went over: the end of the plank, or a hole in it. */
const lipOf = (L, end, edge) => (L.gap && end < L.gap.b && end > L.gap.a ? L.gap.a : edge);
/** Seconds a bird stands after a stop before it hops on (main.js settles about as long). */
export const settleFor = (how, cm) => (how === 'p' ? 0.9 + (isZero(cm) ? 1.2 : 0) : 0.6);
/** Near enough the edge to film in slow motion: a gold within 3 cm, or a toenail over. */
export const isClose = (how, cm, over) => ((how === 'p' || how === 's') && cm != null && cm < 3) || (how === 'f' && over != null && over < 0.16 * CM_PER_UNIT);

/**
 * Everything about a go at e ticks after the press, as your own bird would show it: where (s), how high (h), its flip and
 * loop, what it is flying on (air: spring, hop, net, zip, slam, drop), and after the stop the totter, the hang in mid-air,
 * the fall or the fox. edge: where the edge is now.
 */
export function filmAt(go, e, edge = go.ledge.edge0) {
  const L = go.ledge, P = go.path, at = goAt(go, e, edge), how = go.how;
  const out = { phase: at.phase, s: at.s, v: at.v, h: 0, flip: 0, loop: L.loop && at.arc > 0 ? at.arc / LOOP_R : 0, air: '', since: at.since, how, cm: null, over: null, fx: 0 };
  if (at.phase === 'wait') return out;
  if (at.phase === 'run') {
    const j = Math.min(P.s.length - 1, Math.floor(go.n == null ? Math.min(e, go.cap) : e)), air = P.air[j];
    if (air === ZIP && L.zip) { out.air = 'zip'; out.h = hangY(L.zip, at.s); }
    else if (air === CANNON && L.cannon) { out.air = 'cannon'; out.hide = true; out.charge = clamp01((at.v - L.cannon.lo) / Math.max(1e-6, L.cannon.hi - L.cannon.lo)); } // in the barrel, charging
    else if (air === ROPE && L.rope) { out.air = 'rope'; out.h = ropeY(L.rope, at.s); out.flip = -0.6 * ropeAt(L.rope, at.s); } // hanging on, leaning with the swing
    else if (air <= THROWN && (L.cannon || L.rope)) { const k = 1 - thrownLeft(air) / THROW_TICKS; out.air = 'toss'; out.h = tossHeight(autoToss(L), k); out.flip = tossFlip(k); } // held on too long: off it goes by itself
    else if (air > 0) {
      const a = airOf(L, air);
      if (a.kind === 'net') { out.air = 'net'; out.h = flightHeight(air); out.flip = -Math.PI * 4 * smooth(clamp01((1 - air / AIR_TICKS) * 1.08)); }
      else { out.air = L.hops?.some((q) => Math.abs(at.s - q) < 2.5) && !(L.spring != null && Math.abs(at.s - L.spring) < 2.5) ? 'hop' : 'spring'; out.h = springHeight(a.left, at.v); }
    }
    return out;
  }
  const end = go.cm != null && Number.isFinite(edge) ? edge - go.cm / CM_PER_UNIT : go.end, lip = lipOf(L, end, edge), over = (end - lip) * CM_PER_UNIT;
  if (how === 'f' || how === 'h') out.over = Math.max(0.1, over);
  if (how === 'p' || how === 's') out.cm = Math.max(0, (edge - end) * CM_PER_UNIT);
  if (at.phase === 'skid') {
    const S = go.skid, j = Math.max(0, Math.floor(e - go.n));
    if (S.slam && j < S.slam && S.toss) { const k = j / S.slam; out.air = 'toss'; out.h = S.from * (1 - k * k) + (S.lift ?? 0) * 4 * k * (1 - k); out.flip = tossFlip(k); } // fired, or let go of the rope
    else if (S.slam && j < S.slam) { out.air = S.drop ? 'drop' : 'slam'; out.h = S.from * (1 - (j / S.slam) ** 2); }
    else if (L.spring != null || L.hops) { const air = S.air[Math.min(S.air.length - 1, j)]; if (air > 0) { const a = airOf(L, air); out.air = 'spring'; out.h = springHeight(a.kind === 'spring' ? a.left : air, at.v); } }
    // A long way over: it goes as soon as the toes are past the lip (no totter), hanging in the air a moment first.
    if ((how === 'f') && over > 0.16 * CM_PER_UNIT && at.s > lip) {
      go.cross ??= j;
      const t = (j - go.cross) / TPS;
      return { ...out, phase: t < MIDAIR ? 'midair' : 'fall', s: lip + 0.05, since: t < MIDAIR ? t : t - MIDAIR, h: 0, air: '' };
    }
    return out;
  }
  if (at.phase === 'rest') { if (how === 'c') return { ...out, phase: 'caught' }; return out; }
  // Fallen: off the end of a skid (a toenail over: it totters first), or held on over the edge.
  const t = at.since;
  if (how === 'f' && over <= 0.16 * CM_PER_UNIT) {
    if (t < TOTTER) return { ...out, phase: 'totter', s: lip, since: t };
    return { ...out, phase: 'fall', s: lip, since: t - TOTTER, h: 0 };
  }
  if (how === 'f' && go.cross != null) { const q = t + (go.skid.s.length - 1 - go.cross) / TPS; return { ...out, phase: q < MIDAIR ? 'midair' : 'fall', s: lip + 0.05, since: q < MIDAIR ? q : q - MIDAIR }; }
  if (t < MIDAIR) return { ...out, phase: 'midair', since: t };
  return { ...out, phase: 'fall', since: t - MIDAIR };
}

/**
 * Where a bird is drawn for a moment of a go (filmAt), on ledge c as it is drawn (c.x, c.y, c.height(s), c.tip, c.ledge),
 * as the spectator's bird and your own are: toes at s, up in the air, round a loop, somersaulting about its middle,
 * tottering, hanging in mid-air or falling. size: the bird's size (1: full). Returns { x, y, rz }.
 */
export function placeBird(f, c, size = 1) {
  const L = c.ledge, s = f.s, mid = 0.55 * size;
  if (f.phase === 'wait' || f.phase === 'rest' && !f.h) return { x: c.x + s - 0.2 * size, y: c.y + c.height(Math.min(s, L.edge + 2)), rz: 0 };
  if (f.phase === 'fall') { const t = f.since; return { x: c.x + s - 0.2 * size + 0.8 * t, y: c.y + c.height(Math.min(s, L.edge)) - 12 * t * t, rz: -t * 5 }; }
  if (f.phase === 'midair') return { x: c.x + s - 0.2 * size + Math.min(0.15, f.since * 0.5), y: c.y + 0.05 + Math.sin(f.since * 30) * 0.03, rz: 0 };
  if (f.phase === 'totter') return { x: c.x + s - 0.2 * size, y: c.y + c.height(Math.min(s, L.edge - 0.01)), rz: -(clamp01((f.since - 0.45) / 0.35) ** 2) * 1.1 };
  if (f.loop) {
    const cs = Math.cos(f.loop), sn = Math.sin(f.loop);
    return { x: c.x + L.loop.at + LOOP_R * sn - 0.2 * size * cs, y: c.y + LOOP_R * (1 - cs) - 0.2 * size * sn, rz: f.loop };
  }
  const pad = L.net != null && !f.air && s <= L.net + 1e-6 ? PAD_HEIGHT * smooth(clamp01((s - L.net + 0.6) / 0.5)) : 0;
  const gap = L.gap && s > L.gap.a && s < L.gap.b && !f.air ? Math.sin((Math.PI * (s - L.gap.a)) / (L.gap.b - L.gap.a)) * 0.32 : 0;
  const flip = f.flip || 0;
  let rz = flip || (L.seesaw && s > L.cliff ? c.tip ?? 0 : s < L.cliff ? Math.atan(slopeAt(L, s)) : 0);
  if (f.air === 'slam' || f.air === 'drop') rz = 0;
  return { x: c.x + s - 0.2 * size + Math.sin(flip) * mid, y: c.y + c.height(Math.min(s, L.edge + 2)) + f.h + pad + gap + mid * (1 - Math.cos(flip)), rz };
}

/**
 * What happened between two frames of the same go: the moments the ledge, the sound and the pops react to. a: the
 * film last frame (or null: just cut in, so nothing fires), b: this frame. Each is { kind, at } (at: s, or a lane index).
 */
export function beats(a, b, L) {
  if (!a || !b) return [];
  const out = [], s0 = a.s, s1 = b.s, past = (x) => x != null && s0 < x && s1 >= x && b.phase !== 'wait';
  if (a.phase === 'wait' && b.phase !== 'wait') out.push({ kind: 'press', at: s1 });
  if (a.phase === 'run' && b.phase !== 'run') out.push({ kind: 'letgo', at: s1 });
  if (b.air && b.air !== a.air) out.push({ kind: b.air, at: s1 });
  if (a.air && !b.air && (a.air === 'slam' || a.air === 'drop')) out.push({ kind: 'thump', at: s1 });
  else if (a.air && !b.air && a.air === 'net') out.push({ kind: 'thump', at: s1, soft: true });
  else if (a.air && !b.air && a.air !== 'zip' && b.phase !== 'fall') out.push({ kind: 'land', at: s1 });
  if (b.loop && !a.loop) out.push({ kind: 'loop', at: s1 });
  if (L.crates && past(L.crates.at + 1e-6)) out.push({ kind: 'crates', at: L.crates.at });
  if (L.barrel && past(L.barrel.at)) out.push({ kind: 'barrel', at: L.barrel.at });
  if (L.hay && past(L.hay.at + 1e-6)) out.push({ kind: 'hay', at: L.hay.at });
  if (L.portal && s0 < L.portal.a && s1 >= L.portal.b - 1e-6) out.push({ kind: 'portal', at: L.portal.b });
  (L.boosts ?? []).forEach((x, k) => { if (past(x)) out.push({ kind: 'boost', at: k }); });
  if (L.chili != null && past(L.chili)) out.push({ kind: 'chili', at: L.chili });
  if (b.phase === 'rest' && a.phase !== 'rest' && (b.how === 'p' || b.how === 's')) out.push({ kind: 'stop', at: s1 });
  if (b.phase === 'totter' && a.phase !== 'totter') out.push({ kind: 'totter', at: s1 });
  if (b.phase === 'midair' && a.phase !== 'midair') out.push({ kind: 'midair', at: s1 });
  if (b.phase === 'fall' && b.since > 0.75 && !(a.phase === 'fall' && a.since > 0.75)) out.push({ kind: 'gone', at: s1 });
  if (b.phase === 'caught' && b.since >= CHOMP && !(a.phase === 'caught' && a.since >= CHOMP)) out.push({ kind: 'chomp', at: s1 });
  return out;
}

/* ---------- what you see ---------- */

const HOP = 0.6, LEAP = 0.86, LAND = 0.75; // seconds to hop on to their next ledge, leap there off a gold, come down off a ride
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
const RISE = [0.5, -0.45, 0.25, -0.6, 0.7, 0, -0.3]; // the same steps up and down as the game's own ledges
const GOLD_WORDS = ['Perfect!', 'On the brink!', 'Toes over!', 'Ice cold!', 'Steady!'];
const fmt = (cm) => (cm < 10 ? cm.toFixed(1) : String(Math.round(cm)));

/**
 * The view: their ledge, their bird and a fox, far away from your own ledges so nothing of yours is in the shot.
 * o: { scene, build(i) → a built ledge (world.js), at() → { x, y } where to put the first one, seed, fx, sound (soft),
 *   say(text, sub, cls) a pop, zero() the ZERO flash, world(biome, bird) a new world opens, calm }.
 * frame(v): v = { k, bird, name, i: the ledge they are on (as the feed has it), goOn(i) → { go, e, key, cancel } | null,
 *   ahead(i): they are known to be past ledge i, next(i): seconds until their go on ledge i starts, or null,
 *   until(i): seconds until they are on ledge i, or null, streak(i): golds in a row up to ledge i (computer birds), dt, time }.
 * Returns what the camera and the bar need.
 */
export function makeSpectator(o) {
  let view = null;
  const gone = []; // rides that have left: they bank away for a few seconds, then go
  const fx = o.fx ?? null, sound = o.sound ?? {}, say = o.say ?? (() => {}), play = (name, ...a) => sound[name]?.(...a);
  function drop() {
    if (!view) return;
    view.led?.dispose();
    view.old?.dispose();
    view.nx?.dispose();
    view.ride?.v.dispose();
    view.bird.dispose();
    view.fox.root.removeFromParent();
    view.fox.root.traverse((q) => q.geometry?.dispose());
    view = null;
    for (const g of gone.splice(0)) g.v.dispose();
  }
  function build(i) {
    const led = o.build(i);
    led.fogged = false; // a spectator sees the whole plank: nothing that can hurt them is ever hidden
    return led;
  }
  function fresh(i) {
    const led = build(i), at = o.at();
    led.place(at.x, at.y);
    o.scene.add(led.group);
    return led;
  }
  function begin(v) {
    drop();
    const bird = makeBird(v.bird), fox = makeFox();
    o.scene.add(bird.root, fox.root);
    view = { size: bird.root.scale.y, k: v.k, id: v.bird, i: v.i, led: fresh(v.i), old: null, nx: null, bird, fox, hop: null, ride: null, x: 0, y: 0, rz: 0, foxS: -2.4, film: null, key: null,
      since: 0, locked: false, streak: v.streak?.(v.i - 1) ?? 0, grow: 1, growV: 0, step: 0, mark: 0, fell: false, from: 0, said: '' };
  }
  /** Where the next ledge goes: after this one, as main.js lays them, or a world away past a ride. */
  function placeNext(i, x0, y0) {
    const was = view.led, next = build(i);
    const brink = was.x + was.end + (was.ledge.slide?.amp ?? 0);
    if (x0 != null) next.place(x0, y0); else next.place(brink + GAP - BACK, was.y + RISE[i % RISE.length]);
    o.scene.add(next.group);
    return next;
  }
  /** On to ledge i: a hop (a leap with a flip off a gold), or a ride if it is a world away. */
  function onward(v, i) {
    const b = view.bird.root.position, gold = view.film?.how === 'p';
    if (i % WORLD === 0) { startRide(v, i); return; }
    const next = placeNext(i);
    const far = gold && v.leaps !== false ? leapFor(next.ledge) : 0;
    view.nx = next;
    view.hop = { t: 0, d: gold ? LEAP : HOP, x0: b.x, y0: b.y, x1: next.x + far - 0.2, y1: next.y, h: gold ? 3.2 : 1.9, flip: gold, i, far };
    view.led.breakPlank?.();
    play(gold ? 'trick' : 'hop', view.streak);
    if (gold) fx?.puff(b.x, b.y, 0, 9, '#ffe36b', 1);
    fx?.feathers(b.x, b.y + 0.4, 0, 3, view.bird.info.body);
  }
  function startRide(v, i) {
    const was = view.led, brink = was.x + was.end + (was.ledge.slide?.amp ?? 0), rise = RISE[i % RISE.length];
    const next = build(i);
    const voy = makeVoyage({ scene: o.scene, from: was.biome, to: next.biome, x0: brink, y0: was.y, rise, seed: `${o.seed}/${i}`, kind: rideFor(o.seed, i), calm: !!o.calm, judged: false }); // the feed steers it perfectly, but can't know if they did: the fox stays on
    next.place(voy.x1, voy.y1);
    o.scene.add(next.group);
    view.nx = next;
    voy.begin(view.bird.root.position, view.fox.root.position);
    view.ride = { v: voy, i, t: 0, du: 0, u: 0, tapped: false, rate: 1 };
    play('hop');
    say(`${voy.ride[0].toUpperCase()}${voy.ride.slice(1)}!`, voy.label, 'gold');
  }
  /** Off the ride: an arc down onto the new ledge, then they stand there ready. */
  function endRide() {
    const r = view.ride, b = view.bird.root.position;
    r.v.leave();
    gone.push({ v: r.v, t: 3 });
    view.ride = null;
    view.hop = { t: 0, d: LAND, x0: b.x, y0: b.y, x1: view.nx.x - 0.2, y1: view.nx.y, h: 1.2, flip: false, i: r.i, far: 0, glide: true };
    view.bird.root.quaternion.identity();
  }
  /** The hop is over: their next ledge is the one on screen. */
  function arrive(i, far) {
    view.old?.dispose();
    view.old = view.led;
    view.led = view.nx;
    view.nx = null;
    view.i = i;
    view.film = null; view.key = null; view.since = 0; view.locked = false; view.fell = false; view.from = far;
    view.foxS = -2.4;
    play('land');
    fx?.dust(view.bird.root.position.x, view.led.y, 0, 6, view.led.biome.top[1]);
  }
  /** The ledge's gear, the sounds and the pops, for each moment of their go. */
  function react(list, f, c, name) {
    const L = c.ledge, g = c.gear, X = (s) => c.x + s, Y = c.y;
    for (const q of list) {
      if (q.kind === 'press') play('cluck', 1.1);
      else if (q.kind === 'spring' || q.kind === 'hop') {
        if (q.kind === 'hop') g.hops?.bounce(q.at); else c.spring();
        play('boing'); fx?.puff(X(q.at), Y, 0, 6, '#ffffff', 0.9);
        say(q.kind === 'hop' ? 'Boing boing!' : 'Boing!', name, q.kind === 'hop' ? 'gold' : '');
      } else if (q.kind === 'net') {
        const second = L.nets?.find((at) => Math.abs(q.at - at) < 0.6);
        if (second != null) g.nets?.bounce(second); else c.spring();
        play('twang'); fx?.puff(X(second ?? L.net) + 0.5, Y + PAD_HEIGHT, 0, 8, '#ffffff', 1); fx?.confetti(X(second ?? L.net) + 0.5, Y + PAD_HEIGHT, 0, 8);
        say('Boiiing!', name, 'gold');
      } else if (q.kind === 'zip') { play('whoosh'); say('Wheee!', `${name} on the zipline`); }
      else if (q.kind === 'cannon') { play('clunk'); fx?.puff(X(L.cannon.at), Y + 0.4, 0, 5, '#ffffff', 0.7); say('In!', `${name} in the cannon`, 'gold'); }
      else if (q.kind === 'rope') { play('whoosh'); say('Grab!', `${name} on the rope`, 'gold'); }
      else if (q.kind === 'toss') {
        if (L.cannon) { g.cannon?.fire(); play('boom'); fx?.puff(X(L.cannon.at + 0.9), Y + 0.9, 0, 14, '#ffffff', 1.4); fx?.confetti(X(L.cannon.at + 0.9), Y + 0.9, 0, 10); say('Boom!', name, 'gold'); view.shake = 0.3; }
        else { play('whoosh'); say('Wheee!', name, 'gold'); }
      }
      else if (q.kind === 'slam' || q.kind === 'drop') play('whoosh');
      else if (q.kind === 'thump') {
        play('slam');
        const onPlank = q.at > L.cliff;
        fx?.ring(X(q.at), Y, q.soft ? 10 : 18, onPlank ? '#f0c48a' : c.biome.top[0], q.soft ? 0.6 : 1);
        fx?.dust(X(q.at), Y, 0, 6, '#ffffff', 1.3);
        if (onPlank) c.bounce = q.soft ? 0.3 : 0.5;
        view.shake = q.soft ? 0.12 : 0.3;
      } else if (q.kind === 'land') { play('land'); fx?.dust(X(q.at), Y, 0, 6, q.at > L.cliff ? '#d9a368' : c.biome.top[1]); }
      else if (q.kind === 'loop') { play('loop'); say('Wheee!', `${name} loops the loop`); }
      else if (q.kind === 'crates') { g.crates?.smash(Math.max(3, f.v)); play('smash'); fx?.dust(X(q.at) + 0.4, Y + 0.4, 0, 9, '#e3b67a', 1.5); say('Smash!', '', 'gold'); view.shake = 0.2; }
      else if (q.kind === 'barrel') { g.barrel?.bump(Math.max(2, f.v)); play('barrel'); fx?.dust(X(q.at) + 0.3, Y + 0.15, 0, 6, '#d9b07a', 1); say('Bump!'); }
      else if (q.kind === 'hay') { g.hay?.burst(Math.max(2, f.v)); play('hay', true); fx?.puff(X(q.at) + 0.4, Y + 0.4, 0, 8, '#f2cf63', 1.1); say('Poof!', '', 'gold'); }
      else if (q.kind === 'portal') { g.portal?.burst(); play('portal'); fx?.puff(X(L.portal.a), Y + 0.6, 0, 6, '#8fd6ff', 0.9); fx?.puff(X(L.portal.b), Y + 0.6, 0, 8, '#ffc067', 1); view.grow = 0.45; say('Pop!'); }
      else if (q.kind === 'boost') { g.boost?.burst(q.at); play('boost', q.at); for (let k = 0; k < 7; k++) fx?.trail(X(L.boosts[q.at]) + 0.2, Y + 0.35, 0, k % 2 ? '#27f3ff' : '#ff8cf7', 0.13, 0.4, 0.4); }
      else if (q.kind === 'chili') { if (c.chili) c.chili.visible = false; play('chili'); say('Chilli!', '', 'bad'); }
      else if (q.kind === 'stop') stopped(f, c, name);
      else if (q.kind === 'totter' || q.kind === 'midair') { play('gasp'); say(q.kind === 'totter' ? 'So close!' : 'Whoa!', f.over != null ? `${fmt(f.over)} cm over` : '', 'bad'); }
      else if (q.kind === 'gone') {
        const p = view.bird.root.position;
        view.bird.root.visible = false;
        view.fell = true;
        if (o.sea?.()) { play('splash'); fx?.splash(p.x, c.y - 0.7, 1.5, 40); } else { play('poof'); fx?.puff(p.x, p.y, 0, 14, '#ffffff', 2.4); }
        fx?.feathers(p.x, p.y + 0.4, 0, 12, view.bird.info.body);
        view.streak = 0;
      } else if (q.kind === 'chomp') {
        const p = view.bird.root.position;
        view.bird.root.visible = false;
        view.fell = true;
        play('chomp'); fx?.puff(p.x, p.y + 0.3, 0, 8, '#fff6e6', 1.05); fx?.feathers(p.x, p.y + 0.5, 0, 8, view.bird.info.body);
        say('Caught!', `The fox got ${name}`, 'bad');
        view.streak = 0;
      }
    }
  }
  /** Their stop: the gold tip, a combo, a ZERO, or how far from the edge. The same pops as your own. */
  function stopped(f, c, name) {
    const p = view.bird.root.position, cm = f.cm ?? 0, L = c.ledge;
    if (f.how === 'p') {
      view.streak++;
      play('perfect', view.streak);
      fx?.confetti(p.x, p.y, 0, 12 + Math.min(24, view.streak * 5));
      if (isZero(cm) && !L.cart) { o.zero?.(); play('zero'); fx?.confetti(p.x, p.y, 0, 46); say('ZERO!', `${name} · 0.0 cm, dead on the edge`, 'zero'); }
      else say(cm < 2 ? 'Unreal!' : GOLD_WORDS[(view.streak - 1) % GOLD_WORDS.length], [`${fmt(cm)} cm`, view.streak > 1 ? `${view.streak} golds in a row` : 'gold tip'].join('  '), 'gold');
    } else {
      view.streak = 0;
      play('safe');
      say(L.cart ? 'On the plank' : `${fmt(cm)} cm`, `${name} is safe`);
    }
  }
  /** Moves their ledge's plank and twists as their clock runs, until they let go (as main.js does for you). */
  function tickLedge(c, f, dt) {
    const L = c.ledge, waiting = !f || f.phase === 'wait' || f.phase === 'run';
    if (waiting && !view.locked) {
      view.since += dt;
      if (L.slide || L.crumble) setPlank(L, view.since);
      tickTwists(L, view.since);
      if (L.gate) c.setGate(gateDrop(L, view.since));
    } else view.locked = true;
    if (L.crumble) c.shaky = waiting && view.since > L.crumble.delay - 0.3;
  }
  /** Their bird, where its toes are, as poseBird puts yours. */
  function pose(f, c, dt, time) {
    const L = c.ledge, b = view.bird, r = b.root;
    view.growV += ((1 - view.grow) * 190 - view.growV * 13) * dt;
    view.grow += view.growV * dt;
    b.grow(view.grow);
    if (!f) { // standing at the start, waiting for their go
      const s = view.from;
      r.position.set(c.x + s - 0.2, c.y + c.height(s), 0);
      r.rotation.set(0, 0, 0);
      r.visible = true;
      b.update(dt, time, 'idle', 0);
      return { x: r.position.x, y: r.position.y, s };
    }
    const s = f.s, mid = 0.55 * view.grow;
    r.visible = !view.fell && !f.hide; // in the cannon's barrel: out of sight
    let x, y, rz = 0;
    if (f.phase === 'fall') {
      const t = f.since;
      x = c.x + s - 0.2 + 0.8 * t; y = c.y + c.height(Math.min(s, L.edge)) - 12 * t * t; rz = -t * 5;
    } else if (f.phase === 'midair') {
      x = c.x + s - 0.2 + Math.min(0.15, f.since * 0.5); y = c.y + 0.05 + Math.sin(f.since * 30) * 0.03;
    } else if (f.phase === 'totter') {
      x = c.x + s - 0.2; y = c.y + c.height(Math.min(s, L.edge - 0.01)); rz = -(clamp01((f.since - 0.45) / 0.35) ** 2) * 1.1;
    } else if (f.loop) {
      const cs = Math.cos(f.loop), sn = Math.sin(f.loop);
      x = c.x + L.loop.at + LOOP_R * sn - 0.2 * cs; y = c.y + LOOP_R * (1 - cs) - 0.2 * sn; rz = f.loop;
    } else {
      const onPlank = clamp01((s - L.cliff) / Math.max(0.1, L.edge - L.cliff)), sag = s > L.cliff && s <= L.edge ? c.bounce * onPlank * onPlank : 0;
      const pad = L.net != null && !f.air && s <= L.net + 1e-6 ? PAD_HEIGHT * smooth(clamp01((s - L.net + 0.6) / 0.5)) : 0;
      const gap = L.gap && s > L.gap.a && s < L.gap.b && !f.air ? Math.sin((Math.PI * (s - L.gap.a)) / (L.gap.b - L.gap.a)) * 0.32 : 0;
      x = c.x + s - 0.2 * view.grow + Math.sin(f.flip) * mid;
      y = c.y + c.height(Math.min(s, L.edge + 2)) - (L.seesaw ? 0 : sag) + f.h + pad + gap + mid * (1 - Math.cos(f.flip));
      rz = f.flip ? f.flip : L.seesaw && s > L.cliff ? c.tip ?? 0 : s < L.cliff ? Math.atan(slopeAt(L, s)) : 0;
      if (f.air === 'slam' || f.air === 'drop') rz = 0;
    }
    view.rz = f.flip || f.loop || f.phase === 'fall' ? rz : damp(view.rz, rz, 20, dt);
    r.position.set(x, y, 0);
    r.rotation.set(0, 0, view.rz);
    b.update(dt, time, poseOf(f, f.how), f.v);
    // The ground under them: dust as they run, skid marks and spray as they slide (as your own skid lays them).
    const surface = s < L.cliff ? surfaceAt(L, s) : 'wood';
    if (f.phase === 'run' && !f.air && !f.loop) {
      view.step += Math.abs(f.v) * dt;
      if (view.step > 0.75) { view.step = 0; play('step', f.v, s > L.cliff); fx?.dust(c.x + s - 0.3, c.y + c.height(s), 0, 2, surface === 'mud' ? '#8d5732' : surface === 'water' ? '#8fd3ff' : surface === 'ice' ? '#ffffff' : c.biome.top[0], 0.8); }
    } else if (f.phase === 'skid' && !f.air && !f.loop) {
      const rub = Math.abs(f.v - beltAt(L, s)), moving = beltAt(L, s) || (L.seesaw && s > L.cliff) || (L.gap && s > L.gap.a && s < L.gap.b);
      view.mark = moving ? 0 : view.mark + Math.abs(f.v) * dt;
      if (view.mark > 0.12 && f.v > 0.25 && s < L.edge) {
        const ink = s > L.cliff ? '#7d4c24' : { water: '#d7f0ff', ice: '#ffffff', mud: '#4a2813', grass: c.biome.lip }[surface] ?? '#7d4c24';
        fx?.mark(c.x + s - 0.1, c.y + c.top(s - 0.1), view.mark * 1.3, c.tilt(s - 0.1), ink, s > L.cliff, null, 0, c.floorColor(s - 0.1));
        view.mark = 0;
      }
      if (surface === 'water' && f.v > 0.6 && Math.random() < dt * 50) fx?.splash(x, c.y, f.v);
      else if (rub > 0.6 && Math.random() < dt * 60) fx?.skid(c.x + s, c.y + c.height(s), s > L.cliff ? '#d9a368' : surface === 'ice' ? '#e8fbff' : surface === 'mud' ? '#7a4727' : c.biome.top[0], f.v);
    }
    if (f.air === 'slam' || f.air === 'drop') fx?.trail(x + 0.2, y + 1.1, 0, '#ffffff', 0.12, 0.3, 0.3);
    if (f.air === 'zip') c.gear.zip?.ride(s, f.v);
    if (f.air === 'cannon') { c.gear.cannon?.charge(f.charge); if (Math.random() < dt * 25) fx?.trail(c.x + L.cannon.at - 0.8, c.y + 0.45, 0, Math.random() < 0.5 ? '#ffcf1f' : '#ff8a1f', 0.08, 0.35, 0.25); }
    if (f.air === 'rope') c.gear.rope?.ride(s);
    if (f.air === 'toss' && Math.random() < 0.5) fx?.trail(x - 0.2, y + 0.5, 0, '#ffffff', 0.1, 0.3, 0.2);
    if (L.elastic) c.gear.elastic?.stretch(s - L.elastic.at);
    if (L.pins && c.gear.pins && (f.phase === 'run' || f.phase === 'skid')) { const n = c.gear.pins.hit(s, f.v); if (n) play('pins', n); }
    const loaded = ['run', 'skid', 'rest', 'totter'].includes(f.phase) && s > L.cliff && s <= L.edge + 0.05;
    c.bounce = damp(c.bounce, loaded ? 0.16 : 0, loaded ? 10 : 6, dt);
    c.rider = s > L.cliff && ['run', 'skid', 'rest', 'totter'].includes(f.phase) ? s : null;
    return { x, y, s };
  }
  /** The fox: asleep or prowling at the back, after them as they run, braking at the edge, and smug if it gets them. */
  function chase(f, c, dt, time) {
    const L = c.ledge, fox = view.fox, leash = L.cliff - 0.85;
    let fp = 'prowl', want = -2.4, rate = 2.5;
    if (!f || f.phase === 'wait') { fp = view.i === 0 ? 'sleep' : 'prowl'; want = view.i === 0 ? -2.4 : Math.min(-1.6, view.from - 1.6); }
    else if (f.phase === 'run') { fp = 'run'; want = Math.min(leash, f.s - 2); rate = 5; }
    else if (f.phase === 'skid') { fp = 'run'; want = Math.min(leash, f.s - 1.7); rate = 4; }
    else if (f.phase === 'caught') { fp = f.since < CHOMP ? 'leap' : 'smug'; want = f.s - 0.4; rate = 14; }
    else if (f.phase === 'rest') { fp = f.since < 0.18 ? 'brake' : 'sulk'; want = leash; rate = 7; }
    else { fp = f.phase === 'fall' ? 'smug' : 'brake'; want = leash; rate = 6; }
    view.foxS = damp(view.foxS, want, rate, dt);
    fox.root.visible = true;
    fox.root.rotation.set(0, 0, 0);
    fox.root.position.set(c.x + view.foxS - 0.35, c.y + c.height(Math.max(BACK, view.foxS)) + (fp === 'leap' ? Math.sin(clamp01(f.since / CHOMP) * Math.PI) * 0.9 : 0), 0);
    fox.update(dt, time, fp, fp === 'run' || fp === 'leap' ? 6 : 0);
  }
  /** A ride: steered the way a perfect player would, and kept in time with when they really come out of it. */
  function riding(v, dt, time) {
    const r = view.ride, voy = r.v, b = view.bird;
    const left = v.until?.(r.i);
    // How much ride is left at this pace, from how fast it has been going.
    if (r.t > 1 && r.du > 1e-4 && left != null) r.rate = Math.max(0.5, Math.min(3, (1 - voy.u) / r.du / Math.max(0.25, left)));
    else if (left != null && left <= 0) r.rate = 3;
    else r.rate = damp(r.rate, 1, 2, dt);
    const d = dt * r.rate;
    r.t += d;
    const want = voy.want(), held = want === 'down';
    if (want === 'tap' && !r.tapped) voy.press();
    r.tapped = want === 'tap';
    const was = voy.u;
    for (const e of voy.update(d, time, held, fx)) {
      if (e === 'go') { play(voy.kind === 'cannon' ? 'boom' : 'whoosh'); view.led.breakPlank?.(); }
      else if (e === 'corn') { play('corn', voy.got - 1); fx?.confetti(voy.last.x, voy.last.y, 0, 5); }
      else if (e === 'aboard') { play('land'); fx?.dust(voy.bird.p.x, voy.bird.p.y, 0, 6, '#ffffff', 1.1); }
      else if (e === 'world') o.world?.(view.nx.biome, b.root.position);
      else if (e === 'tally') say(voy.got === 10 ? 'Every one!' : `${voy.got} of 10`, 'corn on the ride', voy.got === 10 ? 'gold' : '');
      else if (e === 'arrive') { endRide(); return; }
      else { const q = CUES[e]; if (q) { play(q.sound, q.arg); if (q.pop) say(q.pop, '', q.cls ?? ''); } }
    }
    if (voy.u > was && d > 0) r.du = damp(r.du || (voy.u - was) / d, (voy.u - was) / d, 3, dt);
    b.root.position.copy(voy.bird.p);
    b.root.quaternion.copy(voy.bird.q);
    b.root.visible = voy.bird.show;
    const sq = voy.bird.squash, w = 1 / Math.sqrt(Math.max(0.3, sq));
    b.update(d, time, voy.bird.pose, 0);
    // From its own size every frame: squashing the scale it had last frame compounds, bounce after bounce, until the bird
    // fills the screen (a trampoline ride squashes it on every landing).
    b.grow(view.grow);
    b.root.scale.set(b.root.scale.x * w, b.root.scale.y * sq, b.root.scale.z * w);
    view.fox.root.position.copy(voy.fox.p);
    view.fox.root.quaternion.copy(voy.fox.q);
    view.fox.root.visible = voy.fox.show;
    view.fox.update(d, time, voy.fox.pose, 0);
  }
  return {
    get on() { return !!view; },
    get k() { return view?.k ?? -1; },
    get i() { return view?.i ?? -1; },
    get biome() { return (view?.ride && view.ride.v.wall.on ? view.nx?.biome : view?.led.biome) ?? null; },
    /** Who is drawn, and where: for the cheers over their head. */
    get root() { return view?.bird.root ?? null; },
    /** For tests: the size the bird is drawn at when nothing squashes it (its root scale). */
    get grown() { return view ? view.size * view.grow : 1; },
    /** For tests and the camera: what is on screen. */
    get ride() { return view?.ride ? { kind: view.ride.v.kind, u: view.ride.v.u, phase: view.ride.v.phase, rate: view.ride.rate } : null; },
    stop: drop,
    frame(v) {
      for (const g of gone) { g.t -= v.dt; if (g.t <= 0) g.v.dispose(); else g.v.update(v.dt, v.time, false, fx); }
      for (let j = gone.length - 1; j >= 0; j--) if (gone[j].t <= 0) gone.splice(j, 1);
      let cut = false;
      if (!view || view.k !== v.k || view.id !== v.bird || v.recut) { begin(v); cut = true; }
      // Lost the thread (a long stall, a switch back): cut to where they are.
      else if (!view.hop && !view.ride && (v.i > view.i + 1 || v.i < view.i - 1 || (v.i === view.i + 1 && !v.goOn(view.i) && !view.film))) { begin(v); cut = true; }
      view.shake = 0;
      const name = v.name ?? '';
      let c = view.led, f = null, at;
      if (view.ride) {
        riding(v, v.dt, v.time);
        c = view.nx ?? view.led;
      }
      if (view.hop && !view.ride) {
        const h = view.hop, b = view.bird.root;
        h.t += v.dt;
        const k = clamp01(h.t / h.d);
        b.position.set(lerp(h.x0, h.x1, k), lerp(h.y0, h.y1, k) + Math.sin(k * Math.PI) * h.h, 0);
        b.rotation.set(0, 0, h.flip ? -Math.PI * 2 * smooth(clamp01((k - 0.15) / 0.7)) : h.glide ? 0 : (0.5 - k) * 0.5);
        b.visible = true;
        view.bird.update(v.dt, v.time, 'air', 0);
        const fx0 = view.led, fox = view.fox; // the fox jumps after them
        if (h.glide) fox.root.position.set(b.position.x - 1.3, b.position.y - 0.2, 0); else fox.root.position.set(lerp(fx0.x + view.foxS - 0.35, view.nx.x - 2.75, clamp01((h.t - 0.25) / h.d)), lerp(fx0.y, view.nx.y, clamp01((h.t - 0.25) / h.d)) + Math.sin(clamp01((h.t - 0.25) / h.d) * Math.PI) * 1.6, 0);
        fox.update(v.dt, v.time, 'leap', 6);
        if (k >= 1) { b.rotation.set(0, 0, 0); arrive(h.i, h.far); view.hop = null; }
        c = view.nx ?? view.led;
      }
      if (!view.hop && !view.ride) {
        c = view.led;
        const got = v.goOn(view.i);
        if (got && got.key !== view.key) { // a new go: a retry after a miss starts again where it starts
          if (view.fell) { const p = c.x + got.go.from; fx?.puff(p, c.y + 0.4, 0, 6, '#ffffff', 0.8); }
          view.key = got.key; view.film = null; view.fell = false; view.locked = false;
        }
        f = got ? filmAt(got.go, got.e, c.ledge.edge) : null;
        if (got?.cancel && f && (f.phase === 'run' || f.phase === 'wait')) f = null; // a tap or a bonk: back to the start
        tickLedge(c, f, v.dt);
        react(cut ? [] : beats(view.film, f, c.ledge), f, c, name);
        view.film = f;
        at = pose(f, c, v.dt, v.time);
        chase(f, c, v.dt, v.time);
        // Done here: they hop on (or ride) once they have stood a moment, sooner if their next go is about to start.
        if (f?.phase === 'rest' && (f.how === 'p' || f.how === 's') && v.ahead(view.i)) {
          const soon = v.next?.(view.i + 1), wait = settleFor(f.how, f.cm), lead = (view.i + 1) % WORLD === 0 ? 0.6 : HOP + 0.1;
          if (f.since >= wait || (soon != null && soon <= lead && f.since > 0.25)) onward(v, view.i + 1);
        }
      }
      c.update(v.dt, v.time);
      if (view.old) view.old.update(v.dt, v.time);
      if (view.nx && c !== view.nx) view.nx.update(v.dt, v.time);
      const b = view.bird.root.position, L = c.ledge, phase = view.ride ? 'ride' : view.hop ? 'hop' : f?.phase ?? 'wait';
      const close = !!f && (f.phase === 'skid' || f.phase === 'rest' || f.phase === 'totter') && isClose(f.how, f.cm, f.over) && (f.phase !== 'rest' || f.since < 0.5)
        && (f.phase !== 'skid' || Math.abs(Math.min(L.edge, b.x - c.x) - (L.edge - (f.cm ?? 0) / CM_PER_UNIT)) < 1.2);
      const rd = view.ride?.v;
      return {
        x: b.x, y: b.y, ground: rd ? lerp(view.led.y, view.nx.y, smooth(rd.u)) : c.y, edgeX: c.x + L.edge, phase, cut, world: false, how: f?.how ?? null, film: f, close, shake: view.shake,
        air: f?.air ?? '', h: f?.h ?? 0, ride: rd ? { view: rd.view, speed: rd.speed, reveal: rd.reveal, phase: rd.phase, z: b.z } : null, hop: view.hop ? { k: clamp01(view.hop.t / view.hop.d), y0: view.hop.y0, y1: view.hop.y1, flip: view.hop.flip } : null,
        fall: f?.phase === 'fall' ? f.since : 0, at, wide: Math.max(1, Math.min(1.22, L.edge / 13)),
      };
    },
  };
}

/** The bar while you watch: ‹ who you are watching › and Leave, and the name card that comes in on a switch. Built once, by main.js. */
export function makeSpecBar({ prev, next, leave }) {
  const el = document.createElement('div');
  el.id = 'spec';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', 'Watching');
  el.innerHTML = '<button class="sp-prev" aria-label="Watch the one before">‹</button><p><small>👀 Watching</small><b></b><span></span></p><button class="sp-next" aria-label="Watch the next one">›</button>';
  const leaveBtn = document.createElement('button');
  leaveBtn.id = 'spec-leave';
  leaveBtn.className = 'btn';
  leaveBtn.textContent = 'Leave';
  const card = document.createElement('div');
  card.id = 'spec-card';
  card.setAttribute('aria-hidden', 'true');
  card.innerHTML = '<i></i><b></b><span></span>';
  const live = el.querySelector('small'); // the live chip is the bar's top line: LIVE · 2nd · 12 jumps · ★3
  live.id = 'spec-live';
  live.innerHTML = '<em>LIVE</em><span>👀 Watching</span>';
  const wipe = document.createElement('div');
  wipe.id = 'spec-wipe';
  document.body.append(el, leaveBtn, card, wipe);
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  el.querySelector('.sp-prev').addEventListener('click', stop(prev));
  el.querySelector('.sp-next').addEventListener('click', stop(next));
  leaveBtn.addEventListener('click', stop(leave));
  let said = '', chip = '', cardAt = 0;
  return {
    el,
    /** name, colour, a line under it ("12 jumps · ★3"), and whether there is anybody else to switch to. */
    paint(name, color, line, many) {
      const key = `${name}|${color}|${line}|${many}`;
      if (key === said) return;
      said = key;
      el.style.setProperty('--p', color);
      el.querySelector('p > b').textContent = name;
      el.querySelector('p > span').textContent = line;
      for (const b of el.querySelectorAll('button')) b.disabled = !many;
    },
    /** A switch: a swoosh across the screen and their name card ("Ann · 2nd · 12 jumps"). */
    cut(name, color, line) {
      card.style.setProperty('--p', color);
      card.querySelector('b').textContent = name;
      card.querySelector('span').textContent = line;
      for (const x of [card, wipe]) { x.classList.remove('on'); void x.offsetWidth; x.classList.add('on'); }
      cardAt = performance.now();
    },
    /** The live chip, top left: "LIVE · 2nd · 12 jumps · ★3", "CLOSE ONE!" in slow motion, "⏩ ×4" fast forward. */
    chip(text, mode = '') {
      const key = `${text}|${mode}`;
      if (key === chip) return;
      chip = key;
      live.dataset.mode = mode;
      live.querySelector('em').textContent = mode === 'slow' ? 'CLOSE ONE!' : mode === 'fast' ? '⏩ ×2' : 'LIVE';
      live.querySelector('span').textContent = text || '👀 Watching';
    },
    get carded() { return performance.now() - cardAt < 1800; },
  };
}
