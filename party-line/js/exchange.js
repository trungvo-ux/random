// The exchange itself: who rings, who is plugged to whom, whose line it is. Time comes in through tick(dt); events come out of drain(). No DOM.
import { IDS, PEOPLE } from './people.js';
import { CALLS, EXTRA, pairLines, partyLines, selfLines, dawnScene, freshLog } from './night.js';
import { pairKey } from './pairs.js';
import { timeline, muffle } from './voice.js';
export const CORDS = 5, HOLES = 2, HURT = 40;

export class Exchange {
  constructor(s = {}) {
    this.plugs = Array.from({ length: CORDS * 2 }, (_, i) => ({ i, cord: i >> 1, at: null }));
    this.t = 0; this.mode = s.mode === 'dawn' ? 'free' : s.mode || 'idle'; // idle, night, dawn, free
    this.next = Math.min(CALLS.length, Math.max(0, s.next | 0)); this.wait = 1.2; this.calls = {}; // who -> { ask, want, since, state: ring|answered }
    this.log = { ...freshLog(), ...(s.log && typeof s.log === 'object' ? s.log : {}) }; if (!this.log.pairs) this.log.pairs = {};
    this.listen = s.listen !== false; this.met = {}; this.scenes = []; this.cur = null; this.gap = 0; this.events = []; this.idle = 0; this.salt = s.salt | 0; this.talks = s.talks | 0; this.candid = {}; this.dawn = null; this.done = new Set(); this.stamp = {};
    for (const who of Array.isArray(s.pending) ? s.pending : []) { const c = CALLS.find(c => c.who === who); if (c && this.mode === 'night') this.calls[who] = { ...c, since: 0, state: 'ring' }; }
  }
  save() { return { mode: this.mode, next: this.next, log: this.log, listen: this.listen, salt: this.salt, talks: this.talks, pending: Object.keys(this.calls) }; }
  emit(type, d = {}) { this.events.push({ type, ...d }); }
  drain() { const e = this.events; this.events = []; return e; }
  start() { this.mode = 'night'; this.next = 0; this.wait = 1.1; this.log = freshLog(); this.calls = {}; this.scenes = []; this.stop(); this.idle = 0; this.dawn = null; this.salt++; this.candid = {}; }
  free() { this.mode = 'free'; this.wait = 5; this.dawn = null; this.idle = 0; }
  // ---- board queries
  used(id) { return this.plugs.filter(p => p.at?.id === id); }
  hole(id) { const u = this.used(id).map(p => p.at.hole); for (let h = 0; h < HOLES; h++) if (!u.includes(h)) return h; return -1; }
  groups() { // connected sets of people, newest last
    const par = {}, f = x => par[x] === x ? x : f(par[x]), edges = [];
    for (let c = 0; c < CORDS; c++) { const a = this.plugs[c * 2].at, b = this.plugs[c * 2 + 1].at; if (a && b) { edges.push([a.id, b.id, c]); for (const x of [a.id, b.id]) par[x] ??= x; } }
    for (const [a, b] of edges) par[f(a)] = f(b);
    const g = {}; for (const x of Object.keys(par)) (g[f(x)] ||= []).push(x);
    return Object.values(g).map(ids => { ids.sort((a, b) => (this.stamp[a] || 0) - (this.stamp[b] || 0)); return { ids, key: [...ids].sort().join(' '), cords: edges.filter(e => ids.includes(e[0])).map(e => e[2]) }; });
  }
  busy(id) { return this.scenes.some(s => s.ids.includes(id)); }
  // ---- hands
  plug(i, id, hole = this.hole(id)) {
    const p = this.plugs[i]; if (!p || !IDS.includes(id) || hole < 0 || this.used(id).some(q => q !== p && q.at.hole === hole)) return false;
    if (p.at) this.unplug(i); this.idle = 0; if (!this.used(id).length) this.stamp[id] = this.t + i * 1e-6; p.at = { id, hole }; this.emit('plug', { i, id, hole });
    const c = this.calls[id], g = this.groups().find(g => g.ids.includes(id));
    if (c?.state === 'ring') { c.state = 'answered'; this.emit('answer', { id }); }
    if (g) this.connect(g);
    else if (this.mode !== 'dawn' && !this.busy(id)) {
      const P = PEOPLE[id], late = c && this.t - c.since > HURT, lines = c ? [...(late ? [P.hurt] : []), ...c.ask] : [P.idle[(this.salt + this.talks) % P.idle.length]];
      this.scenes.unshift({ kind: 'answer', ids: [id], lines: lines.map(text => ({ who: id, text })), n: 0 }); this.stop();
    }
    return true;
  }
  unplug(i) {
    const p = this.plugs[i]; if (!p?.at) return; const { id } = p.at; p.at = null; this.idle = 0; this.emit('unplug', { i, id });
    const keys = this.groups().map(g => g.key); this.done = new Set([...this.done].filter(k => keys.includes(k)));
    for (const s of [...this.scenes]) if (s.kind === 'talk' ? !keys.includes(s.key) : s.kind === 'answer' && !this.used(s.ids[0]).length) this.drop(s, true);
    for (const g of this.groups()) if (!this.done.has(g.key) && !this.scenes.some(s => s.key === g.key)) this.done.add(g.key); // what is left of a party has already met
    const c = this.calls[id]; if (c?.state === 'answered' && !this.used(id).length) { c.state = 'ring'; c.since = this.t; this.emit('ring', { id, again: true }); }
  }
  setListen(on) {
    if (this.listen === on) return; this.listen = on; this.idle = 0; this.emit('key', { on }); const s = this.scenes[0];
    if (!on && s?.kind === 'talk' && s.noticed && !this.candid[s.noticed]) { this.candid[s.noticed] = 1; s.lines.splice(s.n, 0, { who: s.noticed, text: PEOPLE[s.noticed].candid, leak: true }); }
    if (this.cur && !this.cur.leak && s?.kind === 'talk') { this.cur.heard = on; this.emit('heard', { on }); }
  }
  connect(g) {
    if (this.mode === 'dawn' || this.done.has(g.key) || this.scenes.some(s => s.key === g.key)) return;
    for (const s of [...this.scenes]) if (s.ids.some(x => g.ids.includes(x))) this.drop(s, false);
    let lines; const k = g.ids.length === 2 ? pairKey(...g.ids) : null, n = k ? this.log.pairs[k] || 0 : 0;
    if (g.ids.length === 1) { lines = selfLines(g.ids[0]); this.log.selfs++; }
    else if (k) { lines = pairLines(...k.split(' '), n, this.salt); this.log.pairs[k] = n + 1; this.log.last = [...g.ids]; }
    else { lines = partyLines(g.ids, this.talks); this.log.parties++; }
    this.log.total++; this.talks++; let right = false;
    for (const id of g.ids) if (this.calls[id]) { right ||= g.ids.includes(this.calls[id].want); delete this.calls[id]; }
    this.scenes.push({ kind: 'talk', ids: [...g.ids], key: g.key, lines: [...lines], n: 0, count: this.talks }); this.emit('connect', { ids: g.ids, right, first: !n });
  }
  drop(s, cut) { const i = this.scenes.indexOf(s); if (i < 0) return; this.scenes.splice(i, 1); if (!i || this.cur?.scene === s) this.stop(); if (s.kind === 'talk') { this.done.add(s.key); if (cut) this.emit('cut', { ids: s.ids }); this.wait = Math.max(this.wait, 2.2); } }
  stop() { if (this.cur) this.emit('hush'); this.cur = null; this.gap = .3; }
  // ---- time
  tick(dt) {
    if (!(dt > 0)) return; dt = Math.min(dt, .25); this.t += dt; this.idle += dt; this.speak(dt); if (this.mode === 'night' || this.mode === 'free') this.ringer(dt);
  }
  speak(dt) {
    if (this.cur) { this.cur.t += dt; if (this.cur.t < this.cur.dur) return; const s = this.cur.scene; this.cur = null; this.emit('lineEnd'); this.gap = .32; if (s.n >= s.lines.length) this.finish(s); return; }
    if ((this.gap -= dt) > 0 || !this.scenes.length) return;
    this.scenes.sort((a, b) => (a.kind === 'talk') - (b.kind === 'talk')); const s = this.scenes[0], l = s.lines[s.n++]; if (!l) { this.finish(s); return; }
    if (s.kind === 'talk' && this.listen && s.n === 2 && s.count % 3 === 2 && !s.noticed && s.lines.length > 2) { const w = s.ids[(this.salt + s.count) % s.ids.length]; s.noticed = w; s.lines.splice(s.n, 0, { who: w, text: PEOPLE[w].notice, notice: true }); }
    if (s.kind === 'talk' && !this.listen && s.n === s.lines.length && !s.leaked && !s.noticed) { s.leaked = 1; const w = s.ids.find(x => !this.candid[x]); if (w && s.count % 2 === 0) { this.candid[w] = 1; s.lines.push({ who: w, text: PEOPLE[w].candid, leak: true }); } }
    const heard = s.kind !== 'talk' || this.listen || !!l.leak, tl = timeline(l.text, PEOPLE[l.who].voice.rate);
    this.cur = { ...l, scene: s, t: 0, tl, dur: tl.dur + .55, heard, to: s.ids.filter(x => x !== l.who), kind: s.kind, muffled: muffle(l.text), turn: s.n }; this.emit('line', this.cur);
    if (s.kind === 'talk') this.listen ? this.log.heard++ : this.log.unheard++;
  }
  finish(s) {
    const i = this.scenes.indexOf(s); if (i >= 0) this.scenes.splice(i, 1);
    if (s.kind === 'talk') { this.done.add(s.key); this.emit('clear', { ids: s.ids }); this.wait = Math.max(this.wait, this.mode === 'free' ? 4 : 1.8); }
    if (s.kind === 'dawn') { this.emit('dawned', { dawn: this.dawn }); }
  }
  ringer(dt) {
    const pend = Object.values(this.calls), old = pend.length ? this.t - Math.min(...pend.map(c => c.since)) : 0;
    for (const c of pend) if (c.state === 'ring' && !c.hurt && this.t - c.since > HURT) { c.hurt = true; this.emit('hurt', { id: c.who }); }
    if (this.mode === 'night' && this.idle > 150) return this.toDawn(); // nobody at the board: morning comes anyway
    if (this.scenes.some(s => s.kind === 'talk') || pend.length > 1 || (pend.length === 1 && old < 30)) return;
    if ((this.wait -= dt) > 0) return;
    if (this.mode === 'night' && this.next >= CALLS.length) { if (!pend.length) this.toDawn(); return; }
    let c;
    if (this.mode === 'night') c = CALLS[this.next]; else { const pool = EXTRA.filter(e => !this.calls[e[0]] && !this.busy(e[0])); const e = pool[(this.salt * 5 + this.talks * 7 + (this.t | 0)) % pool.length]; if (!e) return; c = { who: e[0], ask: [e[1]] }; }
    if (this.calls[c.who] || this.busy(c.who)) { this.wait = 1.5; return; }
    if (this.mode === 'night') this.next++;
    for (const p of this.used(c.who)) this.eject(p.cord);
    if (!this.plugs.some(p => !p.at && !this.plugs[p.i ^ 1].at)) { const g = this.groups().find(g => this.done.has(g.key)); this.eject(g ? g.cords[0] : this.plugs.find(p => !this.busy(p.at?.id))?.cord ?? 0); }
    this.calls[c.who] = { ...c, since: this.t, state: 'ring' }; this.wait = 2; this.emit('ring', { id: c.who, n: this.next });
  }
  eject(cord) { const i = this.idle; for (const p of [this.plugs[cord * 2], this.plugs[cord * 2 + 1]]) if (p.at) { this.unplug(p.i); this.emit('eject', { i: p.i }); } this.idle = i; }
  toDawn(forced) {
    this.mode = 'dawn'; this.calls = {}; this.scenes = []; this.stop(); this.dawn = dawnScene(this.log, forced); for (let c = 0; c < CORDS; c++) this.eject(c);
    const [a, b] = this.dawn.pair; this.plugs[0].at = { id: a, hole: 0 }; this.plugs[1].at = { id: b, hole: a === b ? 1 : 0 }; this.gap = 2.6;
    this.scenes.push({ kind: 'dawn', ids: [...new Set(this.dawn.lines.map(l => l.who))], lines: [...this.dawn.lines], n: 0 }); this.emit('dawn', { dawn: this.dawn });
  }
  hours() { return this.mode === 'night' ? Math.min(1, (this.next - (Object.keys(this.calls).length ? 1 : 0)) / CALLS.length) : this.mode === 'dawn' || this.mode === 'free' ? 1 : 0; }
}
