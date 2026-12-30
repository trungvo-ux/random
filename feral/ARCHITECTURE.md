# Feral: a wildlife reserve for interface components

UI components went wild. They live in a meadow as animals: the toggle is a glossy slug with an eye on its knob, the slider
a snake with a bead sliding along its back. They still work, and **operating them controls the world**:

| Control | Effect on the reserve |
|---|---|
| toggle | day / night |
| slider | wind strength |
| checkbox | flowers open / close |
| button | throws seed; animals come to eat |
| radio | weather: clear, rain, snow |
| spinner | flick it: time runs fast while it spins (it never finishes loading) |
| stepper | number of butterflies, 0 to 9 |
| input | the word you type is grown into the grass, readable from the camera |

Pick two up and drop one on the other: they lay an egg, and the hybrid has one parent's control with the other's gait and
a blend of motion genes. Every creature's motion is one real spring, and the field guide exports it as a working component.

## Look
Toy-like 3D diorama. Creatures are the brightest things on screen: glossy, saturated "system colour" plastic or enamel with
soft clearcoat highlights and large expressive eyes. The land is quieter: dense soft grass, warm sun, long soft shadows, haze
that melts the edge of the land into the sky. Day: warm low sun, grass from deep green roots to yellow-lime tips, sky pale
aqua to peach. Night: deep teal-indigo, moonlight, creatures softly self-lit, fireflies. It must look like a finished
indie game, never like default three.js.

## Scale, axes, camera
1 unit = one average creature's body length is about 1.6 units, height about 1. Y up. The land is a gentle dome, radius `R = 16`.
The camera looks from +Z/up towards the origin, FOV 30, about 26 units away, pitch about 32°. Creatures face **+Z** at rotation 0.

## Modules (ES modules, no build step, `three` from the import map to `./vendor/three.module.min.js`; no other dependencies)
- `spring.js`, `genome.js`: done, read them first. Do not change them; report problems.
- `world.js` (World agent)
```js
export const R = 16;
export function createWorld({ scene, renderer, camera, quality /* 0 low, 1 high */ }) => {
  heightAt(x, z),                  // land height
  update(dt, t, env, actors),      // env below; actors: [{x, z, r}] things that press the grass down
  burst(kind, pos, opts),          // 'dust' | 'heart' | 'spark' | 'crumb' | 'shell' | 'splash' particles, pos Vector3
  setWord(str),                    // grow a word (A–Z 0–9 space, up to 10) into the grass, '' clears; animates in along its strokes
  groundMeshes,                    // raycast targets for pointer → land
  setQuality(q),
}
// env = { night: 0..1 (already eased), wind: 0..1, bloom: 0..1 (eased), weather: 'clear'|'rain'|'snow', butterflies: int 0..9,
//         timeScale: 1..8, pointer: Vector3|null (cursor on the land; grass parts around it) }
```
  World owns lights, fog, sky, tone mapping values, shadows, grass, flowers, rocks, trees at the edge, weather, butterflies, fireflies.
- `creature.js` (Creature agent)
```js
export function createCreature(genome) => {
  group, genome, radius, height,
  setGenome(g),                    // live retune: colours, size, spring. Called on every slider tick, so be cheap
  update(dt, t, ctx),              // ctx = { look: Vector3|null (world point the eyes follow), speed: 0..1, turn: -1..1, night: 0..1, held: bool,
                                   //         vel: Vector3 (carry velocity, for dangling), mood: 'calm'|'curious'|'scared'|'asleep'|'hungry'|'love' }
  control: { value, set(v), press(), drag(dx /* -1..1 of full travel */), range }, // set() animates using the creature's spring; no events
  poke(), land(),                  // squash impulses: tapped, dropped on the ground
  emote(kind),                     // '!' | 'heart' | 'zzz' | '?' small pop above the head
  highlight(b),                    // hovered / keyboard focus ring on the ground
  dispose(),
}
// Every mesh has userData.creature = the creature, and userData.part = 'control' | 'body'.
// Values: toggle bool, checkbox bool, slider 0..1, radio 0..2, stepper 0..9, input string (shown on its body), button press count, spinner spin speed 0..1 (decays by itself inside update; expose it as value)
export function createEgg(genomeA, genomeB) => { group, update(dt, t), tap() /* returns cracks 1..3, 3 = hatch */, dispose() }
```
  The caller moves and turns `group`; the creature only animates itself inside it (feet on local y = 0).
- `guide.js` + `exporter.js` + `css/style.css` (Guide agent)
```js
export function createGuide(root, handlers) => {
  show(genome, { value }), hide(), setValue(v), // specimen card
  say(text, { hold }),             // nature-documentary caption, bottom centre, one at a time
  setCensus({ count, kinds, total }), setPairing(bool), setMuted(bool),
}
// handlers: onTune(genome), onOperate(value), onPair(), onRelease(), onClose(), onMute(), onReset()
// exporter.js: export function exportComponent(genome) => { html, css, js, react }; export function mount(host, genome) => { set(v), destroy() }
```
- `main.js`, `brain.js`, `audio.js`, `lines.js`, `banner.js` (integrator, not yours)

## Rules
Edit only your own files. Test with a page of your own in `feral/dev/` and `node tools/shot.mjs feral/dev/yours.html` (headless software
GL is slow, so judge pictures, not frame rate; pass `--steps`). LOOK at your screenshots and iterate until they are beautiful. Target 60 fps on a
laptop: at most ~120 draw calls in the world, ~14 per creature, shared geometry, no per-frame allocation. Respect
`matchMedia('(prefers-reduced-motion: reduce)')` where it applies. No external requests except Google Fonts. No git commits: the integrator commits.
