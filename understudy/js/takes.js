// Four takes from last season, so that the curtain never rises on an empty stage. Built, not recorded: tiny human faults included.
const ease = (u, a, b) => { u = Math.min(1, Math.max(0, u)); return Math.pow(u, a) / (Math.pow(u, a) + Math.pow(1 - u, b)); };
const make = (T, f) => { const s = []; for (let t = 0; t <= T + 1e-9; t += 1 / 90) { const [x, y] = f(Math.min(1, t / T), t); s.push({ t: +t.toFixed(4), x: +x.toFixed(2), y: +y.toFixed(2) }); } return s; };
export const TAKES = [
  { id: 'p-almost', title: 'Almost', hue: 0, x0: 0.16, samples: make(1.35, (u, t) => { const k = 0.74 * ease(u / 0.42, 1.9, 2.4) + 0.012 * ease((u - 0.42) / 0.3, 1, 1) + 0.248 * ease((u - 0.72) / 0.28, 1.8, 2.6); return [430 * k, -46 * Math.sin(Math.PI * Math.min(1, k)) + 2 * Math.sin(t * 9)]; }) },
  { id: 'p-crumbs', title: 'Crumbs', hue: 1, x0: 0.16, samples: make(0.62, u => { const k = 1.09 * ease(u / 0.52, 1.5, 2.2) - 0.09 * ease((u - 0.5) / 0.5, 2, 2) - 0.055 * Math.sin(Math.PI * Math.min(1, u / 0.18)); return [440 * k, -28 * Math.sin(Math.PI * Math.min(1, Math.max(0, k)))]; }) },
  { id: 'p-goodbye', title: 'Goodbye, Probably', hue: 2, x0: 0.36, samples: make(2.1, (u, t) => { const e = Math.sin(Math.PI * Math.min(1, u * 1.04)); return [170 * Math.sin(u * Math.PI * 5) * Math.pow(e, 0.6) + 5 * Math.sin(t * 47) * e, -120 * Math.pow(e, 0.8) + 5 * Math.sin(t * 39 + 1) * e]; }) },
  { id: 'p-door', title: 'The Door', hue: 3, x0: 0.3, samples: make(0.78, u => { const up = ease(u / 0.62, 2, 2), dn = Math.pow(Math.max(0, (u - 0.62) / 0.38), 2.4); return [90 * up + 210 * dn, -210 * up + 210 * dn]; }) },
];
