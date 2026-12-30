// The shape of the land, once in JS and once in GLSL. The two must stay identical.
export const R = 16;
const dome = r => 2.3 * Math.pow(r / 16, 2.6) + (r > 14.5 ? (r - 14.5) ** 2 * .11 : 0);
export function heightAt(x, z) {
  return .17 * Math.sin(x * .42 + 1.3) * Math.cos(z * .36 - .4) + .11 * Math.sin(x * .23 - z * .51 + 2) - .2 - dome(Math.hypot(x, z));
}
export const TERRAIN_GLSL = /* glsl */`
float landHeight(vec2 p) {
  float r = length(p), e = max(r - 14.5, 0.);
  return .17 * sin(p.x * .42 + 1.3) * cos(p.y * .36 - .4) + .11 * sin(p.x * .23 - p.y * .51 + 2.) - .2 - 2.3 * pow(r / 16., 2.6) - e * e * .11;
}`;
