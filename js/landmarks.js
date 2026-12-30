// The big thing each world is known by. When the clouds part on a ride, the next world's landmark rises up
// out of the cloud sea far behind its first ledge, with a glow behind it: a look at what you are flying into.
// It stands well back from the lane (far behind, never between the camera and anything you play).
import { THREE, Builder } from './gfx.js';

const TAU = Math.PI * 2;
const lit = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 });

/** Each one stands on its own floating island, about 12 tall, its foot at y 0. Returns { group, spin(t) }. */
const MAKE = {
  meadow(b, bio, parts) { // a windmill on a hill, its sails turning
    b.add('dome', bio.top[0], [0, 0, 0], [5.2, 2.6, 5.2]);
    b.add('tube', '#fff3e0', [0, 4.6, 0], [1.25, 5.2, 1.25]).add('tube', '#e8d7bd', [0, 2.4, 0], [1.45, 0.9, 1.45]);
    b.add('cone', '#ef3b36', [0, 8.0, 0], [1.6, 1.8, 1.6]).add('box', '#7a4526', [0, 3.0, 1.3], [0.7, 1.3, 0.1]);
    for (const [x, y] of [[-0.6, 5.5], [0.6, 6.4]]) b.add('box', '#3fa9ff', [x, y, 1.26], [0.42, 0.5, 0.06]);
    for (const [x, z] of [[-3, 1.6], [2.6, 2.2], [3.4, -1.2], [-2.4, -2.6]]) b.add('ball', '#ffe14a', [x, 1.9 + Math.abs(x) * 0.08, z], 0.35).add('tube', '#4fae38', [x, 1.4, z], [0.06, 0.9, 0.06]);
    const s = new Builder();
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; s.add('box', '#ffffff', [Math.cos(a) * 2.1, Math.sin(a) * 2.1, 0], [3.8, 0.75, 0.08], [0, 0, a]).add('box', '#8b5a33', [Math.cos(a) * 2.1, Math.sin(a) * 2.1, 0.06], [3.9, 0.12, 0.08], [0, 0, a]); }
    s.add('ball', '#7a4526', [0, 0, 0.1], 0.35);
    const sails = s.mesh({ cast: false });
    sails.position.set(0, 7.0, 1.45);
    parts.push(sails);
    return (t) => { sails.rotation.z = -t * 0.9; };
  },
  canyon(b, bio) { // a tall mesa with a stone arch on top, and cactuses
    const [r0, r1, r2] = bio.rock;
    b.add('oct', r0, [0, 2.5, 0], [4.6, 5, 4.2]).add('oct', r1, [0.3, 6.2, 0], [3.7, 2.6, 3.4]).add('oct', r2, [0, 0.5, 0], [5.2, 1.2, 4.8]);
    for (const z of [-1.6, 1.6]) b.add('box', r1, [0, 9.0, z], [1.2, 3.2, 1.0]);
    b.add('box', r0, [0, 10.9, 0], [1.3, 1.0, 4.4]);
    b.add('tube', bio.top[0], [0.3, 7.6, 0], [3.75, 0.25, 3.45]);
    for (const [x, z, h] of [[-3.8, 2.4, 2.2], [3.9, 1.6, 1.6], [-2.6, -3.4, 1.8]]) b.add('tube', '#4c9a3c', [x, h / 2 + 0.6, z], [0.32, h, 0.32]).add('tube', '#4c9a3c', [x + 0.45, h * 0.7 + 0.6, z], [0.2, 0.7, 0.2]).add('ball', '#4c9a3c', [x, h + 0.6, z], 0.32);
    return () => {};
  },
  sea(b, bio, parts) { // a lighthouse on a rock, its light sweeping round
    b.add('blob', bio.rock[0], [0, 0.4, 0], [4.2, 2.2, 3.8]).add('blob', bio.rock[1], [1.8, 0.2, 1.2], [2, 1.4, 2]);
    for (let k = 0; k < 6; k++) b.add('tube', k % 2 ? '#ffffff' : '#ef3b36', [0, 2.4 + k * 1.35, 0], [1.3 - k * 0.09, 1.35, 1.3 - k * 0.09]);
    b.add('tube', '#39405e', [0, 10.6, 0], [1.25, 0.25, 1.25]).add('tube', '#fff6b0', [0, 11.35, 0], [0.8, 1.2, 0.8]).add('cone', '#ef3b36', [0, 12.5, 0], [1.05, 1.1, 1.05]);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(1.4, 9, 12, 1, true).rotateZ(Math.PI / 2).translate(4.5, 0, 0), lit('#fff6b0', 0.32));
    beam.position.set(0, 11.35, 0);
    parts.push(beam);
    return (t) => { beam.rotation.y = t * 1.2; };
  },
  blossom(b, bio) { // a huge cherry tree in full bloom
    b.add('dome', bio.top[0], [0, 0, 0], [4.6, 1.8, 4.6]);
    b.add('tube', '#7a4a3a', [0, 3.6, 0], [0.75, 6, 0.75]).add('tube', '#7a4a3a', [1.3, 6.4, 0], [0.38, 3, 0.38], [0, 0, -0.7]).add('tube', '#7a4a3a', [-1.2, 6.8, 0.3], [0.34, 2.6, 0.34], [0, 0, 0.75]);
    for (const [x, y, z, s] of [[0, 9.4, 0, 3.1], [2.6, 8.2, 0.6, 2.2], [-2.6, 8.6, -0.4, 2.3], [0.8, 10.8, -1, 2], [-1, 8, 2, 1.9], [1, 8, -2.2, 1.9]]) b.add('blob', s > 2.5 ? '#ffb3d1' : '#ff8fbc', [x, y, z], [s, s * 0.78, s]);
    return () => {};
  },
  snow(b, bio) { // a snowy peak
    b.add('spike', bio.rock[0], [0, 6, 0], [5.4, 12, 5.4], [0, 0.3, 0]).add('spike', bio.rock[1], [2.8, 3.6, 1], [3, 7.2, 3]);
    b.add('spike', '#ffffff', [0, 10.2, 0], [2.0, 3.8, 2.0], [0, 0.3, 0]).add('spike', '#ffffff', [2.8, 6.4, 1], [1.2, 1.8, 1.2]);
    for (const [x, z] of [[-3.6, 2.6], [3.8, -2.2], [-2.6, -3.4]]) b.add('cone', '#2f7a5a', [x, 1.4, z], [0.8, 2.4, 0.8]).add('cone', '#ffffff', [x, 2.3, z], [0.45, 0.7, 0.45]);
    return () => {};
  },
  night(b, bio, parts) { // crystal spires under a big crescent moon
    b.add('dome', bio.top[0], [0, 0, 0], [4.4, 1.6, 4.4]);
    for (const [x, z, h, c] of [[0, 0, 9, '#9fe8ff'], [1.8, 0.8, 6, '#c9a6ff'], [-1.7, 0.4, 6.8, '#7fd6f7'], [0.6, -1.8, 5, '#c9a6ff'], [-0.8, 2, 4.4, '#9fe8ff']]) b.add('spike', c, [x, 1 + h / 2, z], [0.85, h, 0.85]);
    const moon = new THREE.Group(), m = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.75, 10, 28, Math.PI * 1.15), lit('#fff3b0'));
    m.rotation.z = -0.9; moon.add(m); moon.position.set(-3.4, 12.5, -2);
    parts.push(moon);
    return (t) => { moon.position.y = 12.5 + Math.sin(t * 0.8) * 0.3; };
  },
  ember(b, bio, parts) { // a volcano, glowing at the top and puffing smoke
    b.add('cone', bio.rock[0], [0, 4.5, 0], [6, 9, 6]).add('cone', bio.rock[1], [2.4, 2.5, 1.5], [3.5, 5, 3.5]);
    b.add('tube', bio.rock[2], [0, 9.05, 0], [1.9, 0.4, 1.9]);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; b.add('box', '#ff8a3d', [Math.cos(a) * 1.6, 7.6 - k * 0.5, Math.sin(a) * 1.6 + 1.2], [0.3, 2.4, 0.2], [Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3]); }
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.3, 16), lit('#ffb04a')), smoke = new Builder();
    glow.position.set(0, 9.2, 0);
    for (let k = 0; k < 4; k++) smoke.add('blob', '#7b6a78', [Math.sin(k * 2.1) * 0.8, 10.5 + k * 1.3, Math.cos(k * 1.7) * 0.6], 0.9 + k * 0.35);
    const puff = smoke.mesh({ cast: false });
    parts.push(glow, puff);
    return (t) => { glow.material.color.setHSL(0.07, 1, 0.55 + Math.sin(t * 3) * 0.08); puff.position.y = (t * 0.6) % 1.2; puff.rotation.y = t * 0.3; };
  },
};

/** The landmark of a world, ready to rise. Returns { group, update(dt, t, up), dispose() }. up: 0 sunk, 1 standing. */
export function makeLandmark(biome) {
  const b = new Builder(), parts = [];
  const kind = MAKE[biome.scene] ? biome.scene : 'meadow';
  const spin = MAKE[kind](b, biome, parts);
  // The island it stands on, hanging down into the clouds.
  b.add('tube', biome.top[1], [0, -0.1, 0], [6, 0.5, 6]).add('tube', biome.lip, [0, -0.45, 0], [6.15, 0.4, 6.15]);
  b.add('spike', biome.rock[0], [0, -4.6, 0], [5.8, 8, 5.8], [Math.PI, 0.4, 0]).add('blob', biome.rock[1], [2.4, -1.6, 1.4], [2.6, 1.8, 2.4]);
  const body = b.mesh({ cast: false, receive: false });
  const halo = new THREE.Mesh(new THREE.CircleGeometry(1, 40), lit(biome.sun, 0.0));
  halo.material.blending = THREE.AdditiveBlending;
  halo.position.set(0, 6.5, -4);
  const group = new THREE.Group();
  group.add(halo, body, ...parts);
  let shown = 0;
  return {
    group, kind,
    update(dt, t, up) {
      spin(t);
      // A soft burst of light as it comes up, settling to a glow.
      shown = Math.max(shown, up);
      const flash = Math.sin(Math.PI * Math.min(1, shown)) * (up < 1 ? 1 : 0);
      halo.material.opacity = 0.16 + flash * 0.34;
      halo.scale.setScalar(9 + flash * 5 + Math.sin(t * 1.5) * 0.3);
      group.visible = up > 0.001;
    },
    dispose() {
      group.removeFromParent();
      group.traverse((m) => { m.geometry?.dispose(); });
    },
  };
}
