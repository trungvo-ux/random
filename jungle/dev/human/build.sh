#!/bin/bash
# Rebuild everything: ./build.sh [stage...]   stages: src pack body low skin cloth gear tex export
cd "$(dirname "$0")"; P=/opt/jungle/bl/bin/python; f='^(skin|gear|cloth|lod|/home|hero)|Error|error|line |uv fill|\{'
for s in "${@:-src pack body low skin cloth gear tex export}"; do for t in $s; do case $t in
 src) A=/opt/jungle/src/ara3d/package/dist/cli.js; export ARA3D_TELEMETRY=0; for n in dressed bare; do node $A export --params src/$n.json --no-animations --out /opt/jungle/work/human/src | tail -1; done  # ara3d 0.34.0 from npm
  node $A export --params src/hero.json --animations idle,walk,walk_back,run,death_forward,death_backward --out /opt/jungle/work/human/src | tail -1; $P clips.py idle,walk,back,run,dieF,dieB;;
 pack|body|low) $P $t.py 2>&1 | grep -E "$f";;
 skin|cloth|gear) $P bake.py $t col,nor,orm,ao 2048 2>&1 | grep -E "$f"; $P tex.py $t;;
 tex) $P hair.py; $P detail.py;;
 export) $P export.py 2>&1 | grep -E "$f"; H=../../assets/human; for n in hero lod; do (cd /opt/jungle/work/gt; npx gltf-transform quantize ../human/${n}_raw.glb $OLDPWD/$H/$n.glb --quantize-position 14 --quantize-texcoord 12 --quantize-normal 10 --quantize-weight 8 | tail -1); done;;
esac; done; done
