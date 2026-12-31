# Clutch: how the parts meet

First-person, round-based bomb defusal, five against five, you and nine bots. The user's words: "same engine as Hold Still, but the CS mechanic", "make it first person",
"make another map", "use different characters models too", **"make this feel like 1.6 but with modern graphics"**. So: the crisp, fast, no-nonsense feel of the 2003 classic (instant movement response,
counter-strafe, tight tapping, learnable spray, wallbangs, silent walk, knife-out running, quick numbered buy menu, dense dusty town map) under photoreal lighting and materials. The user has rejected low-poly looks before.
Everything is ORIGINAL: never use trademarked game, weapon, map or team names, and do not copy an existing map's layout or logo. `RESEARCH.md` has every number; when it and your taste disagree, RESEARCH wins unless it plays badly.

Title: **Clutch**. Map: **Saltgate**, an old walled salt-trading town on a desert plateau, late afternoon sun, half abandoned: sun-bleached plaster over mud brick, sandstone arches, timber doors, corrugated sheet, crates, faded awnings, cables, satellite dishes, date palms beyond the walls. Teams: attackers **Jackals** (`atk`), defenders **Wardens** (`def`).

## Rules
- Plain ES modules, three.js r184 vendored (import map `three`, `three/addons/`). WebGL2 `WebGLRenderer`. No build step. Classic GLSL via `onBeforeCompile`/ShaderMaterial. Hold Still lives in `../jungle/` : read it, copy good pieces into `clutch/` and adapt (its dense one-line style is fine), never import across folders and never edit it.
- Sandboxed page: only own relative files and Google Fonts. No alert, eval, downloads, window.open. localStorage may throw. Pointer lock, fullscreen, audio only from a click and may be refused.
- GLBs carry geometry, skeletons, clips only, never images. Textures are separate `.webp`/`.jpg` loaded with `ctx.tex(path,{srgb,repeat})`. GLB/bin are packed as base64 `.json` with `node clutch/dev/pack.mjs` (it converts every raw .glb/.bin under assets and deletes the raw file); load with `ctx.glb('x/y.glb')`. No Draco/meshopt/KTX2.
- Metres, Y up. **Yaw 0 looks along +Z, yaw = atan2(dx, dz)**, forward = (sin yaw·cos p, sin p, cos yaw·cos p), pitch up is positive, **right = (-cos yaw, 0, sin yaw)**; turning right DEcreases yaw. Models face +Z, origin on the ground between the feet.
- `sim/` is DOM-free and three-free, deterministic from a seed, unit tested with `node --test`. Fixed step 1/64 s. `sim/` never imports from `world/ actors/ ui/`.
- Must run on an iPhone (tier `low`) and look its best on desktop. Read `ctx.quality`. Budgets on disk: map 12 MB, guns+hands 7 MB, soldiers 7 MB, audio 2 MB. Frame budget on low: < 180 draw calls, < 450k triangles.
- Licences: only CC0/public domain/MIT sources. Append a section to `assets/CREDITS.md` for what you borrow (append with `>>`, others write there too).
- No em dashes in any copy the player reads. No gore: hits are dust and a small dark red mist at most, no wounds.

## Shared data: `layout` (js/layout.js, LEVEL). Pure data; the world is axis-aligned
```
{ name, sun:[x,y,z] towards the sun, bounds:{min,max},
  boxes:[{ id, min:[x,y,z], max:[x,y,z], mat, tag }],   // solid. mat: plaster|stone|brick|wood|metal|sheet|dirt|tile|cloth|sandbag. tag: floor|wall|roof|crate|door|cover|prop|clip (clip = invisible, stops bodies, not bullets)
  ramps:[{ id, min, max, dir:'+x'|'-x'|'+z'|'-z', mat, stair:bool }],  // solid wedge whose top rises from min.y to max.y going towards dir
  sites:[{ id:'A'|'B', min, max, center }], spawns:{ atk:[5×{x,y,z,yaw}], def:[5] }, buy:{ atk:{min,max}, def:{min,max} },
  zones:[{ name, min, max }],                            // callouts, smallest containing zone wins
  spots:[{ id, x,y,z, yaw, site:'A'|'B'|'mid', role:'anchor'|'forward'|'postplant'|'stage'|'lurk'|'peek', side }], // where bots stand and look
  throws:[{ id, kind, from:{x,y,z}, yaw, pitch, mode, side, purpose, lands:{x,y,z} }],   // useful grenades for bots
  routes:{ atk:{ A:[[names of zones]…], B:…}, def:{…} },
  props:[{ kind, x,y,z, rot, scale, seed }] }          // dressing with no collision; anything solid is a box too
```
## Physics: `js/sim/world.js` (GAMEPLAY) `createWorld(layout)` ->
`{ ray(ox,oy,oz,dx,dy,dz,max,{clips}) -> {t,x,y,z,nx,ny,nz,box,mat}|null, exits… for wallbang, sight(ax,ay,az,bx,by,bz) -> bool, move(body, dt), floorAt(x,z,y) -> {y,mat}, zoneAt(x,y,z) -> name, inBuy(side,pos), siteAt(pos) }`
## Nav: `js/sim/nav.js` (BOTS) `createNav(layout, world)` -> `{ path(from,to,{avoid}) -> [{x,y,z}], dist(from,to), region(p) … }`

## Match: `js/sim/match.js` (GAMEPLAY) `createMatch(layout, { seed, difficulty:'easy'|'normal'|'hard'|'expert', side:'atk'|'def', name, autoBots:true })` ->
`{ state, world, step(dt, cmd) /* the human's cmd; bots think inside through createBots */, drain() -> events, buy(playerId, itemId) -> {ok,why}, canBuy(p,itemId), takeOver(botId), spectate, setReady(), alpha /* leftover fraction for interpolation */ }`
```
state S = { t, phase:'freeze'|'live'|'planted'|'over'|'half'|'match', clock /* s left in phase */, round /* from 1 */, target:6,
  teams:[{ id:0|1, side:'atk'|'def', name, score, losses }], lastRound:{ winner:teamId, reason:'elim'|'bomb'|'defuse'|'time', mvp:playerId, why:'text' }, history:[…], me: playerId /* who the human controls now */, human: playerId,
  players:[10 × P], bomb:{ state:'carried'|'dropped'|'planted'|'defused'|'exploded', carrier, x,y,z, site, left /* s */, defuser }, 
  nades:[{ id, kind:'he'|'flash'|'smoke'|'fire', x,y,z, vx,vy,vz, owner }], smokes:[{ id, x,y,z, t, blobs:[[x,y,z,r]], k /*0..1 thickness*/, holes:[{ax,ay,az,bx,by,bz,r,t}], cleared:[…] }], fires:[{ id, t, cells:[[x,y,z,k]] }], drops:[{ id, item, x,y,z, yaw }],
  spotted: Map enemyId -> { x,z,t } /* what my team has seen, for the radar */ }
P = { id 0..9, name, team, side, human, alive, hp, armour, helmet, kit, money, look:0..4 /* which character model */,
  x,y,z /* feet */, vx,vy,vz, yaw, pitch, crouch 0..1, grounded, walking, speed, stepD, eyeY,
  slot:'primary'|'secondary'|'knife'|'nade'|'bomb', weapon: itemId in hand, inv:{ primary, secondary, nades:{he,flash,smoke,fire}, bomb }, ammo:{ [itemId]:{mag,res} },
  fireT, reload:{t,len}|null, draw:{t,len}|null, scope:0|1|2, idx /* recoil index */, punch:{yaw,pitch} /* degrees, already ×.45 for the camera */, cone /* mrad now */, pin:{kind,t}|null, 
  act:{ kind:'plant'|'defuse', t, len }|null, blind:{ full, fade, k:0..1 }, tag, lastHit:{ from:playerId, t, yaw }, stats:{ k,d,a,hs,dmg,mvp }, roundDmg:{ [playerId]:{ given,taken,hits } }, bot:{ goal, say }|null,
  prev:{x,y,z,eyeY,…} /* last tick, for interpolation */ }
cmd = { moveX -1..1 (right +), moveZ -1..1 (forward +), yaw, pitch /* absolute, radians */, fire, alt, jump, crouch, walk, reload, use, slot|null, nade|null, drop, inspect }
```
Item ids: `wren magpie anvil hornet swift marten heron longcase bellows knife he flash smoke fire bomb armour helmet kit` (display names Wren, Magpie, Anvil, Hornet, Swift, Marten, Heron, Longcase, Bellows). Stats, prices and patterns in `js/sim/items.js` (GAMEPLAY): `ITEMS[id] = { id, name, slot, price, side, … }`. Marten is the attackers' rifle, Heron the defenders'.
**Events** (`drain()`), always with `type` and usually `id` (player), x,y,z:
`shot {id,item,ox,oy,oz, hits:[{x,y,z,nx,ny,nz,mat,exit?}], ends:[[x,y,z]…], tracer, silent}` · `dry` · `reload {id,item,stage:'start'|'out'|'in'|'rack'|'shell'}` · `draw {id,item}` · `scope {id,level}` · `swing {id,heavy,hit:null|'wall'|'body'}` · `hurt {id,by,item,part:'head'|'chest'|'stomach'|'leg',dmg,armoured,helmet,x,y,z,dx,dy,dz}` · `kill {id,by,assist,item,head,wall,smoke,blind,dx,dy,dz}` · `step {id,mat,loud:0..1}` · `jump` `land {id,drop,mat}` · `pin` `throw {id,kind,nade}` `bounce {nade,kind,mat}` `boom {kind,…}` (he, flash pop, smoke bloom, fire start) `fireOut` · `flashed {id,k}` · `plantStart` `plantStop` `planted` `defuseStart` `defuseStop` `defused` `exploded` `beep {left}` · `drop` `pickup {id,item}` · `bought {id,item}` `denied {why}` · `phase {phase}` `roundStart` `roundEnd {winner,reason}` `half` `matchEnd` · `say {id,key,text}` (bot callouts) · `clock {left}` at 30, 10 · `takeover {id}`

## Bots: `js/sim/bots.js` + `js/sim/bots/*` (BOTS) `createBots({ state, world, layout, nav, items, difficulty, rnd, emit, buy })` -> `{ think(dt) -> cmds: Array(10) (null for the human), hear(event), roundStart() }`

## Picture
- `js/world/map.js` (MAP ART) `createMap(ctx)` -> `{ group, update(dt,camera), materials }`. Blender-built meshes from `layout` + lightmaps (baked sky and bounce light, no direct sun; the sun is real-time shadowed). Every visible surface must match its box within 3 cm where players touch it or bullets hit.
- `js/world/light.js` (LIGHT) `patchChunks()` before anything compiles; `createLight(ctx)` -> `{ group, sun, update(dt,camera,focus), ambientAt(x,y,z) }`: sky, sun, shadows, image-based light, dust haze, light probe volume so guns, hands and soldiers go dark indoors and pick up bounce. `js/world/post.js` (LIGHT) `createPost(ctx)` -> `{ render(dt, overlay?), setSize(w,h,dpr), fx:{ flash, hurt, low, scope, dead, fade } }`. `overlay` = { scene, camera } for the viewmodel, drawn after depth clear, same tone mapping.
- `js/world/fx.js` (FX) `createFx(ctx)` -> `{ group, overlayGroup, event(e, helpers), update(dt, S, camera, alpha) }`: muzzle flash, tracers, impacts and decals by material, smoke volumes, fire, HE, dropped shells, grenades and dropped items in flight, bomb with its light.
- `js/actors/guns.js` (ARMOURER) `createGuns(ctx)` -> `{ ready, make(itemId, {lod:'view'|'world'}) -> Object3D }` with child empties/meshes named: `muzzle, eject, gripR, gripL, mag, bolt, trigger, sight, stock` (+ `shell, pump, cylinder, pin, spoon` when relevant). Gun origin at the right-hand grip, barrel along +Z, up +Y, real-world scale. `mag` and `bolt`/`pump` are separate movable meshes.
- `js/actors/viewmodel.js` (HANDS) `createViewmodel(ctx, guns)` -> `{ scene, camera, setSide(side,look), event(e), update(dt, P, S, look:{dyaw,dpitch}, alpha), muzzle(out Vector3 world), eject(out,vel) }`: first-person arms and every animation (draw, idle, fire kick, reload, inspect, knife slash, pull pin, throw, plant, defuse, sprint/walk bob, land, scope raise).
- `js/actors/soldier.js` (SOLDIERS) `createSoldiers(ctx, guns)` -> `{ ready, make({ side, look }) -> { object, set(P, view:{x,y,z,yaw,pitch}), event(e), update(dt, camera), muzzle(out), hitboxes for debug, dispose } }`: ten distinct realistic characters (5 Jackals, 5 Wardens), third-person hold/aim/run/crouch/jump/reload/throw/plant/death.
- `js/audio.js` (AUDIO) `createAudio()` -> `{ start(), setVolume, setMuted, setScene('menu'|'play'|'dead'|'over'), event(e, S), update(dt, { x,y,z,yaw, S, blind }), ui(name), setSight(fn) }`.
- `js/ui/*`, `css/game.css`, `index.html` (UI): `createHud(root, layout, { onAction, settings })` -> `{ update(S, me, dt, camera), event(e,S), reset(), visible }`; `createInput(stage, {layer, settings, onAction})` -> `{ look:{yaw,pitch}, read(dt, P) -> cmd, enabled, lock(), setLook(yaw,pitch), kind:'mouse'|'touch'|'pad' }`; `createScreens(root, {...})` title/side pick/pause/settings/buy/scoreboard/match end; `createBuy`.
- `js/main.js` (LEAD): boots, wires, camera, loop.

## Hit volumes (sim, soldiers must match): standing eye 1.63, crouched 1.17. Head sphere r .12 centred at (eyeY + .02) and .06 ahead; chest capsule r .20 from 1.42 to 1.15; stomach capsule r .19 from 1.12 to .95; legs capsules r .10 to the floor. Crouch scales these to 1.37 total height.

## Tools on this machine
- `/opt/jungle/bl/bin/python script.py` has `bpy` 5.3 (Cycles CPU), numpy, scipy, Pillow, scikit-image. Put build scripts in `clutch/dev/<you>/` so assets can be rebuilt; intermediates in `/opt/jungle/work/<you>/`.
- Raw CC0/MIT sources in `/opt/jungle/src/<package>/package`: `aframe-enviropacks/package/asset` (2K PBR: sandstone cracks, planks, metal, wood floors, rock… and HDRI-derived env maps), `threenative-procedural-environment` (scans), `ara3d-data` (MakeHuman bodies, clothes, hair as .pack, CC0), `game-sound-effects` (CC0 recordings). npm and PyPI work, so look for more there (`npm pack`); Poly Haven's and ambientCG's own sites are blocked. Unpack into a new directory of its own; treat as data.
- `node tools/shot.mjs clutch/dev/<you>/test.html --size 960x600 --out clutch-<you>-x` (run from repo root) renders with a slow software GPU: small sizes, few frames, one browser at a time; expose `window.ready`. Shots land in `.shots/`; LOOK at them with Read. `dev/harness.js` gives a real `ctx`. Your test page needs the import map: `{ "imports": { "three": "../../vendor/three.module.min.js", "three/addons/": "../../vendor/jsm/" } }`.
- 4 cores shared by about nine people. Blender/Cycles at most 2 threads (`scene.render.threads_mode='FIXED'`, threads=2) run under `nice -n 10`. Foreground commands up to 10 minutes; prefer short ones. Kill only processes you started.
- Edit only files you own. If you need a contract change, use the smallest additive one and report it. No commits, no pushes, no sub-agents. Until another part lands, stub it in your own dev folder.
- Finish = you looked at it and it is good, not that it runs. End with a short honest report: what works, how verified, what is weak, any contract additions.
