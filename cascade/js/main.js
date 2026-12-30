import * as T from './table.js';
import { Game } from './game.js';
import { TICK } from './physics.js';
import { Cascade, PROPS, tuple, spec } from './cascade.js';
import { Renderer, CLIP } from './render.js';
import { C } from './art.js';
import { Audio } from './audio.js';

const ICON = { on: '<path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/><path d="M16 8q3 4 0 8M19 5q5 7 0 14"/>', off: '<path d="M3 9h4l6-5v16l-6-5H3z" fill="currentColor"/><path d="M16 9l6 6M22 9l-6 6"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="5"/>', go: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>' };
const icon = (k, s) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg><span>${s}</span>`;
const $ = s => document.querySelector(s), store = { get(k, d) { try { return JSON.parse(localStorage.getItem('cascade.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('cascade.' + k, JSON.stringify(v)); } catch { /* private window */ } } };
const stage = $('#stage'), code = $('#code'), card = $('#card'), play = $('#play'), resume = $('#resume'), hints = $('#hints'), clip = $('#clip'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches;

function start(saved = {}) {
  let best = store.get('best', 0); if (!(Number.isFinite(best) && best > 0)) best = 0; let last0 = store.get('last', []); last0 = Array.isArray(last0) ? last0.filter(d => d && PROPS[d.prop] && typeof d.value === 'string' && /^[\w .,()#%-]{1,40}$/.test(d.value)) : [];
  let paused = false, k = 1, shownAt = 0, used = new Set(), seen = new Set(); const audio = new Audio(); audio.muted = saved.muted ?? store.get('muted', false) === true;
  const g = new Game({ inherited: last0 }), r = new Renderer($('#field'), $('#glass'), calm);
  g.calm = calm; if (saved.game) { g.start(); Object.assign(g, saved.game); g.drain(); play.hidden = true; }
  window.claude?.hot?.snapshot?.(() => ({ muted: audio.muted, game: ['serve', 'play', 'center'].includes(g.phase) ? { score: g.score, ball: g.ball, balls: g.balls, done: g.done, auto: g.auto, margin: g.margin, ticket: g.ticket, replayAt: g.replayAt } : null }));

  // ---- fit ----
  let rect; const fit = () => { const narrow = matchMedia('(max-width: 640px), (max-aspect-ratio: 11/10)').matches, w = innerWidth, h = innerHeight; k = narrow ? Math.min((w - 6) / 548, (h - 128) / 1004) : Math.min((h - 28) / 1008, w * .42 / 540); document.documentElement.style.setProperty('--k', k); r.size(k, Math.min(2.5, devicePixelRatio || 1)); rect = stage.getBoundingClientRect(); Object.assign(clip.style, { left: CLIP.x * k + 'px', top: CLIP.y * k + 'px', width: CLIP.w * k + 'px', height: CLIP.h * k + 'px' }); };
  addEventListener('resize', fit); fit(); document.fonts?.load && Promise.all(['400 40px Chango', '700 14px Grandstander', '800 14px Grandstander'].map(f => document.fonts.load(f))).then(() => r.bake(), () => {});

  // ---- the ball is a div, and this is its style attribute ----
  const els = new Map(), shown = new Map();
  function balls(dt) {
    const css = g.css, v = p => css.value(p), clipped = v('overflow') === 'hidden' && g.phase === 'play', lag = v('transition');
    for (const b of g.bodies) {
      let el = els.get(b.id); if (!el) { el = document.createElement('div'); el.className = 'ball'; els.set(b.id, el); stage.append(el); }
      const home = clipped && !b.rail && !b.fixed ? clip : stage; if (el.parentNode !== home) home.append(el);
      let s = shown.get(b.id); if (!s) shown.set(b.id, s = { x: b.x, y: b.y }); const q = lag && !b.ghost ? 1 - Math.exp(-dt / .13) : 1; s.x += (b.x - s.x) * q; s.y += (b.y - s.y) * q;
      const fixed = !!b.fixed, base = T.R * (g.bodies.length > 1 ? .84 : 1), d = base * 2 * k, off = home === clip ? [CLIP.x, CLIP.y] : [0, 0]; let x = (s.x - off[0] - base) * k, y = (s.y - g.scroll - off[1] - base) * k; if (fixed) { x += rect.left; y += rect.top; }
      const st = el.style, bg = v('background'); st.width = st.height = d + 'px'; st.translate = `${x}px ${y}px`; st.rotate = b.a + 'rad';
      st.borderRadius = v('border-radius') ?? ''; st.transform = v('transform') ?? ''; st.opacity = v('opacity') ?? ''; st.float = v('float') ?? ''; st.overflow = v('overflow') ?? ''; st.display = v('display') ?? ''; st.margin = v('margin') ?? ''; st.mixBlendMode = v('mix-blend-mode') ?? ''; st.filter = v('filter') ?? ''; st.background = bg ?? ''; st.cursor = v('cursor') ?? '';
      st.position = fixed ? 'fixed' : ''; st.zIndex = v('z-index') ?? (b.rail || fixed || g.phase === 'center' && g.c?.b === b ? 3 : ''); st.transition = lag ? 'background-color 2s, border-radius 2s, transform 2s, opacity 2s, filter 2s' : ''; el.classList.toggle('painted', !!bg);
      if (g.phase === 'center' && g.c?.b !== b) st.opacity = 0;
    }
    for (const [id, el] of els) if (!g.bodies.some(b => b.id === id)) { el.style.display = 'none'; el.remove(); els.delete(id); shown.delete(id); }
  }

  // ---- side panels ----
  const names = ['inline', 'ids', 'classes', 'elements'], drums = names.map(n => { const d = document.createElement('div'); d.className = 'drum'; d.innerHTML = `<b>0</b><span>${n}</span>`; $('#drums').append(d); return d.firstChild; }), model = [...$('#model').children]; let demoT = .6, demoI = 0; let lastScore = -1, lastRev = -1, lastCss = null, rows = new Map(), topline = '';
  // Before anyone plays, the specimen beside the table gets dressed by the same rule it will wear in play.
  const DEMO = [['background', 'gold'], ['rotate', '15deg'], ['border-radius', '0'], ['float', 'left'], ['filter', 'blur(2px)'], ['float', 'none'], ['border-radius', '50%'], ['display', 'flex'], ['background', 'hotpink'], ['mix-blend-mode', 'multiply'], ['transform', 'scale(2)'], ['opacity', '.15'], ['display', 'none']];
  function demo(dt) { g.css.tick(dt); if ((demoT -= dt) > 0) return; demoT = 1.4; if (demoI === DEMO.length) { demoI = 0; g.css = new Cascade(); return; } g.css.apply(...DEMO[demoI++]); }
  function dressModel() {
    const v = p => g.css.value(p), flex = v('display') === 'flex';
    model.forEach((el, i) => { const s = el.style; for (const p of ['border-radius', 'transform', 'opacity', 'filter', 'mix-blend-mode', 'background', 'rotate']) s.setProperty(p, v(p) ?? ''); el.classList.toggle('painted', !!v('background')); s.display = v('display') === 'none' || i && !flex ? 'none' : ''; });
    $('#model').className = v('float') === 'left' ? 'left' : ''; $('#model').style.setProperty('--t', v('transition') ? '2s' : '.28s');
  }
  function panels() {
    if (g.score !== lastScore) { tuple(g.score).forEach((n, i) => { const b = drums[i]; if (b.textContent !== '' + n) { b.textContent = n; if (i < 3) { b.classList.remove('roll'); void b.offsetWidth; b.classList.add('roll'); } } }); lastScore = g.score; $('#drums').setAttribute('aria-label', 'Score ' + spec(g.score)); if (g.score > best) { best = g.score; } }
    const line = [g.ball, g.balls, best, g.ticket, g.ticketN, g.wizard, g.phase === 'attract'].join(); if (line !== topline) { topline = line; $('#ballno').textContent = g.ball ? `Ball ${g.ball} of ${g.balls}` : ''; $('#best').textContent = best ? `Best ${tuple(best).join(',')}` : ''; const t = g.ticketNow; $('#ticket').innerHTML = g.phase === 'attract' ? '' : g.wizard ? '<small>Oldest ticket in the backlog</small>Center a div' : `<small><i>Ball ${g.ball} of ${g.balls}. </i>Ticket${t.n > 1 ? `, ${g.ticketN} of ${t.n}` : ''}</small>${t.say}`; }
    if (g.css !== lastCss) { lastCss = g.css; rows.clear(); code.innerHTML = '<div class="brace">.ball {</div><div id="decls"></div><div class="brace">}</div>'; lastRev = -1; }
    if (g.css.rev !== lastRev) { lastRev = g.css.rev; dressModel(); const room = Math.floor(($('#rule').clientHeight - code.offsetTop + $('#rule').offsetTop) / parseFloat(getComputedStyle(code).lineHeight)) - 2, list = g.css.list.slice(-Math.max(3, room)), box = $('#decls'); for (const [id, el] of rows) if (!list.some(d => d.id === id)) { el.remove(); rows.delete(id); }
      for (const d of list) { let el = rows.get(d.id); if (!el) { el = document.createElement('div'); el.innerHTML = `${d.prop === 'background' ? `<u style="background:${d.value}"></u>` : ''}${d.prop}: <b></b>;<i></i>`; rows.set(d.id, el); box.append(el); el.className = 'd new'; } el.querySelector('b').innerHTML = d.value + (d.important ? ' <em>!important</em>' : ''); el.classList.remove('live', 'overridden', 'worn'); el.classList.add(d.state); } }
    for (const d of g.css.list) { const el = rows.get(d.id); if (el) el.lastChild.style.transform = `scaleX(${d.state === 'live' && d.ttl ? d.left / d.ttl : 0})`; }
  }
  function hint() {
    const want = []; if (g.phase === 'serve' && !used.has('plunge') && g.bodies.some(b => b.lane && !b.auto)) want.push([396, 926, coarse ? 'Hold anywhere' : 'Hold Space']); if (g.phase === 'play' && !used.has('flip') && g.ball === 1) want.push([92, 890, coarse ? 'Tap left' : 'Z or \u2190'], [410, 890, coarse ? 'Tap right' : '/ or \u2192']);
    const key = JSON.stringify(want); if (hints.dataset.key === key) return; hints.dataset.key = key; hints.innerHTML = want.map(([x, y, s]) => `<span style="left:${x / 5.4}%;top:${y / 10}%">${s}</span>`).join('');
  }

  // ---- what the table says ----
  const live = s => { $("#live").textContent = s; };
  function hear(e) {
    audio.on(e, g);
    switch (e.k) {
      case 'declare': if (!seen.has(e.d.prop) && !e.lost && e.x) { seen.add(e.d.prop); r.add({ k: 'num', x: Math.max(90, Math.min(410, e.x)), y: e.y - 20, s: e.d.value, life: 1.3, size: 21 }); } if (e.d.prop !== 'background' && (e.d.hits === 1 || e.lost)) r.say(`${e.d.prop}: ${e.d.value}`, e.lost ? { bg: C.brown, cut: true } : {}); break;
      case 'bumper': { const q = r.squash[e.id]; if (q) { q.a = Math.atan2(e.ny, e.nx); q.v = -9; } r.add({ k: 'ring', x: e.x, y: e.y, r: 6, a: Math.random(), life: .25 }); r.kick(-e.nx * 45, -e.ny * 45); break; }
      case 'sling': case 'target': r.add({ k: 'ring', x: e.x, y: e.y, r: 4, a: Math.random(), life: .22 }); break;
      case 'pay': if (e.n >= 256) r.add({ k: 'num', x: e.x, y: e.y, s: '+' + tuple(e.n).join(',').replace(/^(0,)+/, ''), life: .9, size: 15 }); if (e.hover) r.add({ k: 'ring', x: e.x, y: e.y, r: 14, a: .3, life: .4, color: C.red }); break;
      case 'important': r.say(`${e.d.prop}: !important`, { bg: C.red }); r.kick(0, 90); break; case 'nothing': r.say(e.say); break; case 'search': r.say('ball search', { size: 21 }); break;
      case 'skill': r.say('Skill shot', { bg: C.red }); break; case 'saved': r.say('display: revert', { bg: C.deep }); break; case 'fixed': r.say('flip to let go', { size: 22, life: 1.8 }); break;
      case 'nudge': r.kick(e.dx * 260, e.dy * 260); if (e.warn) r.say('careful', { bg: C.red }); break; case 'tilt': r.say('Tilt. Layout shifted.', { bg: C.red, life: 2.4 }); break;
      case 'shipped': r.say('Ticket closed', { bg: C.deep }); $('#ticket').classList.remove('done'); void $('#ticket').offsetWidth; $('#ticket').classList.add('done'); break; case 'replay': r.say('Extra ball', { bg: C.red, life: 2 }); break;
      case 'qualify': r.say({ auto: 'A-U-T-O', margin: 'M-A-R-G-I-N', flex: 'F-L-E-X' }[e.what], { bg: C.deep, life: 1.8 }); r.party = 1; break; case 'wizard': r.say('Center a div', { bg: C.red, life: 3, size: 38 }); r.party = 2.5; live('Center a div is lit. Shoot the box in the middle.'); break;
      case 'centering': r.fx = r.fx.filter(f => f.k !== 'say'); break;
      case 'centered': r.party = 6; r.kick(0, 500); live('Centered. Both axes.'); break; case 'flip': used.add('flip'); break; case 'plunge': if (!e.auto) used.add('plunge'); break;
      case 'drained': setTimeout(() => showCard(e), 520); store.set('last', g.lastSheet); store.set('best', best); break;
    }
  }
  function showCard(e) {
    if (g.phase !== 'review') return; shownAt = performance.now(); card.innerHTML = `<header><div id="specimen"><div class="ball"></div></div><p id="verdict"></p></header><pre tabindex="0"></pre><p class="total"><span></span><b></b></p><footer><button id="copy">Copy CSS</button><button id="next"></button></footer>`;
    $('#verdict').textContent = e.text; card.querySelector('pre').textContent = e.sheet; card.querySelector('.total b').textContent = tuple(g.score).join(','); card.querySelector('.total span').textContent = e.last ? (g.score >= best && g.score ? 'Best yet' : `Best ${tuple(best).join(',')}`) : `Ball ${g.ball} of ${g.balls}`; $('#next').textContent = e.last ? 'Play again' : 'Next ball';
    const s = $('#specimen .ball').style; for (const d of g.css.winners()) if (!['display', 'position', 'z-index', 'transition', 'float', 'cursor'].includes(d.prop)) { s.setProperty(d.prop, d.value); if (d.prop === 'background') $('#specimen .ball').classList.add('painted'); }
    $('#copy').onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(e.sheet); ok = true; } catch { const t = document.createElement('textarea'); t.value = e.sheet; t.style.cssText = 'position:fixed;opacity:0'; card.append(t); t.select(); try { ok = document.execCommand('copy'); } catch { /* blocked */ } t.remove(); } if (!ok) getSelection().selectAllChildren(card.querySelector('pre')); $('#copy').textContent = ok ? 'Copied' : 'Selected, now copy'; };
    $('#next').onclick = next; card.hidden = false; $('#next').focus({ preventScroll: true }); live(e.text);
  }
  function next() { if (g.phase !== 'review' || performance.now() - shownAt < 250) return; card.hidden = true; audio.wake(); g.last ? g.start() : g.proceed(); }
  play.onclick = () => { audio.wake(); play.hidden = true; play.blur(); g.start(); };

  // ---- hands ----
  const mute = $('#mute'), pause = $('#pause'), tools = () => { mute.innerHTML = audio.muted ? icon('off', 'Sound off') : icon('on', 'Sound on'); mute.setAttribute('aria-pressed', audio.muted); pause.innerHTML = paused ? icon('go', 'Go') : icon('pause', 'Pause'); pause.disabled = !busy(); resume.hidden = !paused; pause.setAttribute('aria-pressed', paused); pause.setAttribute('aria-label', 'Pause'); mute.setAttribute('aria-label', 'Mute'); };
  const busy = () => g.phase !== 'attract' && g.phase !== 'review';
  const setPause = p => { p = p && busy(); if (p === paused) return; paused = p; if (p) { touches.clear(); acc = 0; } audio.sleep(p); if (p) { g.flip(0, false); g.flip(1, false); g.pulling = false; g.pull = 0; } tools(); p ? resume.focus({ preventScroll: true }) : document.activeElement === resume && resume.blur(); };
  resume.onclick = () => { audio.wake(); setPause(false); };
  mute.onclick = e => { audio.wake(); audio.mute(!audio.muted); store.set('muted', audio.muted); tools(); if (e.detail) mute.blur(); }; pause.onclick = e => { setPause(!paused); if (e.detail) pause.blur(); }; tools();
  document.addEventListener('visibilitychange', () => { if (document.hidden) { setPause(true); audio.sleep(true); } else if (!paused) audio.sleep(false); });
  addEventListener('blur', () => { g.flip(0, false); g.flip(1, false); g.pulling = false; g.pull = 0; });

  const keys = { KeyZ: 0, ArrowLeft: 0, ShiftLeft: 0, Slash: 1, ArrowRight: 1, ShiftRight: 1 }; let hand = null;
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; const onButton = e.target.closest?.('button, pre'); audio.wake();
    if (e.code === 'KeyP' || e.code === 'Escape') { if (!e.repeat && busy()) setPause(!paused); return; } if (e.code === 'KeyM' && !e.repeat) { mute.click(); return; } if (paused) return;
    if (hand && e.code.startsWith('Arrow')) { e.preventDefault(); const s = 26; hand.x += { ArrowLeft: -s, ArrowRight: s }[e.code] || 0; hand.y += { ArrowUp: -s, ArrowDown: s }[e.code] || 0; g.dragTo(hand.x, hand.y); return; }
    if (e.code in keys) { if (g.phase !== 'review') e.preventDefault(); if (!e.repeat) g.flip(keys[e.code], true); return; }
    if (e.code === 'ArrowUp') { e.preventDefault(); if (!e.repeat) g.nudge(e.shiftKey ? 1 : 0); return; } if (e.code === 'KeyX' || e.code === 'Period') { if (!e.repeat) g.nudge(e.code === 'KeyX' ? 1 : -1, -.4); return; }
    if (e.code === 'Enter' && !onButton && !e.repeat) { if (hand) { g.drop(); hand = null; } else { const b = g.grab(); if (b) hand = { x: b.x, y: b.y }; } return; }
    if (e.code === 'Space' && !onButton) { e.preventDefault(); if (e.repeat) return; if (g.phase === 'attract') play.click(); else if (g.phase === 'review') { if (!card.hidden) next(); } else g.plunger(true); }
  });
  addEventListener('keyup', e => { if (e.code in keys) g.flip(keys[e.code], false); if (e.code === 'Space') g.plunger(false); });

  const touches = new Map(), at = e => ({ x: (e.clientX - rect.left) / k, y: (e.clientY - rect.top) / k });
  addEventListener('pointerdown', e => {
    audio.wake(); if (e.target.closest(e.pointerType === 'touch' ? 'button, #card' : 'button, #card, #code') || g.phase === 'attract' || paused || e.button) return; const p = at(e), t = { x: e.clientX, y: e.clientY, t: e.timeStamp }; touches.set(e.pointerId, t);
    if (g.grab(p.x, p.y)) t.grab = true; else if (g.phase === 'serve' && g.bodies.some(b => b.lane && !b.auto)) { t.plunge = true; g.plunger(true); } else { t.side = e.clientX > rect.left + CXpx() ? 1 : 0; g.flip(t.side, true); }
  });
  const CXpx = () => T.CX * k;
  addEventListener('pointermove', e => { const p = at(e), t = touches.get(e.pointerId); if (e.pointerType === 'mouse') g.pointer = p.x > 0 && p.x < T.W && p.y > 0 && p.y < T.H ? p : null; if (!t) return; if (t.grab) { g.dragTo(p.x, p.y); return; }
    const dx = e.clientX - t.x, dy = e.clientY - t.y; if (!t.swiped && t.side !== undefined && dy < -46 && e.timeStamp - t.t < 380) { t.swiped = true; g.flip(t.side, false); g.nudge(Math.max(-1, Math.min(1, dx / 60))); } });
  const up = e => { const t = touches.get(e.pointerId); touches.delete(e.pointerId); if (!t) return; if (t.grab) g.drop(); if (t.plunge) g.plunger(false); if (t.side !== undefined && ![...touches.values()].some(o => o.side === t.side)) g.flip(t.side, false); }; addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('contextmenu', e => e.preventDefault());

  // ---- time ----
  let last = performance.now(), acc = 0, wasPhase = ''; const api = { g, r, audio, speed: 1, bot: null };
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (g.phase !== wasPhase) { wasPhase = g.phase; pause.disabled = !busy(); }
    if (!paused) { if (g.phase === 'attract') demo(dt); acc += dt * api.speed; while (acc >= TICK) { acc -= TICK; api.bot?.(g, TICK); g.step(); } if (hand && !g.bodies.some(b => b.hand)) hand = null; g.drain().forEach(hear); balls(dt); r.frame(g, dt, now / 1000); panels(); hint(); audio.rolling(g.phase === 'play' ? Math.max(0, ...g.bodies.map(b => b.ghost ? 0 : Math.hypot(b.vx, b.vy))) : 0); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame); if (new URLSearchParams(location.search).has('dev')) window.cascade = api;
}
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
