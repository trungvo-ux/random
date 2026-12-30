// Row B.
import { rr, rect, circ, ell, poly, line, path, text, at, lerp, inv, smooth, clamp, mix, spring, seeded, TAU, alpha } from '../draw.js';

// The pause before a spring overshoots. Pull, let go, and time gives out at the top. Stir the dust while you are in there.
export function B1(api) {
  const A = api.A, drone = api.loop('sine', 220, { lp: 1200 }), airy = api.loop('noise', 900, { q: 3 }); const TOP = -236, REST = -20; let y = REST, v = 0, held = false, slow = 1, pause = 0, paused = false, crossed = false, trace = [], go = 0, idle = 0, peak = null, settle = 0, tT = 0; const dust = Array.from({ length: 90 }, () => ({ x: (Math.random() - .5) * 700, y: (Math.random() - .5) * 700, vx: 0, vy: 0, r: 1 + Math.random() * 3.2 }));
  return {
    step(dt) {
      const p = api.ptr; if (held) { const want = clamp(p.y, REST - 40, 214); y += (want - y) * Math.min(1, dt * 14); if (Math.abs(want - y) > 3 && Math.random() < dt * 24) A.tone(180 + (y - REST) * 1.6, .06, .03, { type: 'triangle' }); drone.set(0); trace = []; return; }
      const rising = go && !paused && v < 0 && y < REST; if (rising) slow = Math.min(slow, clamp(-v / 1100, .02, 1)); else slow = pause > 0 ? .004 : lerp(slow, 1, Math.min(1, dt * 2.2)); const d = dt * slow; for (let i = 0; i < 6; i++) { v += (-150 * (y - REST) - (go > 1 ? 6 : 4.6) * v) * d / 6; const was = v; y += v * d / 6; if (crossed && !paused && v > -60 && y < REST - 30) { paused = true; pause = 6; peak = { y }; A.tone(1200, 1.4, .05, { to: 300, a: .02 }); } if (was < 0 && y < REST) crossed = true; }
      if (pause > 0) { pause -= dt; const k = Math.sin(inv(6, 0, pause) * Math.PI); drone.set(.09 * k, 220 + inv(6, 0, pause) * 26); airy.set(.03 * k); if (pause <= 0) { drone.set(0); airy.set(0); A.noise(.2, .25, 500, { to: 1500 }); } }
      tT += d; if (go && Math.abs(v) + Math.abs(y - REST) > .4) { trace.push([tT, y]); if (trace.length > 400) trace.shift(); }
      for (const q of dust) { const dx = q.x - p.x, dy = q.y - p.y, r = Math.hypot(dx, dy) + 1; if (r < 80) { q.vx += (dx / r) * (80 - r) * 6 * dt + p.vx * .02; q.vy += (dy / r) * (80 - r) * 6 * dt + p.vy * .02; } q.vx *= 1 - dt * 1.6; q.vy *= 1 - dt * 1.6; q.x += (q.vx + 14 * slow) * dt; q.y += (q.vy + (slow * v * .05)) * dt; if (q.x > api.W() / 2) q.x -= api.W(); }
      if (go && !pause && paused || pause < 0) { settle += dt; if (settle > 2.6 && go < 2) { settle = 0; idle = 1; } if (settle > 3 && go >= 2) api.done('There. That bit.'); }
    },
    down(x, yy) { if (Math.abs(x) < 90 && Math.abs(yy - y) < 90 && pause <= 0) { held = true; idle = 0; settle = 0; } }, up() { if (!held) return; held = false; if (y > REST + 50) { go++; crossed = paused = false; v = 0; tT = 0; peak = null; A.tone(150, .3, .3, { to: 420, type: 'triangle' }); A.noise(.12, .3, 900, { to: 2500 }); } },
    draw(g, W, H, t) {
      const f = pause > 0 ? Math.sin(inv(6, 0, pause) * Math.PI) : 0; rect(g, -W / 2, -H / 2, W, H, mix('#FF6F59', '#FF9A6B', f)); rect(g, -W / 2, -H / 2, W, H / 2 + TOP, '#0B3A4A'); g.setLineDash([2, 9]); line(g, [[-W / 2, REST], [W / 2, REST]], '#FFF6E0', 2.4); g.setLineDash([]);
      if (trace.length > 2) { const last = trace.at(-1)[0], pts = trace.map(([q, yy]) => [-(last - q) * 210, yy]); line(g, pts, '#FFF6E0', 5); }
      for (const q of dust) circ(g, q.x, q.y, q.r * (1 + f * .5), alpha('#FFF6E0', .22 + f * .6));
      if (f > 0) for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, y, 62 + i * 26 + f * 12 + Math.sin(t * 1.6 + i) * 4, 0, TAU); g.strokeStyle = alpha('#FFF6E0', f * (.6 - i * .17)); g.lineWidth = 2; g.stroke(); }
      const n = 11, L = y - 34 - TOP, amp = clamp(34 - (L - 180) * .06, 18, 46); for (const back of [1, 0]) { g.beginPath(); for (let i = 0; i <= n * 16; i++) { const a = i / 16 * TAU, yy = TOP + L * i / (n * 16), front = Math.cos(a) > 0; if (front === !back) { const x = Math.sin(a) * amp; const pr = Math.cos((i - 1) / 16 * TAU) > 0; pr === front && i ? g.lineTo(x, yy + Math.cos(a) * 5) : g.moveTo(x, yy + Math.cos(a) * 5); } } g.strokeStyle = back ? '#8E3140' : '#0B3A4A'; g.lineWidth = Math.min(back ? 6 : 8, L / n * (back ? .4 : .55)); g.lineCap = 'round'; g.stroke(); }
      const st = clamp(v * slow * .00022, -.2, .25); at(g, 0, y, 0, 1 - Math.abs(st), 1 + Math.abs(st), () => { circ(g, 5, 7, 40, 'rgba(90,10,20,.25)'); circ(g, 0, 0, 40, '#35B6A6'); ell(g, -13, -15, 13, 9, '#8FE3D6', -.6); const lk = held ? 5 : pause > 0 ? 0 : clamp(v * .01, -5, 5); for (const s of [-1, 1]) { ell(g, s * 12, -2 + lk, 4, pause > 0 ? 7 : 5, '#0B3A4A'); } pause > 0 ? ell(g, 0, 16, 5, 7, '#0B3A4A') : path(g, 'M-8 14q8 7 16 0', null, '#0B3A4A', 3); });
      if ((!go || idle) && !held) path(g, `M0 ${y + 58 + Math.sin(t * 4) * 5}v34m-12 -12l12 12l12 -12`, null, '#FFF6E0', 5);
      if (f > .25) text(g, 'not yet', 0, 246, 34, '"Bungee"', alpha('#FFF6E0', (f - .25) * 1.4));
    } };
}

// The first footprint in snow. You get one. Lean in slowly.
export function B2(api) {
  const A = api.A, wind = api.loop('noise', 500, { q: .6 }); wind.set(.02); let depth = 0, cr = 0, print = null, lift = 0, fill = 0, x = 40, y = 20; const r = seeded(77), lumps = Array.from({ length: 46 }, () => [r() - .5, r() - .5, 30 + r() * 90]), flakes = Array.from({ length: 110 }, () => ({ x: r() - .5, y: r() - .5, s: 1 + r() * 2.6 })), grit = [];
  return {
    step(dt, t) {
      const p = api.ptr; if (!print) { if (!p.down || depth < .02) { x = lerp(x, p.x, Math.min(1, dt * 9)); y = lerp(y, p.y, Math.min(1, dt * 9)); }
        if (p.down) { const w = depth; depth = Math.min(1, depth + dt * (.62 - depth * .3)); if (depth > cr) { cr += .012 + Math.random() * .03; if (depth < .99) { A.noise(.035, .16 + Math.random() * .2, 500 + Math.random() * 1500 - depth * 350, { q: 2.2 }); A.noise(.02, .07, 3800 + Math.random() * 1500, { q: 4 }); if (depth > .2 && grit.length < 60) { const a = Math.random() * TAU; grit.push([x + Math.cos(a) * 46, y + Math.sin(a) * 92, 1.5 + Math.random() * 4]); } } } if (w < 1 && depth === 1) A.thunk(.35); }
        else if (depth > .35) { print = { x, y, d: depth }; A.noise(.2, .2, 1800, { to: 700, q: .6 }); } else depth = Math.max(0, depth - dt * 2); }
      else { lift = Math.min(1, lift + dt * .9); if (lift === 1) fill += dt / 14; wind.set(.02 + fill * .04, 500 + fill * 300); if (fill > .78) api.done('It was yours for a while.'); }
      for (const f of flakes) { f.y += dt * .05 * f.s * (print ? 1.6 : .5); f.x += Math.sin(t + f.s * 9) * dt * .008; if (f.y > .5) f.y = -.5; }
    }, down() {}, up() {},
    draw(g, W, H, t) {
      rect(g, -W / 2, -H / 2, W, H, '#E3EEF4'); for (const [a, b, s] of lumps) { ell(g, a * W + 5, b * H + 7, s, s * .42, 'rgba(150,186,208,.13)'); ell(g, a * W, b * H, s, s * .42, 'rgba(255,255,255,.4)'); }
      const d = print ? print.d * (1 - smooth(fill)) : depth; if (d > .03) at(g, x, y, .12, 1, 1, () => { const o = d * 11; g.save(); g.shadowColor = '#FFF'; g.shadowOffsetX = 4; g.shadowOffsetY = 5; g.shadowBlur = 6; sole(g, mix('#E3EEF4', '#7FAAC6', d), 1.03); g.restore(); g.save(); solePath(g, 1.03); g.clip(); g.translate(o, o * 1.2); sole(g, mix('#E3EEF4', '#A9C8DA', d), 1.03); tread(g, mix('#E3EEF4', '#86AFC9', d)); g.translate(-1.5, -2); tread(g, alpha('#FFFFFF', d * .5)); g.restore(); });
      for (const [a, b, s] of grit) { circ(g, a + 1.5, b + 2, s, alpha('#86AFC9', .6 * (1 - fill))); circ(g, a, b, s, '#FFF'); }
      const up = print ? smooth(lift) : 0; if (up < 1) { const h = print ? up * 260 : (1 - Math.min(1, depth * 8)) * 26; g.save(); g.globalAlpha = .3 - up * .28; at(g, x + h * .8 + 8, y + h * .9 + 10, .12, 1, 1, () => sole(g, '#5585A5', 1)); g.restore(); at(g, x - h * .1, y - h - up * H * .5, .12, 1 + h * .0016 - depth * .03, 1 + h * .0016 - depth * .03, () => { sole(g, '#C5542F', 1.05); path(g, 'M-34 -20Q-38 -86 0 -88T36 -20L30 40H-28Z', '#E0693C'); for (let i = 0; i < 5; i++) { line(g, [[-14, -52 + i * 15], [14, -46 + i * 15]], '#FFE4B8', 4.4); line(g, [[14, -52 + i * 15], [-14, -46 + i * 15]], '#FFE4B8', 4.4); } ell(g, 0, 56, 33, 38, '#2D5D86'); ell(g, 0, 54, 25, 29, '#17395A'); ell(g, 0, 44, 22, 20, '#F7FBFD'); }); }
      for (const f of flakes) circ(g, f.x * W, f.y * H, f.s * (print ? 1.4 : 1), '#FFF');
    } };
}
const SOLE = new Path2D('M0 -96Q40 -96 40 -46Q40 -8 28 22Q26 40 31 62Q32 98 0 98Q-30 98 -29 62Q-26 34 -34 6Q-42 -24 -39 -52Q-34 -96 0 -96Z');
const sole = (g, c, s) => { g.save(); g.scale(s, s); g.fillStyle = c; g.fill(SOLE); g.restore(); }, solePath = (g, s) => { g.beginPath(); g.ellipse(0, -44, 38 * s, 51 * s, 0, 0, TAU); g.rect(-33, -20, 62, 70); g.ellipse(1, 64, 29 * s, 33 * s, 0, 0, TAU); };
const tread = (g, c) => { for (let i = 0; i < 6; i++) line(g, [[-24, -66 + i * 15], [0, -74 + i * 15], [24, -66 + i * 15]], c, 6); for (let i = 0; i < 4; i++) line(g, [[-17, 46 + i * 13], [18, 46 + i * 13]], c, 6); circ(g, 0, 28, 7, c); };

// The cold side of the pillow. Your cheek warms it. Pull the bottom edge up and over to get the other one.
export function B3(api) {
  const A = api.A, cloth = api.loop('noise', 700, { q: .5 }), breath = api.loop('noise', 320, { q: .8, glide: .7 }); const NX = 30, NY = 20, PW = 320, PH = 214; let sides = [new Float32Array(NX * NY).fill(.86), new Float32Array(NX * NY)], s = 0, flip = null, bliss = 0, hx = 0, hy = 0, flips = 0, br = 0, sleep = 0, snap = 0; const cv = document.createElement('canvas'); cv.width = NX; cv.height = NY; const cg = cv.getContext('2d'), im = cg.createImageData(NX, NY);
  const heat = () => { let a = 0, n = 0; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = (i / NX - .5) * PW, y = (j / NY - .5) * PH; if (Math.hypot(x - hx, y - hy) < 46) { a += sides[s][j * NX + i]; n++; } } return n ? a / n : .5; };
  const PAL = ['#4FA9E8', '#BFE3F5', '#FFE2CF', '#FF8E6E', '#F2583E'];
  return {
    step(dt, t) {
      const p = api.ptr; if (flip) { if (!flip.go) { flip.p = clamp((flip.y - p.y) / 230, 0, 1); if (flip.p > .5) flip.go = 1; } else { flip.p += dt * 2.6; if (flip.p >= 1) { s = 1 - s; flip = null; flips++; hx = 0; hy = 0; A.noise(.22, .4, 420, { type: 'lowpass' }); A.thunk(.35); } } }
      else if (p.down && !sleep) { hx = lerp(hx, clamp(p.x, -118, 118), dt * 6); hy = lerp(hy, clamp(p.y, -66, 60), dt * 6); } cloth.set(flip ? .07 : p.down ? Math.min(.07, Math.hypot(p.vx, p.vy) * .0002) : 0);
      const h = heat(); for (let k = 0; k < 2; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = j * NX + i, x = (i / NX - .5) * PW, y = (j / NY - .5) * PH; let c = sides[k][q]; if (k === s && !flip) c += dt * .32 * Math.max(0, 1 - Math.hypot(x - hx, y - hy) / 62) * (1 - c); c -= dt * (k === s ? .012 : .2) * c; sides[k][q] = c; }
      bliss = clamp(bliss + dt * (h < .3 ? .22 : h < .5 ? .03 : -.01)); br += dt * lerp(2.4, 1.1, bliss); breath.set(.02 + .045 * Math.max(0, Math.sin(br)), 260 + 140 * Math.max(0, Math.sin(br))); if (bliss >= 1 && !sleep) { sleep = .01; A.chord([196, 294, 370, 440], 4, .035, .25); } if (sleep) { sleep += dt; if (sleep > 4) api.done('Cold again by the time you need it.'); }
    },
    down(x, y) { if (!flip && !sleep && y > 72) flip = { y, p: 0 }; }, up() { if (flip && !flip.go) flip = null; }, key() { if (!flip && !sleep) flip = { y: 0, p: .5, go: 1 }; },
    draw(g, W, H, t) {
      const h = flip ? .5 : heat(), n = smooth(sleep / 3); rect(g, -W / 2, -H / 2, W, H, mix(mix('#2C6FB0', '#C4543F', h * (1 - bliss)), '#1B3F70', n)); for (let i = 0; i < 9; i++) path(g, `M${-W / 2} ${-H / 2 + i * H / 8}q${W / 4} ${18 - i * 4} ${W / 2} 0t${W / 2} 0`, null, 'rgba(255,255,255,.06)', 8);
      const show = k => { const f = sides[k]; for (let q = 0; q < NX * NY; q++) { const v = clamp(f[q]) * 3.999, i = Math.floor(v), c = mix(PAL[i], PAL[i + 1], v - i); im.data[q * 4] = parseInt(c.slice(1, 3), 16); im.data[q * 4 + 1] = parseInt(c.slice(3, 5), 16); im.data[q * 4 + 2] = parseInt(c.slice(5, 7), 16); im.data[q * 4 + 3] = 255; } cg.putImageData(im, 0, 0); };
      const pil = 'M-158 -92Q0 -124 158 -92Q180 -100 172 -84Q148 0 172 86Q180 102 158 94Q0 124 -158 94Q-180 102 -172 86Q-148 0 -172 -84Q-180 -100 -158 -92Z', P = new Path2D(pil); const fp = flip ? flip.p : 0, sy = Math.cos(fp * Math.PI), top = sy >= 0 ? s : 1 - s; at(g, 0, 14 - Math.sin(fp * Math.PI) * 70, 0, 1 + Math.sin(fp * Math.PI) * .07, 1, () => { g.save(); g.translate(8, 16 + Math.sin(fp * Math.PI) * 60); g.scale(1, Math.max(.1, Math.abs(sy))); g.fillStyle = 'rgba(10,20,50,.25)'; g.fill(P); g.restore(); g.scale(1, Math.abs(sy) < .06 ? .06 : Math.abs(sy)); g.save(); g.clip(P); show(top); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cv, -182, -126, 364, 250); for (let i = 0; i < 6; i++) path(g, `M${-150 + i * 60} ${100}q${10 + i * 3} -30 ${-6 + i * 4} -50`, null, 'rgba(255,255,255,.28)', 5); path(g, pil, null, 'rgba(255,255,255,.65)', 12); g.restore(); });
      if (!flip) { const e = clamp(bliss * 1.15), sq = Math.sin(br) * .012; at(g, hx, hy + 14, -.12, 1 + sq, 1 - sq, () => { ell(g, 0, 14, 60, 44, 'rgba(10,30,70,.2)'); path(g, 'M-60 0Q-62 -46 -4 -50Q58 -52 60 0Q58 42 4 44Q-56 44 -60 0Z', mix('#F2A07F', '#F6C6A4', 1 - h)); path(g, 'M-62 4Q-74 -60 0 -64Q76 -62 64 14Q58 -24 26 -36Q-20 -20 -62 4Z', '#4B2A20'); for (const q of [-1, 1]) { const x = q * 21; if (e > .82) path(g, `M${x - 9} 4q9 8 18 0`, null, '#4B2A20', 3.6); else { ell(g, x, 3, 9, 8 * (1 - e * .8), '#FFF'); ell(g, x, 4, 4.2, Math.min(4.2, 7 * (1 - e * .8)), '#4B2A20'); path(g, `M${x - 10} ${-3 + e * 5}q10 ${-6 + e * 6} 20 0`, null, '#4B2A20', 3); } } path(g, h > .5 && bliss < .8 ? 'M-9 27q9 -7 18 0' : 'M-9 23q9 8 18 0', null, '#A34A3A', 3.6); if (h > .55) for (const q of [-1, 1]) ell(g, q * 36, 16, 11, 7, 'rgba(232,56,44,.4)'); }); }
      if (!flip && h > .45 && !sleep) path(g, `M-13 ${136 - Math.sin(t * 4) * 5}l13 -13l13 13M0 ${124 - Math.sin(t * 4) * 5}v32`, null, '#FFF', 5);
      if (sleep) for (let i = 0; i < 3; i++) { const k = (t * .3 + i / 3) % 1; text(g, 'z', hx + 50 + k * 46, hy - 50 - k * 110, 20 + k * 30, '"Modak"', `rgba(255,255,255,${Math.sin(k * Math.PI)})`); }
    } };
}

// Applause from another room. The nearer you get, the louder it is, until you look.
export function B4(api) {
  const A = api.A, low = api.loop('noise', 420, { type: 'lowpass', q: .3 }), hi = api.loop('noise', 1500, { q: .5 }); let a = spring(0, 60, 13), held = false, silent = 0, seen = 0, rest = 0, claps = 0, gx = 0, ga = 0, over = 0, open0 = 0, knob = 0; const feet = Array.from({ length: 7 }, (_, i) => i * 26 - 78);
  return {
    step(dt, t) {
      if (held) a.to = clamp(ga + (gx - api.ptr.x) / 210, 0, 1); a.step(dt); a.x = clamp(a.x, 0, 1.02); knob = lerp(knob, held ? 1 : 0, dt * 14); const o = a.x;
      if (!silent && o > .8) { silent = 1; seen++; A.tone(90, .4, .1); } if (silent && o < .06) { rest += dt; if (rest > 1) { silent = 0; rest = 0; if (seen >= 2) over = .01; } } else rest = 0;
      const sw = silent ? 0 : 1, surge = over ? 1.7 : .75 + .25 * Math.sin(t * .7); low.set(sw * (.09 + o * .12) * surge, 380 + o * 2600); hi.set(sw * o * .14 * surge); claps += dt * (sw * (14 + o * 34) * surge); while (claps > 1) { claps--; A.noise(.02, .05 + o * .16 * Math.random() + (over ? .06 : 0), 500 + o * 900 + Math.random() * 500, { q: 1.6 }); }
      if (sw && over && Math.random() < dt * 1.4) A.tone(1300 + Math.random() * 500, .4, .02, { to: 2200, a: .05 });
      if (silent && Math.random() < dt * .35) { A.noise(.06, .06, 700); A.noise(.08, .05, 600, { at: .16 }); } if (over) { over += dt; if (over > 6) api.done('It was probably for you.'); }
    },
    down(x, y) { if (Math.abs(x) < 140) { held = true; gx = x; ga = a.x; if (a.x < .05) { A.tock(420, .2); } } }, up() { held = false; if (a.to < .2 || a.to > .8) a.to = Math.round(a.to); if (a.to === 0 && a.x > .1) setTimeout(() => A.thunk(.6), 260); }, key() { a.to = a.to > .5 ? 0 : 1; },
    draw(g, W, H, t) {
      const o = a.x, lit = silent ? .0 : 1; rect(g, -W / 2, -H / 2, W, H, '#8E2740'); for (let i = -14; i < 15; i++) for (let j = -7; j < 7; j++) if ((i + j) % 2 === 0) path(g, `M${i * 44} ${j * 52 - 11}q12 10 0 24q-12 -14 0 -24z`, '#9C3049'); rect(g, -W / 2, 208, W, H, '#5A1730'); rect(g, -W / 2, 186, W, 22, '#6E1C36');
      const L = -98, R = 98, T = -206, B = 208; rect(g, L - 18, T - 18, 232, B - T + 18, '#6E1C36'); g.save(); g.beginPath(); g.rect(L, T, 196, B - T); g.clip(); const warm = lit ? '#FFC96B' : '#E8D9B8'; rect(g, L, T, 196, 420, warm); rect(g, L, 130, 196, 90, lit ? '#E89B3E' : '#C9B78F'); if (!lit) { rr(g, -30, 62, 56, 34, 8, '#5A1730'); path(g, 'M-24 92V140M20 92V140M-30 140L-36 196M26 140L32 196M-20 140V182M16 140V182', null, '#5A1730', 6); poly(g, [[-26, 126], [22, 126], [34, 146], [-38, 146]], '#D62F3F'); rect(g, 60, T, 3, 90, '#5A1730'); poly(g, [[44, -116], [79, -116], [88, -92], [36, -92]], '#5A1730'); poly(g, [[36, -92], [88, -92], [120, 210], [-20, 210]], 'rgba(255,255,255,.18)'); } else for (let i = 0; i < 8; i++) { const c = Math.sin(t * 22 + i * 1.7); ell(g, -90 + i * 28, 120 + (i % 3) * 14, 17, 22, '#B4532E'); circ(g, -90 + i * 28, 88 + (i % 3) * 14, 12, '#B4532E'); for (const q of [-1, 1]) line(g, [[-90 + i * 28 + q * 14, 112], [-90 + i * 28 + q * (3 + Math.abs(c) * 6), 84 + (i % 3) * 8]], '#B4532E', 6); } g.restore();
      const w = 196 * Math.cos(o * 1.36), sk = Math.sin(o * 1.36) * 40; poly(g, [[L, T], [L + w, T - sk], [L + w, B + sk], [L, B]], '#0F5C4C'); const px = k => L + w * k, py = (yy, k) => yy + (yy > 0 ? 1 : -1) * sk * k * Math.abs(yy) / 207; for (const [y0, y1] of [[-184, -20], [10, 184]]) poly(g, [[px(.14), py(y0, .14)], [px(.84), py(y0, .84)], [px(.84), py(y1, .84)], [px(.14), py(y1, .14)]], '#0B4A3D'); circ(g, px(.93), 6, 9, '#D9A21C'); circ(g, px(.93) - 2, 4, 9 - knob * 2, '#FFD86B'); poly(g, [[L + w, T - sk], [L + w + 5 * o, T - sk], [L + w + 5 * o, B + sk], [L + w, B + sk]], '#09392F');
      // light under the door, and the feet in it
      const sp = 1 + o * 2; g.save(); g.globalAlpha = lit ? 1 : .35; poly(g, [[L, B], [R, B], [R + 40 * sp + 20, B + 24 + 90 * o], [L - 30, B + 24 + 90 * o]], alpha('#FFC96B', .4 + .4 * o)); rect(g, L, B - 4, 196, 6, '#FFE1B0'); if (lit && o < .5) for (const f of feet) rect(g, f + Math.sin(t * 5 + f) * 4, B - 4, 11, 6, '#5A1730'); g.restore();
      if (over) for (let i = 0; i < 16; i++) { const k = (t * .33 + i * .137) % 1, x = Math.sin(i * 7) * 150; at(g, x, -H / 2 + k * (H * .9), k * 7 + i, 1, 1, () => { circ(g, 0, 0, 8, '#D62F3F'); path(g, 'M0 6v22', null, '#5FA67E', 3); }); }
      if (silent && o > .8) text(g, 'nobody', 0, 262, 28, '"Ultra"', '#FFE1B0');
    } };
}
