// The things you can ride between worlds. Just the models: how each one plays is in voyage.js.
import { THREE, Builder, SHAPES } from './gfx.js';

const TAU = Math.PI * 2;

/* ---------- things to ride. Each faces +x. seat: where the bird's toes go. tail: where the fox hangs on. ---------- */

const group = (...parts) => { const g = new THREE.Group(); g.add(...parts); return g; };

export const BUILD = {
  plane() {
    const b = new Builder();
    b.add('ball', '#ef3b36', [0, 0, 0], [1.75, 0.46, 0.46]);
    b.add('tube', '#ffcf1f', [1.42, 0, 0], [0.4, 0.42, 0.4], [0, 0, Math.PI / 2]);
    b.add('ball', '#39405e', [1.72, 0, 0], [0.16, 0.16, 0.16]);
    b.add('box', '#ffffff', [0.35, -0.24, 0], [0.86, 0.08, 4.1]);
    b.add('box', '#ef3b36', [0.4, 0.98, 0], [0.86, 0.08, 4.5]);
    for (const z of [-1.95, 1.95]) b.add('box', '#ffcf1f', [0.4, 0.985, z], [0.88, 0.085, 0.5]);
    for (const z of [-1.4, -0.55, 0.55, 1.4]) b.add('tube', '#e8edf2', [0.4, 0.38, z], [0.035, 1.22, 0.035]);
    b.add('box', '#ffffff', [-1.55, 0.1, 0], [0.5, 0.07, 1.5]);
    b.add('box', '#ef3b36', [-1.6, 0.42, 0], [0.46, 0.7, 0.08], [0, 0, 0.25]);
    for (const z of [-0.4, 0.4]) { b.add('tube', '#39405e', [0.6, -0.72, z], [0.2, 0.12, 0.2], [Math.PI / 2, 0, 0]); b.add('tube', '#e8edf2', [0.6, -0.5, z * 0.8], [0.03, 0.4, 0.03]); }
    const prop = new Builder().add('box', '#7a4526', [0, 0, 0], [0.06, 1.7, 0.16]).add('box', '#7a4526', [0, 0, 0], [0.06, 0.16, 1.7]).mesh();
    prop.position.set(1.86, 0, 0);
    return { root: group(b.mesh(), prop), seat: [-0.42, 0.36, 0], tail: [-2.3, -0.1, 0], dock: [2.6, -0.5], update(t, go) { prop.rotation.x = t * (6 + go * 34); } };
  },
  /** The first stands on its own rock, just past the plank. The rest float, on a cloud. */
  cannon(floating = false) {
    const b = new Builder();
    if (floating) for (const [x, y, z, s] of [[-0.7, -1.35, -0.5, 0.95], [0.6, -1.4, 0.6, 1.05], [0.1, -1.6, -0.9, 0.8], [-0.3, -1.55, 0.9, 0.85], [0.9, -1.45, -0.4, 0.75]]) b.add('blob', '#ffffff', [x, y, z], [s, s * 0.7, s]);
    else { b.add('blob', '#c9523c', [0, -2.1, 0], [1.5, 1.3, 1.35]); b.add('blob', '#ac4034', [0.2, -3.3, 0.1], [0.95, 1.4, 0.9]); b.add('tube', '#ffcf6b', [0, -1.02, 0], [1.42, 0.22, 1.3]); }
    const tilt = 0.62;
    for (const [d, w, c] of [[-0.55, 0.66, '#2b3048'], [0.05, 0.62, '#39405e'], [0.65, 0.56, '#2b3048'], [1.25, 0.52, '#39405e'], [1.6, 0.64, '#ffcf1f']]) {
      b.add('tube', c, [Math.cos(tilt) * d, Math.sin(tilt) * d, 0], [w, 0.62, w], [0, 0, tilt - Math.PI / 2]);
    }
    b.add('tube', '#11142a', [Math.cos(tilt) * 1.93, Math.sin(tilt) * 1.93, 0], [0.46, 0.03, 0.46], [0, 0, tilt - Math.PI / 2]);
    b.add('ball', '#2b3048', [-Math.cos(tilt) * 0.9, -Math.sin(tilt) * 0.9, 0], [0.6, 0.6, 0.6]);
    for (const z of [-0.72, 0.72]) { b.add('tube', '#b5652f', [0, -0.42, z], [0.55, 0.16, 0.55], [Math.PI / 2, 0, 0]); b.add('tube', '#ffcf1f', [0, -0.42, z * 1.1], [0.18, 0.1, 0.18], [Math.PI / 2, 0, 0]); }
    const m = b.mesh();
    const pop = { k: 0 };
    return {
      root: group(m), seat: [Math.cos(tilt) * 1.9 , Math.sin(tilt) * 1.9, 0], tail: [Math.cos(tilt) * 1.5, Math.sin(tilt) * 1.5, 0], dock: [3.1, -0.3], stays: true,
      update(t, go, dt) { pop.k = Math.max(0, pop.k - dt * 3); m.scale.setScalar(1 + (go > 0 && go < 0.6 ? Math.sin(t * 70) * 0.02 : 0) + pop.k * 0.22); },
      fire() { pop.k = 1; },
    };
  },
  whale() {
    const b = new Builder();
    b.add('ball', '#6a63e8', [0.2, 0, 0], [2.35, 1.12, 1.22]);
    b.add('ball', '#f3f0ff', [0.42, -0.26, 0], [2.02, 0.96, 1.08]);
    b.add('ball', '#6a63e8', [-1.7, 0.14, 0], [1.2, 0.56, 0.56], [0, 0, -0.2]);
    for (const z of [-1, 1]) {
      b.add('ball', '#ffffff', [1.52, 0.12, z * 0.92], [0.2, 0.22, 0.12]);
      b.add('ball', '#14203a', [1.6, 0.12, z * 1.0], [0.11, 0.13, 0.08]);
      b.add('ball', '#ff9ccb', [1.2, -0.14, z * 1.06], [0.18, 0.1, 0.06]);
    }
    for (let k = 0; k < 5; k++) b.add('box', '#cfc9fa', [1.1 + k * 0.05, -0.72, -0.5 + k * 0.25], [1.5, 0.03, 0.04], [0, 0, 0.16]);
    b.add('tube', '#443bb0', [0.75, 1.08, 0], [0.16, 0.08, 0.16]);
    const fins = [-1, 1].map((z) => { const g = group(new Builder().add('ball', '#554bd0', [-0.15, 0, z * 0.6], [0.42, 0.1, 0.78], [0, z * 0.5, 0]).mesh()); g.position.set(0.6, -0.4, z * 1.0); return g; });
    const fluke = group(new Builder().add('ball', '#554bd0', [-0.35, 0, 0.55], [0.42, 0.1, 0.72], [0, -0.6, 0]).add('ball', '#554bd0', [-0.35, 0, -0.55], [0.42, 0.1, 0.72], [0, 0.6, 0]).mesh());
    fluke.position.set(-2.75, 0.36, 0);
    return {
      root: group(b.mesh(), fluke, ...fins), seat: [-0.25, 1.08, 0], tail: [-2.6, 0.5, 0], dock: [3.6, -2.35],
      update(t, go) { const w = Math.sin(t * (2 + go * 4)); fluke.rotation.z = w * 0.55; fins.forEach((f, k) => { f.rotation.x = (k ? 1 : -1) * w * 0.5; }); },
    };
  },
  dragon() {
    const root = new THREE.Group();
    const h = new Builder();
    h.add('ball', '#e63946', [0, 0, 0], [0.72, 0.56, 0.6]);
    h.add('box', '#e63946', [0.68, -0.1, 0], [0.76, 0.34, 0.6]);
    h.add('box', '#ffcf1f', [0.6, -0.34, 0], [0.74, 0.12, 0.52]);
    for (const z of [-1, 1]) {
      h.add('ball', '#ffffff', [0.28, 0.34, z * 0.34], [0.2, 0.22, 0.17]);
      h.add('ball', '#14203a', [0.4, 0.36, z * 0.38], [0.1, 0.12, 0.1]);
      h.add('spike', '#ffcf1f', [-0.3, 0.72, z * 0.3], [0.1, 0.7, 0.1], [z * 0.2, 0, 0.7]);
      h.add('ball', '#ffcf1f', [1.0, 0.1, z * 0.17], [0.09, 0.07, 0.08]);
      h.add('tube', '#ffcf1f', [0.7, -0.05, z * 0.62], [0.03, 1.0, 0.03], [z * 1.2, 0, 0.9]);
      h.add('ball', '#ff8a3d', [-0.45, 0.1, z * 0.5], [0.4, 0.3, 0.14], [0, z * -0.5, 0]);
    }
    const head = h.mesh();
    head.position.set(1.3, 0.35, 0);
    const parts = Array.from({ length: 9 }, (_, k) => {
      const w = 0.5 * (1 - k * 0.07);
      const s = new Builder().add('ball', k % 2 ? '#e63946' : '#ff5a4d', [0, 0, 0], [0.56, w, w]).add('ball', '#ffcf1f', [0, -0.14, 0], [0.5, w * 0.82, w * 0.82]).add('spike', '#ffcf1f', [-0.05, w + 0.1, 0], [0.13, 0.34, 0.05]);
      if (k === 1 || k === 5) for (const z of [-1, 1]) s.add('tube', '#e63946', [0.1, -w * 0.9, z * 0.3], [0.09, 0.4, 0.09]).add('ball', '#ffcf1f', [0.16, -w * 0.9 - 0.2, z * 0.3], [0.14, 0.08, 0.12]);
      if (k === 8) s.add('spike', '#ff8a3d', [-0.6, 0.05, 0], [0.24, 0.8, 0.1], [0, 0, Math.PI / 2]);
      return s.mesh();
    });
    root.add(head, ...parts);
    const wave = (t, k) => Math.sin(t * 5.5 - k * 0.75) * 0.13 * (1 + k * 0.28);
    const self = {
      sway: null, // where the head was a moment ago, so the body follows it round
      root, seat: [-0.1, 0.62, 0], tail: [-5.2, 0, 0], dock: [3.2, -1.1],
      update(t) {
        head.position.y = 0.35 + wave(t, -1); head.rotation.z = Math.sin(t * 5.5) * 0.08;
        parts.forEach((p, k) => { p.position.set(0.55 - k * 0.68, wave(t, k), Math.sin(t * 2.3 - k * 0.5) * 0.09 * k + (self.sway?.(k) ?? 0)); });
        self.seat[1] = 0.5 + wave(t, 1); self.tail[1] = wave(t, 8); self.tail[2] = self.sway?.(8) ?? 0;
      },
    };
    return self;
  },
  rocket() {
    const b = new Builder(), Q = Math.PI / 2;
    b.add('tube', '#ffffff', [0, 0, 0], [0.62, 2.5, 0.62], [0, 0, Q]);
    b.add('cone', '#ef3b36', [1.75, 0, 0], [0.62, 1.05, 0.62], [0, 0, -Q]);
    for (const x of [0.95, -0.95]) b.add('tube', '#ef3b36', [x, 0, 0], [0.64, 0.2, 0.64], [0, 0, Q]);
    b.add('tube', '#39405e', [-1.38, 0, 0], [0.46, 0.3, 0.46], [0, 0, Q]);
    for (let k = 0; k < 4; k++) { const a = k * Q + Q / 2; b.add('box', '#ef3b36', [-1.08, Math.cos(a) * 0.86, Math.sin(a) * 0.86], [0.8, 0.62, 0.1], [a, 0, 0]); }
    for (const z of [-1, 1]) { b.add('tube', '#ffcf1f', [0.35, 0.05, z * 0.58], [0.3, 0.12, 0.3], [Q, 0, 0]); b.add('tube', '#7fd6f7', [0.35, 0.05, z * 0.61], [0.22, 0.12, 0.22], [Q, 0, 0]); }
    const flame = new Builder().add('cone', '#ff7a1c', [-0.6, 0, 0], [0.42, 1.3, 0.42], [0, 0, Q]).add('cone', '#ffe066', [-0.42, 0, 0], [0.26, 0.9, 0.26], [0, 0, Q]).mesh({ cast: false, receive: false });
    flame.position.set(-1.5, 0, 0);
    return { root: group(b.mesh(), flame), seat: [-0.05, 0.6, 0], tail: [-1.5, 0.75, 0], dock: [2.7, -0.75], shiver: 0.05, update(t, go) { flame.scale.set(0.15 + go * (1.1 + Math.sin(t * 60) * 0.3), 0.6 + go * 0.5, 0.6 + go * 0.5); } };
  },
  comet() {
    const star = new THREE.Group();
    // Five points lying flat, so it can be stood on like a surfboard.
    const s = new Builder();
    s.add('ball', '#ffd21f', [0, 0, 0], [0.8, 0.2, 0.8]);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU, c = Math.cos(a), z = Math.sin(a), n = 0.62;
      const tip = [c * 1.75, 0, z * 1.75], l = [-z * n + c * 0.45, 0, c * n + z * 0.45], q = [z * n + c * 0.45, 0, -c * n + z * 0.45], up = [c * 0.4, 0.2, z * 0.4], dn = [c * 0.4, -0.2, z * 0.4];
      s.tri(l, tip, up, '#ffe66b'); s.tri(tip, q, up, '#ffc61a'); s.tri(tip, l, dn, '#ffb400'); s.tri(q, tip, dn, '#ffb400');
    }
    star.add(s.mesh());
    const tail = new Builder();
    for (let k = 0; k < 8; k++) tail.add('blob', ['#ffffff', '#ffe9a3', '#9fe6ff', '#7bb8ff'][k % 4], [-1.5 - k * 0.72, -0.12, Math.sin(k * 2.1) * 0.3], 0.38 - k * 0.04);
    const trail = tail.mesh({ cast: false });
    return { root: group(star, trail), seat: [0, 0.2, 0], tail: [-1.9, 0.25, 0], dock: [2.7, -0.55], update(t, go) { star.rotation.y = t * (0.8 + go * 2.4); trail.scale.set(0.25 + go, 1, 1); trail.visible = go > 0.02; } };
  },
  phoenix() {
    const b = new Builder();
    b.add('ball', '#ff6a1c', [0, 0, 0], [1.15, 0.52, 0.52]);
    b.add('ball', '#ffb01f', [0.25, -0.12, 0], [0.86, 0.44, 0.44]);
    b.add('tube', '#ff6a1c', [1.15, 0.38, 0], [0.2, 0.9, 0.2], [0, 0, -0.75]);
    b.add('ball', '#ff6a1c', [1.55, 0.72, 0], [0.34, 0.3, 0.29]);
    b.add('cone', '#ffcf1f', [1.98, 0.68, 0], [0.13, 0.42, 0.13], [0, 0, -Math.PI / 2]);
    for (const z of [-1, 1]) { b.add('ball', '#ffffff', [1.7, 0.82, z * 0.2], [0.1, 0.11, 0.08]); b.add('ball', '#3b1020', [1.76, 0.82, z * 0.23], [0.05, 0.065, 0.05]); }
    for (let k = 0; k < 3; k++) b.add('spike', k % 2 ? '#ffcf1f' : '#ff3b1c', [1.38 - k * 0.14, 1.04 + k * 0.02, 0], [0.08, 0.5, 0.06], [0, 0, 0.6 + k * 0.35]);
    for (let k = 0; k < 5; k++) b.add('ball', ['#ff3b1c', '#ffb01f', '#ffe066'][k % 3], [-1.75, 0.02, (k - 2) * 0.2], [0.95, 0.07, 0.13], [0, (k - 2) * 0.2, 0.1]);
    const wings = [-1, 1].map((z) => {
      const w = new Builder();
      w.add('ball', '#ff6a1c', [0, 0, z * 0.8], [0.52, 0.09, 0.95]);
      for (let k = 0; k < 5; k++) w.add('ball', ['#ffb01f', '#ff3b1c', '#ffe066'][k % 3], [-0.35 - k * 0.03, -0.01, z * (0.75 + k * 0.34)], [0.62 - k * 0.04, 0.06, 0.2], [0, z * (0.15 + k * 0.12), 0]);
      const g = group(w.mesh());
      g.position.set(0.25, 0.22, z * 0.36);
      return g;
    });
    return { root: group(b.mesh(), ...wings), seat: [-0.25, 0.48, 0], tail: [-2.4, 0.1, 0], dock: [3, -0.9], update(t, go) { const k = Math.sin(t * (4 + go * 5)); wings[0].rotation.x = 0.25 + k * 0.6; wings[1].rotation.x = -wings[0].rotation.x; } };
  },
  /** A rollercoaster car. Its middle sits on the rails, so it can follow them right round a loop. */
  coaster() {
    const b = new Builder();
    b.add('box', '#ef3b36', [0, 0.5, 0], [1.9, 0.62, 1.15]);
    b.add('ball', '#ef3b36', [0.95, 0.52, 0], [0.42, 0.33, 0.575]);
    b.add('box', '#ffcf1f', [0.02, 0.36, 0], [1.98, 0.14, 1.2]);
    b.add('box', '#ffffff', [1.04, 0.56, 0], [0.3, 0.12, 0.9]);
    for (const z of [-1, 1]) b.add('ball', '#fff3b0', [1.28, 0.5, z * 0.32], [0.09, 0.09, 0.07]);
    b.add('box', '#2a1a3a', [-0.1, 0.83, 0], [1.2, 0.08, 0.95]); // the seat
    b.add('tube', '#39405e', [0.42, 1.12, 0], [0.05, 0.62, 0.05], [Math.PI / 2, 0, 0]); // the lap bar
    for (const z of [-0.3, 0.3]) b.add('tube', '#39405e', [0.42, 0.97, z], [0.04, 0.3, 0.04]);
    b.add('box', '#ffcf1f', [-1.02, 0.55, 0], [0.12, 0.4, 1.05]);
    for (const x of [-0.62, 0.62]) for (const z of [-0.5, 0.5]) { b.add('tube', '#2b3048', [x, 0.12, z], [0.18, 0.14, 0.18], [Math.PI / 2, 0, 0]); b.add('tube', '#c9d3e6', [x, 0.12, z * 1.12], [0.07, 0.04, 0.07], [Math.PI / 2, 0, 0]); }
    return { root: group(b.mesh()), seat: [-0.05, 0.87, 0], tail: [-1.15, 0.45, 0], dock: [3.4, -0.75], update() {} };
  },
  /**
   * A giant slingshot. The first stands on its own rock, just past the plank; the rest float on clouds.
   * pull(x, y) puts the pouch, as the game stretches it (along its own x, back is negative).
   */
  sling(floating = false) {
    const b = new Builder(), wood = '#9a5b2e', dark = '#7a4526';
    if (floating) for (const [x, y, z, s] of [[-0.7, -1.35, -0.5, 0.95], [0.6, -1.4, 0.6, 1.05], [0.1, -1.6, -0.9, 0.8], [-0.3, -1.55, 0.9, 0.85], [0.9, -1.45, -0.4, 0.75]]) b.add('blob', '#ffffff', [x, y, z], [s, s * 0.7, s]);
    else { b.add('blob', '#c9523c', [0, -2.1, 0], [1.5, 1.3, 1.35]); b.add('blob', '#ac4034', [0.2, -3.3, 0.1], [0.95, 1.4, 0.9]); b.add('tube', '#ffcf6b', [0, -1.02, 0], [1.42, 0.22, 1.3]); }
    b.add('tube', wood, [0, -0.2, 0], [0.24, 1.7, 0.24]);
    for (const y of [-0.55, -0.3, -0.05]) b.add('tube', '#e2392f', [0, y, 0], [0.27, 0.12, 0.27]); // the grip
    for (const z of [-1, 1]) {
      b.add('tube', wood, [0, 0.95, z * 0.42], [0.2, 0.95, 0.2], [z * -0.62, 0, 0]);
      b.add('tube', dark, [0, 1.7, z * 0.78], [0.19, 0.85, 0.19], [z * 0.12, 0, 0]);
      b.add('ball', '#ffcf1f', [0, 2.12, z * 0.82], 0.2);
    }
    const band = new THREE.MeshLambertMaterial({ color: '#e2392f' });
    const bands = [-1, 1].map(() => new THREE.Mesh(SHAPES.tube, band));
    const pouch = new Builder().add('ball', '#5b3a24', [0, 0, 0], [0.32, 0.22, 0.62]).add('box', '#7a4a2c', [-0.1, 0, 0], [0.12, 0.3, 0.7]).mesh();
    const m = b.mesh(), tip = new THREE.Vector3(), at = new THREE.Vector3(), d = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    const self = {
      root: group(m, pouch, ...bands), seat: [0.12, 2.0, 0], tail: [-0.6, 2, 0], dock: [3.3, -1.9], stays: true, open: true,
      rest: [0.12, 2.0], at: [0.12, 2.0], pop: 0,
      pull(x, y) { self.at[0] = x; self.at[1] = y; },
      update(t, go, dt) {
        self.pop = Math.max(0, self.pop - (dt ?? 0) * 3);
        m.scale.setScalar(1 + self.pop * 0.12);
        pouch.position.set(self.at[0], self.at[1], 0);
        bands.forEach((q, k) => { // each band runs from its prong to the pouch
          tip.set(0, 2.12, (k ? 1 : -1) * 0.82); at.set(self.at[0], self.at[1], (k ? 1 : -1) * 0.3);
          d.subVectors(at, tip);
          q.position.copy(tip).addScaledVector(d, 0.5);
          q.scale.set(0.075, d.length(), 0.075);
          q.quaternion.setFromUnitVectors(Y, d.normalize());
        });
      },
      fire() { self.pop = 1; },
    };
    self.update(0, 0, 0);
    return self;
  },
  /** A trapeze bar. The rope up to the balloon is drawn by the game, as it reels in and lets go. */
  swing() {
    const b = new Builder();
    b.add('tube', '#ffffff', [0, 0, 0], [0.09, 1.5, 0.09], [Math.PI / 2, 0, 0]);
    for (const z of [-0.5, -0.2, 0.1, 0.4]) b.add('tube', '#e2392f', [0, 0, z + 0.05], [0.1, 0.13, 0.1], [Math.PI / 2, 0, 0]);
    for (const z of [-1, 1]) { b.add('tube', '#d9c08a', [0, 0.85, z * 0.36], [0.035, 1.75, 0.035], [z * 0.45, 0, 0]); b.add('ball', '#ffcf1f', [0, 0, z * 0.76], 0.11); }
    b.add('tube', '#ffcf1f', [0, 1.66, 0], [0.13, 0.08, 0.13]);
    return { root: group(b.mesh()), seat: [0, 0.07, 0], tail: [0, -0.05, -0.72], dock: [3.2, -0.65], update() {} };
  },
  /** A snowboard, turned up at both ends. The fox hangs on to the back of it by its teeth, on the far side, so the bird stays in view. */
  snowboard() {
    const b = new Builder(), deck = '#3fa9ff';
    b.add('box', deck, [0, 0.08, 0], [2.2, 0.1, 0.62]);
    for (const x of [-1, 1]) { b.add('tube', deck, [x * 1.1, 0.08, 0], [0.31, 0.1, 0.31]); b.add('box', deck, [x * 1.32, 0.2, 0], [0.42, 0.08, 0.56], [0, 0, x * 0.55]); }
    b.add('box', '#ffcf1f', [0, 0.14, 0], [1.9, 0.03, 0.16]);
    b.add('box', '#ffffff', [0, 0.14, 0.2], [1.6, 0.03, 0.06]).add('box', '#ffffff', [0, 0.14, -0.2], [1.6, 0.03, 0.06]);
    for (const x of [-0.42, 0.42]) { b.add('box', '#2a1a3a', [x, 0.22, 0], [0.24, 0.12, 0.52]); b.add('box', '#e2392f', [x - 0.1, 0.3, 0], [0.06, 0.18, 0.5]); }
    return { root: group(b.mesh()), seat: [0, 0.2, 0], tail: [-1.35, 0.6, -0.6], dock: [3.2, -0.6], update() {} };
  },
  /**
   * A trampoline. The first stands on its own rock, just past the plank; the rest float on clouds.
   * sink(d) stretches the bed down that far, under a bird bouncing on it.
   */
  trampoline(floating = false) {
    const b = new Builder();
    if (floating) for (const [x, y, z, s] of [[-0.9, -1.45, -0.6, 1.05], [0.8, -1.5, 0.7, 1.1], [0.1, -1.7, -1.0, 0.85], [-0.4, -1.65, 1.0, 0.9], [1.1, -1.55, -0.5, 0.8]]) b.add('blob', '#ffffff', [x, y, z], [s, s * 0.7, s]);
    else { b.add('blob', '#c9523c', [0, -2.1, 0], [1.6, 1.3, 1.45]); b.add('blob', '#ac4034', [0.2, -3.3, 0.1], [1, 1.4, 0.95]); b.add('tube', '#ffcf6b', [0, -1.02, 0], [1.55, 0.22, 1.45]); }
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; b.add('bead', k % 2 ? '#ffcf1f' : '#3fa9ff', [Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5], [0.34, 0.2, 0.34], [0, -a, 0]); }
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + TAU / 8; b.add('tube', '#39405e', [Math.cos(a) * 1.35, -0.5, Math.sin(a) * 1.35], [0.08, 1, 0.08]); }
    const bed = new Builder().add('tube', '#2a2f55', [0, 0, 0], [1.34, 0.05, 1.34]).add('tube', '#ffffff', [0, 0.012, 0], [0.55, 0.05, 0.55]).add('tube', '#2a2f55', [0, 0.02, 0], [0.42, 0.05, 0.42]).mesh({ cast: false });
    const springs = Array.from({ length: 12 }, (_, k) => { const m = new THREE.Mesh(SHAPES.tube, springMetal); m.userData.a = (k / 12) * TAU; return m; });
    const Y = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
    const self = {
      root: group(b.mesh(), bed, ...springs), seat: [0, 0.05, 0], tail: [-1.2, 0.05, 0], dock: [3.4, -0.85], stays: true, open: true,
      sink(depth) {
        bed.position.y = -depth;
        bed.scale.set(1 - depth * 0.08, 1, 1 - depth * 0.08);
        for (const m of springs) { // from the frame down to the edge of the bed
          const a = m.userData.a, r = 1.3 * bed.scale.x;
          d.set(Math.cos(a) * (r - 1.45), -depth, Math.sin(a) * (r - 1.45));
          m.position.set(Math.cos(a) * 1.45 + d.x / 2, d.y / 2, Math.sin(a) * 1.45 + d.z / 2);
          m.scale.set(0.035, Math.max(0.02, d.length()), 0.035);
          m.quaternion.setFromUnitVectors(Y, d.normalize());
        }
      },
      update() {},
      fire() {},
    };
    self.sink(0);
    return self;
  },
  /** A hot-air balloon with a basket to stand in, and sandbags round the side to drop. bags(n) shows how many are left. */
  hotair() {
    const b = new Builder(), cloth = '#ef3b36', stripe = '#ffcf1f';
    b.add('ball', cloth, [0, 3.75, 0], [1.9, 2.1, 1.9]);
    for (let n = 0; n < 4; n++) b.add('ball', stripe, [0, 3.75, 0], [1.92, 2.12, 0.34], [0, (n * Math.PI) / 4, 0]);
    b.add('cone', cloth, [0, 1.78, 0], [1.15, 1.25, 1.15], [Math.PI, 0, 0]);
    b.add('tube', stripe, [0, 1.2, 0], [0.52, 0.12, 0.52]);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.add('tube', '#d9c08a', [x * 0.44, 0.82, z * 0.44], [0.025, 0.95, 0.025]);
    b.add('box', '#9a5b2e', [0, -0.02, 0], [1.05, 0.7, 1.05]).add('box', '#7a4526', [0, 0.34, 0], [1.12, 0.1, 1.12]);
    for (const y of [-0.2, 0.1]) b.add('box', '#b5803a', [0, y, 0], [1.07, 0.07, 1.07]);
    b.add('tube', '#39405e', [0, 1.05, 0], [0.16, 0.18, 0.16]);
    const flame = new Builder().add('cone', '#ff7a1c', [0, 0, 0], [0.22, 0.6, 0.22]).add('cone', '#ffe066', [0, -0.06, 0], [0.13, 0.4, 0.13]).mesh({ cast: false, receive: false });
    flame.position.set(0, 1.42, 0);
    const bags = [[0.6, 0.3], [0.6, -0.3], [-0.6, 0.3], [-0.6, -0.3], [0.3, 0.6], [-0.3, 0.6], [0, -0.6]].map(([x, z]) => {
      const m = new Builder().add('ball', '#c8a46a', [0, 0, 0], [0.2, 0.24, 0.2]).add('tube', '#7a4526', [0, 0.22, 0], [0.07, 0.08, 0.07]).mesh();
      m.position.set(x * 1.0, -0.12, z * 1.0);
      return m;
    });
    let burn = 0;
    return {
      root: group(b.mesh(), flame, ...bags), seat: [0, 0.04, 0], tail: [0.25, -0.3, -0.45], dock: [3.4, -0.25], // stood up tall, to see over the side
      update(t, go, dt = 0) { burn = Math.max(0, burn - dt * 2.5); const k = 0.35 + go * 0.4 + burn * 0.8; flame.scale.set(k * (1 + Math.sin(t * 40) * 0.1), k * (1 + Math.sin(t * 31) * 0.15), k); },
      bags(n) { bags.forEach((m, k) => { m.visible = k < n; }); },
      burn() { burn = 1; },
    };
  },
  /** A round rubber raft with a paddle. stroke(on): paddling (the blade dips and pulls), or resting across the raft. */
  raft() {
    const b = new Builder();
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; b.add('bead', k % 4 < 2 ? '#ffcf1f' : '#ff7a1c', [Math.cos(a) * 1.2, 0.12, Math.sin(a) * 1.0], [0.46, 0.36, 0.46], [0, -a, 0]); }
    b.add('tube', '#2b5fa8', [0, -0.02, 0], [1.08, 0.1, 0.9]).add('tube', '#3a75c4', [0, 0.04, 0], [0.8, 0.04, 0.66]);
    for (const a of [0.9, 2.2, 4.1, 5.3]) b.add('tube', '#39405e', [Math.cos(a) * 1.2, 0.46, Math.sin(a) * 1.0], [0.05, 0.08, 0.05]); // rope loops
    const blade = new Builder().add('tube', '#8b5a33', [0, 0, 0], [0.05, 1.9, 0.05]).add('box', '#e2392f', [0, -0.98, 0], [0.07, 0.56, 0.3]).add('box', '#ffcf1f', [0, 0.98, 0], [0.09, 0.14, 0.2]).mesh();
    const paddle = group(blade);
    paddle.position.set(0.25, 0.75, 0);
    let on = 0, was = false;
    return {
      root: group(b.mesh(), paddle), seat: [-0.05, 0.16, 0], tail: [-1.15, 0.62, -0.65], dock: [3.5, -0.6], // the fox on the back, to one side, so it doesn't hide you
      stroke(now) { was = now; },
      update(t, go, dt = 0) {
        on += ((was ? 1 : 0) - on) * (1 - Math.exp(-10 * dt));
        // paddling: the blade digs in on the left and sweeps back; resting: it lies across, rocking
        paddle.rotation.set(-0.95 * on + 0.25 * (1 - on) + Math.sin(t * 11) * 0.3 * on, 0, (Math.sin(t * 11) * 0.7 - 0.2) * on + 1.35 * (1 - on) + Math.sin(t * 2) * 0.05);
      },
    };
  },
  /** A giant bubble wand stuck in a rock by the plank. The first bubble is blown from it, round the bird. */
  bubble() {
    const b = new Builder();
    b.add('blob', '#c9523c', [0, -2.1, 0], [1.4, 1.2, 1.3]).add('blob', '#ac4034', [0.2, -3.2, 0.1], [0.9, 1.3, 0.85]).add('tube', '#ffcf6b', [0, -1.0, 0], [1.3, 0.2, 1.2]);
    b.add('tube', '#ff9ec4', [0, -0.5, -0.9], [0.13, 1.2, 0.13]);
    for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; b.add('bead', k % 2 ? '#ff9ec4' : '#ffffff', [0, 0.75 + Math.sin(a) * 1.25, Math.cos(a) * 1.25], [0.13, 0.13, 0.13]); }
    const film = new THREE.Mesh(new THREE.CircleGeometry(1.2, 28).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d8f4ff', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
    film.position.set(0, 0.75, 0);
    let pop = 0;
    return {
      root: group(b.mesh(), film), seat: [0, 0.4, 0], tail: [-1, 0.75, 0], dock: [3.3, -0.6], stays: true, open: true,
      update(t, go, dt = 0) { pop = Math.max(0, pop - dt * 2.5); film.scale.set(1, 1 + Math.sin(t * 3) * 0.03, 1 + Math.sin(t * 3) * 0.03); film.material.opacity = 0.3 * (1 - pop); film.position.x = pop * 0.9; },
      fire() { pop = 1; },
    };
  },
  /** A pogo stick. Its middle is where the bird's feet go; squash(d) pushes the spring up into it by d, the foot staying put. */
  pogo() {
    const b = new Builder(), F = 0.85;
    b.add('tube', '#e2392f', [0.3, 0.55, 0], [0.09, 1.3, 0.09]).add('tube', '#39405e', [0.3, 1.2, 0], [0.07, 0.07, 0.95], [Math.PI / 2, 0, 0]);
    for (const z of [-1, 1]) { b.add('tube', '#ffcf1f', [0.3, 1.2, z * 0.42], [0.1, 0.2, 0.1], [Math.PI / 2, 0, 0]); b.add('box', '#39405e', [0.12, 0, z * 0.2], [0.42, 0.06, 0.16]); }
    b.add('tube', '#ffffff', [0.3, -0.08, 0], [0.13, 0.16, 0.13]);
    const foot = new Builder().add('tube', '#c9d3e6', [0.3, -F + 0.28, 0], [0.05, 0.56, 0.05]).add('ball', '#2a1a3a', [0.3, -F + 0.02, 0], [0.11, 0.06, 0.11]).mesh();
    const coils = Array.from({ length: 6 }, (_, k) => { const m = new Builder().add('tube', k % 2 ? '#c9d3e6' : '#8f9bb8', [0, 0, 0], [0.13, 0.04, 0.13]).mesh(); m.position.set(0.3, -0.18 - k * 0.09, 0); return m; });
    const self = {
      root: group(b.mesh(), foot, ...coils), seat: [0, 0.03, 0], tail: [-0.35, 0.1, -0.45], dock: [3.4, F - 0.85],
      squash(d) { foot.position.y = d; coils.forEach((m, k) => { m.position.y = -0.18 - k * 0.09 * (1 - d * 1.6) + d * 0.1; }); },
      update() {},
    };
    self.squash(0);
    return self;
  },
};
const springMetal = new THREE.MeshLambertMaterial({ color: '#c9d3e6' });
