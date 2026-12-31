// Everything you see over the jungle. Nothing sits in the middle; most of it is only there while it has something to say.
import { spring, clamp, mix, wrap, el, buzz, isStill } from './spring.js'; import { drawMap, baseMap, SIGNAL, INK, PAPER } from './map.js'; import { icon, parts } from './icons.js';
const LIGHT = '#eef1d6', HALO = 'rgba(12,24,18,.62)', ZOOMS = ['near', 'wide', 'whole'];

export function createHud(root, layout, { onAction = () => {}, settings = {} } = {}) {
  root.classList.add('hud', 'off'); root.innerHTML = `
    <svg class="arc" aria-hidden="true"><path class="arc-under"/><path class="arc-line"/><ellipse class="arc-ring"/></svg>
    <canvas class="ears" aria-hidden="true"></canvas><div class="echoes" aria-hidden="true"></div>
    <button class="map" type="button" aria-label="Map. Press to zoom"><canvas></canvas></button>
    <div class="sound"><svg class="eye" viewBox="0 0 40 28" aria-hidden="true"><path class="eye-lid"/><g clip-path="url(#eyeclip)"><circle class="eye-pupil" cx="20" cy="14" r="6"/></g><clipPath id="eyeclip"><path/></clipPath><path class="eye-lash"/></svg><canvas class="string"></canvas><output class="metres" aria-label="Your noise carries"><b>0</b><i>m</i></output></div>
    <div class="goal"><div class="goal-line"><span class="goal-text"></span><span class="goal-dist"><b></b><i>m</i><span class="needle">${icon.arrow}</span></span></div><div class="kit">${Object.keys(parts).map(k => `<span class="part" data-id="${k}" title="${parts[k]}">${icon[k]}<svg class="part-tick" viewBox="0 0 24 24"><path d="m5 12.5 4.6 4.700L19.5 7"/></svg></span>`).join('')}</div></div>
    <div class="corner"><button type="button" data-do="mute" aria-label="Sound">${icon.sound}${icon.mute}</button><button type="button" data-do="pause" aria-label="Pause">${icon.pause}</button></div>
    <div class="body-kit"><div class="stones" aria-hidden="true">${'<i></i>'.repeat(5)}</div><svg class="breath" viewBox="0 0 120 10" aria-hidden="true"><path class="breath-bed" d="M3 5h114"/><path class="breath-left" d="M3 5h114"/></svg></div>
    <div class="act" aria-hidden="true"><svg viewBox="0 0 64 64"><circle class="act-bed" cx="32" cy="32" r="27"/><circle class="act-ring" cx="32" cy="32" r="27" pathLength="100"/></svg><kbd>E</kbd><span></span></div>
    <div class="find" role="status" aria-live="polite"><b></b><svg viewBox="0 0 300 16" preserveAspectRatio="none" aria-hidden="true"><path d="M4 9C48 4 92 12 141 7S236 5 296 10" pathLength="100"/><path d="M40 13C96 9 170 15 262 12" pathLength="100"/></svg><span></span><i></i></div>
    <p class="caption" aria-live="polite"></p>`;
  const $ = s => root.querySelector(s), mapBtn = $('.map'), mapC = mapBtn.firstElementChild, mg = mapC.getContext('2d'), ears = $('.ears'), eg = ears.getContext('2d'), str = $('.string'), sg = str.getContext('2d'), metres = $('.metres b'), caption = $('.caption'), arc = $('.arc'), act = $('.act'), stones = [...root.querySelectorAll('.stones i')], partEls = [...root.querySelectorAll('.part')], echoes = $('.echoes');
  let seen = false, zoom = 0, last = 0, W = 0, HH = 0, dpr = 1, small = 86, capT = 0, shown = '', prevStones = 3, mapSkip = 0, prevState = {}, hush = {};
  const sp = { r: spring(86, { k: 210, c: 21 }), scale: spring(2.8, { k: 170, c: 22 }), turn: spring(0, { k: 120, c: 20 }), eye: spring(1, { k: 300, c: 17 }), metre: spring(0, { k: 420, c: 30 }), act: spring(0, { k: 420, c: 24 }), needle: spring(0, { k: 90, c: 11 }), breath: spring(0, { k: 200, c: 24 }) };
  const stampSp = {}, stamp = {}, find = $('.find'); let findT = 0;
  const ear = new Map(), stoneSp = stones.map(() => spring(1, { k: 380, c: 15 })), partSp = partEls.map(() => spring(1, { k: 320, c: 13 }));

  function size() { W = root.clientWidth || innerWidth; HH = root.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, 2.5); small = clamp(Math.min(W, HH) * .165, 58, 88); if (W < 520) small = 66; if (HH < 460) small = 56; root.style.setProperty('--map', small * 2 + 'px'); arc.setAttribute('viewBox', `0 0 ${W} ${HH}`); const e = clamp(Math.min(W, HH) * .92, 260, 500); ears.width = ears.height = e * dpr; ears.style.width = ears.style.height = e + 'px'; const b = str.getBoundingClientRect(); str.width = Math.max(40, b.width) * dpr; str.height = 30 * dpr; aimZoom(true); }
  const big = () => Math.min(W * .5 - 14, HH * .5 - 14, 330);
  function aimZoom(now) { const r = zoom === 2 ? big() : small; sp.r.to = r; sp.scale.to = zoom === 2 ? r * 2 / (layout.SIZE + 36) : r / (zoom ? 78 : 31); if (now) { sp.r.set(sp.r.to); sp.scale.set(sp.scale.to); } root.classList.toggle('map-open', zoom === 2); mapBtn.setAttribute('aria-label', `Map, ${ZOOMS[zoom]}. Press to zoom`); }
  function cycle(z = (zoom + 1) % 3) { zoom = z; aimZoom(); sp.r.kick(zoom === 2 ? 0 : -260); buzz(6); }
  mapBtn.addEventListener('click', () => { cycle(); onAction('ui', 'map'); }); root.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => onAction(b.dataset.do)));

  // The noise meter is a string. Steps pluck it, rain and thunder lay a hand on it.
  const NN = 44, y = new Float32Array(NN), v = new Float32Array(NN); let loud = 0, peak = 0, peakT = 0, hum = 0;
  function pluck(r, foot, hot) { const at = 6 + (foot ? .62 : .34) * (NN - 12) + (Math.random() - .5) * 6, amp = clamp(r / 30, .04, 1.25); for (let i = 1; i < NN - 1; i++) { const d = (i - at) / mix(3, 5, amp); v[i] += Math.exp(-d * d) * amp * (foot ? -1 : 1) * 15; } if (r > peak || peakT <= 0) peak = r; peakT = 1.1; if (hot) loud = 1; }
  function drawString(dt, mask) { const w = str.width, h = str.height, u = dpr, mid = h / 2; for (let k = 0; k < 4; k++) { for (let i = 1; i < NN - 1; i++) v[i] += ((y[i - 1] + y[i + 1] - 2 * y[i]) * 900 - y[i] * 60 - v[i] * 5.5) * Math.min(dt, .033) / 4; for (let i = 1; i < NN - 1; i++) y[i] = clamp(y[i] + v[i] * Math.min(dt, .033) / 4, -1.3, 1.3); }
    sg.clearRect(0, 0, w, h); hum += (mask - hum) * Math.min(1, dt * 5); if (hum > .06) { sg.fillStyle = 'rgba(201,214,200,.30)'; const bh = hum * h * .95; sg.beginPath(); for (let i = 0; i <= 30; i++) sg.lineTo(i / 30 * w, mid - bh / 2 - Math.sin(i * 2.3 + last * 9) * hum * 2 * u); for (let i = 30; i >= 0; i--) sg.lineTo(i / 30 * w, mid + bh / 2 + Math.sin(i * 1.9 - last * 8) * hum * 2 * u); sg.fill(); }
    const wave = () => { sg.beginPath(); for (let i = 0; i < NN; i++) { const a = i / (NN - 1) * w, b = mid + y[i] * h * .42; i ? sg.lineTo(a, b) : sg.moveTo(a, b); } sg.stroke(); }; sg.lineJoin = 'round'; sg.strokeStyle = HALO; sg.lineWidth = 5 * u; wave(); sg.strokeStyle = loud > .05 ? SIGNAL : LIGHT; sg.lineWidth = (2 + loud * 1.2) * u; wave(); for (const a of [2 * u, w - 2 * u]) { sg.fillStyle = LIGHT; sg.fillRect(a - 1.5 * u, mid - 5 * u, 3 * u, 10 * u); } loud = Math.max(0, loud - dt * 1.6); }

  // Suspicion, by direction. An ear that fills while it wonders; three claws once it knows.
  function drawEars(S, dt) { const w = ears.width, R = w * .37, u = dpr; eg.clearRect(0, 0, w, w); eg.save(); eg.translate(w / 2, w / 2); eg.lineCap = 'round'; const p = S.player;
    for (const a of S.animals) { let e = ear.get(a.id); if (!e) ear.set(a.id, e = { a: spring(0, { k: 160, c: 17 }), hunt: spring(0, { k: 340, c: 15 }), ang: spring(0, { k: 260, c: 28 }), on: 0 }); const hunting = a.mode === 'chase' || a.mode === 'growl' || a.mode === 'coil', live = S.phase === 'play' && (a.awareness > .07 || hunting) && a.mode !== 'eat'; e.a.to = live ? clamp(a.awareness, 0, 1) : 0; e.hunt.to = live && hunting ? 1 : 0; const t = -wrap(Math.atan2(a.x - p.x, a.z - p.z) - p.yaw); if (e.a.v < .03) e.ang.set(t); e.ang.to = e.ang.v + wrap(t - e.ang.v); e.ang.step(dt); if (e.hunt.to && !e.was) { e.a.kick(5); buzz([18, 40, 18]); } e.was = e.hunt.to; const f = clamp(e.a.step(dt), 0, 1.25), hk = clamp(e.hunt.step(dt), 0, 1.3); e.on += ((live ? 1 : 0) - e.on) * Math.min(1, dt * 7); if (e.on < .02) continue;
      eg.save(); eg.rotate(e.ang.v); eg.globalAlpha = e.on; const beat = hk > .2 && !isStill() ? 1 + Math.sin(S.t * 13) * .05 : 1;
      if (hk < .55) { const span = mix(.09, .3, f), th = mix(4, 21, f) * u * (1 - hk), lens = (k, m) => { const s = span * k, r0 = R, n = 14; eg.beginPath(); for (let i = 0; i <= n; i++) { const q = -s + 2 * s * i / n; eg.lineTo(Math.sin(q) * r0, -Math.cos(q) * r0); } for (let i = n; i >= 0; i--) { const q = -s + 2 * s * i / n, rr = r0 - th * m * Math.cos(q / s * Math.PI / 2) ** .8; eg.lineTo(Math.sin(q) * rr, -Math.cos(q) * rr); } eg.closePath(); };
        lens(1.12, 1); eg.lineWidth = 5 * u; eg.strokeStyle = HALO; eg.stroke(); eg.fillStyle = 'rgba(12,24,18,.42)'; eg.fill(); lens(1.12, 1); eg.lineWidth = 1.8 * u; eg.strokeStyle = LIGHT; eg.stroke(); lens(.2 + f * .92, clamp((f - .05) * 1.05, 0, 1)); eg.fillStyle = a.awareness >= .6 ? SIGNAL : LIGHT; eg.fill(); }
      if (hk > .12) for (let i = -1; i < 2; i++) { const o = i * .105 * hk, len = (i ? 46 : 60) * u * hk * beat, wd = 7.5 * u * hk, sl = .055; const P = (r, q) => [Math.sin(o + q) * r, -Math.cos(o + q) * r], r1 = R + 10 * u, r0 = r1 - len; const claw = () => { eg.beginPath(); eg.moveTo(...P(r0, -sl)); eg.quadraticCurveTo(...P((r0 + r1) / 2, -sl * .1 - wd / R * .8), ...P(r1, sl * .6)); eg.quadraticCurveTo(...P((r0 + r1) / 2, sl * .1 + wd / R * .9), ...P(r0, -sl)); }; claw(); eg.strokeStyle = HALO; eg.lineWidth = 5 * u; eg.stroke(); claw(); eg.fillStyle = SIGNAL; eg.fill(); }
      if (f > .3) { const out = 17 + Math.abs(Math.sin(e.ang.v)) * (a.species.length * 3.6 + 2) + Math.min(1, hk) * 8, rr = R + (W < 520 ? -out - 14 - hk * 36 : out) * u; eg.save(); eg.translate(0, -rr); eg.rotate(-e.ang.v); eg.font = `600 ${13 * u}px Asap, sans-serif`; eg.textAlign = 'center'; eg.textBaseline = 'middle'; eg.lineWidth = 4 * u; eg.strokeStyle = HALO; eg.globalAlpha = e.on * clamp((f - .3) * 6, 0, 1); eg.strokeText(a.species, 0, 0); eg.fillStyle = LIGHT; eg.fillText(a.species, 0, 0); eg.restore(); } eg.restore(); }
    eg.restore(); }

  // World point to screen, for a three.js camera or anything with project(x, y, z).
  function project(cam, x, y2, z) { if (!cam) return null; if (cam.project) return cam.project(x, y2, z); const m = cam.matrixWorldInverse?.elements, q = cam.projectionMatrix?.elements; if (!m || !q) return null; const X = m[0] * x + m[4] * y2 + m[8] * z + m[12], Y = m[1] * x + m[5] * y2 + m[9] * z + m[13], Z = m[2] * x + m[6] * y2 + m[10] * z + m[14], w = -Z; if (w < .05) return null; return { x: (q[0] * X + q[8] * Z + w) / w / 2 * W, y: (1 - (q[5] * Y + q[9] * Z) / w) / 2 * HH, s: q[5] * HH / 2 / w }; }

  function drawArc(S, cam) { const on = S.arc && S.phase === 'play'; arc.classList.toggle('on', !!on); if (!on) return; let d = '', pen = false; for (const p of S.arc) { const q = project(cam, p.x, p.y, p.z); if (!q) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`; pen = true; } arc.children[0].setAttribute('d', d); arc.children[1].setAttribute('d', d); const l = S.arcLand, q = l && project(cam, l.x, l.y, l.z), ring = arc.children[2]; if (q) { ring.setAttribute('cx', q.x); ring.setAttribute('cy', q.y); const rx = clamp(q.s * .55, 6, 60); ring.setAttribute('rx', rx); ring.setAttribute('ry', rx * .36); ring.style.display = ''; } else ring.style.display = 'none'; }

  function drawEchoes(S, cam) { const on = S.player.listening > .3 && S.phase === 'play'; for (const a of S.animals) { let e = echoes.children[a.id]; if (!e) { e = el('i', '', '<b></b><b></b><b></b>'); echoes.append(e); } const s = a.sensed, q = on && s && s.age < 1 ? project(cam, a.view.x, a.view.y + .6, a.view.z) : null, vis = q && q.x > -40 && q.x < W + 40; e.classList.toggle('on', !!vis); if (vis) { e.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) scale(${clamp(q.s / 60, .45, 2.2).toFixed(2)})`; e.classList.toggle('hot', a.awareness > .6); } } }

  function say(text, hold = 3.2, key) { if (key) { if (hush[key]) return; hush[key] = 1; } if (!text) return; caption.innerHTML = text; capT = hold; shown = text; caption.classList.remove('on'); void caption.offsetWidth; caption.classList.add('on'); }
  const touch = () => document.documentElement.dataset.device === 'touch', key = (k, t) => touch() ? '' : `<kbd>${k}</kbd> `;

  /** Give it every event the game drains. */
  function event(e) {
    switch (e.type) {
      case 'noise': if (e.own) pluck(e.radius, e.kind === 'step' ? prevState.foot : Math.random() < .5, e.heard); break;
      case 'flash': say('Lightning. Count two, then nobody can hear you.', 2.6, hush.flash > 2 ? 'flashx' : null); hush.flash = (hush.flash || 0) + 1; break;
      case 'thunder': if ((hush.th = (hush.th || 0) + 1) < 4) say('Thunder. Five free seconds.', 3); root.classList.add('thunder'); setTimeout(() => root.classList.remove('thunder'), e.cover * 1000); break;
      case 'twig': say('Twig.', 1.3); break;
      case 'winded': say('Out of breath.', 1.6); break;
      case 'hidden': e.roots ? say('You are a root.', 1.8, 'root') : say('You are a thicket.', 1.8, 'hid'); break;
      case 'pickup': if (e.kind === 'part') { const i = partEls.findIndex(p => p.dataset.id === e.id); partSp[i]?.kick(9); say(`Got the ${parts[e.id]}. It rattles a bit.`, 2.8); buzz(30); } else say(e.sack ? 'Someone’s pebbles. Yours now.' : 'Pebbles.', e.sack ? 2.4 : 1.2); break;
      case 'partFitted': { const i = partEls.findIndex(p => p.dataset.id === e.id); partSp[i]?.kick(9); say(e.left ? `Fitted. ${e.left} to go.` : 'All in. The engine is not going to be quiet about it.', 3); buzz(30); break; }
      case 'found': { find.children[0].textContent = e.name; find.children[2].textContent = `${e.n} of ${e.of}`; find.children[3].textContent = e.gift || ''; find.classList.remove('on'); void find.offsetWidth; find.classList.add('on'); findT = 5; if (capT > 0) { capT = 0; caption.classList.remove('on'); } if (!isStill()) { stampSp[e.id] = spring(2.6, { k: 420, c: 19 }); stampSp[e.id].to = 1; } buzz([10, 60, 26]); break; }
      case 'lookout': if (findT <= 0) say(hush.look ? `All ${e.n} of them.` : 'From up here you can see everyone.', 3); hush.look = 1; break;
      case 'land': if (e.drop > 1 && !e.wet) say('Thud.', 1.2); if (e.drop > .8) buzz(18); break;
      case 'engine': say('Everyone heard that. Eight seconds.', 4); break;
      case 'heard': if (e.own && !e.said) say({ caiman: 'Something in the water turned.', anaconda: 'Something close felt that.' }[e.species] || `A ${e.species} heard that.`, 2); break;
      case 'lost': say('It lost you. Stay lost.', 2); break;
      case 'respawn': say('Again, more quietly.', 2.4); break;
      case 'resize': size(); break;
    }
  }

  function update(S, cam, dtIn) {
    const now = performance.now() / 1000, dt = clamp(dtIn ?? now - last, .001, .1); last = now; if (!W) size(); const p = S.player; prevState.foot = p.foot;
    root.classList.toggle('off', !seen || S.phase !== 'play');
    // map
    sp.r.step(dt); sp.scale.step(dt); const whole = zoom === 2, r = sp.r.v; sp.turn.to = whole ? 1 : 0; const tk = clamp(sp.turn.step(dt), 0, 1), open = clamp((r - small) / Math.max(1, big() - small), 0, 1.05), size2 = Math.ceil((r + 6) * 2);
    if (++mapSkip % (open > .02 && open < .98 ? 1 : 2) === 0 || !mapC.width) { const px = Math.round(size2 * dpr); if (mapC.width !== px) { mapC.width = mapC.height = px; mapC.style.width = mapC.style.height = size2 + 'px'; } mg.clearRect(0, 0, px, px); const yaw = p.yaw + wrap(Math.PI - p.yaw) * tk; drawMap(mg, layout, S, { cx: px / 2, cy: px / 2, r: r * dpr, scale: sp.scale.v * dpr, unit: dpr * (W < 520 || HH < 460 ? .86 : 1), yaw, x: p.view.x * (1 - tk), z: p.view.z * (1 - tk), square: open, now, pins: zoom > 0, stamp }); }
    for (const k in stampSp) { stamp[k] = Math.max(.2, stampSp[k].step(dt)); if (Math.abs(stamp[k] - 1) < .002 && Math.abs(stampSp[k].s) < .01) { delete stampSp[k]; delete stamp[k]; } } if (findT > 0 && (findT -= dt) <= 0) find.classList.remove('on');
    // sound row
    drawString(dt, S.weather.mask || 0); peakT -= dt; sp.metre.to = peakT > 0 ? peak : 0; metres.textContent = Math.max(0, Math.round(sp.metre.step(dt)));
    sp.eye.to = p.hidden ? 0 : .25 + p.exposure * .85; const o = Math.max(0, sp.eye.step(dt)), top = 14 - o * 13, bot = 14 + o * 11, d = `M2 14Q20 ${top} 38 14Q20 ${bot} 2 14Z`; if (d !== prevState.eye) { prevState.eye = d; $('.eye-lid').setAttribute('d', d); $('#eyeclip path').setAttribute('d', d); $('.eye-lash').setAttribute('d', o < .12 ? 'M8 17.500l-2 4M16 19l-.8 4.400M24 19l.8 4.400M32 17.500l2 4' : ''); } if (prevState.hid !== p.hidden) { prevState.hid = p.hidden; root.classList.toggle('hidden-now', p.hidden); }
    // goal
    const g = S.objective; if (g) { const txt = g.text; if (prevState.goal !== txt) { prevState.goal = txt; $('.goal-text').textContent = txt; $('.goal').classList.remove('fresh'); void $('.goal').offsetWidth; $('.goal').classList.add('fresh'); } const m = Math.round(g.dist); if (m !== prevState.dist) { prevState.dist = m; $('.goal-dist b').textContent = m; } const t = -wrap(Math.atan2(g.x - p.x, g.z - p.z) - p.yaw); sp.needle.to = sp.needle.v + wrap(t - sp.needle.v); $('.needle').style.transform = `rotate(${sp.needle.step(dt).toFixed(3)}rad)`; }
    S.items.forEach((it, i) => { const e = partEls[i], s = partSp[i], k = it.fitted ? 'fitted' : it.taken ? 'carried' : 'missing'; if (e.dataset.is !== k) e.dataset.is = k; const q = s.step(dt); e.style.transform = Math.abs(q - 1) > .002 ? `scale(${q.toFixed(3)}) rotate(${((q - 1) * 30).toFixed(1)}deg)` : ''; });
    // stones and breath
    if (p.stones !== prevStones) { stoneSp[Math.max(p.stones, prevStones) - 1]?.kick(p.stones > prevStones ? 9 : -6); prevStones = p.stones; } stones.forEach((e, i) => { const s = stoneSp[i]; s.to = i < p.stones ? 1 : .34; const q = s.step(dt); if (Math.abs(q - (e._q || 0)) > .003) { e._q = q; e.style.transform = `scale(${q.toFixed(3)})`; e.style.opacity = i < p.stones ? 1 : .5; } });
    sp.breath.to = p.stamina < .985 ? 1 : 0; const bk = clamp(sp.breath.step(dt), 0, 1); const br = $('.breath'); br.style.opacity = bk.toFixed(2); if (bk > .01) { const wob = p.winded ? Math.sin(now * 14) * 1.6 : 0, x2 = 3 + 114 * p.stamina; $('.breath-left').setAttribute('d', `M3 5Q${(3 + x2) / 2} ${5 + wob * 2} ${x2} 5`); br.classList.toggle('winded', p.winded); }
    // hold to do
    const it = p.interact; sp.act.to = it && S.phase === 'play' ? 1 : 0; const q = Math.max(0, sp.act.step(dt)); act.style.opacity = clamp(q * 1.4, 0, 1).toFixed(2); act.style.transform = `translateX(-50%) scale(${(.7 + q * .3 - (it?.progress || 0) * .07).toFixed(3)})`; if (it) { if (prevState.act !== it.label) act.querySelector('span').textContent = prevState.act = it.label; $('.act-ring').style.strokeDashoffset = 100 - it.progress * 100; } if (S.engineOn && S.engine < 1) root.style.setProperty('--engine', S.engine.toFixed(3)); root.classList.toggle('engine', S.engineOn && S.engine < 1);
    drawEars(S, dt); drawArc(S, cam); drawEchoes(S, cam); root.classList.toggle('listening', p.listening > .3);
    if (capT > 0 && (capT -= dt) <= 0) caption.classList.remove('on');
    // two nudges, each given once, only when they are true
    if (S.phase === 'play') { if (p.surface === 'litter' && p.gait === 'walk' && S.t > 14) say('Dry leaves. Moss is quieter.', 3, 'litter'); if (S.animals.some(a => a.mode === 'investigate' && Math.hypot(a.x - p.x, a.z - p.z) < 26 && a.dist < 40)) say(touch() ? 'It is coming to look. Crouch in the hatched bushes.' : `It is coming to look. ${key('C')}and into the hatched bushes.`, 4, 'hide'); if (S.t > 6 && p.speed === 0 && S.t < 60) say(touch() ? 'Hold the ear to listen.' : `Hold ${key('Space')}to listen.`, 3.5, 'listen'); }
  }
  addEventListener('resize', size); const ro = new ResizeObserver(size); ro.observe(root); baseMap(layout); size();
  return { update, event, say, get visible() { return seen; }, set visible(v) { seen = !!v; root.classList.toggle('off', !v); }, cycleMap: cycle, get zoom() { return ZOOMS[zoom]; }, setMuted(b) { root.classList.toggle('muted', b); root.querySelector('[data-do=mute]').setAttribute('aria-pressed', b); }, resize: size, reset() { hush = {}; findT = 0; find.classList.remove('on'); for (const k in stamp) { delete stamp[k]; delete stampSp[k]; } caption.classList.remove('on'); if (zoom === 2) cycle(0); }, dispose() { ro.disconnect(); removeEventListener('resize', size); root.innerHTML = ''; } };
}
export { INK, PAPER, SIGNAL };
