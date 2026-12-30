import { bezier, springFromPeak, clampPeak, clamp, cssBezier, cssLinear, parseTransition, RUNS, Y_MIN, Y_MAX } from './ease.js';
import { measure, kindOf, GUIDE, paceNote, say } from './advice.js';
import { Snow, ride, newRider, liftLine, cableAt, RIDERS } from './ski.js';
import { palette, INK, mix } from './palette.js';
import { cutBackdrop, drawBackdrop, drawFlakes } from './backdrop.js';
import { cutMountain, tickTrees, drawTree, drawGhost, drawGhostLine, drawLift, drawChair, drawStation, drawFace, drawMarkers, drawGate, drawFlag, drawBubble, drawFore } from './mountain.js';
import { drawFolk } from './folk.js'; import { makeSound } from './sound.js';

const $ = s => document.querySelector(s), root = document.documentElement;
const scene = $('#scene'), cv = $('#view'), c = cv.getContext('2d'), sound = makeSound();
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const MIN = 80, MAX = 2000, KEY = 'ease-peaks';
const dayOf = ms => Math.log(ms / MIN) / Math.log(MAX / MIN), msOf = d => MIN * (MAX / MIN) ** d;

// ---------- state: only these fields persist ----------
let S = { p: [0, 0, .58, 1], peak: null, dur: 400, ghost: null, mute: false }; // peak set means spring mode
let G, C, B, M, snow, curve, m, kind, css = '', tops = [], tm = 0, day = .5, dayV = 0;
const makeCurve = s => s.peak ? springFromPeak(...s.peak, s.dur).f : bezier(...s.p);
const cssOf = s => s.peak ? cssLinear(makeCurve(s)) : cssBezier(s.p);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private window: forget it */ } };

// ---------- layout ----------
function layout() {
  const W = root.clientWidth, vh = innerHeight, mobile = W < 900, flat = mobile && vh < 560 && W > vh; // flat: a phone on its side
  const H0 = Math.max(vh, 690), k = mobile ? clamp(W / 420, .8, 1.15) : clamp(Math.min(W / 1440, H0 / 860), .74, 1.35);
  const y0 = mobile ? (flat ? 184 : 215) : H0 * (H0 < 780 ? .25 : .27), D = mobile ? (flat ? 128 : 150) : H0 * (H0 < 780 ? .305 : .32), x0 = W * (mobile ? .21 : .15), x1 = W * (mobile ? .79 : .655);
  G = { W, mobile, S: k, x0, x1, y0, y1: y0 + D, D, viewH: H0 };
  const v = $('#village');
  if (mobile) { G.valueY = y0 + D * 1.6 + 30; $('#signs').style.top = G.valueY + 68 + 'px'; stack(); }
  else { G.vx = x1 + 98 * k; G.vs = clamp((W - G.vx - 6) / 400, .6, 1.15); G.vy = G.y1 - 187 * G.vs; G.H = H0; G.foreY = H0 - $('#signs').offsetHeight - 34; }
  G.steep = D / (x1 - x0) / .38; { const e = $('#value').style, q = $('.post').getBoundingClientRect(), o = scene.getBoundingClientRect(); if (mobile) { e.top = G.valueY + 'px'; e.left = e.right = '12px'; e.width = 'auto'; } else { e.right = 'auto'; e.left = q.left - o.left + 'px'; e.width = q.width + 8 + 'px'; e.top = G.H - 18 - q.height + 'px'; } }
  $('#menu').classList.toggle('up', !mobile && G.vy + (262 + $('#menu ul').offsetHeight) * G.vs > G.H - 16 - $('.post').offsetHeight); // no room below, so it opens the other way
  size();
  placeSun(); B = cutBackdrop(G); M = cutMountain(G);
  snow = new Snow(W); snow.aim(height, true);
  G.top = x0 - 74 * k; G.base = x1 + 58 * k;
  tops = lift(); seedChairs(); seedRiders(); tracks.length = 0; placeKnobs();
}
// On a phone the lodge sits under the signs, so it moves when their text grows.
function stack() {
  const { W } = G, s = Math.min(1.1, (W - 16) / 400), y = G.valueY + 68 + $('#signs').offsetHeight + 24 + 30 * s;
  G.vs = s; G.vx = (W - 392 * s) / 2; G.vy = y; G.foreY = y + 176 * s; G.H = y + 366 * s + 16;
}
function size() {
  const dpr = Math.min(2, devicePixelRatio || 1); G.dpr = dpr; scene.style.height = G.H + 'px';
  $('#village').style.transform = `translate(${G.vx}px,${G.vy}px) scale(${G.vs})`;
  cv.width = G.W * dpr; cv.height = G.H * dpr; cv.style.width = G.W + 'px'; cv.style.height = G.H + 'px';
}
const height = x => {
  const { x0, x1, y0, y1, D, S: k } = G, l = x0 - 112 * k;
  if (x < l) return y0 + (l - x) * .62 + Math.sin(x * .09) * 3;
  if (x <= x0) return y0; if (x >= x1) return y1;
  return y0 + D * curve((x - x0) / (x1 - x0));
};
const lift = () => liftLine(snow, [0, .2, .4, .6, .8, 1].map(k => G.top + (G.base - G.top) * k), (G.mobile ? 60 : 78) * G.S);
function placeSun() {
  const { W, mobile, viewH } = G, d = day, h = Math.sin(Math.PI * (.12 + d * .8)); // low, high, low
  G.sun = mobile ? { x: W * (.32 + .56 * d), y: 178 - 52 * h, r: 34 } : { x: W * (.45 + .44 * d), y: viewH * (.31 - .185 * h), r: 50 * G.S };
  const e = $('#sun'), z = Math.max(64, G.sun.r * 2); e.style.cssText = `width:${z}px;height:${z}px;transform:translate(${G.sun.x - z / 2}px,${G.sun.y - z / 2}px)`;
}

// ---------- handles ----------
const H1 = { text: 'leave', dir: -1, w: 62, tall: 88, bend: 0, bv: 0 }, H2 = { text: 'land', dir: 1, w: 56, tall: 66, bend: 0, bv: 0 };
const toX = x => G.x0 + (G.x1 - G.x0) * x, toY = y => G.y0 + G.D * y;
function placeKnobs() {
  const [a, b] = S.peak ? [null, S.peak] : [S.p.slice(0, 2), S.p.slice(2)];
  for (const [h, q, el] of [[H1, a, $('#p1')], [H2, b, $('#p2')]]) {
    el.hidden = !q; h.on = !!q; if (!q) continue;
    h.x = toX(q[0]); h.y = toY(S.peak ? 1 + q[1] : q[1]); el.style.transform = `translate(${h.x}px,${h.y}px)`;
    el.setAttribute('aria-valuenow', q[0].toFixed(2));
    el.setAttribute('aria-valuetext', S.peak ? `Peak at ${Math.round(q[0] * 100)}% of the time, ${Math.round(q[1] * 100)}% past the finish` : `x ${q[0].toFixed(2)}, y ${q[1].toFixed(2)}`);
  }
  H2.text = S.peak ? 'bounce' : 'land'; H2.w = S.peak ? 74 : 56;
  $('#p2').setAttribute('aria-label', S.peak ? 'Bounce handle, first overshoot of the spring' : 'Land handle, how the curve ends');
}
let lastTick = '';
function move(which, x, y) {
  const r = v => Math.round(v * 100) / 100; x = r(clamp(x, 0, 1)); y = r(clamp(y, Y_MIN, Y_MAX));
  if (S.peak) S.peak = clampPeak(x, y - 1).map(v => Math.round(v * 1000) / 1000);
  else { for (const s of [0, 1]) if (Math.abs(y - s) < .025) y = s; S.p.splice(which * 2, 2, x, y); }
  const q = S.peak || S.p, t = Math.round(q[which * 2 % q.length] * 10) + ',' + Math.round(q.at(-1) * 10) + ',' + y.toFixed(1);
  if (t !== lastTick) { lastTick = t; sound.tick(y); } changed();
}
for (const [i, h, el] of [[0, H1, $('#p1')], [1, H2, $('#p2')]]) {
  let off = null, id;
  el.addEventListener('pointerdown', e => { if (off) return; id = e.pointerId; root.classList.remove('fresh'); const b = scene.getBoundingClientRect(); off = [h.x - (e.clientX - b.left), h.y - (e.clientY - b.top)]; el.setPointerCapture(e.pointerId); el.classList.add('held'); el.focus({ preventScroll: true }); root.classList.add('dragging'); sound.wake(); sound.pluck(); });
  el.addEventListener('pointermove', e => { if (!off || e.pointerId !== id) return; const b = scene.getBoundingClientRect(), px = e.clientX - b.left + off[0], ox = h.x; move(i, (px - G.x0) / (G.x1 - G.x0), (e.clientY - b.top + off[1] - G.y0) / G.D); h.bv += (h.x - ox) * 9; });
  const drop = e => { if (!off || e.pointerId !== id) return; off = null; el.classList.remove('held'); root.classList.remove('dragging'); sound.plant(); puff(h.x, snow.at(h.x), 7, 1); settled(); };
  el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop); el.addEventListener('lostpointercapture', drop);
  el.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); root.classList.remove('fresh'); sound.wake();
    const st = e.shiftKey ? .1 : .01, q = S.peak ? [S.peak[0], 1 + S.peak[1]] : S.p.slice(i * 2, i * 2 + 2);
    let y = q[1] + d[1] * st; if (!S.peak && Math.abs(y - Math.round(y)) < .025 && d[1] && !e.shiftKey) y = Math.abs(q[1] - Math.round(q[1])) < .001 ? q[1] + d[1] * .03 : y; // step off the snap
    move(i, q[0] + d[0] * st, y); h.bv += d[0] * 60; later();
  });
}
let wait; const later = () => { clearTimeout(wait); wait = setTimeout(settled, 550); };

// ---------- duration: the sun ----------
{
  const el = $('#sun'); let off = null, id;
  const set = ms => { const was = S.dur; S.dur = clamp(Math.round(ms / 10) * 10, MIN, MAX); if (Math.floor(was / 100) !== Math.floor(S.dur / 100)) sound.tick(dayOf(S.dur) - .4); changed(); };
  el.addEventListener('pointerdown', e => { if (off !== null) return; id = e.pointerId; off = G.sun.x - e.clientX; el.setPointerCapture(e.pointerId); root.classList.add('dragging'); sound.wake(); });
  el.addEventListener('pointermove', e => { if (off === null || e.pointerId !== id) return; const x = e.clientX + off; set(msOf(clamp(G.mobile ? (x / G.W - .32) / .56 : (x / G.W - .45) / .44, 0, 1))); day = dayOf(S.dur); dayV = 0; });
  const drop = e => { if (off === null || e.pointerId !== id) return; off = null; root.classList.remove('dragging'); settled(); };
  el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop); el.addEventListener('lostpointercapture', drop);
  el.addEventListener('keydown', e => { const k = { ArrowLeft: -10, ArrowDown: -10, ArrowRight: 10, ArrowUp: 10, PageDown: -100, PageUp: 100, Home: -9999, End: 9999 }[e.key]; if (!k) return; e.preventDefault(); sound.wake(); set(S.dur + k * (e.shiftKey && Math.abs(k) === 10 ? 10 : 1)); later(); });
}

// ---------- the value and its signs ----------
function changed() {
  const was = css; curve = makeCurve(S); m = measure(curve); kind = kindOf(m, !!S.peak); css = cssOf(S);
  if (G) { snow.aim(height, calm.matches); placeKnobs(); if (calm.matches) { day = dayOf(S.dur); placeSun(); tops = lift(); seedRiders(); } }
  if (css !== was) { for (const b of bubbles) b.life = Math.min(b.life, b.t + .15); for (const r of riders) r.said = {}; for (const k in heard) delete heard[k]; }
  const st = root.style; st.setProperty('--ease', css); st.setProperty('--dur', S.dur + 'ms');
  const inp = $('#css'); if (document.activeElement !== inp || !inp.dataset.typing) { inp.value = css; inp.classList.remove('bad'); }
  $('#sun b').textContent = S.dur; $('#sun').setAttribute('aria-valuenow', S.dur); $('#sun').setAttribute('aria-valuetext', S.dur + ' milliseconds');
  const [a, b] = GUIDE[kind]; $('#fits').textContent = a; $('#not').textContent = b;
  const sp = S.peak && springFromPeak(...S.peak, S.dur);
  $('#pace').textContent = sp ? `Stiffness ${Math.round(sp.stiffness)}, damping ${+sp.damping.toFixed(1)}, mass 1. ${paceNote(S.dur)}` : paceNote(S.dur);
  for (const el of document.querySelectorAll('.run')) el.setAttribute('aria-pressed', String(isRun(RUNS[el.dataset.i])));
}
const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < .002);
const isRun = r => r.peak ? same(r.peak, S.peak) : !S.peak && same(r.p, S.p);
function settled() { save(); showRun(); $('#live').textContent = `${S.peak ? 'Spring' : css}, ${S.dur} milliseconds. Fits: ${GUIDE[kind][0]}`; testRide(); }

function wobble(f, seed) { let d = ''; for (let i = 0; i <= 24; i++) { const t = i / 24; d += (i ? 'L' : 'M') + (3 + t * 88 + Math.sin(i * 2.1 + seed) * .5).toFixed(1) + ' ' + (4 + f(t) * 19 + Math.cos(i * 1.7 + seed) * .45).toFixed(1); } return d; }
RUNS.forEach((r, i) => {
  const b = document.createElement('button'); b.className = 'run ' + r.mark; b.dataset.i = i; const f = r.p ? bezier(...r.p) : springFromPeak(...r.peak).f;
  b.innerHTML = `<svg viewBox="0 0 94 28" preserveAspectRatio="none" aria-hidden="true"><path d="${wobble(f, i)}"/></svg><strong>${r.run}</strong><small><i></i>${r.mark === 'double' ? '<i></i>' : ''}${r.id}</small>`;
  b.addEventListener('click', () => { if (r.peak) S.peak = [...r.peak]; else { S.peak = null; S.p = [...r.p]; } if (r.dur) S.dur = r.dur; H1.bv += 200; H2.bv -= 200; changed(); sound.plant(); settled(); });
  $('#runs').append(b);
});
// The phone's map is one long strip: keep the chosen run in view without moving the page.
function showRun(b = $('.run[aria-pressed=true]')) { const m = $('.map'); if (b && m.scrollWidth > m.clientWidth + 2) m.scrollTo({ left: b.offsetLeft - (m.clientWidth - b.offsetWidth) / 2, behavior: calm.matches || !tm ? 'auto' : 'smooth' }); }
const inp = $('#css');
inp.addEventListener('focus', () => inp.select());
inp.addEventListener('input', () => { inp.dataset.typing = 1; const got = parseTransition(inp.value); inp.classList.toggle('bad', !got); if (got) { S.peak = null; S.p = got.p; if (got.dur) S.dur = clamp(got.dur, MIN, MAX); changed(); later(); } });
const doneTyping = () => { delete inp.dataset.typing; inp.classList.remove('bad'); inp.value = css; };
inp.addEventListener('blur', doneTyping); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { doneTyping(); inp.select(); } });
$('#copy').addEventListener('click', async e => {
  const b = e.currentTarget, text = `${S.dur}ms ${css}`; let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch { /* blocked */ } t.remove(); }
  if (ok) sound.bell(); else { inp.focus(); inp.select(); }
  b.textContent = ok ? 'Copied' : 'Selected'; $('#live').textContent = ok ? `Copied ${text}` : 'Value selected, copy it with the keyboard'; clearTimeout(b.t); b.t = setTimeout(() => b.textContent = 'Copy', 1400); b.focus();
});

// ---------- ghost ----------
let ghost = null;
function syncGhost() { ghost = S.ghost && { f: makeCurve(S.ghost), dur: S.ghost.dur || S.dur }; $('#ghost').textContent = ghost ? 'Dismiss ghost' : 'Leave a ghost'; $('#swap').hidden = !ghost; }
$('#ghost').addEventListener('click', () => { S.ghost = S.ghost ? null : { p: [...S.p], peak: S.peak && [...S.peak], dur: S.dur }; syncGhost(); sound.pluck(); save(); });
$('#swap').addEventListener('click', () => { const g = S.ghost; S.ghost = { p: S.p, peak: S.peak, dur: S.dur }; Object.assign(S, g); syncGhost(); changed(); settled(); });

// ---------- chairlift test: real CSS transitions using the value on the sign ----------
const parts = ['#toast', '#menu', '#modal'].map(s => $(s)), tog = $('#toggle');
const flip = () => { const on = tog.getAttribute('aria-checked') !== 'true'; tog.setAttribute('aria-checked', String(on)); $('#village').classList.toggle('lit', on); };
function play(el) { clearTimeout(el.t); el.classList.toggle('on'); if (el.classList.contains('on')) el.t = setTimeout(() => el.classList.remove('on'), S.dur + 1500); }
let racer = null, times = []; // times: where the finish times hang, so nobody talks over them
function testRide() { for (const el of parts) { clearTimeout(el.t); el.classList.add('on'); el.t = setTimeout(() => el.classList.remove('on'), S.dur + 1500); } flip(); racer = { ms: 0 }; sound.whoosh(S.dur); }
parts.forEach(el => el.addEventListener('click', () => { play(el); sound.whoosh(S.dur); })); tog.addEventListener('click', () => { flip(); sound.clunk(); });
$('#ride').addEventListener('click', () => { sound.clunk(); for (const el of parts) el.classList.remove('on'); requestAnimationFrame(() => requestAnimationFrame(testRide)); });

$('#mute').addEventListener('click', () => { S.mute = !S.mute; sound.mute(S.mute); $('#mute').setAttribute('aria-pressed', String(S.mute)); if (!S.mute) { sound.wake(); sound.bell(); } save(); });
addEventListener('pointerdown', () => { sound.wake(); root.classList.add('pointing'); }, true); addEventListener('keydown', () => { sound.wake(); root.classList.remove('pointing'); }, true);
document.addEventListener('visibilitychange', () => sound.rest(document.hidden));

// ---------- skiers ----------
const CAST = ['showoff', 'beginner', 'phone', 'elder', 'dog', 'showoff', 'beginner'];
let riders = [], chairs = [], bubbles = [], bits = [], sayN = 0; const tracks = [], heard = {};
const loopLen = () => 2, liftSpeed = () => 84 * G.S / (G.base - G.top);
function seedChairs() { const n = Math.max(6, Math.round(2 * (G.base - G.top) / (118 * G.S))); chairs = Array.from({ length: n }, (_, i) => ({ u: i / n * loopLen(), who: null })); }
function seedRiders() {
  riders = CAST.slice(0, G.mobile ? 6 : 7).map((kind, i) => {
    const fr = calm.matches ? .1 + i * .15 : [.04, .26, .52, .78, -1, -1, -1][i], x = toX(Math.max(0, fr));
    const r = Object.assign(newRider(kind, x, snow.at(x)), { lane: (5 + (i * 11) % 21) * G.S, a: 0, sq: 0, sv: 0, spin: 0, mode: 'ski', said: {}, seed: i * 1.7, trail: null, wait: 0, since: i / 9 });
    r.v = 60 * G.S; if (fr < 0) { const ch = chairs.filter(q => q.u > .08 && q.u < .95 && !q.who)[(i - 4) * 2 % 4]; if (ch) { ch.who = r; r.mode = 'lift'; } else { r.mode = 'queue'; r.x = G.base; } }
    return r;
  });
  bubbles = [];
}
function speak(r, event, force) {
  if (r.said[event] || !force && (bubbles.length > 1 || (heard[event] || -99) > tm - 7)) return;
  if (bubbles.some(b => b.who === r)) return; if (bubbles.length > 2) return;
  r.said[event] = 1; heard[event] = tm; const text = say(event, r.kind, sayN++); bubbles.push({ who: r, text, t: 0, life: 2.1 + text.length * .035, x: r.x, y: r.y });
}
function puff(x, y, n, pow = 1, col) { if (calm.matches) return; for (let i = 0; i < n && bits.length < 260; i++) { const a = -Math.PI * Math.random(); bits.push({ x: x + (Math.random() - .5) * 14, y: y + Math.random() * 5, vx: Math.cos(a) * 70 * pow, vy: Math.sin(a) * 80 * pow, r: (3 + Math.random() * 7) * pow ** .5, t: 0, life: .5 + Math.random() * .5, col }); } }

function stepRider(r, dt) {
  const { x0, x1, S: k } = G, R = RIDERS[r.kind], P = { ...R, limit: R.limit * Math.max(1, G.steep) };
  r.sv += (-260 * r.sq - 16 * r.sv) * dt; r.sq += r.sv * dt;
  if (r.mode === 'lift') return;
  if (r.mode === 'queue') { const spot = G.base - 26 * k * riders.filter(q => q.mode === 'queue' && q.since < r.since).length; r.x += clamp(spot - r.x, -60 * dt, 60 * dt); r.y = snow.at(r.x); return; }
  if (r.mode === 'walk') { r.x += 34 * k * dt; r.y = snow.at(r.x); r.a *= .9; if (r.x >= x0 - 4 * k) { r.mode = 'ski'; r.v = P.push * (r.kind === 'showoff' ? 2 : 1.4) * k; r.said = {}; r.load = 0; r.flips = r.kind === 'showoff'; newTrack(r); } return; }
  if (r.mode === 'down') {
    r.wait -= dt; r.v *= Math.exp(-dt * 2.6); r.x = Math.min(r.x + r.v * dt * .8, G.base); r.y = snow.at(r.x); r.spin += r.v * dt * .055 / k;
    if (r.v > 30 && Math.random() < dt * 30) puff(r.x, r.y + r.lane, 1, .7);
    if (r.wait < 0) { r.mode = 'ski'; r.spin = 0; r.v = 20; r.a = 0; r.sv = -4; newTrack(r); } return;
  }
  // skiing, in the same units as the tests
  const wasAir = r.air > 0, e = ride(r, snow, dt, P, k), t = (r.x - x0) / (x1 - x0), slope = Math.atan(snow.slope(r.x));
  if (r.x > x1) { r.v *= Math.exp(-dt * 2.2); if (r.x >= G.base - 4 - 26 * k * riders.filter(q => q.mode === 'queue').length) { r.air = 0; r.mode = 'queue'; r.since = tm; r.a = 0; r.trail = null; return; } }
  const goal = r.air ? Math.atan2(r.vy, r.vx) * .45 : slope; r.a += (goal - r.a) * Math.min(1, dt * (r.air ? 5 : 18));
  if (r.air > .1 && r.flips && !r.flipT) r.flipT = .001; if (r.flipT) { r.flipT += dt; r.spin = -Math.PI * 2 * Math.min(1, r.flipT / .62); if (r.flipT > .62) { r.flipT = 0; r.spin = 0; r.flips = false; } }
  if (r.trail && !r.air) { const p = r.trail.pts, l = p.at(-1); if (!l || Math.abs(r.x - l[0]) > 5) p.push([r.x, Math.sin(r.x * .06 + r.seed) * 2 * k]); } else if (r.trail && !wasAir) r.trail.pts.push(null);
  if (!r.air && r.v > 150 * k && Math.random() < dt * r.v * .09) bits.push({ x: r.x - 10 * k, y: r.y + r.lane, vx: -r.v * .1, vy: -30 - Math.random() * 60, r: 1.5 + Math.random() * 3.2, t: 0, life: .35 + Math.random() * .3 });
  if (e?.type === 'land' && e.air > .12) { r.sv += Math.min(9, e.hit * .05); puff(r.x, r.y + r.lane, 4 + e.hit * .05, .8); sound.thud(clamp(e.hit / 200, .15, 1)); r.flipT = 0; r.spin = 0; }
  if (e?.type === 'crash') { r.mode = 'down'; r.wait = 2; r.flipT = 0; r.trail?.pts.push(null); puff(r.x, r.y + r.lane, 18, 1.5); sound.crash(); speak(r, t > .9 && m.end > 1.25 ? 'wall' : S.peak ? 'bounce' : m.over ? 'valley' : 'steep', true); return; }
  // remarks, placed where the curve earns them
  if (t > .05 && t < .3) { if (m.dip > .03) speak(r, 'kick'); else if (m.start > 2.2) speak(r, 'steep'); else if (m.start < .6 && t > .16) speak(r, 'slow'); }
  if (t > .4 && t < .7) { if (S.dur > 1100) speak(r, 'long'); else if (S.dur < 110) speak(r, 'short'); if (kind === 'linear') speak(r, 'bored'); if (S.peak) speak(r, 'bounce'); else if (m.over > .03) speak(r, 'valley'); }
  if (t > .9 && m.end < .45 && !S.peak && !m.over) speak(r, 'runout'); if (t > .985 && m.end > 1.6) speak(r, 'wall');
}
function newTrack(r) { r.trail = { lane: r.lane, pts: [], age: 0 }; tracks.push(r.trail); if (tracks.length > 16) tracks.shift(); }
function stepLift(dt) {
  const du = liftSpeed() * dt;
  for (const ch of chairs) {
    const was = ch.u; ch.u += du;
    if (was < 1 && ch.u >= 1 && ch.who) { const r = ch.who; ch.who = null; r.mode = 'walk'; r.x = G.top; r.y = snow.at(r.x); r.sv = 4; r.spin = 0; }
    if (ch.u >= loopLen()) { ch.u -= loopLen(); const r = riders.filter(q => q.mode === 'queue').sort((a, b) => a.since - b.since)[0]; if (r) { ch.who = r; r.mode = 'lift'; r.sv = 5; if (onScreen()) sound.clunk(); } }
  }
}
const onScreen = () => scrollY < G.y1;

function drawRider(r) {
  const k = G.S * (G.mobile ? 1.05 : 1.08), fast = r.v > 190 * G.S && r.mode === 'ski'; c.save();
  if (r.mode === 'lift') { const ch = chairs.find(q => q.who === r), p = chairAt(ch); r.x = p[0]; r.y = p[1] + 30 * G.S; c.translate(p[0], p[1]); c.rotate(p[2]); c.translate(0, 38 * G.S); c.scale(-k * .9, k * .9); drawFolk(c, r.kind, { sit: true, arms: r.kind === 'phone' ? 'phone' : 'poles', t: tm + r.seed }); c.restore(); return; }
  const down = r.mode === 'down', still = r.mode === 'queue', lazy = kind === 'linear' && r.mode === 'ski' && !r.air;
  c.translate(r.x, r.y + r.lane); c.rotate(r.a); if (r.spin || down) { c.translate(0, -18 * k); c.rotate(r.spin); c.translate(0, 18 * k); } c.scale(k * (1 + r.sq * .5), k * (1 - r.sq));
  const arms = { beginner: 'wide', phone: 'phone', showoff: r.air ? 'up' : fast ? 'tuck' : 'poles', elder: 'poles' }[r.kind];
  drawFolk(c, r.kind, { t: tm + r.seed, arms: down ? 'up' : arms, skate: r.skating && !still, crouch: { beginner: .55, showoff: fast ? 1 : .35, elder: .05, phone: .1 }[r.kind] + (r.air ? .3 : 0), lean: lazy ? -.12 : { beginner: -.05, showoff: fast ? 1.15 : .4, elder: .08, phone: .3 }[r.kind] });
  c.restore();
}
function chairAt(ch) { const up = ch.u < 1, k = up ? ch.u : ch.u - 1, x = up ? G.base + (G.top - G.base) * k : G.top + (G.base - G.top) * k; return [x, cableAt(tops, x) - (up ? 0 : 5 * G.S), Math.sin(tm * 1.4 + ch.u * 20) * .05, !up]; }

function drawRacer(dt) { // rides at the true duration, so x is honest time
  times = []; if (!racer) return; racer.ms += dt * 1000; const race = ghost && ghost.dur !== S.dur, run = (f, g, col, dur) => { // each on its own clock
    const rt = racer.ms / dur, t = Math.min(1, rt), at = q => [toX(q), G.y0 + G.D * f(q)], fade = clamp(1 - (racer.ms - dur) / 700, 0, 1);
    c.lineCap = 'round'; const back = Math.max(0, t - .34) + (1 - fade) * .34;
    for (const [off, w] of [[-9, 3], [-17, 5], [-26, 2.5]]) { c.strokeStyle = col; c.lineWidth = w * G.S; c.beginPath(); for (let q = back + (off + 26) * .004; q <= t; q += .008) { const p = at(q); c.lineTo(p[0], p[1] + off * G.S); } c.stroke(); }
    if (racer.ms < dur * 1.02 + (race ? 1100 : 500)) { const p = at(t), s = Math.atan2(at(t + .01)[1] - at(t - .01)[1], at(t + .01)[0] - at(t - .01)[0]); c.save(); c.translate(p[0], p[1]); c.rotate(t >= 1 ? 0 : s); c.scale(G.S * 1.15, G.S * 1.15); if (g) c.globalAlpha = .75; drawFolk(c, g ? 'ghost' : 'racer', { crouch: t >= 1 ? .2 : 1, lean: t >= 1 ? .1 : 1.2, arms: t >= 1 ? 'up' : 'tuck', t: tm }); c.restore();
      if (race && t >= 1) { const x = p[0], y = p[1] - (g ? 118 : 90) * G.S, k = Math.min(1, (racer.ms - dur) / 120), txt = dur + ' ms'; c.save(); c.translate(x, y); c.scale(k, k); c.font = '800 15px "Bricolage Grotesque", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(txt).width + 18; times.push([x - w / 2, y - 13, w, 26]); c.fillStyle = col; c.strokeStyle = INK.bordeaux; c.lineWidth = 2; c.beginPath(); c.roundRect(-w / 2, -13, w, 26, 6); c.fill(); c.stroke(); c.fillStyle = INK.bordeaux; c.fillText(txt, 0, 1); c.restore(); }
    }
  };
  if (ghost) run(ghost.f, true, INK.white, ghost.dur); run(curve, false, INK.butter, S.dur);
  if (racer.ms > Math.max(S.dur, ghost ? ghost.dur : 0) * 1.02 + 1100) racer = null;
}

// ---------- frame ----------
let last = 0, parT = 0, par = 0, inkDay = -1;
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') parT = 1 - 2 * e.clientX / innerWidth; });
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.034, (now - last) / 1000 || .016); last = now; const still = calm.matches;
  if (!still) tm += dt;
  const goal = dayOf(S.dur); if (Math.abs(goal - day) + Math.abs(dayV) > .0005) { dayV += ((goal - day) * 70 - dayV * 15) * dt; day += dayV * dt; placeSun(); }
  const ink = Math.round(clamp(day, 0, 1) * 200) / 200; if (ink !== inkDay) { inkDay = ink; C = palette(ink); root.style.setProperty('--title', C.title); document.documentElement.style.backgroundColor = C.fore; }
  par += (parT - par) * dt * 3; let shove = 0;
  if (!still) {
    const n = Math.ceil(dt / .0085), h = dt / n;
    for (let i = 0; i < n; i++) { shove = snow.tick(h); tickTrees(M.trees, snow, h, t => { puff(t.x, snow.at(t.x) + t.d - t.h * .5, 5, .8); }); for (const r of riders) stepRider(r, h); }
    tops = lift(); stepLift(dt);
    if (shove > 90) for (let i = 0; i < 4; i++) { const x = G.x0 + Math.random() * (G.x1 - G.x0), v = Math.abs(snow.vel(x)); if (v > 90 && Math.random() < v / 700) puff(x, snow.at(x) + 6, 2, 1 + v / 900); }
    for (const t of tracks) t.age += dt; while (tracks[0]?.age > 60) tracks.shift();
    for (const h2 of [H1, H2]) { h2.bv += (-240 * h2.bend - 11 * h2.bv) * dt; h2.bend = clamp(h2.bend + h2.bv * dt, -34, 34); }
  } else if (!bubbles.length) { const ev = { linear: 'bored', in: 'wall', out: 'runout', snap: 'steep', inout: 'slow', over: 'valley', dip: 'kick', both: 'kick', spring: 'bounce', stall: 'slow' }[kind], r = riders[ev === 'wall' ? 5 : 2]; bubbles.push({ who: r, text: say(ev, r.kind, 2), t: 1, life: 1e9, x: r.x, y: r.y }); }
   const fast = Math.max(0, ...riders.map(r => r.mode === 'ski' && !r.air ? r.v / G.S : 0)); sound.air(onScreen() ? clamp((fast - 60) / 240, 0, 1) : 0, day, clamp(shove / 900, 0, 1), tm);

  // ink
  c.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
  drawBackdrop(c, G, B, C, mix, tm, still ? 0 : par); drawGhost(c, G, ghost, C);
  drawLift(c, G, snow, tops, C); for (const ch of chairs) { const p = chairAt(ch); if (p[0] > G.top + 6 && p[0] < G.base - 6) drawChair(c, p[0], p[1], G.S, C, p[2], p[3]); }
  for (const r of riders) if (r.mode === 'lift') drawRider(r);
  drawStation(c, G.top, snow.at(G.top), tops[0][1], G.S, C, 1); drawStation(c, G.base, snow.at(G.base), tops.at(-1)[1], G.S, C, -1);
  const tree = t => { const v = snow.vel(t.x); drawTree(c, t.x, snow.at(t.x) + t.d + 5, t.h, t.a + Math.sin(tm * 1.3 + t.x) * .012, C, clamp(-v / 2200, -.25, .25)); };
  for (const t of M.trees) if (!t.d) tree(t);
  drawFace(c, G, M, snow, C, tracks); drawGhostLine(c, G, ghost, C); drawMarkers(c, G, snow, C, S.dur);
  for (const t of M.trees) if (t.d) tree(t);
  riders.filter(r => r.mode !== 'lift').sort((a, b) => a.lane - b.lane).forEach(drawRider); drawRacer(dt);
  for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 150 * dt; b.vx *= .985; const k = b.t / b.life; if (k < 1) { c.fillStyle = k > .5 ? C.shade : C.snow; c.beginPath(); c.arc(b.x, b.y, b.r * Math.sin(Math.PI * Math.min(1, k * .8 + .2)) * G.S, 0, 7); c.fill(); } } bits = bits.filter(b => b.t < b.life);
  drawFore(c, G, C, tm); if (H1.on) drawFlag(c, G, snow, H1, [G.x0, G.y0], tm, C); if (H2.on) drawFlag(c, G, snow, H2, S.peak ? null : [G.x1, G.y1], tm, C);
  drawGate(c, G.x0, snow.at(G.x0) + 2, G.S, C, 'Start'); drawGate(c, G.x1, snow.at(G.x1) + 2, G.S, C, 'Finish'); // in front of the poles, or the pole crosses out the word
  if (!still) drawFlakes(c, G, B, C, tm, dt, .4 + par * .3);
  let prev = [H1, H2].filter(h => h.on && h.box).map(h => h.box).concat(times); for (const b of bubbles) { b.t += still ? 0 : dt; b.x = b.who.x; b.y = b.who.y + (b.who.mode === 'lift' ? -4 : b.who.lane - 38 * G.S); let up = 0; if (b.box) for (const q of prev) if (Math.abs(q[0] + q[2] / 2 - b.box[0] - b.w / 2) < (q[2] + b.w) / 2 + 4 && Math.abs(q[1] - (b.y - 14 - b.h)) < q[3] + 6) up = Math.max(up, b.y - 14 - q[1] + 8); b.up = (b.up || 0) + (up - (b.up || 0)) * .25; drawBubble(c, G, b); if (b.box) prev.push(b.box); }
  bubbles = bubbles.filter(b => b.t < b.life);
}

function start(data) {
  let kept = null; try { kept = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing kept */ }
  const s = data?.p ? data : kept; if (s?.p?.length === 4) S = { ...S, ...s }; else root.classList.add('fresh');
  sound.mute(S.mute); $('#mute').setAttribute('aria-pressed', String(S.mute)); day = dayOf(S.dur);
  changed(); syncGhost(); layout(); changed();
  let q; new ResizeObserver(() => { cancelAnimationFrame(q); q = requestAnimationFrame(() => { if (root.clientWidth !== G.W || Math.abs(Math.max(innerHeight, 690) - G.viewH) > (G.mobile ? 1e9 : 1)) layout(); }); }).observe(root);
  new ResizeObserver(() => { if (!G.mobile) return; const was = G.H; stack(); if (Math.abs(G.H - was) > .5) size(); }).observe($('#signs')); showRun();
  addEventListener('resize', () => { if (root.clientWidth !== G.W || !G.mobile) layout(); }); document.fonts?.ready.then(() => layout()); calm.addEventListener?.('change', layout);
  requestAnimationFrame(frame);
}
window.claude?.hot?.snapshot?.(() => S);
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
