// How it moves. Nothing is keyframed: gait phase runs on distance travelled, feet are nailed to the ground while they carry weight,
// the spine is a curve between pelvis and chest, and every limb is solved back from its foot.
// Everything here is in the animal's own space (x left, y up, z forward, ground under the origin) with bones as absolute transforms.
import * as THREE from 'three';
const { Vector3: V3, Quaternion: Q, Matrix4: M4 } = THREE, PI2 = Math.PI * 2;
const cl = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = cl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, fr = x => x - Math.floor(x), damp = (c, t, r, dt) => t + (c - t) * Math.exp(-r * dt);
const X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1), t1 = new V3(), t2 = new V3(), t3 = new V3(), t4 = new V3(), t5 = new V3(), q1 = new Q(), q2 = new Q(), m1 = new M4(), m2 = new M4(), one = new V3(1, 1, 1);
const quat = (out, yaw, pitch, roll = 0) => out.setFromAxisAngle(Y, yaw).multiply(q2.setFromAxisAngle(X, pitch)).multiply(q2.setFromAxisAngle(Z, roll));
const wrap = a => { a = (a + Math.PI) % PI2; return a < 0 ? a + Math.PI : a - Math.PI; };

// footfall: when in the stride each foot comes down (fractions), order LF RF LH RH
const GAIT = { walk: { at: [.25, .75, 0, .5], duty: .66 }, trot: { at: [.5, 1, 0, .5], duty: .42 }, gallop: { at: [.60, .48, 0, .12], duty: .22 } };
// what the body does in each state: chest and pelvis drop, neck (down is +), head pitch, jaw, ears back, ear turn, tail lift, tail curl
const POSE = {
  walk:        { chest: -.022, pelvis: -.014, neck: .16, head: .02, jaw: 0, ears: .08, tail: .16, wag: .10, tip: .25, look: 1 },
  stalk:       { chest: -.125, pelvis: -.085, neck: .52, head: -.04, jaw: 0, ears: .12, tail: .30, wag: .03, tip: .55, look: 1 },
  alert:       { chest: .012,  pelvis: .004,  neck: -.16, head: 0, jaw: 0, ears: -.10, tail: .12, wag: .02, tip: .9, look: 1 },
  investigate: { chest: -.035, pelvis: -.020, neck: .50, head: .16, jaw: .03, ears: -.04, tail: .22, wag: .08, tip: .5, look: .8 },
  chase:       { chest: -.030, pelvis: -.020, neck: .34, head: .02, jaw: .10, ears: .55, tail: 1.05, wag: .10, tip: .2, look: 1 },
  rest:        { chest: -.290, pelvis: -.292, neck: -.02, head: .08, jaw: 0, ears: .05, tail: .05, wag: .02, tip: 1., look: .7 },
  eat:         { chest: -.205, pelvis: -.095, neck: 1.16, head: .62, jaw: .22, ears: .40, tail: .22, wag: .05, tip: .5, look: 0 },
  swim:        { chest: 0, pelvis: -.05, neck: -.10, head: -.10, jaw: .05, ears: .30, tail: .95, wag: .22, tip: .4, look: .8 }
};

export class Motion {
  constructor(head, layout) {
    this.layout = layout; this.b = head.bones.map(b => ({ n: b.n, p: b.p, a: new V3(...b.a), e: new V3(...b.b) })); this.ix = Object.fromEntries(this.b.map((b, i) => [b.n, i]));
    this.pos = this.b.map(b => b.a.clone()); this.rot = this.b.map(() => new Q()); this.scl = this.b.map(() => new V3(1, 1, 1));
    const A = n => this.b[this.ix[n]].a, rest = (n, d) => new V3().subVectors(A(d), A(n));
    this.leg = ['L', 'R'].flatMap((s, i) => [['F', s, i], ['H', s, i]]).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[2] - b[2]).map(([k, s], i) => {
      const f = k === 'F', n = f ? ['scap', 'hum', 'rad', 'mcp', 'toeF'] : ['', 'fem', 'tib', 'mtt', 'toeH'], id = n.map(x => x ? this.ix[x + s] : -1), top = n[1] + s, mid = n[2] + s, low = n[3] + s, ball = n[4] + s;
      return { front: f, side: s === 'L' ? 1 : -1, id, home: A(ball).clone(), l1: rest(top, mid).length(), l2: rest(mid, low).length(), d1: rest(top, mid).normalize(), d2: rest(mid, low).normalize(), foot: rest(low, ball),
        root: A(f ? 'scap' + s : top), sh: f ? rest('scap' + s, top) : null, at: GAIT.walk.at[i], plant: new V3(), from: new V3(), cur: new V3(), yaw: 0, fromYaw: 0, down: true, t: 1, step: -1, load: 1, pitch: 0, lift: 0, reach: 0, seat: new V3() };
    });
    this.speed = 0; this.phase = Math.random(); this.gal = 0; this.trot = 0; this.st = 0; this.time = Math.random() * 50; this.breath = 0; this.effort = 0; this.p = { ...POSE.walk }; this.restW = 0; this.eatW = 0; this.swimW = 0; this.turn = 0;
    this.pitch = 0; this.gF = 0; this.gH = 0; this.rollG = 0; this.look = { yaw: 0, pitch: 0, on: 0 }; this.last = null; this.lastYaw = 0; this.tail = Array.from({ length: 6 }, () => ({ y: 0, vy: 0, p: 0, vp: 0 })); this.ear = [{ a: 0, t: 0 }, { a: 0, t: 0 }];
    this.drop = [0, 0]; this.strikeT = -1; this.strikeLen = .4; this.lunge = new V3(); this.lungeTo = new V3(); this.savage = 0; this.eyes = new V3(); this.sway = new V3(); this.jaw = 0; this.flick = 0; this.vy = 0; this.lastState = '';
    this.Rp = new Q(); this.Rc = new Q(); this.Pp = new V3(); this.Pc = new V3(); this.pA = A('pelvis').clone(); this.cA = A('chest').clone();
  }
  g(x, z) { const h = this.layout ? this.layout.heightAt(x, z) : 0; return h; }
  toLocal(out, w, o) { const c = Math.cos(o.yaw), s = Math.sin(o.yaw), x = w.x - o.x, z = w.z - o.z; return out.set(x * c - z * s, w.y - o.y, x * s + z * c); }
  toWorld(out, l, o) { const c = Math.cos(o.yaw), s = Math.sin(o.yaw); return out.set(o.x + l.x * c + l.z * s, o.y + l.y, o.z - l.x * s + l.z * c); }
  snap(o) { this.speed = 0; this.drop[0] = this.drop[1] = 0; for (const L of this.leg) { this.toWorld(L.plant, L.home, o); L.plant.y = this.g(L.plant.x, L.plant.z); L.cur.copy(L.plant); L.down = true; L.step = -1; L.yaw = o.yaw; } this.last = { x: o.x, z: o.z }; this.lastYaw = o.yaw; const f = t1.set(0, 0, .3); this.gF = this.gH = 0; this.first = true; }

  update(dt, cmd, o) { // o: {x, y, z, yaw} of the animal in the world
    dt = Math.min(dt, .05); if (!this.last || Math.hypot(o.x - this.last.x, o.z - this.last.z) > 2) this.snap(o);
    const S = cmd.state in POSE ? cmd.state : 'walk', P = POSE[S], T = this.time += dt, dx = o.x - this.last.x, dz = o.z - this.last.z, sy = Math.sin(o.yaw), cy = Math.cos(o.yaw), dist = Math.hypot(dx, dz), fwd = dx * sy + dz * cy;
    this.last.x = o.x; this.last.z = o.z; const raw = dt > 0 ? dist / dt : 0, dyaw = wrap(o.yaw - this.lastYaw); this.lastYaw = o.yaw; this.speed = damp(this.speed, raw, 10, dt); this.turn = damp(this.turn, dt > 0 ? cl(dyaw / dt, -4, 4) : 0, 7, dt);
    const v = this.speed, back = fwd < 0 ? -1 : 1; if (this.first) { Object.assign(this.p, P); this.restW = +(S === 'rest'); this.first = false; }
    const strike = this.strikeT >= 0 ? this.strikeT += dt : -1, swim = S === 'swim';
    // --- which gait
    this.trot = damp(this.trot, sm(1.7, 2.5, v), 5, dt); this.gal = damp(this.gal, sm(3.7, 4.8, v), 5, dt); this.st = damp(this.st, S === 'stalk' ? 1 : 0, 3, dt); const ga = this.gal, tr = this.trot * (1 - ga), wa = 1 - tr - ga;
    const duty = mix(wa * mix(.64, .74, this.st) + tr * GAIT.trot.duty + ga * GAIT.gallop.duty, .5, 0), stride = cl(wa * mix(.50 + .37 * v, .40 + .62 * v, this.st) + tr * (.56 + .33 * v) + ga * (.95 + .235 * v), .4, 3.8), moving = v > .07 && !swim && strike < 0;
    const D = this.b, rk = S === 'rest' || this.restW > .3 ? 2.2 : S === 'chase' ? 6 : 3.4, p = this.p; for (const k in p) p[k] = damp(p[k], P[k], rk, dt);
    this.restW = damp(this.restW, S === 'rest' && v < .1 ? 1 : 0, 2.2, dt); this.eatW = damp(this.eatW, S === 'eat' ? 1 : 0, 3, dt); this.swimW = damp(this.swimW, swim ? 1 : 0, 3, dt); this.effort = damp(this.effort, S === 'chase' ? 1 : v > 2 ? .5 : 0, S === 'chase' ? .8 : .12, dt);
    this.breath += dt * mix(.34, 1.9, this.effort); if (moving || (ga > .3 && dist > 0)) this.phase += dist / stride; if (swim) this.phase += dt * 1.1; const ph = this.phase;
    // --- ground under the two ends
    const hz = .30, pz = -.355, wF = this.g(o.x + sy * hz, o.z + cy * hz) - o.y, wH = this.g(o.x + sy * pz, o.z + cy * pz) - o.y; this.gF = damp(this.gF, wF, 12, dt); this.gH = damp(this.gH, wH, 12, dt);
    const wl = -o.y - .60, fl = this.swimW; const gF = mix(this.gF, Math.max(wl, this.gF), fl), gH = mix(this.gH, Math.max(wl, this.gH), fl); this.pitch = Math.atan2(gH - gF, hz - pz);
    // --- strike: gather, launch, reach
    let coil = 0, fly = 0, lift = 0; const L_ = this.strikeLen;
    if (strike >= 0) { coil = sm(0, .10, strike) * (1 - sm(.10, .20, strike)); fly = sm(.10, .22, strike) * (1 - sm(L_ + .06, L_ + .42, strike)); lift = Math.sin(Math.PI * cl((strike - .11) / (L_ + .08 - .11), 0, 1)); this.lunge.copy(this.lungeTo).multiplyScalar(sm(.09, L_, strike)); if (strike > L_ + .6) this.strikeT = -1; }
    else if (S !== 'eat') this.lunge.multiplyScalar(Math.exp(-3 * dt)); this.lunge.multiplyScalar(1); const lz = this.lunge.z, lx = this.lunge.x;
    // --- body from the gait
    const w = ph * PI2, ext = Math.cos(w - .42 * PI2) * ga, air = Math.cos(2 * (w - .42 * PI2)) * ga, bobF = wa * (1 - .75 * this.st) * .010 * Math.cos(2 * w - .2) + tr * .016 * Math.cos(2 * w - 1.2), bobH = wa * (1 - .7 * this.st) * .009 * Math.cos(2 * w + 1.6) + tr * .014 * Math.cos(2 * w - 1.2), idle = 1 - sm(.05, .4, v), br = Math.sin(this.breath * PI2);
    const amp = Math.min(v, 1.6) / 1.6, hipSway = wa * .012 * Math.sin(w) * amp, eat = this.eatW, tear = eat * (.5 + .5 * this.savage), yank = tear * Math.pow(Math.max(0, Math.sin(T * 2.3) * .6 + Math.sin(T * 3.7 + 1) * .5), 2), shake = tear * Math.sin(T * 17) * sm(.35, .7, Math.sin(T * 1.1));
    const Pp = this.Pp.copy(this.pA), Pc = this.Pc.copy(this.cA), rest = this.restW;
    Pp.x += hipSway + lx + .004 * idle * Math.sin(T * .7) - .035 * rest; Pc.x += -hipSway * .8 + lx + .004 * idle * Math.sin(T * .53 + 1);
    Pp.y += gH + p.pelvis - this.drop[1] + bobH + .034 * air - .012 * ga + coil * -.10 + lift * .12 + fly * .03; Pc.y += gF + p.chest - this.drop[0] + bobF + .036 * air - .012 * ga + coil * -.09 + lift * .20 + fly * .13 + yank * .03 + br * .002;
    Pp.z += lz - .028 * ext + .035 * (ga - Math.abs(ext)) * .4 + coil * .10 - fly * .02 + eat * -.02; Pc.z += lz + .032 * ext - coil * .05 + fly * .10 - yank * .05 - eat * .02;
    const lean = cl(-this.turn * v * .035, -.22, .22), bend = cl(this.turn * .10, -.28, .28);
    quat(this.Rp, -bend * .7 + wa * .045 * Math.sin(w + .4) * amp, this.pitch + .24 * ext - .06 * ga - coil * .12 - fly * .30 * (1 - lift * .3) + eat * .05 - .03 * this.st, lean + wa * .045 * Math.sin(w + 1.2) * amp + rest * .20);
    quat(this.Rc, bend * .7 - wa * .035 * Math.sin(w + .4) * amp + shake * .05, this.pitch - .20 * ext + .02 * ga + coil * .16 - fly * .34 + lift * .10 + eat * .20 + .04 * this.st, lean - wa * .040 * Math.sin(w + 1.6) * amp + shake * .05);
    this.setB('pelvis', Pp, this.Rp); this.setB('chest', Pc, this.Rc);
    // the spine between them: each end carries its own tangent, blended along the way, so flexion bows the back instead of kinking it
    for (const [n, s] of [['sp1', .22], ['sp2', .52], ['sp3', .80]]) { const i = this.ix[n], a = D[i].a, k = s * s * (3 - 2 * s); t1.subVectors(a, this.pA).applyQuaternion(this.Rp).add(Pp); t2.subVectors(a, this.cA).applyQuaternion(this.Rc).add(Pc); this.pos[i].lerpVectors(t1, t2, k); this.rot[i].slerpQuaternions(this.Rp, this.Rc, s); }
    const rib = 1 + (.010 + .016 * this.effort) * br; this.scl[this.ix.sp3].set(rib, 1 + (rib - 1) * .6, 1); this.scl[this.ix.sp2].set(1 + (rib - 1) * .8, 1, 1);
    { const i = this.ix.belly, s2 = this.ix.sp2; this.vy += (-(this.sag || 0) * 160 - this.vy * 14 - ((bobF + .036 * air) - (this.pb || 0)) / Math.max(dt, .004) * 18) * dt; this.pb = bobF + .036 * air; this.sag = cl((this.sag || 0) + this.vy * dt, -.03, .03); t1.subVectors(D[i].a, D[s2].a); t1.y += this.sag - .004 * br - rest * -.03; t1.x += wa * .010 * Math.sin(w - .6) * amp; this.pos[i].copy(t1.applyQuaternion(this.rot[s2]).add(this.pos[s2])); this.rot[i].copy(this.rot[s2]); }
    // --- feet, then legs
    for (let i = 0; i < 4; i++) this.foot(i, dt, o, { duty, stride, moving, wa, tr, ga, sy, cy, swim, fly, coil, lift, rest, back, S, v });
    for (let i = 0; i < 4; i++) this.solve(i);
    for (const k of [0, 1]) { const need = Math.max(this.leg[k * 2].short, this.leg[k * 2 + 1].short), d = this.drop[k]; this.drop[k] = need > 0 ? Math.min(.10, d + Math.min(need * 1.6, dt * .4)) : d * Math.exp(-.35 * dt); }   // legs too short for the step: the body sinks into it
    // --- neck and head
    let ty = 0, tp = 0, on = 0; const hi = this.ix.head;
    if (cmd.look && p.look > .02 && strike < 0) { this.toLocal(t1, cmd.look, o); t1.sub(this.pos[hi]); const yaw = Math.atan2(t1.x, t1.z); if (Math.abs(yaw) < 2.3) { ty = cl(yaw, -1.25, 1.25) * p.look; tp = cl(-Math.atan2(t1.y, Math.hypot(t1.x, t1.z)), -.65, .75) * p.look; on = 1; } }
    if (!on && S !== 'eat') { ty = idle * (.45 * Math.sin(T * .31) * sm(-.2, .6, Math.sin(T * .17)) ) + bend * 1.2 + (S === 'investigate' ? .30 * Math.sin(T * .9) : 0); tp = this.pitch * .5; }
    const lk = this.look, lr = S === 'chase' ? 9 : S === 'alert' ? 7 : 4; lk.yaw = damp(lk.yaw, ty, lr, dt); lk.pitch = damp(lk.pitch, tp, lr, dt); lk.on = damp(lk.on, on, 4, dt);
    const np = p.neck + this.pitch * .7 + wa * .025 * Math.cos(2 * w + .8) * amp * (1 - this.st) - ga * .06 * ext - coil * -.2 - fly * .25 - yank * .42 + lk.pitch * .18 - sm(.1, -.5, lk.pitch) * .1, ny = lk.yaw;
    const n1 = this.ix.neck1, n2 = this.ix.neck2; this.at('neck1', this.ix.chest); quat(this.rot[n1], ny * .26 + bend * .5, np * .72, lean * .5 + shake * .08);
    t1.subVectors(D[n2].a, D[n1].a).applyQuaternion(this.rot[n1]); this.pos[n2].addVectors(this.pos[n1], t1); quat(this.rot[n2], ny * .58 + bend * .5, np * .95, lean * .3 + shake * .16);
    t1.subVectors(D[hi].a, D[n2].a).applyQuaternion(this.rot[n2]); this.pos[hi].addVectors(this.pos[n2], t1); quat(this.rot[hi], ny + shake * .18, p.head + lk.pitch - .06 - fly * .25 - yank * .55 + eat * .10 * Math.sin(T * 5.2), shake * .30 + eat * .22 * Math.sin(T * 1.3) + (S === 'alert' ? .04 * Math.sin(T * .6) : 0));
    // --- jaw, ears, eyes
    const pant = this.effort * (S === 'chase' ? 1 : .8) * (.10 + .035 * br), chew = eat * (.18 + .20 * Math.sin(T * 5.2 + .6)) + yank * -.15, bite = strike >= 0 ? sm(.12, L_ - .06, strike) * (1 - sm(L_ - .01, L_ + .07, strike)) * .82 : 0; this.jaw = damp(this.jaw, Math.max(-.012, Math.max(bite, p.jaw + pant + chew)), strike >= 0 ? 40 : 12, dt);
    this.at('jaw', hi); this.rot[this.ix.jaw].copy(this.rot[hi]).multiply(q1.setFromAxisAngle(X, this.jaw - .016));
    ['earL', 'earR'].forEach((n, k) => { const e = this.ear[k], s = k ? -1 : 1; if ((e.t -= dt) < 0) { e.t = .5 + Math.random() * (S === 'rest' ? 3 : 4); e.go = (S === 'alert' || S === 'rest' || S === 'stalk' ? 1 : .5) * (Math.random() - .45) * 1.1; e.hold = .15 + Math.random() * .9; } e.hold -= dt; const swivel = S === 'alert' || S === 'investigate' ? cl(lk.yaw * .2, -.2, .2) : 0; e.a = damp(e.a, e.hold > 0 ? e.go : 0, 22, dt);
      const i = this.at(n, hi), bk = Math.max(p.ears, fly * .8, .5 * yank); this.rot[i].copy(this.rot[hi]).multiply(quat(q1, s * (e.a * .7 + bk * .9) + swivel, -bk * .75, s * -bk * .55 - s * Math.abs(e.a) * .12)); });
    if ((this.blink = (this.blink ?? 2) - dt) < -.22) this.blink = 1.5 + Math.random() * (S === 'rest' ? 3 : 6); const shut = this.blink < 0 ? Math.sin(Math.PI * cl(-this.blink / .22, 0, 1)) : 0;
    this.lid = damp(this.lid || 0, { stalk: .32, chase: .24, eat: .44, rest: .50 }[S] ?? .20, 4, dt); for (const n of ['lidL', 'lidR']) { const i = this.at(n, hi); this.rot[i].copy(this.rot[hi]).multiply(q1.setFromAxisAngle(X, mix(this.lid, 1.18, Math.max(shut, fly * .4)))); }
    for (const n of ['eyeL', 'eyeR']) { const i = this.at(n, hi); this.rot[i].copy(this.rot[hi]).multiply(quat(q1, cl((ty - lk.yaw) * .8, -.35, .35) + .03 * Math.sin(T * 2.1) * idle, cl(tp - lk.pitch, -.2, .2) - cl(p.head * .5, -.12, .2) * lk.on)); }
    this.eyes.addVectors(D[this.ix.eyeL].a, D[this.ix.eyeR].a).multiplyScalar(.5).sub(D[hi].a).applyQuaternion(this.rot[hi]).add(this.pos[hi]);
    this.tails(dt, o, { v, S, ext, rest, wa, ga, w, gH, T, strike, wl, fly, lean });
    // hair lags a little behind sudden moves
    this.sway.set(damp(this.sway.x, cl(this.turn * -.04, -.12, .12), 6, dt), damp(this.sway.y, cl(-this.vy * .25, -.1, .1), 9, dt), damp(this.sway.z, -.02 * Math.min(v, 6), 5, dt)); this.lastState = S;
  }
  setB(n, pos, rot) { const i = this.ix[n]; this.pos[i].copy(pos); this.rot[i].copy(rot); return i; }
  at(n, parent) { const i = this.ix[n]; this.pos[i].subVectors(this.b[i].a, this.b[parent].a).applyQuaternion(this.rot[parent]).add(this.pos[parent]); return i; }

  foot(i, dt, o, c) {
    const L = this.leg[i], gw = GAIT.walk.at[i], gt = GAIT.trot.at[i], gg = GAIT.gallop.at[i], at = gw + (gt - gw) * (c.tr + c.ga) + (gg - gt) * c.ga, ph = fr(this.phase - at), narrow = 1 - .30 * c.wa * cl(c.v / 1.2, 0, 1) - .42 * c.tr - .45 * c.ga, hx = L.home.x * narrow;
    const sway = c.S === 'rest' ? 1 : 1, B = L.cur; let pitch = 0, up = 0, load = 1; const homeZ = L.home.z + (L.front ? -.030 * (1 - this.st) : .02) * c.wa - (L.front ? .03 : 0) * (c.tr + c.ga) + (L.front ? .05 * this.st : -.01) + this.eatW * (L.front ? .10 : 0);
    if (c.moving) {
      L.step = -1;
      if (ph < c.duty) {
        if (!L.down) { L.down = true; L.plant.copy(L.cur); L.plant.y = this.g(L.plant.x, L.plant.z); } B.lerp(L.plant, 1 - Math.exp(-40 * dt)); if (B.distanceToSquared(L.plant) < 1e-5) B.copy(L.plant);
        const s = ph / c.duty; pitch = sm(.60, 1, s) * (L.front ? .62 : .70) * (.6 + .4 * (c.tr + c.ga)) + (1 - sm(0, .14, s)) * -.10; load = Math.sin(Math.PI * cl(s * .94 + .03, 0, 1)) ** .6; L.sw = 0; L.s = s;
      } else {
        if (L.down) { L.down = false; L.from.copy(L.cur); L.fromYaw = L.yaw; L.p0 = ph; } const span = 1 - (L.p0 ?? c.duty), t = cl((ph - (L.p0 ?? c.duty)) / Math.max(span, .05), 0, 1), rem = (1 - t) * span * c.stride, ahead = c.duty * c.stride * .5;
        const dirx = c.sy * c.back, dirz = c.cy * c.back; t1.set(hx, 0, homeZ); this.toWorld(t2, t1, o); const yawA = cl(this.turn * (rem + ahead) / Math.max(c.v, .4), -.5, .5); t2.x += dirx * (rem + ahead) + c.cy * yawA * homeZ * 0 + Math.cos(o.yaw) * yawA * (L.front ? .32 : -.32); t2.z += dirz * (rem + ahead) - Math.sin(o.yaw) * yawA * (L.front ? .32 : -.32);
        const e = cl(t - Math.sin(PI2 * t) / PI2 * .85, 0, 1); B.x = mix(L.from.x, t2.x, e); B.z = mix(L.from.z, t2.z, e); const h = mix(mix(.050, .042, this.st), L.front ? .15 : .13, c.tr * .5 + c.ga); up = h * Math.sin(Math.PI * Math.pow(t, .8)); B.y = Math.max(mix(L.from.y, this.g(t2.x, t2.z), e), this.g(B.x, B.z)) + up;
        pitch = (L.front ? 1.25 : .95) * (.62 + .38 * (c.tr + c.ga)) * Math.sin(Math.PI * Math.pow(t, .62)) * (1 - .15 * t) + .62 * (1 - sm(0, .3, t)) - sm(.72, 1, t) * .18; load = 0; L.yaw = L.fromYaw + wrap(o.yaw + yawA * .5 - L.fromYaw) * e; L.sw = 1; L.s = t;
      }
    } else if (!c.swim && this.strikeT < 0) {
      // standing: a foot steps only when the body has moved off it, one pair at a time
      t1.set(L.home.x, 0, homeZ); if (c.S === 'stalk' || c.S === 'alert') t1.z += [.05, -.05, -.07, .06][i]; this.toWorld(t2, t1, o); t2.y = this.g(t2.x, t2.z); const off = Math.hypot(L.cur.x - t2.x, L.cur.z - t2.z), dyw = Math.abs(wrap(o.yaw - L.yaw));
      if (!L.down) { L.down = true; L.step = 0; L.from.copy(L.cur); L.fromYaw = L.yaw; }
      if (L.step < 0 && (off > .085 || dyw > .35 || L.cur.y - this.g(L.cur.x, L.cur.z) > .02) && this.restW < .25) { const busy = this.leg.some((q, j) => j !== i && q.step >= 0 && (j ^ i) !== 3); if (!busy || off > .4) { L.step = 0; L.from.copy(L.cur); L.fromYaw = L.yaw; } }
      if (L.step >= 0) { L.step += dt / (.34 - .1 * sm(.1, .4, off)); const t = Math.min(L.step, 1), e = t * t * (3 - 2 * t); B.lerpVectors(L.from, t2, e); up = .045 * Math.sin(Math.PI * t); B.y = mix(L.from.y, t2.y, e) + up; pitch = .8 * Math.sin(Math.PI * Math.pow(t, .7)); load = 1 - Math.sin(Math.PI * t); L.yaw = L.fromYaw + wrap(o.yaw - L.fromYaw) * e; if (t >= 1) { L.step = -1; L.plant.copy(t2); } L.sw = 1; L.s = t; } else { L.plant.copy(B); L.sw = 0; }
    }
    this.toLocal(L.seat, B, o); let toe = L.sw ? pitch * .55 : 0;
    if (c.swim || this.swimW > .03) { const a = fr(this.phase + [0, .5, .5, 0][i]) * PI2, k = this.swimW, root = this.pos[L.front ? this.ix.chest : this.ix.pelvis]; t1.set(L.home.x * .9, root.y - (L.front ? .42 : .44) + .09 * Math.sin(a), L.home.z + .02 + .17 * Math.cos(a)); L.seat.lerp(t1, k); pitch = mix(pitch, .5 + .6 * Math.sin(a + .6), k); if (c.swim) { this.toWorld(L.cur, L.seat, o); L.down = false; L.p0 = undefined; L.from.copy(L.cur); L.yaw = o.yaw; } }
    if (this.strikeT >= 0) { // both forelegs out and together, claws first; hind legs drive and trail
      const s = this.strikeT, k = sm(.09, .17, s), rec = sm(this.strikeLen + .08, this.strikeLen + .36, s); if (s < .02) { L.from.copy(L.cur); }
      if (L.front) t1.set(L.home.x * mix(1.05, .85, sm(this.strikeLen - .12, this.strikeLen, s)), .035 + mix(.38, .80, Math.sin(Math.PI * cl((s - .1) / this.strikeLen, 0, 1))) * (1 - rec) + this.gF, L.home.z + this.lunge.z + mix(.10, .42, sm(.1, this.strikeLen - .05, s)) * (1 - rec)); else t1.set(L.home.x, .035 + this.gH + (.20 * c.lift) * (1 - rec), L.home.z + this.lunge.z * sm(.16, this.strikeLen + .1, s) - .22 * c.fly * (1 - sm(this.strikeLen * .7, this.strikeLen + .1, s)));
      t1.x += this.lunge.x; this.toLocal(t2, L.from, o); L.seat.lerpVectors(t2, t1, k); pitch = L.front ? mix(1.0 * Math.sin(Math.PI * cl(s / .3, 0, 1)), -.75, sm(.16, this.strikeLen - .03, s)) * (1 - rec) * k : .75 * c.fly; toe = L.front ? -.55 * k * (1 - rec) : .4 * c.fly; this.toWorld(L.cur, L.seat, o); L.down = false; L.p0 = undefined; load = 0; L.yaw = o.yaw;
    }
    if (c.rest > .002) { // sphinx: elbows and hocks on the ground
      const r = c.rest, f = L.front; t1.set(L.home.x * (f ? 1.02 : 1.52) + (f ? 0 : -.035), (f ? this.gF : this.gH) + .034, f ? L.home.z + .20 + L.side * .035 : L.home.z + .26); L.seat.lerp(t1, r); L.seat.y += .05 * Math.sin(Math.PI * r) * 0; pitch = mix(pitch, f ? -1.02 : -1.14, r); toe *= 1 - r; if (r > .6) { this.toWorld(L.cur, L.seat, o); L.cur.y = this.g(L.cur.x, L.cur.z); L.seat.y = mix(L.seat.y, L.cur.y - o.y + .034, 0); L.down = false; L.p0 = undefined; L.from.copy(L.cur); }
    }
    const planted = c.rest <= .002 && this.strikeT < 0 && this.swimW <= .03; L.toe = toe; L.pt = pitch + (planted && L.front && !L.sw ? this.eatW * .15 : 0) - (planted && !L.sw && !L.front ? (this.st * .16 + this.eatW * .08) : 0); L.pitch = mix(L.pitch, L.pt, 1 - Math.exp(-(c.ga > .3 ? 45 : 28) * dt)); L.toeA = damp(L.toeA || 0, toe, 30, dt); L.load = damp(L.load, load, 14, dt); if (planted) L.seat.y += L.home.y;
  }

  solve(i) {
    const L = this.leg[i], [sc, up, mid, low, toe] = L.id, D = this.b, body = L.front ? this.ix.chest : this.ix.pelvis, Rb = this.rot[body], S = this.pos[up], rest = this.restW;
    if (L.front) { // the shoulder blade slides on the ribs: up under load, forward with the reach
      const top = this.pos[sc]; t1.subVectors(D[sc].a, D[body].a).applyQuaternion(Rb).add(this.pos[body]); const reach = cl((L.seat.z - t1.z - (L.home.z - D[sc].a.z)) / .34, -1.2, 1.3), low_ = cl((D[up].a.y - this.pos[body].y + this.b[body].a.y - D[up].a.y) / .13, 0, 1); L.reach = reach;
      t1.y += (L.load - .55) * mix(.016, .034, this.st) * (1 - rest) + low_ * .030 * (1 - rest * .5); t1.z += reach * .032; t1.x += L.side * -.004 * L.load; top.copy(t1); this.rot[sc].copy(Rb).multiply(q1.setFromAxisAngle(X, -reach * .48 * (1 - rest) + rest * .16)); S.copy(L.sh).applyQuaternion(this.rot[sc]).add(top);
    } else S.subVectors(D[up].a, D[body].a).applyQuaternion(Rb).add(this.pos[body]);
    let yaw = L.front || true ? wrap(L.yaw - this.lastYaw) : 0; yaw = cl(yaw, -.6, .6) * (1 - rest) + rest * L.side * (L.front ? -.05 : .28); const ball = L.seat, max = (L.l1 + L.l2) * .992; let a = L.pitch;
    const W = t5, wrist = p => W.copy(L.foot).applyQuaternion(quat(q1, yaw, p)).multiplyScalar(-1).add(ball).distanceTo(S);
    if (wrist(a) > max) { const dir = wrist(a + .45) < wrist(a - .45) ? .07 : -.07; for (let k = 0; k < 22 && a > -.85 && a < 1.7; k++) { a += dir; if (wrist(a) < max) break; } wrist(a); }   // out of reach: roll over the toes, or land flatter
    let d = W.distanceTo(S); L.short = !L.sw && rest < .1 ? Math.max(0, d - max) : 0; if (d > max) { t1.subVectors(S, W).multiplyScalar(1 - max / d); W.add(t1); ball.add(t1); d = max; } d = Math.max(d, Math.abs(L.l1 - L.l2) + .03);
    // two bones, elbow back or knee forward
    t1.subVectors(W, S).normalize(); t2.set(L.side * (L.front ? .12 + rest * .10 : .22 + rest * .55), L.front ? -.1 - rest * .2 : .10 + rest * .9, L.front ? -1 : 1).applyQuaternion(Rb); t2.addScaledVector(t1, -t2.dot(t1)).normalize();
    const c = cl((L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d), -1, 1), s = Math.sqrt(1 - c * c), E = this.pos[mid]; E.copy(S).addScaledVector(t1, L.l1 * c).addScaledVector(t2, L.l1 * s); this.pos[low].copy(W); this.pos[toe].copy(ball);
    t3.set(1, 0, 0).applyQuaternion(Rb); t4.set(Math.cos(yaw), 0, -Math.sin(yaw)); this.aim(up, L.d1, t1.subVectors(E, S), t3); t3.lerp(t4, .5).normalize(); this.aim(mid, L.d2, t1.subVectors(W, E), t3); this.rot[low].copy(q1); if (d >= max - 1e-4) this.aim(low, t2.copy(L.foot).normalize(), t1.subVectors(ball, W), t4);
    const slope = L.sw || this.swimW > .1 || this.strikeT >= 0 ? 0 : this.pitch; quat(this.rot[toe], yaw, slope + (L.toeA || 0) + (L.front ? 0 : 0));
  }
  // turn a bone from its rest direction to a new one, keeping its side axis near `side`
  aim(i, rest, dir, side) {
    const f = (m, y, x) => { t2.copy(y).normalize(); const X_ = this._x || (this._x = new V3()), Z_ = this._z || (this._z = new V3()); X_.copy(x).addScaledVector(t2, -x.dot(t2)).normalize(); Z_.crossVectors(X_, t2); return m.makeBasis(X_, t2, Z_); };
    const dy = this._d || (this._d = new V3()), sx = this._s || (this._s = new V3()); dy.copy(dir); sx.copy(side); f(m1, rest, X); f(m2, dy, sx); this.rot[i].setFromRotationMatrix(m2.multiply(m1.transpose()));
  }

  tails(dt, o, c) {
    const T = c.T, p = this.p, base = this.ix.tail1, pel = this.ix.pelvis; this.at('tail1', pel); const pq = this.Rp, bp = Math.atan2(-2 * (pq.y * pq.z - pq.w * pq.x), 1 - 2 * (pq.x * pq.x + pq.y * pq.y)); if ((this.flick -= dt) < -.5) this.flick = .6 + Math.random() * 2.6; const fl = this.flick < 0 ? Math.sin(-this.flick * PI2 * 2) * p.tip : 0;
    // rest angle of each joint: how far up it is lifted from the sculpted hang, and sideways
    for (let k = 0; k < 6; k++) {
      const s = this.tail[k], u = k / 5, i = base + k; let up = p.tail * (1.1 - .15 * u) - .10 * c.ext * (1 - u) + (k > 3 ? p.tip * .25 * (k - 3) * (1 - c.rest) : 0), side = p.wag * Math.sin(T * (1.4 + c.v * .5) - u * 2.2) * (.4 + u) + fl * u * u * .7 - this.turn * .16 * (.4 + u) + c.wa * .08 * Math.sin(c.w - u * 2) * Math.min(c.v, 1);
      if (c.rest > .01) { up = mix(up, [-.38, -.42, .10, 1.06, .88, .34][k], c.rest); side = mix(side, .15 + u * 1.05 + fl * u * .9, c.rest); } if (c.fly) up += c.fly * .6 * (1 - u); up += bp * (1 - u) * .5;
      const st = mix(150, 45, u), dm = mix(17, 7.5, u); s.vy += ((side - s.y) * st - s.vy * dm) * dt; s.vp += ((up - s.p) * st - s.vp * dm) * dt; s.y += s.vy * dt; s.p += s.vp * dt; quat(this.rot[i], s.y, s.p, 0);
      const e = k < 5 ? this.b[i + 1].a : this.b[i].e; t1.subVectors(e, this.b[i].a).applyQuaternion(this.rot[i]); t2.copy(this.pos[i]).add(t1); const floor = Math.max(c.gH + .030, this.swimW > .5 ? c.wl + .52 : -9);
      if (t2.y < floor) { const h = Math.max(t1.length(), .01), want = Math.asin(cl((floor - this.pos[i].y) / h, -1, 1)), have = Math.asin(cl(t1.y / h, -1, 1)); s.p += want - have; s.vp *= .5; quat(this.rot[i], s.y, s.p, 0); t1.subVectors(e, this.b[i].a).applyQuaternion(this.rot[i]); t2.copy(this.pos[i]).add(t1); }
      if (k < 5) this.pos[i + 1].copy(t2);
    }
  }
  strike(local) { // where to land, in the animal's space; returns the moment of contact
    const d = Math.hypot(local.x, local.z), go = cl(d - .75, 0, 2.6); this.strikeLen = cl(.34 + go * .07, .34, .52); this.lungeTo.set(d > .01 ? cl(local.x / d, -.6, .6) * go : 0, 0, go * (local.z >= 0 ? 1 : .3)); this.strikeT = 0; for (const L of this.leg) L.from.copy(L.cur); return this.strikeLen;
  }
  apply(bones) { for (let i = 0; i < bones.length; i++) bones[i].matrix.compose(this.pos[i], this.rot[i], this.scl[i]); }
}
