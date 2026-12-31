// How a soldier moves. Recorded walk/run legs turned towards the way he is going, feet locked while they carry weight, a low crouch written by hand, and an
// upper body built round the gun: the weapon is placed first (butt in the shoulder, barrel where he looks), then both hands are brought to its grips.
// The head is steered on to the simulation's head sphere, so what you see is what you hit. Based on Hold Still's motion.js.
import { clamp, mix, smooth, damp, qeuler, qmul, nlerp, qrot } from './rig.js';
const { sin, cos, PI, min, max, abs, hypot, atan2, exp, sqrt } = Math, TAU = PI * 2, wrap = a => a - TAU * Math.round(a / TAU), frac = x => x - Math.floor(x);
const S = ['Left', 'Right'], SG = { Left: 1, Right: -1 }, ARM = ['Shoulder', 'Arm', 'ForeArm', 'Hand'];
const T1 = [0, 0, 0], T2 = [0, 0, 0], T3 = [0, 0, 0], T4 = [0, 0, 0], T5 = [0, 0, 0], T6 = [0, 0, 0], T7 = [0, 0, 0], Q1 = new Float32Array(4), Q2 = new Float32Array(4), Q3 = new Float32Array(4);
function path(K, t, o) { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[max(0, i - 1)], b = K[i], c = K[i + 1], d = K[min(K.length - 1, i + 2)], u = clamp((t - b[0]) / (c[0] - b[0]), 0, 1), u2 = u * u, u3 = u2 * u;
  for (let k = 1; k < a.length; k++) o[k - 1] = .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u3); return o; }
const YAW = [[0, -.15, 0], [.16, -.62, -.14], [.28, -.25, .0], [.40, .38, .26], [.55, .62, .42], [.95, .1, .1]];
const HAND = [[0, -.27, -.30, .16], [.16, -.34, .08, -.12], [.25, -.32, .20, -.08], [.34, -.24, .27, .20], [.40, -.14, .17, .45], [.50, .06, -.14, .44], [.62, .16, -.36, .26], [.95, -.10, -.40, .22]];
const LEFT = [[0, .20, -.30, .28], [.16, .10, -.06, .44], [.28, .18, -.14, .38], [.42, .27, -.32, .10], [.60, .27, -.38, -.02], [.95, .22, -.42, .12]];
// how each kind of weapon is carried: chest yaw, chest lean, and for guns held off the shoulder the grip's place from the eyes [left, up, ahead]
export const HOLD = {
  rifle: { yaw: -.50, lean: .13, butt: 1, low: [.62, .42] }, smg: { yaw: -.40, lean: .12, butt: 1, low: [.60, .40] },
  pistol: { yaw: -.12, lean: .09, at: [-.045, -.150, .42], low: [.55, .10] }, knife: { yaw: -.30, lean: .16, at: [-.20, -.30, .34], one: 1 },
  nade: { yaw: -.35, lean: .08, at: [-.22, -.30, .30], one: 1 }, bomb: { yaw: 0, lean: .10, at: [0, -.50, .33], two: 1 }, tool: { yaw: 0, lean: .10, at: [-.08, -.42, .34], one: 1 }
};

export class Motion {
  constructor(rig, clips) {
    Object.assign(this, { rig, clips }); this.L = rig.pose(); this.A = rig.pose(); this.B = rig.pose(); this.T = rig.pose(); this.K0 = rig.p0('Hips')[1] / 1.018; // clips were cut on a taller body
    this.t = Math.random() * 9; this.v = 0; this.dir = 0; this.k = 0; this.phase = Math.random(); this.ax = this.az = this.vx = this.vz = 0; this.hc = [0, 0, 0]; this.hA = [0, 0, 0]; this.hB = [0, 0, 0]; this.h1 = [0, 0, 0]; this.air = 0; this.dip = 0; this.dipV = 0; this.act = 0; this.low = 0; this.quiet = 9; this.need = 0; this.hipX = 0; this.hipZ = 0;
    this.kick = 0; this.kickV = 0; this.fl = [0, 0, 0]; this.fv = [0, 0, 0]; this.blind = 0; this.fired = 9; this.thr = -1; this.sw = -1; this.swH = 0; this.dead = null; this.turn = 0; this.yaw = null; this.hold = 'rifle'; this.cyaw = HOLD.rifle.yaw; this.clean = HOLD.rifle.lean; this.gp = [0, 1.4, .3]; this.gq = new Float32Array([0, 0, 0, 1]); this.gun = null; this.lh = [0, 0, 0]; this.lw = 0; this.mag = 0; this.drawK = 1; this.reT = -1; this.settle = 0;
    this.foot = {}; for (const s of S) { const p = rig.p0(s + 'Foot'), b = rig.p0(s + 'ToeBase'); this.foot[s] = { rest: p, ball: [b[0] - p[0], b[1] - p[1], b[2] - p[2]], a: [0, 0, 0], b: [0, 0, 0], w: new Float32Array(4), wb: new Float32Array(4), fy: 0, c: 1, ox: 0, oz: 0, dy: 0, step: 0, lock: null, out: [...p] }; }
    this.headOff = [0, rig.p0('Head')[1], rig.p0('Head')[2]]; this.hc0 = [0, 1.65 - this.headOff[1], .060 - this.headOff[2]]; // from the head joint to the middle of the skull
  }
  e(L, b, x, y = 0, z = 0) { qeuler(L, this.rig.ix[b] * 4, x, y, z); }
  add(L, b, x, y = 0, z = 0) { const i = this.rig.ix[b] * 4; qeuler(Q1, 0, x, y, z); qmul(L, i, L, i, Q1, 0); }
  fingers(L, s, c, trig = 0) { const r = this.rig, F = { a: .14, b: .42, c: .28, t: .16, u: .16, w: .12, n: .55 }, th = r.limbs[s + 'Fingers'][4][0], g = smooth(.4, .95, c), o = 1 - g; th.sp = th.inn * F.n * o; for (let k = 0; k < 4; k++) { const q = k === 0 && trig ? c * .45 : c, a = q * mix(.62 + k * .22, .82 + k * .10, g); r.curl(L, s, k, a * .85 - F.a * o, a * 1.05 - F.b * o, a * .55 - F.c * o); } r.curl(L, s, 4, F.t * o + c * .50 * g, F.u * o + c * .38 * g, F.w * o + c * .45 * g); }

  // ------------------------------------------------------------ legs, upright
  stand(L, hip, H) {
    const { clips, rig, v, foot } = this, c = clips.c, run = smooth(2.0, 3.4, v), mv = smooth(.05, .6, v), back = cos(this.dir) < -.20, d = back ? wrap(this.dir + PI) : this.dir; this.run = run;
    clips.sample('idle', frac(this.t / c.idle.dur), L, hip); if (mv > .001) { const w = back ? 'back' : 'walk'; clips.sample(w, frac((back ? 1 : 1) * this.phase + c[w].phase), this.T, this.h1); for (let i = 0; i < L.length; i += 4) nlerp(L, i, L, i, this.T, i, mv); for (let i = 0; i < 3; i++) hip[i] = mix(hip[i], this.h1[i], mv);
      if (run > .001) { clips.sample('run', back ? frac(c.run.phase + .5 - this.phase) : frac(this.phase + c.run.phase), this.T, this.h1); for (let i = 0; i < L.length; i += 4) nlerp(L, i, L, i, this.T, i, run); for (let i = 0; i < 3; i++) hip[i] = mix(hip[i], this.h1[i], run); } }
    for (let i = 0; i < 3; i++) hip[i] *= this.K0; rig.hip = hip; rig.fk(L); const y = d * mv, cy = cos(y), sy = sin(y), st = this.stretch;
    for (const s of S) { const f = foot[s], g = SG[s], P = rig.p(s + 'Foot', f.a), i = rig.ix[s + 'Foot'] * 4, tb = rig.ix[s + 'ToeBase'] * 3; for (let k = 0; k < 4; k++) f.w[k] = rig.W[i + k]; const low = rig.P[tb + 1] < .058 + .016 * run && P[1] < .19;
      const x = mix(mix(g * .125, f.rest[0] * .55, mv), P[0], .55 * mv), z = P[2] * st, h = mix(f.rest[1], P[1], mv), qx = H.butt ? (g > 0 ? .115 : -.150) : (g > 0 ? .05 : -.06);
      f.a[0] = mix(g * .150, x * cy + z * sy, mv); f.a[2] = mix(qx, z * cy - x * sy, mv); f.a[1] = h; f.fy = mix(H.butt ? (g > 0 ? .02 : -.62) : (g > 0 ? .18 : -.25), y * .85 + g * .06, mv); f.c = low || mv < .3 ? 1 : 0; if (mv < 1) { qeuler(Q1, 0, 0, 0, 0); nlerp(f.w, 0, Q1, 0, f.w, 0, mv); } qeuler(Q1, 0, 0, f.fy, 0); qmul(f.w, 0, Q1, 0, f.w, 0); }
    hip[1] -= mix(.030, .012, mv); return y * .55;
  }
  // ------------------------------------------------------------ legs, crouched: the left foot leads, the right knee hangs near the ground; walking keeps the feet under him
  crouch(hip) {
    const { foot } = this, v = this.v, m = smooth(.05, .5, v), dx = sin(this.dir), dz = cos(this.dir), a = this.lowAmp(), st = .60, w = TAU * this.phase;
    for (const s of S) { const f = foot[s], g = SG[s], u = frac(this.phase + (g > 0 ? 0 : .5)); let k, h = 0, pt = 0; if (u < st) { const e = u / st; k = 1 - 2 * e; pt = .5 * smooth(.62, 1, e) * max(0, dz) - .16 * (1 - smooth(0, .18, e)) * dz; } else { const e = (u - st) / (1 - st); k = -1 + 2 * e * e * (3 - 2 * e); h = sin(PI * e) * (.075 + .03 * abs(dx)); pt = mix(.5 * max(0, dz), -.16 * dz, smooth(.1, .8, e)); }
      f.b[0] = mix(g * .135, g * .115 + dx * a * k, m); f.b[2] = mix(g > 0 ? .17 : -.27, g * .05 + dz * a * k - .05, m); pt = mix(g > 0 ? 0 : .78, pt, m); f.b[1] = f.rest[1] + h * m; if (pt) { const b = f.ball, c = cos(pt), q = sin(pt); f.b[1] += pt > 0 ? b[1] - (b[1] * c - b[2] * q) : .05 * -pt; f.b[2] += pt > 0 ? b[2] - (b[1] * q + b[2] * c) : 0; } f.fyb = mix(g > 0 ? .02 : -.35, dx * .5 * (dz < -.2 ? -1 : 1) + g * .12, m); qeuler(f.wb, 0, pt, f.fyb, 0); f.cb = u < st || m < .5 ? 1 : 0; }
    hip[0] = .018 * sin(w + .5) * m; hip[1] = -.40; hip[2] = -.18; return dx * .35 * m * (dz < -.2 ? -1 : 1);
  }
  lowAmp() { return mix(mix(.14, .30, smooth(.3, 1.9, this.v)), mix(.11, .20, smooth(.3, 1.9, this.v)), abs(sin(this.dir))); }

  // ------------------------------------------------------------ one frame. I = { x, y, z, yaw, pitch, vx, vz, grounded, eyeY, crouch, act, still }
  update(dt, I) {
    const { rig, clips, foot, L, A, B } = this; dt = min(dt, .1); this.t += dt; if (this.dead) return this.fall(dt, I);
    const H = HOLD[this.hold] || HOLD.rifle, cy = cos(I.yaw), sy = sin(I.yaw), lx = I.vx * cy - I.vz * sy, lz = I.vx * sy + I.vz * cy, sp = hypot(lx, lz); this.fired += dt; this.quiet += dt;
    this.v = damp(this.v, sp, 18, dt); if (sp > .12) { const g = atan2(lx, lz); if (this.v < .3) this.dir = g; else { const e = wrap(g - this.dir); this.dir = abs(e) > 2.3 ? g : wrap(this.dir + e * (1 - exp(-13 * dt))); } } const v = this.v;
    this.ax = damp(this.ax, clamp((lx - this.vx) / max(dt, 1e-3), -22, 22), 9, dt); this.az = damp(this.az, clamp((lz - this.vz) / max(dt, 1e-3), -22, 22), 9, dt); this.vx = lx; this.vz = lz; const dyaw = this.yaw === null ? 0 : wrap(I.yaw - this.yaw) / max(dt, 1e-3); this.yaw = I.yaw; this.turn = damp(this.turn, clamp(dyaw, -8, 8), 9, dt);
    const act = I.act ? 1 : 0; this.act = damp(this.act, act, 9, dt); const K = max(clamp(I.crouch, 0, 1), this.act * .22), ks = smooth(0, 1, K); this.air = damp(this.air, I.grounded ? 0 : 1, I.grounded ? 22 : 12, dt);
    this.cyaw = damp(this.cyaw, H.yaw, 12, dt); this.clean = damp(this.clean, H.lean, 12, dt);
    // ground covered per cycle keeps the feet from skating
    const c = clips.c, run = smooth(2.0, 3.4, v), k0 = this.K0, back = cos(this.dir) < -.20 ? .88 : 1, side = 1 - .22 * abs(sin(this.dir)), wk = back < 1 ? c.back : c.walk, sW = wk.stride * k0 * mix(.55, 1.12, smooth(.2, 2.2, v)), sR = c.run.stride * k0 * mix(.95, 1.42, smooth(2.4, 5.6, v)) * back * side; this.stretch = mix(sW / (wk.stride * k0), sR / (c.run.stride * k0), run); const stride = mix(mix(sW, sR, run), 2 * this.lowAmp() / .60, ks); this.phase = frac(this.phase + v / stride * dt * (1 - .75 * this.air));
    // ---- legs
    let hy = 0; if (ks < .999) hy = this.stand(A, this.hA, H); if (ks > .001) { const y = this.crouch(this.hB); hy = mix(hy, y, ks); } const hc = this.hc; for (let i = 0; i < 3; i++) hc[i] = mix(this.hA[i], this.hB[i], ks); if (ks >= .999) for (let i = 0; i < 3; i++) hc[i] = this.hB[i];
    // ---- trunk, written fresh every frame: hips turn with the legs, the chest stays on the gun and carries most of the pitch
    const m = smooth(.1, 1, v), w = TAU * this.phase, p = clamp(I.pitch, -1.35, 1.35), up = max(0, p), dn = max(0, -p), br = sin(this.t * 1.6), bob = cos(w * 2 + .4) * run * m * (1 - ks), sway = sin(w) * m * (1 - ks);
    const f = this.fl, lean = this.clean + .07 * run * cos(this.dir) + clamp(this.az * .007, -.07, .10) + .34 * ks + .06 * this.act, cw = this.cyaw + .06 * sway; const hp = .06 + .05 * run * cos(this.dir) + .22 * ks;
    L.set(A); if (ks > .5) L.set(this.zero || (this.zero = rig.pose()));
    this.e(L, 'Hips', hp + .02 * bob + f[0] * .25, hy + cw * .22 + .10 * sway * (1 - abs(sin(this.dir))), -.045 * cos(w) * run * m - clamp(this.ax * .006, -.08, .08)); const sx = (lean - hp + dn * .40 - up * .26 + f[0]) / 3, syw = (cw - hy - cw * .22) / 3, sz = (clamp(-this.ax * .008, -.12, .12) + f[2]) / 3;
    this.e(L, 'Spine', sx, syw, sz + .02 * cos(w) * run * m); this.e(L, 'Spine1', sx + .006 * br, syw, sz); this.e(L, 'Spine2', sx + .010 * br - .02 * bob, syw + f[1] * .5, sz); for (const s of S) this.e(L, s + 'Shoulder', 0, SG[s] * (H.butt ? -.10 : -.16), SG[s] * (.03 + .012 * br));
    rig.hip = hc; rig.fk(L); this.look(L, p, ks);
    // ---- put the head on the sphere the bullets test
    const h = rig.ix.Head, tx = 0, ty = I.eyeY + .02, tz = .06; qrot(T1, rig.W, h * 4, this.hc0[0], this.hc0[1], this.hc0[2]); const ex = tx - (rig.P[h * 3] + T1[0]), ey = ty - (rig.P[h * 3 + 1] + T1[1]), ez = tz - (rig.P[h * 3 + 2] + T1[2]); hc[0] += ex * .85; hc[2] += ez * .9; hc[1] += ey + .012 * bob; this.dipV = spring(this.dip, this.dipV, 170, 20, dt); this.dip += this.dipV * dt; hc[1] += this.dip;
    // ---- feet
    this.plant(dt, I, cy, sy, ks); rig.hip = hc; rig.fk(L); let need = 0; for (const s of S) { const q = foot[s], a = rig.p(s + 'UpLeg', T5), l = rig.limbs[s + 'Leg'], R = (l.l1 + l.l2) * .995, r = R * R - (q.out[0] - a[0]) ** 2 - (q.out[2] - a[2]) ** 2; if (q.on > .5 || this.air > .5) need = min(need, (r > 0 ? q.out[1] + sqrt(r) : q.out[1]) - a[1]); } this.need = damp(this.need, clamp(need, -.09, 0), 30, dt); hc[1] += this.need; rig.fk(L);
    for (const s of S) { const q = foot[s], g = SG[s], o = q.out, kn = q.yaw; T6[0] = sin(kn) * .8 + g * mix(.12, .30, ks); T6[1] = .1; T6[2] = cos(kn); rig.reach(L, s + 'Leg', o, T6); rig.setW(L, rig.ix[s + 'Foot'], q.w2 || (q.w2 = new Float32Array(4))); const upq = clamp(tilt(q.w2), 0, 1.1) * q.on; this.e(L, s + 'ToeBase', -upq * .85); }
    this.arms(L, dt, I, H, ks, p, run * m); rig.fk(L);
  }
  look(L, p, ks) { const { rig } = this, n = rig.ix.Neck, h = rig.ix.Head, q = Q2, f = this.fl, b = this.blind; qeuler(q, 0, clamp(-p * .72 + .10 + f[0] * .9 + .28 * b, -1, 1.1), (this.cyaw * .35) + f[1] - .3 * b, f[2]); rig.setW(L, n, q); qeuler(q, 0, clamp(-p * .95 + f[0] * 1.4 + .42 * b, -1.15, 1.2), f[1] * 1.6 - .35 * b, (HOLD[this.hold]?.butt ? -.10 : 0) + f[2] * 1.3); /* fk of the head joint first */ const o = rig.off; for (let i = n + 1; i <= h; i++) { if (rig.par[i] !== n) continue; qrot(T7, rig.W, n * 4, o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); for (let k = 0; k < 3; k++) rig.P[i * 3 + k] = rig.P[n * 3 + k] + T7[k]; } rig.setW(L, h, q); }

  // ------------------------------------------------------------ feet: world locks while bearing weight, small steps when turning on the spot
  plant(dt, I, cy, sy, ks) {
    const { foot } = this, still = this.v < .15, wx = (x, z) => I.x + x * cy + z * sy, wz = (x, z) => I.z - x * sy + z * cy; let moving = 0; for (const s of S) if (foot[s].step > 0) moving++;
    for (const s of S) { const f = foot[s], px = mix(f.a[0], f.b[0], ks), py = mix(f.a[1], f.b[1], ks), pz = mix(f.a[2], f.b[2], ks), cc = I.grounded && (ks > .5 ? f.cb : f.c) ? 1 : 0, X = wx(px, pz), Z = wz(px, pz); let lift = 0; f.w2 ||= new Float32Array(4); if (ks <= 0) f.w2.set(f.w); else if (ks >= 1) f.w2.set(f.wb); else nlerp(f.w2, 0, f.w, 0, f.wb, 0, ks); f.on = cc;
      if (!I.grounded) { f.lock = null; f.step = 0; f.ox *= .7; f.oz *= .7; f.dy *= .7; }
      else if (f.step > 0) { f.step -= dt / .24; const u = 1 - max(0, f.step), e = smooth(.05, .95, u); f.ox = f.sx * (1 - e); f.oz = f.sz * (1 - e); f.dy = f.sy * (1 - e); lift = .055 * sin(PI * clamp(u, 0, 1)); if (f.step <= 0) { f.step = 0; f.lock = { x: X, z: Z, y: I.yaw }; } }
      else if (cc) { if (!f.lock) f.lock = { x: X + f.ox, z: Z + f.oz, y: I.yaw + f.dy }; f.ox = f.lock.x - X; f.oz = f.lock.z - Z; f.dy = wrap(f.lock.y - I.yaw); const d = hypot(f.ox, f.oz); if (d > .8) { f.lock = null; f.ox = f.oz = f.dy = 0; } else if (still) { if ((d > .10 || abs(f.dy) > .55) && !moving) { f.step = 1; f.sx = f.ox; f.sz = f.oz; f.sy = f.dy; moving++; } } else if (d > .24) { const q = .24 / d; f.ox *= q; f.oz *= q; f.lock.x = X + f.ox; f.lock.z = Z + f.oz; } if (abs(f.dy) > .9) { f.dy = clamp(f.dy, -.9, .9); f.lock && (f.lock.y = I.yaw + f.dy); } }
      else { f.lock = null; const q = exp(-15 * dt); f.ox *= q; f.oz *= q; f.dy *= q; }
      const o = f.out, a = this.air, g = SG[s]; o[0] = px + f.ox * cy - f.oz * sy; o[2] = pz + f.ox * sy + f.oz * cy; o[1] = py + lift; f.yaw = mix(f.fy, f.fyb || 0, ks) + f.dy; if (f.dy) { qeuler(Q1, 0, 0, f.dy, 0); qmul(f.w2, 0, Q1, 0, f.w2, 0); }
      if (a > .01) { const fz = g > 0 ? .16 : -.20, fy = g > 0 ? .22 : .10; o[0] = mix(o[0], g * .13 + sin(this.dir) * .05, a); o[1] = mix(o[1], f.rest[1] + fy, a); o[2] = mix(o[2], fz, a); qeuler(Q1, 0, g > 0 ? .25 : .75, g * .1, 0); nlerp(f.w2, 0, f.w2, 0, Q1, 0, a); }
      if (this.ground) { const gy = clamp(this.ground(I.x + o[0] * cy + o[2] * sy, I.z - o[0] * sy + o[2] * cy, I.y + .35) - I.y, -.32, .35); f.gy = damp(f.gy || 0, I.grounded ? gy : 0, 20, dt); o[1] += f.gy; } }
  }

  // ------------------------------------------------------------ gun and hands
  // put a palm at p (model space): f = where the fingers point, n = where the palm faces
  palm(L, s, p, pole, f, n, off = .026, wr = .082) { const l = hypot(...f), q = hypot(...n); for (let k = 0; k < 3; k++) T1[k] = p[k] - f[k] / l * wr - n[k] / q * off; const r = this.rig.reach(L, s + 'Arm', T1, pole); this.rig.hand(L, s, f, n); return r; }
  rotv(q, x, y, z, o = [0, 0, 0]) { return qrot(o, q, 0, x, y, z); }
  arms(L, dt, I, H, ks, p, run) {
    const { rig, gp, gq } = this, N = this.nodes, R = rig.p('RightArm'), h = rig.ix.Head, bob = cos(TAU * this.phase * 2 + .4) * run; this.kickV = spring(this.kick, this.kickV, 520, 34, dt); this.kick += this.kickV * dt; for (let k = 0; k < 3; k++) { this.fv[k] = spring(this.fl[k], this.fv[k], 150, 17, dt); this.fl[k] += this.fv[k] * dt; }
    // running with nothing to shoot at, the muzzle comes down across the body
    const busy = this.fired < 1.1 || this.reT >= 0 || this.drawK < 1 || I.scope, lt = !busy && run > .6 && ks < .3 ? 1 : 0; this.low = damp(this.low, lt, busy ? 16 : 5, dt); const lo = this.low, dk = 1 - smooth(0, 1, this.drawK), kk = max(0, this.kick);
    const hd = this.nade, ah = mix(.92, .20, smooth(.3, 1, I.crouch)); /* hands of a man planting or defusing: on the ground if the simulation has him crouched */ let py = p, yw = 0, rl = 0; if (H.low) { py = mix(p, p * .5 - H.low[0] * .75, lo); yw = lo * H.low[1]; } py -= dk * (H.butt ? .95 : 1.1); yw += dk * .25; py += kk * (H.butt ? .55 : 1.4) + bob * .012; const re = this.reT; if (re >= 0) { const e = smooth(0, .12, re) * (1 - smooth(.86, 1, re)); py += .16 * e; rl = -.38 * e; yw += .10 * e; }
    qeuler(gq, 0, -py, yw, rl); const ch = rig.ix.Head * 3, E = [rig.P[ch], rig.P[ch + 1] + .04, rig.P[ch + 2] + .08];
    if (H.butt) { const st = N?.stock || [0, .02, -.3]; this.rotv(gq, st[0], st[1], st[2], T2); const q = [R[0] + .055, R[1] + .012 - .10 * dk - .035 * lo + .008 * bob, R[2] + .060 + .02 * lo - kk * .30]; for (let k = 0; k < 3; k++) gp[k] = q[k] - T2[k]; }
    else { const a = H.at, c = cos(p), s = sin(p), y0 = a[1] - .10 * lo - .28 * dk, z0 = a[2] - .10 * lo - .10 * dk - kk * .5, piv = H.two ? 0 : 1; gp[0] = E[0] + a[0]; gp[1] = E[1] + (piv ? y0 * c + z0 * s : y0) - .02 * ks * (H.one ? 1 : 0) + .008 * bob; gp[2] = E[2] + (piv ? z0 * c - y0 * s : z0); if (H.one && !hd) gp[1] = max(gp[1], .2); }
    // knife: slash across, or a stab
    let kf = null; if (this.sw >= 0) { this.sw += dt / (this.swH ? .75 : .42); if (this.sw >= 1) this.sw = -1; else if (this.hold === 'knife') { const u = this.sw, a = smooth(0, .25, u), b = smooth(.25, .55, u), z = 1 - smooth(.6, 1, u); if (this.swH) { gp[2] += (-.12 * a + .42 * b) * z; gp[1] += (.12 * a - .02 * b) * z; } else { gp[0] += (-.14 * a + .46 * b) * z; gp[2] += (.02 * a + .16 * b) * z; gp[1] += (.12 * a - .10 * b) * z; } qeuler(Q3, 0, .1 * z, (this.swH ? 0 : (-.7 * a + 1.5 * b)) * z, 0); qmul(gq, 0, gq, 0, Q3, 0); } }
    if (this.thr >= 0 || this.pin) return this.throwing(L, dt, I);
    if (this.act > .5) { gp[0] = -.07; gp[1] = ah + .04 + .01 * sin(this.t * 7); gp[2] = mix(.42, .50, ks); }
    // right hand
    const v = (x, y, z) => this.rotv(gq, x, y, z), gR = N?.gripR || [0, 0, 0]; T3[0] = 0; const pr = this.rotv(gq, gR[0], gR[1], gR[2]); for (let k = 0; k < 3; k++) pr[k] += gp[k];
    let fr = v(.10, -.22, 1), nr = v(1, .02, -.12), pol = [-.62, -.70, -.35]; if (this.hold === 'knife') { fr = v(.35, .1, .9); nr = v(.75, -.55, 0); pol = [-.8, -.4, -.5]; } else if (this.hold === 'nade') { fr = v(.25, .55, .8); nr = v(.8, -.1, .5); } else if (this.hold === 'bomb') { pr[0] = gp[0] - .10; pr[1] = gp[1] - .012; fr = v(.25, .05, 1); nr = v(.15, 1, 0); }
    if (this.act > .5) { pr[0] = -.09 + .012 * sin(this.t * 9); pr[1] = ah + .018 * sin(this.t * 11 + 1); pr[2] = mix(.40, .47, ks); fr = [.15, -.55, .8]; nr = [.2, -.8, -.5]; pol = [-.9, .1, -.4]; }
    const bk = this.boltT; if (bk >= 0 && N?.bolt) { this.boltT += dt / .62; const u = this.boltT; if (u > 1) this.boltT = -1; else { const e = smooth(0, .2, u) * (1 - smooth(.8, 1, u)), tr = this.travel * (smooth(.28, .45, u) - smooth(.52, .7, u)), b = this.rotv(gq, N.bolt[0] - .035, N.bolt[1], N.bolt[2] - tr); for (let k = 0; k < 3; k++) pr[k] = mix(pr[k], b[k] + gp[k], e); this.boltK = tr; } } else this.boltK = 0;
    const over = this.palm(L, 'Right', pr, pol, fr, nr); this.fingers(L, 'Right', this.hold === 'bomb' ? .35 : this.act > .5 ? .55 : .92, H.butt || this.hold === 'pistol');
    // left hand: fore-end, or out in front as a guard, or busy with the magazine
    let pl, fl, nl, pm = [.55, -.82, -.05], cu = .72; const gl = N?.gripL;
    if (H.butt || this.hold === 'pistol') { let g = gl || [0, .03, .32]; const pu = this.pumpK || 0; pl = this.rotv(gq, g[0], g[1], g[2] - pu); if (this.hold === 'pistol') { fl = v(-.62, -.12, .78); nl = v(-.80, .08, -.55); cu = .95; } else { fl = v(-.42, .30, .86); nl = v(-.35, .92, -.12); } }
    else if (this.hold === 'bomb') { pl = this.rotv(gq, .10, -.012, 0); fl = v(-.25, .05, 1); nl = v(-.15, 1, 0); cu = .35; } else { pl = [.19 - gp[0], (E[1] - .33) - gp[1], .30 - gp[2]]; fl = [-.45, .45, .75]; nl = [-.6, -.3, -.6]; cu = .55; }
    for (let k = 0; k < 3; k++) pl[k] += gp[k]; this.mag = 0;
    if (re >= 0 && (H.butt || this.hold === 'pistol')) { const m0 = N?.mag || [0, -.02, .1], b0 = N?.bolt || [0, .06, .05], out = this.out || [0, -1, 0], M = this.rotv(gq, m0[0] + out[0] * .07, m0[1] + out[1] * .07, m0[2] + out[2] * .07), Pd = this.rotv(gq, out[0] * .16, out[1] * .16, out[2] * .16), Bt = this.rotv(gq, b0[0] + .03, b0[1] + .01, b0[2]), hp = rig.p('Hips'), be = [hp[0] + .17, hp[1] + .14, hp[2] + .13];
      const a = smooth(.02, .14, re) * (1 - smooth(.66, .76, re)), d1 = smooth(.17, .28, re), bl = smooth(.26, .40, re) * (1 - smooth(.46, .62, re)), d2 = smooth(.58, .68, re), pull = d1 * (1 - d2), rk = this.rack ? smooth(.70, .78, re) * (1 - smooth(.90, .98, re)) : 0, rb = smooth(.78, .83, re) * (1 - smooth(.86, .88, re)) * .05; for (let k = 0; k < 3; k++) { let q = M[k] + Pd[k] * pull + gp[k]; q = mix(q, be[k], bl); pl[k] = mix(pl[k], q, a); pl[k] = mix(pl[k], Bt[k] + gp[k] - (k === 2 ? rb : 0), rk); }
      const e = a; fl = [mix(fl[0], -.35, e), mix(fl[1], .55, e), mix(fl[2], .65, e)]; nl = [mix(nl[0], -.75, e), mix(nl[1], .35, e), mix(nl[2], .4, e)]; this.mag = re > .17 && re < .68 ? (re > .36 && re < .50 ? 2 : 1) : 0; /* 1: in the hand, 2: hidden */ pm = [.6, -.75, -.1]; }
    if (this.act > .5) { pl = [.10 + .015 * sin(this.t * 8 + 2), ah + .016 * sin(this.t * 10), mix(.41, .48, ks)]; fl = [-.2, -.5, .8]; nl = [-.2, -.8, -.5]; pm = [.9, .1, -.4]; cu = .5; }
    const b = smooth(.15, .6, this.blind); if (b > .01) { const q = [E[0] + .045, E[1] + .005, E[2] + .155]; for (let k = 0; k < 3; k++) pl[k] = mix(pl[k], q[k], b); fl = [mix(fl[0], -.85, b), mix(fl[1], .45, b), mix(fl[2], .1, b)]; nl = [mix(nl[0], -.05, b), mix(nl[1], -.1, b), mix(nl[2], -1, b)]; pm = [mix(pm[0], .8, b), mix(pm[1], -.35, b), mix(pm[2], .4, b)]; cu = mix(cu, .25, b); }
    this.palm(L, 'Left', pl, pm, fl, nl); this.fingers(L, 'Left', cu); this.lh[0] = pl[0]; this.lh[1] = pl[1]; this.lh[2] = pl[2];
    if (over > .005 && this.act < .5 && this.hold !== 'bomb') { /* arm too short: bring the gun to the hand */ const w = rig.p('RightHand', T5), l = hypot(...fr), n = hypot(...nr); for (let k = 0; k < 3; k++) gp[k] += (w[k] + fr[k] / l * .082 + nr[k] / n * .026) - pr[k]; }
  }
  // pin out and cocked while held, then over the top
  throwing(L, dt, I) {
    const { rig, gp, gq } = this; if (this.thr >= 0) { this.thr += dt; if (this.thr > .95) { this.thr = -1; } } const t = this.thr, hold = t < 0, tt = hold ? .16 : max(.16, t), w = hold ? 1 : 1 - smooth(.72, .95, t); path(YAW, tt, T5); const yw = T5[0], pt = T5[1]; for (const [b, q] of [['Spine', .3], ['Spine1', .35], ['Spine2', .35]]) this.add(L, b, pt * q * w, yw * q * w); rig.fk(L); const N = rig.p('Neck'), p = clamp(I.pitch, -.9, .9) * .6;
    const at = (K, o) => { path(K, tt, o); const y = o[1] * cos(p) + o[2] * sin(p), z = o[2] * cos(p) - o[1] * sin(p); o[0] += N[0]; o[1] = y + N[1]; o[2] = z + N[2]; return o; }; at(HAND, T6); const r = [...T6], rel = smooth(.30, .44, tt); this.palm(L, 'Right', r, [-.8, mix(-.25, .15, rel), mix(-.45, -.2, rel)], [mix(.15, .10, rel), mix(.75, -.25, rel), mix(-.35, 1, rel)], [mix(.35, .1, rel), mix(.1, -.9, rel), mix(.9, .3, rel)], .02, .07); this.fingers(L, 'Right', mix(.8, .25, smooth(.36, .42, t)));
    at(LEFT, T6); this.palm(L, 'Left', [...T6], [.7, -.6, -.2], [-.1, .35, 1], [-.35, -.8, .2], .02, .07); this.fingers(L, 'Left', .3); for (let k = 0; k < 3; k++) gp[k] = r[k]; qeuler(gq, 0, -.6, -.3, 0); this.gone = t > .40; }

  // ------------------------------------------------------------ things that happen to him
  shot(k = 1) { this.fired = 0; this.kickV += 2.0 * k; }
  hurt(lx, lz, part) { const k = part === 'head' ? 1.5 : part === 'leg' ? .5 : 1; this.fv[0] += lz * 2.6 * k; this.fv[2] += -lx * 2.4 * k; this.fv[1] += (lx > 0 ? -1 : 1) * abs(lx) * 1.6 * k; if (part === 'leg') this.dipV -= .5; }
  // lx, lz: the way the shot was travelling, in his own frame. clip and turn are chosen so the fall follows it
  die(lx, lz, { head = false, clear = null, crouch = 0, seed = Math.random() } = {}) {
    const away = atan2(lx, lz), fwd = abs(away) < PI / 2, L0 = Float32Array.from(this.L), h0 = [...this.hc]; const opts = fwd ? (head ? ['shotB', 'dieF'] : ['dieF', 'shotS', 'shotB']) : (head ? ['knock', 'dieB'] : ['dieB', 'knock', 'dieB']), clip = opts[(seed * opts.length) | 0]; let turn = fwd ? away : wrap(away - PI); if (clear) { for (const q of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3]) { const a = (fwd ? 0 : PI) + turn + q; if (clear(sin(a), cos(a))) { turn += q; break; } } }
    this.dead = { clip, t: 0, turn, L0, h0, crouch, tw: (seed * 7 % 1 - .5), roll: (seed * 13 % 1 - .5), rate: { dieF: 1.35, dieB: 1.35, shotS: 1.55, shotB: 1.45, knock: 1.25 }[clip] * (head ? 1.15 : 1), vx: this.vx, vz: this.vz, lift: 0, dx: 0, dz: 0 }; return clip; }
  fall(dt, I) {
    const D = this.dead, { rig, clips, L, T } = this, c = clips.c[D.clip], hc = this.hc; D.t += dt; if (D.done) return; const u = clamp((D.t * D.rate + (D.clip === 'shotS' ? .10 : .05)) / c.dur, 0, 1), w = smooth(0, .16, D.t), z = smooth(.45, 1, u), e = 1 - exp(-3.2 * D.t); clips.sample(D.clip, u, T, this.h1);
    // round every body differently: a twist through the trunk, one knee drawn up, arms not matching
    for (const s of S) this.fingers(T, s, mix(.8, .45, z)); this.add(T, 'Spine1', 0, D.tw * .45 * z, D.roll * .25 * z); this.add(T, 'Neck', 0, D.tw * .7 * z, D.roll * .3 * z); this.add(T, 'Head', 0, D.tw * .9 * z, D.roll * .3 * z); this.add(T, 'RightUpLeg', 0, 0, -(.10 + .22 * abs(D.tw)) * z); this.add(T, 'LeftUpLeg', 0, 0, (.06 + .25 * abs(D.roll)) * z); const bent = (D.clip === 'dieF' || D.clip === 'shotB' || D.clip === 'shotS') ? 1 : -1; this.add(T, D.tw > 0 ? 'LeftArm' : 'RightArm', 0, 0, (D.tw > 0 ? 1 : -1) * .35 * z * abs(D.roll * 2)); if (bent < 0) this.add(T, D.roll > 0 ? 'LeftForeArm' : 'RightForeArm', -.5 * z * abs(D.tw), 0, 0);
    qeuler(Q1, 0, 0, D.turn * smooth(0, .55, u), 0); qmul(T, 0, Q1, 0, T, 0); for (let i = 0; i < L.length; i += 4) nlerp(L, i, D.L0, i, T, i, w); const cy = cos(D.turn * smooth(0, .55, u)), sy = sin(D.turn * smooth(0, .55, u)), hx = this.h1[0] * cy + this.h1[2] * sy, hz = this.h1[2] * cy - this.h1[0] * sy, k = this.K0; hc[0] = mix(D.h0[0], hx * k + D.vx * .10 * e, smooth(0, .4, D.t)); hc[2] = mix(D.h0[2], hz * k + D.vz * .10 * e, smooth(0, .4, D.t)); hc[1] = mix(D.h0[1], this.h1[1] * k, D.crouch > .3 ? smooth(0, .55, u) : w); if (D.crouch > .3) hc[1] = min(hc[1], mix(D.h0[1], -.86 * k, smooth(0, .5, u)) + .02);
    rig.hip = hc; rig.fk(L);
    // no part of him goes through the floor, and in the end the lowest part touches it
    let lowest = 9; const gnd = this.ground, Cy = cos(I.yaw), Sy = sin(I.yaw); for (const [b, r] of SOLID) { const i = rig.ix[b] * 3; let g = 0; if (gnd) g = clamp(gnd(I.x + rig.P[i] * Cy + rig.P[i + 2] * Sy, I.z - rig.P[i] * Sy + rig.P[i + 2] * Cy, I.y + .5) - I.y, -.5, .5); lowest = min(lowest, rig.P[i + 1] - r - g); } const want = lowest < 0 ? -lowest : -lowest * z; D.lift = lowest < 0 ? max(damp(D.lift, want, 40, dt), want) : damp(D.lift, want, 14, dt); hc[1] += D.lift; rig.fk(L);
    for (const s of S) { rig.p(s + 'Foot', T5); const g = .075; if (T5[1] > g && z > 0) { T5[1] = mix(T5[1], g, z); T6[0] = SG[s] * .5; T6[1] = bent > 0 ? -1 : 1; T6[2] = 0; rig.reach(L, s + 'Leg', T5, T6); } rig.p(s + 'Hand', T5); if (z > 0 && T5[1] > .16) { T5[1] = mix(T5[1], .06, z * .9); T6[0] = SG[s]; T6[1] = .1; T6[2] = -.2; rig.reach(L, s + 'Arm', T5, T6); } } rig.fk(L);
    if (D.t > 3) D.done = true;
  }
  revive() { this.dead = null; this.v = 0; this.yaw = null; this.blind = 0; this.fl.fill(0); this.fv.fill(0); this.kick = this.kickV = 0; this.thr = this.sw = this.reT = this.boltT = -1; this.pin = false; for (const s of S) { const f = this.foot[s]; f.ox = f.oz = f.dy = 0; f.lock = null; f.step = 0; } }
}
const spring = (x, v, k, c, dt) => (v - x * k * dt) / (1 + c * dt + k * dt * dt); // implicit: stays calm at any frame time
const tilt = q => Math.asin(clamp(2 * (q[3] * q[0] - q[1] * q[2]), -1, 1));
const SOLID = [['Head', .085], ['Neck', .07], ['Spine2', .135], ['Spine1', .13], ['Hips', .135], ['LeftArm', .07], ['RightArm', .07], ['LeftForeArm', .045], ['RightForeArm', .045], ['LeftHand', .035], ['RightHand', .035], ['LeftHandMiddle3', .012], ['RightHandMiddle3', .012], ['LeftUpLeg', .11], ['RightUpLeg', .11], ['LeftLeg', .065], ['RightLeg', .065], ['LeftFoot', .055], ['RightFoot', .055], ['LeftToeBase', .03], ['RightToeBase', .03]];
