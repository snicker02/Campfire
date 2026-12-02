#!/bin/bash
# Checks Campfire's solid rendering (engine/solid.js) against JWildfire's classes: SolidRun.java runs them on a
# synthetic raster and writes tests/solid_java_cases.json, which tests/run.mjs compares with (no Java needed there).
#
#   JWF=/path/to/JWildfire/src  JM=/path/to/jwf_more-build  tools/harness/solid/run.sh
#
# JWF needs render/postdof and base/solidrender (JWildfire 8+) and random/MarsagliaRandomGenerator.java;
# JM is tools/jwf_more/build.mjs's work directory (its stub/ and cls/).
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; APP="$(cd "$HERE/../../.." && pwd)"
OUT=$(mktemp -d); trap 'rm -rf "$OUT"' EXIT
JWF="$JWF" JM="$JM" OUT="$OUT" "$HERE/build.sh"
java -XX:+UnlockDiagnosticVMOptions -XX:-UseLibmIntrinsic -cp "$OUT/cls:$JM/stub:$JM/cls" SolidRun "$APP/tests/solid_java_cases.json"
node "$APP/tests/run.mjs" | tail -1
