// Turns raw pointer and key input into the few things a person can do to a bar.
// Reports to: { press, release, tap, hold, drag(dxAlong, first), drop, stroke(u), shove(dir), air, post(dx), postEnd, near }
export function makeHands(el, { hit, onPost, slidey, playing, to }) {
  const p = { x: -999, y: -999, on: false, down: false };
  let mode = null, x0 = 0, y0 = 0, u0 = 0, moved = 0, run = 0, fast = 0, lastT = 0, lx = 0, ly = 0, lu = 0, timer = 0, held = false, tip = false, hov = { run: 0, t: 0, rest: 0 }, id = null;
  const pos = e => { p.x = e.clientX; p.y = e.clientY; p.on = true; };
  const begin = e => {
    if (e.target.closest('button') || id !== null) return;
    id = e.pointerId; pos(e); to.wake(); x0 = lx = p.x; y0 = ly = p.y; moved = run = fast = 0; lastT = e.timeStamp; held = false;
    try { el.setPointerCapture(id); } catch {}
    if (playing()) { mode = 'game'; to.kick(); return; }
    if (onPost(p.x, p.y)) { mode = 'post'; p.on = false; to.post(0, 0, true); return; }
    const h = hit(p.x, p.y); u0 = lu = h.u;
    if (h.d > 64) { mode = 'air'; to.air(p.x, p.y); return; }
    mode = 'bar'; tip = h.tip; p.down = true; to.press(h.u);
    if (slidey()) { mode = 'slide'; to.slide(h.u); return; }
    timer = setTimeout(() => { if (mode === 'bar' && moved < 14) { held = true; to.hold(h.u); } }, 520);
  };
  const move = e => {
    if (id !== null && e.pointerId !== id) return;
    const px = p.x, py = p.y; pos(e); const dt = Math.max(1, e.timeStamp - lastT); lastT = e.timeStamp;
    if (mode === 'post') { p.on = false; to.post(p.x - x0, p.y - y0); return; }
    const h = hit(p.x, p.y);
    if (mode === 'slide') { to.slide(h.u); return; }
    if (mode === 'bar') {
      const d = Math.hypot(p.x - lx, p.y - ly); moved = Math.max(moved, Math.hypot(p.x - x0, p.y - y0)); run += d; fast = fast * 0.8 + (d / dt) * 0.2 * 1000; lx = p.x; ly = p.y;
      if (moved > 14 && tip) to.drag(p.x - x0, p.y - y0);
      else if (moved > 14 && fast > 1100 && run > 60) { to.shove(Math.sign(p.x - x0)); run = -400; }
      else if (moved > 14 && run > 90) { to.stroke(h.u); run = -260; }
      return;
    }
    if (!mode && e.pointerType === 'mouse') { // stroking works without pressing too
      const d = Math.hypot(p.x - px, p.y - py), v = (d / dt) * 1000;
      if (h.d < 90 && e.timeStamp - hov.rest > 1500) { to.near(); hov.rest = e.timeStamp; }
      if (h.d < 30 && h.on && v < 900) { hov.run += d; if (hov.run > 230 && e.timeStamp - hov.t > 4200) { hov.t = e.timeStamp; hov.run = 0; to.stroke(h.u); } } else if (h.d > 44 || v > 1300) hov.run = 0;
    }
  };
  const end = e => {
    if (e.pointerId !== id) return; id = null; clearTimeout(timer);
    const m = mode; mode = null; p.down = false; if (e.pointerType !== 'mouse') p.on = false;
    if (m === 'post') { to.postEnd(); return; }
    if (m === 'bar') { to.release(); if (moved <= 14 && !held) to.tap(u0); else if (tip && moved > 14) to.drop(); }
    if (m === 'slide') to.release();
  };
  el.addEventListener('pointerdown', begin); el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('pointerleave', () => { if (!mode) p.on = false; }); el.addEventListener('contextmenu', e => e.preventDefault());
  // Let go of everything, wherever the hand was: the tab went away or the bar did.
  return { pointer: p, cancel() { clearTimeout(timer); const m = mode; mode = null; id = null; p.down = p.on = false; if (m === 'post') to.postEnd(); if (m === 'bar' || m === 'slide') to.release(); if (m === 'bar' && tip && moved > 14) to.drop(); } };
}
