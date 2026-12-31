#!/bin/bash
# run.sh tier size "views" out [query]
cd /home/user/random; VIEWS=$3 node tools/shot.mjs "clutch/dev/light/test.html?tier=$1&$5" --size $2 --out $4 --steps clutch/dev/light/views.mjs 2>&1 | grep -v shots | cut -c1-900; cd .shots; f=(); IFS=,; for v in $3; do f+=("$4-${v/:/-}.png"); done; /opt/jungle/bl/bin/python ../clutch/dev/light/sheet.py $4.png 2 "${f[@]}"
