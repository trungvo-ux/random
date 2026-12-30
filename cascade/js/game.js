// The rules of the table. No DOM, no clock, no randomness you did not hand it: step() it and drain `events`.
import * as T from './table.js';
import { makeBody, makeFlippers, tick, TICK, G } from './physics.js';
import { Cascade, review, spec, CLASS, ID, INLINE } from './cascade.js';

const { CX, R } = T;
export const COLORS = {
  tomato: { soft: 1.35 }, gold: { pay: 1.5 }, cornflowerblue: { weight: .82 }, hotpink: { kick: 1.2 }, papayawhip: { weight: .92, soft: 1.15 },
};
const INHERITS = ['border-radius', 'opacity', 'z-index', 'filter', 'mix-blend-mode', 'background', 'transition', 'margin', 'overflow'];

// Tickets: small missions, one at a time. `on` returns how much a hit counts towards `n`.
export const TICKETS = [
  { say: 'Hit 5 bumpers. They have opinions', n: 5, on: (g, e) => e.k === 'bumper' },
  { say: 'Client wants 2 ramps', n: 2, on: (g, e) => e.k === 'ramp' },
  { say: 'Hit 5 bumpers while square', n: 5, on: (g, e) => e.k === 'bumper' && g.css.is('border-radius', '0') },
  { say: 'Hit 2 targets at opacity .15', n: 2, on: (g, e) => e.k === 'target' && g.css.is('opacity', '.15') },
  { say: 'Drop a fixed ball on purpose', n: 1, on: (g, e) => e.k === 'unfix' && e.early },
  { say: 'Use !important. Feel bad', n: 1, on: (g, e) => e.k === 'important' },
  { say: 'Run an orbit while floating', n: 1, on: (g, e) => e.k === 'orbit' && e.floating },
  { say: 'Have 5 live declarations', n: 1, on: g => g.css.list.filter(d => d.state === 'live').length >= 5 },
  { say: 'Slap both slingshots, 6 times', n: 6, on: (g, e) => e.k === 'sling' },
];

// The first three quarters of the plunger is the delicate part: that is where the four lanes are. The rest is just hard.
// Each lane has a detent, a notch the plunger settles into, so a release that is nearly right is right.
export const SKILL = [.59, .445, .3, .155], NOTCH = .05;
export const notch = p => SKILL.findIndex(s => Math.abs(p - s) <= NOTCH);
export const plunge = p => { const n = notch(p); if (n >= 0) p = SKILL[n]; return p < .75 ? 1370 + p / .75 * 110 : 1480 + (p - .75) * 1900; };

export class Game {
  constructor({ rnd = Math.random, inherited = [], balls = 3 } = {}) {
    this.rnd = rnd; this.balls = balls; this.colliders = T.buildColliders(); this.by = Object.fromEntries(this.colliders.filter(c => c.id).map(c => [c.id, c]));
    this.flippers = makeFlippers(); this.bodies = []; this.events = []; this.lastSheet = inherited; this.pointer = null; this.flash = {}; this.reset('attract');
  }
  reset(phase) {
    Object.assign(this, { phase, t: 0, score: 0, ball: 0, auto: [0, 0, 0, 0], margin: [0, 0, 0, 0, 0, 0], flex: [0, 0, 0, 0], done: { auto: 0, margin: 0, flex: 0 }, wizard: false,
      scroll: 0, combo: 0, comboT: 0, save: 0, tiltM: 0, tilted: false, pull: 0, pulling: false, ticket: 0, ticketN: 0, ticketsDone: 0, bodies: [], css: new Cascade(), stats: {}, replayAt: ID * 3, sheets: [] });
    for (const c of this.colliders) c.on = true; for (const f of this.flippers) f.held = false;
  }
  emit(k, o = {}) { const e = { k, ...o }; this.events.push(e); return e; }
  drain() { const e = this.events; this.events = []; return e; }

  start() { this.reset('serve'); this.emit('start'); this.nextBall(); }
  nextBall() {
    this.ball++; this.css = new Cascade(); this.stats = { time: 0, top: 0 }; this.tilted = false; this.tiltM = 0; this.save = 0; this.scroll = 0; this.pull = 0; this.combo = 0; this.saves = 0;
    this.skill = Math.floor(this.rnd() * 4); this.skillOn = true; this.serve(); this.emit('serve', { ball: this.ball });
  }
  serve(auto = false) { this.bodies = this.bodies.filter(b => !b.dead); this.bodies.push(makeBody(T.LANE_X, T.LANE_Y, { id: 'b' + (this.bid = (this.bid || 0) + 1), lane: true, auto: auto ? .5 : 0 })); this.phase = 'serve'; }

  // ---- hands -------------------------------------------------------------------------------------------------
  flip(i, held) {
    const f = this.flippers[i]; if (this.phase === 'center') { if (held) this.shim(i ? 1 : -1); return; }
    if (this.tilted || (this.phase !== 'play' && this.phase !== 'serve')) held = false; if (f.held === held) return; f.held = held; this.emit(held ? 'flip' : 'unflip', { i });
    if (!held) return; const rot = a => { i ? a.unshift(a.pop()) : a.push(a.shift()); }; rot(this.auto); rot(this.margin);
    for (const b of this.bodies) if (b.fixed && b.fixed.t > .35) this.unfix(b, true);
  }
  plunger(down) { if (this.phase !== 'serve') { this.pulling = false; return; } const b = this.bodies.find(b => b.lane); if (!down && this.pulling && b && b.y > 880) { b.vy = -plunge(this.pull); this.emit('plunge', { pull: this.pull }); } this.pulling = down && !!b; if (!down) this.pull = 0; }
  nudge(dx, dy = -1) {
    if (this.phase === 'center') { this.shim(Math.sign(dx)); return; } if (this.phase !== 'play' || this.tilted) return; this.tiltM += 1;
    for (const b of this.bodies) if (!b.ghost) { b.vx += dx * 130; b.vy += dy * 120; } this.emit('nudge', { dx, dy, warn: this.tiltM > 2.4 });
    if (this.tiltM > 3.9) { this.tilted = true; this.stats.tilt = true; this.save = 0; for (const f of this.flippers) f.held = false; this.emit('tilt'); }
  }
  canGrab(x, y) { return this.phase === 'play' && this.css.is('cursor', 'grab') ? this.bodies.find(b => !b.ghost && (x === undefined || Math.hypot(b.x - x, b.y - y) < 46)) : null; }
  grab(x, y) { const b = this.canGrab(x, y); if (!b) return false; this.css.apply('cursor', 'grabbing'); b.hand = { x: b.x, y: b.y, t: 0 }; this.emit('grab', { x: b.x, y: b.y }); return b; }
  dragTo(x, y) { const b = this.bodies.find(b => b.hand); if (b) { b.hand.x = x; b.hand.y = y; } return !!b; }
  drop() { const b = this.bodies.find(b => b.hand); if (!b) return; b.hand = null; this.css.end('cursor'); const v = Math.hypot(b.vx, b.vy); if (v > 1500) { b.vx *= 1500 / v; b.vy *= 1500 / v; } this.emit('drop'); }

  // ---- money -------------------------------------------------------------------------------------------------
  get mult() { return 2 ** Math.min(2, this.css.locks) * (this.css.is('mix-blend-mode', 'multiply') ? 2 : 1) * (this.bodies.length > 1 ? 2 : 1) * (COLORS[this.css.value('background')]?.pay || 1); }
  pay(n, x, y, quiet) {
    const hover = this.pointer && Math.hypot(this.pointer.x - x, this.pointer.y - y) < 62, got = Math.round(n * this.mult * (hover ? 2 : 1)); this.score += got;
    this.combo = this.comboT > 0 ? Math.min(this.combo + 1, 15) : 0; this.comboT = 1.6; if (!quiet) this.emit('pay', { n: got, x, y, hover, combo: this.combo });
    if (this.score >= this.replayAt) { this.replayAt *= 4; this.balls++; this.emit('replay'); } return got;
  }
  declare(prop, value, x, y) { const d = this.css.apply(prop, value); this.emit('declare', { d, x, y, lost: d.state !== 'live' }); return d.state === 'live'; }
  note(k, o) { const e = this.emit(k, o), t = TICKETS[this.ticket % TICKETS.length]; if (this.phase !== 'play' && k !== 'plunge') return e;
    if (t.on(this, e)) { this.ticketN++; this.emit('ticket', { n: this.ticketN, of: t.n }); if (this.ticketN >= t.n) { this.ticketN = 0; this.ticket++; this.ticketsDone++; this.pay(CLASS * 40, CX, 640); this.emit('shipped', { say: t.say }); } } return e; }
  get ticketNow() { return TICKETS[this.ticket % TICKETS.length]; }

  // ---- contacts ----------------------------------------------------------------------------------------------
  hit(b, c, v, nx, ny) {
    const x = b.x - nx * b.r, y = b.y - ny * b.r;
    if (this.phase === 'review' || this.phase === 'over') return;
    const kick = p => { const s = p * (b.heavy ? .62 : 1) * (COLORS[this.css.value('background')]?.kick || 1), vn = b.vx * nx + b.vy * ny; if (vn < s) { b.vx += nx * (s - vn); b.vy += ny * (s - vn); } };
    if (c.bumper) {
      if (v < 20 || this.tilted) return; kick(640); const m = c.bumper; this.flash[m.id] = this.t; this.note('bumper', { id: m.id, x, y, nx, ny, v }); this.pay(20, x, y);
      if (m.id === 'rotate') { const now = parseInt(this.css.value('rotate')) || 0; this.declare('rotate', Math.max(-30, Math.min(30, now + (nx < 0 ? 15 : -15))) + 'deg', x, y); } else this.declare(m.prop, m.value, x, y);
    } else if (c.sling) {
      if (v < 55 || this.tilted) return; kick(560); this.flash[c.id] = this.t; this.note('sling', { id: c.id, x, y, v }); this.pay(12, x, y); const k = Object.keys(COLORS); this.declare('background', k[(this.paint = (this.paint ?? -1) + 1) % k.length], x, y);
    } else if (c.target) {
      if (v < 60 || this.tilted || this.t - (this.flash[c.id] ?? -9) < .25) return; this.flash[c.id] = this.t; this.note('target', { id: c.id, x, y, v }); this.target(c, x, y);
    } else if (v > 90) this.emit('wall', { v, x, y, rubber: !!c.rubber, flipper: c.side });
  }
  target(c, x, y) {
    if (c.drop) { const i = +c.id[4]; c.on = false; this.flex[i] = 1; this.pay(CLASS, x, y); this.emit('dropped', { i });
      if (this.flex.every(Boolean)) { this.pay(CLASS * 10, x, y); this.qualify('flex'); this.flexT = 1.2; this.split(this.bodies.find(b => Math.hypot(b.x - x, b.y - y) < 40) || this.bodies[0]); } return; }
    this.pay(CLASS, x, y);
    if (c.id === 'important') { const d = this.css.lock(); if (d) { this.note('important', { d }); this.pay(CLASS * 3, x, y); } else this.emit('nothing', { say: 'nothing left to shout' }); }
    else if (c.id === 'grab') this.declare('cursor', 'grab', x, y);
    else if (c.id === 'inherit') this.inherit(x, y);
    else { const s = T.STANDUPS.find(s => s.id === c.id); this.declare(s.prop, s.value, x, y); }
  }
  inherit(x, y) { const from = this.lastSheet.filter(d => INHERITS.includes(d.prop)).slice(-3); if (!from.length) { this.emit('nothing', { say: 'inherit: nobody came before you' }); return; } this.emit('inherit', { n: from.length }); from.forEach(d => this.declare(d.prop, d.value, x, y)); }
  qualify(k) {
    if (this.wizard) return; this.done[k] = 1; this.emit('qualify', { what: k }); this.pay(CLASS * 30, CX, 470);
    if (this.done.auto && this.done.margin && this.done.flex) { this.wizard = true; this.by.important.on = false; this.emit('wizard'); }
  }
  /** display: flex. One ball becomes three children, evenly spaced, whether they like it or not. */
  split(b) {
    if (!b || b.ghost && !b.fixed) return; if (!this.declare('display', 'flex', b.x, b.y)) return; this.stats.flex = true; b.fixed = null; b.ghost = false; this.save = Math.max(this.save, 9);
    const need = 3 - this.bodies.length; const y = 600; const all = [b]; for (let i = 0; i < need; i++) all.push(makeBody(b.x, b.y, { id: 'b' + ++this.bid })); this.bodies.push(...all.slice(1));
    this.bodies.forEach((o, i) => { if (o.rail || o.lane) return; o.ghost = true; o.flexing = { t: 0, x0: o.x, y0: o.y, x: 131 + i * 120, y }; });
  }
  unfix(b, early) {
    const p = this.free(b.x, b.y, b.r + 2); b.x = p.x; b.y = p.y; b.fixed = null; b.ghost = false; b.vx = 0; b.vy = 120; this.css.end('position'); this.note('unfix', { early, x: b.x, y: b.y }); if (early) this.pay(CLASS * 4, b.x, b.y);
  }
  isFree(x, y, r) {
    if (x < 23 + r || x > 479 - r || y < 40 || y > 900 || y < 270 && Math.hypot(x - T.DOME.x, y - T.DOME.y) > T.DOME.r - r) return false;
    for (const s of T.SOLIDS) { let inn = false; for (let i = 0, j = s.length - 1; i < s.length; j = i++) { const [ax, ay] = s[i], [bx, by] = s[j]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) inn = !inn; } if (inn) return false; }
    for (const c of this.colliders) if (c.on) { if (c.k === 'circ' && Math.hypot(x - c.x, y - c.y) < c.r + r) return false;
      if (c.k === 'seg') { const t = Math.max(0, Math.min(c.len, (x - c.ax) * c.ux + (y - c.ay) * c.uy)); if (Math.hypot(x - c.ax - c.ux * t, y - c.ay - c.uy * t) < c.rad + r) return false; } }
    return true;
  }
  free(x, y, r) { for (let d = 0; d < 260; d += 6) for (let i = 0; i < (d ? 14 : 1); i++) { const px = x + Math.cos(i * .449) * d, py = y + Math.sin(i * .449) * d; if (this.isFree(px, py, r)) return { x: px, y: py }; } return { x: CX, y: 600 }; }

  // ---- time --------------------------------------------------------------------------------------------------
  step() {
    const dt = TICK; this.t += dt; const { css } = this;
    if (this.phase === 'attract') return; if (this.phase === 'center') { this.centering(dt); return; } if (this.phase === 'review' || this.phase === 'over') { this.scroll *= 1 - 9 * dt; if (Math.abs(this.scroll) < .2) this.scroll = 0; for (const f of this.flippers) { f.held = false; f.step(dt); } return; }
    if (this.comboT > 0) this.comboT -= dt; if (this.tiltM > 0) this.tiltM = Math.max(0, this.tiltM - dt * .55);
    if (this.phase === 'play') { this.stats.time += dt; if (this.save > 0) this.save -= dt; for (const d of css.tick(dt) || []) this.emit('worn', { d }); }
    if (this.wizard) { const open = this.t % 4 < 3; if (open || !this.bodies.some(b => Math.abs(b.x - CX) < 42 && b.y > 420 && b.y < 535)) this.by.important.on = !open; }
    if (this.pulling) { const was = notch(this.pull); this.pull = Math.min(1, this.pull + dt / 1.5); const n = notch(this.pull); if (n >= 0 && n !== was && this.skillOn) this.emit('notch', { i: n, lit: n === this.skill }); }
    for (const b of this.bodies) this.dress(b, dt);
    tick(this, (b, c, v, nx, ny) => this.hit(b, c, v, nx, ny));
    for (const b of [...this.bodies]) this.watch(b, dt);
    if (this.phase === 'serve' && this.bodies.every(b => !b.lane)) this.phase = 'play';
    if (this.flex.every(Boolean) && (this.flexT -= dt) < 0 && this.bodies.length < 2) { this.flex.fill(0); for (const c of this.colliders) if (c.drop) c.on = true; this.emit('reset'); }
    this.scroll = this.bodies.find(b => b.fixed)?.fixed.s ?? this.scroll * (1 - 9 * dt); if (Math.abs(this.scroll) < .2) this.scroll = 0;
  }
  /** Turns the live rule into physics. This is the joke, so it had better be true. */
  dress(b, dt) {
    const { css } = this, col = COLORS[css.value('background')] || {}, wide = css.is('transform', 'scale(2)'), kids = this.bodies.length > 1;
    b.box = css.is('border-radius', '0'); const lanes = b.y > 670 && Math.abs(b.x - CX) > 120, want = R * (wide && !lanes ? 2 : 1) * (kids ? .84 : 1); if (b.r > want) b.r = Math.max(want, b.r - 90 * dt); else if (b.r < want) b.r = b.squeezed ? Math.max(R * .84, b.r - 60 * dt) : Math.min(want, b.r + 60 * dt);
    b.heavy = wide; b.mass = wide ? 4 : 1; b.weight = (wide ? 1.2 : 1) * (col.weight || 1); b.soft = (css.value('filter') ? .35 : 1) * (col.soft || 1);
    const lift = css.is('z-index', '9999'); b.high = lift || b.high && !this.isFree(b.x, b.y, b.r); b.tilt = b.lane ? 0 : (parseInt(css.value('rotate')) || 0) * Math.PI / 180; b.ax = 0; if (b.lane) return;
    const low = b.y > 690 ? .4 : 1; b.tilt *= low;                       // sideways effects ease off near the flippers, or slopes stop being slopes
    const f = css.value('float'); if (f && f !== 'none') b.ax += (f === 'left' ? -420 : 420) * Math.max(0, Math.min(1, (700 - b.y) / 160)); if (css.value('margin') && b.y < 660) b.ax += (CX - b.x) * 11 - b.vx * 1.4;
    if (b.hand) { b.hand.t += dt; const v = 16, dx = (b.hand.x - b.x) * v, dy = (b.hand.y - b.y) * v, m = Math.max(1, Math.hypot(dx, dy) / 1500); b.vx = dx / m; b.vy = dy / m; b.weight = 0; b.ax = 0; if (b.hand.t > 4) this.drop(); }
  }
  watch(b, dt) {
    const sp = Math.hypot(b.vx, b.vy); this.stats.top = Math.max(this.stats.top, sp);
    if (!Number.isFinite(b.x + b.y + b.vx + b.vy + b.a)) { this.emit('nan'); Object.assign(b, makeBody(CX, 600, { id: b.id })); }
    if (b.lane) { if (!b.auto && this.phase === 'play' && sp < 20 && b.y > 900) b.auto = .5;
      if (b.auto && (b.auto -= dt) <= 0) { b.auto = 0; b.vy = -1950; this.emit('plunge', { pull: .8, auto: true }); }
      if ((b.x - 482) * .873 + (b.y - 250) * .489 < -15) { b.lane = false; if (this.save <= 0 && !this.saves) this.save = this.ball === 1 ? 14 : 9; this.emit('launched'); } else if (this.pulling) b.y = Math.min(b.y, 929); return; }
    if (!b.ghost && b.x > 486 && b.y > 300) { b.lane = true; b.high = false; b.auto = .6; return; }          // slipped back down the lane: have another go
    if (b.fixed) return this.ride(b, dt); if (b.rail) return this.rail(b, dt);
    if (b.flexing) { const f = b.flexing; f.t += dt; const k = Math.min(1, f.t / .45), e = 1 - (1 - k) ** 3; b.x = f.x0 + (f.x - f.x0) * e; b.y = f.y0 + (f.y - f.y0) * e; if (f.t > 1) { b.flexing = null; b.ghost = false; const p = this.free(b.x, b.y, b.r); b.x = p.x; b.y = p.y; b.vx = (this.rnd() - .5) * 60; b.vy = -260 - this.rnd() * 60; } return; }
    if (b.cup) { b.cup.t -= dt; b.x += (b.cup.s.x - b.x) * .1; b.y += (b.cup.s.y - b.y) * .1; if (b.cup.t <= 0) this.uncup(b); return; }
    if (b.y > 985) return this.lose(b); b.cool = Math.max(0, (b.cool || 0) - dt);

    for (const s of T.SAUCERS) if (!b.cool && !b.hand && sp < 1000 && Math.hypot(b.x - s.x, b.y - s.y) < s.r * (sp > 500 ? .6 : .9) && b.r < 14) { b.cup = { s, t: .75 }; b.ghost = true; b.vx = b.vy = b.w = 0; this.flash[s.id] = this.t; this.note('saucer', { id: s.id, x: s.x, y: s.y }); this.pay(CLASS * 2, s.x, s.y); this.declare(s.prop, s.value, s.x, s.y); return; }
    for (const r of T.RAMPS) if (Math.abs(b.x - r.x) < 17 && Math.abs(b.y - r.y) < 9 && b.vy < -480 && b.r < 14 && !b.hand) { b.rail = { r, s: 0, v: Math.min(1750, sp) }; b.ghost = true; this.emit('climb', { id: r.id }); return; }
    const over = (list, state, key) => list.forEach((l, i) => { const inn = Math.hypot(b.x - l.x, b.y - l.y) < l.r + 4; b.on ||= {}; if (inn && !b.on[l.id]) { this.flash[l.id] = this.t; this.lane(l, i, state, key); } b.on[l.id] = inn; });
    over(T.AUTO, this.auto, 'auto'); over(T.MARGIN, this.margin, 'margin'); over(T.ORBITS, null, 'orbit');
    if (this.wizard && Math.abs(b.x - CX) < 34 && b.y < 494 && b.y > 428) return this.center(b);

    // Ball search: a real table fires its coils when nothing has moved for a while.
    if (!b.at || Math.hypot(b.x - b.at.x, b.y - b.at.y) > 34) b.at = { x: b.x, y: b.y, t: 0 }; else if (!b.hand && !this.flippers.some(f => f.held && b.y > 780)) { b.at.t += dt; if (b.at.t > (b.r > 14 ? 1.3 : 2.4)) { b.at.t = 0; b.vx = (this.rnd() - .5) * 700; b.vy = -500 - this.rnd() * 300; this.searches = (this.searches || 0) + 1; this.emit('search', { x: b.x, y: b.y }); } }
  }
  lane(l, i, state, key) {
    if (key === 'orbit') { const left = l.id === 'orbitL', floating = !!this.css.value('float'); this.note('orbit', { id: l.id, floating }); this.pay(CLASS, l.x, l.y); left ? this.declare('float', 'left', l.x, l.y) : this.declare('transition', 'all 2s', l.x, l.y); return; }
    if (this.skillOn && key === 'auto') { this.skillOn = false; if (i === this.skill) { this.emit('skill'); this.pay(CLASS * 24, l.x, l.y); this.inherit(l.x, l.y); } }
    const fresh = !state[i]; state[i] = 1; this.note('lane', { id: l.id, fresh, c: l.c }); this.pay(fresh ? 60 : 15, l.x, l.y);
    if (state.every(Boolean)) { state.fill(0); this.emit('spelled', { word: key }); this.pay(CLASS * 12, l.x, l.y); if (key === 'auto') this.declare('margin', '0 auto', l.x, l.y); else { this.save = Math.max(this.save, 10); this.declare('float', 'none', l.x, l.y); } this.qualify(key); }
  }
  uncup(b) { const s = b.cup.s; b.cup = null; b.cool = .8; if (s.id === 'fixed' && this.css.is('position', 'fixed')) { b.fixed = { t: 0, y0: b.y, s: 0 }; this.emit('fixed'); return; } b.ghost = false; b.vx = s.kick[0]; b.vy = s.kick[1]; this.emit('kickout', { x: b.x, y: b.y }); }
  /** position: fixed. The ball stays on the glass; the table scrolls down the page and back. */
  ride(b, dt) { const f = b.fixed, D = 4.2; f.t += dt; const k = Math.min(1, f.t / D); f.s = (this.calm ? 90 : 440) * Math.sin(k * Math.PI) ** 2; b.y = f.y0 + f.s; if (k >= 1) this.unfix(b, false); }
  rail(b, dt) {
    const L = b.rail, { path } = L.r, p = T.railAt(path, Math.max(0, L.s)); L.v += (p.ty * G * .55 - L.v * .12) * dt; L.s += L.v * dt; b.vx = p.tx * L.v; b.vy = p.ty * L.v; b.w = L.v * .04; b.a += b.w * dt;
    if (L.s <= 0) { b.rail = null; b.ghost = false; b.x = L.r.x; b.y = L.r.y + 6; b.vx = 0; b.vy = 160; this.emit('fellback'); return; }
    const end = path.at(-1).s; if (L.s >= end) { const e = path.at(-1); b.x = e.x; b.y = e.y; b.rail = null; b.ghost = false; [b.vx, b.vy] = L.r.out || [0, 190]; b.w = 0; this.note('ramp', { id: L.r.id, x: e.x, y: e.y }); this.pay(CLASS * 3, e.x, e.y); this.declare(L.r.prop, L.r.value, e.x, e.y); return; }
    const q = T.railAt(path, L.s); b.x = q.x; b.y = q.y;
  }
  lose(b) {
    if (b.lost) return; b.lost = true;
    if (this.save > 0 && !this.tilted) { this.bodies = this.bodies.filter(o => o !== b); this.saves++; const many = this.bodies.length; this.emit('saved', { x: b.x }); this.serve(true); if (many) this.phase = 'play'; return; }
    this.bodies = this.bodies.filter(o => o !== b); this.emit('lost', { x: b.x, left: this.bodies.length });
    if (this.bodies.length) { if (this.bodies.length === 1) { this.css.end('display'); this.emit('gap'); } return; }
    for (const f of this.flippers) f.held = false; const drained = this.css.apply('display', 'none'); drained.state = 'live';
    const text = review(this.css, this.stats), sheet = this.css.sheet(`Ball ${this.ball}. Lasted ${this.stats.time.toFixed(1)}s. Specificity ${spec(this.score)}`);
    this.lastSheet = this.css.winners().map(({ prop, value, important }) => ({ prop, value, important })); this.sheets.push(sheet); this.last = this.ball >= this.balls; this.phase = 'review'; this.emit('drained', { sheet, text, last: this.last });
  }
  proceed() { if (this.phase !== 'review') return; if (this.last) { this.phase = 'over'; this.emit('over', { score: this.score }); } else this.nextBall(); }

  // ---- center a div ------------------------------------------------------------------------------------------
  center(b) {
    this.phase = 'center'; for (const f of this.flippers) f.held = false; this.bodies.forEach(o => { o.parked = o !== b; }); b.vx = b.vy = b.w = 0;
    this.c = { b, t: 0, off: (this.rnd() < .5 ? -1 : 1) * (3 + Math.floor(this.rnd() * 3)), x: b.x, y: b.y, a: b.a, state: 'aim' }; this.emit('centering', { off: this.c.off });
  }
  shim(d) { const c = this.c; if (c.state !== 'aim' || c.t < .5) return; c.off = Math.max(-6, Math.min(6, c.off + d)); this.emit('shim', { off: c.off }); if (c.off === 0) { c.state = 'won'; c.t = 0; } }
  centering(dt) {
    const c = this.c, b = c.b; c.t += dt; const k = 1 - Math.exp(-16 * dt); b.x += (CX + c.off * 5 - b.x) * k; b.y += (T.BOX.y - b.y) * k; b.a += (Math.round(c.a / (Math.PI / 2)) * Math.PI / 2 - b.a) * k; b.vx = b.vy = 0; for (const f of this.flippers) f.step(dt);
    if (c.state === 'aim' && c.t > 9) { c.state = 'meh'; c.t = 0; this.emit('meh', { off: c.off }); this.pay(ID, CX, 470); }
    if (c.state === 'won' && !c.paid && c.t > .28) { c.paid = true; b.x = CX; b.y = T.BOX.y; this.stats.centered = true; this.score += INLINE; this.balls++; this.emit('centered'); }
    if (c.state !== 'aim' && c.t > (c.state === 'won' ? 5.2 : 2)) {
      this.done = { auto: 0, margin: 0, flex: 0 }; this.wizard = false; this.phase = 'play'; this.save = 14; b.y = 530 + b.r; b.x = CX; b.vy = 260; b.vx = (this.rnd() - .5) * 260; this.by.important.on = true; this.bodies.forEach(o => { o.parked = false; });
      const won = c.state === 'won'; this.c = null; this.emit('released', { won }); if (won) this.split(b);
    }
  }
}
