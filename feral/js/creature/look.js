// Colour and material. One physical "vinyl" material per creature; each vertex carries a palette slot, so a retune only writes uniforms.
import { Color, MeshPhysicalMaterial, DataTexture, DataUtils, HalfFloatType, RGBAFormat, LinearFilter, EquirectangularReflectionMapping, Vector3 } from 'three';
import { CHECK } from './geo.js';

export const SLOT = { shell: 0, deep: 1, accent: 2, pale: 3, ink: 4, dyn: 5, fill: 6, bands: 7, arc: 8, check: 9, foot: 10, face: 11 };

// ---- colour: pick by perceived lightness so yellow, blue and pink all look equally saturated -----------------------------
const cbrt = Math.cbrt, tmp = new Color();
function oklab(c) { const l = cbrt(.4122214708 * c.r + .5363325363 * c.g + .0514459929 * c.b), m = cbrt(.2119034982 * c.r + .6806995451 * c.g + .1073969566 * c.b), s = cbrt(.0883024619 * c.r + .2817188376 * c.g + .6299787005 * c.b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; }
function fromOk(L, a, b, out) { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return out.setRGB(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s); }
const inside = c => c.r >= -.002 && c.g >= -.002 && c.b >= -.002 && c.r <= 1.002 && c.g <= 1.002 && c.b <= 1.002;
// pull: how far from the hue's natural lightness towards L. chroma: share of the most the screen can show there.
export function paint(out, hue, L, pull = .5, chroma = .95) {
  const [l0, a, b] = oklab(tmp.setHSL(hue / 360, 1, .5)), h = Math.atan2(b, a), l = l0 + (L - l0) * pull, ch = Math.cos(h), sh = Math.sin(h);
  let lo = 0, hi = .34; for (let i = 0; i < 9; i++) { const c = (lo + hi) / 2; inside(fromOk(l, ch * c, sh * c, out)) ? lo = c : hi = c; }
  fromOk(l, ch * lo * chroma, sh * lo * chroma, out); out.r = Math.max(0, out.r); out.g = Math.max(0, out.g); out.b = Math.max(0, out.b); return out;
}

// ---- a small photo studio to reflect: big soft box overhead, a window, a warm floor ----------------------------------------
let studio;
export function studioMap() {
  if (studio) return studio;
  const W = 128, H = 64, d = new Uint16Array(W * H * 4), s = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const v = (j + .5) / H, u = (i + .5) / W, el = (v - .5) * Math.PI, az = (u - .5) * Math.PI * 2, y = Math.sin(el), x = Math.cos(el) * Math.sin(az), z = Math.cos(el) * Math.cos(az);
    let r = .42 + .3 * y, g = .46 + .34 * y, b = .5 + .42 * y;                                   // sky
    const f = s(.05, -.25, y); r += (.3 - r) * f; g += (.27 - g) * f; b += (.2 - b) * f;           // floor
    const soft = s(.55, .72, y) * s(.75, .6, Math.abs(x + .15)); r += soft * 3.2; g += soft * 3.05; b += soft * 2.8;
    const win = s(.16, .24, y) * s(.62, .54, y) * s(.2, .28, Math.abs(x)) * s(.9, .82, Math.abs(x)); r += win * 1.5; g += win * 1.6; b += win * 1.75;
    const k = (j * W + i) * 4; d[k] = DataUtils.toHalfFloat(r); d[k + 1] = DataUtils.toHalfFloat(g); d[k + 2] = DataUtils.toHalfFloat(b); d[k + 3] = DataUtils.toHalfFloat(1);
  }
  studio = new DataTexture(d, W, H, RGBAFormat, HalfFloatType); studio.mapping = EquirectangularReflectionMapping; studio.minFilter = studio.magFilter = LinearFilter; studio.needsUpdate = true;
  return studio;
}

// ---- uniforms shared by the vinyl and the eyes ---------------------------------------------------------------------------
export function makePalette() {
  const c = () => new Color();
  return { uPal: { value: [c(), c(), c(), c(), c(), c()] }, uTop: { value: c() }, uRest: { value: c() }, uGlow: { value: 0 }, uFill: { value: 0 }, uTurn: { value: 0 }, uArc: { value: .3 }, uDraw: { value: 1 }, uRip: { value: 0 }, uRipAmp: { value: 0 }, uEyeLid: { value: c() } };
}
export function tunePalette(U, g) {
  const p = U.uPal.value;
  const sunny = Math.max(0, 1 - Math.abs(g.hue - 58) / 34); // yellows go to mustard if darkened, so leave them bright
  const warm = Math.max(0, 1 - Math.abs((g.hue + 170) % 360 - 175) / 30); // reds drift to orange under bright sun, so deepen and cool them
  paint(p[0], g.hue - 9 * warm - 9 * sunny, .6 - .06 * warm, .82 - .7 * sunny, 1); paint(U.uTop.value, g.hue + 4 - 9 * warm - 9 * sunny, .7 - .08 * warm, .62 - .5 * sunny, 1); paint(p[1], g.hue - 8 - 14 * sunny, .42, .75 - .25 * sunny, .95);
  U.uEyeLid.value.copy(p[0]).lerp(U.uTop.value, .3);
  const sun2 = Math.max(0, 1 - Math.abs(g.hue2 - 58) / 34); paint(p[2], g.hue2 - 6 * sun2, .66, .72 - .6 * sun2, 1); paint(p[3], g.hue2, .965, 1, .3); paint(p[4], g.hue, .23, 1, .55); paint(U.uRest.value, g.hue, .4, 1, .7);
}

const vHead = `
attribute float slot; attribute float path; varying float vSlot; varying vec3 vObj; varying float vInst;
uniform float uDraw, uRip, uRipAmp;
const vec2 CA = vec2(${CHECK[0]}), CB = vec2(${CHECK[1]}), CC = vec2(${CHECK[2]});
`, vBody = `
vSlot = slot; vObj = position; vInst = 0.;
#ifdef USE_INSTANCING
vInst = float(gl_InstanceID);
#endif
if (slot > 8.5 && slot < 9.5) {
  float k = distance(CA, CB) / (distance(CA, CB) + distance(CB, CC)), q = min(path, uDraw);
  transformed.xy += q < k ? mix(CA, CB, q / k) : mix(CB, CC, (q - k) / (1. - k));
  transformed *= smoothstep(0., .06, uDraw);
} else if (slot > 9.5 && slot < 10.5) {
  float low = 1. - smoothstep(.0, .2, position.y);
  transformed.xz *= 1. + low * uRipAmp * sin(position.z * 9. + uRip);
  transformed.y += (1. - low) * uRipAmp * .5 * sin(position.z * 9. + uRip + 1.);
}
`, fHead = `
varying float vSlot; varying vec3 vObj; varying float vInst;
uniform vec3 uPal[6], uTop, uRest; uniform float uGlow, uFill, uTurn, uArc;
vec3 slotColor() {
  int s = int(vSlot + .5);
  if (s == ${SLOT.shell} || s == ${SLOT.foot}) return mix(uPal[0], uTop, smoothstep(.3, 1.2, vObj.y) * .5);
  if (s == ${SLOT.deep}) return uPal[1];
  if (s == ${SLOT.accent}) return uPal[2];
  if (s == ${SLOT.pale} || s == ${SLOT.check}) return uPal[3];
  if (s == ${SLOT.ink}) return uPal[4];
  if (s == ${SLOT.dyn}) return uPal[5];
  if (s == ${SLOT.fill}) { float w = fwidth(vObj.x) + 1e-4; return mix(uPal[2], uRest, smoothstep(uFill - w, uFill + w, vObj.x)); }
  if (s == ${SLOT.bands}) return mix(uPal[0], uTop, mod(floor(vInst + .5), 2.) * .85);
  if (s == ${SLOT.arc}) {
    float a = fract((atan(vObj.x, vObj.y) - uTurn) / 6.2831853), len = uArc, w = .006;
    float on = smoothstep(1. - len - w, 1. - len + w, a) ; float tail = smoothstep(1. - len, 1., a);
    return mix(uPal[3], mix(mix(uPal[2], uPal[3], .45), uPal[2], tail), on);
  }
  return uPal[0];
}
`;
export function vinyl(U, opts = {}) {
  const m = new MeshPhysicalMaterial({ color: 0xffffff, roughness: .4, metalness: 0, clearcoat: 1, clearcoatRoughness: .1, envMap: studioMap(), envMapIntensity: .7, ...opts });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + vHead).replace('#include <begin_vertex>', '#include <begin_vertex>' + vBody);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        { vec3 toEye = normalize(vViewPosition); float nv = dot(normal, toEye); if (nv < .06) { normal = normalize(normal + toEye * (.06 - nv)); nonPerturbedNormal = normal; } } // no black rims on facets that turn away`).replace('#include <common>', '#include <common>' + fHead)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = slotColor();')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.);
        totalEmissiveRadiance += diffuseColor.rgb * (uGlow + rim * (.12 + uGlow));`);
  };
  m.customProgramCacheKey = () => 'feral-vinyl';
  return m;
}
