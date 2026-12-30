// The big cats. createCat(ctx, { species: 'jaguar' | 'panther', variant }) -> Actor (see ARCHITECTURE.md). The actor is usable at once and shows up when its files land; `ready` resolves then.
import * as THREE from 'three'; import { loadCat } from './cat/data.js'; import { skinMaterial, furMaterial, eyeMaterial, hardMaterial } from './cat/coat.js'; import { Motion } from './cat/motion.js'; import { Contact } from './cat/contact.js';
const V = new THREE.Vector3(), C = new THREE.Vector3();

export function createCat(ctx, { species = 'jaguar', variant = 0 } = {}) {
  const object = new THREE.Group(), dark = species === 'panther', r = Math.abs(Math.sin(variant * 12.9898 + 3) * 43758.5453) % 1, size = (dark ? .97 : 1) * (.96 + .08 * r); object.name = species; object.rotation.order = 'YXZ';
  const u = { cover: { value: 1 }, dark: { value: dark ? 1 : 0 }, tint: { value: new THREE.Color(1 + (r - .5) * .10, 1, 1 - (r - .5) * .16) }, wet: { value: .25 }, shells: { value: 12 }, fluff: { value: dark ? .66 : .72 }, sway: { value: new THREE.Vector3() }, pupil: { value: .27 }, iris: { value: dark ? new THREE.Color(.40, .33, .05) : new THREE.Color(.50, .30, .045) }, shine: { value: 0 } };
  const cmd = { speed: 0, turn: 0, state: 'walk', look: null, pitch: 0, roll: 0 }, body = new THREE.Group(); body.scale.setScalar(size); object.add(body); let mo = null, bones, mesh = [], fur = [], eyes, hard, blob, data, gone = false, devouring = false; const own = [], full = ctx.quality.fur, look = new THREE.Vector3(), place = { x: 0, y: 0, z: 0, yaw: 0 };
  // the animal works in its own metres; the world is divided by its size on the way in
  const layout = { heightAt: (x, z) => ctx.layout.heightAt(x * size, z * size) / size };

  const ready = loadCat(ctx).then(d => {
    if (gone) return; data = d; mo = new Motion(d.h, layout); bones = d.h.bones.map(b => { const o = new THREE.Bone(); o.name = b.n; o.matrixAutoUpdate = false; o.matrix.makeTranslation(...b.a); body.add(o); return o; });
    const inv = d.h.bones.map(b => new THREE.Matrix4().makeTranslation(-b.a[0], -b.a[1], -b.a[2])), sk = new THREE.Skeleton(bones, inv), sphere = () => new THREE.Sphere(new THREE.Vector3(0, .4, .1), 2.6), id = new THREE.Matrix4();
    const add = (g, m) => { const o = new THREE.SkinnedMesh(g, m); o.bind(sk, id); o.boundingSphere = sphere(); o.receiveShadow = true; o.renderOrder = 2; body.add(o); return o; };
    const skin = skinMaterial(d, u), furry = furMaterial(ctx, d, u), eye = eyeMaterial(ctx, u), stone = hardMaterial(); own.push(skin, furry, eye, stone);
    mesh = d.skins.map(g => { const o = add(g, skin); o.castShadow = true; o.visible = false; return o; });
    fur = [0, 1].map(i => { const g = new THREE.InstancedBufferGeometry(), s = d.skins[i]; for (const k in s.attributes) g.setAttribute(k, s.attributes[k]); g.setIndex(s.index); g.instanceCount = full; g.boundingSphere = s.boundingSphere; own.push(g); const o = add(g, furry); o.renderOrder = 3; o.visible = false; return o; });
    eyes = add(d.eyes, eye); const hg = new THREE.BufferGeometry(); for (const k in d.parts.attributes) hg.setAttribute(k, d.parts.attributes[k]); hg.setIndex(d.parts.index); hg.boundingSphere = d.parts.boundingSphere; own.push(hg); hard = add(hg, stone); own.push(blob = new Contact(layout)); body.add(blob.mesh); update(0, ctx.camera);
  });

  function set(o) {
    if (o.speed !== undefined) cmd.speed = o.speed; if (o.turn !== undefined) cmd.turn = o.turn; if (o.pitch !== undefined) cmd.pitch = o.pitch; if (o.roll !== undefined) cmd.roll = o.roll;
    if (o.state) { cmd.state = o.state; if (o.state !== 'eat' && o.state !== 'chase') devouring = false; } if (o.look !== undefined) cmd.look = o.look ? look.copy(o.look) : null;
  }
  function where() { place.x = object.position.x / size; place.y = object.position.y / size; place.z = object.position.z / size; place.yaw = object.rotation.y; return place; }
  function update(dt, camera) {
    if (!mo) return; where(); const L = cmd.look ? V.copy(cmd.look).divideScalar(size) : null; mo.savage = devouring ? 1 : .35;
    for (let left = Math.min(dt, .1); ;) { const h = Math.min(left, 1 / 30); mo.update(h, { state: devouring ? 'eat' : cmd.state, look: L }, place); left -= h; if (left <= 1e-4) break; if (left > 0) mo.last.x = place.x, mo.last.z = place.z; }
    mo.apply(bones); u.sway.value.copy(mo.sway);
    const cam = camera || ctx.camera, dist = C.setFromMatrixPosition(cam.matrixWorld).distanceTo(object.position), zoom = Math.tan((cam.fov || 50) * Math.PI / 360) / .466, d = dist * zoom, tier = full <= 6 ? 1.8 : full <= 12 ? 1.25 : 1;
    const lod = d * tier < 8 ? 0 : d * tier < 22 ? 1 : 2; mesh.forEach((m, i) => m.visible = i === (full <= 6 ? Math.max(lod, 1) : lod));
    const n = Math.round(full * Math.min(1, Math.max(0, 1.28 - d / 20))), near = d < (full >= 20 ? 3.6 : 2) && full > 6 ? 0 : 1; fur.forEach((f, i) => { f.visible = n > 1 && i === near; f.geometry.instanceCount = n; }); u.shells.value = Math.max(n, 1); u.cover.value = n > 1 ? Math.min(1, n / full * 1.6) * Math.max(.35, Math.min(1, 1.35 - d / 6)) : 0;
    blob.mesh.visible = d < 45 && mo.swimW < .5; if (blob.mesh.visible) blob.update(mo, place); hard.visible = d < 24; hard.geometry.setDrawRange(0, d < 5.5 ? Infinity : data.hard); eyes.visible = d < 70;
    // pupils open in the dark and when it means business; eyes throw the light back at whoever stands in front
    const hunt = cmd.state === 'chase' || cmd.state === 'stalk' ? 1 : 0; u.pupil.value += ((.26 + .06 * hunt) - u.pupil.value) * Math.min(1, dt * 2); u.shine.value = Math.min(.9, Math.max(0, d - 3) * .05) * (dark ? 1.25 : 1);
  }
  return {
    object, ready, set, update, radius: .45, height: .78,
    strike(target) { if (!mo) return .4; where(); V.copy(target).divideScalar(size); mo.toLocal(C, V, place); return mo.strike(C); },
    devour() { devouring = true; },
    head(out) { if (!mo) { out.set(0, .72, .75); } else out.copy(mo.eyes).multiplyScalar(size); return object.localToWorld(out); },
    dispose() { gone = true; object.removeFromParent(); own.forEach(o => o.dispose()); mesh[0]?.skeleton.dispose(); }
  };
}
