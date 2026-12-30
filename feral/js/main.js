// Feral: wires the meadow, the animals, the narrator and the visitor's hands together.
import * as THREE from 'three';
import { createWorld } from './world.js';
import { createCreature, createEgg } from './creature.js';
import { createGuide } from './guide.js';
import { createAudio } from './audio.js';
import { createMind, think } from './brain.js';
import { createBanner } from './banner.js';
import { Spring } from './spring.js';
import { CONTROLS, GAITS, pureBred, breed, nameOf } from './genome.js';
import * as L from './lines.js';

const q = new URLSearchParams(location.search), KEY = 'feral.v1', CAP = 16, KINDS = CONTROLS.length * GAITS.length;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), pick = a => a[Math.floor(Math.random() * a.length)], clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const store = { load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }, save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: the meadow lives until the tab closes */ } } };

function start(hot) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }), canvas = renderer.domElement; document.body.prepend(canvas);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .5, 200), audio = createAudio();
  let halfW = 7.6, dist = 26, ratio = Math.min(devicePixelRatio, 2);
  const fit = () => { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; dist = 26 * Math.max(1, 1.15 / camera.aspect) ** .8; halfW = clamp(Math.tan(Math.PI / 12) * camera.aspect * dist * .8, 2.6, 8); place(1); };
  const orbit = new Spring(0, 90, 19), zoom = new Spring(1, 90, 19), offX = new Spring(0, 120, 22), offY = new Spring(0, 120, 22), focus = new THREE.Vector3(), aim = new THREE.Vector3(), P = 32 * Math.PI / 180;
  function place(dt) {
    const w = innerWidth, h = innerHeight; for (const s of [orbit, zoom, offX, offY]) s.step(dt);
    const sel = selected && !selected.held ? selected : null; aim.set(0, 0, 0); if (sel) aim.set(sel.x * .3, 0, sel.z * .25); focus.lerp(aim, 1 - Math.exp(-dt * 2.4));
    const o = orbit.x; camera.position.set(Math.sin(o) * Math.cos(P) * dist + focus.x, Math.sin(P) * dist, Math.cos(o) * Math.cos(P) * dist + focus.z); camera.lookAt(focus.x, .2, focus.z); camera.zoom = zoom.x;
    camera.setViewOffset(w, h, offX.x, offY.x, w, h);
  }
  let selected = null; fit(); addEventListener('resize', fit);
  const world = createWorld({ scene, renderer, camera, quality: q.get('q') === '0' ? 0 : 1 });

  // ---- shared state ----
  const old = hot?.animals ? hot : store.load();
  const values = { toggle: false, slider: .35, checkbox: true, button: 0, radio: 0, spinner: 0, stepper: 3, input: 'FERAL', ...(old?.values || {}) }; values.button = values.spinner = 0;
  const env = { night: values.toggle ? 1 : 0, wind: values.slider, bloom: values.checkbox ? 1 : 0, weather: 'clear', butterflies: values.stepper, timeScale: 1, pointer: null };
  const found = new Set(old?.found || []), told = new Set(old?.told || []), herd = [], eggs = [], seeds = [], banners = [], ul = document.getElementById('herd');
  let clock = 0, pairing = null, carrying = null, saveAt = 0, muted = !!old?.muted, lastSaid = 0, idleAt = 24, bannerAt = q.has('banner') ? 4 : 95, bannerSeen = 0, hintedDrop = false;
  const v = new THREE.Vector3(), say = (text, opt) => { lastSaid = clock; idleAt = clock + 26 + Math.random() * 18; guide.say(text, opt); }, common = g => nameOf(g).common;
  const snapshot = () => ({ animals: herd.map(a => ({ g: a.g, x: +a.x.toFixed(2), z: +a.z.toFixed(2) })), values: { ...values }, found: [...found], told: [...told], muted });
  const save = () => store.save(snapshot()); globalThis.window?.claude?.hot?.snapshot?.(snapshot);

  // ---- animals ----
  function add(g, x, z, { pop = false } = {}) {
    const c = createCreature(g); c.control.set(values[g.control]); scene.add(c.group);
    const a = { c, g, x, z, yaw: (Math.random() - .5) * .8, y: 0, vy: 0, mind: createMind(g), held: false, vel: new THREE.Vector3(), grow: new Spring(pop ? .15 : 1, 130, 9), get r() { return c.radius * .82; }, get stride() { return c.stride; } }; a.grow.to(1);
    const li = document.createElement('li'), b = document.createElement('button'); li.append(b); ul.append(li); a.button = b; b.addEventListener('focus', () => { hover = a; }); b.addEventListener('blur', () => { if (hover === a) hover = null; });
    b.addEventListener('click', () => { audio.wake(); pairing ? court(pairing, a) : tap(a); });
    b.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); const k = g.control, val = values[k]; if (k === 'slider') operate(k, clamp(val + d * .1, 0, 1), a); else if (k === 'stepper') operate(k, clamp(val + d, 0, 9), a); else if (k === 'radio') operate(k, clamp(val + d, 0, 2), a); else if (k === 'toggle' || k === 'checkbox') operate(k, d > 0, a); });
    herd.push(a); found.add(g.control + g.gait); census(); label(a); return a;
  }
  const label = a => { const k = a.g.control, val = values[k]; a.button.textContent = `${common(a.g)}, ${k === 'toggle' ? (val ? 'on, it is night' : 'off, it is day') : k === 'checkbox' ? (val ? 'checked' : 'unchecked') : k === 'slider' ? Math.round(val * 100) + '% wind' : k === 'radio' ? ['clear', 'rain', 'snow'][val] : k === 'stepper' ? val + ' butterflies' : k === 'input' ? 'says ' + (val || 'nothing') : 'press'}`; };
  const census = () => guide.setCensus({ count: herd.length, kinds: found.size, total: KINDS });
  function remove(a) { if (selected === a) { selected = null; guide.hide(); } if (pairing === a) endPairing(); for (const o of herd) if (o.mind.mate === a) { o.mind.mate = null; o.mind.state = 'idle'; o.mind.left = 1; } herd.splice(herd.indexOf(a), 1); a.button.parentNode.remove(); a.c.dispose(); if (hover === a) hover = null; census(); }

  // ---- operating a control changes the world ----
  const cleanWord = s => String(s).toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 10);
  let wordTimer = 0, freshWord = true; // the first key after picking the text field replaces its word, as if selected
  function operate(k, val, who, { quiet = false } = {}) {
    const was = values[k]; values[k] = k === 'input' ? String(val).slice(0, 10) : val; const same = was === values[k];
    herd.forEach(a => { if (a.g.control !== k) return; if (a === who) a.c.control.set(values[k]); else setTimeout(() => herd.includes(a) && a.c.control.set(values[k]), 90 + Math.random() * 260); label(a); }); // a kind agrees with itself, eventually
    if (selected?.g.control === k) guide.setValue(k === 'spinner' ? who?.c.control.value ?? val : values[k]);
    if (k === 'button') feed(who); if (k === 'input' && !same) { clearTimeout(wordTimer); wordTimer = setTimeout(() => { world.setWord(cleanWord(values.input)); audio.play('grow'); }, 220); }
    if (k === 'stepper' && !same) audio.play('tick', who?.g); else if (!quiet && !same && k !== 'button') audio.play('click', who?.g);
    if (!same || k === 'button') { if (!told.has(k)) { told.add(k); say(L.FIRST[k]); } else if (k === 'toggle' && val && !told.has('night')) { told.add('night'); say(L.NIGHT); } else if (clock - lastSaid > 16 && Math.random() < .35) say(pick(L.LATER[k])); }
    saveAt = clock + 1;
  }
  world.setWord(cleanWord(values.input));

  // ---- seed ----
  const seedMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 10, 8), new THREE.MeshPhysicalMaterial({ color: '#ffc531', roughness: .4, clearcoat: 1, emissive: '#ff9d00', emissiveIntensity: .25 }), 40), M = new THREE.Matrix4(); seedMesh.castShadow = true; seedMesh.frustumCulled = false; seedMesh.count = 0; scene.add(seedMesh);
  function throwSeed(x, z, y, n, out = 4.4) { for (let i = 0; i < n; i++) { if (seeds.length >= 40) seeds.shift(); const a = Math.random() * 6.28, s = out * (.4 + Math.random() * .6); seeds.push({ x, z, y, vx: Math.sin(a) * s, vy: 6 + Math.random() * 2.5, vz: Math.cos(a) * s * .8, down: false, gone: false, age: 0 }); } }
  function feed(a) { if (!a) return; audio.play('press', a.g); audio.play('seed'); throwSeed(a.x, a.z, a.y + a.c.height, 6); }
  function stepSeeds(dt) { for (let i = seeds.length; i--;) { const s = seeds[i]; s.age += dt; if (s.gone || s.age > 40) { seeds.splice(i, 1); continue; } if (!s.down) { s.vy -= 17 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.x = clamp(s.x, -halfW, halfW); s.z = clamp(s.z, FAR, NEAR); const g = world.heightAt(s.x, s.z) + .42; if (s.y < g && s.vy < 0) { s.y = g; if (s.vy < -2.4) { s.vy *= -.36; s.vx *= .5; s.vz *= .5; } else s.down = true; } } } seeds.forEach((s, i) => seedMesh.setMatrixAt(i, M.makeTranslation(s.x, s.y, s.z))); seedMesh.count = seeds.length; seedMesh.instanceMatrix.needsUpdate = true; }

  // ---- courtship ----
  function court(a, b) { endPairing(); if (a === b || !herd.includes(a) || !herd.includes(b)) return; if (herd.length + eggs.length >= CAP) { say(L.FULL); audio.voice(a.g, 'no'); return; } if (a.mind.mate || b.mind.mate) return;
    a.mind.mate = b; b.mind.mate = a; a.mind.state = b.mind.state = 'court'; a.mind.t = 0; a.c.emote('heart'); b.c.emote('heart'); audio.voice(a.g, 'love'); setTimeout(() => audio.voice(b.g, 'love'), 350); if (!told.has('court')) { told.add('court'); say(L.COURT); } }
  function stepCourt(a, dt) { const m = a.mind, b = m.mate; if (!b || m.t === undefined) return; if (Math.hypot(a.x - b.x, a.z - b.z) > (a.r + b.r) * 1.15) { m.wait = (m.wait || 0) + dt; if (m.wait > 9) part2(a, b); return; } m.t += dt; if (m.t > .9 && !m.kissed) { m.kissed = true; audio.play('heart'); world.burst('heart', v.set((a.x + b.x) / 2, a.y + 1.6, (a.z + b.z) / 2)); a.c.poke(); b.c.poke(); }
    if (m.t > 2.1) { const x = (a.x + b.x) / 2, z = clamp((a.z + b.z) / 2 + .7, FAR, NEAR); layEgg(a.g, b.g, x, z); part2(a, b); for (const o of [a, b]) { o.mind.scare = .5; o.mind.tx = x; o.mind.tz = z; } } }
  function part2(a, b) { for (const o of [a, b]) Object.assign(o.mind, { mate: null, state: 'idle', left: 2, t: undefined, kissed: false, wait: 0 }); }
  function layEgg(ga, gb, x, z) { const e = createEgg(ga, gb); e.group.position.set(x, world.heightAt(x, z) + .1, z); scene.add(e.group); eggs.push({ e, ga, gb, x, z, age: 0, r: .6 }); audio.play('egg'); world.burst('spark', v.set(x, e.group.position.y + .7, z)); say(told.has('egg') ? L.EGG[1] : L.EGG[0]); told.add('egg');
    const li = document.createElement('li'), b = document.createElement('button'); b.textContent = 'Egg. Tap to crack it'; li.append(b); ul.append(li); const me = eggs.at(-1); me.li = li; b.onclick = () => crack(me); }
  function crack(E) { if (E.hatching) return; audio.wake(); const n = E.e.tap(); audio.play('crack'); world.burst('shell', v.set(E.x, E.e.group.position.y + .8, E.z), { count: 3 + n }); if (n >= 3) { E.hatching = true; setTimeout(() => hatch(E), 420); } }
  function hatch(E) { const i = eggs.indexOf(E); if (i < 0) return; eggs.splice(i, 1); E.li.remove(); E.e.dispose(); const g = breed(E.ga, E.gb, Math.floor(Math.random() * 2 ** 31)), fresh = !found.has(g.control + g.gait); world.burst('shell', v.set(E.x, world.heightAt(E.x, E.z) + .8, E.z)); world.burst('spark', v); audio.play('hatch');
    const a = add(g, E.x, E.z, { pop: true }); a.yaw = 0; a.y = world.heightAt(a.x, a.z); a.vy = 5; a.air = true; a.c.emote('!'); setTimeout(() => audio.voice(g, 'eek'), 260); const name = common(g); say(L.fill(g.mutation ? L.MUTANT : fresh ? L.HATCH : L.HATCH_KNOWN, { name, gene: g.mutation })); select(a); save(); }

  // ---- the banner ----
  function invade(x, delay = 0, small = 1) { const z = -1.2, b = createBanner({ x, z, y: world.heightAt(x, z) + .1, delay, small: small * Math.min(1, halfW / 4.2) }); scene.add(b.group); b.x = x; b.z = z; b.r = 2.2; banners.push(b); b.items = [['Accept all cookies', 'accept'], ['Reject', 'reject']].map(([t, w]) => { const li = document.createElement('li'), k = document.createElement('button'); k.textContent = t; k.onclick = () => tapBanner(b, w); li.append(k); ul.append(li); return li; }); return b; }
  function tapBanner(b, what) { audio.wake(); const r = b.tap(what); if (r === 'dodge') { audio.play('dodge'); say(L.BANNER_REJECT[b.tries - 1]); } else if (r === 'die') { audio.play('fall'); say(L.BANNER_REJECT[2], { hold: 2600 }); } else if (r === 'accept') { audio.play('click'); if (banners.length < 3) { invade((b.x > 0 ? -1 : 1) * halfW * .55 * (banners.length > 1 ? -1 : 1), .3, .6); say(L.BANNER_ACCEPT); } else say(L.BANNER_ACCEPT_FULL); } else if (r) audio.play('stomp'); }

  // ---- the guide ----
  const guide = createGuide(document.getElementById('guide'), {
    onTune(g) { if (!selected) return; selected.g = g; selected.c.setGenome(g); audio.play('tick', g); saveAt = clock + 1; },
    onOperate(val) { audio.wake(); const a = selected; if (!a) return; if (a.g.control === 'button') { a.c.control.press(); operate('button', a.c.control.value, a); } else if (a.g.control === 'spinner') { a.c.control.set(val); operate('spinner', val, a); } else operate(a.g.control, val, a); },
    onPair(on) { audio.wake(); if (!on) return endPairing(); if (herd.length + eggs.length >= CAP) { say(L.FULL); return; } pairing = selected; guide.setPairing(true); for (const o of herd) if (o !== pairing) { o.c.emote('?'); o.mind.wake = 6; } },
    onRelease() { const a = selected; if (!a) return; say(L.fill(L.RELEASE, { name: common(a.g) })); audio.voice(a.g, 'yes'); world.burst('spark', v.set(a.x, a.y + .8, a.z)); world.burst('dust', v); guide.hide(); remove(a); save(); },
    onClose() { selected = null; }, onMute() { muted = !muted; audio.wake(); audio.mute(muted); guide.setMuted(muted); save(); },
    onReset() { guide.hide(); for (const a of [...herd]) remove(a); for (const E of eggs.splice(0)) { E.e.dispose(); E.li.remove(); } for (const b of banners.splice(0)) { b.dispose(); b.items.forEach(i => i.remove()); } seeds.length = 0; found.clear(); told.clear(); Object.assign(values, { toggle: false, slider: .35, checkbox: true, button: 0, radio: 0, spinner: 0, stepper: 3, input: 'FERAL' }); world.setWord('FERAL'); settle(); save(); },
  });
  audio.mute(muted); guide.setMuted(muted);
  function endPairing() { pairing = null; guide.setPairing(false); }
  function select(a) { selected = a; freshWord = true; guide.show(a.g, { value: a.g.control === 'spinner' ? a.c.control.value : values[a.g.control] }); }
  function tap(a, hit) {
    const k = a.g.control; a.c.poke(); a.mind.wake = 8; a.mind.state = 'idle'; a.mind.left = 3; let val = values[k]; const local = hit ? a.c.group.worldToLocal(v.copy(hit.point)).x / a.c.radius : 0;
    if (k === 'toggle' || k === 'checkbox') val = !val; else if (k === 'radio') val = hit && Math.abs(local) > .25 ? (local < 0 ? 0 : 2) : hit ? 1 : (val + 1) % 3; else if (k === 'stepper') val = clamp(val + (hit && local < 0 ? -1 : 1), 0, 9); else if (k === 'slider') val = hit && hit.object.userData.part === 'control' ? clamp(local / 1.3 + .5, 0, 1) : val; else if (k === 'spinner') { a.c.control.press(); val = a.c.control.value; } else if (k === 'button') { a.c.control.press(); val = a.c.control.value; }
    if (k !== 'input' && !(k === 'slider' && val === values.slider)) operate(k, val, a); audio.voice(a.g, 'hm'); if (selected !== a) select(a);
  }

  // ---- hands ----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit3 = new THREE.Vector3(), touches = new Map(); let hover = null, press = null, pointerOn = false, fast = 0, px = 0, pz = 0, pinch = 0;
  const cast = e => { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, camera); };
  const ground = () => { const h = ray.intersectObjects(world.groundMeshes, false)[0]; return h ? hit3.copy(h.point) : null; };
  function what(e) { cast(e); const roots = [...herd.filter(a => a !== carrying).map(a => a.c.group), ...eggs.map(E => E.e.group), ...banners.map(b => b.group)], h = ray.intersectObjects(roots, true).find(h => h.object.visible); if (!h) return null; const u = h.object.userData; if (u.banner) return { banner: u.banner, part: u.hit, h }; if (u.creature) return { a: herd.find(a => a.c === u.creature), part: u.part, h }; return { egg: eggs.find(E => { let o = h.object; while (o) { if (o === E.e.group) return true; o = o.parent; } }), h }; }
  const DRAGS = { slider: 1, toggle: 1, radio: 1, stepper: 1, spinner: 1 };
  canvas.addEventListener('pointerdown', e => { audio.wake(); touches.set(e.pointerId, e); if (touches.size === 2) { press = null; if (carrying) drop(); const [a, b] = [...touches.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / zoom.t; return; } if (touches.size > 2) return; document.activeElement?.blur?.(); canvas.setPointerCapture(e.pointerId); press = { x: e.clientX, y: e.clientY, lx: e.clientX, on: what(e), mode: null, o: orbit.t }; pointerOn = true; });
  canvas.addEventListener('pointermove', e => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, e); if (touches.size === 2) { const [a, b] = [...touches.values()]; zoom.to(clamp(Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch, .85, 2.4)); return; }
    cast(e); const g = ground(); if (g) { pointerOn = true; env.pointer = (env.pointer || new THREE.Vector3()).copy(g); }
    if (!press) { if (e.pointerType === 'mouse') { const w = what(e), a = w?.a || null; if (a !== hover) { hover = a; if (a) audio.play('tick', a.g); } canvas.className = w ? 'grab' : ''; } return; }
    const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y), on = press.on;
    if (!press.mode && moved > (e.pointerType === 'touch' ? 11 : 6)) { press.mode = on?.a && on.part === 'control' && DRAGS[on.a.g.control] && Math.abs(e.clientX - press.x) > Math.abs(e.clientY - press.y) * .8 ? 'operate' : on?.a ? 'carry' : on ? 'none' : 'orbit'; if (press.mode === 'carry') lift(on.a); press.lx = e.clientX; canvas.className = 'grabbing'; }
    if (press.mode === 'operate') { const a = on.a, k = a.g.control, wpx = a.c.radius * 1.3 * innerHeight * camera.zoom / (2 * Math.tan(Math.PI / 12) * dist); a.c.control.drag((e.clientX - press.lx) / wpx); press.lx = e.clientX; const val = a.c.control.value; a.mind.wake = 6; a.mind.state = 'idle'; a.mind.left = 3; if (val !== values[k]) { const steps = k === 'slider' && Math.floor(val * 12) !== Math.floor(values[k] * 12); operateDragged(k, val, a); if (steps) audio.play('tick', a.g); } }
    if (press.mode === 'orbit') orbit.to(clamp(press.o - (e.clientX - press.x) / innerWidth * 1.5, -.75, .75));
  });
  function operateDragged(k, val, a) { operate(k, val, a, { quiet: k === 'slider' || k === 'spinner' }); }
  const up = e => { touches.delete(e.pointerId); if (e.pointerType === 'touch') { env.pointer = null; pointerOn = false; } canvas.className = ''; if (!press) return; const p = press; press = null; if (carrying) return drop(); if (p.mode || e.type === 'pointercancel') { if (p.mode === 'operate') select(p.on.a); return; } const on = p.on;
    if (on?.banner) tapBanner(on.banner, on.part); else if (on?.egg) crack(on.egg); else if (on?.a && pairing) { if (on.a !== pairing) court(pairing, on.a); } else if (on?.a) tap(on.a, on.h); else if (pairing) endPairing(); else if (selected) { selected = null; guide.hide(); } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', e => { if (!press) { env.pointer = null; hover = null; } });
  canvas.addEventListener('wheel', e => { e.preventDefault(); zoom.to(clamp(zoom.t * Math.exp(-e.deltaY * .0012), .85, 2.4)); }, { passive: false });
  addEventListener('keydown', e => { if (e.target.matches?.('input, textarea, button, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'Escape') { if (pairing) endPairing(); else { selected = null; guide.hide(); } return; }
    if (selected?.g.control === 'input') { if (e.key === 'Backspace') { freshWord = false; operate('input', values.input.slice(0, -1), selected); } else if (/^[a-z0-9 ]$/i.test(e.key)) { e.preventDefault(); operate('input', ((freshWord ? '' : values.input) + e.key.toUpperCase()).slice(0, 10), selected); freshWord = false; } } });
  function lift(a) { if (a.mind.mate) part2(a, a.mind.mate); carrying = a; a.held = true; a.carry = { x: new Spring(a.x, 210, 20), y: new Spring(a.y, 170, 17), z: new Spring(a.z, 210, 20) }; audio.play('pick', a.g); audio.voice(a.g, 'eek'); a.c.emote('!'); if (!told.has('carry')) { told.add('carry'); say(L.fill(L.CARRY[0], { name: common(a.g) })); } else if (!hintedDrop) { hintedDrop = true; say(L.DROP_HINT); } }
  const under = a => { let best = null, bd = 1.9; for (const o of herd) if (o !== a) { const d = Math.hypot(o.x - a.x, o.z - a.z); if (d < bd) { bd = d; best = o; } } return best; };
  function drop() { const a = carrying; carrying = null; a.held = false; a.air = true; a.vy = Math.min(3, a.vel.y); const o = under(a); if (o) { a.love = o; } a.vel.set(0, 0, 0); }

  // ---- population ----
  const NEAR = innerWidth < innerHeight ? 7.6 : 5.6, FAR = -4.6;
  function settle() { const spots = [[-.72, 2.6], [.02, 4.4], [.74, 2.4], [-.36, -.2], [.4, -.4], [-.82, -2.8], [.86, -2.6], [.02, -3.6]]; CONTROLS.forEach((c, i) => add(pureBred(c, Math.floor(Math.random() * 1e9)), spots[i][0] * halfW, spots[i][1])); }
  if (old?.animals?.length) for (const o of old.animals.slice(0, CAP)) { try { add(o.g, clamp(o.x, -halfW, halfW), o.z); } catch (err) { console.warn('A saved animal could not be revived', err); } } if (!herd.length) settle();

  // ---- time ----
  const actors = [], ctx = { look: null, speed: 0, turn: 0, night: 0, held: false, vel: null, mood: 'calm' }, lookAt = new THREE.Vector3(), solid = []; let spinShown = 0;
  function step(dt) {
    clock += dt; const e1 = r => 1 - Math.exp(-dt * r); env.night += ((values.toggle ? 1 : 0) - env.night) * e1(2.2); env.bloom += ((values.checkbox ? 1 : 0) - env.bloom) * e1(2.4); env.wind = values.slider; env.weather = ['clear', 'rain', 'snow'][values.radio]; env.butterflies = values.stepper;
    let spin = 0; for (const a of herd) if (a.g.control === 'spinner') spin = Math.max(spin, a.c.control.value); env.timeScale += (1 + spin * 7 - env.timeScale) * e1(5);
    const p = env.pointer; let moving = 0; if (p) { moving = Math.hypot(p.x - px, p.z - pz) / dt; px = p.x; pz = p.z; } fast += ((moving > 9 && !press ? 1 : 0) - fast) * e1(8); const ptr = p && pointerOn ? { x: p.x, z: p.z, fast: fast > .5 } : null;
    solid.length = 0; for (const o of world.obstacles) solid.push(o); for (const E of eggs) solid.push(E); for (const b of banners) if (b.group.visible) solid.push(b);
    const bounds = { night: env.night, halfW, near: NEAR, far: FAR }; actors.length = 0;
    for (const a of [...herd]) {
      const g = world.heightAt(a.x, a.z); let mood = 'calm'; const ox = a.x, oz = a.z, oy = a.y;
      if (a.held) { const c = a.carry; if (p) { c.x.to(clamp(p.x, -9, 9)); c.z.to(clamp(p.z + .8, -7, 8)); } a.x = c.x.step(dt); a.z = c.z.step(dt); c.y.to(world.heightAt(a.x, a.z) + 1.5); a.y = c.y.step(dt); a.vel.set((a.x - ox) / dt, (a.y - oy) / dt, (a.z - oz) / dt); a.yaw *= 1 - e1(4); mood = 'scared'; const o = under(a); if (o) { mood = 'love'; o.flirt = .3; } }
      else if (a.air) { a.vy -= 26 * dt; a.y += a.vy * dt; if (a.y <= g) { a.y = g; a.air = false; a.c.land(); audio.play('land', a.g); world.burst('dust', v.set(a.x, g + .2, a.z)); a.mind.wake = 6; if (a.love && herd.includes(a.love)) court(a, a.love); a.love = null; for (const o of herd) if (o !== a && !o.mind.mate && o.g.nerve > .55 && Math.hypot(o.x - a.x, o.z - a.z) < 3) { o.mind.scare = .5; o.mind.tx = a.x; o.mind.tz = a.z; o.c.emote('!'); } } }
      else { mood = think(a, dt, bounds, herd, seeds, a === press?.on?.a ? null : ptr, solid); a.y = world.heightAt(a.x, a.z); if (a.mind.startled) { a.mind.startled = false; a.c.emote('!'); audio.voice(a.g, 'eek'); }
        if (a.mind.eat) { const s = a.mind.eat; a.mind.eat = null; if (!s.gone) { s.gone = true; audio.play('munch', a.g); world.burst('crumb', v.set(s.x, s.y, s.z), { count: 5 }); a.c.poke(); } }
        if (a.flirt > 0) { a.flirt -= dt; mood = 'love'; } else if (a === selected && mood === 'calm') mood = 'curious'; if (a.mind.state === 'court' && a.mind.t !== undefined) stepCourt(a, dt); if (mood === 'asleep' && Math.random() < dt * .12) a.c.emote('zzz'); }
      const grow = a.grow.step(dt); a.c.group.position.set(a.x, a.y, a.z); a.c.group.rotation.y = a.yaw; a.c.group.scale.setScalar(Math.max(.05, grow)); a.c.highlight(a === hover || a === selected || a === pairing || a.flirt > 0);
      ctx.look = null; if (carrying && a !== carrying) ctx.look = lookAt.set(carrying.x, carrying.y + .6, carrying.z); else if (eggs.length && Math.hypot(eggs[0].x - a.x, eggs[0].z - a.z) < 5) ctx.look = lookAt.set(eggs[0].x, eggs[0].e.group.position.y + .5, eggs[0].z); else if (ptr && (a === hover || a === selected || Math.hypot(ptr.x - a.x, ptr.z - a.z) < 5)) ctx.look = lookAt.set(ptr.x, world.heightAt(ptr.x, ptr.z) + .4, ptr.z + .6);
      ctx.speed = a.held || a.air ? 0 : a.mind.speed; ctx.turn = a.mind.turn; ctx.night = env.night; ctx.held = a.held; ctx.vel = a.held ? a.vel : null; ctx.mood = mood; a.c.update(dt, clock, ctx); if (!a.held && !a.air) actors.push({ x: a.x, z: a.z, r: a.r * 1.15 });
    }
    for (const E of [...eggs]) { E.age += dt; E.e.update(dt, clock); actors.push({ x: E.x, z: E.z, r: .7 }); if (E.age > 24 && !E.hatching && Math.floor(E.age - dt) !== Math.floor(E.age) && Math.floor(E.age) % 3 === 0) crackQuiet(E); }
    for (const b of [...banners]) { const ev = b.update(dt, env.night); if (b.group.visible) actors.push({ x: b.x, z: b.z, r: 2.3 }); if (ev === 'land') { audio.play('stomp'); world.burst('dust', v.set(b.x, b.group.position.y + .3, b.z + .6), { count: 26, spread: 2.4, scale: 1.8 }); for (const a of herd) if (!a.held) { a.mind.scare = 1.2; a.mind.tx = b.x; a.mind.tz = b.z; a.c.emote('!'); } } if (ev === 'burst') { b.items.forEach(i => i.remove()); b.dispose(); banners.splice(banners.indexOf(b), 1); audio.play('stomp'); audio.play('seed'); world.burst('crumb', v.set(b.x, b.group.position.y + .6, b.z), { count: 40, spread: 2 }); throwSeed(b.x, b.z, b.group.position.y + .8, 22, 6); } }
    stepSeeds(dt);
    if (clock > bannerAt && !banners.length && !pairing && !carrying && !eggs.length) { bannerSeen++; bannerAt = clock + 240 + bannerSeen * 200; invade(0); say(L.BANNER); }
    if (clock > idleAt && !selected && herd.length && !banners.length) say(L.fill(pick(L.IDLE), { name: common(pick(herd).g) }));
    if (selected?.g.control === 'spinner') { const s = selected.c.control.value; if (Math.abs(s - spinShown) > .01) { spinShown = s; guide.setValue(s); } }
    if (saveAt && clock > saveAt) { saveAt = 0; save(); }
    offX.to(guide.insets.right / 2); offY.to(guide.insets.bottom / 2); place(dt); world.update(dt, clock, env, actors); audio.update(clock, env);
  }
  function crackQuiet(E) { const n = E.e.tap(); audio.play('crack'); if (n >= 3) { E.hatching = true; setTimeout(() => hatch(E), 420); } }

  // ---- frame, and a quiet step down if this machine is struggling ----
  let last = 0, frames = 0, spent = 0, level = q.get('q') === '0' ? 1 : 0;
  function frame(now) { requestAnimationFrame(frame); const dt = clamp((now - last) / 1000, .001, .05), real = now - last; last = now; step(dt); renderer.render(scene, camera);
    if (q.has('q') || document.hidden || real > 400) return; frames++; spent += real; if (frames < 90) return; const ms = spent / frames; frames = spent = 0; if (clock < 3) return; if (ms > 24 && level < 3) { level++; if (level === 1) world.setQuality(0); else { ratio = Math.max(1, ratio * .7); fit(); } } }
  const run = s => { for (let t = 0; t < s; t += 1 / 30) step(1 / 30); renderer.render(scene, camera); };
  window.feral = { step, run, herd, eggs, seeds, banners, values, env, operate, court, invade, select, tap, lift, drop, breed, camera, renderer, guide, snapshot, add, remove, get carrying() { return carrying; } }; // for the console, and for tests
  addEventListener('pagehide', save);
  const ready = document.fonts ? Promise.race([document.fonts.load('700 20px "Baloo 2"').catch(() => {}), new Promise(r => setTimeout(r, 1200))]) : Promise.resolve();
  ready.then(() => { step(1 / 60); renderer.render(scene, camera); const s = document.getElementById('splash'); s.classList.add('gone'); setTimeout(() => s.remove(), 900); last = performance.now(); if (!q.has('manual')) requestAnimationFrame(frame); });
}

const hot = window.claude?.hot; hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
