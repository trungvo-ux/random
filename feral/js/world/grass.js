import * as THREE from 'three';
import { rng } from '../genome.js';
import { heightAt } from './terrain.js';
import { COMMON, SHADOW_V, SHADOW_F, OUT, material } from './glsl.js';

const HIGH = 60000, LOW = 16000, RIM = 17.6;
// Colour of the meadow at a point, h = 0 root .. 1 tip. Shared by the blades and the ground beneath so no seams show.
const ALBEDO = /* glsl */`
uniform vec3 uGRoot, uGMid, uGTip, uGCool, uGDry;
vec3 meadow(vec2 p, float h, float rnd) {
  float big = texture2D(uNoise, p * .021 + .37).b, mid = texture2D(uNoise, p * .06).g;
  vec3 tip = mix(uGTip, uGCool, smoothstep(.45, .8, big) * .75), m = mix(uGMid, uGCool * .62, smoothstep(.4, .85, big) * .5);
  tip = mix(tip, uGDry, smoothstep(.6, .92, mid) * .55 + step(.93, rnd) * .5);
  return h < .5 ? mix(uGRoot, m, h * 2.) : mix(m, tip, h * 2. - 1.);
}`;

export function createGrass(U, scene) {
  const r = rng(5), pos = new Float32Array(HIGH * 4), sh = new Float32Array(HIGH * 4);
  for (let i = 0; i < HIGH; i++) { // any prefix of the list is an even spread, so quality is just a count
    let x, z, d; do { x = (r() * 2 - 1) * RIM; z = (r() * 2 - 1) * RIM; d = Math.hypot(x, z); } while (d > RIM || (d > 13 && r() < (d - 13) / 7) || (z > 9.5 && r() < .45));
    const a = r() * 6.283; pos.set([x, heightAt(x, z), z, r()], i * 4); sh.set([Math.cos(a), Math.sin(a), .34 + r() * r() * .3, r()], i * 4);
  }
  const g = new THREE.InstancedBufferGeometry(), S = 4, v = [], idx = [];
  for (let i = 0; i < S; i++) v.push(-1, i / S, 0, 1, i / S, 0); v.push(0, 1, 0);
  for (let i = 0; i < S - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } idx.push(S * 2 - 2, S * 2 - 1, S * 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx);
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 4)); g.setAttribute('aShape', new THREE.InstancedBufferAttribute(sh, 4));
  const uThick = { value: 1 };
  const mat = material(U, {
    side: THREE.DoubleSide, uniforms: { uThick },
    vertexShader: /* glsl */`
    #include <common>
    attribute vec4 aPos, aShape; uniform float uThick;
    ${COMMON} ${SHADOW_V} ${ALBEDO}
    varying vec3 vCol, vLit, vDark; varying vec4 vHaze; varying float vH;
    void main() {
      vec2 p = aPos.xz; float t = position.y, rnd = aPos.w;
      float gust = gustAt(p), word = wordAt(p); vec4 fld = fieldAt(p); float press = clamp(fld.z, 0., 1.);
      float patchy = texture2D(uNoise, p * .045 + .7).b;
      float H = aShape.z * (.74 + .62 * patchy) * (1. + .5 * word) * (1. - .74 * press) * smoothstep(18.5, 14.5, length(p)) * (uThick > 1.2 ? 1.12 : 1.);
      vec2 dir = aShape.xy;
      vec2 off = dir * (.16 + .26 * aShape.w);
      off += uWindDir * (.05 + uWind * (.16 + 1.05 * gust)) * (1. - .7 * press);
      float fl = uFlutter * (2.6 + rnd * 1.8) + rnd * 6.28 + dot(p, uWindDir) * -1.6;
      off += (uWindDir * sin(fl) + vec2(-uWindDir.y, uWindDir.x) * cos(fl * .77)) * (.035 + uWind * (.06 + .16 * gust));
      off += fld.xy * 1.5;
      float m = length(off); off *= min(1., 1.25 / (m + .001)); m = min(m, 1.25);
      float up = 1. / sqrt(1. + m * m * 1.1);
      vec3 root = vec3(p.x, aPos.y - .03, p.y);
      vec3 w = root + vec3(off.x * t * t, up * t * (1.12 - .12 * t), off.y * t * t) * H * vec3(up, 1., up);
      vec3 view = normalize(cameraPosition - root); vec3 camR = normalize(vec3(view.z, 0., -view.x));
      vec3 side = normalize(mix(vec3(-dir.y, 0., dir.x), camR * (dot(vec2(-dir.y, dir.x), camR.xz) < 0. ? -1. : 1.), .6));
      float wid = (.027 + .02 * aShape.w) * uThick * (1. - pow(t, 2.2) * .85) * (1. + .35 * word);
      w += side * position.x * wid;
      // light: mostly the slope of the land, leaning toward the blade's own bend so gusts catch the sun
      vec3 n = normalize(vec3(-off.x * .45, 1., -off.y * .45) + side * position.x * .35);
      float dif = max(dot(n, uSunDir), 0.), back = pow(max(dot(-view, uSunDir), 0.), 3.) * t;
      float ao = mix(.34, 1., smoothstep(0., .8, t)) * (1. - .55 * fld.w * (1. - .4 * t));
      float cs = cloudShade(p);
      vec3 c = meadow(p, clamp(t * (.8 + .35 * patchy) + gust * uWind * .12 * t, 0., 1.), rnd);
      c *= .9 + .2 * rnd; c *= mix(vec3(1.), vec3(.55, .82, .74), uWet * .75);
      float sheen = gust * uWind * t * t;
      c = mix(c, uGTip * 1.18, sheen * .42);
      c = mix(c, uWordCol * (.62 + .5 * t), clamp(word, 0., 1.) * smoothstep(.12, .5, t) * .92);
      float sn = uSnow * smoothstep(1.02 - uSnow * .95, 1.25 - uSnow * .72, t + (rnd - .5) * .22 + patchy * .12) * (1. - press * .7) * (1. - .85 * clamp(word, 0., 1.));
      c = mix(c, uSnowCol, sn);
      vec3 amb = mix(uBounce, uAmb, .35 + .65 * t);
      vDark = amb * ao; vLit = uSunCol * cs * (dif * .92 + back * .9 + sheen * .16) * mix(.45, 1., t) * (1. - .3 * fld.w) + uWordGlow * clamp(word, 0., 1.) * t;
      vCol = c; vH = t; vHaze = hazeAt(w);
      castCoords(root + vec3(0., .16 + H * .35, 0.));
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
    }`,
    fragmentShader: /* glsl */`
    #include <common>
    ${SHADOW_F}
    varying vec3 vCol, vLit, vDark; varying vec4 vHaze; varying float vH;
    void main() {
      vec3 c = vCol * (vDark + vLit * getShadowMask());
      gl_FragColor = vec4(mix(c, vHaze.rgb, vHaze.a), 1.); ${OUT}
    }`,
  });
  const blades = new THREE.Mesh(g, mat); blades.frustumCulled = false; blades.receiveShadow = true; scene.add(blades);

  // The ground: same albedo seen between the blades, falling away past the rim into the mist.
  const RINGS = 72, SEG = 128, gp = [], gi = [];
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SEG; j++) { const rad = i / RINGS * 27, a = j / SEG * Math.PI * 2, x = Math.cos(a) * rad, z = Math.sin(a) * rad; gp.push(x, heightAt(x, z), z); }
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) { const a = i * SEG + j, b = i * SEG + (j + 1) % SEG, c = a + SEG, d = b + SEG; gi.push(a, b, c, b, d, c); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setIndex(gi); gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, material(U, {
    vertexShader: /* glsl */`
    #include <common>
    ${COMMON} ${SHADOW_V}
    varying vec3 vP, vN; varying vec4 vHaze;
    void main() { vP = position; vN = normal; vHaze = hazeAt(position); castCoords(position + vec3(0., .05, 0.)); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */`
    #include <common>
    ${SHADOW_F} ${COMMON} ${ALBEDO}
    varying vec3 vP, vN; varying vec4 vHaze;
    void main() {
      vec2 p = vP.xz; float s = speckle(p * 2.3), s2 = speckle(p * .9 + .3), word = clamp(wordAt(p), 0., 1.); vec4 fld = fieldAt(p); float gust = gustAt(p) * uWind;
      vec3 c = meadow(p, .22 + .34 * s * s2 + .1 * gust, 0.) * mix(vec3(1.), vec3(.6, .72, .72), uWet * .7);
      c = mix(c, uWordCol * .5, word * .55);
      c = mix(c, uSnowCol, uSnow * smoothstep(.75 - uSnow * .7, .95 - uSnow * .45, s2 * .6 + s * .4) * .85 * (1. - word * .7));
      float l = max(dot(normalize(vN), uSunDir), 0.) * cloudShade(p) * getShadowMask();
      c *= (uAmb * .62 + uSunCol * l * .72) * (1. - .5 * fld.w);
      gl_FragColor = vec4(mix(c, vHaze.rgb, vHaze.a), 1.); ${OUT}
    }`,
  }));
  ground.receiveShadow = true; ground.name = 'land'; scene.add(ground);
  return { ground, blades, setQuality(q) { g.instanceCount = q ? HIGH : LOW; uThick.value = q ? 1 : 1.75; } };
}
