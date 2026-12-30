# Cascade

Pinball where the ball is a `<div>`. Everything it hits applies a CSS declaration, and the declaration changes how it looks and how it
plays. The rule writes itself beside the table, struck through when overridden or worn off. When the ball drains (`display: none`, always the last
line) you get the final stylesheet to copy, and a one-line review.

Spell AUTO, spell MARGIN and drop F-L-E-X to light **Center a div**: get the ball into the box in the middle, through a door that opens and shuts, then nudge out the last few pixels.
Score is a specificity: inline, ids, classes, elements, one byte each, so 256 classes make an id (old browsers really did this).

The plunger has four detents, one per top lane: let go in the lit one for the skill shot.

**Keys**: Z and / (or arrows, or Shifts) flip, Space plunges, Up nudges, X and . nudge sideways, Enter picks up a `cursor: grab` ball (arrows move it), P pauses, M mutes.
**Touch**: hold to plunge, tap a half to flip, swipe up to nudge, drag a grabbable ball.

## Files
- `js/table.js` geometry as data. `js/physics.js` discs, squares, flippers: 240 Hz ticks cut into slices of under 3 units, plus a swept check
- `js/cascade.js` the declaration list, the stylesheet, the reviewer, the score. `js/game.js` rules. None of these touch the DOM
- `js/art.js` the painted playfield. `js/render.js` lamps, moving parts, glass. `js/audio.js` synthesis. `js/main.js` input, panels and the div itself
- `js/bot.js`, `dev/bot.mjs` a mediocre player used for tuning. `dev/*.mjs` screenshot scripts (open with `?dev`)
- `test/` run `node --test cascade/test/*.test.mjs`
