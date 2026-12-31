// SALTGATE: walled salt-trading town. Attackers (Jackals) start south (+z), defenders (Wardens) north (-z). A = east, the raised khan courtyard (1.6 m up). B = west, the enclosed salt warehouse.
// Plan with north (-z) up and +x to the right is a true, unmirrored map. Streets are y 0; Short and the whole of A are y 1.6; the B catwalk is y 2.4.
// Barrels and jars you would bump into also have a collision box (tag prop, style 'barrel' | 'pot'): the prop carries `box:id`, draw the prop and not the box.
// Box fields beyond the contract, all optional: `style` (hint for the artist), `bang:true` (meant to be shot through). Boxes never overlap by volume: touching faces are shared faces.
//
// STYLES  house: plaster over mud brick, small high windows, wooden beams · khan: sandstone caravanserai, pointed arches, trim line at 1.65 above the court · warehouse: brick + timber trusses, faded green sheet · shop: shutters and awnings
//   gatehouse: heavy stone, iron-studded timber · cistern: vaulted stone, wet stain line · perimeter: town wall, crenels allowed above its box · lintel: the beam or arch head over an opening · mass: building mass above a passage
//   leaf: timber door leaf · crate / saltcrate: slatted wood · pallet: stacked salt sacks · stall · cart · truckbed · well · sandbags · pillar · column · parapet · railpanel · trough · screen: slatted wood panel · slab · grate
//
// PROP KINDS (no collision; put at x,y,z = foot or fixing point; rot = yaw, the way it faces): barrel (oil drum, only in corners) · pot (clay jar) · sacks (salt sacks heap) · awning (cloth, y = wall fixing height, 2.4 wide × 1.6 out) ·
//   cable (sagging, dx,dz = far end offset) · dish (satellite dish) · ac (window unit with drip stain) · rug (hung on a wall) · lamp (wall lantern) · cart (small handcart by a wall) · palm (beyond the walls, y 0, 8–11 m tall) ·
//   sign (painted board; text 'A' | 'B', arrow 'left' | 'right' | 'up' as the reader sees it) · shutter · laundry (line between walls, dx,dz) · rubble · ladder · basket · salt (white spill decal, scale = radius) · minaret (far skyline) · weeds · poster · crane (hoist beam)
// THROWS:BEGIN written by dev/level/throws.mjs (yaw, pitch in radians, look angles before the throw's own lift; mode full .. medium)
const THROWS = [
  {id:'exec_A_smoke_0',kind:'smoke',from:{x:30.675,y:0,z:-8.025},yaw:-2.705,pitch:0.489,mode:'full',side:'atk',purpose:'exec:A smoke on the Warden Street gate',lands:{x:10.532,y:0.094,z:-18.059},t:4.516},
  {id:'exec_A_smoke_1',kind:'smoke',from:{x:29.975,y:0,z:-3.825},yaw:-2.793,pitch:0.559,mode:'full',side:'atk',purpose:'exec:A smoke on the Warden Street gate',lands:{x:13.686,y:1.658,z:-19.471},t:4.516},
  {id:'exec_A_smoke_2',kind:'smoke',from:{x:29.275,y:0,z:7.025},yaw:-2.531,pitch:1.047,mode:'full',side:'atk',purpose:'exec:A smoke on the Warden Street gate',lands:{x:14.076,y:3.14,z:-11.875},t:4.516},
  {id:'exec_A_smoke_3',kind:'smoke',from:{x:31.375,y:0,z:-4.875},yaw:-2.967,pitch:0.559,mode:'full',side:'atk',purpose:'exec:A smoke on the arcade',lands:{x:24.165,y:2.063,z:-22.616},t:4.516},
  {id:'exec_A_smoke_4',kind:'smoke',from:{x:31.375,y:0,z:5.275},yaw:-2.88,pitch:0.977,mode:'full',side:'atk',purpose:'exec:A smoke on the arcade',lands:{x:21.892,y:3.706,z:-24.701},t:4.516},
  {id:'exec_A_smoke_5',kind:'smoke',from:{x:30.675,y:0,z:-8.025},yaw:2.094,pitch:0.14,mode:'full',side:'atk',purpose:'exec:A smoke on the arcade',lands:{x:23.01,y:1.607,z:-21.144},t:2.563},
  {id:'exec_A_smoke_6',kind:'smoke',from:{x:15.625,y:1.6,z:-12.575},yaw:2.094,pitch:-0.297,mode:'medium',side:'atk',purpose:'exec:A smoke on the Warden Street gate',lands:{x:13.356,y:1.612,z:-17.901},t:1.594},
  {id:'exec_A_smoke_7',kind:'smoke',from:{x:14.575,y:1.6,z:-1.025},yaw:2.82,pitch:-0.213,mode:'full',side:'atk',purpose:'exec:A smoke on the Warden Street gate',lands:{x:15.072,y:1.603,z:-18.266},t:1.703},
  {id:'exec_A_smoke_8',kind:'smoke',from:{x:14.925,y:1.6,z:-4.875},yaw:2.327,pitch:-0.234,mode:'medium',side:'atk',purpose:'exec:A smoke on the Warden Street gate',lands:{x:13.062,y:1.607,z:-13.352},t:1.797},
  {id:'exec_A_smoke_9',kind:'smoke',from:{x:14.575,y:1.6,z:-1.025},yaw:2.269,pitch:0.209,mode:'full',side:'atk',purpose:'exec:A smoke on the arcade',lands:{x:17.536,y:1.608,z:-20.734},t:3.344},
  {id:'exec_A_smoke_10',kind:'smoke',from:{x:11.075,y:1.6,z:-0.325},yaw:2.203,pitch:0.241,mode:'full',side:'atk',purpose:'exec:A smoke on the arcade',lands:{x:17.718,y:1.608,z:-20.498},t:3.594},
  {id:'exec_A_smoke_11',kind:'smoke',from:{x:14.925,y:1.6,z:-6.975},yaw:2.967,pitch:-0.297,mode:'medium',side:'atk',purpose:'exec:A smoke on the arcade',lands:{x:17.375,y:1.606,z:-20.869},t:1.828},
  {id:'exec_A_fire_12',kind:'fire',from:{x:29.275,y:0,z:7.025},yaw:-3.054,pitch:0.34,mode:'full',side:'atk',purpose:'exec:A fire on the box corner',lands:{x:26.684,y:1.661,z:-22.595},t:1.938},
  {id:'exec_A_fire_13',kind:'fire',from:{x:14.925,y:1.6,z:-4.875},yaw:3.124,pitch:0.056,mode:'full',side:'atk',purpose:'exec:A fire on the north-west corner',lands:{x:15.144,y:1.669,z:-25.514},t:1.297},
  {id:'exec_A_fire_14',kind:'fire',from:{x:14.925,y:1.6,z:-6.975},yaw:3.124,pitch:0,mode:'full',side:'atk',purpose:'exec:A fire on the north-west corner',lands:{x:15.252,y:1.669,z:-25.712},t:1.094},
  {id:'exec_A_he_15',kind:'he',from:{x:14.575,y:1.6,z:-1.025},yaw:2.78,pitch:-0.119,mode:'medium',side:'atk',purpose:'exec:A he on the corner',lands:{x:15.614,y:1.606,z:-13.598},t:1.609},
  {id:'exec_A_he_16',kind:'he',from:{x:15.625,y:1.6,z:-12.575},yaw:-0.436,pitch:-0.143,mode:'full',side:'atk',purpose:'exec:A he on the corner',lands:{x:15.665,y:1.615,z:-13.593},t:1.609},
  {id:'exec_A_flash_17',kind:'flash',from:{x:31.375,y:0,z:5.275},yaw:-2.923,pitch:0.445,mode:'full',side:'atk',purpose:'exec:A flash on the court',lands:{x:26.297,y:6.045,z:-17.631},t:1.609},
  {id:'exec_A_flash_18',kind:'flash',from:{x:29.275,y:0,z:7.025},yaw:3.098,pitch:0.262,mode:'full',side:'atk',purpose:'exec:A flash on the court',lands:{x:30.391,y:2.041,z:-18.542},t:1.609},
  {id:'exec_A_flash_19',kind:'flash',from:{x:14.575,y:1.6,z:-1.025},yaw:2.988,pitch:0.536,mode:'full',side:'atk',purpose:'exec:A flash on the court',lands:{x:17.967,y:9.486,z:-22.937},t:1.609},
  {id:'exec_A_flash_20',kind:'flash',from:{x:14.925,y:1.6,z:-6.975},yaw:-2.562,pitch:0.49,mode:'full',side:'atk',purpose:'exec:A flash on the court',lands:{x:17.833,y:6.39,z:-22.835},t:1.609},
  {id:'exec_B_smoke_21',kind:'smoke',from:{x:-30.575,y:0,z:-11.525},yaw:-2.094,pitch:-0.297,mode:'full',side:'atk',purpose:'exec:B smoke on the dock door',lands:{x:-24.392,y:0.006,z:-20.076},t:1.781},
  {id:'exec_B_smoke_22',kind:'smoke',from:{x:-30.225,y:0,z:-9.075},yaw:-2.227,pitch:-0.318,mode:'full',side:'atk',purpose:'exec:B smoke on the dock door',lands:{x:-25.495,y:0.006,z:-19.241},t:1.75},
  {id:'exec_B_smoke_23',kind:'smoke',from:{x:-12.375,y:0,z:-11.875},yaw:0.347,pitch:-0.23,mode:'full',side:'atk',purpose:'exec:B smoke on the dock',lands:{x:-11.372,y:0.012,z:-17.693},t:1.438},
  {id:'exec_B_smoke_24',kind:'smoke',from:{x:-13.075,y:0,z:-2.425},yaw:-2.813,pitch:-0.251,mode:'full',side:'atk',purpose:'exec:B smoke on the dock',lands:{x:-14.511,y:0.005,z:-17.392},t:1.5},
  {id:'exec_B_smoke_25',kind:'smoke',from:{x:-13.075,y:0,z:-8.025},yaw:-2.29,pitch:-0.318,mode:'full',side:'atk',purpose:'exec:B smoke on the dock',lands:{x:-10.957,y:0.006,z:-17.433},t:1.531},
  {id:'exec_B_fire_26',kind:'fire',from:{x:-30.925,y:0,z:-7.325},yaw:3.119,pitch:-0.079,mode:'full',side:'atk',purpose:'exec:B fire on the west corner',lands:{x:-30.592,y:0.085,z:-21.993},t:0.844},
  {id:'exec_B_fire_27',kind:'fire',from:{x:-30.575,y:0,z:-11.525},yaw:3.142,pitch:0.017,mode:'medium',side:'atk',purpose:'exec:B fire on the west corner',lands:{x:-30.575,y:0.058,z:-22.095},t:0.938},
  {id:'exec_B_he_28',kind:'he',from:{x:-29.875,y:0,z:-1.725},yaw:-2.443,pitch:-0.201,mode:'full',side:'atk',purpose:'exec:B he on the pillar',lands:{x:-29.516,y:0.017,z:-15.039},t:1.609},
  {id:'exec_B_he_29',kind:'he',from:{x:-30.225,y:0,z:-9.075},yaw:1.941,pitch:-0.148,mode:'full',side:'atk',purpose:'exec:B he on the pillar',lands:{x:-29.519,y:0.02,z:-15.049},t:1.609},
  {id:'exec_B_flash_30',kind:'flash',from:{x:-30.925,y:0,z:-7.325},yaw:-2.784,pitch:-0.215,mode:'full',side:'atk',purpose:'exec:B flash on the hall',lands:{x:-28.951,y:0.005,z:-24.326},t:1.609},
  {id:'exec_B_fire_31',kind:'fire',from:{x:-12.375,y:0,z:-11.875},yaw:-2.356,pitch:-0.201,mode:'full',side:'atk',purpose:'exec:B fire on the box',lands:{x:-19.011,y:0.076,z:-18.511},t:0.531},
  {id:'exec_B_fire_32',kind:'fire',from:{x:-14.825,y:0,z:-14.325},yaw:-2.356,pitch:0.431,mode:'medium',side:'atk',purpose:'exec:B fire on the box',lands:{x:-19.054,y:0.058,z:-18.554},t:0.719},
  {id:'exec_B_flash_33',kind:'flash',from:{x:-12.375,y:0,z:-11.875},yaw:1.854,pitch:-0.131,mode:'full',side:'atk',purpose:'exec:B flash on the side door',lands:{x:-19.237,y:0.05,z:-17.296},t:1.609},
  {id:'exec_B_flash_34',kind:'flash',from:{x:-13.075,y:0,z:-8.025},yaw:2.239,pitch:0.258,mode:'full',side:'atk',purpose:'exec:B flash on the side door',lands:{x:-17.246,y:0.961,z:-16.194},t:1.609},
  {id:'exec_B_he_35',kind:'he',from:{x:-12.375,y:0,z:-11.875},yaw:1.998,pitch:-0.154,mode:'medium',side:'atk',purpose:'exec:B he on the side yard',lands:{x:-15.207,y:0.026,z:-17.113},t:1.609},
  {id:'exec_B_he_36',kind:'he',from:{x:-14.825,y:0,z:-14.325},yaw:1.824,pitch:-0.105,mode:'full',side:'atk',purpose:'exec:B he on the side yard',lands:{x:-15.17,y:0.038,z:-17.097},t:1.609},
  {id:'mid_atk_smoke_37',kind:'smoke',from:{x:1.975,y:0,z:6.675},yaw:2.85,pitch:-0.178,mode:'medium',side:'atk',purpose:'mid:atk smoke on Mid Gate',lands:{x:4.909,y:0.434,z:-1.982},t:1.219},
  {id:'mid_atk_smoke_38',kind:'smoke',from:{x:-0.125,y:0,z:14.725},yaw:-3.011,pitch:-0.209,mode:'full',side:'atk',purpose:'mid:atk smoke on Mid Gate',lands:{x:-2.925,y:0.005,z:-4.834},t:1.703},
  {id:'mid_atk_smoke_39',kind:'smoke',from:{x:1.975,y:0,z:11.925},yaw:-2.356,pitch:-0.276,mode:'full',side:'atk',purpose:'mid:atk smoke on Mid Gate',lands:{x:0.515,y:0.005,z:-0.355},t:1.688},
  {id:'mid_atk_flash_40',kind:'flash',from:{x:1.975,y:0,z:6.675},yaw:3.011,pitch:-0.122,mode:'full',side:'atk',purpose:'mid:atk flash on the gate',lands:{x:3.628,y:0.027,z:-1.199},t:1.609},
  {id:'mid_atk_flash_41',kind:'flash',from:{x:-2.925,y:0,z:14.725},yaw:-2.958,pitch:0.197,mode:'full',side:'atk',purpose:'mid:atk flash on the gate',lands:{x:-2.3,y:0.098,z:-4.783},t:1.609},
  {id:'mid_atk_fire_42',kind:'fire',from:{x:1.975,y:0,z:6.675},yaw:2.889,pitch:0.344,mode:'full',side:'atk',purpose:'mid:atk fire on the short stairs',lands:{x:7.912,y:1.655,z:-1.074},t:1.906},
  {id:'mid_atk_fire_43',kind:'fire',from:{x:-2.925,y:0,z:14.725},yaw:2.676,pitch:0.209,mode:'full',side:'atk',purpose:'mid:atk fire on the short stairs',lands:{x:7.769,y:1.667,z:-0.931},t:1.531},
  {id:'mid_atk_he_44',kind:'he',from:{x:1.975,y:0,z:6.675},yaw:-3.067,pitch:-0.271,mode:'medium',side:'atk',purpose:'mid:atk he on the gate',lands:{x:0.92,y:0.009,z:-7.351},t:1.609},
  {id:'mid_atk_he_45',kind:'he',from:{x:-2.925,y:0,z:14.725},yaw:2.967,pitch:-0.197,mode:'full',side:'atk',purpose:'mid:atk he on the gate',lands:{x:0.966,y:0.008,z:-7.341},t:1.609},
  {id:'delay_A_smoke_46',kind:'smoke',from:{x:31.025,y:0,z:-18.175},yaw:0.522,pitch:-0.232,mode:'medium',side:'def',purpose:'delay:A smoke on the long stairs',lands:{x:32.443,y:0.008,z:-8.774},t:1.453},
  {id:'delay_A_smoke_47',kind:'smoke',from:{x:15.275,y:1.6,z:-25.525},yaw:1.026,pitch:-0.087,mode:'full',side:'def',purpose:'delay:A smoke on the long stairs',lands:{x:28.554,y:0.005,z:-8.406},t:2.719},
  {id:'delay_A_smoke_48',kind:'smoke',from:{x:21.925,y:1.6,z:-24.475},yaw:0.742,pitch:0.192,mode:'medium',side:'def',purpose:'delay:A smoke on the long stairs',lands:{x:31.496,y:0.015,z:-9.808},t:3.094},
  {id:'delay_A_smoke_49',kind:'smoke',from:{x:19.125,y:1.6,z:-24.125},yaw:-0.401,pitch:-0.262,mode:'full',side:'def',purpose:'delay:A smoke on the Short gate',lands:{x:13.742,y:1.607,z:-8.066},t:1.563},
  {id:'delay_A_smoke_50',kind:'smoke',from:{x:24.375,y:1.6,z:-27.625},yaw:-0.602,pitch:-0.227,mode:'full',side:'def',purpose:'delay:A smoke on the Short gate',lands:{x:13.412,y:1.603,z:-10.21},t:1.734},
  {id:'delay_A_smoke_51',kind:'smoke',from:{x:15.275,y:1.6,z:-25.525},yaw:-0.087,pitch:-0.318,mode:'full',side:'def',purpose:'delay:A smoke on the Short gate',lands:{x:13.509,y:1.609,z:-8.947},t:1.781},
  {id:'delay_A_fire_52',kind:'fire',from:{x:31.025,y:0,z:-18.175},yaw:1.23,pitch:-0.07,mode:'full',side:'def',purpose:'delay:A fire on the long stairs',lands:{x:28.929,y:0.075,z:-13.978},t:0.859},
  {id:'delay_A_fire_53',kind:'fire',from:{x:26.125,y:1.6,z:-22.725},yaw:-0.969,pitch:0.031,mode:'full',side:'def',purpose:'delay:A fire on the Short gate',lands:{x:14.858,y:1.663,z:-11.53},t:1.219},
  {id:'delay_A_fire_54',kind:'fire',from:{x:24.375,y:1.6,z:-27.625},yaw:-0.689,pitch:0.058,mode:'full',side:'def',purpose:'delay:A fire on the Short gate',lands:{x:15.103,y:1.665,z:-11.482},t:1.297},
  {id:'delay_A_he_55',kind:'he',from:{x:31.025,y:0,z:-18.175},yaw:0.864,pitch:-0.209,mode:'medium',side:'def',purpose:'delay:A he on Long',lands:{x:30.292,y:0.012,z:-10.123},t:1.609},
  {id:'delay_A_he_56',kind:'he',from:{x:21.925,y:1.6,z:-24.475},yaw:0.532,pitch:0.279,mode:'medium',side:'def',purpose:'delay:A he on Long',lands:{x:30.367,y:0.084,z:-10.144},t:1.609},
  {id:'delay_A_he_57',kind:'he',from:{x:24.375,y:1.6,z:-27.625},yaw:-0.667,pitch:-0.054,mode:'full',side:'def',purpose:'delay:A he on Short',lands:{x:14.912,y:1.732,z:-9.028},t:1.609},
  {id:'delay_A_he_58',kind:'he',from:{x:26.125,y:1.6,z:-22.725},yaw:-0.908,pitch:-0.122,mode:'full',side:'def',purpose:'delay:A he on Short',lands:{x:15.198,y:1.655,z:-9.526},t:1.609},
  {id:'delay_A_flash_59',kind:'flash',from:{x:24.375,y:1.6,z:-27.625},yaw:0.283,pitch:0.236,mode:'medium',side:'def',purpose:'delay:A flash on Long',lands:{x:29.052,y:0.298,z:-11.527},t:1.609},
  {id:'delay_A_flash_60',kind:'flash',from:{x:31.025,y:0,z:-18.175},yaw:0.969,pitch:0.349,mode:'medium',side:'def',purpose:'delay:A flash on Long',lands:{x:29.39,y:0.442,z:-10.593},t:1.609},
  {id:'delay_A_flash_61',kind:'flash',from:{x:24.375,y:1.6,z:-27.625},yaw:-0.698,pitch:0.396,mode:'full',side:'def',purpose:'delay:A flash on Short',lands:{x:14.923,y:6.693,z:-10.161},t:1.609},
  {id:'delay_A_flash_62',kind:'flash',from:{x:31.025,y:0,z:-18.175},yaw:-1.058,pitch:0.756,mode:'full',side:'def',purpose:'delay:A flash on Short',lands:{x:14.932,y:11.872,z:-9.107},t:1.609},
  {id:'delay_B_smoke_63',kind:'smoke',from:{x:-23.925,y:0,z:-23.075},yaw:-0.85,pitch:-0.295,mode:'full',side:'def',purpose:'delay:B smoke on B Main',lands:{x:-28.616,y:0.007,z:-10.533},t:1.781},
  {id:'delay_B_smoke_64',kind:'smoke',from:{x:-19.025,y:0,z:-18.525},yaw:-1.175,pitch:-0.126,mode:'full',side:'def',purpose:'delay:B smoke on B Main',lands:{x:-28.935,y:0.009,z:-10.081},t:1.828},
  {id:'delay_B_smoke_65',kind:'smoke',from:{x:-26.375,y:2.4,z:-27.975},yaw:-0.62,pitch:-0.218,mode:'medium',side:'def',purpose:'delay:B smoke on B Main',lands:{x:-28.903,y:0.007,z:-12.566},t:2.5},
  {id:'delay_B_smoke_66',kind:'smoke',from:{x:-19.025,y:0,z:-22.025},yaw:0.279,pitch:-0.236,mode:'full',side:'def',purpose:'delay:B smoke on the side door',lands:{x:-14.73,y:0.011,z:-17.097},t:1.406},
  {id:'delay_B_smoke_67',kind:'smoke',from:{x:-19.025,y:0,z:-18.525},yaw:1.026,pitch:-0.168,mode:'full',side:'def',purpose:'delay:B smoke on the side door',lands:{x:-13.533,y:0.009,z:-12.012},t:1.578},
  {id:'delay_B_smoke_68',kind:'smoke',from:{x:-23.925,y:0,z:-23.075},yaw:0.389,pitch:-0.312,mode:'medium',side:'def',purpose:'delay:B smoke on the side door',lands:{x:-19.178,y:0.01,z:-15.485},t:1.625},
  {id:'delay_B_fire_69',kind:'fire',from:{x:-30.575,y:0,z:-22.025},yaw:-0.428,pitch:0.349,mode:'medium',side:'def',purpose:'delay:B fire on B Main',lands:{x:-29.845,y:0.054,z:-10.795},t:1.453},
  {id:'delay_B_fire_70',kind:'fire',from:{x:-17.625,y:0,z:-23.075},yaw:-0.927,pitch:0.099,mode:'full',side:'def',purpose:'delay:B fire on B Main',lands:{x:-29.827,y:0.053,z:-9.486},t:1.422},
  {id:'delay_B_fire_71',kind:'fire',from:{x:-17.625,y:0,z:-23.075},yaw:0.436,pitch:0.838,mode:'full',side:'def',purpose:'delay:B fire on the side door',lands:{x:-18.288,y:0.057,z:-14.712},t:1.203},
  {id:'delay_B_fire_72',kind:'fire',from:{x:-19.025,y:0,z:-18.525},yaw:0.183,pitch:1.248,mode:'full',side:'def',purpose:'delay:B fire on the side door',lands:{x:-18.312,y:0.108,z:-14.677},t:0.922},
  {id:'delay_B_he_73',kind:'he',from:{x:-30.575,y:0,z:-22.025},yaw:-0.372,pitch:0.023,mode:'medium',side:'def',purpose:'delay:B he on B Main',lands:{x:-29.882,y:0.057,z:-9.067},t:1.609},
  {id:'delay_B_he_74',kind:'he',from:{x:-23.925,y:0,z:-23.075},yaw:-0.96,pitch:-0.112,mode:'full',side:'def',purpose:'delay:B he on B Main',lands:{x:-29.944,y:0.02,z:-11.523},t:1.609},
  {id:'delay_B_flash_75',kind:'flash',from:{x:-19.025,y:0,z:-22.025},yaw:-1.002,pitch:0.12,mode:'full',side:'def',purpose:'delay:B flash on B Main',lands:{x:-29.173,y:0.284,z:-9.346},t:1.609},
  {id:'delay_B_flash_76',kind:'flash',from:{x:-19.025,y:0,z:-18.525},yaw:-1.192,pitch:0.099,mode:'full',side:'def',purpose:'delay:B flash on B Main',lands:{x:-29.625,y:0.378,z:-10.066},t:1.609},
  {id:'delay_mid_smoke_77',kind:'smoke',from:{x:0.925,y:0,z:-7.325},yaw:0.349,pitch:-0.222,mode:'full',side:'def',purpose:'delay:mid smoke on Mid',lands:{x:2.482,y:0.009,z:2.523},t:1.547},
  {id:'delay_mid_smoke_78',kind:'smoke',from:{x:3.025,y:0,z:-18.875},yaw:-0.873,pitch:0.009,mode:'full',side:'def',purpose:'delay:mid smoke on Mid',lands:{x:4.491,y:0.24,z:0.038},t:2.672},
  {id:'delay_mid_smoke_79',kind:'smoke',from:{x:-0.125,y:0,z:-10.825},yaw:0,pitch:-0.297,mode:'medium',side:'def',purpose:'delay:mid smoke on Mid',lands:{x:-0.125,y:0.006,z:3.283},t:1.828},
  {id:'delay_mid_flash_80',kind:'flash',from:{x:1.625,y:0,z:-12.575},yaw:-0.087,pitch:0.925,mode:'full',side:'def',purpose:'delay:mid flash on Mid',lands:{x:0.306,y:14.405,z:2.501},t:1.609},
  {id:'delay_mid_flash_81',kind:'flash',from:{x:-0.125,y:0,z:-10.825},yaw:0.009,pitch:0.611,mode:'full',side:'def',purpose:'delay:mid flash on Mid',lands:{x:0.007,y:0.098,z:4.339},t:1.609},
  {id:'delay_mid_fire_82',kind:'fire',from:{x:0.925,y:0,z:-7.325},yaw:-1.396,pitch:0.689,mode:'full',side:'def',purpose:'delay:mid fire on Mid Gate',lands:{x:0.233,y:0.078,z:-6.256},t:0.672},
  {id:'delay_mid_fire_83',kind:'fire',from:{x:-0.125,y:0,z:-10.825},yaw:0,pitch:-0.218,mode:'medium',side:'def',purpose:'delay:mid fire on Mid Gate',lands:{x:-0.125,y:0.061,z:-4.595},t:0.531},
  {id:'delay_mid_he_84',kind:'he',from:{x:-0.125,y:0,z:-10.825},yaw:0.066,pitch:-0.073,mode:'medium',side:'def',purpose:'delay:mid he on Mid',lands:{x:0.921,y:0.044,z:4.926},t:1.609},
  {id:'delay_mid_he_85',kind:'he',from:{x:0.925,y:0,z:-7.325},yaw:0.449,pitch:0.895,mode:'full',side:'def',purpose:'delay:mid he on Mid',lands:{x:-0.13,y:0.165,z:1.046},t:1.609},
  {id:'retake_A_flash_86',kind:'flash',from:{x:29.975,y:0,z:-11.875},yaw:-1.833,pitch:1.117,mode:'full',side:'def',purpose:'retake:A flash on A',lands:{x:19.408,y:16.635,z:-14.706},t:1.609},
  {id:'retake_A_flash_87',kind:'flash',from:{x:8.975,y:0,z:-18.875},yaw:-1.737,pitch:0.232,mode:'full',side:'def',purpose:'retake:A flash on A',lands:{x:17.817,y:2.022,z:-22.214},t:1.609},
  {id:'retake_A_fire_88',kind:'fire',from:{x:29.975,y:0,z:-11.875},yaw:-2.618,pitch:0.079,mode:'medium',side:'def',purpose:'retake:A fire on the arcade',lands:{x:26.115,y:1.664,z:-18.561},t:0.688},
  {id:'retake_A_fire_89',kind:'fire',from:{x:8.975,y:0,z:-18.875},yaw:2.278,pitch:0.148,mode:'full',side:'def',purpose:'retake:A fire on the arcade',lands:{x:22.633,y:1.651,z:-28.662},t:1.328},
  {id:'retake_B_he_90',kind:'he',from:{x:-12.025,y:0,z:-16.425},yaw:-1.288,pitch:0.061,mode:'medium',side:'def',purpose:'retake:B he on the pillar',lands:{x:-26.369,y:0.059,z:-15.058},t:1.609},
  {id:'retake_B_he_91',kind:'he',from:{x:-13.075,y:0,z:-18.875},yaw:-0.881,pitch:0.065,mode:'full',side:'def',purpose:'retake:B he on the pillar',lands:{x:-30.278,y:0.551,z:-19.313},t:1.609},
  {id:'retake_A_he_92',kind:'he',from:{x:29.975,y:0,z:-11.875},yaw:2.072,pitch:0.288,mode:'full',side:'def',purpose:'retake:A he on the court',lands:{x:26.235,y:1.657,z:-18.576},t:1.609},
  {id:'retake_A_he_93',kind:'he',from:{x:11.075,y:0,z:-18.525},yaw:2.391,pitch:0.099,mode:'full',side:'def',purpose:'retake:A he on the court',lands:{x:25.908,y:1.664,z:-18.992},t:1.609}
];
// THROWS:END
export function createLayout() {
  const boxes = [], ramps = [], props = [], zones = [], spots = [];
  const B = (id, x0, x1, y0, y1, z0, z1, mat = 'plaster', tag = 'wall', style, extra) => { const b = { id, min: [x0, y0, z0], max: [x1, y1, z1], mat, tag }; if (style) b.style = style; if (extra) Object.assign(b, extra); boxes.push(b); return b; };
  // A wall with openings. `gaps` = [[from, to, headHeight, name]…] along its length; each gets a lintel up to the wall's top. base = floor height.
  const wall = (id, axis, a0, a1, c0, c1, base, top, gaps, mat, style) => { let at = a0, n = 0; const put = (nm, s, e, y0, y1, st) => e - s > .001 && (axis === 'x' ? B(nm, s, e, y0, y1, c0, c1, mat, 'wall', st) : B(nm, c0, c1, y0, y1, s, e, mat, 'wall', st));
    for (const [s, e, h, nm] of gaps) { put(`${id}_${++n}`, at, s, 0, top, style); put(`${id}_${nm || 'gap' + n}_lintel`, s, e, base + h, top, 'lintel'); at = e; } put(`${id}_${++n}`, at, a1, 0, top, style); };
  const crate = (id, x, z, s, y = 0, h = s, style = 'crate') => B(id, x, x + s, y, y + h, z, z + s, 'wood', 'crate', style, { bang: s < 1.3 });

  // ---------- ground, cut into rectangles so footsteps change ----------
  const cuts = [ // name, x0,x1,z0,z1, mat
    ['B_floor', -32, -16.6, -29, -14, 'stone'], ['bmain_floor', -32, -28.5, -14, -3, 'stone'], ['cistern_floor', -34, -22, -3, 4, 'stone'], ['tunnel_floor', -26, -22, 4, 18, 'stone'],
    ['longdoors_floor', 20, 27, 14, 29, 'tile'], ['gate_floor', -4, 4, -9, -5.5, 'stone'], ['defstreet_floor', -16, 13, -23, -18, 'stone'], ['topmid_floor', -14, 13, 10, 16, 'stone'], ['dspawn_floor', -8, 8, -31, -24, 'stone']];
  const xs = [...new Set([-36, 36, ...cuts.flatMap(c => [c[1], c[2]])])].sort((a, b) => a - b), open = [];
  for (let i = 0; i < xs.length - 1; i++) { const x0 = xs[i], x1 = xs[i + 1], cs = cuts.filter(c => c[1] <= x0 && c[2] >= x1).sort((a, b) => a[3] - b[3]); let z = -32;
    for (const [z0, z1] of [...cs.map(c => [c[3], c[4]]), [34, 34]]) { if (z0 > z) { const p = open.find(o => o.x1 === x0 && o.z0 === z && o.z1 === z0); if (p) p.x1 = x1; else open.push({ x0, x1, z0: z, z1: z0 }); } z = z1; } }
  for (const c of cuts) B(c[0], c[1], c[2], -1, 0, c[3], c[4], c[5], 'floor'); open.forEach((o, i) => B('ground_' + i, o.x0, o.x1, -1, 0, o.z0, o.z1, 'dirt', 'floor'));

  // ---------- town wall ----------
  B('town_s', -36, 36, 0, 8.5, 33, 34, 'brick', 'wall', 'perimeter'); B('town_n', -36, 36, 0, 8.5, -32, -31, 'brick', 'wall', 'perimeter');
  B('town_w', -36, -34, 0, 8.5, -3, 33, 'brick', 'wall', 'perimeter'); B('town_e', 34, 36, 0, 8.5, -19.7, 18, 'brick', 'wall', 'perimeter');

  // ---------- attackers' side: Caravan Yard, Salt Road, Market Street ----------
  B('h_yard_n', -10, 10, 0, 7.2, 16, 22, 'plaster', 'wall', 'house');
  wall('yard_w', 'z', 22, 33, -10, -9, 0, 5.2, [[23.4, 26.4, 3.2, 'gate']], 'stone', 'gatehouse'); wall('yard_e', 'z', 22, 33, 9, 10, 0, 5.2, [[23.4, 26.2, 3.2, 'gate']], 'stone', 'gatehouse');
  B('h_saltroad_s', -22, -10, 0, 5.8, 29, 33, 'plaster', 'wall', 'shop'); B('h_market_s', 10, 27, 0, 7.6, 29, 33, 'plaster', 'wall', 'shop'); B('h_spice', 13, 20, 0, 5.6, 17, 23, 'plaster', 'wall', 'shop'); B('h_tannery_s', -34, -22, 0, 7, 30, 33, 'brick', 'wall', 'house');
  B('market_arch', 10, 13, 3.1, 7.2, 17.5, 21, 'stone', 'roof', 'mass'); B('saltroad_butt', -16.4, -15, 0, 5.8, 26.4, 29, 'plaster', 'wall', 'shop');
  B('yard_truck', -1.2, 1.2, 0, 2.6, 23, 28.4, 'metal', 'cover', 'truckbed'); B('yard_trough', 4.6, 7, 0, .9, 22, 22.9, 'stone', 'cover', 'trough');
  crate('saltroad_crate_a', -18.6, 23, 1.6, 0, 1.45); crate('market_crate_a', 14.4, 23, 1.6); crate('market_crate_b', 16, 23, 1.2, 0, 1.1);

  // ---------- east: Long Doors, Long ----------
  wall('ld_w', 'z', 17, 29, 20, 20.6, 0, 6.2, [[25.7, 28.5, 3, 'door']], 'plaster', 'house'); wall('ld_e', 'z', 14, 29, 26.4, 27, 0, 6.2, [[14.8, 17.6, 3, 'door']], 'plaster', 'house');
  B('ld_roof_a', 20.6, 26.4, 3.8, 6.2, 17, 29, 'wood', 'roof', 'mass'); B('ld_roof_b', 20, 26.4, 3.8, 6.2, 14, 17, 'wood', 'roof', 'mass');
  B('ld_leaf_w1', 20.6, 22, 0, 2.9, 25.58, 25.68, 'wood', 'door', 'leaf', { bang: true }); B('ld_leaf_w2', 20.6, 22, 0, 2.9, 28.52, 28.62, 'wood', 'door', 'leaf', { bang: true });
  B('ld_leaf_e1', 27, 28.4, 0, 2.9, 17.62, 17.72, 'wood', 'door', 'leaf', { bang: true }); B('ld_leaf_e2', 27, 28.4, 0, 2.9, 14.68, 14.78, 'wood', 'door', 'leaf', { bang: true });
  crate('ld_crate_a', 24.8, 24, 1.6); crate('ld_crate_b', 25.2, 22.8, 1.2, 0, 1.1); crate('ld_crate_c', 20, 14, 1.6, 0, 1.45);
  B('h_long_s', 27, 36, 0, 7.4, 18, 33, 'plaster', 'wall', 'house');
  B('h_long_w', 20, 27, 0, 7.8, 1, 14, 'plaster', 'wall', 'house'); B('h_topmid_e', 13, 20, 0, 7.8, 1, 17, 'plaster', 'wall', 'house'); B('long_buttress', 32, 34, 0, 8.5, 1, 4, 'stone', 'wall', 'gatehouse');
  B('long_cart', 27, 29.4, 0, 1.45, -2.6, -1, 'wood', 'cover', 'cart', { bang: true }); crate('long_crate_a', 32.4, -8.6, 1.6, 0, 1.9); crate('long_crate_b', 32.8, -7, 1.2, 0, 1.1); crate('long_crate_c', 32.4, 9.6, 1.6, 0, 1.45);
  B('long_sand', 31.4, 33.2, 0, 1.1, -17, -16.4, 'sandbag', 'cover', 'sandbags');

  // ---------- A: the khan. Court floor at 1.6 ----------
  B('A_court', 13, 27, 0, 1.6, -30, -15, 'tile', 'floor', 'khan');
  B('khan_n', 13, 27, 0, 8, -31, -30, 'stone', 'wall', 'khan'); B('khan_e', 27, 36, 0, 8, -31, -19.7, 'stone', 'wall', 'khan'); B('khan_s', 17, 27, 0, 6.6, -15, 1, 'stone', 'wall', 'khan'); B('h_guard', 8, 12.4, 0, 7.6, -31, -23, 'stone', 'wall', 'house');
  wall('khan_w', 'z', -31, -18, 12.4, 13, 1.6, 8, [[-22.6, -19.4, 3.2, 'gate']], 'stone', 'khan');
  ramps.push({ id: 'A_stair_def', min: [9.2, 0, -22.6], max: [12.4, 1.6, -19.4], dir: '+x', mat: 'stone', stair: true }, { id: 'A_stair_long', min: [27, 0, -19.7], max: [30.4, 1.6, -15.4], dir: '-x', mat: 'stone', stair: true });
  B('A_gate_sill', 12.4, 13, 0, 1.6, -22.6, -19.4, 'stone', 'floor', 'slab'); B('A_stair_kerb', 27, 30.4, 0, 2, -15.4, -15, 'stone', 'wall', 'parapet');
  for (const [i, x] of [16, 19.3, 22.6, 25.9].entries()) B('A_col_' + (i + 1), x, x + .5, 1.6, 5, -27.2, -26.7, 'stone', 'wall', 'column');
  B('A_arcade_roof', 13, 27, 5, 5.5, -30, -26.6, 'stone', 'roof', 'khan');
  crate('A_box_low', 23.9, -21.6, 1.2, 1.6); crate('A_box_high', 25.1, -21.8, 1.6, 1.6, 2.4); // boost: 1.2 then 2.4
  crate('A_box_nw', 16.4, -26.2, 1.6, 1.6, 1.45); B('A_sand', 19.6, 21.6, 1.6, 2.7, -18.2, -17.6, 'sandbag', 'cover', 'sandbags'); B('A_wellhouse', 15.2, 17, 1.6, 4.4, -21.4, -19.6, 'stone', 'cover', 'well');
  B('A_pallet', 23.4, 25, 1.6, 2.7, -29.8, -28.6, 'cloth', 'cover', 'pallet');

  // ---------- mid ----------
  B('h_mid_e', 4, 13, 0, 6, 1, 10, 'plaster', 'wall', 'house'); B('h_mid_w', -14, -4, 0, 5.4, 7, 10, 'plaster', 'wall', 'shop'); B('h_saltoffice', -10, -4, 0, 7.6, -18, 3.5, 'plaster', 'wall', 'house'); B('h_dyer', 4, 13, 0, 8, -18, -3, 'plaster', 'wall', 'house');
  B('mid_well', -1.1, 1.1, 0, 1.1, 11.6, 13.8, 'stone', 'cover', 'well'); B('topmid_stall', -8.6, -6, 0, 1.1, 10, 11.2, 'wood', 'cover', 'stall', { bang: true }); crate('topmid_crate', 7.4, 14.4, 1.6, 0, 1.9);
  crate('mid_crate_a', 2.4, 4.6, 1.6, 0, 1.45); crate('mid_crate_b', 2.8, 6.2, 1.2, 0, 1.1); crate('mid_crate_c', -4, -2.4, 1.6, 0, 1.9);
  // Mid Gate: a 3.5 m deep gatehouse. Two sliding leaves hang on rails in different planes, so you walk an S between them and there is a 0.25 m slit straight through.
  B('gate_w', -4, -1.75, 0, 6.6, -9, -5.5, 'stone', 'wall', 'gatehouse'); B('gate_e', 1.75, 4, 0, 6.6, -9, -5.5, 'stone', 'wall', 'gatehouse'); B('gate_top', -1.75, 1.75, 3.4, 6.6, -9, -5.5, 'stone', 'roof', 'gatehouse');
  B('gate_leaf_s', -1.75, -.13, 0, 3.4, -6.0, -5.88, 'wood', 'door', 'leaf', { bang: true }); B('gate_leaf_n', .12, 1.75, 0, 3.4, -8.62, -8.5, 'wood', 'door', 'leaf', { bang: true });
  crate('defmid_crate_a', -.9, -14.4, 1.6, 0, 1.9); crate('defmid_crate_b', .7, -14.2, 1.2, 0, 1.1); B('backmid_stub', -4, -1.1, 0, 7.6, -18, -17.2, 'plaster', 'wall', 'house');
  // Short: up from mid to the court's level
  ramps.push({ id: 'short_stair', min: [4, 0, -2.6], max: [7.4, 1.6, 1], dir: '+x', mat: 'stone', stair: true });
  B('short_wall', 4, 7.4, 0, 2.7, -3, -2.6, 'stone', 'wall', 'parapet');
  B('short_floor_a', 7.4, 17, 0, 1.6, -3, 1, 'stone', 'floor', 'slab'); B('short_floor_b', 13, 17, 0, 1.6, -15, -3, 'stone', 'floor', 'slab');
  B('short_jamb_w', 13, 13.6, 1.6, 7.4, -15, -14.4, 'stone', 'wall', 'khan'); B('short_jamb_e', 16.4, 17, 1.6, 7.4, -15, -14.4, 'stone', 'wall', 'khan'); B('short_gate_lintel', 13.6, 16.4, 4.6, 7.4, -15, -14.4, 'stone', 'wall', 'lintel');
  crate('short_crate', 15.8, -2.2, 1.2, 1.6, 1.1); B('short_screen', 13, 14.5, 1.6, 3.7, -7.6, -7.5, 'wood', 'cover', 'screen', { bang: true });

  // ---------- connector, side yard, dock ----------
  B('h_weavers', -22, -14, 0, 7.6, -4, 23, 'plaster', 'wall', 'house'); B('conn_arch', -14, -10, 3.1, 6.8, -4, 1, 'stone', 'roof', 'mass');
  B('side_stack', -14, -11.7, 0, 2.2, -11, -9.8, 'wood', 'cover', 'saltcrate', { bang: true }); crate('conn_crate_b', -13.8, -9.8, 1.2, 0, 1.1);
  wall('conn_wall', 'x', -16, -10, -18.6, -17.8, 0, 5.4, [[-14.4, -12.2, 2.8, 'door']], 'brick', 'warehouse');
  crate('dock_crate_a', -13.6, -24.8, 1.6, 0, 1.9); crate('dock_crate_b', -13.4, -23.2, 1.2, 0, 1.1); B('dock_pallet', -16, -14.4, 0, 1.1, -21.6, -20.4, 'cloth', 'cover', 'pallet');

  // ---------- defenders' side ----------
  wall('dspawn_s', 'x', -8, 8, -24, -23, 0, 6, [[-7.4, -3.4, 3.2, 'gate']], 'stone', 'gatehouse'); B('h_dspawn_w', -10, -8, 0, 7.6, -31, -23, 'plaster', 'wall', 'house'); B('h_dock_n', -16.6, -10, 0, 7, -31, -29, 'brick', 'wall', 'warehouse');
  B('checkpoint', -1.4, 1, 0, 2.7, -23, -20.2, 'sheet', 'cover', 'stall'); B('street_butt', 6, 7.4, 0, 7.2, -20.4, -18, 'stone', 'wall', 'gatehouse');

  // ---------- B: the salt warehouse, clear height 6 ----------
  B('wh_w', -36, -32, 0, 8, -31, -3, 'brick', 'wall', 'warehouse'); B('wh_n', -32, -16.6, 0, 8, -31, -29, 'brick', 'wall', 'warehouse');
  wall('wh_e', 'z', -29, -13.4, -16.6, -16, 0, 7, [[-28, -24.6, 3.4, 'loading'], [-17.2, -15, 2.6, 'side']], 'brick', 'warehouse'); wall('wh_s', 'x', -32, -16.6, -14, -13.4, 0, 7, [[-31.6, -28.9, 2.8, 'main']], 'brick', 'warehouse');
  { const cut = [-32, -29.4, -28, -21.6, -20.2, -16.6]; for (let i = 0; i < 5; i++) if (i % 2) { B(`wh_roof_${i}n`, cut[i], cut[i + 1], 6, 6.4, -29, -25, 'sheet', 'roof', 'warehouse'); B(`wh_roof_${i}s`, cut[i], cut[i + 1], 6, 6.4, -17.6, -14, 'sheet', 'roof', 'warehouse'); } else B('wh_roof_' + i, cut[i], cut[i + 1], 6, 6.4, -29, -14, 'sheet', 'roof', 'warehouse'); } // two skylights, x -29.4..-28 and -21.6..-20.2, z -25..-17.6
  for (const [i, [x, z]] of [[-28.6, -24.4], [-20.8, -24.4], [-28.6, -17.4], [-20.8, -17.4]].entries()) B('B_pillar_' + (i + 1), x, x + .6, 0, 6, z, z + .6, 'brick', 'wall', 'pillar');
  B('B_catwalk', -32, -21.6, 2.2, 2.4, -29, -27, 'wood', 'floor', 'slab'); ramps.push({ id: 'B_stair', min: [-21.6, 0, -29], max: [-18.2, 2.4, -27.4], dir: '-x', mat: 'wood', stair: true });
  B('B_rail_a', -30, -27.4, 2.4, 3.5, -27.06, -27, 'sheet', 'cover', 'railpanel', { bang: true }); B('B_rail_b', -24.6, -22.6, 2.4, 3.5, -27.06, -27, 'sheet', 'cover', 'railpanel', { bang: true });
  crate('B_box_low', -32, -27, 1.2, 0, 1.2, 'saltcrate'); // boost: 1.2 then the catwalk at 2.4
  crate('B_box_big', -21.6, -22, 1.6, 0, 1.9, 'saltcrate'); crate('B_box_mid', -21.6, -20.4, 1.2, 0, 1.1, 'saltcrate'); crate('B_box_west', -29.6, -21.2, 1.6, 0, 1.45, 'saltcrate'); B('B_pallet_s', -25.6, -23.6, 0, 1.1, -16.6, -15.4, 'cloth', 'cover', 'pallet'); B('B_pallet_e', -18.2, -16.6, 0, 1.1, -21, -19.2, 'cloth', 'cover', 'pallet');

  // ---------- west: Tannery Yard, Tunnel, Cistern, B Main ----------
  B('h_tannery', -34, -26, 0, 6.6, 4, 18, 'brick', 'wall', 'house'); B('tunnel_mass', -26, -22, 3.2, 6.8, 4, 18, 'stone', 'roof', 'mass'); B('cistern_mass', -34, -22, 3.8, 7, -3, 4, 'stone', 'roof', 'mass'); B('bmain_mass', -32, -28.5, 3.2, 7, -13.4, -3, 'stone', 'roof', 'mass');
  B('h_cooper_a', -28.5, -22, 0, 7.2, -13.4, -3, 'brick', 'wall', 'warehouse'); B('h_cooper_b', -22, -16, 0, 7.2, -13.4, -4, 'brick', 'wall', 'warehouse');
  B('cistern_col_a', -27.6, -26.8, 0, 3.8, -.4, .4, 'stone', 'wall', 'pillar'); B('cistern_col_b', -31.4, -30.6, 0, 3.8, .8, 1.6, 'stone', 'wall', 'pillar'); crate('cistern_crate', -34, 2.4, 1.6, 0, 1.45);
  crate('tannery_crate_a', -34, 18, 1.6); crate('tannery_crate_b', -32.4, 18, 1.2, 0, 1.1); B('tannery_vat', -29.6, -27.2, 0, 1.1, 24.2, 26.6, 'stone', 'cover', 'well');
  B('tunnel_screen', -26, -24.2, 0, 3.2, 12, 12.1, 'wood', 'cover', 'screen', { bang: true }); B('tunnel_pier', -23.8, -22, 0, 3.2, 7.4, 8.4, 'stone', 'wall', 'pillar');

  // ---------- callouts ----------
  const Z = (name, x0, x1, z0, z1, y0 = -.5, y1 = 8) => zones.push({ name, min: [x0, y0, z0], max: [x1, y1, z1] });
  Z('Caravan Yard', -10, 10, 22, 33); Z('Salt Road', -22, -10, 23, 29); Z('Mid Alley', -14, -10, 16, 23); Z('Tannery Yard', -34, -22, 18, 30); Z('Tunnel', -26, -22, 4, 18); Z('Cistern', -34, -22, -3, 4); Z('B Main', -32, -28.5, -14, -3);
  Z('Market Street', 10, 20, 23, 29); Z('Market Arch', 10, 13, 16, 23); Z('Long Doors', 20, 27, 14, 29); Z('Long Corner', 27, 34, 9, 18); Z('Long', 27, 34, -11, 9); Z('A Stairs', 27, 34, -19.7, -11);
  Z('Top Mid', -14, 13, 10, 16); Z('Mid', -4, 4, -5.5, 10); Z('Mid Gate', -4, 4, -9, -5.5); Z('Back Mid', -4, 4, -18, -9); Z('Short Stairs', 4, 7.4, -3, 1); Z('Short', 7.4, 17, -3, 1); Z('Short', 13, 17, -15, -3);
  Z('Connector', -14, -4, 3.5, 7); Z('Connector', -14, -10, -4, 3.5); Z('Side Yard', -16, -10, -18.6, -4); Z('Dock', -16, -10, -29, -18.6); Z('Warden Street', -10, 13, -23, -18); Z('Warden Post', -8, 8, -31, -23);
  Z('A Site', 13, 27, -26.6, -14.4); Z('Arcade', 13, 27, -30, -26.6); Z('B Site', -32, -16, -29, -13.4, -.5, 6); Z('Catwalk', -32, -21.6, -29, -27, 2.3, 6);

  // ---------- where bots stand; the pair after y is the point they look at ----------
  const P = (id, x, z, y, lx, lz, site, role, side) => spots.push({ id, x, y, z, yaw: +Math.atan2(lx - x, lz - z).toFixed(3), site, role, side });
  P('A_anchor_arcade', 24.2, -27.6, 1.6, 15, -15, 'A', 'anchor', 'def'); P('A_anchor_box', 26.2, -22.6, 1.6, 15, -15, 'A', 'anchor', 'def'); P('A_anchor_nw', 15.4, -25.4, 1.6, 27, -17.5, 'A', 'anchor', 'def'); P('A_fwd_long', 31, -18.2, 0, 31.2, 16, 'A', 'forward', 'def'); P('A_fwd_crates', 31.8, -9.4, 0, 30.6, 12, 'A', 'forward', 'def'); P('A_fwd_short', 15.6, -13.6, 1.6, 15.1, 0, 'A', 'forward', 'def');
  P('B_anchor_cat', -26.4, -28, 2.4, -30.2, -14, 'B', 'anchor', 'def'); P('B_anchor_box', -19.2, -18.6, 0, -30.2, -14, 'B', 'anchor', 'def'); P('B_anchor_ne', -17.6, -23, 0, -17.6, -14.4, 'B', 'anchor', 'def'); P('B_fwd_main', -29.6, -15, 0, -30.4, 0, 'B', 'forward', 'def'); P('B_fwd_side', -15.2, -17, 0, -12.8, -2, 'B', 'forward', 'def'); P('B_anchor_west', -30.6, -22, 0, -17, -16.2, 'B', 'anchor', 'def');
  P('mid_def_gate', .8, -7.2, 0, 1.6, 10, 'mid', 'anchor', 'def'); P('mid_def_back', -2.4, -13.6, 0, .4, -7, 'mid', 'anchor', 'def'); P('mid_def_slit', 0, -11, 0, 0, 12, 'mid', 'peek', 'def'); P('mid_def_short', 8, -1.2, 1.6, 0, 1.4, 'mid', 'forward', 'def'); P('mid_def_conn', -12.4, -1.6, 0, -12, 6.6, 'mid', 'forward', 'def'); P('mid_def_street', 3, -19, 0, 2.8, -9, 'mid', 'anchor', 'def');
  P('A_stage_long', 29.4, 7, 0, 31, -14, 'A', 'stage', 'atk'); P('A_stage_corner', 28.8, 13.4, 0, 30.9, -10, 'A', 'stage', 'atk'); P('A_stage_short', 14.4, -1, 1.6, 15.4, -15, 'A', 'stage', 'atk'); P('A_stage_short2', 11, -.4, 1.6, 17, -1, 'A', 'stage', 'atk'); P('A_stage_doors', 24, 17.6, 0, 27, 16, 'A', 'stage', 'atk'); P('A_peek_long', 31.2, 4.8, 0, 30.9, -17, 'A', 'peek', 'atk');
  P('B_stage_cistern', -29.8, -1.6, 0, -30.2, -14, 'B', 'stage', 'atk'); P('B_stage_cistern2', -25.4, 2.6, 0, -31, -3, 'B', 'stage', 'atk'); P('B_stage_main', -30.8, -7.4, 0, -30.2, -17, 'B', 'stage', 'atk'); P('B_stage_yard', -13, -12, 0, -16.3, -16.2, 'B', 'stage', 'atk'); P('B_peek_side', -14.8, -14.2, 0, -17, -16.6, 'B', 'peek', 'atk'); P('B_stage_conn', -13, -2.6, 0, -13.4, -16, 'B', 'stage', 'atk');
  P('mid_stage_top', -3, 14.8, 0, .6, -5, 'mid', 'stage', 'atk'); P('mid_peek_well', 0, 14.6, 0, 0, -8, 'mid', 'peek', 'atk'); P('mid_peek_crate', 1.8, 6.8, 0, .5, -5.5, 'mid', 'peek', 'atk'); P('mid_lurk_conn', -9, 5.2, 0, -3, 4.6, 'mid', 'lurk', 'atk'); P('mid_lurk_short', 9, -.2, 1.6, 0, -1, 'mid', 'lurk', 'atk'); P('A_lurk_longhalf', 31.4, 5.2, 0, 31.4, -9, 'A', 'lurk', 'atk'); P('B_lurk_tunnel', -23, 14, 0, -23.8, 10, 'B', 'lurk', 'atk');
  P('A_post_long', 31.2, -5, 0, 26, -18.6, 'A', 'postplant', 'atk'); P('A_post_short', 15.6, -12.6, 1.6, 17, -17, 'A', 'postplant', 'atk'); P('A_post_arcade', 22.6, -28.6, 1.6, 21, -20, 'A', 'postplant', 'atk'); P('A_post_box', 26.2, -18.6, 1.6, 13, -20, 'A', 'postplant', 'atk'); P('B_post_main', -30.6, -11.6, 0, -28.4, -19, 'B', 'postplant', 'atk'); P('B_post_cat', -31.2, -28, 2.4, -16.6, -26.3, 'B', 'postplant', 'atk'); P('B_post_west', -30.8, -20.4, 0, -16.6, -25.6, 'B', 'postplant', 'atk'); P('B_post_sw', -26.4, -15, 0, -16.6, -16.3, 'B', 'postplant', 'atk');

  // ---------- dressing. n/s/e/w = the way a wall-hung thing faces ----------
  const F = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }; let seed = 1; const D = (kind, x, y, z, f = 's', o) => props.push({ kind, x, y, z, rot: +(typeof f === 'number' ? f : F[f]).toFixed(3), scale: 1, seed: seed++, ...o });
  const solid = (kind, id, x, z, y = 0, o) => { const [r, h, m] = kind === 'barrel' ? [.29, .88, 'metal'] : [.27, .75, 'brick']; B(id, x - r, x + r, y, y + h, z - r, z + r, m, 'prop', kind); D(kind, x, y, z, seed * 1.7 % 6.28, { box: id }); };
  // arrow worked out from where the way goes next (tx, tz)
  const sign = (text, x, y, z, f, tx, tz) => { const r = F[f], dx = tx - x, dz = tz - z, side = dx * Math.cos(r) - dz * Math.sin(r), into = -(dx * Math.sin(r) + dz * Math.cos(r)); D('sign', x, y, z, f, { text, arrow: into < 0 || Math.abs(side) > into * .7 ? (side > 0 ? 'right' : 'left') : 'up' }); };
  sign('A', 9, 2.5, 27.4, 'w', 9, 24.8); sign('B', -9, 2.5, 27.6, 'e', -9, 24.9); sign('A', 20, 2.6, 24.6, 'w', 20, 27.1); sign('B', -14, 2.7, 22.2, 'e', -11, 15); sign('B', -22, 2.7, 21, 'w', -24, 17); sign('A', 27, 2.7, 13.4, 'e', 30, 0); sign('A', 5, 2.7, 10, 's', 3.4, 4); sign('B', -5, 2.7, 10, 's', -3.4, 4);
  sign('A', 4, 2.8, 2.6, 'w', 5, -1); sign('B', -4, 2.8, 2.4, 'e', -5, 5.2); sign('A', 1.9, 2.6, -5.5, 's', 4.4, -1.6); sign('B', -14, 2.7, 6.2, 'e', -12, 0); sign('B', -22, 2.5, 2.8, 'w', -30, -3); sign('B', -28.7, 2.5, -13.4, 's', -30.4, -15); sign('B', -16, 3.4, -14.4, 'e', -17, -16); sign('B', -16, 4.4, -23.8, 'e', -17, -26.3); sign('A', 34, 2.8, -13.6, 'w', 28, -17.5); sign('A', 17, 4, -11.5, 'w', 15, -16);
  sign('A', 2.4, 2.6, -23, 's', 11, -21); sign('B', -2.6, 2.6, -23, 's', -14, -22); sign('A', 4.6, 2.7, -18, 'n', 11, -21); sign('A', 12.4, 5.6, -21, 'w', 14, -21); sign('B', -10, 2.7, -14, 'w', -13, -18.4);
  for (const [i, x, z, y] of [['yard_a', 8.7, 32.7], ['yard_b', 8.1, 32.7], ['ld_a', 26.1, 28.7], ['long_a', 33.7, 17.7], ['long_b', 33.7, 17.1], ['longend_a', 33.7, -19.4], ['court_a', 26.7, -29.7, 1.6], ['wh_a', -16.9, -14.3], ['wh_b', -17.5, -14.3], ['cistern_a', -22.3, 3.7], ['tan_a', -22.3, 29.7], ['tan_b', -22.9, 29.7], ['dock_a', -15.7, -28.7], ['post_a', -7.7, -30.7], ['side_a', -10.3, -4.3], ['conn_a', -13.7, 6.7]]) solid('barrel', 'barrel_' + i, x, z, y);
  for (const [i, x, z, y] of [['yard_a', -8.7, 32.7], ['yard_b', -8.1, 32.6], ['road_a', -10.3, 28.7], ['topmid_a', 12.7, 10.3], ['topmid_b', 12.1, 10.3], ['short_a', 16.7, .7, 1.6], ['court_a', 13.3, -15.4, 1.6], ['court_b', 13.9, -15.3, 1.6], ['mid_a', -3.7, 6.7], ['street_a', 12.1, -18.4], ['tunnel_a', -22.3, 17.6], ['corner_a', 27.3, 9.3], ['back_a', 3.7, -9.3], ['ld_b', 20.9, 28.7 - 5.4]]) solid('pot', 'pot_' + i, x, z, y);
  for (const [x, y, z, f] of [[15.8, 2.7, 23, 's'], [18.4, 2.7, 23, 's'], [12.6, 2.8, 29, 'n'], [16.4, 2.8, 29, 'n'], [-12.4, 2.7, 29, 'n'], [-19.6, 2.7, 29, 'n'], [-7.3, 2.8, 10, 's'], [7, 2.8, 10, 's'], [-14, 2.7, 14, 'e'], [4, 2.8, 8, 'w'], [27, 2.9, 3, 'e'], [-16, 4.2, -20.4, 'e'], [22, 4.4, -15, 'n'], [-7, 2.8, -18, 'n'], [-10, 2.8, -7.4, 'w'], [9.8, 4.3, -3, 's']]) D('awning', x, y, z, f);
  for (const [x, y, z, f] of [[-6, 4.4, 22, 's'], [3, 4.6, 22, 's'], [14.4, 4.4, 23, 's'], [-14, 4.4, 19, 'e'], [-4, 4.3, 8.6, 'e'], [4, 4.6, 6, 'w'], [8, 4.4, 10, 's'], [-9.6, 4.3, 10, 's'], [27, 4.6, 7, 'e'], [27, 5, 11.6, 'e'], [34, 4.4, -4, 'w'], [4, 4.6, -12, 'w'], [-4, 4.4, -13, 'e'], [9, 5, -18, 'n'], [-10, 4.4, -12, 'w'], [-22, 4.2, 20.4, 'w'], [8, 4.2, -26, 'w'], [13, 5.2, 5, 'w']]) if (x !== 13 || z !== 5) D('ac', x, y, z, f);
  for (const [x, y, z] of [[-6, 7.2, 21], [6, 7.2, 17], [14, 5.6, 18], [-15, 7.6, 11], [12, 6, 9], [-5, 7.6, -1], [5, 8, -4], [21, 7.8, 2], [-13, 5.4, 8.4], [9, 7.6, -24], [-12, 7, -30], [-21, 5.8, 30]]) D('dish', x, y, z, seed * 1.3 % 6.28);
  for (const [x, y, z, dx, dy, dz] of [[-10, 6.6, 20, -4, .5, -1], [10, 5.4, 20.6, 3, -.3, .8], [-4, 5.1, 8.6, 8, .4, .6], [-4, 6.8, 1.6, 8, -1.1, 2.6], [-4, 7, -13, 8, .4, 1], [27, 7, 10, 7, .6, 1.5], [27, 6.2, -8, 7, .4, -2], [27, 6.6, 6, 7, .2, -4], [-14, 5.2, 22.8, -2, .3, 6.2], [-22, 7, 22, -8, -.6, 8], [14, 5.3, 23, 2.4, -.2, 6], [-16, 6.6, -9, 6, .2, -1.4], [-9, 6.6, -23, 0, .4, 5], [6, 5.6, -23, 1, 1, 5], [-16, 6.4, -24, 6, .6, 1], [13, 7, -24, 14, .4, 2], [17, 6.2, -6, -4, .4, -1]]) D('cable', x, y, z, 0, { dx, dy, dz });
  for (const [x, y, z, f] of [[9, 3.2, 22, 's'], [-14, 3.4, 5.2, 'e'], [4, 3.6, 3.4, 'w'], [13, 4.6, -16.4, 'e'], [27, 4.6, -22, 'w'], [8, 3.2, -28, 'w']]) D('rug', x, y, z, f);
  for (const [x, y, z, f] of [[-9, 2.6, 22.8, 'e'], [9, 2.6, 22.8, 'w'], [-26, 2.4, 14, 'e'], [-22, 2.4, 9.4, 'w'], [-34, 2.6, -1, 'e'], [-28.4, 2.6, 4, 'n'], [-28.5, 2.3, -7, 'w'], [23.4, 2.8, 29, 'n'], [26.4, 2.8, 19.6, 'w'], [-1.75, 2.6, -7.2, 'e'], [1.75, 2.6, -7.2, 'w'], [13, 4.2, -18.6, 'e'], [13, 4.2, -23.4, 'e'], [16.4, 4, -14.7, 'w'], [-14, 2.6, -1.4, 'e'], [-16.6, 3.2, -18.4, 'w'], [-32, 3.6, -25, 'e'], [-8, 2.6, -26, 'e'], [20, 4.2, -30, 's'], [27, 3, 12.4, 'e']]) D('lamp', x, y, z, f);
  for (const [x, y, z, f] of [[-2, 4.2, 22, 's'], [7, 4.2, 22, 's'], [-14, 4, 21, 'e'], [4, 4, 4.4, 'w'], [-4, 4.2, 1, 'e'], [11, 4.2, 10, 's'], [-12, 4.2, 10, 's'], [27, 4.4, 4.6, 'e'], [34, 4.4, 7, 'w'], [34, 4.4, 14, 'w'], [11.4, 4.4, -3, 's'], [4, 4.4, -15, 'w'], [-10, 4.2, -15, 'w'], [2, 4.3, -23, 's'], [-17, 4.2, 29, 'n'], [22, 5.4, -15, 'n'], [18, 5.4, -15, 'n'], [7, 4.3, -18, 'n'], [30, 4.6, 18, 'n']]) if (!(x === 7 && z === -18)) D('shutter', x, y, z, f);
  for (const [x, y, z, f] of [[-26, 2, 4, 's'], [10, 2, 20, 'e'], [-4, 1.8, -12, 'e'], [34, 1.9, 6, 'w'], [-10, 1.9, -20.4, 'e'], [-14, 1.8, 18, 'e'], [27, 1.9, 8.4, 'e']]) if (!(x === -26 && z === 4) && !(x === -10 && z === -20.4)) D('poster', x, y, z, f);
  for (const [x, y, z, sc] of [[-24.8, .01, -24.6, 1.8], [-19, .01, -26, 1.2], [-15, .01, -26.4, 1.4], [-30.2, .01, -12.4, 1], [-12.6, .01, -12, 1.1], [-24, .01, -15, 1.3], [-14.6, .01, -19.8, .9], [-24, .01, 19.4, 1]]) D('salt', x, y, z, seed % 6, { scale: sc });
  for (const [x, y, z, f] of [[-31.4, 0, -16.6, 'e'], [-17.2, 0, -22, 'w'], [-10.5, 0, -28.3, 'w'], [20.8, 0, 19.4, 'e'], [-33.4, 0, 29.4, 'n'], [13.6, 1.6, -29.4, 'e'], [19.4, 0, 23.5, 's'], [-21.4, 0, 23.5, 's']]) D('sacks', x, y, z, f);
  for (const [x, y, z, f] of [[-33.2, 0, 27.4, 'e'], [7.2, 0, -30.2, 'w'], [-5, 0, 32.4, 'n']]) D('cart', x, y, z, f);
  for (const [x, y, z, f] of [[-21.9, 0, -14.3, 'n'], [-16.4, 0, 28.8, 'w'], [12.7, 0, 15.6, 'w']]) D('ladder', x, y, z, f); props.splice(props.length - 2, 1);
  for (const [x, y, z] of [[-13.6, 0, 22.6], [33.7, 0, -.4], [27.3, 0, -14.6], [-15.7, 0, -4.4], [3.7, 0, -17.6], [-33.6, 0, 22], [12.6, 0, 16.6], [-9.7, 0, 15.6]]) { D('rubble', x, y, z, seed % 6, { scale: .5 }); D('weeds', x + .2, y, z, seed % 6, { scale: .6 }); }
  for (const [x, y, z] of [[13.4, 1.6, -29], [16.6, 1.6, -3.4], [-15.7, 0, -12.4], [19.6, 0, 28.6]]) D('basket', x, y, z);
  for (const [x, y, z, dx, dy, dz] of [[-14, 4.8, 18, 4, 0, .4], [10, 5, 22.4, 3, 0, 0], [4, 5.2, 2.2, -8, .2, .6]]) D('laundry', x, y, z, 0, { dx, dy, dz });
  D('crane', -16, 5.6, -26.3, 'e'); D('crane', 27, 6.4, 1.6, 'e');
  for (const [x, z, sc] of [[-44, -26, 1.1], [-47, -8, 1], [-42, 6, .9], [-46, 24, 1.15], [-30, 41, 1], [-12, 43, 1.1], [6, 40, .95], [22, 44, 1.05], [41, 30, 1], [44, 12, 1.1], [42, -4, .9], [46, -22, 1.1], [30, -41, 1], [10, -43, 1.1], [-8, -40, .95], [-26, -42, 1.05], [-3, -47, 1.2], [40, -12, 1.2]]) D('palm', x, 0, z, seed * 1.9 % 6.28, { scale: sc });
  D('minaret', -62, 0, -74, 0); D('minaret', 88, 0, -40, 0, { scale: .9 });

  const spawn = (pts, yaw) => pts.map(([x, z]) => ({ x, y: 0, z, yaw }));
  return { name: 'Saltgate', sun: [.34, .62, .55], bounds: { min: [-36, -1, -32], max: [36, 12, 34] }, boxes, ramps,
    sites: [{ id: 'A', min: [18.4, 1.6, -24.8], max: [23.6, 1.6, -19.6], center: [21, 1.6, -22.2] }, { id: 'B', min: [-27.4, 0, -23.8], max: [-22.2, 0, -18.6], center: [-24.8, 0, -21.2] }],
    spawns: { atk: spawn([[-6, 30.6], [-3.2, 31.6], [0, 31.8], [3.2, 31.6], [6, 30.6]], Math.PI), def: spawn([[-4.4, -29], [-2, -29.8], [.4, -29], [2.8, -29.8], [5.2, -29]], 0) },
    buy: { atk: { min: [-10, 0, 22], max: [10, 4, 33] }, def: { min: [-8, 0, -31], max: [8, 4, -23] } },
    zones, spots, throws: THROWS, props,
    routes: {
      atk: { A: [['Caravan Yard', 'Market Street', 'Long Doors', 'Long Corner', 'Long', 'A Stairs', 'A Site'], ['Caravan Yard', 'Salt Road', 'Mid Alley', 'Top Mid', 'Mid', 'Short Stairs', 'Short', 'A Site'], ['Caravan Yard', 'Market Street', 'Market Arch', 'Top Mid', 'Mid', 'Short Stairs', 'Short', 'A Site']],
        B: [['Caravan Yard', 'Salt Road', 'Tannery Yard', 'Tunnel', 'Cistern', 'B Main', 'B Site'], ['Caravan Yard', 'Salt Road', 'Mid Alley', 'Top Mid', 'Mid', 'Connector', 'Side Yard', 'B Site']] },
      def: { A: [['Warden Post', 'Warden Street', 'A Site']], B: [['Warden Post', 'Warden Street', 'Dock', 'B Site']], mid: [['Warden Post', 'Warden Street', 'Back Mid', 'Mid Gate']] } } };
}
