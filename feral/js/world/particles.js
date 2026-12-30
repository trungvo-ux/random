import * as THREE from 'three';
import { heightAt } from './terrain.js';
import { COMMON, OUT, unlit } from './glsl.js';

const MAX = 360, KINDS = { // shape id, count, life, size, colours, speed out, speed up, gravity, drag, spin
  dust: { id: 0, n: 9, life: .75, size: .26, col: ['#e9e0bf', '#d3dba4'], out: 1.7, up: .9, g: -.6, drag: 3.2, spin: 1 },
  heart: { id: 1, n: 6, life: 1.5, size: .17, col: ['#ff4d6d', '#ff86a5'], out: .8, up: 2.1, g: -.5, drag: 1.7, spin: 0 },
  spark: { id: 2, n: 12, life: .7, size: .17, col: ['#fff6b8', '#ffd23f', '#ffffff'], out: 3.4, up: 2.7, g: 5, drag: 2, spin: 5 },
  crumb: { id: 3, n: 12, life: 1.7, size: .075, col: ['#f2c14e', '#d98e32', '#fbe3a1'], out: 1.8, up: 3.3, g: 11, drag: .3, spin: 9, solid: 1 },
  shell: { id: 4, n: 14, life: 1.9, size: .14, col: ['#fff7e8', '#f3e3cd', '#ffd9c7'], out: 2.7, up: 4, g: 12, drag: .3, spin: 11, solid: 1 },
  splash: { id: 5, n: 12, life: .65, size: .1, col: ['#dff6ff', '#a9e2ff'], out: 1.9, up: 3.2, g: 11, drag: .4, spin: 0 },
};
export function createParticles(U, scene) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  const A = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  for (const x of [A, B, C]) x.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPos', A); g.setAttribute('aCol', B); g.setAttribute('aInfo', C); g.instanceCount = 0;
  const m = new THREE.Mesh(g, unlit(U, { transparent: true, depthWrite: false,
    vertexShader: `#include <common>\nattribute vec4 aPos, aCol, aInfo; varying vec2 vUv; varying vec4 vC; varying float vK; ${COMMON}
    void main() { float a = aInfo.y, c = cos(a), s = sin(a); vec2 q = position.xy * vec2(1., aInfo.z); q = mat2(c, s, -s, c) * q; vUv = position.xy; vC = aCol; vK = aInfo.x; vC.rgb *= vK > .5 && vK < 2.5 ? vec3(1.) : uAmb * 1.05 + uSunCol * .62;
      vec4 p = viewMatrix * vec4(aPos.xyz, 1.); p.xy += q * aPos.w; p.z += .12; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `#include <common>\nvarying vec2 vUv; varying vec4 vC; varying float vK; ${COMMON}
    void main() { vec2 p = vUv; float a, l = 1.;
      if (vK < .5) { float d = length(p); a = smoothstep(1., .35, d) * .8; l = 1. + p.y * .12; }
      else if (vK < 1.5) { p *= 1.15; p.y += .12; p.y -= sqrt(abs(p.x)) * .52; float d = length(p * vec2(1.02, 1.18)); a = smoothstep(.88, .8, d); l = 1. + .55 * smoothstep(.3, .1, length(vUv - vec2(-.34, .36))); }
      else if (vK < 2.5) { p = abs(p); a = smoothstep(.62, .5, pow(p.x, .5) + pow(p.y, .5) - .32) ; l = 1.25; }
      else if (vK < 3.5) { p = abs(p); a = smoothstep(1., .86, pow(pow(p.x, 3.) + pow(p.y, 3.), .333)); l = .82 + .36 * step(0., vUv.y + vUv.x * .4); }
      else if (vK < 4.5) { float d = length(p - vec2(0., -.25)); a = smoothstep(1., .94, d) * smoothstep(.0, .06, p.y + .25 - .22 * abs(fract(p.x * 2.2) - .5) * 2.); l = .86 + .3 * d; }
      else { p.y = p.y * .8 + .15; float w = .55 * sqrt(max(0., 1. - (p.y + .3) * (p.y + .3))) * (p.y > 0. ? 1. - p.y * .75 : 1.); a = smoothstep(.02, -.08, abs(p.x) - w); l = 1. + .4 * smoothstep(.2, .1, length(vUv - vec2(-.15, -.2))); }
      if (a * vC.a < .01) discard; gl_FragColor = vec4(vC.rgb * l, a * vC.a); ${OUT} }` }));
  m.frustumCulled = false; m.renderOrder = 8; m.visible = false; scene.add(m);
  const F = 14, d = new Float32Array(MAX * F), c = new THREE.Color(), list = Object.values(KINDS); let n = 0, next = 0; // x y z vx vy vz age life size rot spin kind rgb packed in d
  const cols = new Float32Array(MAX * 3);
  return {
    burst(kind, pos, o = {}) {
      const k = KINDS[kind] || KINDS.dust, count = o.count ?? k.n, sc = o.scale ?? 1, spread = o.spread ?? 1, up = o.up ?? 1, palette = o.color != null ? null : k.col; if (o.color != null) c.set(o.color);
      for (let i = 0; i < count; i++) {
        const at = n < MAX ? n++ : (next = (next + 1) % MAX), j = at * F, a = i / count * 6.283 + Math.random() * .8, s = (.45 + Math.random() * .75) * k.out * spread, r0 = kind === 'dust' ? .22 * sc : .06;
        d[j] = pos.x + Math.cos(a) * r0; d[j + 1] = pos.y + .05; d[j + 2] = pos.z + Math.sin(a) * r0; d[j + 3] = Math.cos(a) * s; d[j + 4] = k.up * up * (.55 + Math.random() * .7); d[j + 5] = Math.sin(a) * s;
        d[j + 6] = kind === 'heart' ? -i * .09 : 0; d[j + 7] = (o.life ?? k.life) * (.75 + Math.random() * .5); d[j + 8] = k.size * sc * (.7 + Math.random() * .6); d[j + 9] = k.spin ? Math.random() * 6.28 : (Math.random() - .5) * .5; d[j + 10] = (Math.random() - .5) * 2 * k.spin; d[j + 11] = k.id;
        if (palette) c.set(palette[i % palette.length]); const v = .92 + Math.random() * .16; cols[at * 3] = c.r * v; cols[at * 3 + 1] = c.g * v; cols[at * 3 + 2] = c.b * v;
      }
    },
    update(dt) {
      for (let i = 0; i < n; i++) { let j = i * F;
        if ((d[j + 6] += dt) >= d[j + 7]) { n--; d.copyWithin(j, n * F, n * F + F); cols.copyWithin(i * 3, n * 3, n * 3 + 3); i--; continue; }
        const k = list[d[j + 11]], age = d[j + 6], q = age / d[j + 7]; if (age < 0) { A.setXYZW(i, 0, -99, 0, 0); continue; }
        const e = Math.exp(-k.drag * dt); d[j + 3] *= e; d[j + 5] *= e; d[j + 4] = d[j + 4] * e - k.g * dt; d[j] += d[j + 3] * dt; d[j + 1] += d[j + 4] * dt; d[j + 2] += d[j + 5] * dt; d[j + 9] += d[j + 10] * dt;
        if (k.solid || k.id === 5) { const y = heightAt(d[j], d[j + 2]) + .16; if (d[j + 1] < y && d[j + 4] < 0) { d[j + 1] = y; if (k.id === 5) d[j + 6] = d[j + 7]; else { d[j + 4] *= -.42; d[j + 3] *= .55; d[j + 5] *= .55; d[j + 10] *= .5; } } }
        const pop = Math.min(1, age * 14), grow = k.id === 0 ? .55 + 1.1 * Math.sqrt(q) : k.id === 1 ? pop * (1 + .25 * Math.sin(Math.min(1, age * 5) * 3.14)) : k.id === 2 ? 1 - q : 1;
        A.setXYZW(i, d[j] + (k.id === 1 ? Math.sin(age * 5 + i) * .09 : 0), d[j + 1], d[j + 2], d[j + 8] * grow); B.setXYZW(i, cols[i * 3], cols[i * 3 + 1], cols[i * 3 + 2], (k.id === 0 ? .75 : 1) * Math.min(1, (1 - q) * (k.id === 0 ? 1.3 : 4)));
        const flat = k.solid ? .55 + .45 * Math.abs(Math.cos(age * d[j + 10] * .7)) : k.id === 5 ? 1.3 : 1; C.setXYZW(i, k.id, d[j + 9], flat, 0);
      }
      g.instanceCount = n; m.visible = n > 0; if (n) A.needsUpdate = B.needsUpdate = C.needsUpdate = true;
    },
  };
}
