# FX hooks: what other parts need to know

## For LIGHT (post.js)
Smoke and every see-through particle are drawn by FX *after* the opaque world, because they fade softly against scene depth. Please:
1. Give `main` a readable `depthTexture` on EVERY tier (low too): `main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType)`, Nearest filters. Leave `resolveDepthBuffer` at its default (true).
2. Right after the world render into `main` and BEFORE the viewmodel overlay (and before bloom):
   `ctx.fx?.composite?.(renderer, main, main.depthTexture, camera);`
   It blends straight into `main` (HDR linear, premultiplied), leaves depth untouched, and is a no-op costing nothing when there is nothing to draw. It handles MSAA and non-MSAA targets, so the overlay may be rendered into `main` afterwards with `autoClear = false`.
   It restores the render target to `main`, autoClear and viewport. It uses no lights and no shadows.
3. Order: world, contact shade + sun shafts (`mAir`), **this call**, gun overlay, bloom. Then nothing hidden is outlined through smoke.

**The exact patch** (tested as `dev/fx/post-dev.js`, which is post.js plus these two lines):
- line `const main = ...`: drop the `if (full)` in front of `{ main.depthTexture = new THREE.DepthTexture(...) ... }`
- directly above `if (overlay?.scene && overlay.camera) {`: `ctx.fx?.composite?.(renderer, main, main.depthTexture, camera);`

Without it there is no smoke, dust, fire, tracer or spark at all: only decals, brass, dropped things and the first-person flash are ordinary scene objects.

## For LEAD (main.js)
    const fx = ctx.fx = createFx(ctx); scene.add(fx.group); viewmodel.scene.add(fx.overlayGroup);
    fx.setWorld(match.world); fx.setGuns(guns);          // any order, any time; simple shapes until guns land
    await fx.ready; fx.prewarm(renderer, camera);        // compiles everything once
    fx.event(e, helpers);  fx.update(dt, S, camera, alpha, helpers);
`helpers` (all optional): `{ S, me, firstPerson, viewmodel, muzzle(id, out) -> bool, eject(id, out, vel) -> bool }`. `me` = id seen in first person (or -1); `muzzle`/`eject` = third-person positions from soldiers.

Smoke needs no more than `S.smokes` (blobs, k, t, holes, cleared). `ctx.fx` must be set before the first `post.render`. Call `fx.clear()` when leaving a match; `roundStart` does it by itself.
FX lights everything through `ctx.light` (ambientAt, sunAt, pulse) and LIGHT_PARS, so create the light first, then `createFx`.

## Looking at it
`dev/fx/run.sh dev/fx/<steps>.mjs <name> <low|high> 460x290 3` from anywhere (use full path to steps from the repo root: `clutch/dev/fx/fire.mjs`). smoke1, cut, vis (sight test against the simulation), hits, guns, fire, bomb, front, perf, play (a bot match in first person). Textures: `bake.py`.
