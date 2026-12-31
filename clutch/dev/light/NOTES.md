# LIGHT: what the other parts need to know

**Units.** three's own: a DirectionalLight colour is irradiance E, a lit matte surface shows `albedo * E / PI`.

| light | value (linear) |
|---|---|
| sun direction | `layout.sun` normalised (towards the sun) |
| sun E, facing it | **(15.5, 12.9, 9.3)** (Blender sun strength 15.5, colour (1, .832, .60), angle 1.2 degrees; was 13 in the first note, a bake made with that is close enough) |
| sky radiance by elevation | 0°: (1.15,1.15,1.15) · 15°: (.80,1.00,1.35) · 45°: (.42,.68,1.22) · 90°: (.28,.52,1.08), linear in between (Blender World, strength 1). Below the horizon: (.35,.27,.18) |

## MAP ART: lightmaps
- Put the baked picture in `material.lightMap` (`texture.channel = 1` for the second UV set). **That alone is the flag**: any material with a `lightMap`
  gets sky + bounce from it and NOTHING from the probe volume or environment diffuse. You still get the real-time sun, its shadows, environment gloss
  (dimmed by the lightmap's brightness), fog. No lightMap = lit by the probe volume, so untextured or unfinished meshes still look right.
- If the bake lives somewhere else (vertex colours) and you add it yourself: `material.defines.BAKED = 1` switches the probes off too.
  `userData.baked` is not read. `aoMap` works as usual (indirect only), do not use it for the same shade the lightmap already holds.
- Bake `DIFFUSE` without colour (`use_pass_color=False`), as the sum of two bakes: (a) World only, direct + indirect, (b) Sun only, **indirect only**.
  The sum L is `E / PI`. Store `clamp(L / RANGE)` as an ordinary sRGB-encoded webp, then
  `m.lightMap = await ctx.tex(path, { srgb: true }); m.lightMap.channel = 1; m.lightMapIntensity = Math.PI * RANGE;` RANGE 2.5 is about right.
  Same numbers as the probes, so soldiers and walls agree. No need to lift dark rooms yourself: a small fill is added in the shader.
- No three lights in the map, no `scene.environment` of your own, no AmbientLight/HemisphereLight.
- **Static shadows**: `castShadow = true` on everything that should cast (walls, awnings, crates; alphaTest cut-outs work). The lead calls
  `light.bakeShadows(map.group)` once after loading: it is drawn a single time into a big map and castShadow is then switched off, so it costs nothing afterwards.
  Something that really moves: `mesh.userData.dynamic = true` and it stays in the per-frame map. Until bakeShadows is called the plain layout boxes cast.
  Both faces are drawn, so single-sided and paper-thin geometry casts too.
- `receiveShadow` = also receive the shadows of moving things. Static shade reaches everything regardless.

## Everyone
- The sun is NOT read from the scene's lights. Every standard/physical/lambert/phong/toon material, in ANY scene (the viewmodel's too), gets sun, shadow,
  probes and fog by world position, from global uniforms. DirectionalLights in a scene are ignored once `patchChunks()` ran. PointLights work, but adding
  or removing one recompiles every shader: use `light.pulse()` instead.
- `light.pulse(x, y, z, { color:[r,g,b], power, radius, time })`: a short light (muzzle flash, blast, spark). Two at once, newest wins, no recompile, lights the gun as well.
- `light.ambientAt(x,y,z, out?)` -> `{ r,g,b (mean irradiance), lum, sky 0..1 }`. `light.sunAt(x,y,z)` -> true when sunlit (against layout boxes).
- Own ShaderMaterial that wants the same air: `import { lightUniforms, LIGHT_PARS } from './light.js'`, spread `...lightUniforms()` in uniforms and use in GLSL
  `clFog(vec3 col, vec3 viewPos)`, `clStatic(vec3 world)` (sun 0..1), `clProbe(vec3 world, vec3 normal)` (irradiance), `clSunE()` (sun irradiance),
  `clWorld(vec3 viewPos)`. LIGHT_PARS works in both vertex and fragment shaders. With `fog: true` the standard fog chunks do it.
- Dynamic casters: soldiers, thrown grenades, dropped guns `castShadow = true`. Viewmodel: castShadow off, its scene needs no lights, no environment (post fills it in).
- Soldiers and guns: MeshStandardMaterial with sensible roughness is all it takes. Use `envMapIntensity` ~1.
- `light.setBodies([{x,y,z}...])` each frame with the feet of everyone alive (not the viewer): the six nearest shade the ground they stand on, so nobody floats in the shade. Cheap, all tiers.
