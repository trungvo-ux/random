// Coils, bells and a wooden box to put them in. All synthesised.
const SCALE = [0, 2, 4, 7, 9], ROOT = 293.66; // D major pentatonic
const note = n => ROOT * 2 ** ((SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);

export class Audio {
  constructor() { this.muted = false; }
  wake() {
    if (this.ac) { if (this.ac.state === 'suspended' && !this.asleep) this.ac.resume().catch(() => {}); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const a = this.ac = new AC(); this.out = a.createGain(); this.out.gain.value = this.muted ? 0 : .55; const comp = a.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 8; comp.attack.value = .002; comp.release.value = .16; const trim = a.createGain(); trim.gain.value = .65; this.out.connect(comp).connect(trim).connect(a.destination);
    const n = this.noise = a.createBuffer(1, a.sampleRate, a.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // The cabinet: a short, boxy room
    const ir = a.createBuffer(2, a.sampleRate * .5, a.sampleRate); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.exp(-i / a.sampleRate * 13); } this.room = a.createConvolver(); this.room.buffer = ir; const w = a.createGain(); w.gain.value = .2; this.room.connect(w).connect(this.out);
    this.roll = a.createBufferSource(); this.roll.buffer = n; this.roll.loop = true; this.rf = a.createBiquadFilter(); this.rf.type = 'bandpass'; this.rf.frequency.value = 160; this.rf.Q.value = .8; this.rg = a.createGain(); this.rg.gain.value = 0; this.roll.connect(this.rf).connect(this.rg).connect(this.out); this.roll.start();
  }
  sleep(on) { this.asleep = on; if (this.ac) (on ? this.ac.suspend() : this.ac.resume()).catch(() => {}); }
  mute(m) { this.muted = m; if (this.ac) this.out.gain.setTargetAtTime(m ? 0 : .55, this.ac.currentTime, .02); }
  rolling(speed) { if (this.ac) { const t = this.ac.currentTime; this.rg.gain.setTargetAtTime(Math.min(.09, speed / 16000), t, .05); this.rf.frequency.setTargetAtTime(110 + speed * .22, t, .05); } }
  tone(f, { t = 0, d = .3, g = .2, type = 'sine', to, room = 1 } = {}) { const a = this.ac; if (!a) return; const s = a.currentTime + t, o = a.createOscillator(), v = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d); v.gain.setValueAtTime(0, s); v.gain.linearRampToValueAtTime(g, s + .003); v.gain.exponentialRampToValueAtTime(.0004, s + d); o.connect(v); v.connect(this.out); if (room) v.connect(this.room); o.start(s); o.stop(s + d + .02); }
  hiss({ t = 0, d = .05, g = .3, f = 1800, q = .8, type = 'bandpass' } = {}) { const a = this.ac; if (!a) return; const s = a.currentTime + t, b = a.createBufferSource(), l = a.createBiquadFilter(), v = a.createGain(); b.buffer = this.noise; l.type = type; l.frequency.value = f; l.Q.value = q; v.gain.setValueAtTime(g, s); v.gain.exponentialRampToValueAtTime(.0004, s + d); b.connect(l).connect(v); v.connect(this.out); v.connect(this.room); b.start(s, Math.random() * .8, d + .02); }
  bell(n, g = .16, t = 0, d = .9) { const f = note(n); this.tone(f, { t, d, g }); this.tone(f * 2.76, { t, d: d * .4, g: g * .32 }); this.tone(f * 5.4, { t, d: d * .16, g: g * .2 }); }
  coil(g = .5, f = 120) { this.tone(f, { d: .07, g, to: 48, type: 'triangle', room: 0 }); this.hiss({ d: .022, g: g * .55, f: 2600 }); }
  knock() { this.tone(190, { d: .12, g: .9, to: 70, type: 'triangle' }); this.hiss({ d: .05, g: .9, f: 900, q: .6 }); }

  on(e, g) {
    if (!this.ac) return; const c = g.combo || 0;
    switch (e.k) {
      case 'flip': this.coil(.42, 135); break; case 'unflip': this.hiss({ d: .03, g: .1, f: 900 }); break;
      case 'wall': this.hiss({ d: .03, g: Math.min(.2, e.v / 7000), f: e.rubber ? 500 : 1500 }); if (e.flipper) this.tone(210, { d: .04, g: Math.min(.14, e.v / 6000), room: 0 }); break;
      case 'bumper': this.coil(.5, 150); this.bell(c, .17); if (c > 4) this.bell(c + 2, .08, .02); if (c > 9) this.bell(c + 4, .07, .04); break;
      case 'sling': this.coil(.42, 190); this.hiss({ d: .05, g: .14, f: 3400 }); this.bell(c - 5, .09); break;
      case 'target': this.hiss({ d: .03, g: .3, f: 2200 }); this.bell(5 + c, .14, .01, .5); break; case 'dropped': this.coil(.3, 90); break;
      case 'lane': this.bell(e.fresh ? 7 + c : 5, .11, 0, .7); break; case 'orbit': [0, 2, 4].forEach((n, i) => this.bell(n + 5, .09, i * .05, .5)); break;
      case 'climb': for (let i = 0; i < 9; i++) this.bell(i, .05, i * .045, .3); break; case 'ramp': [5, 7, 9].forEach((n, i) => this.bell(n, .12, i * .06)); break;
      case 'saucer': this.coil(.35, 70); [0, 2, 4, 5].forEach((n, i) => this.bell(n + 2, .09, .1 + i * .1, .4)); break; case 'kickout': case 'unfix': case 'search': this.coil(.5, 100); break;
      case 'fixed': this.tone(330, { d: 2.4, g: .05, to: 660, type: 'triangle' }); break;
      case 'notch': this.hiss({ d: .015, g: .22, f: e.lit ? 3200 : 1700 }); if (e.lit) this.bell(7, .08, 0, .2); break; case 'plunge': this.hiss({ d: .12, g: .3, f: 700 }); this.tone(80, { d: .18, g: .4, to: 240, type: 'triangle' }); break; case 'nudge': this.tone(62, { d: .16, g: .7, to: 40 }); if (e.warn) this.tone(160, { d: .3, g: .12, type: 'square', t: .05 }); break;
      case 'tilt': this.tone(150, { d: 1, g: .22, to: 40, type: 'sawtooth' }); break; case 'important': this.knock(); this.bell(10, .16, .06); break;
      case 'qualify': [0, 2, 4, 5, 7].forEach((n, i) => this.bell(n + 3, .13, i * .08)); break; case 'wizard': [0, 4, 5, 7, 9, 10].forEach((n, i) => { this.bell(n, .14, i * .11, 1.4); this.coil(.2); }); break;
      case 'shipped': case 'skill': [5, 7, 9, 12].forEach((n, i) => this.bell(n, .13, i * .07)); break; case 'saved': [4, 5, 7].forEach((n, i) => this.bell(n, .12, i * .09, .5)); break;
      case 'replay': this.knock(); break; case 'grab': this.tone(300, { d: .12, g: .16, to: 620 }); break; case 'lost': this.tone(200, { d: .25, g: .16, to: 90 }); break;
      case 'drained': [4, 2, 1, 0].forEach((n, i) => this.bell(n - 5, .16, i * .16, .9)); break;
      case 'centering': this.tone(73.4, { d: 6, g: .16, type: 'triangle' }); this.tone(110, { d: 6, g: .1, type: 'triangle' }); break; case 'shim': this.hiss({ d: .02, g: .3, f: 3000 }); this.bell(9 - Math.abs(e.off), .13, 0, .3); break; case 'meh': this.bell(0, .16); this.bell(1, .16, .02); break;
      case 'centered': this.knock(); [[0, 2, 4], [1, 3, 5], [2, 4, 7], [5, 7, 9, 12]].forEach((ch, k) => ch.forEach((n, i) => this.bell(n, .13, .1 + k * .42 + i * .045, k === 3 ? 3.4 : 1.1))); for (let i = 0; i < 18; i++) this.bell(5 + i % 10, .045, 1.5 + i * .11, .5); this.tone(73.4, { d: 4.6, g: .24, type: 'triangle', t: .1 }); break;
    }
  }
}
