// Puts parsed words into a world. Shared by the page and the tests.
import { parse } from './parse.js';
import { ambient } from './words.js';
let group = 1;
export function furnish(W) {
  const setup = w => { const f = w.spec.fall; if (f) { w.s.pep = f.pep; w.s.pace = f.pace; w.pitch = f.pitch; } return w; };
  W.make = (key, x, y, o = {}) => { const spec = parse([...(o.adj || []), key].join(' '))[0]; spec.born = true; const w = setup(W.add(spec, x, y, { vx: 0, vy: o.vy || 0 })); W.fresh?.(w); return w; };
  const roomiest = w => { const half = Math.min(W.w / 2, w.wid / 2 + 6); let best = W.w / 2, score = 1e9; for (let i = 0; i <= 12; i++) { const x = half + (W.w - 2 * half) * i / 12; let top = W.h; for (const o of W.words) if (o !== w && !o.p.ghost && o.p.grav > 0 && !o.p.lift && o.bb.x1 > x - half && o.bb.x0 < x + half) top = Math.min(top, o.bb.y0); const s = (W.h - top) + Math.abs(x - W.w / 2) * .22; if (s < score) { score = s; best = x; } } return best; };
  // Drop a whole typed line in. Returns the words made.
  W.say = (text, x = W.w / 2, y = W.h * .22) => {
    const specs = parse(text), out = []; let prev = null, g = 0;
    const n = specs.length;
    specs.forEach((s, i) => { if (s.count > 1) { if (!s.copy) g = group++; s.group = g; }
      let px = n === 1 ? x : W.w * (i + .5) / n, py = y - (i % 2) * 30; const link = s.link; if (link === 'on' && prev) { px = prev.x; py = y + 60; }
      const w = setup(W.add(s, px, py, { vy: 60 })); if (link === 'on' && prev) { for (const b of prev.bodies) b.y -= w.hgt + 20; for (const b of w.bodies) b.vx = 0; } if (link === 'under' && prev) for (const b of w.bodies) { b.x = prev.x; b.y = prev.y - w.hgt - 20; }
      const half = w.wid / 2, cx = Math.min(W.w - half - 4, Math.max(half + 4, w.x)), dx = W.w < w.wid ? W.w / 2 - w.x : cx - w.x; if (w.key !== 'broom') for (const b of w.bodies) b.x += dx; W.refresh(w);
      if (n === 1 && w.p.grav > 0) { const to = roomiest(w); for (const b of w.bodies) b.vx += Math.max(-900, Math.min(900, (to - w.x) * 1.7)); }
      if (link === 'tie' && prev) { const a = W.closest(prev, w.letters[0]), b = W.closest(w, a); W.tie(a, b, { len: Math.max(90, W.baseEm * .9), draw: 'rope', comp: 2e-8 }); }
      out.push(w); prev = w; });
    return out;
  };
  W.tick = () => { ambient(W); W.step(); };
  return W;
}
