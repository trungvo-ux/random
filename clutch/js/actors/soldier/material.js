// One material for all ten soldiers. Pictures: col (greys that take a dye), nor, orm = skin mask, roughness, metal. Vertex `tint` = square root of the dye, and occlusion.
import * as THREE from 'three';
export function soldierMaterial(ctx) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, normalScale: new THREE.Vector2(1, 1) }); m.name = 'soldier'; const dir = ctx.quality.phone ? 'soldiers/half/' : 'soldiers/';
  const ready = Promise.all([ctx.tex(dir + 'col.webp', { srgb: true }), ctx.tex(dir + 'nor.webp'), ctx.tex(dir + 'orm.webp')]).then(([c, n, o]) => { m.map = c; m.normalMap = n; m.roughnessMap = m.metalnessMap = o; m.needsUpdate = true; });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec4 tint; varying vec4 vTint;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTint = vec4( tint.rgb * tint.rgb, tint.a );');
    let f = 'varying vec4 vTint; float skinK, sOcc;\n' + s.fragmentShader;
    f = f.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= vTint.rgb * 2.; sOcc = vTint.a;');
    f = f.replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness;
      #ifdef USE_ROUGHNESSMAP
        vec4 orm0 = texture2D( roughnessMap, vRoughnessMapUv ); roughnessFactor = max( orm0.g, .06 ); skinK = orm0.r;
      #endif`);
    // cloth keeps little of what it mirrors; cavities keep less
    f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n { float cl = smoothstep( .62, .80, roughnessFactor ) * ( 1. - metalnessFactor ), keep = mix( 1., .30, cl ) * mix( .35, 1., sOcc ); material.specularColor *= keep; material.specularColorBlended *= keep; material.specularF90 *= mix( 1., .25, cl ) * sOcc; }');
    // baked occlusion: all of the sky light, a little of the sun in the deepest folds
    f = f.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n { float o = mix( .22, 1., sOcc ); reflectedLight.indirectDiffuse *= o; reflectedLight.indirectSpecular *= o; reflectedLight.directDiffuse *= mix( .62, 1., smoothstep( 0., .55, sOcc ) );\n vec3 warm = vec3( 1.10, .97, .92 ); reflectedLight.directDiffuse *= mix( vec3( 1. ), warm, skinK ); }');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'soldier1'; return { material: m, ready };
}
