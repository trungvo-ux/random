// Raw deflate. The browser's own where it exists, a small one for older phones.
export async function inflate(src, size) {
  if (typeof DecompressionStream === 'function') try { return new Uint8Array(await new Response(new Response(src).body.pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); } catch { /* Safari before 16.4 knows the class but not the format */ }
  return slow(src, size);
}
export function slow(src, size) {
  const out = new Uint8Array(size), LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13], OR = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  let p = 0, o = 0, buf = 0, n = 0; const bits = k => { while (n < k) { buf |= src[p++] << n; n += 8; } const v = buf & (1 << k) - 1; buf >>>= k; n -= k; return v; };
  const tree = len => { const c = new Uint16Array(16), at = new Uint16Array(16), s = new Uint16Array(len.length); for (const l of len) c[l]++; c[0] = 0; for (let i = 1; i < 16; i++) at[i] = at[i - 1] + c[i - 1]; len.forEach((l, i) => { if (l) s[at[l]++] = i; }); return { c, s }; };
  const sym = t => { let code = 0, first = 0, i = 0; for (let l = 1; l < 16; l++) { code |= bits(1); const c = t.c[l]; if (code - c < first) return t.s[i + code - first]; i += c; first = first + c << 1; code <<= 1; } throw new Error('inflate'); };
  const fl = Array.from({ length: 288 }, (_, i) => i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8), fixed = [tree(fl), tree(Array(30).fill(5))];
  for (let last = 0; !last;) { last = bits(1); const type = bits(2); if (!type) { buf = n = 0; const l = src[p] | src[p + 1] << 8; p += 4; out.set(src.subarray(p, p + l), o); p += l; o += l; continue; }
    let [L, D] = fixed; if (type === 2) { const a = bits(5) + 257, b = bits(5) + 1, c = bits(4) + 4, cl = Array(19).fill(0); for (let i = 0; i < c; i++) cl[OR[i]] = bits(3); const t = tree(cl), len = []; while (len.length < a + b) { const s = sym(t); if (s < 16) len.push(s); else { const v = s === 16 ? len[len.length - 1] : 0; for (let k = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); k--;) len.push(v); } } L = tree(len.slice(0, a)); D = tree(len.slice(a)); }
    for (;;) { const s = sym(L); if (s < 256) out[o++] = s; else if (s === 256) break; else { let l = LB[s - 257] + bits(LE[s - 257]); const d = sym(D), q = DB[d] + bits(DE[d]); for (; l--; o++) out[o] = out[o - q]; } } }
  return out;
}
