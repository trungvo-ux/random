// Everything you hear. createAudio() is inert until start() is called from a click; if the browser refuses audio, or a file
// is missing, every method still works and does nothing. Recordings live in assets/audio (see dev/audio/build.py), the rest is js/audio/synth.js.
// Beyond the contract: setVolume(0..1), engine('start'|'idle'|'away'|'stop', pos), setSight(layout.sight), preload(), and `focus` 0..1 in update().
import MAN from './audio/manifest.js';
import * as synth from './audio/synth.js';

const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, num = (v, d = 0) => Number.isFinite(+v) && v !== null ? +v : d;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const KIN = { jaguar: 'cat', panther: 'cat', caiman: 'cai', anaconda: 'ana' };
//            gain, metres at full level: how far each call carries
const CALLS = { idle: [.5, 3], alert: [.8, 4.5], growl: [.95, 5.5], roar: [1.25, 10], chase: [1.2, 7], bite: [1.3, 6] };
// What a foot meets, back to front: pool, gain, low-pass Hz, chance, delay s
const FEET = {
  litter: [['boot', .5, 3200], ['crunch', .42, 5200], ['leaf', .5, 6200], ['tick', .32, 9000, .22, .05]],
  dirt:   [['boot', .8, 4200], ['grass', .42, 5000], ['leaf', .1, 4500, .4]],
  moss:   [['boot', .5, 1100], ['grass', .4, 2600], ['leaf', .13, 3800, .6]],
  mud:    [['squish', .62, 4200], ['boot', .42, 900]],
  wood:   [['woodstep', .85, 5000], ['boot', .32, 3500], ['tick', .12, 6000, .15, .06]],
  rock:   [['stone', .8, 6500], ['boot', .4, 4000], ['grass', .14, 6000, .5]],
  water:  [['wade', .85, 7500], ['boot', .16, 500], ['plop', .22, 5000, .3, .12]] };
const GAIT = { crouch: { g: .38, lp: .42, r: .93, a: .028, cloth: .1, gear: .08 }, walk: { g: .6, lp: .8, r: 1, a: .003, cloth: .16, gear: .25 }, run: { g: 1, lp: 1.25, r: 1.05, a: .001, cloth: .34, gear: .55 } };
const SCENES = { menu: { world: .7, lp: 20000, life: 1, foley: .6, body: 0, tension: .25 }, play: { world: 1, lp: 20000, life: 1, foley: 1, body: 1, tension: 1 }, pause: { world: .3, lp: 1100, life: .6, foley: .5, body: 0, tension: .3 }, dead: { world: .4, lp: 620, life: .15, foley: .5, body: 1, tension: .5 }, won: { world: .95, lp: 20000, life: 1, foley: .8, body: .4, tension: 0 } };

export function createAudio(opts = {}) {
  const base = opts.base || new URL('../assets/audio/', import.meta.url), touch = opts.touch ?? !!globalThis.matchMedia?.('(pointer: coarse)').matches, R = opts.seed ? synth.random(opts.seed) : Math.random;
  const rand = (a, b) => a + (b - a) * R(), pools = {}, decks = {}, loops = {}, beds = {}, hush = [], perches = [], frogs = [], raw = {}, live = new Set(), MAXV = touch ? 22 : 44;
  let ac = null, N = null, starting = null, offline = !!opts.context, muted = false, volume = .8, scene = 'menu', sight = null, eng = null, bat = 1;
  const me = { x: 0, y: 0, z: 0, yaw: 0 }, s = { danger: 0, exposure: 0, heart: 0, rain: 0, water: 0, canopy: 1, focus: 0, calm: 1, tension: 0, breath: 0, breathAsk: 0, gust: .4, duck: 0 };
  const next = { bird: 0, frog: 0, drip: 0, far: 0, beat: 0, breath: 0, gust: 0, startle: 0, own: 0 }; let inhale = true, foot = 1, deadAt = 0, lastCall = {}, gustTo = .4;
  const on = () => ac && N && (offline || ac.state === 'running');

  // ---------- graph
  const G = (v, ...to) => { const g = ac.createGain(); g.gain.value = v; for (const t of to) g.connect(t); return g; };
  const F = (type, f, q, ...to) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = Math.min(f, ac.sampleRate * .48); n.Q.value = q; for (const t of to) n.connect(t); return n; };
  const comp = (th, ratio, knee, at, rel) => { const c = ac.createDynamicsCompressor(); c.threshold.value = th; c.ratio.value = ratio; c.knee.value = knee; c.attack.value = at; c.release.value = rel; return c; };
  const pan = v => { if (!ac.createStereoPanner) return G(1); const p = ac.createStereoPanner(); p.pan.value = v; return p; };
  function build() {
    N = {}; N.vol = G(0, ac.destination);
    // last in line: linear to .7, then bends, and cannot leave +-.96 whatever comes in
    N.clip = ac.createWaveShaper(); const c = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < .7 ? a : .7 + .26 * Math.tanh((a - .7) / .26)); } N.clip.curve = c; N.clip.connect(N.vol);
    N.trim = G(.8, N.clip); N.limit = comp(-7, 20, 0, .002, .14); N.limit.connect(N.trim); N.comp = comp(-19, 2.6, 14, .012, .28); N.comp.connect(N.limit); N.sum = G(.72, N.comp);
    N.worldLP = F('lowpass', 20000, .5, N.sum); N.world = G(1, N.worldLP);
    N.reverb = ac.createConvolver(); N.reverb.buffer = synth.forestIR(ac, touch ? .7 : 1.3); N.wet = G(.55, N.world); N.reverb.connect(N.wet);
    for (const k of ['bed', 'life', 'beast', 'foley']) N[k] = G(k === 'bed' || k === 'life' ? 0 : 1, N.world); for (const k of ['body', 'tension', 'ui']) N[k] = G(k === 'tension' ? 0 : 1, N.sum);
    // Chromium frees its HRTF tables when the last HRTF panner goes and can deadlock reloading them mid-play. Holding one forever loads them once, up front.
    if (!touch) { N.ear = ac.createPanner(); N.ear.panningModel = 'HRTF'; }
    ears(); setGain();
  }
  const setGain = () => { if (N) N.vol.gain.setTargetAtTime(muted ? 0 : volume * volume, ac.currentTime, .025); };
  const seen = new Map(), glide = (p, v, tc = .08) => { const o = seen.get(p); if (o !== undefined && Math.abs(o - v) < Math.max(1e-4, Math.abs(o) * .004)) return; seen.set(p, v); p.setTargetAtTime(v, ac.currentTime, tc); };

  // ---------- files
  const get = n => raw[n] ||= fetch(new URL(n + '.mp3', base)).then(r => { if (!r.ok) throw new Error(n + ': ' + r.status); return r.arrayBuffer(); });
  const names = [...Object.keys(MAN.sprites), ...Object.keys(MAN.loops)];
  const decode = async n => { const b = (await get(n)).slice(0); return new Promise((ok, no) => { const p = ac.decodeAudioData(b, ok, no); p?.then?.(ok, no); }); };
  function slice(buf, tab) { const d = buf.getChannelData(0), sr = buf.sampleRate, m = Math.min(d.length, .14 * sr | 0); let k = 0; for (let i = 0; i < m; i++) if (Math.abs(d[i]) > Math.abs(d[k])) k = i; const off = Math.abs(d[k]) > .25 ? k / sr - MAN.mark : 0;
    for (const [pool, t, len] of tab) { const a = Math.max(0, Math.round((t + off) * sr)), n = Math.min(Math.ceil(len * sr), d.length - a); if (n < 32) continue; const b = ac.createBuffer(1, n, sr), o = b.getChannelData(0); o.set(d.subarray(a, a + n)); const f = Math.min(48, n >> 2); for (let i = 0; i < f; i++) { o[i] *= i / f; o[n - 1 - i] *= i / f; } (pools[pool] ||= []).push(b); } }
  // Files carry a little more than one period; cut exactly one from the inside, so decoder padding never matters.
  function seam(buf, period) { const d = buf.getChannelData(0), sr = buf.sampleRate, L = Math.round(period * sr), a = Math.round(.11 * sr), f = Math.round(.06 * sr); if (d.length < a + L) return buf; const b = ac.createBuffer(1, L, sr), o = b.getChannelData(0); o.set(d.subarray(a, a + L)); for (let j = 0; j < f; j++) { const i = L - f + j, u = j / f; o[i] = o[i] * (1 - u) + d[a + i - L] * u; } return b; }
  async function load() {
    const soft = f => f.catch(e => { console.warn('audio:', e?.message || e); }), tick = () => offline ? null : new Promise(r => setTimeout(r, 0));
    await Promise.all([...Object.entries(MAN.sprites).map(([n, tab]) => soft(decode(n).then(b => slice(b, tab)))), ...Object.entries(MAN.loops).map(([n, p]) => soft(decode(n).then(b => { loops[n] = seam(b, p); if (n !== 'engine') bed(n); }))),
      soft((async () => { for (const k of ['wind', 'shimmer', 'drone']) { await tick(); loops[k] = synth[k](ac); bed(k); } })())]);
  }
  // A mono loop becomes wide by playing twice, half a period apart, left and right.
  function bed(n) { const to = { birds: 'life', crickets: 'life', shimmer: 'life', scrape: 'tension', drone: 'tension' }[n] || 'bed', b = loops[n], out = G(0, N[to]), lp = F('lowpass', 18000, .4, out), rate = { leaves: .94, scrape: .8 }[n] || 1; beds[n] = { out: out.gain, lp: lp.frequency };
    if (n === 'wind') { const m = F('peaking', 420, .8, lp); m.gain.value = 7; beds.wind.mid = m.frequency; const h = F('highpass', 110, .5, m); play1(b, rate, h, 0); return; }
    if (b.numberOfChannels > 1) return play1(b, rate, lp, 0); for (const [p, o] of [[-.72, 0], [.72, .5]]) { const q = pan(p); q.connect(lp); play1(b, rate * (p < 0 ? 1 : .993), q, o * b.duration); } }
  function play1(b, rate, to, off) { const q = ac.createBufferSource(); q.buffer = b; q.loop = true; q.playbackRate.value = rate; q.connect(to); q.start(ac.currentTime, off); return q; }

  // ---------- one-shots
  function draw(pool) { const p = pools[pool]; if (!p?.length) return null; let d = decks[pool]; if (!d?.length) { const last = d?.last; d = decks[pool] = p.map((_, i) => i).sort(() => R() - .5); if (p.length > 1 && d[d.length - 1] === last) d.unshift(d.pop()); } const i = d.pop(); d.last = i; decks[pool].last = i; return p[i]; }
  const at = p => { if (!p) return null; const x = num(p.x ?? p[0], NaN), z = num(p.z ?? p[2], NaN); return Number.isFinite(x + z) ? { x, y: num(p.y ?? p[1], me.y), z } : null; };
  const dist = p => Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z);
  // o: gain, rate, lp, hp, when, offset, dur, attack, bus, pan | pos + ref, send, hrtf, vital
  function shot(b, o = {}) {
    if (!b || !on() || (live.size >= MAXV && !o.vital)) return null; const t = Math.max(ac.currentTime, o.when || 0), rate = clamp(o.rate || 1, .25, 4), src = ac.createBufferSource(), g = ac.createGain(), bus = N[o.bus || 'foley'], nodes = [src, g]; src.buffer = b; src.playbackRate.value = rate; let gain = num(o.gain, 1), lp = o.lp || 18000, end = g, send = num(o.send, .1);
    const len = Math.min((b.duration - (o.offset || 0)) / rate, o.dur || 1e9), a = Math.min(o.attack || .001, len * .4);
    if (o.pos) { const d = dist(o.pos), clear = sight ? clamp(num(sight(me.x, me.y + 1.6, me.z, o.pos.x, o.pos.y + .6, o.pos.z), 1)) : 1 - smooth(6, 60, d) * .6, f = o.bus === 'beast' ? s.focus : 0;
      lp = Math.min(lp, Math.max(420, 17000 * Math.exp(-d / (52 + f * 45)) * (1 - (1 - clear) * .62 * (1 - f * .6)))); gain *= 1 - (1 - clear) * .22; send += clamp(d / 70) * .5;
      const p = ac.createPanner(); p.panningModel = o.hrtf && !touch && d < 45 ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = (o.ref || 3) * (1 + f * .5); p.rolloffFactor = 1.15; p.maxDistance = 400;
      const near = Math.max(.6 - d, 0); setPos(p, o.pos.x, o.pos.y + .5, o.pos.z + near); nodes.push(p); end = p; }
    else if (o.pan) { end = pan(clamp(o.pan, -1, 1)); nodes.push(end); }
    let head = src; const chain = f => { head.connect(f); head = f; nodes.push(f); }; if (o.hp) chain(F('highpass', o.hp, .5)); if (lp < 17500) chain(F('lowpass', lp, .5)); head.connect(g); if (end !== g) g.connect(end); end.connect(bus);
    if (send > .01 && !['ui', 'body'].includes(o.bus)) { const w = G(send, N.reverb); end.connect(w); nodes.push(w); }
    const v = g.gain; v.setValueAtTime(0, t); v.linearRampToValueAtTime(gain, t + a); const off = o.dur ? Math.min(.09, len * .4) : Math.min(.008, len * .2); v.setValueAtTime(gain, t + Math.max(a, len - off)); v.linearRampToValueAtTime(0, t + len);
    const voice = { src, g: v, end: t + len, stop: (q = .15) => { try { v.cancelScheduledValues(ac.currentTime); v.setTargetAtTime(0, ac.currentTime, q / 3); src.stop(ac.currentTime + q * 2); } catch {} } }; live.add(voice); src.onended = () => { live.delete(voice); for (const n of nodes) n.disconnect(); }; src.start(t, o.offset || 0); src.stop(t + len + .02); return voice;
  }
  const setPos = (n, x, y, z) => { if (n.positionX) { n.positionX.value = x; n.positionY.value = y; n.positionZ.value = z; } else n.setPosition(x, y, z); };
  function ears() { const l = ac.listener, x = Math.sin(me.yaw), z = Math.cos(me.yaw), y = me.y + 1.6; if (l.positionX) { l.positionX.value = me.x; l.positionY.value = y; l.positionZ.value = me.z; l.forwardX.value = x; l.forwardY.value = 0; l.forwardZ.value = z; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; } else { l.setPosition(me.x, y, me.z); l.setOrientation(x, 0, z, 0, 1, 0); } }
  const scare = (p, r = 26, secs = 9) => { hush.push({ x: p.x, z: p.z, r, t: ac.currentTime + secs }); if (hush.length > 12) hush.shift(); }, hushed = p => hush.some(h => Math.hypot(p.x - h.x, p.z - h.z) < h.r);

  // ---------- living forest: a few birds that keep their perch and their voice, so a silence has a place
  const around = (r0, r1, y0, y1) => { const a = rand(0, 6.283), r = rand(r0, r1); return { x: me.x + Math.sin(a) * r, y: me.y + rand(y0, y1), z: me.z + Math.cos(a) * r }; };
  function wildlife(t) {
    while (hush.length && hush[0].t < t) hush.shift(); const quiet = s.calm ** 1.6 * (1 - s.rain * .8) * SCENES[scene].life;
    const roost = (list, n, pool, r0, r1, y0, y1) => { for (let i = list.length - 1; i >= 0; i--) if (Math.hypot(list[i].x - me.x, list[i].z - me.z) > r1 * 1.5 || R() < .02) list.splice(i, 1); while (list.length < n && pools[pool]) list.push({ ...around(r0, r1, y0, y1), clip: R() * pools[pool].length | 0, rate: rand(.82, 1.08) }); };
    if (t > next.bird) { next.bird = t + rand(.9, 3.4) / Math.max(.06, quiet); roost(perches, 6, 'bird', 11, 44, 7, 20); const p = perches[R() * perches.length | 0]; if (p && R() < quiet * 1.6 && !hushed(p)) shot(pools.bird?.[p.clip], { pos: p, ref: 7, gain: rand(.6, 1.1), rate: p.rate * rand(.985, 1.015), bus: 'life', send: .3 }); }
    if (t > next.frog) { next.frog = t + rand(.7, 3.6) / Math.max(.06, quiet); if (s.water > .25 || R() < .12) { roost(frogs, 4, 'frog', 7, 24, 0, .4); const p = frogs[R() * frogs.length | 0]; if (p && !hushed(p) && R() < quiet * 1.5) for (let k = 0, n = R() < .4 ? 2 : 1; k < n; k++) shot(pools.frog?.[p.clip], { pos: p, ref: 4, gain: rand(.3, .55), rate: p.rate * .9, when: t + k * rand(.5, .8), bus: 'life', send: .16 }); } }
    if (t > next.far) { next.far = t + rand(28, 70); if (quiet > .5 && R() < .75) { const p = around(60, 95, 8, 18), b = draw('far'); shot(b, { pos: p, ref: 14, gain: .55, rate: rand(.8, .95), bus: 'life', send: .5 }); } }
    // what is left of the night's rain, falling leaf to leaf close by
    if (t > next.drip) { next.drip = t + rand(.5, 3.4) / (1 + s.rain * 2 + s.canopy * .6); if (s.canopy > .2) shot(draw('drip'), { pos: around(1.5, 9, 0, 2), ref: 2, gain: rand(.12, .4) * (1 - s.focus * .6), rate: rand(.75, 1.35), lp: rand(2500, 9000) }); }
    if (s.danger > .42 && s.calm > .5 && t > next.startle && scene === 'play') { next.startle = t + 26; const p = around(11, 19, 5, 9); let q = t; for (let i = 0; i < 6; i++) { shot(pools.wing?.[0], { pos: { x: p.x + i * .7, y: p.y + i * .5, z: p.z }, ref: 4, gain: .5 * (1 - i * .12), rate: 1.25 + i * .06, when: q, bus: 'foley' }); q += .14 - i * .008; } for (let i = 0; i < 2; i++) shot(pools.bird?.[7], { pos: p, ref: 6, gain: .5, rate: 1.3, dur: .4, when: t + .05 + i * .33, bus: 'foley', send: .3 }); }
  }
  function body(t) {
    const S = SCENES[scene]; if (!S.body) { next.beat = next.breath = t; return; }
    const bpmIn = s.heart > 3, fear = Math.max(bpmIn ? (s.heart - 62) / 80 : s.heart, s.danger * .85, s.exposure * .35), late = scene === 'dead' ? (t - deadAt) / 6 : 0;
    if (t + .06 > next.beat) { const bpm = late ? mix(78, 34, clamp(late)) : bpmIn ? clamp(s.heart, 40, 190) : mix(62, 138, clamp(fear)), T = 60 / bpm, w = Math.max(t, next.beat), g = (late ? .5 * (1 - late) : smooth(.16, .95, fear) * .4) * S.body; if (g > .01) { const k = rand(.92, 1.05); shot(pools.lub?.[0], { gain: g, rate: k, when: w, bus: 'body', vital: 1 }); shot(pools.dub?.[0], { gain: g * .66, rate: k, when: w + Math.min(.3, T * .36), bus: 'body', vital: 1 }); } next.beat = w + T * rand(.975, 1.025); }
    if (t > next.breath && !late) { const l = clamp(Math.max(s.breath, s.danger * .5, s.exposure * .3)); if (l > .1) { const T = mix(1.75, .46, l ** .8), g = mix(.05, .5, l) * S.body * (inhale ? .75 : 1); shot(draw(inhale ? 'inhale' : 'exhale'), { gain: g, rate: mix(.82, 1.22, l) * rand(.96, 1.04), lp: mix(2600, 7500, l), bus: 'body', pan: rand(-.06, .06) }); next.breath = t + T * (inhale ? .85 : 1.15) * rand(.93, 1.08); inhale = !inhale; } else next.breath = t + .4; }
  }

  const api = {
    get ready() { return !!pools.boot; }, get context() { return ac; },
    preload() { for (const n of names) get(n).catch(() => { delete raw[n]; }); },
    start() {
      if (starting) { if (ac && !offline && !muted && ac.state !== 'running') ac.resume?.()?.catch?.(() => {}); return starting; }
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}   // an iPhone on silent still plays the jungle
      try { const C = globalThis.AudioContext || globalThis.webkitAudioContext; ac = opts.context || new C({ latencyHint: 'interactive' }); build(); if (!offline) { ac.resume?.()?.catch?.(() => {});
        const wake = () => { if (ac.state !== 'running' && !document.hidden) ac.resume?.()?.catch?.(() => {}); }; document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend?.()?.catch?.(() => {}) : wake()); for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true }); }
        return starting = load().then(() => true, () => false); } catch (e) { console.warn('audio off:', e?.message || e); ac = N = null; return starting = Promise.resolve(false); }
    },
    setMuted(b) { muted = !!b; setGain(); }, setVolume(v) { volume = clamp(num(v, .8)); setGain(); }, setSight(f) { sight = typeof f === 'function' ? f : null; },
    setScene(n) { if (!SCENES[n] || n === scene) return; scene = n; if (!ac) return; if (n === 'dead') { deadAt = next.beat = ac.currentTime; } if (n === 'play') { s.calm = Math.max(s.calm, .6); s.breath = s.breathAsk = 0; hush.length = 0; bat = 1; } },
    breath(l) { s.breathAsk = clamp(num(l)); },
    update(dt, q = {}) {
      dt = clamp(num(dt, .016), 0, .25); if (q.pos) { me.x = num(q.pos.x, me.x); me.y = num(q.pos.y, me.y); me.z = num(q.pos.z, me.z); } me.yaw = num(q.yaw, me.yaw);
      s.danger = clamp(num(q.danger)); s.exposure = clamp(num(q.exposure)); s.heart = num(q.heart); s.rain = clamp(num(q.rain)); s.water = clamp(num(q.nearWater)); s.canopy = clamp(num(q.underCanopy, 1)); if (!on()) return;
      const t = ac.currentTime, S = SCENES[scene], ease = (k, to, up, down = up) => { s[k] += (to - s[k]) * (1 - Math.exp(-dt / (to > s[k] ? up : down))); };
      ease('focus', clamp(num(q.focus)), .18, .3); ease('calm', 1 - smooth(.12, .5, s.danger), 7, .7); ease('tension', smooth(.08, .9, Math.max(s.danger, s.exposure * .6)), 1.4, 5); ease('breath', s.breathAsk, .5, 1.6); ease('duck', 0, 1, 1.1);
      if (t > next.gust) { next.gust = t + rand(2.5, 8); gustTo = rand(.15, 1) ** 1.4 + s.rain * .3; } ease('gust', gustTo, 1.7, 2.6);
      ears(); const still = s.calm * (1 - s.rain * .75), f = s.focus, dk = 1 - s.duck * .75, B = (n, v, lp, tc = .12) => { const b = beds[n]; if (!b) return; glide(b.out, v, tc); if (lp) glide(b.lp, lp, tc); };
      glide(N.world.gain, S.world); glide(N.worldLP.frequency, S.lp, .25); glide(N.bed.gain, (1 - f * .72) * dk); glide(N.life.gain, S.life * (1 - f * .55) * dk); glide(N.beast.gain, 1 + f * .9); glide(N.foley.gain, S.foley * (1 - f * .3)); glide(N.body.gain, 1 - f * .35); glide(N.tension.gain, S.tension * dk * (1 - f * .4)); glide(N.wet.gain, .55 + f * .15);
      B('wind', .026 + s.gust * .07, 1300 + s.gust * 3200, .3); if (beds.wind) glide(beds.wind.mid, 300 + s.gust * 420, .4); B('leaves', (.012 + s.gust ** 1.5 * .1) * mix(.35, 1, s.canopy), 3200 + s.gust * 5200, .3);
      B('river', smooth(0, 1, s.water) * .3, 1400 + s.water ** 2 * 12000); B('lap', smooth(.45, 1, s.water) * .2); B('rain', s.rain ** .8 * mix(.42, .34, s.canopy), mix(14000, 3400, s.canopy));
      B('birds', still ** 1.3 * .42, 7500); B('crickets', (.04 + still * .3) * .32); B('shimmer', (.06 + still * .94) * mix(.04, .085, s.canopy) * (.7 + .3 * s.gust)); B('drone', s.tension * .15); B('scrape', s.tension ** 2 * .13 * (.6 + .4 * Math.sin(t * .37)), 900 + s.tension * 2600);
      wildlife(t); body(t);
    },
    step({ surface = 'litter', gait = 'walk', pos, own = true, weight = 1 } = {}) {
      if (!on()) return; const L = FEET[surface] || FEET.litter, g = GAIT[gait] || GAIT.walk, t = ac.currentTime, p = at(pos);
      if (own) { foot = -foot; const side = foot * .11, k = g.g * rand(.82, 1.08); for (const [pool, a, lp, ch = 1, d = 0] of L) if (R() < ch) shot(draw(pool), { gain: a * k * rand(.75, 1.15), rate: g.r * rand(.9, 1.12), lp: lp * g.lp * rand(.8, 1.2), attack: g.a, when: t + d + rand(0, .012), pan: side, send: .05 }); shot(draw('cloth'), { gain: g.cloth * rand(.5, 1), rate: rand(.88, 1.2), lp: 5200, attack: .02, when: t + rand(.02, .09), pan: -side, send: 0 }); if (R() < g.gear) shot(draw('gear'), { gain: g.cloth * rand(.35, .8), rate: rand(.85, 1.15), lp: 7000, when: t + rand(.03, .14), pan: -side * 2, send: 0 }); return; }
      if (!p) return; scare(p, 17, 6); const d = dist(p); if (d > 60) return; const w = clamp(num(weight, 1), .3, 2), k = w * mix(.55, 1, g.g), o = { pos: p, ref: 2.6, bus: 'beast', hrtf: true };
      shot(draw(g.g > .9 ? 'thud' : 'pad'), { ...o, gain: k * 1.05, rate: rand(.8, .98) / w ** .2 }); const n = d < 26 ? L : L.slice(0, 2); for (const [pool, a, lp, ch = 1, dl = 0] of n) if (pool !== 'boot' && R() < ch) shot(draw(pool), { ...o, gain: a * k * rand(.7, 1.1), rate: rand(.72, .9), lp: lp * .85, when: t + dl + rand(.005, .03), attack: .004 });
    },
    rustle(pos, amount = .5) { if (!on()) return; const p = at(pos), a = clamp(num(amount, .5)), t = ac.currentTime, own = !p || dist(p) < 1.6; if (own) { if (t < next.own) return; next.own = t + .085; } const o = own ? { pan: rand(-.35, .35), send: .05 } : { pos: p, ref: 3, hrtf: true, bus: 'beast', send: .1 };
      for (let i = 0, n = 1 + Math.round(a * 1.7); i < n; i++) { const b = draw(R() < .45 + a * .4 ? 'brush' : 'leaf'); if (!b) return; const dur = Math.min(b.duration * .9, rand(.22, .4) + a * .45); shot(b, { ...o, gain: mix(.14, .75, a) * rand(.6, 1.05), rate: rand(.76, 1.12), lp: mix(3200, 9500, a), offset: rand(0, Math.max(0, b.duration - dur)), dur, attack: .035, when: t + i * rand(.02, .11) }); } },
    twig(pos) { if (!on()) return; const p = at(pos), own = !p || dist(p) < 1.6, k = own ? { pan: rand(-.1, .1), send: .3 } : { pos: p, ref: 4, hrtf: true, bus: 'beast', send: .25 }; shot(draw('twig'), { ...k, gain: 1.05, rate: rand(.82, 1.12), lp: 9500, vital: 1 }); shot(draw('leaf'), { ...k, gain: .22, lp: 5000, rate: rand(.8, 1) }); },
    splash(pos, amount = .5) { if (!on()) return; const p = at(pos), a = clamp(num(amount, .5)), k = !p || dist(p) < 1.6 ? { pan: rand(-.12, .12), send: .1 } : { pos: p, ref: 4 + a * 3, hrtf: true, bus: 'beast', send: .15 }; if (a > .4) shot(draw('splash'), { ...k, gain: .35 + a * .6, rate: rand(1.12, .86), attack: .004 }); if (a <= .6) shot(draw('wade'), { ...k, gain: .38 + a * .6, rate: rand(.85, 1.15), lp: 3000 + a * 9000 }); if (R() < .6) shot(draw('plop'), { ...k, gain: .2 + a * .25, rate: rand(.8, 1.2), when: ac.currentTime + rand(.08, .3) }); },
    thunder() { if (!on()) return; const near = R(); shot(draw('thunder'), { gain: mix(.7, 1.4, near), rate: rand(.8, 1.08), lp: mix(650, 5200, near * near), pan: rand(-.6, .6), send: .45, vital: 1, attack: .02 }); s.calm *= .5; },
    throwWhoosh() { if (!on()) return; shot(draw('swish'), { gain: .5, rate: rand(.62, .78), attack: .01, pan: .18, send: .02 }); shot(draw('swish'), { gain: .3, rate: rand(1, 1.2), pan: .25, when: ac.currentTime + .05, send: .02 }); shot(draw('cloth'), { gain: .4, rate: rand(.95, 1.15), pan: .15, send: 0 }); },
    impact(pos, surface = 'litter') { if (!on()) return; const p = at(pos) || { ...me }, k = { pos: p, ref: 7, hrtf: true, send: .22 }, r = rand(.88, 1.14), t = ac.currentTime, hit = (pool, gain, more) => shot(draw(pool), { ...k, gain, rate: r, ...more });
      if (surface === 'water') { hit('plop', 1); hit('wade', .5, { when: t + .03 }); } else if (surface === 'rock') { hit('rock', 1); hit('tick', .35, { when: t + .16 }); } else if (surface === 'wood' || surface === 'tree') { hit('knock', 1); hit('leaf', .22, { when: t + .1 }); } else if (surface === 'mud') { hit('squish', .8); hit('pad', .7); } else { hit('pad', .8, { rate: 1.3 * r }); hit('leaf', surface === 'dirt' ? .3 : .75, { lp: 7000 }); hit('crunch', surface === 'moss' ? .2 : .5, { when: t + .01 }); hit('leaf', .28, { when: t + rand(.14, .24), lp: 5000 }); } },
    animal(species, call = 'idle', pos) {
      if (!on()) return; const kin = KIN[species], c = CALLS[call], p = at(pos) || { ...me }; if (!kin || !c) return; const key = species + call, t = ac.currentTime; if (t - (lastCall[key] ?? -9) < .14) return; lastCall[key] = t; if (call !== 'idle') scare(p, 34, 14); else scare(p, 20, 8);
      const clip = draw(kin + '_' + call), k = { pos: p, ref: c[1], bus: 'beast', hrtf: true, vital: 1, rate: (species === 'panther' ? .9 : 1) * rand(.95, 1.06) }; shot(clip, { ...k, gain: c[0] * (call === 'idle' && kin !== 'cat' ? 1.9 : 1), send: call === 'roar' ? .4 : .14 });
      if (call === 'chase' && kin === 'cat') shot(draw('pant'), { ...k, gain: .5, ref: 3, when: t + 1.55 }); if (call === 'bite') { bat = -bat; s.duck = 1; shot(draw('thud'), { gain: .95, rate: .8, bus: 'body', vital: 1, when: t + .12, pan: .2 * bat }); shot(draw('cloth'), { gain: .7, rate: .85, when: t + .16 }); }
    },
    engine(mode, pos) {
      if (!on()) return; const t = ac.currentTime, p = at(pos) || eng?.pos || { ...me };
      if (mode === 'stop') { if (eng) { eng.start?.stop(); eng.g.gain.cancelScheduledValues(t); eng.g.gain.setTargetAtTime(0, t, .25); eng.src.stop(t + 1.5); eng = null; } return; } if (!loops.engine) return;
      if (!eng) { const g = G(0), lp = F('lowpass', 6000, .5), q = ac.createPanner(); q.panningModel = 'equalpower'; q.distanceModel = 'inverse'; q.refDistance = 5; q.rolloffFactor = 1; lp.connect(g); g.connect(q); q.connect(N.foley); q.connect(G(.25, N.reverb)); eng = { g, lp, q, pos: p, src: play1(loops.engine, 1, lp, 0) }; }
      eng.pos = p; setPos(eng.q, p.x, p.y + .4, p.z);
      if (mode === 'start') { eng.start = shot(draw('engineStart'), { pos: p, ref: 5, gain: .95, vital: 1, send: .2 }); const w = t + (pools.engineStart ? 3.25 : 0); eng.g.gain.setValueAtTime(0, w); eng.g.gain.linearRampToValueAtTime(.62, w + .45); eng.mode = 'idle'; }
      else if (mode === 'idle') { if (eng.mode !== 'idle') { eng.g.gain.setTargetAtTime(.62, t, .15); eng.src.playbackRate.setTargetAtTime(1, t, .4); } eng.mode = 'idle'; }
      else if (mode === 'away' && eng.mode !== 'away') { eng.mode = 'away'; const v = eng.g.gain, r = eng.src.playbackRate, l = eng.lp.frequency; v.cancelScheduledValues(t); v.setTargetAtTime(.8, t, .3); v.setTargetAtTime(0, t + 3, 4.2); r.setTargetAtTime(1.85, t, .8); r.setTargetAtTime(1.72, t + 5, 3); l.setTargetAtTime(500, t + 2.5, 5); shot(draw('splash'), { pos: p, ref: 5, gain: .5, rate: .8, attack: .15 }); }
    },
    ui(name = 'click') { if (!on()) return; const u = (pool, i, gain, rate = 1, d = 0, lp) => shot(i < 0 ? draw(pool) : pools[pool]?.[i], { bus: 'ui', gain, rate, lp, when: ac.currentTime + d });
      if (/hover|focus|tick/.test(name)) u('ui', 1, .16, 1.1, 0, 5000); else if (/pick|item|take|collect/.test(name)) { u('gear', -1, .7, .95); u('uiMetal', 0, .4, .9, .12, 6000); u('cloth', -1, .4, 1, .05); } else if (/install|part|fit|objective|done|complete/.test(name)) { u('uiDrop', 0, .5, .9); u('uiLatch', 0, .55, .85, .14, 7000); } else if (/open|close|toggle|view|switch|map|pause|back/.test(name)) u('uiSwitch', 0, .3, .9, 0, 5500);
      else if (/deny|error|empty|no$/.test(name)) { u('uiDrop', 0, .4, 1.2); } else if (/alert|detect|spot|warn/.test(name)) { u('thud', 0, .55, .62, 0, 900); u('uiDrop', 0, .25, .6); } else u('ui', 0, .42, 1, 0, 4500); },
    stats: () => ({ voices: live.size, state: ac?.state || 'none', calm: s.calm, tension: s.tension, pools: Object.fromEntries(Object.entries(pools).map(([k, v]) => [k, v.length])), loops: Object.keys(loops) })
  };
  return api;
}
