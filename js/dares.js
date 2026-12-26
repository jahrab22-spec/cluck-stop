// Dares between two friends, gathered into one card per friend and level: the back-and-forth on the same ledges (or the
// same Close Call course) reads as one thread, with the level's name, the score to beat and who holds it.
// Pure: no DOM, no Firebase. Works on dares saved before threads existed, because a thread comes only from fields every
// dare already has (who, kind, seed and style, or the course).

const ADJ = ['Windy', 'Sunny', 'Wobbly', 'Crispy', 'Golden', 'Sneaky', 'Fluffy', 'Rocky', 'Misty', 'Breezy', 'Crumbly', 'Lucky', 'Bouncy', 'Frosty', 'Peppery', 'Dizzy'];
const PLACE = ['Gulch', 'Ridge', 'Ledges', 'Hop', 'Drop', 'Run', 'Peak', 'Cliffs', 'Coop', 'Hollow', 'Bluff', 'Steps', 'Rise', 'Edge', 'Perch', 'Dash'];
/** A short name for a run's ledges, the same for the same seed on every phone: "Windy Gulch". */
export function seedName(seed) {
  let h = 2166136261;
  for (const ch of String(seed ?? '')) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return `${ADJ[h % ADJ.length]} ${PLACE[(h >>> 8) % PLACE.length]}`;
}

const kindOf = (d) => d.kind ?? 'score'; // the oldest dares had no kind: they were all scores
/**
 * What a dare's numbers count. A score dare sent since the counter meant jumps says so (`mode: 'jumps'`, a field the
 * Firestore rules already allow). One without it is from before: its numbers are points, and it is played for points.
 */
export const unitOf = (d) => kindOf(d) === 'course' ? 'cm' : d?.mode === 'jumps' ? 'jumps' : 'points';
export const JUMPS = 'jumps';
/** The course without the mark someone set on it: a reply carries a new mark, but it's the same course. */
const courseId = (hash) => String(hash ?? '').replace(/\.\d{1,4}(?=~)/, '');
/** Which level a dare is on. Two dares on the same level between the same two friends are one thread. */
export const levelKey = (d) => kindOf(d) === 'course' ? `course:${courseId(d.course)}` : `score:${d.seed ?? ''}:${d.style ?? 'easy'}${unitOf(d) === 'points' ? ':points' : ''}`; // jumps and old points never share a card
export const threadKey = (d, me) => `${d.from === me ? d.to : d.from}|${levelKey(d)}`;

/** What to call a dare's level: the course's name, or the mode and the run's own name. */
export function levelName(d, { modeName = (s) => s, courseName = () => 'a course' } = {}) {
  if (kindOf(d) === 'course') return courseName(d);
  return `${modeName(d.style ?? 'easy')} · ${seedName(d.seed)}${unitOf(d) === 'points' ? ' (old points dare)' : ''}`;
}

/** "12 jumps", "8.1 cm", or "45 points" on an old dare. `short`: just the number for a score (the history line). */
export const scoreText = (d, n, short = false) => {
  if (n == null || !Number.isFinite(n)) return '–';
  const u = unitOf(d);
  if (u === 'cm') return `${Math.round(n * 10) / 10} cm`;
  if (short) return String(n);
  return u === 'jumps' ? `${n} ${n === 1 ? 'jump' : 'jumps'}` : `${n} ${n === 1 ? 'point' : 'points'}`;
};
/** Something in it you haven't looked at: a dare to you, or how your dare went. */
export const unreadIds = (d, me) => d.from === me ? (d.state === 'played' ? [d.id] : []) : d.state === 'played' ? [] : [`in:${d.id}`];
const LIVE_FOR = 3 * 60000;
export const isLive = (d, now = Date.now()) => d.kind === 'live' && now - (d.at ?? 0) < LIVE_FOR;

/**
 * One card per friend + level, from the inbox (dares sent and got, any order). `seen` holds what you've looked at
 * (the ids from unreadIds). Live invites are not threads: they come back apart, still fresh ones only.
 * A card: { key, friend, kind, level, dares (oldest first), latest, steps, status, toBeat, holder, needs, unread, at }
 * status: 'play' (their dare, yours to beat), 'waiting' (yours, they haven't played), 'won' (you beat theirs),
 * 'lost' (theirs held), 'beaten' (they beat yours), 'held' (yours held).
 */
export function groupDares(list, me, { seen = new Set(), now = Date.now() } = {}) {
  const has = (id) => (seen.has ? seen.has(id) : seen.includes(id));
  const live = [], by = new Map();
  for (const d of list ?? []) {
    if (!d || typeof d !== 'object') continue;
    if (d.kind === 'live') { if (isLive(d, now)) live.push(d); continue; }
    if (d.from !== me && d.to !== me) continue;
    const k = threadKey(d, me);
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(d);
  }
  const cards = [...by.entries()].map(([key, dares]) => {
    dares.sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
    const latest = dares[dares.length - 1], mine = latest.from === me, played = latest.state === 'played';
    const status = !played ? (mine ? 'waiting' : 'play') : mine ? (latest.won ? 'beaten' : 'held') : (latest.won ? 'won' : 'lost');
    // Who holds the level now, and with what
    const theirsWon = played && latest.won;
    const toBeat = theirsWon ? latest.got : latest.target;
    const holder = (theirsWon ? latest.to : latest.from) === me ? 'me' : 'them';
    const unread = dares.some((d) => unreadIds(d, me).some((id) => !has(id)));
    return {
      key, friend: mine ? latest.to : latest.from, kind: kindOf(latest), level: levelKey(latest), dares, latest, steps: steps(dares, me),
      status, toBeat, holder, needs: ['play', 'beaten', 'won', 'lost'].includes(status), unread,
      at: Math.max(...dares.map((d) => Math.max(d.at ?? 0, d.playedAt ?? 0))),
    };
  });
  const rank = (c) => (c.status === 'play' ? 0 : c.status === 'beaten' ? 1 : c.needs ? 2 : 3) - (c.unread ? 0.5 : 0);
  cards.sort((a, b) => rank(a) - rank(b) || b.at - a.at);
  live.sort((a, b) => b.at - a.at);
  return { cards, live };
}

/** The back-and-forth, oldest first: who set what, and who answered with what. A reply repeats the score it answers, so
 * the same player twice in a row is one step (the later one). */
function steps(dares, me) {
  const out = [], better = (a, b) => (kindOf(dares[0]) === 'course' ? a < b : a > b);
  const push = (s) => {
    const last = out[out.length - 1];
    if (last && last.who === s.who) out[out.length - 1] = { ...s, won: s.won ?? last.won };
    else out.push(s);
  };
  for (const d of dares) {
    const who = d.from === me ? 'me' : 'them', prev = out[out.length - 1];
    // a new dare that takes the level back off them (after "Get it back") is a win too
    push({ who, score: d.target, set: true, won: prev && prev.who !== who && prev.won && better(d.target, prev.score) ? true : undefined });
    if (d.state === 'played' && Number.isFinite(d.got)) push({ who: d.to === me ? 'me' : 'them', score: d.got, won: !!d.won });
  }
  return out;
}

/** "You 120 → Sam 130 ✓ → You 140", the last few steps. */
export function historyText(card, them, most = 5) {
  const s = card.steps, cut = s.length > most;
  const parts = s.slice(-most).map((x) => `${x.who === 'me' ? 'You' : them} ${scoreText(card.latest, x.score, true)}${x.won ? ' ✓' : ''}`);
  return `${cut ? '… ' : ''}${parts.join(' → ')}`;
}

/** Badge number: dares waiting for you to play, anything new you haven't looked at, and fresh live invites to you. */
export const needCount = ({ cards, live }, me) => cards.filter((c) => c.status === 'play' || c.unread).length + live.filter((d) => d.to === me).length;

/** Cards with nothing left to do and nothing new: what "Clear finished" takes away. */
export const finished = (c) => c.status !== 'play' && c.status !== 'waiting' && !c.unread;
