// Everything you hear is made here. Nothing exists until the first touch.
const LEVEL = 0.8; let ac, master, noiseBuf, muted = false, loops = new Set();
export function wake() {
  if (!ac) {
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    master = ac.createGain(); master.gain.value = muted ? 0 : LEVEL;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 8; comp.attack.value = 0.002; master.connect(comp).connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    room();
  }
  if (ac.state === 'suspended') ac.resume();
}
export function mute(m) { muted = m; if (ac) master.gain.setTargetAtTime(m ? 0 : LEVEL, ac.currentTime, 0.03); }
export const sleep = h => { if (ac) h ? ac.suspend() : ac.resume(); };
export function tone(f, dur = 0.2, vol = 0.2, o = {}) {
  if (!ac) return; const t = ac.currentTime + (o.at || 0), osc = ac.createOscillator(), a = ac.createGain();
  osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(Math.max(20, f), t); if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
  a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(vol, t + (o.a || 0.003)); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(a); let out = a; if (o.lp) { const f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; a.connect(f2); out = f2; } out.connect(master); osc.start(t); osc.stop(t + dur + 0.05);
}
export function noise(dur = 0.1, vol = 0.2, f = 1000, o = {}) {
  if (!ac) return; const t = ac.currentTime + (o.at || 0), s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain();
  s.buffer = noiseBuf; s.loop = true; b.type = o.type || 'bandpass'; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + dur); b.Q.value = o.q || 1;
  a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(vol, t + (o.a || 0.002)); a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b).connect(a).connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
// A sound that stays on until stopped. set(volume, frequency) glides.
export function loop(kind, f = 400, o = {}) {
  if (!ac) return { set() {}, stop() {} };
  const a = ac.createGain(), b = ac.createBiquadFilter(); let s; a.gain.value = 0; b.type = o.type || (kind === 'noise' ? 'bandpass' : 'lowpass'); b.Q.value = o.q || 0.8;
  if (kind === 'noise') { s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; b.frequency.value = f; } else { s = ac.createOscillator(); s.type = kind; s.frequency.value = f; b.frequency.value = o.lp || 2000; }
  s.connect(b).connect(a).connect(master); s.start();
  const L = { set(v, fr) { a.gain.setTargetAtTime(v, ac.currentTime, o.glide || 0.05); if (fr) (kind === 'noise' ? b : s).frequency.setTargetAtTime(fr, ac.currentTime, o.glide || 0.05); },
    stop() { a.gain.setTargetAtTime(0, ac.currentTime, 0.1); s.stop(ac.currentTime + 0.7); loops.delete(L); } }; if (!o.keep) loops.add(L); return L;
}
export const hush = () => { for (const l of [...loops]) l.stop(); };
// The quay: compressor, sea, the odd gull.
let hum = [], sea;
function room() {
  hum = [[50, .05, 'sine'], [100, .03, 'triangle'], [149, .011, 'sawtooth'], [301, .003, 'sawtooth']].map(([f, v, k]) => { const l = loop(k, f, { keep: 1, lp: 420, glide: .5 }); l.v = v; return l; });
  sea = loop('noise', 500, { keep: 1, type: 'lowpass', glide: 1.6 }); setHum(1);
  let k = 0; setInterval(() => { if (ac.state === 'running') sea.set(k++ % 2 ? .012 : .035, k % 2 ? 380 : 700); }, 2600);
}
export const setHum = v => hum.forEach(l => l.set(l.v * v));
export const outdoors = on => { setHum(on ? 1 : .12); if (sea) sea.set(on ? .03 : .004); };
export const gull = () => { for (let i = 0; i < 3; i++) tone(1150 - i * 90, .26, .014, { type: 'sawtooth', to: 700, at: i * .3, lp: 2200, a: .05 }); };
// Coins ring lower as they get bigger.
const PITCH = { 1: 3900, 5: 3050, 10: 2350, 20: 1700, 0: 5200 };
export const ting = (v, vol = 1, at = 0) => { const f = PITCH[v] || 3000; tone(f, .5, .05 * vol, { at }); tone(f * 1.51, .32, .03 * vol, { at }); tone(f * 2.37, .16, .02 * vol, { at }); noise(.012, .1 * vol, f, { at }); };
export function roll(v) { const f = PITCH[v], n = 9; let t = 0; for (let i = 0; i < n; i++) { t += .062 - i * .003; tone(f * (.42 + i * .012), .05, .035, { at: t }); noise(.018, .06, 900 + i * 130, { at: t, q: 3 }); } ting(v, .8, t + .07); clunk(t + .12); return t + .12; }
export const clunk = (at = 0, v = 1) => { tone(130, .09, .3 * v, { at, to: 60, type: 'triangle' }); noise(.03, .3 * v, 1500, { at }); tone(620, .03, .07 * v, { at, type: 'square', lp: 1600 }); };
export const thunk = (v = 1) => { tone(95, .24, .5 * v, { to: 42 }); noise(.09, .3 * v, 340, { type: 'lowpass' }); };
export const bang = (v = 1) => { tone(70, .4, .6 * v, { to: 34 }); noise(.22, .34 * v, 260, { type: 'lowpass' }); noise(.12, .1 * v, 2300, { at: .02 }); for (let i = 0; i < 4; i++) tone(400 + 230 * i, .3, .018 * v, { at: .01 * i, type: 'triangle' }); };
export const key = n => { tone(210 + n * 14, .05, .16, { type: 'square', lp: 900 }); noise(.018, .2, 2300); };
export const keyUp = () => noise(.012, .09, 3300);
export const squeak = v => tone(720 + v * 500, .09, .04, { type: 'triangle', to: 900 + v * 700, a: .02 });
export const tock = (f = 900, v = .15) => { tone(f, .04, v, { type: 'triangle', to: f * .6 }); noise(.01, v, f * 2); };
export const chord = (fs, dur = 1.2, vol = .06, gap = .05) => fs.forEach((f, i) => { tone(f, dur, vol, { at: i * gap, a: .01 }); tone(f * 2, dur * .5, vol * .25, { at: i * gap }); });
