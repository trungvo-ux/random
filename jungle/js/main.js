// Boots the jungle, wires the simulation to the picture and the sound, and runs the loop.
import * as THREE from 'three';
import { createLayout, smooth } from './layout.js'; import { createCtx } from './core/ctx.js'; import { TIERS, pickTier, forPhone, isPhone } from './core/quality.js';
import { createGame } from './sim/game.js'; import { createInput } from './ui/input.js'; import { createHud } from './ui/hud.js'; import { createScreens } from './ui/screens.js'; import { createSettings } from './ui/settings.js';
import { patchChunks, createAtmosphere } from './world/atmosphere.js'; import { createGround } from './world/ground.js'; import { createProps } from './world/props.js'; import { createFlora } from './world/flora.js'; import { createPost } from './world/post.js';
import { createEdge } from './ui/edge.js'; import { createLoose } from './world/loose.js'; import { createCat } from './actors/cat.js'; import { createReptile } from './actors/reptile.js'; import { createHuman } from './actors/human.js'; import { createAudio } from './audio.js'; import { createRig } from './core/rig.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => v < a ? a : v > b ? b : v, SAVE = 'hold-still:save', store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const settings = createSettings(), layout = createLayout(), stage = $('stage'), forced = new URLSearchParams(location.search).get('tier');

// ---------- the pages and the thumbs come up first, so there is something to do while the jungle grows
let game = createGame(layout, { seed: 1, difficulty: settings.difficulty }), playing = false, alive = false, outro = null, W = null;
const audio = createAudio(); audio.setVolume(settings.volume); audio.setMuted(settings.muted); audio.setSight(layout.sight);
const act = n => ({ pause: () => playing ? pause() : screens.current === 'pack' && begin(), unlocked: () => playing && pause(), mute: () => settings.set('muted', !settings.muted), view: () => settings.set('view', settings.view === 'first' ? 'third' : 'first'), map: () => hud.cycleMap(), pack: () => playing ? game.state.phase === 'play' && openPack() : screens.current === 'pack' && begin(), bigmap: () => { hud.toggleMap(); audio.ui('map'); } })[n]?.();
const rim = createEdge($('edge'), { onTouch: k => { if (k === 'near') audio.ui('warn'); else if (k === 'hit') audio.ui('deny'); else audio.ui('toggle'); } }); let rimK = 0;
const hud = createHud($('hud'), layout, { onAction: act, settings });
const input = createInput(stage, { layer: $('hud').parentNode.insertBefore(document.createElement('div'), $('screens')), settings, onAction: act });
const begin = () => { playing = true; outro = null; screens.show(null); input.enabled = true; input.lock(); audio.setScene('play'); };
const halt = scene => { playing = false; input.enabled = false; audio.setScene(scene); };
const pause = () => { halt('pause'); screens.show('pause', { state: game.state }); keep(); };
const openPack = () => { halt('pause'); screens.show('pack', { state: game.state, layout }); audio.ui('open'); keep(); };
const keep = () => alive && game.state.phase === 'play' && store.set(SAVE, { at: Date.now(), s: game.snapshot() });
const fresh = resume => { game = createGame(layout, { seed: resume?.seed ?? Date.now() % 100000, difficulty: resume?.difficulty ?? settings.difficulty, resume }); hud.reset(); dress(); };
const dress = () => { input.setLook(game.state.player.yaw); W?.dress(); };
const screens = createScreens($('screens'), { settings,
  onStart() { audio.start(); fresh(); begin(); }, onResume() { audio.start(); begin(); },
  onRestart(how) { audio.start(); if (how === 'new') fresh(); else { game.respawn(); dress(); } begin(); },
  onQuit() { halt('menu'); outro = null; store.set(SAVE, null); fresh(); screens.show('title'); }, onSound: n => audio.ui(n),
  onSettings(k, v) { if (k === 'view') { input.view = v; W?.human.setView(v); } if (k === 'volume') audio.setVolume(v); if (k === 'muted') { audio.setMuted(v); hud.setMuted(v); }
    if (k === 'quality' && W && tierOf() !== W.tier) { keep(); setTimeout(() => location.reload(), 250); } } });   // a different picture means different shaders everywhere: grow it again, resume where you stood
input.view = settings.view; screens.show('title'); if (settings.muted) hud.setMuted(true);
const tierOf = () => forced || (settings.quality === 'auto' ? W?.auto || 'medium' : settings.quality);

// ---------- the world
async function grow() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false }), auto = pickTier(renderer.getContext()), tier = forced || (settings.quality === 'auto' ? auto : settings.quality), q = forPhone(TIERS[tier]);
  stage.append(renderer.domElement); renderer.shadowMap.enabled = true; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(48, 1, .05, 420); patchChunks();
  const ctx = createCtx({ renderer, scene, camera, layout, quality: q, onProgress: (a, b) => screens.progress(a, Math.max(b, 60)) });
  const atmo = await createAtmosphere(ctx);
  const [ground, props, flora, human, loose] = await Promise.all([createGround(ctx), createProps(ctx), createFlora(ctx), createHuman(ctx), createLoose(ctx)]);
  const actors = layout.spawns.map(s => s.species === 'jaguar' || s.species === 'panther' ? createCat(ctx, { species: s.species }) : createReptile(ctx, { species: s.species })); await Promise.all(actors.map(a => a.ready));
  layout.addSolids(props.solids); scene.add(atmo.group, ground.group, props.group, flora.group, loose.group, human.object, ...actors.map(a => a.object));
  const post = createPost(ctx), rig = createRig(ctx, human); human.setView(settings.view);
  const world = { tier, auto, ctx, renderer, scene, camera, atmo, ground, props, flora, human, loose, actors, post, rig, dpr: Math.min(devicePixelRatio || 1, q.dpr), strikes: new Map() };
  world.size = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setPixelRatio(world.dpr); renderer.setSize(w, h); post.setSize(w, h, world.dpr); };
  world.dress = () => { const S = game.state; human.revive(); human.object.visible = true; world.strikes.clear(); for (const a of actors) a.set({ speed: 0, turn: 0, state: 'rest', look: null, pitch: 0, roll: 0 }); for (const i of S.items) { props.setItemTaken(i.id, i.taken); props.setBoatPart(i.id, i.fitted); } world.boat0 ||= { p: props.boat.position.clone(), y: props.boat.rotation.y }; props.boat.position.copy(world.boat0.p); props.boat.userData.rope.visible = true; props.boat.rotation.y = world.boat0.y; loose.reset(S); rig.cut(); audio.engine('stop'); };
  world.size(); let shape = ''; addEventListener('resize', () => { const s = innerWidth + 'x' + innerHeight; if (s !== shape) { shape = s; world.size(); } });
  // the system took the graphics away (a call, a long time in the background): keep the place, and grow it again
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); if (playing) pause(); else keep(); window.FREEZE = true; let n = 0; try { const k = JSON.parse(sessionStorage.getItem('hold-still:lost') || '[0,0]'); n = Date.now() - k[0] < 60000 ? k[1] + 1 : 1; sessionStorage.setItem('hold-still:lost', JSON.stringify([Date.now(), n])); } catch {} if (n < 3) setTimeout(() => location.reload(), 400); else document.querySelector('.pause-note').textContent = 'This phone ran out of room for the jungle. Close a few other tabs, then load the page again. Your place is kept.'; }); return world;
}

// ---------- what the simulation says, as sound and flesh
const V = new THREE.Vector3(), at = e => ({ x: e.x, y: e.y ?? layout.heightAt(e.x, e.z), z: e.z });
function tell(e) {
  hud.event(e); const S = game.state, { human, actors, props } = W;
  switch (e.type) {
    case 'step': audio.step({ surface: e.surface, gait: e.gait, pos: at(e), own: true }); break;
    case 'rustle': audio.rustle(at(e), e.amount); break; case 'twig': audio.twig(at(e)); break; case 'splash': audio.splash(at(e), e.amount); break;
    case 'throw': audio.throwWhoosh(); human.throw(); break; case 'knock': audio.impact(at(e), 'wood'); break; case 'stoneLand': audio.impact(at(e), e.wet ? 'water' : e.surface); break;
    case 'land': W.rig.shake(Math.min(.8, .2 + e.drop * .16)); if (!e.wet) { audio.step({ surface: e.surface, gait: 'run', pos: at(e), own: true }); audio.impact(at(e), 'mud'); } break;
    case 'found': audio.ui('objective'); keep(); break; case 'lookout': audio.ui('view'); break;
    case 'call': audio.animal(e.species, e.call, at(e)); break; case 'roar': audio.animal(e.species || 'jaguar', 'roar', at(e)); break; case 'thunder': audio.thunder(); break;
    case 'pickup': audio.ui(e.back ? 'click' : 'pickup'); if (e.back) audio.impact(at(e), 'rock'); human.pickup(); if (e.kind === 'part') props.setItemTaken(e.id); break;
    case 'partFitted': audio.ui('install'); human.pickup(); props.setBoatPart(e.id); break; case 'checkpoint': keep(); break;
    case 'engine': audio.engine('start', at(layout.exit)); break;
    case 'caught': { const a = actors[e.id], t = a.strike(V.set(e.x, S.player.y + 1.1, e.z)); W.strikes.set(e.id, S.t + t); human.die(e.species); W.rig.shake(1); break; }
    case 'dead': halt('dead'); screens.show('dead', { state: S, layout }); break;
    case 'won': store.set(SAVE, null); halt('won'); audio.engine('away', at(layout.exit)); outro = { t: 0 }; props.boat.userData.rope.visible = false; break;
  }
}
const own = new Map(); // animal footfalls come from distance travelled
function animate(dt) {
  const S = game.state, p = S.player, { ctx, human, actors, camera, strikes } = W, push = ctx.u.push.value, far = W.ctx.quality.view * 1.15;
  const still = S.phase !== 'play'; human.object.position.set(p.view.x, layout.heightAt(p.view.x, p.view.z), p.view.z); if (p.deck || !p.grounded || p.depth < .3 && p.view.y > human.object.position.y) human.object.position.y = p.view.y;
  if (!still) human.object.rotation.y = p.view.body; human.set({ speed: p.speed, turn: p.turn, stance: p.stance, moveX: p.moveX, moveZ: p.moveZ, aim: p.aim, pitch: input.look.pitch, grounded: p.grounded, stone: p.stones > 0 && p.aim > .1, wet: S.weather.rain });
  if (!outro) human.update(dt, camera); push[0].set(p.view.x, human.object.position.y + .7, p.view.z, push[0].w + ((p.speed > .2 ? .75 : .6) - push[0].w) * Math.min(1, dt * 5)); let k = 1;
  S.animals.forEach((a, i) => {
    const o = actors[i], v = a.view, d = Math.hypot(v.x - camera.position.x, v.z - camera.position.z), near = d < far; o.object.visible = near; o.object.position.set(v.x, v.y, v.z); o.object.rotation.y = v.yaw;
    if (near) { const s = strikes.get(i); if (s != null) { if (S.t >= s) { o.devour(); strikes.set(i, null); } } else if (!strikes.has(i)) o.set({ speed: a.speed, turn: a.turn, state: a.state, look: a.look ? V.set(a.look.x, a.look.y, a.look.z).clone() : null, pitch: a.pitch, roll: a.roll }); o.update(dt, camera); if (d < 26 && k < 6) push[k++].set(v.x, v.y + .4, v.z, o.radius + .35); }
    let w = own.get(i) || own.set(i, { x: v.x, z: v.z, d: 0 }).get(i); const m = Math.hypot(v.x - w.x, v.z - w.z); w.x = v.x; w.z = v.z; if (m < 2) w.d += m; const stride = a.species === 'anaconda' ? 2.2 : a.speed > 3 ? 1.1 : .55; if (playing && w.d > stride) { w.d = 0; if (d < 28) audio.step({ surface: layout.surfaceAt(v.x, v.z), gait: a.speed > 3 ? 'run' : a.state === 'stalk' ? 'crouch' : 'walk', pos: { x: v.x, y: v.y, z: v.z }, own: false, weight: a.species === 'panther' ? .5 : a.species === 'anaconda' ? .4 : 1 }); }
  });
  for (; k < 6; k++) push[k].set(0, -99, 0, 0);
}

// ---------- frame rate: resolution breathes, nothing else does
const pace = { acc: 0, n: 0, wait: 3 };
function breathe(ms, dt) { pace.wait -= dt; if (pace.wait > 0 || document.hidden) return; pace.acc += ms; if (++pace.n < 50) return; const avg = pace.acc / pace.n, max = Math.min(devicePixelRatio || 1, W.ctx.quality.most); pace.acc = pace.n = 0; let d = W.dpr;
  // a phone saving its battery draws thirty frames whatever you ask of it: if fewer pixels did not help, take them back and leave it alone
  if (pace.from) { const f = pace.from; pace.from = null; if (avg > f.avg * .93) { pace.fixed = true; W.dpr = f.d; W.size(); pace.wait = 2.5; return; } } if (pace.fixed) return;
  if (avg > 24) { pace.from = { avg, d }; d *= .84; } else if (avg < 17.4 && d < max && !pace.dropped) d = Math.min(max, d * 1.12); d = clamp(d, .55, max); if (Math.abs(d - W.dpr) > .03) { if (d < W.dpr) pace.dropped = true; W.dpr = d; W.size(); pace.wait = 2.5; } }

let last = 0; const idle = { moveX: 0, moveZ: 0, yaw: 0, pitch: 0 };
function frame(now) {
  requestAnimationFrame(frame); const ms = Math.min(250, now - last); last = now; if (window.FREEZE) return; step(Math.min(.066, ms / 1000)); breathe(ms, ms / 1000);
}
function step(dt) {
  const inp = input.read(dt), { ctx, camera, atmo, ground, props, flora, loose, post, rig, human, renderer } = W; renderer.info.reset(); ctx.u.time.value += dt;
  if (playing) { game.step(dt, inp); for (const e of game.drain()) tell(e); }
  const S = game.state, p = S.player, wx = S.weather; animate(dt);
  if (outro) { outro.t += dt; sail(outro, dt); if (outro.t > 7 && !outro.done) { outro.done = true; screens.show('won', { state: S, layout }); } }
  if (screens.current === 'title' || !playing && !outro && S.t === 0) rig.title(dt); else if (outro) rig.watch(props.boat.position, dt); else rig.follow(dt, S, input.look, settings.view);
  camera.updateMatrixWorld(); const pos = outro ? camera.position : human.object.position; atmo.update(dt, camera, pos, wx); ground.update(dt, camera); props.update(dt); flora.update(dt, camera, pos); flora.setWet?.(.7 + wx.rain * .3); loose.update(dt, S, camera);
  const fx = post.fx, ease = (k, v, r = 6) => fx[k] += (v - fx[k]) * Math.min(1, dt * r); ease('danger', playing ? S.danger : 0, 3); ease('hurt', S.phase === 'caught' ? 1 : 0, 9); ease('crouch', playing && p.stance === 'crouch' ? 1 : 0); ease('focus', playing ? p.listening : 0, 8); fx.fade = S.phase === 'caught' ? smooth(1.7, 2.5, S.phaseT) : S.phase === 'dead' ? 1 : outro ? smooth(5.6, 7.4, outro.t) * .75 : Math.max(0, fx.fade - dt * 1.6);
  // the end of the map: grey from about twelve metres out, all of it when you are walking at the wall
  { const room = layout.edgeAt(p.x, p.z), wx2 = Math.abs(p.x) > Math.abs(p.z), sx = wx2 ? Math.sign(p.x) : 0, sz = wx2 ? 0 : Math.sign(p.z), out = p.speed > .15 ? (p.vx * sx + p.vz * sz) / p.speed : Math.sin(p.yaw) * sx + Math.cos(p.yaw) * sz, near = playing && S.phase === 'play' ? 1 - smooth(1.5, 14, room) : 0, facing = out > .15 || p.lean > .1;
    ease('edge', near * (facing ? 1 : .55), 4.5); rim.update(dt, near, p.lean || 0, facing); const k = Math.round(clamp(fx.edge * 1.6, 0, 1) * 20) / 20; if (k !== rimK) { rimK = k; $('hud').style.filter = k ? `grayscale(${k})` : ''; } }
  post.render(dt); hud.visible = playing; hud.update(S, camera, dt); input.update(S);
  const rd = layout.riverDist(camera.position.x, camera.position.z); audio.update(dt, { pos: human.object.position, yaw: input.look.yaw, exposure: p.exposure, danger: playing ? S.danger : 0, heart: playing ? S.danger : 0, rain: wx.rain, nearWater: 1 - smooth(4, 26, rd), underCanopy: 1 - (ctx.atmo?.openAt?.(pos.x, pos.z) ?? .3), focus: playing ? Math.max(p.listening, fx.edge * .8) : 0 });
}
function sail(o, dt) { const b = W.props.boat, v = smooth(.5, 5, o.t) * 4.2; let i = 0, best = 1e9; layout.river.forEach((r, j) => { const d = Math.hypot(r.x - b.position.x, r.z - b.position.z); if (d < best) { best = d; i = j; } }); const n = layout.river[Math.min(layout.river.length - 1, i + 3)], want = Math.atan2(n.x - b.position.x, n.z - b.position.z), da = Math.atan2(Math.sin(want - b.rotation.y), Math.cos(want - b.rotation.y)); b.rotation.y += da * Math.min(1, dt * .8); b.position.x += Math.sin(b.rotation.y) * v * dt; b.position.z += Math.cos(b.rotation.y) * v * dt;
  const h = W.human; h.object.position.set(b.position.x - Math.sin(b.rotation.y) * 1.2, b.position.y - .05, b.position.z - Math.cos(b.rotation.y) * 1.2); h.object.rotation.y = b.rotation.y; h.set({ speed: 0, turn: 0, stance: 'crouch', moveX: 0, moveZ: 0, aim: 0, pitch: 0, grounded: true }); h.update(dt, W.camera); }

async function start(hot) {
  try { W = await grow(); } catch (e) { console.error(e); const s = document.querySelector('.title .sub'); if (s) s.textContent = 'This browser could not grow the jungle. It needs WebGL 2; try a recent Chrome, Safari or Firefox.'; return; }
  const kept = store.get(SAVE), s = hot?.save || (kept && Date.now() - kept.at < 3 * 864e5 ? kept.s : null); alive = true; fresh(s || undefined);
  step(.016); try { await W.renderer.compileAsync(W.scene, W.camera); } catch {} step(.016); screens.ready(); if (s) { input.setLook(s.yaw); screens.show('pause', { state: game.state, note: hot?.save ? null : 'You were here. Nothing moved while you were gone.' }); }
  last = performance.now(); requestAnimationFrame(frame); window.ready = true;
}
// leaving the page is a pause, and a phone may never come back to it, so the place is written down first
const away = () => { if (playing && document.hidden) pause(); else if (document.hidden) keep(); }; document.addEventListener('visibilitychange', away); addEventListener('pagehide', keep);
if (isPhone()) for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
window.T = { get game() { return game; }, get W() { return W; }, get outro() { return outro; }, layout, input, settings, screens, hud, audio, step, begin, pause };
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ save: alive && game.state.phase === 'play' && game.state.t > 1 ? game.snapshot() : null })); hot?.ready ? hot.ready(start) : start(hot?.data);
