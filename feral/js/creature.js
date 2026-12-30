// A creature = a control body module on a gait undercarriage, moved by springs tuned from its genome. The caller moves `group`.
import { Group, Mesh, Matrix4, Vector3, Quaternion, MeshBasicMaterial } from 'three';
import { Spring } from './spring.js';
import { springOf, sizeOf, rng } from './genome.js';
import { vinyl, makePalette, tunePalette } from './creature/look.js';
import { BODIES } from './creature/bodies.js';
import { GAITS } from './creature/gaits.js';
import { makeEmote } from './creature/emote.js';
import { mesh as sdf, once } from './creature/geo.js';
export { createEgg } from './creature/egg.js';

const { sin, cos, max, min, abs, PI, sqrt, exp } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const RANGES = { toggle: { min: 0, max: 1, step: 1 }, checkbox: { min: 0, max: 1, step: 1 }, slider: { min: 0, max: 1, step: .05 }, radio: { min: 0, max: 2, step: 1 }, stepper: { min: 0, max: 9, step: 1 }, spinner: { min: 0, max: 1, step: .1 }, input: { maxLength: 10 }, button: null };
const START = { toggle: false, checkbox: false, slider: .5, radio: 1, stepper: 3, spinner: 0, input: '', button: 0 };
//            lid top, bottom, brow, pupil, wide
const MOODS = { calm: [1.04, -1.15, 0, .5, 1], curious: [1.25, -1.35, 0, .56, 1.05], scared: [1.5, -1.5, -.12, .25, 1.13], asleep: [-.3, -.3, 0, .45, 1], hungry: [1.2, -1.3, -.1, .64, 1.06], love: [1.1, -.62, 0, .62, 1.05], held: [1.5, -1.5, -.1, .33, 1.15] };
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)');
const inv = new Matrix4(), v3 = new Vector3(), q4 = new Quaternion(), one = new Vector3(1, 1, 1);
let count = 0;
const FIT = .88; // modules are modelled about 1.8 wide; this brings the average animal to 1.6

export function createCreature(genome) {
  const U = makePalette(), mat = vinyl(U), group = new Group(), rig = new Group(), carry = new Group(), hip = new Group(), body = new Group(), under = new Group();
  group.add(rig); rig.add(carry); carry.add(hip, under); hip.add(body); body.matrixAutoUpdate = false; hip.rotation.order = carry.rotation.order = 'YXZ';
  const springs = [], own = (m, part) => { m.userData.creature = api; m.userData.part = part; return m; };
  let K = springOf(genome), id = count++, r = rng((genome.seed || 1) * 7919 + id * 104729);
  const spring = (x, kMul = 1, cMul = 1) => { const s = new Spring(x); s.a = kMul; s.b = cMul * sqrt(kMul); springs.push(s); return s.tune(K.k * s.a, K.c * s.b); };
  const add = (parent, geo, part, m, ready) => { const o = ready || new Mesh(geo, m || mat); o.castShadow = o.receiveShadow = true; own(o, part); parent.add(o); return o; };
  const api = {}, B = { U, mat, root: body, body, under, world: rig, group, add, spring, genome };

  // Slow parts use the raw spring; the squash is quicker so taps read as taps.
  const sq = spring(0, 1.7, .9), leanX = spring(0, 1.2), leanZ = spring(0, 1.2), roll = spring(0), pitch = spring(0), yaw = spring(0), sway = spring(0), lift = spring(0), swingX = spring(0, .55, .75), swingZ = spring(0, .55, .75);
  const size = new Spring(sizeOf(genome) * FIT, 190, 15), glow = new Spring(0, 200, 28);
  // Eyes are quicker than any body, so these do not follow the genome.
  const eye = { x: new Spring(0, 420, 36), y: new Spring(0, 420, 36), top: new Spring(.92, 300, 24), bot: new Spring(-1.15, 300, 28), brow: new Spring(0, 200, 24), pupil: new Spring(.5, 160, 17), wide: new Spring(1, 260, 18), heart: new Spring(0, 200, 26) };

  const part = BODIES[genome.control](B), gait = GAITS[genome.gait](B, part), { eyes } = part;
  own(eyes.mesh, eyes.mesh.userData.part || 'body');
  let mouth = null;
  if (part.mouth) { const [parent, x, y, z, w] = part.mouth; mouth = add(parent, once('mouth', () => sdf((x, y, z) => { const h = clamp(x, -.085, .085); return Math.hypot(x - h, y + .012 - 4.2 * h * h, z) - .027; }, [-.15, -.1, -.1], [.15, .1, .1], .018, 4)), 'body'); mouth.position.set(x, y, z); mouth.scale.set(w, w, .6); mouth.castShadow = false; }
  const emote = makeEmote(); own(emote.sprite, 'body'); group.add(emote.sprite);
  const halo = new Mesh(once('halo', () => sdf((x, y, z) => Math.hypot(Math.hypot(x, z) - 1, y * 1) - .042, [-1.1, -.1, -1.1], [1.1, .1, 1.1], .045, 2)), new MeshBasicMaterial({ transparent: true, opacity: .95, depthWrite: false })); halo.visible = false; halo.position.y = .24; own(halo, 'body'); halo.raycast = () => {}; group.add(halo);
  const haloS = new Spring(0, 420, 24);

  const S = { dt: 0, t: 0, ph: r() * 6, speed: 0, turn: 0, held: 0, sleep: 0, air: 0, up: 0, go: 0, vx: 0, vz: 0, H: gait.H, y: 0, sq: 0, scale: size.x, seed: r() * 10, soft: 1, springy: .5, fidget: 0, bob: 0, roll: 0, pitch: 0, yaw: 0, sway: 0, squash: 0, land: () => { sq.kick(-3.4 * S.soft * S.go); lift.kick(-.4 * S.go); eye.top.kick(-3); } };
  if (gait.cycle) S.ph = 0;
  let value = START[genome.control], speedV = 0, blink = 1 + r() * 3, shutT = 9, glance = r() * 2, gx = 0, gy = 0, shift = 2 + r() * 4, watch = 0, fid = 3 + r() * 5, fidT = 9, dragT = 9, dragPos = null, lit = false, kickLast = 0, wasHeld = false, mouthOpen = new Spring(0, 260, 18), chew = 0;
  const step = genome.control;

  // ---- the control ------------------------------------------------------------------------------------------------------------
  const watchKnob = () => { watch = .8; };
  const animate = (from, to) => {
    part.aim(to); watchKnob(); const soft = S.soft;
    if (step === 'toggle') { sq.kick(-1.1 * soft); } else if (step === 'checkbox') { sq.kick(to ? 3 * soft : -2.4 * soft); if (to) lift.kick(1.2 * soft); }
    else if (step === 'radio') { sq.kick(-1.4 * soft); } else if (step === 'stepper') { const d = part.kickSide || 1; roll.kick(-d * 1.4 * soft); sq.kick(d * 1.8 * soft); }
    else if (step === 'input') sq.kick(-.5 * soft);
  };
  const norm = v => step === 'spinner' ? clamp(+v || 0) : step === 'toggle' || step === 'checkbox' ? !!v : step === 'slider' ? clamp(+v || 0) : step === 'radio' ? clamp(Math.round(+v || 0), 0, 2) : step === 'stepper' ? clamp(Math.round(+v || 0), 0, 9) : step === 'input' ? String(v ?? '').slice(0, 24) : max(0, Math.floor(+v || 0));
  const push = () => { part.val.to(-.21); part.release = .1; part.val.kick(-4); sq.kick(-3.2 * S.soft); mouthOpen.kick(9); eye.top.kick(-9); };
  const control = {
    range: RANGES[step],
    get value() { return step === 'spinner' ? speedV : value; },
    set(v) { v = norm(v);
      if (step === 'spinner') { v = clamp(v); if (v > speedV + .02) { yaw.kick((v - speedV) * 2.5 * S.soft); part.val.kick(5); } speedV = v; return; }
      if (step === 'button') { if (v > value) push(); value = v; return; }
      if (v === value) { part.aim(v); return; } const was = value; value = v; animate(was, v); },
    press() { if (step === 'button') { value++; push(); } else if (step === 'toggle' || step === 'checkbox') control.set(!value); else if (step === 'radio') control.set((value + 1) % 3); else if (step === 'stepper') control.set((value + 1) % 10); else if (step === 'spinner') control.set(min(1, speedV + .55)); else if (step === 'slider') control.set(value > .95 ? 0 : value + .25); else sq.kick(-2 * S.soft); return control.value; },
    drag(dx) { dragT = 0; watchKnob();
      if (step === 'slider') { value = clamp(value + dx); part.aim(value); }
      else if (step === 'spinner') { speedV = clamp(speedV + abs(dx) * .8); }
      else if (step === 'toggle') { dragPos = clamp((dragPos ?? (value ? 1 : 0)) + dx); value = dragPos > .5; part.val.to(dragPos); }
      else if (step === 'radio' || step === 'stepper') { const n = step === 'radio' ? 2 : 9; dragPos = clamp((dragPos ?? value) + dx * n, 0, n); const v = Math.round(dragPos); if (v !== value) control.set(v); }
      else if (step === 'checkbox') { dragPos = clamp((dragPos ?? (value ? 1 : 0)) + dx); if (dragPos > .5 !== value) control.set(dragPos > .5); }
      return control.value; },
  };
  part.aim(value); part.val.snap(part.val.t); if (step === 'stepper') part.kickSide = 0;

  Object.assign(api, {
    group, genome, control, isCreature: true,
    get radius() { return .98 * size.t; }, get height() { return (part.h + gait.H) * size.t; },
    get stride() { return gait.cycle ? (S.air > 0 ? 1.75 : .05) : 1; }, // optional: multiply ground speed by this so hops do not skate
    setGenome(g) {
      api.genome = B.genome = genome = g; K = springOf(g); for (const s of springs) s.tune(K.k * s.a, K.c * s.b);
      size.to(sizeOf(g) * FIT); S.soft = lerp(.3, 1.35, g.squash); S.springy = clamp(g.stiffness * .5 + .5 - g.damping * .5); tunePalette(U, g); eyes.tune(g); halo.material.color.copy(U.uTop.value).lerp(one1, .45); part.tune?.();
    },
    poke() { sq.kick(-4.6 * (.45 + S.soft * .7)); leanX.kick((r() - .5) * 5 * S.soft); shutT = 0; mouthOpen.kick(6); },
    land() { sq.kick(-7.5 * (.35 + S.soft * .65)); lift.kick(-1.4); shutT = 0; leanX.kick((r() - .5) * 2); swingX.snap(swingX.x * .3).to(0); },
    emote(k) { emote.show(k); if (k === '!') { sq.kick(4 * S.soft); lift.kick(2); } },
    highlight(b) { b = !!b; if (b !== lit) { lit = b; haloS.to(b ? 1 : 0); if (b) sq.kick(1.2 * S.soft); } },
    update, dispose() { group.removeFromParent(); eyes.dispose(); part.dispose?.(); emote.dispose(); halo.material.dispose(); mat.dispose(); group.traverse(o => o.isInstancedMesh && o.dispose()); },
  });
  api.setGenome(genome);

  function update(dt, t, ctx = {}) {
    dt = clamp(dt, 0, .06); if (!dt) dt = 1e-4; const calm = still && still.matches ? .35 : 1, k = 1 - exp(-dt * 9), mood = ctx.held ? 'held' : MOODS[ctx.mood] ? ctx.mood : 'calm', asleep = mood === 'asleep';
    S.dt = dt; S.t = t; S.speed += ((ctx.held ? 0 : clamp(ctx.speed || 0)) - S.speed) * k; S.turn += (clamp(ctx.turn || 0, -1, 1) - S.turn) * k; S.held += ((ctx.held ? 1 : 0) - S.held) * k; S.sleep += ((asleep ? 1 : 0) - S.sleep) * (1 - exp(-dt * 3));
    if (ctx.vel) { S.vx = ctx.vel.x; S.vz = ctx.vel.z; } else S.vx = S.vz = 0;
    S.scale = max(.05, size.step(dt)); rig.scale.setScalar(S.scale);
    S.bob = S.roll = S.pitch = S.yaw = S.sway = S.squash = S.air = S.up = 0;

    // gait clock: small animals step faster; a hop always finishes its arc
    const rate = gait.rate * lerp(1.15, .85, genome.size) * lerp(.85, 1.15, genome.stiffness);
    if (gait.cycle) { if (S.speed > .06 || S.ph % 1 > .02) { S.ph += dt * rate; if (S.speed > .06) S.go = lerp(.45, 1, S.speed) * calm; else if (S.ph % 1 < dt * rate * 1.5) S.ph = Math.floor(S.ph); } if (S.held > .4) S.ph = Math.floor(S.ph); }
    else S.ph += dt * rate * lerp(.35, 1, S.speed) * min(1, S.speed * 6);

    // idle life
    fidT += dt; if ((fid -= dt) < 0) { fid = 3 + r() * 6; fidT = 0; } S.fidget = fidT < .7 && !asleep ? abs(sin(fidT * PI / .7 * 3)) : 0;
    if ((shift -= dt) < 0) { shift = 2.5 + r() * 5; if (!asleep) { leanX.to((r() - .5) * .16 * calm); roll.to((r() - .5) * .09 * calm); yaw.to((r() - .5) * .34 * calm); } }
    if (asleep) { leanX.to(0); roll.to(.05); yaw.to(0); }
    const breath = asleep ? sin(t * 1.25 + S.seed) * .045 : sin(t * 2.3 + S.seed) * .014;
    if (mood === 'scared') { S.sway += sin(t * 61) * .012; S.squash -= .06; } else if (mood === 'love') { S.roll += sin(t * 4.2) * .09 * calm; S.squash += abs(sin(t * 4.2)) * .05; } else if (mood === 'hungry') S.squash += max(0, sin(t * 7)) * .06 * calm; else if (mood === 'curious') { S.pitch += .07; S.roll += .07 * sin(t * .8 + S.seed); }

    // control → body: the knob has mass, so the body leans against it and settles late
    if (part.release > 0 && (part.release -= dt) <= 0) part.val.to(0);
    if ((dragT += dt) > .22 && dragPos !== null) { dragPos = null; part.aim(value); }
    if (step === 'spinner') { speedV = max(0, speedV - dt * (.05 + speedV * .22)); if (speedV < .004) speedV = 0; }
    for (const s of springs) s.step(dt);
    const kx = part.frame(dt, speedV), kv = part.travel ? part.val.v * part.travel : 0;
    if (part.typed) { part.typed = false; sq.kick(-.9 * S.soft); roll.kick((r() - .5) * .8); }
    gait.update(S);
    const dv = kv - kickLast; kickLast = kv; leanX.v -= clamp(dv, -4, 4) * .42 * S.soft; roll.v -= clamp(dv, -4, 4) * .1;
    const spinLean = step === 'spinner' ? speedV : 0;
    S.roll -= kx * .11; S.sway -= kx * .03; S.roll += sin(t * 13) * .035 * spinLean; S.squash += spinLean * .05;

    // compose: hip is rigid, body squashes (volume kept) and shears
    const squash = .4 * Math.tanh((sq.x + S.squash + breath + S.held * .1 - S.sleep * .1) / .4), sy = 1 + squash, sx = 1 / sqrt(sy); S.sq = squash; S.y = lift.x * .5 - S.sleep * (gait.airy ? 0 : gait.H * .5);
    hip.position.set(sway.x + S.sway, gait.H + S.y + S.bob + S.up, 0); hip.rotation.set(pitch.x + S.pitch + S.sleep * .06, yaw.x + S.yaw + S.turn * .12 * S.speed, roll.x + S.roll - S.turn * .07 * S.speed);
    const lx = clamp(leanX.x, -.6, .6), lz = clamp(leanZ.x - S.speed * .06, -.6, .6); leanZ.to(S.speed * .1);
    body.matrix.set(sx, lx, 0, 0, 0, sy, 0, 0, 0, lz, sx, 0, 0, 0, 0, 1); body.matrixWorldNeedsUpdate = true;

    // carried: hang from the scruff and swing against the hand
    const c = cos(group.rotation.y), n = sin(group.rotation.y), hx = c * S.vx - n * S.vz, hz = n * S.vx + c * S.vz;
    swingX.to(ctx.held ? clamp(-hx * .08, -.85, .85) : 0); swingZ.to(ctx.held ? clamp(hz * .08, -.75, .75) : 0);
    if (ctx.held && !wasHeld) { sq.kick(4.5 * S.soft); lift.kick(1); swingX.kick((r() - .5) * 5); } wasHeld = !!ctx.held;
    const sR = clamp(swingX.x + S.held * sin(t * 3.1 + S.seed) * .06, -1.2, 1.2), sP = clamp(swingZ.x, -1, 1), piv = part.h + gait.H;
    carry.rotation.set(sP, 0, sR); carry.position.set(sin(sR) * piv, piv * (1 - cos(sR) * cos(sP)), -sin(sP) * piv);

    // eyes
    const M = MOODS[mood]; let tx, ty; watch -= dt;
    if ((glance -= dt) < 0) { glance = lerp(2.8, .7, genome.nerve) * (.5 + r()); if (r() < .4) gx = gy = 0; else { gx = (r() - .5) * .95; gy = (r() - .45) * .5; } }
    if (watch > 0 && !part.own && part.travel !== .37) { tx = clamp((part.side ? 0 : kx) * .8, -.5, .5); ty = -.42; }
    else if (step === 'spinner' && speedV > .12) { tx = sin(part.angle) * .5; ty = cos(part.angle) * .5; }
    else if (ctx.look && !asleep) { inv.copy(hip.matrixWorld).invert(); v3.copy(ctx.look).applyMatrix4(inv); v3.x -= part.eyeAt[0]; v3.y -= part.eyeAt[1]; v3.z -= part.eyeAt[2]; const f = max(.35, v3.z > 0 ? v3.z : .35), l = sqrt(v3.x * v3.x + v3.y * v3.y + f * f) || 1; tx = clamp(v3.x / l, -.6, .6); ty = clamp(v3.y / l - .18, -.5, .5); if (v3.z < 0) tx = v3.x < 0 ? -.6 : .6; }
    else { tx = gx; ty = gy; }
    if (step === 'toggle') { tx += clamp(part.val.v * .05, -.6, .6); }
    if (mood === 'scared' || ctx.held) { tx += sin(t * 37) * .015; }
    eye.x.to(tx); eye.y.to(ty); shutT += dt; if ((blink -= dt) < 0) { blink = lerp(5, 1.6, genome.nerve) * (.5 + r()); if (r() < .18) blink = .22; shutT = 0; }
    const b = shutT < .15 ? sin(shutT / .15 * PI) : 0, E = eyes.E, pair = part.own ? null : E.uShut.value;
    eye.top.to(M[0]); eye.bot.to(M[1]); eye.brow.to(M[2]); eye.pupil.to(M[3] - (ctx.night > .5 ? -.05 : 0)); eye.wide.to(M[4]); eye.heart.to(mood === 'love' ? 1 : 0); for (const i in eye) eye[i].step(dt);
    E.uLook.value.set(eye.x.x, eye.y.x, sqrt(max(.2, 1 - eye.x.x ** 2 - eye.y.x ** 2))); E.uLidTop.value = lerp(max(-.3, eye.top.x + eye.y.x * .25 * (1 - S.sleep)), -.3, b); E.uLidBot.value = min(-.3, eye.bot.x); E.uBrow.value = eye.brow.x; E.uPupil.value = max(.12, eye.pupil.x); E.uWide.value = eye.wide.x; E.uHeart.value = clamp(eye.heart.x);
    if (pair) pair.setScalar(clamp(S.sleep * 1.05)); else if (S.sleep > .01) E.uShut.value.addScalar(S.sleep);
    if (mouth) { mouthOpen.to(mood === 'scared' || ctx.held ? 1 : mood === 'hungry' ? .55 + .45 * sin(t * 9) : mood === 'love' ? .5 : spinLean * .9); const o = clamp(mouthOpen.step(dt), 0, 1.6), w = part.mouth[4]; mouth.scale.set(w * (1 - o * .18), w * (1 + o * 1.35), .6); }

    glow.to((ctx.night || 0) * .26 + (lit ? .05 : 0)); U.uGlow.value = max(0, glow.step(dt)); mat.envMapIntensity = lerp(.62, .2, ctx.night || 0); eyes.mesh.material.envMapIntensity = lerp(.5, .22, ctx.night || 0);
    emote.update(dt, (part.h + gait.H) * S.scale + S.up);
    const hs = haloS.step(dt); halo.visible = hs > .02 && S.held < .5; if (halo.visible) { halo.scale.setScalar(max(.01, .4 + hs * .6) * 1.12 * S.scale); halo.material.opacity = clamp(hs) * .95; }
  }
  return api;
}
const one1 = { r: 1, g: 1, b: 1 };
