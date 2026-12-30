// A pit orchestra of about nine, all synthesised. Silent until the first gesture.
import { clamp } from './motion.js';
export function makePit() {
  let c, out, gl, noise, muted = false, last = {}; const SC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], hz = n => 196 * Math.pow(2, n / 12);
  const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const tone = (type, f, t, a, peak, d, f2) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d * 0.6); env(g, t, a, peak, d); o.connect(g).connect(out); o.start(t); o.stop(t + a + d + 0.05); };
  const hiss = (t, a, peak, d, f, q = 1, type = 'bandpass') => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; b.type = type; b.frequency.value = f; b.Q.value = q; env(g, t, a, peak, d); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + a + d + 0.05); };
  const ok = (k, ms) => { if (!c || muted || c.state !== 'running') return false; const n = performance.now(); if (n - (last[k] || 0) < ms) return false; last[k] = n; return true; };
  return {
    wake() {
      if (c) { if (c.state === 'suspended') c.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      c = new AC(); out = c.createGain(); out.gain.value = muted ? 0 : 0.55; const k = c.createDynamicsCompressor(); k.threshold.value = -16; k.ratio.value = 6; const trim = c.createGain(); trim.gain.value = 0.75; out.connect(k).connect(trim).connect(c.destination);
      noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const g = c.createGain(), f = c.createBiquadFilter(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 2; const os = [0, 7.02, 12.05].map((n, i) => { const o = c.createOscillator(); o.type = i ? 'sawtooth' : 'triangle'; o.frequency.value = hz(n); const q = c.createGain(); q.gain.value = [0.5, 0.16, 0.12][i]; o.connect(q).connect(f); o.start(); return { o, r: Math.pow(2, n / 12) }; }); f.connect(g).connect(out); gl = { g, f, os };
    },
    sleep(on) { if (c) (on ? c.suspend() : c.resume()).catch(() => {}); },
    mute(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : 0.55, c.currentTime, 0.02); },
    strings(v) { if (!gl) return; const t = c.currentTime, k = clamp(v, 0, 1.3), f = 150 * Math.pow(2, k * 2.1); gl.g.gain.setTargetAtTime(k < 0.02 ? 0 : 0.05 + 0.17 * Math.min(1, k), t, k < 0.02 ? 0.09 : 0.03); gl.f.frequency.setTargetAtTime(420 + 2600 * k, t, 0.04); gl.os.forEach(q => q.o.frequency.setTargetAtTime(f * q.r, t, 0.035)); },
    timpani(v = 1) { if (!ok('t', 90)) return; const t = c.currentTime; tone('sine', 118, t, 0.003, 0.75 * v, 0.9, 68); tone('sine', 178, t, 0.003, 0.24 * v, 0.4, 104); hiss(t, 0.002, 0.3 * v, 0.09, 260, 0.8); },
    pluck(i, v = 0.3) { if (!ok('p' + i, 60)) return; const t = c.currentTime, f = hz(SC[i % SC.length] + 12); tone('triangle', f, t, 0.003, v, 0.5); tone('sine', f * 3, t, 0.002, v * 0.25, 0.12); },
    step(v = 0.4) { if (!ok('s', 55)) return; const t = c.currentTime; hiss(t, 0.001, 0.32 * v, 0.045, 320 + Math.random() * 260, 2.5); tone('sine', 150, t, 0.001, 0.12 * v, 0.05, 90); },
    creak(v = 0.5) { if (!ok('c', 70)) return; tone('sawtooth', 90 + Math.random() * 50 + v * 90, c.currentTime, 0.008, 0.035, 0.05, 160 + v * 120); },
    swish(v = 1) { if (ok('w', 300)) hiss(c.currentTime, 0.35, 0.2 * v, 0.9, 900, 0.6); },
    trap() { if (!ok('tr', 200)) return; const t = c.currentTime; hiss(t, 0.001, 0.5, 0.07, 420, 1.5); tone('square', 82, t, 0.002, 0.12, 0.09, 50); tone('sawtooth', 220, t + 0.12, 0.03, 0.03, 0.25, 420); },
    cough() { if (!ok('co', 2500)) return; const t = c.currentTime; for (const d of [0, 0.19]) { hiss(t + d, 0.012, 0.13, 0.11, 640, 1.6); hiss(t + d, 0.01, 0.07, 0.07, 1500, 1); } },
    applause(level) { if (!ok('ap', 1200)) return; const t = c.currentTime, T = 1 + level * 2.4, n = Math.round(24 + level * 170); for (let i = 0; i < n; i++) { const u = Math.pow(Math.random(), 1.35) * T; hiss(t + 0.08 + u, 0.001, 0.05 + 0.1 * level * Math.random(), 0.03, 900 + Math.random() * 1500, 1.3); } if (level > 0.8) tone('sine', 1300, t + 0.7, 0.05, 0.05, 0.4, 2100); },
    tick() { if (ok('k', 35)) hiss(c.currentTime, 0.001, 0.12, 0.02, 2400, 3); },
  };
}
