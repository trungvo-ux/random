// The receiver. Turns composed notes into WebAudio, but only for stations that can currently be heard.
import { GEN, UNPITCHED, hz, room } from './dsp.js';
import { STATIONS, byId, clock, lightNumbers } from './stations.js';
import { SCRIPTS, lineFor } from './scripts.js';
import { speaking } from './voice.js';
import { rng, mod } from './theory.js';
import { reception } from './tuning.js';
const B = (gen, g, o = {}) => ({ gen, g, ...o }), O = (osc, g, o = {}) => ({ osc, g, a: .05, r: .15, ...o });
const saw2 = [['sawtooth', -7], ['sawtooth', 7]], REED = [0, 1, .5, .62, .3, .36, .14, .2, .08, .1], CLAR = [0, 1, .06, .62, .05, .34, .05, .16, .03, .06], ORG = [0, 1, .8, .5, .35, .1, .25, .02, .2], FLU = [0, 1, .28, .1, .03];
const OO = [[380, 6, 1], [820, 7, .5], [2500, 8, .12]], AH = [[720, 6, 1], [1180, 7, .7], [2650, 8, .25]], OH = [[500, 5, 1], [900, 6, .7], [2500, 8, .1]];
/** patch: instruments; room: [seconds, damping, predelay, send]; tone: [highpass, lowpass, drive, wow]; trim is measured by test/audio. */
export const PATCH = {
  cete: { trim: 1.2, room: [2.8, .62, .02], tone: [90, 4600, 1.6, .5], inst: { reed: O([[REED, -6], [REED, 7]], .2, { a: .09, r: .16, trem: [5.2, .16], vib: [5.2, 7, .3], send: .35, pan: .15 }), whistle: O([['sine', 0]], .26, { a: .05, vib: [5.6, 22, .15], send: .6, breath: 1 }), bass: B('bass', .6, { send: .1 }), harp: B('harp', .42, { send: .4, pan: -.25 }), whale: O([['sine', 0], [[0, 1, .3, .1], 4, 12, .3]], .38, { a: 1.1, r: 1.4, vib: [3.1, 26, .8], send: 1, glide: .7 }), horn: O([['sawtooth', 0], ['sawtooth', 5]], .3, { a: .25, r: .7, lp: [3.2, 0], send: .9 }) } },
  lift: { trim: 1.5, room: [1.3, .5, .008], tone: [70, 6800, 1.2, .35], inst: { flute: O([[FLU, 0]], .27, { a: .045, r: .12, vib: [5.1, 16, .25], send: .5, breath: 1 }), vibes: B('vibes', .34, { send: .5 }), ep: B('ep', .42, { send: .25, pan: -.12 }), bass: B('bass', .72), shaker: B('shaker', .3, { pan: .3 }), rim: B('rim', .28, { pan: -.3, send: .2 }), ding: B('ding', .26, { send: .7 }) } },
  pop: { trim: .9, room: [1.7, .35, .01], tone: [45, 9000, 1.5, 0], inst: { lead: O([['sawtooth', -5], ['square', 5], ['sawtooth', 0, 12, .3]], .2, { a: .012, r: .1, lp: [5.5, 3], glide: .045, vib: [5.6, 14, .25], send: .35, echo: .28 }), vox: O(saw2, .55, { a: .05, r: .15, form: AH, vib: [5.2, 14, .1], send: .4, pan: .2 }), saws: O([['sawtooth', -11], ['sawtooth', 11]], .19, { a: .02, r: .25, lp: [5, 1], pump: 1, send: .3 }), bass: O([['sawtooth', 0], ['square', 3, -12, .7]], .33, { a: .004, r: .05, lp: [3.2, 4], pump: .5 }), arp: O([['square', 0]], .19, { a: .003, r: .06, lp: [4, 5], pump: .5, echo: .4, pan: -.3 }), kick: B('kick', .8), snare: B('snare', .6, { send: .3 }), hat: B('hat', .5, { pan: .2 }), crash: B('crash', .22, { send: .4 }) } },
  pantry: { trim: 1.35, room: [1.0, .4, .004], tone: [110, 5000, 1.9, .7], inst: { clar: O([[CLAR, 0]], .27, { a: .035, r: .08, vib: [5.4, 16, .28], scoop: 1, send: .3 }), theremin: O([['sine', 0], [[0, .8, .35, .12], 0]], .24, { a: .16, r: .2, glide: .16, vib: [6.3, 34, .1], send: .75, pan: .25 }), bass: B('bass', .74), guitar: B('guitar', .52, { pan: -.25, send: .12 }), brush: B('brush', .42, { pan: .15 }), pot: B('pot', .24, { pan: .4, send: .4 }), chop: B('chop', .25, { pan: -.4, send: .15 }) } },
  light: { trim: 1.7, room: [3.6, .7, .03], tone: [160, 3800, 2, .9], inst: { box: B('box', .46, { send: .75 }), drone: O([['triangle', 0], ['sine', 3, 12, .2]], .16, { a: 1.6, r: 2, send: .6, trem: [.083, .35] }), wave: B('wave', .2, { send: .2 }), bell: B('bell', .16, { send: .9 }) } },
  snow: { trim: 1.9, room: [2.6, .72, .015], tone: [70, 5200, 1.1, .55], inst: { felt: B('felt', .62, { send: .4 }), celesta: B('celesta', .4, { send: .9, pan: .3 }) } },
  crossing: { trim: 1.7, room: [3.2, .6, .02], tone: [60, 6000, 1.1, .3], inst: { cello: O([['sawtooth', -4], ['sawtooth', 5]], .2, { a: .32, r: .5, lp: [4.2, 1], vib: [5.3, 13, .4], send: .6 }), hum: O(saw2, .55, { a: .2, r: .4, form: OO, vib: [4.9, 13, .3], send: .8, pan: .2 }), low: O([['triangle', 0]], .24, { a: .1, r: .5, send: .2 }) } },
  vending: { trim: 1.5, room: [2.4, .45, .025], tone: [70, 5600, 1.3, 0], inst: { choir: O([['sawtooth', -8], ['sawtooth', 8]], .5, { a: .16, r: .3, form: OH, vib: [5, 15, .35], send: .7 }), soloist: O([['sawtooth', -3], ['sawtooth', 4]], .7, { a: .12, r: .3, form: AH, vib: [5.4, 22, .3], glide: .05, send: .8 }), mains: O([['sawtooth', 0]], .07, { a: 1, r: 1, lp: [5, 0] }), coin: B('coin', .2, { send: .5, pan: .35 }), clunk: B('clunk', .55, { send: .35, pan: -.2 }) } },
  lake: { trim: 1.8, room: [4.2, .74, .03], tone: [50, 3600, 1.2, 1], inst: { gong: B('gong', .62, { send: .4 }), metal: B('metal', .42, { send: .45 }), polos: B('tick', .4, { pan: -.5, send: .4 }), sangsih: B('tick', .4, { pan: .5, send: .4 }), fishbell: B('fishbell', .28, { send: 1 }) } },
  pitch: { trim: 1.3, room: [2.2, .5, .06], tone: [170, 4300, 2.6, 0], inst: { brass: O([['sawtooth', -6], ['sawtooth', 6]], .2, { a: .045, r: .1, lp: [2.2, 3], vib: [5.2, 9, .3], send: .4 }), terrace: O([['sawtooth', -22], ['sawtooth', 3], ['sawtooth', 21], ['sawtooth', -9, -12]], .27, { a: .09, r: .16, form: OH, send: .8, scoop: 1 }), organ: O([[ORG, 0]], .17, { a: .008, r: .05, send: .3, trem: [6.4, .2] }), tuba: O([['sawtooth', 0]], .3, { a: .02, r: .08, lp: [3, 2] }), bigdrum: B('bigdrum', .8, { send: .3 }), march: B('march', .42, { send: .25 }), claps: B('claps', .34, { send: .6 }), crowd: B('crowd', .4, { send: .2 }) } },
  depot: { trim: 1.2, room: [1.9, .5, .02], tone: [35, 5200, 1.3, .3], inst: { sub: O([['sine', 0], ['triangle', 0, 0, .7]], .4, { a: .012, r: .06, lp: [5, 0] }), melodica: O([[REED, 0]], .27, { a: .04, r: .08, vib: [5.2, 10, .3], lp: [6, 0], echo: .55, send: .2 }), skank: O([[ORG, 0], ['sawtooth', 4, 0, .3]], .3, { a: .004, r: .04, lp: [5, 0], echo: .12, pan: -.2 }), echoed: O([[ORG, 0], ['sawtooth', 4, 0, .4]], .3, { a: .004, r: .05, lp: [4, 0], echo: 1.1 }), kick: B('dubkick', .7), rim: B('rim', .42, { send: .3 }), echorim: B('rim', .3, { echo: 1.2 }), hat: B('hat', .5, { pan: .2 }), bell: B('ding', .16, { echo: .5 }), doors: B('doors', .22, { send: .3 }) } },
  lamp: { trim: 2, room: [3.4, .4, .02], tone: [180, 8000, 1, .6], inst: { glass: B('glass', .42, { send: .9 }), wings: O(saw2, .13, { a: .7, r: .9, lp: [4, 0], trem: [12.5, .75], send: .5 }), low: O([['sine', 0]], .3, { a: .5, r: .8 }), celesta: B('celesta', .4, { send: 1 }) } },
  tomorrow: { trim: 2.1, room: [3.8, .66, .01], tone: [80, 5000, 1, 1.2], inst: { before: B('before', .42, { send: .5 }), after: B('felt', .5, { send: .8 }), air: O([['triangle', -5], ['triangle', 6]], .11, { a: 1.5, r: 1.6, send: .7 }), low: O([['sine', 0]], .28, { a: .5, r: 1 }) } },
};
const ECHO = { pop: [.75, .32], depot: [.75, .56] }; // in beats, feedback
const caches = new Map(); // instrument buffers live across contexts of one sample rate
const buffers = new Map(), SR = 32000;
const noteKey = (gen, m) => UNPITCHED.has(gen) ? 60 : gen === 'before' || /gong|metal|tick/.test(gen) ? m : Math.round(m / 3) * 3;
export function sample(ctx, gen, m) { const un = UNPITCHED.has(gen), base = noteKey(gen, m), k = gen + base.toFixed(2); let b = buffers.get(k); if (!b) { const a = GEN[gen](SR, hz(base)); let p = 0; for (const x of a) p = Math.max(p, Math.abs(x)); b = new AudioBuffer({ length: a.length, sampleRate: SR, numberOfChannels: 1 }); const c = b.getChannelData(0), n = Math.min(500, a.length); for (let i = 0; i < a.length; i++) c[i] = a[i] / p * (gen === 'before' ? Math.min(1, i / 9000) : 1) * (i > a.length - n ? (a.length - i) / n : 1); buffers.set(k, b); } return { b, rate: un ? 1 : 2 ** ((m - base) / 12) }; }
// Reverbs, static and struck notes cost 5 to 30 ms each to make. Everything here is made once, ahead of need, in idle moments: see Radio.warm.
const halls = new Map(); function hall(id, sr, ch) { const k = id + sr + ch; let a = halls.get(k); if (!a) { const [secs, damp, pre] = PATCH[id].room; halls.set(k, a = room(sr, secs, damp, pre, 21 + ch)); } return a; }
const airs = {}; function* airwaves() {
  const n = SR * 5, r = rng(31), mk = f => { const b = new AudioBuffer({ length: n, sampleRate: SR }); f(b.getChannelData(0)); return b; };
  if (!airs.hiss) { airs.hiss = mk(d => { let a = 0; for (let i = 0; i < n; i++) { const w = r() * 2 - 1; a += .5 * (w - a); d[i] = a * (.8 + .2 * Math.sin(i / n * Math.PI * 14)) * .8; } }); yield; }
  if (!airs.dust) { airs.dust = mk(d => { let e = 0, l = 0; for (let i = 0; i < n; i++) { if (r() < .0009) e = (r() ** 3) * 1.4; e *= .975; l += .45 * ((r() * 2 - 1) * e - l); d[i] = l; } }); yield; }
  if (!airs.far) { airs.far = mk(d => { let ph = 0, q = 0, k = 0; for (let i = 0; i < n; i++) { if (i % 1600 === 0) { q = 500 + Math.floor(r() * 5) * 130; k = r() < .55 ? 1 : 0; } ph += 2 * Math.PI * q / SR; d[i] = Math.sin(ph) * k * .5 * Math.sin(Math.PI * i / n) ** 6; } }); yield; }
}
/** Handing a reverb its room is the dearest call of all, so the radio keeps one per station and plugs it back in. */
function reverb(ctx, id) { const cv = ctx.createConvolver(); cv.normalize = false; const L = hall(id, ctx.sampleRate, 0), R = hall(id, ctx.sampleRate, 1), b = ctx.createBuffer(2, L.length, ctx.sampleRate); b.copyToChannel(L, 0); b.copyToChannel(R, 1); cv.buffer = b; return cv; }
const cold = (gen, m) => !buffers.has(gen + noteKey(gen, m).toFixed(2));
const waves = new WeakMap(); const wave = (ctx, w) => { let m = waves.get(ctx); if (!m) waves.set(ctx, m = new Map()); if (!m.has(w)) m.set(w, ctx.createPeriodicWave(new Float32Array(w.length), Float32Array.from(w))); return m.get(w); };
const curve = k => { const c = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; c[i] = Math.tanh(x * k + .06 * (k - 1)) / Math.tanh(k); } const z = c[512]; for (let i = 0; i < 1025; i++) c[i] -= z; return c; };

export class Transmitter {
  constructor(ctx, id, dest, cv = reverb(ctx, id)) {
    this.ctx = ctx; this.id = id; this.s = byId[id]; const P = this.P = PATCH[id], [hpf, lpf, drive, wow] = P.tone, G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    this.live = new Set(); this.lfos = []; const lfo = (f, t = 'sine') => { const o = ctx.createOscillator(); o.type = t; o.frequency.value = f; o.start(); this.lfos.push(o); return o; };
    this.out = G(0, dest); this.am = ctx.createBiquadFilter(); this.am.type = 'lowpass'; this.am.frequency.value = lpf; this.am.Q.value = .4; this.lpf = lpf; this.am.connect(this.out);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = hpf; hp.connect(this.am); const sh = ctx.createWaveShaper(); sh.curve = curve(drive); sh.connect(hp); const pre = G(P.trim * .5, sh);
    let head = pre; if (wow) { const d = ctx.createDelay(.05); d.delayTime.value = .012; const l = lfo(.55), g = G(.0011 * wow, d.delayTime); l.connect(g); const l2 = lfo(6.3), g2 = G(.00005 * wow, d.delayTime); l2.connect(g2); d.connect(pre); head = d; }
    this.music = G(1, head); this.mouth = G(1, head); this.cv = cv; const wet = G(.55, head); cv.connect(wet); this.duckWet = wet; this.send = G(1, cv);
    if (ECHO[id]) { const [bt, fb] = ECHO[id], d = ctx.createDelay(3); d.delayTime.value = bt * 60 / this.s.bpm; const f = G(fb), l = ctx.createBiquadFilter(); l.type = 'bandpass'; l.frequency.value = 1100; l.Q.value = .4; d.connect(l); l.connect(f); f.connect(d); l.connect(this.music); this.echo = d; const s = G(.25, this.send); l.connect(s); }
    this.inst = {}; for (const [n, I] of Object.entries(P.inst)) {
      const g = G(I.g), pan = ctx.createStereoPanner(); pan.pan.value = (I.pan ?? 0) * .6; let inn = g; if (I.form) { inn = G(1); for (const [f, q, a] of I.form) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q * .55; const k = G(a * 1.5, g); inn.connect(b); b.connect(k); } const dry = ctx.createBiquadFilter(); dry.type = 'lowpass'; dry.frequency.value = 340; inn.connect(dry); const k = G(.35, g); dry.connect(k); }
      const x = { I, inn, g }; if (I.pump) { x.pump = G(1); g.connect(x.pump); x.pump.connect(pan); } else g.connect(pan); if (I.trem) { const l = lfo(I.trem[0]), t = G(I.trem[1] * I.g * .5, g.gain); l.connect(t); }
      pan.connect(this.music); if (I.send) { const s = G(I.send); pan.connect(s); s.connect(this.send); } if (I.echo && this.echo) { const s = G(I.echo); pan.connect(s); s.connect(this.echo); }
      if (I.vib) { x.vib = lfo(I.vib[0] * (1 + .03 * Math.random())); } this.inst[n] = x;
    }
    this.last = {};
  }
  /** One note at audio time t for dur seconds; skip: seconds already gone by when you tuned in. */
  play(n, t, dur, skip = 0) {
    const x = this.inst[n.i]; if (!x) return; const { I } = x, ctx = this.ctx, end = t + dur;
    if (I.pump && n.i === 'saws') { /* the kick leans on the pads */ const bt = 60 / this.s.bpm; for (let k = 0; k < Math.round(dur / bt); k++) for (const y of [this.inst.saws, this.inst.arp, this.inst.bass]) { const a = t + k * bt; if (a < ctx.currentTime || y.at >= a - .001) continue; y.at = a; y.pump.gain.setValueAtTime(1 - .72 * y.I.pump, a); y.pump.gain.linearRampToValueAtTime(1, a + bt * .62); } }
    if (I.gen) { if (skip > 0 && I.gen !== 'gong') return; const { b, rate } = sample(ctx, I.gen, n.m), s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = n.v; s.connect(g); g.connect(x.inn);
      const hold = /felt|vibes|harp|bass|ep|guitar/.test(I.gen) ? Math.max(dur, .12) + (I.gen === 'harp' ? .9 : .25) : 99; if (hold < b.duration / rate) { g.gain.setValueAtTime(n.v, t + hold); g.gain.setTargetAtTime(0, t + hold, .09); s.start(t); s.stop(t + hold + .6); } else s.start(t, skip); this.keep(s, g); return; }
    const f = hz(n.m), g = ctx.createGain(), a = Math.min(I.a, dur * .6), r = I.r; let to = g; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(n.v, t + a); if (dur > .5 && !I.lp?.[1]) g.gain.linearRampToValueAtTime(n.v * .84, Math.max(t + a, end - r)); g.gain.setTargetAtTime(0, Math.max(t + a, end - r * .4), r * .4); g.connect(x.inn);
    if (I.lp) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = I.a < .02 ? 2.5 : .8; const top = Math.min(11000, f * (I.lp[0] + I.lp[1] * 1.5 * n.v)), base = Math.min(9000, f * I.lp[0] + 120); lp.frequency.setValueAtTime(I.a < .03 ? top : base, t); if (I.a >= .03) lp.frequency.linearRampToValueAtTime(top, t + a * 1.5); lp.frequency.setTargetAtTime(base, t + a * 1.5, .16); lp.connect(g); to = lp; }
    const prev = this.last[n.i], from = I.glide && !n.g && prev && Math.abs(prev.end - t) < .12 && Math.abs(prev.m - n.m) < 8 ? hz(prev.m) : I.scoop ? f * .965 : f;
    for (const [w, det, semi = 0, lv = 1] of I.osc) { const o = ctx.createOscillator(); Array.isArray(w) ? o.setPeriodicWave(wave(ctx, w)) : (o.type = w); const q = 2 ** (semi / 12); o.detune.value = det + (Math.random() * 3 - 1.5); o.frequency.setValueAtTime(from * q, t); if (from !== f) o.frequency.exponentialRampToValueAtTime(f * q, t + (I.glide ?? .07)); if (n.g) { o.frequency.setValueAtTime(f * q, t + dur * .22); o.frequency.exponentialRampToValueAtTime(hz(n.g) * q, t + dur * .72); }
      if (x.vib && dur > .3) { const v = ctx.createGain(); v.gain.setValueAtTime(0, t); v.gain.setValueAtTime(0, t + I.vib[2] * .6); v.gain.linearRampToValueAtTime(I.vib[1], t + I.vib[2] + .35); x.vib.connect(v); v.connect(o.detune); o.addEventListener('ended', () => { x.vib.disconnect(v); }); }
      if (lv !== 1) { const l = ctx.createGain(); l.gain.value = lv; o.connect(l); l.connect(to); } else o.connect(to); o.start(t); o.stop(end + r * 2.2 + .05); this.keep(o, g); }
    if (I.breath) { const s = ctx.createBufferSource(), l = ctx.createGain(), bp = ctx.createBiquadFilter(); s.buffer = this.air ??= (() => { const b = new AudioBuffer({ length: SR, sampleRate: SR }), c = b.getChannelData(0), q = rng(4); for (let i = 0; i < SR; i++) c[i] = q() * 2 - 1; return b; })(); s.loop = true; bp.type = 'bandpass'; bp.frequency.value = Math.min(9000, f * 2); bp.Q.value = 1.2; l.gain.setValueAtTime(0, t); l.gain.linearRampToValueAtTime(.22, t + .02); l.gain.linearRampToValueAtTime(.05, t + .16); s.connect(bp); bp.connect(l); l.connect(g); s.start(t); s.stop(end + r * 2); this.keep(s, l); }
    this.last[n.i] = { m: n.g ?? n.m, end };
  }
  keep(src, g) { this.live.add(src); src.onended = () => { this.live.delete(src); src.disconnect(); if (src instanceof AudioBufferSourceNode) g.disconnect(); }; }
  /** Schedule everything between two broadcast times (seconds since 1970) given how those map to audio time. */
  fill(from, to, epoch, join = false) {
    const s = this.s, spb = 60 / s.bpm; let { phrase } = clock(s, from); const L = s.len * spb;
    for (; phrase * L < to; phrase++) { const c = this.phrase?.p === phrase ? this.phrase : (this.phrase = { p: phrase, notes: s.compose(phrase).notes.slice().sort((a, b) => a.b - b.b) });
      for (const n of c.notes) { const at = phrase * L + n.b * spb, dur = n.d * spb; if (at >= to) break; if (at < from) { if (!join || at + dur < from + .15) continue; const gone = from - at; if (this.inst[n.i]?.I.gen !== 'gong' && dur - gone < .3) continue; this.play({ ...n, g: undefined, m: n.g && gone > dur * .5 ? n.g : n.m }, from - epoch + .02, dur - gone, gone); } else this.play(n, at - epoch, dur); } }
  }
  /** A struck note due before `to` that nobody has made yet, or null. */
  missing(from, to) { const s = this.s, spb = 60 / s.bpm, L = s.len * spb, { phrase } = clock(s, from); if (this.phrase?.p !== phrase) this.phrase = { p: phrase, notes: s.compose(phrase).notes.slice().sort((a, b) => a.b - b.b) }; for (const n of this.phrase.notes) { const at = phrase * L + n.b * spb, g = this.inst[n.i]?.I.gen; if (at >= to) break; if (g && at >= from - (g === 'gong' ? 9 : 0) && cold(g, n.m)) return [g, n.m]; } return null; }
  silence() { for (const s of this.live) try { s.stop(); } catch { } for (const l of this.lfos) try { l.stop(); } catch { } this.out.disconnect(); this.send.disconnect(); this.cv.disconnect(); this.dead = true; }
}
export const nodesFor = (ctx, id) => new Transmitter(ctx, id, ctx.destination);

export class Radio {
  constructor() { this.tx = {}; this.cvs = {}; this.level = 0; this.mins = {}; this.said = {}; this.queue = []; this.lastIdent = {}; this.listeners = []; this.state = reception(0); this.vol = .7; this.toneV = .6; }
  on(f) { this.listeners.push(f); } emit(e) { for (const f of this.listeners) f(e); }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; } const C = window.AudioContext ?? window.webkitAudioContext; if (!C) return; const c = this.ctx = new C({ latencyHint: 'playback' }), G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, F = (type, f, q, g, to) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = g; b.connect(to); return b; };
    this.sync(); const lim = c.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 3; lim.ratio.value = 16; lim.attack.value = .002; lim.release.value = .12; const end = this.end = G(.92, c.destination); lim.connect(end); this.mute = G(1, lim); this.an = c.createAnalyser(); this.an.fftSize = 1024; this.an.smoothingTimeConstant = .6; this.data = new Float32Array(1024);
    this.master = G(this.vol, this.mute); const comp = c.createDynamicsCompressor(); comp.threshold.value = -17; comp.ratio.value = 2.6; comp.attack.value = .012; comp.release.value = .22; comp.connect(this.master); comp.connect(this.an);
    // a paper cone in a ceramic body
    this.toneF = F('lowpass', 5000, .5, 0, comp); const body = F('highpass', 68, .6, 0, F('peaking', 230, 1, 2.5, F('peaking', 2300, .9, 2, F('peaking', 520, 1.4, -2, this.toneF)))); this.bus = G(.95, body); this.stBus = G(1, body);
    this.makeStatic(G, F); this.setTone(this.toneV); if (!this.timer) this.timer = setInterval(() => this.tick(), 70); document.addEventListener('visibilitychange', () => { this.tick(); this.duck(document.hidden); });
  }
  sync() { this.epoch = Date.now() / 1000 - this.ctx.currentTime; }
  makeStatic(G, F) {
    const c = this.ctx, loop = (b, to) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.connect(to); s.start(0, Math.random() * 4); }; for (const _ of airwaves());
    this.hiss = F('bandpass', 1700, .35, 0, this.hissG = G(0, this.stBus)); loop(airs.hiss, this.hiss);
    this.dust = G(0, this.stBus); loop(airs.dust, F('highpass', 500, .4, 0, this.dust));
    this.far = G(0, this.stBus); loop(airs.far, F('bandpass', 900, 2, 0, this.far));
    this.wh = c.createOscillator(); this.wh.frequency.value = 400; this.whG = G(0, this.stBus); this.wh.connect(this.whG); this.wh.start();
  }
  /** Make sounds before they are wanted, nearest station first, a few milliseconds at a time. Never stops: phrases change. */
  warm(pos) {
    this.at = pos; if (this.warming) return; this.warming = true; const self = this; const prep = function* () {
      yield* airwaves(); for (; ;) {
        const done = new Set(); while (done.size < STATIONS.length) {
          const s = STATIONS.filter(q => !done.has(q.id)).reduce((a, q) => Math.abs(q.at - self.at) < Math.abs(a.at - self.at) ? q : a); done.add(s.id); const P = PATCH[s.id], sr = self.ctx?.sampleRate ?? 48000;
          if (self.ctx || done.size < 4) for (const ch of [0, 1]) if (!halls.has(s.id + sr + ch)) { hall(s.id, sr, ch); yield; } if (self.ctx && !self.cvs[s.id]) { self.cvs[s.id] = reverb(self.ctx, s.id); yield; }
          const { phrase } = clock(s, Date.now() / 1000); for (const p of [phrase, phrase + 1]) { const notes = s.compose(p).notes; yield; for (const n of notes) { const g = P.inst[n.i]?.gen; if (g && cold(g, n.m)) { sample(null, g, n.m); yield; } } }
          if (s.id === 'light') for (const n of lightNumbers(phrase)) if (!caches.has('d' + n.word)) yield* this.spell(n);
        } for (const [g, m] of [['chop', 60], ['rim', 60], ['ding', 88]]) if (cold(g, m)) { sample(null, g, m); yield; } yield 3000;
      }
    }.call(this);
    const go = () => { const t0 = performance.now(); let w = 0; do w = prep.next().value ?? 0; while (!w && performance.now() - t0 < 5); setTimeout(() => window.requestIdleCallback ? requestIdleCallback(go, { timeout: 90 }) : go(), w || 24); }; setTimeout(go, 250);
  }
  *spell(n) { const g = speaking(n.word + ',', { ...SCRIPTS.light.who, pitch: 104 + (n.m - 76) * .8 }, 16000, 3); let r; while (!(r = g.next()).done) yield; const b = new AudioBuffer({ length: r.value.data.length, sampleRate: 16000 }); b.copyToChannel(r.value.data, 0); caches.set('d' + n.word, b); }
  setVol(v) { this.vol = v; this.master?.gain.setTargetAtTime(v < .02 ? 0 : v ** 1.7 * 1.25, this.ctx.currentTime, .03); }
  setTone(v) { this.toneV = v; this.toneF?.frequency.setTargetAtTime(700 * 2 ** (v * 3.9), this.ctx.currentTime, .05); }
  /** In another tab a radio may go on playing quietly in the next room. Plain static may not. */
  duck(on) { this.end?.gain.setTargetAtTime(!on ? .92 : this.state.best && this.state.g[this.state.best] > .4 ? .3 : 0, this.ctx.currentTime, on ? .5 : .15); }
  setMute(m) { this.muted = m; this.mute?.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, .03); }
  /** Called every frame with the dial. speed roughens the static while the needle is moving. */
  tune(pos, env, speed = 0) {
    const s = this.state = reception(pos, env); this.at = pos; let opened = false; if (!this.ctx) return s; const t = this.ctx.currentTime, set = (p, v, k = .05) => p.setTargetAtTime(v, t, k);
    set(this.hissG.gain, .19 * s.static * (1 + Math.min(1, speed * .12))); set(this.hiss.frequency, 1300 + 900 * Math.sin(pos * 2.1) + Math.min(1500, speed * 160)); set(this.dust.gain, .1 + .75 * s.static); set(this.far.gain, .13 * s.static * (Math.sin(pos * 1.7) > .5 ? 1 : 0), .2); set(this.wh.frequency, s.whistle.hz, .02); set(this.whG.gain, .022 * s.whistle.g + .012 * s.whistle.g * Math.min(1, speed * .3), .04);
    for (const id in s.g) { const g = s.g[id]; let x = this.tx[id]; if (g > .012 && !x && !opened) { x = this.open(id); opened = true; } if (x) { set(x.out.gain, (g ** 1.25) * (x.fade ?? 1), .05); set(x.am.frequency, Math.max(700, x.lpf * (.18 + .82 * g * g)), .06); if (g > .012) x.quiet = 0; } }
    return s;
  }
  open(id) { const x = this.tx[id] = new Transmitter(this.ctx, id, this.bus, this.cvs[id] ??= reverb(this.ctx, id)); x.upto = null; return x; }
  tick() {
    const c = this.ctx; if (!c || c.state !== 'running') return; const drift = Date.now() / 1000 - c.currentTime - this.epoch; if (Math.abs(drift) > .4) { this.sync(); for (const id in this.tx) { this.tx[id].silence(); delete this.tx[id]; } }
    const now = c.currentTime + this.epoch, ahead = document.hidden ? 1.6 : .35;
    let joined = false; for (const id in this.tx) { const x = this.tx[id], g = this.state.g[id]; if (g <= .012) { x.quiet = (x.quiet || now); if (now - x.quiet > 1.2) { x.silence(); delete this.tx[id]; if (this.talk?.id === id) this.talk = null; } continue; }
      if (x.upto == null) { if (joined) continue; joined = true; const m = x.missing(now, now + ahead); if (m) { sample(c, ...m); continue; } x.fill(now + .06, now + ahead, this.epoch, true); x.upto = now + ahead; } else if (now + ahead > x.upto) { const from = Math.max(x.upto, now); x.fill(from, now + ahead, this.epoch); x.upto = now + ahead; } }
    this.announce(now); if (this.job) { const t0 = performance.now(); let r; do r = this.job.gen.next(); while (!r.done && performance.now() - t0 < 14); if (r.done) { const j = this.job; this.job = null; this.air(j, r.value); } }
  }
  announce(now) {
    const id = this.state.best; if (!id || this.state.g[id] < .55 || !this.tx[id]) { this.lock = null; return; } if (this.lock?.id !== id) this.lock = { id, since: now }; const held = now - this.lock.since; if (held > 2) this.mins[id] = (this.mins[id] ?? 0) + .07 / 60;
    const s = byId[id], k = clock(s, now), spb = 60 / s.bpm, busy = this.job || (this.talk && now < this.talk.end + 1.5);
    if (id === 'light' || id === 'crossing') { const L = byId.light, q = clock(L, now); if (this.numP !== q.phrase) { this.numP = q.phrase; this.nums = lightNumbers(q.phrase).filter(n => n.b >= q.beat); } while (this.nums.length && this.nums[0].b <= q.beat + .5) { const n = this.nums.shift(); if (!busy && !(id === 'crossing' && this.talk && now < this.talk.end)) this.digit(id, n, (q.phrase * L.len + n.b) * spb - this.epoch); } }
    if (busy || held < 1.6) return; const e = this.lastIdent[id];
    if (!e || now - e.t > 240) { const l = SCRIPTS[id].ident; this.lastIdent[id] = { t: now, n: (e?.n ?? -1) + 1, p: k.phrase }; this.say(id, l[((e?.n ?? -1) + 1) % l.length], 'ident'); return; }
    if (e.p === k.phrase || k.beat < s.beats * .5 || k.beat > s.len * .6) return; e.p = k.phrase; const line = lineFor(id, k.phrase, new Date(now * 1000), this.mins[id] ?? 0, this.said[id] ??= new Set()); if (line) this.say(id, line.text, line.stay ? 'stay' : 'show');
  }
  digit(id, n, at) { const x = this.tx.light; if (!x) return; const k = 'd' + n.word; if (!caches.has(k)) for (const _ of this.spell(n)); const b = caches.get(k); const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; g.gain.value = .5; s.connect(g); g.connect(x.mouth); g.connect(x.send); s.start(Math.max(at, this.ctx.currentTime + .02)); this.emit({ type: 'digit', id, word: n.word }); }
  say(id, text, kind) { this.job = { id, text, kind, gen: speaking(text, SCRIPTS[id].who, 16000, text.length) }; }
  air(j, v) {
    const x = this.tx[j.id]; if (!x) return; const c = this.ctx, t = c.currentTime + .08, b = new AudioBuffer({ length: v.data.length, sampleRate: v.sr }); b.copyToChannel(v.data, 0); const s = c.createBufferSource(), g = c.createGain(), who = SCRIPTS[j.id].who; s.buffer = b; g.gain.value = .62 * 1.4 / PATCH[j.id].trim * (who.breath > .4 ? 1.25 : 1); s.connect(g); g.connect(x.mouth); const w = c.createGain(); w.gain.value = who.wet ? .9 : .16; g.connect(w); w.connect(x.send); if (who.echo && x.echo) { const e = c.createGain(); e.gain.value = .3; g.connect(e); e.connect(x.echo); }
    s.start(t); x.keep(s, g); const m = x.music.gain; m.cancelScheduledValues(t); m.setTargetAtTime(.36, t - .05, .12); m.setTargetAtTime(1, t + v.dur - .1, .35); this.talk = { id: j.id, start: t + this.epoch, end: t + this.epoch + v.dur }; this.emit({ type: 'line', id: j.id, text: j.text, kind: j.kind, words: v.words, toks: v.toks, at: t, dur: v.dur });
  }
  /** Loudness at the cone right now, 0..1, measured, not guessed. */
  measure() { if (!this.an || this.ctx.state !== 'running') return (this.level *= .9); this.an.getFloatTimeDomainData(this.data); let s = 0; for (const x of this.data) s += x * x; const v = Math.min(1, Math.sqrt(s / this.data.length) * 2.7) * Math.min(1, this.vol * 1.6) * (this.muted ? 0 : 1); return (this.level += (v - this.level) * (v > this.level ? .6 : .18)); }
  /** Small mechanical noises of the object itself: these are in the room, not on the air. */
  click(kind = 'key', v = .3) { if (!this.ctx) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), { b } = sample(c, kind === 'key' ? 'chop' : kind === 'up' ? 'rim' : kind === 'ting' ? 'ding' : 'rim', kind === 'ting' ? 88 : 60); s.buffer = b; s.playbackRate.value = { key: .7, up: .55, tick: 1.5, ting: 1 }[kind] ?? 1; g.gain.value = v; s.connect(g); g.connect(this.mute); s.start(); }
}
