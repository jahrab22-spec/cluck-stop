// Your own reactions online: one emoji at a time, never any text. Checked before it is sent and again when it comes in,
// on the host and on every guest, so all that can ever travel is a single emoji (an 'e' message, as the five old ones do).
import { store, save } from './store.js';

/** The most of your own you keep in the bar, newest first. */
export const MAX_MINE = 3;
/** Longest an emoji may be, in UTF-16 units: a couple kissing, with skin tones, still fits. */
export const MAX_LEN = 16;
/** To pick from in one tap. */
export const SUGGESTED = ['👍', '👏', '🙌', '🎉', '💪', '🤣', '😭', '😬', '🙈', '🤯', '🥳', '😴', '🤔', '😇', '😈', '💀', '👀', '🫣', '❤️', '💩', '🦄', '🍿', '🥚', '🏆'];

// One emoji: a picture (with its skin tone or "as a picture" mark), up to four joined into one (a family, a rainbow flag),
// or a country flag (two letters of the regional alphabet), a keycap (1️⃣ #️⃣), or a tag flag (🏴 + tags, Scotland and the like).
const PIC = '\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier}\\uFE0F?)?';
const ONE = new RegExp(`^(?:${PIC}(?:\\u200D${PIC}){0,3}|\\p{Regional_Indicator}{2}|[#*0-9]\\uFE0F?\\u20E3|\\u{1F3F4}[\\u{E0020}-\\u{E007E}]{1,7}\\u{E007F})$`, 'u');
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
/** The letters as a person sees them: "👨‍👩‍👧" is one. Without Intl.Segmenter, what ONE allows is one already. */
export const graphemes = (s) => (seg ? [...seg.segment(s)].map((g) => g.segment) : [s]);

/** True only for exactly one emoji. Anything else (text, two emoji, markup, a number, an object) is not one. */
export function isEmote(s) {
  if (typeof s !== 'string' || !s.length || s.length > MAX_LEN || !ONE.test(s)) return false;
  return graphemes(s).length === 1;
}

/** What somebody typed or pasted into the box: the last emoji in it, or null. Spaces and text around it don't count. */
export function lastEmote(text) {
  if (typeof text !== 'string') return null;
  const list = graphemes(text.slice(-200)).map((g) => g.trim()).filter(isEmote);
  return list.at(-1) ?? null;
}

/** Your own, as saved: only real emoji, newest first, no repeats, never one of the built-in ones. */
export function mine(built = []) {
  const list = Array.isArray(store.emotes) ? store.emotes : [];
  return list.filter((e, k) => isEmote(e) && !built.includes(e) && list.indexOf(e) === k).slice(0, MAX_MINE);
}
/** Keeps e as your newest (in place of `instead`, if given). Returns the new list. */
export function addMine(e, built = [], instead = null) {
  if (!isEmote(e) || built.includes(e)) return mine(built);
  const was = mine(built), at = instead ? was.indexOf(instead) : -1;
  const list = was.filter((x) => x !== e && x !== instead);
  if (at >= 0) list.splice(Math.min(at, list.length), 0, e); else list.unshift(e);
  store.emotes = list.slice(0, MAX_MINE);
  save();
  return store.emotes;
}
export function dropMine(e, built = []) {
  store.emotes = mine(built).filter((x) => x !== e);
  save();
  return store.emotes;
}

/**
 * The picker: the suggestions, and a box for any emoji off the phone's keyboard. It builds itself the first time.
 * pick(e): chosen. instead: the one of yours being changed (a long press), which can also be removed (drop).
 */
let sheet = null;
export function openPicker({ pick, drop = null, instead = null }) {
  if (!sheet) sheet = makeSheet();
  sheet.open({ pick, drop, instead });
}
export function closePicker() { sheet?.close(); }
export const pickerOpen = () => !!sheet?.el.classList.contains('show');

function makeSheet() {
  const el = document.createElement('div');
  el.id = 'emo';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Add your own reaction');
  el.innerHTML = '<div class="card"><header><h2></h2><button class="btn icon" data-x aria-label="Close"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19" stroke="currentColor" stroke-width="3.400" stroke-linecap="round"/></svg></button></header>'
    + '<div class="emo-grid"></div><div class="row emo-own"><input inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Or type any emoji" aria-label="Any emoji"><button class="btn hot" data-add disabled>Add</button></div>'
    + '<button class="btn emo-drop" data-drop hidden>Remove it</button></div>';
  document.body.append(el);
  const grid = el.querySelector('.emo-grid'), box = el.querySelector('input'), add = el.querySelector('[data-add]'), rm = el.querySelector('[data-drop]');
  let now = null, typed = null;
  grid.append(...SUGGESTED.map((e) => { const b = document.createElement('button'); b.textContent = e; b.onclick = () => done(e); return b; }));
  const done = (e) => { if (!now || !isEmote(e)) return; const p = now.pick; close(); p(e); };
  box.addEventListener('input', () => {
    typed = lastEmote(box.value);
    if (typed && box.value !== typed) box.value = typed; // the box only ever holds the one emoji
    add.disabled = !typed;
  });
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && typed) { e.preventDefault(); done(typed); } });
  add.onclick = () => done(typed);
  rm.onclick = () => { if (!now?.drop) return; const d = now.drop; close(); d(); };
  el.querySelector('[data-x]').onclick = () => close();
  el.addEventListener('pointerdown', (e) => { if (e.target === el) close(); }); // a tap outside the card
  function close() { now = null; el.classList.remove('show'); box.blur(); }
  return {
    el,
    close,
    open(o) {
      now = o;
      typed = null;
      box.value = '';
      add.disabled = true;
      el.querySelector('h2').textContent = o.instead ? `Change ${o.instead}` : 'Your own';
      rm.hidden = !o.drop;
      el.classList.add('show');
    },
  };
}
