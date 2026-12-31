// Things that fly and what they leave behind: throw arc, bounce, blast, blindness, smoke that fills rooms, fire that spreads.
const G = 8.128, REST = .45, RUB = .2, R = .05, SPEED = 17.1, D2R = Math.PI / 180;
export const MODES = { full: 1, medium: .65, under: .3 };
export const SMOKE_LEN = 18, BLOB_R = 1, FIRE_LEN = { atk: 7, def: 5.5 };
const modeK = m => typeof m === 'number' ? m : MODES[m] ?? (m === 'half' || m === 'both' ? .65 : m === 'alt' || m === 'underhand' || m === 'soft' ? .3 : 1);

/** Launch state from a view. from = eye position. */
export function throwFrom(world, from, yaw, pitch, mode, v) {
  const pd = pitch / D2R, p = pitch + 10 * (90 - Math.abs(pd)) / 90 * D2R, s = SPEED * modeK(mode), c = Math.cos(p), dx = Math.sin(yaw) * c, dy = Math.sin(p), dz = Math.cos(yaw) * c;
  let off = .35; const h = world.ray(from.x, from.y, from.z, dx, dy, dz, .42); if (h) off = Math.max(0, h.t - .07);
  return { x: from.x + dx * off, y: from.y + dy * off, z: from.z + dz * off, vx: dx * s + (v ? v.vx * 1.25 : 0), vy: dy * s + (v ? v.vy * 1.25 : 0), vz: dz * s + (v ? v.vz * 1.25 : 0), rest: false };
}
/** Move a small ball one tick. Returns the last surface it touched this tick or null. */
export function stepBall(world, n, dt, g = G, clips = null) {
  if (n.rest) return null; n.vy -= g * dt; let left = dt, touched = null;
  for (let i = 0; i < 4 && left > 1e-6; i++) {
    const s = Math.hypot(n.vx, n.vy, n.vz); if (s < 1e-5) break; const dx = n.vx / s, dy = n.vy / s, dz = n.vz / s, h = world.ray(n.x, n.y, n.z, dx, dy, dz, s * left + R * 2, clips);
    const lim = h ? h.t - R / Math.max(.15, -(dx * h.nx + dy * h.ny + dz * h.nz)) : Infinity;
    if (!h || lim > s * left) { n.x += n.vx * left; n.y += n.vy * left; n.z += n.vz * left; break; }
    const t = Math.max(0, lim); n.x += dx * t; n.y += dy * t; n.z += dz * t; left -= t / s; touched = { mat: h.mat, nx: h.nx, ny: h.ny, nz: h.nz, v: -(n.vx * h.nx + n.vy * h.ny + n.vz * h.nz) };
    const vn = n.vx * h.nx + n.vy * h.ny + n.vz * h.nz, tx = n.vx - vn * h.nx, ty = n.vy - vn * h.ny, tz = n.vz - vn * h.nz, soft = h.ny > .6 && -vn < 1.1, e = soft ? 0 : REST, f = soft ? .86 : 1 - RUB;
    n.vx = tx * f - vn * e * h.nx; n.vy = ty * f - vn * e * h.ny; n.vz = tz * f - vn * e * h.nz;
    if (h.ny > .6 && Math.hypot(n.vx, n.vy, n.vz) < .45) { n.vx = n.vy = n.vz = 0; n.rest = true; break; }
  }
  const b = world.bounds;                                                   // nothing leaves the town: an unseen wall takes the speed out of it
  if (n.x < b.min[0]) { n.x = b.min[0]; n.vx = Math.abs(n.vx) * .2; } else if (n.x > b.max[0]) { n.x = b.max[0]; n.vx = -Math.abs(n.vx) * .2; } if (n.z < b.min[2]) { n.z = b.min[2]; n.vz = Math.abs(n.vz) * .2; } else if (n.z > b.max[2]) { n.z = b.max[2]; n.vz = -Math.abs(n.vz) * .2; }
  return touched;
}
/** Where would this land? -> { lands:{x,y,z}, path:[[x,y,z]...], t }. For previews, bots and the level designer. */
export function predictThrow(world, from, yaw, pitch, mode = 'full', kind = 'smoke', v = null) {
  const n = throwFrom(world, from, yaw, pitch, mode, v), path = [[n.x, n.y, n.z]]; let t = 0;
  while (t < 7) { const h = stepBall(world, n, 1 / 64); t += 1 / 64; if (h || Math.round(t * 64) % 3 === 0) path.push([n.x, n.y, n.z]);
    if (n.rest && kind !== 'he' && kind !== 'flash') break; if ((kind === 'he' || kind === 'flash') && t >= 1.6) break; if (kind === 'fire' && ((h && h.ny > .7) || t >= 2)) break; if (kind === 'smoke' && t > 4.5) break; if (n.y < world.bounds.min[1] - 4) break; }
  path.push([n.x, n.y, n.z]); return { lands: { x: n.x, y: n.y, z: n.z }, path, t };
}

// ---- smoke
const GAP = 1.15, MAXBLOBS = 90, DENS = .23;
export function fillSmoke(world, x, y, z) {
  const f = world.floorAt(x, z, y, .3), y0 = (f ? Math.max(f.y, y - 1.2) : y) + .55, seen = new Map(), blobs = [], open = [];
  const at = (i, j, k) => [x + i * GAP, y0 + j * GAP * .92, z + k * GAP], key = (i, j, k) => (i + 32) + (j + 8) * 64 + (k + 32) * 4096;
  const cost = (i, j, k) => Math.hypot(i, k) + Math.abs(j) * (j < 0 ? .5 : 1.12);
  open.push([0, 0, 0, 0]); seen.set(key(0, 0, 0), 1);
  while (open.length && blobs.length < MAXBLOBS) {
    let b = 0; for (let q = 1; q < open.length; q++) if (open[q][3] < open[b][3]) b = q; const [i, j, k, w] = open.splice(b, 1)[0], [cx, cy, cz] = at(i, j, k);
    const wob = (i * 7 + j * 13 + k * 5) % 5 * .03; blobs.push([cx + wob, cy, cz - wob, BLOB_R]);
    for (const [a, c, d] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) { const ni = i + a, nj = j + c, nk = k + d, kk = key(ni, nj, nk); if (nj > 2 || nj < -3 || seen.has(kk)) continue; const nc = Math.max(w + .35, cost(ni, nj, nk)); if (nc > 6) continue;
      const [ex, ey, ez] = at(ni, nj, nk); if (!world.clear(cx, cy, cz, ex, ey, ez)) continue; seen.set(kk, 1); open.push([ni, nj, nk, nc]); }
  }
  return blobs;
}
export function smokeDensity(smokes, ax, ay, az, bx, by, bz) {
  let sum = 0; const lx = bx - ax, ly = by - ay, lz = bz - az, len = Math.hypot(lx, ly, lz) || 1e-6, dx = lx / len, dy = ly / len, dz = lz / len;
  for (const s of smokes) { if (s.k < .05) continue; let u = Math.max(0, Math.min(len, (s.x - ax) * dx + (s.y - ay) * dy + (s.z - az) * dz)), qx = ax + dx * u - s.x, qy = ay + dy * u - s.y, qz = az + dz * u - s.z; if (qx * qx + qy * qy + qz * qz > s.reach * s.reach) continue;
    let part = 0;
    for (const b of s.blobs) { const cu = (b[0] - ax) * dx + (b[1] - ay) * dy + (b[2] - az) * dz, r = b[3]; if (cu < -r || cu > len + r) continue; const px = ax + dx * cu - b[0], py = ay + dy * cu - b[1], pz = az + dz * cu - b[2], d2 = px * px + py * py + pz * pz; if (d2 >= r * r) continue;
      const half = Math.sqrt(r * r - d2), a = Math.max(0, cu - half), e = Math.min(len, cu + half); if (e <= a) continue; let w = 1; const m = (a + e) / 2, mx = ax + dx * m, my = ay + dy * m, mz = az + dz * m;
      for (const c of s.cleared) if ((mx - c.x) ** 2 + (my - c.y) ** 2 + (mz - c.z) ** 2 < c.r * c.r) w *= 1 - c.k;
      if (w > 0) for (const h of s.holes) { const hx = h.bx - h.ax, hy = h.by - h.ay, hz = h.bz - h.az, hl = hx * hx + hy * hy + hz * hz || 1e-6, v = Math.max(0, Math.min(1, ((mx - h.ax) * hx + (my - h.ay) * hy + (mz - h.az) * hz) / hl)), ox = mx - h.ax - hx * v, oy = my - h.ay - hy * v, oz = mz - h.az - hz * v, hr = h.r * (1 - h.t); if (ox * ox + oy * oy + oz * oz < hr * hr) { w = 0; break; } }
      part += (e - a) * w; }
    sum += part * DENS * s.k * s.k; if (sum > 3) return sum; }
  return sum;
}
export function carve(smokes, ax, ay, az, bx, by, bz, r) {
  const lx = bx - ax, ly = by - ay, lz = bz - az, len = Math.hypot(lx, ly, lz) || 1e-6, dx = lx / len, dy = ly / len, dz = lz / len;
  for (const s of smokes) { const u = (s.x - ax) * dx + (s.y - ay) * dy + (s.z - az) * dz, qx = ax + dx * u - s.x, qy = ay + dy * u - s.y, qz = az + dz * u - s.z, d2 = qx * qx + qy * qy + qz * qz, R2 = s.reach * s.reach; if (d2 > R2) continue; const w = Math.sqrt(R2 - d2), a = Math.max(0, u - w), b = Math.min(len, u + w); if (b <= a) continue;
    s.holes.push({ ax: ax + dx * a, ay: ay + dy * a, az: az + dz * a, bx: ax + dx * b, by: ay + dy * b, bz: az + dz * b, r, t: 0 }); if (s.holes.length > 8) s.holes.shift(); }
}

/** g = the match's inner context: { S, world, emit, hurt, nextId, dt } */
export function stepNades(g, dt) {
  const { S, world, emit } = g;
  for (let i = S.nades.length - 1; i >= 0; i--) { const n = S.nades[i]; n.t += dt; n.px = n.x; n.py = n.y; n.pz = n.z;
    const h = stepBall(world, n, dt); let bang = false;
    if (h && h.v > .7 && n.t - n.lastB > .06) { n.lastB = n.t; emit({ type: 'bounce', nade: n.id, id: n.owner, kind: n.kind, mat: h.mat, v: h.v, x: n.x, y: n.y, z: n.z }); }
    if (n.y < world.bounds.min[1] - 4) { S.nades.splice(i, 1); continue; }
    if (n.kind === 'he' || n.kind === 'flash') bang = n.t >= 1.6; else if (n.kind === 'smoke') bang = (n.rest && n.t > .4) || n.t > 4.5; else bang = (h && h.ny > .7) || n.t >= 2;
    if (!bang) continue; S.nades.splice(i, 1);
    if (n.kind === 'he') blast(g, n); else if (n.kind === 'flash') flash(g, n); else if (n.kind === 'smoke') bloom(g, n); else ignite(g, n);
  }
  for (let i = S.smokes.length - 1; i >= 0; i--) { const s = S.smokes[i]; s.t += dt; if (s.t >= s.len) { S.smokes.splice(i, 1); continue; } s.k = Math.min(1, s.t, (s.len - s.t) / 2);
    for (let j = s.holes.length - 1; j >= 0; j--) { s.holes[j].t += dt / .8; if (s.holes[j].t >= 1) s.holes.splice(j, 1); }
    for (let j = s.cleared.length - 1; j >= 0; j--) { const c = s.cleared[j]; c.t += dt; c.k = Math.min(1, 3.5 - c.t); if (c.t >= 3.5) s.cleared.splice(j, 1); } }
  for (let i = S.fires.length - 1; i >= 0; i--) { const f = S.fires[i]; f.t += dt; const out = f.t >= f.len || S.smokes.some(s => touches(s, f));
    if (out) { S.fires.splice(i, 1); emit({ type: 'fireOut', fire: f.id, smoke: f.t < f.len, x: f.x, y: f.y, z: f.z }); continue; }
    const front = 3.4 * Math.min(1, f.t / 1.5) + .2, end = Math.min(1, (f.len - f.t) / .8); for (let c = 0; c < f.cells.length; c++) f.cells[c][3] = Math.max(0, Math.min(1, (front - f.far[c]) * 2)) * end; }
  for (const p of S.players) { let f = null; if (p.alive) for (const q of S.fires) { if (Math.abs(q.x - p.x) > 6.5 || Math.abs(q.z - p.z) > 6.5) continue; for (const c of q.cells) if (c[3] > .3 && Math.abs(c[1] - p.y) < 1 && (c[0] - p.x) ** 2 + (c[2] - p.z) ** 2 < .4) { f = q; break; } if (f) break; }
    if (!f) { p.burnT = Math.max(0, p.burnT - dt * 2); p.burnA = 0; continue; }
    const by = S.players[f.owner]; if (by && by.side === p.side && by !== p) continue;
    p.burnT = Math.min(1, p.burnT + dt); p.burnA += (8 + 32 * p.burnT) * dt; p.burnTick += dt; if (p.burnTick >= .2) { p.burnTick = 0; const d = Math.floor(p.burnA); p.burnA -= d; if (d > 0) g.hurt(p, by, 'fire', [{ part: 'leg', raw: d }], 1, { x: p.x, y: p.y + .3, z: p.z, dx: 0, dy: 1, dz: 0, plain: true }); } }
}
const touches = (s, f) => { if (s.k < .08 || Math.abs(s.x - f.x) > 10 || Math.abs(s.z - f.z) > 10) return false; for (const b of s.blobs) for (const c of f.cells) if ((b[0] - c[0]) ** 2 + (b[1] - c[1] - .4) ** 2 + (b[2] - c[2]) ** 2 < 1.2) return true; return false; };

function blast({ S, world, emit, hurt }, n) {
  emit({ type: 'boom', kind: 'he', id: n.owner, nade: n.id, x: n.x, y: n.y, z: n.z }); const by = S.players[n.owner], y = n.y + .1;
  for (const s of S.smokes) if (s.blobs.some(b => (b[0] - n.x) ** 2 + (b[1] - n.y) ** 2 + (b[2] - n.z) ** 2 < 6.25)) { s.cleared.push({ x: n.x, y: n.y + .4, z: n.z, r: 3, t: 0, k: 1 }); if (s.cleared.length > 4) s.cleared.shift(); }
  for (const p of S.players) { if (!p.alive || (p.side === by.side && p !== by)) continue; const cy = p.y + p.eyeY * .72, dx = p.x - n.x, dy = cy - y, dz = p.z - n.z, d = Math.hypot(dx, dy, dz); if (d > 8.9) continue;
    if (!world.clear(n.x, y, n.z, p.x, cy, p.z) && !world.clear(n.x, y, n.z, p.x, p.y + p.eyeY, p.z)) continue; const raw = 98 * Math.exp(-d * d / 18); if (raw >= 1) hurt(p, by, 'he', [{ part: 'chest', raw }], .575, { x: p.x, y: cy, z: p.z, dx: dx / (d || 1), dy: dy / (d || 1), dz: dz / (d || 1) }); }
}
const FULL = [1.9, .45, .1, 0], FADE = [3, 1.4, .7, .3];
export function flashEffect(p, x, y, z) {
  const ex = p.x, ey = p.y + p.eyeY, ez = p.z, dx = x - ex, dy = y - ey, dz = z - ez, d = Math.hypot(dx, dy, dz) || 1e-6, cp = Math.cos(p.pitch), dot = (Math.sin(p.yaw) * cp * dx + Math.sin(p.pitch) * dy + Math.cos(p.yaw) * cp * dz) / d;
  const ang = Math.acos(Math.max(-1, Math.min(1, dot))) / D2R, band = ang < 53 ? 0 : ang < 72 ? 1 : ang < 101 ? 2 : 3, k = Math.max(0, Math.min(1, 1.1 - d / 40)); return { full: FULL[band] * k, fade: FADE[band] * k, k: k * [1, .5, .22, .08][band], band };
}
function flash({ S, world, emit }, n) {
  emit({ type: 'boom', kind: 'flash', id: n.owner, nade: n.id, x: n.x, y: n.y, z: n.z }); const by = S.players[n.owner];
  for (const p of S.players) { if (!p.alive) continue; const ey = p.y + p.eyeY; if (!world.sight(p.x, ey, p.z, n.x, n.y + .06, n.z) && !world.sight(p.x, ey, p.z, n.x, n.y + .35, n.z) && !world.sight(p.x, ey - .1, p.z, n.x + (p.x - n.x) * .05, n.y + .2, n.z + (p.z - n.z) * .05)) continue;
    const e = flashEffect(p, n.x, n.y, n.z), mate = p.side === by.side && p !== by ? .5 : 1; e.full *= mate; e.fade *= mate; if (e.full + e.fade < .08) continue; const b = p.blind;
    b.full = Math.max(b.full, e.full); if (e.fade >= b.fade) { b.fade = e.fade; b.len = e.fade; } b.peak = Math.max(b.k, e.band === 0 ? 1 : e.band === 1 ? .9 : .4); if (e.full > 0) b.k = b.peak; p.flashBy = { id: n.owner, t: S.t + e.full + e.fade }; emit({ type: 'flashed', id: p.id, by: n.owner, k: e.k * mate, full: e.full, fade: e.fade, x: n.x, y: n.y, z: n.z }); }
}
function bloom({ S, world, emit, nextId }, n) {
  const blobs = fillSmoke(world, n.x, n.y, n.z); let reach = 0; for (const b of blobs) reach = Math.max(reach, Math.hypot(b[0] - n.x, b[1] - n.y, b[2] - n.z) + b[3]);
  S.smokes.push({ id: nextId(), x: n.x, y: n.y, z: n.z, t: 0, len: SMOKE_LEN, blobs, k: 0, holes: [], cleared: [], reach, owner: n.owner }); emit({ type: 'boom', kind: 'smoke', id: n.owner, nade: n.id, x: n.x, y: n.y, z: n.z });
}
function ignite({ S, world, emit, nextId }, n) {
  const f = world.floorAt(n.x, n.z, n.y, .3); if (!f || n.y - f.y > 3.5) { emit({ type: 'boom', kind: 'fire', air: true, id: n.owner, nade: n.id, x: n.x, y: n.y, z: n.z }); return; }
  const gap = .8, cells = [], far = [], seen = new Set(['0,0']), open = [[0, 0, f.y, 0]];
  while (open.length && cells.length < 60) { open.sort((a, b) => a[3] - b[3]); const [i, k, y, d] = open.shift(), x = n.x + i * gap, z = n.z + k * gap; cells.push([x, y, z, 0]); far.push(d);
    for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + a, nk = k + c, key = ni + ',' + nk; if (seen.has(key) || Math.hypot(ni, nk) * gap > 3.3) continue; const ex = n.x + ni * gap, ez = n.z + nk * gap, g = world.floorAt(ex, ez, y, .5); if (!g || y - g.y > 1.2 || !world.clear(x, y + .55, z, ex, Math.max(g.y, y) + .55, ez)) continue; seen.add(key); open.push([ni, nk, g.y, d + gap * .85]); } }
  const side = S.players[n.owner].side; S.fires.push({ id: nextId(), t: 0, len: FIRE_LEN[side], x: n.x, y: f.y, z: n.z, cells, far, owner: n.owner }); emit({ type: 'boom', kind: 'fire', id: n.owner, nade: n.id, x: n.x, y: f.y, z: n.z });
}
/** Blindness wears off: solid white while `full`, then eases out. */
export function stepBlind(b, dt) { if (b.full > 0) { b.full = Math.max(0, b.full - dt); b.k = b.peak; } else if (b.fade > 0) { b.fade = Math.max(0, b.fade - dt); const u = b.fade / (b.len || 1); b.k = b.peak * u * (2 - u) ; if (!b.fade) { b.k = 0; b.peak = 0; } } }
