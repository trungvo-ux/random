// The egg: speckled in both parents' colours, impatient, and cracked by hand.
import { Group, Mesh, MeshPhysicalMaterial, LatheGeometry, Vector2, CanvasTexture, SRGBColorSpace, Color, RepeatWrapping } from 'three';
import { Spring } from '../spring.js';
import { rng, springOf, mixHue } from '../genome.js';
import { once } from './geo.js';
import { paint, studioMap } from './look.js';

// A shell's canvases, texture and material go back in the drawer when it hatches. (three.js re-uploads a disposed shell texture on the
// next frame, 2.7 MB per egg, so throwing them away leaked.)
const drawer = [];
function shellSet(W, H) {
  if (drawer.length) return drawer.pop();
  const base = document.createElement('canvas'), cv = document.createElement('canvas'); base.width = cv.width = W; base.height = cv.height = H;
  const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace; tex.wrapS = RepeatWrapping; tex.anisotropy = 4;
  return { base, cv, tex, mat: new MeshPhysicalMaterial({ map: tex, roughness: .45, clearcoat: .9, clearcoatRoughness: .15, envMap: studioMap(), envMapIntensity: .6, emissive: 0xffffff, emissiveMap: tex }) };
}

export function createEgg(A, B) {
  const group = new Group(), r = rng(((A.seed || 1) * 31 + (B.seed || 2) * 17) >>> 0), W = 1024, H = 512;
  const col = (h, L, p = .6, c = .95) => '#' + paint(new Color(), h, L, p, c).getHexString();
  const set = shellSet(W, H), { base, cv, tex, mat } = set; mat.emissiveIntensity = .05; let gone = false;
  const b = base.getContext('2d'), c = cv.getContext('2d'), a1 = col(A.hue, .68), b1 = col(B.hue, .68);
  b.fillStyle = col(mixHue(A.hue, B.hue, .5), .94, 1, .5); b.fillRect(0, 0, W, H);
  // Speckles spread wider near the poles so they stay round on the shell.
  const dots = []; for (let i = 0; i < 900 && dots.length < 95; i++) {
    const y = H * (.07 + .86 * r()), big = r() < .34, rad = big ? 20 + r() * 20 : 5 + r() * 9, st = 1 / Math.max(.3, Math.sin(y / H * Math.PI)), x = W * r();
    if (dots.some(d => { const dx = Math.min(Math.abs(d.x - x), W - Math.abs(d.x - x)); return Math.hypot(dx / Math.max(d.st, st), d.y - y) < d.rad + rad + 5; })) continue; dots.push({ x, y, rad, st });
    b.fillStyle = r() < .5 ? a1 : b1; const wob = Array.from({ length: 9 }, () => .82 + r() * .32);
    for (const o of [-W, 0, W]) { b.beginPath(); for (let k = 0; k <= 9; k++) { const t = k / 9 * Math.PI * 2, t2 = (k + .5) / 9 * Math.PI * 2, q = wob[k % 9], q2 = (wob[k % 9] + wob[(k + 1) % 9]) / 2 * 1.06; const px = x + o + Math.cos(t) * rad * st * q, py = y + Math.sin(t) * rad * q; k ? b.quadraticCurveTo(x + o + Math.cos(t - Math.PI / 9) * rad * st * 1.08, y + Math.sin(t - Math.PI / 9) * rad * 1.08, px, py) : b.moveTo(px, py); } b.fill(); }
  }
  // Three cracks, each starting where the last stopped: front, then round both sides, then a branch up to the crown.
  const F = 0, zig = (x0, y0, x1, y1, n, amp) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [x0 + (x1 - x0) * t + (i % n ? (r() - .5) * 14 : 0), y0 + (y1 - y0) * t + (i % n ? (i % 2 ? 1 : -1) * amp * (.6 + r() * .7) : 0)]; });
  const m = H * .43, cracks = [[zig(F - 60, m, F + 70, m - 4, 6, 20), zig(F + 8, m, F + 24, m + 70, 3, 7)], [zig(F - 60, m, F - 215, m + 6, 7, 22), zig(F + 70, m - 4, F + 225, m + 8, 7, 22), zig(F - 110, m, F - 130, m - 75, 3, 8)], [zig(F - 215, m + 6, F - W / 2, m, 9, 22), zig(F + 225, m + 8, F + W / 2, m, 9, 22), zig(F + 20, m, F - 14, m - 130, 6, 12), zig(F + 130, m, F + 165, m + 95, 4, 9)]];
  const line = (pts, k, w, off, style) => { c.strokeStyle = style; c.lineWidth = w; for (const o of [-W, 0, W]) { c.beginPath(); const n = (pts.length - 1) * k; pts.forEach((p, i) => { if (i > Math.ceil(n)) return; let [x, y] = p; if (i > n) { const q = pts[i - 1], u = n - (i - 1); x = q[0] + (x - q[0]) * u; y = q[1] + (y - q[1]) * u; } i ? c.lineTo(x + o + off, y + off) : c.moveTo(x + o + off, y + off); }); c.stroke(); } };
  let count = 0, prog = [0, 0, 0];
  const draw = () => { c.drawImage(base, 0, 0); c.lineJoin = 'miter'; c.lineCap = 'round'; cracks.forEach((g, i) => { if (prog[i] > 0) for (const p of g) line(p, prog[i], 9 + count * 1.5, 3, '#ffffff'); }); cracks.forEach((g, i) => { if (prog[i] > 0) for (const p of g) line(p, prog[i], 5 + count * 2, 0, '#2b1c33'); }); tex.needsUpdate = true; };
  draw();
  const geo = once('eggshell', () => { const pts = []; for (let i = 0; i <= 40; i++) { const t = -Math.PI / 2 + i / 40 * Math.PI, y = Math.sin(t); pts.push(new Vector2(Math.max(1e-4, Math.cos(t) * .5 * (1 - .13 * y)), .64 + y * .64)); } return new LatheGeometry(pts, 48); });
  const shell = new Mesh(geo, mat); shell.castShadow = true; shell.receiveShadow = true; group.add(shell); shell.userData.egg = true;
  const sa = springOf(A), sb = springOf(B), k = (sa.k + sb.k) / 2, z = (sa.c + sb.c) / 2 * .55, rx = new Spring(0, k, z), rz = new Spring(0, k, z), sq = new Spring(0, k * 1.6, z * 1.5); sq.snap(-.6); sq.to(0);
  let age = 0, next = 1.2, dir = 1;
  return { group, get cracks() { return count; },
    update(dt) {
      dt = Math.min(dt, .05); age += dt; next -= dt; const urge = Math.min(1, age / 16 + count * .3);
      if (next <= 0) { dir = -dir; rz.kick(dir * (1.1 + 2.6 * urge)); rx.kick((r() - .5) * 2 * urge); if (r() < urge * .5) sq.kick(1.2 * urge); next = r() < .3 + urge * .3 ? .16 : 2.2 - 1.8 * urge; }
      rx.step(dt); rz.step(dt); sq.step(dt); const s = Math.max(-.6, Math.min(.35, sq.x)), tremble = count >= 2 ? Math.sin(age * 47) * .012 * count : 0;
      shell.rotation.set(rx.x, 0, rz.x + tremble); shell.position.set(-Math.sin(rz.x) * .38, Math.abs(Math.sin(rz.x)) * .05, Math.sin(rx.x) * .38); shell.scale.set(1 / Math.sqrt(1 + s), 1 + s, 1 / Math.sqrt(1 + s));
      for (let i = 0; i < count; i++) if (prog[i] < 1) { prog[i] = Math.min(1, prog[i] + dt / .22); draw(); break; }
      mat.emissiveIntensity = .05 + (count > 2 ? .4 : 0);
    },
    tap() { if (count < 3) count++; dir = -dir; rz.kick(dir * (3 + count)); sq.kick(-3.5); next = .3; return count; },
    dispose() { group.removeFromParent(); if (!gone) { gone = true; drawer.push(set); } } };
}
