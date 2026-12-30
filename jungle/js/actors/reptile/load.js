// Reads the packed meshes written by dev/reptiles/bakelib.py (geometry and skeleton only; pictures are separate files).
import * as THREE from 'three';
export function unpack(buf) {
  const n = new Uint32Array(buf, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), at = 4 + n, T = { uint8: Uint8Array, uint16: Uint16Array, uint32: Uint32Array, int16: Int16Array };
  const read = d => new T[d.t](buf, at + d.o, d.n), out = {};
  for (const [k, m] of Object.entries(head.meshes)) {
    const g = out[k] = { index: read(m.index) }, q = read(m.a.position), p = g.position = new Float32Array(q.length); for (let i = 0; i < q.length; i++) p[i] = m.lo[i % 3] + q[i] / 65535 * (m.hi[i % 3] - m.lo[i % 3]);
    for (const a of ['normal', 'tangent', 'uv', 'color', 'skinIndex', 'skinWeight']) if (m.a[a]) g[a] = read(m.a[a]);
  }
  return { meshes: out, extra: head.extra };
}
const SIZE = { position: 3, normal: 3, tangent: 4, uv: 2, color: 4, skinIndex: 4, skinWeight: 4 };
/** Mirror the stored left half across x and build a BufferGeometry. swap maps left joints to right ones. */
export function toGeometry(g, swap) {
  const n = g.position.length / 3, G = new THREE.BufferGeometry(), two = swap ? 2 : 1;
  for (const k in SIZE) { if (!g[k]) continue; const a = g[k], s = SIZE[k], o = new a.constructor(a.length * two); o.set(a);
    if (swap) { o.set(a, a.length); for (let i = 0; i < n; i++) { const j = (n + i) * s; if (k === 'position' || k === 'normal' || k === 'tangent') o[j] = -o[j]; if (k === 'tangent') o[j + 3] = -o[j + 3]; if (k === 'skinIndex') for (let c = 0; c < 4; c++) o[j + c] = swap[o[j + c]]; } }
    G.setAttribute(k, new THREE.BufferAttribute(o, s, !(k === 'position' || k === 'skinIndex'))); }
  const m = g.index.length, I = new (n * two > 65535 ? Uint32Array : Uint16Array)(m * two); I.set(g.index); if (swap) for (let i = 0; i < m; i += 3) { I[m + i] = g.index[i] + n; I[m + i + 1] = g.index[i + 2] + n; I[m + i + 2] = g.index[i + 1] + n; }
  G.setIndex(new THREE.BufferAttribute(I, 1)); return G;
}
