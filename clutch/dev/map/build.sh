#!/bin/sh
# Rebuild the map after a change of js/layout.js.  build.sh [quick]   quick = keep the old light (walls grey-lit until the next full run)
set -e; cd "$(dirname "$0")/../.."; P=/opt/jungle/bl/bin/python; mkdir -p /opt/jungle/work/map; node dev/map/dump.mjs; [ -f assets/map/t/plaster_c.webp ] || nice -n 10 $P dev/map/tex.py
nice -n 10 $P dev/map/atlas.py; nice -n 10 $P dev/map/build.py; [ "$1" = quick ] || nice -n 10 $P dev/map/bake.py; $P dev/map/finish.py; [ ! -f /opt/jungle/work/map/lm0.npz ] || $P dev/map/light.py
for f in assets/map/*.bin; do node -e "const fs=require('fs'),p=process.argv[1];fs.writeFileSync(p+'.json',JSON.stringify({base64:fs.readFileSync(p).toString('base64')}));fs.unlinkSync(p)" "$f"; done; du -ch assets/map/*.* assets/map/t/* | tail -1
