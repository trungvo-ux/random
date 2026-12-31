// Air and light. patchChunks() rewrites three's fog and light chunks once, before anything compiles, so every material in the
// game (standard, patched, instanced, anyone's) gets the same mist with sun in-scatter, the same moving dapple of canopy light and the
// same wetness. createAtmosphere() owns the sun, shadow map, sky, image-based light, light shafts, motes, river mist and rain.
import * as THREE from 'three';
import { HALF } from '../layout.js';

const EXT = HALF + 30, GL = `(w.xz+${EXT.toFixed(1)})/${(EXT * 2).toFixed(1)}`; // the open-sky map covers the scenery

// One block of numbers shared by reference with every material: UniformsUtils.clone copies plain references for typed arrays.
export const P = new Float32Array(32);
// 0 sunDir.xyz, dapple strength | 1 mist colour, density | 2 sun-lit mist colour, view end | 3 ground-mist density, 1/height, base y, ambient scale
// 4 gobo drift A.xy B.xy | 5 time, wetness, rain, flash | 6 canopy height, gobo scale A, B, openness bias | 7 sun irradiance rgb (for effects), camera openness
const set = (i, a, b, c, d) => { P[i * 4] = a; P[i * 4 + 1] = b; P[i * 4 + 2] = c; P[i * 4 + 3] = d; };
set(0, .45, .62, .64, 1); set(1, .19, .27, .255, .017); set(2, 1.5, 1.12, .62, 90); set(3, .05, .38, 0, 1); set(6, 19, 1 / 14, 1 / 31, 0); set(7, 1, .86, .66, .3);

const selfTex = (data, w, h) => { const t = new THREE.DataTexture(data, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; t.clone = () => t; return t; };
// textures live in stable holders: `.clone` returns itself so cloned uniform sets keep pointing at the one that gets filled in later
export const gobo = Object.assign(new THREE.Texture(), {}); gobo.clone = () => gobo; gobo.wrapS = gobo.wrapT = THREE.RepeatWrapping; gobo.colorSpace = THREE.NoColorSpace; gobo.flipY = false;
export const back = new THREE.Texture(); back.clone = () => back; back.wrapS = THREE.RepeatWrapping; back.colorSpace = THREE.NoColorSpace; back.flipY = false; // far forest silhouettes
export const openMap = selfTex(new Uint8Array(4).fill(90), 1, 1); openMap.wrapS = openMap.wrapT = THREE.ClampToEdgeWrapping;
export const jgUniforms = () => ({ jgP: { value: P }, jgGobo: { value: gobo }, jgOpen: { value: openMap }, jgBack: { value: back } });

export const JG_PARS = /* glsl */`
#ifndef JG_PARS
#define JG_PARS
uniform vec4 jgP[8]; uniform sampler2D jgGobo; uniform sampler2D jgOpen; uniform sampler2D jgBack;
// how open the canopy is above a world point, 0 closed .. 1 sky. r: canopy gap field
float jgOpenAt(vec3 w){ return texture2D(jgOpen,${GL}).r; }
// sunlight that makes it through the leaves: two swaying copies of a baked canopy mask, projected along the sun
float jgDapple(vec3 w){
  vec2 q=w.xz+jgP[0].xz/max(jgP[0].y,.2)*max(jgP[6].x-w.y,0.); float o=texture2D(jgOpen,${GL.replace('w.xz', 'q')}).r+jgP[6].w;
  float a=texture2D(jgGobo,q*jgP[6].y+jgP[4].xy).r, b=texture2D(jgGobo,vec2(q.y,-q.x)*jgP[6].z+jgP[4].zw).r;
  float l=smoothstep(.12,.72,a*(.42+b*.75)+(o-.32)*1.15+(b-.5)*.25);
  return mix(1.,l,jgP[0].w); }
float jgHG(float c,float g){ float k=1.-g*g; return k/(12.566*pow(1.+g*g-2.*g*c,1.5)); }
vec3 jgMistColor(vec3 rd,float open){ float c=dot(rd,jgP[0].xyz); vec3 cool=jgP[1].rgb*(.62+.75*open)*(1.+.55*smoothstep(-.1,.7,rd.y)); return cool+jgP[2].rgb*(jgHG(c,.62)*.85+.035)*(.35+1.3*open)+vec3(.75,.85,1.)*jgP[5].w*.8; }
float jgOptical(vec3 ro,vec3 rd,float d){ // uniform haze plus an exponential layer that pools in low ground and over water
  float k=jgP[3].y, y0=max(ro.y-jgP[3].z,-1.), dy=rd.y*d, e=k*dy; float lay=exp(-k*y0)*(abs(e)>1e-3?(1.-exp(-clamp(e,-30.,30.)))/e:1.); return d*(jgP[1].w+jgP[3].x*lay); }
// the whole backdrop: haze, broken sky, far forest. Geometry dissolves into it at the view limit, so there is no edge to see
vec3 jgSky(vec3 d){ vec3 mist=jgMistColor(d,jgP[7].w); float c=max(dot(d,jgP[0].xyz),0.); vec3 s=mix(vec3(1.05,1.18,1.16),vec3(.72,1.0,1.28),smoothstep(.1,.9,d.y))*(jgP[7].r*.9+.2)+jgP[2].rgb*(pow(c,14.)*.9+pow(c,220.)*9.); 
        vec3 col=s; if(d.y>.2){ float o=jgP[7].w; for(int i=0;i<2;i++){ float h=float(1-i)*16.+13.; vec2 q=(cameraPosition.xz+d.xz/d.y*h)*(i==0?.055:.083)+float(i)*.37+jgP[4].xy*.6; float g=textureLod(jgGobo,q,1.).r, g2=textureLod(jgGobo,q*.23+.2,0.).r; float a=1.-smoothstep(.12,.42,g*.62+g2*.42+(o-.42)*1.2); a*=smoothstep(.2,.7,d.y)*.8; vec3 leaf=mix(vec3(.014,.024,.008),vec3(.11,.17,.025),pow(c,3.)*.7+.12*g); leaf=mix(leaf,mist,i==0?.48:.20); col=mix(col,leaf,a); } }
        // more forest, always: three ranks of real tree shapes, each deeper in the mist, warm where the sun stands behind them
        float az=atan(d.z,d.x)/3.14159265; float v=1.-(d.y-(-.05))/.85;
        vec3 m0=textureLod(jgBack,vec2(az,v),0.).rgb; float m1=textureLod(jgBack,vec2(az*.97+.31,v*.94+.05),0.).g, m2=textureLod(jgBack,vec2(az*1.03+.63,v*.9+.09),.6).b;
        float w=pow(c,3.), hz=smoothstep(-.02,.13,d.y), up=smoothstep(.72,.45,d.y); vec3 glow=mist*mix(vec3(.96,1.,1.03),vec3(1.10,1.02,.88),w); vec3 open=mix(glow,s,smoothstep(.10,.62,d.y)*.85);
        col=mix(open,col,smoothstep(.5,.8,d.y)); vec3 dark=mix(vec3(.010,.020,.014),vec3(.10,.085,.028),w);
        col=mix(col,mix(dark,glow,.80),m2*up*hz*.9); col=mix(col,mix(dark,glow,.60),m1*up*hz); col=mix(col,mix(dark,glow,.40),m0.r*up*hz*.94);
        col=mix(glow,col,smoothstep(-.03,.10,d.y)*.92); return col; }
float jgFogAmount(vec3 ro,vec3 rd,float d){ float near=d*d/(d+9.); float f=1.-exp(-jgOptical(ro,rd,near)); return f; }
// what a still puddle or a wet pane sees looking up: bright haze broken by dark crowns
vec3 jgSkyRefl(vec3 w,vec3 r){ vec3 mist=jgMistColor(r,jgP[7].w); float y=max(r.y,.05); vec2 q=(w.xz+r.xz/y*15.); float o=texture2D(jgOpen,${GL}).r; float g=texture2D(jgGobo,q*.031).r*.7+texture2D(jgGobo,q*.0123+.3).r*.5; float a=1.-smoothstep(.34,.95,g+(o-.4)*.6); vec3 sky=mist*1.15; return mix(sky,mix(vec3(.010,.016,.007),mist,.10+.22*(1.-smoothstep(.05,.45,r.y))),a); }
vec3 jgWorld(vec3 v){ return cameraPosition+v*mat3(viewMatrix); }
vec3 jgFog(vec3 col,vec3 v){ vec3 r=v*mat3(viewMatrix); float d=length(r); r/=max(d,1e-4); col=mix(col,jgMistColor(r,jgP[7].w),jgFogAmount(cameraPosition,r,d)); float e=jgP[2].w, k=smoothstep(e*.42,e*.92,d); if(k>0.) col=mix(col,jgSky(r),k); return col; }
#endif
`;

let patched = false;
export function patchChunks() {
  if (patched) return; patched = true; const C = THREE.ShaderChunk;
  const extra = jgUniforms(), into = u => { for (const k in extra) u[k] = extra[k]; };
  into(THREE.UniformsLib.fog); into(THREE.UniformsLib.lights); for (const k in THREE.ShaderLib) if (THREE.ShaderLib[k].uniforms?.fogColor || THREE.ShaderLib[k].uniforms?.directionalLights) into(THREE.ShaderLib[k].uniforms);
  C.fog_pars_vertex = `#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vJgV;\n#endif`;
  C.fog_vertex = `#ifdef USE_FOG\n vFogDepth=-mvPosition.z; vJgV=mvPosition.xyz;\n#endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vJgV;\n #ifdef FOG_EXP2\n uniform float fogDensity;\n #else\n uniform float fogNear; uniform float fogFar;\n #endif\n${JG_PARS}\n#endif`;
  C.fog_fragment = `#ifdef USE_FOG\n gl_FragColor.rgb=jgFog(gl_FragColor.rgb,vJgV);\n#endif`;
  C.lights_pars_begin = JG_PARS + C.lights_pars_begin;
  C.lights_fragment_begin = C.lights_fragment_begin
    .replace('IncidentLight directLight;', 'IncidentLight directLight; vec3 jgW=jgWorld(-vViewPosition); float jgSun=1.; float jgAmb=(.55+1.25*jgOpenAt(jgW))*jgP[3].w;')
    .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); jgSun=jgDapple(jgW); directLight.color*=jgSun;');
  C.lights_fragment_maps = C.lights_fragment_maps + '\n#if defined( RE_IndirectDiffuse )\n iblIrradiance*=jgAmb; irradiance*=jgAmb;\n#endif\n#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )\n radiance*=jgAmb;\n#endif';
  C.lights_physical_fragment = C.lights_physical_fragment.replace('material.roughness = max( roughnessFactor, 0.0525 );', 'material.roughness = max( roughnessFactor*(1.-.28*jgP[5].y), 0.0525 );');
}

export async function createAtmosphere(ctx) {
  patchChunks(); const { layout, quality, scene, renderer, u } = ctx, group = new THREE.Group(); group.name = 'atmosphere'; const q = quality, big = q.post === 'full';
  scene.fog = new THREE.FogExp2(0x6b8078, .02); P[2 * 4 + 3] = q.view * 1.18;

  const N = Math.round(EXT * 2 / 3.1);
  // --- canopy gap field: rivers, camps and the crash scar let the sky in, plus slow natural variation
  { const n = N, a = new Uint8Array(n * n * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) / n * EXT * 2 - EXT, z = (j + .5) / n * EXT * 2 - EXT, rw = layout.riverWidth(x, z), rd = layout.riverDist(x, z);
      let o = .24 + layout.noise(x * .03 + 60, z * .03, 2) * .3; o = Math.max(o, (1 - Math.min(1, Math.max(0, (rd - rw * .3) / (rw * 1.15)))) * .72); o = Math.max(o, layout.flatAt(x, z) * .55); if (layout.fall) o = Math.max(o, .95 - Math.max(0, Math.hypot(x - layout.fall.x, z - layout.fall.z) - 15) * .05); const t = Math.max(0, 1 - layout.trailDist(x, z) / 5); o += t * .10; a.fill(Math.max(0, Math.min(1, o)) * 255, (j * n + i) * 4, (j * n + i) * 4 + 4); }
    openMap.image = { data: a, width: n, height: n }; openMap.dispose(); openMap.needsUpdate = true; group.userData.open = a; }
  const cellOf = v => Math.min(N - 1, Math.max(0, (v + EXT) / (EXT * 2) * N | 0)), openAt = (x, z) => group.userData.open[(cellOf(z) * N + cellOf(x)) * 4] / 255;
  const [gt, bt, envBuf] = await Promise.all([ctx.tex('tex/gobo.webp', { keep: true }), ctx.tex('tex/backdrop.webp', { repeat: true, keep: true }), ctx.buffer('tex/env.bin')]); gobo.image = gt.image; gobo.generateMipmaps = true; gobo.minFilter = THREE.LinearMipmapLinearFilter; gobo.needsUpdate = true; back.image = bt.image; back.generateMipmaps = true; back.minFilter = THREE.LinearMipmapLinearFilter; back.needsUpdate = true;

  // --- image-based light from a real forest panorama, tinted and with its sun removed
  { const eq = new THREE.DataTexture(new Uint16Array(envBuf), 256, 128, THREE.RGBAFormat, THREE.HalfFloatType); eq.mapping = THREE.EquirectangularReflectionMapping; eq.magFilter = eq.minFilter = THREE.LinearFilter; eq.flipY = true; { const s = new Uint16Array(envBuf), d = new Uint16Array(s.length), row = 256 * 4; for (let j = 0; j < 128; j++) d.set(s.subarray(j * row, (j + 1) * row), (127 - j) * row); eq.image.data = d; eq.flipY = false; } eq.needsUpdate = true;
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromEquirectangular(eq); scene.environment = rt.texture; scene.environmentIntensity = .66; pm.dispose(); eq.dispose(); }

  // --- sun and one shadow map that follows the player in whole texels
  const sun = new THREE.DirectionalLight(0xffffff, 1), span = { low: 15, medium: 19, high: 26, ultra: 32 }[q.name] || 20; sun.castShadow = true; const sc = sun.shadow.camera; sc.left = sc.bottom = -span; sc.right = sc.top = span; sc.near = 1; sc.far = 95; sun.shadow.mapSize.set(q.shadow, q.shadow); sun.shadow.bias = -.0006; sun.shadow.normalBias = .035; sun.shadow.radius = big ? 2.6 : 1.8; group.add(sun, sun.target);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const SUN = 17, base = u.sunColor.value.clone(), right = new THREE.Vector3(), up = new THREE.Vector3(), tmp = new THREE.Vector3(), sd = u.sunDir.value;

  // --- sky: bright haze with the glow of the sun, seen past dark layers of far canopy
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: jgUniforms(),
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; gl_Position.z=p.w*.999999; }`,
    fragmentShader: `varying vec3 vD; ${JG_PARS}
      void main(){ gl_FragColor=vec4(jgSky(normalize(vD)),1.); }` })); sky.frustumCulled = false; sky.renderOrder = 900; group.add(sky);

  const quadXY = (() => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; });
  const fxMat = (vs, fs, uniforms = {}, o = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...jgUniforms(), ...uniforms }, vertexShader: JG_PARS.replace(/float jgOptical[\s\S]*#endif\n$/, '#endif\n') + vs, fragmentShader: JG_PARS + fs, ...o });
  // --- shafts: a grid of long soft quads turned to the camera about the sun axis; each is as bright as the hole in the canopy above it
  const cell = 5.5, ring = { low: 4, medium: 5, high: 7, ultra: 8 }[q.name] || 5, nS = (ring * 2 + 1) ** 2, sg = quadXY(), sa = new Float32Array(nS * 2); { let k = 0; for (let j = -ring; j <= ring; j++) for (let i = -ring; i <= ring; i++) { sa[k++] = i; sa[k++] = j; } } sg.setAttribute('aCell', new THREE.InstancedBufferAttribute(sa, 2)); sg.instanceCount = nS;
  const shaftU = { uCell: { value: new THREE.Vector2() }, uGround: { value: 2 }, uAmp: { value: big ? .30 : 1.5 } };
  const shafts = new THREE.Mesh(sg, fxMat(`attribute vec2 aCell; uniform vec2 uCell; uniform float uGround; varying vec3 vS; varying float vA; varying float vR; float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    void main(){ vec2 c=aCell+uCell; float r=h1(c), r2=h1(c+7.7), r3=h1(c+3.3); vec3 g=vec3((c.x+r)*${cell.toFixed(1)},uGround-1.,(c.y+r2)*${cell.toFixed(1)}); vec3 L=jgP[0].xyz; float lit=jgDapple(g+vec3(0.,1.5,0.)); float w=mix(.28,1.25,r3*r3); vec3 mid=g+L*(position.y*24.); vec3 toC=cameraPosition-mid; vec3 side=normalize(cross(L,toC)); vec3 p=mid+side*position.x*w; float d=length(cross(cameraPosition-g,L)); 
      vA=lit*step(.22,r)*smoothstep(1.6,5.,d)*(1.-smoothstep(${(cell * (ring - 1.6)).toFixed(1)},${(cell * ring).toFixed(1)},length(g.xz-cameraPosition.xz))); vS=vec3(position.x,position.y,r*40.); vR=dot(normalize(mid-cameraPosition),L); gl_Position=vA<.02?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `uniform float uAmp; varying vec3 vS; varying float vA; varying float vR; void main(){ float x=abs(vS.x); float e=exp(-x*x*5.)*(1.-x*x); float n=texture2D(jgGobo,vec2(vS.x*.05+vS.z,vS.y*.012+jgP[5].x*.004)).r; float s=.45+.8*n; float t=smoothstep(0.,.14,vS.y)*(1.-smoothstep(.55,1.,vS.y)); gl_FragColor=vec4(jgP[7].rgb*1.3*(jgHG(vR,.55)*2.2+.22)*uAmp*vA*e*s*t,1.); }`, shaftU)); shafts.frustumCulled = false; shafts.renderOrder = 960; group.add(shafts);

  // --- motes: pollen and midges in a box that wraps round the camera; they only show where the sun lands
  const box = 11, nM = { low: 220, medium: 420, high: 900, ultra: 1400 }[q.name] || 400, mg = new THREE.BufferGeometry(), mp = new Float32Array(nM * 3); for (let i = 0; i < mp.length; i++) mp[i] = Math.random(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, fxMat(`uniform float uPx; varying float vA; void main(){ float t=jgP[5].x; vec3 s=position, p=s*${box.toFixed(1)}; p+=vec3(sin(t*.23+s.y*40.)*.5+t*.10,sin(t*.31+s.x*50.)*.35+t*.015,cos(t*.19+s.z*30.)*.5+t*.06); vec3 b=vec3(${box.toFixed(1)}); p=mod(p-cameraPosition,b)-b*.5+cameraPosition; vec4 mv=viewMatrix*vec4(p,1.); float d=-mv.z; float sz=(.0045+.007*fract(s.x*91.))*uPx/max(d,.2); vA=jgDapple(p)*smoothstep(.35,1.1,d)*(1.-smoothstep(3.6,5.4,length(p-cameraPosition)))*min(1.,sz*sz*.6)*(.4+.6*sin(t*(1.+3.*s.z)+s.y*70.)*.5+.3); gl_PointSize=clamp(sz,1.3,7.); gl_Position=projectionMatrix*mv; }`,
    `varying float vA; void main(){ vec2 c=gl_PointCoord*2.-1.; float r=dot(c,c); if(r>1.) discard; gl_FragColor=vec4(jgP[7].rgb*2.2*vA*(1.-r)*(1.-r),1.); }`, { uPx: { value: 800 } })); motes.frustumCulled = false; motes.renderOrder = 970; group.add(motes);

  // --- mist lying on the river: wide, thin, slowly tearing sheets
  const rv = layout.river, nB = Math.floor(rv.length / 3), bg = quadXY(), ba = new Float32Array(nB * 4); for (let i = 0; i < nB; i++) { const a = rv[i * 3 + 1] || rv[rv.length - 1]; ba.set([a.x + (Math.random() - .5) * 5, a.z + (Math.random() - .5) * 5, Math.random(), 5 + Math.random() * 4], i * 4); } bg.setAttribute('aB', new THREE.InstancedBufferAttribute(ba, 4)); bg.instanceCount = nB;
  const NOISE = `float vh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(vh(i),vh(i+vec2(1,0)),f.x),mix(vh(i+vec2(0,1)),vh(i+1.),f.x),f.y); }`;
  const mist = new THREE.Mesh(bg, fxMat(`attribute vec4 aB; varying vec3 vS; varying float vA; varying vec3 vW; void main(){ vec3 g=vec3(aB.x,-.15,aB.y); vec3 f=cameraPosition-g; f.y=0.; float d=length(f); vec3 side=normalize(vec3(f.z,0.,-f.x)); vec3 p=g+side*position.x*aB.w+vec3(0.,position.y*(1.3+aB.z*1.1),0.); vS=vec3(position.xy,aB.z*50.); vA=smoothstep(5.,13.,d)*(1.-smoothstep(50.,80.,d)); vW=p; gl_Position=vA<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `varying vec3 vS; varying float vA; varying vec3 vW; ${NOISE} void main(){ vec2 q=vec2(vS.x*2.4+vS.z+jgP[5].x*.03,vS.y*1.6-jgP[5].x*.02); float n=vn(q)*.6+vn(q*2.3+4.)*.4; float x=1.-abs(vS.x); float a=smoothstep(0.,.5,x)*smoothstep(0.,.12,vS.y)*(1.-smoothstep(.25,1.,vS.y))*smoothstep(.25,.85,n)*vA*.42; vec3 rd=normalize(vW-cameraPosition); vec3 c=jgMistColor(rd,.7)*(.95+.5*jgDapple(vW)); gl_FragColor=vec4(c,a); }`, {}, { blending: THREE.NormalBlending })); mist.frustumCulled = false; mist.renderOrder = 950; group.add(mist);

  // --- rain: streaks that wrap round the camera, plus heavy drips
  const nR = { low: 500, medium: 900, high: 2000, ultra: 3000 }[q.name] || 900, rg = quadXY(), ra = new Float32Array(nR * 4); for (let i = 0; i < ra.length; i++) ra[i] = Math.random(); rg.setAttribute('aR', new THREE.InstancedBufferAttribute(ra, 4)); rg.instanceCount = nR;
  const rain = new THREE.Mesh(rg, fxMat(`attribute vec4 aR; varying vec2 vS; varying float vA; void main(){ float t=jgP[5].x; vec3 b=vec3(16.,11.,16.); float sp=7.+aR.w*3.; vec3 vel=vec3(.9,-sp,.6); vec3 p=aR.xyz*b+vel*t; p=mod(p-cameraPosition,b)-b*.5+cameraPosition; vec3 dir=normalize(vel); vec3 side=normalize(cross(dir,cameraPosition-p)); float d=length(p-cameraPosition); p+=side*position.x*(.0022+d*.0005)+dir*position.y*(.22+.2*aR.w); vS=position.xy; vA=step(aR.w,jgP[5].z)*smoothstep(.5,1.6,d)*(1.-smoothstep(5.5,8.,d)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    `varying vec2 vS; varying float vA; void main(){ float a=(1.-vS.x*vS.x)*smoothstep(0.,.2,vS.y)*(1.-smoothstep(.6,1.,vS.y)); gl_FragColor=vec4((jgP[1].rgb*4.+vec3(.25)+jgP[5].w),a*vA*.22); }`, {}, { blending: THREE.NormalBlending })); rain.frustumCulled = false; rain.renderOrder = 980; rain.visible = false; group.add(rain);

  // the game writes weather; these are the smoothed versions
  let wet = .55, rn = 0, fl = 0, open = .3, frame = 0; const gust = { a: 0, b: 0 }, size = new THREE.Vector2();
  function update(dt, camera, playerPos, weather = {}) {
    frame++; const t = u.time.value, w = weather.wind ?? u.wind.value.y; rn += ((weather.rain || 0) - rn) * Math.min(1, dt * .6); fl = Math.max(weather.flash || 0, fl - dt * 5); wet += ((.5 + .5 * rn) - wet) * Math.min(1, dt * (rn > wet - .5 ? .15 : .01));
    const f = playerPos || camera.position; open += (openAt(camera.position.x, camera.position.z) - open) * Math.min(1, dt * 1.5 + (frame < 3 ? 1 : 0));
    const clear = 1 - .82 * rn, s = SUN * clear; sun.color.copy(base); sun.intensity = s; u.sunColor.value.copy(base).multiplyScalar(1);
    set(0, sd.x, sd.y, sd.z, 1 - .55 * rn);
    const dim = 1 - .28 * rn; set(1, .112 * dim, .142 * dim, .138 * dim, .0135 + .012 * rn); set(2, 1.35 * clear, .97 * clear, .50 * clear, P[11]); set(3, .032 + .03 * rn, .45, -.2, (1 + fl * 5) * (1 - .15 * rn));
    gust.a = Math.sin(t * .47) * .5 + Math.sin(t * 1.13 + 1) * .3; gust.b = Math.sin(t * .39 + 2) * .5 + Math.cos(t * .91) * .3; const k = .004 + .014 * w; set(4, gust.a * k, gust.b * k, -gust.b * k * .8 + .13, gust.a * k * .6 + .41);
    set(5, t, wet, rn, fl); set(6, 19, 1 / 13, 1 / 34, 0); set(7, base.r * clear, base.g * clear, base.b * clear, open);
    // snap the shadow frustum to its own texels so edges do not crawl
    right.set(0, 1, 0).cross(sd).normalize(); up.copy(sd).cross(right); const tx = span * 2 / q.shadow; tmp.copy(f); camera.getWorldDirection(right2); tmp.x += right2.x * span * .45; tmp.z += right2.z * span * .45; const a = tmp.dot(right), b = tmp.dot(up); tmp.addScaledVector(right, Math.round(a / tx) * tx - a).addScaledVector(up, Math.round(b / tx) * tx - b); sun.target.position.copy(tmp); sun.position.copy(tmp).addScaledVector(sd, 55); sun.target.updateMatrixWorld();
    if (!big) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = frame % 2 === 1 || frame < 4; } // phones redraw the shadow map every other frame
    shaftU.uCell.value.set(Math.round(camera.position.x / cell), Math.round(camera.position.z / cell)); shaftU.uGround.value += (layout.heightAt(camera.position.x, camera.position.z) - shaftU.uGround.value) * Math.min(1, dt * 2 + (frame < 3 ? 1 : 0)); shafts.visible = rn < .8;
    renderer.getDrawingBufferSize(size); motes.material.uniforms.uPx.value = size.y * camera.projectionMatrix.elements[5] * .5; motes.visible = rn < .6; rain.visible = rn > .02;
  }
  const right2 = new THREE.Vector3();
  ctx.atmo = { P, gobo, openMap, openAt, get wet() { return wet; } };
  return { group, update, sun, openAt };
}
