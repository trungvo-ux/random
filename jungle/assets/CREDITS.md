# Credits

## Audio (`assets/audio/`, `js/audio/`)

All recordings are **CC0 1.0**, taken from the npm package `game-sound-effects` 0.2.6 (https://github.com/ChrisWu132/game-sfx). Its LICENSE says "The sounds in public/sounds are CC0 1.0, not MIT"; its README and `more-sounds.json` give the origin of each file, repeated here. They were cut, denoised, repitched, layered and looped by `dev/audio/build.py`. None of the package's code is used.

- **Kenney** (https://kenney.nl), CC0: impact-sounds: footstep_concrete_001, footstep_concrete_002, footstep_concrete_003, footstep_concrete_004, footstep_grass_000, footstep_grass_001, footstep_grass_002, footstep_grass_004, footstep_snow_000, footstep_snow_001, footstep_snow_002, footstep_snow_003, footstep_snow_004, footstep_wood_000, footstep_wood_001, footstep_wood_003, impactPlank_medium_000, impactPunch_heavy_000, impactPunch_heavy_001, impactPunch_medium_000, impactPunch_medium_001, impactSoft_heavy_000, impactSoft_heavy_002, impactSoft_medium_000, impactSoft_medium_001, impactSoft_medium_002, impactSoft_medium_003, impactWood_medium_000, impactWood_medium_001, impactWood_medium_003; interface-sounds: tick_001; rpg-audio: cloth1, cloth2, cloth3, cloth4, clothBelt2, creak1, dropLeather, footstep00, footstep01, footstep02, footstep03, footstep04, footstep05, footstep06, footstep07, footstep08, footstep09, handleSmallLeather, handleSmallLeather2, metalClick, metalLatch; ui-audio: click1, switch1.
- **OpenGameArt** (https://opengameart.org), CC0, by original pack: 100-cc0-metal-and-wood-sfx (wood_chop-2, wood_chop-4); 100-cc0-sfx (splash-2, splash-5); 100-cc0-sfx-2 (thunder-1, water_flow-2); 20-rustles-dry-leaves (leaves-2, leaves-3, leaves-4, leaves-5); 40-cc0-water-splash-slime-sfx (bubbles-1, water_flow-1); 58-random-sound-effects (chain-1, clap-2); 6-short-water-splashes (splash-1); 7-eating-crunches (eat-2); 75-cc0-breaking-falling-hit-sfx (wood_chop-3, wood_chop-5); 80-cc0-creature-sfx (breath-1); 80-cc0-creture-sfx-2 (roar-4); 80-cc0-rpg-sfx (squish-2); amb-rain-loop-1 (rain-1); ambient-bird-sounds (forest-1); bird-chirping-sounds (bird-5); breathing-tired (breath-3); cricket-sounds (crickets-2); crunch-sounds-cucumber (eat-4); fantasy-sound-effects-tinysized-sfx (twig_snap-1, twig_snap-2); forest-bird-sounds (bird-1, bird-2, bird-3, bird-4); frog-croaks (frog-1, frog-2, frog-3, frog-4); heartbeat-sounds (heartbeat-2); monster-or-beast-sounds (roar-1, roar-2, roar-3); skippy-fish-water-sound-collection (splash-4); sound-effects-pack (zipper-1); squish-sounds-effects (squish-1, squish-3, squish-4, squish-5); steam-release-sounds (hiss-1, hiss-2, hiss-3); swishes-sound-pack (whoosh-2, whoosh-5); tiny-naval-battle-sounds-set (splash-3); various-sound-effects-0 (leaves-1, swim-1, wing_flap-2).
- **Freesound** through FSD50K, CC0: drip-2 by Spring_Tide (https://freesound.org/s/259499/); drip-3 by jodybruchon (https://freesound.org/s/433887/); monkey-1 by sethlind (https://freesound.org/s/332724/); owl-1 by howebzar (https://freesound.org/s/415153/); pig-2 by JarredGibb (https://freesound.org/s/233171/); pig-3 by JarredGibb (https://freesound.org/s/233175/); pig-4 by JarredGibb (https://freesound.org/s/233176/).
- Synthesised for this game, no source recording: throat model under the cat and caiman calls, outboard engine, thunder tail (`dev/audio/build.py`); forest impulse response, wind, insect shimmer, low tension bed (`js/audio/synth.js`).

## Flora (`assets/flora/`)

Every plant, trunk, log and branch card was modelled and painted for this game by the scripts in `dev/flora/` (`atlas.py` leaves, `clusters.py` branch cards, `bark.py`, `plants.py`, `trees.py`). Photographic sources, all from **Poly Haven** (https://polyhaven.com), **CC0 1.0**:

- `bark_brown_02` (2K set): giant bark. `jolcham_oak_bark_01`: mossy trunks, fig, logs and lianas. `tree_bark_03`: canopy tree bark. `palm_bark`: colour under the hand-made palm rings.
- `island_tree_01` and `shrub_01` leaf cut-outs: three of the leaves in `leaf-c.webp`, also seen in the branch cards.
- The other leaves, the fronds, the moss and the palm rings are procedural, with no source image.

## Reptiles (caiman, anaconda)
Original work, nothing borrowed. Sculpted as distance fields and baked by the scripts in `dev/reptiles/`; animation is code in `js/actors/reptile/`.
Rebuild with `/opt/jungle/bl/bin/python`: `caiman_mesh.py`, then `caiman_build.py`; `anaconda_build.py`. The scripts need numba (BSD) and xatlas (MIT) from PyPI, installed to `/opt/jungle/rept/py`; neither ships with the game.

## Ground, water, sky, props
- `tex/litter_*`, `tex/moss_*`: baked in `dev/ground/bake_ground.py` from CC0 leaf photographs (Poly Haven `island_tree_01`, `shrub_01`, `shrub_02`, `jacaranda_tree`, `fern_02`; ambientCG `LeafSet012`), recoloured and piled in a height buffer. CC0.
- `tex/dirt_*`: the same bake over Poly Haven `rock_05`. CC0.
- `tex/rock_*`: Poly Haven `mossy_rock`, regraded. CC0.
- `tex/backdrop`: far-forest silhouettes drawn in code (`dev/ground/bake_backdrop.py`).
- `tex/wood_*`: Poly Haven `rough_wood`. CC0. `tex/alu_*`: ambientCG `Metal009` with added wear. CC0.
- `tex/env.bin`: light from the CC0 `forest` panorama (npm package `@pmndrs/assets`, licence CC0-1.0), sun removed, tinted. `tex/gobo.webp`: canopy light mask baked from the CC0 leaves above.
- `tex/skin_*`, `tex/canvas_*`, `tex/water_n`, `tex/tracks`: made in code for this game.
- `props/rocks.glb`, `props/props.glb`: modelled in code for this game (`dev/ground/build_rocks.py`, `build_props.py`). `props/steps`, `falls`, `trunk`, `hut`, `old`: the same, `dev/ground/build_places.py`.

## Big cats (jaguar, panther)
Original work, nothing borrowed: no scans, photographs or existing models. The animal is sculpted as a distance field, its coat painted in object space and its hard parts built by the scripts in `dev/cats/` (`all.sh` rebuilds everything); all movement is code in `js/actors/cat/motion.js`. Tools used: Blender's Python module, NumPy, SciPy, scikit-image, Pillow; none ships with the game.

## Player character (assets/human)
- Body, face, skin, eyes, hair, brows, lashes, shoes, shirt and trousers base: MakeHuman, CC0 1.0 (Data Collection AB, Joel Palmius, Jonas Hauquier), through the npm packages `ara3d-data` 1.4.0 (CC0) and `ara3d` 0.34.0 (MIT, Joshua Olatunde).
- Skeleton weights: MakeHuman, CC0, same packages. The two falls (`dieF`, `dieB`) in `clips.json` are ara3d clips, MIT.
- Walk, walk back, run in `clips.json`: motion capture, retargeted by ara3d. The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. Free to use in products; the motion data itself may not be resold on its own.
- Rucksack, bedroll, boots' shafts and laces, hat, belt, pockets, cuffs, canteen, knife, all baked textures, the low stalk, throw, stoop, wading, swimming and struggle: made for this project (`dev/human/`).
