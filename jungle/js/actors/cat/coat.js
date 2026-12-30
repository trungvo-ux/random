// The coat: a lit skin, and shells of hair drawn over it as instances of the same skinned mesh.
import * as THREE from 'three';

// One animal's colour, from the shared picture. A panther is the same coat with the lights almost out: the rosettes survive as a deeper black.
const TINT = /* glsl */`
uniform float uDark; uniform vec3 uTint;
vec3 coat(vec3 c, vec3 m) {
  c *= mix(vec3(1.), uTint * (.90 - .16 * smoothstep(.35, .75, c.b)), m.g);   // white fur is never paper white out here
  if (uDark > 0.) { float l = dot(c, vec3(.3, .55, .15)); vec3 b = mix(vec3(.0145, .0112, .0096), vec3(.0050, .0046, .0048), m.b) * (.60 + .9 * sqrt(l)); vec3 s = c * vec3(.11, .11, .12); c = mix(c, mix(s, b, m.g), uDark); }
  return c;
}`;
const patch = (m, key, f) => { m.onBeforeCompile = f; m.customProgramCacheKey = () => 'cat-' + key; return m; };

export function skinMaterial(data, u) {
  return patch(new THREE.MeshStandardMaterial({ map: data.color, normalMap: data.normal, roughness: 1, metalness: 0, fog: true, envMapIntensity: .8 }), 'skin', s => {
    Object.assign(s.uniforms, { uMask: { value: data.mask }, uCover: u.cover, uDark: u.dark, uTint: u.tint, uWet: u.wet });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMask; uniform float uCover, uWet;' + TINT)
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 mk = texture2D(uMask, vMapUv).rgb; diffuseColor.rgb = coat(diffuseColor.rgb, mk) * mix(1., .40, uCover * mk.g);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.40, mix(.78, .55, uWet), mk.g);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mk.r; reflectedLight.indirectSpecular *= mk.r * mk.r * mix(1., .35, mk.g); reflectedLight.directDiffuse *= .55 + .45 * mk.r; reflectedLight.directSpecular *= mix(1., .45, mk.g);');
  });
}

export function furMaterial(ctx, data, u) {
  const m = new THREE.MeshStandardMaterial({ map: data.color, roughness: .72, metalness: 0, fog: true, envMapIntensity: .8 });
  if (ctx.quality.msaa > 0) m.alphaToCoverage = true;
  return patch(m, 'fur' + (ctx.quality.msaa > 0), s => {
    Object.assign(s.uniforms, { uMask: { value: data.mask }, uShells: u.shells, uLen: { value: data.h.fur }, uSway: u.sway, uDark: u.dark, uTint: u.tint, uWet: u.wet, uSun: ctx.u.sunDir, uSunCol: ctx.u.sunColor, uFluff: u.fluff });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFur; uniform float uShells, uLen, uFluff, uWet; uniform vec3 uSway; varying float vSh, vLen; varying vec3 vHair;')
      .replace('#include <begin_vertex>', `
        float sh = (float(gl_InstanceID) + 1.) / uShells, fl = max(aFur.w, 0.) * uLen * uFluff; vSh = sh; vLen = max(aFur.w, 0.);
        vec3 cb = aFur.xyz + vec3(0., -.25, 0.) + uSway * (.35 + fl * 22.); cb -= normal * dot(cb, normal);
        // hair leaves the skin at a slant and lies down along the coat
        vec3 transformed = position + fl * (normal * (sh * mix(.60, .34, uWet)) + cb * (.42 * sh + .40 * sh * sh));`)
      .replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n{ vec3 hd = normalize(normal * .45 + cb0()); vHair = normalize(normalMatrix * (skinMatrix * vec4(hd, 0.)).xyz); }')
      .replace('void main() {', 'vec3 cb0() { return aFur.xyz * (.42 + .8 * (float(gl_InstanceID) + 1.) / uShells); }\nvoid main() {');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D uMask; uniform float uShells, uWet; uniform vec3 uSun, uSunCol; varying float vSh, vLen; varying vec3 vHair;${TINT}
        vec3 hash3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }`)
      .replace('#include <map_fragment>', `
        // strands on a jittered grid; the grid coarsens with distance so a strand never gets thinner than a pixel or so
        vec2 fw = fwidth(vMapUv); float px = max(fw.x, fw.y), lvl = max(0., ceil(log2(max(px * 1150. * 1.15, 1e-4)))), S = 1150. / exp2(lvl);
        vec2 g = vMapUv * S, id = floor(g); vec3 r = hash3(id + lvl * 37.); vec2 q = fract(g) - .5 - (r.xy - .5) * .5;
        float clump = hash3(floor(vMapUv * 210.) + 7.).x, tall = mix(.55, 1., r.z) * mix(.80, 1., clump), rad = .62 * sqrt(max(1. - vSh / tall, 0.)) + .02;
        rad *= 1. + .30 * min(lvl, 1.); float d = length(q), aa = max(fwidth(g.x) + fwidth(g.y), .001) * .5; if (vLen < .02 || vSh > tall || d > rad + aa * .5) discard;
        vec4 tx = texture2D(map, vMapUv); vec3 mk = texture2D(uMask, vMapUv).rgb;
        diffuseColor.rgb = coat(tx.rgb, mk) * (.82 + .36 * r.x); float far = 1. / (1. + lvl * .55); diffuseColor.rgb = mix(coat(tx.rgb, mk), diffuseColor.rgb, far); diffuseColor.rgb *= mix(1. - .62 * far, 1. + .15 * far, pow(vSh, .75));
        #ifdef ALPHA_TO_COVERAGE
          diffuseColor.a = clamp((rad - d) / aa + .5, 0., 1.);
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 sunV = normalize((viewMatrix * vec4(uSun, 0.)).xyz), V0 = normalize(vViewPosition), trueN = normal; normal = normalize(normal + sunV * .38 + (r - .5) * .55 * far);   // hair scatters light past the terminator`)
      .replace('#include <aomap_fragment>', `
        float ao = mk.r * mix(.50, .92, vSh); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * .30;
        vec3 E = reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(.004)); E = min(E, vec3(6.));   // sun that got here, shadows and dapple included
        vec3 T = normalize(vHair + trueN * (r.y - .5) * .35 * far), Hh = normalize(sunV + V0); float th = dot(T, Hh), si = sqrt(max(1. - th * th, 0.)), nv = clamp(dot(trueN, V0), 0., 1.);
        float k1 = pow(si, mix(70., 34., uWet)), th2 = dot(normalize(T + trueN * .22), Hh), k2 = pow(sqrt(max(1. - th2 * th2, 0.)), 14.);
        float sheen = mix(1., .55, mk.b); reflectedLight.directSpecular = E * (k1 * .055 * (1. + uWet) + k2 * .16 * (diffuseColor.rgb + uDark * .020 * sheen)) * vSh * sheen;
        float back = pow(clamp(dot(V0, -sunV) * .5 + .5, 0., 1.), 3.); reflectedLight.directDiffuse += E * (diffuseColor.rgb + .02) * pow(1. - nv, 2.5) * (.35 + 2.6 * back) * vSh;
        reflectedLight.directDiffuse *= mix(.62, 1.06, vSh);`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n#ifdef ALPHA_TO_COVERAGE\n gl_FragColor.a = diffuseColor.a;\n#endif');
    if (m.alphaToCoverage) s.fragmentShader = '#ifndef ALPHA_TO_COVERAGE\n#define ALPHA_TO_COVERAGE\n#endif\n' + s.fragmentShader;
  });
}

export function eyeMaterial(ctx, u) {
  return patch(new THREE.MeshStandardMaterial({ roughness: .06, metalness: 0, fog: true, envMapIntensity: 1.3 }), 'eye', s => {
    Object.assign(s.uniforms, { uPupil: u.pupil, uIris: u.iris, uShine: u.shine });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE = uv * 2. - 1.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vE; uniform float uPupil, uShine; uniform vec3 uIris; float hs(float n) { return fract(sin(n * 127.1) * 43758.5453); }`)
      .replace('#include <map_fragment>', `
        vec3 vd = normalize(vViewPosition); vec2 e = vE; float rr = length(e), an = atan(e.y, e.x); float f1 = an * 14.3, f2 = an * 31.8;
        float fib = mix(hs(floor(f1)), hs(floor(f1) + 1.), smoothstep(0., 1., fract(f1))) * .6 + mix(hs(floor(f2) + 50.), hs(floor(f2) + 51.), smoothstep(0., 1., fract(f2))) * .4;
        float t = clamp((rr - uPupil) / (.80 - uPupil), 0., 1.); vec3 ir = mix(uIris * vec3(.62, .95, .60), uIris, smoothstep(.0, .5, t)); ir *= .62 + .65 * fib * smoothstep(0., .25, t); ir = mix(ir, ir * vec3(.45, .28, .15), smoothstep(.62, 1., t));
        float pup = smoothstep(uPupil + .025, uPupil - .015, rr), limb = smoothstep(.74, .84, rr); vec3 c = mix(ir, vec3(.030, .018, .012), limb); c = mix(c, vec3(.003), pup);
        c *= mix(.32, 1., smoothstep(.62, .05, e.y)) * mix(.5, 1., smoothstep(-.75, -.4, e.y)); diffuseColor.rgb = c;`)
      .replace('#include <aomap_fragment>', `
        vec3 rv = reflect(-vd, normal); float up = dot(rv, (viewMatrix * vec4(0., 1., 0., 0.)).xyz); reflectedLight.indirectSpecular += vec3(.55, .66, .70) * smoothstep(.45, .95, up) * .045;
        float lit = min(dot(reflectedLight.directDiffuse, vec3(12.)), 1.), facing = pow(max(dot(normalize(vNormal), vd), 0.), 6.);
        totalEmissiveRadiance += vec3(.62, 1., .42) * uShine * facing * (1. - lit * .8) * smoothstep(uPupil + .10, uPupil * .2, rr);`);
  });
}

export function hardMaterial() {
  return patch(new THREE.MeshStandardMaterial({ roughness: .4, fog: true, envMapIntensity: .8 }), 'hard', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFur; varying vec4 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = aFur * aFur;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vC;').replace('#include <map_fragment>', 'diffuseColor.rgb = vC.rgb;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vC.a;');
  });
}
