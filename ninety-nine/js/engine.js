// Pure story machine. State is plain JSON; step() advances it and returns what changed.
//   const s = create({ memory }); const fx = step(s, { tick: 16 }) or step(s, { kind: 'push', at: 42 })
import { BEATS, REACT, HEARD } from './story.js';

const ROOT = { beats: BEATS, react: REACT, heard: HEARD };
const KINDS = ['tap', 'push', 'pull', 'hold', 'stroke', 'tug', 'stretch', 'slide', 'type', 'back', 'wider', 'narrower', 'idle', 'bounce', 'drop', 'near'];
const HANDS = new Set(['tap', 'push', 'pull', 'hold', 'stroke', 'tug', 'stretch', 'slide', 'type', 'bounce', 'back']);
const zero = () => Object.fromEntries(KINDS.map(k => [k, 0]));
// It answers hands, but not every time: each answer makes the next one rarer, and it never cuts off a line you have not read yet.
const patience = s => 4200 + 1900 * Math.min(s.chat ?? 0, 9);
export const touched = s => [...HANDS].some(k => k !== 'back' && s.n[k] > 0);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const readTime = text => Math.max(1350, 850 + text.length * 47);

export function create({ memory = {}, beat = null, as = null } = {}) {
  const s = {
    beat: null, frames: [], cur: null, value: 0, v0: 0, v1: 0, vt: 0, vd: 1, drift: 0, offset: 0, max: 100, slack: 0,
    mood: 'system', pose: 'bar', status: '', text: '', clock: 0, quiet: 0, cool: 0, pending: null, used: {},
    n: zero(), local: zero(), marks: {}, at: 0, rally: 0, holding: false, holdT: 0, beatT: 0, away: 0, lastAway: 0, nightFor: 0, wakes: 0,
    ending: null, offer: null, resting: false, mem: { visits: 0, ending: null, value: 0, held: false, ...memory }, boot: [],
  };
  if (as === 'pushy') { s.n.push = 7; s.marks.push = 14; }
  if (as === 'gentle') { s.n.stroke = 2; s.n.hold = 2; s.marks.stroke = 23; s.marks.hold = 34; }
  if (as === 'patient') s.n.tap = 1;
  if (as === 'absent') { s.n.back = 3; s.away = 60; s.marks.back = 45; }
  if (beat === 'stillnight') s.ending = 'night'; if (beat === 'stillopen') s.ending = 'open';
  s.boot = enter(s, beat && BEATS[beat] ? beat : 'loading');
  return s;
}

const get = path => path.split('/').reduce((o, k) => o?.[k], ROOT);
const asLines = x => (Array.isArray(x) ? x : x?.lines ?? [x]);
const norm = l => (typeof l === 'string' || typeof l === 'function' ? { say: l } : l);
const val = (x, s) => (typeof x === 'function' ? x(s) : x);
const linesOf = f => asLines(get(f.path));

function aim(s, to, over) { s.v0 = s.value; s.v1 = to; s.vt = 0; s.vd = Math.max(1, over); }

function enter(s, id, fx = []) {
  const b = BEATS[id];
  s.beat = id; s.frames = [{ path: `beats/${id}/lines`, i: -1 }]; s.cur = null; s.local = zero(); s.resting = false; drop(s);
  s.drift = 0; s.beatT = 0; s.slack = b.holdy && s.holding ? 7000 : 0; s.cool = 0;
  if (id !== 'opening' && id !== 'open') s.max = 100;
  if (id !== 'stillopen') { s.value = Math.max(s.value, b.from); if (s.value > b.from + 8) s.value = b.from; }
  s.v0 = s.v1 = s.value; s.vt = s.vd = 1;
  s.pose = b.pose ?? 'bar'; s.mood = b.mood; s.status = b.status ?? '';
  fx.push({ type: 'beat', id });
  advance(s, fx);
  return fx;
}

// Forget something it meant to say, and leave the line for another time.
function drop(s) {
  const m = s.pending?.match(/^(.+\/react\/\w+|react\/\w+)\/(\d+)$/); s.pending = null;
  if (m && s.used[m[1]] === +m[2] + 1) s.used[m[1]]--;
}

function advance(s, fx) {
  for (let guard = 0; guard < 200; guard++) {
    const f = s.frames[s.frames.length - 1];
    if (!f) {
      s.cur = null;
      const next = val(BEATS[s.beat].next, s);
      if (next) return enter(s, next, fx);
      s.resting = true; return;
    }
    if (f.saved) { // coming back from an interruption
      const { cur, again } = f.saved; f.saved = null;
      if (!again && cur.t < cur.dur) { s.cur = cur; return; }
      if (again) f.i--;
    }
    f.i++;
    const lines = linesOf(f);
    if (f.i >= lines.length) { s.frames.pop(); continue; }
    const l = norm(lines[f.i]);
    if (l.if && !l.if(s)) continue;
    begin(s, l, f, lines.length, fx);
    return;
  }
  throw new Error('story does not settle in ' + s.beat);
}

function begin(s, l, f, count, fx) {
  const text = l.say ? val(l.say, s) : '';
  const speak = l.for ?? (text ? readTime(text) : 0);
  const dur = speak + (l.gap ?? (text ? 450 : 0)) + (l.wait ? (l.wait.brief && !touched(s) ? l.wait.brief : l.wait.ms) : 0);
  s.cur = { t: 0, dur, speak, wait: !!l.wait, say: !!text };
  if (l.pose) s.pose = l.pose;
  if (l.mood) s.mood = l.mood;
  if (l.status != null) s.status = val(l.status, s);
  if (l.drift != null) s.drift = l.drift;
  const b = BEATS[s.beat], main = s.frames.length === 1;
  if (l.to != null) aim(s, l.to, l.over ?? Math.min(dur, 3800) * 0.8);
  else if (main && !s.drift && b.to > b.from) aim(s, Math.max(s.value, b.from + (b.to - b.from) * ((f.i + 1) / count)), dur * 0.8);
  if (text) { s.text = text; fx.push({ type: 'say', text, dur: speak }); }
  if (l.clear) { s.text = ''; fx.push({ type: 'hush' }); }
  if (l.cue) { fx.push({ type: 'cue', cue: l.cue }); if (l.cue === 'forgive') { s.n.back = 0; s.away = 0; s.n.tap += 1; } }
  if (l.mark && s.marks[l.mark] != null) fx.push({ type: 'mark', at: s.marks[l.mark] });
  if (l.game) fx.push({ type: 'game', on: true });
  if (l.offer) { s.offer = l.offer; fx.push({ type: 'offer', offer: l.offer }); }
  if (l.end) { s.ending = l.end; fx.push({ type: 'ending', ending: l.end, held: s.holding }); }
}

const currentLine = s => { const f = s.frames[s.frames.length - 1]; return f && norm(linesOf(f)[f.i]); };

function interrupt(s, path, fx) {
  const f = s.frames[s.frames.length - 1];
  if (f && s.cur) f.saved = { cur: s.cur, again: s.cur.say && !s.cur.wait && s.cur.t < s.cur.speak * 0.6 };
  s.frames.push({ path, i: -1 });
  advance(s, fx);
}

function reaction(s, kind) {
  const b = BEATS[s.beat];
  if (b.quiet || (b.after && s.ending !== b.after)) return null; // `after`: no chatting until that ending has landed
  const own = b.react && kind in b.react;
  const base = own ? `beats/${s.beat}/react/${kind}` : `react/${kind}`;
  const list = get(base); if (!list) return null;
  for (let i = s.used[base] ?? 0; i < list.length; i++) {
    const v = list[i];
    if (v && v.if && !v.if(s)) continue;
    s.used[base] = i + 1;
    return `${base}/${i}`;
  }
  return null;
}

export function step(s, e) {
  const fx = [];
  if (s.boot.length) fx.push(...s.boot.splice(0));
  if (e.tick != null) tick(s, e.tick, fx); else input(s, e, fx);
  return fx;
}

function tick(s, dt, fx) {
  s.clock += dt; s.beatT += dt; s.cool = Math.max(0, s.cool - dt); s.quiet += dt;
  if (s.vt < s.vd) {
    s.vt = Math.min(s.vd, s.vt + dt); const k = s.vt / s.vd;
    s.value = s.v0 + (s.v1 - s.v0) * (k * k * (3 - 2 * k));
  }
  s.value += (s.drift * dt) / 1000;
  s.offset *= Math.exp(-dt / 2600);
  if (s.quiet > 32000 && !s.resting && s.cur && !s.cur.wait && s.frames.length === 1) {
    const p = s.cool <= 0 && !s.pending && reaction(s, 'idle');
    if (p) { s.quiet = 0; s.n.idle++; s.pending = p; }
  }
  if (s.holding) s.holdT += dt;
  if (s.holding && s.holdT > 1500 && s.beatT > 2600) { const d = BEATS[s.beat].doors?.find(d => d.on === 'hold'); if (d) { enter(s, d.go, fx); return; } }
  const l = s.cur && currentLine(s);
  if (l?.live && l.status) s.status = val(l.status, s);
  s.pendT = s.pending ? (s.pendT ?? 0) + dt : 0;
  if (s.pendT > 4500 && !s.resting) drop(s); // too late, the moment has gone
  if (s.pending && s.cur && s.cool <= 0 && (!s.cur.say || s.cur.t > Math.max(900, s.cur.speak * 0.62)) && (s.cur.wait || s.frames.length === 1)) {
    const p = s.pending; s.pending = null; s.cool = 4200; s.chat = (s.chat ?? 0) + 1; s.chatAt = s.clock; interrupt(s, p, fx); return;
  }
  if (!s.cur) {
    if (s.resting && s.pending) { const p = s.pending; s.pending = null; s.cool = 2500; s.resting = false; s.frames = []; interrupt(s, p, fx); }
    return;
  }
  // The last percent only moves while you hold it. If you let go it waits a little, then goes anyway.
  if (BEATS[s.beat].holdy && !s.holding && s.slack > 0) { s.slack -= dt; s.vt = Math.max(0, s.vt - dt); return; }
  s.cur.t += dt;
  if (s.cur.t < s.cur.dur) return;
  if (l?.game) fx.push({ type: 'game', on: false });
  if (l?.go) { enter(s, l.go, fx); return; }
  if (l?.wait?.on.none) { const f = s.frames[s.frames.length - 1]; s.frames.push({ path: `${f.path}/${f.i}/wait/on/none`, i: -1 }); }
  advance(s, fx);
}

function input(s, e, fx) {
  const k = e.kind;
  if (k === 'press') { s.holding = true; s.holdT = 0; s.quiet = 0; return; }
  if (k === 'release') { s.holding = false; return; }
  if (k === 'air') { s.quiet = 0; return; }
  if (!KINDS.includes(k)) return;
  if (k === 'push' || k === 'pull' || k === 'stroke') s.holdT = -1e9; // that hand is doing something else
  s.n[k]++; s.local[k]++; if (k !== 'idle') s.quiet = 0;
  s.at = e.at ?? s.value;
  if (['push', 'hold', 'stroke', 'back'].includes(k) && s.marks[k] == null && s.value > 9 && s.value < 90) s.marks[k] = Math.round(s.value);
  if (k === 'back') { s.lastAway = e.secs ?? 1; s.away += s.lastAway; }
  if (k === 'bounce') s.rally = Math.max(s.rally, e.rally ?? 1);
  if (k === 'stretch') s.max = Math.max(s.max, e.max ?? s.max + 10);
  if (s.value < 99) {
    if (k === 'push') s.offset = clamp(s.offset + (e.amount ?? 3), 0, 98.4 - s.value);
    if (k === 'pull') s.offset = clamp(s.offset - (e.amount ?? 5), -s.value * 0.6, 0);
    if (k === 'wider' || k === 'narrower') s.offset = clamp(s.value / (e.ratio ?? 1) - s.value, -s.value * 0.5, 98 - s.value);
    if (k === 'drop') { s.offset = -1.5; }
  }
  // Pushing really does make its life shorter. Pulling buys a moment.
  if (s.cur && !s.cur.wait && !BEATS[s.beat].quiet) {
    if (k === 'push' && !s.cur.pushed && !currentLine(s)?.keep) { s.cur.pushed = true; s.cur.t += s.cur.dur * 0.4; } // once a line, so it stays readable
    if (k === 'pull') s.cur.t = Math.max(0, s.cur.t - s.cur.dur * 0.25);
  }
  for (const d of BEATS[s.beat].doors ?? []) {
    if ((d.on === k || (d.on === 'any' && HANDS.has(k))) && s.beatT >= (d.after ?? 0) && (!d.if || d.if(s))) {
      if (d.go === 'wake') { s.nightFor = e.night ?? s.nightFor; s.wakes++; s.ending = null; }
      if (d.go === 'opening' && k === 'stretch') s.max = Math.max(s.max, 101);
      enter(s, d.go, fx); return;
    }
  }
  const l = s.cur && currentLine(s);
  if (l?.wait) {
    const on = l.wait.on, key = on[k] ? k : on.any && k !== 'back' && HANDS.has(k) ? 'any' : null;
    if (key && s.cur.t > 250) { const f = s.frames[s.frames.length - 1]; s.frames.push({ path: `${f.path}/${f.i}/wait/on/${key}`, i: -1 }); s.cool = 2500; advance(s, fx); return; }
  }
  if (k === 'type' && e.word && HEARD[e.word] && !s.used['w' + e.word]) { s.used['w' + e.word] = 1; s.pending = `heard/${e.word}`; return; }
  if (k === 'back' || k === 'wider' || k === 'narrower') { const p = reaction(s, k); if (p) { drop(s); s.pending = p; s.pendT = 0; } return; }
  const fresh = s.n[k] === 1 || BEATS[s.beat].from >= 99; // the first time for anything, and everything at the end, gets an answer
  if (s.cool <= 0 && !s.pending && (fresh || s.clock - (s.chatAt ?? -1e9) > patience(s))) s.pending = reaction(s, k);
}

// What the number under the bar should read.
export const shown = s => (s.beat === 'opening' || s.max > 100 && s.beat !== 'open' ? (s.value * 100) / s.max : s.value + s.offset);
// What to remember for the next visit.
export const remember = (s, now) => ({
  visits: (s.mem.visits ?? 0) + 1, ending: s.ending, value: Math.round(s.value), held: s.ending === 'held' ? s.heldAtEnd ?? s.holding : false, when: now,
  seen: [...new Set([...(s.mem.seen ?? []), ...(s.ending ? [s.ending] : [])])],
});
