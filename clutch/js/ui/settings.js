// Settings live here, shared by reference. Storage may be refused by the frame; then they last as long as the page.
const KEY = 'clutch:settings', mm = q => typeof matchMedia !== 'undefined' && matchMedia(q).matches;
const base = () => ({
  name: '', side: 'atk', difficulty: 'normal',
  sensitivity: 2.2, scopeSens: 1, fov: 90, invertY: false,                  // 0.022 degrees per count x sensitivity; fov is horizontal at 4:3
  chSize: 6, chGap: 4, chThick: 2, chColour: 'salt', chDot: false, chFlare: true, chOutline: true, hitMark: true, followRecoil: mm('(pointer: coarse)'),
  touchSize: 1, touchOpacity: .8, leftHanded: false, autoFire: true, secondFire: false, assist: .7, touchLook: 1,
  volume: .8, muted: false, quality: 'auto', reduceMotion: mm('(prefers-reduced-motion: reduce)'), gentleFlash: mm('(prefers-reduced-motion: reduce)'), radarTurn: true,
  taught: {}, lastBuy: []
});
export function createSettings(from) {
  let kept = {}; try { kept = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const s = { ...base(), ...kept, ...from }, subs = new Set();
  Object.defineProperties(s, {
    set: { value(k, v) { if (s[k] === v) return; s[k] = v; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} for (const f of subs) f(k, v, s); } },
    on: { value(f) { subs.add(f); return () => subs.delete(f); } },
    restore: { value(keys) { const b = base(); for (const k of keys) s.set(k, b[k]); } }
  });
  return s;
}
export const COLOURS = { salt: '#f7f5ee', saffron: '#ffb627', green: '#5dff8f', cyan: '#3fe9ff', rose: '#ff5f8a' };
