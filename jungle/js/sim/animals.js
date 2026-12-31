// How the animals think. Nothing here knows where the player is unless it saw, heard or smelt them; it only knows `lk`, the last place it had a reason to look at.
import { SPECIES, AWARE } from './tuning.js';
export const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot, approach = (v, t, s) => v < t ? Math.min(t, v + s) : Math.max(t, v - s);
export const PASSIVE = new Set(['rest', 'patrol']), HUNTING = new Set(['growl', 'chase']);

export function createAnimal(spawn, id, w) {
  const S = SPECIES[spawn.species], beat = spawn.beat.map(p => w.nav.nearest(p.x, p.z, S.mask)).filter(Boolean), at = w.rng() * beat.length | 0, b = beat[at];
  return { id, species: spawn.species, spec: S, beat, bi: at, bd: 1, x: b.x, z: b.z, y: w.nav.floorOf(b.x, b.z) ?? w.layout.heightAt(b.x, b.z), yaw: w.rng() * 6.28, speed: 0, turn: 0, pitch: 0, roll: 0, radius: S.radius,
    fall: 0, mode: w.rng() < .5 ? 'rest' : 'patrol', state: 'rest', timer: 3 + w.rng() * 8, awareness: 0, look: null, lk: null, clear: 0, unseen: 0, blame: null, by: null, puff: S.puff, t: w.rng() * 9, callIn: 8 + w.rng() * 25,
    path: null, pi: 0, goal: null, replan: 0, px: b.x, pz: b.z, still: 0, tick: id, plan: null, watched: 0, sensed: null, view: { x: b.x, y: 0, z: b.z, yaw: 0 } };
}

const setMode = (a, m, timer = 0) => { a.mode = m; a.timer = timer; a.path = null; a.replan = 0; a.plan = null; };
const blame = (a, amt, cause) => { if (!a.blame || cause.kind === a.blame.cause.kind && cause.gait === a.blame.cause.gait && cause.surface === a.blame.cause.surface) { a.blame = { amt: (a.blame?.amt || 0) + amt, cause }; } else if (amt > a.blame.amt * .6) a.blame = { amt, cause }; else a.blame.amt *= .985; };

// A noise reaches an animal. n: { x, z, r, kind, own, gait, surface }
export function hear(a, n, w) {
  const S = a.spec, wet = n.kind === 'splash' || n.surface === 'water' || n.wet, d = hyp(n.x - a.x, n.z - a.z); let r = n.r;
  if (n.kind !== 'engine') { r *= (wet && S.splash || S.hear) * w.diff.hear * (1 - Math.max(w.mask, n.hush || 0)); if (S.maxHear) r = Math.min(r, S.maxHear); } else if (a.species === 'anaconda') return;
  if (d >= r) return; const s = 1 - d / r, step = n.kind === 'step' || n.kind === 'rustle', chasing = a.mode === 'chase';
  if (n.own) a.unseen = Math.min(a.unseen, 1.2);
  if (HUNTING.has(a.mode)) { if (!n.own && !(chasing && a.unseen > .7)) return; if (a.clear < .03) a.lk = { x: n.x, z: n.z }; return; }
  const close = n.own && (a.mode === 'search' || d < 8 && s > .45), cap = close ? 1.3 : AWARE.noiseCap;
  let amt = step ? .34 * (.12 + .55 * s) : .16 + .75 * s; if (!n.own && n.kind !== 'engine') amt = Math.max(amt, AWARE.investigate + .08 + .15 * s - a.awareness); if (n.kind === 'engine') amt = 1;
  const was = a.awareness; a.awareness = Math.max(was, Math.min(cap, was + amt)); if (a.awareness > was) blame(a, a.awareness - was, { kind: n.kind, gait: n.gait, surface: n.surface, dist: Math.round(d), own: !!n.own });
  const err = d * .13 * (1 - s) * (n.kind === 'engine' ? 0 : 1), fresh = PASSIVE.has(a.mode); a.lk = { x: n.x + (w.rng() - .5) * 2 * err, z: n.z + (w.rng() - .5) * 2 * err }; a.lure = !n.own; a.rush = n.kind === 'engine'; a.by = 'ear';
  if (fresh && a.awareness >= AWARE.curious) { if (n.own) w.stats.heard++; w.emit('heard', { id: a.id, species: a.species, x: a.x, z: a.z, dist: d, by: n.kind, own: !!n.own }); }
  if (!fresh && a.mode === 'investigate') a.path = null, a.sniff = 0;
}

function sense(a, dt, w) {
  const p = w.player, S = a.spec, flat = hyp(p.x - a.x, p.z - a.z), d = flat + Math.max(0, Math.abs(Math.max(p.y, -.4) - a.y) - 1.2) * 1.6; a.dist = d; a.tick++; // a wall's height counts as distance
  if (a.tick % 5 === 0) { const range = S.see * (HUNTING.has(a.mode) ? 1.35 : 1); a.vis = 0; a.clear = 0;
    if (d < range) { const hid = p.hidden && d > 1.6, ground = Math.max(0, a.y), h = p.stance === 'swim' ? 1.4 : p.stance === 'crouch' ? .78 : 1.35;
      const s = hid ? 0 : w.sight(a.x, ground + S.eye, a.z, p.x, p.y + h, p.z), ang = Math.abs(wrap(Math.atan2(p.x - a.x, p.z - a.z) - a.gaze)); a.clear = ang < 2.1 || d < 3 ? s : s * .2;
      const cone = ang < .85 * S.cone ? 1 : ang < 1.75 * S.cone ? .2 + .8 * (1 - (ang / S.cone - .85) / .9) : d < 2 ? .6 : 0, moving = p.speed < .15 ? .42 : p.stance === 'crouch' ? .7 + .2 * p.speed : p.running ? 1.4 : .75 + .12 * p.speed;
      a.vis = (1 - d / range) ** 1.1 * cone * (p.stance === 'crouch' ? .55 : p.stance === 'swim' ? .5 : 1) * moving * w.light * s * (d < 7 ? 1.8 : 1); if (a.species === 'anaconda' && !hid) a.vis = Math.max(a.vis, d < 3.4 ? .75 : 0); } }
  if (d < 1.7) a.vis = Math.max(a.vis, 2.2);
  if (a.vis > 0 && !HUNTING.has(a.mode)) { const amt = a.vis * S.fill * w.diff.fill * 1.25 * dt, was = a.awareness; a.awareness = Math.min(1.3, was + amt); blame(a, amt, { kind: 'sight', gait: p.speed < .15 ? 'still' : p.running ? 'run' : p.stance === 'crouch' ? 'crouch' : 'walk', dist: Math.round(d), open: w.open > .5 }); if (a.awareness > .2) { a.lk = { x: p.x, z: p.z }; a.lure = a.rush = false; a.by = 'eye'; } }
  else if (!HUNTING.has(a.mode)) a.awareness = Math.max(a.mode === 'search' ? .66 : 0, a.awareness - AWARE.forget * (PASSIVE.has(a.mode) ? 1.6 : a.mode === 'curious' ? .5 : .25) * dt);
}

// Move towards a point, around things. Returns true on arrival.
function go(a, x, z, speed, dt, w, near = .9) {
  const S = a.spec, nav = w.nav; a.replan -= dt; if (hyp(x - a.x, z - a.z) < near) { a.want = 0; return true; }
  if (!a.path || a.goal && hyp(x - a.goal.x, z - a.goal.z) > 1.2 && a.replan <= 0 || a.replan < -3) {
    if (nav.line(a.x, a.z, x, z, S.mask)) { a.path = [{ x, z }]; a.pi = 0; a.goal = { x, z }; a.replan = .25; }
    else if (w.budget > 0) { w.budget--; a.path = nav.path(a.x, a.z, x, z, S.mask); a.pi = 0; a.goal = { x, z }; a.replan = .7; if (!a.path) { a.want = 0; return true; } } }
  if (!a.path) return false;
  let t = a.path[a.pi]; while (t && hyp(t.x - a.x, t.z - a.z) < (a.pi < a.path.length - 1 ? .9 : Math.min(near, .6))) t = a.path[++a.pi]; if (!t) { a.path = null; a.want = 0; return true; }
  a.aim = Math.atan2(t.x - a.x, t.z - a.z); a.want = speed; return false;
}
const face = (a, p) => { a.want = 0; const y = Math.atan2(p.x - a.x, p.z - a.z); if (Math.abs(wrap(y - a.yaw)) > .5) a.aim = y; };

function searchPlan(a, w) { const pts = [], { x, z } = a.lk; const th = w.hides.filter(t => hyp(t.x - x, t.z - z) < 11).sort((p, q) => hyp(p.x - x, p.z - z) - hyp(q.x - x, q.z - z))[0]; let at = w.rng() * 6.28;
  for (const r of a.mode === 'investigate' ? [3] : [3.5, 6, 9, 12]) { at += 1.9 + w.rng(); const q = w.nav.nearest(x + Math.sin(at) * r, z + Math.cos(at) * r, a.spec.mask, 4); if (q) pts.push(q); }
  if (th) { const l = hyp(a.x - th.x, a.z - th.z) || 1, k = th.r + .5, q = w.nav.nearest(th.x + (a.x - th.x) / l * k, th.z + (a.z - th.z) / l * k, a.spec.mask, 4); if (q) pts.splice(Math.min(1, pts.length), 0, { ...q, look: th }); } return pts; }

const MODES = {
  rest(a, dt, w) { a.want = 0; if (a.timer <= 0) setMode(a, 'patrol'); },
  patrol(a, dt, w) { const b = a.beat[a.bi]; if (go(a, b.x, b.z, a.spec.walk, dt, w)) { if (a.species === 'caiman') { if (a.bi + a.bd < 0 || a.bi + a.bd >= a.beat.length) a.bd *= -1; a.bi = Math.max(0, Math.min(a.beat.length - 1, a.bi + a.bd)); } else a.bi = (a.bi + 1) % a.beat.length;
    const lazy = { jaguar: .4, panther: .3, caiman: .16, anaconda: .9 }[a.species]; w.rng() < lazy ? setMode(a, 'rest', { jaguar: 5, panther: 4, caiman: 8, anaconda: 16 }[a.species] * (.6 + w.rng())) : a.path = null; } },
  curious(a, dt, w) { face(a, a.lk); if (a.awareness >= AWARE.investigate && a.t > .7) { if (a.species === 'panther' && a.by === 'eye') { setMode(a, 'stalk', 5 + w.rng() * 4); a.watched = 0; } else setMode(a, 'investigate'), a.sniff = 0; } else if (a.timer <= 0) { a.awareness > .44 ? (setMode(a, 'investigate'), a.sniff = 0) : calm(a, w); } },
  investigate(a, dt, w) { const S = a.spec, v = a.rush ? S.chase * .72 : S.look;
    if (!a.sniff) { if (go(a, a.lk.x, a.lk.z, v, dt, w, a.rush ? 4 : 1.3)) { a.sniff = 1; a.timer = a.lure ? 4.5 : 3; a.plan = searchPlan(a, w); } return; }
    a.want = 0; if (a.timer > 0) { a.sway = Math.sin(a.t * 1.7) * .8; return; }
    const q = a.plan && a.plan[0]; if (!q) return calm(a, w); if (go(a, q.x, q.z, S.look * .9, dt, w)) { a.plan.shift(); a.path = null; a.timer = 1.6; if (q.look) face(a, q.look); } },
  // Panthers follow before they commit. One that is being looked at will not come closer.
  stalk(a, dt, w) { const d = a.dist, watched = w.watching(a); if (a.vis > 0 || a.clear > .05) { a.lk = { x: w.player.x, z: w.player.z }; a.unseen = 0; } else a.unseen += dt; if (watched) { a.watched += dt; a.timer += dt * .85; }
    const l = hyp(a.lk.x - a.x, a.lk.z - a.z); if (watched || l < 9) face(a, a.lk); else go(a, a.lk.x, a.lk.z, 1.9, dt, w, 2);
    a.awareness = clamp(a.awareness, .62, .97); if (a.unseen > 6) { setMode(a, 'investigate'); a.sniff = 0; } else if (a.timer <= 0 && a.clear > .05 && d < 22) a.awareness = 1.1; else if (a.timer <= -2) { setMode(a, 'investigate'); a.sniff = 0; } },
  growl(a, dt, w) { face(a, a.lk); a.aim = Math.atan2(a.lk.x - a.x, a.lk.z - a.z); if (a.clear > .05) a.lk = { x: w.player.x, z: w.player.z }; if (a.timer <= 0) { setMode(a, 'chase'); a.puff = a.spec.puff; a.unseen = 0; a.hunt = 0; w.emit('roar', { id: a.id, species: a.species, x: a.x, z: a.z }); w.call(a, 'roar'); } },
  chase(a, dt, w) { const S = a.spec, p = w.player, d = a.dist; a.hunt += dt; a.puff -= dt; a.awareness = 1;
    const sees = a.clear > .04 || d < 3.2 && !(p.hidden && d > 1.6); if (sees) { a.lk = { x: p.x, z: p.z }; a.drift = { x: p.vx, z: p.vz }; a.unseen = 0; } else { if (a.unseen < .4 && a.drift) { a.lk = { x: a.lk.x + a.drift.x * dt, z: a.lk.z + a.drift.z * dt }; } a.unseen += dt; }
    const wary = (a.species === 'jaguar' || a.species === 'panther') && w.nav.depthAt(a.x + Math.sin(a.yaw) * 1.4, a.z + Math.cos(a.yaw) * 1.4) > 1, overWater = p.depth > 1 || p.deck?.under && w.nav.depthAt(p.x, p.z) > 1, v = (a.puff > 0 ? S.chase : S.tired) * w.diff.chase;
    const there = go(a, a.lk.x, a.lk.z, wary ? 1.2 : v, dt, w, .8); if (w.rng() < dt * .35) w.call(a, 'chase');
    if (d < S.reach && (sees || d < 1.2)) return w.pounce(a);
    if (there && a.unseen > .5 || a.unseen > 3.2 || a.puff < -5 && d > 12 || a.species === 'caiman' && there && d > 3 || wary && overWater && a.hunt > 3) { setMode(a, 'search', a.species === 'caiman' ? 6 : 19); a.awareness = .7; a.plan = searchPlan(a, w); w.emit('lost', { id: a.id, species: a.species, x: a.x, z: a.z }); } },
  search(a, dt, w) { const q = a.plan[0]; if (a.pause > 0) { a.pause -= dt; a.want = 0; a.sway = Math.sin(a.t * 2.1) * .9; return; } if (!q || a.timer <= 0) return calm(a, w, .28); if (go(a, q.x, q.z, a.spec.search, dt, w)) { a.plan.shift(); a.path = null; a.pause = 1.1 + w.rng(); if (q.look) face(a, q.look); } },
  coil(a, dt, w) { a.want = 0; a.aim = Math.atan2(w.player.x - a.x, w.player.z - a.z); if (a.timer <= 0) { if (a.dist < 3 && !(w.player.hidden && a.dist > 1.6)) return w.pounce(a); setMode(a, 'chase'); a.hunt = 0; a.lk = { x: w.player.x, z: w.player.z }; a.recover = 1.4; } },
  eat(a) { a.want = 0; }
};
function calm(a, w, left = .12) { a.awareness = Math.min(a.awareness, left); a.blame = a.lure = a.rush = null; let bd = 1e9; a.beat.forEach((b, i) => { const d = hyp(b.x - a.x, b.z - a.z); if (d < bd) { bd = d; a.bi = i; } }); setMode(a, 'patrol'); }

export function updateAnimal(a, dt, w) {
  const S = a.spec; a.t += dt; a.timer -= dt; a.want = 0; a.aim = null; a.sway = 0; a.gaze ??= a.yaw;
  if (a.mode !== 'eat' && w.phase === 'play') sense(a, dt, w);
  if (w.phase === 'play') {
    if (PASSIVE.has(a.mode) && a.awareness >= AWARE.curious && a.lk) { setMode(a, 'curious', 2.6); a.t = 0; w.call(a, 'alert'); }
    if (a.awareness >= 1 && !HUNTING.has(a.mode) && a.mode !== 'coil' && a.mode !== 'eat') { const again = a.mode === 'search'; setMode(a, 'growl', S.grace * w.diff.grace * (again ? .5 : 1)); a.watched = 0; if (a.by === 'eye' && !again) w.stats.seen++; w.emit('spotted', { id: a.id, species: a.species, x: a.x, z: a.z, dist: a.dist, by: a.by }); w.call(a, 'growl'); }
    // the anaconda does not run you down: it coils, then it is simply there
    if (a.species === 'anaconda' && a.mode === 'chase' && !(a.recover > 0) && a.dist < S.reach) setMode(a, 'coil', .5 * w.diff.grace);
  }
  if (a.recover > 0) a.recover -= dt; else MODES[a.mode](a, dt, w);
  if (PASSIVE.has(a.mode) && (a.callIn -= dt) <= 0) { a.callIn = 22 + w.rng() * 40; w.call(a, 'idle'); }

  // body
  const hunting = a.mode === 'chase', turn = (hunting ? S.turnChase : S.turn), diff = a.aim == null ? 0 : wrap(a.aim - a.yaw), rate = clamp(diff * 6, -turn, turn); a.turn += (rate - a.turn) * Math.min(1, dt * 10); a.yaw = wrap(a.yaw + a.turn * dt);
  const off = Math.abs(diff), depth = w.nav.depthAt(a.x, a.z), cat = S.mask === 'cat' || S.mask === 'panther', deep = cat && depth > .95, max = deep ? 1.1 : cat && depth > .3 ? a.want * .7 : a.species === 'caiman' && depth < .1 ? a.want * .66 : a.want;
  a.speed = approach(a.speed, Math.min(a.want, max) * (off > 1.3 ? .12 : 1 - off * .5), S.accel * dt * (a.want < a.speed ? 1.6 : 1));
  if (a.speed > .01) { let nx = a.x + Math.sin(a.yaw) * a.speed * dt, nz = a.z + Math.cos(a.yaw) * a.speed * dt; const c = w.layout.collide(nx, nz, S.radius, null, a.y); nx = c.x; nz = c.z;
    if (S.mask === 'caiman' && w.nav.bankAt(nx, nz) > 5 && w.nav.bankAt(nx, nz) >= w.nav.bankAt(a.x, a.z)) { nx = a.x; nz = a.z; a.speed = 0; } a.x = nx; a.z = nz; }
  if (a.want > .2) { a.still += dt; if (a.still > 1) { if (hyp(a.x - a.px, a.z - a.pz) < .22) { a.path = null; a.replan = 0; a.jam = (a.jam || 0) + 1; const q = w.nav.nearest(a.x, a.z, S.mask, 5); if (q) { const c = w.layout.collide(a.x + (q.x - a.x) * .5, a.z + (q.z - a.z) * .5, S.radius, null, a.y); a.x = c.x; a.z = c.z; } if (a.jam > 3) { a.jam = 0; if (PASSIVE.has(a.mode)) a.bi = w.rng() * a.beat.length | 0; else calm(a, w); } } else a.jam = 0; a.px = a.x; a.pz = a.z; a.still = 0; } } else { a.still = 0; a.px = a.x; a.pz = a.z; }
  const G = w.layout.heightAt, sink = cat ? -.62 : a.species === 'caiman' ? -.3 : -.12; // feet follow stone floors; planks are for people, except that a cat on the bank steps over a log's end
  const ground = G(a.x, a.z), dk = w.layout.deckAt(a.x, a.z, a.y), on = dk && (!dk.deck.under || cat && ground > .4) ? Math.max(ground, dk.y) : Math.max(ground, sink);
  if (a.y - on > .5) { a.fall += 15 * dt; a.y = Math.max(on, a.y - a.fall * dt); } else { a.fall = 0; a.y = on > a.y ? Math.min(on, a.y + 3.5 * dt + (on - a.y) * Math.min(1, dt * 14)) : on; }
  if (a.tick % 4 === 0) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw), k = .7, near = w.nav.floorOf(a.x, a.z) != null, f = (x, z) => Math.max(sink, near ? w.layout.floorAt(x, z, a.y) : G(x, z)), lim = v => near ? clamp(v, -.65, .65) : v, up = lim(Math.atan2(f(a.x + s * k, a.z + c * k) - f(a.x - s * k, a.z - c * k), 2 * k)), side = lim(Math.atan2(f(a.x + c * .3, a.z - s * .3) - f(a.x - c * .3, a.z + s * .3), .6)); a.pitch += (up - a.pitch) * .25; a.roll += (side - a.roll) * .25; }
  // where it is looking: at the thing it wonders about, or swaying as it sniffs
  const heed = a.lk && !PASSIVE.has(a.mode), want = heed && !a.sway ? clamp(wrap(Math.atan2(a.lk.x - a.x, a.lk.z - a.z) - a.yaw), -1.25, 1.25) : a.sway || Math.sin(a.t * .45 + a.id) * .35; a.head = (a.head || 0) + (want - (a.head || 0)) * Math.min(1, dt * 5); a.gaze = wrap(a.yaw + a.head);
  if (a.mode === 'chase' && a.clear > .04) a.look = { x: w.player.x, y: w.player.y + 1.1, z: w.player.z }; else if (heed && !a.sway) a.look = { x: a.lk.x, y: w.layout.heightAt(a.lk.x, a.lk.z) + .9, z: a.lk.z }; else a.look = null;
  const wet = a.species === 'caiman' ? depth > .3 : depth > .8;
  a.state = a.mode === 'eat' ? 'eat' : a.mode === 'chase' ? wet && cat ? 'swim' : 'chase' : wet ? 'swim' : a.mode === 'rest' ? 'rest' : a.mode === 'patrol' ? 'walk' : a.mode === 'stalk' ? 'stalk' : a.mode === 'curious' || a.mode === 'growl' || a.mode === 'coil' ? 'alert' : 'investigate';
}
