// Courses for Close Call: the built-in ones, the ones people build, and the links that carry them.
// No graphics here, so the tests use it too.
import { runPath, stopPoint, ticksToReach, targetSpeed, judge, TICKS_PER_MS, TICK, SPRING_TICKS, AIR_TICKS } from './physics.js';
import { HOP_PAD } from './levels.js';
import { cannonPlank, ropePlank, fanPlank, flipperPlank, castlePlank } from './tricks.js';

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

/*
 * Stunt parts: the runs' stunts (pieces.js STUNTS and its STUNT_PARTS), to build trick stages with. Each one is a tile in the lane (at: 'tile')
 * or a plank (at: 'plank'), and sets the same ledge fields levels.js does (hops, gap, spring, zip), so physics.js plays a built
 * one exactly as a run plays it. They came after protocol 10: a phone that can build them says 'parts' in 'b' (main.js CAN),
 * and needsStunts keeps them away from phones that can't.
 *
 * TO ADD ONE: one line in MAKER_PARTS. Nothing else in this file, the links, the maker or the tests needs to change.
 *   key     a letter that kind hasn't used. Tiles still free: e j l n s v x y. Planks still free: a d g m t u x z
 *   name    on its button (short: the buttons are small). color: its stripe. icon: one emoji on the button
 *   w, once (tiles) how much lane it takes, and only one a course
 *   piece   the pieces.js PIECES id whose banner and coach line it shows (or (course) => id)
 *   hint    said in the maker the first time someone picks it
 *   clash   { tiles, planks }: letters it can't share a course with
 *   check   (course) => '' or what is wrong, for anything clash can't say
 *   can     the capability (main.js CAN) a phone needs to build it, if not just 'parts'. The tricks say 'tricks2', the jumps 'jumps3'
 *   build   tiles: (ledge, x) with x where its stretch of lane starts; planks: (ledge, course) once the brink (ledge.cliff) is known.
 *           A plank sets edge and gold itself. Use a helper below (hopPlank, gapPlank) or set physics.js fields directly
 */
const TALL = 'crotpq'; // things too tall to pass under a zipline
export const MAKER_PARTS = [
  { at: 'tile', key: 'u', name: 'Zipline', color: '#ffb020', icon: '🪢', w: 1.5, once: true, piece: (c) => ('hw'.includes(c.plank) ? 'zipdrop' : 'zipline'),
    hint: 'Run into it holding to grab on. Let go to drop onto the plank', clash: { tiles: 'q', planks: 'jki' },
    check: (c) => { const t = [...c.tiles.slice(c.tiles.indexOf('u') + 1)].find((q) => TALL.includes(q)); return t ? `${TILES[t].name} is too tall for under the zipline: move it before` : ''; },
    build: (L, x) => { L.zip = { a: x + 0.55, b: Infinity, top: 2.4 }; } }, // its far post is set once the plank is
  { at: 'plank', key: 'j', name: 'Springboard', color: '#2fb35a', icon: '🦘', piece: (c) => (c.tiles.includes('q') ? 'netboard' : 'springboard'),
    hint: 'Stop on the island, or skid onto the trampoline to jump the hole. After a Net: ride the throw, land, then let go', build: (L) => hopPlank(L) },
  { at: 'plank', key: 'k', name: 'Big bounce', color: '#1f8f48', icon: '🚀', piece: (c) => (c.tiles.includes('q') ? 'netboard' : 'springboard'),
    hint: 'A bigger hole: skid onto the trampoline faster to clear it', build: (L) => hopPlank(L, { long: true }) },
  { at: 'plank', key: 'q', name: 'Net hop', color: '#ff3d9a', icon: '🥏', piece: 'nethop',
    hint: 'A second net on the island. Ride the first throw, keep holding, and let go in the air off the second',
    check: (c) => (c.tiles.includes('q') ? '' : 'Net hop needs a Net in the lane to throw you onto the island'), build: (L) => netHopPlank(L) },
  { at: 'plank', key: 'i', name: 'Island hop', color: '#74c94a', icon: '🏝️', piece: 'islandhop', clash: { tiles: 'tq' },
    hint: 'Bounce onto the island, then bounce again. When you let go sets the second jump', build: (L) => hopPlank(L, { island: true }) },
  { at: 'plank', key: 'w', name: 'Wide gap', color: '#5a3d2b', icon: '🕳️', piece: (c) => (c.tiles.includes('q') ? 'leap' : 'longjump'),
    hint: 'A huge hole. Gold is on the far side: a Net, a Boost or a Zipline gets you there', build: (L) => gapPlank(L, 1.7) },
  { at: 'plank', key: 'c', name: 'Cannon', color: '#3d4a6b', icon: '💥', piece: (c) => (c.tiles.includes('q') ? 'netcannon' : 'cannon'), clash: { tiles: 'u' }, can: 'tricks2',
    hint: 'Run into the cannon and hold still to charge it. Let go when the gauge is gold. After a Net: ride the throw in', build: (L) => cannonPlank(L, TRICK_MS) },
  { at: 'plank', key: 'r', name: 'Rope swing', color: '#b5803f', icon: '🐒', piece: 'rope', clash: { tiles: 'qtu' }, can: 'tricks2',
    hint: 'Run into the rope holding to grab it. It swings you down and up: let go at the top', build: (L) => ropePlank(L, TRICK_MS) },
  // The jumps (v seeds): each a plank of its own, with nothing from a Net before it
  { at: 'plank', key: 'f', name: 'Fan lift', color: '#4fb8e8', icon: '🌀', piece: 'fan', clash: { tiles: 'qtu' }, can: 'jumps3',
    hint: 'Run over the fan holding and it lifts you. Let go to glide on: the higher, the further', build: (L) => fanPlank(L, TRICK_MS) },
  { at: 'plank', key: 'o', name: 'Flipper', color: '#e84f9a', icon: '🕹️', piece: 'flipper', clash: { tiles: 'qtu' }, can: 'jumps3',
    hint: 'Run onto the flipper holding to roll down it, faster and faster. Let go and it flips you', build: (L) => flipperPlank(L, TRICK_MS) },
  { at: 'plank', key: 'b', name: 'Bouncy', color: '#ff8a3d', icon: '🏰', piece: 'castle', clash: { tiles: 'qtu' }, can: 'jumps3',
    hint: 'A bounce castle. Hold to bounce cushion to cushion; let go to flop down. Over the plank for gold', build: (L) => castlePlank(L, { ...TRICK_MS, n: 2 }) },
];
/** The windows of a built cannon or rope swing, in ticks: about a run's on ledge 20. */
const TRICK_MS = { safe: Math.round(170 * TICKS_PER_MS), gold: Math.round(62 * TICKS_PER_MS), len: 1.3 };
export const PART = Object.fromEntries(MAKER_PARTS.map((p) => [`${p.at}:${p.key}`, p]));
for (const p of MAKER_PARTS) {
  if (p.at === 'tile') TILES[p.key] = { name: p.name, color: p.color, w: p.w, once: p.once, stunt: true, icon: p.icon };
  else PLANKS[p.key] = p.name;
}
const tilePart = (t) => PART[`tile:${t}`], plankPart = (k) => PART[`plank:${k}`];
/** Has a stunt part: only a phone that says 'parts' can build it. */
export const needsStunts = (c) => [...c.tiles].some(tilePart) || !!plankPart(c.plank);
/** Has a trick (the cannon, the rope swing): only a phone that says 'tricks2' can build it. */
export const needsTricks = (c) => partsOf(c).some((p) => p.can === 'tricks2');
/** Has a jump (the fan lift, the flipper, the bounce castle): only a phone that says 'jumps3' can build it. */
export const needsJumps = (c) => partsOf(c).some((p) => p.can === 'jumps3');
/** The stunt parts a course uses, lane first. */
export const partsOf = (c) => [...new Set([...c.tiles].map(tilePart).filter(Boolean)), plankPart(c.plank)].filter(Boolean);

/**
 * A trampoline at the lip of a hole in the plank, as levels.js builds the springboard and island hop. Stop before it and you
 * are safe on the near bit, an island. Skid onto it and it throws you over, further the faster you reach it. island: another
 * trampoline on the grass just before the brink first, that you can hit flat out. long: a bigger hole.
 */
export function hopPlank(L, { island = false, long = false } = {}) {
  if (island) { L.cliff += 1.8; L.spring = L.cliff - 1.2; }
  if (L.net != null) brinkAtThrow(L);
  const cliff = L.cliff, full = runPath(L, cliff + 12);
  let land = cliff + 0.15;
  if (island) { const n = full.s.findIndex((x) => x >= L.spring); if (n >= 0) land = Math.max(land, L.spring + full.v[n] * SPRING_TICKS * TICK); }
  if (L.net != null) land = Math.max(land, landing(full)); // net to springboard: where the throw puts you down, still running
  const two = island || L.net != null, at = land + (two ? 0.6 : 0.9), a = at + HOP_PAD, b = a + (long ? 1.4 : two ? 0.85 : 0.95);
  L.hops = [at];
  L.gap = { a, b };
  // Let go in the air and you fly on just the same, so a full-speed launch must take you over the edge.
  const p = runPath(L, b + 14), from = island ? L.spring : at, n = p.air.findIndex((f, k) => f > 0 && p.s[k] >= from - 1e-6);
  const flat = n > 0 ? stopPoint(L, p, n + 1) - 0.3 : Infinity;
  // Then the far bit is as long as the window wants, up to that, as in a run.
  const far = ticksToReach(L, p, b + 1e-6);
  let post = Math.round(FAR_MS * TICKS_PER_MS);
  while (far + post < p.s.length - 1 && stopPoint(L, p, far + post) - b < 0.75) post++;
  L.edge = Math.min(stopPoint(L, p, far + post), flat);
  L.gold = Math.max(b + 0.25, L.edge - 0.35);
}
const FAR_MS = 110; // how long the finger may come up and still land on the far bit
/** Where a run first comes down from a throw or a bounce, still running (as levels.js). */
function landing(p) {
  for (let n = 1; n < p.s.length; n++) if (p.air[n - 1] > 0 && !(p.air[n] > 0)) return p.s[n];
  return p.s.at(-1);
}
/** After a Net, as in a run: the brink just before where its throw comes down, so the throw lands you on the island. Let go in the air and you slam down short. */
function brinkAtThrow(L) { L.cliff = Math.max(L.cliff, landing(runPath(L, L.cliff + 14)) - 0.7); }
/**
 * Net hop, as levels.js builds it: the Net in the lane throws you onto an island. Ride it out, keep running, and a second net
 * on the island's far lip throws you over a hole to the plank: let go in that throw for the gold. Let go on the island and the
 * second net catches you, a safe stop.
 */
export function netHopPlank(L) {
  brinkAtThrow(L);
  const full = runPath(L, L.cliff + 14), land = Math.max(landing(full), L.cliff + 0.3);
  const at = land + 1.15, a = at + 0.08;
  L.nets = [at];
  const p0 = runPath(L, at + 0.01), flight = (p0.v.at(-1) + 0.3 * (L.wind ?? 0)) * AIR_TICKS * TICK, b = at + flight * 0.4;
  L.gap = { a, b };
  const p = runPath(L, at + flight + 2), far = ticksToReach(L, p, b + 1e-6);
  let post = Math.round(FAR_MS * TICKS_PER_MS);
  while (far + post < p.s.length - 1 && stopPoint(L, p, far + post) - b < 0.75) post++;
  const down = p.s.findIndex((x, n) => n > far && p.air[n] === 0 && x > b); // ride the second throw all the way down and you are past the end
  L.edge = Math.min(stopPoint(L, p, far + post), (down > 0 ? p.s[down] : at + flight) - 0.6);
  L.gold = Math.max(b + 0.3, L.edge - 0.35);
}
/** A hole `w` long in the plank. The near bit is the safe stop, and the gold is the whole far bit. */
export function gapPlank(L, w) {
  const a = L.cliff + 0.95, b = a + w;
  L.gap = { a, b };
  L.gold = b;
  // As long as the window wants: off a zipline or a net you come down sliding.
  const p = runPath(L, b + 12), far = ticksToReach(L, p, b);
  L.edge = Math.max(stopPoint(L, p, far + Math.round(GAP_MS * TICKS_PER_MS)), b + 0.6);
}
const GAP_MS = 70;

/** Trick stages: starter courses in the maker, one for each stunt. Every one is beatable (the tests check). */
export const TRICK_STAGES = [
  { name: 'Springboard', line: 'Jump the hole', world: 0, tiles: 'gg', plank: 'j', speed: 1, weather: 0 },
  { name: 'Island hop', line: 'Bounce, bounce', world: 3, tiles: 'gw', plank: 'i', speed: 1, weather: 0 },
  { name: 'Zip drop', line: 'Hang on, drop', world: 2, tiles: 'gug', plank: 'w', speed: 1, weather: 0 },
  { name: 'Net leap', line: 'Fly the gap', world: 5, tiles: 'gq', plank: 'w', speed: 1, weather: 0 },
  { name: 'Long jump', line: 'Boost it', world: 6, tiles: 'gz', plank: 'w', speed: 1, weather: 0 },
  { name: 'Mega leap', line: 'A huge hole', world: 1, tiles: 'gzg', plank: 'k', speed: 1, weather: 0 },
  { name: 'Net hop', line: 'Net, then net', world: 5, tiles: 'gq', plank: 'q', speed: 1, weather: 0 },
  { name: 'Net to board', line: 'Fly, land, skid', world: 4, tiles: 'gq', plank: 'j', speed: 1, weather: 0 },
  { name: 'Cannon', line: 'Charge and fire', world: 6, tiles: 'gg', plank: 'c', speed: 1, weather: 0 },
  { name: 'Rope swing', line: 'Swing and fly', world: 2, tiles: 'gg', plank: 'r', speed: 1, weather: 0 },
  { name: 'Net cannon', line: 'Fly in, fire out', world: 5, tiles: 'gq', plank: 'c', speed: 1, weather: 0 },
  { name: 'Fan lift', line: 'Float and glide', world: 3, tiles: 'gg', plank: 'f', speed: 1, weather: 0 },
  { name: 'Flipper', line: 'Roll and flip', world: 5, tiles: 'gg', plank: 'o', speed: 1, weather: 0 },
  { name: 'Bounce castle', line: 'Boing, then drop', world: 0, tiles: 'gg', plank: 'b', speed: 1, weather: 0 },
];
export const SPEEDS = ['Slow', 'Normal', 'Fast'];
export const WEATHER = ['No wind', 'Wind behind', 'Wind ahead', 'Lights out'];
export const MAX_TILES = 7, MAX_LENGTH = 23;
const PLANK = Object.keys(PLANKS);

const make = (id, name, world, tiles, o = {}) => { const c = { id, name, world, tiles, plank: 'n', speed: 1, weather: 0, ...o }; if (needsNew(c)) c.v7 = true; if (needsStunts(c)) c.stunt = true; return c; };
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
    tilePart(t)?.build(L, a);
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
  plankPart(c.plank)?.build(L, c); // a stunt plank: it sets the edge and gold itself
  if (c.plank === 'y') { const at = L.cliff + 0.6; L.hay = { at, cost: 0.35 * targetSpeed(L, at) ** 2 }; L.edge = L.cliff + 2.1; L.gold = L.edge - 0.35; } // a haystack that catches the slow
  if (L.zip) L.zip.b = Math.max(L.edge, L.gap?.b ?? 0) + 0.9; // the zipline's far post, out past the plank
  const piece = partsOf(c).map((p) => (typeof p.piece === 'function' ? p.piece(c) : p.piece)).find(Boolean);
  if (piece) L.piece = piece; // its banner and the coach line at the bottom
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
  const clash = partProblem(c);
  if (clash) return clash;
  const L = courseLedge(c), path = runPath(L, L.edge + 1.5);
  if (path.s.at(-1) < L.edge + 1) return 'Nobody would ever get there';
  let before = -1, on = 0, close = 0;
  for (let n = 60; n < path.s.length; n += 2) {
    const s = stopPoint(L, path, n);
    if (s < before - 1e-6) return L.zip ? 'Put some grass right after the zipline' : 'Those two don’t work side by side';
    before = s;
    if (s >= L.cliff && s <= L.edge) { on += 2; if (L.edge - s < 0.24) close += 2; }
  }
  const stunt = needsStunts(c) ? stuntProblem(L) : ''; // the courses from before stunt parts are judged as they always were
  if (stunt) return stunt;
  // At least a twentieth of a second to land in, and somewhere near the edge you can really stop.
  if (on / TICKS_PER_MS < 55 || close / TICKS_PER_MS < 6) return 'Nobody could stop on that plank. Change the end';
  return '';
}

/** What a stunt part can't share a course with, or its own check. */
function partProblem(c) {
  for (const p of partsOf(c)) {
    const t = [...c.tiles].find((q) => p.clash?.tiles?.includes(q) && q !== p.key), k = p.clash?.planks?.includes(c.plank) ? c.plank : null;
    if (t) return `${p.name} and ${TILES[t].name} don’t go together: take one out`;
    if (k) return `${p.name} and ${PLANKS[k]} don’t go together: pick one`;
    const why = p.check?.(c);
    if (why) return why;
  }
  return '';
}
/**
 * A stunt course is judged as a person would land it (physics.js judge): a stop in the hole is a fall, so there must be a real
 * window to stop safe in, a gold you can hit, and room past the hole. Says what to change when there isn't.
 */
function stuntProblem(L) {
  const path = runPath(L, L.edge + 4);
  let safe = 0, gold = 0, over = 0, past = 0;
  for (let n = 30; n < path.s.length; n += 2) {
    const s = stopPoint(L, path, n), v = judge(L, s);
    if (v === 'safe' || v === 'perfect') safe += 2;
    if (v === 'perfect') gold += 2;
    if (L.gap && s >= L.gap.b) { over += 2; if (v !== 'fall') past += 2; }
  }
  if (L.zip) { const grab = path.s.findIndex((s) => s >= L.zip.a) + 1; if (grab > 0 && stopPoint(L, path, grab) > L.edge) return 'The zipline is too near the plank: put something after it'; }
  if (L.gap && !over) return 'Nobody can make it over the hole. Try it faster, or add a Boost';
  if (L.gap && L.edge - L.gap.b < 0.45) return 'No room to land past the hole. Try it slower';
  if (L.gap && !past) return 'Only a flat-out jump clears that hole. Try it faster';
  if (safe / TICKS_PER_MS < 55) return 'Nobody could stop on that plank. Change the end';
  if (gold / TICKS_PER_MS < 12) return 'The gold is too hard to hit. Try it slower';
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
// Built from the parts, so a new one is in the links too. A course from before stunt parts reads exactly as it did.
const LINK = new RegExp(`^#course-([0-6])([${PLANK.join('')}])([0-2])([0-3])([${Object.keys(TILES).join('')}]{1,${MAX_TILES}})(?:\\.(\\d{1,4}))?~([\\w-]{1,110})$`);
export function parseCourse(hash) {
  const m = LINK.exec(hash ?? '');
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
