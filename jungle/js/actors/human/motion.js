// How the adventurer moves. Recorded walk/run for the upright gaits; the low stalk, wading, throwing, stooping and dying are written here by hand on top of IK.
import { clamp, mix, smooth, damp, qeuler, qmul, nlerp, qrot } from './rig.js';
const { sin, cos, PI, min, max, abs, hypot, atan2, sign, exp } = Math, TAU = PI * 2, wrap = a => a - TAU * Math.round(a / TAU), frac = x => x - Math.floor(x);
const S = ['Left', 'Right'], SG = { Left: 1, Right: -1 };
// keyed path through 3-vectors with Catmull-Rom tangents: K = [[t, x, y, z], ...]
function path(K, t, o) { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const a = K[max(0, i - 1)], b = K[i], c = K[i + 1], d = K[min(K.length - 1, i + 2)], u = clamp((t - b[0]) / (c[0] - b[0]), 0, 1), u2 = u * u, u3 = u2 * u;
  for (let k = 1; k < a.length; k++) o[k - 1] = .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u3); return o; }

export class Motion {
  constructor(rig, clips, ground) {
    Object.assign(this, { rig, clips, ground }); const n = rig.n; this.L = rig.pose(); this.A = rig.pose(); this.B = rig.pose(); this.C = rig.pose(); this.T = rig.pose();
    this.in = { speed: 0, turn: 0, stance: 'stand', moveX: 0, moveZ: 1, aim: 0, pitch: 0, grounded: true };
    this.t = 0; this.v = 0; this.dir = 0; this.k = 0; this.sw = 0; this.phase = 0; this.aim = 0; this.pitch = 0; this.fp = 0; this.view = 0; this.ax = 0; this.az = 0; this.vx = 0; this.vz = 0; this.turn = 0; this.drop = 0; this.px = null; this.act = null; this.dead = null; this.moving = 0; this.dirv = [0, 1];
    this.h1 = [0, 0, 0]; this.h2 = [0, 0, 0]; this.hipA = [0, 0, 0]; this.hipB = [0, 0, 0]; this.q = new Float32Array(4); this.q2 = new Float32Array(4);
    this.foot = {}; for (const s of S) { const p = rig.p0(s + 'Foot'), b = rig.p0(s + 'ToeBase'); this.foot[s] = { rest: p, ball: [b[0] - p[0], b[1] - p[1], b[2] - p[2]], a: [0, 0, 0], p: [...p], pitch: 0, yaw: 0, c: 1, lock: null, ox: 0, oz: 0, oy: 0, step: 0, gy: 0, slope: 0, w: new Float32Array(4), out: [...p] }; }
    this.spring = { px: 0, pz: 0, vx: 0, vz: 0, hx: 0, hv: 0, cx: 0, cz: 0, cvx: 0, cvz: 0 }; this.restNeck = rig.p0('Neck'); this.restHip = rig.p0('Hips'); this.tw = [0, 0, 0]; this.bones = 'Hips Spine Spine1 Spine2 Neck Head'.split(' ');
    this.ids = this.bones.map(b => rig.ix[b] * 4); this.throwT = -1;
  }
  e(L, bone, x, y = 0, z = 0) { qeuler(L, this.rig.ix[bone] * 4, x, y, z); }
  // add a rotation in the bone's own (model-axis) frame on top of what is there
  add(L, bone, x, y = 0, z = 0) { const i = this.rig.ix[bone] * 4; qeuler(this.q, 0, x, y, z); qmul(L, i, L, i, this.q, 0); }
  // hands, given relative to the neck in a frame that turns with the chest's yaw: tl = [x,y,z], elbow pole, finger dir, palm normal
  arm(L, s, t, pole, f, n) { const r = this.rig, N = r.p('Neck', this.nk || (this.nk = [0, 0, 0])), y = this.chestYaw || 0, c = cos(y), d = sin(y), R = (v, o) => { o[0] = v[0] * c + v[2] * d; o[1] = v[1]; o[2] = v[2] * c - v[0] * d; return o; }; R(t, T1); T1[0] += N[0]; T1[1] += N[1]; T1[2] += N[2]; r.reach(L, s + 'Arm', T1, R(pole, T2)); r.hand(L, s, R(f, T3), R(n, T4)); }
  // first person: a spot in front of the eyes (x left, y up, z ahead), following most of the camera's pitch; blended into t by w. Returned relative to the neck
  eyed(t, x, y, z, w) { if (w <= 0) return t; const p = this.pitch * .72, c = cos(p), d = sin(p); t[0] = mix(t[0], x, w); t[1] = mix(t[1], .126 + y * c + z * d, w); t[2] = mix(t[2], .094 + z * c - y * d, w); return t; }
  // the bind pose is already half curled, so a loose hand opens from it; the grip closes all fingers alike, a loose hand mostly the outer ones
  fingers(L, s, c) { const r = this.rig, F = this.FT || { a: .14, b: .42, c: .28, t: .16, u: .16, w: .12, n: .55 }, th = r.limbs[s + 'Fingers'][4][0], g = smooth(.4, .95, c), o = 1 - g, f = smooth(.98, 1.3, c); /* a fist folds the thumb in; a grip leaves it round the stone */ th.sp = th.inn * (F.n * o + .6 * f); for (let k = 0; k < 4; k++) { const a = c * mix(.62 + k * .22, .82 + k * .10, g); r.curl(L, s, k, a * .85 - F.a * o, a * 1.05 - F.b * o, a * .55 - F.c * o); } r.curl(L, s, 4, F.t * o + c * mix(.50, .9, f) * g, F.u * o + c * mix(.38, .8, f) * g, F.w * o + c * mix(.45, .8, f) * g); }

  // ---------------------------------------------------------------- upright: recorded clips, legs turned towards the way we are going
  stand(L, hip) {
    const { clips, rig, v, foot } = this, c = clips.c, run = smooth(2.1, 3.3, v), mv = smooth(.05, .55, v), back = cos(this.dir) < -.25, d = back ? wrap(this.dir + PI) : this.dir; this.back = back;
    clips.sample('idle', frac(this.t / c.idle.dur), L, hip); if (mv > .001) { const w = back ? 'back' : 'walk', p = frac(this.phase + c[w].phase); clips.sample(w, p, this.T, this.h1); for (let i = 0; i < L.length; i += 4) nlerp(L, i, L, i, this.T, i, mv); for (let i = 0; i < 3; i++) hip[i] = mix(hip[i], this.h1[i], mv);
      if (run > .001) { clips.sample('run', frac(this.phase + c.run.phase), this.T, this.h1); for (let i = 0; i < L.length; i += 4) nlerp(L, i, L, i, this.T, i, run); for (let i = 0; i < 3; i++) hip[i] = mix(hip[i], this.h1[i], run); } }
    // small strides at small speeds: pull the feet and hips towards the standing pose
    this.amp = min(1, mix(clamp(v / 1.15, 0, 1), 1, run));
    // breath, and weight drifting from one leg to the other
    const br = sin(this.t * 1.55), q = 1 - mv; this.add(L, 'Spine2', -.018 * br * (1 + run)); this.add(L, 'Neck', .012 * br); hip[0] += .022 * sin(this.t * .43) * q; this.add(L, 'Hips', 0, 0, -.022 * sin(this.t * .43) * q); this.add(L, 'Spine', 0, 0, .024 * sin(this.t * .43) * q);
    // lean: into speed, into acceleration, into turns; with a pack on the back nobody stands bolt upright
    const lean = .045 + .05 * run + clamp(this.az * .018, -.12, .14); this.add(L, 'Spine', lean * .5, 0, clamp(-this.ax * .012 + this.turn * v * .02, -.1, .1)); this.add(L, 'Spine1', lean * .5); this.add(L, 'Neck', -lean * .6);
    // arms hang closer to the body than the clips', which were made without a pack
    for (const s of S) this.add(L, s + 'Shoulder', 0, 0, SG[s] * .02 * br);
    rig.hip = hip; rig.fk(L); const y = d * mv, cy = cos(y), sy = sin(y);
    for (const s of S) { const f = foot[s], P = rig.p(s + 'Foot', f.a), i = rig.ix[s + 'Foot'] * 4, tb = rig.ix[s + 'ToeBase'] * 3; for (let k = 0; k < 4; k++) f.w[k] = rig.W[i + k]; let x = mix(f.rest[0] * .62, P[0], .85), z = P[2] * mix(this.amp, 1, 1 - mv), h = P[1]; h = mix(h, f.rest[1] + (h - f.rest[1]) * mix(.45, 1, this.amp), mv);
      f.a[0] = x * cy + z * sy; f.a[2] = z * cy - x * sy; f.a[1] = h; f.fy = y * .8; f.c = rig.P[tb + 1] < .053 + .010 * run && P[1] < .17 ? 1 : 0; if (mv < .3) f.c = 1; }
    // hips go a good part of the way, the spine brings the chest back to the front
    if (abs(y) > .001) { const h = y * .52; qeuler(this.q, 0, 0, h, 0); qmul(L, 0, this.q, 0, L, 0); for (const b of ['Spine', 'Spine1', 'Spine2']) this.add(L, b, 0, -h * .33); }
  }
  // ---------------------------------------------------------------- the stalk: low, quiet, any direction. Feet are planted by construction
  stalk(L, hip) {
    const { rig, foot, t } = this, v = this.v, m = smooth(.04, .35, v), dx = sin(this.dir), dz = cos(this.dir), side = abs(dx), a = this.stalkAmp(), st = .62, p = this.phase, w = TAU * p; L.set(this.zero || (this.zero = rig.pose()));
    const br = sin(t * 1.35), q = 1 - m, look = q * (sin(t * .37) * .5 + sin(t * .23 + 1) * .5); let lowest = 0;
    for (const s of S) { const f = foot[s], g = SG[s], u = frac(p + (g > 0 ? 0 : .5)); // 0: just landed
      const bx = g * mix(.140, .108, m), bz = mix(g > 0 ? .13 : -.15, g * .035 * side, m); let k, h = 0, pt = 0;
      if (u < st) { k = 1 - 2 * u / st; const e = u / st; pt = -.20 * (1 - smooth(0, .16, e)) * dz + .62 * smooth(.62, 1, e) * max(0, dz) + .20 * smooth(.7, 1, e) * (1 - max(0, dz)); }
      else { const e = (u - st) / (1 - st), z = e * e * (3 - 2 * e); k = -1 + 2 * mix(z, e * (2 - e), .35); h = sin(PI * min(1, e * 1.04)) ** 1.15 * (.105 + .03 * side); pt = mix(.62 * max(0, dz) + .2 * (1 - max(0, dz)), -.20 * dz, smooth(.1, .8, e)); } // knee high, foot feeling for the ground
      f.a[0] = bx + dx * a * k * m; f.a[2] = bz + dz * a * k * m + .02; f.a[1] = f.rest[1] + h * m; f.fp = mix(g > 0 ? 0 : .48, pt, m); f.fy = g * .16 * mix(1.5, 1, m); f.c = u < st || m < .5 ? 1 : 0; }
    // the pelvis sinks over the loaded leg, drifts across to it and turns with the stride
    const two = cos(w * 2 - .7), one = sin(w + .55); hip[0] = one * .030 * m + .012 * q * sin(t * .4); hip[1] = mix(-.375, -.292, m) - .013 * two * m + .004 * br; hip[2] = -.075 - .02 * m + .008 * cos(w * 2) * m;
    const yw = .13 * cos(w) * m * dz, rl = .045 * one * m; this.e(L, 'Hips', mix(.30, .36, m) + .015 * two * m, yw - .05 * dx * m, -rl);
    this.e(L, 'Spine', .10, -yw * .4, rl * .5 - .03 * dx * m); this.e(L, 'Spine1', .10 + .008 * br, -yw * .6, rl * .4); this.e(L, 'Spine2', .10 + .012 * br - .01 * two * m, -yw * .9 + look * .10, rl * .3); this.e(L, 'Neck', -.22, look * .16, 0); this.e(L, 'Head', -.24, look * .22, 0);
    for (const s of S) this.e(L, s + 'Shoulder', .0, SG[s] * -.16, SG[s] * (-.05 + .015 * br));
    rig.hip = hip; rig.fk(L); this.chestYaw = 0;
    // hands: the left leads, open, parting what hangs in the way; the right rides lower and closer. Each drifts a little behind the body
    const c1 = cos(w - .5) * m, l1 = sin(t * .9) * .008 + sin(t * 2.1) * .003, fw = this.fp, dr = 1 - this.lift; T8[0] = .150 + .012 * one * m; T8[1] = -.285 + .018 * c1 + l1 + .016 * two * m; T8[2] = .285 - .045 * c1;
    this.arm(L, 'Left', this.eyed(T8, .165 + .014 * one * m, -.262 - .20 * dr + .022 * c1 + l1 + .010 * two * m, .47 - .10 * dr - .035 * c1, fw), [.72, -.62, -.35], [mix(-.22, .04, fw), .20, .95], [-.36, -.85, .18]);
    T8[0] = -.205 + .012 * one * m; T8[1] = -.375 - .018 * c1 - l1 + .016 * two * m; T8[2] = .205 + .060 * c1; this.arm(L, 'Right', this.eyed(T8, -.185 + .014 * one * m, -.295 - .19 * dr - .022 * c1 - l1 + .010 * two * m, .43 - .08 * dr + .040 * c1, fw), [-.74, -.60, -.45], [mix(.18, -.02, fw), .06, .97], [.50, -.80, .10]);
    this.fingers(L, 'Left', .30 + .05 * sin(t * .8)); this.fingers(L, 'Right', .50 + .05 * sin(t * .7 + 2));
  }
  stalkAmp() { const s = abs(sin(this.dir)); return mix(mix(.17, .33, smooth(.3, 1.7, this.v)), mix(.12, .19, smooth(.3, 1.5, this.v)), s) * (cos(this.dir) < -.3 ? .8 : 1); }
  // ---------------------------------------------------------------- deep water: breaststroke when moving, treading when not
  swim(L, hip, deep) {
    const { rig, foot, t } = this, m = smooth(.1, .6, this.v), p = this.phase, w = TAU * p; L.set(this.zero || (this.zero = rig.pose())); const pull = smooth(.05, .38, p) * (1 - smooth(.55, .85, p)), kick = smooth(.40, .62, p) * (1 - smooth(.62, 1, p));
    const lean = mix(.18, 1.02, m); hip[0] = 0; hip[1] = deep - .42 - this.restHip[1] + .07 * m + .025 * sin(w) * m + .02 * sin(t * 1.3); hip[2] = -.28 * m; this.e(L, 'Hips', lean); this.e(L, 'Spine', .02); this.e(L, 'Spine1', -.04 - .06 * m); this.e(L, 'Spine2', -.06 - .16 * m * (1 + pull * .5)); this.e(L, 'Neck', -.30 * m - .05); this.e(L, 'Head', -.42 * m - .05); rig.hip = hip; rig.fk(L); this.chestYaw = 0;
    for (const s of S) { const g = SG[s], f = foot[s], tw = t * 2.4 + (g > 0 ? 0 : PI); const sx = mix(.30 + .10 * sin(tw), mix(.09, .46, pull), m), sy = mix(-.26 + .05 * cos(tw), mix(-.05, -.24, pull), m), sz = mix(.27 + .08 * cos(tw), mix(.56, .16, pull) * (1 - .55 * smooth(.42, .58, p) * (1 - smooth(.62, .85, p))) + .05, m);
      this.arm(L, s, [g * sx, sy, sz], [g * .8, -.35, -.4], [g * mix(-.1, .35, pull), -.15, 1 - pull * .6], [g * mix(.1, .3, pull), -.8, -.5 * pull]); this.fingers(L, s, .12);
      const kx = .16 + .14 * kick, up = smooth(.20, .45, p) * (1 - smooth(.45, .62, p)); const hx = rig.p(s + 'UpLeg', T5); f.a[0] = hx[0] + g * mix(.06 + .05 * sin(tw), kx - .12, m); f.a[1] = hx[1] + mix(-.70 + .1 * cos(tw), -.42 - .1 * up, m); f.a[2] = hx[2] + mix(.05 + .14 * sin(tw), -.72 + .34 * up, m); f.fp = mix(.7, 1.35 - .7 * up, m); f.fy = g * .2; f.c = 0; }
  }

  // ---------------------------------------------------------------- one step of time. root = {x, y, z, yaw}
  update(dt, root) {
    const I = this.in, { rig, clips, foot, L } = this; dt = min(dt, .1); this.t += dt;
    // what the body really does beats what we were told: velocity from the root's own travel, in its own frame
    const cy = cos(root.yaw), sy = sin(root.yaw); let ang = atan2(-I.moveX, I.moveZ || 1e-6), sp = I.speed, wx = 0, wz = 0;
    if (this.px !== null && dt > 1e-4) { wx = (root.x - this.px) / dt; wz = (root.z - this.pz) / dt; const g = hypot(wx, wz); if (g < 9 && (g > .03 || this.live)) { this.live = true; sp = g; if (g > .08) { const lx = wx * cy - wz * sy, lz = wx * sy + wz * cy; ang = atan2(lx, lz); } } } this.turnM = this.py === undefined ? 0 : wrap(root.yaw - this.py) / max(dt, 1e-3); this.px = root.x; this.pz = root.z; this.py = root.yaw;
    const v0 = this.v; this.v = damp(this.v, sp, 11, dt); if (sp > .08) { if (this.v < .15) this.dir = ang; const e = wrap(ang - this.dir); this.dir = wrap(this.dir + e * (1 - exp(-9 * dt))); } this.turn = damp(this.turn, abs(this.turnM) < 12 ? this.turnM : 0, 8, dt);
    const nx = sin(this.dir) * this.v, nz = cos(this.dir) * this.v; this.ax = damp(this.ax, clamp((nx - this.vx) / max(dt, 1e-3), -14, 14), 7, dt); this.az = damp(this.az, clamp((nz - this.vz) / max(dt, 1e-3), -14, 14), 7, dt); this.vx = nx; this.vz = nz;
    this.k = damp(this.k, I.stance === 'crouch' ? 1 : 0, 9, dt); this.lift = damp(this.lift || 0, smooth(.12, .7, this.v), this.v > .12 ? 5 : 2.2, dt); /* first person: hands come up to part the leaves, and sink out of sight at rest */ const depth = max(0, -root.y), swim = I.stance === 'swim' || depth > 1.32 ? 1 : 0; this.sw = damp(this.sw, swim, 5, dt); this.aim = damp(this.aim, this.throwT >= 0 ? 1 : I.aim, 12, dt); this.pitch = damp(this.pitch, I.pitch, 18, dt); this.fp = damp(this.fp, this.view, 10, dt);
    const K = smooth(0, 1, this.k), W = smooth(0, 1, this.sw), run = smooth(2.1, 3.3, this.v), wade = smooth(.45, 1.15, depth) * (1 - W);
    // ground covered per cycle: this is what keeps the feet from skating
    const c = clips.c, sWalk = c.walk.stride * mix(.40, 1, clamp(this.v / 1.15, 0, 1)) * mix(1, 1.10, smooth(1.4, 2.1, this.v)), sRun = c.run.stride * mix(.95, 1.55, smooth(2.2, 5.2, this.v)); let stride = mix(mix(sWalk, sRun, run), 2 * this.stalkAmp() / .62, K); stride = mix(stride, 1.15, W); const bk = cos(this.dir) < -.25 && K < .5 && W < .5 ? 1 : 1; this.phase = frac(this.phase + this.v / stride * dt * bk + (W > .5 && this.v < .1 ? dt * .5 : 0));
    // ---- lower layers
    if (K < .999) this.stand(this.A, this.hipA); const fA = {}; for (const s of S) { const f = foot[s]; fA[s] = f.s1 || (f.s1 = { a: [0, 0, 0], w: new Float32Array(4) }); if (K < .999) { fA[s].a[0] = f.a[0]; fA[s].a[1] = f.a[1]; fA[s].a[2] = f.a[2]; fA[s].w.set(f.w); fA[s].fy = f.fy; fA[s].c = f.c; if (f.fy) { qeuler(this.q, 0, 0, f.fy, 0); qmul(fA[s].w, 0, this.q, 0, fA[s].w, 0); } } }
    if (K < .999) { this.fingers(this.A, 'Left', mix(.60, 1.32, run)); this.fingers(this.A, 'Right', mix(.66, 1.32, run)); if (this.fp > .01 || wade > .01) this.standArms(this.A, run, wade); }
    if (K > .001) { this.stalk(this.B, this.hipB); if (K < .999) { for (let i = 0; i < L.length; i += 4) nlerp(L, i, this.A, i, this.B, i, K); for (let i = 0; i < 3; i++) this.hipC(i, mix(this.hipA[i], this.hipB[i], K)); } else { L.set(this.B); for (let i = 0; i < 3; i++) this.hipC(i, this.hipB[i]); } } else { L.set(this.A); for (let i = 0; i < 3; i++) this.hipC(i, this.hipA[i]); }
    for (const s of S) { const f = foot[s], a = fA[s]; qeuler(this.q, 0, f.fp || 0, f.fy || 0, 0); if (K > .001) { const wq = this.q2; if (K < .999) nlerp(wq, 0, a.w, 0, this.q, 0, K); else wq.set(this.q); f.w.set(wq); this.ankle(f, f.fp); for (let i = 0; i < 3; i++) f.p[i] = K < .999 ? mix(a.a[i], f.a[i], K) : f.a[i]; f.cc = K > .5 ? f.c : a.c; } else { f.w.set(a.w); for (let i = 0; i < 3; i++) f.p[i] = a.a[i]; f.cc = a.c; } }
    if (W > .001) { const hs = this.h2; this.swim(this.C, hs, -root.y); for (let i = 0; i < L.length; i += 4) nlerp(L, i, L, i, this.C, i, W); for (let i = 0; i < 3; i++) this.hc[i] = mix(this.hc[i], hs[i], W); for (const s of S) { const f = foot[s]; qeuler(this.q, 0, f.fp, f.fy, 0); nlerp(f.w, 0, f.w, 0, this.q, 0, W); for (let i = 0; i < 3; i++) f.p[i] = mix(f.p[i], f.a[i], W); if (W > .4) f.cc = 0; } }
    rig.hip = this.hc; this.over(L, dt, K, W, run); // actions, aim, head
    // ---- feet on the ground
    this.plant(dt, root, cy, sy, W);
    rig.fk(L); for (const s of S) { const f = foot[s], o = f.out, i = rig.ix[s + 'Foot'], fw = [sin(f.yawOut || 0) * .5, .0, 1]; const kd = 1 - (this.dead ? this.dead.w : 0); if (kd < .02) continue; if (kd < 1) { rig.p(s + 'Foot', T5); for (let j = 0; j < 3; j++) o[j] = mix(T5[j], o[j], kd); }
      if (W > .3) { fw[2] = 1; fw[1] = .8 * W; } fw[0] += SG[s] * mix(.10, .16, K); const lw = this.q2; rig.reach(L, s + 'Leg', o, fw); qeuler(this.q, 0, f.slope * f.cc, 0, 0); qmul(lw, 0, this.q, 0, f.w, 0); if (kd < 1) nlerp(lw, 0, rig.W, i * 4, lw, 0, kd); rig.setW(L, i, lw);
      // toes stay flat while the heel lifts
      const up = clamp(asinUp(lw), 0, 1.1), on = f.cc * (o[1] - f.gy < .22 ? 1 : 0); this.e(L, s + 'ToeBase', -up * .85 * on); }
    this.follow(dt, run); rig.apply(L); rig.fk(L);
  }
  hipC(i, v) { (this.hc || (this.hc = [0, 0, 0]))[i] = v; }
  // heel lift turns about the ball of the foot, not the ankle
  ankle(f, p) { if (!p) return; const b = f.ball, c = cos(p), s = sin(p), y = b[1] * c - b[2] * s, z = b[1] * s + b[2] * c; f.a[1] += p > 0 ? b[1] - y : .06 * -p; f.a[2] += p > 0 ? b[2] - z : 0; }

  // upright arms that matter in first person, or are held clear of the water
  standArms(L, run, wade) { const r = this.rig; r.fk(L); this.chestYaw = 0; const w = TAU * this.phase, m = smooth(.05, .55, this.v), lf = this.fp * mix(m * .35, 1, run);
    for (const s of S) { const g = SG[s], P = r.p(s + 'Hand', T5), N = r.p('Neck', T6), sw = -cos(w) * g; const x = P[0] - N[0], y = P[1] - N[1], z = P[2] - N[2];
      const u = lf * (1 - wade), tx = mix(x, g * mix(.21, .15 - .05 * sw, run), u), ty = mix(y, mix(-.42, -.27 + .13 * sw, run), u), tz = mix(z, mix(.20 + .12 * sw, .27 + .20 * sw, run), u); if (u + wade < .02) continue; const px = mix(tx, g * .27, wade), py = mix(ty, -.20 + .02 * sin(this.t * 1.7 + g), wade), pz = mix(tz, .30 + .05 * sw, wade); T7[0] = px; T7[1] = py; T7[2] = pz; this.eyed(T7, g * (this.span || .2) * (1 - .1 * sw), -.335 + .165 * sw, .34 + .10 * sw, this.fp * run * (1 - wade));
      this.arm(L, s, T7, [g * .55, -.6, -.6], [g * mix(mix(-.12, -.05, run), .1, wade), mix(mix(.25, .5, run) + .3 * sw * run, .15, wade), 1], [-g * mix(1, .25, wade), mix(-.15, -1, wade), 0]); } }

  // ---------------------------------------------------------------- actions and gaze
  over(L, dt, K, W, run) {
    const { rig } = this, hc = this.hc; let bend = 0;
    if (this.act) { const a = this.act; a.t += dt; if (a.t > a.len) this.act = null; else if (a.kind === 'pickup') this.pickupPose(L, a.t / a.len, K); }
    if (this.throwT >= 0) { this.throwT += dt; if (this.throwT > .95) this.throwT = -1; }
    if (this.aim > .004 || this.throwT >= 0) this.throwPose(L, K);
    // the head keeps its eyes on where the camera looks: chin up and down shared by neck and head
    const d = this.dead ? 1 - this.dead.w : 1, busy = this.act ? .35 : 1, p = clamp(-this.pitch, -.9, .95) * d * busy; this.add(L, 'Neck', p * .34); this.add(L, 'Head', p * .42); if (!this.fpHold) { this.add(L, 'Spine2', p * .10 * (1 - this.fp)); }
    this.add(L, 'Head', 0, clamp(this.turn * .10, -.35, .35) * d); this.add(L, 'Neck', 0, clamp(this.turn * .05, -.2, .2) * d);
    if (this.dead) this.deadPose(L, dt);
  }
  startThrow() { const w = this.aim; this.throwT = mix(0, .16, clamp(w, 0, 1)); return .40 - this.throwT; }
  throwPose(L, K) { // t: 0 stone at the hip, .16 cocked behind the ear, .40 let go, .95 done
    const { rig } = this, t = this.throwT, hold = t < 0, a = smooth(0, 1, this.aim), w = hold ? a : 1 - smooth(.68, .95, t), tt = hold ? .16 : t, fp = this.fp;
    const yaw = path(YAW, tt, T5)[0], pit = T5[1]; for (const [b, q] of [['Spine', .3], ['Spine1', .35], ['Spine2', .35]]) this.add(L, b, pit * q * w, yaw * q * w); this.add(L, 'Neck', -pit * .5 * w, -yaw * .6 * w); this.add(L, 'Head', -pit * .4 * w, -yaw * .4 * w);
    this.hc[2] += (tt > .2 ? .07 * smooth(.2, .42, tt) : -.03) * w; rig.fk(L); this.chestYaw = 0; const T = this.T; T.set(L);
    path(HAND, tt, T6); if (fp > .01) { const e = smooth(.22, .12, tt) * fp; this.eyed(T6, -.175, -.20, .50, e); } if (hold) { T6[1] += .008 * sin(this.t * 1.7); T6[0] += .004 * sin(this.t * 1.1); }
    const rel = smooth(.30, .44, tt), Hf = T7; Hf[0] = mix(.15, .10, rel); Hf[1] = mix(.75, -.25, rel); Hf[2] = mix(fp > .5 ? .25 : -.35, 1, rel); this.arm(T, 'Right', T6, [-.8, mix(-.25, .15, rel), mix(-.45, -.2, rel)], Hf, [mix(.35, .1, rel), mix(.1, -.9, rel), mix(.9, .3, rel)]); this.fingers(T, 'Right', mix(.95, .25, smooth(.36, .42, t)));
    path(LEFT, tt, T6); const lw = 1; this.eyed(T6, .17, -.20, .43, fp * smooth(.24, .14, tt)); this.arm(T, 'Left', T6, [.7, -.6, -.2], [-.1, .35, 1], [-.35, -.8, .2]); this.fingers(T, 'Left', .3);
    for (const s of S) for (const b of ['Shoulder', 'Arm', 'ForeArm', 'Hand']) { const i = rig.ix[s + b] * 4; nlerp(L, i, L, i, T, i, s === 'Left' ? w * lw * .9 : w); } for (const s of S) { const a0 = rig.ix[s + 'HandThumb1'], b0 = rig.ix[s + 'HandPinky3']; for (let i = min(a0, b0); i <= max(a0, b0); i++) nlerp(L, i * 4, L, i * 4, T, i * 4, w); }
  }
  pickupPose(L, u, K) { const { rig, hc } = this, dn = smooth(.0, .40, u) * (1 - smooth(.58, 1, u)), g = smooth(.40, .47, u) * (1 - smooth(.8, .95, u)); hc[1] = mix(hc[1], -.47, dn); hc[2] = mix(hc[2], -.13, dn); this.add(L, 'Hips', mix(.42, .15, K) * dn, .10 * dn); this.add(L, 'Spine', .22 * dn); this.add(L, 'Spine1', .20 * dn, .1 * dn); this.add(L, 'Spine2', .16 * dn, .16 * dn); this.add(L, 'Neck', -.20 * dn); this.add(L, 'Head', -.10 * dn);
    rig.fk(L); const T = this.T; T.set(L); this.chestYaw = 0; const N = rig.p('Neck', T5); const tx = -.09, ty = mix(.10, .45, smooth(.55, .9, u)), tz = .46; T6[0] = tx - N[0]; T6[1] = ty - N[1]; T6[2] = tz - N[2]; this.arm(T, 'Right', T6, [-.7, .1, -.7], [.1, -.75, .5], [.15, -.4, -.8]); this.fingers(T, 'Right', mix(.2, .95, g)); T7[0] = .17; T7[1] = -.38; T7[2] = .16; this.arm(T, 'Left', T7, [.7, -.1, -.6], [-.4, -.4, .8], [0, -.9, -.2]); this.fingers(T, 'Left', .5);
    const w = smooth(.03, .34, u) * (1 - smooth(.72, 1, u)); for (const s of S) { for (const b of ['Shoulder', 'Arm', 'ForeArm', 'Hand']) { const i = rig.ix[s + b] * 4; nlerp(L, i, L, i, T, i, s === 'Left' ? w * .85 : w); } const a0 = rig.ix[s + 'HandThumb1'], b0 = rig.ix[s + 'HandPinky3']; for (let i = min(a0, b0); i <= max(a0, b0); i++) nlerp(L, i * 4, L, i * 4, T, i * 4, w); } }
  // ---------------------------------------------------------------- caught
  die(kind) { const k = /caiman|croc|water|drown/.test(kind) ? 'drag' : /anaconda|snake|constrict/.test(kind) ? 'coil' : 'maul'; this.dead = { kind: k, t: 0, w: 0, sink: 0 }; this.act = null; this.throwT = -1; return k === 'coil' ? 3.4 : 2.6; }
  deadPose(L, dt) { const D = this.dead, { rig, clips, hc } = this, T = this.C, h = this.h1; D.t += dt; const t = D.t, clip = D.kind === 'maul' ? 'dieB' : 'dieF', t0 = D.kind === 'coil' ? 1.35 : 0, dur = clips.c[clip].dur * (D.kind === 'maul' ? .72 : .85); D.w = smooth(t0, t0 + .18, t);
    if (D.kind === 'coil') { // arms crushed to the ribs, knees going
      const s = smooth(0, .5, t); hc[1] -= .30 * smooth(.3, 1.35, t); this.add(L, 'Spine', .12 * s + .05 * sin(t * 9) * s, .25 * s * sin(t * 2.3)); this.add(L, 'Spine2', .18 * s, .1 * sin(t * 5) * s, .12 * s); this.add(L, 'Head', -.5 * s + .1 * sin(t * 7) * s, .3 * sin(t * 3) * s); rig.fk(L); this.T.set(L); for (const q of S) { this.arm(this.T, q, [SG[q] * .10, -.24, .20], [SG[q] * .6, -.8, 0], [-SG[q] * .7, .5, .3], [0, .1, -1]); for (const b of ['Shoulder', 'Arm', 'ForeArm', 'Hand']) { const i = rig.ix[q + b] * 4; nlerp(L, i, L, i, this.T, i, s); } } }
    if (D.w <= 0) return; const u = clamp((t - t0) / dur, 0, 1); T.set(L); clips.sample(clip, u, T, h); for (let i = 0; i < L.length; i += 4) nlerp(L, i, L, i, T, i, D.w); for (let i = 0; i < 3; i++) hc[i] = mix(hc[i], h[i], D.w);
    // fighting it: short jerks that die away, whole body dragged by whatever has hold of it
    const f = smooth(.35, .7, u) * (1 - smooth(1.5, 2.5, t - t0)), j = (a, b) => sin((t + b) * a) * sin((t + b) * a * .37 + b); this.add(L, 'Spine', .16 * j(17, 1) * f, .22 * j(13, 2) * f, .16 * j(15, 3) * f); this.add(L, 'Spine2', .08 * j(19, 4) * f, .16 * j(14, 5) * f); this.add(L, 'Head', .18 * j(16, 6) * f, .3 * j(12, 7) * f); for (const s of S) { const g = SG[s]; this.add(L, s + 'Arm', .55 * j(12, 8 + g) * f, .3 * j(15, 9 + g) * f, .5 * j(11, 10 + g) * f); this.add(L, s + 'ForeArm', .5 * j(14, 11 + g) * f, 0, .3 * j(13, 2 + g) * f); this.add(L, s + 'UpLeg', .30 * j(11, 12 + g) * f); this.add(L, s + 'Leg', .35 * abs(j(12, 13 + g)) * f); this.add(L, s + 'Hand', .3 * j(20, g) * f); }
    hc[1] += .012 * abs(j(16, 1)) * f; if (D.kind === 'drag') { hc[2] -= .55 * smooth(.6, 2.4, t) + .05 * abs(j(8, 3)) * f; hc[0] += .12 * j(5, 2) * f; } for (const s of S) this.fingers(L, s, mix(.9, .45, smooth(1.6, 2.6, t)));
    // coming to rest: on his back he lies propped on the pack, and dead legs do not float
    const z = smooth(.45, 1, u); if (D.kind === 'maul') { hc[1] += .075 * z; this.add(L, 'Spine', .17 * z); this.add(L, 'Spine1', .17 * z); this.add(L, 'Neck', -.12 * z); this.add(L, 'Head', -.10 * z, .35 * z); }
    if (z > 0) { rig.fk(L); for (const s of S) { rig.p(s + 'Foot', T5); const y = .075 + .10 * abs(j(9, SG[s])) * f; if (T5[1] > y) { T5[1] = mix(T5[1], y, z); rig.reach(L, s + 'Leg', T5, D.kind === 'maul' ? [SG[s] * .5, 1, .1] : [SG[s] * .4, -1, 0]); } } }
  }
  revive() { this.dead = null; this.act = null; this.throwT = -1; this.k = 0; this.sw = 0; this.v = 0; this.px = null; for (const s of S) { const f = this.foot[s]; f.ox = f.oz = 0; f.lock = null; f.step = 0; } }

  // ---------------------------------------------------------------- foot placement: world locks while a foot bears weight, small steps when turning on the spot, heights and slope from the terrain
  plant(dt, root, cy, sy, W) {
    const { foot, rig } = this, still = this.v < .12, wx = (x, z) => root.x + x * cy + z * sy, wz = (x, z) => root.z - x * sy + z * cy; let low = 0, moving = 0; for (const s of S) if (foot[s].step > 0) moving++;
    for (const s of S) { const f = foot[s], P = f.p, X = wx(P[0], P[2]), Z = wz(P[0], P[2]); let lift = 0;
      if (this.dead || W > .5) { f.ox *= .8; f.oz *= .8; f.lock = null; f.dy = 0; }
      else if (f.step > 0) { f.step -= dt / .30; const u = 1 - max(0, f.step), e = smooth(.05, .95, u); f.ox = f.sx * (1 - e); f.oz = f.sz * (1 - e); f.dy = f.sy * (1 - e); lift = .055 * sin(PI * clamp(u, 0, 1)); if (f.step <= 0) { f.step = 0; f.lock = { x: X, z: Z, y: root.yaw }; } }
      else if (f.cc > .5) { if (!f.lock) f.lock = { x: X + f.ox, z: Z + f.oz, y: root.yaw + (f.dy || 0) }; f.ox = f.lock.x - X; f.oz = f.lock.z - Z; f.dy = wrap(f.lock.y - root.yaw); const d = hypot(f.ox, f.oz); if (d > .6) { /* moved by the game, not by walking */ f.lock = null; f.ox = f.oz = f.dy = 0; } else if (still) { if ((d > .085 || abs(f.dy) > .5) && !moving) { f.step = 1; f.sx = f.ox; f.sz = f.oz; f.sy = f.dy; moving++; } else if (d > .45) f.lock = null; } else if (d > .20) { const q = .20 / d; f.ox *= q; f.oz *= q; f.lock.x = X + f.ox; f.lock.z = Z + f.oz; } }
      else { f.lock = null; const q = exp(-13 * dt); f.ox *= q; f.oz *= q; f.dy = (f.dy || 0) * q; }
      const ox = f.ox * cy - f.oz * sy, oz = f.ox * sy + f.oz * cy, x = P[0] + ox, z = P[2] + oz, gx = X + f.ox, gz = Z + f.oz, g0 = this.ground ? this.ground(gx, gz) - root.y : 0, fx = sin(root.yaw), fz = cos(root.yaw), g1 = this.ground ? this.ground(gx + fx * .13, gz + fz * .13) - root.y : 0; const g = clamp(max(g0, (g0 + g1) / 2), -.30, .40) * (1 - W); f.gy = damp(f.gy, g, f.cc > .5 ? 22 : 14, dt); f.slope = damp(f.slope, clamp(-(g1 - g0) / .13, -.5, .5) * (1 - W), 14, dt);
      f.out[0] = x; f.out[1] = P[1] + f.gy + lift; f.out[2] = z; f.yawOut = f.dy || 0; if (f.dy) { qeuler(this.q, 0, 0, f.dy, 0); qmul(f.w, 0, this.q, 0, f.w, 0); } low = min(low, f.gy); }
    this.drop = damp(this.drop, this.dead ? 0 : low * .85, 10, dt); this.hc[1] += this.drop; rig.hip = this.hc; rig.fk(this.L);
    // never ask a leg for more than it has: sink instead of floating off the ground
    if (!this.dead) { let need = 0; for (const s of S) { const f = foot[s], h = rig.p(s + 'UpLeg', T5), l = rig.limbs[s + 'Leg'], R = (l.l1 + l.l2) * .996, d2 = (f.out[0] - h[0]) ** 2 + (f.out[2] - h[2]) ** 2, r = R * R - d2; if (f.cc > .5 && r > 0) need = min(need, f.out[1] + Math.sqrt(r) - h[1]); } this.need = damp(this.need || 0, need, 25, dt); this.hc[1] += clamp(this.need, -.3, 0); }
  }
  // ---------------------------------------------------------------- things that hang on the body lag behind it
  follow(dt, run) { const s = this.spring, L = this.L, w = TAU * this.phase, m = smooth(.1, 1, this.v), jolt = -cos(w * 2 + .6) * mix(.010, .034, run) * m * (1 - this.k * .5); const sp = (x, v, t, k, c) => { const a = (t - x) * k - v * c; v += a * dt; return [x + v * dt, v]; }; const n = max(1, Math.ceil(dt / .016)); dt /= n;
    for (let i = 0; i < n; i++) { [s.px, s.vx] = sp(s.px, s.vx, clamp(-this.az * .008, -.07, .07) + jolt, 160, 13); [s.pz, s.vz] = sp(s.pz, s.vz, clamp(this.ax * .008, -.06, .06) + this.turn * .015, 140, 12); [s.hx, s.hv] = sp(s.hx, s.hv, jolt * .5 - this.az * .002, 260, 15); [s.cx, s.cvx] = sp(s.cx, s.cvx, clamp(this.az * .03, -.3, .3) + jolt * 5, 60, 5); [s.cz, s.cvz] = sp(s.cz, s.cvz, clamp(-this.ax * .03, -.25, .25) + .05 * sin(w) * m, 60, 5); }
    this.e(L, 'Pack', clamp(s.px, -.09, .05), clamp(this.turn * -.012, -.05, .05), clamp(s.pz, -.07, .07)); this.e(L, 'Hat', clamp(s.hx, -.03, .03)); const h = this.rig.W, up = this.k * .3; this.e(L, 'Canteen', clamp(s.cx - up, -.5, .4), 0, clamp(s.cz, -.35, .12)); }
}
const asinUp = q => { const fy = 2 * (q[1] * q[2] - q[3] * q[0]); return Math.asin(clamp(-fy, -1, 1)); }; // how far the foot's forward axis points down
const T1 = [0, 0, 0], T2 = [0, 0, 0], T3 = [0, 0, 0], T4 = [0, 0, 0], T5 = [0, 0, 0], T6 = [0, 0, 0], T7 = [0, 0, 0], T8 = [0, 0, 0];
// throw: chest yaw/pitch, right hand and left hand relative to the neck
const YAW = [[0, -.15, 0], [.16, -.62, -.14], [.28, -.25, .0], [.40, .38, .26], [.55, .62, .42], [.95, .1, .1]];
const HAND = [[0, -.27, -.30, .16], [.16, -.36, .08, -.13], [.25, -.33, .20, -.10], [.34, -.24, .27, .20], [.40, -.14, .17, .47], [.50, .06, -.14, .46], [.62, .16, -.36, .26], [.95, -.10, -.40, .22]];
const LEFT = [[0, .20, -.30, .28], [.16, .10, -.06, .46], [.28, .18, -.14, .40], [.42, .27, -.32, .10], [.60, .27, -.38, -.02], [.95, .22, -.42, .12]];
