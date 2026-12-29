// Courses for Close Call: the built-in ones, the ones people build, and the links that carry them.
// No graphics here, so the tests use it too.
import { runPath, stopPoint, ticksToReach, targetSpeed, TICKS_PER_MS } from './physics.js';

/** What a course can be built from. `w` is how much lane it takes. `once`: a course has room for one. */
export const TILES = {
  g: { name: 'Grass', color: '#7ed13f', w: 2 },
  w: { name: 'Water', color: '#3fa8f0', w: 2.5 },
  i: { name: 'Ice', color: '#c9f3ff', w: 2.5 },
  m: { name: 'Mud', color: '#8d5732', w: 1.5 },
  h: { name: 'Hill', color: '#4fa52a', w: 5 },
  d: { name: 'Dip', color: '#3a8a3f', w: 5 },
  f: { name: 'Belt', color: '#59607c', w: 2.5, once: true },
  b: { name: 'Back belt', color: '#e0524a', w: 2.5, once: true, group: 'f' },
  z: { name: 'Boost', color: '#27d3ff', w: 2, once: true },
  c: { name: 'Crates', color: '#d4954c', w: 2, once: true },
  p: { name: 'Portal', color: '#9a6bff', w: 3.5, once: true },
  o: { name: 'Loop', color: '#ff3d6e', w: 4, once: true },
  t: { name: 'Bouncer', color: '#ff7fd0', w: 3, once: true },
  k: { name: 'Chilli', color: '#ff5a1f', w: 1, once: true },
  a: { name: 'Mega', color: '#ff8a90', w: 1, once: true },
  r: { name: 'Barrel', color: '#d68c48', w: 2, once: true }, // these two and the last two planks need a newer game (protocol 7)
  q: { name: 'Net', color: '#ff3d9a', w: 3.5, once: true, group: 't' },
};
export const WORLDS = ['Meadow', 'Canyon', 'High Seas', 'Blossom', 'Snowline', 'Midnight', 'Ember'];
export const PLANKS = { n: 'Normal plank', s: 'Short plank', l: 'Long plank', h: 'Broken plank', e: 'Rubber band', v: 'Sliding plank', p: 'Wormhole', y: 'Haystack' };
/** Made of something only a newer game can build: older phones can't play it online. */
export const needsNew = (c) => /[rq]/.test(c.tiles) || c.plank === 'p' || c.plank === 'y';
export const SPEEDS = ['Slow', 'Normal', 'Fast'];
export const WEATHER = ['No wind', 'Wind behind', 'Wind ahead', 'Lights out'];
export const MAX_TILES = 7, MAX_LENGTH = 23;
const PLANK = Object.keys(PLANKS);

const make = (id, name, world, tiles, o = {}) => { const c = { id, name, world, tiles, plank: 'n', speed: 1, weather: 0, ...o }; if (needsNew(c)) c.v7 = true; return c; };
/** Chapters of the picker, in the order they are shown. `need`: stars it takes to open one. */
export const PACKS = [
  { id: 'start', name: 'Learner Lane', line: 'One new trick at a time', need: 0 },
  { id: 'classic', name: 'Farm Classics', line: 'The originals', need: 0 },
  { id: 'mix', name: 'Mix-Ups', line: 'Two tricks at once', need: 10 },
  { id: 'farm', name: 'Barnyard', line: 'Hay, barrels and wormholes', need: 20 },
  { id: 'dare', name: 'Daredevil', line: 'Smaller windows, nerves of steel', need: 28 },
  { id: 'expert', name: 'Expert Coop', line: 'For roosters who fear nothing', need: 55 },
];

// Progress is saved by what a course is made of (courseKey), so changing a course that is out forgets its stars.
const classic = (...a) => ({ ...make(...a), pack: 'classic' });
const added = (pack) => (id, name, world, tiles, o) => ({ ...make(id, name, world, tiles, o), pack, added: true });
const start = added('start'), mix = added('mix'), dare = added('dare'), expert = added('expert'), farm = added('farm');
export const COURSES = [
  classic('first', 'First Steps', 0, 'g'),
  classic('pond', 'Duck Pond', 3, 'gw'),
  classic('rink', 'The Rink', 4, 'ggi'),
  classic('mud', 'Mud Bath', 0, 'gwm', { speed: 2 }),
  classic('band', 'Snapback', 1, 'gg', { plank: 'e' }),
  classic('hills', 'Up and Over', 3, 'hg', { weather: 1 }),
  classic('works', 'The Works', 1, 'gzf'),
  classic('loop', 'Loop the Coop', 2, 'go', { speed: 2 }),
  classic('hole', 'Mind the Gap', 6, 'gwg', { plank: 'h' }),
  classic('night', 'Lights Out', 5, 'ggw', { weather: 3 }),
  classic('drift', 'High Tide', 2, 'gig', { plank: 'v' }),
  classic('gale', 'The Big One', 6, 'gzci', { speed: 2, weather: 1, plank: 's' }),

  start('splash', 'Puddle Jump', 0, 'wg', { speed: 0 }),
  start('squelch', 'Squelch Stop', 0, 'gm', { speed: 0 }),
  start('tail', 'Fan Club', 0, 'ggg', { plank: 'l', weather: 1 }),
  start('down', 'Downhill Dash', 1, 'gd', { plank: 'l', speed: 0 }),
  start('slip', 'Slippy Finish', 4, 'gi'),
  start('tread', 'Treadmill', 1, 'gbg'),
  start('boing', 'Boing!', 3, 'gtg'),
  start('hocus', 'Hocus Pocus', 5, 'gpg'),

  mix('jelly', 'Jelly Legs', 0, 'wmw'),
  mix('rubber', 'Rubber Chicken', 1, 'hbg', { plank: 'e' }),
  mix('boxed', 'Box Clever', 1, 'cg', { plank: 's', weather: 2 }),
  mix('bigbird', 'Big Bird', 6, 'agim', { speed: 2 }),
  mix('slider', 'Slide Rule', 2, 'gg', { plank: 'v' }),
  mix('coaster', 'Rollercoaster', 3, 'dhg'),
  mix('skater', 'Dizzy Skater', 5, 'ogi'),
  mix('tunnel', 'Blind Bridge', 2, 'pzg', { plank: 'h', weather: 3 }),

  dare('snowball', 'Snowball Run', 4, 'igm'),
  dare('lanes', 'Lava Lanes', 6, 'bim'),
  dare('pier', 'Pier Pressure', 2, 'gwm', { plank: 'v', speed: 0 }),
  dare('cream', 'Ice Cream Hills', 3, 'hdh'),
  dare('soup', 'Loop Soup', 2, 'obw', { speed: 2 }),
  dare('toad', 'Toad in the Hole', 6, 'mhdm', { plank: 's', speed: 2, weather: 2 }),
  dare('train', 'Night Train', 5, 'pdh', { speed: 1, weather: 3 }),
  dare('zigzap', 'Zig Zap', 2, 'zim', { plank: 's' }),

  expert('nugget', 'Spicy Nugget', 6, 'kgg'),
  expert('frost', 'Frostbite Sprint', 4, 'kihg', { speed: 2, weather: 1 }),
  expert('typhoon', 'Typhoon', 2, 'fkg', { plank: 'v', speed: 2, weather: 1 }),
  expert('circus', 'Midnight Circus', 5, 'ozfg', { plank: 'h', speed: 2, weather: 3 }),
  expert('leap', 'Lava Leap', 6, 'gzcg', { plank: 'h', speed: 2, weather: 1 }),
  expert('dragon', 'Dragon Tail', 6, 'kcgh', { plank: 'v', speed: 2, weather: 2 }),

  // Hay, barrels, nets and wormholes: some to relax on, some to sweat over.
  start('bale', 'Hay There', 0, 'gg', { plank: 'y', speed: 0, weather: 1 }),
  start('roll', 'Barrel of Laughs', 1, 'grg', { speed: 0 }),
  start('worm', 'Worm Hole', 3, 'gg', { plank: 'p', speed: 0 }),
  start('trampo', 'Net Gains', 0, 'gq', { speed: 0 }),
  start('sunny', 'Sunny Side Up', 3, 'grw', { speed: 0 }),

  mix('haywire', 'Haywire', 0, 'gwg', { plank: 'y' }),
  mix('keg', 'Keg Stand', 4, 'rig'),
  mix('beam', 'Beam Me Up', 5, 'gzg', { plank: 'p' }),
  mix('hayride', 'Hay Ride', 3, 'og', { plank: 'y' }),
  mix('frog', 'Leap Frog', 1, 'gq', { plank: 'h' }),

  farm('cratehay', 'Farmyard Fury', 0, 'gcg', { plank: 'y' }),
  farm('rolling', 'Rolling Thunder', 1, 'hr', { plank: 'h' }),
  farm('slosh', 'Slosh Pit', 2, 'rwm'),
  farm('beltway', 'Belt and Braces', 1, 'rfg', { speed: 0, weather: 2 }),
  farm('straw', 'Last Straw', 6, 'gkg', { plank: 'y', weather: 2 }),
  farm('scarecrow', 'Scarecrow Sprint', 0, 'dgr', { weather: 2 }),
  farm('wormfarm', 'Worm Farm', 3, 'gwg', { plank: 'p' }),
  farm('bigbale', 'Big Bale', 4, 'agg', { plank: 'y' }),

  farm('blackhole', 'Black Hole', 5, 'igg', { plank: 'p', speed: 2 }),

  dare('rumble', 'Rink Rumble', 4, 'zri', { plank: 's', speed: 2, weather: 2 }),
  dare('networth', 'Net Worth', 2, 'gq', { plank: 's', speed: 2, weather: 1 }),
  dare('hayfever', 'Hay Fever', 6, 'zkg', { plank: 'y', weather: 2 }),
  dare('powder', 'Powder Keg', 6, 'rkq', { plank: 'h', speed: 2 }),

  expert('vortex', 'Vortex', 5, 'zig', { plank: 'p', speed: 2, weather: 1 }),
  expert('haynado', 'Haynado', 2, 'obi', { plank: 'y', speed: 2, weather: 1 }),
  expert('bigtop', 'Big Top', 5, 'kzq', { speed: 2 }),
  expert('cannon', 'Cannonball', 6, 'zri', { plank: 'y', speed: 2, weather: 1 }),
  expert('cosmic', 'Cosmic Chilli', 5, 'kri', { plank: 'p', weather: 0 }),
];

/** A tile it still has room for? */
export function fits(course, t) {
  const kind = (q) => TILES[q].group ?? q;
  return course.tiles.length < MAX_TILES && !(TILES[t].once && [...course.tiles].some((q) => kind(q) === kind(t)))
    && [...course.tiles, t].reduce((a, q) => a + TILES[q].w, 2.5) <= MAX_LENGTH;
}

/** The ledge a course describes. Everything is where you put it, so the same course is the same for everyone. */
export function courseLedge(c) {
  const L = { i: 0, level: 9, world: c.world, course: true, patches: [], hills: [], chili: null, giant: null, wind: [0, 2.1, -2.1, 0][c.weather], gate: null, spring: null, net: null, fog: false, dark: c.weather === 3,
    slide: null, crumble: null, belt: null, boosts: null, crates: null, portal: null, loop: null, seesaw: null, gap: null, elastic: null, vmax: [5.2, 6.4, 7.7][c.speed], features: [], tiny: false };
  let x = 2.5;
  for (const t of c.tiles) {
    const a = x, b = x + TILES[t].w;
    const last = L.patches.at(-1), floor = { w: 'water', i: 'ice', m: 'mud' }[t];
    if (floor && last?.type === floor && last.b === a) last.b = b; // two the same in a row make one long one
    else if (floor) L.patches.push({ a, b, type: floor });
    if (t === 'h' || t === 'd') L.hills.push({ a, b, h: t === 'h' ? 0.6 : -0.6 });
    if (t === 'f' || t === 'b') L.belt = { a, b, v: t === 'f' ? 2.4 : -2 };
    if (t === 'z') L.boosts = [a + 0.2, a + 1.55];
    if (t === 'c') L.crates = { at: a + 0.6, cost: 0 };
    if (t === 'p') L.portal = { a: a + 0.3, b: b - 0.3 };
    if (t === 'o') L.loop = { at: a + 0.5 };
    if (t === 't') L.spring = a + 0.9;
    if (t === 'k') L.chili = a + 0.5;
    if (t === 'a') L.giant = a + 0.5;
    if (t === 'r') L.barrel = { at: a + 0.6 };
    if (t === 'q') L.net = a + 0.9;
    x = b;
  }
  const end = c.tiles.at(-1);
  L.cliff = Math.max(8, x + (end === 'm' ? 0 : 0.5));
  if (L.crates) L.crates.cost = 0.42 * targetSpeed(L, L.crates.at) ** 2;
  if (c.plank === 'e') L.elastic = { at: L.cliff - 1.3 };
  const size = { s: 1.05, l: 2.9, e: 1.1 }[c.plank] ?? 1.9;
  L.edge = L.cliff + size;
  L.gold = L.edge - 0.35;
  if (c.plank === 'h') { L.gap = { a: L.cliff + 0.95, b: L.cliff + 1.75 }; L.gold = L.gap.b; L.edge = L.gap.b + 0.6; }
  if (c.plank === 'v') L.slide = { amp: 0.75, period: 3.2, phase: 0 };
  if (c.plank === 'p' && !L.portal) { const a = L.cliff + 1, b = a + 1.7; L.portal = { a, b }; L.gap = { a, b }; L.gold = b; L.edge = b + 0.7; } // a wormhole over a long hole
  if (c.plank === 'y') { const at = L.cliff + 0.6; L.hay = { at, cost: 0.35 * targetSpeed(L, at) ** 2 }; L.edge = L.cliff + 2.1; L.gold = L.edge - 0.35; } // a haystack that catches the slow
  L.edge0 = L.edge; L.gold0 = L.gold;
  const path = runPath(L, L.edge + 1);
  L.safeTicks = [ticksToReach(L, path, L.cliff), ticksToReach(L, path, L.gap?.a ?? L.edge)];
  L.goldTicks = [ticksToReach(L, path, L.gold), ticksToReach(L, path, L.edge) - 1];
  return L;
}

/** Can a person do it? Returns '' or what is wrong, in words for the builder. */
export function problem(c) {
  if (!c.tiles.length) return 'Add something to run over';
  if (c.plank === 'p' && c.tiles.includes('p')) return 'One portal is enough: take one out or change the plank';
  const L = courseLedge(c), path = runPath(L, L.edge + 1.5);
  if (path.s.at(-1) < L.edge + 1) return 'Nobody would ever get there';
  let before = -1, on = 0, close = 0;
  for (let n = 60; n < path.s.length; n += 2) {
    const s = stopPoint(L, path, n);
    if (s < before - 1e-6) return 'Those two don’t work side by side';
    before = s;
    if (s >= L.cliff && s <= L.edge) { on += 2; if (L.edge - s < 0.24) close += 2; }
  }
  // At least a twentieth of a second to land in, and somewhere near the edge you can really stop.
  if (on / TICKS_PER_MS < 55 || close / TICKS_PER_MS < 6) return 'Nobody could stop on that plank. Change the end';
  return '';
}

/** How good a stop is, in stars. `cm` from the edge. */
export const STARS = [30, 12, 4];
export const starsFor = (cm) => (cm == null ? 0 : STARS.filter((s) => cm <= s).length);
/** Corn for each star, paid once a course. */
export const STAR_PAY = [5, 10, 20];

/* ---------- links ---------- */

export const NAME_LENGTH = 18;
/** Letters, digits and a little punctuation, in any alphabet. */
export const cleanName = (s) => String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} '!?&.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH);
const pack = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const unpack = (s) => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (q) => q.charCodeAt(0)));

/** `cm` is the mark to beat, if there is one. */
export function courseHash(c, cm = null) {
  return `#course-${c.world}${c.plank}${c.speed}${c.weather}${c.tiles}${cm == null ? '' : `.${Math.round(cm * 10)}`}~${pack(cleanName(c.name) || 'My course')}`;
}
export function parseCourse(hash) {
  const m = /^#course-([0-6])([nslhevpy])([0-2])([0-3])([gwimhdfbzcpotkarq]{1,7})(?:\.(\d{1,4}))?~([\w-]{1,110})$/.exec(hash ?? '');
  if (!m) return null;
  let name = '';
  try { name = cleanName(unpack(m[7])); } catch { /* a broken name is no reason not to play */ }
  const c = { id: 'link', name: name || 'A friend’s course', world: +m[1], plank: m[2], speed: +m[3], weather: +m[4], tiles: '' };
  for (const t of m[5]) { if (!fits(c, t)) return null; c.tiles += t; }
  if (problem(c)) return null;
  return { course: c, cm: m[6] == null ? null : +m[6] / 10 };
}
export const courseKey = (c) => `${c.world}${c.plank}${c.speed}${c.weather}${c.tiles}`;
export const nextOf = (list, v, by = 1) => list[(list.indexOf(v) + by + list.length) % list.length];
export const PLANK_KINDS = PLANK;
