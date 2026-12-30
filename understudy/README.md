# Understudy

A miniature paper theatre that performs your hand. Drag a motion on the stage and the company repeats it with your timing, each in character. Then take the motion home as code.

- **Perform**: drag, touch, or focus the stage and hold arrow keys (speed ramps up, coasts on release). Enter starts and stops a take, Space replays, Escape abandons.
- **Cast**: ham (velocity lead, wind-up, spring at damping 0.3), shy (0.26 s late, overdamped, stops 7% short), professional (one fitted spring), drunk (lag plus slow noise), chorus (three copies, 0.13 s apart). Floor dots are equal time steps.
- **Rail**: red sandbags trim, the knot stretches time, the yellow disc scrubs, Steady hand smooths.
- **Two-hander**: the current take becomes part one and plays while you record part two.
- **Take it home**: CSS keyframes with a fitted `linear()`, `offset-path`, separate x and y, or scale; a fitted spring with its error; Web Animations code. The preview runs the exact CSS shown.
  A shaky take is steadied before fitting (it says so); Fussiness at full keeps every tremble.
- **Rope** beside the stage: curtain and next act (four). **Posters**: saved in localStorage.

## Files
Pure and tested: `js/motion.js` (resample, smooth, features, spring fit, linear fit), `js/cast.js` (actors), `js/lines.js` (direction), `js/exporter.js` (code), `js/takes.js` (four opening takes, generated, not recorded).
Stage: `js/puppets.js` (verlet limbs, springs), `js/curtain.js` (cloth), `js/scenery.js` (paper flats), `js/theatre.js` (light, audience), `js/audio.js` (synth pit), `js/app.js` (everything else).

`node --test test/*.test.mjs`
