// MAP ART. Saltgate as one skin of merged geometry with one material: every surface kind is a layer of a texture array, so a chunk of town is one draw call.
//   const map = await createMap(ctx) -> { group, update(dt, camera), materials, stats }
// Built by clutch/dev/map/build.sh. Walls and floors carry a baked lightmap (sky + bounced sun, no direct sun), props carry the same light in their vertices.
import * as THREE from 'three';
import { inflate } from './map/inflate.js';
import { patchMap, patchDecal } from './map/material.js';

const pic = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
const base = new URL('../../assets/map/', import.meta.url);

// Pictures go straight into the layers of a texture array on the GPU, one by one, so nothing is held twice.
async function layers(renderer, files, size, { srgb = false, repeat = true, aniso = 4, mips = true } = {}) {
  const gl = renderer.getContext(), T = gl.TEXTURE_2D_ARRAY, tex = gl.createTexture(), S = renderer.state, unit = () => { S.activeTexture(gl.TEXTURE0); S.bindTexture(T, tex); };
  unit(); gl.texStorage3D(T, mips ? Math.floor(Math.log2(size)) + 1 : 1, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, size, size, files.length);
  await Promise.all(files.map(async (f, i) => { let im = await pic(f); if (im.width !== size) { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, size, size); im = c; }
    unit(); S.pixelStorei ? S.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false) : gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); const px = (k, v) => S.pixelStorei ? S.pixelStorei(k, v) : gl.pixelStorei(k, v); px(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); px(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); px(gl.UNPACK_ALIGNMENT, 4); px(gl.UNPACK_ROW_LENGTH, 0); px(gl.UNPACK_SKIP_ROWS, 0); px(gl.UNPACK_SKIP_PIXELS, 0);
    gl.texSubImage3D(T, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, im); im.src !== undefined && (im.src = ''); }));
  unit(); if (mips) gl.generateMipmap(T); const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(T, gl.TEXTURE_WRAP_S, w); gl.texParameteri(T, gl.TEXTURE_WRAP_T, w); gl.texParameteri(T, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e && aniso > 1) gl.texParameterf(T, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(aniso, gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); S.unbindTexture();
  const t = new THREE.DataArrayTexture(new Uint8Array(4), 1, 1, 1); t.clone = () => t; Object.assign(renderer.properties.get(t), { __webglTexture: tex, __webglInit: true, __version: t.version }); return t;   // version stays 0, so three only ever binds it
}

function unpack(raw, c) { // byte planes of deltas -> the attributes three wants
  const n = c.n, V = new Uint8Array(n * 28); let o = c.v; for (let p = 0; p < 28; p++) { let a = 0; for (let k = 0, q = p; k < n; k++, q += 28) V[q] = a = a + raw[o++] & 255; }
  const w = c.big ? 4 : 2, I = new Uint8Array(c.m * w); for (let p = 0; p < w; p++) for (let k = 0, q = p; k < c.m; k++, q += w) I[q] = raw[o++]; const ix = c.big ? new Uint32Array(I.buffer) : new Uint16Array(I.buffer); for (let k = 1; k < ix.length; k++) ix[k] += ix[k - 1];
  const g = new THREE.BufferGeometry(), v = V.buffer, u16 = new THREE.InterleavedBuffer(new Uint16Array(v), 14), i16 = new THREE.InterleavedBuffer(new Int16Array(v), 14), u8 = new THREE.InterleavedBuffer(V, 28), i8 = new THREE.InterleavedBuffer(new Int8Array(v), 28), at = (b, s, o, z) => new THREE.InterleavedBufferAttribute(b, s, o, z);
  g.setAttribute('position', at(u16, 3, 0, false)); g.setAttribute('aPage', at(u16, 1, 3, false)); g.setAttribute('normal', at(i8, 3, 8, true)); g.setAttribute('uv', at(i16, 2, 6, false)); if (c.kind === 'shell') g.setAttribute('aLm', at(u16, 2, 8, true)); else g.setAttribute('aLight', at(u8, 4, 16, true)); g.setAttribute('aTint', at(u8, 4, 20, true)); g.setAttribute('aMat', at(u8, 4, 24, false)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}

export async function createMap(ctx) {
  const { renderer, quality: q } = ctx, t0 = performance.now(), low = q.name === 'low', size = low ? 512 : 1024, [man, zip] = await Promise.all([ctx.json('map/map.json'), ctx.buffer('map/map.bin')]), t = n => new URL((low ? '../m/map/t/' : 't/') + n + '.webp', base).href;   // half-size copies for phones
  const lmFiles = man.lightmaps ? man.lightmaps.map(f => new URL(f, base).href) : null, aniso = q.anisotropy;
  const [raw, col, nrm, noise, mask, decal, lm] = await Promise.all([inflate(new Uint8Array(zip), man.size), layers(renderer, man.layers.map(n => t(n + '_c')), size, { srgb: true, aniso }), layers(renderer, man.layers.map(n => t(n + '_n')), size, { aniso: low ? 1 : aniso }), ctx.tex('map/t/noise.webp', { repeat: true, keep: true }), ctx.tex('map/t/mask.webp', { keep: true }), ctx.tex('map/t/decal.webp', { srgb: true }), lmFiles ? layers(renderer, lmFiles, man.lmSize || 1024, { repeat: false, aniso: 1, mips: false }) : null]);
  const uniforms = { mpC: { value: col }, mpN: { value: nrm }, mpNoise: { value: noise }, mpMask: { value: mask }, mpLm: { value: lm }, mpBox: { value: new THREE.Vector4(...man.mask) }, mpRange: { value: man.range ?? 2.5 }, mpTime: ctx.u.time, mpWind: ctx.u.wind };
  const mk = (kind, o = {}) => patchMap(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o }), uniforms, { kind, low, lm: !!lm });
  const shell = mk('shell'), props = mk('props'), far = mk('far'), palm = mk('palm'), decals = patchDecal(new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0, map: decal, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), uniforms);
  const group = new THREE.Group(); group.name = 'map'; let tris = 0;
  for (const c of man.chunks) { const g = unpack(raw, c), m0 = { shell, props, far, palm, decal: decals }[c.kind], lo = c.lo.map((v, i) => (v - man.org[i]) / man.step), hi = c.hi.map((v, i) => (v - man.org[i]) / man.step); g.boundingBox = new THREE.Box3(new THREE.Vector3(...lo), new THREE.Vector3(...hi)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); tris += c.m / 3; let m;
    if (c.kind === 'palm') { const P = man.palms, o = new THREE.Object3D(), un = new THREE.Matrix4().makeScale(man.step, man.step, man.step).setPosition(man.org[0] + 115, man.org[1], man.org[2] - 115); m = new THREE.InstancedMesh(g, m0, P.length); P.forEach(([x, y, z, r, s], i) => { o.position.set(x, y, z); o.rotation.y = r; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix.multiply(un)); }); m.frustumCulled = false; }
    else { m = new THREE.Mesh(g, m0); m.scale.setScalar(man.step); m.position.set(...man.org); if (c.kind === 'decal') { m.renderOrder = 5; m.frustumCulled = false; } }
    m.name = 'map_' + c.kind; m.userData.cell = c.kind === 'shell' || c.kind === 'props' ? c.cell : -1; m.castShadow = c.kind !== 'decal' && c.kind !== 'far' && c.kind !== 'palm'; m.receiveShadow = c.kind !== 'far' && c.kind !== 'palm'; m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m); }
  group.updateMatrixWorld(true);
  // Walls hide most of the town: from each 3 m of ground the build knows which squares can be seen at all.
  const V = man.vis, bits = V.rows.map(r => r.match(/.{9}/g).map(h => [parseInt(h.slice(0, 1), 16), parseInt(h.slice(1), 16)])), cells = group.children.filter(m => m.userData.cell >= 0); let last = -2;
  function update(dt, camera) { const p = camera.position, i = Math.floor((p.x - V.x) / V.c), j = Math.floor((p.z - V.z) / V.c), at = i < 0 || j < 0 || i >= V.nx || j >= V.nz || p.y > 4.9 ? -1 : j * V.nx + i; if (at === last) return; last = at; const b = at < 0 ? null : bits[j][i], all = !b || !b[0] && !b[1]; for (const m of cells) { const c = m.userData.cell; m.visible = all || (c >= 32 ? b[0] >> c - 32 & 1 : b[1] >>> c & 1) === 1; } }
  return { group, update, materials: { shell, props, far, palm, decals }, uniforms, stats: { chunks: man.chunks.length, tris, ms: Math.round(performance.now() - t0) } };
}
