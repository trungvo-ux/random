# Eastbound

Race seven rivals from downtown San Francisco to Oakland over the Bay Bridge. True scale: 11.4 km, about three minutes.

Run it: serve this folder with any static server and open `index.html`. No build step. Tests: `node --test "test/*.test.mjs"`.

Controls: W A S D or arrows, Space drift, C view, hold R to rewind, V look back, M sound, Esc pause. Gamepad and touch work too.

## How it is put together
- `js/track.js` the real road line; `js/sim.js` the whole race as plain numbers at 120 steps a second (no graphics, so it can be tested)
- `js/world.js` ground, buildings, bridges, water; `js/sky.js` light and weather; `js/cars.js` vehicles; `js/post.js` motion blur, bloom, tone
- `js/main.js` cameras, mirrors, reflections, menus; `js/hud.js`, `js/input.js`, `js/audio.js`, `js/fx.js`
- `dev/` rebuilds the map, textures and car models. Not needed to play.

## One liberty
Real eastbound traffic on the west span runs on the lower deck. You drive on the upper deck here, because that is where the view is.
