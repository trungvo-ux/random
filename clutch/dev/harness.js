// Shared test bench: import { bench } from '../harness.js'; const { ctx, renderer, scene, camera, layout, frame } = await bench({ tier: 'medium' });
import * as THREE from 'three'; import { createCtx } from '../js/core/ctx.js'; import { TIERS } from '../js/core/quality.js'; import { createLayout } from '../js/layout.js';
export async function bench({ tier = 'medium', bg = 0x9fb4c4, lights = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.AgXToneMapping; document.body.style.margin = 0; document.body.append(renderer.domElement);
  renderer.shadowMap.enabled = true; const scene = new THREE.Scene(); scene.background = new THREE.Color(bg); const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .02, 400), layout = createLayout();
  if (lights) { const s = new THREE.DirectionalLight(0xffe2b8, 4); s.position.set(...layout.sun).multiplyScalar(10); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); scene.add(s, new THREE.HemisphereLight(0xb8cfe6, 0x8a6a48, 1.6)); }
  const ctx = createCtx({ renderer, scene, camera, layout, quality: TIERS[tier] }); return { THREE, ctx, renderer, scene, camera, layout, frame: () => renderer.render(scene, camera) };
}
