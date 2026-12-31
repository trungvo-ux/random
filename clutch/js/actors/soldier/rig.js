// (From Hold Still, ../jungle.) A small pose engine. Rotations are kept as "model-axis deltas from the bind pose" (X = wearer's left, Y up, Z forward) for every bone, so clips, hand-written
// poses and IK all speak the same language and can be blended. Everything lives in flat arrays: no garbage per frame.
const { sqrt, sin, cos, acos, min, max, abs, hypot } = Math;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// quaternion helpers on [x,y,z,w] slices
export function qmul(o, i, a, j, b, k) { const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3];
  o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; }
export function qinvmul(o, i, a, j, b, k) { const ax = -a[j], ay = -a[j + 1], az = -a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3];
  o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; }
export function qrot(o, q, j, x, y, z) { const a = q[j], b = q[j + 1], c = q[j + 2], w = q[j + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx; return o; }
export function qeuler(o, i, x, y, z) { // yaw (Y), then pitch (X), then roll (Z)
  const a = sin(x / 2), b = cos(x / 2), c = sin(y / 2), d = cos(y / 2), e = sin(z / 2), f = cos(z / 2); o[i] = a * d * f + b * c * e; o[i + 1] = b * c * f - a * d * e; o[i + 2] = b * d * e - a * c * f; o[i + 3] = b * d * f + a * c * e; return o; }
export function nlerp(o, i, a, j, b, k, t) { let s = a[j] * b[k] + a[j + 1] * b[k + 1] + a[j + 2] * b[k + 2] + a[j + 3] * b[k + 3] < 0 ? -t : t, u = 1 - t, x = a[j] * u + b[k] * s, y = a[j + 1] * u + b[k + 1] * s, z = a[j + 2] * u + b[k + 2] * s, w = a[j + 3] * u + b[k + 3] * s, l = 1 / (hypot(x, y, z, w) || 1); o[i] = x * l; o[i + 1] = y * l; o[i + 2] = z * l; o[i + 3] = w * l; }
const norm = v => { const l = 1 / (hypot(v[0], v[1], v[2]) || 1); v[0] *= l; v[1] *= l; v[2] *= l; return v; };
const cross = (o, a, b) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// rotation taking the frame (d0, h0) on to (d, h); both pairs orthonormal
const m = new Float64Array(9), e0 = [0, 0, 0], e1 = [0, 0, 0];
export function qframes(o, i, d0, h0, d, h) { cross(e0, d0, h0); cross(e1, d, h); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m[r * 3 + c] = d[r] * d0[c] + h[r] * h0[c] + e1[r] * e0[c];
  const t = m[0] + m[4] + m[8]; let x, y, z, w; if (t > 0) { const s = sqrt(t + 1) * 2; w = s / 4; x = (m[7] - m[5]) / s; y = (m[2] - m[6]) / s; z = (m[3] - m[1]) / s; }
  else if (m[0] > m[4] && m[0] > m[8]) { const s = sqrt(1 + m[0] - m[4] - m[8]) * 2; w = (m[7] - m[5]) / s; x = s / 4; y = (m[1] + m[3]) / s; z = (m[2] + m[6]) / s; }
  else if (m[4] > m[8]) { const s = sqrt(1 + m[4] - m[0] - m[8]) * 2; w = (m[2] - m[6]) / s; x = (m[1] + m[3]) / s; y = s / 4; z = (m[5] + m[7]) / s; } else { const s = sqrt(1 + m[8] - m[0] - m[4]) * 2; w = (m[3] - m[1]) / s; x = (m[2] + m[6]) / s; y = (m[5] + m[7]) / s; z = s / 4; }
  o[i] = x; o[i + 1] = y; o[i + 2] = z; o[i + 3] = w; }

export class Rig {
  constructor(bones) { // bones: three Bones, bind pose, any order
    const root = bones.find(b => b.name === 'Hips'); this.bones = []; const walk = b => { if (b.isBone) this.bones.push(b); b.children.forEach(walk); }; walk(root);
    const n = this.n = this.bones.length; this.ix = {}; this.bones.forEach((b, i) => this.ix[b.name] = i); this.par = this.bones.map(b => this.bones.indexOf(b.parent));
    this.R0 = new Float32Array(n * 4); this.P0 = new Float32Array(n * 3); this.W = new Float32Array(n * 4); this.P = new Float32Array(n * 3); this.off = new Float32Array(n * 3); this.hip = [0, 0, 0];
    const v = [0, 0, 0]; this.bones.forEach((b, i) => { const q = b.quaternion.toArray(), p = this.par[i]; if (p < 0) { this.R0.set(q, 0); this.P0.set(b.position.toArray(), 0); } else { qmul(this.R0, i * 4, this.R0, p * 4, q, 0); qrot(v, this.R0, p * 4, b.position.x, b.position.y, b.position.z); for (let k = 0; k < 3; k++) { this.off[i * 3 + k] = v[k]; this.P0[i * 3 + k] = this.P0[p * 3 + k] + v[k]; } } });
    this.limbs = {}; for (const s of ['Left', 'Right']) { this.limbs[s + 'Leg'] = this.limb(s + 'UpLeg', s + 'Leg', s + 'Foot', [0, 0, 1]); this.limbs[s + 'Arm'] = this.limb(s + 'Arm', s + 'ForeArm', s + 'Hand', null);
      const w = this.p0(s + 'Hand'), a = this.p0(s + 'HandIndex1'), b = this.p0(s + 'HandPinky1'), c = this.p0(s + 'HandMiddle1'), f = norm(sub(c, w)), nrm = norm(cross([0, 0, 0], sub(a, w), sub(b, w))); if (nrm[1] > 0) nrm.forEach((x, i) => nrm[i] = -x); const g = dot(nrm, f); norm(nrm.map((x, i) => nrm[i] = x - f[i] * g) && nrm);
      this.limbs[s + 'Hand'] = { f, n: nrm }; this.limbs[s + 'Fingers'] = ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'].map((nm, k) => [1, 2, 3].map(j => { const i = this.ix[`${s}Hand${nm}${j}`], d = norm(sub(this.p0(`${s}Hand${nm}${j + 1}`), this.p0(`${s}Hand${nm}${j}`))); let to = nrm; if (k === 4) { const side = norm(sub(b, a)); to = norm([nrm[0] * .55 + side[0], nrm[1] * .55 + side[1], nrm[2] * .55 + side[2]]); } const mid0 = norm(sub(this.p0(`${s}HandMiddle2`), c)), sp = j === 1 && k < 4 ? Math.atan2(dot(cross([0, 0, 0], d, mid0), nrm), dot(d, mid0)) * .8 : 0, inn = j === 1 && k === 4 ? Math.atan2(dot(cross([0, 0, 0], d, mid0), nrm), dot(d, mid0)) : 0; return { inn, i, ax: norm(cross([0, 0, 0], d, to)), n: nrm, sp }; })); }
  }
  p0(n) { const i = this.ix[n] * 3; return [this.P0[i], this.P0[i + 1], this.P0[i + 2]]; }
  p(n, o = [0, 0, 0]) { const i = this.ix[n] * 3; o[0] = this.P[i]; o[1] = this.P[i + 1]; o[2] = this.P[i + 2]; return o; }
  limb(a, b, c, pole) { const A = this.p0(a), B = this.p0(b), C = this.p0(c), d1 = norm(sub(B, A)), d2 = norm(sub(C, B)), ac = norm(sub(C, A)); if (!pole) { const t = dot(sub(B, A), ac); pole = norm([B[0] - A[0] - ac[0] * t, B[1] - A[1] - ac[1] * t, B[2] - A[2] - ac[2] * t]); }
    const h = norm(cross([0, 0, 0], ac, pole)), h1 = orth(h, d1), h2 = orth(h, d2); return { a: this.ix[a], b: this.ix[b], c: this.ix[c], l1: len(sub(B, A)), l2: len(sub(C, B)), d1, d2, h1, h2 }; }
  pose() { const L = new Float32Array(this.n * 4); for (let i = 3; i < L.length; i += 4) L[i] = 1; return L; }
  // forward kinematics from bone `from` on (bones are stored parents first)
  fk(L, from = 0) { const { W, P, off, par, P0, n } = this, v = tmp; if (from === 0) { for (let k = 0; k < 4; k++) W[k] = L[k]; for (let k = 0; k < 3; k++) P[k] = P0[k] + this.hip[k]; from = 1; }
    for (let i = from; i < n; i++) { const p = par[i]; qmul(W, i * 4, W, p * 4, L, i * 4); qrot(v, W, p * 4, off[i * 3], off[i * 3 + 1], off[i * 3 + 2]); P[i * 3] = P[p * 3] + v[0]; P[i * 3 + 1] = P[p * 3 + 1] + v[1]; P[i * 3 + 2] = P[p * 3 + 2] + v[2]; } }
  // give bone i the model-space rotation held in q
  setW(L, i, q) { qinvmul(L, i * 4, this.W, this.par[i] * 4, q, 0); for (let k = 0; k < 4; k++) this.W[i * 4 + k] = q[k]; }
  // two-bone reach. t: target for the end joint, pole: direction the middle joint points. Needs fk of the parents. Returns the reach shortfall
  reach(L, name, t, pole) { const b = this.limbs[name], i = b.a * 3, P = this.P, dx = t[0] - P[i], dy = t[1] - P[i + 1], dz = t[2] - P[i + 2], D = hypot(dx, dy, dz) || 1e-4, d = clamp(D, abs(b.l1 - b.l2) + .02, (b.l1 + b.l2) * .9985); D0[0] = dx / D; D0[1] = dy / D; D0[2] = dz / D;
    cross(H, D0, pole); norm(H); cross(Q, H, D0); const c = clamp((b.l1 * b.l1 + d * d - b.l2 * b.l2) / (2 * b.l1 * d), -1, 1), s = sqrt(1 - c * c); for (let k = 0; k < 3; k++) { M1[k] = D0[k] * c + Q[k] * s; mid[k] = P[i + k] + M1[k] * b.l1; end[k] = P[i + k] + D0[k] * d; M2[k] = end[k] - mid[k]; } norm(M2);
    qframes(q4, 0, b.d1, b.h1, M1, H); this.setW(L, b.a, q4); qframes(q4, 0, b.d2, b.h2, M2, H); const bi = b.b * 3, ci = b.c * 3; for (let k = 0; k < 3; k++) { P[bi + k] = mid[k]; P[ci + k] = end[k]; } this.setW(L, b.b, q4); return D - d; }
  // aim a hand: finger direction f and palm normal n in model space; half of the roll goes to the forearm so the wrist does not wring
  hand(L, s, f, n, w = 1) { const h = this.limbs[s + 'Hand'], fa = this.limbs[s + 'Arm'], i = this.ix[s + 'Hand']; F[0] = f[0]; F[1] = f[1]; F[2] = f[2]; norm(F); const g = dot(n, F); N_[0] = n[0] - F[0] * g; N_[1] = n[1] - F[1] * g; N_[2] = n[2] - F[2] * g; norm(N_); qframes(q4, 0, h.f, h.n, F, N_);
    qinvmul(ql, 0, this.W, fa.b * 4, q4, 0); const ax = fa.d2, tw = ql[0] * ax[0] + ql[1] * ax[1] + ql[2] * ax[2], sg = ql[3] < 0 ? -1 : 1, an = 2 * Math.atan2(tw * sg, ql[3] * sg) * .55 * w, s_ = sin(an / 2); qt[0] = ax[0] * s_; qt[1] = ax[1] * s_; qt[2] = ax[2] * s_; qt[3] = cos(an / 2); qmul(q5, 0, this.W, fa.b * 4, qt, 0); this.setW(L, fa.b, q5); this.setW(L, i, q4); }
  curl(L, s, k, a1, a2 = a1, a3 = a2 * .7) { const F3 = this.limbs[s + 'Fingers'][k], a = [a1, a2, a3]; for (let j = 0; j < 3; j++) { const { i, ax, n, sp } = F3[j], sn = sin(a[j] / 2); L[i * 4] = ax[0] * sn; L[i * 4 + 1] = ax[1] * sn; L[i * 4 + 2] = ax[2] * sn; L[i * 4 + 3] = cos(a[j] / 2); if (sp) { const h = sin(sp / 2); qt[0] = n[0] * h; qt[1] = n[1] * h; qt[2] = n[2] * h; qt[3] = cos(sp / 2); qmul(L, i * 4, L, i * 4, qt, 0); } } }
  apply(L) { const { bones, R0, par, n } = this; for (let i = 0; i < n; i++) { const p = par[i]; qmul(q4, 0, L, i * 4, R0, i * 4); if (p >= 0) qinvmul(q4, 0, R0, p * 4, q4, 0); bones[i].quaternion.set(q4[0], q4[1], q4[2], q4[3]); } bones[0].position.set(this.P0[0] + this.hip[0], this.P0[1] + this.hip[1], this.P0[2] + this.hip[2]); }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = v => hypot(v[0], v[1], v[2]), orth = (h, d) => { const g = dot(h, d); return norm([h[0] - d[0] * g, h[1] - d[1] * g, h[2] - d[2] * g]); };
const tmp = [0, 0, 0], D0 = [0, 0, 0], H = [0, 0, 0], Q = [0, 0, 0], M1 = [0, 0, 0], M2 = [0, 0, 0], mid = [0, 0, 0], end = [0, 0, 0], F = [0, 0, 0], N_ = [0, 0, 0], q4 = new Float32Array(4), q5 = new Float32Array(4), ql = new Float32Array(4), qt = new Float32Array(4);

// Recorded clips: sampled into a pose array
export class Clips {
  constructor(json, rig) { this.map = json.bones.map(b => rig.ix[b]); this.k = json.bones.length; this.c = {}; const dec = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new Int16Array(a.buffer); };
    for (const [n, c] of Object.entries(json.clips)) this.c[n] = { ...c, q: Float32Array.from(dec(c.q), x => x / 32767), h: Float32Array.from(dec(c.h), x => x / 1e4) }; }
  // phase 0..1 (loop) or 0..1 (one shot)
  sample(n, t, L, hip) { const c = this.c[n], N = c.n - 1, x = clamp(t, 0, 1) * N, i = min(N - 1, x | 0), f = x - i, k = this.k; for (let b = 0; b < k; b++) nlerp(L, this.map[b] * 4, c.q, (i * k + b) * 4, c.q, ((i + 1) * k + b) * 4, f); for (let j = 0; j < 3; j++) hip[j] = mix(c.h[i * 3 + j], c.h[i * 3 + 3 + j], f); }
}
