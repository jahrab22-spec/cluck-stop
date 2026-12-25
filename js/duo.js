// Duel: two birds on one lane, both running at once. Let go last without falling and you win.
import { THREE } from './gfx.js';
import { makeBird } from './birds.js';
import { runPath, skidPath, judge, edgeCm, ticksToReach, TICKS_PER_MS } from './physics.js';

export const SIDES = [{ name: 'Red', color: '#ff3b3b' }, { name: 'Blue', color: '#2f7bff' }, { name: 'Green', color: '#35c04a' }, { name: 'Pink', color: '#ff62b8' }];
export const DUO_WINS = 3;
const Z = 0.52;
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());
/** Which floors turn up in a duel. Two birds can share all of these. */
export const DUO_FLOORS = [[], ['water'], ['ice'], ['mud'], ['hill'], ['boost'], ['wind'], ['water', 'hill'], ['belt'], ['ice', 'wind'], ['mud', 'boost'], ['chili'], ['water', 'boost'], ['ice', 'hill']];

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
 * g: { scene, cur(), sound, screech, buzz, fx, pop, banner, toast, pads, next(), over(winner), bird, robot, contraptions }
 * The first player is the bird already in the game.
 */
export function makeDuo(g) {
  const birds = [g.bird, makeBird(g.other)];
  g.scene.add(birds[1].root);
  const rings = SIDES.slice(0, 2).map((s) => { const r = makeRing(s.color); g.scene.add(r); return r; });
  const wins = [0, 0], held = [false, false], flags = [];
  let p = [], phase = 'wait', clock = 0, wait = 1, t0 = 0, path = null, rate = 1, said = 0, aim = 0;
  const L = () => g.cur().ledge;

  function begin() {
    path = runPath(L(), L().edge + 2);
    for (const f of flags.splice(0)) { g.scene.remove(f); f.userData.free(); }
    p = [0, 1].map(() => ({ st: 'wait', s: 0, v: 0, n: 0, at: 0, skid: null, stop: 0, verdict: '', fx: 0, fy: 0, vy: 0, step: 0, spin: 0 }));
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
      d.children[1].textContent = phase !== 'wait' ? SIDES[k].name : held[k] ? 'Ready!' : g.robot ? 'Hold to start' : 'Hold';
    });
  }
  function drop(q, k, v) {
    q.st = 'fall'; q.verdict = 'fall'; q.fx = q.s; q.fy = 0; q.vy = 1.5; q.v = Math.min(4, v);
    g.sound.gasp(); g.buzz('lose');
  }
  function letGo(k, ts) {
    const q = p[k];
    if (q.st !== 'run') return;
    q.n = Math.max(0, Math.min(path.s.length - 1, Math.round((ts - t0) * TICKS_PER_MS)));
    q.s = path.s[q.n];
    if (q.s > L().edge) { drop(q, k, path.v[q.n]); return; }
    q.skid = skidPath(L(), q.s, path.v[q.n], path.air[q.n], path.arc[q.n]);
    q.stop = q.skid.s.at(-1);
    q.verdict = judge(L(), q.stop);
    q.at = 0; q.st = 'skid';
  }
  function score() {
    const cm = p.map((q) => (q.verdict === 'safe' || q.verdict === 'perfect' ? edgeCm(L(), q.stop) : Infinity));
    phase = 'done'; clock = 0;
    const won = cm[0] === cm[1] ? -1 : cm[0] < cm[1] ? 0 : 1, fmt = (c) => (c === Infinity ? '' : `${c < 10 ? c.toFixed(1) : Math.round(c)} cm`);
    p.forEach((q, k) => { if (cm[k] < Infinity) { const f = makeFlag(SIDES[k].color); f.position.set(g.cur().x + q.stop, g.cur().y, 0); g.scene.add(f); flags.push(f); } });
    if (won < 0) { g.banner(cm[0] === Infinity ? 'Nobody!' : 'Dead level!', '', cm[0] === Infinity ? 'No point for that' : 'Go again'); g.sound.clunk(); show(); return; }
    wins[won]++;
    p[won].won = true;
    const gap = cm[1 - won] === Infinity ? fmt(cm[won]) : `${fmt(cm[won])} against ${fmt(cm[1 - won])}`;
    g.banner(g.robot ? (won ? 'Computer wins it!' : 'You win it!') : `${SIDES[won].name} wins it!`, 'go', gap);
    document.getElementById('banner').style.color = SIDES[won].color;
    g.sound.perfect(1 + wins[won]); g.buzz('win');
    g.fx.confetti(g.cur().x + p[won].stop, g.cur().y, won ? Z : -Z, 26);
    show();
  }

  return {
    begin, wins, birds, robot: g.robot,
    get phase() { return phase; },
    get players() { return p.map((q) => ({ st: q.st, s: q.s, stop: q.stop, verdict: q.verdict })); },
    get t0() { return t0; },
    get path() { return path; },
    /** Where the camera looks, and how near. */
    get view() {
      const on = p.filter((q) => q.st !== 'fall'), all = on.length ? on : p, mid = all.reduce((a, q) => a + Math.min(q.s, L().edge), 0) / all.length, spread = Math.abs(p[0].s - p[1].s);
      return phase === 'done' ? { x: L().edge - 1, z: 0.6, ahead: 0.3 } : phase === 'run' && rate < 1 ? { x: L().edge - 1, z: 0.6 + spread * 0.08, ahead: 0.6 } : { x: mid, z: 1, ahead: phase === 'run' ? 3.6 : 4.2 };
    },
    press(k, ts) {
      if (held[k]) return;
      held[k] = true;
      if (g.robot) held[1] = true;
      if (phase === 'wait') { g.sound.cluck(k ? 0.9 : 1.2); if (held[0] && held[1]) { phase = 'count'; clock = 0; wait = 0.9 + Math.random() * 0.9; g.banner('Ready…'); } }
      show();
    },
    release(k, ts) {
      if (!held[k]) return;
      held[k] = false;
      if (g.robot) held[1] = false;
      if (phase === 'count') { phase = 'wait'; g.toast('Too early! Keep holding until it says GO'); }
      if (phase === 'run') letGo(k, ts);
      show();
    },
    letAllGo() { held.fill(false); if (phase === 'count') phase = 'wait'; if (phase === 'run') begin(); show(); },
    step(dt, now, time) {
      const c = g.cur(), led = c.ledge;
      clock += dt;
      if (phase === 'count' && clock > wait) { phase = 'run'; clock = 0; t0 = now; p.forEach((q) => { q.st = 'run'; }); document.getElementById('banner').style.color = ''; g.banner('GO!', 'go'); g.sound.go(); g.buzz('heavy'); show(); }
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
          if (q.s > led.edge) drop(q, k, q.v);
        } else if (q.st === 'skid') {
          q.at += dt * rate * 480;
          const n = Math.min(q.skid.s.length - 1, Math.floor(q.at));
          q.s = q.skid.s[n]; q.v = q.skid.v[n]; pose = 'skid'; rub = Math.max(rub, q.v);
          if (Math.random() < dt * 40 * rate && q.v > 0.6) g.fx.dust(c.x + q.s, c.y + c.height(q.s), z, 1, c.biome.top[0], 0.7);
          if (q.verdict === 'fall' && q.s > led.edge) drop(q, k, Math.max(0.8, q.v));
          else if (n >= q.skid.s.length - 1) { q.st = 'stop'; q.v = 0; if (q.verdict === 'short') g.sound.cluck(0.7); else g.sound.safe(); }
        }
        if (q.st === 'stop') pose = phase === 'done' ? (q.won ? 'cheer' : 'scared') : q.stop > led.cliff ? 'teeter' : 'idle';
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
      if (phase === 'done' && clock > 2.3) { const champion = wins.findIndex((w) => w >= DUO_WINS); if (champion >= 0) { phase = 'over'; g.over(champion, wins); } else g.next(); }
      return lead?.s ?? 0;
    },
    dispose() {
      g.scene.remove(birds[1].root, ...rings);
      birds[1].dispose();
      for (const r of rings) { r.geometry.dispose(); r.material.dispose(); }
      for (const f of flags) { g.scene.remove(f); f.userData.free(); }
      birds[0].root.position.z = 0;
    },
  };
}
