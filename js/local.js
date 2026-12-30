// Playing the computer: every game online has (Classic, Bullseye, Knockout, Stampede, Turns, Endless, Rush race and Last
// bird) for 2 to 4 birds, with the empty seats filled by computer birds, and no internet at all. It is the online game
// itself: the same host code runs with a room that has nobody else in it (makeLocalRoom), so the strip, ghosts, results,
// rematch, spectating and replays are the ones online has. Nothing is ever sent, and no PeerJS or Firebase line is opened.
// Also here: the computer birds as rivals with a bit of character, who remember how your last match against them went.
import { birdById } from './birds.js';

/**
 * A stand-in for net.js makeRoom with nobody else in it: you are the host, every message goes nowhere, nobody can join.
 * The same shape as a real room, so main.js runs the online games on it unchanged. local: tells the two apart.
 */
export function makeLocalRoom(seats = 2) {
  let n = Math.max(2, Math.min(4, seats | 0)), over = false;
  const none = () => {};
  return {
    host: true, local: true, code: null, story: [],
    close() { over = true; },
    finish() { over = true; },
    send: none, sendTo: none, sendExcept: none, drop: none, cut: none,
    isUp: () => false,
    get guests() { return []; },
    get seats() { return n; },
    set seats(v) { n = Math.max(2, Math.min(4, v | 0)); },
    get up() { return false; }, // nobody to talk to: no mic, no room chat
    get over() { return over; },
    rtt: 0, offset: 0,
    here: (ts) => ts,
  };
}

/* ---------- rivals ---------- */

/** What you have against each computer bird, by bird: { [id]: { w: matches you beat it, l: matches it beat you, last: 'w'|'l' } }. */
export function rivalsOf(store) {
  const r = store?.rivals;
  return r && typeof r === 'object' && !Array.isArray(r) ? r : {};
}
/**
 * After a match against the computer: for each computer bird, did you finish ahead of it? places: your place and theirs
 * ({ [lane]: place }, 1 is first; lower is better). bots: [{ k, bird }]. Returns the new record; the old one is not changed.
 */
export function recordRivals(rivals, me, places, bots) {
  const out = { ...rivals };
  for (const b of bots) {
    if (places[me] == null || places[b.k] == null || places[me] === places[b.k]) continue; // level: nothing to remember
    const was = out[b.bird] ?? { w: 0, l: 0, last: '' }, won = places[me] < places[b.k];
    out[b.bird] = { w: Math.min(999, was.w + (won ? 1 : 0)), l: Math.min(999, was.l + (won ? 0 : 1)), last: won ? 'w' : 'l' };
  }
  return out;
}
/**
 * A line as a match against the computer starts: who you are up against, and the one with a score to settle. bots:
 * [{ k, bird, name }]. Empty when there is nothing to say.
 */
export function rivalLine(rivals, bots) {
  const known = bots.filter((b) => rivals[b.bird]?.last);
  const grudge = known.find((b) => rivals[b.bird].last === 'w'), proud = known.find((b) => rivals[b.bird].last === 'l');
  const score = (b) => { const r = rivals[b.bird]; return r.w + r.l > 1 ? ` (${r.w}–${r.l})` : ''; };
  if (grudge) return `${grudge.name} wants revenge: you beat them last time${score(grudge)}`;
  if (proud) return `${proud.name} beat you last time${score(proud)}. Not again!`;
  if (bots.length === 1) return `${bots[0].name}: “${birdById(bots[0].bird).line}”`;
  const names = bots.map((b) => b.name);
  return names.length ? `Up against ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}` : '';
}

/* ---------- a bit of banter ----------
   Now and then a computer bird says something (a quick phrase, phrases.js, by its number), the way a person would: after a
   round it won or lost, or at the end. Only on this phone, from a seeded draw, never too often. */
const SAYS = { won: [11, 12, 7], lost: [4, 3, 9], end: [0, 1, 2], passed: [11, 12], start: [13, 5, 7] }; // Beat that!, Wow!, Let's go! / Nooo!, So close!, Too cocky! / GG!, Rematch?, One more! / Good luck!, Ready?
/** What a computer bird says when `what` happened, or null to keep quiet. r: 0..1. */
export function banter(what, r) {
  const list = SAYS[what];
  if (!list || r > (what === 'end' || what === 'start' ? 0.8 : 0.45)) return null; // not every time
  return list[Math.floor((r / 0.8) * list.length) % list.length];
}
