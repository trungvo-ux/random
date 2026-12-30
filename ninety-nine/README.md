# 99%

A five minute story told by a progress bar that finds out what happens to progress bars at 100 percent.
There are no menus and no choices on screen. You push it, hold it, drag it back, stroke it, tap it, type at it, resize
the window, leave the tab, or do nothing, and it carries on either way.

## How it ends (spoilers)

At 99% it stops and waits for about 25 seconds. What your hands do then decides the ending. How you treated it earlier
decides what it says, how it takes a push, and what it does if you do nothing.

- **Held.** Press and hold the bar. (Or be kind or quiet earlier and simply stay.)
- **Circle.** Push it to the right. A pushy player needs one push, anyone else needs three.
- **Open.** Grab the thin line at the end of the track and pull it right. Making the window wider works too.
- **Night.** Never touch it, or keep leaving the tab. Touching it later wakes it at 99%.

It remembers the ending. Each one changes the next visit, and a second Held visit finishes a sentence from the first.

It answers what you do, but each answer makes the next one rarer, and it waits until the line on screen can be read. Watching
takes about five and a half minutes, busy hands four to six and a half. Touching it while it is still pretending to load starts the story early.

## Keyboard

Left and right pull and push. Space holds. Up strokes. Enter taps. Tab moves to the end line, where right pulls it
(Shift+Right does the same from anywhere).

## Files

- `js/story.js` every line and beat, as data with conditions
- `js/engine.js` the story machine. Pure: events in, effects out, state is plain JSON
- `js/body.js` the soft body: spring centre line, thickness wave, sloshing front edge, poses, outlines
- `js/hands.js` pointer gestures. `js/voice.js` sound. `js/palette.js` colour worlds. `js/memory.js` localStorage
- `js/main.js` puts them on the page
- `test/` run with `node --test test/*.test.mjs`

## Dev parameters

`?beat=name` starts at a beat (loading notice curious read scared bargain game after honest ninetynine last held circle
opening open stillopen night stillnight wake). `?speed=8` runs faster. `?as=gentle|pushy|patient|absent` fakes a history.
`?fresh=1` forgets earlier visits.
