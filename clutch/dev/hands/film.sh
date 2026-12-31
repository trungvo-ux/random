#!/bin/bash
# film.sh <name> <rows> [n] [cw] [ch] [cols] [extra query]   -> .shots/clutch-hands-<name>_f.png
cd /home/user/random; n=${3:-10}; w=${4:-400}; h=${5:-270}; c=${6:-5}; r=$(echo $2 | tr , '\n' | wc -l)
timeout 280 node tools/shot.mjs "clutch/dev/hands/strip.html?s=$2&n=$n&cw=$w&ch=$h&settle=600$7" --size $((w*n))x$((h*r)) --steps clutch/dev/hands/wait.mjs --out clutch-hands-$1 2>&1 | grep -vE '404|guns Event'
cd .shots; /opt/jungle/bl/bin/python /opt/jungle/work/hands/fold.py clutch-hands-$1 $w $h $n $c
