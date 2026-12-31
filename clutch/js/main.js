// Boots Saltgate, wires the match to the picture, the hands and the sound, and runs the loop. The simulation knows nothing of any of this.
import * as THREE from 'three';
import { createLayout } from './layout.js'; import { createCtx } from './core/ctx.js'; import { TIERS, pickTier, forPhone, isPhone } from './core/quality.js'; import { createMatch } from './sim/match.js';
import { createSettings } from './ui/settings.js'; import { createHud } from './ui/hud.js'; import { createInput } from './ui/input.js'; import { createScreens } from './ui/screens.js'; import { createBuy } from './ui/buy.js'; import { createAssist, vfov } from './ui/logic.js';
import { patchChunks, createLight } from './world/light.js'; import { createPost } from './world/post.js'; import { createMap } from './world/map.js'; import { createFx } from './world/fx.js';
import { createGuns } from './actors/guns.js'; import { createViewmodel } from './actors/viewmodel.js'; import { createSoldiers } from './actors/soldier.js'; import { createAudio } from './audio.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search), clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), D = Math.PI / 180;
const settings = createSettings(), layout = createLayout(), stage = $('stage'), forced = Q.get('tier'); let match = null, S = null, assist = null, W = null, playing = false, outro = -1;

// ---------- pages, thumbs and sound come up first, so there is something to touch while the town is built
const audio = createAudio(); audio.setVolume(settings.volume); audio.setMuted(settings.muted); audio.preload(); audio.place?.(layout);
const act = (n, v) => ({ esc: () => buy.isOpen ? buy.close() : hud.mapOn ? hud.map(false) : screens.current ? screens.back() : pause(), unlocked: () => playing && pause(), mute: () => settings.set('muted', !settings.muted), buy: () => playing && buy.toggle(), best: () => buy.best(), again: () => buy.again(), map: () => { hud.map(); audio.ui('map'); }, scores: () => hud.scores(v),
  ready: () => match?.setReady(), slot: () => input.pick(v.slot, v.nade), spectate: () => match?.spectate(v), use: takeOver, nav: () => (buy.isOpen ? buy : screens).nav(v), detent: () => audio.ui('tick') })[n]?.();
const hud = createHud($('hud'), layout, { onAction: act, settings }), input = createInput(stage, { layer: $('thumbs'), settings, onAction: act, layout });
const buy = createBuy(document.body, { settings, icons: hud.icons, onBuy: id => match.buy(S.human, id), onSound: n => audio.ui(n), onToggle: v => { input.free = v; input.menuKeys = v ? c => buy.key(c) : null; } });
const play = () => { screens.show(null); playing = true; input.enabled = true; input.lock(); audio.setScene('play'); }, halt = scene => { if (buy.isOpen) buy.close(); playing = false; input.enabled = false; audio.setScene(scene); };
const pause = () => { if (!playing) return; halt('menu'); screens.show('pause', { state: S }); };
const fresh = o => { match = createMatch(layout, { seed: Date.now() % 1e6 | 0, side: settings.side, name: settings.name || 'You', difficulty: settings.difficulty, ...o }); S = match.state; assist = createAssist(match.world); audio.setSight(match.world.clear); outro = -1; hud.reset(); input.setLook(S.players[S.human].yaw); W?.dress(); };
function takeOver() { if (!S?.canTakeOver) return; const r = match.takeOver(S.spec); if (r.ok) { input.setLook(r.yaw, r.pitch); W.cam.cut = true; } }
const screens = createScreens($('screens'), { settings, icons: hud.icons, onSound: n => audio.ui(n), onStart: o => { audio.start(); fresh(o); play(); }, onResume: () => { audio.start(); play(); }, onRestart: o => { audio.start(); fresh({ side: o.side || settings.side }); play(); }, onQuit: () => { halt('menu'); match = S = null; hud.reset(); screens.show('title'); },
  onSettings(k, v) { if (k === 'volume') audio.setVolume(v); if (k === 'muted') audio.setMuted(v); if (k === 'quality' && W && tierFor(W.auto) !== W.tier) { if (!playing) setTimeout(() => location.reload(), 300); } } });
const tierFor = auto => forced || (settings.quality === 'auto' ? auto : settings.quality); screens.show('title');

// ---------- the town
async function build() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false }), auto = pickTier(renderer.getContext()), tier = tierFor(auto), q = forPhone(TIERS[tier]);
  stage.append(renderer.domElement); renderer.shadowMap.enabled = true; renderer.info.autoReset = false; patchChunks();
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(74, 1, .04, 400), ctx = createCtx({ renderer, scene, camera, layout, quality: q, onProgress: (a, b) => screens.progress(a, Math.max(b, 110)) });
  const light = ctx.light = await createLight(ctx); scene.add(light.group);
  const guns = createGuns(ctx), soldiers = createSoldiers(ctx, guns), fx = ctx.fx = createFx(ctx), vm = createViewmodel(ctx, guns); scene.add(fx.group); vm.scene.add(fx.overlayGroup); fx.setGuns(guns);
  const [map] = await Promise.all([createMap(ctx), guns.ready, soldiers.ready, fx.ready, vm.ready]); scene.add(map.group); light.bakeShadows(map.group);
  const men = {}; for (const side of ['atk', 'def']) for (let look = 0; look < 5; look++) { const m = men[side + look] = soldiers.make({ side, look }); scene.add(m.object); m.object.visible = false; } await Promise.all(Object.values(men).map(m => m.ready)); await vm.prewarm();
  const post = createPost(ctx), w = { tier, auto, ctx, renderer, scene, camera, light, guns, fx, vm, map, men, post, dpr: Math.min(devicePixelRatio || 1, q.dpr), cam: { cut: true, roll: 0, drop: 0, yaw: 0, pitch: 0, who: -1, zoom: 1 }, hurt: 0, veil: 1 };
  w.size = () => { const a = innerWidth, b = innerHeight; camera.aspect = a / b; camera.updateProjectionMatrix(); renderer.setPixelRatio(w.dpr); renderer.setSize(a, b); post.setSize(a, b, w.dpr); }; w.size(); let shape = ''; addEventListener('resize', () => { const s = innerWidth + 'x' + innerHeight; if (s !== shape) { shape = s; w.size(); } });
  w.dress = () => { fx.clear(); fx.setWorld(match.world); w.cam.cut = true; w.hurt = 0; w.veil = 1; vm.setSide(S.players[S.me].side, S.players[S.me].look); };
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); window.FREEZE = true; halt('menu'); let n = 0; try { n = +sessionStorage.getItem('clutch:lost') || 0; sessionStorage.setItem('clutch:lost', n + 1); } catch { n = 9; } if (n < 2) setTimeout(() => location.reload(), 500); });
  return w;
}

// ---------- what the match says, as sound and dust
const helpers = { S: null, me: -1, firstPerson: true, viewmodel: null, muzzle(id, out) { const m = manOf(S.players[id]); if (!m?.object.visible) return false; m.muzzle(out); return true; }, eject(id, out, vel) { const m = manOf(S.players[id]); if (!m?.object.visible) return false; m.eject(out, vel); return true; } }, manOf = p => W.men[p.side + p.look];
function tell(e) {
  const { fx, vm, men, cam } = W; hud.event(e, S); audio.event(e, S); fx.event(e, helpers); vm.event(e); if (e.id != null) for (const k in men) men[k].event(e);
  if (e.type === 'hurt' && e.id === S.me) W.hurt = Math.min(.65, W.hurt + .12 + e.dmg * .008);
  if (e.type === 'land' && e.id === S.me) cam.dropV = -Math.min(2.2, .5 + (e.drop || 0) * .5);
  if (e.type === 'exploded') { const p = S.players[S.me], d = Math.hypot(p.x - e.x, p.z - e.z); cam.shake = Math.max(cam.shake || 0, clamp(1.3 - d / 60, .25, 1)); }
  if (e.type === 'boom' && e.kind === 'he') cam.shake = Math.max(cam.shake || 0, clamp(.7 - Math.hypot(cam.x - e.x, cam.z - e.z) / 16, 0, .6));
  if (e.type === 'half') { input.enabled = false; if (buy.isOpen) buy.close(); screens.show('half', { state: S }); }
  if (e.type === 'roundStart') { if (screens.current === 'half') { screens.show(null); input.enabled = true; } const p = S.players[S.me]; input.setLook(p.yaw, 0); cam.cut = true; W.veil = 1; vm.setSide(p.side, p.look); if (S.round > 1 && playing) input.lock(); }
  if (e.type === 'matchEnd') outro = 2.6;
  if (e.type === 'takeover') vm.setSide(S.players[e.id].side, S.players[e.id].look);
}

// ---------- the eyes
const fwd = new THREE.Vector3(), at = new THREE.Vector3(), swing = { dyaw: 0, dpitch: 0 }; let lastYaw = 0, lastPitch = 0;
const lens = h43 => { const v = vfov(h43), a = W.camera.aspect; return a >= 1.2 ? v : 2 * Math.atan(Math.tan(v * D / 2) * Math.min(1.45, Math.pow(1.2 / a, .5))) / D; };
function aim(c, yaw, pitch, roll = 0) { fwd.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); c.lookAt(at.copy(c.position).add(fwd)); if (roll) c.rotateZ(roll); }
function look(dt) {
  const { camera, cam } = W, me = S.players[S.me], watching = !me.alive && S.spec != null, p = watching ? S.players[S.spec] : me, a = match.alpha, q = p.prev || p, far = Math.abs(p.x - q.x) + Math.abs(p.z - q.z) > 3 ? 1 : a;
  if (cam.who !== p.id) { cam.who = p.id; cam.cut = true; } const x = mix(q.x ?? p.x, p.x, far), y = mix(q.y ?? p.y, p.y, far), z = mix(q.z ?? p.z, p.z, far), ey = mix(q.eyeY ?? p.eyeY, p.eyeY, far); let yaw, pitch;
  if (watching) { cam.yaw = cam.cut ? p.yaw : cam.yaw + wrap(p.yaw - cam.yaw) * (1 - Math.exp(-16 * dt)); cam.pitch = cam.cut ? p.pitch : damp(cam.pitch, p.pitch, 16, dt); yaw = cam.yaw; pitch = cam.pitch; } else { yaw = input.look.yaw; pitch = input.look.pitch; }
  yaw -= p.punch.yaw * D; pitch += p.punch.pitch * D; const still = settings.reduceMotion, dead = !p.alive;
  cam.dropV = (cam.dropV || 0) + (-cam.drop * 260 - (cam.dropV || 0) * 22) * dt; cam.drop = still ? 0 : clamp(cam.drop + cam.dropV * dt, -.16, .05); if (cam.cut) cam.drop = cam.dropV = 0;
  const strafe = still || dead ? 0 : clamp((-p.vx * Math.cos(yaw) + p.vz * Math.sin(yaw)) / 6, -1, 1); cam.roll = damp(cam.roll, dead ? .5 : strafe * -.008, dead ? 5 : 8, dt); if (cam.cut) cam.roll = 0; cam.low = dead ? damp(cam.low || 0, 1, 5, dt) : 0;
  cam.shake = Math.max(0, (cam.shake || 0) - dt * .8); const k = still ? 0 : cam.shake ** 2 * .035, t = S.t; cam.x = x; cam.z = z; camera.position.set(x, y + mix(ey, .32, cam.low) + cam.drop, z); aim(camera, yaw + Math.sin(t * 43) * k, clamp(pitch + Math.sin(t * 37 + 1) * k, -1.55, 1.55), cam.roll + Math.sin(t * 29) * k);
  const zoom = p.scope === 2 ? .2 : p.scope === 1 ? .44 : 1; cam.zoom = cam.cut ? zoom : damp(cam.zoom, zoom, 28, dt); const f = 2 * Math.atan(Math.tan(lens(settings.fov) * D / 2) * cam.zoom) / D; if (Math.abs(camera.fov - f) > .01) { camera.fov = f; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(); swing.dyaw = cam.cut ? 0 : wrap(yaw - lastYaw); swing.dpitch = cam.cut ? 0 : pitch - lastPitch; lastYaw = yaw; lastPitch = pitch; cam.cut = false; return p;
}
// behind the title: a slow walk of the eye through the empty town
const TOUR = [[[-.5, 1.7, 11.5], [0, 2.4, -8]], [[25.5, 3.3, -16.5], [16, 3.6, -23.5]], [[30, 1.7, 15], [30.5, 2.2, -6]], [[-10, 1.7, 14.4], [2, 2.2, 12]]]; let tour = 0;
function title(dt) { tour += dt; const [a, b] = TOUR[Math.floor(tour / 24) % TOUR.length], k = tour % 24 / 24, c = W.camera, f = lens(80); c.position.set(a[0] + (b[0] - a[0]) * .14 * k + Math.sin(tour * .2) * .25, a[1] + Math.sin(tour * .31) * .05, a[2] + (b[2] - a[2]) * .14 * k); if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); } c.lookAt(b[0] + Math.sin(tour * .13) * 1.4, b[1], b[2]); c.updateMatrixWorld(); }

const feet = [], V = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, eyeY: 1.63 }, used = new Set();
function men(dt, p) {
  const { camera, light } = W, a = match.alpha; feet.length = 0; used.clear();
  for (const q of S.players) { const m = manOf(q), o = q.prev || q, k = Math.abs(q.x - (o.x ?? q.x)) + Math.abs(q.z - (o.z ?? q.z)) > 3 ? 1 : a; used.add(m); m.object.visible = q !== p;
    V.x = mix(o.x ?? q.x, q.x, k); V.y = mix(o.y ?? q.y, q.y, k); V.z = mix(o.z ?? q.z, q.z, k); V.yaw = q === S.players[S.me] && q.alive ? input.look.yaw : o.yaw == null ? q.yaw : o.yaw + wrap(q.yaw - o.yaw) * k; V.pitch = o.pitch == null ? q.pitch : mix(o.pitch, q.pitch, k); V.eyeY = q.eyeY; m.set(q, V); if (q !== p) { m.update(dt, camera); if (q.alive) feet.push({ x: V.x, y: V.y, z: V.z }); } }
  for (const k in W.men) if (!used.has(W.men[k])) W.men[k].object.visible = false; light.setBodies(feet);
}

// ---------- frame rate: resolution breathes, nothing else does
const pace = { acc: 0, n: 0, wait: 3 };
function breathe(ms, dt) { pace.wait -= dt; if (pace.wait > 0 || document.hidden) return; pace.acc += ms; if (++pace.n < 50) return; const avg = pace.acc / pace.n, max = Math.min(devicePixelRatio || 1, W.ctx.quality.most); pace.acc = pace.n = 0; let d = W.dpr;
  if (pace.from) { const f = pace.from; pace.from = null; if (avg > f.avg * .93) { pace.fixed = true; W.dpr = f.d; W.size(); pace.wait = 2.5; return; } } if (pace.fixed) return;   // a phone saving its battery draws thirty whatever you ask: fewer pixels did not help, so take them back
  if (avg > 21) { pace.from = { avg, d }; d *= .84; } else if (avg < 17.4 && d < max && !pace.dropped) d = Math.min(max, d * 1.12); d = clamp(d, .55, max); if (Math.abs(d - W.dpr) > .03) { if (d < W.dpr) pace.dropped = true; W.dpr = d; W.size(); pace.wait = 2.5; } }

function step(dt) {
  const { ctx, camera, light, map, fx, vm, post, renderer } = W; renderer.info.reset(); ctx.u.time.value += dt; const F = post.fx, inGame = !!match && screens.current !== 'title'; hud.visible = inGame && (playing || screens.current === 'pause');
  if (!inGame) { for (const k in W.men) W.men[k].object.visible = false; title(dt); map.update(dt, camera); light.setBodies([]); light.update(dt, camera, camera.position); F.flash = F.hurt = F.low = F.dead = 0; F.fade = Math.max(0, F.fade - dt); vm.update(dt, null, null, swing, 0); post.render(dt); audio.update(dt, { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: 0 }); return; }
  helpers.S = S; helpers.viewmodel = vm; const mine = S.players[S.me];
  if (playing) { const cmd = input.read(dt, mine, assist(S, mine, input.look, dt)); if (cmd.inspect) vm.inspect(); match.step(dt, cmd); helpers.me = mine.alive ? S.me : S.spec ?? -1; for (const e of match.drain()) tell(e); if (outro > 0 && (outro -= dt) <= 0) { halt('over'); screens.show('end', { state: S, boast: hud.recap.boast(S) }); } } else input.read(dt, mine);
  const live = playing ? dt : 0, p = look(dt); helpers.me = p.id; men(live, p); map.update(dt, camera); light.update(dt, camera, camera.position);
  if (vm.side !== p.side + p.look) { vm.side = p.side + p.look; vm.setSide(p.side, p.look); } vm.update(live, p.alive ? p : null, S, swing, match.alpha); fx.update(live, S, camera, match.alpha, helpers);
  W.hurt = Math.max(0, W.hurt - dt * 1.1); W.veil = Math.max(0, W.veil - dt * 3); F.flash = p.blind.k; F.calm = settings.gentleFlash ? 1 : 0; F.hurt = W.hurt; F.low = damp(F.low, p.alive && p.hp < 30 ? 1 - p.hp / 40 : 0, 4, dt); F.dead = damp(F.dead, mine.alive ? 0 : S.spec == null ? 1 : .15, 5, dt); F.fade = W.veil;
  post.render(dt, { scene: vm.scene, camera: vm.camera }); hud.update(S, p.id, dt, camera); buy.update(S, S.human, dt); input.update(S);
  audio.update(live || dt, { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: lastYaw, S, blind: p.blind.k });
}
let last = 0; function frame(now) { requestAnimationFrame(frame); const ms = clamp(now - last, 0, 250); last = now; if (window.FREEZE) return; step(Math.min(.1, ms / 1000)); breathe(ms, ms / 1000); }

async function start() {
  try { W = await build(); } catch (e) { console.error(e); const b = document.querySelector('.title .play b'); if (b) b.textContent = 'This browser could not open the town. It needs WebGL 2.'; return; }
  // draw everything once behind the title, so the first fight does not stop to compile
  fresh({}); for (const k in W.men) W.men[k].object.visible = true; W.fx.prewarm(W.renderer, W.camera); step(.016); screens.show(null); step(.016); try { await W.renderer.compileAsync(W.scene, W.camera); await W.renderer.compileAsync(W.vm.scene, W.vm.camera); } catch {} step(.016); match = S = null; screens.show('title'); step(.016);
  screens.ready(); last = performance.now(); requestAnimationFrame(frame); window.ready = true;
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); if (isPhone()) for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
window.T = { get match() { return match; }, get S() { return S; }, get W() { return W; }, input, settings, screens, hud, buy, audio, layout, step, play, pause, fresh, THREE };
const hot = window.claude?.hot; hot?.ready ? hot.ready(start) : start();
