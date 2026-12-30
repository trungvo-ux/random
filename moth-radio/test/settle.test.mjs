import test from 'node:test'; import assert from 'node:assert/strict'; import { settle, settings, reception, HI } from '../js/tuning.js';
test('letting go near a station leans on it, letting go in the gap does not', () => { assert.equal(settle(19.8), 17); assert.equal(settle(17.05), null); assert.equal(settle(49.25), null); assert.equal(settle(49.8), null); });
test('settings survive rubbish', () => { for (const v of [null, 3, [], {}, { pos: 'x', presets: null, light: 5, latched: 9 }]) { const s = settings(v); assert.ok(s.pos >= 0 && s.pos <= HI && s.light <= 1 && s.presets.length === 5 && s.latched === -1); } assert.equal(settings({ pos: 40 }).pos, 40); });
test('a new radio is found on a station', () => { const r = reception(settings({}).pos); assert.ok(r.g[r.best] > .9); });
