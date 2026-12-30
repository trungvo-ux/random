// The end of the map. Colour drains out of the world and a line is drawn across the middle of the screen: lean on it and it bends, turn away and it twangs.
import { spring, clamp, el, buzz, isStill } from './spring.js';
const N = 64;
export function createEdge(root, { onTouch = () => {} } = {}) {
  const box = el('div', 'edge', `<canvas aria-hidden="true"></canvas><p role="status" aria-live="assertive"></p>`), c = box.firstElementChild, g = c.getContext('2d'), label = box.lastElementChild; root.append(box);
  const draw = spring(0, { k: 150, c: 19 }), pull = spring(0, { k: 190, c: 20 }), y = new Float32Array(N), v = new Float32Array(N); let W = 0, H = 0, dpr = 1, on = false, leaning = false;
  const text = '<b>End of the map</b><span>The jungle goes on. You can’t. Turn back.</span>';
  function size() { W = innerWidth; dpr = Math.min(devicePixelRatio || 1, 2.5); H = 220; c.width = W * dpr; c.height = H * dpr; }
  addEventListener('resize', () => { W = 0; });
  /** near: 0..1 how close the end is. lean: 0..1 how hard the player is walking into it. facing: heading outwards. */
  function update(dt, near, lean, facing) {
    const want = near > .28 && (facing || near > .82); if (want !== on) { on = want; box.classList.toggle('on', on); label.innerHTML = on ? text : label.innerHTML; if (on) { buzz(14); onTouch('near'); } }
    draw.to = on ? 1 : 0; const open = clamp(draw.step(dt), 0, 1.04); pull.to = on ? lean : 0; const p = pull.step(dt);
    if (lean > .5 && !leaning && on) { leaning = true; buzz([22, 30, 12]); onTouch('hit'); } else if (lean < .15 && leaning) { leaning = false; if (!isStill()) for (let i = 1; i < N - 1; i++) v[i] += Math.sin(i / (N - 1) * Math.PI) * 9 + Math.sin(i / (N - 1) * Math.PI * 3) * 5; onTouch('let'); }
    if (open < .004 && !on) { if (box.style.visibility !== 'hidden') box.style.visibility = 'hidden'; return; } if (box.style.visibility !== 'visible') box.style.visibility = 'visible'; if (!W) size();
    // a string: it settles on the shape the lean gives it, and rings when let go
    const h = Math.min(dt, .033) / 4; for (let k = 0; k < 4; k++) { for (let i = 1; i < N - 1; i++) v[i] += ((y[i - 1] + y[i + 1] - 2 * y[i]) * 2600 - y[i] * 90 - v[i] * 6) * h; for (let i = 1; i < N - 1; i++) y[i] = clamp(y[i] + v[i] * h, -1.5, 1.5); }
    const u = dpr, w = c.width, mid = c.height * .34, reach = w / 2 * open, belly = i => { const s = Math.abs(i / (N - 1) * 2 - 1); return (1 - s * s) ** 1.6 * p * 46 + y[i] * 9; };
    label.style.transform = `translate(-50%, ${(belly(N >> 1)).toFixed(1)}px)`; g.clearRect(0, 0, w, c.height); g.lineCap = 'butt'; g.lineJoin = 'round';
    const line = () => { g.beginPath(); let pen = false; for (let i = 0; i < N; i++) { const x = i / (N - 1) * w; if (Math.abs(x - w / 2) > reach + w / N) { pen = false; continue; } const X = clamp(x, w / 2 - reach, w / 2 + reach), Y = mid + belly(i) * u; pen ? g.lineTo(X, Y) : g.moveTo(X, Y); pen = true; } g.stroke(); };
    g.strokeStyle = 'rgba(8,8,8,.55)'; g.lineWidth = 9 * u; line(); g.strokeStyle = '#f4475a'; g.lineWidth = (4.5 - p * 1.6) * u; line(); }
  return { update, get on() { return on; } };
}
