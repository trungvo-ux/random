// The camera: over the shoulder, behind the eyes, and the slow drift behind the title.
import * as THREE from 'three';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function createRig(ctx, human) {
  const { camera, layout } = ctx, H = layout.heightAt, eye = new THREE.Vector3(), dir = new THREE.Vector3(), anchor = new THREE.Vector3(), tmp = new THREE.Vector3(), buf = []; let fresh = true, dist = 2.7, h = 1.45, side = .45, fov = 46, view = null, trauma = 0, t = 0, eyeY = 0, roll = 0, first = 0, deadYaw = 0;
  const lens = f => { const a = camera.aspect, v = a < 1 ? 2 * Math.atan(Math.tan(f * Math.PI / 360) * Math.min(1.5, Math.pow(1 / a, .55))) * 180 / Math.PI : f; if (Math.abs(camera.fov - v) > .01) { camera.fov = v; camera.updateProjectionMatrix(); } };
  // built floors are solid to the camera too: stone all the way down, planks a hand thick
  const slab = (x, y, z, pad) => { const lid = layout.deckAt(x, z); if (!lid) return false; if (!lid.deck.under) return y < lid.y + pad; return y < lid.y + pad && y > lid.y - .5; };
  const floor = (x, z, y) => layout.floorAt(x, z, y);
  // walk back from the shoulder until something solid is in the way
  function room(from, d, want) { for (let s = .3; s <= want; s += .15) { const x = from.x + d.x * s, y = from.y + d.y * s, z = from.z + d.z * s; if (y < Math.max(H(x, z) + .22, layout.waterDepthAt(x, z) > 0 ? .25 : -9)) return Math.max(.5, s - .15); if (slab(x, y, z, .2)) return Math.max(.5, s - .15); for (const o of layout.near(x, z, .22, buf)) if (o.kind === 'tree' || y < H(x, z) + (o.h || 1) + .15) return Math.max(.5, s - .25); } return want; }
  return {
    cut() { fresh = true; trauma = 0; }, shake(v) { trauma = Math.min(1, trauma + v); },
    title(dt) { t += dt; const s = layout.trails[0], a = s[6], b = s[12], y = H(a.x, a.z) + 1.35; lens(44); camera.position.set(a.x + Math.sin(t * .11) * .25, y + Math.sin(t * .23) * .05, a.z + Math.cos(t * .09) * .25); camera.lookAt(b.x + Math.sin(t * .07) * 1.2, y + .5 + Math.sin(t * .13) * .15, b.z); fresh = true; },
    watch(p, dt) { t += dt; const e = layout.exit; if (fresh) { fresh = false; let bx = e.x - 7, bz = e.z - 1; const c = layout.collide(bx, bz, .8); anchor.set(c.x, Math.max(H(c.x, c.z), 0) + 1.9, c.z); } lens(38); camera.position.copy(anchor); camera.lookAt(p.x, p.y + .7, p.z); },
    follow(dt, S, look, mode) {
      const p = S.player, dying = S.phase !== 'play'; t += dt; if (view !== mode) { view = mode; fresh = true; } trauma = Math.max(0, trauma - dt * .9);
      const cp = Math.cos(look.pitch), sp = Math.sin(look.pitch), fx = Math.sin(look.yaw), fz = Math.cos(look.yaw), base = human.object.position;
      if (mode === 'first') {
        human.eye(eye); const want = eye.y; eyeY = fresh ? want : damp(eyeY, want, dying ? 30 : 16, dt); lens(p.running ? 70 : p.aim > .3 ? 58 : 64); const nod = dying ? 0 : clamp((-look.pitch - .3) / 1.1, 0, 1), out = .19 * nod * (2 - nod); // looking down carries the eyes out over the chest, as a neck does
        camera.position.set(eye.x + fx * out, Math.max(eyeY - .05 * nod, p.depth > 1 ? .16 : -9), eye.z + fz * out);
        roll = damp(roll, dying ? 1.1 : -p.moveX * .012, dying ? 3 : 6, dt); dir.set(fx * cp, sp, fz * cp); camera.lookAt(tmp.copy(camera.position).add(dir)); camera.rotateZ(roll);
      } else {
        const crouch = p.stance === 'crouch', aim = p.aim; h = fresh ? 1.45 : damp(h, dying ? .7 : p.stance === 'swim' ? 1.75 : crouch ? 1.02 : 1.5, 7, dt); side = damp(side, aim > .3 ? .62 : crouch ? .5 : .46, 7, dt); lens(aim > .3 ? 40 : p.running ? 53 : 47);
        tmp.set(base.x, base.y + h, base.z); if (fresh) anchor.copy(tmp); else { anchor.x = damp(anchor.x, tmp.x, 22, dt); anchor.z = damp(anchor.z, tmp.z, 22, dt); anchor.y = damp(anchor.y, tmp.y, p.grounded ? 10 : 16, dt); }
        const sw = layout.near(anchor.x - fz * side, anchor.z + fx * side, .2, buf).some(o => o.kind === 'tree') ? 0 : side; eye.set(anchor.x - fz * sw, anchor.y, anchor.z + fx * sw); const pit = clamp(look.pitch - .1, -1.1, .75), c2 = Math.cos(pit), s2 = Math.sin(pit); dir.set(-fx * c2, -s2, -fz * c2);
        const want = room(eye, dir, dying ? 3.2 : aim > .3 ? 1.7 : p.running ? 3 : 2.65); dist = fresh ? want : want < dist ? damp(dist, want, 30, dt) : damp(dist, want, 3.5, dt); camera.position.copy(eye).addScaledVector(dir, dist); if (dying) camera.position.y = Math.max(camera.position.y, floor(camera.position.x, camera.position.z, camera.position.y) + .5); camera.lookAt(eye.x, eye.y + (dying ? -.3 : 0), eye.z);
      }
      if (trauma > 0 && !ctx.still) { const k = trauma * trauma * .06; camera.rotateX(Math.sin(t * 41) * k); camera.rotateY(Math.sin(t * 37 + 1) * k); camera.rotateZ(Math.sin(t * 29 + 2) * k); } fresh = false;
    }
  };
}
