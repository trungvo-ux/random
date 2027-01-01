// Sky, clouds, sun and haze. The sky is computed once per time of day, then everything (reflections, haze, water) reads from it.
import * as T from 'three';
export const G = { // uniforms shared by every material
  uSun: { value: new T.Vector3() }, uSunCol: { value: new T.Color() }, uSky: { value: null }, uCloud: { value: null }, uSkyC: { value: null }, uHaze: { value: 1 }, uTime: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 },
  uTunA: { value: new T.Vector3() }, uTunB: { value: new T.Vector3() }, uLampP: { value: [0, 1, 2, 3].map(() => new T.Vector3()) }, uLampC: { value: [0, 1, 2, 3].map(() => new T.Color(0, 0, 0)) },
  uLive: { value: null }, uLiveK: { value: 0 }, uMirror: { value: null }, uMirrorK: { value: 0 }, uRes: { value: new T.Vector2(1, 1) }, uCarP: { value: new T.Vector3() }, uCarF: { value: new T.Vector2(0, 1) }
};
export const TIMES = {
  gold: { name: 'Golden hour', az: 284, el: 10.5, sun: [1, .60, .30], sunK: 4.6, haze: 1, night: 0, wet: 0, exp: 1.0, env: 1 },
  dusk: { name: 'Blue hour', az: 284, el: -2.2, sun: [.9, .45, .35], sunK: .0, haze: 1.1, night: .75, wet: .35, exp: 2.1, env: 1 },
  night: { name: 'After the rain', az: 205, el: 38, sun: [.55, .68, 1], sunK: .10, haze: .9, night: 1, wet: 1, exp: 2.3, env: 1 }
};
const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}`;
const ATMO = `
uniform vec3 uSunD; uniform float uMode; uniform float uMoon;
const float RE=6371e3, RA=6471e3;
float atm(vec3 o,vec3 d){float b=dot(o,d),c=dot(o,o)-RA*RA;return -b+sqrt(max(0.,b*b-c));}
vec3 scatter(vec3 d,vec3 L){ vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6),bO=vec3(.65e-6,1.88e-6,.085e-6)*1.3; float bM=9e-6; d.y=max(d.y,.004); d=normalize(d); vec3 o=vec3(0.,RE+60.,0.); float D=min(atm(o,d),600e3),mu=dot(d,L); float odR=0.,odM=0.,odO=0.; vec3 sR=vec3(0),sM=vec3(0); float t=0.;
  for(int i=0;i<24;i++){ float a=float(i)/24.,b=float(i+1)/24.; float t0=D*a*a*a,t1=D*b*b*b,ds=t1-t0; vec3 p=o+d*(t0+t1)*.5; float h=length(p)-RE; float r=exp(-h/8000.)*ds,m=exp(-h/1300.)*ds,oz=max(0.,1.-abs(h-25e3)/15e3)*ds; odR+=r;odM+=m;odO+=oz;
    float lb=dot(p,L),lc=dot(p,p)-RE*RE; float sh=lb<0.&&lb*lb-lc>0.?0.:1.; float lD=atm(p,L),ls=lD/8.,lR=0.,lM=0.,lO=0.; for(int j=0;j<8;j++){float hh=length(p+L*(float(j)+.5)*ls)-RE;lR+=exp(-hh/8000.)*ls;lM+=exp(-hh/1300.)*ls;lO+=max(0.,1.-abs(hh-25e3)/15e3)*ls;}
    vec3 tau=bR*(odR+lR)+bM*1.1*(odM+lM)+bO*(odO+lO); vec3 at=exp(-tau)*sh; sR+=at*r; sM+=at*m; }
  float g=.78,pR=.0597*(1.+mu*mu),pM=.1194*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5)); vec3 ms=sR*bR*.035; return 22.*(sR*bR*pR+sM*bM*pM+ms); }
vec3 sky(vec3 d){ vec3 c;
  if(uMode<.5) c=scatter(d,uSunD)*.9; else { float y=max(d.y,0.); vec3 tw=uMode<1.5?scatter(d,uSunD)*5.:vec3(0); c=tw+mix(vec3(.012,.016,.028),vec3(.0018,.0032,.0085),pow(y,.45))*(uMode<1.5?1.2:1.);
    float a=atan(d.x,-d.z); float sf=exp(-pow((a+2.0)/.9,2.)),ok=exp(-pow((a-1.55)/1.1,2.)); c+=vec3(.105,.052,.020)*exp(-y*9.5)*(.35+.9*sf+.75*ok); }
  return c; }`;
const VS = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', DIR = 'vec3 dirOf(vec2 u){float a=(u.x-.5)*6.2831853,e=(u.y-.5)*3.14159265;return vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));}';
export const EQ = 'vec2 eq(vec3 d){return vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);}';
export class Sky {
  constructor(r, hi) {
    this.r = r; const q = this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); q.frustumCulled = false; this.sc = new T.Scene().add(q); this.cam = new T.Camera(); const o = { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true };
    this.rt = new T.WebGLRenderTarget(1024, 512, o); this.rt.texture.mapping = T.EquirectangularReflectionMapping; this.clear = new T.WebGLRenderTarget(256, 128, o); this.cl = new T.WebGLRenderTarget(hi ? 4096 : 2048, hi ? 1024 : 512, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping });
    const u = this.u = { uSunD: { value: new T.Vector3() }, uMode: { value: 0 }, uMoon: { value: 0 }, uC: { value: this.cl.texture }, uWithCloud: { value: 1 } };
    this.mCloud = new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: `varying vec2 vUv;${NOISE}${ATMO}
      float dens(vec2 p){ float w=fbm(p*.35+3.,3); float a=fbm(p*vec2(.9,1.35)+w*2.2,6); float cov=smoothstep(.30,.72,fbm(p*.16+11.,3)); float cu=smoothstep(.56-.16*cov,.86,a); float ci=smoothstep(.45,.95,fbm(vec2(p.x*.5+p.y*.25,p.y*2.6-p.x*.6)+w*1.3+40.,6))*.38; return clamp(cu*cov*1.15+ci,0.,1.); }
      void main(){ float e=vUv.y*vUv.y*1.5707963,a=(vUv.x-.5)*6.2831853; vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a)); float R=6371.,H=7.; float b=R*d.y; float t=-b+sqrt(b*b+2.*R*H+H*H); vec2 p=d.xz*t*.16; float n=dens(p);
        vec2 sd=normalize(uSunD.xz); float od=0.; for(int i=1;i<=5;i++) od+=dens(p+sd*float(i)*.085*(1.+.3*float(i))); float lit=exp(-od*.85); float mu=dot(d,uSunD); vec3 sky0=sky(normalize(vec3(d.x,d.y+.05,d.z))); vec3 sunc=uMode<.5?vec3(1.,.50,.235)*2.5:uMode<1.5?vec3(1.,.30,.22)*.34:vec3(.05,.065,.1)*.4; vec3 top=sky(vec3(0.,1.,0.));
        float ph=.55+1.6*pow(max(0.,mu),7.)+4.*pow(max(0.,mu),60.); vec3 c=sunc*lit*ph*(1.-.45*n)+top*.55+sky0*.38; if(uMode>.5) c+=vec3(.030,.017,.008)*exp(-d.y*3.); float al=1.-exp(-n*2.6); float far=exp(-t*.0095); c=mix(sky0,c,far); gl_FragColor=vec4(c,al*smoothstep(0.,.035,e)*mix(.35,1.,far)); }` });
    this.mSky = new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D uC; uniform float uWithCloud;${ATMO}${DIR}
      void main(){ vec3 d=dirOf(vUv); vec3 u=d; u.y=abs(u.y); vec3 c=sky(u); if(uWithCloud>.5){ float e=asin(u.y); vec4 k=texture2D(uC,vec2(vUv.x,sqrt(e/1.5707963))); c=mix(c,k.rgb,k.a); if(d.y<0.){ vec3 g=c*.35*vec3(.5,.6,.62); c=mix(c*.8,g,smoothstep(0.,-.25,d.y)); } } gl_FragColor=vec4(c,1.); }` });
    this.pm = new T.PMREMGenerator(r);
    this.dome = new T.Mesh(new T.SphereGeometry(1, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { ...G, uStar: { value: 0 }, uMoonD: { value: new T.Vector3() } }, vertexShader: 'varying vec3 vD; void main(){vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 vD; uniform sampler2D uSky,uCloud; uniform vec3 uSun,uSunCol,uMoonD; uniform float uStar,uTime;${NOISE}${EQ}
      void main(){ vec3 d=normalize(vD); vec3 u=vec3(d.x,max(d.y,0.),d.z); vec2 q=eq(u); vec3 c=textureLod(uSky,q,0.).rgb; vec4 k=texture2D(uCloud,vec2(q.x,sqrt(asin(u.y)/1.5707963))); float mu=dot(d,uSun);
        if(uStar>0.){ vec3 g=d*190.; vec3 i=floor(g); float h=h31(i); vec3 f=fract(g)-.5; c+=step(.985,h)*smoothstep(.28,.0,length(f))*(h-.985)*55.*uStar*smoothstep(.02,.3,d.y)*vec3(.9,.95,1.); float m=dot(d,uMoonD); c+=vec3(1.,.96,.88)*3.2*smoothstep(.99993,.99996,m)*uStar; c+=vec3(.06,.07,.09)*pow(max(0.,m),900.)*uStar; }
        else c+=uSunCol*(70.*smoothstep(.99994,.99998,mu)+.5*pow(max(0.,mu),1200.))*step(0.,d.y);
        c=mix(c,k.rgb,k.a); gl_FragColor=vec4(c,1.); }` })); this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.dome.matrixAutoUpdate = false;
    this.sun = new T.DirectionalLight(0xffffff, 1);
  }
  pass(m, t) { this.q.material = m; const r = this.r, o = r.getRenderTarget(); r.setRenderTarget(t); r.render(this.sc, this.cam); r.setRenderTarget(o); }
  set(id) {
    const t = TIMES[id], a = t.az * Math.PI / 180, e = t.el * Math.PI / 180, d = new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); this.t = t; this.u.uSunD.value.copy(d); this.u.uMode.value = { gold: 0, dusk: 1, night: 2 }[id];
    this.pass(this.mCloud, this.cl); this.u.uWithCloud.value = 1; this.pass(this.mSky, this.rt); this.u.uWithCloud.value = 0; this.pass(this.mSky, this.clear);
    this.env?.dispose(); this.env = this.pm.fromEquirectangular(this.rt.texture); G.uSky.value = this.clear.texture; G.uCloud.value = this.cl.texture; G.uSkyC.value = this.rt.texture;
    G.uSun.value.copy(d); G.uSunCol.value.setRGB(...t.sun).multiplyScalar(t.sunK); G.uHaze.value = t.haze; G.uNight.value = t.night; G.uWet.value = t.wet; this.sun.color.setRGB(...t.sun); this.sun.intensity = t.sunK * (t.night ? 1 : 1); this.dome.material.uniforms.uStar.value = id === 'night' ? 1 : id === 'dusk' ? .25 : 0; this.dome.material.uniforms.uMoonD.value.copy(id === 'night' ? d : new T.Vector3(.5, .5, .5).normalize());
  }
}
// haze for any shader: call haze(colour, worldPosition)
export const HAZE = `uniform sampler2D uSky; uniform float uHaze,uNight; uniform vec3 uSun,uSunCol; ${EQ}
vec3 haze(vec3 c,vec3 wp){ vec3 v=wp-cameraPosition; float D=length(v); vec3 d=v/max(D,.001); float h0=max(cameraPosition.y,0.),h1=max(wp.y,0.); float H=420.; float a=exp(-h0/H),b=exp(-h1/H); float k=abs(h1-h0)>1.?(a-b)*H/(h1-h0):a; float od=D*k*5.2e-5*uHaze; float f=1.-exp(-od-pow(D*4.2e-5,2.)*uHaze); vec3 q=normalize(vec3(d.x,max(d.y,.0)+.028,d.z)); vec3 s=textureLod(uSky,eq(q),2.).rgb; return mix(c,s*(uNight>.5?.8:.92),f); }`;
const TUN = `uniform vec3 uTunA,uTunB; float tunnel(vec3 p){ vec3 ab=uTunB-uTunA; float t=dot(p-uTunA,ab)/dot(ab,ab); vec3 q=p-(uTunA+ab*clamp(t,0.,1.)); float L=length(ab); float ins=smoothstep(-22.,26.,t*L)*smoothstep(-22.,26.,L-t*L); return ins*(1.-smoothstep(13.,15.,length(q.xz)))*step(-3.,q.y)*step(q.y,13.); }`;
const LAMPS = `uniform vec3 uLampP[4]; uniform vec3 uLampC[4];`;
// patch a standard/physical material: haze, tunnel darkness, street lamps, and whatever the caller adds
export function mat(m, { frag = '', pars = '', vert = '', vpars = '', light = '', uniforms = {}, lamps = false, live = false, key = '' } = {}) {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, G, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${vpars}`).replace('#include <project_vertex>', `#include <project_vertex>\n vec4 wP_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wP_=instanceMatrix*wP_;\n#endif\n vW=(modelMatrix*wP_).xyz; ${vert}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${HAZE}${TUN}${LAMPS} uniform samplerCube uLive; uniform float uLiveK,uTime,uWet; float tun_; float ro_=-1.,me_=-1.; vec3 em_=vec3(0),nP_=vec3(0); ${pars}`).replace('#include <map_fragment>', `#include <map_fragment>\n tun_=tunnel(vW); ${frag}`);
    f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n if(ro_>=0.) roughnessFactor=ro_;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n if(me_>=0.) metalnessFactor=me_;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+nP_);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=em_;');
    f = f.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n float envK_=1.-.965*tun_; iblIrradiance*=envK_; radiance*=envK_; irradiance*=envK_;\n#ifdef USE_CLEARCOAT\n clearcoatRadiance*=envK_;\n#endif\n ${live ? 'vec3 wn_=inverseTransformDirection(geometryClearcoatNormal,viewMatrix); vec3 rr_=reflect(normalize(vW-cameraPosition),wn_); clearcoatRadiance=mix(clearcoatRadiance,textureLod(uLive,rr_,.35).rgb,uLiveK);' : ''}
      ${lamps ? `for(int i=0;i<4;i++){ vec3 L_=uLampP[i]-vW; float d2_=dot(L_,L_); L_*=inversesqrt(d2_); vec3 Lv_=(viewMatrix*vec4(L_,0.)).xyz; float nl_=max(0.,dot(geometryNormal,Lv_)); vec3 e_=uLampC[i]/(d2_+6.)${key.startsWith('car') ? '*lk_' : ''}; reflectedLight.directDiffuse+=e_*nl_*material.diffuseColor*RECIPROCAL_PI; vec3 h_=normalize(Lv_+geometryViewDir); reflectedLight.directSpecular+=e_*nl_*material.specularColor*pow(max(0.,dot(geometryNormal,h_)),60.)*6.*(1.-.85*material.roughness);
#ifdef USE_CLEARCOAT
 reflectedLight.directSpecular+=e_*(.04+.96*pow(1.-max(0.,dot(geometryViewDir,h_)),5.))*pow(max(0.,dot(geometryClearcoatNormal,h_)),900.)*90.*material.clearcoat;
#endif
 }` : ''} ${light}`);
    f = f.replace('#include <opaque_fragment>', `#include <opaque_fragment>\n gl_FragColor.rgb=haze(gl_FragColor.rgb,vW);`); s.fragmentShader = f; m.userData.s = s; };
  m.customProgramCacheKey = () => key + (live ? 'L' : '') + (lamps ? 'l' : ''); return m;
}
export const noise = NOISE;
