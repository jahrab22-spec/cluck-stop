// Quick phrases, online: a fixed list to tap, shown as a speech bubble by the player on every phone. No typed text ever
// travels (phones may belong to kids): a phrase goes as its number in this list, ['q', 'p', number, lane], and is looked up
// again, checked, on every phone. A number nobody knows shows nothing. Add new ones only at the end, so old numbers keep
// their meaning, and an older game simply shows nothing for a number it doesn't have yet.

export const PHRASES = [
  'GG!', 'Rematch?', 'One more!', 'So close!', 'Nooo!', 'Ready?', 'Wait for me', 'Let’s go!',
  'Nice one!', 'Too cocky!', 'Too chicken!', 'Beat that!', 'Wow!', 'Good luck!', 'Hold on…', 'Bye!',
];
/** A phrase number as it arrived: the phrase, or null. Only a whole number in the list will do. */
export function phraseOf(i) {
  return Number.isInteger(i) && i >= 0 && i < PHRASES.length ? PHRASES[i] : null;
}
/** A 'q' message after its kind: ['p', i, lane?]. The phrase number, or null if anything is off. */
export function readPhrase(x) {
  if (!Array.isArray(x) || x[0] !== 'p') return null;
  return phraseOf(x[1]) == null ? null : x[1];
}
/** At most one phrase every this many ms, from a phone and from each sender. */
export const GAP_MS = 900;

/**
 * The room's chat so far, for whoever looked away: newest last, at most `most`. Each entry: { k, name, what, kind, at }.
 * kind: 'phrase' | 'emoji' | 'voice' | 'note' (somebody came, went or is watching).
 */
export function makeChatLog(most = 30) {
  const list = [];
  let seq = 0;
  return {
    add(k, name, what, kind = 'phrase', at = Date.now()) {
      if (typeof what !== 'string' || !what) return null;
      const last = list.at(-1);
      if (last && last.k === k && last.what === what && last.kind === kind && at - last.at < 1500) { last.times = (last.times ?? 1) + 1; last.at = at; last.seq = ++seq; return last; } // the same again: ×2, not another line
      const e = { k, name: String(name ?? ''), what, kind, at, seq: ++seq };
      list.push(e);
      while (list.length > most) list.shift();
      return e;
    },
    clear() { list.length = 0; },
    get list() { return list.slice(); },
    get seq() { return seq; },
  };
}
