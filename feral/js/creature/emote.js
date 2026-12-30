// Small sticker that pops above the head. Four shared textures, one sprite per creature.
import { Sprite, SpriteMaterial, CanvasTexture, SRGBColorSpace } from 'three';
import { Spring } from '../spring.js';
const cache = {};
function sticker(kind) {
  if (cache[kind]) return cache[kind];
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.lineJoin = c.lineCap = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const put = (draw, fill) => { c.lineWidth = 22; c.strokeStyle = '#fff'; draw(true); c.fillStyle = fill; draw(false); };
  if (kind === 'heart') put(s => { c.beginPath(); c.moveTo(64, 104); c.bezierCurveTo(4, 62, 22, 18, 46, 22); c.bezierCurveTo(56, 23, 62, 32, 64, 40); c.bezierCurveTo(66, 32, 72, 23, 82, 22); c.bezierCurveTo(106, 18, 124, 62, 64, 104); s ? c.stroke() : c.fill(); }, '#ff3d6e');
  else if (kind === 'zzz') for (const [x, y, s] of [[34, 92, 34], [62, 62, 44], [96, 34, 54]]) put(k => { c.font = `800 ${s}px "Baloo 2", system-ui, sans-serif`; c.lineWidth = 14; k ? c.strokeText('Z', x, y) : c.fillText('Z', x, y); }, '#4c5fd8');
  else put(k => { c.font = '800 104px "Baloo 2", system-ui, sans-serif'; k ? c.strokeText(kind, 64, 68) : c.fillText(kind, 64, 68); }, kind === '!' ? '#ff5a1f' : '#1f8fff');
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; return cache[kind] = t;
}
export function makeEmote() {
  const mat = new SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false }), sp = new Sprite(mat), s = new Spring(0, 320, 15); sp.visible = false; sp.raycast = () => {}; let age = 9, kind = '', life = 1.5;
  return { sprite: sp, show(k) { kind = k; mat.map = sticker(k); mat.needsUpdate = true; age = 0; life = k === 'zzz' ? 2.4 : 1.5; s.snap(0); s.to(1); sp.visible = true; },
    update(dt, y) { if (!sp.visible) return; age += dt; if (age > life - .25) s.to(0); const k = Math.max(0, s.step(dt)), drift = kind === 'heart' || kind === 'zzz' ? age * .28 : 0;
      sp.scale.setScalar(.62 * k + .001); sp.position.set(kind === 'zzz' ? .35 + drift * .4 : Math.sin(age * 5) * .04, y + .3 + drift, 0); mat.opacity = Math.min(1, (life - age) * 4); mat.rotation = kind === '!' ? Math.sin(age * 22) * .16 * Math.max(0, 1 - age * 1.6) : 0; if (age > life) sp.visible = false; },
    dispose() { mat.dispose(); } };
}
