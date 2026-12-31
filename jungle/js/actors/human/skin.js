// Materials for the player character: three baked atlases, close-up detail normals, wrapped light through skin, and a waterline that darkens what has been wet.
import * as THREE from 'three';

export async function loadMaterials(ctx) {
  const t = (n, o) => ctx.tex(`human/${n}.webp`, o), srgb = { srgb: true }, rep = { repeat: true };
  const [sc, sn, so, cc, cn, co, gc, gn, go, hair, eye, weave, pores, crumple] = await Promise.all([t('skin_col', srgb), t('skin_nor'), t('skin_orm'), t('cloth_col', srgb), t('cloth_nor'), t('cloth_orm'), t('gear_col', srgb), t('gear_nor'), t('gear_orm'), t('hair', srgb), t('eye', srgb), t('weave', rep), t('pores', rep), t('crumple', rep)]);
  const u = { uRain: { value: 0 }, uWet: { value: 0 }, uWetY: { value: 0 }, uRest: { value: new THREE.Vector4(0, 1, 0, 0) } }; // uRest turns the stored position into bind-pose height
  const make = (name, p, { detail, scale = 1, amount = 0, sss = false, fuzz = 0, folds = 0, arms = false } = {}) => {
    const m = new THREE.MeshStandardMaterial({ fog: true, ...p }); m.name = 'human-' + name; if (name !== 'skin') { m.side = THREE.DoubleSide; m.shadowSide = THREE.BackSide; } // clothes have an inside: your own collar is open when you look down it
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u, { uDetail: { value: detail }, uCrumple: { value: crumple } });
      s.vertexShader = 'varying float vRestY; uniform vec4 uRest;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRestY = dot( vec4( position, 1. ), uRest );');
      let f = 'varying float vRestY; uniform float uRain, uWet, uWetY; uniform sampler2D uDetail, uCrumple; float humanWet, humanCloth; vec3 humanFold;\n' + s.fragmentShader;
      // rain wets everything a little; the river soaks what went under. Water darkens cloth and leaves it matt: only leather, metal and skin take a shine
      f = f.replace('#include <map_fragment>', `#include <map_fragment>
        humanWet = max( uRain * .8, uWet * smoothstep( uWetY + .05, uWetY - .03, vRestY + .02 * sin( vRestY * 90. + vMapUv.x * 160. ) ) );
        vec4 orm0 = texture2D( roughnessMap, vRoughnessMapUv ); humanFold = texture2D( uCrumple, vMapUv * ${arms ? '5.0' : '7.0'} ).xyz; float tone2 = texture2D( uCrumple, vMapUv.yx * 2.3 + .37 ).z;
        humanCloth = ${sss ? '0.' : `max( smoothstep( .60, .72, orm0.g ), smoothstep( 1.68, 1.70, vRestY ) * smoothstep( .5, .6, orm0.g ) ) * ( 1. - smoothstep( .1, .3, orm0.b ) )`};
        ${sss ? `float lum = dot( diffuseColor.rgb, vec3( .3, .59, .11 ) ); diffuseColor.rgb = mix( vec3( lum ), diffuseColor.rgb, ${arms ? '.66' : '.80'} ) * ${arms ? 'vec3( .80, .79, .80 )' : 'vec3( .92 )'};
        ${arms ? '' : 'diffuseColor.rgb *= mix( .55 + .5 * humanFold.z, 1., smoothstep( .10, .27, lum ) );'} ${arms ? `float dirt = smoothstep( .48, .78, tone2 ) * .62 + smoothstep( .46, .76, humanFold.z ) * .34; diffuseColor.rgb *= .80 + .40 * humanFold.z; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .075, .052, .034 ), min( dirt, .75 ) );` : ''}
        diffuseColor.rgb *= mix( 1., .86, humanWet );` : `
        float yarn = texture2D( uDetail, vMapUv * ${(scale * .24).toFixed(1)} ).x + texture2D( uDetail, vMapUv * ${(scale * .24).toFixed(1)} ).y - 1.;
        diffuseColor.rgb *= mix( .62 + .55 * tone2, clamp( 1. + ( humanFold.z - .5 ) * .9 + ( tone2 - .5 ) * 1.1 + yarn * .8, .45, 1.5 ), humanCloth );
        diffuseColor.rgb = mix( mix( vec3( dot( diffuseColor.rgb, vec3( .3, .59, .11 ) ) ), diffuseColor.rgb, .75 ) * .78, diffuseColor.rgb, max( humanCloth, smoothstep( .1, .3, orm0.b ) ) );
        diffuseColor.rgb *= mix( 1., mix( .72, .48, humanCloth ), humanWet );`}`);
      f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${sss ? `roughnessFactor = mix( roughnessFactor${arms ? ' + .10 + dirt * .3' : ''}, .34, humanWet * .8 );${arms ? '' : ' roughnessFactor = mix( .9, roughnessFactor, smoothstep( .10, .27, lum ) );'}` : 'roughnessFactor = mix( mix( max( roughnessFactor + .08, .60 ), .48, humanWet ), max( .90 - .12 * humanWet, .78 ), humanCloth );'}`);
      // fibres scatter what they mirror: cloth keeps a fraction of the reflection, at grazing angles too
      if (!sss) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n { float keep = mix( .6, .22, humanCloth ); material.specularColor *= keep; material.specularColorBlended *= keep; material.specularF90 *= mix( .45, .12, humanCloth ); }');
      if (detail) f = f.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', `{ vec2 d = texture2D( uDetail, vNormalMapUv * ${scale.toFixed(1)} ).xy * 2. - 1.; ${sss ? '' : `d = d * .6 + ( texture2D( uDetail, vNormalMapUv * ${(scale * .24).toFixed(1)} ).xy * 2. - 1. );`} mapN.xy = mapN.xy * normalScale + d * ${amount.toFixed(3)}${folds ? ` + ( humanFold.xy * 2. - 1. ) * ${folds.toFixed(2)}${sss ? '' : ' * humanCloth'}` : ''}; }`));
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
      if (name !== 'skin') f = f.replace('#include <color_fragment>', '#include <color_fragment>\n if ( ! gl_FrontFacing ) diffuseColor.rgb *= .22;');
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => 'human-' + name; return m;
  };
  const set = (c, n, o) => ({ map: c, normalMap: n, roughnessMap: o, metalnessMap: o, aoMap: o, roughness: 1, metalness: 1 });
  const cover = ctx.quality.msaa > 0;
  const mats = {
    skin: make('skin', { ...set(sc, sn, so), normalScale: new THREE.Vector2(.6, .6) }, { detail: pores, scale: 17, amount: .16, sss: true }),
    arms: make('arms', { ...set(sc, sn, so), normalScale: new THREE.Vector2(.95, .95) }, { detail: pores, scale: 17, amount: .15, sss: true, folds: .06, arms: true }),
    cloth: make('cloth', { ...set(cc, cn, co), normalScale: new THREE.Vector2(.78, .78) }, { detail: weave, scale: 52, amount: .30, fuzz: .8, folds: .55 }),
    gear: make('gear', { ...set(gc, gn, go), normalScale: new THREE.Vector2(.75, .75) }, { detail: weave, scale: 46, amount: .18, fuzz: .6, folds: .4 }),
    cards: new THREE.MeshStandardMaterial({ map: hair, roughness: .62, metalness: 0, side: THREE.DoubleSide, alphaTest: cover ? .35 : .5, alphaToCoverage: cover, fog: true }),
    eyes: new THREE.MeshStandardMaterial({ map: eye, roughness: .06, metalness: 0, fog: true })
  };
  // the same surfaces, invisible to the eye but still throwing a shadow: head and hat in first person
  mats.ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }); mats.stone = new THREE.MeshStandardMaterial({ color: 0x77705f, roughness: .85, fog: true });
  return { mats, u };
}
