// Ghosts, in Endless online: everybody else in the room runs on your ledge as a see-through bird, live, while they are on
// the same ledge as you. People send only when they press and let go (and where they came to rest); every phone builds the
// same ledge from the seed, so the run in between comes from physics.js. Computer birds send nothing: their goes are worked
// out from the room's seed and the run botRun already decided, the same on every phone. A ghost is only drawn: it never
// touches your ledge, your run, your score or the fox.
import { THREE } from './gfx.js';
import { makeBird } from './birds.js';
import { runPath, skidPath, ticksToReach, flightHeight, springHeight, CM_PER_UNIT, LOOP_R, TICKS_PER_MS } from './physics.js';
import { makeRng, hashString } from './rng.js';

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
const REST = 1.3, FADE = 0.45; // seconds a ghost stands where it stopped, then fades
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));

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

/**
 * The ghosts on this phone. start: a new game. hear: a go from another phone (k: whose). frame: draw them, every frame
 * of your run. ledgeOf(i): a fresh copy of ledge i, never the one you are playing on.
 */
export function makeGhosts({ scene, ledgeOf }) {
  let game = null; // { n, me, names, colors, birds, bots, plans, seed }
  const live = []; // people: their latest go, { i, seq, from, t0, n, end, how, cm, go, cancel }
  const past = []; // people: their last few goes, oldest first (the same objects as live), for watching a moment behind live (spectate.js)
  const presses = new Map(); // computer birds: when they press on a ledge, for the spectator's feed
  const keep = (k) => { (past[k] ??= []).push(live[k]); if (past[k].length > 8) past[k].shift(); };
  const botGo = []; // computer birds: their go on the ledge you are on
  const models = [];
  const ledges = new Map();
  const log = []; // for tests: every time a ghost came to rest in view
  const ledge = (i) => { if (!ledges.has(i)) { ledges.set(i, ledgeOf(i)); if (ledges.size > 6) ledges.delete(ledges.keys().next().value); } return ledges.get(i); };
  const fresh = (a, b) => a.i > b.i || (a.i === b.i && a.seq > b.seq); // a is a newer go than b
  function hide() { for (const m of models) if (m) { m.shown = false; m.alpha = 0; m.bird.root.visible = false; m.tag.visible = false; } }
  function dispose() {
    for (const m of models.splice(0)) if (m) { m.bird.dispose(); m.tag.removeFromParent(); m.tag.material.map.dispose(); m.tag.material.dispose(); for (const q of m.mats) q.dispose(); }
  }
  function model(k) {
    const want = game.birds[k] ?? 'hen', name = game.names[k] ?? '';
    if (models[k] && (models[k].id !== want || models[k].name !== name)) { const m = models[k]; m.bird.dispose(); m.tag.removeFromParent(); m.tag.material.map.dispose(); m.tag.material.dispose(); for (const q of m.mats) q.dispose(); models[k] = null; }
    if (!models[k]) { const m = models[k] = ghostModel(want, name, game.colors[k]); scene.add(m.bird.root, m.tag); m.bird.root.visible = m.tag.visible = false; }
    return models[k];
  }
  /** The go to show for bird k on ledge i, and how far into it they are (ticks), or null. */
  function goOf(k, v) {
    if (game.bots.has(k)) {
      const b = botGo[k], plan = game.plans[k], dealt = plan ? plan.ledges.length + (plan.out ? 1 : 0) : 0; // the host deals its ledges as it goes
      if (!b || b.i !== v.i || (!b.g && b.dealt !== dealt)) botGo[k] = { i: v.i, dealt, g: plan ? botGhost(plan, v.i, ledge(v.i), game.seed) : null };
      const g = botGo[k].g;
      return g && { go: g.go, e: (v.vt - g.at) * TPS, key: `b${v.i}` };
    }
    const q = live[k];
    if (!q || q.i !== v.i) return null;
    q.go ??= q.n == null ? makeGo(ledge(q.i), q.from) : letGoAt(makeGo(ledge(q.i), q.from), q.n, q.end, q.how, q.cm);
    return { go: q.go, e: (v.now - q.t0) * TICKS_PER_MS, cancel: q.cancel, key: `${q.i}.${q.seq}` };
  }
  return {
    log,
    start(g) { game = g; live.length = past.length = botGo.length = log.length = 0; presses.clear(); ledges.clear(); hide(); },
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
      q.go ??= q.n == null ? makeGo(ledge(q.i), q.from) : letGoAt(makeGo(ledge(q.i), q.from), q.n, q.end, q.how, q.cm);
      return { go: q.go, e: (v.now - q.t0) * TICKS_PER_MS, cancel: q.cancel && q.cancel <= v.now ? q.cancel : 0, key: `${q.i}.${q.seq}` };
    },
    /** Seconds from v.now (or v.vt) until bird k presses on ledge i, if that is known yet (negative: it already has). */
    pressIn(k, i, v) {
      if (!game || k === game.me) return null;
      if (game.bots.has(k)) { // worked out once per ledge dealt: a go's run is a few thousand ticks
        const plan = game.plans[k], key = `${k}/${i}/${plan?.ledges.length}/${plan?.out ? 1 : 0}`;
        if (!presses.has(key)) { presses.set(key, plan ? botGhost(plan, i, ledge(i), game.seed)?.at ?? null : null); if (presses.size > 24) presses.delete(presses.keys().next().value); }
        const at = presses.get(key);
        return at == null ? null : at - v.vt;
      }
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
     * Every frame of your run. v: { i: your ledge, cur: it as drawn, now: ms, vt: the room's clock for computer birds,
     * edge: where your edge is now, fogged, dark (0..1), out: who is out, time, dt }.
     */
    frame(v) {
      if (!game) { hide(); return 0; }
      let shown = 0, j = 0;
      for (let k = 0; k < game.n; k++) {
        if (k === game.me) continue;
        const lane = LANES[Math.min(LANES.length - 1, j++)], got = goOf(k, v);
        if (!got && !models[k]) continue;
        const m = model(k);
        let want = 0, at = null;
        if (got) {
          at = goAt(got.go, got.e, v.edge);
          const how = got.go.how;
          want = at.phase === 'wait' ? (at.since < 0.6 ? ALPHA : 0)
            : at.phase === 'rest' ? ALPHA * (1 - smooth((at.since - (how === 'c' ? 0.35 : REST)) / FADE))
              : at.phase === 'fall' ? ALPHA * (1 - smooth(at.since / 0.8)) : ALPHA;
          if (got.cancel) want *= 1 - smooth((v.now - got.cancel) / 300);
          if (v.out[k] && at.phase !== 'run' && at.phase !== 'skid') want = Math.min(want, ALPHA * (1 - smooth(at.since / 0.4)));
          if (v.fogged && at.s > got.go.ledge.cliff - 0.8) want = 0; // fog keeps the plank to itself until you let go
          want *= 1 - v.dark; // lights out: you only see what is around you
          if (at.phase === 'rest' && m.rested !== got.key && want > 0.05) { m.rested = got.key; log.push({ k, i: v.i, how, cm: +((v.edge - at.s) * CM_PER_UNIT).toFixed(3), s: at.s }); }
        }
        m.alpha = want > m.alpha ? damp(m.alpha, want, 9, v.dt) : want; // fades in, but goes as soon as it should
        if (m.alpha < 0.01 || !at) { m.bird.root.visible = m.tag.visible = false; m.shown = false; continue; }
        // Where: the same toes-at-s as your own bird. Falling: on over the edge and down.
        const L = got.go.ledge, c = v.cur, loop = at.arc > 0 && L.loop, a = loop ? at.arc / LOOP_R : 0;
        let x = c.x + at.s - 0.2 * SIZE, y = c.y + c.height(at.s) + at.h;
        if (loop) { x = c.x + L.loop.at + LOOP_R * Math.sin(a) - 0.2 * SIZE * Math.cos(a); y = c.y + LOOP_R * (1 - Math.cos(a)); }
        if (at.phase === 'fall') { const t = Math.min(at.since, 1); x += t * 1.6; y -= 12 * t * t; }
        if (!m.shown) { m.ox = m.oy = 0; m.jolt = false; } // it fades in where it is
        else if (m.jolt) { m.ox = m.x - x; m.oy = m.y - y; m.jolt = false; }
        const e = Math.exp(-8 * v.dt);
        m.ox *= e; m.oy *= e;
        m.x = x + m.ox; m.y = y + m.oy; m.shown = true;
        const b = m.bird;
        b.root.visible = m.tag.visible = true;
        b.root.position.set(m.x, m.y, lane);
        b.root.rotation.set(0, 0, loop ? a : at.phase === 'fall' ? -Math.min(1.2, at.since * 3) : 0);
        b.update(v.dt, v.time, at.phase === 'run' ? (at.h > 0.05 ? 'air' : 'run') : at.phase === 'skid' ? 'skid' : at.phase === 'fall' || (at.phase === 'rest' && got.go.how === 'c') ? 'panic' : at.phase === 'rest' && got.go.how === 'p' ? 'cheer' : 'idle', at.v);
        for (const q of m.mats) q.opacity = q.userData.base * m.alpha;
        m.tag.material.opacity = Math.min(1, m.alpha * 2.2);
        m.tag.position.set(m.x + 0.25, m.y + 1.85 + j * 0.2, lane); // above your own bird's head, so it can't hide the name
        shown++;
      }
      return shown;
    },
    /** Bird k's ghost, if it is in view now (for a reaction over its head). */
    rootOf: (k) => (models[k]?.shown ? models[k].bird.root : null),
    /** For tests: what each ghost is doing now. */
    peek() { return models.map((m, k) => (m ? { k, shown: m.shown, alpha: m.alpha, x: m.x, live: live[k] ? { i: live[k].i, seq: live[k].seq, n: live[k].n, how: live[k].how, cm: live[k].cm } : null } : null)); },
  };
}
