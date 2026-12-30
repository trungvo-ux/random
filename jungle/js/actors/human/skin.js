// Materials for the player character: three baked atlases, close-up detail normals, wrapped light through skin, and a waterline that darkens what has been wet.
import * as THREE from 'three';

export async function loadMaterials(ctx) {
  const t = (n, o) => ctx.tex(`human/${n}.webp`, o), srgb = { srgb: true }, rep = { repeat: true };
  const [sc, sn, so, cc, cn, co, gc, gn, go, hair, eye, weave, pores] = await Promise.all([t('skin_col', srgb), t('skin_nor'), t('skin_orm'), t('cloth_col', srgb), t('cloth_nor'), t('cloth_orm'), t('gear_col', srgb), t('gear_nor'), t('gear_orm'), t('hair', srgb), t('eye', srgb), t('weave', rep), t('pores', rep)]);
  const u = { uWet: { value: 0 }, uWetY: { value: 0 }, uRest: { value: new THREE.Vector4(0, 1, 0, 0) } }; // uRest turns the stored position into bind-pose height
  const make = (name, p, { detail, scale = 1, amount = 0, sss = false, fuzz = 0 } = {}) => {
    const m = new THREE.MeshStandardMaterial({ fog: true, ...p }); m.name = 'human-' + name;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u, { uDetail: { value: detail } });
      s.vertexShader = 'varying float vRestY; uniform vec4 uRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRestY = dot( vec4( position, 1. ), uRest );');
      let f = 'varying float vRestY; uniform float uWet, uWetY; uniform sampler2D uDetail; float humanWet;\n' + s.fragmentShader;
      f = f.replace('#include <map_fragment>', `#include <map_fragment>
        humanWet = uWet * smoothstep( uWetY + .05, uWetY - .03, vRestY + .02 * sin( vRestY * 90. + vMapUv.x * 160. ) );
        diffuseColor.rgb *= mix( 1., ${sss ? '.86' : '.52'}, humanWet );`);
      f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, ' + (sss ? '.24' : '.36') + ', humanWet );');
      if (detail) f = f.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', `{ vec2 d = texture2D( uDetail, vNormalMapUv * ${scale.toFixed(1)} ).xy * 2. - 1.; mapN.xy = mapN.xy * normalScale + d * ${amount.toFixed(3)}; }`));
      // light that enters skin comes out a little further round the edge, red first; cloth has fine fibres that catch grazing light
      const fn = sss ? `
        void RE_Direct_Human( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
          RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
          float d = dot( geometryNormal, directLight.direction ); vec3 w = vec3( .20, .075, .045 ), k = max( vec3( 0. ), ( d + w ) / ( 1. + w ) ) - max( d, 0. );
          reflectedLight.directDiffuse += max( k, vec3( 0. ) ) * directLight.color * BRDF_Lambert( material.diffuseColor ); }` : `
        void RE_Direct_Human( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
          RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
          float r = pow( 1. - saturate( dot( geometryNormal, geometryViewDir ) ), 4. ) * saturate( dot( geometryNormal, directLight.direction ) * .7 + .3 );
          reflectedLight.directDiffuse += r * ${fuzz.toFixed(2)} * directLight.color * BRDF_Lambert( material.diffuseColor ); }`;
      f = f.replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + fn + '\n#undef RE_Direct\n#define RE_Direct RE_Direct_Human\n');
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => 'human-' + name; return m;
  };
  const set = (c, n, o) => ({ map: c, normalMap: n, roughnessMap: o, metalnessMap: o, aoMap: o, roughness: 1, metalness: 1 });
  const cover = ctx.quality.msaa > 0;
  const mats = {
    skin: make('skin', { ...set(sc, sn, so), normalScale: new THREE.Vector2(.6, .6) }, { detail: pores, scale: 17, amount: .16, sss: true }),
    cloth: make('cloth', { ...set(cc, cn, co) }, { detail: weave, scale: 52, amount: .34, fuzz: 1.1 }),
    gear: make('gear', { ...set(gc, gn, go) }, { detail: weave, scale: 46, amount: .16, fuzz: .7 }),
    cards: new THREE.MeshStandardMaterial({ map: hair, roughness: .62, metalness: 0, side: THREE.DoubleSide, alphaTest: cover ? .35 : .5, alphaToCoverage: cover, fog: true }),
    eyes: new THREE.MeshStandardMaterial({ map: eye, roughness: .06, metalness: 0, fog: true })
  };
  // the same surfaces, invisible to the eye but still throwing a shadow: head and hat in first person
  mats.ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }); mats.stone = new THREE.MeshStandardMaterial({ color: 0x77705f, roughness: .85, fog: true });
  return { mats, u };
}
