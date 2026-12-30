// Hide, horn and eyes. Standard materials patched the way ARCHITECTURE.md asks, so fog, dappled light and shadows come from the shared chunks.
import * as THREE from 'three';
export const NOISE = `
float rH(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float rN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(rH(i),rH(i+vec3(1,0,0)),f.x),mix(rH(i+vec3(0,1,0)),rH(i+vec3(1,1,0)),f.x),f.y),mix(mix(rH(i+vec3(0,0,1)),rH(i+vec3(1,0,1)),f.x),mix(rH(i+vec3(0,1,1)),rH(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
export function wetMaterial(ctx, o) { const full = ctx.quality.post === 'full', M = full ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial; return new M({ fog: true, metalness: 0, ...(full ? { clearcoat: .22, clearcoatRoughness: .25 } : {}), ...o }); }
/** The caiman's armour. u: { wet, breath } shared with the animator. */
export function hide(ctx, c, n, r, u, lod) {
  r.channel = 0; const m = wetMaterial(ctx, { map: c, normalMap: n, aoMap: r, roughnessMap: r, roughness: 1, envMapIntensity: 1 });
  m.onBeforeCompile = s => { s.uniforms.uWet = u.wet; s.uniforms.uBreath = u.breath;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform float uBreath;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vRest = position; transformed += objectNormal * uBreath * smoothstep(-.35, .0, position.z) * (1. - smoothstep(.25, .62, position.z)) * (1. - smoothstep(.2, .42, position.y)) * step(abs(position.x), .3);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; uniform float uWet; float rClay; ${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        rClay = texture2D(roughnessMap, vRoughnessMapUv).b; float a1 = rN(vRest * 5.3 + 3.), a2 = rN(vRest * 21.), asy = a1 * .65 + a2 * .35;   // breaks the mirrored halves apart
        diffuseColor.rgb *= .78 + .44 * asy; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.062, .045, .028) * (.7 + .6 * a2), smoothstep(.60, .74, rN(vRest * 3.1 + 11.)) * (1. - smoothstep(.1, .42, vRest.y)) * .55 * (1. - .5 * uWet));
        diffuseColor.rgb *= mix(1., .72, uWet);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(mix(roughnessFactor * 1.12 + .05, roughnessFactor * .78, uWet) + .10 * rClay * (1. - uWet) + (a2 - .5) * .10, .13, .95);`); };
  m.customProgramCacheKey = () => 'caiman-hide'; return m;
}
export function horn(ctx) { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, fog: true });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest; ${NOISE}`).replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb * (.72 + .5 * rN(vRest * vec3(420., 90., 420.)));'); };
  m.customProgramCacheKey = () => 'reptile-horn'; return m; }
/** A wet eyeball with a slit pupil. axis: which way the pupil points in the mesh's own space. shine: colour of the tapetum. */
export function eye(ctx, { axis, up = [0, 1, 0], iris, rim, slit = .10, irisAngle = .70, shine, shineGain = 1 }) {
  const u = { uAxis: { value: new THREE.Vector3(...axis).normalize() }, uUp: { value: new THREE.Vector3(...up).normalize() }, uIris: { value: new THREE.Color(...iris) }, uRim: { value: new THREE.Color(...rim) }, uSlit: { value: slit }, uAng: { value: irisAngle }, uShine: { value: new THREE.Color(...shine) }, uGain: { value: shineGain }, uLid: { value: 0 } };
  const m = new THREE.MeshPhysicalMaterial({ roughness: .30, envMapIntensity: .3, clearcoat: .7, clearcoatRoughness: .04, fog: true });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDir; varying vec3 vAxV; uniform vec3 uAxis;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDir = normalize(position); vAxV = normalMatrix * uAxis;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vDir, vAxV; uniform vec3 uAxis, uUp, uIris, uRim, uShine; uniform float uSlit, uAng, uGain, uLid; ${NOISE}`)
      .replace('#include <map_fragment>', `vec3 dD = normalize(vDir), sD = normalize(cross(uUp, uAxis)), tD = cross(uAxis, sD); float cA = dot(dD, uAxis), an = acos(clamp(cA, -1., 1.)); vec2 e2 = vec2(dot(dD, sD), dot(dD, tD)); float ph = atan(e2.y, e2.x);
        float str = rN(vec3(ph * 9., an * 7., 2.)) * .6 + rN(vec3(ph * 26., an * 16., 5.)) * .4; vec3 ic = mix(uIris * (.45 + 1.1 * str), uRim, smoothstep(uAng * .62, uAng, an)); ic = mix(ic, uRim * .5, smoothstep(uAng, uAng + .06, an));
        float w = uSlit * sqrt(max(0., 1. - pow(e2.y / (sin(uAng) * .86), 2.))); float pu = (1. - smoothstep(w - .005, w + .025, abs(e2.x))) * step(0., cA); ic *= 1. + .5 * (1. - smoothstep(w + .02, w + .12, abs(e2.x))); ic = mix(ic, vec3(.0015), pu); diffuseColor.rgb = ic;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float back = pow(max(dot(normalize(vAxV), normalize(vViewPosition)), 0.), 5.); totalEmissiveRadiance += uShine * uGain * back * (.25 + pu) * (1. - smoothstep(uAng * .5, uAng, an));`); };
  m.customProgramCacheKey = () => 'reptile-eye'; m.userData.u = u; return m;
}

/** Snake skin: a lattice of scales whose relief comes from a tile, each scale painted in one flat colour picked from the pattern map. */
export function snakeBody(ctx, pat, tile, { rep, cols, belly, total }, u) {
  const full = ctx.quality.post === 'full', m = full ? new THREE.MeshPhysicalMaterial({ iridescence: .30, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 420] }) : new THREE.MeshStandardMaterial(); m.fog = true; m.roughness = .34; m.normalMap = tile;
  m.onBeforeCompile = s => { s.uniforms.uPat = { value: pat }; s.uniforms.uWet = u.wet; const f = x => x.toFixed(4);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uPat; uniform float uWet; vec3 tN; ${NOISE}
      void sTry(vec2 pq, vec2 c, inout float b, inout vec2 bc) { float x = (pq.x - c.x) / .60, y = (pq.y - c.y) / .66, d = pow(pow(abs(x), 1.55) + pow(abs(y), 1.55), 1. / 1.55); if (d < 1.) { float h = (.46 + .40 * y) * (1. - pow(d, 5.)) + .16 * (1. - d * d); if (h > b) { b = h; bc = c; } } }`)
      .replace('#include <map_fragment>', `tN = texture2D(normalMap, vNormalMapUv).xyz;
        { float U = vNormalMapUv.x * 2. - 1., aU = abs(U), row = vNormalMapUv.y * ${f(rep)}, sg = U < 0. ? -1. : 1.; vec2 raw = vec2(vNormalMapUv.x, row / ${f(total)}), dx = dFdx(raw), dy = dFdy(raw), sn; float b = -1.;
          if (aU < ${f(1 - belly)}) { vec2 pq = vec2(aU / ${f(1 - belly)} * ${f(cols / 2)}, row), bc = pq; vec2 a = floor(pq + .5), e = floor(pq) + .5; sTry(pq, a, b, bc); sTry(pq, a + vec2(0., pq.y > a.y ? 1. : -1.), b, bc); sTry(pq, e, b, bc); sTry(pq, e + vec2(0., pq.y > e.y ? 1. : -1.), b, bc);
            sn = vec2(sg * min(bc.x * ${f((1 - belly) * 2 / cols)}, ${f(1 - belly)}) * .5 + .5, bc.y / ${f(total)}); }
          else sn = vec2(sg * ${f(1 - belly * .45)} * .5 + .5, (floor(row) + .5) / ${f(total)});
          float far = smoothstep(.35, 1.1, (abs(dx.y) + abs(dy.y)) * ${f(total)}); diffuseColor.rgb = textureGrad(uPat, mix(sn, raw, far), dx, dy).rgb * mix(.40, 1., tN.b) * (.84 + .32 * rH(vec3(sn * vec2(317., 1900.), 1.))) * mix(1., .80, uWet); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.56, roughness, tN.b) * mix(1., .72, uWet);')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3(tN.xy * 2. - 1., 0.); mapN.z = sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN);'); };
  m.customProgramCacheKey = () => 'snake-body'; return m;
}
export function snakeHead(ctx, c, n, r, u) {
  r.channel = 0; const full = ctx.quality.post === 'full', o = { map: c, normalMap: n, aoMap: r, roughnessMap: r, roughness: 1.1, fog: true }, m = full ? new THREE.MeshPhysicalMaterial({ ...o, iridescence: .25, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 420] }) : new THREE.MeshStandardMaterial(o);
  m.onBeforeCompile = s => { s.uniforms.uWet = u.wet; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(1., .80, uWet);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= mix(1., .72, uWet);'); };
  m.customProgramCacheKey = () => 'snake-head'; return m;
}
