// The skiers. Flat paper-cut figures, feet at the origin, facing right, about 40 units tall.
import { INK } from './palette.js';
const LOOK = {
  beginner: { coat: INK.cerise, legs: INK.bordeaux, hat: INK.butter, skin: INK.skin, ski: INK.bottle },
  showoff: { coat: INK.butter, legs: INK.bottle, hat: INK.cerise, skin: INK.skin2, ski: INK.cerise },
  elder: { coat: INK.bottle, legs: '#8a3a5c', hat: INK.white, skin: INK.skin, ski: INK.bordeaux },
  phone: { coat: INK.pink, legs: INK.bordeaux, hat: INK.bottle, skin: INK.skin2, ski: INK.butter },
  racer: { coat: INK.butter, legs: INK.butter, hat: INK.bordeaux, skin: INK.skin, ski: INK.bordeaux },
  ghost: { coat: '#fff', legs: '#fff', hat: '#fff', skin: '#fff', ski: '#fff' },
};
const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const disc = (c, col, x, y, r) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

/** pose: crouch 0..1, lean (radians), arms ('poles'|'wide'|'phone'|'tuck'|'up'), sit, t (time) */
export function drawFolk(c, kind, pose) {
  c.lineCap = c.lineJoin = 'round';
  if (kind === 'dog') return dog(c, pose);
  const L = LOOK[kind], { crouch = .2, lean = .15, arms = 'poles', sit = false, t = 0 } = pose, wedge = kind === 'beginner' && !sit;
  if (!sit) {
    if (wedge) { line(c, L.ski, 2.6, -13, -4, 14, 0, 17, -2); line(c, L.ski, 2.6, -15, 3, 14, 1); }
    else { const l = kind === 'elder' ? 24 : 18; line(c, L.ski, 2.6, -l + 4, 0, l, 0, l + 4, -4); }
  } else line(c, L.ski, 2.6, 4, 9, 28, 7, 31, 3);
  const hip = sit ? [0, -9] : [-3 - crouch * 7, -17 + crouch * 7], knee = sit ? [12, -9] : [5 + crouch * 3, -9 + crouch], foot = sit ? [13, 5] : [0, -2];
  line(c, L.legs, 6, hip[0], hip[1], knee[0], knee[1], foot[0], foot[1]);
  if (wedge) line(c, L.legs, 6, hip[0], hip[1], -3, -9, -5, -2);
  const len = 14, sx = hip[0] + Math.sin(lean) * len, sy = hip[1] - Math.cos(lean) * len;
  line(c, L.coat, 10, hip[0], hip[1] - 1, sx, sy + 1);
  const hx = sx + Math.sin(lean * .7) * 9, hy = sy - 8;
  // head
  if (kind === 'elder') { const f = Math.sin(t * 9) * 3; line(c, INK.cerise, 4, sx, sy - 2, sx - 9, sy - 1 + f * .4, sx - 17, sy + f); }
  disc(c, L.skin, hx, hy, 5.6);
  c.fillStyle = L.hat; c.beginPath(); c.arc(hx, hy - .5, kind === 'beginner' ? 7.6 : 6.4, Math.PI * .98, Math.PI * 2.02); c.fill();
  if (kind === 'elder') { disc(c, INK.cerise, hx - 1, hy - 8, 2.8); disc(c, INK.white, hx + 3, hy + 3, 2.6); }
  if (kind === 'showoff') { line(c, INK.bordeaux, 3, hx + 1, hy + .5, hx + 5.5, hy + .5); line(c, INK.cerise, 2.4, hx - 5, hy - 1, hx - 13, hy - 1 + Math.sin(t * 16) * 2, hx - 18, hy + 2); }
  if (kind === 'racer') { line(c, INK.cerise, 3.4, hx + 1, hy + .5, hx + 5.5, hy + .5); }
  if (kind === 'beginner') disc(c, INK.bordeaux, hx + 3.4, hy + 1, 1);
  if (kind === 'phone') { line(c, INK.white, 2, hx - 1, hy - 5, hx - 2, hy + 2); }
  // arms last, they are nearest
  const ax = sx, ay = sy + 3, arm = (x, y, x2, y2) => { line(c, L.coat, 4.6, ax, ay, x, y, x2, y2); disc(c, L.legs, x2, y2, 2.6); };
  if (arms === 'wide') { const w = Math.sin(t * 13) * 5; arm(ax + 8, ay - 2, ax + 15, ay - 5 + w); arm(ax - 8, ay - 1, ax - 14, ay - 6 - w); }
  else if (arms === 'up') { arm(ax + 5, ay - 9, ax + 8, ay - 19); arm(ax - 6, ay - 8, ax - 8, ay - 18); }
  else if (arms === 'phone') { arm(ax + 4, ay + 6, ax + 11, ay); c.fillStyle = INK.bordeaux; c.save(); c.translate(ax + 13, ay - 3); c.rotate(-.35); c.fillRect(-1.6, -5, 4, 9); c.fillStyle = '#d9fff0'; c.fillRect(-1.6, -4, 1.6, 7); c.restore(); }
  else if (arms === 'tuck') { arm(ax + 5, ay + 5, ax + 12, ay + 2); line(c, L.ski, 1.7, ax + 12, ay + 2, ax - 14, ay + 3); }
  else { const k = pose.skate ? Math.sin(t * 7) * 6 : 0; arm(ax + 3, ay + 7, ax + 9 + k, ay + 5); line(c, INK.bordeaux, 1.5, ax + 10 + k, ay + 3, ax + 1 + k * .3, sit ? ay + 16 : -1); }
}
function dog(c, { sit, t = 0, lean = 0 }) {
  const y = sit ? -4 : 0, ear = Math.sin(t * 14) * (sit ? .5 : 3);
  line(c, INK.cerise, 3, -20, y, 15, y, 21, y - 4, 21, y - 9); line(c, INK.cerise, 3, -18, y - 7, 17, y - 7);
  line(c, INK.bordeaux, 2.4, -12, y - 6, -12, y - 1); line(c, INK.bordeaux, 2.4, 9, y - 6, 9, y - 1);
  c.fillStyle = INK.white; c.beginPath(); c.moveTo(-14, y - 8); c.quadraticCurveTo(-13, y - 23, 0, y - 24); c.lineTo(8, y - 22); c.lineTo(9, y - 8); c.fill();
  c.fillStyle = INK.bordeaux; c.beginPath(); c.ellipse(-7, y - 15, 6, 5, -.5, 0, 7); c.fill();
  line(c, INK.white, 4, -14, y - 11, -20, y - 18 + ear); // tail
  line(c, INK.cerise, 3.4, 1, y - 22, 9, y - 20);
  c.save(); c.translate(7, y - 27); c.rotate(lean * .4);
  disc(c, INK.white, 0, 0, 7); c.fillStyle = INK.white; c.beginPath(); c.roundRect(2, -2, 12, 7, 3.4); c.fill(); disc(c, INK.bordeaux, 13, -.5, 2.2); disc(c, INK.bordeaux, 4, -2.6, 1.2);
  line(c, INK.cerise, 3, 9, 5, 8, 8 + ear * .4); // tongue
  line(c, INK.bordeaux, 5, -3, -4, -10, -4 + ear, -13, -1 + ear); c.restore();
}
