# Feral

A wildlife reserve for interface components. Eight species of UI control live in a meadow as animals, and they still work:
the toggle turns day to night, the slider is the wind, the radio picks the weather, and whatever you type into the text
field grows in the grass. Pick one up and drop it on another to breed a hybrid (48 kinds exist). Tap an animal to tune its
spring and copy it as a working component. Sooner or later a cookie banner arrives.

Serve the repo root with any static server and open `/feral/`. Architecture and module contracts: `ARCHITECTURE.md`.

- `node --test feral/test/*.mjs`
- `node tools/shot.mjs "feral/?manual&q=0" --steps feral/dev/smoke.mjs` plays it with real pointer events
- `feral/dev/abuse.mjs` (same way, also with `--touch --size 390x844`) does everything a visitor should not, and checks for leaks
- `?q=0` low quality, `?q=1` high and never step down, `?banner` brings the banner early, `?manual` stops the clock (`feral.run(seconds)`)
