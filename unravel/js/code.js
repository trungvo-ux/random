// A pattern code: both messages and the yarn, packed six bits a letter, scrambled so the hidden line cannot be read by eye, with a checksum.
// Looks like KNIT-7QF2-M0XR-... and survives lower case, lost dashes and I/L/O typed for 1/1/0.
export const LETTERS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?'-&♥:+/()\"#=*%<>";
export const MAX = 40;
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Upper case, accents dropped, curly quotes straightened, anything unknittable skipped. */
export function clean(text) {
  return [...String(text ?? '').replace(/<3|[❤💕💖♡]\uFE0F?/gu, '♥').replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[đĐ]/g, 'D').replace(/…/g, '...')
    .replace(/[øØ]/g, 'O').replace(/[æÆ]/g, 'AE').replace(/ß/g, 'SS').normalize('NFD').toUpperCase().replace(/\s+/g, ' ')].filter(c => LETTERS.includes(c)).slice(0, MAX).join('');
}
const check = bits => { let h = 0x2f1; for (const b of bits) h = ((h << 1) ^ (h >> 9 & 1 ? 0x233 : 0) ^ b) & 0x3ff; return h; };
const scramble = (bits, seed) => { let s = seed * 2654435761 >>> 0 || 1; return bits.map(b => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return b ^ (s >>> 7 & 1); }); };
const put = (bits, v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >> i & 1); };

export function encode({ front, under, yarn = 0 }) {
  const a = clean(front), b = clean(under), body = [];
  put(body, yarn, 3); put(body, a.length, 6); put(body, b.length, 6);
  for (const ch of a + b) put(body, LETTERS.indexOf(ch), 6);
  while ((body.length + 10) % 5) body.push(0);
  const sum = check(body), bits = []; put(bits, sum, 10); bits.push(...scramble(body, sum + 1));
  let s = ''; for (let i = 0; i < bits.length; i += 5) s += B32[parseInt(bits.slice(i, i + 5).join(''), 2)];
  return 'KNIT-' + s.match(/.{1,4}/g).join('-');
}
/** Returns null for anything that is not a whole, undamaged code. */
export function decode(text) {
  const m = /KNIT[-\s]*([0-9A-Z][0-9A-Z\s-]*)/i.exec(String(text ?? '')); if (!m) return null;
  const s = m[1].toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'), bits = [];
  for (const ch of s) { const v = B32.indexOf(ch); if (v < 0) return null; put(bits, v, 5); }
  if (bits.length < 25) return null;
  const read = (a, i, n) => parseInt(a.slice(i, i + n).join(''), 2), sum = read(bits, 0, 10), body = scramble(bits.slice(10), sum + 1);
  if (check(body) !== sum) return null;
  const yarn = read(body, 0, 3), n = read(body, 3, 6), k = read(body, 9, 6); if (n > MAX || k > MAX || 15 + (n + k) * 6 > body.length) return null;
  let out = ''; for (let i = 0; i < n + k; i++) out += LETTERS[read(body, 15 + i * 6, 6)] ?? '';
  return { front: out.slice(0, n), under: out.slice(n), yarn };
}
