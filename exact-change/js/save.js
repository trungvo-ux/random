// What comes back out of localStorage may be old, half written or edited by hand. Keep what makes sense, replace the rest.
import { DENOMS } from './money.js';
import { PRICES } from './prices.js';
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, list = v => Array.isArray(v) ? v : [], num = (v, d) => Number.isFinite(v) ? v : d;
const coins = (v, d) => Array.isArray(v) ? v.filter(c => c && DENOMS.includes(c.v)).map(c => ({ v: c.v, grime: Math.min(1, Math.max(0, num(c.grime, 0))) })) : d;
const codes = v => list(v).filter(c => typeof c === 'string' && Object.hasOwn(PRICES, c));
export function mend(saved, fresh) {
  const s = obj(saved), p = obj(s.purse), out = { ...fresh };
  out.purse = { dish: coins(p.dish, fresh.purse.dish), cup: coins(p.cup, fresh.purse.cup), under: coins(p.under, fresh.purse.under), credit: Math.max(0, Math.floor(num(p.credit, 0))) };
  out.stock = Object.fromEntries(Object.entries(fresh.stock).map(([c, n]) => [c, Math.min(9, Math.max(0, Math.floor(num(obj(s.stock)[c], n))))]));
  out.mood = Object.fromEntries(Object.entries(fresh.mood).map(([k, v]) => { const w = obj(s.mood)[k]; return [k, typeof w === typeof v && w === w ? w : v]; }));
  const r = obj(s.ring); out.ring = { at: ['sign', 'dish', 'key'].includes(r.at) ? r.at : r.at === 'hand' ? 'dish' : 'sign', turned: Math.max(0, num(r.turned, 0)) };
  out.souvenirs = [...new Set(codes(s.souvenirs))]; out.wrappers = codes(s.wrappers); out.tray = codes(s.tray);
  out.scratches = list(s.scratches).filter(q => Array.isArray(q) && q.length === 4 && q.every(Number.isFinite)).slice(-90); out.muted = s.muted === true; if (Number.isFinite(s.asked)) out.asked = s.asked;
  return out;
}
