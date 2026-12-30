// What the reserve remembers between visits. Storage is the visitor's, so it can hold anything: junk in, a liveable meadow out.
import { CONTROLS, GAITS, GENES } from './genome.js';
export const WILD = { toggle: false, slider: .35, checkbox: true, button: 0, radio: 0, spinner: 0, stepper: 3, input: 'FERAL' };
const num = (v, d, a, b) => typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d, strings = v => Array.isArray(v) ? v.filter(s => typeof s === 'string') : [];

export function recallGenome(g) {
  if (!g || !CONTROLS.includes(g.control) || !GAITS.includes(g.gait)) return null;
  const out = { control: g.control, gait: g.gait, hue: num(g.hue, 146, 0, 360), hue2: num(g.hue2, 48, 0, 360), seed: num(g.seed, 1, 0, 2 ** 32), gen: num(g.gen, 0, 0, 1e6) };
  for (const k of GENES) out[k] = num(g[k], .5, 0, 1);
  const kin = strings(g.parents); if (kin.length === 2) out.parents = kin.map(s => s.slice(0, 60)); if (GENES.includes(g.mutation)) out.mutation = g.mutation; return out;
}
export function recall(old) {
  if (!old || typeof old !== 'object') old = {}; const v = old.values && typeof old.values === 'object' ? old.values : {}, told = strings(old.told), typed = told.includes('typed');
  return {
    animals: (Array.isArray(old.animals) ? old.animals : []).map(a => ({ g: recallGenome(a?.g), x: num(a?.x, 0, -9, 9), z: num(a?.z, 0, -7, 8) })).filter(a => a.g),
    values: { ...WILD, toggle: v.toggle === true, checkbox: v.checkbox !== false, slider: num(v.slider, WILD.slider, 0, 1), radio: Math.round(num(v.radio, 0, 0, 2)), stepper: Math.round(num(v.stepper, 3, 0, 9)),
      input: typed && typeof v.input === 'string' ? v.input.slice(0, 10) : WILD.input }, // a word the text field grew by itself is not worth keeping
    found: strings(old.found).filter(k => CONTROLS.some(c => GAITS.some(g => c + g === k))), told: typed ? told : told.filter(k => k !== 'input'), muted: old.muted === true,
  };
}
