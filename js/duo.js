// Duel: two birds on one lane, both running at once. Let go last without falling and you win.
import { THREE } from './gfx.js';
import { makeBird } from './birds.js';
import { makeRng, hashString } from './rng.js';
import { runPath, skidPath, judge, edgeCm, ticksToReach, TICKS_PER_MS } from './physics.js';

export const SIDES = [{ name: 'Red', color: '#ff3b3b' }, { name: 'Blue', color: '#2f7bff' }, { name: 'Green', color: '#35c04a' }, { name: 'Pink', color: '#ff62b8' }];
export const DUO_WINS = 3;
const Z = 0.52;
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
/** Which floors turn up in a duel. Two birds can share all of these. */
export const DUO_FLOORS = [[], ['water'], ['ice'], ['mud'], ['hill'], ['boost'], ['wind'], ['water', 'hill'], ['belt'], ['ice', 'wind'], ['mud', 'boost'], ['chili'], ['water', 'boost'], ['ice', 'hill']];

const FLOORS = { water: ['Water', '#3fa8f0'], ice: ['Ice', '#c9f3ff'], mud: ['Mud', '#8d5732'], hill: ['Hills', '#4fa52a'], boost: ['Boost', '#27d3ff'], wind: ['Wind', '#dfe9f5'], belt: ['Belt', '#59607c'], chili: ['Chilli', '#ff5a1f'] };
/** What a floor is called, and its colours for the card. */
export const floorName = (list) => (list.length ? list.map((f) => FLOORS[f][0]).join(' + ') : 'Grass');
export const floorColors = (list) => (list.length ? list.map((f) => FLOORS[f][1]) : ['#7ed13f']);
/** The three floors to choose from next. The same on both phones, and never the one you just had. */
export function floorCards(seed, round, had) {
  const rng = makeRng(hashString(`${seed}/cards${round}`)), pool = DUO_FLOORS.filter((f) => f.length && f.join() !== had.join()), out = [];
  while (out.length < 3) out.push(...pool.splice(rng.int(0, pool.length - 1), 1));
  return out;
}
/** The last plank when it is level pegging is a shorter one. */
export const isDecider = (wins) => wins.every((w) => w === DUO_WINS - 1);

/** A coloured ring that shows whose bird is whose. */
export function makeRing(color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.46, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, depthWrite: false }));
  m.renderOrder = 2;
  return m;
}
/** A flag stuck in the plank where somebody's toes stopped, with a line across to read it by. */
export function makeFlag(color) {
  const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color }), pole = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.98, 0, 0, 0.6, 0, -0.44, 0.79, 0], 3));
  cloth.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  mat.side = THREE.DoubleSide;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6), pole), flag = new THREE.Mesh(cloth, mat), line = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 1.9), mat);
  stick.position.set(0, 0.5, -0.86); flag.position.z = -0.86; line.position.y = 0.014;
  g.add(stick, flag, line);
  g.userData.free = () => { cloth.dispose(); stick.geometry.dispose(); line.geometry.dispose(); mat.dispose(); pole.dispose(); };
  return g;
}

/**
 * g: { scene, cur(), sound, screech, buzz, fx, pop, banner, toast, pads, plan, cards(list, chooser, yours), chosen(i), next(floor), over(winner), react(k, i), bird, other, robot, contraptions, wins }
 * far: { me, host, send(...), here(ts), rtt } when the other player is on another phone. Each phone times its own thumb, so the
 * line can be as slow as it likes: what the other one did arrives a moment later, and their bird is eased to where it belongs.
 * Without it, the first player is the bird already in the game.
 */
export function makeDuo(g) {
  const far = g.far ?? null, me = far?.me ?? 0, mine = (k) => !far || k === me;
  const birds = [g.bird, makeBird(g.other)];
  g.scene.add(birds[1].root);
  if (me === 1) birds.reverse();
  const who = (k) => (g.robot ? ['You', 'Computer'][k] : far ? (k === me ? 'You' : 'They') : SIDES[k].name), wins2 = (k) => `${who(k)} ${who(k) === 'You' || who(k) === 'They' ? 'win' : 'wins'} it!`;
  const rings = SIDES.slice(0, 2).map((s) => { const r = makeRing(s.color); g.scene.add(r); return r; });
  const wins = [...(g.wins ?? [0, 0])], held = [false, false], flags = [];
  let p = [], phase = 'wait', clock = 0, wait = 1, t0 = 0, path = null, rate = 1, said = 0, aim = 0, goAt = 0, now0 = 0, won = -1, cards = [], chosen = -1, early = [], chat = 0;
  const L = () => g.cur().ledge, round = () => g.plan().round;

  function begin() {
    path = runPath(L(), L().edge + 2);
    for (const f of flags.splice(0)) { g.scene.remove(f); f.userData.free(); }
    line();
    if (far) { held[1 - me] = false; if (held[me]) far.send('h', round(), 1); const q = early; early = []; q.forEach(hear); }
  }
  /** Both birds back on the line. */
  function line() {
    p = [0, 1].map(() => ({ st: 'wait', s: 0, v: 0, n: 0, at: 0, skid: null, stop: 0, verdict: '', off: 0, fx: 0, fy: 0, vy: 0, step: 0, spin: 0 }));
    birds.forEach((b) => { b.root.visible = true; b.root.rotation.set(0, 0, 0); });
    phase = 'wait'; clock = 0; rate = 1; said = 0;
    if (g.robot) { // it means to stop close, and is only as steady as you make it
      const want = 0.1 + Math.abs(gauss()) * 0.32, steady = 34 - 7 * Math.min(3, wins[0]);
      aim = Math.max(60, ticksToReach(L(), path, L().edge - want) + gauss() * steady * TICKS_PER_MS);
    }
    show();
  }
  function show() {
    [...g.pads.children].forEach((d, k) => {
      d.hidden = g.robot && k === 1;
      d.style.setProperty('--p', SIDES[k].color);
      d.classList.toggle('down', held[k]);
      d.children[0].textContent = wins[k];
      d.children[1].textContent = phase !== 'wait' ? (g.robot ? 'You' : far ? (k === me ? 'You' : 'Them') : SIDES[k].name) : held[k] ? 'Ready!' : g.robot ? 'Hold to start' : mine(k) ? 'Hold' : 'Not ready';
      d.classList.toggle('them', !mine(k));
    });
  }
  function drop(q, k, v) {
    q.st = 'fall'; q.verdict = 'fall'; q.fx = q.s; q.fy = 0; q.vy = 1.5; q.v = Math.min(4, v);
    g.sound.gasp(); if (mine(k)) g.buzz('lose');
  }
  function letGo(k, ts) {
    const q = p[k];
    if (q.st !== 'run') return;
    q.n = Math.max(0, Math.min(path.s.length - 1, Math.round((ts - t0) * TICKS_PER_MS)));
    q.s = path.s[q.n];
    if (q.s > L().edge) { q.s = L().edge; drop(q, k, path.v[q.n]); far?.send('r', round(), -1, 0, 'fall'); return; }
    q.skid = skidPath(L(), q.s, path.v[q.n], path.air[q.n], path.arc[q.n]);
    q.stop = q.skid.s.at(-1);
    q.verdict = judge(L(), q.stop);
    q.at = 0; q.st = 'skid';
    far?.send('r', round(), q.n, q.stop, q.verdict);
  }
  /** What the other phone says its player did. Their bird has run on a little while the news was on its way. */
  function theyLetGo([, , n, stop, verdict]) {
    const k = 1 - me, q = p[k];
    if (q.st !== 'run' || !Number.isInteger(n) || n >= path.s.length) return;
    if (n < 0 || path.s[n] > L().edge) { drop(q, k, path.v[path.s.findIndex((s) => s > L().edge)] ?? 3); return; }
    q.n = n;
    q.skid = skidPath(L(), path.s[n], path.v[n], path.air[n], path.arc[n]);
    q.stop = q.skid.s.at(-1);
    q.verdict = judge(L(), q.stop);
    if (Number.isFinite(stop) && Math.abs(stop - q.stop) < 0.3 && ['safe', 'perfect', 'short', 'fall'].includes(verdict)) { q.stop = stop; q.verdict = verdict; } // theirs is the one that counts
    q.at = Math.max(0, (now0 - t0) * TICKS_PER_MS - n);
    q.off = q.s - q.skid.s[Math.min(q.skid.s.length - 1, Math.floor(q.at))];
    q.st = 'skid';
  }
  function count(at) { phase = 'count'; clock = 0; goAt = at; document.getElementById('banner').style.color = ''; g.banner('Ready…'); show(); }
  function bothReady() {
    if (phase !== 'wait' || !held[0] || !held[1]) return;
    if (!far) count(performance.now() + 900 + Math.random() * 900);
    else if (far.host) { const at = performance.now() + 1000 + Math.min(500, far.rtt || 0) + Math.random() * 900; far.send('g', round(), at); count(at); }
  }
  function falseStart(text) { line(); g.banner(''); document.getElementById('banner').className = ''; g.toast(text); }
  /** News from the other phone: [kind, round, ...]. Anything for a later round waits until this phone gets there. */
  function hear(m) {
    if (!far || !Number.isInteger(m[1]) || m[1] < round()) return;
    if (m[1] > round()) { if (early.length < 20) early.push(m); return; }
    const them = 1 - me;
    if (m[0] === 'h') {
      if (m[2]) { held[them] = true; if (phase === 'wait') g.sound.cluck(0.9); bothReady(); } else { held[them] = false; if (phase === 'count' || (phase === 'run' && clock < 1.5)) falseStart('They let go before GO. Again!'); }
    } else if (m[0] === 'g' && !far.host && Number.isFinite(m[2]) && phase === 'wait' && held[me]) count(Math.min(far.here(m[2]), performance.now() + 4000));
    else if (m[0] === 'r') { if (phase === 'run') theyLetGo(m); else if (phase === 'count') chat = m; } else if (m[0] === 'k') choose(m[2], true);
    show();
  }
  /** Whoever lost picks the next floor. */
  function deal() {
    phase = 'pick'; clock = 0; chosen = -1;
    cards = floorCards(g.plan().seed, round(), g.plan().floor);
    if (won < 0) { chosen = 0; clock = 9; return; } // nobody lost, so chance decides
    g.cards(cards, 1 - won, g.robot ? won === 1 : mine(1 - won));
    if (chat?.[0] === 'k') { const i = chat[2]; chat = 0; choose(i, true); }
  }
  function choose(i, theirs = false) {
    if (!cards[i] || chosen >= 0) return;
    if (phase !== 'pick') { if (theirs && phase === 'done') chat = ['k', 0, i]; return; }
    if (theirs === mine(1 - won) && far) return;
    chosen = i; clock = 0;
    if (far && !theirs) far.send('k', round(), i);
    g.chosen(i);
    g.sound.tap();
  }
  function score() {
    cards = floorCards(g.plan().seed, round(), g.plan().floor);
    const cm = p.map((q) => (q.verdict === 'safe' || q.verdict === 'perfect' ? edgeCm(L(), q.stop) : Infinity));
    phase = 'done'; clock = 0;
    won = cm[0] === cm[1] ? -1 : cm[0] < cm[1] ? 0 : 1;
    const fmt = (c) => (c === Infinity ? '' : `${c < 10 ? c.toFixed(1) : Math.round(c)} cm`);
    p.forEach((q, k) => { if (cm[k] < Infinity) { const f = makeFlag(SIDES[k].color); f.position.set(g.cur().x + q.stop, g.cur().y, 0); g.scene.add(f); flags.push(f); } });
    if (won < 0) { g.banner(cm[0] === Infinity ? 'Nobody!' : 'Dead level!', '', cm[0] === Infinity ? 'No point for that' : 'Go again'); g.sound.clunk(); show(); return; }
    wins[won]++;
    p[won].won = true;
    const gap = cm[1 - won] === Infinity ? fmt(cm[won]) : `${fmt(cm[won])} against ${fmt(cm[1 - won])}`;
    g.banner(wins2(won), 'go', gap);
    document.getElementById('banner').style.color = SIDES[won].color;
    if (g.robot || far ? won === me : true) { g.sound.perfect(1 + wins[won]); g.buzz('win'); } else g.sound.clunk();
    if (g.robot) g.react(1, won ? (cm[1] < 12 ? 3 : 0) : cm[0] < 12 ? 2 : 4);
    g.fx.confetti(g.cur().x + p[won].stop, g.cur().y, won ? Z : -Z, 26);
    show();
  }

  return {
    begin, wins, birds, held, robot: g.robot, far: !!far, me, hear, choose: (i) => { if (g.robot ? won === 1 : mine(1 - won)) choose(i); },
    get cards() { return phase === 'pick' ? cards : null; },
    get phase() { return phase; },
    get players() { return p.map((q) => ({ st: q.st, s: q.s, stop: q.stop, verdict: q.verdict })); },
    get t0() { return t0; },
    get path() { return path; },
    /** Where the camera looks, and how near. */
    get view() {
      const on = p.filter((q) => q.st !== 'fall'), all = on.length ? on : p, mid = all.reduce((a, q) => a + Math.min(q.s, L().edge), 0) / all.length, spread = Math.abs(p[0].s - p[1].s);
      return phase === 'done' || phase === 'pick' ? { x: L().edge - 1, z: 0.6, ahead: 0.3 } : phase === 'run' && rate < 1 ? { x: L().edge - 1, z: 0.6 + spread * 0.08, ahead: 0.6 } : { x: mid, z: 1, ahead: phase === 'run' ? 3.6 : 4.2 };
    },
    press(k, ts) {
      if (held[k] || !mine(k)) return;
      held[k] = true;
      if (phase === 'wait') far?.send('h', round(), 1);
      if (g.robot) held[1] = true;
      if (phase === 'wait') { g.sound.cluck(k ? 0.9 : 1.2); bothReady(); }
      show();
    },
    release(k, ts) {
      if (!held[k] || !mine(k)) return;
      held[k] = false;
      if (phase === 'wait' || phase === 'count') far?.send('h', round(), 0);
      if (g.robot) held[1] = false;
      if (phase === 'count') { falseStart('Too early! Keep holding until it says GO'); }
      else if (phase === 'run') letGo(k, ts);
      show();
    },
    letAllGo() { if (far) { this.release(me, performance.now()); return; } held.fill(false); if (phase === 'count') phase = 'wait'; if (phase === 'run') begin(); show(); },
    step(dt, now, time) {
      const c = g.cur(), led = c.ledge;
      clock += dt;
      now0 = now;
      if (phase === 'pick') {
        if (chosen >= 0) { if (clock > 0.75) { phase = 'wait'; g.next(cards[chosen], won < 0 ? -1 : 1 - won); return 0; } }
        else if (g.robot && won === 0) { if (clock > 1.2) choose(Math.floor(Math.random() * 3)); } else if (clock > 7 && mine(1 - won)) choose(Math.floor(Math.random() * 3));
      }
      if (phase === 'count' && now >= goAt) { phase = 'run'; clock = 0; t0 = goAt; p.forEach((q) => { q.st = 'run'; }); document.getElementById('banner').style.color = ''; g.banner('GO!', 'go'); g.sound.go(); g.buzz('heavy'); show(); if (chat?.[0] === 'r') { const m = chat; chat = 0; theyLetGo(m); } }
      if (phase === 'run') {
        if (g.robot && p[1].st === 'run' && (now - t0) * TICKS_PER_MS >= aim) letGo(1, t0 + aim / TICKS_PER_MS);
        const running = p.some((q) => q.st === 'run'), close = p.some((q) => q.st === 'skid' && q.v < 3.4 && Math.min(q.stop, led.edge) - q.s < 0.9 && q.stop > led.cliff);
        rate = running || !close ? 1 : 0.36; // never while somebody still has to time it
        if (rate < 1) { said -= dt; if (said <= 0) { g.sound.tension(1); said = 0.3; } }
      } else rate = 1;
      let lead = null, rub = 0;
      p.forEach((q, k) => {
        const b = birds[k], z = k ? Z : -Z;
        let pose = 'idle';
        if (q.st === 'run') {
          const n = Math.min(path.s.length - 1, Math.max(0, Math.floor((now - t0) * TICKS_PER_MS)));
          q.step += path.s[n] - q.s; q.s = path.s[n]; q.v = path.v[n]; pose = 'run';
          if (q.step > 0.75) { q.step = 0; g.sound.step(q.v, q.s > led.cliff); g.fx.dust(c.x + q.s - 0.3, c.y + c.height(q.s), z, 1, c.biome.top[0], 0.8); }
          if (q.s > led.edge) { if (mine(k)) { drop(q, k, q.v); far?.send('r', round(), -1, 0, 'fall'); } else { q.s = led.edge; q.v = 0.6; pose = 'teeter'; } } // is it over? Their phone knows
        } else if (q.st === 'skid') {
          q.at += dt * rate * 480;
          const n = Math.min(q.skid.s.length - 1, Math.floor(q.at));
          q.off *= Math.exp(-dt * 8);
          q.s = q.skid.s[n] + (q.verdict === 'fall' ? 0 : q.off); q.v = q.skid.v[n]; pose = 'skid'; rub = Math.max(rub, q.v);
          if (Math.random() < dt * 40 * rate && q.v > 0.6) g.fx.dust(c.x + q.s, c.y + c.height(q.s), z, 1, c.biome.top[0], 0.7);
          if (q.verdict === 'fall' && q.s > led.edge) drop(q, k, Math.max(0.8, q.v));
          else if (n >= q.skid.s.length - 1 && Math.abs(q.off) < 0.02) { q.st = 'stop'; q.v = 0; q.s = q.stop; if (q.verdict === 'short') g.sound.cluck(0.7); else g.sound.safe(); }
        }
        if (q.st === 'stop') pose = phase === 'done' || phase === 'pick' ? (q.won ? 'cheer' : 'scared') : q.stop > led.cliff ? 'teeter' : 'idle';
        if (q.st === 'fall') {
          q.vy -= 22 * dt; q.fy += q.vy * dt; q.fx += q.v * dt;
          b.root.position.set(c.x + q.fx - 0.2, c.y + q.fy, z);
          b.root.rotation.z -= dt * 5;
          if (q.fy < -10 && b.root.visible) { b.root.visible = false; g.sound.poof(); g.fx.puff(c.x + q.fx, c.y - 9.5, z, 12, '#ffffff', 2); }
          b.update(dt, time, 'panic', 0);
        } else {
          b.root.position.set(c.x + q.s - 0.2, c.y + c.height(q.s), z);
          b.root.rotation.z = damp(b.root.rotation.z, q.s < led.cliff ? Math.atan((c.height(q.s + 0.05) - c.height(q.s - 0.05)) / 0.1) : 0, 20, dt);
          b.update(dt, time, pose, q.v);
          if (!lead || q.s > lead.s) lead = q;
        }
        rings[k].visible = q.st !== 'fall';
        rings[k].position.set(c.x + q.s - 0.2, c.y + c.height(Math.min(q.s, led.edge)) + 0.03, z);
      });
      g.screech(rub * 0.8);
      if (lead && phase === 'run') g.contraptions(lead.s, lead.v, dt * rate);
      if (phase === 'run' && p.every((q) => q.st === 'stop' || (q.st === 'fall' && q.fy < -2.5))) score();
      if (phase === 'done' && clock > 2.3) { const champion = wins.findIndex((w) => w >= DUO_WINS); if (champion >= 0) { phase = 'over'; g.over(champion, wins); } else deal(); }
      return lead?.s ?? 0;
    },
    dispose() {
      const other = birds[1 - me];
      g.scene.remove(other.root, ...rings);
      other.dispose();
      for (const r of rings) { r.geometry.dispose(); r.material.dispose(); }
      for (const f of flags) { g.scene.remove(f); f.userData.free(); }
      g.bird.root.position.z = 0;
    },
  };
}
