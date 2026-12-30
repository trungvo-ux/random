import * as THREE from 'three';
import { COMMON, OUT, unlit } from './glsl.js';
const HASH = `vec3 hash3(float n) { return fract(sin(vec3(n, n + 7.13, n + 13.7) * vec3(12.9898, 78.233, 39.425)) * vec3(43758.5453, 22578.1459, 19642.349)); }`;
const quads = (n, extra) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('aId', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i + 1), 1)); g.instanceCount = n; return g; };

export function createWeather(U, scene) {
  const RAIN = 1500, HITS = 520, SNOW = 1500, MOTES = 110, items = [];
  const add = (n, amount, vertexShader, fragmentShader, blending = THREE.NormalBlending) => {
    const g = quads(n), m = new THREE.Mesh(g, unlit(U, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending, uniforms: { uAmount: { value: 0 } }, vertexShader: `#include <common>\nattribute float aId; uniform float uAmount, uFall; varying vec2 vUv; varying float vA; ${COMMON} ${HASH} ${vertexShader}`, fragmentShader: `#include <common>\nvarying vec2 vUv; varying float vA; ${COMMON} ${fragmentShader}` }));
    m.frustumCulled = false; m.renderOrder = 5; scene.add(m); items.push({ g, m, n, amount }); return m;
  };
  // Rain: long thin streaks in a slab around the meadow, leaning with the wind.
  add(RAIN, w => w.rain, `
    void main() { vec3 h = hash3(aId); float q = fract(uFall * (1.05 + h.x * .35) + h.y); vec3 dir = normalize(vec3(uWindDir.x * (.08 + uWind * .5), -1., uWindDir.y * (.08 + uWind * .5)));
      vec3 e = vec3((h.x * 2. - 1.) * 15., 0., (h.z * 2. - 1.) * 15. ); vec3 p = e - dir * (1. - q) * 13.; vec3 v = normalize(cameraPosition - p), s = normalize(cross(dir, v));
      p += s * position.x * .012 + dir * position.y * (.3 + .3 * h.y); vUv = position.xy; vA = uAmount * smoothstep(0., .15, q) * smoothstep(1.02, .97, q) * step(h.x, uAmount + .05); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    `void main() { gl_FragColor = vec4(mix(uAmb * 1.5 + .12, vec3(1.), .35), vA * .5 * (1. - vUv.y * vUv.y) * (.7 + .3 * vUv.y)); ${OUT} }`);
  // Splashes: each quad picks a new spot every cycle. Even ids are a ring, odd ids a little crown.
  add(HITS, w => w.rain, `
    varying float vK, vT;
    void main() { float n = uFall * (1.7 + .6 * fract(aId * .37)) + fract(aId * .713); vT = fract(n); vec3 h = hash3(aId + floor(n) * 17.); vK = mod(aId, 2.);
      vec2 c = (h.xy * 2. - 1.) * 12.5; vec3 p = vec3(c.x, landHeight(c) + .34, c.y); float s = (.04 + .11 * sqrt(vT)) * (.7 + .6 * h.z);
      if (vK < .5) p += vec3(position.x, 0., position.y) * s; else { vec3 v = normalize(cameraPosition - p), r = normalize(vec3(v.z, 0., -v.x)); p += r * position.x * .15 + vec3(0., 1., 0.) * (position.y + 1.) * .15; }
      vUv = position.xy; vA = uAmount * step(h.z, uAmount + .05) * (1. - vT) * (vK < .5 ? .55 : 1.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    `varying float vK, vT; void main() { float a; if (vK < .5) { float d = length(vUv); a = smoothstep(.62, .82, d) * smoothstep(1., .86, d); } else { vec2 q = vec2(abs(vUv.x), vUv.y); a = 0.; for (int i = 0; i < 3; i++) { float k = float(i) * .42; vec2 c = vec2(k * (.5 + vT), -1. + (3.4 - k * 1.6) * vT * (1.5 - vT * 1.35)); a = max(a, smoothstep(.13, .07, length(q - c))); } }
      gl_FragColor = vec4(mix(uAmb * 1.7 + .2, vec3(1.), .4), a * vA * .8); ${OUT} }`);
  // Snow: soft flakes that wander on the way down.
  add(SNOW, w => w.snow, `
    void main() { vec3 h = hash3(aId); float q = fract(uFall * (.075 + h.x * .05) + h.y), y = (1. - q) * 11.; vec2 c = (h.xz * 2. - 1.) * 16.; c += uWindDir * (q - .5) * (1.5 + uWind * 9.) + vec2(sin(q * 21. + aId), cos(q * 17. + aId * 1.7)) * .35;
      vec3 p = vec3(c.x, landHeight(c) + .25 + y, c.y), v = normalize(cameraPosition - p), r = normalize(vec3(v.z, 0., -v.x)), u = cross(v, r); p += (r * position.x + u * position.y) * (.035 + .06 * h.z * h.z);
      vUv = position.xy; vA = step(h.y, uAmount + .02) * smoothstep(0., .1, q) * smoothstep(1., .96, q); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    `void main() { gl_FragColor = vec4(mix(vec3(1.), uAmb * 1.8, uNight * .8), vA * smoothstep(1., .25, length(vUv)) * .95); ${OUT} }`);
  // Motes: pollen in the sun by day, fireflies by night.
  const motes = add(MOTES, w => 1 - w.rain * .85, `
    varying float vG; uniform float uDrift;
    void main() { vec3 h = hash3(aId), k = hash3(aId + 300.); vec2 c = (h.xy * 2. - 1.) * vec2(12., 10.) + vec2(0., -1.5); float t = uDrift * (.35 + k.x * .4) + k.y * 60.;
      c += vec2(sin(t * .9 + h.x * 9.) + .5 * sin(t * 2.3), cos(t * .7 + h.y * 9.) + .5 * cos(t * 1.9)) * (.7 + k.z); vec3 p = vec3(c.x, landHeight(c) + .55 + h.z * mix(3.4, 1.7, uNight) + .25 * sin(t * 1.7), c.y);
      float blink = smoothstep(-.35, .55, sin(t * 2.1 + k.x * 40.)); vG = uNight; vec3 v = normalize(cameraPosition - p), r = normalize(vec3(v.z, 0., -v.x)), u = cross(v, r); p += (r * position.x + u * position.y) * mix(.032, .3, uNight) * (.7 + .6 * k.z);
      vUv = position.xy; vA = uAmount * mix(.55 * step(h.x, .5), blink, uNight) * (1. - uSnow * .8 * (1. - uNight)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    `varying float vG; void main() { float d = length(vUv), core = smoothstep(.2, .1, d), halo = pow(max(1. - d, 0.), 2.6); vec3 day = vec3(1., .95, .75), nite = mix(vec3(.62, 1., .3), vec3(1., 1., .75), core) ; float a = mix(smoothstep(1., .2, d), core + halo * .55, vG) * vA; gl_FragColor = vec4(mix(day, nite, vG), a); ${OUT} }`, THREE.AdditiveBlending);
  return { motes, update(w) { for (const i of items) { const a = i.amount(w); i.m.visible = a > .01; i.m.material.uniforms.uAmount.value = a; } }, setQuality(q) { for (const i of items) i.g.instanceCount = q ? i.n : Math.floor(i.n * .55); } };
}
