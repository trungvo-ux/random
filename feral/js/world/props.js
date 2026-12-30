import * as THREE from 'three';
import { rng } from '../genome.js';
import { heightAt } from './terrain.js';
import { COMMON, SHADOW_V, SHADOW_F, OUT, material, merge } from './glsl.js';

// Rocks, trunks and canopy cores are one merged mesh; the leaves that make the canopies fluffy are one instanced mesh.
export function createProps(U, scene) {
  const r = rng(41), parts = [], leaves = [], obstacles = [], tmp = new THREE.Vector3(), col = new THREE.Color();
  const paint = (g, fn) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, c = new Float32Array(p.count * 3), m = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { tmp.fromBufferAttribute(p, i); m[i] = fn(tmp, col) || 0; c.set([col.r, col.g, col.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aSnow', new THREE.BufferAttribute(m, 1)); g.deleteAttribute('uv'); parts.push(g); };

  function rock(x, z, s, sy = .7, rot = 0) {
    const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, q = r() * 50;
    for (let i = 0; i < p.count; i++) { tmp.fromBufferAttribute(p, i); const k = 1 + .16 * Math.sin(tmp.x * 2.3 + q) * Math.cos(tmp.z * 2.1 + q) + .07 * Math.sin(tmp.y * 5 + tmp.x * 3 + q); tmp.multiplyScalar(k);
      for (const [a, b, c, d] of [[.7, .6, .4, .82], [-.6, .7, .38, .84], [.1, .5, -.86, .84], [-.2, .97, .15, .8]]) { const e = tmp.x * a + tmp.y * b + tmp.z * c - d; if (e > 0) { tmp.x -= a * e * .85; tmp.y -= b * e * .85; tmp.z -= c * e * .85; } } // knock a few flat faces into the pebble
      p.setXYZ(i, tmp.x, tmp.y, tmp.z); }
    g.scale(s, s * sy, s * .85); g.rotateY(rot); g.computeVertexNormals(); g.translate(x, heightAt(x, z) + s * sy * .32, z);
    const y0 = heightAt(x, z); paint(g, (v, c) => { c.set('#8f9aa3').lerp(new THREE.Color('#c9c2b4'), Math.min(1, Math.max(0, (v.y - y0) / s))); const moss = Math.sin(v.x * 3 + q) * Math.cos(v.z * 4) > .35 ? .45 : 0; c.lerp(new THREE.Color('#6f9a4a'), moss); return 1; });
    obstacles.push({ x, z, r: s });
  }
  function blob(x, y, z, s, tint, dens, size) {
    const g = new THREE.IcosahedronGeometry(s * .84, 2); g.scale(1, .86, 1); g.translate(x, y, z); paint(g, (v, c) => { c.copy(tint).multiplyScalar(.42); return .2; });
    const n = Math.round(dens * s * s);
    for (let i = 0; i < n; i++) { const u = 1 - (i + .5) / n * 1.72, a = i * 2.39996 + r() * .5, q = Math.sqrt(Math.max(0, 1 - u * u)), k = s * (.86 + r() * .2), nx = Math.cos(a) * q, nz = Math.sin(a) * q; leaves.push([x + nx * k, y + u * k * .88, z + nz * k, nx, u, nz, size * (.75 + r() * .5), r(), tint, y - s]); }
  }
  function trunk(x, z, h, w, lean, birch) {
    const y = heightAt(x, z), g = new THREE.CylinderGeometry(w * .62, w, h, 9, 6, true), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h + .5; p.setX(i, p.getX(i) * (1 + .5 * Math.max(0, .18 - t) * 5) + lean * t * t); p.setZ(i, p.getZ(i) * (1 + .5 * Math.max(0, .18 - t) * 5)); }
    g.computeVertexNormals(); g.translate(x, y + h / 2 - .1, z);
    paint(g, (v, c) => { c.set(birch ? '#efe6d8' : '#8a6248'); if (birch && Math.sin(v.y * 9 + Math.floor((Math.atan2(v.z - z, v.x - x) + 3) * 1.2) * 2.1) > .86) c.set('#5c524e'); return 0; });
    obstacles.push({ x, z, r: w + .3 });
  }
  const T = c => new THREE.Color(c), lime = T('#a9cc4c'), leaf = T('#6fae48'), teal = T('#3f9672'), blossom = T('#ffb3bd'), gold = T('#d9c24e');
  function tree(x, z, h, s, tint, birch = false, lean = 0) {
    trunk(x, z, h, .1 + s * .075, lean, birch); const y = heightAt(x, z) + h, X = x + lean;
    blob(X, y + s * .35, z, s, tint, 300, .2); blob(X + s * .72, y - s * .05, z + s * .3, s * .68, tint, 300, .19); blob(X - s * .74, y + s * .02, z + s * .22, s * .72, tint, 300, .19); blob(X + s * .1, y + s * 1.02, z - s * .1, s * .64, tint, 300, .18);
  }
  const bush = (x, z, s, tint) => { const y = heightAt(x, z); blob(x, y + s * .5, z, s, tint, 330, .15); blob(x + s * .85, y + s * .28, z + s * .25, s * .66, tint, 330, .14); obstacles.push({ x, z, r: s * 1.1 }); };

  // Framing: tall at the back corners, a gap in the middle for the sky, low things at the sides.
  tree(-11.6, -8.6, 2.5, 1.55, leaf, false, -.2); tree(-8.4, -12.2, 2.3, 1.3, blossom, true, .15); tree(-14, -4.6, 2.2, 1.35, teal);
  tree(11.2, -9.4, 2.7, 1.6, teal, false, .25); tree(8.2, -12.6, 2.2, 1.15, lime, true, -.1); tree(13.9, -5.4, 2.1, 1.3, leaf, true);
  tree(-4.9, -14.6, 1.7, .95, teal, false); tree(4.6, -15, 1.5, .85, gold, true);
  bush(-10.1, -10.2, .8, lime); bush(9.6, -10.9, .75, leaf); bush(-13.2, -1.6, .8, leaf); bush(13.4, -2.2, .7, lime); bush(-6.6, -13.6, .6, leaf); bush(12.6, 3.2, .75, teal); bush(-12.4, 4.4, .8, teal); bush(6.4, -14, .55, teal);
  rock(-9.9, -7.4, .85, .75, .4); rock(-8.9, -7.9, .42, .7, 1.2); rock(9.7, -7.6, .7, .8, 2); rock(10.7, -6.6, 1.05, .72, .9); rock(-11.3, 1.6, .62, .65, 2.2); rock(11.6, .9, .5, .7, .2); rock(-.9, -14.2, .75, .7, 1); rock(.5, -14.6, .45, .7, 3); rock(10.2, 6.3, .8, .65, 1.6); rock(-9.4, 6.7, .55, .7, .8); rock(-10.3, 6.2, .9, .62, 2.7);

  const solid = new THREE.Mesh(merge(parts), material(U, {
    vertexShader: /* glsl */`
    #include <common>
    attribute vec3 color; attribute float aSnow; ${COMMON} ${SHADOW_V}
    varying vec3 vC, vN; varying vec4 vHaze; varying vec3 vP; varying float vS;
    void main() { vC = color; vN = normal; vS = aSnow; vP = position; vHaze = hazeAt(position); castCoords(position + normal * .08); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: /* glsl */`
    #include <common>
    ${SHADOW_F} ${COMMON}
    varying vec3 vC, vN, vP; varying vec4 vHaze; varying float vS;
    void main() {
      vec3 n = normalize(vN), v = normalize(cameraPosition - vP); float s = speckle(vP.xz * 2. + vP.y * 1.7);
      vec3 c = vC * (.88 + .24 * s) * mix(1., .62, uWet * .8);
      c = mix(c, uSnowCol, smoothstep(.95 - uSnow * .75, 1.1 - uSnow * .7, n.y * .85 + s * .25) * step(.05, uSnow) * vS);
      float ground = smoothstep(0., .7, vP.y - landHeight(vP.xz));
      vec3 l = mix(uBounce, uAmb, n.y * .5 + .5) * mix(.55, 1., ground) + uSunCol * max(dot(n, uSunDir), 0.) * getShadowMask() * cloudShade(vP.xz);
      c = c * l + uSunCol * pow(max(dot(n, normalize(uSunDir + v)), 0.), 60.) * uWet * .5 * vS;
      gl_FragColor = vec4(mix(c, vHaze.rgb, vHaze.a), 1.); ${OUT}
    }`,
  }));
  solid.castShadow = solid.receiveShadow = true; scene.add(solid);

  for (let i = leaves.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [leaves[i], leaves[j]] = [leaves[j], leaves[i]]; }
  const g = new THREE.InstancedBufferGeometry(); // a leaf: a kite folded along its midrib
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, .52, .05, .16, 0, 1, 0, 0, -1, 0, 0, 1, 0, -.52, .05, .16], 3));
  const a = new Float32Array(leaves.length * 4), b = new Float32Array(leaves.length * 4), c = new Float32Array(leaves.length * 4);
  leaves.forEach((l, i) => { a.set([l[0], l[1], l[2], l[7]], i * 4); b.set([l[3], l[4], l[5], l[6]], i * 4); c.set([l[8].r, l[8].g, l[8].b, l[9]], i * 4); });
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aN', new THREE.InstancedBufferAttribute(b, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(c, 4));
  const uBig = { value: 1 };
  const foliage = new THREE.Mesh(g, material(U, {
    side: THREE.DoubleSide, uniforms: { uBig },
    vertexShader: /* glsl */`
    #include <common>
    attribute vec4 aPos, aN, aCol; uniform float uBig; ${COMMON} ${SHADOW_V}
    varying vec3 vC, vL, vA; varying vec4 vHaze;
    void main() {
      vec3 n = normalize(aN.xyz); float rnd = aPos.w, gust = gustAt(aPos.xz), a = rnd * 37.;
      vec3 X = normalize(cross(n, vec3(.02, 1., .03))), Z = cross(X, n), d = cos(a) * X + sin(a) * Z;
      vec3 f = normalize(n + d * .55 * sin(rnd * 91.)), s = normalize(cross(d, f)), up = cross(f, s);
      float fl = sin(uFlutter * (3. + rnd * 3.) + a) * (.05 + uWind * (.12 + .35 * gust)); s = normalize(s + f * fl * 2.);
      vec3 w = aPos.xyz + (s * position.x + up * position.y + f * position.z) * aN.w * uBig;
      float hi = aPos.y - aCol.w; w.xz += uWindDir * (uWind * (.04 + .2 * gust) + .02 * sin(uFlutter + aPos.x)) * clamp(hi, 0., 3.) * .5;
      vec3 v = normalize(cameraPosition - w); float dif = max(dot(n, uSunDir) * .62 + .38, 0.); dif *= dif;
      vC = aCol.rgb * (.8 + .4 * rnd) * mix(1., .72, uWet * .7); vC = mix(vC, vC * vec3(1.25, 1.18, .8), smoothstep(.3, 1., dot(n, uSunDir)) * .5);
      vC = mix(vC, uSnowCol, uSnow * smoothstep(.15, .75, n.y + (rnd - .5) * .7) * .92);
      vA = mix(uBounce, uAmb, n.y * .5 + .5) * mix(.6, 1.05, smoothstep(-1., .8, n.y));
      vL = uSunCol * (dif + .5 * pow(max(dot(-v, uSunDir), 0.), 2.)) * cloudShade(w.xz);
      vHaze = hazeAt(w); castCoords(w + n * .45 + uSunDir * .5); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
    }`,
    fragmentShader: /* glsl */`
    #include <common>
    ${SHADOW_F}
    varying vec3 vC, vL, vA; varying vec4 vHaze;
    void main() { vec3 c = vC * (vA + vL * mix(.3, 1., getShadowMask())); gl_FragColor = vec4(mix(c, vHaze.rgb, vHaze.a), 1.); ${OUT} }`,
  }));
  foliage.frustumCulled = false; foliage.receiveShadow = true; scene.add(foliage);
  return { obstacles, setQuality(q) { g.instanceCount = q ? leaves.length : Math.floor(leaves.length * .45); uBig.value = q ? 1 : 1.4; } };
}
