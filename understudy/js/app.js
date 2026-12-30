import { DT, at, clamp, duration, edit, features, lerp, resample, speeds, spring, trimStill } from './motion.js';
import { ACTORS, NAMES, note, perform, review } from './cast.js';
import { direct, title } from './lines.js';
import { build, verdict } from './exporter.js';
import { TAKES } from './takes.js';
import { Puppet } from './puppets.js';
import { Theatre } from './theatre.js';
import { ACTS } from './scenery.js';
import { makePit } from './audio.js';

const $ = id => document.getElementById(id), hot = window.claude?.hot;
const RM = matchMedia('(prefers-reduced-motion: reduce)');
// Whatever was in the drawer: keep the parts that are a poster, rebuild the rest, throw out what cannot perform.
const mend = (p, i = 0, inner = false) => {
  const N = Number.isFinite, num = (v, d, a, b) => (N(v) ? clamp(v, a, b) : d); if (!p || !Array.isArray(p.samples)) return null; let t = -1;
  const samples = p.samples.slice(0, 4000).filter(q => q && N(q.t) && N(q.x) && N(q.y) && Math.abs(q.x) < 1e4 && Math.abs(q.y) < 1e4 && q.t > t && q.t < 60 && ((t = q.t), true)); if (samples.length < 3 || samples.at(-1).t - samples[0].t < 0.05 || features(resample(samples)).extent < 12) return null;
  const e = p.edit || {}, from = num(e.from, 0, 0, 0.9), q = p.partner, mate = !inner && q && ACTORS.includes(q.who) ? mend(q.take, 0, true) : null;
  return { id: typeof p.id === 'string' && !p.id.startsWith('p-') ? p.id : 'm-mended-' + i, title: typeof p.title === 'string' ? p.title.slice(0, 40) : 'Untitled', hue: Math.floor(num(p.hue, 0, 0, 4)), x0: num(p.x0, 0.3, 0, 1), samples, edit: { from, to: num(e.to, 1, from + 0.06, 1), stretch: num(e.stretch, 1, 0.3, 4), steady: num(e.steady, 0, 0, 0.12) }, partner: mate ? { take: mate, edit: mend({ ...q.take, edit: q.edit }, 0, true).edit, who: q.who } : null };
};
const store = { get() { try { const v = JSON.parse(localStorage.getItem('understudy.posters')); return Array.isArray(v) ? v.map((p, i) => mend(p, i)).filter(Boolean).slice(0, 24) : []; } catch { return []; } }, set(v) { try { localStorage.setItem('understudy.posters', JSON.stringify(v)); return true; } catch { return false; } } };
const pit = makePit(), T0 = { from: 0, to: 1, stretch: 1, steady: 0 };

function start(saved = {}) {
  const S = { take: TAKES[0], edit: { ...T0 }, who: 'company', act: 0, partner: null, muted: false, mine: store.get(), costume: 'toast', mode: 'auto', tol: 55, runner: 'take', shop: false, loop: false, played: false, ...saved };
  const th = new Theatre($('stage')); th.act = S.act;
  const P = { ham: [new Puppet('ham')], shy: [new Puppet('shy')], pro: [new Puppet('pro')], drunk: [new Puppet('drunk')], chorus: [0, 1, 2].map(i => new Puppet('chorus', i)) }, all = Object.values(P).flat();
  let raw, cur, feat, sp, plan = [], dur = 1, len = 2, T = -0.3, playing = false, scrubbing = false, rec = null, armed = false, attract = !S.played && !RM.matches, wait = 0, done = {}, open = RM.matches ? 1 : 0, openTo = 1, ropeDrag = null, changing = 0, now = 0, last = 0, tag = S.played ? 0 : 1, xp = null, kb = { x: 0, y: 0, vx: 0, vy: 0, keys: new Set(), idle: 0 }, domain = 2, liveSpeed = 0, pickN = 0, encore = true;
  const other = () => (S.partner ? S.partner.who : null), lead = () => (S.who === 'company' ? 'pro' : S.who);

  // ---------- the take and who does what with it
  function derive() {
    raw = resample(S.take.samples); cur = edit(raw, S.edit); feat = features(cur); sp = speeds(edit(raw, { ...S.edit, from: 0, to: 1 })); dur = duration(cur);
    cast(); drawRail(); if (S.shop) drawShop();
  }
  function cast(onlyPartner = false) {
    plan = []; if (!th.G || !cur) return; const { x0, x1 } = th.G, ow = x1 - x0, calm = RM.matches ? 0.35 : 1, tight = ow < 640, small = tight ? 0.86 : clamp(ow / 900, 0.72, 1);
    const box = s => { const a = Math.min(...s.x), b = Math.max(...s.x), c = Math.min(...s.y), d = Math.max(...s.y); return { cx: (a + b) / 2, w: b - a, h: d - c, low: d, a, b }; };
    const add = (who, s, cx, k, fl, sc, absolute) => { const B = box(s); P[who].forEach((p, i) => { const o = perform(who, s, i), n = P[who].length, off = (i - (n - 1) / 2) * (S.who === 'company' ? (tight ? 34 : 40) * small : 72 * sc) , mid = cx + off - (absolute ? 0 : B.cx * k); plan.push({ who, p, o, k, mid, low: B.low, floor: fl + (n > 1 ? i * 7 - 7 : 0), scale: sc, rev: review(o, s) }); }); };
    const duo = S.partner;
    if (duo) {
      const ps = edit(resample(duo.take.samples), duo.edit), put = (who, s, frac, fl) => { const B = box(s), k = Math.min(1, (ow - 120) / Math.max(1, B.w), 170 / Math.max(1, B.h)) * calm, x = clamp(x0 + frac * ow, x0 + 60 - B.a * k, x1 - 60 - B.b * k); add(who, s, x, k, fl, small * 1.08, true); };
      put(duo.who, ps, duo.take.x0 ?? 0.2, 508); if (!onlyPartner) put(S.who === 'company' || S.who === duo.who ? (duo.who === 'shy' ? 'ham' : 'shy') : S.who, cur, S.take.x0 ?? 0.6, 540);
      len = Math.max(onlyPartner ? 0 : dur, duration(ps)) + 1.4;
    } else if (S.who === 'company') {
      const B = box(cur), k = Math.min(0.9, (ow * (tight ? 0.2 : 0.24)) / Math.max(1, B.w), 185 / Math.max(1, B.h)) * calm; 
      // A narrow stage gets two rows, tall ones at the back, instead of one row of small people.
      if (tight) [['shy', -0.13, 474, 0.92], ['pro', 0.11, 470, 0.92], ['drunk', -0.27, 540, 1], ['chorus', -0.03, 546, 1.04], ['ham', 0.23, 534, 1]].forEach(([w, u, fl, z]) => add(w, cur, th.G.W / 2 + u * ow, k, fl, small * z));
      else ['shy', 'drunk', 'pro', 'chorus', 'ham'].forEach((w, i) => add(w, cur, th.G.W / 2 + [-2, -1.03, -0.08, 0.84, 1.66][i] * ow * 0.138, k, [498, 534, 494, 528, 512][i], small * 0.94)); len = dur + 1.4;
    } else { const B = box(cur), k = Math.min(1, (ow - (S.who === 'chorus' ? 300 : 170) * small) / Math.max(1, B.w), 128 / Math.max(1, B.h)) * calm; add(S.who, cur, th.G.W / 2, k, 522, small * 1.2); len = dur + 1.4; }
    for (const p of all) { const q = plan.find(z => z.p === p), was = p.on; p.on = !!q && !S.shop; if (q) { p.floor = q.floor; if (!p.pts) p.scale = q.scale; if (!was && p.on && p.fly > 0.8 && S.who !== 'company' && !S.partner && now > 1) { p.trap = 1; p.fly = 0; p.fv = 0; p.pts = null; p.scale = q.scale; p.x = pos(q, 0)[0]; th.fv += 9; pit.trap(); } } }
  }
  const pos = (q, t) => { const i = Math.max(0, t) / q.o.dt; return [q.mid + at(q.o.x, i) * q.k, (at(q.o.y, i) - q.low) * q.k]; };

  function perf(first = true) {
    if (S.shop) { runCostume(); T = -0.02; playing = true; done = {}; return; }
    T = -0.28; playing = true; done = {}; encore = first; for (const q of plan) { const [x, y] = pos(q, 0); q.p.offx = q.p.pts ? q.p.x - x : 0; q.p.offy = q.p.pts ? q.p.ty - y || 0 : 0; q.p.bowT = 0; }
  }
  function say(line) { const c = $('cue'); if (c.textContent !== line) c.textContent = line; }
  function speak() { say(direct(feat, pickN)); }
  function tellNote() {
    const n = $('note'), who = S.who, act = ACTS[S.act].name; n.textContent = '';
    if (S.partner) { n.textContent = `${NAMES[plan[0]?.who]} plays your first hand, ${NAMES[plan.at(-1)?.who].replace('The', 'the')} plays your second.`; return; }
    if (who === 'company') { n.textContent = `${act}. One take, five readings. The dots on the floor are evenly spaced in time, so gaps are speed.`; return; }
    const b = document.createElement('b'), q = plan.find(z => z.who === who); b.textContent = NAMES[who] + '. '; n.append(b, q ? note(who, q.o, cur) : '');
  }
  function setTake(t, ed = T0) { S.take = t; S.edit = { ...T0, ...ed }; $('steady').value = (S.edit.steady / 0.12) * 100; domain = 0; pickN = t.samples.length; derive(); speak(); tellNote(); posters(); }
  const touch = () => { attract = false; S.played = true; };

  // ---------- recording
  function begin(x, y, t, how) {
    touch(); pit.wake(); tag = Math.min(tag, 1); if (S.shop) { cast(); } rec = { P: [{ t, x, y }], how, x0: (x - th.G.x0) / (th.G.x1 - th.G.x0) }; kb.x = x; kb.y = y; kb.idle = 0;
    if (armed) { cast(true); T = 0; playing = true; done = {}; for (const q of plan) q.p.offx = q.p.offy = 0; } else playing = false; say(armed ? 'Go. They can see you.' : 'Watching.');
  }
  function move(x, y, t) { const l = rec.P[rec.P.length - 1]; if (t <= l.t) return; liveSpeed = lerp(liveSpeed, Math.hypot(x - l.x, y - l.y) / (t - l.t), 0.4); rec.hv = (x - l.x) / (t - l.t); rec.P.push({ t, x, y }); if (rec.P.length > 2400) end(t); }
  function end(t) {
    const r = rec; rec = null; liveSpeed = 0; if (!r) return; const l = r.P[r.P.length - 1]; if (t - l.t > 0.02) r.P.push({ t, x: l.x, y: l.y }); const a = r.P[0];
    const P2 = trimStill(r.P).map(p => ({ t: +(p.t - a.t).toFixed(4), x: +(p.x - a.x).toFixed(1), y: +(p.y - a.y).toFixed(1) })), f = features(resample(P2));
    if (f.extent < 12) { say(direct(f, pickN++)); pit.cough(); cast(); if (armed) say('The second part needs a motion, not a tap.'); return; }
    tag = 0; const tk = { id: 'live-' + Date.now(), title: '', samples: P2, x0: r.x0, hue: (P2.length * 7) % 5 }; tk.title = title(f, P2.length); if (!armed) S.partner = null; const was = armed; arm(false, true); setTake(tk); if (was) { cast(); say(`A scene. ${direct(feat, pickN)}`); tellNote(); } perf();
  }
  function arm(on, keep) { armed = on; $('duet').setAttribute('aria-pressed', on || !!S.partner); $('duet').textContent = S.partner && !on ? 'End the scene' : on ? 'Never mind' : 'Two-hander'; if (!keep) { cast(); tellNote(); } }

  // ---------- loop
  let acc = 0;
  function frame(ms) {
    requestAnimationFrame(frame); const n = ms / 1000, dt = Math.min(0.1, Math.max(0, n - last)); last = n; now += dt; if (!th.G) return;
    // curtain
    if (!ropeDrag) { if (RM.matches) open = openTo; else open += clamp(openTo - open, -dt * 1.5, dt * (now < 3 ? 0.95 : 1.2)); th.pull += (0 - th.pull) * (1 - Math.exp(-dt * 9)); }
    if (changing && open < 0.02) { changing += dt; if (changing > 1.35) { changing = 0; S.act = th.act = (S.act + 1) % ACTS.length; th.paint(); openTo = 1; pit.swish(); tellNote(); if (!playing) perf(); else T = -0.4; } }
    if (rec && rec.how !== 'ptr') keys(dt, n);
    // performance clock
    if (playing && !scrubbing) {
      const was = T; T += dt; const cross = (k, t) => T >= t && !done[k] && (done[k] = 1);
      if (!S.shop) { plan.forEach((q, i) => { if (cross('a' + i, Math.min(q.rev.arrives, len - 0.2))) pit.pluck([0, 2, 4, 5, 6, 7, 3][i], 0.2); }); if (T >= 0 && was < 0) pit.creak(0.3); }
      if (feat.impact > 0.5 && !rec && cross('slam', dur)) { pit.timpani(1); if (!RM.matches) th.thump(1); }
      if (!rec && T > len - 0.55 && cross('clap', 0)) { if (encore && !S.shop && !(attract && now > 40)) { const lv = S.partner ? 1 : clamp(0.16 + feat.peak / 5200 + (feat.hesitation ? 0.18 : 0) + feat.overshoot, 0.15, 0.7); th.clap = 0.9 + lv * 2.4; pit.applause(lv); if (S.partner && !RM.matches) th.throwRoses(14); if (!S.loop) plan.forEach((q, i) => (q.p.bowT = 1.1 + (q.who === 'ham' ? 0.7 : 0) + i * 0.07)); if (Math.random() < 0.25) setTimeout(() => pit.cough(), 2600); } }
      if (T > len + (S.shop ? -1 : 0)) { if (rec) playing = false; else if (S.loop) perf(false); else { playing = false; T = dur; wait = 1.5; } }
    }
    if (attract && !playing && !rec && open > 0.9 && (wait -= dt) < 0) { const i = TAKES.indexOf(S.take); setTake(TAKES[(i + 1) % TAKES.length]); perf(); }
    // music follows whoever is moving
    let v = rec ? liveSpeed / 1700 : 0; if (rec) liveSpeed *= Math.exp(-dt * 9); else if (playing && T > 0 && T < dur) v = at(speeds1(), T / cur.dt) / 1700; pit.strings(Math.min(1.2, v));
    // bodies
    acc = Math.min(acc + dt, 0.1); const steps = Math.floor(acc / DT); acc -= steps * DT; const tt = T;
    for (let s = 1; s <= steps; s++) {
      const t = tt - (steps - s) * DT; th.step(DT, now, { rec, playing });
      th.curtain.step(DT, open, rec ? (rec.hv || 0) * 1.2 : 0, rec ? kb.x : 0, now);
      for (const q of plan) { const p = q.p; let [x, y] = pos(q, playing && !scrubbing ? t : T); p.offx = (p.offx || 0) * Math.exp(-DT * 13); p.offy = (p.offy || 0) * Math.exp(-DT * 13); x += p.offx; y += p.offy; p.ty = y; p.tx = x; p.scale += (q.scale - p.scale) * 0.08; p.bowT = Math.max(0, (p.bowT || 0) - DT); const bw = p.bowT > 0.45 ? 1 : 0; p.bow += (bw - p.bow) * (1 - Math.exp(-DT * 9)); p.step(DT, x, y, now, true); }
      for (const p of all) if (p.pts && p.fly < 1.05 && !plan.some(q => q.p === p)) p.step(DT, p.x, p.ty || 0, now, false);
      for (const r of th.roses) r.t += DT;
    }
    th.roses = th.roses.filter(r => r.t < 6); let st = 0; for (const p of all) { st = Math.max(st, p.steps); p.steps = 0; } if (st > 0.25 && plan.length) pit.step(st);
    const L = plan.find(q => q.who === lead()) || plan[0]; let sx = th.G.W / 2, sy = 400; if (rec) { sx = kb.x; sy = kb.y; } else if (S.partner && plan.length > 1) { sx = (plan[0].p.x + plan.at(-1).p.x) / 2; } else if (L && S.who !== 'company') { sx = L.p.x; sy = L.p.y - 20; }
    const e = 1 - Math.exp(-dt * 6); th.spot.x += (sx - th.spot.x) * e; th.spot.y += (sy - th.spot.y) * e;
    for (const p of all) if (p.pts) { const o = S.partner && plan.length > 1 ? plan.find(q => q.p !== p) : null; rec ? p.look_at(kb.x, kb.y) : o && playing ? p.look_at(o.p.x, o.p.y - 60) : p.look_at(p.x + p.vx * 0.6 + th.px * 90, p.y - 40 + (th.clap > 0 ? 300 : 20) ); }
    const chalk = S.shop || rec && !armed ? [] : plan.map(q => { if (!q.dots) { q.dots = []; const N = Math.ceil((dur + 0.9) * 15); for (let i = 0; i <= N; i++) q.dots.push(pos(q, i / 15)[0]); } return { pts: q.dots, every: 1 / 15, t: T, y: q.floor, col: q.p.look.trim }; });
    if (tag > 0 && S.played) tag = Math.max(0, tag - dt * 4);
    th.draw({ puppets: all, rec, playing, chalk, mood: rec ? 1 : th.clap > 0 ? 1 : 0, ...(rec ? { trail: rec.P, hand: { x: kb.x, y: kb.y, v: rec.hv || 0 } } : ghost()), tag: S.shop ? 0 : tag * clamp((now - 1.4) * 2, 0, 1) }, now);
    placeHead(); const r = th.ropeXY(); $('rope').style.transform = `translate(${r.x * th.s}px,${r.y * th.s}px)`;
  }
  // Until somebody plays, the opening takes are drawn in the air as they are performed: hand first, puppets after.
  let air = null, airOf = null;
  function ghost() {
    if (S.played || S.shop || !cur || !(RM.matches || playing) || open < 0.6) return {};
    if (airOf !== cur) { airOf = cur; const { W, x0, x1 } = th.G, X = cur.x, Y = cur.y, a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y), z = Math.min(1, ((x1 - x0) * 0.62) / Math.max(1, b - a), 120 / Math.max(1, d - c)); air = X.map((x, i) => ({ t: i * cur.dt, x: W / 2 + (x - (a + b) / 2) * z, y: 278 + (Y[i] - (c + d) / 2) * z })); }
    const n = RM.matches ? air.length : clamp(Math.ceil(T / cur.dt), 1, air.length), h = air[n - 1], p = air[Math.max(0, n - 4)]; return { trail: air.slice(0, n), hand: { x: h.x, y: h.y, v: n < air.length ? (h.x - p.x) / (3 * cur.dt) : 0 }, ink: RM.matches ? 1 : clamp((dur + 0.9 - T) * 2.5, 0, 1) };
  }
  let sc1 = null, scOf = null; const speeds1 = () => (scOf === cur ? sc1 : ((scOf = cur), (sc1 = speeds(cur))));

  // ---------- keyboard puppeteering: speed ramps while held, coasts when let go
  const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function keys(dt, n) {
    let ax = 0, ay = 0; for (const k of kb.keys) { ax += DIR[k][0]; ay += DIR[k][1]; } const { x0, x1 } = th.G; for (let i = 0, h = dt / 4; i < 4; i++) { kb.vx += (ax * 3400 - kb.vx * (ax ? 2 : 9)) * h; kb.vy += (ay * 3000 - kb.vy * (ay ? 2 : 9)) * h; kb.x += kb.vx * h; kb.y += kb.vy * h; }
    if (kb.x < x0 + 20 || kb.x > x1 - 20) { kb.x = clamp(kb.x, x0 + 20, x1 - 20); kb.vx = 0; } if (kb.y < 120 || kb.y > 530) { kb.y = clamp(kb.y, 120, 530); kb.vy = 0; }
    move(kb.x, kb.y, n); if (!rec) return; kb.idle = kb.keys.size || Math.hypot(kb.vx, kb.vy) > 14 ? 0 : kb.idle + dt; if (rec.how === 'arrow' && kb.idle > 0.55) end(n);
  }
  const cv = $('stage'), kbStart = how => { const { x0, x1 } = th.G; kb.vx = kb.vy = 0; begin(x0 + (x1 - x0) * (armed ? 0.75 : 0.25), 400, performance.now() / 1000, how); };
  cv.addEventListener('keydown', e => {
    if (DIR[e.key]) { e.preventDefault(); if (rec?.how === 'ptr') return; if (!rec) kbStart('arrow'); kb.keys.add(e.key); }
    else if (e.key === 'Enter') { e.preventDefault(); if (e.repeat) return; rec ? end(performance.now() / 1000) : (kbStart('enter'), say('Arrows to move. Enter when you are done.')); }
    else if (e.key === ' ') { e.preventDefault(); touch(); pit.wake(); perf(); } else if (e.key === 'Escape' && rec) { rec = null; kb.keys.clear(); cast(); speak(); }
  });
  addEventListener('keyup', e => kb.keys.delete(e.key)); addEventListener('blur', () => kb.keys.clear());
  cv.addEventListener('focus', () => { if (cv.matches(':focus-visible') && !rec) say('Hold an arrow key to move them. Let go to finish.'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { kb.keys.clear(); if (rec) end(performance.now() / 1000); pit.strings(0); } pit.sleep(document.hidden); });
  let pid = null;
  cv.addEventListener('pointerdown', e => { if (e.button || pid !== null) return; pid = e.pointerId; try { cv.setPointerCapture(pid); } catch {} const p = th.toStage(e); begin(p.x, p.y, e.timeStamp / 1000, 'ptr'); });
  cv.addEventListener('pointermove', e => { if (e.pointerId !== pid || rec?.how !== 'ptr') return; const l = e.getCoalescedEvents?.() || []; for (const c of l.length ? l : [e]) { if (!rec) break; const p = th.toStage(c); kb.x = p.x; kb.y = p.y; move(p.x, p.y, c.timeStamp / 1000); } });
  const up = e => { if (e.pointerId !== pid) return; pid = null; if (rec?.how === 'ptr') end(e.timeStamp / 1000); }; cv.addEventListener('pointerup', up); cv.addEventListener('lostpointercapture', up); cv.addEventListener('pointercancel', up);
  if (!RM.matches) addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { th.mx = (e.clientX / innerWidth - 0.5) * 2; th.my = (e.clientY / innerHeight - 0.5) * 2; } });

  // ---------- curtain rope
  const rope = $('rope'), nextAct = () => { touch(); if (changing) return; changing = 0.01; openTo = 0; pit.wake(); pit.swish(); };
  rope.addEventListener('pointerdown', e => { rope.setPointerCapture(e.pointerId); touch(); pit.wake(); ropeDrag = { y: e.clientY, d: 0, o: open }; });
  rope.addEventListener('pointermove', e => { if (!ropeDrag) return; const d = clamp((e.clientY - ropeDrag.y) / th.s, 0, 170); if (Math.abs(d - ropeDrag.d) > 5) pit.creak(d / 170); ropeDrag.d = d; th.pull = d; if (!changing) open = clamp(ropeDrag.o - d / 150, 0, 1); });
  const drop = () => { if (!ropeDrag) return; const d = ropeDrag.d; ropeDrag = null; if (d > 60 || d < 6) nextAct(); }; rope.addEventListener('pointerup', drop); rope.addEventListener('pointercancel', () => { ropeDrag = null; });
  rope.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) nextAct(); } });

  // ---------- the rail
  const line = $('line'), H = { in: line.querySelector('.in'), out: line.querySelector('.out'), knot: line.querySelector('.knot'), head: line.querySelector('.head') }, PAD = 34; let full = 1, Wd = 600;
  const X = t => PAD + (t / domain) * (Wd - PAD * 2 - 36);
  function drawRail(fix) {
    full = duration(raw) * S.edit.stretch; if (!domain || (!fix && (full > domain || full < domain * 0.4))) domain = Math.max(0.9, full * 1.3); Wd = line.clientWidth || 600; const n = sp.length - 1, pk = Math.max(...sp, 1), a = X(S.edit.from * full), b = X(S.edit.to * full), y0 = 28, hgt = 60; let hill = ''; const N = Math.min(240, n);
    for (let i = 0; i <= N; i++) hill += `L${X((i / N) * full).toFixed(1)} ${(y0 + 6 + (sp[Math.round((i / N) * n)] / pk) * hgt).toFixed(1)}`; const body = `M${X(0)} ${y0}${hill}L${X(full).toFixed(1)} ${y0}Z`; let tk = ''; for (let t = 0; t <= domain + 1e-6; t += 0.1) { const m = Math.round(t * 10) % 5 === 0; tk += `<path d="M${X(t).toFixed(1)} ${y0 - 4}v${m ? -9 : -5}" stroke="#3b1426" stroke-width="${m ? 2 : 1.2}"/>`; if (m) tk += `<text x="${X(t).toFixed(1)}" y="8" text-anchor="middle">${t.toFixed(1)}</text>`; }
    $('rope-svg').innerHTML = `<defs><clipPath id="cl"><rect x="${a}" y="0" width="${Math.max(0, b - a)}" height="140"/></clipPath></defs><g font-family="Rethink Sans" font-size="13" fill="#3b1426" font-weight="600">${tk}</g><path d="${body}" fill="#6db9a5"/><g clip-path="url(#cl)"><path d="${body}" transform="translate(3 5)" fill="rgba(59,20,38,.28)"/><path d="${body}" fill="#fff"/><path d="${body}" fill="none" stroke="#ff7a30" stroke-width="2.5"/></g><path d="M0 ${y0}H${Wd}" stroke="rgba(59,20,38,.3)" stroke-width="7" transform="translate(1 3)"/><path d="M0 ${y0}H${Wd}" stroke="#fff" stroke-width="7"/><path id="twist" d="M0 ${y0}H${Wd}" stroke="#d9a878" stroke-width="7" stroke-dasharray="2.5 7"/><path d="M${a} ${y0}V96M${b} ${y0}V96" stroke="#3b1426" stroke-width="2"/><g id="weight"><path d="M8 ${y0}V${y0 + 14}" stroke="#fff" stroke-width="3" transform="translate(0 0)"/><rect x="-2" y="${y0 + 12}" width="20" height="${10 + 10 * S.edit.stretch}" rx="3" fill="#3b1426"/><rect x="1" y="${y0 + 4}" width="14" height="8" fill="#3b1426"/></g>`;
    const put = (h, x, y, v, txt, min, max) => { h.style.left = x + 'px'; h.style.top = y + 'px'; h.setAttribute('aria-valuenow', v.toFixed(2)); h.setAttribute('aria-valuetext', txt); h.setAttribute('aria-valuemin', min); h.setAttribute('aria-valuemax', max); };
    put(H.in, a, 104, S.edit.from * full, `${(S.edit.from * full).toFixed(2)} seconds`, 0, full.toFixed(2)); put(H.out, b, 104, S.edit.to * full, `${(S.edit.to * full).toFixed(2)} seconds`, 0, full.toFixed(2)); put(H.knot, X(full) + 36, y0, S.edit.stretch, `${Math.round(S.edit.stretch * 100)}% of recorded length`, 0.3, 4); placeHead();
  }
  function placeHead() { const t = S.edit.from * full + clamp(T, 0, dur); H.head.style.left = X(t) + 'px'; H.head.style.top = '28px'; const w = document.getElementById('weight'); if (w) { w.setAttribute('transform', `translate(0 ${(clamp(T / dur, 0, 1) * 34).toFixed(1)})`); document.getElementById('twist').setAttribute('stroke-dashoffset', (-X(t) % 9.5).toFixed(1)); } H.head.setAttribute('aria-valuenow', clamp(T, 0, dur).toFixed(2)); H.head.setAttribute('aria-valuemax', dur.toFixed(2)); }
  let dirty = 0; const later = () => { if (!dirty) dirty = requestAnimationFrame(() => { dirty = 0; derive(); speak(); tellNote(); }); };
  function setHandle(k, t) {
    touch(); const E = S.edit; if (k === 'in') E.from = clamp(t / full, 0, E.to - 0.06); if (k === 'out') E.to = clamp(t / full, E.from + 0.06, 1); if (k === 'knot') E.stretch = clamp(t / duration(raw), 0.3, 4);
    if (k === 'head') { T = clamp(t - E.from * full, 0, dur); playing = false; if (S.shop) scrubCostume(); } else { playing = false; T = k === 'in' ? 0 : dur; later(); } pit.creak(clamp(t / 3, 0, 1));
  }
  for (const k in H) {
    const h = H[k]; let g = null; h.addEventListener('pointerdown', e => { h.setPointerCapture(e.pointerId); pit.wake(); g = e.clientX - line.getBoundingClientRect().left - parseFloat(h.style.left); scrubbing = true; domain = Math.max(domain, full * 1.25); });
    h.addEventListener('pointermove', e => { if (g === null) return; const x = e.clientX - line.getBoundingClientRect().left - g - (k === 'knot' ? 36 : 0); setHandle(k, clamp((x - PAD) / (Wd - PAD * 2 - 36), 0, 1) * domain); });
    const off = () => { if (g === null) return; g = null; scrubbing = false; if (k !== 'head') { if (dirty) { cancelAnimationFrame(dirty); dirty = 0; } domain = 0; derive(); perf(); } }; h.addEventListener('pointerup', off); h.addEventListener('pointercancel', off);
    h.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (!d) return; e.preventDefault(); const st = (e.shiftKey ? 0.1 : 0.02) * d; setHandle(k, k === 'in' ? S.edit.from * full + st : k === 'out' ? S.edit.to * full + st : k === 'knot' ? full + st : S.edit.from * full + clamp(T, 0, dur) + st); });
  }
  $('steady').addEventListener('input', e => { touch(); S.edit.steady = (e.target.value / 100) * 0.12; later(); }); $('steady').addEventListener('change', () => perf());

  // ---------- desk
  $('play').onclick = () => { touch(); pit.wake(); perf(); }; $('loop').onclick = e => { touch(); pit.wake(); S.loop = !S.loop; e.currentTarget.setAttribute('aria-pressed', S.loop); if (S.loop && !playing) perf(); };
  $('duet').onclick = () => { touch(); pit.wake(); if (armed) { S.partner = null; arm(false); speak(); return; } if (S.partner) { S.partner = null; arm(false); speak(); perf(); return; } if (S.shop) shop(false); S.partner = { take: S.take, edit: { ...S.edit }, who: S.who === 'company' ? 'ham' : S.who }; playing = false; T = 0; armed = true; cast(true); arm(true, true); tellNoteDuet(); say('Now play the other part. The first one starts when you do.'); cv.scrollIntoView({ block: 'nearest' }); };
  const tellNoteDuet = () => { $('note').textContent = `${NAMES[S.partner.who]} has your first hand and is waiting in the wings.`; };
  $('hang').onclick = () => { touch(); pit.wake(); const s = resample(S.take.samples, 1 / 60), t = { ...S.take, id: 'm-' + Date.now(), samples: s.x.map((x, i) => ({ t: +(i * s.dt).toFixed(4), x: +x.toFixed(1), y: +s.y[i].toFixed(1) })), edit: { ...S.edit }, partner: S.partner, title: S.take.title, hue: (S.mine.length + 4) % 5 }; S.mine = [t, ...S.mine].slice(0, 24); S.take = t; const ok = store.set(S.mine); posters(true); pit.step(1); say(ok ? `“${t.title}” is up. Slightly crooked, as tradition requires.` : `“${t.title}” is up, but only until you leave. Storage is closed.`); };
  $('mute').onclick = e => { S.muted = !S.muted; pit.wake(); pit.mute(S.muted); e.currentTarget.setAttribute('aria-pressed', S.muted); };
  $('export').onclick = () => { touch(); pit.wake(); shop(!S.shop); };

  const COL = [['#ff7a30', '#3b1426'], ['#ffe14a', '#1d4f63'], ['#1d4f63', '#ffd6df'], ['#d42657', '#fff'], ['#ffffff', '#d42657']];
  function posters(fresh) {
    const ul = $('posters'); ul.textContent = ''; [...S.mine, ...TAKES].forEach((t, i) => {
      const li = document.createElement('li'), b = document.createElement('button'), s = resample(t.samples, 1 / 60), c = COL[t.hue % 5]; li.style.setProperty('--r', [-1.4, 0.9, -0.5, 1.6][i % 4] + 'deg'); b.type = 'button'; b.className = 'p'; b.style.setProperty('--bg', c[0]); b.style.setProperty('--fg', c[1]); b.setAttribute('aria-pressed', S.take.id === t.id);
      const x0 = Math.min(...s.x), x1 = Math.max(...s.x), y0 = Math.min(...s.y), y1 = Math.max(...s.y), k = Math.min(118 / (x1 - x0 || 1), 66 / (y1 - y0 || 1)), v = speeds(s), pk = Math.max(...v); let d = ''; s.x.forEach((x, j) => { if (j % 2 === 0) d += `<circle cx="${(80 + (x - (x0 + x1) / 2) * k).toFixed(1)}" cy="${(62 + (s.y[j] - (y0 + y1) / 2) * k).toFixed(1)}" r="${(9.5 - 6 * (v[j] / pk)).toFixed(1)}"/>`; });
      b.innerHTML = `<svg viewBox="0 0 160 126" fill="currentColor" aria-hidden="true">${d}</svg><b></b>`; b.querySelector('b').textContent = t.title; b.onclick = () => { touch(); pit.wake(); S.partner = t.partner || null; arm(false, true); setTake(t, t.edit); perf(); }; li.append(b);
      if (!t.id.startsWith('p-')) { const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', `Take down ${t.title}`); x.onclick = () => { S.mine = S.mine.filter(q => q.id !== t.id); store.set(S.mine); posters(); pit.trap(); }; li.append(x); } ul.append(li);
      if (fresh && i === 0 && !RM.matches) li.animate({ rotate: ['-14deg', '9deg', '-5deg', '-1.4deg'], translate: ['0 -30px', '0 0', '0 0', '0 0'] }, { duration: 700, easing: 'ease-out' }); }); }
  function chips() {
    const box = $('chips'); for (const w of ['company', ...ACTORS]) { const b = document.createElement('button'), c = document.createElement('canvas'), d = Math.min(2, devicePixelRatio || 1); b.type = 'button'; b.title = NAMES[w]; b.setAttribute('aria-label', NAMES[w]); b.dataset.w = w; c.width = c.height = 64 * d; const g = c.getContext('2d'); g.scale(d, d);
      const one = (id, x, y, s) => { const p = new Puppet(id); p.fly = 0; p.scale = s / p.look.s; p.x = x; p.y = y; p.reset(); p.blink = 1; p.gx = 0.5; p.draw(g, 1); }; if (w === 'company') { one('chorus', 32, 55, 0.4); one('shy', 13, 68, 0.46); one('ham', 50, 69, 0.46); one('pro', 31, 76, 0.44); } else one(w, 32, w === 'pro' || w === 'chorus' ? 104 : 98, w === 'ham' || w === 'drunk' ? 0.8 : 0.84);
      b.append(c); b.onclick = () => { touch(); pit.wake(); S.who = w; if (S.shop) shop(false); if (armed) { S.partner = null; arm(false, true); } derive(); chipState(); tellNote(); speak(); perf(); }; box.append(b); } }
  const chipState = () => { for (const b of $('chips').children) b.setAttribute('aria-pressed', b.dataset.w === S.who); };

  // ---------- the costume shop
  const COSTUME = {
    toast: ['Toast', '<div class="ui toast"><svg width="30" height="30" viewBox="0 0 30 30"><circle cx="15" cy="15" r="15" fill="#1f8c5c"/><path d="M9 15.5l4 4 8-9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><span><b>Changes saved</b>Both of them.</span></div>'],
    card: ['Card', '<div class="ui card"><svg viewBox="0 0 218 104"><rect width="218" height="104" fill="#bfe9ea"/><circle cx="160" cy="40" r="22" fill="#ffe14a"/><path d="M0 78Q55 50 110 78T218 74V104H0z" fill="#37adb0"/></svg><div><b>Seaside flat, two beds</b>One of them is a sofa.</div></div>'],
    menu: ['Menu', '<div class="ui menu"><span>Rename</span><span>Duplicate</span><span>Move to</span><span>Delete</span></div>'],
    heart: ['Heart', '<div class="ui heart"><svg width="54" height="54" viewBox="0 0 24 24"><path d="M12 21C5 15.5 2 12 2 8a5 5 0 0 1 10-1.6A5 5 0 0 1 22 8c0 4-3 7.5-10 13z" fill="#e0264f"/></svg></div>'],
  }, MODES = { auto: 'Best fit', line: 'Straight', path: 'Path', xy: 'X and Y', scale: 'Scale' };
  const group = (id, map, get, set) => { const el = $(id); for (const k in map) { const b = document.createElement('button'); b.type = 'button'; b.textContent = Array.isArray(map[k]) ? map[k][0] : map[k]; b.dataset.k = k; b.onclick = () => { set(k); drawShop(); perf(); }; el.append(b); } return () => { for (const b of el.children) b.setAttribute('aria-pressed', b.dataset.k === get()); }; };
  const paintC = group('costumes', COSTUME, () => S.costume, k => { if (k === 'heart' && S.mode !== 'scale') S.mode = 'scale'; else if (S.costume === 'heart' && k !== 'heart' && S.mode === 'scale') S.mode = 'auto'; S.costume = k; }), paintW = group('who', { take: 'Your take', spring: 'Its spring' }, () => S.runner, k => (S.runner = k)), paintM = group('modes', MODES, () => S.mode, k => (S.mode = k));
  function shop(on) { S.shop = on; $('shop').hidden = !on; $('house').classList.toggle('shopping', on); $('export').setAttribute('aria-expanded', on); $('export').textContent = on ? 'Back to the puppets' : 'Take it home'; if (on && S.partner) { S.partner = null; arm(false, true); speak(); } $('props').classList.toggle('on', on); size(); if (on) { drawShop(); $('shop').scrollTop = 0; } derive(); if (!on || !S.partner) tellNote(); perf(); if (on && innerWidth <= 820) $('shop').scrollIntoView({ block: 'start' }); }
  function drawShop() {
    const nerves = S.tol >= 90, tol = 0.05 * Math.pow(0.04, S.tol / 100), k = th.G ? Math.min(1, ((th.G.x1 - th.G.x0) * 0.8) / Math.max(1, feat.extent)) * th.s : 1; xp = build(cur, { mode: S.mode, tol, scale: k, sand: !nerves }); paintC(); paintW(); paintM();
    $('css').textContent = xp.css; $('js').textContent = xp.js; $('spring').textContent = xp.spring.code; $('costume-css').textContent = xp.css + '\n' + xp.spring.css;
    $('facts').textContent = `${xp.sanded ? 'Shake sanded off. Full Fussiness keeps it. ' : ''}${xp.stops} stops, ${xp.bytes} bytes. Timing never more than ${(xp.maxErr * 100).toFixed(1)}% off.${S.mode !== 'scale' && xp.drift >= 1 ? ` On screen it strays ${xp.drift.toFixed(0)}px from your hand at worst.` : ''}`;
    $('verdict').textContent = `Off by ${(xp.spring.rms * 100).toFixed(1)}% on average, ${(xp.spring.max * 100).toFixed(0)}% at worst. ${verdict(xp, !!feat.hesitation)}`;
    const p = xp.curve.p, n = p.length - 1, hi = Math.max(1, ...p) + 0.06, lo = Math.min(0, ...p) - 0.06, Y = v => (126 - ((v - lo) / (hi - lo)) * 120).toFixed(1), XX = u => (4 + u * 352).toFixed(1), path = f => { let d = 'M'; for (let i = 0; i <= 160; i++) d += `${XX(i / 160)} ${Y(f(i / 160))}L`; return d.slice(0, -1); }, F = xp.curve.fit;
    $('graph').innerHTML = `<path d="M0 ${Y(0)}H360M0 ${Y(1)}H360" stroke="#8fd0bd" stroke-width="2"/><path d="${path(u => at(p, u * n))}" fill="none" stroke="#ffb087" stroke-width="9" stroke-linejoin="round"/><path d="${path(u => spring(u * n * cur.dt - F.delay, F.w, F.zeta))}" fill="none" stroke="#1f8c96" stroke-width="2.5" stroke-dasharray="7 5"/>` + (xp.curve.stops ? `<path d="M${xp.curve.stops.map(([t, v]) => XX(t) + ' ' + Y(v)).join('L')}" fill="none" stroke="#3b1426" stroke-width="2"/>${xp.curve.stops.map(([t, v]) => `<circle cx="${XX(t)}" cy="${Y(v)}" r="3.2" fill="#3b1426"/>`).join('')}` : '') + `<g font-family="Rethink Sans" font-size="13" font-weight="600"><text x="356" y="${Math.min(118, +Y(0) - 26)}" text-anchor="end" fill="#b34a12">your hand</text><text x="356" y="${Math.min(134, +Y(0) - 10)}" text-anchor="end" fill="#156a73">the spring</text></g>`;
  }
  function runCostume() { const b = $('prop'); b.innerHTML = COSTUME[S.costume][1]; b.firstChild.classList.add(S.runner === 'spring' ? 'enter-spring' : 'enter'); }
  function scrubCostume() { const e = $('prop').firstChild; if (!e) return; for (const a of e.getAnimations()) { a.pause(); a.currentTime = clamp(T, 0, dur - 0.0005) * 1000; } }
  $('prop').addEventListener('click', () => perf()); $('tol').value = S.tol; $('tol').addEventListener('input', e => { S.tol = +e.target.value; drawShop(); }); $('tol').addEventListener('change', () => perf());
  $('shop').addEventListener('click', async e => {
    const b = e.target.closest('[data-copy]'); if (!b || !xp) return; const txt = { css: xp.css, js: xp.js, spring: xp.spring.code, springcss: xp.spring.css }[b.dataset.copy], was = b.dataset.was || (b.dataset.was = b.textContent); let ok = false; try { await navigator.clipboard.writeText(txt); ok = true; } catch { const t = document.createElement('textarea'); t.value = txt; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch {} t.remove(); }
    if (!ok) { const r = document.createRange(), pre = b.closest('.code').querySelector('pre'); r.selectNodeContents(pre); getSelection().removeAllRanges(); getSelection().addRange(r); } else pit.tick(); b.textContent = ok ? 'Copied' : 'Selected'; clearTimeout(b._t); b._t = setTimeout(() => (b.textContent = was), 1400);
  });

  // ---------- house lights
  function size() { th.resize(); if (!th.G) return; const { x0, x1, floor } = th.G, s = th.s, p = $('props').style; p.left = x0 * s + 'px'; p.width = (x1 - x0) * s + 'px'; p.top = 84 * s + 'px'; p.height = (floor - 88) * s + 'px'; cast(); if (raw) drawRail(true); }
  let rz = 0; new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { const r = cv.getBoundingClientRect(); if (!th.rect || Math.abs(r.width - th.rect.width) > 1 || Math.abs(r.height - th.rect.height) > 1) { size(); if (S.shop) drawShop(); } else if (raw) drawRail(true); }); }).observe($('house')); new ResizeObserver(() => { const r = cv.getBoundingClientRect(); if (th.rect && (Math.abs(r.width - th.rect.width) > 1 || Math.abs(r.height - th.rect.height) > 1)) { size(); if (S.shop) drawShop(); } }).observe($('stagebox'));
  document.fonts?.ready.then(() => { document.fonts.load("400 40px 'Londrina Solid'").then(() => th.G && th.paint()).catch(() => {}); });
  hot?.snapshot?.(() => ({ take: S.take, edit: S.edit, who: S.who, act: S.act, partner: armed ? null : S.partner, muted: S.muted, costume: S.costume, mode: S.mode, tol: S.tol, runner: S.runner, shop: S.shop, loop: S.loop, played: S.played }));
  pit.mute(S.muted); $('mute').setAttribute('aria-pressed', S.muted); $('loop').setAttribute('aria-pressed', S.loop); chips(); chipState(); size(); setTake(S.take, S.edit); arm(false, true); if (S.shop) shop(true); else { perf(); T = RM.matches ? 0 : -0.45; if (RM.matches) playing = false; }
  requestAnimationFrame(t => { last = t / 1000; frame(t); });
  window.__u = { S, th, all, get plan() { return plan; }, get T() { return T; }, get xp() { return xp; }, get rec() { return rec; } };
}
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
