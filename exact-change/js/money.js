// Coins, credit, change. Pure: a purse is plain JSON, every function returns new facts or mutates only what it is given.
export const DENOMS = [20, 10, 5, 1];
export const MASS = { 1: 0.7, 5: 1, 10: 1.35, 20: 1.8 };   // how hard a coin is to swing about
export const GRIME_LIMIT = 0.3;                              // dirtier than this and the slot spits it out
export const PANT = 5;                                       // paid for each wrapper
let nextId = 1;
export const coin = (v, grime = 0) => ({ id: nextId++, v, grime });
export const newPurse = () => ({
  dish: [20, 10, 10, 5, 5, 1, 1, 1, 1].map(v => coin(v)).concat(coin(10, 0.9)),
  cup: [coin(5)], under: [coin(1), coin(5, 0.6), coin(1)], credit: 0,
});
export const revive = p => { for (const k of ['dish', 'cup', 'under']) p[k] = p[k].map(c => coin(c.v, c.grime)); return p; };
export const sum = coins => coins.reduce((a, c) => a + c.v, 0);
export const wealth = p => sum(p.dish) + sum(p.cup) + sum(p.under) + p.credit;
export function makeChange(amount) {
  const out = [];
  for (const d of DENOMS) while (amount >= d) { out.push(d); amount -= d; }
  return out;
}
// Try a coin in the slot. The coin has already left the dish.
export function insert(p, c) {
  if (c.grime > GRIME_LIMIT) { p.cup.push(c); return 'spat'; }
  p.credit += c.v; return 'ok';
}
export function rub(c, px) { const was = c.grime; c.grime = Math.max(0, c.grime - px / 1400); return was > GRIME_LIMIT && c.grime <= GRIME_LIMIT; }
export function pay(p, price) { if (p.credit < price) return false; p.credit -= price; return true; }
export function refund(p) { const back = makeChange(p.credit).map(v => coin(v)); p.cup.push(...back); p.credit = 0; return back; }
// How much a passing moth must bring so nobody is ever stuck. Wrappers count, because the machine buys them back.
export function shortfall(p, wrappers, cheapest) { return Math.max(0, cheapest - wealth(p) - wrappers * PANT); }
