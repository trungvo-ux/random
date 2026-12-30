# Say What You Mean

A blank page. Type a word, press Enter, and it behaves like what it means. HEAVY dents the floor, CAT pushes things off the edge while looking at you, UNDO really does. Drag, throw, tap, shake or stretch anything.

Phrases read left to right: `very heavy balloon`, `sleepy cat`, `two shy eggs`, `not happy`, `ice on fire`, `cat and balloon` (tied together), `red frog`. Commas separate words. BROOM clears the page. "Copy the words" gives you the scene as text; paste it back to rebuild it.

## How it works
- `js/world.js` position-based solver, six substeps a frame. A word is one rigid block, a chain of sprung letters, or loose letters. Every letter collides with the hull of its own outline. Temperature, damp, fire, frost, glue, iron and buoyancy are properties of letters and pass between whatever touches, so most combinations are not scripted.
- `js/words.js` the dictionary: 130 odd entries, each a few props and hooks. Adjectives also modify the next word. `MANNERS` are for words it does not know.
- `js/lexicon.js` about 1,400 synonyms, opposites, names. `js/parse.js` modifiers, plurals, negation, endings, and guessing character from the sound of unknown words.
- `js/type.js` outlines, hulls, optical spacing, lockups. `js/draw.js` canvas. `js/sound.js` WebAudio synthesis. `js/place.js` puts parsed words in a world. `js/main.js` input.

Keyboard: just type. With nothing typed, up and down choose a word (it is read out), Enter pokes it, left and right throw it.

Tests: `node --test "say/test/*.test.mjs"` (a bit over a minute; it runs every pair of words for ten seconds).

## Type
Gasoek One, copyright 2022 The Gasoek Project Authors (github.com/JAMO-TYPEFACE/Gasoek), SIL Open Font License 1.1, see `font/OFL.txt`. Outlines were extracted once with `tools/extract-font.cjs` into `js/glyphs.js`.
