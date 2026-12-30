// Eight places for finished clicks, playable from the keyboard, plus sixteen steps to put them in order.
import { sane, derive, blend, MATERIALS, clamp } from './materials.js'; import { full, title } from './catalogue.js'; import { zoomFor } from './render.js';
export const KEYS = 'asdfghjk', MAX = 8;
const beat = s => [...s.replace(/ /g, '')].map(c => c === 'x' ? 2 : c === '-' ? 1 : 0);
const FIRST = () => [
  { q: { a: 'rubber', mould: 'button', size: 1.25, tall: 1.2, F: 1.3 }, steps: beat('x... ..x. x... ....') },
  { q: { a: 'toast', mould: 'rocker', F: 1.8 }, steps: beat('.... x... .... x..-') },
  { q: { a: 'glass', mould: 'keycap', size: .8 }, steps: beat('-.-. -.x. -.-. x.-.') },
  { q: { a: 'walnut', mould: 'latch' }, steps: beat('.... .... ...x ....') },
  { q: { a: 'lake', mould: 'button', tall: .8 }, steps: beat('.... .... .... ..x.') },
  { q: { a: 'moon', mould: 'keycap', size: 1.2 }, steps: beat('x... .... ..-. ....') },
];
export const tidy = list => (Array.isArray(list) ? list : []).slice(0, MAX).filter(p => p && p.q).map(p => ({ q: sane(p.q), steps: Array.from({ length: 16 }, (_, i) => clamp(Math.round(+p.steps?.[i] || 0), 0, 2)) }));

export class Shelf {
  constructor(dom, sound, on, saved) {
    this.dom = dom; this.sound = sound; this.on = on; this.pads = Array.isArray(saved?.pads) ? tidy(saved.pads) : tidy(FIRST()); this.sel = 0; this.bpm = clamp(Math.round(+saved?.bpm || 104), 50, 200); this.playing = false; this.held = new Map(); this.dirty = new Set();
    dom.bpm.value = this.bpm; dom.bpm.addEventListener('change', () => { this.bpm = clamp(Math.round(+dom.bpm.value || 104), 50, 200); dom.bpm.value = this.bpm; on.save(); });
    dom.play.addEventListener('click', () => this.toggle()); dom.bench.addEventListener('click', () => { const p = this.pads[this.sel]; p && on.bench(p.q); });
    dom.bin.addEventListener('click', () => { if (!this.pads[this.sel]) return; this.pads.splice(this.sel, 1); this.sel = Math.max(0, Math.min(this.sel, this.pads.length - 1)); this.build(); on.save(); dom.pads.querySelector('[aria-pressed="true"]')?.focus({ focusVisible: false }); });
    this.stepEls = Array.from({ length: 16 }, (_, i) => { const b = dom.steps.appendChild(document.createElement('button')); b.innerHTML = '<i></i>'; b.addEventListener('click', () => { const p = this.pads[this.sel]; if (!p) return; p.steps[i] = [2, 0, 1][p.steps[i]]; this.sound.wake(); if (p.steps[i] && !this.playing) this.tap(this.sel, p.steps[i]); this.marks(); on.save(); }); return b; });
    this.build();
  }
  get full() { return this.pads.length >= MAX; }
  add(q) { if (this.full) return false; this.pads.push({ q: sane(q), steps: Array(16).fill(0) }); this.sel = this.pads.length - 1; this.build(); this.on.save(); return true; }
  build() {
    const host = this.dom.pads; host.innerHTML = ''; this.els = this.pads.map((p, i) => {
      const b = document.createElement('button'), c = b.appendChild(document.createElement('canvas')), k = b.appendChild(document.createElement('kbd')); c.width = 300; c.height = 220; k.textContent = KEYS[i].toUpperCase(); b.setAttribute('aria-label', full(p.q, derive(p.q).grams) + ' Key ' + KEYS[i].toUpperCase());
      b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch {} this.down(i, 'p' + e.pointerId); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, e => this.up('p' + e.pointerId));
      b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); this.down(i, e.key); } }); b.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.up(e.key); } });
      host.append(b); this.on.thumb(c, p.q, { zoom: zoomFor(p.q) * 1.06, pos: p.q.mould === 'latch' ? 1 : p.q.mould === 'slider' ? (p.q.n - 1) / 2 : 0 }); return b; });
    for (let i = this.pads.length; i < MAX; i++) { const g = host.appendChild(document.createElement('div')); g.className = 'gap'; } this.marks();
  }
  marks() {
    const p = this.pads[this.sel]; this.els.forEach((b, i) => b.setAttribute('aria-pressed', i === this.sel));
    this.dom.sel.textContent = p ? full(p.q, derive(p.q).grams) : 'Nothing on the shelf. Go and make something.'; this.dom.bench.disabled = this.dom.bin.disabled = !p;
    this.stepEls.forEach((b, i) => { const v = p?.steps[i] || 0; b.style.setProperty('--v', v); b.setAttribute('aria-label', `Step ${i + 1}, ${['off', 'soft', 'hard'][v]}`); b.firstChild.innerHTML = this.pads.map((o, j) => o.steps[i] && j !== this.sel ? `<b style="background:${MATERIALS[o.q.a].tint}"></b>` : '').join(''); });
    this.on.count?.();
  }
  down(i, id) { const p = this.pads[i]; if (!p) return; this.sound.wake(); if (this.sel !== i) { this.sel = i; this.marks(); } this.held.set(id, i); this.els[i].classList.add('down'); const s = this.sound; if (s.ctx) s.play(s.take(p.q, 2).down); }
  up(id) { const i = this.held.get(id); if (i === undefined) return; this.held.delete(id); const p = this.pads[i]; this.els[i]?.classList.remove('down'); const s = this.sound; if (p && s.ctx) s.play(s.take(p.q, 2).up); }
  tap(i, hard) { const s = this.sound, p = this.pads[i]; if (!s.ctx) return; const t = s.take(p.q, hard), n = s.ctx.currentTime; s.play(t.down, n); s.play(t.up, n + .09); this.blink(i); }
  blink(i) { const b = this.els[i]; if (!b) return; b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 80); }
  toggle(on = !this.playing) {
    if (on === this.playing) return; this.sound.wake(); if (on && !this.sound.ctx) return; this.playing = on; this.dom.play.textContent = on ? 'Stop' : 'Play'; this.dom.play.setAttribute('aria-pressed', on); clearInterval(this.timer); this.stepEls.forEach(b => b.classList.remove('now')); if (!on) return;
    for (const p of this.pads) for (const h of new Set(p.steps)) if (h) this.sound.take(p.q, h);
    this.next = this.sound.ctx.currentTime + .06; this.at = 0; this.timer = setInterval(() => this.pump(), 25); this.pump();
  }
  pump() {
    const s = this.sound, now = s.ctx.currentTime; if (this.next < now - .3) this.next = now + .03;
    while (this.next < now + .13) {
      const i = this.at, t = this.next, len = 15 / this.bpm;
      this.pads.forEach((p, j) => { const h = p.steps[i]; if (!h) return; const k = s.take(p.q, h); s.play(k.down, t, .8); s.play(k.up, t + Math.min(.1, len * .6), .55); setTimeout(() => this.playing && this.blink(j), (t - now) * 1000); });
      setTimeout(() => { if (this.playing) this.stepEls.forEach((b, j) => b.classList.toggle('now', j === i)); }, (t - now) * 1000); this.next += len; this.at = (i + 1) % 16;
    }
  }
  json() { return { pads: this.pads, bpm: this.bpm }; }
}
export { title, blend };
