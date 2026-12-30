// The ring over the A in the brand name. It is on a thread: two full turns and it comes away, if the machine lets you.
import { FOND } from './mood.js';
export const TURNS = 2;
export const newRing = () => ({ at: 'sign', turned: 0 });     // at: sign, hand, dish, key
export function twist(r, rad, love) {
  if (r.at !== 'sign') return 'gone';
  const willing = love >= FOND, max = TURNS * Math.PI * 2;
  r.turned = Math.max(0, Math.min(willing ? max : 0.7, r.turned + Math.abs(rad)));
  if (!willing && r.turned >= 0.7) return 'no';
  if (r.turned >= max) { r.at = 'hand'; r.turned = 0; return 'off'; }
  return 'turning';
}
export const relax = (r, dt, love) => { if (r.at === 'sign' && love < FOND) r.turned = Math.max(0, r.turned - dt * 2); };
export function place(r, where) {
  if (where === 'keyA') { r.at = 'key'; return 'ringOn'; }
  if (where === 'sign') { r.at = 'sign'; return 'ringHome'; }
  r.at = 'dish'; return where === 'slot' ? 'vowel' : where === 'key' ? 'wrongKey' : null;
}
