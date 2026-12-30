import test from 'node:test';
import assert from 'node:assert/strict';
import { create, step, remember } from '../js/engine.js';
import { BEATS, REACT, temper, span, words } from '../js/story.js';

// Plays the story with a scripted player. act(s, ms) returns an event or null, asked every 100 ms.
function play(act = () => null, opts = {}, limit = 15 * 60e3) {
  const s = create(opts), said = [], beats = []; let ms = 0;
  const take = fx => { for (const f of fx) { if (f.type === 'say') said.push(f.text); if (f.type === 'beat') beats.push(f.id); } };
  while (ms < limit && !s.offer && s.ending !== 'held' && !(s.ending === 'night' && s.resting)) {
    const e = act(s, ms); if (e) take(step(s, e));
    take(step(s, { tick: 100 })); ms += 100;
    assert.ok(Number.isFinite(s.value) && s.value >= 0, 'value ' + s.value + ' in ' + s.beat);
  }
  return { s, said, beats, ms };
}
const every = (n, f) => (s, ms) => (ms % n === 0 && ms ? f(s, ms) : null);

test('doing nothing at all ends with the light on, in four to six minutes', () => {
  const r = play();
  assert.equal(r.s.ending, 'night');
  assert.ok(r.ms > 200e3 && r.ms < 390e3, r.ms / 1000 + 's');
});
test('gentle hands end with being held', () => {
  let down = false;
  const r = play((s, ms) => {
    if (s.beat === 'last' && !down) { down = true; step(s, { kind: 'press' }); return { kind: 'hold' }; }
    return ms % 26000 === 0 && ms ? { kind: 'stroke', at: s.value } : null;
  });
  assert.equal(r.s.ending, 'held'); assert.ok(r.said.includes('Oh. That’s you.')); assert.ok(r.said.at(-1).endsWith('it doesn’t'));
  assert.ok(r.said.some(t => t.startsWith('You did a thing')));
});
test('a quiet player who touched it once still gets there', () => {
  const r = play((s, ms) => (ms === 20000 ? { kind: 'tap' } : null));
  assert.equal(r.s.ending, 'held'); assert.ok(r.said.includes('Keep looking.'));
});
test('pushing ends in a circle, sooner', () => {
  const r = play(every(9000, () => ({ kind: 'push', amount: 4 })));
  assert.equal(r.s.ending, 'circle');
  assert.ok(r.beats.includes('circle')); assert.equal(temper(r.s), 'pushy');
});
test('a pushy player can still hold on', () => {
  const r = play((s, ms) => {
    if (s.beat === 'last' && !s.holding) { step(s, { kind: 'press' }); return { kind: 'hold' }; }
    return ms % 9000 === 0 && ms && s.value < 99 ? { kind: 'push' } : null;
  });
  assert.equal(r.s.ending, 'held'); assert.ok(r.said.some(t => t.endsWith('and now this.')));
});
test('moving the end opens it, whoever you are', () => {
  for (const as of ['gentle', 'pushy', 'patient', 'absent']) {
    const r = play((s, ms) => (s.beat === 'last' || s.beat === 'opening') && ms % 500 === 0 ? { kind: 'stretch', max: s.max + 12 } : null, { as, beat: 'ninetynine' });
    assert.equal(r.s.ending, 'open', as); assert.ok(r.s.value > 100);
  }
  const once = play(s => (s.beat === 'last' ? { kind: 'stretch', max: 110 } : null), { beat: 'ninetynine' });
  assert.equal(once.s.ending, 'open', 'one tug is enough, it helps');
});
test('the end will not move before ninety-nine', () => {
  const r = play((s, ms) => (s.value < 90 && ms % 5000 === 0 ? { kind: 'tug' } : null));
  assert.ok(!r.beats.includes('opening'));
});
test('leaving a lot means the light stays on, and coming back wakes it', () => {
  const r = play(every(60000, s => (s.value < 90 ? { kind: 'back', secs: 30 } : null)));
  assert.equal(r.s.ending, 'night');
  step(r.s, { kind: 'tap', night: 90 }); assert.equal(r.s.beat, 'wake');
  let g = 0; while (r.s.beat !== 'last' && g++ < 400) step(r.s, { tick: 100 });
  step(r.s, { kind: 'press' }); for (let i = 0; i < 40; i++) step(r.s, { tick: 100 });
  assert.equal(r.s.beat, 'held');
});
test('letting go at the end pauses it, but not for ever', () => {
  const s = create({ beat: 'last', as: 'gentle' }); for (let i = 0; i < 12; i++) step(s, { tick: 100 });
  step(s, { kind: 'press' }); step(s, { kind: 'hold' }); for (let i = 0; i < 40; i++) step(s, { tick: 100 });
  step(s, { kind: 'release' }); const t = s.cur.t; for (let i = 0; i < 30; i++) step(s, { tick: 100 });
  assert.equal(s.cur.t, t);
  for (let i = 0; i < 900 && !s.ending; i++) step(s, { tick: 100 });
  assert.equal(s.ending, 'held');
});
test('the second visit finishes the first one’s sentence', () => {
  const first = play((s) => (s.beat === 'last' && !s.holding ? (step(s, { kind: 'press' }), { kind: 'hold' }) : null), { as: 'gentle' });
  const mem = remember(first.s, 1); assert.equal(mem.held, true);
  const r = play((s) => (s.beat === 'last' && !s.holding ? (step(s, { kind: 'press' }), { kind: 'hold' }) : null), { as: 'gentle', memory: mem });
  assert.ok(r.said.includes('It says, “They hold on.”')); assert.ok(r.said.includes('It doesn’t hurt.'));
});
test('no monkey can break it', () => {
  const kinds = ['tap', 'push', 'pull', 'hold', 'stroke', 'tug', 'slide', 'type', 'back', 'wider', 'narrower', 'bounce', 'drop', 'press', 'release', 'air', 'stretch'];
  const ends = {};
  for (let seed = 1; seed <= 300; seed++) {
    let x = seed * 7919; const rnd = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const busy = rnd() * 0.12, fav = kinds[Math.floor(rnd() * kinds.length)];
    const r = play(s => {
      if (rnd() > busy) return null;
      const kind = rnd() < 0.5 ? fav : kinds[Math.floor(rnd() * kinds.length)];
      if (kind === 'stretch' && s.value < 99) return { kind: 'tug' };
      return { kind, at: rnd() * 100, amount: rnd() * 8, ratio: 0.7 + rnd() * 0.7, secs: rnd() * 40, rally: 2 };
    });
    assert.ok(r.s.ending, `seed ${seed} stuck in ${r.s.beat}`);
    ends[r.s.ending] = (ends[r.s.ending] ?? 0) + 1;
  }
  for (const e of ['held', 'circle', 'open']) assert.ok(ends[e] > 0, e + ' ' + JSON.stringify(ends));
});
test('the state survives JSON halfway through a sentence', () => {
  let s = create(); for (let i = 0; i < 900; i++) { step(s, { tick: 100 }); if (i % 50 === 0) { step(s, { kind: 'push' }); s = JSON.parse(JSON.stringify(s)); } }
  assert.ok(s.value > 20);
});
test('every way out of every beat leads somewhere, and the copy keeps its rules', () => {
  const seen = [];
  const walk = x => { if (typeof x === 'string') seen.push(x); else if (typeof x === 'function') { try { const v = x(create({ as: 'gentle' })); if (typeof v === 'string') seen.push(v); } catch {} } else if (x && typeof x === 'object') for (const v of Object.values(x)) walk(v); };
  walk(BEATS); walk(REACT);
  for (const b of Object.values(BEATS)) { if (typeof b.next === 'string') assert.ok(BEATS[b.next]); for (const d of b.doors ?? []) assert.ok(BEATS[d.go]); for (const l of b.lines) if (l.go) assert.ok(BEATS[l.go]); }
  for (const t of seen) assert.ok(!/[—–]/.test(t), t);
  assert.equal(span(292), '4 minutes, 52 seconds'); assert.equal(words(99), 'ninety-nine');
});
if (process.env.READ) test('read it aloud', () => { const r = play(process.env.READ === '1' ? undefined : (s, ms) => ({ gentle: ms % 30000 === 9000 ? { kind: 'stroke', at: s.value } : null, pushy: ms % 12000 === 9000 ? { kind: 'push' } : null }[process.env.READ])); console.log(r.said.join('\n'), '\n', r.ms / 1000, r.s.ending); });
