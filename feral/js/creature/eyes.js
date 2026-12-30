// Eyes: a glossy ball whose pupil, highlights and lids are painted by the shader. All the eyes of a creature are one draw call.
import { InstancedMesh, SphereGeometry, MeshPhysicalMaterial, Vector3, Color, Matrix4, Euler, Quaternion, Sphere } from 'three';
import { studioMap, paint } from './look.js';
import { once } from './geo.js';

const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), s = new Vector3();
const head = `
varying vec3 vEye; varying float vSide; varying float vShut;
`;
export function makeEyes(U, list, up = .3) {
  const E = { uLook: { value: new Vector3(0, 0, 1) }, uPupil: { value: .5 }, uLidTop: { value: 1.2 }, uLidBot: { value: -1.2 }, uBrow: { value: 0 }, uShut: { value: new Vector3() }, uHeart: { value: 0 }, uIris: { value: new Color() }, uLid: U.uEyeLid, uGlow: U.uGlow, uWide: { value: 1 }, uSwap: { value: new Vector3(1, 1, 1) } };
  const mat = new MeshPhysicalMaterial({ color: 0xffffff, roughness: .25, clearcoat: 1, clearcoatRoughness: .04, envMap: studioMap(), envMapIntensity: .55 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, E);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + head + 'uniform vec3 uShut; uniform float uWide;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vEye = position; vSide = instanceMatrix[3][0] < -.001 ? -1. : (instanceMatrix[3][0] > .001 ? 1. : 0.);
        vShut = gl_InstanceID == 0 ? uShut.x : gl_InstanceID == 1 ? uShut.y : uShut.z; transformed *= uWide;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + head + `
      uniform vec3 uLook, uIris, uLid; uniform float uPupil, uLidTop, uLidBot, uBrow, uHeart, uGlow;
      float disc(vec3 a, vec3 b, float r) { float d = acos(clamp(dot(a, b), -1., 1.)), w = fwidth(d) + .004; return 1. - smoothstep(r - w, r + w, d); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 P = normalize(vEye), L = normalize(uLook + vec3(-vSide * .07, 0., 0.));
        vec3 X = normalize(cross(vec3(0., 1., 0.), L)), Y = cross(L, X); vec2 uvp = vec2(dot(P, X), dot(P, Y));
        float iris = disc(P, L, uPupil + .13), pupil = disc(P, L, uPupil);
        if (uHeart > .01) { vec2 h = uvp / (uPupil * .98) * vec2(1., 1.05) + vec2(0., .1); float a = dot(h, h) - 1., hd = a * a * a - h.x * h.x * h.y * h.y * h.y, w = fwidth(hd) + .01; float he = 1. - smoothstep(-w, w, hd); if (dot(P, L) < 0.) he = 0.; pupil = mix(pupil, he, uHeart); iris = mix(iris, 0., uHeart); }
        vec3 ink = vec3(.012, .012, .022);
        vec3 col = mix(vec3(.93, .93, .95), mix(uIris * .55, uIris * 1.25, smoothstep(.25, -.55, uvp.y / (uPupil + .13))), iris);
        col = mix(col, mix(ink, vec3(.85, .02, .12), uHeart), pupil);
        float glint = disc(P, normalize(L + X * -.2 + Y * .27), uPupil * .36) + disc(P, normalize(L + X * .2 + Y * -.2), uPupil * .16) * (1. - uHeart);
        // lids turn about the X axis, like real ones, so their edges curve by themselves
        float c = cos(uBrow * vSide), n = sin(uBrow * vSide); vec3 Q = vec3(c * P.x - n * P.y, n * P.x + c * P.y, P.z);
        float phi = atan(Q.y, Q.z), shut = clamp(vShut, 0., 1.15), top = mix(uLidTop, -.3, shut), bot = min(mix(uLidBot, -.3, shut), top), w2 = fwidth(phi); w2 = w2 > 1. ? .01 : w2 + .004;
        float lid = max(smoothstep(top - w2, top + w2, phi), 1. - smoothstep(bot - w2, bot + w2, phi));
        col *= mix(.55, 1., smoothstep(0., .34, top - phi));
        float seam = (1. - smoothstep(.0, .055 + w2, abs(phi - top))) * smoothstep(.86, 1., shut) * smoothstep(.0, .3, P.z);
        vec3 lidc = mix(uLid * mix(.86, 1.12, smoothstep(-1., 1., P.y)), uLid * .16, seam);
        diffuseColor.rgb = mix(col, lidc, lid); float shine = min(glint, 1.) * (1. - lid);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), shine); totalEmissiveRadiance += diffuseColor.rgb * uGlow * .8 + vec3(shine * .75);`);
  };
  mat.customProgramCacheKey = () => 'feral-eyes';
  const mesh = new InstancedMesh(once('eye', () => new SphereGeometry(1, 44, 30)), mat, list.length);
  list.forEach(([x, y, z, r, yaw = 0], i) => mesh.setMatrixAt(i, m4.compose(p.set(x, y, z), q.setFromEuler(e.set(-up, yaw, 0)), s.setScalar(r))));
  mesh.frustumCulled = false; mesh.boundingSphere = new Sphere(new Vector3(0, .5, 0), 2.5); mesh.receiveShadow = false;
  return { mesh, E, up, tune(g) { paint(E.uIris.value, g.hue2, .55, .7, .9); }, dispose() { mesh.dispose(); mat.dispose(); } };
}
