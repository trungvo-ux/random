// LIGHT. One sun, one sky, one set of numbers, for every material in every scene (the viewmodel's too).
//
//   patchChunks()            rewrites three's light, shadow and fog chunks. Call before anything compiles (createLight does it as well).
//   await createLight(ctx)   { group, sun, update(dt,camera,focus), bakeShadows(...objects), ambientAt(x,y,z,out), sunAt(x,y,z), pulse(x,y,z,{...}), setBodies(list), stats }
//
// THE FLAG FOR BAKED MATERIALS: a material with a `lightMap` takes sky + bounce from it and nothing from the probes or environment diffuse. Nothing else
// to set. If the bake comes from elsewhere (vertex colours), `material.defines.BAKED = 1` switches the probes off. Units and recipe: dev/light/NOTES.md.
//
// Sun shadow = a big static map drawn ONCE from everything handed to bakeShadows() (their castShadow is then off, so they cost nothing again)
//            x a smaller per-frame map holding only what still casts: soldiers, grenades, dropped guns (and `userData.dynamic` meshes of the map).
// The sun is not read from scene lights: DirectionalLights are ignored. Lights that come and go: pulse(), never `scene.add(new PointLight)`.
import * as THREE from 'three';
import { bakeProbes, solids } from './light/probes.js';

export const SUN_E = [15.5, 12.9, 9.3];
// one block of numbers shared by reference: UniformsUtils.clone keeps typed arrays as they are
const NP = 26; export const P = new Float32Array(NP * 4); const set = (i, a, b, c, d) => { P[i * 4] = a; P[i * 4 + 1] = b; P[i * 4 + 2] = c; P[i * 4 + 3] = d; };
// 0 sun dir, time | 1 sun E, sky lum on open ground | 2 haze colour, density | 3 sunlit haze colour, shaft gain | 4..6 static shadow rows | 7..9 moving shadow rows
// 10 probe origin, fill | 11 1/probe size, lightmap gain | 12 static: uv per metre x y, soft per metre of gap, depth range | 13 moving: uv per metre x y, on, viewmodel pull
// 20..25 bodies standing near: x y z, how much | 14,15 pulse A pos+radius, colour | 16,17 pulse B | 18 cloud drift xy, probe gain, - | 19 static texel m, max soft m, -, -
set(0, .55, .62, -.42, 0); set(1, ...SUN_E, 2.4); set(2, .74, .76, .80, .0052); set(3, 1.55, 1.12, .66, 1.9); set(10, 0, 0, 0, .66); set(11, 1, 1, 1, 1); set(13, 0, 0, 0, 0); set(18, 0, 0, 1, 0);
const own = t => { t.clone = () => t; return t; };
const depthTex = () => { const t = own(new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; return t; };
const vol3 = () => { const t = own(new THREE.Data3DTexture(new Uint16Array(4).fill(14336), 1, 1, 1)); t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
const texS = depthTex(), texD = depthTex(), prA = vol3(), prB = vol3(), sky2 = own(new THREE.Texture()); sky2.wrapS = sky2.wrapT = THREE.RepeatWrapping; sky2.flipY = false;
const texB = own(new THREE.Texture()); // holder for the blocker map; filled below through a plain copy, so it is not a render-target texture
export const lightUniforms = () => ({ clP: { value: P }, clS: { value: texS }, clD: { value: texD }, clB: { value: texB }, clA0: { value: prA }, clA1: { value: prB }, clSky2: { value: sky2 } });

const pars = tier => /* glsl */`
#ifndef CL_PARS
#define CL_PARS
#define CL_TIER ${tier}
uniform highp vec4 clP[${NP}]; uniform highp sampler2DShadow clS; uniform highp sampler2DShadow clD; uniform highp sampler2D clB; uniform mediump sampler3D clA0; uniform mediump sampler3D clA1; uniform sampler2D clSky2;
vec3 clWorld(vec3 v){ return cameraPosition+v*mat3(viewMatrix); }
vec3 clSunE(){ return clP[1].rgb; }
float clLum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
float clIgn(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
vec3 clRow(vec3 w,int i){ vec4 p=vec4(w,1.); return vec3(dot(clP[i],p),dot(clP[i+1],p),dot(clP[i+2],p)); }
// the still world: one tap, for air and dust
float clStatic(vec3 w){ vec3 c=clRow(w,4); if(c.x<0.||c.y<0.||c.x>1.||c.y>1.) return 1.; return texture(clS,c); }
// the still world on a surface: sharp where the caster is near, soft where it is far
// Every tap compares against the receiver's own plane, so wide filters neither speckle nor lift the shadow off its foot.
float clStaticSoft(vec3 w,vec3 n,float noise){
  float tx=clP[19].x, rg=clP[12].w; w+=n*(.006+tx*.5)+clP[0].xyz*.008; vec3 c=clRow(w,4); if(c.x<0.||c.y<0.||c.x>1.||c.y>1.) return 1.; vec2 m=clP[12].xy;
  vec2 pl=clamp(vec2(dot(n,clP[4].xyz)/m.x,dot(n,clP[5].xyz)/m.y)/max(dot(n,clP[0].xyz),.04),-9.,9.)/rg; // depth change per metre sideways
#if CL_TIER==0
  vec2 a=vec2(.36,.98)*tx, b=vec2(-.98,.36)*tx; return (texture(clS,c+vec3(a*m,dot(a,pl)))+texture(clS,c+vec3(b*m,dot(b,pl)))+texture(clS,c+vec3(-a*m,-dot(a,pl)))+texture(clS,c+vec3(-b*m,-dot(b,pl))))*.25;
#else
  float a=noise*.9, R=clP[19].y, sum=0., k=0.; vec2 cs=vec2(cos(a),sin(a));
  for(int i=0;i<CL_FIND;i++){ float q=float(i)*2.399963, s=sqrt((float(i)+.35)/float(CL_FIND))*R; vec2 o=vec2(cos(q),sin(q))*s; o=vec2(o.x*cs.x-o.y*cs.y,o.x*cs.y+o.y*cs.x); float d=(c.z+dot(o,pl)-textureLod(clB,c.xy+o*m,0.).r)*rg; if(d>.06+tx*4.*length(pl)*rg){ sum+=d; k+=1.; } }
  if(k==0.) return texture(clS,c);
  float soft=clamp(sum/k*clP[12].z,tx*.75,R), l=0.;
  for(int i=0;i<CL_TAPS;i++){ float q=float(i)*2.399963, s=sqrt((float(i)+.5)/float(CL_TAPS))*soft; vec2 o=vec2(cos(q),sin(q))*s; o=vec2(o.x*cs.x-o.y*cs.y,o.x*cs.y+o.y*cs.x); l+=texture(clS,c+vec3(o*m,dot(o,pl))); }
  return l/float(CL_TAPS);
#endif
}
float clMoving(vec3 w,vec3 n){ if(clP[13].z<.5) return 1.; w+=n*.03; vec3 c=clRow(w,7); vec2 e=abs(c.xy-.5); if(e.x>.495||e.y>.495||c.z>1.) return 1.; vec2 r=clP[13].xy*.032; c.z-=.0004;
  float s=(texture(clD,c+vec3(r.x*.35,r.y,0.))+texture(clD,c+vec3(-r.x,r.y*.35,0.))+texture(clD,c+vec3(r.x,-r.y*.35,0.))+texture(clD,c+vec3(-r.x*.35,-r.y,0.)))*.25; return mix(s,1.,smoothstep(.42,.495,max(e.x,e.y))); }
// sky and bounce at a point, for a surface facing n
vec3 clProbe(vec3 w,vec3 n){ vec3 q=(w+n*.32-clP[10].xyz)*clP[11].xyz; vec4 a=texture(clA0,q), b=texture(clA1,q); return mix(b.rgb,a.rgb,n.y*.5+.5)*max(1.+(a.a*n.x+b.a*n.z)*(1.-.5*abs(n.y)),.25)*clP[18].z; }
// people take light from the ground they stand on, sun or no sun
float clBodies(vec3 w,vec3 n){ float k=1.; for(int i=20;i<26;i++){ if(clP[i].w<=0.) break; vec3 d=clP[i].xyz+vec3(0.,.42,0.)-w; float q=dot(d,d); if(q<2.6) k*=1.-clP[i].w*max(dot(n,d),0.)/sqrt(q)*min(.17/q,1.)*smoothstep(2.6,1.,q); } return k; }
float clOpen(vec3 w){ vec3 q=(w-clP[10].xyz)*clP[11].xyz; return clamp(clLum(texture(clA0,q).rgb)/clP[1].w,0.,1.); }
float clHG(float c,float g){ float k=1.-g*g; return k/(12.566*pow(1.+g*g-2.*g*c,1.5)); }
vec3 clHaze(vec3 d){ float c=dot(d,clP[0].xyz); return clP[2].rgb*(.92+.18*smoothstep(-.1,.5,d.y))+clP[3].rgb*(clHG(c,.58)*1.25+.03); }
float clFogK(float d){ return 1.-exp(-clP[2].w*d*d/(d+7.)); }
vec3 clFog(vec3 col,vec3 v){ vec3 r=v*mat3(viewMatrix); float d=length(r); r/=max(d,1e-4); return mix(col,clHaze(r),clFogK(d)*mix(.3,1.,clOpen(cameraPosition+r*d))); } // no bright veil in dark rooms
vec3 clSkyBase(float y){ float e=asin(clamp(y,0.,1.))*57.29578; vec3 c=mix(vec3(1.05,1.10,1.18),vec3(.58,.86,1.36),smoothstep(0.,14.,e)); c=mix(c,vec3(.20,.50,1.06),smoothstep(8.,42.,e)); return mix(c,vec3(.085,.29,.80),smoothstep(35.,85.,e)); } // deeper than the light it gives: that is taste
float clRidge(float a,float s){ return .5+.5*sin(a*3.+s)*.6+.22*sin(a*7.+s*2.3)+.10*sin(a*17.+s*5.1); }
vec3 clSky(vec3 d,float disc){ float c=max(dot(d,clP[0].xyz),0.); vec3 col=clSkyBase(d.y); float hz=exp(-max(d.y,0.)*13.); col=mix(col,vec3(1.22,1.10,.94),hz*.6); // dust lies along the horizon
  if(d.y>.03){ vec2 q=d.xz/(d.y+.16)*.17; q=mat2(.82,.57,-.57,.82)*q+clP[18].xy; float a=textureLod(clSky2,q,0.).r*.75+textureLod(clSky2,q*2.3+.37,0.).r*.22; a*=smoothstep(.03,.30,d.y); col=mix(col,vec3(1.70,1.70,1.52)+vec3(.9,.6,.3)*pow(c,5.),min(a*.70,.72)); }
  col+=vec3(1.5,1.05,.6)*(pow(c,5.)*.10+pow(c,60.)*.45+pow(c,900.)*2.)+vec3(60.,48.,32.)*smoothstep(.99985,.99995,c)*disc;
  float az=atan(d.x,d.z); float m=floor(clRidge(az,1.7)*5.)/5.*.5+clRidge(az,1.7)*.5, h1=.030+.055*m, h2=.012+.040*clRidge(az*2.,4.1); vec3 hz0=clHaze(vec3(d.x,.02,d.z)); // table mountains, two ranks, mostly air
  col=mix(col,mix(vec3(.42,.33,.30),hz0,.70),smoothstep(h1+.0022,h1-.0022,d.y)); col=mix(col,mix(vec3(.46,.34,.24),hz0,.48),smoothstep(h2+.0022,h2-.0022,d.y)); 
  return mix(col,hz0*vec3(.93,.84,.72),smoothstep(.004,-.02,d.y)); }
#endif
`;
export let LIGHT_PARS = pars(0);
let patched = false, pristine = null;
export function patchChunks(tier = 0) {
  const C = THREE.ShaderChunk, defs = tier ? `#define CL_FIND ${tier > 1 ? 9 : 6}\n#define CL_TAPS ${tier > 1 ? 16 : 11}\n` : ''; LIGHT_PARS = pars(tier).replace('#define CL_PARS\n', '#define CL_PARS\n' + defs);
  if (!pristine) pristine = { pars: C.lights_pars_begin }; C.lights_pars_begin = LIGHT_PARS + pristine.pars; C.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vClV;\n #ifdef FOG_EXP2\n uniform float fogDensity;\n #else\n uniform float fogNear; uniform float fogFar;\n #endif\n${LIGHT_PARS}\n#endif`;
  if (patched) return; patched = true;
  const extra = lightUniforms(), into = u => { for (const k in extra) u[k] = extra[k]; }; into(THREE.UniformsLib.fog); into(THREE.UniformsLib.lights); for (const k in THREE.ShaderLib) { const u = THREE.ShaderLib[k].uniforms; if (u?.fogColor || u?.directionalLights) into(u); }
  C.fog_pars_vertex = `#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vClV;\n#endif`;
  C.fog_vertex = `#ifdef USE_FOG\n vFogDepth=-mvPosition.z; vClV=mvPosition.xyz;\n#endif`;
  C.fog_fragment = `#ifdef USE_FOG\n gl_FragColor.rgb=clFog(gl_FragColor.rgb,vClV);\n#endif`;
  // three's own sun is gone: no loop, no shadow varyings
  for (const k of ['shadowmap_vertex', 'shadowmap_pars_vertex', 'shadowmap_pars_fragment', 'shadowmask_pars_fragment']) C[k] = C[k].replaceAll('NUM_DIR_LIGHT_SHADOWS > 0', '0 > 1');
  let b = C.lights_fragment_begin; b = b.replace('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0');
  C.lights_fragment_begin = b.replace('IncidentLight directLight;', /* glsl */`IncidentLight directLight;
    vec3 clN=inverseTransformDirection(nonPerturbedNormal,viewMatrix), clNb=inverseTransformDirection(geometryNormal,viewMatrix), clW=clWorld(-vViewPosition); clW=mix(clW,cameraPosition,clP[13].w); // the gun in hand reads its light a little nearer the eye, so it never samples inside a wall
    #ifdef RE_Direct
    { float ndl=dot(clN,clP[0].xyz); if(ndl>-.15){ float s=clStaticSoft(clW,clN,clIgn(gl_FragCoord.xy)); if(receiveShadow&&s>.004) s*=clMoving(clW,clN); s*=smoothstep(-.12,.06,ndl);
      if(s>.004){ directLight.direction=normalize((viewMatrix*vec4(clP[0].xyz,0.)).xyz); directLight.color=clP[1].rgb*s; directLight.visible=true; RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); } }
      for(int i=14;i<17;i+=2) if(clP[i].w>0.){ vec3 l=clP[i].xyz-clWorld(-vViewPosition); float d2=dot(l,l), r2=clP[i].w*clP[i].w; if(d2<r2){ float f=1.-d2/r2; directLight.direction=normalize((viewMatrix*vec4(l,0.)).xyz); directLight.color=clP[i+1].rgb*f*f/(d2+.06); directLight.visible=true; RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); } } }
    #endif`);
  // sky and bounce: the lightmap if there is one, else the probes; the environment only gives gloss, dimmed by how much sky gets here
  C.lights_fragment_maps = C.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '').replace('vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;', 'vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity * clP[11].w;') + /* glsl */`
    #if defined( RE_IndirectDiffuse )
     #if !defined( USE_LIGHTMAP ) && !defined( BAKED )
      irradiance+=clProbe(clW,clNb);
     #else
      irradiance*=1.+.35*(dot(clNb,vec3(0.,1.,0.))-clN.y); // baked light is flat: let the normal map catch a little sky
     #endif
     irradiance=irradiance*vec3(.89,1.,1.20)+clP[10].w*vec3(.98,1.,1.04); // shade leans to the sky, and is never black
     irradiance*=clBodies(clW,clN);
     #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
      { float o=clamp(clLum(irradiance)/clP[1].w,0.,1.); o=o*o*(3.-2.*o); radiance=radiance*o+irradiance*(.3183*.8)*(1.-o); 
      #ifdef USE_CLEARCOAT
       clearcoatRadiance=clearcoatRadiance*o+irradiance*(.3183*.8)*(1.-o);
      #endif
      }
     #endif
    #endif`;
}

const SPHERE = /* glsl */`varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; gl_Position.z=p.w*.999999; }`;
export async function createLight(ctx) {
  const { layout, quality: q, scene, renderer, u } = ctx, T0 = performance.now(), tier = { low: 0, medium: 1, high: 2, ultra: 2 }[q.name] ?? 1; patchChunks(tier);
  const group = new THREE.Group(); group.name = 'light'; const dir = u.sunDir.value, stats = {}; u.sunColor.value.setRGB(SUN_E[0] / 15.5, SUN_E[1] / 15.5, SUN_E[2] / 15.5);
  scene.fog = new THREE.FogExp2(0xb9b6ae, .006); scene.background = null; // the haze itself lives in the chunks; the fog object only switches it on
  set(0, dir.x, dir.y, dir.z, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const [cloud, probes] = await Promise.all([ctx.tex('light/cirrus.webp', { repeat: true, keep: true }), bakeProbes(layout, { sun: [dir.x, dir.y, dir.z], sunE: SUN_E, cell: tier ? 1 : 1.25, rays: tier ? 48 : 32 })]);
  sky2.image = cloud.image; sky2.generateMipmaps = true; sky2.minFilter = THREE.LinearMipmapLinearFilter; sky2.needsUpdate = true; stats.probeMs = Math.round(probes.ms); stats.cells = probes.cells;
  for (const [t, d] of [[prA, probes.A], [prB, probes.B]]) { t.image = { data: d, width: probes.n[0], height: probes.n[1], depth: probes.n[2] }; t.dispose(); t.needsUpdate = true; } set(10, ...probes.org, P[43]); set(11, ...probes.size.map(v => 1 / v), P[47]);

  // --- gloss: the sky above, a warm town below and around, no sun in it (the sun is a light)
  { const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: lightUniforms(), vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); }',
      fragmentShader: `varying vec3 vD; ${LIGHT_PARS} void main(){ vec3 d=normalize(vD); vec3 c=clSky(vec3(d.x,max(d.y,.12),d.z)/length(vec3(d.x,max(d.y,.12),d.z)),0.); c=mix(vec3(clLum(c)),c,.6); float n=textureLod(clSky2,vec2(atan(d.x,d.z)*.6366,d.y*.5),3.).g; float sunny=.5-.5*dot(normalize(d.xz+1e-4),normalize(clP[0].xz)); vec3 wall=vec3(1.5,1.12,.74)*mix(.32,1.15,sunny)*(.75+.5*n); vec3 floorC=vec3(1.05,.80,.52)*(.6+.8*n); c=mix(c,wall,smoothstep(.34+.2*(n-.5),.24+.2*(n-.5),d.y)); c=mix(c,floorC,smoothstep(.02,-.16,d.y)); gl_FragColor=vec4(c,1.); }` })); m.frustumCulled = false; s.add(m);
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0, .1, 10); scene.environment = rt.texture; scene.environmentIntensity = 1; pm.dispose(); m.geometry.dispose(); m.material.dispose(); }

  // --- the still map, drawn once
  const tmpS = new THREE.Scene(), tmpC = new THREE.PerspectiveCamera(10, 1, .1, .2), dump = new THREE.WebGLRenderTarget(1, 1), one = new THREE.Matrix4(), right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize(), up = new THREE.Vector3().crossVectors(dir, right); tmpC.position.set(0, 5000, 0); tmpC.lookAt(0, 6000, 1); tmpC.updateMatrixWorld();
  const lightRt = (w, h, t) => { t.image.width = w; t.image.height = h; const r = new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, depthTexture: t }); return r; };
  const rows = (i, m) => { const e = m.elements; for (let r = 0; r < 3; r++) set(i + r, e[r], e[r + 4], e[r + 8], e[r + 12]); };
  const still = new THREE.DirectionalLight(0xffffff, 1); still.castShadow = true;
  { const c = [new THREE.Vector3(), new THREE.Vector3()], v = new THREE.Vector3(), b = new THREE.Box3(); for (const s of probes.solids) b.expandByPoint(v.set(...s.a)).expandByPoint(v.set(...s.b)); b.min.y = Math.max(b.min.y, -.6); b.expandByScalar(.4); b.max.y += 1.5; c[0].setScalar(1e9); c[1].setScalar(-1e9); for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z); const p = [v.dot(right), v.dot(up), v.dot(dir)]; for (let k = 0; k < 3; k++) { c[0].setComponent(k, Math.min(c[0].getComponent(k), p[k])); c[1].setComponent(k, Math.max(c[1].getComponent(k), p[k])); } }
    const w = c[1].x - c[0].x, h = c[1].y - c[0].y, R = c[1].z - c[0].z + 4, max = Math.min(renderer.capabilities.maxTextureSize, tier === 2 ? 4096 : tier ? 3072 : 2048), big = Math.max(w, h), W = Math.round(max * w / big), H = Math.round(max * h / big), sc = still.shadow.camera; sc.left = -w / 2; sc.right = w / 2; sc.bottom = -h / 2; sc.top = h / 2; sc.near = 0; sc.far = R; sc.updateProjectionMatrix();
    const mid = new THREE.Vector3().addScaledVector(right, (c[0].x + c[1].x) / 2).addScaledVector(up, (c[0].y + c[1].y) / 2).addScaledVector(dir, c[1].z + 2); still.position.copy(mid); still.target.position.copy(mid).sub(dir); still.updateMatrixWorld(); still.target.updateMatrixWorld(); still.shadow.mapSize.set(W, H); still.shadow.map = lightRt(W, H, texS); still.shadow.map.setSize(W, H);
    set(12, 1 / w, 1 / h, .021, R); set(19, big / max, tier === 2 ? .20 : .16, 0, 0); stats.still = [W, H, +(big / max * 100).toFixed(1) + ' cm']; }
  const bq = tier ? (() => { const s = new THREE.Scene(), w = still.shadow.mapSize.x >> 2, h = still.shadow.mapSize.y >> 2, rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); rt.texture.clone = () => rt.texture; Object.defineProperty(rt.texture, 'isRenderTargetTexture', { value: false, writable: true });
    const m = new THREE.ShaderMaterial({ uniforms: { t: { value: texS }, px: { value: new THREE.Vector2(1 / still.shadow.mapSize.x, 1 / still.shadow.mapSize.y) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 vUv; uniform highp sampler2D t; uniform vec2 px; void main(){ float d=1.; for(int j=0;j<4;j++) for(int i=0;i<4;i++) d=min(d,texture2D(t,vUv+(vec2(float(i),float(j))-1.5)*px).r); gl_FragColor=vec4(d); }', depthTest: false, depthWrite: false, blending: THREE.NoBlending }); const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); o.frustumCulled = false; s.add(o); return { s, rt, m }; })() : null;
  const drawStill = objects => { const sm = renderer.shadowMap, a = sm.autoUpdate, n = sm.needsUpdate, rt = renderer.getRenderTarget(), t0 = performance.now(); sm.autoUpdate = true; still.shadow.needsUpdate = true; for (const o of objects) o.updateWorldMatrix(true, true); tmpS.children = [still, still.target, ...objects]; tmpS.matrixWorldAutoUpdate = false; const sides = new Map(); for (const o of objects) o.traverse(m => { if (m.isMesh) for (const x of [m.material].flat()) if (!sides.has(x)) { sides.set(x, x.shadowSide); x.shadowSide = THREE.DoubleSide; } }); // both faces: no light creeps in along the foot of a wall
    renderer.setRenderTarget(dump); renderer.render(tmpS, tmpC); tmpS.children = []; for (const [x, v] of sides) x.shadowSide = v; rows(4, still.shadow.matrix);
    if (bq) { const gl = renderer.getContext(), w = renderer.properties.get(texS).__webglTexture; renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.NONE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      renderer.setRenderTarget(bq.rt); renderer.render(bq.s, tmpC); renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); renderer.state.unbindTexture(); }
    renderer.setRenderTarget(rt); sm.autoUpdate = a; sm.needsUpdate = n; stats.stillMs = Math.round(performance.now() - t0); };
  if (bq) { const src = bq.rt.texture; renderer.initRenderTarget(bq.rt); Object.assign(texB, { image: src.image, type: src.type, format: src.format, minFilter: src.minFilter, magFilter: src.magFilter, generateMipmaps: false }); renderer.properties.get(texB).__webglTexture = renderer.properties.get(src).__webglTexture; renderer.properties.get(texB).__webglInit = true; }
  { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 1); im.dispose(); const S = probes.solids, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), S.length); m.castShadow = true; m.frustumCulled = false; S.forEach((s, i) => m.setMatrixAt(i, one.makeScale(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]).setPosition((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, (s.a[2] + s.b[2]) / 2))); drawStill([m]); m.geometry.dispose(); m.material.dispose(); m.dispose(); }
  function bakeShadows(...objects) { const hidden = []; for (const o of objects) o.traverse(m => { if (m.userData.dynamic && m.castShadow) { m.castShadow = false; hidden.push(m); } }); drawStill(objects); const keep = new Set(hidden); for (const o of objects) o.traverse(m => { if (keep.has(m)) m.castShadow = true; else if (m.castShadow) m.castShadow = false; }); renderer.shadowMap.needsUpdate = true; }

  // --- what moves: a small map round the player, leaning the way they look
  const sun = new THREE.DirectionalLight(0xffffff, 1), span = [21, 22, 28][tier], ms = [1024, 1536, 2048][tier], dc = sun.shadow.camera, focusP = new THREE.Vector3(), fwd = new THREE.Vector3(); sun.name = 'sun'; sun.castShadow = true; dc.left = dc.bottom = -span; dc.right = dc.top = span; dc.near = 0; dc.far = 110; sun.shadow.mapSize.set(ms, ms); sun.shadow.map = lightRt(ms, ms, texD); sun.shadow.map.setSize(ms, ms); dc.updateProjectionMatrix(); group.add(sun, sun.target); set(13, .5 / span, .5 / span, 1, 0);
  function aim(p) { const tx = span * 2 / ms, a = p.dot(right), b = p.dot(up); focusP.copy(p).addScaledVector(right, Math.round(a / tx) * tx - a).addScaledVector(up, Math.round(b / tx) * tx - b); sun.target.position.copy(focusP); sun.position.copy(focusP).addScaledVector(dir, 55); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); sun.shadow.updateMatrices(sun); rows(7, sun.shadow.matrix); }
  aim(new THREE.Vector3()); { const sm = renderer.shadowMap, rt = renderer.getRenderTarget(); tmpS.children = [sun]; renderer.setRenderTarget(dump); renderer.render(tmpS, tmpC); tmpS.children = []; renderer.setRenderTarget(rt); sun.parent = group; }

  // --- sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: lightUniforms(), vertexShader: SPHERE, fragmentShader: `varying vec3 vD; ${LIGHT_PARS} void main(){ gl_FragColor=vec4(clSky(normalize(vD),1.),1.); }` })); sky.name = 'sky'; sky.frustumCulled = false; sky.renderOrder = 900; group.add(sky);

  // --- dust hanging in the light: a box of specks that wraps round the camera, seen only where the sun falls
  const box = 9, nM = [260, 480, 1100][tier], mg = new THREE.BufferGeometry(), mp = new Float32Array(nM * 3); for (let i = 0; i < mp.length; i++) mp[i] = (Math.sin(i * 91.7 + 3.1) * 43758.5453) % 1 * .5 + .5; mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(mg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { ...lightUniforms(), uPx: { value: 800 } },
    vertexShader: `${LIGHT_PARS} uniform float uPx; varying float vA; void main(){ float t=clP[0].w; vec3 s=position, b=vec3(${box.toFixed(1)}), p=s*b; p+=vec3(sin(t*.21+s.y*40.)*.35+t*.09,sin(t*.27+s.x*50.)*.22-t*.012,cos(t*.17+s.z*30.)*.35+t*.05); p=mod(p-cameraPosition,b)-b*.5+cameraPosition; vec4 mv=viewMatrix*vec4(p,1.); float d=max(-mv.z,.01), l=length(mv.xyz); float sz=(.0022+.0042*fract(s.x*91.))*uPx/d; float lit=clStatic(p); float in0=1.-.72*clOpen(p); float c=dot(normalize(p-cameraPosition),clP[0].xyz); vA=lit*in0*(.35+clHG(c,.5)*5.)*smoothstep(.3,1.,d)*(1.-smoothstep(2.6,4.4,l))*min(1.,sz*sz*.5)*(.55+.45*sin(t*(.6+2.*s.z)+s.y*70.)); gl_PointSize=clamp(sz,1.4,6.); gl_Position=vA<.004?vec4(2.,2.,2.,1.):projectionMatrix*mv; }`,
    fragmentShader: `${LIGHT_PARS} varying float vA; void main(){ vec2 c=gl_PointCoord*2.-1.; float r=dot(c,c); if(r>1.) discard; gl_FragColor=vec4(clP[1].rgb*.16*vA*(1.-r)*(1.-r),1.); }` })); motes.name = 'motes'; motes.frustumCulled = false; motes.renderOrder = 970; group.add(motes);

  const pulses = [{ t: 0, T: 1, i: 0 }, { t: 0, T: 1, i: 0 }], size = new THREE.Vector2(), s8 = new Float32Array(8), v3 = new THREE.Vector3(); let frame = 0, turn = 0;
  function pulse(x, y, z, { color = [1, .72, .38], power = 6, radius = 7, time = .06 } = {}) { const i = turn = 1 - turn, p = pulses[i]; p.t = p.T = time; p.c = color; p.k = power; set(14 + i * 2, x, y, z, radius); set(15 + i * 2, color[0] * power, color[1] * power, color[2] * power, 0); }
  let bodies = []; const setBodies = list => { bodies = list; }; // [{x,y,z}] feet of everyone alive; the six nearest the camera shade the ground
  function update(dt, camera, focus) {
    { const c = camera.position, d = b => (b.x - c.x) ** 2 + (b.z - c.z) ** 2, near = bodies.length > 6 ? [...bodies].sort((a, b) => d(a) - d(b)) : bodies; for (let i = 0; i < 6; i++) { const b = near[i]; b ? set(20 + i, b.x, b.y, b.z, (b.k ?? 1) * .95) : P[(20 + i) * 4 + 3] = 0; } }
    frame++; const t = u.time.value; P[3] = t % 3600; set(18, t * .0011, t * .0004, P[74], 0);
    pulses.forEach((p, i) => { if (p.t <= 0) { P[(14 + i * 2) * 4 + 3] = 0; return; } const k = p.t / p.T; const o = (15 + i * 2) * 4; for (let c = 0; c < 3; c++) P[o + c] = p.c[c] * p.k * k * k; p.t -= dt; });
    renderer.shadowMap.autoUpdate = false; if (tier || frame % 2 || frame < 4) { v3.copy(focus || camera.position); camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() > 1e-4) v3.addScaledVector(fwd.normalize(), span * .62); aim(v3); renderer.shadowMap.needsUpdate = true; } // phones redraw the moving shadows every other frame
    renderer.getDrawingBufferSize(size); motes.material.uniforms.uPx.value = size.y * camera.projectionMatrix.elements[5] * .5; }
  const ambientAt = (x, y, z, out = {}) => { probes.sample(x, y, z, s8); const g = P[74], f = P[43]; out.r = (s8[0] + s8[4]) / 2 * g + f; out.g = (s8[1] + s8[5]) / 2 * g + f; out.b = (s8[2] + s8[6]) / 2 * g + f; out.lum = out.r * .2126 + out.g * .7152 + out.b * .0722; out.sky = Math.min(1, (s8[0] * .2126 + s8[1] * .7152 + s8[2] * .0722) / P[7]); return out; };
  const sunAt = (x, y, z) => !probes.tr.inside(x, y, z) && probes.tr.cast(x, y, z, dir.x, dir.y, dir.z, true).t < 0;
  stats.bootMs = Math.round(performance.now() - T0); ctx.light = { P, stats };
  return { group, sun, sky, motes, update, bakeShadows, ambientAt, sunAt, pulse, setBodies, stats, P };
}
