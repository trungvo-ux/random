# Storm in a Teacup

One cup of tea, full screen, that is also the sea. Drag in the tea to stir (hard enough and a cyclone forms), drag the jug
over the cup to pour, drag sugar, biscuit, teabag or paper boat in, press and hold on the tea or swipe across the cloth to
blow, tap the china, pull the handle to drink. The hem of the tablecloth reads out a shipping forecast measured from the water, and, until you have stirred and poured once, suggests both. Tap crew in the water to
rescue them; a boat lasts about twenty seconds in a full cyclone and bails while it goes down.

- `js/fluid.js` GPU stable fluids (velocity, vorticity confinement, pressure), a shallow wave equation riding on that pressure,
  four dyes (surface milk, deep milk, tannin, skin). `CPUFluid` is the same tea on the processor, used without float render targets.
- `js/shaders.js`, `render.js`, `geo.js`, `paint.js`, `gl.js` the picture: refraction to the painted cup floor, absorption, caustics,
  window reflection, milk self shadowing, steam layers. All geometry and china painting is generated.
- `js/world.js` spoon, boat, icebergs, island, monster, leaves, weather events. `main.js` hands, keys, loop, adaptive resolution. `audio.js` synthesis.
- Pure and tested: `weather.js` (thresholds, storm energy, cooling, measuring the readback), `forecast.js`, `boat.js` (righting arm,
  flooding, capsize), `biscuit.js`, `leaves.js` (stir log, signature, figure, fortune).

`node --test teacup/test/*.test.mjs`. From the repo root: `teacup/dev/go.sh storm,leaves out 390x844 --touch` photographs scenes
from `js/scenes.js`; `node tools/shot.mjs "teacup/?manual" --steps teacup/dev/play.mjs --out play` plays it with real input.
`?manual` stops the clock (`teacup.run(seconds)`, `teacup.scene('storm')`, `teacup.render()`); `?cpu` forces the fallback.
