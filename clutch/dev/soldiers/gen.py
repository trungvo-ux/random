# Stage 1: ten base bodies (CC0 MakeHuman data through the MIT tool ara3d 0.34.0) -> /opt/jungle/work/soldiers/src/*.glb, eye height unified later.
import json,subprocess,os
W='/opt/jungle/work/soldiers/src/'; os.makedirs(W,exist_ok=True)
B=dict(ageYears=33,muscle=.70,weight=.46,height=.55,proportions=.7,detail='medium',rig='game',restPose='A',teeth='none',tongue=False,faceShapes=False,outfit='male_casualsuit01',shoes='combat_boots',eyelashes='none',underwear=True,hat='none',hair='buzz',accessories=['gloves'])
C={ # look 0..4 per side
 'atk0':(11,dict(gender=1,ageYears=38,caucasian=.8,african=.3,skin='middleage_caucasian_male',skinTint='#d8b698',facialHair='stubble')),
 'atk1':(23,dict(gender=1,muscle=.78,caucasian=1,skin='middleage_caucasian_male',skinTint='#e6cdb6',outfit='male_casualsuit05',eyes='green')),
 'atk2':(31,dict(gender=1,ageYears=27,muscle=.62,weight=.42,asian=.6,caucasian=.6,african=0,skin='young_asian_male',skinTint='#e2c09c',hair='crop_taper',accessories=[])),
 'atk3':(47,dict(gender=1,ageYears=42,muscle=.86,weight=.56,african=1,caucasian=.15,asian=0,skin='middleage_african_male',facialHair='full_beard',accessories=[])),
 'atk4':(52,dict(gender=0,ageYears=30,muscle=.68,weight=.44,height=.62,african=.55,caucasian=.6,asian=.1,skin='young_african_female',outfit='male_casualsuit05',hair='cornrows',breastSize=.4)),
 'def0':(64,dict(gender=1,ageYears=35,caucasian=1,african=0,asian=0,skin='middleage_caucasian_male',facialHair='stubble',eyes='grey')),
 'def1':(75,dict(gender=1,ageYears=36,asian=1,caucasian=.15,african=0,skin='middleage_asian_male')),
 'def2':(86,dict(gender=1,muscle=.8,caucasian=1,skin='young_caucasian_male')),
 'def3':(97,dict(gender=1,ageYears=45,muscle=.8,weight=.52,caucasian=1,african=0,asian=0,skin='middleage_caucasian_male',facialHair='short_beard',beardColor='#4a3626',eyes='blue')),
 'def4':(108,dict(gender=0,ageYears=33,muscle=.68,weight=.44,height=.62,african=1,caucasian=.2,asian=0,skin='middleage_african_female',breastSize=.4)),
 'ref':(0,dict(gender=1)),
 'ref5':(0,dict(gender=1,outfit='male_casualsuit05')),
}
# jackets are worn over the plain shirt of the same body; rolled sleeves and open collars need the skin the generator hides under clothes
for n in('atk1','atk4'): C[n+'b']=(C[n][0],{**C[n][1],'outfit':'male_casualsuit01'})
for n in('atk2','atk3'): C[n+'n']=(C[n][0],{**C[n][1],'outfit':'none','shoes':'none'})
import sys; C={k:v for k,v in C.items() if len(sys.argv)<2 or k in sys.argv[1:]}
fs=[]
for n,(face,p) in C.items():
    q={**B,**p,'name':n}
    if p.get('accessories')==[]: q['accessories']=[]
    d=dict(kind='ara-character',version=1,params=q); 
    if face: d['newFace']=face
    f=W+n+'.json'; json.dump(d,open(f,'w')); fs+=['--params',f]
r=subprocess.run(['node','/opt/jungle/src/ara3d/package/dist/cli.js','export',*fs,'--no-animations','--out',W],env={**os.environ,'ARA3D_TELEMETRY':'0'},capture_output=True,text=True); print(r.stdout[-1500:],r.stderr[-1500:])
