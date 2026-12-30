import { GPUFluid, CPUFluid } from './fluid.js'; import { Renderer } from './render.js'; import { World } from './world.js'; import { Sound } from './audio.js'; import { CUPY } from './geo.js'; import { scenes } from './scenes.js';
const $ = s => document.querySelector(s), cv = $('#sea'), hem = $('#hem'), lineEl = $('#line'), again = $('#again'), muteB = $('#mute');
const q = new URLSearchParams(location.search), manual = q.has('manual'), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches;

function start(saved = {}) {
  const gl = cv.getContext('webgl2', { antialias: true, alpha: false, stencil: true, powerPreference: 'high-performance', preserveDrawingBuffer: manual });
  if (!gl) { lineEl.textContent = 'Tea: unavailable. This browser has no WebGL 2, and the sea needs it.'; return; }
  let world, ren, fluid; const sound = new Sound(); if (saved.muted) { sound.muted = true; }
  const boot = () => { const ok = !q.has('cpu') && GPUFluid.supported(gl); fluid = ok ? new GPUFluid(gl, coarse ? { n: 112, wave: 160, dye: 320, iters: 18, sync: manual } : { sync: manual }) : new CPUFluid(gl); ren = new Renderer(gl, ok); };
  boot(); world = new World(fluid, { sound, reduced }); world.launchBoat(-0.25, 0.32); if (saved.temp) { world.temp = saved.temp; Object.assign(world.log, saved.log); }
  cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { boot(); world.fluid = fluid; });

  // size, with a pixel budget that follows the frame rate
  let W, HH, hemH, hemS, scale = manual ? 1 : Math.min(devicePixelRatio || 1, 2); const maxS = scale;
  const size = () => { W = innerWidth; HH = innerHeight; hemH = hem.offsetHeight - 16; hemS = hemH; cv.width = Math.round(W * scale); cv.height = Math.round(HH * scale); world.layout(W < HH); world.home(); };
  size(); addEventListener('resize', size); new ResizeObserver(() => { hemH = hem.offsetHeight - 16; }).observe(hem);

  // ---- hands ----
  const hover = {}; let ptr = null; world.f.first = true;
  const teaY = () => CUPY + world.level; const P = (x, y, h) => ren.plane(x, y, h);
  const spots = () => { const a = world.at, o = { jug: [a.jug[0], 0.45, a.jug[1], 0.5], sugar: [a.sugar[0], 0.3, a.sugar[1], 0.52], biscuit: [a.biscuit[0], 0.25, a.biscuit[1], 0.55], bag: [a.bag[0], 0.1, a.bag[1], 0.34], boat: [a.boat[0], 0.15, a.boat[1], 0.36], handle: [1.4, 0.8, 0.44, 0.34] };
    if (world.bag.in) o.bag = [-1.12, 0.75, 0.55, 0.26]; if (!world.spoon.want) o.spoon = [0.25, 0.35, 1.5, 0.3]; if (world.boat && world.boat.b.state === 'sailing') { const w = world.water(...world.boat.s).p; o.afloat = [w[0], w[1] + 0.1, w[2], 0.2]; } return o; };
  const pxOf = (k, s) => { const c = ren.project(s), e = ren.project([s[0] + s[3], s[1], s[2]]); return [c[0], c[1], Math.max(24, Math.abs(e[0] - c[0]))]; };
  const pick = (x, y) => { const o = spots(); for (let i = world.people.length; i--;) { const w = world.water(...world.people[i].s).p, c = ren.project(w); if (Math.hypot(c[0] - x, c[1] - y) < 30) return ['person', i]; }
    let best = null, bd = 1; for (const k in o) { if (k === 'spoon') { const a = ren.project([-0.8, 0.3, 1.4]), b = ren.project([1.05, 0.35, 1.6]), t = Math.min(1, Math.max(0, ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2))), d = Math.hypot(x - a[0] - (b[0] - a[0]) * t, y - a[1] - (b[1] - a[1]) * t) / 24; if (d < bd) { bd = d; best = k; } continue; } const [cx, cy, r] = pxOf(k, o[k]), d = Math.hypot(cx - x, cy - y) / r; if (d < bd) { bd = d; best = k; } } return best && [best]; };
  const place = p => { const k = world.hand?.kind; if (!k) return; const h = k === 'spoon' ? teaY() : k === 'handle' ? 0.8 : teaY() + 0.15; const [x, z] = P(p.x, p.y, h); world.move(x, z); };
  const down = e => { sound.wake(); if (ptr) return; const x = e.clientX, y = e.clientY; ptr = { id: e.pointerId, x, y, x0: x, y0: y, t: performance.now(), T: world.T }; try { cv.setPointerCapture(e.pointerId); } catch {} cv.classList.add('holding');
    const hit = world.zoom > 0.5 ? null : pick(x, y); if (hit) { const [k, i] = hit; if (k === 'person') { world.savePerson(i); ptr.kind = 'done'; return; } ptr.kind = k; if (k === 'handle') { world.hand = { kind: 'handle' }; ptr.tilt0 = world.tiltGoal; sound.clink(world.level, 0.25, 0.7); return; } world.grab(k); if (k !== 'spoon') place(ptr); else ptr.wait = true; return; }
    const [tx, tz] = P(x, y, teaY()), r = Math.hypot(tx, tz); if (world.full && r < world.Rt) { ptr.kind = 'tea'; ptr.s = [tx / world.Rt, tz / world.Rt]; return; }
    const [cx, cz] = P(x, y, 0.8), rc = Math.hypot(cx, cz); if (rc < 1.75) { ptr.kind = 'china'; sound.clink(rc < 1.2 ? world.level : 0.9, 0.7, cx); world.nudge(-cx / rc, -cz / rc, rc < 1.2 ? 0.8 : 0.45); return; } ptr.kind = 'cloth'; sound.thump(0.5); world.shakeV += reduced ? 0 : 0.25; world.wobV[0] += 0.12; };
  const move = e => { if (!ptr) { if (e.pointerType === 'mouse') { for (const k in hover) delete hover[k]; const h = pick(e.clientX, e.clientY); if (h) hover[h[0]] = 1; const [cx, cz] = P(e.clientX, e.clientY, 0.6); cv.classList.toggle('cloth', !h && Math.hypot(cx, cz) > 1.75); } return; } if (e.pointerId !== ptr.id) return;
    const ox = ptr.x, oy = ptr.y; ptr.x = e.clientX; ptr.y = e.clientY; const far = Math.hypot(ptr.x - ptr.x0, ptr.y - ptr.y0);
    if (ptr.kind === 'tea' && far > 7 && !world.blowing) { ptr.kind = 'spoon'; world.grab('spoon'); const p = P(ptr.x0, ptr.y0, teaY()); world.spoon.p = [p[0], teaY() + 0.5, p[1]]; world.spoon.v = [0, -2, 0]; }
    if (ptr.kind === 'handle') { world.tiltGoal = Math.min(1.05, Math.max(0, ptr.tilt0 + (Math.hypot(ptr.x - ptr.x0, ptr.y - ptr.y0) - 6) / Math.min(320, HH * 0.32))); return; }
    if (ptr.kind === 'spoon' && ptr.wait && far < 6) return; ptr.wait = false; if (world.hand) place(ptr);
    if (world.blowing && ptr.kind === 'tea') { const [a, b] = P(ptr.x, ptr.y, teaY()); Object.assign(world.blowing, { x: a / world.Rt, y: b / world.Rt }); }
    if (ptr.kind === 'cloth' && far > 24) { const d = Math.hypot(ptr.x - ox, ptr.y - oy) || 1, [a, b] = P(ptr.x, ptr.y, teaY()); if (d > 2) world.blowing = { t: world.blowing?.t ?? world.T, x: Math.max(-0.8, Math.min(0.8, a)), y: Math.max(-0.8, Math.min(0.8, b)), dx: (ptr.x - ox) / d, dy: (ptr.y - oy) / d, till: world.T + 0.45 }; } };
  const up = e => { if (!ptr || e.pointerId !== ptr.id) return; const k = ptr.kind; ptr = null; cv.classList.remove('holding'); if (k === 'handle') { world.tiltGoal = 0; world.hand = null; sound.rattle(0.35); } else if (k === 'tea') { if (!world.blowing) { const s = P(e.clientX, e.clientY, teaY()); world.splash(s[0] / world.Rt, s[1] / world.Rt, -0.9, 0.08); sound.drip(); } world.blowing = null; } else if (world.hand) world.drop(); };
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
  const hold = () => { if (ptr?.kind === 'tea' && !world.blowing && world.T - ptr.T > 0.32) world.blowing = { t: world.T, x: ptr.s[0], y: ptr.s[1], dx: 0, dy: -1 }; };

  // ---- the same things by keyboard ----
  const near = () => [(world.rnd() - 0.5) * 0.7, (world.rnd() - 0.5) * 0.7]; let steer = null;
  const acts = { spoon: ['Stir', () => { world.spoon.auto = Math.min(9, Math.max(0, world.spoon.auto) + 2.6); world.spoon.rate = Math.min(11, 5 + world.spoon.auto); }], jug: ['Pour milk', () => { world.jug.aim = near(); world.jug.auto = 1.7; }], sugar: ['Sugar', () => world.dropCube(...near(), 0.7)], biscuit: ['Biscuit', () => { sound.snap(); world.dropBiscuit(...near()); }], bag: ['Teabag', () => { if (world.bag.in) { world.bag.in = false; world.home(); } else world.dunkBag(...near()); }], boat: ['Launch or rescue the boat', () => { if (world.boat?.b.state === 'sailing') world.saveBoat(); else if (world.people.length) while (world.people.length) world.savePerson(0); else world.launchBoat(...near()); }], blow: ['Blow on it', () => { world.blowing = { t: world.T, x: 0, y: 0.2, dx: 0, dy: -1, till: world.T + 1.4 }; }], handle: ['Drink', () => { world.tiltGoal = 1.0; sipUntil = world.T + 1.6; }] };
  let sipUntil = 0; const btn = {};
  for (const k of ['spoon', 'jug', 'sugar', 'biscuit', 'bag', 'boat', 'blow', 'handle']) { const b = btn[k] = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', acts[k][0]); b.textContent = acts[k][0]; b.addEventListener('click', () => { sound.wake(); if (k !== 'handle' && !world.full) return; acts[k][1](); }); $('#props').append(b);
    if (k === 'spoon') { const keys = {}; b.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); sound.wake(); keys[e.key] = d; if (world.hand?.kind !== 'spoon') { world.grab('spoon'); world.move(0, 0.3); } steer = keys; }); b.addEventListener('keyup', e => { delete keys[e.key]; }); b.addEventListener('blur', () => { steer = null; if (world.hand?.kind === 'spoon' && !ptr) world.drop(); }); } }
  again.addEventListener('click', e => { world.pourTea(); sound.wake(); if (!e.detail) btn.spoon.focus({ preventScroll: true }); });
  const showMute = () => { muteB.setAttribute('aria-pressed', sound.muted); muteB.setAttribute('aria-label', sound.muted ? 'Unmute' : 'Mute'); }; showMute(); muteB.addEventListener('click', () => { sound.wake(); sound.mute(!sound.muted); showMute(); });
  addEventListener('visibilitychange', () => { sound.hush(document.hidden); if (document.hidden && ptr) up({ pointerId: ptr.id, clientX: ptr.x, clientY: ptr.y }); });

  // ---- the wireless ----
  // the only instructions: until each has been tried once, the forecast mentions it and the thing itself stirs
  const tried = { spoon: false, jug: false }; const outlook = () => !tried.spoon ? ' Outlook: stir.' : !tried.jug ? ' Outlook: milk.' : '';
  let said = '', sayT = 2.4; const words = t => { if (t === said) return; const old = said.split(' '); said = t; const v = document.createElement('i'); v.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)'; v.textContent = t; const n = [v]; let c = 0; t.split(' ').forEach((w, i) => { const s = document.createElement('span'); s.setAttribute('aria-hidden', 'true'); s.textContent = w + ' '; if (old[i] !== w) { s.className = 'new'; s.style.setProperty('--i', c++); } n.push(s, document.createTextNode('\u200b')); }); lineEl.replaceChildren(...n); };
  const speak = force => { if (world.reading && world.settle > 0.5) { words(`${world.reading.name}. ${world.reading.fortune}`); again.hidden = false; return; } if (!world.reading) again.hidden = true; if (world.level < 0.05 && !world.refill) return; if (force || world.T > sayT) { sayT = world.T + 3.6; let t = world.say(); if (!world.refill && /(Visibility: [^.]*\.)$/.test(t)) t += outlook(); words(t); } };

  const tick = () => { hold(); if (steer) { const d = Object.values(steer).reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]); const h = world.hand; if (h) world.move(Math.max(-0.95, Math.min(0.95, h.x + d[0] * 0.055)), Math.max(-0.95, Math.min(0.95, h.z + d[1] * 0.055))); } if (sipUntil && world.T > sipUntil) { sipUntil = 0; world.tiltGoal = 0; }
    tried.spoon ||= world.spoon.inTea; tried.jug ||= world.milkFlow > 0.3; const due = world.T > 2 && !world.hand && !world.reading && (world.T % 5) < 1 / 60;
    if (due && !tried.spoon && world.full) { world.spoon.v[1] += 1.9; world.spoon.v[2] -= 0.9; world.wobV[1] += 0.25; } else if (due && !tried.jug && world.full) { world.jug.v[1] += 1.7; world.jug.tv += 1.6; } world.step(); };
  const draw = () => { const sh = reduced ? 0 : world.shake; hemS += (hemH - hemS) * 0.08; ren.camera(W, HH, hemS, world.zoom, [sh * 0.3, sh, 0]); const { list, s } = world.view(hover); world.ribbons(ren); ren.leaves(world.leafA); ren.draw(s, fluid.tex, list); };
  const pins = () => { const o = spots(); o.spoon ??= [0.25, 0.35, 1.5, 0.3]; o.blow = [0, 1, 0, 0.4]; for (const k in btn) { const [x, y, r] = pxOf(k, o[k]); btn[k].style.setProperty('--d', Math.max(44, r * 1.7) + 'px'); btn[k].style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; btn[k].disabled = world.zoom > 0.5; } };
  world.step(); draw(); pins();

  if (manual) { // deterministic: nothing moves unless told to
    const api = globalThis.teacup = { world, ren, fluid, tick, draw, step(n = 1) { for (let i = 0; i < n; i++) tick(); speak(true); }, run(s) { api.step(Math.round(s * 60)); }, render() { speak(true); draw(); pins(); gl.finish(); }, scene(name) { scenes[name](api); api.render(); return said; }, get said() { return said; } }; return; }
  let last = 0, acc = 0, slow = 0, fast = 0, n = 0;
  const frame = t => { requestAnimationFrame(frame); const d = Math.min(0.1, (t - last) / 1000); last = t; acc += d; let k = 0; while (acc >= 1 / 60 && k < 2) { tick(); acc -= 1 / 60; k++; } if (acc > 0.05) acc = 0; if (k || n < 3) draw(); if (n++ % 6 === 0) { speak(); if (document.activeElement?.parentNode?.id === 'props' || n < 12) pins(); }
    // adaptive resolution: step down after sustained slowness, creep back only after a long good spell
    if (n > 40) { if (d > 0.0225) { slow++; fast = 0; } else { fast++; slow = Math.max(0, slow - 0.5); } if (slow > 24 && scale > 0.6) { scale = Math.max(0.6, scale * 0.82); slow = 0; size(); } else if (fast > 900 && scale < maxS) { scale = Math.min(maxS, scale * 1.12); fast = 0; size(); } } };
  requestAnimationFrame(t => { last = t; frame(t); });
  window.claude?.hot?.snapshot?.(() => ({ muted: sound.muted, temp: world.temp, log: world.log }));
}
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
