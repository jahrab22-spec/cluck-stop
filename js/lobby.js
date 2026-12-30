// How a duel is set up: how long a match is, which floors, and how many phones online. Chosen before the match, kept for next
// time. Also the little bits of page that show who is in the room and who came where.
import { SIDES, MATCH_LENGTHS, FLOOR_MIXES, MAX_PLAYERS, standings, GAMES, gameOf } from './duo.js';
import { PACES, paceOf, isPackGame } from './pack.js';

export const DEFAULT_SETUP = { to: 3, mix: 'mix', seats: 2, game: 'classic' };
/** Choices that are words, not numbers. */
const WORDS = new Set(['mix', 'game', 'pace']);
/** Games that are online only, and not duel games: Turns, and Endless and the two races (pack.js). */
const ONLINE_ONLY = new Set(['turns', 'endless', 'rush', 'last']);
/** Where those room games are played: online, and against the computer (local.js runs the online game with nobody else in it). */
export const ROOM_PLACES = new Set(['online', 'robot']);
/** The races: Endless's engine with their own win rule (pack.js GAMES), for two to four. */
export const RACE_GAMES = new Set(['rush', 'last']);
/** Where Together plays: online, a duel on this phone, against the computer, or pass the phone. */
export const PLACES = ['online', 'duel', 'robot', 'pass'];
/** The game as played there: a room game is Classic anywhere else (a duel on this phone, pass the phone). */
export const gameHere = (s, place) => (!ROOM_PLACES.has(place) && ONLINE_ONLY.has(s.game) ? 'classic' : s.game);
/** Which setup rows a place and a game use, so nobody is asked anything that doesn't count. */
export function rowsFor(place, game) {
  const duel = place === 'online' || place === 'duel' || place === 'robot';
  return {
    game: duel,
    seats: true, // against the computer too: you pick how many birds, and computer birds fill the other seats
    pace: ROOM_PLACES.has(place) && game === 'endless',
    to: duel && (game === 'classic' || game === 'bullseye'),
    mix: (duel && Object.hasOwn(GAMES, game)) || (ROOM_PLACES.has(place) && (isPackGame(game) || game === 'turns')), // Turns: which courses
  };
}
/* Turns plays Close Call courses, so its "floors" pick which courses are dealt. Plain: grass and hills. Chaos: three or
   more things on one course. Crazy: trampolines, nets, portals, loops and wormholes. Mixed: any of them. No Expert ones. */
const AIRBORNE = (c) => /[tqpo]/.test(c.tiles) || c.plank === 'p';
const PLAIN = (c) => /^[ghd]+$/.test(c.tiles) && 'nsl'.includes(c.plank) && c.weather < 3;
const BUSY = (c) => new Set(c.tiles.replace(/g/g, '')).size + ('nsl'.includes(c.plank) ? 0 : 1) + (c.weather ? 1 : 0) >= 3;
export const TURN_MIXES = { mix: () => true, plain: PLAIN, chaos: BUSY, crazy: AIRBORNE };
/**
 * The courses a game of Turns deals for a mix: `count` of them, at random (rand: 0..1), never Expert. Too few of that kind
 * (or too few an older phone can build, when ok says no to some) and it tops up with any others, so a game always starts.
 */
export function turnsPicks(courses, mix, count, rand = Math.random, ok = () => true) {
  const pool = courses.filter((c) => c.pack !== 'expert' && ok(c)), shuffle = (a) => a.map((c) => [rand(), c]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const want = TURN_MIXES[mix] ?? TURN_MIXES.mix, first = shuffle(pool.filter(want)), rest = shuffle(pool.filter((c) => !want(c)));
  return [...first, ...rest].slice(0, count);
}
/** What a game is, in a line or two, so the difference between them is plain before you pick. */
export function blurb(s, place) {
  const g = gameHere(s, place), robot = place === 'robot', first = `First to ${s.to} ${s.to === 1 ? 'win' : 'wins'}.`;
  const cpu = s.seats > 2 ? ` You and ${s.seats - 1} computer birds.` : ' You and a computer bird.';
  if (place === 'pass') return 'One phone, three Close Call courses, one go each. Flags show where everyone stopped. Lowest total wins.';
  return {
    classic: `Everyone runs at once. Closest to the edge wins the round. ${first}`,
    bullseye: `A gold line on the plank, somewhere new each round. Closest to it wins, short or long. ${first}`,
    knockout: `The worst bird each round is out. Last bird standing wins.`,
    stampede: `Everyone on one plank at once, harder every ledge. 3 hearts each: fall and lose one, a gold wins one back.${robot ? '' : ' Last bird standing wins.'}`,
    turns: 'Three Close Call courses, one go at a time, and everyone watches every go. Lowest total wins.',
    endless: `Everyone’s own endless run, all at the same time. See everyone’s bird live. Last bird standing wins. ${{ easy: 'Easy: the fox waits.', hard: 'Hard: the fox goes for you.', rush: 'Rush: 60 seconds.' }[paceOf(s.pace)]}`,
    rush: 'Everyone’s own 60-second Rush on the same ledges, the others live as ghosts. Most jumps when every clock is out wins.',
    last: 'The same Hard ledges for everyone, at once, the others live as ghosts. Fall or get caught and you’re out. Last bird standing wins.',
  }[g] + (ROOM_PLACES.has(place) && g === 'turns' && s.mix !== 'mix' ? ` ${TURN_LINES[s.mix] ?? ''}` : '') + (robot ? cpu : '');
}
const TURN_LINES = { plain: 'Gentle courses: grass and hills.', chaos: 'Busy courses: three things at once.', crazy: 'Wild courses: trampolines, nets, portals and loops.' };
const NAMES = { turns: 'Turns', endless: 'Endless', rush: 'Rush race', last: 'Last bird' };
/** Floors, in a word or two, or '' for Mixed. Turns has courses, not floors. */
const floorsWord = (s) => (s.mix === 'mix' || !FLOOR_MIXES[s.mix] ? '' : `${FLOOR_MIXES[s.mix].name.toLowerCase()} ${s.game === 'turns' ? 'courses' : 'floors'}`);
/** What will be played online, in one short line for the room. seats: how many the room holds. */
export function summary(s, seats = s.seats) {
  const bits = [NAMES[s.game] ?? GAMES[s.game]?.name ?? 'Classic'];
  if (s.game === 'endless') bits.push(PACES[paceOf(s.pace)].name);
  if (s.game === 'classic' || s.game === 'bullseye') bits.push(`first to ${s.to}`);
  if (floorsWord(s)) bits.push(floorsWord(s));
  bits.push(`${seats} players`);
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
  const fw = floorsWord(s), with_ = fw ? ` On ${fw}.` : '';
  if (s.game === 'endless') return online ? `${many}Endless, ${PACES[paceOf(s.pace)].name}: the same ledges for everyone, at your own pace. Fall or get caught and you’re out. Last bird standing wins.${with_}` : 'Endless is for online. On this phone: Classic.';
  if (s.game === 'rush') return online ? `${many}Rush race: 60 seconds each on the same ledges. Most jumps when every clock is out wins, then most golds.${with_}` : 'Rush race is for online. On this phone: Classic.';
  if (s.game === 'last') return online ? `${many}Last bird: the same Hard ledges at once. Fall or get caught and you’re out. Last bird standing wins.${with_}` : 'Last bird is for online. On this phone: Classic.';
  if (s.game === 'turns') return online ? `${many}Turns: 3 Close Call courses, one go each at a time, and everyone watches every go. Lowest total wins.${with_}` : 'Turns is for online. On this phone: Classic.';
  if (s.game === 'stampede') return `${many}Stampede: endless ledges, every bird on the same plank, harder every time. 3 hearts each, last bird standing wins${floors}.`;
  if (s.game === 'knockout') return online && s.seats < 3 ? `Knockout with two is sudden death: one round, closest wins${floors}.` : `${many}Knockout: the worst bird each round is out. Last bird standing wins${floors}.`;
  return `${many}${s.game === 'bullseye' ? 'Bullseye, first' : 'First'} to ${s.to} ${s.to === 1 ? 'win' : 'wins'}${floors}.`;
};
/** What a new game is about, a line more for the setup card. Classic needs none. */
export const gameLine = (s, online = false) => (s.game === 'rush' && online ? 'A miss costs 3 seconds, a gold buys time. You’re told when someone passes you.' : s.game === 'last' && online ? 'Hold before you land: the fox goes for you. The last one standing wins at once.' : s.game === 'endless' && online ?'Watch everyone’s ledge and golds live at the top. Once you’re the last bird, pass the best score to win.' : s.game === 'stampede' ? (online ? 'Fall or stop short: lose a heart. Gold: win one back. Points for every stop.' : 'Fall or stop short: lose a heart. Gold wins one back. Against the computer it’s you and 3 computer birds.') : s.game === 'bullseye' ? GAMES.bullseye.line : s.game === 'knockout' && !online ? 'Against the computer it’s you and 3 computer birds. Two thumbs: sudden death.' : '');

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
      if (b.dataset.only) b.hidden = !b.dataset.only.split(' ').includes(place); // room games: online, and against the computer
    }
    for (const row of rows) row.parentElement.hidden = !show[row.dataset.set]; // only the rows that count here, for this game
    const label = rows.find((r) => r.dataset.set === 'mix')?.previousElementSibling;
    if (label?.tagName === 'SPAN') label.textContent = s.game === 'turns' ? 'Courses' : 'Floors'; // Turns: the mix picks the courses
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
  const rows = list.map((s) => `<li data-k="${s.k}" style="--p:${SIDES[s.k].color}"${s.k === me ? ' class="me"' : ''}><b>${s.out ? '–' : s.place}</b><span>${esc(names[s.k] ?? SIDES[s.k].name)}${s.k === me ? ' (you)' : ''}</span>${tail(s)}</li>`);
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
