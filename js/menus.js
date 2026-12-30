// The course picker, the course maker and the party menu. They only show things and call back into the game.
import { COURSES, PACKS, TILES, WORLDS, PLANKS, PLANK_KINDS, SPEEDS, WEATHER, STARS, STAR_PAY, starsFor, courseKey, fits, problem, cleanName, MAX_TILES, PART, TRICK_STAGES, partsOf } from './courses.js';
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
  p.style.flex = c.plank === 's' ? 1 : 'lkiwq'.includes(c.plank) ? 3 : 2;
  s.append(p);
  return s;
}
const stars = (n) => { const s = el('span', 'stars'); for (let k = 0; k < 3; k++) s.append(el('i', k < n ? 'on' : '', '★')); s.setAttribute('aria-label', `${n} of 3 stars`); return s; };

/** How many stars you have on the built-in courses. */
export const courseStars = () => COURSES.reduce((a, c) => a + starsFor(store.courses.best[courseKey(c)]), 0);

const heading = (name, line, tally, cls = '') => {
  const h = el('div', `pack ${cls}`.trim()), words = el('span');
  words.append(el('b', '', name), el('small', '', line));
  h.append(words, el('em', '', tally));
  return h;
};

/** do: { play(course), build(course or null), share(course) } */
export function fillCourses(go) {
  const list = $('c-list');
  list.replaceChildren();
  const got = courseStars(), bestOf = (c) => store.courses.best[courseKey(c)];
  // A course you have already landed (from a friend's link, say) is never locked away again.
  const open = (c) => got >= PACKS.find((p) => p.id === c.pack).need || bestOf(c) != null;
  const inOrder = PACKS.flatMap((p) => COURSES.filter((c) => c.pack === p.id)).filter(open);
  const next = inOrder.find((c) => bestOf(c) == null) ?? inOrder.find((c) => starsFor(bestOf(c)) < 3);
  const add = (c, mine) => {
    const row = el('div', 'course'), b = el('button', 'go'), best = bestOf(c);
    const words = el('span', 'words'), title = el('b', '', c.name);
    if (c.added && best == null) title.append(el('span', 'tag', 'New'));
    words.append(title, el('small', '', c === next ? (best == null ? 'Play this next' : 'Go for 3 stars') : best == null ? 'Not landed yet' : `Best ${fmt(best)} cm`));
    b.append(strip(c), words, stars(starsFor(best)));
    b.onclick = () => go.play(c);
    if (c === next) row.classList.add('next');
    row.append(b);
    if (mine) {
      const edit = el('button', 'mini', 'Edit');
      edit.onclick = () => go.build(c);
      row.append(edit);
    }
    list.append(row);
  };
  if (store.courses.mine.length) list.append(heading('Yours', 'Courses you built', ''));
  for (const c of store.courses.mine) add(c, true);
  for (const p of PACKS) {
    const all = COURSES.filter((c) => c.pack === p.id), shown = all.filter(open);
    const tally = `${all.reduce((a, c) => a + starsFor(bestOf(c)), 0)}/${all.length * 3} ★`;
    if (got >= p.need) list.append(heading(p.name, p.line, tally));
    else {
      const h = heading(p.name, `Locked. ${p.need - got} more ★ opens ${all.length} courses`, `${got}/${p.need} ★`, 'locked');
      h.style.setProperty('--done', `${Math.round((got / p.need) * 100)}%`);
      list.append(h);
    }
    for (const c of shown) add(c, false);
  }
  $('c-stars').textContent = `${got}/${COURSES.length * 3}`;
  $('c-line').textContent = `Stop as close to the edge as you dare. Stars at ${STARS.join(', ')} cm, and each one pays corn.`;
}

/** Brings the course to play next into view. Call once the list is on screen. */
export function showNext() {
  const list = $('c-list'), row = list.querySelector('.course.next');
  list.scrollTop = 0;
  if (!row) return;
  const low = row.getBoundingClientRect().bottom - list.getBoundingClientRect().top;
  if (low <= list.clientHeight) return;
  let top = row; // show its chapter's heading too, if both fit
  while (top.previousElementSibling && !top.classList.contains('pack')) top = top.previousElementSibling;
  const from = (e) => e.getBoundingClientRect().top - list.getBoundingClientRect().top;
  list.scrollTop = low - from(top) <= list.clientHeight ? from(top) : from(row) - list.clientHeight / 3;
}

/** Old planks' colours on the plank buttons. Stunt planks bring their own (courses.js MAKER_PARTS). */
const PLANK_COLORS = { n: '#d99a55', s: '#e8b778', l: '#b97a3f', h: '#5a3d2b', e: '#ff3d9a', v: '#59607c', p: '#9a6bff', y: '#f2c94c' };
/** A tile's button: a stunt part has its icon and a gold star. */
function tileButton(t, cls = '') {
  const info = TILES[t], b = el('button', `tile${info.stunt ? ' stunt' : ''}${cls ? ` ${cls}` : ''}`, info.stunt ? `${info.icon} ${info.name}` : info.name);
  b.dataset.tile = t;
  b.style.setProperty('--c', info.color);
  return b;
}
/** The maker. `on.change(course)` redraws the 3D view, `on.test(course)` plays it, `on.leave()` goes back. */
export function openMaker(from, on) {
  const c = { world: 0, plank: 'n', speed: 1, weather: 0, tiles: 'gg', name: '', id: `m${Date.now().toString(36)}`, ...structuredClone(from ?? {}) };
  let at = -1; // the tile you tapped
  const name = $('m-name');
  name.value = c.name;
  name.oninput = () => { c.name = cleanName(name.value); };
  let tab = 'lane'; // what the palette shows: the lane's tiles, the planks, or the trick stages to start from
  const show = (redraw = true) => {
    const row = $('m-row');
    row.replaceChildren();
    [...c.tiles].forEach((t, k) => {
      const b = tileButton(t, k === at ? 'sel' : '');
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
    fillPalette();
    $('m-world').lastChild.textContent = WORLDS[c.world];
    $('m-speed').lastChild.textContent = SPEEDS[c.speed];
    $('m-weather').lastChild.textContent = WEATHER[c.weather];
    if (redraw) on.change(c, bad);
  };
  const edit = (fn) => () => { on.tap(); fn(); delete c.cm; show(); };
  const move = (by) => { const t = [...c.tiles]; [t[at], t[at + by]] = [t[at + by], t[at]]; at += by; c.tiles = t.join(''); };
  $('m-left').onclick = edit(() => move(-1));
  $('m-right').onclick = edit(() => move(1));
  $('m-out').onclick = edit(() => { c.tiles = c.tiles.slice(0, at) + c.tiles.slice(at + 1); at = -1; });
  /** The palette for the tab that is open. Tiles go in after the one you tapped, or at the end. */
  const fillPalette = () => {
    const pal = $('m-tiles');
    pal.className = tab;
    for (const b of $('m-tabs').children) { const on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); }
    $('m-tabs').children[0].lastChild.textContent = `${c.tiles.length} of ${MAX_TILES}`;
    $('m-tabs').children[1].lastChild.textContent = PLANKS[c.plank];
    if (tab === 'lane') pal.replaceChildren(...Object.keys(TILES).map((t) => {
      const b = tileButton(t);
      b.disabled = !fits(c, t);
      b.onclick = edit(() => { if (!fits(c, t)) return; c.tiles = at < 0 ? c.tiles + t : c.tiles.slice(0, at + 1) + t + c.tiles.slice(at + 1); if (at >= 0) at++; teach(PART[`tile:${t}`]); });
      return b;
    }));
    if (tab === 'plank') pal.replaceChildren(...PLANK_KINDS.map((k) => {
      const part = PART[`plank:${k}`], b = el('button', `tile${part ? ' stunt' : ''}${k === c.plank ? ' sel' : ''}`, part ? `${part.icon} ${PLANKS[k]}` : PLANKS[k].replace(' plank', ''));
      b.dataset.plank = k;
      b.style.setProperty('--c', part?.color ?? PLANK_COLORS[k]);
      b.onclick = edit(() => { c.plank = k; teach(part); });
      return b;
    }));
    if (tab === 'tricks') pal.replaceChildren(...TRICK_STAGES.map((t) => {
      const part = partsOf(t)[0], b = el('button', 'trick');
      b.append(el('b', '', `${part.icon} ${t.name}`), el('small', '', t.line));
      b.style.setProperty('--c', part.color);
      b.onclick = edit(() => {
        const was = TRICK_STAGES.some((q) => q.name === c.name);
        Object.assign(c, { world: t.world, tiles: t.tiles, plank: t.plank, speed: t.speed, weather: t.weather });
        if (!c.name || was) name.value = c.name = t.name; // your own name stays
        at = -1;
        teach(part, `${t.name} stage! ${part.hint}. Then change anything you like`);
      });
      return b;
    }));
  };
  for (const b of $('m-tabs').children) b.onclick = () => { on.tap(); tab = b.dataset.tab; at = -1; show(false); };
  /** The first time someone picks a stunt part (and on every trick stage), what it does, in a bubble over the panel. */
  let teachTimer = 0;
  const teach = (part, line = null) => {
    if (!part) return;
    const key = `maker:${part.at}:${part.key}`;
    if (!line && store.seen?.[key]) return;
    store.seen ??= {};
    store.seen[key] = true;
    save();
    const t = $('m-teach');
    t.replaceChildren(el('b', '', `${part.icon} ${part.name}`), el('span', '', line ?? `${part.hint}. Try it to see the coach.`));
    t.hidden = false;
    clearTimeout(teachTimer);
    teachTimer = setTimeout(() => { t.hidden = true; }, 6500);
  };
  $('m-teach').hidden = true;
  $('m-teach').onclick = () => { $('m-teach').hidden = true; };
  $('m-world').onclick = edit(() => { c.world = (c.world + 1) % WORLDS.length; });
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
