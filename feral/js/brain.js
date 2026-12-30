// What an animal decides to do. Pure: no three.js, no DOM, so it can be tested. main.js applies the result.
const TAU = Math.PI * 2, wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
export function createMind(g, r = Math.random) { return { state: 'idle', left: .5 + r() * 3, tx: 0, tz: 0, speed: 0, turn: 0, scare: 0, mate: null, seed: null, wake: 0 }; }
export const TOP = 1.35; // units per second for an average animal in a hurry
const nap = (g, night) => night > .6 && g.nerve < .62;

// Where to stroll: of a few places, the one with the most room round it that is not too far. The camera looks down at a slant, so somebody
// standing behind you is more in your way than somebody beside you: distance in depth counts for less.
const ROOM = 3.2, apart = (x, z, o) => Math.hypot(x - o.x, (z - o.z) * .7);
function stroll(a, env, others, r) {
  let bx = a.x, bz = a.z, best = -1e9;
  for (let i = 0; i < 7; i++) {
    const x = (r() * 2 - 1) * env.halfW, z = env.far + r() * (env.near - env.far); let room = ROOM;
    for (const o of others) if (o !== a) { room = Math.min(room, apart(x, z, o)); if (o.mind?.state === 'walk') room = Math.min(room, Math.hypot(x - o.mind.tx, (z - o.mind.tz) * .7)); }
    const score = room - Math.hypot(x - a.x, z - a.z) * .16; if (score > best) { best = score; bx = x; bz = z; }
  }
  a.mind.tx = bx; a.mind.tz = bz;
}

// a: { x, z, yaw, g, mind, held, r }. env: { night, halfW, near, far }. others: same shape. seeds: [{x, z, down}]. pointer: {x, z, fast} | null.
export function think(a, dt, env, others, seeds, pointer, obstacles, r = Math.random) {
  const m = a.mind, g = a.g; let want = 0, mood = 'calm', dx = 0, dz = 0; m.scare = Math.max(0, m.scare - dt); m.wake = Math.max(0, m.wake - dt);
  if (m.state === 'court') { const o = m.mate, d = Math.hypot(o.x - a.x, o.z - a.z); mood = 'love'; if (d > (a.r + o.r) * .92) { dx = o.x - a.x; dz = o.z - a.z; want = .7; } else { a.yaw += wrap(Math.atan2(o.x - a.x, o.z - a.z) * .55 - a.yaw) * Math.min(1, dt * 5); } }
  else if (m.scare > 0) { mood = 'scared'; dx = a.x - m.tx; dz = a.z - m.tz; want = 1; }
  else {
    if (pointer?.fast && g.nerve > .5) { const d = Math.hypot(pointer.x - a.x, pointer.z - a.z); if (d < 1 + g.nerve * 1.6) { m.scare = .7 + g.nerve; m.tx = pointer.x; m.tz = pointer.z; m.state = 'idle'; m.left = 1; m.startled = true; } }
    let best = null, bd = 1e9; for (const s of seeds) if (s.down && !s.gone) { const d = Math.hypot(s.x - a.x, s.z - a.z); if (d < bd) { bd = d; best = s; } }
    if (best) { mood = 'hungry'; m.wake = 4; if (bd < a.r * .75) { m.eat = best; } else { dx = best.x - a.x; dz = best.z - a.z; want = .85; } }
    else if (nap(g, env.night) && !m.wake) { mood = 'asleep'; m.state = 'idle'; m.left = 1; }
    else {
      m.left -= dt;
      if (m.state === 'walk') { dx = m.tx - a.x; dz = m.tz - a.z; want = .38 + g.stiffness * .25; if (Math.hypot(dx, dz) < .5 || m.left < 0) { m.state = 'idle'; m.left = 3 + r() * 6; want = 0; } }
      else if (m.left < 0) { m.state = 'walk'; m.left = 9; stroll(a, env, others, r); }
      if (pointer && !pointer.fast && g.nerve < .6 && Math.hypot(pointer.x - a.x, pointer.z - a.z) < 3.2) mood = 'curious';
    }
  }
  // keep apart, and keep to the meadow
  let px = 0, pz = 0; for (const o of others) if (o !== a && !o.held && o !== m.mate) { const ex = a.x - o.x, ez = a.z - o.z, d = Math.hypot(ex, ez) || .01, min = (a.r + o.r) * (mood === 'hungry' ? .95 : 1.1); if (m.state === 'idle' && mood === 'calm' && apart(a.x, a.z, o) < min * 1.2) m.left -= dt * .7; if (d < min) { const f = (min - d) / min / d; px += ex * f; pz += ez * f; } }
  for (const o of obstacles) { const ex = a.x - o.x, ez = a.z - o.z, d = Math.hypot(ex, ez) || .01, min = a.r + o.r; if (d < min) { px += ex / d * (min - d) * 2; pz += ez / d * (min - d) * 2; } }
  const L = Math.hypot(dx, dz); if (L > .01 && want) { const to = Math.atan2(dx, dz), d = wrap(to - a.yaw), rate = m.scare > 0 ? 7 : 3.2; a.yaw += Math.max(-rate * dt, Math.min(rate * dt, d)); m.turn = Math.max(-1, Math.min(1, d * 1.5)); if (Math.abs(d) > 1.2) want *= .35; }
  else { m.turn *= Math.exp(-dt * 6); if (mood !== 'love' && mood !== 'asleep') { const home = Math.max(-.6, Math.min(.6, wrap(a.yaw))); a.yaw += wrap(home - a.yaw) * Math.min(1, dt * 2.4); } } // resting animals drift round to face us
  m.speed += (want - m.speed) * Math.min(1, dt * 5);
  const v = m.speed * TOP * (a.stride ?? 1), sx = Math.sin(a.yaw) * v + px * 3.5, sz = Math.cos(a.yaw) * v + pz * 3.5;
  a.x = Math.max(-env.halfW, Math.min(env.halfW, a.x + sx * dt)); a.z = Math.max(env.far, Math.min(env.near, a.z + sz * dt));
  if (![a.x, a.z, a.yaw].every(Number.isFinite)) { a.x = a.z = a.yaw = 0; }
  return mood;
}
