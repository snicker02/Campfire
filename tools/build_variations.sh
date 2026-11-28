#!/bin/bash
# Regenerate engine/variations/generated.js from JWildfire's Java sources and keep only
# the variations whose JS translation matches the compiled Java on identical inputs.
#
#   JWF=/path/to/JWildfire/src/org/jwildfire/create/tina/variation tools/build_variations.sh
#
# Needs: node, a JDK (javac/java).
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$(cd "$HERE/.." && pwd)"
JWF=${JWF:?set JWF to the JWildfire src/org/jwildfire/create/tina/variation directory}
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
# 1) stubs for the JWildfire classes variations depend on
javac -nowarn -d "$TMP/stub" $(find "$HERE/jstub" -name "*.java")
# 2) candidate files: only imports we can support
: > "$TMP/cand.txt"
for f in "$JWF"/*Func.java; do
  bad=$(grep "^import" "$f" | grep -v "tina.base.XForm;\|tina.base.XYZPoint;\|tina.base.Layer;\|jwildfire.base.Tools;\|mathlib.MathLib\|java.io.Serializable\|DoubleWrapperWF" | wc -l)
  [ "$bad" -eq 0 ] && echo "$f" >> "$TMP/cand.txt"
done
echo "candidates: $(wc -l < "$TMP/cand.txt")"
cp "$APP/engine/variations/varbase.js" "$TMP/varbase.js"
node "$HERE/jwf2js.mjs" "$TMP/gen.mjs" $(cat "$TMP/cand.txt")
# 3) compile the Java originals that were translated; drop the ones that need more than the stubs
mkdir -p "$TMP/jf" "$TMP/jfout"
for f in $(grep -o "^// ---- [A-Za-z0-9_]*\.java" "$TMP/gen.mjs" | sed 's#// ---- ##'); do cp "$JWF/$f" "$TMP/jf/"; done
cd "$TMP/jf"
for it in 1 2 3 4 5 6 7 8; do
  javac -nowarn -d "$TMP/jfout" -cp "$TMP/stub" *.java 2> "$TMP/jerr.txt" || true
  bad=$(grep -o "^[A-Za-z0-9_]*\.java" "$TMP/jerr.txt" | sort -u)
  [ -z "$bad" ] && break
  rm -f $bad
done
ls *.java | sed 's/\.java$//' > "$TMP/classes.txt"
# 4) run Java and JS on the same inputs
cd "$TMP"
javac -nowarn -cp "$TMP/stub:$TMP/jfout" -d "$TMP" "$HERE/harness/Harness.java"
java -cp "$TMP:$TMP/stub:$TMP/jfout" Harness classes.txt java_out.jsonl
cp "$HERE/harness/jsharness.mjs" "$TMP/"
node jsharness.mjs "file://$TMP/gen.mjs"
# 5) re-emit only validated classes (+ the base classes they extend)
node -e "
const fs=require('fs'); const pass=require('$TMP/pass.json').map(p=>p.cls);
const src=fs.readFileSync('$TMP/gen.mjs','utf8'); const need=new Set(pass);
for (const c of pass) { let cur=c; for(;;){ const m=src.match(new RegExp('^class '+cur+' extends (\\\\w+)','m')); if(!m||m[1]==='VariationFunc'||m[1]==='SimpleVariationFunc') break; need.add(m[1]); cur=m[1]; } }
fs.writeFileSync('$TMP/final.txt', [...need].map(c=>'$JWF/'+c+'.java').join('\n'));"
node "$HERE/jwf2js.mjs" "$APP/engine/variations/generated.js" $(cat "$TMP/final.txt")
rm -f "$APP/engine/variations/generated.js.failed.json"
cp "$TMP/pass.json" "$APP/tests/variation_pass.json"
cp "$TMP/fail.json" "$APP/tests/variation_fail.json"
echo "validated variations: $(node -e "console.log(require('$TMP/pass.json').length)")"
