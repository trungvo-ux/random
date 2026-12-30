// All sound is made here: stitches popping, yarn dragging through loops, needles, teeth, a hook. Nothing plays until the first touch.
let ctx, out, noise, fr, frGain, lastTick = 0, lastClick = 0; export let muted = false; const LEVEL = 1.5; // measured: stitches peak near -11 dBFS, chords and thuds stay under -6
export function wake() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 6; out = ctx.createGain(); out.gain.value = muted ? 0 : LEVEL; const lid = ctx.createWaveShaper(); lid.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = i / 1024 - 1, a = Math.abs(x); return Math.sign(x) * (a < .6 ? a : .6 + .3 * Math.tanh((a - .6) / .3)); }); out.connect(comp).connect(lid).connect(ctx.destination); // straight up to .6, then a soft lid at .9
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true; fr = ctx.createBiquadFilter(); fr.type = 'bandpass'; fr.Q.value = 1.4; fr.frequency.value = 900; frGain = ctx.createGain(); frGain.gain.value = 0; src.connect(fr).connect(frGain).connect(out); src.start(); }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}
export function mute(v) { muted = v; if (ctx) out.gain.setTargetAtTime(v ? 0 : LEVEL, ctx.currentTime, .02); }
export function hush(h) { if (!ctx) return; if (h) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {}); }
function tone(f, dur, vol, type = 'sine', to = f, at = 0) { const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .0015); g.gain.exponentialRampToValueAtTime(.0004, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02); }
function puff(f, dur, vol, q = 2, at = 0) { const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0004, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .9, dur + .02); }
const live = () => ctx && !muted && (ctx.state === 'running' || ctx.currentTime < .05); // the very first touch counts, even while the context is still waking
/** One loop popping free. `along` is 0..1 across the row and carries the pitch. */
export function pop(along, bright = 1, loud = 1) { if (!live() || ctx.currentTime - lastTick < .017) return; lastTick = ctx.currentTime; const f = 330 * 2 ** (along * 1.6); tone(f * 1.9, .03, .16 * loud, 'triangle', f); puff(2200 * bright + f * 2, .014, .22 * loud, 1.5); }
/** Yarn dragging through wool: call every frame with 0..1. */
export function friction(v, bright = 1) { if (!ctx) return; const t = ctx.currentTime; frGain.gain.setTargetAtTime(v * .16, t, .04); fr.frequency.setTargetAtTime((500 + 1700 * v) * bright, t, .05); }
export function needles(along = .5) { if (!live() || ctx.currentTime - lastClick < .03) return; lastClick = ctx.currentTime; const k = .94 + along * .12; tone(2350 * k, .045, .07, 'sine', 2300 * k); tone(3910 * k, .03, .045); puff(3200, .01, .12, 3); }
export function thud(m = 1) { if (!live()) return; tone(150 * m, .13, .3, 'sine', 62); puff(420, .08, .2, .8); }
export function boing() { if (!live()) return; tone(150, .3, .16, 'triangle', 320); tone(300, .24, .05, 'sine', 640); }
export function chomp() { if (!live()) return; for (let i = 0; i < 3; i++) puff(900 + 300 * i, .035, .35, 3, i * .055); }
export function flutter() { if (!live()) return; for (let i = 0; i < 9; i++) puff(260 + 40 * (i % 2), .03, .13, 1.2, i * .038); }
export function hook(along) { if (!live()) return; tone(620 * 2 ** (along * 1.1), .07, .13, 'triangle', 700 * 2 ** (along * 1.1)); puff(3000, .012, .1, 3); }
export function done() { if (!live()) return; [523, 659, 784].forEach((f, i) => tone(f, .28, .08, 'triangle', f, i * .07)); }
