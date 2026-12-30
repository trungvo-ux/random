# House rules for every project in this repo

The audience is a design engineer who lives for micro-interactions: springs, detents, squash, sound, the tiny things. They asked to be
surprised. The bar is a finished indie release, not a demo. Reject the first idea if it is the expected one.

**Page rules** (each project is published as a sandboxed static page):
- `index.html` plus relative files. Plain readable HTML, CSS and ES modules. No build, no minifying, no framework, no dependencies.
- `<!DOCTYPE html>`, width=device-width viewport, a `<title>`, then `<meta name="claude:search" content="two to four plain sentences on what the page is and what you do in it">`.
- Blocked: alert/confirm/prompt, downloads, window.open, eval, any network call except Google Fonts stylesheets. Vibration and speech may be missing. localStorage may throw: wrap it.
- Audio is WebAudio synthesis only, created or resumed on the first user gesture, with a visible mute button. Never clip: master gain plus compressor.
- Keep session state across hot reloads: `window.claude?.hot?.snapshot(() => state)`, and boot with `window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {})`.
- Works at 360 px wide with touch, at 1440 px with mouse, and with keyboard alone (visible focus, real roles, 44 px targets, inputs at 16 px or larger). `prefers-reduced-motion` keeps the piece meaningful without large movement.
- No horizontal overflow. No console errors.

**Taste**: commit to one palette taken from the subject, in flat fields that reach the edges. Characterful type from Google Fonts with
fallbacks. Avoid: cream with serif and rust, black with neon or amber, purple gradients, glassmorphism, emoji as icons, monospace
eyebrows, 01/02/03 labels, tracked capitals, bordered card grids, instructions paragraphs. Teach by letting people touch things.
Copy is short, dry, specific, funny where it can be. No em dashes in copy.

**Process**: edit only your own folder. Run and LOOK at it: `node tools/shot.mjs yourfolder/ --steps steps.mjs --out name` (read the header
of that file) writes to `.shots/`; open the PNGs with the Read tool. Look on desktop and at 390x844 with `--touch`. Interact, take shots
mid-motion, criticise your own work like a hard-nosed art director, fix, repeat. Put logic that can be tested without a DOM in its own module, with a few
`node --test` tests in `yourfolder/test/`. Write a short `README.md` (what it is, how it works, files). Do not commit or push: the lead does that.
Do not start sub-agents. Aim to finish within about 40 minutes. End with a brief honest report: what works, what you verified, what is weak.

**Shared machine**: several people work here at once. Never delete files in `.shots/` you did not create; prefix yours with your project name. Name
tests `*.test.mjs`. Keep each browser script under a minute. Look at `ninety-nine/`, `ease-peaks/`, `click-foundry/` and `feral/` for the level of finish expected,
and make yours look like none of them.
