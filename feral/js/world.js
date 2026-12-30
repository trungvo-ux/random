// The reserve: land, light, sky, weather and everything that grows or flutters on its own. See world/*.js for the parts.
import * as THREE from 'three';
import { R, heightAt } from './world/terrain.js';
import { noiseTexture } from './world/noise.js';
import { createField, FIELD_N } from './world/field.js';
import { clean, rasterWord, WORD_W, WORD_H } from './world/word.js';
import { createGrass } from './world/grass.js';
import { createFlowers } from './world/flowers.js';
import { createProps } from './world/props.js';
import { createSky, createReflections } from './world/sky.js';
import { createWeather } from './world/weather.js';
import { createButterflies } from './world/butterflies.js';
import { createParticles } from './world/particles.js';
export { R };

// [day, night, rain-day tint target or null]. Colours blend in linear light; intensities are plain numbers.
const PALETTE = {
  uHaze: ['#ffdfbd', '#1f4a66', '#b9cdd0'], uSkyMid: ['#bfe6dc', '#17365c', '#a3bdc6'], uSkyTop: ['#6fc3dc', '#0a1638', '#7f9fb0'], uGlowCol: ['#ffb45e', '#9fd0f2', '#5a5a50'],
  uCloudCol: ['#fff6e8', '#3f7090', '#d3dde0'], uCloudDark: ['#f3cdb4', '#204663', '#93a9b3'], uHill: ['#4f9a86', '#0a2138', '#6f8f94'],
  uSunCol: ['#ffd9a0', '#a5cfff', '#dfe6d6'], uAmb: ['#a9cbd6', '#2f5f8c', '#a8bcc4'], uBounce: ['#6f9a62', '#143a4a', '#6c8a7c'],
  uGRoot: ['#1b5f45', '#0b3a3c'], uGMid: ['#6fb23e', '#2f7d62'], uGTip: ['#dcea62', '#86c48c'], uGCool: ['#74c67a', '#4a9f98'], uGDry: ['#f0d870', '#a8c088'],
  uSnowCol: ['#f8fbff', '#cfe2f5'], uWordCol: ['#f6f5b4', '#cfe0f6'], uWordGlow: ['#000000', '#5a4f86'],
};

export function createWorld({ scene, renderer, camera, quality = 1 }) {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

  const noise = noiseTexture(), field = createField();
  const fieldTex = new THREE.DataTexture(field.data, FIELD_N, FIELD_N); fieldTex.magFilter = fieldTex.minFilter = THREE.LinearFilter; fieldTex.needsUpdate = true;
  const wordData = new Uint8Array(WORD_W * WORD_H * 4), wordTex = new THREE.DataTexture(wordData, WORD_W, WORD_H); wordTex.magFilter = wordTex.minFilter = THREE.LinearFilter; wordTex.needsUpdate = true;

  const U = { uNoise: { value: noise.texture }, uField: { value: fieldTex }, uWord: { value: wordTex }, uWindDir: { value: new THREE.Vector2(.94, .342) }, uPrev: { value: new THREE.Vector2(0, 0) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uGlow: { value: new THREE.Vector4() } };
  for (const k of ['uWindPhase', 'uFlutter', 'uWind', 'uWordP', 'uWordSoft', 'uSnow', 'uWet', 'uCamDist', 'uNight', 'uCloud', 'uCloudAmt', 'uCover', 'uStars', 'uBloom', 'uFall', 'uDrift', 'uWordShow']) U[k] = { value: 0 };
  const pal = Object.entries(PALETTE).map(([k, v]) => { U[k] = { value: new THREE.Color() }; return { out: U[k].value, c: v.map(h => new THREE.Color(h)) }; });
  const dusk = new THREE.Color('#ff8f6b'), duskSun = new THREE.Color('#ff9a52'), gray = new THREE.Color();
  U.uWordSoft.value = .2;

  const sun = new THREE.DirectionalLight('#fff', 1); sun.castShadow = true; sun.shadow.bias = -.0006; sun.shadow.normalBias = .035; sun.shadow.radius = 3.2;
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -15, near: 1, far: 70 });
  const hemi = new THREE.HemisphereLight('#fff', '#fff', 1), fill = new THREE.DirectionalLight('#fff', .5); fill.position.set(3, 7, 14);
  scene.add(sun, sun.target, hemi, fill); scene.fog = new THREE.Fog('#fff', 30, 90); scene.background = null;

  const turnHills = createSky(U, scene), ahead = new THREE.Vector3(); const reflect = createReflections(renderer, scene);
  const grass = createGrass(U, scene), flowers = createFlowers(U, scene, noise), props = createProps(U, scene), weather = createWeather(U, scene), flies = createButterflies(U, scene, flowers.perches), particles = createParticles(U, scene);

  // ---- the word ----
  let word = '', ends = [], progress = 0, rate = 1, pending = null, fitted = 16.2; const petalsInk = [new THREE.Color('#ff86ab'), new THREE.Color('#fff4f0')];
  const viewWidth = () => { const d = Math.hypot(camera.position.y, camera.position.z - 3); return Math.min(16.2, 2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect * d * .88); };
  function plant(next) {
    // How many letters have grown so far, in letters. What the old and new word share carries over, so typing never replays it.
    let same = 0; while (same < word.length && same < next.length && word[same] === next[same]) same++;
    let grown = 0; for (let i = 0; i < ends.length; i++) { const from = i ? ends[i - 1] : 0; if (progress >= ends[i]) grown = i + 1; else { grown = i + Math.max(0, (progress - from) / (ends[i] - from)); break; } }
    const keep = Math.min(same, grown), whole = Math.floor(keep); fitted = viewWidth(); const r = rasterWord(next, fitted);
    U.uPrev.value.set(Math.max(0, progress), word ? 1 : 0);
    for (let i = 0; i < WORD_W * WORD_H; i++) { const k = i * 4; wordData[k + 2] = wordData[k]; wordData[k + 3] = wordData[k + 1]; wordData[k] = r.sdf[i * 2]; wordData[k + 1] = r.sdf[i * 2 + 1]; }
    wordTex.needsUpdate = true; flowers.setWord(r.flowers, petalsInk, r.scale); word = next; if (!next) { ends = []; return; }
    const soft = Math.max(.12, .55 / r.n), a = whole ? r.ends[whole - 1] : 0; ends = r.ends; U.uWordSoft.value = soft; U.uWordShow.value = 1;
    progress = keep >= next.length ? 1 + soft * 1.3 : keep > 0 ? a + ((r.ends[whole] ?? 1) - a) * (keep - whole) + (whole ? soft * .6 : 0) : 0;
    rate = 1 / (.35 + .24 * r.n) * (reduced ? 4 : 1);
  }

  // ---- per frame ----
  const w = { rain: 0, snow: 0, over: 0 }, ease = (a, b, s, dt) => a + (b - a) * (1 - Math.exp(-dt / s)), mix = (a, b, t) => a + (b - a) * t, step01 = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  let wheel = 0, wind = .3, fall = 0, first = true; const right = new THREE.Vector3();
  function update(dt, t, env, actors) {
    dt = Math.min(dt, .1); const ts = env.timeScale || 1, n = env.night, sdt = dt * ts, rain = env.weather === 'rain' ? 1 : 0, snow = env.weather === 'snow' ? 1 : 0;
    wind = first ? env.wind : ease(wind, env.wind, .35, dt); const blow = wind * (reduced ? .4 : 1);
    w.rain = ease(w.rain, rain, .7, dt); w.snow = ease(w.snow, snow, .8, dt); w.over = ease(w.over, rain ? 1 : snow ? .72 : 0, .9, dt);
    U.uWet.value = ease(U.uWet.value, rain, rain ? 1.2 : 4 / ts, dt); U.uSnow.value = Math.min(1, Math.max(0, U.uSnow.value + (snow ? sdt / 7 : -sdt / 3.5)));
    U.uNight.value = n; U.uWind.value = blow; U.uBloom.value = env.bloom;
    U.uWindPhase.value = (U.uWindPhase.value + sdt * (.022 + blow * .15) * (reduced ? .5 : 1)) % 1000; U.uFlutter.value += Math.min(sdt, dt * 3) * (.55 + blow * 2.1) * (reduced ? .4 : 1); U.uCloud.value += sdt * (.0025 + blow * .008);
    U.uFall.value += Math.min(sdt, dt * 2.5) * (reduced ? .5 : 1); U.uDrift.value += Math.min(sdt, dt * 3) * (reduced ? .35 : 1);

    // Light. The sun sinks and reddens, the moon rises on the other side; under the spinner the shadows wheel round and then come home.
    if (ts > 1.05) wheel += dt * (ts - 1) * .55; else { const home = Math.round(wheel / 6.2832) * 6.2832; wheel = ease(wheel, home, .8, dt); if (Math.abs(wheel - home) < 1e-3) wheel = 0; }
    const tw = 4 * n * (1 - n), isDay = n < .5, k = isDay ? step01(.5, 0, n) : step01(.5, 1, n), az = (isDay ? -1.92 : 2.2) + Math.sin(wheel) * .75, el = isDay ? mix(.2, .52, k) : mix(.25, .8, k);
    U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el) * (isDay ? 1 : .8)).normalize();
    for (const p of pal) { p.out.copy(p.c[0]).lerp(p.c[1], n); if (p.c[2]) { gray.copy(p.c[2]).lerp(p.c[1], n * .8); p.out.lerp(gray, w.over * mix(.85, .45, n)); } }
    U.uHaze.value.lerp(dusk, tw * .55 * (1 - w.over * .7)); U.uSkyMid.value.lerp(dusk, tw * .22 * (1 - w.over * .7)); U.uSunCol.value.lerp(duskSun, tw * .6);
    const power = mix(.35, 1, k) * (1 - w.over * mix(.35, .55, w.rain)), lit = (isDay ? 2.0 : 1.05) * power;
    sun.color.copy(U.uSunCol.value); sun.intensity = (isDay ? 3.1 : 2.2) * power; U.uSunCol.value.multiplyScalar(lit);
    U.uAmb.value.multiplyScalar(mix(.6, .74, n) + w.over * .06 * (1 - n) + U.uSnow.value * .16 * (1 - n * .6)); U.uBounce.value.multiplyScalar(.6);
    hemi.color.copy(U.uAmb.value); hemi.groundColor.copy(U.uBounce.value); hemi.intensity = mix(1.7, 1.5, n); fill.color.copy(U.uHaze.value); fill.intensity = mix(.75, .9, n); scene.environmentIntensity = mix(.62, .75, n) * (1 - w.over * .15);
    sun.target.position.set(0, 0, -1); sun.position.copy(U.uSunDir.value).multiplyScalar(32).add(sun.target.position);
    scene.fog.color.copy(U.uHaze.value); U.uCamDist.value = Math.hypot(camera.position.x, camera.position.y, camera.position.z); scene.fog.near = U.uCamDist.value + 8; scene.fog.far = U.uCamDist.value + 70;
    const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect); // keep the sun or moon in frame on narrow screens
    U.uGlow.value.set((isDay ? -1 : 1) * Math.min(isDay ? .165 : .2, half * .55) + Math.sin(wheel) * .1, isDay ? mix(-.44, -.338, k) : mix(-.44, -.332, k), mix(10, 16, n), (1 - w.over * .9) * (isDay ? 1 : step01(.5, .7, n))); U.uGlowCol.value.multiplyScalar(isDay ? .26 * mix(2, 1, k) : .2);
    U.uCover.value = mix(.34, .28, n) + w.over * .6; U.uCloudAmt.value = .42 * (1 - w.over) * (1 - n * .5); U.uStars.value = step01(.5, 1, n) * (1 - w.over);
    reflect(n); camera.getWorldDirection(ahead); turnHills(Math.atan2(-ahead.x, -ahead.z));

    // Grass memory
    field.begin(); if (actors) for (let i = 0; i < actors.length; i++) field.actor(actors[i]); field.pointer(env.pointer, dt); field.step(dt);
    if (word) progress = Math.min(1 + U.uWordSoft.value * 1.3, progress + dt * rate); U.uWordP.value = progress; if (!word) U.uWordShow.value = Math.max(0, U.uWordShow.value - dt * 4); U.uPrev.value.y = Math.max(0, U.uPrev.value.y - dt * 3.6);
    if (pending !== null && U.uPrev.value.y < .35) { const p = pending; pending = null; plant(p); } else if (word && progress > 1 && Math.abs(viewWidth() - fitted) > 1.5) plant(word); // the window changed shape
    flies.update(Math.min(sdt, .05), t, env.butterflies | 0, blow, n, env.bloom, field, reduced); fieldTex.needsUpdate = true;
    weather.update(w); particles.update(dt); first = false;
  }

  const api = {
    heightAt, update, burst: particles.burst, groundMeshes: [grass.ground], obstacles: props.obstacles, // [{x, z, r}] rocks, trunks and bushes, all beyond radius 9
    setWord(str) { const s = clean(str); if (s === (pending ?? word)) return; if (U.uPrev.value.y > .35) pending = s; else plant(s); },
    setQuality(q) { grass.setQuality(q); flowers.setQuality(q); props.setQuality(q); weather.setQuality(q); const s = q ? 2048 : 1024; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; } },
  };
  api.setQuality(quality); return api;
}
