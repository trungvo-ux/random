# Click Foundry

Cast a click out of a real material, press it, reshape it, loop it, take it home as code.

- Tap a material to cast it. Hold one to pour it into the piece you have (the two marble, and so do their numbers).
- Press, flick, slide or throw the piece. A fast approach or quick drumming hits harder; drag the ball in the groove to push by hand.
- Drag the pink bump to change force and position. Pull the arrow handle to change size and mass.
- Shelf: A to K play it. Steps go hard, soft, off. Space presses the bench piece, Shift+Space slaps it.

## How it works

One recipe (`materials.js`) is turned by `derive()` into mass, stiffness, losses and a fundamental. `physics.js` integrates a single mass against a shaped force at 6 kHz and reports impacts with their speed. `synth.js` turns each impact into decaying modes: a contact time from material, mass and speed decides how many of them wake up. Material constants are real in order of magnitude, but pitch is compressed (a real 36 mm brass disc rings above most hearing) and losses include the housing.

| file | |
|---|---|
| `js/materials.js`, `physics.js`, `synth.js`, `catalogue.js`, `export.js` | no DOM, testable |
| `js/shader.js`, `render.js` | ray-marched distance field in WebGL2, renders only when something moves, lowers its resolution on slow machines and sharpens at rest |
| `js/flat.js` | paper cut-out version of every piece, for browsers without WebGL2 |
| `js/groove.js`, `shelf.js`, `audio.js`, `main.js` | the bench, shelf and loop |
| `dev/` | contact sheet, sound table, browser checks for `tools/shot.mjs` |

Tests: `node --test` in this folder. Every pair through OfflineAudioContext: `node tools/shot.mjs click-foundry/ --steps click-foundry/dev/verify.mjs`.

Loudness per material and mould is trimmed with the `dB` numbers in `materials.js`; `node dev/loud.mjs` prints the balance.
