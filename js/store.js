// Saved progress. Falls back to memory when storage is blocked.
const slot = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('player'); // tests: a second player in the same browser
const KEY = slot ? `cluckstop.v1.${slot}` : 'cluckstop.v1';
const fresh = () => ({ corn: 0, best: 0, bestCm: null, bird: 'hen', runs: 0, sfx: true, music: true, daily: null, streak: 0, lastDaily: null, seen: {}, flaps: 0, rides: 0,
  mode: 'easy', bests: { easy: 0, hard: 0, rush: 0, nest: 0 }, goal: 0, did: null, slams: 0, dodges: 0, steered: 0, running: 0, leaps: 0, told: 0, owned: null, kit: {}, rode: {},
  courses: { best: {}, stars: {}, mine: [] }, name: null, cloud: false, dareSeen: [], tallied: [], lastRun: null });
let data = fresh();
try { data = { ...data, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* keep defaults */ }
data.bests = { ...fresh().bests, ...data.bests };
data.courses = { ...fresh().courses, ...data.courses };
data.bests.easy = Math.max(data.bests.easy, data.best); // from before there were modes
data.told = Math.max(data.told, data.dodges);
export const store = data;
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* memory only */ }
}
