// Every door hangs on its own spring. Mouse: opens on hover, follows how fast you arrived. Touch: opens as it scrolls into the middle.
const HOUSES = [
  // name, link, line, wall, text on wall, door, trim, pane, stiffness, damping, door style, arch px, extra height px, roof
  ['Feral', 'D39rUT9iwJxbo2rLfjYDXh', 'Wild UI components. They bite, softly.', 'feral', '#2f8f46', '#fff', '#ffd23c', '#fff3dc', '#e07a1f', 150, 7, 'round', 90, 40, 'peak'],
  ['Exact Change', '9tczqadjd8GmNqnb29Tymq', 'A machine that sells small moments, and jams.', 'exact-change', '#f7a8b4', '#1d1a2b', '#0f4a5c', '#ffc61f', '#67b6b4', 240, 20, 'port', 10, 0, 'flat'],
  ['Understudy', '3zUc9tiHTvogM9Fps53s1i', 'Puppets perform your gesture. Copy the CSS.', 'understudy', '#e8452c', '#fff', '#d9d32f', '#fff', '#8fd0bc', 110, 13, 'planks', 60, 64, 'crown'],
  ['99%', '5dGkPP4wcbrtNps2mHV9Qi', 'A progress bar that would rather not finish.', 'ninety-nine', '#35122d', '#ffdcbf', '#ffbf87', '#ffdcbf', '#35122d', 36, 14, 'bar', 0, 12, 'flat'],
  ['Unravel', '3a8BpdXMxR4p2KN5D1bqmS', 'A jumper that says it is fine. Pull the thread.', 'unravel', '#2036c4', '#fff', '#ff4a24', '#ffb3d0', '#ffc02e', 190, 6, 'zig', 40, 48, 'steps'],
  ['Moth Radio', 'RkLYbJTUNtu3FcZHxF9zuQ', 'Stations from places that do not exist.', 'moth-radio', '#17616d', '#fff2cf', '#a3bd4a', '#c21f4c', '#fff2cf', 80, 10, 'moon', 110, 30, 'round'],
  ['Ease Peaks', 'LU355Rdopd8DhAP5KDJAjx', 'Your easing curve, with skiers on it.', 'ease-peaks', '#c9df86', '#3d1030', '#e2285a', '#fffdf4', '#ffd832', 170, 26, 'slope', 20, 62, 'peak'],
  ['Storm in a Teacup', 'KZuaopbFjdkXfRUA9ugMfT', 'Stir until there is weather.', 'teacup', '#ff9fd0', '#1d1a2b', '#e9371f', '#0b6650', '#ff9fd0', 120, 5, 'waves', 70, 6, 'round'],
  ['Click Foundry', '8wZqL1jQUAAkgGRzYsvcL8', 'Cast a click out of brass, ice or toast.', 'click-foundry', '#137c5b', '#fff', '#ff9fb2', '#0a4733', '#137c5b', 620, 30, 'button', 16, 40, 'flat'],
  ['Pentimento', '9M2c6Kd3YrRDcocjkgPAyr', 'Clean a filthy painting. There is another under it.', 'pentimento', '#0d5c47', '#ffd3e0', '#e63c28', '#f4b531', '#f79ab8', 95, 12, 'port', 0, 56, 'steps'],
  ['Say What You Mean', 'JPfaMi7bA5RN3FXUr6KhiG', 'Type a word. It behaves like one.', 'say', '#ffb0c4', '#c4122c', '#1a38c0', '#c4122c', '#ffb0c4', 210, 7, 'bar', 80, 24, 'peak'],
  ['Cascade', 'Q2jW3BysZNN742qRtkq5gK', 'Pinball. The ball is a div.', 'cascade', '#a83a1a', '#fff2cf', '#2f7f88', '#efb021', '#fff2cf', 260, 8, 'targets', 100, 18, 'crown'],
];
const ROOFS = { peak: 'polygon(0 100%, 50% 0, 100% 100%)', flat: 'polygon(0 60%, 100% 60%, 100% 100%, 0 100%)', crown: 'polygon(0 100%, 0 45%, 10% 45%, 10% 100%, 22% 100%, 22% 10%, 78% 10%, 78% 100%, 90% 100%, 90% 45%, 100% 45%, 100% 100%)', steps: 'polygon(0 100%, 0 70%, 18% 70%, 18% 38%, 36% 38%, 36% 4%, 64% 4%, 64% 38%, 82% 38%, 82% 70%, 100% 70%, 100% 100%)', round: 'ellipse(50% 100% at 50% 100%)' };
// Panels cut into each door: [left, top, width, height, extra css] in percent.
const PANES = {
  round: [[28, 14, 44, 30, 'border-radius:50%'], [22, 66, 56, 22, 'border-radius:8px']], port: [[18, 10, 64, 34, 'border-radius:6px'], [18, 72, 64, 10, 'border-radius:4px']],
  planks: [[24, 0, 3, 100], [48, 0, 3, 100], [73, 0, 3, 100]], bar: [[14, 46, 60, 5, 'border-radius:9px']], zig: [[0, 20, 100, 12, 'clip-path:polygon(0 50%,12% 0,25% 50%,37% 0,50% 50%,62% 0,75% 50%,87% 0,100% 50%,100% 100%,87% 50%,75% 100%,62% 50%,50% 100%,37% 50%,25% 100%,12% 50%,0 100%)'], [0, 74, 100, 12, 'clip-path:polygon(0 50%,12% 0,25% 50%,37% 0,50% 50%,62% 0,75% 50%,87% 0,100% 50%,100% 100%,87% 50%,75% 100%,62% 50%,50% 100%,37% 50%,25% 100%,12% 50%,0 100%)']],
  moon: [[30, 14, 40, 27, 'border-radius:50%;clip-path:path("M200 0H0V200H200Z")'], [24, 70, 52, 3], [24, 76, 52, 3], [24, 82, 52, 3]], slope: [[12, 10, 76, 34, 'clip-path:polygon(0 0,30% 45%,60% 80%,100% 100%,0 100%)'], [12, 68, 76, 20, 'border-radius:4px']],
  waves: [[0, 24, 100, 9, 'border-radius:0 0 50% 50%'], [0, 40, 100, 5, 'border-radius:50% 50% 0 0'], [0, 72, 100, 9, 'border-radius:0 0 50% 50%']], button: [[25, 20, 50, 34, 'border-radius:50%']], targets: [[36, 14, 28, 19, 'border-radius:50%'], [16, 36, 22, 15, 'border-radius:50%'], [62, 36, 22, 15, 'border-radius:50%'], [20, 78, 60, 6, 'border-radius:9px']],
};
const calm = matchMedia('(prefers-reduced-motion: reduce)'), street = document.getElementById('street');
street.innerHTML = HOUSES.map(([name, id, line, img, wall, on, door, trim, pane, , , style, arch, rise, roof]) => `<a class="house" href="https://claude.ai/artifact/${id}" target="_blank" rel="noopener" style="--wall:${wall};--on:${on};--door:${door};--trim:${trim};--pane:${pane};--arch:${arch}px;--rise:${rise}px;--roof:${ROOFS[roof]}">
<div class="sign"><b>${name}</b><span>${line}</span></div>
<div class="frame"><div class="room"><img src="img/${img}.jpg" alt="" width="480" height="704"></div><div class="leaf">${PANES[style].map(([l, t, w, h, x = '']) => `<i style="left:${l}%;top:${t}%;width:${w}%;height:${h}%;${x}"></i>`).join('')}<div class="knob"></div></div><div class="glow"></div><div class="step"></div></div></a>`).join('');

const doors = [...street.children].map((el, i) => ({ el, k: HOUSES[i][9], c: HOUSES[i][10], x: 0, v: 0, to: 0, turn: 0 }));
let running = false, last = 0;
function wake() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }
function tick(now) {
  let left = Math.min(.05, (now - last) / 1000), busy = false; last = now;
  for (const d of doors) {
    if (calm.matches) { d.x = d.to; d.v = 0; d.turn = 0; } else for (let t = left; t > 0; t -= 1 / 240) { d.v += ((d.to - d.x) * d.k - d.v * d.c) / 240; d.x += d.v / 240; if (d.x < 0) { d.x = 0; d.v *= -.32; } if (d.x > 1.3) { d.x = 1.3; d.v *= -.2; } } // the frame stops it one way, the wall the other
    d.turn += ((d.to && d.x < .6 ? 1 : 0) - d.turn) * .2;
    if (Math.abs(d.v) > .002 || Math.abs(d.to - d.x) > .002 || d.turn > .01) busy = true;
    d.el.style.setProperty('--open', d.x.toFixed(4)); d.el.style.setProperty('--turn', d.turn.toFixed(3));
  }
  if (busy) requestAnimationFrame(tick); else running = false;
}
doors.forEach(d => {
  const open = e => { d.to = 1; if (e?.movementX) d.v += Math.min(6, Math.abs(e.movementX) * .12); wake(); }, shut = () => { d.to = 0; wake(); };
  d.el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') open(e); }); d.el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && document.activeElement !== d.el) shut(); });
  d.el.addEventListener('focus', () => { if (d.el.matches(':focus-visible')) open(); }); d.el.addEventListener('blur', shut);
});
if (matchMedia('(hover: none)').matches) { const io = new IntersectionObserver(es => es.forEach(e => { const d = doors.find(d => d.el === e.target.closest('.house')); d.to = e.isIntersecting ? 1 : 0; wake(); }), { rootMargin: '-38% 0px -34% 0px' }); doors.forEach(d => io.observe(d.el.querySelector('.frame'))); }
else if (!calm.matches) doors.forEach((d, i) => setTimeout(() => { if (!d.to) { d.v += 2.2; wake(); } }, 500 + i * 90)); // a draught comes down the street, so you know they open
