// Cotton, steel, paper, a quiet room. All of it noise with manners.
export class Sound {
  constructor() { this.muted = false; this.c = null; }
  start() { if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const c = this.c = new AC(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : .7; const k = c.createDynamicsCompressor(); k.threshold.value = -16; k.ratio.value = 6; this.out.connect(k).connect(c.destination);
    const n = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + .03 * w) / 1.03; d[i] = w * .35 + b * 4; } this.n = n;
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = n; s.loop = true; const l = c.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(l).connect(g).connect(this.out); s.start(0, Math.random() * 2); return { l, g }; };
    this.v = { swab: loop('bandpass', 700, .9), brush: loop('highpass', 3200, .4), gel: loop('bandpass', 260, 3), scalpel: loop('bandpass', 4200, 5), fill: loop('bandpass', 1500, 1.4), room: loop('lowpass', 170, .3), uv: loop('bandpass', 100, 14) }; this.v.room.g.gain.setTargetAtTime(.05, c.currentTime, 2);
    this.clock = setInterval(() => { if (document.hidden) return; this.tik = !this.tik; this.click(this.tik ? 1900 : 1500, .012, .02); }, 1000); }
  mute(m) { this.muted = m; if (this.c) this.out.gain.setTargetAtTime(m ? 0 : .7, this.c.currentTime, .03); }
  // speed 0..1; wetness opens or closes the cotton
  rub(name, speed, wet = .5) { if (!this.c) return; const t = this.c.currentTime; for (const k of ['swab', 'brush', 'gel', 'scalpel', 'fill']) { const g = k === name ? Math.min(1, speed) * { swab: .20, brush: .10, gel: .28, scalpel: .07, fill: .07 }[k] : 0; this.v[k].g.gain.setTargetAtTime(g * (.75 + .25 * Math.sin(t * 31)), t, .035); } if (name === 'swab') this.v.swab.l.frequency.setTargetAtTime(420 + 900 * wet + speed * 300, t, .05); }
  hum(on) { if (this.c) this.v.uv.g.gain.setTargetAtTime(on ? .5 : 0, this.c.currentTime, .1); }
  env(node, g, at, dec, t = this.c.currentTime) { const e = this.c.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + at); e.gain.exponentialRampToValueAtTime(.0001, t + at + dec); node.connect(e).connect(this.out); return e; }
  burst(f, q, g, dec, type = 'bandpass', when = 0) { if (!this.c) return; const s = this.c.createBufferSource(), l = this.c.createBiquadFilter(), t = this.c.currentTime + when; s.buffer = this.n; l.type = type; l.frequency.value = f; l.Q.value = q; s.connect(l); this.env(l, g, .003, dec, t); s.start(t, Math.random() * 2, dec + .1); }
  tone(f, g, dec, f2 = f, type = 'sine', when = 0) { if (!this.c) return; const o = this.c.createOscillator(), t = this.c.currentTime + when; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dec); this.env(o, g, .004, dec, t); o.start(t); o.stop(t + dec + .05); }
  click(f, g, d) { this.burst(f, 6, g * 3, d); }
  tick() { this.burst(5200 + Math.random() * 1500, 3, .5, .03); this.tone(2600 + Math.random() * 900, .05, .05); }
  flake() { this.tick(); this.burst(1700, 1.5, .25, .07, 'bandpass', .03); this.burst(900, 2, .2, .05, 'bandpass', .26); }
  squeak() { this.tone(900, .035, .14, 1350, 'triangle'); }
  turn() { this.burst(900, 1, .3, .09); this.burst(1500, 1, .2, .07, 'bandpass', .07); }
  paper() { this.burst(2600, .6, .28, .16, 'highpass'); this.burst(3800, .8, .2, .1, 'bandpass', .12); }
  pick() { this.tone(520 + Math.random() * 60, .06, .07, 390); this.burst(2100, 2, .12, .04); }
  hang() { this.tone(150, .3, .25, 80); this.burst(700, 1, .3, .08); [392, 494, 587, 784].forEach((f, i) => this.tone(f, .055, 1.6, f, 'sine', .35 + i * .13)); }
}
