// Domestication: turns a genome into a small, accessible, dependency-free component.
//   exportComponent(genome)        → { name, html, css, js, react }, all strings
//   mount(host, genome, onChange)  → { set(v), tune(genome), destroy() }, the same markup, CSS and functions, running
// The behaviours below are ordinary functions. mount() calls them; the export prints them with toString(). Nothing is written twice.
import { springToLinear } from './spring.js';
import { springOf, sizeOf, nameOf } from './genome.js';

/* ---------- behaviours: these are printed as they stand, so they only use each other and the DOM ---------- */

// Plays an element back from a displaced pose, on the spring in its CSS.
function springFrom(el, pose) {
  const css = getComputedStyle(el);
  el.animate([{ ...pose, offset: 0 }], {
    duration: parseFloat(css.getPropertyValue('--spring-time')) || 1,
    easing: css.getPropertyValue('--spring').trim() || 'ease-out',
  });
}

// A live spring for things a finger can grab: it keeps its speed when the target moves.
function liveSpring(el, draw) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const gene = name => +getComputedStyle(el).getPropertyValue(name);
  let x = 0, v = 0, target = 0, held = false, frame = 0, last = 0;
  function tick(now) {
    const k = held ? 2400 : gene('--stiffness'), c = held ? 98 : gene('--damping');
    let time = Math.min((now - last) / 1000, 0.05);
    last = now;
    for (; time > 0; time -= 1 / 240) {
      v += ((target - x) * k - v * c) / 240;
      x += v / 240;
    }
    const resting = Math.abs(v) < 0.002 && Math.abs(target - x) < 0.0005;
    if (resting) { x = target; v = 0; }
    draw(x, v);
    frame = resting ? 0 : requestAnimationFrame(tick);
  }
  return {
    to(value) {
      target = value;
      if (calm.matches) { x = value; v = 0; draw(x, v); return; }
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
    },
    jump(value) { x = target = value; v = 0; draw(x, v); },
    hold(on) { held = on; },
    stop() { cancelAnimationFrame(frame); },
  };
}

function wireToggle(root, onChange) {
  const input = root.querySelector('input');
  const change = () => onChange?.(input.checked);
  input.addEventListener('change', change);
  return {
    set(on) { input.checked = on; },
    destroy() { input.removeEventListener('change', change); },
  };
}

function wireSlider(root, onChange) {
  const input = root.querySelector('input');
  const spring = liveSpring(root, (x, v) => {
    root.style.setProperty('--at', x.toFixed(4));
    root.style.setProperty('--speed', Math.max(-1, Math.min(1, v / 5)).toFixed(3));
  });
  const slide = () => { spring.to(input.value / 100); onChange?.(input.value / 100); };
  const grab = () => spring.hold(true);
  const drop = () => { spring.hold(false); spring.to(input.value / 100); };
  input.addEventListener('input', slide);
  input.addEventListener('pointerdown', grab);
  for (const type of ['pointerup', 'pointercancel']) input.addEventListener(type, drop);
  spring.jump(input.value / 100);
  return {
    set(share) { input.value = Math.round(share * 100); spring.to(input.value / 100); },
    destroy() {
      spring.stop();
      input.removeEventListener('input', slide);
      input.removeEventListener('pointerdown', grab);
      for (const type of ['pointerup', 'pointercancel']) input.removeEventListener(type, drop);
    },
  };
}

function wireButton(root, onChange) {
  let presses = 0, timer = 0;
  // Enter and scripted clicks never match :active, so squash for them.
  const squash = () => {
    root.dataset.pressed = '';
    clearTimeout(timer);
    timer = setTimeout(() => delete root.dataset.pressed, 90);
  };
  const click = event => { if (!event.detail) squash(); onChange?.(++presses); };
  root.addEventListener('click', click);
  return {
    set(count) { if (count !== presses) { presses = count; squash(); } },
    destroy() { clearTimeout(timer); root.removeEventListener('click', click); },
  };
}

function wireRadio(root, onChange) {
  const inputs = [...root.querySelectorAll('input')];
  const change = () => onChange?.(inputs.findIndex(input => input.checked));
  root.addEventListener('change', change);
  return {
    set(index) { if (inputs[index]) inputs[index].checked = true; },
    destroy() { root.removeEventListener('change', change); },
  };
}

function wireSpinner(root, onChange) {
  const button = root.querySelector('button');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let speed = 0, beats = 0, last = performance.now(), frame = 0, from = null;
  // It loads in lurches: every beat asks for another quarter turn and the spring overdoes it.
  const spring = liveSpring(root, x => root.style.setProperty('--turn', x.toFixed(4)));
  const spin = now => {
    const time = Math.min((now - last) / 1000, 0.05);
    last = now;
    speed *= Math.exp(-time * 0.6);
    if (speed < 0.01) speed = 0;
    beats += time * (1.1 + speed * 9);
    root.style.setProperty('--rush', speed.toFixed(3));
    if (!calm.matches) spring.to((speed > 0.25 ? beats : Math.floor(beats)) / 4);
    frame = requestAnimationFrame(spin);
  };
  const flick = push => { speed = Math.min(1, speed + push); onChange?.(speed); };
  const angle = event => {
    const box = button.getBoundingClientRect();
    return Math.atan2(event.clientY - box.y - box.height / 2, event.clientX - box.x - box.width / 2);
  };
  const down = event => { from = angle(event); button.setPointerCapture(event.pointerId); };
  const move = event => {
    if (from === null) return;
    const to = angle(event), turned = Math.abs(Math.atan2(Math.sin(to - from), Math.cos(to - from)));
    if (turned > 0.2) { from = to; flick(turned * 0.12); }
  };
  const up = () => { from = null; };
  const click = () => flick(0.35);
  const events = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, click };
  for (const type in events) button.addEventListener(type, events[type]);
  frame = requestAnimationFrame(spin);
  return {
    set(value) { speed = value; },
    destroy() {
      cancelAnimationFrame(frame);
      spring.stop();
      for (const type in events) button.removeEventListener(type, events[type]);
    },
  };
}

function wireStepper(root, onChange) {
  const input = root.querySelector('input'), [less, more] = root.querySelectorAll('button');
  const min = +input.min, max = +input.max;
  let value = +input.value;
  const show = next => {
    const step = Math.sign(next - value);
    value = next;
    input.value = next;
    less.setAttribute('aria-disabled', next <= min);
    more.setAttribute('aria-disabled', next >= max);
    if (step) springFrom(input, { transform: `translateY(${step * 60}%) scaleY(1.4)` });
  };
  const by = step => {
    const next = Math.max(min, Math.min(max, value + step));
    springFrom(root, { transform: next === value ? `translateX(${step * 6}px)` : `rotate(${step * 4}deg)` });
    if (next !== value) { show(next); onChange?.(next); }
  };
  const fewer = () => by(-1), extra = () => by(1);
  const typed = () => {
    if (input.value === '') return;
    const next = Math.max(min, Math.min(max, Math.round(+input.value)));
    if (next === value) { input.value = value; return; }
    show(next);
    onChange?.(next);
  };
  const tidy = () => { input.value = value; };
  less.addEventListener('click', fewer);
  more.addEventListener('click', extra);
  input.addEventListener('input', typed);
  input.addEventListener('blur', tidy);
  show(value);
  return {
    set: show,
    destroy() {
      less.removeEventListener('click', fewer);
      more.removeEventListener('click', extra);
      input.removeEventListener('input', typed);
      input.removeEventListener('blur', tidy);
    },
  };
}

function wireInput(root, onChange) {
  const input = root.querySelector('input'), css = getComputedStyle(root);
  const typed = () => {
    const swell = 1 + css.getPropertyValue('--squash') * 0.09;
    springFrom(input, { transform: `scale(${swell}, ${2 - swell})` });
    onChange?.(input.value);
  };
  input.addEventListener('input', typed);
  return {
    set(text) { if (text !== input.value) input.value = text; },
    destroy() { input.removeEventListener('input', typed); },
  };
}

/* ---------- colour: hues come from the genome, lightness is solved so text always has contrast ---------- */

const channel = c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
export function luminance(h, s, l) {
  const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return channel(l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return .2126 * f(0) + .7152 * f(8) + .0722 * f(4);
}
// The hsl() colour of a hue at a wanted relative luminance (0..1).
export function tone(h, s, y) {
  let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; luminance(h, s, mid) < y ? lo = mid : hi = mid; }
  return `hsl(${Math.round(h) % 360} ${Math.round(s * 100)}% ${(lo * 100).toFixed(1)}%)`;
}
// Yellows are allowed to be brighter than blues, as in life.
const vivid = (h, target) => target + (luminance(h, .85, .52) - target) * .5;
export function inksOf(g) {
  const y = Math.max(.24, vivid(g.hue, .32)), y2 = Math.max(.42, vivid(g.hue2, .5)), sun = Math.max(.52, luminance(g.hue2, .95, .6));
  return { body: tone(g.hue, .82, y), accent: tone(g.hue2, .92, y2), ink: tone(g.hue, .6, .012), plate: tone(g.hue2, .95, sun), ground: tone(g.hue2, .92, sun * .85), soil: tone(g.hue, .5, .016), soil2: tone(g.hue, .42, .04) };
}

/* ---------- the eight breeds ---------- */

const REGISTER = `@property --at {
  syntax: "<number>";
  inherits: true;
  initial-value: 0;
}`;
// --at travels 0 → 1 on the spring. Past the end there is a wall, so overshoot (--over) becomes squash.
const FOCUS = 'outline: 3px solid currentColor;\n  outline-offset: 3px;';

const BREEDS = {
  toggle: {
    wire: wireToggle, uses: [], kind: 'sprung', value: 'false',
    html: c => `<label class="${c}">
  <input type="checkbox" role="switch">
  <span>Night</span>
</label>`,
    css: c => `.${c} {
  display: inline-flex;
  align-items: center;
  gap: 0.7em;
  min-height: 44px;
  cursor: pointer;
}
.${c} input {
  --at: 0;
  --over: max(0, var(--at) - 1, -1 * var(--at));
  --rush: max(0, var(--at) * (1 - var(--at)));
  appearance: none;
  flex: none;
  position: relative;
  width: 3.7em;
  height: 2.1em;
  margin: 0;
  border-radius: 2em;
  background: color-mix(in srgb, currentColor 28%, transparent);
  cursor: inherit;
  transition: --at var(--spring-time) var(--spring), background-color 0.2s;
}
.${c} input:checked {
  --at: 1;
  background: var(--body);
}
.${c} input::before {
  content: "";
  position: absolute;
  inset: 0.2em auto auto 0.2em;
  width: 1.7em;
  height: 1.7em;
  border-radius: 50%;
  background: radial-gradient(circle at calc(38% + var(--at) * 24%) 50%, var(--ink) 27%, #fff 30%);
  transform-origin: calc(clamp(0, var(--at), 1) * 100%) 50%;
  transform:
    translateX(calc(clamp(0, var(--at), 1) * 1.6em))
    scale(
      calc(1 + (var(--rush) * 1.6 - var(--over)) * var(--squash)),
      calc(1 + (var(--over) * 0.5 - var(--rush) * 0.8) * var(--squash))
    );
}
.${c} input:focus-visible {
  ${FOCUS}
}`,
  },

  slider: {
    wire: wireSlider, uses: [liveSpring], kind: 'live', value: '0.4',
    html: c => `<label class="${c}">
  <span>Wind</span>
  <span class="track">
    <input type="range" min="0" max="100" value="40">
    <i></i>
  </span>
</label>`,
    css: c => `.${c} {
  --at: 0.4;
  --speed: 0;
  display: block;
  width: 14em;
  max-width: 100%;
}
.${c} .track {
  position: relative;
  display: block;
  height: 44px;
}
.${c} .track::before {
  content: "";
  position: absolute;
  inset: calc(50% - 0.45em) 0;
  border-radius: 1em;
  background: linear-gradient(90deg, var(--body) calc(1em + var(--at) * (100% - 2em)), color-mix(in srgb, currentColor 28%, transparent) 0);
}
.${c} i {
  position: absolute;
  top: calc(50% - 1em);
  left: calc(var(--at) * (100% - 2em));
  box-sizing: border-box;
  width: 2em;
  height: 2em;
  border: 0.3em solid var(--body);
  border-radius: 50%;
  background: radial-gradient(circle at calc(50% + var(--speed) * 28%) 50%, var(--ink) 30%, #fff 34%);
  transform: scale(
    calc(1 + max(var(--speed), -1 * var(--speed)) * var(--squash) * 0.7),
    calc(1 - max(var(--speed), -1 * var(--speed)) * var(--squash) * 0.45)
  );
  pointer-events: none;
}
.${c} input {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  appearance: none;
  cursor: grab;
  touch-action: pan-y;
}
.${c} input:active { cursor: grabbing; }
.${c} input::-webkit-slider-thumb { appearance: none; width: 2em; height: 44px; }
.${c} input::-moz-range-thumb { width: 2em; height: 44px; border: 0; }
.${c} input:focus-visible + i {
  ${FOCUS}
}`,
  },

  checkbox: {
    wire: wireToggle, uses: [], kind: 'sprung', value: 'false', wireName: 'wireCheckbox',
    html: c => `<label class="${c}">
  <input type="checkbox">
  <span>Flowers open</span>
</label>`,
    css: c => `.${c} {
  display: inline-flex;
  align-items: center;
  gap: 0.7em;
  min-height: 44px;
  cursor: pointer;
}
.${c} input {
  --at: 0;
  --rush: calc(var(--at) * (1 - var(--at)) * var(--squash));
  appearance: none;
  flex: none;
  display: grid;
  place-items: center;
  width: 2em;
  height: 2em;
  margin: 0;
  border: 0.22em solid color-mix(in srgb, currentColor 60%, transparent);
  border-radius: 0.6em;
  cursor: inherit;
  transform: scale(calc(1 + var(--rush)), calc(1 - var(--rush)));
  transition: --at var(--spring-time) var(--spring), background-color 0.12s, border-color 0.12s;
}
.${c} input:checked {
  --at: 1;
  border-color: var(--body);
  background: var(--body);
}
.${c} input::before {
  content: "";
  width: 1.15em;
  height: 1em;
  background: var(--ink);
  clip-path: polygon(0 56%, 17% 38%, 38% 60%, 82% 6%, 100% 22%, 40% 97%);
  transform: rotate(calc((1 - var(--at)) * -50deg)) scale(max(0, var(--at)));
}
.${c} input:active { --at: 0.35; }
.${c} input:focus-visible {
  ${FOCUS}
}`,
  },

  button: {
    wire: wireButton, uses: [], kind: 'sprung', value: null,
    html: c => `<button type="button" class="${c}">Throw seed</button>`,
    css: c => `.${c} {
  --at: 0;
  min-height: 48px;
  padding: 0.7em 1.5em 0.8em;
  border: 0;
  border-radius: 1.2em;
  background: var(--body);
  color: var(--ink);
  box-shadow: inset 0 -0.3em color-mix(in srgb, var(--ink) 30%, transparent);
  cursor: pointer;
  touch-action: manipulation;
  transform-origin: 50% 100%;
  transform: scale(
    calc(1 + var(--at) * var(--squash) * 0.22),
    calc(1 - var(--at) * var(--squash) * 0.42)
  );
  transition: --at var(--spring-time) var(--spring);
}
.${c}:active,
.${c}[data-pressed] {
  --at: 1;
  transition: --at 0.07s ease-out;
}
.${c}:focus-visible {
  ${FOCUS}
}`,
  },

  radio: {
    wire: wireRadio, uses: [], kind: 'sprung', value: '0',
    html: c => `<fieldset class="${c}">
  <legend>Weather</legend>
  <label><input type="radio" name="${c}" checked>Clear</label>
  <label><input type="radio" name="${c}">Rain</label>
  <label><input type="radio" name="${c}">Snow</label>
</fieldset>`,
    css: c => `.${c} {
  --at: 0;
  --hop: calc(sin(var(--at) * 180deg) * sin(var(--at) * 180deg) * var(--squash));
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, 4.6em);
  width: max-content;
  margin: 0;
  padding: 0;
  border: 0;
  transition: --at var(--spring-time) var(--spring);
}
.${c}:has(label:nth-of-type(2) :checked) { --at: 1; }
.${c}:has(label:nth-of-type(3) :checked) { --at: 2; }
.${c} legend { padding: 0 0 0.5em; }
.${c} label {
  display: grid;
  justify-items: center;
  gap: 0.35em;
  cursor: pointer;
}
.${c} input {
  appearance: none;
  width: 2em;
  height: 2em;
  margin: 0;
  border: 0.24em solid color-mix(in srgb, currentColor 60%, transparent);
  border-radius: 50%;
  cursor: inherit;
}
/* One dot between them. It hops. */
.${c}::after {
  content: "";
  position: absolute;
  bottom: 2.05em;
  left: 1.8em;
  width: 1em;
  height: 1em;
  border-radius: 50%;
  background: var(--body);
  box-shadow: 0 0 0 0.12em var(--ink);
  pointer-events: none;
  transform:
    translate(calc(clamp(-0.1, var(--at), 2.1) * 4.6em), calc(var(--hop) * -2.2em))
    scale(calc(1 - var(--hop) * 0.3), calc(1 + var(--hop) * 0.5));
}
.${c} input:focus-visible {
  ${FOCUS}
}`,
  },

  spinner: {
    wire: wireSpinner, uses: [liveSpring], kind: 'live', value: null,
    html: c => `<div class="${c}">
  <button type="button" aria-label="Hurry it along"><i></i></button>
  <span role="status">Still loading</span>
</div>`,
    css: c => `.${c} {
  --turn: 0;
  --rush: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.8em;
}
.${c} button {
  width: 4em;
  height: 4em;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  color: inherit;
  cursor: grab;
  touch-action: none;
}
.${c} i {
  position: relative;
  display: block;
  height: 100%;
  border-radius: 50%;
  background: conic-gradient(var(--body) calc(30% + var(--rush) * 55%), color-mix(in srgb, currentColor 22%, transparent) 0);
  mask: radial-gradient(closest-side, #0000 62%, #000 64%);
  transform: rotate(calc(var(--turn) * 360deg)) scale(calc(1 + var(--rush) * var(--squash) * 0.2));
}
.${c} button:focus-visible {
  ${FOCUS}
}
@media (prefers-reduced-motion: reduce) {
  .${c} i { animation: ${c}-breathe 2s ease-in-out infinite alternate; }
  @keyframes ${c}-breathe { to { opacity: 0.4; } }
}`,
  },

  stepper: {
    wire: wireStepper, uses: [springFrom], kind: 'sprung', value: '3',
    html: c => `<div class="${c}" role="group" aria-label="Butterflies">
  <button type="button" aria-label="Fewer butterflies">&minus;</button>
  <input type="number" min="0" max="9" value="3" aria-label="Butterflies">
  <button type="button" aria-label="More butterflies">+</button>
</div>`,
    css: c => `.${c} {
  display: inline-flex;
  align-items: center;
  padding: 0.3em;
  overflow: hidden;
  border-radius: 3em;
  background: var(--body);
  color: var(--ink);
}
.${c} button {
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: #fff;
  color: var(--ink);
  font-size: 1.5em;
  line-height: 1;
  cursor: pointer;
  touch-action: manipulation;
  transition: transform var(--spring-time) var(--spring), background-color 0.2s;
}
.${c} button:active {
  transform: scale(calc(1 - var(--squash) * 0.3));
  transition-duration: 0.06s;
}
.${c} button[aria-disabled="true"] {
  background: color-mix(in srgb, #fff 45%, transparent);
  cursor: default;
}
.${c} input {
  width: 2.4em;
  height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font-size: 1.5em;
  line-height: 1;
  text-align: center;
  font-variant-numeric: tabular-nums;
  appearance: textfield;
}
.${c} input::-webkit-inner-spin-button { appearance: none; margin: 0; }
.${c} :focus-visible {
  outline: 3px solid var(--ink);
  outline-offset: -3px;
  border-radius: 2em;
}`,
  },

  input: {
    wire: wireInput, uses: [springFrom], kind: 'sprung', value: "''",
    html: c => `<label class="${c}">
  <input type="text" placeholder=" " maxlength="10" autocomplete="off" spellcheck="false">
  <span>Word for the grass</span>
</label>`,
    css: c => `.${c} {
  --at: 0;
  position: relative;
  display: block;
  width: 14em;
  max-width: 100%;
  transition: --at var(--spring-time) var(--spring);
}
.${c}:has(input:focus, input:not(:placeholder-shown)) { --at: 1; }
.${c} input {
  box-sizing: border-box;
  width: 100%;
  height: 3.6em;
  padding: 1.3em 1em 0.3em;
  border: 0.22em solid var(--body);
  border-radius: 1.1em;
  background: #fff;
  color: var(--ink);
  caret-color: var(--body);
}
.${c} span {
  position: absolute;
  top: 1.1em;
  left: 1.25em;
  color: var(--ink);
  pointer-events: none;
  transform-origin: 0 0;
  transform: translateY(calc(var(--at) * -0.6em)) scale(calc(1 - var(--at) * 0.25));
}
.${c} input:focus-visible {
  ${FOCUS}
}`,
  },
};

/* ---------- printing ---------- */

const n = (x, d = 2) => String(+x.toFixed(d));
export const classOf = g => nameOf(g).common.replace(/\s+/g, '-');
const pascal = s => s.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join('');

function cssOf(g, cls = classOf(g)) {
  const b = BREEDS[g.control], { k, c, m } = springOf(g), { easing, duration } = springToLinear(k, c, m), ink = inksOf(g);
  const curve = easing.replace(/\d+\.\d{3,}/g, x => n(+x, 3));
  const vars = [['body', ink.body], ['ink', ink.ink], ['squash', n(g.squash)]];
  if (b.kind === 'live') vars.push(['stiffness', n(k, 0)], ['damping', n(c, 1)]);
  else vars.push(['spring-time', duration + 'ms'], ['spring', curve]);
  const root = `.${cls} {\n${vars.map(([p, v]) => `  --${p}: ${v};`).join('\n')}\n  font: inherit;\n  font-size: ${n(1.08 + (sizeOf(g) - .72) * .5)}rem;\n  font-weight: 600;\n  line-height: 1.2;\n  -webkit-tap-highlight-color: transparent;\n}${g.control === 'button' ? '' : `\n.${cls} :where(input, button) { font: inherit; }`}`;
  const calm = b.kind === 'live' ? '' : `\n@media (prefers-reduced-motion: reduce) {\n  .${cls} { --spring-time: 1ms; }\n}`;
  const body = b.css(cls);
  return `${root}\n${body}${calm}\n${b.kind !== 'live' && body.includes('--at') ? REGISTER + '\n' : ''}`;
}

// The checkbox shares the toggle's behaviour. Printed code should not call a checkbox a toggle.
const source = b => b.uses.map(String).concat(b.wireName ? String(b.wire).replace(b.wire.name, b.wireName) : String(b.wire)).join('\n\n');
const wireName = b => b.wireName || b.wire.name;

const VOID = /<(input)([^>]*?)>/g;
const JSX_NAMES = { class: 'className', maxlength: 'maxLength', autocomplete: 'autoComplete', spellcheck: 'spellCheck', value: 'defaultValue', checked: 'defaultChecked' };
const toJsx = html => html.replace(VOID, '<$1$2 />').replace(/<[a-z][^>]*>/g, tag => tag.replace(/ ([a-z]+)(?==|(?= ?\/?>)| )/g, (all, a) => ' ' + (JSX_NAMES[a] || a)));

function reactOf(g, cls) {
  const b = BREEDS[g.control], name = pascal(cls), valued = b.value !== null;
  let jsx = toJsx(b.html(cls)).replace(/^(<[a-z]+)/, '$1 ref={root}');
  if (g.control === 'radio') jsx = jsx.replaceAll(`name="${cls}"`, 'name={name}');
  return `import { useEffect, ${g.control === 'radio' ? 'useId, ' : ''}useRef } from 'react';
import './${cls}.css';

export function ${name}({ ${valued ? `value = ${b.value}, ` : ''}onChange }) {
  const root = useRef(null), ${valued ? 'pet = useRef(null), ' : ''}latest = useRef(onChange);${g.control === 'radio' ? '\n  const name = useId();' : ''}
  useEffect(() => { latest.current = onChange; });
  useEffect(() => {
    const ${valued ? 'wired' : 'pet'} = ${wireName(b)}(root.current, v => latest.current?.(v));
    ${valued ? 'pet.current = wired;\n    ' : ''}return () => ${valued ? 'wired' : 'pet'}.destroy();
  }, []);${valued ? '\n  useEffect(() => { pet.current.set(value); }, [value]);' : ''}
  return (
${jsx.replace(/^/gm, '    ')}
  );
}

${source(b)}
`;
}

export function exportComponent(g) {
  const cls = classOf(g), b = BREEDS[g.control];
  return {
    name: cls, html: b.html(cls) + '\n', css: cssOf(g, cls), react: reactOf(g, cls),
    js: `${source(b)}\n\nfor (const el of document.querySelectorAll('.${cls}')) {\n  ${wireName(b)}(el, value => console.log(value));\n}\n`,
  };
}

export function mount(host, genome, onChange) {
  const b = BREEDS[genome.control], style = document.createElement('style'), box = document.createElement('div');
  let cls = classOf(genome);
  style.textContent = cssOf(genome, cls); box.innerHTML = b.html(cls); box.style.display = 'contents'; host.replaceChildren(style, box);
  const root = box.firstElementChild, pet = b.wire(root, onChange);
  return {
    root, set: pet.set,
    // Retune in place: new stylesheet, same element, so focus and value survive.
    tune(g) { const next = classOf(g); if (next !== cls) { root.classList.replace(cls, next); cls = next; } style.textContent = cssOf(g, cls); },
    destroy() { pet.destroy(); host.replaceChildren(); },
  };
}
