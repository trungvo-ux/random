// The whole match with the picture off. Fixed 1/64 s steps, one seed, same result every time.
//
// match.step(dt, cmd)      any dt; runs whole ticks and keeps the rest in match.alpha (0..1). Presses between ticks are never lost.
// match.state              see ARCHITECTURE. Extras: S.spec (who a dead human watches, or null), S.sudden, S.sides, S.meDeadT, S.smokes[].len, S.fires[].len
// match.world.sight()      walls AND smoke: what eyes see (bots and player share it). match.world.clear() is walls only: use it for sound.
// Field notes: P.eyeY = eye height ABOVE THE FEET (smoothed on steps). P.fireT = seconds until the thing in hand can fire again (0 = ready), P.since = seconds since the last shot, swing or throw. reload/draw/act/pin.t = seconds elapsed.
//   P.punch = {yaw right+, pitch up+} degrees: camera yaw = yaw - punch.yaw * PI/180, pitch = pitch + punch.pitch * PI/180. P.recoil = the full angles bullets take now, same signs.
//   P.tag = speed multiplier (1 = not slowed). P.blind.k = white 0..1 now, full/fade = seconds left. smokes[].t, fires[].t, holes[].t (0..1), cleared[].t = age.
//   A dropped bomb lives only in S.bomb, never in S.drops. S.clock while planted = seconds to the blast.
// cmd extras: slot may also be 'last' (the previous thing in hand). mode of a throw: fire = full, fire + alt = medium, alt = under; it leaves when both are released.
import { ITEMS, NADES, NADE_MAX, priceOf, forSide, patternAt, armourSplit } from './items.js';
import { createWorld, STAND } from './world.js';
import { DT, FALL_SAFE, FALL_DEAD, movePlayer, crowd, heightOf } from './move.js';
import { coneOf, fireGun, swing } from './combat.js';
import { stepNades, stepBall, throwFrom, predictThrow, smokeDensity, stepBlind } from './nades.js';
import { createNav } from './nav.js';
import { createBots as defaultBots } from './bots.js';
export { predictThrow, DT };

export const RULES = { target: 6, half: 5, freeze: 8, buyLate: 12, live: 80, bomb: 35, over: 4, halfTime: 5, plant: 3, defuse: 8, defuseKit: 4, startMoney: 800, maxMoney: 10000, suddenMoney: 5000,
  winElim: 3250, winBomb: 3500, loss: [1400, 1900, 2400, 2900, 3400], plantBonus: 300, defuseBonus: 300, lostPlanted: 600, defKill: 50, bombDmg: 500, bombSigma: 7.8 };
const NAMES = ['Tamsin', 'Oduya', 'Brisk', 'Calloway', 'Ferro', 'Ilse', 'Marrow', 'Quill', 'Sable', 'Vance', 'Corin', 'Hale', 'Nadir', 'Petra', 'Rook'];
const IDLE = Object.freeze({ moveX: 0, moveZ: 0 }), TAPS = ['fire', 'alt', 'jump', 'reload', 'use', 'drop', 'inspect'];
export function mulberry(a) { a >>>= 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const num = v => Number.isFinite(v) ? v : 0, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const beepEvery = left => Math.max(.12, .95 * Math.pow(Math.max(0, left) / RULES.bomb, .75));

export function createMatch(layout, opts = {}) {
  const { seed = 1, difficulty = 'normal', side = 'atk', name = 'You' } = opts, rules = { ...RULES, ...(opts.rules || {}) }, rnd = mulberry(seed * 2654435761), brnd = mulberry(seed * 40503 + 77), other = side === 'atk' ? 'def' : 'atk';
  const world = opts.world || createWorld(layout); let ids = 0, acc = 0, queue = [], fresh = [], latch = null, bots = null, stepping = false; const nextId = () => ++ids;
  const pool = NAMES.slice(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(brnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const S = { t: 0, phase: 'freeze', clock: rules.freeze, round: 1, target: rules.target, sudden: false, teams: [{ id: 0, side, name: '', score: 0, losses: 1 }, { id: 1, side: other, name: '', score: 0, losses: 1 }],
    players: [], me: 0, human: 0, spec: null, meDeadT: 0, bomb: null, nades: [], smokes: [], fires: [], drops: [], spotted: new Map(), lastRound: null, history: [], canTakeOver: false };
  const title = () => { for (const t of S.teams) t.name = t.side === 'atk' ? 'Jackals' : 'Wardens'; }; title();
  for (let i = 0; i < 10; i++) { const team = i < 5 ? 0 : 1; S.players.push({ id: i, name: i ? pool[i - 1] : name, team, side: S.teams[team].side, human: i === 0, alive: true, hp: 100, armour: 0, helmet: false, kit: false, money: rules.startMoney, look: i % 5,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, crouch: 0, grounded: true, walking: false, speed: 0, stepD: 0, eyeY: 1.63, h: STAND, floorMat: 'dirt', slot: 'secondary', weapon: 'wren', inv: { primary: null, secondary: null, nades: { he: 0, flash: 0, smoke: 0, fire: 0 }, bomb: false }, ammo: {},
    fireT: 0, since: 99, reload: null, draw: null, scope: 0, scopeT: 0, idx: 0, punch: { yaw: 0, pitch: 0 }, recoil: { yaw: 0, pitch: 0 }, cone: 0, pin: null, act: null, blind: { full: 0, fade: 0, k: 0, len: 0, peak: 0 }, tag: 1, lastHit: null, stats: { k: 0, d: 0, a: 0, hs: 0, dmg: 0, mvp: 0 }, roundDmg: {}, bot: i ? { goal: '', say: '' } : null,
    pen: 0, landPen: 0, landSlow: 0, tagRate: 2, kick: 0, pv: { yaw: 0, pitch: 0 }, cool: {}, shots: 0, smooth: 0, duckT: -9, duckRate: 1, wantCrouch: 0, jumpT: -9, jumpHeld: false, peak: 0, burnT: 0, burnA: 0, burnTick: 0, flashBy: null, throwT: 0, last: 'knife', held: { fire: false, alt: false, use: false, reload: false, drop: false, slot: null, nade: null }, rk: 0, rhs: 0, clutch: 0, deadT: 0, rescope: 0, prev: {} }); }
  const P = S.players, emit = e => { queue.push(e); fresh.push(e); if (queue.length > 6000) queue.splice(0, 2000); };
  const at = (type, p, o) => emit({ type, id: p.id, x: p.x, y: p.y, z: p.z, ...o });
  const alive = s => { let n = 0; for (const p of P) if (p.alive && p.side === s) n++; return n; };
  const pay = (p, n) => { p.money = clamp(p.money + n, 0, rules.maxMoney); };

  // ---- things in hand
  const itemIn = (p, slot) => slot === 'primary' ? p.inv.primary : slot === 'secondary' ? p.inv.secondary : slot === 'knife' ? 'knife' : slot === 'bomb' ? (p.inv.bomb ? 'bomb' : null) : null;
  const best = p => p.inv.primary ? 'primary' : p.inv.secondary ? 'secondary' : 'knife';
  function hold(p, slot, item, quiet) {
    if (!item) return false; if (p.weapon === item && p.slot === slot && !quiet) return false; if (!quiet && p.slot !== slot && p.slot !== 'nade' && p.slot !== 'none') p.last = p.slot;
    p.slot = slot; p.weapon = item; p.reload = null; p.pin = null; p.rescope = 0; if (p.scope) { p.scope = 0; at('scope', p, { level: 0 }); } p.scopeT = 0; p.idx = 0; p.kick = 0; p.pen = 0; p.throwT = 0;
    p.draw = quiet ? null : { t: 0, len: ITEMS[item].draw }; if (!quiet) at('draw', p, { item }); return true;
  }
  const load = (p, id) => { const it = ITEMS[id]; if (it.kind === 'gun') p.ammo[id] = { mag: it.mag, res: it.res }; };
  function toss(p, item, speed = 4.2) {
    if (item === 'bomb') { if (!p.inv.bomb) return; p.inv.bomb = false; const f = throwFrom(world, { x: p.x, y: p.y + p.eyeY * .75, z: p.z }, p.yaw, 0, 1, null); Object.assign(S.bomb, { state: 'dropped', carrier: null, x: f.x, y: f.y, z: f.z, vx: Math.sin(p.yaw) * speed + p.vx * .6, vy: 1.4, vz: Math.cos(p.yaw) * speed + p.vz * .6, rest: false, no: p.id, noT: S.t + 1 }); at('drop', p, { item }); return; }
    const am = p.ammo[item], f = throwFrom(world, { x: p.x, y: p.y + p.eyeY * .75, z: p.z }, p.yaw, 0, 1, null); delete p.ammo[item];
    const d = { id: nextId(), item, x: f.x, y: f.y, z: f.z, yaw: p.yaw + 1.2, vx: Math.sin(p.yaw) * speed + p.vx * .6, vy: 1.4, vz: Math.cos(p.yaw) * speed + p.vz * .6, rest: false, mag: am ? am.mag : 0, res: am ? am.res : 0, no: p.id, noT: S.t + 1 };
    S.drops.push(d); if (S.drops.length > 28) S.drops.shift(); at('drop', p, { item, drop: d.id });
  }
  function dropSlot(p, slot, speed) { const it = p.inv[slot]; if (!it) return; p.inv[slot] = null; toss(p, it, speed); }
  function give(p, id, am, show) { const it = ITEMS[id]; if (p.inv[it.slot]) dropSlot(p, it.slot); p.inv[it.slot] = id; if (am) p.ammo[id] = am; else load(p, id); if (show) { p.slot = p.slot === it.slot ? 'none' : p.slot; hold(p, it.slot, id); } }

  // ---- shop
  function canBuy(p, id) {
    if (typeof p === 'number') p = P[p]; const it = ITEMS[id], no = why => ({ ok: false, why, price: it ? priceOf(id, p.side, p) : 0 }); if (!it || !p) return { ok: false, why: 'unknown', price: 0 }; if (it.kind === 'knife' || it.kind === 'bomb') return no('unknown');
    if (!p.alive) return no('dead'); if (!(S.phase === 'freeze' || (S.phase === 'live' && rules.live - S.clock <= rules.buyLate))) return no('time'); if (!world.inBuy(p.side, p)) return no('zone'); if (!forSide(id, p.side)) return no('side');
    if (it.kind === 'gun' && p.inv[it.slot] === id) return no('have'); if (id === 'armour' && p.armour >= 100) return no('have'); if (id === 'helmet' && p.helmet && p.armour >= 100) return no('have'); if (id === 'kit' && p.kit) return no('have');
    if (it.kind === 'nade') { const n = p.inv.nades; if (n[id] >= it.max || n.he + n.flash + n.smoke + n.fire >= NADE_MAX) return no('full'); }
    const price = priceOf(id, p.side, p); return p.money < price ? no('money') : { ok: true, why: '', price };
  }
  function buy(pid, id) {
    const p = P[pid], c = canBuy(p, id); if (!c.ok) { if (p) at('denied', p, { item: id, why: c.why }); return c; } p.money -= c.price; const it = ITEMS[id];
    if (it.kind === 'gun') give(p, id, null, true); else if (it.kind === 'nade') p.inv.nades[id]++; else if (id === 'kit') p.kit = true; else { p.armour = 100; if (id === 'helmet') p.helmet = true; }
    at('bought', p, { item: id, price: c.price }); return c;
  }

  // ---- hurt and die. list = [{part, raw}] (pellets), ap = share kept through armour
  function hurt(v, by, item, list, ap, h) {
    if (!v.alive || S.phase === 'freeze' || S.phase === 'half' || S.phase === 'match') return; let dmg = 0, part = 'leg', arm = false; const rank = { head: 3, chest: 2, stomach: 1, leg: 0 };
    for (const l of list) { let d = l.raw; if (!h.plain) { const s = armourSplit(d, ap, l.part, v.armour, v.helmet); d = s.hp; if (s.loss > 0) { arm = true; v.armour = Math.max(0, v.armour - s.loss); } } dmg += Math.floor(d); if (rank[l.part] > rank[part]) part = l.part; }
    if (dmg <= 0) return; const real = Math.min(v.hp, dmg), a = by || v, foe = by && by.side !== v.side; const hadHelmet = v.helmet && v.armour > 0; v.hp -= real; if (v.armour <= 0) { v.armour = 0; v.helmet = false; }
    if (by && by !== v) { v.lastHit = { from: by.id, t: S.t, yaw: Math.atan2(by.x - v.x, by.z - v.z) }; const g = by.roundDmg[v.id] ||= { given: 0, taken: 0, hits: 0 }, q = v.roundDmg[by.id] ||= { given: 0, taken: 0, hits: 0 }; g.given += real; g.hits++; q.taken += real; if (foe) by.stats.dmg += real; }
    if (item !== 'fire' && item !== 'fall') { const k = ITEMS[item] && ITEMS[item].tag || .65; if (k < v.tag) { const was = v.tag; v.tag = Math.max(.4, k); v.tagRate = (1 - v.tag) / .5; if (v.grounded) { v.vx *= v.tag / was; v.vz *= v.tag / was; } } }
    emit({ type: 'hurt', id: v.id, by: a.id, item, part, dmg: real, raw: dmg, armoured: arm, helmet: part === 'head' && hadHelmet, hp: v.hp, x: h.x, y: h.y, z: h.z, dx: h.dx, dy: h.dy, dz: h.dz, wall: !!h.wall }); if (v.hp <= 0) die(v, by, item, part, h);
  }
  function die(v, by, item, part, h) {
    v.hp = 0; v.alive = false; v.deadT = S.t; v.stats.d++; v.act = v.reload = v.draw = v.pin = null; v.scope = 0; v.blind.full = v.blind.fade = v.blind.k = 0; v.burnA = 0; const foe = by && by.side !== v.side, scored = S.phase !== 'over'; let assist = null;
    if (foe) { by.stats.k++; if (part === 'head') by.stats.hs++; by.rk++; if (part === 'head') by.rhs++; if (scored) { pay(by, ITEMS[item] ? ITEMS[item].reward : 300); if (by.side === 'def') for (const q of P) if (q.side === 'def') pay(q, rules.defKill); } }
    let most = 40; for (const k in v.roundDmg) { const q = P[k]; if (q !== by && q.side !== v.side && v.roundDmg[k].taken > most) { most = v.roundDmg[k].taken; assist = q.id; } } let flashed = false; if (assist === null && foe && v.flashBy && v.flashBy.t > S.t && v.flashBy.id !== by.id && P[v.flashBy.id].side === by.side) { assist = v.flashBy.id; flashed = true; } if (assist !== null) P[assist].stats.a++;
    if (v.inv.primary) dropSlot(v, 'primary', 1.6); else if (v.inv.secondary) dropSlot(v, 'secondary', 1.6); if (v.inv.bomb) toss(v, 'bomb', 1.2); if (v.kit) { v.kit = false; toss(v, 'kit', .8); }
    emit({ type: 'kill', id: v.id, by: by && by !== v ? by.id : null, assist, flashAssist: flashed, item, head: part === 'head', wall: !!h.wall, smoke: !!h.smoke, blind: !!(by && by !== v && by.blind.k > .5), noscope: item === 'longcase' && !h.scoped, back: !!h.back, dist: by ? Math.hypot(by.x - v.x, by.z - v.z) : 0, x: v.x, y: v.y, z: v.z, dx: h.dx || 0, dy: h.dy || 0, dz: h.dz || 0 });
    for (const s of ['atk', 'def']) if (alive(s) === 1) { const q = P.find(o => o.alive && o.side === s), n = alive(s === 'atk' ? 'def' : 'atk'); if (!q.clutch && n) q.clutch = n; }
    if (v.id === S.me) S.meDeadT = S.t;
  }
  const g = { S, world, emit, rnd, hurt, nextId };
  world.smoke = (ax, ay, az, bx, by, bz) => S.smokes.length ? smokeDensity(S.smokes, ax, ay, az, bx, by, bz) : 0;

  // ---- one player, one tick
  const topSpeed = p => { const it = ITEMS[p.weapon]; return p.scope && it.speedScoped ? it.speedScoped : it.speed; };
  function think(p, cmd, dt) {
    const pr = p.prev; pr.x = p.x; pr.y = p.y; pr.z = p.z; pr.eyeY = p.eyeY; pr.yaw = p.yaw; pr.pitch = p.pitch; pr.crouch = p.crouch; pr.punchYaw = p.punch.yaw; pr.punchPitch = p.punch.pitch;
    if (!p.alive) return; if (Number.isFinite(cmd.yaw)) p.yaw = cmd.yaw; if (Number.isFinite(cmd.pitch)) p.pitch = clamp(cmd.pitch, -1.553, 1.553);
    const H = p.held, frozen = S.phase === 'freeze' || S.phase === 'half' || S.phase === 'match', press = k => !!cmd[k] && !H[k], fire = !!cmd.fire, alt = !!cmd.alt, firePress = press('fire'), altPress = press('alt'); let it = ITEMS[p.weapon];
    p.since += dt; for (const k in p.cool) if (p.cool[k] > -1) p.cool[k] -= dt; if (p.scope) p.scopeT += dt; stepBlind(p.blind, dt);
    // choose what to hold
    if (!p.act) {
      if (cmd.nade && cmd.nade !== H.nade && p.inv.nades[cmd.nade] > 0) hold(p, 'nade', cmd.nade);
      else if (cmd.slot && cmd.slot !== H.slot) { let s = cmd.slot === 'last' ? p.last : cmd.slot; if (s === 'nade') { const have = NADES.filter(k => p.inv.nades[k] > 0); if (have.length) hold(p, 'nade', have[p.slot === 'nade' ? (have.indexOf(p.weapon) + 1) % have.length : 0]); } else hold(p, s, itemIn(p, s)); }
      if (press('drop')) { if (p.slot === 'bomb') { toss(p, 'bomb'); hold(p, best(p), itemIn(p, best(p))); } else if (p.slot === 'primary' || p.slot === 'secondary') { dropSlot(p, p.slot, 5); p.slot = 'none'; hold(p, best(p), itemIn(p, best(p))); } }
    }
    it = ITEMS[p.weapon]; if (p.draw && (p.draw.t += dt) >= p.draw.len) p.draw = null;
    // plant, defuse, swap guns
    const usePress = press('use'); let locked = frozen;
    if (!frozen) act(p, cmd, usePress, dt); if (p.act) locked = true;
    // legs
    const fell = movePlayer(world, p, p.act ? { ...cmd, crouch: true } : cmd, topSpeed(p), dt, locked, emit, S.t); if (fell && it.kind === 'gun') p.landPen = Math.max(p.landPen, it.land * fell);
    if (p.landV > FALL_SAFE) hurt(p, null, 'fall', [{ part: 'leg', raw: (p.landV - FALL_SAFE) / (FALL_DEAD - FALL_SAFE) * 100 }], 1, { x: p.x, y: p.y, z: p.z, dx: 0, dy: -1, dz: 0, plain: true }); if (!p.alive) return;
    if (p.y < world.bounds.min[1] - 6) { die(p, null, 'fall', 'leg', { dx: 0, dy: -1, dz: 0 }); return; }
    // hands
    if (it.kind === 'gun') gun(p, it, cmd, fire, firePress, altPress, frozen, dt);
    else if (it.kind === 'knife') { if (!frozen && !p.draw && !p.act && !((p.cool.knife || 0) > 0)) { if (fire) swing(g, p, false); else if (alt) swing(g, p, true); } }
    else if (it.kind === 'nade') nade(p, it, fire, alt, frozen, dt);
    if (it.kind !== 'gun') { p.pen = p.landPen = 0; p.idx = 0; p.kick = 0; }
    // where the gun has climbed to; the camera follows 45% of it on a critically damped spring
    const pat = patternAt(it, p.idx); p.recoil.yaw = pat[0]; p.recoil.pitch = pat[1]; p.kick = p.kick < .002 ? 0 : p.kick * Math.pow(10, -dt / .3); const w = 30, ty = pat[0] * .45, tp = pat[1] * .45 + p.kick, e = Math.exp(-w * dt);
    for (const [k, to] of [['yaw', ty], ['pitch', tp]]) { const d = p.punch[k] - to, v = (p.pv[k] + w * d) * dt; p.pv[k] = (p.pv[k] - w * v) * e; p.punch[k] = to + (d + v) * e; }
    p.cone = coneOf(p); p.fireT = Math.max(0, p.cool[p.weapon] || 0); for (const k of TAPS) if (k in H) H[k] = !!cmd[k]; H.slot = cmd.slot || null; H.nade = cmd.nade || null;
  }
  function gun(p, it, cmd, fire, firePress, altPress, frozen, dt) {
    const rec = it.recS + (it.recC - it.recS) * p.crouch; p.pen *= Math.pow(10, -dt / rec); if (p.pen < .01) p.pen = 0; p.landPen *= Math.pow(10, -dt / .35); if (p.landPen < .01) p.landPen = 0; if (p.idx > 0 && p.since > it.interval * 1.2) p.idx = Math.max(0, p.idx - 65 * dt);
    const am = p.ammo[it.id] || (p.ammo[it.id] = { mag: 0, res: 0 }), cool = p.cool[it.id] || 0;
    if (p.reload) { const r = p.reload; r.t += dt;
      if (it.shells) { if (firePress && am.mag > 0) { p.reload = null; } else if (r.t >= r.len) { am.mag++; am.res--; at('reload', p, { item: it.id, stage: 'shell' }); if (am.mag < it.mag && am.res > 0) { r.t -= r.len; r.len = it.reload; } else { p.reload = null; at('reload', p, { item: it.id, stage: 'rack' }); p.cool[it.id] = Math.max(cool, .3); } } }
      else { if (r.n === 0 && r.t >= r.len * .24) { r.n = 1; at('reload', p, { item: it.id, stage: 'out' }); } if (r.n === 1 && r.t >= r.len * .62) { r.n = 2; at('reload', p, { item: it.id, stage: 'in' }); } if (!r.done && r.t >= r.len * .78) { r.done = true; const n = Math.min(it.mag - am.mag, am.res); r.empty = am.mag === 0; am.mag += n; am.res -= n; if (r.empty) at('reload', p, { item: it.id, stage: 'rack' }); } if (r.t >= r.len) p.reload = null; } }
    const canReload = !p.reload && !p.draw && !p.act && am.mag < it.mag && am.res > 0;
    if (canReload && cool <= 0 && (cmd.reload && !p.held.reload || am.mag === 0)) { p.reload = { t: 0, len: it.shells ? it.reload + .15 : it.reload, n: 0, done: false }; p.rescope = 0; if (p.scope) { p.scope = 0; at('scope', p, { level: 0 }); } at('reload', p, { item: it.id, stage: 'start' }); }
    if (p.rescope && cool <= .3) { p.scope = p.rescope; p.rescope = 0; p.scopeT = 0; at('scope', p, { level: p.scope, auto: true }); }
    if (it.scopes && altPress && !p.draw && !p.reload && !p.act) { if (p.rescope) p.rescope = 0; else { p.scope = (p.scope + 1) % (it.scopes + 1); if (p.scope < 2) p.scopeT = 0; at('scope', p, { level: p.scope }); } }
    if (frozen || p.draw || p.reload || p.act) return; if (firePress && am.mag <= 0) { at('dry', p, { item: it.id }); return; } if (am.mag > 0 && cool <= 0 && (it.auto ? fire : firePress || (fire && p.buffer))) { p.buffer = false; fireGun(g, p); } else if (firePress && cool > 0 && cool < .12) p.buffer = true; else if (!fire) p.buffer = false;
  }
  function nade(p, it, fire, alt, frozen, dt) {
    if (p.throwT > 0) { p.throwT -= dt; if (p.throwT <= 0) { p.throwT = 0; const s = best(p); p.slot = 'none'; hold(p, s, itemIn(p, s)); } return; }
    if (frozen || p.draw || p.act) { p.pin = null; return; } if (fire) p.nf = S.t; if (alt) p.na = S.t;
    if (!p.pin) { if (fire || alt) { p.pin = { kind: it.id, t: 0, mode: 'full' }; p.nf = fire ? S.t : -9; p.na = alt ? S.t : -9; at('pin', p, { kind: it.id }); } return; }
    p.pin.t += dt; const f = S.t - p.nf < .12, a = S.t - p.na < .12; if (f || a) p.pin.mode = f && a ? 'medium' : a ? 'under' : 'full'; if (fire || alt || p.pin.t < .5) return;
    const b = throwFrom(world, { x: p.x, y: p.y + p.eyeY, z: p.z }, p.yaw, p.pitch, p.pin.mode, p), n = { id: nextId(), kind: it.id, ...b, px: b.x, py: b.y, pz: b.z, t: 0, lastB: -1, owner: p.id }; S.nades.push(n); p.inv.nades[it.id]--; at('throw', p, { kind: it.id, nade: n.id, mode: p.pin.mode, x: n.x, y: n.y, z: n.z }); p.pin = null; p.throwT = .6; p.since = 0;
  }
  const facing = (p, x, y, z) => { const dx = x - p.x, dy = y - p.y - p.eyeY, dz = z - p.z, l = Math.hypot(dx, dy, dz) || 1, c = Math.cos(p.pitch); return (Math.sin(p.yaw) * c * dx + Math.sin(p.pitch) * dy + Math.cos(p.yaw) * c * dz) / l; };
  function act(p, cmd, usePress, dt) {
    const b = S.bomb, a = p.act, hold1 = cmd.use || (p.slot === 'bomb' && cmd.fire);
    if (a) { let stop = S.phase !== (a.kind === 'plant' ? 'live' : 'planted') || !hold1 || !p.grounded; if (a.kind === 'defuse') { if (b.state !== 'planted' || Math.hypot(b.x - p.x, b.z - p.z) > 1.6) stop = true; const dy = Math.atan2(Math.sin(p.yaw - a.yaw), Math.cos(p.yaw - a.yaw)); if (Math.hypot(dy * Math.cos(p.pitch), p.pitch - a.pitch) > .55) stop = true; } else if (world.siteAt(p) === null) stop = true;
      if (stop) { p.act = null; if (a.kind === 'defuse') b.defuser = null; at(a.kind === 'plant' ? 'plantStop' : 'defuseStop', p); return; } a.t += dt; if (a.t < a.len - 1e-9) return; p.act = null;
      if (a.kind === 'plant') { const s = Math.sin(p.yaw), c = Math.cos(p.yaw), o = world.clear(p.x, p.y + .3, p.z, p.x + s * .45, p.y + .3, p.z + c * .45) ? .4 : 0, f = world.floorAt(p.x + s * o, p.z + c * o, p.y + .2, .1); p.inv.bomb = false; Object.assign(b, { state: 'planted', carrier: null, planter: p.id, site: world.siteAt(p), x: p.x + s * o, y: f && p.y - f.y < .6 ? f.y : p.y, z: p.z + c * o, left: rules.bomb, yaw: p.yaw, beep: 0 }); if (p.y - b.y > .05) b.y = p.y; pay(p, rules.plantBonus); const w = best(p); p.slot = 'none'; hold(p, w, itemIn(p, w)); setPhase('planted', rules.bomb); emit({ type: 'planted', id: p.id, site: b.site, x: b.x, y: b.y, z: b.z }); }
      else { b.state = 'defused'; b.defuser = p.id; b.defusedLeft = b.left; pay(p, rules.defuseBonus); emit({ type: 'defused', id: p.id, left: b.left, x: b.x, y: b.y, z: b.z }); } return; }
    if (!hold1 || !p.grounded) return;
    if (p.inv.bomb && S.phase === 'live' && world.siteAt(p)) { if (p.slot !== 'bomb') hold(p, 'bomb', 'bomb'); p.act = { kind: 'plant', t: 0, len: rules.plant }; p.vx = p.vz = 0; at('plantStart', p, { site: world.siteAt(p) }); return; }
    if (cmd.use && p.side === 'def' && S.phase === 'planted' && b.state === 'planted' && b.defuser === null) { const d = Math.hypot(b.x - p.x, b.z - p.z); if (d < 1.4 && Math.abs(b.y - p.y) < 1.3 && (d < .5 || facing(p, b.x, b.y, b.z) > .5) && (d < .5 || world.clear(p.x, p.y + p.eyeY, p.z, b.x, b.y + .15, b.z))) { p.act = { kind: 'defuse', t: 0, len: p.kit ? rules.defuseKit : rules.defuse, yaw: p.yaw, pitch: p.pitch }; b.defuser = p.id; p.vx = p.vz = 0; p.reload = null; p.pin = null; at('defuseStart', p, { kit: p.kit }); return; } }
    if (usePress) { let bd = 2.2, bestD = null; for (const d of S.drops) { if (ITEMS[d.item].kind !== 'gun') continue; const l = Math.hypot(d.x - p.x, d.z - p.z); if (l > 1.9 || Math.abs(d.y - p.y) > 1.4 || (d.no === p.id && d.noT > S.t)) continue; const q = l * (1.6 - facing(p, d.x, d.y, d.z)); if (q < bd) { bd = q; bestD = d; } } if (bestD) take(p, bestD, true); }
  }
  function take(p, d, show) { S.drops.splice(S.drops.indexOf(d), 1); if (d.item === 'kit') p.kit = true; else give(p, d.item, { mag: d.mag, res: d.res }, show || p.slot === 'knife'); at('pickup', p, { item: d.item, drop: d.id }); }
  function stepDrops(dt) {
    const b = S.bomb; const fall = d => { if (!d.rest) { if (d.vx || d.vy || d.vz || d.no !== undefined) stepBall(world, d, dt, 16, { clips: true }); if (d.y < world.bounds.min[1] - 3) { const s = layout.spawns.atk[0]; d.x = s.x; d.y = s.y + .1; d.z = s.z; d.vx = d.vy = d.vz = 0; d.rest = true; } } };
    for (const d of S.drops) fall(d);
    if (b.state === 'dropped') { fall(b); for (const p of P) if (p.alive && p.side === 'atk' && !(b.no === p.id && b.noT > S.t) && Math.hypot(b.x - p.x, b.z - p.z) < 1 && Math.abs(b.y - p.y) < 1.5) { p.inv.bomb = true; Object.assign(b, { state: 'carried', carrier: p.id, vx: 0, vy: 0, vz: 0 }); at('pickup', p, { item: 'bomb' }); break; } }
    if (b.state === 'carried') { const p = P[b.carrier]; b.x = p.x; b.y = p.y; b.z = p.z; }
    if (S.phase === 'freeze') return; for (const p of P) { if (!p.alive || p.act) continue; for (let i = S.drops.length - 1; i >= 0; i--) { const d = S.drops[i], it = ITEMS[d.item]; if ((d.no === p.id && d.noT > S.t) || Math.abs(d.x - p.x) > .9 || Math.abs(d.z - p.z) > .9 || Math.abs(d.y - p.y) > 1.3) continue; if (d.item === 'kit' ? p.side === 'def' && !p.kit : !p.inv[it.slot]) { take(p, d, false); break; } } }
  }

  // ---- rounds
  function setPhase(ph, clock) { S.phase = ph; S.clock = clock; emit({ type: 'phase', phase: ph, clock }); }
  function kitOut(p) { p.inv = { primary: null, secondary: p.side === 'atk' ? 'wren' : 'magpie', nades: { he: 0, flash: 0, smoke: 0, fire: 0 }, bomb: false }; p.ammo = {}; p.armour = 0; p.helmet = false; p.kit = false; }
  function spawnRound(reset) {
    S.nades.length = S.smokes.length = S.fires.length = S.drops.length = 0; S.spotted.clear(); S.spec = null; S.me = S.human; S.canTakeOver = false; tookOver = false; const slots = { atk: [0, 1, 2, 3, 4], def: [0, 1, 2, 3, 4] }; for (const s of ['atk', 'def']) for (let i = 4; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [slots[s][i], slots[s][j]] = [slots[s][j], slots[s][i]]; }
    for (const p of P) { p.side = S.teams[p.team].side; p.human = p.id === S.human; if (reset || !p.alive || !p.inv.secondary && !p.inv.primary) kitOut(p); p.inv.bomb = false; if (reset) p.money = rules.startMoney; for (const k of ['primary', 'secondary']) if (p.inv[k]) load(p, p.inv[k]);
      const list = layout.spawns[p.side], s = list[slots[p.side].pop() % list.length]; Object.assign(p, { alive: true, hp: 100, x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0, yaw: s.yaw, pitch: 0, crouch: 0, h: STAND, eyeY: 1.63, grounded: true, speed: 0, stepD: 0, fireT: 0, since: 99, act: null, pin: null, tag: 1, landPen: 0, landSlow: 0, pen: 0, idx: 0, kick: 0, cool: {}, smooth: 0, lastHit: null, roundDmg: {}, rk: 0, rhs: 0, clutch: 0, burnT: 0, burnA: 0, flashBy: null, peak: s.y, jumpT: -9, throwT: 0, last: 'knife', rescope: 0, buffer: false, floorMat: 'dirt' }); p.punch.yaw = p.punch.pitch = p.pv.yaw = p.pv.pitch = 0; Object.assign(p.blind, { full: 0, fade: 0, k: 0, len: 0, peak: 0 });
      const f = world.floorAt(p.x, p.z, p.y, .6); if (f && Math.abs(f.y - p.y) < .6) p.y = f.y; for (let r = 0; !world.fits(p.x, p.y, p.z) && r < 40; r++) { p.x = s.x + Math.cos(r * 2.4) * (.2 + r * .06); p.z = s.z + Math.sin(r * 2.4) * (.2 + r * .06); }
      const w = best(p); hold(p, w, itemIn(p, w), true); p.scope = 0; p.scopeT = 0; Object.assign(p.prev, { x: p.x, y: p.y, z: p.z, eyeY: p.eyeY, yaw: p.yaw, pitch: 0, crouch: 0, punchYaw: 0, punchPitch: 0 }); }
    const c = P.filter(p => p.side === 'atk'), who = c[Math.floor(rnd() * c.length)]; who.inv.bomb = true; S.bomb = Object.assign(S.bomb || {}, { state: 'carried', carrier: who.id, planter: null, x: who.x, y: who.y, z: who.z, vx: 0, vy: 0, vz: 0, site: null, left: rules.bomb, defuser: null, beep: 0, no: undefined, noT: 0, rest: false });
    if (S.sudden) for (const p of P) p.money = rules.suddenMoney; S.skip = 0; setPhase('freeze', rules.freeze); emit({ type: 'roundStart', round: S.round, sudden: S.sudden }); if (bots) bots.roundStart();
  }
  let tookOver = false;
  function endRound(winSide, reason) {
    const w = S.teams.find(t => t.side === winSide), l = S.teams[1 - w.id], b = S.bomb; w.score++; const planted = b.planter !== null, win = reason === 'bomb' || reason === 'defuse' ? rules.winBomb : rules.winElim;
    for (const p of P) if (p.team === w.id) pay(p, win); else if (!(reason === 'time' && p.alive && p.side === 'atk')) pay(p, rules.loss[clamp(l.losses, 0, 4)] + (p.side === 'atk' && planted ? rules.lostPlanted : 0)); l.losses = Math.min(4, l.losses + 1); w.losses = Math.max(0, w.losses - 1);
    const mine = P.filter(p => p.team === w.id), top = mine.slice().sort((a, c) => c.rk - a.rk || c.rhs - a.rhs || a.id - c.id)[0]; let m = top, why = ''; const hero = mine.find(p => p.clutch >= 2 && p.alive);
    if (reason === 'defuse') { m = P[b.defuser]; why = hero === m ? `Defused alone against ${m.clutch}` : `Defused with ${b.defusedLeft.toFixed(1)} seconds left`; } else if (reason === 'bomb') { m = P[b.planter]; why = `Planted the bomb at ${b.site}`; } else if (hero && hero.rk) { m = hero; why = `Won it alone against ${hero.clutch}`; }
    else if (top.rk) why = `${top.rk} ${top.rk === 1 ? 'kill' : 'kills'}${top.rhs ? `, ${top.rhs} to the head` : ''}`; else why = reason === 'time' ? 'Held until time ran out' : 'Last team standing';
    m.stats.mvp++; S.lastRound = { round: S.round, winner: w.id, side: winSide, reason, mvp: m.id, why }; S.history.push(S.lastRound); emit({ type: 'roundEnd', winner: w.id, side: winSide, reason, mvp: m.id, why }); setPhase('over', rules.over);
  }
  function judge() { // in order: blast, defuse, attackers gone with no plant, defenders gone, time
    if (S.phase !== 'live' && S.phase !== 'planted') return; const b = S.bomb; if (b.state === 'exploded') return endRound('atk', 'bomb'); if (b.state === 'defused') return endRound('def', 'defuse'); if (b.state !== 'planted' && !alive('atk')) return endRound('def', 'elim'); if (!alive('def')) return endRound('atk', 'elim'); if (S.phase === 'live' && S.clock <= 0) endRound('def', 'time');
  }
  function afterOver() {
    const [a, b] = S.teams; if (a.score >= rules.target || b.score >= rules.target) { setPhase('match', 0); emit({ type: 'matchEnd', winner: a.score > b.score ? 0 : 1, score: [a.score, b.score] }); return; }
    if (S.round === rules.half) { setPhase('half', rules.halfTime); emit({ type: 'half', score: [a.score, b.score] }); return; } S.round++; if (a.score === rules.target - 1 && b.score === rules.target - 1) S.sudden = true; spawnRound(false);
  }
  function afterHalf() { for (const t of S.teams) { t.side = t.side === 'atk' ? 'def' : 'atk'; t.losses = 1; } title(); S.round++; spawnRound(true); }
  function stepBomb(dt) {
    const b = S.bomb; if (S.phase !== 'planted' || b.state !== 'planted') return; b.left = Math.max(0, b.left - dt); S.clock = b.left; b.beep -= dt; if (b.beep <= 0) { b.beep += beepEvery(b.left); emit({ type: 'beep', left: b.left, x: b.x, y: b.y, z: b.z }); }
    if (b.left > 0) return; b.state = 'exploded'; b.defuser = null; emit({ type: 'exploded', site: b.site, x: b.x, y: b.y, z: b.z });
    for (const p of P) { if (!p.alive) continue; const dx = p.x - b.x, dy = p.y + .9 - b.y, dz = p.z - b.z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) || 1, raw = rules.bombDmg * Math.exp(-d2 / (2 * rules.bombSigma ** 2)); p.act = null; if (raw >= 1) hurt(p, null, 'bomb', [{ part: 'chest', raw }], .5, { x: p.x, y: p.y + 1, z: p.z, dx: dx / d, dy: dy / d, dz: dz / d }); }
  }
  // what the human's side can see right now, for the radar
  let look = 0; const FOV = Math.cos(55 * Math.PI / 180);
  function spot(dt) {
    if ((look -= dt) > 0) return; look = .12; const mySide = P[S.human].side; for (const e of P) { if (e.side === mySide) continue; if (!e.alive) { S.spotted.delete(e.id); continue; }
      for (const p of P) { if (!p.alive || p.side !== mySide || p.blind.k > .6) continue; const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1; if (d > 70 || (Math.sin(p.yaw) * dx + Math.cos(p.yaw) * dz) / d < FOV) continue; const ey = p.y + p.eyeY; if (world.sight(p.x, ey, p.z, e.x, e.y + e.eyeY, e.z) || world.sight(p.x, ey, p.z, e.x, e.y + e.h * .55, e.z)) { S.spotted.set(e.id, { x: e.x, y: e.y, z: e.z, t: S.t }); break; } } }
  }
  function spectate(who) { // +1 / -1 cycles living team mates, or pass an id
    if (P[S.me].alive) return S.spec = null; const c = P.filter(p => p.alive && p.team === P[S.human].team); if (!c.length) return S.spec = null; if (typeof who === 'object' && who) who = who.id; let i = c.findIndex(p => p.id === S.spec); if (who === undefined || who === null) i = i < 0 ? 0 : i; else if (who === 1 || who === -1) i = i < 0 ? 0 : (i + who + c.length) % c.length; return S.spec = c[i].id;
  }
  function takeOver(id) {
    const p = P[id], no = why => ({ ok: false, why }); if (!p) return no('unknown'); if (P[S.me].alive) return no('alive'); if (tookOver) return no('once'); if (!p.alive || p.team !== P[S.human].team) return no('dead'); if (S.phase !== 'live' && S.phase !== 'planted') return no('time');
    tookOver = true; P[S.me].human = false; S.me = id; p.human = true; S.spec = null; S.canTakeOver = false; p.held = { fire: true, alt: true, use: true, reload: true, drop: true, slot: null, nade: null }; latch = null; at('takeover', p, { yaw: p.yaw, pitch: p.pitch }); return { ok: true, why: '', yaw: p.yaw, pitch: p.pitch };
  }

  function tick(cmd) {
    const dt = DT; S.t += dt; stepping = true; const cmds = bots ? bots.think(dt) || [] : [];
    for (let i = 0; i < 10; i++) { const p = P[(i + ids + S.round * 3 + Math.round(S.t * 64)) % 10]; think(p, (p.id === S.me ? cmd : cmds[p.id]) || IDLE, dt); }
    const frozen = S.phase === 'freeze' || S.phase === 'half' || S.phase === 'match'; crowd(world, P, dt, frozen); if (!frozen) { stepNades(g, dt); } stepDrops(dt); stepBomb(dt);
    if (S.phase === 'live') { const was = S.clock; S.clock = Math.max(0, was - dt); for (const n of [30, 10]) if (was > n && S.clock <= n) emit({ type: 'clock', left: n }); }
    judge(); if (S.phase === 'freeze' || S.phase === 'over' || S.phase === 'half') { S.clock -= dt; if (S.clock <= 0) { S.clock = 0; if (S.phase === 'freeze') setPhase('live', rules.live); else if (S.phase === 'over') afterOver(); else afterHalf(); } }
    spot(dt); if (!P[S.me].alive) { if (S.spec === null ? S.t - S.meDeadT > 1.2 : !P[S.spec].alive) spectate(); S.canTakeOver = !tookOver && (S.phase === 'live' || S.phase === 'planted') && P.some(p => p.alive && p.team === P[S.human].team); } else { S.spec = null; S.canTakeOver = false; }
    if (bots) { const l = fresh; fresh = []; for (const e of l) bots.hear(e); } else fresh.length = 0; stepping = false;
  }
  const api = { state: S, world, nav: null, items: ITEMS, rules, alpha: 0, buy, canBuy, takeOver, spectate, setReady() { if (S.phase === 'freeze' && S.clock > .5) { S.skip = S.clock - .5; S.clock = .5; } },
    drain() { const q = queue; queue = []; return q; },
    /** Where the grenade in the human's hand would go: {lands, path, t} or null. */
    preview(id = S.me) { const p = P[id]; return p.alive && p.pin ? predictThrow(world, { x: p.x, y: p.y + p.eyeY, z: p.z }, p.yaw, p.pitch, p.pin.mode, p.pin.kind, p) : null; },
    step(dt, cmd) {
      if (cmd) { const m = { ...cmd }; if (latch) { for (const k of TAPS) m[k] = m[k] || latch[k]; m.slot = m.slot || latch.slot; m.nade = m.nade || latch.nade; } latch = m; } else if (!latch) latch = { ...IDLE };
      acc += Math.min(.25, Math.max(0, num(dt))); while (acc >= DT - 1e-9) { tick(latch); acc -= DT; latch = cmd ? cmd : IDLE; if (acc < DT - 1e-9) latch = null; } if (acc < 0) acc = 0; api.alpha = acc / DT;
    } };
  const make = opts.createBots === undefined ? (opts.autoBots === false ? null : defaultBots) : opts.createBots;
  if (make) { api.nav = opts.nav || createNav(layout, world); }
  for (const p of P) { p.alive = false; } spawnRound(true); if (make) { bots = make({ state: S, world, layout, nav: api.nav, items: ITEMS, difficulty, rnd: brnd, emit, buy, canBuy, rules }); api.bots = bots; bots.roundStart(); }
  return api;
}
