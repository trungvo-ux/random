# Gun nodes

Metres in gun space: +Z barrel, +Y up, **-X is the shooter's right side**. Origin = centre of the right palm on the grip. These do not move between blockout and final.

- `mag`, `bolt` (pistol slide, bolt handle), `pump`, `trigger`, `pin`, `spoon` are meshes in `view`; their geometry is relative to the position below, rotation starts at 0.
- In `world`, only `mag` (and `pump`) are separate meshes; the other names exist as empties.
- Each root has `userData`: `out` (unit direction the magazine leaves), `travel` (metres the bolt/slide/pump goes back, along -Z), `pull` (trigger swing, radians: `trigger.rotation.x = +pull` pulls it back), `hold` (pistol|smg|rifle|knife|nade|bomb|tool).
- `gripL` is where the left palm goes. `sight` is the rear sight/eyepiece on the aiming line, `stock` the butt.
- Knife: blade +Z, edge down (-Y). Grenades: +Y up, body centre in the palm, spoon on +Z, pin ring on -X; `muzzle` is the top (wick tip for `fire`).
- Bomb: origin at the centre of the underside, face up (+Y), text reads for someone standing at -Z looking +Z. `root.userData.setText("7355608")` writes the display, `led.visible` or `led.material.emissiveIntensity` blinks the light.
- Bellows: `shell` is a loose cartridge mesh, hidden (`visible=false`) at the loading port, for the hand to carry.

## wren (pistol)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.062 | 0.148 |
| eject | -0.013 | 0.07 | 0.036 |
| gripL | 0.02 | -0.006 | 0.014 |
| mag | 0 | -0.01 | -0.004 |
| bolt | 0 | 0.062 | 0.02 |
| trigger | 0 | 0.04 | 0.043 |
| sight | 0 | 0.0815 | -0.034 |
| stock | 0 | 0.045 | -0.048 |
| gripR | 0 | 0 | 0 |

out (0, -0.978, -0.208), travel 0.036, pull 0.25

## magpie (pistol)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.064 | 0.322 |
| eject | -0.014 | 0.072 | 0.038 |
| gripL | 0.021 | -0.006 | 0.014 |
| mag | 0 | -0.01 | -0.004 |
| bolt | 0 | 0.064 | 0.02 |
| trigger | 0 | 0.041 | 0.044 |
| sight | 0 | 0.085 | -0.036 |
| stock | 0 | 0.047 | -0.05 |
| hammer | 0 | 0.056 | -0.044 |
| gripR | 0 | 0 | 0 |

out (0, -0.978, -0.208), travel 0.038, pull 0.28

## anvil (pistol)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.07 | 0.212 |
| eject | -0.017 | 0.08 | 0.045 |
| gripL | 0.024 | -0.008 | 0.016 |
| mag | 0 | -0.012 | -0.005 |
| bolt | 0 | 0.07 | 0.01 |
| trigger | 0 | 0.043 | 0.052 |
| sight | 0 | 0.096 | -0.04 |
| stock | 0 | 0.05 | -0.058 |
| hammer | 0 | 0.06 | -0.05 |
| gripR | 0 | 0 | 0 |

out (0, -0.978, -0.208), travel 0.045, pull 0.28

## hornet (smg)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.066 | 0.262 |
| eject | -0.027 | 0.072 | 0.048 |
| gripL | 0.006 | 0.036 | 0.168 |
| mag | 0 | -0.05 | 0 |
| bolt | 0 | 0.098 | 0.06 |
| trigger | 0 | 0.034 | 0.046 |
| sight | 0 | 0.114 | -0.05 |
| stock | 0 | 0.05 | -0.25 |
| gripR | 0 | 0 | 0 |

out (0, -1, 0), travel 0.075, pull 0.25

## swift (smg)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.064 | 0.318 |
| eject | -0.024 | 0.07 | 0.082 |
| gripL | 0.006 | 0.026 | 0.21 |
| mag | 0 | 0.008 | 0.128 |
| bolt | 0.024 | 0.082 | 0.17 |
| trigger | 0 | 0.034 | 0.05 |
| sight | 0 | 0.12 | -0.02 |
| stock | 0 | 0.048 | -0.255 |
| gripR | 0 | 0 | 0 |

out (0, -0.995, 0.1), travel 0.065, pull 0.25

## marten (rifle)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.074 | 0.582 |
| eject | -0.022 | 0.08 | 0.105 |
| gripL | 0.006 | 0.05 | 0.3 |
| mag | 0 | 0.03 | 0.128 |
| bolt | -0.018 | 0.082 | 0.12 |
| trigger | 0 | 0.034 | 0.062 |
| sight | 0 | 0.118 | 0.18 |
| stock | 0 | 0.03 | -0.305 |
| gripR | 0 | 0 | 0 |

out (0, -0.966, 0.259), travel 0.09, pull 0.25

## heron (rifle)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.07 | 0.54 |
| eject | -0.021 | 0.07 | 0.088 |
| gripL | 0.006 | 0.042 | 0.29 |
| mag | 0 | 0.02 | 0.112 |
| bolt | 0 | 0.094 | -0.052 |
| trigger | 0 | 0.03 | 0.054 |
| sight | 0 | 0.136 | -0.01 |
| stock | 0 | 0.05 | -0.3 |
| gripR | 0 | 0 | 0 |

out (0, -0.99, 0.14), travel 0.07, pull 0.25

## longcase (rifle)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.074 | 0.84 |
| eject | -0.02 | 0.082 | 0.095 |
| gripL | 0.006 | 0.02 | 0.31 |
| mag | 0 | 0.018 | 0.135 |
| bolt | 0 | 0.074 | 0.01 |
| trigger | 0 | 0.03 | 0.056 |
| sight | 0 | 0.138 | -0.082 |
| stock | 0 | 0.03 | -0.375 |
| gripR | 0 | 0 | 0 |

out (0, -1, 0), travel 0.09, pull 0.2

## bellows (rifle)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.062 | 0.64 |
| eject | -0.021 | 0.06 | 0.115 |
| gripL | 0.006 | 0.022 | 0.33 |
| pump | 0 | 0.028 | 0.33 |
| mag | 0 | 0.022 | 0.12 |
| shell | 0 | 0.018 | 0.12 |
| bolt | -0.012 | 0.062 | 0.105 |
| trigger | 0 | 0.018 | 0.062 |
| sight | 0 | 0.089 | 0.04 |
| stock | 0 | 0.005 | -0.35 |
| gripR | 0 | 0 | 0 |

out (0, -1, 0), travel 0.085, pull 0.25

## knife (knife)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.004 | 0.236 |
| gripL | 0 | 0 | -0.04 |
| stock | 0 | 0 | -0.066 |
| gripR | 0 | 0 | 0 |

out -, travel -, pull -

## he (nade)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.058 | 0 |
| pin | -0.012 | 0.046 | 0 |
| spoon | 0 | 0.052 | 0.006 |
| gripL | 0.04 | 0.045 | 0 |
| gripR | 0 | 0 | 0 |

out -, travel -, pull -

## flash (nade)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.074 | 0 |
| pin | -0.012 | 0.06 | 0 |
| spoon | 0 | 0.066 | 0.006 |
| gripL | 0.04 | 0.06 | 0 |
| gripR | 0 | 0 | 0 |

out -, travel -, pull -

## smoke (nade)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.082 | 0 |
| pin | -0.012 | 0.068 | 0 |
| spoon | 0 | 0.074 | 0.006 |
| gripL | 0.04 | 0.068 | 0 |
| gripR | 0 | 0 | 0 |

out -, travel -, pull -

## fire (nade)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.19 | 0 |
| pin | -0.014 | 0.128 | 0 |
| gripL | 0.04 | 0.12 | 0 |
| gripR | 0 | 0 | 0 |

out -, travel -, pull -

## bomb (bomb)
| node | x | y | z |
|---|---|---|---|
| gripR | -0.17 | 0.05 | 0 |
| gripL | 0.17 | 0.05 | 0 |
| display | 0 | 0.086 | 0.045 |
| keypad | 0 | 0.08 | -0.035 |
| led | -0.062 | 0.088 | 0.045 |
| muzzle | 0 | 0.09 | 0.0 |

out -, travel -, pull -

## kit (tool)
| node | x | y | z |
|---|---|---|---|
| muzzle | 0 | 0.0 | 0.15 |
| jaw | 0 | 0 | 0.085 |
| gripL | 0.02 | 0 | -0.02 |
| gripR | 0 | 0 | 0 |

out -, travel -, pull -
