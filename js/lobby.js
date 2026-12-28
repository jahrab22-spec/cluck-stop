// How a duel is set up: how long a match is, which floors, and how many phones online. Chosen before the match, kept for next
// time. Also the little bits of page that show who is in the room and who came where.
import { SIDES, MATCH_LENGTHS, FLOOR_MIXES, MAX_PLAYERS, standings, GAMES, gameOf } from './duo.js';

export const DEFAULT_SETUP = { to: 3, mix: 'mix', seats: 2, game: 'classic' };
/** Choices that are words, not numbers. */
const WORDS = new Set(['mix', 'game']);
/** The saved choices, each one checked, so an old or odd save can't break a match. */
export function setupOf(store) {
  const s = { ...DEFAULT_SETUP, ...(store.duel ?? {}) };
  if (!MATCH_LENGTHS.includes(s.to)) s.to = DEFAULT_SETUP.to;
  if (!FLOOR_MIXES[s.mix]) s.mix = DEFAULT_SETUP.mix;
  if (!(Number.isInteger(s.seats) && s.seats >= 2 && s.seats <= MAX_PLAYERS)) s.seats = DEFAULT_SETUP.seats;
  s.game = s.game === 'turns' ? 'turns' : gameOf(s.game); // Turns is online only, and not a duel game
  return s;
}
/**
 * What a match is, in a few words. Knockout has no "first to": it goes on until one bird is left. With two it is a single
 * round, sudden death; against the computer it is you and three computer birds.
 */
export const describe = (s, online = false) => {
  const floors = s.mix === 'mix' ? '' : `, ${FLOOR_MIXES[s.mix].name.toLowerCase()} floors`, many = online && s.seats > 2 ? `${s.seats} players. ` : '';
  if (s.game === 'turns') return online ? `${many}Turns: 3 Close Call courses, one go each at a time, and everyone watches every go. Lowest total wins.` : 'Turns is for online. On this phone: Classic.';
  if (s.game === 'knockout') return online && s.seats < 3 ? `Knockout with two is sudden death: one round, closest wins${floors}.` : `${many}Knockout: the worst bird each round is out. Last bird standing wins${floors}.`;
  return `${many}${s.game === 'bullseye' ? 'Bullseye, first' : 'First'} to ${s.to} ${s.to === 1 ? 'win' : 'wins'}${floors}.`;
};
/** What a new game is about, a line more for the setup card. Classic needs none. */
export const gameLine = (s, online = false) => (s.game === 'bullseye' ? GAMES.bullseye.line : s.game === 'knockout' && !online ? 'Against the computer it’s you and 3 computer birds. Two thumbs: sudden death.' : '');

/**
 * Every row of buttons with data-set="to|mix|seats|game" inside `root` becomes a choice. Tapping one saves it and calls changed(setup).
 */
export function bindSetup(root, store, save, changed = () => {}) {
  const rows = [...root.querySelectorAll('[data-set]')];
  const paint = () => {
    const s = setupOf(store);
    for (const row of rows) for (const b of row.children) {
      const v = WORDS.has(row.dataset.set) ? b.dataset.v : Number(b.dataset.v), on = s[row.dataset.set] === v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on);
    }
    for (const row of rows) if (row.dataset.set === 'to') row.parentElement.classList.toggle('off', s.game === 'knockout'); // no "first to" in a knockout
  };
  for (const row of rows) {
    row.setAttribute('role', 'radiogroup');
    for (const b of row.children) {
      b.setAttribute('role', 'radio');
      b.addEventListener('click', () => {
        const key = row.dataset.set;
        store.duel = { ...setupOf(store), [key]: WORDS.has(key) ? b.dataset.v : Number(b.dataset.v) };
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
  const list = ko ?? standings(wins, out), tail = (s) => (!ko ? `<i>${s.wins}</i>` : s.round >= 0 ? `<small>out in round ${s.round + 1}</small>` : s.place === 1 ? '<i>👑</i>' : '');
  const rows = list.map((s) => `<li style="--p:${SIDES[s.k].color}"${s.k === me ? ' class="me"' : ''}><b>${s.out ? '–' : s.place}</b><span>${esc(names[s.k] ?? SIDES[s.k].name)}${s.k === me ? ' (you)' : ''}</span>${tail(s)}</li>`);
  return `<ol class="podium">${rows.join('')}</ol>`;
}
/** Who is in the room so far. list: [{ name, bird, away }], the host first. me: your place in it, or -1. */
export function lobbyHtml(list, seats, me = -1) {
  const rows = list.map((p, k) => `<li style="--p:${SIDES[k].color}"${p.away ? ' class="away"' : p.bot ? ' class="bot"' : ''}><i></i><span>${esc(p.name)}${k === me ? ' (you)' : ''}</span><small>${k === 0 ? 'Host' : p.bot ? 'Computer' : p.away ? 'Reconnecting…' : 'Ready'}</small></li>`);
  for (let k = list.length; k < seats; k++) rows.push(`<li class="empty"><i></i><span>Waiting…</span></li>`);
  return rows.join('');
}
