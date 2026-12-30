#!/bin/sh
# rebuild everything: about ten minutes, two threads
P=/opt/jungle/bl/bin/python; cd "$(dirname "$0")"; export OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=2; mkdir -p /opt/jungle/work_cats
[ "$1" = skin ] || { nice $P sculpt.py 1 && nice $P lod.py && nice $P uv.py; }
nice $P paint.py 2048 && nice $P export.py && echo ALLDONE
