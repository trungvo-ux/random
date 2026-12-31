// HANDS. createViewmodel(ctx, guns) -> { ready, scene, camera, setSide(side, look), event(e), update(dt, P, S, { dyaw, dpitch }, alpha), inspect(), muzzle(out), eject(out, vel) }
// Everything is laid out in view space (+X the player's left, +Y up, +Z ahead) under one root that follows the main camera, so guns, arms and flash sit in world coordinates.
// The pose of a frame is a function of P (reload.t, draw.t, act.t, pin.t, fireT, throwT ...) plus a few springs, so it can be picked up half way through: spectating, taking over a bot.
import * as THREE from 'three';
import { loadArms, frame, POSE_N } from './viewmodel/arms.js';
import { HOLDS, POSES, PINCH } from './viewmodel/data.js';
import { GRIPS } from './viewmodel/grips.js';
import * as C from './viewmodel/clips.js';
import { ITEMS } from '../sim/items.js';

const { Vector3: V, Quaternion: Q, Matrix4: M } = THREE, D = Math.PI / 180, { sin, cos, abs, min, max, exp, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ZERO = [[0, 0, 0, 0, 0, 0, 0]], GRIP = [[0, 'grip']], LOW = [[0, 'low']], isNade = id => id === 'he' || id === 'flash' || id === 'smoke' || id === 'fire';
// one smooth curve through keys [time, ...values]: slopes from the neighbours, none at a turning point, so nothing overshoots
const slope = (K, i, c) => { if (i <= 0 || i >= K.length - 1) return 0; const a = (K[i][c] - K[i - 1][c]) / (K[i][0] - K[i - 1][0] || 1e-6), b = (K[i + 1][c] - K[i][c]) / (K[i + 1][0] - K[i][0] || 1e-6); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
export function track(K, u, out, n) { let i = 0; while (i < K.length - 1 && u >= K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; if (!b || u <= a[0]) { for (let c = 0; c < n; c++) out[c] = a[c + 1]; return out; }
  const h = b[0] - a[0], t = (u - a[0]) / h, t2 = t * t, t3 = t2 * t; for (let c = 0; c < n; c++) out[c] = (2 * t3 - 3 * t2 + 1) * a[c + 1] + (t3 - 2 * t2 + t) * h * slope(K, i, c + 1) + (3 * t2 - 2 * t3) * b[c + 1] + (t3 - t2) * h * slope(K, i + 1, c + 1); return out; }
const one = [0], curve = (K, u) => K ? track(K, u, one, 1)[0] : 0;
class Spring { constructor(k, c) { this.k = k; this.c = c; this.v = this.s = 0; } step(to, dt) { for (let l = min(dt, .1); l > 0; l -= .004) { const h = min(.004, l); this.s += ((to - this.v) * this.k - this.s * this.c) * h; this.v += this.s * h; } return this.v; } }
const hand = () => ({ p: new V(), q: new Q(), h: new Float32Array(POSE_N), e: new V() }), copyHand = (a, b) => { a.p.copy(b.p); a.q.copy(b.q); a.h.set(b.h); a.e.copy(b.e); return a; };
const join = (list, tail) => tail ? [...list, ...tail] : list;

// Hands that are not on their usual grip. Pinches instead give g = thumb to fingers and f = where the thumb side of the hand faces.
// sp: whose space; ref: the part of the hand that lands on `at`, metres from the wrist along the hand, towards the thumb, out of the palm
const TIP = PINCH.pinch.ref, HOOK = [.118, .010, .042], PALM = [.075, .0, .020];
const SPOTS = {
  low: { sp: 'view', f: [-.10, .45, .88], n: [-.80, .10, -.1], ref: PALM, at: [.17, -.36, .16], pose: 'relax' },
  belt: { sp: 'view', f: [-.30, .30, .85], n: [-.75, .35, .1], ref: PALM, at: [.13, -.33, .24], pose: 'hook' },
  slide: { sp: 'bolt', g: [-1, -.10, .15], f: [0, .35, -1], at: [.0, .004, -.030], pose: 'grab', el: [.30, -.28, .10] },
  port0: { sp: 'shell', g: [-1, .15, 0], f: [0, .55, .83], at: [.010, -.055, -.015], pose: 'grab' }, port: { sp: 'shell', g: [-1, .15, 0], f: [0, .55, .83], at: [.0, -.004, -.004], pose: 'grab' },
  pin: { sp: 'pin', g: [-.62, -.25, .72], f: [.15, .8, .1], at: [0, 0, 0], pose: 'pinch', el: [.30, -.34, .16] }, pinOut: { sp: 'pin', g: [-.62, -.15, .72], f: [.15, .8, .1], at: [.15, -.01, -.03], pose: 'pinch', el: [.34, -.36, .16] },
  key: { sp: 'key', f: [.16, -.42, .86], n: [.10, -.88, -.42], ref: [.184, .036, .056], at: [0, .002, 0], pose: 'point' },
  wire: { sp: 'view', g: [-.72, -.42, .55], f: [.1, .8, -.1], at: [.010, -.135, .470], pose: 'pinch', el: [.26, -.40, .22] }, shield: { sp: 'view', f: [-.55, .72, .30], n: [.1, -.35, .93], ref: PALM, at: [.02, -.01, .30], pose: 'open' }
};
const BOLTS = {
  marten: { sp: 'bolt', f: [-.82, -.34, .46], n: [.10, -.86, -.50], ref: [.112, .012, .050], at: [-.030, -.002, .010], pose: 'claw' }, heron: { sp: 'bolt', g: [-1, -.05, .15], f: [0, .35, -1], at: [0, .002, -.004], pose: 'wide', el: [.36, -.24, .16] },
  hornet: { sp: 'bolt', g: [-1, -.10, .20], f: [0, .35, -1], at: [0, .012, .0], pose: 'grab', el: [.32, -.28, .18] }, swift: { sp: 'bolt', f: [-.40, .20, .88], n: [-.88, -.20, -.40], ref: HOOK, at: [.012, .0, .010], pose: 'hook' },
  longcase: { sp: 'bolt', g: [.45, -.05, .88], f: [-.35, .75, -.35], at: [-.064, -.038, -.033], pose: 'grab', el: [-.26, -.36, .02] }
};
// How a rest hold bends the arms: where the elbows would like to be
const ELBOW = { R: [-.200, -.330, .020], L: [.215, -.330, .180], pistolL: [.190, -.330, .080] };

export function createViewmodel(ctx, guns) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, .01, 12), root = new THREE.Group(), held = new THREE.Group(); scene.add(root); root.add(held); root.matrixAutoUpdate = false; held.matrixAutoUpdate = false; root.name = 'viewmodel';
  const models = new Map(), TURN = new Q().setFromAxisAngle(new V(0, 1, 0), PI), arms = {}, meshes = {}; let A = null, look = 'jackal', item = null, gun = null, node = {}, lastId = -1, seen = null;
  const G = { p: new V(), q: new Q(), m: new M() }, off = new Float32Array(6), tmp6 = new Float32Array(6), mag6 = new Float32Array(6), kick = { from: new Float32Array(6), to: new Float32Array(6), v: new Float32Array(6), t: 9, home: .12 }, a1 = new V(), a2 = new V(), a3 = new V(), b1 = new V(), b2 = new V(), q1 = new Q(), q2 = new Q(), e1 = new THREE.Euler(), m1 = new M();
  const L = hand(), R = hand(), HA = hand(), HB = hand(), oldL = hand(), oldR = hand(), old6 = new Float32Array(6), P20 = new Float32Array(POSE_N);
  const sway = { y: new Spring(420, 30), p: new Spring(420, 30) }, tilt = new Spring(190, 24), push = new Spring(190, 24), dip = new Spring(260, 19), air = new Spring(160, 22), low = new Spring(300, 32), scope = new Spring(900, 60), climb = new Spring(220, 30), daze = new Spring(120, 20);
  let clock = 0, stepN = 0, stepLast = 0, fade = 1, src = '', swingT = 9, swingK = 'a', flip = false, throwMode = 'full', inspectT = -1, pumpT = 9, dryT = 9, held6 = COPY(C.COCK.full), bobAmt = 0, trig = 0, me = null, peakU = 1, clipU = 0, shown = false, handsOnly = false, plantText = '', kickTo = [], wasEmpty = false;
  function COPY(a) { return Float32Array.from(a); }
  const rnd = () => Math.random() * 2 - 1;

  const ready = (async () => { A = await loadArms(ctx); for (const s of ['R', 'L']) arms[s] = A.arm(s); await setMeshes(); })();
  async function setMeshes() { const want = look, m = await Promise.all(['R', 'L'].map(s => meshes[want + s] ??= A.mesh(want, s, arms[s]))); if (want !== look) return; for (const k in meshes) { const o = await meshes[k]; o.visible = k.startsWith(look); o.userData.look ??= k.slice(0, -1); if (!o.parent) root.add(o); } }
  function take(id) { item = id; gun = null; for (const g of models.values()) g.visible = false; if (!id) { node = {}; return; }
    gun = models.get(id); if (!gun) { gun = guns.make(id, { lod: 'view' }); models.set(id, gun); held.add(gun); } gun.visible = true; node = {}; bindNodes(); }
  function bindNodes() { node.of = gun; node.kids = gun.children.length; for (const n of ['muzzle', 'eject', 'mag', 'bolt', 'pump', 'trigger', 'pin', 'spoon', 'shell', 'keypad', 'display', 'led', 'hammer', 'jaw', 'gripL']) { const o = gun.getObjectByName(n); if (o) { if (!o.userData.rest) o.userData.rest = { p: o.position.clone(), r: o.rotation.clone() }; node[n] = o; } } }
  const rest = n => node[n]?.userData.rest.p;

  // ---- hands on things, all answered in view space
  const compose = (H, at, q) => { H.p.applyQuaternion(q).add(at); H.q.premultiply(q); return H; };
  function spot(S, side, H) { const arm = arms[side], pk = S.g && PINCH[S.pose], r = pk ? pk.ref : S.ref, f = a1.set(...S.f).normalize(), n = a2.set(...(pk ? S.g : S.n)); H.h.set(POSES[S.pose]);
    if (pk) { n.normalize(); f.addScaledVector(n, -f.dot(n)).normalize(); b1.copy(arm.f).multiplyScalar(pk.gap[0]).addScaledVector(arm.s, pk.gap[1]).addScaledVector(arm.n, pk.gap[2]).normalize(); b2.copy(arm.f).addScaledVector(b1, -arm.f.dot(b1)).normalize(); frame(H.q, b1, b2, n, f); } else { n.addScaledVector(f, -n.dot(f)).normalize(); frame(H.q, arm.f, arm.n, f, n); }
    H.p.set(...S.at).sub(a3.copy(arm.f).multiplyScalar(r[0]).addScaledVector(arm.s, r[1]).addScaledVector(arm.n, r[2]).applyQuaternion(H.q)); return H; }
  function anchor(name, side, H, u) { H.e.set(...(side === 'R' ? ELBOW.R : ITEMS[item]?.cls === 'pistol' ? ELBOW.pistolL : ELBOW.L));
    if (name === 'grip') { const g = GRIPS[item]?.[side]; if (!g) return anchor('low', side, H, u); H.p.fromArray(g.p); H.q.fromArray(g.q); H.h.set(g.h); if (side === 'R' && node.trigger && trig > 0) { H.h[6] += 9 * trig; H.h[7] += 6 * trig; } if (side === 'L' && node.pump) H.p.add(a3.subVectors(node.pump.position, rest('pump'))); return compose(H, G.p, G.q); }
    if (name === 'mag') { const g = GRIPS[item]?.mag; if (!g || !node.mag) return anchor('low', side, H, u); H.p.fromArray(g.p); H.q.fromArray(g.q); H.h.set(g.h); compose(H, node.mag.position, node.mag.quaternion); return compose(H, G.p, G.q); }
    let S = name === 'bolt' ? BOLTS[item] : SPOTS[name]; if (!S) S = SPOTS.low; spot(S, side, H); if (S.el) H.e.set(...S.el);
    if (S.sp === 'view') return H;
    if (S.sp === 'bolt') { a3.copy(node.bolt.userData.rest.p); a3.z -= boltHand * (gun.userData.travel || 0); if (node.bolt.rotation.z) { a2.set(...S.at); H.p.sub(a2).applyQuaternion(q2.setFromAxisAngle(a1.set(0, 0, 1), node.bolt.rotation.z * .35)); H.q.premultiply(q2); H.p.add(a2.applyAxisAngle(a1, node.bolt.rotation.z)); } H.p.add(a3); return compose(H, G.p, G.q); }
    if (S.sp === 'key') { a3.copy(rest('keypad') || a3.set(0, .08, -.035)); a3.x += (1 - keyAt[0]) * .0245; a3.z += .038 - keyAt[1] * .0212; a3.y += .0052 + keyAt[2]; H.p.add(a3); return compose(H, G.p, G.q); }
    if (S.sp === 'pin') { H.p.add(rest('pin') || a3.set(0, .06, 0)); return compose(H, G.p, G.q); }
    H.p.add(rest(S.sp) || a3.set(0, 0, 0)); return compose(H, G.p, G.q); }
  let boltHand = 0; const keyAt = [0, 0, 0];
  function hands(K, side, u, out) { let i = 0; while (i < K.length - 1 && u >= K[i + 1][0]) i++; const a = K[i], b = K[i + 1]; anchor(a[1], side, out, u); if (!b || b[1] === a[1]) return out; const t = ss(a[0], b[0], u); if (t <= 0) return out; copyHand(HA, out); anchor(b[1], side, HB, u); return mixHand(out, HA, HB, t, side); }
  function mixHand(out, a, b, t, side) { const d = a.p.distanceTo(b.p), arc = sin(PI * t); out.p.lerpVectors(a.p, b.p, t); out.e.lerpVectors(a.e, b.e, t); out.p.y -= arc * d * .10; out.p.x += arc * d * (side === 'L' ? .10 : -.10); out.q.slerpQuaternions(a.q, b.q, t); const o = arc * min(1, d * 6) * .45; for (let i = 0; i < POSE_N; i++) { const h = a.h[i] + (b.h[i] - a.h[i]) * t; out.h[i] = h + (POSES.open[i] - h) * o; } return out; }

  function hit(e) { const k = C.KICK[e.item] || C.KICK.wren; kick.from.set(kick.v); kick.t = 0; kick.home = k[5]; const r = rnd(), s = .88 + Math.random() * .24; kick.to.set([rnd() * .0012, k[4] * s, -k[0] * s, k[3] * rnd(), k[1] * s, k[2] * (r + (r < 0 ? -.4 : .4)) * .7]); climb.s += k[6] * 9; inspectT = -1; }
  function event(e) { if (e.id !== undefined && e.id !== me) return; switch (e.type) {
    case 'shot': hit(e); break; case 'dry': dryT = 0; inspectT = -1; break;
    case 'land': dip.s -= clamp(.16 + e.drop * .16, .16, .62); break; case 'jump': dip.s += .10; break;
    case 'swing': swingT = 0; swingK = e.heavy ? 'heavy' : (flip = !flip) ? 'a' : 'b'; inspectT = -1; if (e.hit) dip.s += rnd() * .1; break;
    case 'throw': throwMode = e.mode || 'full'; break; case 'reload': if (e.stage === 'rack' && e.item === 'bellows') pumpT = 0; inspectT = -1; break;
    case 'draw': inspectT = -1; swingT = 9; pumpT = 9; flip = false; break; case 'hurt': dip.s += rnd() * .06; push.s -= .10; break; } }

  function update(dt, P, S, lk = {}, alpha = 0) {
    dt = min(dt, .1); clock += dt; swingT += dt; pumpT += dt; dryT += dt; kick.t += dt; follow(); shown = !!(P && P.alive !== false && A); root.visible = shown; if (!shown) return; me = P.id;
    const more = alpha / 64, act = P.act, defuse = act?.kind === 'defuse', want = defuse ? (P.kit ? 'kit' : null) : P.weapon; if (P.id !== lastId) { lastId = P.id; for (const s of [sway.y, sway.p, tilt, push, dip, air, low, scope, climb, daze]) s.v = s.s = 0; kick.v.fill(0); kick.t = swingT = pumpT = 9; inspectT = -1; src = ''; fade = 1; }
    if (want !== item || seen !== (defuse ? 'd' : 'w')) { seen = defuse ? 'd' : 'w'; take(want); src = ''; fade = 1; kick.v.fill(0); kick.t = 9; } if (gun && node.kids !== gun.children.length) { node = {}; bindNodes(); }
    handsOnly = !item; const H = HOLDS[item] || HOLDS.kit, it = ITEMS[item] || {}, cls = it.cls, am = P.ammo?.[item], travel = gun?.userData.travel || 0, two = !!GRIPS[item]?.L;

    // ---- which clip
    let clip = null, u = 0, name = 'rest', gk = ZERO, LK = two ? GRIP : LOW, RK = GRIP, bk = 0, lift = 0, pk = 0, magK = null, shellT = -1; boltHand = 0; plantText = '';
    if (defuse) { u = clamp((act.t + more) / act.len, 0, 1); clip = C.DEFUSE; name = 'defuse'; }
    else if (act?.kind === 'plant') { u = clamp((act.t + more) / act.len, 0, 1); clip = C.PLANT; name = 'plant'; const [k0, k1] = C.PLANT.keys, x = (u - k0) / (k1 - k0) * 7, i = clamp(Math.floor(x), 0, 6), f = clamp(x - i, 0, 1), a = C.KEYS[max(0, i - 1)], b = C.KEYS[i], t = ss(0, .55, f); keyAt[0] = a[0] + (b[0] - a[0]) * t; keyAt[1] = a[1] + (b[1] - a[1]) * t; keyAt[2] = .012 - .012 * ss(.5, .68, f) * (1 - ss(.78, .98, f)); plantText = '7355608'.slice(0, x < 0 ? 0 : i + (f > .68 ? 1 : 0)); }
    else if (P.reload && it.shells) { const r = P.reload; u = clamp((r.t + more) / r.len, 0, 1); clip = C.SHELL; name = 'shells'; shellT = u; }
    else if (P.reload) { const r = P.reload, base = C.RELOAD[item] || C.RELOAD[cls === 'pistol' ? 'pistol' : 'rifle'], par = base.from ? C.RELOAD[base.from] : base, empty = r.done ? !!r.empty : am ? am.mag === 0 : false, tail = (empty ? base.empty || par.empty : base.full || par.full); u = clamp((r.t + more) / r.len, 0, 1); name = 'reload' + (empty ? 1 : 0);
      const key = item + empty; clip = joined.get(key); if (!clip) joined.set(key, clip = { g: join(base.g || par.g, tail.g), L: join(base.L || par.L, tail.L), R: tail.R, b: tail.b, lift: tail.lift, m: base.m || par.m, peak: tail.peak }); if (cls === 'pistol' && empty) bk = u < .778 ? 1 : 1 - ss(.782, .80, u); }
    else if (P.throwT > 0 && isNade(item)) { u = .6 - P.throwT + more; clip = C.THROW[throwMode] || C.THROW.full; name = 'throw'; LK = LOW; }
    else if (P.pin) { u = P.pin.t + more; clip = C.PIN; name = 'pin'; }
    else if (swingT < C.KNIFE[swingK].len && item === 'knife') { clip = C.KNIFE[swingK]; u = swingT / clip.len; name = 'swing' + swingK + flip; }
    else if (P.draw && P.draw.t < (clip = drawOf(item, cls)).len) { u = (P.draw.t + more) / clip.len; name = 'draw'; }
    else if (pumpT < C.PUMP.len && item === 'bellows') { clip = C.PUMP; u = pumpT; name = 'pump'; }
    else if (C.CYCLE[item] && P.fireT < C.CYCLE[item].len && am && am.mag > 0 && !P.draw) { clip = C.CYCLE[item]; u = P.fireT + more; name = 'cycle'; }
    else { clip = null; if (inspectT >= 0) { clip = item === 'knife' ? C.INSPECT.knife : cls === 'pistol' ? C.INSPECT.pistol : two && cls ? C.INSPECT.long : null; if (clip) { inspectT += dt; u = inspectT / clip.len; name = 'inspect'; if (u >= 1 || P.fireT < .05 || P.scope) { inspectT = -1; } } else inspectT = -1; } }
    if (clip) { gk = clip.g || gk; LK = clip.L || LK; RK = clip.R || RK; if (clip.b) { bk = curve(clip.b, u); boltHand = u > (clip.peak ?? 9) ? 1 : bk; } if (clip.lift) lift = curve(clip.lift, u); if (clip.p) pk = curve(clip.p, u); magK = clip.m; if (name === 'reload1' && cls === 'pistol') boltHand = u > .735 && u < .80 ? .55 + .45 * ss(.735, .778, u) : 1; }
    if (name === 'cycle') boltHand = bk; if (clip?.R) boltHand = bk; // the hand that works a turn-bolt never lets go of it
    if (name !== src && src !== '' && !(name === 'cycle' || src === 'draw' && name === 'rest')) { fade = 0; old6.set(off); copyHand(oldL, L); copyHand(oldR, R); } if (name === 'draw' && src !== name) fade = 1; src = name; fade = min(1, fade + dt / (name[0] === 's' && name !== 'shells' ? .035 : name === 'throw' ? .05 : .13));

    // ---- where the gun is
    track(gk, u, off, 6); if (name === 'pin') { const c = C.COCK[P.pin.mode] || C.COCK.full, k = ss(.30, .52, u); for (let i = 0; i < 6; i++) { held6[i] += (c[i] - held6[i]) * min(1, dt * 16); off[i] += held6[i] * k; } off[3] += sin(clock * 9) * .25 * k; } if (name === 'defuse') { const w = u * act.len; off[0] += sin(w * 5.1) * .0035; off[2] += abs(sin(w * 3.3)) * .007; off[5] += sin(w * 4.3) * 4; }
    if (fade < 1) { const f = ss(0, 1, fade); for (let i = 0; i < 6; i++) off[i] = old6[i] + (off[i] - old6[i]) * f; }
        // recoil: out in 40 ms, home in its own time; a spray leaves the gun riding a little higher
    { const t = kick.t, o = t < .04 ? 1 - (1 - t / .04) ** 2 : 1, b = t < .04 ? 0 : ss(.04, .04 + kick.home, t); for (let i = 0; i < 6; i++) kick.v[i] = (kick.from[i] + (kick.to[i] - kick.from[i]) * o) * (1 - b); } climb.step(0, dt);
    const spd = P.speed || 0, sy = sin(P.yaw || 0), cy = cos(P.yaw || 0), vr = -(P.vx || 0) * cy + (P.vz || 0) * sy, vf = (P.vx || 0) * sy + (P.vz || 0) * cy, busy = name === 'plant' || name === 'defuse' ? .15 : 1, kn = item === 'knife' ? 1.35 : 1;
    const sd = P.stepD || 0, stride = spd > 3.4 ? 1.95 : 1.35; if (sd < stepLast - .3) stepN++; stepLast = sd; bobAmt += ((P.grounded === false ? 0 : clamp(spd / 5.6, 0, 1.15)) - bobAmt) * min(1, dt * 11); const ph = (stepN + clamp(sd / stride, 0, 1)) * PI, B = bobAmt * busy * kn;
    const sX = sway.y.step(clamp(-(lk.dyaw || 0) / max(dt, .004) * .62, -4.2, 4.2) * busy, dt), sY = sway.p.step(clamp(-(lk.dpitch || 0) / max(dt, .004) * .55, -3.2, 3.2) * busy, dt), tl = tilt.step(clamp(vr / 5.6, -1, 1) * busy, dt), ps = push.step(clamp(vf / 5.6, -1, 1) * busy, dt), dp = dip.step(0, dt), ar = air.step(P.grounded === false ? clamp((P.vy || 0) * .10, -1, 1) : 0, dt), cr = low.step(P.crouch || 0, dt), dz = daze.step(ss(.25, .8, P.blind?.k || 0), dt), sc = scope.step(P.scope > 0 ? 1 : 0, dt);
    const br = clock * 1.75, still = 1 - min(1, B), asp = camera.aspect, sq = clamp((1.25 - asp) / .8, 0, 1), wide = clamp(asp - 1.5, 0, .7), hold = H.pos, hr = H.rot;
    G.p.set(hold[0] * (1 - .42 * sq) - wide * .016 * (two && cls ? 1 : 1.2) * (item === 'bomb' ? 0 : 1), hold[1] + .012 * sq, hold[2] + .03 * sq);
    G.p.x += off[0] + kick.v[0] + .0068 * sin(ph) * B - tl * .0045 - sX * .0010 + .0006 * sin(br * .5) * still; G.p.y += off[1] + kick.v[1] - .0052 * abs(sin(ph)) * B + .0026 * B - .0075 * B * 1 + dp * .10 - ar * .012 + sY * .0009 + .0013 * sin(br) * still - cr * .004 + dryK() * -.001 - dz * .035; G.p.z += off[2] + kick.v[2] - climb.v * .012 + .0055 * cos(ph * 2) * B - ps * .008 - cr * .016 - abs(dp) * .02;
    let yaw = hr[0] + off[3] + kick.v[3] + sX * 1 + .55 * sin(ph) * B, pit = hr[1] + off[4] + kick.v[4] + sY + climb.v * 1.2 + dp * 16 - ar * 2.4 + .22 * sin(br - .6) * still + .5 * cos(ph * 2) * B - .8 * B - dz * 9, rol = hr[2] + off[5] + kick.v[5] + tl * 2.6 - cr * 3.2 + 1.1 * sin(ph + .5) * B + sX * .8 + dz * 7;
    if (sc > .001) { const g = gun?.getObjectByName('sight')?.position; if (g) { const k = ss(0, 1, sc); G.p.x += (-g.x - G.p.x) * k; G.p.y += (-g.y - G.p.y) * k; G.p.z += (.075 - g.z - G.p.z) * k; yaw *= 1 - k; pit *= 1 - k; rol *= 1 - k; } } const hide = item === 'longcase' && sc > .86;
    G.q.setFromEuler(e1.set(-pit * D, yaw * D, rol * D, 'YXZ')); G.m.compose(G.p, G.q, a1.set(1, 1, 1)); held.matrix.copy(G.m);

    // ---- moving parts
    trig = P.fireT < .085 && it.kind === 'gun' ? 1 - ss(.045, .085, P.fireT) : dryT < .12 ? 1 - ss(.05, .12, dryT) : 0;
    if (gun) { if (node.trigger) node.trigger.rotation.x = node.trigger.userData.rest.r.x + (gun.userData.pull || 0) * trig;
      if (node.bolt) { let k = bk; const auto = item !== 'longcase' && item !== 'heron' && item !== 'swift' && item !== 'bellows', ft = P.fireT + more; if (auto && ft < .075) k = max(k, ft < .018 ? ft / .018 : 1 - ss(.028, .072, ft)); if (cls === 'pistol' && am && am.mag === 0 && !P.reload && name !== 'draw' && ft > .018) k = 1; if (item === 'bellows') k = pk; const r = node.bolt.userData.rest; node.bolt.position.z = r.p.z - k * travel; node.bolt.rotation.z = r.r.z - (item === 'longcase' ? lift * D : 0); if (node.hammer) node.hammer.rotation.x = node.hammer.userData.rest.r.x - .7 * ss(0, .5, k); }
      if (node.pump) node.pump.position.z = rest('pump').z - pk * travel;
      if (node.mag) { const r = rest('mag'), m = node.mag, o = gun.userData.out; m.position.copy(r); m.rotation.set(0, 0, 0); m.visible = true; if (magK) { track(magK, u, mag6, 6); m.position.addScaledVector(o, mag6[0]); m.position.x += mag6[1]; m.position.y += mag6[2]; m.position.z += mag6[3]; m.rotation.set(-mag6[4] * D, 0, mag6[5] * D); } m.quaternion.setFromEuler(m.rotation); }
      if (node.pin) node.pin.visible = !(name === 'throw' || name === 'pin' && u > C.PIN.pull[1]); if (node.pin) node.pin.position.copy(rest('pin')); if (isNade(item)) { gun.visible = name !== 'throw'; }
      if (item === 'bomb' && plantText !== gun.userData.shownText) { gun.userData.shownText = plantText; gun.userData.setText?.(plantText.padStart(7, '-')); } }
    // ---- hands
    hands(LK, 'L', u, L); hands(RK, 'R', u, R); if (dz > .02 && item !== null && name === 'rest' && cls) { anchor('shield', 'L', HB, 0); copyHand(HA, L); mixHand(L, HA, HB, ss(.05, .8, dz), 'L'); }
    if (handsOnly) { spot(SPOTS.wire, 'R', R); R.p.x = -R.p.x; const w = u * (act?.len || 1), k = ss(.03, .12, u); R.p.y -= (1 - k) * .25; R.p.x += .03 * 0 + sin(w * 4.1) * .004; R.p.z += .02 + abs(sin(w * 2.9)) * .008; }
    if (name === 'defuse') { L.p.x += sin(u * act.len * 3.7) * .003; L.p.z += abs(sin(u * act.len * 2.3)) * .006; }
    if (fade < 1) { const f = ss(0, 1, fade); for (const [H, o, s] of [[L, oldL, 'L'], [R, oldR, 'R']]) if (o.p.distanceToSquared(H.p) > 1e-6 && (s === 'L' || clip?.R || handsOnly)) { copyHand(HA, H); mixHand(H, o, HA, f, s); } }
    if (node.shell) { const s = node.shell, inHand = shellT > C.SHELL.shell[0] && shellT < C.SHELL.shell[1]; s.visible = inHand; if (inHand) { tipIn(s.position); s.position.z += .012; s.position.y += .006; } }
    if (node.pin && name === 'pin' && u > C.PIN.pull[0]) tipIn(node.pin.position); // the ring goes with the fingers
    const one6 = !cls && item !== 'bomb', b = dp * .05; arms.R.set(R.p, R.q, a1.set(R.e.x + .04 * sq + (one6 ? off[0] * .5 : 0), R.e.y + b + (one6 ? off[1] * .5 : 0), R.e.z + (one6 ? off[2] * (item === 'knife' ? .15 : .6) - .04 : 0)), R.h); arms.L.set(L.p, L.q, a1.set(L.e.x, L.e.y + b, L.e.z), L.h);
    held.visible = !hide && !!gun; for (const o of root.children) if (o.isSkinnedMesh) o.visible = o.userData.look === look && !hide && !(o.name === 'armL' && L.p.y < -.30 && L.p.z < .2);
    root.updateMatrixWorld(true); }
  const tipIn = out => out.copy(arms.L.f).multiplyScalar(TIP[0]).addScaledVector(arms.L.s, TIP[1]).addScaledVector(arms.L.n, TIP[2]).applyQuaternion(L.q).add(L.p).sub(G.p).applyQuaternion(q1.copy(G.q).invert());
  const joined = new Map(), dryK = () => dryT < .1 ? sin(dryT / .1 * PI) : 0;
  const drawOf = (id, cls) => id === 'knife' ? C.DRAW.knife : id === 'bomb' ? C.DRAW.two : isNade(id) ? C.DRAW.hand : id === 'bellows' ? C.DRAW.pump : cls === 'pistol' ? C.DRAW.rack : id === 'longcase' ? C.DRAW.gun : id === 'heron' ? C.DRAW.far : C.DRAW.bolt;
  function follow() { const c = ctx.camera; c.updateMatrixWorld(); c.matrixWorld.decompose(camera.position, camera.quaternion, a1); const asp = c.aspect || 1; const t = max(.5317, .36 / asp), fov = 2 * Math.atan(t) / D; if (camera.aspect !== asp || abs(camera.fov - fov) > .01) { camera.aspect = asp; camera.fov = fov; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(); root.matrix.compose(camera.position, q1.copy(camera.quaternion).multiply(TURN), a1.set(1, 1, 1)); }
  const world = (n, out) => { if (!shown || !gun || !node[n]) return false; out.copy(node[n].userData.rest.p).applyMatrix4(m1.multiplyMatrices(root.matrix, G.m)); return out; };
  return { ready, scene, camera, root, event, update, arms, get item() { return item; }, get clip() { return src; }, get held() { return gun; },
    // side 'atk' | 'def': worn hands with cloth, or tactical gloves. `look` 0..4 only nudges the tone
    setSide(side, n = 0) { const l = side === 'def' ? 'warden' : 'jackal'; if (l === look) return; look = l; if (A) return setMeshes(); },
    inspect() { if (src === 'rest' && inspectT < 0) inspectT = 0; },
    muzzle: out => world('muzzle', out), eject(out, vel) { const r = world('eject', out); if (r && vel) { vel.set(-1.9 - Math.random() * .7, 1.5 + Math.random() * .7, -.3 + rnd() * .35).applyQuaternion(G.q).applyQuaternion(q1.copy(camera.quaternion).multiply(TURN)); } return r; },
    // compile and upload everything before the first round, so no draw stutters
    async prewarm(ids = Object.keys(HOLDS)) { await ready; for (const id of ids) if (!models.has(id)) { const g = guns.make(id, { lod: 'view' }); g.visible = false; models.set(id, g); held.add(g); } } };
}
