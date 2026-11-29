#!/bin/bash
# Regenerate engine/variations/generated.js from JWildfire's Java sources and keep only
# the variations whose JS translation matches the compiled Java on identical inputs.
#
#   JWF=/path/to/JWildfire/src/org/jwildfire/create/tina/variation tools/build_variations.sh
#
# Optional: JWF_LIB=/path/to/JWildfire/lib checks the variations that use JEP's Complex (klein_group,
# jep-2.4.1.jar) and Colt's Arithmetic (polylogarithm, colt-1.2.0.jar) against the real libraries.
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
JEPOK=''
if [ -n "$JWF_LIB" ] && [ -f "$JWF_LIB/jep-2.4.1.jar" ]; then (cd "$TMP/stub" && unzip -q -o "$JWF_LIB/jep-2.4.1.jar" 'org/nfunk/jep/type/*'); JEPOK='\|org.nfunk.jep.type.Complex;'; fi
if [ -n "$JWF_LIB" ] && [ -f "$JWF_LIB/colt-1.2.0.jar" ]; then (cd "$TMP/stub" && unzip -q -o "$JWF_LIB/colt-1.2.0.jar" 'cern/jet/math/*' 'cern/colt/*'); fi
# 2) candidate files: only imports we can support
: > "$TMP/cand.txt"
for f in "$JWF"/*Func.java; do
  case "$(basename "$f")" in VariationFunc.java|SimpleVariationFunc.java) continue ;; esac
  bad=$(grep "^import" "$f" | grep -v "tina.base.XForm;\|tina.base.XYZPoint;\|tina.base.Layer;\|jwildfire.base.Tools;\|mathlib.MathLib\|java.io.Serializable\|DoubleWrapperWF\|mathlib.Complex;\|odk.lang.FastMath;\|java.util.\(Random\|List\|ArrayList\|LinkedList\|Arrays\|Map\|HashMap\|LinkedHashMap\|TreeMap\|Set\|HashSet\|Collections\|Vector\|concurrent.ConcurrentHashMap\);\|import static java.lang.\(Strict\)\?Math\.\|import static org.jwildfire.base.Tools\.\|java.lang.Math;\|create.tina.variation.FlameTransformationContext;\|java.util.EnumSet;\|hehl.gl.Complex;\|hehl.gl.Msg;$JEPOK" | wc -l)
  [ "$bad" -eq 0 ] && echo "$f" >> "$TMP/cand.txt"
done
echo "candidates: $(wc -l < "$TMP/cand.txt")"
cp "$APP/engine/variations/varbase.js" "$TMP/varbase.js"
cp "$APP/engine/variations/javalib.js" "$TMP/javalib.js"
export JWF2JS_LENIENT=1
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
# parameter kinds the translator couldn't read statically come from the Java harness
node -e "
const fs=require('fs'); const pass=require('$TMP/pass.json').filter(p=>p.kinds);
if (pass.length) fs.appendFileSync('$APP/engine/variations/generated.js', '\\n// parameter kinds taken from the Java run (values built at run time)\\n' + pass.map(p=>'Object.defineProperty('+p.cls+', \\'__paramKinds\\', { value: '+JSON.stringify(p.kinds)+' });').join('\\n') + '\\n');"
cp "$TMP/pass.json" "$APP/tests/variation_pass.json"
cp "$TMP/fail.json" "$APP/tests/variation_fail.json"
echo "validated variations: $(node -e "console.log(require('$TMP/pass.json').length)")"
