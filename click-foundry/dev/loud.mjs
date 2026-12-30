// How loud everything is: 100 ms K-weighted level in dB, every pair, then the button at three speeds. node dev/loud.mjs
import {MATERIAL_IDS,MOULD_IDS,sane,derive} from '../js/materials.js';import {rehearse} from '../js/physics.js';import {mixdown} from '../js/synth.js';
const R=44100;const kw=x=>{const f=(x,b0,b1,b2,a1,a2)=>{let x1=0,x2=0,y1=0,y2=0;return x.map(v=>{const y=b0*v+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=v;y2=y1;y1=y;return y})};return f(f(x,1.53084,-2.65098,1.16907,-1.66364,.71260),1,-2,1,-1.98917,.98920)};
export const lk=x=>{const y=kw(Float64Array.from(x)),w=Math.round(R*.1);let s=0,m=0;for(let i=0;i<y.length;i++){s+=y[i]**2;if(i>=w)s-=y[i-w]**2;m=Math.max(m,s/w)}return 10*Math.log10(m)};
if (process.argv[1]?.endsWith('loud.mjs')) {
const all=[];for(const mo of MOULD_IDS){const r=MATERIAL_IDS.map(a=>{const d=derive(sane({a,mould:mo}));const v=lk(mixdown(d,rehearse(d,.3).down,R));all.push(v);return a+' '+v.toFixed(1)});console.log(mo,r.join('  '))}
console.log('range',Math.min(...all).toFixed(1),Math.max(...all).toFixed(1));
for(const v of [.1,.3,1.1])console.log(v,MATERIAL_IDS.map(a=>{const d=derive(sane({a}));return a+' '+lk(mixdown(d,rehearse(d,v).down,R)).toFixed(1)}).join('  '))
}
