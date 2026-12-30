import * as THREE from 'three';
import { TERRAIN_GLSL } from './terrain.js';
import { FIELD_SIZE } from './field.js';
import { WORD_SX, WORD_SZ, WORD_Z } from './word.js';
const f = n => Number.isInteger(n) ? n + '.' : String(n);

export const SKY = /* glsl */`
uniform vec3 uHaze, uSkyMid, uSkyTop, uGlowCol; uniform vec4 uGlow; // glow: azimuth, elevation, tightness, disc
vec3 skyBase(vec3 d) {
  float e = asin(clamp(d.y, -1., 1.)), az = atan(d.x, -d.z);
  vec3 c = mix(uHaze, uSkyMid, smoothstep(-.43, -.27, e));
  c = mix(c, uSkyTop, smoothstep(-.31, .5, e));
  vec2 q = vec2(az - uGlow.x, (e - uGlow.y) * 1.35);
  return c + uGlowCol * (exp(-dot(q, q) * uGlow.z) + .35 * exp(-dot(q, q) * uGlow.z * .14));
}`;

// Shared by everything that stands on the land: wind, the pressed-grass field, the word, light, haze.
export const COMMON = /* glsl */`
uniform sampler2D uNoise, uField, uWord;
uniform vec2 uWindDir, uPrev; // prev: x = progress it had reached, y = how much of it is left
uniform float uWindPhase, uFlutter, uWind, uWordP, uWordSoft, uSnow, uWet, uCamDist, uNight, uCloud, uCloudAmt;
uniform vec3 uSunDir, uSunCol, uAmb, uBounce, uSnowCol, uWordCol, uWordGlow;
${TERRAIN_GLSL}
${SKY}
// Long fronts that roll along the wind. This one function drives the bend and the sheen, so you can see the gust coming.
float gustAt(vec2 p) {
  vec2 w = vec2(dot(p, uWindDir), dot(p, vec2(-uWindDir.y, uWindDir.x)));
  float a = texture2D(uNoise, vec2(w.x * .034 - uWindPhase, w.y * .017 + 3.1)).r, b = texture2D(uNoise, vec2(w.x * .085 - uWindPhase * 1.7, w.y * .05)).g;
  return smoothstep(.42, .8, a * .78 + b * .3);
}
vec4 fieldAt(vec2 p) { vec4 t = texture2D(uField, p / ${f(FIELD_SIZE)} + .5); return vec4((t.xyz * 255. - 128.) / 127., t.w); }
float wordAt(vec2 p) {
  vec2 uv = vec2(p.x / ${f(WORD_SX)}, (p.y - ${f(WORD_Z)}) / ${f(WORD_SZ)}) + .5; if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return 0.;
  vec4 t = texture2D(uWord, uv);
  float k = clamp((uWordP - t.g) / uWordSoft, 0., 1.), q = k - 1., grow = 1. + 2.4 * q * q * q + 1.4 * q * q;
  return max(smoothstep(.44, .58, t.r) * grow, smoothstep(.44, .58, t.b) * step(t.a, uPrev.x) * uPrev.y);
}
float cloudShade(vec2 p) { return 1. - uCloudAmt * smoothstep(.5, .72, texture2D(uNoise, p * .013 + vec2(-uCloud, uCloud * .3)).r); }
float speckle(vec2 p) { return texture2D(uNoise, p * .11).a; }
vec4 hazeAt(vec3 p) {
  vec3 d = p - cameraPosition; float l = length(d), rim = smoothstep(12.5, 20.5, length(p.xz)), far = clamp((l - uCamDist) / 34., 0., 1.);
  return vec4(skyBase(d / l), 1. - (1. - rim * .96) * (1. - far * .55) * (1. - uWet * .03));
}`;

export const SHADOW_V = /* glsl */`
#include <shadowmap_pars_vertex>
void castCoords(vec3 p) {
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  vDirectionalShadowCoord[0] = directionalShadowMatrix[0] * vec4(p, 1.);
  #endif
}`;
export const SHADOW_F = /* glsl */`
#include <packing>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>`;
export const OUT = /* glsl */`
#include <tonemapping_fragment>
#include <colorspace_fragment>`;

// A lit material: shares the world uniforms by reference and gets its own copy of three's light uniforms.
export const material = (U, o) => new THREE.ShaderMaterial({ lights: true, ...o, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...U, ...o.uniforms } });
export const unlit = (U, o) => new THREE.ShaderMaterial({ ...o, uniforms: { ...U, ...o.uniforms } });

// Merge plain attribute buffers (all non-indexed, same attribute set).
export function merge(list) {
  const out = new THREE.BufferGeometry();
  for (const k of Object.keys(list[0].attributes)) {
    const n = list[0].attributes[k].itemSize, arr = new Float32Array(list.reduce((s, g) => s + g.attributes[k].array.length, 0)); let at = 0;
    for (const g of list) { arr.set(g.attributes[k].array, at); at += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(arr, n));
  }
  return out;
}
