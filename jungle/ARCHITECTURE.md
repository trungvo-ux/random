# Jungle: how the parts meet

A photoreal 3D stealth game in the browser. You are an adventurer whose plane went down. Three parts are scattered in the jungle; bring them to
the boat and leave. Big animals live between you and them. They hunt by sight and, above all, by sound: make a noise and they come to look. If one
reaches you, it eats you. First person or third person, switchable any time. Minimap top left. Think Hitman, with teeth.

**The one thing the user has asked for twice: it must look REAL. "Best graphics", "super realistic", "no low poly models".** Every visible thing is
judged against a photograph of a rainforest. No faceted silhouettes, no flat-colour materials, no cartoon proportions, no obviously repeated cards.
But it also has to run on a phone, so spend triangles and pixels where the eye goes.

## Rules
- Plain ES modules, three.js r184 vendored in `vendor/` (import map: `three`, `three/addons/`). WebGL2 `WebGLRenderer`. No build step for the page. Classic GLSL via
  `onBeforeCompile` or ShaderMaterial, not TSL/WebGPU.
- The page runs in a sandboxed frame. Only its own relative files and Google Fonts load. Blocked: alert, eval, downloads, window.open. localStorage may throw. Pointer lock,
  fullscreen and audio only from a click and may be refused.
- **GLBs carry geometry, skeletons and clips only, never images.** Textures are separate `.webp`/`.jpg` files loaded with `ctx.tex()`. No Draco, meshopt or KTX2.
  Export with bpy: `export_image_format='NONE'`. Quantise if you can do it safely (KHR_mesh_quantization is fine); keep files small.
- Metres. Y up. Models face +Z with the origin on the ground between the feet. Yaw 0 looks along +Z; yaw = atan2(dx, dz).
- Materials: `MeshStandardMaterial`/`MeshPhysicalMaterial` with `fog: true`, patched through `onBeforeCompile` (and `customProgramCacheKey`). Do not replace the `fog_*`, `lights_*`
  or `shadowmap_*` chunks: the atmosphere module patches those globally (mist with sun in-scatter, dappled canopy light) before any material compiles, and everyone inherits it.
- Albedo stays physically plausible (leaves ~.05-.2 linear green, bark ~.05-.15). The post pass does exposure and tone mapping, so do not bake contrast in.
- Alpha-tested foliage: `alphaTest` ~.4-.5 plus `alphaToCoverage` when `ctx.quality.msaa > 0`. Never sorted transparency for leaves. Dilate colour under alpha so mips do not halo; preserve coverage in mips if you can.
- Everything reads `ctx.quality` (see `js/core/quality.js`) and `ctx.u` (shared uniforms, see `js/core/ctx.js`).
- Download budget (compressed files on disk): flora 9 MB, ground/water/sky/props 7 MB, cats 5 MB, reptiles 4 MB, human 4 MB, audio 1.5 MB.
- Licences: only CC0, public domain or MIT sources. Log every borrowed asset in `assets/CREDITS.md` (append your own section).

## Look
Early morning after rain. Low warm sun breaking through a high canopy into cool, humid blue-green mist. Wet leaves with sharp speculars, dark saturated earth, strong
depth layering: crisp near, hazy at 40 m, silhouettes beyond. Reference: BBC Planet Earth rainforest footage, Shadow of the Tomb Raider, Crysis.

## Modules (owner in brackets). `ctx` is from `js/core/ctx.js`
- `js/layout.js` [lead]: pure data. Heights, surfaces, trees, rocks, logs, thickets, trails, river, camps, spawns, `collide`, `sight`. Read it first. Do not edit; ask the lead.
- `js/world/flora.js` [flora]: `export async function createFlora(ctx)` -> `{ group, update(dt, camera, playerPos) }`. Every tree/log in the layout, plus undergrowth from `layout.undergrowthAt`, thickets, lianas, epiphytes, litter, canopy overhead.
- `js/world/ground.js` [ground]: `createGround(ctx)` -> `{ group, update(dt, camera) }`. Terrain, rocks, roots into soil, river water. Also `js/world/props.js`: `createProps(ctx)` -> `{ group, update(dt), setItemTaken(id), setBoatPart(id), items: {fuel, battery, prop: Object3D} }`: crash wreck at start, three camps, three pickups, the boat.
- `js/world/atmosphere.js` [ground]: `patchChunks()` (call before anything compiles) and `createAtmosphere(ctx)` -> `{ group, update(dt, camera, playerPos, weather), sun }`: sun + shadows that follow the player, sky, IBL, mist, god rays, rain, motes. `weather = { rain: 0..1, flash: 0..1, wind: 0..1 }`.
- `js/world/post.js` [ground]: `createPost(ctx)` -> `{ render(dt), setSize(w, h, dpr), fx: { danger: 0..1, hurt: 0..1, crouch: 0..1, focus: 0..1, fade: 0..1 } }`.
- `js/actors/cat.js` [cats]: `createCat(ctx, { species: 'jaguar' | 'panther', variant })` -> Actor.
- `js/actors/reptile.js` [reptiles]: `createReptile(ctx, { species: 'caiman' | 'anaconda' })` -> Actor.
- `js/actors/human.js` [human]: `createHuman(ctx)` -> Human.
- `js/sim/*.js` [game]: DOM-free simulation, unit tested. `js/ui/*.js`, `index.html`, `css/` [game].
- `js/audio.js` [audio]: `createAudio()` -> see below.
- `js/main.js` [lead]: boots, wires, runs the loop.

### Actor (animals)
```
{ object: Object3D,                       // lead adds it to the scene, sets position (ground) and rotation.y
  set({ speed, turn, state, look, pitch, roll }),  // m/s; rad/s; state: 'rest'|'walk'|'stalk'|'alert'|'investigate'|'chase'|'eat'|'swim'; look: Vector3|null world point for the head; ground slope
  strike(target: Vector3) -> seconds,     // pounce or lunge, returns the time of contact
  devour(),                               // looping feed pose after a kill
  update(dt, camera),                     // animates; feet must not slide: stride phase follows distance travelled
  head(out: Vector3) -> Vector3,          // world position of the eyes
  radius, height, dispose() }
```
### Human
```
{ object, set({ speed, turn, stance: 'stand'|'crouch'|'swim', moveX, moveZ, aim: 0..1, pitch, grounded }), throw() -> seconds until release, pickup() -> seconds, die(kind) , revive(),
  setView('first'|'third'),   // first: hide the head/hat, keep body and arms believable when looking down and around
  hand(out), eye(out),        // world positions
  update(dt, camera), radius: .3 }
```
### Audio
```
{ start() /* from a click */, setMuted(b), update(dt, { pos, yaw, exposure, danger, heart, rain, nearWater, underCanopy }),
  step({ surface, gait: 'crouch'|'walk'|'run', pos, own: bool }), rustle(pos, amount), twig(pos), splash(pos, amount), thunder(), throwWhoosh(), impact(pos, surface),
  animal(species, call: 'idle'|'alert'|'growl'|'roar'|'chase'|'bite', pos), ui(name), breath(level), setScene('menu'|'play'|'dead'|'won') }
```

## Tools on this machine
- Blender 5.2 as a Python module: `/opt/jungle/bl/bin/python script.py` with `import bpy` (numpy, scipy, Pillow, scikit-image also there; Cycles on CPU works). Keep build scripts in `dev/<you>/` so assets can be rebuilt.
- Raw sources in `/opt/jungle/src`: `scans/` (Poly Haven bark, leaf, fern cut-outs, CC0), `enviropack/package/asset` (Poly Haven 2K ground, rock, bark sets, CC0), `hdri/package/hdri/forest.exr.js` (CC0),
  `eztree` (MIT leaf sprigs), `human` (MakeHuman body, clothes, hair as packs, CC0), `human_mh` (MakeHuman JSON data incl. poses, skins), `sfx/package/public/sounds/opengameart` + `impact-sounds` (CC0 recordings). npm and PyPI work; Poly Haven's and ambientCG's own sites do not.
- `node tools/shot.mjs jungle/dev/<you>/test.html --size 960x600 --out jungle-<you>-x` renders in headless Chromium with a software GPU: slow, so test small sizes, few frames, one browser at a time, and expose `window.ready`.
  Shots land in `.shots/`; look at them with the Read tool. Make your own `dev/<you>/test.html` harness that imports your module with the real `ctx`, so you never wait for anyone.
- The machine has 4 cores shared by seven people. Cap Blender/Cycles at 2 threads and any one command at about a minute; split long bakes. Kill only processes you started.
- Edit only your own files. No commits or pushes. Do not start sub-agents.

## Second round: a bigger jungle (contract, owned by layout.js)
- `SIZE` is 500 (`HALF` 250). Nothing may assume 340/400/200; derive every extent from `layout.HALF` (the scenery runs to about HALF + 30).
- `layout.places`: six optional finds `{ id, name, x, z, r }`: `steps` (stone temple), `falls` (waterfall and pool), `trunk` (fallen giant across the river), `old` (one enormous tree, already in `layout.trees` with `old: true`), `hut` (stilt hut over the lagoon), `tail` (the plane's tail section). (x, z) is where the trail arrives; some have a levelled `pad`.
- `layout.fall` `{ x, z, r, dir, lip, h }`: the river's head. `dir` is the yaw the stream leaves by; the cliff is a horseshoe `lip` metres behind it, `h` high. `layout.lagoon` `{ x, z, r }`. Both lakes are inside `riverDist`, so depth, nav and the water mesh include them.
- `layout.decks`: built floors `{ id, x, z, rot, hx, hz, y0, y1, under, stair, surface }` (local +z along yaw `rot`; top slopes y0 → y1). `deckAt(x, z, y)`, `floorAt(x, z, y)` (what someone with feet at y stands on), `collide(x, z, r, skip, y)` (with y: may climb decks within .7 m; without: closed decks are walls). `rise(x, z, pad)`: low rocks and logs.
- `layout.edgeAt(x, z)`: metres to the end of the map. `state.player.lean` 0..1: pushing against it. `ui/edge.js` and `post.fx.edge` show it.
