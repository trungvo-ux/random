// The forest floor: chunked terrain (fine near the camera), a height-blended splat of baked leaf litter, moss and trodden earth with
// puddles, boulders sunk into it, tracks on the trail, and the river.
import * as THREE from 'three';
import { createWater } from './water.js';
import { HALF } from '../layout.js';

const EXT = HALF + 30, CH = 20, NC = EXT * 2 / CH, LODS = [80, 32, 12, 6], SKIRT = .35;

// shared by terrain, rocks and props that want to grow moss or get wet
export const SURF = /* glsl */`
float gh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float gn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+1.),f.x),f.y); }
vec3 nxy(vec4 t){ vec2 n=t.xy*2.-1.; n/=sqrt(max(1.-dot(n,n),.12)); return vec3(n.x,0.,-n.y); }
// rings from raindrops: rgb-free cheap version, two cells
vec2 ripple(vec2 p,float t){ vec2 g=vec2(0.); for(int i=0;i<2;i++){ vec2 q=p*(3.1+float(i)*1.7)+float(i)*4.3, c=floor(q), f=fract(q)-.5; float h=gh(c), a=fract(t*(.9+h*.5)+h*7.); vec2 o=(vec2(gh(c+3.),gh(c+8.))-.5)*.5; float d=length(f-o), w=sin((d-a*.42)*60.)*smoothstep(.07,0.,abs(d-a*.42))*(1.-a); g+=normalize(f-o+1e-4)*w; } return g; }
`;

export async function createGround(ctx) {
  const { layout, quality: q, renderer } = ctx, group = new THREE.Group(); group.name = 'ground'; const big = q.post === 'full', R = { repeat: true };
  const [lc, ln, mc, mn, dc, dn, rc, rn, tracks, rocksGlb] = await Promise.all([ctx.tex('tex/litter_c.webp', { srgb: true, ...R }), ctx.tex('tex/litter_n.webp', R), ctx.tex('tex/moss_c.webp', { srgb: true, ...R }), ctx.tex('tex/moss_n.webp', R), ctx.tex('tex/dirt_c.webp', { srgb: true, ...R }), ctx.tex('tex/dirt_n.webp', R), ctx.tex('tex/rock_c.webp', { srgb: true, ...R }), ctx.tex('tex/rock_n.webp', R), ctx.tex('tex/tracks.webp'), ctx.glb('props/rocks.glb')]);

  // splat: r trail distance/8 m, g moss, b damp hollow, a contact shade from trunks, rocks and thick growth
  const S = Math.round(EXT * 2 / .78 / 2) * 2, sp = new Uint8Array(S * S * 4), shade = new Float32Array(S * S).fill(1), cs = EXT * 2 / S; const stamp = (x, z, r, reach, k) => { const i0 = Math.floor((x - r - reach + EXT) / cs), i1 = Math.ceil((x + r + reach + EXT) / cs), j0 = Math.floor((z - r - reach + EXT) / cs), j1 = Math.ceil((z + r + reach + EXT) / cs); for (let j = Math.max(0, j0); j <= Math.min(S - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(S - 1, i1); i++) { const d = Math.hypot((i + .5) * cs - EXT - x, (j + .5) * cs - EXT - z), t = Math.min(1, Math.max(0, (d - r * .7) / reach)); shade[j * S + i] *= 1 - k * (1 - t) * (1 - t); } };
  for (const t of layout.trees) stamp(t.x, t.z, t.r, t.r > 1 ? 2.6 : 1.3, t.r > 1 ? .6 : .4); for (const t of layout.rocks) stamp(t.x, t.z, t.r, .9, .45); for (const t of layout.thickets) stamp(t.x, t.z, t.r * .6, t.r * .6, .5);
  // the two slow noises are read on every third texel and drawn out between: nobody can tell, and the bigger world costs no more to boot
  const QN = Math.ceil(S / 3) + 2, slow = f => { const a = new Float32Array(QN * QN); for (let j = 0; j < QN; j++) for (let i = 0; i < QN; i++) a[j * QN + i] = f((i * 3 + .5) * cs - EXT, (j * 3 + .5) * cs - EXT); return (i, j) => { const u = i / 3 | 0, v = j / 3 | 0, s = i / 3 - u, t = j / 3 - v, k = v * QN + u; return (a[k] * (1 - s) + a[k + 1] * s) * (1 - t) + (a[k + QN] * (1 - s) + a[k + QN + 1] * s) * t; }; }, byte = v => v <= 0 ? 0 : v >= 1 ? 255 : v * 255;
  const mossy = slow((x, z) => layout.noise(x * .06 + 200, z * .06, 2)), damp = slow((x, z) => layout.noise(x * .21 + 31, z * .21, 2));
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = (j * S + i) * 4; sp[k] = byte(layout.trailDist((i + .5) * cs - EXT, (j + .5) * cs - EXT) / 8); sp[k + 1] = byte(.5 + (mossy(i, j) - .12) * 1.6); sp[k + 2] = byte(.5 + damp(i, j) * .9); sp[k + 3] = shade[j * S + i] * 255; }
  const splat = new THREE.DataTexture(sp, S, S); splat.magFilter = splat.minFilter = THREE.LinearFilter; splat.needsUpdate = true;

  const uni = { tLc: { value: lc }, tLn: { value: ln }, tMc: { value: mc }, tMn: { value: mn }, tDc: { value: dc }, tDn: { value: dn }, tSp: { value: splat }, uPush: ctx.u.push };
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 1 }); mat.name = 'ground';
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW; varying vec3 vGN;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vGW=(modelMatrix*vec4(position,1.)).xyz; vGN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vGW; varying vec3 vGN; uniform sampler2D tLc,tLn,tMc,tMn,tDc,tDn,tSp; uniform vec4 uPush[6]; ${SURF}
      vec3 gNorm; float gRough, gAO, gPud;`)
      .replace('#include <map_fragment>', `
      { vec2 w=vGW.xz; vec3 Vw=normalize(cameraPosition-vGW); float dist=length(cameraPosition-vGW); vec4 s=texture2D(tSp,(w+${EXT}.)/${EXT * 2}.); float n1=gn(w*1.3), n2=gn(w*.23+5.), n3=gn(w*5.1);
        float trail=s.r*8.+(n1-.5)*1.1+(n3-.5)*.35, near=1.-smoothstep(6.,16.,dist);
        // parallax: leaves have thickness
        vec2 par=Vw.xz/max(Vw.y,.32); vec2 uvL=w/2.6; float ph=texture2D(tLn,uvL).b; ${big ? 'uvL-=par*(.62-ph)*.018*near; ph=mix(ph,texture2D(tLn,uvL).b,.6); uvL=w/2.6;' : ''} uvL-=par*(.55-ph)*.016*near;
        // second copy, turned and rescaled, breaks the repeat
        vec2 uvB=vec2(w.x*.819+w.y*.574,-w.x*.574+w.y*.819)/3.37+.37; float mixB=smoothstep(.42,.58,gn(w*.42+9.)+(n3-.5)*.25);
        vec4 la=mix(texture2D(tLc,uvL),texture2D(tLc,uvB),mixB), lna=texture2D(tLn,uvL), lnb=texture2D(tLn,uvB); vec3 nb=nxy(lnb); nb=vec3(nb.x*.819-nb.z*.574,0.,nb.x*.574+nb.z*.819); vec3 lN=mix(nxy(lna),nb,mixB); float lh=mix(lna.b,lnb.b,mixB);
        vec2 uvM=w/.94+vec2(n2*.35,0.); vec4 mo=texture2D(tMc,uvM), mnn=texture2D(tMn,uvM); vec2 uvD=w/2.03+.21; vec4 di=texture2D(tDc,uvD), dnn=texture2D(tDn,uvD);
        float slope=1.-vGN.y, damp=smoothstep(1.05,.22,vGW.y+(n1-.5)*.5);
        float wD=max(smoothstep(2.05,.75,trail),damp), wM=smoothstep(.64,.92,s.g+(n1-.5)*.4+slope*.35)*(1.-wD*.9); float edge=smoothstep(2.6,1.6,trail)*smoothstep(.9,1.7,trail); wM=max(wM,edge*smoothstep(.5,.75,n2)*.75);
        float hL=lh*.75+.18+(1.-wD)*.62-wM*.55, hM=mnn.b*.6+wM*1.15-.12, hD=dnn.b*.35+wD*1.12-.06; float hm=max(hL,max(hM,hD))-.16; vec3 b=max(vec3(hL,hM,hD)-hm,0.); b/=b.x+b.y+b.z;
        // large-scale colour drift: old brown layers, fresh fall, green bloom
        la.rgb*=mix(vec3(.62,.60,.62),vec3(1.12,1.0,.86),smoothstep(.25,.8,gn(w*.11+3.)))*(.8+.4*n2); mo.rgb=mix(vec3(dot(mo.rgb,vec3(.3,.6,.1))),mo.rgb,.72); mo.rgb*=mix(vec3(.60,.54,.52),vec3(.98,.80,.72),n2); di.rgb*=mix(vec3(.95,.86,.78),vec3(.62,.60,.60),damp)*(.75+.5*n1);
        vec3 col=la.rgb*b.x*.78+mo.rgb*b.y*.8+di.rgb*b.z*.9; vec3 nn=lN*b.x*1.0+nxy(mnn)*b.y*.9+nxy(dnn)*b.z*1.35; float h=lh*b.x+mnn.b*b.y+dnn.b*b.z;
        float wet=jgP[5].y; float cav=smoothstep(.0,.55,h);
        // water fills the low parts of trail and mud
        float hollow=smoothstep(.84-.12*wet,1.02-.1*wet,s.b*.75+(1.-n1)*.38+(n3-.5)*.10)*b.z*clamp(1.2-slope*14.,0.,1.); gPud=smoothstep(.40,.95,hollow+(.5-dnn.b)*.7)*step(.03,vGW.y); float soak=clamp(max(gPud,max(hollow*.8,damp*.85))+wet*.35,0.,1.);
        col*=mix(1.,.52,soak*.85); nn*=mix(1.,.72,soak*b.z); gRough=mix(mix(.62,.86,b.y),.55,b.z); gRough=mix(gRough,.24,soak*b.z*.9); gRough=mix(gRough,gRough*.74,wet*b.x); gRough+=(.5-h)*.25;
        nn=mix(nn,vec3(0.),gPud); if(gPud>.02&&jgP[5].z>.02){ vec2 r=ripple(w,jgP[5].x)*jgP[5].z*.25*near; nn+=vec3(r.x,0.,r.y)*gPud; } gRough=mix(clamp(gRough,.14,1.),.045,gPud); col=mix(col,col*.38+vec3(.006,.0042,.002),gPud);
        ${big ? 'if(vGW.y<-.02){ vec2 c=w*1.7; float t=jgP[5].x; for(int i=0;i<3;i++) c+=vec2(sin(c.y*1.3+t*.9),cos(c.x*1.2-t*.7))*.6; col*=1.+1.6*pow(abs(sin(c.x)*sin(c.y)),6.)*smoothstep(-1.2,-.05,vGW.y); }' : ''}
        gAO=mix(.34+.66*cav,.8,max(gPud,smoothstep(12.,40.,dist)*.6))*mix(.45,1.,s.a); col*=mix(.8,1.,s.a);
        // soft contact shade under the bodies that walk here
        for(int i=0;i<6;i++){ vec3 d=vGW-uPush[i].xyz; float r=max(uPush[i].w,.01); gAO*=1.-.45*exp(-dot(d,d)/(r*r*.55)); }
        gNorm=normalize(mix(vGN,vec3(0.,1.,0.),gPud)+nn*mix(1.,.6,smoothstep(8.,40.,dist))); diffuseColor.rgb=col; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gNorm,0.)).xyz);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO*gAO*.42*(1.-gPud); if(gPud>.01){ vec3 V=normalize(cameraPosition-vGW); float F=min(.02+.98*pow(1.-max(dot(V,gNorm),0.),5.),.55); totalEmissiveRadiance+=jgSkyRefl(vGW,reflect(-V,gNorm))*F*gPud; } reflectedLight.directDiffuse*=mix(.7,1.,gAO); reflectedLight.directSpecular*=mix(.35*gAO,1.,gPud);'); };
  mat.customProgramCacheKey = () => 'jungle-ground' + big;

  // --- terrain chunks. Skirts hide the hairline gaps between levels.
  const idx = LODS.map(n => { const m = n + 1, a = [], quad = (p, r, s, t) => a.push(p, s, r, r, s, t); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * m + i; quad(k, k + 1, k + m, k + m + 1); } const e = m * m, edge = (f, o, flip) => { for (let i = 0; i < n; i++) { const p = f(i), r = f(i + 1), s = e + o + i, t = s + 1; flip ? a.push(p, r, s, r, t, s) : a.push(p, s, r, r, s, t); } }; edge(i => i, 0, true); edge(i => n * m + i, m, false); edge(i => i * m, m * 2, false); edge(i => i * m + n, m * 3, true); return new THREE.BufferAttribute(e + 4 * m > 65535 ? new Uint32Array(a) : new Uint16Array(a), 1); });
  const micro = (x, z) => layout.noise(x * 1.7 + 5, z * 1.7) * .014;
  function build(cx, cz, lod) {
    const n = LODS[lod], m = n + 1, s = CH / n, x0 = -EXT + cx * CH, z0 = -EXT + cz * CH, hs = new Float32Array((m + 2) * (m + 2)), w = m + 2; for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const x = x0 + (i - 1) * s, z = z0 + (j - 1) * s; hs[j * w + i] = layout.heightAt(x, z) + (lod < 2 ? micro(x, z) : 0); }
    const V = m * m + 4 * m, p = new Float32Array(V * 3), nr = new Float32Array(V * 3); let lo = 1e9, hi = -1e9; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const k = (j * m + i) * 3, c = (j + 1) * w + i + 1, h = hs[c], dx = (hs[c + 1] - hs[c - 1]) / (2 * s), dz = (hs[c + w] - hs[c - w]) / (2 * s), l = 1 / Math.hypot(dx, 1, dz); p[k] = i * s; p[k + 1] = h; p[k + 2] = j * s; nr[k] = -dx * l; nr[k + 1] = l; nr[k + 2] = -dz * l; lo = Math.min(lo, h); hi = Math.max(hi, h); }
    const sk = (f, o) => { for (let i = 0; i < m; i++) { const a = f(i) * 3, b = (m * m + o + i) * 3; p[b] = p[a]; p[b + 1] = p[a + 1] - SKIRT * (1 + lod * .5); p[b + 2] = p[a + 2]; nr[b] = nr[a]; nr[b + 1] = nr[a + 1]; nr[b + 2] = nr[a + 2]; } }; sk(i => i, 0); sk(i => n * m + i, m); sk(i => i * m, m * 2); sk(i => i * m + n, m * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setIndex(idx[lod]); g.boundingBox = new THREE.Box3(new THREE.Vector3(0, lo - 1, 0), new THREE.Vector3(CH, hi, CH)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); return g; }
  const chunks = []; for (let j = 0; j < NC; j++) for (let i = 0; i < NC; i++) { const mesh = new THREE.Mesh(undefined, mat); mesh.position.set(-EXT + i * CH, 0, -EXT + j * CH); mesh.receiveShadow = true; mesh.visible = false; mesh.renderOrder = 5; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); group.add(mesh); chunks.push({ i, j, mesh, geo: [], lod: -1 }); }
  const reach = q.view * 1.2 + 6, near0 = big ? 17 : 11, near1 = big ? 42 : 30;
  function stream(cam, budget) { const want = []; for (const c of chunks) { const x0 = -EXT + c.i * CH, z0 = -EXT + c.j * CH, dx = Math.max(x0 - cam.x, 0, cam.x - x0 - CH), dz = Math.max(z0 - cam.z, 0, cam.z - z0 - CH), d = Math.hypot(dx, dz); if (d > reach) { c.mesh.visible = false; if (d > reach + 30) { for (const g of c.geo) g?.dispose(); c.geo = []; c.lod = -1; } continue; }
      const l = d < near0 ? 0 : d < near1 ? 1 : d < 75 ? 2 : 3; if (c.lod !== l) { if (c.geo[l]) { c.mesh.geometry = c.geo[l]; c.lod = l; } else { if (c.lod < 0 && l < 3) { c.geo[3] ||= build(c.i, c.j, 3); c.mesh.geometry = c.geo[3]; c.lod = 3; } want.push([d, c, l]); } } c.mesh.visible = c.lod >= 0; if (d > near0 + 25 && c.geo[0] && c.lod !== 0) { c.geo[0].dispose(); c.geo[0] = null; } }
    want.sort((a, b) => a[0] - b[0]); let cost = 0; for (const [d, c, l] of want) { if (cost >= budget) break; cost += LODS[l] ** 2; c.geo[l] = build(c.i, c.j, l); c.mesh.geometry = c.geo[l]; c.lod = l; c.mesh.visible = true; } }

  // --- boulders: triplanar lichen rock, moss creeping over the tops, dark tide line in the river
  const rockMat = new THREE.MeshStandardMaterial({ roughness: 1 }); rockMat.name = 'rock'; rockMat.onBeforeCompile = s => { Object.assign(s.uniforms, { tRc: { value: rc }, tRn: { value: rn }, tMc: uni.tMc, tMn: uni.tMn });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW; varying vec3 vGN; varying vec3 vL; varying float vBase;').replace('#include <begin_vertex>', `#include <begin_vertex>\n mat4 jm=modelMatrix*instanceMatrix; vGW=(jm*vec4(position,1.)).xyz; vec3 sc=vec3(dot(jm[0].xyz,jm[0].xyz),dot(jm[1].xyz,jm[1].xyz),dot(jm[2].xyz,jm[2].xyz)); vGN=normalize(mat3(jm)*(normal/sc)); vL=vGW-jm[3].xyz*.37; vBase=vGW.y-jm[3].y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vGW; varying vec3 vGN; varying vec3 vL; varying float vBase; uniform sampler2D tRc,tRn,tMc,tMn; ${SURF} vec3 gNorm; float gRough,gAO;`)
      .replace('#include <map_fragment>', `{ vec3 N=normalize(vGN), a=abs(N); a=max(a-.25,0.); a*=a; a/=a.x+a.y+a.z; vec3 p=vL/1.35; vec4 cx=texture2D(tRc,p.zy),cy=texture2D(tRc,p.xz),cz=texture2D(tRc,p.xy); vec4 nx=texture2D(tRn,p.zy),ny=texture2D(tRn,p.xz),nz=texture2D(tRn,p.xy);
        vec3 col=cx.rgb*a.x+cy.rgb*a.y+cz.rgb*a.z; vec3 tx=nxy(nx),ty=nxy(ny),tz=nxy(nz); vec3 nn=vec3(0.,-tx.z,tx.x)*a.x*vec3(1.,-1.,1.)+ty*a.y+vec3(tz.x,tz.z,0.)*a.z; float h=nx.b*a.x+ny.b*a.y+nz.b*a.z; float n=gn(vL.xz*2.3+vL.y)*.6+gn(vL.xz*7.+vL.y*5.)*.4;
        float under=smoothstep(.28,.0,vGW.y+(n-.5)*.15); float m=smoothstep(.50,.78,N.y*.62+n*.55+(.5-h)*.35+(jgOpenAt(vGW)<.35?.06:0.))*(1.-under); vec2 mu=(a.y>.42?vL.xz:a.x>a.z?vL.zy:vL.xy)/.85; vec3 mo=texture2D(tMc,mu).rgb; mo=mix(vec3(dot(mo,vec3(.3,.6,.1))),mo,.72)*mix(vec3(.42,.38,.36),vec3(.85,.72,.62),n); vec4 mnn=texture2D(tMn,mu);
        float foot=smoothstep(.22,.0,vBase+(n-.5)*.2); col=mix(col,vec3(.040,.028,.018)*(.6+n),foot*.75*(1.-under)); col=mix(col,mo,m); nn=mix(nn*1.15,nxy(mnn),m); gRough=mix(.60+.2*(.5-h),.88,m); float wet=max(under,jgP[5].y*.45); col*=mix(1.,.45,wet); gRough=mix(gRough,.18,under*.85+jgP[5].y*.22*(1.-m)); gAO=(.55+.45*smoothstep(0.,.5,mix(h,mnn.b,m)))*(.35+.65*smoothstep(-.02,.42,vBase))*(.62+.38*smoothstep(-.6,.5,N.y));
        gNorm=normalize(N+nn); diffuseColor.rgb=col; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gNorm,0.)).xyz);').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO;'); };
  rockMat.customProgramCacheKey = () => 'jungle-rock';
  const rockGeo = [[], []]; rocksGlb.scene.traverse(o => { if (o.isMesh) { const [, v, l] = o.name.match(/rock(\d)_(\d)/); rockGeo[+l][+v] = o.geometry; } });
  const rm = [0, 1].map(l => [0, 1, 2].map(v => { const m = new THREE.InstancedMesh(rockGeo[l][v], rockMat, layout.rocks.length); m.count = 0; m.castShadow = l === 0; m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = 3; group.add(m); return m; })), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), pv = new THREE.Vector3(), sv = new THREE.Vector3(), rlast = new THREE.Vector3(1e9);
  const rot = new THREE.Euler(); function sortRocks(cam) { if (rlast.distanceToSquared(cam) < 4) return; rlast.copy(cam); for (const a of rm) for (const m of a) m.count = 0; for (const r of layout.rocks) { const d = Math.hypot(r.x - cam.x, r.z - cam.z); if (d > reach) continue; const m = rm[d < (big ? 30 : 16) + r.r * 5 ? 0 : 1][r.variant % 3]; rot.set(Math.sin(r.rot * 7) * .12, r.rot, Math.cos(r.rot * 5) * .12); Q.setFromEuler(rot); pv.set(r.x, layout.heightAt(r.x, r.z) - r.h * .06, r.z); sv.set(r.r * 1.06, r.h * 1.04, r.r * 1.06); m.setMatrixAt(m.count++, M.compose(pv, Q, sv)); } for (const a of rm) for (const m of a) m.instanceMatrix.needsUpdate = true; }

  // --- tracks pressed into the trail: boot prints near the crash, pug marks everywhere else
  { const list = []; let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; layout.trails.forEach((t, ti) => { for (let i = 1; i < t.length - 1; i++) { if (rnd() < .42) continue; const a = t[i], b = t[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, side = (rnd() - .5) * .9, back = rnd() < .5 ? -1 : 1, boot = ti === 0 && i < 9; for (let k = 0; k < l * 1.7; k++) { const f = k / 1.7, o = side + (k % 2 ? .1 : -.1) * (boot ? 1.2 : .8), x = a.x + dx * f - dz * o, z = a.z + dz * f + dx * o; if (layout.heightAt(x, z) < .1) continue; list.push({ x, z, a: Math.atan2(dx * back, dz * back) + (rnd() - .5) * .2, boot, flip: k % 2 }); } } });
    const n = list.length, seg = 2, vv = (seg + 1) ** 2, p = new Float32Array(n * vv * 3), uv = new Float32Array(n * vv * 2), ix = []; list.forEach((t, k) => { const wx = t.boot ? .075 : .075, wz = t.boot ? .16 : .08, c = Math.cos(t.a), sn = Math.sin(t.a); for (let j = 0; j <= seg; j++) for (let i = 0; i <= seg; i++) { const lx = (i / seg * 2 - 1) * wx, lz = (j / seg * 2 - 1) * wz, x = t.x + lx * c + lz * sn, z = t.z - lx * sn + lz * c, o = k * vv + j * (seg + 1) + i; p.set([x, layout.heightAt(x, z) + micro(x, z) + .008, z], o * 3); uv.set([(t.flip ? 1 - i / seg : i / seg) * .5 + (t.boot ? .5 : 0), 1 - j / seg], o * 2); if (i < seg && j < seg) ix.push(o, o + seg + 1, o + 1, o + 1, o + seg + 1, o + seg + 2); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1));
    const tm = new THREE.MeshStandardMaterial({ color: 0x140e09, roughness: .35, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, bumpMap: tracks, bumpScale: -1.5, alphaMap: tracks }); tm.name = 'tracks'; tm.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <alphamap_fragment>', 'float tk=texture2D(alphaMap,vAlphaMapUv).r; diffuseColor.a*=smoothstep(.06,.75,tk)*.62*(1.-smoothstep(9.,18.,length(vViewPosition)));'); }; const mesh = new THREE.Mesh(g, tm); mesh.receiveShadow = true; mesh.renderOrder = 6; mesh.frustumCulled = false; group.add(mesh); }

  const water = await createWater(ctx); group.add(water.group);
  const lastCam = new THREE.Vector3(1e9, 0, 0);
  function update(dt, camera) { stream(camera.position, lastCam.distanceToSquared(camera.position) > 144 ? 1e9 : 6500); lastCam.copy(camera.position); /* a teleport rebuilds at once */ sortRocks(camera.position); water.update(dt, camera); }
  return { group, update, water, material: mat, rockMaterial: rockMat };
}
