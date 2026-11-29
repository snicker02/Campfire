#!/bin/bash
# Regenerate engine/variations/extra.js from the variation sources in tools/jwf_extra (written for JWildfire,
# not in its repository yet) with tools/j2js.mjs, and check the translation against the compiled Java:
#
#   tools/build_extra.sh
#
# Runs every class on the parameter sets of tools/harness/extra/makecases.mjs (CaseRun.java), compares
# the JavaScript (casecheck.mjs), and keeps the fast cases as tests/extra_java_cases.jsonl.gz for
# `node tests/run.mjs`. Needs node and a JDK.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$(cd "$HERE/.." && pwd)"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
node "$HERE/j2js.mjs" "$APP/engine/variations/extra.js" "$HERE"/jwf_extra/*.java
javac -nowarn -d "$TMP/stub" $(find "$HERE/jstub" -name "*.java")
javac -nowarn -d "$TMP/cls" -cp "$TMP/stub" "$HERE"/jwf_extra/*.java
javac -nowarn -d "$TMP" -cp "$TMP/stub:$TMP/cls" "$HERE/harness/extra/CaseRun.java"
node "$HERE/harness/extra/makecases.mjs" "$TMP/cases.txt"
java -cp "$TMP:$TMP/stub:$TMP/cls" CaseRun "$TMP/cases.txt" "$TMP/java.jsonl" 16 2>/dev/null
# parameter kinds ('i' / 'd') by name: the parameter lists of these variations change with their settings
node -e "
const fs = require('fs'); const m = {};
for (const l of fs.readFileSync('$TMP/java.jsonl', 'utf8').trim().split('\n')) { const L = JSON.parse(l); if (!L.params) continue; const k = m[L.cls] || (m[L.cls] = {}); for (const [n, , t] of L.params) k[n] = t; }
fs.appendFileSync('$APP/engine/variations/extra.js', '\n// parameter kinds by name (from the Java run)\n' + Object.entries(m).map(([c, k]) => c + '.__paramKindMap = ' + JSON.stringify(k) + ';').join('\n') + '\n');"
FAST_OUT="$TMP/fast.json" node "$HERE/harness/extra/casecheck.mjs" "$TMP/java.jsonl" "$APP/engine/variations/extra.js"
# the test file: the cases that run in under 0.3 s
node -e "
const fs = require('fs'), zlib = require('zlib');
const fast = new Set(require('$TMP/fast.json'));
const keep = fs.readFileSync('$TMP/java.jsonl', 'utf8').trim().split('\n').filter(l => fast.has(JSON.parse(l).case));
fs.writeFileSync('$APP/tests/extra_java_cases.jsonl.gz', zlib.gzipSync(keep.join('\n') + '\n', { level: 9 }));
console.log('tests/extra_java_cases.jsonl.gz: ' + keep.length + ' cases');"
