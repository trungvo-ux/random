import { create, step, shown, remember } from './engine.js';
import { span, BEATS } from './story.js';
import { FEEL, makeBody, stepBody, kick, swell, at, nearest, shape, track, pose, N } from './body.js';
import { makeWorld } from './palette.js';
import { makeHands } from './hands.js';
import { recall, keep, forget } from './memory.js';
import * as snd from './voice.js';

const $ = id => document.getElementById(id), root = document.documentElement, stage = $('stage');
const q = new URLSearchParams(location.search), SPEED = Math.max(0.1, +q.get('speed') || 1);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const world = makeWorld(root);

let s, body, box, W, H, el = {}, visit = {}, gen = 0;
// things only the eye needs
let drag = 0, dragged = false, spin = { a: 0, v: 0.55 }, slide = 0.5, post = { x: 0, v: 0, tug: 0, ty: 0, bend: 0, bv: 0, held: false, from: 100 }, off = 0, marked = null, squeeze = 0;
let game = null, words = [], saidAt = 0, sizeMul = 1, scroll = 0, fake = null, edgeHold = 0, notch = 0, lastNum = '', lastStatus = '', gone = null, holdX = 0, purr = 0, vol = 0.75;

const SVG = `<svg aria-hidden="true"><path id="ring"/><path id="rim"/><path id="track"/><path id="ticks"/><path id="fill"/><circle id="mark" r="0"/><circle id="ball" r="0"/><path id="post"/></svg>`;
function mountBar() {
  $('bar')?.remove();
  const b = document.createElement('div');
  b.id = 'bar'; b.tabIndex = 0; b.setAttribute('role', 'progressbar'); b.setAttribute('aria-label', 'Loading'); b.setAttribute('aria-valuemin', '0'); b.setAttribute('aria-valuemax', '100');
  b.setAttribute('aria-description', 'Left and right arrows pull and push. Space holds. Up strokes. Enter taps.');
  b.innerHTML = SVG; $('end')?.remove(); const holder = document.createElement('div'); holder.innerHTML = `<div id="end" tabindex="0" role="slider" aria-label="The end of the bar" aria-valuemin="100" aria-valuemax="200" aria-valuenow="100"></div>`;
  $('slot').replaceWith(b, holder.firstElementChild);
  el = Object.fromEntries(['ring', 'rim', 'track', 'ticks', 'fill', 'mark', 'ball', 'post', 'end'].map(k => [k, $(k)])); el.bar = b;
}
function unmountBar() { const slot = document.createElement('div'); slot.id = 'slot'; el.end.remove(); el.bar.replaceWith(slot); el.bar = null; } // this is the real thing it was afraid of

function layout() {
  W = innerWidth; H = innerHeight;
  const m = Math.max(24, W * 0.075), T = clamp(Math.min(W, H) * 0.056, 30, 50);
  box = { w: W, h: H, T, x0: m + T / 2, x1: W - m - T / 2 - 6, y: H * (H < 520 ? 0.62 : 0.64) };
  root.style.setProperty('--x0', m + 'px'); root.style.setProperty('--saywide', W - m * 2 + 'px'); root.style.setProperty('--bary', box.y + 'px'); root.style.setProperty('--drop', T * 0.5 + (H < 520 ? 34 : 58) + 'px');
  post.x = Math.max(post.x, 0);
}

// ---------- telling ----------
const sizeFor = t => { const v = Math.min(W, H * 1.35); return clamp(t.length < 8 ? v * 0.15 : t.length < 20 ? v * 0.1 : t.length < 44 ? v * 0.073 : v * 0.061, t.length < 20 ? 42 : 32, t.length < 8 ? 200 : 128); };
function say(text) {
  if (s.pose !== 'slider') sizeMul = s.beat === 'bargain' ? clamp(sizeMul, 0.8, 1.15) : 1;
  const box = $('say'); box.className = ''; box.textContent = ''; $('live').textContent = text;
  root.style.setProperty('--size', (game ? Math.min(sizeFor(text), Math.max(30, H * 0.062)) : sizeFor(text)) + 'px'); // it has to fit above the ball
  let t = 0; const list = text.split(' ');
  words = list.map((w, i) => { const o = { w, i, n: list.length, at: t }; t += (60 + snd.syllables(w) * 82 + (/[.,?!]/.test(w) ? 150 : 0)) / Math.min(SPEED, 3); return o; });
  saidAt = performance.now();
}
function speakDue(now) {
  while (words.length && now - saidAt >= words[0].at) {
    const o = words.shift(), e = document.createElement('span'); e.textContent = o.w; $('say').append(e, ' ');
    snd.speak(o.w, o.i, o.n, s.mood, s.value);
    if (body && !['ring', 'busy'].includes(s.pose)) swell(body, Math.max(0.03, body.edge.x - 0.03), 1.6 + snd.syllables(o.w) * 0.5, 3.5);
  }
}
const hush = (cut) => { words = []; $('say').classList.add(cut ? 'cut' : 'gone'); };

const CUES = {
  freeze() { body.edge.v *= 0.1; },
  jump() { snd.swoop(false); kick(body, 0.3, -260, 8); },
  error() { snd.error(); fake = performance.now() + 700; },
  strain() { snd.creak(1); squeeze = 0.7; setTimeout(() => (squeeze = 0), 700 / SPEED); kick(body, 0.95, -300, 8); },
  curl() { snd.swoop(true); spin.v = 0.55; spin.a = 0; },
  wobble() { post.bv += 900; snd.ping(0.6); },
  look() { kick(body, body.edge.x, -120, 3); body.tilt.v += 5; },
  help() { edgeHold = 99; snd.swoop(true); },
  off() { post.v = 900; off = 0.001; snd.ping(1.5); snd.pad([0, 7, 14, 16]); },
};
function apply(fx) {
  for (const f of fx) {
    if (f.type === 'say') say(f.text);
    else if (f.type === 'hush') hush();
    else if (f.type === 'cue') CUES[f.cue]?.();
    else if (f.type === 'mark') marked = { at: f.at / 100, t: 0 };
    else if (f.type === 'game') f.on ? startGame() : endGame();
    else if (f.type === 'beat') { if (f.id !== 'loading') save(); if (['last', 'ninetynine', 'opening'].includes(f.id)) drag = 0; }
    else if (f.type === 'offer') offer(f.offer);
    else if (f.type === 'ending') { s.heldAtEnd = f.held; save(true); if (f.ending === 'held') finish(); }
  }
}
const emit = e => { if (s) apply(step(s, e)); };
function save(now) { if (!s) return; keep({ ...remember(s, Date.now()), visits: (visit.visits ?? 0) + 1 }); }

// ---------- the ending where it goes ----------
function finish() {
  gone = { t: 0, stage: 0, x: s.holding || holdX ? clamp(holdX || W / 2, 70, W - 70) : clamp(box.x1, 70, W - 70), secs: s.clock / 1000 };
}
function finishStep(dt) {
  gone.t += dt * Math.min(SPEED, 3);
  if (gone.stage === 0 && gone.t > 380) { gone.stage = 1; snd.drone(0, 0); hands.cancel(); hush(true); unmountBar(); $('num').textContent = ''; $('status').textContent = ''; document.title = 'Done'; }
  if (gone.stage === 1 && gone.t > 3600) {
    gone.stage = 2; world.to('page', SPEED);
    const a = $('after'); a.hidden = false; const lines = ['1 item loaded', span(gone.secs) + '.', 'That was the whole file.'];
    root.style.setProperty('--size', clamp(Math.min(W, H * 1.35) * 0.088, 40, 112) + 'px');
    a.replaceChildren(...lines.map((t, i) => { const p = document.createElement('p'); p.textContent = t; if (i === 1) p.className = 'big'; return p; }));
  }
  if (gone.stage >= 2) [...$('after').children].forEach((p, i) => { if (gone.t > 4400 + i * 2300 && !p.classList.contains('in')) { p.classList.add('in'); $('live').textContent = p.textContent; if (i === 1) snd.pad([0, 7, 12]); } });
  if (gone.stage === 2 && gone.t > 12500) { gone.stage = 3; offer('held'); }
}

function offer(kind) {
  const b = $('again'), t = b.firstElementChild; b.hidden = false; b.className = ''; b.dataset.kind = kind; b.style.cssText = '';
  if (kind === 'held') { b.className = 'spot'; b.style.left = gone.x + 'px'; b.style.top = box.y + 'px'; t.textContent = 'There’s always another one'; const half = 125; b.style.setProperty('--nudge', gone.x < half + 24 ? '-56px' : gone.x > W - half - 24 ? 'calc(-100% + 40px)' : '-50%'); }
  if (kind === 'circle') { t.textContent = 'Straighten it out'; b.style.left = 'var(--x0)'; b.style.top = `calc(var(--bary) + var(--drop) + 34px)`; if (H < 520) { b.style.left = 'calc(var(--x0) + 200px)'; b.style.top = 'calc(var(--bary) - 24px)'; } }
  if (kind === 'open') { t.textContent = 'Put the end back'; b.style.right = box.x0 - box.T / 2 + 'px'; b.style.top = `calc(var(--bary) - ${box.T * 1.2 + 58}px)`; }
}
$('again').addEventListener('click', () => {
  snd.wake(); const kind = $('again').dataset.kind; $('again').hidden = true; $('again').className = ''; $('after').hidden = true; $('after').replaceChildren();
  snd.swoop(kind !== 'open'); snd.click(4); begin({ beat: null, again: kind });
  el.bar.focus({ preventScroll: true });
});

// ---------- a small game: keep the sixty-first percent in the air ----------
function startGame() { game = { rally: 0, kick: 0, t: 0, wait: 300, since: 9 }; $('say').classList.add('gone'); }
function endGame() { if (game?.x != null && !game.out) { swell(body, body.edge.x, 9); snd.tapSound(); } game = null; el.ball?.setAttribute('r', 0); const y = $('say').style; y.transition = 'none'; setTimeout(() => (y.transition = ''), 120); }
function serve() { const e = at(body, body.edge.x); Object.assign(game, { x: e.x, y: e.y - box.T, vx: -box.w * 0.05, vy: -Math.sqrt(2 * 900 * box.y * 0.42), dull: 0, out: false, sq: 0, since: 9 }); game.rally = 0; snd.swoop(true); kick(body, body.edge.x, -420, 5); }
function gameStep(dt) {
  const g = game, G = 900; g.kick = Math.max(0, g.kick - dt); g.since += dt; g.sq *= Math.exp(-dt * 9);
  if (g.wait > 0) { g.wait -= dt * 1000; if (g.wait <= 0) serve(); return; }
  g.vy += G * dt; g.x += g.vx * dt; g.y += g.vy * dt; const r = box.T * 0.46, left = box.x0, right = at(body, body.edge.x).x;
  if (!g.out && g.x < left + 6) { g.x = left + 6; g.vx = Math.abs(g.vx); }
  const n = nearest(body, g.x, g.y), p = at(body, n.u), top = p.y - box.T * 0.5 * body.thick.x * p.h;
  if (!g.out && g.vy > 0 && g.y + r > top && g.y < p.y + box.T) {
    if (g.x > right + r * 0.7) g.out = true;
    else {
      g.y = top - r; const power = powerOf(g);
      if (g.kick > 0) hitBall(n.u);
      else {
        g.dull++; g.since = 0; g.had = g.rally; kick(body, n.u, 300, 5); g.sq = 0.6; snd.tapSound();
        // left alone it plays by itself, badly
        if (!s.n.bounce && !s.n.drop) { g.vy = -power * 0.8; g.vx = (lerp(left, right, 0.3 + Math.random() * 0.45) - g.x) / (2 * power * 0.8 / G); kick(body, n.u, -260, 5); }
        else { g.vy = -power * (g.dull > 1 ? 0.22 : 0.5); g.vx = g.dull > 1 ? 260 : 140; if (g.dull > 1) g.rally = 0; }
      }
    }
  }
  if (g.y > H + 60) { snd.plop(); lastStatus = $('status').textContent = 'Dropped it'; emit({ kind: 'drop' }); game.wait = 1100; g.x = null; el.ball.setAttribute('r', 0); return; }
  if (g.x == null) return;
  el.ball.setAttribute('r', r); el.ball.setAttribute('transform', `translate(${g.x.toFixed(1)} ${g.y.toFixed(1)}) scale(${1 + g.sq * 0.25} ${1 - g.sq * 0.25 + Math.min(0.2, Math.abs(g.vy) / 5000)})`);
}
const powerOf = g => Math.sqrt(2 * 900 * box.y * (0.4 + Math.min(g.rally, 10) * 0.012));
function hitBall(u) {
  const g = game, power = powerOf(g), left = box.x0, right = at(body, body.edge.x).x;
  g.rally++; g.dull = 0; g.kick = 0; g.vy = -power; g.sq = 1; const aim = lerp(left, right, 0.25 + Math.random() * 0.6); g.vx = (aim - g.x) / (2 * power / 900);
  snd.bounce(g.rally); kick(body, u, 520, 4); emit({ kind: 'bounce', rally: g.rally }); if (game) $('status').textContent = lastStatus = g.rally > 1 ? `${g.rally} in a row` : 'Good. Again';
}
function gameKick() {
  if (!game) return;
  if (game.since < 0.14 && game.x != null && !game.out) { game.since = 9; game.rally = game.had; hitBall(nearest(body, game.x, game.y).u); return; } // a hair late still counts
  game.kick = 0.21; for (let i = 0; i < N; i++) body.vy[i] -= 330 * Math.sin((i / (N - 1)) * Math.PI); snd.click(-3); }

// ---------- hands ----------
const slidey = () => ['slider', 'volume', 'scroll', 'thermo'].includes(s?.pose);
const pullable = () => ['ninetynine', 'last', 'opening', 'wake'].includes(s?.beat);
let slid = false, dragSent = false, tugSent = false;
const pct = u => clamp((u / Math.max(0.01, body.edge.x)) * s.value, 0, 100);
function slideTo(v) {
  slide = clamp(v, 0, 1); const notchNow = Math.round(slide * 20); if (notchNow !== notch) { notch = notchNow; snd.click(notch / 3); }
  if (s.pose === 'slider') sizeMul = 0.6 + slide * 0.95;
  if (s.pose === 'volume') { vol = slide; snd.setLevel(vol); }
  if (s.pose === 'scroll') scroll = -slide * box.y * 1.1;
  if (!slid) { slid = true; emit({ kind: 'slide', at: slide * 100 }); }
}
const to = {
  wake: () => snd.wake(),
  press(u) { swell(body, u, -4); snd.tapSound(); holdX = hands.pointer.x; emit({ kind: 'press' }); },
  release() { swell(body, body.edge.x, 3); emit({ kind: 'release' }); },
  tap(u) { kick(body, u, 240, 4); if (s.pose === 'ring') spin.v += 0.5; emit({ kind: 'tap', at: pct(u) }); },
  hold(u) { if (s.pose === 'ring') spin.v = 0; emit({ kind: 'hold', at: pct(u) }); },
  stroke(u) { purr = 1; swell(body, u, 3, 6); emit({ kind: 'stroke', at: pct(u) }); },
  shove(dir) { snd.creak(0.8); if (s.pose === 'ring') { spin.v += dir * 2.2; } kick(body, body.edge.x, 90, 10); emit({ kind: dir > 0 ? 'push' : 'pull', amount: 5 }); },
  drag(dx, dy) {
    if (s.pose === 'ring') { spin.v += dx > 0 ? 0.06 : -0.06; drag = 0; } else {
      const L = box.x1 - box.x0, r = 0.2; drag = Math.sign(dx) * r * (1 - Math.exp(-Math.abs(dx) / (L * r * 1.3)));
      if (s.value + drag * 100 > 99 && s.value < 100) drag = lerp((99 - s.value) / 100, drag, 0.08); // it digs its heels in
    }
    if (Math.abs(notch - Math.round(drag * 60)) >= 1) { notch = Math.round(drag * 60); snd.creak(Math.abs(drag) * 4); }
    if (!dragSent && Math.abs(dx) > 34) { dragSent = true; emit({ kind: dx > 0 ? 'push' : 'pull', amount: 0 }); if (s.value >= 99 && s.beat !== 'held') CUES.strain(); }
  },
  drop() { if (s.value < 99 && Math.abs(drag) > 0.01) { s.offset = clamp(s.offset + drag * 100 * 0.8, -s.value * 0.6, 98.4 - s.value); } drag = 0; dragSent = false; },
  slide(u) { slideTo(slideFrom(u)); },
  air(x, y) { body.tilt.v += x > at(body, clamp(body.edge.x, 0, 1)).x ? 4 : -4; emit({ kind: 'air' }); },
  near() { emit({ kind: 'near' }); },
  kick: gameKick,
  post(dx, dy, first) {
    if (first) { post.held = true; post.from = s.max; tugSent = false; post.tug = 0; snd.ping(0.8); return; }
    post.ty = clamp(dy, -40, 40);
    if (pullable()) { post.tug = dx; if (dx > 8) stretch(post.from + (dx / (box.x1 - box.x0)) * 130); }
    else { post.tug = Math.sign(dx) * 26 * (1 - Math.exp(-Math.abs(dx) / 60)); if (!tugSent && Math.abs(dx) > 14) { tugSent = true; emit({ kind: 'tug' }); snd.creak(0.4); } }
  },
  postEnd() { post.held = false; if (!pullable()) { post.bv += post.tug * 60; if (Math.abs(post.tug) > 8) snd.ping(1); } post.tug = 0; post.ty = 0; edgeHold = 0; },
};
const slideFrom = u => (s.pose === 'scroll' ? clamp((u - 0.15) / 0.7, 0, 1) : u);
function stretch(max) {
  max = clamp(max, 100, 200); if (max <= s.max + 0.4) return;
  if (Math.floor(max / 5) !== Math.floor(s.max / 5)) { snd.click(Math.floor(max / 5) - 20); post.bv += 260; kick(body, 0.97, 160, 5); }
  emit({ kind: 'stretch', max });
}
const hands = makeHands(stage, {
  to, slidey, playing: () => !!game,
  hit(x, y) { if (!el.bar) return { d: 999, u: 0, tip: false, on: false }; const n = nearest(body, x, y), e = at(body, clamp(body.edge.x, 0, 1)); return { ...n, tip: s.pose === 'ring' || Math.abs(x - e.x) < 58 || n.u > body.edge.x + 0.02, on: n.u < body.edge.x + 0.02 || s.pose === 'ring' }; },
  onPost: (x, y) => el.bar && !['ring', 'line', 'scroll', 'thermo'].includes(s.pose) && !gone && x > post.sx - (s.value >= 98 ? 9 : 22) && x < post.sx + 60 && Math.abs(y - box.y) < box.T * 2.6 && y < box.y + box.T * 1.6,
});

let spaceDown = false, typed = '', keyAt = {};
const often = (k, ms = 650) => { const n = performance.now(); if (n - (keyAt[k] ?? -1e9) < ms) return false; keyAt[k] = n; return true; };
addEventListener('keydown', e => {
  if (!s || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('button')) return;
  const k = e.key, onEnd = document.activeElement === el.end; snd.wake();
  if (k === 'Tab' || k === 'Shift') return;
  if (game && (k === ' ' || k === 'Enter' || k.startsWith('Arrow'))) { e.preventDefault(); if (!e.repeat) gameKick(); return; }
  if (gone || !el.bar) return;
  if (k === 'ArrowRight' || k === 'ArrowLeft') {
    e.preventDefault(); const dir = k === 'ArrowRight' ? 1 : -1;
    if (slidey()) { slideTo(slide + dir * 0.06); return; }
    if (onEnd || e.shiftKey) { if (pullable()) { if (dir > 0) stretch(s.max + 6); } else { post.bv += dir * 700; if (often('tug')) { snd.ping(1); emit({ kind: 'tug' }); } } return; }
    body.edge.v += dir * 0.5; if (s.pose === 'ring') spin.v += dir * 0.9; snd.creak(0.5);
    if (often(k)) { emit({ kind: dir > 0 ? 'push' : 'pull', amount: 2.5 }); if (s.value >= 99 && s.pose !== 'ring') CUES.strain(); }
  } else if (k === ' ') { e.preventDefault(); if (!spaceDown) { spaceDown = true; to.press(body.edge.x * 0.9); holdX = at(body, clamp(body.edge.x * 0.9, 0, 1)).x; setTimeout(() => spaceDown && to.hold(body.edge.x * 0.9), 520); } }
  else if (k === 'Enter') to.tap(body.edge.x * 0.9);
  else if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); if (slidey()) slideTo(slide + (s.pose === 'scroll' ? 1 : -1) * (k === 'ArrowDown' ? 0.06 : -0.06)); else if (often('stroke', 1200)) to.stroke(body.edge.x * 0.6); }
  else if (k.length === 1) {
    typed = (typed + k.toLowerCase()).slice(-12); kick(body, clamp(body.edge.x * ((k.charCodeAt(0) * 7) % 26) / 26, 0, 1), -170, 2); snd.click((k.charCodeAt(0) % 12) - 4);
    const word = ['hello', 'sorry', 'stay', 'stop', 'wait', 'love', 'bye', 'hi', 'no'].find(w => typed.endsWith(w) && !/[a-z]/.test(typed.at(-w.length - 1) ?? ' '));
    if (word) emit({ kind: 'type', word }); else if (often('type', 2500)) emit({ kind: 'type' });
  }
});
addEventListener('keyup', e => { if (e.key === ' ' && spaceDown) { spaceDown = false; to.release(); } });

let hiddenAt = 0;
function letGo() { if (spaceDown) { spaceDown = false; to.release(); } hands.cancel(); }
addEventListener('blur', () => { if (s && !gone) letGo(); });
document.addEventListener('visibilitychange', () => {
  if (!s || gone) return;
  if (document.hidden) { hiddenAt = Date.now(); letGo(); save(); snd.drone(0, 0); document.title = `Still here. ${Math.round(shown(s))}%`; }
  else if (hiddenAt) { const secs = (Date.now() - hiddenAt) / 1000; hiddenAt = 0; last = performance.now(); if (secs > 1.5) emit({ kind: 'back', secs, night: secs }); }
});
addEventListener('pagehide', () => { if (!gone) save(); });
let sizeT = 0, startW = innerWidth;
addEventListener('resize', () => {
  layout(); clearTimeout(sizeT);
  sizeT = setTimeout(() => {
    const ratio = innerWidth / startW; startW = innerWidth; if (!s || gone || (ratio < 1.07 && ratio > 0.93)) return;
    if (ratio > 1 && pullable()) stretch(Math.max(108, 100 * ratio)); else emit({ kind: ratio > 1 ? 'wider' : 'narrower', ratio });
  }, 260);
});
$('mute').addEventListener('click', () => { snd.wake(); const m = !snd.isMuted(); snd.setMuted(m); $('mute').setAttribute('aria-pressed', m); $('mute').setAttribute('aria-label', m ? 'Unmute' : 'Mute'); });

// ---------- drawing ----------
function targets(dt) { // where the two ends of the fill want to be
  const v = clamp(s.value + s.offset, 0, 100) / 100; let e = v + drag, a = 0;
  if (s.pose === 'busy') { const t = body.t * 1.15, c = 0.5 - 0.5 * Math.cos(t); a = c * 0.76; e = a + 0.24; }
  if (s.pose === 'slider' || s.pose === 'volume') e = slide;
  if (s.pose === 'thermo') e = 0.42 + slide * 0.5;
  if (s.pose === 'scroll') { a = slide * 0.7; e = a + 0.3; }
  if (s.pose === 'ring') { spin.v += (0.55 - spin.v) * dt * (hands.pointer.down || spaceDown ? 0 : 0.7); if (hands.pointer.down && Math.abs(spin.v) < 0.1) spin.v = 0; spin.a += spin.v * dt; a = spin.a; e = a + 0.34 + 0.16 * Math.sin(body.t * 1.9); }
  if (s.pose === 'line') e = clamp((W * (W < 600 ? 0.56 : 0.62) - box.x0) / (W + 160 - box.x0), 0, 1);
  if (s.beat === 'opening') e = 0.99 / (s.max / 100);
  if (fake) { if (performance.now() < fake) e = Math.floor(performance.now() / 70) % 2 ? 0.95 : 0.2; else fake = null; }
  return [e, a];
}
let slideInit = null;
function draw(dt) {
  const T = box.T, feel = FEEL[s.mood] ?? FEEL.curious, ring = s.pose === 'ring';
  if (s.pose !== slideInit) { slideInit = s.pose; slid = false; slide = s.pose === 'volume' ? vol : s.pose === 'thermo' ? 0.1 : s.pose === 'scroll' ? 0 : 0.45; if (s.pose === 'bar' || s.pose === 'line') scroll = 0; if (s.pose !== 'busy') snd.click(2); }
  // the end post
  const slack = W - 16 - box.x1, pulled = s.beat === 'opening' || s.max > 100 ? Math.min(slack, (s.max - 100) / 100 * (box.x1 - box.x0) * 0.8) : 0;
  if (post.held && pullable() && post.tug >= slack - 26) edgeHold += dt; else if (edgeHold < 90) edgeHold = 0;
  if (edgeHold > 0.15 && pullable()) { post.from += dt * (edgeHold > 90 ? 95 : 26); stretch(s.max + dt * (edgeHold > 90 ? 95 : 26)); }
  post.bv += (-(post.bend - (post.held && !pullable() ? post.tug : 0)) * 420 - post.bv * (s.beat === 'last' ? 4 : 9)) * dt; post.bend += post.bv * dt;
  if (off) { post.v += 1600 * dt; off += post.v * dt; }
  const b2 = { ...box, x1: box.x1 + pulled };
  const [e, a] = targets(dt), poseName = s.pose === 'busy' ? 'bar' : s.pose;
  let left = Math.min(dt, 0.05); const n = Math.max(1, Math.ceil(left / 0.0045));
  for (let i = 0; i < n; i++) stepBody(body, left / n, { feel, name: poseName, box: b2, edge: e, tail: a, pointer: hands.pointer.on ? hands.pointer : spaceDown ? { ...at(body, clamp(body.edge.x * 0.9, 0, 1)), on: true, down: true } : null, calm: calm.matches, squeeze: squeeze + (s.holding ? 0.25 : 0) + (s.beat === 'held' && s.holding ? 0.25 : 0) });
  const R = (T / 2) * body.thick.x, be = ring ? body.edge.x : clamp(body.edge.x, 0.0, 1), ba = ring ? body.tail.x : clamp(body.tail.x, 0, be), wedge = body.wedge.x;
  el.track.setAttribute('d', track(body, 0, 1, ring)); el.track.setAttribute('stroke-width', (R * 2 * (wedge > 0.1 ? 1 - wedge * 0.62 : 1)).toFixed(1));
  for (const [r, w] of [[el.ring, 20], [el.rim, 12]]) { r.setAttribute('d', el.track.getAttribute('d')); r.setAttribute('stroke-width', (R * 2 + w).toFixed(1)); } // focus outline
  let d = '';
  if (body.gap.x > 0.04 && !ring) { // ten small ones
    for (let k = 0; k < 10; k++) { const from = k / 10, to2 = Math.min((k + 1) / 10, be), g = body.gap.x * (R / (box.x1 - box.x0)) * 1.35; if (to2 - from > 0.004) d += shape(body, Math.max(ba, from + (k ? g : 0)), Math.max(from + (k ? g : 0) + 0.002, to2 - (to2 < be ? g : 0)), R, { tilt: k === Math.floor(be * 10) ? body.tilt.x : 0 }); }
  } else d = shape(body, ba, Math.max(ba + 0.002, be), R, { ring, tilt: body.tilt.x, wedge });
  const blob = (q, r) => `M${(q.x - r).toFixed(1)} ${q.y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 1 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 1 ${(-2 * r).toFixed(1)} 0`;
  if (body.thumb.x > 0.05) d += blob(at(body, be), R * (0.9 + body.thumb.x * 0.75)); if (body.bulb.x > 0.05) d += blob(at(body, 0), R * (0.9 + body.bulb.x * 0.85));
  el.fill.setAttribute('d', d);
  // the place it kept
  if (marked) { marked.t += dt * Math.min(SPEED, 3); const k = Math.min(1, marked.t * 1.6) * clamp((s.beat === 'honest' ? 99 : 0) - 0, 0, 1), m = at(body, clamp(marked.at / Math.max(s.value / 100, 0.01) * be, 0, be)); swell(body, clamp(marked.at, 0, 1), 0.34 * k * dt * 60, 2.6); el.mark.setAttribute('cx', m.x.toFixed(1)); el.mark.setAttribute('cy', m.y.toFixed(1)); el.mark.setAttribute('r', Math.max(0, R * 0.34 * k * (1 + 0.16 * Math.sin(marked.t * 3))).toFixed(1)); if (!k) marked = null; }
  // the end
  const hide = ring || ['scroll', 'thermo', 'line'].includes(s.pose) && !off, px = b2.x1 + T / 2 + 12 + off, len = T * 1.55, wob = post.bend;
  post.sx = px; post.show = lerp(post.show ?? 1, hide ? 0 : 1, 1 - Math.exp(-dt * 12)); const ph = post.show;
  el.post.setAttribute('d', off > W ? '' : `M${px.toFixed(1)} ${(box.y + len * 0.62 * ph).toFixed(1)}Q${(px + wob * 0.15).toFixed(1)} ${box.y.toFixed(1)} ${(px + wob).toFixed(1)} ${(box.y + (-len + post.ty * 0.15) * ph).toFixed(1)}`);
  el.post.setAttribute('stroke-width', ph < 0.03 ? 0 : (T * 0.17 * (post.held ? 1.4 : 1)).toFixed(1));
  el.end.style.transform = `translate(${px - 24}px, ${box.y - 60}px)`; el.end.style.visibility = hide || off ? 'hidden' : ''; el.end.setAttribute('aria-valuenow', Math.round(s.max));
  // number, ticks
  const tip = at(body, ring ? 0 : be), openish = s.pose === 'line', v = shown(s), num = $('num');
  const txt = openish ? Math.floor(s.value).toLocaleString('en') : (s.beat === 'held' && s.value > 99 ? Math.min(99.9, Math.floor(v * 10) / 10).toFixed(1) : Math.round(clamp(v, 0, 99))) + '%';
  const showNum = ['bar', 'segments', 'line'].includes(s.pose) && !fake && s.beat !== 'night' && s.beat !== 'stillnight'; num.style.opacity = showNum ? 1 : 0;
  if (txt !== lastNum) { lastNum = txt; num.textContent = txt; if (el.bar) { s.pose === 'busy' || ring ? el.bar.removeAttribute('aria-valuenow') : el.bar.setAttribute('aria-valuenow', Math.round(Math.min(100, s.value))); el.bar.setAttribute('aria-valuetext', txt); } document.title = ring ? 'Loading' : txt; }
  num.style.transform = `translate(${clamp(tip.x, box.x0 + 4, openish ? W : px - 48).toFixed(1)}px, ${(tip.y + R + 14).toFixed(1)}px) translateX(-50%)`;
  let tk = ''; if (openish) { const sp = 46, y = box.y + R + 48; for (let k = Math.ceil(s.value - tip.x / sp); k < s.value + (W - tip.x) / sp; k++) { if (k < 0) continue; const x = tip.x + (k - s.value) * sp; tk += `M${x.toFixed(1)} ${y}v${k % 10 ? 9 : 22}`; } }
  el.ticks.setAttribute('d', tk);
  // words around it
  root.style.setProperty('--scale', sizeMul.toFixed(3));
  const above = game; // during the game it talks over the ball's head
  const lift = above ? box.y - H * (H < 520 ? 0.24 : 0.25) : openish ? R + 54 : ring ? 156 : R + (T * 1.2) + 18; const bottom = Math.round(H - box.y + lift); if (bottom !== draw.b) { draw.b = bottom; root.style.setProperty('--saybottom', bottom + 'px'); }
  const drop = Math.round(ring ? 134 : openish ? R + 88 : T * 0.5 + (H < 520 ? 34 : 58)); if (drop !== draw.d) { draw.d = drop; root.style.setProperty('--drop', drop + 'px'); }
  $('say').style.translate = `0 ${scroll.toFixed(0)}px`;
  let st = s.status; if (game && (s.rally || s.n.drop)) st = lastStatus; if (s.pose === 'thermo' && slid) st = `${Math.round(37 + slide * 6)} degrees. You did that`;
  if (st !== lastStatus) { lastStatus = st; $('status').textContent = st; }
  purr *= Math.exp(-dt * 1.4);
  snd.drone(s.value, document.hidden ? 0 : 0.012 + purr * 0.16 * (0.7 + 0.3 * Math.sin(body.t * 150)) + (s.holding ? 0.045 : 0) + Math.min(0.05, Math.abs(drag) * 0.3), (s.holding ? 0.5 : 0) + purr * 0.5 + Math.abs(drag) * 3);
}

// ---------- life ----------
function begin({ beat = null, state = null, again = null } = {}) {
  gen++; visit = recall(); gone = null; game = null; drag = 0; sizeMul = 1; scroll = 0; marked = null; off = 0; edgeHold = 0; squeeze = 0; words = []; spaceDown = false; dragSent = false; slideInit = null; fake = null; holdX = 0; lastNum = lastStatus = ''; lastStatus = null;
  Object.assign(post, { v: 0, tug: 0, bend: 0, bv: 0, held: false }); spin.a = 0; $('after').hidden = true; $('again').hidden = true;
  const keepBody = again && again !== 'held' && el.bar;
  if (!el.bar) mountBar();
  if (!keepBody) body = makeBody();
  else { // the same bar bends back into shape and the next one starts in it
    if (again === 'circle') { body.edge.x = ((body.edge.x % 1) + 1) % 1; body.tail.x = 0; }
    if (again === 'open') { post.bv = -2200; snd.ping(0.7); }
  }
  layout(); $('say').textContent = ''; $('say').className = '';
  const since = visit.when ? (Date.now() - visit.when) / 1000 : 0;
  if (!beat && !again && !state) { if (visit.ending === 'open') beat = 'stillopen'; if (visit.ending === 'night') beat = 'stillnight'; }
  s = state ?? create({ memory: visit, beat, as: q.get('as') });
  if (!state && s.beat === 'stillopen') s.value = Math.max(104, (visit.value ?? 104) + since * 1.2);
  if (!state && s.beat === 'stillnight') s.nightFor = since;
  if (state) { say(state.text ?? ''); if (s.ending && s.offer) offer(s.offer); }
  if (again === 'held') { world.snap('page'); snd.bounce(0); }
  if (['stillnight', 'stillopen', 'night'].includes(s.beat) || beat) world.snap(s.mood);
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const ms = Math.min(100, now - last); last = now; if (!s) return;
  world.step(ms); if (gone) finishStep(ms);
  if (!gone || gone.stage === 0) { apply(step(s, { tick: ms * SPEED })); if (gone) s.value = 100; world.to(s.mood, SPEED); if (el.bar) draw(ms / 1000); }
  if (game) gameStep(Math.min(0.03, ms / 1000)); speakDue(now);
}
function start(data = {}) {
  if (q.has('fresh')) forget();
  begin({ beat: BEATS[q.get('beat')] ? q.get('beat') : null, state: data?.s?.beat && !data.gone ? data.s : null });
  requestAnimationFrame(frame);
}
window.__ninetynine = { get s() { return s; }, emit, get post() { return post; }, get game() { return game; }, get body() { return body; }, get box() { return box; } };
window.claude?.hot?.snapshot?.(() => ({ s, gone: !!gone }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
