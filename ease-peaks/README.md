# Ease Peaks

A CSS easing curve editor where the curve is a ski slope. Left to right is time, downhill is progress, and the top edge of the snow is the exact curve. Skiers ride it with real gravity, friction and momentum, so a wall at the end of ease-in knocks people over because it is a wall.

- Drag the **leave** and **land** flags (or focus them and use arrows, Shift for bigger steps).
- Drag the **sun** for duration, 80 to 2000 ms. Longer means later in the day.
- The map holds ten named runs. **Trampoline** is a spring: one flag sits at the bottom of the first overshoot, and the value becomes `linear()` with stiffness and damping alongside.
- The yellow sign takes pasted values: a keyword, `cubic-bezier(...)` four numbers, or a whole transition with its duration (not `linear()`). Copy gives `400ms cubic-bezier(...)`.
- **Leave a ghost** pins the curve and its duration for comparison. Each racer runs on its own duration, and their times show at the finish when they differ. Swap trades places.
- **Test ride** moves a toast, menu, modal and toggle with real CSS transitions using the value on the sign. The yellow racer crosses in the true duration; the other skiers are on their own time.

## Files
- `js/ease.js` bezier, spring, `linear()`, parsing, the runs. `js/ski.js` snow springs, skier physics, lift line. `js/advice.js` curve measurements, guidance, remarks. All pure, tested.
- `js/backdrop.js`, `js/mountain.js`, `js/folk.js`, `js/palette.js` drawing. `js/sound.js` synthesis. `js/main.js` state, input, loop.
- Tests: `node --test ease-peaks/test/*.test.mjs`
