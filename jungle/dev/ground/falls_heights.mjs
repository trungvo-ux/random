// The ground round the falls, for build_places.py: node jungle/dev/ground/falls_heights.mjs, then python build_places.py falls
import fs from 'fs'; const {createLayout}=await import('../../js/layout.js'); const l=createLayout(),f=l.fall,n=400,a=new Float32Array(n*n); for(let j=0;j<n;j++)for(let i=0;i<n;i++)a[j*n+i]=l.heightAt(f.x-50+i*.25,f.z-50+j*.25); fs.writeFileSync('/tmp/falls.f32',Buffer.from(a.buffer));

