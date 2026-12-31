// One spring, used for everything that moves in the interface. `still()` turns them all into plain values.
let calm = false; export const setStill = b => { calm = !!b; }, isStill = () => calm;
export function spring(value = 0, { k = 260, c = 22 } = {}) { return { v: value, to: value, s: 0, k, c, kick(n) { if (!calm) this.s += n; }, set(v) { this.v = this.to = v; this.s = 0; }, step(dt) { if (calm) { this.v += (this.to - this.v) * Math.min(1, dt * 14); this.s = 0; return this.v; } for (let left = Math.min(dt, .064); left > 0; left -= .008) { const h = Math.min(.008, left); this.s += ((this.to - this.v) * this.k - this.s * this.c) * h; this.v += this.s * h; } return this.v; } }; }
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
export const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
export const buzz = ms => { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(ms); } catch {} };
export const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[c]);
