cd /home/user/random; p=$1; shift; for l in $@; do timeout 90 node tools/shot.mjs "pentimento/dev/proof.html?p=$p&l=$l" --size 1000x1200 --wait 6000 --out pentimento-$p-$l & done; wait
python3 -c "
from PIL import Image; import sys
a=[Image.open('.shots/pentimento-$p-%s.png'%l) for l in sys.argv[1:]]; o=Image.new('RGB',(800*len(a),960))
for i,k in enumerate(a): o.paste(k.convert('RGB').resize((800,960)),(800*i,0))
o.save('.shots/pentimento-proof.png')" $@
