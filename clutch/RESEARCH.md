# CLUTCH: research and target numbers
Confidence tags: **[S]** found in a source this session (list at end). **[K]** recalled from published game data/engine code, not re-verified; treat as ±10%. **[C]** computed here. **[R]** our recommendation. Where nothing is tagged, read [R].
Use our own names only. Role ids below (`sidearm`, `atkRifle`...) are code ids; display names are suggestions.
**Scale: 1 Source unit = 0.0254 m** (so 250 u/s = 6.35 m/s; the eye at 64 u = 1.63 m). Angles in degrees, inaccuracy in milliradians (1 mrad = 1 cm at 10 m).
## 1. Movement
| Constant | Source | Ours |
|---|---|---|
| accelerate / friction / airaccelerate | 5.5 / 5.2 / 12 [K, given in brief] | same |
| stopspeed | 80 u/s | 2.03 m/s |
| gravity | 800 u/s² | 20.32 m/s² |
| jump impulse | 302 u/s [K] | 7.67 m/s → 1.45 m apex, 0.755 s airtime [C] |
| air wish-speed cap | 30 u/s [K] | 0.76 m/s (allows air-strafe, blocks air-dash) |
| hull | 32×32×72, crouch 54 [S] | 0.81 wide, 1.83 / 1.37 m tall; use a capsule r 0.38 |
| eye height | 64 / crouch 46 [S] | 1.63 / 1.17 m |
| step / max slope | 18 u / 45.6° [S] | 0.46 m / 45° |
| jump reach | 54 u, 65 crouch-jump [S] | 1.37 m, 1.65 m |

- Max speed = weapon speed × mode. Walk ×0.52, crouch ×0.34, scoped = own value [K]. Walk and crouch are **silent**.
- Knife 6.35, pistols 6.10, heavy pistol 5.84, SMG 6.10, defender rifle 5.72, attacker rifle 5.46, shotgun 5.59, bolt sniper 5.08 (scoped 2.54) m/s. [S for u/s except scoped, K]
- Crouch transition 0.15–0.2 s down and up. Spam fatigue: each crouch within 0.4 s slows the next by 25%, floor 40% rate, recovers in 1 s.
- Landing: speed ×0.75 decaying over 0.3 s, plus landing inaccuracy. Successive jumps within 0.5 s get impulse ×0.85. No auto-bhop; clamp ground speed to max.
- Tagging: on hit, speed multiplier drops to 0.5 (rifle/sniper), 0.65 (SMG/pistol), recovering linearly over 0.5 s. Do not stack below 0.4; bots and player get identical rules.
- Fall damage starts ~4.1 m drop [S 163 u]; landing noise for drops >1.2 m [S 47 u].
```js
// fixed step dt = 1/128 (1/64 acceptable). v, wish are horizontal vectors, wish normalised.
function groundMove(v, wish, max, dt){
  const s = v.length();
  if (s > 1e-4) v.multiplyScalar(Math.max(0, s - Math.max(s, 2.032)*5.2*dt) / s);   // friction FIRST
  if (wish.lengthSq() > 0){
    const add = max - v.dot(wish);
    if (add > 0) v.addScaledVector(wish, Math.min(add, 5.5*dt*Math.max(max, 6.35))); // accelerate
  }
}
function airMove(v, wish, max, dt){            // no friction
  const add = Math.min(max, 0.762) - v.dot(wish);
  if (add > 0) v.addScaledVector(wish, Math.min(add, 12*max*dt));
}                                              // vertical: vy -= g*dt/2 before AND after the move
```
Walk/crouch: pass the reduced `max` to the target, but use weapon max in the accel term scaled by the mode, else tiny steps feel instant. Slide along walls by removing the normal component, max 4 planes.
**Measured from that code at 128 Hz [C]** (use as unit tests, ±10 ms), attacker rifle at 5.46 m/s:
- 0 → 95% speed: 297 ms. Knife 445 ms.
- Release key: below 34% speed in **203 ms**, stopped in 383 ms.
- Counter-strafe (tap opposite): below 34% in **70 ms**, zero in 109 ms. Holding longer reverses you.
**Accuracy threshold: 34% of the weapon's max speed** [S], i.e. 1.86 m/s for the attacker rifle. Below it, movement adds zero inaccuracy. This 130 ms gap between release and counter-strafe *is* the skill mechanic; do not smooth velocity or add acceleration easing over it.
## 2. Guns
Prices, magazine and damage follow the genre's well-known values [K unless S]. dmg = base; AP = fraction of damage kept through armour; RM = damage multiplier per 12.7 m.
| id / suggested name | $ | dmg | AP | RM | rpm | mag/res | reload s | draw s | speed | kill $ |
|---|---|---|---|---|---|---|---|---|---|---|
| sidearm "Wren" (attack start) | 0 (200) | 30 | .47 | .85 | 400 | 20/120 | 2.2 | 1.0 | 6.10 | 300 |
| service "Magpie" (defend start) | 0 (200) | 35 | .505 | .91 | 352 | 12/24 | 2.2 | 1.0 | 6.10 | 300 |
| heavyPistol "Anvil" | 700 | 53 | .93 | .85 | 267 | 7/35 | 2.2 | 1.0 | 5.84 | 300 |
| budgetSmg "Hornet" | 1050 | 29 | .575 | .80 | 800 | 30/100 | 2.6 | 1.0 | 6.10 | 600 |
| smg "Swift" | 1250 | 26 | .60 | .87 | 857 [S] | 30/120 | 2.1 | 1.0 | 6.10 | 600 |
| atkRifle "Marten" | 2700 [S] | 36 | .775 | .98 | 600 [S] | 30/90 | 2.5 | 1.0 | 5.46 | 300 |
| dfnRifle "Heron" | 2900 [S] | 33 | .70 | .97 | 666 [S] | 30/90 | 3.1 | 1.1 | 5.72 | 300 |
| bolt "Longcase" | 4750 | 115 | .975 | .99 | 41 | 5/30 | 3.7 | 1.25 | 5.08 | 100 [S] |
| shotgun "Bellows" | 1050 | 26×9 | .50 | .70 | 68 | 8/32 | 0.5/shell | 1.0 | 5.59 | 900 [S] |
| knife | 0 | 40 light, 65 heavy; back 90 / 180 | .85 | – | 0.4 s / 1.0 s | – | – | 0.8 | 6.35 | 1500 [S] |

Knife reach 1.2 m light, 0.8 m heavy; "back" = attacker within 60° of the victim's rear. SMG, shotgun and knife kill rewards are the anti-snowball lever; keep them.
Reload commits ammo at ~75–80% of the duration; switching before that cancels it, after it keeps it. Knife → rifle quick-switch never shortens fire cooldown.
**Inaccuracy, mrad** (approximate; tune by feel, keep the ratios). penalty = added per shot; rec = seconds for 90% of the penalty to vanish.
| id | crouch | stand | +move (full run) | +jump | landing | penalty/shot | rec crouch/stand |
|---|---|---|---|---|---|---|---|
| sidearm | 4.2 | 5.6 | 12 | 90 | 20 | 14 | .27/.33 |
| service | 3.7 | 4.9 | 14 | 100 | 20 | 13 | .29/.35 |
| heavyPistol | 3.2 | 4.2 | 48 | 250 | 45 | 55 | .45/.65 |
| budgetSmg | 9 | 11 | 16 | 60 | 15 | 3.5 | .25/.32 |
| smg | 7 | 9 | 18 | 70 | 15 | 3.2 | .22/.28 |
| atkRifle | 4.8 | 6.4 | 175 | 380 | 60 | 7.8 | .31/.37 |
| dfnRifle | 4.1 | 4.9 | 138 | 340 | 55 | 7.0 | .28/.34 |
| bolt unscoped / scoped | 45 / 1.6 | 60 / 2.2 | 176 | 400 | 60 | 50 | .25/.35 |
| shotgun | +0 | 7 (+40 pellet spread) | 36 | 90 | 20 | 10 | .33/.46 |

Consequence: running rifle fire is useless (±10°), running SMG fire works at <8 m, crouching is ~25% tighter on the attacker rifle [S]. Scoped bolt needs ~0.2 s after scoping before it is accurate; ramp unscoped → scoped.
### Formula set (use exactly this)
```js
// per tick
pen *= Math.pow(10, -dt / rec);                       // 90% recovered after rec seconds
land *= Math.pow(10, -dt / 0.35);
// per shot
const f = clamp((speed - .34*max)/(.95*max - .34*max), 0, 1);
const moveK = f > 0 ? (walking ? f : Math.pow(f, .25)) : 0;   // steep once you cross 34%
const cone = lerp(stand, crouch, crouchAmt) + move*moveK + (airborne ? jump : 0) + land + pen;  // mrad
const r = rnd()*cone, a = rnd()*TAU;                  // uniform r (not sqrt): centre-weighted
dir = forward(view.yaw + pat[i].yaw, view.pitch + pat[i].pitch) + right*tan(r/1000)*cos(a) + up*tan(r/1000)*sin(a);
pen += penalty; i = min(i + 1, pat.length - 1);       // increment AFTER the shot: bullet 1 has no recoil
```
- First-bullet range [C]: head radius 12 cm, so standing attacker rifle always hits the head to ~18 m; about 60% at 30 m.
- Tapping: wait ~0.4 s for a full reset [S]; bursts of 2–4 beyond 20 m, spray inside 15 m.
- **Recoil index recovery:** no recovery for 1.2 × fire interval, then the index falls to 0 linearly over 0.45 s from a full spray (≈65 idx/s); interpolate the pattern for fractional indices.
### Recoil patterns: cumulative [yawDeg right+, pitchDeg up+]
Hand-made to match the known shape, **not extracted data**. Measured targets [S]: attacker rifle climbs 11.06° and spreads 7.14° sideways, the other climbs 9.06° and spreads 6.29°, and bullets 1–10 go almost straight up.
```js
const ATK = [[0,0],[0,.5],[-.1,1.4],[-.2,2.7],[-.1,4.2],[-.4,5.7],[-.8,7.1],[-1.1,8.2],[-.7,9.1],[.2,9.6],
 [1.2,9.9],[1.9,10],[2.3,10.3],[2.9,10.5],[3.2,10.6],[2.3,10.5],[1,10.6],[-.3,10.8],[-1.3,10.9],[-2,10.8],
 [-1.8,11],[-2.4,10.9],[-3.1,10.8],[-3.6,10.6],[-3.8,10.7],[-3,10.9],[-1.9,11],[-.7,11],[.6,10.9],[1.6,10.7]];
const DFN = [[0,0],[0,.4],[.1,1.1],[-.1,2.1],[-.3,3.3],[-.3,4.5],[.1,5.6],[.6,6.5],[.9,7.2],[.5,7.7],
 [-.3,8],[-1.1,8.2],[-1.8,8.4],[-2.4,8.5],[-2.8,8.5],[-2.2,8.6],[-1.2,8.7],[0,8.8],[1.1,8.9],[1.9,8.9],
 [2.6,8.8],[3.1,8.8],[3.4,8.7],[3.2,8.9],[2.5,9],[1.7,9],[.9,8.9],[.2,9],[-.5,8.9],[-1,8.9]];
```
- budgetSmg: DFN × 0.75 with yaw mirrored; smg: DFN × 0.65; both plus ±0.15° jitter. Pistols: no pattern, kick 0.6° (heavy 3°) returning in 0.3 s.
- Add per-bullet pattern jitter ≤0.1°. More makes sprays unlearnable.
**View split:** bullets travel the full pattern; the camera moves only **45%** of it (critically damped spring, ~60 ms), so tracers climb above the crosshair. Add cosmetic view-punch that never affects bullets: 0.25° pitch, ±0.15° roll per shot, decays in 120 ms. A static crosshair stays at screen centre; an optional "follow recoil" setting draws it at the true impact angle. Default that ON for touch and Easy.
## 3. Damage, armour, wallbang
```js
let d = base * Math.pow(RM, dist/12.7) * hit;   // head 4, chest/arms 1, stomach 1.25, legs .75
if (hasArmour && part !== 'leg' && (part !== 'head' || helmet)) {
  let hp = d*AP, loss = (d - hp)*.5;
  if (loss > armour) { loss = armour; hp = d - armour*2; }
  armour -= loss; d = hp;                       // armour itself never blocks movement
}
health -= Math.floor(d);
```
Test values at 15 m [C], head unarmoured / head + helmet / chest + armour / stomach + armour / leg: atkRifle 141/**109**/27/34/26; dfnRifle 127/**89**/22/28/24; service 125/63/16/20/23; sidearm 99/47/12/15/19; heavyPistol 175/163/41/51/33; smg 88/53/13/17/17; bolt 455/443/111/139/**85**.
The asymmetry to preserve: **attacker rifle one-taps a helmet, defender rifle does not**; bolt kills anywhere except legs. Sidearm at 15 m just misses the unarmoured one-tap; fine.
- Armour $650, armour + helmet $1000 (upgrade $350), kit $400 [S].
- Hitboxes: head sphere r 0.12, chest and stomach capsules r 0.18, arms count as chest, legs capsules r 0.09. Attach to animated bones, but keep them tight in the crouch and death poses.
- Wallbang: material factor thin wood/sheet .85, plaster .7, brick/concrete .45, metal .4, none for thick stone. Max thickness = 0.6 m × factor × gunPower (pistol .5, smg .5, rifle 1, bolt 1.25). After exit: `d = d*0.84 - 30*thickness/(factor*gunPower)`, max 2 surfaces, drop below 1. Mark penetrable props visually (wood slats, sheet metal).
## 4. Round flow and money
| | Genre standard | **CLUTCH** |
|---|---|---|
| format | first to 13, 12-round halves | **first to 6, swap after 5; 5–5 → one sudden-death round, everyone gets $5000** |
| freeze/buy | 15 s, buy to +20 s | 8 s freeze (skippable when the player presses Ready), buy to +12 s in spawn zone |
| round | 115 s | **80 s** |
| bomb | 40 s | **35 s** |
| plant / defuse / kit | 3.2 / 10 / 5 s | 3 / 8 / 4 s |
| round-end pause | 7 s | 4 s |

Length: ~70 s average per round × 6–11 rounds = 7–13 min [C]. After the player dies, offer "skip" (simulate at 4× or resolve) so dead time stays <15 s.
**Win conditions, in order:** exploded → attack; defused → defend; all attackers dead with NO bomb planted → defend; all defenders dead → attack; time out with no plant → defend. A plant cancels the round timer. Attackers dying after the plant does not end the round. A defuse finishing on the same tick as the explosion wins.
**Money:** start $800, cap $16,000 [K] (use $10,000; short match).
- Win $3250 by elimination/time, $3500 by explosion/defuse [S].
- Loss ladder $1400, 1900, 2400, 2900, 3400; +1 step per loss, −1 step per win (not a reset) [S].
- Planter +$300, defuser +$300 [S]. Attackers lose after planting: +$600 each. (Sources conflict: a May 2024 patch report says 800 → 600; later guides still print 800.)
- Attackers alive at time-out with no plant: no loss bonus [S]. Defenders +$50 each per enemy killed [S].
- Survivors keep weapons; dead lose everything. Side swap resets money, loadout and loss counter (set counter to 1 step so the pistol loser gets $1900).
**Bomb blast:** 500 damage at centre, `500*exp(-d²/(2*7.8²))`, lethal to ~14 m unarmoured, negligible past 25 m; armour applies. Beep interval `max(.12, .95*pow(timeLeft/35, .75))` s. Moving or looking away >~30° cancels a defuse; progress is not kept. Defuse is audible 15 m, plant 15 m.
## 5. Grenades
Carry 4 total, max 2 flash, 1 of each other [S]. Prices: flash 200, smoke 300, HE 300, fire 400 attack / 500 defend [S].
**Throw** [K]: speed 17.1 m/s full, ×0.65 medium (both buttons), ×0.3 underhand; plus 1.25 × player velocity; aim pitched up by `10° × (90−|pitch|)/90`; gravity **0.4×** (8.13 m/s²); restitution 0.45, surface friction 0.2 per bounce; radius 0.05 m. Flat max range ~36 m [C]. Pin 0.5 s, throw 0.15 s, and weapon back at 0.6 s. Show a trajectory preview while held (setting; on for touch).
| | numbers |
|---|---|
| HE | fuse 1.6 s; 98 dmg max, ~57 armoured, radius 8.9 m [S]; `98*exp(-d²/(2*3²))`, AP .575; needs line of sight to chest or head |
| Flash | fuse 1.6 s after throw; see below |
| Smoke | blooms on rest, 1 s to full; 18 s total, last 2 s fading; radius 3.66 m (144 u) [S], height 3.2 m |
| Fire | detonates on ground hit or 2 s air; burns 7 s [S] (defend 5.5 [S]); spreads to r 3.3 m in 1.5 s; 8 dps rising to 40 dps [S max] over 1 s; ignores armour; **smoke extinguishes it instantly** |

**Flash:** angle bands to the victim's view direction: <53° full, 53–72° partial, 72–101° slight, >101° negligible [S; these are cos .6/.3/−.2]. Effect reaches full strength within ~10 m, half-second at ~40 m [S].
`k = clamp(1.1 - dist/40, 0, 1); full = [1.9,.45,.1,0][band]*k; fade = [3.0,1.4,.7,.3][band]*k` seconds; LOS from eye required (test 3 points). Max total ~4.9 s. Alpha 1 during `full`, then ease-out. Freeze a ghost of the last frame under the white; low-pass audio to 600 Hz with ringing, 60% strength. Accessibility setting: fade to dark grey rather than white.
**Smoke gameplay:** represent as ~60–100 overlapping blobs flood-filled from the landing point so it hugs walls and doorways. Vision test = summed density along the ray; blocked above ~0.7. **Both bots and player use the same test.**
- HE inside or within 2.5 m: clear blobs within 3 m for ~2.5 s, refill over 1 s (source: gaps last up to 3 s).
- Bullets: carve a 0.12 m tube that closes in <1 s [S]; cap 8 tubes in the shader. Bolt/shotgun wider (0.25).
- Budget: raymarch at half resolution, 24 steps, or 40 lit billboards on mobile. The gameplay volume stays identical.
## 6. Bots
Reference bot profiles [S], reaction s / aim-focus initial error / focus interval: Easy .60/20/.70, Normal .60/12/.60, Hard .40/10/.40, Very hard .30/5/.30. Expert is .001, which is why it feels like cheating. **Never go below 0.2 s.**
| ours | reaction s (seen, unaware) | pre-aimed | first aim error σ | settle τ | tracking σ | turn cap | headshot intent | recoil control | hearing × |
|---|---|---|---|---|---|---|---|---|---|
| Easy | .65 ± .15 | .45 | 7° | .45 s | 1.6° | 220°/s | 5% | 30% | .6 |
| Normal | .45 ± .10 | .32 | 4.5° | .32 s | 1.0° | 360°/s | 20% | 55% | .8 |
| Hard | .33 ± .07 | .24 | 3° | .24 s | .6° | 540°/s | 45% | 75% | 1 |
| Expert | .26 ± .05 | .20 | 2° | .18 s | .4° | 720°/s | 65% | 88% | 1 |

**Perception:** exposure meter per enemy, not a boolean. FOV 100° (peripheral beyond 45° half rate). `meter += dt/reaction * visibleFraction(3–5 rays: head, chest, hips, shoulders) * distFactor * (moving ? 1.25 : .8)`; act at 1. Stale target memory: last seen position for 4 s, then a search. Perceptions run at 10 Hz staggered; aim at tick rate.
**Aim model:** target = aimpoint + error; error starts at σ₀ × (1 + angular distance/40°), decays with τ towards tracking noise (Ornstein–Uhlenbeck, 2–4 Hz); re-roll 50% after the target changes direction or leaves view. Drive view with a damped spring (ω 12–18 rad/s, ζ .8–.9), so there is overshoot and no snapping. Lag target velocity by 80–120 ms.
**Shooting:** use the player's exact guns and inaccuracy. Counter-strafe before firing (Easy forgets 60%, Expert 5%). >20 m tap/burst 2–3; 10–20 m burst 4–6; <10 m spray. Fire only with crosshair within 1.5 × target angular radius, with 80–150 ms trigger lag.
**Fairness valves:** first shot at an unaware player misses intentionally 70% Easy / 40% Normal / 0% Hard+; at most 2 bots may fire on the player at once on Easy/Normal; no shared omniscience: a teammate's sighting arrives as a callout after 0.7–1.5 s with ±2 m error.
**Sound radii (m):** run 28 [S], shift/crouch 0, jump/land 20, reload 12, scope 8, weapon drop 10, gunfire 80 (suppressed 25), plant/defuse 15, grenade bounce 20, explosions everywhere, planted bomb 25. ×0.6 for each solid wall between, using nav path length rather than straight line where possible. Position error = 8% of distance (min 1 m). A heard sound makes the bot look/investigate, never fire through walls except Hard+ at ≤2 known penetrable spots.
**Roles.** Attack: entry, trader (2–4 m behind, peeks within 1.5 s of entry death), support (throws), carrier (3rd or 4th in), lurker (opposite lane, commits at 35 s left). Defend: 2 A, 1 mid, 2 B; on eco stack 3–4 on one site 50% of the time.
**Attack plan** per round: default (35%: spread, take map control, decide at 45 s left), fast A/B (30%), split via mid (20%), fake then rotate (15%). Weight ±15% by past success. Execute = gather at staging point → `ready` when 3+ arrive or 6 s passes → smokes land → flash at T−0.5 s → entry goes at T. Force a commit at 30 s left. Plant 0–2 s after site clear, then post-plant in 3 distinct crossfire spots, not on the bomb.
**Defend rotation:** 1 enemy heard = mid player looks; 2+ or utility = nearest rotator goes; bomb seen or 3+ = one anchor stays 4 s, rest rotate. Add 1–3 s decision delay. Rotating bots run until 28 m from the site, then walk.
**Retake:** group at the entry until 2+ present or `bombLeft < defuseTime + travel + 8 s`; nearest kit defuses, others cover; fake defuse 20% on Hard+. If defuse is impossible (`left < needed`), save: retreat beyond 35 m.
**Economy** (team median money): ≥4500 full buy; 2500–4500 force if last loss would leave <2000 next round or match point, else half-buy (armour + SMG); <2500 save with pistol only, keeping enough for rifle + armour next round. One bolt per team maximum, never two, only if ≥5700. If the player is poor and a bot has >$6500, it drops a rifle.
**Callouts:** short text + voice blip, one per 1.5 s, priority: bomb seen/planted > "two A main" > "last one, low" > "rotating" > "reloading". Always name the map region. Player commands on Z / a wheel: follow me, hold, go A, go B, need backup, drop.
**Navigation:** follow a look-ahead point on the smoothed path with local avoidance; exact path following looks robotic [S]. 1.2 m separation; never block a doorway >0.7 s; yield to the player. Never re-peek the same angle after taking damage without changing height, timing or position.
**Complaints about bad bots, avoid each:** instant 180° headshots; tracking through walls or smoke; all rush the same lane; standing still when shot from behind; staring at walls; ignoring the bomb or carrier wandering; blocking doors; stealing the defuse and quitting; useless buys; teammates taking your kills or never trading; no reaction to footsteps; identical timing every round; team flashes. **Test:** headless 200 bot-vs-bot rounds: attack win rate 45–55%, plants 50–65%, all lanes ≥20%, median kill distance 10–22 m, stuck events 0.
## 7. Three-lane map
Speeds for timing: 5.7 m/s rifle/pistol average. Timing guidance found: objective reachable in ~10 s and 30 s is too long [S]; defenders arrive slightly earlier [S].
- Playable footprint **~72 × 64 m**, 3 lanes, 2 mid connectors, 2 sites. ~20 named regions.
| from spawn | attack | defend |
|---|---|---|
| to first possible sightline | 6–7 s | 5–6 s |
| lane choke (contact) | **8–10 s** (50 m) | **7–9 s** |
| site by fastest path | 13–16 s (75–90 m) | 5–7 s (30–40 m) |
| site → other site | 12–15 s | 9–11 s |
- Per site: 2 main entrances (3 at most), one from mid; 14–18 m square; plant zone 5 × 5 m, plantable open and behind-cover spots; 2 defender anchor positions + 1 risky forward position; each anchor clearable by one smoke or fire.
- Sightlines: 1 long lane 32–38 m (bolt), mid 22–28 m, others 10–18 m, site interior 8–14 m. Every sightline >25 m needs mid-way cover and must be blockable by one smoke.
- Smoke fully covers corridors ≤5 m wide; at ≥6.5 m gaps remain [S: 200/256 u]. **Make chokes 3–5 m wide.** Lanes 5–8 m, doors ≥1.4 m clear (two people 2 m), ceilings ≥3 m.
- Cover heights: crouch cover **1.1 m** (≤44 u); head-peek cover **1.45 m** (56–60 u); full cover **≥1.85 m** (≥72 u) [S]. Avoid 1.5–1.8 m: it looks full but shows heads. Max 2 head-peek spots per site, each with a counter-angle. Crates 1.2 or 1.6 m footprint.
- Elevation changes ≤2.5 m; stairs 0.18–0.25 m rise, invisible ramp collider. Use level changes to break head-level pre-aim, sparingly.
- Head height is constant on flat ground (1.6–1.7 m): keep a subtle horizontal texture/trim line near it.
- An angle's holder should have ≤2 angles to watch; three = unfair for defender, one = stale for attacker. Offer wide and tight versions of a peek: the player farther from the corner sees first.
- Readability: background walls low-saturation mid-value; enemies ≥3:1 luminance contrast with rim light; no dark corners below ~15% luminance; each site its own colour/landmark; signage "A"/"B" at every junction. No clutter with collision below 0.45 m; use clip boxes for props.
## 8. Feel, HUD, audio, touch
**Per shot, within the same frame as input:** muzzle flash 1–2 frames (≤40 ms), viewmodel kick 40 ms out / 120 ms back, sound, tracer. Target input → photon <50 ms: apply raw mouse deltas in the render frame, interpolate position only; pointer lock with `unadjustedMovement: true` where supported (catch the rejection and retry without it). FOV 90 horizontal at 4:3 = 73.7° vertical; viewmodel own camera 54–60°. No mouse smoothing. Sensitivity 0.022° × sens per count, scoped × 0.44 zoom 1 / 0.2 zoom 2.
**Hit feedback:** head = metallic "tink" with helmet / wet crack without + spark; body = dull thud; blood puff or dust; victim flinch. Hitmarker is optional (default on for touch/Easy). Do not float damage numbers; show damage dealt/received on the death card.
**Kill confirm (≤120 ms):** distinct low "thunk", crosshair pulse 150 ms, killfeed entry with outlined row and headshot/wallbang/smoke icons. No slow motion except round-winning kill (optional 0.35× for 0.6 s).
**Crosshair:** static default (gap 4, length 6, thickness 2, outline 1 px, green/cyan), plus dynamic option with gap = projected `cone`. Bolt unscoped: none. Teach movement inaccuracy by flaring for one frame group on a moving shot.
**Tracers:** cosmetic, speed 250 m/s, from muzzle, every 3rd rifle round for player, all bot shots for readability; aim them at the true impact. Decals pool 128, casings pool 24, lights: one pooled muzzle light, never create at runtime.
**Audio priority:** 1 enemy footsteps by surface and direction; 2 enemy gunfire (per-weapon signature, distance tail); 3 bomb beep/plant/defuse; 4 kill/headshot confirm; 5 grenade pin/bounce/pop; 6 enemy reload/scope; 7 10-second warning; 8 callouts; 9 own weapon/foley; 10 ambience (≤ −30 dB). No music in live rounds. HRTF panner for ranks 1–3, `equalpower` for the rest; max ~24 voices, steal the lowest rank; occlusion low-pass 900 Hz. Own footsteps −8 dB vs. enemy.
**Death:** 1.2 s card (killer, weapon, distance, damage both ways, killer's health) → teammate first-person spectate, click cycles, keys 1–4; no enemy vision. **Offer "take over this bot" (E)**, one per round: for a solo game this removes most dead time.
**HUD minimum:** health/armour bottom-left, ammo bottom-right, timer/score/alive pips top-centre, radar top-left rotated to view (enemies only when seen by team, fade 2 s), money and buy hint in freeze, bomb carrier icon, defuse bar. Buy menu on B: 1-click "best buy" (rebuy key F1) for new players.
**Touch** (findings: fingertip target ~40 px minimum, configurable layout and opacity, simple vs. advanced fire modes, optional gyro [S]):
- Left 45%: floating stick appears under the thumb, r 60 px, dead zone 8%, outer ring = run, inner <55% = silent walk. Releasing the stick auto counter-strafes (velocity below 34% in 90 ms); mobile players cannot tap opposite.
- Right 55%: anywhere drag = look. Fire 72 px at thumb rest (~right 90 px, bottom 110 px), **dragging from the fire button also aims**; second fire button top-left for claw grip; jump 52, crouch toggle 52, reload 48, scope 56, weapon strip bottom-centre, context use (plant/defuse) 72 centre-right. Gaps ≥10 px; respect safe areas.
- Look gain: 0.18°/px base; `gain = 1 + .9*smoothstep(400, 1600, px/s)`; scoped ×0.4. Offer linear option.
- **Fire modes:** Auto (default: fires when the crosshair is within the target for 120 ms, ≤25 m, never through smoke, body-centred), Tap, and Scope-release for bolt. Bot difficulty shown is calibrated per input type.
- **Aim assist (touch/gamepad only):** slowdown to 55% within 2.5° of a visible enemy; rotational follow 35% of target angular velocity within 3° only while the thumb or stick is moving; no snap; off at >35 m, through smoke, when blind. Recoil auto-compensation 40%. Strength slider 0–100.
- `touch-action: none`, pointer capture by `pointerId`, landscape prompt, DPR cap 1.5, dynamic resolution for 60 fps; gyro needs a permission tap on iOS.
## 9. Build order by effect on feel
1 fixed-step movement with counter-strafe tests → 2 cone + pattern + 45% camera split → 3 hit/kill audio → 4 bot perception and aim model → 5 rounds/economy → 6 smoke with shared vision test → 7 grey-box timings → 8 art.
## Sources and limits
- Dimensions, cover, smoke widths, throw distances: developer.valvesoftware.com/wiki/CS:GO_Mapper's_Reference · Run speeds: csdb.gg/guides/movement-guide · 34% threshold and 0.4 s tap: steamanalyst.com/guides/cs2-shooting-peeking-movement-guide (its "88 u/s" contradicts its own 215 × 34% = 73; use the percentage)
- Pattern extents, rpm, crouch gain: turbosmurfs.gg/article/cs2-spray-patterns · Bullet-by-bullet shape: csdb.gg/recoil-patterns · Money: prosettings.net/blog/cs2-economy-guide, hotspawn.com "How to read the economy in CS2", ginx.tv/en/balance-changes-cs2 (they disagree on the failed-plant bonus)
- Grenades: csdb.gg/guides/grenade-guide, cs.money/blog/esports/based-flashbangs-101, cs.money/blog/games/mythbusting-cs-2-smokes, counterstrike.fandom.com/wiki/Smoke_Grenade (one source says smoke ~20 s, another 18) · Footstep radius: csdb.gg/guides/audio-guide · Bot profiles: gist.github.com/trueharuu/fe02f66b80181290fcf12cd88a116bdc
- Bot fairness, path following: Booth, "The AI Systems of Left 4 Dead" (Valve, 2009) · Maps: worldofleveldesign.com choke-point article, twhl.info map layout theory · Touch: gamedeveloper.com mobile FPS UX part 1, Activision mobile controls blog
- **Not verified:** no weapon-data dump could be opened, so the inaccuracy table, AP, range and reload values are from memory; section 6 bot table, section 7 timings and all touch numbers are design starting points to playtest.
