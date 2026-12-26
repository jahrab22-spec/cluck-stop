// How a duel is set up: how long a match is, which floors, and how many phones online. Chosen before the match, kept for next
// time. Also the little bits of page that show who is in the room and who came where.
import { SIDES, MATCH_LENGTHS, FLOOR_MIXES, MAX_PLAYERS, standings } from './duo.js';

export const DEFAULT_SETUP = { to: 3, mix: 'mix', seats: 2 };
/** The saved choices, each one checked, so an old or odd save can't break a match. */
export function setupOf(store) {
  const s = { ...DEFAULT_SETUP, ...(store.duel ?? {}) };
  if (!MATCH_LENGTHS.includes(s.to)) s.to = DEFAULT_SETUP.to;
  if (!FLOOR_MIXES[s.mix]) s.mix = DEFAULT_SETUP.mix;
  if (!(Number.isInteger(s.seats) && s.seats >= 2 && s.seats <= MAX_PLAYERS)) s.seats = DEFAULT_SETUP.seats;
  return s;
}
/** What a match is, in a few words. */
export const describe = (s, online = false) => `${online && s.seats > 2 ? `${s.seats} players. ` : ''}First to ${s.to} ${s.to === 1 ? 'win' : 'wins'}${s.mix === 'mix' ? '' : `, ${FLOOR_MIXES[s.mix].name.toLowerCase()} floors`}.`;

/**
 * Every row of buttons with data-set="to|mix|seats" inside `root` becomes a choice. Tapping one saves it and calls changed(setup).
 */
export function bindSetup(root, store, save, changed = () => {}) {
  const rows = [...root.querySelectorAll('[data-set]')];
  const paint = () => {
    const s = setupOf(store);
    for (const row of rows) for (const b of row.children) {
      const v = row.dataset.set === 'mix' ? b.dataset.v : Number(b.dataset.v), on = s[row.dataset.set] === v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on);
    }
  };
  for (const row of rows) {
    row.setAttribute('role', 'radiogroup');
    for (const b of row.children) {
      b.setAttribute('role', 'radio');
      b.addEventListener('click', () => {
        const key = row.dataset.set;
        store.duel = { ...setupOf(store), [key]: key === 'mix' ? b.dataset.v : Number(b.dataset.v) };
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
/** The end of a match with more than two: who came where. names: one per lane. me: your lane, or -1. */
export function podiumHtml(wins, names, out = [], me = -1) {
  const rows = standings(wins, out).map((s) => `<li style="--p:${SIDES[s.k].color}"${s.k === me ? ' class="me"' : ''}><b>${s.out ? '–' : s.place}</b><span>${esc(names[s.k] ?? SIDES[s.k].name)}${s.k === me ? ' (you)' : ''}</span><i>${s.wins}</i></li>`);
  return `<ol class="podium">${rows.join('')}</ol>`;
}
/** Who is in the room so far. list: [{ name, bird, away }], the host first. me: your place in it, or -1. */
export function lobbyHtml(list, seats, me = -1) {
  const rows = list.map((p, k) => `<li style="--p:${SIDES[k].color}"${p.away ? ' class="away"' : ''}><i></i><span>${esc(p.name)}${k === me ? ' (you)' : ''}</span><small>${k === 0 ? 'Host' : p.away ? 'Reconnecting…' : 'Ready'}</small></li>`);
  for (let k = list.length; k < seats; k++) rows.push(`<li class="empty"><i></i><span>Waiting…</span></li>`);
  return rows.join('');
}
