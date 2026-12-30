// The only part that touches an AudioContext. Impacts are rendered by synth.js, then simply played.
import { strike, ring, mixdown } from './synth.js'; import { rehearse } from './physics.js'; import { derive, clamp } from './materials.js';
export class Sound {
  constructor() { this.ctx = null; this.muted = false; this.cache = new Map(); this.lastTick = 0; }
  /** Call from a gesture. */
  wake() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.ctx = new AC({ latencyHint: 'interactive' });
      this.bus = c.createGain(); this.bus.gain.value = .85; this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 1;
      const k = c.createDynamicsCompressor(); k.threshold.value = -9; k.knee.value = 8; k.ratio.value = 8; k.attack.value = .002; k.release.value = .09; const trim = c.createGain(); trim.gain.value = .82;
      this.bus.connect(k).connect(trim).connect(this.out).connect(c.destination);
      const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), x = n.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
      const loop = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.bus); s.start(0, Math.random()); return { b: b.frequency, g: g.gain }; };
      this.rub = loop('bandpass', 1800, .8); this.flow = loop('lowpass', 420, 3);
    }
    if (this.ctx.state !== 'running') this.ctx.resume?.().catch(() => {});
  }
  mute(m) { this.muted = m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, .01); }
  play(data, when = 0, gain = 1, to = this.bus) { const c = this.ctx; if (!c) return; const b = c.createBuffer(1, data.length, c.sampleRate); b.copyToChannel(data, 0); const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = gain; s.connect(g).connect(to); s.start(Math.max(c.currentTime, when)); return s; }
  /** One live impact, `offset` seconds into the current frame. */
  hit(d, ev, offset = 0) {
    const c = this.ctx; if (!c || this.muted) return; const at = c.currentTime + offset;
    if (ev.type === 'detent') { if (at - this.lastTick < .011) return; this.lastTick = at; }
    const s = strike(d, ev); this.play(ring(new Float32Array(Math.ceil(s.len * c.sampleRate)), c.sampleRate, 0, s), at);
  }
  /** Dry sliding, from the simulated speed. */
  friction(d, speed) { if (!this.ctx) return; const t = this.ctx.currentTime, f = clamp(500 + 3800 * Math.sqrt(speed) - Math.log10(1 / d.mat.E + 1) * 600, 180, 7000); this.rub.b.setTargetAtTime(f, t, .02); this.rub.g.setTargetAtTime(clamp(speed * .22, 0, .09) * (.15 + d.rough), t, .015); }
  pouring(on, thick = 1) { if (!this.ctx) return; const t = this.ctx.currentTime; this.flow.g.setTargetAtTime(on ? .3 : 0, t, on ? .06 : .05); this.flow.b.setTargetAtTime(on ? 260 + 320 * thick + 90 * Math.sin(t * 21) : 200, t, .03); }
  /** Down and up of a shelved piece, rendered once. A soft latch still has to get there. hard: 1 soft, 2 firm. */
  take(q, hard = 2) {
    const rate = this.ctx.sampleRate, key = JSON.stringify(q) + hard + rate; let t = this.cache.get(key); if (t) return t;
    const d = derive(q), r = rehearse(d, hard > 1 ? 1.1 : d.T > .02 ? .35 : .1); t = { down: mixdown(d, r.down, rate), up: mixdown(d, r.up, rate) };
    if (this.cache.size > 60) this.cache.delete(this.cache.keys().next().value); this.cache.set(key, t); return t;
  }
}
