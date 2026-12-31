// Everything you hear. createAudio() is inert until start() is called from a click; if the browser refuses audio or a file is missing, every
// method still works and does nothing. Clips live in assets/audio, one manifest row each with the gain that puts it at its loudness target (dev/audio/build.py).
// Beyond the contract: preload() at boot (fetches AND decodes before any click), place(layout) so ambience has somewhere to come from, ready, context, stats().
// update() wants the ear, i.e. the camera position; feet are accepted and lifted. setSight(fn): fn(ax,ay,az, bx,by,bz) -> true when nothing solid is between (or 0..1): use world.clear, not world.sight, which smoke also blocks.
import MAN from './audio/manifest.js';
import { roomIR, yardIR, random } from './audio/space.js';

const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, num = (v, d = 0) => v !== null && Number.isFinite(+v) ? +v : d, dB = v => 10 ** (v / 20);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// How a kind of sound travels: ref = metres at full level, k = how fast it falls after that, R = where it is gone. Radii are the bots' hearing (RESEARCH 6), so what they hear, you hear.
const AIR = { step: { ref: 2.5, k: .5, R: 28 }, land: { ref: 3, k: .5, R: 20 }, gun: { ref: 9, k: .42, R: 170 }, quiet: { ref: 4, k: .55, R: 25 }, foley: { ref: 2, k: .7, R: 12 }, scope: { ref: 1.5, k: .8, R: 8 }, drop: { ref: 2, k: .7, R: 10 }, work: { ref: 3, k: .5, R: 15 }, nade: { ref: 3, k: .5, R: 20 }, beep: { ref: 5, k: .4, R: 45 },
  boom: { ref: 12, k: .35, R: 400 }, blast: { ref: 30, k: .3, R: 900 }, hit: { ref: 3, k: .55, R: 32 }, zip: { ref: 2, k: .6, R: 9 }, loop: { ref: 3, k: .9, R: 26 }, far: { ref: 9, k: .5, R: 120 } };
// 1 enemy steps, 2 enemy guns, 3 bomb, 4 my hits and kills, 5 grenades, 6 enemy handling, 7 clock, 8 callouts, 9 own foley and teammates, 10 ambience. Higher loses its voice first.
const FLOOR = { plaster: 'stone', stone: 'stone', brick: 'stone', wood: 'wood', metal: 'metal', sheet: 'metal', dirt: 'dirt', tile: 'tile', cloth: 'dirt', sandbag: 'dirt' };
const IMPACT = { plaster: 'plaster', stone: 'stone', brick: 'plaster', wood: 'wood', metal: 'metal', sheet: 'metal', dirt: 'dirt', tile: 'stone', cloth: 'cloth', sandbag: 'dirt' };
const BOUNCE = { wood: 'wood', metal: 'metal', sheet: 'metal', dirt: 'dirt', cloth: 'dirt', sandbag: 'dirt' };
const CLASS = { wren: 'p', magpie: 'p', anvil: 'p', hornet: 's', swift: 's', marten: 'r', heron: 'r', longcase: 'b', bellows: 'b' }, BODY = { ...CLASS, anvil: 'b' };   // hands: pistol, smg, rifle, big
const TAIL = { ...CLASS, anvil: 'r' }, NADE = { he: 1, flash: 1, smoke: 1, fire: 1 };
export const CYCLE = { longcase: .28, bellows: .15 };   // seconds after the shot when the bolt lifts / the pump starts back (as in viewmodel/clips.js)
const SCENES = { menu: { world: .55, lp: 5000, amb: .8 }, play: { world: 1, lp: 20000, amb: 1 }, dead: { world: .7, lp: 20000, amb: .8 }, over: { world: .4, lp: 2400, amb: .7 } };

export function createAudio(opts = {}) {
  const base = opts.base || new URL('../assets/audio/', import.meta.url), touch = opts.touch ?? !!globalThis.matchMedia?.('(pointer: coarse)').matches, rnd = opts.seed ? random(opts.seed) : Math.random, offline = !!opts.context, trace = opts.trace;
  const rand = (a, b) => a + (b - a) * rnd(), MAXV = touch ? 24 : 40, MAXH = touch ? 5 : 14, pools = {}, decks = {}, loops = {}, live = new Set(), tails = new Map(), work = new Map(), fires = new Map(), hisses = new Map(), later = [];
  let ac = null, N = null, starting = null, loading = null, muted = false, volume = .8, scene = 'menu', sight = null, now = null, sting = null, foot = 1, hrtfs = 0, beds = null, spots = null;
  const me = { x: 0, y: 1.6, z: 0, yaw: 0 }, s = { duck: 0, blind: 0, ring: 0, deaf: 0, roof: 0, roofTo: 0, gust: .5, gustTo: .5 }, next = { roof: 0, gust: 0, flag: 2, dove: 5, creak: 11, say: 0, zip: 0 };
  const on = () => ac && N && (offline || ac.state === 'running'), T = () => ac.currentTime;

  // ---------- graph:  world -> muffle -> sum -> limiter -> soft ceiling -> volume
  const G = (v, ...to) => { const g = ac.createGain(); g.gain.value = v; for (const t of to) g.connect(t); return g; };
  const F = (type, f, q, ...to) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = Math.min(f, ac.sampleRate * .48); n.Q.value = q; for (const t of to) n.connect(t); return n; };
  function build() {
    N = {}; N.vol = G(0, ac.destination); N.clip = ac.createWaveShaper(); const c = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = i / 2048 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < .7 ? a : .7 + .25 * Math.tanh((a - .7) / .25)); } N.clip.curve = c; N.clip.connect(N.vol);   // straight to .7, never past .95
    N.trim = G(.85, N.clip); const L = N.limit = ac.createDynamicsCompressor(); L.threshold.value = -4; L.ratio.value = 12; L.knee.value = 4; L.attack.value = .0015; L.release.value = .11; L.connect(N.trim); N.sum = G(1, L);
    N.dry = G(1, N.sum); N.wet = G(0, N.sum); N.deaf = F('lowpass', 600, .6, N.wet); N.deaf2 = F('lowpass', 900, .6, N.deaf); N.lp = F('lowpass', 20000, .5, N.dry, N.deaf2);
    N.world = G(1, N.lp); N.big = G(1, N.lp); N.own = G(1, N.lp); N.amb = G(1, N.lp); N.music = G(1, N.sum); N.ui = G(1, N.sum);
    N.room = ac.createConvolver(); N.room.buffer = roomIR(ac, touch ? .3 : .45); N.room.connect(G(.8, N.lp)); N.yard = ac.createConvolver(); N.yard.buffer = yardIR(ac, touch ? .6 : 1.1); N.yard.connect(G(.7, N.lp));
    N.hold = ac.createPanner(); N.hold.panningModel = 'HRTF';   // one HRTF panner that never leaves: Chromium drops its tables with the last one and can hang reloading them mid-fight; and the first step is not late
    ears(); setGain();
  }
  const setGain = () => { if (N) N.vol.gain.setTargetAtTime(muted ? 0 : volume * volume * 1.25, T(), .02); };   // .8 is home and lands near .8 linear
  const seen = new Map(), glide = (p, v, tc = .08) => { const o = seen.get(p); if (o !== undefined && Math.abs(o - v) < Math.max(1e-4, Math.abs(o) * .004)) return; seen.set(p, v); p.setTargetAtTime(v, T(), tc); };
  function ears() { const l = ac.listener, x = Math.sin(me.yaw), z = Math.cos(me.yaw); if (l.positionX) { l.positionX.value = me.x; l.positionY.value = me.y; l.positionZ.value = me.z; l.forwardX.value = x; l.forwardY.value = 0; l.forwardZ.value = z; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; } else { l.setPosition(me.x, me.y, me.z); l.setOrientation(x, 0, z, 0, 1, 0); } }
  const setPos = (n, x, y, z) => { if (n.positionX) { n.positionX.value = x; n.positionY.value = y; n.positionZ.value = z; } else n.setPosition(x, y, z); };

  // ---------- files. Decoded through an offline context, so all of it can be ready before the player has clicked anything.
  function load() {
    if (loading) return loading; const O = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext, dc = opts.context || (O ? new O(1, 44100, 44100) : ac); if (!dc) return Promise.resolve();
    const get = async n => { const r = await fetch(new URL(n + '.mp3', base)); if (!r.ok) throw new Error(n + ': ' + r.status); const b = await r.arrayBuffer(); return new Promise((ok, no) => { const p = dc.decodeAudioData(b, ok, no); p?.then?.(ok, no); }); };
    const soft = f => f.catch(e => { console.warn('audio:', e?.message || e); }), copy = (d, a, n, sr) => { const b = dc.createBuffer(1, n, sr), o = b.getChannelData(0); o.set(d.subarray(a, a + n)); return b; };
    const sheet = (buf, tab) => { const d = buf.getChannelData(0), sr = buf.sampleRate, m = Math.min(d.length, .14 * sr | 0); let k = 0; for (let i = 0; i < m; i++) if (Math.abs(d[i]) > Math.abs(d[k])) k = i; const off = Math.abs(d[k]) > .25 ? k / sr - MAN.mark : 0;
      for (const [pool, t, len, gain] of tab) { const a = Math.max(0, Math.round((t + off) * sr)), n = Math.min(Math.ceil(len * sr), d.length - a); if (n > 32) { const b = copy(d, a, n, sr), o = b.getChannelData(0), f = Math.min(96, n >> 2); for (let i = 0; i < f; i++) o[n - 1 - i] *= i / f; b.level = gain; (pools[pool] ||= []).push(b); } } };
    const ring = (buf, [period, gain], n) => { const d = buf.getChannelData(0), sr = buf.sampleRate, L = Math.round(period * sr), a = Math.round(.11 * sr), f = Math.round(.06 * sr); if (d.length < a + L) return; const b = copy(d, a, L, sr), o = b.getChannelData(0); for (let j = 0; j < f; j++) { const i = L - f + j, u = j / f; o[i] = o[i] * (1 - u) + d[a + i - L] * u; } b.level = gain; loops[n] = b; };
    return loading = Promise.all([...Object.entries(MAN.sprites).map(([n, t]) => soft(get(n).then(b => sheet(b, t)))), ...Object.entries(MAN.loops).map(([n, t]) => soft(get('l_' + n).then(b => ring(b, t, n))))]).then(() => true);
  }

  // ---------- space
  const cache = new Map(), look = (a, b, c, x, y, z) => { try { const v = sight(a, b, c, x, y, z); return v === true ? 1 : clamp(num(v)); } catch { return 1; } };
  // 1 = you could see it, 0 = solid wall. In between: a way round the side or over the top.
  function open(x, y, z) {
    if (!sight) return 1; const key = `${Math.round(x * 2)},${Math.round(y * 2)},${Math.round(z * 2)}`, t = T(), c = cache.get(key); if (c && t - c.t < .12) return c.v; if (cache.size > 160) cache.clear();
    let v = look(me.x, me.y, me.z, x, y, z); if (v < .99) { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz) || 1, sx = -dz / d * 1.5, sz = dx / d * 1.5; let w = 0;
      for (const q of [1, -1]) { w += .3 * look(me.x, me.y, me.z, x + sx * q, y, z + sz * q) * look(x + sx * q, y, z + sz * q, x, y, z); w += .3 * look(me.x + sx * q, me.y, me.z + sz * q, x, y, z) * look(me.x, me.y, me.z, me.x + sx * q, me.y, me.z + sz * q); }
      const h = 2.8; if (w < .3) w += .3 * look(me.x, me.y, me.z, me.x, me.y + h, me.z) * look(me.x, me.y + h, me.z, x, y + h, z) * look(x, y + h, z, x, y, z); v = Math.max(v, Math.min(.7, w)); }
    cache.set(key, { v, t }); return v;
  }
  const roof = (x, y, z) => { if (!sight) return 0; let n = 0; for (const [a, b] of [[0, 0], [.7, .4], [-.6, .5]]) n += 1 - look(x, y, z, x + a, y + 9, z + b); return n / 3; };
  const at = e => { const x = num(e?.x, NaN), z = num(e?.z, NaN); return Number.isFinite(x + z) ? { x, y: num(e.y), z } : null; };
  const who = id => { const L = now?.players; return id === undefined || id === null || !L ? undefined : L[id]?.id === id ? L[id] : L.find?.(p => p.id === id); }, body = (e, h = 0) => { const p = who(e.id), q = at(e) || at(p); return q && { x: q.x, y: q.y + h, z: q.z }; };
  const mine = id => id !== undefined && id !== null && (id === now?.me || (() => { const p = who(id); return !!p && Math.hypot(p.x - me.x, p.z - me.z) < .45 && Math.abs(p.y + 1.5 - me.y) < .7; })());   // me, or whoever I am watching through
  const friend = id => { const a = who(id), b = who(now?.me); return !!a && !!b && a.team === b.team; };
  const fall = (a, d) => a.ref / (a.ref + a.k * Math.max(0, d - a.ref)) * (1 - smooth(a.R * .78, a.R, d));

  // ---------- one voice. o: gain, rate, when (delay s), rank, bus, lp, pan | pos + air, room, send, hrtf, vital, dur
  function draw(pool) { const p = pools[pool]; if (!p?.length) return null; let d = decks[pool]; if (!d?.length) { const last = d?.last; d = decks[pool] = p.map((_, i) => i); for (let i = d.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [d[i], d[j]] = [d[j], d[i]]; } if (d.length > 1 && d[d.length - 1] === last) d.unshift(d.pop()); } const i = d.pop(); d.last = i; return p[i]; }
  function make(rank, level) { if (live.size < MAXV) return true; let worst = null; for (const v of live) if (!v.vital && (v.rank > rank || v.rank === rank && v.level < level) && (!worst || v.rank > worst.rank || v.rank === worst.rank && v.level < worst.level)) worst = v; if (!worst) return false; worst.stop(.012); live.delete(worst); return true; }
  function play(pool, o = {}) {
    if (!on()) return null; const b = draw(pool); if (!b) return null; const t = T() + (o.when || 0), rank = o.rank ?? 9, rate = o.rate || 1; let gain = b.level * num(o.gain, 1), lp = o.lp || 20000, send = num(o.send), room = o.room, d = 0, p = o.pos;
    if (p) { const a = o.air || AIR.foley; d = Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z); if (d >= a.R) return null; const c = o.clear ?? open(p.x, p.y, p.z); gain *= fall(a, d) * mix(.42, 1, c); lp = Math.min(lp, 20000 * Math.exp(-d / 62)) * (c > .99 ? 1 : (900 / 20000) ** ((1 - c) * (o.leak ?? 1))); lp = Math.max(lp, 380); if (room === undefined) room = roof(p.x, p.y + .3, p.z); }
    else if (room === undefined) room = s.roof; if (gain < 6e-4) return null; const level = gain * 1; if (!make(rank, level) && !o.vital) return null;
    const src = ac.createBufferSource(), g = ac.createGain(), nodes = [src, g]; let head = src; src.buffer = b; src.playbackRate.value = rate; g.gain.value = gain; const bus = N[o.bus || (p ? 'world' : 'own')]; let ear = null;
    if (p) { const h = (o.hrtf ?? rank <= 3) && hrtfs < MAXH && d < 60; ear = ac.createPanner(); ear.panningModel = h ? 'HRTF' : 'equalpower'; ear.distanceModel = 'linear'; ear.rolloffFactor = 0; let { x, y, z } = p; if (d < .5) { x += Math.sin(me.yaw) * .5; z += Math.cos(me.yaw) * .5; } setPos(ear, x, y, z); if (h) hrtfs++; else if ((x - me.x) * Math.sin(me.yaw) + (z - me.z) * Math.cos(me.yaw) < -.5) lp *= .72; ear.h = h; }   // behind you, without HRTF: a little duller
    if (lp < 16000) { const f = F('lowpass', lp, .5); head.connect(f); head = f; nodes.push(f); } head.connect(g); let end = g; if (ear) { g.connect(ear); end = ear; nodes.push(ear); } else if (o.pan && ac.createStereoPanner) { const q = ac.createStereoPanner(); q.pan.value = clamp(o.pan, -1, 1); g.connect(q); end = q; nodes.push(q); } end.connect(bus);
    if (send > .005) { const w = G(send * (room > .5 ? 1.3 : 1), N[room > .5 ? 'room' : 'yard']); g.connect(w); nodes.push(w); }
    const len = Math.min(b.duration / rate, o.dur || 1e9), v = { pool, rank, level, vital: o.vital, end: t + len, stop: (q = .04) => { try { const k = Math.max(T(), t); g.gain.cancelScheduledValues(k); g.gain.setTargetAtTime(0, k, q / 3); src.stop(k + q * 2); } catch {} } }; live.add(v);
    src.onended = () => { live.delete(v); if (ear?.h) hrtfs--; for (const n of nodes) n.disconnect(); }; src.start(t); if (o.dur) { g.gain.setTargetAtTime(0, t + Math.max(0, len - .05), .015); src.stop(t + len); } trace?.({ pool, t, gain, d, lp, rank, room, pan: o.pan || 0 }); return v;
  }
  // A held sound (fire, smoke, generator): its level follows you every frame.
  function hold(name, p, air, gain) { const b = loops[name]; if (!b || !on()) return null; const src = ac.createBufferSource(), lp = F('lowpass', 12000, .5), g = G(0), q = ac.createPanner(); src.buffer = b; src.loop = true; q.panningModel = 'equalpower'; q.distanceModel = 'linear'; q.rolloffFactor = 0; src.connect(lp); lp.connect(g); g.connect(q); q.connect(N[air === AIR.far ? 'amb' : 'world']); src.start(T(), rnd() * b.duration); setPos(q, p.x, p.y, p.z);
    return { p, set(k) { const d = Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z), c = open(p.x, p.y, p.z); setPos(q, p.x, p.y, p.z); glide(g.gain, b.level * gain * k * fall(air, d) * mix(.42, 1, c), .1); glide(lp.frequency, Math.max(500, 14000 * Math.exp(-d / 45) * mix(.16, 1, c)), .12); }, end() { g.gain.setTargetAtTime(0, T(), .12); try { src.stop(T() + .8); } catch {} setTimeout(() => { try { q.disconnect(); } catch {} seen.delete(g.gain); seen.delete(lp.frequency); }, 1200); } }; }
  const soon = (dt, f) => later.push({ t: T() + dt, f }), hush = (k, secs = 0) => { s.duck = Math.max(s.duck, k); }, vary = (k = .03) => rand(1 - k, 1 + k);

  // ---------- what happens in the match
  function gun(e) {
    const own = mine(e.id), item = e.item, big = pools[item] ? item : 'wren', quiet = !!e.silent || !pools[big + '_far'], c = TAIL[big] || 'r', src = { x: num(e.ox, me.x), y: num(e.oy, me.y), z: num(e.oz, me.z) }, P = who(e.id);
    if (own) {
      const last = P?.ammo?.[item]?.mag, r = vary(.018); play(big, { gain: .84, rate: r, vital: 1, rank: 0, send: .05 }); if (last >= 0 && last <= 4) play('dry', { gain: .5 + .12 * (4 - last), rank: 9, when: .012 });   // the last rounds sound emptier: you hear it before you look
      const old = tails.get(e.id); old?.stop(.09); if (!quiet) { const yard = s.roof < .5, tv = play((yard ? 'tail_yard_' : 'tail_room_') + c, { gain: yard ? .95 : .8, rate: vary(.03), rank: 8, when: .004, pan: rand(-.25, .25) }); tails.set(e.id, tv); }
      if (big !== 'longcase' && rnd() < .7) play(big === 'bellows' ? 'casing_big' : 'casing', { gain: rand(.5, 1), rate: vary(.12), rank: 10, when: rand(.42, .6) + (big === 'bellows' ? .2 : 0), pan: rand(.15, .5) });
    } else {
      const d = Math.hypot(src.x - me.x, src.y - me.y, src.z - me.z), ally = friend(e.id), rank = ally ? 5 : 2, air = quiet ? AIR.quiet : AIR.gun, clear = open(src.x, src.y, src.z), far = quiet ? 0 : smooth(13, 44, d + (1 - clear) * 9), room = roof(src.x, src.y + .2, src.z), g = ally ? .72 : 1.12, r = vary(.018), k = { pos: src, air, rank, clear, room, leak: .7, rate: r };
      if (far < .97) play(big, { ...k, gain: g * Math.sqrt(1 - far), send: .06 }); if (far > .03) play(big + '_far', { ...k, gain: g * Math.sqrt(far), send: .03, leak: .5 });
      if (!quiet) { const old = tails.get(e.id); old?.stop(.09); tails.set(e.id, play((room > .5 ? 'tail_room_' : 'tail_yard_') + c, { ...k, gain: g * .8, rank: 8, hrtf: false, leak: .5, when: Math.min(.05, d / 500) })); }
      // a round that passes close to the ear
      const P2 = who(now?.me); if (P2?.alive !== false && T() > next.zip) for (const q of (e.ends || []).slice(0, 3)) { const ax = q[0] - src.x, ay = q[1] - src.y, az = q[2] - src.z, L2 = ax * ax + ay * ay + az * az; if (L2 < 4) continue; const u = ((me.x - src.x) * ax + (me.y - src.y) * ay + (me.z - src.z) * az) / L2; if (u < 0 || u * u * L2 < 9) continue; const w = Math.min(u, 1), n = { x: src.x + ax * w, y: src.y + ay * w, z: src.z + az * w }, m = Math.hypot(n.x - me.x, n.y - me.y, n.z - me.z);
        if (m < 2.6) { next.zip = T() + .055; play('whizz', { pos: n, air: AIR.zip, rank: 2, gain: mix(1, .45, m / 2.6) * (c === 'p' || c === 's' ? .75 : 1), rate: vary(.07), clear: 1, room: 0 }); break; } }
    }
    if (CYCLE[big]) { const n = P?.ammo?.[item]?.mag; if (n !== 0) { const pool = big === 'longcase' ? 'boltcycle' : 'pump', q = { rate: vary(.02), when: CYCLE[big] }; own ? play(pool, { ...q, gain: .9, rank: 1 }) : play(pool, { ...q, pos: src, air: AIR.foley, rank: 6 }); } }
    // where the rounds land: the nearest few speak
    const H = (e.hits || []).filter(h => h && h.mat && !h.exit).map(h => ({ h, d: Math.hypot(h.x - me.x, h.y - me.y, h.z - me.z) })).sort((a, b) => a.d - b.d).slice(0, big === 'bellows' ? 3 : 2);
    for (let i = 0; i < H.length; i++) { const { h, d } = H[i]; if (d < 32) play('imp_' + (IMPACT[h.mat] || 'plaster'), { pos: { x: h.x + num(h.nx) * .08, y: h.y + num(h.ny) * .08, z: h.z + num(h.nz) * .08 }, air: AIR.hit, rank: own ? 9 : 6, gain: (own ? .7 : .95) * (i ? .6 : 1), rate: vary(.08), when: i * .008, send: .08 }); }
  }
  const act = (e, pool, air, o = {}) => { const own = mine(e.id), { mineGain = .55, rank = 6, h = 1.1, ...q } = o; if (own) return play(pool, { rate: vary(.03), ...q, gain: mineGain * num(q.gain, 1), rank: 9 }); const pos = body(e, h); return pos && play(pool, { rate: vary(.03), ...q, pos, air, rank: friend(e.id) ? 9 : rank, gain: num(q.gain, 1) * (friend(e.id) ? .6 : 1) }); };
  const floor = m => FLOOR[m] || 'stone', won = id => { const p = who(now?.me); return !!p && (id === p.team || id === p.side); };
  const cue = (name, gain = 1, dt = 0) => { sting?.stop?.(.5); const f = () => { sting = play(name, { bus: 'music', gain, rank: 4, vital: 1, room: 0 }); }; dt ? soon(dt, f) : f(); };
  const bomb = e => { const p = at(e) || at(now?.bomb); return p && { x: p.x, y: p.y + .15, z: p.z }; };
  const ON = {
    shot: gun, dry: e => act(e, 'dry', AIR.scope, { mineGain: 1 }),
    reload(e) { if (e.item === 'bellows' && e.stage === 'rack') return act(e, 'pump', AIR.foley, { mineGain: .8, when: .06, rate: 1.15 }); const c = BODY[e.item] || 'r', pool = { out: 'magout_' + c, in: 'magin_' + c, rack: 'rack_' + c, shell: 'shellin' }[e.stage]; pool ? act(e, pool, AIR.foley, { mineGain: .8 }) : act(e, 'gear', AIR.scope, { mineGain: 1.2 }); },
    draw(e) { const c = BODY[e.item]; act(e, c ? 'draw_' + c : NADE[e.item] ? 'draw_nade' : e.item === 'bomb' ? 'draw_bomb' : 'draw_knife', AIR.scope, { mineGain: .85 }); },
    scope: e => act(e, 'scope', AIR.scope, { mineGain: .9, rate: e.level ? 1 : .88 }),
    swing(e) { act(e, e.heavy ? 'swing_heavy' : 'swing', AIR.foley, { mineGain: .85, rank: 2 }); if (e.hit) act(e, e.hit === 'wall' ? 'knife_wall' : 'knife_body', AIR.drop, { mineGain: .85, rank: 2, when: e.heavy ? .05 : .03 }); },
    hurt(e) {
      const knife = e.item === 'knife', head = e.part === 'head', pool = head ? (e.helmet ? 'tink' : 'crack') : e.armoured ? 'vest' : 'body'; if (e.item === 'fire' || e.item === 'he' || e.item === 'bomb') { if (mine(e.id)) play('hurt', { gain: e.item === 'fire' ? .3 : .8, rank: 3, rate: vary(.05) }); return; }
      if (mine(e.id)) { play('hurt', { gain: mix(.55, 1, clamp(num(e.dmg, 30) / 80)), rank: 0, vital: 1, rate: vary(.04) }); const l = Math.hypot(num(e.dx), num(e.dz)); if (!knife) play(pool, { gain: .7, rank: 2, clear: 1, room: 0, ...(l > .01 ? { pos: { x: me.x - e.dx / l * 1.5, y: me.y, z: me.z - e.dz / l * 1.5 }, air: AIR.hit } : {}) }); return; }
      const pos = body(e, at(e) ? 0 : 1.2); if (mine(e.by)) { play(pool, { gain: head ? .8 : .62, rank: 4, vital: head, rate: vary(.025), pan: 0, bus: 'ui' }); if (head && pos) play(pool, { pos, air: AIR.hit, rank: 4, gain: .35, when: .01, send: .2 }); } else if (pos && !knife) play(pool, { pos, air: AIR.hit, rank: 6, gain: .7, rate: vary(.03) });
    },
    kill(e) { const pos = body(e, .3); if (mine(e.by) && e.by !== e.id) play(e.head ? 'killhead' : 'kill', { bus: 'ui', gain: 1, rank: 4, vital: 1, when: .055 }); if (mine(e.id)) { play('bodyfall', { gain: 1, rank: 1, when: .28, rate: .92 }); s.deaf = .7; } else if (pos) play('bodyfall', { pos, air: AIR.hit, rank: 6, when: rand(.34, .46), rate: vary(.06), send: .06 }); },
    step(e) { const l = clamp(num(e.loud, 1)), m = 'step_' + floor(e.mat), own = mine(e.id); if (own) { foot = -foot; const k = l < .1 ? .1 : l; play(m, { gain: dB(-8) * k * rand(.85, 1.1), rate: vary(.05), rank: 9, pan: foot * .12, lp: l < .1 ? 1400 : 20000, send: .07 }); if (l > .5) play('gear', { gain: rand(.6, 1.1), rate: vary(.12), rank: 10, pan: -foot * .2, when: rand(.03, .09) }); return; }
      if (l < .1) return; const pos = body(e, .08); if (pos) play(m, { pos, air: AIR.step, rank: friend(e.id) ? 8 : 1, gain: l * (friend(e.id) ? .5 : 1) * rand(.9, 1.1), rate: vary(.05), send: .12, leak: .8 }); },
    jump: e => act(e, 'jump', AIR.land, { h: .2, rank: 1, mineGain: .7 }),
    land(e) { const k = clamp(.45 + num(e.drop) / 3.5, .35, 1.1); act(e, 'land_' + floor(e.mat), AIR.land, { h: .08, rank: 1, gain: k, mineGain: .5, send: .12 }); },
    pin: e => act(e, 'pin', AIR.work, { rank: 5, mineGain: .8 }), throw(e) { act(e, 'throw', AIR.foley, { rank: 5, mineGain: .8 }); act(e, 'spoon', AIR.foley, { rank: 5, mineGain: .7, when: .07 }); },
    bounce(e) { const n = now?.nades?.find?.(q => q.id === e.nade), pos = at(e) || at(n); if (pos) play('bounce_' + (BOUNCE[e.mat] || 'hard'), { pos, air: AIR.nade, rank: 5, hrtf: true, gain: clamp(.35 + num(e.v, 6) / 9, .35, 1.1), rate: vary(.07) * ({ he: .92, smoke: .88, fire: 1.15 }[e.kind || n?.kind] || 1.06), send: .1 }); },
    boom(e) { const pos = at(e); if (!pos) return; pos.y += .3; const d = Math.hypot(pos.x - me.x, pos.y - me.y, pos.z - me.z), c = open(pos.x, pos.y, pos.z), o = { pos, air: AIR.boom, bus: 'big', rank: 2, vital: 1, clear: c, leak: .45, send: .12, hrtf: false };
      if (e.kind === 'he') { const f = smooth(10, 38, d + (1 - c) * 8); if (f < .98) play('he', { ...o, gain: Math.sqrt(1 - f) }); if (f > .02) play('he_far', { ...o, gain: Math.sqrt(f) }); const k = 1 - smooth(4, 22, d); hush(.85 * k); s.deaf = Math.max(s.deaf, .9 * (1 - smooth(2.5, 8, d))); s.ring = Math.max(s.ring, .5 * (1 - smooth(2.5, 7, d))); }
      else if (e.kind === 'flash') { play('flash', { ...o, gain: 1 }); hush(.35 * (1 - smooth(4, 20, d))); } else if (e.kind === 'smoke') play('smoke', { ...o, bus: 'world', vital: 0, rank: 5, air: AIR.nade, leak: .8 }); else if (e.kind === 'fire') play('ignite', { ...o, bus: 'world', rank: 3, air: { ref: 5, k: .5, R: 45 } }); },
    fireOut(e) { const pos = at(e) || fires.get(e.nade ?? e.fire ?? e.id)?.p; if (pos) play('fireout', { pos, air: AIR.loop, rank: 6 }); },
    flashed(e) { if (mine(e.id)) { const k = clamp(num(e.k, 1)); s.ring = Math.max(s.ring, k); s.deaf = Math.max(s.deaf, k); hush(.6 * k); } },
    plantStart: e => work.set(e.id, { pool: 'key', t: 0, gap: [.2, .34], left: 9 }), defuseStart: e => work.set(e.id, { pool: 'defuse', t: 0, gap: [.3, .52], left: 40 }), plantStop: e => work.delete(e.id), defuseStop: e => work.delete(e.id),
    planted(e) { work.clear(); const pos = bomb(e); if (pos) play('planted', { pos, air: AIR.beep, rank: 3, vital: 1 }); cue('plant', .85, .35); },
    beep(e) { const pos = bomb(e), l = num(e.left, 35); if (pos) play(l < 5 ? 'beep_last' : 'beep', { pos, air: AIR.beep, rank: 3, rate: 1 + .07 * (1 - clamp(l / 35)), gain: mix(1.2, .85, clamp(l / 35)), send: .1, leak: .7 }); },
    defused(e) { work.clear(); const pos = bomb(e); if (pos) play('defused', { pos, air: AIR.beep, rank: 3, vital: 1 }); },
    exploded(e) { work.clear(); const pos = bomb(e) || me, d = Math.hypot(pos.x - me.x, pos.z - me.z); play('explode', { pos: { ...pos, y: pos.y + 1 }, air: AIR.blast, bus: 'big', rank: 0, vital: 1, clear: Math.max(.55, open(pos.x, pos.y + 1, pos.z)), leak: .6, hrtf: false, send: .15 }); hush(1); s.deaf = Math.max(s.deaf, 1 - smooth(10, 30, d)); s.ring = Math.max(s.ring, .55 * (1 - smooth(8, 24, d))); },
    drop: e => act(e, 'drop', AIR.drop, { h: .2, rank: 6, mineGain: .7 }), pickup: e => act(e, 'pickup', AIR.drop, { h: .3, rank: 8, mineGain: 1 }), bought: e => { if (mine(e.id)) api.ui('buy'); }, denied: e => { if (e.id === undefined || mine(e.id)) api.ui('deny'); },
    roundStart() { work.clear(); later.length = 0; s.deaf = s.ring = 0; cue('start'); }, roundEnd(e) { work.clear(); cue(won(e.winner) ? 'win' : 'lose', 1, e.reason === 'bomb' ? 1.9 : .45); }, half: () => cue('half', 1, .2),
    matchEnd(e) { later.length = 0; const a = now?.teams?.find?.(t => t.id === who(now?.me)?.team), b = now?.teams?.find?.(t => t !== a); cue((e.winner !== undefined ? won(e.winner) : a && b && a.score > b.score) ? 'matchwin' : 'matchlose', 1, .6); },
    say(e) { if (T() < next.say || (e.id !== undefined && !friend(e.id))) return; next.say = T() + .5; play('radio', { bus: 'ui', rank: 8 }); }, clock(e) { if (num(e.left) <= 10) cue('ten'); else play('radio', { bus: 'ui', rank: 7, gain: 1.3, rate: .85 }); }, takeover: () => api.ui('open')
  };

  // ---------- the town when nobody is shooting
  function town(dt, t) {
    if (opts.silentTown) return;
    if (!beds && loops.wind) { const b = loops.wind, g = G(0, N.amb), lp = F('lowpass', 3000, .4, g); beds = { g: g.gain, lp: lp.frequency }; for (const [p, o] of [[-.75, 0], [.75, .5]]) { const q = ac.createStereoPanner ? ac.createStereoPanner() : G(1); if (q.pan) q.pan.value = p; q.connect(lp); const n = ac.createBufferSource(); n.buffer = b; n.loop = true; n.playbackRate.value = p < 0 ? 1 : .985; n.connect(q); n.start(t, o * b.duration); }
      spots ||= places(); beds.gen = hold('generator', spots.generator, AIR.far, .5); }
    if (!beds) return; if (t > next.gust) { next.gust = t + rand(3, 9); s.gustTo = rand(.15, 1); } s.gust += (s.gustTo - s.gust) * (1 - Math.exp(-dt / 2.4)); const out = 1 - s.roof;
    glide(beds.g, loops.wind.level * (.1 + s.gust * .18) * mix(.5, 1, out), .3); glide(beds.lp, mix(480, 2200 + s.gust * 3400, out), .3); beds.gen?.set(1);
    const roam = (n, a, b, pool, list, gain, rate) => { if (t < next[n]) return; next[n] = t + rand(a, b); const p = list[rnd() * list.length | 0]; if (p) play(pool, { pos: p, air: AIR.far, bus: 'amb', rank: 10, gain, rate, send: .1 }); };
    roam('flag', 2.5, 8, 'flag', spots.flags, .6 + s.gust * .7, rand(.85, 1.1)); roam('dove', 14, 38, 'dove', spots.doves, .9, rand(.94, 1.05)); roam('creak', 18, 50, 'creak', spots.flags, .8, rand(.8, 1.05));
  }
  const places = L => { const b = L?.bounds, a = b?.min || [-36, 0, -32], c = b?.max || [36, 8, 32], X = u => mix(a[0], c[0], u), Z = u => mix(a[2], c[2], u), y = 6; return { generator: { x: X(.93), y: 1.5, z: Z(.4) }, flags: [{ x: X(.3), y, z: Z(.22) }, { x: X(.72), y, z: Z(.8) }, { x: X(.55), y, z: Z(.45) }], doves: [{ x: X(.12), y: 7, z: Z(.6) }, { x: X(.85), y: 7, z: Z(.12) }, { x: X(.45), y: 8, z: Z(.95) }] }; };
  // Fires and smokes come from the state, so they are right after a pause or a takeover too.
  function burning(S) { const run = (map, list, name, pos, k, gain) => { const near = (list || []).map(f => [f, pos(f)]).filter(q => q[1]).sort((a, b) => Math.hypot(a[1].x - me.x, a[1].z - me.z) - Math.hypot(b[1].x - me.x, b[1].z - me.z)).slice(0, 3), keep = new Set(); for (const [f, p] of near) { keep.add(f.id); let v = map.get(f.id); if (!v) { v = hold(name, p, AIR.loop, gain); if (!v) continue; map.set(f.id, v); } Object.assign(v.p, p); v.set(k(f)); } for (const [id, v] of map) if (!keep.has(id)) { v.end(); map.delete(id); } };
    run(fires, S?.fires, 'fire', f => { const c = f.cells; if (!c?.length) return at(f); let x = 0, y = 0, z = 0; for (const q of c) { x += q[0]; y += q[1]; z += q[2]; } return { x: x / c.length, y: y / c.length + .3, z: z / c.length }; }, f => clamp(.35 + (f.cells?.length || 8) / 14), 1); run(hisses, S?.smokes, 'hiss', q => { const p = at(q); return p && { ...p, y: p.y + .2 }; }, q => (num(q.t) < 3 ? 1 : .32) * clamp(num(q.k, 1)), .8); }
  function ringing() { if (s.ring < .02) { if (N.ring) { N.ring.gain.setTargetAtTime(0, T(), .2); for (const o of N.tones) o.stop(T() + 1.5); N.ring = null; } return; } if (!N.ring) { N.ring = G(0, N.sum); N.tones = [[3920, 1], [3947, .7], [6210, .22]].map(([f, a]) => { const o = ac.createOscillator(); o.frequency.value = f; o.connect(G(a, N.ring)); o.start(); return o; }); } N.ring.gain.setTargetAtTime(.022 * s.ring ** 1.4, T(), .05); }

  const api = {
    get ready() { return !!pools.marten && !!loops.wind; }, get context() { return ac; }, preload: () => load().catch(() => {}),
    start() {
      if (starting) { if (ac && !offline && ac.state !== 'running') ac.resume?.()?.catch?.(() => {}); return starting; }
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}   // an iPhone on silent still plays the game
      try { const C = globalThis.AudioContext || globalThis.webkitAudioContext; ac = opts.context || new C({ latencyHint: 'interactive' }); build();
        if (!offline) { ac.resume?.()?.catch?.(() => {}); const u = ac.createBufferSource(); u.buffer = ac.createBuffer(1, 1, 22050); u.connect(ac.destination); u.start(); const wake = () => { if (ac.state !== 'running' && !document.hidden) ac.resume?.()?.catch?.(() => {}); }; document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend?.()?.catch?.(() => {}) : wake()); for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true }); }
        return starting = load().then(() => api.ready, () => false); } catch (e) { console.warn('audio off:', e?.message || e); ac = N = null; return starting = Promise.resolve(false); }
    },
    setVolume(v) { volume = clamp(num(v, .8)); setGain(); }, setMuted(b) { muted = !!b; setGain(); }, setSight(f) { sight = typeof f === 'function' ? f : null; cache.clear(); }, place(L) { const p = places(L); if (spots) { Object.assign(spots.generator, p.generator); spots.flags = p.flags; spots.doves = p.doves; } else spots = p; },
    setScene(n) { if (SCENES[n]) scene = n; },
    event(e, S) { if (S) now = S; if (!e || !on()) return; try { ON[e.type]?.(e); } catch (x) { if (opts.strict) throw x; } },
    update(dt, q = {}) {
      dt = clamp(num(dt, .016), 0, .25); if (q.S) now = q.S; me.x = num(q.x, me.x); me.z = num(q.z, me.z); me.yaw = num(q.yaw, me.yaw); const f = who(now?.me); let y = num(q.y, me.y - (q.y === undefined ? 0 : 1.6)); if (f && Math.hypot(f.x - me.x, f.z - me.z) < .5 && y - f.y < .7) y += 1.6; me.y = y; if (!on()) return;
      const t = T(), C = SCENES[scene]; ears(); for (let i = later.length - 1; i >= 0; i--) if (later[i] && later[i].t <= t) later.splice(i, 1)[0].f();
      if (t > next.roof) { next.roof = t + .16; s.roofTo = roof(me.x, me.y, me.z); } s.roof += (s.roofTo - s.roof) * (1 - Math.exp(-dt / .12));
      s.duck *= Math.exp(-dt / .55); s.ring *= Math.exp(-dt / 1.5); s.deaf *= Math.exp(-dt / .9); const b = clamp(num(q.blind)); s.blind = Math.max(b, s.deaf); s.ring = Math.max(s.ring, b * .9);
      glide(N.world.gain, C.world * (1 - .72 * s.duck), .03); glide(N.own.gain, 1 - .45 * s.duck, .03); glide(N.amb.gain, C.amb * (1 - .9 * s.duck), .05); glide(N.lp.frequency, C.lp, .2); glide(N.dry.gain, 1 - .6 * s.blind - .25 * s.blind ** 3, .03); glide(N.wet.gain, .75 * s.blind, .03); ringing();
      for (const [id, w] of work) if (t > w.t) { const P = who(id); if (!P?.alive || w.left-- < 1) { work.delete(id); continue; } w.t = t + rand(...w.gap); act({ id }, w.pool, AIR.work, { rank: 3, h: .3, mineGain: .75, hrtf: true, send: .08 }); }
      burning(now); town(dt, t);
    },
    ui(name = 'click') { if (!on()) return; const n = /hover|focus|tick/.test(name) ? 'hover' : /deny|error|no$/.test(name) ? 'deny' : /buy|bought/.test(name) ? 'buy' : /toggle|switch|slide/.test(name) ? 'toggle' : /open|view|map/.test(name) ? 'open' : /close|back|pause/.test(name) ? 'close' : /hitmark/.test(name) ? 'hitmark' : pools[name] ? name : 'click'; play(n, { bus: 'ui', rank: 7, room: 0 }); },
    stats: () => ({ state: ac?.state || 'none', ready: api.ready, voices: live.size, hrtf: hrtfs, roof: s.roof, blind: s.blind, latency: ac ? (ac.baseLatency || 0) + (ac.outputLatency || 0) : 0, pools: Object.fromEntries(Object.entries(pools).map(([k, v]) => [k, v.length])), loops: Object.keys(loops) }), _play: play, _s: s
  };
  return api;
}
