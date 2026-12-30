import { paint } from './painter.js';
import { CW, CH, SIDE_CAPACITY, WARN, sheet, addOver, swab, soil, dust, gel, tick, scalpel, retouch, testWindow } from './chem.js';
import { mask, track, totals } from './regions.js';
import { CANVASES, COMMON, advance, label } from './story.js';
import { pack, unpack } from './save.js';
import { Renderer } from './render.js';
import { Sound } from './sound.js';
import { TOOLS, held, cotton, stain } from './kit.js';
import * as goose from './goose.js'; import * as lemons from './lemons.js';

const $ = s => document.querySelector(s), body = document.documentElement, ART = { goose, lemons }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const store = { get(k) { try { return JSON.parse(localStorage.getItem('pentimento.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('pentimento.' + k, JSON.stringify(v)); } catch { /* private window: the picture forgets */ } } };
const snd = new Sound(), cv = $('#paint'), ov = $('#over'), ox = ov.getContext('2d'), stage = $('#stage'), hand = $('#hand');
const newSide = () => ({ load: 0, dirt: 0, varnish: 0, paint: 0, tint: [120, 120, 120] });
let R, S, id = 'goose', meta, masks, overCells, thumbs, pigs, tool = 'swab', pig = 0, sides = [0, 0, 0, 0].map(newSide), face = 0, roll = 0;
let dirty = true, sheetDirty = true, changed = false, uv = 0, lamp = [.2, -.1, .85], lampTo = [...lamp], pw = 500, box, hung = false, busy = false, seenEnds = {};
const cur = { x: .5, y: .5, on: false, down: false, press: 0, tilt: 0, vx: 0, lx: .5, ly: .5, touch: false, key: false }, keys = new Set(), bits = [];
let speed = 0, warnAt = 0, note = '', noteAt = 0, dusting = 0, wrong = 0, eager = 1, ghost = 0;

const rubbed = () => { if (!ghost) return; ghost = 0; note = ''; handUI(); };
const small = c => { const x = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); x.canvas.width = 100; x.canvas.height = 120; x.drawImage(c, 0, 0, 100, 120); return x.getImageData(0, 0, 100, 120).data; };
const pick = (d, u, v) => { const i = (clamp(v * 120 | 0, 0, 119) * 100 + clamp(u * 100 | 0, 0, 99)) * 4; return [d[i], d[i + 1], d[i + 2]]; };
const breathe = () => new Promise(r => setTimeout(r, 16));

async function open(which) {
  busy = true; body.classList.remove('ready'); $('#wait b').textContent = which === 'goose' ? 'Fetching it from the van' : 'Signing for the fruit'; await breathe(); await breathe();
  id = which; const A = ART[id], set = {}, th = {};
  for (const [k, f] of [['lower', () => A.lower()], ['upper', () => A.upper()], ['over', () => A.upper(true)]]) { const g = f(); th[k] = small(g.c); set[k] = paint(R.gl, g); await breathe(); }
  thumbs = th; R.load(set, A.OVER); pigs = CANVASES[id].pigments.map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
  const s = store.get(id); fresh(); if (s?.sheet && unpack(s.sheet, S)) { meta = { ...meta, ...s.meta, flags: { ...s.meta?.flags } }; if (!Array.isArray(meta.log)) meta.log = []; }
  $('#lot').textContent = CANVASES[id].lot; $('#swap').textContent = 'The other canvas'; lines(true); look(); sheetDirty = dirty = true; busy = false; if (!meta.log.includes('v1')) ghost = .01; draw(); body.classList.add('ready'); store.set('last', id);
}
function fresh() { S = testWindow(addOver(sheet(), ART[id].OVER), CANVASES[id].peek); overCells = S.over.reduce((a, b) => a + b, 0); masks = {}; for (const [k, [x, y, rx, ry]] of Object.entries(CANVASES[id].regions)) masks[k] = mask(S, { x, y, rx, ry }); meta = { log: [], flags: {}, uv: false, fills: 0, wrongs: 0 }; sides = sides.map(newSide); face = 0; }
function save() { store.set(id, { sheet: pack(S), meta }); changed = false; }

// The log. It only knows what has come off.
let known = {};
function look() {
  const t = totals(S, overCells), r = track(S, masks); known = { t, r }; eager = 1 + 1.3 * clamp(1 - (t.cleaned - .012) / .07, 0, 1); nudge();
  for (const e of advance(id, { t, r, log: meta.log, uv: meta.uv, flags: meta.flags, dusting })) { meta.log.push(e.k); known.said = e; queue.push(e); }
}
// The tray points at the next useful thing, once, and stops when you have tried it.
function nudge() { const n = known.t.cleaned > .3 && !meta.uv ? 'uv' : meta.log.includes('next') && known.t.lower < .0004 && !meta.flags.gelled ? 'gel' : ''; for (const b of $('#tools').children) b.classList.toggle('hey', b.dataset.id === n); }
const queue = []; let qAt = 0;
function lines(all) { const ol = $('#lines'); if (all) { ol.replaceChildren(); queue.length = 0; for (const l of written()) ol.append(li(l)); ol.scrollTop = 1e6; } }
const written = () => { const m = new Map([...CANVASES[id].log, ...COMMON].map(l => [l[0], l[2]])); return meta.log.filter(k => m.has(k)).map(k => m.get(k)); };
const li = (t, n) => { const e = document.createElement('li'); e.textContent = t; if (n) e.className = 'new'; return e; };
function speak(now) { if (!queue.length || now < qAt) return; const e = queue.shift(), ol = $('#lines'); ol.append(li(e.line, true)); ol.scrollTo({ top: 1e6, behavior: calm ? 'auto' : 'smooth' }); snd.paper(); qAt = now + 1500; }
const say = (t, ms = 3200) => { if (note !== t) { note = t; handUI(); } noteAt = performance.now() + ms; };

// Tray and hand
function tray() {
  const el = $('#tools'); el.replaceChildren(...TOOLS.map((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.id = t.id; b.setAttribute('aria-label', t.name); b.innerHTML = `<svg viewBox="0 0 190 52" aria-hidden="true">${t.svg}</svg><span>${t.name}<kbd>${i + 1}</kbd></span>`; b.onclick = () => use(t.id); return b; }));
  el.onkeydown = e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = (TOOLS.findIndex(t => t.id === tool) + d + TOOLS.length) % TOOLS.length; use(TOOLS[i].id); el.children[i].focus(); }; use(tool, true);
}
function use(t, quiet) { tool = t; note = ''; for (const b of $('#tools').children) { const on = b.dataset.id === t; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; } body.classList.toggle('uv', t === 'uv'); snd.hum(t === 'uv'); if (!quiet) { snd.start(); snd.pick(); } if (t === 'uv' && !meta?.uv && meta) { meta.uv = true; soon(); } if (t !== 'lamp') lampTo = [.2, -.1, .85]; handUI(); dirty = true; }
function handUI() {
  if (ghost && tool === 'swab') { hand.innerHTML = '<p></p>'; hand.firstChild.textContent = 'Rub it.'; hand.firstChild.className = 'rub'; return; }
  if (note) { hand.innerHTML = '<p></p>'; hand.firstChild.textContent = note; return; }
  if (tool === 'swab') { hand.innerHTML = '<button id="turn" type="button"><canvas width="184" height="92"></canvas><span></span></button>'; $('#turn').onclick = turn; swabUI(); }
  else if (tool === 'fill') { hand.innerHTML = ''; hand.setAttribute('role', 'radiogroup'); hand.setAttribute('aria-label', 'Pigment'); CANVASES[id].pigments.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pig'; b.style.background = c; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', i === pig); b.setAttribute('aria-label', CANVASES[id].pigmentNames[i]); b.onclick = () => { pig = i; snd.pick(); for (const o of hand.children) o.setAttribute('aria-checked', o === b); }; hand.append(b); }); }
  else { hand.innerHTML = '<p></p>'; hand.firstChild.textContent = TOOLS.find(t => t.id === tool).hint; } if (tool !== 'fill') { hand.removeAttribute('role'); hand.removeAttribute('aria-label'); }
}
function swabUI() { const b = $('#turn'); if (!b) return; const c = b.querySelector('canvas'), x = c.getContext('2d'), s = sides[face]; x.clearRect(0, 0, 184, 92); x.save(); x.translate(84, 46); x.fillStyle = '#d99a3c'; x.fillRect(40, -7, 70, 14); cotton(x, 72, 36, s, roll, sides[(face + 1) % 4]); x.restore(); const full = s.load > .7; b.classList.toggle('full', full); const t = full ? (face === 3 ? 'Filthy. New swab' : 'Turn it') : face === 3 ? 'Last clean side' : 'Turn the swab'; const sp = b.querySelector('span'); if (sp.textContent !== t) sp.textContent = t; }
function turn() { snd.start(); snd.turn(); const p = px(cur.x, cur.y); if (face === 3) { const s = sides[face]; if (!calm) bits.push({ k: 'swab', x: p.x, y: p.y, vx: -90 - Math.random() * 90, vy: -260, a: -.7, va: -5, side: s, life: 2 }); sides = sides.map(newSide); face = 0; } else face++; roll += 3; if (note) { note = ''; handUI(); } swabUI(); }

// Hands
const px = (u, v) => ({ x: box.left + u * box.width, y: box.top + v * box.height });
function layout() { const r = stage.getBoundingClientRect(), m = innerWidth <= 860; const pad = hung ? (m ? 46 : 110) : m ? 18 : 34; pw = Math.floor(Math.min(r.width - (m ? (hung ? 52 : 24) : 70), (r.height - pad) * 5 / 6)); body.style.setProperty('--pw', pw + 'px'); const d = Math.min(devicePixelRatio || 1, 2), w = Math.min(1000, Math.round(pw * d)); if (cv.width !== w) { cv.width = w; cv.height = Math.round(w * 1.2); } const D = Math.min(devicePixelRatio || 1, 2); ov.width = innerWidth * D; ov.height = innerHeight * D; ox.setTransform(D, 0, 0, D, 0, 0); box = cv.getBoundingClientRect(); dirty = true; }
const radius = () => ({ swab: 19, dust: 27, gel: 19, fill: 6, scalpel: 2, uv: 0, lamp: 0 }[tool]) * (pw < 450 ? 1.25 : 1);
function aim(e) { box = cv.getBoundingClientRect(); const up = e.pointerType === 'touch' && !hung && tool !== 'lamp' ? 34 : 0; const u = (e.clientX - box.left) / box.width, v = (e.clientY - up - box.top) / box.height; cur.x = clamp(u, -.04, 1.04); cur.y = clamp(v, -.04, 1.04); cur.touch = e.pointerType === 'touch'; cur.on = true; cur.key = false; }
cv.addEventListener('pointerdown', e => { if (hung || busy) return; snd.start(); if (e.button === 2) return; e.preventDefault(); cv.focus({ preventScroll: true }); try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic */ } aim(e); cur.lx = cur.x; cur.ly = cur.y; cur.down = true; rubbed(); body.classList.remove('openlog'); });
addEventListener('pointermove', e => { if (hung || (!cur.down && e.pointerType === 'touch')) return; if (!cur.down && e.target !== cv) { cur.on = false; dirty ||= tool === 'uv'; return; } if (box) aim(e); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (!cur.down) return; cur.down = false; if (e.pointerType === 'touch' && tool !== 'uv') cur.on = false; soon(); });
cv.addEventListener('contextmenu', e => { e.preventDefault(); if (tool === 'swab' && !hung) turn(); });
addEventListener('keydown', e => { if (hung || busy || e.metaKey || e.ctrlKey || e.altKey) return; const n = +e.key; if (n >= 1 && n <= 7) return use(TOOLS[n - 1].id); if (e.key === 'r' || e.key === 'R') return tool === 'swab' && turn(); if (e.key === 'Escape') body.classList.remove('openlog');
  if (document.activeElement !== cv) return; if (e.key.startsWith('Arrow') || e.key === ' ') { e.preventDefault(); snd.start(); keys.add(e.key); cur.on = cur.key = true; if (e.key === ' ' && !e.repeat) { cur.lx = cur.x; cur.ly = cur.y; rubbed(); } } });
addEventListener('keyup', e => { if (keys.delete(e.key) && e.key === ' ') soon(); }); addEventListener('blur', () => { keys.clear(); cur.down = false; });

let lookAt = 0; const soon = () => { lookAt = Math.min(lookAt || 1e15, performance.now() + 250); };
function motes(n, u, v, c) { if (calm) n = Math.ceil(n / 4); const p = px(u, v); for (let i = 0; i < n && bits.length < 160; i++) bits.push({ k: 'mote', x: p.x + (Math.random() - .5) * pw * .1, y: p.y + (Math.random() - .5) * pw * .06, vx: (Math.random() - .5) * 60 + cur.vx * 60, vy: -20 - Math.random() * 50, r: .8 + Math.random() * 2, c, life: .8 + Math.random() }); }
let bladeAt = 0;
function stamp(u, v, amt, moved, now) {
  const x = u * CW, y = v * CH, r = radius(); changed = true;
  if (tool === 'dust') { const n = dust(S, x, y, r, amt); dusting += n * .02; if (n > 2) motes(Math.min(4, n / 14 | 0) + 1, u, v, '#8b8274'); }
  if (tool === 'gel') { gel(S, x, y, r, amt * .8); if (!meta.flags.gelled) { meta.flags.gelled = true; soon(); } const i = clamp(y | 0, 0, CH - 1) * CW + clamp(x | 0, 0, CW - 1);
    if (S.dirt[i] + S.varnish[i] + S.over[i] < .1 && now > noteAt) say(S.upper[i] > .3 ? 'Only the painting itself left here. Lift this and it goes.' : S.inter[i] > .1 ? 'The varnish between. A plain swab will do it.' : 'That is the old one. Under it, cloth.', 3600); }
  if (tool === 'swab') { const s = sides[face], o = swab(S, x, y, r, amt * eager, s.load), k = soil(o); s.load = Math.min(1, s.load + k / SIDE_CAPACITY / (r * r / 361)); s.dirt += o.dirt; s.varnish += o.varnish; const p = o.over + o.upper + o.lower; roll += moved * 14;
    if (p > .5) { const c = pick(thumbs[o.lower > o.upper + o.over ? 'lower' : o.over > o.upper ? 'over' : 'upper'], u, v); s.paint = Math.min(1, s.paint + p / 700); s.tint = s.tint.map((q, i) => q + (c[i] - q) * .2); }
    if (o.warn > .12) { const c = pick(thumbs.upper, u, v); s.tint = c; s.paint = Math.max(s.paint, .3); if (now > warnAt) { warnAt = now + 1600; snd.squeak(); meta.flags.warn = true; soon(); say('Paint on the swab. Leave this bit alone.', 2600); } }
    let gone = 0; if (o.warn > .3 && o.upper + o.lower > .3) gone = 1; if (gone && !meta.flags.hurt) { meta.flags.hurt = true; soon(); } if (o.upper > 6 && !o.warn && !meta.flags.gelup) { meta.flags.gelup = true; soon(); }
    if (s.load > .92 && now > noteAt) snd.click(500, .02, .04); }
  if (tool === 'fill') { const n = retouch(S, x, y, r, amt * .7, pig); if (n) { const lowHere = S.upper[clamp(y | 0, 0, CH - 1) * CW + clamp(x | 0, 0, CW - 1)] < .05, c = pick(lowHere ? thumbs.lower : thumbs.upper, u, v), d = c.reduce((a, q, i) => a + Math.abs(q - pigs[pig][i]), 0); meta.fills += n; meta.flags.fill = meta.fills > 60; if (d > 210) meta.wrongs += n; meta.flags.wrong = meta.wrongs > 90 && meta.wrongs / meta.fills > .5; } }
  if (tool === 'scalpel') { const o = scalpel(S, x, y, Math.min(1, moved * 60 + .15)); if (o.kind === 'flake') { snd.flake(); chip(o); } else if (o.kind === 'blunt') { if (now > bladeAt) { bladeAt = now + 130; snd.click(3000, .05, .03); if (!meta.flags.blunt) { meta.flags.blunt = true; soon(); } if (now > noteAt) say('Varnish in the way. Swab first.', 1800); } } else if (o.kind === 'scratch') { if (o.warn > WARN && now > warnAt) { warnAt = now + 900; snd.squeak(); say('That part is original. Ease off.', 2000); } if (o.cut) { meta.flags.cut = true; soon(); motes(1, u, v, `rgb(${pick(thumbs.upper, u, v)})`); } } }
  sheetDirty = true;
}
function chip(o) { if (o.cells.length < 4) return; const cx = o.f.x / CW, cy = o.f.y / CH, p = px(cx, cy), c = pick(thumbs.over, cx, cy); let pts = []; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; let m = 0; for (const k of o.cells) { const dx = k % CW - o.f.x, dy = (k / CW | 0) - o.f.y; if (Math.cos(Math.atan2(dy, dx) - a) > .8) m = Math.max(m, Math.hypot(dx, dy)); } m = (m || 3) * pw / CW; pts.push([Math.cos(a) * m, Math.sin(a) * m]); } bits.push({ k: 'chip', x: p.x, y: p.y, pts, c: `rgb(${c})`, vx: 30 + Math.random() * 90, vy: -120 - Math.random() * 80, a: 0, va: (Math.random() - .3) * 5, f: 0, vf: 4 + Math.random() * 5, life: calm ? .3 : 2.4, hold: .16, t: 0 }); }

let last = performance.now(), tk = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; requestAnimationFrame(frame); if (busy || !S || !box) return;
  speak(now); if (note && now > noteAt) { note = ''; handUI(); }
  if (hung) { step(dt); if (dirty) draw(); return; }
  if (keys.size) { const sp = (keys.has(' ') ? .34 : .5) * dt; let dx = (keys.has('ArrowRight') - keys.has('ArrowLeft')) * sp, dy = (keys.has('ArrowDown') - keys.has('ArrowUp')) * sp / 1.2; cur.x = clamp(cur.x + dx, 0, 1); cur.y = clamp(cur.y + dy, 0, 1); }
  const working = cur.down || keys.has(' '), dx = cur.x - cur.lx, dy = (cur.y - cur.ly) * 1.2, moved = Math.hypot(dx, dy);
  if (working && !['uv', 'lamp'].includes(tool)) { const rr = Math.max(.012, radius() / CW), n = Math.min(40, Math.ceil(moved / (rr * .35))); const still = dt * .55; for (let i = 1; i <= Math.max(1, n); i++) { const f = n ? i / n : 1; stamp(cur.lx + dx * f, cur.ly + (cur.y - cur.ly) * f, (moved / rr + still) / Math.max(1, n), moved / Math.max(1, n) + still * .04, now); } if (tool === 'swab') swabUI(); }
  if (tool === 'lamp' && working) { const m = Math.max(Math.abs(cur.x - .5), Math.abs(cur.y - .5)) * 2; lampTo = [cur.x, cur.y, .62 - .47 * Math.min(1, m)]; }
  speed += ((working ? moved / dt / 1.1 : 0) - speed) * Math.min(1, dt * 16); snd.rub(tool, working ? Math.min(1, speed + (moved ? .1 : 0)) : 0, 1 - sides[face].load);
  cur.vx += (dx / dt * .35 - cur.vx) * Math.min(1, dt * 12); const pt = working ? 1 : 0; cur.pv = (cur.pv || 0) + ((pt - cur.press) * 420 - (cur.pv || 0) * 24) * dt; cur.press = clamp(cur.press + cur.pv * dt, -.2, 1.25); if (moved || Math.abs(cur.vx) > .005) dirty ||= tool === 'uv'; cur.lx = cur.x; cur.ly = cur.y;
  const ut = tool === 'uv' ? 1 : 0; if (Math.abs(ut - uv) > .004) { uv += (ut - uv) * Math.min(1, dt * 9); dirty = true; } else uv = ut;
  for (let i = 0; i < 3; i++) if (Math.abs(lampTo[i] - lamp[i]) > .002) { lamp[i] += (lampTo[i] - lamp[i]) * Math.min(1, dt * 11); dirty = true; }
  tk += dt; if (tk > .2) { if (tick(S, tk)) sheetDirty = true; tk = 0; }
  if (working && !lookAt) lookAt = now + 700; if (lookAt && now > lookAt) { lookAt = 0; look(); } if (changed && !working && now > saveAt) { save(); saveAt = now + 1500; }
  if (sheetDirty || dirty) draw(); step(dt);
}
let saveAt = 0;
function draw() { if (sheetDirty) R.sync(S, pigs); sheetDirty = dirty = false; const lp = tool === 'uv' && !cur.on ? [.5, .45] : [cur.x, cur.y]; R.draw({ lamp: hung ? [.25, -.15, .9] : lamp, torch: [...lp, .36], uv: hung ? 0 : uv }); }
function step(dt) {
  ox.clearRect(0, 0, innerWidth, innerHeight);
  for (const b of bits) { if (b.hold > 0) { b.hold -= dt; b.t += dt; b.f = b.t * 3; } else { b.vy += (b.k === 'mote' ? 30 : 900) * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.va) b.a += b.va * dt; if (b.vf) b.f += b.vf * dt; } b.life -= dt; ox.save(); ox.translate(b.x, b.y);
    if (b.k === 'mote') { ox.globalAlpha = Math.min(1, b.life) * .8; ox.fillStyle = b.c; ox.beginPath(); ox.arc(0, 0, b.r, 0, 7); ox.fill(); }
    if (b.k === 'swab') { ox.rotate(b.a); ox.fillStyle = '#d99a3c'; ox.fillRect(10, -3, pw * .3, 6); cotton(ox, pw * .055, pw * .026, b.side, 0); }
    if (b.k === 'chip') { ox.rotate(b.a); const f = Math.cos(b.f); ox.fillStyle = 'rgba(8,20,20,.28)'; const pa = o => { ox.beginPath(); b.pts.forEach(([x, y]) => ox.lineTo(x + o, y * f + o)); ox.closePath(); ox.fill(); }; pa(3 + b.t * 20); ox.fillStyle = f > 0 ? b.c : '#e8dcc0'; pa(0); ox.strokeStyle = f > 0 ? 'rgba(255,255,255,.55)' : 'rgba(90,70,40,.5)'; ox.lineWidth = 1; ox.stroke(); }
    ox.restore(); }
  for (let i = bits.length - 1; i >= 0; i--) if (bits[i].life <= 0 || bits[i].y > innerHeight + 90) bits.splice(i, 1);
  if (hung) return; if (!cur.on || ghost && !cur.key) { if (!ghost || tool !== 'swab') return; ghost += dt; const [gx, gy, rx] = CANVASES[id].peek, k = calm ? 0 : Math.sin(ghost * 5.5) * Math.min(1, Math.max(0, Math.sin(ghost * 1.1) * 2 + .9)), g = px((gx + k * rx * .75) / 1000, gy / 1200); if (!cur.on) { ox.save(); ox.translate(g.x, g.y); held(ox, 'swab', Math.max(27, pw * radius() / CW * 1.05), { press: 1, tilt: -k * .12, side: sides[0], next: sides[1], roll: k * 3, pig: '' }); ox.restore(); return; } } const p = px(cur.x, cur.y); ox.save(); ox.translate(p.x, p.y);
  if (tool === 'uv') { ox.strokeStyle = 'rgba(150,220,255,.5)'; ox.lineWidth = 2; ox.beginPath(); ox.arc(0, 0, pw * .35, 0, 7); ox.stroke(); }
  else if (tool === 'lamp') { ox.fillStyle = 'rgba(255,240,150,.35)'; ox.beginPath(); ox.arc(0, 0, 34, 0, 7); ox.fill(); ox.fillStyle = '#fff7c8'; ox.beginPath(); ox.arc(0, 0, 17, 0, 7); ox.fill(); ox.lineWidth = 6; ox.strokeStyle = '#f2b632'; ox.stroke(); }
  else held(ox, tool, Math.max(27, pw * radius() / CW * (tool === 'scalpel' || tool === 'fill' ? 0 : 1.05)), { press: cur.press, tilt: clamp(cur.vx, -.5, .5), side: sides[face], next: sides[(face + 1) % 4], roll, pig: CANVASES[id].pigments[pig] });
  if (cur.key) { ox.strokeStyle = '#ffe04f'; ox.lineWidth = 3; ox.beginPath(); ox.arc(0, 0, Math.max(9, pw * radius() / CW), 0, 7); ox.stroke(); } ox.restore();
}

// The museum
function hang(quiet) {
  look(); save(); const t = known.t, l = label(id, t, { wrong: meta.fills ? meta.wrongs / meta.fills : 0 }); hung = true; meta.hung = true; keys.clear(); cur.on = cur.down = false; if (tool === 'uv') use('swab', true); uv = 0; body.classList.remove('openlog'); body.classList.add('hung'); $('#gallery').hidden = false;
  const c = $('#card'); c.replaceChildren(); const add = (n, s, k) => { const e = document.createElement(n); e.textContent = s; if (k) e.className = k; c.append(e); }; add('h2', l.title); add('h3', l.by); add('p', l.text); for (const n of l.notes) add('p', n, 'n');
  seenEnds = store.get('labels') || {}; const mine = new Set(Array.isArray(seenEnds[id]) ? seenEnds[id] : []); mine.add(l.ending); seenEnds[id] = [...mine]; store.set('labels', seenEnds); const n = mine.size; $('#seen').textContent = n === 6 ? 'You have written all six labels for this one.' : `${['', 'One label', 'Two labels', 'Three labels', 'Four labels', 'Five labels'][n]} written for this canvas. There are six.`;
  layout(); dirty = true; draw(); setTimeout(() => { layout(); draw(); }, 60); if (!quiet) { snd.start(); snd.hang(); c.focus({ preventScroll: true }); } scrollTo(0, 0); again.arm = 0; $('#again').textContent = 'Start this one again'; meta.last = l.ending; save();
}
function unhang() { hung = false; meta.hung = false; body.classList.remove('hung'); $('#gallery').hidden = true; layout(); dirty = true; save(); }
const again = { arm: 0 };
$('#hang').onclick = () => hang(); $('#back').onclick = () => { unhang(); cv.focus({ preventScroll: true }); };
const swap = async () => { if (busy) return; if (hung) unhang(); save(); await open(id === 'goose' ? 'lemons' : 'goose'); use('swab', true); if (meta.hung) hang(true); };
$('#swap').onclick = swap; $('#other').onclick = swap;
$('#again').onclick = () => { if (!again.arm) { again.arm = 1; $('#again').textContent = 'Really? All the dirt back on?'; return; } fresh(); dusting = 0; unhang(); lines(true); look(); sheetDirty = true; save(); use('swab'); };
$('#mute').onclick = () => { const m = !snd.muted; snd.mute(m); snd.start(); $('#mute').setAttribute('aria-pressed', m); $('#mute').setAttribute('aria-label', m ? 'Unmute' : 'Mute'); store.set('mute', m); };
$('#logtab').onclick = () => { const o = body.classList.toggle('openlog'); $('#logtab').setAttribute('aria-expanded', o); $('#logtab').textContent = o ? 'Close' : 'Log'; if (o) $('#lines').scrollTop = 1e6; };
addEventListener('pagehide', () => S && !busy && save()); document.addEventListener('visibilitychange', () => { if (document.hidden && S && !busy) save(); });
new ResizeObserver(() => layout()).observe(stage); addEventListener('resize', layout); addEventListener('scroll', () => { box = cv.getBoundingClientRect(); }, { passive: true });
cv.addEventListener('webglcontextlost', () => { if (S) save(); body.classList.remove('ready'); $('#wait b').textContent = 'The light went. Reload to carry on.'; });

async function start(data) {
  if (store.get('mute')) { snd.mute(true); $('#mute').setAttribute('aria-pressed', true); }
  await Promise.race([Promise.all(['italic 600 40px "Shantell Sans"', '26px "Caprasimo"'].map(f => document.fonts.load(f))).catch(() => { }), new Promise(r => setTimeout(r, 2500))]);
  try { R = new Renderer(cv); } catch (e) { $('#wait b').textContent = 'This needs WebGL2, and this browser is resting.'; console.warn(e); return; }
  tray(); layout(); const want = data?.id || store.get('last'); await open(want === 'lemons' ? 'lemons' : 'goose'); use(TOOLS.some(t => t.id === data?.tool) ? data.tool : 'swab', true); layout(); if (meta.hung) hang(true); requestAnimationFrame(frame);
}
window.claude?.hot?.snapshot?.(() => { if (S && !busy) save(); return { id, tool }; });
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
Object.defineProperty(window, '__pent', { get: () => ({ S, CW, CH, use, turn, hang, look, open, known, meta, poke() { sheetDirty = dirty = changed = true; look(); } }) });
