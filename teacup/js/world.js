// Everything that happens on the table. Fixed steps, seeded chance, no DOM: the page feeds it hands, the renderer reads its list.
import { M, V } from './gl.js'; import { cupR, cupY, CUPY, H } from './geo.js'; import { still, GRID } from './fluid.js'; import { MAT, LEAVES } from './render.js';
import { clamp, smooth, stage, stepStorm, cool, steam, stepSkin, measure, sampleGrid, beaufort } from './weather.js';
import { launch, stepBoat, vanishing } from './boat.js'; import { dunk, stepBiscuit } from './biscuit.js'; import { newLog, logStir, signature, read, figurePoint } from './leaves.js'; import { forecast, area } from './forecast.js';

const FULL = 0.8, dt = 1 / 60, TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, ease = (k) => 1 - Math.exp(-k * dt);
const mute = new Proxy({}, { get: () => () => {} });
const TIN = [1, 0.985, 0.955, 0.045];
export class World {
  constructor(fluid, { sound = mute, seed = 11, reduced = false } = {}) {
    Object.assign(this, { fluid, sound, reduced, seed, T: 0, f: still(), log: newLog(), power: 0, stage: 'calm', fuel: 0, temp: 1, skin: 0, level: FULL, tilt: 0, tiltV: 0, tiltGoal: 0, wob: [0, 0], wobV: [0, 0], shake: 0, shakeV: 0, ang: 0, zoom: 0, settle: 0, reading: null, refill: 0, dim: 1, flash: 0, flashP: [0, 1.4, -0.3], bolt: null, nextBolt: 1, spin: 1, puff: 0, drift: [0, 0], strength: 1, line: '', trend: 0, rainAmt: 0 });
    this.m = measure(fluid.grid, GRID); this.ice = []; this.drops = []; this.rain = []; this.crumbs = []; this.people = []; this.saved = 0; this.biscuit = null; this.eye = { x: 0, y: 0 }; this.blowing = null; this.hand = null; this.milkFlow = 0;
    this.spoon = { p: [-0.6, 0.27, 1.4], v: [0, 0, 0], d: [0.985, 0.04, 0.16], held: false, inTea: false, last: null, auto: 0 };
    this.jug = { p: [0, 0, 0], v: [0, 0, 0], tilt: 0, tv: 0, held: false }; this.tongs = { on: 0, p: [0, 3, 0], open: 0 }; this.bag = { in: false, p: [0, 0, 0], v: [0, 0, 0], s: [0.4, -0.2], sv: [0, 0], rise: 0, held: false, yaw: 0.4 }; this.cookie = { held: false, p: [0, 0, 0], v: [0, 0, 0] };
    this.boat = null; this.spare = { p: [0, 0, 0], v: [0, 0, 0], held: false }; this.hover = {}; this.lift = {};
    this.leaf = Array.from({ length: LEAVES }, () => { const r = Math.sqrt(this.rnd()) * 0.5, a = this.rnd() * TAU; return { x: r * Math.cos(a), y: r * Math.sin(a), a: this.rnd() * TAU, l: 0.026 + 0.034 * this.rnd() ** 1.5, w: 0.17 + 0.2 * this.rnd(), c: this.rnd(), u: this.rnd(), j1: this.rnd(), j2: this.rnd(), va: 0 }; }); this.leafA = new Float32Array(LEAVES * 6);
    this.layout(false); this.home();
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  layout(port) { this.port = port; this.at = port ? { jug: [-1.05, -2.62], sugar: [1.02, -2.7], biscuit: [-1.03, 2.62], bag: [0.12, 2.72], boat: [1.22, 2.6] } : { jug: [-2.5, -0.85], sugar: [-2.5, 0.92], biscuit: [2.68, -1.0], bag: [2.7, 0.35], boat: [2.45, 1.42] }; }
  home() { const a = this.at; for (const [o, k] of [[this.jug, 'jug'], [this.cookie, 'biscuit'], [this.spare, 'boat']]) if (!o.held) { o.p = [a[k][0], 0, a[k][1]]; o.v = [0, 0, 0]; } if (!this.bag.in && !this.bag.held) this.bag.p = [a.bag[0], 0.1, a.bag[1]]; }
  get Rt() { return cupR(Math.max(0.004, this.level)); }
  get full() { return this.level > 0.05; }
  water(x, y, out = {}) { sampleGrid(this.fluid.grid, GRID, x, y, out); out.p = M.apply(this.cup, [x * this.Rt, this.level + this.slope * y * this.Rt + out.h * Math.min(1, this.level * 3), y * this.Rt]).slice(0, 3); return out; }
  splash(x, y, a, r = 0.07) { this.f.drops.push(x, y, r, a); }
  spray(p, n, v) { if (this.drops.length < 90) for (let i = 0; i < n; i++) this.drops.push({ p: [...p], v: [(this.rnd() - 0.5) * v, v * (0.6 + this.rnd() * 0.7), (this.rnd() - 0.5) * v], r: 0.008 + 0.012 * this.rnd() }); }
  nudge(x, z, k = 1) { this.wobV[0] += z * k * 1.6; this.wobV[1] -= x * k * 1.6; this.sound.rattle(Math.min(1, k)); }

  // hands
  grab(kind) { const h = this.hand = { kind, x: 0, z: 0, t: this.T };
    if (kind === 'spoon') { this.spoon.held = true; this.spoon.auto = 0; } else if (kind === 'jug') { this.jug.held = true; this.sound.lift(); } else if (kind === 'sugar') { this.tongs.on = 1; this.tongs.open = 0; this.tongs.p = [this.at.sugar[0], 0.55, this.at.sugar[1]]; this.sound.tongs(); }
    else if (kind === 'biscuit') { this.cookie.held = true; this.sound.snap(0.6); } else if (kind === 'bag') { this.bag.held = true; if (this.bag.in) { this.bag.in = false; const w = this.water(...this.bag.s); this.bag.p = w.p; this.spray(w.p, 8, 0.8); this.sound.plop(0.4); } } else if (kind === 'boat') { this.spare.held = true; this.sound.paper(); } else if (kind === 'afloat') { this.sound.paper(); this.sound.drip(); } return h; }
  move(x, z) { if (this.hand) { this.hand.x = x; this.hand.z = z; this.hand.moved = true; } }
  overTea(x, z) { return Math.hypot(x, z) < this.Rt * 0.92 && this.full; }
  drop() {
    const h = this.hand; this.hand = null; if (!h) return; const over = this.overTea(h.x, h.z), s = [h.x / this.Rt, h.z / this.Rt];
    if (h.kind === 'spoon') this.spoon.held = false; else if (h.kind === 'jug') { this.jug.held = false; }
    else if (h.kind === 'sugar') { this.tongs.on = 0; this.tongs.open = 1; this.sound.tongs(); if (over) this.dropCube(...s, this.tongs.p[1] - 0.1); }
    else if (h.kind === 'biscuit') { this.cookie.held = false; if (over) this.dropBiscuit(...s); }
    else if (h.kind === 'bag') { this.bag.held = false; if (over) this.dunkBag(...s); else this.home(); }
    else if (h.kind === 'boat') { this.spare.held = false; if (over && !(this.boat && this.boat.b.state === 'sailing')) this.launchBoat(...s); this.sound.paper(); }
    else if (h.kind === 'afloat' && this.boat) { if (over) { this.boat.s = s; this.boat.lift = 0; this.splash(...s, 0.7, 0.12); this.sound.plop(0.3); } else this.saveBoat(); }
  }
  dropCube(x, y, h = 0.6) { if (this.ice.length > 5) this.ice.shift(); this.ice.push({ s: [clamp(x, -0.75, 0.75), clamp(y, -0.75, 0.75)], v: [0, 0], y: h, vy: 0, mass: 1, yaw: this.rnd() * 6, r: [0.5, 0.2], rv: [2, 3], in: false }); }
  dropBiscuit(x, y) { this.biscuit = { b: dunk(), s: [x * 0.8, y * 0.8], v: [0, 0], y: 0.6, vy: 0, yaw: this.rnd() * 6, in: false, sub: 0, tp: [0, 0], comfort: 0 }; }
  dunkBag(x, y) { Object.assign(this.bag, { in: true, s: [x, y], sv: [0, 0], rise: 0 }); this.splash(x, y, 1.2, 0.2); this.spray(this.water(x, y).p, 10, 1); this.sound.plop(0.8); }
  launchBoat(x = 0, y = 0.3) { this.boat = { b: launch(), s: [x, y], v: [0, 0], yaw: 0.3, lift: 0.15, crew: 3, moored: 0 }; this.splash(x, y, 0.6, 0.14); this.sound.plop(0.25); }
  saveBoat() { const b = this.boat; if (!b) return; this.saved += b.crew; this.docked = { t: this.T, crew: b.crew, paper: b.b.water }; this.boat = null; this.sound.cheer(); }
  savePerson(i) { this.people.splice(i, 1); this.saved++; this.docked ??= { t: this.T, crew: 0, paper: 0, none: true }; this.docked.crew = Math.min(6, this.docked.crew + 1); this.sound.cheer(); }
  pourTea() { if (this.level > 0.5) return; this.refill = 1; this.reading = null; this.log = newLog(); this.fluid.clear(); this.power = this.fuel = this.skin = this.poured = 0; this.strength = 1; this.ice = []; this.biscuit = null; this.people = []; this.docked = null; this.bag.in = false; this.home(); }

  step() {
    const f = this.f, S = this.sound; this.T += dt; f.time = this.T; f.dt = dt; const T = this.T;
    // cup on its saucer: a stiff rattly spring in two axes
    for (const i of [0, 1]) { this.wobV[i] += dt * (-190 * this.wob[i] - 7 * this.wobV[i]); this.wob[i] = clamp(this.wob[i] + dt * this.wobV[i], -0.16, 0.16); }
    this.shakeV += dt * (-320 * this.shake - 14 * this.shakeV); this.shake += dt * this.shakeV;
    this.tiltV += dt * (70 * (this.tiltGoal - this.tilt) - 13 * this.tiltV); this.tilt = Math.max(0, this.tilt + dt * this.tiltV);
    const up = this.tilt; this.cup = M.chain(M.t(0, CUPY + Math.sin(up) * 1.0, up * 0.05), M.rx(up + this.wob[0]), M.rz(this.wob[1]));
    this.slope = Math.min(Math.tan(up), Math.max(0, H - this.level + 0.01) / this.Rt);
    // drinking: whatever stands above the lip leaves, and the last of it goes by the mouthful
    if (this.full || this.level > 0.002) { const lip = H - Math.tan(Math.min(up, 1.2)) * this.Rt; if (up > 0.2) { const want = Math.max(0, this.level - Math.max(0, lip)); const sip = Math.min(0.3 * dt, want * 0.5 + (up > 0.42 ? 0.2 * dt : 0)); this.level = Math.max(0, this.level - sip); S.sip(sip / dt); if (this.level <= 0.004 && !this.reading) this.finish(); } }
    if (this.refill > 0) { this.level = Math.min(FULL, this.level + dt * 0.23); this.temp = Math.min(1, this.temp + dt * 0.6); const a = T * 0.9; this.splash(0.1 * Math.cos(a), -0.1 + 0.1 * Math.sin(a), 0.35 * (this.rnd() - 0.3), 0.14); if (this.level >= FULL) { this.refill = 0; if (!this.boat) this.launchBoat(-0.2, 0.3); } }
    this.zoom += (((this.reading && this.tilt < 0.25) ? 1 : 0) - this.zoom) * ease(1.7);
    this.settle = clamp(this.settle + (this.reading ? dt / 2.6 : -dt)); 
    this.moveSpoon(); this.moveJug(); this.moveBiscuit(); this.moveIce(); this.moveBag(); this.moveBoat(); this.movePeople(); this.moveLeaves(); this.moveLoose();
    // breath
    const bl = this.blowing; f.blow[3] = 0; if (bl && this.full) { const k = Math.min(1, (T - bl.t) * 3); f.blow = [bl.x, bl.y, 0.34, k]; f.blowD = [(bl.dx || 0) * 2.6, (bl.dy ?? -1) * 2.6, 0, 0]; if (this.rnd() < 0.5) this.splash(bl.x + (this.rnd() - 0.5) * 0.3, bl.y + (this.rnd() - 0.5) * 0.3, -0.3 * this.rnd(), 0.07); if (bl.till && T > bl.till) this.blowing = null; }
    this.puff += ((bl ? 0.85 : 0) - this.puff) * ease(bl ? 5 : 0.7); this.drift[0] -= dt * (0.004 + (bl ? (bl.dx || 0) * 0.35 : 0)); this.drift[1] += dt * (0.022 + (bl ? 0.3 : 0));
    this.weather();
    f.tilt = [this.wob[1] * 0.9, -this.wob[0] * 0.9]; f.conv = 0.35 + 0.9 * this.temp; f.skin = this.level > 0.05 && this.temp < 0.6 ? Math.max(0, this.skin * 0.35) : 0; f.strength = 0; f.bag = [this.bag.s[0], this.bag.s[1], 0, this.bag.in ? 1 : 0]; f.damp = 0.55 + this.skin * 4;
    if (this.level > 0.02) { this.fluid.step(f); } f.drops = [];
    // projection leaks a little milk at the wall; what was poured is kept on the books and topped back up
    this.m = measure(this.fluid.grid, GRID); if (this.milkFlow > 0.03 || this.m.mass > (this.poured || 0)) this.poured = this.m.mass; f.gain = this.m.mass > 0.003 ? clamp((this.poured / this.m.mass - 1) * 3, 0, 0.9) : 0; if (this.level < 0.05) { this.m.wind = this.m.wave = 0; }
    S.level = this.level; S.set({ swirl: this.spoon.inTea ? Math.min(2, this.spoon.sp || 0) : 0, wind: this.power, rain: this.rainAmt, pour: this.milkFlow + (this.refill > 0 ? 1.3 : 0), blow: bl ? 1 : 0, fill: this.level });
  }
  finish() { const s = signature(this.log); this.sig = s; this.reading = read(s); this.tiltGoal = 0; this.biscuit = null; this.ice = []; this.bag.in = false; this.bag.held = false; this.home(); this.people = []; if (this.boat) this.saveBoat(); this.blowing = null; if (this.hand?.kind === 'handle') this.hand = null; this.sound.clink(0.05, 0.9); this.leaf.forEach(l => { l.x0 = l.x; l.y0 = l.y; }); }

  weather() {
    const m = this.m, f = this.f, S = this.sound, wet = this.full ? 1 : 0;
    this.fuel = clamp(this.fuel + dt * (this.spoon.inTea && (this.spoon.sp || 0) > 0.5 ? 0.6 : -1 / 34));
    const p0 = this.power; this.power = stepStorm(this.power, { wind: m.wind * wet * (0.25 + 0.75 * this.fuel), swirl: m.swirl }, this.temp, dt); this.trend = lerp(this.trend, (this.power - p0) / dt, 0.02);
    this.stage = stage(this.stage, this.power); if (Math.abs(m.swirl) > 0.3) this.spin = Math.sign(m.swirl);
    const e = this.eye; e.x += (clamp(m.eye.x, -0.3, 0.3) - e.x) * ease(1.5); e.y += (clamp(m.eye.y, -0.3, 0.3) - e.y) * ease(1.5);
    const k = smooth(0.4, 0.85, this.power) * smooth(0, 0.25, this.fuel); f.storm = [e.x, e.y, this.spin * (0.8 + 1.1 * this.power), k]; this.log.storm = Math.max(this.log.storm, this.power);
    this.temp = cool(this.temp, dt, { blow: this.blowing ? 1 : 0, wind: Math.min(1, m.wind) }); this.skin = stepSkin(this.skin, { temp: this.temp, wind: m.wind + (this.blowing ? 0.3 : 0), milk: m.milk + m.deep }, dt);
    this.ang += dt * this.spin * (0.05 + 1.0 * this.power * this.power); this.dim += ((1 - 0.80 * smooth(0.3, 0.9, this.power)) - this.dim) * ease(1.2); this.rainAmt += (smooth(0.5, 0.85, this.power) * wet - this.rainAmt) * ease(1);
    // confused sea under a storm, plus two swells that chase each other round the wall
    if (wet && this.power > 0.12) { const n = 1 + Math.round(this.power * 5); for (let i = 0; i < n; i++) { const r = Math.sqrt(this.rnd()) * 0.92, a = this.rnd() * TAU; this.splash(r * Math.cos(a), r * Math.sin(a), (this.rnd() - 0.5) * 1.1 * this.power ** 1.4, 0.06 + 0.10 * this.rnd()); } for (const q of [0, 1]) { const a = this.T * this.spin * 2.3 + q * 2.6; this.splash(0.66 * Math.cos(a), 0.66 * Math.sin(a), 0.10 * this.power ** 2 * (q ? -1 : 1), 0.34); } }
    // rain: from the steam, into the tea, each drop a ring
    const want = this.rainAmt * 2.6; for (let i = 0; i < want; i++) if (this.rnd() < want - i || i < want - 1) { const a = this.rnd() * TAU, r = 0.35 + 0.85 * Math.sqrt(this.rnd()); this.rain.push({ x: r * Math.cos(a), y: 1.5 + this.rnd() * 0.5, z: r * Math.sin(a) - 0.1, v: 3.4 + this.rnd() }); }
    this.rain = this.rain.filter(d => { d.y -= d.v * dt; const r = Math.hypot(d.x, d.z), top = r < this.Rt ? CUPY + this.level : r < 1.16 && r > 1.08 ? CUPY + H : 0.12; if (d.y > top) return true; if (r < this.Rt) { this.splash(d.x / this.Rt, d.z / this.Rt, -0.45, 0.035); if (this.rnd() < 0.35) this.spray([d.x, top + 0.02, d.z], 1, 0.5); } else { this.spray([d.x, top + 0.01, d.z], 1, 0.35); if (this.rnd() < 0.12) S.tick(); } return false; });
    // lightning, never more than about one flash a second and a half
    this.flash *= Math.exp(-dt * (this.reduced ? 3 : 6)); if (this.bolt && this.T > this.bolt.t + 0.24) this.bolt = null;
    if (this.power > 0.7 && wet) { this.nextBolt -= dt; if (this.nextBolt < 0) { this.nextBolt = 1.7 + this.rnd() * 4.5 * (1.3 - this.power); this.strike(); } }
    this.lightningT = Math.max(0, (this.lightningT || 0) - dt);
    // what the wireless says
    this.state = { ...m, level: this.level, power: this.power, steam: steam(this.temp), temp: this.temp, skin: this.skin, ice: this.ice.filter(i => i.in).length, biscuit: this.biscuit && this.biscuit.in ? { soft: this.biscuit.b.soft, fallen: this.biscuit.b.fallen } : null, monster: this.bag.in && this.bag.rise > 0.5, boat: this.boat ? (this.boat.moored > 0.5 ? 'moored' : this.boat.b.state) : 'none', aboard: this.boat?.b.water || 0, overboard: this.people.length, rain: this.rainAmt, lightning: this.lightningT > 0, trend: this.trend, lastArea: this.lastArea };
  }
  strike() { const b = this.boat, tall = b && b.b.state === 'sailing' && this.rnd() < 0.3; const a = this.rnd() * TAU, r = 0.25 + 0.5 * this.rnd(), s = tall ? b.s : [r * Math.cos(a), r * Math.sin(a)], end = this.water(...s).p, a2 = a + (this.rnd() < 0.5 ? -1 : 1) * (0.5 + 0.5 * this.rnd()), st = [Math.cos(a2) * 1.0, 1.95, Math.sin(a2) * 0.95 - 0.1];
    const walk = (A, B, n, j) => { const o = [A]; for (let i = 1; i < n; i++) { const t = i / n; o.push([0, 1, 2].map(k => lerp(A[k], B[k], t) + (this.rnd() - 0.5) * j)); } o.push(B); return o; }; const main = walk(st, end, 11, 0.17), forks = []; for (let i = 0; i < 4; i++) { const o = main[2 + ((this.rnd() * 7) | 0)]; forks.push(walk(o, [o[0] + (this.rnd() - 0.5) * 0.7, o[1] - 0.15 - 0.35 * this.rnd(), o[2] + (this.rnd() - 0.5) * 0.7], 5, 0.09)); }
    this.bolt = { t: this.T, main, forks }; this.flash = this.reduced ? 0.3 : 0.62; this.flashP = [lerp(st[0], end[0], 0.35), 1.25, lerp(st[2], end[2], 0.35)]; this.lightningT = 6; this.splash(...s, -1.6, 0.1); this.shakeV += this.reduced ? 0 : 0.35; this.sound.thunder(0.25 + this.rnd() * 0.9, this.power); if (tall) { b.b.water = clamp(b.b.water + 0.1); b.b.heelV += (this.rnd() - 0.5) * 6; } }

  moveSpoon() {
    const s = this.spoon, h = this.hand?.kind === 'spoon' ? this.hand : null, f = this.f; let gp, gd; f.spoonV[3] = 0;
    if (s.auto > 0 && !h) { s.auto -= dt; s.ph = (s.ph || 0) + dt * (s.rate || 7); s.want = [0.56 * Math.cos(s.ph) * this.Rt, 0.56 * Math.sin(s.ph) * this.Rt]; } else if (h) s.want = [h.x, h.z]; else s.want = null;
    if (s.want && this.full) { let [x, z] = s.want; const r = Math.hypot(x, z), R = this.Rt * 0.83; const near = r < this.Rt * 1.12; if (r > R && near) { x *= R / r; z *= R / r; } s.dip = near; gp = [x, near ? CUPY + this.level - 0.10 : 1.25, z]; gd = V.norm([0.62 + x * 0.1, 0.52, 0.42 - z * 0.3]); } else if (s.want) { gp = [s.want[0], 0.7, s.want[1]]; gd = V.norm([0.7, 0.4, 0.4]); s.dip = false; } else { gp = this.port ? [-0.62, 0.27, 1.34] : [-0.62, 0.27, 1.38]; gd = V.norm([0.985, 0.035, 0.12]); if (this.level > 0.02 && Math.hypot(s.p[0], s.p[2]) < 1.15 && s.p[1] < 1.35) { gp[1] = 1.7; gp[2] = 0.9; } }
    const wet = s.inTea; const w = this.level > 0.02 ? this.water(clamp(s.p[0] / this.Rt, -1, 1), clamp(s.p[2] / this.Rt, -1, 1)) : { vx: 0, vy: 0, h: 0 };
    // heavy silver on a soft hand: springs towards you, held back by the tea it is moving through
    const K = s.want ? 210 : 60, D = s.want ? (wet ? 17 : 21) : 13; for (let i = 0; i < 3; i++) { let a = K * (gp[i] - s.p[i]) - D * s.v[i]; if (wet && i !== 1) a -= 5 * (s.v[i] - (i ? w.vy : w.vx) * this.Rt); s.v[i] += dt * a; s.p[i] += dt * s.v[i]; }
    s.d = V.norm(V.add(V.mul(s.d, 1 - ease(9)), V.mul(gd, ease(9))));
    const r = Math.hypot(s.p[0], s.p[2]), lim = this.Rt * 0.86, low = s.p[1] < CUPY + H && r < 1.12;
    if (low && r > lim) { const nx = s.p[0] / r, nz = s.p[2] / r, vn = s.v[0] * nx + s.v[2] * nz; s.p[0] = nx * lim; s.p[2] = nz * lim; if (vn > 0) { s.v[0] -= nx * vn * 1.35; s.v[2] -= nz * vn * 1.35; if (vn > 0.55 && this.T > (s.hit || 0) + 0.09) { s.hit = this.T; this.sound.clink(this.level, Math.min(1, vn / 4), nx); this.wobV[0] += nz * vn * 0.13; this.wobV[1] -= nx * vn * 0.13; } } }
    const now = r < this.Rt && s.p[1] < CUPY + this.level + 0.08 && this.full; if (now !== s.inTea) { if (now) { this.splash(s.p[0] / this.Rt, s.p[2] / this.Rt, 0.8, 0.12); this.sound.plop(0.35); } else if (s.inTea) s.wetT = 2.2; s.inTea = now; s.last = null; }
    const settled = !s.want && Math.abs(s.p[1] - 0.27) < 0.02 && s.v[1] < 0; if (settled && !s.down) { s.down = true; this.sound.clink(0.9, 0.35, -0.3); } if (s.want) s.down = false;
    if (s.inTea) { const q = [s.p[0] / this.Rt, s.p[2] / this.Rt]; const l = s.last || q; const vx = (q[0] - l[0]) / dt, vy = (q[1] - l[1]) / dt; s.sp = lerp(s.sp || 0, Math.hypot(vx, vy), 0.15); f.spoonA = [...l, ...q]; f.spoonV = [clamp(vx, -5, 5), clamp(vy, -5, 5), 0.17, 0.55]; if (s.last) logStir(this.log, ...l, ...q, dt); if (s.sp > 0.6) { const u = Math.hypot(vx, vy) || 1; this.splash(q[0] + vx / u * 0.1, q[1] + vy / u * 0.1, Math.min(0.40, s.sp * 0.09), 0.12); this.splash(q[0] - vx / u * 0.1, q[1] - vy / u * 0.1, -Math.min(0.40, s.sp * 0.09), 0.12); } s.last = q; } else s.sp = 0;
    if (s.wetT > 0) { s.wetT -= dt; if (this.rnd() < dt * 5 * s.wetT) { this.drops.push({ p: [s.p[0], s.p[1] - 0.08, s.p[2]], v: [0, 0, 0], r: 0.016, tea: 1 }); } }
  }
  moveJug() {
    const j = this.jug, h = this.hand?.kind === 'jug' ? this.hand : null, over = (h && this.overTea(h.x, h.z)) || j.auto > 0; if (j.auto > 0) j.auto -= dt; const tx = j.auto > 0 && !h ? (j.aim?.[0] ?? 0.25) : h?.x, tz = j.auto > 0 && !h ? (j.aim?.[1] ?? -0.2) : h?.z;
    // carried by the handle; tips by itself when the spout is over tea. The jug stands to the right of its stream.
    const goal = h || j.auto > 0 ? [tx + 0.72, 1.55, tz] : [this.at.jug[0], 0, this.at.jug[1]]; for (let i = 0; i < 3; i++) { j.v[i] += dt * (110 * (goal[i] - j.p[i]) - 16 * j.v[i]); j.p[i] += dt * j.v[i]; } if (j.p[1] < 0) { j.p[1] = 0; if (j.v[1] < -0.4) this.sound.thump(0.4); j.v[1] = 0; }
    j.tv += dt * (60 * ((over ? 1 : 0) - j.tilt) - 11 * j.tv); j.tilt += dt * j.tv; j.lean = clamp(-j.v[0] * 0.05, -0.3, 0.3);
    const a = j.tilt * 1.15 + j.lean, lip = [-0.52, 0.88]; const c = Math.cos(a), q = Math.sin(a); j.m = M.chain(M.t(...j.p), M.rz(a)); j.lip = [j.p[0] + lip[0] * c - lip[1] * q, j.p[1] + lip[0] * q + lip[1] * c, j.p[2]];
    const want = j.tilt > 0.55 && this.full ? 1 : 0; this.milkFlow += (want - this.milkFlow) * ease(want ? 7 : 11); const f = this.f, s = [clamp(j.lip[0] / this.Rt, -0.85, 0.85), clamp(j.lip[2] / this.Rt, -0.85, 0.85)];
    if (this.milkFlow > 0.03) { j.s = s; f.pour = [s[0], s[1], this.milkFlow * 0.9, 1]; this.level = Math.min(0.9, this.level + dt * 0.006 * this.milkFlow); this.temp *= 1 - 0.006 * dt * this.milkFlow; if (this.rnd() < 0.5) this.splash(s[0], s[1], (this.rnd() - 0.6) * 0.5, 0.07); j.drip = 3; } else { f.pour[2] = 0; f.pour[3] *= Math.exp(-dt * 0.45); if (j.drip > 0 && !want && this.rnd() < dt * 3) { j.drip--; if (Math.hypot(...[j.lip[0], j.lip[2]]) < 1.6) this.drops.push({ p: [...j.lip], v: [0, 0, 0], r: 0.02, milk: 1 }); } }
  }
  float(o, k, r, w) { // shared drift: carried by the current, sliding down slopes, kept off the wall
    w ??= this.water(...o.s); for (const i of [0, 1]) o.v[i] += dt * (k * ((i ? w.vy : w.vx) - o.v[i]) - 2.2 * (i ? w.hy : w.hx)); const d = Math.hypot(...o.s), lim = 0.95 - r; if (d > lim) { const n = [o.s[0] / d, o.s[1] / d], vn = o.v[0] * n[0] + o.v[1] * n[1]; o.s = [n[0] * lim, n[1] * lim]; if (vn > 0) { o.v[0] -= n[0] * vn * 1.4; o.v[1] -= n[1] * vn * 1.4; if (vn > 0.35 && o.hard) this.sound.clink(this.level, vn * 0.25, n[0]); } } o.s[0] += dt * o.v[0]; o.s[1] += dt * o.v[1]; return w; }
  bump(a, ra, ma, b, rb, mb) { const dx = b.s[0] - a.s[0], dy = b.s[1] - a.s[1], d = Math.hypot(dx, dy) || 1e-4, o = ra + rb - d; if (o <= 0) return 0; const nx = dx / d, ny = dy / d, t = ma + mb; a.s[0] -= nx * o * mb / t; a.s[1] -= ny * o * mb / t; b.s[0] += nx * o * ma / t; b.s[1] += ny * o * ma / t; const v = (a.v[0] - b.v[0]) * nx + (a.v[1] - b.v[1]) * ny; if (v > 0) { a.v[0] -= nx * v * 1.2 * mb / t; a.v[1] -= ny * v * 1.2 * mb / t; b.v[0] += nx * v * 1.2 * ma / t; b.v[1] += ny * v * 1.2 * ma / t; } return Math.max(0, v); }
  fall(o, r, amp, big) { if (o.in) return true; o.vy -= 9 * dt; o.y += o.vy * dt; const w = this.water(...o.s); if (w.p[1] >= CUPY + this.level + o.y - 0.02) { o.in = true; o.y = 0; this.splash(...o.s, -amp, r * 1.3); this.splash(...o.s, amp * 0.7, r * 2.2); this.spray(w.p, 10 * big | 0, 1.1); this.sound.plop(big); this.wobV[0] += o.s[1] * 0.25; } return o.in; }
  moveIce() { for (const c of this.ice) { c.mass -= dt * (0.007 + 0.02 * this.temp) * (1 + 1.2 * Math.min(1.5, this.m.wind)); if (!this.fall(c, 0.1, 1.3, 0.7)) { c.r[0] += dt * 5; continue; } const w = this.float(c, 2.2, 0.1 * c.mass ** 0.33, null); c.yaw += dt * w.curl * 0.3; for (const i of [0, 1]) { c.rv[i] += dt * (70 * ((i ? w.hx : -w.hy) - c.r[i]) - 6 * c.rv[i]); c.r[i] += dt * c.rv[i]; } } this.ice = this.ice.filter(c => c.mass > 0.02);
    for (let i = 0; i < this.ice.length; i++) for (let j = i + 1; j < this.ice.length; j++) this.bump(this.ice[i], 0.1, 1, this.ice[j], 0.1, 1); }
  moveBiscuit() {
    const c = this.cookie, h = this.hand?.kind === 'biscuit' ? this.hand : null, g = h ? [h.x, 1.45, h.z] : [this.at.biscuit[0], 0, this.at.biscuit[1]]; for (let i = 0; i < 3; i++) { c.v[i] += dt * (150 * (g[i] - c.p[i]) - 17 * c.v[i]); c.p[i] += dt * c.v[i]; } if (!h && !c.held) c.p = [this.at.biscuit[0], 0, this.at.biscuit[1]];
    const o = this.biscuit; if (!o) return; if (!this.fall(o, 0.3, 1.6, 1)) return; const w = this.float(o, 1.1, 0.33); o.yaw += dt * w.curl * 0.12;
    for (const i of [0, 1]) o.tp[i] += ((i ? w.hx : -w.hy) * 0.5 - o.tp[i]) * ease(5); const on = (this.boat?.moored > 0.5) || this.people.some(p => p.on); o.comfort = on ? o.comfort + dt : 0;
    const was = o.b.fallen; stepBiscuit(o.b, { temp: this.temp, wind: this.m.wind, wave: this.m.wave, occupied: on, comfort: o.comfort, lightning: this.lightningT > 5.9 }, dt);
    if (o.b.fallen && !was) { this.sound.snap(0.25, true); this.sound.plop(1); this.splash(...o.s, -2.4, 0.3); const p = this.water(...o.s).p; this.spray(p, 16, 1.1); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + this.rnd(), r = 0.07 + 0.2 * this.rnd(); this.crumbs.push({ s: [o.s[0] + r * Math.cos(a), o.s[1] + r * Math.sin(a)], v: [0.35 * Math.cos(a), 0.35 * Math.sin(a)], k: 0.6 + 0.9 * this.rnd(), yaw: this.rnd() * 6, t: 0, r: this.rnd(), rate: 0.5 + this.rnd() }); } for (const q of this.people) q.on = false; if (this.boat) { this.boat.moored = 0; this.boat.b.heelV += 5; this.boat.v = [0.4, 0.3]; } }
    if (o.b.crumble >= 1) this.biscuit = null;
  }
  moveBag() {
    const b = this.bag, h = this.hand?.kind === 'bag' ? this.hand : null; if (h) { const g = [h.x, 1.15, h.z]; for (let i = 0; i < 3; i++) { b.v[i] += dt * (90 * (g[i] - b.p[i]) - 9 * b.v[i]); b.p[i] += dt * b.v[i]; } if (b.steep && this.rnd() < dt * 9) this.drops.push({ p: [b.p[0], b.p[1] - 0.2, b.p[2]], v: [0, 0, 0], r: 0.018, tea: 1 }); return; }
    if (!b.in) return; b.steep = true; this.strength = Math.min(2.1, this.strength + dt * 0.02);
    // it circles deep, then comes up beside whatever is smallest
    const t = this.boat?.b.state === 'sailing' ? this.boat.s : this.people[0]?.s, ph = (this.T * 0.11) % 1, hunt = t && ph > 0.45; b.rise += ((hunt ? 1 : 0.12) - b.rise) * ease(1.1); const g = hunt ? [t[0] - 0.34 * Math.cos(this.T * 0.7), t[1] - 0.34 * Math.sin(this.T * 0.7)] : [0.5 * Math.cos(this.T * 0.35), 0.5 * Math.sin(this.T * 0.35)];
    const w = this.water(...b.s); for (const i of [0, 1]) b.sv[i] += dt * (1.6 * (g[i] - b.s[i]) - 1.5 * b.sv[i] + 0.8 * (i ? w.vy : w.vx)); const d = Math.hypot(...b.s); if (d > 0.62) { b.s[0] *= 0.62 / d; b.s[1] *= 0.62 / d; } b.s[0] += dt * b.sv[0]; b.s[1] += dt * b.sv[1];
    const a = Math.atan2(b.sv[0], -b.sv[1]); let q = a - b.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); b.yaw += q * ease(2.4); if (b.rise > 0.5 && this.rnd() < 0.12) this.splash(b.s[0], b.s[1], 0.22, 0.16);
  }
  moveBoat() {
    const sp = this.spare, h = this.hand?.kind === 'boat' ? this.hand : null, g = h ? [h.x, 1.45, h.z] : [this.at.boat[0], 0, this.at.boat[1]]; for (let i = 0; i < 3; i++) { sp.v[i] += dt * (150 * (g[i] - sp.p[i]) - 17 * sp.v[i]); sp.p[i] += dt * sp.v[i]; } if (!h) sp.p = [this.at.boat[0], 0, this.at.boat[1]];
    const o = this.boat; if (!o) return; const held = this.hand?.kind === 'afloat'; if (held) { o.lift += (1 - o.lift) * ease(7); if (this.hand.moved) { o.s[0] += (this.hand.x / this.Rt - o.s[0]) * ease(16); o.s[1] += (this.hand.z / this.Rt - o.s[1]) * ease(16); } o.b.heel *= 0.95; o.b.pitch *= 0.95; o.b.water = Math.max(0, o.b.water - dt * 0.12); if (o.b.water > 0.05 && this.rnd() < 0.3) this.drops.push({ p: [o.s[0] * this.Rt, CUPY + this.level + 0.5 * o.lift, o.s[1] * this.Rt], v: [0, 0, 0], r: 0.013, tea: 1 }); return; }
    o.lift *= 1 - ease(6); if (o.moored > 0.5 && this.biscuit) { const b = this.biscuit, a = o.ma + b.yaw; o.s[0] += (b.s[0] + 0.40 * Math.cos(a) - o.s[0]) * ease(5); o.s[1] += (b.s[1] + 0.40 * Math.sin(a) - o.s[1]) * ease(5); const w = this.water(...o.s); stepBoat(o.b, { beam: 0.25 * (w.hx * Math.sin(o.yaw) + w.hy * Math.cos(o.yaw)), keel: 0, chop: 0, rain: this.rainAmt * 0.5 }, dt); o.b.water = Math.max(0, o.b.water - dt * 0.04); return; }
    const w = this.float(o, 1.5 + 1.5 * o.b.water, 0.17), v2 = Math.hypot(...o.v); if (v2 > 0.08 && o.b.state === 'sailing') { let q = Math.atan2(o.v[1], -o.v[0]) - o.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); if (Math.abs(q) > 1.6) q -= Math.sign(q) * Math.PI; o.yaw += q * ease(1.5 * Math.min(1, v2 * 2)); }
    const fx = -Math.cos(o.yaw), fy = Math.sin(o.yaw), keel = w.hx * fx + w.hy * fy, beam = w.hx * fy * -1 + w.hy * fx * -1 * -1; let bump = 0;
    for (const c of this.ice) if (c.in) { const hit = this.bump(o, 0.17, 1, c, 0.09 * c.mass ** 0.33, 1.4 * c.mass); if (hit > 0.12) { bump += hit * 5; o.b.water = clamp(o.b.water + hit * 0.12); this.sound.thump(hit); } }
    const b = this.biscuit; if (b?.in && !b.b.fallen) { const hit = this.bump(o, 0.15, 1, b, 0.28, 6); const near = Math.hypot(b.s[0] - o.s[0], b.s[1] - o.s[1]) < 0.47; if (near && o.b.state === 'sailing') { o.moored = 1; o.ma = Math.atan2(o.s[1] - b.s[1], o.s[0] - b.s[0]) - b.yaw; this.sound.paper(); } }
    if (this.bag.in && this.bag.rise > 0.6) { const hit = Math.hypot(this.bag.s[0] - o.s[0], this.bag.s[1] - o.s[1]) < 0.36; if (hit) { bump += 2.2 * dt * Math.sin(this.T * 9); o.b.water = clamp(o.b.water + dt * 0.02); } }
    const sq = this.spoon; if (sq.inTea) { const d = [o.s[0] - sq.p[0] / this.Rt, o.s[1] - sq.p[2] / this.Rt], q = Math.hypot(...d); if (q < 0.26 && q > 1e-4) { o.s[0] += d[0] / q * (0.26 - q) * 0.4; o.s[1] += d[1] / q * (0.26 - q) * 0.4; bump += 0.02 * (sq.sp || 0); } }
    const st = o.b.state; stepBoat(o.b, { beam: Math.atan(beam) * 0.62, keel: keel * 0.8, chop: Math.hypot(w.hx, w.hy) * 0.8, rain: this.rainAmt, gust: (this.rnd() - 0.5) * 14 * this.power, bump: bump * dt * 6 }, dt);
    if (st === 'sailing' && o.b.state !== 'sailing') { this.sound.plop(1); this.splash(...o.s, 1.2, 0.2); const n = o.crew; o.crew = 0; for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.5; this.people.push({ s: [clamp(o.s[0] + 0.2 * Math.cos(a), -0.6, 0.6), clamp(o.s[1] + 0.2 * Math.sin(a), -0.6, 0.6)], v: [0.3 * Math.cos(a), 0.3 * Math.sin(a)], t: 0, ph: this.rnd() * 6 }); } }
    // the crew bail: small arcs of tea over the side, more of them the lower it sits
    if (o.b.state === 'sailing' && o.b.water > 0.12 && this.rnd() < dt * (4 + 14 * o.b.water)) { const a = this.rnd() * TAU; this.drops.push({ p: [w.p[0], w.p[1] + 0.12, w.p[2]], v: [0.7 * Math.cos(a), 1.5 + 0.5 * this.rnd(), 0.7 * Math.sin(a)], r: 0.0118 }); }
    if (o.b.state === 'sunk') this.boat = null;
  }
  movePeople() { this.people = this.people.filter(p => { p.t += dt; const b = this.biscuit; if (p.on && b && !b.b.fallen) { p.s[0] += (b.s[0] + p.o[0] - p.s[0]) * ease(8); p.s[1] += (b.s[1] + p.o[1] - p.s[1]) * ease(8); p.t = 0; return true; } this.float(p, 2.5, 0.06); if (b?.in && !b.b.fallen) { const d = [b.s[0] - p.s[0], b.s[1] - p.s[1]], q = Math.hypot(...d); p.v[0] += dt * d[0] / q * 0.7; p.v[1] += dt * d[1] / q * 0.7; if (q < 0.36) { p.on = true; const a = this.rnd() * TAU; p.o = [0.15 * Math.cos(a), 0.15 * Math.sin(a)]; this.sound.drip(); } } if (p.t > 70) { this.sound.drip(); this.lost = (this.lost || 0) + 1; return false; } return true; }); }
  moveLeaves() {
    // The tea leaf paradox: a spinning cup drags its floor water inwards, so the leaves gather in the middle.
    const g = this.fluid.grid, w = {}; let act = this.level > 0.02 || this.settle < 1; if (!act) return; const R = this.Rt, sw = Math.abs(this.m.swirl) * this.m.wind;
    for (const l of this.leaf) { const r = Math.hypot(l.x, l.y) + 1e-4; if (this.reading) { if (l.x0 === undefined) { l.x0 = l.x; l.y0 = l.y; } const [tx, ty] = figurePoint(this.reading, this.sig, l.u, l.j1, l.j2), k = smooth(0.12 * l.c, 0.75 + 0.25 * l.c, this.settle), a = (1 - k) * this.sig.hand * 1.2, x = lerp(l.x0, tx * 0.70, k), y = lerp(l.y0, ty * 0.70, k); const nx = x * Math.cos(a) - y * Math.sin(a), ny = x * Math.sin(a) + y * Math.cos(a); l.a += (nx - l.x) * 8; l.x = nx; l.y = ny; continue; } l.x0 = undefined;
      sampleGridFast(g, l.x / R, l.y / R, w); const sp = Math.hypot(w.vx, w.vy), go = smooth(0.12, 0.4, sp); l.x += dt * go * (w.vx * 0.42 * R - l.x / r * (0.10 * sw - 0.02) + (this.rnd() - 0.5) * 0.9 * sp * l.c); l.y += dt * go * (w.vy * 0.42 * R - l.y / r * (0.10 * sw - 0.02) + (this.rnd() - 0.5) * 0.9 * sp * l.c); l.a += dt * go * w.curl * 0.4; const q = Math.hypot(l.x, l.y); if (q > 0.62) { l.x *= 0.62 / q; l.y *= 0.62 / q; } }
    let i = 0; for (const l of this.leaf) { this.leafA.set([l.x, l.y, l.a, l.l, l.w, l.c], i); i += 6; }
  }
  moveLoose() {
    this.drops = this.drops.filter(d => { d.v[1] -= 7 * dt; for (let i = 0; i < 3; i++) d.p[i] += dt * d.v[i]; const r = Math.hypot(d.p[0], d.p[2]), y = r < this.Rt && this.full ? CUPY + this.level : 0.1; if (d.p[1] > y) return true; if (r < this.Rt && this.full && d.r > 0.012) { this.splash(d.p[0] / this.Rt, d.p[2] / this.Rt, -0.5, 0.05); if (d.milk) this.f.pour = [d.p[0] / this.Rt, d.p[2] / this.Rt, 0.5, 0.3]; if (d.tea || d.milk) this.sound.drip(); } return false; });
    this.crumbs = this.crumbs.filter(c => { c.t += dt * 0.11 * c.rate; this.float(c, 2.5, 0.08); c.yaw += dt * 0.5; return c.t < 1; });
    if (this.tongs.on && this.hand) { const h = this.hand, g = [h.x, 1.35, h.z]; for (let i = 0; i < 3; i++) this.tongs.p[i] += (g[i] - this.tongs.p[i]) * ease(14); } else this.tongs.open = Math.max(0, this.tongs.open - dt * 2.2);
    if (this.docked) this.docked.t0 ??= this.T;
  }
  say() { this.lastArea = area(this.state); return this.line = this.refill > 0 ? 'Outlook: tea, imminent.' : forecast(this.state); }

  // everything the renderer needs this frame
  view(hover = {}) {
    const L = [], at = this.at, c = this.cup, blob = []; const lift = k => { this.lift[k] = lerp(this.lift[k] || 0, hover[k] ? 0.07 : 0, 0.2); return this.lift[k]; };
    const add = (mesh, m, mat, col, par, o) => L.push({ mesh, m, mat, col, par, ...o }), G = (x, y, z) => M.t(x, y, z);
    add('cloth', M.id(), MAT.cloth); add('saucer', G(0, 0.03, 0), MAT.saucer, null, [0, 0, 0, 0]); add('saucerTop', G(0, 0.03, 0), MAT.saucer, null, [1, 0, 0, 0]);
    add('cupIn', c, MAT.inside, null, [this.level, 0, 0, 0]); add('cupOut', c, MAT.cup); add('handle', M.mul(c, M.ry(this.hAng ?? -0.32)), MAT.cup, null, [1, 0, 0, 0]);
    // jug, sugar, plate
    const J = this.jug, jl = J.held ? 0 : lift('jug'), jm = M.mul(G(0, jl, 0), J.m); add('jug', jm, MAT.glaze, [1, 0.755, 0.03, 0.05], [1, 0, 0, 0]); add('jugIn', jm, MAT.glaze, [1, 0.98, 0.95, 0.05], [0, 0, 1, 0]); add('jugHandle', jm, MAT.glaze, [1, 0.755, 0.03, 0.05]); if (J.tilt < 0.4) add('disc', M.chain(jm, G(0.0, 0.67, 0), M.rz(-J.tilt), M.s(0.285)), MAT.milk);
    blob.push([J.p[0], J.p[1] + 0.35, J.p[2], 0.42]);
    const [sx, sz] = at.sugar, sl = lift('sugar'); add('bowl', G(sx, sl, sz), MAT.glaze, [1, 0.98, 0.95, 0.05], [0, 1, 0, 0]); add('bowlIn', G(sx, sl, sz), MAT.glaze, [1, 0.98, 0.95, 0.05], [0, 0, 1, 0]); [[-0.2, 0.2, -0.1, 0.3], [0.05, 0.2, -0.24, 1.1], [0.22, 0.21, 0.02, 0.2], [0.0, 0.21, 0.08, 2.1], [-0.2, 0.22, 0.2, 0.9], [0.17, 0.24, 0.23, 1.7], [-0.05, 0.37, -0.07, 0.6], [0.09, 0.38, 0.14, 0.1]].forEach(([x, y, z, a], i) => add('cube', M.chain(G(sx + x, y + sl, sz + z), M.ry(a), M.rx(i % 3 * 0.12)), MAT.sugar)); blob.push([sx, 0.26, sz, 0.5]);
    const tg = this.tongs; if (tg.on || tg.open > 0) { const p = tg.p, o = tg.on ? 0 : 0.35 * Math.min(1, tg.open * 3), y = p[1] + (tg.on ? 0 : (1 - tg.open) * 1.2); if (tg.on) add('cube', G(p[0], p[1] - 0.02, p[2]), MAT.sugar); for (const s of [0, Math.PI]) add('tong', M.chain(G(p[0], y, p[2]), M.rz(-0.85), M.rx(0.5), M.ry(s), M.rz(o)), MAT.silver); blob.push([p[0], p[1], p[2], 0.11]); }
    const [bx, bz] = at.biscuit, bl = lift('biscuit'); add('plate', G(bx, 0, bz), MAT.glaze, [0.0, 0.38, 0.31, 0.05], [0, 0, 1, 0]); add('biscuit', M.chain(G(bx + 0.05, 0.10, bz - 0.04), M.ry(0.5)), MAT.biscuit); add('biscuit', M.chain(G(bx - 0.05, 0.185, bz + 0.02), M.ry(1.3)), MAT.biscuit); if (!this.cookie.held) add('biscuit', M.chain(G(bx + 0.03, 0.27 + bl, bz - 0.02), M.ry(2.2), M.rz(bl)), MAT.biscuit); blob.push([bx, 0.12, bz, 0.57]);
    if (this.cookie.held) { const p = this.cookie.p; add('biscuitCut', M.chain(G(...p), M.rx(0.3 + this.cookie.v[2] * 0.06), M.rz(-this.cookie.v[0] * 0.08), M.ry(0.4)), MAT.biscuit, null, [0, 1, 0, 0]); blob.push([...p, 0.3]); }
    const B = this.biscuit; if (B && !B.b.fallen) { const w = this.water(...B.s), y = w.p[1] + (B.in ? 0.05 - 0.045 * B.b.soft : B.y); add('biscuitCut', M.chain(G(w.p[0], y, w.p[2]), M.rx(B.tp[0]), M.rz(B.tp[1]), M.ry(B.yaw)), MAT.biscuit, null, [B.b.soft, 1, 0, 0], { wet: B.in }); blob.push([w.p[0], y + 0.03, w.p[2], 0.29]); }
    for (const q of this.crumbs) { const w = this.water(...q.s); add('chunk', M.chain(G(w.p[0], w.p[1] + 0.015 - q.t * 0.34, w.p[2]), M.ry(q.yaw), M.rz(q.t * 1.2 * q.r + 0.2), M.s(q.k * (1 - q.t * 0.4))), MAT.biscuit, null, [1, 0, 0, 0], { wet: true }); }
    for (const q of this.ice) { const w = this.water(...q.s), k = q.mass ** 0.33 * 1.15; add('cube', M.chain(G(w.p[0], w.p[1] + (q.in ? 0.028 * k : q.y), w.p[2]), M.rx(q.r[0]), M.rz(q.r[1]), M.ry(q.yaw), M.s(k, k * (0.75 + 0.25 * q.mass), k)), MAT.sugar, null, [1 - q.mass, 0, 0, 0], { wet: true }); if (blob.length < 13) blob.push([w.p[0], w.p[1] + 0.07, w.p[2], 0.09 * k]); }
    // the thing on a string
    { const b = this.bag; let p, tag, m; const tl = lift('bag'); if (b.in) { const w = this.water(...b.s); p = [w.p[0], w.p[1] - 0.17 + 0.17 * b.rise, w.p[2]]; m = M.chain(G(...p), M.ry(-b.yaw), M.rx(-0.25 * b.rise + 0.12 * Math.sin(this.T * 2.2))); tag = [-1.12, 0.62, 0.62]; } else { p = b.held ? b.p : [at.bag[0] - 0.02, 0.09 + tl, at.bag[1] - 0.12]; m = b.held ? M.chain(G(...p), M.rx(0.9 + b.v[2] * 0.05), M.rz(-b.v[0] * 0.08)) : M.chain(G(...p), M.ry(0.3)); tag = b.held ? [p[0] + 0.1, p[1] + 0.55, p[2] + 0.1] : [at.bag[0] + 0.22, 0.03, at.bag[1] + 0.42]; }
      add('bag', m, MAT.bag, null, [b.steep ? 1 : 0, 1, 0, 0], { wet: b.in }); if (!b.in || b.rise > 0.5) blob.push([p[0], p[1] + 0.03, p[2], 0.2]); this.string = { a: M.apply(m, [0, 0.02, -0.25]).slice(0, 3), tag, in: b.in, held: b.held };
      add('tag', b.in ? M.chain(G(...tag), M.ry(-1.05), M.rx(1.15)) : M.chain(G(...tag), M.ry(-0.4), M.rx(b.held ? 1 : 0)), MAT.tag); }
    const boat = (m, crew, wetness, o) => { add('boat', m, MAT.paper, null, [wetness, 0, 0, 0], o); [[-0.115, 0.045], [0.105, 0.05], [0.03, -0.055]].slice(0, crew).forEach(([x, z], i) => add('crew', M.chain(m, G(x, 0.035 + 0.008 * Math.sin(this.T * 5 + i * 2), z), M.rx(0.12 * Math.sin(this.T * 2.3 + i)), M.s(1.02)), MAT.crew, null, null, o)); };
    { const s = this.spare, l = lift('boat'); boat(M.chain(G(s.p[0], s.p[1] + 0.05 + l, s.p[2]), M.ry(0.5), M.rz(-s.v[0] * 0.05), M.s(1.36)), s.held || !this.boat ? 3 : 0, 0); blob.push([s.p[0], s.p[1] + 0.1, s.p[2], 0.17]); }
    const o = this.boat; if (o) { const w = this.water(...o.s), sink = o.b.sinkT; const p = [w.p[0], w.p[1] + 0.03 - 0.06 * o.b.water - 0.5 * sink * sink + 0.75 * o.lift, w.p[2]]; boat(M.chain(G(...p), M.ry(o.yaw), M.rx(o.b.heel), M.rz(-o.b.pitch), M.s(1.36)), o.crew, o.b.water, { wet: true }); if (sink < 0.3) blob.push([p[0], p[1] + 0.1, p[2], 0.15]); }
    for (const q of this.people) { const w = this.water(...q.s), on = q.on; const m = M.chain(G(w.p[0], w.p[1] + (on ? 0.05 : -0.05 + 0.01 * Math.sin(this.T * 4 + q.ph)), w.p[2]), M.rz(0.2 * Math.sin(this.T * 5 + q.ph)), M.s(1.25)); add('crew', m, MAT.crew, null, null, { wet: true }); if (!on) add('ring', M.chain(G(w.p[0], w.p[1] + 0.02, w.p[2]), M.rx(w.hy * 0.8), M.rz(-w.hx * 0.8)), MAT.glaze, [0.92, 0.2, 0.12, 0.05]); }
    const d = this.docked; if (d) { const y = 0.21; if (!d.none) add('boat', M.chain(G(-1.33, y, 0.42), M.ry(1.25), M.rx(0.25), M.s(1.36)), MAT.paper, null, [d.paper, 0, 0, 0]); for (let i = 0; i < Math.min(6, d.crew); i++) { const a = 2.52 - i * 0.12, hop = Math.max(0, Math.sin((this.T - d.t) * 9 - i)) * 0.07 * Math.max(0, 1 - (this.T - d.t) / 3); add('crew', M.chain(G(1.36 * Math.cos(a), 0.15 + hop, 1.36 * Math.sin(a)), M.s(1.25)), MAT.crew); } }
    // spoon
    { const s = this.spoon, x = s.d, z = V.norm(V.cross(x, [0, 1, 0])), y = V.cross(z, x), l = s.want ? 0 : lift('spoon'); const m = new Float32Array([...x, 0, ...y, 0, ...z, 0, s.p[0], s.p[1] + 0.1 + l, s.p[2], 1]); add('spoon', m, MAT.silver, null, null, { wet: s.inTea }); this.sp0 = s.p; this.sp1 = V.add(s.p, V.add(V.mul(x, 1.6), V.mul(y, 0.2))); }
    while (blob.length < 14) blob.push([0, 0, 0, 0]);
    return { list: L, s: { cup: c, level: this.level, slope: this.slope, dim: this.dim, T: this.T, flash: this.flash, flashP: this.flashP, blob: new Float32Array(blob.slice(0, 14).flat()), sp0: this.sp0, sp1: this.sp1, spW: 0.045, storm: smooth(0.3, 0.9, this.power), steam: steam(this.temp) * (this.level > 0.05 ? 1 : 0), spin: this.spin, ang: this.ang, puff: this.puff, drift: this.drift, temp: this.temp, strength: this.strength, cloudy: this.m.milk + this.m.deep, wet: this.reading ? smooth(0.1, 0.9, this.settle) : 0 } };
  }
  ribbons(r) {
    const s = this.string; if (s) { const a = s.a, b = s.in ? [-1.10, 1.19, 0.26] : s.tag, pts = []; const mid = s.in ? 0.08 : s.held ? 0 : 0; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push([lerp(a[0], b[0], t) + (s.in || s.held ? 0 : 0.10 * Math.sin(t * 9)), lerp(a[1], b[1], t) - mid * Math.sin(t * Math.PI) + (s.in || s.held ? 0 : 0.02), lerp(a[2], b[2], t)]); } r.ribbon(pts, 0.0075, [1, 0.96, 0.9, 1]); if (s.in) { const c = []; for (let i = 0; i <= 6; i++) { const t = i / 6; c.push([lerp(b[0] - 0.06, s.tag[0] + 0.0, t), lerp(b[1] - 0.02, s.tag[1] + 0.13, t), lerp(b[2], s.tag[2] - 0.06, t)]); } r.ribbon(c, 0.0075, [1, 0.96, 0.9, 1]); } }
    if (this.milkFlow > 0.03) { const l = this.jug.lip, w = this.water(clamp(l[0] / this.Rt, -0.9, 0.9), clamp(l[2] / this.Rt, -0.9, 0.9)).p, pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([lerp(l[0] + 0.02, w[0], Math.sqrt(t)) + 0.006 * Math.sin(t * 14 - this.T * 26) * t, lerp(l[1], w[1], t * t * 0.7 + t * 0.3), lerp(l[2], w[2], t)]); } r.ribbon(pts, t => this.milkFlow * (0.055 - 0.028 * t + 0.03 * Math.max(0, t - 0.9) * 10), [1, 0.95, 0.88, 1]); }
    if (this.refill > 0) { const w = this.water(0, -0.1).p, pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([0.9 * (1 - t) ** 2 + 0.006 * Math.sin(t * 16 - this.T * 24), lerp(4.6, w[1], t), w[2] - 0.8 * (1 - t) ** 2]); } r.ribbon(pts, t => 0.075 - 0.035 * t, [0.78, 0.24, 0.02, 0.94]); }
    for (const d of this.rain) r.ribbon([[d.x, d.y + 0.16, d.z], [d.x, d.y, d.z]], t => 0.0022 + 0.0028 * t, [0.80, 0.88, 0.95, 0.60]);
    for (const d of this.drops) r.bead(d.p, d.r, d.milk ? [1, 0.95, 0.88, 1] : [0.86, 0.42, 0.08, 0.95]);
    const b = this.bolt; if (b) { const k = Math.max(0, 1 - (this.T - b.t) / 0.24), f = (0.55 + 0.45 * Math.sin((this.T - b.t) * 120)) * k; r.ribbon(b.main, t => 0.16 * (1 - 0.4 * t), [0.45, 0.5, 1, 0.5 * k], 1); const y = [1, 0.93, 0.42, Math.min(1, k * 1.8)]; for (const q of b.forks) r.ribbon(q, t => 0.015 * (1 - t * 0.85), y, 2); r.ribbon(b.main, t => 0.042 * (1 - 0.75 * t), y, 2); }
  }
}
function sampleGridFast(g, x, y, o) { const n = GRID, i = clamp((x + 1) / 2 * n | 0, 0, n - 1), j = clamp((y + 1) / 2 * n | 0, 0, n - 1), k = (j * n + i) * 8; o.vx = g[k]; o.vy = g[k + 1]; o.curl = g[k + 4]; }
export { beaufort, vanishing, cupY };
