// Sheets are big and localStorage is not. Half resolution, 16 levels, run lengths, base64. Pure.
const KEEP = ['dirt', 'varnish', 'over', 'upper', 'inter', 'lower', 'fill', 'hue'];
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
export function pack(s) { const o = {}, w = s.w >> 1, h = s.h >> 1; for (const f of KEEP) { const out = []; let run = 0, prev = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v; if (f === 'hue') v = s.hue[y * 2 * s.w + x * 2] & 15; else { const i = y * 2 * s.w + x * 2, a = s[f]; v = Math.round(a[i] * 15); } if (v === prev && run < 16) run++; else { if (run) out.push(prev << 4 | run - 1); prev = v; run = 1; } } out.push(prev << 4 | run - 1); o[f] = b64(Uint8Array.from(out)); } return { w: s.w, h: s.h, ...o }; }
export function unpack(o, s) {
  if (!o || o.w !== s.w || o.h !== s.h) return false; const w = s.w >> 1, h = s.h >> 1, got = {};
  try { for (const f of KEEP) { const b = atob(o[f]), v = new Uint8Array(w * h); let n = 0; for (let i = 0; i < b.length; i++) { const c = b.charCodeAt(i); for (let k = 0; k <= (c & 15); k++) if (n < v.length) v[n++] = c >> 4; } if (n !== v.length) return false; got[f] = v; } } catch { return false; }
  for (const f of KEEP) for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const v = got[f][Math.min(h - 1, y >> 1) * w + Math.min(w - 1, x >> 1)]; s[f][y * s.w + x] = f === 'hue' ? v % 6 : v / 15; } return true;
}
