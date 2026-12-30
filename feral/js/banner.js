// Invasive species: the cookie banner. Lands, sits on everything, and has evolved a reject button that runs away.
import { Group, Mesh, Shape, ExtrudeGeometry, SphereGeometry, MeshPhysicalMaterial, MeshBasicMaterial, CanvasTexture, PlaneGeometry, SRGBColorSpace } from 'three';
import { Spring } from './spring.js';

const slab = (w, h, d, r) => { const s = new Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2); const g = new ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .09, bevelThickness: .09, bevelSegments: 5, curveSegments: 10 }); g.translate(0, 0, -d / 2); return g; };
const label = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w * 200; c.height = h * 200; const x = c.getContext('2d'); x.scale(200, 200); paint(x, w, h); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); return m; };
const font = (px, weight = 700) => `${weight} ${px}px "Hanken Grotesk", system-ui, sans-serif`;

export function createBanner({ x, z, y, delay = 0, small = 1 }) {
  const group = new Group(), tilt = new Group(), gloss = c => new MeshPhysicalMaterial({ color: c, roughness: .35, clearcoat: 1, clearcoatRoughness: .1, emissive: c, emissiveIntensity: .3 });
  group.position.set(x, y, z); group.add(tilt); group.rotation.x = -.1;
  const part = (m, name, px, py, pz, parent = tilt) => { m.position.set(px, py, pz); m.castShadow = !m.material.map; m.userData.banner = api; m.userData.hit = name; parent.add(m); return m; };
  const api = { group, tries: 0, dead: false, done: false };
  const W = 5.6, H = 2.9; part(new Mesh(slab(W, H, .5, .35), gloss('#fff3dc')), 'body', 0, H / 2 + .5, 0);
  part(label(5.2, 1.5, (c) => { c.fillStyle = '#2a1a12'; c.font = font(.36, 800); c.fillText('We value your privacy', .2, .62); c.font = font(.225, 600); c.fillText('We and our 1,482 partners would like to live here.', .2, 1.02); c.fillText('Forever. You can change this never.', .2, 1.32); }), 'body', 0, 2.42, .36);
  const accept = new Group(), reject = new Group(); tilt.add(accept, reject);
  part(new Mesh(slab(2.5, .62, .2, .3), gloss('#2f7bff')), 'accept', 0, 0, 0, accept); part(label(2.5, .62, (c, w, h) => { c.fillStyle = '#fff'; c.font = font(.27); c.textAlign = 'center'; c.fillText('Accept all', w / 2, h * .65); }), 'accept', 0, 0, .23, accept);
  part(new Mesh(slab(1.35, .5, .14, .24), gloss('#e4d3b4')), 'reject', 0, 0, 0, reject); part(label(1.35, .5, (c, w, h) => { c.fillStyle = '#3a2a1c'; c.font = font(.21); c.textAlign = 'center'; c.fillText('Reject', w / 2, h * .64); }), 'reject', 0, 0, .2, reject);
  accept.position.set(-1.2, 1.12, .38);
  for (const s of [-1, 1]) { const foot = part(new Mesh(new SphereGeometry(.5, 24, 16), gloss('#c9824a')), 'body', s * 1.5, .22, .25); foot.scale.set(1.25, .6, 1.4);
    const eye = part(new Mesh(new SphereGeometry(.4, 24, 16), gloss('#ffffff')), 'body', s * .55, H + .62, .05); const lid = part(new Mesh(new SphereGeometry(.43, 24, 16, 0, Math.PI * 2, 0, Math.PI * .46), gloss('#c9824a')), 'body', s * .55, H + .62, .05); lid.rotation.x = -.62; const pupil = part(new Mesh(new SphereGeometry(.17, 16, 12), gloss('#2a1a12')), 'body', s * .55 - s * .04, H + .72, .35); pupil.scale.z = .5; }
  const perch = [[1.72, 1.12], [2.0, H + .88], [-2.35, H + .85], [1.72, 1.12]], rx = new Spring(perch[0][0], 260, 17), ry = new Spring(perch[0][1], 260, 17), drop = new Spring(16, 120, 15), sq = new Spring(0, 260, 11), rock = new Spring(0, 90, 6), over = new Spring(0, 26, 5), size = new Spring(small, 200, 16);
  let t = -delay, landed = false, ny = 0;
  Object.assign(api, {
    update(dt, night = 0) { t += dt; group.visible = t > 0; if (t < 0) return null; let event = null;
      if (!landed) { ny -= 34 * dt; drop.x = Math.max(0, drop.x + ny * dt); if (drop.x === 0) { landed = true; sq.kick(-7); event = 'land'; } }
      sq.step(dt); rock.step(dt); size.step(dt); if (api.dead) { over.to(-1.62); over.step(dt); if (over.x < -1.5 && !api.done) { api.done = true; event = 'burst'; } }
      const s = Math.max(-.45, Math.min(.4, sq.x)); tilt.scale.set((1 / Math.sqrt(1 + s)) * size.x, (1 + s) * size.x, size.x); tilt.position.y = drop.x; tilt.rotation.set(over.x, 0, rock.x + Math.sin(t * 1.4) * .012);
      reject.position.set(rx.step(dt), ry.step(dt), .38); reject.rotation.z = -rx.v * .03; accept.scale.setScalar(1 + Math.max(0, Math.sin(t * 3)) * .035);
      return event; },
    tap(what) { if (api.dead || !landed) return null; if (what === 'reject') { api.tries++; if (api.tries >= 3) { api.dead = true; sq.kick(-2); return 'die'; } const p = perch[api.tries]; rx.to(p[0]); ry.to(p[1]); ry.kick(9); sq.kick(2); return 'dodge'; } if (what === 'accept') { sq.kick(4); return 'accept'; } rock.kick(1.2); sq.kick(-2.5); return 'poke'; },
    dispose() { group.removeFromParent(); group.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); },
  });
  return api;
}
