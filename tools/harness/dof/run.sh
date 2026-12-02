#!/bin/bash
# Checks Campfire's depth of field (engine/dof.js) against JWildfire's: DofRun.java runs FlameRendererView's DOF
# code with JWildfire's own blur shapes (render/dof) and the variations they draw with, on seeded points.
#
#   JWF=/path/to/JWildfire/src  JM=/path/to/jwf_more-build  tools/harness/dof/run.sh [--save]
#
# JM is the work directory of tools/jwf_more/build.mjs (its stub/ and cls/: the stubs, PostBrushStrokeWFFunc,
# SnowflakeWFFunc, DCPerlinFunc). JWF's src must have render/dof (JWildfire 8+). --save refreshes
# tests/dof_java_cases.json, which tests/run.mjs checks without Java.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; APP="$(cd "$HERE/../../.." && pwd)"
JWF=${JWF:?set JWF to JWildfire\'s src directory}; JM=${JM:?set JM to the jwf_more build directory}
V="$JWF/org/jwildfire/create/tina/variation"; D="$JWF/org/jwildfire/create/tina/render/dof"
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/cls" "$TMP/src"
# setDefaultParams' random brushes need PainterlyStyleMutation.getRandomBrushId(), which the stubs leave out (unused here)
sed 's/PainterlyStyleMutation.getRandomBrushId()/1/g' "$D/BrushStrokeDOFBlurShape.java" > "$TMP/src/BrushStrokeDOFBlurShape.java"
javac -nowarn -encoding UTF-8 -proc:none -d "$TMP/cls" -cp "$JM/stub:$JM/cls" \
  $(find "$HERE/stub" -name "*.java") "$JWF/org/jwildfire/base/mathlib/GfxMathLib.java" \
  "$V"/{SineBlur,StarBlur,NBlur,Square,XHeartBlurWF,CloverLeafWF,CannabisCurveWF,Flower,Taurus}Func.java \
  "$D"/{DOFBlurShape,AbstractDOFBlurShape,BubbleDOFBlurShape,CannabisCurveDOFBlurShape,CloverleafDOFBlurShape,FlowerDOFBlurShape,PerlinNoiseDOFBlurShape,RectDOFBlurShape,SineBlurDOFBlurShape,StarBlurDOFBlurShape,TaurusDOFBlurShape,NBlurDOFBlurShape,HeartDOFBlurShape,SnowflakeDOFBlurShape}.java \
  "$TMP/src/BrushStrokeDOFBlurShape.java" "$HERE/DofRun.java"
node "$HERE/makecases.mjs" > "$TMP/cases.txt"
java -XX:+UnlockDiagnosticVMOptions -XX:-UseLibmIntrinsic -cp "$TMP/cls:$JM/stub:$JM/cls:$JWF/../lib/colt-1.2.0.jar:$JWF/../resources" DofRun "$TMP/cases.txt" "$TMP/java.jsonl"
node "$HERE/dofcheck.mjs" "$TMP/cases.txt" "$TMP/java.jsonl"
if [ "$1" = "--save" ]; then
  node -e "const fs=require('fs');fs.writeFileSync('$APP/tests/dof_java_cases.json',JSON.stringify({about:'JWildfire depth of field (FlameRendererView.project + render/dof shapes) on seeded camera-space points: tools/harness/dof (DofRun.java)',cases:fs.readFileSync('$TMP/cases.txt','utf8'),java:fs.readFileSync('$TMP/java.jsonl','utf8').trim().split('\n').map(JSON.parse)}))"
fi
