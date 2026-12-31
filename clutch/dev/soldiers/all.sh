#!/bin/bash
# rebuild characters: all.sh [names...]   (first, in order: gen.py, clips.py, cloth.py, atlas.py, trim.py; a new atlas needs all ten rebuilt)
cd "$(dirname "$0")"; P=/opt/jungle/bl/bin/python; N="${@:-atk0 atk1 atk2 atk3 atk4 def0 def1 def2 def3 def4}"
for n in $N; do nice -n 10 $P build.py $n 2>&1 | grep -E "Error|line [0-9]|tris"; done; node pack.mjs $N
