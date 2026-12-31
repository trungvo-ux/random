# strip.py out.png cols a.png b.png ...
import sys; from PIL import Image
o,c,*f=sys.argv[1:]; c=int(c); I=[Image.open(x).convert('RGB') for x in f]; w,h=I[0].size; r=-(-len(I)//c); S=Image.new('RGB',(w*c,h*r))
for i,x in enumerate(I): S.paste(x,(i%c*w,i//c*h))
S.save(o)
