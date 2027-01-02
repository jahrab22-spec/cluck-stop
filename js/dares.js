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
  if (u === 'cm') return n >= 0 && n < 0.05 ? (short ? '0.0 ZERO' : '0.0 cm · ZERO') : `${Math.round(n * 10) / 10} cm`; // ZERO: dead on the edge, unbeatable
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

/** How long a dare is kept before it is cleared away (cloud.js deletes it then). */
export const KEEP_FOR = 14 * 864e5;
/**
 * Which list a card goes in. 'turn': yours to play (their dare, or they beat yours and you can get it back).
 * 'wait': you've played, it's on them (your dare they haven't played, or you beat theirs and they can get it back).
 * 'done': settled (a dare held): who won, and a rematch if you like.
 */
export const SECTION = { play: 'turn', beaten: 'turn', waiting: 'wait', won: 'wait', lost: 'done', held: 'done' };
/** Whole days before the dare on a card is cleared away (1 on its last day), or null if it has no time on it. */
export function daysLeft(c, now = Date.now()) {
  const at = c?.latest?.at;
  if (!Number.isFinite(at)) return null;
  return Math.max(0, Math.ceil((at + KEEP_FOR - now) / 864e5));
}
/**
 * The dares in three lists, each in the order to show it. Live invites go in too, as entries with `live: true`
 * (to you: your turn, at the top; from you: waiting). Your turn: live invites, then dares about to run out (soonest
 * first), then newest. Waiting: newest first. Finished: anything new first, then newest.
 */
export function sections({ cards = [], live = [] } = {}, me, { now = Date.now(), soon = 2 } = {}) {
  const out = { turn: [], wait: [], done: [] };
  for (const d of live) (d.to === me ? out.turn : out.wait).push({ key: `live:${d.id}`, live: true, latest: d, friend: d.from === me ? d.to : d.from, mine: d.from === me, at: d.at ?? 0, unread: d.from !== me });
  for (const c of cards) out[SECTION[c.status] ?? 'done'].push(c);
  const urgent = (c) => { if (c.live) return false; const n = daysLeft(c, now); return n != null && n <= soon; };
  out.turn.sort((a, b) => (!!b.live - !!a.live) || (urgent(b) - urgent(a)) || (urgent(a) ? a.latest.at - b.latest.at : 0) || b.at - a.at);
  out.wait.sort((a, b) => b.at - a.at);
  out.done.sort((a, b) => (!!b.unread - !!a.unread) || b.at - a.at);
  return out;
}

/** Badge number: what's your turn, live invites to you included. */
export const needCount = (grouped, me) => sections(grouped, me).turn.length;

/** Settled cards: what "Clear all" on the Finished list takes away. */
export const finished = (c) => SECTION[c.status] === 'done';

/**
 * What a row says, in two short parts: `main` (the score state, bold) and `aside` (who it's on, how long is left, or
 * the two scores, the winner's first), and the one thing to do: 'play', 'join', 'rematch' or null (nothing to do but
 * wait). The row already names the friend, so only a wait names them again. `them`: the friend's name.
 * Live invites (entries from sections) need `raceName`.
 */
export function cardText(c, them, { now = Date.now(), raceName = () => 'Duel', soon = 2 } = {}) {
  const d = c.latest, s = (n) => scoreText(d, n), short = (n) => (unitOf(d) === 'cm' && Number.isFinite(n) ? String(Math.round(n * 10) / 10) : scoreText(d, n, true)); // the unit once: "your 12.3 vs 14.2 cm"
  if (c.live) return c.mine
    ? { main: `You asked for a ${raceName(d.mode)}`, aside: `waiting for ${them}`, act: null }
    : { main: `Wants a ${raceName(d.mode)}, now!`, aside: '', act: 'join' };
  const n = daysLeft(c, now), left = SECTION[c.status] === 'turn' && n != null && n <= soon ? (n <= 1 ? 'last day!' : `${n} days left`) : '';
  switch (c.status) {
    case 'play': return { main: `Beat ${s(c.toBeat)}`, aside: left, act: 'play', urgent: !!left };
    case 'beaten': return { main: `Beat ${s(c.toBeat)}`, aside: left || `they beat your ${short(d.target)}`, act: 'play', urgent: !!left };
    case 'waiting': return { main: `You set ${s(c.toBeat)}`, aside: `waiting for ${them}`, act: null };
    case 'won': return { main: `You beat it with ${s(c.toBeat)}`, aside: `waiting for ${them}`, act: null };
    case 'held': return { main: 'You won', aside: `${short(d.target)} vs ${s(d.got)}`, act: 'rematch' }; // the winner's score first
    default: return { main: 'They won', aside: `${short(d.target)} vs ${s(d.got)}`, act: 'rematch' }; // lost
  }
}

/**
 * The scores you can dare a friend with, best first: one per level (seed and mode), the better one kept, at most `most`.
 * The newest run is always kept, so the one you just played is there even when it is your lowest. `r`: a score dare
 * ({ kind, seed, style, target, mode }), `at` when it was made.
 */
export function keepRun(list, r, { most = 8, at = Date.now() } = {}) {
  const ok = (x) => x && typeof x.seed === 'string' && Number.isFinite(x.target) && x.target > 0;
  const all = (Array.isArray(list) ? list : []).filter(ok);
  if (!ok(r)) return all.slice(0, most);
  const key = (x) => `${x.seed}:${x.style ?? 'easy'}:${x.mode ?? ''}`, same = all.find((x) => key(x) === key(r));
  const fresh = { ...r, at, target: Math.max(r.target, same?.target ?? 0) }; // a worse go on the same ledges keeps the better score
  const rest = all.filter((x) => key(x) !== key(r)).sort((a, b) => b.target - a.target || (b.at ?? 0) - (a.at ?? 0));
  return [fresh, ...rest].slice(0, most).sort((a, b) => b.target - a.target || (b.at ?? 0) - (a.at ?? 0));
}
