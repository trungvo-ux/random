from PIL import Image
import sys
out,h,*fs=sys.argv[1:]; im=[Image.open(f'/home/user/random/.shots/cascade-{f}.png') for f in fs]; h=int(h); im=[i.resize((i.width*h//i.height,h)) for i in im]
s=Image.new('RGB',(sum(i.width for i in im),h)); x=0
for i in im: s.paste(i,(x,0)); x+=i.width
s.save(out)
