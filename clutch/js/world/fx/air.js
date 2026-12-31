// Where the effects get their light from: the LIGHT part when it is there, the agreed numbers when it is not (dev pages).
import * as THREE from 'three';
let L = null; try { L = await import('../light.js'); } catch {}
export const airPars = () => L?.LIGHT_PARS ? L.LIGHT_PARS + '\n#define FX_FOG(c,v) clFog(c,v)\n' : '\n#define FX_FOG(c,v) (c)\n'; // read late: patchChunks() rewrites it for the tier
export const airUniforms = () => L?.lightUniforms ? L.lightUniforms() : {};
export function createAir(ctx) {
  const sun = ctx.u.sunDir.value, amb = { r: 2, g: 2.3, b: 2.8, lum: 2.3, sky: 1 }, E = new THREE.Vector3(...(L?.SUN_E || [15.5, 12.9, 9.3])); let world = null;
  return { sun, E, amb, get world() { return world; }, set world(w) { world = w; },
    at(x, y, z) { const l = ctx.light; if (l?.ambientAt) { const a = l.ambientAt(x, y, z, amb) || amb; if (a !== amb) { amb.r = a.r; amb.g = a.g; amb.b = a.b; } } return amb; },
    lit(x, y, z) { const l = ctx.light; if (l?.sunAt) return l.sunAt(x, y, z) ? 1 : 0; return world ? (world.ray(x, y, z, sun.x, sun.y, sun.z, 60) ? 0 : 1) : 1; },
    ray(x, y, z, dx, dy, dz, m) { if (!(x + y + z + dx + dy + dz < 1e6)) return null; return world ? world.ray(x, y, z, dx, dy, dz, m) : dy < -1e-4 && y > 0 && -y / dy < m ? { t: -y / dy, x: x - dx * y / dy, y: 0, z: z - dz * y / dy, nx: 0, ny: 1, nz: 0, mat: 'dirt' } : null; },
    floor(x, z, y) { const h = this.ray(x, y, z, 0, -1, 0, 12); return h ? h.y : 0; },
    pulse(x, y, z, o) { ctx.light?.pulse?.(x, y, z, o); } };
}
