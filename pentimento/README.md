# Pentimento

Two filthy paintings on an easel. Clean them by hand, read the log you did not write, and decide whether to dissolve a good picture to reach the older one under it. The museum label is written from what you did: six endings per canvas.

Tools: brush, swab (it fills up, turn it), gel (lifts one layer, any layer), scalpel (later overpaint, in flakes), UV torch, inpainting, raking lamp. Mouse, touch, or keyboard: focus the painting, arrows move, space works, 1 to 7 pick a tool, R turns the swab.

## How it works
- `js/painter.js` paints a flat guide with about 17,000 bristled WebGL2 strokes, in five passes from big brush to small, into a colour and a height texture.
- `js/goose.js`, `js/lemons.js` are the compositions: upper, upper with later "improvements", lower. Oddities in the upper picture sit where something is in the lower one.
- `js/chem.js` (pure) the layer sheet: dirt, varnish, overpaint, upper, varnish between, lower, plus gel, heat and fills. Scrubbing heats bare paint: warning first, damage later.
- `js/regions.js`, `js/story.js`, `js/save.js` (pure) what is visible, what the log says and which label you get, packed saves (about 20 KB).
- `js/render.js` lights it all: weave, craquelure, gloss, gel, ultraviolet.
- `js/kit.js`, `js/sound.js`, `js/main.js` the tools, the noises, the hands.

Tests: `node --test pentimento/test/*.test.mjs`. `dev/` has a proof viewer for the paintings, screenshot steps, and a pacing check.
