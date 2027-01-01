// Ghosts, in Endless online: everybody else in the room runs on your ledge as a see-through bird, live, while they are on
// the same ledge as you. People send only when they press and let go (and where they came to rest); every phone builds the
// same ledge from the seed, so the run in between comes from physics.js. Computer birds send nothing: their goes are worked
// out from the room's seed and the run botRun already decided, the same on every phone. A ghost is only drawn: it never
// touches your ledge, your run, your score or the fox.
//
// A ghost moves as the full bird does: every jump, bounce, net throw, zipline, cannon shot, rope swing, skid, slam, totter,
// fall and fox catch is filmed the same way as the spectator's feed (spectate.js filmAt), and drawn from the same poses.
// Between goes it stands on its ledge, then hops on to the next one (a leap with a somersault off a gold), as the real
// bird does; off to a ride it springs away, and comes gliding down onto the first ledge of the new world. It is drawn on
// your ledge and the next one, so you see them jump across in front of you or come hopping in from behind.
import { THREE } from './gfx.js';
import { makeBird, makeFox } from './birds.js';
import { runPath, skidPath, ticksToReach, flightHeight, springHeight, CM_PER_UNIT, TICKS_PER_MS } from './physics.js';
import { makeRng, hashString } from './rng.js';
import { filmAt, poseOf, settleFor, placeBird } from './spectate.js';
import { leapFor } from './rules.js';
import { GAP, BACK } from './world.js';

const TPS = 480; // ticks a second
/** How a go ended. p: gold, s: on the plank, c: short (the fox), f: skidded off, h: held on over the edge. */
export const HOWS = ['p', 's', 'c', 'f', 'h'];
const fell = (how) => how === 'f' || how === 'h';
const reach = (L) => L.edge0 + (L.slide?.amp ?? 0) + 2.5; // as far as a run is worked out (prepareLedge in main.js)

/** A go on a ledge from `from`: the run, ready to let go. cap: as far as it may run before we know when they let go. */
export function makeGo(ledge, from = 0) {
  const path = runPath(ledge, reach(ledge), from), lip = ledge.edge0 + (ledge.slide?.amp ?? 0) + (ledge.elastic ? 0.6 : 0);
  const off = path.s.findIndex((s, j) => s > lip + (ledge.net != null && path.air[j] ? 1.3 : 0));
  return { ledge, from, path, cap: Math.max(0, (off < 0 ? path.s.length - 1 : off) - 2), n: null, how: null, end: null, cm: null, skid: null, s0: from };
}
/**
 * They let go after n ticks (-1: we only know where it ended), and came to rest at `end` (s), or `cm` short of the edge
 * when that is on the plank, so the ghost stops right at their flag. The skid is ours, stretched to end where theirs did.
 */
export function letGoAt(go, n, end, how, cm = null) {
  const P = go.path, last = P.s.length - 1;
  if (!(n >= 0)) { n = P.s.findIndex((s) => s >= end); if (n < 0) n = last; }
  go.n = Math.min(last, Math.round(n));
  Object.assign(go, { end, how, cm: how === 'p' || how === 's' ? cm : null, s0: P.s[go.n] });
  go.skid = how === 'h' ? null : skidPath(go.ledge, P.s[go.n], P.v[go.n], P.air[go.n], P.arc[go.n]);
  return go;
}
const lift = (L, air, v) => (!air ? 0 : L.net != null ? flightHeight(air) : springHeight(air, v));
/**
 * Where a ghost is, e ticks after it pressed (negative: still waiting to). phase: wait | run | skid | rest | fall.
 * h: height off the ground, arc: how far round a loop, since: seconds at rest, or falling. edge: where the edge is now.
 */
export function goAt(go, e, edge = go.ledge.edge0) {
  const P = go.path, last = P.s.length - 1, L = go.ledge;
  if (e < 0) return { phase: 'wait', s: go.from, v: 0, h: 0, arc: 0, since: -e / TPS };
  if (go.n == null || e < go.n) {
    const j = Math.min(last, Math.floor(go.n == null ? Math.min(e, go.cap) : e));
    return { phase: 'run', s: P.s[j], v: P.v[j], h: lift(L, P.air[j], P.v[j]), arc: P.arc[j], since: 0 };
  }
  const end = go.cm != null && Number.isFinite(edge) ? edge - go.cm / CM_PER_UNIT : go.end;
  if (!go.skid) return { phase: 'fall', s: P.s[go.n], v: P.v[go.n], h: 0, arc: 0, since: (e - go.n) / TPS };
  const S = go.skid, len = S.s.length - 1, j = Math.floor(e - go.n);
  if (j < len) {
    const rest = S.s[len], k = Math.abs(rest - go.s0) > 0.02 ? (end - go.s0) / (rest - go.s0) : null; // stretched to end where theirs did
    const s = k == null ? go.s0 + ((end - go.s0) * j) / len : go.s0 + (S.s[j] - go.s0) * k;
    const h = S.slam ? (j < S.slam ? S.from * (1 - (j / S.slam) ** 2) : 0) : L.net != null ? 0 : lift(L, S.air[j], S.v[j]);
    return { phase: 'skid', s, v: S.v[j] * (k ?? 1), h, arc: S.arc[j], since: 0 };
  }
  return { phase: fell(go.how) ? 'fall' : 'rest', s: end, v: 0, h: 0, arc: 0, since: (j - len) / TPS };
}
/** How long a go takes, pressing to coming to rest, in seconds. */
export const goSecs = (go) => ((go.n ?? 0) + (go.skid ? go.skid.s.length - 1 : 0)) / TPS;

/**
 * A computer bird's go on ledge i, from the run botRun decided (plan): when it presses (at, seconds on the room's clock),
 * how long it holds, and where it stops: the same cm as its flag, or off the edge or short of the plank on the ledge it
 * goes out on. Worked out from the seed, so every phone plays the same one. null: it never plays this ledge.
 */
export function botGhost(plan, i, ledge, seed) {
  const done = plan.ledges[i], out = plan.out;
  if (!done && (!out || i !== plan.ledges.length || out.cause === 'time')) return null; // not dealt this far yet (pack.js dealBot), or it never plays it
  const a = done ? done.a : out.a, d = done ? done.d : out.t - out.a;
  if (!Number.isFinite(a) || !Number.isFinite(d)) return null; // a plan from before ghosts
  const r = makeRng(hashString(`${seed}/ghost/${plan.k}/${i}`)).next, go = makeGo(ledge, 0);
  let target, how, cm = null;
  if (done) { cm = done.cm; target = ledge.edge0 - cm / CM_PER_UNIT; how = done.gold ? 'p' : 's'; }
  else if (out.cause === 'fell') { target = ledge.edge0 + 0.25 + r() * 0.5; how = 'f'; }
  else { target = ledge.cliff - 0.3 - r() * 0.8; how = 'c'; }
  const n = Math.max(60, ticksToReach(ledge, go.path, target));
  letGoAt(go, n, target, how, cm);
  const secs = goSecs(go), wait = r();
  const at = done ? a + Math.max(0.35, Math.min(0.35 + wait * 0.7, d - secs - 0.3)) : Math.max(a + 0.35, out.t - secs); // soon, as people do with a fox behind them, then it stands there till it moves on
  return { at, go, how, cm, end: target };
}

/* ---------- what you see ---------- */

const ALPHA = 0.36; // see-through: your own bird and the plank are always clearer
const SIZE = 0.82;
const LANES = [-0.56, -0.76, -0.94]; // behind you, as the camera sees it, so a ghost is never in front of your bird
const WORLD = 10; // ledges in a world: a ride after each tenth (levels.js)
const RISE = [0.5, -0.45, 0.25, -0.6, 0.7, 0, -0.3]; // each ledge's step up or down from the one before (main.js addNext)
/** Seconds: a hop on to the next ledge, a leap off a gold, springing away to a ride, gliding down off one. */
export const HOP = 0.6, LEAP = 0.86, LAUNCH = 0.8, GLIDE = 0.75;
const CHOMP = 0.3;
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
/**
 * After a go on ledge i that ended on the plank: still standing there (null), hopping on to the next ledge (k: 0 to 1 of
 * the way), springing away to the ride after the last ledge of a world, away on it, or standing on the next ledge.
 * t: seconds since it came to rest, settle: how long it stands first, d: how long the hop takes.
 */
export function afterGo(i, t, settle, d) {
  if (!(t >= settle)) return null;
  const u = t - settle;
  if ((i + 1) % WORLD === 0) return u < LAUNCH ? { kind: 'launch', k: u / LAUNCH } : { kind: 'away' };
  return u < d ? { kind: 'hop', k: u / d } : { kind: 'stand' };
}
/**
 * The same for a computer bird, whose next ledge begins at T on the room's clock (its plan): the hop is fitted in before
 * that, and after a ride it glides down onto the new ledge just as T comes. vt: the room's clock, rest: when it stopped.
 */
export function botAfter(i, vt, rest, T, settle) {
  if (!(vt >= rest) || T == null) return null;
  if ((i + 1) % WORLD === 0) {
    const go = rest + Math.min(0.5, settle);
    if (vt < go) return null;
    if (vt >= T) return { kind: 'stand' };
    if (vt >= T - GLIDE) return { kind: 'glide', k: (vt - (T - GLIDE)) / GLIDE };
    return vt < go + LAUNCH ? { kind: 'launch', k: (vt - go) / LAUNCH } : { kind: 'away' };
  }
  const start = Math.max(rest + 0.15, Math.min(rest + settle, T - HOP));
  if (vt < start) return null;
  return vt < start + HOP ? { kind: 'hop', k: (vt - start) / HOP } : { kind: 'stand' };
}

function nameTag(name, color) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 64);
    g.font = '700 34px "Baloo 2", system-ui, sans-serif';
    const w = Math.min(244, g.measureText(name).width + 44);
    g.fillStyle = 'rgba(255,255,255,0.92)'; g.strokeStyle = color; g.lineWidth = 6;
    g.beginPath(); g.roundRect(128 - w / 2, 8, w, 48, 24); g.fill(); g.stroke();
    g.fillStyle = '#2b2233'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(name, 128, 34, 224);
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.load('700 34px "Baloo 2"').then(draw, () => {});
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
  s.scale.set(1.5, 0.375, 1);
  s.renderOrder = 6;
  return s;
}
/** A bird of theirs, see-through, with no shadow, and its name over it. */
function ghostModel(id, name, color) {
  const bird = makeBird(id), mats = [], seen = new Map();
  bird.root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = false;
    o.renderOrder = 5;
    o.material = seen.get(o.material) ?? seen.set(o.material, o.material.clone()).get(o.material);
  });
  for (const m of seen.values()) { m.userData.base = m.transparent ? m.opacity : 1; Object.assign(m, { transparent: true, depthWrite: false }); mats.push(m); }
  bird.grow(SIZE);
  const tag = nameTag(name, color);
  return { bird, mats, tag, id, name, alpha: 0, x: 0, y: 0, ox: 0, oy: 0, shown: false };
}

/** The fox, see-through, for the moment it gets one of them. One is enough: it is only ever on screen for a second. */
function ghostFox() {
  const fox = makeFox(), mats = [], seen = new Map();
  fox.root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = false;
    o.renderOrder = 5;
    o.material = seen.get(o.material) ?? seen.set(o.material, o.material.clone()).get(o.material);
  });
  for (const m of seen.values()) { m.userData.base = m.transparent ? m.opacity : 1; Object.assign(m, { transparent: true, depthWrite: false }); mats.push(m); }
  fox.root.scale.multiplyScalar(SIZE);
  fox.root.visible = false;
  return { fox, mats };
}

/**
 * The ghosts on this phone. start: a new game. hear: a go from another phone (k: whose). frame: draw them, every frame
 * of your run. ledgeOf(i): a fresh copy of ledge i, never the one you are playing on.
 */
export function makeGhosts({ scene, ledgeOf }) {
  let game = null; // { n, me, names, colors, birds, bots, plans, seed }
  const live = []; // people: their latest go, { i, seq, from, t0, n, end, how, cm, go, cancel }
  const past = []; // people: their last few goes, oldest first (the same objects as live), for watching a moment behind live (spectate.js)
  const keep = (k) => { (past[k] ??= []).push(live[k]); if (past[k].length > 8) past[k].shift(); };
  const bots = new Map(); // computer birds: their go on a ledge, worked out once (a go's run is a few thousand ticks)
  const leaps = new Map(); // how far on a gold lands you on ledge i (rules.js leapFor)
  const models = [];
  let foxM = null;
  const ledges = new Map();
  const log = []; // for tests: every time a ghost came to rest in view
  const ledge = (i) => { if (!ledges.has(i)) { ledges.set(i, ledgeOf(i)); if (ledges.size > 8) ledges.delete(ledges.keys().next().value); } return ledges.get(i); };
  const leapOf = (i) => { if (!leaps.has(i)) { leaps.set(i, leapFor(ledge(i))); if (leaps.size > 8) leaps.delete(leaps.keys().next().value); } return leaps.get(i); };
  const fresh = (a, b) => a.i > b.i || (a.i === b.i && a.seq > b.seq); // a is a newer go than b
  function hide() {
    for (const m of models) if (m) { m.shown = false; m.alpha = 0; m.bird.root.visible = false; m.tag.visible = false; }
    if (foxM) foxM.fox.root.visible = false;
  }
  function drop(m) { m.bird.dispose(); m.tag.removeFromParent(); m.tag.material.map.dispose(); m.tag.material.dispose(); for (const q of m.mats) q.dispose(); }
  function dispose() {
    for (const m of models.splice(0)) if (m) drop(m);
    if (foxM) { foxM.fox.root.removeFromParent(); foxM.fox.root.traverse((o) => o.geometry?.dispose()); for (const q of foxM.mats) q.dispose(); foxM = null; }
  }
  function model(k) {
    const want = game.birds[k] ?? 'hen', name = game.names[k] ?? '';
    if (models[k] && (models[k].id !== want || models[k].name !== name)) { drop(models[k]); models[k] = null; }
    if (!models[k]) { const m = models[k] = ghostModel(want, name, game.colors[k]); scene.add(m.bird.root, m.tag); m.bird.root.visible = m.tag.visible = false; }
    return models[k];
  }
  /** A computer bird's go on ledge i (botGhost), once per ledge; one it hasn't been dealt yet is asked again as it is. */
  function botG(k, i) {
    const plan = game.plans[k];
    if (!plan) return null;
    const key = i < plan.ledges.length ? `${k}/${i}` : `${k}/${i}/${plan.ledges.length}/${plan.out ? 1 : 0}`;
    if (!bots.has(key)) { bots.set(key, botGhost(plan, i, ledge(i), game.seed)); if (bots.size > 48) bots.delete(bots.keys().next().value); }
    return bots.get(key);
  }
  const built = (q) => (q.go ??= q.n == null ? makeGo(ledge(q.i), q.from) : letGoAt(makeGo(ledge(q.i), q.from), q.n, q.end, q.how, q.cm));
  /** The go to show for bird k on ledge i, and how far into it they are (ticks), or null. */
  function goOf(k, v) {
    if (game.bots.has(k)) { const g = botG(k, v.i); return g && { go: g.go, e: (v.vt - g.at) * TPS, key: `b${v.i}` }; }
    const q = live[k];
    if (!q || q.i !== v.i) return null;
    return { go: built(q), e: (v.now - q.t0) * TICKS_PER_MS, cancel: q.cancel, key: `${q.i}.${q.seq}` };
  }
  /** Where the edge of ledge j is now: yours as it moves, the next one's as drawn, or where it starts. */
  const edgeOf = (v, j) => (j === v.i ? v.edge : j === v.i + 1 && v.next ? v.next.ledge.edge : ledge(j).edge0);
  /**
   * What bird k is doing now, wherever it is: { kind: 'go', j, film, how, key } on ledge j, 'stand' at s on ledge j,
   * 'hop' from ledge j to the next (k of the way, gold: a leap, s0: where it stood, far: where it lands), 'launch' off j to a
   * ride, 'glide' down onto ledge j off one, 'away' on a ride. null: nothing to show.
   */
  function stateOf(k, v) {
    if (game.bots.has(k)) {
      const plan = game.plans[k];
      if (!plan) return null;
      let j = 0;
      while (j < plan.ledges.length && plan.ledges[j].t <= v.vt) j++;
      const on = (i) => {
        const g = botG(k, i);
        if (!g) return { kind: 'stand', j: i, s: 0 };
        const f = filmAt(g.go, (v.vt - g.at) * TPS, edgeOf(v, i)), film = { kind: 'go', j: i, film: f, how: g.how, key: `b${i}` };
        if (f.phase !== 'rest' || (g.how !== 'p' && g.how !== 's')) return film;
        const a = botAfter(i, v.vt, v.vt - f.since, plan.ledges[i]?.t, settleFor(g.how, g.cm));
        return a ? then(a, i, f.s, false) : film;
      };
      if (j > 0) { const was = on(j - 1); if (was.kind !== 'stand' || was.j !== j) return was; } // still hopping over
      return on(j);
    }
    const q = live[k];
    if (!q) return { kind: 'stand', j: 0, s: 0 }; // lined up at the start
    if (q.cancel) return { kind: 'stand', j: q.i, s: q.from }; // a tap or a bonk: back where it started
    const f = filmAt(built(q), (v.now - q.t0) * TICKS_PER_MS, edgeOf(v, q.i)), how = q.go.how;
    if (f.phase === 'rest' && (how === 'p' || how === 's')) {
      const a = afterGo(q.i, f.since, settleFor(how, q.cm), how === 'p' ? LEAP : HOP);
      if (a) return then(a, q.i, f.s, how === 'p');
    }
    if (v.retry && !v.out[k] && (f.phase === 'fall' || f.phase === 'caught') && f.since > 1.4) return { kind: 'stand', j: q.i, s: q.from, back: true }; // a Rush race: a miss, and another go
    return { kind: 'go', j: q.i, film: f, how, key: `${q.i}.${q.seq}` };
  }
  function then(a, i, s0, gold) {
    if (a.kind === 'stand') return { kind: 'stand', j: i + 1, s: gold ? leapOf(i + 1) : 0 };
    if (a.kind === 'glide') return { kind: 'glide', j: i + 1, k: a.k };
    return { ...a, j: i, s0, gold, far: a.kind === 'hop' && gold ? leapOf(i + 1) : 0 };
  }
  /** Ledge j as it is drawn on your screen: yours, or the next one if it is right there (not a world away). */
  const drawn = (v, j) => (j === v.i ? v.cur : j === v.i + 1 && v.next && (v.i + 1) % WORLD !== 0 ? v.next : null);
  const toes = (c, s) => ({ x: c.x + s - 0.2 * SIZE, y: c.y + c.height(s), rz: 0 });
  /** Where to draw a state, how it looks, and how see-through: { x, y, rz, pose, speed, alpha } or null. */
  function place(k, st, v) {
    if (!st || st.kind === 'away') return null;
    const fog = (c, s) => (c === v.cur ? v.fogged : c.fogged && !!c.ledge.fog) && s > c.ledge.cliff - 0.8; // fog keeps the plank to itself until you let go
    if (st.kind === 'go') {
      const c = drawn(v, st.j), f = st.film;
      if (!c || f.phase === 'wait' && f.since > 30) return null;
      const p = placeBird(f, c, SIZE);
      let alpha = f.hide ? 0 : f.phase === 'fall' ? ALPHA * (1 - smooth(f.since / 0.8)) : f.phase === 'caught' ? ALPHA * (1 - smooth((f.since - 0.5) / 0.45)) : ALPHA;
      if (v.out[k] && !['run', 'skid', 'fall', 'caught', 'midair', 'totter'].includes(f.phase)) alpha = Math.min(alpha, ALPHA * (1 - smooth(f.since / 0.4)));
      if (fog(c, f.s)) alpha = 0;
      return { ...p, pose: poseOf(f, st.how), speed: f.v, alpha, c };
    }
    if (st.kind === 'stand') {
      const c = drawn(v, st.j);
      return c && !v.out[k] ? { ...toes(c, st.s), pose: 'idle', speed: 0, alpha: ALPHA, c } : null;
    }
    if (st.kind === 'hop') {
      const c0 = drawn(v, st.j), c1 = drawn(v, st.j + 1), k01 = st.k;
      if (!c0 && !c1) return null;
      const p0 = c0 ? toes(c0, st.s0) : { x: c1.x - GAP + BACK - 0.4 - 0.2 * SIZE, y: c1.y - RISE[(st.j + 1) % RISE.length] }; // in from the ledge behind yours
      const p1 = c1 ? toes(c1, st.far) : { x: c0.x + c0.end + (c0.ledge.slide?.amp ?? 0) + GAP - BACK + st.far - 0.2 * SIZE, y: c0.y + RISE[(st.j + 1) % RISE.length] }; // on past yours
      const h = st.gold ? 3.2 : 1.9;
      return {
        x: lerp(p0.x, p1.x, k01), y: lerp(p0.y, p1.y, k01) + Math.sin(k01 * Math.PI) * h,
        rz: st.gold ? -Math.PI * 2 * smooth(clamp01((k01 - 0.15) / 0.7)) : (0.5 - k01) * 0.5,
        pose: 'air', speed: 0, alpha: ALPHA * (c1 ? 1 : 1 - smooth((k01 - 0.35) / 0.5)) * (c0 ? 1 : smooth(k01 / 0.3)), c: c1 ?? c0,
      };
    }
    if (st.kind === 'launch') { // up and away, to the ride
      const c = drawn(v, st.j);
      if (!c) return null;
      const p = toes(c, st.s0), q = st.k;
      return { x: p.x + 7 * q, y: p.y + Math.sin(q * Math.PI * 0.6) * 4.5, rz: -q * 3, pose: 'air', speed: 0, alpha: ALPHA * (1 - smooth((q - 0.3) / 0.7)), c };
    }
    if (st.kind === 'glide') { // down off the ride, onto the first ledge of the new world
      const c = drawn(v, st.j);
      if (!c) return null;
      const p = toes(c, 0), q = smooth(st.k);
      return { x: lerp(p.x - 4.5, p.x, q), y: lerp(p.y + 6, p.y, q) + Math.sin(q * Math.PI) * 0.8, rz: (1 - q) * 0.4, pose: 'air', speed: 0, alpha: ALPHA * smooth(st.k / 0.35), c };
    }
    return null;
  }
  return {
    log,
    start(g) { game = g; live.length = past.length = log.length = 0; bots.clear(); leaps.clear(); ledges.clear(); hide(); },
    stop() { game = null; hide(); },
    dispose,
    hide,
    /** Which ledge a person is on, from their last go. */
    ledgeOf: (k) => live[k]?.i ?? null,
    /** Bird k's go on ledge v.i and how far into it they are, for watching them as the full bird (spectate.js). v: { i, now, vt }. */
    goFor: (k, v) => (game && k !== game.me ? goOf(k, v) : null),
    /**
     * Bird k's go on ledge v.i as it was at v.now (ms) or, for a computer bird, v.vt: a moment behind live, for the
     * spectator's feed. A person's latest go on that ledge that had begun by then (a retry after a miss is a new one).
     */
    goThen(k, v) {
      if (!game || k === game.me) return null;
      if (game.bots.has(k)) return goOf(k, v);
      const q = (past[k] ?? []).filter((p) => p.i === v.i && p.t0 <= v.now).at(-1);
      if (!q) return null;
      return { go: built(q), e: (v.now - q.t0) * TICKS_PER_MS, cancel: q.cancel && q.cancel <= v.now ? q.cancel : 0, key: `${q.i}.${q.seq}` };
    },
    /** Seconds from v.now (or v.vt) until bird k presses on ledge i, if that is known yet (negative: it already has). */
    pressIn(k, i, v) {
      if (!game || k === game.me) return null;
      if (game.bots.has(k)) { const at = botG(k, i)?.at; return at == null ? null : at - v.vt; }
      const q = (past[k] ?? []).find((p) => p.i === i);
      return q ? (q.t0 - v.now) / 1000 : null;
    },
    /**
     * A go from another phone, already checked for shape. True if it was new. yh: holding (i, seq, from). yl: let go
     * (i, seq, n, end, how, cm). yf: it ended elsewhere after all (i, seq, end, how, cm). yc: never mind (i, seq).
     */
    hear(kind, x, k, now = performance.now()) {
      if (!game || game.bots.has(k) || k === game.me) return false;
      const [i, seq] = x, q = live[k], m = models[k];
      if (kind === 'yh') {
        if (q && !fresh({ i, seq }, q)) return false;
        live[k] = { i, seq, from: x[2], t0: now, n: null, end: null, how: null, cm: null, go: null, cancel: 0 };
        keep(k);
      } else if (kind === 'yl') {
        const [, , n, end, how, cm] = x;
        if (q && fresh(q, { i, seq })) return false;
        if (!q || fresh({ i, seq }, q)) { live[k] = { i, seq, from: 0, t0: now - Math.max(0, n) / TICKS_PER_MS, n: null, end: null, how: null, cm: null, go: null, cancel: 0 }; keep(k); } // their press never came
        const p = live[k];
        if (p.n != null) return false; // twice
        Object.assign(p, { n, end, how, cm });
        if (p.go) letGoAt(p.go, n, end, how, cm);
      } else if (kind === 'yf') {
        if (!q || q.i !== i || q.seq !== seq || q.n == null) return false;
        const [, , end, how, cm] = x;
        Object.assign(q, { end, how, cm });
        q.go = null; // rebuilt next frame, on the same clock
      } else if (kind === 'yc') {
        if (!q || q.i !== i || q.seq !== seq) return false;
        q.cancel = now;
      } else return false;
      if (m) m.jolt = true; // a new word may move it: ease there, never jump
      return true;
    },
    /**
     * Every frame of your run. v: { i: your ledge, cur: it as drawn, next: the next one as drawn (or null), now: ms,
     * vt: the room's clock for computer birds, edge: where your edge is now, fogged, dark (0..1), out: who is out,
     * retry: a miss is another go (a Rush race), time, dt }.
     */
    frame(v) {
      if (!game) { hide(); return 0; }
      let shown = 0, j = 0, chomp = null;
      for (let k = 0; k < game.n; k++) {
        if (k === game.me) continue;
        const lane = LANES[Math.min(LANES.length - 1, j++)], st = stateOf(k, v), at = place(k, st, v);
        if (!at && !models[k]) continue;
        const m = model(k), want = at ? at.alpha * (1 - v.dark) : 0; // lights out: you only see what is around you
        m.kind = st?.kind ?? ''; m.air = st?.film?.air ?? ''; m.phase = st?.film?.phase ?? ''; m.k = st?.k ?? null; m.h = st?.film?.h ?? 0; m.j = st?.j ?? null;
        if (st?.kind === 'go' && st.film.phase === 'rest' && m.rested !== st.key && want > 0.05) { m.rested = st.key; log.push({ k, i: st.j, how: st.how, cm: +((edgeOf(v, st.j) - st.film.s) * CM_PER_UNIT).toFixed(3), s: st.film.s }); }
        m.alpha = want > m.alpha ? damp(m.alpha, want, 9, v.dt) : want; // fades in, but goes as soon as it should
        if (m.alpha < 0.01 || !at) { m.bird.root.visible = m.tag.visible = false; m.shown = false; continue; }
        const falling = st.kind === 'go' && (st.film.phase === 'fall' || st.film.phase === 'midair');
        if (!m.shown) { m.ox = m.oy = 0; m.jolt = false; } // it fades in where it is
        else if (m.jolt || (!falling && Math.hypot(m.x - m.ox - at.x, m.y - m.oy - at.y) > Math.max(1.2, 30 * v.dt))) { m.ox = m.x - at.x; m.oy = m.y - at.y; m.jolt = false; } // a new word moved it: ease there, never jump
        const e = Math.exp(-8 * v.dt);
        m.ox *= e; m.oy *= e;
        m.x = at.x + m.ox; m.y = at.y + m.oy; m.shown = true;
        const b = m.bird;
        b.root.visible = m.tag.visible = true;
        b.root.position.set(m.x, m.y, lane);
        b.root.rotation.set(0, 0, at.rz);
        b.update(v.dt, v.time, at.pose, at.speed);
        for (const q of m.mats) q.opacity = q.userData.base * m.alpha;
        m.tag.material.opacity = Math.min(1, m.alpha * 2.2);
        m.tag.position.set(m.x + 0.25, Math.max(m.y, at.c.y) + 1.85 + j * 0.2, lane); // above your own bird's head, so it can't hide the name
        if (st.kind === 'go' && st.film.phase === 'caught' && !chomp) chomp = { f: st.film, c: at.c, lane, alpha: m.alpha };
        shown++;
      }
      // The fox that got one of them: a pounce from behind, then pleased with itself, as see-through as they are.
      if (chomp) {
        foxM ??= (() => { const q = ghostFox(); scene.add(q.fox.root); return q; })();
        const { f, c, lane, alpha } = chomp, t = f.since, r = foxM.fox.root, k = clamp01(t / CHOMP), s = lerp(f.s - 2.2, f.s - 0.4, smooth(k));
        r.visible = true;
        r.position.set(c.x + s - 0.35, c.y + c.height(Math.max(BACK, s)) + Math.sin(k * Math.PI) * 0.9, lane - 0.05);
        r.rotation.set(0, 0, 0);
        foxM.fox.update(v.dt, v.time, t < CHOMP ? 'leap' : 'smug', 6);
        for (const q of foxM.mats) q.opacity = q.userData.base * alpha;
      } else if (foxM) foxM.fox.root.visible = false;
      return shown;
    },
    /** Bird k's ghost, if it is in view now (for a reaction over its head). */
    rootOf: (k) => (models[k]?.shown ? models[k].bird.root : null),
    /** For tests: what each ghost is doing now. */
    peek() { return models.map((m, k) => (m ? { k, shown: m.shown, alpha: m.alpha, x: m.x, y: m.y, kind: m.kind, air: m.air, phase: m.phase, p: m.k, j: m.j, h: +(m.h ?? 0).toFixed(2), scale: +m.bird.root.scale.y.toFixed(3), live: live[k] ? { i: live[k].i, seq: live[k].seq, n: live[k].n, how: live[k].how, cm: live[k].cm } : null } : null)); },
  };
}
