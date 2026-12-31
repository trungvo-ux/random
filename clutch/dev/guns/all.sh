#!/bin/bash
# bash all.sh marten heron ...  model, bake, paint, pack
cd "$(dirname "$0")"; PY=/opt/jungle/bl/bin/python; for i in "$@"; do nice -n 10 $PY build.py $i $FAST 2>&1 | grep -E "^\[$i|FAILED|Error|error|line " | grep -v -i deprecat; nice -n 10 $PY paint.py $i 2>&1 | grep -E "painted|Error|line |texel"; A=../../assets/guns; [ -f $A/$i.bin ] && nice node -e "const fs=require('fs'),p='$A/$i.bin';fs.writeFileSync(p+'.json',JSON.stringify({base64:fs.readFileSync(p).toString('base64')}));fs.unlinkSync(p)"; done
