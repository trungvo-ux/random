// The six places worth finding. Meshes are fetched once the game is already running, nearest first; what the player can bump into is known from the start.
import * as THREE from 'three';
import { SURF } from './ground.js';
import { JG_PARS, jgUniforms } from './atmosphere.js';
import { loadLib, Batch } from './flora/batch.js';
import { leafMaterial } from './flora/materials.js';
import { rng } from '../layout.js';

const TAU = Math.PI * 2;

export function createPlaces(ctx, { group, solids, make, put, special, addLib, T, H }) {
  const { layout, quality, u } = ctx, P = Object.fromEntries(layout.places.map(p => [p.id, p])), big = quality.post === 'full', near = { low: 9, medium: 13, high: 24, ultra: 45 }[quality.name] || 13, F = layout.fall;
  // things across the plunge pool are looked at from thirty metres: there the forest's haze is held back, or the smallest view distance would swallow them
  const HOLD = Math.min(1, 21 / (quality.view * 1.18 * .42 + 1)) * (quality.view < 60 ? .62 : .8);

  // ---- cut stone and living rock: triplanar, no uv. Openness, tint and age come from the mesh
  const stone = (kind, moss) => { const cliff = kind === 'cliff', m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }); m.name = 'place-' + kind;
    m.onBeforeCompile = s => { Object.assign(s.uniforms, { tRc: { value: T.rock[0] }, tRn: { value: T.rock[1] }, tMc: { value: T.moss[0] }, tMn: { value: T.moss[1] }, uFall: { value: new THREE.Vector4(F.x, F.z, Math.sin(F.dir + Math.PI), Math.cos(F.dir + Math.PI)) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aTint; varying vec3 vGW; varying vec3 vGN; varying vec4 vTi;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vGW=(modelMatrix*vec4(position,1.)).xyz; vGN=mat3(modelMatrix)*normal; vTi=vec4(aTint.rgb*aTint.rgb,aTint.a);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vGW; varying vec3 vGN; varying vec4 vTi; uniform sampler2D tRc,tRn,tMc,tMn; uniform vec4 uFall; ${SURF} vec3 gNorm; float gRough,gAO;
        vec3 tri(vec3 p,vec3 a,vec3 N,out vec3 nn,out float h){ vec4 nx=texture2D(tRn,p.zy),ny=texture2D(tRn,p.xz),nz=texture2D(tRn,p.xy); vec3 tx=nxy(nx),ty=nxy(ny),tz=nxy(nz); nn=vec3(0.,tx.z,tx.x)*a.x+ty*a.y+vec3(tz.x,tz.z,0.)*a.z; h=nx.b*a.x+ny.b*a.y+nz.b*a.z; return texture2D(tRc,p.zy).rgb*a.x+texture2D(tRc,p.xz).rgb*a.y+texture2D(tRc,p.xy).rgb*a.z; }`)
        .replace('#include <map_fragment>', `{ vec3 N=normalize(vGN), a=abs(N); a=max(a-.2,0.); a*=a; a/=a.x+a.y+a.z; vec3 g=vGW, n1,n2; float h1,h2; vec4 ti=clamp(vTi,0.,1.);
          vec3 col=tri(g/${cliff ? '2.7' : '1.25'}+3.1,a,N,n1,h1), c2=tri(g/${cliff ? '.62' : '.41'},a,N,n2,h2); float l2=dot(c2,vec3(.33)), lum=dot(col,vec3(.33)); col=mix(vec3(lum),col,${cliff ? '.75' : '.55'})*clamp(l2/.16,.45,1.9)*ti.rgb*${cliff ? '1.15' : 'vec3(2.5,2.42,2.15)'}; vec3 nn=n1*${cliff ? '1.15' : '.75'}+n2*.7; float h=h1*.55+h2*.45;
          float side=a.x>a.z?g.z:g.x, big=gn(g.xz*.23+g.y*.31), n=gn(g.xz*2.3+g.y*1.7)*.6+gn(g.xz*7.+g.y*5.3)*.4, crev=1.-ti.a, wall=1.-smoothstep(.35,.75,abs(N.y));
          float run=gn(vec2(side*2.6,g.y*.22+big*2.))*.6+gn(vec2(side*8.,g.y*.6))*.4; ${cliff ? `vec2 q=vGW.xz-uFall.xy; float dd=length(q), off=1.-dot(q/max(dd,.1),uFall.zw); float wet=(1.-smoothstep(.015,.16+.10*n,off))*step(6.,dd); wet=max(wet,smoothstep(.55,.0,vGW.y+(n-.5)*.4)); wet=max(wet,wall*smoothstep(.62,.80,run)*.8); wet=max(wet,.35*(1.-smoothstep(.1,.6,off)));` : 'float wet=0.;'}
          col*=mix(vec3(1.),vec3(.26,.27,.24),smoothstep(.50,.80,run*.75+crev*.5+(big-.5)*.4)*wall*${cliff ? '.75' : '.50'}); col=mix(col,vec3(.040,.034,.022)*(.6+n),smoothstep(${cliff ? '.45,.95' : '.58,1.'},crev+(n-.5)*.35)*.8);   /* rain has drawn black stripes down every wall; soil has filled every joint */
          col=mix(col,col*vec3(.62,.88,.42)+vec3(.0,.006,.0),smoothstep(.42,.75,big*.55+n*.35+crev*.3)*.75);
          ${cliff ? '' : 'float li=smoothstep(.70,.80,gn(g.xz*3.1+g.y*2.7+40.)*.65+n*.42)*smoothstep(.35,.7,ti.a); col=mix(col,vec3(.36,.37,.30)*(.7+.6*h),li*.55);'}
          float m=smoothstep(.52,.80,N.y*.50+n*.50+crev*${cliff ? '.34' : '.62'}+(.5-h)*.30+(big-.5)*.55+${cliff ? 'wet*.10' : '.0'})*${moss.toFixed(2)}*smoothstep(-.55,.1,N.y)${cliff ? '*(1.-.65*wet)' : ''}; vec2 mu=(a.y>.42?g.xz:a.x>a.z?g.zy:g.xy)/.85; vec3 mo=texture2D(tMc,mu).rgb; mo=mix(vec3(dot(mo,vec3(.3,.6,.1))),mo,.75)*mix(vec3(.40,.38,.34),vec3(.88,.80,.62),n); vec4 mn=texture2D(tMn,mu); m=smoothstep(.3,.62,m+(mn.b-.5)*.5*step(.02,m));
          col=mix(col,mo,m); vec3 mt=nxy(mn); nn=mix(nn,a.y>.42?mt:vec3(0.),m); float w2=max(wet,jgP[5].y*.38); col*=mix(1.,${cliff ? '.42' : '.55'},w2*(1.-m*.6)); gRough=mix(.86,.92,m); gRough=mix(gRough,.24,wet*(1.-.7*m)); gRough-=jgP[5].y*.12*(1.-m);
          gAO=(.45+.55*smoothstep(0.,.5,mix(h,mn.b,m)))*${cliff ? '(.14+.86*pow(ti.a,1.3))' : '(.24+.76*ti.a)'}; gNorm=normalize(N+(nn-N*dot(nn,N))*.95); diffuseColor.rgb=min(col,vec3(.60)); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gNorm,0.)).xyz);')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=gAO; reflectedLight.indirectSpecular*=gAO*gAO; reflectedLight.directDiffuse*=mix(.55,1.,gAO);');
      if (cliff) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `gl_FragColor.rgb=jgFog(gl_FragColor.rgb,vJgV*${HOLD.toFixed(3)});`); };
    m.customProgramCacheKey = () => 'jungle-place-' + (cliff ? 'cliff' : 'stone') + moss; return m; };
  const mats = {}, get = (k, moss) => mats[k] ||= stone(k, moss); special.tstone = () => get('tstone', 1); special.tdark = () => get('tstone', 1); special.cliff = () => get('cliff', 1);

  // ---- frames of reference, solids
  const list = [], place = (id, file, x, y, z, yaw, o = {}) => { const g = new THREE.Group(); g.name = 'place-' + id; g.position.set(x, y, z); g.rotation.y = yaw; g.userData.place = true; g.visible = false; g.updateMatrixWorld(true); group.add(g); const s = Math.sin(yaw), c = Math.cos(yaw), q = { id, file, g, cx: x, cz: z, span: 0, hold: 1, plants: [], at: (a, b) => [x + a * c + b * s, z - a * s + b * c], ...o }; list.push(q); return q; };
  const solid = (q, a, b, r, h = 1) => { const [x, z] = q.at(a, b); solids.push({ x, z, r, h }); };
  const R = rng(layout.seed + 77), grow = (q, name, a, y, b, s, yaw = R() * TAU) => { const [x, z] = q.at(a, b); q.plants.push([name, { x, y, z, s, yaw, sx: 0, sz: 0, sy: 1, hue: .35 + R() * .3, seed: R(), lit: .35 + R() * .3 }]); };

  const pad = P.steps.pad, sy = H(pad.x, pad.z), steps = place('steps', 'steps', pad.x, sy, pad.z, 0, { span: 9 });
  { for (const s of [-1, 1]) { for (let z = -11.45; z <= -9.2; z += .42) solid(steps, s * 2.02, z, .26); solid(steps, s * 1.02, 1.9, .36, 2); for (let x = 1.6; x < 3.3; x += .5) solid(steps, s * x, 1.94, .28); for (let z = 2.3; z < 3.9; z += .5) solid(steps, s * 3.27, z, .27); } for (let x = -3.1; x < 3; x += .5) solid(steps, x, 3.83, .26);
    for (const [x, z] of [[-3.1, -2.7], [3.1, -2.7], [-3.1, -.2], [3.1, -.2]]) solid(steps, x, z, .42, 2); solid(steps, 5.9, -7.75, .8, 3);
    for (const [x, z, r] of [[5.1, -11.4, .62], [6.4, -10.6, .45], [-5.2, -10.9, .52], [-10.6, -7.2, .66], [-10.2, 2.2, .56], [10.7, -3.4, .62], [11.2, 4.5, .52], [-3.9, -12.6, .4], [9.9, -10.2, .5], [-11.6, -10.4, .42], [-7.4, -12.1, .5], [-8.8, -10.8, .62], [3.7, -10.4, .32]]) solid(steps, x, z, r);
    // ferns have rooted in the joints: at the foot of each wall, on the ledges, in the ruin
    for (const [h, a, b] of [[0, 9.05, 9.8], [1.5, 6.65, 7.0], [3, 4.25, 4.6]]) for (let k = 0; k < (h ? 16 : 26); k++) { const t = (R() * 2 - 1) * a, d = a + R() * (b - a), side = R() * 4 | 0, [x, z] = [[t, -d], [d, t], [t, d], [-d, t]][side]; if (side === 0 && Math.abs(t) < 2.7) continue; const [wx, wz] = steps.at(x, z); if (!h && layout.trailDist(wx, wz) < 1.3) continue; grow(steps, ['fern0', 'fern2', 'fern0', 'grass0', 'bromel0', 'creeper0'][R() * 6 | 0], x, sy + h - (h ? .03 : .05), z, h ? .28 + R() * .30 : .5 + R() * .5); }
    for (const [x, y, z, s, n] of [[2.7, 6.0, 1.95, .45, 'fern2'], [-2.2, 6.5, 1.95, .5, 'bromel0'], [.75, 7.27, 1.9, .42, 'fern0'], [-3.1, 7.55, -2.7, .42, 'fern2'], [3.1, 6.9, -.2, .5, 'bromel0'], [-1.2, 5.95, 3.8, .5, 'fern0'], [5.6, 3.6, -7.5, .6, 'bromel0'], [6.3, 5.6, -7.9, .5, 'epifern'], [5.5, 6.2, -8.1, .6, 'epi0'], [-8.8, .9, -10.6, .5, 'fern2']]) grow(steps, n, x, sy + y, z, s); }

  const falls = place('falls', 'falls', F.x, 0, F.z, 0, { span: 14, hold: HOLD, far: 1.55 });
  for (const [x, z, r] of [[5.43, -9.96, 1.09], [3.58, -10.32, .76], [.8, -11.1, 1.18], [-9.89, 5.31, 1.29], [-9.03, 6.43, 1.13], [-7.85, 7.77, 1.28], [-5.62, 9.19, 1.31], [-3.53, 10.4, 1.2]]) solid(falls, x, z, r * .72);
  { const wall = F.dir + Math.PI; for (let k = 0; k < 64; k++) { const a = (R() * 2 - 1) * 1.9; if (Math.abs(a) < .24) continue; const top = R() < .45, d = top ? 13.6 + R() * 2.4 : 10.7 + R() * .7, x = Math.sin(wall + a) * d, z = Math.cos(wall + a) * d, y = H(F.x + x, F.z + z); if (y < .15) continue; grow(falls, ['fern0', 'fern1', 'heliconia1', 'fern2', 'alocasia1', 'philo0'][R() * 6 | 0], x, y - .05, z, .8 + R() * .8); }
    for (let k = 0; k < 30; k++) { const s = R() < .5 ? -1 : 1, a = s * (.26 + R() * 1.3), d = 12.75, y = 3 + R() * 8.5; let q = 11; while (q < 14 && H(F.x + Math.sin(wall + a) * q, F.z + Math.cos(wall + a) * q) < y) q += .1; if (q > 13.6) continue; grow(falls, ['epifern', 'epi0', 'fern2', 'fern0', 'climb0'][R() * 5 | 0], Math.sin(wall + a) * (q - .75), y, Math.cos(wall + a) * (q - .75), .55 + R() * .7, wall + a + Math.PI); } }

  const td = layout.decks.find(d => d.id === 'trunk'), trunk = place('trunk', 'trunk', td.x, 0, td.z, td.rot, { span: 17, line: td });
  for (let a = -1.3; a <= 1.4; a += .45) solid(trunk, a, 19.6, .42, 2); solid(trunk, 0, 18.75, .45);
  { const top = z => td.y0 + (td.y1 - td.y0) * (z + td.hz) / (2 * td.hz); for (let k = 0; k < 20; k++) { const s = R() < .5 ? -1 : 1, z = (R() * 2 - 1) * 16; grow(trunk, ['fern2', 'bromel0', 'fern0', 'epi0', 'epifern', 'creeper0'][R() * 6 | 0], s * (.70 + R() * .10), top(z) - .16 - R() * .18, z, .32 + R() * .34, td.rot + s * Math.PI / 2); } for (const [a, y, z, s] of [[.5, .8, 19.9, .8], [-.7, .9, 20, .6], [.1, 1.9, 19.7, .5]]) grow(trunk, 'fern0', a, y + .3, z, s); }

  const hd = layout.decks.filter(d => d.id === 'hut'), hs = Math.sin(hd[0].rot), hc = Math.cos(hd[0].rot), hut = place('hut', 'hut', hd[0].x - hs * 3, 0, hd[0].z - hc * 3, hd[0].rot, { span: 10, line: { hz: 9, mid: 10 } });
  { for (let z = 9.35; z < 13.9; z += .36) solid(hut, -2.52, z, .13); for (const s of [-1, 1]) for (let x = .98; x < 2.6; x += .33) solid(hut, s * x, 9.12, .12); solid(hut, 2.5, 13.8, .14); solid(hut, 2.5, 11.5, .12); solid(hut, -2.1, 9.75, .2); solid(hut, 1.95, 13.1, .3); solid(hut, -1.98, 13.35, .36); }

  const op = P.old, od = P.old.pad || op, oy = Math.atan2(od.x - op.x, od.z - op.z), old = place('old', 'old', op.x, 0, op.z, oy, { span: 2 });

  const tp = P.tail.pad, ty = H(tp.x, tp.z), tyaw = Math.atan2(P.tail.x - tp.x, P.tail.z - tp.z), tail = place('tail', 'old', tp.x, ty, tp.z, tyaw, { span: 5 });

  // ---- what each one is made of, once its file is here
  const lods = (q, name, moss) => [0, 1].forEach(l => { const o = make(name + l, moss); o.userData.lod = l; q.g.add(o); (q.lod ||= [])[l] = o; });
  const extra = (q, name, a, y, b, yaw, o = {}) => { const m = put(name, a, b, yaw, { ...o, y, abs: true, parent: q.g }); return m; };
  const build = {
    steps: q => lods(q, 'steps', 1), falls: q => { lods(q, 'falls', 1); water(q); }, trunk: q => lods(q, 'trunk', 1),
    hut: q => { lods(q, 'hut', .32); extra(q, 'lantern', .60, 3.36, 9.46, .4, { moss: .1 }); extra(q, 'crateopen', -1.98, 1.75, 13.35, .3, { moss: .15 }); extra(q, 'pot', -1.35, 1.75, 9.7, 1, { moss: .1 }); extra(q, 'sack', 1.55, 1.75, 10.1, .6, { moss: .05 }); extra(q, 'crate', -1.9, 1.75, 12.45, -.1, { moss: .15, s: .8 }); },
    old: q => { const g = (n, a, b, y, yaw) => { const [x, z] = q.at(a, b); return extra(q, n, a, H(x, z) + y, b, yaw, { moss: .35 }); }; g('tally', 1.5, .9, 0, 2.6); g('bowl', 1.15, 1.75, .06, .5); },
    tail: q => { const s = { moss: .85, soil: +(ty - .10).toFixed(2) }, G = (n, a, b, y, yaw, o = {}) => { const [x, z] = q.at(a, b); return extra(q, n, a, H(x, z) - ty + y, b, yaw, { moss: .5, ...o }); };
G('snapped', 1.62, .78, 0, .75, { moss: 1 }); G('tail', 2.72, 1.17, 3.62, 1.2, { ...s, tilt: -.86, roll: .12 }); G('shard', 2.0, 2.3, .02, 1.1, { ...s, s: 1.05 }); G('shard', -.6, 1.5, .03, 3.9, { ...s, s: .8, tilt: .1 });
      G('seat', 1.35, 3.1, .28, 2.4, { tilt: -1.35, moss: .9 }); G('suitcase', -1.1, 3.0, -.03, .5, { moss: .9 }); G('suitcase', 2.6, 2.1, .28, 2.2, { roll: 1.25, moss: .8 }); G('caseopen', .35, 4.0, -.02, 2.9, { moss: .7 }); G('notebook', -1.1, 3.0, .185, .2, { moss: .0 }); G('crate', -2.6, .5, -.06, .7, { roll: .14, moss: .7 }); G('crateopen', -2.5, 2.4, -.05, 1.9, { roll: -.12, moss: .8 }); G('wingbit', 3.6, -.6, .12, 1.9, { ...s, tilt: .12, s: .62 }); }
  };
  { for (const [a, b, r] of [[1.62, .78, .42], [-1.2, -.35, .45], [-.6, -.1, .5], [.1, .15, .5], [.8, .45, .4], [1.35, 3.1, .3], [-1.1, 3, .3], [2.6, 2.1, .25], [.35, 4.05, .36], [-2.6, .5, .48], [-2.5, 2.4, .4]]) solid(tail, a, b, r, 2); }

  // ---- falling water. One material for every strand: brightness runs down the sheet as fast as the water would
  let fx = null; const fogged = `vec3 rd=vW-cameraPosition; col=jgFog(col,(viewMatrix*vec4(rd*${HOLD.toFixed(3)},0.)).xyz);`;
  const VN = 'float vh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(vh(i),vh(i+vec2(1,0)),f.x),mix(vh(i+vec2(0,1)),vh(i+1.),f.x),f.y); }';
  const shader = (vs, fs, o = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, uniforms: { ...jgUniforms() }, vertexShader: JG_PARS.replace(/float jgOptical[\s\S]*#endif\n$/, '#endif\n') + VN + vs, fragmentShader: JG_PARS + VN + fs, ...o });
  function water(q) {
    fx = new THREE.Group(); q.g.add(fx); const wall = F.dir + Math.PI, D = { x: Math.sin(wall), z: Math.cos(wall) }, S = { x: D.z, z: -D.x }, lipY = H(F.x + D.x * 13.1, F.z + D.z * 13.1) + .10, pos = [], uv = [], k4 = [], ix = [];
    // a sheet is a grid whose rows follow a path d(h), h metres below the lip; uv.y is seconds of falling
    const sheet = (id, nu, nv, path, width, wander = .10) => { const b = pos.length / 3; for (let j = 0; j <= nv; j++) { const v = j / nv, h = v * v * .35 * lipY + v * .65 * lipY, d = path(h), w = width(h); for (let i = 0; i <= nu; i++) { const t = i / nu * 2 - 1, wob = Math.sin(i * 1.7 + id * 3) * wander * Math.min(1, h * .3) + Math.sin(i * .6 + h * .9 + id) * wander * .8 * Math.min(1, h * .4), sd = t * w, c = d + wob + t * t * .30; pos.push(D.x * c + S.x * sd, lipY - h, D.z * c + S.z * sd); uv.push(t, Math.sqrt(2 * (h + .12) / 9.8)); k4.push(id, h / lipY, w); if (i < nu && j < nv) { const a = b + j * (nu + 1) + i; ix.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } } } };
    const free = v0 => h => 13.05 - v0 * Math.sqrt(2 * Math.max(0, h) / 9.8), hug = h => { let d = 13.0 - Math.min(1, h / 1.2) * .55 - h * .055; for (const [y, o] of [[8.3, .55], [4.6, 1.05]]) { const e = lipY - h - y; if (e < .6) d -= o * Math.max(0, Math.min(1, (.6 - e) / .7)) * (e > -.3 ? 1 : 1); } return d; };
    sheet(0, 30, 34, hug, h => 1.25 + h * .115 + (h > lipY - 8.3 ? .35 : 0) + (h > lipY - 4.6 ? .5 : 0), .16); sheet(1, 26, 34, free(1.95), h => 1.12 + h * .060); sheet(2, 22, 30, free(2.35), h => .95 + h * .075, .16);
    { const b = pos.length / 3, n = 26; for (let j = 0; j <= n; j++) { const d = 13.1 + j * .72, c = Math.sin(j * .45) * .5 * Math.min(1, j / 6), w = 1.35 - .25 * Math.min(1, j / 8) + .2 * Math.sin(j * 1.3), hx = F.x + D.x * d + S.x * c, hz = F.z + D.z * d + S.z * c, y = Math.max(H(hx, hz), H(hx + S.x * .8, hz + S.z * .8), H(hx - S.x * .8, hz - S.z * .8)) + .03; for (let i = 0; i <= 6; i++) { const t = i / 3 - 1, s = c + t * w; pos.push(D.x * d + S.x * s, y - Math.abs(t) * .10, D.z * d + S.z * s); uv.push(t, -(d - 13.1) * .45); k4.push(9, 0, w); if (i < 6 && j < n) { const a = b + j * 7 + i; ix.push(a, a + 1, a + 7, a + 1, a + 8, a + 7); } } } }
    { const b = pos.length / 3, nv = 12, nu = 26; for (let j = 0; j <= nv; j++) { const v = j / nv, d = 11.75 - v * 2.35; for (let i = 0; i <= nu; i++) { const t = i / nu * 2 - 1, w = 2.0 + v * .9, x = D.x * d + S.x * t * w, z = D.z * d + S.z * t * w, y = Math.max(-.02, H(F.x + x, F.z + z)) + (.16 + .16 * Math.sin(i * 1.9 + j * .8) * Math.sin(j * 1.7 + i * .5)) * (1 - v * v) + .02; pos.push(x, y, z); uv.push(t, 1.62 + v * .5); k4.push(6, .97, w); if (i < nu && j < nv) { const a = b + j * (nu + 1) + i; ix.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); } } } }   // and on over the stones into the pool
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k4, 3)); g.setIndex(ix); g.computeVertexNormals();
    const sheets = new THREE.Mesh(g, shader(`attribute vec3 aK; varying vec2 vU; varying vec3 vK; varying vec3 vW; varying vec3 vN; void main(){ vU=uv; vK=aK; vec4 w=modelMatrix*vec4(position,1.); float a=smoothstep(.02,.4,aK.y)*step(aK.x,8.); w.xyz+=normal*a*.16*sin(jgP[5].x*2.1+uv.x*5.+uv.y*4.+aK.x*2.); vW=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`,
      `varying vec2 vU; varying vec3 vK; varying vec3 vW; varying vec3 vN; void main(){ float t=jgP[5].x, id=vK.x, x=vU.x*vK.z, s=vU.y, stream=step(8.,id), y=vK.y;
        /* s is seconds of fall, so a pattern in (s - t) drops at the speed of falling water and is drawn out as it goes */
        float ph=(s-t)*1.0, bend=(vn(vec2(x*1.3+id*7.,ph*1.7))-.5)*.5*(.2+y); x+=bend*.6;
        float a=vn(vec2(x*5.5+id*13.,ph*4.2)), b=vn(vec2(x*14.+id*5.,ph*7.5+a)), c=vn(vec2(x*36.,ph*13.)), e=vn(vec2(x*2.1+id*3.,ph*2.1)), f=vn(vec2(x*75.,ph*24.));
        float d=a*.34+b*.27+c*.17+e*.24+f*.08; float gap=mix(.14,.44,smoothstep(.05,.9,y))+(id>2.5&&id<5.?.10:0.)+(id>.5&&id<2.5?.07:0.);
        float edge=1.-smoothstep(.55,1.,abs(vU.x)+(a-.5)*.45+(c-.5)*.25); float al=smoothstep(gap,gap+.30,d)*edge; float froth=smoothstep(.03,.35,y+(a-.5)*.25); al*=mix(.80,.97,froth); al=mix(al,min(1.,al+.35*froth),smoothstep(.75,1.,y));
        float rel=clamp((b-.35)*.8+(c-.4)*.8+(a-.4)*.6+.5,0.,1.); vec3 V=normalize(cameraPosition-vW), N=normalize(vN); N*=sign(dot(N,V)); float sun=jgDapple(vW), wrap=clamp(dot(N,jgP[0].xyz)*.55+.5,0.,1.);
        vec3 amb=jgP[1].rgb*(1.9+1.5*jgOpenAt(vW)), key=jgP[7].rgb*sun*1.55*wrap; vec3 white=vec3(.80,.86,.86)*(amb*(.55+.6*rel)+key*(.40+.75*rel)); vec3 green=vec3(.10,.13,.10)*(amb+key*.8)+jgMistColor(reflect(-V,N),.8)*.18;
        vec3 col=mix(green,white,max(froth,smoothstep(.62,.9,d))*(.45+.55*smoothstep(gap,gap+.35,d)));
        if(stream>.5){ float w=vn(vec2(x*3.,s*3.+t*2.6))*.6+vn(vec2(x*9.,s*8.+t*5.))*.4; col=mix(green*1.1,white*.9,smoothstep(.55,.85,w)); al=(1.-smoothstep(.55,1.,abs(vU.x)+(w-.5)*.4))*.88; }
        ${fogged} gl_FragColor=vec4(col,clamp(al,0.,1.)); }`)); sheets.renderOrder = 930; sheets.frustumCulled = false; fx.add(sheets);
    const quad = () => { const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); return q; };
    // spray that hangs and drifts out over the pool
    const nM = big ? 34 : 18, mg = quad(), ma = new Float32Array(nM * 4); for (let i = 0; i < nM * 4; i++) ma[i] = R(); mg.setAttribute('aR', new THREE.InstancedBufferAttribute(ma, 4)); mg.instanceCount = nM; const foot = `vec3(${(F.x + D.x * 9.9).toFixed(2)},0.,${(F.z + D.z * 9.9).toFixed(2)})`, away = `vec3(${(-D.x).toFixed(3)},0.,${(-D.z).toFixed(3)})`, across = `vec3(${S.x.toFixed(3)},0.,${S.z.toFixed(3)})`;
    const mist = new THREE.Mesh(mg, shader(`attribute vec4 aR; varying vec3 vS; varying float vA; varying vec3 vW; void main(){ float t=jgP[5].x*(.045+.05*aR.w)+aR.x*7.; float k=fract(t), id=floor(t); float far=step(.45,aR.z); vec3 p=${foot}+${across}*(aR.y*2.-1.)*(2.2+3.*k)+${away}*(k*(1.5+8.*far)-.6)+vec3(0.,.35+k*(1.2+4.6*aR.w*(1.-.6*far)),0.); float sz=(.8+2.3*k)*(.8+.7*aR.w); vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); p+=(r*position.x*1.25+u*position.y)*sz; vS=vec3(position.xy,aR.x*37.+id); vA=smoothstep(0.,.16,k)*(1.-smoothstep(.45,1.,k))*mix(.42,.20,far); vW=p; vA*=smoothstep(1.5,5.,length(p-cameraPosition)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      `varying vec3 vS; varying float vA; varying vec3 vW; void main(){ float r=length(vS.xy); float n=vn(vS.xy*1.6+vS.z+jgP[5].x*.12)*.6+vn(vS.xy*4.1-vS.z-jgP[5].x*.2)*.4; float a=(1.-smoothstep(.15,1.,r+(n-.5)*.7))*(.35+.9*n)*vA*smoothstep(-.15,.5,vW.y); if(a<.003) discard; vec3 rv=normalize(vW-cameraPosition); vec3 col=jgP[1].rgb*4.2*(.6+.5*jgOpenAt(vW))+jgP[7].rgb*jgDapple(vW)*(.42+jgHG(dot(rv,jgP[0].xyz),.5)*1.6); ${fogged} gl_FragColor=vec4(col,a); }`)); mist.renderOrder = 952; mist.frustumCulled = false; fx.add(mist);
    // drops: some come down beside the sheet, some leap out of the pool
    const nD = big ? 420 : 190, dg = quad(), da = new Float32Array(nD * 4); for (let i = 0; i < nD * 4; i++) da[i] = R(); dg.setAttribute('aR', new THREE.InstancedBufferAttribute(da, 4)); dg.instanceCount = nD;
    const drops = new THREE.Mesh(dg, shader(`attribute vec4 aR; varying vec2 vS; varying float vA; varying vec3 vW; void main(){ float up=step(.42,aR.x), T=mix(1.55,.95,up), k=fract(jgP[5].x/T*(.92+.16*aR.y)+aR.z*7.)*T; float s=(aR.y*2.-1.); vec3 v,p; if(up<.5){ v=${away}*(1.2+1.9*aR.w)+${across}*s*.9; p=${foot}-${away}*3.05+${across}*s*1.5+vec3(0.,${lipY.toFixed(2)},0.)+v*k-vec3(0.,4.9*k*k,0.); v.y=-9.8*k; } else { v=${away}*(aR.w*3.4-.8)+${across}*s*2.6+vec3(0.,2.2+2.6*fract(aR.z*13.),0.); p=${foot}+${across}*s*1.7+v*k-vec3(0.,4.9*k*k,0.); v.y-=9.8*k; } vec3 dir=normalize(v+1e-3), side=normalize(cross(dir,cameraPosition-p)); float d=length(cameraPosition-p); p+=side*position.x*(.010+d*.0006)*(.6+aR.w)+dir*position.y*(.03+length(v)*.013); vS=position.xy; vA=step(0.,p.y)*smoothstep(.6,2.,d); vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      `varying vec2 vS; varying float vA; varying vec3 vW; void main(){ float a=(1.-vS.x*vS.x)*(1.-vS.y*vS.y)*vA*.62; vec3 col=vec3(.8,.86,.86)*(jgP[1].rgb*3.2+jgP[7].rgb*jgDapple(vW)*1.1); ${fogged} gl_FragColor=vec4(col,a); }`)); drops.renderOrder = 953; drops.frustumCulled = false; fx.add(drops); for (const o of [mist, drops]) o.userData.noMirror = true;
  }

  // ---- fetching: one at a time, the closest first, never while the page is still booting
  let busy = false, began = 0, leaf = null; const wantL = quality.name === 'high' || quality.name === 'ultra' ? 0 : 1;
  async function fetchOne(q) { busy = true; q.asked = true; try {
    if (q.file) addLib(await ctx.glb(`props/${q.file}.glb`)); build[q.id](q);
    if (q.plants.length && ctx.flora) { const names = [...new Set(q.plants.map(p => p[0]))], sub = { json: async p => { const j = await ctx.json(p); return Object.fromEntries(names.map(n => [n, j[n]])); }, buffer: ctx.buffer }, lib = await loadLib(sub, 'plants'); leaf ||= leafMaterial(ctx, { map: await ctx.tex('flora/leaf-c.webp', { srgb: true }), normal: await ctx.tex('flora/leaf-n.jpg'), key: 'p' }); q.green = new THREE.Group(); group.add(q.green);
      for (const n of names) { const mine = q.plants.filter(p => p[0] === n), b = new Batch(lib[n][Math.min(wantL, lib[n].length - 1)], leaf, { cap: mine.length }); mine.forEach(p => b.push(p[1], 1)); b.flush(); b.mesh.castShadow = false; q.green.add(b.mesh); } }
    q.g.traverse(o => { if (!o.userData.lod && o !== q.g) { o.updateMatrix(); } }); q.ready = true; try { q.g.visible = true; await ctx.renderer.compileAsync?.(q.g, ctx.camera, ctx.scene); } catch {} q.warm = true; } catch (e) { console.warn('place', q.id, e); q.failed = true; } busy = false; }
  const cam = new THREE.Vector3(); let clock = 0;
  function dist(q) { const x = cam.x, z = cam.z; if (q.line) { const s = Math.sin(q.g.rotation.y), c = Math.cos(q.g.rotation.y), dx = x - q.cx, dz = z - q.cz, v = dx * s + dz * c - (q.line.mid || 0), a = dx * c - dz * s; return Math.hypot(a, Math.max(0, Math.abs(v) - q.line.hz)); } return Math.max(0, Math.hypot(x - q.cx, z - q.cz) - q.span); }
  function update(dt) {
    cam.copy(ctx.camera.position); clock += dt; if (!busy && ++began > 20) { const next = list.filter(q => !q.asked).sort((a, b) => dist(a) - dist(b))[0]; if (next && (clock > 2 || dist(next) < 90)) fetchOne(next); }
    for (const q of list) { if (!q.ready) continue; const d = dist(q), on = q.warm && d < quality.view * (q.far || 1.12) + 2; q.g.visible = on; if (q.green) q.green.visible = on; if (!on || !q.lod) continue; const l0 = d < near * (q.lod[0].visible ? 1.12 : 1); q.lod[0].visible = l0; q.lod[1].visible = !l0; }
  }
  return { update, list, get ready() { return list.every(q => q.warm); } };
}
