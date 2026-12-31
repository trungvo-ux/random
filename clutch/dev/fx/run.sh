#!/bin/bash
# run.sh <steps.mjs> <name> <tier> <WxH> <cols> : runs a steps file and glues its shots into .shots/<name>.png
cd /home/user/random; rm -f .shots/$2-*.png; timeout 580 node tools/shot.mjs clutch/dev/fx/test.html?tier=$3 --size $4 --out $2 --steps $1 2>&1 | grep -v "\.png$\|status of 404" | cut -c1-3000; python=/opt/jungle/bl/bin/python; $python clutch/dev/fx/strip.py .shots/$2.png $5 $(ls -tr .shots/$2-*.png); echo .shots/$2.png
