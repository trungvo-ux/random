// Every noise on the page, synthesised. Small percussion, and a mouth made of two filters.
let ac = null, out = null, noiseBuf = null, muted = false, live = 0;
export function wake() {
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { ac = new A(); } catch { return; }
    out = ac.createGain(); out.gain.value = muted ? 0 : .62; const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 8; c.attack.value = .003; c.release.value = .16; const lim = ac.createGain(); lim.gain.value = .8; out.connect(c).connect(lim).connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}
export function mute(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : .62, ac.currentTime, .02); }

const VOWEL = { a: [800, 1250], e: [480, 1950], i: [310, 2300], o: [450, 850], u: [330, 700], y: [320, 2100] };
export function play(name, { v = 1, p = 1, x, w = 1, d = 0, vowels } = {}) {
  if (!ac || muted || ac.state !== 'running' || live > 26) return; const f = BANK[name]; if (!f || v < .02) return;
  const t = ac.currentTime + d + .002, bus = ac.createGain(); bus.gain.value = Math.min(1.1, v); let end = bus;
  if (ac.createStereoPanner && x !== undefined) { const q = ac.createStereoPanner(); q.pan.value = Math.max(-.7, Math.min(.7, (x / w * 2 - 1) * .7)); bus.connect(q); end = q; } end.connect(out);
  let last = t;
  const env = (g, t0, dur, a = .004) => { const n = ac.createGain(); n.gain.setValueAtTime(.0001, t0); n.gain.exponentialRampToValueAtTime(Math.max(.0002, g), t0 + a); n.gain.exponentialRampToValueAtTime(.0001, t0 + Math.max(a + .01, dur)); n.connect(bus); last = Math.max(last, t0 + dur); return n; };
  const k = {
    tone(type, f0, f1, dur, g = .4, o = {}) { const s = ac.createOscillator(), t0 = t + (o.at || 0); s.type = type; s.frequency.setValueAtTime(Math.max(20, f0 * p), t0); if (f1 !== f0) s.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * p), t0 + dur * (o.bend || 1)); const e = env(g, t0, dur, o.a); s.connect(e); live++; s.onended = () => { live--; }; s.start(t0); s.stop(t0 + dur + .03); if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vib; lg.gain.value = f0 * p * (o.vd || .04); l.connect(lg).connect(s.frequency); l.start(t0); l.stop(t0 + dur + .03); } },
    hiss(dur, f0, f1, q = 1, g = .4, o = {}) { const s = ac.createBufferSource(), t0 = t + (o.at || 0), b = ac.createBiquadFilter(); s.buffer = noiseBuf; s.loop = true; b.type = o.type || 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0 * Math.sqrt(p), t0); if (f1 !== f0) b.frequency.exponentialRampToValueAtTime(f1 * Math.sqrt(p), t0 + dur); s.connect(b).connect(env(g, t0, dur, o.a)); live++; s.onended = () => { live--; }; s.start(t0, Math.random()); s.stop(t0 + dur + .03); },
    say(path, f0, f1, dur, g = .5, o = {}) { // a vowel path such as 'ia', sung from f0 to f1
      const t0 = t + (o.at || 0), s = ac.createOscillator(); s.type = o.type || 'sawtooth'; s.frequency.setValueAtTime(f0 * p, t0); s.frequency.exponentialRampToValueAtTime(f1 * p, t0 + dur); const e = env(g, t0, dur, o.a || .03); const n = path.length;
      for (const j of [0, 1]) { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = j ? 9 : 6; [...path].forEach((c, i) => { const h = VOWEL[c][j] * (.8 + .2 * p); if (!i) b.frequency.setValueAtTime(h, t0); else b.frequency.linearRampToValueAtTime(h, t0 + dur * i / Math.max(1, n - 1)); }); const m = ac.createGain(); m.gain.value = j ? 1.1 : 1.8; s.connect(b).connect(m).connect(e); }
      if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.vib; lg.gain.value = f0 * p * (o.vd || .03); l.connect(lg).connect(s.frequency); l.start(t0); l.stop(t0 + dur + .03); } live++; s.onended = () => { live--; }; s.start(t0); s.stop(t0 + dur + .04); },
  };
  f(k, vowels); setTimeout(() => { try { end.disconnect(); } catch {} }, (last - ac.currentTime + .3) * 1000);
}
const many = (n, f) => { for (let i = 0; i < n; i++) f(i); }, R = Math.random;
const BANK = {
  thud: k => { k.tone('sine', 170, 62, .16, .7); k.hiss(.05, 500, 220, .8, .3, { type: 'lowpass' }); },
  boom: k => { k.tone('sine', 120, 32, .7, 1); k.tone('triangle', 70, 36, .4, .5); k.hiss(.3, 300, 70, .7, .6, { type: 'lowpass' }); },
  plop: k => { k.tone('sine', 260, 620, .09, .5); k.hiss(.03, 900, 500, 1, .1); },
  tok: k => { k.tone('triangle', 520, 380, .07, .5); k.hiss(.02, 2200, 1800, 2, .2); },
  clack: k => { k.tone('triangle', 780, 600, .05, .5); k.tone('sine', 1420, 1300, .04, .25); k.hiss(.025, 3000, 2000, 1.5, .4); },
  knock: k => many(2, i => { k.tone('sine', 330, 250, .09, .7, { at: i * .13 }); k.hiss(.02, 1500, 900, 2, .4, { at: i * .13 }); }),
  clang: k => { [1, 2.76, 5.4, 8.93].forEach((r, i) => k.tone('sine', 310 * r, 308 * r, .9 / (i + 1), .3 / (i + 1))); k.hiss(.02, 4000, 3000, 1, .3); },
  coin: k => { k.tone('triangle', 1318, 1318, .07, .3); k.tone('triangle', 1975, 1975, .4, .3, { at: .07 }); k.tone('sine', 3950, 3950, .2, .1, { at: .07 }); },
  ting: k => { [1, 2.32, 4.25].forEach((r, i) => k.tone('sine', 1480 * r, 1480 * r, .7 / (i + 1), .22 / (i + 1))); },
  glass: k => { k.hiss(.12, 5200, 3000, .8, .5, { type: 'highpass' }); many(9, i => k.tone('sine', 1700 + R() * 3600, 1500 + R() * 2000, .12 + R() * .3, .14, { at: R() * .24 })); },
  chime: k => [1, 1.25, 1.5, 2].forEach((r, i) => k.tone('sine', 784 * r, 784 * r, .55, .2, { at: i * .07 })),
  frost: k => many(6, i => k.tone('sine', 2100 + i * 330 + R() * 90, 2300 + i * 330, .14, .09, { at: i * .035 })),
  glow: k => { [220, 330, 440, 660].forEach((f, i) => k.tone('triangle', f, f * 1.005, 1.1, .12, { a: .25 + i * .05 })); },
  hum: k => { k.tone('sawtooth', 98, 98, .5, .1, { a: .1 }); k.tone('sine', 196, 197, .5, .3, { a: .1, vib: 9, vd: .02 }); },
  beep: k => { k.tone('square', 660, 660, .07, .16); k.tone('square', 990, 990, .07, .13, { at: .08 }); },
  ping: k => { k.tone('sine', 880, 878, .5, .35); k.tone('sine', 1760, 1758, .2, .1); },
  bell: k => { [.5, 1, 1.19, 1.5, 2, 2.74, 3.76].forEach((r, i) => k.tone('sine', 523 * r, 522 * r, 2.2 / (1 + i * .4), .24 / (1 + i * .5))); k.hiss(.015, 3000, 2500, 1, .3); },
  piano: k => { [1, 2, 3, 4].forEach((r, i) => k.tone(i ? 'sine' : 'triangle', 261.6 * r, 261.4 * r, 1.1 / (i + 1), .42 / (i * 1.6 + 1))); k.hiss(.012, 1800, 1200, 1, .16); },
  pluck: k => { k.tone('triangle', 294, 291, .4, .45); k.tone('sawtooth', 294, 292, .1, .12); },
  drum: k => { k.tone('sine', 210, 98, .28, .9); k.hiss(.05, 1200, 400, .8, .35); },
  beat: k => { k.tone('sine', 150, 55, .14, .8); k.hiss(.05, 6500, 6500, 1, .12, { at: .0 }); },
  accordion: k => [1, 1.26, 1.5].forEach(r => { k.tone('sawtooth', 220 * r, 220 * r, .75, .07, { a: .12, vib: 6, vd: .008 }); k.tone('square', 221.5 * r, 221.5 * r, .75, .035, { a: .12 }); }),
  heartbeat: k => { k.tone('sine', 88, 44, .16, .9); k.tone('sine', 74, 40, .18, .7, { at: .2 }); },
  boing: k => { k.tone('triangle', 160, 420, .34, .45, { vib: 21, vd: .16 }); k.tone('sine', 320, 700, .16, .2); },
  wobble: k => { k.tone('sine', 190, 150, .5, .5, { vib: 11, vd: .3 }); k.tone('triangle', 380, 300, .22, .12, { vib: 11, vd: .3 }); },
  stretch: k => { k.hiss(.2, 700, 1500, 9, .5); k.tone('sawtooth', 130, 210, .18, .06, { vib: 40, vd: .2 }); },
  snap: k => { k.hiss(.04, 2600, 1200, 1, .8); k.tone('triangle', 900, 200, .07, .5); },
  squeak: k => { k.tone('sine', 900, 1500, .13, .3, { vib: 38, vd: .05 }); k.tone('triangle', 1500, 1050, .1, .16, { at: .11 }); },
  stick: k => { k.hiss(.13, 420, 1600, 3, .6); k.tone('sine', 140, 280, .1, .3); },
  slip: k => { k.tone('sine', 420, 1500, .2, .3); k.hiss(.12, 900, 3000, 2, .16); },
  slide: k => k.tone('triangle', 900, 220, .5, .28, { vib: 7, vd: .04 }),
  rise: k => { k.tone('triangle', 220, 880, .42, .32); k.tone('sine', 440, 1760, .42, .08); },
  drop: k => { k.tone('triangle', 740, 150, .46, .36); },
  pop: k => { k.hiss(.05, 1600, 700, .7, 1); k.tone('sine', 700, 130, .08, .7); },
  explode: k => { k.tone('sine', 130, 26, 1.1, 1.1); k.hiss(1.1, 1600, 60, .5, 1.1, { type: 'lowpass' }); k.hiss(.08, 3500, 1500, .6, .8); },
  launch: k => { k.hiss(1.3, 300, 2600, .7, .6, { a: .18 }); k.tone('sawtooth', 60, 220, 1.2, .16, { a: .2 }); },
  rumble: k => { k.hiss(1.3, 140, 70, .7, 1.4, { type: 'lowpass', a: .2 }); k.tone('sine', 44, 34, 1.2, .8, { a: .2, vib: 13, vd: .15 }); },
  thunder: k => { k.hiss(.2, 2800, 300, .6, .7); many(4, i => k.hiss(.6, 260 - i * 30, 70, .7, 1.1, { type: 'lowpass', at: .08 + i * .24 + R() * .1, a: .05 })); },
  zap: k => { k.tone('sawtooth', 2400, 90, .2, .32, { vib: 90, vd: .4 }); k.hiss(.16, 5000, 1800, 1, .6); },
  ignite: k => { k.hiss(.45, 300, 1500, .7, .6, { a: .05 }); k.tone('sine', 90, 150, .3, .4, { a: .05 }); },
  crackle: k => many(4, () => k.hiss(.014, 1500 + R() * 3500, 1200, 2, .5, { at: R() * .22 })),
  hiss: k => k.hiss(.6, 6500, 2600, .6, .4, { type: 'highpass', a: .02 }),
  rain: k => many(6, () => k.hiss(.03, 2500 + R() * 3000, 1800, 5, .5, { at: R() * .4 })),
  drip: k => k.tone('sine', 820, 1650, .055, .34),
  splash: k => { k.hiss(.4, 900, 2800, .6, .6); many(4, i => k.tone('sine', 500 + R() * 600, 1100 + R() * 700, .06, .18, { at: .1 + i * .07 })); },
  whoosh: k => k.hiss(.85, 280, 1100, 1.3, .7, { a: .32 }),
  flap: k => k.hiss(.05, 700, 400, 1, .7, { a: .015 }),
  sweep: k => { k.hiss(.3, 1700, 4200, .8, .7, { a: .1 }); k.hiss(.13, 3800, 2000, .8, .35, { at: .3 }); },
  rustle: k => many(6, i => k.hiss(.05, 3000 + R() * 3500, 2500, 1.2, .35, { at: i * .04 + R() * .02 })),
  tick: k => { k.hiss(.012, 3600, 3200, 4, .8); k.tone('sine', 1900, 1500, .02, .25); },
  tock: k => { k.hiss(.014, 2400, 2100, 4, .8); k.tone('sine', 1250, 1000, .025, .3); },
  click: k => { k.hiss(.012, 2400, 1700, 2, .9); k.tone('square', 240, 130, .025, .2); },
  type: k => { k.hiss(.018, 2900 + R() * 800, 1900, 2, .7); k.tone('triangle', 330 + R() * 60, 190, .03, .3); },
  snick: k => { k.hiss(.02, 4200, 3800, 3, .6); k.tone('triangle', 1200, 1500, .04, .2, { at: .03 }); },
  snip: k => many(2, i => k.hiss(.035, 4200 + i * 1400, 5600, 3, .7, { at: i * .085 })),
  zip: k => many(15, i => k.hiss(.018, 1300 + i * 230, 1500 + i * 230, 4, .55, { at: i * .02 })),
  crack: k => many(4, i => k.hiss(.022, 2600 - i * 300, 1500, 2, .8, { at: i * .035 + R() * .02 })),
  creak: k => k.tone('sawtooth', 118, 170, .3, .09, { vib: 31, vd: .35, a: .04 }),
  whirr: k => { k.tone('triangle', 180, 320, .34, .2, { vib: 24, vd: .12, a: .06 }); k.hiss(.3, 600, 1100, 2, .15, { a: .08 }); },
  rewind: k => many(12, i => k.tone('square', 1500 - i * 70 + (i % 3) * 260, 700, .045, .1, { at: i * .05 })),
  whistle: k => k.tone('sine', 2100, 2200, .5, .3, { vib: 32, vd: .06, a: .02 }),
  whistle2: k => { k.tone('sine', 1050, 1400, .12, .28); k.tone('sine', 1400, 1180, .16, .26, { at: .13 }); },
  steps: k => { k.hiss(.03, 700, 350, 1, .8); k.tone('sine', 150, 90, .04, .4); },
  pad: k => { k.hiss(.03, 500, 260, .8, .8); k.tone('sine', 210, 120, .05, .3); },
  chatter: k => many(4, i => k.hiss(.01, 2500, 2100, 5, .8, { at: i * .045 })),
  fanfare: k => [[392, 0], [523, .11], [659, .22], [784, .33]].forEach(([f, at]) => { k.tone('triangle', f, f, at > .3 ? .6 : .13, .3, { at }); k.tone('sine', f * 2, f * 2, .1, .08, { at }); }),
  bow: k => { k.tone('triangle', 523, 392, .5, .22, { a: .05 }); k.tone('sine', 262, 196, .55, .25, { a: .05 }); },
  meow: k => k.say('iaou', 520, 390, .55, .5, { vib: 6, a: .06 }),
  purr: k => many(9, i => k.tone('sawtooth', 52, 46, .05, .3, { at: i * .062 })),
  hissy: k => k.hiss(.4, 5200, 3600, 1, .55, { a: .03 }),
  bark: k => { k.say('ao', 340, 190, .11, .9, { a: .008 }); k.say('ao', 330, 180, .13, .9, { at: .2, a: .008 }); k.hiss(.05, 900, 500, 1, .3); },
  peep: k => k.tone('sine', 1500, 2050, .09, .28),
  chirp: k => many(3, i => k.tone('sine', 2200 + i * 260, 3300 - i * 200, .055, .22, { at: i * .085 })),
  croak: k => { k.say('oa', 98, 120, .2, .9, { vib: 34, vd: .3 }); k.say('oi', 105, 150, .14, .8, { at: .21, vib: 34, vd: .3 }); },
  buzz: k => k.tone('sawtooth', 215, 205, .34, .14, { vib: 27, vd: .05, a: .05 }),
  growl: k => k.say('uoa', 88, 70, .55, .9, { vib: 27, vd: .22, a: .05 }),
  chomp: k => { k.hiss(.05, 1800, 700, 1, 1); k.hiss(.06, 1300, 600, 1, .8, { at: .11 }); },
  burp: k => k.say('uoau', 92, 62, .62, 1, { vib: 41, vd: .3, a: .03 }),
  howl: k => k.say('ouu', 260, 330, 1.1, .42, { vib: 5, vd: .05, a: .2, type: 'triangle' }),
  yawn: k => { k.say('eaou', 300, 130, 1.5, .5, { a: .35, vib: 4 }); k.hiss(1.2, 700, 500, 1, .12, { a: .4 }); },
  snore: k => { k.hiss(.7, 260, 420, 4, .7, { a: .3 }); k.tone('sawtooth', 52, 48, .5, .08, { a: .2 }); },
  sigh: k => { k.say('ea', 260, 140, .8, .26, { a: .08 }); k.hiss(.8, 1400, 500, .8, .22, { a: .1 }); },
  breath: k => k.hiss(.75, 1300, 700, 1.4, .3, { a: .26 }),
  gasp: k => { k.hiss(.25, 700, 2400, 1.4, .4, { a: .12 }); k.say('ai', 300, 520, .2, .26, { a: .06 }); },
  sneeze: k => { k.hiss(.45, 3400, 700, .6, 1.1); k.say('aiu', 460, 170, .32, .7, { a: .02 }); },
  hic: k => { k.say('iu', 360, 780, .09, .8, { a: .006 }); k.hiss(.02, 1500, 1500, 2, .3); },
  laugh: k => many(5, i => k.say('ae', 330 - i * 16, 260 - i * 14, .1, .6, { at: i * .125, a: .012 })),
  shout: k => { k.say('ea', 290, 230, .42, 1.1, { a: .015 }); k.say('ea', 294, 226, .42, .6, { a: .015, type: 'square' }); },
  kiss: k => { k.hiss(.05, 1600, 3800, 5, .9, { a: .03 }); k.tone('sine', 600, 1500, .05, .3, { at: .045 }); },
  hello: k => { k.say('ea', 240, 300, .16, .6); k.say('ou', 330, 250, .34, .6, { at: .17 }); },
  bye: k => { k.say('ai', 330, 390, .2, .6); k.say('ai', 300, 210, .36, .6, { at: .24 }); },
  yes: k => k.say('eai', 230, 330, .26, .7),
  no: k => k.say('ou', 250, 160, .3, .8),
  hmm: k => k.say('uuu', 170, 200, .5, .8, { a: .08, vib: 5, type: 'triangle' }),
  slowvoice: k => k.say('oau', 110, 80, 1.1, .7, { a: .2 }),
  voice: (k, vow = 'ae') => { const v = vow.slice(0, 5), n = v.length; [...v].forEach((c, i) => { const f = [220, 262, 294, 330, 392][(c.charCodeAt(0) + i) % 5]; k.say(c + (v[i + 1] || c), f, f * (i === n - 1 ? .86 : 1.06), .17, .6, { at: i * .15, a: .018 }); k.hiss(.012, 2200, 1500, 2, .25, { at: i * .15 }); }); },
};
export const SOUNDS = Object.keys(BANK);
