// The solid world: axis-aligned boxes and wedges in a 2 m grid. Rays, sight, and a round body that slides along things without snagging.
// ray/sight ignore `clip` boxes unless asked; bodies are stopped by them. Nothing here knows about players or rounds.
export const STEP = .46, RADIUS = .38, STAND = 1.83, CROUCH = 1.37;
const EPS = .002, CELL = 2, SKIN = 1e-4;
/** How easily a bullet goes through. 0 = never. */
export const PIERCE = { wood: .85, sheet: .85, cloth: 1, plaster: .7, brick: .45, tile: .45, metal: .4, stone: .3, dirt: .2, sandbag: 0 };

export function createWorld(layout) {
  const solids = [];
  const add = (b, ramp) => { const s = { i: solids.length, id: b.id, x0: b.min[0], y0: b.min[1], z0: b.min[2], x1: b.max[0], y1: b.max[1], z1: b.max[2], mat: b.mat || 'plaster', tag: b.tag || (ramp ? 'floor' : 'wall'), clip: b.tag === 'clip', ramp: 0, slope: 0, src: b, seen: 0 };
    if (!(s.x1 > s.x0 && s.y1 > s.y0 && s.z1 > s.z0)) return;
    if (ramp) { s.ramp = { '+x': 1, '-x': 2, '+z': 3, '-z': 4 }[b.dir] || 1; s.slope = (s.y1 - s.y0) / (s.ramp < 3 ? s.x1 - s.x0 : s.z1 - s.z0); }
    solids.push(s); };
  for (const b of layout.boxes || []) add(b, false);
  for (const r of layout.ramps || []) add(r, true);
  let gx0 = Infinity, gz0 = Infinity, gx1 = -Infinity, gz1 = -Infinity;
  for (const s of solids) { gx0 = Math.min(gx0, s.x0); gz0 = Math.min(gz0, s.z0); gx1 = Math.max(gx1, s.x1); gz1 = Math.max(gz1, s.z1); }
  gx0 -= .01; gz0 -= .01; gx1 += .01; gz1 += .01;
  const nx = Math.max(1, Math.ceil((gx1 - gx0) / CELL)), nz = Math.max(1, Math.ceil((gz1 - gz0) / CELL)), cells = Array.from({ length: nx * nz }, () => []);
  const ci = v => Math.max(0, Math.min(nx - 1, Math.floor((v - gx0) / CELL))), ck = v => Math.max(0, Math.min(nz - 1, Math.floor((v - gz0) / CELL)));
  for (const s of solids) for (let i = ci(s.x0 - EPS); i <= ci(s.x1 + EPS); i++) for (let k = ck(s.z0 - EPS); k <= ck(s.z1 + EPS); k++) cells[i + k * nx].push(s);
  let stamp = 0;

  // ---- rays
  let tIn = 0, tOut = 0, hx = 0, hy = 0, hz = 0;
  function test(s, ox, oy, oz, dx, dy, dz) {
    tIn = -Infinity; tOut = Infinity; hx = hy = hz = 0; let a, b;
    if (dx > 1e-9 || dx < -1e-9) { a = (s.x0 - ox) / dx; b = (s.x1 - ox) / dx; if (dx < 0) { const c = a; a = b; b = c; } if (a > tIn) { tIn = a; hx = dx > 0 ? -1 : 1; } if (b < tOut) tOut = b; } else if (ox <= s.x0 || ox >= s.x1) return false;
    if (dy > 1e-9 || dy < -1e-9) { a = (s.y0 - oy) / dy; b = (s.y1 - oy) / dy; if (dy < 0) { const c = a; a = b; b = c; } if (a > tIn) { tIn = a; hx = 0; hy = dy > 0 ? -1 : 1; } if (b < tOut) tOut = b; } else if (oy <= s.y0 || oy >= s.y1) return false;
    if (dz > 1e-9 || dz < -1e-9) { a = (s.z0 - oz) / dz; b = (s.z1 - oz) / dz; if (dz < 0) { const c = a; a = b; b = c; } if (a > tIn) { tIn = a; hx = hy = 0; hz = dz > 0 ? -1 : 1; } if (b < tOut) tOut = b; } else if (oz <= s.z0 || oz >= s.z1) return false;
    if (tIn >= tOut) return false;
    if (s.ramp) { // below the slope: y - y0 - slope * along <= 0
      let along, da; if (s.ramp === 1) { along = ox - s.x0; da = dx; } else if (s.ramp === 2) { along = s.x1 - ox; da = -dx; } else if (s.ramp === 3) { along = oz - s.z0; da = dz; } else { along = s.z1 - oz; da = -dz; }
      const f0 = oy - s.y0 - s.slope * along, ft = dy - s.slope * da;
      if (ft > 1e-9) { a = -f0 / ft; if (a < tOut) tOut = a; }
      else if (ft < -1e-9) { a = -f0 / ft; if (a > tIn) { tIn = a; const l = 1 / Math.hypot(1, s.slope); hy = l; hx = s.ramp === 1 ? -s.slope * l : s.ramp === 2 ? s.slope * l : 0; hz = s.ramp === 3 ? -s.slope * l : s.ramp === 4 ? s.slope * l : 0; } }
      else if (f0 > 0) return false;
      if (tIn >= tOut) return false;
    }
    return true;
  }
  let bT = 0, bO = 0, bS = null, bnx = 0, bny = 0, bnz = 0;
  // mode 0 nearest, 1 any, 2 collect into `list`
  function cast(ox, oy, oz, dx, dy, dz, max, clips, mode, list) {
    bS = null; bT = max; const st = ++stamp;
    // clip the walk to the grid
    let t0 = 0, t1 = max;
    if (dx > 1e-9 || dx < -1e-9) { let a = (gx0 - ox) / dx, b = (gx1 - ox) / dx; if (a > b) { const c = a; a = b; b = c; } if (a > t0) t0 = a; if (b < t1) t1 = b; } else if (ox < gx0 || ox > gx1) return false;
    if (dz > 1e-9 || dz < -1e-9) { let a = (gz0 - oz) / dz, b = (gz1 - oz) / dz; if (a > b) { const c = a; a = b; b = c; } if (a > t0) t0 = a; if (b < t1) t1 = b; } else if (oz < gz0 || oz > gz1) return false;
    if (t0 > t1) return false;
    let i = ci(ox + dx * t0), k = ck(oz + dz * t0);
    const si = dx > 1e-9 ? 1 : dx < -1e-9 ? -1 : 0, sk = dz > 1e-9 ? 1 : dz < -1e-9 ? -1 : 0;
    const tdx = si ? CELL / Math.abs(dx) : Infinity, tdz = sk ? CELL / Math.abs(dz) : Infinity;
    let tx = si ? (gx0 + (i + (si > 0 ? 1 : 0)) * CELL - ox) / dx : Infinity, tz = sk ? (gz0 + (k + (sk > 0 ? 1 : 0)) * CELL - oz) / dz : Infinity;
    for (;;) {
      const c = cells[i + k * nx];
      for (let n = 0; n < c.length; n++) { const s = c[n]; if (s.seen === st) continue; s.seen = st; if (s.clip && !clips) continue;
        if (!test(s, ox, oy, oz, dx, dy, dz)) continue;
        if (mode === 2) { if (tOut > 1e-6 && tIn < max) list.push({ t: tIn, out: tOut, s, nx: hx, ny: hy, nz: hz }); continue; }
        if (tIn < -1e-6 || tIn >= bT) continue;         // starting inside something never counts as hitting it
        if (mode === 1) return true;
        bT = tIn; bO = tOut; bS = s; bnx = hx; bny = hy; bnz = hz; }
      const te = Math.min(tx, tz); if (te > t1 || (bS && bT <= te)) break;
      if (tx < tz) { i += si; tx += tdx; if (i < 0 || i >= nx) break; } else { k += sk; tz += tdz; if (k < 0 || k >= nz) break; }
    }
    return !!bS;
  }
  /** Nearest hit, direction must be unit length. `out` is where the ray would leave that solid. */
  function ray(ox, oy, oz, dx, dy, dz, max = 200, opts) {
    if (!cast(ox, oy, oz, dx, dy, dz, max, !!(opts && opts.clips), 0)) return null;
    return { t: bT, out: bO, x: ox + dx * bT, y: oy + dy * bT, z: oz + dz * bT, nx: bnx, ny: bny, nz: bnz, box: bS.src, mat: bS.mat, tag: bS.tag };
  }
  /** Every solid along the ray, near to far: [{t, out, s, nx,ny,nz}] for wallbangs. */
  function pierce(ox, oy, oz, dx, dy, dz, max = 200) { const l = []; cast(ox, oy, oz, dx, dy, dz, max, false, 2, l); return l.sort((a, b) => a.t - b.t); }
  /** Walls only: true when nothing solid is between a and b. */
  function clear(ax, ay, az, bx, by, bz) { const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz); if (l < 1e-6) return true; return !cast(ax, ay, az, dx / l, dy / l, dz / l, l - 1e-4, false, 1); }
  /** What eyes use: walls AND smoke. The match plugs its smoke in through `world.smoke` (density along a segment). */
  function sight(ax, ay, az, bx, by, bz) { return clear(ax, ay, az, bx, by, bz) && (!W.smoke || W.smoke(ax, ay, az, bx, by, bz) < W.smokeLimit); }

  // ---- bodies: an upright cylinder. Rule that keeps everything sane: a move that cannot end in free space is refused.
  const near = []; let nearN = 0;
  function gather(x, z, r) { const st = ++stamp; nearN = 0; const i1 = ci(x + r), k1 = ck(z + r);
    for (let i = ci(x - r); i <= i1; i++) for (let k = ck(z - r); k <= k1; k++) { const c = cells[i + k * nx]; for (let n = 0; n < c.length; n++) { const s = c[n]; if (s.seen === st) continue; s.seen = st; if (s.x0 < x + r && s.x1 > x - r && s.z0 < z + r && s.z1 > z - r) near[nearN++] = s; } } }
  const topAt = (s, x, z) => { if (!s.ramp) return s.y1; let u = s.ramp === 1 ? x - s.x0 : s.ramp === 2 ? s.x1 - x : s.ramp === 3 ? z - s.z0 : s.z1 - z; const h = s.y0 + s.slope * u; return h < s.y0 ? s.y0 : h > s.y1 ? s.y1 : h; };
  const over = (s, x, z, r) => { const dx = x - (x < s.x0 ? s.x0 : x > s.x1 ? s.x1 : x), dz = z - (z < s.z0 ? s.z0 : z > s.z1 ? s.z1 : z); return dx * dx + dz * dz < r * r; };
  // is this solid a wall for a body whose feet are at y?
  const walls = (s, x, y, z, h) => y + h > s.y0 + EPS && topAt(s, x, z) > y + (s.ramp ? STEP : EPS);
  function freeAt(x, y, z, r, h) { for (let n = 0; n < nearN; n++) { const s = near[n]; if (walls(s, x, y, z, h) && over(s, x, z, r)) return false; } return true; }
  let sx = 0, sz = 0, sn = 0; const sN = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  function slide(x, y, z, tx, tz, r, h) {
    sn = 0; let px = tx, pz = tz;
    for (let it = 0; it < 6; it++) {
      let deep = 0, dnx = 0, dnz = 0;
      for (let n = 0; n < nearN; n++) { const s = near[n]; if (!walls(s, px, y, pz, h)) continue;
        const cx = px < s.x0 ? s.x0 : px > s.x1 ? s.x1 : px, cz = pz < s.z0 ? s.z0 : pz > s.z1 ? s.z1 : pz; let dx = px - cx, dz = pz - cz, d = dx * dx + dz * dz; if (d >= r * r) continue;
        let p; if (d > 1e-10) { d = Math.sqrt(d); p = r - d; dx /= d; dz /= d; }
        else { const a = px - s.x0, b = s.x1 - px, c = pz - s.z0, e = s.z1 - pz, m = Math.min(a, b, c, e); p = m + r; dx = m === a ? -1 : m === b ? 1 : 0; dz = dx ? 0 : m === c ? -1 : 1; }
        if (p > deep) { deep = p; dnx = dx; dnz = dz; } }
      if (!deep) { sx = px; sz = pz; return; }
      px += dnx * (deep + SKIN); pz += dnz * (deep + SKIN); if (sn < 6) { sN[sn * 2] = dnx; sN[sn * 2 + 1] = dnz; sn++; }
    }
    // wedged between things: try one axis at a time, else stay
    if (freeAt(tx, y, z, r, h)) { sx = tx; sz = z; } else if (freeAt(x, y, tz, r, h)) { sx = x; sz = tz; } else { sx = x; sz = z; }
  }
  let gMat = 'dirt', gS = null;
  function support(x, y, z, r) { let g = -Infinity; gS = null; for (let n = 0; n < nearN; n++) { const s = near[n], t = topAt(s, x, z); if (t <= g || t > y + (s.ramp ? STEP + EPS : EPS)) continue; if (over(s, x, z, r)) { g = t; gS = s; } } if (gS) gMat = gS.mat; return g; }
  const kill = b => { for (let i = 0; i < sn; i++) { const nx = sN[i * 2], nz = sN[i * 2 + 1], d = b.vx * nx + b.vz * nz; if (d < 0) { b.vx -= d * nx; b.vz -= d * nz; } } };
  /** body {x,y,z,vx,vy,vz,r?,h,grounded}. Moves it, slides, climbs steps, sticks to stairs going down. Sets grounded, hitWall, floorMat, landV (speed at touchdown or 0), rose (height it was lifted by steps this move). */
  function move(b, dt) {
    const r = b.r || RADIUS, h = b.h || STAND, x0 = b.x, y0 = b.y, z0 = b.z, dx = b.vx * dt, dz = b.vz * dt; b.landV = 0; b.hitWall = false;
    gather(x0, z0, r + Math.abs(dx) + Math.abs(dz) + .1);
    let y = y0;
    if (dx || dz) {
      slide(x0, y, z0, x0 + dx, z0 + dz, r, h);
      if (sn && b.grounded) {                                            // blocked on the ground: would a step up get further?
        const fx = sx, fz = sz; let up = y + STEP; for (let n = 0; n < nearN; n++) { const s = near[n]; if (s.y0 >= y + h - EPS && s.y0 - h < up && over(s, x0, z0, r)) up = s.y0 - h; }
        if (up > y + .02) { slide(x0, up, z0, x0 + dx, z0 + dz, r, h); const g = support(sx, up, sz, r);
          if (g > y + EPS && ((sx - x0) * dx + (sz - z0) * dz) > ((fx - x0) * dx + (fz - z0) * dz) + 1e-7 && freeAt(sx, g, sz, r, h)) { y = g; kill(b); }
          else { slide(x0, y, z0, x0 + dx, z0 + dz, r, h); b.hitWall = true; kill(b); } }
        else { b.hitWall = true; kill(b); }
      } else if (sn) { b.hitWall = true; kill(b); }
      b.x = sx; b.z = sz;
    }
    const g = support(b.x, y, b.z, r);
    if (b.grounded && b.vy <= 0) { if (y - g <= STEP + .01) { y = g; b.vy = 0; } else { b.grounded = false; y += b.vy * dt; if (y <= g) { y = g; b.vy = 0; b.grounded = true; } } }
    else { let ny = y + b.vy * dt;
      if (b.vy > 0) { for (let n = 0; n < nearN; n++) { const s = near[n]; if (s.y0 >= y + h - EPS && s.y0 < ny + h && over(s, b.x, b.z, r)) { ny = Math.max(y, s.y0 - h); b.vy = 0; } } if (ny < g) ny = g; b.grounded = false; }
      else if (ny <= g) { ny = g; b.landV = -b.vy; b.vy = 0; b.grounded = true; }
      y = ny; }
    b.rose = b.grounded && !b.landV ? y - y0 : 0;
    b.y = y;
    if (!freeAt(b.x, y, b.z, r, h)) { b.x = x0; b.y = y0; b.z = z0; b.vx = b.vz = 0; b.rose = 0; if (b.vy > 0) b.vy = 0; b.hitWall = true; gather(x0, z0, r + .1); support(x0, y0, z0, r); }
    if (b.grounded) b.floorMat = gMat;
    return b;
  }
  /** Shove a body sideways, never into anything. */
  function push(b, dx, dz) { const r = b.r || RADIUS, h = b.h || STAND; gather(b.x, b.z, r + Math.abs(dx) + Math.abs(dz) + .1); slide(b.x, b.y, b.z, b.x + dx, b.z + dz, r, h); if (freeAt(sx, b.y, sz, r, h)) { if (b.grounded) { const g = support(sx, b.y, sz, r); if (g > b.y && !freeAt(sx, g, sz, r, h)) return; } b.x = sx; b.z = sz; if (b.grounded) { const g = support(sx, b.y, sz, r); if (g > b.y) b.y = g; } } }
  function fits(x, y, z, h = STAND, r = RADIUS) { gather(x, z, r + .05); return freeAt(x, y, z, r, h); }
  /** Highest surface at or just below y (a little above is fine): -> {y, mat, tag, box} | null */
  function floorAt(x, z, y = 100, up = .5) { gather(x, z, .01); let g = -Infinity, f = null; for (let n = 0; n < nearN; n++) { const s = near[n]; if (s.clip) continue; const t = topAt(s, x, z); if (t > g && t <= y + up && x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) { g = t; f = s; } } return f ? { y: g, mat: f.mat, tag: f.tag, box: f.src } : null; }

  const zones = (layout.zones || []).map(z => ({ ...z, v: Math.max(.01, (z.max[0] - z.min[0]) * (z.max[1] - z.min[1] || 1) * (z.max[2] - z.min[2])) })).sort((a, b) => a.v - b.v);
  function zoneAt(x, y, z) { let best = '', bd = Infinity; for (const o of zones) { const dx = Math.max(o.min[0] - x, 0, x - o.max[0]), dy = Math.max(o.min[1] - .5 - y, 0, y - o.max[1]), dz = Math.max(o.min[2] - z, 0, z - o.max[2]), d = dx * dx + dy * dy * 4 + dz * dz; if (!d) return o.name; if (d < bd) { bd = d; best = o.name; } } return best; }
  const inFlat = (o, p, up) => p.x >= o.min[0] && p.x <= o.max[0] && p.z >= o.min[2] && p.z <= o.max[2] && p.y >= o.min[1] - .6 && p.y <= Math.max(o.max[1], o.min[1]) + up;
  const W = { layout, solids, bounds: layout.bounds, smoke: null, smokeLimit: .7, ray, pierce, sight, clear, move, push, fits, floorAt, zoneAt,
    inBuy: (side, p) => !!(layout.buy && layout.buy[side] && inFlat(layout.buy[side], p, 1)),
    siteAt: p => { for (const s of layout.sites || []) if (inFlat(s, p, 1)) return s.id; return null; } };
  return W;
}
