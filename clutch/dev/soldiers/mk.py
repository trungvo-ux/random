# mk.py name '{json params}' ... -> /opt/jungle/work/soldiers/t/name.glb
import sys,json,subprocess,os
W='/opt/jungle/work/soldiers/'; os.makedirs(W+'t',exist_ok=True); a=sys.argv[1:]; fs=[]
for n,p in zip(a[::2],a[1::2]):
    q=dict(name=n,gender=1,ageYears=34,muscle=.7,weight=.46,height=.55,detail='medium',rig='game',restPose='A',teeth='none',tongue=False,faceShapes=False); q.update(json.loads(p)); f=W+'t/'+n+'.json'; json.dump(dict(kind='ara-character',version=1,params=q),open(f,'w')); fs+=['--params',f]
print(subprocess.run(['node','/opt/jungle/src/ara3d/package/dist/cli.js','export',*fs,'--no-animations','--out',W+'t'],env={**os.environ,'ARA3D_TELEMETRY':'0'},capture_output=True,text=True).stdout[-1500:])
