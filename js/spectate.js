// Spectating, online: once you are out of an Endless game (or any race on the Endless engine), you watch the rest live,
// one bird at a time, as the full bird on its own ledge. Nothing new has to travel for that: every phone builds the same
// ledges from the seed, a person's goes already arrive as press and let-go (ghosts.js), and computer birds run from the
// seed (pack.js). It is only drawn: it never changes anybody's run, result or the table.
// The top half is sums only (tested in node); makeSpectator() below draws.
import { makeBird, makeFox } from './birds.js';
import { goAt } from './ghosts.js';
import { LOOP_R } from './physics.js';
import { GAP, BACK, WORLD } from './world.js';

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
  if (at.phase === 'skid') return 'skid';
  if (at.phase === 'fall' || (at.phase === 'rest' && how === 'c')) return 'panic';
  if (at.phase === 'rest' && how === 'p') return 'cheer';
  return 'idle';
}

/* ---------- what you see ---------- */

const HOP = 0.75; // seconds to hop on to their next ledge
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
const RISE = [0.5, -0.45, 0.25, -0.6, 0.7, 0, -0.3]; // the same steps up and down as the game's own ledges

/**
 * The view: their ledge, their bird and a fox, far away from your own ledges so nothing of yours is in the shot.
 * o: { scene, build(i) → a built ledge (world.js), at() → { x, y } where to put the first one }.
 * frame(v): v = { k, bird, i, got: { go, e, cancel } | null, out, dt, time }. Returns what the camera needs.
 */
export function makeSpectator(o) {
  let view = null; // { k, i, led, old, bird, fox, hop, x, y, foxS, how }
  function drop() {
    if (!view) return;
    view.led?.dispose();
    view.old?.dispose();
    view.bird.dispose();
    view.fox.root.removeFromParent();
    view.fox.root.traverse((q) => q.geometry?.dispose());
    view = null;
  }
  function fresh(i) {
    const led = o.build(i), at = o.at();
    led.fogged = false; // a spectator sees the whole plank
    led.place(at.x, at.y);
    o.scene.add(led.group);
    return led;
  }
  function begin(k, id, i) {
    drop();
    const bird = makeBird(id), fox = makeFox();
    o.scene.add(bird.root, fox.root);
    view = { k, id, i, led: fresh(i), old: null, bird, fox, hop: null, x: 0, y: 0, foxS: -2.4, how: null, cut: true };
  }
  /** On to their next ledge: it is built after this one, and the bird hops over. */
  function onward(i) {
    const was = view.led, next = o.build(i);
    next.fogged = false;
    const brink = was.x + was.end + (was.ledge.slide?.amp ?? 0), world = Math.floor(i / WORLD) !== Math.floor(view.i / WORLD);
    next.place(brink + GAP - BACK + (world ? 3 : 0), was.y + RISE[i % RISE.length]);
    o.scene.add(next.group);
    view.old?.dispose();
    view.old = was;
    view.led = next;
    view.hop = { t: 0, x0: view.x, y0: view.y, x1: next.x - 0.2, y1: next.y, world };
    view.i = i;
    view.foxS = -2.4;
    return world;
  }
  return {
    get on() { return !!view; },
    get k() { return view?.k ?? -1; },
    get i() { return view?.i ?? -1; },
    get biome() { return view?.led.biome ?? null; },
    /** Who is drawn, and where: for the cheers over their head. */
    get root() { return view?.bird.root ?? null; },
    stop: drop,
    frame(v) {
      let cut = false, world = false;
      if (!view || view.k !== v.k || view.id !== v.bird) { begin(v.k, v.bird, v.i); cut = true; }
      else if (v.i > view.i && v.i - view.i <= 2 && !view.hop) world = onward(v.i);
      else if (v.i !== view.i && !view.hop) { begin(v.k, v.bird, v.i); cut = true; }
      const c = view.led, L = c.ledge, b = view.bird, f = view.fox;
      c.update(v.dt, v.time);
      view.old?.update(v.dt, v.time);
      let x, y, pose, phase, spd = 0, rot = 0;
      const got = v.got, at = got ? goAt(got.go, got.e, L.edge) : null, how = got?.go.how ?? null;
      if (view.hop) {
        const h = view.hop;
        h.t += v.dt / HOP;
        const k = smooth(Math.min(1, h.t));
        x = lerp(h.x0, h.x1, k); y = lerp(h.y0, h.y1, k) + Math.sin(Math.min(1, h.t) * Math.PI) * (h.world ? 2.4 : 1.3);
        pose = 'air'; phase = 'hop';
        if (h.t >= 1) { view.hop = null; view.old?.dispose(); view.old = null; }
      } else {
        const s = at ? at.s : 0, loop = at && at.arc > 0 && L.loop, a = loop ? at.arc / LOOP_R : 0;
        x = c.x + s - 0.2; y = c.y + c.height(s) + (at?.h ?? 0);
        if (loop) { x = c.x + L.loop.at + LOOP_R * Math.sin(a) - 0.2 * Math.cos(a); y = c.y + LOOP_R * (1 - Math.cos(a)); rot = a; }
        if (at?.phase === 'fall') { const t = Math.min(at.since, 1.4); x += t * 1.6; y -= 12 * t * t; rot = -Math.min(1.2, at.since * 3); }
        pose = poseOf(at, how); phase = at?.phase ?? 'wait'; spd = at?.v ?? 0;
      }
      // Ease to a new word from their phone instead of jumping (a late let-go, a rescue).
      if (cut) { view.x = x; view.y = y; } else { view.x = damp(view.x, x, phase === 'hop' ? 60 : 30, v.dt); view.y = damp(view.y, y, phase === 'hop' ? 60 : 30, v.dt); }
      b.root.position.set(view.x, view.y, 0);
      b.root.rotation.set(0, 0, rot);
      b.root.visible = true;
      b.update(v.dt, v.time, pose, spd);
      // The fox: asleep at the back, after them as they run, and smug if it gets them.
      let fp = 'sleep', want = -2.4;
      if (phase === 'run' || phase === 'skid') { fp = 'prowl'; want = -1.6; }
      if (phase === 'rest' && how === 'c') { fp = at.since > 0.5 ? 'smug' : 'run'; want = (at?.s ?? 0) - 0.9; }
      view.foxS = damp(view.foxS, want, fp === 'run' ? 9 : 2.5, v.dt);
      f.root.visible = phase !== 'hop';
      f.root.position.set(c.x + view.foxS - 0.35, c.y + c.height(Math.max(0, view.foxS)), 0);
      f.update(v.dt, v.time, fp, fp === 'run' ? 6 : 0);
      const ahead = phase === 'run' ? 3.6 : phase === 'skid' ? 1.8 : phase === 'rest' ? 1.1 : phase === 'fall' ? 0.6 : phase === 'hop' ? 1.5 : 2.6;
      const z = phase === 'rest' ? 0.8 : phase === 'skid' ? 0.86 : 1.05;
      return { x: view.x, y: view.y, ground: c.y, edgeX: c.x + L.edge, phase, ahead, z, cut, world, how, at };
    },
  };
}

/** The bar while you watch: ‹ who you are watching › and Leave. Built once, by main.js. */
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
  document.body.append(el, leaveBtn);
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  el.querySelector('.sp-prev').addEventListener('click', stop(prev));
  el.querySelector('.sp-next').addEventListener('click', stop(next));
  leaveBtn.addEventListener('click', stop(leave));
  let said = '';
  return {
    el,
    /** name, colour, a line under it ("12 jumps · ★3"), and whether there is anybody else to switch to. */
    paint(name, color, line, many) {
      const key = `${name}|${color}|${line}|${many}`;
      if (key === said) return;
      said = key;
      el.style.setProperty('--p', color);
      el.querySelector('b').textContent = name;
      el.querySelector('span').textContent = line;
      for (const b of el.querySelectorAll('button')) b.disabled = !many;
    },
  };
}
