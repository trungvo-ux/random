# Hold Still

A 3D stealth game in a rainforest. Your plane went down; the boat on the river is missing a fuel can, a battery and a propeller. Eight animals hunt by sound. If one reaches you, it eats you. First or third person.

- **Noise is the game.** Every step carries a real distance in metres (gait x ground). The string under the map plucks as loud as you are; the rings on the map are true to scale.
- **Hide** crouched in a thicket (hatched on the map). **Throw** a stone to send something elsewhere. **Run** under thunder: lightning warns you about two seconds ahead.
- **Suspicion fills**, it does not switch. The pale crescent around the centre is a thing wondering; three red claws is a thing that knows.
- Taking a part is a checkpoint. Thrown rocks stay where they stop, marked on the map, until you fetch them; deep water keeps them.

## Files
- `ARCHITECTURE.md` how the parts meet. `js/main.js` boots and wires. `js/layout.js` the jungle as data.
- `js/sim/` the game with the picture off: `game.js` (rules), `places.js` (what the six finds do), `animals.js` (minds), `nav.js` (paths), `tuning.js` (every number), `story.js` (what to say at the end).
- `js/ui/` `input.js` (keys, mouse, pad, thumbs), `hud.js`, `map.js` (the inked map), `screens.js`, `pack.js` (what you carry; the rocks are loose), `settings.js`, `spring.js`, `icons.js`. `css/game.css`.
- `js/world/`, `js/actors/`, `js/audio/` the picture, the animals and the sound.
- `test/` run `node --test test/*.test.mjs`. `bot.mjs` sneaks the whole route and wins.
- `dev/game/test.html` the full game seen flat from above, no renderer.

Phones get half-size pictures (`assets/m/`, made by `dev/phone.py`), drop each picture from memory once it is on the GPU, and keep your place if the page is closed. `?phone=1` pretends to be one.

Keys: WASD, mouse or arrows to look, Shift run, C crouch, Q hold and release to throw (or right mouse, then left), E take (or pick a thrown rock back up), Space or F listen, V eyes, M whole map, Z zoom the small one, I pack, N mute, Esc pause.
