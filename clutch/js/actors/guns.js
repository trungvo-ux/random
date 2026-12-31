// Weapons and props. createGuns(ctx) -> { ready, make(itemId, { lod:'view'|'world' }) -> Object3D, preload(ids) }. Node names and positions: dev/guns/NODES.md.
// make() always answers at once with every named node in place; meshes and pictures fill in when they land. Built by dev/guns/build.py + paint.py.
// 'view' has every moving piece as its own mesh and full-size pictures (fetched the first time a gun is made; the half-size ones stand in until then, and stay on phones). 'world' is light and always half-size.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function createGuns(ctx) {
  let spec = null; const waiting = [], META = new Set(['out', 'travel', 'pull', 'hold', 'boxes']), geo = new Map(), mats = new Map(), jobs = new Set(), small = ctx.quality.phone || ctx.quality.name === 'low';
  const job = p => { jobs.add(p); p.catch(e => console.warn('guns', e)).finally(() => jobs.delete(p)); return p; };

  // <id>.bin: u32 head length, JSON head { view:[[node, scale, verts, indices, offset, big]], world }, then int16 positions, int8 normals, uint16 uv, indices.
  function unpack(buf) {
    const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n, pad = x => x + 3 & ~3, out = {};
    for (const lod in head) out[lod] = head[lod].map(([node, s, nv, ni, off, big]) => { let o = base + off; const q = new Int16Array(buf, o, nv * 3), p = new Float32Array(nv * 3); for (let i = 0; i < p.length; i++) p[i] = q[i] * s / 32767; o += pad(nv * 6);
      const g = new THREE.BufferGeometry(), nor = new Int8Array(buf, o, nv * 4); o += nv * 4; const uv = new Uint16Array(buf, o, nv * 2); o += nv * 4;
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor, 4), 3, 0, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setIndex(new THREE.BufferAttribute(big ? new Uint32Array(buf, o, ni) : new Uint16Array(buf, o, ni), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return { node, g }; });
    return out;
  }
  // Stand-in boxes for an item whose mesh is missing.
  function blocks(id) { const by = {}; for (const [n, z0, z1, y0, y1, w] of spec[id].boxes || []) (by[n] ??= []).push([z0, z1, y0, y1, w]); const l = Object.entries(by).map(([node, bs]) => { const at = spec[id][node] || [0, 0, 0], g = mergeGeometries(bs.map(([z0, z1, y0, y1, w]) => new THREE.BoxGeometry(w, y1 - y0, z1 - z0).translate(-at[0], (y0 + y1) / 2 - at[1], (z0 + z1) / 2 - at[2]))); return { node, g }; }); return { view: l, world: l }; }
  const load = id => { if (!geo.has(id)) geo.set(id, ctx.buffer(`guns/${id}.bin`).then(unpack).catch(() => blocks(id))); return geo.get(id); };

  async function dress(m, dir, id) { const [c, n, r] = await Promise.all([ctx.tex(`${dir}${id}_c.webp`, { srgb: true }), ctx.tex(`${dir}${id}_n.webp`), ctx.tex(`${dir}${id}_r.webp`)]); m.map = c; m.normalMap = n; m.aoMap = m.roughnessMap = m.metalnessMap = r; m.color.set(0xffffff); m.roughness = m.metalness = 1; m.needsUpdate = true; }
  // Up close the pictures run out of pixels, so a fine tiling grain carries on: r,g tilt, b roughness.
  let fine = null; function grain(m) {
    if (!fine) { const N = 256, h = new Float32Array(N * N), d = new Uint8Array(N * N * 4); let s = 9; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, at = (x, y) => h[(y & N - 1) * N + (x & N - 1)];
      for (let i = 0; i < h.length; i++) h[i] = rnd() * .5; for (let k = 0; k < 90; k++) { let x = rnd() * N, y = rnd() * N; const a = rnd() * 6.283, l = 20 + rnd() * 90, v = .12 + rnd() * .3; for (let j = 0; j < l; j++) h[((y += Math.sin(a)) & N - 1) * N + ((x += Math.cos(a)) & N - 1)] -= v; }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, q = at(x, y) * .5 + (at(x + 1, y) + at(x - 1, y) + at(x, y + 1) + at(x, y - 1)) * .125; d[i] = 128 + (at(x - 1, y) - at(x + 1, y)) * 70; d[i + 1] = 128 + (at(x, y - 1) - at(x, y + 1)) * 70; d[i + 2] = Math.max(0, Math.min(255, 150 + q * 150 - 40)); d[i + 3] = 255; }
      fine = new THREE.DataTexture(d, N, N); fine.wrapS = fine.wrapT = THREE.RepeatWrapping; fine.minFilter = THREE.LinearMipmapLinearFilter; fine.magFilter = THREE.LinearFilter; fine.generateMipmaps = true; fine.anisotropy = 4; fine.needsUpdate = true; }
    m.onBeforeCompile = sh => { sh.uniforms.gunGrain = { value: fine }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D gunGrain;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n#ifdef USE_ROUGHNESSMAP\nvec3 gGrain = texture2D(gunGrain, vRoughnessMapUv * float(textureSize(roughnessMap, 0).x) / 88.).xyz - .5; roughnessFactor = clamp(roughnessFactor * (1. + gGrain.z * .55), .04, 1.);\n#endif')
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace(/mapN\.xy \*= normalScale;/, 'mapN.xy *= normalScale; mapN.xy += gGrain.xy * .22;')); };
    m.customProgramCacheKey = () => 'gun-grain';
  }
  function material(id, lod) {
    const key = id + lod; if (mats.has(key)) return mats.get(key);
    const m = new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: .55, metalness: .2 }); m.name = key; mats.set(key, m); if (lod === 'view' && !small) grain(m);
    job(dress(m, 'guns/s/', id).then(() => lod === 'view' && !small ? dress(m, 'guns/', id) : 0)); return m;
  }

  // The bomb's readout and light are drawn here so the code can change.
  function display(root) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d'), t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' }, L = { a: [4, 2, 20, 2], b: [22, 4, 20, 25], c: [18, 29, 16, 50], d: [1, 52, 17, 52], e: [2, 29, 0, 50], f: [4, 4, 2, 25], g: [3, 27, 19, 27] };
    const m = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .15, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.6 });
    root.userData.setText = s => { s = String(s).slice(-8).padStart(7, ' '); if (s === root.userData.text) return; root.userData.text = s; x.fillStyle = '#120202'; x.fillRect(0, 0, 256, 64); x.lineCap = 'round'; x.lineWidth = 4.5; const w = 34, x0 = 128 - s.length * w / 2 + 6; [...s].forEach((ch, i) => { for (const k in L) { x.strokeStyle = (SEG[ch] || '').includes(k) ? '#ff2a14' : '#260504'; const [a, b, c, d] = L[k]; x.beginPath(); x.moveTo(x0 + i * w + a, 5 + b); x.lineTo(x0 + i * w + c, 5 + d); x.stroke(); } }); t.needsUpdate = true; };
    root.userData.setText('-------'); return m;
  }

  function fill(root, id, lod) {
    const s = spec[id]; if (!s) { console.warn('guns: no item', id); return; } const node = {}, mat = material(id, lod);
    for (const n of ['body', ...Object.keys(s).filter(k => !META.has(k))]) { const o = new THREE.Object3D(); o.name = n; if (s[n]) o.position.set(...s[n]); node[n] = o; root.add(o); }
    Object.assign(root.userData, { item: id, hold: s.hold, travel: s.travel || 0, pull: s.pull || 0, out: new THREE.Vector3(...(s.out || [0, -1, 0])), setText() {} });
    if (id === 'bomb') { const dm = display(root), lm = new THREE.MeshStandardMaterial({ color: 0x3a0402, roughness: .2, emissive: 0xff1c08, emissiveIntensity: 3 }), scr = new THREE.Mesh(new THREE.PlaneGeometry(.088, .022).rotateX(-Math.PI / 2).rotateY(Math.PI), dm), led = new THREE.Mesh(new THREE.SphereGeometry(.0042, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), lm);
      for (const [n, m] of [['display', scr], ['led', led]]) { m.name = n; m.position.copy(node[n].position); root.remove(node[n]); root.add(m); node[n] = m; } }
    const put = job(load(id).then(l => { for (const { node: n, g } of l[lod]) { const m = new THREE.Mesh(g, mat), at = node[n] || node.body; m.name = n; m.castShadow = m.receiveShadow = true; m.position.copy(at.position); m.rotation.copy(at.rotation); m.visible = at.visible; while (at.children.length) m.add(at.children[0]); root.remove(at); root.add(m); node[n] = m; } root.userData.loaded = true; }));
    if (node.shell) node.shell.visible = false; return put;
  }
  const ready = ctx.json('guns/nodes.json').then(async j => { spec = j; for (const f of waiting.splice(0)) f(); await Promise.all(Object.keys(spec).map(load)); });
  return {
    ready, items: () => Object.keys(spec || {}),
    make(id, { lod = 'world' } = {}) { const root = new THREE.Group(); root.name = id; root.userData.lod = lod; spec ? fill(root, id, lod) : waiting.push(() => fill(root, id, lod)); return root; },
    preload: async (ids, lod = 'view') => { await ready; ids.forEach(id => spec[id] && material(id, lod)); await Promise.allSettled([...jobs]); },   // call when a gun is bought so its pictures are there before it is drawn
    settled: async () => { await ready; while (jobs.size) await Promise.allSettled([...jobs]); }
  };
}
