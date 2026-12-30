// All sound. The bar's voice is a small tuned blip per syllable; its body purrs, creaks and pings.
let ctx = null, out = null, bus = null, hum = null, muted = false, level = 0.75;
const MOOD = { // base pitch, brightness, glide
  system: [330, 900, 0], curious: [392, 1500, 0.12], scared: [523, 1100, -0.1], bargain: [349, 1700, 0.05], error: [220, 700, 0], play: [440, 2200, 0.2],
  warm: [349, 1500, 0.06], honest: [277, 1000, -0.04], last: [247, 800, -0.05], dawn: [294, 1300, 0.03], circle: [466, 2400, 0.25], open: [370, 2000, 0.1], night: [208, 500, -0.05],
};
const SCALE = [0, 2, 4, 7, 9, 7, 4, 2];
export function wake() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try { ctx = new AC(); } catch { return; }
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6;
  out = ctx.createGain(); out.gain.value = muted ? 0 : level; bus = ctx.createGain(); bus.gain.value = 0.8;
  const echo = ctx.createDelay(0.5), fb = ctx.createGain(), wet = ctx.createGain(), lp = ctx.createBiquadFilter();
  echo.delayTime.value = 0.19; fb.gain.value = 0.28; wet.gain.value = 0.16; lp.frequency.value = 1400;
  bus.connect(comp); bus.connect(echo); echo.connect(lp); lp.connect(fb); fb.connect(echo); lp.connect(wet); wet.connect(comp);
  const lift = ctx.createGain(); lift.gain.value = 1.7; comp.connect(out); out.connect(lift); lift.connect(ctx.destination); // peaks stay under -6 dB
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = 'triangle'; o2.type = 'sine'; f.frequency.value = 260; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(bus); o.start(); o2.start();
  hum = { o, o2, g, f };
}
const live = () => ctx && ctx.state === 'running' && !muted;
export const setMuted = m => { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : level, ctx.currentTime, 0.02); };
export const setLevel = v => { level = 0.12 + v * 0.8; if (out && !muted) out.gain.setTargetAtTime(level, ctx.currentTime, 0.04); };
export const isMuted = () => muted;

function tone({ f, to = f, t = 0, dur = 0.12, type = 'sine', gain = 0.12, cut = 2000, attack = 0.006 }) {
  if (!live()) return;
  const at = ctx.currentTime + t, o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
  o.type = type; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + dur);
  lp.frequency.value = cut; lp.Q.value = 1.5; g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(gain, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(lp); lp.connect(g); g.connect(bus); o.start(at); o.stop(at + dur + 0.03);
}
export const syllables = w => Math.max(1, (w.toLowerCase().replace(/[^a-z]/g, '').replace(/e$/, '').match(/[aeiouy]+/g) || []).length);
// One word, spoken now. i is its place in the line, q whether the line ends as a question.
export function speak(word, i, n, mood, value = 50) {
  const [base, cut, glide] = MOOD[mood] ?? MOOD.curious, k = syllables(word), lastWord = i === n - 1, q = /\?/.test(word);
  let seed = 0; for (const c of word) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  for (let s = 0; s < k; s++) {
    const semi = SCALE[(seed + s * 3) % SCALE.length] - (lastWord && !q ? 4 : 0) + (q && s === k - 1 ? 5 : 0) + value / 40;
    const f = base * 2 ** (semi / 12), dur = lastWord && s === k - 1 ? 0.2 : 0.1;
    tone({ f: f * 0.94, to: f * (1 + glide * 0.5) * (q ? 1.12 : 1), t: s * 0.082, dur, type: 'triangle', gain: 0.13, cut });
    tone({ f: f * 2.01, t: s * 0.082, dur: dur * 0.5, gain: 0.025, cut: cut * 2 });
  }
}
export function drone(value, amount, bright = 0) {
  if (!hum) return; const t = ctx.currentTime, f = 55 * 2 ** (value / 100);
  hum.o.frequency.setTargetAtTime(f, t, 0.2); hum.o2.frequency.setTargetAtTime(f * 1.502, t, 0.2); hum.f.frequency.setTargetAtTime(180 + bright * 700, t, 0.1); hum.g.gain.setTargetAtTime(amount, t, 0.15);
}
export const click = (up = 0) => tone({ f: 1500 + up * 60, to: 700, dur: 0.028, type: 'square', gain: 0.03, cut: 3500, attack: 0.001 });
export const tapSound = () => tone({ f: 240, to: 150, dur: 0.12, gain: 0.16, cut: 900, attack: 0.002 });
export const creak = k => tone({ f: 90 + k * 160, to: 100 + k * 190, dur: 0.07, type: 'sawtooth', gain: 0.028, cut: 420 + k * 500 });
export const ping = (k = 1) => { tone({ f: 620 * k, to: 600 * k, dur: 0.5, gain: 0.09, cut: 4000, attack: 0.002 }); tone({ f: 1652 * k, to: 1640 * k, dur: 0.22, gain: 0.03, cut: 6000, attack: 0.002 }); };
export const bounce = n => tone({ f: 262 * 2 ** (SCALE[n % 5] / 12 + Math.floor(n / 5) * 0.5), to: 280 * 2 ** (SCALE[n % 5] / 12 + Math.floor(n / 5) * 0.5), dur: 0.2, type: 'triangle', gain: 0.15, cut: 2600, attack: 0.002 });
export const plop = () => tone({ f: 420, to: 90, dur: 0.35, gain: 0.12, cut: 1200 });
export const error = () => { tone({ f: 233, dur: 0.18, type: 'square', gain: 0.05, cut: 900 }); tone({ f: 175, t: 0.17, dur: 0.32, type: 'square', gain: 0.05, cut: 900 }); };
export const swoop = up => tone({ f: up ? 160 : 520, to: up ? 760 : 130, dur: 0.6, type: 'triangle', gain: 0.07, cut: 1600, attack: 0.05 });
export const pad = notes => notes.forEach((n, i) => tone({ f: 220 * 2 ** (n / 12), t: i * 0.35, dur: 4.5, gain: 0.05, cut: 1800, attack: 0.9 }));
