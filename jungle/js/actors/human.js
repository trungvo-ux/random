// The player character. createHuman(ctx) -> Human (see ARCHITECTURE.md). Conventions: moveX > 0 is the character's right (the D key), moveZ > 0 is forward; pitch in radians, up is positive.
import * as THREE from 'three';
import { Rig, Clips, mix, damp, clamp, smooth } from './human/rig.js';
import { Motion } from './human/motion.js';
import { loadMaterials } from './human/skin.js';

const ZONE = { head: 'skin', arms: 'arms', cloth: 'cloth', gear: 'gear', hat: 'gear', cards: 'cards', eyes: 'eyes' }, HEAD = ['head', 'hat', 'cards', 'eyes'];

export async function createHuman(ctx) {
  const low = ctx.quality.name === 'low', [gltf, lod, json, { mats, u }] = await Promise.all([ctx.glb('human/hero.glb'), low ? ctx.glb('human/lod.glb') : null, ctx.json('human/clips.json'), loadMaterials(ctx)]);
  const object = new THREE.Group(); object.name = 'human'; const body = gltf.scene; object.add(body); body.updateMatrixWorld(true);
  const bones = [], parts = {}; body.traverse(o => { if (o.isBone) bones.push(o); }); const rig = new Rig(bones), clips = new Clips(json, rig);
  const rest = new THREE.Matrix4(), first = [], collect = (root, fn) => { const L = []; root.traverse(o => { if (o.isSkinnedMesh) L.push(o); }); L.forEach(o => fn(o, o.name.replace(/[._\d]*$/, '') in ZONE ? o.name.replace(/[._\d]*$/, '') : o.parent.name.replace(/[._\d]*$/, ''))); };
  collect(body, (o, n) => { parts[n] = o; o.material = mats[ZONE[n]]; o.castShadow = !low; o.receiveShadow = true; o.frustumCulled = false; if (!first.length) { rest.multiplyMatrices(o.skeleton.bones[0].matrixWorld, o.skeleton.boneInverses[0]); const e = rest.elements; u.uRest.value.set(e[1], e[5], e[9], e[13]); first.push(1); } });
  // phones draw the full figure but throw its shadow with the light mesh
  if (low) collect(lod.scene, (o, n) => { const by = {}; bones.forEach(b => by[b.name] = b); const m = new THREE.SkinnedMesh(o.geometry, mats.ghost); m.bind(new THREE.Skeleton(o.skeleton.bones.map(b => by[b.name]), o.skeleton.boneInverses), o.bindMatrix); m.castShadow = true; m.frustumCulled = false; m.name = 'shade-' + n; parts[n].parent.add(m); });

  // the stone in the right hand
  const sg = new THREE.SphereGeometry(.034, 28, 20), sp = sg.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < sp.count; i++) { v.fromBufferAttribute(sp, i); const n = v.clone().normalize(); v.multiplyScalar(1 + .14 * Math.sin(n.x * 3.1 + 1) * Math.cos(n.y * 2.7) + .07 * Math.sin(n.z * 7 + n.x * 5) + .02 * Math.sin(n.y * 23 + n.x * 17)); sp.setXYZ(i, v.x * 1.15, v.y * .82, v.z); } sg.computeVertexNormals();
  const stone = new THREE.Mesh(sg, mats.stone); stone.castShadow = true; stone.visible = false; object.add(stone);

  const layout = ctx.layout, motion = new Motion(rig, clips, layout ? (x, z) => { const g = layout.heightAt(x, z) + layout.rise(x, z, .05), d = layout.deckAt(x, z, object.position.y); return d ? Math.max(g, d.y) : g; } : null), root = { x: 0, y: 0, z: 0, yaw: 0 }, I = motion.in; let view = 'third', armed = true;
  const eyeRest = [0, 1.700, .128], neck = rig.p0('Neck'), eyeP = [0, 0, 0], P = [0, 0, 0], eyeS = [0, eyeRest[1], eyeRest[2]], toWorld = (o, x, y, z) => { const c = Math.cos(object.rotation.y), s = Math.sin(object.rotation.y); return o.set(object.position.x + x * c + z * s, object.position.y + y, object.position.z - x * s + z * c); };
  function computeEye(dt) { // carried by the neck, steadied: a head that nods on screen makes people sick
    rig.p('Neck', P); const d = motion.dead ? motion.dead.w : 0; const tx = P[0] * .5, ty = P[1] + (eyeRest[1] - neck[1]) - .012 * motion.k, tz = P[2] + (eyeRest[2] - neck[2]) - .02 * motion.k; rig.p('Head', eyeP); const k = dt > .2 ? 1 : 1 - Math.exp(-dt * mix(16, 40, d)); eyeS[0] += (mix(tx, eyeP[0], d) - eyeS[0]) * k; eyeS[1] += (mix(ty, eyeP[1] + .06, d) - eyeS[1]) * k; eyeS[2] += (mix(tz, eyeP[2] + .1, d) - eyeS[2]) * k; }

  const api = {
    object, radius: .3, motion, rig, parts, mats,
    set(o) { for (const k in o) if (o[k] !== undefined && k in I) I[k] = o[k]; if (o.stone !== undefined) armed = o.stone; if (o.wet !== undefined) api.wet = o.wet; },
    throw() { return motion.startThrow(); },
    pickup() { motion.act = { kind: 'pickup', t: 0, len: 1.5 }; return .66; },
    die(kind = '') { return motion.die(String(kind)); },
    revive() { motion.revive(); u.uWet.value = u.uWetY.value = 0; },
    setView(n) { view = n; motion.view = n === 'first' ? 1 : 0; for (const h of HEAD) { const m = parts[h]; if (!m) continue; m.material = n === 'first' ? mats.ghost : mats[ZONE[h]]; } },
    hand(out) { rig.p('RightHand', P); rig.p('RightHandMiddle1', eyeP); return toWorld(out, mix(P[0], eyeP[0], .9), mix(P[1], eyeP[1], .9), mix(P[2], eyeP[2], .9)); },
    eye(out) { return toWorld(out, eyeS[0], eyeS[1], eyeS[2]); },
    wet: 0,
    update(dt) {
      root.x = object.position.x; root.y = object.position.y; root.z = object.position.z; root.yaw = object.rotation.y; motion.update(dt, root); computeEye(dt);
      // standing in the river soaks everything below the line; it takes minutes to dry
      const depth = Math.max(0, (layout ? layout.WATER : 0) - root.y); if (depth > .02) { u.uWetY.value = Math.max(u.uWetY.value, depth + .04); u.uWet.value = damp(u.uWet.value, 1, 5, dt); } else { u.uWet.value = Math.max(0, u.uWet.value - dt / 100); if (!u.uWet.value) u.uWetY.value = 0; } u.uRain.value = damp(u.uRain.value, api.wet || 0, 1.5, dt);
      const hold = motion.throwT < 0 ? motion.aim > .06 && I.aim > .02 : motion.throwT < .40; stone.visible = armed && hold && !motion.dead; if (stone.visible) { rig.p('RightHandMiddle1', P); rig.p('RightHandThumb3', eyeP); rig.p('RightHandMiddle3', H3); stone.position.set((P[0] + eyeP[0] + H3[0]) / 3, (P[1] + eyeP[1] + H3[1]) / 3, (P[2] + eyeP[2] + H3[2]) / 3); }
    },
    dispose() { object.removeFromParent(); object.traverse(o => o.geometry?.dispose()); Object.values(mats).forEach(m => m.dispose()); }
  };
  const H3 = [0, 0, 0]; api.update(1 / 60); u.uWet.value = u.uWetY.value = 0; return api;
}
