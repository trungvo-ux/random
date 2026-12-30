// Black caiman: a skinned sculpt driven entirely by code. Feet are pinned to the world while they carry weight, the tail swims, the jaw bites.
import * as THREE from 'three';
import { unpack, toGeometry } from './load.js'; import { hide, horn, eye } from './skin.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, sm = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const X = V(1, 0, 0), Y = V(0, 1, 0), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), E = new THREE.Euler(), a0 = V(), a1 = V(), a2 = V(), a3 = V(), m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4();
const FLOAT = .388;                              // height on the body, in its own space, that sits at the water surface
const POSE = { // body lift above the belly-on-the-ground bind, jaw gape, neck lift, breath rate
  rest: { h: -.064, gape: .0, neck: -.34, br: .17 }, alert: { h: -.02, gape: .05, neck: .16, br: .30 }, walk: { h: .062, gape: 0, neck: .02, br: .28 }, investigate: { h: .06, gape: .0, neck: .10, br: .30 }, stalk: { h: -.035, gape: 0, neck: -.04, br: .2 }, chase: { h: .085, gape: .32, neck: .12, br: .8 }, eat: { h: -.05, gape: .15, neck: .05, br: .5 }, swim: { h: -.03, gape: 0, neck: 0, br: .16 } };
const DUTY = v => mix(.70, .42, sm(.8, 4, v)), STRIDE = v => .46 + Math.min(v, 5) * .24;
const basis = (out, d, n) => { a2.copy(d).normalize(); a3.copy(n).addScaledVector(a2, -n.dot(a2)).normalize(); return out.makeBasis(a3, a2, a1.crossVectors(a3, a2)); };

export function createCaiman(ctx) {
  const L = ctx.layout, object = new THREE.Group(), rig = new THREE.Group(); object.add(rig); object.name = 'caiman';
  const u = { wet: { value: .7 }, breath: { value: 0 } }, bones = [], B = {}, rest = {}, legs = [], owned = []; let lod = null, eyes = [], open = .297, loaded = false;
  const st = { speed: 0, turn: 0, state: 'rest', look: null, pitch: 0, roll: 0 }, s = { speed: 0, turn: 0, h: -.06, gape: 0, neck: 0, swim: 0, lookY: 0, lookP: 0, wave: 0, stride: 0, t: Math.random() * 40, br: Math.random() * 6, brRate: .2, roll: 0, pit: 0, y: 0, tail: new Float32Array(12), tailP: new Float32Array(12), seed: Math.random() * 10 };
  let strikeT = -1, strikeD = 0, strikeYaw = 0, strikeP = 0, eatT = -1, eatState = '', eatMix = 0, blink = 2, first = true; const last = V(), eyeL = V(), eyeR = V();

  const ready = (async () => {
    const [buf, c, n, r, c1, n1, r1] = await Promise.all([ctx.buffer('animals/caiman.bin'), ctx.tex('animals/caiman_hero_c.webp', { srgb: true }), ctx.tex('animals/caiman_hero_n.webp'), ctx.tex('animals/caiman_hero_r.webp'), ctx.tex('animals/caiman_lod_c.webp', { srgb: true }), ctx.tex('animals/caiman_lod_n.webp'), ctx.tex('animals/caiman_lod_r.webp')]);
    const { meshes, extra } = unpack(buf); open = extra.open;
    extra.bones.forEach(([name, parent, p], i) => { const b = new THREE.Bone(); b.name = name; bones.push(b); B[name] = b; rest[name] = V(...p); b.position.set(...p); if (parent) { B[parent].add(b); b.position.sub(rest[parent]); } else rig.add(b); });
    const idx = Object.fromEntries(extra.bones.map((b, i) => [b[0], i])), swap = extra.bones.map((b, i) => /^[fh][a-d]L$/.test(b[0]) ? idx[b[0].slice(0, -1) + 'R'] : i);
    rig.updateMatrixWorld(true); const inv = extra.bones.map(b => new THREE.Matrix4().makeTranslation(-b[2][0], -b[2][1], -b[2][2])), skel = new THREE.Skeleton(bones, inv);
    lod = new THREE.LOD(); lod.autoUpdate = false; const teeth = horn(ctx); owned.push(teeth, skel);
    for (const [k, T, d] of [['hero', [c, n, r], 0], ['lod', [c1, n1, r1], ctx.quality.name === 'low' ? 11 : 20]]) {
      const g = new THREE.Group(), mat = hide(ctx, ...T, u); owned.push(mat);
      for (const [key, m] of [[k, mat], [k + 'Hard', teeth]]) { const G = toGeometry(meshes[key], swap), mesh = new THREE.SkinnedMesh(G, m); mesh.bind(skel, new THREE.Matrix4()); mesh.castShadow = key === k; mesh.receiveShadow = true; mesh.frustumCulled = false; g.add(mesh); owned.push(G); }
      lod.addLevel(g, d);
    }
    rig.add(lod); const [ex, ey, ez, er] = extra.eye, sph = new THREE.SphereGeometry(er * .985, 28, 20); owned.push(sph);
    for (const k of [1, -1]) { const m = eye(ctx, { axis: [k * .84, .30, .45], iris: [.17, .115, .035], rim: [.02, .015, .007], slit: .085, irisAngle: .95, shine: [1, .28, .06], shineGain: .012 }), e = new THREE.Mesh(sph, m); e.position.set(k * ex, ey, ez).sub(rest.head); B.head.add(e); eyes.push(m); owned.push(m); (k > 0 ? eyeL : eyeR).copy(e.position); }
    for (const side of ['L', 'R']) for (const fr of [true, false]) { const p = fr ? 'f' : 'h', A = B[p + 'a' + side], P0 = rest[p + 'a' + side], P1 = rest[p + 'b' + side], P2 = rest[p + 'c' + side], P3 = rest[p + 'd' + side], k = side === 'L' ? 1 : -1, ball = V(P3.x, 0, P3.z - (fr ? .045 : .02));
      const n = V().crossVectors(a0.copy(P1).sub(P0), a1.copy(P2).sub(P1)).normalize(), l = { fr, k, A, B: B[p + 'b' + side], C: B[p + 'c' + side], D: B[p + 'd' + side], P0, P1, P2, ball, n, l1: P1.distanceTo(P0), l2: P2.distanceTo(P1), ank: V().copy(P2).sub(ball), off: fr ? (k > 0 ? .5 : 0) : (k > 0 ? .22 : .72), pos: V(), from: V(), yaw: 0, fromYaw: 0, sw: -1, dur: .3, lift: 0, roll: 0,
        ba: new THREE.Matrix4(), bb: new THREE.Matrix4(), qa: new THREE.Quaternion(), qb: new THREE.Quaternion() };
      basis(m0, a0.copy(P1).sub(P0).clone(), n); l.qa.setFromRotationMatrix(m0).invert(); basis(m0, V().copy(P2).sub(P1), n); l.qb.setFromRotationMatrix(m0).invert(); legs.push(l); }
    loaded = true; first = true;
  })();

  const ground = (x, z) => L.heightAt(x, z), toWorldXZ = (lx, lz, yaw, o) => o.set(object.position.x + lx * Math.cos(yaw) + lz * Math.sin(yaw), 0, object.position.z - lx * Math.sin(yaw) + lz * Math.cos(yaw));
  const setWorldQ = (b, q) => { b.parent.getWorldQuaternion(q2); b.quaternion.copy(q2.invert().multiply(q)); b.updateMatrixWorld(true); };
  function solveLeg(l, dt, yaw, vx, vz, swim, fwd) {
    const v = Math.hypot(vx, vz), duty = DUTY(v), moving = v > .06 && swim < .8; let p;
    // where this foot would like to be under the moving body
    const reach = moving ? STRIDE(v) * duty * .5 : 0, nx = l.ball.x * (1 + .02 * v), nz = l.ball.z + fwd; const want = toWorldXZ(nx, nz, yaw + s.turn * .12, a0).clone(); want.x += vx / (v || 1) * reach; want.z += vz / (v || 1) * reach;
    const far = Math.hypot(l.pos.x - want.x, l.pos.z - want.z);
    if (first || far > 1.6) { l.pos.copy(want); if (moving) { const f = (s.stride + l.off) % 1; const back = clamp(f / duty, 0, 1) * reach * 2; l.pos.x -= vx / v * back; l.pos.z -= vz / v * back; } l.yaw = yaw; l.sw = -1; }
    if (moving) { const f = ((s.stride + l.off) % 1 + 1) % 1; if (f > duty) { if (l.sw < 0) { l.from.copy(l.pos); l.fromYaw = l.yaw; } l.sw = (f - duty) / (1 - duty); } else if (l.sw >= 0) { l.sw = -1; l.pos.copy(want); l.pos.y = ground(l.pos.x, l.pos.z); l.yaw = yaw; } l.auto = false; }
    else { const busy = legs.some(o => o !== l && o.sw >= 0); if (l.sw >= 0 && !l.auto) { l.auto = true; l.dur = .28; } if (l.sw < 0 && (far > .34 || (far > .07 && !busy) || Math.abs(Math.atan2(Math.sin(yaw - l.yaw), Math.cos(yaw - l.yaw))) > .45 && !busy)) { l.sw = 0; l.auto = true; l.dur = far > .34 ? .17 : .42; l.from.copy(l.pos); l.fromYaw = l.yaw; }
      if (l.auto && l.sw >= 0) { l.sw += dt / l.dur; if (l.sw >= 1) { l.sw = -1; l.pos.copy(want); l.yaw = yaw; } } }
    const foot = V(); let fy, lift = 0, curl = 0, fYaw = l.yaw;
    if (l.sw >= 0) { p = l.sw; const e = p * p * (3 - 2 * p); foot.set(mix(l.from.x, want.x, e), 0, mix(l.from.z, want.z, e)); lift = Math.sin(Math.PI * Math.pow(p, .8)) * (.055 + .03 * Math.min(v, 3)); curl = Math.sin(Math.PI * p) * .9; fYaw = l.fromYaw + Math.atan2(Math.sin(yaw - l.fromYaw), Math.cos(yaw - l.fromYaw)) * e; }
    else { foot.copy(l.pos); if (moving) { const f = ((s.stride + l.off) % 1 + 1) % 1 / duty; curl = -sm(.62, 1, f) * (l.fr ? .55 : .75); } }        // heel peels off before the toes
    foot.y = 0; fy = ground(foot.x, foot.z) + lift; const e = .12, sx = (ground(foot.x + e, foot.z) - ground(foot.x - e, foot.z)) / (2 * e), sz = (ground(foot.x, foot.z + e) - ground(foot.x, foot.z - e)) / (2 * e);
    // foot orientation: heading, slope, then the roll of heel and toes about the ball
    q0.setFromUnitVectors(Y, a0.set(-sx, 1, -sz).normalize()).multiply(q1.setFromAxisAngle(Y, fYaw)); q0.multiply(q1.setFromAxisAngle(X, Math.abs(curl) * .62)); const fq = q0.clone();
    const ank = a0.copy(l.ank).applyQuaternion(fq).add(foot).clone(); ank.y += fy + .004;
    if (swim > .001) { // legs folded back along the flank, paddling lazily
      const pad = Math.sin(s.wave * .5 + (l.fr ? 0 : 1.7) + (l.k > 0 ? 0 : Math.PI)) * .06, t = a1.set(l.k * (l.fr ? .295 : .275), l.fr ? .15 : .17, l.P0.z - (l.fr ? .27 : .27) + pad).applyMatrix4(rig.matrixWorld); ank.lerp(t, swim); rig.getWorldQuaternion(q1); q1.multiply(q2.setFromEuler(E.set(1.25 + pad * 3, l.k * .35, l.k * -.5))); fq.slerp(q1, swim); }
    if (eatMix > .01) { const t = a1.set(l.k * .33, l.fr ? .13 : .15, l.P0.z - .16).applyMatrix4(rig.matrixWorld); ank.lerp(t, eatMix); rig.getWorldQuaternion(q1); q1.multiply(q2.setFromEuler(E.set(.7, 0, l.k * -.3))); fq.slerp(q1, eatMix); }
    // two-bone solve in world space, bending in the plane the sculpt was posed in
    const root = l.A.getWorldPosition(V()), d = ank.clone().sub(root); let D = d.length(); const max = (l.l1 + l.l2) * .992, min = Math.abs(l.l1 - l.l2) + .03; if (D > max) { d.multiplyScalar(max / D); D = max; ank.copy(root).add(d); } if (D < min) { d.multiplyScalar(min / D); D = min; ank.copy(root).add(d); }
    l.A.parent.getWorldQuaternion(q1); const pole = V(l.k * .85, l.fr ? .25 : .62, l.fr ? -.62 : .42).applyQuaternion(q1), dn = d.clone().normalize(); pole.addScaledVector(dn, -pole.dot(dn)).normalize();
    const ca = clamp((l.l1 * l.l1 + D * D - l.l2 * l.l2) / (2 * l.l1 * D), -1, 1), el = root.clone().addScaledVector(dn, l.l1 * ca).addScaledVector(pole, l.l1 * Math.sqrt(1 - ca * ca)), d1 = el.clone().sub(root), d2 = ank.clone().sub(el), nn = V().crossVectors(d1, d2).normalize();
    if (nn.lengthSq() < .5) nn.copy(l.n); basis(m0, d1, nn); setWorldQ(l.A, q0.setFromRotationMatrix(m0).multiply(l.qa)); basis(m0, d2, nn); setWorldQ(l.B, q0.setFromRotationMatrix(m0).multiply(l.qb)); setWorldQ(l.C, fq); l.D.rotation.set((curl < 0 ? curl * .62 : curl * .55) * (1 - Math.max(swim, eatMix)) + swim * .35, 0, 0);
  }

  function update(dt, camera) {
    dt = Math.min(dt, .1); if (!loaded) return; const pos = object.position, yaw = object.rotation.y, D = POSE[st.state] || POSE.walk; s.t += dt;
    const jump = Math.hypot(pos.x - last.x, pos.z - last.z); if (jump > 2.5) first = true; last.copy(pos);
    s.speed = first ? st.speed : damp(s.speed, st.speed, 6, dt); s.turn = damp(s.turn, clamp(st.turn, -2.5, 2.5), 4, dt); const g0 = ground(pos.x, pos.z), fx = Math.sin(yaw), fz = Math.cos(yaw), at = z => ground(pos.x + fx * z, pos.z + fz * z), gF = at(.55), gB = at(-.36), fl = L.WATER - FLOAT;
    // stands on whatever is under it, or floats, whichever is higher
    const deep = sm(.02, .16, fl - (Math.max(gF, gB) - .064)); s.swim = first ? deep : damp(s.swim, deep, 5, dt); const sw = s.swim, land = 1 - sw;
    const moving = s.speed > .08 ? 1 : 0, slide = st.state === 'stalk' || st.state === 'rest'; let h = D.h; if (st.state === 'walk' && !moving) h = -.05; s.h = first ? h : damp(s.h, h, 3.2, dt);
    s.stride += s.speed * dt / STRIDE(s.speed); s.wave += dt * (1.1 + s.speed * 5.2); s.neck = damp(s.neck, D.neck, 4, dt); s.brRate = damp(s.brRate, D.br, 1.5, dt); s.br += dt * s.brRate * 6.283; u.breath.value = (Math.max(0, Math.sin(s.br)) ** .7) * (.0065 + .006 * sm(.3, .8, s.brRate));
    u.wet.value = damp(u.wet.value, sw > .3 || pos.y < .1 ? 1 : .42, sw > .3 ? 3 : .04, dt);
    // strike and feeding clocks
    let fwd = 0, gape = D.gape, up = 0, dy = 0, dp = 0; const eating = eatT >= 0; eatMix = damp(eatMix, eating ? 1 : 0, 5, dt); let rollE = 0, shake = 0, toss = 0;
    if (strikeT >= 0) { strikeT += dt; const t = strikeT; if (t > 1.15) strikeT = -1; else { const wind = sm(0, .13, t) * (1 - sm(.13, .2, t)), go = Math.pow(sm(.12, .40, t), .8), back = sm(.5, 1.15, t); fwd = -.10 * wind + strikeD * go * (1 - back * .85); gape = 1.02 * sm(.02, .24, t) * (1 - sm(.36, .425, t)) + .10 * sm(.45, .5, t); up = go * (1 - back) * .10 - .03 * wind; dy = strikeYaw * go * (1 - back); dp = strikeP * go * (1 - back); shake = Math.sin(t * 38) * .10 * sm(.44, .5, t) * (1 - sm(.6, .95, t)); } }
    if (eating) { eatT += dt; const c = 4.4, t = eatT % c, r = sm(.15, 2.5, t); rollE = r * Math.PI * 4; const a = sm(2.5, 2.8, t) * (1 - sm(4.0, 4.4, t)); shake = a * Math.sin(t * 17) * .30; toss = a * Math.max(0, Math.sin((t - 2.5) * 5.2)) * .42; gape = .16 + a * (.18 + .30 * Math.max(0, Math.sin((t - 2.5) * 10.4))); }
    s.gape = damp(s.gape, st.state === 'rest' && land > .5 && !eating && strikeT < 0 ? .30 * sm(.35, .8, Math.sin(s.t * .13 + s.seed)) : gape, strikeT >= 0 ? 38 : 9, dt);
    // spine height and pitch from the ground under chest and hips
    const bob = land * moving * Math.abs(Math.sin(s.stride * 6.283)) * .008 * Math.min(s.speed, 2) + sw * Math.sin(s.t * .9 + s.seed) * .006, cl = s.h * land, yF = Math.max(gF + cl, fl + (sw > .01 ? bob : 0)), yB = Math.max(gB + cl - (st.state === 'chase' ? .02 : 0), fl - .06 * sw), pitch = -Math.atan2(yF - yB, .91), sl = .34, rl = (ground(pos.x + fz * sl, pos.z - fx * sl) - ground(pos.x - fz * sl, pos.z + fx * sl)) / (2 * sl);
    s.pit = first ? pitch : damp(s.pit, pitch, 9, dt); s.roll = first ? Math.atan(rl) * land : damp(s.roll, Math.atan(rl) * land * .8 + Math.sin(s.stride * 6.283) * .035 * land * moving, 9, dt);
    const y = mix(yB, yF, .4) + up + bob * land; s.y = first ? y : damp(s.y, y, 14, dt); const wy = s.y + eatMix * (land * .055);
    // rig: rolls about the axis of the trunk, not about the ground
    rig.position.set(0, 0, 0); q0.setFromEuler(E.set(s.pit, dy * .35, s.roll + rollE)); a0.set(0, .25, 0); a1.copy(a0).applyQuaternion(q0); rig.quaternion.copy(q0); rig.position.set(-a1.x * 1, wy - pos.y + .25 - a1.y, 0); rig.position.addScaledVector(a2.set(Math.sin(dy * .35), 0, Math.cos(dy * .35)), fwd);
    if (object.scale.x !== 1) rig.position.y /= object.scale.x;
    // look
    let ly = 0, lp = 0; if (st.look && !eating) { const dx = st.look.x - pos.x, dz = st.look.z - pos.z, r = Math.hypot(dx, dz) || 1; let a = Math.atan2(dx, dz) - yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); const lim = .78; ly = Math.abs(a) > 2.3 ? 0 : clamp(a, -lim, lim); lp = -clamp(Math.atan2(st.look.y - (wy + .33), Math.max(r - 1, .4)), -.25, .32) * mix(1, .35, sw); } else ly = Math.sin(s.t * .21 + s.seed) * .10 * (1 - moving);
    s.lookY = damp(s.lookY, ly, 2.6, dt); s.lookP = damp(s.lookP, lp, 3, dt); const LY = s.lookY + dy * .7, LP = s.lookP + dp, w1 = s.stride * 6.283, amp = land * moving * mix(.055, .10, sm(.5, 3, s.speed)), waveA = sw * mix(.035, .20, sm(.05, 1.4, s.speed)), turn = clamp(s.turn, -1.6, 1.6);
    const Bn = B; const setB = (n, x, y, z) => Bn[n].rotation.set(x, y, z);
    setB('pelvis', 0, -Math.sin(w1) * amp * .9 + Math.sin(s.wave - .9) * waveA * .18, Math.sin(w1) * amp * .45); const sp = ['s1', 's2', 's3', 'chest'];
    sp.forEach((n, i) => setB(n, 0, Math.sin(w1 + .5) * amp * .45 - Math.sin(s.wave + .35 + i * .35) * waveA * .12 + turn * .07 + LY * .035, -Math.sin(w1) * amp * .12));
    // the skull stays level while the body works: pitch is handed back through the neck, and afloat the head rides high
    const nk = s.neck * land + sw * .42 + toss * .5 + up * 1.6, level = -s.pit * .7 * land; setB('n1', -nk * .75 + level * .35 + LP * .3, LY * .30 + shake * .3, 0); setB('n2', -nk * .35 + level * .3 + LP * .3, LY * .30 + shake * .4, shake * .3); setB('head', nk * .82 + level * .35 + LP * .4 - s.gape * .34 - toss * .3, LY * .30 + shake * .5 - Math.sin(w1 + .5) * amp * 1.1, shake * .5); B.jaw.rotation.set(-open + s.gape * .72, 0, 0);
    // tail: sways and swims in yaw, and is laid on the ground (or hangs in the water) in pitch
    B.pelvis.updateMatrixWorld(true); object.updateMatrixWorld(true); let px = 0; const rolled = eatMix > .15;
    for (let i = 0; i < 10; i++) { const b = B['t' + i], k = i / 9, idle = Math.sin(s.t * .5 + s.seed - i * .32) * .018 * (1 - moving) + (st.state === 'alert' ? Math.sin(s.t * 1.6 - i * .5) * .025 : 0), curl = Math.sin(s.seed * 7 + i * .25) * .035 * land * (1 - moving);
      const ty = Math.sin(s.wave - .5 - i * .52) * waveA * mix(.45, 1.35, k) - Math.sin(w1 - .6 - i * .5) * amp * mix(.5, 1, k) * -1 - turn * mix(.05, .10, k) + idle + curl + (strikeT >= 0 ? Math.sin(strikeT * 16 - i * .6) * .16 * (1 - sm(.4, .9, strikeT)) : 0) + eatMix * Math.sin(eatT * 5.7 - i * .4) * .10;
      s.tail[i] = first ? ty : damp(s.tail[i], ty, 14 - i * .7, dt); let tp = 0;
      if (!rolled) { b.rotation.set(0, s.tail[i], 0); b.updateMatrixWorld(true); const len = i < 9 ? .2 : .3, j = b.matrixWorld.elements, x = j[12], yy = j[13], z = j[14], bx = -j[8], by = -j[9], bz = -j[10], radius = mix(.135, .035, k), g = Math.max(ground(x + bx * len, z + bz * len), sw > .5 ? fl + .17 - k * .10 : -9) + radius + land * s.h * .35 * (1 - k) * (1 - k); const cur = Math.asin(clamp(by, -1, 1)), need = Math.atan2(g - yy, len); tp = clamp(need - cur, -.42, .42); }
      s.tailP[i] = first ? tp : damp(s.tailP[i], tp, 16, dt); b.rotation.set(s.tailP[i], s.tail[i], 0); b.updateMatrixWorld(true); }
    const vx = fx * s.speed, vz = fz * s.speed; object.updateMatrixWorld(true); for (const l of legs) solveLeg(l, dt, yaw, vx, vz, sw, fwd);
    blink -= dt; if (blink < 0) blink = 2 + Math.random() * 7; first = false; if (camera) { lod.update(camera); }
  }
  return {
    object, radius: .55, height: .5, ready, species: 'caiman',
    set(o) { if (o.speed !== undefined) st.speed = Math.max(0, o.speed); if (o.turn !== undefined) st.turn = o.turn; if (o.look !== undefined) st.look = o.look; if (o.pitch !== undefined) st.pitch = o.pitch; if (o.roll !== undefined) st.roll = o.roll; if (o.state !== undefined) st.state = o.state; if (eatT >= 0 && ((o.state !== undefined && o.state !== 'eat' && o.state !== eatState) || st.speed > .4)) eatT = -1; },
    strike(t) { const dx = t.x - object.position.x, dz = t.z - object.position.z, r = Math.hypot(dx, dz); let a = Math.atan2(dx, dz) - object.rotation.y; strikeYaw = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1, 1); strikeD = clamp(r - 1.15, .15, 1.5); strikeP = -clamp(Math.atan2(t.y - object.position.y - .4, Math.max(r, .6)), -.2, .35); strikeT = 0; return .40; },
    devour() { eatT = 0; eatState = st.state; }, update,
    head(o) { if (!loaded) return o.copy(object.position).setY(object.position.y + .35).add(a0.set(Math.sin(object.rotation.y), 0, Math.cos(object.rotation.y))); return B.head.localToWorld(o.copy(eyeL).add(eyeR).multiplyScalar(.5)); },
    dispose() { object.removeFromParent(); for (const o of owned) o.dispose(); }
  };
}
