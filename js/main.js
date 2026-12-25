// Cluck Stop: the game loop, rules, camera and screens.
import { THREE, Builder, SHAPES, makeBackdrop, makeSea, makeStars, setSky, bloomSky, updateSky, setResolution } from './gfx.js';
import { spring } from './motion.js';
import { runPath, skidPath, flapPath, stopPoint, ticksToReach, flightHeight, setPlank, judge, edgeCm, surfaceAt, slopeAt, gateDrop, gateHit, CM_PER_UNIT, TICKS_PER_MS, FLAP_REACH, AIR_TICKS, PAD_HEIGHT, GATE_REACH, springHeight, beltAt, along, LOOP_R } from './physics.js';
import { makeLedge, dailyLedge, todayKey, dailyNumber, DAILY_LEDGES, debutsFor } from './levels.js';
import { buildLedge, biomeFor, makeClouds, cornShape, BACK, GAP, WORLD, BIOMES } from './world.js';
import { warmGear } from './gear.js';
import { makeVoyage, rideFor, cloudStuff, CORN, RIDES } from './voyage.js';
import { makeBird, makeFox, FLOCK, birdById } from './birds.js';
import { makePrize, makeTrap, makePack } from './prizes.js';
import { makeFx } from './fx.js';
import { MODES, RUSH, NEST, nestExtra, leapFor, nextGoal, goalsDone, grace, biteReach, dodgeTime, trickFor, PAY, POWERS, NAP, AWAY, lateBy, MAX_FEATHERS, BAIT, hasBait, PRIZES, prizeFor, SLOW_PACE, SHOWER, START_JET, rushGold, RUSH_PRIZES, rushPrizeFor, hasFuse, FUSE } from './rules.js';
import { sound, screech, initAudio, wakeAudio, sleepAudio, setAudio, setHeat, setPace, setTune, tickMusic, duck } from './audio.js';
import { store, save } from './store.js';
import { parseDare, dareHash, gameUrl, shareText, saveFile, buzz } from './share.js';
import { COURSES, courseLedge, courseHash, parseCourse, courseKey, starsFor, STARS } from './courses.js';
import { fillCourses, openMaker, keepCourse, markCourse } from './menus.js';
import { makeDuo, makeFlag, SIDES, DUO_FLOORS, DUO_WINS, floorName, floorColors, isDecider } from './duo.js';
import { makeRoom, warmUp, readCode, parseJoin, joinHash } from './net.js';
import { makeCloud, cleanName, parseFriend, isOnline } from './cloud.js';
import { makeFriends } from './friends.js';
import { makeReel, wakeCamera } from './reel.js';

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
let big = false; // swallowed the antibiotic
let grow = 1;
let growV = 0;
let fizz = 0; // 1 as she swallows it, 0 once it has settled
let pace = 1; // below 1 in slow motion: everything on the ledge runs this fast, clocks included
let jet = null; // flying over the next few ledges
const pulls = []; // prizes on their way from the plank to the bird
let flying = false; // off the trampoline
let airY = 0;
let gateTick = -1; // when this run will hit the barrier, if it will
let gateShut = false;
let bonks = 0;
let flip = 0; // somersault angle
let impact = 0; // brief slow motion as a slam lands
let slammed = false;
let voyage = null; // the ride waiting at the end of this world
let rest = null; // just off a ride: nothing is against you until you have had a good look at the new ledge
const LOOK = 0.9; // seconds to look, once the camera is still and the plank is in sight
let stale = false; // a finger still down from steering the ride. It has to come up before it counts
let viewStill = false;
const squish = spring(1, 19, 0.38); // the bird's bounce as it touches down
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
let smashed = false, ported = false, boosted = 0; // what this run has already been through
let loopA = 0; // angle round a loop
let band = ''; // where letting go on the loop would put you: '', 'safe' or 'gold'
let beltHum = 0;
let stretched = false, recoiled = false; // the rubber band
let dark = 0; // how far the lights have gone down

/** A fresh set of ledges, picked so the first ride is one you've been on least, and the early ledges show you something new. */
function newSeed() {
  const times = (s) => store.rode[rideFor(s, WORLD)] ?? 0;
  const news = (s) => Object.entries(debutsFor(s)).filter(([at, f]) => at < 16 && !store.seen[f]).length;
  let best = null;
  for (let k = 0; k < 30; k++) {
    const s = Math.random().toString(36).slice(2, 8) || 'cluck';
    if (best === null || times(s) < times(best) || (times(s) === times(best) && news(s) > news(best))) best = s;
    if (k > 9 && !times(best)) break;
  }
  return best;
}
const ledgeFor = (i) => (run.course ? courseLedge(run.course) : run.mode === 'duo' ? duoLedge() : run.style === 'nest' ? makeLedge(run.seed, i, { level: Math.floor(i * NEST) }) : run.mode === 'daily' ? dailyLedge(run.key, i) : makeLedge(run.seed, i));
const go = (s) => { state = s; clock = 0; };
const screen = (name) => { document.body.dataset.screen = name; };
const wx = (s) => cur.x + s;
const foxLeash = () => cur.ledge.cliff - 0.85;

function clearLedges() {
  clearMarks();
  for (const l of [cur, next, ...old.map((o) => o.l)]) l?.dispose();
  cur = next = null;
  old = [];
  for (const g of [voyage, ...gone.map((q) => q.v)]) g?.dispose();
  voyage = null;
  gone = [];
}

function addNext() {
  const i = run.i + 1;
  if (run.alone) { next = null; return; } // a course is one ledge
  if (run.mode === 'daily' && i >= DAILY_LEDGES) { next = null; return; }
  next = buildLedge(ledgeFor(i), run.seed);
  const rise = [0.5, -0.45, 0.25, -0.6, 0.7, 0, -0.3][i % 7];
  if (run.fever > 0) { next.setFever(); run.fever--; } else if (run.paint > 0 && next.paint()) run.paint--;
  setBait(next);
  setPrize(next);
  const brink = cur.x + cur.end + (cur.ledge.slide?.amp ?? 0);
  if (run.mode !== 'daily' && i % WORLD === 0) { // the next ledge is a world away
    voyage = makeVoyage({ scene, from: cur.biome, to: next.biome, x0: brink, y0: cur.y, rise, seed: `${run.seed}/${i}`, kind: run.ride ?? rideFor(run.seed, i), calm: calm.matches });
    next.place(voyage.x1, voyage.y1);
  } else next.place(brink + GAP - BACK, cur.y + rise);
  scene.add(next.group);
}

/** Evening draws in as a world goes on, so ten ledges never look the same and you can feel the ride coming. */
const lateness = (i) => ((i % WORLD) / (WORLD - 1)) ** 1.4 * 0.9;
/** from: a point on the screen the new world opens out from. Without one the sky just changes. */
function setBiome(biome, instant, from = null) {
  if (from) bloomSky(biome, ...from); else setSky(biome, instant, lateness(run.i));
  sea.show(biome.scene === 'sea', instant);
  stars.show(biome.scene === 'night', instant);
  setTune(BIOMES.indexOf(biome), instant);
  clouds.tint(biome.scene === 'night' ? '#8f9bec' : biome.scene === 'ember' ? '#ff9d70' : biome.scene === 'canyon' ? '#fff0d8' : '#ffffff', instant);
  document.querySelector('meta[name=theme-color]').content = biome.sky[0];
}

function beginRun(mode, opts = {}) {
  duo?.dispose();
  duo = null;
  take = replay = null;
  if (bird.id !== store.bird) wear(store.bird);
  clearLedges();
  $('bank').className = 'btn hot';
  $('fuse').className = $('gain').className = $('rival').className = '';
  document.body.classList.remove('racing');
  $('banner').style.color = '';
  document.body.dataset.style = '';
  document.body.dataset.play = mode;
  const style = mode === 'daily' ? 'daily' : opts.style ?? store.mode;
  run = { mode, style, seed: opts.seed ?? newSeed(), key: opts.key, target: opts.target ?? null, left: style === 'rush' ? RUSH.seconds : null, started: false,
    cleared: 0, bestCombo: 0, dodges: 0, chicks: 0, strikes: 0, corn: 0, rides: 0, slams: 0, fevers: 0, purse: 0, winged: 0, overboards: 0, baits: 0, prizes: 0, jets: 0, paint: 0, popcorn: 0, jet: 0, slow: null, bone: null, plain: false, away: 0, lead: false, met: [], bald: false, lessons: 0, record: false, i: 0, score: 0, combo: 0, golds: 0, fever: 0, feathers: 0, closest: null, photo: null, results: [], perfects: 0, cause: '',
    frozen: 0, double: 0, fuse: null, freezes: 0, fuses: 0, played: 0, gained: 0 }; // Rush: seconds of freeze left, golds of double time left, the lit fuse
  if (['close', 'duo'].includes(mode)) Object.assign(run, { alone: true, course: opts.course ?? null, away: 1, style: 'close', plain: true, mark: opts.mark ?? null, tries: 0, pass: opts.pass ?? null });
  if (mode === 'daily') run.seed = `daily/${run.key}`;
  run.kit = mode === 'endless' ? { ...store.kit } : {}; // the daily and dares are the same for everyone
  run.feathers = run.kit.feather ? 1 : 0;
  run.nap = run.kit.nap ? NAP : 0;
  for (const c of treats) c.visible = false;
  mercy = stale = false;
  rest = null;
  tumble = null;
  jet = null;
  pack.removeFromParent();
  pulls.length = 0;
  cur = buildLedge(ledgeFor(0), run.seed);
  if (run.kit.fever) { cur.setFever(); run.fever = FEVER_LEDGES - 1; }
  if (run.kit.jet) wearPack(); // she can't wait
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
  document.body.classList.toggle('fever', cur.fever);
  fx.wipe(true);
  setHeat(cur.fever ? 4 : 0);
  showScore();
  go('ready');
}

function prepareLedge() {
  const L = cur.ledge;
  path = runPath(L, L.edge0 + (L.slide?.amp ?? 0) + 2.5, startS);
  plankFrom = performance.now();
  setPlank(L, 0);
  if (startS || L.shifted) { // a different run-up changes when to let go
    L.safeTicks = [ticksToReach(L, path, L.cliff), ticksToReach(L, path, L.gap?.a ?? L.edge0)];
    L.shifted = startS > 0;
  }
  cur.gear.reset();
  cur.gear.loop?.paint(path);
  smashed = ported = false;
  boosted = loopA = beltHum = 0;
  stretched = recoiled = false;
  cur.gear.chicks?.follow(startS, 'wait');
  band = '';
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
  fizz = 0;
  airY = 0;
  flip = 0;
  slammed = false;
  lostBoards = 0;
  cur.fogged = true;
  if (cur.pill) cur.pill.visible = true;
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
  } else if (state === 'run' && L.loop && (store.loops ?? 0) < SLAM_LESSONS && birdS <= L.loop.at) {
    if (band) coach('', 'Let go now!', 1, 'big'); else coach(loopA ? 'Wait for the gold' : 'Keep holding', '', 0, 'down');
  } else if (state === 'ready' && rest && stale) coach('Lift, then hold to run', '', 0, '');
  else if (state === 'hop' && !hop.glide && run.style === 'hard' && store.running < HARD_LESSONS && next && !voyage) coach(held ? 'Keep holding' : 'Hold now to land running', '', 0, held ? 'down' : 'big');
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
  if (run.mode === 'daily' || run.alone) return 0;
  if (run.style === 'nest') { run.score += n; return n; } // into the nest with the rest
  const got = n * (run.style === 'hard' ? 2 : 1);
  bank(got);
  return got;
}
let kitNow = '';
function showKit() {
  $('purse').lastChild.textContent = run.purse;
  $('purse').style.display = run.mode === 'daily' || run.style === 'nest' ? 'none' : '';
  const on = [run.kit.egg && 'egg', run.kit.magnet && 'magnet', run.kit.lucky && 'lucky', run.i < run.nap && 'nap'].filter(Boolean);
  // What a prize is doing for you, and how much of it is left.
  const live = [['slow', lasting('slow')], ['bone', lasting('bone')], ['paint', run.paint + !!cur?.painted + !!next?.painted], ['popcorn', run.popcorn], ['jet', run.jet], ['freeze', Math.ceil(run.frozen)], ['double', run.double]].filter(([, n]) => n > 0);
  const html = on.map((id) => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`).join('') + live.map(([id, n]) => `<span class="live"><svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg><b>${n}</b></span>`).join('');
  if (html !== kitNow) $('kit').innerHTML = kitNow = html;
  document.body.classList.toggle('slowmo', lasting('slow') > 0);
  setPace(lasting('slow') > 0 ? 0.78 : 1);
}
/** Three corn hang in the air along the path of a trick jump, or a whole shower of it after popcorn. */
const oneCorn = cornShape().mesh();
const treats = Array.from({ length: SHOWER }, (_, k) => { const m = k ? oneCorn.clone() : oneCorn; m.scale.setScalar(1.1); m.visible = false; scene.add(m); return m; });
function layTreats() {
  const n = run.popcorn > 0 ? SHOWER : 3;
  if (run.popcorn > 0) { run.popcorn--; showKit(); }
  for (let q = 0; q < n; q++) {
    const m = treats[q], k = n === 3 ? 0.3 + q * 0.2 : 0.16 + (0.7 * q) / (n - 1);
    m.userData.k = k;
    m.position.set(lerp(hop.x0, hop.x1, k) - 0.2 * k, lerp(hop.y0, hop.y1, k) + Math.sin(k * Math.PI) * hop.h + 0.55 + (n === 3 ? 0 : Math.sin(q * 2.4) * 0.3), n === 3 ? 0 : (q % 3 - 1) * 0.6);
    m.visible = true;
  }
}
const away = (i = run.i) => i < run.away; // knocked off, and not back yet
const napping = () => run.i < run.nap || away();
const winged = () => run.feathers === MAX_FEATHERS && run.mode !== 'daily';

/** The fox's trap: corn at the start of the plank, just where it can reach you. */
function setBait(l, always = false) {
  if (!l || run.mode === 'daily' || !(always || hasBait(run.seed, l.ledge))) return;
  l.trap = makeTrap();
  l.trap.root.position.x = l.ledge.cliff;
  l.group.add(l.trap.root);
  l.extras.push(l.trap);
}
/** Yours if you dare to stop right next to it, or if you stop on gold. */
function grabBait() {
  const near = verdict === 'safe' && !cur.fever && stop - cur.ledge.cliff < biteReach(cur.ledge, run.i);
  if (!cur.trap || cur.trap.taken || !(near || verdict === 'perfect')) return false;
  const got = earn(BAIT), alone = !cur.prize;
  cur.trap.taken = true;
  cur.trap.snap();
  sound.snap();
  run.baits++;
  pull(cur.trap.corn, 0.5, () => {
    sound.corn(6);
    if (!near && alone) pop('Bait too!', `+${got} corn`, 'gold');
  });
  if (near) pop('Bait snatched!', `+${got} corn${inReach() && run.feathers ? '. Now dodge!' : ''}`, 'gold');
  checkGoal();
  return true;
}

/* ---------- prizes ---------- */

const prizeInfo = (kind) => PRIZES[kind] ?? RUSH_PRIZES[kind];
const secs = (s) => `${+s.toFixed(2)} s`;
let chip = 0, chipAt = -1e9;
/** Rush: seconds onto the clock, shown flying in beside it. */
function addTime(s, cls = '') {
  if (run.left == null || s <= 0) return;
  run.left += s;
  run.gained += s;
  const g = $('gain');
  chip = performance.now() - chipAt < 600 ? chip + s : s; // two at once show as one
  chipAt = performance.now();
  g.textContent = `+${secs(chip)}`;
  g.className = '';
  void g.offsetWidth;
  g.className = `show ${cls}`;
  showScore();
}
/** A prize over the gold tip. It is always there to see, and only a perfect stop takes it. */
function setPrize(l, kind = null) {
  if (!l || run.mode === 'daily') return;
  if (!run.plain) kind ??= prizeFor(run.seed, l.ledge, { left: WORLD - 1 - (l.ledge.i % WORLD), lucky: !!run.kit.lucky });
  if (!run.plain && run.style === 'rush') { kind ??= rushPrizeFor(run.seed, l.ledge); l.fuse = !kind && hasFuse(run.seed, l.ledge); }
  if (!kind) return;
  l.prize = makePrize(kind, VIEW_PLAY);
  l.group.add(l.prize.root);
  l.extras.push(l.prize);
}
/** Prizes ride along with moving, crumbling and stretched planks. High enough never to hide the edge from the play camera. */
function floatPrize(l, dt) {
  const p = l.prize, L = l.ledge;
  if (p) {
    const x = L.edge - Math.min(0.24, (L.edge - L.gold) / 2);
    p.x = p.x === undefined ? x : damp(p.x, x, 30, dt);
    p.up = l === cur || l === next ? 0 : (p.up ?? 0) + dt * 1.6; // left behind, it drifts off
    p.root.position.set(p.x, 1.24 + (L.seesaw ? l.height(L.edge) : 0) + Math.sin(time * 3) * 0.06 - (l === cur ? cur.bounce : 0) + p.up, 0);
    p.update(time);
  }
  l.trap?.update(dt, time, l.fever ? 0 : biteReach(L));
}
/** Something leaves the plank and lands in your wings. */
function pull(mesh, secs, then) {
  cur.group.attach(mesh);
  pulls.push({ mesh, group: cur.group, x: mesh.position.x, y: mesh.position.y, z: mesh.position.z, size: mesh.scale.x, t: 0, secs, then });
}
function movePulls(dt) {
  for (let q = pulls.length - 1; q >= 0; q--) {
    const p = pulls[q], k = smooth(clamp01((p.t += dt) / p.secs)), b = bird.root.position, g = p.group.position;
    p.mesh.position.set(lerp(p.x, b.x - g.x, k), lerp(p.y, b.y - g.y + 0.7 * grow, k) + Math.sin(k * Math.PI) * 0.7, lerp(p.z, 0, k));
    p.mesh.rotation.y += dt * 14;
    p.mesh.scale.setScalar(p.size * (1 - 0.6 * k * k));
    if (p.t < p.secs) continue;
    p.mesh.visible = false;
    pulls.splice(q, 1);
    p.then();
  }
}
/** Perfect: whatever is on the plank is yours. Returns how much longer to stand there enjoying it. */
function sweep() {
  const baited = grabBait();
  if (!cur.prize) return baited ? 0.25 : 0;
  const { kind, item } = cur.prize, rare = kind === 'jet' || kind === 'freeze';
  cur.prize.free();
  cur.prize = null;
  run.prizes++;
  sound.grab(rare);
  buzz('win');
  pull(item, 0.34, () => win(kind));
  return rare ? 0.6 : 0.4;
}
/** What each prize does. The first time you win one it is explained. */
function win(kind) {
  const p = prizeInfo(kind), b = bird.root.position, now = run.i + 1;
  let word = `${p.name}!`, sub = '';
  fx.confetti(b.x, b.y + 0.5, 0, 16);
  if (kind === 'feathers') {
    const room = Math.min(p.gives, MAX_FEATHERS - run.feathers);
    run.feathers += room;
    if (room && winged()) fullWings();
    sub = room ? `+${room} ${room > 1 ? 'feathers' : 'feather'}` : `Wings full: +${earn(5)} corn`;
    fx.feathers(b.x, b.y + 0.6, 0, 12, '#ffcf1f');
  } else if (kind === 'paint') {
    run.paint += p.lasts;
    if (next && !next.fever && !next.painted && next.paint()) run.paint--;
    sub = 'Bigger gold tips';
    sound.splat();
    fx.puff(b.x, b.y + 0.5, 0, 10, '#ffcf1f', 0.9);
  } else if (kind === 'slow') {
    if (lasting('slow')) run.slow.to += p.lasts; else run.slow = { from: now, to: now + p.lasts };
    sub = `For ${p.lasts} ledges`;
    sound.tape(false);
  } else if (kind === 'popcorn') {
    run.popcorn += p.lasts;
    sub = 'Gold jumps rain corn';
    for (let k = 0; k < 4; k++) sound.pop(k);
    fx.puff(b.x, b.y + 0.7, 0, 9, '#fffdf2', 0.8);
  } else if (kind === 'bone') {
    word = 'Fetch!';
    sub = `Fox gone for ${p.lasts} ledges`;
    throwBone();
  } else if (kind === 'freeze') {
    run.frozen += p.secs;
    run.freezes++;
    word = 'Frozen!';
    sub = `Clock stopped for ${p.secs} s`;
    sound.freeze();
    fx.puff(b.x, b.y + 0.6, 0, 14, '#dff6ff', 1);
    fx.feathers(b.x, b.y + 0.8, 0, 8, '#9fe0ff');
  } else if (kind === 'hourglass') {
    addTime(p.gives);
    sub = `+${p.gives} seconds`;
    sound.tape(true);
    fx.puff(b.x, b.y + 0.6, 0, 9, '#ffe9a8', 0.8);
  } else if (kind === 'double') {
    run.double += p.lasts;
    sub = `Next ${run.double} golds: ×2 time`;
    sound.trick(4);
  } else {
    run.jet++;
    sub = 'Hold on tight!';
  }
  if (!store.seen[`won-${kind}`] && !(run.fever > 0)) { store.seen[`won-${kind}`] = true; banner(word, 'intro', p.hint); $('pops').replaceChildren(); } else pop(word, sub, 'gold');
  showScore();
  checkGoal();
  save();
}
/** How many more ledges a prize is good for. */
function lasting(id) { const r = run[id]; return r && !(id === 'bone' && !run.away) ? Math.max(0, r.to - Math.max(run.i, r.from)) : 0; }
/** A bone sails off the end and the fox goes with it. */
function throwBone() {
  const there = !away() && !tumble && fox.root.visible, b = bird.root.position;
  run.away = Math.max(run.away, run.i + 1) + PRIZES.bone.lasts;
  run.bone = { from: run.i + 1, to: run.away };
  bone = { x: b.x + 0.3, y: b.y + 1, vx: 8.5, vy: 6.5, a: 0 };
  sound.fetch();
  if (!there) return;
  tumble = { x: wx(foxS) - 0.35, y: cur.y + 0.2, vx: 9, vy: 6.4, a: 0 };
  sound.whoosh();
}
let bone = null;
const boneMesh = makePrize('bone', new THREE.Vector3(0, 0, 1)).item;
function moveBone(dt) {
  if (!bone) return;
  if (!boneMesh.parent || boneMesh.parent !== scene) scene.add(boneMesh);
  bone.vy -= 16 * dt; bone.x += bone.vx * dt; bone.y += bone.vy * dt; bone.a -= dt * 11;
  boneMesh.visible = bone.y > cur.y - 12;
  boneMesh.position.set(bone.x, bone.y, 0.5);
  boneMesh.rotation.z = bone.a;
  if (!boneMesh.visible) { bone = null; boneMesh.removeFromParent(); }
}
/** Things that end as you land say so. */
function runOut() {
  if (run.slow && run.i >= run.slow.to) { run.slow = null; sound.tape(true); pop('Full speed!'); }
  if (run.bone && run.i >= run.bone.to) run.bone = null; // the fox has its own way of telling you
}

/* ---------- jetpack ---------- */

const pack = makePack();
const wearPack = () => bird.root.children[0].add(pack); // on the part that leans, so it stays on her back
const canFly = () => run.jet > 0 && next && (run.i + 2) % WORLD !== 0;
/** Up and over the next few ledges. `here`: the one you're standing on counts as flown over too (a bought jetpack). */
function startJet(over, here = false) {
  run.jets++;
  held = false;
  foxJump = null;
  cur.breakPlank();
  cur.bounce = 0;
  fx.wipe(false);
  wearPack();
  jet = { over, v: 3 };
  sound.jet(0.6 + over * 0.75);
  buzz('heavy');
  shake = calm.matches ? 0 : 0.35;
  fx.puff(bird.root.position.x, bird.root.position.y, 0, 14, '#ffffff', 1.3);
  go('jet');
  checkGoal();
  passLedge(here);
}
/** Over the brink of one ledge and on to the next. Whatever you had going waits for you, so flying never wastes it. */
function passLedge(flown) {
  if (flown) {
    const i = run.i;
    run.score++;
    run.cleared++;
    if (cur.fever) run.fever++; else if (cur.painted) run.paint++;
    for (const r of [run.slow, run.bone]) if (r && r.to > i) { r.to++; if (r.from > i) r.from++; }
    if (run.away > i) run.away++;
    if (run.nap > i) run.nap++;
  }
  const last = jet.over === 0;
  advance(last ? leapFor(next.ledge) : 0, last);
  if (flown) showScore(true);
  if (voyage || last) { comeDown(); return; }
  jet.over--;
  for (let q = 0; q < 3; q++) { // a snack over each one
    const m = treats[(jet.over % 3) * 3 + q], x = wx(cur.ledge.cliff * (0.2 + q * 0.3));
    m.position.set(x, flyHeight(x) + 0.5, 0);
    m.visible = true;
  }
}
const flyHeight = (x) => cur.y + 3.4 + Math.sin(x * 0.42) * 0.5;
function fly(dt) {
  const b = bird.root.position;
  jet.v = Math.min(19, jet.v + 32 * dt);
  b.x += jet.v * dt;
  b.y = damp(b.y, flyHeight(b.x), 3.4, dt);
  bird.root.rotation.set(0, 0, damp(bird.root.rotation.z, 0.12 + Math.sin(time * 7) * 0.05, 9, dt));
  bird.update(dt, time, 'fly', 0);
  for (let k = 0; k < 2; k++) fx.flame(b.x - 0.75, b.y + 0.1, 0);
  fx.trail(b.x - 1, b.y + 0.2, 0, '#ffffff', 0.2, 0.7, 0.15);
  for (const m of treats) if (m.visible) { m.rotation.y = time * 5; if (b.x >= m.position.x) { m.visible = false; earn(1); sound.corn(treats.indexOf(m)); fx.confetti(m.position.x, m.position.y - 0.3, 0, 3); } }
  if (b.x > wx(cur.ledge.cliff)) passLedge(true);
}
function comeDown() {
  const b = bird.root.position;
  jet = null;
  pack.removeFromParent();
  fx.puff(b.x - 0.3, b.y, 0, 8, '#ffffff', 1.1);
  bird.root.rotation.set(0, 0, 0);
  sound.hop();
  if (away()) foxJump = null;
  else if (run.away) foxJump = comeBack(cur);
  else foxJump = { wait: 0.3, t: 0, d: 0.75, x0: cur.x - 6.5, y0: cur.y - 6, x1: cur.x - 2.75, y1: cur.y, land: -2.75, flop: 0.55 }; // it ran the whole way
  hop = { x0: b.x, y0: b.y, x1: cur.x + startS, y1: cur.y, h: 0.7, d: 0.62, t: 0, k: 0 };
  go('drop');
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
  const g = nextGoal(store.did);
  if (!g || g.n(run) < g.of) return;
  store.did.push(g.text);
  bank(g.pay);
  run.met.push(g);
  save();
  sound.goal();
  toast(`Goal done: ${g.text}  +${g.pay} corn`);
}

/** Tell them the moment they pass their best, not after they've lost. */
function checkRecord() {
  if (run.style === 'nest' || run.alone) return;
  const line = run.target ?? store.bests[run.style];
  if (run.record || run.mode === 'daily' || !line || run.score <= line) return;
  run.record = true;
  sound.unlock();
  buzz('win');
  const b = bird.root.position;
  fx.confetti(b.x, b.y + 0.6, 0, 30);
  setTimeout(() => { if (document.body.dataset.screen === 'play') banner(run.target != null ? 'Dare beaten!' : 'New best!', 'go', 'Keep going'); }, 500);
}

/** How far off the next ride is, and what it will be. */
const toRide = () => WORLD - (run.i % WORLD);
const nextRide = () => RIDES[run.ride ?? rideFor(run.seed, run.i + toRide())].name;
/** Ten dots under the score, one a ledge, with the ride at the end of them. */
function showTrip() {
  const box = $('trip'), n = run.i % WORLD;
  box.style.display = run.mode === 'daily' ? 'none' : '';
  while (box.children.length < WORLD) box.append(document.createElement('i'));
  [...box.children].forEach((el, k) => { el.className = state === 'voyage' || k < n ? 'on' : k === n ? 'here' : ''; });
}

function showScore(bump) {
  const s = $('score');
  s.style.color = '';
  if (run.mode === 'close') {
    const best = run.pass ? null : store.courses.best[courseKey(run.course)] ?? null;
    s.textContent = run.pass ? SIDES[run.pass.turn].name : best == null ? '- cm' : `${fmt(best)} cm`;
    s.style.color = run.pass ? SIDES[run.pass.turn].color : '';
    const n = starsFor(best);
    $('under').textContent = run.pass ? `Round ${run.pass.round + 1} of ${PASS_ROUNDS}` : run.mark != null ? `Beat ${fmt(run.mark)} cm` : n < 3 ? `${'★'.repeat(n)}${n ? '  ' : ''}Next star at ${STARS[n]} cm` : '★★★  Now make it zero';
  } else if (run.mode === 'daily') {
    s.textContent = `${Math.min(run.i + 1, DAILY_LEDGES)}/${DAILY_LEDGES}`;
    $('under').textContent = run.results.length ? `${Math.round(run.results.reduce((a, r) => a + r.cm, 0))} cm from the edge so far` : 'Lowest total wins';
  } else {
    s.textContent = run.score;
    const rush = run.left != null && state !== 'voyage';
    $('under').textContent = cur?.fever ? 'Gold fever! Double points' : voyage && state !== 'voyage' ? voyage.label : cur?.prize ? `Gold wins: ${prizeInfo(cur.prize.kind).name}`
      : rush && run.fuse && !run.fuse.out && !run.fuse.beat ? `Lit fuse! Let go in time: +${FUSE.gives} s`
      : rush && run.frozen > 0 ? 'Clock frozen! Go go go'
      : rush && (run.combo > 0 || run.left <= RUSH.clutch) ? `${run.combo > 1 ? `Streak ×${run.combo}  ·  ` : ''}next gold +${secs(rushGold(run.combo + 1, run.left, run.double > 0))}`
      : run.combo > 1 ? `Gold streak ×${run.combo}` : winged() ? 'Full wings: +1 every stop' : cur?.ledge.wind ? (cur.ledge.wind > 0 ? 'Tailwind' : 'Headwind') : run.target != null ? `Beat ${run.target}` : toRide() <= 3 && state !== 'voyage' ? `${toRide()} to the ${nextRide()}` : '';
  }
  showTrip();
  $('clock').textContent = run.left == null ? '' : Math.max(0, Math.ceil(run.left));
  $('clock').classList.toggle('low', run.left != null && run.left <= RUSH.clutch && !run.frozen);
  $('clock').classList.toggle('frozen', run.frozen > 0);
  document.body.classList.toggle('frozen', run.frozen > 0);
  [...$('feathers').children].forEach((el, k) => el.classList.toggle('on', k < run.feathers));
  $('feathers').classList.toggle('full', winged());
  showKit();
  if (bump) { s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump'); checkRecord(); }
  if (run.race) { showRival(); raceTell(); }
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
  b.style.fontSize = text.length > 11 ? `${Math.max(28, 560 / text.length)}px` : '';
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
  giant: ['Antibiotic!', 'Huge bird, longer slide, double points'],
  gate: ['Barrier!', 'Run through when it lifts'],
  fog: ['Fog!', 'The plank starts at the STOP sign'],
  belt: ['Conveyor belt!', 'It keeps carrying you'],
  back: ['Backwards belt!', 'Stop on it and it drags you back'],
  boost: ['Boost strips!', 'Each one kicks you on'],
  crates: ['Crates!', 'Hit them fast to smash through'],
  elastic: ['Rubber band!', 'It pulls you back, so go too far'],
  chicks: ['Baby chicks!', 'Stop far enough on for all three'],
  pins: ['Bowling pins!', 'Slide to the gold for a strike'],
  dark: ['Lights out!', 'Look now, then trust your timing'],
  portal: ['Portals!', 'Slide in here, out over there'],
  loop: ['Loop the loop!', 'Hold on, let go on the gold'],
  seesaw: ['See-saw!', 'Balance in the middle'],
  gap: ['Broken plank!', 'Gold is across the hole'],
  prize: ['A prize!', 'Stop on gold to win it'],
  trap: ['Fox bait!', `Stop on it for ${BAIT} corn, then dodge`],
};
function introduce() {
  const f = [...cur.ledge.features.map((k) => (k === 'belt' && cur.ledge.belt.v < 0 ? 'back' : k)), ...(cur.prize ? ['prize'] : []), ...(cur.trap ? ['trap'] : [])].find((k) => INTRO[k] && !store.seen[k] && !(k === 'gate' && cur.ledge.gate?.off));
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
  if (s === 'play' && replay) { skipReplay(); return; }
  if (s !== 'play' && s !== 'home') return;
  if (s === 'home') { screen('play'); showScore(); }
  if (state === 'lunge') { held = true; dodge(); return; }
  if (state === 'voyage') { held = true; voyage.press(); return; }
  if (run.feathers > 0 && useFeather()) return;
  held = true;
  if (state === 'ready' && !(rest && !rest.seen)) startHold(bent(ts)); // leftover taps from a ride don't count, nor can you run before you can see
}

/** A real moment, read off the ledge's own clock. In slow motion that clock lags, and a press or release can come between two frames. */
const bent = (ts) => last + (ts - last) * pace * (state === 'run' ? slow : 1);

function startHold(ts) {
  if (!run.started) { // the run is really on, so what you bought is spent
    for (const id of Object.keys(run.kit)) if (run.kit[id]) store.kit[id] = false;
    save();
  }
  run.started = true;
  if (run.kit.jet) { run.kit.jet = false; startJet(START_JET - 1, true); return; }
  holdStart = ts;
  ticks = 0;
  coached = false;
  waited = state === 'ready' ? clock : 0;
  gateTick = gateHit(cur.ledge, path, (ts - plankFrom) / 1000);
  go('run');
  sound.go();
  buzz('light');
}

function release(ts) {
  held = stale = false;
  if (state !== 'run' || replay) return;
  letGo(bent(ts));
}
/** ts: a moment on the ledge's own clock. */
function letGo(ts) {
  const n = Math.max(0, Math.min(path.s.length - 1, Math.round((ts - holdStart) * TICKS_PER_MS)));
  if (n < (rest ? 120 : 50) && !replay) { // a tap, not a hold: forgive it, and be kinder still to a thumb that was busy steering
    const late = waited + clock;
    go('ready');
    clock = late;
    birdS = startS;
    toast('Press and hold to run');
    return;
  }
  if (gateTick >= 0 && n >= gateTick) { bonk(); return; }
  if (run.fuse && !run.fuse.out) run.fuse.beat = true; // in time, if you land
  if (run.course && !replay) take = { n, phase: holdStart - plankFrom };
  setPlank(cur.ledge, (ts - plankFrom) / 1000); // a moving or crumbling plank locks here
  cur.fogged = false;
  if (cur.ledge.slide) sound.clunk();
  if (path.s[n] > cur.ledge.edge && !(cur.ledge.net != null && path.air[n])) { beginFall(path.v[n], 'held'); return; }
  birdS = path.s[n];
  skid = skidPath(cur.ledge, path.s[n], path.v[n], path.air[n], path.arc[n]);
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
  const sliding = state === 'skid' && !(skid.flap && skidAt < skid.flap) && !flying && !loopA;
  const pounced = state === 'caught' && clock < 0.28 && ['short', 'crates', 'belt', 'seesaw'].includes(run.cause);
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
const thumbs = new Map(); // in a duel, which finger is whose
canvas.addEventListener('pointerdown', (e) => {
  if (duo && document.body.dataset.screen === 'play') {
    if (e.button > 0) return;
    const k = duo.far ? duo.me : duo.robot || e.clientX < innerWidth / 2 ? 0 : 1;
    if ([...thumbs.values()].includes(k)) return;
    thumbs.set(e.pointerId, k);
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
    wakeAudio();
    duo.press(k, stamp(e));
    return;
  }
  if (pointer !== null || e.button > 0) return;
  pointer = e.pointerId;
  try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
  press(stamp(e));
});
const lift = (e) => {
  if (thumbs.has(e.pointerId)) { const k = thumbs.get(e.pointerId); thumbs.delete(e.pointerId); duo?.release(k, stamp(e)); return; }
  if (e.pointerId !== pointer) return; pointer = null; release(stamp(e)); };
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && paused) { e.preventDefault(); resume(); return; }
  if (paused) return;
  if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && playing()) { e.preventDefault(); pauseGame(); return; }
  if (e.key === 'Escape' && document.body.dataset.screen !== 'play') { goHome(); return; }
  if (duo && document.body.dataset.screen === 'play') { if (document.activeElement instanceof HTMLButtonElement && document.body.classList.contains('picking')) return; const k = duoKey(e.code); if (k >= 0) { e.preventDefault(); if (!e.repeat) duo.press(k, stamp(e)); } return; }
  if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
  if (document.activeElement instanceof HTMLButtonElement && document.body.dataset.screen !== 'play') return;
  e.preventDefault();
  if (!e.repeat) press(stamp(e));
});
const duoKey = (code) => { const k = { KeyA: 0, KeyL: 1, Space: duo.robot || duo.far ? 0 : -1 }[code] ?? -1; return k >= 0 && duo.far ? duo.me : k; };
addEventListener('keyup', (e) => { if (duo) { const k = duoKey(e.code); if (k >= 0) duo.release(k, stamp(e)); return; } if (e.code === 'Space' || e.code === 'ArrowUp') release(stamp(e)); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    sleepAudio();
    thumbs.clear();
    duo?.letAllGo();
    if (replay) skipReplay();
    held = false;
    pointer = null;
    if (playing() && (run.started || duo || run.alone)) pauseGame(); // never punish a phone call: it waits for you
    else if (state === 'run') { go('ready'); birdS = startS; }
  } else wakeAudio();
});

/* ---------- pause ---------- */

let paused = 0; // when the game was paused, or 0
let duoRobot = false, leaveAt = 0;
const playing = () => document.body.dataset.screen === 'play' && !replay && state !== 'over' && !!run;
function pauseGame() {
  if (paused || !playing()) return;
  if (duo?.far) { // the other phone can't be paused
    duo.letAllGo();
    if (!document.hidden) { if (performance.now() - leaveAt < 2500) goHome(); else { leaveAt = performance.now(); toast('Tap again to leave the duel'); } }
    return;
  }
  paused = performance.now();
  pointer = null;
  thumbs.clear();
  duo?.letAllGo();
  held = stale = false;
  if (state === 'run') { const late = waited + clock; go('ready'); clock = late; birdS = startS; } // you'll get that run back, but not a fresh fox
  screech(0);
  duck(0.3);
  const daily = run.mode === 'daily' && run.started, party = !!run.pass || !!duo;
  $('pz-line').textContent = daily ? `Daily ${dailyNumber(run.key)}, ledge ${Math.min(run.i + 1, DAILY_LEDGES)} of ${DAILY_LEDGES}. Quitting counts the rest as misses.`
    : run.mode === 'close' && !run.pass ? run.course.name
    : party ? 'Everyone take a breather.'
    : `Score ${run.score}${run.left != null ? `, ${Math.ceil(Math.max(0, run.left))} s on the clock` : ''}.${run.style === 'nest' && run.score ? ' Quitting loses what you haven’t banked.' : ''}`;
  if (run.race) $('pz-line').textContent = 'The race goes on for them while you’re here.';
  $('pz-again').hidden = daily || !!run.race;
  $('pz-quit').lastChild.textContent = daily ? 'Give up' : run.test ? 'Edit' : run.mode === 'close' || party || run.race ? 'Leave' : 'Quit';
  $('pz-sfx').classList.toggle('off', !store.sfx);
  $('pz-music').classList.toggle('off', !store.music);
  document.body.classList.add('paused');
  sound.tap();
  $('pz-go').focus({ preventScroll: true });
}
function resume() {
  if (!paused) return;
  const gap = performance.now() - paused;
  paused = 0;
  holdStart += gap; // moving planks and the like carry on from where they were
  plankFrom += gap;
  document.body.classList.remove('paused');
  duck(1);
  $('pz-go').blur();
}
function unpause() { if (!paused) return; paused = 0; document.body.classList.remove('paused'); duck(1); }
/** A run you walk away from still counts towards your best. */
function abandon() {
  if (!run.started || run.alone || run.mode === 'daily' || run.style === 'nest') return;
  store.runs++;
  if (run.score > (store.bests[run.style] ?? 0)) store.bests[run.style] = run.score;
  store.best = store.bests.easy;
  if (run.closest !== null && (store.bestCm === null || run.closest < store.bestCm)) store.bestCm = run.closest;
  save();
}
function restart() {
  unpause();
  if (run.pass) { startPass(run.pass.n); return; }
  if (duo) { startDuo(duoRobot); return; }
  if (run.mode === 'close') { playCourse(run.course, { mark: run.mark ?? undefined, test: run.test ?? undefined }); return; }
  abandon();
  sound.go();
  if (run.mode === 'duel') beginRun('duel', { seed: run.seed, target: run.target, style: run.style }); else beginRun('endless', { style: run.style });
  screen('play');
  showScore();
}
function quit() {
  unpause();
  if (run.mode === 'daily' && run.started) { // the rest count as misses, so a bad start can't be wiped and tried again
    while (run.results.length < DAILY_LEDGES) run.results.push({ v: 'short', cm: PENALTY });
    finishDaily();
    return;
  }
  if (duo) { showParty(); return; }
  if (run.mode === 'close') { leaveCourse(); return; }
  if (run.race) { room?.send('rq'); leaveRoom(); goHome(); return; }
  abandon();
  goHome();
}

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
  fizz = 1;
  cur.pill.visible = false;
  sound.gulp();
  sound.grow(0.22);
  buzz('heavy');
  shake = Math.max(shake, 0.15);
  fx.puff(wx(s), cur.y + cur.height(s) + 0.4, 0, 5, '#ff8a90', 0.9);
  fx.puff(wx(s), cur.y + cur.height(s) + 0.4, 0, 5, '#ffffff', 0.9);
  pop('Mega!', run.mode === 'daily' ? '' : 'Double points', 'gold');
}

/** Contraptions on the lane, as your toes pass them. Works while running or skidding. */
function contraptions(s, v, dt) {
  const L = cur.ledge, g = cur.gear, y = cur.y;
  if (L.crates && !smashed && s > L.crates.at) {
    smashed = true;
    g.crates.smash(Math.max(3, v));
    sound.smash();
    buzz('heavy');
    shake = Math.max(shake, calm.matches ? 0 : 0.26);
    const x = wx(L.crates.at) + 0.4;
    fx.dust(x, y + 0.4, 0, 9, '#e3b67a', 1.5);
    pop('Smash!', '', 'gold');
  }
  while (L.boosts && boosted < L.boosts.length && s > L.boosts[boosted]) {
    const x = wx(L.boosts[boosted]);
    g.boost.burst(boosted);
    sound.boost(boosted++);
    buzz('heavy');
    shake = Math.max(shake, calm.matches ? 0 : 0.12);
    for (let k = 0; k < 7; k++) fx.trail(x + 0.2, y + 0.35, 0, k % 2 ? '#27f3ff' : '#ff8cf7', 0.13, 0.4, 0.4);
    if (boosted === 1) pop('Whoosh!');
  }
  if (L.portal && !ported && s >= L.portal.b) {
    ported = true;
    g.portal.burst();
    sound.portal();
    buzz('heavy');
    fx.puff(wx(L.portal.a), y + 0.6, 0, 6, '#8fd6ff', 0.9);
    fx.puff(wx(L.portal.b), y + 0.6, 0, 8, '#ffc067', 1);
    if (!calm.matches) { grow *= 0.45; growV = 0; } // squeezed out of the other side
    pop('Pop!');
  }
  if (L.elastic) {
    const d = s - L.elastic.at;
    g.elastic.stretch(d);
    if (d > 0 && !stretched) { stretched = true; sound.stretch(); buzz('light'); }
    if (state === 'skid' && skid.top && skidAt >= skid.top && !recoiled) {
      recoiled = true;
      if (s > L.edge + 0.12) pop('Phew!', '', 'gold');
      sound.twang();
      buzz('heavy');
      shake = Math.max(shake, calm.matches ? 0 : 0.14);
    }
  }
  if (L.pins) {
    const was = g.pins.down, n = g.pins.hit(s, v);
    if (n) {
      sound.pins(n);
      buzz('light');
      shake = Math.max(shake, calm.matches ? 0 : 0.07);
      if (was + n === g.pins.size) pop('Strike!', '', 'gold');
    }
  }
  const c = beltAt(L, s);
  if (c) {
    beltHum -= dt;
    if (beltHum <= 0) { beltHum = 0.42; sound.belt(c > 0); }
    if (Math.abs(v - c) < 0.5 && !flapHint && state === 'skid') { flapHint = true; pop(c > 0 ? 'Still going!' : 'Going back!', '', 'bad'); }
  }
}

/** Round a loop. `arc` is how far, 0 when not on it. */
function roundLoop(arc, n) {
  if (!cur.ledge.loop) return;
  if (arc > 0 && !loopA) { sound.loop(); buzz('heavy'); pop('Wheee!'); shake = Math.max(shake, calm.matches ? 0 : 0.1); }
  if (!arc && loopA) bird.root.rotation.z = 0;
  loopA = arc / LOOP_R;
  const was = band;
  band = '';
  if (state !== 'run' || !arc) return;
  const end = judge(cur.ledge, stopPoint(cur.ledge, path, n));
  band = end === 'perfect' ? 'gold' : end === 'safe' ? 'safe' : '';
  if (band === 'gold' && was !== 'gold') sound.ding();
}

/** A solid place to stand near the end of the plank. */
const footing = () => { const L = cur.ledge; return Math.max(L.cliff + 0.1, (L.gap?.a ?? L.edge) - 0.3); };
/** The lip you went over: the end of the plank, or a hole in it. */
const lip = () => { const L = cur.ledge; return L.gap && stop < L.gap.b ? L.gap.a : L.edge; };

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
  big = false; // a finger already down is steering from the off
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
  banner(`${voyage.ride[0].toUpperCase()}${voyage.ride.slice(1)}!`, 'intro ride', (store.rode[voyage.kind] ?? 0) < RIDE_LESSONS + 1 ? voyage.tip : '');
}

/** What is in the air in each world, for the moment you first fly into it. */
const AIR = { Meadow: '#ffe14a', Canyon: '#ffd08a', 'High Seas': '#e6fbff', Blossom: '#ffb3d1', Snowline: '#ffffff', Midnight: '#9fe8ff', Ember: '#ffb04a' };
/** Ta-da: the clouds draw back, and the new world's sky opens out from behind them. */
function reveal() {
  const { wall } = voyage, x = voyage.view?.from[0] > 0 ? bird.root.position : _v.set(wall.x, wall.y, 0);
  _v.copy(x).project(camera);
  setBiome(next.biome, false, [clamp01(_v.x / 2 + 0.5), clamp01(_v.y / 2 + 0.5)]);
  $('veil').classList.remove('on'); void $('veil').offsetWidth; $('veil').classList.add('on');
  banner(voyage.name === 'High Seas' ? 'The High Seas!' : `${voyage.name}!`, 'world');
  sound.reveal();
  buzz('light');
  fx.drift(bird.root.position, 44, AIR[voyage.name] ?? '#ffffff');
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
    if (e === 'aboard') { sound.land(); buzz('light'); fx.dust(voyage.bird.p.x, voyage.bird.p.y, 0, 6, '#ffffff', 1.1); }
    if (e === 'world') reveal();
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
  squash(squish.set(voyage.bird.squash));
  bird.update(dt, time, voyage.bird.pose, 0);
  groundY = lerp(cur.y, next.y, smooth(voyage.u));
  fox.root.position.copy(voyage.fox.p);
  fox.root.quaternion.copy(voyage.fox.q);
  fox.root.visible = voyage.fox.show;
  fox.update(dt, time, voyage.fox.pose, 0);
}

/** Soaked, furious and climbing back up. */
function comeBack(to = next) {
  run.away = 0;
  tumble = null;
  mercy = true;
  sound.growl();
  toast('The fox is back!');
  return { wait: 0.3, t: 0, d: 0.75, x0: to.x - 6.5, y0: to.y - 6, x1: to.x - 2.4, y1: to.y, land: -2.4 };
}

/** Squashes the bird down (or stretches it up), keeping its size. Lasts for this frame only. */
function squash(k) { const w = 1 / Math.sqrt(Math.max(0.3, k)), z = bird.root.scale; z.set(z.x * w, z.y * k, z.z * w); }

/** Off the ride with all its speed still in your legs: an arc down, then a few steps to pull up on the mark. */
const FALL = 30, STEPS = 0.7, PUSH = 0.04;
function arrive() {
  stale = held; // you were steering, so don't start running the moment you land
  held = false;
  store.rides = (store.rides ?? 0) + 1;
  save();
  sound.hop();
  const b = bird.root.position, k = fox.root.position, v = voyage.drift;
  const up = voyage.kind === 'cannon' ? Math.min(0, v.y) : 3.7 + clamp01(v.y / 6) * 1.5; // springs off, unless it was shot here
  const push = (v.y - up) * PUSH; // the legs take a moment to straighten
  const d = (up + Math.sqrt(up * up + 2 * FALL * Math.max(0.5, b.y + push - next.y))) / FALL;
  const x1 = next.x - 0.2 - STEPS, pace = 4 + clamp01((x1 - b.x) / d / 7) * 3; // how fast it hits the ground running
  hop = { glide: true, x0: b.x, y0: b.y, z0: b.z, x1: next.x, y1: next.y, t: 0, k: 0, d, v: v.clone(), up, touch: x1, pace, stop: (2 * STEPS) / pace, turn: bird.root.quaternion.clone(), down: false };
  if (voyage.foxOff) run.away = run.i + 1 + AWAY;
  foxJump = null;
  // On Hard it lands flat on its face, which is what buys you the time to look.
  if (!away(run.i + 1)) foxJump = run.away ? comeBack() : { wait: 0.1, t: 0, d: 0.75, x0: k.x, y0: k.y, z0: k.z, turn: fox.root.quaternion.clone(), x1: next.x - 2.4, y1: next.y, flop: run.style === 'hard' ? 0.3 : 0 };
  voyage.leave();
  gone.push({ v: voyage, t: 3 });
  voyage = null;
  go('hop');
}

const UPRIGHT = new THREE.Quaternion();
/** Follows a curve that starts and ends at given speeds. */
const curve = (a, va, b, vb, d, k) => { const q = k * k, c = q * k; return (2 * c - 3 * q + 1) * a + (c - 2 * q + k) * d * va + (3 * q - 2 * c) * b + (c - q) * d * vb; };
function glide(dt, now) {
  const h = hop, b = bird.root.position;
  h.t += dt;
  h.k = clamp01(h.t / (h.d + h.stop));
  const k = clamp01(h.t / h.d);
  if (k < 1) {
    b.set(curve(h.x0, h.v.x, h.touch, h.pace, h.d, k), h.y0 + h.up * h.t - (FALL / 2) * h.t * h.t + (h.v.y - h.up) * PUSH * (1 - Math.exp(-h.t / PUSH)), curve(h.z0, h.v.z, 0, 0, h.d, k));
    bird.root.quaternion.slerpQuaternions(h.turn, UPRIGHT, smooth(clamp01(k * 1.15)));
    squash(squish.to(1.1, dt));
    bird.update(dt, time, 'air', 0);
    return;
  }
  if (!h.down) {
    h.down = true;
    bird.root.rotation.set(0, 0, 0);
    squish.kick(-7);
    sound.land();
    buzz('light');
    fx.ring(h.touch, h.y1, 12, next.biome.top[1], 0.6);
    shake = Math.max(shake, calm.matches ? 0 : 0.1);
  }
  const q = clamp01((h.t - h.d) / h.stop);
  b.set(h.touch + STEPS * q * (2 - q), h.y1, 0);
  if (q < 0.7 && Math.random() < dt * 40) fx.skid(b.x, h.y1, next.biome.top[0], 4);
  squash(squish.to(1, dt));
  bird.update(dt, time, 'skid', h.pace * (1 - q));
  if (q >= 1) { advance(); fall = null; land(now); }
}

/** The moment after a ride. The clocks start once you can see where you are going and have had time to look. */
function lookAround(dt, now) {
  clock = 0;
  if (cur.ledge.crumble) plankFrom = now; // not a board drops before then either
  rest.t += dt;
  if (run.style === 'hard' && !away()) foxFlop = Math.max(foxFlop, 0.05);
  if (!rest.seen) {
    if (!viewStill && rest.t < 1.5) return;
    rest = { seen: true, t: 0 };
  }
  if (held) { startHold(now); return; } // held since before you landed, by choice
  if (rest.t > LOOK + (stale ? 3 : 0)) { rest = null; foxFlop = 0; }
}

function startFever() {
  run.fevers++;
  run.golds = 0;
  run.fever = FEVER_LEDGES;
  if (next) { if (next.painted) run.paint++; next.setFever(); run.fever--; }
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
  if (!armed) { if (!run.grabbed) pop('No feathers!', run.bald ? '' : 'There goes your tail', 'bad'); noFeather(); }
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

/** Chicks brought home and pins knocked down. Extra points, and corn for the full set. */
function bonuses() {
  if (run.mode === 'daily') return 0;
  const L = cur.ledge, g = cur.gear;
  let n = 0, all = false;
  if (L.chicks) {
    n = g.chicks.home(stop);
    all = n === L.chicks.length;
    if (n) { sound.cheep(n); later(`${n} ${n > 1 ? 'chicks' : 'chick'} home${all ? ', all of them' : ''}`); }
    run.chicks += n;
  }
  if (L.pins) {
    const down = g.pins.down;
    all = down === g.pins.size;
    n = all ? 3 : Math.floor(down / 2);
    if (all) run.strikes++;
    if (down) later(all ? 'Strike!' : `${down} of ${g.pins.size} pins`);
  }
  if (all) earn(PAY.set);
  return n;
  function later(text) { setTimeout(() => { if (document.body.dataset.screen === 'play') toast(`${text}  +${n}${all ? ` and ${PAY.set * (run.style === 'hard' ? 2 : 1)} corn` : ''}`); }, 320); }
}

function landSafe(word = '', sub = '') {
  if (run.alone) { landClose(); return; }
  const dodged = !!word && word !== 'Ouch!';
  setDanger(0);
  const cm = edgeCm(cur.ledge, stop);
  const hot = cur.fever; // the whole plank is gold
  if (hot) verdict = 'perfect';
  const gold = verdict === 'perfect';
  const times = (big ? 2 : 1) * (hot ? 2 : 1), extra = winged() ? 1 : 0; // full wings pay on top
  let gained = 0; // Rush seconds
  if (run.closest === null || cm < run.closest) {
    run.closest = cm;
    run.photo = takePhoto(cm);
  }
  if (run.mode === 'daily') run.results.push({ v: verdict, cm });
  let points = (cur.ledge.tiny ? 3 : 1) + (run.style === 'nest' ? nestExtra(run.i) : 0);
  run.cleared++;
  if (skid?.slam) { store.slams++; run.slams++; }
  if (cur.ledge.loop) store.loops = (store.loops ?? 0) + 1;
  if (gold) {
    if (run.bald) { run.bald = false; bird.tail(true); fx.feathers(wx(stop) - 0.5, bird.root.position.y + 0.5, 0, 6, bird.info.tailColor); toast('Your tail is back'); }
    if (!hot || !run.combo) run.combo++; // the streak waits while fever lasts
    if (run.left != null) { // the longer the streak, the more time it buys
      const doubled = run.double > 0, clutch = run.left <= RUSH.clutch;
      gained = rushGold(run.combo, run.left, doubled);
      if (doubled) run.double--;
      addTime(gained, doubled ? 'double' : clutch ? 'clutch' : run.combo > 1 ? 'combo' : '');
      if (clutch && !store.seen.clutch) { store.seen.clutch = true; setTimeout(() => toast('Clutch! Golds add a second more near the end'), 450); }
      if (run.combo === 2 && !store.seen.rushStreak) { store.seen.rushStreak = true; setTimeout(() => toast('Golds in a row add more time each'), 450); }
    }
    if (!hot) run.golds++;
    run.perfects++;
    run.bestCombo = Math.max(run.bestCombo, run.combo);
    points = (points + Math.min(5, run.combo)) * times + extra;
    sound.perfect(run.combo);
    if (bird.info.track && run.combo > 1) sound.skank(0.42);
    if (bird.info.chef && run.combo > 1) sound.sizzle(0.42);
    buzz('win');
    fx.confetti(wx(stop), bird.root.position.y, 0, 12 + Math.min(24, run.combo * 5));
    pop(cm < 2 ? 'Unreal!' : GOLD_WORDS[(run.combo - 1) % GOLD_WORDS.length], `${fmt(cm)} cm${run.mode === 'daily' ? '' : `  +${points}`}${run.left == null ? '' : `  +${secs(gained)}`}`, 'gold');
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
    else if (cur.prize) pop(`${fmt(Math.max(0.1, (cur.ledge.gold - stop) * CM_PER_UNIT))} cm off`, `the ${prizeInfo(cur.prize.kind).name.toLowerCase()}`); // so close
    else if (cur.ledge.tiny) pop('Tiny plank!', `${fmt(cm)} cm  ${plus}`); else pop(`${fmt(cm)} cm`, plus);
  }
  points += bonuses();
  run.score += points;
  if (run.fuse?.beat) { // let go before it burnt down
    run.fuses++;
    addTime(FUSE.gives, 'fuse');
    sound.tape(true);
    setTimeout(() => toast(`Beat the fuse!  +${FUSE.gives} s`), 300);
  }
  run.fuse = null;
  setHeat(hot ? 4 : run.combo);
  if (hot && !next?.fever) document.body.classList.remove('fever');
  if (run.golds >= FEVER_AT && run.mode !== 'daily') startFever();
  showScore(true);
  settled = (gold ? 0.45 : dodged ? 0.02 : 0.3) + (gold ? sweep() : 0);
  checkGoal();
  save();
  go('settle');
}

function fullWings() {
  run.winged = 1;
  sound.trick(3);
  if (!store.seen.wings) { store.seen.wings = true; setTimeout(() => toast('Full wings! +1 every stop while you hold all three'), 350); }
}

/** The first nets and loops are practice: get one wrong and you just drop back in for another go. */
function lesson(tip) {
  const L = cur.ledge, learning = L.net != null ? !store.slams : L.loop && !store.loops;
  if (!learning || run.alone || run.mode === 'daily' || run.lessons >= 3) return false;
  if (L.loop) tip = 'Let go on the gold part of the loop';
  run.lessons++;
  held = false;
  retry();
  toast(tip);
  return true;
}
/** Drop back in from the sky at the start of the same ledge. */
function retry() {
  rest = null;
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
  speed = Math.min(cur.ledge.seesaw ? 2.2 : cur.ledge.gap && birdS < cur.ledge.gap.b ? 1 : 5, v);
  if (cur.ledge.seesaw) sound.tip();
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
  if (canFly()) { run.jet--; startJet(PRIZES.jet.lasts); return; }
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
  rest = null;
  startS = far;
  run.lead = lead;
  mercy = false;
  waited = 0;
  old.push({ l: cur, t: 2.2 });
  cur = next;
  run.i++;
  bonks = 0;
  run.fuse = cur.fuse && run.style === 'rush' ? { left: FUSE.secs, lit: false, beat: false, out: false } : null;
  addNext();
  prepareLedge();
  if (run.i % WORLD === 0 && run.mode !== 'daily') setHeat(cur.fever ? 4 : run.combo);
  else setSky(cur.biome, false, lateness(run.i));
  groundY = cur.y;
  showScore();
}

function land(now) {
  const p = bird.root.position, off = hop?.glide; // just off a ride: it has already touched down
  if (!off) sound.land();
  if (off) { /* no second landing */ } else if (hop?.trick) { fx.ring(p.x, p.y, 14, cur.biome.top[1], 0.7); shake = Math.max(shake, calm.matches ? 0 : 0.14); buzz('light'); }
  else fx.dust(p.x, p.y, 0, 6, cur.biome.top[1]);
  if (!off) shake = Math.max(shake, 0.05);
  runOut();
  introduce();
  if (run.nap && run.i === run.nap) { sound.growl(); banner('It woke up!', '', 'The fox is after you'); }
  go('ready');
  if (off) { rest = { seen: false, t: 0 }; hop = null; return; }
  if (held && run.style === 'hard' && store.running < HARD_LESSONS) { store.running++; save(); }
  if (held) startHold(now);
}

/** Endless ends here. The daily takes a penalty and carries on. */
function fail() {
  if (replay) { endReplay(); return; }
  if (run.alone) { missed('fall'); return; }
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
    if (run.fuse) { run.fuse = null; $('fuse').className = ''; } // a fall puts it out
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
  if (cur.prize) cur.prize.root.visible = false; // it would hang right over your face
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
  if (cur.prize) cur.prize.root.visible = true;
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
  const g = nextGoal(store.did);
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
  if (run.race) { raceOver(); return; }
  go('over');
  document.body.classList.remove('fever', 'slowmo', 'frozen');
  setPace(1);
  duck(0.45);
  store.runs++;
  const lost = run.style === 'nest' && !run.banked ? run.score : 0;
  if (run.style === 'nest') { if (run.banked) bank(run.score); else run.score = 0; }
  setDanger(0);
  coach();
  const { style } = run, prev = store.bests[style];
  const best = run.score > prev;
  if (best) store.bests[style] = run.score;
  store.best = store.bests.easy;
  if (run.closest !== null && (store.bestCm === null || run.closest < store.bestCm)) store.bestCm = run.closest;
  if (run.score > 0 && ['easy', 'hard', 'rush'].includes(style)) store.lastRun = { kind: 'score', seed: run.seed, style, target: run.score };
  dareDone(run.score);
  syncProfile();
  const L = cur.ledge;
  const over = fall?.over ?? 0;
  const why = run.banked ? `${run.score} corn, safe in your pocket.` : lost ? `${lost} corn gone. It was right there.` : run.cause === 'time' ? `${run.cleared} ${run.cleared === 1 ? 'ledge' : 'ledges'} in ${Math.round(Math.max(RUSH.seconds, run.played))} seconds, ${run.perfects} gold${run.bestCombo > 1 ? `, best streak ×${run.bestCombo}` : ''}.`
    : run.cause === 'bite' ? 'It had your tail already. Tap to dodge.'
    : run.cause === 'crates' ? 'Too slow to smash through the crates.'
    : run.cause === 'belt' ? 'The belt dragged you back.'
    : run.cause === 'snap' ? 'The rubber band snapped.'
    : run.cause === 'loop' ? 'Not enough speed for the loop.'
    : run.cause === 'seesaw' ? 'You slid back down the see-saw.'
    : verdict === 'fall' && L.seesaw ? 'You went past the middle.'
    : verdict === 'fall' && L.gap && stop < L.gap.b ? 'Straight down the hole.'
    : run.cause === 'slow' && style === 'hard' ? 'On Hard, hold before you land.'
    : run.cause === 'held' ? 'You have to let go at some point.'
    : verdict === 'fall' ? `You overshot by ${fmt(Math.max(0.1, over))} cm.`
    : run.cause === 'slow' ? 'The fox won’t wait for ever.'
    : run.cause === 'flop' ? 'Hold on until the net throws you.'
      : `You stopped ${fmt(Math.max(0.1, (L.cliff - stop) * CM_PER_UNIT))} cm short of the plank.`;
  let title = run.cause === 'time' ? 'Time!' : run.cause === 'bite' ? 'Chomp!' : verdict === 'fall' ? 'Too cocky!' : run.cause === 'slow' ? 'Too slow!' : 'Too chicken!';
  if (run.banked) title = 'Banked!';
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
  if (run?.rematch) { run.rematch(); return; }
  if (run?.mode === 'duel') beginRun('duel', { seed: run.seed, target: run.target, style: run.style });
  else beginRun('endless');
  screen('play');
}

function goHome() {
  duck(1);
  leaveRoom();
  friendsUI.leave();
  if (dare) beginRun('duel', dare); else beginRun('endless');
  $('close-tag').textContent = `${COURSES.reduce((a, c) => a + starsFor(store.courses.best[courseKey(c)]), 0)} of ${COURSES.length * 3} stars`;
  $('dare').textContent = dare ? `You’ve been dared to beat ${dare.target}${dare.style === 'easy' ? '' : ` on ${MODES[dare.style].name}`}` : '';
  const g = dare ? null : nextGoal(store.did);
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
  syncProfile();
  wear(id);
}
function wear(id) {
  const p = bird.root.position.clone();
  bird.dispose();
  bird = makeBird(id);
  bird.tail(!run?.bald);
  bird.root.position.copy(p);
  scene.add(bird.root);
}

const click = (id, fn) => $(id).addEventListener('click', () => { wakeAudio(); sound.tap(); $(id).blur(); fn(); });
$('b-pause').addEventListener('click', () => { wakeAudio(); pauseGame(); }); // its own sound
click('pz-go', resume);
click('pz-again', restart);
click('pz-quit', quit);
for (const [id, key] of [['pz-sfx', 'sfx'], ['pz-music', 'music']]) {
  click(id, () => { store[key] = !store[key]; save(); setAudio({ [key]: store[key] }); $(id).classList.toggle('off', !store[key]); $(`b-${key}`).classList.toggle('off', !store[key]); });
}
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
  if (run.rematch) { const t = await shareText(`🐔 ${$('o-title').textContent} ${$('o-why').textContent} Cluck Stop ${gameUrl()}`.trim()); if (t === 'copied') toast('Copied. Paste it to a friend'); return; }
  if (run.mode !== 'daily' && store.lastRun?.seed === run.seed && friendsUI.pick(store.lastRun, shareRun)) return;
  shareRun();
});
async function shareRun() {
  const photo = run.photo ? await new Promise((ok) => run.photo.toBlob(ok, 'image/png')) : null;
  const r = await shareText(shareMessage(), photo);
  if (r === 'copied') toast('Copied. Paste it to a friend');
  if (r === 'failed') toast('Couldn’t share from here');
}
addEventListener('hashchange', () => { dare = parseDare(location.hash); if (!openLink()) goHome(); });

/* ---------- Close Call: one course, as close to the edge as you dare ---------- */

let take = null; // how your last go went: when you let go, and where a moving plank was when you started
let replay = null;
let duo = null;
const PASS_ROUNDS = 3, MISS_CM = 100;
const reel = makeReel($('film'));
const marks = []; // flags where toes have stopped

function clearMarks() { for (const m of marks.splice(0)) { scene.remove(m.g); m.g.userData.free(); } }
function mark(color, cm) {
  const g = makeFlag(color);
  scene.add(g);
  const m = { g, cm };
  marks.push(m);
  return m;
}
function moveMarks() { for (const m of marks) { m.g.position.set(wx(cur.ledge.edge) - m.cm / CM_PER_UNIT, cur.y, 0); m.g.visible = !(replay && replay.shut); } }
function markBest() {
  clearMarks();
  const best = store.courses.best[courseKey(run.course)];
  if (best != null) mark('#ffcf1f', best);
  if (run.mark != null) mark('#ff3b3b', run.mark);
}

function playCourse(course, opts = {}) {
  wakeCamera();
  sound.tap();
  duck(1);
  beginRun('close', { course, ...opts });
  bird.root.position.set(-0.2, cur.y, 0);
  markBest();
  screen('play');
  $('t-replay').hidden = true;
  $('t-back').lastChild.textContent = opts.test ? 'Edit' : '';
  run.test = opts.test ?? null;
  banner(course.name, 'intro', run.mark != null ? `A friend stopped ${fmt(run.mark)} cm from the edge` : 'How close dare you go?');
}
/** A link that carries a course, or an invitation to a duel. */
function openLink() {
  const code = parseJoin(location.hash);
  if (code) { openOnline(code); return true; }
  const pal = parseFriend(location.hash);
  if (pal) { history.replaceState(null, '', location.pathname + location.search); addByLink(pal); return true; }
  const c = parseCourse(location.hash);
  if (c) playCourse(c.course, { mark: c.cm });
  return !!c;
}

function landClose() {
  const cm = edgeCm(cur.ledge, stop);
  setDanger(0);
  if (replay) { replay.landed = true; replay.cm = cm; sound.perfect(3); fx.confetti(wx(stop), bird.root.position.y, 0, 18); go('settle'); return; }
  run.tries++;
  take = { ...take, cm, kind: 'safe' };
  run.photo = takePhoto(cm);
  take.photo = run.photo;
  if (run.pass) { passed(cm); go('settle'); return; }
  dareDone(cm);
  const mine = run.course.mine || run.test, r = markCourse(run.course, cm);
  if (mine) run.course = keepCourse(run.course, cm);
  take.r = r;
  take.beat = run.mark != null && cm < run.mark;
  if (r.pay) bank(r.pay);
  if (store.bestCm === null || cm < store.bestCm) store.bestCm = cm;
  save();
  const up = r.stars > r.had;
  if (r.best) { sound.perfect(1 + r.stars * 2); buzz('win'); fx.confetti(wx(stop), bird.root.position.y, 0, 14 + r.stars * 8); } else { sound.safe(); buzz('light'); }
  pop(cm < 1 ? 'Unreal!' : cm <= STARS[2] ? 'By a toenail!' : r.best ? 'New best!' : cm <= STARS[1] ? 'So close!' : `${fmt(cm)} cm`, `${r.best || cm <= STARS[1] ? `${fmt(cm)} cm` : `Best ${fmt(r.was)} cm`}${r.pay ? `  +${r.pay} corn` : ''}`, r.best || cm <= STARS[1] ? 'gold' : '');
  run.show = r.best && (up || cm <= STARS[1]) || take.beat; // worth stopping to watch
  if (r.best) markBest();
  showScore(true);
  $('t-replay').hidden = false;
  settled = run.show ? 0.75 : 0.95;
  go('settle');
}
function afterClose() {
  if (run.pass) { nextTurn(); return; }
  if (run.show) { run.show = false; startReplay(); } else retry();
}
/** Not on the plank. Say by how much, and straight back up. */
function missed(kind) {
  run.tries++;
  const cm = kind === 'fall' ? fall?.over ?? 0 : (cur.ledge.cliff - stop) * CM_PER_UNIT;
  if (take) take = { ...take, cm, kind };
  if (run.pass) { passed(null); verdict = 'short'; nextTurn(); return; }
  if (kind === 'short') sound.cluck(0.7);
  const by = `${fmt(Math.max(0.1, cm))} cm`;
  $('t-replay').hidden = !take || kind === 'short';
  retry();
  pop(run.cause === 'held' && kind === 'fall' ? 'Let go!' : kind === 'fall' ? (cm < 12 ? 'So close!' : 'Too far!') : 'Too soon!', run.cause === 'held' && kind === 'fall' ? '' : kind === 'fall' ? `Over by ${by}` : `${by} short of the plank`, 'bad');
  run.cause = '';
}

/* ---------- the replay: the same go again, filmed properly ---------- */

function startReplay() {
  if (!take || replay) return;
  held = false;
  const t = take;
  screech(0);
  fall = null;
  startS = 0;
  prepareLedge();
  bird.root.visible = true;
  bird.root.rotation.set(0, 0, 0);
  bird.root.position.set(wx(0) - 0.2, cur.y, 0);
  fx.wipe(true);
  run.cause = '';
  replay = { ...t, pace: 1, time: 0, close: 0, big: 0, flash: 0.9, out: 0, shut: false, cam: null };
  holdStart = last;
  plankFrom = last - t.phase;
  gateTick = -1;
  document.body.classList.add('film');
  $('pops').replaceChildren();
  reel.start();
  sound.tape(true);
  go('run');
}
/** How fast the film runs: brisk, then slower and slower as the toes reach the edge. */
function rollReplay(dt) {
  const r = replay, real = dt / Math.max(0.05, r.pace);
  r.time += real;
  if (state === 'run') r.pace = lerp(0.62, 1.35, clamp01((r.n - ticks) / 480));
  else if (state === 'skid') {
    const left = Math.max(0, skid.s.length - 1 - skidAt) / 480, near = Math.min(stop, cur.ledge.edge) - birdS;
    r.pace = Math.max(0.085, Math.min(0.62, 0.085 + 0.42 * left, 0.16 + Math.max(0, near) * 0.4));
    if (near < 1.1 && !r.taped) { r.taped = true; sound.tape(false); }
    beatAt -= real;
    if (near < 0.9 && beatAt <= 0) { sound.tension(1); beatAt = 0.42; }
  } else r.pace = state === 'midair' || state === 'totter' ? 0.55 : 1;
}
const filmAt = new THREE.Vector3(), filmTo = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
function filmCamera(dt) {
  const r = replay, real = dt / Math.max(0.05, r.pace), L = cur.ledge, b = bird.root.position, y = cur.y, edge = wx(lip());
  const end = state === 'run' ? wx(L.edge) : Math.min(wx(stop), edge);
  const near = state === 'run' ? 0 : clamp01((3.2 - (end - wx(birdS))) / 2.4);
  r.close = damp(r.close, state === 'falling' ? 0.55 : near, 5, real);
  const k = smooth(r.close), view = Math.min(camera.aspect, 9 / 16), gap = Math.max(0, edge - end);
  // Far: low and behind the shoulder, so the plank is always ahead. Near: down by the toes, side on.
  _a.set(b.x - 5.2, b.y + 2.7, 4.1);
  _b.set(b.x + 2.4, b.y + 0.55, 0);
  const span = Math.max(1.65, gap + 1.2) - 0.22 * clamp01(r.big / 2), far = span / view / 0.4617, mid = Math.min(edge - gap * 0.5, wx(birdS) + 0.35);
  filmAt.set(mid + 0.1, y + 0.3 + far * 0.15, 0).add(_v.set(0.2 * far, 0, 0.96 * far));
  filmTo.set(mid - 0.06, y + 0.3, 0);
  filmAt.lerpVectors(_a, filmAt, k);
  filmTo.lerpVectors(_b, filmTo, k);
  filmTo.x = lerp(_b.x, mid, clamp01(r.close * 2.2)); // she never runs out of the frame
  if (state === 'falling') { filmTo.y = damp(focus.y, Math.max(y - 2.5, b.y), 6, real); }
  if (!r.cam) { r.cam = true; eye.copy(filmAt); focus.copy(filmTo); }
  eye.lerp(filmAt, 1 - Math.exp(-9 * real));
  focus.lerp(filmTo, 1 - Math.exp(-10 * real));
  camera.position.copy(eye);
  const lens = lerp(40, 26, k);
  if (Math.abs(lens - fov) > 0.01) { fov = lens; camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.lookAt(focus);
  sun.position.set(focus.x - 6, y + 15, -5);
  sun.target.position.set(focus.x, y, 0);
}
/** Draws one frame of the film over the screen, and into the video. */
function film(dt) {
  const r = replay, real = dt / Math.max(0.05, r.pace), L = cur.ledge;
  const done = state === 'settle';
  if (done) r.big += real;
  if (done && r.big > 0.5 && !r.snapped) { r.snapped = true; r.flash = 1; sound.snap(); }
  if (done && r.big > 1) { r.out += real; r.shut = true; }
  r.flash = Math.max(0, r.flash - real * 3);
  camera.updateMatrixWorld();
  const live = (state === 'skid' || done) && r.kind === 'safe' && birdS > L.cliff && r.close > 0.8 && !r.out;
  const put = (s, to) => to.set(wx(s), cur.y + 0.02, 0.98).project(camera);
  const stars = starsFor(r.cm);
  reel.draw(canvas, {
    time: r.time, title: run.course.name, slow: r.pace < 0.4 && !done, cm: live ? fmt(Math.max(0, (L.edge - birdS) * CM_PER_UNIT)) : null,
    toes: live ? put(birdS, _a) : null, tip: live ? put(L.edge, _b) : null,
    big: r.kind === 'safe' && !r.out ? r.big : 0, line: r.kind !== 'safe' ? '' : r.beat ? 'Beat that!' : stars ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : 'from the edge',
    flash: r.flash, photo: r.out > 0 ? r.photo : null, out: r.out,
  });
}
function skipReplay() { if (replay && replay.time > 0.35) endReplay(!(replay.out > 0.45)); } // once the photo is in, there is nothing left to miss
async function endReplay(skipped = false) {
  const r = replay;
  if (!r) return;
  replay = null;
  const over = run, video = reel.stop(!skipped);
  screech(0);
  document.body.classList.remove('film');
  if (fov !== 30) { fov = 30; camera.fov = 30; camera.updateProjectionMatrix(); }
  VIEW.copy(VIEW_PLAY);
  focus.set(wx(4), cur.y + 0.55, 0);
  if (r.kind !== 'safe') { retry(); return; }
  startS = 0;
  go('ready'); // she waits behind the card
  prepareLedge();
  bird.root.position.set(wx(0) - 0.2, cur.y, 0);
  showReel(r, null);
  filmComing = video;
  const blob = await video;
  if (filmComing === video) filmComing = null;
  if (run === over && document.body.dataset.screen === 'reel') showReel(r, blob);
}
let filmComing = null; // the video, while it is being finished
let filmUrl = '', filmBlob = null, shown = null;
function showReel(r, blob) {
  shown = r;
  filmBlob = blob;
  if (filmUrl) URL.revokeObjectURL(filmUrl);
  filmUrl = blob ? URL.createObjectURL(blob) : '';
  const v = $('r-video'), p = $('r-photo'), n = starsFor(r.cm);
  p.src = r.photo.toDataURL('image/jpeg', 0.9);
  v.hidden = !blob;
  p.hidden = !!blob;
  v.onerror = () => { v.hidden = true; p.hidden = false; }; // the photo always works
  if (blob) { v.src = filmUrl; v.play().catch(() => {}); } else v.removeAttribute('src');
  $('r-title').textContent = r.beat ? 'You beat them!' : `${fmt(r.cm)} cm`;
  $('r-line').textContent = `${run.course.name}  ${'★'.repeat(n)}${'☆'.repeat(3 - n)}${r.r?.pay ? `  +${r.r.pay} corn` : ''}`;
  $('r-share').textContent = blob ? 'Share video' : 'Share photo';
  $('r-list').textContent = run.test ? 'Edit course' : 'Courses';
  screen('reel');
}
const picture = async () => filmBlob ?? await filmComing ?? await new Promise((ok) => shown.photo.toBlob(ok, 'image/png'));
click('r-share', async () => {
  const link = gameUrl(courseHash(run.course, shown.cm));
  const r = await shareText(`🐔 ${fmt(shown.cm)} cm from the edge on ${run.course.name}. ${link ? `Your turn: ${link}` : 'Beat that.'}`, await picture());
  if (r === 'copied') toast('Link copied. Use Save for the video');
  if (r === 'failed') toast('Couldn’t share from here');
});
click('r-dare', () => {
  if (shown?.cm != null && friendsUI.pick({ kind: 'course', course: courseHash(run.course, shown.cm), target: Math.round(shown.cm * 10) / 10 }, shareCourse)) return;
  shareCourse();
});
async function shareCourse() {
  const link = gameUrl(courseHash(run.course, shown.cm));
  if (!link) { toast('Links only work from the website or the app'); return; }
  const r = await shareText(`🐔 I stopped ${fmt(shown.cm)} cm from the edge on ${run.course.name}. Same course, your turn: ${link}`);
  if (r === 'copied') toast('Link copied. Send it to a friend');
  if (r === 'failed') toast('Couldn’t share from here');
}
click('r-save', async () => { const r = await saveFile(await picture()); if (r === 'failed') toast('Couldn’t save it here'); if (r === 'saved') toast('Saved'); });
click('r-again', () => { screen('play'); go('ready'); });
click('r-list', leaveCourse);
click('t-back', leaveCourse);
click('t-replay', () => { if (['ready', 'drop', 'settle'].includes(state)) startReplay(); });

function leaveCourse() {
  if (run.test) { build(run.course); return; }
  if (run.pass) { showParty(); return; }
  showCourses();
}
function showCourses() {
  wakeCamera();
  goHome();
  fillCourses({ play: (c) => playCourse(c), build });
  screen('courses');
  $('c-list').scrollTop = 0;
}
function build(from = null) {
  sound.tap();
  screen('maker');
  openMaker(from, {
    tap: () => sound.tap(),
    change(c, bad) { beginRun('close', { course: { ...c, tiles: c.tiles || 'g' } }); screen('maker'); if (!bad && c.cm != null) mark('#ffcf1f', c.cm); },
    test: (c) => playCourse({ ...c }, { test: true }),
    leave: showCourses,
  });
}
click('b-close-call', showCourses);
click('c-new', () => build());
click('m-back', showCourses);
click('b-party', showParty);
for (const b of document.querySelectorAll('.sheet .close')) b.addEventListener('click', () => { sound.tap(); goHome(); });

/* ---------- playing together ---------- */

function showParty() { goHome(); screen('party'); }
for (const b of document.querySelectorAll('#p-list [data-play]')) {
  b.addEventListener('click', () => {
    wakeAudio();
    const how = b.dataset.play;
    if (how === 'online') openOnline(); else if (how === 'duel' || how === 'robot') startDuo(how === 'robot');
    else if (how === 'far') { showCourses(); toast('Land one, then tap Challenge'); } else startPass(+how);
  });
}
/** Other birds for the other players: yours if you have them. */
const crew = (n) => { const all = [store.bird]; for (const id of ['hen', 'penguin', 'duck', 'flamingo', 'hen', 'penguin']) if (all.length < 4 && !(all.length === 1 && id === 'hen') && !all.includes(id)) all.push(id); return all.slice(0, n); };

function duoLedge() {
  const { round, floor, seed, decider } = duoPlan;
  return { ...makeLedge(`${seed}/duo${round}`, Math.min(24, 5 + round * 2 + (decider ? 9 : 0)), { features: floor }), i: round * WORLD };
}
let duoPlan = null; // { seed, round, floor, decider }: the same on both phones
/** far: { me, bird, wins } for the player on another phone. */
function startDuo(robot, far = null) {
  duoRobot = robot;
  duck(1);
  if (!far) duoPlan = { round: 0, floor: DUO_FLOORS[0], seed: newSeed(), decider: false };
  const { seed } = duoPlan;
  document.body.classList.remove('picking');
  $('banner').className = '';
  beginRun('duo', { seed });
  screen('play');
  fox.root.visible = false;
  duo = makeDuo({
    scene, cur: () => cur, sound, screech, buzz, fx, banner, toast, pads: $('pads'), bird, other: far?.bird ?? crew(2)[1], robot, contraptions,
    plan: () => duoPlan, wins: far?.wins, cards: showCards, chosen: pickCard, react,
    far: far && { me: far.me, host: room.host, send: room.send, here: room.here, get rtt() { return room?.rtt ?? 0; } },
    next(floor, by) {
      document.body.classList.remove('picking');
      const d = duo;
      duo = null; // keep it through the change of ledge
      duoPlan = { seed, round: duoPlan.round + 1, floor, decider: isDecider(d.wins) };
      beginRun('duo', { seed });
      duo = d;
      d.begin();
      if (duoPlan.decider) banner('Decider!', 'intro', `${floorName(floor)}, and a shorter plank`); else banner(floorName(floor), 'intro', by < 0 ? 'Go again' : `${robot ? ['You', 'The computer'][by] : far ? (by === far.me ? 'You' : 'They') : SIDES[by].name} picked it`);
    },
    over(champion, wins) {
      if (far) { farOver(champion, wins); return; }
      const name = robot ? (champion ? 'The computer wins' : 'You win!') : `${SIDES[champion].name} wins!`;
      finishParty(name, champion || !robot ? `First to ${DUO_WINS}.` : 'It wants a rematch.', `<div class="num">${wins[0]} : ${wins[1]}</div>`, [], () => startDuo(robot));
    },
  });
  duo.begin();
  banner(far ? `You are ${SIDES[far.me].name}` : robot ? 'You against it' : 'One side each', 'intro', robot || far ? 'Hold, wait for GO, let go last' : 'Both hold, wait for GO, let go last');
  if (far) $('banner').style.color = SIDES[far.me].color;
}

/* Whoever lost the last one picks the next floor. */
function showCards(list, chooser, yours) {
  const name = duoRobot ? ['You pick', 'The computer picks'][chooser] : duo.far ? (yours ? 'You pick' : 'They pick') : `${SIDES[chooser].name} picks`;
  $('k-title').textContent = `${name} the next floor`;
  $('k-title').style.color = SIDES[chooser].color;
  $('k-list').replaceChildren(...list.map((f, i) => {
    const b = document.createElement('button'), s = document.createElement('i'), c = floorColors(f);
    s.style.background = c.length > 1 ? `linear-gradient(90deg,${c[0]} 50%,${c[1]} 0)` : c[0];
    b.append(s, floorName(f));
    b.disabled = !yours;
    b.onclick = () => duo?.choose(i);
    return b;
  }));
  document.body.classList.add('picking');
}
function pickCard(i) { [...$('k-list').children].forEach((b, k) => { b.disabled = true; b.classList.add(k === i ? 'on' : 'off'); }); }

/* Quick reactions, over the bird of whoever sent them. Only these five can ever be sent. */
const REACTIONS = ['😂', '🔥', '😱', '😎', '🐔'];
const bubbles = [0, 1].map(() => { const b = document.createElement('div'); b.className = 'bubble'; $('reacts').before(b); return b; });
function react(k, i) {
  if (!REACTIONS[i] || !duo) return;
  bubbles[k].textContent = REACTIONS[i];
  bubbles[k].t = 1.7;
  bubbles[k].classList.remove('show');
  void bubbles[k].offsetWidth;
  bubbles[k].classList.add('show');
  sound.cluck([1.5, 1.2, 1.8, 0.8, 1][i]);
}
function moveBubbles(dt) {
  bubbles.forEach((b, k) => {
    if (!b.t) return;
    b.t = Math.max(0, b.t - dt);
    const root = duo?.birds[k].root;
    if (!b.t || !root?.visible) { b.t = 0; b.classList.remove('show'); return; }
    _v.copy(root.position); _v.y += 1.35; _v.project(camera);
    b.style.left = `${Math.max(34, Math.min(innerWidth - 34, (_v.x * 0.5 + 0.5) * innerWidth))}px`;
    b.style.top = `${Math.max(90, (-_v.y * 0.5 + 0.5) * innerHeight)}px`;
  });
}
let reactAt = 0;
REACTIONS.forEach((r, i) => {
  const b = document.createElement('button');
  b.textContent = r;
  b.setAttribute('aria-label', ['Laugh', 'Fire', 'Shock', 'Cool', 'Chicken'][i]);
  b.onclick = () => { if (!duo?.far || performance.now() - reactAt < 450) return; reactAt = performance.now(); react(duo.me, i); room?.send('e', i); };
  $('reacts').append(b);
});

/* ---------- a duel between two phones ---------- */

let room = null, tally = [0, 0], theirBird = 'hen', asked = [false, false], heardAt = 0; // asked: a rematch, me then them
const ENDED = {
  offline: ['Can’t get online', 'Online duels need the internet, and the game’s own website or the Android app.'],
  nobody: ['Nobody there', 'Check the code, and ask them to keep the game open on the invite screen.'],
  strict: ['Couldn’t connect', 'One of your networks blocks direct games. Try with both of you on wifi, or swap who invites.'],
  full: ['Already full', 'Somebody else is in that duel.'],
  left: ['They left', 'Fancy another? Send a new invite.'],
  gone: ['Lost them', 'Their phone stopped answering.'],
  versions: ['Different versions', 'One of you has an older game. Both close it, open it again and retry.'],
};
function leaveRoom() {
  document.body.classList.remove('lost', 'far', 'picking');
  if (duo) { $('banner').className = ''; $('toast').classList.remove('show'); }
  if (!room) return;
  const r = room;
  room = null;
  r.close();
  if (parseJoin(location.hash)) history.replaceState(null, '', location.pathname + location.search);
}
function onlineCard(title, line, show) {
  $('n-title').textContent = title;
  $('n-line').textContent = line;
  for (const id of ['n-start', 'n-code', 'n-wait']) $(id).hidden = !show.includes(id);
  $('n-again').hidden = !show.includes('n-again');
}
/** Without a code you choose: invite, or type a code. With one you go straight in. */
function openOnline(code = null) {
  goHome();
  warmUp();
  inviting = null;
  $('n-invite').textContent = 'Invite a friend';
  tally = [0, 0];
  asked = [false, false];
  screen('online');
  if (window.claude?.use || navigator.onLine === false) { onlineCard(...ENDED.offline, []); return; } // a Claude page can't reach another phone
  if (!code) { onlineCard('Play online', RACES[onlineKind].line, ['n-start']); setOnlineKind(onlineKind); $('n-input').value = ''; return; }
  onlineCard('Finding your friend', `Room ${code}`, ['n-wait']);
  connect(code);
}
function connect(code) {
  duoPlan = null;
  const r = room = makeRoom({ code, on: {
    code(c) {
      if (r !== room) return;
      $('n-code').querySelector('b').textContent = c;
      const f = inviting;
      if (f && cloud.ready) { cloud.send(f.uid, { kind: 'live', code: c, mode: onlineKind }).catch(() => toast('Couldn’t reach them. Send the link instead')); onlineCard(`Waiting for ${f.name}`, `They’ll see your invite in the game. Or send the link.`, ['n-code', 'n-wait']); return; }
      onlineCard('Invite a friend', 'Send them the link, then come back here and wait.', ['n-code', 'n-wait']);
    },
    open() { if (r !== room) return; document.body.classList.remove('lost'); r.send('b', store.bird); },
    lost() { if (r !== room) return; if (duo) document.body.classList.add('lost'); duo?.letAllGo(); },
    message(m) { if (r === room) fromFriend(m); },
    end(why) {
      if (r !== room) return;
      if (run?.race && !run.race.decided) { room = null; run.race.gone = true; toast(`${ENDED[why][0]}. Finish your run, it still counts`); showRival(); raceResult(); return; }
      const played = tally[0] + tally[1];
      goHome();
      screen('online');
      onlineCard(ENDED[why][0], played ? `${ENDED[why][1]} You won ${tally[0]}, they won ${tally[1]}.` : ENDED[why][1], ['n-again']);
    },
  } });
}
/** Everything here comes from another phone, so nothing is used before it is checked. */
function fromFriend(m) {
  const [kind, ...x] = m;
  if (kind === 'b') {
    theirBird = FLOCK.some((b) => b.id === x[0]) ? x[0] : 'hen';
    if (room.host) { if (onlineKind === 'duel') hostMatch(!duoPlan); else if (!run?.race) askRace(onlineKind); } // the first time, or back after losing the line
  } else if (kind === 'race' && !room.host) { // a race: the inviter picked it
    const [what, seed, name] = x;
    if (!RACES[what] || what === 'duel' || typeof seed !== 'string' || !/^[a-z0-9]{1,12}$/.test(seed)) { room.send('v'); endVersions(); return; }
    theirName = cleanName(name) ?? 'Them';
    room.send('ra', store.name ?? '');
    startRace(what, seed);
  } else if (kind === 'ra' && room.host) {
    theirName = cleanName(x[0]) ?? 'Them';
    if (raceWait) startRace(raceWait.kind, raceWait.seed);
  } else if (kind === 'rp' || kind === 'rf' || kind === 'rq') { if (run?.race) raceHeard(kind, x);
  } else if (kind === 's' && !room.host) {
    const [seed, round, floor, w0, w1, decider, edge] = x;
    const known = Array.isArray(floor) && DUO_FLOORS.some((f) => f.join() === floor.join());
    if (typeof seed !== 'string' || !/^[a-z0-9]{1,12}$/.test(seed) || !Number.isInteger(round) || round < 0 || round > 500 || ![w0, w1].every((w) => Number.isInteger(w) && w >= 0 && w <= DUO_WINS)) return;
    duoPlan = { seed, round, floor: known ? floor : [], decider: !!decider };
    if (!known || Math.abs(duoLedge().edge - edge) > 0.01) { room.send('v'); endVersions(); return; }
    farMatch([w0, w1]);
  } else if (kind === 'v') endVersions();
  else if (kind === 'e') { if (performance.now() - heardAt > 300 && Number.isInteger(x[0])) { heardAt = performance.now(); react(1 - (duo?.me ?? 0), x[0]); } } else if (kind === 'a') { asked[1] = true; rematch(); } else duo?.hear(m);
}
function endVersions() { goHome(); screen('online'); onlineCard(...ENDED.versions, ['n-again']); }
/** The phone that invited says what is played. */
function hostMatch(fresh) {
  const wins = fresh ? [0, 0] : [...(duo?.wins ?? [0, 0])];
  if (fresh) duoPlan = { round: 0, floor: DUO_FLOORS[0], seed: newSeed(), decider: false };
  const p = duoPlan;
  room.send('s', p.seed, p.round, p.floor, ...wins, p.decider, duoLedge().edge);
  if (wins.some((w) => w >= DUO_WINS)) return; // it was already won
  farMatch(wins);
}
function farMatch(wins) {
  const me = room.host ? 0 : 1, champion = wins.findIndex((w) => w >= DUO_WINS);
  if (champion >= 0) { if (document.body.dataset.screen !== 'over') farOver(champion, wins); return; }
  asked = [false, false];
  startDuo(false, { me, bird: theirBird, wins });
  document.body.classList.add('far');
  if (!duoPlan.round) sound.go();
}
function farOver(champion, wins) {
  const won = champion === (room.host ? 0 : 1), [a, b] = room.host ? wins : [...wins].reverse();
  tally[won ? 0 : 1]++;
  asked = [false, false];
  const pay = won ? 10 : 3;
  store.corn += pay;
  finishParty(won ? 'You win!' : 'They win!', tally[0] + tally[1] > 1 ? `Matches: you ${tally[0]}, them ${tally[1]}.` : won ? 'Closest to the edge, most often.' : 'They want to see you try again.', `<div class="num">${a} : ${b}</div>`, [], () => { asked[0] = true; room?.send('a'); rematch(); }, pay);
}
function rematch() {
  if (asked[0] && asked[1]) { if (room.host) { if (onlineKind === 'duel') hostMatch(true); else askRace(onlineKind); } return; }
  if (document.body.dataset.screen === 'over') $('b-again').textContent = asked[0] ? 'Waiting for them…' : asked[1] ? 'They want a rematch!' : 'Rematch';
}
/* ---------- friends: dares that wait in the app, and live invites ---------- */

let inviting = null; // the friend a live invite is for
const cloud = makeCloud({ on: {
  me() { store.cloud = true; save(); syncProfile(); friendsUI.refresh(); },
  friends(list) { const n = list.filter((f) => isOnline(f)).length; $('friends-tag').textContent = n ? `${n} online` : list.length ? `${list.length} ${list.length === 1 ? 'friend' : 'friends'}` : 'Dare them'; friendsUI.refresh(); },
  dares(list, fresh) { friendsUI.dares(list); for (const d of fresh) heardDare(d); },
} });
const courseOf = (h) => parseCourse(h)?.course ?? null;
const friendName = (uid) => cloud.friend(uid)?.name ?? 'your friend';
const friendsUI = makeFriends({
  cloud, store, save, toast, sound, screen, modes: MODES, tap: () => sound.tap(),
  raceName: (k) => RACES[k]?.name ?? 'Duel', courseName: (d) => courseOf(d.course)?.name ?? 'a course', last: () => store.lastRun,
  share: (t) => shareText(t), link: (h) => gameUrl(h), play: playDare, dareBack, live: liveInvite,
});
function syncProfile() { if (cloud.ready && cloud.me.name) cloud.profile({ bird: store.bird, best: { ...store.bests } }).catch(() => {}); }
async function openFriends() {
  friendsUI.show();
  try { await cloud.start(); } catch { /* it says why */ }
  friendsUI.refresh();
}
async function addByLink(code) {
  await openFriends();
  if (cloud.ready) friendsUI.add(code);
}
/** Something changed in a dare: tell whoever it matters to. */
function heardDare(d) {
  const me = cloud.me?.uid, recent = (t) => Date.now() - (t ?? 0) < 120000;
  if (d.to === me && d.kind === 'live') { if (recent(d.at) && d.state === 'new') showInvite(d); return; }
  if (d.to === me && d.state === 'new' && recent(d.at)) { toast(`${d.fromName || 'A friend'} sent you a dare!`); sound.goal(); }
  if (d.from === me && d.state === 'played' && !store.tallied.includes(d.id)) {
    store.tallied = [...store.tallied, d.id].slice(-300);
    save();
    cloud.tally(d.to, !d.won).catch(() => {});
    if (recent(d.playedAt)) toast(d.won ? `${friendName(d.to)} beat your ${d.target}!` : `${friendName(d.to)} couldn’t beat your ${d.target}`);
  }
}
let inviteFor = null, inviteTimer = 0;
function showInvite(d) {
  inviteFor = d;
  $('iv-line').textContent = `${d.fromName || 'A friend'} wants a ${RACES[d.mode]?.name ?? 'Duel'}!`;
  $('invite').classList.add('show');
  sound.unlock();
  buzz('win');
  clearTimeout(inviteTimer);
  inviteTimer = setTimeout(hideInvite, 30000);
}
function hideInvite() { $('invite').classList.remove('show'); inviteFor = null; }
click('iv-go', () => { if (inviteFor) playDare(inviteFor); });
click('iv-no', () => { if (inviteFor) cloud.dismiss(inviteFor.id); hideInvite(); });
/** Play a dare: theirs to beat, or yours back off them. */
function playDare(d) {
  hideInvite();
  const mine = d.from === cloud.me?.uid;
  if (d.kind === 'live') {
    cloud.dismiss(d.id);
    if (Date.now() - d.at > 180000 || !readCode(d.code)) { toast('That invite has run out'); return; }
    onlineKind = RACES[d.mode] ? d.mode : 'duel';
    openOnline(readCode(d.code));
    return;
  }
  const target = mine ? d.got : d.target, who = mine ? friendName(d.to) : d.fromName || friendName(d.from);
  if (!Number.isFinite(target)) return;
  cloud.seen(d.id);
  if (d.kind === 'course') {
    const c = courseOf(d.course);
    if (!c) { toast('That course needs a newer game'); return; }
    playCourse(c, { mark: target });
    banner(c.name, 'intro', `${who} stopped ${fmt(target)} cm from the edge`);
  } else {
    if (typeof d.seed !== 'string' || !MODES[d.style]) return;
    duck(1);
    beginRun('duel', { seed: d.seed, target, style: d.style });
    screen('play');
    showScore();
    banner(`Beat ${target}`, 'intro', `${who}’s ${MODES[d.style].name} dare. Same ledges`);
  }
  run.dare = mine ? null : d;
  run.redare = mine ? d.to : null;
  run.dareName = who;
}
/** A run or a landing finished: answer the dare it was for, or send a new one back. */
function dareDone(got) {
  const d = run.dare, close = run.mode === 'close';
  if (d && cloud.ready && !(close && d.best != null && got >= d.best)) {
    d.best = got;
    if (!close) run.dare = null;
    cloud.answer(d.id, got).then((won) => {
      if (won == null) return;
      if (!store.tallied.includes(d.id)) { store.tallied = [...store.tallied, d.id].slice(-300); save(); cloud.tally(d.from, won).catch(() => {}); }
      setTimeout(() => toast(won ? `You beat ${run.dareName ?? 'their'} dare! They’ll see it` : `${run.dareName ?? 'They'} will see you got ${close ? `${fmt(got)} cm` : got}`), 900);
    }).catch(() => {});
  }
  if (run.redare && cloud.ready && got > 0) {
    const to = run.redare, who = run.dareName;
    run.redare = null;
    cloud.send(to, close ? { kind: 'course', course: courseHash(run.course, got), target: Math.round(got * 10) / 10 } : { kind: 'score', seed: run.seed, style: run.style, target: got })
      .then(() => setTimeout(() => toast(`New dare sent to ${who}`), 1200)).catch(() => {});
  }
}
function dareBack(d) {
  if (!d.won) { playDare(d); return; } // lost it: have another go
  const dare = d.kind === 'course' ? { kind: 'course', course: d.course, target: d.got } : { kind: 'score', seed: d.seed, style: d.style, target: d.got };
  cloud.send(d.from, dare).then(() => { toast(`Dared ${d.fromName || 'them'} to beat your ${d.got}`); cloud.dismiss(d.id); }).catch(() => toast('Couldn’t send it. Check the internet'));
}
function liveInvite(f) {
  openOnline();
  inviting = f;
  $('n-title').textContent = `Play ${f.name}`;
  $('n-invite').textContent = `Invite ${f.name}`;
}
click('b-friends', openFriends);
setInterval(() => { if (!document.hidden) cloud.beat(); }, 45000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) cloud.beat(); });
if (store.cloud) setTimeout(() => cloud.start().catch(() => {}), 1500); // for the badge and live invites

/* ---------- races: a phone each, the same ledges, the other score live on your screen ---------- */

const RACES = {
  duel: { name: 'Duel', line: 'Both birds on both screens. Closest to the edge wins, first to 3.', ask: 'Duel me' },
  rush: { name: 'Rush race', line: 'The same ledges, 60 seconds each, their score live on your screen. Most points wins.', ask: 'Rush race me' },
  last: { name: 'Last bird', line: 'The same ledges at the same time. Fall or get caught and you’re out. Outlast them.', ask: 'Race me to the last bird' },
};
let onlineKind = 'duel', theirName = 'Them', raceWait = null, raceSent = '';
/** The inviter picks the race and a seed, and starts once the other phone says it can play it. Older games can't. */
function askRace(kind) {
  const seed = newSeed();
  clearTimeout(raceWait?.timer);
  raceWait = { kind, seed, timer: setTimeout(() => { if (raceWait?.seed === seed) { raceWait = null; room?.send('v'); endVersions(); } }, 7000) };
  room.send('race', kind, seed, store.name ?? '');
}
function startRace(kind, seed) {
  clearTimeout(raceWait?.timer);
  raceWait = null;
  onlineKind = kind;
  asked = [false, false];
  raceSent = '';
  document.body.classList.remove('lost', 'far', 'picking');
  beginRun('race', { seed, style: kind === 'rush' ? 'rush' : 'easy' });
  run.race = { kind, them: { score: 0, i: 0, left: kind === 'rush' ? RUSH.seconds : null, combo: 0, done: false, quit: false }, mine: false, gone: false, outlast: false, decided: false };
  document.body.classList.add('racing');
  screen('play');
  showScore();
  banner(RACES[kind].name, 'intro', kind === 'rush' ? `Against ${theirName}. Your clock starts when you run` : `Against ${theirName}. Don’t fall first`);
  sound.go();
  buzz('heavy');
}
/** Only what changed, and only when it changed. */
function raceTell() {
  if (!room || run.race.mine) return;
  const msg = [run.score, run.i, run.left == null ? -1 : Math.ceil(Math.max(0, run.left)), run.combo], key = msg.join();
  if (key === raceSent) return;
  raceSent = key;
  room.send('rp', ...msg);
}
function raceHeard(kind, x) {
  const r = run.race, t = r.them;
  if (kind === 'rp') {
    const [score, i, left, combo] = x;
    if (![score, i, left, combo].every(Number.isInteger)) return;
    const passed = score > run.score && t.score <= run.score && run.score > 0;
    Object.assign(t, { score, i, left: left < 0 ? null : left, combo });
    if (passed && !r.mine) toast(`${theirName} is ahead!`);
  } else {
    if (Number.isInteger(x[0])) t.score = x[0];
    t.done = true;
    t.quit = kind === 'rq';
    if (r.kind === 'last' && !r.mine) { r.outlast = true; banner(t.quit ? 'They left!' : 'They’re out!', 'go', 'You’re the last bird'); sound.goal(); }
  }
  showRival();
  if (r.mine) raceResult();
}
function showRival() {
  const el = $('rival'), r = run?.race;
  if (!r) { el.className = ''; return; }
  const t = r.them, gone = t.quit || r.gone;
  el.className = `on ${gone ? '' : run.score > t.score ? 'behind' : run.score < t.score ? 'ahead' : ''}`;
  el.children[0].textContent = theirName;
  el.children[1].textContent = gone ? 'Left' : r.kind === 'last' && t.done ? 'Out!' : t.score;
  el.children[2].textContent = gone ? '' : r.kind === 'rush' ? (t.done ? 'Finished' : t.left != null ? `${t.left} s` : '') : `Ledge ${t.i + 1}`;
}
function raceOver() {
  const r = run.race;
  if (r.mine) return;
  r.mine = true;
  go('over');
  document.body.classList.remove('fever', 'slowmo', 'frozen');
  setPace(1);
  setDanger(0);
  coach();
  duck(0.45);
  store.runs++;
  if (run.score > (store.bests[run.style] ?? 0)) store.bests[run.style] = run.score;
  store.best = store.bests.easy;
  save();
  room?.send('rf', run.score);
  raceResult();
}
/** Rush: both must finish. Last bird: the first to fall loses. */
function raceResult() {
  const r = run.race, t = r.them, me = run.score;
  if (!r.mine || r.decided) return;
  const nums = `<div class="num">${me} : ${t.score}</div><p>You : ${theirName}</p>`;
  if (r.kind === 'rush' && !t.done && !r.gone) {
    run.rematch = () => {};
    overCard({ title: 'Waiting…', why: `${theirName} is still running. ${t.left != null ? `${t.left} s on their clock.` : ''}`, nums, share: 'Share result', again: 'Waiting for them…', corn: run.purse });
    return;
  }
  r.decided = true;
  const left = t.quit || r.gone, won = r.kind === 'last' ? r.outlast || left : left || me > t.score, draw = !won && r.kind === 'rush' && me === t.score;
  const pay = won ? 10 : draw ? 5 : 3;
  store.corn += pay;
  const why = left ? `${theirName} left the race.` : r.kind === 'last' ? (won ? `${theirName} fell first. You were the last bird.` : `You fell first. ${theirName} was still standing.`) : won ? `More points in 60 seconds.` : draw ? 'Level on points!' : `${theirName} got more in 60 seconds.`;
  tally[won ? 0 : 1] += draw ? 0 : 1;
  finishParty(won ? 'You win!' : draw ? 'Draw!' : `${theirName} wins!`, tally[0] + tally[1] > 1 ? `${why} Races: you ${tally[0]}, them ${tally[1]}.` : why, nums, [], () => { if (!room) { toast('They’ve gone. Send a new invite'); return; } asked[0] = true; room.send('a'); rematch(); }, pay);
  if (won) fx.confetti(bird.root.position.x, bird.root.position.y + 1, 0, 40);
}
for (const b of document.querySelectorAll('#n-modes button')) b.addEventListener('click', () => { sound.tap(); setOnlineKind(b.dataset.kind); });
function setOnlineKind(kind) {
  onlineKind = kind;
  for (const b of $('n-modes').children) { const on = b.dataset.kind === kind; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }
  if (!$('n-start').hidden) $('n-line').textContent = RACES[kind].line;
}
click('n-invite', () => { onlineCard('Invite a friend', 'Making a room…', ['n-wait']); connect(null); });
click('n-send', async () => {
  const link = gameUrl(joinHash(room.code));
  const r = await shareText(`🐔 ${RACES[onlineKind].ask} on Cluck Stop, right now: ${link}`);
  if (r === 'copied') toast('Link copied. Send it to a friend');
  if (r === 'failed') toast(`Tell them the code: ${room?.code}`);
});
const joinTyped = () => { const c = readCode($('n-input').value); if (c) { $('n-input').blur(); openOnline(c); } else toast('A code has 6 letters and numbers'); };
click('n-join', joinTyped);
$('n-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinTyped(); });
click('n-again', () => openOnline());
click('l-leave', goHome);
function finishParty(title, why, nums, rows, rematch, corn = 0) {
  duck(0.45);
  screech(0);
  run.rematch = rematch;
  run.photo = null;
  overCard({ title, why, nums, days: rows, share: 'Share result', again: 'Rematch', corn });
  sound.goal();
  go('over');
}

function startPass(n) {
  const picks = [...COURSES].sort(() => Math.random() - 0.5).slice(0, PASS_ROUNDS);
  passOn({ n, turn: 0, round: 0, picks, birds: crew(n), totals: Array(n).fill(0), marks: [] });
}
function passOn(pass) {
  beginRun('close', { course: pass.picks[pass.round], pass });
  wear(pass.birds[pass.turn]);
  duck(1);
  screen('play');
  $('t-replay').hidden = true;
  $('t-back').lastChild.textContent = '';
  for (const m of pass.marks) mark(SIDES[m.k].color, m.cm);
  banner(`${SIDES[pass.turn].name}’s go`, 'intro', pass.turn || pass.round ? 'Pass the phone' : 'One go each. Closest to the edge');
  $('banner').style.color = SIDES[pass.turn].color;
  showScore();
}
/** cm, or null for a miss. */
function passed(cm) {
  const p = run.pass, k = p.turn;
  p.totals[k] += cm ?? MISS_CM;
  if (cm != null) {
    p.marks.push({ k, cm });
    mark(SIDES[k].color, cm);
    const lead = Math.min(...p.marks.map((m) => m.cm)) === cm;
    sound.perfect(lead ? 3 : 1); buzz('win');
    fx.confetti(wx(stop), bird.root.position.y, 0, lead ? 30 : 12);
    pop(`${fmt(cm)} cm`, lead && p.marks.length > 1 ? 'In the lead!' : '', 'gold');
  } else { sound.clunk(); pop('Missed!', `+${MISS_CM} cm`, 'bad'); }
  settled = 1.5;
}
function nextTurn() {
  const p = run.pass;
  if (p.turn + 1 < p.n) p.turn++; else { p.turn = 0; p.round++; p.marks = []; }
  if (p.round < PASS_ROUNDS) { const wait = verdict === 'short' || verdict === 'fall' ? 900 : 0, from = run; go('over'); setTimeout(() => { if (run === from) passOn(p); }, wait); return; }
  const order = p.totals.map((cm, k) => ({ cm, k })).sort((a, b) => a.cm - b.cm), worst = order.at(-1).cm;
  finishParty(`${SIDES[order[0].k].name} wins!`, 'Total from the edge. Lower is better.', `<div class="num" style="font-size:58px">${Math.round(order[0].cm)}</div><p>cm</p>`,
    order.map((o) => `<div><span>${SIDES[o.k].name[0]}</span><i style="--w:${Math.max(5, (o.cm / worst) * 100).toFixed(0)}%;--c:${SIDES[o.k].color}"></i><span>${Math.round(o.cm)} cm</span></div>`), () => startPass(p.n));
}

/* ---------- Nest: bank it or risk it ---------- */

function showBank() {
  const on = run.style === 'nest' && run.score > 0 && state === 'ready' && document.body.dataset.screen === 'play';
  if (on !== $('bank').classList.contains('on')) { $('bank').classList.toggle('on', on); if (on) $('bank').textContent = `Bank ${run.score} corn`; }
}
$('bank').addEventListener('click', () => {
  if (state !== 'ready' || run.style !== 'nest' || !run.score) return;
  run.banked = true;
  verdict = 'safe';
  sound.grab(true);
  buzz('win');
  fx.confetti(bird.root.position.x, bird.root.position.y, 0, 34);
  endRun();
});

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
  const bg = ['#8fdcff', '#ffd98a', '#ffb3cd', '#c3f0a8', '#ffe07a', '#d9c4ff', '#ffc9d9', '#a8efe6', '#ffc09a', '#ffe3c2', '#bfe89a'];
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
      if (store.owned.includes(info.id)) { setBird(info.id); if (info.track) sound.skank(); else if (info.chef) sound.sizzle(); else sound.cluck(1.2); goHome(); return; }
      if (store.corn < info.at) { cantAfford(info.at); return; }
      if (!btn.dataset.sure) { for (const o of list.children) delete o.dataset.sure; btn.dataset.sure = 1; sound.tap(); fillShop(); return; }
      delete btn.dataset.sure;
      store.corn -= info.at;
      store.owned.push(info.id);
      setBird(info.id);
      sound.unlock();
      if (info.track) sound.skank(0.5);
      if (info.chef) sound.sizzle(0.5);
      buzz('win');
      fillShop();
      toast(`${info.name} is yours`);
    };
    list.append(btn);
  });
  fillShop();
  screen('flock');
  $('f-scroll').scrollTop = 0; // only works once it is showing
}

/* ---------- per-frame ---------- */

function poseBird(dt, pose) {
  const onPlank = Math.max(0, (birdS - cur.ledge.cliff) / Math.max(0.1, cur.ledge.edge - cur.ledge.cliff));
  const sag = onPlank > 0 && onPlank <= 1 ? cur.bounce * onPlank * onPlank : 0;
  const L = cur.ledge;
  const step = L.net != null && !flying && !airY && birdS <= L.net + 1e-6 ? PAD_HEIGHT * smooth(clamp01((birdS - L.net + 0.6) / 0.5)) : 0;
  // Toes sit exactly at birdS, so what you see is what is measured. Somersaults turn about the middle.
  const mid = 0.55 * grow;
  const gap = L.gap && birdS > L.gap.a && birdS < L.gap.b ? Math.sin((Math.PI * (birdS - L.gap.a)) / (L.gap.b - L.gap.a)) * 0.32 : 0; // a hop over the hole
  bird.root.position.set(wx(birdS) - 0.2 * grow + Math.sin(flip) * mid, cur.y + cur.height(birdS) - (L.seesaw ? 0 : sag) + airY + step + gap + mid * (1 - Math.cos(flip)), 0);
  if (loopA) { // feet on the inside of the track
    const c = Math.cos(loopA), s = Math.sin(loopA);
    bird.root.position.set(wx(L.loop.at) + LOOP_R * s - 0.2 * grow * c, cur.y + LOOP_R * (1 - c) - 0.2 * grow * s, 0);
    bird.root.rotation.z = loopA;
  } else if (flip) bird.root.rotation.z = flip;
  else if (L.seesaw && birdS > L.cliff) bird.root.rotation.z = damp(bird.root.rotation.z, cur.tip, 20, dt);
  else if (birdS < cur.ledge.cliff) bird.root.rotation.z = damp(bird.root.rotation.z, Math.atan(slopeAt(cur.ledge, birdS)), 20, dt);
  else bird.root.rotation.z = damp(bird.root.rotation.z, 0, 20, dt);
  bird.update(dt, time, pose, speed);
}

function step(dt, now, gap) {
  const L = cur.ledge;
  clock += dt;
  slow = 1;
  if (duo) { birdS = duo.step(dt, now, time); cur.bounce = damp(cur.bounce, birdS > L.cliff ? 0.14 : 0, 8, dt); return; }
  if (replay) rollReplay(dt);
  const teach = !run.alone && state === 'run' && !calm.matches && (L.loop ? loopA > 0 && (store.loops ?? 0) < SLAM_LESSONS : flying && L.net != null && store.slams < SLAM_LESSONS);
  if (teach) { // learning the net or the loop: hang in the air, longer still while it is time to let go
    slow = onTarget || band ? 0.38 : 0.62;
    holdStart += dt * 1000 * (1 - slow);
    plankFrom += dt * 1000 * (1 - slow);
  }
  if (state === 'run' && gap > 100) { holdStart += gap - 40; plankFrom += gap - 40; } // a stutter must not teleport the bird
  if (run.left != null && run.started && !['voyage', 'over'].includes(state) && !(rest && state === 'ready') && !(state === 'hop' && hop.glide)) {
    run.played += dt;
    if (run.frozen > 0) { // the clock is stopped
      const was = Math.ceil(run.frozen);
      run.frozen = Math.max(0, run.frozen - dt);
      if (Math.ceil(run.frozen) !== was) { showScore(); if (run.frozen > 0 && run.frozen <= 2) sound.tick(); }
      if (!run.frozen) { sound.tape(false); toast('The clock’s running again'); }
    } else {
      run.left -= dt;
      const s = Math.ceil(run.left);
      if (s !== lastSecond) { lastSecond = s; showScore(); if (s <= 10 && s > 0) sound.ding(); if (s === 0 && ['run', 'skid', 'lunge'].includes(state)) banner('Last one!', 'go'); }
      if (run.left <= 0 && state === 'ready') { timeUp(); return; }
    }
    burnFuse(dt);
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
  // The capsule goes down with a gulp, fizzes, and then up she goes.
  if (fizz > 0) fizz -= dt / 1.3;
  growV += (((big ? (fizz > 0.82 ? 0.72 : MEGA) : 1) - grow) * 190 - growV * (fizz > 0 ? 8 : 13)) * dt;
  grow += growV * dt;
  bird.grow(grow);
  if (fizz > 0) {
    const w = calm.matches ? 0 : Math.sin(time * 27) * 0.1 * fizz, q = bird.root.scale, b = bird.root.position;
    q.set(q.x * (1 + w), q.y * (1 - w), q.z * (1 + w));
    if (Math.random() < dt * 45) fx.trail(b.x + 0.2, b.y + 1.1 * grow, 0, Math.random() < 0.5 ? '#ffffff' : '#ff8a90', 0.09, 0.6, 0.35);
  }
  if (L.wind && !['over', 'hop', 'voyage'].includes(state) && Math.random() < dt * 9) fx.gust(bird.root.position.x + 2, cur.y, Math.sign(L.wind));

  if (run.race?.outlast && !run.race.mine && ['ready', 'settle', 'rewind'].includes(state)) { endRun(); return; } // they fell: you win as soon as you're standing
  if (state === 'ready') {
    const onHome = document.body.dataset.screen === 'home';
    poseBird(dt, 'idle');
    bird.root.rotation.y = damp(bird.root.rotation.y, onHome ? -2.3 : 0, 8, dt);
    if (rest) { squash(squish.to(1, dt)); lookAround(dt, now); if (state !== 'ready') return; }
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
    if (rest && ticks > 120) rest = null;
    if (gateTick >= 0 && ticks >= gateTick) { birdS = path.s[gateTick]; bonk(); return; }
    if (replay && ticks >= replay.n) { letGo(holdStart + replay.n / TICKS_PER_MS); return; }
    const n = Math.min(ticks, path.s.length - 1);
    const s = path.s[n];
    speed = path.v[n];
    stepDist += path.arc[n] ? speed * dt * slow : Math.min(1, s - birdS);
    birdS = s;
    const surface = surfaceAt(L, s);
    pickups(s);
    contraptions(s, speed, dt);
    roundLoop(path.arc[n], n);
    flight(path.air[n]);
    aim(n);
    if (loopA) { if (stepDist > 0.75) { stepDist = 0; sound.step(speed, true); } }
    else if (stepDist > (big ? 1.1 : 0.75) && !flying) {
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
    if (clock > 0.12) foxS = Math.min(foxLeash(), Math.max(foxS, chase(s, run.style === 'hard' ? 1.45 : 2, 5, dt)));
    if (store.runs === 0 && run.i < 2 && run.mode === 'endless' && !coached && ticks >= L.safeTicks[0] - 24) {
      coached = true; // shown early: people take about a quarter of a second to react
      banner('Let go!', 'go');
    }
    if (s > L.edge + (flying && L.net != null ? 1.3 : 0)) beginFall(speed, 'held');
  } else if (state === 'skid') {
    const v = skid.v[Math.min(skid.v.length - 1, Math.floor(skidAt))];
    const near = Math.min(Math.abs(stop - L.edge), Math.abs(stop - L.cliff), L.gap ? Math.abs(stop - L.gap.a) : 9, L.gap ? Math.abs(stop - L.gap.b) : 9);
    const left = Math.min(stop, L.edge) - birdS;
    const flapping = skid.flap && skidAt < skid.flap;
    // With a feather in hand, a stop anywhere near the start of the plank is a decision, so give it time.
    const choice = run.feathers > 0 && !flapping && !flying && Math.abs(stop - L.cliff) < FLAP_REACH && stop - birdS < 0.9;
    if (choice && store.flaps < 3 && verdict === 'short' && !flapHint) { flapHint = true; banner('Tap!', 'tap', 'to flap further'); }
    if (!replay && !flapping && !flying && !loopA && ((near < 0.4 && left < 0.6 && v < 3.6) || choice)) {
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
    contraptions(birdS, speed, dt * slow);
    if (L.loop && !flapping) {
      roundLoop(skid.arc[n], n);
      if (loopA) { // still going round
        screech(Math.max(0, speed));
        fx.trail(bird.root.position.x, bird.root.position.y, 0, '#ffffff', 0.09, 0.3, 0.15);
        poseBird(dt, speed > 0 ? 'skid' : 'panic');
        foxPose = 'run';
        foxS = Math.min(foxLeash(), chase(birdS, 1.7, 4, dt));
        return;
      }
    }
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
    const hanging = L.elastic && birdS > L.edge; // out over nothing, on the end of the band
    const rub = hanging ? 0 : Math.abs(speed - beltAt(L, birdS)); // how fast your feet slide over the ground, which may be moving too
    const unmarked = hanging || beltAt(L, birdS) || L.seesaw && birdS > L.cliff || L.gap && birdS > L.gap.a && birdS < L.gap.b; // moving ground, or none
    stepDist = unmarked ? 0 : stepDist + speed * dt * slow;
    if (stepDist > 0.12 && speed > 0.25) {
      const ink = birdS > L.cliff ? '#7d4c24' : { water: '#d7f0ff', ice: '#ffffff', mud: '#4a2813', grass: cur.biome.lip }[surface];
      fx.mark(wx(birdS) - 0.1, cur.y + cur.height(birdS), stepDist * 1.3, Math.atan(slopeAt(L, birdS)), ink, birdS > L.cliff);
      stepDist = 0;
    }
    screech(rub, surface);
    if (surface === 'water' && speed > 0.6 && Math.random() < dt * 50 * slow) fx.splash(wx(birdS), cur.y, speed);
    else if (rub > 0.6 && Math.random() < dt * 60 * slow) {
      const c = birdS > L.cliff ? '#d9a368' : surface === 'ice' ? '#e8fbff' : surface === 'mud' ? '#7a4727' : cur.biome.top[0];
      if (!(replay?.close > 0.3)) fx.skid(wx(birdS), cur.y + cur.height(birdS), c, speed); // nothing in front of the toes
    }
    poseBird(dt, hanging || speed < 0 ? 'panic' : rub < 0.4 && beltAt(L, birdS) ? 'teeter' : 'skid');
    if (speed < 0 && L.seesaw && !flapHint) { flapHint = true; sound.tip(); pop('Whoa!', '', 'bad'); }
    bird.root.rotation.y = spin;
    foxPose = 'run';
    foxS = Math.min(foxLeash(), chase(birdS, 1.7, 4, dt * slow));
    const over = lip();
    if (hanging && verdict === 'fall') { // too far for it to hold you
      if (n < skid.top - 6) return;
      cur.gear.elastic.snap();
      sound.snap();
      fall = { over: (stop - over) * CM_PER_UNIT };
      beginFall(0.4, 'snap');
      return;
    }
    if (birdS > over && stop - over > 0.16 && verdict === 'fall') { screech(0); fall = { over: (stop - over) * CM_PER_UNIT }; beginFall(speed); return; }
    if (n >= skid.s.length - 1 || (birdS > over && verdict === 'fall' && !L.elastic)) {
      screech(0);
      if (verdict === 'fall') { // so close: teeter first, then go
        birdS = over;
        flip = 0;
        if (lesson('A bit too far! Let go when the ring turns gold')) return;
        fall = { over: (stop - over) * CM_PER_UNIT };
        sound.gasp();
        go('totter');
      } else if (verdict === 'short' && L.net != null && !skid.slam) {
        // Let go too soon. The first time, show them how it works and let them try again.
        const onPad = stop >= L.net - 1e-6;
        if (onPad) { cur.spring(); sound.flop(); pop('Flop!', '', 'bad'); }
        if (!store.slams && run.mode !== 'daily' && run.lessons < 3) { run.lessons++; toast('Keep holding until the net throws you'); go('rewind'); } else if (napping()) stirs(); else { caught('short'); run.cause = 'flop'; }
      } else if (verdict === 'short' && run.alone) {
        if (replay) endReplay(); else missed('short');
      } else if (verdict === 'short') {
        // What stopped you, if it wasn't your own feet.
        const by = L.crates && stop === L.crates.at ? 'crates' : L.belt?.v < 0 && stop === L.belt.a ? 'belt' : L.loop && stop <= L.loop.at ? 'loop' : L.seesaw && stop > L.cliff - 1e-5 ? 'seesaw' : '';
        if (by === 'crates') { cur.gear.crates.smash(0); sound.bonk(); buzz('heavy'); pop('Too slow!', '', 'bad'); }
        if (by === 'loop' && lesson('')) return;
        if (by && !napping()) { caught('short'); run.cause = by; }
        else if (run.i === 0 && run.mode !== 'daily') { toast('Hold a bit longer. Reach the plank'); sound.cluck(0.8); go('rewind'); } else if (napping()) stirs(); else caught('short');
      } else {
        run.grabbed = verdict === 'safe' && grabBait();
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
  } else if (state === 'jet') {
    fly(dt);
    return;
  } else if (state === 'settle') {
    speed = 0;
    bird.root.rotation.y = damp(bird.root.rotation.y, Math.round(bird.root.rotation.y / 6.2832) * 6.2832, 12, dt);
    poseBird(dt, replay || verdict === 'perfect' ? 'teeter' : lunge?.shut ? 'panic' : 'cheer');
    if (lunge?.shut) foxPose = 'brake'; // a mouthful of plank, or of tail
    else { foxPose = clock < 0.18 ? 'brake' : 'sulk'; foxS = damp(foxS, foxLeash(), 7, dt); }
    if (replay) { if (clock > 2.1) endReplay(); } else if (clock > settled) { if (run.alone) afterClose(); else startHop(); }
  } else if (state === 'hop' && hop.glide) glide(dt, now);
  else if (state === 'hop' || state === 'drop') {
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
      if (hop.trick && k >= m.userData.k - 0.03) {
        const q = treats.indexOf(m), shower = treats[3].visible || q > 2;
        m.visible = false;
        earn(1);
        if (shower) { sound.pop(q); fx.puff(m.position.x, m.position.y, m.position.z, 3, '#fffdf2', 0.6); } else sound.corn(3 + q * 2);
        fx.confetti(m.position.x, m.position.y - 0.3, 0, 3);
      }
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
    if (L.seesaw) { // it could still go either way
      birdS = L.edge + (clock > 0.55 ? 0.02 : -0.1 * Math.abs(Math.sin(clock * 11)));
      if (clock > 0.8) { speed = 0.9; sound.tip(); go('midair'); }
      return;
    }
    bird.root.rotation.z = -(clamp01((clock - 0.45) / 0.35) ** 2) * 1.1;
    if (clock > 0.8) { speed = 0.9; go('falling'); startDrop(); }
  } else if (state === 'midair') {
    if (L.seesaw && birdS < cur.end) { // past the middle: it tips, and down you go
      if (!fall?.over) fall = { over: Math.max(0.1, (birdS - L.edge) * CM_PER_UNIT) };
      speed += 8 * dt * clamp01(clock / 0.35);
      birdS += speed * dt;
      poseBird(dt, 'panic');
      foxPose = 'brake';
      foxS = damp(foxS, foxLeash(), 6, dt);
      tapPrompt();
      if (birdS >= cur.end) { go('falling'); startDrop(); fall.vy = -1; }
      return;
    }
    // The Wile E. Coyote beat: hang, look at the camera, realise.
    birdS += speed * dt * Math.max(0, 1 - clock / 0.28);
    if (!fall?.over) fall = { over: Math.max(0.1, (birdS - lip()) * CM_PER_UNIT) };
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
    if (clock > (run.alone && !replay ? 0.75 : 1.35)) fail();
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
      birdS = stop = footing();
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
  cur.gear.chicks?.follow(birdS, { run: 'run', skid: 'run', settle: 'home', lunge: 'home' }[state] ?? (['hop', 'jet', 'voyage'].includes(state) ? 'away' : 'wait'));
  for (const o of old) o.l.gear.chicks?.follow(null, 'away');
  const loaded = ['run', 'skid', 'settle', 'totter'].includes(state) && birdS > L.cliff && birdS <= L.edge + 0.05;
  cur.bounce = damp(cur.bounce, loaded ? 0.16 : 0, loaded ? 10 : 6, dt);
}

/** Rush: the fuse on this ledge burns while you stand and while you run, and stops the moment you let go. */
function burnFuse(dt) {
  const f = run.fuse, box = $('fuse');
  const on = !!f && !f.out && !f.beat && ['ready', 'run'].includes(state) && !(rest && !rest.seen);
  box.classList.toggle('on', !!f && !f.out);
  if (!f || f.out) return;
  box.classList.toggle('held', f.beat);
  box.firstChild.style.width = `${(100 * f.left) / FUSE.secs}%`;
  if (!on) return;
  if (!f.lit) { f.lit = true; sound.spark(); showScore(); if (!store.seen.fuse) { store.seen.fuse = true; banner('Lit fuse!', 'intro', `Let go before it burns down: +${FUSE.gives} s`); } }
  f.left -= dt;
  const L = cur.ledge;
  if (!calm.matches && Math.random() < dt * 40) fx.trail(wx(lerp(L.cliff, L.edge, f.left / FUSE.secs)), cur.y + 0.12, 0.85, Math.random() < 0.5 ? '#ffd23a' : '#ff7a1a', 0.06, 0.4, 0.5);
  if (f.left > 0) return;
  f.out = true;
  box.classList.remove('on');
  sound.fizzle();
  toast('Fizzled');
  showScore();
}

/** The fox keeps `d` behind you. It has to go through a portal too, so it is never seen over the hole. */
function chase(s, d, rate, dt) {
  const p = cur.ledge.portal, to = along(cur.ledge, s, -d), x = damp(foxS, to, rate, dt);
  return p && x > p.a && x < p.b ? (to >= p.b ? p.b : p.a) : x;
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
  hop = { x0: b.x, y0: b.y, x1: wx(footing()) - 0.2 * grow, y1: cur.y + cur.height(footing()), rz: bird.root.rotation.z };
  go('rescue');
}

function updateFox(dt) {
  if (state === 'voyage') return; // it is hanging off the back
  if (state === 'jet' && !tumble) { fox.update(dt, time, 'sulk'); return; } // left standing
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
      fox.root.position.set(lerp(foxJump.x0, foxJump.x1, k), lerp(foxJump.y0, foxJump.y1, k) + Math.sin(k * Math.PI) * 2.1, lerp(foxJump.z0 ?? 0, 0, k));
      if (foxJump.turn) fox.root.quaternion.slerpQuaternions(foxJump.turn, UPRIGHT, smooth(k)); // off a ride: it lets go and rights itself
      fox.update(dt, time, run.i + 1 < run.nap ? 'sleep' : 'leap'); // sleepwalking
      if (k >= 1) {
        foxHome = foxS = foxJump.land ?? -2.4;
        foxFlop = foxJump.flop ?? 0; // it had to stretch for that one
        if (foxFlop) { fx.dust(foxJump.x1, foxJump.y1, 0, 8, '#ffffff', 1.3); sound.flop(); }
        foxJump = null;
        fox.root.rotation.set(0, 0, 0);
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
const VIEW_LOOP = new THREE.Vector3(-7.5, 7.5, 8).normalize(); // more from the side, so you can see right into it
const VIEW_MAKER = new THREE.Vector3(-5.5, 9, 8.5).normalize();
const viewOf = new THREE.Vector3();
const VIEW = VIEW_HOME.clone();
const eye = new THREE.Vector3(); // where the camera is before any shake
// Rides are filmed through springs. Each shot is a set of numbers, and the camera eases from one shot to
// the next with its speed carried over, so it never jumps when a ride starts, changes or ends.
const rig = Object.fromEntries(['ahead', 'z', 'rate', 'lens', 'lift', 'side', 'round', 'up'].map((k) => [k, spring(0)]));
let loose = 0; // 1 on a ride, fading out after it
const swing = { round: 0, up: 0 }; // where the camera means to be: this eases over too, so a big swing gathers speed instead of snatching
const shot = (key, goal, dt) => (loose ? rig[key].to(goal, dt, 5.6 / Math.max(0.12, loose)) : rig[key].set(goal));
function updateCamera(dt) {
  if (replay) { filmCamera(dt); return; }
  const landing = state === 'hop' && hop.glide, filming = state === 'voyage' || landing || !!rest;
  // Framed for the new ledge already on the way down to it.
  const L = (landing || (state === 'voyage' && voyage.u > 0.5)) && next ? next.ledge : cur.ledge;
  if (filming && !loose) { swing.round = rig.round.set(Math.atan2(VIEW.z, VIEW.x)); swing.up = rig.up.set(Math.asin(VIEW.y)); }
  loose = filming ? 1 : loose > 0.03 ? damp(loose, 0, 5, dt) : 0;
  const edgeX = wx(L.edge);
  const wide = Math.max(1, Math.min(run.alone ? 1.5 : 1.22, L.edge / 13)); // pull back so long ledges fit
  let ahead = 4.3 * wide, z = wide, rate = 6;
  const on = document.body.dataset.screen, s = on === 'courses' || on === 'party' ? 'home' : on;
  const riding = state === 'voyage' ? voyage.view : null; // every ride is filmed its own way
  const looping = s === 'play' && loopA > 0 && ['run', 'skid'].includes(state);
  const from = s === 'maker' ? VIEW_MAKER : s === 'home' || s === 'flock' ? VIEW_HOME : riding ? viewOf.set(...riding.from).normalize() : looping ? VIEW_LOOP : VIEW_PLAY;
  const panel = s === 'maker' ? $('m-panel').offsetHeight / innerHeight : 0; // the course shows in what the panel leaves free
  if (panel) camera.setViewOffset(innerWidth, innerHeight, 0, (panel * innerHeight) / 2, innerWidth, innerHeight); else if (camera.view?.enabled) camera.clearViewOffset();
  if (loose) { // swings round the bird, not through it
    swing.round = damp(swing.round, Math.atan2(from.z, from.x), 8, dt); swing.up = damp(swing.up, Math.asin(from.y), 8, dt);
    const a = shot('round', swing.round, dt), up = shot('up', swing.up, dt);
    VIEW.set(Math.cos(up) * Math.cos(a), Math.sin(up), Math.cos(up) * Math.sin(a));
  } else VIEW.lerp(from, 1 - Math.exp(-(looping ? 5 : 7) * dt)).normalize();
  // A wider lens at speed makes the ride rush past.
  const wideOpen = riding && !calm.matches ? (riding.lens ?? 34 + voyage.speed * 9) + voyage.reveal * 5 : 30;
  const lens = loose ? shot('lens', wideOpen, dt) : damp(fov, wideOpen, 4, dt);
  if (!loose) rig.lens.set(fov);
  if (Math.abs(lens - 30) > 0.01 || fov !== 30) { fov = Math.abs(lens - 30) < 0.02 ? 30 : lens; camera.fov = fov; camera.updateProjectionMatrix(); }
  if (s === 'maker') { ahead = L.edge * 0.56; z = Math.max(1, L.edge / 11) * (0.52 / Math.max(0.2, 1 - panel)); rate = 7; }
  else if (duo) { const v = duo.view; ahead = v.ahead * wide; z = v.z * (v.z === 1 ? wide : 1); }
  else if (s === 'home' || s === 'flock') { ahead = 0.55; z = 0.5; rate = 7; }
  else if (state === 'voyage') {
    rate = 11;
    if (riding) { ahead = riding.ahead; z = riding.z + voyage.reveal * 0.07; } else if (voyage.phase === 'board') { ahead = 2.6; z = 0.9; }
  }
  else if (state === 'run') { const high = flying && L.net != null; ahead = (high ? 3.4 : 4.5) * wide; if (high) z = wide * 1.12; }
  else if (state === 'skid') { ahead = lerp(1.6, 4.2, clamp01(speed / 6)); z = slow < 1 ? 0.55 : 0.86; rate = slow < 1 ? 7 : 5; }
  else if (['settle', 'totter', 'midair', 'rescue'].includes(state)) { ahead = 1.2; z = verdict === 'perfect' || state === 'totter' ? 0.55 : 0.75; }
  else if (state === 'lunge') { ahead = -0.1; z = 0.58; rate = 8; }
  else if (state === 'jet') { ahead = 5; z = wide * 1.12; rate = 10; }
  else if (state === 'hop' && hop.trick) { ahead = 3 * wide; z = wide * 1.14; }
  else if (state === 'ready' && !rest && (foxJump?.flop || foxFlop > 0)) { ahead = 2.7 * wide; z = wide * 1.14; } // watch the fox belly-flop
  else if (state === 'caught') { ahead = 0.4; z = 0.6; }
  else if (state === 'falling') { ahead = 0.6; z = 0.95; }
  else if (state === 'over') { ahead = 0.4; z = 0.85; }
  if (looping) { ahead = 1.5; z = 1; } // the whole loop and the plank
  if (big) z *= 1.15;
  if (calm.matches && s === 'play') z = Math.max(z, 0.85);
  const aimZ = z;
  ahead = shot('ahead', ahead, dt); z = shot('z', z, dt); rate = shot('rate', rate, dt);
  const lift = shot('lift', state === 'voyage' && (riding || voyage.phase === 'board') ? 1 : 0, dt), side = shot('side', riding ? riding.side ?? 0.45 : 0, dt);
  const follow = looping ? wx(L.loop.at) : state === 'falling' ? fall.x : state === 'over' && verdict === 'fall' ? edgeX : duo ? wx(duo.view.x) : bird.root.position.x + 0.2;
  want.set(follow + ahead, 0, 0);
  if (state === 'run') want.x = Math.min(want.x, edgeX + 1.8);
  want.y = cur.y + 0.55 + (state === 'falling' ? -Math.min(3, clock * 4) : 0) + (state === 'over' ? -1.6 : 0) + (s === 'home' ? 0.35 : 0);
  if (flying) want.y += airY * 0.4;
  if (looping) want.y += 0.6;
  if (state === 'jet') want.y = lerp(cur.y, bird.root.position.y, 0.45) + 0.55;
  if (loose) want.y = lerp(want.y + (filming && L !== cur.ledge ? next.y - cur.y : 0), bird.root.position.y + 1, lift); // from the ground's height to the bird's, and back
  if (state === 'hop' && !landing) want.set(lerp(hop.x0, hop.x1, hop.k) + ahead, lerp(gone.length ? next.y : cur.y, next?.y ?? cur.y, hop.k) + 0.55 + (hop.trick ? Math.sin(hop.k * Math.PI) * 1.1 : 0), 0);
  want.z = bird.root.position.z * side;
  focus.z = damp(focus.z, want.z, 5, dt);
  focus.x = damp(focus.x, want.x, rate + (state === 'run' ? 3 : 0), dt);
  focus.y = damp(focus.y, want.y, loose ? 8 : 5, dt);
  zoom = damp(zoom, z, rate, dt);
  viewStill = !gone.some((g) => g.t > 2.4) && Math.abs(zoom - aimZ) < 0.03 && focus.distanceTo(want) < 0.4 && VIEW.angleTo(from) < 0.04;
  // Wide windows see less of the lane vertically, so pull back a little.
  const dist = 24.5 * zoom * (camera.aspect > 1 ? 0.9 : Math.max(1, 0.5 / camera.aspect));
  camera.position.copy(focus).addScaledVector(VIEW, dist);
  eye.copy(camera.position);
  shake = damp(shake, 0, 9, dt);
  if (!calm.matches && shake > 0.002) {
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake;
  }
  camera.lookAt(focus);
  sun.position.set(focus.x - 6, focus.y + 15, focus.z - 5);
  sun.target.position.copy(focus);
}

const SLOWED = new Set(['ready', 'run', 'skid', 'lunge', 'rewind']); // slow motion only stretches the part where you decide
/** Lights out: once you are on your way you only see what is around you. Letting go brings them back. */
const darkness = $('dark');
let wasDark = 0;
function dimLights(dt) {
  const off = cur.ledge.dark && state === 'run' && birdS - startS > (run.style === 'hard' ? 2.4 : 1);
  if (off && !darkness.dataset.on) { darkness.dataset.on = 1; sound.clunk(); }
  if (!off) delete darkness.dataset.on;
  dark = damp(dark, off ? 1 : 0, off ? 13 : 7, dt);
  if (dark < 0.01) dark = 0;
  if (!dark && !wasDark) return;
  wasDark = dark;
  _v.copy(bird.root.position); _v.y += 0.5; _v.project(camera);
  darkness.style.transform = `translate(${((_v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((-_v.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px)`;
  darkness.style.opacity = dark.toFixed(3);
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
  if (paused) { renderer.render(scene, camera); return; } // everything holds still
  const dt = Math.min(0.05, Math.max(0, gap / 1000)) * pace;
  if (pace !== 1) { // the clocks that time you slow down with everything else, so your release is still measured exactly
    const lag = Math.min(gap, 50) * (1 - pace);
    plankFrom += lag;
    if (state === 'run') holdStart += lag;
  }
  time += dt;
  watchSpeed(gap);
  step(dt, now, gap);
  pace = replay ? replay.pace : SLOWED.has(state) && lasting('slow') > 0 && run.i >= run.slow.from ? SLOW_PACE : 1;
  updateFox(dt);
  updateCoach();
  cur.rider = birdS > cur.ledge.cliff && ['run', 'skid', 'lunge', 'settle', 'totter', 'midair', 'rescue'].includes(state) ? birdS : null;
  cur.update(dt, time);
  next?.update(dt, time);
  for (const o of old) { o.t -= dt; o.l.update(dt, time); if (o.t <= 0) o.l.dispose(); }
  old = old.filter((o) => o.t > 0);
  floatPrize(cur, dt);
  if (next) floatPrize(next, dt);
  for (const o of old) floatPrize(o.l, dt);
  movePulls(dt);
  moveBone(dt);
  if (cur.painted && !cur.fever && Math.random() < dt * 9) fx.trail(wx(lerp(cur.ledge.gold, cur.ledge.edge, Math.random())), cur.y + 0.25, (Math.random() - 0.5) * 1.6, '#ffe36b', 0.07, 0.6, 0.1);
  if (pace < 1 && !replay && !calm.matches && ['run', 'skid'].includes(state)) fx.trail(bird.root.position.x - 0.35, bird.root.position.y + 0.55, 0, '#bfe6ff', 0.15, 0.55, 0.22);
  if (winged() && ['run', 'skid'].includes(state) && Math.random() < dt * 30) fx.trail(bird.root.position.x - 0.2, bird.root.position.y + 0.5, 0, Math.random() < 0.7 ? '#ffcf1f' : '#fff3b0', 0.09, 0.5, 0.3);
  if (voyage && state !== 'voyage') voyage.update(dt, time, false, null);
  for (const g of gone) { g.t -= dt; if (g.t <= 0) g.v.dispose(); else g.v.update(dt, time, false, fx); }
  gone = gone.filter((g) => g.t > 0);
  target.visible &&= state === 'run';
  updateCamera(dt);
  dimLights(dt);
  if (state !== 'voyage' && !(state === 'hop' && hop.glide)) groundY = damp(groundY, cur.y, 5, dt);
  updateSky(dt, groundY);
  clouds.update(dt, focus.x, groundY);
  sea.update(dt, time, focus.x, focus.z, groundY + SEA_LEVEL);
  stars.update(dt, focus.x, focus.y);
  fx.update(dt * slow);
  tickMusic();
  moveMarks();
  moveBubbles(dt);
  showBank();
  renderer.render(scene, camera);
  if (replay) film(dt);
}

store.owned ??= FLOCK.filter((b) => b.at <= store.corn).map((b) => b.id); // birds used to unlock by themselves
store.did ??= goalsDone(store.goal); // goals used to be counted, not named
setAudio({ sfx: store.sfx, music: store.music });
goHome();
openLink();
// Compile everything up front, so the first cloud bank or fog doesn't stutter.
const warm = new THREE.InstancedMesh(SHAPES.blob, cloudStuff, 1);
warm.add(warmGear());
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
  cloud, friendsUI,
  get replay() { return replay && { ...replay, photo: null }; },
  get duo() { return duo; },
  get clip() { return filmBlob && { size: filmBlob.size, type: filmBlob.type }; },
  get marks() { return marks.map((m) => m.cm); },
  get bird() { return bird.id; },
  get room() { return room; },
  get plan() { return duoPlan; },
  openOnline,
  playCourse, startDuo, startPass, build, courses: COURSES, courseHash,
  get state() { return state; },
  get run() { return run; },
  get ledge() { return cur?.ledge; },
  get holdStart() { return holdStart; },
  get plankFrom() { return plankFrom; },
  get stop() { return stop; },
  get at() { return birdS; },
  get band() { return band; },
  get big() { return big; },
  get start() { return startS; },
  /** Is a working barrier next, so holding before you land would be a mistake? */
  get barrierNext() { return !!next?.ledge.gate && (run.style !== 'hard' || !!hop?.trick); },
  get lunge() { return lunge && { t: lunge.t, hint: lunge.hint, shut: lunge.shut, clock }; },
  get onTarget() { return onTarget; },
  get flying() { return flying; },
  get fever() { return !!cur?.fever; },
  get bonks() { return bonks; },
  /** Test helper: where the bird and the camera are on this frame, and at what time. */
  get film() { const b = bird.root.position; return { t: time, state, phase: voyage?.phase ?? '', u: voyage?.u ?? 0, bird: [b.x, b.y, b.z], eye: eye.toArray(), focus: focus.toArray(), fov, turn: bird.root.quaternion.toArray() }; },
  get voyage() { return voyage && { kind: voyage.kind, phase: voyage.phase, u: voyage.u, got: voyage.got, want: voyage.want(), hazards: voyage.hazards }; },
  /** Test helper: can you see this point? */
  sees(x, y, z) { return !this.hides(x, y, z); },
  /** Test helper: what hides this point: the edge of the screen, the clouds, an island or a ride that is leaving? Null if you can see it. */
  hides(x, y, z) {
    const at = new THREE.Vector3(x, y, z), on = at.clone().project(camera);
    if (Math.abs(on.x) > 1 || Math.abs(on.y) > 1 || on.z > 1) return 'edge';
    const way = at.sub(camera.position), ray = new THREE.Raycaster(camera.position, way.clone().normalize(), 0.1, way.length() - 0.8);
    const inTheWay = [voyage, ...gone.map((g) => g.v)].filter(Boolean).flatMap((v) => [...v.scenery, ...(v.wall.bank.visible ? [v.wall.bank] : []), ...(v === voyage || !v.root.visible ? [] : [v.root])]);
    for (const m of inTheWay) if (m.isInstancedMesh) m.boundingSphere = null; // it has moved since
    const hit = ray.intersectObjects(inTheWay, true)[0]?.object;
    return !hit ? null : hit === voyage?.wall.bank ? 'cloud' : voyage?.scenery.includes(hit) ? 'island' : 'ride';
  },
  /** Test helper: the start and the end of the plank you are running for. */
  get plank() { const L = cur.ledge; return [[wx(L.cliff) + 0.1, cur.y, 0], [wx(L.edge) - 0.1, cur.y, 0]]; },
  /** Is this the quiet moment after a ride, before anything can get you? */
  get looking() { return rest && { seen: rest.seen, t: rest.t }; },
  get foxAt() { return { s: foxS, pose: foxPose, jumping: !!foxJump }; },
  get away() { return away(); },
  get bait() { return !!cur?.trap && !cur.trap.taken; },
  get prize() { return cur?.prize?.kind ?? null; },
  get nextPrize() { return next?.prize?.kind ?? null; },
  get prizeX() { return cur?.prize?.x; },
  get painted() { return !!cur?.painted; },
  get pace() { return pace; },
  /** Milliseconds you have been holding, by the ledge's own clock. */
  get elapsed() { return bent(performance.now()) - holdStart; },
  /** The real moment at which tick n of this run comes round, slow motion and all. */
  when: (n) => last + (holdStart + n / TICKS_PER_MS - last) / (pace * slow),
  /** Test helper: how much of the gold tip, the plank's edge and the bird you can see from here, 0 to 1. */
  get sight() {
    const L = cur.ledge, hung = new Set([...cur.extras.map((e) => e.root), ...pulls.map((p) => p.mesh)]), eye = camera.position, ray = new THREE.Raycaster(), solid = [];
    cur.group.traverse((o) => { for (let p = o; p; p = p.parent) if (hung.has(p)) return; if (o.isMesh && o !== cur.plank && !(o.material.transparent && o.material.opacity < 0.5)) { if (o.isInstancedMesh) o.boundingSphere = null; solid.push(o); } });
    camera.updateMatrixWorld(); cur.group.updateMatrixWorld(true);
    const seen = (pts) => pts.filter((p) => {
      const way = p.clone().sub(eye), far = way.length();
      ray.set(eye, way.normalize()); ray.far = far - 0.12;
      const v = p.clone().project(camera);
      return Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && !ray.intersectObjects(solid, false).length;
    }).length / pts.length;
    const across = (s) => [-0.8, -0.4, 0, 0.4, 0.8].map((z) => new THREE.Vector3(wx(s), cur.y + cur.height(s) + 0.03, z));
    const b = bird.root.position, tall = Math.cos(loopA);
    return { tip: seen(across((L.gold + L.edge) / 2)), edge: seen(across(L.edge - 0.04)), plank: seen([0.1, 0.35].flatMap((d) => across(L.cliff + d))), bird: seen([0.35, 0.6, 0.85].flatMap((h) => [-0.12, 0.12].map((z) => new THREE.Vector3(b.x - Math.sin(loopA) * h, b.y + h * tall, z)))) };
  },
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
  /** Test helper: start an endless run at ledge i. No prizes turn up unless you ask: `prize` puts that one here, `seeded` lets them come as they would. */
  warp(i, seed = 'warp', extra = {}, features = null) {
    beginRun('endless', { seed, style: extra.style });
    clearLedges();
    Object.assign(run, { i, plain: !extra.seeded }, extra);
    bird.tail(!run.bald);
    cur = buildLedge(features ? makeLedge(seed, i, { features }) : ledgeFor(i), run.seed);
    cur.place(0, 0);
    if (extra.bait !== false) setBait(cur, extra.bait);
    if (extra.painted) cur.paint();
    setPrize(cur, extra.prize);
    scene.add(cur.group);
    addNext();
    setBiome(cur.biome, true);
    prepareLedge();
    screen('play');
    showScore();
    introduce();
  },
};
