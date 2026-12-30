// A creature is a control (what it does), a gait (how it moves) and motion genes (how it feels). Everything else is derived.
export const CONTROLS = ['toggle', 'slider', 'checkbox', 'button', 'radio', 'spinner', 'stepper', 'input'];
export const GAITS = ['slide', 'hop', 'scuttle', 'slither', 'float', 'waddle'];
export const GENES = ['stiffness', 'damping', 'squash', 'nerve', 'size']; // each 0..1

// Pure-bred wild species. hue is degrees; genes are 0..1.
export const SPECIES = {
  toggle:   { gait: 'slide',   hue: 146, hue2: 48,  stiffness: .55, damping: .35, squash: .55, nerve: .35, size: .50 },
  slider:   { gait: 'slither', hue: 212, hue2: 32,  stiffness: .35, damping: .45, squash: .35, nerve: .55, size: .55 },
  checkbox: { gait: 'scuttle', hue: 262, hue2: 20,  stiffness: .85, damping: .50, squash: .30, nerve: .70, size: .42 },
  button:   { gait: 'hop',     hue: 8,   hue2: 350, stiffness: .50, damping: .20, squash: .90, nerve: .45, size: .60 },
  radio:    { gait: 'float',   hue: 186, hue2: 328, stiffness: .40, damping: .30, squash: .45, nerve: .80, size: .40 },
  spinner:  { gait: 'float',   hue: 40,  hue2: 200, stiffness: .25, damping: .15, squash: .40, nerve: .20, size: .45 },
  stepper:  { gait: 'waddle',  hue: 330, hue2: 55,  stiffness: .65, damping: .40, squash: .60, nerve: .40, size: .48 },
  input:    { gait: 'slither', hue: 228, hue2: 0,   stiffness: .45, damping: .70, squash: .25, nerve: .60, size: .58 },
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function pureBred(control, seed = 1) {
  const r = rng(seed), s = SPECIES[control], g = { control, gait: s.gait, hue: (s.hue + (r() - .5) * 14 + 360) % 360, hue2: s.hue2, seed, gen: 0 };
  for (const k of GENES) g[k] = clamp(s[k] + (r() - .5) * .12);
  return g;
}

// Physical spring for a genome: { k, c, m }. Damping is a ratio so every genome settles.
export function springOf(g) { const k = lerp(60, 620, g.stiffness ** 1.4), z = lerp(.12, 1.05, g.damping), m = 1; return { k, c: 2 * z * Math.sqrt(k * m), m }; }
export const sizeOf = g => lerp(.72, 1.32, g.size); // world scale multiplier

// Mix hues the short way round so blue × yellow does not pass through mud.
export function mixHue(a, b, t) { const d = ((b - a + 540) % 360) - 180; return (a + d * t + 360) % 360; }

export function breed(a, b, seed = Date.now()) {
  const r = rng(seed), flip = r() < .5, [x, y] = flip ? [a, b] : [b, a];
  // The child does one parent's job with the other parent's legs, so a cross always looks like a cross.
  const g = { control: x.control, gait: y.gait, hue: mixHue(a.hue, b.hue, .3 + r() * .4), hue2: r() < .5 ? a.hue2 : b.hue2, seed: seed >>> 0, gen: Math.max(a.gen || 0, b.gen || 0) + 1, parents: [nameOf(a).common, nameOf(b).common] };
  for (const k of GENES) { const mutant = r() < .15; g[k] = clamp(lerp(a[k], b[k], r()) + (r() - .5) * (mutant ? .7 : .12)); if (mutant) g.mutation = k; }
  return g;
}

const GENUS = { toggle: 'Alternus', slider: 'Gradatio', checkbox: 'Affirma', button: 'Pressor', radio: 'Triunus', spinner: 'Perpetua', stepper: 'Incrementa', input: 'Cursoria' };
const COMMON = { toggle: 'toggle', slider: 'slider', checkbox: 'checkbox', button: 'button', radio: 'radio', spinner: 'spinner', stepper: 'stepper', input: 'text field' };
const GAIT_WORD = { slide: 'gliding', hop: 'hopping', scuttle: 'scuttling', slither: 'slithering', float: 'drifting', waddle: 'waddling' };
const GAIT_LATIN = { slide: 'lubricus', hop: 'saltans', scuttle: 'currens', slither: 'serpens', float: 'natans', waddle: 'vagans' };
export function nameOf(g) {
  const temper = g.nerve > .72 ? 'timidus' : g.damping < .22 ? 'tremulus' : g.squash > .75 ? 'mollis' : g.stiffness > .78 ? 'rigidus' : g.damping > .75 ? 'gravis' : g.size > .72 ? 'magnus' : g.size < .3 ? 'minutus' : 'communis';
  const word = { timidus: 'shy', tremulus: 'trembling', mollis: 'squishy', rigidus: 'stiff', gravis: 'solemn', magnus: 'great', minutus: 'lesser', communis: 'common' }[temper];
  const hybrid = SPECIES[g.control].gait !== g.gait;
  return { latin: `${GENUS[g.control]} ${hybrid ? GAIT_LATIN[g.gait] : temper}`, common: `${word} ${hybrid ? GAIT_WORD[g.gait] + ' ' : ''}${COMMON[g.control]}`, hybrid };
}
export const encode = g => btoa(JSON.stringify(g)); export const decode = s => JSON.parse(atob(s));
