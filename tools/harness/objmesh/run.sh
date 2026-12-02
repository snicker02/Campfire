#!/bin/bash
# JWildfire's OBJMeshUtil with oobjloader (its own OBJ parser) on the bundled primitives and the test files in cases/,
# for objcheck.mjs to compare with Campfire's OBJMeshUtil (tools/jwf_more/stub, translated into morevars.js).
#   JWF=<JWildfire src> JWF_LIB=<JWildfire lib with oobj-loader.jar> ./run.sh out.jsonl
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
M="$JWF/org/jwildfire/create/tina/variation/mesh"
OUT=$(mktemp -d)
mkdir -p "$OUT/src"
# what SimpleMesh needs from JWildfire: Tools, MathLib (Campfire's Java stubs, tools/jstub), VecMathLib (JWildfire's)
NL="$OUT/src/NeightboursList.java"
python3 - "$M/NeightboursList.java" "$NL" <<'P'
import sys
s = open(sys.argv[1]).read()
a = s.index("  public NeightboursList(Mesh mesh) {"); b = s.index("  private void addNeighbour")
s = (s[:a] + s[b:]).replace("import org.jwildfire.create.tina.meshgen.marchingcubes.Mesh;\n", "")
open(sys.argv[2], "w").write(s)
P
# OBJMeshUtil as JWildfire has it (obj2file's temporary-file prefix, Tools.APP_TITLE, is all that's missing here)
sed 's/Tools.APP_TITLE/"JWildfire"/' "$M/OBJMeshUtil.java" > "$OUT/src/OBJMeshUtil.java"
javac -nowarn -encoding UTF-8 -proc:none -d "$OUT/cls" -cp "$JWF_LIB/oobj-loader.jar" $(find "$HERE/../../jstub" -name "*.java") "$JWF/org/jwildfire/base/mathlib/VecMathLib.java" "$JWF/org/jwildfire/base/mathlib/GfxMathLib.java" $(find "$HERE/../../jwf_more/stub/org/jwildfire/image" -name "*.java") "$OUT"/src/*.java "$M"/Vertex.java "$M"/VertexWithUV.java "$M"/Face.java "$M"/FaceWithColor.java "$M"/SimpleMesh.java "$HERE/ObjDump.java"
java -cp "$OUT/cls:$JWF_LIB/oobj-loader.jar" ObjDump "$1" "$M"/*.obj "$HERE"/cases/*.obj 2>/dev/null
rm -rf "$OUT"
