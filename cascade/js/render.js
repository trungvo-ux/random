// Draws whatever the game is, sixty times a second: lights, moving parts, and what happens on the glass.
import * as T from './table.js';
import { SKILL, NOTCH } from './game.js';
import { C, DISPLAY, TEXT, paintField, paintRails, text, wob } from './art.js';
const { W, H, CX } = T, TAU = Math.PI * 2;

export class Renderer {
  constructor(field, glass, calm) { this.f = field; this.g = glass; this.calm = calm; this.art = document.createElement('canvas'); this.rails = document.createElement('canvas'); this.fx = []; this.trail = new Map(); this.shake = { x: 0, y: 0, vx: 0, vy: 0 }; this.lit = new Map(); this.squash = {}; this.party = 0; }
  size(k, dpr) { this.k = k; this.s = k * dpr; for (const c of [this.f, this.g, this.art, this.rails]) { c.width = Math.round(W * this.s); c.height = Math.round(H * this.s); } this.bake(); }
  bake() { for (const [c, fn] of [[this.art, paintField], [this.rails, paintRails]]) { const x = c.getContext('2d'); x.setTransform(this.s, 0, 0, this.s, 0, 0); x.clearRect(0, 0, W, H); fn(x); } }
  kick(x, y) { const n = this.calm ? .25 : 1; this.shake.vx += x * n; this.shake.vy += y * n; }
  add(fx) { this.fx.push({ t: 0, ...fx }); if (this.fx.length > 90) this.fx.shift(); }
  say(s, o = {}) { const up = this.fx.filter(f => f.k === 'say'); let slot = [0, 1].find(i => !up.some(f => f.slot === i)); if (slot === undefined) { const old = up.reduce((a, b) => a.t > b.t ? a : b); slot = old.slot; this.fx = this.fx.filter(f => f !== old); } this.add({ k: 'say', s, slot, life: 1.3, x: CX, y: 966 - slot * 40, size: 25, bg: C.ink, color: C.butter, rot: (slot - 1) * .02 - .03, ...o }); }

  frame(g, dt, now) {
    const sh = this.shake, n = 3; for (let i = 0; i < n; i++) { const h = dt / n; sh.vx += (-900 * sh.x - 34 * sh.vx) * h; sh.vy += (-900 * sh.y - 34 * sh.vy) * h; sh.x += sh.vx * h; sh.y += sh.vy * h; }
    if (this.party > 0) this.party -= dt; const c = this.f.getContext('2d'), s = this.s; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.f.width, this.f.height);
    const oy = -g.scroll; c.setTransform(s, 0, 0, s, sh.x * s, (sh.y + oy) * s); c.drawImage(this.art, 0, 0, W, H); if (oy) { c.drawImage(this.art, 0, H, W, H); }
    this.now = now; this.dt = dt; this.inserts(c, g); this.parts(c, g);
    if (oy) { c.save(); c.translate(0, H); this.dt = 0; this.inserts(c, g); this.parts(c, g); this.dt = dt; c.restore(); } this.trails(c, g); this.under(c, dt);
    const o = this.g.getContext('2d'); o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, this.g.width, this.g.height); o.setTransform(s, 0, 0, s, sh.x * s, (sh.y + oy) * s); o.drawImage(this.rails, 0, 0, W, H); if (oy) o.drawImage(this.rails, 0, H, W, H);
    o.setTransform(s, 0, 0, s, 0, 0); this.over(o, g, dt);
  }

  // A lamp has a filament: quick on, slow off.
  lamp(id, on) { const v = this.lit.get(id) || 0, q = v + ((on ? 1 : 0) - v) * (1 - Math.exp(-(on ? 34 : 9) * this.dt)); this.lit.set(id, q); return q; }
  insert(c, id, on, shape, dull, hot, x, y, r, halo = true) {
    const v = this.lamp(id, on); if (halo && v > .03) { c.globalAlpha = v * .5; c.fillStyle = hot; c.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, q = r * (i % 2 ? 1.75 : 1.2); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); c.globalAlpha = 1; }
    shape(); c.fillStyle = dull; c.fill(); if (v > .02) { c.globalAlpha = v; const g = c.createRadialGradient(x, y, 0, x, y, r * 1.15); g.addColorStop(0, '#fffdf0'); g.addColorStop(.45, '#ffe98a'); g.addColorStop(1, hot); c.fillStyle = g; c.fill(); c.globalAlpha = 1; } c.lineWidth = 2; c.strokeStyle = C.ink; c.stroke(); return v;
  }
  inserts(c, g) {
    const t = this.now, chase = (i, n = 5, sp = 7) => (this.party > 0 || g.phase === 'attract') && Math.floor(t * sp) % n === i % n, fl = id => g.t - (g.flash[id] ?? -9) < .12, circ = (x, y, r) => () => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
    T.AUTO.forEach((l, i) => { const skill = g.phase === 'serve' && g.skillOn && g.skill === i && t % .4 < .24; const v = this.insert(c, l.id, g.auto[i] || skill || chase(i) || fl(l.id), circ(l.x, l.y, 12), C.deep, C.mustard, l.x, l.y, 12); text(c, l.c, l.x, l.y + 1, 15, { font: DISPLAY, color: v > .4 ? C.ink : C.butter }); });
    T.MARGIN.forEach((l, i) => { const v = this.insert(c, l.id, g.margin[i] || chase(i + 2) || fl(l.id), circ(l.x, l.y, 14), C.brown, C.red, l.x, l.y, 14); text(c, l.c, l.x, l.y + 1, 17, { font: DISPLAY, color: v > .4 ? C.ink : C.butter }); });
    [[41, 0], [461, 1]].forEach(([x, k]) => { for (let i = 0; i < 3; i++) { const y = 376 - i * 22; this.insert(c, 'arr' + k + i, chase(2 - i, 4, 8) || fl(k ? 'orbitR' : 'orbitL') || (g.ticketNow.say.includes('orbit') && Math.floor(t * 6) % 3 === i), () => { c.beginPath(); c.moveTo(x - 11, y + 7); c.lineTo(x, y - 9); c.lineTo(x + 11, y + 7); c.closePath(); }, C.deep, C.mustard, x, y, 10); } });
    for (const s of T.SAUCERS) { c.beginPath(); c.arc(s.x, s.y, 17, 0, TAU); c.fillStyle = C.mustard; c.fill(); c.lineWidth = 2.4; c.strokeStyle = C.ink; c.stroke(); c.beginPath(); c.arc(s.x, s.y, 12.5, 0, TAU); c.fillStyle = C.ink; c.fill(); const v = this.lamp(s.id, chase(1, 3) || g.t - (g.flash[s.id] ?? -9) < .8); if (v > .03) { c.globalAlpha = v; c.lineWidth = 5; c.strokeStyle = '#ffe98a'; c.beginPath(); c.arc(s.x, s.y, 14.5, 0, TAU); c.stroke(); c.globalAlpha = 1; } }
    // Container, three qualifiers and its door
    const { x, y, half: h } = T.BOX, open = g.wizard, wz = open && t % .5 < .3; c.beginPath(); c.moveTo(x - h, 430); c.lineTo(x, 418); c.lineTo(x + h, 430); c.lineTo(x + h, 512); c.lineTo(x - h, 512); c.closePath(); c.fillStyle = open ? (wz ? C.mustard : C.butter) : C.trout; c.fill();
    c.setLineDash([4, 4]); c.lineWidth = 1.6; c.strokeStyle = C.ink; c.beginPath(); c.moveTo(x, 424); c.lineTo(x, 508); c.moveTo(x - h + 4, y); c.lineTo(x + h - 4, y); c.stroke(); c.setLineDash([]);
    if (!open) ['margin', 'auto', 'flex'].forEach((k, i) => { const yy = 443 + i * 25; this.insert(c, 'q' + k, g.done[k] || chase(i, 3), () => { c.beginPath(); c.roundRect(x - 33, yy - 10, 66, 20, 6); }, C.butter, C.mustard, x, yy, 26, false); text(c, k, x, yy + 1, 13, { weight: 800 }); });
    else { c.beginPath(); c.arc(x, y, 13, 0, TAU); c.lineWidth = 2.6; c.strokeStyle = C.red; c.stroke(); text(c, 'center', x, 441, 13, { weight: 800 }); text(c, 'a div', x, 499, 13, { weight: 800 }); for (let i = 0; i < 4; i++) this.insert(c, 'path' + i, Math.floor(t * 9) % 4 === i, () => { const yy = 612 - i * 20; c.beginPath(); c.moveTo(x - 12, yy + 7); c.lineTo(x, yy - 8); c.lineTo(x + 12, yy + 7); c.closePath(); }, C.deep, C.red, x, 612 - i * 20, 11); }
    if (g.save > 0 && (g.phase === 'play' || g.phase === 'serve') && (g.save > 3 || t % .3 < .18)) { this.pillOn = 1; } else this.pillOn = 0;
    this.insert(c, 'save', this.pillOn || chase(0, 2), () => { c.beginPath(); c.roundRect(CX - 44, 908, 88, 21, 10); }, C.brown, C.mustard, CX, 918, 40, false); text(c, 'ball save', CX, 919, 13, { color: this.lit.get('save') > .4 ? C.ink : C.butter, weight: 800 });
  }

  parts(c, g) {
    const wall = (pts, w = 6, col = C.red) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.lineCap = c.lineJoin = 'round'; c.lineWidth = w + 3.4; c.strokeStyle = C.ink; c.stroke(); c.lineWidth = w - 1.4; c.strokeStyle = col; c.stroke(); };
    const both = (p, ...a) => { wall(p, ...a); wall(p.map(([x, y]) => [T.mir(x), y]), ...a); };
    both([[62, 292], [62, 392]]); both([[58, 742], [58, 797], [158, 852]], 6, C.mustard); both([[20, 536], [34, 558]], 5, C.brown); both([[34, 692], [20, 712]], 5, C.brown); both([[104, 478], [104, 420], [124, 394], [144, 420], [144, 478]], 6, C.deep);
    wall([[482, 1000], [482, 250]], 6, C.mustard); wall([[482, 250], [510, 200]], 2.5, C.butter); for (const x of [175, 213, 251, 289, 327]) wall([[x, 158], [x, 198]], 7, C.red);
    wall([[209, 512], [209, 430], [251, 418], [293, 430], [293, 512]], 6, C.deep); wall([[209, 512], [233, 512]], 6, C.deep); wall([[269, 512], [293, 512]], 6, C.deep);
    const wob1 = (id, dir) => { const t = g.t - (g.flash[id] ?? -9); return t < .35 && t >= 0 ? Math.sin(t * 46) * Math.exp(-t * 11) * 4 * dir : 0; };
    if (g.by.important.on) wall([[233, 512 - Math.abs(wob1('important', 1))], [269, 512 - Math.abs(wob1('important', 1))]], 9, C.red);
    const lit = id => g.t - (g.flash[id] ?? -9) < .16;
    for (const t of T.FLEX) { const up = g.by[t.id].on; if (up) { c.beginPath(); c.roundRect(21, t.y0 - 1, 16, 30, 3); c.fillStyle = C.red; c.fill(); c.lineWidth = 2.4; c.strokeStyle = C.ink; c.stroke(); text(c, t.c, 29, (t.y0 + t.y1) / 2 + 1, 13, { font: DISPLAY, color: C.butter }); } else { c.fillStyle = C.ink; c.beginPath(); c.roundRect(24, t.y0, 9, 28, 3); c.fill(); } }
    for (const t of T.STANDUPS) { const d = wob1(t.id, 1); c.beginPath(); c.roundRect(465 + d, t.y0 - 1, 16, 39, 3); c.fillStyle = lit(t.id) ? '#ffe98a' : C.deep; c.fill(); c.lineWidth = 2.4; c.strokeStyle = C.ink; c.stroke(); c.save(); c.translate(473 + d, (t.y0 + t.y1) / 2); c.lineWidth = 2.2; c.strokeStyle = lit(t.id) ? C.ink : C.butter; c.beginPath(); if (t.id === 'square') c.rect(-4.5, -4.5, 9, 9); else c.arc(0, 0, 5, 0, TAU); if (t.id === 'ghost') c.setLineDash([2.4, 3]); c.stroke(); c.restore(); }
    for (const [id, x] of [['grab', 209], ['inherit', 293]]) { c.beginPath(); c.roundRect(x - 5 + wob1(id, 1), 442, 10, 56, 4); c.fillStyle = lit(id) ? '#ffe98a' : C.mustard; c.fill(); c.lineWidth = 2.2; c.strokeStyle = C.ink; c.stroke(); }
    // Slingshots: rubber that bows out when it fires
    T.SLINGS.forEach(([a, b, d], i) => { const id = i ? 'slingR' : 'slingL', bow = 10 * Math.max(0, 1 - (g.t - (g.flash[id] ?? -9)) / .12), nx = i ? -1 : 1, col = g.css.value('background') || C.trout; c.beginPath(); c.moveTo(...a); c.quadraticCurveTo((a[0] + d[0]) / 2 + nx * bow * 2, (a[1] + d[1]) / 2 - bow, ...d); c.lineTo(...b); c.closePath(); c.fillStyle = lit(id) ? '#ffe98a' : col; c.fill(); c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = C.ink; c.stroke(); c.lineWidth = 4.4; c.strokeStyle = C.butter; c.stroke(); for (const p of [a, b, d]) { c.beginPath(); c.arc(...p, 3.6, 0, TAU); c.fillStyle = C.ink; c.fill(); } });
    // Bumpers squash along the hit
    for (const b of T.BUMPERS) { const q = this.squash[b.id] ||= { v: 0, p: 0, a: 0 }; for (let i = 0; i < 3; i++) { q.v += (-1500 * q.p - 26 * q.v) * this.dt / 3; q.p += q.v * this.dt / 3; } const on = lit(b.id) || (this.party > 0 && Math.floor(this.now * 9) % 3 === 0);
      c.save(); c.translate(b.x, b.y); c.rotate(q.a); c.scale(1 + q.p, 1 - q.p); c.rotate(-q.a); const ring = (r, f, w = 2.4) => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = f; c.fill(); c.lineWidth = w; c.strokeStyle = C.ink; c.stroke(); };
      ring(27, on ? '#ffe98a' : C.red); c.fillStyle = on ? C.red : C.butter; c.beginPath(); for (let i = 0; i < 24; i++) { const r = i % 2 ? 24 : 17, a = i / 24 * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); ring(15.5, on ? '#fffdf0' : C.mustard, 2);
      const say = { blend: 'blend', rotate: '15°', blur: 'blur' }[b.id]; text(c, say, 0, 1, 11, { weight: 800 }); c.restore(); }
    // Flippers
    for (const f of g.flippers) { c.save(); c.translate(f.x, f.y); c.rotate(f.a); c.beginPath(); c.arc(0, 0, f.r0, Math.PI / 2, -Math.PI / 2); c.arc(f.len, 0, f.r1, -Math.PI / 2, Math.PI / 2); c.closePath(); c.fillStyle = g.tilted ? C.brown : C.butter; c.fill(); c.lineWidth = 3; c.strokeStyle = C.ink; c.stroke(); c.beginPath(); c.moveTo(18, 0); c.lineTo(f.len - 4, 0); c.lineCap = 'round'; c.lineWidth = 5; c.strokeStyle = C.red; c.stroke(); c.beginPath(); c.arc(0, 0, 4.4, 0, TAU); c.fillStyle = C.ink; c.fill(); c.restore(); }
    // Plunger
    const d = g.pull * 34; c.fillStyle = C.ink; c.fillRect(498, 946 + d, 6, 60); c.beginPath(); c.moveTo(494, 948 + d); for (let i = 0; i <= 8; i++) c.lineTo(i % 2 ? 509 : 493, 950 + d + i * (44 - d) / 8); c.lineWidth = 2.6; c.strokeStyle = C.brown; c.stroke(); c.beginPath(); c.roundRect(487, 940 + d, 28, 9, 4); c.fillStyle = C.red; c.fill(); c.lineWidth = 2.2; c.strokeStyle = C.ink; c.stroke();
    if (g.phase === 'serve' && g.bodies.some(b => b.lane && !b.auto)) { const h2 = 560 * g.pull; c.fillStyle = C.red; c.fillRect(486, 890 - h2, 32, h2); if (g.skillOn) { const y = 890 - 560 * SKILL[g.skill]; const near = Math.abs(g.pull - SKILL[g.skill]) <= NOTCH; c.fillStyle = near ? C.butter : C.ink; c.fillRect(486, y - 560 * NOTCH, 32, 1120 * NOTCH); c.beginPath(); c.roundRect(490, y - 12, 24, 24, 6); c.fillStyle = C.mustard; c.fill(); c.lineWidth = 2.2; c.strokeStyle = C.ink; c.stroke(); text(c, 'AUTO'[g.skill], 502, y + 1, 15, { font: DISPLAY }); } }
  }

  trails(c, g) { // foam
    for (const b of g.bodies) { let t = this.trail.get(b.id); if (!t) this.trail.set(b.id, t = []); if (g.phase !== 'review') t.push([b.x, b.y, b.r]); if (t.length > 20) t.shift(); if (t.length > 1 && Math.hypot(t[t.length - 1][0] - t[t.length - 2][0], t[t.length - 1][1] - t[t.length - 2][1]) > 120) t.length = 0; const a = g.css.is('opacity', '.15') ? .3 : 1; t.forEach(([x, y, r], i) => { if (i % 2 || Math.hypot(x - b.x, y - b.y) < b.r * .7) return; const k = i / t.length; c.globalAlpha = k * .8 * a; c.beginPath(); c.arc(x, y, r * k * .72, 0, TAU); c.fillStyle = C.butter; c.fill(); c.lineWidth = 1.4; c.strokeStyle = C.ink; c.stroke(); }); c.globalAlpha = 1; }
    for (const k of this.trail.keys()) if (!g.bodies.some(b => b.id === k)) this.trail.delete(k);
    if (g.pointer && g.phase === 'play') { const { x, y } = g.pointer; c.globalAlpha = .3; c.beginPath(); c.arc(x, y, 62, 0, TAU); c.fillStyle = C.butter; c.fill(); c.globalAlpha = 1; c.setLineDash([5, 6]); c.lineWidth = 2; c.strokeStyle = C.ink; c.stroke(); c.setLineDash([]); text(c, ':hover', x, y + 73, 12, { stroke: C.butter, sw: 4, weight: 800 }); }
  }
  under(c, dt) {
    for (const f of this.fx) { if (f.k !== 'ring' && f.k !== 'num') continue; f.t += dt; const k = f.t / f.life; if (k >= 1) continue; if (f.k === 'ring') { c.globalAlpha = 1 - k; c.lineWidth = 4 * (1 - k) + 1; c.strokeStyle = f.color || C.butter; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + f.a, r0 = f.r + 16 * k, r1 = f.r + 26 * Math.sqrt(k); c.moveTo(f.x + Math.cos(a) * r0, f.y + Math.sin(a) * r0); c.lineTo(f.x + Math.cos(a) * r1, f.y + Math.sin(a) * r1); } c.stroke(); } else { c.globalAlpha = Math.min(1, 3 - 3 * k); text(c, f.s, f.x, f.y - 26 * (1 - (1 - k) ** 3), f.size || 14, { font: DISPLAY, color: C.butter, stroke: C.ink, sw: 5 }); } c.globalAlpha = 1; }
    this.fx = this.fx.filter(f => f.t < f.life);
  }
  over(c, g, dt) {
    if (g.css.is('overflow', 'hidden') && g.phase === 'play') { const r = CLIP; c.beginPath(); c.rect(r.x, r.y, r.w, r.h); c.lineWidth = 7; c.strokeStyle = C.ink; c.stroke(); c.lineWidth = 3; c.strokeStyle = C.butter; c.setLineDash([12, 8]); c.stroke(); c.setLineDash([]); text(c, 'overflow: hidden', r.x + 8, r.y - 11, 15, { align: 'left', color: C.butter, stroke: C.ink, sw: 6, weight: 800 }); }
    for (const b of g.bodies) { if (b.hand) { c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.hand.x, b.hand.y); c.setLineDash([4, 5]); c.lineWidth = 2; c.strokeStyle = C.ink; c.stroke(); c.setLineDash([]); } }
    // transition: all 2s. The div trails behind; this dashed ring is where the physics already is.
    if (g.css.value('transition') && g.phase === 'play') for (const b of g.bodies) if (!b.ghost) { c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.setLineDash([4, 4]); c.lineWidth = 2; c.strokeStyle = C.ink; c.stroke(); c.setLineDash([]); }
    if (g.canGrab()) for (const b of g.bodies) { const k = (this.now * 1.4) % 1; c.globalAlpha = 1 - k; c.beginPath(); c.arc(b.x, b.y - g.scroll, 14 + k * 20, 0, TAU); c.lineWidth = 3; c.strokeStyle = C.red; c.stroke(); c.globalAlpha = 1; }
    if (g.phase === 'center') this.guides(c, g);
    for (const f of this.fx) { if (f.k !== 'say') continue; f.t += dt; const k = f.t / f.life, inn = Math.min(1, f.t / .16), pop = this.calm ? 1 : inn < 1 ? .6 + .5 * inn : 1 + .1 * Math.exp(-(f.t - .16) * 14) * Math.cos((f.t - .16) * 40); c.save(); c.globalAlpha = Math.min(1, (1 - k) * 5); c.translate(f.x, f.y - (k > .8 ? (k - .8) * 60 : 0)); c.rotate(f.rot); c.scale(pop, pop); c.font = `400 ${f.size}px ${DISPLAY}`; const w = c.measureText(f.s).width; const fit = Math.min(1, 420 / w); c.scale(fit, fit); c.beginPath(); c.roundRect(-w / 2 - 14, -f.size * .72, w + 28, f.size * 1.44, 7); c.fillStyle = f.bg; c.fill(); text(c, f.s, 0, 1, f.size, { font: DISPLAY, color: f.color }); if (f.cut) { c.beginPath(); c.moveTo(-w / 2 - 5, 0); c.lineTo(w / 2 + 5, 0); c.lineWidth = 4; c.strokeStyle = C.red; c.stroke(); } c.restore(); }
  }
  /** Center a div: the table goes quiet and the design tool comes out. */
  guides(c, g) {
    const { x, y, half: h } = T.BOX, q = g.c, b = q.b, won = q.state === 'won'; const dim = q.state === 'aim' ? Math.min(.78, q.t * 2.4) : .78; c.save(); c.beginPath(); c.moveTo(20, H); c.lineTo(20, 270); c.arc(T.DOME.x, T.DOME.y, 250, Math.PI, 0); c.lineTo(520, H); c.closePath(); c.clip(); c.globalAlpha = dim; c.fillStyle = C.moss; c.fillRect(0, 0, W, H); c.globalAlpha = 1;
    if (won) { const pal = [C.butter, C.red, C.mustard, C.deep, C.trout, C.ice]; const n = this.calm ? 3 : 14; for (let i = 0; i < n; i++) { const a = q.t * 1.25 - .28 - i * .17; if (a < 0) continue; const s = Math.min(42 + (a * 330) ** 1.08, 42 + (n - i) * 44); c.beginPath(); c.rect(x - s, y - s, 2 * s, 2 * s); c.fillStyle = pal[i % 6]; c.fill(); c.lineWidth = 3; c.strokeStyle = C.ink; c.stroke(); } }
    c.beginPath(); c.rect(x - h, y - h, 2 * h, 2 * h); c.fillStyle = won ? C.butter : C.ice; c.fill(); c.lineWidth = 4; c.strokeStyle = C.ink; c.stroke();
    const col = won ? C.deep : C.red; c.lineWidth = won ? 3.4 : 2; c.strokeStyle = col; const reach = Math.min(1, q.state === 'aim' ? q.t * 3 : 1); c.beginPath(); c.moveTo(x, y - 440 * reach); c.lineTo(x, y + 520 * reach); c.moveTo(x - 260 * reach, y); c.lineTo(x + 270 * reach, y); c.stroke();
    if (!won) { c.setLineDash([5, 4]); c.beginPath(); c.moveTo(b.x, y - 74); c.lineTo(b.x, y + 74); c.strokeStyle = C.butter; c.stroke(); c.setLineDash([]); const L = 31 + q.off, R = 31 - q.off; for (const [n, s] of [[L, -1], [R, 1]]) { const edge = x + s * h, near = b.x + s * b.r; c.beginPath(); c.moveTo(near, y + 26); c.lineTo(edge, y + 26); c.lineWidth = 2; c.strokeStyle = C.red; c.stroke(); text(c, n + 'px', x + s * 74, y + 27, 21, { font: DISPLAY, color: C.butter, stroke: C.ink, sw: 6 }); }
      text(c, q.state === 'meh' ? `Shipped ${Math.abs(q.off)}px off.` : `${Math.abs(q.off)}px too far ${q.off < 0 ? 'left' : 'right'}`, x, y - 112, 30, { font: DISPLAY, color: C.butter, stroke: C.ink, sw: 8 }); text(c, q.state === 'meh' ? 'Nobody will notice. You will.' : 'Each flipper moves it one pixel', x, y + 108, 19, { color: C.butter, stroke: C.ink, sw: 6, weight: 800 }); if (q.state === 'aim') { c.fillStyle = C.ink; c.fillRect(x - 90, y + 132, 180, 8); c.fillStyle = C.mustard; c.fillRect(x - 88, y + 134, 176 * Math.max(0, 1 - q.t / 9), 4); } }
    else if (q.t > .55) { const w = 'Centered.'; c.font = `400 74px ${DISPLAY}`; let px = x - c.measureText(w).width / 2; const total = c.measureText(w).width, fit = Math.min(1, 440 / total); px = x - total * fit / 2; [...w].forEach((l, i) => { const t = q.t - .55 - i * .055; c.font = `400 ${74 * fit}px ${DISPLAY}`; const lw = c.measureText(l).width; if (t > 0) { const drop = this.calm ? 0 : Math.exp(-t * 9) * Math.cos(t * 26) * -70; text(c, l, px + lw / 2 + 4, y - 178 + drop + 6, 74 * fit, { font: DISPLAY, color: C.ink, stroke: C.ink, sw: 16 }); text(c, l, px + lw / 2, y - 178 + drop, 74 * fit, { font: DISPLAY, color: i % 2 ? C.mustard : C.butter, stroke: C.ink, sw: 10 }); } px += lw; });
      if (q.t > 1.6) text(c, 'Both axes. Nobody touch anything.', x, y + 116, 22, { color: C.butter, stroke: C.ink, sw: 8, weight: 800 }); if (q.t > 2.4) text(c, '+1,0,0,0', x, y + 168, 46, { font: DISPLAY, color: C.mustard, stroke: C.ink, sw: 10 }); }
    c.restore();
  }
}
export const CLIP = { x: 72, y: 400, w: 358, h: 520 };
