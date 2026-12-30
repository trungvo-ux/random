// The cascade: an ordered list of declarations on .ball. The last one for a property wins, unless an earlier one
// said !important. Most effects wear off; the line stays in the source, struck through, like everything you regret.
export const PROPS = {
  'border-radius': { ttl: 14 }, transform: { ttl: 8 }, opacity: { ttl: 8 }, float: { ttl: 7 }, 'z-index': { ttl: 7 },
  position: { ttl: 0, once: true }, overflow: { ttl: 9 }, display: { ttl: 0 }, margin: { ttl: 10 }, filter: { ttl: 7 }, 'mix-blend-mode': { ttl: 9 },
  rotate: { ttl: 5 }, transition: { ttl: 6 }, cursor: { ttl: 0 }, background: { ttl: 0 },
};
export const LOCK = 15;

export class Cascade {
  constructor() { this.list = []; this.n = 0; this.rev = 0; }
  live(prop) { return this.list.find(d => d.prop === prop && d.state === 'live'); }
  value(prop) { return this.live(prop)?.value; }
  is(prop, value) { return this.value(prop) === value; }
  get locks() { return this.list.filter(d => d.important && d.state === 'live').length; }
  /** Add a declaration. Returns it; its state says whether it won. */
  apply(prop, value, { ttl = PROPS[prop]?.ttl ?? 0 } = {}) {
    this.rev++; const now = this.live(prop);
    if (now?.value === value) { if (!now.important) now.left = ttl; now.hits++; return now; }
    const d = { id: ++this.n, prop, value, ttl, left: ttl, state: 'live', important: false, hits: 1 };
    if (now?.important) d.state = 'overridden'; else if (now) now.state = 'overridden';
    this.list.push(d); if (this.list.length > 60) { const i = this.list.findIndex(x => x.state !== 'live'); if (i >= 0) this.list.splice(i, 1); }
    return d;
  }
  /** !important sticks to the newest live declaration that is not already shouting. */
  lock() { const d = [...this.list].reverse().find(d => d.state === 'live' && !d.important && !['position', 'display', 'cursor'].includes(d.prop)); if (d) { d.important = true; d.ttl = d.left = LOCK; this.rev++; } return d; }
  end(prop) { const d = this.live(prop); if (d) { d.state = 'worn'; this.rev++; } return d; }
  tick(dt) { let out = null; for (const d of this.list) if (d.state === 'live' && d.ttl) { d.left -= dt; if (d.left <= 0) { d.state = 'worn'; this.rev++; (out ||= []).push(d); } } return out; }
  /** What a browser would keep: the winning value of each property, whether or not its effect has worn off. */
  winners() {
    const m = new Map(); for (const d of this.list) { const o = m.get(d.prop); if (o?.important && !d.important) continue; m.delete(d.prop); m.set(d.prop, d); } return [...m.values()];
  }
  sheet(head = '') { return `${head ? `/* ${head} */\n` : ''}.ball {\n${this.winners().map(d => `  ${d.prop}: ${d.value}${d.important ? ' !important' : ''};`).join('\n')}\n}`; }
}

/** One dry line about the stylesheet. Most specific remark first. */
export function review(c, stats = {}) {
  const w = new Map(c.winners().map(d => [d.prop, d])), v = p => w.get(p)?.value, bangs = [...w.values()].filter(d => d.important).length, dead = c.list.length - w.size;
  const say = [
    [stats.centered, 'Centered a div. Approved without comments, which has never happened before.'],
    [stats.tilt, 'The author moved the whole table instead of fixing the layout.'],
    [stats.time < 6, 'Very small change. I like small changes. Not this one.'],
    [bangs > 1, `${bangs} uses of !important. At some point everything is.`],
    [bangs === 1, 'One !important. We both know there will be more.'],
    [v('opacity') && v('z-index'), 'z-index: 9999 on something nobody can see. Bold.'],
    [v('float') && v('margin'), 'float and margin: 0 auto in one rule. Please pick a decade.'],
    [v('float') && v('position'), 'Floated, then fixed. The float does nothing now. It did nothing before, too.'],
    [stats.flex, 'display: flex, then display: none. The whole project in two lines.'],
    [v('border-radius') === '0' && v('rotate'), 'A rotated square. Design calls it a diamond. Design wants it to be a circle.'],
    [v('transition'), 'transition: all. All. Even the parts that were fine.'],
    [v('z-index'), 'z-index: 9999. The next person will write 10000.'],
    [v('position'), 'position: fixed. Nothing here has been fixed.'],
    [v('transform'), 'It was asked to be a bit bigger. This is a bit bigger.'],
    [v('opacity'), 'opacity: .15 is not a way to delete something.'],
    [v('overflow'), 'overflow: hidden. The bug is still there. You just cannot see it.'],
    [v('margin'), 'margin: 0 auto. A classic. Did not help, but a classic.'],
    [v('border-radius') === '0', 'Square ball. Technically meets the brief.'],
    [dead > 8, `${dead} dead declarations. Leaving them in case they are load-bearing.`],
    [v('background'), 'You changed a color. Marketing has been told.'],
  ];
  return say.find(([ok]) => ok)?.[1] ?? 'Looks fine. Nothing works, but it looks fine.';
}

// Score is a specificity: (inline, ids, classes, elements). Browsers used to keep each in one byte, so 256 classes really did add up to an id.
export const EL = 1, CLASS = 256, ID = 65536, INLINE = 16777216;
export const tuple = n => [Math.floor(n / INLINE), Math.floor(n / ID) % 256, Math.floor(n / CLASS) % 256, Math.floor(n) % 256];
export const spec = n => `(${tuple(n).join(',')})`;
