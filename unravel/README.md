# Unravel

A full screen piece of knitting that says something, with a loose end. Pull it and the message comes undone stitch by stitch, and there is
another message knitted underneath. Type, and the needles rip back as far as the words differ and knit up again with the yarn you freed.

- **Pull** the end (or hold Enter on it; arrow up knits back). Further is faster, and it gathers pace while you keep at it: about twenty seconds a layer. Let go and the open loops wait.
- **Press** the fabric to part the stitches, drag to stretch it. **Tap the heap** to wind it into a ball.
- **Balls**: wool, silk (slips on after you let go), elastic (twangs), chenille (heavy, gives in clumps), tinsel. Drag one on, or tap.
- **Moth** eats a hole and the middle stitch ladders. **Crochet hook** hooks the ladder up and darns the hole in the wrong colours.
- **Label**: type anywhere to write the top layer. Turn it over to write the hidden layer. Copy gives a `KNIT-...` code holding both; paste it into the label (or anywhere) to load it.
  The hidden layer is only put in once there is something knitted on top of it.

## How it works

| file | |
|---|---|
| `js/topology.js` | which stitch frees next, open loops, ladders, mending order. Pure |
| `js/pattern.js` | font, layout, borders seeded by the words, at most two yarns a row. Pure |
| `js/code.js` | the shareable code: 6 bits a letter, scrambled, checksummed. Not encryption. Pure |
| `js/cloth.js` | the mass-spring grid. Pure |
| `js/strand.js` | loose yarn: Verlet rope on top of a settling heap, one stack. Pure |
| `js/materials.js` | the five yarns: colours and physics |
| `js/gl.js` | WebGL2: every stitch is a ribbon along a real loop path, bent by the cloth, shaded per pixel as plied yarn |
| `js/audio.js` | WebAudio synthesis |
| `js/main.js` | state, needles, pulling, input, frame loop |

Tests: `node --test unravel/test/*.mjs`. Dev scripts in `dev/` run with `node tools/shot.mjs "unravel/?manual" --steps unravel/dev/b.mjs`.
`?manual` stops the clock (`unravel.run(seconds)` advances it), `?sharp` stops the resolution dropping on slow machines.
