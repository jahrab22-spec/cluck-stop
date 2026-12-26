// Pooled particles in a single instanced mesh: dust, feathers, confetti, flames.
import { THREE, SHAPES } from './gfx.js';

const MAX = 340;
const o = new THREE.Object3D();
const col = new THREE.Color();

export function makeFx(scene) {
  const mat = new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.12 });
  const mesh = new THREE.InstancedMesh(SHAPES.blob, mat, MAX);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const ps = Array.from({ length: MAX }, () => ({ life: 0 }));
  let at = 0;
  for (let i = 0; i < MAX; i++) { o.scale.setScalar(0); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, col.set('#fff')); }

  // Skid marks stay on the ground, so you can see what the floor did to you.
  const MARKS = 240;
  const marks = new THREE.InstancedMesh(SHAPES.box, new THREE.MeshLambertMaterial(), MARKS);
  marks.frustumCulled = false;
  marks.receiveShadow = true;
  scene.add(marks);
  let mark = 0;
  const wood = new Set(), laid = new Map(); // marks on a plank, and where along it, so they can bend with it
  const fading = new Map(); // fresh marks, sinking into the floor's own colour so they read as scuffs, not rails
  const blank = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MARKS; i++) { marks.setMatrixAt(i, blank); marks.setColorAt(i, col.set('#fff')); }

  const R = (a, b) => a + Math.random() * (b - a);
  function spawn(p) {
    const q = ps[at];
    Object.assign(q, { still: false, rx: R(0, 6), ry: R(0, 6), vr: R(-6, 6), drag: 1, g: 0, sx: 1, sy: 1, sz: 1, sway: 0, grow: 0 }, p, { max: p.life });
    mesh.setColorAt(at, col.set(p.color));
    mesh.instanceColor.needsUpdate = true;
    at = (at + 1) % MAX;
  }
  return {
    show(on) { mesh.visible = on; },
    /** y: the top of the floor there. On a plank, owner is the ledge it lies on and ref where its edge was: lay() keeps it on the boards as they sag or slide. */
    mark(x, y, len, tilt, color, onPlank, owner = null, ref = 0, under = null) {
      len *= 0.72; // a scuff at a time, with floor between: two broken streaks, never a pair of rails
      for (const z of [-0.17, 0.17]) {
        o.position.set(x, y + 0.007, z); o.rotation.set(0, 0, tilt); o.scale.set(len, 0.012, 0.085);
        o.updateMatrix(); marks.setMatrixAt(mark, o.matrix); marks.setColorAt(mark, col.set(color));
        if (under) fading.set(mark, { from: new THREE.Color(color), to: new THREE.Color(under), t: 0 }); else fading.delete(mark);
        if (onPlank) { wood.add(mark); if (owner) laid.set(mark, { x, z, len, owner, ref }); else laid.delete(mark); } else { wood.delete(mark); laid.delete(mark); }
        mark = (mark + 1) % MARKS;
      }
      marks.instanceMatrix.needsUpdate = true;
      marks.instanceColor.needsUpdate = true;
    },
    /** Puts the marks on owner's plank back on its boards: at(m) gives [x, the top there, its slope] for a mark laid at m.x when the edge was at m.ref. */
    lay(owner, at) {
      let any = false;
      for (const [i, m] of laid) {
        if (m.owner !== owner) continue;
        const [x, y, tilt] = at(m);
        o.position.set(x, y + 0.007, m.z); o.rotation.set(0, 0, tilt); o.scale.set(m.len, 0.012, 0.085);
        o.updateMatrix(); marks.setMatrixAt(i, o.matrix); any = true;
      }
      if (any) marks.instanceMatrix.needsUpdate = true;
    },
    /** Rubs out marks: the ones on the plank (it is about to fall), or all of them. */
    wipe(all) {
      for (let i = 0; i < MARKS; i++) if (all || wood.has(i)) marks.setMatrixAt(i, blank);
      wood.clear(); laid.clear(); if (all) fading.clear();
      marks.instanceMatrix.needsUpdate = true;
    },
    splash(x, y, speed, n = 3) {
      for (let i = 0; i < n; i++) spawn({ x: x + R(-0.1, 0.25), y: y + 0.05, z: R(-0.3, 0.3), vx: speed * R(0.2, 0.75), vy: R(1.8, 4.2), vz: R(-2.2, 2.2), size: R(0.05, 0.12), life: R(0.35, 0.6), color: i % 3 ? '#6cc3ff' : '#ffffff', g: 13, drag: 1 });
    },
    gust(x, y, dir) {
      spawn({ x: x + R(-5, 7), y: y + R(0.4, 2.6), z: R(-2.6, 2.6), vx: dir * R(9, 13), vy: 0, vz: 0, size: 0.03, sx: 14, sy: 0.6, sz: 0.6, life: R(0.35, 0.6), color: '#ffffff', still: true });
    },
    dust(x, y, z, n = 1, color = '#ffffff', power = 1) {
      for (let i = 0; i < n; i++) spawn({ x: x + R(-0.1, 0.1), y: y + 0.05, z: z + R(-0.25, 0.25), vx: R(-1.6, 0.3) * power, vy: R(0.5, 1.9) * power, vz: R(-1, 1) * power, size: R(0.07, 0.17), life: R(0.3, 0.6), color, drag: 3, grow: 1.4 });
    },
    skid(x, y, color, speed) {
      for (const z of [-0.17, 0.17]) spawn({ x: x + 0.15, y: y + 0.05, z: z + R(-0.06, 0.06), vx: speed * R(0.35, 0.8), vy: R(1, 2.6), vz: R(-1.2, 1.2), size: R(0.06, 0.15), life: R(0.25, 0.5), color, g: 6, drag: 2, grow: 0.8 });
    },
    feathers(x, y, z, n, color) {
      for (let i = 0; i < n; i++) spawn({ x: x + R(-0.2, 0.2), y: y + R(0, 0.5), z: z + R(-0.2, 0.2), vx: R(-2.6, 2.6), vy: R(1.5, 5), vz: R(-2.6, 2.6), size: 0.13, sx: 1.5, sy: 0.18, sz: 0.55, life: R(0.9, 1.9), color, g: 4.5, drag: 2.6, sway: R(2, 5) });
    },
    confetti(x, y, z, n) {
      const c = ['#ffcf1f', '#ff4b6e', '#22c3ff', '#7ee04a', '#ffffff'];
      for (let i = 0; i < n; i++) spawn({ x, y: y + 0.4, z, vx: R(-3, 3), vy: R(3, 7), vz: R(-3, 3), size: 0.085, sx: 1.2, sy: 0.25, sz: 0.8, life: R(0.7, 1.3), color: c[i % c.length], g: 13, drag: 1.2, vr: R(-14, 14) });
    },
    flame(x, y, z) {
      spawn({ x: x + R(-0.15, 0.1), y: y + R(0.2, 0.8), z: z + R(-0.2, 0.2), vx: R(-2.5, -0.8), vy: R(0.4, 1.5), vz: R(-0.4, 0.4), size: R(0.1, 0.22), life: R(0.18, 0.38), color: Math.random() < 0.5 ? '#ffb01f' : '#ff4a1c' });
    },
    /** A flat shockwave of dust, for a heavy landing. */
    ring(x, y, n, color, power = 1) {
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; spawn({ x: x + Math.cos(a) * 0.3, y: y + 0.08, z: Math.sin(a) * 0.3, vx: Math.cos(a) * 6.5 * power, vy: R(0.2, 0.9), vz: Math.sin(a) * 6.5 * power, size: R(0.1, 0.18), life: R(0.3, 0.45), color, drag: 5, grow: 1.2 }); }
    },
    /** Something left behind in the air, drifting. */
    trail(x, y, z, color, size = 0.2, life = 0.7, spread = 0.2) {
      spawn({ x: x + R(-spread, spread), y: y + R(-spread, spread), z: z + R(-spread, spread), vx: R(-1, 1), vy: R(-0.5, 0.8), vz: R(-1, 1), size: size * R(0.7, 1.3), life: life * R(0.7, 1.2), color, drag: 1.5, grow: 0.6 });
    },
    /** Petals, sparks or snow hanging in the air ahead, for flying through. */
    drift(p, n, color) {
      for (let i = 0; i < n; i++) { const a = R(0, 6.283), d = R(1.8, 6); spawn({ x: p.x + R(6, 40), y: p.y + 0.6 + Math.sin(a) * d, z: p.z + Math.cos(a) * d, vx: R(-2, 1), vy: R(-0.6, 0.8), vz: R(-1, 1), size: R(0.1, 0.2), sx: 1.4, sy: 0.3, sz: 0.7, life: R(1.2, 2.2), color: i % 4 ? color : '#ffffff', drag: 0.4, sway: R(1, 4) }); }
    },
    puff(x, y, z, n, color = '#ffffff', power = 1) {
      for (let i = 0; i < n; i++) {
        const a = R(0, 6.283);
        spawn({ x, y: y + R(0, 0.4), z, vx: Math.cos(a) * R(1, 3.4) * power, vy: R(0.2, 2.4) * power, vz: Math.sin(a) * R(1, 3.4) * power, size: R(0.16, 0.36) * power, life: R(0.35, 0.75), color, drag: 4, grow: 0.8 });
      }
    },
    update(dt) {
      if (fading.size) {
        for (const [i, f] of fading) {
          f.t += dt;
          marks.setColorAt(i, col.copy(f.from).lerp(f.to, Math.min(1, f.t / 2.4) * 0.62));
          if (f.t > 2.4) fading.delete(i);
        }
        marks.instanceColor.needsUpdate = true;
      }
      for (let i = 0; i < MAX; i++) {
        const p = ps[i];
        if (p.life <= 0) continue;
        p.life -= dt;
        const k = Math.max(0, p.life / p.max);
        const d = Math.exp(-p.drag * dt);
        p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt;
        p.x += (p.vx + Math.sin(p.life * p.sway) * p.sway * 0.12) * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.rx += p.vr * dt; p.ry += p.vr * 0.7 * dt;
        const s = p.size * (1 + p.grow * (1 - k)) * Math.min(1, k * 2.4);
        o.position.set(p.x, p.y, p.z); if (p.still) o.rotation.set(0, 0, 0); else o.rotation.set(p.rx, p.ry, 0); o.scale.set(s * p.sx, s * p.sy, s * p.sz);
        o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
