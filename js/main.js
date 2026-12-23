// Cluck Stop: the game loop, rules, camera and screens.
import { THREE, Builder, SHAPES, makeBackdrop, makeSea, makeStars, setSky, updateSky, setResolution } from './gfx.js';
import { runPath, skidPath, flapPath, stopPoint, ticksToReach, flightHeight, setPlank, judge, edgeCm, surfaceAt, slopeAt, gateDrop, gateHit, CM_PER_UNIT, TICKS_PER_MS, FLAP_REACH, AIR_TICKS, PAD_HEIGHT, GATE_REACH, springHeight } from './physics.js';
import { makeLedge, dailyLedge, todayKey, dailyNumber, DAILY_LEDGES } from './levels.js';
import { buildLedge, biomeFor, makeClouds, cornShape, BACK, GAP, WORLD, BIOMES } from './world.js';
import { makeVoyage, rideFor, cloudStuff, CORN } from './voyage.js';
import { makeBird, makeFox, FLOCK, birdById } from './birds.js';
import { makeFx } from './fx.js';
import { MODES, RUSH, leapFor, GOALS, grace, biteReach, dodgeTime, trickFor, PAY, POWERS, NAP, AWAY, lateBy, MAX_FEATHERS, BAIT, hasBait } from './rules.js';
import { sound, screech, initAudio, wakeAudio, sleepAudio, setAudio, setHeat, setTune, tickMusic, duck } from './audio.js';
import { store, save } from './store.js';
import { parseDare, dareHash, gameUrl, shareText, buzz } from './share.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
const smooth = (k) => k * k * (3 - 2 * k);
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const fmt = (cm) => (cm < 10 ? cm.toFixed(1) : String(Math.round(cm)));

/* ---------- scene ---------- */

const canvas = $('game');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('banner').textContent = 'This device can’t show 3D graphics';
  $('banner').style.cssText = 'opacity:1;font-size:26px;padding:0 24px';
  throw e;
}
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 1, 90);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
scene.add(makeBackdrop());
const sun = new THREE.DirectionalLight('#fff4dc', 2.25);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 });
sun.shadow.normalBias = 0.03;
sun.shadow.bias = -0.0006;
const sky = new THREE.HemisphereLight('#ffffff', '#b9a6d8', 1.75);
scene.add(sun, sun.target, sky);
const clouds = makeClouds(scene);
const fx = makeFx(scene);
const sea = makeSea(scene);
const stars = makeStars(scene);
const SEA_LEVEL = -2.6;

// While you fly off a trampoline, this shows where letting go would put you.
const target = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.62, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false }));
target.visible = false;
target.renderOrder = 3;
scene.add(target);
const fox = makeFox();
scene.add(fox.root);
let bird = makeBird(store.bird);
scene.add(bird.root);

let pixelRatio = Math.min(2, window.devicePixelRatio || 1);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(w, h, false);
  setResolution(w * pixelRatio, h * pixelRatio);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

/* ---------- run state ---------- */

const PENALTY = 300; // cm added to the daily when you fall or get caught
let state = 'ready';
let clock = 0; // seconds in the current state
let time = 0;
let run = null;
let cur = null;
let next = null;
let old = [];
let held = false;
let holdStart = 0;
let path = null;
let ticks = 0;
let skid = null;
let skidAt = 0;
let verdict = '';
let stop = 0;
let birdS = 0;
let speed = 0;
let foxS = -2.4;
let foxPose = 'sleep';
let foxJump = null;
let hop = null;
let fall = null;
let stepDist = 0;
let shake = 0;
let zoom = 1;
let slow = 1;
let beatAt = 0;
let dare = parseDare(location.hash);
let settled = 0;
let chiliHot = false;
let coached = false;
let plankFrom = 0; // when the moving plank's clock started
let lastFloor = 'grass';
let spin = 0;
let flapHint = false;
const FEVER_AT = 4; // gold stops in a row that set off gold fever
const FEVER_LEDGES = 4;
const MEGA = 1.8;
let big = false; // ate the giant corn
let grow = 1;
let growV = 0;
let flying = false; // off the trampoline
let airY = 0;
let gateTick = -1; // when this run will hit the barrier, if it will
let gateShut = false;
let bonks = 0;
let flip = 0; // somersault angle
let impact = 0; // brief slow motion as a slam lands
let slammed = false;
let voyage = null; // the ride waiting at the end of this world
let gone = []; // rides that have dropped you off and are leaving
let fov = 30;
let groundY = 0;
let lostBoards = 0;
let startS = 0; // where this ledge's run begins: further on after a perfect stop
let waited = 0; // time already spent standing still, so tapping can't reset the fox
let lunge = null; // the fox going for a bite
let foxHome = -2.4;
let foxFlop = 0; // flat on its face after a jump it nearly missed
let danger = 0;
let lastSecond = 0;
let tumble = null; // the fox, on its way down
let mercy = false; // just dropped back in, so even the Hard fox gives you a moment
let gatePaid = false;

/** A fresh set of ledges, picked so the first ride is one you've been on least. */
function newSeed() {
  const times = (s) => store.rode[rideFor(s, WORLD)] ?? 0;
  let best = null;
  for (let k = 0; k < 30; k++) {
    const s = Math.random().toString(36).slice(2, 8) || 'cluck';
    if (best === null || times(s) < times(best)) best = s;
    if (!times(best)) break;
  }
  return best;
}
const ledgeFor = (i) => (run.mode === 'daily' ? dailyLedge(run.key, i) : makeLedge(run.seed, i));
const go = (s) => { state = s; clock = 0; };
const screen = (name) => { document.body.dataset.screen = name; };
const wx = (s) => cur.x + s;
const foxLeash = () => cur.ledge.cliff - 0.85;

function clearLedges() {
  for (const l of [cur, next, ...old.map((o) => o.l)]) l?.dispose();
  cur = next = null;
  old = [];
  for (const g of [voyage, ...gone.map((q) => q.v)]) g?.dispose();
  voyage = null;
  gone = [];
}

function addNext() {
  const i = run.i + 1;
  if (run.mode === 'daily' && i >= DAILY_LEDGES) { next = null; return; }
  next = buildLedge(ledgeFor(i), run.seed);
  const rise = [0.5, -0.45, 0.25, -0.6, 0.7, 0, -0.3][i % 7];
  if (run.fever > 0) { next.setFever(); run.fever--; }
  setBait(next);
  const brink = cur.x + cur.ledge.edge0 + (cur.ledge.slide?.amp ?? 0);
  if (run.mode !== 'daily' && i % WORLD === 0) { // the next ledge is a world away
    voyage = makeVoyage({ scene, from: cur.biome, to: next.biome, x0: brink, y0: cur.y, rise, seed: `${run.seed}/${i}`, kind: run.ride ?? rideFor(run.seed, i), calm: calm.matches });
    next.place(voyage.x1, voyage.y1);
  } else next.place(brink + GAP - BACK, cur.y + rise);
  scene.add(next.group);
}

function setBiome(biome, instant) {
  setSky(biome, instant);
  sea.show(biome.scene === 'sea');
  stars.show(biome.scene === 'night');
  setTune(BIOMES.indexOf(biome), instant);
  clouds.tint(biome.scene === 'night' ? '#8f9bec' : biome.scene === 'ember' ? '#ff9d70' : biome.scene === 'canyon' ? '#fff0d8' : '#ffffff');
  document.querySelector('meta[name=theme-color]').content = biome.sky[0];
}

function beginRun(mode, opts = {}) {
  clearLedges();
  const style = mode === 'daily' ? 'daily' : opts.style ?? store.mode;
  run = { mode, style, seed: opts.seed ?? newSeed(), key: opts.key, target: opts.target ?? null, left: style === 'rush' ? RUSH.seconds : null, started: false,
    cleared: 0, bestCombo: 0, dodges: 0, corn: 0, rides: 0, slams: 0, fevers: 0, purse: 0, winged: 0, overboards: 0, baits: 0, away: 0, lead: false, met: [], bald: false, lessons: 0, record: false, i: 0, score: 0, combo: 0, golds: 0, fever: 0, feathers: 0, closest: null, photo: null, results: [], perfects: 0, cause: '' };
  if (mode === 'daily') run.seed = `daily/${run.key}`;
  run.kit = mode === 'endless' ? { ...store.kit } : {}; // the daily and dares are the same for everyone
  run.feathers = run.kit.feather ? 1 : 0;
  run.nap = run.kit.nap ? NAP : 0;
  for (const c of treats) c.visible = false;
  mercy = false;
  tumble = null;
  cur = buildLedge(ledgeFor(0), run.seed);
  cur.place(0, 0);
  scene.add(cur.group);
  addNext();
  setBiome(cur.biome, true);
  startS = 0;
  prepareLedge();
  waited = 0;
  lunge = null;
  foxHome = -2.4;
  foxFlop = 0;
  setDanger(0);
  bird.tail(true);
  foxS = -2.35;
  foxPose = 'sleep';
  foxJump = null;
  fox.root.visible = true;
  fox.root.rotation.set(0, 0, 0);
  bird.root.visible = true;
  bird.root.rotation.set(0, 0, 0);
  held = false;
  fall = null;
  bonks = 0;
  document.body.classList.remove('fever');
  fx.wipe(true);
  setHeat(0);
  showScore();
  go('ready');
}

function prepareLedge() {
  const L = cur.ledge;
  path = runPath(L, L.edge0 + (L.slide?.amp ?? 0) + 2.5, startS);
  plankFrom = performance.now();
  setPlank(L, 0);
  if (startS || L.shifted) { // a different run-up changes when to let go
    L.safeTicks = [ticksToReach(L, path, L.cliff), ticksToReach(L, path, L.edge0)];
    L.shifted = startS > 0;
  }
  if (run.style === 'hard' && L.gate) L.gate.off = !run.lead; // you only get a barrier when you have the time for one
  gatePaid = false;
  lastFloor = 'grass';
  spin = 0;
  birdS = startS;
  speed = 0;
  ticks = 0;
  skid = null;
  lunge = null;
  chiliHot = false;
  stepDist = 0;
  big = flying = false;
  airY = 0;
  flip = 0;
  slammed = false;
  lostBoards = 0;
  cur.fogged = true;
  if (cur.corn) cur.corn.visible = true;
  if (cur.chili) cur.chili.visible = true;
}

function setDanger(k) {
  if (Math.abs(k - danger) < 0.02 && k !== 0) return;
  if (k === danger) return;
  danger = k;
  $('danger').style.opacity = k.toFixed(2);
}

/** The finger at the bottom of the screen: shows what to do with yours, right now. */
let coachNow = '';
function coach(a = '', b = '', lit = -1, cls = '') {
  const key = `${a}|${b}|${lit}|${cls}`;
  if (key === coachNow) return;
  coachNow = key;
  const el = $('coach'), [p, q] = el.querySelectorAll('b');
  if (a || b) { p.textContent = a; q.textContent = b; }
  p.classList.toggle('on', lit === 0);
  q.classList.toggle('on', lit === 1);
  el.className = `${a || b ? 'show' : ''} ${cls}`;
}
const RIDE_LESSONS = 2, SLAM_LESSONS = 3, // rides are counted one by one: each plays differently
  DODGE_LESSONS = 3, HARD_LESSONS = 3;
function updateCoach() {
  const L = cur.ledge;
  if (state === 'voyage' && voyage && ((store.rode[voyage.kind] ?? 0) < RIDE_LESSONS || voyage.kind === 'phoenix')) coach(...voyage.coach(held));
  else if (state === 'run' && L.net != null && store.slams < SLAM_LESSONS) {
    if (flying && onTarget) coach('', 'Let go now!', 1, 'big');
    else coach(flying ? 'Wait for the gold ring' : 'Keep holding', '', 0, 'down');
  } else if (state === 'hop' && run.style === 'hard' && store.running < HARD_LESSONS && next && !voyage) coach(held ? 'Keep holding' : 'Hold now to land running', '', 0, held ? 'down' : 'big');
  else if (state === 'ready' && L.net != null && store.slams < SLAM_LESSONS && document.body.dataset.screen === 'play') coach('Hold until it throws you', '', 0, 'down');
  else if (state === 'lunge' && lunge.hint) coach('Tap to dodge!', '', 0, 'tap big');
  else coach();
}

/* ---------- corn ---------- */

/** Corn goes straight in your pocket, so quitting never loses it. */
function bank(n) {
  store.corn += n;
  run.purse += n;
  $('purse').lastChild.textContent = run.purse;
  const p = $('purse');
  p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump');
}
function earn(n) {
  if (run.mode === 'daily') return 0;
  const got = n * (run.style === 'hard' ? 2 : 1);
  bank(got);
  return got;
}
function showKit() {
  $('purse').lastChild.textContent = run.purse;
  $('purse').style.display = run.mode === 'daily' ? 'none' : '';
  const on = [run.kit.egg && 'egg', run.kit.magnet && 'magnet', run.i < run.nap && 'nap'].filter(Boolean);
  $('kit').innerHTML = on.map((id) => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`).join('');
}
/** Three corn hang in the air along the path of a trick jump. */
const treats = [0.3, 0.5, 0.7].map((k) => { const m = cornShape().mesh(); m.scale.setScalar(1.1); m.visible = false; m.userData.k = k; scene.add(m); return m; });
function layTreats() {
  for (const m of treats) {
    const k = m.userData.k;
    m.position.set(lerp(hop.x0, hop.x1, k) - 0.2 * k, lerp(hop.y0, hop.y1, k) + Math.sin(k * Math.PI) * hop.h + 0.55, 0);
    m.visible = true;
  }
}
const away = (i = run.i) => i < run.away; // knocked off, and not back yet
const napping = () => run.i < run.nap || away();
const winged = () => run.feathers === MAX_FEATHERS && run.mode !== 'daily';

/** Two golden feathers, spinning just inside the fox's reach. */
function setBait(l) {
  if (!l || run.mode === 'daily' || l.fever || !hasBait(run.seed, l.ledge)) return;
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const b = new Builder().add('ball', '#ffcf1f', [0, 0.12, 0], [0.13, 0.36, 0.05]).add('ball', '#fff0a8', [0, 0.2, 0.03], [0.05, 0.24, 0.04]).add('tube', '#d98a12', [0, -0.3, 0], [0.022, 0.24, 0.022]).mesh();
    b.position.z = s * 0.24;
    b.rotation.x = s * 0.4;
    g.add(b);
  }
  const mark = new THREE.Mesh(baitRing, baitGlow);
  mark.position.y = -0.62;
  l.bait = g;
  l.baitMark = mark;
  const x = l.ledge.cliff + biteReach(l.ledge) * 0.5;
  g.position.set(x, 0.68, 0);
  mark.position.set(x, 0.035, 0);
  l.group.add(g, mark);
}
const baitRing = new THREE.RingGeometry(0.24, 0.36, 24).rotateX(-Math.PI / 2);
const baitGlow = new THREE.MeshBasicMaterial({ color: '#ffcf1f', depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
function grabBait() {
  if (!cur.bait || cur.fever || verdict !== 'safe' || stop - cur.ledge.cliff >= biteReach(cur.ledge, run.i)) return;
  cur.bait.visible = cur.baitMark.visible = false;
  cur.bait = null;
  run.feathers = Math.min(MAX_FEATHERS, run.feathers + BAIT);
  run.baits++;
  fx.feathers(wx(stop), cur.y + 0.6, 0, 8, '#ffcf1f');
  sound.saved();
  pop('Bait snatched!', `+${BAIT} feathers${inReach() ? '. Now dodge!' : ''}`, 'gold');
  showScore();
  checkGoal();
}

/** Nothing in hand: the feathers rattle, so you can see why nothing happened. */
function noFeather() {
  sound.clunk();
  const el = $('feathers');
  el.classList.remove('empty'); void el.offsetWidth; el.classList.add('empty');
}

/* ---------- goals and records ---------- */

function checkGoal() {
  if (run.mode === 'daily') return;
  const g = GOALS[store.goal];
  if (!g || g.n(run) < g.of) return;
  store.goal++;
  bank(g.pay);
  run.met.push(g);
  save();
  sound.goal();
  toast(`Goal done: ${g.text}  +${g.pay} corn`);
}

/** Tell them the moment they pass their best, not after they've lost. */
function checkRecord() {
  const line = run.target ?? store.bests[run.style];
  if (run.record || run.mode === 'daily' || !line || run.score <= line) return;
  run.record = true;
  sound.unlock();
  buzz('win');
  const b = bird.root.position;
  fx.confetti(b.x, b.y + 0.6, 0, 30);
  setTimeout(() => { if (document.body.dataset.screen === 'play') banner(run.target != null ? 'Dare beaten!' : 'New best!', 'go', 'Keep going'); }, 500);
}

function showScore(bump) {
  const s = $('score');
  if (run.mode === 'daily') {
    s.textContent = `${Math.min(run.i + 1, DAILY_LEDGES)}/${DAILY_LEDGES}`;
    $('under').textContent = run.results.length ? `${Math.round(run.results.reduce((a, r) => a + r.cm, 0))} cm from the edge so far` : 'Lowest total wins';
  } else {
    s.textContent = run.score;
    $('under').textContent = cur?.fever ? 'Gold fever! Double points' : voyage && state !== 'voyage' ? voyage.label : run.combo > 1 ? `Gold streak ×${run.combo}` : winged() ? 'Full wings: +1 every stop' : cur?.ledge.wind ? (cur.ledge.wind > 0 ? 'Tailwind' : 'Headwind') : run.target != null ? `Beat ${run.target}` : '';
  }
  $('clock').textContent = run.left == null ? '' : Math.max(0, Math.ceil(run.left));
  $('clock').classList.toggle('low', run.left != null && run.left <= 10);
  [...$('feathers').children].forEach((el, k) => el.classList.toggle('on', k < run.feathers));
  $('feathers').classList.toggle('full', winged());
  showKit();
  if (bump) { s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump'); checkRecord(); }
}

/* ---------- floating text ---------- */

const _v = new THREE.Vector3();
function pop(text, sub, cls = '') {
  const el = document.createElement('div');
  el.className = `pop ${cls}`;
  const inner = document.createElement('div');
  inner.textContent = text;
  if (sub) { const s = document.createElement('small'); s.textContent = sub; inner.append(s); }
  el.append(inner);
  el.style.transform = `translate(${innerWidth / 2}px,${Math.max(200, innerHeight * 0.3)}px)`;
  $('pops').replaceChildren(el);
  setTimeout(() => el.remove(), 1000);
}
function banner(text, cls = '', sub = '') {
  const b = $('banner');
  b.textContent = text;
  if (sub) { const s = document.createElement('small'); s.textContent = sub; b.append(s); }
  b.className = cls;
  void b.offsetWidth;
  b.classList.add('show');
}
let toastTimer = 0;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2200);
}

/** The first time a player meets something new, say what it does in a few words. */
const INTRO = {
  water: ['Water!', 'You’ll slide further'],
  mud: ['Mud!', 'You’ll stop much sooner'],
  ice: ['Ice!', 'You’ll slide for miles'],
  hill: ['Hills!', 'Downhill is a longer slide'],
  slide: ['Moving plank!', 'It locks when you let go'],
  chili: ['Chilli!', 'Turbo speed, longer slide'],
  wind: ['Wind!', 'It pushes your slide'],
  spring: ['Trampoline!', 'Hit it faster to fly further'],
  net: ['Bouncy net!', 'Hold to bounce, let go on gold'],
  crumble: ['Crumbling plank!', 'It shrinks until you let go'],
  giant: ['Giant corn!', 'Huge bird, longer slide, double points'],
  gate: ['Barrier!', 'Run through when it lifts'],
  fog: ['Fog!', 'The plank starts at the STOP sign'],
  bait: ['Fox bait!', 'Stop on it for 2 feathers, then dodge'],
};
function introduce() {
  const f = [...cur.ledge.features, ...(cur.bait ? ['bait'] : [])].find((k) => INTRO[k] && !store.seen[k] && !(k === 'gate' && cur.ledge.gate?.off));
  if (!f) return;
  store.seen[f] = true;
  save();
  banner(INTRO[f][0], 'intro', INTRO[f][1]);
}

/* ---------- input ---------- */

const stamp = (e) => (Math.abs(e.timeStamp - performance.now()) < 1000 ? e.timeStamp : performance.now());

function press(ts) {
  wakeAudio();
  const s = document.body.dataset.screen;
  if (s === 'over') { if (state === 'over' && clock > 0.55) again(); return; }
  if (s === 'flock') return;
  if (s === 'home') { screen('play'); showScore(); }
  if (state === 'lunge') { held = true; dodge(); return; }
  if (state === 'voyage') { held = true; voyage.press(); return; }
  if (run.feathers > 0 && useFeather()) return;
  held = true;
  if (state === 'ready') startHold(ts);
}

function startHold(ts) {
  holdStart = ts;
  ticks = 0;
  coached = false;
  if (!run.started) { // the run is really on, so what you bought is spent
    for (const id of Object.keys(run.kit)) if (run.kit[id]) store.kit[id] = false;
    save();
  }
  run.started = true;
  waited = state === 'ready' ? clock : 0;
  gateTick = gateHit(cur.ledge, path, (ts - plankFrom) / 1000);
  go('run');
  sound.go();
  buzz('light');
}

function release(ts) {
  held = false;
  if (state !== 'run') return;
  const n = Math.max(0, Math.min(path.s.length - 1, Math.round((ts - holdStart) * TICKS_PER_MS)));
  if (n < 50) { // a tap, not a hold: forgive it
    const late = waited + clock;
    go('ready');
    clock = late;
    birdS = startS;
    toast('Press and hold to run');
    return;
  }
  if (gateTick >= 0 && n >= gateTick) { bonk(); return; }
  setPlank(cur.ledge, (ts - plankFrom) / 1000); // a moving or crumbling plank locks here
  cur.fogged = false;
  if (cur.ledge.slide) sound.clunk();
  if (path.s[n] > cur.ledge.edge && !(cur.ledge.net != null && path.air[n])) { beginFall(path.v[n], 'held'); return; }
  birdS = path.s[n];
  skid = skidPath(cur.ledge, path.s[n], path.v[n], path.air[n]);
  gateTick = gateHit(cur.ledge, skid, (ts - plankFrom) / 1000);
  stop = skid.s[skid.s.length - 1];
  verdict = judge(cur.ledge, stop);
  skidAt = 0;
  flapHint = false;
  slammed = false;
  if (skid.slam) sound.whoosh();
  go('skid');
}

/** A feather is a second chance you have to take yourself: flap on in mid-slide, or back in mid-air. */
function useFeather() {
  const inAir = state === 'totter' || state === 'midair' || (state === 'falling' && clock < 0.3);
  const sliding = state === 'skid' && !(skid.flap && skidAt < skid.flap) && !flying;
  const pounced = state === 'caught' && clock < 0.28 && run.cause === 'short';
  if (!inAir && !sliding && !pounced) return false;
  run.feathers--;
  store.flaps++;
  save();
  $('banner').className = '';
  if (inAir) { rescue(); return true; }
  screech(0);
  slammed = true;
  skid = flapPath(cur.ledge, birdS, pounced ? 0 : speed);
  stop = skid.s[skid.s.length - 1];
  verdict = judge(cur.ledge, stop);
  skidAt = 0;
  gateTick = -1;
  fall = null;
  spin = 0;
  sound.flap();
  buzz('heavy');
  const b = bird.root.position;
  fx.feathers(b.x, b.y + 0.4, 0, 7, '#ffcf1f');
  pop('Flap!', 'Used a feather', 'gold');
  showScore();
  go('skid');
  return true;
}

let pointer = null;
canvas.addEventListener('pointerdown', (e) => {
  if (pointer !== null || e.button > 0) return;
  pointer = e.pointerId;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
  press(stamp(e));
});
const lift = (e) => { if (e.pointerId !== pointer) return; pointer = null; release(stamp(e)); };
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.dataset.screen === 'flock') { goHome(); return; }
  if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
  if (document.activeElement instanceof HTMLButtonElement && document.body.dataset.screen !== 'play') return;
  e.preventDefault();
  if (!e.repeat) press(stamp(e));
});
addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'ArrowUp') release(stamp(e)); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    sleepAudio();
    held = false;
    pointer = null;
    if (state === 'run') { go('ready'); birdS = startS; } // never punish a phone call
  } else wakeAudio();
});

/* ---------- outcomes ---------- */

/** Nobody is awake to catch you, so have another go. */
function stirs() { toast(away() ? 'No fox to catch you. Try again' : 'Zzz... it’s still asleep. Try again'); sound.cluck(0.8); go('rewind'); }

/** The barrier isn't deadly. It knocks you back to the start, and the fox gains on you. */
function bonk() {
  bonks++;
  held = false;
  gateTick = -1;
  birdS = stop = Math.min(birdS, cur.ledge.gate.at - GATE_REACH);
  screech(0);
  sound.bonk();
  buzz('lose');
  shake = calm.matches ? 0 : 0.25;
  run.combo = run.golds = 0;
  run.lead = false; // on Hard you've smashed it: no more barrier, and no more lead
  setHeat(0);
  showScore();
  const b = bird.root.position;
  fx.feathers(b.x, b.y + 0.5, 0, 9, bird.info.body);
  fx.confetti(b.x + 0.4, b.y + 0.5, 0, 6);
  $('banner').className = '';
  pop('Bonk!', '', 'bad');
  fall = null;
  go('rewind');
}

const patience = () => grace(run.style, run.i, { lead: run.lead, learning: store.running < HARD_LESSONS, gate: !!cur.ledge.gate && !cur.ledge.gate.off })
  + (run.style === 'hard' && (bonks || mercy) ? 0.7 : 0);

/** Things on the ground that change the bird. Works while running or skidding. */
function pickups(s) {
  const L = cur.ledge;
  if (L.gate && !L.gate.off && !gatePaid && s > L.gate.at + GATE_REACH) {
    gatePaid = true;
    const got = earn(PAY.gate);
    if (got) { sound.corn(5); pop('Through!', `+${got} corn`, 'gold'); }
  }
  if (L.giant == null || s < L.giant || big) return;
  big = true;
  cur.corn.visible = false;
  sound.grow();
  buzz('heavy');
  shake = Math.max(shake, 0.15);
  fx.puff(wx(s), cur.y + cur.height(s), 0, 8, '#ffe36b', 1.1);
  pop('Mega!', run.mode === 'daily' ? '' : 'Double points', 'gold');
}

/** Follows a flight off a trampoline or a net. `air` is how many ticks of it are left. */
function flight(air) {
  const L = cur.ledge, net = L.net != null;
  if (air > 0 && !flying) {
    flying = true;
    cur.spring();
    buzz('heavy');
    if (net) {
      sound.twang();
      shake = Math.max(shake, 0.12);
      const x = wx(L.net) + 0.5, y = cur.y + PAD_HEIGHT;
      fx.puff(x, y, 0, 8, '#ffffff', 1);
      fx.confetti(x, y, 0, 8);
      pop('Boiiing!', '', 'gold');
    } else {
      sound.boing();
      fx.puff(wx(L.spring), cur.y, 0, 6, '#ffffff', 0.9);
      pop('Boing!');
    }
  } else if (air <= 0 && flying) {
    flying = false;
    flip = 0;
    if (net) thump(0.6); // rode it all the way down without letting go
    else {
      sound.land();
      fx.dust(wx(birdS), cur.y, 0, 6, birdS > L.cliff ? '#d9a368' : cur.biome.top[1]);
      if (big) shake = Math.max(shake, 0.12);
    }
  }
  airY = net ? flightHeight(air) : springHeight(air, speed);
  if (net && air > 0) flip = -Math.PI * 4 * smooth(clamp01((1 - air / AIR_TICKS) * 1.08));
}

/** Hitting the ground from a height. */
function thump(power) {
  const x = wx(birdS), y = cur.y;
  const onPlank = birdS > cur.ledge.cliff;
  sound.slam();
  buzz('heavy');
  shake = Math.max(shake, calm.matches ? 0 : 0.32 * power * (big ? 1.5 : 1));
  fx.ring(x, y, Math.round(18 * power), onPlank ? '#f0c48a' : cur.biome.top[0], power);
  fx.dust(x, y, 0, 6, '#ffffff', 1.3);
  if (onPlank) cur.bounce = 0.5 * power;
}

let onTarget = false;
/** Shows where you would stop if you let go now. */
function aim(n) {
  const L = cur.ledge;
  target.visible = flying && L.net != null && state === 'run';
  if (!target.visible) { onTarget = false; return; }
  const s = stopPoint(L, path, n);
  const on = s >= L.cliff && s <= L.edge;
  if (on && !onTarget) sound.ding();
  onTarget = on;
  target.position.set(wx(s) - 0.1, cur.y + (s < L.cliff ? cur.height(s) : 0) + 0.03, 0);
  target.material.color.set(on ? '#ffcf1f' : s > L.edge ? '#ff4b3e' : '#ffffff');
  target.material.depthTest = !L.fog;
  target.scale.setScalar((big ? 1.5 : 1) * (1.15 + airY * 0.12) * (on ? 1.25 + Math.sin(time * 26) * 0.12 : 1));
}

/* ---------- riding to the next world ---------- */

function startVoyage() {
  held = false;
  big = false;
  cur.bounce = 0;
  sound.hop();
  duck(1);
  setHeat(4);
  voyage.magnet = !!run.kit.magnet;
  voyage.noFox = away() && voyage.kind !== 'phoenix';
  if (!voyage.noFox) { run.away = 0; tumble = null; } // it catches up for this one
  voyage.begin(bird.root.position, fox.root.position);
  go('voyage');
  showScore();
  $('toast').classList.remove('show');
  banner(voyage.name === 'High Seas' ? 'The High Seas!' : `${voyage.name}!`, 'intro ride', (store.rode[voyage.kind] ?? 0) < RIDE_LESSONS + 1 ? voyage.tip : '');
}

function ride(dt) {
  for (const e of voyage.update(dt, time, held, fx)) {
    if (e === 'fuse') sound.fuse();
    if (e === 'go') {
      store.rode[voyage.kind] = (store.rode[voyage.kind] ?? 0) + 1;
      if (voyage.kind === 'cannon') sound.boom(); else { sound.whoosh(); sound.ride(voyage.kind); }
      buzz('heavy');
      shake = calm.matches ? 0 : voyage.kind === 'cannon' ? 0.6 : 0.25;
      cur.breakPlank();
    }
    if (e === 'corn') {
      earn(1);
      sound.corn(voyage.got - 1);
      buzz('light');
      fx.confetti(voyage.last.x, voyage.last.y, 0, 5);
    }
    if (e === 'wall') { $('veil').classList.remove('on'); void $('veil').offsetWidth; $('veil').classList.add('on'); sound.whoosh(); }
    if (e === 'world') { setBiome(next.biome, true); groundY = next.y; }
    if (e === 'roll' && !calm.matches) sound.whoosh();
    if (e === 'shot') { sound.boom(); buzz('heavy'); shake = calm.matches ? 0 : 0.35; }
    if (e === 'bull') pop('Bullseye!', '', 'gold');
    if (e === 'line') sound.tick();
    if (e === 'load') { sound.clunk(); buzz('light'); fx.puff(voyage.bird.p.x, voyage.bird.p.y, voyage.bird.p.z, 6, '#ffffff', 1.1); }
    if (e === 'breach' || e === 'plunge') { const p = voyage.bird.p; sound.splash(); buzz('light'); fx.splash(p.x + 1, p.y - 0.8, 4.5, e === 'breach' ? 20 : 28); }
    if (e === 'swap') { sound.flap(); buzz('light'); }
    if (e === 'zap' || e === 'bump') { sound.bonk(); buzz('lose'); shake = calm.matches ? 0 : 0.4; pop(e === 'zap' ? 'Zap!' : 'Ouch!', '', 'bad'); fx.feathers(voyage.bird.p.x, voyage.bird.p.y + 0.5, voyage.bird.p.z, 6, bird.info.body); }
    if (e === 'boost') { sound.trick(voyage.chain); sound.whoosh(); buzz('heavy'); shake = calm.matches ? 0 : 0.22; pop(['Boost!', 'Double boost!', 'Triple boost!', 'Hyper boost!', 'Warp speed!'][voyage.chain - 1] ?? 'Boost!', '', 'gold'); }
    if (e === 'fizzle') { sound.clunk(); pop('Too soon', '', 'bad'); }
    if (e === 'jump') sound.hop();
    if (e === 'grind') { sound.slip(); fx.dust(voyage.bird.p.x - 0.5, voyage.bird.p.y - 0.3, 0, 5, '#ffe066', 1.2); }
    if (e === 'flap') { sound.flap(); buzz('light'); fx.feathers(voyage.fox.p.x, voyage.fox.p.y + 0.4, 0, 2, '#f47a20'); }
    if (e === 'foxoff') { sound.yelp(); buzz('win'); shake = calm.matches ? 0 : 0.3; pop('Shaken off!', `Fox gone for ${AWAY} ledges`, 'gold'); fx.confetti(voyage.fox.p.x, voyage.fox.p.y, 0, 20); }
    if (e === 'tally') {
      const all = voyage.got === CORN;
      run.corn = Math.max(run.corn, voyage.got);
      run.rides++;
      checkGoal();
      if (all && run.feathers < MAX_FEATHERS) { run.feathers++; if (winged()) fullWings(); }
      if (all) { sound.perfect(5); buzz('win'); showScore(); }
      pop(all ? 'Every one!' : `${voyage.got} of ${CORN}`, all ? 'Bonus feather' : 'corn grabbed', all ? 'gold' : '');
    }
    if (e === 'arrive') { arrive(); return; }
  }
  bird.root.position.copy(voyage.bird.p);
  bird.root.quaternion.copy(voyage.bird.q);
  bird.root.visible = voyage.bird.show;
  bird.update(dt, time, voyage.bird.pose, 0);
  fox.root.position.copy(voyage.fox.p);
  fox.root.quaternion.copy(voyage.fox.q);
  fox.root.visible = voyage.fox.show;
  fox.update(dt, time, voyage.fox.pose, 0);
}

/** Soaked, furious and climbing back up. */
function comeBack() {
  run.away = 0;
  tumble = null;
  mercy = true;
  sound.growl();
  toast('The fox is back!');
  return { wait: 0.3, t: 0, d: 0.75, x0: next.x - 6.5, y0: next.y - 6, x1: next.x - 2.4, y1: next.y, land: -2.4 };
}

function arrive() {
  held = false; // you were steering, so don't start running the moment you land
  store.rides = (store.rides ?? 0) + 1;
  save();
  sound.hop();
  const b = bird.root.position, k = fox.root.position;
  hop = { x0: b.x, y0: b.y, x1: next.x, y1: next.y, h: 1.6, d: 0.62, t: 0, k: 0 };
  if (voyage.foxOff) run.away = run.i + 1 + AWAY;
  foxJump = null;
  if (!away(run.i + 1)) foxJump = run.away ? comeBack() : { wait: 0.1, t: 0, d: 0.75, x0: k.x, y0: k.y, x1: next.x - 2.4, y1: next.y };
  fox.root.rotation.set(0, 0, 0);
  voyage.leave();
  gone.push({ v: voyage, t: 3 });
  voyage = null;
  go('hop');
}

function startFever() {
  run.fevers++;
  run.golds = 0;
  run.fever = FEVER_LEDGES;
  if (next) { next.setFever(); run.fever--; }
  document.body.classList.add('fever');
  sound.fever();
  setHeat(4);
  setTimeout(() => { if (document.body.dataset.screen === 'play') banner('Gold fever!', 'go', 'All-gold planks, double points'); }, 420);
}

const GOLD_WORDS = ['Perfect!', 'On the brink!', 'Toes over!', 'Ice cold!', 'Steady!'];

/** Barely made it? The fox crouches, and you have a moment to tap out of the way. */
function inReach() {
  return run.mode !== 'daily' && !napping() && !cur.fever && !big && verdict === 'safe' && stop - cur.ledge.cliff < biteReach(cur.ledge, run.i);
}
function startLunge() {
  held = false;
  const first = store.told < 1;
  if (first && !run.feathers) { run.feathers = 1; showScore(); } // the first one's on the house
  const armed = run.feathers > 0;
  // On Hard you are told once, ever. With nothing to dodge with, it's over quickly.
  lunge = { t: armed ? dodgeTime(run.style, run.i, store.told) : 0.5, hint: armed && (run.style === 'hard' ? first : store.dodges < DODGE_LESSONS), from: null, shut: false, armed };
  if (armed) store.told++;
  beatAt = 0;
  sound.growl();
  buzz('heavy');
  if (!armed) { pop('No feathers!', run.bald ? '' : 'There goes your tail', 'bad'); noFeather(); }
  else if (!run.grabbed) pop('Behind you!', '', 'bad');
  run.grabbed = false;
  go('lunge');
}
/** Every dodge costs a feather. Leave it to the last moment and the fox goes over the edge. */
function dodge() {
  if (lunge.shut) return;
  if (!run.feathers) { noFeather(); return; }
  lunge.shut = true;
  run.feathers--;
  const late = clock > lunge.t - lateBy(run.style);
  run.dodges++;
  store.dodges++;
  sound.snap();
  buzz('win');
  const b = bird.root.position;
  fx.feathers(b.x, b.y + 0.5, 0, 6, '#ffcf1f');
  const got = earn(late ? PAY.late : PAY.dodge);
  if (late) {
    run.overboards++;
    run.away = run.i + 1 + AWAY;
    tumble = { x: wx(foxS) - 0.35, y: cur.y + 0.2, vx: 7.5, vy: 6.2, a: 0 };
    sound.yelp();
    sound.whoosh();
    shake = calm.matches ? 0 : 0.2;
  } else foxS = Math.min(birdS - 0.35, cur.ledge.edge);
  fx.dust(wx(birdS) - 0.2, cur.y, 0, 7, '#f0c48a', 1.4);
  save();
  landSafe(late ? 'Fox overboard!' : 'Dodged!', late ? `Gone for ${AWAY} ledges  +${got} corn` : `Used a feather  +${got} corn`);
}
/** The tail goes first. Without one, that's you done. */
function bitten() {
  lunge.shut = true;
  setDanger(0);
  if (run.bald) { foxS = birdS - 0.5; caught('bite'); return; }
  run.bald = true;
  bird.tail(false);
  sound.snap();
  sound.yelp();
  buzz('lose');
  shake = calm.matches ? 0 : 0.35;
  const b = bird.root.position;
  fx.feathers(b.x - 0.4, b.y + 0.5, 0, 16, bird.info.tailColor);
  landSafe('Ouch!');
  toast('It got your tail! Gold grows it back');
}

function landSafe(word = '', sub = '') {
  const dodged = !!word && word !== 'Ouch!';
  setDanger(0);
  const cm = edgeCm(cur.ledge, stop);
  const hot = cur.fever; // the whole plank is gold
  if (hot) verdict = 'perfect';
  const gold = verdict === 'perfect';
  const times = (big ? 2 : 1) * (hot ? 2 : 1), extra = winged() ? 1 : 0; // full wings pay on top
  if (run.closest === null || cm < run.closest) {
    run.closest = cm;
    run.photo = takePhoto(cm);
  }
  if (run.mode === 'daily') run.results.push({ v: verdict, cm });
  let points = cur.ledge.tiny ? 3 : 1;
  run.cleared++;
  if (skid?.slam) { store.slams++; run.slams++; }
  if (gold) {
    if (run.bald) { run.bald = false; bird.tail(true); fx.feathers(wx(stop) - 0.5, bird.root.position.y + 0.5, 0, 6, bird.info.tailColor); toast('Your tail is back'); }
    if (run.left != null) run.left += RUSH.gold;
    if (!hot || !run.combo) run.combo++; // the streak waits while fever lasts
    if (!hot) run.golds++;
    run.perfects++;
    run.bestCombo = Math.max(run.bestCombo, run.combo);
    points = (points + Math.min(5, run.combo)) * times + extra;
    sound.perfect(run.combo);
    buzz('win');
    fx.confetti(wx(stop), bird.root.position.y, 0, 12 + Math.min(24, run.combo * 5));
    pop(cm < 2 ? 'Unreal!' : GOLD_WORDS[(run.combo - 1) % GOLD_WORDS.length], `${fmt(cm)} cm${run.mode === 'daily' ? '' : `  +${points}`}${run.left == null ? '' : `  +${RUSH.gold} s`}`, 'gold');
    if (run.feathers < MAX_FEATHERS && !hot) {
      run.feathers++;
      if (winged()) fullWings();
      else if (store.flaps + store.dodges < 2) setTimeout(() => toast('Feather! Spend it to dodge the fox, slide further or flap back up'), 350);
    }
  } else {
    run.combo = run.golds = 0;
    points = points * times + extra;
    sound.safe();
    buzz('light');
    const plus = run.mode === 'daily' || points === 1 ? '' : `+${points}`;
    if (word) pop(word, sub || plus, dodged ? 'gold' : 'bad');
    else if (cur.ledge.tiny) pop('Tiny plank!', `${fmt(cm)} cm  ${plus}`); else pop(`${fmt(cm)} cm`, plus);
  }
  run.score += points;
  setHeat(hot ? 4 : run.combo);
  if (hot && !next?.fever) document.body.classList.remove('fever');
  if (run.golds >= FEVER_AT && run.mode !== 'daily') startFever();
  showScore(true);
  settled = gold ? 0.45 : dodged ? 0.02 : 0.3;
  checkGoal();
  save();
  go('settle');
}

function fullWings() {
  run.winged = 1;
  sound.trick(3);
  if (!store.seen.wings) { store.seen.wings = true; setTimeout(() => toast('Full wings! +1 every stop while you hold all three'), 350); }
}

/** The first nets are practice: get it wrong and you just drop back in for another go. */
function lesson(tip) {
  if (cur.ledge.net == null || store.slams || run.mode === 'daily' || run.lessons >= 3) return false;
  run.lessons++;
  held = false;
  retry();
  toast(tip);
  return true;
}
/** Drop back in from the sky at the start of the same ledge. */
function retry() {
  screech(0);
  target.visible = false;
  startS = 0;
  run.lead = false;
  mercy = true;
  prepareLedge();
  fall = null;
  waited = 0;
  foxHome = -2.4;
  bird.root.visible = true;
  fox.root.visible = !away();
  bird.root.rotation.set(0, 0, 0);
  sound.whoosh();
  hop = { x0: cur.x, y0: cur.y + 9, x1: cur.x, y1: cur.y, h: 0, d: 0.55, t: 0, k: 0 };
  go('drop');
}

function beginFall(v, cause = 'fall') {
  if (lesson('Too far! Let go when the ring turns gold')) return;
  verdict = 'fall';
  run.cause = cause;
  held = false;
  speed = Math.min(5, v);
  flying = false;
  flip = 0;
  sound.gasp();
  go('midair');
}

function caught(why) {
  run.cause = why;
  verdict = 'short';
  held = false;
  screech(0);
  fall = { from: foxS };
  sound.growl();
  go('caught');
}

function startHop() {
  if (!next) { finishDaily(); return; }
  if (run.left != null && run.left <= 0) { timeUp(); return; }
  if (voyage) { startVoyage(); return; }
  const leap = verdict === 'perfect';
  const far = leap && run.mode !== 'daily' ? leapFor(next.ledge) : 0; // the daily is the same for everyone
  const late = lunge?.shut ? 0.25 : 0; // jaws stuck in the plank
  cur.breakPlank();
  cur.bounce = 0;
  fx.wipe(false);
  sound.crack();
  if (leap) { sound.trick(run.combo); store.leaps++; } else sound.hop();
  const b = bird.root.position;
  hop = { x0: b.x, y0: b.y, x1: next.x + far, y1: next.y, h: leap ? 3.2 : 1.9, d: leap ? 0.86 : 0.6, t: 0, k: 0, far, trick: leap ? trickFor(run.combo) : null };
  if (leap) { fx.puff(b.x, b.y, 0, 9, '#ffe36b', 1); shake = Math.max(shake, 0.1); if (run.mode !== 'daily') layTreats(); }
  const land = leap ? -2.75 : -2.4;
  const hard = run.style === 'hard' && !leap; // right on your heels
  if (away(run.i + 1)) foxJump = null;
  else if (run.away) foxJump = comeBack();
  else foxJump = { wait: (leap ? 0.72 : hard ? 0.05 : 0.26) + late, t: 0, d: hard ? 0.57 : 0.62, x0: cur.x + foxS, y0: cur.y + cur.height(foxS), x1: next.x + land, y1: next.y, land, flop: leap ? 0.55 : 0 };
  fx.feathers(b.x, b.y + 0.4, 0, 3, bird.info.body);
  go('hop');
}

function advance(far = 0, lead = false) {
  startS = far;
  run.lead = lead;
  mercy = false;
  waited = 0;
  old.push({ l: cur, t: 2.2 });
  cur = next;
  run.i++;
  bonks = 0;
  addNext();
  prepareLedge();
  if (run.i % WORLD === 0 && run.mode !== 'daily') setHeat(cur.fever ? 4 : run.combo);
  groundY = cur.y;
  showScore();
}

function land(now) {
  sound.land();
  const p = bird.root.position;
  if (hop?.trick) { fx.ring(p.x, p.y, 14, cur.biome.top[1], 0.7); shake = Math.max(shake, calm.matches ? 0 : 0.14); buzz('light'); }
  else fx.dust(p.x, p.y, 0, 6, cur.biome.top[1]);
  shake = Math.max(shake, 0.05);
  introduce();
  if (run.nap && run.i === run.nap) { sound.growl(); banner('It woke up!', '', 'The fox is after you'); }
  go('ready');
  if (held && run.style === 'hard' && store.running < HARD_LESSONS) { store.running++; save(); }
  if (held) startHold(now);
}

/** Endless ends here. The daily takes a penalty and carries on. */
function fail() {
  if (run.mode === 'daily') {
    run.results.push({ v: verdict, cm: PENALTY });
    run.combo = 0;
    if (!next) { finishDaily(); return; }
    foxJump = { wait: 0, t: 0, d: 0.6, x0: cur.x + foxS, y0: cur.y, x1: next.x - 2.4, y1: next.y };
    cur.breakPlank();
    advance();
    bird.root.visible = true;
    bird.root.rotation.set(0, 0, 0);
    fox.root.visible = true;
    hop = { x0: cur.x, y0: cur.y + 9, x1: cur.x, y1: cur.y, h: 0, d: 0.55, t: 0, k: 0 };
    go('drop');
    return;
  }
  if (run.kit.egg) { // one more life
    run.kit.egg = false;
    run.combo = run.golds = 0;
    run.bald = false;
    run.cause = '';
    bird.tail(true);
    setHeat(0);
    retry();
    const b = bird.root.position;
    fx.confetti(b.x, cur.y + 1, 0, 26);
    sound.saved();
    banner('Hatched!', 'go', 'That was your golden egg');
    showScore();
    return;
  }
  if (run.style === 'rush') { // costs time, not the run
    run.left -= RUSH.miss;
    run.combo = run.golds = 0;
    run.bald = false;
    bird.tail(true);
    setHeat(0);
    if (run.left <= 0) { timeUp(); return; }
    retry();
    pop(`-${RUSH.miss} s`, '', 'bad');
    showScore();
    return;
  }
  endRun();
}

function timeUp() {
  run.left = 0;
  run.cause = 'time';
  sound.time();
  buzz('lose');
  bird.root.visible = fox.root.visible = true;
  endRun();
}

/* ---------- photo finish ---------- */

const photoCam = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
function takePhoto(cm) {
  bird.root.rotation.y = 0;
  poseBird(0, 'teeter');
  const ex = wx(cur.ledge.edge), y = cur.y;
  photoCam.aspect = camera.aspect;
  const half = Math.tan((17 * Math.PI) / 180);
  photoCam.fov = (2 * Math.atan(camera.aspect < 1 ? half / camera.aspect : half) * 180) / Math.PI;
  photoCam.position.set(ex + 1.9, y + 1.05, 4.6);
  photoCam.lookAt(ex - 0.45, y + 0.62, 0);
  photoCam.updateProjectionMatrix();
  photoCam.updateMatrixWorld();
  fx.show(false);
  renderer.render(scene, photoCam);
  fx.show(true);
  const W = canvas.width, H = canvas.height, side = Math.min(W, H);
  const out = document.createElement('canvas');
  out.width = 600; out.height = 740;
  const g = out.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 600, 740);
  g.drawImage(canvas, (W - side) / 2, (H - side) / 2, side, side, 28, 28, 544, 544);
  const at = (x) => {
    _v.set(x, y + 0.02, 0.98).project(photoCam);
    return [28 + ((_v.x * W) / side * 0.5 + 0.5) * 544, 28 + ((-_v.y * H) / side * 0.5 + 0.5) * 544];
  };
  const [ax, ay] = at(wx(stop)), [bx, by] = at(ex);
  g.strokeStyle = '#ef2f2a'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(ax, ay + 12); g.lineTo(ax, ay + 40); g.moveTo(bx, by + 12); g.lineTo(bx, by + 40); g.moveTo(ax, ay + 26); g.lineTo(bx, by + 26); g.stroke();
  g.fillStyle = '#2a1a3a'; g.textAlign = 'center';
  g.font = '64px "Titan One", sans-serif'; g.fillText(`${fmt(cm)} cm`, 300, 652);
  g.font = '700 27px "Baloo 2", sans-serif'; g.fillText('from the edge  ·  Cluck Stop', 300, 702);
  return out;
}

/* ---------- end of run ---------- */

/** The daily pays once, at the end. */
const dailyCorn = () => run.results.reduce((a, r) => a + (r.v === 'perfect' ? 3 : r.v === 'safe' ? 1 : 0), 2);
const nextBird = () => FLOCK.find((b) => !store.owned.includes(b.id));

function goalCard() {
  const box = $('o-goal');
  box.replaceChildren();
  if (!run || run.mode === 'daily') return;
  for (const g of run.met.slice(-2)) {
    const p = document.createElement('p');
    p.className = 'done';
    p.textContent = `Goal done: ${g.text}  +${g.pay} corn`;
    box.append(p);
  }
  const g = GOALS[store.goal];
  if (!g) return;
  const p = document.createElement('p');
  p.textContent = `Next goal: ${g.text}  +${g.pay} corn`;
  box.append(p);
  const n = Math.min(g.of, g.n(run));
  if (g.of > 1 && n > 0) {
    const s = document.createElement('div');
    s.className = 'steps';
    const k = Math.min(10, g.of);
    for (let q = 0; q < k; q++) { const i = document.createElement('i'); if (q < Math.floor((n / g.of) * k)) i.className = 'on'; s.append(i); }
    box.append(s);
  }
}

function overCard({ title, why, nums, days = [], share, again: label, corn }) {
  $('o-title').textContent = title;
  $('o-why').textContent = why;
  $('o-nums').innerHTML = nums; // built only from numbers below
  $('o-days').innerHTML = days.join('');
  const photo = $('o-photo');
  if (run?.photo) photo.src = run.photo.toDataURL('image/jpeg', 0.88); else photo.removeAttribute('src');
  $('b-share').textContent = share;
  $('b-again').textContent = label;
  goalCard();

  const box = $('o-next');
  box.replaceChildren();
  const n = nextBird(), before = store.corn - corn;
  const line = document.createElement('p');
  line.innerHTML = '<svg viewBox="0 0 24 24"><use href="#i-corn"/></svg>';
  line.append(`${corn ? `+${corn} corn${run?.style === 'hard' ? ' (double on Hard)' : ''}` : `${store.corn} corn`}${n && store.corn < n.at ? `, ${n.at - store.corn} to go for ${n.name}` : ''}`);
  box.append(line);
  if (n && store.corn >= n.at) {
    const b = document.createElement('button');
    b.className = 'btn hot';
    b.textContent = `You can get ${n.name}`;
    b.onclick = () => { sound.tap(); openShop(); };
    box.append(b);
  } else if (n) {
    const pct = (c) => `${(100 * clamp01(c / n.at)).toFixed(1)}%`;
    box.insertAdjacentHTML('beforeend', `<div class="bar"><i style="--from:${pct(before)};--w:${pct(store.corn)}"></i></div>`);
  }
  save();
  $('toast').classList.remove('show');
  screen('over');
}

function endRun() {
  go('over');
  document.body.classList.remove('fever');
  duck(0.45);
  store.runs++;
  setDanger(0);
  coach();
  const { style } = run, prev = store.bests[style];
  const best = run.score > prev;
  if (best) store.bests[style] = run.score;
  store.best = store.bests.easy;
  if (run.closest !== null && (store.bestCm === null || run.closest < store.bestCm)) store.bestCm = run.closest;
  const L = cur.ledge;
  const over = fall?.over ?? 0;
  const why = run.cause === 'time' ? `${run.cleared} ${run.cleared === 1 ? 'ledge' : 'ledges'} in ${RUSH.seconds} seconds, ${run.perfects} gold.`
    : run.cause === 'bite' ? 'It had your tail already. Tap to dodge.'
    : run.cause === 'slow' && style === 'hard' ? 'On Hard, hold before you land.'
    : run.cause === 'held' ? 'You have to let go at some point.'
    : verdict === 'fall' ? `You overshot by ${fmt(Math.max(0.1, over))} cm.`
    : run.cause === 'slow' ? 'The fox won’t wait for ever.'
    : run.cause === 'flop' ? 'Hold on until the net throws you.'
      : `You stopped ${fmt(Math.max(0.1, (L.cliff - stop) * CM_PER_UNIT))} cm short of the plank.`;
  let title = run.cause === 'time' ? 'Time!' : run.cause === 'bite' ? 'Chomp!' : verdict === 'fall' ? 'Too cocky!' : run.cause === 'slow' ? 'Too slow!' : 'Too chicken!';
  const short = prev - run.score;
  const name = style === 'easy' ? '' : `${MODES[style].name} `;
  let extra = best && run.score > 0 ? '<p class="new">New best</p>'
    : run.score > 0 && short <= Math.max(3, prev * 0.25) ? `<p class="new">${short ? `Only ${short} off your best!` : 'Level with your best!'}</p>`
    : `<p>${name}best ${prev}</p>`;
  if (run.target != null) {
    const won = run.score > run.target;
    title = won ? 'Dare won!' : title;
    extra = `<p${won ? ' class="new"' : ''}>${won ? 'You beat' : 'Dare:'} ${run.target}</p>`;
  }
  overCard({
    title, why, corn: run.purse,
    nums: `<div class="num">${run.score}</div>${extra}`,
    share: 'Dare a friend', again: 'Go again',
  });
}

function dailyRows(results) {
  return results.map((r, i) => {
    const c = r.v === 'perfect' ? 'var(--corn)' : r.v === 'safe' ? '#58bf3f' : 'var(--red)';
    const label = r.v === 'fall' ? 'Fell' : r.v === 'short' ? 'Fox' : `${fmt(r.cm)} cm`;
    return `<div><span>${i + 1}</span><i style="--w:${Math.max(4, Math.min(100, (r.cm / 150) * 100)).toFixed(0)}%;--c:${c}"></i><span>${label}</span></div>`;
  });
}

function finishDaily() {
  go('over');
  duck(0.45);
  const cm = Math.round(run.results.reduce((a, r) => a + r.cm, 0));
  const y = new Date();
  y.setDate(y.getDate() - 1);
  store.streak = store.lastDaily === todayKey(y) ? store.streak + 1 : 1;
  store.lastDaily = run.key;
  store.daily = { key: run.key, cm, results: run.results };
  if (run.closest !== null && (store.bestCm === null || run.closest < store.bestCm)) store.bestCm = run.closest;
  bank(dailyCorn());
  showDaily(run.purse);
}

function showDaily(corn) {
  const d = store.daily;
  overCard({
    title: `Daily ${dailyNumber(d.key)}`,
    why: d.results.every((r) => r.v === 'perfect') ? 'Five golds. Nobody will believe you.' : 'Total from the edge. Lower is better.',
    nums: `<div class="num" style="font-size:58px">${d.cm}</div><p>cm${store.streak > 1 ? ` · ${store.streak} days running` : ''}</p>`,
    days: dailyRows(d.results), share: 'Share result', again: 'Play endless', corn,
  });
}

function shareMessage() {
  if (run?.mode === 'daily') {
    const d = store.daily;
    const row = d.results.map((r) => ({ perfect: '🟨', safe: '🟩', fall: '💀', short: '🦊' })[r.v]).join('');
    return `Cluck Stop daily ${dailyNumber(d.key)}\n${row}\n${d.cm} cm from the edge ${gameUrl()}`.trim();
  }
  const link = gameUrl(dareHash(run.seed, run.score, run.style));
  const close = run.closest !== null ? ` Closest call: ${fmt(run.closest)} cm from the edge.` : '';
  return `🐔 I scored ${run.score} on Cluck Stop${run.style === 'easy' ? '' : ` (${MODES[run.style].name})`}.${close} ${link ? `Same ledges, your turn: ${link}` : 'Beat that.'}`;
}

/* ---------- screens ---------- */

function again() {
  sound.tap();
  duck(1);
  if (run?.mode === 'duel') beginRun('duel', { seed: run.seed, target: run.target, style: run.style });
  else beginRun('endless');
  screen('play');
}

function goHome() {
  duck(1);
  if (dare) beginRun('duel', dare); else beginRun('endless');
  $('dare').textContent = dare ? `You’ve been dared to beat ${dare.target}${dare.style === 'easy' ? '' : ` on ${MODES[dare.style].name}`}` : '';
  const g = dare ? null : GOALS[store.goal];
  $('goal').replaceChildren();
  if (g) { const b = document.createElement('b'); b.textContent = 'Goal: '; $('goal').append(b, `${g.text}  +${g.pay} corn`); }
  for (const b of $('modes').children) {
    const m = b.dataset.mode, on = m === run.style;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', on);
    b.lastChild.textContent = store.bests[m] ? `Best ${store.bests[m]}` : 'New';
  }
  $('mode-line').textContent = MODES[run.style].line;
  const done = store.daily?.key === todayKey();
  $('daily-tag').textContent = done ? `${store.daily.cm} cm` : 'New';
  $('b-daily').classList.toggle('hot', !done);
  $('flock-tag').textContent = `${store.corn} corn`;
  $('b-flock').classList.toggle('hot', done && (nextBird()?.at ?? Infinity) <= store.corn);
  $('b-sfx').classList.toggle('off', !store.sfx);
  $('b-music').classList.toggle('off', !store.music);
  screen('home');
}

function setBird(id) {
  store.bird = id;
  save();
  const p = bird.root.position.clone();
  bird.dispose();
  bird = makeBird(id);
  bird.tail(!run?.bald);
  bird.root.position.copy(p);
  scene.add(bird.root);
}

const click = (id, fn) => $(id).addEventListener('click', () => { wakeAudio(); sound.tap(); $(id).blur(); fn(); });
click('b-again', () => { if (run?.mode === 'daily' && dare) dare = null; again(); });
click('b-home', goHome);
click('b-close', goHome);
click('b-daily', () => {
  const key = todayKey();
  if (store.daily?.key === key) {
    run = { mode: 'daily', key, seed: '', photo: null, results: store.daily.results };
    go('over');
    showDaily(0);
  } else {
    beginRun('daily', { key });
    screen('play');
    banner('5 ledges');
  }
});
click('b-flock', openShop);
for (const b of $('modes').children) {
  b.addEventListener('click', () => {
    wakeAudio();
    b.blur();
    store.mode = b.dataset.mode;
    save();
    dare = null; // picking a mode means playing your own run
    if (store.mode === 'hard') sound.growl(); else sound.cluck(store.mode === 'rush' ? 1.6 : 1.1);
    goHome();
  });
}
for (const [id, key] of [['b-sfx', 'sfx'], ['b-music', 'music']]) {
  click(id, () => { store[key] = !store[key]; save(); setAudio({ [key]: store[key] }); $(id).classList.toggle('off', !store[key]); });
}
click('b-share', async () => {
  const photo = run.photo ? await new Promise((ok) => run.photo.toBlob(ok, 'image/png')) : null;
  const r = await shareText(shareMessage(), photo);
  if (r === 'copied') toast('Copied. Paste it to a friend');
  if (r === 'failed') toast('Couldn’t share from here');
});
addEventListener('hashchange', () => { dare = parseDare(location.hash); goHome(); });

const thumbScene = new THREE.Scene();
thumbScene.add(new THREE.HemisphereLight('#ffffff', '#b9a6d8', 2.3));
const thumbSun = new THREE.DirectionalLight('#fff4dc', 2.4);
thumbSun.position.set(3, 6, 4);
thumbScene.add(thumbSun);

function shopLine(btn, name, line, price) {
  const b = document.createElement('b'), s = document.createElement('small'), p = document.createElement('span');
  b.textContent = name;
  s.textContent = line;
  p.className = 'price';
  if (typeof price === 'number') p.innerHTML = `<svg viewBox="0 0 24 24"><use href="#i-corn"/></svg>${price}`; else p.textContent = price;
  btn.append(b, s, p);
}
function cantAfford(price) { toast(`${price - store.corn} more corn needed`); sound.clunk(); }

function fillShop() {
  $('f-corn').lastChild.textContent = store.corn;
  const kit = $('f-kit');
  kit.replaceChildren();
  for (const [id, p] of Object.entries(POWERS)) {
    const on = !!store.kit[id], btn = document.createElement('button');
    btn.className = on ? 'sel' : store.corn < p.price ? 'dear' : '';
    btn.innerHTML = `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`;
    shopLine(btn, p.name, p.line, on ? 'Ready. Undo?' : p.price);
    btn.onclick = () => {
      if (on) { store.kit[id] = false; store.corn += p.price; sound.tap(); }
      else if (store.corn < p.price) { cantAfford(p.price); return; }
      else { store.kit[id] = true; store.corn -= p.price; sound.goal(); buzz('light'); }
      save();
      fillShop();
    };
    kit.append(btn);
  }
  for (const btn of $('f-list').children) {
    const info = birdById(btn.dataset.bird), owned = store.owned.includes(info.id);
    btn.className = store.bird === info.id ? 'sel' : !owned && store.corn < info.at ? 'dear' : '';
    btn.querySelectorAll('b,small,.price').forEach((e) => e.remove());
    shopLine(btn, info.name, info.line, owned ? (store.bird === info.id ? 'Playing' : 'Play') : btn.dataset.sure ? 'Tap again to buy' : info.at);
  }
}

function openShop() {
  const list = $('f-list');
  list.replaceChildren();
  const cam = new THREE.PerspectiveCamera(24, camera.aspect, 0.1, 30);
  if (camera.aspect < 1.25) cam.fov = (2 * Math.atan((Math.tan((12 * Math.PI) / 180) * 1.25) / camera.aspect) * 180) / Math.PI;
  cam.position.set(3.75, 1.9, 3.95);
  cam.lookAt(0, 0.88, 0);
  cam.updateProjectionMatrix();
  const bg = ['#8fdcff', '#ffd98a', '#ffb3cd', '#c3f0a8', '#ffe07a', '#d9c4ff', '#a8efe6', '#ffc09a'];
  FLOCK.forEach((info, i) => {
    const b = makeBird(info.id);
    b.update(1, 0.4, 'idle');
    thumbScene.background = new THREE.Color(bg[i]);
    if (info.neck) b.root.scale.setScalar(0.9);
    thumbScene.add(b.root);
    renderer.render(thumbScene, cam);
    const c = document.createElement('canvas');
    c.width = 300; c.height = 240;
    const W = canvas.width, H = canvas.height, w = Math.min(W, H * 1.25), h = w / 1.25;
    c.getContext('2d').drawImage(canvas, (W - w) / 2, (H - h) / 2, w, h, 0, 0, 300, 240);
    b.dispose();
    const btn = document.createElement('button');
    btn.dataset.bird = info.id;
    btn.append(c);
    btn.onclick = () => {
      if (store.owned.includes(info.id)) { setBird(info.id); sound.cluck(1.2); goHome(); return; }
      if (store.corn < info.at) { cantAfford(info.at); return; }
      if (!btn.dataset.sure) { for (const o of list.children) delete o.dataset.sure; btn.dataset.sure = 1; sound.tap(); fillShop(); return; }
      delete btn.dataset.sure;
      store.corn -= info.at;
      store.owned.push(info.id);
      setBird(info.id);
      sound.unlock();
      buzz('win');
      fillShop();
      toast(`${info.name} is yours`);
    };
    list.append(btn);
  });
  fillShop();
  $('f-scroll').scrollTop = 0;
  screen('flock');
}

/* ---------- per-frame ---------- */

function poseBird(dt, pose) {
  const onPlank = Math.max(0, (birdS - cur.ledge.cliff) / Math.max(0.1, cur.ledge.edge - cur.ledge.cliff));
  const sag = onPlank > 0 && onPlank <= 1 ? cur.bounce * onPlank * onPlank : 0;
  const L = cur.ledge;
  const step = L.net != null && !flying && !airY && birdS <= L.net + 1e-6 ? PAD_HEIGHT * smooth(clamp01((birdS - L.net + 0.6) / 0.5)) : 0;
  // Toes sit exactly at birdS, so what you see is what is measured. Somersaults turn about the middle.
  const mid = 0.55 * grow;
  bird.root.position.set(wx(birdS) - 0.2 * grow + Math.sin(flip) * mid, cur.y + cur.height(birdS) - sag + airY + step + mid * (1 - Math.cos(flip)), 0);
  if (flip) bird.root.rotation.z = flip;
  else if (birdS < cur.ledge.cliff) bird.root.rotation.z = damp(bird.root.rotation.z, Math.atan(slopeAt(cur.ledge, birdS)), 20, dt);
  else bird.root.rotation.z = damp(bird.root.rotation.z, 0, 20, dt);
  bird.update(dt, time, pose, speed);
}

function step(dt, now, gap) {
  const L = cur.ledge;
  clock += dt;
  slow = 1;
  const teach = state === 'run' && flying && L.net != null && store.slams < SLAM_LESSONS && !calm.matches;
  if (teach) { // learning the net: hang in the air, longer still while the ring is gold
    slow = onTarget ? 0.38 : 0.62;
    holdStart += Math.min(gap, 50) * (1 - slow);
    plankFrom += Math.min(gap, 50) * (1 - slow);
  }
  if (state === 'run' && gap > 100) { holdStart += gap - 40; plankFrom += gap - 40; } // a stutter must not teleport the bird
  if (run.left != null && run.started && !['voyage', 'over'].includes(state)) {
    run.left -= dt;
    const s = Math.ceil(run.left);
    if (s !== lastSecond) { lastSecond = s; showScore(); if (s <= 10 && s > 0) sound.ding(); if (s === 0 && ['run', 'skid', 'lunge'].includes(state)) banner('Last one!', 'go'); }
    if (run.left <= 0 && state === 'ready') { timeUp(); return; }
  }
  const waiting = state === 'ready' || state === 'run' || state === 'rewind';
  const since = (now - plankFrom) / 1000;
  if ((L.slide || L.crumble) && waiting) setPlank(L, since);
  if (L.crumble) {
    const c = L.crumble;
    cur.shaky = waiting && lostBoards < c.most && since > c.delay - 0.3;
    if (waiting && cur.lost > lostBoards) { sound.crack(); if (document.body.dataset.screen === 'play') buzz('light'); fx.dust(wx(L.edge) + 0.15, cur.y - 0.1, 0, 3, '#a59a92'); }
    lostBoards = cur.lost;
  }
  if (L.gate) {
    const k = gateDrop(L, since);
    cur.setGate(k);
    if (k === 1 && !gateShut && state === 'ready') sound.ding();
    gateShut = k === 1;
  }
  // The bird swells and shrinks with a bit of wobble.
  growV += (((big ? MEGA : 1) - grow) * 190 - growV * 13) * dt;
  grow += growV * dt;
  bird.grow(grow);
  if (L.wind && !['over', 'hop', 'voyage'].includes(state) && Math.random() < dt * 9) fx.gust(bird.root.position.x + 2, cur.y, Math.sign(L.wind));

  if (state === 'ready') {
    const onHome = document.body.dataset.screen === 'home';
    poseBird(dt, 'idle');
    bird.root.rotation.y = damp(bird.root.rotation.y, onHome ? -2.3 : 0, 8, dt);
    const hard = run.style === 'hard';
    if (run.i > 0 && document.body.dataset.screen === 'play' && (!foxJump || hard) && !napping()) {
      const k = clock / patience();
      foxS = lerp(foxHome, startS - 1.05, hard ? clamp01(k) ** 1.6 : clamp01(k));
      foxPose = hard ? 'run' : 'prowl';
      setDanger(hard ? clamp01(k * 1.2 - 0.2) : clamp01(k * 2.4 - 1.4) * 0.8);
      if (foxJump) { /* still in the air */ }
      else if (hard) { if (k > 0.35 && !fall?.warned) { fall = { warned: true }; sound.growl(); if (patience() > 0.8) pop('Run!', '', 'bad'); } }
      else if (k > 0.6 && !fall?.warned) { fall = { warned: true }; sound.growl(); pop('Hurry!', '', 'bad'); }
      if (k >= 1 && !foxJump) caught('slow');
    }
  } else if (state === 'run') {
    setDanger(damp(danger, 0, 9, dt));
    ticks = Math.max(0, Math.floor((now - holdStart) * TICKS_PER_MS));
    if (gateTick >= 0 && ticks >= gateTick) { birdS = path.s[gateTick]; bonk(); return; }
    const n = Math.min(ticks, path.s.length - 1);
    const s = path.s[n];
    speed = path.v[n];
    stepDist += s - birdS;
    birdS = s;
    const surface = surfaceAt(L, s);
    pickups(s);
    flight(path.air[n]);
    aim(n);
    if (stepDist > (big ? 1.1 : 0.75) && !flying) {
      stepDist = 0;
      if (big) { sound.stomp(); shake = Math.max(shake, 0.09); } else sound.step(speed, s > L.cliff);
      if (cur.fever) fx.confetti(wx(s) - 0.3, cur.y + cur.height(s) - 0.3, 0, 2);
      fx.dust(wx(s) - 0.3, cur.y + cur.height(s), 0, 2, surface === 'mud' ? '#8d5732' : surface === 'water' ? '#8fd3ff' : surface === 'ice' ? '#ffffff' : cur.biome.top[0], 0.8);
    }
    if (L.chili != null && s >= L.chili && !chiliHot) {
      chiliHot = true;
      if (cur.chili) cur.chili.visible = false;
      sound.chili();
      buzz('heavy');
      shake = 0.12;
      pop('Chilli!', '', 'bad');
    }
    if (chiliHot) fx.flame(wx(s) - 0.4, cur.y + cur.height(s) + 0.1, 0);
    poseBird(dt, flying ? 'air' : 'run');
    bird.root.rotation.y = damp(bird.root.rotation.y, 0, 22, dt);
    foxPose = clock > 0.12 ? 'run' : foxPose;
    if (clock > 0.12) foxS = Math.min(foxLeash(), Math.max(foxS, damp(foxS, s - (run.style === 'hard' ? 1.45 : 2), 5, dt)));
    if (store.runs === 0 && run.i < 2 && run.mode === 'endless' && !coached && ticks >= L.safeTicks[0] - 24) {
      coached = true; // shown early: people take about a quarter of a second to react
      banner('Let go!', 'go');
    }
    if (s > L.edge + (flying && L.net != null ? 1.3 : 0)) beginFall(speed, 'held');
  } else if (state === 'skid') {
    const v = skid.v[Math.min(skid.v.length - 1, Math.floor(skidAt))];
    const near = Math.min(Math.abs(stop - L.edge), Math.abs(stop - L.cliff));
    const left = Math.min(stop, L.edge) - birdS;
    const flapping = skid.flap && skidAt < skid.flap;
    // With a feather in hand, a stop anywhere near the start of the plank is a decision, so give it time.
    const choice = run.feathers > 0 && !flapping && !flying && Math.abs(stop - L.cliff) < FLAP_REACH && stop - birdS < 0.9;
    if (choice && store.flaps < 3 && verdict === 'short' && !flapHint) { flapHint = true; banner('Tap!', 'tap', 'to flap further'); }
    if (!flapping && !flying && ((near < 0.4 && left < 0.6 && v < 3.6) || choice)) {
      slow = near < 0.13 && !choice ? 0.3 : 0.45;
      beatAt -= dt;
      if (beatAt <= 0) { sound.tension(1); beatAt = 0.3; buzz('light'); }
    }
    skidAt += dt * slow * 480;
    const n = Math.min(skid.s.length - 1, Math.floor(skidAt));
    birdS = skid.s[n];
    speed = skid.v[n];
    const surface = surfaceAt(L, birdS);
    if (gateTick >= 0 && n >= gateTick) { bonk(); return; }
    pickups(birdS);
    if (L.spring != null && !flapping) {
      flight(skid.air[n]);
      if (flying) {
        screech(0);
        poseBird(dt, 'air');
        foxPose = 'run';
        foxS = Math.min(foxLeash(), damp(foxS, birdS - 1.7, 4, dt));
        if (birdS > L.edge + 0.25) { fall = { over: (stop - L.edge) * CM_PER_UNIT }; beginFall(speed); }
        return;
      }
    }
    if (skid.slam && !slammed) {
      const k = clamp01(n / skid.slam);
      airY = skid.from * (1 - k * k);
      const level = Math.round(flip / 6.2832) * 6.2832;
      flip = damp(flip, level, 30, dt);
      fx.trail(wx(birdS), cur.y + airY + 1.1, 0, '#ffffff', 0.12, 0.3, 0.3);
      foxPose = 'run';
      foxS = Math.min(foxLeash(), damp(foxS, birdS - 1.7, 4, dt));
      if (k >= 1) {
        slammed = true;
        flying = false;
        airY = flip = 0;
        bird.root.rotation.z = 0;
        if (birdS <= L.edge) { thump(1); impact = 0.16; }
      }
      poseBird(dt, 'slam');
      return;
    }
    if (impact > 0) { impact -= dt; slow = 0.22; }
    if (flapping) {
      poseBird(dt, 'air');
      bird.root.position.y += Math.sin((skidAt / skid.flap) * Math.PI) * 0.75;
      foxPose = 'run';
      foxS = Math.min(foxLeash(), damp(foxS, birdS - 1.7, 4, dt));
      return;
    }
    if (surface !== lastFloor && birdS < L.cliff && speed > 0.8) {
      if (surface === 'water') { sound.splash(); fx.splash(wx(birdS), cur.y, speed, 14); pop('Splash!'); }
      if (surface === 'ice') { sound.slip(); pop('Wheee!'); }
      if (surface === 'mud') { sound.squelch(); fx.skid(wx(birdS), cur.y, '#7a4727', speed); shake = Math.max(shake, 0.08); pop('Squelch!'); }
    }
    lastFloor = surface;
    if (surface === 'ice' && speed > 1) spin += dt * slow * 9; else spin = damp(spin, Math.round(spin / 6.2832) * 6.2832, 9, dt);
    stepDist += speed * dt * slow;
    if (stepDist > 0.12 && speed > 0.25) {
      const ink = birdS > L.cliff ? '#7d4c24' : { water: '#d7f0ff', ice: '#ffffff', mud: '#4a2813', grass: cur.biome.lip }[surface];
      fx.mark(wx(birdS) - 0.1, cur.y + cur.height(birdS), stepDist * 1.3, Math.atan(slopeAt(L, birdS)), ink, birdS > L.cliff);
      stepDist = 0;
    }
    screech(speed, surface);
    if (surface === 'water' && speed > 0.6 && Math.random() < dt * 50 * slow) fx.splash(wx(birdS), cur.y, speed);
    else if (speed > 0.6 && Math.random() < dt * 60 * slow) {
      const c = birdS > L.cliff ? '#d9a368' : surface === 'ice' ? '#e8fbff' : surface === 'mud' ? '#7a4727' : cur.biome.top[0];
      fx.skid(wx(birdS), cur.y + cur.height(birdS), c, speed);
    }
    poseBird(dt, 'skid');
    bird.root.rotation.y = spin;
    foxPose = 'run';
    foxS = Math.min(foxLeash(), damp(foxS, birdS - 1.7, 4, dt * slow));
    if (birdS > L.edge && stop - L.edge > 0.16) { screech(0); fall = { over: (stop - L.edge) * CM_PER_UNIT }; beginFall(speed); return; }
    if (n >= skid.s.length - 1 || birdS > L.edge) {
      screech(0);
      if (verdict === 'fall') { // so close: teeter first, then go
        birdS = L.edge;
        flip = 0;
        if (lesson('A bit too far! Let go when the ring turns gold')) return;
        fall = { over: (stop - L.edge) * CM_PER_UNIT };
        sound.gasp();
        go('totter');
      } else if (verdict === 'short' && L.net != null && !skid.slam) {
        // Let go too soon. The first time, show them how it works and let them try again.
        const onPad = stop >= L.net - 1e-6;
        if (onPad) { cur.spring(); sound.flop(); pop('Flop!', '', 'bad'); }
        if (!store.slams && run.mode !== 'daily' && run.lessons < 3) { run.lessons++; toast('Keep holding until the net throws you'); go('rewind'); } else if (napping()) stirs(); else { caught('short'); run.cause = 'flop'; }
      } else if (verdict === 'short') {
        if (run.i === 0 && run.mode !== 'daily') { toast('Hold a bit longer. Reach the plank'); sound.cluck(0.8); go('rewind'); } else if (napping()) stirs(); else caught('short');
      } else {
        run.grabbed = !!cur.bait;
        grabBait();
        run.grabbed &&= !cur.bait;
        if (inReach()) startLunge(); else landSafe();
      }
    }
  } else if (state === 'rewind') {
    birdS = lerp(stop, startS, clamp01((clock - 0.35) / 0.4));
    speed = 4;
    poseBird(dt, clock > 0.35 ? 'run' : bonks ? 'panic' : 'idle');
    bird.root.rotation.y = damp(bird.root.rotation.y, clock > 0.35 && clock < 0.75 ? Math.PI : 0, 20, dt);
    foxS = damp(foxS, -2.35, 6, dt);
    foxPose = bonks || run.i ? 'prowl' : 'sleep';
    if (clock > 0.85) { prepareLedge(); go('ready'); fall = null; if (bonks && run.style !== 'hard') clock = patience() * Math.min(0.9, bonks * 0.3); if (held) startHold(now); }
  } else if (state === 'lunge') {
    speed = 0;
    bird.root.rotation.y = damp(bird.root.rotation.y, Math.round(bird.root.rotation.y / 6.2832) * 6.2832, 12, dt);
    poseBird(dt, 'scared');
    if (clock < lunge.t) { // wind-up
      const k = clock / lunge.t;
      setDanger(0.3 + 0.7 * k);
      foxS = damp(foxS, Math.min(foxLeash(), birdS - 1.15) - 0.25 * k, 9, dt);
      foxPose = 'stalk';
      beatAt -= dt;
      if (beatAt <= 0) { sound.tension(1); beatAt = 0.34 - 0.14 * k; buzz('light'); }
    } else {
      lunge.from ??= foxS;
      const k = clamp01((clock - lunge.t) / 0.13);
      foxPose = 'leap';
      foxS = lerp(lunge.from, birdS - 0.55, k);
      if (k >= 1) bitten();
    }
  } else if (state === 'voyage') {
    ride(dt);
    return;
  } else if (state === 'settle') {
    speed = 0;
    bird.root.rotation.y = damp(bird.root.rotation.y, Math.round(bird.root.rotation.y / 6.2832) * 6.2832, 12, dt);
    poseBird(dt, verdict === 'perfect' ? 'teeter' : lunge?.shut ? 'panic' : 'cheer');
    if (lunge?.shut) foxPose = 'brake'; // a mouthful of plank, or of tail
    else { foxPose = clock < 0.18 ? 'brake' : 'sulk'; foxS = damp(foxS, foxLeash(), 7, dt); }
    if (clock > settled) startHop();
  } else if (state === 'hop' || state === 'drop') {
    // A trick hangs for a moment at the top.
    if (hop.trick && !calm.matches && hop.k > 0.36 && hop.k < 0.6) slow = 0.5;
    hop.t += dt * slow;
    const k = hop.k = clamp01(hop.t / hop.d);
    const e = state === 'drop' ? k * k : k;
    const y = lerp(hop.y0, hop.y1, e) + Math.sin(k * Math.PI) * hop.h;
    const x = lerp(hop.x0, hop.x1, k) - 0.2 * k;
    if (hop.trick && !calm.matches) trick(dt, x, y, k);
    else {
      bird.root.position.set(x, y, 0);
      bird.root.rotation.set(0, 0, state === 'hop' ? (0.5 - k) * 0.5 : 0);
      bird.update(dt, time, 'air', 0);
    }
    for (const m of treats) {
      if (!m.visible) continue;
      m.rotation.y = time * 5;
      if (hop.trick && k >= m.userData.k - 0.03) { m.visible = false; earn(1); sound.corn(3 + treats.indexOf(m) * 2); fx.confetti(m.position.x, m.position.y - 0.3, 0, 3); }
    }
    if (state === 'drop' && !foxJump) { foxS = damp(foxS, foxHome, 9, dt); foxPose = 'prowl'; }
    if (k >= 1) {
      if (state === 'hop') advance(hop.far, !!hop.trick);
      bird.root.rotation.set(0, 0, 0);
      fall = null;
      land(now);
    }
  } else if (state === 'totter') {
    slow = 0.6;
    poseBird(dt, 'teeter');
    foxPose = 'brake';
    if (clock > 0.12) tapPrompt();
    bird.root.rotation.z = -(clamp01((clock - 0.45) / 0.35) ** 2) * 1.1;
    if (clock > 0.8) { speed = 0.9; go('falling'); startDrop(); }
  } else if (state === 'midair') {
    // The Wile E. Coyote beat: hang, look at the camera, realise.
    birdS += speed * dt * Math.max(0, 1 - clock / 0.28);
    if (!fall?.over) fall = { over: Math.max(0.1, (birdS - L.edge) * CM_PER_UNIT) };
    bird.root.position.set(wx(birdS) - 0.2 * grow, cur.y + airY + 0.05 + Math.sin(clock * 30) * 0.03, 0);
    bird.root.rotation.z = 0;
    bird.update(dt, time, 'panic', 0);
    foxPose = 'brake';
    foxS = damp(foxS, foxLeash(), 6, dt);
    tapPrompt();
    if (clock > (run.feathers ? 0.85 : 0.62)) { speed = 0.7; go('falling'); startDrop(); }
  } else if (state === 'falling') {
    fall.vy -= 24 * dt;
    fall.y += fall.vy * dt;
    fall.x += speed * dt;
    bird.root.position.set(fall.x, fall.y, 0);
    bird.root.rotation.z -= dt * 5;
    bird.update(dt, time, 'panic', 0);
    foxPose = 'smug';
    if (fall.y < cur.y + (sea.on ? SEA_LEVEL - 0.7 : -11) && bird.root.visible) {
      bird.root.visible = false;
      buzz('lose');
      if (sea.on) {
        sound.splash();
        fx.splash(fall.x, cur.y + SEA_LEVEL, 1.5, 40);
        fx.ring(fall.x, cur.y + SEA_LEVEL, 20, '#e6fbff', 1.1);
        fx.feathers(fall.x, cur.y + SEA_LEVEL + 0.4, 0, 8, bird.info.body);
      } else {
        sound.poof();
        fx.puff(fall.x, cur.y - 10.5, 0, 14, '#ffffff', 2.4);
        fx.feathers(fall.x, cur.y - 9.5, 0, 14, bird.info.body);
      }
      shake = calm.matches ? 0 : 0.3;
    }
    if (clock > 1.35) fail();
  } else if (state === 'rescue') {
    const k = clamp01(clock / 0.7);
    bird.root.position.set(lerp(hop.x0, hop.x1, k), lerp(hop.y0, hop.y1, k) + Math.sin(k * Math.PI) * 1.3, 0);
    bird.root.rotation.z = lerp(hop.rz, 0, k);
    bird.update(dt, time, 'air', 0);
    if (Math.random() < 0.5) fx.feathers(bird.root.position.x, bird.root.position.y, 0, 1, '#ffcf1f');
    if (k >= 1) {
      run.combo = run.golds = 0;
      airY = 0;
      flying = false;
      run.score++;
      run.cleared++;
      setHeat(0);
      showScore(true);
      verdict = 'safe';
      birdS = stop = Math.max(L.cliff + 0.1, L.edge - 0.3);
      settled = 0.35;
      sound.land();
      go('settle');
    }
  } else if (state === 'caught') {
    const k = clamp01(clock / 0.3);
    if (k < 1) {
      poseBird(dt, 'panic');
      foxPose = 'leap';
      foxS = lerp(fall.from, birdS - 0.4, k);
      fall.lift = Math.sin(k * Math.PI) * 0.9;
    } else {
      if (!fall.done) {
        fall.done = true;
        fall.lift = 0;
        bird.root.visible = false;
        fox.root.visible = false;
        sound.chomp();
        buzz('lose');
        shake = calm.matches ? 0 : 0.22;
      }
      const x = wx(birdS), y = cur.y + cur.height(birdS);
      if (clock < 0.85 && Math.random() < dt * 40) fx.puff(x, y + 0.3, 0, 4, '#fff6e6', 1.05);
      if (clock < 0.8 && Math.random() < dt * 22) fx.feathers(x, y + 0.5, 0, 2, bird.info.body);
      if (clock > 0.85) { fox.root.visible = true; foxPose = 'smug'; foxS = birdS; }
      if (clock > 1.35) fail();
    }
  } else if (state === 'over') {
    foxPose = 'smug';
  }

  // Plank bends under the bird.
  const loaded = ['run', 'skid', 'settle', 'totter'].includes(state) && birdS > L.cliff;
  cur.bounce = damp(cur.bounce, loaded ? 0.16 : 0, loaded ? 10 : 6, dt);
}

/** The victory lap: somersaults, twirls and a superhero glide, one per step of the streak. */
function trick(dt, x, y, k) {
  const turn = smooth(clamp01((k - 0.06) / 0.84));
  const a = { flip: -6.2832, back: 6.2832, double: -12.5664 }[hop.trick] ?? 0;
  const mid = 0.62;
  bird.root.position.set(x + Math.sin(a * turn) * mid, y + mid * (1 - Math.cos(a * turn)), 0);
  bird.root.rotation.set(0, hop.trick === 'twirl' ? turn * 12.5664 : 0, a * turn);
  bird.update(dt, time, hop.trick === 'super' && k < 0.86 ? 'fly' : k < 0.14 ? 'slam' : 'air', 0);
  fx.trail(x, y + 0.5, 0, Math.random() < 0.6 ? '#ffe36b' : '#ffffff', hop.trick === 'super' ? 0.2 : 0.13, 0.45, 0.25);
  if (k > 0.45 && !hop.cheer) { hop.cheer = true; fx.confetti(x, y, 0, 6 + Math.min(12, run.combo * 2)); }
}

let prompted = null;
function tapPrompt() {
  if (!run.feathers || prompted === cur) return;
  prompted = cur;
  banner('Tap!', 'tap', 'to flap back');
}

function startDrop() {
  fall = { ...fall, x: bird.root.position.x, y: bird.root.position.y, vy: 1.4 };
  sound.fall();
}

function rescue() {
  run.cause = '';
  showScore();
  pop('Saved!', 'Used a feather', 'gold');
  sound.saved();
  buzz('win');
  const b = bird.root.position;
  hop = { x0: b.x, y0: b.y, x1: wx(Math.max(cur.ledge.cliff + 0.1, cur.ledge.edge - 0.3)) - 0.2 * grow, y1: cur.y, rz: bird.root.rotation.z };
  go('rescue');
}

function updateFox(dt) {
  if (state === 'voyage') return; // it is hanging off the back
  if (tumble) { // over the edge
    const f = tumble;
    f.vy -= 24 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a -= dt * 8;
    fox.root.visible = true;
    fox.root.position.set(f.x, f.y, 0.9);
    fox.root.rotation.z = f.a;
    fox.update(dt, time, 'leap');
    if (f.y < cur.y - 12) { tumble = null; fox.root.rotation.set(0, 0, 0); sound.poof(); fx.puff(f.x, f.y, 0, 10, '#ffffff', 2); }
    return;
  }
  if (foxJump || !away()) { if (state !== 'caught') fox.root.visible = true; } else { fox.root.visible = false; return; }
  if (foxJump) {
    foxJump.wait -= dt;
    if (foxJump.wait <= 0) {
      foxJump.t += dt;
      const k = clamp01(foxJump.t / foxJump.d);
      fox.root.position.set(lerp(foxJump.x0, foxJump.x1, k), lerp(foxJump.y0, foxJump.y1, k) + Math.sin(k * Math.PI) * 2.1, 0);
      fox.update(dt, time, run.i + 1 < run.nap ? 'sleep' : 'leap'); // sleepwalking
      if (k >= 1) {
        foxHome = foxS = foxJump.land ?? -2.4;
        foxFlop = foxJump.flop ?? 0; // it had to stretch for that one
        if (foxFlop) { fx.dust(foxJump.x1, foxJump.y1, 0, 8, '#ffffff', 1.3); sound.flop(); }
        foxJump = null;
      }
      return;
    }
    fox.update(dt, time, 'sulk');
    return;
  }
  if (foxFlop > 0) {
    foxFlop -= dt;
    if (['ready', 'run', 'skid'].includes(state)) { foxS = foxHome; foxPose = 'flop'; }
  }
  const y = cur.y + cur.height(foxS) + (state === 'caught' ? fall?.lift ?? 0 : 0);
  fox.root.position.set(wx(foxS) - 0.35, y, 0);
  fox.root.rotation.z = Math.atan(slopeAt(cur.ledge, foxS)) * (foxS < cur.ledge.cliff ? 1 : 0);
  fox.update(dt, time, run.i < run.nap ? 'sleep' : foxPose, speed);
}

const focus = new THREE.Vector3(3, 0.6, 0);
const want = new THREE.Vector3();
const VIEW_PLAY = new THREE.Vector3(-10, 11.2, 3.9).normalize();
const VIEW_HOME = new THREE.Vector3(-9, 5.6, 6).normalize();
const viewOf = new THREE.Vector3();
const VIEW = VIEW_HOME.clone();
function updateCamera(dt) {
  const L = cur.ledge;
  const edgeX = wx(L.edge);
  const wide = Math.max(1, Math.min(1.22, L.edge / 13)); // pull back so long ledges fit
  let ahead = 4.3 * wide, z = wide, rate = 6;
  const s = document.body.dataset.screen;
  const riding = state === 'voyage' ? voyage.view : null; // every ride is filmed its own way
  VIEW.lerp(s === 'home' || s === 'flock' ? VIEW_HOME : riding ? viewOf.set(...riding.from).normalize() : VIEW_PLAY, 1 - Math.exp(-(riding ? 4 : 7) * dt)).normalize();
  // A wider lens at speed makes the ride rush past.
  const lens = damp(fov, riding && !calm.matches ? riding.lens ?? 34 + voyage.speed * 9 : 30, 4, dt);
  if (Math.abs(lens - 30) > 0.01 || fov !== 30) { fov = Math.abs(lens - 30) < 0.02 ? 30 : lens; camera.fov = fov; camera.updateProjectionMatrix(); }
  if (s === 'home' || s === 'flock') { ahead = 0.55; z = 0.5; rate = 7; }
  else if (state === 'voyage') { ahead = riding?.ahead ?? 2.6; z = riding?.z ?? 0.9; rate = riding ? 11 : 6; }
  else if (state === 'run') { const high = flying && L.net != null; ahead = (high ? 3.4 : 4.5) * wide; if (high) z = wide * 1.12; }
  else if (state === 'skid') { ahead = lerp(1.6, 4.2, clamp01(speed / 6)); z = slow < 1 ? 0.55 : 0.86; rate = slow < 1 ? 7 : 5; }
  else if (['settle', 'totter', 'midair', 'rescue'].includes(state)) { ahead = 1.2; z = verdict === 'perfect' || state === 'totter' ? 0.55 : 0.75; }
  else if (state === 'lunge') { ahead = -0.1; z = 0.58; rate = 8; }
  else if (state === 'hop' && hop.trick) { ahead = 3 * wide; z = wide * 1.14; }
  else if (state === 'ready' && (foxJump?.flop || foxFlop > 0)) { ahead = 2.7 * wide; z = wide * 1.14; } // watch the fox belly-flop
  else if (state === 'caught') { ahead = 0.4; z = 0.6; }
  else if (state === 'falling') { ahead = 0.6; z = 0.95; }
  else if (state === 'over') { ahead = 0.4; z = 0.85; }
  if (big) z *= 1.15;
  if (calm.matches && s === 'play') z = Math.max(z, 0.85);
  const follow = state === 'falling' ? fall.x : state === 'over' && verdict === 'fall' ? edgeX : bird.root.position.x + 0.2;
  want.set(follow + ahead, 0, 0);
  if (state === 'run') want.x = Math.min(want.x, edgeX + 1.8);
  want.y = cur.y + 0.55 + (state === 'falling' ? -Math.min(3, clock * 4) : 0) + (state === 'over' ? -1.6 : 0) + (s === 'home' ? 0.35 : 0);
  if (flying) want.y += airY * 0.4;
  if (state === 'voyage') want.y = bird.root.position.y + (riding ? 1.1 : 0.2);
  if (state === 'hop') want.set(lerp(hop.x0, hop.x1, hop.k) + ahead, lerp(gone.length ? next.y : cur.y, next?.y ?? cur.y, hop.k) + 0.55 + (hop.trick ? Math.sin(hop.k * Math.PI) * 1.1 : 0), 0);
  want.z = riding ? bird.root.position.z * (riding.side ?? 0.45) : 0;
  focus.z = damp(focus.z, want.z, 5, dt);
  focus.x = damp(focus.x, want.x, rate + (state === 'run' ? 3 : 0), dt);
  focus.y = damp(focus.y, want.y, riding ? 8 : 5, dt);
  zoom = damp(zoom, z, rate, dt);
  // Wide windows see less of the lane vertically, so pull back a little.
  const dist = 24.5 * zoom * (camera.aspect > 1 ? 0.9 : Math.max(1, 0.5 / camera.aspect));
  camera.position.copy(focus).addScaledVector(VIEW, dist);
  shake = damp(shake, 0, 9, dt);
  if (!calm.matches && shake > 0.002) {
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake;
  }
  camera.lookAt(focus);
  sun.position.set(focus.x - 6, focus.y + 15, focus.z - 5);
  sun.target.position.copy(focus);
}

let last = performance.now();
let slowFrames = 0;
let frames = 0;
let quality = 0;
let watching = true;
let slowBefore = 0;
const sharpness = pixelRatio;
function setQuality(q) {
  quality = q;
  pixelRatio = q === 0 ? sharpness : Math.min(sharpness, q === 1 ? 1.4 : 1);
  sun.castShadow = q < 2;
  resize();
}
/** Steps the graphics down on slow devices. If that doesn't help, the screen itself is capped
    (battery saver runs at 30 a second), so it puts the good graphics back and stops trying. */
function watchSpeed(gap) {
  if (!watching || gap > 200 || document.hidden) return;
  frames++;
  if (gap > 24) slowFrames++;
  if (frames < 120) return;
  const slowNow = slowFrames;
  frames = slowFrames = 0;
  if (quality === 2) { watching = false; if (slowNow > 0.8 * slowBefore) setQuality(0); return; }
  if (slowNow > 50) { if (quality === 0) slowBefore = slowNow; setQuality(quality + 1); }
}

function frame(now) {
  requestAnimationFrame(frame);
  const gap = now - last;
  last = now;
  const dt = Math.min(0.05, Math.max(0, gap / 1000));
  time += dt;
  watchSpeed(gap);
  step(dt, now, gap);
  updateFox(dt);
  updateCoach();
  cur.update(dt, time);
  next?.update(dt, time);
  for (const o of old) { o.t -= dt; o.l.update(dt, time); if (o.t <= 0) o.l.dispose(); }
  old = old.filter((o) => o.t > 0);
  for (const l of [cur, next]) if (l?.bait) { l.bait.rotation.y = time * 2.6; l.bait.position.y = 0.68 + Math.sin(time * 4) * 0.07; l.baitMark.scale.setScalar(1 + Math.sin(time * 6) * 0.12); if (l.fever) { l.bait.visible = l.baitMark.visible = false; l.bait = null; } }
  if (winged() && ['run', 'skid'].includes(state) && Math.random() < dt * 30) fx.trail(bird.root.position.x - 0.2, bird.root.position.y + 0.5, 0, Math.random() < 0.7 ? '#ffcf1f' : '#fff3b0', 0.09, 0.5, 0.3);
  if (voyage && state !== 'voyage') voyage.update(dt, time, false, null);
  for (const g of gone) { g.t -= dt; if (g.t <= 0) g.v.dispose(); else g.v.update(dt, time, false, fx); }
  gone = gone.filter((g) => g.t > 0);
  target.visible &&= state === 'run';
  updateCamera(dt);
  if (state !== 'voyage' && !gone.length) groundY = damp(groundY, cur.y, 5, dt);
  updateSky(dt, groundY);
  clouds.update(dt, focus.x, groundY);
  if (sea.on) sea.update(time, focus.x, focus.z, groundY + SEA_LEVEL);
  stars.update(focus.x, focus.y);
  fx.update(dt * slow);
  tickMusic();
  renderer.render(scene, camera);
}

store.owned ??= FLOCK.filter((b) => b.at <= store.corn).map((b) => b.id); // birds used to unlock by themselves
setAudio({ sfx: store.sfx, music: store.music });
goHome();
// Compile everything up front, so the first cloud bank or fog doesn't stutter.
const warm = new THREE.InstancedMesh(SHAPES.blob, cloudStuff, 1);
scene.add(warm);
renderer.compile(scene, camera);
warm.removeFromParent();
initAudio(); // build it now, so the very first hold doesn't stutter
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor && window.top === window) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// A read-only window into the game for automated play-testing.
window.__cluck = {
  get state() { return state; },
  get run() { return run; },
  get ledge() { return cur?.ledge; },
  get holdStart() { return holdStart; },
  get plankFrom() { return plankFrom; },
  get stop() { return stop; },
  get big() { return big; },
  get start() { return startS; },
  /** Is a working barrier next, so holding before you land would be a mistake? */
  get barrierNext() { return !!next?.ledge.gate && (run.style !== 'hard' || !!hop?.trick); },
  get lunge() { return lunge && { t: lunge.t, hint: lunge.hint, shut: lunge.shut, clock }; },
  get onTarget() { return onTarget; },
  get flying() { return flying; },
  get fever() { return !!cur?.fever; },
  get bonks() { return bonks; },
  get voyage() { return voyage && { kind: voyage.kind, phase: voyage.phase, u: voyage.u, got: voyage.got, want: voyage.want() }; },
  get away() { return away(); },
  get bait() { return !!cur?.bait; },
  /** Test helper: is scenery between the camera and the bird on a ride? */
  get hidden() {
    if (!voyage) return false;
    const at = bird.root.position.clone(); at.y += 0.5;
    const way = at.clone().sub(camera.position), ray = new THREE.Raycaster(camera.position, way.clone().normalize(), 0.1, way.length() - 0.8);
    return ray.intersectObjects(voyage.scenery, false).length > 0;
  },
  get biome() { return cur?.biome.name; },
  get quality() { return { quality, pixelRatio, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; },
  setQuality,
  get biomes() { return BIOMES.map((b) => b.name); },
  biomeFor: (i) => biomeFor(i, run.seed), birdById,
  /** Test helper: start an endless run at ledge i. */
  warp(i, seed = 'warp', extra = {}, features = null) {
    beginRun('endless', { seed, style: extra.style });
    clearLedges();
    Object.assign(run, { i }, extra);
    bird.tail(!run.bald);
    cur = buildLedge(features ? makeLedge(seed, i, { features }) : ledgeFor(i), run.seed);
    cur.place(0, 0);
    if (extra.bait !== false) setBait(cur);
    scene.add(cur.group);
    addNext();
    setBiome(cur.biome, true);
    prepareLedge();
    screen('play');
    showScore();
    introduce();
  },
};
