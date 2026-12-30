// Control "body modules". Each one builds the part of the animal that is the UI component, with feet-side origin at y = 0,
// and says where the gait may attach: foot = half width / half depth of the footprint, top = where a propeller can sit.
import { Mesh, Group, PlaneGeometry, CanvasTexture, SRGBColorSpace, MeshBasicMaterial, Color } from 'three';
import { mesh, join, once, ball, egg, limb, box, slab, drum, ring, melt, carve, tilt, checkMark } from './geo.js';
import { SLOT } from './look.js';
import { makeEyes } from './eyes.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const T = .24; // every face leans back this much, to look up at the camera
const FONT = '"Baloo 2", "Nunito", "Arial Rounded MT Bold", ui-rounded, system-ui, sans-serif';
const grey = new Color(.5, .52, .58);
const face = cy => { const g = new Group(); g.position.y = cy; g.rotation.x = -T; return g; }; // children use coordinates relative to (0, cy, 0)

// B = { U, mat, add(parent, geo, part, mat?), spring(x, kMul, cMul) , g }
export const BODIES = {
  // The knob of the toggle is its eye.
  toggle(B) {
    const cy = .52, f = face(cy);
    B.add(B.root, once('toggle', () => { const b = [[-1.05, -.05, -.6], [1.05, 1.35, .6]];
      return mesh(carve(.07, melt(.16, tilt(T, cy, slab(0, cy, 0, .86, .47, .37, .47, .3)), limb(-.24, .9, -.1, -.33, 1.13, -.1, .1, .085), limb(.24, .9, -.1, .33, 1.13, -.1, .1, .085)), tilt(T, cy, slab(0, cy, .42, .7, .325, .29, .325, .09))), ...b, .042, SLOT.shell); }), 'body');
    B.root.add(f);
    B.add(f, once('toggleTrack', () => mesh(slab(0, 0, .165, .735, .36, .075, .36, .03), [-.9, -.5, .05], [.9, .5, .35], .06, SLOT.dyn)), 'control');
    const eyes = makeEyes(B.U, [[0, 0, 0, .335]], .1); f.add(eyes.mesh); eyes.mesh.userData.part = 'control';
    const s = B.spring(0, 1), on = new Color(), off = new Color();
    return { foot: [.74, .36], top: [.98, -.14], h: 1.2, eyes, val: s, eyeAt: [0, cy, .35], mouth: null, travel: .37,
      tune() { on.copy(B.U.uPal.value[2]); off.copy(B.U.uPal.value[3]).multiplyScalar(.62).lerp(grey, .45); },
      aim(v) { s.to(v ? 1 : 0); },
      frame() { const x = lerp(-.37, .37, s.x), sq = clamp(Math.abs(s.v) * .025, 0, .22); eyes.mesh.position.set(x, .0, .36); eyes.mesh.scale.set(1 + sq, 1 - sq * .8, 1);
        B.U.uPal.value[5].copy(off).lerp(on, clamp(s.x)); return (s.x - .5) * .74; } };
  },

  // A frog whose grin is the track.
  slider(B) {
    const bend = .16, f = (r, l) => (x, y, z) => { const v = y - bend * x * x, h = clamp(x, -l, l); return (Math.hypot(x - h, v, z) - r) * .92; }, cy = .42, R = .36, L = .72;
    B.add(B.root, once('slider', () => { const body = f(R, L), groove = f(.105, .68);
      return mesh(carve(.05, melt(.2, (x, y, z) => body(x, y - cy, z), ball(-.3, .82, .0, .235), ball(.3, .82, .0, .235)), tilt(T, cy, (x, y, z) => groove(x, y - cy, z - .345))), [-1.2, -.05, -.5], [1.2, 1.2, .5], .044, SLOT.shell); }), 'body');
    const g = face(cy); B.root.add(g);
    B.add(g, once('sliderTrack', () => { const t = f(.098, .665); return mesh((x, y, z) => t(x, y, z - .305), [-.85, -.2, .15], [.85, .3, .45], .038, SLOT.fill); }), 'control');
    const bead = B.add(g, once('sliderBead', () => mesh(egg(0, 0, 0, .205, .205, .17), [-.25, -.25, -.25], [.25, .25, .25], .045, SLOT.pale)), 'control');
    const eyes = makeEyes(B.U, [[-.3, .855, .075, .235, -.08], [.3, .855, .075, .235, .08]]); B.root.add(eyes.mesh);
    const s = B.spring(.5, 1);
    return { foot: [.66, .32], top: [.92, -.2], h: 1.12, eyes, val: s, eyeAt: [0, .86, .1], travel: .6,
      aim(v) { s.to(v); }, frame() { const x = clamp(lerp(-.6, .6, s.x), -.68, .68), q = clamp(Math.abs(s.v) * .03, 0, .25); bead.position.set(x, bend * x * x, .4); bead.scale.set(1 + q, 1 - q * .7, 1); B.U.uFill.value = x; return x; } };
  },

  // The tick is a lopsided smirk.
  checkbox(B) {
    const cy = .52, c = -.075;
    B.add(B.root, once('checkbox', () => mesh(carve(.05, melt(.16, tilt(T * .8, cy, slab(0, cy, 0, .56, .53, .46, .24, .19)), ball(-.24, 1.03, .1, .225), ball(.24, 1.03, .1, .225)), tilt(T * .8, cy, slab(0, cy + c, .5, .395, .35, .21, .15, .05))), [-.7, -.1, -.65], [.7, 1.4, .65], .042, SLOT.shell)), 'body');
    const f = face(cy); f.rotation.x = -T * .8; B.root.add(f);
    B.add(f, once('checkPanel', () => mesh(slab(0, c, .34, .43, .385, .055, .18, .03), [-.55, -.6, .25], [.55, .4, .5], .055, SLOT.dyn)), 'control');
    const tick = B.add(f, once('tick', () => checkMark(.075, SLOT.check)), 'control'); tick.position.set(-.01, c - .01, .43); tick.scale.setScalar(1.25); tick.frustumCulled = tick.castShadow = false;
    const eyes = makeEyes(B.U, [[-.24, 1.07, .16, .225, -.06], [.24, 1.07, .16, .225, .06]]); B.root.add(eyes.mesh);
    const s = B.spring(0, 1), draw = B.spring(0, .8, 1.5), on = new Color(), off = new Color();
    return { foot: [.44, .36], top: [1.1, -.16], h: 1.32, eyes, val: s, eyeAt: [0, 1.07, .16], travel: .1,
      tune() { on.copy(B.U.uPal.value[2]); off.copy(B.U.uPal.value[3]); },
      aim(v) { s.to(v ? 1 : 0); draw.to(v ? 1 : 0); }, frame() { B.U.uDraw.value = clamp(draw.x); B.U.uPal.value[5].copy(off).lerp(on, clamp(s.x * 1.4)); tick.scale.setScalar(1.25 + (s.x - s.t) * .5); tick.visible = draw.x > .01; return 0; } };
  },

  // An arcade button that enjoys its work.
  button(B) {
    B.add(B.root, once('buttonBase', () => join(mesh(drum(0, .2, 0, .76, .2, .14), [-.85, -.05, -.85], [.85, .45, .85], .055, SLOT.deep), mesh((x, y, z) => (Math.hypot(Math.hypot(x, z) - .635, y - .385) - .075), [-.8, .25, -.8], [.8, .5, .8], .045, SLOT.pale))), 'body');
    const cap = new Group(); B.root.add(cap);
    B.add(cap, once('buttonCap', () => mesh(melt(.12, (x, y, z) => { const d = drum(0, .56, 0, .585, .34, .33)(x, y, z); return d; }, ball(-.21, .8, .33, .2), ball(.21, .8, .33, .2)), [-.7, .15, -.7], [.7, 1.15, .7], .044, SLOT.shell)), 'control');
    const eyes = makeEyes(B.U, [[-.215, .795, .405, .205, -.1], [.215, .795, .405, .205, .1]]); cap.add(eyes.mesh); eyes.mesh.userData.part = 'control';
    const s = B.spring(0, 2.2, .8);
    return { foot: [.6, .55], top: [.9, -.22], h: 1.05, eyes, val: s, eyeAt: [0, .8, .4], mouth: [cap, 0, .545, .585, 1], travel: 0,
      aim() {}, frame() { const y = clamp(s.x, -.24, .16); cap.position.y = y; const q = clamp(-y * .5, -.08, .12); cap.scale.set(1 + q, 1 - q, 1 + q); return 0; } };
  },

  // Three eyes. Only the selected one is open.
  radio(B) {
    const X = .6, cy = .46, dy = i => i === 1 ? .1 : 0;
    B.add(B.root, once('radio', () => { const s = mesh(melt(.2, ball(-X, cy, 0, .4), ball(0, cy + .1, 0, .43), ball(X, cy, 0, .4)), [-1.1, 0, -.5], [1.1, 1.1, .5], .05, SLOT.shell);
      const r = [-1, 0, 1].map(i => mesh(tilt(T, cy, ring(i * X, cy + (i ? 0 : .1), i ? .325 : .36, .268, .062)), [i * X - .4, .05, -.1], [i * X + .4, 1.05, .6], .04, SLOT.pale)); return join(s, ...r); }), 'body');
    const f = face(cy); B.root.add(f);
    const eyes = makeEyes(B.U, [-1, 0, 1].map(i => [i * X, i ? 0 : .1, i ? .235 : .27, .222]), .06); f.add(eyes.mesh); eyes.mesh.userData.part = 'control';
    const open = [0, 1, 2].map(i => B.spring(i === 1 ? 0 : 1, 1.5)), s = B.spring(1, 1);
    return { foot: [.66, .3], top: [.96, -.1], h: 1.02, eyes, val: s, eyeAt: [0, cy, .2], travel: .6, own: true,
      aim(v) { s.to(v); open.forEach((o, i) => o.to(i === v ? 0 : 1)); },
      frame() { const u = eyes.E.uShut.value; u.set(clamp(open[0].x, -.2, 1), clamp(open[1].x, -.2, 1), clamp(open[2].x, -.2, 1)); return (s.x - 1) * .6; } };
  },

  // A lion whose mane never finishes loading.
  spinner(B) {
    const cy = .74, f = face(cy); B.root.add(f);
    const mane = B.add(f, once('mane', () => mesh(ring(0, 0, 0, .58, .155), [-.8, -.8, -.25], [.8, .8, .25], .055, SLOT.arc)), 'control');
    B.add(f, once('spinHead', () => mesh(melt(.14, egg(0, 0, .04, .46, .44, .36), ball(-.175, .1, .22, .19), ball(.175, .1, .22, .19)), [-.6, -.6, -.5], [.6, .6, .6], .05, SLOT.face)), 'body');
    const eyes = makeEyes(B.U, [[-.18, .1, .29, .19, -.08], [.18, .1, .29, .19, .08]], .08); f.add(eyes.mesh);
    const s = B.spring(0, 1); let a = 0;
    return { foot: [.42, .22], top: [1.4, -.06], h: 1.5, eyes, val: s, eyeAt: [0, .84, .3], mouth: [f, 0, -.15, .385, .85], travel: 0,
      aim() {}, frame(dt, speed) { a = (a + dt * (1.5 + 15 * speed)) % (Math.PI * 2); B.U.uTurn.value = a; B.U.uArc.value = lerp(.3 + .1 * Math.sin(a * .5), .55, speed); mane.scale.setScalar(1 + s.x * .1); return 0; }, get angle() { return a; } };
  },

  // Cheeks for minus and plus, the count on its belly.
  stepper(B) {
    const cy = .46, f = face(cy);
    B.add(B.root, once('stepper', () => join(mesh(carve(.05, melt(.18, tilt(T, cy, slab(0, cy, 0, .95, .43, .37, .4, .24)), ball(-.23, .88, .02, .205), ball(.23, .88, .02, .205)), tilt(T, cy, slab(0, cy, .42, .3, .3, .22, .12, .05))), [-1.1, -.05, -.6], [1.1, 1.25, .6], .042, SLOT.shell),
      mesh(tilt(T, cy, slab(0, cy, .25, .325, .325, .05, .14, .03)), [-.45, -.05, 0], [.45, 1, .6], .055, SLOT.pale))), 'body');
    B.root.add(f);
    const puck = (k, bars) => once(k, () => join(mesh(tilt(0, 0, slab(0, 0, 0, .225, .225, .1, .225, .08)), [-.3, -.3, -.15], [.3, .3, .15], .045, SLOT.accent), mesh(bars, [-.2, -.2, 0], [.2, .2, .2], .02, SLOT.pale)));
    const minus = B.add(f, puck('minus', slab(0, 0, .1, .115, .037, .035, .035, .03)), 'control'), plus = B.add(f, puck('plus', melt(.02, slab(0, 0, .1, .115, .037, .035, .035, .03), slab(0, 0, .1, .037, .115, .035, .035, .03))), 'control');
    const tex = digits(), map = tex.clone(); map.repeat.set(1, 1 / 10); const dm = new MeshBasicMaterial({ map, transparent: true, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2 });
    const num = B.add(f, once('num', () => new PlaneGeometry(.5, .5)), 'control', dm); num.position.set(0, 0, .303); num.castShadow = false;
    const eyes = makeEyes(B.U, [[-.23, .925, .085, .205, -.07], [.23, .925, .085, .205, .07]]); B.root.add(eyes.mesh);
    const s = B.spring(3, 1), a = B.spring(0, 2), b = B.spring(0, 2); let last = 3;
    return { foot: [.6, .32], top: [.94, -.16], h: 1.16, eyes, val: s, eyeAt: [0, .92, .1], travel: 0, side: v => v * .5,
      tune() { dm.color.copy(B.U.uPal.value[4]); },
      aim(v) { if (v !== last) (v > last ? b : a).kick(-3.2); s.to(v); this.kickSide = Math.sign(v - last); last = v; },
      frame() { map.offset.y = 1 - (s.x + 1) / 10; minus.position.set(-.6, -.03, .33 + clamp(a.x, -.1, .06)); plus.position.set(.6, -.03, .33 + clamp(b.x, -.1, .06)); num.material.opacity = 1; return 0; },
      dispose() { dm.dispose(); map.dispose(); } };
  },

  // It reads its own caret.
  input(B) {
    const cy = .43, f = face(cy);
    B.add(B.root, once('input', () => mesh(carve(.05, melt(.18, tilt(T, cy, slab(0, cy, 0, 1.0, .39, .36, .24, .2)), ball(-.25, .85, .0, .215), ball(.25, .85, .0, .215)), tilt(T, cy, slab(0, cy - .02, .43, .85, .235, .23, .12, .05))), [-1.15, -.05, -.6], [1.15, 1.25, .6], .042, SLOT.shell)), 'body');
    B.root.add(f);
    B.add(f, once('field', () => mesh(slab(0, -.02, .25, .9, .28, .05, .17, .03), [-1, -.4, .1], [1, .35, .4], .055, SLOT.pale)), 'control');
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const c = cv.getContext('2d'), map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
    const tm = new MeshBasicMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
    const W = 1.6, text = B.add(f, once('textPlane', () => new PlaneGeometry(1.6, .4)), 'control', tm); text.position.set(0, -.02, .306); text.castShadow = false;
    const caret = B.add(f, once('caret', () => mesh(slab(0, 0, 0, .024, .155, .022, .02, .018), [-.05, -.2, -.05], [.05, .2, .05], .016, SLOT.accent)), 'control');
    const eyes = makeEyes(B.U, [[-.25, .895, .065, .215, -.07], [.25, .895, .065, .215, .07]]); B.root.add(eyes.mesh);
    const s = B.spring(0, 1.4); let full = '', shown = '', wait = 0, still = 0;
    const redraw = () => {
      c.clearRect(0, 0, 512, 128); let size = 92; c.font = `700 ${size}px ${FONT}`; let w = c.measureText(shown).width; if (w > 470) { size = Math.max(54, size * 470 / w); c.font = `700 ${size}px ${FONT}`; w = c.measureText(shown).width; }
      const x = Math.min(16, 490 - w); c.fillStyle = '#' + B.U.uPal.value[4].getHexString(); c.textBaseline = 'middle'; c.fillText(shown, x, 68); map.needsUpdate = true; s.to((x + w + 9) / 512 * W - W / 2); still = 0; };
    s.snap(-.75);
    return { foot: [.7, .32], top: [.92, -.18], h: 1.12, eyes, val: s, eyeAt: [0, .9, .1], travel: 0,
      tune() { redraw(); }, aim(v) { full = v; },
      frame(dt) { wait -= dt; still += dt; if (shown !== full && wait <= 0) { shown = full.startsWith(shown) ? full.slice(0, shown.length + 1) : shown.slice(0, -1); wait = .045; redraw(); this.typed = true; }
        caret.position.set(s.x, -.02, .315); caret.visible = still < .5 || (still * 1.9) % 1 < .55; caret.scale.set(1 + Math.min(1.5, Math.abs(s.v) * .3), 1, 1); return s.x; },
      dispose() { tm.dispose(); map.dispose(); } };
  },
};

let strip; // 0 to 9 on one tall texture, shared; each stepper scrolls its own offset like an odometer
function digits() {
  if (strip) return strip; const cv = document.createElement('canvas'); cv.width = 128; cv.height = 1280; const c = cv.getContext('2d');
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 118px ${FONT}`; for (let i = 0; i < 10; i++) c.fillText(i, 64, i * 128 + 70);
  strip = new CanvasTexture(cv); strip.anisotropy = 4; return strip;
}
