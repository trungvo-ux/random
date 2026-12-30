// Shared test bench: import { bench } from '../harness.js'; const { ctx, renderer, scene, camera, layout, frame } = await bench({ tier: 'medium' });
import * as THREE from 'three'; import { createCtx } from '../js/core/ctx.js'; import { TIERS } from '../js/core/quality.js'; import { createLayout } from '../js/layout.js';
export async function bench({ tier = 'medium', bg = 0x6f8078, lights = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(innerWidth, innerHeight); renderer.toneMapping = THREE.AgXToneMapping; document.body.style.margin = 0; document.body.append(renderer.domElement);
  renderer.shadowMap.enabled = true; const scene = new THREE.Scene(); scene.background = new THREE.Color(bg); const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, .05, 400), layout = createLayout();
  if (lights) { const s = new THREE.DirectionalLight(0xffdfb0, 4); s.position.set(4, 7, 5); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); scene.add(s, new THREE.HemisphereLight(0xa8c4cc, 0x3a3222, 1.6)); }
  const ctx = createCtx({ renderer, scene, camera, layout, quality: TIERS[tier] }); return { THREE, ctx, renderer, scene, camera, layout, frame: () => renderer.render(scene, camera) };
}
export const importMap = { imports: { three: '../../vendor/three.module.min.js', 'three/addons/': '../../vendor/jsm/' } };
