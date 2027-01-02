import { VERSION } from './config.js';
// Cluck Stop: the game loop, rules, camera and screens.
import { THREE, Builder, SHAPES, makeBackdrop, makeSea, makeStars, setSky, bloomSky, updateSky, setResolution } from './gfx.js';
import { spring } from './motion.js';
import { runPath, skidPath, flapPath, stopPoint, ticksToReach, flightHeight, setPlank, judge, edgeCm, isZero, surfaceAt, slopeAt, gateDrop, gateHit, CM_PER_UNIT, TICKS_PER_MS, FLAP_REACH, AIR_TICKS, PAD_HEIGHT, GATE_REACH, springHeight, beltAt, along, LOOP_R, airOf } from './physics.js';
import { makeLedge, dailyLedge, todayKey, dailyNumber, DAILY_LEDGES, debutsFor } from './levels.js';
import { buildLedge, biomeFor, makeClouds, cornShape, BACK, GAP, WORLD, BIOMES } from './world.js';
import { warmGear } from './gear.js';
import { makeVoyage, rideFor, rideSeed, cloudStuff, CORN, RIDES, CUES } from './voyage.js';
import { makeBird, makeFox, FLOCK, birdById } from './birds.js';
import { makePrize, makeTrap, makePack } from './prizes.js';
import { makeFx } from './fx.js';
import { MODES, RUSH, NEST, nestExtra, leapFor, nextGoal, goalsDone, grace, biteReach, dodgeTime, trickFor, PAY, POWERS, DOUBLE_JUMPS, NAP, AWAY, lateBy, MAX_FEATHERS, BAIT, hasBait, PRIZES, prizeFor, SLOW_PACE, SHOWER, START_JET, rushGold, RUSH_PRIZES, rushPrizeFor, hasFuse, FUSE, landCorn, oldPoints, nestCorn, trickCorn } from './rules.js';
import { sound, softly, screech, initAudio, wakeAudio, sleepAudio, setAudio, setHeat, setPace, setTune, tickMusic, duck, hushFor, playBytes, micHush } from './audio.js';
import { store, save } from './store.js';
import { isEmote, mine, addMine, dropMine, openPicker, closePicker } from './emotes.js';
import { unitOf, scoreText, keepRun } from './dares.js';
import { parseDare, dareHash, gameUrl, shareText, saveFile, buzz } from './share.js';
import { COURSES, courseLedge, courseHash, parseCourse, courseKey, starsFor, STARS, needsTricks, needsJumps } from './courses.js';
import { fillCourses, openMaker, keepCourse, markCourse, courseStars, showNext } from './menus.js';
import { runSeed, PIECES } from './pieces.js'; // set pieces: fresh Hard seeds only
import { STUNT_TIPS, dealLine } from './blend.js'; // the Hard blend: Crazy bursts, Chaos finales, stunts
import { hangY } from './stuntgear.js';
import { ZIP } from './physics.js';
import { CANNON, ROPE, THROWN, THROW_TICKS, thrownLeft, autoToss, tossHeight, ropeY, ropeAt } from './physics.js'; // tricks (w seeds)
import { FAN, FLIPPER, bounceLeft, fanY, flipY, bounceY, onCushion } from './physics.js'; // jumps (v seeds)
import { makeDuo, makeFlag, laneZ, SIDES, DUO_FLOORS, DUO_WINS, floorName, floorColors, isDecider, floorCards, firstFloor, duoLedge as duoLedgeOf, roundLine, championOf, knownFloor, MATCH_LENGTHS, FLOOR_MIXES, MAX_PLAYERS } from './duo.js';
import { setupOf, bindSetup, describe, podiumHtml, lobbyHtml } from './lobby.js';
import { gameOf, knownKo, koStandings, lastStanding, stampedeChampion, stampedeStandings, knownHearts, AIR_TIPS, AIRBORNE, HEARTS, HERD_WORLD } from './duo.js';
import { blurb, summary, turnsPicks } from './lobby.js';
import { botPlan, dealBot, botNext, bandTempo, BAND, tempoOf } from './pack.js'; // computer birds dealt a ledge at a time, with the rubber band
import { makeLocalRoom, rivalsOf, recordRivals, rivalLine, banter } from './local.js'; // the online games against the computer, offline
import { standings } from './duo.js';
import { botRun, botAt, freshBird, rankPack, packWinner, packWinners, leaderOf, toWin, readBird, causeOf, CAUSES, paceFor, packGameOf, isPackGame, GAMES as PACK_GAMES, passes, recapPack, ledgePrint } from './pack.js';
import { makeGhosts, HOWS } from './ghosts.js';
import { makeRoom, warmUp, readCode, parseJoin, joinHash } from './net.js';
import { makeTalk, readMark, makeMarks } from './voice.js';
import { makeSpectator, makeSpecBar, firstTarget, stepTarget, watchable, watchersOf, readWatch, makeLag, makeClock, feedRate, DELAY } from './spectate.js'; // watching the rest once you're out
import { PHRASES, phraseOf, readPhrase, makeChatLog, GAP_MS as SAY_GAP } from './phrases.js'; // quick phrases and the room's chat log
import { makeRng, hashString } from './rng.js';
import { makeCloud, cleanName, parseFriend, isOnline, beats, jumpBests } from './cloud.js';
import { makeFriends } from './friends.js';
import { makeReel, wakeCamera } from './reel.js';
import { tickTwists, lockTwists, resetTwists, landCart, rollCart, lockBridge, twistFor, noPrize, TWIST_INTRO, twistCoach, LESSONS as TWIST_LESSONS, DOUBLE_CORN, EGG_CORN, dareCm, TWISTS } from './twists.js';
import { makeTwistSign } from './twistgear.js';
import { makeFinish, verdictOf, chase as chaseMark, fmtGap, stampsFor } from './finish.js';
import { makeBest, paintCard, placeOf } from './highlight.js';
import { POWERUPS, powerFor, orbAt, powerWorks, eyeWindow, eyeCue, eyeSlowAt, EYE_SLOW, anchorSkid, anchorTap, bumpSkid, twinSpot, twinJudge, inTwin, hatchFor, powerSeed, plainSeed, doubleSeed, pw3Seed, MAX_DOUBLE, countJump, doubledNote, sockCatch, sockSkid, SOCK_REACH, grippy, rainCorn } from './powerups.js'; // power-ups: bubbles on the run-up
import { whyNot as bagWhy, take as bagTake, carried as bagCarried, buy as bagBuy, giveBack as bagGiveBack, count as bagCount, MAX_BAG, momentOf, forMoment, quickSay } from './bag.js'; // your pocket: shop power-ups you fire when you like
import { EGG_TAP, eggPair, eggPhase, eggMercy } from './eggtap.js'; // the Golden egg by double tap
import { makeOrb, makeEyeStrip, makeSockPad, makeRail, makeTwinPatch, makeAnchor, makePowerItem } from './prizes.js';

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
let zeroT = 0; // ZERO: the camera's close-up on the toes, counting down
const ZERO_PAY = 25; // corn for a ZERO on a run (doubled on Hard, as all corn is)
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
let bumped = false, hayed = false; // the barrel, and bursting the haystack
let loopA = 0; // angle round a loop
let band = ''; // where letting go on the loop would put you: '', 'safe' or 'gold'
let beltHum = 0;
let stretched = false, recoiled = false; // the rubber band
let dark = 0; // how far the lights have gone down
let thudded = false, bubbled = false; // stopped against a raised drawbridge; gone into a slow-mo bubble

/** A fresh set of ledges, picked so the first ride is one you've been on least, and the early ledges show you something new. */
function newSeed(lead, powers = true, double = powers, pw3 = double, rides = true) {
  const times = (s) => store.rode[rideFor(s, WORLD)] ?? 0;
  const news = (s) => Object.entries(debutsFor(s)).filter(([at, f]) => at < 16 && !store.seen[f]).length;
  let best = null;
  for (let k = 0; k < 30; k++) {
    const s = (powers ? (pw3 && double ? pw3Seed : double ? doubleSeed : powerSeed) : plainSeed)((rides ? rideSeed : String)(runSeed(Math.random, lead))); // rides: the raft, bubble and pogo stick too (voyage.js isRideSeed), marked before the power-ups mark theirs; // marked, so only these deal the Hard blend. Older seeds build what they always did. Power seeds deal power-ups
    if (best === null || times(s) < times(best) || (times(s) === times(best) && news(s) > news(best))) best = s;
    if (k > 9 && !times(best)) break;
  }
  return best;
}
const ledgeFor = (i) => (run.course ? courseLedge(run.course) : run.mode === 'duo' ? duoLedge() : run.style === 'nest' ? makeLedge(run.seed, i, { level: Math.floor(i * NEST) }) : run.mode === 'daily' ? dailyLedge(run.key, i) : makeLedge(run.seed, i, ledgeOpts(run.style, run.mix)));
/** How a run's ledges are built: its style (easy, hard or rush), and online the floors picked for the room (mix). */
const ledgeOpts = (style, mix = null) => ({ ...(['easy', 'hard', 'rush'].includes(style) ? { style } : {}), ...(mix ? { mix } : {}) });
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
  setOrb(next);
  setTwist(next);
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
  dropBest(); // a best slide still playing from the last end card
  wakeAudio(); duck(1); // every run starts with the sound on and at full level, whatever the last one left behind
  specEnd(); // no more watching
  duo?.dispose();
  duo = null;
  finish.clear();
  finRivals = null;
  take = replay = null;
  if (bird.id !== store.bird) wear(store.bird);
  clearLedges();
  $('bank').className = 'btn hot';
  $('fuse').className = $('gain').className = '';
  document.body.classList.remove('packing');
  $('banner').style.color = '';
  document.body.dataset.style = '';
  document.body.dataset.play = mode;
  const style = mode === 'daily' ? 'daily' : opts.style ?? store.mode;
  run = { mode, style, seed: opts.seed ?? newSeed(), key: opts.key, target: opts.target ?? null, left: style === 'rush' ? RUSH.seconds : null, started: false,
    cleared: 0, bestCombo: 0, dodges: 0, chicks: 0, strikes: 0, corn: 0, rides: 0, slams: 0, fevers: 0, purse: 0, winged: 0, overboards: 0, baits: 0, prizes: 0, jets: 0, paint: 0, popcorn: 0, jet: 0, slow: null, bone: null, plain: false, away: 0, lead: false, met: [], bald: false, lessons: 0, record: false, i: 0, score: 0, combo: 0, golds: 0, fever: 0, feathers: 0, closest: null, photo: null, results: [], perfects: 0, cause: '',
    frozen: 0, double: 0, fuse: null, freezes: 0, fuses: 0, played: 0, gained: 0, // Rush: seconds of freeze left, golds of double time left, the lit fuse
    nest: 0, points: 0, unit: opts.unit ?? 'jumps', mix: opts.mix ?? null, cornBy: { gold: 0, trick: 0, snack: 0, bonus: 0, goal: 0 } }; // score is jumps; nest is the Nest's corn; points only for old dares
  slides.reset(run);
  if (['close', 'duo'].includes(mode)) Object.assign(run, { alone: true, course: opts.course ?? null, away: 1, style: 'close', plain: true, mark: opts.mark ?? null, tries: 0, pass: opts.pass ?? null });
  if (mode === 'daily') run.seed = `daily/${run.key}`;
  run.kit = {}; // what you have fired from your pocket this run (bag.js): only ever in your own Endless runs
  run.feathers = 0;
  run.free = style === 'easy' ? 1 : 0; // Easy: one dodge a run without a feather. Hard never gives one
  run.nap = 0;
  run.doubled = run.fired = 0; // jumps that counted twice; power-ups fired from your pocket
  bagHintAt = eggHintAt = 0; // the pocket's hints, once a run
  tapLast = null; // a double tap never spans two runs
  powerStart();
  for (const c of treats) c.visible = false;
  mercy = stale = false;
  rest = null;
  tumble = null;
  jet = null;
  pack.removeFromParent();
  pulls.length = 0;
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
  cur.gear.cannon?.paint(path); // its gauge, for this run-up
  cur.gear.fan?.paint(path); cur.gear.flipper?.paint(path); // jumps: the pole's bands, the flipper's lights
  trickReset();
  smashed = ported = false;
  bumped = hayed = false; // set pieces: the barrel and the haystack
  boosted = loopA = beltHum = 0;
  stretched = recoiled = false;
  cur.gear.chicks?.follow(startS, 'wait');
  resetTwists(L);
  tickTwists(L, 0);
  thudded = bubbled = false;
  band = '';
  if (run.style === 'hard' && L.gate) L.gate.off = !run.lead && !L.gate.keep; // a belt gate set piece keeps its barrier // you only get a barrier when you have the time for one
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
  powerReset();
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
const RIDE_LESSONS = 3, SLAM_LESSONS = 3, // rides are counted one by one: each plays differently
  DODGE_LESSONS = 3, HARD_LESSONS = 3;
function updateCoach() {
  const L = cur.ledge;
  if (state === 'voyage' && voyage && ((store.rode[voyage.kind] ?? 0) < RIDE_LESSONS || voyage.kind === 'phoenix')) coach(...voyage.coach(held));
  else if (trickCoach()) coach(...trickCoach());
  else if (netCoach()) coach(...netCoach());
  else if (state === 'run' && L.net != null && store.slams < SLAM_LESSONS) {
    if (flying && onTarget) coach('', 'Let go now!', 1, 'big');
    else coach(flying ? 'Wait for the gold ring' : 'Keep holding', '', 0, 'down');
  } else if (state === 'run' && L.loop && (store.loops ?? 0) < SLAM_LESSONS && birdS <= L.loop.at) {
    if (band) coach('', 'Let go now!', 1, 'big'); else coach(loopA ? 'Wait for the gold' : 'Keep holding', '', 0, 'down');
  } else if (state === 'ready' && rest && stale) coach('Lift, then hold to run', '', 0, '');
  else if (state === 'hop' && !hop.glide && run.style === 'hard' && store.running < HARD_LESSONS && next && !voyage) coach(held ? 'Keep holding' : 'Hold now to land running', '', 0, held ? 'down' : 'big');
  else if (state === 'ready' && L.net != null && store.slams < SLAM_LESSONS && document.body.dataset.screen === 'play') coach('Hold until it throws you', '', 0, 'down');
  else if (state === 'lunge' && lunge.hint) coach('Tap to dodge!', '', 0, 'tap big');
  else if (twistHint()) coach(...twistHint());
  else if (pieceHint()) coach(...pieceHint());
  else if (powerHint()) coach(...powerHint());
  else coach();
}

/* ---------- corn ---------- */

/** Corn goes straight in your pocket, so quitting never loses it. */
function bank(n) {
  store.corn += n;
  run.purse += n;
  $('purse').lastChild.textContent = run.style === 'nest' ? run.nest : run.purse;
  const p = $('purse');
  p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump');
}
/** Corn won in a run. `kind` sorts it for the end of the run: 'gold' (golds and streaks), 'trick' (a gold's trick-jump corn), 'snack' (corn you grab on rides and jetpacks), 'bonus'. */
function earn(n, kind = 'bonus') {
  if (run.mode === 'daily' || run.alone || !(n > 0)) return 0;
  if (run.style === 'nest') { run.nest += n; showNest(); return n; } // into the nest with the rest
  const got = n * (run.style === 'hard' ? 2 : 1);
  run.cornBy[kind] = (run.cornBy[kind] ?? 0) + got;
  bank(got);
  return got;
}
/** Nest: what the nest holds sits where the corn counter usually is, and bumps as it grows. */
function showNest() {
  if (run.style !== 'nest') return;
  const p = $('purse');
  p.lastChild.textContent = run.nest;
  p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump');
}
let kitNow = '';
function showKit() {
  const nest = run.style === 'nest';
  $('purse').lastChild.textContent = nest ? run.nest : run.purse;
  $('purse').style.display = run.mode === 'daily' ? 'none' : '';
  $('purse').classList.toggle('nest', nest);
  $('purse').setAttribute('aria-label', nest ? 'Corn in the nest' : 'Corn this run');
  const on = [run.kit.egg && 'egg', run.kit.magnet && 'magnet', run.kit.lucky && 'lucky', run.i < run.nap && 'nap'].filter(Boolean);
  // What a prize is doing for you, and how much of it is left.
  const live = [['slow', lasting('slow')], ['bone', lasting('bone')], ['paint', run.paint + !!cur?.painted + !!next?.painted], ['popcorn', run.popcorn], ['jet', run.jet], ['freeze', Math.ceil(run.frozen)], ['double', run.double]].filter(([, n]) => n > 0);
  const html = on.map((id) => `<svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg>`).join('') + live.map(([id, n]) => `<span class="live"><svg viewBox="0 0 24 24"><use href="#i-${id}"/></svg><b>${n}</b></span>`).join('') + powerChips();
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
  if (!l || run.mode === 'daily' || noPrize(l.ledge)) return; // a cart or a drawbridge carries its gold about
  if (!run.plain) kind ??= prizeFor(run.seed, l.ledge, { left: WORLD - 1 - (l.ledge.i % WORLD), lucky: !!run.kit.lucky });
  if (!run.plain && run.style === 'rush') { kind ??= rushPrizeFor(run.seed, l.ledge); l.fuse = !kind && hasFuse(run.seed, l.ledge); }
  if (!kind) return;
  l.prize = makePrize(kind, VIEW_PLAY);
  l.group.add(l.prize.root);
  l.extras.push(l.prize);
}
/* ---------- twists ---------- */

/** Now and then a ledge counts double, or dares you to stop right by the edge for a golden egg. */
function setTwist(l, kind = null) {
  if (!l || run.mode === 'daily' || run.alone) return;
  if (!run.plain) kind ??= twistFor(run.seed, l.ledge);
  if (!kind) return;
  l.twist = kind;
  l.sign = makeTwistSign(kind, l.ledge, VIEW_PLAY);
  l.group.add(l.sign.root);
  l.extras.push(l.sign);
}
/** Set pieces: the hint at the bottom, the first two times you meet each one. */
const PIECE_LESSONS = 2;
function pieceHint() {
  if (!cur || !run || (run.alone && !cur.ledge.course) || document.body.dataset.screen !== 'play' || !['ready', 'run'].includes(state)) return null;
  const id = cur.ledge.piece;
  if (!id || !PIECES[id] || ((store.pieces?.[id] ?? 0) >= PIECE_LESSONS && !run.test)) return null; // a stunt part in the maker: every test play
  const [a, b] = PIECES[id].coach;
  return [a, b, state === 'run' ? 1 : 0, ''];
}
/** The hint at the bottom while you learn the tide, the drawbridge, the cart or the bubble. */
function twistHint() {
  if (!cur || !run || run.alone || document.body.dataset.screen !== 'play') return null;
  const L = cur.ledge, f = TWISTS.find((k) => L[k]);
  if (!f || (store.twists?.[f] ?? 0) >= TWIST_LESSONS) return null;
  const h = twistCoach(L, { state, inBubble: !!L.bubble && birdS >= L.bubble.a });
  return h && [h[0], '', h[1], ''];
}
/** On landing: what the twists pay, and the near misses that make you want another go. */
function twistPay(gold, cm) {
  const L = cur.ledge;
  if (L.piece) { store.pieces ??= {}; store.pieces[L.piece] = (store.pieces[L.piece] ?? 0) + 1; } // set pieces: lessons left
  if (netStunt(L)) store.netStunts = (store.netStunts ?? 0) + 1; // net stunts: the finger at the bottom, the first few times
  if (trickKind(L)) { store.tricks ??= {}; const k = trickKind(L); store.tricks[k] = (store.tricks[k] ?? 0) + 1; } // tricks and jumps: the same
  store.twists ??= {};
  for (const f of TWISTS) if (L[f]) store.twists[f] = (store.twists[f] ?? 0) + 1;
  if (gold && L.cart) { cur.gear.cart.win(); run.carts = (run.carts ?? 0) + 1; checkGoal(); }
  const later = (text) => setTimeout(() => { if (document.body.dataset.screen === 'play') toast(text); }, 420);
  if (cur.twist === 'double' && gold && cur.sign && !cur.sign.taken) { // the ×2 card over the tip flies to you
    cur.sign.taken = true;
    cur.sign.win();
    run.x2 = (run.x2 ?? 0) + 1;
    const got = earn(DOUBLE_CORN, 'gold');
    sound.grab(false);
    pull(cur.sign.card, 0.4, () => { sound.corn(8); const b = bird.root.position; fx.confetti(b.x, b.y + 0.8, 0, 10); });
    later(`×2 gold! Double corn${got ? `  +${got}` : ''}`);
  } else if (cur.twist === 'double' && !gold && cur.sign && !cur.sign.taken && verdict === 'safe' && (store.x2miss = (store.x2miss ?? 0) + 1) <= 3) later('Stop on gold to grab the ×2');
  if (cur.twist !== 'dare' || !cur.sign || cur.sign.taken) return;
  const need = dareCm(L);
  if (cm <= need) {
    cur.sign.taken = true;
    cur.sign.win();
    run.eggs = (run.eggs ?? 0) + 1;
    checkGoal();
    const got = earn(EGG_CORN);
    sound.grab(true);
    buzz('win');
    pull(cur.sign.egg, 0.45, () => { sound.corn(9); const b = bird.root.position; fx.confetti(b.x, b.y + 0.8, 0, 14); });
    later(`Golden egg! Edge dare done${got ? `  +${got} corn` : ''}`);
  } else if (cm < need * 3) later(`${fmt(cm - need)} cm off the golden egg!`);
}
/** Every frame: signs bob, the cart rolls on as you slide, the bubble wobbles as you go in, the drawbridge thuds. */
function twistFrame(dt) {
  if (!cur || !run) return;
  const L = cur.ledge;
  for (const l of [cur, next]) {
    if (l?.twist === 'double' && l.sign) { // the ×2 card hangs over the gold tip like a prize, above the prize if there is one
      const K = l.ledge;
      l.sign.at = { x: K.edge - Math.min(0.24, (K.edge - K.gold) / 2), y: 1.24 + (K.seesaw ? l.height(K.edge) : 0) - (l === cur ? cur.bounce : 0) + (l.prize ? 0.55 : 0) };
    }
    l?.sign?.update(dt, time);
  }
  if (L.cart && state === 'skid') rollCart(L, skidAt / 480);
  const inside = !!L.bubble && ['run', 'skid'].includes(state) && birdS >= L.bubble.a;
  if (inside && !bubbled) { bubbled = true; cur.gear.bubble.wobble(); sound.tape(false); fx.ring(wx(birdS), cur.y + 0.5, 12, '#bfe8ff', 0.8); }
  if (inside && !calm.matches && Math.random() < dt * 30) fx.trail(bird.root.position.x - 0.3, bird.root.position.y + 0.55, 0, '#bfe6ff', 0.13, 0.6, 0.2);
  if (L.wall != null && state === 'skid' && !thudded && birdS >= L.wall - 1e-6) {
    thudded = true;
    cur.gear.bridge.bump(1);
    sound.clunk();
    buzz('heavy');
    shake = Math.max(shake, calm.matches ? 0 : 0.16);
    fx.dust(wx(L.wall), cur.y + 0.3, 0, 8, '#e3b67a', 1.1);
  }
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
  if (pwGo.twin) return 0; // Twin gold's second spot: a prize still needs the real tip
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

/* ---------- power-ups: bubbles on the run-up (powerups.js). Run through one and it changes how you play the next planks ---------- */

const PW_LESSONS = 3; // planks each one is explained on, at the bottom
let pwGo = { anchored: false, armed: false, told: false, bump: null, bumpHit: false, twin: false, sock: null, sockHit: false }; // this go: what the power-ups did. armed: tapped in the air, the anchor drops on landing
let pwEye = null; // the Hawk eye on this go: { path, w } (powerups.js eyeWindow), and whether time is slowed right now
let pwAnchor = null; // the anchor you dropped: { mesh, t }
const pwStrip = makeEyeStrip();
pwStrip.root.visible = false;
scene.add(pwStrip.root);
/** A run starts with none going, or with a mystery egg from the shop. */
function powerStart() {
  run.pw = { eye: 0, anchor: 0, bumper: 0, twin: 0, double: 0, socks: 0, boots: 0, rain: 0 }; // double: jumps, not planks
  run.egg = 0;
  Object.assign(run, { pwGot: 0, anchors: 0, anchorGolds: 0, bumps: 0, twins: 0, hatched: 0, socked: 0, booted: 0, rained: 0, eyed: 0 });
}
/** The bubble over this ledge's run-up, dealt from the seed. Never in the daily or a Close Call. */
function setOrb(l, kind = null) {
  if (!l || !run.pw || run.mode === 'daily' || run.alone) return;
  if (!run.plain) kind ??= powerFor(run.seed, l.ledge);
  if (!kind || !POWERUPS[kind]) return;
  const s = orbAt(l.ledge);
  l.orb = makeOrb(kind, VIEW_PLAY, POWERUPS[kind].color);
  l.orb.s = s;
  l.orb.root.position.set(s, l.height(s) + 0.9, 0);
  l.group.add(l.orb.root);
  l.extras.push(l.orb);
}
/** On a new plank: which of what you carry works here. Whatever can't waits for the next one. */
function powerOn() {
  if (!run?.pw || !cur || cur.pw) return;
  const L = cur.ledge, on = {};
  for (const k of Object.keys(run.pw)) if (run.pw[k] > 0 && powerWorks(k, L, { fever: !!cur.fever })) on[k] = true;
  cur.pw = on;
  if (on.twin) {
    cur.twin = twinSpot(L);
    cur.twinPatch = makeTwinPatch(cur.twin.b - cur.twin.a);
    cur.group.add(cur.twinPatch.root);
    cur.extras.push(cur.twinPatch);
  }
  if (on.bumper) {
    cur.rail = makeRail();
    cur.group.add(cur.rail.root);
    cur.extras.push(cur.rail);
  }
  if (on.socks) {
    cur.sockPad = makeSockPad(SOCK_REACH);
    cur.group.add(cur.sockPad.root);
    cur.extras.push(cur.sockPad);
  }
  const first = Object.keys(on).find((k) => !store.seen[`pw-${k}`]);
  if (first) { // explained where it is used, after anything else this plank has to say. Flown over by jetpack, it waits for a plank you land on
    const was = $('banner').textContent, l = cur;
    setTimeout(() => {
      if (cur !== l || document.body.dataset.screen !== 'play') return;
      const p = POWERUPS[first], busy = $('banner').textContent !== was;
      setTimeout(() => { if (cur !== l || !['ready', 'run'].includes(state) || store.seen[`pw-${first}`]) return; store.seen[`pw-${first}`] = true; save(); banner(`${p.name}!`, 'intro', p.hint); }, busy ? 2600 : 0);
    }, 0);
  }
  showKit();
}
/** Every go on a plank starts with the anchor up and the bumper ready. */
function powerReset() { pwGo = { anchored: false, armed: false, told: false, bump: null, bumpHit: false, twin: false, sock: null, sockHit: false }; pwEye = null; }
/** Ran through the bubble. */
function grabOrb(o) {
  o.taken = true;
  o.pop();
  run.pwGot++;
  const w = new THREE.Vector3();
  o.root.getWorldPosition(w);
  fx.puff(w.x, w.y, 0, 10, POWERUPS[o.kind].color, 0.9);
  fx.ring(w.x, w.y - 0.4, 10, '#ffffff', 0.6);
  sound.pop(2);
  sound.grab(false);
  buzz('light');
  pull(o.item, 0.32, () => gotPower(o.kind));
}
/** What a power-up gives you. From the next plank on, except a mystery egg, which waits for golds. */
function gotPower(kind, hatched = false) {
  const p = POWERUPS[kind];
  if (kind === 'mystery') {
    if (run.egg > 0) { hatch(); return; } // a second egg hatches the first at once
    run.egg = p.golds;
  } else if (kind === 'bumper') run.pw.bumper = p.lasts; // one bounce, however many you pick up
  else if (kind === 'double') run.pw.double = Math.min(MAX_DOUBLE, (run.pw.double ?? 0) + p.lasts);
  else run.pw[kind] = Math.min(4, run.pw[kind] + p.lasts);
  const b = bird.root.position;
  fx.confetti(b.x, b.y + 0.6, 0, 10);
  pop(`${p.name}!`, kind === 'mystery' ? `${run.egg} golds hatch it` : kind === 'double' ? `${hatched ? 'Out of the egg! ' : ''}Your next ${run.pw.double} jumps count twice` : `${hatched ? 'Out of the egg! ' : ''}Next ledge: ${p.short.toLowerCase()}`, 'gold');
  // Does it work by itself, or do you tap? Said the first two times you pick each one up (and on its HUD chip, always).
  store.pwHow ??= {};
  if ((store.pwHow[kind] ?? 0) < 2) { store.pwHow[kind] = (store.pwHow[kind] ?? 0) + 1; if (kind === 'double' || kind === 'mystery') store.seen[`pw-${kind}`] = true; setTimeout(() => { if (document.body.dataset.screen === 'play') toast(`${p.name} ${p.how === 'tap' ? 'needs your tap' : 'works by itself'}: ${p.use.slice(p.use.indexOf(': ') + 2)}`); }, 900); }
  showKit();
  checkGoal();
  save();
}
/** Three golds since the egg: out comes a power-up, the same one for everybody on this seed and ledge. */
function hatch() {
  run.egg = 0;
  run.hatched++;
  const kind = hatchFor(run.seed, run.i), b = bird.root.position;
  sound.reveal();
  buzz('win');
  fx.confetti(b.x, b.y + 1, 0, 24);
  fx.puff(b.x, b.y + 0.9, 0, 12, POWERUPS.mystery.color, 1);
  const m = makePowerItem(kind);
  m.position.set(b.x, b.y + 1.4, 0.3);
  scene.add(m);
  setTimeout(() => { m.removeFromParent(); m.geometry.dispose(); }, 700);
  gotPower(kind, true);
}
/** Twin gold: a stop on the second spot is gold too. */
const judged = (s) => (cur?.pw?.twin && cur.twin ? twinJudge(cur.ledge, s, cur.twin) : judge(cur.ledge, s));
const bumperReady = () => !!cur?.pw?.bumper && run.pw.bumper > 0 && pwGo.bump == null && !replay;
/** Sticky boots on this plank: ice and puddles grip like grass. Replays too, so they slide as you did. */
const booted = () => !!cur?.pw?.boots;
/** From letGo, once the slide is known: Twin gold's second spot, and the bumper waiting past the edge. */
function powerLet() {
  if (!cur?.pw || replay) return;
  const L = cur.ledge;
  if (cur.pw.twin && verdict === 'safe' && inTwin(cur.twin, stop)) { verdict = 'perfect'; pwGo.twin = true; slides.let(null); } // the film of your best slide can't show it
  if (booted()) slides.let(null); // nor a slide in Sticky boots
  if (cur.pw.socks && run.pw.socks > 0 && verdict === 'fall' && pwGo.sock == null && sockCatch(L, stop) && !skid.slam && !(skid.flap && skidAt < skid.flap)) { // a little too far: spring back onto the gold
    skid = sockSkid(L, skid);
    stop = skid.s[skid.s.length - 1];
    verdict = judged(stop);
    pwGo.sock = skid.socked;
    if (gateTick >= skid.s.length) gateTick = -1;
    slides.let(null);
    return;
  }
  if (bumperReady() && verdict === 'fall' && stop > L.edge && !skid.slam) {
    skid = bumpSkid(L, skid);
    stop = skid.s[skid.s.length - 1];
    verdict = judged(stop);
    pwGo.bump = skid.bumped;
    if (gateTick >= skid.s.length) gateTick = -1;
    slides.let(null);
  }
}
/** Held on over the edge, with the bumper there: it bounces you back instead. n: the tick, if you were still holding. */
function bumpHeld(v, n = null) {
  if (!bumperReady()) return false;
  const L = cur.ledge;
  if (n != null) { // still holding: this is your let-go
    held = false;
    if (run.pack) packLet(n);
    if (run.fuse && !run.fuse.out) run.fuse.beat = true;
    lockTwists(L, (performance.now() - plankFrom) / 1000);
  }
  birdS = L.edge - 0.02;
  skid = bumpSkid(L, null, Math.max(2.5, v));
  stop = skid.s[skid.s.length - 1];
  verdict = judged(stop);
  pwGo.bump = 0;
  skidAt = 0;
  gateTick = -1;
  slides.let(null);
  go('skid');
  return true;
}
/** Feet on the plank in a slide, so an anchor can dig in: not in the air, mid-flap, slamming down, round a loop or bouncing off the bumper. */
function grounded() {
  if (state !== 'skid' || !skid || (skid.flap && skidAt < skid.flap) || flying || loopA || (skid.slam && skidAt < skid.slam) || pwGo.bumpHit) return false;
  const k = Math.max(0, Math.min(skid.s.length - 1, Math.floor(skidAt)));
  return !skid.air[k] && !skid.arc[k];
}
/** Can the anchor go down now? Only on the ground, sliding, once a go. Right up to the end of the slide, and before the bumper (it needn't bounce you then). */
const anchorable = () => !!cur?.pw?.anchor && run.pw.anchor > 0 && !pwGo.anchored && !replay && grounded();
/**
 * A tap in a slide with an anchor in hand is the anchor's, never a feather's hop forward (powerups.js anchorTap). From
 * press, before the feather. True when the tap was the anchor's, whatever it did.
 */
function anchorPress() {
  const k = anchorWill();
  if (k === 'pass') return false;
  if (k === 'drop') { dropAnchor(); return true; }
  if (k === 'arm') { pwGo.armed = true; buzz('light'); pop('Anchor ready!', 'It drops as you land'); return true; }
  if (!cur.pw?.anchor && !pwGo.told) { pwGo.told = true; sound.clunk(); toast('Your anchor works from the next ledge'); } // 'eat'
  return true;
}
/** What a tap in a slide would be to the anchor right now (powerups.js anchorTap): 'pass' leaves it to the rest. */
function anchorWill() {
  if (state !== 'skid' || replay || !run?.pw || !skid || !cur) return 'pass';
  return anchorTap({ carried: run.pw.anchor, here: !!cur.pw?.anchor, used: pwGo.anchored || pwGo.armed, ground: grounded(), back: pwGo.bumpHit, short: verdict === 'short', feathers: run.feathers, fits: powerWorks('anchor', cur.ledge) });
}
/** Anchor: a tap in mid-slide and you stop dead. From press. */
function dropAnchor() {
  if (!anchorable()) return false;
  const sk = anchorSkid(skid, skidAt);
  if (!sk) return false;
  pwGo.anchored = true;
  pwGo.armed = false;
  run.anchors++;
  skid = sk;
  stop = sk.s[sk.s.length - 1];
  verdict = judged(stop);
  pwGo.bump = null; // dropped before the bumper: it needn't bounce you, unless you are still going over
  if (verdict === 'fall' && stop > cur.ledge.edge && bumperReady()) { skid = bumpSkid(cur.ledge, skid); stop = skid.s[skid.s.length - 1]; verdict = judged(stop); pwGo.bump = skid.bumped; }
  if (gateTick >= skid.s.length) gateTick = -1;
  slides.let(null);
  sound.brake();
  sound.clunk();
  buzz('heavy');
  shake = Math.max(shake, calm.matches ? 0 : 0.12);
  const b = bird.root.position;
  fx.dust(b.x - 0.3, b.y, 0, 8, '#c9a06a', 1);
  if (pwAnchor) pwAnchor.mesh.removeFromParent();
  pwAnchor = { mesh: makeAnchor(), t: 0, x: b.x - 0.3, y: b.y };
  scene.add(pwAnchor.mesh);
  return true;
}
/** On landing safely on a plank: what was working here is one plank nearer used up, and golds crack the egg. */
function powerLanded(gold) {
  if (!run?.pw || !cur || cur.pwSpent) return;
  cur.pwSpent = true;
  if (cur.pw?.boots) run.booted++;
  if (cur.pw?.rain) rainPay(gold);
  store.pwTaught ??= {};
  for (const k of Object.keys(cur.pw ?? {})) {
    if (!cur.pw[k]) continue;
    if (k !== 'bumper') run.pw[k] = Math.max(0, run.pw[k] - 1); else if (run.pw.bumper > 0) run.pw.bumper--; // a bumper that saved you is gone already
    store.pwTaught[k] = (store.pwTaught[k] ?? 0) + 1;
  }
  if (pwGo.twin) { run.twins++; if (cur.prize) setTimeout(() => { if (document.body.dataset.screen === 'play') toast('Twin gold! A prize still needs the real tip'); }, 500); }
  if (pwGo.anchored && gold) run.anchorGolds++;
  if (gold && run.egg > 0 && --run.egg === 0) setTimeout(() => { if (run?.pw && document.body.dataset.screen === 'play') hatch(); }, 650);
  showKit();
}
/** Corn rain: every stop pays corn, the closer to the edge the more. Corn only: the jump counts as it always does. */
function rainPay(gold) {
  const cm = Math.max(0, (cur.ledge.edge - stop) * CM_PER_UNIT), got = earn(rainCorn(cm, gold), 'rain');
  if (!got) return;
  run.rained += got;
  const b = bird.root.position;
  for (let k = 0; k < 3; k++) fx.puff(b.x + (k - 1) * 0.3, b.y + 1.6, 0, 4 + Math.round(got / 3), '#ffcf1f', 0.6); // it rains on you
  sound.corn(Math.min(9, 2 + Math.round(got / 2)));
  setTimeout(() => { if (document.body.dataset.screen === 'play') toast(`Corn rain  +${got}${cm <= 15 ? '  so close!' : ''}`); }, 480);
  checkGoal();
}
/** The HUD: what you carry and how long it lasts. Lit up when it is working on this plank. */
function powerChips() {
  if (!run?.pw) return '';
  const list = [...Object.entries(run.pw).filter(([, n]) => n > 0), ...(run.egg > 0 ? [['mystery', run.egg]] : [])];
  return list.map(([id, n]) => `<span class="live pw${cur?.pw?.[id] || id === 'double' ? ' on' : ''}${id === 'double' ? ' dbl' : ''}" style="--pw:${POWERUPS[id].color}" aria-label="${POWERUPS[id].name}: ${n} left. ${POWERUPS[id].use}"><svg viewBox="0 0 24 24"><use href="#i-${id === 'mystery' ? 'mystery' : `pw-${id}`}"/></svg><b>${n}</b><i class="how ${POWERUPS[id].how}" aria-hidden="true">${POWERUPS[id].how === 'tap' ? 'TAP' : 'AUTO'}</i></span>`).join(''); // Double jumps works on every jump, so it is always lit
}
/** The finger at the bottom, the first few planks each one works on. */
function powerHint() {
  if (!cur?.pw || !run || run.alone || replay || document.body.dataset.screen !== 'play') return null;
  const p = cur.pw, fresh = (k) => (store.pwTaught?.[k] ?? 0) < PW_LESSONS, early = state === 'ready' || state === 'run';
  if (p.anchor && run.pw.anchor > 0 && !pwGo.anchored && fresh('anchor')) {
    if (anchorable() && !(verdict === 'short' && run.feathers > 0)) return ['', 'Tap to drop anchor!', 1, 'tap big']; // stopping short with a feather, the tap is a flap
    if (early) return ['Let go, then', 'tap to stop dead', state === 'run' ? 0 : -1, state === 'run' ? 'down' : ''];
  }
  if (p.eye && run.pw.eye > 0 && early && pwEye?.slow) return ['', 'Let go now!', 1, 'big']; // always: time only slows to say so
  if (p.eye && run.pw.eye > 0 && fresh('eye') && early) return state === 'run' ? ['Time slows at the strip:', 'let go on it', 0, 'down'] : ['Hawk eye:', 'let go on the gold strip', 0, ''];
  if (p.socks && run.pw.socks > 0 && fresh('socks') && early) return ['Springy socks:', 'a bit too far is gold', -1, ''];
  if (p.boots && run.pw.boots > 0 && fresh('boots') && early) return ['Sticky boots:', 'the ice grips like grass', -1, ''];
  if (p.rain && run.pw.rain > 0 && fresh('rain') && early) return ['Corn rain:', 'closer stops pay more', -1, ''];
  if (p.twin && fresh('twin') && early) return ['Two gold spots:', 'stop on either', -1, ''];
  if (p.bumper && run.pw.bumper > 0 && fresh('bumper') && early) return ['Bumper on the edge:', 'go for it!', -1, ''];
  return null;
}
/**
 * Hawk eye on this go: the strip (powerups.js eyeWindow), worked out once a go from the path you run. null: not working
 * here, or no hold stops on gold. Sticky boots count too.
 */
function eyeNow() {
  if (!cur?.pw?.eye || !(run.pw.eye > 0) || !path || replay || run.pass?.net?.ghost) return null;
  if (pwEye?.path !== path || pwEye.l !== cur) {
    const L = booted() ? grippy(cur.ledge) : cur.ledge;
    pwEye = { path, l: cur, w: eyeWindow(L, path, { twin: cur.pw.twin ? cur.twin : null, fever: !!cur.fever }), slow: false };
  }
  return pwEye.w;
}
/** Every frame of a run: how fast the ledge's clock runs for the Hawk eye. 1, or EYE_SLOW as you reach the strip. */
function eyeClock() {
  const w = state === 'run' ? eyeNow() : null, on = !!w && eyeSlowAt(w, ticks);
  if (pwEye && on !== pwEye.slow) {
    pwEye.slow = on;
    if (on) { run.eyed++; sound.tape(false); buzz('light'); fx.ring(wx(path.s[w.c]), cur.y + 0.1, 10, '#ffcf1f', 0.6); }
    else if (state === 'run') sound.tape(true); // held on past it: full speed again (letting go says enough by itself)
  }
  return on ? EYE_SLOW : 1;
}
/** Every frame: bubbles bob and get grabbed, the eye's strip waits on the run-up, the bumper bounces, the anchor digs in. */
function powerFrame(dt) {
  if (!run || !cur) return;
  const L = cur.ledge;
  for (const l of [cur, next]) {
    const o = l?.orb;
    if (!o || o.taken) continue;
    o.root.position.y = l.height(o.s) + 0.9 + Math.sin(time * 3.2) * 0.07;
    o.update(time);
  }
  const o = cur.orb;
  if (o && !o.taken && !replay && ['run', 'skid'].includes(state) && birdS >= o.s - 0.2) grabOrb(o);
  if (cur.twinPatch) { const c = (cur.twin.a + cur.twin.b) / 2; cur.twinPatch.root.position.set(c, cur.top(c) + 0.012, 0); cur.twinPatch.update(time); if (!calm.matches && Math.random() < dt * 8) fx.trail(wx(lerp(cur.twin.a, cur.twin.b, Math.random())), cur.y + 0.22, (Math.random() - 0.5) * 1.4, '#fff3b0', 0.07, 0.6, 0.1); } // it sparkles, like gold paint
  if (cur.rail) { cur.rail.root.position.set(L.edge + 0.1, cur.top(L.edge - 0.03), 0); cur.rail.root.visible = run.pw.bumper > 0 || pwGo.bumpHit; cur.rail.update(dt, time); }
  // Hawk eye: the gold strip on the run-up, where letting go stops on gold.
  const w = eyeNow();
  pwStrip.root.visible = !!w && ['ready', 'run'].includes(state) && !replay;
  if (pwStrip.root.visible) {
    const a = path.s[w.a], b = Math.max(path.s[w.b], a + 0.06), h = (s) => cur.y + (s < L.cliff ? cur.height(s) : cur.top(s));
    pwStrip.root.position.set(wx((a + b) / 2), (h(a) + h(b)) / 2 + 0.02, 0);
    pwStrip.place(b - a, Math.atan2(h(b) - h(a), b - a));
    pwStrip.update(time, !!pwEye?.slow);
  }
  if (cur.sockPad) { cur.sockPad.root.position.set(L.edge, cur.top(L.edge - 0.03) - 0.02, 0); cur.sockPad.root.visible = run.pw.socks > 0 || pwGo.sockHit; cur.sockPad.update(dt, time); }
  if (pwGo.sock != null && !pwGo.sockHit && state === 'skid' && skidAt >= pwGo.sock) { // the socks: as you reach the edge
    pwGo.sockHit = true;
    run.socked++;
    cur.sockPad?.hit();
    sound.sproing();
    buzz('heavy');
    fx.ring(wx(L.edge), cur.y + 0.3, 12, '#35c46a', 0.8);
    fx.confetti(wx(L.edge), cur.y + 0.6, 0, 12);
    toast('Sproing! Springy socks: back onto gold'); // the landing says how close, as ever
    checkGoal();
  }
  // The bumper: as you reach it on the way out.
  if (pwGo.bump != null && !pwGo.bumpHit && state === 'skid' && skidAt >= pwGo.bump) {
    pwGo.bumpHit = true;
    run.pw.bumper = 0;
    run.bumps++;
    cur.rail?.hit();
    sound.boing();
    buzz('heavy');
    shake = Math.max(shake, calm.matches ? 0 : 0.18);
    fx.ring(wx(L.edge), cur.y + 0.3, 12, '#ff5a4f', 0.8);
    fx.confetti(wx(L.edge), cur.y + 0.6, 0, 10);
    pop('Boing!', 'The bumper saved you', 'gold');
    showKit();
    checkGoal();
  }
  if (pwAnchor) { // drops, digs in, then fades with the plank
    const a = pwAnchor;
    a.t += dt;
    a.mesh.position.set(a.x, a.y + 0.3 + Math.max(0, 0.9 - a.t * 6), 0.62); // beside you, where the camera can see it
    a.mesh.rotation.z = Math.min(0.5, a.t * 3);
    if (a.t > 1.6 || state === 'hop' || state === 'over') { a.mesh.removeFromParent(); a.mesh.geometry.dispose(); pwAnchor = null; }
  }
}

/* ---------- your pocket: shop power-ups you fire when you like (bag.js) ---------- */

/** What the run is doing, as bag.js whyNot reads it. */
function bagNow() {
  const solo = !!run?.kit && run.mode === 'endless' && !run.alone && document.body.dataset.screen === 'play' && !replay && !paused && !!cur; // a daily shown from the save has no run of its own
  return {
    solo, state, feathers: run?.feathers ?? 0, napping: solo && napping(), lunging: state === 'lunge' && !!lunge && !lunge.shut,
    magnet: !!run?.kit?.magnet, lucky: !!run?.kit?.lucky, egg: !!run?.kit?.egg, fever: !!cur?.fever, double: run?.pw?.double ?? 0,
    before: (state === 'ready' || state === 'run') && !jet && !(rest && !rest.seen) && !loopA && !inTrick && !flying, jetRoom: !!next && !voyage && !(run?.jet > 0) && toRide() > START_JET,
  };
}
/** Fire one: out of the pocket, and on at once. From a tap on its button (el: the one tapped), or keys 1 to 9. */
function fireItem(id, el = null) {
  const why = bagWhy(id, bagNow()), btn = el ?? (id === 'egg' ? $('egg-chip') : $('bag').querySelector(`[data-id="${id}"]`)); // the egg is a chip: a double tap fires it
  if (why) {
    sound.clunk();
    toast(why);
    if (btn) { btn.classList.remove('nope'); void btn.offsetWidth; btn.classList.add('nope'); }
    return false;
  }
  if (!bagTake(store, id)) return false;
  run.fired++;
  if (id !== 'egg') { // the egg is a double tap, not a button: it teaches its own
    store.seen.bag = true; // they know now: the hint goes for good
    store.bagFired = (store.bagFired ?? 0) + 1;
  }
  save();
  if (id === 'egg') sound.hatch(); else sound.fire();
  buzz('light');
  const b = bird.root.position;
  fx.puff(b.x, b.y + 0.8, 0, 8, id === 'egg' ? '#ffe27a' : '#ffffff', 0.8);
  if (btn) { btn.classList.remove('fired'); void btn.offsetWidth; btn.classList.add('fired'); }
  FIRE[id]();
  showScore();
  showKit();
  checkGoal();
  bagFrame(true);
  return true;
}
/** What each one does when fired. bag.js whyNot has already said it can. */
const FIRE = {
  feather() { // a feather now, and in a fix it is spent at once: a dodge mid-pounce, a flap back from over the edge, a flap on from a slide that stops short
    run.feathers++;
    if (winged()) fullWings();
    if (state === 'lunge' && lunge && !lunge.shut) dodge();
    else if (flapNow()) useFeather();
    else if (!(state === 'skid' && verdict === 'short' && useFeather())) pop('Spare feather!', 'Spend it to dodge, flap or slide', 'gold');
  },
  magnet() { run.kit.magnet = true; if (voyage) voyage.magnet = true; pop('Corn magnet!', 'Every ride’s corn comes to you', 'gold'); },
  nap() {
    run.nap = run.i + NAP;
    setDanger(0);
    if (state === 'lunge' && lunge && !lunge.shut) { lunge.shut = true; landSafe('Zzz!', 'The fox fell asleep mid-pounce'); return; }
    if (fall?.warned && state === 'ready') fall = null;
    pop('Sleepy fox!', `Harmless for ${NAP} ledges`, 'gold');
  },
  egg() { // a golden crack and a pop of shell, gold round you, and the toast says what it means
    run.kit.egg = true;
    const b = bird.root.position;
    fx.ring(b.x, b.y + 0.4, 14, '#ffcf1f', 0.9);
    fx.feathers(b.x, b.y + 1, 0, 6, '#fff3c4');
    pop('Crack!', 'Golden egg', 'gold');
    toast('Golden egg ready: your next fall hatches you back');
    $('egg-hint').hidden = true;
  },
  lucky() {
    run.kit.lucky = true;
    if (next && !next.prize) setPrize(next);
    if (state === 'ready' && !cur.prize) setPrize(cur);
    pop('Lucky clover!', 'Twice as many prizes', 'gold');
  },
  jet() { run.started = true; startJet(START_JET - 1, true); }, // standing or running: up she goes, this ledge counted as flown
  fever() {
    cur.setFever();
    if (next && !next.fever) { if (next.painted) run.paint++; next.setFever(); }
    run.fever = Math.max(run.fever, FEVER_LEDGES - 2); // this plank, the next, and two more: four, as it always was
    document.body.classList.add('fever');
    sound.fever();
    setHeat(4);
    banner('Gold fever!', 'go', 'All-gold planks, double corn');
  },
  mystery() { gotPower('mystery'); },
  hawk() { gotPower('eye'); }, // powerups.js: from the next plank, as a bubble's would
  socks() { gotPower('socks'); },
  double() {
    run.pw.double = Math.min(MAX_DOUBLE, (run.pw.double ?? 0) + DOUBLE_JUMPS);
    pop('Double jumps!', `Your next ${run.pw.double} jumps count twice`, 'gold');
    if (!store.seen['pw-double']) { store.seen['pw-double'] = true; save(); setTimeout(() => { if (document.body.dataset.screen === 'play') toast('Every jump adds 2 while the ×2 lasts'); }, 900); }
  },
};
/** The buttons: a cluster top left, under the corn, two abreast (top right under the feathers with the shop's "On the
 *  right"). One for each kind you carry but the Golden egg, with how many, greyed out when it can't be used right now.
 *  The egg is a chip under them instead: a double tap anywhere fires it (eggtap.js). */
let bagKey = '', bagHintAt = 0, eggHintAt = 0, bagPlaced = 0;
let tapLast = null, tapNow = null, eggHold = false, eggWait = false; // the Golden egg by double tap (below, by the canvas's touches)
/** Never lower than BAG_FLOOR of the screen, where thumbs come down to run, and no more than BAG_ROWS rows: a small cluster. */
const BAG_FLOOR = 0.56, BAG_ROWS = 3;
/** By your thumb (the shop's default): standing, the column's foot is BAG_FOOT up the screen and its head no higher than
 *  BAG_HEAD, in one column up to BAG_ONE kinds, else two. The quick slot sits under it (style.css #quick), 28% up. */
const BAG_FOOT = 0.38, BAG_HEAD = 0.62, BAG_ONE = 3;
const byThumb = () => store.pocketAt !== 'corner'; // the shop's "Pocket buttons: By your thumb / Top corner"
/** Which side: by your thumb, the right unless you pick the left (most thumbs are right ones); in the top corner, the
 *  left unless you pick the right (the user's pick in version 40, and under the corn). */
const pocketRight = () => (byThumb() ? store.pocketSide !== 'left' : store.pocketSide === 'right');
const rectOf = (id) => { const q = $(id)?.getBoundingClientRect(); return q && q.height > 0 ? q : null; };
function bagPlace() {
  const box = $('bag'), right = pocketRight(), b = box.children[0], cs = getComputedStyle(box);
  const gap = parseFloat(cs.rowGap) || 10, size = b ? b.offsetHeight : 46, step = size + gap;
  let top;
  if (byThumb()) { // a short column by your thumb, its foot BAG_FOOT up: whole rows, growing upwards
    const n = box.children.length, cols = n > BAG_ONE ? 2 : 1, colGap = parseFloat(cs.columnGap) || 9;
    box.classList.toggle('one', cols === 1);
    const rows = Math.max(1, Math.min(Math.ceil(n / cols), Math.floor((innerHeight * (BAG_HEAD - BAG_FOOT) + gap) / step)));
    const h = rows * step - gap + 16; // 8px above and below for the TAP tags and counts
    box.style.maxHeight = `${h}px`;
    document.body.style.setProperty('--bag-top', `${Math.round(innerHeight * (1 - BAG_FOOT) - h)}px`);
    document.body.style.removeProperty('--bag-w'); // the egg's chip, under the corn, keeps its own width
    $('bag-more').style.width = `${cols * size + (cols - 1) * colGap}px`; // the tab: as wide as the column
    hintPlace();
    return;
  }
  box.classList.remove('one');
  $('bag-more').style.width = '';
  if (right) { // under whatever sits in that corner: the pause button, the feathers, the free dodge
    top = Math.round(Math.max(56, ...['feathers', 'freebie', 'b-pause'].map(rectOf).filter(Boolean).map((q) => q.bottom)) + 8);
    document.body.style.setProperty('--bag-top', `${top}px`);
  } else top = box.getBoundingClientRect().top + 8; // in the column under the corn (and the Rush clock, the fuse, a ride's corn)
  const rows = Math.max(1, Math.min(BAG_ROWS, Math.floor((innerHeight * BAG_FLOOR - top + gap) / step)));
  box.style.maxHeight = `${rows * step - gap + 16}px`; // whole rows only, and 8px above and below for the TAP tags and counts
  document.body.style.setProperty('--bag-w', `${2 * size + (parseFloat(cs.columnGap) || 9)}px`);
  hintPlace();
}
/** The first runs' hints: beside what they mean, and below the score, its line and the dots, so they never cover them. */
function hintPlace() {
  const clear = Math.max(0, ...['score', 'under', 'trip'].map(rectOf).filter(Boolean).map((q) => q.bottom)) + 8;
  const rightOf = (ids) => Math.max(...ids.map(rectOf).filter(Boolean).map((q) => q.right), 110) + 6; // top left, the buttons and the chip share the column
  const at = (hint, q, left = true, side = rightOf(byThumb() ? [hint.id === 'egg-hint' ? 'egg-chip' : 'bag'] : ['bag', 'egg-chip'])) => {
    if (!q || hint.hidden) return;
    const y = Math.max(q.top - 2, clear);
    if (left) hint.style.setProperty('--hint-x', `${Math.round(side + 8)}px`);
    else hint.style.setProperty('--hint-r', `${Math.round(innerWidth - q.left + 14)}px`);
    hint.style.setProperty('--hint-y', `${Math.round(y)}px`);
    hint.style.setProperty('--hint-a', `${Math.round(Math.max(6, Math.min(q.top + q.height / 2 - y - 8, hint.offsetHeight - 22)))}px`); // the arrow: level with it, or as near as it can be
  };
  const box = $('bag').getBoundingClientRect(), first = rectOf('bag') && { top: box.top + 8, height: Math.min(box.height - 16, 56), left: box.left, right: box.right };
  at($('bag-hint'), first, !pocketRight());
  at($('egg-hint'), rectOf('egg-chip'), byThumb() || !pocketRight()); // by your thumb, the egg's chip stays under the corn
}
function bagFrame(force = false) {
  const s = bagNow(), list = s.solo ? bagCarried(store.bag).filter(([id]) => id !== 'egg') : [], eggs = s.solo ? bagCount(store.bag, 'egg') : 0;
  const eggNo = eggs ? bagWhy('egg', s) : '';
  const key = `${list.map(([id, n]) => `${id}${n}${bagWhy(id, s) ? '-' : '+'}`).join(' ')}|${eggs}${s.egg ? 'on' : eggNo ? '-' : '+'}`;
  if (document.body.classList.contains('bagged') !== list.length > 0) { document.body.classList.toggle('bagged', list.length > 0); bagPlaced = 0; }
  const thumb = byThumb(), cl = document.body.classList;
  for (const [k, on] of [['pocketr', !thumb && pocketRight()], ['pthumb', thumb], ['pthumbl', thumb && !pocketRight()]]) if (cl.contains(k) !== on) { cl.toggle(k, on); bagPlaced = 0; } // moved: place it all now
  const m = s.solo ? momentOf({ state, ride: eggGame().ride, before: s.before, lunging: s.lunging }) : '';
  if (cl.contains('pstand') !== (m === 'stand')) cl.toggle('pstand', m === 'stand'); // by your thumb, the buttons show only standing on a plank
  quickFrame(s, m);
  // Taught: the egg's double tap first (it is new to the finger), in the first three runs you carry one, until you have
  // done it; then the buttons, until the first one is fired. A few seconds each, never over a banner.
  const ban = $('banner'), busy = ban.classList.contains('show') && ban.getAnimations().some((a) => a.playState === 'running'), now = performance.now();
  const eggHint = $('egg-hint'), eggShow = eggs > 0 && !s.egg && !store.seen.eggTap && (store.eggHints ?? 0) < 3 && (!busy || !!eggHintAt);
  if (eggShow && !eggHintAt) { eggHintAt = now; store.eggHints = (store.eggHints ?? 0) + 1; save(); }
  const eggUp = eggShow && !busy && now - eggHintAt < 6500;
  if (eggHint.hidden === eggUp) { eggHint.hidden = !eggUp; hintPlace(); }
  const hint = $('bag-hint'), show = list.length > 0 && !store.seen.bag && (store.bagHints ?? 0) < 3 && !eggUp && (!busy || !!bagHintAt) && !(eggHintAt && now - eggHintAt < 6800);
  if (show && !bagHintAt) { bagHintAt = now; store.bagHints = (store.bagHints ?? 0) + 1; save(); }
  const up = show && !busy && now - bagHintAt < 7000;
  if (hint.hidden === up) { hint.hidden = !up; hintPlace(); }
  if ((list.length || eggs) && now - bagPlaced > 400) { bagPlaced = now; bagPlace(); bagMore(); } // a ride's corn, the Rush clock and the chips come and go
  if (key === bagKey && !force) return;
  bagKey = key;
  const chip = $('egg-chip');
  chip.hidden = !eggs;
  if (eggs) {
    chip.querySelector('b').textContent = eggs;
    chip.querySelector('i').textContent = s.egg ? 'Ready' : 'Double-tap';
    chip.classList.toggle('on', !!s.egg);
    chip.setAttribute('aria-label', `Golden egg, ${eggs} left. ${s.egg ? 'One is ready: your next fall hatches you back' : 'Double-tap the game to use one, or press E'}`);
  }
  const box = $('bag'), have = new Map([...box.children].map((b) => [b.dataset.id, b]));
  const keep = list.map(([id, n]) => {
    let b = have.get(id);
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = -1; // never takes the space bar away from running
      b.dataset.id = id;
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${id === 'double' ? 'pw-double' : id}"/></svg><i aria-hidden="true">TAP</i><b></b>`;
      b.addEventListener('pointerdown', (e) => bagDown(e, id, b));
      b.addEventListener('pointerup', (e) => bagUp(e, true));
      b.addEventListener('pointercancel', (e) => bagUp(e, false));
      b.addEventListener('click', (e) => { if (e.detail === 0) fireItem(id); }); // a keyboard or a screen reader: a pointer has fired it already
    }
    const why = bagWhy(id, s);
    b.lastChild.textContent = n;
    b.classList.toggle('no', !!why);
    b.setAttribute('aria-label', `${POWERS[id].name}, ${n} left${why ? `. ${why}` : ''}`);
    return b;
  });
  box.replaceChildren(...keep);
  box.classList.toggle('new', (store.bagFired ?? 0) < 3); // TAP on each button, until you have fired a few
  bagPlace();
  const gap = parseFloat(getComputedStyle(box).rowGap) || 10, step = box.children[0] ? box.children[0].offsetHeight + gap : 56;
  box.scrollTop = Math.min(box.scrollHeight - box.clientHeight, Math.round(box.scrollTop / step) * step); // one used up never leaves half a row showing
  bagPlaced = performance.now();
  bagMore();
}

/*
 * A button fires on a tap: down and up on it, quickly. Run presses used to land on the buttons and fire them, so:
 *  - a touch that stays down longer than BAG_TAP is a run press that happened to land there. Nothing fires, and it goes
 *    to the game from the moment it touched, so the run is none the shorter for it;
 *  - a touch within BAG_RHYTHM of a tap on the game (tapping away on a ride, a dodge, the anchor, a flap) is the game's too,
 *    unless a finger is still holding to run: then it is another finger, and meant;
 *  - a finger that slides off the button before it lifts fires nothing.
 * A deliberate tap is as quick as ever, and a finger already holding to run keeps running.
 */
const BAG_TAP = 260, BAG_RHYTHM = 250; // ms
let gameTouchAt = -1e9; // the last touch on the game: a press or a let-go
const bagTouch = new Map(); // pointerId: { id, t, x, y, b, game, timer }
function bagDown(e, id, b) {
  e.preventDefault();
  e.stopPropagation();
  wakeAudio();
  if (e.button > 0) return;
  const t = stamp(e), touch = { id, t, x: e.clientX, y: e.clientY, b, game: false, timer: 0 };
  try { b.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
  bagTouch.set(e.pointerId, touch);
  touch.toGame = () => { // it was never meant for the pocket
    if (touch.game) return;
    touch.game = true;
    clearTimeout(touch.timer);
    b.classList.remove('down');
    if (pointer === null && !duo) { pointer = e.pointerId; press(t); }
  };
  if (pointer === null && t - gameTouchAt < BAG_RHYTHM) { touch.toGame(); return; } // a finger still holding to run is not the one tapping here: that tap is meant
  b.classList.add('down');
  touch.timer = setTimeout(touch.toGame, BAG_TAP);
}
function bagUp(e, lifted) {
  const touch = bagTouch.get(e.pointerId);
  if (!touch) return;
  e.preventDefault();
  e.stopPropagation();
  bagTouch.delete(e.pointerId);
  clearTimeout(touch.timer);
  touch.b.classList.remove('down');
  if (touch.game) { lift(e); return; } // a run press: this is its let-go
  const r = touch.b.getBoundingClientRect(), pad = 14;
  const on = e.clientX >= r.left - pad && e.clientX <= r.right + pad && e.clientY >= r.top - pad && e.clientY <= r.bottom + pad;
  if (lifted && on) fireItem(touch.id);
}

/*
 * The quick slot (by your thumb): after you let go, one big button by the thumb offers what suits the moment (bag.js
 * forMoment), and a smaller one above it if a second thing fits. It shows only when a tap on the game would do nothing
 * (no feather to flap or dodge with, no anchor to drop), so it never takes a tap the game wanted, and never while you
 * stand or run. It fires as the finger lands, as a fall won't wait for it to lift, but only a touch that starts on it:
 *  - a finger already down (holding, or drifting over) never fires it: a touch belongs to where it started;
 *  - a touch within QUICK_SEEN of the slot showing, or of the item in it changing, was aimed before it was there;
 *  - a touch within BAG_RHYTHM of a press on the game (a double tap for the egg, tapping away) is the game's.
 * Those go to the game as if they had landed on it.
 */
const QUICK_SEEN = 150; // ms
let quickKey = '', quickIds = '', quickAt = -1e9, quickHint = '', gamePressAt = -1e9;
/** A feather would be spent at once: over the edge in time, or in the fox's jaws in time (as FIRE.feather spends it). */
const flapNow = () => state === 'totter' || state === 'midair' || (state === 'falling' && clock < 0.3) || (state === 'caught' && clock < 0.28 && ['short', 'crates', 'hay', 'belt', 'seesaw'].includes(run?.cause));
/** Would a tap on the game do nothing right now? Then, and only then, the slot may take it. */
function tapFree(m) {
  if (!run) return false;
  if (m === 'slide') return !run.feathers && ['pass', 'eat'].includes(anchorWill()); // no flap in hand, no anchor to drop
  if (m === 'pounce') return !run.feathers && !run.free; // a tap would dodge
  if (m === 'fall') return !(run.feathers > 0 && flapNow()); // a tap would flap you back
  return false;
}
function quickFrame(s, m) {
  const ids = s.solo && byThumb() ? forMoment({ ...s, moment: m, tapFree: tapFree(m), flap: flapNow() }, store.bag) : [];
  const key = `${ids.map((id) => `${id}${bagCount(store.bag, id)}`).join(' ')}|${m}`;
  if (key === quickKey) return;
  quickKey = key;
  if (ids.join() !== quickIds) { quickIds = ids.join(); quickAt = performance.now(); }
  const box = $('quick');
  box.hidden = !ids.length;
  [...box.children].forEach((b, k) => {
    const id = ids[k];
    b.hidden = !id;
    if (!id) { delete b.dataset.id; b.classList.remove('fired', 'nope'); return; } // or the pop plays again the next time it shows
    b.dataset.id = id;
    b.querySelector('use').setAttribute('href', `#i-${id === 'double' ? 'pw-double' : id}`);
    b.lastChild.textContent = bagCount(store.bag, id);
    b.setAttribute('aria-label', `${POWERS[id].name}, ${bagCount(store.bag, id)} left. ${quickSay(m, id)}`);
  });
  // Taught: the first three times it shows, what a tap does, by it, until you have fired one from it.
  const hint = $('quick-hint'), say = ids.length && !store.seen.quick ? quickSay(m, ids[0]) : '';
  if (say && !quickHint && (store.quickHints ?? 0) < 3) { store.quickHints = (store.quickHints ?? 0) + 1; save(); quickHint = say; }
  else if (!ids.length) quickHint = '';
  else if (quickHint && say) quickHint = say;
  hint.hidden = !quickHint || !say;
  if (!hint.hidden) hint.textContent = quickHint;
}
function quickDown(e, b) {
  e.preventDefault();
  e.stopPropagation();
  wakeAudio();
  if (e.button > 0) return;
  const t = stamp(e), id = b.dataset.id;
  if (!id || $('quick').hidden || performance.now() - quickAt < QUICK_SEEN || t - gamePressAt < BAG_RHYTHM) { gameDown(e, b); return; } // not the slot's: the game's, as if it had landed there
  if (!fireItem(id, b)) return;
  if (!store.seen.quick) { store.seen.quick = true; save(); } // they know now: the hint goes for good
  $('quick-hint').hidden = true;
}
for (const b of $('quick').children) {
  b.addEventListener('pointerdown', (e) => quickDown(e, b));
  b.addEventListener('pointerup', (e) => lift(e)); // only a touch that went to the game has a let-go
  b.addEventListener('pointercancel', (e) => lift(e));
  b.addEventListener('click', (e) => { if (e.detail === 0 && b.dataset.id) fireItem(b.dataset.id, b); }); // a keyboard or a screen reader
}

/** More kinds than fit: a tab under the buttons, as wide as them, says how many are out of sight, and a tap brings the
 *  next row or two in. A swipe can't do it: the buttons take no swipes, so a thumb can't scroll them by accident either. */
function bagMore() {
  const box = $('bag'), tab = $('bag-more'), r = box.getBoundingClientRect();
  const out = [...box.children].filter((b) => { const q = b.getBoundingClientRect(); return q.top < r.top - 2 || q.bottom > r.bottom + 2; });
  const hide = !out.length || getComputedStyle(box).display === 'none';
  if (tab.hidden !== hide) { tab.hidden = hide; if (!byThumb() && !pocketRight()) requestAnimationFrame(hintPlace); } // in the column: the chips move
  if (hide) { eggPlace(); return; }
  const below = out.filter((b) => b.getBoundingClientRect().top > r.bottom - 2).length; // none below: the tab takes you back up
  tab.textContent = below ? `▼ +${below}` : `▲ +${out.length}`;
  tab.setAttribute('aria-label', `${below || out.length} more power-ups`);
  tab.style.top = byThumb() || pocketRight() ? `${Math.round(r.bottom - 4)}px` : ''; // by your thumb, or top right: fixed under them. Top left: in the column
  eggPlace();
}
/** Top right, the egg's chip goes there too, under the buttons and their tab. Top left it is in the column already. */
function eggPlace() {
  if (byThumb() || !pocketRight()) return; // by your thumb, the chip stays in the column under the corn
  const tab = rectOf('bag-more'), box = rectOf('bag');
  const top = tab ? tab.bottom + 10 : box ? box.bottom + 2 : parseFloat(document.body.style.getPropertyValue('--bag-top')) || 130;
  document.body.style.setProperty('--egg-top', `${Math.round(top)}px`);
}
function bagPage() {
  const box = $('bag'), r = box.getBoundingClientRect(), kids = [...box.children]; // the first kind sits at the top
  const next = kids.find((b) => b.getBoundingClientRect().top > r.bottom - 2); // the first one under the window, or round to the start
  box.style.scrollSnapType = 'none';
  box.scrollTop = next ? box.scrollTop + next.getBoundingClientRect().top - (r.top + 8) : 0; // it lands where the top row sits
  box.style.scrollSnapType = '';
  bagMore();
}
$('bag-more').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); bagPage(); });
addEventListener('resize', () => bagMore());
$('bag-more').addEventListener('click', (e) => { if (e.detail === 0) bagPage(); });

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
/**
 * One more ledge behind you, however you got past it: landed, flown over or flapped back up to. This is the only thing
 * that moves the big number. `points` is what the old points score would have added, kept only for old dares.
 */
function jumped(points = 1) {
  const twice = countJump(run, run.alone || run.mode === 'daily') === 2; // Double jumps: this one counts two (powerups.js)
  run.points += points;
  if (twice) showTwice();
}
/** A doubled jump: +2 flies up beside the big number, which goes up by two. */
function showTwice() {
  const g = $('twice');
  g.className = '';
  void g.offsetWidth;
  g.className = 'show';
  sound.twice();
  buzz('light');
  showKit();
  checkGoal();
  if (!run.pw.double) setTimeout(() => { if (run?.pw && !run.pw.double && document.body.dataset.screen === 'play') pop('Double jumps over', `${run.doubled} doubled this run`); }, 900);
}
/** Over the brink of one ledge and on to the next. Whatever you had going waits for you, so flying never wastes it. */
function passLedge(flown) {
  if (flown) {
    const i = run.i;
    jumped();
    if (run.style === 'nest') earn(1); // a ledge flown over still puts one in the nest, as it always did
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
  for (const m of treats) if (m.visible) { m.rotation.y = time * 5; if (b.x >= m.position.x) { m.visible = false; earn(1, 'snack'); sound.corn(treats.indexOf(m)); fx.confetti(m.position.x, m.position.y - 0.3, 0, 3); } }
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
  run.cornBy.goal += g.pay;
  run.met.push(g);
  save();
  sound.goal();
  toast(`Goal done: ${g.text}  +${g.pay} corn`);
}

/** The number a dare is played on: jumps, or points for a dare sent before the counter meant jumps. */
const dareCount = () => (run.unit === 'points' ? run.points : run.score);
const jumpsText = (n) => `${n} ${n === 1 ? 'jump' : 'jumps'}`;
const unitText = (n, unit = 'jumps') => (unit === 'points' ? `${n} ${n === 1 ? 'point' : 'points'}` : jumpsText(n));
/** Under the counter on a dare: what to beat. An old points dare says how many points you have so far, as the counter shows jumps. */
const targetLine = () => (run.unit === 'points' ? `Old dare: ${run.points} of ${run.target} points` : `Beat ${jumpsText(run.target)}`);

/** Tell them the moment they pass their best, not after they've lost. */
function checkRecord() {
  if (run.alone) return;
  const line = run.target ?? store.bests[run.style];
  if (run.record || run.mode === 'daily' || !line || (run.target != null ? dareCount() : run.score) <= line) return;
  run.record = true;
  if (run.target != null && run.dare) dareDone(dareCount(), { leaving: true, quiet: true }); // a friend's dare: beaten now, so it reaches them even if the run never ends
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
  if (['close', 'daily', 'duo'].includes(run.mode)) delete s.dataset.unit; else s.dataset.unit = run.score === 1 ? 'jump' : 'jumps'; // the big number is jumps, nothing else
  if (run.mode === 'close') {
    const best = run.pass ? null : store.courses.best[courseKey(run.course)] ?? null;
    s.textContent = run.pass ? pname(run.pass.turn) : best == null ? '- cm' : `${fmt(best)} cm`;
    s.style.color = run.pass ? SIDES[run.pass.turn].color : '';
    if (!run.pass && best != null) s.dataset.unit = 'your best'; // so it is never read as the mark to beat
    const n = starsFor(best);
    if (run.mark != null && !run.pass) { // the same name and colour as its flag, the gauge and the result
      const who = document.createElement('b');
      who.textContent = run.dareName ?? 'Friend';
      who.style.color = '#ff6b6b';
      $('under').replaceChildren('Beat ', who, `: ${fmt(run.mark)} cm`);
    } else $('under').textContent = run.pass ? `Round ${run.pass.round + 1} of ${PASS_ROUNDS}` : n < 3 ? `${'★'.repeat(n)}${n ? '  ' : ''}Next star at ${STARS[n]} cm` : '★★★  Now make it zero';
  } else if (run.mode === 'daily') {
    s.textContent = `${Math.min(run.i + 1, DAILY_LEDGES)}/${DAILY_LEDGES}`;
    $('under').textContent = run.results.length ? `${Math.round(run.results.reduce((a, r) => a + r.cm, 0))} cm from the edge so far` : 'Lowest total wins';
  } else {
    s.textContent = run.score;
    const rush = run.left != null && state !== 'voyage';
    $('under').textContent = cur?.fever ? 'Gold fever! Double corn' : cur?.twist === 'double' && !cur.sign?.taken ? '×2 ledge: stop on gold for double corn' : cur?.twist === 'dare' && !cur.sign?.taken ? `Edge dare: within ${dareCm(cur.ledge)} cm wins a golden egg` : voyage && state !== 'voyage' ? voyage.label : cur?.prize ? `Gold wins: ${prizeInfo(cur.prize.kind).name}`
      : rush && run.fuse && !run.fuse.out && !run.fuse.beat ? `Lit fuse! Let go in time: +${FUSE.gives} s`
      : rush && run.frozen > 0 ? 'Clock frozen! Go go go'
      : rush && (run.combo > 0 || run.left <= RUSH.clutch) ? `${run.combo > 1 ? `Streak ×${run.combo}  ·  ` : ''}next gold +${secs(rushGold(run.combo + 1, run.left, run.double > 0))}`
      : run.combo > 1 ? `Gold streak ×${run.combo}` : cur?.ledge.wind ? (cur.ledge.wind > 0 ? 'Tailwind' : 'Headwind') : run.target != null ? targetLine() : toRide() <= 3 && state !== 'voyage' ? `${toRide()} to the ${nextRide()}` : '';
  }
  showTrip();
  $('clock').textContent = run.left == null ? '' : Math.max(0, Math.ceil(run.left));
  $('clock').classList.toggle('low', run.left != null && run.left <= RUSH.clutch && !run.frozen);
  $('clock').classList.toggle('frozen', run.frozen > 0);
  document.body.classList.toggle('frozen', run.frozen > 0);
  [...$('feathers').children].forEach((el, k) => el.classList.toggle('on', k < run.feathers));
  $('feathers').classList.toggle('full', winged());
  $('freebie').hidden = !(run.free > 0 && run.mode !== 'daily' && !run.alone);
  showKit();
  if (bump) { s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump'); checkRecord(); }
  if (run.pack) packTell(); // Endless online
}

/* ---------- floating text ---------- */

const _v = new THREE.Vector3();
/** ZERO: a gold flash over the whole screen. */
function flashZero() {
  const el = $('zero-flash');
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}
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
  giant: ['Antibiotic!', 'Huge bird, longer slide, double corn'],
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
  hay: ['Haystack!', 'Slow, it catches you. Fast, burst through'],
  barrel: ['Barrel!', 'Bump it and you lose speed: run longer'],
  warp: ['Wormhole!', 'Slide into the ring to cross the hole'],
  hop: ['Springboard!', 'Skid onto it to jump the hole'], // stunts
  zip: ['Zipline!', 'Grab it running. Let go to drop'],
  ...Object.fromEntries(Object.entries(PIECES).map(([id, p]) => [`piece:${id}`, p.intro])), // set pieces, taught once each
  prize: ['A prize!', 'Stop on gold to win it'],
  power: ['Power-up!', 'Run through the bubble to grab it'],
  trap: ['Fox bait!', `Stop on it for ${BAIT} corn, then dodge`],
  ...TWIST_INTRO,
};
function introduce() {
  teachRun(cur.ledge);
  const piece = cur.ledge.piece;
  if (piece && !store.seen[`piece:${piece}`]) { // a set piece: one banner for the whole idea, and its parts count as met
    store.seen[`piece:${piece}`] = true;
    for (const k of cur.ledge.features) if (INTRO[k]) store.seen[k] = true;
    save();
    banner(INTRO[`piece:${piece}`][0], 'intro', INTRO[`piece:${piece}`][1]);
    return;
  }
  const f = [...cur.ledge.features.map((k) => (k === 'belt' && cur.ledge.belt.v < 0 ? 'back' : k)), ...(cur.prize ? ['prize'] : []), ...(cur.orb ? ['power'] : []), ...(cur.trap ? ['trap'] : []), ...(cur.twist ? [cur.twist] : [])].find((k) => INTRO[k] && !store.seen[k] && !(k === 'gate' && cur.ledge.gate?.off));
  if (dealBanner(f)) return;
  if (!f) return;
  store.seen[f] = true;
  save();
  banner(INTRO[f][0], 'intro', INTRO[f][1]);
}
/** The Hard blend: the start of a Crazy burst and a Chaos finale say so. Something new on it is taught in the line under. */
function dealBanner(f) {
  const L = cur.ledge;
  if (!L.burst && !L.finale) return false;
  if (f) { store.seen[f] = true; save(); }
  const line = f ? `${INTRO[f][0]} ${INTRO[f][1]}` : L.burst ? `${L.burst} wild ones in a row` : dealLine(L.features);
  banner(L.burst ? 'Crazy burst!' : 'Chaos finale!', 'intro', line);
  sound.goal?.();
  return true;
}
/** A Crazy ledge on a run: what to do on it, said at the bottom the first three times each thing turns up (as in duels). */
function teachRun(L) {
  if (L.deal !== 'crazy' || run?.alone) return;
  const tips = { ...AIR_TIPS, ...STUNT_TIPS }, own = L.features.includes('net') && L.features.includes('hop') ? ['netboard'] : L.features.includes('net') && L.features.includes('cannon') ? ['netcannon'] : L.features.filter((f) => f === 'nethop' || f === 'cart'); // net stunts and tricks: their own tip first
  const kind = [...own, ...L.features].find((f) => tips[f] && (store.airTips?.[f] ?? 0) < 3);
  if (!kind) return;
  store.airTips = { ...(store.airTips ?? {}), [kind]: (store.airTips?.[kind] ?? 0) + 1 };
  save();
  setTimeout(() => { if (cur?.ledge === L && document.body.dataset.screen === 'play') toast(tips[kind]); }, 1300);
}

/* ---------- input ---------- */

/*
 * Keep the screen on while a game is live. Phones dim and lock when nobody touches them, and somebody who is out of an online
 * game is only watching the rest of it: the whole time a room is open, and during any game on screen. Let go otherwise.
 */
let wake = null, waking = false;
async function keepAwake() {
  if (!navigator.wakeLock) return;
  const on = document.body.dataset.screen, want = !document.hidden && (!!room || on === 'play' || (on === 'over' && !!(run?.pack || duo || run?.pass)));
  if (want && !wake && !waking) {
    waking = true;
    try { const w = await navigator.wakeLock.request('screen'); wake = w; w.addEventListener('release', () => { if (wake === w) wake = null; }); } catch { /* low battery, or not allowed here */ }
    waking = false;
  } else if (!want && wake) { const w = wake; wake = null; w.release().catch(() => {}); }
}
setInterval(keepAwake, 2000);
document.addEventListener('visibilitychange', keepAwake); // the phone lets go when the page is hidden: ask again on the way back

const stamp = (e) => (Math.abs(e.timeStamp - performance.now()) < 1000 ? e.timeStamp : performance.now());

let pressUsed = false; // the last press did something of its own (a dodge, a ride, the anchor, a flap): never half of a double tap
function press(ts) {
  wakeAudio();
  gameTouchAt = gamePressAt = ts; // the pocket leaves taps in the game's rhythm to the game
  pressUsed = true;
  const s = document.body.dataset.screen;
  if (s === 'over') { if (state === 'over' && clock > 0.55) again(); return; }
  if (s === 'play' && replay) { skipReplay(); return; }
  if (s === 'play' && spec && document.body.classList.contains('spectating')) { specStep(1); return; } // watching: a tap moves on to the next bird
  if (s !== 'play' && s !== 'home') return;
  if (s === 'home') { screen('play'); showScore(); }
  if (state === 'lunge') { held = true; dodge(); return; }
  if (state === 'voyage') { held = true; voyage.press(); return; }
  if (anchorPress()) return; // power-ups: a tap in mid-slide is the anchor's, with one in hand
  if (run.feathers > 0 && useFeather()) return;
  if (notMyGo()) return;
  pressUsed = false;
  held = true;
  if (state === 'ready' && !(rest && !rest.seen)) startHold(bent(ts)); // leftover taps from a ride don't count, nor can you run before you can see
}

/** A real moment, read off the ledge's own clock. In slow motion that clock lags, and a press or release can come between two frames. */
const bent = (ts) => last + (ts - last) * pace * (state === 'run' ? slow : 1);

function startHold(ts) {
  run.started = true;
  holdStart = ts;
  ticks = 0;
  coached = false;
  waited = state === 'ready' ? clock : 0;
  gateTick = gateHit(cur.ledge, path, (ts - plankFrom) / 1000);
  go('run');
  myGo('th', ts - plankFrom);
  sound.go();
  buzz('light');
}

function release(ts) {
  gameTouchAt = ts;
  held = stale = false;
  if (state !== 'run' || replay || notMyGo(false)) return;
  letGo(bent(ts));
}
/** ts: a moment on the ledge's own clock. */
function letGo(ts) {
  const n = Math.max(0, Math.min(path.s.length - 1, Math.round((ts - holdStart) * TICKS_PER_MS)));
  if ((n < (rest ? 120 : 50) || eggHold) && !replay) { // a tap, not a hold: forgive it, and be kinder still to a thumb that was busy steering (or tapping for the egg, eggtap.js)
    const late = waited + clock;
    go('ready');
    clock = late;
    birdS = startS;
    if (!eggWait) toast(eggHold && (store.eggTaps ?? 0) < 3 ? 'Hold to run. Double-tap: golden egg' : 'Press and hold to run'); // the second tap of two: the egg says its own
    myGo('tc');
    return;
  }
  if (run.pack) packLet(n); // Endless online: for your ghost on their phones
  if (gateTick >= 0 && n >= gateTick) { bonk(); return; }
  myGo('tl', n, holdStart - plankFrom);
  if (!run.alone && !replay) slides.let({ i: run.i, n, phase: ts - plankFrom - n / TICKS_PER_MS, from: startS, lead: run.lead, flaps: store.flaps, fever: !!cur.fever, painted: !!cur.painted }); // for your best slide
  if (run.fuse && !run.fuse.out) run.fuse.beat = true; // in time, if you land
  if (run.course && !replay) take = { n, phase: holdStart - plankFrom };
  setPlank(cur.ledge, (ts - plankFrom) / 1000); // a moving or crumbling plank locks here
  cur.fogged = false;
  lockTwists(cur.ledge, (ts - plankFrom) / 1000);
  if (cur.ledge.slide || cur.ledge.bridge) sound.clunk();
  if (path.s[n] > cur.ledge.edge && !(cur.ledge.net != null && path.air[n])) { if (!bumpHeld(path.v[n])) beginFall(path.v[n], 'held'); return; }
  birdS = path.s[n];
  skid = skidPath(booted() ? grippy(cur.ledge) : cur.ledge, path.s[n], path.v[n], path.air[n], path.arc[n]); // power-ups: Sticky boots grip on ice
  gateTick = gateHit(cur.ledge, skid, (ts - plankFrom) / 1000);
  stop = skid.s[skid.s.length - 1];
  landCart(cur.ledge, (ts - plankFrom) / 1000, (skid.s.length - 1) / 480);
  verdict = judge(cur.ledge, stop);
  powerLet(); // power-ups: a second gold spot, a bumper past the edge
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
  const pounced = state === 'caught' && clock < 0.28 && ['short', 'crates', 'hay', 'belt', 'seesaw'].includes(run.cause);
  if (!inAir && !sliding && !pounced) return false;
  run.feathers--;
  store.flaps++;
  save();
  $('banner').className = '';
  if (inAir) { rescue(); return true; }
  screech(0);
  slammed = true;
  const sofar = state === 'skid' ? skidAt / 480 : 0;
  skid = flapPath(cur.ledge, birdS, pounced ? 0 : speed);
  stop = skid.s[skid.s.length - 1];
  pwGo.twin = false;
  if (cur.ledge.cart?.locked) landCart(cur.ledge, cur.ledge.cart.rel + sofar, (skid.s.length - 1) / 480); // it rolls on while you flap
  verdict = judge(cur.ledge, stop);
  powerLet(); // power-ups: the second gold spot and the bumper count after a flap too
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
    const k = duo.far ? duo.me : duo.robot ? 0 : Math.max(0, Math.min(duo.n - 1, Math.floor((e.clientX / innerWidth) * duo.n))); // a strip of the screen each
    if ([...thumbs.values()].includes(k)) return;
    thumbs.set(e.pointerId, k);
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
    wakeAudio();
    duo.press(k, stamp(e));
    return;
  }
  gameDown(e);
});
/** A touch on the game: on the canvas, or one the quick slot left to it (el: what holds on to it till it lifts). */
function gameDown(e, el = canvas) {
  if (pointer !== null || e.button > 0) return;
  pointer = e.pointerId;
  try { el.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
  const t = stamp(e), phase = eggPhase(eggGame()); // where it landed, before the press changes anything
  press(t);
  eggDown(t, e.clientX, e.clientY, phase, pressUsed);
}
const lift = (e) => {
  if (thumbs.has(e.pointerId)) { const k = thumbs.get(e.pointerId); thumbs.delete(e.pointerId); duo?.release(k, stamp(e)); return; }
  if (e.pointerId !== pointer) return;
  pointer = null;
  const t = stamp(e);
  eggHold = !!tapNow && tapNow.phase === 'stand' && e.type === 'pointerup' && eggMercy(t - tapNow.down) && eggCan(); // standing with an egg: a tap never runs
  release(t);
  eggHold = false;
  eggUp(t, e.type === 'pointerup');
};

/*
 * The Golden egg by double tap (eggtap.js): two quick taps anywhere, when you carry one and it can be used. Each touch
 * goes to the game first; only touches it had no use for count. Standing, it fires as the second finger lifts; sliding
 * or falling, as it lands. Never on a ride.
 */
const eggGame = () => ({ state, ride: state === 'voyage' || state === 'jet' || !!jet || flying || !!loopA || !!inTrick, rest: !!(rest && !rest.seen) });
/** Carrying one, and it could be fired right now. */
const eggCan = () => bagCount(store.bag, 'egg') > 0 && !bagWhy('egg', bagNow());
function eggDown(t, x, y, phase, used) {
  tapNow = { down: t, x, y, phase, used };
  const k = eggPair(tapLast, tapNow);
  eggWait = k === 'wait' && eggCan();
  if (k === 'fire') { tapLast = tapNow = null; eggFire(); }
}
function eggUp(t, lifted) {
  const a = tapLast, b = tapNow;
  tapNow = null;
  eggWait = false;
  if (!b) return;
  b.up = lifted ? t : t + 1e6; // a cancelled touch is no tap
  if (eggPair(a, b) === 'fire') { tapLast = null; eggFire(); return; }
  tapLast = b;
}
/** A double tap: the egg if it can be, or why not (only if you carry one: otherwise a double tap is just two taps). */
function eggFire() {
  if (!bagCount(store.bag, 'egg') || document.body.dataset.screen !== 'play') return;
  const why = bagWhy('egg', bagNow());
  if (why) { if (why !== 'Only in your own runs') toast(why); return; } // softly: no clunk for a gesture
  if (!fireItem('egg')) return;
  store.eggTaps = (store.eggTaps ?? 0) + 1;
  store.seen.eggTap = true; // they have done it: the hint goes for good
  save();
}
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return;
  if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && paused) { e.preventDefault(); resume(); return; }
  if (paused) return;
  if ((e.key === 'Escape' || e.key === 'p' || e.key === 'P') && playing()) { e.preventDefault(); pauseGame(); return; }
  if (e.code === 'KeyE' && !duo && document.body.dataset.screen === 'play' && bagCount(store.bag, 'egg') > 0) { e.preventDefault(); if (!e.repeat) fireItem('egg'); return; } // the Golden egg, from the keyboard (a double tap on a screen)
  if (/^[1-9]$/.test(e.key) && !duo && document.body.dataset.screen === 'play') { const b = $('bag').children[+e.key - 1]; if (b && !e.repeat) { e.preventDefault(); fireItem(b.dataset.id); } return; } // the pocket, from the keyboard
  if (e.key === 'Escape' && document.body.dataset.screen !== 'play') { goHome(); return; }
  if (duo && document.body.dataset.screen === 'play') { if (document.activeElement instanceof HTMLButtonElement && document.body.classList.contains('picking')) return; const k = duoKey(e.code); if (k >= 0) { e.preventDefault(); if (!e.repeat) duo.press(k, stamp(e)); } return; }
  if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
  if (document.activeElement instanceof HTMLButtonElement && document.body.dataset.screen !== 'play') return;
  e.preventDefault();
  if (!e.repeat) press(stamp(e));
});
const duoKey = (code) => { const k = (duo.n > 2 && !duo.robot && !duo.far ? { KeyA: 0, KeyF: 1, KeyJ: 2, KeyL: 3 } : { KeyA: 0, KeyL: 1, Space: duo.robot || duo.far ? 0 : -1 })[code] ?? -1; return k >= 0 && duo.far ? duo.me : k; };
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
  if (duo?.far || run.pass?.net) { // the other phone can't be paused
    if (duo) duo.letAllGo(); else if (held && state === 'run' && !notMyGo(false)) release(performance.now());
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
    : `${jumpsText(run.score)}${run.doubled ? ` ${doubledNote(run.doubled)}` : ''}${run.left != null ? `, ${Math.ceil(Math.max(0, run.left))} s on the clock` : ''}.${run.style === 'nest' && run.nest ? ` Quitting loses the ${run.nest} corn in the nest.` : ''}`;
  if (run.pack) $('pz-line').textContent = 'The race goes on for them while you’re here.';
  $('pz-again').hidden = daily || !!run.pack;
  $('pz-quit').lastChild.textContent = daily ? 'Give up' : run.test ? 'Edit' : run.mode === 'close' || party || run.pack ? 'Leave' : 'Quit';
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
  if (!run.started || run.alone || run.mode === 'daily') return;
  store.runs++;
  if (run.score > (store.bests[run.style] ?? 0)) store.bests[run.style] = run.score; // jumps you made count, even in a nest you never banked
  store.best = store.bests.easy;
  if (run.closest !== null && (store.bestCm === null || run.closest < store.bestCm)) store.bestCm = run.closest;
  save();
}
function restart() {
  unpause();
  if (run.pass?.net) return; // an online game of turns goes on
  if (run.pass) { startPass(run.pass.n); return; }
  if (duo) { startDuo(duoRobot); return; }
  if (run.mode === 'close') { playCourse(run.course, { mark: run.mark ?? undefined, test: run.test ?? undefined }); return; }
  const fd = run.mode === 'duel' ? run.friendDare : null;
  abandon();
  sound.go();
  if (fd && (fd.from === cloud.me?.uid ? run.redare : true)) { playDare(fd); return; } // a friend's dare stays that dare: a win still reaches them
  if (run.mode === 'duel') beginRun('duel', { seed: run.seed, target: run.target, style: run.style, unit: run.unit }); else beginRun('endless', { style: run.style });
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
  if (duo) { showParty(duo.far ? null : place); return; } // back to the setup it came from
  if (run.mode === 'close') { leaveCourse(); return; }
  if (run.pack) { goHome(); return; } // Endless online: the host counts you out, with what you made
  if (run.mode === 'duel' && run.started) dareDone(dareCount(), { leaving: true }); // beaten before you left: it still counts
  abandon();
  goHome();
}

/* ---------- outcomes ---------- */

/** Nobody is awake to catch you, so have another go. */
function stirs() { toast(away() ? 'No fox to catch you. Try again' : 'Zzz... it’s still asleep. Try again'); sound.cluck(0.8); go('rewind'); }

/** The barrier isn't deadly. It knocks you back to the start, and the fox gains on you. */
function bonk(at = cur.ledge.gate.at) {
  bonks++;
  held = false;
  gateTick = -1;
  birdS = stop = Math.min(birdS, at - GATE_REACH);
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
  pop('Mega!', run.mode === 'daily' ? '' : 'Double corn', 'gold');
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
  if (L.barrel && !bumped && s >= L.barrel.at) { // set pieces: the barrel rolls off with part of your speed
    bumped = true;
    g.barrel.bump(Math.max(2, v));
    sound.barrel();
    buzz('heavy');
    shake = Math.max(shake, calm.matches ? 0 : 0.14);
    fx.dust(wx(L.barrel.at) + 0.3, y + 0.15, 0, 6, '#d9b07a', 1);
    pop('Bump!');
  }
  if (L.hay && !hayed && s > L.hay.at + 1e-6) { // burst through the haystack
    hayed = true;
    g.hay.burst(Math.max(2, v));
    sound.hay(true);
    buzz('heavy');
    shake = Math.max(shake, calm.matches ? 0 : 0.12);
    fx.puff(wx(L.hay.at) + 0.4, y + 0.4, 0, 8, '#f2cf63', 1.1);
    pop('Poof!', '', 'gold');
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
function flight(air, bounce = false) {
  const L = cur.ledge;
  if (air === ZIP || air === CANNON || air === ROPE || air <= THROWN || air === FAN || air === FLIPPER || bounceLeft(air) > 0) return; // hanging from the zipline: see hang(). In the cannon, on the rope, in a jump, thrown: see trickStep()
  // Net stunts: a trampoline on a ledge with a net is a trampoline's flight (bounce: one off a skid, which is always one).
  const a = airOf(L, air), net = a.kind === 'net' && !bounce;
  air = a.kind === 'spring' ? a.left : air;
  const hop = !net && !!L.hops?.some((at) => Math.abs(birdS - at) < 0.6); // stunts: the trampoline on the plank
  if (air > 0 && !flying) {
    flying = true;
    const second = net && L.nets?.find((at) => Math.abs(birdS - at) < 0.6); // net stunts: the net on the island
    if (hop) cur.gear.hops?.bounce(birdS); else if (second != null) cur.gear.nets?.bounce(second); else cur.spring();
    buzz('heavy');
    if (net) {
      sound.twang();
      shake = Math.max(shake, 0.12);
      const x = wx(second ?? L.net) + 0.5, y = cur.y + PAD_HEIGHT;
      fx.puff(x, y, 0, 8, '#ffffff', 1);
      fx.confetti(x, y, 0, 8);
      pop('Boiiing!', '', 'gold');
    } else {
      sound.boing();
      fx.puff(wx(hop ? birdS : L.spring), cur.y, 0, 6, '#ffffff', 0.9);
      pop(hop ? 'Boing boing!' : 'Boing!', '', hop ? 'gold' : '');
    }
  } else if (air <= 0 && flying) {
    flying = false;
    flip = 0;
    if (net) { thump(0.6); if (L.nets && birdS < L.nets[0]) pop('Keep holding!', 'Next net', 'gold'); } // rode it all the way down without letting go (net hop: onto the island)
    else {
      sound.land();
      fx.dust(wx(birdS), cur.y, 0, 6, birdS > L.cliff ? '#d9a368' : cur.biome.top[1]);
      if (big) shake = Math.max(shake, 0.12);
    }
  }
  airY = net ? flightHeight(air) : springHeight(air, speed);
  if (net && air > 0) flip = -Math.PI * 4 * smooth(clamp01((1 - air / AIR_TICKS) * 1.08));
}

/** Stunts: hanging from the zipline (path.air is ZIP while you do). Up onto the handle, then carried along under it. */
function hang(air, s) {
  const z = cur.ledge.zip;
  if (!z) return;
  if (air === ZIP) {
    if (!flying) { flying = true; sound.whoosh(); buzz('light'); pop('Wheee!'); }
    airY = hangY(z, s);
    cur.gear.zip?.ride(s, speed);
  }
}

/* ---------- tricks (w seeds): the cannon and the rope swing ---------- */

let inTrick = '', tossed = false, bounces = 0; // 'cannon' or 'rope' while you are in it ('fan', 'flipper', 'bounce' for the jumps), 'toss' while it throws you; the throw has begun
const TRICK_LESSONS = 3;
function trickReset() { inTrick = ''; tossed = false; bounces = 0; bird.root.visible = true; }
/** Which trick or jump a ledge has, as store.tricks counts them, or ''. */
const trickKind = (L) => (L.cannon ? 'cannon' : L.rope ? 'rope' : L.fan ? 'fan' : L.flipper ? 'flipper' : L.castle ? 'castle' : '');
/** The hop poseBird adds over a hole in the plank: none on a jump (that hole is the jump's). */
const holeHop = (L, s) => (L.gap && !L.fan && !L.flipper && !L.castle && s > L.gap.a && s < L.gap.b ? Math.sin((Math.PI * (s - L.gap.a)) / (L.gap.b - L.gap.a)) * 0.32 : 0);
/** Every frame of a run on a ledge with a trick: in the cannon (charging), hanging from the rope, or thrown for holding on too long. */
function trickStep(air, s, dt) {
  const L = cur.ledge;
  if (!trickKind(L)) return;
  const was = inTrick;
  inTrick = air === CANNON ? 'cannon' : air === ROPE ? 'rope' : air === FAN ? 'fan' : air === FLIPPER ? 'flipper' : bounceLeft(air) > 0 ? 'bounce' : air <= THROWN ? 'toss' : '';
  if (jumpStep(L, was, air, s, dt)) return;
  if (inTrick === 'cannon') {
    const c = L.cannon, k = clamp01((speed - c.lo) / (c.hi - c.lo));
    if (was !== 'cannon') { sound.clunk(); sound.stretch?.(); buzz('light'); pop('In!', 'Hold to charge', 'gold'); fx.puff(wx(c.at), cur.y + 0.4, 0, 5, '#ffffff', 0.7); }
    bird.root.visible = false; // in the barrel
    cur.gear.cannon?.charge(k);
    airY = 0;
    flying = false;
    shake = Math.max(shake, calm.matches ? 0 : 0.02 + 0.04 * k);
    if (Math.random() < dt * 25) fx.trail(wx(c.at - 0.8), cur.y + 0.45, 0, Math.random() < 0.5 ? '#ffcf1f' : '#ff8a1f', 0.08, 0.35, 0.25); // the fuse fizzing
  } else if (inTrick === 'rope') {
    const r = L.rope, gap = L.gap && s > L.gap.a && s < L.gap.b ? Math.sin((Math.PI * (s - L.gap.a)) / (L.gap.b - L.gap.a)) * 0.32 : 0; // poseBird adds a hop over a hole
    if (was !== 'rope') { sound.whoosh(); buzz('light'); pop('Grab!', '', 'gold'); }
    flying = true;
    airY = ropeY(r, s) - gap;
    flip = -0.6 * ropeAt(r, s); // leaning with the swing
    cur.gear.rope?.ride(s);
    if (Math.random() < dt * 20) fx.trail(bird.root.position.x - 0.2, bird.root.position.y + 0.5, 0, '#ffffff', 0.08, 0.3, 0.15);
  } else if (inTrick === 'toss') { // held on too long: it goes off by itself
    if (was !== 'toss') launchTrick(true);
    const k = 1 - thrownLeft(air) / THROW_TICKS;
    flying = true;
    airY = tossHeight(autoToss(L), k);
    tossFrame(k);
  } else if (was) { flying = false; flip = 0; bird.root.visible = true; }
}
/** The jumps (v seeds), every frame of a run: lifted by the fan, rolling down the flipper, bouncing on the castle. True if it was one. */
function jumpStep(L, was, air, s, dt) {
  if (inTrick === 'fan') {
    const f = L.fan, k = clamp01((s - f.a) / ((f.drift * f.fill) / 480));
    if (was !== 'fan') { sound.gust(); buzz('light'); pop('Lift!', 'Hold to rise', 'gold'); fx.puff(wx(s), cur.y + 0.3, 0, 6, '#ffffff', 0.8); }
    flying = true;
    airY = fanY(f, s);
    flip = Math.sin(time * 5) * 0.12; // bobbing on the air
    cur.gear.fan?.lift(k);
    if (Math.random() < dt * 30) fx.trail(bird.root.position.x + (Math.random() - 0.5) * 0.5, bird.root.position.y - 0.1, 0, '#ffffff', 0.08, 0.4, 0.25);
    return true;
  }
  if (inTrick === 'flipper') {
    const f = L.flipper;
    if (was !== 'flipper') { sound.clunk(); buzz('light'); pop('Roll!', 'Hold on…', 'gold'); }
    flying = true;
    airY = flipY(f, s);
    flip = -(s - f.a) / 0.3; // tucked up into a ball, rolling
    cur.gear.flipper?.roll(s);
    shake = Math.max(shake, calm.matches ? 0 : 0.015 + 0.03 * ((s - f.a) / f.len));
    return true;
  }
  if (inTrick === 'bounce') {
    const c = L.castle, left = bounceLeft(air);
    if (was !== 'bounce' || left >= c.fly - 1 && air !== lastBounce) { bounces++; sound.sproing(bounces); buzz('light'); cur.gear.castle?.bounce(s); if (bounces === 1) pop('Boing!', '', 'gold'); }
    lastBounce = air;
    flying = true;
    airY = bounceY(c, left);
    flip = -0.35 * Math.sin(Math.PI * (1 - left / c.fly)); // a little lean forward at the top
    return true;
  }
  return false;
}
let lastBounce = 0;
/** Off it goes: fired from the cannon, or let go of the rope. too: held on too long, so it did it by itself. */
function launchTrick(too = false) {
  const L = cur.ledge;
  tossed = true;
  bird.root.visible = true;
  if (L.fan) { // jumps: glide off the fan, or blown away off the top of it
    sound.whoosh();
    buzz('light');
    pop(too ? 'Blown away!' : 'Glide!', too ? 'let go sooner' : '', too ? 'bad' : 'gold');
    return;
  }
  if (L.flipper) { // flipped
    cur.gear.flipper?.flip();
    sound.clunk(); sound.whoosh();
    buzz('heavy');
    shake = Math.max(shake, calm.matches ? 0 : 0.2);
    fx.confetti(wx(L.flipper.a + L.flipper.len * 0.6), cur.y + 0.5, 0, 8);
    pop(too ? 'Tilt!' : 'Flip!', too ? 'too long!' : '', too ? 'bad' : 'gold');
    return;
  }
  if (L.cannon) {
    cur.gear.cannon?.fire();
    sound.boom();
    buzz('heavy');
    shake = Math.max(shake, calm.matches ? 0 : 0.35);
    const x = wx(L.cannon.at + 0.9), y = cur.y + 0.9;
    fx.puff(x, y, 0, 14, '#ffffff', 1.4);
    fx.confetti(x, y, 0, 10);
    pop(too ? 'Too much!' : 'Boom!', '', too ? 'bad' : 'gold');
  } else {
    sound.whoosh();
    buzz('heavy');
    pop(too ? 'Hold on…' : 'Wheee!', too ? 'too long!' : '', too ? 'bad' : 'gold');
  }
}
/** A frame of a flop down out of a bounce (jumps: the bounce castle), k of the way through it: flat, no somersault. */
function flopFrame(k, dt) {
  if (!tossed) { tossed = true; sound.flop(); buzz('light'); }
  flying = k < 1;
  flip = damp(flip, 0.5, 14, dt); // belly first
  if (k >= 1 && onCushion(cur.ledge, birdS)) cur.gear.castle?.bounce(birdS);
}
/** A frame of a throw, k of the way through it: one somersault, landing upright. */
function tossFrame(k) {
  if (!tossed) launchTrick();
  flying = k < 1;
  bird.root.visible = true;
  flip = -6.2832 * smooth(clamp01(k * 1.1));
  if (Math.random() < 0.5) fx.trail(bird.root.position.x - 0.2, bird.root.position.y + 0.5, 0, '#ffffff', 0.1, 0.3, 0.2);
}
/** What to say at the bottom on a trick, the first few times: each wants something new of your finger. */
function trickCoach() {
  const L = cur.ledge;
  if (!trickKind(L) || state !== 'run' || !run || run.alone && !L.course || ((store.tricks?.[trickKind(L)] ?? 0) >= TRICK_LESSONS && !run.test)) return null;
  // jumps: each its own words
  if (inTrick === 'fan') return onTarget ? ['', 'Let go now!', 1, 'big'] : ['Keep holding', 'Rise to the gold', 0, 'down'];
  if (inTrick === 'flipper') return onTarget ? ['', 'Let go now!', 1, 'big'] : ['Keep holding', 'Roll to the gold', 0, 'down'];
  if (inTrick === 'bounce') return onTarget ? ['', 'Let go now!', 1, 'big'] : ['Keep holding', 'Boing… boing…', 0, 'down'];
  if (L.fan || L.flipper || L.castle) return [L.castle ? 'Hold to bounce' : 'Run on, holding', '', 0, 'down'];
  if (inTrick === 'cannon') return onTarget ? ['', 'Let go now!', 1, 'big'] : ['Keep holding', 'Wait for gold', 0, 'down'];
  if (inTrick === 'rope') return onTarget ? ['', 'Let go now!', 1, 'big'] : ['Hang on…', 'Wait for the top', 0, 'down'];
  if (L.net != null && flying) return ['Keep holding!', 'Ride it down', 0, 'down']; // net to cannon: the throw
  return [L.cannon ? 'Run in, holding' : 'Hold to grab on', '', 0, 'down'];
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
/** A net stunt: a second net, a net onto a springboard, or a gold cart to slam onto. Its ring turns gold for the gold only. */
const netStunt = (L) => L.net != null && !!(L.nets || L.hops || L.cart);
/** What to say at the bottom on a net stunt, the first times: they each want something new of your finger. */
function netCoach() {
  const L = cur.ledge;
  if (!netStunt(L) || state !== 'run' || !run || run.alone || (store.netStunts ?? 0) >= SLAM_LESSONS) return null;
  const off = L.nets?.[0] ?? L.hops?.[0] ?? Infinity;
  if (flying && birdS < off - 0.5 && (L.nets || L.hops)) return ['Keep holding!', 'Ride it down', 0, 'down']; // the first throw: don't let go
  if (L.hops && !flying && birdS > L.cliff && birdS < off) return ['', 'Let go now!', 1, 'big']; // landed on the island
  if (flying && onTarget) return ['', 'Let go now!', 1, 'big'];
  return [flying ? (L.cart ? 'Wait until you are over the cart' : 'Wait for the gold ring') : 'Keep holding', '', 0, 'down'];
}
/** Shows where you would stop if you let go now. */
function aim(n) {
  const L = cur.ledge;
  target.visible = ((flying && L.net != null) || ['cannon', 'rope', 'fan', 'flipper', 'bounce'].includes(inTrick)) && state === 'run'; // tricks and jumps: where it would throw you
  if (!target.visible) { onTarget = false; return; }
  const s = stopPoint(L, path, n);
  const end = judge(L, s), on = end === 'perfect' || (end === 'safe' && !netStunt(L) && !trickKind(L)); // not over a hole in the plank either (net stunts, tricks and jumps: gold only)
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
  const met = store.rode[voyage.kind] ?? 0;
  store.perfectTold = (store.perfectTold ?? 0) + 1; // say what a perfect ride does on the first few
  banner(`${voyage.ride[0].toUpperCase()}${voyage.ride.slice(1)}!`, 'intro ride', met < RIDE_LESSONS + 1 ? `${met ? '' : 'New ride! '}${voyage.tip}` : '');
  staged = time + 2; // its pops go lower while the name is up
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
  staged = time + 1.9;
  sound.reveal();
  buzz('light');
  fx.drift(bird.root.position, 44, AIR[voyage.name] ?? '#ffffff');
}

/**
 * A perfect ride (every corn, or every ring, basket, swing or landing the ride counts) shakes the fox off for a
 * few ledges, as the phoenix always did. Only your own run changes: in online games nothing is sent for it.
 */
const PERFECT_LESSONS = 3;
function perfectRide() {
  const there = !voyage.noFox, p = voyage.bird.p;
  store.perfects = (store.perfects ?? 0) + 1;
  if (there) { sound.yelp(); fx.confetti(voyage.fox.p.x, voyage.fox.p.y, 0, 20); }
  sound.unlock(); // a soft fanfare
  buzz('win');
  shake = calm.matches ? 0 : 0.3;
  fx.confetti(p.x, p.y + 1, p.z, 16);
  $('pops').replaceChildren(); hush = time + 1.3; staged = time + 2.4;
  banner('Perfect ride!', 'perfect', there ? `${voyage.kind === 'phoenix' ? 'Shaken off!' : 'The fox falls off!'} Gone for ${AWAY} ledges` : `The fox stays away ${AWAY} more ledges`);
}
/** The ride's counter: how many of them so far, gold while a perfect ride is still on, grey once it's gone. */
let countNow = '', hush = 0, staged = 0;
function rideCount() {
  const el = $('ride-count'), q = state === 'voyage' && voyage?.phase === 'ride' && voyage.u < 0.97 ? voyage.perfect : null;
  const key = q ? `${q.word}|${q.have}|${q.of}|${q.lost}|${q.done}` : '';
  if (key === countNow) return;
  countNow = key;
  el.hidden = !q;
  if (!q) return;
  const [b, small] = el.querySelectorAll('b, small');
  b.textContent = q.done ? 'Perfect!' : `${q.word ? `${q.word} ` : ''}${Math.min(q.have, q.of)}/${q.of}`;
  small.textContent = (store.perfectTold ?? 0) <= PERFECT_LESSONS && !q.done ? (q.lost ? 'Missed one. Next ride!' : 'Get them all and the fox falls off!') : '';
  el.querySelector('svg').style.display = q.word || q.done ? 'none' : '';
  el.className = q.done ? 'done' : q.lost ? 'lost' : 'on';
}
function ride(dt) {
  const say = (...a) => { // the Perfect ride banner has the stage for a moment, and while a banner is up the ride's pops sit lower
    if (time <= hush) return;
    pop(...a);
    const el = $('pops').lastChild;
    if (time < staged && el) el.style.transform = `translate(${innerWidth / 2}px,${Math.round(innerHeight * 0.43)}px)`;
  };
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
      earn(1, 'snack');
      sound.corn(voyage.got - 1);
      buzz('light');
      fx.confetti(voyage.last.x, voyage.last.y, 0, 5);
    }
    if (e === 'aboard') { sound.land(); buzz('light'); fx.dust(voyage.bird.p.x, voyage.bird.p.y, 0, 6, '#ffffff', 1.1); }
    if (e === 'world') reveal();
    if (e === 'roll' && !calm.matches) sound.whoosh();
    if (e === 'shot') { sound.boom(); buzz('heavy'); shake = calm.matches ? 0 : 0.35; }
    if (e === 'bull') say('Bullseye!', '', 'gold');
    if (e === 'line') sound.tick();
    if (e === 'load') { sound.clunk(); buzz('light'); fx.puff(voyage.bird.p.x, voyage.bird.p.y, voyage.bird.p.z, 6, '#ffffff', 1.1); }
    if (e === 'breach' || e === 'plunge') { const p = voyage.bird.p; sound.splash(); buzz('light'); fx.splash(p.x + 1, p.y - 0.8, 4.5, e === 'breach' ? 20 : 28); }
    if (e === 'swap') { sound.flap(); buzz('light'); }
    if (e === 'zap' || e === 'bump') { sound.bonk(); buzz('lose'); shake = calm.matches ? 0 : 0.4; say(e === 'zap' ? 'Zap!' : 'Ouch!', '', 'bad'); fx.feathers(voyage.bird.p.x, voyage.bird.p.y + 0.5, voyage.bird.p.z, 6, bird.info.body); }
    if (e === 'boost') { sound.trick(voyage.chain); sound.whoosh(); buzz('heavy'); shake = calm.matches ? 0 : 0.22; say(['Boost!', 'Double boost!', 'Triple boost!', 'Hyper boost!', 'Warp speed!'][voyage.chain - 1] ?? 'Boost!', '', 'gold'); }
    if (e === 'fizzle') { sound.clunk(); say('Too soon', '', 'bad'); }
    if (e === 'jump') sound.hop();
    if (e === 'grind') { sound.slip(); fx.dust(voyage.bird.p.x - 0.5, voyage.bird.p.y - 0.3, 0, 5, '#ffe066', 1.2); }
    if (e === 'flap') { sound.flap(); buzz('light'); fx.feathers(voyage.fox.p.x, voyage.fox.p.y + 0.4, 0, 2, '#f47a20'); }
    if (e === 'perfect') perfectRide(); // the phoenix's 'foxoff' comes with it
    if (e === 'tally') {
      const flawless = voyage.perfect.done, all = voyage.got === CORN || flawless; // a perfect ride's last corn may still be on its way
      run.corn = Math.max(run.corn, voyage.got);
      run.rides++;
      checkGoal();
      if (all && run.feathers < MAX_FEATHERS) { run.feathers++; if (winged()) fullWings(); }
      if (all && !flawless) { sound.perfect(5); buzz('win'); }
      if (all) showScore();
      if (flawless) toast('Every one! Bonus feather'); // the Perfect ride banner is still up
      else say(all ? 'Every one!' : `${voyage.got} of ${CORN}`, all ? 'Bonus feather' : 'corn grabbed', all ? 'gold' : '');
    }
    const q = CUES[e]; // the newer rides' moments
    if (q) { sound[q.sound]?.(q.arg); if (q.buzz) buzz(q.buzz); if (q.shake && !calm.matches) shake = Math.max(shake, q.shake); if (q.pop) say(q.pop, '', q.cls ?? ''); }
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
  if (voyage.foxOff) run.away = Math.max(run.away, run.i + 1 + AWAY); // a perfect ride: it fell off (or, if it was away already, stays away)
  const falling = voyage.foxOff && voyage.fox.show && voyage.foxFall;
  if (falling) tumble = { x: k.x, y: k.y, z: k.z, vx: falling.x, vy: falling.y, a: fox.root.rotation.z }; // still on its way down as you land
  rideCount();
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
  setTimeout(() => { if (document.body.dataset.screen === 'play') banner('Gold fever!', 'go', 'All-gold planks, double corn'); }, 420);
}

const GOLD_WORDS = ['Perfect!', 'On the brink!', 'Toes over!', 'Ice cold!', 'Steady!'];

/** Barely made it? The fox crouches, and you have a moment to tap out of the way. */
function inReach() {
  return run.mode !== 'daily' && !napping() && !cur.fever && !big && verdict === 'safe' && stop - cur.ledge.cliff < biteReach(cur.ledge, run.i);
}
function startLunge() {
  held = false;
  const first = store.told < 1;
  if (first && !run.feathers && !run.free && run.style !== 'hard') { run.feathers = 1; showScore(); } // the first one's on the house, but never on Hard
  const free = !run.feathers && run.free > 0, armed = run.feathers > 0 || free;
  // On Hard you are told once, ever. With nothing to dodge with, it's over quickly.
  lunge = { t: armed ? dodgeTime(run.style, run.i, store.told) : 0.5, hint: armed && (run.style === 'hard' ? first : store.dodges < DODGE_LESSONS), from: null, shut: false, armed };
  if (armed) store.told++;
  beatAt = 0;
  sound.growl();
  buzz('heavy');
  if (!armed) { if (!run.grabbed) pop('No feathers!', run.style === 'hard' ? 'On Hard, only a feather dodges' : run.bald ? '' : 'There goes your tail', 'bad'); noFeather(); }
  else if (!run.grabbed) pop('Behind you!', free ? 'Free dodge: tap!' : '', 'bad');
  run.grabbed = false;
  go('lunge');
}
/** Every dodge costs a feather. Leave it to the last moment and the fox goes over the edge. */
function dodge() {
  if (lunge.shut) return;
  if (!run.feathers && !run.free) { noFeather(); return; }
  lunge.shut = true;
  const free = !run.feathers; // Easy's free one goes only when the feathers have
  if (free) run.free--; else run.feathers--;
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
  landSafe(late ? 'Fox overboard!' : 'Dodged!', late ? `Gone for ${AWAY} ledges  +${got} corn` : `${free ? 'Your free dodge' : 'Used a feather'}  +${got} corn`);
}
/** Stopped within a whisker of the plank's start: the jaws snap shut on the grass behind you. On Hard it is the only way
 * to live through a bite without a feather; elsewhere it keeps your tail. */
const WHISKER_CM = 3;
function whisker(cm) {
  foxS = Math.min(birdS - 0.7, cur.ledge.cliff - 0.2);
  sound.snap();
  buzz('win');
  shake = calm.matches ? 0 : 0.25;
  const b = bird.root.position;
  fx.feathers(b.x - 0.3, b.y + 0.5, 0, 8, '#ffcf1f');
  fx.dust(wx(birdS) - 0.5, cur.y, 0, 9, '#f0c48a', 1.4);
  run.whiskers = (run.whiskers ?? 0) + 1;
  const got = earn(PAY.dodge);
  save();
  landSafe('By a whisker!', `${fmt(cm)} cm onto the plank  +${got} corn`);
  if (!store.seen.whisker) { store.seen.whisker = true; save(); toast('Right at the start of the plank, the fox can’t reach you'); }
}
/** The tail goes first. Without one, that's you done. */
function bitten() {
  lunge.shut = true;
  setDanger(0);
  const onIt = (stop - cur.ledge.cliff) * CM_PER_UNIT; // how far onto the plank you stopped
  if (onIt >= 0 && onIt <= WHISKER_CM) { whisker(onIt); return; } // so close to the start that the jaws close on grass
  if (run.bald || run.style === 'hard') { foxS = birdS - 0.5; caught('bite'); return; } // on Hard there is no tail to spare: only a feather (or a fox kept away) saves you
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

/** Chicks brought home and pins knocked down: corn for each (multiplied with the landing's), and more for the full set. */
function bonuses(times = 1) {
  if (run.mode === 'daily') return 0;
  const hard = run.style === 'hard' ? 2 : 1;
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
  function later(text) {
    setTimeout(() => {
      const corn = (n * times + (all ? PAY.set : 0)) * hard;
      if (document.body.dataset.screen === 'play') toast(`${text}${corn ? `  +${corn} corn` : ''}`);
    }, 320);
  }
}

function landSafe(word = '', sub = '') {
  if (run.alone) { landClose(); return; }
  const dodged = !!word && word !== 'Ouch!';
  setDanger(0);
  const cm = edgeCm(cur.ledge, stop);
  const hot = cur.fever; // the whole plank is gold
  if (hot) verdict = 'perfect';
  const gold = verdict === 'perfect';
  const times = (big ? 2 : 1) * (hot ? 2 : 1) * (cur.twist === 'double' ? 2 : 1), wings = winged();
  let gained = 0; // Rush seconds
  const top = slides.landed({ i: run.i, cm, gold: gold && !hot, zero: isZero(cm) && !word && !hot && !cur.ledge.cart, flaps: store.flaps, world: cur.biome.name, style: run.style }); // the run's best slide: its photo is the end card's
  if (top || (!slides.best && (run.closest === null || cm < run.closest))) run.photo = takePhoto(cm);
  if (top) slides.best.photo = run.photo;
  if (run.closest === null || cm < run.closest) run.closest = cm;
  if (run.mode === 'daily') run.results.push({ v: verdict, cm });
  const tiny = !!cur.ledge.tiny, i = run.i;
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
    sound.perfect(run.combo);
    if (bird.info.track && run.combo > 1) sound.skank(0.42);
    if (bird.info.chef && run.combo > 1) sound.sizzle(0.42);
    if (bird.info.voice && run.combo > 1) sound[bird.info.voice[0]]?.(bird.info.voice[1]);
    buzz('win');
    fx.confetti(wx(stop), bird.root.position.y, 0, 12 + Math.min(24, run.combo * 5));
    if (run.feathers < MAX_FEATHERS && !hot) {
      run.feathers++;
      if (winged()) fullWings();
      else if (store.flaps + store.dodges < 2) setTimeout(() => toast('Feather! Spend it to dodge the fox, slide further or flap back up'), 350);
    }
  } else {
    run.combo = run.golds = 0;
    sound.safe();
    buzz('light');
  }
  // One jump on the counter, whatever the landing. All the rest is corn.
  const extra = bonuses(times), how = { gold, combo: run.combo, tiny, wings, extra, times };
  const pay = landCorn(how);
  jumped(oldPoints({ ...how, nest: run.style === 'nest' ? nestExtra(i) : 0 }));
  if (run.style === 'nest') earn(nestCorn(i)); // every ledge puts more in the nest than the last
  earn(pay.gold, 'gold');
  earn(pay.bonus);
  // The trick jump flies you through them next (a jetpack won here flies you instead; popcorn won here showers you).
  const won = gold ? cur.prize?.kind : null;
  const snacks = gold && next && !voyage && !canFly() && won !== 'jet' && !(run.left != null && run.left <= 0) ? trickCorn(run.popcorn > 0 || won === 'popcorn') : 0;
  const per = run.mode === 'daily' ? 0 : run.style === 'hard' ? 2 : 1;
  const corn = (pay.total + snacks + (run.style === 'nest' ? nestCorn(i) : 0)) * per, plus = !corn ? '' : run.style === 'nest' ? `+${corn} in the nest` : `+${corn} corn`;
  const zero = isZero(cm) && !word && !hot && !cur.ledge.cart; // ZERO: toes right on the edge
  if (zero) {
    const got = earn(ZERO_PAY);
    run.zeros = (run.zeros ?? 0) + 1;
    store.zeros = (store.zeros ?? 0) + 1;
    zeroT = 1.7;
    sound.zero();
    buzz('win');
    flashZero();
    fx.confetti(wx(stop), bird.root.position.y, 0, 46);
    pop('ZERO!', ['0.0 cm · dead on the edge', got ? `+${got} corn` : '', plus].filter(Boolean).join('  '), 'zero');
    if (!store.seen.zero) { store.seen.zero = true; setTimeout(() => toast('ZERO! 0.0 cm is as close as it gets'), 1400); }
  } else if (gold) {
    pop(cm < 2 ? 'Unreal!' : GOLD_WORDS[(run.combo - 1) % GOLD_WORDS.length], [`${fmt(cm)} cm`, plus, run.left == null ? '' : `+${secs(gained)}`].filter(Boolean).join('  '), 'gold');
  } else {
    if (word) pop(word, sub || plus, dodged ? 'gold' : 'bad');
    else if (cur.ledge.wall != null && stop >= cur.ledge.wall - 1e-6) pop('Thud!', `The drawbridge caught you  ${plus}`);
    else if (cur.ledge.cart) pop(`${fmt(Math.max(0.1, Math.min(Math.abs(stop - cur.ledge.cart.a), Math.abs(stop - cur.ledge.cart.b)) * CM_PER_UNIT))} cm off the cart`, plus);
    else if (cur.prize) pop(`${fmt(Math.max(0.1, (cur.ledge.gold - stop) * CM_PER_UNIT))} cm off`, `the ${prizeInfo(cur.prize.kind).name.toLowerCase()}`); // so close
    else if (cur.ledge.tiny) pop('Tiny plank!', `${fmt(cm)} cm  ${plus}`); else pop(`${fmt(cm)} cm`, plus);
  }
  powerLanded(gold);
  twistPay(gold, cm);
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
  settled = (gold ? 0.45 : dodged ? 0.02 : 0.3) + (gold ? sweep() : 0) + (zero ? 1.4 : 0); // a ZERO is worth a look
  checkGoal();
  save();
  go('settle');
}

function fullWings() {
  run.winged = 1;
  sound.trick(3);
  if (!store.seen.wings) { store.seen.wings = true; setTimeout(() => toast('Full wings! Three feathers to dodge, flap or slide with'), 350); }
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
  powerOn();
  if (run.i % WORLD === 0 && run.mode !== 'daily') setHeat(cur.fever ? 4 : run.combo);
  else setSky(cur.biome, false, lateness(run.i));
  groundY = cur.y;
  showScore();
  if (run.pack) packFlags(); // Endless online: where the others stopped on this ledge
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
function takePhoto(cm, over = false) {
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
  const zero = !over && isZero(cm);
  if (zero) { // ZERO: a gold frame and a stamp
    g.strokeStyle = '#ffcf1f'; g.lineWidth = 18; g.strokeRect(9, 9, 582, 722);
    g.save(); g.translate(470, 92); g.rotate(0.22); g.fillStyle = '#ffcf1f'; g.strokeStyle = '#2a1a3a'; g.lineWidth = 6;
    g.beginPath(); g.roundRect(-108, -40, 216, 80, 18); g.fill(); g.stroke();
    g.fillStyle = '#2a1a3a'; g.textAlign = 'center'; g.font = '52px "Titan One", sans-serif'; g.fillText('ZERO', 0, 19); g.restore();
  }
  g.fillStyle = '#2a1a3a'; g.textAlign = 'center';
  g.font = '64px "Titan One", sans-serif'; g.fillText(`${fmt(cm)} cm${over ? ' over' : ''}`, 300, 652);
  g.font = '700 27px "Baloo 2", sans-serif'; g.fillText(over ? 'the edge. So close!  ·  Cluck Stop' : zero ? 'ZERO! Dead on the edge  ·  Cluck Stop' : 'from the edge  ·  Cluck Stop', 300, 702);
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

/** Where the run's corn came from, biggest first: "Golds 12 · Goals 10 · Snacks 6". */
function cornSplit(by) {
  by = { ...by, gold: (by?.gold ?? 0) + (by?.trick ?? 0), trick: 0 }; // a gold's trick-jump corn is the gold's
  const names = { gold: 'Golds & streaks', nest: 'Nest', snack: 'Snacks', bonus: 'Bonuses', goal: 'Goals' };
  return Object.entries(by ?? {}).filter(([k, n]) => names[k] && n > 0).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${names[k]} ${n}`).join('  ·  ');
}
function overCard({ title, why, nums, days = [], share, again: label, corn, split }) {
  dropBest(); // the end card is wanted (Endless online: it is over), so a best slide still playing stops
  $('o-title').textContent = title;
  $('o-why').textContent = why;
  $('o-nums').innerHTML = nums; // built only from numbers below
  $('o-days').innerHTML = days.join('');
  const photo = $('o-photo');
  if (run?.photo) photo.src = run.photo.toDataURL('image/jpeg', 0.88); else photo.removeAttribute('src');
  paintCard($('o-pic'), { can: !!run && slides.run === run && !run.alone, playable: !!run?.photo && slides.best?.photo === run.photo, photo: !!run?.photo, caption: slides.caption() });
  $('b-share').textContent = share;
  $('b-again').textContent = label;
  // Straight on to the next dare: after one, or whenever friends have dared you, without going home and back into Friends.
  $('b-dares').hidden = !(run?.friendDare || (cloud.ready && friendsUI.count() > 0));
  if (!$('b-dares').hidden) friendsUI.count();
  goalCard();

  const box = $('o-next');
  box.replaceChildren();
  const n = nextBird(), before = store.corn - corn;
  const line = document.createElement('p');
  line.innerHTML = '<svg viewBox="0 0 24 24"><use href="#i-corn"/></svg>';
  line.append(`${corn ? `+${corn} corn${run?.style === 'hard' ? ' (double on Hard)' : ''}` : `${store.corn} corn`}${n && store.corn < n.at ? `, ${n.at - store.corn} to go for ${n.name}` : ''}`);
  box.append(line);
  const parts = corn ? cornSplit(split) : '';
  if (parts) { const p = document.createElement('p'); p.className = 'split'; p.textContent = parts; box.append(p); }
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
  if (run.pack) { packOver(); return; }
  go('over');
  document.body.classList.remove('fever', 'slowmo', 'frozen');
  setPace(1);
  duck(0.45);
  store.runs++;
  const nest = run.style === 'nest', lost = nest && !run.banked ? run.nest : 0; // the jumps stay yours either way
  if (nest && run.banked) {
    run.cornBy.nest = run.nest;
    bank(run.nest);
    store.nestBank = Math.max(store.nestBank ?? 0, run.nest);
  }
  setDanger(0);
  coach();
  const { style } = run, prev = store.bests[style] ?? 0;
  const best = run.score > prev;
  if (best) store.bests[style] = run.score;
  store.best = store.bests.easy;
  if (run.closest !== null && (store.bestCm === null || run.closest < store.bestCm)) store.bestCm = run.closest;
  if (run.score > 0 && ['easy', 'hard', 'rush', 'nest'].includes(style)) { store.lastRun = { kind: 'score', seed: run.seed, style, target: run.score, mode: 'jumps' }; store.dareRuns = keepRun(store.dareRuns, store.lastRun); }
  dareDone(dareCount());
  syncProfile();
  const L = cur.ledge;
  const over = fall?.over ?? 0;
  const why = run.banked ? `${run.nest} corn from the nest, safe in your pocket.` : lost ? `${lost} corn in the nest, gone. It was right there.` : run.cause === 'time' ? `${run.cleared} ${run.cleared === 1 ? 'ledge' : 'ledges'} in ${Math.round(Math.max(RUSH.seconds, run.played))} seconds, ${run.perfects} gold${run.bestCombo > 1 ? `, best streak ×${run.bestCombo}` : ''}.`
    : run.cause === 'bite' ? 'It had your tail already. Tap to dodge.'
    : run.cause === 'crates' ? 'Too slow to smash through the crates.'
    : run.cause === 'hay' ? 'Stuck in the haystack, short of the plank.'
    : run.cause === 'belt' ? 'The belt dragged you back.'
    : run.cause === 'snap' ? 'The rubber band snapped.'
    : run.cause === 'loop' ? 'Not enough speed for the loop.'
    : run.cause === 'seesaw' ? 'You slid back down the see-saw.'
    : verdict === 'fall' && L.seesaw ? 'You went past the middle.'
    : verdict === 'fall' && L.gap && (L.flipper || L.fan) && stop <= L.gap.a + 1e-3 ? (L.flipper ? 'Drained! Hold on to roll down the flipper.' : 'Keep holding over the fan: it lifts you.') // jumps: skidded off the lip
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
    : run.score > 0 && short <= Math.max(3, prev * 0.25) ? `<p class="new">${short ? `Only ${jumpsText(short)} off your best!` : 'Level with your best!'}</p>`
    : `<p>${name}best ${jumpsText(prev)}</p>`;
  if (run.target != null) {
    const won = dareCount() > run.target;
    title = won ? 'Dare won!' : title;
    extra = `<p${won ? ' class="new"' : ''}>${won ? 'You beat' : 'Dare:'} ${unitText(run.target, run.unit)}${run.unit === 'points' ? ` (you: ${run.points})` : ''}</p>`;
  }
  overCard({
    title, why, corn: run.purse, split: run.cornBy,
    nums: `<div class="num">${run.score}</div><p class="unit">${run.score === 1 ? 'jump' : 'jumps'}${run.doubled ? ` <span class="twice">${doubledNote(run.doubled)}</span>` : ''}</p>${run.zeros ? `<p class="zero">ZERO${run.zeros > 1 ? ` ×${run.zeros}` : ''}  ·  0.0 cm</p>` : ''}${extra}`,
    share: run.answered?.won ? `Dare ${run.dareName ?? 'them'} back` : 'Dare a friend', again: (run.answered && !run.answered.won) || run.redare ? 'Try again' : 'Go again',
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
  return `🐔 I made ${jumpsText(run.score)} on Cluck Stop${run.style === 'easy' ? '' : ` (${MODES[run.style].name})`}.${close} ${link ? `Same ledges, beat ${jumpsText(run.score)}: ${link}` : 'Beat that.'}`;
}

/* ---------- screens ---------- */

function again() {
  sound.tap();
  duck(1);
  if (run?.rematch) { run.rematch(); return; }
  const fd = run?.friendDare;
  if (fd && run.mode === 'duel' && (fd.from === cloud.me?.uid ? run.redare : true)) { playDare(fd); return; } // theirs: a better go replaces your last
  if (run?.mode === 'duel') beginRun('duel', { seed: run.seed, target: run.target, style: run.style, unit: run.unit });
  else beginRun('endless');
  screen('play');
}

function goHome() {
  duck(1);
  leaveRoom();
  friendsUI.leave();
  if (dare) beginRun('duel', dare); else beginRun('endless');
  $('close-tag').textContent = `${courseStars()} of ${COURSES.length * 3} stars`;
  $('dare').textContent = dare ? `You’ve been dared to beat ${unitText(dare.target, dare.unit)}${dare.style === 'easy' ? '' : ` on ${MODES[dare.style].name}`}${dare.unit === 'points' ? ' (an old points dare)' : ''}` : '';
  const g = dare ? null : nextGoal(store.did);
  $('goal').replaceChildren();
  if (g) { const b = document.createElement('b'); b.textContent = 'Goal: '; $('goal').append(b, `${g.text}  +${g.pay} corn`); }
  for (const b of $('modes').children) {
    const m = b.dataset.mode, on = m === run.style;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', on);
    b.lastChild.textContent = store.bests[m] ? `Best ${store.bests[m]}` : 'New'; // jumps
  }
  $('mode-line').textContent = MODES[run.style].line;
  paintHow();
  const done = store.daily?.key === todayKey();
  $('daily-tag').textContent = done ? `${store.daily.cm} cm` : 'New';
  $('b-daily').classList.toggle('hot', !done);
  $('flock-tag').textContent = `${store.corn} corn`;
  $('b-flock').classList.toggle('hot', done && (nextBird()?.at ?? Infinity) <= store.corn);
  $('b-sfx').classList.toggle('off', !store.sfx);
  $('b-music').classList.toggle('off', !store.music);
  screen('home');
  if (store.seen.jumps === false) { // an old save: say once why the bests start again
    store.seen.jumps = true;
    save();
    setTimeout(() => toast('New scoring: the big number counts jumps. Golds and tricks pay corn'), 700);
  }
}

/** How to play on the home screen: three steps until you have a few runs behind you, then one line and a button that opens them. */
const HOW_RUNS = 3;
let howOpen = false;
function paintHow() {
  const brief = (store.runs ?? 0) >= HOW_RUNS;
  $('hint').classList.toggle('brief', brief && !howOpen);
  $('hint').classList.toggle('open', brief && howOpen);
  $('home').classList.toggle('teach', !brief || howOpen); // a small screen makes room for the steps: no goal line, a smaller title
  $('b-how').textContent = howOpen ? 'Got it' : 'How to play';
  $('b-how').setAttribute('aria-expanded', String(howOpen));
}
$('b-how').addEventListener('pointerdown', (e) => e.stopPropagation());
$('b-how').addEventListener('click', () => { wakeAudio(); sound.tap(); howOpen = !howOpen; $('b-how').blur(); paintHow(); });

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
  if (run.answered?.won && cloud.ready) { const { d, got } = run.answered; run.answered = null; $('b-share').textContent = 'Dare a friend'; dareBack({ ...d, got, won: true }); return; }
  if (run.rematch) { const t = await shareText(`🐔 ${$('o-title').textContent} ${$('o-why').textContent} Cluck Stop ${gameUrl()}`.trim(), run.clip ?? undefined); if (t === 'copied') toast('Copied. Paste it to a friend'); return; }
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
/** Over the edge by this much or less, cm: so close that it gets the slow-motion replay a good stop gets. */
const NEAR_OVER_CM = 1;
const reel = makeReel($('film'));
const marks = []; // flags where toes have stopped

function clearMarks() { for (const m of marks.splice(0)) { scene.remove(m.g); m.g.userData.free(); } }
function mark(color, cm, name = '', goal = false) {
  const g = makeFlag(color);
  scene.add(g);
  const m = { g, cm, color, name, goal };
  marks.push(m);
  return m;
}
function moveMarks() { const back = replay ? 0 : heelCm(); // the film is close enough to see the toes, so there the flags stand at the toes, where a stop is measured
  for (const m of marks) { onPlank(m.g, m.cm + back); m.g.visible = !(replay && replay.shut); } }
/** How far behind the toes (where a stop is measured) your bird's heels are, cm. Every line is drawn that far back, under the heels. */
const heelCm = () => bird.heelBack() * CM_PER_UNIT;
const _lay = [0, 0, 0];
/** For fx.lay: a skid mark laid at m.x when the edge was at m.ref, back on the boards as they are this frame. */
const layAt = (m) => {
  const x = m.x + (cur.ledge.crumble ? 0 : cur.ledge.edge - m.ref), s = x - cur.x;
  _lay[0] = x; _lay[1] = cur.y + cur.top(s); _lay[2] = cur.tilt(s);
  return _lay;
};
/** Stands a flag cm from the edge, on top of the boards (or the grass) as they are this frame, leaning with them. */
function onPlank(o, cm, z = 0) {
  const s = cur.ledge.edge - cm / CM_PER_UNIT;
  o.position.set(wx(s), cur.y + cur.top(s), z);
  o.rotation.z = cur.tilt(s);
}
function markBest() {
  clearMarks();
  const best = store.courses.best[courseKey(run.course)];
  if (best != null) mark('#b98cff', best, 'your best');
  if (run.mark != null) mark('#ff3b3b', run.mark, run.dareName ?? 'Friend', true); // the one this go is about
}

/* ---------- photo finishes: whose stop you are sliding at, handed to finish.js, which shows it ---------- */

store.finish ??= {}; // the closest finish you ever won, near misses, photo finishes
const finish = makeFinish({ scene, sound, buzz, fx, record: store.finish, save, photo: finishPhoto, place: onPlank,
  world: (cm, z, v = new THREE.Vector3()) => { const s = cur.ledge.edge - cm / CM_PER_UNIT; return v.set(wx(s), cur.y + cur.top(s), z); } });
const ME = '#ffe14d'; // your own line, when you have no colour of your own
let finRivals = null, finWas = '', finTop = 0;
const finAt = (cm, z = 0) => {
  const s = cur.ledge.edge - cm / CM_PER_UNIT;
  _v.set(wx(s), cur.y + cur.top(s) + 0.01, z).project(camera);
  return _v.z > 1 ? null : [(_v.x * 0.5 + 0.5) * innerWidth, (-_v.y * 0.5 + 0.5) * innerHeight];
};
/** The stops you are up against on this go: the others' in pass-the-phone, your best and a friend's on a course, the others' on this ledge online. */
function rivalsNow() {
  if (run.mode !== 'close' && !run.pack) return []; // Endless online: the flags of the others' stops on this ledge
  return marks.map((m, i) => ({ id: `m${i}`, cm: m.cm, color: m.color, name: m.name, g: m.g, goal: m.goal }));
}
const LIVE = new Set(['skid', 'settle', 'totter', 'midair', 'lunge', 'falling', 'caught', 'rescue', 'over']);
const safely = (v) => v === 'safe' || v === 'perfect';
function finishFrame(dt) {
  const on = document.body.dataset.screen === 'play' && run && !replay;
  if (on && duo && duo.game === 'bullseye') { // the photo finish counts to the edge; here the gold line is the mark, so it just keeps the flags on the boards
    const L = cur.ledge, marks = duo.players.flatMap((q, k) => (q.st === 'stop' && safely(q.verdict) && duo.flagOf(k) ? [{ id: k, cm: (L.edge - q.stop) * CM_PER_UNIT, color: SIDES[k].color, name: duo.who(k), z: laneZ(k, duo.n), lane: duo.n > 2, g: duo.flagOf(k) }] : []));
    finish.update(dt, { marks, at: finAt, time, heel: Math.min(...duo.birds.map((b) => b.heelBack())) * CM_PER_UNIT });
    return;
  }
  if (on && duo) {
    const L = cur.ledge, n = duo.n, runners = [], rivals = [], heel = Math.min(...duo.birds.map((b) => b.heelBack())) * CM_PER_UNIT; // one length for every lane, so the gaps are true
    duo.players.forEach((q, k) => {
      if (q.st === 'out' || q.st === 'wait') return;
      const z = laneZ(k, n), color = SIDES[k].color, name = duo.robot ? (!k ? 'you' : n > 2 ? duo.name(k) : 'the computer') : duo.far && k === duo.me ? 'you' : duo.name(k), lane = n > 2;
      const final = safely(q.verdict) ? (L.edge - q.stop) * CM_PER_UNIT : null;
      if (q.st === 'stop' && final != null) rivals.push({ id: k, cm: final, color, name, z, lane, g: duo.flagOf(k) });
      runners.push({ id: k, cm: (L.edge - q.s) * CM_PER_UNIT, final, moving: q.st === 'skid', done: q.st === 'stop', fell: q.st === 'fall', color, name, z, lane, heel });
    });
    finish.update(dt, { runners, marks: rivals, at: finAt, time, heel });
    return;
  }
  if (on && state === 'skid' && finWas !== 'skid') { finRivals = rivalsNow(); finTop = Math.round($('under').getBoundingClientRect().bottom + 10); }
  if (on && run.pack && finWas === 'skid' && state !== 'skid' && safely(verdict)) packStop(run.i, roundCm(edgeCm(cur.ledge, stop)));
  finWas = state;
  if (!on || !LIVE.has(state) || !finRivals?.length) { if (!LIVE.has(state)) finRivals = null; finish.update(dt, { at: finAt, time, heel: heelCm() }); return; }
  const L = cur.ledge, p = run.pass, color = p ? SIDES[p.turn].color : ME, name = p ? SIDES[p.turn].name : 'you';
  const runner = { id: 'me', cm: (L.edge - birdS) * CM_PER_UNIT, final: safely(verdict) ? (L.edge - stop) * CM_PER_UNIT : null, moving: state === 'skid', done: state !== 'skid' && safely(verdict), fell: !safely(verdict) && state !== 'skid', color, name, z: 0, heel: heelCm() };
  finish.update(dt, { runners: [runner], marks: finRivals, at: finAt, time, prints: !run.pack, heel: runner.heel, top: finTop });
  if (state === 'settle' && run.alone && finish.busy > 0) settled = Math.max(settled, clock + finish.busy); // let the photo finish be seen
}
/** A picture side on, of two stops and the plank between them, for the photo-finish print. */
function finishPhoto(a, b, lift = null) {
  const L = cur.ledge, y = cur.y, xa = wx(L.edge) - a.cm / CM_PER_UNIT, xb = wx(L.edge) - b.cm / CM_PER_UNIT, cx = (xa + xb) / 2, z = (a.z + b.z) / 2;
  const W = canvas.width, H = canvas.height, sw = Math.min(W, (H * 560) / 520), sh = (sw * 520) / 560, sx = (W - sw) / 2, sy = (H - sh) / 2;
  const span = Math.max(2.6, Math.abs(xa - xb) + 2), aspect = W / H;
  photoCam.aspect = aspect;
  photoCam.fov = 24;
  const d = span / (2 * Math.tan((12 * Math.PI) / 180) * aspect * (sw / W));
  photoCam.position.set(cx + 0.1 * d, y + 0.2 + (lift ?? (a.z !== b.z ? 0.6 : 0.42)) * d, z + 0.9 * d);
  photoCam.lookAt(cx, y + 0.12, z);
  photoCam.updateProjectionMatrix();
  photoCam.updateMatrixWorld();
  if (cur.prize) cur.prize.root.visible = false;
  fx.show(false);
  renderer.render(scene, photoCam);
  fx.show(true);
  if (cur.prize) cur.prize.root.visible = true;
  const img = document.createElement('canvas');
  img.width = 560; img.height = 520;
  img.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, 560, 520);
  const at = (cm, zz = z) => { const s = L.edge - cm / CM_PER_UNIT; _v.set(wx(s), y + cur.top(s) + 0.01, zz).project(photoCam); return [20 + (((_v.x * 0.5 + 0.5) * W - sx) / sw) * 560, 20 + (((-_v.y * 0.5 + 0.5) * H - sy) / sh) * 520]; };
  return { img, at };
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
  banner(course.name, 'intro', run.mark != null ? `A friend stopped ${fmt(run.mark)} cm from the edge` : PIECES[cur.ledge.piece]?.intro[1] ?? 'How close dare you go?'); // a stunt says what to do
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
  take = { ...take, cm, kind: 'safe', rivals: finRivals?.map((m) => ({ cm: m.cm, color: m.color, name: m.name, goal: m.goal })) ?? [], vs: verdictOf(cm, finRivals ?? []) };
  run.photo = takePhoto(cm);
  take.photo = run.photo;
  if (run.pass) { passed(cm); run.show = isZero(cm) || cm <= STARS[2]; go('settle'); return; } // Turns: a stop by a toenail gets its replay, on every phone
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
  if (stampsFor(take.vs)) finish.note(`${fmt(cm)} cm${r.best ? '  ·  New best!' : ''}${r.pay ? `  ·  +${r.pay} corn` : ''}`); // the photo finish says it, once
  else if (isZero(cm)) pop('ZERO!', `0.0 cm · dead on the edge${r.pay ? `  +${r.pay} corn` : ''}`, 'zero');
  else pop(cm < 1 ? 'Unreal!' : cm <= STARS[2] ? 'By a toenail!' : r.best ? 'New best!' : cm <= STARS[1] ? 'So close!' : `${fmt(cm)} cm`, `${r.best || cm <= STARS[1] ? `${fmt(cm)} cm` : `Best ${fmt(r.was)} cm`}${r.pay ? `  +${r.pay} corn` : ''}`, r.best || cm <= STARS[1] ? 'gold' : '');
  run.show = r.best && (up || cm <= STARS[1]) || take.beat || isZero(cm); // worth stopping to watch, and a ZERO always is
  if (isZero(cm)) { store.zeros = (store.zeros ?? 0) + 1; sound.zero(); flashZero(); }
  if (r.best) markBest();
  showScore(true);
  $('t-replay').hidden = false;
  settled = run.show ? 0.75 : 0.95;
  go('settle');
}
function afterClose() {
  if (run.pass) { if (run.show && take && !replay) { run.show = false; startReplay(); } else { run.show = false; nextTurn(); } return; }
  if (run.show) { run.show = false; startReplay(); } else retry();
}
/** Not on the plank. Say by how much, and straight back up. */
function missed(kind) {
  run.tries++;
  const cm = kind === 'fall' ? fall?.over ?? 0 : (cur.ledge.cliff - stop) * CM_PER_UNIT;
  const near = kind === 'fall' && !!take?.photo && run.cause !== 'held' && cm <= NEAR_OVER_CM; // a toenail over: worth the slow-mo
  if (take) take = { ...take, cm, kind, near, rivals: near ? finRivals?.map((m) => ({ cm: m.cm, color: m.color, name: m.name, goal: m.goal })) ?? [] : take.rivals };
  if (run.pass) { passed(null); verdict = 'short'; if (near) { run.cause = ''; startReplay(); return; } nextTurn(); return; }
  if (kind === 'short') sound.cluck(0.7);
  const by = `${fmt(Math.max(0.1, cm))} cm`;
  if (near) { $('t-replay').hidden = false; run.cause = ''; startReplay(); pop('So close!', `Over by ${by}`, 'bad'); return; }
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
  startS = t.from ?? 0; // a best slide of a run may start further on, after a gold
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
  } else r.pace = state === 'totter' && r.near ? 0.3 : state === 'midair' || state === 'totter' ? 0.55 : state === 'falling' && r.near ? 0.7 : 1; // a toenail over: hang there long enough to see it
}
const filmAt = new THREE.Vector3(), filmTo = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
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
  const done = state === 'settle', hanging = r.near && (state === 'totter' || state === 'falling'); // a toenail over the edge
  if (done || hanging) r.big += real;
  if ((done && r.big > 0.5 || hanging) && !r.snapped) { r.snapped = true; r.flash = 1; sound.snap(); }
  if (done && r.big > 1 || hanging && state === 'falling' && clock > 0.45) { r.out += real; r.shut = true; }
  r.flash = Math.max(0, r.flash - real * 3);
  camera.updateMatrixWorld();
  const live = (state === 'skid' || done || (r.near && state === 'totter')) && (r.kind === 'safe' || r.near) && birdS > L.cliff && r.close > 0.8 && !r.out;
  const put = (s, to) => to.set(wx(s), cur.y + 0.02, 0.98).project(camera);
  const stars = starsFor(r.cm), now = (L.edge - birdS) * CM_PER_UNIT, ch = live && r.rivals?.length ? chaseMark(r.rivals, now) : null;
  // A stop is measured at the toes, and the film is close enough to see them: so here every line is at the toes, the
  // ruler, the mark to beat and the flags on the plank (moveMarks), and the toes you see are the ones that count.
  const rival = ch && Math.abs(ch.gap) < 80 ? { at: put(L.edge - ch.mark.cm / CM_PER_UNIT, _c), from: put(birdS, _d), color: ch.mark.color, name: ch.mark.name, ahead: ch.gap < 0, gap: `${ch.gap < 0 ? '+' : ''}${fmtGap(ch.gap)} cm` } : null;
  const over = r.near && (state === 'totter' || birdS > L.edge), zero = r.kind === 'safe' && isZero(r.cm) && done;
  if (zero && !r.zeroed && r.big > 0.5) { r.zeroed = true; sound.zero(); }
  reel.draw(canvas, {
    rival: over ? null : rival,
    time: r.time, title: r.title ?? run.course.name, slow: r.pace < 0.4 && !done, cm: live ? fmt(over ? r.cm : Math.max(0, (L.edge - birdS) * CM_PER_UNIT)) : null, over,
    toes: live ? put(over ? L.edge + r.cm / CM_PER_UNIT : birdS, _a) : null, tip: live ? put(L.edge, _b) : null,
    big: (r.kind === 'safe' || r.near) && !r.out ? r.big : 0, word: r.near ? `${fmt(r.cm)} cm over` : zero ? '0.0' : null, hot: r.near, zero,
    line: r.near ? 'So close!' : zero ? 'Dead on the edge!' : r.kind !== 'safe' ? '' : r.line ?? (r.vs?.kind === 'beat' ? r.vs.text : r.beat ? 'Beat that!' : stars ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : 'from the edge'),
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
  if (r.kind !== 'safe' && !(r.near && r.photo)) { retry(); return; }
  if (r.kind !== 'safe' && run.pass) { verdict = 'fall'; nextTurn(); return; } // pass the phone on: the next player's turn
  if (run.pass) { nextTurn(); return; } // a great stop in Turns: straight on to the next go, nobody waits on a share screen
  if (r.hl) putBack(); // a best slide: the run's own world again, behind the card
  else { startS = 0; go('ready'); prepareLedge(); bird.root.position.set(wx(0) - 0.2, cur.y, 0); } // she waits behind the card
  showReel(r, null);
  filmComing = video;
  const blob = await video;
  if (filmComing === video) filmComing = null;
  if (run === over && document.body.dataset.screen === 'reel') showReel(r, blob);
}
/* ---------- a close duel round, played again: the same film, with everybody in it ---------- */

let duelClip = null; // the latest close round's video, to share at the end of the match
const whoWins = (k) => { const w = duo.who(k); return `${w} ${w === 'You' || w === 'They' ? 'win' : 'wins'}`; };
function startDuelFilm(f) {
  document.body.classList.add('film');
  $('banner').className = '';
  $('pops').replaceChildren();
  const herd = duoPlan.game === 'stampede';
  f.title = `${herd ? 'Ledge' : 'Round'} ${duoPlan.round + 1}`;
  if (f.over) { f.word = `${fmt(f.overCm)} cm over`; f.line = `${duo.who(f.a)}: so close!`; }
  else if (f.level) { f.word = 'Dead level!'; f.line = 'Not a feather between them'; }
  else if (f.zero) { f.word = '0.0'; f.line = `${duo.who(f.a)}: ZERO!`; }
  else { f.word = herd ? `${duo.who(f.a)} closest by ${fmtGap(f.by)} cm` : `${whoWins(f.a)} by ${fmtGap(f.by)} cm`; f.line = f.by < 2 ? 'Photo finish!' : 'Close one!'; } // a Stampede ledge has no winner, only the closest
  f.flash = 0.9; f.out = 0; f.cam = false;
  reel.start();
  sound.tape(true);
}
function endDuelFilm(skipped) {
  document.body.classList.remove('film');
  if (fov !== 30) { fov = 30; camera.fov = 30; camera.updateProjectionMatrix(); }
  reel.stop(!skipped).then((blob) => { if (blob) duelClip = blob; });
}
/** Side on and down low, framing the toes of the two that matter and the edge. Higher with two lanes between them. */
function duelCamera(dt) {
  const f = duo.film, L = cur.ledge, n = duo.n, a = f.a, b = f.b >= 0 ? f.b : f.a;
  const edge = wx(duo.target ?? L.edge), xa = wx(Math.min(f.s[a], L.edge)), xb = wx(Math.min(f.s[b], L.edge)); // Bullseye: the gold line is the mark
  const left = Math.min(xa, xb) - 0.55, right = Math.max(edge + 0.25, xa + 0.6, xb + 0.6);
  const za = laneZ(a, n), zb = laneZ(b, n), mz = (za + zb) / 2, dz = Math.abs(za - zb);
  const span = Math.max(1.8, right - left), view = Math.min(camera.aspect, 9 / 16), far = span / view / 0.4617 + dz * 1.4;
  filmTo.set((left + right) / 2, cur.y + 0.3, mz);
  filmAt.set(0.12 + dz * 0.3, 0.45 + dz * 1.6, 1).normalize().multiplyScalar(far).add(filmTo); // two lanes apart: from high enough that the near bird never hides the far one's feet
  if (!f.cam) { f.cam = true; eye.copy(camera.position); }
  eye.lerp(filmAt, 1 - Math.exp(-5 * dt));
  focus.lerp(filmTo, 1 - Math.exp(-6 * dt));
  camera.position.copy(eye);
  if (Math.abs(fov - 26) > 0.01) { fov = damp(fov, 26, 4, dt); camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.lookAt(focus);
  sun.position.set(focus.x - 6, cur.y + 15, focus.z - 5);
  sun.target.position.set(focus.x, cur.y, focus.z);
}
/** One frame of the duel's film, over the screen and into the video: a ruler from the toes to the edge, the other bird's line, the gap. */
function duelFilm(dt) {
  const f = duo?.film;
  if (!f) return;
  const L = cur.ledge, n = duo.n, a = f.a, b = f.b, ended = f.T >= f.T1;
  if (!f.taped && f.T1 - f.T < 380) { f.taped = true; sound.tape(false); }
  if (ended && f.end > 0.35 && !f.snapped) { f.snapped = true; f.flash = 1; sound.snap(); f.photo = duelPrint(f); }
  if (ended && f.end > 1.15) f.out += dt;
  f.flash = Math.max(0, f.flash - dt * 3);
  camera.updateMatrixWorld();
  const put = (s, k, to) => to.set(wx(s), cur.y + 0.02, laneZ(k, n) + (n > 2 ? 0.22 : 0.4)).project(camera); // the near side of the lane
  const mark = duo.target ?? L.edge, off = (s) => (duo.target != null ? Math.abs(mark - s) : mark - s) * CM_PER_UNIT; // Bullseye: either side of the line
  const over = f.over && f.s[a] >= L.edge - 1e-4, here = off(f.s[a]);
  const cmB = b >= 0 ? off(Math.min(f.s[b], L.edge)) : null, gap = cmB == null ? null : here - cmB, show = !f.out;
  reel.draw(canvas, {
    time: f.time, title: f.title, slow: f.pace < 0.4 && !ended, over, quiet: true,
    cm: show ? fmt(over ? f.overCm : Math.max(0, here)) : null,
    toes: show ? put(over ? L.edge + f.overCm / CM_PER_UNIT : f.s[a], a, _a) : null, tip: show ? put(over ? L.edge : mark, a, _b) : null,
    rival: show && !ended && !over && b >= 0 && f.T >= f.from[a] && Math.abs(gap) < 80 ? { at: put(Math.min(f.s[b], L.edge), b, _c), from: put(f.s[a], a, _d), color: SIDES[b].color, name: duo.who(b), ahead: gap < 0, gap: `${gap < 0 ? '+' : ''}${fmtGap(gap)} cm` } : null,
    big: ended && f.end > 0.35 && !f.out ? f.end - 0.35 : 0, word: f.word, hot: f.over, line: f.line, zero: !!f.zero && !f.over,
    flash: f.flash, photo: f.out > 0 ? f.photo : null, out: f.out,
  });
}
/** The print at the end of a duel's film: both stops side on, a line at each one's toes, and the gap. */
function duelPrint(f) {
  const n = duo.n, b = f.b >= 0 ? f.b : f.a, bull = duo.target != null, L = cur.ledge;
  const cmOf = (k) => (f.over && k === f.a ? -f.overCm : bull ? (L.edge - f.s[k]) * CM_PER_UNIT : f.cms[k]);
  const A = { cm: cmOf(f.a), z: laneZ(f.a, n) }, B = { cm: cmOf(b), z: laneZ(b, n) }, shot = finishPhoto(A, B, A.z !== B.z ? 1.25 : null);
  const out = document.createElement('canvas');
  out.width = 600; out.height = 740;
  const q = out.getContext('2d');
  q.fillStyle = '#fff'; q.fillRect(0, 0, 600, 740);
  q.drawImage(shot.img, 20, 20, 560, 520);
  const lines = [[f.a, A], ...(f.b >= 0 ? [[f.b, B]] : [])].map(([k, m]) => [...shot.at(m.cm, m.z + (n > 2 ? 0.22 : 0.4)), SIDES[k].color]);
  q.lineCap = 'round';
  if (bull) { // the gold line they were all aiming at
    const [gx] = shot.at((L.edge - duo.target) * CM_PER_UNIT, (A.z + B.z) / 2);
    q.setLineDash([14, 10]);
    for (const [s, lw] of [['#2a1a3a', 8], ['#ffd23a', 4]]) { q.strokeStyle = s; q.lineWidth = lw; q.beginPath(); q.moveTo(gx, 30); q.lineTo(gx, 530); q.stroke(); }
    q.setLineDash([]);
  }
  for (const [x, y, col] of lines) for (const [s, lw] of [['#2a1a3a', 9], [col, 5]]) { q.strokeStyle = s; q.lineWidth = lw; q.beginPath(); q.moveTo(x, 40); q.lineTo(x, Math.min(520, y + 50)); q.stroke(); }
  if (lines.length > 1) {
    const [[ax, ay], [bx, by]] = lines, yb = Math.min(500, Math.max(ay, by) + 40);
    for (const [s, lw] of [['#2a1a3a', 11], [f.over ? '#ff8a7a' : '#58e05a', 6]]) { q.strokeStyle = s; q.lineWidth = lw; q.beginPath(); q.moveTo(ax, yb); q.lineTo(bx, yb); q.stroke(); }
  }
  q.fillStyle = '#2a1a3a'; q.textAlign = 'center';
  q.font = '50px "Titan One", sans-serif'; q.fillText(f.over ? 'SO CLOSE' : f.zero ? 'ZERO' : bull ? 'BULLSEYE' : 'PHOTO FINISH', 300, 618);
  q.font = '700 30px "Baloo 2", sans-serif'; q.fillText(`${f.word}  ·  Cluck Stop`, 300, 684);
  return out;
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
  if (r.hl) { bestSheet(blob); return; }
  $('r-list').hidden = false;
  $('r-again').textContent = 'Go again';
  const over = r.kind !== 'safe'; // a toenail over the edge: the film is just as worth sharing
  $('r-title').textContent = over ? `${fmt(r.cm)} cm over!` : r.beat ? 'You beat them!' : `${fmt(r.cm)} cm`;
  $('r-line').textContent = over ? `${run.course.name}  ·  So close. Once more?` : `${run.course.name}  ${'★'.repeat(n)}${'☆'.repeat(3 - n)}${r.r?.pay ? `  +${r.r.pay} corn` : ''}`;
  $('r-dare').hidden = over;
  $('r-share').textContent = blob ? 'Share video' : 'Share photo';
  $('r-list').firstChild.textContent = run.test ? 'Edit course' : run.friendDare ? 'Dares' : 'Courses'; // a dare goes back to the dares
  $('r-list').querySelector('.fr-badge').classList.toggle('mute', !run.friendDare);
  if (run.friendDare) friendsUI.count();
  screen('reel');
}
const picture = async () => filmBlob ?? await filmComing ?? await new Promise((ok) => shown.photo.toBlob(ok, 'image/png'));
click('r-share', async () => {
  if (shown?.hl) { shareBest(); return; }
  const over = shown.kind !== 'safe', best = store.courses.best[courseKey(run.course)];
  const link = gameUrl(courseHash(run.course, over ? best ?? null : shown.cm));
  const r = await shareText(over ? `🐔 ${fmt(shown.cm)} cm over the edge on ${run.course.name}. So close! ${link ? `Can you stay on? ${link}` : ''}`.trim() : `🐔 ${fmt(shown.cm)} cm from the edge on ${run.course.name}. ${link ? `Your turn: ${link}` : 'Beat that.'}`, await picture());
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
click('r-again', () => { if (shown?.hl) { if (run.pack) screen('over'); else again(); return; } screen('play'); go('ready'); });
click('r-list', () => (shown?.hl ? screen('over') : leaveCourse()));
click('r-home', goHome);
click('t-back', leaveCourse);
click('t-replay', () => { if (['ready', 'drop', 'settle'].includes(state)) startReplay(); });

/* ---------- your best slide of a run, from the end card: that ledge built again, out of sight, and the same film (highlight.js) ---------- */

const slides = makeBest(store);
let aside = null; // the run's own world, put aside while its best slide plays
const OFF_X = 2000; // far beyond what the camera can see (90), so the run's ledges never show in the film
function playBest() {
  const h = slides.best, pk = run?.pack;
  if (!h?.photo || slides.run !== run || replay || aside || state !== 'over') return;
  const rivals = []; // Endless online: the others' stops on that ledge. Alone: your best slide ever, to beat
  if (pk) for (let k = 0; k < pk.n; k++) { const cm = k === pk.me ? null : pk.bots.has(k) ? (pk.line[k].score > h.i ? pk.plans[k].ledges[h.i]?.cm : null) : pk.stops[k][h.i]; if (cm != null) rivals.push({ cm, color: SIDES[k].color, name: packName(k) }); }
  else if (slides.was) rivals.push({ cm: slides.was.cm, color: '#b98cff', name: 'best ever' });
  const L = ledgeFor(h.i), vs = verdictOf(h.cm, rivals);
  aside = { run, cur, next, voyage, marks: marks.splice(0), eye: eye.clone(), focus: focus.clone(), bird: [bird.root.visible, bird.root.position.clone(), bird.root.rotation.clone()], fox: fox.root.visible,
    fields: { alone: run.alone, i: run.i, away: run.away, left: run.left, feathers: run.feathers, lead: run.lead, cause: run.cause, fuse: run.fuse },
    g: { state, clock, verdict, stop, birdS, startS, fall, big, grow, rest, foxS, foxPose, take } };
  for (const m of aside.marks) m.g.removeFromParent();
  for (const l of [cur, next]) if (l) l.group.visible = false;
  Object.assign(run, { alone: true, i: h.i, away: h.i + 1, left: null, feathers: 0, lead: h.lead, fuse: null }); // as a Close Call: nothing scores, the fox only runs behind
  next = voyage = null;
  cur = buildLedge(L, run.seed);
  if (h.fever) cur.setFever(); else if (h.painted) cur.paint();
  cur.place((aside.cur?.x ?? 0) + OFF_X, aside.cur?.y ?? 0);
  scene.add(cur.group);
  setBiome(cur.biome, true);
  for (const m of rivals) mark(m.color, m.cm, m.name);
  fox.root.visible = true; foxS = -2.35; foxPose = 'run';
  rest = null;
  take = { n: h.n, phase: h.phase, from: h.from, cm: h.cm, kind: 'safe', photo: h.photo, rivals, vs, hl: true, title: placeOf(h), line: pk && vs?.kind === 'beat' ? vs.text : slides.filmLine() };
  screen('play');
  startReplay();
}
/** Back to the run as it ended, behind the card. */
function putBack() {
  const a = aside;
  if (!a) return;
  aside = null;
  clearMarks();
  cur?.dispose();
  ({ cur, next, voyage } = a);
  for (const l of [cur, next]) if (l) l.group.visible = true;
  for (const m of a.marks) { scene.add(m.g); marks.push(m); }
  Object.assign(a.run, a.fields);
  ({ state, clock, verdict, stop, birdS, startS, fall, big, grow, rest, foxS, foxPose, take } = a.g);
  [bird.root.visible] = a.bird; bird.root.position.copy(a.bird[1]); bird.root.rotation.copy(a.bird[2]);
  fox.root.visible = a.fox;
  eye.copy(a.eye); focus.copy(a.focus); camera.position.copy(eye); camera.lookAt(focus);
  if (cur) setBiome(cur.biome, true);
}
/** A best slide still playing is cut short: a new run, or the end card is wanted now. */
function dropBest() {
  if (!aside) return;
  if (replay?.hl) {
    replay = null;
    reel.stop(false);
    screech(0);
    document.body.classList.remove('film');
    if (fov !== 30) { fov = 30; camera.fov = 30; camera.updateProjectionMatrix(); }
    VIEW.copy(VIEW_PLAY);
  }
  putBack();
}
/** The sheet after the film: share or save it, back to the card, or straight into another run. */
function bestSheet(blob) {
  const t = slides.sheet(slides.best), pk = !!run.pack;
  $('r-title').textContent = t.title;
  $('r-line').textContent = t.line;
  $('r-dare').hidden = true;
  $('r-list').hidden = pk; // Endless online: the table is where the rematch is
  $('r-list').firstChild.textContent = 'Back';
  $('r-list').querySelector('.fr-badge').classList.add('mute');
  $('r-again').textContent = pk ? 'Back to the table' : $('b-again').textContent;
  $('r-share').textContent = blob ? 'Share video' : 'Share photo';
  screen('reel');
}
async function shareBest() {
  const h = slides.best;
  if (!h) return;
  const link = run.pack || run.mode === 'daily' ? '' : gameUrl(dareHash(run.seed, run.score, run.style));
  const r = await shareText(slides.share(h, link), await picture());
  if (r === 'copied') toast('Copied. Use Save for the video');
  if (r === 'failed') toast('Couldn’t share from here');
}
click('o-pic', () => {
  if (run?.photo && slides.run === run && slides.best?.photo === run.photo) { playBest(); return; }
  toast(run?.photo ? 'That stop took a feather flap, so it has no replay' : 'No stop on the plank this time. Land one next run and you can watch it here');
});

function leaveCourse() {
  if (run.test) { build(run.course); return; }
  if (run.pass) { showParty(run.pass.net ? null : 'pass'); return; }
  if (run.friendDare && cloud.ready) { goHome(); openFriends('inbox'); return; } // from a dare, back to the dares
  showCourses();
}
click('b-dares', () => { sound.tap(); goHome(); openFriends('inbox'); });
function showCourses() {
  wakeCamera();
  goHome();
  fillCourses({ play: (c) => playCourse(c), build });
  screen('courses');
  showNext();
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
let backTo = null; // { on: the sheet, go: back to the one that opened it }
for (const b of document.querySelectorAll('.sheet .close')) b.addEventListener('click', () => { sound.tap(); const to = backTo?.on === document.body.dataset.screen ? backTo.go : goHome; backTo = null; to(); });

/* ---------- playing together ---------- */

/**
 * Together, in one flow: first where and with whom (the list), then only the choices that count there, set once, and one big
 * button. Online, that button makes the room, and the room never asks again. friend: a live invite to send once it's made.
 */
let place = null; // 'online', 'duel' (this phone), 'robot', 'pass', or null: the list
const PLACE_TITLE = { online: 'Play online', duel: 'This phone', robot: 'The computer', pass: 'Pass the phone' };
function showParty(to = null, friend = null) {
  goHome();
  screen('party');
  inviting = friend;
  showPlace(to);
}
function showPlace(to) {
  place = typeof to === 'string' && PLACE_TITLE[to] ? to : null;
  $('p-list').hidden = $('p-join').hidden = !!place;
  $('p-pick').hidden = $('p-back').hidden = !place;
  $('p-title').textContent = place ? PLACE_TITLE[place] : 'Play together';
  $('n-invite').hidden = place !== 'online';
  $('p-go').hidden = !place || place === 'online';
  $('n-invite').textContent = inviting ? `Invite ${inviting.name}` : 'Invite friends';
  $('p-go').textContent = place === 'pass' ? 'Start passing' : 'Start';
  if (!place) $('n-input').value = '';
  paintSetup();
  setupNote();
  friendsUI.online();
  if (place === 'online') { warmUp(); if (store.cloud) cloud.start().then(() => friendsUI.online(), () => {}); }
}
for (const b of document.querySelectorAll('#p-list [data-play]')) {
  b.addEventListener('click', () => {
    wakeAudio();
    sound.tap();
    const how = b.dataset.play;
    if (how === 'far') { showCourses(); toast('Land one, then tap Challenge'); } else showPlace(how);
  });
}
click('p-back', () => { inviting = null; showPlace(null); });
click('p-go', () => { if (place === 'pass') startPass(setupOf(store).seats); else if (place === 'robot') startComputer(); else if (place === 'duel') startDuo(false); });
/** Other birds for the other players: yours if you have them. */
const crew = (n) => { const all = [store.bird]; for (const id of ['hen', 'penguin', 'duck', 'flamingo', 'hen', 'penguin']) if (all.length < 4 && !(all.length === 1 && id === 'hen') && !all.includes(id)) all.push(id); return all.slice(0, n); };
/** The game, how long a match is and which floors, chosen once on Together, kept for next time. */
const paintSetup = bindSetup($('p-setup'), store, save, () => { sound.tap(); setupNote(); }, () => place);
/** What the picked game is, so the difference between them is plain. */
function setupNote() { $('p-setup-line').textContent = place ? blurb(setupOf(store), place) : ''; }

/** Every round its own run, plank, speed, world and floor, the same on every phone (duo.js). */
const duoLedge = () => duoLedgeOf(duoPlan);
let duoPlan = null; // { seed, round, floor, decider, to, mix }: the same on every phone
/** far: { me, n, birds, names, wins, out } for players on other phones. */
function startDuo(robot, far = null, seats = 2) { // seats: more birds on this one phone (tests)
  duoRobot = robot;
  finish.forget();
  if (!far || !duoPlan?.round) duelClip = null; // a new match: no replay of the last one
  duck(1);
  if (!far) { const s = setupOf(store), seed = newSeed(); duoPlan = { round: 0, floor: firstFloor(seed, s.mix), seed, decider: false, to: s.to, mix: s.mix, botRule: 2 }; }
  duoPlan.game = gameOf(far ? duoPlan.game : setupOf(store).game);
  if (!far && duoPlan.game === 'stampede' && duoPlan.mix !== 'crazy') duoPlan.floor = []; // a Stampede starts on plain grass, to get going
  if (robot && !far && (duoPlan.game === 'knockout' || duoPlan.game === 'stampede')) seats = 4; // against the computer: you and three computer birds
  else if (!robot && !far && seats === 2) seats = setupOf(store).seats; // on this phone: a strip of the screen each, up to four
  const { seed } = duoPlan, to = duoPlan.to ?? DUO_WINS;
  document.body.classList.remove('picking');
  $('banner').className = '';
  beginRun('duo', { seed });
  screen('play');
  fox.root.visible = false;
  duo = makeDuo({
    scene, cur: () => cur, sound, screech, buzz, fx, pop, banner, toast, pads: $('pads'), bird, robot, contraptions, pace: () => finish.pace, beating: () => finish.beating,
    bots: far?.bots, others: far ? far.birds : [null, ...crew(seats).slice(1)], names: far?.names, n: far?.n ?? seats, to, out: far?.out,
    plan: () => duoPlan, wins: far?.wins, cards: showCards, chosen: pickCard, react, filmStart: startDuelFilm, filmEnd: endDuelFilm, zero: () => { sound.zero(); flashZero(); },
    game: duoPlan.game, ko: far?.ko, koRule: far ? duoPlan.koRule : 2, hp: far?.hp, spring: () => cur.spring?.(),
    far: far && { me: far.me, host: room.host, send: room.send, here: room.here, get rtt() { return room?.rtt ?? 0; } },
    next(floor, by) {
      document.body.classList.remove('picking');
      const d = duo;
      duo = null; // keep it through the change of ledge
      duoPlan = { ...duoPlan, round: duoPlan.round + 1, floor, decider: d.game === 'knockout' ? d.final : d.game === 'stampede' ? false : isDecider(d.wins, to, d.out) };
      beginRun('duo', { seed });
      duo = d;
      d.begin();
      const what = d.game === 'bullseye' && duoPlan.round < 3 ? 'The gold line moved' : roundLine(cur.ledge), and = (t) => (what ? `${t} · ${what}` : t);
      if (duoPlan.decider) banner('Decider!', 'intro', `${floorName(floor)}, and a shorter plank`); else if (duoPlan.mix === 'plain') banner(`Round ${duoPlan.round + 1}`, 'intro', and(d.wins.join(' : '))); else banner(floorName(floor), 'intro', and(by < 0 ? 'Go again' : `${robot ? ['You', 'The computer'][by] : far ? d.who(by) : SIDES[by].name} picked it`));
      if (d.game === 'knockout') { // a knockout round is about who is left, not who picked the floor
        const left = d.out.filter((o) => !o).length;
        banner(d.n === 2 ? 'Sudden death!' : d.final ? 'Final!' : `${left} birds left`, 'intro', d.final ? `${floorName(floor)}, the last two, and a shorter plank` : `${floorName(floor)} · the worst bird is out`);
      }
      if (d.game === 'stampede') herdBanner(d, floor);
      teachAir(floor);
      if (far && room?.host) welcomeBack();
    },
    over(champion, wins) {
      if (far) { farOver(champion, wins); return; }
      if (duoPlan.game === 'knockout') { koOver(champion, robot); return; }
      if (duoPlan.game === 'stampede') { herdOver(champion, robot); return; }
      const name = robot ? (champion ? 'The computer wins' : 'You win!') : `${SIDES[champion].name} wins!`;
      finishParty(name, champion || !robot ? `First to ${to}.` : 'It wants a rematch.', `<div class="num">${wins[0]} : ${wins[1]}</div>`, [], () => startDuo(robot));
    },
  });
  duo.begin();
  const how = to === 1 ? 'One round, winner takes all' : `First to ${to}`, floor = duoPlan.floor.length ? floorName(duoPlan.floor) : '';
  if (far) banner(`You are ${SIDES[far.me].name}`, 'intro', `${floor || 'Grass'} · ${how}`);
  else banner(floor || (robot ? 'You against it' : 'One side each'), 'intro', `${robot ? 'Hold, wait for GO, let go' : `${duo.n > 2 ? 'Everyone' : 'Both'} hold, wait for GO, let go`}. ${how}`);
  if (duoPlan.game === 'stampede') { // endless: hearts, not wins
    const title = 'Stampede!', line = `${robot ? 'You and 3 computer birds. ' : ''}${HEARTS} hearts each. Fall or stop short: lose one`;
    banner(far ? `You are ${SIDES[far.me].name}` : title, 'intro', far ? `Stampede · ${line}` : `${line}. Gold wins one back`);
  } else if (duoPlan.game !== 'classic') { // a new game says what it is about, every time it starts
    const ko = duoPlan.game === 'knockout', sudden = ko && duo.n === 2, title = !ko ? 'Bullseye!' : sudden ? 'Sudden death!' : 'Knockout!';
    const line = !ko ? 'Stop on the gold line. Short or long, closest to it wins' : sudden ? 'One round, closest wins it all' : `${robot ? 'You and 3 computer birds. ' : ''}Worst bird each round is out`;
    banner(far ? `You are ${SIDES[far.me].name}` : title, 'intro', far ? `${title.slice(0, -1)} · ${line}` : `${line}. ${!ko ? how : 'Last bird standing wins'}`);
  }
  if (far) $('banner').style.color = SIDES[far.me].color;
  teachAir(duoPlan.floor);
}
/**
 * Crazy floors: what to do on a trampoline, a net, a portal or a loop, said at the bottom the first three times each one
 * turns up in a duel, so nobody has to work it out mid-air.
 */
function teachAir(floor) {
  const kind = (floor ?? []).find((f) => AIRBORNE.includes(f) && (store.airTips?.[f] ?? 0) < 3);
  if (!kind) return;
  store.airTips = { ...(store.airTips ?? {}), [kind]: (store.airTips?.[kind] ?? 0) + 1 };
  save();
  setTimeout(() => { if (duo && document.body.dataset.screen === 'play') toast(AIR_TIPS[kind]); }, 1300);
}
/** A Stampede's next ledge: which one, how many are left, and a cheer every ten. A new world every few ledges says so. */
function herdBanner(d, floor) {
  const at = duoPlan.round + 1, left = d.out.filter((o) => !o).length, place = duoPlan.round % HERD_WORLD === 0 ? `${cur.biome?.name ?? 'A new world'} · ` : '';
  banner(at % 10 === 0 ? `Ledge ${at}!` : `Ledge ${at}`, 'intro', `${place}${floor.length ? floorName(floor) : 'Grass'} · ${left} ${left === 1 ? 'bird' : 'birds'} left`);
  if (at % 10 === 0) { sound.goal?.(); fx.confetti(cur.x + cur.ledge.cliff, cur.y + 1, 0, 30); }
}
/**
 * The end of a Stampede on this phone. Against the computer it ends when you are out: how far you got, your best, and who
 * was still going. With friends on this phone, the last bird standing.
 */
function herdOver(champion, robot) {
  const n = duo.n, rows = stampedeStandings(champion, duo.wins, duo.ko, n), names = SIDES.slice(0, n).map((s) => s.name);
  if (!robot) { finishParty(`${SIDES[champion].name} wins!`, `Last bird standing, on ledge ${duoPlan.round + 1}.`, podiumHtml(duo.wins, names, [], -1, rows), [], () => startDuo(false)); return; }
  const mine = duo.ko.find((o) => o.k === 0), cleared = mine ? mine.round : duoPlan.round + 1, best = store.herdBest ?? 0, fresh = cleared > best;
  if (fresh) { store.herdBest = cleared; save(); }
  const title = champion === 0 ? 'You win!' : `Out on ledge ${cleared + 1}`;
  const why = `${cleared} ${cleared === 1 ? 'ledge' : 'ledges'}, ${duo.wins[0]} points. ${fresh ? (best ? 'New best!' : 'Your first best. Beat it!') : `Your best: ${best} ledges.`}`;
  finishParty(title, why, podiumHtml(duo.wins, names, [], 0, rows), [], () => startDuo(true));
}
/** The end of a Knockout on this phone: the last bird standing, then everybody in the order they went out, last one out second. */
function koOver(champion, robot) {
  const n = duo.n, rows = koStandings(champion, duo.ko, n), names = SIDES.slice(0, n).map((s) => s.name), you = rows.find((r) => r.k === 0);
  const title = !robot ? `${SIDES[champion].name} wins!` : champion ? `${SIDES[champion].name} wins` : 'You win!';
  const why = robot && champion ? `Last bird standing. You came ${['', '1st', '2nd', '3rd', '4th'][you?.place] ?? 'last'}.` : 'Last bird standing!';
  finishParty(title, why, podiumHtml(duo.wins, names, [], robot ? 0 : -1, rows), [], () => startDuo(robot));
}

/* Whoever did worst picks the next floor. */
function showCards(list, chooser, yours) {
  const name = duoRobot ? (!chooser ? 'You pick' : duo.n > 2 ? `${SIDES[chooser].name} picks` : 'The computer picks') : duo.far ? (yours ? 'You pick' : duo.n === 2 ? 'They pick' : `${duo.name(chooser)} picks`) : `${SIDES[chooser].name} picks`;
  $('k-title').textContent = `${name} the next floor`;
  $('k-title').style.color = SIDES[chooser].color;
  $('k-list').replaceChildren(...list.map((f, i) => {
    const b = document.createElement('button'), s = document.createElement('i'), c = floorColors(f);
    s.style.background = c.length > 1 ? `linear-gradient(90deg,${c.map((x, k) => `${x} ${(100 * k) / c.length}% ${(100 * (k + 1)) / c.length}%`).join(',')})` : c[0];
    b.append(s, floorName(f));
    b.disabled = !yours;
    b.onclick = () => duo?.choose(i);
    return b;
  }));
  document.body.classList.add('picking');
}
function pickCard(i) { [...$('k-list').children].forEach((b, k) => { b.disabled = true; b.classList.add(k === i ? 'on' : 'off'); }); }

/* Quick reactions, over the bird of whoever sent them, in every online game. The built-in ones go as their number (an older
   game knows the first five and ignores the rest); your own go as the emoji itself, checked by emotes.js on every phone. */
const REACTIONS = ['😂', '🔥', '😱', '😎', '🐔', '😠'];
const REACT_NAMES = ['Laugh', 'Fire', 'Shock', 'Cool', 'Chicken', 'Angry'];
const bubbles = SIDES.map(() => { const b = document.createElement('div'); b.className = 'bubble'; $('reacts').before(b); return b; });
/** Your lane in the online game being played, or -1: not online, or not playing. */
function chatLane() {
  if (!room || room.local) return -1; // against the computer there is nobody to talk to
  if (document.body.dataset.screen !== 'play') return roomChat() ? myLane() : -1; // the room before and after a game
  return duo?.far ? duo.me : run?.pass?.net ? run.pass.net.me : run?.pack ? run.pack.me : -1;
}
/* The room before a game (seats, invites) and after it (results, rematch): the same bar, quick phrases and a chat log. */
let lobbyPeople = [], lobbyYou = null; // who is in the room as the host last said ('l'), and your seat in it
/** In the room, with somebody to talk to: before the game (the lobby is up) or after it (the results of an online game). */
function roomChat() {
  if (!room?.up) return false;
  const on = document.body.dataset.screen;
  if (on === 'online') return !$('n-lobby').hidden && lobbyPeople.length > 1;
  return on === 'over' && !!(lastInfo || run?.pack);
}
const chatN = () => (document.body.dataset.screen !== 'play' ? (document.body.dataset.screen === 'online' ? lobbyPeople.length : lastInfo?.n ?? (run?.pack ? run.pack.n : 0))
  : duo?.far ? duo.n : run?.pass?.net ? run.pass.n : run?.pack ? run.pack.n : 0);
function chatName(k) {
  if (k === chatLane()) return 'You';
  if (document.body.dataset.screen === 'online') return lobbyPeople[k]?.name ?? SIDES[k]?.name ?? 'Them';
  return duo?.far ? duo.who(k) : run?.pass?.net ? pname(k) : run?.pack ? packName(k) : nameOf(k);
}
/** Lane k's bird, if it is on screen: in Turns whoever's go it is, in Endless and the races your own or their ghost. */
function chatBird(k) {
  if (document.body.dataset.screen !== 'play') return null; // in the room: by their name instead (roomRow)
  if (specView.on) return specView.k === k ? specView.root : null; // spectating: the bird you watch
  if (run?.pack && cheersMe(k)) return bird.root; // a spectator cheering you on: over your own bird
  if (duo?.far) return duo.birds[k]?.root;
  if (run?.pass?.net) return run.pass.turn === k ? bird.root : null;
  if (k === chatLane()) return bird.root;
  return run?.pack ? ghosts.rootOf(k) : null;
}
/** what: the number of a built-in one, or one emoji. */
function react(k, what) {
  const e = Number.isInteger(what) ? REACTIONS[what] : isEmote(what) ? what : null, b = bubbles[k];
  if (!e || !b || k >= chatN()) return;
  b.textContent = e;
  b.classList.remove('say');
  b.dataset.name = chatName(k); // shown under it when their bird isn't on screen
  b.t = 1.7;
  b.classList.remove('show');
  void b.offsetWidth;
  b.classList.add('show');
  logChat(k, e, 'emoji');
  if (what === 5) sound.grumble(); else sound.cluck(Number.isInteger(what) ? [1.5, 1.2, 1.8, 0.8, 1][what] : 1.1);
}
/** A quick phrase (phrases.js), as a speech bubble by their bird or name. i: its number in the list, checked. */
function say(k, i) {
  const t = phraseOf(i), b = bubbles[k];
  if (!t || !b || k >= chatN()) return;
  b.textContent = t;
  b.classList.add('say');
  b.dataset.name = chatName(k);
  b.t = 2.6;
  b.classList.remove('show');
  void b.offsetWidth;
  b.classList.add('show');
  logChat(k, t, 'phrase');
  sound.cluck(1.3);
}
/* The chat log: what was said in the room, for whoever looked away. One line shows; tap it for the rest. */
const chatLog = makeChatLog(30);
const logBox = Object.assign(document.createElement('div'), { id: 'chatlog' });
logBox.setAttribute('role', 'log');
logBox.setAttribute('aria-label', 'Chat');
document.body.append(logBox);
let logPainted = -1;
function logChat(k, what, kind) {
  if (!room || !Number.isInteger(k) || k < 0) return;
  chatLog.add(k, chatName(k), what, kind);
  paintLog();
}
function paintLog() {
  if (logPainted === chatLog.seq) return;
  logPainted = chatLog.seq;
  const list = chatLog.list.slice(-12);
  logBox.replaceChildren(...list.map((e) => {
    const li = document.createElement('p'), b = document.createElement('b');
    li.style.setProperty('--p', SIDES[e.k]?.color ?? '#888');
    b.textContent = e.name;
    li.append(b, ` ${e.what}${e.times > 1 ? ` ×${e.times}` : ''}`); // text only: names and phrases are never markup
    return li;
  }));
  logBox.hidden = !list.length;
  logBox.scrollTop = logBox.scrollHeight;
}
logBox.addEventListener('click', () => { logBox.classList.toggle('open'); logBox.scrollTop = logBox.scrollHeight; });
/** Bird k is out and watching you (Endless online): their reactions go over your own bird. */
const cheersMe = (k) => { const pk = run?.pack; return !!pk && !pk.mine && k !== pk.me && !!pk.line[k]?.out && pk.watch?.[k] === pk.me; };
/** Lane k's name in the room as shown, for a bubble by it: the seats before the game, the results after. */
function roomRow(k) {
  const on = document.body.dataset.screen;
  if (on === 'online') return $('n-players').children[k] ?? null;
  if (on === 'over') return $('o-nums').querySelector(`[data-k="${k}"]`);
  return null;
}
/* With three or four birds, each wears its name so you can tell who is who in the crowd. */
const tags = SIDES.map((s) => { const t = document.createElement('div'); t.className = 'tag'; t.style.setProperty('--p', s.color); $('reacts').before(t); return t; });
let hintRoom = null;
function moveBubbles(dt) {
  const chat = chatLane() >= 0;
  if (chat !== document.body.classList.contains('chat')) {
    document.body.classList.toggle('chat', chat);
    if (!chat) closePicker();
    else if (room !== hintRoom) { hintRoom = room; store.seen.emoHint = (store.seen.emoHint ?? 0) + 1; save(); } // the first few online games: "Add your own!"
    addHint.hidden = !!store.seen.emoAdd || (store.seen.emoHint ?? 0) > 3;
  }
  const inRoom = chat && roomChat();
  if (chat) fitBar();
  if (inRoom !== document.body.classList.contains('roomchat')) { document.body.classList.toggle('roomchat', inRoom); if (!inRoom) { logBox.classList.remove('open'); closeSay(); } }
  if (!chat && sayBox.classList.contains('show')) closeSay();
  tags.forEach((t, k) => {
    const root = duo?.birds[k]?.root, on = !!root?.visible && duo.n > 2 && document.body.dataset.screen === 'play' && !bubbles[k].t;
    t.classList.toggle('show', on);
    if (!on) return;
    const name = duo.who(k);
    if (t.textContent !== name) t.textContent = name;
    _v.copy(root.position); _v.y += 1.15 + (k % 2) * 0.3; _v.project(camera);
    t.style.left = `${Math.max(30, Math.min(innerWidth - 30, (_v.x * 0.5 + 0.5) * innerWidth))}px`;
    t.style.top = `${Math.max(80, (-_v.y * 0.5 + 0.5) * innerHeight)}px`;
  });
  const n = chatN();
  bubbles.forEach((b, k) => {
    if (!b.t) return;
    b.t = Math.max(0, b.t - dt);
    if (!b.t || k >= n) { b.t = 0; b.classList.remove('show'); return; }
    const root = chatBird(k), seen = !!root?.visible, row = !seen ? roomRow(k) : null, rr = row?.getBoundingClientRect();
    b.classList.toggle('cheer', seen && root === bird.root && k !== chatLane()); // a spectator's cheer over your bird, with their name
    if (rr?.width) { // in the room: by their name in the list
      b.classList.remove('top');
      b.classList.add('row');
      b.style.left = `${Math.max(40, Math.min(innerWidth - 40, rr.left + Math.min(rr.width - 70, 170)))}px`;
      b.style.top = `${Math.max(40, rr.top + 8)}px`;
      return;
    }
    b.classList.remove('row');
    if (seen !== !b.classList.contains('top')) b.classList.toggle('top', !seen);
    if (!seen) { // up top, with their name: over their chip in Endless and races, else a place each
      const chip = run?.pack ? $('pack').children[k] : null, r = chip?.getBoundingClientRect();
      b.style.left = `${Math.max(40, Math.min(innerWidth - 40, r?.width ? r.left + r.width / 2 : ((k + 0.5) / n) * innerWidth))}px`;
      b.style.top = '';
      return;
    }
    _v.copy(root.position); _v.y += 1.35; _v.project(camera);
    b.style.left = `${Math.max(34, Math.min(innerWidth - 34, (_v.x * 0.5 + 0.5) * innerWidth))}px`;
    b.style.top = `${Math.max(90, (-_v.y * 0.5 + 0.5) * innerHeight)}px`;
  });
}
let reactAt = 0;
function sendReact(what) {
  const me = chatLane();
  if (me < 0 || performance.now() - reactAt < 450 || !(Number.isInteger(what) ? REACTIONS[what] : isEmote(what))) return;
  reactAt = performance.now();
  react(me, what);
  room.send('e', what, me);
}
// The bar: the built-in ones and your own scroll along; + stays put at the end. Room is left on the right for the mic.
const reactStrip = Object.assign(document.createElement('div'), { className: 'rx-strip' });
const addWrap = Object.assign(document.createElement('span'), { className: 'rx-plus' });
const addBtn = Object.assign(document.createElement('button'), { className: 'rx-add', textContent: '+' });
const addHint = Object.assign(document.createElement('span'), { className: 'rx-hint', textContent: 'Add your own!', hidden: true });
addBtn.setAttribute('aria-label', 'Add your own');
addWrap.append(addHint, addBtn);
$('reacts').append(reactStrip, addWrap);
function reactButton(text, what, label, own) {
  const b = document.createElement('button');
  b.textContent = text;
  b.setAttribute('aria-label', label);
  b.onclick = () => { if (b.long) { b.long = false; return; } sendReact(what); };
  if (!own) return b;
  b.className = 'rx-own';
  let timer = 0; // a long press: change it, or remove it
  b.addEventListener('pointerdown', () => { b.long = false; clearTimeout(timer); timer = setTimeout(() => { b.long = true; buzz('light'); openPicker({ instead: text, pick: (e) => { addMine(e, REACTIONS, text); paintReacts(e); }, drop: () => { dropMine(text, REACTIONS); paintReacts(); } }); }, 550); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => clearTimeout(timer));
  return b;
}
let barKey = ''; // what the bar was last fitted to (fitBar)
function paintReacts(show = null) {
  const own = mine(REACTIONS);
  reactStrip.replaceChildren(...REACTIONS.map((r, i) => reactButton(r, i, REACT_NAMES[i], false)), ...own.map((e) => reactButton(e, e, `Your own ${e}. Hold to change`, true)));
  barKey = ''; // one more or one less: fit them again
  const b = show && [...reactStrip.children].find((x) => x.textContent === show);
  b?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}
addBtn.onclick = () => {
  if (!store.seen.emoAdd) { store.seen.emoAdd = true; save(); addHint.hidden = true; }
  openPicker({ pick: (e) => { if (!REACTIONS.includes(e)) addMine(e, REACTIONS); paintReacts(e); sendReact(REACTIONS.includes(e) ? REACTIONS.indexOf(e) : e); } });
};
paintReacts();
/* The bar fits the screen on every phone, + and 💬 always in sight, nothing to scroll: every button the same size, worked
   out from the room there is (iPhones draw emoji bigger than Android does, and the old bar scrolled the + off the edge).
   When one row would make them too small to hit, they go in two. The mic keeps its corner. */
const RX_GAP = 5, RX_MIN = 34, RX_MAX = 44;
function fitBar() {
  const bar = $('reacts'), b = document.body, m = reactStrip.children.length, n = m + 2; // 💬, the strip, +
  const key = `${innerWidth}x${innerHeight}|${b.className}|${b.dataset.play}|${b.dataset.screen}|${m}|${talk.shown}`;
  if (key === barKey) return;
  barKey = key;
  const mic = talk.shown ? $('talk').getBoundingClientRect() : null, bottom = innerHeight - (parseFloat(getComputedStyle(bar).bottom) || 0);
  const below = mic?.width ? bottom - (mic.bottom + 9) : Infinity; // the height between the bar's foot and the mic's ring above it
  const size = (pr, cols) => Math.min(RX_MAX, Math.floor((innerWidth - 8 - pr - RX_GAP * (cols - 1)) / cols));
  const side = mic?.width ? Math.max(8, innerWidth - mic.left + 16) : 8;
  const lay = (cols, rows) => { // the whole width, under the mic; or beside it: whichever gives bigger buttons
    const under = Math.min(size(8, cols), Math.floor((below - 9 - (rows - 1) * RX_GAP) / rows)), beside = size(side, cols);
    return under >= beside ? { pr: 8, s: under, rows, cols } : { pr: side, s: beside, rows, cols };
  };
  let f = lay(n, 1);
  if (f.s < RX_MIN) f = lay(Math.ceil(m / 2) + 2, 2);
  bar.style.setProperty('--rx', `${Math.max(26, f.s)}px`);
  bar.style.setProperty('--rxg', `${RX_GAP}px`);
  bar.style.setProperty('--cols', f.cols - 2);
  bar.style.paddingRight = `${f.pr}px`;
  bar.classList.toggle('two', f.rows === 2);
  b.style.setProperty('--rxh', `${f.rows * Math.max(26, f.s) + (f.rows - 1) * RX_GAP + 9}px`); // what sits above the bar goes up with it
}
addEventListener('resize', () => { barKey = ''; });
// Quick phrases: 💬 at the start of the bar opens the list; one tap sends one. They go as their number, ['q', 'p', i, lane]
// (a string where an older game's duo.hear() wants a round number, so it ignores them), and the host passes them on.
const sayBtn = Object.assign(document.createElement('button'), { className: 'rx-say', textContent: '💬' });
sayBtn.setAttribute('aria-label', 'Quick phrases');
$('reacts').prepend(sayBtn);
const sayBox = Object.assign(document.createElement('div'), { id: 'phrases' });
sayBox.setAttribute('role', 'menu');
sayBox.append(...PHRASES.map((t, i) => { const b = document.createElement('button'); b.textContent = t; b.setAttribute('role', 'menuitem'); b.onclick = (e) => { e.stopPropagation(); closeSay(); sendSay(i); }; return b; }));
document.body.append(sayBox);
function closeSay() { sayBox.classList.remove('show'); sayBtn.classList.remove('on'); }
sayBtn.onclick = (e) => { e.stopPropagation(); const on = !sayBox.classList.contains('show'); sayBox.classList.toggle('show', on); sayBtn.classList.toggle('on', on); if (on) closePicker(); };
addEventListener('pointerdown', (e) => { if (sayBox.classList.contains('show') && !sayBox.contains(e.target) && e.target !== sayBtn) closeSay(); }, true);
let sayAt = 0;
const heardSay = [0, 0, 0, 0];
function sendSay(i) {
  const me = chatLane();
  if (me < 0 || phraseOf(i) == null || performance.now() - sayAt < SAY_GAP) return;
  sayAt = performance.now();
  say(me, i);
  room.send('q', 'p', i, me);
}

/* ---------- a duel between phones: two to four ---------- */

// The phone that invites is the host. Every guest talks to it, and it passes on what each one does to the others.
// seats: the host's list of who is in, the host first: { who, slot, bird, name, ver, away, back, gone }. slot: their lane.
// match: { n, to, mix } once a duel has begun, until the room closes.
const PROTOCOL = 10; // 0: a game from before there could be more than two. 3: races count jumps, not points. 4: duel games (Bullseye, Knockout). 5: computer birds online. 6: Turns. 7: wild Chaos and the new courses. 8: Endless online. 9: Stampede and Crazy floors. 10: the races on Endless's engine for up to 4, floors for Endless and the races, and the new Hard ledges
$('ver').textContent = `Version ${VERSION} · online ${PROTOCOL}`; // so friends can see they are on the same one
const LANE_AT = { h: 3, r: 5, k: 3, th: 4, tl: 5, tc: 3 }; // where a duel (or Turns) message says whose it is
/**
 * What this copy of the game can do beyond its PROTOCOL number, said after it in 'b' (an older game sends nothing there, and
 * ignores it). ko2: the Knockout rule where the worst still goes when some tie or fall (duo.js knockedOutAll). The host
 * plays it only when every phone in the room says so; otherwise everybody keeps to the old rule and they all still agree.
 * ghost: Endless online ghosts (the y messages). The host sends and passes them on only to phones that say so.
 * band: computer birds in Endless and the races are dealt by the host a ledge at a time ('xt'), with the rubber band
 * (pack.js bandTempo). bot2: duel computer birds on the gentler rubber band on the score (duo.js botAim rule 2). The host
 * uses each only when every phone in the room says so, so an older phone still plays the same computer birds as the rest.
 * nets: builds a y seed's ledges with the net stunts (pieces.js isNetSeed). The host deals a y seed only if every phone says so.
 * parts: can build the maker's stunt parts (courses.js MAKER_PARTS). A course with any is only dealt when every phone says so.
 * powers: deals power-up bubbles from a power seed (powerups.js isPowerSeed). The host deals one only if every phone says so.
 * double: deals Double jumps from a double seed (powerups.js isDoubleSeed): bubbles, and out of mystery eggs. An older phone
 * would see no power-ups at all on one, so the host deals a double seed only if every phone says so, else the older kind.
 * tricks2: builds a w seed's ledges with the tricks (pieces.js isTrickSeed). The host deals a w seed only if every phone says so,
 * else a y seed if they all say nets, else a z seed.
 * rides3: deals the river raft, the bubble and the pogo stick from a seed with the rides mark (voyage.js isRideSeed). An older
 * phone would deal other rides on it, so the host marks a seed that way only if every phone says so.
 * jumps3: builds a v seed's ledges with the jumps (pieces.js isJumpSeed). The host deals a v seed only if every phone says so, else a w
 * seed if they all say tricks2. A course with a jump part only if every phone says jumps3.
 */
const CAN = ['ko2', 'ghost', 'band', 'bot2', 'nets', 'parts', 'powers', 'tricks2', 'double', 'pw3', 'rides3', 'jumps3'];
/** Who won games in this room, by name, so an end card can say "Series: You 2 · Ann 1". People only: computer birds change. */
const series = { games: 0, wins: new Map() };
let room = null, tally = [0, 0], theirBird = 'hen', hostName = null, hostVer = null, asked = new Set(), heardAt = [0, 0, 0, 0], seats = [], match = null, lastInfo = null; // asked: the lanes that want a rematch
const ENDED = {
  offline: ['Can’t get online', 'Online duels need the internet, and the game’s own website or the Android app.'],
  nobody: ['Nobody there', 'Check the code, and ask them to keep the game open on the invite screen.'],
  strict: ['Couldn’t connect', 'One of your networks blocks direct games. Try with both of you on wifi, or swap who invites.'],
  full: ['Already full', 'That duel has started, or has no room left.'],
  left: ['They left', 'Fancy another? Send a new invite.'],
  gone: ['Lost them', 'Their phone stopped answering.'],
  versions: ['Different versions', 'One of you has an older game. Both close it, open it again and retry.'],
};
const myName = () => cleanName(store.name) ?? 'You';
const seatOf = (who) => seats.find((s) => s.who === who);
const myLane = () => duo?.far ? duo.me : room?.host ? 0 : lastInfo?.you ?? lobbyYou ?? 1; // lobbyYou: your seat, from the host's 'l', before any game
const nameOf = (k) => lastInfo?.names?.[k] ?? SIDES[k]?.name ?? 'Them';
function leaveRoom() {
  document.body.classList.remove('lost', 'far', 'picking');
  if (duo) { $('banner').className = ''; $('toast').classList.remove('show'); }
  seats = []; match = null; lastInfo = null; asked.clear();
  lobbyPeople = []; lobbyYou = null; chatLog.clear(); paintLog(); specEnd(); // the room's chat goes with it
  talk.reset(); recMarks.clear();
  dropInvites();
  if (!room) return;
  const r = room;
  room = null;
  r.close();
  if (parseJoin(location.hash)) history.replaceState(null, '', location.pathname + location.search);
}
function onlineCard(title, line, show) {
  $('n-title').textContent = title;
  $('n-line').textContent = line;
  for (const id of ['n-sum', 'n-code', 'n-wait', 'n-lobby']) $(id).hidden = !show.includes(id);
  $('n-again').hidden = !show.includes('n-again');
  friendsUI.online(); // more friends to invite, in the host's room
}
/** Without a code: set the game up on Together first. With one you go straight in, and a guest is never asked a thing. */
function openOnline(code = null) {
  if (!code) { showParty('online'); return; }
  goHome();
  warmUp();
  inviting = null;
  tally = [0, 0]; series.games = 0; series.wins.clear();
  asked.clear();
  screen('online');
  if (window.claude?.use || navigator.onLine === false) { onlineCard(...ENDED.offline, []); return; } // a Claude page can't reach another phone
  onlineCard('Finding your friend', `Room ${code}`, ['n-wait']);
  connect(code);
}
/** The host makes a room for what was set on Together, and sends the live invite if a friend was picked. */
function hostRoom() {
  const f = inviting;
  goHome();
  warmUp();
  tally = [0, 0]; series.games = 0; series.wins.clear();
  asked.clear();
  screen('online');
  backTo = { on: 'online', go: () => showParty() };
  if (window.claude?.use || navigator.onLine === false) { onlineCard(...ENDED.offline, []); return; } // a Claude page can't reach another phone
  onlineKind = 'duel'; // every online game is a room for 2 to 4 now, the races too
  inviting = f;
  onlineCard(f ? `Inviting ${f.name}` : 'Invite friends', 'Making a room…', ['n-wait']);
  connect(null);
}

/**
 * The computer (local.js): any game online has, for the number of birds set on Together, the other seats computer birds.
 * It is the online game itself, hosted in a room with nobody else in it: no line is opened, nothing is sent.
 */
function startComputer() {
  goHome();
  tally = [0, 0]; series.games = 0; series.wins.clear();
  asked.clear();
  inviting = null; duoPlan = null; match = null; lastInfo = null; hostName = null; hostVer = null;
  onlineKind = 'duel';
  const set = setupOf(store);
  room = makeLocalRoom(set.seats);
  seats = [{ who: '', slot: 0, bird: store.bird, name: myName(), ver: PROTOCOL, can: CAN }];
  hostMatch(true, true);
  localHello();
}
/** A local match has begun: who you are up against, one with a score to settle, and a word from one of them. */
function localHello() {
  const bots = seats.filter((s) => s.bot).map((s) => ({ k: s.slot, bird: s.bird, name: s.name })), r = room;
  const line = rivalLine(rivalsOf(store), bots), k = bots[Math.floor(Math.random() * bots.length)]?.k, says = banter('start', Math.random());
  setTimeout(() => { if (room === r && document.body.dataset.screen === 'play') { if (line) toast(line); if (k != null && says != null) say(k, says); } }, 2600);
}
/** A local match is over: remember how you did against each computer bird. places: { lane: place }, 1 first. */
function localDone(places) {
  if (!room?.local) return;
  const bots = seats.filter((s) => s.bot).map((s) => ({ k: s.slot, bird: s.bird }));
  store.rivals = recordRivals(rivalsOf(store), 0, places, bots);
  save();
}
const placesOf = (rows) => Object.fromEntries(rows.filter((r) => r.place > 0).map((r) => [r.k, r.place]));

/* ---------- live invites: the host asks friends into the same room, one tap each ---------- */

/** uid → { f, id, at, state }: 'sent', 'coming' (they said yes), 'no' (not now), 'quiet' (no answer). Here is seen by name. */
const invited = new Map();
const isHere = (f) => seats.some((s) => s.slot > 0 && !s.bot && s.name === (cleanName(f.name) ?? f.name));
const pendingInvites = () => [...invited.values()].filter((r) => (r.state === 'sent' || r.state === 'coming') && !isHere(r.f));
/** What a friend's invite is doing, for the friends list and the empty seats. */
function inviteState(uid) {
  const r = invited.get(uid);
  if (!r) return null;
  return isHere(r.f) ? 'here' : r.state;
}
/** The host: a live invite into this room. More friends than seats and the room grows, up to 4. */
function inviteFriend(f) {
  if (!room?.host || !room.code || match) return;
  const was = inviteState(f.uid);
  if (was === 'here') { toast(`${f.name} is here`); return; }
  if (was === 'sent' || was === 'coming') { toast(`${f.name} has your invite`); return; }
  if (!cloud.ready) { toast('Couldn’t reach your friends. Send the link instead'); return; }
  const need = seats.length + pendingInvites().length + 1;
  if (need > room.seats) {
    if (need > MAX_PLAYERS) { toast(`The room is full: ${MAX_PLAYERS} birds at most`); return; }
    room.seats = need; // one more seat for them
  }
  const r = { f, id: null, at: Date.now(), state: 'sent' };
  invited.set(f.uid, r);
  cloud.send(f.uid, { kind: 'live', code: room.code, mode: inviteMode() }).then((id) => { r.id = id; }, () => {
    if (invited.get(f.uid) !== r) return;
    invited.delete(f.uid);
    toast(`Couldn’t reach ${f.name}. Send the link instead`);
    showLobby();
  });
  setTimeout(() => { if (invited.get(f.uid) === r && r.state === 'sent' && !isHere(f)) { r.state = 'quiet'; showLobby(); } }, 35000); // their invite shows for 30 seconds
  showLobby();
}
/** The host's invites, from the friends service: a yes says so first, a "not now" takes the invite away. */
function invitesHeard(list) {
  let changed = false;
  for (const r of invited.values()) {
    if (!r.id || r.state === 'no' || r.state === 'coming' || isHere(r.f)) continue;
    const d = list.find((x) => x.id === r.id);
    if (d?.state === 'seen') { // on their way: the invite has done its job
      r.state = 'coming'; changed = true;
      cloud.dismiss(r.id);
      setTimeout(() => { if (r.state === 'coming' && !isHere(r.f) && invited.get(r.f.uid) === r) { r.state = 'quiet'; showLobby(); } }, 45000);
    } else if (!d) { r.state = 'no'; changed = true; }
  }
  if (changed) showLobby();
}
/** Invites nobody answered go when the room does, or when the game starts. */
function dropInvites() {
  for (const r of invited.values()) if (r.id && (r.state === 'sent' || r.state === 'quiet')) cloud.dismiss(r.id);
  invited.clear();
}
function connect(code) {
  duoPlan = null;
  seats = []; match = null; lastInfo = null; hostName = null; hostVer = null;
  const r = room = makeRoom({ code, on: {
    code(c) {
      if (r !== room) return;
      seats = [{ who: '', slot: 0, bird: store.bird, name: myName(), ver: PROTOCOL }];
      $('n-code').querySelector('b').textContent = c;
      const f = inviting;
      inviting = null;
      if (f) inviteFriend(f); // picked on Together: their invite goes now, into this room
      showLobby();
    },
    open(who) {
      if (r !== room) return;
      document.body.classList.remove('lost');
      if (r.host) r.sendTo(who, 'b', store.bird, store.name ?? '', PROTOCOL, CAN); else { r.send('b', store.bird, store.name ?? '', PROTOCOL, CAN); turnCatchUp(); packResend(); } // Turns and Endless: your news again, in case some was lost
    },
    allow(who) { return r === room && letIn(who); },
    lost(who) {
      if (r !== room) return;
      if (run?.pack) { if (r.host) seatLost(who); else if (!run.pack.final) { const pk = run.pack; toast('Lost the host. Getting the line back…'); setTimeout(() => { if (room === r && run?.pack === pk && !r.up && !pk.final) r.finish('gone'); }, PACK_GRACE * 1.5); } return; } // Endless online: no referee for long, no game
      if (r.host && (match?.n > 2 || (!match && onlineKind === 'duel'))) { seatLost(who); return; } // the others play on
      $('lost').querySelector('h2').textContent = 'Lost them';
      $('lost').querySelector('p').textContent = 'Trying to get the line back. The score is safe.';
      if (duo) document.body.classList.add('lost');
      duo?.letAllGo();
    },
    left(who, why) { if (r === room) seatLeft(who, why); },
    message(m, who) { if (r === room) fromFriend(m, who); },
    end(why) {
      if (r !== room) return;
      if (run?.pack?.final) { room = null; toast('They’ve gone. The result stands'); return; } // Endless online: over already
      if (run?.pack && !r.host) { goHome(); screen('online'); onlineCard(why === 'gone' ? 'Lost the host' : 'The host left', `${PACK_GAMES[run.pack.game]?.name ?? 'Endless'} ends without the host. Start a new game, or join another.`, ['n-again']); return; }
      const played = tally[0] + tally[1];
      goHome();
      screen('online');
      onlineCard(ENDED[why][0], played ? `${ENDED[why][1]} You won ${tally[0]}, ${match?.n > 2 ? 'others won' : 'they won'} ${tally[1]}.` : ENDED[why][1], ['n-again']);
    },
  } });
  if (r.host) r.seats = setupOf(store).seats;
}
/** The host: may this phone come in? */
function letIn(who) {
  if (seatOf(who)) return true;
  if (!match) return room.guests.length < room.seats - 1;
  // Already playing: a phone that comes back as somebody new (the page was opened again) takes the place of one that went quiet.
  const quiet = seats.find((s) => s.slot > 0 && !s.bot && !s.gone && !room.isUp(s.who));
  if (!quiet) return false;
  room.drop(quiet.who);
  quiet.who = who;
  return true;
}
/** The host: who is in the room, on every screen. */
function showLobby() {
  if (!room?.host || match) return;
  seats.forEach((s, k) => { s.slot = k; });
  const list = seats.map((s) => ({ name: s.name, bird: s.bird, away: s.away, bot: !!s.bot }));
  const l = list.map((p) => [p.name, p.bird, p.away ? 1 : 0, p.bot ? 1 : 0]);
  for (const who of room.guests) room.sendTo(who, 'l', l, room.seats, seatOf(who)?.slot ?? -1); // and your own seat, last: an older guest ignores it
  paintLobby(list, room.seats, 0);
  if (document.body.dataset.screen !== 'online' || !room.code) return;
  const n = seats.length, wait = pendingInvites().map((r) => r.f.name), many = onlineKind === 'duel' && room.seats > 2;
  const title = n > 1 ? `${n} of ${room.seats} here` : wait.length > 1 ? `${wait.length} invites out` : wait.length ? `Waiting for ${wait[0]}` : 'Invite friends';
  const pals = cloud.ready && cloud.friends().length > 0, ask = pals ? 'Tap friends below, or send the link or the code.' : 'Send them the link, or read out the code.';
  const line = n > 1 && n < room.seats ? `It starts when everyone’s in. Or start now${many ? ', or fill the empty seats with computer birds' : ''}.`
    : wait.length ? `They’ll see your invite in the game.${onlineKind === 'duel' ? ' Ask more below, or send the link.' : ''}`
      : many ? `Room for ${room.seats}. ${ask} Or play computer birds now.` : ask;
  onlineCard(title, line, ['n-sum', 'n-code', 'n-lobby', ...(n < 2 ? ['n-wait'] : [])]);
}
const INVITE_SAYS = { sent: 'Invited…', coming: 'On the way…', no: 'Not now', quiet: 'No answer' };
function paintLobby(list, n, me) {
  lobbyPeople = list;
  const host = room?.host && !match, asked = host ? pendingInvites().map((r) => ({ name: r.f.name, how: INVITE_SAYS[r.state] })) : [];
  $('n-players').innerHTML = lobbyHtml(list, n, me, asked); // names are escaped there
  const go = host && list.length >= 2 && list.length < n;
  $('n-go').hidden = !go;
  if (go) $('n-go').textContent = `Start with ${list.length}`;
  const fill = host && onlineKind === 'duel' && n > 2 && list.length >= 1 && list.length < n, empty = n - list.length;
  $('n-fill').hidden = !fill;
  if (fill) $('n-fill').textContent = empty === 1 ? 'Add a computer bird' : `Add ${empty} computer birds`;
  $('n-rules').hidden = !!host || (!room?.host && !lastInfo?.setup); // the host has the line at the top; a guest sees it once the host has said
  $('n-rules').textContent = describe(room?.host ? setupOf(store) : { ...setupOf(store), ...(lastInfo?.setup ?? {}) });
  if (host) { $('n-sum').querySelector('span').textContent = summary(setupOf(store), n); $('n-change').hidden = list.length > 1; } // once somebody's in, the game stays
}
/** Change what's played: back to Together, before anybody has come in. The room and its invites go. */
click('n-change', () => { if (room?.host && seats.length < 2) showParty('online'); });
click('n-go', () => { if (room?.host && !match && seats.length >= 2) hostMatch(true); });
click('n-fill', () => {
  if (!room?.host || match || !seats.length) return;
  const old = seats.find((s) => s.slot > 0 && !s.bot && (s.ver ?? 0) < 5);
  if (old) { toast(`${old.name} has an older game. They need to update it to play with computer birds`); return; }
  sound.tap();
  hostMatch(true, true);
});
/** A computer bird in an online duel. Every phone plays it the same way (duo.js), so it needs no line of its own. */
function botSeat(k) { const s = { who: null, bot: true, slot: k, ver: PROTOCOL }; dressBot(s); return s; }
/**
 * Who a computer bird is: one of the flock that nobody else in the room is playing, at random, called by its own name
 * (Sir Quacks, Pumpkin, Irie… and now and then CL-UK 3000). Only the host picks; the others get it with the plan.
 */
function dressBot(s) {
  const rest = seats.filter((q) => q !== s), taken = new Set(rest.map((q) => q.bird)), names = new Set(rest.map((q) => q.name));
  const free = FLOCK.filter((b) => !taken.has(b.id)), pool = free.length ? free : FLOCK, b = pool[Math.floor(Math.random() * pool.length)];
  let name = b.name;
  for (let i = 2; names.has(name); i++) name = `${b.name} ${i}`;
  s.bird = b.id; s.name = name;
}
function seatLost(who) {
  const s = seatOf(who);
  if (!s || s.gone) return;
  s.away = true; s.back = false;
  if (!match) { showLobby(); return; }
  duo?.setOut(s.slot, true);
  if (run?.pass?.net) { const net = run.pass.net; setTimeout(() => { if (s.away && run?.pass?.net === net) turnDrop(s.slot); }, 20000); } // a while to come back before the computer takes over
  if (run?.pack) { const pk = run.pack; setTimeout(() => { if (s.away && run?.pack === pk) packOut(s.slot, pk.line[s.slot], 'gone'); }, PACK_GRACE); } // Endless online: then you're out
  room.send('o', s.slot, 1);
  toast(`Lost ${s.name}. They can come back in`);
}
function seatLeft(who, why) {
  const s = seatOf(who);
  if (!s) return;
  if (!match && onlineKind === 'duel') { seats.splice(seats.indexOf(s), 1); showLobby(); toast(`${s.name} left`); return; }
  s.gone = s.away = true;
  if (!seats.some((q) => q.slot > 0 && !q.gone)) { room.finish(why); return; }
  duo?.setOut(s.slot, true);
  if (run?.pass?.net) turnDrop(s.slot);
  if (run?.pack) packOut(s.slot, run.pack.line[s.slot], 'left'); // Endless online
  room.send('o', s.slot, 2);
  toast(`${s.name} left the duel`);
  rematch();
}
/** The host: somebody who lost the line is back. They come in at the start of a round. */
function welcomeBack() {
  for (const s of seats) {
    if (!s.back || s.gone || !room.isUp(s.who)) continue;
    s.back = s.away = false;
    duo.setOut(s.slot, false);
    room.sendExcept(s.who, 'o', s.slot, 0);
    sendPlan(s, duo.wins, seats.map((q) => !!(q.away || q.gone)));
  }
}
/** Everything here comes from another phone, so nothing is used before it is checked. who: which guest, on the host. */
function fromFriend(m, who) {
  const [kind, ...x] = m;
  if (typeof kind === 'string' && kind[0] === 'x') { packHeard(kind, x, who); return; } // Endless online
  if (typeof kind === 'string' && kind[0] === 'y') { ghostHeard(kind, x, who); return; } // Endless online: ghosts
  if (room.host && LANE_AT[kind]) { // a guest's thumb: say whose it is, use it, and pass it on to the others
    const s = seatOf(who);
    if (!s || s.away || s.gone) return;
    const fwd = [...m];
    while (fwd.length < LANE_AT[kind]) fwd.push(null);
    fwd[LANE_AT[kind]] = s.slot;
    fwd.length = LANE_AT[kind] + 1;
    if (kind[0] === 't') { if (turnHeard(fwd)) room.sendExcept(who, ...fwd); return; } // new to the host: pass it on
    duo?.hear(fwd);
    room.sendExcept(who, ...fwd);
    return;
  }
  if (kind === 'b') {
    const bird = FLOCK.some((b) => b.id === x[0]) ? x[0] : 'hen';
    theirBird = bird;
    if (!room.host) { hostName = cleanName(x[1]); hostVer = Number.isInteger(x[2]) ? x[2] : 0; return; }
    let s = seatOf(who);
    if (!s) {
      if (match || seats.length >= room.seats) { room.drop(who); return; }
      s = { who, slot: seats.length };
      seats.push(s);
    }
    Object.assign(s, { bird, name: cleanName(x[1]) ?? s.name ?? SIDES[s.slot]?.name ?? 'Them', ver: Number.isInteger(x[2]) ? x[2] : 0, can: Array.isArray(x[3]) ? x[3].filter((c) => typeof c === 'string').slice(0, 20) : [] });
    const set = setupOf(store);
    if ((!s.ver && (room.seats > 2 || set.to !== DUO_WINS || set.mix !== 'mix')) || (s.ver < 4 && set.game !== 'classic') || (s.ver < 6 && set.game === 'turns') || (isPackGame(set.game) && s.ver < PACK_GAMES[set.game].ver) || (s.ver < 7 && set.mix === 'chaos' && set.game !== 'turns') || (s.ver < 9 && (set.game === 'stampede' || (set.mix === 'crazy' && !['turns', 'endless'].includes(set.game))))) { // an older game only knows a two-bird duel to 3, or only Classic, or not the newer games and wild Chaos floors
      room.sendTo(who, 'v');
      seats.splice(seats.indexOf(s), 1);
      setTimeout(() => room?.drop(who), 400);
      toast(`${s.name} has an older game. They need to update it`);
      showLobby();
      return;
    }
    if (!match) { s.away = false; showLobby(); if (seats.length >= room.seats) hostMatch(true); return; }
    // Back after losing the line. Two of you: the round starts again. More: you come in at the next round, unless it hasn't begun.
    s.gone = false;
    if (run?.pass?.net) { s.away = s.back = false; turnCatchUp(who); return; } // Turns: catch them up on every go so far
    if (run?.pack) { s.away = s.back = false; packCatchUp(who); return; } // Endless online: the same
    if (match.n === 2 || !duo || duo.phase === 'wait') { s.away = s.back = false; hostMatch(false); } else { s.back = true; room.sendTo(who, 'w'); }
  } else if (kind === 'race' && !room.host) { // an older host's two-phone race: races are on Endless's engine now (xp), so both need the same game
    room.send('v'); endVersions();
  } else if (kind === 'ra' || kind === 'rp' || kind === 'rf' || kind === 'rq' || kind === 'rs') { // an older phone's race: never played here
  } else if (kind === 's' && !room.host) {
    const [seed, round, floor, w0, w1, decider, edge, info] = x;
    const i = info && typeof info === 'object' && !Array.isArray(info) ? info : {}; // an older host sends none: two birds, first to 3
    const n = Number.isInteger(i.n) && i.n >= 2 && i.n <= MAX_PLAYERS ? i.n : 2, to = MATCH_LENGTHS.includes(i.to) ? i.to : DUO_WINS, mix = FLOOR_MIXES[i.mix] ? i.mix : 'mix';
    const you = Number.isInteger(i.you) && i.you >= 1 && i.you < n ? i.you : 1, wins = Array.isArray(i.wins) ? i.wins : [w0, w1];
    if (typeof seed !== 'string' || !/^[a-z0-9]{1,12}$/.test(seed) || !Number.isInteger(round) || round < 0 || round > 500 || wins.length !== n || !wins.every((w) => Number.isInteger(w) && w >= 0 && w <= (i.game === 'stampede' ? 5000 : to))) return;
    const each = (a, f) => Array.from({ length: n }, (_, k) => f(Array.isArray(a) ? a[k] : undefined, k));
    const birds = each(i.birds, (b, k) => (FLOCK.some((q) => q.id === b) ? b : k === 0 ? theirBird : k === you ? store.bird : 'hen'));
    const names = each(i.names, (s, k) => cleanName(s) ?? (k === 0 ? hostName : null) ?? SIDES[k].name);
    const known = knownFloor(floor);
    duoPlan = { seed, round, floor: known ? floor : [], decider: !!decider, to, mix, game: gameOf(i.game), koRule: i.koRule === 2 ? 2 : 1, botRule: i.botRule === 2 ? 2 : 1 }; // an older host says no game (Classic), no Knockout rule and no computer birds' rule (the old ones)
    const L = known && duoLedge(), sh = Array.isArray(i.shape) ? i.shape : null; // an older host sends no shape: the edge has to do
    if (!known || Math.abs(L.edge - edge) > 0.01 || (sh && (Math.abs(L.cliff - sh[0]) > 0.01 || L.world !== sh[1]))) { room.send('v'); endVersions(); return; }
    const bots = (Array.isArray(i.bots) ? i.bots : []).filter((k, j, a) => Number.isInteger(k) && k > 0 && k < n && k !== you && a.indexOf(k) === j); // an older host has none
    farMatch(wins, { n, you, birds, names, out: each(i.out, (o, k) => !!o && k !== you), ko: duoPlan.game === 'knockout' || duoPlan.game === 'stampede' ? knownKo(i.ko, n) : [], hp: duoPlan.game === 'stampede' ? knownHearts(i.hp, n) : null, bots });
  } else if (kind === 'tp' && !room.host) { // Turns: the courses, and who goes when
    const i = x[0] && typeof x[0] === 'object' && !Array.isArray(x[0]) ? x[0] : {};
    const n = Number.isInteger(i.n) && i.n >= 2 && i.n <= MAX_PLAYERS ? i.n : 0, you = Number.isInteger(i.you) && i.you >= 1 && i.you < n ? i.you : -1;
    const courses = Array.isArray(i.courses) && i.courses.length === PASS_ROUNDS ? i.courses.map((h) => (typeof h === 'string' ? courseOf(h) : null)) : [];
    if (!n || you < 0 || courses.length !== PASS_ROUNDS || !courses.every(Boolean)) { room.send('v'); endVersions(); return; }
    const each = (a, f) => Array.from({ length: n }, (_, k) => f(Array.isArray(a) ? a[k] : undefined, k));
    startTurns({ n, you, courses, seed: typeof i.seed === 'string' ? i.seed.slice(0, 12) : 'turns',
      birds: each(i.birds, (b, k) => (FLOCK.some((q) => q.id === b) ? b : k === you ? store.bird : 'hen')),
      names: each(i.names, (s, k) => cleanName(s) ?? (k === 0 ? hostName : null) ?? SIDES[k].name),
      bots: (Array.isArray(i.bots) ? i.bots : []).filter((k) => Number.isInteger(k) && k > 0 && k < n && k !== you) });
  } else if ((kind === 'th' || kind === 'tl' || kind === 'tc') && !room.host) { turnHeard(m);
  } else if (kind === 'tb' && !room.host) { // somebody went: the computer has their goes from turn T0 on
    const [k, T0] = x, net = run?.pass?.net;
    if (net && Number.isInteger(k) && k >= 0 && k < run.pass.n && Number.isInteger(T0) && T0 >= 0 && net.botFrom[k] == null) { net.botFrom[k] = T0; if (k === net.me) toast('You lost the line. The computer has your goes now'); }
  } else if (kind === 'l' && !room.host) { // who is in the room so far
    const [list, n] = x;
    if (!Array.isArray(list) || list.length > MAX_PLAYERS || !Number.isInteger(n) || n < 2 || n > MAX_PLAYERS) return;
    const people = list.filter(Array.isArray).map((p, k) => ({ name: cleanName(p[0]) ?? SIDES[k].name, bird: p[1], away: !!p[2], bot: !!p[3] }));
    if (Number.isInteger(x[2]) && x[2] >= 1 && x[2] < n) lobbyYou = x[2];
    paintLobby(people, n, lobbyYou ?? -1);
    if (!duo && document.body.dataset.screen === 'online') onlineCard('You’re in!', `Waiting for ${people[0]?.name ?? 'the host'} to start…`, ['n-lobby', 'n-wait']);
  } else if (kind === 'o' && !room.host) { // somebody else went quiet, came back or left
    const [k, state] = x;
    if (run?.pack) { if (Number.isInteger(k) && k !== run.pack.me && state === 1 && !run.pack.final) toast(`${packName(k)} lost the line`); return; } // Endless online: who is out comes in xk
    if (run?.pass?.net) { if (Number.isInteger(k) && k !== run.pass.net.me && state > 0) toast(`${nameOf(k)} ${state === 2 ? 'left. The computer goes for them' : 'lost the line'}`); return; }
    if (!duo?.far || !Number.isInteger(k) || k === duo.me || k < 0 || k >= duo.n) return;
    duo.setOut(k, state > 0);
    if (state === 2) toast(`${nameOf(k)} left the duel`); else if (state === 1) toast(`${nameOf(k)} lost the line`);
  } else if (kind === 'w' && !room.host) { // back, and waiting for the next round to begin
    $('lost').querySelector('h2').textContent = 'You’re back!';
    $('lost').querySelector('p').textContent = 'You come back in when the next round starts.';
    document.body.classList.add('lost');
  } else if (kind === 'v') {
    if (room.host && match?.n > 2) { const s = seatOf(who); if (s) { room.drop(who); seatLeft(who, 'versions'); } } else endVersions();
  } else if (kind === 'e') {
    const k = room.host ? seatOf(who)?.slot : Number.isInteger(x[1]) ? x[1] : duo ? 1 - duo.me : -1;
    const what = Number.isInteger(x[0]) ? (x[0] >= 0 && x[0] < 32 ? x[0] : null) : isEmote(x[0]) ? x[0] : null; // a number (a newer game may know more), or one emoji: nothing else ever goes on
    if (!Number.isInteger(k) || k < 0 || k >= MAX_PLAYERS || performance.now() - heardAt[k] <= 300 || what == null) return;
    heardAt[k] = performance.now();
    react(k, what);
    if (room.host) room.sendExcept(who, 'e', what, k);
  } else if (kind === 'a') { // somebody wants a rematch
    const k = room.host ? seatOf(who)?.slot : Number.isInteger(x[0]) ? x[0] : 0;
    if (!Number.isInteger(k)) return;
    asked.add(k);
    if (room.host) room.sendExcept(who, 'a', k);
    rematch();
  } else if (kind === 'vc') { // a piece of somebody's voice clip: [id, i, count, mime, data, lane]
    const s = room.host ? seatOf(who) : null, k = room.host ? s?.slot : Number.isInteger(x[5]) ? x[5] : -1;
    if (!Number.isInteger(k) || k < 0 || k >= MAX_PLAYERS || k === myLane() || s?.gone) return;
    if (talk.hear(k, x[0], x[1], x[2], x[3], x[4]) && room.host) room.sendExcept(who, 'vc', x[0], x[1], x[2], x[3], x[4], k); // new and good: on to the others
  } else if (kind === 'vm') { // somebody started or stopped recording: ['m', 1 or 0, lane]. Shows a 🎙️ by them (voice.js)
    const r = readMark(x), k = room.host ? seatOf(who)?.slot : r?.lane;
    if (!r || !Number.isInteger(k) || k < 0 || k >= MAX_PLAYERS || k === myLane()) return;
    const changed = recMarks.set(k, r.on);
    if (room.host && (changed || (r.on && performance.now() - recAt[k] > 500))) { recAt[k] = performance.now(); room.sendExcept(who, 'vm', 'm', r.on ? 1 : 0, k); }
  } else if (kind === 'q') { // a quick phrase: ['p', its number, lane]. Only a number in the fixed list ever shows (phrases.js)
    const i = readPhrase(x), k = room.host ? seatOf(who)?.slot : Number.isInteger(x[2]) ? x[2] : -1;
    if (i == null || !Number.isInteger(k) || k < 0 || k >= MAX_PLAYERS || k === myLane() || performance.now() - heardSay[k] < SAY_GAP * 0.8) return;
    heardSay[k] = performance.now();
    if (room.host) room.sendExcept(who, 'q', 'p', i, k);
    say(k, i);
  } else if (kind === 'zw') { // Endless online: somebody who is out says whose run they are watching: ['w', lane or -1, their lane]
    const pk = run?.pack, k = room.host ? seatOf(who)?.slot : x[2], w = pk ? readWatch(x, pk.n) : null;
    if (!pk || w == null || !Number.isInteger(k) || k < 0 || k >= pk.n || k === pk.me || pk.bots.has(k)) return;
    if (room.host) room.sendExcept(who, 'zw', 'w', w, k);
    watchHeard(k, w);
  } else duo?.hear(m);
}
function endVersions() { goHome(); screen('online'); onlineCard(...ENDED.versions, ['n-again']); }

/* ---------- hold to talk (voice.js) ----------
   In any online game (Duel and its games, Turns, Endless, races) a mic button: hold to say something, up to 8 seconds,
   let go and it plays on the other phones. Pieces travel as 'vc' and the host passes them on with the sender's lane, like
   'e'. An older game ignores them: its duo.hear() wants a round number where the clip id (a string) is. */
let speaking = null, talkRoom = null;
const speakerName = (k) => (document.body.dataset.screen !== 'play' ? chatName(k) : run?.pack ? packName(k) : nameOf(k));
const talk = makeTalk({
  button: $('talk'), hush: $('hush'), hint: $('talk-hint'), store, save, toast,
  send: (id, i, count, mime, data) => room?.send('vc', id, i, count, mime, data, myLane()),
  speak(k) {
    speaking = k;
    const el = $('speaker');
    if (k != null) { el.textContent = `🔊 ${speakerName(k)}`; logChat(k, '🔊 said something', 'voice'); recMarks.set(k, false); } // their clip is here: done recording
    el.classList.toggle('show', k != null);
  },
  pip: (kind) => { sound.pip(kind); if (kind === 'start') buzz('light'); }, duck: hushFor, // a little tap in the hand as the mic opens wake: () => wakeAudio(), fallback: (bytes) => playBytes(bytes),
  hushMic: micHush, mark: (on) => room?.send('vm', 'm', on ? 1 : 0, myLane()),
});
/* Who is recording: a softly pulsing 🎙️ over their bird (the one you watch, when spectating), or by their name in the room
   before and after a game, from 'vm'. It goes when they let go, when their clip comes in, or after 10 seconds by itself. */
const recMarks = makeMarks({ lanes: MAX_PLAYERS }), recAt = [0, 0, 0, 0], markRange = document.createRange();
const micMarks = SIDES.slice(0, MAX_PLAYERS).map(() => { const m = document.createElement('div'); m.className = 'micmark'; m.textContent = '🎙️'; $('reacts').before(m); return m; });
function moveMics() {
  const me = chatLane(), n = chatN();
  micMarks.forEach((m, k) => {
    const on = me >= 0 && k !== me && k < n && recMarks.on(k);
    if (on !== m.classList.contains('show')) { m.classList.toggle('show', on); if (on) { const who = speakerName(k); m.dataset.name = who; m.setAttribute('aria-label', `${who} is recording`); } }
    if (!on) return;
    const root = chatBird(k), seen = !!root?.visible, row = !seen ? roomRow(k) : null, rr = row?.getBoundingClientRect();
    const chip = !seen && !rr?.width && run?.pack ? $('pack').children[k] : null, cr = chip?.getBoundingClientRect();
    m.classList.toggle('row', !!rr?.width || !!cr?.width);
    m.classList.toggle('top', !seen && !rr?.width && !cr?.width);
    if (rr?.width) { // in the room: just after their name in the list
      const span = row.querySelector('span'), t = span ? (markRange.selectNodeContents(span), markRange.getBoundingClientRect()) : null;
      m.style.left = `${Math.round(Math.min(rr.right - 20, (t?.width ? t.right : rr.left + 60) + 22))}px`;
      m.style.top = `${Math.round(rr.top + rr.height / 2)}px`;
      return;
    }
    if (cr?.width) { m.style.left = `${Math.round(Math.min(innerWidth - 16, cr.right - 6))}px`; m.style.top = `${Math.round(Math.max(16, cr.top - 8))}px`; return; } // Endless and races: perched on the corner of their chip
    if (!seen) { m.style.left = `${Math.max(40, Math.min(innerWidth - 40, ((k + 0.5) / n) * innerWidth))}px`; m.style.top = ''; return; } // else up top, with their name
    _v.copy(root.position); _v.y += 1.2; _v.project(camera); // by their head, a little to the side of where a reaction shows
    m.style.left = `${Math.max(30, Math.min(innerWidth - 30, (_v.x * 0.5 + 0.5) * innerWidth + 30))}px`;
    const barTop = document.body.classList.contains('chat') ? $('reacts').getBoundingClientRect().top : innerHeight; // never over the bar's buttons
    m.style.top = `${Math.max(84, Math.min(barTop - 4, (-_v.y * 0.5 + 0.5) * innerHeight))}px`;
  });
}
/** Every frame: the mic only on the play screen of an online game, and who is talking, over their bird where there is one. */
function moveTalk() {
  const on = !!room?.up && !room.local && ((document.body.dataset.screen === 'play' && !replay && !document.body.classList.contains('film') && !!(duo?.far || run?.pass?.net || run?.pack)) || roomChat()); // and in the room, before and after
  if (on !== talk.shown) {
    let teach = false;
    if (on && talkRoom !== room) { talkRoom = room; teach = !store.talked && (store.talkHints ?? 0) < 2; if (teach) { store.talkHints = (store.talkHints ?? 0) + 1; save(); } } // the first couple of online games
    talk.show(on, teach);
  }
  moveMics();
  if (speaking == null) return;
  const el = $('speaker'), root = duo?.far && document.body.dataset.screen === 'play' ? duo.birds[speaking]?.root : null;
  el.classList.toggle('over', !!root?.visible);
  if (!root?.visible) { el.style.left = el.style.top = ''; return; }
  _v.copy(root.position); _v.y += 1.9; _v.project(camera);
  el.style.left = `${Math.max(50, Math.min(innerWidth - 50, (_v.x * 0.5 + 0.5) * innerWidth))}px`;
  el.style.top = `${Math.max(110, (-_v.y * 0.5 + 0.5) * innerHeight)}px`;
}
/** The host: tell one guest what is being played, and where they stand. */
function sendPlan(s, wins, out, ko = duo?.ko ?? [], hp = duo?.hp ?? null) {
  const p = duoPlan, bots = seats.filter((q) => q.bot).map((q) => q.slot);
  room.sendTo(s.who, 's', p.seed, p.round, p.floor, wins[0], wins[1] ?? 0, p.decider, duoLedge().edge,
    { n: match.n, you: s.slot, to: p.to, mix: p.mix, game: p.game, koRule: p.koRule ?? 1, botRule: p.botRule ?? 1, ko: ko.map((o) => [o.k, o.round]), wins, out, birds: seats.map((q) => q.bird), names: seats.map((q) => q.name), bots, shape: [duoLedge().cliff, duoLedge().world], ...(hp ? { hp } : {}) });
}
/** The phone that invited says what is played. fresh: a new match, with everybody who is still here. */
function hostMatch(fresh, fill = false) {
  if (fresh) {
    dropInvites(); // it has started: invites nobody answered go
    // A y seed deals the net stunts, which a phone from before them would build differently: only if every phone says it can.
    const all = (can) => seats.every((s) => s.slot === 0 || s.bot || s.can?.includes(can)); // a w seed deals the tricks too: only if every phone can
    const set = setupOf(store), seed = newSeed(all('jumps3') ? undefined : all('tricks2') ? 'w' : all('nets') ? 'y' : 'z', all('powers'), all('double'), all('pw3'), all('rides3')); // a v seed deals the jumps only if every phone can, else a w seed. Power-ups only if every phone deals them, and Double jumps only if they all know it
    seats = seats.filter((s, k) => k === 0 || s.bot || (!s.gone && room.isUp(s.who)));
    for (const s of seats) if (s.bot) s.bird = s.name = null; // a rematch deals the computer birds afresh, so no two matches look alike
    for (const s of seats) if (s.bot) dressBot(s);
    if (fill || seats.some((s) => s.bot)) while (seats.length < room.seats) seats.push(botSeat(seats.length)); // the empty seats: computer birds, and again for a rematch if somebody left
    seats.forEach((s, k) => { s.slot = k; s.away = s.back = false; });
    if (seats.length < 2) return;
    match = { n: seats.length, to: set.to, mix: set.mix, wins: null };
    duoPlan = { round: 0, floor: set.game === 'stampede' && set.mix !== 'crazy' ? [] : firstFloor(seed, set.mix), seed, decider: false, to: set.to, mix: set.mix };
    duoPlan.game = set.game;
    duoPlan.koRule = seats.every((s) => s.slot === 0 || s.bot || s.can?.includes('ko2')) ? 2 : 1; // the new Knockout rule only if every phone knows it
    duoPlan.botRule = seats.every((s) => s.slot === 0 || s.bot || s.can?.includes('bot2')) ? 2 : 1; // and the computer birds' rubber band
  }
  if (!match) return;
  if (duoPlan.game === 'turns') { if (fresh) hostTurns(); return; } // Turns: no rounds to restart, just the courses
  if (isPackGame(duoPlan.game)) { if (fresh) hostPack(); return; } // Endless online and the races: one long run each
  const wins = fresh ? Array(match.n).fill(0) : [...(duo?.wins ?? match.wins ?? Array(match.n).fill(0))];
  const out = seats.map((s) => !!(s.away || s.gone)), ko = fresh ? [] : duo?.ko ?? match.ko ?? []; // ko: who is already knocked out
  const hp = duoPlan.game !== 'stampede' ? null : fresh ? Array(match.n).fill(HEARTS) : [...(duo?.hp ?? match.hp ?? Array(match.n).fill(HEARTS))]; // Stampede: hearts left
  if (hp) match.hp = hp;
  for (const s of seats.slice(1)) if (!out[s.slot] && !s.bot) sendPlan(s, wins, out, ko, hp);
  if (matchChampion(wins, ko) >= 0) return; // it was already won
  farMatch(wins, { n: match.n, you: 0, birds: seats.map((s) => s.bird), names: seats.map((s) => s.name), out, ko, hp, bots: seats.filter((s) => s.bot).map((s) => s.slot) });
}
/** Who has won the match so far, or -1: first to the number set, or in a Knockout the last bird left. ko: [{ k, round }] */
function matchChampion(wins, ko = []) {
  if (duoPlan?.game === 'stampede') return stampedeChampion(wins, ko, wins.map((_, k) => ko.some((o) => o.k === k)), lastInfo?.bots ?? seats.filter((s) => s.bot).map((s) => s.slot));
  return duoPlan?.game === 'knockout' ? lastStanding(wins.map((_, k) => ko.some((o) => o.k === k))) : championOf(wins, duoPlan?.to ?? DUO_WINS);
}
function farMatch(wins, info) {
  lastInfo = { ...info, setup: { to: duoPlan.to, mix: duoPlan.mix, seats: info.n, game: duoPlan.game } };
  const me = room.host ? 0 : info.you, champion = matchChampion(wins, info.ko);
  if (champion >= 0) { if (document.body.dataset.screen !== 'over') farOver(champion, wins); return; }
  asked.clear();
  document.body.classList.remove('lost');
  startDuo(false, { me, n: info.n, birds: info.birds, names: info.names, wins, out: info.out, ko: info.ko, hp: info.hp, bots: info.bots ?? [] });
  document.body.classList.add('far');
  if (!duoPlan.round) sound.go();
}
function farOver(champion, wins) {
  const me = myLane(), won = champion === me, n = wins.length, out = duo?.out ?? lastInfo?.out ?? [];
  if (match) match.wins = [...wins];
  tally[won ? 0 : 1]++;
  asked.clear();
  const people = (lastInfo?.n ?? n) - (lastInfo?.bots?.length ?? 0), pay = people < 2 ? 0 : won ? 10 : 3; // you and computer birds only: as Duel the computer
  store.corn += pay;
  const again = () => { if (!room) { toast('They’ve gone. Send a new invite'); return; } asked.add(myLane()); room.send('a', myLane()); rematch(); };
  if (room?.local) { const ko = duo?.ko ?? lastInfo?.ko ?? []; localDone(placesOf(duoPlan?.game === 'stampede' ? stampedeStandings(champion, wins, ko, n) : duoPlan?.game === 'knockout' ? koStandings(champion, ko, n) : standings(wins, out))); } // against the computer: rivals remember
  if (duoPlan?.game === 'stampede') { // the winner, then by points and how long each lasted
    const ko = duo?.ko ?? lastInfo?.ko ?? [], names = Array.from({ length: n }, (_, k) => nameOf(k)), mine = ko.find((o) => o.k === me);
    if (match) { match.ko = [...ko]; match.hp = duo ? [...duo.hp] : match.hp; }
    let at = mine ? `You lasted ${mine.round} ${mine.round === 1 ? 'ledge' : 'ledges'}.` : `Ledge ${(duoPlan.round ?? 0) + 1}, still standing.`;
    if (room?.local) { // against the computer it keeps your best, as it always has
      const cleared = mine ? mine.round : (duoPlan.round ?? 0) + 1, best = store.herdBest ?? 0;
      if (cleared > best) { store.herdBest = cleared; save(); at += best ? ' New best!' : ' Your first best. Beat it!'; } else at += ` Your best: ${best} ledges.`;
    }
    finishParty(won ? 'You win!' : n === 2 ? 'They win!' : `${names[champion]} wins!`, `${won ? 'Last bird standing!' : at}${tally[0] + tally[1] > 1 ? ` Matches: you ${tally[0]}, ${n === 2 ? 'them' : 'the others'} ${tally[1]}.` : ''}`, podiumHtml(wins, names, [], me, stampedeStandings(champion, wins, ko, n)), [], again, pay);
    return;
  }
  if (duoPlan?.game === 'knockout') { // the last bird standing, then the order they went out in
    const ko = duo?.ko ?? lastInfo?.ko ?? [], names = Array.from({ length: n }, (_, k) => nameOf(k));
    if (match) match.ko = [...ko];
    const why = n === 2 ? 'Sudden death!' : won ? 'Last bird standing!' : `Last bird standing. Rematch?`;
    finishParty(won ? 'You win!' : n === 2 ? 'They win!' : `${names[champion]} wins!`, tally[0] + tally[1] > 1 ? `${why} Matches: you ${tally[0]}, ${n === 2 ? 'them' : 'the others'} ${tally[1]}.` : why, podiumHtml(wins, names, [], me, koStandings(champion, ko, n)), [], again, pay);
    return;
  }
  if (n === 2) {
    const [a, b] = me === 0 ? wins : [...wins].reverse();
    finishParty(won ? 'You win!' : 'They win!', tally[0] + tally[1] > 1 ? `Matches: you ${tally[0]}, them ${tally[1]}.` : won ? 'Closest to the edge, most often.' : 'They want to see you try again.', `<div class="num">${a} : ${b}</div>`, [], again, pay);
  } else {
    const names = Array.from({ length: n }, (_, k) => nameOf(k));
    finishParty(won ? 'You win!' : `${names[champion]} wins!`, tally[0] + tally[1] > 1 ? `Matches: you ${tally[0]}, the others ${tally[1]}.` : `First to ${duoPlan?.to ?? DUO_WINS}. ${won ? 'Closest to the edge, most often.' : 'Rematch?'}`, podiumHtml(wins, names, out, me), [], again, pay);
  }
}
function rematch() {
  if (room?.host && asked.has(0)) {
    const here = seats.filter((s) => s.slot > 0 && !s.gone && room.isUp(s.who));
    if ((here.length || seats.some((s) => s.bot)) && here.every((s) => asked.has(s.slot))) { hostMatch(true); if (room.local) localHello(); return; }
  }
  if (document.body.dataset.screen !== 'over') return;
  const me = myLane(), keen = [...asked].filter((k) => k !== me), many = (lastInfo?.n ?? 2) > 2;
  $('b-again').textContent = asked.has(me) ? (many ? 'Waiting for the others…' : 'Waiting for them…') : keen.length ? (!many ? 'They want a rematch!' : keen.length === 1 ? `${nameOf(keen[0])} wants a rematch!` : `${keen.length} want a rematch!`) : 'Rematch';
}
/* ---------- friends: dares that wait in the app, and live invites ---------- */

let inviting = null; // the friend a live invite is for
const cloud = makeCloud({ on: {
  me() { store.cloud = true; save(); syncProfile(); friendsUI.refresh(); },
  friends(list) { const n = list.filter((f) => isOnline(f)).length; $('friends-tag').textContent = n ? `${n} online` : list.length ? `${list.length} ${list.length === 1 ? 'friend' : 'friends'}` : 'Dare them'; $('party-tag').textContent = n ? `${n} ${n === 1 ? 'friend' : 'friends'} online` : 'Online or 1 phone'; $('b-party').classList.toggle('live', n > 0); friendsUI.refresh(); },
  dares(list, fresh) { friendsUI.dares(list); for (const d of fresh) heardDare(d); if (invited.size) invitesHeard(list); },
} });
const courseOf = (h) => parseCourse(h)?.course ?? null;
const friendName = (uid) => cloud.friend(uid)?.name ?? 'your friend';
const friendsUI = makeFriends({
  cloud, store, save, toast, sound, screen, modes: MODES, tap: () => sound.tap(),
  raceName: (k) => RACES[k]?.name ?? 'Duel', courseName: (d) => courseOf(d.course)?.name ?? 'a course', last: () => store.lastRun, runs: () => store.dareRuns,
  share: (t) => shareText(t), link: (h) => gameUrl(h), play: playDare, dareBack, live: liveInvite,
  open: (tab) => { const was = document.body.dataset.screen, prev = backTo; openFriends(tab); if (was === 'party') backTo = { on: 'friends', go: () => { showParty('online'); backTo = prev; } }; },
  room: () => !!(room?.host && room.code && !match && document.body.dataset.screen === 'online' && !$('n-lobby').hidden), // the host's room, open for more
  invite: (f) => inviteFriend(f), said: (uid) => inviteState(uid), place: () => document.body.dataset.screen === 'party' && place,
  inviting: () => inviting?.uid,
});
function syncProfile() { if (cloud.ready && cloud.me.name) cloud.profile({ bird: store.bird, best: jumpBests(store.bests) }).catch(() => {}); }
async function openFriends(tab) {
  friendsUI.show(tab);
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
    if (recent(d.playedAt)) toast(d.won ? `${friendName(d.to)} beat your ${scoreText(d, d.target)}!` : `${friendName(d.to)} couldn’t beat your ${scoreText(d, d.target)}`);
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
    if (Date.now() - d.at > 180000 || !readCode(d.code)) { cloud.dismiss(d.id); toast('That invite has run out'); return; }
    const id = d.id;
    cloud.seen(id).catch(() => {}).finally(() => setTimeout(() => cloud.dismiss(id), 8000)); // a yes shows in the host's lobby first, then the invite goes
    onlineKind = 'duel';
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
    banner(c.name, 'intro', mine ? `Beat ${fmt(target)} cm, then ${who} gets it back` : `${who} stopped ${fmt(target)} cm from the edge`);
  } else {
    if (typeof d.seed !== 'string' || !MODES[d.style]) return;
    duck(1);
    const unit = unitOf(d) === 'points' ? 'points' : 'jumps';
    beginRun('duel', { seed: d.seed, target, style: d.style, unit });
    screen('play');
    showScore();
    banner(`Beat ${unitText(target, unit)}`, 'intro', `${friendsUI.level(d)}. ${mine ? `Then it goes to ${who}` : `${who}’s dare`}`);
  }
  run.dare = mine ? null : d;
  run.redare = mine ? d.to : null;
  run.redareAt = target;
  run.dareName = who;
  run.friendDare = d;
}
/** A run or a landing finished: answer the dare it was for, or send a new one back. */
function dareDone(got, { leaving = false, quiet = false } = {}) {
  const d = run.dare, close = run.mode === 'close';
  if (leaving && d && !beats(d, got)) return; // mid-run or quitting: only a win is sent, never a loss
  if (d && !close) run.answered = { d, got, won: beats(d, got) };
  if (d && cloud.ready && !(d.best != null && !beats({ kind: close ? 'course' : 'score', target: d.best }, got))) { // only a better go replaces the last, so the run goes on being the dare
    d.best = got;
    cloud.answer(d.id, got).then((won) => {
      if (won == null) return;
      if (!store.tallied.includes(d.id)) { store.tallied = [...store.tallied, d.id].slice(-300); save(); cloud.tally(d.from, won).catch(() => {}); }
      if (!quiet) setTimeout(() => toast(won ? `You beat ${run.dareName ? `${run.dareName}’s` : 'their'} dare! They’ll see it` : `${run.dareName ?? 'They'} will see you got ${close ? `${fmt(got)} cm` : unitText(got, run.unit)}`), 900);
    }).catch(() => {});
  }
  if (run.redare && cloud.ready && got > 0 && (run.redareAt == null || beats({ kind: close ? 'course' : 'score', target: run.redareAt }, got))) {
    const to = run.redare, who = run.dareName;
    run.redare = null;
    cloud.send(to, close ? { kind: 'course', course: courseHash(run.course, got), target: Math.round(got * 10) / 10 } : { kind: 'score', seed: run.seed, style: run.style, target: got, ...(run.unit === 'jumps' ? { mode: 'jumps' } : {}) })
      .then(() => setTimeout(() => toast(`New dare sent to ${who}`), 1200)).catch(() => {});
  }
}
function dareBack(d) {
  if (!d.won) { playDare(d); return; } // lost it: have another go
  const dare = d.kind === 'course' ? { kind: 'course', course: d.course, target: d.got } : { kind: 'score', seed: d.seed, style: d.style, target: d.got, ...(unitOf(d) === 'jumps' ? { mode: 'jumps' } : {}) };
  cloud.send(d.from, dare).then(() => { toast(`Dared ${d.fromName || 'them'} to beat your ${scoreText(d, d.got)}`); sound.goal(); }).catch(() => toast('Couldn’t send it. Check the internet'));
}
/** Play now with a friend: into the room you're hosting, or Together's online setup with their name on the button. */
function liveInvite(f) {
  const was = document.body.dataset.screen;
  if (room?.host && room.code && !match) { if (was !== 'online') screen('online'); inviteFriend(f); return; }
  showParty('online', f);
  if (was === 'friends') backTo = { on: 'party', go: () => openFriends('list') };
}
click('b-friends', openFriends);
setInterval(() => { if (!document.hidden) cloud.beat(); }, 45000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) cloud.beat(); });
if (store.cloud) setTimeout(() => cloud.start().catch(() => {}), 1500); // for the badge and live invites

/* ---------- what a live invite and a shared link call the game ---------- */

// The races are played on Endless's engine now (below): RACES only names them, for invites and links. An older phone that
// gets mode 'rush' or 'last' in a live invite joins, and is asked to update.
const RACES = {
  duel: { name: 'Duel', ask: 'Duel me' },
  rush: { name: 'Rush race', ask: 'Rush race me' },
  last: { name: 'Last bird', ask: 'Race me to the last bird' },
};
let onlineKind = 'duel';
/** What a live invite says the game is: a race by its name, anything else a Duel. */
const inviteMode = () => { const g = setupOf(store).game; return Object.hasOwn(RACES, g) ? g : 'duel'; };
click('n-invite', hostRoom);
click('n-send', async () => {
  const link = gameUrl(joinHash(room.code));
  const r = await shareText(`🐔 ${RACES[inviteMode()].ask} on Cluck Stop, right now: ${link}`);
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
  run.photo = finish.photo;
  run.clip = duo ? duelClip : null; // the match's closest round, as a video
  finish.forget();
  overCard({ title, why, nums, days: rows, share: run.clip ? 'Share replay' : 'Share result', again: 'Rematch', corn });
  sound.goal();
  go('over');
}

/** Can every phone in the room build this course? The new courses need protocol 7, stunt parts 'parts' and the tricks 'tricks2' (CAN). */
function buildable(c) {
  const v7 = seats.every((q) => q.bot || (q.ver ?? 0) >= 7), can = (k) => seats.every((q) => q.slot === 0 || q.bot || q.can?.includes(k));
  return (v7 || !c.v7) && (can('parts') || !c.stunt) && (can('tricks2') || !needsTricks(c)) && (can('jumps3') || !needsJumps(c));
}
function startPass(n) {
  finish.forget();
  const picks = COURSES.filter((c) => c.pack !== 'expert' && buildable(c)).sort(() => Math.random() - 0.5).slice(0, PASS_ROUNDS); // pass-the-phone stays friendly: no Expert courses
  passOn({ n, turn: 0, round: 0, picks, birds: crew(n), totals: Array(n).fill(0), marks: [] });
}
function passOn(pass) {
  beginRun('close', { course: pass.picks[pass.round], pass });
  wear(pass.birds[pass.turn]);
  duck(1);
  screen('play');
  $('t-replay').hidden = true;
  $('t-back').lastChild.textContent = '';
  for (const m of pass.marks) mark(SIDES[m.k].color, m.cm, pname(m.k));
  const net = pass.net;
  if (net) { net.ghost = null; net.holding = false; }
  const T = pass.round * pass.n + pass.turn, botGoes = net && (net.bots.has(pass.turn) || (net.botFrom[pass.turn] != null && T >= net.botFrom[pass.turn]));
  banner(net ? (pass.turn === net.me && !botGoes ? 'Your go!' : `${pname(pass.turn)}’s go`) : `${SIDES[pass.turn].name}’s go`, 'intro', net ? (pass.turn === net.me && !botGoes ? `Round ${pass.round + 1} of ${PASS_ROUNDS}. Hold, then let go` : botGoes ? 'The computer is having a go' : 'Watch their go, live') : pass.turn || pass.round ? 'Pass the phone' : 'One go each. Closest to the edge');
  if (net && pass.turn === net.me && !botGoes) { sound.goal(); buzz('light'); }
  $('banner').style.color = SIDES[pass.turn].color;
  showScore();
}
/** cm, or null for a miss. */
function passed(cm) {
  const p = run.pass, k = p.turn;
  p.totals[k] += cm ?? MISS_CM;
  if (cm != null) {
    p.marks.push({ k, cm });
    mark(SIDES[k].color, cm, pname(k));
    const lead = Math.min(...p.marks.map((m) => m.cm)) === cm;
    sound.perfect(lead ? 3 : 1); buzz('win');
    fx.confetti(wx(stop), bird.root.position.y, 0, lead ? 30 : 12);
    if (stampsFor(take?.vs)) finish.note(`${fmt(cm)} cm${lead && p.marks.length > 1 ? '  ·  In the lead!' : ''}`);
    else pop(`${fmt(cm)} cm`, lead && p.marks.length > 1 ? 'In the lead!' : '', 'gold');
  } else { sound.clunk(); pop('Missed!', `+${MISS_CM} cm`, 'bad'); }
  settled = 1.5;
}
function nextTurn() {
  const p = run.pass;
  if (p.turn + 1 < p.n) p.turn++; else { p.turn = 0; p.round++; p.marks = []; }
  if (p.round < PASS_ROUNDS) { const wait = verdict === 'short' || verdict === 'fall' ? 900 : 0, from = run; go('over'); setTimeout(() => { if (run === from) passOn(p); }, wait); return; }
  const order = p.totals.map((cm, k) => ({ cm, k })).sort((a, b) => a.cm - b.cm), worst = order.at(-1).cm;
  const net = p.net, won = net && order[0].k === net.me;
  if (net && room?.local) localDone(Object.fromEntries(order.map((o) => [o.k, 1 + order.filter((q) => q.cm < o.cm).length]))); // against the computer: rivals remember
  finishParty(net ? (won ? 'You win!' : `${pname(order[0].k)} wins!`) : `${SIDES[order[0].k].name} wins!`, 'Total from the edge. Lower is better.', `<div class="num" style="font-size:58px">${Math.round(order[0].cm)}</div><p>cm</p>`,
    order.map((o) => `<div><span>${escName(pname(o.k)[0] ?? '?')}</span><i style="--w:${Math.max(5, (o.cm / worst) * 100).toFixed(0)}%;--c:${SIDES[o.k].color}"></i><span>${Math.round(o.cm)} cm</span></div>`), net ? () => { if (!room) { toast('They’ve gone. Send a new invite'); return; } asked.add(myLane()); room.send('a', myLane()); rematch(); } : () => startPass(p.n));
  if (net) { tally[won ? 0 : 1]++; rematch(); }
}

/* ---------- Turns online: the same courses on every phone, one go at a time, and everybody watches each go ---------- */

/** A player's name: their own online, a colour on this phone. */
const pname = (k) => run?.pass?.net?.names?.[k] ?? SIDES[k]?.name ?? 'Them';
const escName = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
/** Not your go in an online game of Turns: the bird is somebody else's, or the computer's. say: tell them why. */
function notMyGo(say = true) {
  const p = run?.pass, net = p?.net;
  if (!net || document.body.dataset.screen !== 'play' || (p.turn === net.me && !net.ghost && !isBot(p.turn, turnNow(p)))) return false;
  if (say && performance.now() - (net.said ?? 0) > 1500) { net.said = performance.now(); toast(p.turn === net.me ? 'The computer has your goes now' : `It’s ${pname(p.turn)}’s go. Yours is coming`); }
  return true;
}
const turnNow = (p) => p.round * p.n + p.turn;
/** A computer bird's go: one of the computer birds, or somebody who left (from turn botFrom[k] on, the same on every phone). */
const isBot = (k, T) => { const net = run?.pass?.net; return !!net && (net.bots.has(k) || (net.botFrom[k] != null && T >= net.botFrom[k])); };
/**
 * Your go: tell the others, so their phones play it too. th: holding (phase), tl: let go (tick, phase; -1 for "it ran on by
 * itself"), tc: only a tap. Each hold has its own number, so a message that comes twice, after a lost line, counts once.
 */
function myGo(kind, ...a) {
  const p = run?.pass, net = p?.net;
  if (!net || p.turn !== net.me || net.ghost || replay || !room || isBot(net.me, turnNow(p))) return;
  if (kind === 'th') { net.holding = true; net.told = false; net.seq++; }
  if (kind === 'tl') net.told = true;
  if (kind === 'tc') net.holding = false;
  const m = [kind, turnNow(p), net.seq, ...a];
  if (room.host) { m.push(0); net.log.push(m); } else net.out.push(m);
  room.send(...m);
}
/** A go from another phone, checked, then kept until this phone has caught up with whose turn it is. True if it is new. */
function turnHeard(m) {
  const p = run?.pass, net = p?.net, k = m.at(-1), [kind, T, seq] = m;
  if (!net || !Number.isInteger(k) || k < 0 || k >= p.n || k === net.me || !Number.isInteger(T) || T < 0 || T % p.n !== k || !Number.isInteger(seq) || seq < 0) return false;
  const n = kind === 'tl' ? m[3] : null, phase = kind === 'th' ? m[3] : kind === 'tl' ? m[4] : 0;
  if (kind === 'tl' && !(Number.isInteger(n) && n >= -1 && n < 50000)) return false;
  if (kind !== 'tc' && !(Number.isFinite(phase) && Math.abs(phase) < 1e8)) return false;
  const key = `${kind}${T}.${seq}`;
  if (net.seen.has(key) || isBot(k, T)) return false;
  net.seen.add(key);
  if (room?.host) { net.log.push(m); if (kind === 'tl') net.doneT[k] = Math.max(net.doneT[k] ?? -1, T); }
  net.q.push({ kind, T, k, seq, n, phase });
  net.q.sort((x, y) => x.T - y.T || x.seq - y.seq || (x.kind === 'th' ? 0 : 1) - (y.kind === 'th' ? 0 : 1)); // in order, whatever order they came in
  return true;
}
/** The host: somebody has gone. From their next go not yet played, the computer goes for them, on every phone. */
function turnDrop(k) {
  const p = run?.pass, net = p?.net;
  if (!net || !room?.host || net.botFrom[k] != null || net.bots.has(k)) return;
  const done = net.doneT[k] ?? -1, T0 = done >= 0 ? done + p.n : k;
  net.botFrom[k] = T0;
  const m = ['tb', k, T0];
  net.log.push(m);
  room.send(...m);
  toast(`${pname(k)} is gone. The computer goes for them`);
}
/** Back on the line: hear again what this phone may have missed. The host sends everything; a guest, its own goes. */
function turnCatchUp(who) {
  const net = run?.pass?.net;
  if (!net || !room) return;
  if (room.host) for (const m of net.log) room.sendTo(who, ...m); else for (const m of net.out) room.send(...m);
}
/** Play somebody else's go here: the same plank clock, the same tick. n: when they let go, if we know yet. */
function ghostGo(k, phase, n, seq = -1) {
  const net = run.pass.net;
  held = false;
  net.ghost = { k, n, seq, cap: Infinity, shown: 0 };
  plankFrom = last - phase;
  startHold(last);
  if (n == null) { // not let go yet: never run past where they could still be, in case their word is late
    const off = path.s.findIndex((s) => s > cur.ledge.edge);
    net.ghost.cap = Math.max(0, Math.min(off < 0 ? path.s.length - 1 : off - 2, gateTick >= 0 ? gateTick - 1 : Infinity));
  }
}
/** Back to the start of this go, as it was before anybody held. */
function ghostReset() { go('ready'); birdS = startS; prepareLedge(); run.pass.net.ghost = null; }
/** A computer bird's go: worked out from the room's seed, so every phone plays the same one. It aims at where the edge starts, not where a moving plank happens to be. */
function botGo(k, T) {
  const p = run.pass, r = makeRng(hashString(`${p.net.seed}/turn${T}/${k}`)).next;
  const g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());
  const want = 0.08 + Math.abs(g()) * 0.3, phase = 500 + r() * 1500;
  const n = Math.max(60, Math.round(ticksToReach(cur.ledge, path, (cur.ledge.edge0 ?? cur.ledge.edge) - want) + g() * 30 * TICKS_PER_MS));
  ghostGo(k, phase, n);
  run.pass.net.ghost.bot = true;
}
/** Every frame of an online game of Turns. */
function turnTick() {
  const p = run?.pass, net = p?.net;
  if (!net || document.body.dataset.screen !== 'play' || replay || state === 'over') return;
  const T = turnNow(p), k = p.turn;
  if (net.ghost && state !== 'run') net.ghost = null;
  if (isBot(k, T)) {
    if (net.ghost && !net.ghost.bot && state === 'run') ghostReset(); // they went in the middle of it
    if (k === net.me && net.holding) { net.holding = false; if (state === 'run') ghostReset(); }
    if (!net.ghost && state === 'ready' && clock > 1.1) botGo(k, T);
    return;
  }
  if (k === net.me) {
    if (net.holding && state !== 'run') { if (!net.told) myGo('tl', -1, 0); net.holding = false; } // it ended by itself: a bonk, or held over the edge
    return;
  }
  net.q = net.q.filter((q) => q.T >= T && !(q.T === T && net.ghost && q.seq < net.ghost.seq));
  while (net.q.length && net.q[0].T === T) {
    const q = net.q[0], gh = net.ghost;
    if (q.kind === 'th') { if (state !== 'ready' || gh) break; ghostGo(k, q.phase, null, q.seq); }
    else if (gh && gh.seq !== q.seq) break; // a newer hold, once this one is over
    else if (q.kind === 'tc') { if (gh && state === 'run') { go('ready'); birdS = startS; net.ghost = null; } }
    else if (gh && state === 'run') { if (q.n < 0) gh.n = -1; else if (gh.shown > q.n) { ghostReset(); ghostGo(k, q.phase, q.n, q.seq); } else gh.n = q.n; }
    else if (state === 'ready' && q.n >= 0) ghostGo(k, q.phase, q.n, q.seq); // their press never came: play it all
    else if (state !== 'ready' && !gh) break; // still finishing the go before
    net.q.shift();
  }
}
/** The host: pick the courses and start everybody off. */
function hostTurns() {
  const forced = window.__cluck?.turnsWith?.filter(buildable); // tests only (tools/turns-online.mjs STUNTS=1): these courses, if every phone can build them
  const picks = (forced?.length ? forced : turnsPicks(COURSES, duoPlan.mix, PASS_ROUNDS, Math.random, buildable)).map((c) => courseHash(c)); // the floors row picks which courses
  const info = { n: match.n, seed: duoPlan.seed, courses: picks, birds: seats.map((q) => q.bird), names: seats.map((q) => q.name), bots: seats.filter((q) => q.bot).map((q) => q.slot) };
  for (const s of seats.slice(1)) if (!s.bot && !s.away && !s.gone) room.sendTo(s.who, 'tp', { ...info, you: s.slot });
  startTurns({ ...info, you: 0, courses: picks.map(courseOf) });
}
function startTurns(i) {
  finish.forget();
  lastInfo = { n: i.n, you: i.you, names: i.names, birds: i.birds, out: [], setup: { ...setupOf(store), seats: i.n, game: 'turns' } };
  asked.clear();
  document.body.classList.remove('lost');
  passOn({ n: i.n, turn: 0, round: 0, picks: i.courses, birds: i.birds, totals: Array(i.n).fill(0), marks: [], net: { me: i.you, names: i.names, bots: new Set(i.bots), seed: i.seed, q: [], ghost: null, seq: 0, seen: new Set(), log: [], out: [], doneT: [], botFrom: [] } });
}

/* ---------- Endless online and the races: the same endless ledges on two to four phones at once, each at their own pace ---------- */

// Every phone plays its own run of the same seed (makeLedge, through ledgeFor) and tells the others how it is going. The host
// is the referee: who is out, in what order, and who won (pack.js does the sums, with each game's own rule). Computer birds
// run from the seed, the same on every phone, and the host says when one is out. Endless, Rush race and Last bird are all
// played like this; the plan says which (game), at what pace, and on which floors (mix), and carries a print of the first
// ledges (fp) so a phone that would build other ledges is asked to update instead of racing on them.
// xp: the plan (host). xu: jumps, golds, closest stop, ledge, [lane], Rush clock. xs: a stop on a ledge, for its flag. xo: I'm
// out (a guest). xk: somebody is out, and when (host). xw: it's over: the winner and everybody's line (host). A guest's news
// comes to the host, which adds whose it is and passes it on.
const PACK_GRACE = 20000; // ms to get the line back before you count as out
const packName = (k) => run?.pack?.names?.[k] ?? SIDES[k]?.name ?? 'Them';
const packLane = (pk, k) => Number.isInteger(k) && k >= 0 && k < pk.n && k !== pk.me && !pk.bots.has(k);
const roundCm = (cm) => (cm == null ? null : Math.round(cm * 100) / 100);
/** What both phones build the first ledges from, in a short print for the plan. */
const packPrint = (seed, pace, mix) => ledgePrint(Array.from({ length: 4 }, (_, i) => makeLedge(seed, i, ledgeOpts(pace, mix))));
/** The host: the plan, then everybody starts. */
function hostPack() {
  const set = setupOf(store), game = packGameOf(set.game), pace = paceFor(game, set.pace), mix = FLOOR_MIXES[set.mix] ? set.mix : 'mix';
  const info = { n: match.n, seed: duoPlan.seed, game, pace, mix, fp: packPrint(duoPlan.seed, pace, mix), birds: seats.map((q) => q.bird), names: seats.map((q) => q.name), bots: seats.filter((q) => q.bot).map((q) => q.slot),
    ...(seats.every((s) => s.slot === 0 || s.bot || s.can?.includes('band')) ? { bd: 1 } : {}) }; // bd: the host deals the computer birds, with the rubber band ('xt'); only if every phone knows how
  for (const s of seats.slice(1)) if (!s.bot && !s.away && !s.gone) room.sendTo(s.who, 'xp', { ...info, you: s.slot, ...(s.can?.includes('ghost') ? { gh: 1 } : {}) }); // gh: this host passes ghosts on
  startPack({ ...info, you: 0, gh: true });
}
/** A guest: the plan, checked. late: the game began without this page (it was opened again), so it can only watch. */
function packPlan(i) {
  if (!i || typeof i !== 'object' || Array.isArray(i)) return false;
  const n = Number.isInteger(i.n) && i.n >= 2 && i.n <= MAX_PLAYERS ? i.n : 0, you = Number.isInteger(i.you) && i.you >= 1 && i.you < n ? i.you : -1;
  if (!n || you < 0 || typeof i.seed !== 'string' || !/^[a-z0-9]{1,12}$/.test(i.seed)) return false;
  if (run?.pack?.seed === i.seed) return true; // back on the line, and still playing
  const game = packGameOf(i.game), pace = paceFor(game, i.pace), mix = FLOOR_MIXES[i.mix] ? i.mix : 'mix';
  if (hostVer != null && hostVer < PACK_GAMES[game].ver) return false; // an older host deals other Hard ledges, and no races
  if (typeof i.fp === 'string' && i.fp !== packPrint(i.seed, pace, mix)) return false; // we'd build other ledges: update first
  const each = (a, f) => Array.from({ length: n }, (_, k) => f(Array.isArray(a) ? a[k] : undefined, k));
  startPack({ n, you, seed: i.seed, game, pace, mix, late: !!i.late, vt: Number.isFinite(i.vt) && i.vt > 0 ? i.vt : 0, gh: i.gh === 1, bd: i.bd === 1,
    birds: each(i.birds, (b, k) => (FLOCK.some((q) => q.id === b) ? b : k === you ? store.bird : 'hen')),
    names: each(i.names, (s, k) => cleanName(s) ?? (k === 0 ? hostName : null) ?? SIDES[k].name),
    bots: (Array.isArray(i.bots) ? i.bots : []).filter((k, j, a) => Number.isInteger(k) && k > 0 && k < n && k !== you && a.indexOf(k) === j) });
  return true;
}
/** How each game opens: a banner, and the first time, a line on what to do. */
const PACK_INTRO = {
  endless: { title: 'Endless', line: (n) => `${n} birds, the same ledges. Last bird standing wins`, seen: 'packOnline', tip: 'Everyone’s jumps are up top. Fall or get caught and you’re out' },
  rush: { title: 'Rush race!', line: (n) => `${n} birds, 60 seconds each. Most jumps wins`, seen: 'rushRace', tip: 'Everyone’s jumps and clocks are up top. A miss costs 3 seconds' },
  last: { title: 'Last bird!', line: (n) => `${n} birds, Hard ledges. Don’t fall first`, seen: 'lastBird', tip: 'Fall or get caught and you’re out. Be the last bird standing' },
};
function startPack(i) {
  finish.forget();
  const game = packGameOf(i.game), mix = i.mix ?? 'mix';
  lastInfo = { n: i.n, you: i.you, names: i.names, birds: i.birds, out: [], setup: { ...setupOf(store), seats: i.n, game, pace: i.pace, mix } };
  asked.clear();
  document.body.classList.remove('lost', 'far', 'picking');
  beginRun('race', { seed: i.seed, style: i.pace, mix }); // no kit: the same for everybody
  const bots = new Set(i.bots), pk = run.pack = { n: i.n, me: i.you, seed: i.seed, pace: i.pace, game, mix, names: i.names, bots, band: !!i.bd,
    plans: Array.from({ length: i.n }, (_, k) => (!bots.has(k) ? null : i.bd ? botPlan(i.seed, k, i.pace) : botRun(i.seed, k, i.pace))), // bd: dealt a ledge at a time (packDeal, 'xt')
    line: Array.from({ length: i.n }, () => freshBird()), stops: Array.from({ length: i.n }, () => ({})), shown: new Set(), ko: new Set(),
    vt: i.vt ?? 0, at: performance.now(), seq: 0, log: [], told: '', painted: '', lead: -1, leadAt: 0, mine: false, final: null, pay: 0, outbox: null,
    clocks: Array(i.n).fill(null), was: Array(i.n).fill(0), passAt: 0, // Rush race: everybody's clock, and the jumps last time, for "Ann passed you!"
    gh: !!i.gh, my: { holding: false, i: 0, seq: 0, n: null, sent: null }, on: Array(i.n).fill(0), began: performance.now(), taught: false }; // ghosts: gh, my go (my), the ledge each is on (on)
  ghosts.start({ n: i.n, me: i.you, names: i.names, birds: i.birds, colors: SIDES.map((q) => q.color), bots, plans: pk.plans, seed: i.seed });
  pk.timer = setInterval(() => packTick(pk), 250);
  document.body.classList.add('packing');
  screen('play');
  showScore();
  if (i.late) { pk.mine = true; go('over'); room?.send('xo', 0, 0, null, 'gone'); specOut(); return; } // back too late to play: watch the rest
  const intro = PACK_INTRO[game];
  banner(intro.title, 'intro', `${intro.line(i.n)}${mix !== 'mix' ? ` · ${FLOOR_MIXES[mix].name} floors` : ''}`);
  sound.go();
  buzz('heavy');
  if (!store.seen[intro.seen]) { store.seen[intro.seen] = true; save(); setTimeout(() => { if (run?.pack === pk && !pk.mine) toast(intro.tip); }, 2800); }
}
/** Four times a second: the computer birds run on (four times as fast once no person is left running), and the host referees them. */
function packTick(pk) {
  if (run?.pack !== pk) { clearInterval(pk.timer); return; }
  if (pk.final) return;
  const now = performance.now(), dt = Math.min(1, (now - pk.at) / 1000);
  pk.at = now;
  pk.vt += dt * (pk.line.some((b, k) => !b.out && !pk.bots.has(k)) ? 1 : 4);
  if (pk.band && room?.host) packDeal(pk);
  let changed = false;
  for (const k of pk.bots) {
    const b = pk.line[k];
    if (b.out) continue;
    const at = botAt(pk.plans[k], pk.vt);
    if (at.left != null && Math.ceil(at.left) !== pk.clocks[k]) { pk.clocks[k] = Math.ceil(at.left); changed = true; }
    if (at.score !== b.score) { Object.assign(b, { score: at.score, golds: at.golds, best: at.best }); changed = true; packFlag(k, run.i); }
    if (at.out && room?.host) { packOut(k, pk.plans[k].out, pk.plans[k].out.cause); return; }
  }
  if (changed) { packNews(); if (room?.host) packJudge(); else if (pk.mine) packCard(); }
}
/**
 * The host: deal each computer bird its next ledge a moment before it starts it (BAND.lead seconds), at a tempo pulled by
 * the jumps of the people still running (pack.js bandTempo), and tell every phone: ['xt', lane, ledge, tempo]. Every phone
 * deals the same tempos in order, so they all have the same run, table and ghosts. Kept in the log for whoever comes back.
 */
function packDeal(pk) {
  const people = pk.line.flatMap((b, k) => (!b.out && !pk.bots.has(k) ? [b.score] : []));
  for (const k of pk.bots) {
    const p = pk.plans[k];
    for (let nx = botNext(p); nx && pk.vt >= nx.at - BAND.lead; nx = botNext(p)) {
      const m = ['xt', k, nx.i, bandTempo(nx.i, people, pk.pace)];
      dealBot(p, m[3]);
      pk.log.push(m);
      room.send(...m);
    }
  }
}
/** A guest: the host dealt computer bird k its ledge i at tempo f. In order only; one that comes early waits for the rest. */
function packDealt(pk, k, i, f) {
  if (!pk.band || !pk.bots.has(k) || !Number.isInteger(i) || i < 0 || i > 5000) return;
  const p = pk.plans[k], wait = (pk.early ??= {})[k] ??= {};
  wait[i] = tempoOf(f);
  for (let nx = botNext(p); nx && wait[nx.i] != null; nx = botNext(p)) { const t = wait[nx.i]; delete wait[nx.i]; dealBot(p, t); }
}
/** Your run, as it goes: tell the others, only when something changed. From showScore. A Rush clock every couple of seconds. */
function packTell() {
  const pk = run.pack;
  if (!pk.mine && !pk.final) {
    const best = roundCm(run.closest), left = pk.game === 'rush' && run.left != null ? Math.max(0, Math.ceil(run.left)) : null;
    const tick = left == null ? '' : left > 10 ? 2 * Math.ceil(left / 2) : left, key = `${run.score},${run.perfects},${best},${run.i},${tick}`;
    Object.assign(pk.line[pk.me], { score: run.score, golds: run.perfects, best });
    if (left != null) pk.clocks[pk.me] = left;
    if (key !== pk.told && room) {
      pk.told = key;
      if (room.host) { room.send('xu', run.score, run.perfects, best, run.i, 0, left); packJudge(); } else room.send('xu', run.score, run.perfects, best, run.i, null, left);
    }
  }
  packNews();
}
/** You stopped on a ledge: your flag on their phones. */
function packStop(i, cm) {
  const pk = run.pack;
  if (pk.mine || pk.final) return;
  pk.stops[pk.me][i] = cm;
  if (room?.host) room.send('xs', i, cm, 0); else room?.send('xs', i, cm);
}
/** The strip at the top, who took the lead, and in a Rush race who passed whom. */
function packNews() {
  const pk = run?.pack;
  if (!pk) return;
  const lead = leaderOf(pk.line), rush = pk.game === 'rush', playing = !pk.mine && !pk.final;
  if (lead >= 0 && lead !== pk.lead) {
    if (playing && !rush && performance.now() - pk.leadAt > 2500) { pk.leadAt = performance.now(); toast(lead === pk.me ? 'You took the lead!' : `${packName(lead)} took the lead`); }
    pk.lead = lead;
  }
  if (rush) { // told when someone passes you, or you pass them
    const now = pk.line.map((b) => b.score), mine = passes(pk.was, now).filter(([k, j]) => k === pk.me || j === pk.me);
    pk.was = now;
    if (playing && mine.length && performance.now() - pk.passAt > 1500) {
      pk.passAt = performance.now();
      const [k, j] = mine[0];
      if (j === pk.me) { toast(`${packName(k)} passed you!`); buzz('light'); } else toast(`You passed ${packName(j)}!`);
    }
  }
  const alive = pk.line.filter((b) => !b.out).length, need = !pk.final && pk.game === 'endless' && alive === 1 && !pk.line[pk.me].out ? toWin(pk.line, pk.me) : 0;
  const clock = (b, k) => (rush && !b.out && pk.clocks[k] != null ? `<small>⏱${pk.clocks[k]}</small>` : '');
  const html = pk.line.map((b, k) => `<li style="--p:${SIDES[k].color}" class="${[k === lead ? 'lead' : '', k === pk.me ? 'me' : '', b.out ? 'out' : ''].join(' ').trim()}"><i></i><span>${escName(k === pk.me ? 'You' : packName(k))}</span><b>${b.score}</b>${b.golds ? `<small>★${b.golds}</small>` : ''}${clock(b, k)}${!b.out && watchersOf(pk.watch, pk.line, k).length ? `<em title="watching">👀${watchersOf(pk.watch, pk.line, k).length}</em>` : ''}</li>`).join('')
    + (need ? `<li class="lead"><span>To win</span><b>${need}</b></li>` : '');
  if (html !== pk.painted) { pk.painted = html; $('pack').innerHTML = html; } // names are escaped
  packAhead(pk);
}
/** Who is on another ledge than you, under the strip: "Ann · 2 ahead". Whoever is on yours runs there as a ghost. */
function packAhead(pk) {
  const list = [];
  for (let k = 0; k < pk.n && !pk.mine && !pk.final; k++) {
    if (k === pk.me || pk.line[k].out) continue;
    const d = (pk.bots.has(k) ? pk.line[k].score : Math.max(pk.on[k], ghosts.ledgeOf(k) ?? 0)) - run.i;
    if (d) list.push(`<span style="--p:${SIDES[k].color}">${escName(packName(k))} · ${Math.abs(d)} ${d > 0 ? 'ahead' : 'behind'}</span>`);
  }
  const html = list.join('');
  if (html !== pk.chip) { pk.chip = html; aheadChip.innerHTML = html; } // names are escaped
}
/** The flags of the others' stops on the ledge you are on. */
function packFlags() {
  const pk = run.pack;
  clearMarks();
  pk.shown.clear();
  for (let k = 0; k < pk.n; k++) packFlag(k, run.i);
}
function packFlag(k, i) {
  const pk = run.pack;
  if (k === pk.me || i !== run.i || pk.shown.has(k) || pk.mine) return;
  const cm = pk.bots.has(k) ? (pk.line[k].score > i ? pk.plans[k].ledges[i]?.cm : null) : pk.stops[k][i];
  if (cm == null) return;
  pk.shown.add(k);
  mark(SIDES[k].color, cm, packName(k));
}
/** Everything about Endless and the races from another phone, checked before it is used. who: which guest, on the host. */
function packHeard(kind, x, who) {
  const host = room.host;
  if (kind === 'xp') { if (!host && !packPlan(x[0])) { room.send('v'); endVersions(); } return; }
  const pk = run?.pack;
  if (!pk) return;
  if (kind === 'xu') {
    const k = host ? seatOf(who)?.slot : x[4], rec = readBird(x), left = Number.isInteger(x[5]) && x[5] >= 0 && x[5] < 1000 ? x[5] : null;
    if (!packLane(pk, k) || !rec) return;
    const b = pk.line[k];
    if (b.out || rec.score < b.score) return; // out already, or an old one
    Object.assign(b, rec);
    if (left != null) pk.clocks[k] = left; // Rush race: their clock
    if (Number.isInteger(x[3]) && x[3] >= 0 && x[3] < 5000) pk.on[k] = x[3]; // the ledge they are on
    if (host) { room.sendExcept(who, 'xu', rec.score, rec.golds, rec.best, Number.isInteger(x[3]) ? x[3] : rec.score, k, left); packJudge(); }
    packNews();
    if (pk.mine) packCard();
  } else if (kind === 'xs') {
    const k = host ? seatOf(who)?.slot : x[2], [i, cm] = x;
    if (!packLane(pk, k) || !Number.isInteger(i) || i < 0 || i > 5000 || !Number.isFinite(cm) || cm < 0 || cm > 2000) return;
    pk.stops[k][i] = cm;
    packFlag(k, i);
    if (host) room.sendExcept(who, 'xs', i, cm, k);
  } else if (kind === 'xo' && host) { // a guest is out
    const k = seatOf(who)?.slot;
    if (!packLane(pk, k)) return;
    packOut(k, readBird(x) ?? pk.line[k], causeOf(x[3]));
  } else if (kind === 'xk' && !host) {
    const [k, , , , cause, order] = x, rec = readBird(x.slice(1));
    if (!Number.isInteger(k) || k < 0 || k >= pk.n || !rec || !Number.isInteger(order) || pk.ko.has(k) || pk.final) return;
    pk.ko.add(k);
    Object.assign(pk.line[k], rec, { out: true, order, cause: causeOf(cause) });
    if (k === pk.me && !pk.mine) { toast('You lost the line, so you’re out'); packOver(true); return; }
    packKnocked(k);
    packNews();
    if (pk.mine) packCard();
  } else if (kind === 'xt' && !host) packDealt(pk, x[0], x[1], x[2]); // a computer bird's next ledge, from the host
  else if (kind === 'xw' && !host) packFinal(x[0], x[1]);
}
/** The host: somebody is out. Everybody hears it, in this order. */
function packOut(k, rec, cause) {
  const pk = run?.pack;
  if (!pk || !room?.host || pk.final || pk.line[k].out) return;
  const b = pk.line[k], best = [rec.best, b.best].filter((c) => c != null);
  Object.assign(b, { score: Math.max(b.score, rec.score), golds: Math.max(b.golds, rec.golds), best: best.length ? Math.min(...best) : null, out: true, order: pk.seq++, cause });
  pk.ko.add(k);
  const m = ['xk', k, b.score, b.golds, b.best, cause, b.order];
  pk.log.push(m);
  room.send(...m);
  if (k !== pk.me) packKnocked(k);
  packNews();
  packJudge();
  if (pk.mine && !pk.final) packCard();
}
/** Somebody else is out: say so. If that leaves you as the last bird, say what it takes to win. */
function packKnocked(k) {
  const pk = run.pack, alive = pk.line.filter((b) => !b.out).length;
  if (pk.final) return;
  if (!pk.mine) toast(`${packName(k)} ${CAUSES[pk.line[k].cause] ?? 'is out'}!${alive > 1 ? ` ${alive} ${pk.game === 'rush' ? 'still running' : 'birds left'}` : ''}`);
  if (alive !== 1 || pk.line[pk.me].out || pk.game === 'last') return; // Last bird: the one left has already won
  const more = toWin(pk.line, pk.me) - run.score;
  if (pk.game === 'rush') { banner('Last one running!', 'go', more > 0 ? `${more} more ${more === 1 ? 'jump' : 'jumps'} to win` : 'You’re in front. Keep it up'); sound.goal(); return; }
  if (more > 0) { banner('Last bird!', 'go', `${more} more ${more === 1 ? 'jump' : 'jumps'} to win`); sound.goal(); }
}
/** The host: is it over? Then everybody gets the same table. */
function packJudge() {
  const pk = run?.pack;
  if (!pk || !room?.host || pk.final) return;
  const w = packWinner(pk.line, pk.game);
  if (w < 0) return;
  const list = pk.line.map((b, k) => [k, b.score, b.golds, b.best, b.out ? 1 : 0, b.order, b.cause]), m = ['xw', w, list];
  pk.log.push(m);
  room.send(...m);
  packFinal(w, list);
}
function packFinal(w, list) {
  const pk = run?.pack;
  if (!pk || pk.final || !Number.isInteger(w) || w < 0 || w >= pk.n || !Array.isArray(list) || list.length !== pk.n) return;
  if (!list.every((e) => Array.isArray(e) && Number.isInteger(e[0]) && e[0] >= 0 && e[0] < pk.n && readBird(e.slice(1)))) return;
  for (const e of list) Object.assign(pk.line[e[0]], readBird(e.slice(1)), { out: !!e[4], order: Number.isInteger(e[5]) ? e[5] : -1, cause: e[4] ? causeOf(e[6]) : '' });
  const wins = packWinners(pk.line, pk.game);
  if (!wins.includes(w)) wins.unshift(w); // the host's word stands
  pk.final = { w, wins };
  clearInterval(pk.timer);
  if (room?.local) { // against the computer: rivals remember, and one of them has a word
    localDone(placesOf(rankPack(pk.line, pk.game)));
    const k = [...pk.bots][Math.floor(Math.random() * pk.bots.size)], says = banter('end', Math.random());
    if (k != null && says != null) setTimeout(() => { if (run?.pack === pk) say(k, says); }, 900);
  }
  const people = pk.n - pk.bots.size, place = rankPack(pk.line, pk.game).find((s) => s.k === pk.me)?.place ?? pk.n, won = wins.includes(pk.me), draw = wins.length > 1;
  pk.pay = people < 2 ? 0 : won ? (draw ? 5 : 10) : pk.n > 2 && place === 2 ? 5 : 3; // you and computer birds only: as a duel with the computer
  store.corn += pk.pay;
  if (!(won && draw)) tally[won ? 0 : 1]++;
  series.games++;
  for (let k = 0; k < pk.n; k++) if (!pk.bots.has(k)) series.wins.set(pk.names[k], (series.wins.get(pk.names[k]) ?? 0) + (wins.includes(k) ? 1 : 0));
  save();
  packNews();
  if (pk.mine) specLast(() => { if (run?.pack === pk) packCard(true); }); // watching: the feed plays to the last moment, then everybody to the results
  else if (won) { banner('You win!', 'go', pk.game === 'rush' ? 'Most jumps' : 'Last bird standing'); sound.goal(); buzz('win'); } // it ends as soon as you're standing
  else packOver(true);
}
/** Your run is over: you fell, got caught or ran out of time, or it was won. From endRun. silent: the host already knows. */
function packOver(silent = false) {
  const pk = run.pack;
  if (pk.mine) return;
  pk.mine = true;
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
  if (!pk.final && !silent) {
    const cause = run.cause === 'time' ? 'time' : verdict === 'fall' ? 'fell' : 'fox', rec = { score: run.score, golds: run.perfects, best: roundCm(run.closest) };
    if (pk.game === 'rush') pk.clocks[pk.me] = 0;
    if (room?.host) packOut(pk.me, rec, cause);
    else { Object.assign(pk.line[pk.me], rec, { out: true, cause }); pk.outbox = ['xo', rec.score, rec.golds, rec.best, cause]; room?.send(...pk.outbox); packNews(); }
  }
  if (pk.final?.wins.includes(pk.me)) fx.confetti(bird.root.position.x, bird.root.position.y + 1, 0, 40);
  if (pk.final) packCard(true); else specOut(); // still birds running: watch them, the results come at the end
}
/** "Series: You 2 · Ann 1", once a room has played more than one game. */
function seriesLine(pk) {
  if (series.games < 2) return '';
  const list = [...series.wins].sort((a, b) => b[1] - a[1]).map(([name, w]) => `${name === pk.names[pk.me] ? 'You' : name} ${w}`);
  return ` Series: ${list.join(' · ')}.`;
}
/** Why it was won, in a line, for each game. */
function packWhy(pk, f, list) {
  const me = pk.me, name = (k) => (k === me ? 'You' : packName(k)), top = pk.line[f.w], next = list.find((s) => !f.wins.includes(s.k));
  if (pk.game === 'rush') {
    if (f.wins.length > 1) return `Level on jumps and golds: ${f.wins.map(name).join(' and ')}!`;
    if (next && next.score === top.score) return `Level on jumps: more golds wins it (${top.golds} to ${next.golds}).`;
    return `Most jumps when the clocks ran out${next ? `, ${top.score} to ${next.score}` : ''}.`;
  }
  if (pk.game === 'last') return !top.out ? `${f.w === me ? 'You were' : `${packName(f.w)} was`} the last bird standing.` : `${name(f.w)} went out last.`;
  return !top.out ? `${name(f.w)} outlasted everyone${next ? `, and passed ${next.score}` : ''}.`
    : next && next.score === top.score ? (next.golds === top.golds ? 'Level on jumps and golds: the closest stop wins it.' : 'Level on jumps: more golds wins it.')
      : `Everyone’s out. ${name(f.w)} got furthest.`;
}
/** The end card: live standings while the others run, then the result. full: draw the whole card, not just the table. */
function packCard(full = false) {
  const pk = run.pack, f = pk.final, me = pk.me, list = rankPack(pk.line, pk.game);
  let title, why;
  if (f) {
    const draw = f.wins.length > 1;
    title = draw ? (f.wins.includes(me) ? 'Draw!' : `${f.wins.map(packName).join(' & ')} draw!`) : f.w === me ? 'You win!' : `${packName(f.w)} wins!`;
    why = packWhy(pk, f, list);
    if (tally[0] + tally[1] > 1 && !seriesLine(pk)) why += ` Games: you ${tally[0]}, the others ${tally[1]}.`;
    why += seriesLine(pk);
  } else {
    const runners = list.filter((s) => !s.out);
    title = pk.game === 'rush' && pk.line[me].cause === 'time' ? 'Time!' : 'You’re out!';
    why = pk.game === 'rush' ? `${runners.length} still running. The table moves as they go.`
      : pk.game === 'last' ? `${runners.length} birds still standing. The last one wins.`
        : runners.length === 1 ? `${packName(runners[0].k)} is the last bird, and needs ${toWin(pk.line, runners[0].k)} to win.` : `${runners.length} birds still running. The table moves as they go.`;
  }
  const crown = (s) => (s.out ? '' : f ? '👑' : pk.game === 'rush' && pk.clocks[s.k] != null ? `⏱${pk.clocks[s.k]}` : 'running');
  const rows = list.map((s) => `<li data-k="${s.k}" style="--p:${SIDES[s.k].color}"${s.k === me ? ' class="me"' : ''}><b>${s.place}</b><span>${escName(packName(s.k))}</span><small${s.out ? '' : ' class="live"'}>${[s.golds ? `★${s.golds}` : '', crown(s)].filter(Boolean).join(' ')}</small><i>${s.score}</i></li>`); // the big number is jumps
  const recap = f ? recapPack(pk.line, pk.names.map((s) => escName(s)), me, pk.game) : [];
  const nums = `<ol class="podium">${rows.join('')}</ol><p>Jumps, and ★ golds${run.doubled ? ` · yours ${doubledNote(run.doubled)}` : ''}</p>${recap.map((l) => `<p class="recap">${l}</p>`).join('')}`; // names are escaped
  run.rematch = f ? () => { if (!room) { toast('They’ve gone. Send a new invite'); return; } asked.add(myLane()); room.send('a', myLane()); rematch(); } : () => toast('Birds are still running. Rematch at the end');
  if (full) {
    duck(0.45);
    overCard({ title, why, nums, share: 'Share result', again: f ? 'Rematch' : 'Waiting for the end…', corn: run.purse + pk.pay });
    if (f) sound.goal();
  } else { $('o-title').textContent = title; $('o-why').textContent = why; $('o-nums').innerHTML = nums; } // names are escaped
  if (f) rematch();
}
/** The host: somebody is back on the line, or opened the game again. Tell them everything so far. */
function packCatchUp(who) {
  const pk = run.pack, s = seatOf(who);
  if (!s) return;
  room.sendTo(who, 'xp', { n: pk.n, you: s.slot, seed: pk.seed, game: pk.game, pace: pk.pace, mix: pk.mix, fp: packPrint(pk.seed, pk.pace, pk.mix), birds: seats.map((q) => q.bird), names: pk.names, bots: [...pk.bots], late: 1, vt: pk.vt, ...(pk.band ? { bd: 1 } : {}) });
  pk.line.forEach((b, k) => { if (k !== s.slot && !pk.bots.has(k) && !b.out) room.sendTo(who, 'xu', b.score, b.golds, b.best, pk.on?.[k] ?? b.score, k, pk.clocks[k]); }); // the ledge they are on: with Double jumps, jumps run ahead of ledges
  pk.stops.forEach((st, k) => { if (k !== s.slot) for (const [i, cm] of Object.entries(st).slice(-20)) room.sendTo(who, 'xs', +i, cm, k); });
  for (const m of pk.log) room.sendTo(who, ...m);
}
/** A guest, back on the line: say again how your run is going, in case it was lost. */
function packResend() {
  const pk = run?.pack;
  if (!pk || !room || room.host) return;
  if (pk.outbox) room.send(...pk.outbox); else { pk.told = ''; packTell(); }
}

/* ---------- Endless online: the others as ghosts on your ledge, live (ghosts.js draws them) ---------- */

// Only when you press and let go is sent: every phone has the same ledge, so it can play the run in between itself.
// yh: holding (ledge, which go, where the run starts). yl: let go (ledge, go, ticks or -1 for "it ended by itself", where it
// ended, how (ghosts.js HOWS), cm short of the edge if on the plank). yf: it ended elsewhere after all, a flap or a rescue
// (ledge, go, end, how, cm). yc: never mind, a tap or a rewind (ledge, go). The host adds whose it is, last, and passes it on
// to the phones that said 'ghost' in 'b' (CAN). A guest sends them only to a host that passes them on (gh in its plan).
const ghosts = makeGhosts({ scene, ledgeOf: (i) => ledgeFor(i) });
const aheadChip = Object.assign(document.createElement('p'), { id: 'ghostchip' });
$('pack').after(aheadChip);
const Y_AT = { yh: 3, yl: 6, yf: 5, yc: 2 }; // where the host puts whose it is
const AFTER = new Set(['skid', 'settle', 'lunge', 'totter', 'midair', 'falling', 'caught', 'rescue']); // after letting go, on the same ledge
const howOf = (v) => (v === 'perfect' ? 'p' : v === 'safe' ? 's' : v === 'fall' ? 'f' : 'c');
const r3 = (s) => Math.round(s * 1000) / 1000;
/** Your go, to every phone that shows ghosts. */
function ghostSay(kind, ...a) {
  const pk = run?.pack;
  if (!room || !pk?.gh || pk.mine || pk.final) return;
  if (!room.host) { room.send(kind, ...a); return; }
  for (const s of seats) if (s.slot > 0 && !s.bot && !s.away && !s.gone && s.can?.includes('ghost')) room.sendTo(s.who, kind, ...a, 0);
}
/** You let go after n ticks. From letGo. */
function packLet(n) { const m = run.pack?.my; if (m?.holding) m.n = n; }
/** Every frame of your Endless online run: watch your own go and tell the others when you press, let go, or it changes. */
function packWatch() {
  const pk = run.pack, m = pk.my;
  if (pk.mine || pk.final) return;
  if (state === 'run') {
    if (!m.holding) { Object.assign(m, { holding: true, i: run.i, seq: m.seq + 1, n: null, sent: null }); ghostSay('yh', m.i, m.seq, r3(startS)); }
    return;
  }
  const cmOf = (how, end) => (how === 'p' || how === 's' ? roundCm(edgeCm(cur.ledge, end)) : null);
  if (m.holding) {
    m.holding = false;
    if (state === 'ready' || state === 'rewind' || m.i !== run.i) { ghostSay('yc', m.i, m.seq); return; } // a tap, a bonk or a lesson
    const skidding = state === 'skid' && m.n != null, end = skidding ? stop : birdS, how = skidding ? howOf(verdict) : verdict === 'fall' ? 'h' : 'c';
    m.sent = { end, how };
    ghostSay('yl', m.i, m.seq, m.n ?? -1, r3(end), how, cmOf(how, end));
    return;
  }
  if (!m.sent || m.i !== run.i) return;
  if (state === 'rewind') { m.sent = null; ghostSay('yc', m.i, m.seq); return; }
  if (!AFTER.has(state)) return;
  const end = state === 'rescue' ? footing() : m.sent.how === 'h' ? m.sent.end : stop, how = state === 'rescue' ? 's' : m.sent.how === 'h' ? 'h' : howOf(verdict); // a flap, a rescue, or the fox
  if (Math.abs(end - m.sent.end) > 0.004 || how !== m.sent.how) { m.sent = { end, how }; ghostSay('yf', m.i, m.seq, r3(end), how, cmOf(how, end)); }
}
/** A ghost's go from another phone, checked before it is used. who: which guest, on the host. */
function ghostHeard(kind, x, who) {
  const pk = run?.pack, at = Y_AT[kind];
  if (!pk || at == null || pk.final) return;
  const k = room.host ? seatOf(who)?.slot : x[at], [i, seq] = x;
  if (!packLane(pk, k) || pk.line[k].out || !Number.isInteger(i) || i < 0 || i > 5000 || !Number.isInteger(seq) || seq < 0 || seq > 1e6) return;
  const s = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi, how = kind === 'yl' ? x[4] : x[3], cm = kind === 'yl' ? x[5] : x[4];
  if (kind === 'yh' && !s(x[2], 0, 60)) return;
  if (kind === 'yl' && !(Number.isInteger(x[2]) && x[2] >= -1 && x[2] < 50000 && s(x[3], -60, 200))) return;
  if (kind === 'yf' && !s(x[2], -60, 200)) return;
  if ((kind === 'yl' || kind === 'yf') && (!HOWS.includes(how) || !(cm === null || s(cm, 0, 2000)))) return;
  const m = x.slice(0, at);
  if (!ghosts.hear(kind, m, k)) return;
  if (kind === 'yh' && i > pk.on[k]) pk.on[k] = i;
  if (room.host) for (const q of seats) if (q.slot > 0 && q.slot !== k && !q.bot && !q.away && !q.gone && q.can?.includes('ghost')) room.sendTo(q.who, kind, ...m, k);
}
/** Every frame: the ghosts on your ledge and the next one. Hidden on rides, jetpacks, replays, the pause screen and once you're out. */
function ghostFrame(dt) {
  const pk = run?.pack;
  if (!pk || pk.mine || pk.final || document.body.dataset.screen !== 'play' || replay || ['voyage', 'jet', 'over'].includes(state) || !cur) { ghosts.hide(); return; }
  const quiet = LIVE.has(state) ? 'hidden' : ''; // "2 ahead" makes way for the cm of your stop
  if (aheadChip.style.visibility !== quiet) aheadChip.style.visibility = quiet;
  const rate = pk.line.some((b, k) => !b.out && !pk.bots.has(k)) ? 1 : 4, now = performance.now();
  const shown = ghosts.frame({ i: run.i, cur, next, retry: pk.game === 'rush', now, vt: pk.vt + (Math.min(1000, now - pk.at) / 1000) * rate, edge: cur.ledge.edge, fogged: cur.fogged && !!cur.ledge.fog, dark, out: pk.line.map((b) => b.out), time, dt });
  if (shown && !pk.taught && now - pk.began > 3800) { // the first two games: say what they are
    pk.taught = true;
    if ((store.seen.ghosts ?? 0) < 2) { store.seen.ghosts = (store.seen.ghosts ?? 0) + 1; save(); toast('See-through birds are the others, live'); }
  }
}

/* ---------- online: once you're out, watch the rest live (spectate.js) ---------- */

// Endless (and any race on its engine): the bird you watch runs as the full bird on its own ledge, built here from the seed
// far from your own ledges. Its goes are the ones the ghosts already get (press and let go); computer birds' come from the
// seed. Everything is by bird number, not by game. 'zw' says whose run you watch (['w', lane or -1], the host adds yours),
// so the strip shows 👀 by them and they see your cheers over their own bird. Nothing here touches a run or the result.
// Duels share one plank, so there you keep the duel's own camera, with a line to say you're watching.
// The feed runs DELAY seconds behind live, like a sports broadcast, so it always knows what comes next: it hops on when
// they do, rides when they ride and comes out with them, and a close one can play in slow motion and still catch up.
const SPEC_AWAY = 4000; // how far from your own ledges theirs is built
const FAST_FEED = 2; // only computer birds left: how fast the feed plays them (the room runs at four times)
let fastBehind = 28; // and how far behind (room seconds) it gets before it cuts ahead to them. Tools may raise it, to film a whole run
const specSound = Object.fromEntries(Object.keys(sound).map((name) => [name, (...a) => softly(() => sound[name](...a), 0.4)])); // what you hear of their run: the same sounds, quieter
const specView = makeSpectator({
  scene, build: (i) => buildLedge(ledgeFor(i), run.seed), at: () => ({ x: (cur?.x ?? 0) + SPEC_AWAY, y: cur?.y ?? 0 }), get seed() { return run.seed; },
  fx, sound: specSound, calm: calm.matches, sea: () => sea.on,
  say: (text, sub, cls) => pop(text, sub, cls),
  zero: () => { flashZero(); if (spec) spec.zeroT = 1.7; },
  world: (biome, at) => { // a new world opens out from where the bird is
    if (!spec) return;
    spec.biome = biome;
    _v.copy(at).project(camera);
    setBiome(biome, false, [clamp01(_v.x / 2 + 0.5), clamp01(_v.y / 2 + 0.5)]);
    banner(biome.name === 'High Seas' ? 'The High Seas!' : `${biome.name}!`, 'world');
    specSound.reveal();
  },
});
let spec = null, leaveAsked = 0; // spec: { pk, k, from, lostAt, biome, r, td, clock, lags, slowTo, slowed, zeroT }
const specBar = makeSpecBar({ prev: () => specStep(-1), next: () => specStep(1), leave: specLeave });
/** You're out of an Endless game: a moment to take it in, then the view follows a bird still running. */
function specOut() {
  const pk = run.pack, left = watchable(pk.line, pk.me).length, now = performance.now();
  spec = { pk, k: -1, from: now + (left ? 1700 : 600), lostAt: 0, biome: null, r: null, td: now - DELAY * 1000, clock: makeClock(), lags: [], tally: [], last: null, slowTo: 0, slowed: '', zeroT: 0, cards: 0 };
  banner('You’re out!', '', left ? 'Watch the rest' : '');
}
/** What the feed knows of bird k: the ledge each person is on, as it changed (bots run from the seed). */
function specLag(k) {
  const pk = spec.pk, lag = spec.lags[k] ??= makeLag();
  if (!pk.bots.has(k)) { lag.put(performance.now(), Math.max(pk.on[k] ?? 0, ghosts.ledgeOf(k) ?? 0)); (spec.tally[k] ??= makeLag()).put(performance.now(), pk.line[k].score * 1000 + pk.line[k].golds); }
  return lag;
}
const placeText = (n) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
function specWatch(k) {
  const pk = spec.pk;
  if (k !== spec.k && k >= 0) { // a cut: a swoosh and their name card
    const b = pk.line[k], place = rankPack(pk.line, pk.game).find((q) => q.k === k)?.place;
    specBar.cut(packName(k), SIDES[k].color, [place ? placeText(place) : '', `${b.score} ${b.score === 1 ? 'jump' : 'jumps'}`, b.golds ? `★${b.golds}` : ''].filter(Boolean).join(' · '));
    if (spec.k >= 0 && !calm.matches) specSound.whoosh();
    spec.cards++;
  }
  spec.k = k; spec.lostAt = 0;
  pk.watch ??= Array(pk.n).fill(-1);
  pk.watch[pk.me] = k;
  if (room) { if (room.host) room.send('zw', 'w', k, pk.me); else room.send('zw', 'w', k); } // an older phone ignores it
  packNews();
}
function specStep(dir) {
  if (!spec || !document.body.classList.contains('spectating')) return;
  const n = stepTarget(spec.pk.line, spec.pk.me, spec.k, dir);
  if (n >= 0 && n !== spec.k) { sound.tap(); specWatch(n); }
}
function specLeave() {
  if (room?.host && !room.local && performance.now() - leaveAsked > 2500) { leaveAsked = performance.now(); toast('You’re the host: leaving ends it for everyone. Tap again to go'); return; }
  goHome();
}
/** It's over while you watch: the feed is a moment behind, so it plays on to the end (a few seconds at most), then then(). */
function specLast(then) {
  if (!spec || !specView.on || !document.body.classList.contains('spectating')) { specEnd(); then(); return; }
  const pk = spec.pk, now = performance.now(), vt = pk.vt + (Math.min(1000, now - pk.at) / 1000) * 4;
  spec.last = { at: now, vt, max: now + (fastBehind > 100 ? 120000 : 5000), then }; // tools that film it all may let it play out
}
/** Back to your own view: the game is over, or you left. */
function specEnd() {
  document.body.classList.remove('spectating', 'spec-slow');
  if (!spec && !specView.on) return;
  const had = spec?.biome;
  specView.stop();
  spec = null;
  if (fov !== 30) { fov = 30; camera.fov = 30; camera.updateProjectionMatrix(); }
  if (had && cur) { setBiome(cur.biome, true); focus.x = bird.root.position.x; focus.y = cur.y; } // no sweep across the world back to your ledge
}
/** Somebody who is out is watching lane w (-1: nobody). */
function watchHeard(k, w) {
  const pk = run.pack;
  pk.watch ??= Array(pk.n).fill(-1);
  const was = pk.watch[k];
  pk.watch[k] = w;
  if (w === pk.me && was !== w && !pk.mine && !pk.final) toast(`👀 ${packName(k)} is watching you`);
  packNews();
}
/** Every frame: the bird you watch, a moment behind live, and the bar. Duels: a line to say you're out and watching. */
function specFrame(dt) {
  const duelOut = !!duo?.far && !!duo.out[duo.me] && document.body.dataset.screen === 'play' && !replay;
  if (duelOut !== document.body.classList.contains('duelwatch')) document.body.classList.toggle('duelwatch', duelOut);
  if (duelOut) { const left = duo.out.filter((o) => !o).length; specBar.paint('You’re out', SIDES[duo.me].color, `${left} ${left === 1 ? 'bird' : 'birds'} left · cheer them on`, false); }
  if (!spec) return;
  const pk = spec.pk, now = performance.now();
  if (run?.pack !== pk || (pk.final && !spec.last)) { specEnd(); return; }
  if (spec.last && (now > spec.last.max || (spec.vtd != null ? spec.vtd >= spec.last.vt + 1.5 : spec.td >= spec.last.at + 1500))) { const then = spec.last.then; specEnd(); then(); return; }
  const people = pk.line.some((b, j) => !b.out && !pk.bots.has(j)), rate = people ? 1 : 4, vt = pk.vt + (Math.min(1000, now - pk.at) / 1000) * rate;
  spec.clock.put(now, vt);
  for (let j = 0; j < pk.n; j++) if (j !== pk.me) specLag(j);
  if (now < spec.from || document.body.dataset.screen !== 'play') return;
  if (!document.body.classList.contains('spectating')) {
    document.body.classList.add('spectating');
    spec.td = Math.max(spec.td, now - DELAY * 1000); // the feed starts a moment behind live
    if ((store.seen.spectate ?? 0) < 2) { store.seen.spectate = (store.seen.spectate ?? 0) + 1; save(); toast('Tap the screen or the arrows to watch someone else'); }
  }
  // The feed's own clock: a moment behind live, slower on a close one, then a little faster until it has caught up.
  const slow = now < spec.slowTo, fr = feedRate((now - spec.td) / 1000, slow), real = Math.min(0.05, dt);
  spec.td = Math.min(now - 200, spec.td + real * 1000 * fr);
  const td = spec.td, fdt = real * Math.min(fr, 3);
  // Only computer birds left: the room runs four times as fast, but the feed plays at a watchable pace, and cuts ahead
  // to catch up when it falls too far behind (nothing of theirs depends on how fast it is shown).
  let vtd = spec.clock.at(td), recut = false;
  if (rate > 1) {
    spec.vtd = spec.vtd == null ? vtd : spec.vtd + real * (slow ? 0.32 : FAST_FEED);
    if (vt - spec.vtd > fastBehind && spec.k >= 0 && !(spec.r && ['run', 'skid', 'ride', 'hop', 'totter', 'midair'].includes(spec.r.phase))) { // cut ahead, to the start of the ledge they are on now
      const p = pk.plans[spec.k], now = p ? p.ledges.filter((l) => l.t <= vt).at(-1)?.t ?? 0 : 0;
      spec.vtd = now > spec.vtd ? now - 0.1 : vt - 1.5; recut = true;
    }
    vtd = spec.vtd = Math.min(vt, spec.vtd);
  } else spec.vtd = null;
  if (slow !== document.body.classList.contains('spec-slow')) document.body.classList.toggle('spec-slow', slow);
  let k = spec.k;
  if (k >= 0 && pk.line[k].out && !spec.last) { // they're out too: see them go (the feed is a moment behind), then on to somebody still running
    spec.lostAt ||= now;
    const r = spec.r, shown = !r || r.phase === 'fall' && r.fall > 0.9 || r.phase === 'caught' || r.phase === 'wait';
    if (now - spec.lostAt > (shown ? 2400 : 2400 + DELAY * 1000 + 2500)) { const n = stepTarget(pk.line, pk.me, k, 1); if (n >= 0) toast(`${packName(k)} is out! Watching ${packName(n)}`); if (n >= 0) specWatch(n); else spec.k = -1; k = n; }
  }
  if (k < 0) { k = firstTarget(pk.line, pk.me); if (k >= 0) specWatch(k); }
  if (k < 0) { specBar.paint('Everyone’s out', '#8a8196', 'The result is on its way', false); specBar.chip('', 'none'); return; }
  const bot = pk.bots.has(k), plan = pk.plans[k], lag = spec.lags[k] ?? specLag(k), vtPace = rate > 1 ? FAST_FEED : 1; // room seconds per second of feed
  const cleared = (t) => (plan ? plan.ledges.filter((l) => l.t <= t).length : 0); // a computer bird's ledge, at room time t
  const i = bot ? cleared(vtd) : lag.at(td) ?? 0;
  if (recut) specBar.cut(packName(k), SIDES[k].color, 'Catching up · live');
  const r = spec.r = specView.frame({
    k, bird: lastInfo?.birds?.[k] ?? 'hen', name: packName(k), i, dt: fdt, time, leaps: !bot, recut,
    goOn: (j) => ghosts.goThen(k, { i: j, now: td, vt: vtd }),
    ahead: (j) => (bot ? !!plan?.ledges[j] : (lag.last ?? 0) > j),
    next: (j) => { const s = ghosts.pressIn(k, j, { now: td, vt: vtd }); return s == null ? null : bot ? s / vtPace : s; },
    until: (j) => { if (bot) { const t = plan?.ledges[j - 1]?.t; return t == null ? null : (t - vtd) / vtPace; } const w = lag.when(j); return w == null ? null : (w - td) / 1000; },
    streak: (j) => { let n = 0; if (bot && plan) for (let q = Math.min(j, plan.ledges.length - 1); q >= 0 && plan.ledges[q].gold; q--) n++; return n; },
  });
  if (r.cut) { const b = specView.biome; if (b && b !== spec.biome) { const first = !spec.biome; spec.biome = b; setBiome(b, first); } }
  // A close one: once per go, the feed drops into slow motion, as a replay would.
  const key = `${k}/${specView.i}/${r.film ? r.how : ''}`;
  if (r.close && spec.slowed !== key && !calm.matches) { spec.slowed = key; spec.slowTo = now + 1500; specSound.tape?.(true); }
  spec.zeroT = Math.max(0, spec.zeroT - real);
  const b = pk.line[k], eyes = watchersOf(pk.watch, pk.line, k).length, list = watchable(pk.line, pk.me);
  const place = rankPack(pk.line, pk.game).find((q) => q.k === k)?.place;
  // The feed's own count, as it stood at the moment on screen, so the chip never runs ahead of what you see.
  const was = bot ? null : spec.tally[k]?.at(td), jumps = bot ? cleared(vtd) : was != null ? Math.floor(was / 1000) : b.score;
  const golds = bot ? (plan?.ledges.slice(0, jumps).filter((l) => l.gold).length ?? 0) : was != null ? was % 1000 : b.golds;
  const ride = specView.ride, doing = ride ? ((n) => n[0].toUpperCase() + n.slice(1))(RIDES[ride.kind]?.name ?? 'riding') : r.phase === 'fall' || r.phase === 'caught' ? 'Out!' : `Ledge ${specView.i + 1}${specView.biome ? ` · ${specView.biome.name}` : ''}`;
  specBar.paint(packName(k), SIDES[k].color, `${doing}${eyes > 1 ? ` · 👀${eyes}` : ''}`, list.length > 1 || (list.length === 1 && list[0] !== k));
  specBar.chip([place ? placeText(place) : '', `${jumps} ${jumps === 1 ? 'jump' : 'jumps'}`, golds ? `★${golds}` : ''].filter(Boolean).join(' · '), slow ? 'slow' : rate > 1 ? 'fast' : '');
}
/** The camera on the bird you watch, framed as your own play camera frames you. False: not spectating. */
function specCamera(dt) {
  const r = spec?.r;
  if (!r || !specView.on) return false;
  const f = r.film, ride = r.ride, slowK = document.body.classList.contains('spec-slow');
  const riding = ride?.view ?? null, looping = !!f?.loop;
  let ahead = 4.3 * r.wide, z = r.wide, rate = 6, lens = 30;
  const from = riding ? viewOf.set(...riding.from).normalize() : looping ? VIEW_LOOP : VIEW_PLAY;
  if (ride) { rate = 11; if (riding) { ahead = riding.ahead; z = riding.z + ride.reveal * 0.07; lens = calm.matches ? 30 : (riding.lens ?? 34 + ride.speed * 9) + ride.reveal * 5; } else { ahead = 2.6; z = 0.9; } }
  else if (r.phase === 'hop') { ahead = 2.4 * r.wide; z = r.wide * (r.hop?.flip ? 1.14 : 1); }
  else if (r.phase === 'run') { const high = r.air === 'net' || r.air === 'zip' || r.air === 'rope' || r.air === 'toss'; ahead = (high ? 3.4 : 4.5) * r.wide; if (high) z = r.wide * 1.12; }
  else if (r.phase === 'skid') { ahead = lerp(1.6, 4.2, clamp01((f?.v ?? 0) / 6)); z = r.close ? 0.55 : 0.86; rate = r.close ? 7 : 5; }
  else if (r.phase === 'rest' || r.phase === 'totter' || r.phase === 'midair') { ahead = 1.2; z = r.how === 'p' || r.phase === 'totter' ? 0.55 : 0.75; if (spec.zeroT > 0) { ahead = 0.35; z = 0.3; rate = 10; } }
  else if (r.phase === 'caught') { ahead = 0.4; z = 0.6; }
  else if (r.phase === 'fall') { ahead = 0.6; z = 0.95; }
  else if (r.phase === 'wait') { ahead = 2.6 * r.wide; z = r.wide; }
  if (looping) { ahead = 1.5; z = 1; }
  if (slowK) z *= 0.9;
  if (calm.matches) z = Math.max(z, 0.85);
  want.set(r.x + 0.2 + ahead, r.ground + 0.55, 0);
  if (r.phase === 'run') want.x = Math.min(want.x, r.edgeX + 1.8);
  if (r.close && (r.phase === 'skid' || r.phase === 'rest' || r.phase === 'totter')) { want.x = (r.x + 0.2 + r.edgeX) / 2 + 0.9; z = Math.max(z, 0.62); } // a close one: the toes and the edge, both in the shot
  if (f?.h) want.y += f.h * 0.4;
  if (looping) want.y += 0.6;
  if (r.phase === 'fall') want.y -= Math.min(3, r.fall * 4);
  if (r.phase === 'hop' && r.hop) want.y = lerp(r.hop.y0, r.hop.y1, r.hop.k) + 0.55 + (r.hop.flip ? Math.sin(r.hop.k * Math.PI) * 1.1 : 0);
  if (!ride && camera.aspect < 1) { want.y -= 0.7 + Math.max(0, 1 - z) * 1.1; if (r.phase !== 'run') want.x -= 0.5; } // on a phone, the bird sits a little higher and nearer the middle, clear of the bar you switch with
  if (ride) want.y = lerp(want.y, r.y + 1, riding || ride.phase === 'board' ? 1 : 0);
  want.z = ride ? ride.z * (riding?.side ?? 0.45) : 0;
  if (r.cut) { focus.copy(want); zoom = z; VIEW.copy(from); }
  focus.x = damp(focus.x, want.x, rate + (r.phase === 'run' ? 3 : 0), dt);
  focus.y = damp(focus.y, want.y, ride ? 8 : 5, dt);
  focus.z = damp(focus.z, want.z, 5, dt);
  zoom = damp(zoom, z, rate, dt);
  VIEW.lerp(from, 1 - Math.exp(-(looping ? 5 : 7) * dt)).normalize();
  const to = damp(fov, lens, 4, dt);
  if (Math.abs(to - fov) > 0.01 || (fov !== 30 && Math.abs(to - 30) < 0.02)) { fov = Math.abs(to - 30) < 0.02 ? 30 : to; camera.fov = fov; camera.updateProjectionMatrix(); }
  const dist = 24.5 * zoom * (camera.aspect > 1 ? 0.9 : Math.max(1, 0.5 / camera.aspect));
  camera.position.copy(focus).addScaledVector(VIEW, dist);
  eye.copy(camera.position);
  shake = Math.max(damp(shake, 0, 9, dt), calm.matches ? 0 : r.shake ?? 0);
  if (!calm.matches && shake > 0.002) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; }
  camera.lookAt(focus);
  sun.position.set(focus.x - 6, focus.y + 15, focus.z - 5);
  sun.target.position.copy(focus);
  return true;
}

/* ---------- Nest: bank it or risk it ---------- */

function showBank() {
  const on = run.style === 'nest' && run.nest > 0 && state === 'ready' && document.body.dataset.screen === 'play';
  if (on !== $('bank').classList.contains('on')) $('bank').classList.toggle('on', on);
  const text = `Bank ${run.nest} corn`;
  if (on && $('bank').textContent !== text) $('bank').textContent = text; // it can grow while it's up: a goal, a snack
}
$('bank').addEventListener('click', () => {
  if (state !== 'ready' || run.style !== 'nest' || !run.nest) return;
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
  for (const b of $('f-at').querySelectorAll('button')) { // by your thumb unless you pick the top corner (version 40's cluster)
    const on = byThumb() === (b.dataset.at === 'thumb');
    b.className = on ? 'sel' : '';
    b.setAttribute('aria-pressed', on);
    b.onclick = () => { if (on) return; store.pocketAt = b.dataset.at; sound.tap(); save(); fillShop(); };
  }
  for (const b of $('f-side').querySelectorAll('button')) { // which side: by your thumb the right, in the top corner the left, unless you pick the other
    const on = pocketRight() === (b.dataset.side === 'right');
    b.className = on ? 'sel' : '';
    b.setAttribute('aria-pressed', on);
    b.onclick = () => { if (on) return; store.pocketSide = b.dataset.side; sound.tap(); save(); fillShop(); };
  }
  // Power-ups go in your pocket, and you tap them in a run when you want them (bag.js). Tap to buy one more; ↩ gives one back.
  for (const [id, p] of Object.entries(POWERS)) {
    const n = bagCount(store.bag, id), full = n >= MAX_BAG, row = document.createElement('div'), btn = document.createElement('button');
    row.className = 'kit-row';
    btn.className = n ? 'sel' : store.corn < p.price ? 'dear' : '';
    btn.dataset.id = id;
    btn.innerHTML = `<svg viewBox="0 0 24 24"><use href="#i-${id === 'double' ? 'pw-double' : id}"/></svg>${n ? `<i class="have">${n}</i>` : ''}`;
    shopLine(btn, p.name, `${p.line}. ${p.use}`, full ? 'Full' : p.price);
    btn.onclick = () => {
      const no = bagBuy(store, id);
      if (no === 'corn') { cantAfford(p.price); return; }
      if (no === 'full') { toast(`You can carry ${MAX_BAG}`); sound.clunk(); return; }
      if (no) return;
      sound.goal(); buzz('light');
      if (!store.seen.bagShop) { store.seen.bagShop = true; toast('In your pocket. Tap it in a run when you want it'); }
      save();
      fillShop();
    };
    row.append(btn);
    if (n) {
      const back = document.createElement('button');
      back.className = 'mini back';
      back.textContent = '↩';
      back.setAttribute('aria-label', `Give one ${p.name} back for ${p.price} corn`);
      back.onclick = () => { if (bagGiveBack(store, id)) { sound.tap(); save(); fillShop(); } };
      row.append(back);
    }
    kit.append(row);
  }
  for (const btn of $('f-list').children) {
    const info = birdById(btn.dataset.bird), owned = store.owned.includes(info.id);
    btn.className = store.bird === info.id ? 'sel' : !owned && store.corn < info.at ? 'dear' : '';
    btn.querySelectorAll('b,small,.price').forEach((e) => e.remove());
    shopLine(btn, info.name, info.line, owned ? (store.bird === info.id ? 'Playing' : 'Play') : btn.dataset.sure ? 'Tap again to buy' : info.at);
  }
}

function openShop() {
  $('f-how').open = !store.seen.shopHow; // how power-ups work: open the first time, a tap away after that
  store.seen.shopHow = true;
  const list = $('f-list');
  list.replaceChildren();
  const cam = new THREE.PerspectiveCamera(24, camera.aspect, 0.1, 30);
  if (camera.aspect < 1.25) cam.fov = (2 * Math.atan((Math.tan((12 * Math.PI) / 180) * 1.25) / camera.aspect) * 180) / Math.PI;
  cam.position.set(3.75, 1.9, 3.95);
  cam.lookAt(0, 0.88, 0);
  cam.updateProjectionMatrix();
  const bg = ['#8fdcff', '#ffd98a', '#ffb3cd', '#c3f0a8', '#ffe07a', '#fff0b8', '#d9c4ff', '#c9ecff', '#ffc9d9', '#a8efe6', '#ffd2b5', '#ffc09a', '#d8f5c0', '#ffe3c2', '#bfe89a'];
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
      if (store.owned.includes(info.id)) { setBird(info.id); if (info.track) sound.skank(); else if (info.chef) sound.sizzle(); else if (info.voice) sound[info.voice[0]]?.(info.voice[1]); else sound.cluck(1.2); goHome(); return; }
      if (store.corn < info.at) { cantAfford(info.at); return; }
      if (!btn.dataset.sure) { for (const o of list.children) delete o.dataset.sure; btn.dataset.sure = 1; sound.tap(); fillShop(); return; }
      delete btn.dataset.sure;
      store.corn -= info.at;
      store.owned.push(info.id);
      setBird(info.id);
      sound.unlock();
      if (info.track) sound.skank(0.5);
      if (info.chef) sound.sizzle(0.5);
      if (info.voice) sound[info.voice[0]]?.(info.voice[1]);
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
  const gap = holeHop(L, birdS); // a hop over the hole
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
  turnTick();
  if (run.pack) packWatch(); // Endless online: your go, for your ghost on the others' phones
  const teach = !run.alone && state === 'run' && !calm.matches && (L.loop ? loopA > 0 && (store.loops ?? 0) < SLAM_LESSONS : ['cannon', 'rope', 'fan', 'flipper', 'bounce'].includes(inTrick) ? (store.tricks?.[trickKind(L)] ?? 0) < TRICK_LESSONS : flying && L.net != null && store.slams < SLAM_LESSONS); // tricks too: the first times, the gauge and the swing go slower
  if (L.bubble && state === 'run' && birdS >= L.bubble.a) { // inside the bubble: the ledge's clock runs slow
    slow = L.bubble.slow;
    holdStart += dt * 1000 * (1 - slow);
    plankFrom += dt * 1000 * (1 - slow);
  }
  if (teach) { // learning the net or the loop: hang in the air, longer still while it is time to let go
    slow = onTarget || band ? 0.38 : 0.62;
    holdStart += dt * 1000 * (1 - slow);
    plankFrom += dt * 1000 * (1 - slow);
  }
  const eyed = !replay ? eyeClock() : 1; // power-ups: the Hawk eye slows time at its gold strip, as a slow-mo bubble does
  if (eyed < slow) {
    holdStart += dt * 1000 * (slow - eyed);
    plankFrom += dt * 1000 * (slow - eyed);
    slow = eyed;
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
  if (waiting) tickTwists(L, since);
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

  if (run.pack?.final && !run.pack.mine && ['ready', 'settle', 'rewind'].includes(state)) { endRun(); return; } // Endless online and the races: it was won, so it ends as soon as you're standing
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
    const gh = run.pass?.net?.ghost; // somebody else's go, played here from what their phone says
    if (gh) { if (gh.n == null) ticks = Math.min(ticks, gh.cap); else if (gh.n >= 0 && ticks >= gh.n) { gh.shown = gh.n; letGo(holdStart + gh.n / TICKS_PER_MS); return; } gh.shown = ticks; }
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
    if (L.bridge && !L.bridge.locked && s >= L.bridge.at - 0.02) { // onto the drawbridge still running: it holds as it is
      lockBridge(L, (now - plankFrom) / 1000);
      if (L.bridge.up) { cur.gear.bridge.bump(2); bonk(L.bridge.at); return; }
    }
    roundLoop(path.arc[n], n);
    flight(path.air[n]);
    hang(path.air[n], s);
    trickStep(path.air[n], s, dt);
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
    if (s > L.edge + (flying && L.net != null ? 1.3 : flying && L.zip ? 0.8 : 0)) { if (trickKind(L)) stop = s; if (!bumpHeld(speed, n)) beginFall(speed, 'held'); } // off a net, or the zipline's end (power-ups: or the bumper bounces you back). Tricks and jumps throw you over the hole: that's where you went over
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
      if (beatAt <= 0 && !finish.beating) { sound.tension(1); beatAt = 0.3; buzz('light'); }
    }
    if (L.bubble && birdS >= L.bubble.a) slow = Math.min(slow, L.bubble.slow);
    if (!replay && !flapping && !flying && !loopA && !choice) slow = Math.min(slow, finish.pace); // sliding at somebody's stop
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
    if ((L.spring != null || L.hops) && !flapping && !(skid.slam && n < skid.slam)) {
      flight(skid.air[n], L.net != null);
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
      airY = skid.from * (1 - k * k) + (skid.lift ?? 0) * 4 * k * (1 - k);
      if (skid.flop) flopFrame(k, dt); // jumps: let go in a bounce, a flop straight down
      else if (skid.toss) tossFrame(k); // tricks: fired, or let go of the rope: a somersault on the way
      else flip = damp(flip, Math.round(flip / 6.2832) * 6.2832, 30, dt);
      fx.trail(wx(birdS), cur.y + airY + 1.1, 0, '#ffffff', 0.12, 0.3, 0.3);
      foxPose = 'run';
      foxS = Math.min(foxLeash(), damp(foxS, birdS - 1.7, 4, dt));
      if (k >= 1) {
        slammed = true;
        flying = false;
        airY = flip = 0;
        bird.root.rotation.z = 0;
        if (birdS <= L.edge) { thump(skid.drop ? 0.6 : 1); impact = 0.16; } // a drop off the zipline lands in a roll
      }
      poseBird(dt, 'slam');
      return;
    }
    if (impact > 0) { impact -= dt; slow = 0.22; }
    if (pwGo.armed && !flapping && anchorable()) dropAnchor(); // tapped in the air: down it goes as your feet touch the plank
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
      fx.mark(wx(birdS) - 0.1, cur.y + cur.top(birdS - 0.1), stepDist * 1.3, cur.tilt(birdS - 0.1), ink, birdS > L.cliff, cur, L.edge, cur.floorColor(birdS - 0.1)); // on the boards, kept there as they bend, fading into them
      stepDist = 0;
    }
    screech(rub, surface);
    if (surface === 'water' && speed > 0.6 && Math.random() < dt * 50 * slow) fx.splash(wx(birdS), cur.y, speed);
    else if (rub > 0.6 && Math.random() < dt * 60 * slow) {
      const c = birdS > L.cliff ? '#d9a368' : surface === 'ice' ? '#e8fbff' : surface === 'mud' ? '#7a4727' : cur.biome.top[0];
      if (!(replay?.close > 0.3) && !(finish.cam.k > 0.3)) fx.skid(wx(birdS), cur.y + cur.height(birdS), c, speed); // nothing in front of the feet and the lines in a close-up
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
        if (run.alone && run.course && !replay && take && over === L.edge && fall.over <= NEAR_OVER_CM && run.cause !== 'held') take.photo = takePhoto(fall.over, true); // the toes, a toenail over
        sound.gasp();
        go('totter');
      } else if (verdict === 'short' && L.net != null && !skid.slam && !(L.cannon && stop >= L.cannon.at - 1e-6)) {
        // Let go too soon. The first time, show them how it works and let them try again.
        const onPad = stop >= L.net - 1e-6;
        if (onPad) { cur.spring(); sound.flop(); pop('Flop!', '', 'bad'); }
        if (!store.slams && run.mode !== 'daily' && run.lessons < 3) { run.lessons++; toast('Keep holding until the net throws you'); go('rewind'); } else if (napping()) stirs(); else { caught('short'); run.cause = 'flop'; }
      } else if (verdict === 'short' && run.alone) {
        if (replay) endReplay(); else missed('short');
      } else if (verdict === 'short') {
        // What stopped you, if it wasn't your own feet.
        const by = L.cannon && stop >= L.cannon.at - 1e-6 ? 'cannon' : L.crates && stop === L.crates.at ? 'crates' : L.hay && stop === L.hay.at ? 'hay' : L.belt?.v < 0 && stop === L.belt.a ? 'belt' : L.loop && stop <= L.loop.at ? 'loop' : L.seesaw && stop > L.cliff - 1e-5 ? 'seesaw' : '';
        if (by === 'crates') { cur.gear.crates.smash(0); sound.bonk(); buzz('heavy'); pop('Too slow!', '', 'bad'); }
        if (by === 'hay') { cur.gear.hay.catch(); sound.hay(false); pop('Stuck in the hay!', '', 'bad'); }
        if (by === 'cannon') { sound.clunk(); buzz('heavy'); pop('Clonk!', 'Hold to get in', 'bad'); } // tricks: skidded into the cannon's mouth
        if (by === 'loop' && lesson('')) return;
        if (by && !napping()) { caught('short'); run.cause = by; }
        else if (run.i === 0 && run.mode !== 'daily') { toast('Hold a bit longer. Reach the plank'); sound.cluck(0.8); go('rewind'); } else if (napping()) stirs(); else caught('short');
      } else {
        if (L.nets?.some((at) => Math.abs(stop - at) < 1e-9)) { cur.gear.nets?.bounce(stop); sound.flop?.(); pop('Caught!', 'The net held you'); } // net hop: skidded into the second net
        if (L.hay && Math.abs(stop - L.hay.at) < 1e-9) { cur.gear.hay?.catch(); sound.hay(false); buzz('light'); pop('Caught!', 'The hay held you'); } // set pieces: the haystack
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
        earn(1, 'trick'); // the gold's trick-jump corn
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
      jumped();
      if (run.style === 'nest') earn(1);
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
    fox.root.position.set(f.x, f.y, f.z ?? 0.9);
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
const VIEW_FINISH = new THREE.Vector3(-1.4, 4.2, 10).normalize(), VIEW_FINISH_HIGH = new THREE.Vector3(-2.2, 8, 7.5).normalize(), viewFin = new THREE.Vector3(); // photo finishes: side on, or higher up to see four lanes
const VIEW = VIEW_HOME.clone();
const eye = new THREE.Vector3(); // where the camera is before any shake
// Rides are filmed through springs. Each shot is a set of numbers, and the camera eases from one shot to
// the next with its speed carried over, so it never jumps when a ride starts, changes or ends.
const rig = Object.fromEntries(['ahead', 'z', 'rate', 'lens', 'lift', 'side', 'round', 'up'].map((k) => [k, spring(0)]));
let loose = 0; // 1 on a ride, fading out after it
const swing = { round: 0, up: 0 }; // where the camera means to be: this eases over too, so a big swing gathers speed instead of snatching
const shot = (key, goal, dt) => (loose ? rig[key].to(goal, dt, 5.6 / Math.max(0.12, loose)) : rig[key].set(goal));
function updateCamera(dt) {
  zeroT = Math.max(0, zeroT - dt);
  if (replay) { filmCamera(dt); return; }
  if (duo?.film) { duelCamera(dt); return; }
  if (spec?.r && specCamera(dt)) return; // out of Endless online: watching somebody else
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
  const fk = s === 'play' && !riding && !looping && !filming ? smooth(clamp01(finish.cam.k)) : 0; // a photo finish coming
  let from = s === 'maker' ? VIEW_MAKER : s === 'home' || s === 'flock' ? VIEW_HOME : riding ? viewOf.set(...riding.from).normalize() : looping ? VIEW_LOOP : VIEW_PLAY;
  if (fk > 0.001) from = viewFin.copy(from).lerp(finish.cam.up ? VIEW_FINISH_HIGH : VIEW_FINISH, fk).normalize();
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
  else if (state === 'run') { const high = (flying && L.net != null) || !!inTrick; ahead = (high ? 3.4 : 4.5) * wide; if (high) z = wide * 1.12; }
  else if (state === 'skid') { const tense = slow < (L.bubble && birdS >= L.bubble.a ? L.bubble.slow : 1); ahead = lerp(1.6, 4.2, clamp01(speed / 6)); z = tense ? 0.55 : 0.86; rate = tense ? 7 : 5; } // a slow-mo bubble alone is no reason to zoom in
  else if (['settle', 'totter', 'midair', 'rescue'].includes(state)) { ahead = 1.2; z = verdict === 'perfect' || state === 'totter' ? 0.55 : 0.75; if (zeroT > 0) { ahead = 0.35; z = 0.3; rate = 10; } } // ZERO: right in on the toes
  else if (state === 'lunge') { ahead = -0.1; z = 0.58; rate = 8; }
  else if (state === 'jet') { ahead = 5; z = wide * 1.12; rate = 10; }
  else if (state === 'hop' && hop.trick) { ahead = 3 * wide; z = wide * 1.14; }
  else if (state === 'ready' && !rest && (foxJump?.flop || foxFlop > 0)) { ahead = 2.7 * wide; z = wide * 1.14; } // watch the fox belly-flop
  else if (state === 'caught') { ahead = 0.4; z = 0.6; }
  else if (state === 'falling') { ahead = 0.6; z = 0.95; }
  else if (state === 'over') { ahead = 0.4; z = 0.85; }
  if (looping) { ahead = 1.5; z = 1; } // the whole loop and the plank
  if (big) z *= 1.15;
  if (fk > 0.001) { // fit both lines across the screen
    const fit = finish.cam.span / (2 * Math.tan((15 * Math.PI) / 180) * camera.aspect * 24.5 * (camera.aspect > 1 ? 0.9 : Math.max(1, 0.5 / camera.aspect)));
    z = lerp(z, fit, fk) * (1 - 0.1 * finish.cam.punch); ahead = lerp(ahead, 0, fk); rate = lerp(rate, 9, fk);
  }
  if (calm.matches && s === 'play') z = Math.max(z, 0.85);
  const aimZ = z;
  ahead = shot('ahead', ahead, dt); z = shot('z', z, dt); rate = shot('rate', rate, dt);
  const lift = shot('lift', state === 'voyage' && (riding || voyage.phase === 'board') ? 1 : 0, dt), side = shot('side', riding ? riding.side ?? 0.45 : 0, dt);
  const follow = looping ? wx(L.loop.at) : state === 'falling' ? fall.x : state === 'over' && verdict === 'fall' ? edgeX : duo ? wx(duo.view.x) : bird.root.position.x + 0.2;
  want.set(follow + ahead, 0, 0);
  if (state === 'run') want.x = Math.min(want.x, edgeX + 1.8);
  if (fk > 0.001) want.x = lerp(want.x, wx(cur.ledge.edge) - finish.cam.cm / CM_PER_UNIT, fk);
  want.y = cur.y + 0.55 + (state === 'falling' ? -Math.min(3, clock * 4) : 0) + (state === 'over' ? -1.6 : 0) + (s === 'home' ? 0.35 : 0);
  if (flying) want.y += airY * 0.4;
  if (fk > 0.001) want.y = lerp(want.y, cur.y + 0.3, fk);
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
  if (paused) { ghosts.hide(); renderer.render(scene, camera); return; } // everything holds still, and the ghosts go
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
  rideCount();
  cur.rider = birdS > cur.ledge.cliff && ['run', 'skid', 'lunge', 'settle', 'totter', 'midair', 'rescue'].includes(state) ? birdS : null;
  cur.update(dt, time);
  fx.lay(cur, layAt);
  next?.update(dt, time);
  ghostFrame(dt); // Endless online: the others on your ledge
  specFrame(dt); // out of an online game: watching the rest
  for (const o of old) { o.t -= dt; o.l.update(dt, time); if (o.t <= 0) o.l.dispose(); }
  old = old.filter((o) => o.t > 0);
  floatPrize(cur, dt);
  if (next) floatPrize(next, dt);
  for (const o of old) floatPrize(o.l, dt);
  movePulls(dt);
  twistFrame(dt);
  powerFrame(dt);
  bagFrame();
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
  if (state !== 'voyage' && !(state === 'hop' && hop.glide)) groundY = damp(groundY, spec?.r && specView.on ? spec.r.ground : cur.y, 5, dt); // spectating: the sea under their ledge
  updateSky(dt, groundY);
  clouds.update(dt, focus.x, groundY);
  sea.update(dt, time, focus.x, focus.z, groundY + SEA_LEVEL);
  stars.update(dt, focus.x, focus.y);
  fx.update(dt * slow);
  tickMusic();
  moveMarks();
  finishFrame(Math.min(0.05, Math.max(0, gap / 1000)));
  moveBubbles(dt);
  showBank();
  moveTalk();
  renderer.render(scene, camera);
  if (replay) film(dt); else if (duo?.film) duelFilm(dt);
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
  cloud, friendsUI, chatLane,
  get replay() { return replay && { ...replay, photo: null }; },
  /** The run's best slide (highlight.js), and whether it is playing. */
  get slides() { const b = slides.best; return { best: b && { ...b, photo: !!b.photo }, was: slides.was, record: slides.record, playing: !!aside }; },
  get duo() { return duo; },
  get clip() { return filmBlob && { size: filmBlob.size, type: filmBlob.type }; },
  get marks() { return marks.map((m) => m.cm); },
  /** Endless online: every time a ghost came to rest on your screen, and what each one is doing now. */
  get ghosts() { return { log: ghosts.log.slice(), now: ghosts.peek().map((q) => { const r = q && ghosts.rootOf(q.k); if (!r) return q; _v.copy(r.position).project(camera); return { ...q, sx: +(_v.x / 2 + 0.5).toFixed(3), sy: +(0.5 - _v.y / 2).toFixed(3) }; }) }; },
  get finish() { return { said: finish.said, pace: finish.pace, cam: { ...finish.cam }, busy: finish.busy, lines: finish.lines }; },
  /** Test helper: your bird's feet as drawn this frame (the lowest point, the back of what is down there) and the plank's top under them. */
  get feet() {
    bird.root.updateMatrixWorld(true);
    const p = new THREE.Vector3(), pts = [];
    bird.root.children[0].children.slice(1).forEach((leg) => leg.traverse((o) => { if (o.geometry) for (let k = 0, at = o.geometry.attributes.position; k < at.count; k++) pts.push(p.fromBufferAttribute(at, k).applyMatrix4(o.matrixWorld).clone()); }));
    const sole = Math.min(...pts.map((q) => q.y)), heel = Math.min(...pts.filter((q) => q.y < sole + 0.028 * bird.root.scale.x / 1.12).map((q) => q.x));
    return { state, heel, sole, top: cur.y + cur.top(heel - cur.x), toe: wx(birdS), line: wx(birdS) - bird.heelBack() };
  },
  get bird() { return bird.id; },
  get room() { return room; },
  get talk() { return talk.state; },
  get recMarks() { return recMarks.list(); },
  fitBar() { barKey = ''; fitBar(); }, // the checks in tools/
  /** Spectating once you're out: whose run, which ledge, what their bird is doing; and the room's chat log. */
  set specBehind(s) { fastBehind = s; },
  get spec() { return spec && { k: spec.k, on: specView.on, i: specView.i, phase: spec.r?.phase ?? null, x: spec.r?.x ?? null, watch: spec.pk.watch?.slice() ?? null, shown: document.body.classList.contains('spectating'), air: spec.r?.air ?? '', how: spec.r?.how ?? null, close: !!spec.r?.close, ride: specView.ride, slow: document.body.classList.contains('spec-slow'), behind: +((performance.now() - spec.td) / 1000).toFixed(2), cards: spec.cards, chip: document.getElementById('spec-live')?.textContent ?? '', ledge: specView.i >= 0 ? ledgeFor(specView.i) : null, cam: { eye: camera.position.toArray().map((q) => +q.toFixed(2)), focus: focus.toArray().map((q) => +q.toFixed(2)), bird: specView.root?.position.toArray().map((q) => +q.toFixed(2)), scale: specView.root ? +(Math.max(...specView.root.scale.toArray()) / Math.max(1e-6, specView.grown)).toFixed(3) : null, zoom: +zoom.toFixed(2), fov } }; },
  get chat() { return { log: chatLog.list.map((e) => [e.k, e.what, e.kind]), room: roomChat(), lane: chatLane(), you: lobbyYou }; },
  get plan() { return duoPlan; },
  openOnline,
  playCourse, startDuo, startPass, build, courses: COURSES, courseHash,
  get state() { return state; },
  get run() { return run; },
  get ledge() { return cur?.ledge; },
  get holdStart() { return holdStart; },
  get plankFrom() { return plankFrom; },
  get stop() { return stop; },
  get path() { return path; },
  get at() { return birdS; },
  get band() { return band; },
  get big() { return big; },
  get start() { return startS; },
  /** Is a working barrier next, so holding before you land would be a mistake? */
  get barrierNext() { return !!next?.ledge.gate && (run.style !== 'hard' || !!hop?.trick); },
  get lunge() { return lunge && { t: lunge.t, hint: lunge.hint, shut: lunge.shut, clock }; },
  get onTarget() { return onTarget; },
  get flying() { return flying; },
  /** Tricks: 'cannon' or 'rope' while you are in it, 'toss' while it throws you. */
  get trick() { return inTrick; },
  get fever() { return !!cur?.fever; },
  get bonks() { return bonks; },
  /** Test helper: where the bird and the camera are on this frame, and at what time. */
  get film() { const b = bird.root.position; return { t: time, state, phase: voyage?.phase ?? '', u: voyage?.u ?? 0, bird: [b.x, b.y, b.z], eye: eye.toArray(), focus: focus.toArray(), fov, turn: bird.root.quaternion.toArray() }; },
  get voyage() { return voyage && { kind: voyage.kind, phase: voyage.phase, u: voyage.u, got: voyage.got, perfect: voyage.perfect, foxOff: voyage.foxOff, want: voyage.want(), hazards: voyage.hazards, corn: voyage.corn.map((c) => ({ x: c.m.position.x, y: c.m.position.y, z: c.m.position.z, got: !!c.got, fly: !!c.fly, tied: !!c.tied })), bird: voyage.bird.p.toArray() }; },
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
  get twist() { return cur?.twist ?? ''; },
  get x2() { const c = cur?.twist === 'double' ? cur.sign?.card : null; if (!c) return null; const w = new THREE.Vector3(); c.getWorldPosition(w); return { taken: !!cur.sign.taken, x: w.x, y: w.y, tip: wx(cur.ledge.edge - Math.min(0.24, (cur.ledge.edge - cur.ledge.gold) / 2)), ground: cur.y, n: run.x2 ?? 0 }; },
  get nextPrize() { return next?.prize?.kind ?? null; },
  get prizeX() { return cur?.prize?.x; },
  get painted() { return !!cur?.painted; },
  /** Test helper: power-ups. pw: planks left of each, egg: golds until it hatches, on: what works on this plank, orb: the bubble here. */
  get power() { return run && { pw: { ...run.pw }, egg: run.egg, on: { ...cur?.pw }, orb: cur?.orb ? { kind: cur.orb.kind, s: cur.orb.s, taken: !!cur.orb.taken } : null, nextOrb: next?.orb?.kind ?? null, twin: cur?.twin ?? null, strip: pwStrip.root.visible, eye: pwEye?.w ? { ...pwEye.w, cue: eyeCue(pwEye.w), slow: pwEye.slow } : null, ticks, go: { ...pwGo }, s: birdS, v: speed, stop, verdict, got: run.pwGot, anchors: run.anchors, bumps: run.bumps, twins: run.twins, hatched: run.hatched, socked: run.socked, booted: run.booted, rained: run.rained, eyed: run.eyed }; },
  dropAnchor: () => dropAnchor(),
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
    run.pw = { eye: 0, anchor: 0, bumper: 0, twin: 0, double: 0, socks: 0, boots: 0, rain: 0, ...extra.pw }; // power-ups: what you carry, and the bubble here
    setOrb(cur, extra.power);
    setTwist(cur, extra.twist);
    scene.add(cur.group);
    addNext();
    setBiome(cur.biome, true);
    prepareLedge();
    powerOn();
    screen('play');
    showScore();
    introduce();
  },
};
