#!/bin/sh
# Renders every plate the page uses into ../img. About fifteen minutes on four cores.
cd "$(dirname "$0")" && T=${TMPDIR:-/tmp}/moth-bake && mkdir -p "$T"
gcc -O3 -ffast-math -march=native -fopenmp bake.c -lm -o "$T/bake" || exit 1
B="nice $T/bake"
$B $T/room.raw -1500 -900 1100 760 .6 ${ROOM:-80}; python3 pack.py 86 ../img/room $T/room.raw
$B $T/radio.raw -400 -470 400 460 1.5 ${RADIO:-120}; python3 pack.py 90 ../img/radio $T/radio.raw
F=""; for i in 0 1 2 3 4 5 6 7; do L=$(python3 -c "print($i*3.14159265/80)"); $B $T/k$i.raw 72 -346 316 -102 1.5 ${KNOB:-90} $L; F="$F $T/k$i.raw"; done; python3 pack.py 90 ../img/knob $F
F=""; for d in 0 .34 .67 1; do $B $T/y$d.raw -216 -412 216 -322 1.5 ${KNOB:-90} 0 $d; F="$F $T/y$d.raw"; done; python3 pack.py 90 ../img/keys $F
