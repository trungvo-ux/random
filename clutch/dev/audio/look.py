# Contact sheet of the built clips: python look.py out.png pool pool.2 ...
import sys; from lib import *; from an import tile; from PIL import Image
D='/opt/jungle/work/audio/wav/'; T=[]
for n in sys.argv[2:]:
    n=n if n[-1].isdigit() and '.' in n else n+('' if n.startswith('loop_') else '.1'); x=load(D+n+'.wav'); T.append(tile(x,f'{n} {len(x)/SR*1e3:.0f}ms c{centroid(x):.0f} t{t20(x)*1e3:.0f}'))
c=6; W,H=T[0].size; o=Image.new('RGB',(c*(W+4),-(-len(T)//c)*(H+4)))
for i,t in enumerate(T): o.paste(t,(i%c*(W+4),i//c*(H+4)))
o.save(sys.argv[1])
