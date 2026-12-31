// What the six places do to the rules. Pure functions of the layout, shared by the simulation, the map and the tests.
import { smooth } from '../layout.js';
import { PLACE } from './tuning.js';
const hyp = Math.hypot;
export const GIFT = {
  steps: 'From the top you can see everyone.', falls: 'The water talks over you.', trunk: 'Dry feet. Moss all the way across.',
  old: 'Crouch between the roots.', hut: 'Someone left a sack of pebbles.', tail: 'Your notebook. It knows where they all walk.' };

export function createPlaces(L) {
  const old = L.trees.find(t => t.old), temple = L.decks.filter(d => !d.under), roots = [];
  // the Old One's buttresses make a ring of small hiding places
  if (old) for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + old.rot; roots.push({ x: old.x + Math.sin(a) * (old.r + 1.45), z: old.z + Math.cos(a) * (old.r + 1.45), r: 2.1, roots: true }); }
  const hides = [...L.thickets, ...roots], mid = temple[0], reach = mid ? mid.hx * 1.5 + 5 : 0, top = temple.reduce((m, d) => !d.stair && d.y1 > m.y1 ? d : m, { y1: -1e9 });
  // 0..1: how much of a noise the falls swallow at a point
  const roar = (x, z) => PLACE.roar * (1 - smooth(PLACE.roarFull, PLACE.roarEnd, hyp(x - L.fall.x, z - L.fall.z)));
  // layout.sight knows trunks and hills; the temple's stone is added here
  function sight(ax, ay, az, bx, by, bz) {
    if (mid) { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((mid.x - ax) * dx + (mid.z - az) * dz) / l2));
      if (hyp(ax + dx * t - mid.x, az + dz * t - mid.z) < reach) { const n = Math.ceil(Math.sqrt(l2) / .6); for (let i = 1; i < n; i++) { const s = i / n, d = L.deckAt(ax + dx * s, az + dz * s); if (d && !d.deck.under && ay + (by - ay) * s < d.y - .05) return 0; } } }
    return L.sight(ax, ay, az, bx, by, bz); }
  const onTop = p => !!p.deck && p.deck === top, inHut = p => p.deck?.id === 'hut' && p.deck.hx > 2;
  return { roots, hides, roar, sight, onTop, inHut, total: L.places.length, top };
}
