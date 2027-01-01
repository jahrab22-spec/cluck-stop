// Set pieces: hand-made ledges that put two things together in a new way, each with one clear idea and a twist at the edge.
// They only turn up on Hard, and only on fresh seeds (see isFresh), so every seed made before them still builds what it always did.
// No graphics here, so tests use it too. How each one is built is a list of features for makeLedge (levels.js).
import { hashString, makeRng } from './rng.js';

/**
 * Seeds made since set pieces: an x and ten letters or digits. Older games made six, so an old seed is never one of these.
 * Since the Hard blend, new runs and rooms got a z instead, and since the net stunts a y (runSeed). An x seed still deals
 * exactly what it always did, and so does a z seed: only a y seed deals the net stunts (NET_STUNTS). Since the tricks, a w:
 * it deals everything a y seed does, and the tricks too (TRICK_STUNTS). Since the jumps, a v: everything a w seed does, and the
 * jumps too (JUMP_STUNTS).
 */
export const isFresh = (seed) => typeof seed === 'string' && /^[vwxyz][a-z0-9]{10}$/.test(seed);
/** A seed made since the Hard blend: on Hard it deals set pieces, Crazy and Chaos ledges in a mix of its own. */
export const isBlend = (seed) => typeof seed === 'string' && /^[vwyz][a-z0-9]{10}$/.test(seed);
/** A seed made since the net stunts: its blend deals them too. A phone from before them builds a y seed's ledges as an old one. */
export const isNetSeed = (seed) => typeof seed === 'string' && /^[vwy][a-z0-9]{10}$/.test(seed);
/** A seed made since the tricks (the cannon, the rope swing): its blend deals them too. Older phones can't build one at all. */
export const isTrickSeed = (seed) => typeof seed === 'string' && /^[vw][a-z0-9]{10}$/.test(seed);
/** A seed made since the jumps (the fan lift, the flipper, the bounce castle): its blend deals them too. */
export const isJumpSeed = (seed) => typeof seed === 'string' && /^v[a-z0-9]{10}$/.test(seed);
/** The letter new run seeds start with. 'w' makes one a phone from before the jumps builds the same, 'y' one from before the
 * tricks, 'z' one from before the net stunts. */
export const RUN_LEAD = 'v';
export const runSeed = (random = Math.random, lead = RUN_LEAD) => freshSeed(random, lead);
export function freshSeed(random = Math.random, lead = 'x') {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = lead;
  while (s.length < 11) s += abc[Math.floor(random() * abc.length)];
  return s;
}

/**
 * Every set piece. `min`: the first ledge it can turn up on. `parts`: what it is built from, plus `extra`, one of which may be
 * added so a repeat plays differently. `intro`: the banner the first time. `coach`: the hint at the bottom the first few times.
 * `tweak`: last touches once built; false sends it back for another try.
 */
export const PIECES = {
  wormhole: { name: 'Wormhole', min: 5, parts: ['warp'], extra: [[], [], ['water'], ['ice'], ['wind'], ['hill']],
    intro: ['Wormhole!', 'Slide into the ring to cross the hole'], coach: ['Short: safe', 'Into the ring: gold'] },
  leap: { name: 'Net leap', min: 10, parts: ['net', 'gap', 'long'], extra: [[], [], ['wind'], ['hill']],
    intro: ['Net leap!', 'Bounce high, slam down past the hole'], coach: ['Hold on the net', 'Let go over far bit'] },
  island: { name: 'Loop island', min: 12, parts: ['loop', 'gap'], extra: [[], ['long'], ['chili']],
    intro: ['Loop island!', 'The loop throws you over the hole'], coach: ['Hold into the loop', 'Let go on gold'] },
  longjump: { name: 'Long jump', min: 7, parts: ['boost', 'gap', 'long'], extra: [[], ['hill'], ['crates']],
    intro: ['Long jump!', 'A huge hole. Gold is on the far side'], coach: ['Short: safe', 'Commit for gold'] },
  haystack: { name: 'Haystack', min: 5, parts: ['hay'], extra: [[], ['water'], ['ice'], ['hill'], ['chili'], ['wind']],
    intro: ['Haystack!', 'Slow, it catches you. Fast, burst through'], coach: ['Slow: hay holds you', 'Fast: burst for gold'] },
  barrel: { name: 'Barrel roll', min: 5, parts: ['barrel'], extra: [['ice'], ['water'], ['ice', 'hill'], ['water']],
    intro: ['Barrel!', 'Bump it and you lose speed: run longer'], coach: ['It slows you', 'Hold a bit longer'] },
  beltgate: { name: 'Belt gate', min: 9, parts: ['belt', 'gate'], extra: [[]],
    intro: ['Belt gate!', 'The belt carries you through the barrier'], coach: ['The belt carries you', 'Through when it’s up'],
    tweak(L) {
      if (!L.belt || L.belt.v <= 0 || !L.gate) return false;
      L.gate.at = Math.max(3.2, L.belt.a + (L.belt.b - L.belt.a) * 0.55);
      L.gate.keep = true; // on Hard too: this one is the point of the ledge
      return true;
    } },
  crumbleleap: { name: 'Crumble leap', min: 14, parts: ['net', 'crumble'], extra: [[]],
    intro: ['Crumble leap!', 'It crumbles while you fly. Come down soon'], coach: ['Bounce off the net', 'Land before it goes'] },
  farmyard: { name: 'Farmyard', min: 8, parts: ['crates', 'hay'], extra: [[], ['water']],
    intro: ['Farmyard!', 'Smash the crates, then burst the hay'], coach: ['Crates: hit fast', 'Then burst the hay'] },
  barrelgap: { name: 'Barrel drop', min: 9, parts: ['barrel', 'gap'], extra: [[], ['ice'], ['long']],
    intro: ['Barrel drop!', 'It slows you right before the hole'], coach: ['It slows you', 'Gold is over the hole'] },
  boostsaw: { name: 'Launch-saw', min: 10, parts: ['boost', 'seesaw'], extra: [[], ['hill']],
    intro: ['Launch-saw!', 'Boosts fling you at a see-saw'], coach: ['Boosts kick you on', 'Stop in the middle'] },
  loophay: { name: 'Hay loop', min: 12, parts: ['loop', 'hay'], extra: [[]],
    intro: ['Hay loop!', 'Out of the loop and into the hay'], coach: ['Let go in the loop', 'Burst the hay'] },
  // Stunts (run seeds since the Hard blend only, see blend.js): a trampoline on the plank, and the zipline.
  islandhop: { name: 'Island hop', min: 6, parts: ['spring', 'hop'], extra: [[], [], ['wind'], ['ice'], ['water']],
    intro: ['Island hop!', 'Bounce onto the island, then bounce again'], coach: ['Let go before the first', 'It sets the second jump'] },
  springboard: { name: 'Springboard', min: 5, parts: ['hop'], extra: [[], ['ice'], ['water'], ['long'], ['wind']],
    intro: ['Springboard!', 'Skid onto it to jump the hole'], coach: ['Stop short: safe', 'Faster onto it: further'] },
  zipline: { name: 'Zipline', min: 6, parts: ['zip'], extra: [[], [], ['ice'], ['water'], ['mud']],
    intro: ['Zipline!', 'Grab it running. Let go to drop'], coach: ['Hold on to ride it', 'Let go early: you fly on'] },
  zipdrop: { name: 'Zip drop', min: 11, parts: ['zip', 'gap', 'long'], extra: [[], ['ice'], ['water']],
    intro: ['Zip drop!', 'Drop past the hole for the gold'], coach: ['Drop short: safe', 'Past the hole: gold'] },
  // Net stunts (y seeds only, see isNetSeed). Each wants something new of your finger.
  nethop: { name: 'Net hop', min: 8, parts: ['net', 'nethop'], extra: [[], [], ['wind'], ['hill'], ['chili']],
    intro: ['Net hop!', 'Ride the first net. Let go on the second'], coach: ['Ride the first net', 'Let go on the second'] },
  netboard: { name: 'Net to springboard', min: 9, parts: ['net', 'hop'], extra: [[], [], ['long'], ['wind'], ['hill']],
    intro: ['Net to springboard!', 'Ride the net down, then let go to skid onto the board'], coach: ['Keep holding in the air', 'Landed? Let go!'] },
  bullseye: { name: 'Cart catch', min: 7, parts: ['net', 'cart'], extra: [[], [], ['wind'], ['hill'], ['chili']],
    intro: ['Cart catch!', 'The gold rolls on a cart. Slam down on it'], coach: ['Hold until it throws you', 'Let go over the cart'] },
  // Tricks (w seeds only, see isTrickSeed; tricks.js builds them). Each wants something new of your finger again.
  cannon: { name: 'Cannon', min: 6, parts: ['cannon'], extra: [[], [], ['wind'], ['hill'], ['chili']],
    intro: ['Cannon!', 'Run in and hold to charge. Let go to fire'], coach: ['Hold to charge', 'Let go on gold'] },
  rope: { name: 'Rope swing', min: 7, parts: ['rope'], extra: [[], [], ['wind'], ['hill'], ['ice'], ['water']],
    intro: ['Rope swing!', 'Grab it running. Let go at the top'], coach: ['Hold to grab on', 'Let go at the top'] },
  netcannon: { name: 'Net to cannon', min: 9, parts: ['net', 'cannon'], extra: [[], [], ['wind'], ['hill']],
    intro: ['Net to cannon!', 'Ride the throw into the cannon, then charge it'], coach: ['Keep holding!', 'Charge, then fire'] },
  // Jumps (v seeds only, see isJumpSeed; tricks.js builds them). Each wants something new of your finger once more.
  fan: { name: 'Fan lift', min: 6, parts: ['fan'], extra: [[], [], ['wind'], ['hill'], ['ice'], ['chili']],
    intro: ['Fan lift!', 'Hold to float up. Let go to glide on'], coach: ['Hold to rise', 'Let go to glide'] },
  flipper: { name: 'Flipper', min: 7, parts: ['flipper'], extra: [[], [], ['wind'], ['hill'], ['water'], ['chili']],
    intro: ['Flipper!', 'Roll down it holding. Let go to flip'], coach: ['Hold to roll', 'Let go to flip'] },
  castle: { name: 'Bounce castle', min: 8, parts: ['castle'], extra: [[], ['long'], ['long'], ['wind'], ['hill'], ['ice']],
    intro: ['Bounce castle!', 'Hold to bounce on. Let go to drop down'], coach: ['Hold to bounce', 'Drop over gold'] },
};
export const PIECE_IDS = Object.keys(PIECES);
/** The set pieces an x seed deals, in the order they came: those seeds must always deal what they always did. */
export const FIRST_PIECES = ['wormhole', 'leap', 'island', 'longjump', 'haystack', 'barrel', 'beltgate', 'crumbleleap', 'farmyard', 'barrelgap', 'boostsaw', 'loophay'];
/** The stunts, new with the blend. They also have to leave a gold window that is a real decision (pieceLedge). */
export const STUNTS = ['islandhop', 'springboard', 'zipline', 'zipdrop', 'nethop', 'netboard', 'bullseye'];
/** The stunts only a y seed deals. Every other seed deals the set pieces it always did (BLEND_PIECES). */
export const NET_STUNTS = ['nethop', 'netboard', 'bullseye'];
/** The stunts only a w seed deals (and a v seed): the tricks. */
export const TRICK_STUNTS = ['cannon', 'rope', 'netcannon'];
/** The stunts only a v seed deals: the jumps. */
export const JUMP_STUNTS = ['fan', 'flipper', 'castle'];
/** The set pieces a z seed's blend deals, in the order they came: those seeds must always deal what they always did. */
export const BLEND_PIECES = PIECE_IDS.filter((id) => !NET_STUNTS.includes(id) && !TRICK_STUNTS.includes(id) && !JUMP_STUNTS.includes(id));
/** The set pieces a y seed's blend deals, in the order they came: everything before the tricks. */
export const NET_PIECES = PIECE_IDS.filter((id) => !TRICK_STUNTS.includes(id) && !JUMP_STUNTS.includes(id));
/** The set pieces a w seed's blend deals, in the order they came: everything before the jumps. */
export const TRICK_PIECES = PIECE_IDS.filter((id) => !JUMP_STUNTS.includes(id));
/** The set pieces the blend may deal on this seed. */
export const piecesFor = (seed) => (isJumpSeed(seed) ? PIECE_IDS : isTrickSeed(seed) ? TRICK_PIECES : isNetSeed(seed) ? NET_PIECES : BLEND_PIECES);

/**
 * Every stunt, as parts a course maker can offer as tiles: makeLedge(seed, i, { features }) builds one. `line` is what the
 * finger does, for a card. Each is checked fair by windows (levels.js) when a run deals it; a course should check too.
 */
export const STUNT_PARTS = [
  { id: 'springboard', name: 'Springboard', features: ['hop'], line: 'Let go before it and skid on: faster is further' },
  { id: 'islandhop', name: 'Island hop', features: ['spring', 'hop'], line: 'Bounce onto the island, then skid onto the board' },
  { id: 'zipline', name: 'Zipline', features: ['zip'], line: 'Hold to grab it, let go to drop and fly on' },
  { id: 'zipdrop', name: 'Zip drop', features: ['zip', 'gap', 'long'], line: 'Drop past the hole for the gold' },
  { id: 'netleap', name: 'Net leap', features: ['net', 'gap', 'long'], line: 'Hold into the net, let go in the air past the hole' },
  { id: 'nethop', name: 'Net hop', features: ['net', 'nethop'], line: 'Ride the first net, let go in the air off the second' },
  { id: 'netboard', name: 'Net to springboard', features: ['net', 'hop'], line: 'Ride the net down, then let go to skid onto the board' },
  { id: 'bullseye', name: 'Cart catch', features: ['net', 'cart'], line: 'Let go in the air to slam down on the rolling gold' },
  { id: 'cannon', name: 'Cannon', features: ['cannon'], line: 'Run in and hold still to charge it. Let go when the gauge is gold' },
  { id: 'rope', name: 'Rope swing', features: ['rope'], line: 'Hold to grab the rope, then let go at the top of the swing' },
  { id: 'netcannon', name: 'Net to cannon', features: ['net', 'cannon'], line: 'Ride the net into the cannon, keep holding to charge, let go to fire' },
  { id: 'fan', name: 'Fan lift', features: ['fan'], line: 'Hold over the fan to float up, let go to glide on to the plank' },
  { id: 'flipper', name: 'Flipper', features: ['flipper'], line: 'Hold to roll down the flipper, faster and faster. Let go to flip' },
  { id: 'castle', name: 'Bounce castle', features: ['castle'], line: 'Hold to bounce cushion to cushion, let go to drop onto the plank' },
];

/** What to build piece `id` from on ledge i of a seed. `k` counts retries, each its own deal. */
export function pieceFeatures(id, seed, i, k = 0) {
  const p = PIECES[id], rng = makeRng(hashString(`piece/${seed}/${i}/${k}`));
  return { features: [...p.parts, ...rng.pick(p.extra)], size: rng.pick([1, 1, 1.15]), tweak: p.tweak };
}

/**
 * Which set piece ledge i of a fresh seed is, or ''. Never early, never on a ledge that opens a world or shows something
 * new (those teach one thing alone), never the same as any of the last three, and the ones you haven't had this run come
 * first. Most of the other ledges get one; back to back is less likely.
 */
export function pieceFor(seed, i, debuts = {}) {
  let recent = [], prev = false;
  const had = new Set();
  for (let n = 0; n <= i; n++) {
    let got = '';
    if (n >= 5 && n % 10 !== 0 && !debuts[n]) {
      const rng = makeRng(hashString(`deal/${seed}/${n}`));
      if (rng.chance(prev ? 0.4 : 0.7)) {
        const open = FIRST_PIECES.filter((id) => PIECES[id].min <= n && !recent.includes(id)), weigh = (id) => (had.has(id) ? 1 : 3);
        let at = rng.next() * open.reduce((a, id) => a + weigh(id), 0);
        got = open.find((id) => (at -= weigh(id)) <= 0) ?? open.at(-1) ?? '';
      }
    }
    if (got) { recent = [got, ...recent].slice(0, 3); had.add(got); }
    prev = !!got;
    if (n === i) return got;
  }
  return '';
}
