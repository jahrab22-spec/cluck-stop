// Saved progress. Falls back to memory when storage is blocked.
import { migrateBag } from './bag.js';
const slot = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('player'); // tests: a second player in the same browser
const KEY = slot ? `cluckstop.v1.${slot}` : 'cluckstop.v1';
/** 2: bests count jumps. Before that they were points, which a gold or a streak pushed up as well. */
export const SCORING = 2;
const fresh = () => ({ corn: 0, best: 0, bestCm: null, bird: 'hen', runs: 0, sfx: true, music: true, daily: null, streak: 0, lastDaily: null, seen: {}, flaps: 0, rides: 0,
  mode: 'easy', bests: { easy: 0, hard: 0, rush: 0, nest: 0 }, goal: 0, did: null, slams: 0, dodges: 0, steered: 0, running: 0, leaps: 0, told: 0, owned: null, kit: {}, bag: {}, rode: {},
  courses: { best: {}, stars: {}, mine: [] }, name: null, cloud: false, dareSeen: [], tallied: [], lastRun: null, dareRuns: [], scoring: SCORING, oldBests: null, nestBank: 0,
  voiceMute: false, talked: false, talkHints: 0 }); // hold to talk (voice.js): friends' voices muted; has talked once; online games the hint was shown in

/**
 * A save as the game wants it, from whatever was stored (an older game's, or nothing). Old bests were in points, far
 * above what anyone can make in jumps, so they move to `oldBests` (shown once, never in the way of a new best) and the
 * jump bests start again from nothing. The last run kept for a friend dare was in points too: it goes.
 */
export function migrate(saved = {}) {
  const data = { ...fresh(), ...saved };
  data.bests = { ...fresh().bests, ...data.bests };
  data.courses = { ...fresh().courses, ...data.courses };
  data.told = Math.max(data.told, data.dodges);
  Object.assign(data, migrateBag(data)); // what an older save bought for its next run is in the pocket now, to use when you like
  if (Object.keys(saved).length && saved.scoring !== SCORING) {
    data.bests.easy = Math.max(data.bests.easy, data.best ?? 0); // from before there were modes
    const had = Object.values(data.bests).some((n) => n > 0);
    data.oldBests = had ? { ...data.bests } : null;
    data.bests = fresh().bests;
    data.best = 0;
    data.lastRun = null;
    data.scoring = SCORING;
    if (had) data.seen = { ...data.seen, jumps: false }; // say once that the number means jumps now
  }
  return data;
}
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* keep defaults */ }
const data = migrate(saved);
export const store = data;
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* memory only */ }
}
