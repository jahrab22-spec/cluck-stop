// Everything you hear is synthesised here: no audio files to load or license.
let ac = null, master, sfx, music, noise;
let on = { sfx: true, music: true };
let room = null, voices = {};
let skidNode = null, nextBeat = 0, beat = 0, heat = 0, ducking = 1;

const midi = (n) => 440 * 2 ** ((n - 69) / 12);

export function setAudio(opts) {
  on = { ...on, ...opts };
  if (!ac) return;
  sfx.gain.setTargetAtTime(on.sfx ? 0.9 : 0, ac.currentTime, 0.02);
  music.gain.setTargetAtTime(on.music ? 0.32 * ducking : 0, ac.currentTime, 0.05);
}

/** Browsers keep sound off until a touch or key press, so call this from one. */
export function wakeAudio() {
  if (!ac) initAudio();
  if (ac && ac.state !== 'running') ac.resume().catch(() => {});
}

/** Builds the audio graph. Slow enough to drop frames, so it runs at load. */
export function initAudio() {
  if (ac) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { ac = new AC({ latencyHint: 'interactive' }); } catch { return; }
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
  soft.connect(room.small); warm.connect(room.big);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setAudio({});
  nextBeat = ac.currentTime + 0.1;
  makeVoices();
}
/** Everything you hear, as a stream for the replay video. */
let feed = null;
export function audioFeed() {
  if (!ac || !ac.createMediaStreamDestination) return null;
  if (!feed) { feed = ac.createMediaStreamDestination(); master.connect(feed); }
  return feed.stream;
}
export function sleepAudio() { ac?.suspend?.().catch(() => {}); }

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
const run = (fn) => (...a) => { if (ac && ac.state === 'running') fn(...a); };

export const sound = {
  step: run((speed, wood) => { hiss({ f: wood ? 700 : 1000 + speed * 60, q: 1, a: 0.004, d: 0.04, v: 0.1 }); tone({ f: (wood ? 220 : 130) * (0.94 + Math.random() * 0.12), f2: 70, d: 0.05, v: wood ? 0.2 : 0.15 }); }),
  go: run(() => { cluck(1.15, 0, 0.05); cluck(1.45, 0.07, 0.07); }),
  cluck: run((p = 1) => { cluck(p, 0, 0.06, 0.3); }),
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
  }),
  bonk: run(() => { tone({ type: 'triangle', f: 330, f2: 110, d: 0.11, v: 0.55 }); tone({ f: 620, f2: 590, d: 0.3, v: 0.2 }); hiss({ f: 800, q: 1.5, d: 0.04, v: 0.3 }); cluck(0.75, 0.1, 0.14, 0.45); }),
  ding: run(() => { chime(9, 0, 0.36); }),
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
  loop: run(() => { hiss({ f: 260, f2: 1250, q: 0.7, a: 0.45, d: 0.6, v: 0.38 }); tone({ f: 170, f2: 440, a: 0.35, d: 0.5, v: 0.16 }); cluck(1.4, 0.05, 0.16, 0.3); }),
  tip: run(() => { [0, 0.13].forEach((t, i) => tone({ type: 'sawtooth', f: 150 - i * 25, f2: 95 - i * 20, t, a: 0.02, d: 0.16, v: 0.3, filter: ['bandpass', 520, 4] })); tone({ type: 'triangle', f: 420, f2: 150, t: 0.12, a: 0.04, d: 0.5, v: 0.2 }); }),
  tap: run(() => { chime(7, 0, 0.3); }),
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

/* ---------- music: a soft wooden mallet over warm keys. Layers join as the streak grows ---------- */

/** Instruments are worked out once and then only re-pitched, so playing them costs next to nothing. */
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

// Chords are [bass, three or four notes for the keys]. The melody only ever picks from the chord under it.
const I = [48, 60, 64, 67, 71], ii = [50, 60, 62, 65, 69], iii = [52, 59, 62, 64, 67], IV = [41, 57, 60, 64, 67], V = [43, 59, 62, 65, 69], vi = [45, 60, 64, 67, 69];
/** One tune per world: key, speed, chords, and how the melody moves (steps up the chord, . is a rest). */
const TUNES = [
  { key: 0, bpm: 100, chords: [I, vi, ii, V], melody: ['2..3..4...3.2...', '1..2..3.........', '3..4..5...4.3...', '4..3..2...1.....'] }, // Meadow
  { key: -3, bpm: 92, chords: [vi, IV, I, V], melody: ['1.....2..3......', '4.....3..2......', '2.....3..4...3..', '2...1...........'] }, // Canyon
  { key: 2, bpm: 108, chords: [I, IV, I, V], melody: ['2.2.3...4...3...', '3.3.4...5.......', '4...3...2.2.3...', '3...2...1.......'] }, // High Seas
  { key: 1, bpm: 96, chords: [IV, V, iii, vi], melody: ['4...5...4.3.2...', '3...4...3.......', '2...3...4.3.2...', '3...............'] }, // Blossom
  { key: -2, bpm: 84, chords: [I, IV, vi, IV], melody: ['3.......4.......', '5.......4...3...', '2.......3.......', '4...............'] }, // Snowline
  { key: 4, bpm: 88, chords: [vi, iii, IV, V], melody: ['1...2...3.......', '3...2...1.......', '2...3...4...3...', '2...............'] }, // Midnight
  { key: -1, bpm: 104, chords: [ii, V, ii, IV], melody: ['2..3..2...4.....', '3..2..1.........', '2..3..4...5.....', '4..3..2.........'] }, // Ember
];
let tune = TUNES[0], coming = null;
/** Which world's tune to play. It changes on the next bar, so it never trips over itself. */
export function setTune(i, now) {
  if (tune === TUNES[i % TUNES.length]) { coming = null; return; }
  coming = TUNES[i % TUNES.length]; if (now) { tune = coming; coming = null; beat = 0; }
}

/** The melody's ladder: notes of the chord, stacked up from just above the keys. */
function rung(ch, k) { const up = ch.slice(1), n = k + 1; return up[n % up.length] + 12 * Math.floor(n / up.length); }

export function setHeat(h) { heat = h; }
let pace = 1;
/** Slow motion slows the band down too. */
export function setPace(k) { pace = k; }
export function duck(k) { ducking = k; if (ac) setAudio({}); }

export function tickMusic() {
  if (!ac || ac.state !== 'running') return;
  if (nextBeat < ac.currentTime - 0.3) nextBeat = ac.currentTime + 0.05;
  while (nextBeat < ac.currentTime + 0.12) {
    const q = beat % 16, bar = Math.floor(beat / 16);
    if (q === 0 && coming) { tune = coming; coming = null; }
    const step = 60 / (tune.bpm + Math.min(4, heat) * 3) / 4 / pace;
    const ch = tune.chords[bar % 4], k = tune.key, t = nextBeat + (q % 2 ? step * 0.16 : 0), off = t - ac.currentTime; // a little swing
    const soft = () => 0.88 + Math.random() * 0.2; // nobody hits every note the same
    if (on.music) {
      if (q === 0) ch.slice(1).forEach((n, i) => note('keys', n + k, t + i * 0.018, 0.2 * soft()));
      if (q === 10 && heat >= 1) ch.slice(2).forEach((n) => note('keys', n + k, t, 0.12 * soft()));
      if (q === 0 || q === 10) note('bass', ch[0] + k, t, 0.62);
      if (q === 6) note('bass', ch[0] + 7 + k, t, 0.36);
      const m = tune.melody[bar % 4][q];
      // Every third time round the melody rests, so it doesn't wear out its welcome.
      if (m !== '.' && Math.floor(bar / 4) % 3 !== 2) note('mallet', rung(ch, +m) + k, t, 0.42 * soft());
      if (heat >= 2 && q % 2 === 0) note('mallet', ch[1 + [0, 2, 1, 3, 2, 1, 3, 2][q / 2]] + k, t, 0.15 * soft());
      if (heat >= 1 && q % 4 === 2) hiss({ f: 3200, q: 0.7, t: off, a: 0.012, d: 0.045, v: 0.05, out: music }); // brushes
      if (heat >= 3 && q % 8 === 0) tone({ f: 95, f2: 44, t: off, a: 0.006, d: 0.14, v: 0.6, out: music });
      if (heat >= 4 && q % 8 === 4) hiss({ f: 1300, q: 0.8, t: off, a: 0.006, d: 0.09, v: 0.14, out: music });
    }
    nextBeat += step;
    beat++;
  }
}
