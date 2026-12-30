// The reptiles. createReptile(ctx, { species: 'caiman' | 'anaconda' }) -> Actor (see ARCHITECTURE.md).
// The actor is usable at once; its meshes appear when `actor.ready` resolves (await it before the first frame to avoid a pop).
import { createCaiman } from './reptile/caiman.js'; import { createAnaconda } from './reptile/anaconda.js';
export const createReptile = (ctx, { species } = {}) => species === 'anaconda' ? createAnaconda(ctx) : createCaiman(ctx);
