#!/bin/sh
# dev/go.sh "calm,storm" [out] [size] [extra flags]
cd "$(dirname "$0")/../.."; SCENES="$1" node tools/shot.mjs "teacup/?manual${Q}" --steps teacup/dev/shots.mjs --out "${2:-teacup}" --size "${3:-1440x900}" --wait 2500 $4 2>&1 | cut -c1-600 | head -40
