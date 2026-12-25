// The course picker, the course maker and the party menu. They only show things and call back into the game.
import { COURSES, TILES, WORLDS, PLANKS, PLANK_KINDS, SPEEDS, WEATHER, STARS, STAR_PAY, starsFor, courseKey, fits, problem, cleanName, MAX_TILES } from './courses.js';
import { store, save } from './store.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const fmt = (cm) => (cm < 10 ? cm.toFixed(1) : String(Math.round(cm)));
const SKY = ['#7fd0f0', '#ffb184', '#8fd8f5', '#ffb6cb', '#a9cdf3', '#4a5cc0', '#a3435a'];

/** A course in one strip: its floors in order, then the plank. */
function strip(c) {
  const s = el('span', 'strip');
  s.style.background = SKY[c.world];
  for (const t of c.tiles) { const i = el('i'); i.style.cssText = `background:${TILES[t].color};flex:${TILES[t].w}`; s.append(i); }
  const p = el('i', `plank ${c.plank}`);
  p.style.flex = c.plank === 's' ? 1 : c.plank === 'l' ? 3 : 2;
  s.append(p);
  return s;
}
const stars = (n) => { const s = el('span', 'stars'); for (let k = 0; k < 3; k++) s.append(el('i', k < n ? 'on' : '', '★')); s.setAttribute('aria-label', `${n} of 3 stars`); return s; };

/** do: { play(course), build(course or null), share(course) } */
export function fillCourses(go) {
  const list = $('c-list');
  list.replaceChildren();
  const add = (c, mine) => {
    const row = el('div', 'course'), b = el('button', 'go'), best = store.courses.best[courseKey(c)];
    const words = el('span', 'words');
    words.append(el('b', '', c.name), el('small', '', best == null ? 'Not landed yet' : `Best ${fmt(best)} cm`));
    b.append(strip(c), words, stars(starsFor(best)));
    b.onclick = () => go.play(c);
    row.append(b);
    if (mine) {
      const edit = el('button', 'mini', 'Edit');
      edit.onclick = () => go.build(c);
      row.append(edit);
    }
    list.append(row);
  };
  for (const c of store.courses.mine) add(c, true);
  for (const c of COURSES) add(c, false);
  const got = COURSES.reduce((a, c) => a + starsFor(store.courses.best[courseKey(c)]), 0);
  $('c-stars').textContent = `${got}/${COURSES.length * 3}`;
  $('c-line').textContent = `Stop as close to the edge as you dare. Stars at ${STARS.join(', ')} cm, and each one pays corn.`;
}

/** The maker. `on.change(course)` redraws the 3D view, `on.test(course)` plays it, `on.leave()` goes back. */
export function openMaker(from, on) {
  const c = { world: 0, plank: 'n', speed: 1, weather: 0, tiles: 'gg', name: '', id: `m${Date.now().toString(36)}`, ...structuredClone(from ?? {}) };
  let at = -1; // the tile you tapped
  const name = $('m-name');
  name.value = c.name;
  name.oninput = () => { c.name = cleanName(name.value); };
  const show = (redraw = true) => {
    const row = $('m-row');
    row.replaceChildren();
    [...c.tiles].forEach((t, k) => {
      const b = el('button', `tile${k === at ? ' sel' : ''}`, TILES[t].name);
      b.style.setProperty('--c', TILES[t].color);
      b.onclick = () => { at = at === k ? -1 : k; show(false); };
      row.append(b);
    });
    for (let k = c.tiles.length; k < MAX_TILES; k++) row.append(el('i', 'slot'));
    $('m-edit').classList.toggle('on', at >= 0);
    $('m-left').disabled = at <= 0;
    $('m-right').disabled = at < 0 || at >= c.tiles.length - 1;
    const bad = problem(c);
    $('m-why').textContent = at >= 0 ? `${TILES[c.tiles[at]].name}: move it or take it out` : bad || (c.cm == null ? 'Try it. Land it once to keep it and share it' : `Yours: ${fmt(c.cm)} cm. Change it or share it`);
    $('m-why').classList.toggle('bad', !!bad && at < 0);
    $('m-test').disabled = !!bad;
    for (const b of $('m-tiles').children) b.disabled = !fits(c, b.dataset.tile);
    $('m-world').lastChild.textContent = WORLDS[c.world];
    $('m-plank').lastChild.textContent = PLANKS[c.plank];
    $('m-speed').lastChild.textContent = SPEEDS[c.speed];
    $('m-weather').lastChild.textContent = WEATHER[c.weather];
    if (redraw) on.change(c, bad);
  };
  const edit = (fn) => () => { on.tap(); fn(); delete c.cm; show(); };
  const move = (by) => { const t = [...c.tiles]; [t[at], t[at + by]] = [t[at + by], t[at]]; at += by; c.tiles = t.join(''); };
  $('m-left').onclick = edit(() => move(-1));
  $('m-right').onclick = edit(() => move(1));
  $('m-out').onclick = edit(() => { c.tiles = c.tiles.slice(0, at) + c.tiles.slice(at + 1); at = -1; });
  const tiles = $('m-tiles');
  tiles.replaceChildren(...Object.entries(TILES).map(([t, info]) => {
    const b = el('button', 'tile', info.name);
    b.dataset.tile = t;
    b.style.setProperty('--c', info.color);
    b.onclick = edit(() => { if (fits(c, t)) { c.tiles = at < 0 ? c.tiles + t : c.tiles.slice(0, at + 1) + t + c.tiles.slice(at + 1); if (at >= 0) at++; } });
    return b;
  }));
  $('m-world').onclick = edit(() => { c.world = (c.world + 1) % WORLDS.length; });
  $('m-plank').onclick = edit(() => { c.plank = PLANK_KINDS[(PLANK_KINDS.indexOf(c.plank) + 1) % PLANK_KINDS.length]; });
  $('m-speed').onclick = edit(() => { c.speed = (c.speed + 1) % SPEEDS.length; });
  $('m-weather').onclick = edit(() => { c.weather = (c.weather + 1) % WEATHER.length; });
  $('m-test').onclick = () => { name.blur(); c.name ||= `Course ${store.courses.mine.length + 1}`; on.test(c); };
  const known = store.courses.mine.some((q) => q.id === c.id);
  $('m-delete').style.display = known ? '' : 'none';
  $('m-delete').textContent = 'Delete';
  $('m-delete').onclick = () => {
    if ($('m-delete').textContent === 'Delete') { $('m-delete').textContent = 'Sure?'; return; }
    store.courses.mine = store.courses.mine.filter((q) => q.id !== c.id);
    save();
    on.leave();
  };
  show();
}

/** Keeps a course you built, once you have landed on it. */
export function keepCourse(c, cm) {
  const { id, name, world, tiles, plank, speed, weather } = c, mine = store.courses.mine, k = mine.findIndex((q) => q.id === id);
  const kept = { id, name: cleanName(name) || 'My course', world, tiles, plank, speed, weather, mine: true, cm: Math.min(cm, c.cm ?? Infinity) };
  if (k >= 0) mine[k] = kept; else mine.unshift(kept);
  mine.length = Math.min(mine.length, 30);
  save();
  return kept;
}
/** Remembers a stop. Returns { best: was it your best, was, stars, pay: corn for stars you didn't have }. */
export function markCourse(c, cm) {
  const key = courseKey(c), q = store.courses, was = q.best[key] ?? null, best = was == null || cm < was;
  if (best) q.best[key] = cm;
  const n = starsFor(cm), had = q.stars[key] ?? 0;
  let pay = 0;
  if (COURSES.some((b) => courseKey(b) === key) && n > had) { for (let k = had; k < n; k++) pay += STAR_PAY[k]; q.stars[key] = n; }
  save();
  return { best, was, stars: n, had: starsFor(was), pay };
}
