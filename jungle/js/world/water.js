// The river: a tannin-brown forest stream. Flow-advected ripple normals, depth absorption, Fresnel over a reflection of banks and sky
// (a real planar mirror on 'full' tiers), foam at the shore and round stones, rings around anything that wades.
import * as THREE from 'three';
import { SURF } from './ground.js';

export async function createWater(ctx) {
  const { layout, quality: q, scene, renderer } = ctx, group = new THREE.Group(); group.name = 'water'; const wn = await ctx.tex('tex/water_n.webp', { repeat: true }), planar = q.post === 'full';
  const CELL = .8, EXT = 200, n = Math.floor(EXT * 2 / CELL), BL = 48, rv = layout.river, mask = new Map(), wet = layout.rocks.filter(r => layout.riverDist(r.x, r.z) < layout.riverWidth(r.x, r.z) + 2.5);
  const flowAt = (x, z) => { let fx = 0, fz = 0; for (let i = 0; i < rv.length - 1; i++) { const a = rv[i], b = rv[i + 1], d = (a.x - x) ** 2 + (a.z - z) ** 2 + 4; if (d > 900) continue; const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, w = 1 / (d * d); fx += (b.x - a.x) / l * w; fz += (b.z - a.z) / l * w; } const l = Math.hypot(fx, fz) || 1; return [fx / l, fz / l]; };
  // cells that hold water, grouped into blocks so far reaches are culled
  const blocks = new Map(), hc = new Map(), H = (i, j) => { const k = j * 2048 + i; let h = hc.get(k); if (h === undefined) { h = layout.heightAt(i * CELL - EXT, j * CELL - EXT); hc.set(k, h); } return h; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) * CELL - EXT, z = (j + .5) * CELL - EXT; if (layout.riverDist(x, z) > 14) continue; if (Math.min(H(i, j), H(i + 1, j), H(i, j + 1), H(i + 1, j + 1)) > .06) continue; const k = Math.floor(i / BL) * 64 + Math.floor(j / BL); (blocks.get(k) || blocks.set(k, []).get(k)).push([i, j]); }
  const uni = { tWn: { value: wn }, uPush: ctx.u.push, tMir: { value: null }, uMir: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } };
  const mat = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: .09, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 0, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); mat.name = 'water';
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFlow; varying vec4 vFl; varying vec3 vGW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vFl=aFlow; vGW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vFl; varying vec3 vGW; uniform sampler2D tWn; uniform vec4 uPush[6]; uniform sampler2D tMir; uniform float uMir; uniform vec2 uRes; ${SURF} vec3 wN; float wFoam;`)
      .replace('#include <map_fragment>', `{ vec2 w=vGW.xz, fl=vFl.xy; float t=jgP[5].x, sp=length(fl); vec2 fd=fl/max(sp,.01), pd=vec2(-fd.y,fd.x); vec2 p=vec2(dot(w,fd),dot(w,pd)); float d=length(cameraPosition-vGW), far=1.-smoothstep(12.,60.,d);
        // two-phase advection: the pattern is carried by the current and reborn before it stretches
        float c0=fract(t*.16), c1=fract(t*.16+.5), k=abs(c0*2.-1.); vec2 o0=fl*(c0-.5)*6.25, o1=fl*(c1-.5)*6.25; vec4 a=mix(texture2D(tWn,(w-o0)*.21),texture2D(tWn,(w-o1)*.21+.43),k), b=mix(texture2D(tWn,(w-o0*1.2)*.63+.2),texture2D(tWn,(w-o1*1.2)*.63+.7),k);
        vec2 g=(a.xy*2.-1.)*(.13+.24*sp)+(b.xy*2.-1.)*(.045+.26*sp*sp)*far; float calm=smoothstep(.35,.75,gn(w*.13+t*.02)); g*=mix(1.,.45,calm);
        for(int i=0;i<6;i++){ vec3 q=vGW-uPush[i].xyz; float r=max(uPush[i].w,.2), l=length(q.xz); float in0=smoothstep(1.2,.2,uPush[i].y); if(in0>0.&&l<r*8.){ float e=exp(-l/(r*2.2))*in0; float ph=l*9.-t*7.; g+=normalize(q.xz+1e-3)*cos(ph)*e*.42; } }
        if(jgP[5].z>.02) g+=ripple(w,t)*jgP[5].z*.32*far;
        wN=normalize(vec3(g.x,1.,g.y)); float dep=vFl.z; float fn=b.b*.6+a.b*.4+gn(w*3.+fl*t*-1.5)*.35; wFoam=smoothstep(.055,.0,dep-(fn-.62)*.10)*.30*smoothstep(.55,.85,fn)+vFl.w*vFl.w*smoothstep(.60,.95,fn+vFl.w*.12)*.42; wFoam*=.35+.65*smoothstep(.45,.7,gn(w*9.+fl*t*-3.)); }`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(wN,0.)).xyz);')
      .replace('#include <opaque_fragment>', `{ vec3 V=normalize(cameraPosition-vGW); float nv=clamp(dot(V,wN),.02,1.), F=.02+.98*pow(1.-nv,5.); F=min(F,.92); vec3 R=reflect(-V,wN); R.y=abs(R.y); float dist=length(cameraPosition-vGW);
        // banks: a ragged dark treeline, higher across the stream than along it, with sky between the crowns
        vec2 fd=normalize(vFl.xy+1e-4), rh=normalize(R.xz+1e-4); float across=abs(rh.x*fd.y-rh.y*fd.x), az=atan(rh.y,rh.x), el=R.y; float line=.20+.62*across+(gn(vec2(az*7.,1.))-.5)*.30+(gn(vec2(az*31.,el*14.))-.5)*.22; float tree=1.-smoothstep(line-.20,line+.22,el+(gn(vGW.xz*.9)-.5)*.22); vec3 mist=jgMistColor(R,.6); vec3 sky=mix(mist*1.25,vec3(1.35,1.6,1.62)*(jgP[7].r*.9+.2),smoothstep(.15,.7,el)); vec3 leaf=mix(vec3(.012,.020,.008),vec3(.06,.085,.022),gn(vec2(az*22.,el*26.))*gn(vec2(az*7.,el*9.+3.))*1.7); leaf=mix(leaf,mist,.16+.25*(1.-across)); vec3 refl=mix(sky,leaf,tree*.94);
        if(uMir>.5){ vec2 uv=gl_FragCoord.xy/uRes; uv+=(viewMatrix*vec4(wN.x,0.,wN.z,0.)).xy*vec2(.16,.30)*(1.-exp(-dist*.4))/(1.+dist*.04); uv=clamp(uv,.002,.998); refl=texture2D(tMir,vec2(uv.x,1.-uv.y)).rgb; }
        float dep=max(vFl.z+(wN.x+wN.z)*.05,0.), path=dep/max(V.y*.75+.25,.3); vec3 T=exp(-path*vec3(1.25,1.75,3.6)); float Tm=dot(T,vec3(.35,.5,.15)); float open=jgOpenAt(vGW), lit=jgSun;
        vec3 body=vec3(.030,.023,.0085)*(jgP[1].rgb*3.*(.5+open)+jgP[7].rgb*1.5*lit*(.55+.9*gn(vGW.xz*2.1+vFl.xy*jgP[5].x*-1.)))*(1.-Tm); vec3 sunSpec=min(reflectedLight.directSpecular,vec3(40.)); vec3 foam=vec3(.50,.47,.38)*(jgP[1].rgb*2.2+jgP[7].rgb*2.2*lit); float edge=smoothstep(-.02,.05,vFl.z);
        vec3 c=(body*(1.-F)+refl*F+sunSpec); float al=1.-Tm*(1.-F); c=mix(c,foam,wFoam); al=mix(al,1.,wFoam); c*=edge; al*=edge; vec3 rd=-V; float f=jgFogAmount(cameraPosition,rd,dist); c=mix(c,jgMistColor(rd,jgP[7].w)*al,f); float ve=smoothstep(jgP[2].w*.42,jgP[2].w*.92,dist); if(ve>0.) c=mix(c,jgSky(rd)*al,ve); gl_FragColor=vec4(c,al); }`)
      .replace('#include <fog_fragment>', ''); };
  mat.customProgramCacheKey = () => 'jungle-water';
  for (const cells of blocks.values()) { const id = new Map(), pos = [], fl = [], ix = [], v = (i, j) => { const k = j * 2048 + i; let r = id.get(k); if (r === undefined) { r = pos.length / 3; id.set(k, r); const x = i * CELL - EXT, z = j * CELL - EXT, d = layout.riverDist(x, z), w = layout.riverWidth(x, z), [fx, fz] = flowAt(x, z), s = .16 + .62 * Math.max(0, 1 - (d / w) ** 2) * (H(i, j) > -.8 ? 1.25 : .8); let fo = 0; for (const o of wet) { const q = Math.hypot(o.x - x, o.z - z) - o.r; if (q < 1.6) fo = Math.max(fo, 1 - Math.max(0, q) / 1.6); } pos.push(x, 0, z); fl.push(fx * s, fz * s, -H(i, j), fo); } return r; };
    for (const [i, j] of cells) { const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); ix.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, k) => k % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aFlow', new THREE.Float32BufferAttribute(fl, 4)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 920; group.add(m); }

  // --- mirror
  let rt = null; const mc = new THREE.PerspectiveCamera(), plane = new THREE.Plane(), cp = new THREE.Vector4(), qv = new THREE.Vector4(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sz = new THREE.Vector2(); let skip = [];
  function mirror(camera) {
    renderer.getDrawingBufferSize(sz); const w = Math.max(64, sz.x >> 1), h = Math.max(64, sz.y >> 1); if (!rt) { rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 0 }); uni.tMir.value = rt.texture; } else if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    // reflect the camera through y=0. A second flip in camera space keeps winding right; the picture is upside down, so v is flipped when read
    camera.updateMatrixWorld(); const e = camera.matrixWorld.clone(), S = new THREE.Matrix4().makeScale(1, -1, 1); mc.matrixAutoUpdate = false; mc.matrixWorldAutoUpdate = false; mc.matrixWorld.multiplyMatrices(S, e); mc.matrixWorld.multiply(new THREE.Matrix4().makeScale(1, -1, 1)); mc.matrixWorldInverse.copy(mc.matrixWorld).invert(); mc.projectionMatrix.copy(camera.projectionMatrix); mc.near = camera.near; mc.far = camera.far;
    // clip everything under the surface with an oblique near plane
    plane.set(new THREE.Vector3(0, 1, 0), .03).applyMatrix4(mc.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const p = mc.projectionMatrix.elements; qv.set((Math.sign(cp.x) + p[8]) / p[0], (Math.sign(cp.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]); cp.multiplyScalar(2 / cp.dot(qv)); p[2] = cp.x; p[6] = cp.y; p[10] = cp.z + 1; p[14] = cp.w; mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
    skip = []; group.visible = false; scene.traverseVisible(o => { if (o.userData.noMirror) skip.push(o); }); for (const o of skip) o.visible = false; const au = renderer.shadowMap.autoUpdate, nu = renderer.shadowMap.needsUpdate, prev = renderer.getRenderTarget(); renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, mc); renderer.setRenderTarget(prev); renderer.shadowMap.autoUpdate = au; renderer.shadowMap.needsUpdate = nu; for (const o of skip) o.visible = true; group.visible = true; }
  let armed = false, seen = 0;
  const api = { group, material: mat, update(dt, camera) { armed = planar && layout.riverDist(camera.position.x, camera.position.z) < 30; if (!armed) { uni.uMir.value = 0; } },
    // called by post right before the main render, after everyone has moved
    renderMirror(camera) { uni.uMir.value = 0; if (!armed || seen++ < 2) return; pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(pm); if (!group.children.some(m => { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); return m.geometry.boundingSphere.distanceToPoint(camera.position) < 45 && fr.intersectsObject(m); })) return; mirror(camera); uni.uMir.value = 1; renderer.getDrawingBufferSize(sz); uni.uRes.value.set(sz.x, sz.y); } };
  (ctx.beforeRender ||= []).push(api.renderMirror); return api;
}
