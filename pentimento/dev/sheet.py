import sys
from PIL import Image
w,h,c=map(int,sys.argv[1:4]); n=sys.argv[4:]; o=Image.new('RGB',(w*c,h*-(-len(n)//c)))
for i,k in enumerate(n): o.paste(Image.open('/home/user/random/.shots/pentimento-%s.png'%k).convert('RGB').resize((w,h)),(i%c*w,i//c*h))
o.save('/home/user/random/.shots/pentimento-sheet%d.png'%c)
