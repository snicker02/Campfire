#!/bin/bash
# JWildfire's TransformationInitStep + TARGET / TARGETG / DISTANCE colour steps on seeded inputs (TargetRun.java), with
# stubs for XForm / Layer / palette / MathLib.   JWF=<JWildfire src dir> ./run.sh out.jsonl
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
T="$JWF/org/jwildfire/create/tina/base"
OUT=$(mktemp -d)
javac -nowarn -encoding UTF-8 -proc:none -d "$OUT" $(find "$HERE/stub" -name "*.java") \
  "$T/XYZPoint.java" "$T/ColorType.java" "$JWF/org/jwildfire/create/tina/palette/RenderColor.java" \
  "$T/TransformationStep.java" "$T/AbstractTransformationStep.java" "$T/TransformationInitStep.java" "$T/TransformationTargetColorStep.java" \
  "$T/TransformationDistanceColorStep.java" "$HERE/TargetRun.java"
java -cp "$OUT" TargetRun "$1"
