import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { createLayout } from '../js/layout.js'; import { createGame } from '../js/sim/game.js'; import { sneak } from './bot.mjs';
// solids.json is what js/world/props.js reports for the wreck, the camps and the boat
test('the wreck, the crates and the boat do not wall anyone in', () => { const L = createLayout(); L.addSolids(JSON.parse(fs.readFileSync(new URL('solids.json', import.meta.url)))); const c = L.collide(L.start.x, L.start.z, .3); assert.ok(Math.hypot(c.x - L.start.x, c.z - L.start.z) < .5);
  for (const seed of [1, 4]) { const r = sneak(createGame(L, { seed, difficulty: 'Explorer' })); assert.ok(r.won, JSON.stringify(r)); } });
