// Gait "undercarriage modules". Each fits itself to any body's footprint: foot = [half width, half depth], top = propeller seat.
// S (state) carries { dt, t, ph, speed, turn, held, sleep, air, vx, vz } and the gait writes S.bob, S.roll, S.pitch, S.yaw, S.sway, S.squash.
import { InstancedMesh, Matrix4, Quaternion, Euler, Vector3, Sphere, Group } from 'three';
import { mesh, join, once, ball, egg, limb, melt, slab, box } from './geo.js';
import { SLOT } from './look.js';

const { sin, cos, max, min, abs, PI } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ'), p = new Vector3(), s = new Vector3(), w = new Vector3();
const put = (m, i, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => m.setMatrixAt(i, m4.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s.set(sx, sy, sz)));
const many = (B, parent, geo, n) => { const m = new InstancedMesh(geo, B.mat, n); m.frustumCulled = false; m.boundingSphere = new Sphere(new Vector3(0, .5, 0), 4); B.add(parent, geo, 'body', null, m); return m; };

const bootie = () => once('bootie', () => join( // hangs from its hip at the origin
  mesh(limb(0, 0, 0, 0, -.2, 0, .105, .1), [-.2, -.35, -.2], [.2, .2, .2], .06, SLOT.deep), mesh(egg(0, -.27, .05, .135, .105, .175), [-.2, -.45, -.2], [.2, -.1, .3], .055, SLOT.accent)));

export const GAITS = {
  // One muscular foot, a skirt of ripples and a tail.
  slide(B, body) {
    const [fw, fd] = body.foot;
    const foot = B.add(B.under, once('slug', () => mesh(melt(.18, (x, y, z) => { const taper = z < 0 ? 1 - .62 * (z / 1.25) ** 2 : 1, l = z < 0 ? 1.3 : .72, k = Math.hypot(x / (.86 * taper), z / l), d = (k - 1) * .6; const c = abs(y - .1) - .1 + .09, o = d + .09; return (Math.hypot(max(o, 0), max(c, 0)) + min(max(o, c), 0) - .09) * .8; }, egg(0, .1, -.3, .64, .32, .62)), [-1.1, -.06, -1.5], [1.1, .6, 1.05], .06, SLOT.foot)), 'body');
    foot.scale.set(fw / .74, 1, (fd + .24) / .62);
    return { H: .1, rate: 5.5, update(S) {
      S.squash += sin(S.ph) * .045 * S.speed; S.pitch += .03 * sin(S.ph + 1) * S.speed; S.bob += .015 * S.speed * sin(S.ph);
      B.U.uRip.value = S.ph * 1.6 + S.t * .8; B.U.uRipAmp.value = .012 + .05 * S.speed + .03 * S.held;
      foot.scale.z = (fd + .24) / .62 * (1 + .07 * S.speed * sin(S.ph) - .22 * S.held); foot.rotation.y = -S.turn * .22 * S.speed; foot.rotation.x = -.35 * S.held + S.pitch * .3; foot.scale.y = 1 - .25 * S.sleep;
    } };
  },

  // Crouch, spring, stretch, land.
  hop(B, body) {
    const [fw, fd] = body.foot, X = fw * .86 + .08;
    const thigh = many(B, B.under, once('thigh', () => mesh(egg(0, 0, 0, .2, .26, .29), [-.3, -.35, -.4], [.3, .35, .4], .055, SLOT.shell)), 2);
    const foot = many(B, B.under, once('hopFoot', () => mesh(melt(.08, egg(0, .085, .1, .155, .095, .34), ball(-.07, .09, .36, .085), ball(.07, .09, .36, .085)), [-.25, -.05, -.35], [.25, .3, .55], .055, SLOT.accent)), 2);
    let air = 0;
    return { H: .17, rate: 1.45, cycle: true, update(S) {
      const u = S.ph % 1, a = u > .2 && u < .74 ? (u - .2) / .54 : -1, go = S.go; let up = 0, ext = 0;
      if (a >= 0) { up = 4 * a * (1 - a) * (.34 + .34 * S.springy) * go; ext = sin(PI * a) ** .6 * go; S.squash += (.13 * cos(a * PI) ** 2 + .05) * go * S.soft; S.pitch += -.2 * cos(a * PI) * go; air = 1; }
      else { if (air) { S.land(); air = 0; } if (u <= .2) S.squash -= sin(u / .2 * PI / 2) * .2 * go * S.soft; }
      S.air = ext; S.up = up; const h = S.held; ext = max(ext, h);
      for (let i = 0; i < 2; i++) { const d = i ? 1 : -1, kick = h * .55 * sin(S.t * 11 + i * PI);
        put(thigh, i, d * X, .27 + S.bob * .6 + S.y * .8 + up - ext * .04 - S.sleep * .06, -.06 - ext * .05, ext * .5 + kick, d * .18, 0, 1, 1 - ext * .06 + S.sq * .5, 1);
        put(foot, i, d * (X + .07), up * 1 - ext * .13 + h * -.05, .1 - ext * .24, ext * .95 + kick * 1.3, d * .14, 0, 1); }
      thigh.instanceMatrix.needsUpdate = foot.instanceMatrix.needsUpdate = true;
    } };
  },

  // Six little legs, two tripods.
  scuttle(B, body) {
    const [fw, fd] = body.foot, k = clamp(fd / .4, .75, 1.3);
    const legs = many(B, B.under, once('leg', () => join(mesh(melt(.05, limb(-.12, 0, 0, .13, .07, 0, .105, .1), limb(.13, .07, 0, .25, -.2, 0, .1, .09)), [-.3, -.35, -.2], [.4, .25, .2], .06, SLOT.deep), mesh(egg(.265, -.27, .02, .125, .1, .14), [.1, -.4, -.2], [.45, -.12, .22], .055, SLOT.accent))), 6);
    return { H: .24, rate: 15, update(S) {
      const sp = S.speed, tw = S.fidget;
      for (let i = 0; i < 6; i++) { const d = i < 3 ? 1 : -1, r = i % 3 - 1, tri = (i % 3 + (i < 3 ? 0 : 1)) % 2 ? PI : 0, a = S.ph + tri, h = S.held;
        const lift = max(0, sin(a)) * .16 * sp + h * .14 * (1 + sin(S.t * 17 + i * 1.9)) + (i === 0 ? tw * .1 : 0), swing = cos(a) * .42 * sp + h * .5 * sin(S.t * 15 + i * 2.1);
        const yaw = -r * .5 * d + swing * d, sx = d > 0 ? 0 : PI;
        put(legs, i, d * (fw * .93), .36 + lift * .6 + S.y * .5 * h - S.sleep * .06, r * .3 * k + swing * -.06, 0, sx + yaw, lift * 1.3 + S.sleep * .25, 1); }
      legs.instanceMatrix.needsUpdate = true; S.bob += abs(sin(S.ph)) * .03 * sp; S.roll += sin(S.ph) * .035 * sp; S.yaw += cos(S.ph) * .05 * sp;
    } };
  },

  // The tail really follows: a chain in world space with a sine running down it.
  slither(B, body) {
    const N = 7, [, fd] = body.foot, R = i => lerp(.33, .13, (i / (N - 1)) ** .9), tail = many(B, B.world, once('bead', () => mesh(egg(0, 0, 0, 1, .92, 1), [-1.2, -1.2, -1.2], [1.2, 1.2, 1.2], .24, SLOT.bands)), N);
    const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N); let fresh = true;
    return { H: .0, rate: 5, update(S) {
      const g = B.group, sc = S.scale, c = cos(g.rotation.y), n = sin(g.rotation.y), sp = S.speed;
      S.yaw += sin(S.ph) * .16 * sp; S.sway += cos(S.ph) * .07 * sp; S.bob += .01 * sin(S.ph * 2) * sp;
      let ax = g.position.x + (c * S.sway - n * fd * .55) * sc, az = g.position.z + (-n * S.sway - c * fd * .55) * sc, ay = 0, dx = -n, dz = -c, gap = 0;
      if (fresh || Math.hypot(X[0] - ax, Z[0] - az) > 2.5) { fresh = false; for (let i = 0; i < N; i++) { const b = (.2 + i * .3) * sc, cu = .22 * sin(i * .9) * sc; X[i] = ax + dx * b + c * cu; Z[i] = az + dz * b - n * cu; Y[i] = g.position.y; } }
      for (let i = 0; i < N; i++) {
        const r = R(i) * sc; gap = i ? (R(i) + R(i - 1)) * .74 * sc : .2 * sc;
        let ox = X[i] - ax, oz = Z[i] - az; const l = Math.hypot(ox, oz) || 1; ox /= l; oz /= l;
        // straighten gently towards the segment in front, then ripple across it
        const st = min(1, S.dt * (i ? 3.5 : 7)); ox += (dx - ox) * st; oz += (dz - oz) * st; const k = Math.hypot(ox, oz) || 1; ox /= k; oz /= k;
        const wave = (sin(S.ph - i * .85) * .55 * sp + sin(S.t * .9 - i * .8 + S.seed) * (.2 + .12 * S.sleep) * (1 - sp)) * S.dt * 5.5, wx = ox - oz * wave, wz = oz + ox * wave, wl = Math.hypot(wx, wz); ox = wx / wl; oz = wz / wl;
        X[i] = ax + ox * gap; Z[i] = az + oz * gap; const drop = S.held * (.12 + i * .15) * sc; Y[i] += (g.position.y - drop - Y[i]) * min(1, S.dt * (i ? 14 - i : 30));
        if (S.held > .3) { const kx = S.vx * .002, kz = S.vz * .002; X[i] -= kx; Z[i] -= kz; }
        // world to group space
        const px = X[i] - g.position.x, pz = Z[i] - g.position.z, lx = (c * px - n * pz) / sc, lz = (n * px + c * pz) / sc, pulse = 1 + .05 * sin(S.t * 2.2 - i * .7);
        put(tail, i, lx, (Y[i] - g.position.y) / sc + R(i) * .9, lz, 0, 0, 0, R(i) * pulse, R(i) * pulse, R(i) * pulse);
        dx = ox; dz = oz; ax = X[i]; az = Z[i];
      }
      tail.instanceMatrix.needsUpdate = true;
    } };
  },

  // Beanie propeller, two flippers, feet with nothing to do.
  float(B, body) {
    const [fw, fd] = body.foot, [ty, tz] = body.top;
    const prop = new Group(); prop.position.set(0, ty, tz); B.body.add(prop);
    const spin = B.add(prop, once('prop', () => { const bl = [0, 1, 2].map(i => { const a = i * PI * 2 / 3, c = cos(a), n = sin(a); return (x, y, z) => { const u = c * x + n * z, v = -n * x + c * z; return egg(.24, .2 + v * .28, 0, .23, .06, .125)(u, y, v) * .85; }; });
      return join(mesh(melt(.05, ...bl), [-.55, .05, -.55], [.55, .38, .55], .032, SLOT.accent), mesh(melt(.03, ball(0, .215, 0, .085), limb(0, -.12, 0, 0, .2, 0, .05)), [-.15, -.2, -.15], [.15, .35, .15], .035, SLOT.pale)); }), 'body');
    const fins = many(B, B.body, once('fin', () => mesh(melt(.05, egg(.17, 0, 0, .22, .07, .15), ball(0, 0, 0, .08)), [-.15, -.15, -.25], [.45, .15, .25], .045, SLOT.accent)), 2), feet = many(B, B.under, bootie(), 2);
    let a = 0, thrust = 1;
    return { H: .62, rate: 3, airy: true, update(S) {
      thrust += ((S.held ? 1.7 : 1 - .82 * S.sleep + S.speed * .5) - thrust) * min(1, S.dt * 4); a += S.dt * 15 * thrust; spin.rotation.y = a % (PI * 2); spin.rotation.z = .06;
      S.bob += sin(S.t * 1.9 + S.seed) * .075 * (1 - S.sleep) + S.sleep * -.42; S.roll += sin(S.t * 1.3 + S.seed) * .05 - S.turn * .16 * S.speed; S.pitch += .17 * S.speed + .03 * sin(S.t * 1.7);
      for (let i = 0; i < 2; i++) { const d = i ? 1 : -1, sw = sin(S.t * 1.9 + S.seed - .9 + i * .5) * .16, flap = sin(S.t * (S.held ? 22 : 7) + S.seed) * (.28 + .25 * S.speed + .3 * S.held) * (1 - S.sleep) - .25 * S.sleep;
        put(fins, i, d * (fw + .16), .46, -.08, 0, (i ? 0 : PI) + d * .3, .1 + flap, 1);
        put(feet, i, d * fw * .42, S.H + S.y + S.bob + .1 + S.sleep * .06, .02, sw + S.speed * .5 + S.held * sin(S.t * 14 + i * PI) * .7 - S.sleep * .9, d * .15, d * .08, 1); }
      fins.instanceMatrix.needsUpdate = feet.instanceMatrix.needsUpdate = true;
    } };
  },

  // Two enormous feet and no hurry.
  waddle(B, body) {
    const [fw] = body.foot, X = clamp(fw * .56, .27, .4);
    const legs = many(B, B.under, once('stump', () => mesh(limb(0, 0, 0, 0, .3, 0, .13, .15), [-.25, -.2, -.25], [.25, .55, .25], .05, SLOT.deep)), 2);
    const feet = many(B, B.under, once('duck', () => mesh(melt(.09, egg(0, .085, .06, .2, .09, .28), ball(-.15, .085, .31, .1), ball(0, .085, .37, .105), ball(.15, .085, .31, .1), ball(0, .13, -.04, .13)), [-.35, -.06, -.35], [.35, .35, .6], .055, SLOT.accent)), 2);
    return { H: .26, rate: 6.2, update(S) {
      const sp = S.speed, h = S.held; S.roll += sin(S.ph) * .2 * sp; S.sway += -sin(S.ph) * .1 * sp; S.bob += abs(cos(S.ph)) * .05 * sp; S.yaw += cos(S.ph) * .12 * sp; S.squash += (.5 - abs(cos(S.ph))) * .05 * sp;
      for (let i = 0; i < 2; i++) { const d = i ? 1 : -1, a = S.ph + (i ? 0 : PI), lift = max(0, sin(a)) * .17 * sp, z = cos(a) * -.2 * sp, padd = h * sin(S.t * 12 + i * PI), tap = i && !h ? S.fidget * .3 : 0;
        put(feet, i, d * (X + .02), lift - h * .12, z + .04 + padd * .1, -lift * 1.6 - tap + h * (.45 + padd * .5), d * .22, 0, 1);
        put(legs, i, d * X, .16 + lift - h * .05, z * .7 - .02, padd * .4, 0, 0, 1); }
      legs.instanceMatrix.needsUpdate = feet.instanceMatrix.needsUpdate = true;
    } };
  },
};
