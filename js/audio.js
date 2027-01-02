// Everything you hear is synthesised here: no audio files to load or license.
let ac = null, master, sfx, music, noise;
let on = { sfx: true, music: true };
let room = null, voices = {};
let skidNode = null, nextBeat = 0, heat = 0, ducking = 1, hushed = 1; // hushed: a friend's voice is playing
let micOpen = false, easeUntil = 0, musicTo = 0; // micOpen: you hold to talk, so the music is right out of the way. easeUntil: come back gently

export const MIC_SFX = 0.1; // sound effects while you hold to talk: low enough that the clip is your voice, not the game
const midi = (n) => 440 * 2 ** ((n - 69) / 12);

export function setAudio(opts) {
  on = { ...on, ...opts };
  if (!ac) return;
  const ease = clock() < easeUntil; // after a voice, or your own mic: back up slowly, not with a jump
  sfx.gain.setTargetAtTime(on.sfx ? 0.9 * (hushed < 1 ? 0.55 : 1) * (micOpen ? MIC_SFX : 1) : 0, ac.currentTime, micOpen ? 0.03 : ease ? 0.2 : 0.02);
  musicTo = on.music && !micOpen ? 0.32 * ducking * hushed : 0;
  music.gain.setTargetAtTime(musicTo, ac.currentTime, micOpen ? 0.04 : hushed < 1 ? 0.08 : ease ? 0.3 : 0.05);
}

/* ---------- keeping the sound alive ----------
   Phones stop an audio context behind the game's back: the app goes to the background, a call or another app
   takes the speaker, headphones come out, the screen locks. It comes back 'suspended' or (iOS) 'interrupted', and
   sometimes a context says 'running' while its clock has stopped and nothing comes out. And iOS only lets it
   start again inside a real tap: on a touch screen that is the finger lifting (touchend, pointerup, click),
   not pointerdown, which is all the game itself listens to. So: try to wake it on every kind of tap and
   whenever the page comes back, and if a context won't wake or has died, throw it away and build a new one. */
let asleep = false, asked = 0, stuck = false, lastT = -1, lastSeen = 0, nextFix = 0, backoff = 4000, rebuilds = 0, ran = false;
const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const visible = () => typeof document === 'undefined' || !document.hidden;

/** Browsers keep sound off until a touch or key press, so call this from one. Safe to call any time. */
export function wakeAudio(tap = false) {
  asleep = false;
  // A tap is the one moment iOS lets a new context start, so a context that ignored the last wake-up is replaced then.
  const ignored = ran && ac && ac.state !== 'running' && asked && clock() - asked > 1000;
  if (ac && (ac.state === 'closed' || (stuck && (tap || clock() > nextFix)) || (tap && ignored))) rebuild();
  if (!ac) initAudio();
  if (!ac || ac.state === 'running') return;
  if (!asked) asked = clock();
  try {
    ac.resume().then(() => { if (ac?.state === 'running') healthy(); }, () => { stuck = true; });
  } catch { stuck = true; }
}
function healthy() { ran = true; asked = 0; stuck = false; backoff = 4000; lastSeen = clock(); lastT = ac.currentTime; }
/** A fresh context, with the same settings, tune and ducking as before. Costs a few frames, so only when needed. */
function rebuild() {
  const old = ac;
  ac = null; feed = null; skidNode = null; band = null;
  try { old?.close?.().catch?.(() => {}); } catch { /* already gone */ }
  rebuilds++; stuck = false; asked = 0;
  nextFix = clock() + backoff; backoff = Math.min(60000, backoff * 2); // don't keep rebuilding while a call holds the speaker
  initAudio();
}
/** Called every frame (from tickMusic): spots a context that stopped by itself, or froze. */
function watch() {
  const now = clock();
  if (asleep || !visible() || !ran) { lastSeen = now; return; } // before the first tap, quiet is normal
  if (ac.state === 'running') {
    if (ac.currentTime !== lastT) { if (asked) healthy(); lastT = ac.currentTime; lastSeen = now; }
    else if (now - lastSeen > 1500) stuck = true; // says running, but its clock has stopped
  } else if (ac.state === 'closed') stuck = true;
  else if (!asked) wakeAudio(); // suspended or interrupted behind our back: ask again (works where the page has been tapped before)
  // asked, and it never came back: the next tap builds a new one (see wakeAudio)
  if (stuck && now > nextFix) wakeAudio();
}
/** For the checks in tools/: what state the sound is in. */
export function audioHealth() { return { state: ac?.state ?? 'none', time: ac?.currentTime ?? 0, stuck, asleep, rebuilds, music: on.music, sfx: on.sfx, ducking, mic: micOpen, musicTo }; }
if (typeof document !== 'undefined' && typeof addEventListener === 'function') {
  const tap = () => { if (!ac || ac.state !== 'running' || stuck) wakeAudio(true); };
  for (const e of ['touchend', 'pointerup', 'click', 'keydown', 'pointerdown', 'mousedown']) addEventListener(e, tap, { capture: true, passive: true });
  const back = () => { if (visible()) wakeAudio(); };
  document.addEventListener('visibilitychange', back);
  addEventListener('pageshow', back); // back from the back/forward cache
  addEventListener('focus', back);
  setInterval(() => { if (ac && clock() - ticked > 150) tickMusic(0.45); }, 150);
}

/** Builds the audio graph. Slow enough to drop frames, so it runs at load. */
export function initAudio() {
  if (ac) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { ac = new AC({ latencyHint: 'interactive' }); } catch { return; }
  const me = ac;
  ac.onstatechange = () => { if (ac !== me) return; if (me.state === 'running') healthy(); else if (ran && !asleep && visible() && me.state !== 'closed') wakeAudio(); };
  master = ac.createDynamicsCompressor();
  master.threshold.value = -16;
  master.ratio.value = 4;
  master.release.value = 0.2;
  master.connect(ac.destination);
  sfx = ac.createGain(); music = ac.createGain();
  // Take the edge off everything above about 3 kHz: that is where phone speakers turn sharp.
  const soft = ac.createBiquadFilter(), warm = ac.createBiquadFilter();
  soft.type = 'highshelf'; soft.frequency.value = 3000; soft.gain.value = -6;
  warm.type = 'lowpass'; warm.frequency.value = 4200; warm.Q.value = 0.4;
  sfx.connect(soft).connect(master);
  music.connect(warm).connect(master);
  room = makeRoom();
  soft.connect(room.small);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setAudio({});
  nextBeat = ac.currentTime + 0.1;
  makeVoices();
  makeBand();
}
/** Everything you hear, as a stream for the replay video. */
let feed = null;
export function audioFeed() {
  if (!ac || !ac.createMediaStreamDestination) return null;
  if (!feed) { feed = ac.createMediaStreamDestination(); master.connect(feed); }
  return feed.stream;
}
export function sleepAudio() { asleep = true; asked = 0; ac?.suspend?.().catch(() => {}); }

/** Two dark echoes, so sounds sit in a space instead of right in your ear. */
function makeRoom() {
  const echo = (time, feedback, bright, level) => {
    const send = ac.createGain(), d = ac.createDelay(1), f = ac.createBiquadFilter(), back = ac.createGain();
    send.gain.value = level; d.delayTime.value = time; f.type = 'lowpass'; f.frequency.value = bright; back.gain.value = feedback;
    send.connect(d).connect(f).connect(master);
    f.connect(back).connect(d);
    return send;
  };
  return { small: echo(0.061, 0.3, 1600, 0.16), big: echo(0.33, 0.34, 1200, 0.22) };
}

function env(g, t, a, peak, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function tone({ type = 'sine', f, f2 = f, t = 0, a = 0.005, d = 0.15, v = 0.3, out = sfx, filter }) {
  const at = ac.currentTime + t;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, at);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), at + a + d);
  env(g, at, a, v, d);
  if (filter) { const b = ac.createBiquadFilter(); b.type = filter[0]; b.frequency.value = filter[1]; b.Q.value = filter[2] ?? 1; o.connect(b).connect(g); } else o.connect(g);
  g.connect(out);
  o.start(at); o.stop(at + a + d + 0.05);
}
function hiss({ f = 2000, f2 = f, q = 1, t = 0, a = 0.003, d = 0.1, v = 0.3, type = 'bandpass', out = sfx }) {
  const at = ac.currentTime + t;
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; s.loop = true;
  b.type = type; b.Q.value = q;
  b.frequency.setValueAtTime(f, at); b.frequency.exponentialRampToValueAtTime(Math.max(30, f2), at + a + d);
  env(g, at, a, v, d);
  s.connect(b).connect(g).connect(out);
  s.start(at, Math.random() * 0.5); s.stop(at + a + d + 0.05);
}

/** A cluck is a short buzzy tone pushed through a throat-shaped filter. */
function cluck(p = 1, t = 0, len = 0.08, v = 0.4) {
  p *= 0.95 + Math.random() * 0.1; // no two clucks quite the same
  tone({ type: 'sawtooth', f: 420 * p, f2: 260 * p, t, a: 0.008, d: len, v, filter: ['bandpass', Math.min(1700, 1050 * p), 2.4] });
  tone({ type: 'triangle', f: 840 * p, f2: 500 * p, t, a: 0.008, d: len * 0.7, v: v * 0.2, filter: ['bandpass', Math.min(2400, 1900 * p), 2.5] });
}

// Every jingle climbs this one scale, moved to the key of the music, so nothing ever clashes with it.
const STEPS = [55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
const chime = (step, t = 0, v = 0.4) => note('mallet', STEPS[Math.min(STEPS.length - 1, step)] + tune.key, ac.currentTime + t, v * 0.5, sfx);
const live = () => ac && (ac.state === 'running' || (ac.state !== 'closed' && asked && clock() - asked < 400));
const run = (fn) => (...a) => { if (live()) fn(...a); };

export const sound = {
  step: run((speed, wood) => { hiss({ f: wood ? 700 : 1000 + speed * 60, q: 1, a: 0.004, d: 0.04, v: 0.1 }); tone({ f: (wood ? 220 : 130) * (0.94 + Math.random() * 0.12), f2: 70, d: 0.05, v: wood ? 0.2 : 0.15 }); }),
  go: run(() => { cluck(1.15, 0, 0.05); cluck(1.45, 0.07, 0.07); }),
  cluck: run((p = 1) => { cluck(p, 0, 0.06, 0.3); }),
  /** Hold to talk: soft and low, nothing sharp. start: the mic is on; send: off it goes; anything else: dropped. */
  pip: run((kind) => {
    if (kind === 'start') tone({ f: 330, f2: 392, a: 0.02, d: 0.1, v: 0.16 });
    else if (kind === 'send') { tone({ f: 392, f2: 330, a: 0.015, d: 0.09, v: 0.14 }); tone({ f: 330, f2: 294, t: 0.09, a: 0.015, d: 0.1, v: 0.12 }); }
    else tone({ f: 262, f2: 196, a: 0.02, d: 0.14, v: 0.14 });
  }),
  /** Cross: two low, soft clucks over a little rumble. Nothing sharp. */
  grumble: run(() => { cluck(0.62, 0, 0.09, 0.24); cluck(0.52, 0.12, 0.13, 0.2); tone({ type: 'triangle', f: 110, f2: 82, a: 0.03, d: 0.3, v: 0.14, filter: ['lowpass', 400, 0.7] }); }),
  hop: run(() => { cluck(1.3, 0, 0.09); hiss({ f: 500, f2: 1500, d: 0.2, v: 0.12 }); }),
  land: run(() => { tone({ f: 170, f2: 60, d: 0.09, v: 0.35 }); hiss({ f: 700, d: 0.06, v: 0.15 }); }),
  safe: run(() => { chime(4, 0, 0.42); chime(5, 0.07, 0.38); }),
  perfect: run((combo) => { const s = 2 + Math.min(5, combo - 1); [0, 2, 3, 5].forEach((n, i) => chime(s + n, i * 0.065, 0.5)); }),
  tension: run((k) => { tone({ f: 82, f2: 50, d: 0.12, v: 0.55 * k }); tone({ f: 74, f2: 46, t: 0.13, d: 0.12, v: 0.4 * k }); }),
  gasp: run(() => { cluck(1.9, 0, 0.14, 0.4); }),
  fall: run(() => {
    tone({ type: 'triangle', f: 880, f2: 140, a: 0.03, d: 1, v: 0.26 });
    for (let i = 0; i < 6; i++) cluck(1.8 - i * 0.17, 0.05 + i * 0.12, 0.08, 0.28 - i * 0.03);
  }),
  poof: run(() => { hiss({ f: 900, f2: 160, d: 0.35, v: 0.5, type: 'lowpass' }); tone({ f: 120, f2: 40, d: 0.25, v: 0.4 }); }),
  growl: run(() => { tone({ type: 'sawtooth', f: 95, f2: 70, a: 0.05, d: 0.35, v: 0.3, filter: ['lowpass', 520, 4] }); }),
  /** Jaws shutting on nothing. */
  snap: run(() => { hiss({ f: 1500, q: 1.2, d: 0.035, v: 0.55 }); tone({ type: 'triangle', f: 420, f2: 120, d: 0.06, v: 0.45 }); tone({ f: 170, f2: 60, t: 0.02, d: 0.12, v: 0.5 }); }),
  yelp: run(() => { cluck(2.1, 0, 0.12, 0.5); cluck(1.5, 0.13, 0.1, 0.4); cluck(1.9, 0.25, 0.14, 0.4); }),
  /** A trick jump: rises with the streak. */
  trick: run((n) => { const s = 1 + Math.min(4, n); [0, 1, 2, 3, 4].forEach((q, i) => chime(s + q, i * 0.065, 0.34)); hiss({ f: 350, f2: 1500, q: 0.7, a: 0.2, d: 0.45, v: 0.24 }); cluck(1.5, 0.02, 0.12, 0.3); }),
  goal: run(() => { [5, 7, 9, 10].forEach((s, i) => chime(s, i * 0.085, 0.46)); [2, 4, 5].forEach((s) => note('keys', STEPS[s] + tune.key, ac.currentTime + 0.34, 0.3, sfx)); }),
  time: run(() => { [0, 0.17, 0.34].forEach((t) => chime(5, t, 0.5)); [2, 4].forEach((s) => note('keys', STEPS[s] + tune.key, ac.currentTime + 0.54, 0.28, sfx)); }),
  chomp: run(() => {
    for (let i = 0; i < 5; i++) { hiss({ f: 1200 + Math.random() * 900, d: 0.06, t: i * 0.09, v: 0.35 }); cluck(1.2 + Math.random() * 0.7, i * 0.09 + 0.03, 0.05, 0.3); }
    sound.growl();
  }),
  saved: run(() => { [2, 4, 5, 7, 9].forEach((s, i) => chime(s, i * 0.06, 0.4)); hiss({ f: 500, f2: 1800, q: 0.7, a: 0.08, d: 0.35, v: 0.14 }); }),
  chili: run(() => { hiss({ f: 350, f2: 1500, q: 0.7, a: 0.05, d: 0.45, v: 0.34 }); tone({ type: 'sawtooth', f: 120, f2: 420, a: 0.03, d: 0.35, v: 0.2, filter: ['lowpass', 900, 1] }); }),
  splash: run(() => { hiss({ f: 1100, f2: 320, q: 0.6, a: 0.008, d: 0.32, v: 0.5 }); for (let i = 0; i < 4; i++) tone({ f: 320 + Math.random() * 300, f2: 820, t: 0.05 + i * 0.05, a: 0.01, d: 0.05, v: 0.14 }); }),
  squelch: run(() => { hiss({ f: 380, f2: 120, q: 2, d: 0.22, v: 0.7, type: 'lowpass' }); tone({ f: 190, f2: 60, d: 0.16, v: 0.35 }); }),
  slip: run(() => { tone({ f: 420, f2: 1050, a: 0.03, d: 0.32, v: 0.2 }); }),
  flap: run(() => { for (let i = 0; i < 3; i++) hiss({ f: 700, f2: 300, d: 0.05, t: i * 0.07, v: 0.4 }); cluck(1.6, 0, 0.07); }),
  clunk: run(() => { tone({ type: 'triangle', f: 170, f2: 75, d: 0.09, v: 0.42 }); hiss({ f: 1100, q: 2, d: 0.04, v: 0.25 }); }),
  gust: run(() => { hiss({ f: 500, f2: 1100, q: 1.5, a: 0.35, d: 0.7, v: 0.22 }); }),
  crack: run(() => { for (let i = 0; i < 4; i++) hiss({ f: 1500 - i * 200, q: 3, d: 0.05, t: i * 0.05, v: 0.2 }); }),
  boing: run(() => { tone({ type: 'triangle', f: 150, f2: 620, a: 0.012, d: 0.32, v: 0.45, filter: ['lowpass', 1500, 0.7] }); tone({ f: 300, f2: 1000, a: 0.012, d: 0.22, v: 0.12 }); cluck(1.5, 0.06, 0.09, 0.32); }),
  twang: run(() => { tone({ type: 'triangle', f: 120, f2: 560, a: 0.012, d: 0.45, v: 0.5, filter: ['lowpass', 1400, 0.7] }); for (let i = 0; i < 6; i++) tone({ f: 260 + i * 70, f2: 340 + i * 95, t: 0.03 + i * 0.06, a: 0.01, d: 0.06, v: 0.15 }); cluck(1.5, 0.1, 0.16, 0.34); hiss({ f: 350, f2: 1300, q: 0.7, a: 0.12, d: 0.5, v: 0.14 }); }),
  slam: run(() => { tone({ f: 130, f2: 34, d: 0.28, v: 0.8 }); hiss({ f: 900, f2: 120, d: 0.22, v: 0.55, type: 'lowpass' }); cluck(0.9, 0.05, 0.12, 0.45); }),
  flop: run(() => { [0, 0.16, 0.29, 0.38].forEach((t, i) => tone({ type: 'triangle', f: 260 - i * 30, f2: 150 - i * 20, t, d: 0.12, v: 0.3 - i * 0.05 })); cluck(0.7, 0.1, 0.16, 0.4); }),
  corn: run((k) => { chime(3 + (k % 10), 0, 0.44); }),
  whoosh: run(() => { hiss({ f: 300, f2: 1700, q: 0.7, a: 0.28, d: 0.5, v: 0.42 }); }),
  fuse: run(() => { hiss({ f: 2600, f2: 3400, q: 1, a: 0.08, d: 0.55, v: 0.2 }); }),
  boom: run(() => { tone({ f: 150, f2: 28, d: 0.6, v: 1 }); hiss({ f: 1600, f2: 90, d: 0.7, v: 0.8, type: 'lowpass' }); hiss({ f: 1800, f2: 400, d: 0.12, v: 0.4 }); cluck(1.8, 0.06, 0.25, 0.4); }),
  /** The clouds part: a slow warm chord opening upwards, over a rush of air. */
  reveal: run(() => { [0, 2, 4].forEach((s, i) => note('keys', STEPS[s] + tune.key, ac.currentTime + i * 0.05, 0.34, sfx)); [2, 4, 5, 7].forEach((s, i) => chime(s, 0.1 + i * 0.1, 0.4)); hiss({ f: 260, f2: 1200, q: 0.6, a: 0.35, d: 0.7, v: 0.32 }); }),
  /** Each ride has its own voice. */
  ride: run((kind) => {
    if (kind === 'plane') { tone({ type: 'sawtooth', f: 70, f2: 118, a: 0.5, d: 4.6, v: 0.16, filter: ['lowpass', 520, 2] }); tone({ type: 'square', f: 35, f2: 59, a: 0.5, d: 4.6, v: 0.1, filter: ['lowpass', 300, 1] }); }
    if (kind === 'whale') { tone({ f: 180, f2: 420, a: 0.3, d: 1.3, v: 0.3 }); tone({ f: 460, f2: 210, t: 1.3, a: 0.2, d: 1.5, v: 0.24 }); tone({ f: 150, f2: 330, t: 3, a: 0.3, d: 1.4, v: 0.24 }); }
    if (kind === 'dragon') { for (const q of [0, 0.02]) tone({ type: 'sawtooth', f: 140 + q * 300, f2: 62, t: q, a: 0.08, d: 1.1, v: 0.26, filter: ['lowpass', 900, 5] }); hiss({ f: 700, f2: 200, a: 0.1, d: 1, v: 0.35 }); }
    if (kind === 'rocket') { hiss({ f: 220, f2: 420, q: 0.6, a: 0.3, d: 4.6, v: 0.6, type: 'lowpass' }); tone({ f: 46, f2: 70, a: 0.3, d: 4.2, v: 0.35 }); }
    if (kind === 'comet') { for (let i = 0; i < 16; i++) chime([5, 7, 8, 9, 10, 9, 8, 7][i % 8], i * 0.16, 0.26); }
    if (kind === 'phoenix') { tone({ type: 'triangle', f: 440, f2: 980, a: 0.1, d: 0.6, v: 0.22 }); hiss({ f: 500, f2: 1500, a: 0.2, d: 1.4, v: 0.35 }); }
    // The newer ones keep low and soft: a clanking lift hill and a rumble, a twang, a breeze.
    if (kind === 'coaster') { for (let i = 0; i < 9; i++) tone({ type: 'triangle', f: 118, f2: 92, t: i * 0.14, a: 0.004, d: 0.06, v: 0.2, filter: ['lowpass', 500, 1] }); hiss({ f: 240, f2: 420, q: 0.6, t: 1.2, a: 0.4, d: 4, v: 0.4, type: 'lowpass' }); tone({ f: 48, f2: 64, t: 1.2, a: 0.4, d: 3.8, v: 0.26 }); }
    if (kind === 'sling') sound.twang();
    if (kind === 'snowboard') { hiss({ f: 420, f2: 260, q: 0.6, a: 0.4, d: 5, v: 0.26, type: 'lowpass' }); tone({ type: 'triangle', f: 98, f2: 82, a: 0.3, d: 1.2, v: 0.14 }); }
    if (kind === 'trampoline') sound.sproing(1);
    if (kind === 'hotair') { hiss({ f: 260, f2: 480, q: 0.6, a: 0.12, d: 1.3, v: 0.3, type: 'lowpass' }); [0, 2, 4].forEach((s, i) => note('keys', STEPS[s] + tune.key, ac.currentTime + 0.3 + i * 0.16, 0.2, sfx)); }
    if (kind === 'swing') { hiss({ f: 300, f2: 700, q: 0.6, a: 0.5, d: 4.5, v: 0.24, type: 'lowpass' }); [0, 2, 4].forEach((s, i) => note('keys', STEPS[s] + tune.key, ac.currentTime + 0.1 + i * 0.12, 0.22, sfx)); }
    // The river's rush under the raft, a bubble blown, and the pogo's first boing: all low and soft.
    if (kind === 'raft') { hiss({ f: 340, f2: 520, q: 0.5, a: 0.4, d: 5.5, v: 0.34, type: 'lowpass' }); tone({ type: 'triangle', f: 72, f2: 64, a: 0.4, d: 5, v: 0.12, filter: ['lowpass', 300, 0.7] }); }
    if (kind === 'bubble') { sound.blow(); [0, 2, 4].forEach((s, i) => note('keys', STEPS[s] + tune.key, ac.currentTime + 0.25 + i * 0.14, 0.2, sfx)); }
    if (kind === 'pogo') sound.sproing(1);
  }),
  /** A trampoline bed throwing you up: a soft, round boing that climbs a little with each good bounce. Low and muffled. */
  sproing: run((n = 1) => { const p = 1 + Math.min(5, n) * 0.12; tone({ type: 'triangle', f: 90 * p, f2: 250 * p, a: 0.01, d: 0.24, v: 0.34, filter: ['lowpass', 760, 0.7] }); tone({ f: 60 * p, f2: 120 * p, a: 0.01, d: 0.18, v: 0.2 }); }),
  /** A soap bubble popping: a small soft low plop, no click. A bigger one for the last. */
  bloop: run((big = 0) => { tone({ type: 'triangle', f: big ? 150 : 210, f2: big ? 70 : 95, a: 0.006, d: big ? 0.16 : 0.09, v: 0.34, filter: ['lowpass', 900, 0.7] }); hiss({ f: 700, f2: 300, q: 0.7, a: 0.004, d: 0.08, v: 0.14, type: 'lowpass' }); }),
  /** Blowing a new bubble round you: a soft breath rising, with a low round note under it. */
  blow: run(() => { hiss({ f: 260, f2: 620, q: 0.6, a: 0.1, d: 0.35, v: 0.24, type: 'lowpass' }); tone({ type: 'triangle', f: 110, f2: 180, a: 0.08, d: 0.3, v: 0.16, filter: ['lowpass', 600, 0.7] }); }),
  /** Coaster brakes: a low, soft rub. */
  brake: run(() => { hiss({ f: 520, f2: 300, q: 0.8, a: 0.03, d: 0.45, v: 0.22, type: 'lowpass' }); tone({ type: 'triangle', f: 92, f2: 70, a: 0.03, d: 0.35, v: 0.2 }); }),
  bonk: run(() => { tone({ type: 'triangle', f: 330, f2: 110, d: 0.11, v: 0.55 }); tone({ f: 620, f2: 590, d: 0.3, v: 0.2 }); hiss({ f: 800, q: 1.5, d: 0.04, v: 0.3 }); cluck(0.75, 0.1, 0.14, 0.45); }),
  ding: run(() => { chime(9, 0, 0.36); }),
  /** A power-up out of your pocket: a soft low whoomp and two warm notes. */
  fire: run(() => { tone({ type: 'triangle', f: 120, f2: 300, a: 0.01, d: 0.2, v: 0.32, filter: ['lowpass', 800, 0.8] }); hiss({ f: 300, f2: 900, q: 0.7, a: 0.04, d: 0.18, v: 0.12 }); [0, 4].forEach((s, i) => chime(s, 0.07 + i * 0.08, 0.36)); }),
  /** A doubled jump: two low notes, one after the other, so you hear the "two". */
  hatch: run(() => { [0, 0.08].forEach((t) => tone({ type: 'triangle', f: 230, f2: 140, t, a: 0.004, d: 0.07, v: 0.26, filter: ['lowpass', 800, 0.7] })); hiss({ f: 600, f2: 300, q: 0.8, t: 0.02, a: 0.004, d: 0.1, v: 0.12, type: 'lowpass' }); [0, 2, 4].forEach((s, i) => chime(s, 0.18 + i * 0.08, 0.34)); }), // the Golden egg: a soft tock-tock of a crack, then three low notes
  twice: run(() => { [2, 2].forEach((s, i) => chime(s + i * 2, i * 0.11, 0.38)); }),
  grow: run((t0 = 0) => { [48, 55, 60, 67].forEach((n, i) => tone({ type: 'sawtooth', f: midi(n), f2: midi(n + 5), t: t0 + i * 0.07, d: 0.16, v: 0.2, filter: ['lowpass', 1400, 2] })); cluck(0.5, t0 + 0.3, 0.22, 0.6); }),
  /** Swallowing the capsule: glug, glug, then it fizzes. */
  gulp: run(() => {
    tone({ f: 260, f2: 105, a: 0.01, d: 0.09, v: 0.55 }); tone({ f: 120, f2: 300, t: 0.1, a: 0.01, d: 0.09, v: 0.5 });
    hiss({ f: 900, f2: 1700, q: 0.8, t: 0.2, a: 0.1, d: 0.7, v: 0.13 });
    for (let i = 0; i < 9; i++) tone({ f: 300 + Math.random() * 260, f2: 620, t: 0.22 + i * 0.07, a: 0.008, d: 0.035, v: 0.1 });
  }),
  /** A prize leaves its hoop and lands in your wings. */
  grab: run((rare) => { hiss({ f: 400, f2: 1400, q: 0.7, a: 0.16, d: 0.14, v: 0.22 }); (rare ? [0, 2, 4, 5, 7, 9] : [2, 4, 7]).forEach((s, i) => chime(s, 0.24 + i * 0.07, 0.46)); [2, 4].forEach((s) => note('keys', STEPS[s] + tune.key, ac.currentTime + 0.3, 0.26, sfx)); }),
  /** Time winding down, or back up. */
  tape: run((up) => { tone({ type: 'triangle', f: up ? 110 : 420, f2: up ? 420 : 90, a: 0.03, d: 0.55, v: 0.34, filter: ['lowpass', 900, 0.8] }); }),
  /** A rubber band taking the strain. */
  stretch: run(() => { tone({ type: 'triangle', f: 90, f2: 330, a: 0.05, d: 0.7, v: 0.3, filter: ['lowpass', 900, 1.5] }); hiss({ f: 260, f2: 620, q: 3, a: 0.1, d: 0.5, v: 0.12 }); }),
  /** Wood on wood, one knock for each pin. */
  pins: run((n) => { for (let i = 0; i < n; i++) { const t = i * 0.035; tone({ type: 'triangle', f: 460 + (i % 3) * 90, f2: 240, t, d: 0.08, v: 0.42 }); hiss({ f: 1300, q: 1.6, t, d: 0.03, v: 0.22 }); } tone({ f: 120, f2: 52, d: 0.18, v: 0.4 }); }),
  cheep: run((n) => { for (let i = 0; i < n; i++) for (const q of [0, 0.09]) tone({ f: 760 + i * 90, f2: 1050 + i * 90, t: i * 0.16 + q, a: 0.012, d: 0.06, v: 0.2 }); }),
  /** Two soft offbeat chords and a bass note under them. */
  // Adoula's: a soft pan sizzle under a warm, satisfied two-note hum. Kept low; no bright tones.
  sizzle: run((t0 = 0) => { hiss({ f: 1500, f2: 900, type: 'lowpass', q: 0.5, t: t0, a: 0.04, d: 0.6, v: 0.13 }); [[0.05, 2], [0.28, 0]].forEach(([t, s]) => tone({ type: 'triangle', f: midi(STEPS[s] + tune.key - 12), f2: midi(STEPS[s] + tune.key - 13), t: t0 + t, a: 0.03, d: 0.26, v: 0.3, filter: ['lowpass', 900] })); }),
  skank: run((t0 = 0) => { for (const [t, v] of [[0.14, 0.34], [0.44, 0.3]]) for (const s of [2, 4, 5]) note('keys', STEPS[s] + tune.key, ac.currentTime + t0 + t, v, sfx); [[0, 0], [0.3, 2], [0.6, 0]].forEach(([t, s]) => tone({ type: 'triangle', f: midi(STEPS[s] + tune.key - 24), t: t0 + t, a: 0.012, d: 0.2, v: 0.42 })); }),
  splat: run(() => { hiss({ f: 700, f2: 180, q: 1, d: 0.16, v: 0.5, type: 'lowpass' }); tone({ f: 240, f2: 80, d: 0.12, v: 0.35 }); hiss({ f: 500, f2: 200, t: 0.12, d: 0.12, v: 0.3, type: 'lowpass' }); }),
  pop: run((k = 0) => { tone({ f: 250 + (k % 5) * 45, f2: 540 + (k % 5) * 40, a: 0.004, d: 0.045, v: 0.3 }); chime(3 + (k % 7), 0.01, 0.26); }),
  /** Two soft whistles and an excited fox. */
  fetch: run(() => { tone({ f: 420, f2: 560, a: 0.03, d: 0.12, v: 0.24 }); tone({ f: 560, f2: 400, t: 0.18, a: 0.03, d: 0.14, v: 0.24 }); cluck(1.1, 0.34, 0.07, 0.4); cluck(1.25, 0.46, 0.08, 0.4); }),
  jet: run((secs = 2.6) => { hiss({ f: 260, f2: 620, q: 0.6, a: 0.25, d: secs, v: 0.55, type: 'lowpass' }); tone({ type: 'sawtooth', f: 60, f2: 105, a: 0.3, d: secs, v: 0.2, filter: ['lowpass', 380, 1] }); cluck(1.7, 0.1, 0.2, 0.35); }),
  stomp: run(() => { tone({ f: 95, f2: 36, d: 0.15, v: 0.65 }); hiss({ f: 300, f2: 90, d: 0.12, v: 0.4, type: 'lowpass' }); }),
  fever: run(() => { [2, 4, 5, 7, 9, 10, 12].forEach((s, i) => chime(s, i * 0.06, 0.4)); [2, 4, 5].forEach((s) => note('keys', STEPS[s] + tune.key, ac.currentTime + 0.42, 0.34, sfx)); hiss({ f: 700, f2: 2400, q: 0.6, a: 0.25, d: 0.5, v: 0.12 }); }),
  /** Contraptions: a motor, a kick, a gulp, splintering wood, a swoop and a creak. */
  belt: run((on) => { const f = on ? 66 : 54; tone({ type: 'sawtooth', f, f2: f * (on ? 1.12 : 0.88), a: 0.08, d: 0.42, v: 0.2, filter: ['lowpass', 340, 1.5] }); for (let i = 0; i < 3; i++) hiss({ f: 420, q: 2, t: i * 0.14, d: 0.04, v: 0.1 }); }),
  boost: run((k) => { const p = 1 + k * 0.19; tone({ type: 'triangle', f: 150 * p, f2: 430 * p, a: 0.015, d: 0.24, v: 0.42, filter: ['lowpass', 1300, 0.8] }); hiss({ f: 300, f2: 1300, q: 0.7, a: 0.04, d: 0.32, v: 0.34 }); chime(3 + k * 2, 0.03, 0.36); }),
  portal: run(() => { tone({ f: 520, f2: 130, a: 0.01, d: 0.14, v: 0.34 }); tone({ f: 130, f2: 560, t: 0.12, a: 0.02, d: 0.2, v: 0.36 }); hiss({ f: 900, f2: 260, q: 1.2, a: 0.02, d: 0.28, v: 0.24 }); cluck(1.5, 0.24, 0.07, 0.26); }),
  smash: run(() => { tone({ f: 150, f2: 40, d: 0.2, v: 0.7 }); hiss({ f: 1300, f2: 180, d: 0.24, v: 0.6, type: 'lowpass' }); for (let i = 0; i < 6; i++) tone({ type: 'triangle', f: 260 + Math.random() * 240, f2: 120, t: 0.02 + i * 0.045 + Math.random() * 0.03, d: 0.05, v: 0.26 - i * 0.025 }); }),
  /** The haystack. Caught: a soft, deep flump. Burst: a warm whoomph of straw. Low and muffled, never sharp. */
  hay: run((burst = false) => {
    if (burst) { tone({ f: 140, f2: 55, a: 0.01, d: 0.22, v: 0.5 }); hiss({ f: 700, f2: 220, q: 0.6, a: 0.01, d: 0.32, v: 0.42, type: 'lowpass' }); hiss({ f: 1100, f2: 500, q: 0.8, t: 0.05, a: 0.04, d: 0.3, v: 0.12 }); }
    else { tone({ f: 120, f2: 60, a: 0.02, d: 0.28, v: 0.48 }); hiss({ f: 520, f2: 180, q: 0.6, a: 0.02, d: 0.4, v: 0.32, type: 'lowpass' }); }
  }),
  /** The barrel: a hollow wooden bonk, then a low rumble as it rolls away. */
  barrel: run(() => {
    tone({ type: 'triangle', f: 196, f2: 98, a: 0.004, d: 0.18, v: 0.5 }); tone({ f: 98, f2: 70, a: 0.005, d: 0.3, v: 0.4 });
    for (let i = 0; i < 4; i++) tone({ type: 'triangle', f: 90 + i * 6, f2: 75, t: 0.16 + i * 0.13, a: 0.02, d: 0.1, v: 0.16 - i * 0.03, filter: ['lowpass', 500, 1] });
  }),
  loop: run(() => { hiss({ f: 260, f2: 1250, q: 0.7, a: 0.45, d: 0.6, v: 0.38 }); tone({ f: 170, f2: 440, a: 0.35, d: 0.5, v: 0.16 }); cluck(1.4, 0.05, 0.16, 0.3); }),
  tip: run(() => { [0, 0.13].forEach((t, i) => tone({ type: 'sawtooth', f: 150 - i * 25, f2: 95 - i * 20, t, a: 0.02, d: 0.16, v: 0.3, filter: ['bandpass', 520, 4] })); tone({ type: 'triangle', f: 420, f2: 150, t: 0.12, a: 0.04, d: 0.5, v: 0.2 }); }),
  tap: run(() => { chime(7, 0, 0.3); }),
  /** ZERO: a soft low thump, a warm chord, and a rising run of mallets. Nothing sharp. */
  zero: run(() => {
    tone({ f: 110, f2: 52, a: 0.01, d: 0.9, v: 0.5 });
    [0, 2, 4].forEach((s) => note('keys', STEPS[s] + tune.key, ac.currentTime + 0.04, 0.4, sfx));
    [0, 2, 4, 5, 7, 9].forEach((s, i) => chime(s, 0.22 + i * 0.1, 0.36));
    [2, 4, 7].forEach((s) => note('keys', STEPS[s] + tune.key, ac.currentTime + 0.86, 0.36, sfx));
  }),
  unlock: run(() => { [2, 4, 5, 7, 9, 10].forEach((s, i) => chime(s, i * 0.09, 0.44)); [2, 4, 5].forEach((s) => note('keys', STEPS[s] + tune.key, ac.currentTime + 0.56, 0.36, sfx)); }),
  /** Rush: the clock freezing over, a soft falling shimmer. */
  freeze: run(() => { [9, 7, 5, 4, 2].forEach((s, i) => chime(s, i * 0.07, 0.36)); hiss({ f: 900, f2: 420, q: 0.7, a: 0.05, d: 0.7, v: 0.12, type: 'lowpass' }); }),
  /** A fuse catching: a low, soft crackle, never a hiss. */
  spark: run(() => { for (let i = 0; i < 5; i++) hiss({ f: 600 + Math.random() * 300, q: 1.2, t: i * 0.05, a: 0.004, d: 0.03, v: 0.16, type: 'lowpass' }); }),
  /** It went out. */
  fizzle: run(() => { hiss({ f: 700, f2: 180, q: 0.7, a: 0.02, d: 0.4, v: 0.26, type: 'lowpass' }); tone({ type: 'triangle', f: 260, f2: 140, a: 0.02, d: 0.3, v: 0.22 }); }),
  tick: run(() => { tone({ f: 760, f2: 600, a: 0.003, d: 0.03, v: 0.1 }); }),
  shutter: run(() => { hiss({ f: 2200, q: 0.8, d: 0.03, v: 0.32 }); hiss({ f: 1500, q: 0.8, d: 0.05, t: 0.07, v: 0.3 }); }),
};

/** Continuous screech while skidding; call with speed 0 to stop. */
export function screech(speed, surface) {
  if (!ac || ac.state !== 'running') return;
  if (!skidNode) {
    if (speed <= 0) return;
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), og = ac.createGain();
    s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = 1.3; g.gain.value = 0;
    o.type = 'triangle'; og.gain.value = 0.07;
    s.connect(b).connect(g); o.connect(og).connect(b); g.connect(sfx);
    s.start(); o.start();
    skidNode = { s, o, b, g };
  }
  const t = ac.currentTime;
  const k = Math.min(1, speed / 7);
  const f = surface === 'ice' ? 1700 : surface === 'water' ? 700 : surface === 'mud' ? 320 : 950;
  skidNode.b.frequency.setTargetAtTime(f * (0.55 + k * 0.6), t, 0.02);
  skidNode.o.frequency.setTargetAtTime(f * 0.45 * (0.6 + k * 0.5), t, 0.02);
  skidNode.g.gain.setTargetAtTime(speed <= 0 ? 0 : (surface === 'ice' ? 0.2 : surface === 'water' ? 0.34 : 0.42) * (0.12 + k * 0.6), t, 0.015);
  if (speed <= 0) { const n = skidNode; skidNode = null; n.s.stop(t + 0.15); n.o.stop(t + 0.15); }
}

/* ---------- music: a little band per world. Drums and bass groove from the start; the hook and the extras join as the streak grows ---------- */

/** The jingle voices. Worked out once and then only re-pitched, so playing them costs next to nothing. */
function makeVoices() {
  const make = (base, secs, wave) => {
    const sr = ac.sampleRate, n = Math.floor(sr * secs), buf = ac.createBuffer(1, n, sr), d = buf.getChannelData(0), w = 2 * Math.PI * midi(base);
    for (let i = 0; i < n; i++) { const t = i / sr; d[i] = wave(w * t, t) * Math.min(1, (n - i) / (sr * 0.05)); }
    return { base, buf };
  };
  const swell = (t, a) => (t < a ? 0.5 - 0.5 * Math.cos((Math.PI * t) / a) : 1); // a rounded start never clicks
  voices = {
    mallet: make(67, 1.1, (p, t) => swell(t, 0.006) * (0.7 * Math.sin(p) * Math.exp(-t * 5) + 0.16 * Math.sin(2 * p) * Math.exp(-t * 7) + 0.2 * Math.sin(3.98 * p) * Math.exp(-t * 14))),
    keys: make(60, 2.2, (p, t) => swell(t, 0.025) * (0.55 * Math.sin(p + (0.35 + 0.9 * Math.exp(-t * 4)) * Math.sin(p)) + 0.18 * Math.sin(2 * p) * Math.exp(-t * 2.5) + 0.07 * Math.sin(4 * p) * Math.exp(-t * 5)) * Math.exp(-t * 1.7) * (1 + 0.06 * Math.sin(t * 28))),
    bass: make(43, 0.8, (p, t) => swell(t, 0.012) * (0.6 * Math.sin(p) + 0.26 * Math.sin(2 * p) + 0.12 * Math.sin(3 * p)) * Math.exp(-t * 3.2)),
  };
}
function note(voice, n, at, v, out = music) {
  const s = ac.createBufferSource(), g = ac.createGain(), q = voices[voice];
  s.buffer = q.buf; s.playbackRate.value = 2 ** ((n - q.base) / 12); g.gain.value = v;
  s.connect(g).connect(out); s.start(at);
}

/* The band's instruments are real synth patches (detuned saws, filter sweeps, noise drums), recorded once at
   load into short samples by an offline audio context, off the main thread. Playing a note is then one buffer
   and one gain, so even a busy chorus costs a phone very little. */
let band = null, drums, pump, top, echo;
function makeBand() {
  drums = ac.createGain(); pump = ac.createGain(); top = ac.createGain();
  drums.connect(music); pump.connect(music); top.connect(music);
  // A dotted-eighth echo, in time with the song, on the hook and the plucks: the shine without any brightness.
  const send = ac.createGain(), d = ac.createDelay(1.5), f = ac.createBiquadFilter(), back = ac.createGain();
  send.gain.value = 0.2; f.type = 'lowpass'; f.frequency.value = 1700; back.gain.value = 0.3;
  send.connect(d).connect(f).connect(music); f.connect(back).connect(d);
  echo = { send, d }; d.delayTime.value = (3 * 60) / tune.bpm / 4;
  top.connect(send);
  // A small, dark room around the band (not the kick's boom: that stays dry and tight).
  try {
    const verb = ac.createConvolver(), pre = ac.createBiquadFilter(), wet = ac.createGain(), sr = ac.sampleRate, n = Math.floor(sr * 0.9), ir = ac.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr, k = 0.5 * Math.exp(-t * 6); lp += (Math.random() * 2 - 1 - lp) * k; x[i] = lp * Math.exp(-t * 5.5); } }
    verb.buffer = ir; pre.type = 'highpass'; pre.frequency.value = 320; wet.gain.value = 0.6;
    pre.connect(verb).connect(wet).connect(music);
    [[pump, 0.16], [top, 0.3], [drums, 0.1]].forEach(([from, v]) => { const g = ac.createGain(); g.gain.value = v; from.connect(g).connect(pre); });
  } catch { /* no room, then */ }
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OAC) return;
  const sr = ac.sampleRate;
  // [name, root note it is recorded at, seconds, patch]
  const list = [
    ['kick', 0, 0.5, kick], ['clap', 0, 0.4, clap], ['snare', 0, 0.32, snare], ['hat', 0, 0.09, hat], ['ohat', 0, 0.5, ohat], ['shaker', 0, 0.14, shaker],
    ['tom', 50, 0.45, tom], ['crash', 0, 2, crash], ['bass', 45, 1.6, bassPatch], ['sub', 45, 2.4, subPatch], ['pluck', 62, 0.9, pluck], ['pluck', 74, 0.9, pluck],
    ['lead', 66, 3, leadPatch], ['lead', 78, 3, leadPatch], ['stab', 60, 1.1, stabPatch], ['pad', 60, 4.6, padPatch],
  ];
  let total = 0;
  const at = list.map(([, , secs]) => { const t = total; total += secs + 0.05; return t; });
  let oc;
  try { oc = new OAC(1, Math.ceil(total * sr), sr); } catch { return; }
  const nb = oc.createBuffer(1, sr, sr); nb.getChannelData(0).set(noise.getChannelData(0));
  list.forEach(([, base, secs, patch], i) => patch(oc, at[i], secs, midi(base), nb));
  const done = (buf) => {
    const all = buf.getChannelData(0), got = {};
    list.forEach(([name, base, secs], i) => {
      const a = Math.floor(at[i] * sr), n = Math.floor(secs * sr), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0);
      d.set(all.subarray(a, a + n));
      let peak = 1e-6; for (let j = 0; j < n; j++) peak = Math.max(peak, Math.abs(d[j]));
      for (let j = 0; j < n; j++) d[j] = (d[j] / peak) * Math.min(1, (n - j) / (sr * 0.01)); // same level for all, no click at the end
      (got[name] ??= []).push({ base, buf: b });
    });
    band = got;
  };
  const p = oc.startRendering(); if (p?.then) p.then(done).catch(() => {}); else oc.oncomplete = (e) => done(e.renderedBuffer);
}

/* -- patches: each one plays a single note into an offline context at time t -- */
const osc = (c, type, f, t, secs, det = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.start(t); o.stop(t + secs); return o; };
const amp = (c, v = 0) => { const g = c.createGain(); g.gain.value = v; return g; };
const filt = (c, type, f, q = 0.7) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
const hush = (c, nb, t, secs) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.start(t, Math.random() * 0.5); s.stop(t + secs); return s; };
/** Attack, then fall towards `rest` with time constant `tau`, then fade out by the end. */
const shape = (g, t, secs, a, tau, rest = 0, top = 1) => { const e = Math.max(a + 0.001, secs - 0.06); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(top, t + a); g.gain.setTargetAtTime(rest, t + a, tau); g.gain.setValueAtTime(rest + (top - rest) * Math.exp(-(e - a) / tau), t + e); g.gain.linearRampToValueAtTime(0, t + secs - 0.002); };

function kick(c, t, secs, _f, nb) {
  const o = osc(c, 'sine', 160, t, secs), g = amp(c);
  o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.07); o.frequency.exponentialRampToValueAtTime(42, t + 0.4);
  shape(g, t, secs, 0.002, 0.11); o.connect(g).connect(c.destination);
  // A knock up where phone speakers can play it, so the kick still punches on a phone.
  const k = osc(c, 'triangle', 320, t, 0.1), kg = amp(c);
  k.frequency.setValueAtTime(320, t); k.frequency.exponentialRampToValueAtTime(110, t + 0.04);
  shape(kg, t, 0.1, 0.001, 0.018, 0, 0.45); k.connect(kg).connect(c.destination);
  const n = hush(c, nb, t, 0.03), ng = amp(c); shape(ng, t, 0.03, 0.001, 0.004, 0, 0.3); n.connect(filt(c, 'lowpass', 2200)).connect(ng).connect(c.destination);
}
function clap(c, t, secs, _f, nb) {
  const n = hush(c, nb, t, secs), g = amp(c), b = filt(c, 'bandpass', 1100, 1.1), b2 = filt(c, 'bandpass', 1750, 1.4), g2 = amp(c, 0.4);
  g.gain.setValueAtTime(0, t);
  for (let i = 0; i < 3; i++) { const s = t + i * 0.011; g.gain.setValueAtTime(1, s); g.gain.setTargetAtTime(0.12, s + 0.001, 0.004); }
  g.gain.setValueAtTime(0.95, t + 0.034); g.gain.setTargetAtTime(0, t + 0.035, 0.055);
  g.gain.setValueAtTime(0, t + secs - 0.01);
  const lp = filt(c, 'lowpass', 2600, 0.5); n.connect(b).connect(g).connect(lp).connect(c.destination); n.connect(b2).connect(g2).connect(g);
  const o = osc(c, 'triangle', 230, t, 0.08), og = amp(c); o.frequency.exponentialRampToValueAtTime(170, t + 0.05); shape(og, t, 0.08, 0.002, 0.02, 0, 0.35); o.connect(og).connect(c.destination);
}
function snare(c, t, secs, _f, nb) {
  const n = hush(c, nb, t, secs), g = amp(c); shape(g, t, secs, 0.002, 0.05);
  n.connect(filt(c, 'lowpass', 3600)).connect(filt(c, 'highpass', 320)).connect(g).connect(c.destination);
  const o = osc(c, 'triangle', 215, t, 0.12), og = amp(c); o.frequency.exponentialRampToValueAtTime(165, t + 0.08); shape(og, t, 0.12, 0.002, 0.035, 0, 0.8); o.connect(og).connect(c.destination);
}
const tick = (tau, f) => (c, t, secs, _f, nb) => { const n = hush(c, nb, t, secs), g = amp(c); shape(g, t, secs, 0.001, tau); n.connect(filt(c, 'bandpass', f, 0.6)).connect(g).connect(c.destination); };
const hat = tick(0.013, 4600), ohat = tick(0.1, 4200);
function shaker(c, t, secs, _f, nb) { const n = hush(c, nb, t, secs), g = amp(c); shape(g, t, secs, 0.014, 0.022); n.connect(filt(c, 'bandpass', 3600, 1.4)).connect(g).connect(c.destination); }
function tom(c, t, secs, f) { const o = osc(c, 'sine', f, t, secs), g = amp(c); o.frequency.setValueAtTime(f * 1.25, t); o.frequency.exponentialRampToValueAtTime(f * 0.75, t + 0.25); shape(g, t, secs, 0.002, 0.1); o.connect(g).connect(c.destination); }
function crash(c, t, secs, _f, nb) { const n = hush(c, nb, t, secs), g = amp(c); shape(g, t, secs, 0.004, 0.45); n.connect(filt(c, 'highpass', 900)).connect(filt(c, 'lowpass', 4500, 0.5)).connect(g).connect(c.destination); }
/** Two detuned saws and a square an octave down, through a filter that opens and closes on each note: a bouncy, rubbery bass. */
function bassPatch(c, t, secs, f) {
  const lp = filt(c, 'lowpass', 1600, 3), g = amp(c);
  lp.frequency.setValueAtTime(1700, t); lp.frequency.setTargetAtTime(300, t + 0.005, 0.075);
  [['sawtooth', f, -7, 0.5], ['sawtooth', f, 7, 0.5], ['square', f / 2, 0, 0.35]].forEach(([w, fr, det, v]) => osc(c, w, fr, t, secs, det).connect(amp(c, v)).connect(lp));
  osc(c, 'sine', f / 2, t, secs).connect(amp(c, 0.5)).connect(g);
  shape(g, t, secs, 0.004, 0.18, 0.55); lp.connect(g).connect(c.destination);
}
/** A round, deep bass with a little grit so phone speakers can still find it. */
function subPatch(c, t, secs, f) {
  const g = amp(c), o = osc(c, 'sine', f / 2, t, secs); o.frequency.setValueAtTime(f * 0.53, t); o.frequency.exponentialRampToValueAtTime(f / 2, t + 0.04);
  o.connect(g); osc(c, 'triangle', f, t, secs).connect(amp(c, 0.35)).connect(g);
  osc(c, 'sawtooth', f, t, secs).connect(filt(c, 'lowpass', 520, 0.7)).connect(amp(c, 0.3)).connect(g);
  shape(g, t, secs, 0.006, 0.7, 0.35); g.connect(c.destination);
}
function pluck(c, t, secs, f) {
  const lp = filt(c, 'lowpass', 3000, 2.5), g = amp(c);
  lp.frequency.setValueAtTime(Math.min(3000, f * 6), t); lp.frequency.setTargetAtTime(f * 1.3, t + 0.003, 0.07);
  osc(c, 'sawtooth', f, t, secs).connect(amp(c, 0.55)).connect(lp); osc(c, 'square', f, t, secs, 9).connect(amp(c, 0.3)).connect(lp); osc(c, 'triangle', f / 2, t, secs).connect(amp(c, 0.4)).connect(lp);
  shape(g, t, secs, 0.002, 0.2); lp.connect(g).connect(c.destination);
}
/** The hook: a soft square and saw an octave over a sine, rounded off by a filter, with a lazy vibrato. */
function leadPatch(c, t, secs, f) {
  const lp = filt(c, 'lowpass', 2000, 0.9), g = amp(c), lfo = osc(c, 'sine', 5.3, t, secs), depth = amp(c);
  lp.frequency.setValueAtTime(Math.min(3000, f * 6.5), t); lp.frequency.setTargetAtTime(Math.min(2200, f * 4), t + 0.01, 0.12);
  depth.gain.setValueAtTime(0, t); depth.gain.setValueAtTime(0, t + 0.25); depth.gain.linearRampToValueAtTime(14, t + 0.7); lfo.connect(depth);
  [['square', f, -4, 0.42], ['sawtooth', f, 5, 0.4], ['sine', f / 2, 0, 0.5], ['triangle', f, 0, 0.4]].forEach(([w, fr, det, v]) => { const o = osc(c, w, fr, t, secs, det); depth.connect(o.detune); o.connect(amp(c, v)).connect(lp); });
  shape(g, t, secs, 0.008, 0.5, 0.75); lp.connect(g).connect(c.destination);
}
function stabPatch(c, t, secs, f) {
  const lp = filt(c, 'lowpass', 2400, 1.6), g = amp(c);
  lp.frequency.setValueAtTime(2600, t); lp.frequency.setTargetAtTime(650, t + 0.004, 0.11);
  [['sawtooth', f, -11, 0.45], ['sawtooth', f, 11, 0.45], ['triangle', f / 2, 0, 0.35]].forEach(([w, fr, det, v]) => osc(c, w, fr, t, secs, det).connect(amp(c, v)).connect(lp));
  shape(g, t, secs, 0.003, 0.28); lp.connect(g).connect(c.destination);
}
function padPatch(c, t, secs, f) {
  const lp = filt(c, 'lowpass', 950, 0.6), g = amp(c), lfo = osc(c, 'sine', 0.35, t, secs), wob = amp(c, 260);
  lfo.connect(wob).connect(lp.frequency);
  [['sawtooth', f, -14, 0.4], ['sawtooth', f, 13, 0.4], ['sawtooth', f * 2, 4, 0.12], ['triangle', f / 2, 0, 0.35]].forEach(([w, fr, det, v]) => osc(c, w, fr, t, secs, det).connect(amp(c, v)).connect(lp));
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.45); g.gain.setValueAtTime(1, t + secs - 0.9); g.gain.linearRampToValueAtTime(0, t + secs - 0.02);
  lp.connect(g).connect(c.destination);
}

/** One note of the band. len (seconds) cuts a held instrument short with a quick release. */
function play(name, n, at, v, len = 0, out = pump) {
  let pick = band?.[name];
  if (!pick) { // the recording isn't ready (or this browser can't make one): fall back to the jingle voices
    const old = { lead: 'mallet', pluck: 'mallet', stab: 'keys', pad: 'keys', bass: 'bass', sub: 'bass', keys: 'keys', mallet: 'mallet' }[name];
    if (!old) return;
    pick = [voices[old]]; if (!/^(keys|mallet)$/.test(name)) v *= 0.7;
  }
  let q = pick[0]; if (n != null) for (const p of pick) if (Math.abs(p.base - n) < Math.abs(q.base - n)) q = p;
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = q.buf; if (n != null && q.base) s.playbackRate.value = 2 ** ((n - q.base) / 12);
  s.connect(g).connect(out);
  if (len) { g.gain.setValueAtTime(v, at); g.gain.setValueAtTime(v, at + len); g.gain.linearRampToValueAtTime(0, at + len + 0.06); s.start(at); s.stop(at + len + 0.08); } else { g.gain.value = v; s.start(at); }
}
/** The kick pushes everything else down for a moment: the pumping, breathing feel of dance music. */
function pumpAt(t, depth) { pump.gain.setTargetAtTime(1 - depth, t, 0.003); pump.gain.setTargetAtTime(1, t + 0.04, 0.075); }

/* -- songs --
   Everything is written in C major and moved to the song's key, so the jingles (STEPS) always fit.
   Chords are scale degrees: '6' is the sixth chord (A minor in C). Each part has one chord per bar.
   Melodies are 16 steps a bar: 1-9 then a-d climb the scale from middle C (8 is the C above), z y x go below it;
   '-' holds the note, '.' is a rest. Bass: R root, O octave, 5 fifth, 3 third. Drums: x hit, o a soft one.
   Fills (the last four steps of a section): s snare, t low tom, h high tom, c clap. */
export const SONGS = [
  { // Meadow: sunny, bouncy electro-pop on four-to-the-floor
    name: 'Sunny Strut', key: 0, bpm: 112, swing: 0.06, lead: 'lead',
    A: ['1', '5', '6', '4'], B: ['4', '5', '3', '6'], C: ['4', '5', '1', '1'], K: ['4', '4', '5', '5'],
    hook: ['8.8.6..8..9.8.6.', '9.9.7..9..a.9.7.', 'a.a.9..7..5-----', '6.5.3.5.6-------'], end: '6.5.6.8.a---8-9-',
    riff: ['..3.5...3.5.8...', '..2.5...2.5.7...', '..3.6...3.6.8...', '..4.6...4.6.8.9.'],
    bass: 'R-.R-.O-..R-5-R.', kick: 'x...x...x...x...', clap: '....x.......x...', hat: 'o.x.o.x.o.x.o.x.', stab: '..x..x....x..x..', fill: 's.ss',
  },
  { // Canyon: a swaggering, swung hip-hop strut in a minor key
    name: 'Dust Devil', key: -3, bpm: 96, swing: 0.2, lead: 'lead',
    A: ['6', '4', '6', '5'], B: ['6', '4', '1', '5'], C: ['4', '4', '6', '6'], K: ['4', '5', '6', '5'],
    hook: ['d---a.b.a-8.6...', 'b-a.8.6-..6.8.a.', 'c---a.8.a.c.a-8-', '9-7.5.....5.7.9.'], end: 'c-b-a-9-7-------',
    riff: ['6..8..a.6..8.a..', '4..6..8.4..6.8..', '6..8..a.6..8.a..', '5..7..9.5..7.9..'],
    bass: 'R-....R-.R..O-..', kick: 'x.....x...x..x..', clap: '....x.......x...', hat: 'x.o.x.o.x.o.x.oo', stab: 'x-......x-.x....', fill: 'c.cc',
  },
  { // High Seas: a jolly jig, marimba hook over a bouncing octave bass
    name: 'Jolly Jig', key: 2, bpm: 120, swing: 0, lead: 'mallet',
    A: ['1', '4', '1', '5'], B: ['6', '4', '1', '5'], C: ['4', '1', '4', '5'], K: ['4', '4', '5', '5'],
    hook: ['6..6.8.a.9.8.6..', '4..4.6.8.9.8.6..', '3..3.5.8.a.8.5..', '7.5.7.9.c---9...'], end: '7.9.c.9.7.5.3.2.',
    riff: ['3.5.8.5.3.5.8.5.', '4.6.8.6.4.6.8.6.', '3.5.8.5.3.5.8.5.', '2.5.7.5.2.5.7.9.'],
    bass: 'R.O.R.O.R.O.5.O.', kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.', stab: '..x...x...x...x.', fill: 'hhtt',
  },
  { // Blossom: lush future-pop, big pumping chords
    name: 'Petal Pop', key: 1, bpm: 116, swing: 0.04, lead: 'lead',
    A: ['6', '4', '5', '1'], B: ['4', '5', '3', '6'], C: ['4', '5', '6', '6'], K: ['4', '4', '5', '5'],
    hook: ['8.9.a-8.9.a-c-a-', '9.a.b-9.a.b-d-b-', 'a-9-7-5-7-9-a---', '8-6-5-3-6-------'], end: '8-6-8-9-a-c-d---',
    riff: ['..a...8...6.8...', '..a...8...6.8...', '..b...9...7.9...', '..a...8...5.8...'],
    bass: 'R-.R-.R-..R-.R-.', kick: 'x.....x...x.....', clap: '....x.......x...', hat: 'o.x.o.x.o.x.o.x.', stab: 'x-.x-.x-..x-.x-.', fill: 'ssss',
  },
  { // Snowline: chilled tropical bounce, plucked hook on a 3-3-2 rhythm
    name: 'Frost Bounce', key: -2, bpm: 106, swing: 0.05, lead: 'pluck',
    A: ['1', '5', '6', '4'], B: ['6', '4', '1', '5'], C: ['4', '1', '5', '6'], K: ['4', '4', '5', '5'],
    hook: ['a..8..6...8.a...', '8..6..4...6.8...', 'c..a..8...a.c...', 'b-a-9---7-9-----'], end: '9..7..5...7.9.b.',
    riff: ['5..8..a...8.....', '5..7..9...7.....', '6..8..a...8.....', '6..8..b...8.....'],
    bass: 'R-.R-.R-..R-O-..', kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.', stab: '..x...x...x...x.', stabVoice: 'keys', fill: 'tths',
  },
  { // Midnight: smooth, late-night hip-hop with a deep bass and rolling hats
    name: 'Neon Hop', key: 4, bpm: 100, swing: 0.14, lead: 'lead', bassVoice: 'sub',
    A: ['6', '6', '4', '5'], B: ['6', '4', '1', '5'], C: ['4', '4', '6', '6'], K: ['4', '5', '4', '5'],
    hook: ['a---c-a-8-6-8---', '8---9-8-6---5-6-', 'a---c-a-9-8-a---', '9---7---5-------'], end: '9-b-a-9-7-9-c---',
    riff: ['3.6.a...8...6...', '3.6.a...c...a...', '4.6.8...b...8...', '5.7.9...b...9...'],
    bass: 'R-------..R-.R--', kick: 'x.........x..x..', clap: '........x.......', hat: 'x.o.x.oox.o.x.ox', stab: 'x-......x-......', stabVoice: 'keys', fill: 'ssss',
  },
  { // Ember: a fast, driving electro rush
    name: 'Lava Rush', key: -1, bpm: 126, swing: 0, lead: 'lead',
    A: ['6', '5', '4', '3'], B: ['2', '5', '1', '6'], C: ['4', '5', '6', '6'], K: ['4', '4', '5', '5'],
    hook: ['9.9.b.9.d.b.9.b.', '9.9.b.9.c.b.9.7.', 'a.a.c.a.8.a.c.a.', '8.6.8.a.d---a---'], end: '8.6.3.6.8.a.c.d.',
    riff: ['6.6a6.6a6.6a6.a.', '5.595.595.595.9.', '4.484.484.484.8.', '3.373.373.373.7.'],
    bass: 'R.R.R.R.R.R.R.O.', kick: 'x...x...x...x.o.', clap: '....x.......x...', hat: '..x...x...x...x.', stab: 'x..x..x...x.x...', fill: 'hsts',
  },
];
/** A song is a short intro, then: groove, hook, groove, breakdown, build, hook, round again. */
export const FORM = [['I', 2], ['A', 8], ['B', 8], ['A', 8], ['C', 4], ['K', 4], ['B', 8]];
const HOOK = FORM.length - 1;
const MAJ = [0, 2, 4, 5, 7, 9, 11];
const deg = (d) => MAJ[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
const wrap = (n, lo) => lo + ((((n - lo) % 12) + 12) % 12);
const MEL = '123456789abcd';
const tone2midi = (ch, key) => 60 + key + deg(ch >= 'x' ? 'zyx'.indexOf(ch) * -1 - 1 : MEL.indexOf(ch));
/** Where a chord's notes sit: close voicing in the middle for the keys, a bass root low down. */
function chordOf(sym, key) {
  const d = +sym[0] - 1, pcs = [0, 2, 4].map((i) => deg(d + i) + key);
  return { tones: pcs.map((p) => wrap(p, 55)).sort((a, b) => a - b), high: pcs.map((p) => wrap(p, 67)).sort((a, b) => a - b), root: wrap(pcs[0], 40), third: deg(d + 2) - deg(d), fifth: deg(d + 4) - deg(d) };
}
const held = (s, i) => { let n = 1; while (s[i + n] === '-') n++; return n; };

let tune = SONGS[0], coming = null;
let sec = 0, sb = 0, q = 0, hot = 0, calm = false, fresh = true;
/** Which world's song to play. It changes on the next bar, so it never trips over itself. */
export function setTune(i, now) {
  const s = SONGS[((i % SONGS.length) + SONGS.length) % SONGS.length];
  if (tune === s) { coming = null; return; }
  coming = s; if (now) { start(s); }
}
function start(s) {
  tune = s; coming = null; sec = 0; sb = 0; q = 0; fresh = true;
  if (echo) echo.d.delayTime.setTargetAtTime((3 * 60) / s.bpm / 4, ac.currentTime, 0.05);
}

export function setHeat(h) { heat = h; }
let pace = 1;
/** Slow motion slows the band down too. */
export function setPace(k) { pace = k; }
/** Plays what fn plays, quieter: what you hear of somebody else's run while you watch it (spectate.js). */
let far = null, farOf = null;
export function softly(fn, k = 0.4) {
  if (!live()) return;
  if (!far || farOf !== sfx) { far = ac.createGain(); far.connect(sfx); farOf = sfx; }
  far.gain.value = k;
  const was = sfx;
  sfx = far;
  try { fn(); } finally { sfx = was; }
}
export function duck(k) { ducking = k; if (ac) setAudio({}); }
/** A friend's voice is playing: the music steps right back and the effects a little, then come back. */
export function hushFor(on) { if (!on && hushed < 1) easeUntil = clock() + 1500; hushed = on ? 0.2 : 1; if (ac) setAudio({}); }

/* ---------- your own mic ----------
   Holding to talk takes the music right out (iPhones kept playing it under your voice, and into the clip). Phones also move
   their sound into a "call" while a mic is open: Android onto a thin, mono line, iPhone into its play-and-record session.
   So the music stays out until the mic is shut, the phone gets a moment to leave the call, its sound is nudged back onto
   the normal speaker path, and only then does the music fade back in. */
let micBack = 0, sessionWas = null;
export const MIC_SETTLE = 350; // ms between the mic shutting and the music coming back
/** The browser's audio session (Safari 16.4+), or null. */
const session = () => (typeof navigator !== 'undefined' && navigator.audioSession && 'type' in navigator.audioSession ? navigator.audioSession : null);
const android = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent ?? '');
/** on: the mic is about to open (call it before asking for it), or is open. off: it has been shut, every track stopped. */
export function micHush(on) {
  clearTimeout(micBack);
  micBack = 0;
  const s = session();
  if (on) {
    if (!micOpen && s) { try { sessionWas = s.type; s.type = 'play-and-record'; } catch { sessionWas = null; } }
    micOpen = true;
    if (ac) setAudio({});
    return;
  }
  if (!micOpen) return;
  if (s && sessionWas != null) { try { s.type = sessionWas; } catch { /* leave it */ } sessionWas = null; } // back to plain playback
  micBack = setTimeout(() => {
    micBack = 0;
    reroute();
    micOpen = false;
    easeUntil = clock() + 2000;
    if (ac) setAudio({});
  }, MIC_SETTLE);
}
/** Android: pause and resume the sound, so its output opens again on the media path, not the call's. */
function reroute() {
  if (!ac || ac.state !== 'running' || !android()) return;
  const me = ac;
  try {
    me.suspend().then(() => (ac === me && !asleep ? me.resume() : null)).then(() => { if (ac === me && me.state === 'running') healthy(); }, () => { stuck = true; });
  } catch { /* an old browser: leave it */ }
}
/** For the checks in tools/ and the tests. */
export const micState = () => ({ open: micOpen, coming: !!micBack, session: session()?.type ?? null });
/**
 * Plays a voice clip through the game's own sound, for a kind of clip the voice element can't play (Safari and a webm,
 * say). Resolves to { stop(), done } or null if it can't be decoded.
 */
export async function playBytes(bytes) {
  if (!ac) return null;
  let buf;
  try { buf = await ac.decodeAudioData(bytes.slice().buffer); } catch { return null; }
  const s = ac.createBufferSource();
  s.buffer = buf;
  s.connect(master);
  const done = new Promise((ok) => { s.onended = ok; });
  s.start();
  return { stop() { try { s.stop(); } catch { /* ended */ } }, done };
}
/** Menus and the results screen get a gentler arrangement of the same song. */
const menu = () => { const s = typeof document !== 'undefined' && document.body?.dataset.screen; return !!s && s !== 'play'; };

let ticked = 0;
/** Call every frame. When frames stop (the pause screen holds the picture still), a slower timer takes over,
   looking further ahead, so the band plays on quietly and the watchdog keeps watching. */
export function tickMusic(ahead = 0.12) {
  if (!ac) return;
  if (ahead === 0.12) ticked = clock();
  watch();
  if (!ac || ac.state !== 'running') return;
  if (nextBeat < ac.currentTime - 0.3) nextBeat = ac.currentTime + 0.05;
  while (nextBeat < ac.currentTime + ahead) {
    if (q === 0) newBar();
    if (q % 4 === 0) calm = menu();
    const step = 60 / (tune.bpm + hot * 2) / 4 / pace;
    const t = Math.max(ac.currentTime, nextBeat + (q % 2 ? step * tune.swing : 0));
    if (on.music) (calm ? gentle : groove)(t, step);
    nextBeat += step;
    if (++q === 16) { q = 0; if (++sb >= FORM[sec][1]) { sb = 0; sec = sec + 1 >= FORM.length ? 1 : sec + 1; } }
  }
}
function newBar() {
  if (coming) start(coming);
  const was = hot; hot = Math.max(0, Math.min(4, Math.floor(heat)));
  // Gold fever drops straight into the hook, whatever the band was playing.
  if (hot === 4 && was < 4 && !fresh && !calm && FORM[sec][0] !== 'B') { sec = HOOK; sb = 0; }
  fresh = false;
}

const vary = () => 0.9 + Math.random() * 0.18; // nobody hits every note the same
function partOf(type) { const s = tune; return type === 'B' ? s.B : type === 'C' ? s.C : type === 'K' ? s.K : s.A; }

/** The full band, while you play. */
function groove(t, step) {
  const s = tune, [type, bars] = FORM[sec], h = hot, ch = chordOf(partOf(type)[sb % 4], s.key), last = sb === bars - 1;
  const hit = (name, v, n) => play(name, n, t, v * vary(), 0, drums);
  const kickAt = (v = 1) => { hit('kick', 0.6 * v); pumpAt(t, 0.5 * v); };
  if (q === 0 && sb === 0 && (type === 'B' || (type === 'A' && h >= 3))) hit('crash', type === 'B' ? 0.2 : 0.13);
  // drums
  if (type === 'A' || type === 'B' || (type === 'I' && last && q >= 8)) {
    const fill = last && q >= 12 ? s.fill[q - 12] : null;
    if (fill) {
      if (fill === 's') hit('snare', 0.32 + 0.06 * (q - 12)); else if (fill === 'c') hit('clap', 0.4); else if (fill !== '.') hit('tom', 0.5, fill === 'h' ? 55 : 48);
    } else {
      if (s.kick[q] !== '.') kickAt(s.kick[q] === 'o' ? 0.55 : 1);
      if (s.clap[q] === 'x') hit('clap', 0.85);
    }
    if (type !== 'I' || q >= 8) {
      const open = h >= 3 && q % 4 === 2;
      if (open) hit('ohat', 0.12); else if (s.hat[q] !== '.') hit('hat', s.hat[q] === 'o' ? 0.13 : 0.24); else if (h >= 2) hit('hat', 0.07);
      if (h >= 3) hit('shaker', q % 4 === 2 ? 0.1 : 0.06);
    }
  } else if (type === 'I') {
    if (s.hat[q] === 'x') hit('hat', 0.12);
  } else if (type === 'C') {
    if (sb >= 2 && q % 4 === 2) hit('hat', 0.1);
    if (sb === bars - 1 && q === 12) hit('tom', 0.3, 46);
  } else if (type === 'K') { // the build: kicks, then a snare roll that speeds up, then a breath before the drop
    if (sb < 3 && q % 4 === 0) kickAt(0.8 + sb * 0.07);
    const r = sb < 2 ? q % 8 === 4 : sb === 2 ? q % 2 === 0 : q < 14;
    if (r) hit('snare', 0.16 + 0.22 * ((sb * 16 + q) / 64));
    if (sb === 2 && q === 0) hiss({ f: 260, f2: 2400, q: 1.1, t: t - ac.currentTime, a: step * 30, d: 0.06, v: 0.06, out: drums });
  }
  // bass
  const bv = s.bassVoice ?? 'bass';
  if (type === 'A' || type === 'B' || type === 'I') {
    const b = s.bass[q];
    if (b !== '.' && b !== '-' && !(type === 'I' && sb === 0 && q < 8)) {
      const n = ch.root + (b === 'O' ? 12 : b === '5' ? ch.fifth : b === '3' ? ch.third : 0);
      play(bv, n, t, 0.52 * vary(), held(s.bass, q) * step * 0.9);
    }
  } else if (type === 'C' && q === 0) play('sub', ch.root, t, 0.4, step * 15);
  else if (type === 'K' && q % 2 === 0 && !(sb === 3 && q >= 14)) play(bv, ch.root + (q % 4 ? 12 : 0), t, 0.3 + 0.05 * sb, step * 0.9);
  // chords
  const sv = s.stabVoice ?? 'stab', per = 1 / Math.sqrt(ch.tones.length);
  if (type === 'A' || type === 'B' || type === 'I') {
    if (s.stab[q] === 'x') ch.tones.forEach((n, i) => play(sv, n, t + i * 0.004, (sv === 'keys' ? 0.6 : 0.5) * per * vary(), held(s.stab, q) * step * 0.85));
  } else if (type === 'K' && q === 0) ch.tones.forEach((n) => play('stab', n, t, 0.45 * per, step * 3));
  if (q === 0 && (type === 'C' || type === 'K' || (type === 'B' && h >= 3) || (type === 'A' && h >= 4))) ch.tones.forEach((n) => play('pad', n, t, (type === 'C' ? 0.3 : 0.2) * per, step * 15.5));
  // melody
  if (type === 'B') {
    const line = sb % 4 === 3 && sb >= 4 ? s.end : s.hook[sb % 4], m = line[q];
    if (m !== '.' && m !== '-') {
      const n = tone2midi(m, s.key), len = held(line, q) * step * 0.92;
      if (h >= 1) play(s.lead, n, t, s.lead === 'mallet' ? 0.6 : 0.36, s.lead === 'mallet' ? 0 : len, top);
      if (h === 0 || s.lead === 'mallet') play('pluck', n, t, h === 0 ? 0.28 : 0.12, len, top);
      if (h >= 3) play('pluck', n - 12, t, 0.13, len, top); // fatter, an octave down
    }
  } else if (type === 'A' && (h >= 1 || sb >= 4)) {
    const m = s.riff[sb % 4][q];
    if (m !== '.' && m !== '-') play('pluck', tone2midi(m, s.key), t, h >= 1 ? 0.22 : 0.16, held(s.riff[sb % 4], q) * step * 0.9, top);
  } else if (type === 'C' && sb < 2) {
    const m = s.hook[sb][q];
    if (m !== '.' && m !== '-') play('keys', tone2midi(m, s.key), t, 0.22, 0, top);
  }
  // sparkle: an arpeggio once the streak gets going
  if (h >= 2 && (type === 'A' || type === 'B') && (q % 2 === 0 || h >= 4)) play('pluck', ch.high[[0, 1, 2, 1, 2, 0, 1, 2][(q >> (h >= 4 ? 0 : 1)) % 8]], t, 0.06, step * 0.8, top);
}

/** The same song, gently, for menus: warm pads, soft keys, the hook on a wooden mallet. No drums. */
function gentle(t, step) {
  const s = tune, type = FORM[sec][0], ch = chordOf(partOf(type === 'K' ? 'A' : type)[sb % 4], s.key), per = 1 / Math.sqrt(ch.tones.length);
  if (q === 0) { ch.tones.forEach((n) => play('pad', n, t, 0.12 * per, step * 15.5)); play('sub', ch.root, t, 0.28, step * 14); }
  if (q === 0) ch.tones.forEach((n, i) => play('keys', n, t + i * 0.02, 0.18 * vary()));
  if (q === 10) ch.tones.slice(1).forEach((n) => play('keys', n, t, 0.1 * vary()));
  if (q % 4 === 2) play('shaker', null, t, 0.05 * vary(), 0, drums);
  const line = type === 'B' ? (sb % 4 === 3 && sb >= 4 ? s.end : s.hook[sb % 4]) : type !== 'C' && sb >= 4 ? s.riff[sb % 4] : '', m = line[q];
  if (m && m !== '.' && m !== '-') play('mallet', tone2midi(m, s.key), t, (type === 'B' ? 0.26 : 0.14) * vary(), 0, top);
}
