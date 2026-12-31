# Node positions of every item, in gun space (metres; +Z barrel, +Y up, -X is the shooter's right). The one source for build.py, guns.js (nodes.json) and NODES.md.
# out = direction the magazine leaves, travel = how far bolt/slide/pump moves back (-Z), pull = trigger swing in radians.
import json, os
D=os.path.dirname(os.path.abspath(__file__))
S={
'wren':dict(muzzle=(0,.062,.148),eject=(-.013,.070,.036),gripL=(.020,-.006,.014),mag=(0,-.010,-.004),bolt=(0,.062,.020),trigger=(0,.040,.043),sight=(0,.0815,-.034),stock=(0,.045,-.048),out=(0,-.978,-.208),travel=.036,pull=.25,hold='pistol'),
'magpie':dict(muzzle=(0,.064,.322),eject=(-.014,.072,.038),gripL=(.021,-.006,.014),mag=(0,-.010,-.004),bolt=(0,.064,.020),trigger=(0,.041,.044),sight=(0,.0850,-.036),stock=(0,.047,-.050),hammer=(0,.056,-.044),out=(0,-.978,-.208),travel=.038,pull=.28,hold='pistol'),
'anvil':dict(muzzle=(0,.070,.212),eject=(-.017,.080,.045),gripL=(.024,-.008,.016),mag=(0,-.012,-.005),bolt=(0,.070,.010),trigger=(0,.043,.052),sight=(0,.0960,-.040),stock=(0,.050,-.058),hammer=(0,.060,-.050),out=(0,-.978,-.208),travel=.045,pull=.28,hold='pistol'),
'hornet':dict(muzzle=(0,.066,.262),eject=(-.027,.072,.048),gripL=(.006,.036,.168),mag=(0,-.050,0),bolt=(0,.098,.060),trigger=(0,.034,.046),sight=(0,.1140,-.050),stock=(0,.050,-.250),out=(0,-1,0),travel=.075,pull=.25,hold='smg'),
'swift':dict(muzzle=(0,.064,.318),eject=(-.024,.070,.082),gripL=(.006,.026,.210),mag=(0,.008,.128),bolt=(.024,.082,.170),trigger=(0,.034,.050),sight=(0,.1200,-.020),stock=(0,.048,-.255),out=(0,-.995,.100),travel=.065,pull=.25,hold='smg'),
'marten':dict(muzzle=(0,.074,.582),eject=(-.022,.080,.105),gripL=(.006,.050,.300),mag=(0,.030,.128),bolt=(-.018,.082,.120),trigger=(0,.034,.062),sight=(0,.1180,.180),stock=(0,.030,-.305),out=(0,-.966,.259),travel=.090,pull=.25,hold='rifle'),
'heron':dict(muzzle=(0,.070,.540),eject=(-.021,.070,.088),gripL=(.006,.042,.290),mag=(0,.020,.112),bolt=(0,.094,-.052),trigger=(0,.030,.054),sight=(0,.1360,-.010),stock=(0,.050,-.300),out=(0,-.990,.140),travel=.070,pull=.25,hold='rifle'),
'longcase':dict(muzzle=(0,.074,.840),eject=(-.020,.082,.095),gripL=(.006,.020,.310),mag=(0,.018,.135),bolt=(0,.074,.010),trigger=(0,.030,.056),sight=(0,.1380,-.082),stock=(0,.030,-.375),out=(0,-1,0),travel=.090,pull=.20,hold='rifle'),
'bellows':dict(muzzle=(0,.062,.640),eject=(-.021,.060,.115),gripL=(.006,.022,.330),pump=(0,.028,.330),mag=(0,.022,.120),shell=(0,.018,.120),bolt=(-.012,.062,.105),trigger=(0,.018,.062),sight=(0,.0890,.040),stock=(0,.005,-.350),out=(0,-1,0),travel=.085,pull=.25,hold='rifle'),
'knife':dict(muzzle=(0,.004,.236),gripL=(0,0,-.040),stock=(0,0,-.066),hold='knife'),
'he':dict(muzzle=(0,.058,0),pin=(-.012,.046,0),spoon=(0,.052,.006),gripL=(.040,.045,0),hold='nade'),
'flash':dict(muzzle=(0,.074,0),pin=(-.012,.060,0),spoon=(0,.066,.006),gripL=(.040,.060,0),hold='nade'),
'smoke':dict(muzzle=(0,.082,0),pin=(-.012,.068,0),spoon=(0,.074,.006),gripL=(.040,.068,0),hold='nade'),
'fire':dict(muzzle=(0,.190,0),pin=(-.014,.128,0),gripL=(.040,.120,0),hold='nade'),
'bomb':dict(gripR=(-.170,.050,0),gripL=(.170,.050,0),display=(0,.086,.045),keypad=(0,.080,-.035),led=(-.062,.088,.045),muzzle=(0,.09,.0),hold='bomb'),
'kit':dict(muzzle=(0,.0,.150),jaw=(0,0,.085),gripL=(.020,0,-.02),hold='tool'),
}
# Blockout boxes: node, z0,z1, y0,y1, width, colour. Also the size targets for the real models.
W,K,G,T,R='6b3a1c','1c1d20','3c4a2c','8a7a58','7a1c14'
B={
'wren':[('body',-.040,.118,.034,.050,.024,K),('body',-.030,.026,-.062,.040,.028,K),('bolt',-.045,.146,.048,.078,.025,'2a2c30'),('mag',-.028,.018,-.070,-.030,.020,'222222'),('trigger',.040,.046,.018,.040,.007,K)],
'magpie':[('body',-.042,.125,.034,.052,.026,K),('body',-.031,.027,-.062,.040,.030,K),('bolt',-.046,.148,.050,.080,.027,'2a2c30'),('body',.148,.322,.048,.080,.032,'17181a'),('mag',-.028,.018,-.072,-.030,.020,'222222'),('trigger',.041,.047,.018,.040,.007,K)],
'anvil':[('body',-.050,.205,.036,.060,.030,'55585c'),('body',-.034,.030,-.070,.042,.033,K),('body',.060,.210,.060,.090,.030,'66696d'),('bolt',-.055,.060,.056,.092,.032,'66696d'),('mag',-.030,.020,-.080,-.030,.022,'222222'),('trigger',.050,.056,.018,.042,.008,K)],
'hornet':[('body',-.075,.150,.036,.098,.050,'33363a'),('body',.150,.232,.044,.088,.044,'33363a'),('body',.232,.262,.057,.075,.018,K),('body',-.022,.022,-.070,.036,.032,K),('body',-.250,-.075,.050,.062,.040,K),('mag',-.016,.016,-.170,-.010,.024,'222222'),('bolt',.050,.070,.096,.112,.016,K),('trigger',.044,.050,.012,.034,.007,K)],
'swift':[('body',-.070,.190,.034,.100,.044,K),('body',.150,.270,.034,.090,.046,'222428'),('body',.270,.318,.054,.074,.020,K),('body',-.022,.022,-.080,.036,.032,K),('body',-.255,-.070,.010,.085,.030,K),('mag',.108,.150,-.150,.040,.024,'222222'),('bolt',.160,.180,.076,.088,.020,K),('trigger',.048,.054,.012,.034,.007,K)],
'marten':[('body',-.080,.200,.034,.104,.040,'2b2c2e'),('body',-.022,.022,-.085,.034,.030,W),('body',.205,.410,.034,.100,.046,W),('body',.410,.582,.066,.082,.016,K),('body',.490,.510,.074,.130,.016,K),('body',-.305,-.080,-.020,.072,.036,W),('mag',.095,.215,-.170,.034,.026,'242424'),('bolt',.105,.135,.076,.088,.040,K),('trigger',.060,.066,.010,.034,.007,K)],
'heron':[('body',-.065,.150,.022,.104,.040,K),('body',-.022,.022,-.085,.030,.030,K),('body',.150,.390,.038,.102,.048,'222428'),('body',.390,.540,.060,.080,.018,K),('body',-.300,-.065,.020,.090,.036,K),('mag',.082,.155,-.165,.030,.024,'242424'),('bolt',-.062,-.045,.088,.100,.040,K),('trigger',.052,.058,.006,.030,.007,K)],
'longcase':[('body',-.375,.420,-.005,.062,.044,G),('body',-.022,.022,-.080,.020,.034,G),('body',-.040,.200,.060,.094,.034,K),('body',.200,.840,.063,.085,.022,K),('body',-.080,.260,.118,.158,.040,K),('mag',.095,.175,-.035,.020,.026,'242424'),('bolt',-.030,.060,.066,.082,.050,K),('trigger',.054,.060,.006,.030,.007,K)],
'bellows':[('body',-.060,.190,.012,.088,.040,'2b2c2e'),('body',.190,.640,.050,.074,.024,K),('body',.190,.560,.015,.040,.024,K),('body',-.350,-.060,-.050,.052,.038,K),('pump',.250,.410,.004,.052,.044,K),('bolt',.090,.140,.052,.072,.026,'666666'),('trigger',.060,.066,-.004,.018,.007,K)],
'knife':[('body',-.066,.060,-.014,.014,.022,K),('body',.060,.236,-.014,.018,.004,'8a8d90')],
'he':[('body',-.029,.029,-.045,.040,.058,'4a5030'),('spoon',.005,.030,-.02,.056,.014,'777777'),('pin',-.012,.012,.034,.058,.004,'999999')],
'flash':[('body',-.022,.022,-.062,.056,.044,'777a7d'),('spoon',.005,.028,-.03,.070,.014,'777777'),('pin',-.012,.012,.048,.072,.004,'999999')],
'smoke':[('body',-.030,.030,-.075,.064,.060,'4c5650'),('spoon',.005,.036,-.03,.078,.014,'777777'),('pin',-.012,.012,.056,.080,.004,'999999')],
'fire':[('body',-.036,.036,-.090,.060,.072,'5a3208'),('body',-.014,.014,.060,.140,.028,'5a3208'),('body',-.010,.010,.140,.190,.018,'b0a080')],
'bomb':[('body',-.100,.100,0,.075,.300,T),('display',.030,.060,.075,.086,.080,'200404'),('keypad',-.070,.000,.075,.080,.080,'222222'),('led',.040,.050,.075,.088,.010,'ff2010')],
'kit':[('body',-.080,.080,-.010,.010,.050,R),('jaw',.080,.150,-.008,.008,.030,'888888')],
}
CAP={'marten':21000,'heron':23000,'longcase':23000,'wren':12500,'magpie':15000,'anvil':13000,'bellows':20000,'swift':19000,'hornet':22000,'knife':9000,'he':5000,'flash':9000,'smoke':5000,'fire':5500,'bomb':16000,'kit':5000}
def weight(id,x,y,z):
    'texel density by place: 1 near the eye in first person, less at the butt and far front'
    if S[id]['hold'] in('rifle','smg'): return .55 if z<-.12 else 1.15 if z<.22 and y>.03 else .95 if z<.42 else .8
    return 1.
for k,s in S.items(): s.setdefault('gripR',(0,0,0))
if __name__=='__main__':
    A=os.path.join(D,'../../assets/guns'); json.dump({k:{**S[k],'boxes':B[k]} for k in S},open(A+'/nodes.json','w'),separators=(',',':'))
    o=['# Gun nodes','','Metres in gun space: +Z barrel, +Y up, **-X is the shooter\'s right side**. Origin = centre of the right palm on the grip. These do not move between blockout and final.','',
    '- `mag`, `bolt` (pistol slide, bolt handle), `pump`, `trigger`, `pin`, `spoon` are meshes in `view`; their geometry is relative to the position below, rotation starts at 0.','- In `world`, only `mag` (and `pump`) are separate meshes; the other names exist as empties.',
    '- Each root has `userData`: `out` (unit direction the magazine leaves), `travel` (metres the bolt/slide/pump goes back, along -Z), `pull` (trigger swing, radians: `trigger.rotation.x = +pull` pulls it back), `hold` (pistol|smg|rifle|knife|nade|bomb|tool).',
    '- `gripL` is where the left palm goes. `sight` is the rear sight/eyepiece on the aiming line, `stock` the butt.','- Knife: blade +Z, edge down (-Y). Grenades: +Y up, body centre in the palm, spoon on +Z, pin ring on -X; `muzzle` is the top (wick tip for `fire`).',
    '- Bomb: origin at the centre of the underside, face up (+Y), text reads for someone standing at -Z looking +Z. `root.userData.setText("7355608")` writes the display, `led.visible` or `led.material.emissiveIntensity` blinks the light.',
    '- Bellows: `shell` is a loose cartridge mesh, hidden (`visible=false`) at the loading port, for the hand to carry.','']
    for k,s in S.items(): o+=[f'## {k} ({s["hold"]})','| node | x | y | z |','|---|---|---|---|']+[f'| {n} | {v[0]} | {v[1]} | {v[2]} |' for n,v in s.items() if isinstance(v,tuple) and n!='out']+[f'','out '+str(s.get('out','-'))+f', travel {s.get("travel","-")}, pull {s.get("pull","-")}','']
    open(D+'/NODES.md','w').write('\n'.join(o))
