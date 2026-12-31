// The one surface shader of the map. Each vertex names two layers of the texture array: what the surface is, and what shows through or lies over it
// (mud brick under plaster, rust under paint, sand over paving). Where the second one shows is decided here from noise at several scales, so no two metres repeat.
//            plaster mudbrick ashlar dirt sand flag timber paintwood sheet rust steel cloth burlap tile reed
const SIZE = [2.5,   2.0,     2.6,   3.2, 1.8, 3.0, 1.6,   1.6,      2.0,  1.5, 1.5,  1.2,  .8,    1.6, 1.4];
const R0 =   [.96,   .98,     .95,   .97, .96, .92, .90,   .82,      .62,  .95, .62,  .95,  .97,   .22, .90];   // roughness where the key map is dark
const R1 =   [.86,   .92,     .80,   .92, .90, .70, .74,   .62,      .42,  .82, .42,  .88,  .92,   .97, .72];   // and where it is bright
const f = a => `float[15](${a.map(v => v.toFixed(3)).join(',')})`;

const VERT_PARS = /* glsl */`
attribute vec4 aTint, aMat; flat varying vec2 vLay; varying vec2 vBand; varying vec2 vMu; varying vec4 vTint; varying vec3 vMw;
#ifdef MP_LM
attribute vec2 aLm; attribute float aPage; varying vec2 vLm; flat varying float vPage;
#else
attribute vec4 aLight; varying vec3 vLight;
#endif
uniform float mpTime;`;
const VERT = /* glsl */`#include <begin_vertex>
 vMu=uv/256.; vTint=vec4(aTint.rgb*1.25,aTint.a); vLay=aMat.xy; vBand=aMat.zw/32.;
#ifdef MP_LM
 vLm=aLm; vPage=aPage;
#else
 vLight=aLight.rgb;
#endif
#ifdef USE_INSTANCING
 vMw=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
#else
 vMw=(modelMatrix*vec4(position,1.)).xyz;
#endif`;
const FRAG_PARS = low => /* glsl */`
#define MP_LOW ${low ? 1 : 0}
precision highp sampler2DArray; uniform sampler2DArray mpC, mpN, mpLm; uniform sampler2D mpNoise, mpMask; uniform vec4 mpBox; uniform float mpRange;
flat varying vec2 vLay; varying vec2 vBand; varying vec2 vMu; varying vec4 vTint; varying vec3 vMw;
#ifdef MP_LM
varying vec2 vLm; flat varying float vPage;
#else
varying vec3 vLight;
#endif
const float mpSz[15]=${f(SIZE)}; const float mpR0[15]=${f(R0)}; const float mpR1[15]=${f(R1)};
vec3 mpNrm; float mpRough; float mpMetal; float mpThin;
`;
const MAP = /* glsl */`
{
  int la=int(mod(vLay.x+.5,16.)), lb=int(floor((vLay.x+.5)/16.)); float mode=vLay.y; vec2 m=vMu; bool floorM=mode>.5&&mode<1.5, wall=mode<.5, chips=wall||mode>1.5&&mode<2.5; mpThin=mode>3.5?1.:0.;
  vec3 gn=normalize(cross(dFdx(vMw),dFdy(vMw)));
  // the frame the pictures lie in, from the way the metre coordinates run over the surface
  vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition); vec2 ux=dFdx(m), uy=dFdy(m); vec3 N0=normalize(vNormal), pa=cross(py,N0), pb=cross(N0,px); vec3 T=pa*ux.x+pb*uy.x, B=pa*ux.y+pb*uy.y; float il=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-12)); T*=il; B*=il;
  vec2 nu=wall||floorM?m:m+floor(vTint.rg*37.)*1.7; vec4 q0=texture2D(mpNoise,nu*.1031), q1=texture2D(mpNoise,nu*.43+.31), q2=texture2D(mpNoise,nu*1.9+.17); float st=texture2D(mpNoise,nu*vec2(.31,.11)).b;
  float dist=length(vViewPosition);
  vec2 ua=m/mpSz[la], ub=m/mpSz[lb]; ua.y=-ua.y; ub.y=-ub.y; vec4 A=texture(mpC,vec3(ua,float(la))), An=texture(mpN,vec3(ua,float(la)));
#if !MP_LOW
  // earth, sand and plaster: a second, turned sample fades in and out, so the eye finds no grid
  if(la==0||la==3||la==4){ vec2 u2=mat2(.8,.6,-.6,.8)*ua*.73+.37; float k=smoothstep(.42,.58,q0.r); vec4 A2=texture(mpC,vec3(u2,float(la))), N2=texture(mpN,vec3(u2,float(la))); N2.xy=(mat2(.8,-.6,.6,.8)*(N2.xy*2.-1.))*.5+.5; A=mix(A,A2,k); An=mix(An,N2,k); }
#endif
  vec4 Bc=texture(mpC,vec3(ub,float(lb))), Bn=texture(mpN,vec3(ub,float(lb))); vec3 ca=A.rgb*vTint.rgb, cb=Bc.rgb; vec2 na=An.xy*2.-1., nb=Bn.xy*2.-1.; float ka=An.z, kb=Bn.z, amt=vTint.a, k=0., rim=0.;
  if(floorM){
    vec3 gm=texture2D(mpMask,(vMw.xz-mpBox.xy)/mpBox.zw).rgb; float cover=amt+gm.r*.95-.52+(q1.r-.5)*.55+(q2.g-.5)*.16;
    k=smoothstep(-.03,.10,cover-ka*(la==3?.25:.62)); cb*=mix(vec3(1.),vTint.rgb,.5); nb*=smoothstep(.2,1.,cover+.4); // sand fills the joints first
    float tr=gm.g; ca*=1.-.16*tr; cb*=1.-.14*tr; na=mix(na,na*1.3,tr); float damp=gm.b; ca*=1.-.30*damp; cb*=1.-.22*damp;
    float broad=(q0.r-.5); ca*=1.+broad*.34; cb*=1.+broad*.16; ca=mix(ca,ca*vec3(1.05,.98,.90),smoothstep(.45,.75,q1.r));
  } else if(chips){
    float foot=vBand.x, top=vBand.y; bool under=lb==1||lb==6||lb==9||lb==0; float e;
    if(under){ // the skin has come off: plaster off brick, paint off wood, paint off iron
      float low1=wall?.30*exp(-foot*1.7)+.10*exp(-top*2.2):0.; e=amt+low1+(q0.r-.5)*1.25+(q1.r-.5)*.62+(q2.g-.5)*.20-.62; if(la==7) e+=(.5-ka)*.5; float w=.012+.0025*dist; k=smoothstep(-w,w,e);
      rim=smoothstep(.075,.0,abs(e))*(wall?1.:.5); ca=mix(ca,ca*vec3(.93,.87,.78),smoothstep(-.20,-.01,e)); // stained near the break
      if(la==0&&lb==1){ vec2 g=vec2(dFdx(e),dFdy(e)); vec3 b3=(pa*g.x+pb*g.y); float l=length(b3); if(l>1e-7){ b3/=l; float s=smoothstep(.030+.002*dist,0.,abs(e))*.42*smoothstep(26.,8.,dist); na-=vec2(dot(b3,T),dot(b3,B))*s; } cb*=1.-.26*smoothstep(.16,.0,e); }  // the broken edge catches light, and shades the brick below it
      cb*=.90+.35*(q1.r); if(lb==9){ vec3 run=vec3(.62,.44,.32); ca=mix(ca,ca*run,smoothstep(.52,.70,st)*smoothstep(-.42,-.02,e)*.8); }
      if(lb==9&&la==8){ nb=mix(nb,na,.85); }
    } else { // dust and sand settled on it
      float upf=clamp(inverseTransformDirection(N0,viewMatrix).y,0.,1.); e=amt-.45+(wall?.42*exp(-foot*2.6):.0)+.42*upf+(q0.r-.5)*.8+(q1.r-.5)*.5; k=smoothstep(-.10,.34,e-ka*.22)*.85; }
    float broad=(q0.r-.5); ca*=1.+broad*.26; if(wall){ ca=mix(ca,ca*vec3(.80,.72,.62),smoothstep(.50,.78,st)*.55*exp(-top*.55)); // rain streaks from the top
      float dust=exp(-foot*1.25)*(.55+.9*q1.r); vec3 dc=vec3(.62,.45,.29); ca=mix(ca,ca*dc*1.42,clamp(dust*.62,0.,.75)); cb=mix(cb,cb*vec3(1.06,.95,.82),clamp(dust*.5,0.,.7)); }
    ca*=1.+(q2.r-.5)*.16;
  }
  vec3 c=mix(ca,cb,k); vec2 nn=mix(na,nb,k); mpRough=mix(mix(mpR0[la],mpR1[la],ka),mix(mpR0[lb],mpR1[lb],kb),k); mpMetal=(la==8?.45:0.)*(1.-k);
#if !MP_LOW
  { float gk=smoothstep(3.2,.5,dist); if(gk>0.&&mode<2.5){ vec2 gu=m*7.3; float g0=texture2D(mpNoise,gu).g; vec2 gd=vec2(texture2D(mpNoise,gu+vec2(.004,0.)).g,texture2D(mpNoise,gu+vec2(0.,.004)).g)-g0; nn-=gd*1.5*gk; c*=1.+(g0-.5)*.22*gk; } } // grain for the last metres
#endif
  c*=1.-.25*rim*(1.-k)*0.; diffuseColor.rgb=c; float nz=sqrt(max(1.-dot(nn,nn),.05)); mpNrm=normalize(T*nn.x+B*nn.y+N0*nz);
}`;
const LIGHT = shell => /* glsl */`
#if defined( RE_IndirectDiffuse )
 { vec3 L;
 #ifdef MP_LM
  L=texture(mpLm,vec3(vLm,vPage)).rgb;
 #else
  L=vLight;
 #endif
  L=(L*L*.86+.008)*vec3(.92,1.,1.14); irradiance+=L*3.14159265*mpRange
 #ifdef CL_PARS
   *clP[11].w
 #endif
  ;
 #ifdef CL_PARS
  if(mpThin>.5){ float back=max(-dot(clN,clP[0].xyz),0.); irradiance+=clSunE()*.42*back*clStatic(clW+clP[0].xyz*.10); } // sun through cloth and leaves
 #endif
 }
#endif
#include <lights_fragment_maps>`;
export function patchMap(m, uniforms, { kind, low, lm }) {
  m.defines = { ...m.defines, BAKED: 1 }; if (kind === 'shell' && lm) m.defines.MP_LM = 1; const sh = kind === 'shell';
  m.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS + (sh && !lm ? '' : '')).replace('#include <begin_vertex>', VERT);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_PARS(low)).replace('#include <map_fragment>', MAP).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mpRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mpMetal;').replace('#include <normal_fragment_maps>', 'normal=mpNrm;').replace('#include <lights_fragment_maps>', LIGHT(sh)); };
  m.customProgramCacheKey = () => 'map' + kind + low + lm; return m;
}
export function patchDecal(m, uniforms) {
  m.defines = { ...m.defines, BAKED: 1 };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTint, aLight; varying vec4 vTint; varying vec3 vLight;').replace('#include <uv_vertex>', 'vMapUv=vec2(uv.x/16384.,1.-uv.y/16384.); vTint=vec4(aTint.rgb*1.25,aTint.a); vLight=aLight.rgb;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint; varying vec3 vLight; uniform float mpRange;').replace('#include <map_fragment>', 'vec4 dc=texture2D(map,vMapUv); diffuseColor=vec4(dc.rgb*vTint.rgb,dc.a*vTint.a); if(diffuseColor.a<.01) discard;').replace('#include <lights_fragment_maps>', `#if defined( RE_IndirectDiffuse )
      irradiance+=(vLight*vLight*.86+.008)*vec3(.92,1.,1.14)*3.14159265*mpRange
      #ifdef CL_PARS
       *clP[11].w
      #endif
      ;
     #endif
     #include <lights_fragment_maps>`); };
  m.customProgramCacheKey = () => 'mapdecal'; return m;
}
