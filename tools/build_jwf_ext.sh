#!/bin/bash
# Brad Stefanov's JWildfire extensions v1.15 (tools/jwf_ext/src, not in JWildfire's repository yet): post symmetries,
# Cut / Gap, conformal maps, trail mode, xform colour types, relief and contours.
#
#   tools/build_jwf_ext.sh
#
# tools/jwf_ext/src: the geometry classes (translated); src_render: the render-side classes Campfire ports by hand
# (checked against the compiled Java), with DefaultRenderIterationState for its TrailPlotter (copied into TrailRun.java)
#
# 1. translates the geometry classes with tools/j2js.mjs into engine/variations/postsym_gen.js
# 2. compiles the Java against the stubs and checks Campfire's ports against it, on full-size random cases:
#    - the post-processing chain of DefaultRenderIterationState (cut -> symmetry -> conformal map), engine/postsym.js
#      and the point / axis symmetries of engine/iterator.js (harness/postsym/ChainRun.java)
#    - the GPU forms PostSymmetryGroupWFFunc / ConformalMapWFFunc: configure() and transform() (TwinRun.java)
#    - TrailPlotter, engine/trail.js (harness/trail/TrailRun.java)
#    - ColorType.diffuse and TransformationPatternColorStep, engine/colortypes.js (harness/colortypes/ColorRun.java)
#    - DensityHeightMap, ReliefShader, ContourRenderer (trace, SVG), engine/relief.js (harness/relief/ReliefRun.java)
# 3. dumps the GPU forms' CUDA (getGPUCode) to tools/jwf_ext/gpu and writes tools/gpu_manual/post_symmetry_group_wf.cu
#    and post_conformal_map_wf.cu with parameter sets (then run tools/gpu_build.mjs to put them on the GPU)
# 4. writes a smaller sample of the cases as tests/ext_java_cases.json.gz for `node tests/run.mjs`
# Needs node and a JDK.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$(cd "$HERE/.." && pwd)"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
S="$HERE/jwf_ext/src"
STUB="$HERE/jwf_ext/stub/org/jwildfire/create/tina"
R="$HERE/jwf_ext/src_render"
H="$HERE/harness"
q() { grep -v "^Picked up" || true; }
# 1. translation (enums first: their constants are created before the other classes' statics)
node "$HERE/j2js.mjs" "$APP/engine/variations/postsym_gen.js" "$S/PostSymmetryType.java" "$S/HyperbolicView.java" "$S/ConformalMapType.java" \
  "$STUB/base/Flame.java" "$STUB/random/AbstractRandomGenerator.java" "$S/RandomCopySymmetry.java" "$S/Symmetry3D.java" "$S/WallpaperSymmetry.java" \
  "$S/FriezeSymmetry.java" "$S/QuasiSymmetry.java" "$S/HyperbolicSymmetry.java" "$S/SpaceGroupSymmetry.java" "$S/SpaceGroupData.java" \
  "$S/PolyhedralSymmetry.java" "$S/SymmetryCut.java" "$S/ConformalMap.java" "$S/PostSymmetryGroupWFFunc.java" "$S/ConformalMapWFFunc.java"
# 2. the Java: geometry + GPU forms against the variation stubs; trail, colour types and relief with their own stubs
javac -nowarn -d "$TMP/cls" $(find "$HERE/jstub" "$HERE/jwf_ext/stub" -name "*.java") "$S"/*.java 2>&1 | q
javac -nowarn -d "$TMP/ps" -cp "$TMP/cls" "$H/postsym/ChainRun.java" "$H/postsym/TwinRun.java" "$H/postsym/GpuDump.java" 2>&1 | q
javac -nowarn -d "$TMP/tr" "$H/trail/TrailRun.java" 2>&1 | q
javac -nowarn -d "$TMP/ct" $(find "$H/colortypes/stub" -name "*.java") "$R/ColorType.java" "$R/TransformationPatternColorStep.java" "$H/colortypes/ColorRun.java" 2>&1 | q
javac -nowarn -d "$TMP/rl" $(find "$H/relief/stub" -name "*.java") "$R/ContourMode.java" "$R/ContourLineColor.java" "$R/ReliefShader.java" "$R/DensityHeightMap.java" "$R/ContourRenderer.java" "$H/relief/ReliefRun.java" 2>&1 | q
run() { java -cp "$1" "${@:2}" 2>&1 | q; }
node "$H/postsym/makecases.mjs" "$TMP/cases.txt" 60
run "$TMP/ps:$TMP/cls" ChainRun "$TMP/cases.txt" "$TMP/chain.jsonl"
node "$H/postsym/chaincheck.mjs" "$TMP/cases.txt" "$TMP/chain.jsonl"
run "$TMP/ps:$TMP/cls" TwinRun "$TMP/cases.txt" "$TMP/twin.jsonl"
node "$H/postsym/twincheck.mjs" "$TMP/cases.txt" "$TMP/twin.jsonl"
node "$H/trail/trailcheck.mjs" --cases "$TMP/trail.txt"
run "$TMP/tr" TrailRun "$TMP/trail.txt" "$TMP/trail.jsonl"
node "$H/trail/trailcheck.mjs" "$TMP/trail.txt" "$TMP/trail.jsonl"
run "$TMP/ct" ColorRun "$TMP/color.jsonl"
node "$H/colortypes/colorcheck.mjs" "$TMP/color.jsonl"
run "$TMP/rl" ReliefRun "$TMP/relief.jsonl"
node "$H/relief/reliefcheck.mjs" "$TMP/relief.jsonl"
# 3. the GPU forms' CUDA and snippets
run "$TMP/ps:$TMP/cls" GpuDump "$HERE/jwf_ext/gpu"
node "$HERE/jwf_ext/make_gpu_manual.mjs"
# 4. the test sample: fewer points, half the trail cases with shorter sequences, every 40th colour case, small relief rasters
node "$H/postsym/makecases.mjs" "$TMP/tcases.txt" 8 > /dev/null
run "$TMP/ps:$TMP/cls" ChainRun "$TMP/tcases.txt" "$TMP/tchain.jsonl"
run "$TMP/ps:$TMP/cls" TwinRun "$TMP/tcases.txt" "$TMP/ttwin.jsonl"
awk 'NR % 2 == 1' "$TMP/trail.txt" > "$TMP/ttrail.txt"
run "$TMP/tr" TrailRun "$TMP/ttrail.txt" "$TMP/ttrail.jsonl" 20
run "$TMP/rl" ReliefRun "$TMP/trelief.jsonl" 5 48
node -e "
const fs = require('fs'), zlib = require('zlib'), r = f => fs.readFileSync('$TMP/' + f, 'utf8');
const data = { cases: r('tcases.txt'), chain: r('tchain.jsonl'), twin: r('ttwin.jsonl'), trailCases: r('ttrail.txt'), trail: r('ttrail.jsonl'),
  color: r('color.jsonl').split('\n').filter((l, i) => i % 40 === 0).join('\n'), relief: r('trelief.jsonl') };
const gz = zlib.gzipSync(JSON.stringify(data), { level: 9 });
fs.writeFileSync('$APP/tests/ext_java_cases.json.gz', gz);
console.log('tests/ext_java_cases.json.gz: ' + gz.length + ' bytes');"
