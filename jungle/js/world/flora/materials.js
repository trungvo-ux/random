// Leaf, crown, bark and liana materials: MeshStandard with the instance transform, wind, parting, translucency and moss patched in.
// Every flora mesh sits at the world origin; each instance carries aI0 (xyz, scale), aI1 (yaw, ground slope x, ground slope z, height stretch), aI2 (cross-fade, hue 0..1, seed 0..1, light 0..1).
import * as THREE from 'three';

const VERT_PARS = /* glsl */`
attribute vec4 aI0, aI1, aI2, aC;
uniform float uTime; uniform vec3 uWind, uSunW; uniform vec4 uPush[6]; uniform float uSway;
varying vec4 vC; varying vec4 vI; varying vec3 vL; varying vec3 vLN; varying float vUp;
vec3 fRot(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, c * v.z - s * v.x); }
vec3 floraPos(vec3 p, vec3 n){
  
  #ifdef LENGTHWAYS
    vec3 q = p * vec3(aI0.w, aI0.w, aI0.w * aI1.w);
  #else
    vec3 q = p * vec3(aI0.w, aI0.w * aI1.w, aI0.w);
  #endif
   vL = q; vUp = q.y; q = fRot(q, aI1.x);
  q.y += dot(aI1.yz, q.xz) * (1. - smoothstep(.8, 4., q.y));
  vec3 w = q + aI0.xyz;
  #ifdef LEAFY
    float lh = fract(floor(aC.a * 255. + .5) * .6180339 + aI2.z); if (aI2.x >= 0. ? lh >= aI2.x : lh < -aI2.x) return aI0.xyz;   // detail levels swap leaf by leaf
  #endif
  float sw = SWAY_CH; float ph = dot(aI0.xz, vec2(.11, .17)) + aI2.z * 2.;
  float gust = .55 + .45 * sin(uTime * .37 + ph * .6) * sin(uTime * .23 - ph * .3 + 1.7), a = uWind.y * uSway * sw * sw;
  w.xz += normalize(uWind.xz + 1e-4) * a * (.45 * gust + .55 * gust * sin(uTime * (1.1 + aI2.z * .5) + ph * 5.)) + vec2(-uWind.z, uWind.x) * a * .35 * sin(uTime * 1.7 + ph * 9.);
  #ifdef LEAFY
    float fl = aC.b * uWind.y * gust; w += n * fl * FLUTTER * (sin(uTime * (3.1 + aC.a * 2.) + aC.a * 40. + ph * 3.) + .5 * sin(uTime * 7.3 + aC.a * 90.)); 
  #endif
  #ifdef PARTING
    // a plant leans away as one: every leaf of it goes the same way, by an amount that changes slowly, so nothing is torn or drawn out round the body
    for (int i = 0; i < 6; i++) { vec4 b = uPush[i]; if (b.w <= 0.) continue; vec3 d = w - vec3(b.x, b.y + .5, b.z); d.y *= .5; float k = clamp(1. - length(d) / (b.w + 1.5), 0., 1.); if (k <= 0.) continue; k *= k * (3. - 2. * k) * min(1., aC.g * 1.6 + aC.b * .3);
      vec2 o = aI0.xz - b.xz + .3 * vec2(sin(aI2.z * 6.28), cos(aI2.z * 6.28)); w.xz += o / max(length(o), .05) * k * .95; w.y -= k * k * .42 * min(1., vUp); }
  #endif
  return w; }
`;
const FRAG_PARS = /* glsl */`
varying vec4 vC; varying vec4 vI; varying vec3 vL; varying vec3 vLN; varying float vUp; uniform float uWet, uLens;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void crossfade(float f){ if (f > .996) return; float n = ign(gl_FragCoord.xy); if (f >= 0. ? n >= f : n < -f) discard; }
vec3 toView(vec3 v){ return normalize((viewMatrix * vec4(v, 0.)).xyz); }
`;
// A leaf passes roughly half as much light as it reflects, shifted to yellow-green. The wrapper sees each light after its shadow has been applied.
const THROUGH = /* glsl */`
uniform vec3 uThrough; float fThin = 1.;
void RE_Direct_Leaf(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight){
  RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  float back = saturate(.25 - .85 * dot(geometryNormal, directLight.direction)), aim = pow(saturate(dot(geometryViewDir, -directLight.direction)), 5.);
  reflectedLight.directDiffuse += directLight.color * (back * (.8 + 1.6 * aim)) * uThrough * fThin * (material.diffuseColor + vec3(.006, .010, .0)) * RECIPROCAL_PI;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Leaf
`;
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('flora shader: missing ' + a); return s.replace(a, b); };

function vertex(sh, ctx, sway) {
  Object.assign(sh.uniforms, { uTime: ctx.u.time, uSunW: ctx.u.sunDir, uWind: ctx.u.wind, uPush: ctx.u.push, uSway: { value: sway }, uWet: ctx.flora.wet, uLens: ctx.flora.lens });
  let v = swap(sh.vertexShader, '#include <common>', '#include <common>\n' + VERT_PARS);
  if (v.includes('#include <beginnormal_vertex>') && !v.includes('vHighPrecisionZW')) v = swap(v, '#include <beginnormal_vertex>', 'vec3 objectNormal = fRot(normal / vec3(1., aI1.w, 1.), aI1.x); objectNormal.xz -= aI1.yz * objectNormal.y * (1. - smoothstep(.8, 4., position.y * aI0.w)); objectNormal = normalize(objectNormal); vLN = normal; vC = aC; vI = aI2;');
  else v = swap(v, '#include <begin_vertex>', 'vec3 objectNormal = fRot(normal, aI1.x); vLN = normal; vC = aC; vI = aI2;\n#include <begin_vertex>');
  if (v.includes('#include <shadowmap_vertex>') && sway !== null) v = v.replace('#include <shadowmap_vertex>', '#ifdef LEAFY\n transformedNormal = (viewMatrix * vec4(uSunW, 0.)).xyz * 2.;\n#endif\n#include <shadowmap_vertex>');   // lift thin leaves towards the sun, whichever side is lit
  sh.vertexShader = swap(v, '#include <begin_vertex>', 'vec3 transformed = floraPos(position, objectNormal);');
}
const LEAF_MAP = size => /* glsl */`
  float camD = length(vViewPosition); if (camD < uLens) { float t = vC.b < .015 ? uLens : uLens * (.42 + .58 * fract(floor(vC.a * 255. + .5) * .6180339 + .37)); vec2 lu = vMapUv * 300.; float bl = .5 + .25 * (sin(lu.x + 1.7 * sin(lu.y * .7)) + sin(lu.y * 1.1 + 1.3 * sin(lu.x * .8))); if (mix(bl, ign(gl_FragCoord.xy + 17.), .3) > smoothstep(t * .78, t, camD)) discard; }   // whole leaves let go one after another as they near the lens
  vec3 fN = texture2D(normalMap, vNormalMapUv).xyz; vec2 fdx = dFdx(vMapUv) * ${size}., fdy = dFdy(vMapUv) * ${size}.; float mip = max(0., .5 * log2(max(dot(fdx, fdx), dot(fdy, fdy)) + 1e-6));
  diffuseColor.a = fN.z * (1. + min(mip, 5.) * .22);
  #ifdef CLUSTER
  diffuseColor.a *= smoothstep(.10, .40, abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition))));   // cards seen edge-on melt away instead of smearing
  #endif
  if (diffuseColor.a < alphaTest * .8) discard;
  vec3 leafC = texture2D(map, vMapUv).rgb; float hu = clamp(vC.a * .55 + vI.y * .55 - .05, 0., 1.);
  leafC *= mix(vec3(.72, .84, .92), vec3(1.42, 1.22, .72), hu) * (.80 + .45 * vI.w);
  { float lm = dot(leafC, vec3(.30, .59, .11)); leafC = mix(vec3(lm) * vec3(1.06, 1.02, .78), leafC, .74); }
  #ifndef CLUSTER
  if (!gl_FrontFacing) leafC = mix(leafC, vec3(dot(leafC, vec3(.33)))*vec3(.95,1.08,.8), .28) * 1.22;
  #endif
  if (vC.b < .015) leafC *= 1.5; diffuseColor.rgb = leafC;`;

export function leafMaterial(ctx, { map, normal, sway = .16, flutter = .014, part = true, cluster = false, size = 2048, through = [1.85, 1.9, .62], key }) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap: normal, normalScale: new THREE.Vector2(1, -1), side: THREE.DoubleSide, alphaTest: .45, roughness: .46, metalness: 0, envMapIntensity: 1 });
  if (ctx.quality.msaa > 0) m.alphaToCoverage = true;
  m.defines = { ...m.defines, LEAFY: '', SWAY_CH: 'aC.g', FLUTTER: flutter.toFixed(4) }; if (part) m.defines.PARTING = ''; if (ctx.quality.name === 'low') m.defines.CHEAP = ''; if (cluster) m.defines.CLUSTER = '';
  m.onBeforeCompile = sh => { vertex(sh, ctx, sway); sh.uniforms.uThrough = { value: new THREE.Vector3(...through) }; let f = sh.fragmentShader;
    f = swap(f, '#include <common>', '#include <common>\n' + FRAG_PARS); f = swap(f, '#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + THROUGH); f = swap(f, '#include <map_fragment>', LEAF_MAP(size));
    f = swap(f, '#include <roughnessmap_fragment>', `float topside = saturate(vLN.y * (gl_FrontFacing ? 1. : -1.) * .7 + .5), drops = fract(sin(dot(floor(vMapUv * 900.), vec2(12.99, 78.23))) * 43758.5);
      float roughnessFactor = roughness * mix(1.18, .60, uWet * topside) + .10 * (fN.x - .5) + (gl_FrontFacing ? 0. : .22) + min(mip, 4.) * .045;`);
    if (cluster) f = swap(f, '#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
    f = swap(f, '#include <normal_fragment_maps>', 'vec3 mapN = vec3(fN.xy * 2. - 1., 0.); mapN.z = sqrt(saturate(1. - dot(mapN.xy, mapN.xy))); mapN.xy *= normalScale; normal = normalize(tbn * mapN);');
    f = swap(f, '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n fThin = vC.r * (.55 + .9 * smoothstep(.02, .22, leafC.g)) * smoothstep(0., .035, vC.b);');
    f = swap(f, '#include <aomap_fragment>', `
#if defined(USE_ENVMAP) && !defined(CHEAP)
 reflectedLight.indirectDiffuse += getIBLIrradiance(-geometryNormal) * material.diffuseColor * uThrough * fThin * .13;
#endif
 float fao = mix(vC.r, 1., .12) * mix(.55, 1., smoothstep(0., .55, vUp)); reflectedLight.indirectDiffuse *= fao * fao * 1.1; reflectedLight.indirectSpecular *= fao * fao * .85; reflectedLight.directDiffuse *= mix(.55, 1., fao); reflectedLight.directSpecular *= fao;\n reflectedLight.indirectDiffuse += reflectedLight.indirectDiffuse * vec3(.30, .38, .04) * fThin;`);
    sh.fragmentShader = f; m.userData.sh = sh; };
  m.customProgramCacheKey = () => 'flora-leaf' + key + cluster + part + size; m.userData.depth = depthMaterial(ctx, m, sway, part); return m;
}
function depthMaterial(ctx, src, sway, part) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking, side: THREE.DoubleSide, alphaTest: src.alphaTest || 0, map: src.map ? src.normalMap : null }); d.defines = { ...src.defines };
  d.onBeforeCompile = sh => { vertex(sh, ctx, sway); if (src.map && src.defines.LEAFY !== undefined) sh.fragmentShader = swap(sh.fragmentShader, '#include <map_fragment>', 'diffuseColor.a = texture2D(map, vMapUv).b * 1.25;'); };
  d.customProgramCacheKey = () => 'flora-depth' + part + (src.defines.LEAFY !== undefined) + sway + (src.defines.LIANA !== undefined) + (src.defines.LENGTHWAYS !== undefined); return d;
}

export function barkMaterial(ctx, { map, normal, moss, mossN, tri = 0, sway = .35, wet = 1, mossy = 1, key, rough = .82, bump = 1.15, lengthways = false }) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap: normal, roughness: rough, metalness: 0 }); m.defines = { ...m.defines, SWAY_CH: 'aC.a' }; if (tri) m.defines.TRI = tri.toFixed(3); if (lengthways) m.defines.LENGTHWAYS = '';
  m.onBeforeCompile = sh => { vertex(sh, ctx, sway); Object.assign(sh.uniforms, { uMoss: { value: moss }, uMossN: { value: mossN }, uBark: { value: new THREE.Vector3(bump, mossy, wet) } }); let f = sh.fragmentShader;
    f = swap(f, '#include <common>', '#include <common>\n' + FRAG_PARS + 'uniform sampler2D uMoss, uMossN; uniform vec3 uBark; float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); } float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y), mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + 1.), f.x), f.y), f.z); }');
    f = swap(f, '#include <map_fragment>', /* glsl */`
      crossfade(vI.x); vec3 ln = normalize(vLN), an = abs(ln); vec3 mw = pow(an, vec3(5.)); mw /= mw.x + mw.y + mw.z; mw = max(mw - .06, 0.); mw /= mw.x + mw.y + mw.z; vec3 mp = vL + vI.z * 7.;
      vec3 barkC, barkN;
      #ifdef TRI
        vec3 bw = pow(an, vec3(6.)); bw.y *= .6; bw /= bw.x + bw.y + bw.z; vec2 ua = vL.zy * TRI, ub = vL.xy * TRI + .37, uc = vL.xz * TRI;
        vec2 gx = dFdx(ua), gy = dFdy(ua), hx = dFdx(ub), hy = dFdy(ub); vec3 na = textureGrad(normalMap, ua, gx, gy).xyz, nb = textureGrad(normalMap, ub, hx, hy).xyz; vec2 da = na.xy * 2. - 1., db = nb.xy * 2. - 1.;
        barkC = textureGrad(map, ua, gx, gy).rgb * bw.x + textureGrad(map, ub, hx, hy).rgb * (bw.z + bw.y); float bh = na.z * bw.x + nb.z * (bw.z + bw.y);
        barkN = ln + uBark.x * (vec3(0., -da.y, da.x) * bw.x + vec3(db.x, -db.y, 0.) * bw.z);
      #else
        vec3 nt = texture2D(normalMap, vNormalMapUv).xyz; barkC = texture2D(map, vMapUv).rgb; float bh = nt.z; vec2 dt = (nt.xy * 2. - 1.) * uBark.x; barkN = vec3(dt.x, -dt.y, sqrt(max(.05, 1. - dot(dt, dt))));
      #endif
      vec3 dpx = dFdx(mp) * 2.6, dpy = dFdy(mp) * 2.6, mcol = vec3(0.), mossN3 = vec3(0.); float mh = 0., big = vnoise(mp * 1.15) * .65 + vnoise(mp * 2.9 + 5.) * .35, mid = vnoise(mp * 6.7) * .6 + vnoise(mp * 17.) * .4; vec3 t; vec2 q;
      if (mw.x > 0.) { q = mp.zy * 2.6; mcol += mw.x * textureGrad(uMoss, q, dpx.zy, dpy.zy).rgb; t = textureGrad(uMossN, q, dpx.zy, dpy.zy).xyz; mossN3 += mw.x * vec3(0., 1. - 2. * t.y, 2. * t.x - 1.); mh += mw.x * t.z; }
      if (mw.z > 0.) { q = mp.xy * 2.6; mcol += mw.z * textureGrad(uMoss, q, dpx.xy, dpy.xy).rgb; t = textureGrad(uMossN, q, dpx.xy, dpy.xy).xyz; mossN3 += mw.z * vec3(2. * t.x - 1., 1. - 2. * t.y, 0.); mh += mw.z * t.z; }
      if (mw.y > 0.) { q = mp.xz * 2.6; mcol += mw.y * textureGrad(uMoss, q, dpx.xz, dpy.xz).rgb; t = textureGrad(uMossN, q, dpx.xz, dpy.xz).xyz; mossN3 += mw.y * vec3(2. * t.x - 1., 0., 1. - 2. * t.y); mh += mw.y * t.z; }
      float ms = vC.g * uBark.y; float mossK = ms > .02 && vC.b < .1 ? smoothstep(.50, .70, ms * .95 + (big - .5) * 1.1 + (mid - .5) * .45 + (.5 - bh) * .28 + (mh - .5) * .16 - .06) : 0.;
      float wetK = uWet * uBark.z, low = 1. - smoothstep(0., 1.3, vUp); 
      barkC *= mix(vec3(.92, .86, .80), vec3(1.1, 1.08, 1.0), vI.y) * (.98 + .4 * vI.w) * mix(1., .74, wetK * (.55 + .45 * low)); barkC *= .55 + .6 * bh; barkC = mix(barkC, barkC * vec3(.58, .52, .46), low * low * .7);
      float thin = smoothstep(.18, .5, ms * .9 + (big - .5) * 1.4 + (.5 - bh) * .5) * (vC.b < .1 ? 1. : 0.); barkC = mix(barkC, barkC * vec3(.72, .98, .42), thin * .75);   // algae film
      if (vC.b > .1) { if (vC.b < .4) barkC *= vec3(.9, .55, .32); else { float ring = (vC.b - .55) / .45; barkC = mix(vec3(.16, .085, .038), vec3(.42, .27, .13), smoothstep(.1, .85, ring + .12 * sin(ring * 40.))); barkC = mix(barkC, vec3(.70, .62, .47), smoothstep(.86, .97, ring)); } }
      diffuseColor.rgb = mix(barkC, mcol * mix(vec3(.8, .9, .8), vec3(1.25, 1.12, .8), big), mossK);`);
    f = swap(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .40, wetK * (.30 + .45 * low) * smoothstep(.2, .8, bh)); if (vC.b > .4) roughnessFactor = .42; roughnessFactor = mix(roughnessFactor, .92, mossK);');
    f = swap(f, '#include <normal_fragment_maps>', /* glsl */`
      float cy = cos(vYaw), sy = sin(vYaw); 
      #define L2V(v) toView(vec3(cy * (v).x + sy * (v).z, (v).y, cy * (v).z - sy * (v).x))
      vec3 nBark; if (vC.b > .4) nBark = normal; else {
      #ifdef TRI
        nBark = L2V(barkN); if (dot(nBark, normal) < 0.) nBark = normal;
      #else
        nBark = normalize(tbn * barkN);
      #endif
      }
      vec3 mk = mossN3 * 1.1 + ln; vec3 nMoss = L2V(mk); normal = normalize(mix(nBark, nMoss, mossK));`);
    f = swap(f, '#include <aomap_fragment>', 'float fao = mix(.30, 1., vC.r) * mix(mix(.6, 1.05, bh), .6 + .5 * mh, mossK); reflectedLight.indirectDiffuse *= fao; reflectedLight.indirectSpecular *= fao * (1. - mossK * .7); reflectedLight.directDiffuse *= mix(.45, 1., vC.r); reflectedLight.directSpecular *= vC.r * (1. - mossK * .8);');
    f = f.replace('uniform vec3 uBark;', 'uniform vec3 uBark; varying float vYaw;'); sh.fragmentShader = f; sh.vertexShader = sh.vertexShader.replace('uniform float uSway;', 'uniform float uSway; varying float vYaw;').replace('vL = q; vUp', 'vYaw = aI1.x; vL = q; vUp'); };
  m.customProgramCacheKey = () => 'flora-bark' + tri + key; m.userData.depth = depthMaterial(ctx, m, sway, false); return m;
}

// Lianas: one straight unit tube, hung as a catenary between two points per instance. aI0 = start + radius, aI1 = end + sag.
export function lianaMaterial(ctx, o) {
  const m = barkMaterial(ctx, { ...o, key: 'liana' }); m.defines.LIANA = ''; const was = m.onBeforeCompile, fix = v => v.slice(0, v.indexOf('vec3 floraPos(')) + /* glsl */`
    vec3 lp(float t){ vec3 p = mix(aI0.xyz, aI1.xyz, t); float s = aI2.z * 40.; p.y -= aI1.w * 4. * t * (1. - t); vec3 d = aI1.xyz - aI0.xyz; vec3 sd = normalize(vec3(-d.z, .001, d.x)); float e = smoothstep(0., .12, t) * smoothstep(1., .88, t); p += sd * e * (.16 * sin(t * 9. + s) + .07 * sin(t * 23. + s * 2.)); p.y += e * .10 * sin(t * 14. + s); p.xz += uWind.xz * uWind.y * e * .10 * sin(uTime * 1.1 + s); return p; }
    vec3 gN; vec3 floraPos(vec3 p, vec3 n){ float t = p.y; vec3 a = lp(t), T = normalize(lp(min(1., t + .01)) - lp(max(0., t - .01))), S = normalize(cross(T, vec3(.31, .2, .93))), B = cross(T, S); vYaw = 0.; vL = a; vUp = 3.; return a + (S * p.x + B * p.z) * aI0.w * (1. + .25 * sin(t * 31. + aI2.z * 50.)); }
    ` + v.slice(v.indexOf('return w; }') + 11);
  m.onBeforeCompile = sh => { was(sh); sh.vertexShader = fix(sh.vertexShader).replace(/vec3 objectNormal = fRot\([\s\S]*?vLN = normal;/, 'vec3 lT = normalize(lp(min(1., position.y + .01)) - lp(max(0., position.y - .01))), lS = normalize(cross(lT, vec3(.31, .2, .93))); vec3 objectNormal = normalize(lS * normal.x + cross(lT, lS) * normal.z); vLN = objectNormal;'); };
  m.customProgramCacheKey = () => 'flora-liana'; m.userData.depth = null; return m;
}
