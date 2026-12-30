// What a piece of knitting is, as pure data. Row 0 is the cast-on edge at the bottom, the last row is the cast-off at the top.
// One yarn runs through every stitch, turning at each edge, so the whole fabric is a line: `live` says how much of that line is knitted.
// Knitting adds to the end of the line, unravelling takes from it, and that is the only order loops can ever free up in.
export const GONE = 0, LOOP = 1, RUNG = 2, EATEN = 3, DARN = 4;

export class Fabric {
  constructor(rows, cols, live = rows * cols) {
    this.rows = rows; this.cols = cols; this.size = rows * cols; this.live = live;
    this.damage = new Uint8Array(this.size); // LOOP cells hold 0 here
  }
  /** The top row was knitted left to right, so the loose end is always at the top right corner. */
  leftToRight(r) { return (this.rows - 1 - r) % 2 === 0; }
  at(n) { const r = Math.floor(n / this.cols), k = n % this.cols; return [r, this.leftToRight(r) ? k : this.cols - 1 - k]; }
  indexOf(r, c) { return r * this.cols + (this.leftToRight(r) ? c : this.cols - 1 - c); }
  inside(r, c) { return r >= 0 && c >= 0 && r < this.rows && c < this.cols; }
  kind(r, c) {
    if (!this.inside(r, c) || this.indexOf(r, c) >= this.live) return GONE;
    return this.damage[r * this.cols + c] || LOOP;
  }
  /** A loop is open when nothing above passes through it. Cast-off stitches (top row) are locked. */
  isOpen(r, c) {
    if (this.kind(r, c) !== LOOP || r === this.rows - 1) return false;
    const up = this.kind(r + 1, c); return up !== LOOP && up !== DARN;
  }
  /** Free the newest stitch. Rungs are already straight yarn and eaten ones give none back. */
  pop() {
    if (!this.live) return null;
    const [r, c] = this.at(--this.live), i = r * this.cols + c, kind = this.damage[i] || LOOP;
    this.damage[i] = 0; return { r, c, kind };
  }
  /** Knit the next stitch in line. */
  push() {
    if (this.live >= this.size) return null;
    const [r, c] = this.at(this.live++); this.damage[r * this.cols + c] = 0; return { r, c };
  }
  /** A moth: removes a ragged disc of stitches. Never the cast-on or cast-off rows. Returns the cells eaten. */
  eat(r, c, radius) {
    const out = [], q = Math.ceil(radius);
    for (let y = -q; y <= q; y++) for (let x = -q; x <= q; x++) {
      const R = r + y, C = c + x, k = this.kind(R, C);
      if (x * x + y * y > radius * radius + .3 || R < 1 || R > this.rows - 2 || k === GONE || k === EATEN) continue;
      this.damage[R * this.cols + C] = EATEN; out.push([R, C]);
    }
    return out;
  }
  /** The loop a ladder would drop next in this column, below row `from`: the first loop with no loop through it. -1 when it cannot run. */
  nextDrop(c, from) {
    for (let r = Math.min(from, this.rows - 2); r >= 1; r--) {
      const k = this.kind(r, c);
      if (k === LOOP) return this.isOpen(r, c) ? r : -1;
      if (k === DARN) return -1;
    }
    return -1; // the cast-on row holds
  }
  drop(r, c) { if (!this.isOpen(r, c) || r < 1) return false; this.damage[r * this.cols + c] = RUNG; return true; }
  /** Everything touching a damaged cell, in mending order: ladders are hooked back up from the bottom, then the hole is darned upwards. */
  mendPlan(r, c) {
    const bad = (a, b) => { const k = this.kind(a, b); return k === RUNG || k === EATEN; };
    if (!bad(r, c)) return [];
    const seen = new Set([r * this.cols + c]), todo = [[r, c]], cells = [];
    while (todo.length) {
      const [a, b] = todo.pop(); cells.push([a, b]);
      for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
        const i = (a + y) * this.cols + b + x;
        if (bad(a + y, b + x) && !seen.has(i)) { seen.add(i); todo.push([a + y, b + x]); }
      }
    }
    const plan = cells.map(([a, b]) => ({ r: a, c: b, to: this.kind(a, b) === RUNG ? LOOP : DARN }));
    const rungs = plan.filter(p => p.to === LOOP).sort((p, q) => p.c - q.c || p.r - q.r);
    const holes = plan.filter(p => p.to === DARN).sort((p, q) => p.r - q.r || (p.r % 2 ? q.c - p.c : p.c - q.c));
    return [...rungs, ...holes];
  }
  mend({ r, c, to }) { this.damage[r * this.cols + c] = to === LOOP ? 0 : to; }
  firstDamage() { for (let i = 0; i < this.size; i++) { const k = this.damage[i]; if (k === RUNG || k === EATEN) { const r = Math.floor(i / this.cols), c = i % this.cols; if (this.kind(r, c) === k) return [r, c]; } } return null; }
}
