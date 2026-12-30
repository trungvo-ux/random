// Jointed paper puppets. The root is moved by a performance; everything else hangs off it and has opinions.
import { clamp, lerp } from './motion.js';
const TAU = Math.PI * 2;
export const INK = '#3b1426';
const LOOK = {
  ham: { s: 1.12, body: '#ee4b2b', trim: '#ffe14a', face: '#ffd2b0', limb: '#3b1426', leg: '#3b1426', w: 1.35, lean: 1.5, stiff: 9, z: 0.2, lift: 34, foot: '#ffe14a' },
  shy: { s: 0.84, body: '#9fd6ea', trim: '#ffffff', face: '#e9f6f4', limb: '#5b9fbf', leg: '#2b6d8a', w: 1.02, lean: 0.6, stiff: 8, z: 0.6, lift: 0, foot: '#164a5e' },
  pro: { s: 1.14, body: '#1d4f63', trim: '#ffffff', face: '#ffe6d6', limb: '#1d4f63', leg: '#12323f', w: 0.82, lean: 0.55, stiff: 18, z: 0.9, lift: 5, foot: '#0b2029' },
  drunk: { s: 1.02, body: '#c98a12', trim: '#7a2f4d', face: '#ffcdbb', limb: '#a56f0b', leg: '#6d4a2a', w: 1.12, lean: 2.1, stiff: 5.5, z: 0.16, lift: 0, foot: '#3b1426' },
  chorus: { s: 0.8, body: '#ff86a0', trim: '#ffffff', face: '#ffe3da', limb: '#ffe3da', leg: '#ffe3da', w: 0.78, lean: 0.9, stiff: 11, z: 0.35, lift: 16, foot: '#d42657' },
};

export class Puppet {
  constructor(id, voice = 0) {
    this.id = id; this.voice = voice; this.look = LOOK[id]; this.x = 0; this.y = 0; this.px = 0; this.py = 0; this.vx = 0; this.vy = 0;
    this.th = 0; this.om = 0; this.hd = 0; this.ho = 0; this.sq = 0; this.sv = 0; this.bow = 0; this.fly = 1; this.fv = 0; this.trap = 0; this.on = false; this.scale = 1; this.floor = 500;
    this.blink = Math.random() * 4; this.gx = 0; this.gy = 0; this.pts = null; this.ph = Math.random() * 9; this.cape = 0; this.cv = 0; this.steps = 0;
  }
  k() { return this.look.s * this.scale; }
  frame() { // torso anchors
    const k = this.k(), w = this.look.w, s = Math.sin(this.th + this.bow * 0.95), c = Math.cos(this.th + this.bow * 0.95), sq = 1 - this.sq;
    const P = (a, b) => ({ x: this.x + (a * c - b * s) * k, y: this.y + (a * s + b * c * sq) * k });
    return { P, hip: P(0, 0), hl: P(-9 * w, 0), hr: P(9 * w, 0), sl: P(-19 * w, -52), sr: P(19 * w, -52), neck: P(0, -60) };
  }
  reset() {
    const f = this.frame(), k = this.k(), leg = (a, d) => [a.x, a.y, a.x + d, a.y + 34 * k, a.x, a.y + 68 * k], arm = (a, d) => [a.x, a.y, a.x + d, a.y + 25 * k, a.x + d * 1.4, a.y + 50 * k];
    this.pts = [leg(f.hl, -1), leg(f.hr, 1), arm(f.sl, -8 * k), arm(f.sr, 8 * k)].map(c => ({ c, o: c.slice() }));
  }
  step(dt, tx, ty, t, sound) {
    const L = this.look, k = this.k();
    this.fv += ((this.on ? 0 : 1) - this.fly) * 60 * dt - this.fv * 11 * dt; this.fly = clamp(this.fly + this.fv * dt, -0.05, 1.2);
    this.trap = Math.max(0, this.trap - dt * 1.9);
    const rise = this.trap > 0 ? 170 * Math.pow(this.trap, 1.6) : 0, stand = this.floor - 68 * k;
    let y = Math.min(stand + ty, stand + 10 * k), below = stand + ty - y; y += rise - this.fly * 640;
    if (below > 0 && !this.hit) { this.sv += clamp(this.vy / 260, 0, 5); this.hit = 1; } else if (below <= 0) this.hit = 0;
    const nvx = (tx - this.x) / dt, nvy = (y - this.y) / dt, ax = clamp((nvx - this.vx) / dt, -9000, 9000), ay = clamp((nvy - this.vy) / dt, -9000, 9000);
    if (ay < -5200 && ty > -8) this.sv += 0.35;
    this.vx = nvx; this.vy = nvy; this.x = tx; this.y = y;
    // the hips are led by a rod, so the shoulders arrive when they arrive
    const goal = clamp(nvx * 0.00055 * L.lean, -0.5, 0.5) + (this.id === 'drunk' ? 0.09 * Math.sin(t * 1.7 + 1) : this.id === 'shy' ? -0.05 : 0);
    this.om += ((goal - this.th) * L.stiff * L.stiff - 2 * L.z * L.stiff * this.om - ax * 0.0042 * L.lean) * dt; this.th = clamp(this.th + this.om * dt, -0.85, 0.85);
    this.ho += ((-this.th * 0.55 - this.hd) * 170 - 7 * this.ho - this.om * 9) * dt; this.hd = clamp(this.hd + this.ho * dt, -0.6, 0.6);
    this.sv += (-this.sq * 420 - this.sv * 17) * dt; this.sq = clamp(this.sq + this.sv * dt, -0.22, 0.4);
    this.cv += ((clamp(-nvx * 0.0012, -1, 1) - this.cape) * 60 - this.cv * 6) * dt; this.cape += this.cv * dt;
    this.blink -= dt; if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 4;
    if (!this.pts) this.reset();
    const f = this.frame(), an = [f.hl, f.hr, f.sl, f.sr], sp = Math.hypot(nvx, nvy), energy = clamp(sp / 900, 0, 1);
    this.pts.forEach((q, i) => {
      const c = q.c, o = q.o, isLeg = i < 2, seg = (isLeg ? 34 : 25) * k, side = i % 2 ? 1 : -1;
      if (Math.hypot(c[0] - an[i].x, c[1] - an[i].y) > 260) { this.reset(); return; }
      for (let j = 2; j < 6; j += 2) {
        const vx = (c[j] - o[j]) * (isLeg ? 0.975 : 0.985), vy = (c[j + 1] - o[j + 1]) * 0.982; o[j] = c[j]; o[j + 1] = c[j + 1];
        let gx = 0, gy = 1900;
        if (!isLeg) { gx = side * 620; if (j === 4) { gy -= L.lift * 95 * (0.25 + energy) + energy * 900; if (this.id === 'shy') { gx = -side * 1500; gy = 400; } if (this.id === 'chorus') gx = side * 1400; } }
        else if (this.id === 'chorus' && energy > 0.12 && j === 4) { const kick = Math.sin(t * 15 + (i ? Math.PI : 0)); gx = kick * 5200 * energy; gy -= Math.max(0, kick) * 7000 * energy; }
        else if (j === 4) gx = side * 90;
        c[j] += vx + gx * dt * dt; c[j + 1] += vy + gy * dt * dt;
      }
      for (let it = 0; it < 4; it++) {
        c[0] = an[i].x; c[1] = an[i].y;
        for (let j = 0; j < 4; j += 2) { const dx = c[j + 2] - c[j], dy = c[j + 3] - c[j + 1], d = Math.hypot(dx, dy) || 1, e = (d - seg) / d, a = j ? 0.5 : 0; c[j] += dx * e * a; c[j + 1] += dy * e * a; c[j + 2] -= dx * e * (1 - a); c[j + 3] -= dy * e * (1 - a); }
        if (isLeg && this.trap <= 0) for (let j = 3; j < 6; j += 2) if (c[j] > this.floor) { if (o[j] < this.floor - 1.2 && sound) this.steps = Math.max(this.steps, clamp((this.floor - o[j]) / 6, 0, 1)); c[j] = this.floor; c[j - 1] = lerp(c[j - 1], o[j - 1], 0.25); }
      }
    });
  }
  look_at(x, y) { const f = this.frame(), dx = x - f.neck.x, dy = y - f.neck.y + 24, d = Math.hypot(dx, dy) || 1; this.gx += (dx / d - this.gx) * 0.14; this.gy += (dy / d - this.gy) * 0.14; }

  strings(g, top) {
    if (!this.pts || this.fly > 1.05) return; const f = this.frame(), k = this.k(), hx = f.P(0, -104), by = Math.max(top, hx.y - 170 * k) , lean = clamp(this.vx * 0.012, -20, 20), bx = hx.x + lean, w = 30 * k;
    const tilt = clamp(this.vx * 0.0002, -0.3, 0.3), L = { x: bx - w, y: by - tilt * w }, R = { x: bx + w, y: by + tilt * w }, a = this.pts[2].c, b = this.pts[3].c;
    g.strokeStyle = 'rgba(255,255,255,.62)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(bx, by); g.lineTo(hx.x, hx.y); g.moveTo(L.x, L.y); g.lineTo(a[4], a[5]); g.moveTo(R.x, R.y); g.lineTo(b[4], b[5]); g.stroke();
    g.lineCap = 'round'; g.strokeStyle = '#8a4a23'; g.lineWidth = 6 * k; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + 4, by - 400); g.moveTo(L.x, L.y); g.lineTo(R.x, R.y); g.stroke(); g.strokeStyle = '#d98f4e'; g.lineWidth = 2 * k; g.beginPath(); g.moveTo(L.x, L.y - 1.5); g.lineTo(R.x, R.y - 1.5); g.stroke();
  }

  draw(g, mood) {
    if (!this.pts || this.fly > 1.05) return;
    const L = this.look, k = this.k(), f = this.frame(), id = this.id, a = this.th + this.bow * 0.95, w = L.w;
    const paper = (fill, path) => { g.beginPath(); path(); g.save(); g.translate(1.6 * k, 2.2 * k); g.fillStyle = 'rgba(40,8,24,.34)'; g.fill(); g.restore(); g.beginPath(); path(); g.fillStyle = fill; g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 0.9 * k; g.stroke(); };
    const seg = (x1, y1, x2, y2, r1, r2, c) => paper(c, () => { const n = Math.atan2(y2 - y1, x2 - x1); g.arc(x1, y1, r1 * k, n + Math.PI / 2, n - Math.PI / 2); g.arc(x2, y2, r2 * k, n - Math.PI / 2, n + Math.PI / 2); g.closePath(); });
    const pin = (x, y) => { g.fillStyle = '#ffe14a'; g.beginPath(); g.arc(x, y, 2 * k, 0, TAU); g.fill(); g.fillStyle = 'rgba(59,20,38,.6)'; g.beginPath(); g.arc(x + 0.5 * k, y + 0.5 * k, 0.8 * k, 0, TAU); g.fill(); };
    const limb = (i, r, c, end) => { const q = this.pts[i].c; seg(q[2], q[3], q[4], q[5], r * 0.9, r * 0.72, c); end(q); seg(q[0], q[1], q[2], q[3], r, r * 0.9, c); pin(q[2], q[3]); };
    const foot = q => { const d = this.look.face_dir || 1; paper(L.foot, () => g.ellipse(q[4] + 4 * k * d, q[5] - 2 * k, 10 * k * (id === 'ham' ? 1.15 : 1), 5 * k, 0, 0, TAU)); };
    const hand = q => paper(id === 'pro' ? '#ffffff' : L.face, () => g.arc(q[4], q[5], 6.4 * k * (id === 'ham' ? 1.25 : 1), 0, TAU));
    const flat = (fill, path) => { g.beginPath(); path(); g.fillStyle = fill; g.fill(); };
    const T = fn => { g.save(); g.translate(this.x, this.y); g.rotate(a); g.scale(k, k * (1 - this.sq)); fn(); g.restore(); };
    const cut = (fill, path) => { g.beginPath(); path(); g.save(); g.translate(1.6, 2.2); g.fillStyle = 'rgba(40,8,24,.34)'; g.fill(); g.restore(); g.beginPath(); path(); g.fillStyle = fill; g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 0.9; g.stroke(); };
    g.lineJoin = 'round'; g.lineCap = 'round';
    // behind
    if (id === 'ham') T(() => { const c = this.cape * 46; cut('#7b1236', () => { g.moveTo(-24, -56); g.bezierCurveTo(-46 + c * 0.4, -20, -44 + c, 16, -50 + c * 1.5, 40); for (let i = 0; i < 5; i++) { const x = -50 + c * 1.5 + i * 24; g.quadraticCurveTo(x + 8, 50, x + 20, 38); } g.bezierCurveTo(44 + c, 12, 46 + c * 0.4, -20, 24, -56); g.closePath(); }); });
    if (id === 'chorus') T(() => { for (let i = -2; i <= 2; i++) { g.save(); g.translate(0, -4); g.rotate(i * 0.5 + this.cape * 0.7); cut(i % 2 ? '#ffffff' : '#ffc3cd', () => { g.ellipse(0, 20, 9, 26, 0, 0, TAU); }); g.restore(); } });
    limb(0, 7.5, L.leg, foot); limb(1, 7.5, L.leg, foot);
    limb(2, 6.5, L.limb, hand);
    T(() => {
      if (id === 'ham') {
        cut(L.body, () => { g.moveTo(-20, -58); g.bezierCurveTo(-38, -44, -36, 0, -18, 8); g.lineTo(18, 8); g.bezierCurveTo(36, 0, 38, -44, 20, -58); g.closePath(); });
        flat('#ffe14a', () => { g.rect(-28, -6, 56, 6); }); flat('#ffffff', () => { g.moveTo(-12, -58); g.lineTo(0, -40); g.lineTo(12, -58); g.closePath(); });
        for (let i = 0; i < 3; i++) flat('#ffe14a', () => g.arc(0, -34 + i * 11, 2.6, 0, TAU));
      } else if (id === 'shy') {
        cut(L.body, () => { g.moveTo(-14, -56); g.bezierCurveTo(-30, -30, -30, 6, -20, 12); g.lineTo(20, 12); g.bezierCurveTo(30, 6, 30, -30, 14, -56); g.closePath(); });
        for (let i = 0; i < 3; i++) flat('rgba(255,255,255,.65)', () => g.rect(-25 + (i === 0 ? 3 : 0), -30 + i * 14, 50 - (i === 0 ? 6 : 0), 5));
      } else if (id === 'pro') {
        cut(L.body, () => { g.moveTo(-17, -58); g.lineTo(-14, -20); g.lineTo(-17, 8); g.lineTo(17, 8); g.lineTo(14, -20); g.lineTo(17, -58); g.closePath(); });
        flat('#0f3443', () => { g.moveTo(0, -40); g.lineTo(-15, 8); g.lineTo(15, 8); g.closePath(); }); flat('#ffffff', () => g.rect(8, -46, 6, 3));
      } else if (id === 'drunk') {
        cut(L.body, () => { g.moveTo(-18, -57); g.bezierCurveTo(-30, -30, -30, -4, -24, 14); g.lineTo(-4, 10); g.lineTo(3, 15); g.lineTo(24, 9); g.bezierCurveTo(29, -10, 28, -36, 18, -57); g.closePath(); });
        flat('#fff', () => { g.moveTo(-9, -57); g.lineTo(-3, -22); g.lineTo(9, -57); g.closePath(); }); g.save(); g.translate(0, -54); g.rotate(0.3 - this.th * 1.3); flat(L.trim, () => { g.moveTo(-3, 0); g.lineTo(3, 0); g.lineTo(6, 30); g.lineTo(0, 37); g.lineTo(-6, 30); g.closePath(); }); g.restore();
        flat('#8f5f08', () => g.rect(8, -12, 12, 9));
      } else {
        cut(L.body, () => { g.moveTo(-13, -56); g.bezierCurveTo(-20, -36, -7, -22, -17, 4); g.lineTo(17, 4); g.bezierCurveTo(7, -22, 20, -36, 13, -56); g.closePath(); }); flat('#d42657', () => g.rect(-11, -24, 22, 5));
      }
      pin0(g, -19 * w, -51); pin0(g, 19 * w, -51);
    });
    limb(3, 6.5, L.limb, hand);
    // head
    g.save(); g.translate(f.neck.x, f.neck.y); g.rotate(a + this.hd); g.scale(k, k);
    if (id === 'shy') cut('#ffffff', () => { g.ellipse(0, 2, 21, 9, 0, 0, TAU); }); else flat(L.face, () => g.rect(-5, -8, 10, 14));
    if (id === 'pro') cut('#241018', () => { g.moveTo(-22, 0); g.bezierCurveTo(-28, -56, 28, -56, 22, 0); g.closePath(); });
    if (id === 'chorus') for (let i = -1; i <= 1; i++) { g.save(); g.translate(0, -40); g.rotate(i * 0.42 - this.cape * 0.5 - this.hd); cut(i ? '#ffffff' : '#ffe14a', () => { g.moveTo(0, 6); g.bezierCurveTo(-15, -14, -9, -38, 3, -42); g.bezierCurveTo(14, -28, 10, -8, 0, 6); }); g.restore(); }
    const rx = id === 'ham' ? 23 : id === 'shy' ? 20 : id === 'pro' ? 16 : id === 'drunk' ? 20 : 16.5, ry = id === 'pro' ? 22 : id === 'ham' ? 22 : 20;
    cut(L.face, () => g.ellipse(0, -24, rx, ry, 0, 0, TAU));
    const gx = this.gx * 3.4, gy = this.gy * 2.6, shut = this.blink < 0 ? 0.12 : 1, ey = id === 'shy' ? -22 : -27, sep = rx * 0.4;
    flat(id === 'drunk' ? '#ff8d7a' : 'rgba(240,80,90,.35)', () => { g.arc(-rx * 0.6, -17, 4.4, 0, TAU); g.arc(rx * 0.6, -17, 4.4, 0, TAU); });
    for (const s of [-1, 1]) { const lid = id === 'drunk' ? 0.55 : id === 'pro' ? 0.8 : 1; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(s * sep, ey, 5.2, 6 * shut * lid, 0, 0, TAU); g.fill(); if (shut === 1) { g.fillStyle = INK; g.beginPath(); g.arc(s * sep + gx * 0.7, ey + gy * lid * 0.7, 2.9, 0, TAU); g.fill(); } if (id === 'drunk') { g.strokeStyle = INK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(s * sep - 6, ey - 3 + s); g.lineTo(s * sep + 6, ey - 3 - s); g.stroke(); } }
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath();
    if (id === 'ham') { const up = clamp(this.vy * -0.004 + this.vx * 0.002, -4, 6); g.lineWidth = 3; g.moveTo(-14, -37 - up); g.lineTo(-4, -35); g.moveTo(4, -35); g.lineTo(14, -37 - up); g.stroke(); flat(INK, () => { g.moveTo(0, -17); g.bezierCurveTo(8, -22, 16, -10, 27, -20 - up); g.bezierCurveTo(22, -6, 8, -8, 0, -13); g.bezierCurveTo(-8, -8, -22, -6, -27, -20 - up); g.bezierCurveTo(-16, -10, -8, -22, 0, -17); }); flat('#b51d3a', () => g.ellipse(0, -8, 5, 3 + mood * 3, 0, 0, TAU)); }
    else if (id === 'shy') { g.moveTo(-3, -11); g.quadraticCurveTo(0, -12.5 + mood * 3, 3, -11); g.stroke(); cut('#2b6d8a', () => { g.moveTo(-23, -18); g.bezierCurveTo(-28, -52, 28, -52, 23, -18); g.bezierCurveTo(16, -32, 11, -21 , 5, -31); g.bezierCurveTo(1, -21, -5, -23, -7, -31); g.bezierCurveTo(-12, -20, -18, -26, -23, -18); }); }
    else if (id === 'pro') { g.moveTo(-4, -11); g.lineTo(5, -11 - mood); g.stroke(); flat('#241018', () => { g.moveTo(-17, -28); g.bezierCurveTo(-14, -52, 14, -52, 17, -28); g.lineTo(15, -36); g.lineTo(-15, -36); g.closePath(); }); }
    else if (id === 'drunk') { flat('#e23a3a', () => g.arc(1, -19, 5.4, 0, TAU)); g.moveTo(-6, -9); g.quadraticCurveTo(-1, -5, 3, -9); g.quadraticCurveTo(6, -12, 9, -9); g.stroke(); g.save(); g.translate(5, -41); g.rotate(0.24 - this.hd * 0.9 - this.th * 0.5); cut('#7a2f4d', () => { g.rect(-13, -26, 26, 27); }); cut('#7a2f4d', () => g.ellipse(0, 2, 22, 4.5, 0, 0, TAU)); flat('#ffe14a', () => g.rect(-13, -7, 26, 5)); g.restore(); }
    else { g.moveTo(-5, -13); g.quadraticCurveTo(0, -7 + mood * 2, 5, -13); g.stroke(); flat('#d42657', () => { g.moveTo(-17, -29); g.bezierCurveTo(-14, -50, 14, -50, 17, -29); g.quadraticCurveTo(0, -42, -17, -29); }); }
    if (id === 'ham') { g.save(); g.translate(0, -42); g.rotate(-this.hd * 0.8); g.save(); g.translate(12, -6); g.rotate(-this.cape * 0.9 + 0.5); cut('#ffffff', () => { g.moveTo(0, 0); g.bezierCurveTo(-8, -22, 4, -44, 22, -44); g.bezierCurveTo(26, -26, 14, -6, 0, 0); }); g.restore(); cut('#7b1236', () => { g.moveTo(-27, 3); g.bezierCurveTo(-24, -22, 22, -24, 27, 3); g.quadraticCurveTo(0, -7, -27, 3); }); g.restore(); }
    g.restore();
  }
}
const pin0 = (g, x, y) => { g.fillStyle = '#ffe14a'; g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill(); };
