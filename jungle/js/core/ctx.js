// What every part of the game is handed: three, the renderer, the layout, asset helpers and a few shared uniforms.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { SMALL } from './phone.js';

const base = new URL('../../assets/', import.meta.url);
// Meshes are packed as base64 in .json by dev/pack.mjs; see there for why.
async function bytes(path) { const r = await fetch(new URL(path + '.json', base)); if (!r.ok) throw new Error(`${path}: ${r.status}`); const s = atob((await r.json()).base64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }

export function createCtx({ renderer, scene, camera, layout, quality, onProgress = () => {} }) {
  const gltf = new GLTFLoader(), texLoader = new THREE.TextureLoader(), cache = new Map(), aniso = Math.min(quality.anisotropy, renderer.capabilities.getMaxAnisotropy());
  let asked = 0, got = 0; const track = p => { asked++; onProgress(got, asked); return p.finally(() => onProgress(++got, asked)); };
  const once = (key, make) => cache.get(key) || (cache.set(key, track(make())), cache.get(key));
  return {
    THREE, renderer, scene, camera, layout, quality,
    // GLB files hold geometry, skeletons and clips only. Pictures are separate files, because the page's frame may refuse blob: fetches.
    glb: path => once(path, async () => gltf.parseAsync(await bytes(path), '')),
    json: path => once(path, async () => (await fetch(new URL(path, base))).json()),
    buffer: path => once(path, () => bytes(path)),
    tex: (path, { srgb = false, repeat = false, flipY = false, mips = true, keep = false } = {}) => once(path + srgb + repeat + flipY, async () => {
      const t = await texLoader.loadAsync(new URL(quality.phone && SMALL.has(path) ? 'm/' + path : path, base).href); if (quality.phone && !keep) t.onUpdate = () => { const { width, height } = t.image; t.source.data = { width, height }; t.onUpdate = null; };  // the GPU has it now
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = flipY; t.anisotropy = aniso; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      if (!mips) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } return t; }),
    // Shared uniforms: put the same object in your material's uniforms and it stays in step.
    u: {
      time: { value: 0 },
      wind: { value: new THREE.Vector3(.8, .35, .6) },            // xz direction, y strength 0..1
      sunDir: { value: new THREE.Vector3(.45, .62, .64).normalize() },   // towards the sun
      sunColor: { value: new THREE.Color(1, .86, .66) },
      push: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -99, 0, 0)) }  // xyz position, w radius: bodies that part the leaves. 0 is the player
    }
  };
}
