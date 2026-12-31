import { MENU, forSide, priceOf as simPrice } from '../sim/items.js';
// The parts of the interface that can be reasoned about without a page. No DOM in here; test/ui.test.mjs leans on it.
export const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
const D = 180 / Math.PI;

// ---- radar. World to view: forward = (sin yaw, cos yaw), right = (-cos yaw, sin yaw) in x,z. Returns metres right and metres up the screen.
export const toView = (dx, dz, yaw) => ({ r: -dx * Math.cos(yaw) + dz * Math.sin(yaw), u: dx * Math.sin(yaw) + dz * Math.cos(yaw) });
/** Angle on screen, clockwise from straight ahead, of something at a world offset. */
export const bearing = (dx, dz, yaw) => { const v = toView(dx, dz, yaw); return Math.atan2(v.r, v.u); };

// ---- crosshair. A cone in milliradians, as pixels from the centre of a view this tall.
export const coneToPx = (mrad, fovV, height) => Math.tan(mrad / 1000) / Math.tan(fovV / 2 / D) * height / 2;
export const vfov = h43 => 2 * Math.atan(Math.tan(h43 / 2 / D) * .75) * D;

// ---- stick. Inside 55% of the ring is a silent walk, outside is a run. A little give either way so it does not chatter.
export function stickZone(d, was = 'still') { if (d < .08) return 'still'; return d < .55 + (was === 'walk' ? .04 : was === 'run' ? -.04 : 0) ? 'walk' : 'run'; }
export const stickPush = (d, zone) => zone === 'run' ? 1 : zone === 'walk' ? clamp(.35 + (d - .08) / .4 * .65, .35, 1) : 0;
/** Letting go of the stick taps the other way for you. World velocity in, local move out; null when it is time to stop. */
export function counter(vx, vz, yaw, elapsed, stop = 1.1) { const v = Math.hypot(vx, vz); if (v < stop || elapsed > .12) return null; const l = toView(-vx / v, -vz / v, yaw); return { x: l.r, z: l.u }; }
/** Thumb look: 0.18 degrees a pixel, faster for a flick, slower on somebody. */
export const lookGain = (speed, { sens = 1, scope = 0, slow = 0, amount = .7 } = {}) => { const t = clamp((speed - 400) / 1200, 0, 1); return .18 / D * sens * (1 + .9 * t * t * (3 - 2 * t)) * (scope ? .4 : 1) * (1 - .45 * slow * amount / .7); };

// ---- weapons in hand
export const NADES = ['he', 'flash', 'smoke', 'fire'], SLOTS = ['primary', 'secondary', 'knife', 'nade', 'bomb'];
export const nadeCount = (P, k) => +(P?.inv?.nades?.[k] || 0);
export const has = (P, s) => !P?.inv ? s === 'knife' : s === 'knife' ? true : s === 'nade' ? NADES.some(k => nadeCount(P, k)) : !!P.inv[s];
/** The next slot round, as the wheel sees it: every grenade is its own stop. */
export function cycle(P, dir, from) { const stops = []; for (const s of SLOTS) if (has(P, s)) s === 'nade' ? NADES.forEach(k => nadeCount(P, k) && stops.push({ slot: 'nade', nade: k })) : stops.push({ slot: s, nade: null });
  const now = from || { slot: P?.slot, nade: P?.slot === 'nade' ? P.weapon : null }, i = stops.findIndex(s => s.slot === now.slot && (s.slot !== 'nade' || s.nade === now.nade)); return stops[((i < 0 ? 0 : i + dir) + stops.length) % stops.length] || { slot: 'knife', nade: null }; }
export function nextNade(P, from) { const own = NADES.filter(k => nadeCount(P, k)); if (!own.length) return null; const now = from ?? (P.slot === 'nade' ? P.weapon : null); return own[(own.indexOf(now) + 1) % own.length]; }

// ---- what the E key would do right now
const inside = (b, p, pad = 0) => p.x >= b.min[0] - pad && p.x <= b.max[0] + pad && p.z >= b.min[2] - pad && p.z <= b.max[2] + pad && p.y >= b.min[1] - 1.2 && p.y <= b.max[1] + 2.5;
export function siteOf(layout, p) { return layout?.sites?.find(s => inside(s, p))?.id || null; }
export function inBuyZone(layout, side, p) { const b = layout?.buy?.[side]; return !!b && inside(b, p); }
export function contextFor(S, P, layout) {
  if (!S || !P) return null; const b = S.bomb;
  if (!P.alive) { const q = S.players[S.me]; return q && q.id !== P.id && q.alive ? { kind: 'takeover', verb: 'Take over', name: q.name } : null; }
  if (P.act) return { kind: P.act.kind, verb: P.act.kind === 'plant' ? 'Planting' : 'Defusing', busy: true, k: clamp(P.act.t / P.act.len, 0, 1) };
  if (S.phase === 'live' && P.inv?.bomb) { const at = siteOf(layout, P); if (at) return { kind: 'plant', verb: 'Plant', name: 'site ' + at }; }
  if (b?.state === 'planted' && P.side === 'def' && Math.hypot(b.x - P.x, b.z - P.z) < 1.6 && Math.abs(b.y - P.y) < 1.6) return { kind: 'defuse', verb: 'Defuse', name: P.kit ? '4 seconds with the kit' : '8 seconds, no kit' };
  let best = null, bd = 1.9; for (const d of S.drops || []) { if (d.item === 'kit' || d.item === P.inv?.primary || d.item === P.inv?.secondary) continue; const q = Math.hypot(d.x - P.x, d.z - P.z) + Math.abs(d.y - P.y) * .5; if (q < bd) { bd = q; best = d; } }
  return best ? { kind: 'pickup', verb: 'Swap for', item: best.item } : null;
}

// ---- help for thumbs: who is nearest the crosshair and in plain sight. Hand the result to input.read as its third argument.
export function createAssist(world, { smokeAt = null } = {}) { let last = null;
  return function assist(S, P, look, dt) { let best = null; if (!P?.alive || P.blind?.k > .35) { last = null; return null; }
    for (const q of S.players) { if (!q.alive || q.team === P.team) continue; const dx = q.x - P.x, dz = q.z - P.z, dist = Math.hypot(dx, dz); if (dist > 35 || dist < .3) continue; const ty = q.y + (q.eyeY || 1.63) - .38, dy = ty - (P.y + (P.eyeY || 1.63)); const dyaw = wrap(Math.atan2(dx, dz) - look.yaw), dpitch = Math.atan2(dy, dist) - look.pitch, ang = Math.hypot(dyaw * Math.cos(look.pitch), dpitch) * D; if (ang > 12 || best && ang > best.angle) continue;
      if (!world.sight(P.x, P.y + P.eyeY, P.z, q.x, ty, q.z) || smokeAt?.(S, P, q)) continue; const wide = Math.atan2(.24, dist) * D, tall = Math.atan2(.52, dist) * D; best = { id: q.id, angle: ang, dyaw, dpitch, dist, onTarget: Math.abs(dyaw * D) < wide && Math.abs(dpitch * D) < tall, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, dist), yawRate: 0, pitchRate: 0 }; }
    if (best && last?.id === best.id && dt > 0) { best.yawRate = clamp(wrap(best.yaw - last.yaw) / dt, -4, 4); best.pitchRate = clamp((best.pitch - last.pitch) / dt, -4, 4); } last = best; return best; }; }

// ---- the shop. Two keys: shelf, then item.
export const shelves = side => MENU.map(m => ({ n: m.key, name: m.name, items: m.items.filter(id => forSide(id, side)) }));
export const priceOf = (id, P) => simPrice(id, P.side, P);
export const owned = (P, id) => !P ? false : id === 'armour' ? P.armour >= 100 : id === 'helmet' ? !!P.helmet && P.armour >= 100 : id === 'kit' ? !!P.kit : NADES.includes(id) ? nadeCount(P, id) >= (id === 'flash' ? 2 : 1) || NADES.reduce((a, k) => a + nadeCount(P, k), 0) >= 4 : P.inv?.primary === id || P.inv?.secondary === id;
/** A sensible basket for this much money: a rifle and armour if it stretches, otherwise something that can still win. */
export function bestBuy(P) { const out = []; let m = P.money; const take = id => { if (owned(P, id) || out.includes(id)) return true; const c = priceOf(id, P); if (c > m) return false; m -= c; out.push(id); return true; }, rifle = P.side === 'def' ? 'heron' : 'marten', smg = P.side === 'def' ? 'swift' : 'hornet', gun = P.inv?.primary, r = priceOf(rifle, P);
  const armour = () => take('helmet') || take('armour');
  if (gun) { armour(); } else if (m >= r + 650) { take(rifle); armour(); } else if (m >= 2300) { take(smg); armour(); } else if (m >= 1350) { take('anvil'); take('armour'); } else if (m >= 650) take('armour');
  if (out.length && m >= 200 || gun) { if (P.side === 'def') take('kit'); take('smoke'); take('flash'); if (m >= 900) take('he'); if (m >= 900) take('fire'); } return out; }
const OTHER = { marten: 'heron', heron: 'marten', hornet: 'swift', swift: 'hornet', wren: 'magpie', magpie: 'wren' };
/** What is left of a remembered basket once you subtract what you hold and what you cannot pay for. */
export function again(P, basket) { let m = P.money; const out = []; for (let id of basket || []) { id = OTHER[id] && !forSide(id, P.side) ? OTHER[id] : id; if (!forSide(id, P.side)) continue; if (out.includes(id) && id !== 'flash' || owned(P, id)) continue; const c = priceOf(id, P); if (c <= m) { m -= c; out.push(id); } } return out; }

// ---- words
const cap = s => s[0].toUpperCase() + s.slice(1); export const TEAM = { atk: 'Jackals', def: 'Wardens' };
export const REASON = { elim: 'Nobody left standing', bomb: 'The bomb did its job', defuse: 'Bomb defused', time: 'The clock ran out' };
export const clockText = s => { s = Math.max(0, s); return s < 10 ? (Math.floor(s * 10) / 10).toFixed(1) : `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`; };
export const money = n => '$' + Math.round(n).toLocaleString('en-US'), metres = d => `${d < 10 ? d.toFixed(1) : Math.round(d)} m`;
const PART = { head: 'in the head', chest: 'in the chest', stomach: 'in the stomach', leg: 'in the leg' };
export function deathLine({ item, part, wall, smoke, own }, items) { const n = items[item]?.name || cap(item || 'the fall'); if (own) return 'That one was yours.'; if (item === 'bomb') return 'The bomb does not take sides.'; if (item === 'fall' || !item) return 'The ground, mostly.'; if (item === 'knife') return 'With a knife. You did not hear a thing.'; if (item === 'he') return 'A grenade, close enough.'; if (item === 'fire') return 'You stood in the fire.'; return `${n}, ${PART[part] || 'somewhere important'}${wall ? ', through the wall' : smoke ? ', through the smoke' : ''}.`; }
