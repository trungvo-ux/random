import * as THREE from 'three';
import { rng } from '../genome.js';
import { heightAt } from './terrain.js';
import { COMMON, SHADOW_V, SHADOW_F, OUT, material } from './glsl.js';

const WORD_MAX = 1700, HIGH = 620, LOW = 340;
function flowerGeometry(petals = 6) {
  const v = [], k = []; // position.x along, .y across (petal); kind.x part, kind.y angle
  const tri = (part, ang, ...p) => { for (const [a, b, c = 0] of p) { v.push(a, b, c); k.push(part, ang); } };
  for (let i = 0; i < petals; i++) { const a = i / petals * 6.2832, row = [0, .4, .78, 1];
    for (let j = 0; j < 3; j++) { const l = row[j], m = row[j + 1]; tri(1, a, [l, -1], [m, -1], [l, 1], [l, 1], [m, -1], [m, 1]); } }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832, b = (i + 1) / 6 * 6.2832; tri(2, 0, [Math.cos(a), Math.sin(a), 0], [Math.cos(b), Math.sin(b), 0], [Math.cos(b) * .6, Math.sin(b) * .6, .8], [Math.cos(a), Math.sin(a), 0], [Math.cos(b) * .6, Math.sin(b) * .6, .8], [Math.cos(a) * .6, Math.sin(a) * .6, .8], [Math.cos(a) * .6, Math.sin(a) * .6, .8], [Math.cos(b) * .6, Math.sin(b) * .6, .8], [0, 0, 1]); }
  for (let j = 0; j < 3; j++) tri(0, 0, [j / 3, -1], [j / 3, 1], [(j + 1) / 3, -1], [(j + 1) / 3, -1], [j / 3, 1], [(j + 1) / 3, 1]);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(k, 2)); return g;
}

export function createFlowers(U, scene, noise) {
  const mat = material(U, {
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
    #include <common>
    attribute vec2 aKind; attribute vec4 aPos, aF; attribute vec3 aTint; // aF: height, size, arrival (<0 = wild), delay
    uniform float uBloom, uWordShow; ${COMMON} ${SHADOW_V}
    varying vec3 vCol, vLit, vAmb; varying vec4 vHaze;
    float spring(float x) { float q = x - 1.; return 1. + 2.7 * q * q * q + 1.7 * q * q; }
    void main() {
      vec2 p = aPos.xz; float rnd = aPos.w, part = aKind.x, wild = step(aF.z, -.5);
      float show = mix(spring(clamp((uWordP - aF.z) / uWordSoft - .25, 0., 1.)), 1., wild);
      show *= mix(uWordShow, 1., wild);
      float raw = clamp(uBloom * 1.9 - aF.w * .9, 0., 1.), o = mix(max(spring(raw), .72), spring(raw), wild);
      vec4 fld = fieldAt(p); float press = clamp(fld.z, 0., 1.), gust = gustAt(p);
      float H = aF.x * (1. - .78 * press) * show;
      float fl = uFlutter * (1.7 + rnd) + rnd * 6.28;
      vec2 off = uWindDir * (.04 + uWind * (.1 + .62 * gust)) + vec2(sin(fl), cos(fl * .8)) * (.03 + uWind * .07) + fld.xy * 1.2 + vec2(cos(rnd * 40.), sin(rnd * 40.)) * .12;
      off *= min(1., 1.1 / (length(off) + .001)); float up = 1. / sqrt(1. + dot(off, off));
      vec3 base = vec3(p.x, aPos.y, p.y), head = base + vec3(off.x * up, up, off.y * up) * H, wpos, n;
      vec3 Y = normalize(vec3(off.x * .8 + cos(rnd * 21.) * .22, 1., off.y * .8 + .42)), X = normalize(cross(vec3(0., 0., 1.), Y)), Z = cross(X, Y);
      float s = aF.y * show * (.86 + .14 * o); vec3 col; float ao = 1.;
      if (part > 1.5) { n = normalize(position.x * X + position.y * Z + (position.z + .4) * Y); wpos = head + (position.x * X + position.y * Z) * s * .27 + Y * (position.z * .2 + .03) * s; col = mix(vec3(1., .62, .08), vec3(1., .8, .2), position.z); }
      else if (part > .5) {
        float l = position.x, th = mix(.1, 1.22, o) + (l - .4) * mix(-.35, .55, o) + sin(aKind.y * 3. + rnd * 9.) * .1 * o, a = aKind.y + rnd * 6.28;
        vec3 R = cos(a) * X + sin(a) * Z, T = -sin(a) * X + cos(a) * Z;
        float w = sin(3.1416 * (.1 + .78 * pow(l, .8))) * mix(.3, .5, o);
        wpos = head + (R * (sin(th) * l + .06) + Y * cos(th) * l + T * position.y * w) * s;
        n = normalize(Y * sin(th) - R * cos(th) * .7 + Y * .5); ao = mix(.72, 1.06, l); col = mix(aTint * vec3(.9, .82, .86), aTint, smoothstep(.1, .6, l)); col = mix(col, vec3(1., .16, .34), uSnow * (1. - wild) * .75); // on snow the word goes hot pink
      } else { float t = position.x; vec3 view = normalize(cameraPosition - base), c = normalize(vec3(view.z, 0., -view.x)); wpos = base + vec3(off.x * up * t * t, up * t, off.y * up * t * t) * H + c * position.y * .014; n = vec3(0., 1., 0.); col = vec3(.12, .3, .1); ao = .4 + .6 * t; }
      col = mix(col, uSnowCol, uSnow * wild * step(.5, part) * .45 * max(n.y, 0.));
      vec3 v = normalize(cameraPosition - wpos); float dif = abs(dot(n, uSunDir)) * .75 + .25 * max(dot(-v, uSunDir), 0.) + .34;
      vCol = col * ao; vAmb = uAmb * (1.18 - .3 * uWet) + uWordGlow * (1. - wild) * 1.15 * step(.5, part) + uNight * .1 * wild;
      vLit = uSunCol * dif * cloudShade(p); vHaze = hazeAt(wpos); castCoords(wpos + vec3(0., .1, 0.));
      gl_Position = projectionMatrix * viewMatrix * vec4(wpos, 1.);
    }`,
    fragmentShader: /* glsl */`
    #include <common>
    ${SHADOW_F}
    varying vec3 vCol, vLit, vAmb; varying vec4 vHaze;
    void main() { vec3 c = vCol * (vAmb + vLit * getShadowMask()); gl_FragColor = vec4(mix(c, vHaze.rgb, vHaze.a), 1.); ${OUT} }`,
  });
  const build = max => { const g = flowerGeometry(), a = { pos: new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), f: new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), tint: new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3) };
    g.setAttribute('aPos', a.pos); g.setAttribute('aF', a.f); g.setAttribute('aTint', a.tint); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return { g, a, m }; };

  // Wild ones grow in drifts of one kind, thinning toward the middle where the animals walk.
  const wild = build(HIGH), r = rng(23), kinds = ['#ffffff', '#ffdf6b', '#ff9a7a', '#bdb8ff', '#ffd0e2'].map(c => new THREE.Color(c)), perches = [];
  for (let i = 0; i < HIGH; i++) {
    let x, z, d, n; do { x = (r() * 2 - 1) * 15; z = (r() * 2 - 1) * 15; d = Math.hypot(x, z); n = noise.sample(x * .06 + .2, z * .06, 1); } while (d > 14.8 || r() > (n > .56 ? 1 : .07) * (.12 + (d / 11) ** 2));
    const k = r() < .1 ? (r() * 5) | 0 : (noise.sample(x * .03 + .5, z * .03 + .1, 2) * 11 + 1 | 0) % 5, h = .48 + r() * .26, s = (k === 0 ? .15 : .13) * (.8 + r() * .5), y = heightAt(x, z);
    wild.a.pos.setXYZW(i, x, y, z, r()); wild.a.f.setXYZW(i, h, s, -1, Math.min(1, d / 15 * .7 + r() * .3)); wild.a.tint.setXYZ(i, kinds[k].r, kinds[k].g, kinds[k].b);
    if (d < 11 && z < 6 && i % 3 === 0) perches.push(x, y + h * .96, z);
  }
  const word = build(WORD_MAX);
  return {
    perches, setQuality(q) { wild.g.instanceCount = q ? HIGH : LOW; },
    setWord(list, colors, scale = 1) {
      if (!list.length) return; // cleared: the old flowers shrink away through uWordShow
      const n = Math.min(WORD_MAX, list.length / 3), w = rng(list.length + 1);
      for (let i = 0; i < n; i++) { const x = list[i * 3], z = list[i * 3 + 1], c = colors[w() < .16 ? 1 : 0], v = .9 + w() * .2;
        word.a.pos.setXYZW(i, x, heightAt(x, z), z, w()); word.a.f.setXYZW(i, .56 + w() * .16, (.13 + w() * .045) * scale, list[i * 3 + 2], w()); word.a.tint.setXYZ(i, c.r * v, c.g * v, c.b * v); }
      word.g.instanceCount = n; for (const k in word.a) word.a[k].needsUpdate = true; word.m.visible = n > 0;
    },
  };
}
