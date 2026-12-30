import * as THREE from 'three';
import { rng } from '../genome.js';

// Tiling value-noise fbm, one independent field per channel, stretched to the full 0..1 range.
export function noiseTexture(N = 256) {
  const out = new Uint8Array(N * N * 4), layers = [[4, 3], [6, 4], [3, 4], [16, 3]];
  layers.forEach(([base, oct], ch) => {
    const f = new Float32Array(N * N); let amp = 1;
    for (let o = 0, n = base; o < oct; o++, n *= 2, amp *= .48) {
      const r = rng(97 + ch * 31 + o * 7), g = Float32Array.from({ length: n * n }, r);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const u = x / N * n, v = y / N * n, i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * a * (a * (a * 6 - 15) + 10), t = b * b * b * (b * (b * 6 - 15) + 10), i1 = (i + 1) % n, j1 = (j + 1) % n;
        const p = g[j * n + i], q = g[j * n + i1], c = g[j1 * n + i], d = g[j1 * n + i1];
        f[y * N + x] += amp * (p + (q - p) * s + (c + (d - c) * s - p - (q - p) * s) * t);
      }
    }
    let lo = 1e9, hi = -1e9; for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < f.length; i++) out[i * 4 + ch] = (f[i] - lo) / (hi - lo) * 255;
  });
  const t = new THREE.DataTexture(out, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return { texture: t, sample: (u, v, ch) => { const x = ((u % 1 + 1) % 1 * N) | 0, y = ((v % 1 + 1) % 1 * N) | 0; return out[(y * N + x) * 4 + ch] / 255; } };
}
