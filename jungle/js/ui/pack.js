// What you carry. The game waits while it is open. The rocks are loose in the tin: push them, throw them about, they clack.
import { clamp, buzz, isStill } from './spring.js'; import { icon, parts } from './icons.js';
const G = 1500, MAX = 5, rockPath = ['M4 30C2 14 18 3 34 5 50 7 60 18 58 32 56 46 42 53 27 52 12 51 5 43 4 30z', 'M5 34C1 20 13 6 28 4 46 2 60 14 59 30 58 45 46 55 30 54 16 53 8 46 5 34z', 'M3 27C5 12 20 5 36 7 52 9 60 21 57 35 54 48 40 52 25 51 9 50 1 41 3 27z'];
const words = ['No rocks', 'One rock', 'Two rocks', 'Three rocks', 'Four rocks', 'Five rocks'];

export function createPack(root, { onSound = () => {} } = {}) {
  root.innerHTML = `<div class="pack-in"><h2>Your pack</h2>
    <div class="pack-rocks"><div class="tin" aria-hidden="true"></div><p class="tin-line"></p></div>
    <ul class="haul">${Object.keys(parts).map(k => `<li data-id="${k}"><span class="haul-pic">${icon[k]}</span><b>${parts[k]}</b><i></i></li>`).join('')}</ul>
    <div class="pack-finds"><p></p><ul></ul></div>
    <button type="button" class="big resume">Close</button></div>`;
  const $ = s => root.querySelector(s), tin = $('.tin'); let balls = [], grab = null, W = 0, H = 0, clackAt = 0;

  // Circles in a box, small steps. Nothing here matters to the game.
  function fill(n) {
    const b = tin.getBoundingClientRect(); W = tin.clientWidth || b.width; H = tin.clientHeight || b.height; tin.innerHTML = ''; const calm = isStill();
    balls = Array.from({ length: Math.min(n, MAX) }, (_, i) => { const r = clamp(H * .2, 20, 29) * (1 - (i % 3) * .07), e = document.createElement('i'); e.innerHTML = `<svg viewBox="0 0 62 58"><path d="${rockPath[i % 3]}"/><path class="rock-shine" d="M14 24C17 16 25 12 34 12"/></svg>`; e.style.width = e.style.height = r * 2.1 + 'px'; e.style.margin = `${-r * 1.05}px`; tin.append(e); const x = W * (i + 1) / (n + 1);
      return { e, r, i, x, y: calm ? H - r : -r - i * 46, vx: calm ? 0 : (Math.random() - .5) * 190, vy: 0, a: i * 1.9, w: 0 }; });
  }
  const clack = v => { const now = performance.now(); if (v < 90 || now - clackAt < 55) return; clackAt = now; onSound('tick'); if (v > 320) buzz(6); };
  function tick(dt) {
    for (const o of balls) {
      if (o === grab?.o) { const k = 1 / Math.max(dt, .001); o.vx = clamp((grab.x - o.x) * k * .22, -1500, 1500); o.vy = clamp((grab.y - o.y) * k * .22, -1500, 1500); } else o.vy += G * dt;
      o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.w * dt;
      if (o.x < o.r) { clack(-o.vx); o.x = o.r; o.vx = Math.abs(o.vx) * .4; } else if (o.x > W - o.r) { clack(o.vx); o.x = W - o.r; o.vx = -Math.abs(o.vx) * .4; }
      if (o.y > H - o.r) { clack(o.vy); o.y = H - o.r; o.vy = o.vy > 60 ? -o.vy * .28 : 0; o.vx *= 1 - Math.min(1, dt * 3.2); o.w = o.vx / o.r; } else if (grab && o.y < o.r) { o.y = o.r; o.vy = Math.abs(o.vy) * .3; }
    }
    for (let i = 0; i < balls.length; i++) for (let j = 0; j < i; j++) { const a = balls[i], b = balls[j], dx = a.x - b.x || .01, dy = a.y - b.y, d = Math.hypot(dx, dy), m = a.r + b.r; if (d >= m) continue; const nx = dx / d, ny = dy / d, v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny, push = (m - d) / 2; a.x += nx * push; a.y += ny * push; b.x -= nx * push; b.y -= ny * push; if (v < 0) { clack(-v); const q = -v * .64; a.vx += nx * q; a.vy += ny * q; b.vx -= nx * q; b.vy -= ny * q; a.w += (b.vx - a.vx) * .004; b.w -= (b.vx - a.vx) * .004; } }
  }
  const at = e => { const b = tin.getBoundingClientRect(); return [(e.clientX - b.left) * W / b.width, (e.clientY - b.top) * H / b.height]; };
  tin.addEventListener('pointerdown', e => { const [x, y] = at(e), o = balls.reduce((a, b) => !a || Math.hypot(b.x - x, b.y - y) < Math.hypot(a.x - x, a.y - y) ? b : a, null); if (!o || Math.hypot(o.x - x, o.y - y) > o.r + 14) return; e.preventDefault(); try { tin.setPointerCapture(e.pointerId); } catch {} grab = { o, x, y, id: e.pointerId }; o.e.classList.add('held'); buzz(8); });
  tin.addEventListener('pointermove', e => { const [x, y] = at(e); if (grab?.id === e.pointerId) { grab.x = x; grab.y = y; return; } if (e.pointerType === 'mouse' && !isStill()) for (const o of balls) { const d = Math.hypot(o.x - x, o.y - y); if (d < o.r) { o.vx += clamp(e.movementX, -30, 30) * 5; o.vy += clamp(e.movementY, -30, 30) * 5; } } });
  const drop = e => { if (grab?.id !== e.pointerId) return; grab.o.e.classList.remove('held'); grab = null; }; tin.addEventListener('pointerup', drop); tin.addEventListener('pointercancel', drop);

  /** Fill it from the state and set it moving. Returns the function that stops it. */
  function open(S, L) {
    const p = S.player, out = S.stones.filter(s => s.rest), n = out.length, close = n ? Math.round(Math.min(...out.map(s => Math.hypot(s.x - p.x, s.z - p.z)))) : 0;
    $('.tin-line').textContent = `${words[p.stones]}, room for five.${n ? ` ${n === 1 ? 'One is' : `${['', '', 'Two', 'Three', 'Four', 'Five'][n] || n} are`} lying where you threw ${n === 1 ? 'it' : 'them'}, ${n > 1 ? 'the nearest ' : ''}${close} m away.` : ''}`;
    for (const it of S.items) { const li = $(`li[data-id=${it.id}]`), k = it.fitted ? 'fitted' : it.taken ? 'carried' : 'missing'; li.dataset.is = k; li.querySelector('i').textContent = { fitted: 'On the boat', carried: 'In here, rattling', missing: `Still out there, ${Math.round(Math.hypot(it.x - p.x, it.z - p.z))} m` }[k]; }
    $('.pack-finds p').textContent = `Places found: ${S.finds.n} of ${S.finds.of}`; $('.pack-finds ul').replaceChildren(...L.places.map(q => { const li = document.createElement('li'); if (S.found[q.id]) li.textContent = q.name; else { li.className = 'blank'; li.setAttribute('aria-label', 'Not found yet'); } return li; }));
    root.scrollTop = 0; fill(p.stones); let raf = 0, last = performance.now(), on = true; const size = () => { W = tin.clientWidth; H = tin.clientHeight; }; addEventListener('resize', size);
    const loop = t => { if (!on) return; raf = requestAnimationFrame(loop); const dt = clamp((t - last) / 1000, 0, .04); last = t; for (let i = 0; i < 5; i++) tick(dt / 5); for (const o of balls) o.e.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px) rotate(${o.a.toFixed(3)}rad)`; }; raf = requestAnimationFrame(loop);
    return () => { on = false; cancelAnimationFrame(raf); removeEventListener('resize', size); grab = null; };
  }
  return { open, get balls() { return balls; } };
}
