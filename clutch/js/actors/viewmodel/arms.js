// First-person arms: one packed right arm, mirrored for the left, on a hand-made skeleton. Every bone keeps its bind orientation as "no rotation",
// so a pose is just a rotation per bone in view space (+X the player's left, +Y up, +Z ahead) and nothing has to be read back from the scene graph.
import * as THREE from 'three';
const { Vector3: V, Quaternion: Q, Matrix4: M } = THREE, FN = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'], v = () => new V(), clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const A = v(), B = v(), C = v(), m1 = new M(), q1 = new Q(), q2 = new Q(), q3 = new Q(), one = new V(1, 1, 1);
// rotation carrying the axes (f0, n0) onto (f, n); each pair at right angles
export function frame(out, f0, n0, f, n) { const s0 = A.crossVectors(f0, n0), s1 = B.crossVectors(f, n); m1.set(f0.x, f0.y, f0.z, 0, n0.x, n0.y, n0.z, 0, s0.x, s0.y, s0.z, 0, 0, 0, 0, 1); const a = q1.setFromRotationMatrix(m1.transpose()).conjugate(); m1.set(f.x, n.x, s1.x, 0, f.y, n.y, s1.y, 0, f.z, n.z, s1.z, 0, 0, 0, 0, 1); return out.setFromRotationMatrix(m1).multiply(a); }

// A pose of the fingers is 20 numbers in degrees: thumb [swing across, lift out, roll, bend 2, bend 3], then per finger [knuckle, middle, tip, spread] less the shared layout below.
export const POSE_N = 21; // thumb 5, four fingers x 4
export class Arm {
  constructor(meta, side) {
    this.side = side; const mir = side === 'L' ? -1 : 1, g = a => new V(a[0] * mir, a[1], a[2]); this.J = {}; for (const k in meta.joints) this.J[k] = g(meta.joints[k]); const J = this.J;
    this.f = g(meta.f); this.n = g(meta.n); this.s = g(meta.s); this.fax = J.Hand.clone().sub(J.Fore).normalize(); this.up = J.Arm.clone().sub(J.Fore).normalize(); this.foreLen = J.Hand.distanceTo(J.Fore);
    this.bones = meta.bones.map(n => { const b = new THREE.Bone(); b.name = n + side; b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    const at = i => i === 0 ? J.Arm : i < 4 ? J.Fore : i === 4 ? J.Hand : J[meta.bones[i]]; this.at = meta.bones.map((_, i) => at(i)); this.q = meta.bones.map(() => new Q()); this.p = meta.bones.map(() => v());
    this.skeleton = new THREE.Skeleton(this.bones, this.at.map(p => new M().makeTranslation(-p.x, -p.y, -p.z)));
    // finger axes. bend turns the segment towards the palm; angles are measured from a straight finger, so the relaxed curl of the bind pose is taken off
    this.fing = FN.map((n, k) => { const seg = [1, 2, 3].map(i => J[n + (i + 1)].clone().sub(J[n + i]).normalize()), pad = k ? this.n.clone() : this.s.clone().multiplyScalar(-.75).addScaledVector(this.n, .65); if (!k) pad.addScaledVector(seg[1], -pad.dot(seg[1])).normalize();
      const ax = seg.map((d, i) => { const w = k ? seg[0].clone().multiplyScalar(.5).addScaledVector(d, .5) : d; return v().crossVectors(w, pad).normalize(); }), ang = (a, b, x) => Math.atan2(v().crossVectors(a, b).dot(x), a.dot(b));
      const rest = seg.map((d, i) => k ? ang(i ? seg[i - 1] : this.f, d, ax[i]) : i ? ang(seg[i - 1], d, ax[i]) : 0); return { seg, pad, ax, rest, len: [1, 2, 3].map(i => J[n + (i + 1)].distanceTo(J[n + i])), rad: [.0095, .0085, .0078].map(r => r * [1.12, 1, 1.03, .97, .86][k]) }; });
    this.wrist = v(); this.elbow = v(); this.pose = new Float32Array(POSE_N);
  }
  // hand: wrist position and rotation in view space; elbow: where the elbow would like to be; pose: finger numbers
  set(wrist, rot, elbow, pose, bend = .95) {
    const { q, p } = this, D = PD.subVectors(wrist, elbow).normalize(), hf = PF.copy(this.f).applyQuaternion(rot); let a = Math.acos(clamp(D.dot(hf), -1, 1)); if (a > bend) { q2.setFromUnitVectors(D, hf); q3.identity().slerp(q2, 1 - bend / a); D.applyQuaternion(q3); }
    this.wrist.copy(wrist); q[4].copy(rot); p[4].copy(wrist); PE.copy(wrist).addScaledVector(D, -this.foreLen); this.elbow.copy(PE);
    // forearm with no twist at the wrist, and forearm with no twist at the elbow; the bones between share the turn
    q[3].setFromUnitVectors(PG.copy(this.fax).applyQuaternion(rot), D).multiply(rot); const sh = this.side === 'R' ? -1 : 1, u = PH.set(sh * .19, -.26, -.18).sub(PE); u.addScaledVector(D, -u.dot(D)); if (u.lengthSq() < 1e-5) u.set(0, 1, 0).addScaledVector(D, -D.y); u.normalize(); const u0 = PU.copy(this.up).addScaledVector(this.fax, -this.up.dot(this.fax)).normalize();
    frame(q[1], this.fax, u0, D, u); // a forearm turns about 75 degrees at most before the elbow has to follow
    q2.copy(q[3]).multiply(q3.copy(q[1]).invert()); if (q2.w < 0) q2.set(-q2.x, -q2.y, -q2.z, -q2.w); const tw = 2 * Math.acos(Math.min(1, q2.w)); if (tw > 1.3) { q3.identity().slerp(q2, 1 - 1.3 / tw); q[1].premultiply(q3); } q[2].slerpQuaternions(q[1], q[3], .5); q[3].slerpQuaternions(q[1], q[3], .92); p[1].copy(PE); p[2].copy(PE); p[3].copy(PE);
    const ua = PG.set(sh * .19, -.26, -.18).sub(PE).normalize(); { const c = -ua.dot(D); if (c < .62) { ua.addScaledVector(D, c).normalize().multiplyScalar(.785).addScaledVector(D, -.62); } }  // never folded so tight that the sleeve breaks
    q[0].setFromUnitVectors(PH.copy(this.up).applyQuaternion(q[1]), ua).multiply(q[1]); p[0].copy(PE).add(PH.subVectors(this.J.Arm, this.J.Fore).applyQuaternion(q[0]));
    this.fingers(pose); for (let i = 0; i < q.length; i++) this.bones[i].matrixWorld.compose(p[i], q[i], one);
  }
  fingers(P) { this.pose.set(P); const R = Math.PI / 180, { q, p, at } = this; for (let k = 0; k < 5; k++) { const F = this.fing[k], b = 5 + k * 3; let par = 4;
      for (let i = 0; i < 3; i++) { const j = b + i, o = q[j]; if (!k) { if (!i) { o.setFromAxisAngle(this.n, P[0] * R * (this.side === 'R' ? 1 : -1)); q1.setFromAxisAngle(this.f, P[1] * R * (this.side === 'R' ? 1 : -1)); o.multiply(q1); q1.setFromAxisAngle(F.seg[0], P[2] * R * (this.side === 'R' ? 1 : -1)); o.multiply(q1); } else o.setFromAxisAngle(F.ax[i], P[2 + i] * R - F.rest[i]); }
        else { const w = 5 + (k - 1) * 4; o.setFromAxisAngle(F.ax[i], P[w + i] * R - F.rest[i]); if (!i) { q1.setFromAxisAngle(this.n, P[w + 3] * R * (this.side === 'R' ? 1 : -1)); o.premultiply(q1); } }
        o.premultiply(q[par]); p[j].subVectors(at[j], at[par]).applyQuaternion(q[par]).add(p[par]); par = j; } } }
  // a point given along the hand (f), towards the thumb (s) and out of the palm (n), metres from the wrist
  point(out, f, s, n) { return out.copy(this.f).multiplyScalar(f).addScaledVector(this.s, s).addScaledVector(this.n, n).applyQuaternion(this.q[4]).add(this.p[4]); }
}
const PD = v(), PF = v(), PE = v(), PG = v(), PH = v(), PU = v();

export async function loadArms(ctx) {
  const buf = await ctx.buffer('hands/arms.bin'), n = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), off = 4 + n, TY = { u2: Uint16Array, u1: Uint8Array, i1: Int8Array };
  const get = (r, t) => new TY[t](buf, off + r[0], r[1]), geos = {}, mats = {};
  const geo = (look, side) => { const L = meta.looks[look], g = new THREE.BufferGeometry(), N = L.count, P = get(L.p, 'u2'), k = L.scale / 65535, pos = new Float32Array(N * 3), nr = new Int8Array(get(L.n, 'i1')), mir = side === 'L'; for (let i = 0; i < N; i++) { const j = i * 3; pos[j] = P[j] * k + L.lo[0]; pos[j + 1] = P[j + 1] * k + L.lo[1]; pos[j + 2] = P[j + 2] * k + L.lo[2]; if (mir) { pos[j] = -pos[j]; nr[j] = -nr[j]; } }
    { const a = meta.joints.Arm, f = meta.joints.Fore, d = [a[0] - f[0], a[1] - f[1], a[2] - f[2]], l = Math.hypot(...d), m = mir ? -1 : 1; // the cut end of the sleeve is drawn out behind the shoulder, so it never shows
      for (let i = 0; i < N * 3; i += 3) { const t = ((pos[i] * m - f[0]) * d[0] + (pos[i + 1] - f[1]) * d[1] + (pos[i + 2] - f[2]) * d[2]) / l / l, e = Math.max(0, t - .45) * 2.2; if (e) { pos[i] += d[0] * e * m; pos[i + 1] += d[1] * e; pos[i + 2] += d[2] * e; } } }
    const idx = []; for (const [, sd, ...r] of L.parts) { if (sd === 1 && !mir || sd === 2 && mir) continue; const T = get(r, 'u2'); for (let i = 0; i < T.length; i += 3) mir ? idx.push(T[i], T[i + 2], T[i + 1]) : idx.push(T[i], T[i + 1], T[i + 2]); }
    const at = (nm, a, s, nz) => g.setAttribute(nm, new THREE.BufferAttribute(a, s, nz)); at('position', pos, 3); at('normal', nr, 3, true); at('uv', get(L.uv, 'u2'), 2, true); at('skinIndex', get(L.ji, 'u1'), 4); at('skinWeight', get(L.jw, 'u1'), 4, true); at('aDet', get(L.d, 'u1'), 2, true); g.setIndex(idx); return g; };
  const [weave, pores] = await Promise.all([ctx.tex('hands/weave.webp', { repeat: true }), ctx.tex('hands/pores.webp', { repeat: true })]);
  const mat = async look => { const [c, nr, o] = await Promise.all([ctx.tex(`hands/${look}_col.webp`, { srgb: true }), ctx.tex(`hands/${look}_nor.webp`), ctx.tex(`hands/${look}_orm.webp`)]), m = new THREE.MeshStandardMaterial({ map: c, normalMap: nr, roughnessMap: o, metalnessMap: o, aoMap: o, metalness: 1, roughness: 1, aoMapIntensity: 1, color: look === 'jackal' ? 0xe6d9cf : 0xd2d0d0 }); m.name = 'arms-' + look;
    // weave and pores too fine for the atlas; a little of the light that hits skin comes back red from the shadow side
    m.onBeforeCompile = s => { Object.assign(s.uniforms, { uWeave: { value: weave }, uPores: { value: pores } }); s.vertexShader = 'attribute vec2 aDet; varying vec2 vDet;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDet = aDet;');
      s.fragmentShader = 'varying vec2 vDet; uniform sampler2D uWeave, uPores;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale; mapN.xy += ( texture2D( uWeave, vNormalMapUv * 34. ).xy * 2. - 1. ) * .55 * vDet.x + ( texture2D( uPores, vNormalMapUv * 16. ).xy * 2. - 1. ) * .30 * vDet.y;'))
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if ( vDet.y > .5 ) { float lum = dot( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3( .33 ) ); float lb = dot( diffuseColor.rgb, vec3( .33 ) ); float sh = clamp( 1. - lum / ( lb * 1.2 + 1e-4 ), 0., 1. ); reflectedLight.indirectDiffuse *= mix( vec3( 1. ), vec3( 1.28, .98, .90 ), sh ); reflectedLight.directDiffuse *= mix( vec3( 1. ), vec3( 1.22, .97, .88 ), sh ); }`); }; return m; };
  return { meta, arm: side => new Arm(meta, side), async mesh(look, side, arm) { const m = await (mats[look] ??= mat(look)), g = geos[look + side] ??= geo(look, side), o = new THREE.SkinnedMesh(g, m); o.bindMode = THREE.DetachedBindMode; o.bind(arm.skeleton, new M()); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.name = 'arm' + side; return o; } };
}
