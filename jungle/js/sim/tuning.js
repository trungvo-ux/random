// Every number that decides how the game feels, in metres and seconds. Change them here, not in the logic.
export const STEP = 1 / 60;

export const PLAYER = {
  radius: .3, crouch: 1.1, walk: 2.2, run: 5.2, swim: 1.35, swimDepth: 1.25, climb: .95,
  accel: 11, accelRun: 6.5, accelSwim: 4, eye: { stand: 1.64, crouch: .98, swim: 1.42 },
  runSeconds: 7, restSeconds: 6.5, restDelay: .8, windedUntil: .3,
  stride: { crouch: .58, walk: .78, run: 1.3 }, stones: 5, startStones: 3
};

// How far a footstep carries: gait x surface. The surface matters less the harder the foot lands.
export const NOISE = {
  gait: { crouch: 3.1, walk: 10, run: 26 }, bite: { crouch: 1, walk: .85, run: .6 },
  surface: { moss: .62, mud: .78, dirt: .9, rock: 1, wood: 1.08, litter: 1.22, water: 1.4 },
  brush: 3, twig: 17, twigCrouch: 9, stone: 18, stoneWater: 20, swim: 7, swimSoft: 4, take: 7, fit: 9, crank: 24, engine: 80
};
export const stepRadius = (gait, surface, effort = 1) => NOISE.gait[gait] * NOISE.surface[surface] ** NOISE.bite[gait] * (.5 + .5 * effort);

export const SPECIES = {
  // see: metres in good light. hear: multiplies the radius of a noise. fill: how fast suspicion rises
  jaguar:   { mask: 'cat', see: 27, hear: 1.12, fill: 1, cone: 1, walk: 1.15, look: 1.8, search: 2.4, chase: 6.5, tired: 4.5, puff: 9, accel: 7, turn: 2.6, turnChase: 6, eye: .72, radius: .48, reach: 1.9, grace: 1 },
  panther:  { mask: 'panther', see: 30, hear: .95, fill: 1, cone: 1.1, walk: 1.2, look: 1.7, search: 2.3, chase: 6.9, tired: 4.4, puff: 7, accel: 8, turn: 2.8, turnChase: 6.4, eye: .7, radius: .45, reach: 1.9, grace: .85 },
  caiman:   { mask: 'caiman', see: 14, hear: .55, splash: 1.9, fill: .9, cone: 1.2, walk: .8, look: 1.5, search: 1.4, chase: 6.2, tired: 2, puff: 2.6, accel: 9, turn: 1.6, turnChase: 3.4, eye: .28, radius: .5, reach: 2, grace: .8 },
  anaconda: { mask: 'snake', see: 4, hear: .5, maxHear: 11, fill: 1, cone: 3, walk: .5, look: .75, search: .7, chase: 1.7, tired: 1.2, puff: 8, accel: 3, turn: 1.4, turnChase: 2.2, eye: .3, radius: .4, reach: 2.5, grace: .75 }
};
export const AWARE = { curious: .3, investigate: .6, forget: .055, noiseCap: .86 };

export const DIFFICULTY = {
  Explorer: { hear: .8, fill: .66, grace: 1.45, chase: .9 },
  Stalked:  { hear: 1, fill: 1, grace: 1, chase: 1 }
};
export const CAUGHT_SECONDS = 2.6, ENGINE_SECONDS = 8, HOLD = { take: 1, fit: 1.3, crank: 1.4 };
// Thrown stones stay where they stop. Pick one up from this close; in water deeper than `sinks` it is gone.
export const THROWN = { reach: 1.5, sinks: .6, keep: 40 };
// Falling off things, and what the six places change. roar: share of a noise the falls swallow, full to roarFull metres, gone at roarEnd.
export const FALL = { drop: .45, gravity: 15, land: 5, perMetre: 7, soft: .6 };
export const PLACE = { roar: .85, roarFull: 17, roarEnd: 32, trunkHush: .2, lookout: 4, sack: 10, near: 70 };
export const THUNDER = { cover: 5, mask: .8, rain: .34 };
