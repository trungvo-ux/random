# Moth Radio

A radio on a windowsill at night. Turn the big dial through static to stations from places that do not exist: twelve stations
composed live by code, plus a thirteenth song that exists only where two of them overlap. Moths come to the light and interfere.

- Every station is a pure function from a phrase number to notes (`js/stations.js`). The phrase number comes from the wall clock, so
  broadcasts carry on when nobody is listening. Programmes change with your local time; announcers notice how long you have stayed.
- Skerry Light (46.5) and The Snow (52) are two halves of one tune, in the same tempo and key. Halfway between, the gaps close and a cello joins.
- The numbers the lighthouse reads out are the scale degrees of the notes it is about to play.
- The Lamp Service needs a moth on the aerial: hold the pointer still until one lands on it, then carry it over slowly.
  Keyboard: focus the aerial and press Enter. The last station needs the aerial bent.
- Hold a preset key to store. Dim the light and the moths go home.

## How it works
`bake/bake.c` is a small path tracer that photographs the radio twice, once in moonlight and once lit only by its own dial. The page mixes
the two plates in linear light, so the light knob, dial tint, knob rotation and key travel are real renders. `bake/bake.sh` rebuilds `img/`.

| file | what |
| --- | --- |
| `js/theory.js`, `js/stations.js` | chords, voice leading, notation; the music |
| `js/dsp.js`, `js/voice.js` | struck and plucked sounds, rooms; announcers read text as babble with matching prosody |
| `js/radio.js`, `js/tuning.js` | receiver, patches, static; reception curve. Only audible stations are synthesised |
| `js/scripts.js` | announcers, programmes, schedule |
| `js/scene.js`, `js/worlds.js`, `js/moths.js` | plates and shader; the pictures in the dial; generated moths |
| `js/main.js` | controls, physics, captions, logbook |

## Checks
`node --test test/*.test.mjs` for composition, tuning, schedule and voice. From the repo root:
`node tools/shot.mjs moth-radio/dev/audio.html --steps moth-radio/dev/audio.mjs` renders every station offline and checks level, clipping, silence and
that no two sound alike. `dev/live.mjs` measures the finished signal; `dev/flow.mjs`, `dev/worlds.mjs`, `dev/phone.mjs` drive the page (use `index.html#bench`).
