// Shared rendering helpers: the sky, the height fade that melts cliffs into it,
// and a small mesh builder that merges coloured shapes into one draw call.
import * as THREE from '../vendor/three.module.min.js';

export { THREE };

const sky = {
  uTop: { value: new THREE.Vector3(0.2, 0.7, 0.9) },
  uBot: { value: new THREE.Vector3(0.7, 0.95, 0.9) },
  uSun: { value: new THREE.Vector3(1, 1, 1) },
  uRes: { value: new THREE.Vector2(1, 1) },
  uFadeY: { value: new THREE.Vector2(-2, -12) },
  // A second sky, spreading out from a point on the screen until it has replaced the first.
  uTop2: { value: new THREE.Vector3() },
  uBot2: { value: new THREE.Vector3() },
  uSun2: { value: new THREE.Vector3() },
  uBloom: { value: new THREE.Vector3(0, 0, 0) }, // where from, and how far it has got
};
const BLOOM_SOFT = 0.7, BLOOM_FULL = 2; // in screen heights

/** Raw sRGB triple, for shaders that write straight to the screen. */
export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

const skyTarget = { top: sky.uTop.value.clone(), bot: sky.uBot.value.clone(), sun: sky.uSun.value.clone() };
/** late: 0 to 1, how far this world has got towards its evening. */
export function setSky(biome, instant, late = 0) {
  const dusk = biome.dusk ?? biome.sky;
  skyTarget.top = rgb(biome.sky[0]).lerp(rgb(dusk[0]), late);
  skyTarget.bot = rgb(biome.sky[1]).lerp(rgb(dusk[1]), late);
  skyTarget.sun = rgb(biome.sun).lerp(rgb(dusk[2] ?? biome.sun), late);
  sky.uBloom.value.z = 0;
  if (instant) updateSky(99, 0);
}
/** The next world's sky opens out from a point on the screen (0 to 1 across and up). */
export function bloomSky(biome, x, y) {
  sky.uTop2.value.copy(rgb(biome.sky[0]));
  sky.uBot2.value.copy(rgb(biome.sky[1]));
  sky.uSun2.value.copy(rgb(biome.sun));
  sky.uBloom.value.set(x * sky.uRes.value.x, y * sky.uRes.value.y, 0.01);
}
export function updateSky(dt, groundY) {
  const bloom = sky.uBloom.value;
  if (bloom.z > 0) {
    bloom.z += dt * (0.5 + bloom.z * 1.9);
    if (bloom.z >= BLOOM_FULL) {
      bloom.z = 0;
      for (const [now, next, aim] of [['uTop', 'uTop2', 'top'], ['uBot', 'uBot2', 'bot'], ['uSun', 'uSun2', 'sun']]) { sky[now].value.copy(sky[next].value); skyTarget[aim].copy(sky[next].value); }
    }
  }
  const k = 1 - Math.exp(-dt * 1.6);
  sky.uTop.value.lerp(skyTarget.top, k);
  sky.uBot.value.lerp(skyTarget.bot, k);
  sky.uSun.value.lerp(skyTarget.sun, k);
  sky.uFadeY.value.set(groundY - 1.8, groundY - 11);
}
export function setResolution(w, h) {
  sky.uRes.value.set(w, h);
}

const SKY_GLSL = `
  uniform vec3 uTop; uniform vec3 uBot; uniform vec2 uRes; uniform vec2 uFadeY; uniform vec3 uTop2; uniform vec3 uBot2; uniform vec3 uBloom;
  float bloomAt(){ return uBloom.z <= 0.0 ? 0.0 : 1.0 - smoothstep(uBloom.z - ${BLOOM_SOFT.toFixed(2)}, uBloom.z, distance(gl_FragCoord.xy, uBloom.xy) / uRes.y); }
  vec3 skyAt(){ float h = smoothstep(0.0, 1.0, gl_FragCoord.y / uRes.y); return mix(mix(uBot, uTop, h), mix(uBot2, uTop2, h), bloomAt()); }`;

export function makeBackdrop() {
  const mat = new THREE.ShaderMaterial({
    uniforms: sky,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: `${SKY_GLSL} uniform vec3 uSun; uniform vec3 uSun2;
      void main(){
        vec3 c = skyAt(), sun = mix(uSun, uSun2, bloomAt());
        vec2 p = (gl_FragCoord.xy - vec2(uRes.x * 0.16, uRes.y * 0.80)) / uRes.y;
        float d = length(p);
        c = mix(c, sun, 0.85 * smoothstep(0.076, 0.073, d));
        c = mix(c, sun, 0.22 * smoothstep(0.125, 0.121, d));
        c = mix(c, sun, 0.12 * smoothstep(0.19, 0.185, d));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/** Makes a material dissolve into the sky as it gets lower. */
export function fading(mat) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, sky);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vWorldY;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vWorldY = (modelMatrix * wp).y;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vWorldY;\n${SKY_GLSL}`)
      .replace('#include <colorspace_fragment>', `#include <colorspace_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, skyAt(), smoothstep(uFadeY.x, uFadeY.y, vWorldY));`);
  };
  return mat;
}

/** A low-poly sea that rolls, and melts into the sky at the horizon. */
export function makeSea(scene) {
  const CELL = 2.6, N = 58;
  const time = { value: 0 }, eye = { value: new THREE.Vector2() }, depth = { value: 0 }; // 0: not there, 1: in full
  const mat = new THREE.MeshLambertMaterial({ color: '#1c9be0', emissive: '#0a5f9e', emissiveIntensity: 0.35, flatShading: true });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, sky, { uTime: time, uEye: eye, uDepth: depth });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vSea;')
      .replace('#include <begin_vertex>', `vec3 transformed = position;
        vec3 sea = (modelMatrix * vec4(position, 1.0)).xyz;
        float h = sin(sea.x * 0.42 + uTime * 1.3) * 0.26 + sin(sea.z * 0.55 - uTime * 1.05 + sea.x * 0.2) * 0.24 + sin((sea.x + sea.z) * 1.25 + uTime * 1.9) * 0.1;
        transformed.y += h; vSea = vec3(sea.x, h, sea.z);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vSea; uniform vec2 uEye; uniform float uDepth;\n${SKY_GLSL}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.95, 1.0), smoothstep(0.34, 0.56, vSea.y) * 0.75);')
      .replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\n gl_FragColor.rgb = mix(skyAt(), gl_FragColor.rgb, uDepth * (1.0 - smoothstep(30.0, 66.0, distance(vSea.xz, uEye))));');
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CELL * N, CELL * N, N, N).rotateX(-Math.PI / 2), mat);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.visible = false;
  scene.add(mesh);
  let on = false;
  return {
    get on() { return on; },
    show(yes, instant) { on = yes; if (instant) { depth.value = yes ? 1 : 0; mesh.visible = yes; } },
    /** It wells up out of the sky, and drains away into it. */
    update(dt, t, x, z, y) {
      depth.value += ((on ? 1 : 0) - depth.value) * (1 - Math.exp(-dt * 3));
      mesh.visible = on || depth.value > 0.02;
      if (!mesh.visible) return;
      y -= (1 - depth.value) * 5;
      time.value = t;
      eye.value.set(x, z);
      mesh.position.set(Math.round(x / CELL) * CELL, y, Math.round(z / CELL) * CELL); // whole cells, so waves don't swim
    },
  };
}

/** Stars all round, for the midnight world. */
export function makeStars(scene) {
  const n = 420, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) p.set([(Math.random() - 0.4) * 120, (Math.random() - 0.62) * 60, (Math.random() - 0.5) * 90], i * 3);
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff6cf', size: 0.2, transparent: true, opacity: 0 }));
  let on = false;
  pts.frustumCulled = false;
  pts.visible = false;
  scene.add(pts);
  return { show(yes, instant) { on = yes; if (instant) pts.material.opacity = yes ? 1 : 0; }, update(dt, x, y) { const m = pts.material; m.opacity += ((on ? 1 : 0) - m.opacity) * (1 - Math.exp(-dt * 2.5)); pts.visible = m.opacity > 0.02; pts.position.set(x * 0.94, y, 0); while (x - pts.position.x > 40) pts.position.x += 60; } };
}

export const paint = fading(new THREE.MeshLambertMaterial({ vertexColors: true }));
export const paintInstanced = fading(new THREE.MeshLambertMaterial());

export const SHAPES = {
  ball: new THREE.SphereGeometry(1, 18, 12),
  bead: new THREE.SphereGeometry(1, 12, 8), // a cheaper ball, for small things
  dome: new THREE.SphereGeometry(1, 16, 5, 0, Math.PI * 2, 0, Math.PI / 2),
  blob: new THREE.IcosahedronGeometry(1, 1),
  box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(1, 1, 14),
  spike: new THREE.ConeGeometry(1, 1, 6),
  tube: new THREE.CylinderGeometry(1, 1, 1, 10),
  oct: new THREE.CylinderGeometry(1, 1, 1, 8).rotateY(Math.PI / 8), // flat edge up
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const _n = new THREE.Matrix3();
const _c = new THREE.Color();
const cache = new Map();

function flatSource(name) {
  if (!cache.has(name)) {
    const g = SHAPES[name].index ? SHAPES[name].toNonIndexed() : SHAPES[name];
    cache.set(name, { pos: g.attributes.position.array, nor: g.attributes.normal.array });
  }
  return cache.get(name);
}

export class Builder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.at = [0, 0, 0]; // everything added is moved by this
  }

  /** at: [x,y,z], size: number or [x,y,z], turn: [rx,ry,rz] */
  add(shape, color, at, size, turn = [0, 0, 0]) {
    const src = flatSource(shape);
    if (typeof size === 'number') size = [size, size, size];
    _m.compose(_p.set(at[0] + this.at[0], at[1] + this.at[1], at[2] + this.at[2]), _q.setFromEuler(_e.set(...turn)), _s.set(...size));
    _n.getNormalMatrix(_m);
    _c.set(color);
    for (let i = 0; i < src.pos.length; i += 3) {
      _v.fromArray(src.pos, i).applyMatrix4(_m);
      this.pos.push(_v.x, _v.y, _v.z);
      _v.fromArray(src.nor, i).applyMatrix3(_n).normalize();
      this.nor.push(_v.x, _v.y, _v.z);
      this.col.push(_c.r, _c.g, _c.b);
    }
    return this;
  }

  tri(a, b, c, color) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    _c.set(color);
    for (const p of [a, b, c]) {
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(nx, ny, nz);
      this.col.push(_c.r, _c.g, _c.b);
    }
  }

  quad(a, b, c, d, color) {
    this.tri(a, b, c, color);
    this.tri(a, c, d, color);
  }

  mesh({ cast = true, receive = true, material = paint } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    const m = new THREE.Mesh(g, material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }
}
