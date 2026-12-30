// All sound is synthesised. Nothing exists until the first gesture.
export function makeSound() {
  let ac, out, wind, carve, rumble, muted = false, noise;
  const loop = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(0, Math.random() * 1.5); return { b, g }; };
  const set = (p, v, k = .08) => p.setTargetAtTime(v, ac.currentTime, k);
  function wake() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6;
    out = ac.createGain(); out.gain.value = muted ? 0 : .6; out.connect(comp).connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    wind = loop('bandpass', 380, 1.1); carve = loop('bandpass', 3600, .7); rumble = loop('lowpass', 150, .8);
  }
  const hit = (f0, f1, dur, vol, type = 'sine') => { if (!ac || muted) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02); };
  const puff = (f, dur, vol, type = 'lowpass', f1 = f) => { if (!ac || muted) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0008, t); g.gain.linearRampToValueAtTime(vol, t + dur * .15); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + .02); };
  return {
    wake,
    rest(h) { if (ac) h ? ac.suspend() : ac.resume(); },
    mute(m) { muted = m; if (ac) set(out.gain, m ? 0 : .6, .02); },
    /** speed 0..1 of the fastest skier on snow, day 0..1, shove 0..1 for moving snow */
    air(speed, day, shove, t) { if (!ac) return; set(carve.g.gain, .055 * speed * speed); set(carve.b.frequency, 2200 + 2600 * speed); set(wind.g.gain, .05 + .05 * day + .03 * Math.sin(t * .6)); set(wind.b.frequency, 300 + 130 * Math.sin(t * .37) + 160 * (1 - day), .3); set(rumble.g.gain, .8 * shove, .04); },
    thud(v = 1) { hit(120, 42, .16, .34 * v); puff(700, .16, .16 * v); },
    crash() { hit(150, 36, .26, .5); puff(1400, .5, .32, 'lowpass', 200); },
    clunk() { hit(310, 190, .06, .13, 'triangle'); hit(96, 70, .1, .2); },
    tick(k = 0) { hit(820 + k * 500, 640 + k * 400, .035, .07, 'triangle'); },
    pluck() { hit(240, 420, .09, .16, 'triangle'); puff(2400, .1, .06, 'highpass'); },
    plant() { hit(200, 74, .12, .32); puff(1100, .2, .18); },
    bell() { for (const [f, v] of [[1180, .1], [1790, .05], [2630, .03]]) hit(f, f * .995, .9, v); },
    whoosh(ms) { puff(500, Math.min(2, Math.max(.16, ms / 1000)), .24, 'bandpass', 2600); },
  };
}
