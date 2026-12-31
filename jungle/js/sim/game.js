// The whole game with the picture switched off. Fixed 1/60 s steps, one seed, no DOM, no clock: the same inputs always give the same run.
import { rng as makeRng, smooth } from '../layout.js';
import { createNav } from './nav.js';
import { createAnimal, updateAnimal, hear, wrap, PASSIVE, HUNTING } from './animals.js';
import { createPlaces, GIFT } from './places.js';
import { STEP, PLAYER as P, NOISE as N, DIFFICULTY, CAUGHT_SECONDS, ENGINE_SECONDS, HOLD, THUNDER, FALL, PLACE, THROWN, stepRadius } from './tuning.js';
import { tellDeath, rank } from './story.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot, approach = (v, t, s) => v < t ? Math.min(t, v + s) : Math.max(t, v - s), r2 = v => Math.round(v * 100) / 100;
export const NO_INPUT = { moveX: 0, moveZ: 0, yaw: null, pitch: 0, crouch: false, run: false, aim: false, throwIt: false, interact: false, listen: false, view: 'third' };
const navs = new WeakMap();

export function createGame(layout, { seed = 1, difficulty = 'Explorer', resume = null } = {}) {
  const rng = makeRng(seed * 7919 + 13), base = DIFFICULTY[difficulty] || DIFFICULTY.Explorer, diff = { ...base }, nav = navs.get(layout) || (navs.set(layout, createNav(layout)), navs.get(layout)), H = layout.heightAt, places = createPlaces(layout), bare = (x, z) => !layout.deckAt(x, z);
  let events = [], acc = 0, nid = 1, order = 0;
  const emit = (type, data = {}) => { events.push({ type, ...data }); if (events.length > 400) events.splice(0, 100); };

  // Things to tread on and things to pick up. Fixed by the layout seed so everybody draws the same ones.
  const lr = makeRng(layout.seed * 131 + 5), twigs = [], pickups = [];
  for (const t of layout.trails) for (let i = 2; i < t.length - 2; i += 2 + (lr() * 3 | 0)) { const o = { x: t[i].x + (lr() - .5) * 2.6, z: t[i].z + (lr() - .5) * 2.6, rot: lr() * 6.283, len: .45 + lr() * .5, id: twigs.length, broken: false }; if (H(o.x, o.z) > .2 && bare(o.x, o.z) && hyp(o.x - layout.start.x, o.z - layout.start.z) > 9 && twigs.every(q => hyp(q.x - o.x, q.z - o.z) > 3)) { o.y = H(o.x, o.z); twigs.push(o); } }
  const wide = layout.SIZE - 24, extra = twigs.length + Math.round(layout.SIZE ** 2 / 2600); for (let k = 0; k < 2500 && twigs.length < extra; k++) { const x = (lr() - .5) * wide, z = (lr() - .5) * wide; if (H(x, z) > .5 && bare(x, z) && !layout.near(x, z, .3).length && hyp(x - layout.start.x, z - layout.start.z) > 9) twigs.push({ x, z, y: H(x, z), rot: lr() * 6.283, len: .45 + lr() * .6, id: twigs.length, broken: false }); }
  for (let i = 5; i < layout.river.length - 4; i += 5) { const a = layout.river[i], w = layout.riverWidth(a.x, a.z), s = i % 2 ? 1 : -1; for (let g = w - 1; g < w + 6; g += .5) { const x = a.x, z = a.z + s * g; if (H(x, z) > .12 && bare(x, z) && layout.edgeAt(x, z) > 8) { const c = layout.collide(x, z, .5); pickups.push({ id: pickups.length, x: c.x, z: c.z, y: H(c.x, c.z), taken: false }); break; } } }
  for (const c of [layout.start, ...layout.camps]) { const c2 = layout.collide(c.x + 3.4, c.z + 2.2, .5); pickups.push({ id: pickups.length, x: c2.x, z: c2.z, y: H(c2.x, c2.z), taken: false }); }

  const s0 = layout.start, state = {
    t: 0, phase: 'play', difficulty, seed, phaseT: 0, engine: 0, engineOn: false, danger: 0,
    player: { x: s0.x, y: H(s0.x, s0.z), z: s0.z, yaw: s0.yaw, body: s0.yaw, pitch: 0, vx: 0, vz: 0, speed: 0, moveX: 0, moveZ: 0, turn: 0, stance: 'stand', crouched: false, running: false, grounded: true, gait: 'still', surface: 'dirt', depth: 0, stamina: 1, winded: false, noise: 0, exposure: 1, hidden: false, thicket: null, deck: null, vy: 0, fell: 0, hush: 0, aim: 0, stones: P.startStones, listening: 0, eyeH: P.eye.stand, interact: null, foot: 0, view: { x: s0.x, y: H(s0.x, s0.z), z: s0.z, yaw: s0.yaw, body: s0.yaw } },
    animals: [], items: layout.camps.map(c => ({ id: c.id, name: c.name, x: c.x, y: H(c.x, c.z), z: c.z, taken: false, fitted: false })),
    noises: [], stones: [], twigs, pickups, arc: null, arcLand: null, weather: { rain: .25, flash: 0, wind: .4, cover: 0, thunderIn: 0 },
    objective: null, stats: { time: 0, heard: 0, seen: 0, deaths: 0, stones: 0, distance: 0, twigs: 0, loudest: 0 }, path: [{ x: s0.x, z: s0.z }], marks: [], death: null, rank: null, found: {}, finds: { n: 0, of: places.total }, lookout: 0, sack: PLACE.sack
  };
  const p = state.player, W = state.weather, st = state.stats;
  let stride = 0, brush = 0, swimD = 0, rest = 0, held = 0, needRelease = false, prev = { throwIt: false, aim: false }, nextStorm = 38 + rng() * 25, thunderAt = 0, checkpoint = null, engineNoise = 0, climbY = 0, contact = 0, wasTop = false, tries = 0;
  const w = { layout, nav, rng, diff, emit, stats: st, player: p, get phase() { return state.phase; }, sight: places.sight, hides: places.hides, mask: 0, light: 1, open: 0, budget: 1,
    call: (a, call) => emit('call', { id: a.id, species: a.species, call, x: a.x, y: a.y, z: a.z }),
    watching: a => { const d = hyp(a.x - p.x, a.z - p.z); return d < 30 && Math.abs(wrap(Math.atan2(a.x - p.x, a.z - p.z) - p.yaw)) < .3 && a.clear > .04; },
    pounce: a => { if (state.phase !== 'play') return; state.phase = 'caught'; state.phaseT = 0; contact = .38; a.mode = 'eat'; a.speed = 0; a.yaw = Math.atan2(p.x - a.x, p.z - a.z); const cause = a.blame?.cause || { kind: 'sight', dist: Math.round(a.dist), gait: 'walk' };
      st.deaths++; state.death = { id: a.id, species: a.species, x: p.x, z: p.z, ax: a.x, az: a.z, contact, cause, noise: p.noise, ...tellDeath({ species: a.species, cause }) }; state.marks.push({ x: p.x, z: p.z, kind: 'dead' }); emit('caught', { id: a.id, species: a.species, x: p.x, z: p.z, contact }); w.call(a, 'bite'); } };
  state.animals = layout.spawns.map((s, i) => createAnimal(s, i, w));

  function noise(x, z, r, kind, extra = {}) {
    if (r < .8) return; const own = extra.own !== false, n = { id: nid++, x, z, r, radius: r, kind, own, age: 0, life: .5 + r * .055, hush: places.roar(x, z), ...extra }; n.heard = false;
    for (const a of state.animals) { const before = a.awareness; hear(a, n, w); if (a.awareness > before) n.heard = true; }
    state.noises.push(n); if (state.noises.length > 40) state.noises.shift(); if (own) { p.noise = Math.max(p.noise, r); if (kind !== 'engine') st.loudest = Math.max(st.loudest, r); if (n.heard && kind !== 'step') state.marks.push({ x, z, kind }); }
    if (state.marks.length > 200) state.marks.splice(0, 50); emit('noise', { x, z, radius: r, kind, own, heard: n.heard });
  }

  // dying twice on the same stretch makes the next try a little kinder, and nothing says so
  const mercy = n => { tries = n; const k = Math.min(4, n); diff.fill = base.fill * (1 - .17 * k); diff.hear = base.hear * (1 - .08 * k); diff.grace = base.grace * (1 + .12 * k); };
  function save() { mercy(0); checkpoint = JSON.parse(JSON.stringify({ x: p.x, z: p.z, yaw: p.yaw, items: state.items, stones: p.stones })); }
  const floorOf = (x, z) => Math.max(H(x, z), nav.floorOf(x, z) ?? -9);
  function placeAnimals() { // after a death nobody is waiting on top of the checkpoint
    for (const a of state.animals) { let best = a.beat[0], bd = -1; for (const b of a.beat) { const d = hyp(b.x - p.x, b.z - p.z) + rng() * 8; if (d > bd) { bd = d; best = b; } } if (hyp(a.x - p.x, a.z - p.z) < 34 || a.mode === 'eat' || !PASSIVE.has(a.mode)) { a.x = best.x; a.z = best.z; a.y = floorOf(a.x, a.z); a.fall = 0; } a.bi = a.beat.indexOf(best); Object.assign(a, { mode: 'rest', state: 'rest', timer: 8 + rng() * 9, awareness: 0, lk: null, look: null, path: null, blame: null, clear: 0, vis: 0, speed: 0, sensed: null, recover: 0, unseen: 0 }); }
  }
  function toPlayer(x0, z0, yaw) { const e = layout.HALF - 3, c0 = layout.collide(clamp(+x0 || 0, -e, e), clamp(+z0 || 0, -e, e), P.radius, null, 1e9), { x, z } = c0; Object.assign(p, { x, z, y: layout.floorAt(x, z, 1e9), vy: 0, fell: 0, grounded: true, deck: null, yaw, body: yaw, vx: 0, vz: 0, speed: 0, stamina: 1, winded: false, crouched: false, stance: 'stand', aim: 0, noise: 0, interact: null, listening: 0, stones: Math.max(checkpoint?.stones || 0, 3) }); Object.assign(p.view, { x, y: p.y, z, yaw, body: yaw }); climbY = 0; }

  function respawn() { const c = checkpoint; state.items.splice(0, state.items.length, ...c.items.map(i => ({ ...i }))); state.phase = 'play'; state.phaseT = 0; state.death = null; state.engine = 0; state.engineOn = false; state.noises.length = 0; state.stones = state.stones.filter(s => s.rest); state.arc = null; held = 0; needRelease = true; mercy(tries + 1); toPlayer(c.x, c.z, c.yaw); placeAnimals(); state.path.push(null, { x: p.x, z: p.z }); emit('respawn', { x: p.x, z: p.z }); }

  function weather(dt) {
    W.rain = clamp(.32 + .42 * Math.sin(state.t * .021 + seed) + .25 * Math.sin(state.t * .0083 + 2), .04, 1); W.wind = .3 + W.rain * .4 + .15 * Math.sin(state.t * .13); W.flash = Math.max(0, W.flash - dt * (W.flash > .5 ? 5 : 1.8)); W.cover = Math.max(0, W.cover - dt);
    if (!thunderAt && state.t > nextStorm) { thunderAt = state.t + 1.3 + rng() * 1.1; W.flash = 1; emit('flash', { in: thunderAt - state.t }); }
    if (thunderAt && state.t > thunderAt - .95 && state.t - STEP <= thunderAt - .95) W.flash = .8;
    W.thunderIn = thunderAt ? thunderAt - state.t : 0; if (thunderAt && state.t >= thunderAt) { thunderAt = 0; W.cover = THUNDER.cover; nextStorm = state.t + 38 + rng() * 34; emit('thunder', { cover: THUNDER.cover }); }
    w.mask = Math.max(W.rain * THUNDER.rain, W.cover > 0 ? THUNDER.mask * Math.min(1, W.cover) : 0); p.hush = places.roar(p.x, p.z); W.mask = Math.max(w.mask, p.hush); W.falls = p.hush;
    w.open = layout.flatAt(p.x, p.z); w.light = .85 + .35 * w.open - W.rain * .2 + W.flash * .4;
  }

  function throwStone() { const v = aimVelocity(); state.stones.push({ id: nid++, ...hand(), ...v, spin: rng() * 6 }); p.stones--; st.stones++; emit('throw', { x: p.x, z: p.z }); }
  const hand = () => { const f = Math.sin(p.yaw), g = Math.cos(p.yaw); return { x: p.x + f * .35 - g * .28, y: p.y + p.eyeH + .1, z: p.z + g * .35 + f * .28 }; };
  const aimVelocity = () => { const e = clamp(p.pitch + .3, -.5, 1.15), v = 15.5; return { vx: Math.sin(p.yaw) * Math.cos(e) * v, vy: Math.sin(e) * v, vz: Math.cos(p.yaw) * Math.cos(e) * v }; };
  // One step of a flying stone. Returns what it hit, if anything.
  function fly(s, dt) { s.vy -= 9.8 * dt; const x = s.x + s.vx * dt, z = s.z + s.vz * dt; for (const o of layout.near(x, z, .06)) if (o.kind === 'tree' ? s.y < H(o.x, o.z) + 9 : s.y < H(o.x, o.z) + (o.h || 1) * .9) { const dx = s.x - o.x, dz = s.z - o.z, l = hyp(dx, dz) || 1, k = s.vx * dx / l + s.vz * dz / l; if (k < 0) { s.vx = (s.vx - 2 * k * dx / l) * .3; s.vz = (s.vz - 2 * k * dz / l) * .3; s.vy *= .5; return 'knock'; } }
    s.x = clamp(x, -layout.HALF, layout.HALF); s.z = clamp(z, -layout.HALF, layout.HALF); s.y += s.vy * dt; const lid = layout.deckAt(s.x, s.z), dk = layout.deckAt(s.x, s.z, s.y - .5); if (lid && !lid.deck.under && s.y < lid.y - .25) { s.x -= s.vx * dt; s.z -= s.vz * dt; s.vx *= -.3; s.vz *= -.3; s.vy *= .5; return 'knock'; } const g = Math.max(0, H(s.x, s.z), dk ? dk.y : -9); s.deck = dk && dk.y >= g ? dk.deck : null; if (s.y <= g + .04) { s.y = g + .04; return 'land'; } return null; }
  function stones(dt) {
    for (const s of state.stones) { if (s.landed) { s.landed += dt; continue; } const hit = fly(s, dt); if (hit === 'knock') { s.knock = 1; emit('knock', { x: s.x, y: s.y, z: s.z }); } else if (hit === 'land') { s.landed = dt; if (!s.deck) Object.assign(s, layout.collide(s.x, s.z, .3, null, s.y)); const deep = s.deck ? 0 : layout.waterDepthAt(s.x, s.z), wet = deep > .05, sunk = deep > THROWN.sinks, surface = s.deck ? s.deck.surface : layout.surfaceAt(s.x, s.z); if (!s.deck) s.y = (sunk ? 0 : H(s.x, s.z)) + .04; s.rest = !sunk; s.deck = null; s.vx = s.vy = s.vz = 0; noise(s.x, s.z, wet ? N.stoneWater : N.stone, wet ? 'splash' : 'stoneLand', { own: false, surface, thrown: true }); emit('stoneLand', { x: s.x, y: s.y, z: s.z, surface, wet, sunk }); } }
    if (state.stones.some(s => s.landed && !s.rest)) state.stones = state.stones.filter(s => !s.landed || s.rest); if (state.stones.length > THROWN.keep) state.stones.shift();
    state.arc = state.arcLand = null; if (p.aim > .15 && p.stones > 0) { const s = { ...hand(), ...aimVelocity() }, pts = [{ x: s.x, y: s.y, z: s.z }]; for (let i = 0; i < 120; i++) { const hit = fly(s, 1 / 30); if (i % 2 === 0 || hit) pts.push({ x: s.x, y: s.y, z: s.z }); if (hit === 'land') { state.arcLand = { x: s.x, y: s.y, z: s.z, r: !s.deck && layout.waterDepthAt(s.x, s.z) > .05 ? N.stoneWater : N.stone }; break; } } state.arc = pts; }
  }

  function interact(inp, dt) {
    let c = null; const near = (o, r) => hyp(o.x - p.x, o.z - p.z) < r, e = layout.exit;
    for (const it of state.items) if (!it.taken && near(it, 2)) c = { id: it.id, verb: 'take', label: `Take the ${it.name}`, hold: HOLD.take, x: it.x, z: it.z };
    if (!c && near(e, e.r + .8)) { const fit = state.items.find(i => i.taken && !i.fitted); if (fit) c = { id: fit.id, verb: 'fit', label: `Fit the ${fit.name}`, hold: HOLD.fit, x: e.x, z: e.z }; else if (!state.engineOn && state.items.every(i => i.fitted)) c = { id: 'engine', verb: 'crank', label: 'Start the engine', hold: HOLD.crank, x: e.x, z: e.z }; }
    if (!c && p.stones < P.stones) { let best = THROWN.reach; for (const s of state.stones) { const d = hyp(s.x - p.x, s.z - p.z); if (s.rest && d < best && Math.abs(s.y - p.y) < 1.7) { best = d; c = { id: s.id, verb: 'stone', label: 'Pick up your rock', hold: 0, x: s.x, z: s.z }; } } }
    if (!inp.interact) needRelease = false; if (!c || p.interact && p.interact.id !== c.id) held = 0;
    if (c && inp.interact && !needRelease && p.stance !== 'swim') { held += dt; if (held >= c.hold) { held = 0; needRelease = true; const it = state.items.find(i => i.id === c.id);
      if (c.verb === 'stone') { state.stones = state.stones.filter(s => s.id !== c.id); p.stones++; emit('pickup', { kind: 'stone', back: true, x: c.x, z: c.z }); } else
      if (c.verb === 'take') { it.taken = true; noise(it.x, it.z, N.take, 'take'); emit('pickup', { kind: 'part', id: it.id, x: it.x, z: it.z }); save(); emit('checkpoint', {}); }
      else if (c.verb === 'fit') { it.fitted = true; noise(p.x, p.z, N.fit, 'fit'); emit('partFitted', { id: it.id, left: state.items.filter(i => !i.fitted).length }); }
      else { state.engineOn = true; engineNoise = 0; noise(p.x, p.z, N.crank, 'take'); emit('engine', { x: e.x, z: e.z }); } c = null; } } else held = approach(held, 0, dt * 2.5);
    p.interact = c && { ...c, progress: c.hold ? held / c.hold : 0 };
    if (p.stones < P.stones) for (const k of pickups) if (!k.taken && near(k, 1)) { k.taken = true; p.stones = Math.min(P.stones, p.stones + 2); emit('pickup', { kind: 'stone', x: k.x, z: k.z }); break; }
  }

  function move(inp, dt) {
    if (inp.yaw != null && isFinite(inp.yaw)) p.yaw = wrap(inp.yaw); p.pitch = clamp(inp.pitch || 0, -1.45, 1.45);
    let mx = +inp.moveX || 0, mz = +inp.moveZ || 0, m = hyp(mx, mz); if (m > 1) { mx /= m; mz /= m; m = 1; } if (m < .06) m = mx = mz = 0;
    p.depth = p.deck ? 0 : layout.waterDepthAt(p.x, p.z); const swim = p.depth > P.swimDepth, crouch = !!inp.crouch && !swim; p.crouched = crouch;
    p.listening = approach(p.listening, inp.listen && p.speed < .25 && !swim ? 1 : 0, dt * 2.4); p.aim = approach(p.aim, inp.aim && p.stones > 0 && !swim ? 1 : 0, dt * 6);
    const wantRun = inp.run && !crouch && !swim && m > .5 && !p.winded && p.aim < .3 && !p.listening && p.grounded; let top = swim ? P.swim : crouch ? P.crouch : wantRun ? P.run : P.walk; if (p.aim > .3) top = Math.min(top, 1.3); if (inp.listen) top *= .35; if (!swim && p.depth > .15) top *= 1 - .52 * clamp(p.depth / P.swimDepth, 0, 1);
    const over = p.deck ? 0 : layout.undergrowthAt(p.x, p.z); if (!swim) top *= 1 - over * .16; if (mz < 0 && !wantRun) top *= .85;
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), gx = (s * mz - c * mx) * top, gz = (c * mz + s * mx) * top, k = 1 - Math.exp(-dt * (!p.grounded ? 1.2 : swim ? P.accelSwim : wantRun ? P.accelRun : P.accel)); p.vx += (gx - p.vx) * k; p.vz += (gz - p.vz) * k;
    // the end of the map gives a little, then does not: the last metres eat whatever speed points outwards
    p.lean = 0; for (const [q, w] of [['x', 'vx'], ['z', 'vz']]) { const room = layout.HALF - 2 - Math.abs(p[q]), out = Math.sign(p[q]) * p[w]; if (room < 2.5 && out > 0) { const keep = smooth(.1, 2.5, room); p.lean = Math.max(p.lean, (1 - keep) * clamp((Math.sign(p[q]) * (q === 'x' ? gx : gz)) / 1.6, 0, 1)); p[w] = Math.min(p[w], top * keep); } }
    const low = o => o.kind !== 'tree' && (o.h || 9) < P.climb, q = layout.collide(p.x + p.vx * dt, p.z + p.vz * dt, P.radius, low, p.y), dx = q.x - p.x, dz = q.z - p.z, real = hyp(dx, dz) / dt; if (real < hyp(p.vx, p.vz) * .8) { p.vx = dx / dt; p.vz = dz / dt; } p.x = q.x; p.z = q.z; p.speed = hyp(p.vx, p.vz); if (p.speed < .02) p.speed = 0; st.distance += p.speed * dt;
    // standing on low rocks and logs
    const top2 = layout.rise(p.x, p.z, .12); climbY += (top2 - climbY) * Math.min(1, dt * 9);
    // the floor: ground, the back of a log, or something built. Walk off an edge and you fall until there is one again.
    const g = H(p.x, p.z), dk = layout.deckAt(p.x, p.z, p.y); let y = g + climbY; p.deck = null; if (dk && dk.y > y - .02) { y = dk.y; if (p.y < y + .2) p.deck = dk.deck; } p.depth = p.deck ? 0 : layout.waterDepthAt(p.x, p.z); const deep = p.depth > P.swimDepth; if (deep) y = Math.max(y, -P.swimDepth);
    if (p.grounded && p.y - y > FALL.drop && !(deep && p.y < .3)) { p.grounded = false; p.vy = 0; p.fell = p.y; }
    if (!p.grounded) { p.vy -= FALL.gravity * dt; p.y += p.vy * dt; const drop = p.fell - Math.max(p.y, y);
      if (deep && p.y < -.2) { p.grounded = true; p.vy = 0; p.stance = 'swim'; noise(p.x, p.z, 9 + drop * 5, 'splash'); emit('splash', { x: p.x, z: p.z, amount: clamp(.5 + drop * .25, 0, 1) }); emit('land', { x: p.x, y: 0, z: p.z, drop, surface: 'water', wet: true }); }
      else if (p.y <= y) { p.y = y; p.grounded = true; p.vy = 0; const surface = p.deck ? p.deck.surface : layout.surfaceAt(p.x, p.z), soft = crouch ? FALL.soft : 1; noise(p.x, p.z, (FALL.land + drop * FALL.perMetre) * soft, surface === 'water' ? 'splash' : 'land', { surface, gait: 'walk' }); emit('land', { x: p.x, y: p.y, z: p.z, drop, surface, wet: surface === 'water' }); if (surface === 'water') emit('splash', { x: p.x, z: p.z, amount: .5 }); p.vx *= .55; p.vz *= .55; stride = 0; } }
    else p.y += (y - p.y) * Math.min(1, dt * (dk ? 26 : 18));
    const stance = p.grounded && p.depth > P.swimDepth ? 'swim' : crouch ? 'crouch' : 'stand'; if (stance === 'swim' && p.stance !== 'swim') { noise(p.x, p.z, 9, 'splash'); emit('splash', { x: p.x, z: p.z, amount: .7 }); } p.stance = stance; p.eyeH += (P.eye[stance] - p.eyeH) * Math.min(1, dt * 9);
    p.running = wantRun && p.speed > 2.7; p.gait = p.speed < .15 ? 'still' : stance === 'swim' ? 'swim' : crouch ? 'crouch' : p.running ? 'run' : 'walk';
    if (p.running) { p.stamina -= dt / P.runSeconds; rest = P.restDelay; if (p.stamina <= 0) { p.stamina = 0; p.winded = true; emit('winded'); } } else if ((rest -= dt) <= 0) { p.stamina = Math.min(1, p.stamina + dt / P.restSeconds * (p.speed < .2 ? 1.3 : 1)); if (p.stamina > P.windedUntil) p.winded = false; }
    // the body faces the way it walks, unless the eyes are busy
    const lead = inp.view === 'first' || p.aim > .2 || p.interact?.progress > 0, face = p.interact?.progress > 0 ? Math.atan2(p.interact.x - p.x, p.interact.z - p.z) : lead ? p.yaw : p.speed > .2 ? Math.atan2(p.vx, p.vz) : p.body, was = p.body; p.body = wrap(p.body + wrap(face - p.body) * (1 - Math.exp(-dt * (lead ? 16 : 9)))); p.turn = wrap(p.body - was) / dt; const bs = Math.sin(p.body), bc = Math.cos(p.body); p.moveX = -p.vx * bc + p.vz * bs; p.moveZ = p.vx * bs + p.vz * bc;
    // cover
    const onTrunk = p.deck?.id === 'trunk'; p.surface = p.deck ? onTrunk ? 'moss' : p.deck.surface : layout.surfaceAt(p.x, p.z); p.thicket = null; if (!p.deck) for (const t of places.hides) if (hyp(t.x - p.x, t.z - p.z) < t.r - .35) { p.thicket = t; break; } const hid = !!p.thicket && stance === 'crouch' && p.speed < 1.2; if (hid !== p.hidden) emit(hid ? 'hidden' : 'unhidden', { roots: !!p.thicket?.roots }); p.hidden = hid;
    const ex = hid ? 0 : clamp((stance === 'stand' ? 1 : .5) * (p.speed < .15 ? .55 : p.running ? 1.3 : .85) * (1 - over * .55) * w.light, 0, 1); p.exposure += (ex - p.exposure) * Math.min(1, dt * 5);
    // sound
    p.noise = Math.max(0, p.noise - dt * (6 + p.noise * 2.2)); const trod = p.speed * dt; if (p.speed > .12 && p.grounded) {
      if (stance === 'swim') { if ((swimD += trod) > 1.1) { swimD = 0; noise(p.x, p.z, m > .7 ? N.swim : N.swimSoft, 'splash', { surface: 'water' }); emit('splash', { x: p.x, z: p.z, amount: .3 }); } }
      else { const gait = p.gait === 'still' ? 'walk' : p.gait; stride += trod; if (stride > P.stride[gait] * (.62 + .38 * p.speed / P[gait])) { stride = 0; p.foot ^= 1; const surface = p.surface, radius = stepRadius(gait, surface, clamp(p.speed / P[gait], 0, 1)) * (onTrunk ? PLACE.trunkHush : 1); noise(p.x, p.z, radius, 'step', { surface, gait }); emit('step', { x: p.x, y: p.y, z: p.z, surface, gait, foot: p.foot, radius }); if (surface === 'water' && gait === 'run') emit('splash', { x: p.x, z: p.z, amount: .5 }); }
        if (onTrunk && (brush += trod) > 1.7) { brush = 0; emit('rustle', { x: p.x, z: p.z, y: p.y, amount: .14 }); }
        if (over > .4 && (brush += trod) > .95) { brush = 0; noise(p.x, p.z, over * p.speed * N.brush, 'rustle', { gait }); emit('rustle', { x: p.x, z: p.z, amount: over * clamp(p.speed / 4, .1, 1) }); }
        for (const t of twigs) if (!t.broken && Math.abs(t.x - p.x) < .3 && Math.abs(t.z - p.z) < .3 && hyp(t.x - p.x, t.z - p.z) < .27) { t.broken = true; st.twigs++; noise(t.x, t.z, crouch ? N.twigCrouch : N.twig, 'twig'); emit('twig', { x: t.x, y: t.y, z: t.z }); } } } else stride = Math.min(stride, .3);
    if (inp.throwIt && !prev.throwIt && p.stones > 0 && p.aim > .15) throwStone(); prev.throwIt = !!inp.throwIt;
    const last = state.path[state.path.length - 1]; if (!last || hyp(last.x - p.x, last.z - p.z) > 3) { state.path.push({ x: r2(p.x), z: r2(p.z) }); if (state.path.length > 900) state.path.splice(1, 1); }
  }

  // What the player knows about each animal: seen, heard, or listened for. The map and the listening mode only draw this.
  function perceive(a, dt) {
    const d = hyp(a.x - p.x, a.z - p.z); if (a.sensed) a.sensed.age += dt; if ((order + a.id) % 6) return; const mark = (how, blur = 0) => { const fresh = !a.sensed || a.sensed.age > 1.2; if (!fresh && how === 'heard' && a.sensed.how === 'seen' && a.sensed.age < .4) return; a.sensed = { x: a.x + (fresh ? (rng() - .5) * blur : a.sensed.ox || 0), z: a.z + (fresh ? (rng() - .5) * blur : a.sensed.oz || 0), age: 0, how }; if (blur && fresh) { a.sensed.ox = a.sensed.x - a.x; a.sensed.oz = a.sensed.z - a.z; } };
    if (d < 42 && Math.abs(wrap(Math.atan2(a.x - p.x, a.z - p.z) - p.yaw)) < .75 && places.sight(p.x, p.y + p.eyeH, p.z, a.x, a.y + .7, a.z) > (a.species === 'caiman' && a.state === 'swim' ? .6 : .25)) return mark('seen');
    if (p.listening > .7 && d < (a.speed > .2 ? 55 : 34)) return mark('listen', d * .06); if (a.speed > .2 && d < (a.mode === 'chase' ? 34 : a.species === 'panther' ? 7 : 12) * (1 - w.mask * .6)) mark('heard', d * .12);
  }

  // The six places. Coming near is finding; what each one gives lasts as long as the run does.
  function explore(dt) {
    for (const q of layout.places) if (!state.found[q.id] && hyp(q.x - p.x, q.z - p.z) < q.r) { state.found[q.id] = true; state.finds.n++; emit('found', { id: q.id, name: q.name, x: q.x, z: q.z, n: state.finds.n, of: places.total, gift: GIFT[q.id] }); }
    const top = p.grounded && places.onTop(p); if (top && !wasTop) emit('lookout', { n: state.animals.length }); wasTop = top; state.lookout = top ? PLACE.lookout : Math.max(0, state.lookout - dt);
    if (state.lookout > 0) for (const a of state.animals) a.sensed = { x: a.x, z: a.z, age: 0, how: 'high' };
    if (places.inHut(p) && state.sack > 0 && p.stones < P.stones) { const n = Math.min(P.stones - p.stones, state.sack); state.sack -= n; p.stones += n; emit('pickup', { kind: 'stone', x: p.x, z: p.z, n, sack: true }); }
  }

  function objective() {
    const o = state.objective || (state.objective = {}), e = layout.exit; let kind = 'boat', text, x = e.x, z = e.z; const left = state.items.filter(i => !i.taken), carry = state.items.filter(i => i.taken && !i.fitted);
    if (state.engineOn) text = state.engine < 1 ? 'Stay alive while it warms up' : 'Get in the boat'; else if (left.length) { const n = left.reduce((a, b) => hyp(a.x - p.x, a.z - p.z) < hyp(b.x - p.x, b.z - p.z) ? a : b); kind = n.id; text = `Find the ${n.name}`; x = n.x; z = n.z; if (carry.length && hyp(e.x - p.x, e.z - p.z) < 14) { kind = 'boat'; text = 'Fit what you carry'; x = e.x; z = e.z; } } else text = carry.length ? 'Back to the boat' : 'Start the engine'; Object.assign(o, { kind, text, x, z, dist: hyp(x - p.x, z - p.z) });
  }

  function tick(inp) {
    const dt = STEP; state.t += dt; state.phaseT += dt; order++; for (const n of state.noises) n.age += dt; while (state.noises.length && state.noises[0].age > 2.4) state.noises.shift();
    if (state.phase === 'dead' || state.phase === 'won') { return; }
    weather(dt); w.budget = 1;
    if (state.phase === 'play') { st.time += dt; move(inp, dt); interact(inp, dt); explore(dt); }
    else { p.vx *= .9; p.vz *= .9; p.speed = 0; p.interact = null; if (state.phaseT >= CAUGHT_SECONDS) { state.phase = 'dead'; emit('dead', { ...state.death }); } }
    stones(dt); for (const a of state.animals) updateAnimal(a, dt, w); for (const a of state.animals) perceive(a, dt);
    for (let i = 0; i < state.animals.length; i++) for (let j = 0; j < i; j++) { const a = state.animals[i], b = state.animals[j], dx = a.x - b.x, dz = a.z - b.z, d = hyp(dx, dz); if (d < 1.2 && d > .01 && a.mode !== 'eat' && b.mode !== 'eat') { const q = layout.collide(a.x + dx / d * .01, a.z + dz / d * .01, a.radius, null, a.y); a.x = q.x; a.z = q.z; } }
    if (state.phase === 'caught') { const a = state.animals[state.death.id], gap = hyp(p.x - a.x, p.z - a.z), k = Math.max(0, gap - .75) * Math.min(1, dt * 12); if (gap > .8) { a.x += (p.x - a.x) / gap * k; a.z += (p.z - a.z) / gap * k; } }
    if (state.engineOn && state.phase === 'play') { state.engine = Math.min(1, state.engine + dt / ENGINE_SECONDS); if ((engineNoise -= dt) <= 0) { engineNoise = .9; noise(layout.exit.x, layout.exit.z, N.engine, 'engine'); }
      if (state.engine >= 1 && hyp(p.x - layout.exit.x, p.z - layout.exit.z) < layout.exit.r) { state.phase = 'won'; state.phaseT = 0; state.rank = rank(st, difficulty); emit('won', { ...state.rank }); } }
    let g = 0; for (const a of state.animals) { const d = hyp(a.x - p.x, a.z - p.z); g = Math.max(g, a.mode === 'chase' ? clamp(1.15 - d / 45, .45, 1) : a.mode === 'growl' ? .6 : a.awareness * clamp(1 - d / 45, 0, 1) * .5); } state.danger += (g - state.danger) * Math.min(1, dt * 3);
    objective();
  }

  // Smooth pictures between fixed steps: read `.view` for anything that is drawn.
  const before = state.animals.map(() => ({ x: 0, y: 0, z: 0, yaw: 0 })), pb = { x: 0, y: 0, z: 0, body: 0 }, copy = (t, s) => { t.x = s.x; t.y = s.y; t.z = s.z; }; const remember = () => { copy(pb, p); pb.body = p.body; state.animals.forEach((a, i) => { copy(before[i], a); before[i].yaw = a.yaw; }); };
  const blend = k => { const f = (v, a, b) => { const far = hyp(b.x - a.x, b.z - a.z) > 3; for (const q of ['x', 'y', 'z']) v[q] = far ? b[q] : a[q] + (b[q] - a[q]) * k; }; f(p.view, pb, p); p.view.yaw = p.yaw; p.view.body = wrap(pb.body + wrap(p.body - pb.body) * k); state.animals.forEach((a, i) => { f(a.view, before[i], a); a.view.yaw = wrap(before[i].yaw + wrap(a.yaw - before[i].yaw) * k); }); };

  save(); objective(); remember(); blend(1);
  function step(dt, inp = NO_INPUT) { acc += Math.min(.25, Math.max(0, +dt || 0)); while (acc >= STEP - 1e-9) { acc -= STEP; remember(); tick(inp); } blend(clamp(acc / STEP, 0, 1)); return state; }
  const snapshot = () => JSON.parse(JSON.stringify({ v: 1, seed, difficulty, t: state.t, checkpoint, items: state.items, stats: st, x: p.x, z: p.z, yaw: p.yaw, stones: p.stones, path: state.path, marks: state.marks, found: state.found, sack: state.sack, thrown: state.stones.filter(s => s.rest).map(s => [r2(s.x), r2(s.y), r2(s.z)]), twigs: twigs.filter(t => t.broken).map(t => t.id), pickups: pickups.filter(t => t.taken).map(t => t.id) }));
  if (resume?.v === 1) { state.t = resume.t; nextStorm = state.t + 20; Object.assign(st, resume.stats); state.items.splice(0, 9, ...resume.items); state.path = resume.path; state.marks = resume.marks; checkpoint = resume.checkpoint; for (const q of layout.places) if (resume.found?.[q.id]) { state.found[q.id] = true; state.finds.n++; } state.sack = resume.sack ?? PLACE.sack; toPlayer(resume.x, resume.z, resume.yaw); p.stones = resume.stones; for (const [x, y, z] of resume.thrown || []) state.stones.push({ id: nid++, x, y, z, vx: 0, vy: 0, vz: 0, landed: 1, rest: true }); for (const i of resume.twigs) if (twigs[i]) twigs[i].broken = true; for (const i of resume.pickups) if (pickups[i]) pickups[i].taken = true; placeAnimals(); objective(); remember(); blend(1); }
  return { state, layout, nav, places, step, respawn, snapshot, noise, drain: () => { const e = events; events = []; return e; } };
}
export { PASSIVE, HUNTING };
