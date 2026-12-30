// Row A. Each moment is a function of an api and returns step, draw and pointer handlers. The stage is centred on 0,0; at least 360 by 560 is visible.
import { rr, rect, circ, ell, poly, line, path, text, at, lerp, inv, smooth, clamp, mix, spring, outBounce, TAU, alpha } from '../draw.js';

// The last four minutes of a Sunday. You may lean on the minute hand. It leans back.
export function A1(api) {
  const A = api.A, hum = api.loop('sine', 118, { lp: 300 }); let m = 56, floor = 56, held = false, lean = 0, tick = 0, over = 0, stolen = 0; const swing = spring(0, 90, 5); const cx = 0, cy = -92, R = 104;
  const angOf = v => v / 60 * TAU - Math.PI / 2;
  return {
    step(dt) {
      if (over) { over += dt; swing.step(dt); if (over > 2.6) api.done('Nobody has ever got five.'); return; }
      floor += dt * (held ? .09 : .17); const before = Math.floor(m * 15);
      if (held) { let a = Math.atan2(api.ptr.y - cy, api.ptr.x - cx) + Math.PI / 2; let v = ((a / TAU * 60) + 60) % 60; if (v < 30) v = 60; v = clamp(v, 56, 60); const want = Math.max(v < m ? lerp(m, v, .5) : v, Math.min(60, floor)); lean = lerp(lean, clamp(m - v, 0, 1), .2); m += (want - m) * Math.min(1, dt * 6); stolen += dt; if (m > 59.96 && floor < 59.8) m = 59.96; }
      else { lean *= .9; m += dt * .17; floor = Math.max(floor, m - .2); }
      hum.set(held ? .05 + lean * .06 : 0, 100 + lean * 60 + stolen * 2);
      tick += dt * (held ? .45 : 1); if (tick > 1) { tick = 0; A.tock(held ? 640 : 900, held ? .07 : .12); }
      if (Math.max(m, floor) >= 60) { m = 60; over = .001; held = false; hum.set(0); swing.x = 1; [0, .5, 1].forEach(q => { A.tone(392, 1.6, .12, { at: q }); A.tone(784, .8, .03, { at: q }); }); }
    },
    down(x, y) { if (Math.hypot(x - cx, y - cy) < R + 30) { held = true; api.A.squeak(.2); } }, up() { held = false; },
    draw(g, W, H, t) {
      const n = inv(56, 60, m), wall = mix('#F2A33A', '#B2553A', n); rect(g, -W / 2, -H / 2, W, H, wall); rect(g, -W / 2, 150, W, H, mix('#8C3B33', '#4F2433', n)); rect(g, -W / 2, 150, W, 5, '#FFF3DC');
      // the light through a window you cannot see, sliding off the wall
      g.save(); g.globalAlpha = .55 * (1 - n); poly(g, [[-W / 2, -H / 2 + n * 160], [20 - n * 160, -H / 2 + n * 200], [90 - n * 220, 150], [-W / 2, 150]], '#FFD27A'); g.restore();
      circ(g, cx + 7, cy + 9, R + 10, 'rgba(60,15,30,.28)'); circ(g, cx, cy, R + 10, '#1D2F6F'); circ(g, cx, cy, R, '#FFF3DC');
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R - 6, angOf(m), angOf(60)); g.fillStyle = '#F2A33A'; if (m < 59.98) g.fill();
      for (let i = 0; i < 60; i++) { const a = angOf(i), big = i % 5 === 0; line(g, [[cx + Math.cos(a) * (R - 7), cy + Math.sin(a) * (R - 7)], [cx + Math.cos(a) * (R - (big ? 20 : 12)), cy + Math.sin(a) * (R - (big ? 20 : 12))]], '#1D2F6F', big ? 4 : 1.6, 'butt'); }
      const a = angOf(m) + (held ? Math.sin(t * 60) * .006 * (1 + lean * 3) : 0), h = angOf(55 + n * 5); line(g, [[cx, cy], [cx + Math.cos(h) * 52, cy + Math.sin(h) * 52]], '#1D2F6F', 10); const bend = lean * 14; g.beginPath(); g.moveTo(cx - Math.cos(a) * 16, cy - Math.sin(a) * 16); g.quadraticCurveTo(cx + Math.cos(a) * 50 - Math.sin(a) * -bend, cy + Math.sin(a) * 50 - Math.cos(a) * bend, cx + Math.cos(a) * 88, cy + Math.sin(a) * 88); g.strokeStyle = '#E8382C'; g.lineWidth = 7; g.lineCap = 'round'; g.stroke(); circ(g, cx, cy, 9, '#E8382C');
      if (held) circ(g, cx + Math.cos(a) * 86, cy + Math.sin(a) * 86, 15, alpha('#E8382C', .3));
      // table: tea going cold, a school bag nobody has packed
      const s = held ? .25 : 1; for (let i = 0; i < 3; i++) { const k = (t * .3 * s + i / 3) % 1; ell(g, -92 + Math.sin(k * 5 + i) * 7, 118 - k * 62, 5 + k * 9, 9 + k * 8, `rgba(255,243,220,${.4 * (1 - k) * (1 - n * .8)})`); }
      rr(g, -116, 122, 48, 40, [3, 3, 16, 16], '#FFF3DC'); g.beginPath(); g.arc(-66, 139, 10, -1.4, 1.5); g.strokeStyle = '#FFF3DC'; g.lineWidth = 6; g.stroke(); ell(g, -92, 124, 21, 4, '#7A3A22');
      rr(g, 62, 98, 82, 78, [30, 30, 10, 10], '#1D2F6F'); rr(g, 72, 134, 62, 34, 8, '#2C479C'); line(g, [[72, 146], [134, 146]], '#F2A33A', 3); g.beginPath(); g.arc(103, 98, 13, Math.PI, 0); g.strokeStyle = '#1D2F6F'; g.lineWidth = 6; g.stroke();
      // calendar
      at(g, 0, 58, 0, 1, 1, () => { rr(g, -38, 0, 76, 70, 3, '#FFF3DC'); rect(g, -38, 0, 76, 17, '#E8382C'); text(g, 'Monday', 0, 47, 19, '"Abril Fatface"', '#1D2F6F'); }); if (!over || over < 1.2) at(g, 0, 58 + (over ? over * over * 320 : 0), over ? over * .9 : 0, 1, 1, () => { rr(g, -38, 0, 76, 70, 3, '#FFF9EC'); rect(g, -38, 0, 76, 17, '#E8382C'); text(g, 'Sunday', 0, 47, 19, '"Abril Fatface"', '#1D2F6F'); });
    } };
}

// A lift door held open, for someone carrying a plant much bigger than they are.
export function A2(api) {
  const A = api.A, motor = api.loop('sawtooth', 70, { lp: 260 }); let gap = 1, v = 0, dir = -1, wait = .8, dist = 1, inn = 0, step = 0, floor = 3, fl = 0, bump = 0, said = '', sayT = 0, over = 0, lets = 0; const D = 118;
  const word = (s, q = 1.6) => { said = s; sayT = q; };
  return {
    step(dt) {
      sayT -= dt; bump *= 1 - dt * 8; const p = api.ptr, hand = p.down && p.y > -210 && p.y < 240 && dist > 0;
      if (over) { over += dt; gap = Math.max(0, gap - dt * .55); motor.set(gap > 0 ? .06 : .035, gap > 0 ? 70 : 92); if (gap === 0) { fl += dt; if (fl > .8) { fl = 0; floor++; A.tone(880, .5, .1); A.tone(660, .7, .08, { at: .16 }); } if (floor === 6) api.done('Which floor? This one was fine.'); } return; }
      if (wait > 0) wait -= dt; else { v = lerp(v, dir * .34, dt * 5); gap += v * dt; }
      const reach = hand ? clamp(Math.abs(p.x) / D + .1, .16, 1) : 0;
      if (hand && gap < reach && dir < 0) { gap = reach; dir = 1; v = 1.1; bump = 1; A.thunk(.45); A.noise(.05, .18, 420); navigator.vibrate?.(16); word(['Sorry!', 'Coming!', 'One sec!', 'So kind!'][lets++ % 4]); }
      if (gap >= 1) { gap = 1; if (dir > 0) { dir = -1; wait = hand ? .5 : .25; v = 0; A.tock(300, .1); } }
      if (gap <= 0 && dir < 0) { gap = 0; v = 0; wait = 1.1; dir = 1; if (said !== 'Oh.') { word('Oh.', 1.2); A.thunk(.6); } }
      motor.set(wait > 0 ? 0 : .06, dir < 0 ? 66 : 84);
      if (gap > .16 && dist > 0) { dist -= dt / (lets ? 11 : 13); step += dt * 7.6; if (Math.floor(step / Math.PI) !== Math.floor((step - dt * 7.6) / Math.PI)) A.noise(.03, .05 + (1 - dist) * .16, 700, { q: 2 }); }
      if (dist <= 0) { inn = Math.min(1, inn + dt * 1.1); gap = Math.max(gap, .9); if (inn === 1) { over = .01; word('Cheers.', 3); A.tone(520, .1, .06, { type: 'triangle' }); A.tone(430, .16, .06, { type: 'triangle', at: .12 }); } }
    },
    down() {}, up() {},
    draw(g, W, H, t) {
      rect(g, -W / 2, -H / 2, W, H, '#9FD8C4'); for (let x = -W / 2; x < W / 2; x += 46) rect(g, x, -H / 2, 1.5, H, 'rgba(23,68,62,.12)'); rect(g, -W / 2, 232, W, H, '#17443E'); rect(g, -W / 2, 222, W, 10, '#FF5B3D');
      rr(g, -D - 20, -232, D * 2 + 40, 460, 4, '#17443E'); g.save(); g.beginPath(); g.rect(-D, -208, D * 2, 430); g.clip();
      rect(g, -D, -208, 240, 430, '#FFE9C9'); poly(g, [[-D, 222], [-22, 40], [22, 40], [D, 222]], '#E7A06B'); poly(g, [[-D, -208], [-22, -40], [-22, 40], [-D, 222]], '#FFD9A8'); poly(g, [[D, -208], [22, -40], [22, 40], [D, 222]], '#F6C48C'); rect(g, -22, -40, 44, 80, '#FFF6E6'); for (let i = 1; i < 6; i++) { const k = i * i / 25; ell(g, 0, lerp(-40, -200, k), 4 + k * 26, 1 + k * 7, '#FFF'); }
      for (const [k, s] of [[.25, -1], [.55, 1], [.62, -1]]) { const x = s * lerp(22, D, k), x2 = s * lerp(22, D, k + .2), y = lerp(40, 222, k), y2 = lerp(40, 222, k + .2), h = lerp(56, 300, k), h2 = lerp(56, 300, k + .2); poly(g, [[x, y], [x2, y2], [x2, y2 - h2], [x, y - h]], s < 0 ? '#D9825B' : '#C46F4B'); }
      const z = 1 - Math.max(0, dist), s = .17 + z * z * .93 + inn * .12, y = lerp(44, 214, z * z), b = Math.abs(Math.sin(step)) * 5 * s;
      if (!over) person(g, 0, y - b, s, step, t); g.restore();
      const o = gap * D; for (const q of [-1, 1]) { const x = q < 0 ? -D - o : o; g.save(); g.beginPath(); g.rect(-D, -208, D * 2, 430); g.clip(); rect(g, x, -208, D, 430, '#D3DFDB'); for (let i = 1; i < 6; i++) rect(g, x + i * 20, -208, 1.2, 430, 'rgba(23,68,62,.14)'); rect(g, q < 0 ? x + D - 7 : x, -208, 7, 430, bump > .2 ? '#FF5B3D' : '#17443E'); g.restore(); }
      if (over) text(g, 'mm.', 0, -20, 24, '900 #px "Big Shoulders Display"', alpha('#17443E', fl > .4 && floor === 4 ? .7 : 0));
      rr(g, -44, -276, 88, 36, 5, '#17443E'); text(g, String(floor), 0, -249, 27, '900 #px "Big Shoulders Display"', '#FFD27A'); poly(g, over ? [[24, -253], [30, -264], [36, -253]] : [[24, -264], [30, -253], [36, -264]], over ? '#FFD27A' : 'rgba(255,210,122,.25)');
      const p = api.ptr; if (p.down && !over) { const x = clamp(p.x, -D, D), sd = x < 0 ? -1 : 1; at(g, x, clamp(p.y, -190, 200), 0, sd, 1, () => { rr(g, -6, -11, W, 26, 12, '#E8382C'); rr(g, -26, -13, 42, 30, 13, '#F0B48E'); for (let i = 0; i < 4; i++) rr(g, -44 + bump * 4, -14 + i * 8, 30, 7.4, 4, '#F0B48E'); rr(g, -20, -24, 9, 20, 5, '#F0B48E'); }); }
      if (sayT > 0 && dist < .95) { const yy = lerp(-30, -150, z) - 6; rr(g, -52, yy - 24, 104, 34, 17, '#FFF'); text(g, said, 0, yy, 19, '900 #px "Big Shoulders Display"', '#17443E'); }
      if (over && gap < .05) text(g, 'she hums, not badly', 0, 266, 20, '900 #px "Big Shoulders Display"', '#9FD8C4');
    } };
}
function person(g, x, y, s, step, t) { at(g, x, y, Math.sin(step) * .03, s, s, () => { for (const q of [-1, 1]) line(g, [[q * 11, -70], [q * 12 + Math.sin(step) * q * 7, -4 - Math.max(0, Math.sin(step) * q) * 14]], '#1E4B8F', 17); rr(g, -31, -152, 62, 90, 22, '#FF5B3D'); circ(g, 0, -172, 21, '#C98660'); path(g, 'M-23 -170Q-24 -198 0 -198T23 -170Q8 -186 -23 -170Z', '#3A2016');
  rr(g, -30, -124, 60, 50, 6, '#F4F3EA'); rect(g, -34, -128, 68, 12, '#E3DFD0'); for (let i = 0; i < 9; i++) { const a = -1.25 + i * .31 + Math.sin(t * 5 + i) * .05 + Math.sin(step) * .05; at(g, 0, -124, a, 1, 1, () => { ell(g, 0, -56 - (i % 3) * 12, 11, 40 + (i % 3) * 9, i % 2 ? '#1F7A56' : '#2E9C6C'); line(g, [[0, -10], [0, -90]], 'rgba(10,60,40,.35)', 1.6); }); } for (const q of [-1, 1]) line(g, [[q * 28, -132], [q * 33, -108], [q * 20, -96]], '#E04A2F', 13); circ(g, -7, -176, 2.4, '#2A130B'); circ(g, 8, -176, 2.4, '#2A130B'); }); }

// Somebody else's umbrella. Push up until it catches, then mind who is under it.
export function A3(api) {
  const A = api.A, rain = api.loop('noise', 2400, { type: 'lowpass', q: .4 }), drum = api.loop('noise', 620, { q: .7 }); let open = 0, o = spring(0, 260, 14), ax = 0, tilt = 0, time = 0, drops = [], spl = [], grabY = 0; const beasts = [{ x: -118, k: 'cat', wet: 1, joy: 0 }, { x: 112, k: 'gull', wet: 1, joy: 0 }]; let last = 0;
  return {
    step(dt, t) {
      const p = api.ptr, W = api.W(), H = api.H(); time += dt; const px = clamp(p.x, -W / 2, W / 2); ax += (px - ax) * Math.min(1, dt * 7); tilt = lerp(tilt, clamp((px - ax) / 160, -.4, .4), dt * 8); o.to = open; o.step(dt);
      const ending = inv(26, 32, time), rate = (1 - ending) * (api.reduced ? 60 : 170); for (let i = 0; i < rate * dt + Math.random() - .5; i++) drops.push({ x: (Math.random() - .5) * (W + 60), y: -H / 2 - 20, v: 640 + Math.random() * 200 });
      const top = -50, r = 104; let hits = 0;
      drops = drops.filter(d => { d.y += d.v * dt; const dx = d.x - ax; if (open && Math.abs(dx) < r) { const cy = top + 44 - Math.sqrt(1 - (dx / r) ** 2) * 54 + dx * tilt * .6; if (d.y > cy && d.y < cy + 30) { spl.push({ x: d.x, y: cy, vx: dx * 1.2 + (Math.random() - .5) * 60, vy: -70 - Math.random() * 60, a: 1 }); hits++; return false; } } if (d.y > 206) { if (Math.random() < .5) spl.push({ x: d.x, y: 206, vx: (Math.random() - .5) * 60, vy: -60, a: .7 }); return false; } return true; });
      spl = spl.filter(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt; s.a -= dt * 3; return s.a > 0; });
      for (const b of beasts) { const dry = open && Math.abs(b.x - ax) < 92; const was = b.wet; b.wet = clamp(b.wet + (dry ? -dt / 3.2 : dt / 9 * (1 - ending))); b.joy = Math.max(0, b.joy - dt); if (was > 0 && b.wet === 0) { b.joy = 1; if (b.k === 'cat') { A.tone(620, .3, .06, { type: 'triangle', to: 480, a: .05 }); } else A.tone(1100, .2, .03, { type: 'sawtooth', to: 820, lp: 2000 }); } }
      rain.set((open ? .045 : .13) * (1 - ending * .95), open ? 900 : 3600); drum.set(open ? .1 * (1 - ending) : 0); if (hits && t - last > .05 && Math.random() < .5) { last = t; A.tone(260 + Math.random() * 240, .035, .04, { type: 'triangle' }); }
      if (!open && time > 5) { time = 3; if (!p.down) { o.v = api.reduced ? 1 : 3.2; A.noise(.07, .1, 500); } } /* it strains upwards until somebody helps */ if (time > 33) api.done(beasts.every(b => b.wet < .4) ? 'You put it back where it was.' : 'Someone is looking for this.');
    },
    down(x, y) { grabY = y; }, move(x, y) { if (!open && api.ptr.down) { o.x = clamp((grabY - y) / 150, 0, .5); o.v = 0; if (grabY - y > 62) { open = 1; time = 6; o.v = 9; A.noise(.18, .6, 380, { q: .5 }); A.tock(700, .3); A.tone(120, .2, .3, { to: 60 }); navigator.vibrate?.(24); } } }, up() {}, key() { if (!open) { open = 1; time = 6; o.v = 9; A.thunk(.8); } },
    draw(g, W, H, t) {
      const e = inv(25, 32, time); rect(g, -W / 2, -H / 2, W, H, mix('#2F6F8F', '#8FC1CC', e)); rect(g, -W / 2, 120, W, H, mix('#1D4C66', '#4E8C9C', e)); for (let i = -6; i < 7; i++) { const hh = 90 + (i * i * 37 % 80); rect(g, i * 92 - 40, 120 - hh, 78, hh, mix('#285F7D', '#79AFBD', e)); if (i % 3 === 0) rect(g, i * 92 - 12, 120 - hh + 24, 15, 20, '#FFD27A'); }
      for (let i = 0; i < 7; i++) ell(g, Math.sin(i * 9) * W * .42, 200 + i * 13, 50 + i * 9, 5, 'rgba(255,255,255,.07)');
      for (const b of beasts) at(g, b.x, 206, 0, 1, 1 + Math.sin(t * 3) * .015 + b.joy * Math.sin(b.joy * 30) * .06, () => (b.k === 'cat' ? cat : gull)(g, b, t));
      line(g, [], '#fff'); g.beginPath(); for (const d of drops) { g.moveTo(d.x, d.y); g.lineTo(d.x, d.y - 17); } g.strokeStyle = 'rgba(214,236,244,.62)'; g.lineWidth = 1.7; g.stroke(); for (const s of spl) circ(g, s.x, s.y, 1.9, `rgba(214,236,244,${s.a})`);
      const k = o.x, cw = lerp(11, 112, clamp(k, 0, 1.25)), top = lerp(70, 0, k); at(g, ax, open ? 0 : 0, tilt * .5, 1, 1, () => { line(g, [[0, -106 + top], [0, 176]], '#0B3A4A', 5); path(g, 'M0 170V188Q0 206 15 206T30 192', null, '#C98A3E', 10); const y = -4 + top * .7, u = -110 + top; const pts = [-1, -.6, -.2, .2, .6, 1]; g.beginPath(); g.moveTo(-cw, y); g.bezierCurveTo(-cw, lerp(y - 60, u, .6), -cw * .5, u, 0, u); g.bezierCurveTo(cw * .5, u, cw, lerp(y - 60, u, .6), cw, y); for (let i = 4; i >= 0; i--) g.quadraticCurveTo((pts[i] + pts[i + 1]) / 2 * cw, y - 16 * clamp(k), pts[i] * cw, y + (i % 5 ? 3 : 0)); g.fillStyle = '#E8382C'; g.fill(); g.save(); g.clip(); poly(g, [[0, u], [cw * .2, y + 10], [cw * .6, y + 10]], '#C42A22'); poly(g, [[0, u], [-cw * .2, y + 10], [-cw * .6, y + 10]], '#C42A22'); poly(g, [[0, u], [cw, y + 20], [cw * 1.4, y - 30]], '#C42A22'); g.restore(); line(g, [[0, u - 9], [0, u]], '#0B3A4A', 4);
        at(g, 13, 150, -tilt * 1.6 + Math.sin(t * 2) * .08, 1, 1, () => { line(g, [[-10, 0], [2, 10]], '#FFF', 1.4); rr(g, -4, 9, 62, 24, 3, '#F6C9CF'); text(g, 'R. Holm', 27, 26, 15, '"Oleo Script"', '#0B3A4A'); }); });
    } };
}
function cat(g, b, t) { const c = mix('#F2A33A', '#7D5A35', b.wet), q = b.wet * 5; path(g, `M34 -6Q62 -8 56 ${-36 - (1 - b.wet) * 20}`, null, c, 10); ell(g, 6, -26, 32 - q, 28 - q, c); circ(g, -12, -56 + q, 22 - q * .6, c); for (const s of [-1, 1]) poly(g, [[-12 + s * 19, -60 + q], [-12 + s * (17 + b.wet * 8), -84 + q * 4], [-12 + s * 4, -73 + q]], c); const sh = b.wet < .3; for (const s of [-1, 1]) sh ? path(g, `M${-15 + s * 8 - 3} -56q3 -4 6 0`, null, '#0B3A4A', 2) : circ(g, -12 + s * 8, -56 + q, 2.6, '#0B3A4A'); path(g, `M-15 ${-49 + q}q3 3 6 0`, null, '#0B3A4A', 1.8); rect(g, -14, -8, 9, 8, c); rect(g, 8, -8, 9, 8, c); }
function gull(g, b, t) { const sh = b.wet > .3 ? Math.sin(t * 40) * b.wet : 0; for (const s of [-6, 8]) line(g, [[s, -16], [s, 0], [s - 7, 0]], '#FF8A3C', 3.4); g.translate(sh, b.wet * 5); path(g, 'M-24 -34Q-20 -12 8 -13Q32 -14 46 -26Q20 -52 -6 -48Z', '#F7FBFD'); path(g, 'M-2 -40Q24 -44 50 -24Q22 -16 2 -26Z', '#9DB4BF'); circ(g, -18, -56 + b.wet * 9, 14, '#F7FBFD'); poly(g, [[-30, -59 + b.wet * 9], [-50, -52 + b.wet * 9], [-29, -50 + b.wet * 9]], '#FFB52E'); circ(g, -22, -59 + b.wet * 9, 2.4, '#0B3A4A'); }

// Being right, quietly. Hold the word down until it stops wanting out.
export function A4(api) {
  const A = api.A, strain = api.loop('triangle', 160, { lp: 900 }); const words = ['Actually,', "I think you'll find", 'IT WAS 1986.']; const theirs = ['It was 1987. I was there.', '1987. Definitely. The hot one.', 'I will look it up, then.']; let n = 0, size = .12, calm = 0, over = 0, blurt = 0, phase = 0; const wob = spring(1, 240, 9);
  return {
    step(dt, t) {
      wob.step(dt); phase += dt;
      if (blurt > 0) { blurt -= dt; if (blurt <= 0) { size = .12; phase = 0; } strain.set(0); return; }
      if (over) { over += dt; if (over > 4.6 && over - dt <= 4.6) A.chord([330, 415, 494, 659], 2.4, .035, .12); if (over > 7.4) api.done('Warm, though. Wasn\'t it.'); return; }
      if (phase < 1.1) return; const press = api.ptr.down && Math.hypot(api.ptr.x, api.ptr.y - 96) < 150;
      size += dt * (press ? -.3 + n * .055 : .22 + n * .09); if (!press && size > .3 && Math.random() < dt * 8) wob.v += 1.2; strain.set(press && size > .1 ? .06 + size * .06 : 0, 130 + size * 240 + (press ? Math.sin(t * 34) * 9 : 0));
      if (size >= 1) { blurt = 2.6; A.noise(.09, .5, 900); A.tone(300, .2, .25, { to: 90 }); wob.v = 6; }
      if (size <= .08 && press) { n++; phase = 0; size = .1; strain.set(0); A.tone(190, .35, .22, { to: 90 }); A.noise(.1, .1, 300, { type: 'lowpass' }); navigator.vibrate?.(12); if (n === 3) over = .01; } size = Math.max(.08, size);
    },
    down() { wob.v -= 3; A.squeak(size * .5); }, up() {},
    draw(g, W, H, t) {
      rect(g, -W / 2, -H / 2, W, H, '#DDE6D2'); rect(g, -W / 2, 214, W, H, '#5E7A63'); for (let i = -9; i < 10; i++) rect(g, i * 60 - 5, -H / 2, 9, H / 2 + 214, 'rgba(94,122,99,.08)');
      // the uncle
      const warm = over ? inv(3.4, 6, over) : 0, looking = over > .8 && over < 3.4; at(g, 0, -128, Math.sin(t * 1.4) * .012, 1, 1, () => { path(g, 'M-104 132Q-104 40 0 36T104 132Z', '#C9543D'); rr(g, -48, -54, 96, 104, 44, '#EDB793'); path(g, 'M-50 -10Q-56 -62 0 -64T50 -10Q46 -40 0 -44T-50 -10Z', '#8A8D86'); const dn = looking ? 6 : 0; for (const s of [-1, 1]) { circ(g, s * 18, -10 + dn, 3.6, '#2E4636'); line(g, [[s * 9, -25 - (looking ? 5 : 0)], [s * 28, -23 - (over > 2.4 ? 9 : 0)]], '#8A8D86', 5); } path(g, 'M-4 -6q-5 14 6 14', null, '#CC8E6B', 3); const talk = !over && phase < 1.5 ? Math.abs(Math.sin(t * 13)) * 8 : 0; ell(g, 0, 26, over > 2.6 ? 6 : 15, 2 + talk, '#7C2E2A'); rr(g, -27, 12, 54, 9, 5, '#8A8D86'); if (looking || over > 3) { rr(g, 40, 70, 34, 56, 5, '#2E4636'); rr(g, 44, 75, 26, 42, 2, '#DDE6D2'); } });
      const line1 = blurt > 0 ? 'Well. No need to shout.' : over ? (over > 3 ? 'Huh. 1986.' : 'Hm.') : theirs[n]; if (phase > .15 || over) { rr(g, -165, -276, 330, 46, 23, '#FFF'); poly(g, [[10, -232], [34, -232], [18, -212]], '#FFF'); text(g, line1, 0, -246, 23, 'italic 500 #px "EB Garamond"', '#2E4636', { maxW: 304 }); }
      // you: a throat with a word in it
      const s = blurt > 0 ? 0 : over ? .1 : size, r = lerp(16, 122, s), sq = wob.x; path(g, `M-150 ${H / 2}V262Q-150 214 -70 208Q-52 206 -52 180V96H52V180Q52 206 70 208Q150 214 150 262V${H / 2}Z`, '#EFC6A6'); path(g, `M-150 ${H / 2}V262Q-150 222 -76 212Q0 262 76 212Q150 222 150 262V${H / 2}Z`, '#2E4636');
      path(g, 'M-84 40Q-84 104 0 116T84 40Z', '#EFC6A6'); path(g, `M-18 ${74}q18 ${over ? 5 + warm * 9 : -3} 36 0`, null, '#9C4A3C', 4); if (over) for (const q of [-1, 1]) ell(g, q * 54, 66, 15, 9, alpha('#E8776A', .55 * warm)); poly(g, [[-90, 40], [90, 40], [84, 26], [-84, 26]], '#DDE6D2');
      if (over) { circ(g, 0, 176 + Math.min(1, over) * 70, 19 + Math.sin(t * 3) * 2, '#FFD27A'); circ(g, 0, 246, 34 + warm * 24, alpha('#FFD27A', .28 * warm)); }
      else if (s > 0 && phase > .5) { at(g, 0, 150 - s * 50, 0, 1 / Math.sqrt(sq || 1), sq || 1, () => { ell(g, 0, 0, r * 1.25, r * .82, '#F4F3EA'); g.strokeStyle = '#2E4636'; g.lineWidth = 3; g.stroke(); ell(g, -r * .6, -r * .4, r * .2, r * .1, '#FFF', -.5); text(g, words[n], 0, r * .16, 12 + 24 * s, 'italic 500 #px "EB Garamond"', '#2E4636', { maxW: r * 2.1 }); }); if (api.ptr.down) { at(g, clamp(api.ptr.x, -90, 90), 150 - s * 50 - r * .8 * sq, 0, 1, 1, () => { rr(g, -19, -110, 38, 118, 19, '#E9B48F'); rr(g, -11, -8, 22, 13, 7, '#F9DCC8'); }); } }
      if (blurt > 0) { const k = 1 + (2.6 - blurt) * .06; at(g, 0, 40, -.05, k, k, () => { rr(g, -160, -44, 320, 84, 42, '#E8382C'); text(g, words[n], 0, 14, 40, 'italic 500 #px "EB Garamond"', '#FFF', { maxW: 280 }); }); }
    } };
}
