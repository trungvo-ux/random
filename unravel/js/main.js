import { Fabric, GONE, LOOP, RUNG, EATEN, DARN } from './topology.js'; import { chart, firstDifference } from './pattern.js'; import { encode, decode, clean } from './code.js';
import { YARNS, paint } from './materials.js'; import { Cloth } from './cloth.js'; import { Strand } from './strand.js'; import { Renderer } from './gl.js'; import * as snd from './audio.js';
const $ = id => document.getElementById(id), canvas = $('knit'), say = $('say'), label = $('label'), tag = $('tag'), endBtn = $('end'), moth = $('moth'), hook = $('hook');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, Q = new URLSearchParams(location.search), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
let R; try { R = new Renderer(canvas); } catch (e) { $('bare').textContent = 'This needs WebGL2, and there is none here.'; $('bare').classList.add('on'); throw e; }

const S = { yarn: 0, next: 0, wave: [0, 0, 0], sealed: true, side: 0, pulled: false, lift: 0, liftV: 0, tug: 0, rate: 0, coast: 0, rip: 0, time: 0, mom: 0, typed: false };
let W, H, G, L = [], strand = new Strand(), queue = [], ladders = [], mends = [], strandOn = 0, awake = 0, dpr = 1, share = 1, owed = 0, keyPull = 0;
const M = () => YARNS[S.yarn], active = () => L[0].fab.live ? 0 : 1, wakeUp = (s = 1.2) => { awake = Math.max(awake, S.time + s); }, speak = t => { $('status').textContent = t; };

// ---------- the two layers ----------
function makeLayer(k, msg, liveShare = 1) {
  const { cols, rows } = G, l = { k, msg, chart: chart(msg, cols, rows), fab: new Fabric(rows, cols, Math.round(liveShare * rows * cols)), cloth: new Cloth(cols, rows), state: new Float32Array(cols * rows * 4), dirty: true, patch: 0 };
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) set(l, r, c, -9); return l;
}
function set(l, r, c, t = S.time) { const i = r * G.cols + c, o = i * 4; l.state[o] = l.fab.kind(r, c); l.state[o + 1] = l.chart[i]; l.state[o + 2] = t; l.dirty = true; }
function measure() {
  const box = document.querySelector('main'); W = box.clientWidth; H = box.clientHeight; const phone = W <= 760, side = phone ? 9 : 22, top = phone ? 50 : 58, shelf = phone ? 164 : 104;
  const cols = clamp(Math.round((W - side * 2) / (phone ? 8.5 : 16.8)), 40, 104), cw = (W - side * 2) / cols, ch = cw * .76, rows = Math.max(16, Math.floor((H - top - shelf - (phone ? 6 : 0)) / ch));
  G = { cols, rows, cw, ch, x: side, y: top + rows * ch }; S.phone = phone; S.shelf = shelf;
  strand.S = cw * .56; strand.floor = phone ? H - shelf + 14 : H - 22; strand.cx = W * .5; strand.half = W * .46; strand.maxH = phone ? 96 : 156; strand.thick = cw * .5;
  dpr = Math.min(devicePixelRatio || 1, phone ? 2.5 : 2) * share; R.resize(W, H, dpr, G); placeThings();
  if (!phone) { const a = label.getBoundingClientRect().right, b = $('things').getBoundingClientRect().left; strand.cx = (a + b) / 2 - 16; strand.half = Math.max(120, (b - a) / 2 + 22); }
}
function build(s = {}) {
  const f = L.map(l => l.fab.live / l.fab.size), m = L.map(l => l.msg); measure(); queue = []; ladders = []; mends = []; drag = null; keyPull = 0; canvas.classList.remove('held');
  L = [makeLayer(0, s.front ?? m[0] ?? "I'M FINE", s.live?.[0] ?? f[0] ?? 1), makeLayer(1, s.under ?? m[1] ?? 'I MISS YOU', s.live?.[1] ?? f[1] ?? 1)];
  const old = strand; strand = new Strand(); for (const k of ['S', 'floor', 'cx', 'half', 'maxH', 'thick']) strand[k] = old[k];
  const freed = L[0].fab.size * 2 - L[0].fab.live - L[1].fab.live; for (let i = 0; i < Math.min(freed, 9000); i++) { const [x, y] = strand.place(i); strand.bake({ x, y, py: y, amp: M().crimp, code: paint(S.yarn, 0, (i >> 5) % 9 ? 0 : 1) }); strand.x[i] = strand.tx[i]; strand.y[i] = strand.ty[i]; } if (freed) strand.code[strand.n - 1] = -1;
  loosen(active()); wakeUp(3);
}
/** Screen position of a point inside a stitch, cloth and all. */
function at(l, r, c, x = .5, y = .5) { const w = G.cols + 1, d = l.cloth.d, k = (r * w + c) * 2, q = (o) => mix(mix(d[k + o], d[k + 2 + o], x), mix(d[k + w * 2 + o], d[k + w * 2 + 2 + o], x), y); return { x: G.x + (c + x) * G.cw + q(0), y: G.y - (r + y) * G.ch + q(1) + (l.k ? 0 : liftPx()) }; }
const liftPx = () => -S.lift * (G.rows * G.ch + 80), cell = p => [Math.floor((G.y - p.y) / G.ch), Math.floor((p.x - G.x) / G.cw)], grid = p => ({ x: (p.x - G.x) / G.cw, y: (G.y - p.y) / G.ch });
function pinOf(k) { const l = L[k], f = l.fab; if (!f.live) return null; const [r, c] = f.at(f.live - 1), full = f.live === f.size, dir = f.leftToRight(r); return at(l, r, c, full ? .7 : dir ? .8 : .2, full ? .35 : .2); }
function loosen(k) { strandOn = k; const p = pinOf(k); if (p) strand.start(p, S.phone ? 24 : 22, paint(S.yarn, k, 0), M().crimp); }

function pop(k, yieldN = 1) {
  const l = L[k], s = l.fab.pop(); if (!s) return null; set(l, s.r, s.c); const p = pinOf(k) ?? at(l, s.r, s.c), col = s.kind === DARN ? 5 : l.chart[s.r * G.cols + s.c];
  if (s.kind !== EATEN) { if (strand.n < 10800) strand.give(p, paint(S.yarn, k, col), M().crimp * .3, s.kind === RUNG ? 1 : yieldN); snd.pop(l.fab.leftToRight(s.r) ? 1 - s.c / G.cols : s.c / G.cols, M().tick, yieldN > 1 ? 1 : .7); }
  l.cloth.top = Math.min(G.rows, s.r + 1);
  if (!l.fab.live) { strand.drop(); S.rate = S.coast = 0; if (k === 0) { drag = drag?.kind === 'yarn' ? null : drag; canvas.classList.remove('held'); reveal(); } else if (!L[0].fab.live) { bare(true); snd.done(); speak('Nothing left but yarn. Knit it again, or type something new.'); } }
  return s;
}
function bare(on) { $('bare').classList.toggle('on', on); $('again').hidden = !on; if (on && document.activeElement === endBtn) $('again').focus({ preventScroll: true }); }
/** The last stitch of the top layer has gone: the layer underneath takes a breath, now that nothing is lying on it. */
function reveal() { S.sealed = false; showSide(); speak(`Underneath it says: ${L[1].msg || 'nothing'}`); if (!L[1].fab.live || queue.length) return; loosen(1); snd.done(); if (!calm) for (let i = 1; i < 6; i++) L[1].cloth.kick(G.cols * i / 6, G.rows * .5, 9, 0, -160, 620); }

// ---------- needles: rip back only as far as the words differ, then knit up ----------
function knit(k, msg) {
  const l = L[k]; l.msg = msg; const want = chart(msg, G.cols, G.rows); queue = []; const o = L[1 - k];
  if (k === 0 && L[1].fab.live < L[1].fab.size) queue.push({ type: 'knit', k: 1, to: L[1].fab.size, fast: 2.2 });
  void o; const r = firstDifference(l.chart, want, G.cols), from = r * G.cols; if (l.fab.live > from) queue.push({ type: 'rip', k, to: from });
  queue.push({ type: 'knit', k, to: l.fab.size, chart: want }); bare(false); if (drag?.kind === 'yarn') drag = null; ladders = ladders.filter(q => q.l !== l); mends = mends.filter(q => q.l !== l); wakeUp();
}
function work(dt) {
  const j = queue[0]; if (!j) return; const l = L[j.k], N = l.fab.size;
  if (!j.on) { j.on = true; if (strandOn !== j.k || !strand.rope.length) { strand.drop(); strandOn = j.k; }
    if (j.type === 'knit') { if (j.chart) { l.chart = j.chart; for (let r = 0; r < G.rows; r++) for (let c = 0; c < G.cols; c++) l.state[(r * G.cols + c) * 4 + 1] = l.chart[r * G.cols + c]; l.dirty = true; } const miss = queue.reduce((a, q) => q.type === 'knit' ? a + N - (q === j ? l.fab.live : L[q.k].fab.live) : a, queue.some(q => q.k !== j.k) ? 0 : L[1 - j.k].fab.size - L[1 - j.k].fab.live); share_ = miss ? strand.spare / miss : 1; owed = 0; if (!strand.rope.length) { for (let i = 0; i < 30; i++) strand.feed(paint(S.yarn, j.k, 0), M().crimp); } } }
  const secs = j.type === 'rip' ? 1.1 : 3.4 / (j.fast ?? 1); j.acc = (j.acc ?? 0) + Math.min(dt, .05) * N / secs * clamp(.25 + (j.t = (j.t ?? 0) + dt) * 1.6, 0, 1);
  let n = Math.floor(j.acc), row = -1; j.acc -= n;
  if (j.type === 'rip') { while (n-- > 0 && l.fab.live > j.to) pop(j.k); S.rate = .8; if (l.fab.live <= j.to) finish(); }
  else { while (n-- > 0 && l.fab.live < j.to) { const s = l.fab.push(); set(l, s.r, s.c, S.time - (n / N) * secs * .5); l.cloth.top = Math.max(l.cloth.top, s.r + 1); if (s.r !== row) { row = s.r; snd.needles((s.r % 5) / 5); } if (strand.rope.length) strand.rope.at(-1).code = paint(S.yarn, j.k, l.chart[s.r * G.cols + s.c]); owed += share_; while (owed >= 1) { owed--; strand.take(1); if (strand.rope.length < 12) strand.feed(paint(S.yarn, j.k, 0), M().crimp); } }
    const p = pinOf(j.k); if (p) { const need = Math.hypot(p.x - strand.cx, p.y - strand.floor) / strand.S * 1.12 + 8; let g = 14; while (strand.rope.length < need && g--) strand.feed(paint(S.yarn, j.k, 0), M().crimp); while (strand.rope.length > need + 24) strand.take(1); }
    if (l.fab.live >= j.to) finish(); }
  wakeUp();
  function finish() { if (j.type === 'knit') { l.cloth.top = G.rows; const p = pinOf(j.k); l.cloth.kick(G.cols / 2, G.rows, G.cols, 0, calm ? 0 : 90); strand.trim(S.phone ? 24 : 22); if (L.every(q => q.fab.live === q.fab.size) && strand.n < 200) { strand.n = strand.settled = strand.dirty = 0; strand.ball = []; } void p; } queue.shift(); while (queue[0]?.type === 'swap') swap(queue.shift()); if (!queue.length) { S.rate = 0; snd.done(); if (active() !== strandOn) { strand.drop(); loosen(active()); } speak(`Knitted: ${l.msg || 'a pattern without words'}`); } }
}
let share_ = 1;
function swap(j) { const l = L[1]; l.chart = j.chart; l.fab = new Fabric(G.rows, G.cols); l.cloth.top = G.rows; for (let r = 0; r < G.rows; r++) for (let c = 0; c < G.cols; c++) set(l, r, c, -9); }
function needlesDraw(dt) {
  const j = queue[0], on = !!j && j.type === 'knit' && !calm; for (const n of [$('n1'), $('n2')]) n.classList.toggle('on', on); if (!on) return; const f = L[j.k].fab, [r, c] = f.at(Math.max(0, f.live - 1)), p = at(L[j.k], r, c, .5, 1.1), N = needlesDraw; N.y = N.y === undefined ? p.y : mix(N.y, p.y, 1 - Math.exp(-14 * dt)); N.x = mix(N.x ?? p.x, p.x, 1 - Math.exp(-11 * dt)); N.t = (N.t ?? 0) + dt; const w = Math.sin(N.t * 34), flip = 1;
  $('n1').style.transform = `translate(${N.x + 26}px,${N.y - 2 + w * 3}px) rotate(${-9 + w * 5}deg)`; $('n2').style.transform = `translate(${N.x - 22 * flip}px,${N.y + 4 - w * 3}px) rotate(${188 - w * 6}deg)`;
}

// ---------- pulling ----------
let drag = null, pointer = { x: -999, y: -999, px: 0, py: 0, on: false };
function pull(dt) {
  const k = strandOn, l = L[k], n = strand.rope.length, byKey = keyPull > 0; let taut = 0; S.tug *= Math.exp(-6 * dt);
  if (queue.length) return .0;
  if (byKey || (drag && drag.kind === 'yarn')) {
    const p = pinOf(k); if (!p) return 0; const hand = byKey ? { x: clamp(p.x + 120, 0, W - 40), y: Math.min(H - S.shelf, p.y + 190) } : drag, len = byKey ? 90 + keyPull * 190 : Math.hypot(drag.x - drag.sx, drag.y - drag.sy), D = (S.phone ? .4 : .52) * Math.min(H, 760); if (byKey) { keyPull += dt; if (strand.hand < 0 || drag !== keyHand) { strand.hand = Math.min(n - 1, 8); drag = keyHand; } keyHand.x = hand.x; keyHand.y = hand.y; }
    const dist = Math.hypot(hand.x - p.x, hand.y - p.y), line = strand.hand * strand.S;
    if (len > 26 && (dist > line || drag.taut)) { drag.taut = true; // How far you reach sets the pace; keeping at it builds one. A whole layer is about sixteen seconds of leaning on it.
      const x = clamp((len - 26) / D, 0, 1); S.mom = Math.min(1, S.mom + dt * x / 9.5); const want = (5 + x ** 1.2 * (120 + 380 * S.mom ** 1.5)) * M().speed; S.rate = mix(S.rate, want, 1 - Math.exp(-dt / .28)); taut = clamp(.35 + S.rate / 60, 0, 1); strand.hand = Math.max(2, Math.min(strand.hand, Math.ceil(dist / strand.S))); }
    else S.rate *= Math.exp(-9 * dt);
    if (drag.taut && len <= 26) S.rate = 0;
    const g = grid(p); if (taut && dist > 1) { const f = Math.min(220, 60 + len) * taut * 26 * dt; l.cloth.kick(g.x, g.y, 5, (hand.x - p.x) / dist * f, (hand.y - p.y) / dist * f * .6); }
    S.coast = S.rate * M().slip;
  } else if (S.coast > 3) { S.coast *= Math.exp(-1.5 * dt); S.rate = S.coast; } else { S.rate = S.coast = 0; }
  if (!taut) S.mom = Math.max(0, S.mom - dt * .35);
  if (S.rate > .5) {
    S.pulled = true; tag.classList.add('off'); S.tug = Math.max(S.tug, clamp(S.rate / 90, .25, 1)); const clump = M().id === 'chenille' ? 3 : 1; S.rip += S.rate * dt; if (S.rip >= clump) { let q = Math.floor(S.rip); S.rip -= q; const y = S.rate < 25 ? 3 : S.rate < 90 ? 2 : 1; while (q-- > 0 && l.fab.live && strandOn === k) pop(k, y); }
    wakeUp();
  }
  return taut;
}
const keyHand = { kind: 'yarn', x: 0, y: 0, sx: 0, sy: 0 };
function letGo() { if (drag?.kind === 'yarn') { if (M().id === 'elastic' && drag.taut) { snd.boing(); const p = pinOf(strandOn); if (p) { const g = grid(p); L[strandOn].cloth.kick(g.x, g.y, 14, 0, -1500); for (const q of strand.rope) { q.px = q.x - (p.x - q.x) * .09; q.py = q.y - (p.y - q.y) * .09; } } } } drag = null; strand.hand = -1; canvas.classList.remove('held'); wakeUp(4); }

// ---------- moth, ladders, mending ----------
function biteable(p) { const [r, c] = cell(p); for (const l of L) { const k = l.fab.kind(r, c); if (k === LOOP || k === DARN || k === RUNG) return l; } return null; }
function bite(l, p, rad) { const [r, c] = cell(p), ate = l.fab.eat(r, c, rad); for (const [a, b] of ate) set(l, a, b); if (ate.length) { snd.chomp(); const g = grid(p); l.cloth.kick(g.x, g.y, 7, 0, 60, 260); } return [l, ate, c, r]; }
const wait = ms => new Promise(r => setTimeout(r, ms));
async function mothAt(p) {
  moth.classList.remove('fly'); moth.classList.add('eat'); let got; const cells = new Set(), prey = biteable(p) ?? L[active()]; for (const q of [.6, 1.2, S.phone ? 2.2 : 1.9]) { got = bite(prey, p, q); got[1].forEach(x => cells.add(x[1])); wakeUp(1); await wait(calm ? 60 : 330); }
  moth.classList.remove('eat'); const [l, , c, r] = got; for (const col of cells) { const mid = col === c; ladders.push({ l, c: col, r: r + 1, left: mid ? 99 : Math.floor(Math.random() * 4), t: .25, gap: .2 }); } home(moth); speak('A hole. The middle stitch is running.');
}
function run(dt) {
  for (const q of ladders) { q.t -= dt; while (q.t < 0 && q.left > 0) { const r = q.l.fab.nextDrop(q.c, q.r); if (r < 0) { q.left = 0; break; } q.l.fab.drop(r, q.c); set(q.l, r, q.c); q.l.cloth.kick(q.c + .5, r, 3, 0, 40, 130); snd.pop(r / G.rows, M().tick); q.left--; q.gap = Math.max(.035, q.gap * .88); q.t += q.gap; } wakeUp(.6); } ladders = ladders.filter(q => q.left > 0);
  for (const q of mends) { q.t += dt * 30; while (q.t >= 1 && q.plan.length) { q.t--; const m = q.plan.shift(), i = (m.r * G.cols + m.c) * 4; if (![RUNG, EATEN].includes(q.l.fab.kind(m.r, m.c))) continue; q.l.fab.mend(m); if (m.to === DARN) q.l.state[i + 3] = q.wool; set(q.l, m.r, m.c); snd.hook(m.to === DARN ? .6 + (m.c % 3) * .15 : m.r / G.rows); q.l.cloth.kick(m.c + .5, m.r + .5, 3, 0, -50); if (hook.auto) { const p = at(q.l, m.r, m.c); move(hook, p.x, p.y); } } wakeUp(.6); if (!q.plan.length) { q.l.patch++; if (hook.auto) home(hook); hook.auto = false; speak('Mended, and proud of it.'); } } mends = mends.filter(q => q.plan.length);
}
function mendNear(p) { const [r, c] = cell(p); for (const l of L) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const k = l.fab.kind(r + y, c + x); if (k === EATEN || k === RUNG) { if (mends.some(q => q.l === l)) return true; ladders = ladders.filter(q => q.l !== l); mends.push({ l, plan: l.fab.mendPlan(r + y, c + x), t: 0, wool: l.patch }); return true; } } return false; }

// ---------- objects you can pick up ----------
const items = []; const rotI = () => new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
function roll(m, dx, dy) { const a = Math.hypot(dx, dy); if (a < 1e-4) return; const x = -dy / a, y = dx / a, c = Math.cos(a), s = Math.sin(a), t = 1 - c, r = [t * x * x + c, t * x * y, -s * y, t * x * y, t * y * y + c, s * x, s * y, -s * x, c], o = m.slice(); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i * 3 + j] = o[0 * 3 + j] * r[i * 3] + o[1 * 3 + j] * r[i * 3 + 1] + o[2 * 3 + j] * r[i * 3 + 2]; }
YARNS.forEach((y, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'yarn'; b.innerHTML = `<span>${y.name}</span>`; b.setAttribute('aria-pressed', String(!i)); $('things').append(b); items.push({ el: b, i, x: 0, y: 0, vx: 0, vy: 0, rot: rotI(), held: false, hx: 0, hy: 0, sq: 1, sv: 0 }); });
const slots = [['slot', moth], ['slot hookslot', hook]].map(([c, el]) => { const s = document.createElement('div'); s.className = c; $('things').append(s); el.dock = s; return s; }); void slots;
function placeThings() { for (const it of items) { const b = it.el.getBoundingClientRect(); it.r = Math.min(b.width * .46, 31); it.hx = b.left + b.width / 2; it.hy = b.top + b.height - 24 - it.r; if (!it.held && !it.set) { it.x = it.hx; it.y = it.hy; it.set = true; } } for (const el of [moth, hook]) if (!el.busy) home(el, true); }
function move(el, x, y, rot = 0) { el.X = x; el.Y = y; el.style.transform = `translate(${x}px,${y}px) rotate(${rot}deg)`; }
function home(el, now) { const b = el.dock.getBoundingClientRect(), x = b.left + b.width / 2, y = el === hook ? b.top + (S.phone ? 12 : 14) : b.top + b.height * .5; if (now || calm) { move(el, x, y); el.busy = false; return; } fly(el, x, y, 620).then(() => { el.busy = false; }); }
function fly(el, x, y, ms) { if (el === moth) { moth.classList.add('fly'); snd.flutter(); } const x0 = el.X, y0 = el.Y, t0 = performance.now(), id = el.flight = {}; el.busy = true; if (calm) ms = 1; return new Promise(done => { const f = () => { if (el.flight !== id) return; const t = clamp((performance.now() - t0) / ms, 0, 1), e = t * t * (3 - 2 * t), a = el === moth ? Math.sin(t * Math.PI) : 0; move(el, mix(x0, x, e) + Math.sin(t * 19) * 26 * a, mix(y0, y, e) - a * 46 + Math.sin(t * 27) * 13 * a, Math.sin(t * 15) * 12 * a); if (t < 1) requestAnimationFrame(f); else { if (el === moth) moth.classList.remove('fly'); done(); } }; f(); }); }
/** Pointer drag that tells a click from a carry. */
function carry(el, { start, go, drop, tap }) {
  let d = null, moved = false; el.addEventListener('pointerdown', e => { if (e.button) return; snd.wake(); el.setPointerCapture(e.pointerId); d = { x: e.clientX, y: e.clientY }; moved = false; });
  el.addEventListener('pointermove', e => { if (!d) return; if (!moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return; if (!moved) { moved = true; start?.(e); } go(e); wakeUp(); });
  const up = e => { if (!d) return; d = null; if (moved) drop(e); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('click', () => { snd.wake(); if (moved) { moved = false; return; } tap(); });
}
const onFabric = e => e.clientY < G.y + 10 && e.clientY > G.y - G.rows * G.ch - 20;
for (const it of items) carry(it.el, { start: () => { it.held = true; }, go: e => { it.mx = e.clientX; it.my = e.clientY; }, drop: e => { it.held = false; if (onFabric(e)) dye(it.i, e.clientX, e.clientY); }, tap: () => { it.vy = -700; dye(it.i, it.x, G.y - 40); } });
carry(moth, { start: () => { moth.busy = true; moth.flight = null; moth.classList.add('fly'); snd.flutter(); }, go: e => move(moth, e.clientX, e.clientY - 6, clamp(e.movementX * 2, -25, 25)), drop: e => { const p = { x: e.clientX, y: e.clientY }; if (onFabric(e) && biteable(p) && !queue.length) mothAt(p); else home(moth); }, tap: () => { if (moth.busy || queue.length) return; const l = L[active()], f = l.fab; for (let i = 0; i < 60; i++) { const r = Math.floor(G.rows * (.35 + Math.random() * .4)), c = 4 + Math.floor(Math.random() * (G.cols - 8)); if (f.kind(r, c) === LOOP) { const p = at(l, r, c); fly(moth, p.x, p.y, 1000).then(() => mothAt(p)); return; } } moth.classList.add('fly'); setTimeout(() => moth.classList.remove('fly'), 400); } });
carry(hook, { start: () => { hook.busy = true; hook.flight = null; }, go: e => { move(hook, e.clientX, e.clientY, -8); mendNear({ x: e.clientX, y: e.clientY }); }, drop: e => { mendNear({ x: e.clientX, y: e.clientY }); home(hook); }, tap: () => { if (hook.busy) return; for (const l of [L[active()], L[1]]) { const d = l.fab.firstDamage(); if (d) { hook.auto = true; hook.busy = true; const p = at(l, ...d); fly(hook, p.x, p.y, 420).then(() => { if (!mendNear(p)) { hook.auto = false; home(hook); } }); return; } } hook.classList.remove('shrug'); void hook.offsetWidth; hook.classList.add('shrug'); speak('Nothing to mend. Try the moth.'); } });
function theme() { const y = YARNS[S.next], root = document.documentElement.style; root.setProperty('--wall', y.wall); items.forEach(it => it.el.setAttribute('aria-pressed', String(it.i === S.next))); }
function dye(i, x, y) { if (i === S.yarn && i === S.next) { const g = grid({ x, y }); L[active()].cloth.kick(g.x, g.y, 14, 0, 0, 500); snd.thud(); wakeUp(); return; } S.yarn = S.next; S.next = i; S.wave = [x, y, 1]; theme(); snd.thud(YARNS[i].r * 3.6); speak(`${YARNS[i].name}.`); wakeUp(2); }
function wave(dt) {
  if (S.wave[2] <= 0) return; const w = S.wave; w[2] += dt * (900 + w[2] * 2.2); const g = grid({ x: w[0], y: w[1] }); if (!calm) for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, x = g.x + Math.cos(a) * w[2] / G.cw, y = g.y + Math.sin(a) * w[2] / G.ch; if (x > 0 && x < G.cols && y > 0 && y < G.rows) for (const l of L) if (l.fab.live) l.cloth.kick(x, y, 5, Math.cos(a) * 1900 * dt, -Math.sin(a) * 1900 * dt); }
  wakeUp(); if (w[2] > Math.hypot(W, H) * 1.1) { S.yarn = S.next; w[2] = 0; const re = c => c < 0 ? c : S.yarn * 16 + c % 16; for (let k = 0; k < strand.n; k++) strand.code[k] = re(strand.code[k]); strand.dirty = 0; strand.ball = strand.ball.map(re); for (const p of strand.rope) p.code = re(p.code); }
}

// ---------- pointer on the knitting ----------
const near = (x, y, rad) => { let b = -1, d = rad; strand.rope.forEach((p, i) => { const q = Math.hypot(p.x - x, p.y - y); if (q < d) { d = q; b = i; } }); if (!S.pulled && strand.rope.length) { const p = strand.rope[0]; if (Math.hypot(p.x - x, p.y + 24 - y) < 52) b = b < 0 ? 0 : b; } return b; };
const onHeap = (x, y) => { if (!strand.n) return false; const { w, h } = strand.heapAt(strand.n); return Math.abs(x - strand.cx) < w && y > strand.floor - h * (1 - ((x - strand.cx) / w) ** 2) - 14; };
let finger = null; // one hand at a time
canvas.addEventListener('pointerdown', e => {
  if (e.button || finger !== null) return; finger = e.pointerId; snd.wake(); document.activeElement?.blur?.(); $('note').hidden = true; canvas.setPointerCapture(e.pointerId); const x = e.clientX, y = e.clientY, i = queue.length ? -1 : near(x, y, e.pointerType === 'touch' ? 44 : 30); wakeUp();
  if (i >= 0) { drag = { kind: 'yarn', x, y, sx: x, sy: y, taut: false }; strand.hand = strand.rope.length - 1 - i; canvas.classList.add('held'); return; }
  const [r, c] = cell({ x, y }), k = L[0].fab.kind(r, c) && !S.lift ? 0 : L[1].fab.kind(r, c) ? 1 : -1; if (onHeap(x, y)) { S.winding = true; snd.boing(); return; }
  if (k >= 0) { const g = grid({ x, y }); drag = { kind: 'cloth', k, g, sx: x, sy: y, x, y, push: 0, moved: false }; canvas.classList.add('held'); snd.pop(.1, .4, .7); }
});
canvas.addEventListener('pointermove', e => {
  if (finger !== null && e.pointerId !== finger) return;
  const x = e.clientX, y = e.clientY; pointer.px = pointer.x; pointer.py = pointer.y; pointer.x = x; pointer.y = y; R.glint = [x - W / 2, y - H / 2];
  if (drag && drag !== keyHand) { drag.x = x; drag.y = y; if (drag.kind === 'cloth' && Math.hypot(x - drag.sx, y - drag.sy) > 9) drag.moved = true; wakeUp(); return; }
  canvas.classList.toggle('near', !queue.length && (near(x, y, 26) >= 0 || onHeap(x, y))); if (e.pointerType === 'touch' || pointer.px < -900 || calm) return;
  const g = grid({ x, y }), vx = clamp(x - pointer.px, -30, 30), vy = clamp(y - pointer.py, -30, 30), l = L[active()]; if (g.x > 0 && g.x < G.cols && g.y > 0 && g.y < l.cloth.top) { l.cloth.kick(g.x, g.y, 3.5, vx * 9, vy * 9); wakeUp(.8); } if (S.yarn === 4) wakeUp(.3);
});
const lift = e => { if (e && e.pointerId !== finger) return; finger = null; if (drag?.kind === 'yarn') return letGo(); if (drag?.kind === 'cloth') { snd.thud(1.4); if (M().id === 'elastic') snd.boing(); } drag = null; canvas.classList.remove('held'); wakeUp(4); }; canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
document.addEventListener('visibilitychange', () => { snd.hush(document.hidden); if (document.hidden) { lift(); keyOff(); } });
endBtn.addEventListener('keydown', e => { if (['Enter', ' ', 'ArrowDown'].includes(e.key)) { e.preventDefault(); snd.wake(); if (!e.repeat && !queue.length) keyPull = .001; } if (e.key === 'ArrowUp') { e.preventDefault(); snd.wake(); const l = L[strandOn]; if (!queue.length && l.fab.live < l.fab.size) { queue.push({ type: 'knit', k: strandOn, to: l.fab.size }); wakeUp(); } } });
const keyOff = () => { if (keyPull) { keyPull = 0; letGo(); } }; endBtn.addEventListener('keyup', keyOff); endBtn.addEventListener('blur', keyOff);

// ---------- the label ----------
const pen = document.createElement('canvas').getContext('2d');
/** A blinking stitch after the words, until somebody has written some. */
function caret() { const c = getComputedStyle(say); pen.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; $('caret').hidden = S.typed || S.side === 1; $('caret').style.left = `${say.offsetLeft + 5 + Math.min(say.clientWidth - 10, pen.measureText(say.value.toUpperCase()).width)}px`; }
const TORN = /KNIT-?[0-9A-Z]{4}-?[0-9A-Z]{4}/i; // looks like a pattern code, whether or not it still is one
function torn() { $('note').hidden = false; $('code').value = say.value.trim(); $('note').firstElementChild.textContent = 'This pattern has a dropped stitch. Copy the whole code again.'; }
function showSide() { const u = S.side; label.classList.toggle('under', !!u); $('sayname').textContent = u ? 'Underneath' : S.typed ? 'On top' : 'On top. Write your own.'; if (document.activeElement !== say) say.value = u && S.sealed ? '' : L[u].msg; say.placeholder = u && S.sealed ? 'Not telling. Pull.' : u ? 'a secret' : 'say something'; caret(); $('flip').setAttribute('aria-pressed', String(!!u)); $('flip').setAttribute('aria-label', u ? 'Turn the label back to the top layer' : 'Turn the label over and write underneath'); }
$('flip').addEventListener('click', () => { snd.wake(); snd.needles(); label.classList.add('turn'); setTimeout(() => { S.side ^= 1; showSide(); label.classList.remove('turn'); wakeUp(2); }, calm ? 0 : 160); });
let typing; const apply = now => { clearTimeout(typing); const d = decode(say.value); if (d) { load(d); return; } if (TORN.test(say.value)) { typing = setTimeout(torn, now ? 0 : 900); return; } typing = setTimeout(() => { const t = clean(say.value).trim(); if (S.side) S.sealed = false; if (t !== L[S.side].msg || L[S.side].fab.live < L[S.side].fab.size) knit(S.side, t); }, now ? 0 : 520); };
say.addEventListener('input', () => { S.typed = true; $('note').hidden = true; $('sayname').textContent = S.side ? 'Underneath' : 'On top'; caret(); snd.wake(); snd.needles(Math.random()); apply(); }); label.addEventListener('submit', e => { e.preventDefault(); apply(true); say.blur(); }); say.addEventListener('focus', () => { $('note').hidden = true; if (!S.typed) setTimeout(() => say.select()); }); say.addEventListener('blur', () => { if (!decode(say.value)) say.value = TORN.test(say.value) ? L[S.side].msg : S.side && S.sealed ? '' : clean(say.value).trim(); });
function load(d) { const y = d.yarn < YARNS.length ? d.yarn : 0; S.side = 0; S.sealed = true; S.pulled = false; if (y !== S.next) dye(y, W / 2, H / 2); L[1].msg = d.under; const c = chart(d.under, G.cols, G.rows); knit(0, d.front); // what is underneath stays a plain pattern until there is something on top to hide it
  queue = [{ type: 'swap', k: 1, chart: chart('', G.cols, G.rows) }, ...queue.filter(q => q.k === 0), { type: 'swap', k: 1, chart: c }]; say.value = d.front; showSide(); say.blur(); speak('Pattern loaded. Pull the loose end when it is done.'); }
document.addEventListener('paste', e => { const t = e.clipboardData?.getData('text'), d = t && decode(t); if (d) { e.preventDefault(); snd.wake(); load(d); } });
$('copy').addEventListener('click', async () => { snd.wake(); const c = encode({ front: L[0].msg, under: L[1].msg, yarn: S.next }), box = $('code'), lab = $('note').firstElementChild; $('note').hidden = false; box.value = c; let ok = false; try { await navigator.clipboard.writeText(c); ok = true; } catch { box.focus(); box.select(); try { ok = document.execCommand('copy'); } catch { /* selected is the best we can do */ } } lab.textContent = ok ? 'Pattern copied. Pasting it into a label knits both layers.' : 'Copy this. Pasting it into a label knits both layers.'; snd.needles(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('note').hidden = true; });
$('again').addEventListener('click', e => { snd.wake(); load({ front: L[0].msg, under: L[1].msg, yarn: S.next }); if (!e.detail) endBtn.focus(); });
// typing with nothing focused goes on the label
document.addEventListener('keydown', e => { if (e.key.length !== 1 || e.key === ' ' || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || document.activeElement?.tagName === 'INPUT') return; say.focus(); say.select(); });
$('mute').addEventListener('click', () => { snd.wake(); snd.mute(!snd.muted); $('mute').setAttribute('aria-pressed', String(snd.muted)); });

// ---------- every frame ----------
function step(dt) {
  S.time += dt; const m = M(); if (queue[0]?.type === 'swap') swap(queue.shift());
  const lifted = (S.side === 1 && !S.sealed && L[0].fab.live) || (queue[0]?.k === 1 && queue[0].type !== 'swap' && L[0].fab.live) ? 1 : 0; S.liftV += ((lifted - S.lift) * 130 - S.liftV * 20) * dt; S.lift += S.liftV * dt; if (Math.abs(lifted - S.lift) + Math.abs(S.liftV) < .0005) S.lift = lifted; else wakeUp(.2);
  work(dt); const taut = pull(dt); run(dt); wave(dt); snd.friction(clamp(S.rate / 320, 0, 1) * (queue.length ? .4 : 1), M().tick);
  for (const l of L) { const mine = drag?.kind === 'cloth' && drag.k === l.k; let gr = null, po = null; if (mine) { if (drag.moved) gr = { x: drag.g.x, y: drag.g.y, dx: (drag.x - drag.sx) * .92, dy: (drag.y - drag.sy) * .92, rad: S.phone ? 7 : 5 }; drag.push += ((drag.moved ? 0 : 1) - drag.push) * Math.min(1, dt * 9); po = { ...drag.g, push: drag.push * G.cw * (S.phone ? 3.6 : 2.3), rad: S.phone ? 4.6 : 3.4 }; wakeUp(); } const h = dt / 4; for (let i = 0; i < 4; i++) l.cloth.step(Math.min(h, 1 / 110), m, gr, po); if (!l.cloth.asleep) wakeUp(.1); }
  if (!S.pulled && !calm && strand.rope.length && !queue.length && !drag) { S.hint = (S.hint ?? 1.2) - dt; if (S.hint < 0) { S.hint = 3.4; const p = strand.rope[0]; p.px += 7; p.py += 13; wakeUp(3); } }
  const pin = strand.rope.length ? pinOf(strandOn) : null, hand = drag?.kind === 'yarn' ? { x: drag.x, y: drag.y } : null, reach = p => Math.hypot(p.x - strand.cx, p.y - strand.floor) / strand.S * 1.08 + 12, free = hand ? clamp(reach(hand), 16, 200) : queue.length && queue[0].type === 'knit' ? 400 : S.pulled && pin ? clamp(reach(pin), 24, 240) : 60;
  if (pin && S.pulled && !queue.length && strand.n && strand.code[strand.n - 1] >= 0 && !hand) { let g = 4; while (strand.rope.length < free - 6 && g--) strand.feed(paint(S.yarn, strandOn, 0), M().crimp); }
  if (strand.rope.length) { const n = 3; for (let i = 0; i < n; i++) strand.step(Math.min(dt / n, 1 / 90), m, { pin, hand, taut, time: S.time, free }); } if (strand.settle(dt)) wakeUp(.2);
  if (S.winding) { const go = strand.wind(Math.ceil(strand.n * dt * 1.5) + 12); S.spin = (S.spin ?? 0) + 14 * dt; if (Math.random() < .5) snd.pop((S.spin * .7) % 1, .6, .5); wakeUp(); if (!go) S.winding = false; }
  for (const it of items) { const tx = it.held ? it.mx : it.hx, ty = it.held ? it.my : it.hy, k = it.held ? 420 : 170, ox = it.x, oy = it.y; it.vx += ((tx - it.x) * k - it.vx * (it.held ? 32 : 17)) * dt; it.vy += ((ty - it.y) * k - it.vy * (it.held ? 32 : 17)) * dt; it.x += it.vx * dt; it.y += it.vy * dt; roll(it.rot, (it.x - ox) / it.r, (it.y - oy) / it.r); if (Math.abs(it.vx) + Math.abs(it.vy) > 2) wakeUp(.2); }
}
const ballRot = rotI(); let wound = 0;
function draw() {
  for (const l of L) { R.upload(l.k, !l.cloth.asleep || l.dirty || l.moved ? l.cloth.d : null, l.dirty ? l.state : null); l.moved = !l.cloth.asleep; l.dirty = false; }
  R.begin(S.time); const pr = queue.length || !L[strandOn].fab.live ? 1 : 1 - clamp(S.rip, 0, 1), f = L[strandOn].fab, [r, c] = f.live ? f.at(f.live - 1) : [0, 0], base = { yarn: [S.yarn, S.next], wave: S.wave, tug: S.tug };
  const front = L[0].fab.live > 0, flat = L[0].cloth.asleep && S.lift === 0; if (!front || L[0].fab.live < L[0].fab.size || !flat || L[0].patch || L[0].fab.firstDamage()) R.fabric(1, { ...base, lift: [0, 0], pop: strandOn === 1 ? [c, r, pr] : [0, 0, 1], hide: front && S.lift === 0 && !(drag?.kind === 'cloth') && L[0].cloth.energy < 9e3, cast: front, shift: [0, -liftPx() / G.ch] });
  if (front) R.fabric(0, { ...base, lift: [0, liftPx()], pop: strandOn === 0 ? [c, r, pr] : [0, 0, 1], hide: false, cast: false, shift: [0, 0] });
  if (strand.ball.length) { const n = strand.ball.length, k = Math.min(70, 14 + Math.sqrt(n) * .95) * (S.phone ? .7 : 1); if (n !== wound) { roll(ballRot, .2, .06); wound = n; } const cc = strand.ball.at(-1), b = cc < 0 ? S.yarn * 16 : cc - cc % 8; R.drawBall({ x: strand.cx, y: strand.floor - k * .86, r: k, rot: ballRot, seed: 2.2, mat: Math.floor(b / 16), cols: [b, b, b + 1, b + 2] }); }
  R.strand(strand);
  for (const it of items) { const b = it.i * 16; R.drawBall({ x: it.x, y: it.y, r: it.r * (it.i === S.next && !it.held ? .8 : 1), rot: it.rot, seed: it.i * 1.7 + .4, mat: it.i, cols: [b, b, b + 1, b] }); }
  const e = strand.rope[0]; endBtn.style.opacity = e ? '' : 0; if (e) { const q = strand.rope[Math.min(2, strand.rope.length - 1)]; const a = clamp(Math.atan2(e.y - q.y, e.x - q.x) * 57.3, e.x > W - 84 ? 76 : 14, 98); endBtn.style.transform = `translate(${clamp(e.x, 10, W - (S.pulled ? 10 : 22))}px,${clamp(e.y, 10, H - 10)}px)`; tag.style.transform = `rotate(${a}deg)`; }
}
let last = 0, slow = 0, frames = 0; const manual = Q.has('manual');
function frame(t) { requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000 || .016); const real = t - last; last = t; if (document.hidden || manual) return; if (S.time > awake && S.pulled) { S.time += dt; return; }
  step(dt); needlesDraw(dt); draw(); frames++; if (real < 200) slow = slow * .95 + (real > 25 ? 1 : 0) * .05; if (slow > .75 && share > .5 && frames > 50 && !Q.has('sharp')) { share *= .8; slow = 0; frames = 0; dpr = Math.min(devicePixelRatio || 1, S.phone ? 2.5 : 2) * share; R.resize(W, H, dpr, G); wakeUp(); } }
function start(s) {
  Object.assign(S, { yarn: s.yarn ?? 0, next: s.yarn ?? 0, sealed: s.sealed ?? true, pulled: s.pulled ?? false }); build(s); if (S.pulled) tag.classList.add('off'); theme(); showSide(); awake = 5; let was = [W, H]; new ResizeObserver(() => { const w = innerWidth, h = innerHeight; if (w === was[0] && (h === was[1] || (document.activeElement === say && w < 900))) return; was = [w, h]; build(); }).observe(document.querySelector('main'));
  document.fonts?.ready.then(() => { placeThings(); caret(); wakeUp(); }); requestAnimationFrame(frame);
}
/** For the dev scripts: ?manual stops the clock and this advances it. */
window.unravel = { S, get L() { return L; }, get G() { return G; }, get strand() { return strand; }, get queue() { return queue; }, dye, load, run(sec) { const t0 = performance.now(); let n = 0; for (let t = 0; t < sec; t += 1 / 60) { step(1 / 60); needlesDraw(1 / 60); n++; } const t1 = performance.now(); draw(); return { ms: (t1 - t0) / n }; } };
window.claude?.hot?.snapshot?.(() => ({ front: L[0].msg, under: L[1].msg, yarn: S.next, sealed: S.sealed, pulled: S.pulled, live: L.map(l => l.fab.live / l.fab.size) }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
