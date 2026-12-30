// Plant library loading, and one growing instance buffer per (model, detail level): the visible list is rebuilt from the cells each frame, so draw calls stay at the number of models on screen.
import * as THREE from 'three';

export async function loadLib(ctx, name) {
  const [idx, buf] = await Promise.all([ctx.json(`flora/${name}.json`), ctx.buffer(`flora/${name}.bin`)]), out = {}, dv = new DataView(buf), u8 = new Uint8Array(buf);
  for (const k in idx) out[k] = idx[k].map(e => {
    const n = e.n, p = new Float32Array(n * 3), uv = new Float32Array(n * 2), nr = new Int8Array(n * 4), c = new Uint8Array(n * 4);   // 17 bytes a vertex on disk: 3 u16 position, 2 u16 uv, 3 u8 normal, 4 u8 colour
    for (let i = 0, o = e.o; i < n; i++, o += 17) { for (let a = 0; a < 3; a++) { p[i * 3 + a] = e.lo[a] + dv.getUint16(o + a * 2, true) / 65535 * e.ex[a]; nr[i * 4 + a] = u8[o + 10 + a] - 128; } uv[i * 2] = e.ul[0] + dv.getUint16(o + 6, true) / 65535 * e.ue[0]; uv[i * 2 + 1] = e.ul[1] + dv.getUint16(o + 8, true) / 65535 * e.ue[1]; for (let a = 0; a < 4; a++) c[i * 4 + a] = u8[o + 13 + a]; }
    let r = 0; for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(p[i * 3], p[i * 3 + 2]));
    return { tris: e.t, r, y0: e.lo[1], y1: e.lo[1] + e.ex[1], attrs: { position: new THREE.BufferAttribute(p, 3), normal: new THREE.BufferAttribute(nr, 4, true), uv: new THREE.BufferAttribute(uv, 2), aC: new THREE.BufferAttribute(c, 4, true) }, index: new THREE.BufferAttribute(e.w === 2 ? new Uint16Array(buf, e.i, e.t * 3) : new Uint32Array(buf, e.i, e.t * 3), 1) }; });
  return out;
}

export class Batch {
  constructor(part, material, { shadowOnly = false, receive = true, cap = 16 } = {}) {
    const g = this.g = new THREE.InstancedBufferGeometry(); for (const k in part.attrs) g.setAttribute(k, part.attrs[k]); g.setIndex(part.index); this.tris = part.tris; this.n = 0; this.alloc(cap); g.instanceCount = 0;
    const m = this.mesh = new THREE.Mesh(g, material); m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = receive; m.castShadow = false; m.visible = false; this.shadowOnly = shadowOnly;
    if (shadowOnly) { m.castShadow = true; m.customDepthMaterial = material.userData.depth; m.onBeforeShadow = () => { g.instanceCount = this.n; }; m.onAfterShadow = () => { g.instanceCount = 0; }; }   // drawn into the shadow map only
  }
  alloc(cap) { this.cap = cap; const old = this.a; this.a = new Float32Array(cap * 12); if (old) this.a.set(old); if (this.ib) this.g.dispose(); this.ib = new THREE.InstancedInterleavedBuffer(this.a, 12).setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < 3; i++) this.g.setAttribute('aI' + i, new THREE.InterleavedBufferAttribute(this.ib, 4, i * 4)); this.g._maxInstanceCount = undefined; }
  push(o, fade) { if (this.n >= this.cap) this.alloc(this.cap * 2); const a = this.a, i = this.n++ * 12; a[i] = o.x; a[i + 1] = o.y; a[i + 2] = o.z; a[i + 3] = o.s; a[i + 4] = o.yaw; a[i + 5] = o.sx; a[i + 6] = o.sz; a[i + 7] = o.sy; a[i + 8] = fade; a[i + 9] = o.hue; a[i + 10] = o.seed; a[i + 11] = o.lit; }
  flush() { this.mesh.visible = this.n > 0; if (!this.n) { this.g.instanceCount = 0; return; } if (!this.shadowOnly) this.g.instanceCount = this.n; this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, this.n * 12); this.ib.needsUpdate = true; }
}
