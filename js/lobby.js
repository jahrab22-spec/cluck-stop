// How a duel is set up: how long a match is, which floors, and how many phones online. Chosen before the match, kept for next
// time. Also the little bits of page that show who is in the room and who came where.
import { SIDES, MATCH_LENGTHS, FLOOR_MIXES, MAX_PLAYERS, standings, GAMES, gameOf } from './duo.js';
import { PACES, paceOf } from './pack.js';

export const DEFAULT_SETUP = { to: 3, mix: 'mix', seats: 2, game: 'classic' };
/** Choices that are words, not numbers. */
const WORDS = new Set(['mix', 'game', 'pace']);
/** Games that are online only, and not duel games: Turns, Endless (pack.js), and the two-phone races. */
const ONLINE_ONLY = new Set(['turns', 'endless', 'rush', 'last']);
/** The two-phone races: one friend, and nothing to set but the game. */
export const RACE_GAMES = new Set(['rush', 'last']);
/** Where Together plays: online, a duel on this phone, against the computer, or pass the phone. */
export const PLACES = ['online', 'duel', 'robot', 'pass'];
/** The game as played there: an online-only game is Classic anywhere else. */
export const gameHere = (s, place) => (place !== 'online' && ONLINE_ONLY.has(s.game) ? 'classic' : s.game);
/** Which setup rows a place and a game use, so nobody is asked anything that doesn't count. */
export function rowsFor(place, game) {
  const duel = place === 'online' || place === 'duel' || place === 'robot';
  return {
    game: duel,
    seats: place === 'pass' || place === 'duel' || (place === 'online' && !RACE_GAMES.has(game)), // the computer picks its own number
    pace: place === 'online' && game === 'endless',
    to: duel && (game === 'classic' || game === 'bullseye'),
    mix: duel && Object.hasOwn(GAMES, game),
  };
}
/** What a game is, in a line or two, so the difference between them is plain before you pick. */
export function blurb(s, place) {
  const g = gameHere(s, place), robot = place === 'robot', first = `First to ${s.to} ${s.to === 1 ? 'win' : 'wins'}.`;
  if (place === 'pass') return 'One phone, three Close Call courses, one go each. Flags show where everyone stopped. Lowest total wins.';
  return {
    classic: `Everyone runs at once. Closest to the edge wins the round. ${first}`,
    bullseye: `A gold line on the plank, somewhere new each round. Closest to it wins, short or long. ${first}`,
    knockout: `The worst bird each round is out. Last bird standing wins.${robot ? ' You and 3 computer birds.' : ''}`,
    stampede: `Everyone on one plank at once, harder every ledge. 3 hearts each: fall and lose one, a gold wins one back.${robot ? ' You and 3 computer birds.' : ' Last bird standing wins.'}`,
    turns: 'Three Close Call courses, one go at a time, and everyone watches every go. Lowest total wins.',
    endless: `Everyone’s own endless run, all at the same time. See everyone’s bird live. Last bird standing wins. ${{ easy: 'Easy: the fox waits.', hard: 'Hard: the fox goes for you.', rush: 'Rush: 60 seconds.' }[paceOf(s.pace)]}`,
    rush: 'Two phones, the same ledges, 60 seconds each, their score live on yours. Most jumps wins.',
    last: 'Two phones, the same Hard ledges at once. Fall or get caught first and you lose.',
  }[g];
}
const NAMES = { turns: 'Turns', endless: 'Endless', rush: 'Rush race', last: 'Last bird' };
/** What will be played online, in one short line for the room. seats: how many the room holds. */
export function summary(s, seats = s.seats) {
  const bits = [NAMES[s.game] ?? GAMES[s.game]?.name ?? 'Classic'];
  if (s.game === 'endless') bits.push(PACES[paceOf(s.pace)].name);
  if (s.game === 'classic' || s.game === 'bullseye') bits.push(`first to ${s.to}`);
  if (Object.hasOwn(GAMES, s.game) && s.mix !== 'mix') bits.push(`${FLOOR_MIXES[s.mix].name.toLowerCase()} floors`);
  bits.push(RACE_GAMES.has(s.game) ? '2 players' : `${seats} players`);
  return bits.join(' · ');
}
/** The saved choices, each one checked, so an old or odd save can't break a match. */
export function setupOf(store) {
  const s = { ...DEFAULT_SETUP, ...(store.duel ?? {}) };
  if (!MATCH_LENGTHS.includes(s.to)) s.to = DEFAULT_SETUP.to;
  if (!FLOOR_MIXES[s.mix]) s.mix = DEFAULT_SETUP.mix;
  if (!(Number.isInteger(s.seats) && s.seats >= 2 && s.seats <= MAX_PLAYERS)) s.seats = DEFAULT_SETUP.seats;
  s.game = ONLINE_ONLY.has(s.game) ? s.game : gameOf(s.game); // Turns, Endless and the races are online only, and not duel games
  if (s.game === 'endless') s.pace = paceOf(s.pace); else delete s.pace; // Endless: Easy, Hard or Rush
  return s;
}
/**
 * What a match is, in a few words. Knockout has no "first to": it goes on until one bird is left. With two it is a single
 * round, sudden death; against the computer it is you and three computer birds.
 */
export const describe = (s, online = false) => {
  const floors = s.mix === 'mix' ? '' : `, ${FLOOR_MIXES[s.mix].name.toLowerCase()} floors`, many = online && s.seats > 2 ? `${s.seats} players. ` : '';
  if (s.game === 'endless') return online ? `${many}Endless, ${PACES[paceOf(s.pace)].name}: the same ledges for everyone, at your own pace. Fall or get caught and you’re out. Last bird standing wins.` : 'Endless is for online. On this phone: Classic.';
  if (s.game === 'turns') return online ? `${many}Turns: 3 Close Call courses, one go each at a time, and everyone watches every go. Lowest total wins.` : 'Turns is for online. On this phone: Classic.';
  if (s.game === 'stampede') return `${many}Stampede: endless ledges, every bird on the same plank, harder every time. 3 hearts each, last bird standing wins${floors}.`;
  if (s.game === 'knockout') return online && s.seats < 3 ? `Knockout with two is sudden death: one round, closest wins${floors}.` : `${many}Knockout: the worst bird each round is out. Last bird standing wins${floors}.`;
  return `${many}${s.game === 'bullseye' ? 'Bullseye, first' : 'First'} to ${s.to} ${s.to === 1 ? 'win' : 'wins'}${floors}.`;
};
/** What a new game is about, a line more for the setup card. Classic needs none. */
export const gameLine = (s, online = false) => (s.game === 'endless' && online ? 'Watch everyone’s ledge and golds live at the top. Once you’re the last bird, pass the best score to win.' : s.game === 'stampede' ? (online ? 'Fall or stop short: lose a heart. Gold: win one back. Points for every stop.' : 'Fall or stop short: lose a heart. Gold wins one back. Against the computer it’s you and 3 computer birds.') : s.game === 'bullseye' ? GAMES.bullseye.line : s.game === 'knockout' && !online ? 'Against the computer it’s you and 3 computer birds. Two thumbs: sudden death.' : '');

/**
 * Every row of buttons with data-set="to|mix|seats|game" inside `root` becomes a choice. Tapping one saves it and calls changed(setup).
 */
export function bindSetup(root, store, save, changed = () => {}, where = () => 'online') {
  const rows = [...root.querySelectorAll('[data-set]')];
  const paint = () => {
    const place = where(), s = setupOf(store);
    s.game = gameHere(s, place); // an online-only game shows as Classic on this phone
    const show = rowsFor(place, s.game);
    for (const row of rows) for (const b of row.children) {
      const v = WORDS.has(row.dataset.set) ? b.dataset.v : Number(b.dataset.v), on = (row.dataset.set === 'pace' ? s.pace ?? 'easy' : s[row.dataset.set]) === v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on);
      if (b.dataset.only) b.hidden = b.dataset.only !== place; // online-only games are only offered online
    }
    for (const row of rows) row.parentElement.hidden = !show[row.dataset.set]; // only the rows that count here, for this game
  };
  for (const row of rows) {
    row.setAttribute('role', 'radiogroup');
    for (const b of row.children) {
      b.setAttribute('role', 'radio');
      b.addEventListener('click', () => {
        const key = row.dataset.set;
        store.duel = { ...(store.duel ?? {}), ...setupOf(store), [key]: WORDS.has(key) ? b.dataset.v : Number(b.dataset.v) }; // a pace is kept for when Endless is picked again
        save();
        paint();
        changed(setupOf(store));
      });
    }
  }
  paint();
  return paint;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/**
 * The end of a match with more than two: who came where. names: one per lane. me: your lane, or -1.
 * ko: a Knockout's order (koStandings), which says when each one went out in place of a count of wins.
 */
export function podiumHtml(wins, names, out = [], me = -1, ko = null) {
  const list = ko ?? standings(wins, out), tail = (s) => (s.pts != null ? `${s.round >= 0 ? `<small>out on ledge ${s.round + 1}</small>` : ''}<i>${s.pts}</i>` : !ko ? `<i>${s.wins}</i>` : s.round >= 0 ? `<small>out in round ${s.round + 1}</small>` : s.place === 1 ? '<i>👑</i>' : '');
  const rows = list.map((s) => `<li style="--p:${SIDES[s.k].color}"${s.k === me ? ' class="me"' : ''}><b>${s.out ? '–' : s.place}</b><span>${esc(names[s.k] ?? SIDES[s.k].name)}${s.k === me ? ' (you)' : ''}</span>${tail(s)}</li>`);
  return `<ol class="podium">${rows.join('')}</ol>`;
}
/**
 * Who is in the room so far. list: [{ name, bird, away }], the host first. me: your place in it, or -1.
 * asked: friends the host invited who aren't here yet, [{ name, how }], shown in the empty seats.
 */
export function lobbyHtml(list, seats, me = -1, asked = []) {
  const rows = list.map((p, k) => `<li style="--p:${SIDES[k].color}"${p.away ? ' class="away"' : p.bot ? ' class="bot"' : ''}><i></i><span>${esc(p.name)}${k === me && p.name !== 'You' ? ' (you)' : ''}</span><small>${k === 0 ? 'Host' : p.bot ? 'Computer' : p.away ? 'Reconnecting…' : 'Ready'}</small></li>`);
  for (let k = list.length; k < seats; k++) {
    const a = asked[k - list.length];
    rows.push(a ? `<li class="empty asked"><i></i><span>${esc(a.name)}</span><small>${esc(a.how)}</small></li>` : `<li class="empty"><i></i><span>Waiting…</span></li>`);
  }
  return rows.join('');
}
