// Reads assets/animals/cat.bin: three skins that share one picture, the eyes, and everything hard (teeth, claws, tongue, whiskers).
import * as THREE from 'three';
const cache = new WeakMap();
export function loadCat(ctx) {
  if (!cache.has(ctx)) cache.set(ctx, (async () => {
    const [buf, color, normal, mask] = await Promise.all([ctx.buffer('animals/cat.bin'), ctx.tex('animals/cat_color.webp', { srgb: true }), ctx.tex('animals/cat_normal.webp'), ctx.tex('animals/cat_mask.webp')]);
    const n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n;
    const geo = g => {
      const G = new THREE.BufferGeometry(), q = new Uint16Array(buf, o + g.pos, g.n * 4), p = new Float32Array(g.n * 3);
      for (let i = 0; i < g.n; i++) for (let k = 0; k < 3; k++) p[i * 3 + k] = h.lo[k] + q[i * 4 + k] / 65535 * h.sp[k];
      G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, o + g.nrm, g.n * 4), 4, true)); G.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, o + g.uv, g.n * 2), 2, true));
      G.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, o + g.si, g.n * 4), 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, o + g.sw, g.n * 4), 4, true)); G.setAttribute('aFur', new THREE.BufferAttribute(new Int8Array(buf, o + g.ex, g.n * 4), 4, true));
      G.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o + g.idx, g.tris * 3), 1)); G.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .4, 0), 1.9); G.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -.5, -1.6), new THREE.Vector3(1, 1.5, 1.6)); return G;
    };
    return { h, skins: h.skins.map(geo), parts: geo(h.parts), hard: h.parts.hard, eyes: geo(h.eyes), color, normal, mask };
  })());
  return cache.get(ctx);
}
