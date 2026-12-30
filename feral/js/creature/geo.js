// Vinyl-toy geometry. Shapes are signed distance fields blended together, turned into smooth meshes once and shared by every creature.
import { BufferGeometry, BufferAttribute, Sphere, Vector3 } from 'three';

const { min, max, abs, hypot, sqrt } = Math;
const clamp = (x, a, b) => min(b, max(a, x));

// ---- distance fields -------------------------------------------------------------------------------------------------
export const ball = (cx, cy, cz, r) => (x, y, z) => hypot(x - cx, y - cy, z - cz) - r;
export const egg = (cx, cy, cz, rx, ry, rz) => (x, y, z) => { // ellipsoid, first-order distance
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = sqrt(a * a + b * b + c * c), k1 = hypot(a / rx, b / ry, c / rz);
  return k1 < 1e-6 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1;
};
export const limb = (ax, ay, az, bx, by, bz, r0, r1 = r0) => { // capsule whose radius changes along its length
  const dx = bx - ax, dy = by - ay, dz = bz - az, l = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => { const h = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l, 0, 1); return hypot(x - ax - dx * h, y - ay - dy * h, z - az - dz * h) - r0 - (r1 - r0) * h; };
};
export const box = (cx, cy, cz, hx, hy, hz, r) => (x, y, z) => {
  const a = abs(x - cx) - hx + r, b = abs(y - cy) - hy + r, c = abs(z - cz) - hz + r;
  return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r;
};
// A slab facing +Z whose outline is a rounded rectangle (corner radius q) and whose rim is rounded by r.
export const slab = (cx, cy, cz, hx, hy, hz, q, r) => (x, y, z) => {
  const a = abs(x - cx) - hx + q, b = abs(y - cy) - hy + q, o = hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - q + r, c = abs(z - cz) - hz + r;
  return hypot(max(o, 0), max(c, 0)) + min(max(o, c), 0) - r;
};
export const drum = (cx, cy, cz, R, h, r) => (x, y, z) => { // upright rounded cylinder
  const o = hypot(x - cx, z - cz) - R + r, c = abs(y - cy) - h + r;
  return hypot(max(o, 0), max(c, 0)) + min(max(o, c), 0) - r;
};
export const ring = (cx, cy, cz, R, r) => (x, y, z) => hypot(hypot(x - cx, y - cy) - R, z - cz) - r; // faces +Z
export const melt = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) { const e = f[i](x, y, z), h = max(k - abs(d - e), 0) / k; d = min(d, e) - h * h * k * .25; } return d; };
export const carve = (k, f, g) => (x, y, z) => { const d = f(x, y, z), e = -g(x, y, z), h = max(k - abs(d - e), 0) / k; return max(d, e) + h * h * k * .25; };
// Lean the field back about the X axis through height cy, so faces look up at the camera.
export const tilt = (a, cy, f) => { const c = Math.cos(a), s = Math.sin(a); return (x, y, z) => { const v = y - cy; return f(x, c * v - s * z + cy, s * v + c * z); }; };

// ---- naive surface nets, then every vertex is pulled exactly onto the surface --------------------------------------------
export function mesh(f, [x0, y0, z0], [x1, y1, z1], cell = .055, slot = 0) {
  x0 -= cell; y0 -= cell; z0 -= cell; x1 += cell; y1 += cell; z1 += cell;
  const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;
  const v = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[id(i, j, k)] = f(x0 + i * cell, y0 + j * cell, z0 + k * cell);
  const at = new Int32Array(v.length).fill(-1), pos = [], nor = [], idx = [], e = 1e-3;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, px = 0, py = 0, pz = 0;
    for (let a = 0; a < 8; a++) for (let b = 1; b < 8; b <<= 1) {
      if (a & b) continue;
      const c = a | b, va = v[id(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], vb = v[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))];
      if (va < 0 === vb < 0) continue;
      const t = va / (va - vb); n++;
      px += (a & 1) + (b === 1 ? t : 0); py += (a >> 1 & 1) + (b === 2 ? t : 0); pz += (a >> 2) + (b === 4 ? t : 0);
    }
    if (!n) continue;
    let x = x0 + (i + px / n) * cell, y = y0 + (j + py / n) * cell, z = z0 + (k + pz / n) * cell, gx, gy, gz;
    for (let s = 0; s < 4; s++) {
      const d = f(x, y, z); gx = (f(x + e, y, z) - f(x - e, y, z)) / (2 * e); gy = (f(x, y + e, z) - f(x, y - e, z)) / (2 * e); gz = (f(x, y, z + e) - f(x, y, z - e)) / (2 * e);
      const q = gx * gx + gy * gy + gz * gz || 1, m = s < 3 ? clamp(d / q, -cell * .5, cell * .5) : 0; x -= gx * m; y -= gy * m; z -= gz * m;
    }
    const l = hypot(gx, gy, gz) || 1; at[id(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx / l, gy / l, gz / l);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[id(i, j, k)] < 0;
    if (s !== v[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], !s);
    if (s !== v[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], !s);
    if (s !== v[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], !s);
  }
  return finish(pos, nor, idx, new Float32Array(pos.length / 3).fill(slot));
}

export function finish(pos, nor, idx, slots, path) {
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('slot', new BufferAttribute(slots instanceof Float32Array ? slots : new Float32Array(slots), 1));
  if (path) g.setAttribute('path', new BufferAttribute(new Float32Array(path), 1));
  g.setIndex(idx); g.computeBoundingSphere(); return g;
}

export function join(...gs) {
  const pos = [], nor = [], idx = [], slots = [];
  for (const g of gs) { const o = pos.length / 3; for (const x of g.attributes.position.array) pos.push(x); for (const x of g.attributes.normal.array) nor.push(x); for (const x of g.attributes.slot.array) slots.push(x); for (const x of g.index.array) idx.push(x + o); }
  return finish(pos, nor, idx, slots);
}

// The check mark. Vertices hold only their offset from the stroke; the shader places them, so the stroke can draw itself.
export const CHECK = [[-.2, .0], [-.06, -.15], [.22, .17]];
export function checkMark(r, slot) {
  const pos = [], nor = [], idx = [], path = [], S = 14, rows = [], [a, b, c] = CHECK, l1 = hypot(b[0] - a[0], b[1] - a[1]), l2 = hypot(c[0] - b[0], c[1] - b[1]), k = l1 / (l1 + l2);
  const dir = [[(b[0] - a[0]) / l1, (b[1] - a[1]) / l1], [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2]];
  const row = (t, d, lat) => rows.push([t, d, lat]);
  for (let i = 0; i <= 5; i++) row(0, dir[0], -Math.PI / 2 + i / 5 * Math.PI / 2);
  for (let i = 1; i <= 6; i++) row(k * i / 6, dir[0], 0);
  for (let i = 0; i <= 4; i++) { const u = i / 4, x = dir[0][0] * (1 - u) + dir[1][0] * u, y = dir[0][1] * (1 - u) + dir[1][1] * u, l = hypot(x, y); row(k, [x / l, y / l], 0); }
  for (let i = 1; i <= 10; i++) row(k + (1 - k) * i / 10, dir[1], 0);
  for (let i = 1; i <= 5; i++) row(1, dir[1], i / 5 * Math.PI / 2);
  rows.forEach(([t, d, lat], j) => { for (let i = 0; i < S; i++) { const a2 = i / S * Math.PI * 2, c2 = Math.cos(a2) * Math.cos(lat), s2 = Math.sin(a2) * Math.cos(lat), q = Math.sin(lat);
    const n = [-d[1] * c2 + d[0] * q, d[0] * c2 + d[1] * q, s2]; nor.push(...n); pos.push(n[0] * r, n[1] * r, n[2] * r); path.push(t);
    if (j) { const p = (j - 1) * S + i, p2 = (j - 1) * S + (i + 1) % S; idx.push(p, p2, p + S, p2, p2 + S, p + S); } } });
  const g = finish(pos, nor, idx, new Float32Array(pos.length / 3).fill(slot), path); g.boundingSphere = new Sphere(new Vector3(), 1); g.userData.k = k; return g;
}

const cache = new Map();
export const once = (key, make) => { let g = cache.get(key); if (!g) cache.set(key, g = make()); return g; };
