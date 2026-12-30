import * as THREE from 'three';
import { rng } from '../genome.js';
import { COMMON, OUT, unlit } from './glsl.js';

export function createSky(U, scene) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), unlit(U, {
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
    #include <common>
    ${COMMON}
    uniform vec3 uCloudCol, uCloudDark; uniform float uCover, uStars; varying vec3 vD;
    float puff(vec2 q) { return texture2D(uNoise, q).r * .62 + texture2D(uNoise, q * 2.7 + .4).g * .26 + texture2D(uNoise, q * 6. + .1).a * .12; }
    void main() {
      vec3 d = normalize(vD), c = skyBase(d); float e = asin(d.y), az = atan(d.x, -d.z);
      vec2 q = vec2(az - uGlow.x, e - uGlow.y); float r = length(q);
      // stars, then the disc, then clouds in front of both
      vec2 g = vec2(az, e) * 95., id = floor(g), o = fract(g) - .5; float h = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5);
      c += vec3(.8, .92, 1.) * uStars * step(.93, h) * smoothstep(.16, .02, length(o - (vec2(fract(h * 91.), fract(h * 57.)) - .5) * .6)) * (.55 + .45 * sin(uFlutter * 2. + h * 400.)) * smoothstep(-.36, -.25, e);
      float disc = 1. - smoothstep(mix(.024, .0285, uNight), mix(.034, .0305, uNight), r * 1.12), crater = texture2D(uNoise, q * 5. + .2).g;
      c = mix(c, mix(vec3(1., .93, .74), uGlowCol * 6.2 * (.82 + .3 * crater), uNight), disc * uGlow.w);
      vec2 k = vec2(az * .42 - uCloud * 1.3, e * 2.1); float n = puff(k), lit = puff(k + vec2(uGlow.x > az ? .012 : -.012, .035));
      float band = smoothstep(-.42, -.32, e), m = smoothstep(.6 - uCover * .36, .84 - uCover * .3, n) * band;
      c = mix(c, mix(uCloudDark, uCloudCol, clamp(.55 + (n - lit) * 4.5, 0., 1.)), m * .82);
      gl_FragColor = vec4(c, 1.); ${OUT}
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 128.; // hides banding
    }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);

  // Ranges of hills behind the reserve, each paler than the last. Placed to sit just above the rim from the default camera.
  const P = [], L = [], I = [], r = rng(11);
  [[-68, -18.2, 1.9, .3], [-48, -12.1, 1.4, .48], [-34, -7.9, .8, .7]].forEach(([z, y, amp, ink], k) => {
    const n = 90, w = Math.abs(z) * 1.9, a = r() * 9, b = r() * 9, base = P.length / 3;
    for (let i = 0; i <= n; i++) {
      const u = i / n * 2 - 1, x = u * w, q = i / n * 9;
      const top = y + amp * (.55 * Math.sin(q * 1.1 + a) + .3 * Math.sin(q * 2.7 + b) + .12 * Math.sin(q * 6.1 + a * 2)) + Math.abs(u) * amp * .8 + (k === 2 ? .22 * Math.abs(Math.sin(i * 1.9)) * (Math.sin(i * .37) > 0 ? 1 : .2) : 0);
      P.push(x, top, z, x, top - 9, z); L.push(1, ink, 0, ink);
      if (i < n) { const c = base + i * 2; I.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aInk', new THREE.Float32BufferAttribute(L, 2)); g.setIndex(I);
  const hills = new THREE.Mesh(g, unlit(U, {
    side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, // blended, but still drawn with the opaque things, right after the dome
    vertexShader: `attribute vec2 aInk; varying vec2 vI; varying vec3 vP; void main() { vI = aInk; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vec4 p = projectionMatrix * viewMatrix * w; p.z = min(p.z, p.w * .9999); gl_Position = p; }`,
    fragmentShader: /* glsl */`
    #include <common>
    ${COMMON}
    uniform vec3 uHill; varying vec2 vI; varying vec3 vP;
    void main() {
      vec3 c = skyBase(normalize(vP - cameraPosition));
      gl_FragColor = vec4(mix(c, mix(uHill, uSnowCol * (uAmb + uSunCol * .3), uSnow * .5), vI.y), smoothstep(.5, .95, vI.x) * (1. - uWet * .5)); ${OUT}
    }`,
  }));
  hills.frustumCulled = false; hills.renderOrder = -9; scene.add(hills);
  return a => { hills.rotation.y = a * .9; }; // the ranges are flat strips behind the reserve, so they turn most of the way with the view, or they would tilt
}

// Studio-like reflections so the enamel animals get crisp highlights: a day set and a night set, cross-faded into the live map.
export function createReflections(renderer, scene) {
  const pm = new THREE.PMREMGenerator(renderer);
  const make = (top, mid, low, key, keyPos, fill) => {
    const s = new THREE.Scene(), junk = [];
    const add = (geo, mat) => { junk.push(geo, mat); const m = new THREE.Mesh(geo, mat); s.add(m); return m; };
    add(new THREE.SphereGeometry(20, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(mid) }, c: { value: new THREE.Color(low) } },
      vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 a, b, c; varying vec3 v; void main(){ gl_FragColor = vec4(v.y > 0. ? mix(b, a, smoothstep(0., .7, v.y)) : mix(b, c, smoothstep(0., -.25, v.y)), 1.); }' }));
    const panel = (col, k, w, h, p) => { const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); };
    panel(key, 13, 7, 5, keyPos); panel(fill, 3.2, 9, 3, [8, 7, 9]);
    const rt = pm.fromScene(s, .012, .1, 60); junk.forEach(j => j.dispose()); return rt;
  };
  const day = make('#8fd0ee', '#ffe9cf', '#4f7f3a', '#fff0cc', [-9, 9, 2], '#d8f4ff'), night = make('#16264f', '#2f5f80', '#0b2a33', '#bcd8ff', [8, 10, 1], '#3f7fa8'), live = make('#fff', '#fff', '#fff', '#fff', [1, 9, 1], '#fff');
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: day.texture }, b: { value: night.texture }, k: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D a, b; uniform float k; varying vec2 v; void main(){ gl_FragColor = mix(texture2D(a, v), texture2D(b, v), k); }' }));
  q.frustumCulled = false; const s = new THREE.Scene(), cam = new THREE.Camera(); s.add(q); let was = -1; scene.environment = live.texture;
  return k => {
    if (Math.abs(k - was) < .01 && !(k !== was && (k === 0 || k === 1))) return; was = k; q.material.uniforms.k.value = k;
    const t = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false; live.viewport.set(0, 0, live.width, live.height); live.scissorTest = false; renderer.setRenderTarget(live); renderer.render(s, cam); renderer.setRenderTarget(t); renderer.autoClear = ac;
  };
}
