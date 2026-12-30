// Everything heard in the reserve, synthesised. Nothing sounds until wake() is called from a gesture.
const LOUD = 2.6, AIR = .26; // the animals are close; wind, rain and birds are scenery
export function createAudio() {
  let ac = null, out, wet, noise, wind, windF, rain, muted = false, birdAt = 0;
  const now = () => ac.currentTime, rnd = (a, b) => a + Math.random() * (b - a);
  function wake() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : LOUD;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .08; const trim = ac.createGain(); trim.gain.value = .62; out.connect(comp).connect(lim).connect(trim).connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // a small open-air tail: two slapback taps, darkened
    wet = ac.createGain(); wet.gain.value = .22; const d1 = ac.createDelay(1), d2 = ac.createDelay(1), lp = ac.createBiquadFilter(), fb = ac.createGain(); d1.delayTime.value = .13; d2.delayTime.value = .21; lp.frequency.value = 1700; fb.gain.value = .32;
    wet.connect(d1).connect(lp).connect(out); wet.connect(d2).connect(lp); lp.connect(fb).connect(d1);
    const loop = (type, f, q) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(0, Math.random() * 2); return [g, b]; };
    [wind, windF] = loop('bandpass', 420, .7); [rain] = loop('highpass', 2600, .3);
  }
  const env = (peak, a, d, t = now()) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(out); g.connect(wet); return g; };
  const tone = (f0, f1, dur, peak, type = 'sine', t = now(), a = .004) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); o.connect(env(peak, a, dur, t)); o.start(t); o.stop(t + dur + .1); return o; };
  const puff = (f, q, dur, peak, type = 'bandpass', t = now()) => { const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(env(peak, .002, dur, t)); s.start(t, Math.random() * 2); s.stop(t + dur + .1); };
  const pitchOf = g => 2 ** (1.1 - g.size * 1.7); // big animals speak low
  // A voice: a buzzy source through two moving formants. Contour carries the feeling.
  function voice(g, mood = 'hm') {
    const base = 250 * pitchOf(g), C = { hm: [1, 1.25, .13], yes: [1, 1.7, .15], no: [1.3, .8, .2], eek: [1.7, 2.7, .16], love: [1.1, 1.5, .4], yawn: [1.2, .55, .6], ow: [1.6, .7, .15] }[mood] || [1, 1.2, .13];
    const t = now(), o = ac.createOscillator(), f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), e = env(.75, .015, C[2] + .05, t), vib = ac.createOscillator(), vg = ac.createGain();
    o.type = g.damping > .5 ? 'triangle' : 'sawtooth'; o.frequency.setValueAtTime(base * C[0], t); o.frequency.exponentialRampToValueAtTime(base * C[1], t + C[2]);
    vib.frequency.value = 7 + g.nerve * 16; vg.gain.value = base * (.01 + (1 - g.damping) * .05); vib.connect(vg).connect(o.frequency);
    f1.type = f2.type = 'bandpass'; f1.Q.value = 6; f2.Q.value = 9; f1.frequency.setValueAtTime(420, t); f1.frequency.linearRampToValueAtTime(mood === 'no' ? 340 : 880, t + C[2]); f2.frequency.setValueAtTime(1300, t); f2.frequency.linearRampToValueAtTime(2300, t + C[2]);
    o.connect(f1).connect(e); o.connect(f2).connect(e); for (const x of [o, vib]) { x.start(t); x.stop(t + C[2] + .2); }
  }
  const FX = {
    click: g => { const p = g ? pitchOf(g) : 1; puff(2600 * p, 3, .025, 1); tone(520 * p, 300 * p, .06, .28, 'triangle'); },
    tick: g => { puff(3400 * (g ? pitchOf(g) : 1), 5, .014, .9); },
    press: g => { tone(210 * pitchOf(g), 80, .12, .5); puff(1500, 2, .03, .3); },
    pick: g => { tone(260 * pitchOf(g), 640 * pitchOf(g), .12, .22, 'triangle'); },
    land: g => { tone(170, 48, .18, .6 * (.6 + g.size * .6)); puff(700, .8, .16, .3); },
    seed: () => { for (let i = 0; i < 6; i++) puff(rnd(2600, 5200), 9, .03, .16, 'bandpass', now() + .25 + i * rnd(.03, .07)); },
    munch: g => { for (let i = 0; i < 3; i++) puff(rnd(900, 1500) * pitchOf(g), 3, .045, .3, 'bandpass', now() + i * .11); },
    heart: () => { [0, 4, 7, 12].forEach((n, i) => tone(523 * 2 ** (n / 12), 523 * 2 ** (n / 12), .5, .1, 'sine', now() + i * .09)); },
    egg: () => { tone(300, 720, .16, .3); tone(900, 1100, .3, .08, 'sine', now() + .1); },
    crack: () => { puff(3000, 1.2, .05, .6); puff(1800, 2, .09, .35, 'bandpass', now() + .03); tone(900, 420, .05, .2, 'square'); },
    hatch: () => { FX.crack(); [0, 7, 12, 16, 19].forEach((n, i) => tone(392 * 2 ** (n / 12), 392 * 2 ** (n / 12), .7, .11, 'triangle', now() + .08 + i * .07)); },
    stomp: () => { tone(95, 32, .32, .8); puff(300, .7, .22, .4, 'lowpass'); },
    dodge: () => { tone(300, 1300, .13, .25, 'square'); },
    fall: () => { tone(520, 60, .7, .3, 'sawtooth'); },
    grow: () => { puff(1200, 1, .4, .06, 'highpass'); },
  };
  return {
    wake, rest(on) { if (ac) on ? ac.suspend() : ac.resume(); }, // a hidden meadow is a silent one
    get awake() { return !!ac && ac.state === 'running'; },
    mute(m) { muted = m; if (ac) out.gain.setTargetAtTime(m ? 0 : LOUD, now(), .03); },
    play(n, g) { if (ac && !muted) FX[n](g); }, voice(g, m) { if (ac && !muted) voice(g, m); },
    update(t, env_) { if (!ac || muted) return; const T = now(), gust = .6 + .4 * Math.sin(t * .7) * Math.sin(t * .31 + 1);
      wind.gain.setTargetAtTime((.015 + env_.wind * .16) * gust * AIR, T, .4); windF.frequency.setTargetAtTime(260 + env_.wind * 620 * gust, T, .5); rain.gain.setTargetAtTime(env_.weather === 'rain' ? .05 * AIR : 0, T, .8);
      if (t > birdAt) { const night = env_.night > .5; birdAt = t + (night ? rnd(.7, 2) : rnd(2, 6)); if (env_.weather !== 'clear') return;
        if (night) for (let i = 0; i < 3; i++) tone(4300, 4250, .035, .018 * AIR * 1.4, 'sine', T + i * .06); else { const f = rnd(2100, 3300); for (let i = 0, n = 2 + Math.random() * 4; i < n; i++) tone(f * rnd(.9, 1.3), f * rnd(.8, 1.4), .08, .028 * AIR * 1.4, 'sine', T + i * .13); } } },
  };
}
