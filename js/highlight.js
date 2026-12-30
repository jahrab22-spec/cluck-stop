// Your best slide: on the end card of a run, tap the photo and the run's best stop plays again, filmed like a Close Call
// replay. Only what it takes to play that one go again is kept, never the run frame by frame: which ledge, when you let go
// (ticks on the ledge's own clock), where the run began, and how far the plank's clock had got. Ledges come from the seed
// and physics.js is pure, so main.js builds the same ledge again and the replay (reel.js) runs the same go on it.
// ZERO first, then golds, then the closest; your best slide ever is just the closest. A stop that needed a feather flap is not a clean slide, so it has no replay.

/** 0: ZERO, 1: gold, 2: on the plank. */
const tier = (s) => (s.zero ? 0 : s.gold ? 1 : 2);
/** Is slide a better than slide b? */
export function better(a, b) {
  if (!a || !Number.isFinite(a.cm)) return false;
  if (!b || !Number.isFinite(b.cm)) return true;
  return tier(a) !== tier(b) ? tier(a) < tier(b) : a.cm < b.cm - 1e-9;
}
/** Your best slide ever is simply the closest: across runs a gold tip is bigger on some ledges than on others. */
export const closer = (a, b) => !!a && Number.isFinite(a.cm) && (!b || !Number.isFinite(b.cm) || a.cm < b.cm - 1e-9);
const one = (cm) => (cm < 10 ? cm.toFixed(1) : String(Math.round(cm)));
export const MODE_NAMES = { easy: 'Easy', hard: 'Hard', rush: 'Rush', nest: 'Nest', daily: 'Daily' };
/** "Ledge 23 · Snowline" */
export const placeOf = (s) => `Ledge ${s.i + 1}${s.world ? ` · ${s.world}` : ''}`;
/** "0.4 cm" or "ZERO" */
export const cmText = (s) => (s.zero ? 'ZERO' : `${one(s.cm)}\u00a0cm`); // never "2.4" on one line and "cm" on the next

/**
 * The best slide of the run, and your best slide ever (kept in store.bestSlide). reset: a new run. let: you let go (from
 * letGo), with what the replay needs. landed: that go stopped on the plank. True if it is the run's best slide so far.
 */
export function makeBest(store) {
  let go = null;
  const me = {
    run: null, // the run it belongs to
    best: null, // { i, n, phase, from, lead, cm, gold, zero, world, style, photo }
    was: null, // your best slide ever, before this run
    reset(run) { me.run = run; me.best = null; go = null; me.was = store.bestSlide ? { ...store.bestSlide } : null; },
    let(g) { go = g; },
    landed(s) {
      const g = go;
      go = null;
      if (!g || g.i !== s.i || g.flaps !== s.flaps) return false; // flapped on, or not the go we saw start
      const slide = { ...g, ...s, photo: null };
      if (!better(slide, me.best)) return false;
      me.best = slide;
      if (closer(slide, store.bestSlide)) store.bestSlide = { cm: slide.cm, gold: !!slide.gold, zero: !!slide.zero, style: slide.style, i: slide.i, world: slide.world, at: Date.now() };
      return true;
    },
    /** Beat your best slide ever this run (and you had one before). */
    get record() { return !!me.was && closer(me.best, me.was); },
    /** The line under the end card's photo. */
    caption() {
      const s = me.best;
      if (!s) return { line: 'Your best slide', sub: me.was ? `Best ever ${cmText(me.was)}. Beat it next run!` : 'Land one next time', hot: false };
      return { line: 'Your best slide', sub: me.record ? 'New all-time best!' : me.was ? `${cmText(s)} · best ever ${cmText(me.was)}` : `${cmText(s)} · ledge ${s.i + 1}`, hot: me.record };
    },
    /** The big line at the end of the film. */
    filmLine() { return me.record ? 'New all-time best!' : 'Best slide of the run'; },
    /** The two lines over the video, when it is done. */
    sheet(s) {
      const mode = MODE_NAMES[s.style] ?? '';
      const then = me.record ? `Your best slide ever, beating ${cmText(me.was)}!` : me.was ? `Best ever: ${cmText(me.was)}${me.was.style && MODE_NAMES[me.was.style] ? ` on ${MODE_NAMES[me.was.style]}` : ''}. Beat it next run?` : 'Your best slide of the run';
      return { title: s.zero ? 'ZERO!' : `${one(s.cm)} cm`, line: `${placeOf(s)}${mode ? ` · ${mode}` : ''}  ·  ${then}` };
    },
    share(s, link) {
      const mode = MODE_NAMES[s.style];
      return `🐔 My best slide${mode ? ` on ${mode}` : ''}: ${s.zero ? 'ZERO, 0.0 cm' : `${one(s.cm)} cm`} from the edge, ${placeOf(s).toLowerCase()}. ${link ? `Same ledges, your turn: ${link}` : 'Beat that.'}`;
    },
  };
  return me;
}

/**
 * The photo on the end card, as a button. can: this kind of run has best slides (not a course, a duel or a race).
 * playable: the photo is the best slide, ready to play.
 */
export function paintCard(el, { can, playable, photo, caption }) {
  const line = el.querySelector('b'), sub = el.querySelector('small');
  el.classList.toggle('off', !can);
  el.classList.toggle('play', can && playable);
  el.classList.toggle('none', can && !photo);
  el.hidden = !can && !photo;
  el.disabled = !can;
  el.setAttribute('aria-label', !can ? 'Photo of your closest stop' : playable ? 'Watch your best slide' : 'Your best slide');
  line.textContent = can ? caption.line : '';
  sub.textContent = can ? caption.sub : '';
  sub.classList.toggle('new', can && caption.hot);
}
