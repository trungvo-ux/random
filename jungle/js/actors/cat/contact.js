// The dark where a body meets the ground. The sun's shadow map cannot give this under a closed canopy, and without it animals hover.
import * as THREE from 'three';
const NX = 5, NZ = 9, N = NX * NZ, FOOT = 9; let mat = null, users = 0;
export class Contact {
  constructor(layout) {
    this.layout = layout; const n = N + 4 * FOOT, uv = new Float32Array(n * 3), idx = []; this.pos = new Float32Array(n * 3);
    const grid = (o, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { uv[(o + j * w + i) * 3] = i / (w - 1) * 2 - 1; uv[(o + j * w + i) * 3 + 1] = j / (h - 1) * 2 - 1; if (i < w - 1 && j < h - 1) { const a = o + j * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } } };
    grid(0, NX, NZ); for (let f = 0; f < 4; f++) grid(N + f * FOOT, 3, 3); this.uv = uv; const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aK', new THREE.BufferAttribute(uv, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
    users++; mat ||= new THREE.ShaderMaterial({ transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, vertexShader: 'attribute vec3 aK; varying vec3 vK; void main() { vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 vK; void main() { float r = 1. - clamp(length(vK.xy), 0., 1.); gl_FragColor = vec4(0., 0., 0., r * r * (3. - 2. * r) * vK.z); }' });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.renderOrder = 1;   // in the opaque pass, after the ground and before the animal, so it can never lie over the paws
    this.mesh.frustumCulled = true; this.v = new THREE.Vector3();
  }
  // everything in the animal's own space
  update(m, o) {
    const p = this.pos, k = this.uv, v = this.v, put = (i, x, z, a) => { m.toWorld(v.set(x, 0, z), v, o); p[i * 3] = x; p[i * 3 + 1] = this.layout.heightAt(v.x, v.z) - o.y + .022; p[i * 3 + 2] = z; k[i * 3 + 2] = a; };
    const a = m.Pp, b = m.Pc, low = Math.max(0, 1 - (Math.min(a.y, b.y) - .28) / .75), cx = (a.x + b.x) / 2, z0 = a.z - .30, z1 = b.z + .42;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const u = i / (NX - 1) * 2 - 1, t = j / (NZ - 1); put(j * NX + i, cx + u * .42, z0 + (z1 - z0) * t, (.42 + .45 * low) * Math.min(1, Math.max(.15, 1 - (Math.min(a.y, b.y) - .60) / .22))); }
    for (let f = 0; f < 4; f++) { const L = m.leg[f], B = m.pos[L.id[4]], h = Math.max(0, B.y - L.home.y - (this.last?.[f] ?? 0)), s = .115 + h * .5, al = .72 * Math.max(0, 1 - h / .22); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) put(N + f * FOOT + j * 3 + i, B.x + (i - 1) * s, B.z + .03 + (j - 1) * s, al); (this.last ||= [0, 0, 0, 0])[f] = p[(N + f * FOOT + 4) * 3 + 1] - .022; }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.aK.needsUpdate = true;
  }
  dispose() { this.geo.dispose(); if (!--users) { mat.dispose(); mat = null; } }
}
