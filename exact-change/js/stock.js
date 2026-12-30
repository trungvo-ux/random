// What is on the coils. The slot after D3 is called Å, which is not a key the keypad has.
export const CODES = ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4', 'C1', 'C2', 'C3', 'C4', 'D1', 'D2', 'D3', 'Å'];
export const DEPTH = 3;
export const newStock = () => Object.fromEntries(CODES.map((c, i) => [c, c === 'Å' ? 1 : 2 + (i * 7 % 2)]));
export const take = (s, code) => s[code] > 0 ? (s[code]--, true) : false;
// A recycled wrapper becomes another one of whatever it was.
export const restock = (s, code) => { if (code in s) s[code] = Math.min(DEPTH, s[code] + 1); return s; };
export const cheapest = (s, price) => Math.min(...CODES.filter(c => c !== 'Å' && s[c] > 0).map(c => price[c]));
export const empty = s => CODES.every(c => c === 'Å' || s[c] === 0);
// Reading the keypad. Letter first, then number. A ring on the A key makes it Å, and Å needs no number.
export function press(entry, key, ringOnA) {
  if (key === 'A' && ringOnA) return { entry: '', code: 'Å' };
  if ('ABCD'.includes(key)) return { entry: key };
  if (!entry) return { entry: '', error: 'letter' };
  if (entry + key === 'D4') return { entry: '', error: 'noÅ' };
  return { entry: '', code: entry + key };
}
