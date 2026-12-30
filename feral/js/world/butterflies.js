import * as THREE from 'three';
import { rng } from '../genome.js';
import { heightAt } from './terrain.js';
import { COMMON, OUT, unlit } from './glsl.js';

// Up to nine. Each flies in from beyond the rim, tours the flowers, rests with slow wings, and leaves over the trees when dismissed.
const wing = (pts, back) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map(p => new THREE.Vector2(...p))); const g = new THREE.ShapeGeometry(s, 7).toNonIndexed(), p = g.attributes.position, k = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) k.set([1, back, 0], i * 3); g.setAttribute('aW', new THREE.BufferAttribute(k, 3)); return g; };
export function createButterflies(U, scene, perches) {
  const v = [], w = [], fore = wing([[0, .08], [.35, .5], [.86, .86], [1.02, .62], [.8, .18], [.3, -.04], [0, 0]], 0), hind = wing([[0, .02], [.4, .08], [.74, -.18], [.66, -.6], [.36, -.74], [.1, -.4], [0, -.06]], 1);
  for (const side of [-1, 1]) for (const g of [fore, hind]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { v.push(p.getX(i), 0, -p.getY(i)); w.push(side, g.attributes.aW.getY(i), 0); } }
  const body = new THREE.SphereGeometry(1, 7, 6).toNonIndexed(), bp = body.attributes.position; for (let i = 0; i < bp.count; i++) { v.push(bp.getX(i) * .075, bp.getY(i) * .075, bp.getZ(i) * .42 - .02); w.push(0, 0, 0); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 3));
  const A = new THREE.InstancedBufferAttribute(new Float32Array(36), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(36), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(27), 3);
  g.setAttribute('aPos', A); g.setAttribute('aDir', B); g.setAttribute('aCol', C); g.instanceCount = 0;
  const m = new THREE.Mesh(g, unlit(U, { side: THREE.DoubleSide,
    vertexShader: /* glsl */`
    #include <common>
    attribute vec3 aW, aCol; attribute vec4 aPos, aDir; ${COMMON} varying vec3 vC, vL; varying vec2 vQ; varying vec3 vW; varying vec4 vHaze;
    void main() { float side = aW.x, a = aPos.w + aW.y * -.25; vec3 q = position; vec3 l = q; vec3 n = vec3(0., 1., 0.);
      if (side != 0.) { l = vec3(q.x * cos(a) * side, q.x * sin(a) + .03, q.z); n = vec3(-sin(a) * side, cos(a), 0.); }
      vec3 F = normalize(vec3(aDir.x, aDir.y, aDir.z)), R = normalize(cross(vec3(0., 1., 0.), F)), Up = cross(F, R); vec3 o = (R * l.x + Up * l.y - F * l.z) * aDir.w; vec3 p = aPos.xyz + o; vec3 N = R * n.x + Up * n.y;
      vC = aCol; vQ = q.xz; vW = aW; vL = uAmb * 1.1 + uSunCol * (.35 + .65 * abs(dot(N, uSunDir))) + uNight * .28; vHaze = hazeAt(p); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: /* glsl */`
    #include <common>
    ${COMMON} varying vec3 vC, vL; varying vec2 vQ; varying vec3 vW; varying vec4 vHaze;
    void main() { vec3 ink = vec3(.045, .03, .07), c = ink;
      if (abs(vW.x) > .5) { float r = length(vQ); float edge = vW.y < .5 ? smoothstep(.74, .8, r + .1 * vQ.x) : smoothstep(.6, .65, r); vec2 s = vW.y < .5 ? vec2(.79, -.62) : vec2(.52, .45); c = mix(mix(vC, vec3(1., .96, .85), smoothstep(.45, .05, r) * .5), ink, edge); c = mix(c, vec3(1.), smoothstep(.085, .06, length(vQ - s))); }
      gl_FragColor = vec4(mix(c * vL, vHaze.rgb, vHaze.a * .7), 1.); ${OUT} }` }));
  m.frustumCulled = false; scene.add(m);

  const r = rng(77), hues = ['#ff8a1f', '#38b6ff', '#fff04a', '#ff5fa2', '#7d6bff', '#ffffff', '#ff5a3c', '#27d3a2', '#ffc21f'], c = new THREE.Color();
  const all = hues.map((h, i) => { c.set(h); C.setXYZ(i, c.r, c.g, c.b); return { on: false, live: false, p: new THREE.Vector3(), v: new THREE.Vector3(), goal: new THREE.Vector3(), rest: 0, sit: false, flap: r() * 6, f: new THREE.Vector3(0, 0, 1), s: .3 + r() * .08, seed: r() * 50, clock: 0 }; });
  const pick = b => { if (r() < .62 && perches.length) { const k = (r() * perches.length / 3 | 0) * 3; b.goal.set(perches[k], perches[k + 1] + .06, perches[k + 2]); b.land = true; } else { const x = (r() * 2 - 1) * 8, z = (r() * 2 - 1) * 6 - 1; b.goal.set(x, heightAt(x, z) + 1.1 + r() * 1.7, z); b.land = false; } b.clock = 5 + r() * 5; };
  const exit = b => { const a = Math.atan2(b.p.z - 2, b.p.x || .1); b.goal.set(Math.cos(a) * 24, 7 + r() * 3, Math.sin(a) * 24 - 6); b.land = b.sit = false; };
  return { m,
    update(dt, t, count, wind, night, bloom, field, reduced) {
      let on = 0; for (const b of all) if (b.on) on++;
      for (let i = 0; i < 9 && on < count; i++) { const b = all[i]; if (b.on) continue; b.on = true; on++; if (!b.live) { b.live = true; const s = r() < .5 ? -1 : 1; b.p.set(s * (13 + r() * 3), 3 + r() * 2, -5 + r() * 9); b.v.set(-s * 2, 0, 0); } b.sit = false; pick(b); b.wait = r() * .6; }
      for (let i = 8; i >= 0 && on > count; i--) { const b = all[i]; if (b.on) { b.on = false; on--; exit(b); } }
      g.instanceCount = 0; let any = false;
      for (let i = 0; i < 9; i++) { const b = all[i];
        if (!b.live) { B.setW(i, 0); A.setXYZW(i, 0, -50, 0, 0); continue; } any = true;
        const dx = b.goal.x - b.p.x, dy = b.goal.y - b.p.y, dz = b.goal.z - b.p.z, d = Math.hypot(dx, dy, dz); b.clock -= dt; let angle;
        if (b.sit) { b.rest -= dt * (1 + wind * 1.5); b.p.lerp(b.goal, 1 - Math.exp(-dt * 9)); b.v.set(0, 0, 0); b.flap += dt * 2.1; angle = .62 + .55 * Math.sin(b.flap) + (bloom < .3 ? .2 : 0); b.f.y *= .9; if (b.rest < 0) { b.sit = false; pick(b); b.v.y = 1.6; } }
        else {
          const sp = (b.on ? 2.1 : 3.6) * (reduced ? .5 : 1) * Math.min(1, .3 + d * .5) / (d + .01), e = 1 - Math.exp(-dt * 2.6);
          const wob = Math.min(1, d * .6); // the lurching path that makes it a butterfly and not a drone
          b.v.x += (dx * sp + Math.sin(t * 2.7 + b.seed) * 1.1 * wob + wind * .7 * wob - b.v.x) * e; b.v.y += (dy * sp + Math.sin(t * 5.3 + b.seed * 3) * 1.25 * wob - b.v.y) * e; b.v.z += (dz * sp + Math.cos(t * 2.1 + b.seed * 2) * 1.1 * wob - b.v.z) * e;
          b.p.addScaledVector(b.v, dt); const floor = heightAt(b.p.x, b.p.z) + .5; if (b.p.y < floor) b.p.y += (floor - b.p.y) * Math.min(1, dt * 8);
          b.flap += dt * (reduced ? 12 : 19 + 5 * Math.sin(t * 1.3 + b.seed)); angle = .35 + 1. * Math.sin(b.flap);
          const h = Math.hypot(b.v.x, b.v.z); if (h > .15) { const k = 1 - Math.exp(-dt * 6); b.f.x += (b.v.x / h - b.f.x) * k; b.f.z += (b.v.z / h - b.f.z) * k; b.f.y += (.25 - b.f.y) * k; }
          if (!b.on && d < 1.5) { b.live = false; continue; } if (b.on && b.land && d < .22) { b.sit = true; b.rest = 2.5 + r() * 5 + night * 5; } else if (b.on && ((!b.land && d < .7) || b.clock < 0)) pick(b);
        }
        A.setXYZW(i, b.p.x, b.p.y, b.p.z, angle); B.setXYZW(i, b.f.x, b.f.y, b.f.z, b.s); const alt = b.p.y - heightAt(b.p.x, b.p.z); if (alt < 4) field.blob(b.p.x, b.p.z, .62, .5 * (1 - alt / 4));
      }
      m.visible = any; g.instanceCount = 9; A.needsUpdate = B.needsUpdate = true;
    } };
}
