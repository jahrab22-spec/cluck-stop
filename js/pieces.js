// Set pieces: hand-made ledges that put two things together in a new way, each with one clear idea and a twist at the edge.
// They only turn up on Hard, and only on fresh seeds (see isFresh), so every seed made before them still builds what it always did.
// No graphics here, so tests use it too. How each one is built is a list of features for makeLedge (levels.js).
import { hashString, makeRng } from './rng.js';

/** Seeds made since set pieces: an x and ten letters or digits. Older games made six, so an old seed is never one of these. */
export const isFresh = (seed) => typeof seed === 'string' && /^x[a-z0-9]{10}$/.test(seed);
export function freshSeed(random = Math.random) {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = 'x';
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
};
export const PIECE_IDS = Object.keys(PIECES);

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
        const open = PIECE_IDS.filter((id) => PIECES[id].min <= n && !recent.includes(id)), weigh = (id) => (had.has(id) ? 1 : 3);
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
