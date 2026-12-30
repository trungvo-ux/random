// All sound is made here, from sines and noise. China first.
import { clamp } from './weather.js';
export class Sound {
  constructor() { this.muted = false; this.level = 0.8; }
  wake() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; }
    const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return; let c; try { c = this.c = new A(); } catch { return; }
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 1.1; this.out.connect(comp); const lid = c.createWaveShaper(); lid.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 1024 - 1, a = Math.abs(x); return Math.sign(x) * (a < .6 ? a : .6 + .3 * Math.tanh((a - .6) / .3)); }); comp.connect(lid); lid.connect(c.destination); // straight up to .6, then a soft lid at .9
    this.bus = c.createGain(); this.bus.connect(this.out);
    // a small kitchen
    const n = c.sampleRate * 1.3 | 0, ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 7); } const rv = c.createConvolver(); rv.buffer = ir; this.send = c.createGain(); this.send.gain.value = 0.22; this.bus.connect(this.send); this.send.connect(rv); rv.connect(this.out); this.rv = rv;
    const len = c.sampleRate * 2, b = this.noise = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = 0.8 + Math.random() * 0.4; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.bus); s.start(); return { fl, g }; };
    this.l = { swirl: loop('bandpass', 420, 1.6), rain: loop('highpass', 3800, 0.4), rain2: loop('bandpass', 1500, 0.6), wind: loop('bandpass', 300, 5), wind2: loop('bandpass', 610, 9), pour: loop('bandpass', 600, 3), blow: loop('bandpass', 900, 0.7) };
  }
  mute(m) { this.muted = m; if (this.c) this.out.gain.setTargetAtTime(m ? 0 : 1.1, this.c.currentTime, 0.04); }
  hush(h) { if (this.c) this.out.gain.setTargetAtTime(h || this.muted ? 0 : 1.1, this.c.currentTime, 0.1); }
  set(s) { if (!this.c) return; const t = this.c.currentTime, L = this.l, w = Math.sin(t * 0.7) * 0.5 + Math.sin(t * 1.9 + 1) * 0.3, g = (k, v, f) => { L[k].g.gain.setTargetAtTime(v, t, 0.09); if (f) L[k].fl.frequency.setTargetAtTime(f, t, 0.12); };
    g('swirl', Math.min(0.16, s.swirl * 0.085), 260 + s.swirl * 330 + 90 * Math.sin(t * 9)); g('rain', s.rain * 0.05); g('rain2', s.rain * 0.035); const W = s.wind ** 2; g('wind', W * 0.30, 250 + 190 * W + 90 * w); g('wind2', W * 0.12, 560 + 260 * W + 170 * w); g('pour', Math.min(0.2, s.pour * 0.15), 480 + s.fill * 900 + 160 * Math.sin(t * 31) * Math.sin(t * 17)); g('blow', s.blow * 0.12, 800 + 150 * w); }
  tone(f, a, d, { t = 0, type = 'sine', to, pan = 0, atk = 0.001 } = {}) { const c = this.c; if (!c || a < 0.0005) return; const n = c.currentTime + t, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, n); if (to) o.frequency.exponentialRampToValueAtTime(to, n + d); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(a, n + atk); g.gain.exponentialRampToValueAtTime(0.0001, n + d); o.connect(g); let e = g; if (pan && c.createStereoPanner) { e = c.createStereoPanner(); e.pan.value = pan * 0.6; g.connect(e); } e.connect(this.bus); o.start(n); o.stop(n + d + 0.05); }
  hiss(f, a, d, { t = 0, q = 1, type = 'bandpass', to } = {}) { const c = this.c; if (!c) return; const n = c.currentTime + t, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; fl.type = type; fl.frequency.setValueAtTime(f, n); if (to) fl.frequency.exponentialRampToValueAtTime(to, n + d); fl.Q.value = q; g.gain.setValueAtTime(a, n); g.gain.exponentialRampToValueAtTime(0.0001, n + d); s.connect(fl); fl.connect(g); g.connect(this.bus); s.start(n, Math.random()); s.stop(n + d + 0.05); }
  // porcelain is a stiff shell: inharmonic partials. Tea loads the wall, so a fuller cup rings lower and shorter.
  clink(fill = this.level, v = 0.5, pan = 0, t = 0) { const f = 2350 * (1 - 0.34 * clamp(fill)) * (0.985 + Math.random() * 0.03), a = 0.05 + 0.13 * clamp(v), d = 0.75 - 0.42 * clamp(fill); [[1, 1], [1.83, 0.55], [2.71, 0.42], [4.13, 0.22], [5.9, 0.12]].forEach(([k, g]) => this.tone(f * k, a * g * (0.5 + v * 0.5), d / (0.6 + k * 0.4), { pan, t })); this.hiss(6000, 0.05 * v, 0.012, { t, type: 'highpass' }); }
  rattle(v = 0.5) { let t = 0; const n = 4 + v * 7 | 0; for (let i = 0; i < n; i++) { this.clink(0.95, 0.3 * v * (1 - i / n), (i % 2) - 0.5, t); t += 0.05 + 0.028 * Math.random() - 0.002 * i; } }
  tick() { this.tone(3400 + Math.random() * 1500, 0.012, 0.03); }
  drip() { const f = 800 + Math.random() * 500; this.tone(f, 0.07, 0.09, { to: f * 2.1 }); }
  plop(v = 0.5) { const f = 420 - 230 * v; this.tone(f, 0.12 + 0.14 * v, 0.16 + 0.1 * v, { to: f * 2.4, atk: 0.006 }); this.hiss(900, 0.09 * v, 0.2, { to: 350 }); this.tone(f * 2.6, 0.05, 0.07, { t: 0.13, to: f * 5 }); }
  snap(v = 0.6, wet) { if (wet) { this.hiss(500, 0.2, 0.25, { to: 160 }); return; } this.hiss(2600, 0.5 * v, 0.03, { q: 0.6 }); this.hiss(1300, 0.35 * v, 0.06, { t: 0.012, q: 1.2 }); this.tone(310, 0.12 * v, 0.05, { type: 'triangle' }); for (let i = 0; i < 6; i++) this.hiss(3000 + 2500 * Math.random(), 0.07 * v, 0.012, { t: 0.03 + 0.13 * Math.random(), q: 3 }); }
  tongs() { this.tone(3900, 0.05, 0.12); this.tone(5650, 0.03, 0.09); this.hiss(5000, 0.05, 0.01, { type: 'highpass' }); }
  lift() { this.clink(0.8, 0.22, -0.6); }
  thump(v = 0.5) { this.tone(130, 0.22 * Math.min(1, v), 0.13, { to: 62 }); this.hiss(400, 0.06 * v, 0.05); }
  paper() { for (let i = 0; i < 4; i++) this.hiss(2300 + 1800 * Math.random(), 0.07, 0.03 + 0.03 * Math.random(), { t: i * 0.035, q: 0.8 }); }
  cheer() { [784, 988, 1175].forEach((f, i) => { this.tone(f * 1.5, 0.045, 0.16, { t: i * 0.07, type: 'triangle' }); }); this.clink(0.9, 0.4); }
  sip(r) { if (!this.c || r < 0.02 || this.c.currentTime < (this.sT || 0)) return; this.sT = this.c.currentTime + 0.34; this.hiss(900, 0.16, 0.24, { q: 4, to: 2400 }); this.tone(210, 0.05, 0.12, { t: 0.25, to: 140 }); }
  // thunder heard through a dresser: a low roll, then every cup on the shelf has an opinion
  thunder(t, v = 1) { this.hiss(190, 0.75 * v, 1.9, { t, type: 'lowpass', to: 45 }); this.hiss(95, 0.6 * v, 2.6, { t: t + 0.18, type: 'lowpass', to: 38 }); this.tone(52, 0.3 * v, 1.4, { t, to: 31, atk: 0.03 }); for (let i = 0; i < 16; i++) { const k = t + 0.12 + Math.random() ** 1.6 * 1.5, f = 900 + Math.random() * 1900; this.tone(f, 0.018 * v, 0.2, { t: k, pan: Math.random() * 2 - 1 }); this.tone(f * 2.71, 0.008 * v, 0.1, { t: k }); } }
}
