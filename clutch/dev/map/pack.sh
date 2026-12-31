#!/bin/sh
# meshes + whatever light is baked -> assets (the last step of build.sh, on its own)
set -e; cd "$(dirname "$0")/../.."; P=/opt/jungle/bl/bin/python; $P dev/map/finish.py; [ ! -f /opt/jungle/work/map/lm0.npz ] || $P dev/map/light.py
node -e "const fs=require('fs'),p='assets/map/map.bin';fs.writeFileSync(p+'.json',JSON.stringify({base64:fs.readFileSync(p).toString('base64')}));fs.unlinkSync(p)"; du -ch assets/map/*.* assets/map/t/* | tail -1
