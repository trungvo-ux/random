// SOLDIERS. createSoldiers(ctx, guns) -> { ready, make({ side:'atk'|'def', look:0..4 }) -> { object, set(P, view), event(e), update(dt, camera), muzzle(out), eject(out,vel), hitboxes, debug, dispose } }
// Ten characters share one material and one set of pictures; each is a single skinned draw with three index lists over the same vertices. Bones are never
// three.js objects: motion.js poses flat arrays and the matrices go straight into the bone texture. Built by dev/soldiers.
import * as THREE from 'three';
import { Rig, Clips, clamp } from './soldier/rig.js';
import { Motion, HOLD } from './soldier/motion.js';
import { soldierMaterial } from './soldier/material.js';

const SHELL = { anvil: 0, bellows: 1 }, NADE = new Set(['he', 'flash', 'smoke', 'fire']);
const holdOf = id => NADE.has(id) ? 'nade' : ({ wren: 'pistol', magpie: 'pistol', anvil: 'pistol', hornet: 'smg', swift: 'smg', marten: 'rifle', heron: 'rifle', longcase: 'rifle', bellows: 'rifle', knife: 'knife', bomb: 'bomb', kit: 'tool' })[id] || 'rifle';

function unpack(buf) { // see dev/soldiers/pack.mjs
  const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), nv = H.nv; let o = 4 + n; const P = new Uint16Array(buf, o, nv * 3); o += nv * 6; const UV = new Uint16Array(buf, o, nv * 2); o += nv * 4; const ni = H.lod.reduce((a, b) => a + b, 0), I = new Uint16Array(buf, o, ni); o += ni * 2;
  const N = new Int8Array(buf, o, nv * 2); o += nv * 2; const TI = new Uint8Array(buf, o, nv); o += nv; const AO = new Uint8Array(buf, o, nv); o += nv; const J = new Uint8Array(buf, o, nv * 4); o += nv * 4; const W = new Uint8Array(buf, o, nv * 3);
  const p = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), w = new Uint8Array(nv * 4), t = new Uint8Array(nv * 4); for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) { p[i * 3 + k] = H.lo[k] + P[i * 3 + k] / 65535 * (H.hi[k] - H.lo[k]); w[i * 4 + k] = W[i * 3 + k]; t[i * 4 + k] = Math.min(255, Math.sqrt(H.tints[TI[i]][k]) * 255); } w[i * 4 + 3] = Math.max(0, 255 - W[i * 3] - W[i * 3 + 1] - W[i * 3 + 2]); t[i * 4 + 3] = AO[i];
    let x = N[i * 2] / 127, y = N[i * 2 + 1] / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1), b = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = a; y = b; } const l = 127 / Math.hypot(x, y, z); nor[i * 4] = x * l; nor[i * 4 + 1] = y * l; nor[i * 4 + 2] = z * l; }
  const at = { position: new THREE.BufferAttribute(p, 3), normal: new THREE.BufferAttribute(nor, 4, true), uv: new THREE.BufferAttribute(new Uint16Array(UV), 2, true), tint: new THREE.BufferAttribute(t, 4, true), skinIndex: new THREE.BufferAttribute(new Uint8Array(J), 4), skinWeight: new THREE.BufferAttribute(w, 4, true) }, sph = new THREE.Sphere(new THREE.Vector3(0, .8, 0), 1.7), box = new THREE.Box3(new THREE.Vector3(-1.2, -.3, -1.2), new THREE.Vector3(1.2, 2, 1.2));
  let a = 0; const lod = H.lod.map(c => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(new THREE.BufferAttribute(new Uint16Array(I.subarray(a, a += c)), 1)); g.boundingSphere = sph; g.boundingBox = box; return g; }); return { H, lod, sph, box };
}
// the few bone facts Rig needs, without a scene graph
function bonesOf(H) { const b = H.bones.map((name, i) => ({ isBone: true, name, children: [], parent: null, position: new THREE.Vector3(...H.bpos[i]), quaternion: new THREE.Quaternion() })); H.parent.forEach((p, i) => { if (p >= 0) { b[i].parent = b[p]; b[p].children.push(b[i]); b[i].position.sub(new THREE.Vector3(...H.bpos[p])); } }); return b; }

export function createSoldiers(ctx, guns) {
  const mat = soldierMaterial(ctx), data = new Map(); let json = null; const small = ctx.quality.phone || ctx.quality.name === 'low';
  const load = key => { if (!data.has(key)) data.set(key, ctx.buffer(`soldiers/${key}.bin`).then(unpack)); return data.get(key); };
  const clipsP = ctx.json('soldiers/clips.json').then(j => json = j), ready = Promise.all([mat.ready, clipsP, ...['atk', 'def'].flatMap(s => [0, 1, 2, 3, 4].map(i => load(s + i)))]).then(() => { });
  const boxes = ctx.layout?.boxes || [], solid = boxes.filter(b => b.tag !== 'floor' && b.tag !== 'clip');
  // is there room to fall that way? sampled at knee height along 1.5 m
  const roomy = (x, y, z, dx, dz) => { for (let d = .5; d <= 1.55; d += .35) { const X = x + dx * d, Z = z + dz * d, Y = y + .35; for (const b of solid) if (X > b.min[0] - .08 && X < b.max[0] + .08 && Z > b.min[2] - .08 && Z < b.max[2] + .08 && Y > b.min[1] && Y < b.max[1]) return false; } return true; };
  // top of whatever lies under a foot, at most `y` high
  const near = [], ground = (x, z, y) => { let g = -9; for (const b of near) if (b.max[1] <= y && b.max[1] > g && x > b.min[0] && x < b.max[0] && z > b.min[2] && z < b.max[2]) g = b.max[1]; for (const r of ctx.layout?.ramps || []) if (x > r.min[0] && x < r.max[0] && z > r.min[2] && z < r.max[2]) { const a = r.dir[1] === 'x' ? 0 : 2, q = a ? z : x, t = clamp((q - r.min[a]) / (r.max[a] - r.min[a]), 0, 1), h = r.min[1] + (r.max[1] - r.min[1]) * (r.dir[0] === '+' ? t : 1 - t); if (h <= y + .3 && h > g) g = h; } return g < -8 ? y - .5 : g; };

  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), vi = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.6);
  function make({ side = 'atk', look = 0 } = {}) {
    const object = new THREE.Group(); object.name = `soldier-${side}${look}`; const s = { object, side, look, ready: false }; let M = null, rig = null, mesh = null, skel = null, lods = null, gun = null, gunId = null, disposed = false, lastAlive = true, view = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, P = null, spare = null, magHome = null, lodNow = -1, far = 0, debt = 0, dbg = null, nodesN = null, prevT = 0, drawT = -1; const I = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, grounded: true, eyeY: 1.63, crouch: 0, act: false, scope: 0 }, v3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), mz = new THREE.Vector3(0, 1.4, .6);
    s.ready = Promise.all([load(side + look), clipsP, mat.ready]).then(([D]) => {
      if (disposed) return; lods = D.lod; rig = new Rig(bonesOf(D.H)); M = new Motion(rig, new Clips(json, rig)); const n = rig.n, order = D.H.bones.map(b => rig.ix[b]), rest = D.H.bpos;
      mesh = new THREE.SkinnedMesh(lods[small ? 1 : 0], mat.material); mesh.boundingSphere = D.sph; mesh.boundingBox = D.box; mesh.bindMode = THREE.DetachedBindMode; mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = object.name; mesh.userData.dynamic = true;
      skel = new THREE.Skeleton(D.H.bones.map(() => new THREE.Bone()), D.H.bones.map(() => new THREE.Matrix4())); skel.computeBoneTexture(); const bm = skel.boneMatrices; let dirty = true;
      s.write = () => { const { W, P: p } = rig; for (let b = 0; b < n; b++) { const i = order[b], a = i * 4, x = W[a], y = W[a + 1], z = W[a + 2], w = W[a + 3], r = rest[b], o = b * 16, xx = 2 * x * x, yy = 2 * y * y, zz = 2 * z * z, xy = 2 * x * y, xz = 2 * x * z, yz = 2 * y * z, wx = 2 * w * x, wy = 2 * w * y, wz = 2 * w * z, m0 = 1 - yy - zz, m1 = xy + wz, m2 = xz - wy, m4 = xy - wz, m5 = 1 - xx - zz, m6 = yz + wx, m8 = xz + wy, m9 = yz - wx, m10 = 1 - xx - yy;
        bm[o] = m0; bm[o + 1] = m1; bm[o + 2] = m2; bm[o + 4] = m4; bm[o + 5] = m5; bm[o + 6] = m6; bm[o + 8] = m8; bm[o + 9] = m9; bm[o + 10] = m10; bm[o + 12] = p[i * 3] - (m0 * r[0] + m4 * r[1] + m8 * r[2]); bm[o + 13] = p[i * 3 + 1] - (m1 * r[0] + m5 * r[1] + m9 * r[2]); bm[o + 14] = p[i * 3 + 2] - (m2 * r[0] + m6 * r[1] + m10 * r[2]); bm[o + 15] = 1; } dirty = true; };
      skel.update = () => { if (dirty) { skel.boneTexture.needsUpdate = true; dirty = false; } }; mesh.bind(skel, new THREE.Matrix4()); object.add(mesh); M.ground = ctx.layout ? ground : null; M.rack = true; s.motion = M; s.rig = rig; s.mesh = mesh; if (gunId) { const g = gunId; gunId = null; arm(g); }
    });
    function arm(id) { if (id === gunId) return; gunId = id; if (gun) { object.remove(gun); gun = null; } nodesN = null; if (!M) return; M.hold = holdOf(id); M.boltT = -1; M.pumpK = 0; if (!guns || !id) return; gun = guns.make(id, { lod: 'world' }); if (!gun) return; gun.traverse(o => { if (o.isMesh) { o.castShadow = !small; o.receiveShadow = true; } }); object.add(gun); }
    // node positions in gun space; read lazily because meshes may land after make()
    function nodes() { if (!gun) return null; if (nodesN && nodesN.src === gun.children.length + (gun.userData.travel ? 1 : 0)) return nodesN; const N = { src: gun.children.length + (gun.userData.travel ? 1 : 0) }; for (const k of ['muzzle', 'eject', 'gripR', 'gripL', 'mag', 'bolt', 'pump', 'stock', 'shell']) { const o = gun.getObjectByName(k); if (o) N[k] = [o.position.x, o.position.y, o.position.z]; } { const u = gun.userData.out; M.out = u ? (u.isVector3 ? u.toArray() : u) : [0, -1, 0]; } M.travel = gun.userData.travel || .06; magHome = N.mag ? [...N.mag] : null; return nodesN = N; }
    function pose(dt) { // everything that costs time
      M.nodes = nodes(); M.update(dt, I); s.write();
      if (gun) { gun.visible = !M.dead && !(M.thr > .40) && !(I.act && gunId !== 'bomb' && gunId !== 'kit'); gun.position.set(...M.gp); gun.quaternion.set(...M.gq); const mag = magHome && gun.getObjectByName('mag'); if (mag) { if (M.mag) { q4.copy(gun.quaternion).invert(); v3.set(M.lh[0] - M.gp[0], M.lh[1] - M.gp[1], M.lh[2] - M.gp[2]).applyQuaternion(q4); const o = M.out; mag.position.set(v3.x - o[0] * .07, v3.y - o[1] * .07, v3.z - o[2] * .07); mag.visible = M.mag !== 2; } else { mag.position.set(...magHome); mag.visible = true; } } const pump = gun.getObjectByName('pump'); if (pump && nodesN?.pump) pump.position.z = nodesN.pump[2] - (M.pumpK || 0); }
    }
    Object.assign(s, {
      // P: the player from the simulation. view: where to draw him this frame (already interpolated)
      set(p, w) {
        P = p; if (w) Object.assign(view, w); else { view.x = p.x; view.y = p.y; view.z = p.z; view.yaw = p.yaw; view.pitch = p.pitch; } I.x = view.x; I.y = view.y; I.z = view.z; I.yaw = view.yaw; I.pitch = view.pitch; I.vx = p.vx || 0; I.vz = p.vz || 0; I.grounded = p.grounded !== false; I.eyeY = w?.eyeY ?? p.eyeY ?? 1.63; I.crouch = p.crouch || 0; I.act = !!p.act; I.scope = p.scope || 0; object.position.set(view.x, view.y, view.z); object.rotation.y = view.yaw;
        if (p.alive === false) { if (M && lastAlive && !M.dead) die(0, -1, {}); } else if (M && M.dead) { M.revive(); lodNow = -1; } lastAlive = p.alive !== false; if (p.weapon && p.weapon !== gunId) arm(p.weapon);
        if (M) { M.blind = clamp(p.blind ? (p.blind.k ?? 0) : 0, 0, 1); M.pin = !!p.pin; M.reT = p.reload ? clamp(p.reload.t / p.reload.len, 0, 1) : -1; M.drawK = p.draw ? clamp(p.draw.t / p.draw.len, 0, 1) : 1; }
      },
      event(e) { if (!M || !P || e.id !== P.id) return; switch (e.type) {
        case 'shot': M.shot(gunId === 'longcase' ? 2 : gunId === 'bellows' ? 1.9 : gunId === 'hornet' || gunId === 'swift' ? .6 : 1); if (gunId === 'bellows') M.pumpT = 0; if (gunId === 'longcase') s.boltIn = .28; break;
        case 'swing': M.sw = 0; M.swH = e.heavy; break; case 'throw': M.thr = .16; break; case 'land': M.dipV -= clamp((e.drop || 0) * .5, .25, 1.6); break;
        case 'hurt': if (!M.dead) { const c = Math.cos(view.yaw), n = Math.sin(view.yaw); M.hurt((e.dx || 0) * c - (e.dz || 0) * n, (e.dx || 0) * n + (e.dz || 0) * c, e.part); } break;
        case 'kill': lastAlive = false; die(e.dx || 0, e.dz || 0, e); break; } },
      update(dt, camera) {
        if (!M) return; const sh = object.visible; if (!sh) return; if (M.pumpT >= 0) { M.pumpT += dt; const t = M.pumpT, a = clamp((t - .22) / .14, 0, 1), b = clamp((t - .42) / .14, 0, 1); M.pumpK = (M.travel || .09) * (a - b); if (t > .6) { M.pumpT = -1; M.pumpK = 0; } } if (s.boltIn > 0) { s.boltIn -= dt; if (s.boltIn <= 0) M.boltT = 0; }
        let l = small ? 1 : 0, rate = 1; if (camera) { v3.setFromMatrixPosition(camera.matrixWorld); far = Math.hypot(v3.x - view.x, v3.y - view.y - 1, v3.z - view.z) * Math.tan((camera.fov || 74) * Math.PI / 360) / .7536; l = far < (small ? 0 : 10) ? 0 : far < (small ? 14 : 24) ? 1 : 2; if (lodNow >= 0 && l !== lodNow && Math.abs(far - (Math.min(l, lodNow) ? (small ? 14 : 24) : 10)) < 1) l = lodNow; rate = far > 45 ? 2 : 1;
          // out of the picture: a few poses a second are plenty for shadows and for the moment he comes back in
          fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, vi.copy(camera.matrixWorld).invert())); ball.center.set(view.x, view.y + .9, view.z); if (!fr.intersectsSphere(ball)) { rate = 6; l = Math.max(l, 1); } } if (l !== lodNow) { lodNow = l; mesh.geometry = lods[l]; }
        near.length = 0; for (const b of boxes) if (b.tag !== 'clip' && b.max[1] < view.y + .5 && b.max[1] > view.y - .7 && view.x > b.min[0] - 1.8 && view.x < b.max[0] + 1.8 && view.z > b.min[2] - 1.8 && view.z < b.max[2] + 1.8) near.push(b);
        debt += dt; if (rate > 1 && (s.tick = (s.tick | 0) + 1) % rate) return; pose(debt); debt = 0; if (dbg) boxesAt();
      },
      muzzle(out) { if (gun && nodesN?.muzzle) v3.set(...nodesN.muzzle).applyQuaternion(gun.quaternion).add(gun.position); else v3.copy(mz); return out.copy(v3).applyAxisAngle(THREE.Object3D.DEFAULT_UP, view.yaw).add(object.position); },
      eject(out, vel) { if (gun && nodesN?.eject) v3.set(...nodesN.eject).applyQuaternion(gun.quaternion).add(gun.position); else v3.copy(mz); out.copy(v3).applyAxisAngle(THREE.Object3D.DEFAULT_UP, view.yaw).add(object.position); if (vel) vel.set(-Math.cos(view.yaw) * 1.9, 1.5, Math.sin(view.yaw) * 1.9); return out; },
      // the simulation's volumes in this man's own frame, for checking the pose against
      hitboxes(eyeY = I.eyeY) { const k = eyeY > 1.62 ? 1 : 1.37 / 1.83 + (1 - 1.37 / 1.83) * (eyeY - 1.17) / (1.63 - 1.17); return [{ part: 'head', r: .12, a: [0, eyeY + .02, .06], b: [0, eyeY + .02, .06] }, { part: 'chest', r: .20, a: [0, 1.42 * k, 0], b: [0, 1.15 * k, 0] }, { part: 'stomach', r: .19, a: [0, 1.12 * k, 0], b: [0, .95 * k, 0] }, ...[-1, 1].map(g => ({ part: 'leg', r: .10, a: [g * .10, .88 * k, 0], b: [g * .10, .10, 0] }))]; },
      debug(on = true) { if (dbg) { object.remove(dbg); dbg = null; } if (on) { dbg = new THREE.Group(); object.add(dbg); } },
      dispose() { disposed = true; object.removeFromParent(); skel?.dispose(); }
    });
    function boxesAt() { dbg.clear(); for (const h of s.hitboxes()) { const a = new THREE.Vector3(...h.a), b = new THREE.Vector3(...h.b), m = new THREE.Mesh(new THREE.CapsuleGeometry(h.r, a.distanceTo(b), 4, 14), new THREE.MeshBasicMaterial({ color: { head: 0xff3020, chest: 0xffb020, stomach: 0x30c040, leg: 0x3080ff }[h.part], wireframe: true, transparent: true, opacity: .5, depthTest: false })); m.position.copy(a).add(b).multiplyScalar(.5); dbg.add(m); } }
    function die(dx, dz, e) { if (!M || M.dead) return; const c = Math.cos(view.yaw), n = Math.sin(view.yaw), h = Math.hypot(dx, dz) || 1; const lx = (dx * c - dz * n) / h, lz = (dx * n + dz * c) / h; M.die(lx, lz, { head: e.head, crouch: I.crouch, seed: ((P?.id ?? 0) * .37 + view.x * 1.7 + view.z * 2.3) % 1 + 1 & 0 || Math.abs(Math.sin(view.x * 12.9 + view.z * 78.2 + (P?.id ?? 0)) * 43758.5) % 1, clear: ctx.layout ? (a, b) => roomy(view.x, view.y, view.z, a * c + b * n, b * c - a * n) : null }); }
    return s;
  }
  return { ready, make, material: mat.material };
}
