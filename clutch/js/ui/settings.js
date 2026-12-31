// Settings live here, shared by reference. Storage may be refused by the frame; then they last as long as the page.
const KEY = 'hold-still:settings', base = { quality: 'auto', view: 'third', sensitivity: 1, volume: .8, muted: false, invertY: false, leftHanded: false, reduceMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, difficulty: 'Explorer' };
export function createSettings(from) {
  let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {} const s = { ...base, ...kept, ...from }, subs = new Set();
  Object.defineProperties(s, { set: { value(k, v) { if (s[k] === v) return; s[k] = v; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} for (const f of subs) f(k, v, s); } }, on: { value(f) { subs.add(f); return () => subs.delete(f); } } }); return s;
}
