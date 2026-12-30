// The field guide: everything that is not meadow. Wordmark, census, specimen card, documentary captions.
import { Spring, springAt, settleTime } from './spring.js';
import { GENES, springOf, nameOf } from './genome.js';
import { exportComponent, mount, inksOf } from './exporter.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(max-width: 640px)');
const PEEK = 98, BAR = 36; // px: collapsed sheet, height of a gene bar
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const cap = s => s[0].toUpperCase() + s.slice(1);

// One observation each. Picked by seed, so an individual keeps its own.
const NOTES = {
  toggle: ['Holds two opinions, never at once. Blamed for nightfall, correctly.', 'Sleeps on one side. Then the other. It has not found a third.', 'Has never once been in the middle about anything.'],
  slider: ['Knows forty words for “a bit more”. The wind follows the bead.', 'Longer than it needs to be, and it needs to be that long.', 'Will not be rushed past 60. Will not say why.'],
  checkbox: ['Agrees with everything, then takes it back. Flowers believe it every time.', 'Eats terms and conditions. Has not read them.', 'Travels in groups, all of them required.'],
  button: ['Wants to be pressed. Pretends it was your idea.', 'Startles at a cursor, then waits for it to come back.', 'Three hearts, all of them in the rounded corners.'],
  radio: ['Three moods, one at a time. Choosing one hurts the other two.', 'Forecasts the weather by causing it.', 'Cannot be unselected. Has made its peace with that.'],
  spinner: ['Nearly ready. It has been nearly ready since spring.', 'No specimen has ever been observed to finish.', 'Watching it does not help. Flicking it does.'],
  stepper: ['Counts butterflies. Gets to nine and is overcome.', 'Never skips a number, even when nobody is looking.', 'Has met zero and did not care for it.'],
  input: ['Says whatever you tell it to. The grass takes dictation.', 'Blinks once a second, exactly.', 'Carries a placeholder until something better comes along.'],
};
const GAIT_NOTES = {
  slide: 'Moves like it was dragged, and rather enjoys it.', hop: 'Hops. Nobody in its family hopped before, and they have views.', scuttle: 'Sideways is its favourite forwards.',
  slither: 'Has no legs and no regrets.', float: 'Drifts a hand’s width above its responsibilities.', waddle: 'Arrives in instalments.',
};
const GENE_HELP = { stiffness: 'How hard the spring pulls', damping: 'How soon it calms down', squash: 'How much it gives', nerve: 'How easily it bolts', size: 'How much of it there is' };

const ICON = {
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  sound: '<path class="cone" d="M4 9.5v5h3.5L12 18.5V5.5L7.5 9.5z"/><path class="wave" d="M15.5 9.2c1.5 1.6 1.5 4 0 5.6"/><path class="wave two" d="M18.2 6.8c2.8 3 2.8 7.4 0 10.4"/><path class="slash" d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>',
  again: '<path d="M5.5 12a6.5 6.5 0 1 0 2-4.7"/><path d="M4.8 4.5l2.3 3.2 3.7-1.1"/>',
};
const svg = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`;
const make = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

const TOKENS = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|('[^'\n]*'|"[^"\n]*"|`[^`]*`)|(--[a-z-]+|@[a-z-]+)|\b(const|let|return|function|for|of|in|if|new|import|export|from|delete)\b/g;
const colour = code => { let out = '', at = 0; for (const m of code.matchAll(TOKENS)) { out += esc(code.slice(at, m.index)) + `<span class="${m[1] ? 'c' : m[2] ? 's' : m[3] ? 'v' : 'k'}">${esc(m[0])}</span>`; at = m.index + m[0].length; } return out + esc(code.slice(at)); };

/* ---------- a gene bar: fat, dragged relatively, with a membrane for an edge that wobbles on the creature's own spring ---------- */
function geneBar(name, onInput, onEnd) {
  const el = make(`<label class="g-gene" title="${GENE_HELP[name]}">
    <span class="g-bar"><span class="g-under"><b>${cap(name)}</b><i></i></span><span class="g-fill"><b>${cap(name)}</b><i></i></span><s></s></span>
    <input type="range" min="0" max="100" step="1" aria-label="${cap(name)}">
  </label>`);
  const bar = el.querySelector('.g-bar'), fill = el.querySelector('.g-fill'), notch = el.querySelector('s'), nums = el.querySelectorAll('i'), input = el.querySelector('input');
  const edge = new Spring(0), bulge = new Spring(0), stretch = new Spring(0, 420, 24);
  let value = 0, birth = 0, w = 140, drag = null, painted = '';
  function paint() {
    const x = clamp(edge.x, -.02, 1.02) * w, b = clamp(bulge.x, -26, 26) * Math.min(1, x / 14, (w - x) / 14 + .25);
    const path = `path("M-2 -2H${x.toFixed(2)}Q${(x + b).toFixed(2)} ${BAR / 2} ${x.toFixed(2)} ${BAR + 2}H-2Z")`;
    if (path !== painted) fill.style.clipPath = painted = path;
    bar.style.transform = Math.abs(stretch.x) > .0005 ? `scaleX(${(1 + Math.abs(stretch.x)).toFixed(4)}) scaleY(${(1 - Math.abs(stretch.x) * 1.6).toFixed(4)})` : '';
    bar.style.transformOrigin = stretch.x < 0 ? '100% 50%' : '0 50%';
  }
  function write(v) { value = v; const t = Math.round(v * 100); nums.forEach(i => i.textContent = t); input.value = t; }
  function set(v, live) {
    const was = value; write(v);
    if (live) { edge.snap(v); bulge.kick((v - was) * w * 26); } else { edge.to(v); bulge.kick((v - was) * w * 9); }
    if (calm.matches) { edge.snap(v); bulge.snap(0); }
    if (Math.abs(v - birth) < 1e-6 && Math.abs(was - birth) > 1e-6) { notch.classList.remove('hit'); void notch.offsetWidth; notch.classList.add('hit'); }
    onInput(name, v);
  }
  const magnet = v => Math.abs(v - birth) < .022 ? birth : v;
  bar.addEventListener('pointerdown', e => { if (e.button) return; w = bar.clientWidth; drag = { x: e.clientX, v: value, moved: false, id: e.pointerId }; bar.setPointerCapture(e.pointerId); el.classList.add('held'); });
  bar.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x; if (!drag.moved && Math.abs(dx) < 3) return;
    drag.moved = true;
    const raw = drag.v + dx / w, v = magnet(clamp(raw)), over = raw - clamp(raw);
    if (v !== value) set(v, true);
    stretch.snap(over / (1 + Math.abs(over) * 2.5) * .14); wake();
  });
  const drop = e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && e.type === 'pointerup') set(magnet(clamp((e.clientX - bar.getBoundingClientRect().left) / w)));
    drag = null; stretch.to(0); el.classList.remove('held'); wake(); onEnd();
  };
  bar.addEventListener('pointerup', drop); bar.addEventListener('pointercancel', drop);
  bar.addEventListener('click', e => { e.preventDefault(); input.focus({ preventScroll: true }); });
  bar.addEventListener('dblclick', () => { set(birth); onEnd(); });
  input.addEventListener('input', () => { set(+input.value / 100); onEnd(); });
  let wake = () => {};
  return {
    el, onWake(f) { wake = f; },
    tune(k, c) { edge.tune(k, c); bulge.tune(k, c); },
    sync(v, born) { w = bar.clientWidth || w; birth = born; notch.style.left = clamp(born, .015, .985) * 100 + '%'; if (!drag) { write(v); calm.matches ? edge.snap(v) : edge.to(v); } },
    measure() { w = bar.clientWidth || w; paint(); },
    step(dt) { edge.step(dt); bulge.step(dt); if (!drag) stretch.step(dt); paint(); return drag || !(edge.resting && Math.abs(bulge.x) < .05 && Math.abs(bulge.v) < .5 && stretch.resting); },
  };
}

/* ---------- the response curve ---------- */
function responseCurve() {
  const W = 148, H = 146, BASE = 138;
  const el = make(`<figure class="g-curve"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="">
    <clipPath id="g-over"><rect width="${W}"/></clipPath>
    <path class="lobe" clip-path="url(#g-over)"/><path class="goal"/><path class="settle"/><path class="line"/>
    <g class="dot"><g><ellipse/></g></g></svg>
    <figcaption><strong></strong><span></span></figcaption></figure>`);
  const [lobe, goal, settle, line] = el.querySelectorAll('path'), dot = el.querySelector('.dot'), ball = el.querySelector('ellipse'), big = el.querySelector('strong'), small = el.querySelector('figcaption span'), pic = el.querySelector('svg'), sky = el.querySelector('rect');
  let k = 200, c = 20, T = 1, g = null, t = 9, dirty = false;
  const span = new Spring(1, 120, 22), mark = new Spring(1, 160, 26), top = new Spring(1.4, 120, 22); // axes and settle mark glide, so the picture never jumps
  const y = v => BASE - v / top.x * 130;
  function draw() {
    const line1 = y(1).toFixed(1); goal.setAttribute('d', `M0 ${line1}H${W}`); sky.setAttribute('height', line1);
    const px = s => 4 + s / span.x * (W - 8);
    let d = ''; for (let i = 0; i <= 120; i++) { const s = i / 120 * span.x; d += `${i ? 'L' : 'M'}${px(s).toFixed(1)} ${y(springAt(s, k, c)).toFixed(1)}`; }
    line.setAttribute('d', d); lobe.setAttribute('d', `${d}V${y(1)}H4Z`);
    settle.setAttribute('d', `M${px(mark.x).toFixed(1)} ${y(1) + 9}V${BASE}`);
    const at = Math.min(t, T), p = springAt(at, k, c), v = (springAt(at + .004, k, c) - p) / .004, r = 4.5 + g.size * 5.5, s = clamp(Math.abs(v) / 14, 0, .55) * g.squash;
    dot.setAttribute('transform', `translate(${px(at).toFixed(1)} ${y(p).toFixed(1)})`);
    ball.setAttribute('rx', (r * (1 - s * .7)).toFixed(2)); ball.setAttribute('ry', (r * (1 + s)).toFixed(2));
  }
  return {
    el,
    set(genome, first) {
      g = genome; ({ k, c } = springOf(g)); T = settleTime(k, c);
      const z = c / (2 * Math.sqrt(k)), over = z < 1 ? Math.exp(-Math.PI * z / Math.sqrt(1 - z * z)) : 0, ms = Math.round(T * 1000);
      span.to(clamp(T * 1.1, .7, 4)); mark.to(T); top.to(1.22 + over * .95); if (first || calm.matches) { span.snap(span.t); mark.snap(T); top.snap(top.t); }
      big.textContent = `${ms} ms`; small.textContent = over > .005 ? `to settle, ${Math.round(over * 100)}% too far` : 'to settle, no overshoot';
      pic.setAttribute('aria-label', `Spring response. Settles in ${ms} milliseconds${over > .005 ? `, overshooting by ${Math.round(over * 100)} percent` : ' without overshoot'}.`);
      el.style.setProperty('--nerve', g.nerve > .55 ? ((g.nerve - .55) * 2.2).toFixed(2) : 0);
      if (t >= T) t = 0; else dirty = true; // finish the ride in progress, then go once more
      if (calm.matches) t = T; draw();
    },
    ride() { if (t > .12) dirty = true; },
    step(dt) { if (!g) return false; t += dt; if (t >= T + .25 && dirty) { t = 0; dirty = false; } span.step(dt); mark.step(dt); top.step(dt); draw(); return t < T || dirty || !span.resting || !mark.resting || !top.resting; },
  };
}

export function createGuide(root, handlers = {}) {
  const call = (name, ...a) => handlers[name]?.(...a);
  root.classList.add('g-root');
  root.append(...[
    `<header class="g-hud"><div><h1>Feral</h1><p class="g-census"></p></div>
      <div class="g-tools"><button type="button" class="g-tool g-mute" aria-pressed="false" aria-label="Mute">${svg('sound')}</button>
      <button type="button" class="g-tool g-reset" aria-label="Start over">${svg('again')}<span><b>Start over?</b></span></button></div></header>`,
    `<div class="g-pair" role="status" inert><span>Choose a partner</span><button type="button">Cancel</button></div>`,
    `<div class="g-say" aria-hidden="true"></div>`, `<div class="g-sr" aria-live="polite"></div>`,
    `<section class="g-card" tabindex="-1" aria-labelledby="g-name" hidden>
      <div class="g-head"><button type="button" class="g-handle" aria-label="Collapse" aria-expanded="true"><i></i></button>
        <h2 id="g-name"></h2><p class="g-latin" lang="la"></p>
        <button type="button" class="g-close" aria-label="Close">${svg('close')}</button></div>
      <div class="g-scroll">
        <div class="g-plate"><p class="g-note"></p><p class="g-kin"></p>
        <section class="g-captive" aria-label="In captivity"><h3>In captivity</h3><div class="g-pen"></div></section></div>
        <section class="g-temper"><h3>Temperament</h3><div class="g-tune"><div class="g-genes"></div></div></section>
        <section class="g-take"><h3>Take it home</h3>
          <div class="g-shelf"><div class="g-tabs" role="tablist" aria-label="Code"><span class="g-tabmark"></span></div>
          <button type="button" class="g-copy"><span class="g-copyface"><svg viewBox="0 0 24 24" aria-hidden="true"><rect class="back" x="5" y="4" width="10" height="13" rx="2"/><rect class="front" x="9" y="8" width="10" height="13" rx="2"/><path class="tick" d="M5 12.5l4.7 4.8L19.5 7"/></svg><b>Copy</b></span></button></div>
          <div class="g-code" role="tabpanel" id="g-panel" tabindex="0"><pre></pre><div class="g-lift"></div></div></section>
      </div>
      <footer class="g-foot"><button type="button" class="g-mate">Find a mate</button><button type="button" class="g-release">Release</button></footer>
    </section>`].map(make));
  const $ = s => root.querySelector(s);
  const card = $('.g-card'), head = $('.g-head'), scroll = $('.g-scroll'), foot = $('.g-foot'), handle = $('.g-handle'), pen = $('.g-pen'), pre = $('pre'), copy = $('.g-copy'), pairBar = $('.g-pair'), sayBox = $('.g-say'), live = $('.g-sr');

  /* ---------- one frame loop for the whole guide, asleep unless something moves ---------- */
  let frame = 0, last = 0;
  const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; let busy = stepCard(dt);
    if (open) { for (const b of bars) busy = b.step(dt) || busy; busy = curve.step(dt) || busy; }
    frame = busy ? requestAnimationFrame(tick) : 0;
  }

  /* ---------- the card: slide = px away from fully open, sideways on desktop, downwards on phones ---------- */
  const slide = new Spring(900, 260, 26), nod = new Spring(0, 300, 16);
  let open = false, collapsed = false, size = 400, dragging = false, genome = null, birth = null, pet = null, cameFrom = null, byKey = false;
  const insets = { right: 0, bottom: 0 };
  function measure() { size = phone.matches ? card.offsetHeight : card.offsetWidth + 32; }
  function stepCard(dt) {
    if (card.hidden) return false;
    if (!dragging) slide.step(dt); nod.step(dt);
    const x = slide.x, away = clamp(x / size);
    card.style.transform = phone.matches ? `translateY(${Math.max(x, x * .3).toFixed(2)}px)` : `translateX(${x.toFixed(2)}px) rotate(${(away * 5 + nod.x).toFixed(3)}deg)`;
    if (phone.matches) card.style.setProperty('--slack', Math.max(0, -x * .3).toFixed(1) + 'px');
    insets.right = phone.matches ? 0 : Math.max(0, size - Math.max(0, x)); insets.bottom = phone.matches ? Math.max(0, size - Math.max(0, x)) : 0;
    root.style.setProperty('--g-right', insets.right.toFixed(1) + 'px'); root.style.setProperty('--g-bottom', insets.bottom.toFixed(1) + 'px');
    if (!open && x > size - 2) { card.hidden = true; pet?.destroy(); pet = null; insets.right = insets.bottom = 0; root.style.setProperty('--g-right', '0px'); root.style.setProperty('--g-bottom', '0px'); return false; }
    return dragging || !slide.resting || !nod.resting;
  }
  function go(to) { slide.to(to); if (calm.matches) slide.snap(to); wake(); }
  function collapse(on) {
    collapsed = on; card.classList.toggle('shut', on); scroll.inert = foot.inert = on; handle.setAttribute('aria-expanded', !on); handle.setAttribute('aria-label', on ? 'Expand' : 'Collapse');
    go(on ? size - PEEK : 0);
  }
  function relayout() { if (card.hidden) return; measure(); if (!phone.matches && collapsed) collapse(false); slide.snap(open ? (collapsed ? size - PEEK : 0) : size); bars.forEach(b => b.measure()); placeMark(); title(); fit(); wake(); }
  addEventListener('resize', relayout);

  // Sheet dragging: the finger owns it, then its speed decides where it lands.
  let grab = null;
  head.addEventListener('pointerdown', e => { if (!phone.matches || e.button || e.target.closest('.g-close')) return; grab = { y: e.clientY, x0: slide.x, moved: false, v: 0, t: e.timeStamp, last: e.clientY }; });
  addEventListener('pointermove', e => {
    if (!grab) return; const dy = e.clientY - grab.y; if (!grab.moved && Math.abs(dy) < 5) return;
    if (!grab.moved) { grab.moved = dragging = true; head.setPointerCapture?.(e.pointerId); wake(); }
    const dt = Math.max(1, e.timeStamp - grab.t) / 1000; grab.v += ((e.clientY - grab.last) / dt - grab.v) * .5; grab.t = e.timeStamp; grab.last = e.clientY;
    slide.x = Math.min(size, grab.x0 + dy); slide.v = 0;
  });
  const letGo = e => {
    if (!grab) return; const { moved, v, t, x0 } = grab; grab = null; if (!moved) return; dragging = false;
    const speed = e.timeStamp - t > 80 ? 0 : clamp(v, -3000, 3000), landing = slide.x + speed * .18, peek = size - PEEK;
    slide.v = speed; justDragged = true; setTimeout(() => justDragged = false);
    // A throw from open only ever reaches the peek. Closing takes a second one, so nobody loses the card by accident.
    if (x0 > peek - 10 && landing > peek + PEEK * .5) dismiss(); else collapse(landing > peek * .5);
  };
  let justDragged = false;
  addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
  head.addEventListener('click', e => { if (justDragged || !phone.matches || e.target.closest('.g-close')) return; if (collapsed || e.target.closest('.g-handle')) collapse(!collapsed); });

  addEventListener('keydown', () => byKey = true, true); addEventListener('pointerdown', () => byKey = false, true);
  root.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (pairing) { e.stopPropagation(); cancelPair(); } else if (open) { e.stopPropagation(); dismiss(); } });
  function dismiss() { api.hide(); call('onClose'); }
  $('.g-close').addEventListener('click', dismiss);

  /* ---------- temperament ---------- */
  const curve = responseCurve(), bars = GENES.map(n => geneBar(n, tuneGene, () => { curve.ride(); wake(); }));
  $('.g-genes').append(...bars.map(b => b.el)); $('.g-tune').append(curve.el); bars.forEach(b => b.onWake(wake));
  function tuneGene(name, v) { genome = { ...genome, [name]: v }; retune(); call('onTune', genome); }
  let codeTimer = 0;
  function retune(first) {
    const { k, c } = springOf(genome); bars.forEach(b => b.tune(k, c)); curve.set(genome, first); pet?.tune(genome); title();
    clearTimeout(codeTimer); if (first) printCode(true); else codeTimer = setTimeout(printCode, 60); wake();
  }
  // Tuning can rename an animal mid-drag, so the title is fitted into a box that never changes height.
  function title() {
    const { common, latin, hybrid } = nameOf(genome), h = $('#g-name'), words = cap(common).split(' '), two = hybrid && !phone.matches, text = two ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : [words.join(' ')];
    h.classList.toggle('two', two); $('.g-latin').textContent = latin; if (h.textContent === text.join(' ')) return;
    h.replaceChildren(...text.flatMap(t => { const line = document.createElement('span'); line.textContent = t; return [line, ' ']; })); h.lastChild.remove(); fit();
  }
  function fit() { const h = $('#g-name'); h.style.fontSize = ''; const wide = Math.max(...[...h.children].map(l => l.offsetWidth)), room = h.clientWidth; if (wide > room) h.style.fontSize = parseFloat(getComputedStyle(h).fontSize) * room / wide * .99 + 'px'; }

  /* ---------- take it home ---------- */
  const TABS = [['css', 'CSS'], ['html', 'HTML'], ['js', 'JS'], ['react', 'React']], tabs = TABS.map(([id, label]) => make(`<button type="button" role="tab" id="g-tab-${id}" aria-controls="g-panel" data-tab="${id}">${label}</button>`));
  let tab = 'css', code = null, printed = [];
  $('.g-tabs').append(...tabs);
  function printCode(fresh) {
    if (!genome) return; code = exportComponent(genome); const lines = code[tab].trimEnd().split('\n'), html = colour(lines.join('\n')).split('\n');
    // Lines that changed under the sliders glow for a moment, so you can see which gene is which property.
    pre.innerHTML = html.map((l, i) => fresh !== true && printed[i] !== lines[i] ? `<span class="new">${l || ' '}</span>` : l).join('\n'); printed = lines;
  }
  function placeMark() { const on = tabs.find(t => t.dataset.tab === tab), m = $('.g-tabmark'); m.style.width = on.offsetWidth + 'px'; m.style.transform = `translateX(${on.offsetLeft}px)`; }
  function pick(id, focus) {
    tab = id; for (const t of tabs) { const on = t.dataset.tab === id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); }
    $('.g-code').setAttribute('aria-labelledby', 'g-tab-' + id); $('.g-code').scrollTo(0, 0); placeMark(); printCode(true); uncopy();
  }
  tabs.forEach((t, i) => { t.addEventListener('click', () => pick(t.dataset.tab)); t.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pick(TABS[(i + d + 4) % 4][0], true); } }); });
  let copyTimer = 0;
  const copyLabel = copy.querySelector('b');
  function uncopy() { clearTimeout(copyTimer); copy.classList.remove('done'); copyLabel.textContent = 'Copy'; }
  async function toClipboard(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* blocked in some frames: use the old way */ }
    const area = Object.assign(document.createElement('textarea'), { value: text, readOnly: true }); area.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px'; root.append(area); area.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* nothing left to try */ } area.remove(); copy.focus({ preventScroll: true }); return ok;
  }
  copy.addEventListener('click', async () => {
    clearTimeout(codeTimer); if (code) printCode(true);
    const text = code[tab], ok = await toClipboard(text); clearTimeout(copyTimer);
    if (!ok) { getSelection().selectAllChildren(pre); copyLabel.textContent = 'Selected'; live.textContent = 'Copying is blocked here. The code is selected.'; copyTimer = setTimeout(uncopy, 2600); return; }
    copy.classList.remove('done', 'gulp'); $('.g-lift').classList.remove('go'); void copy.offsetWidth; // restartable
    copy.classList.add('gulp', 'done'); $('.g-lift').classList.add('go');
    copyLabel.textContent = text.length > 1000 ? `${(text.length / 1000).toFixed(1)} kB` : `${text.length} B`; live.textContent = 'Copied'; copyTimer = setTimeout(uncopy, 1900);
  });

  /* ---------- footer and pairing ---------- */
  let pairing = false;
  $('.g-mate').addEventListener('click', () => pairing ? cancelPair() : call('onPair', true));
  function cancelPair() { api.setPairing(false); call('onPair', false); }
  pairBar.querySelector('button').addEventListener('click', cancelPair);
  $('.g-release').addEventListener('click', () => call('onRelease'));

  /* ---------- wordmark corner ---------- */
  const mute = $('.g-mute'), reset = $('.g-reset'), census = $('.g-census'); let sureTimer = 0;
  mute.addEventListener('click', () => call('onMute'));
  const unsure = () => { clearTimeout(sureTimer); reset.classList.remove('sure'); reset.setAttribute('aria-label', 'Start over'); };
  reset.addEventListener('click', () => { if (reset.classList.contains('sure')) { unsure(); call('onReset'); return; } reset.classList.add('sure'); reset.setAttribute('aria-label', 'Start over? Press again to empty the meadow'); sureTimer = setTimeout(unsure, 4000); });
  reset.addEventListener('blur', unsure);

  let sayTimer = 0, echo = 0;
  const api = {
    insets, // px of the screen covered on the right and bottom right now, for framing the camera
    show(g, { value } = {}) {
      const same = open && genome && genome.seed === g.seed && genome.control === g.control; genome = { ...g };
      if (same) { GENES.forEach((n, i) => bars[i].sync(genome[n], birth[n])); retune(); if (value !== undefined) api.setValue(value); return; }
      const wasOpen = open; if (!wasOpen) cameFrom = document.activeElement;
      open = true; birth = { ...g }; card.hidden = false; const ink = inksOf(g); for (const k in ink) card.style.setProperty('--' + k, ink[k]);
      const { hybrid } = nameOf(g); $('.g-note').textContent = hybrid ? GAIT_NOTES[g.gait] : NOTES[g.control][(g.seed >>> 0) % 3];
      $('.g-kin').textContent = g.parents ? `Hatched from a ${g.parents[0]} and a ${g.parents[1]}.` : ''; $('.g-kin').hidden = !g.parents;
      pet?.destroy(); pet = mount(pen, g, v => { echo = performance.now(); call('onOperate', v); }); if (value !== undefined) pet.set(value);
      scroll.scrollTop = 0; uncopy(); measure(); pick('css'); GENES.forEach((n, i) => { bars[i].sync(g[n], g[n]); bars[i].measure(); }); retune(true);
      // The card arrives on the creature's own spring, held back enough to stay readable.
      const { k, c } = springOf(g), z = Math.max(.5, c / (2 * Math.sqrt(k))), kk = clamp(k, 180, 420); slide.tune(kk, 2 * z * Math.sqrt(kk));
      if (wasOpen) { nod.kick(calm.matches ? 0 : 26); if (!calm.matches) for (const [i, el] of [head, $('.g-plate')].entries()) el.animate([{ opacity: 0, transform: 'translateY(10px)' }, {}], { duration: 260, delay: i * 40, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }); if (collapsed) collapse(false); }
      else { slide.x = size; slide.v = 0; collapse(false); stepCard(0); }
      if (byKey) card.focus({ preventScroll: true });
    },
    hide() { if (!open) return; open = false; const inside = card.contains(document.activeElement); go(size + 8); if (calm.matches) stepCard(0); if (inside && cameFrom?.isConnected) cameFrom.focus?.({ preventScroll: true }); },
    setValue(v) { if (!pet || genome.control !== 'spinner' && performance.now() - echo < 160) return; pet.set(v); }, // ignore our own operation coming back round
    say(text, { hold = 1400 } = {}) {
      clearTimeout(sayTimer); live.textContent = text;
      for (const old of sayBox.children) { old.classList.add('gone'); setTimeout(() => old.remove(), 300); }
      if (!text) return 0;
      const line = document.createElement('p'); let at = 80; // words arrive at the pace of a man who has seen a lot of otters
      for (const word of text.split(/\s+/)) { const w = document.createElement('span'); w.textContent = word; w.style.animationDelay = (calm.matches ? 0 : at) + 'ms'; line.append(w, ' '); at += 110 + word.length * 22 + (/[.!?]$/.test(word) ? 420 : /[,;:]$/.test(word) ? 200 : 0); }
      sayBox.append(line); if (hold !== Infinity && hold !== true) sayTimer = setTimeout(() => { line.classList.add('gone'); setTimeout(() => line.remove(), 700); }, at + hold); return at;
    },
    setCensus({ count, kinds, total }) {
      const parts = [[count, ' wild, '], [kinds, ` of ${total} kinds`]]; if (census.children.length !== 2) census.replaceChildren(...parts.flatMap(([, t]) => [document.createElement('b'), t]));
      [...census.children].forEach((b, i) => { const t = String(parts[i][0]); if (b.textContent === t) return; const first = !b.textContent; b.textContent = t; if (!first && !calm.matches) b.animate([{ transform: 'translateY(-45%) scale(1.5)' }, {}], { duration: 620, easing: 'cubic-bezier(.3,2.4,.4,1)' }); });
    },
    setPairing(on) { pairing = on; pairBar.classList.toggle('on', on); pairBar.inert = !on; card.classList.toggle('pairing', on); $('.g-mate').textContent = on ? 'Never mind' : 'Find a mate'; if (phone.matches && open) collapse(on); },
    setMuted(on) { mute.classList.toggle('off', on); mute.setAttribute('aria-pressed', on); },
  };
  document.fonts?.ready.then(() => { if (open) relayout(); });
  return api;
}
