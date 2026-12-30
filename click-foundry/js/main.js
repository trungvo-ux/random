import { MATERIALS, MATERIAL_IDS, MOULDS, MOULD_IDS, sane, derive, clamp } from './materials.js';
import { Control } from './physics.js'; import { Renderer, REST, project, unproject, zoomFor } from './render.js';
import { Sound } from './audio.js'; import { Groove } from './groove.js'; import { Shelf, KEYS } from './shelf.js'; import { full, line } from './catalogue.js'; import { takeHome } from './export.js';
const $ = id => document.getElementById(id), KEY = 'click-foundry', calm = matchMedia('(prefers-reduced-motion: reduce)');
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const GLYPH = { button: '<path d="M20 4a15 13 0 1 0 .01 0z"/>', dial: '<path fill-rule="evenodd" d="M20 3a15 14 0 1 0 .01 0zM18.500 4h3v9h-3z"/>', rocker: '<path fill-rule="evenodd" d="M4 9h32v17H4zM19 9h2v17h-2z"/>', latch: '<path d="M6 25a5 5 0 0 1 3-7L28 8a5 5 0 1 1 3 5L15 25a5 5 0 0 1-9 0z"/>', slider: '<path d="M3 14h10v-7h13v7h11v6H26v7H13v-7H3z"/>', keycap: '<path d="M12 5h16l7 23H5z"/>' };

function start(hot) {
  const saved = { ...read(), ...(hot || {}) }, sound = new Sound(); sound.muted = !!saved.muted;
  let q = sane(saved.piece || { a: 'walnut', mould: 'button' }), d = derive(q), c = new Control(d), cast = null, pour = null, pull = null, heat = 0, hot3 = d.mat.hot, tilt = [0, 0], want = [0, 0], shake = 0, jig = 0, jigV = 0, dirty = 2, pressTimes = 0;
  let saving = 0; const save = () => { clearTimeout(saving); saving = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state())); } catch {} }, 250); }, state = () => ({ piece: q, muted: sound.muted, ...shelf.json() });
  const stage = $('stage'), thing = $('thing'), grip = $('grip'), canvas = $('gl'), gl = new Renderer(canvas), thumbs = [];
  const thumb = (cv, piece, o) => { const i = thumbs.findIndex(t => t.cv === cv); if (i >= 0) thumbs.splice(i, 1); thumbs.push({ cv, piece: { ...piece }, o }); };

  // ---------- words and buttons
  const say = () => { $('name').textContent = full(q, d.grams); $('line').textContent = line(q);
    for (const [k, b] of mats) { b.setAttribute('aria-pressed', k === q.a); b.classList.toggle('second', k === q.b); } for (const [k, b] of moulds) b.setAttribute('aria-pressed', k === q.mould);
    const t = { press: 'button', flip: 'switch', wheel: 'slider' }[d.kind]; thing.setAttribute('role', t); thing.setAttribute('aria-label', full(q, d.grams)); for (const a of ['aria-checked', 'aria-valuenow', 'aria-valuemin', 'aria-valuemax']) thing.removeAttribute(a); aria(); grip.setAttribute('aria-valuenow', Math.round(q.size * 100)); grip.setAttribute('aria-valuetext', `${Math.round(q.size * 100)} percent wide, ${Math.round(q.tall * 100)} percent tall`); };
  const aria = () => { if (d.kind === 'flip') thing.setAttribute('aria-checked', c.u > .5); if (d.kind === 'wheel') { thing.setAttribute('aria-valuemin', 0); thing.setAttribute('aria-valuemax', q.n - 1); thing.setAttribute('aria-valuenow', ((Math.round(c.u) % q.n) + q.n) % q.n); } };
  const mats = new Map(MATERIAL_IDS.map(k => { const b = $('rack').appendChild(document.createElement('button')), cv = b.appendChild(document.createElement('canvas')); cv.width = 156; cv.height = 140; b.append(MATERIALS[k].name); thumb(cv, sane({ a: k }), { blank: true, zoom: .225 }); return [k, b]; }));
  const moulds = new Map(MOULD_IDS.map(k => { const b = $('moulds').appendChild(document.createElement('button')); b.innerHTML = `<svg viewBox="0 0 40 34" aria-hidden="true">${GLYPH[k]}</svg>${MOULDS[k].name}`; b.addEventListener('click', () => { sound.wake(); if (k !== q.mould) begin(sane({ a: q.a, b: q.b, mix: q.mix, size: q.size, tall: q.tall, mould: k })); }); return [k, b]; }));
  const groove = new Groove($('groove'), {
    start(k) { sound.wake(); if (k === 'ball') { rollFrom = c.x; } }, change(o) { retune({ ...q, ...o }); },
    push(u) { if (d.kind === 'press') c.place(u); else c.hold(clamp(u, 0, 1) * d.T); wake(); }, roll(n) { c.hold(rollFrom - n * d.pitch); wake(); },
    nudge(s) { sound.wake(); if (d.kind === 'wheel') step(s); else if (d.kind === 'press') { const u = clamp((c.finger?.type === 'place' ? c.finger.want / d.T : 0) + s * .08, 0, 1.4); u > 0 ? c.place(u) : c.release(); } else c.hold(clamp((c.finger ? c.finger.want : c.x) + s * .1 * d.T, 0, d.T)); wake(); },
    end(k) { if (k === 'ball') c.release(); else save(); wake(); },
  }); let rollFrom = 0;
  const shelf = new Shelf({ pads: $('pads'), steps: $('steps'), play: $('play'), bpm: $('bpm'), sel: $('sel'), bench: $('bench'), bin: $('bin') }, sound, { save: () => save(), thumb, bench: p => { sound.wake(); begin(sane(p)); scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); }, count: () => {} }, saved);
  const keepText = () => { $('keep').textContent = shelf.full ? 'Shelf is full' : 'Put it on the shelf'; $('keep').disabled = shelf.full; }; shelf.on.count = keepText; keepText();
  $('keep').addEventListener('click', () => { sound.wake(); if (shelf.add(q)) shelf.tap(shelf.sel, 2); });
  const muteText = () => { $('mute').textContent = sound.muted ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', sound.muted); }; muteText(); $('mute').addEventListener('click', () => { sound.wake(); sound.mute(!sound.muted); muteText(); save(); });

  // ---------- recipe changes
  const wake = () => { dirty = 2; };
  function retune(n) { const was = q; q = sane(n); d = derive(q); if (was.mould !== q.mould) c = new Control(d); else c.retune(d); say(); place(); save(); wake(); }
  /** Sand closes around the old piece, metal goes in, sand comes off the new one. */
  function begin(n) { pour = null; const r = stage.getBoundingClientRect(); if (r.top < -r.height * .25 || r.bottom > innerHeight + r.height * .4) scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); if (calm.matches) { retune(n); heat = 1; hot3 = d.mat.hot; return; } cast = { n, t: 0, swapped: false, cracked: false }; hot3 = derive(n).mat.hot; c.release(); wake(); }
  function casting(dt) {
    const k = cast; k.t += dt; const t = k.t, close = clamp(1 - t / .32, 0, 1), fill = clamp((t - .42) / .95, 0, 1), thick = clamp((t - .3) / .1, 0, 1) * clamp((1.42 - t) / .1, 0, 1);
    if (t > .32 && !k.swapped) { k.swapped = true; retune(k.n); } sound.pouring(thick > .1, fill); if (t > 1.85 && !k.cracked) crack();
    const open = k.cracked ? clamp((t - k.at) / .55, 0, 1) : close ** .7; if (k.cracked && open >= 1) cast = null; heat = k.swapped ? 1 : heat; return [1, k.cracked ? 1 - (1 - open) ** 2 : open, fill, thick];
  }
  function crack() { const k = cast; if (!k || k.cracked) return; if (!k.swapped) { k.swapped = true; retune(k.n); } k.cracked = true; k.at = k.t; heat = 1; sound.pouring(false); shake = 7; jigV = -7;
    for (const [m, v, o] of [['clay', 1.2, 0], ['toast', .9, .03], ['stone', .5, .07]]) sound.hit(derive(sane({ a: m, mould: 'button' })), { type: 'bottom', v, t: 0 }, o); }
  for (const [k, b] of mats) {
    let timer = 0, poured = false; const go = () => { sound.wake(); poured = false; clearTimeout(timer); timer = setTimeout(() => { if (cast) return; poured = true; let n = { ...q }; if (k !== q.a && k !== q.b) { if (q.b && q.mix > .5) n.a = q.b; n.b = k === n.a ? null : k; n.mix = .012; } pour = { k, n, w: 0 }; hot3 = MATERIALS[k].hot; if (n.a !== q.a || n.b !== q.b) retune(n); wake(); }, 260); };
    const stop = ok => { clearTimeout(timer); if (pour) { pour.done = true; sound.pouring(false); } else if (ok && !poured) { sound.wake(); begin(sane({ a: k, mould: q.mould, size: q.size, tall: q.tall, p: q.p, F: q.F, drop: q.drop, n: q.n })); } poured = false; };
    b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch {} go(); }); b.addEventListener('pointerup', () => stop(true)); b.addEventListener('pointercancel', () => stop(false)); b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (!e.repeat) go(); }); b.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stop(true); } }); b.addEventListener('blur', () => pour && stop(false));
    b.addEventListener('click', e => { if (e.detail === 0 && !e.pointerType) stop(true); });
  }
  function pouringIn(dt) {
    pour.w = clamp(pour.w + (pour.done ? -dt * 9 : dt * 7), 0, 1); if (!pour.done) { const k = pour.k; heat = Math.min(.5, heat + dt * 1.6); hot3 = MATERIALS[k].hot; const n = { ...q };
      if (k === q.b) n.mix = Math.min(.9, q.mix + dt * .3); else if (q.b) n.mix = q.mix - dt * .3; else n.tall = q.tall + dt * .25; q = sane(n); d = derive(q); c.retune(d); $('name').textContent = full(q, d.grams); place(); sound.pouring(true, q.mix); }
    const w = pour.w; if (pour.done && w <= 0) { pour = null; retune(q); } return w;
  }

  // ---------- hands
  const box = () => { const r = thing.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, a: r.width / r.height, z: zoom() }; }, zoom = () => zoomFor(q) * Math.max(1, 1.34 / (stage.clientWidth / Math.max(1, stage.clientHeight)));
  const at = (e, y) => { const b = box(); return unproject((e.clientX - b.x) / b.w, (e.clientY - b.y) / b.h, y, b.a, b.z); };
  const trail = []; addEventListener('pointermove', e => { trail.push([e.timeStamp, e.clientX, e.clientY]); if (trail.length > 24) trail.shift(); }, { passive: true });
  /** How hard was that? Speed of the approach, and how fast you are drumming. */
  function strikeSpeed(e) { const now = e.timeStamp, old = trail.find(p => now - p[0] < 80), last = trail.at(-1); let px = 0; if (old && last && last[0] > old[0]) px = Math.hypot(last[1] - old[1], last[2] - old[2]) / Math.max(12, now - old[0]); const beat = now - pressTimes; pressTimes = now; const p = e.pointerType === 'pen' || e.pressure > .55 ? e.pressure * .8 : 0; return clamp(.11 + px * .5 + (beat < 260 ? (260 - beat) / 260 * 1.1 : 0) + p, .1, 1.8); }
  let hand = null; const angle = p => Math.atan2(p[1], p[0]);
  const press = (speed, dir = 1) => { c.push(speed, dir); count(); wake(); };
  const count = () => { q.presses++; if (q.presses % 5 === 0) { d = derive(q); c.d = d; save(); } };
  const step = n => { const to = Math.round(c.finger?.type === 'hold' ? c.finger.want / d.pitch : c.u) + n; c.hold(to * d.pitch); c.finger.vmax = .35; clearTimeout(step.t); step.t = setTimeout(() => { if (!hand) c.release(); aria(); }, 170); wake(); };
  thing.addEventListener('pointerdown', e => {
    if (e.button) return; sound.wake(); e.preventDefault(); thing.focus({ focusVisible: false }); if (cast) { crack(); return; } try { thing.setPointerCapture(e.pointerId); } catch {}
    const p = at(e, .4), v = strikeSpeed(e); hand = { id: e.pointerId, x: e.clientX, y: e.clientY, v, from: c.x, moved: false, sum: 0, last: angle(p), p };
    if (d.kind === 'press') { const r = [clamp(p[0] / q.size, -1, 1), clamp(p[1] / q.size, -1, 1)]; want = [-r[0] * .035, -r[1] * .035]; press(v); } else if (q.mould === 'rocker') press(v, p[0] > 0 ? 1 : -1);
  });
  thing.addEventListener('pointermove', e => {
    if (!hand || e.pointerId !== hand.id) return; const dx = e.clientX - hand.x, dy = e.clientY - hand.y;
    if (d.kind === 'press') { if (c.finger?.type === 'push') { c.finger.lift = clamp(-dy / 70, 0, 1.3) * d.T * 1.4; if (dy < -4) c.finger.v = Math.max(c.finger.v, .3); } wake(); return; } if (q.mould === 'rocker') return;
    if (!hand.moved && Math.hypot(dx, dy) < 5) return; hand.moved = true;
    if (q.mould === 'dial') { const a = angle(at(e, .5)); let s = a - hand.last; s -= Math.round(s / 6.28318) * 6.28318; hand.last = a; hand.sum += s; c.hold(hand.from + hand.sum / (2 * Math.PI) * q.n * d.pitch); }
    else if (q.mould === 'slider') c.hold(hand.from + (at(e, .4)[0] - hand.p[0]) / 2.4 * c.max);
    else { const p = at(e, .25), a = Math.atan2(-(p[1] - .52), p[0] + .98); c.hold(clamp(1 - a / .98, 0, 1) * d.T); } wake();
  });
  const letgo = e => { if (!hand || e.pointerId !== hand.id) return; const h = hand; hand = null; want = [0, 0];
    if (d.kind !== 'press' && q.mould !== 'rocker' && !h.moved && e.type === 'pointerup') { if (q.mould === 'latch') flip(h.v); else step(q.mould === 'slider' && h.p[0] < c.u / (q.n - 1) * 2.4 - 1.2 ? -1 : 1); count(); } else { c.letGo(); if (d.kind === 'wheel') count(); } aria(); wake(); };
  thing.addEventListener('pointerup', letgo); thing.addEventListener('pointercancel', letgo); thing.addEventListener('contextmenu', e => e.preventDefault());
  const flip = v => { press(v + .12, c.u > .5 ? -1 : 1); clearTimeout(flip.t); flip.t = setTimeout(() => { c.release(); aria(); }, 420); };
  const keyDown = shift => { if (cast) return crack(); const v = shift ? 1.6 : strikeSpeed({ timeStamp: performance.now(), pressure: 0 }); if (d.kind === 'press') press(v); else if (d.kind === 'flip') flip(v); else { step(1); count(); } };
  thing.addEventListener('keydown', e => { const n = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (n && !cast) { e.preventDefault(); sound.wake(); if (d.kind === 'wheel') step(n); else if (d.kind === 'flip' && !e.repeat) { press(.25, n); clearTimeout(flip.t); flip.t = setTimeout(() => { c.release(); aria(); }, 420); } } });
  const typing = e => e.target.matches?.('input, textarea') || $('home').open;
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return; const k = e.key.toLowerCase(), i = KEYS.indexOf(k); if (k.length === 1 && i >= 0) { if (!e.repeat) shelf.down(i, k); return; } if ((e.key === ' ' || (e.key === 'Enter' && e.target === thing)) && (e.target === thing || e.target === document.body)) { e.preventDefault(); if (!e.repeat) { sound.wake(); keyDown(e.shiftKey); } } });
  addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (k.length === 1 && KEYS.includes(k)) shelf.up(k); if ((e.key === ' ' || e.key === 'Enter') && d.kind === 'press' && c.finger?.type === 'push' && !hand) { c.letGo(); wake(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) shelf.toggle(false); }); // background timers are too slow to keep time
  addEventListener('blur', () => { for (const id of [...shelf.held.keys()]) shelf.up(id); if (c.finger) c.release(); });

  // ---------- pulling it bigger
  const reach = () => ({ button: [.96, .5, .3], dial: [1.06, .5, .3], rocker: [1.3, .3, .75], latch: [1.45, 0, .6], slider: [1.62, .05, .5], keycap: [.95, .3, .8] })[q.mould];
  function place() { const [x, y, z] = reach(), wide = q.mould === 'latch' || q.mould === 'slider', [u, v] = project([x * (wide ? 1 : q.size) + .32, y * q.tall, z * q.size], stage.clientWidth / stage.clientHeight, zoom()); grip.style.transform = `translate(${clamp(u * stage.clientWidth, 26, stage.clientWidth - 26).toFixed(1)}px, ${clamp(v * stage.clientHeight, 26, stage.clientHeight - 26).toFixed(1)}px)`; }
  grip.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); sound.wake(); grip.focus({ focusVisible: false }); grip.setPointerCapture(e.pointerId); pull = { x: e.clientX, y: e.clientY, s: q.size, t: q.tall }; });
  grip.addEventListener('pointermove', e => { if (!pull) return; const k = 260; retune({ ...q, size: pull.s + (e.clientX - pull.x) / k, tall: pull.t - (e.clientY - pull.y) / 170 }); });
  const drop = () => { if (!pull) return; const changed = pull.s !== q.size || pull.t !== q.tall; pull = null; jigV = 5; if (changed) sound.hit(d, { type: 'top', v: .35, t: 0 }); save(); wake(); }; grip.addEventListener('pointerup', drop); grip.addEventListener('pointercancel', drop);
  grip.addEventListener('keydown', e => { const k = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]; if (!k) return; e.preventDefault(); sound.wake(); retune({ ...q, size: q.size + k[0], tall: q.tall + k[1] }); jigV = 3; sound.hit(d, { type: 'top', v: .3, t: 0 }); });
  new ResizeObserver(() => { bleed = Math.round(stage.offsetTop - stage.offsetParent.offsetTop + (stage.offsetParent === document.body ? 0 : 0)); canvas.style.top = -bleed + 'px'; canvas.style.height = stage.clientHeight + bleed + 'px'; place(); wake(); }).observe(stage);

  // ---------- going home
  let demoStyle = null, home = null; $('take').addEventListener('click', () => { const t = home = takeHome(q); $('homeT').textContent = full(q, d.grams); $('tjs').value = t.js; $('tcss').value = t.css; demoStyle ??= document.head.appendChild(document.createElement('style')); demoStyle.textContent = t.css; const b = $('demo'); b.className = t.cls; b.removeAttribute('aria-checked'); demoN = 0; b.style.setProperty('--at', 0); b.textContent = { dial: 'Turn me', slider: 'Slide me', rocker: 'Rock me', latch: 'Shut me' }[q.mould] || 'Press me'; if (d.kind === 'flip') { b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', false); } else b.removeAttribute('role'); b.closest('.try').className = 'try ' + q.mould; $('home').showModal(); });
  $('shut').addEventListener('click', () => $('home').close()); $('home').addEventListener('click', e => e.target === $('home') && $('home').close());
  const demo = $('demo'); let demoN = 0; const demoPlay = up => { sound.wake(); if (sound.ctx) sound.play(home.play(up, sound.ctx.sampleRate)); };
  demo.addEventListener('pointerdown', () => { if (d.kind === 'press') demoPlay(false); }); demo.addEventListener('pointerup', () => { if (d.kind === 'press') demoPlay(true); });
  demo.addEventListener('click', e => { if (d.kind === 'press') { if (!e.detail) demoPlay(false); return; } demoN++; if (d.kind === 'flip') { const on = demo.getAttribute('aria-checked') !== 'true'; demo.setAttribute('aria-checked', on); demoPlay(!on); } else { const span = 2 * (q.n - 1), k = demoN % span; demo.style.setProperty('--at', q.mould === 'slider' ? Math.min(k, span - k) : demoN); // a slider turns round at the end of its track
      demoPlay(false); } });
  for (const [b, t] of [['cjs', 'tjs'], ['ccss', 'tcss']]) $(b).addEventListener('click', async () => { const el = $(b), was = el.dataset.was ??= el.textContent; let ok = false; try { await navigator.clipboard.writeText($(t).value); ok = true; } catch { $(t).focus(); $(t).select(); try { ok = document.execCommand('copy'); } catch {} } el.textContent = ok ? 'Copied' : 'Selected. Copy it by hand.'; clearTimeout(el._t); el._t = setTimeout(() => el.textContent = was, 1600); });

  // ---------- an invitation
  // Until somebody touches something, the piece dips by itself now and then, and the ball in the groove goes with it.
  let alone = true, shy = calm.matches ? 0 : 4, shyAt = performance.now() + 1700; for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { shy = 0; alone = false; }, { capture: true, once: true });
  function invite(now) { if (!shy || now < shyAt || cast || !c.asleep || document.hidden) return; shy--; shyAt = now + 3600; if (d.kind === 'press') { c.push(.012); setTimeout(() => { if (!hand && c.finger?.type === 'push') c.release(); }, 420); } else if (d.kind === 'flip') { const n = c.u > .5 ? -1 : 1; c.push(.02, n); setTimeout(() => { if (!hand) c.release(); }, 90); } else step(1); wake(); }

  // ---------- the loop
  let met = { down: 0, up: 0 }, last = performance.now(), motion = Math.min(devicePixelRatio || 1, 1.25), slow = 0, still = 0, back = 0, bleed = 0, sharp = false, topSpeed = 0; gl.onrestore = wake;
  function frame(now) {
    requestAnimationFrame(frame); const raw = now - last, dt = Math.min(.05, raw / 1000); last = now; invite(now); const t0 = c.t; topSpeed = 0;
    if (!c.asleep) c.advance(dt, ev => { topSpeed = Math.max(topSpeed, ev.v); if (alone) return; sound.hit(d, ev, Math.max(0, ev.t - t0)); if (ev.type !== 'snap') shake = Math.max(shake, clamp(ev.v * Math.sqrt(d.m) * 14, 0, 9) * (ev.type === 'detent' ? .15 : 1)); if (ev.type === 'bottom' || ev.type === 'top') { if (ev.type === 'bottom' && (d.kind !== 'press' || !met.down || met.up)) met = { down: 0, up: 0 }; const w = ev.type === 'bottom' ? 'down' : 'up'; met[w] = Math.max(met[w], ev.v); $('landed').textContent = [met.down && `Landed at ${met.down.toFixed(2)} m/s`, met.up && `${met.down ? 'came' : 'Came'} back at ${met.up.toFixed(2)}${met.down ? '' : ' m/s'}`].filter(Boolean).join(', ') + '.'; } else if (ev.type === 'detent') $('landed').textContent = `Notch ${((ev.at % q.n) + q.n) % q.n}, passing at ${ev.spin.toFixed(2)} m/s`; });
    if (d.kind === 'wheel' || c.finger?.type === 'hold') sound.friction(d, Math.abs(c.v)); else sound.friction(d, 0);
    let moving = !c.asleep || dirty > 0; const castU = cast ? casting(dt) : [0, 0, 0, 0]; if (pour) castU[3] = pouringIn(dt); if (cast || pour || pull) moving = true;
    if (heat > .002 && !(cast && !cast.cracked) && !(pour && !pour.done)) { heat *= Math.exp(-dt * (heat > .5 ? .9 : 1.7)); moving = true; if (heat <= .015) heat = 0; }
    jigV += (-900 * jig - 13 * jigV) * dt; jig += jigV * dt; if (Math.abs(jig) + Math.abs(jigV) * .03 > .002) moving = true; else jig = jigV = 0;
    for (const i of [0, 1]) { const g = want[i] - tilt[i]; tilt[i] += g * Math.min(1, dt * 34); if (Math.abs(g) > .0008) moving = true; }
    if (shake > .15) { shake *= Math.exp(-dt * 26); canvas.style.transform = calm.matches ? '' : `translateY(${(Math.sin(now * .09) * shake).toFixed(2)}px)`; } else if (shake) { shake = 0; canvas.style.transform = ''; }
    back += ((cast && !cast.cracked ? 1 : 0) - back) * Math.min(1, dt * 7); if (back > .003) moving = true; else back = 0;
    const k = MOULD_IDS.indexOf(q.mould), W = stage.clientWidth, H = stage.clientHeight;
    if (gl.ready(k) && W > 10) {
      if (moving || !sharp && (still += 1) > 5) {
        if (moving) { still = 0; if (raw > 26) slow++; else if (raw < 14) slow -= .25; slow = clamp(slow, -30, 6); if (slow > 4) { motion = Math.max(.28, motion * .8); slow = 0; } else if (slow < -28) { motion = Math.min(Math.min(devicePixelRatio, 1.5), motion * 1.12); slow = 0; } }
        const best = clamp(motion * 2.4, 1, 2), s = moving ? motion : best; sharp = !moving; const soft = d.mat.wob[2], sq = clamp((c.finger ? .05 * soft : 0) + c.wob * .2 * soft, -.22, .3) + clamp(jig, -.1, .1);
        gl.draw(q, { ...REST, pos: c.u, squash: calm.matches ? 0 : sq, tilt, shear: d.kind === 'press' ? [c.wob * soft * .03, 0] : [c.wob * soft * -.16, 0], heat, wear: d.worn, cast: castU, time: now / 1000, hot: hot3 }, Math.round(W * s), Math.round((H + bleed) * s), zoom() * (H + bleed) / H * (1 + .28 * back), bleed * s / 2); if (dirty) dirty--;
      }
    } else dirty = 2;
    if (moving) groove.draw(d, c.u); if (moving && c.asleep) aria();
    if (!moving || now - bootAt > 1500) { const i = thumbs.findIndex(t => gl.ready(t.o.blank ? 6 : MOULD_IDS.indexOf(t.piece.mould))); if (i >= 0 && !cast) { const t = thumbs.splice(i, 1)[0]; gl.thumb(t.cv, t.piece, t.o); sharp = false; } }
    grip.style.opacity = cast ? 0 : 1; grip.style.pointerEvents = cast ? 'none' : '';
  }
  const bootAt = performance.now(); say(); place(); groove.draw(d, 0); 
  requestAnimationFrame(frame); window.claude?.hot?.snapshot?.(state); window.foundry = { get c() { return c; }, get q() { return q; }, get d() { return d; }, get cast() { return cast; }, get motion() { return motion; }, begin: o => begin(sane(o)), thumbs, sound, takeHome };
}
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
