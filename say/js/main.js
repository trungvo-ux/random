import { makeWorld } from './world.js';
import { furnish } from './place.js';
import { sceneText } from './parse.js';
import { makeDraw } from './draw.js';
import { setLine } from './type.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id), canvas = $('page'), ctx = canvas.getContext('2d'), say = $('say'), told = $('told'), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
let W, D = makeDraw(ctx), vw = 0, vh = 0, muted = false, ages = [], shown = '', idle = 0, tip = 0, sel = -1, nth = 0, spoken = false;
const hovers = matchMedia('(hover: hover)');
const TIPS = ['ice on fire', 'sleepy cat', 'very heavy balloon', 'magnet', 'two shy eggs', 'rope', 'not heavy', 'domino', 'water', 'your own name', 'undo', 'stop', 'tiny elephant', 'popcorn', 'gravity', 'wind'];

function size() {
  const r = Math.min(2.5, devicePixelRatio || 1), v = window.visualViewport; vw = innerWidth; vh = Math.round(Math.min(innerHeight, v ? v.height : innerHeight));
  canvas.width = Math.round(vw * r); canvas.height = Math.round(innerHeight * r); ctx.setTransform(r, 0, 0, r, 0, 0);
  const band = parseFloat(getComputedStyle(root).getPropertyValue('--band')) || 96; $('ground').style.bottom = innerHeight - vh + 'px';
  if (W) { W.baseEm = em(); room(band); W.resize(vw, vh - band); } return band;
}
const room = band => { W.sink = Math.max(6, band - 52); W.pad = vw < 640 ? 7 : 12; W.room = vw < 640 ? .19 : .24; W.ceil = vw < 640 ? 66 : 58; }; // the floor may sag, but not onto the buttons
const em = () => Math.max(68, Math.min(156, vw * .066 + vh * .058));
const lineY = () => Math.max(vh * .27, Math.min(170, vh * .4));

function paint(name, x, y, now) { if (!name || !D.setPal(name, x, y, now)) return; const p = D.pal; for (const k of ['bg', 'ink', 'acc', 'floor']) root.style.setProperty('--' + k, p[k]); }
function tell(t) { told.textContent = t; }

function arrive(w) { const s = w.spec; if (!s.col && !w.hex && !s.adj.length) w.col = nth++ % 3 === 2 ? 'acc' : 'ink'; if (s.voice && s.voice !== 'none') W.sound(s.voice, { x: w.x, p: w.pitch || 1, v: .9, vow: s.fall?.vowels }); }
function utter(text, quiet) {
  const y = lineY(), made = W.say(text, vw / 2, y - 20); if (!made.length) return made; const w = made.at(-1); for (const q of made) { q.vowels = q.spec.fall?.vowels; if (!quiet) arrive(q); }
  if (!quiet) { const p = made.map(q => q.spec.pal).filter(Boolean).at(-1); paint(p, w.x, y); const seen = new Set(), l = []; for (const q of made) if (!seen.has(q.spec.src)) { seen.add(q.spec.src); l.push(q.spec.say); } tell(l.slice(0, 3).join(' ')); idle = 0; spoken = true; while (W.words.filter(q => q.key !== 'broom').length > (vw < 640 ? 18 : 30)) { const o = W.words[0]; o.why = 'crowd'; W.puff('dust', o.x, o.y, 8, { r: 40 }); W.remove(o); } } return made;
}

function still() { // the opening: EGG balanced on HEAVY, BALLOON tied to it, CAT thinking about it
  const small = vw < 640, put = (t, x, y) => { const w = W.say(t, vw / 2, 100)[0]; for (const b of w.bodies) { b.x += x - w.x; b.y += y - w.y; b.vx = b.vy = 0; } W.refresh(w); return w; };
  const hv = put('heavy', vw / 2, W.h), egg = put('egg', vw / 2, 0), cat = put('cat', vw / 2, 0), bal = put('balloon', vw / 2, 0);
  hv.grow = hv.gz = Math.min(1.5, vw * .94 / hv.wid); if (small) for (const w of [egg, cat, bal]) w.grow = w.gz = w === bal ? .8 : .66; W.settle(); hv.grow = hv.gz *= Math.min(1, vw * (small ? .8 : .94) / hv.wid); W.refresh(hv); hv.col = bal.col = 'ink'; egg.col = cat.col = 'acc';
  const place = (w, x, y) => { for (const b of w.bodies) { b.x += x - w.x; b.y += y - w.y; b.vx = b.vy = 0; } W.refresh(w); };
  const mid = vw * (small ? .5 : .44); W.dent(mid, 26, hv.wid * .5); place(hv, mid, W.floorAt(mid) - hv.hgt / 2 - 1);
  const ex = Math.min(vw - egg.wid / 2 - 14, hv.bb.x1 - egg.wid * (small ? .44 : .34)); place(egg, ex, hv.bb.y0 - egg.hgt / 2 - 1); place(cat, Math.max(cat.wid / 2 + 4, egg.bb.x0 - cat.wid / 2 - (small ? 16 : 34)), hv.bb.y0 - cat.hgt / 2 - 1); Object.assign(cat.s, { side: 1, st: 'think', n: -5 }); cat.look = 'you';
  place(bal, Math.min(vw - bal.wid / 2 - 16, egg.x + (small ? 0 : bal.wid * .3)), egg.bb.y0 - bal.hgt * .5 - (small ? 50 : 50));
  W.tie(egg.letters[1], bal.letters[small ? 4 : 3], { au: [0, -385], bu: [0, 385], len: small ? 84 : 92, draw: 'rope', comp: 2e-8 }); W.events.length = 0;
}

/* ---------- typing ---------- */
function onType() {
  const t = say.value; if (/[\n]/.test(t)) return submit(); if (t.length > shown.length) W && sound.play('type', { v: .5, p: 1 + (t.length % 5) * .06, x: vw / 2, w: vw }); const a = []; for (let i = 0; i < t.length; i++) a[i] = i < shown.length && t[i] === shown[i] ? ages[i] ?? 1 : 0; ages = a; shown = t; idle = 0; $('put').hidden = true; if (t) { sel = -1; D.sel = null; }
}
function submit(e) {
  e?.preventDefault(); sound.wake(); const t = say.value.trim(); if (t) { utter(t); say.value = ''; onType(); } else if (D.sel && !D.sel.dead) W.tap(D.sel, null);
}
say.addEventListener('input', onType); $('form').addEventListener('submit', submit);
say.addEventListener('paste', e => { const t = e.clipboardData?.getData('text') || ''; if (/[\n,]/.test(t)) { e.preventDefault(); sound.wake(); utter(t); say.value = ''; onType(); } });
say.addEventListener('keydown', e => {
  sound.wake(); if (say.value) { if (e.key === 'Escape') { say.value = ''; onType(); } return; } const n = W.words.length; if (!n) return;
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); sel = ((D.sel ? W.words.indexOf(D.sel) : e.key === 'ArrowDown' ? -1 : 0) + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; D.sel = W.words[sel]; tell(D.sel.spec.say); }
  else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && D.sel) { e.preventDefault(); W.kick(D.sel, (e.key === 'ArrowLeft' ? -1 : 1) * 700, -650, e.key === 'ArrowLeft' ? -1 : 1); W.sound('whoosh', { x: D.sel.x, v: .5 }); }
  else if ((e.key === 'Backspace' || e.key === 'Delete') && D.sel) { e.preventDefault(); const w = D.sel; w.why = 'rubbed out'; W.puff('dust', w.x, w.y, 8, { r: 40 }); W.remove(w); W.sound('pop', { x: w.x, v: .5 }); D.sel = W.words[Math.min(sel, W.words.length - 1)] || null; tell(D.sel ? D.sel.spec.say : 'Rubbed out.'); }
  else if (e.key === 'Escape') D.sel = null;
});
addEventListener('keydown', e => { if (e.target === say || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key.length === 1 && e.key !== ' ') say.focus(); });

/* ---------- hands ---------- */
const spot = e => [e.clientX, e.clientY]; let shakes = [];
canvas.addEventListener('pointerdown', e => { sound.wake(); const [x, y] = spot(e); W.pointer.x = x; W.pointer.y = y; W.pointer.on = true; try { canvas.setPointerCapture(e.pointerId); } catch {} const l = W.grab(e.pointerId, x, y, e.pointerType === 'touch' ? 22 : 10); D.sel = null; if (l) { canvas.classList.add('held'); idle = 0; e.preventDefault(); } shakes = []; });
canvas.addEventListener('pointermove', e => { const [x, y] = spot(e); W.pointer.speed = Math.hypot(x - W.pointer.x, y - W.pointer.y) * 60; W.pointer.x = x; W.pointer.y = y; W.pointer.on = true; const d = W.drags.get(e.pointerId); if (d) { W.move(e.pointerId, x, y); const s = Math.sign(e.movementX); if (s && s !== shakes.at(-1)?.s && Math.abs(e.movementX) > 5) { shakes.push({ s, t: W.t }); shakes = shakes.filter(q => W.t - q.t < 1.1); if (shakes.length > 6) { shakes = []; shaken(d.l.word); } } } else if (e.pointerType === 'mouse') canvas.classList.toggle('none', !W.at(x, y, 6)); });
function shaken(w) { for (const l of w.letters) { l.wet *= .2; l.fire = 0; } W.puff('drop', w.x, w.y, 6, { sp: 300, word: w }); W.squash(w, 8); W.joints = W.joints.filter(j => j.kind !== 'glue' || (j.a.word !== w && j.b.word !== w)); if (w.s.zz) w.s.awake = 3; if (w.key === 'egg') W.tap(w, null); else if (w.mode === 'rigid' && !w.p.alive && w.p.dens < 3 && w.letters.length > 2 && !w.p.mag) { const l = w.mains.filter(q => !q.gone).at(-1), b = l && W.drop(l); if (b) { b.vx = W.rand(-300, 300); b.vy = -500; W.sound('snap', { x: l.x }); w.s.dropped = w.t; } } else W.sound('wobble', { x: w.x }); }
const up = e => { canvas.classList.remove('held'); if (W.drags.has(e.pointerId)) W.release(e.pointerId); else if (e.type === 'pointerup') say.focus({ preventScroll: true }); if (e.pointerType === 'touch') W.pointer.on = false; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', e => { if (!W.drags.size) W.pointer.on = false; });

$('mute').onclick = () => { muted = !muted; sound.wake(); sound.mute(muted); $('mute').textContent = muted ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', muted); };
$('sweep').onclick = () => { sound.wake(); if (!W.words.some(w => w.key === 'broom')) utter('broom'); };
$('copy').onclick = async () => { sound.wake(); const t = sceneText(W.words); if (!t) return tell('Nothing to copy. Say something first.'); let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch {} a.remove(); } W.sound('snick', { x: 60 }); tell(ok ? `Copied: ${t}. Paste it here and it all comes back.` : t); };

/* ---------- the loop ---------- */
let last = 0, acc = 0, blink = 0;
function flush() { for (const e of W.events) if (e.kind === 'sound') sound.play(e.name, { ...e, w: vw, vowels: e.vow || nearVowels(e) }); W.events.length = 0; }
const nearVowels = e => e.name === 'voice' ? W.words.find(w => w.vowels && Math.abs(w.x - e.x) < 3)?.vowels : undefined;
function line(dt) {
  const t = say.value; const lay = setLine(t.toUpperCase()), raw = Math.min(W.baseEm * W.zoom, vw * .88 / Math.max(1, lay.width) * 1000); const y = lineY(); ages = ages.map(a => a + dt); const li = []; [...t].forEach((c, i) => { if (c !== ' ') li.push(ages[i]); });
  blink += dt; const caret = document.activeElement !== say ? blink % 1.1 < .55 : (idle < .5 || blink % 1.06 < .6); const p = $('put'); p.hidden = !(t.trim() && (idle > 1.4 || !hovers.matches)); if (!p.hidden) p.style.top = y + 26 + 'px'; say.style.top = y - 60 + 'px';
  return { lay, em: raw, x: vw / 2 - lay.width * raw / 2000, y, age: li, caret, caretX: lay.width, ghost: !spoken && !t ? (document.activeElement === say ? 'TYPE A WORD' : hovers.matches ? 'TYPE A WORD' : 'TAP AND TYPE') : '' };
}
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; acc += dt; idle += dt; let n = 0; while (acc >= 1 / 60 - .001 && n++ < 3) { W.tick(); acc -= 1 / 60; } if (n > 3) acc = 0; W.pointer.speed *= .85; flush(); if (D.sel?.dead) D.sel = null;
  for (const w of W.words) if (w.s.dropped && w.t - w.s.dropped > 3 && !W.held(w).length) { if (w.mode !== 'loose') W.split(w, 'loose'); if (W.gather(w, 10) < 8) { W.join(w); w.s.dropped = 0; W.sound('snick', { x: w.x }); } }
  if (idle > 11 && !say.value) { idle = 0; tell(`Try ${TIPS[tip++ % TIPS.length]}.`); }
  D.frame(W, vw, innerHeight, dt, line(dt)); requestAnimationFrame(frame);
}
function start(saved = {}) {
  const band = size(); W = furnish(makeWorld(vw, vh - band, saved.seed || 7)); W.baseEm = em(); room(band); W.reduced = calm.matches; calm.addEventListener?.('change', () => { W.reduced = calm.matches; }); W.fresh = w => { arrive(w); };
  if (saved.words) utter(saved.words, true); else still(); if (saved.muted) $('mute').click();
  if (matchMedia('(hover: hover)').matches) say.focus({ preventScroll: true }); addEventListener('resize', size); window.visualViewport?.addEventListener('resize', size); window.swym = { W, D, utter }; requestAnimationFrame(t => { last = t; frame(t); });
}
window.claude?.hot?.snapshot?.(() => ({ words: sceneText(W.words), muted }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
