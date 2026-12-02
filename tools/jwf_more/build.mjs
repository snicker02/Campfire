// build.mjs — translate the JWildfire variations Campfire doesn't have yet with tools/j2js.mjs and keep only the
// ones whose JavaScript matches the compiled Java exactly.
//
//   node tools/jwf_more/build.mjs <JWildfire>/src [workdir]
//
// 1. try j2js on every missing variation (try_all.mjs), with the js.glsl helpers and its base classes
// 2. compile the Java (tools/jstub + tools/jwf_more/stub + js.glsl + the variations); drop what doesn't compile
// 3. run every class on its default parameters and on seeded random variations of them (CaseRun.java, one JVM
//    per class with a time limit), 60 samples per case
// 4. compare the JS (casecheck.mjs); a class is kept only if every one of its cases matches
// 5. write engine/variations/morevars.js (the kept classes) and tests/more_java_cases.jsonl.gz (two cases per class)
// 6. dump JWildfire's GPU code for the kept classes (workdir/gpu_more.jsonl) for tools/gpu_build.mjs
// Needs node and a JDK.
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { execFileSync, spawnSync } from 'child_process';

const here = path.dirname(new URL(import.meta.url).pathname);
// helper classes' untranslatable methods (java.awt drawing) become throwing stubs; every kept class is checked
process.env.J2JS_STUB = '1';
const root = path.resolve(here, '../..');
const [src, workArg] = process.argv.slice(2);
if (!src) { console.error('usage: node tools/jwf_more/build.mjs <JWildfire>/src [workdir]'); process.exit(1); }
const W = path.resolve(workArg || '/tmp/jwf_more');
fs.mkdirSync(W, { recursive: true });
const vdir = path.join(src, 'org/jwildfire/create/tina/variation');
const log = (...a) => console.log(...a);
const j2js = (out, files) => spawnSync('node', [path.join(root, 'tools/j2js.mjs'), out, ...files], { encoding: 'utf8', timeout: 300000 });

// ---- 1. which ones translate
if (!process.env.REUSE || !fs.existsSync(path.join(W, 'try.json')))
  execFileSync('node', [path.join(here, 'try_all.mjs'), src, path.join(W, 'try.json')], { stdio: 'inherit' });
const tried = JSON.parse(fs.readFileSync(path.join(W, 'try.json'), 'utf8'));
const STUB = path.join(here, 'stub/org/jwildfire');
const HELPERS = [...fs.readdirSync(path.join(STUB, 'image')).map(f => path.join(STUB, 'image', f)), path.join(src, 'org/jwildfire/base/mathlib/GfxMathLib.java'),
  ...['vec2', 'vec3', 'vec4', 'mat2', 'mat3', 'mat4', 'G'].map(c => path.join(src, 'js/glsl', c + '.java'))];
let cand = tried.filter(r => r.ok);
const exclude = new Set((process.env.EXCLUDE || '').split(',').filter(Boolean));
cand = cand.filter(r => !exclude.has(r.cls));
log(`${cand.length} classes translate on their own`);

// ---- 2. compile the Java
const javaStub = path.join(W, 'stub'), javaCls = path.join(W, 'cls');
// JWildfire's third-party jars the variations call (Colt's Bessel functions)
// (+ janino and JEP: knots3D / sattractor3D compile their formulas and parse their presets with them; the
// quickhull3d library megamu's Voronoi uses (sunvoroni))
const JARS = ['colt-1.2.0.jar', 'janino.jar', 'jep-2.4.1.jar', 'quickhull3d.1.4.jar'].map(j => path.resolve(src, '../lib', j)).filter(fs.existsSync);
// JWildfire's resources (the Wang tile icons, the brushes), for the pictures the variations load from the class path
const RES = [path.resolve(src, '../resources'), path.resolve(src)].filter(fs.existsSync); // + the source tree: the mesh primitives sit beside their classes
fs.rmSync(javaStub, { recursive: true, force: true }); fs.rmSync(javaCls, { recursive: true, force: true });
const find = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? find(path.join(d, e.name)) : e.name.endsWith('.java') ? [path.join(d, e.name)] : []);
execFileSync('javac', ['-nowarn', '-encoding', 'UTF-8', '-d', javaStub, ...find(path.join(root, 'tools/jstub')), ...HELPERS], { stdio: 'inherit' });
const filesOf = (r) => [...r.deps, r.path || path.join(vdir, r.file)];
// what the JavaScript is translated from: the same, with tools/jwf_more/jsonly's replacements (see try_all.mjs)
const jsFilesOf = (r) => [...(r.jsDeps || r.deps), r.path || path.join(vdir, r.file)];
// the Java is compiled from copies with Math.random() swapped for the harness's seeded generator
const jsrc = path.join(W, 'jsrc');
fs.rmSync(jsrc, { recursive: true, force: true }); fs.mkdirSync(jsrc, { recursive: true });
// a copy per source file, under its package's directories (two classes of different packages may share a name:
// csk.taprats' Vertex and the mesh variations' Vertex)
const copyPath = (f) => {
  const t = fs.readFileSync(f, 'utf8'), pkg = (t.match(/^\s*package\s+([\w.]+)\s*;/m) || [])[1] || '';
  return path.join(jsrc, ...pkg.split('.').filter(Boolean), path.basename(f));
};
const javaCopy = (f) => {
  const out = copyPath(f);
  if (!fs.existsSync(out)) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    let t = fs.readFileSync(f, 'utf8').replace(/\b(java\.lang\.)?Math\.random\(\)/g, 'org.jwildfire.base.Tools.harnessRandom()');
    // an unseeded new Random(): seeded from the same sequence (j2jsrt's Random() seeds itself from Math.random())
    t = t.replace(/\bnew\s+(java\.util\.)?Random\s*\(\s*\)/g, 'new java.util.Random(org.jwildfire.base.Tools.harnessRandomSeed())');
    // a Hashtable enumerates in insertion order, as j2jsrt's does (see tools/jstub/org/jwildfire/base/InsertionHashtable.java)
    // a picture from JWildfire's class path (the brushes): through Campfire's RessourceManager, as in the browser
    t = t.replace(/\bTools\.getRessourceAsImage\(\s*(\w+)\.class\s*,/g, (m, c) => `(org.jwildfire.image.SimpleImage) org.jwildfire.create.tina.variation.RessourceManager.getBundledImage(${c}.class.getPackage().getName().replace('.', '/') + "/" +`);
    t = t.replace(/\bnew\s+(java\.util\.)?Hashtable\s*\(/g, 'new org.jwildfire.base.InsertionHashtable(');
    // an unused import of a nested class of another variation (gingerbread_man, gumowski_mira import
    // DC_CodeFunc.randomizeCode and never use it): dropped, so the class compiles without DC_CodeFunc
    t = t.replace(/^\s*import\s+[\w.]+\.(\w+Func)\.(\w+)\s*;\s*$/gm, (m, outer, inner) => new RegExp('\\b' + inner + '\\b').test(t.replace(m, '')) ? m : '');
    // a bare random() from `import static java.lang.Math.*` / `.random`
    if (/import\s+static\s+java\.lang\.(Strict)?Math\.(\*|random)\s*;/.test(t)) t = t.replace(/(?<![\w.])random\(\)/g, 'org.jwildfire.base.Tools.harnessRandom()');
    // a variable named org (lsystem3D_js's s_rec org) hides the package: the harness calls through a static import
    if (/\b[A-Za-z_]\w*\s+org\s*[;=,)]/.test(t) && /org\.jwildfire\.base\.Tools\.harnessRandom/.test(t)) {
      t = t.replace(/org\.jwildfire\.base\.Tools\.harnessRandom\(\)/g, 'harnessRandom()').replace(/^(\s*package\s+[\w.]+\s*;)/m, '$1\nimport static org.jwildfire.base.Tools.harnessRandom;');
    }
    fs.writeFileSync(out, t);
  }
  return out;
};
const copyOf = new Map();
for (let round = 0; round < 6; round++) {
  const files = [...new Set(cand.flatMap(filesOf))].map(f => { const c = javaCopy(f); copyOf.set(c, f); return c; });
  const res = spawnSync('javac', ['-nowarn', '-encoding', 'UTF-8', '-proc:none', '-Xmaxerrs', '10000', '-d', javaCls, '-cp', [javaStub, ...JARS].join(':'), ...files], { encoding: 'utf8' });
  if (res.status === 0) break;
  const badFiles = new Set([...res.stderr.matchAll(/^(\/[^:]+\.java):\d+: error/gm)].map(m => m[1]));
  if (!badFiles.size) { console.error(res.stderr.slice(0, 3000)); process.exit(1); }
  const before = cand.length;
  cand = cand.filter(r => !filesOf(r).some(f => badFiles.has(copyPath(f))));
  log(`javac: dropped ${before - cand.length} (${[...badFiles].map(f => path.basename(f, '.java')).join(', ')})`);
}
javacHarness();
function javacHarness() { execFileSync('javac', ['-nowarn', '-d', W, '-cp', javaStub + ':' + javaCls, path.join(here, 'CaseRun.java')], { stdio: 'inherit' }); }

// ---- 3. cases: defaults, then seeded random variations of the default parameter values
let seed = 20261129;
const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
// the JIT's sin/cos/tan/exp/log/pow intrinsics can differ from fdlibm in the last bit; off, the Java computes them
// as StrictMath (fdlibm) does, like V8. (Hash-style variations, fract(sin(x) * 43758), amplify a 1-ulp difference.)
const JVM_OPTS = ['-XX:+UnlockDiagnosticVMOptions', '-XX:-UseLibmIntrinsic'];
const runJava = (cls, lines, n = 60) => {
  const inF = path.join(W, 'in_' + cls + '.txt'), outF = path.join(W, 'out_' + cls + '.jsonl');
  fs.writeFileSync(inF, lines.join('\n') + '\n');
  try { fs.unlinkSync(outF); } catch (e) { }
  const r = spawnSync('java', [...JVM_OPTS, '-Xss16m', '-cp', [W, javaStub, javaCls, ...JARS, ...RES].join(':'), 'CaseRun', inF, outF, String(n)], { encoding: 'utf8', timeout: +(process.env.JAVA_TIMEOUT || 40000) });
  const out = fs.existsSync(outF) ? fs.readFileSync(outF, 'utf8').trim().split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { const m = l.match(/"error":("(?:[^"\\]|\\.)*")/), pm = l.match(/"params":(\[.*?\]\]),"out"/); return { error: m ? JSON.parse(m[1]) : 'bad output', params: pm ? JSON.parse(pm[1]) : null }; } }) : [];
  return { out, timedOut: r.error && r.error.code === 'ETIMEDOUT' };
};
const all = [];
const dropped = new Map();
let caseNo = 0;
const NVAR = +(process.env.NVAR || 7);
for (const r of cand) {
  const d = runJava(r.cls, [r.cls + '\t\t']);
  const L0 = d.out[0];
  // (a probe that fails still gives the parameter list: some variations need every parameter set first)
  if (!L0 || !L0.params) { dropped.set(r.cls, 'java: ' + (L0 ? L0.error : d.timedOut ? 'timeout' : 'no output').slice(0, 100)); continue; }
  // every case sets every parameter (as loading a flame does; some variations build their state in setParameter),
  // the first at its defaults, the others with seeded random changes; `time` last: a few variations add wall-clock
  // time to it when the seed is set
  const fmt = (n, v, t) => n + '=' + (t === 'i' ? Math.round(v) : typeof v === 'number' ? +v.toPrecision(12) : v);
  const order = (p) => { const i = p.findIndex(q => q.startsWith('time=')); if (i >= 0) p.push(p.splice(i, 1)[0]); return p; };
  const num = (v) => typeof v === 'number' ? v : 0;
  const lines = [r.cls + '\t' + order(L0.params.map(([n, v, t]) => fmt(n, num(v), t))).join(';') + '\t'];
  for (let k = 0; k < NVAR; k++) {
    const p = [];
    for (const [n, v, t] of L0.params) {
      const x = num(v);
      let y = x;
      if (rnd() >= 0.45) {
        if (t === 'i') y = Math.max(-1, Math.min(pick([x - 1, x + 1, x + 2, 0, 1, 2, 3]), Math.max(x * 2, 8)));
        else y = pick([x * 0.5, x * 1.5, -x, x + 0.3, x - 0.25, x * 1.1 + 0.05]);
      }
      p.push(fmt(n, y, t));
    }
    lines.push(r.cls + '\t' + order(p).join(';') + '\t');
  }
  const res = runJava(r.cls, lines);
  // a case the Java can't run (an exception or a time-out) is dropped; the class stays if its defaults run
  const good = res.out.filter(L => !L.error);
  if (!good.length || good[0].in !== lines[0]) { dropped.set(r.cls, 'java: ' + (res.timedOut ? 'timeout' : res.out[0] ? res.out[0].error : 'no output')); continue; }
  for (const L of good) { L.id = caseNo++; all.push(L); }
  process.stderr.write('.');
}
process.stderr.write('\n');
// (CaseRun numbers cases from 0 in each run and seeds the inputs with Random(42 + case + 1), so L.case stays as
// the run gave it; L.id is unique across the runs)
fs.writeFileSync(path.join(W, 'java.jsonl'), all.map(L => JSON.stringify(L)).join('\n') + '\n');
log(`${new Set(all.map(L => L.cls)).size} classes run in Java, ${all.length} cases`);

// ---- 4. translate the survivors together and compare
const keepCls = () => [...new Set(all.map(L => L.cls))];
const outJs = path.join(root, 'engine/variations/morevars.js');
function translate(list) {
  const rows = cand.filter(r => list.includes(r.cls));
  const files = [...new Set([...(rows.some(r => r.glsl) ? HELPERS : []), ...rows.flatMap(jsFilesOf)])];
  const t = j2js(outJs, files);
  if (t.status !== 0) { fs.writeFileSync(path.join(W, 'j2js_files.txt'), files.join('\n')); throw new Error('j2js: ' + (t.stderr || '').trim().split('\n').pop()); }
}
let list = keepCls();
translate(list);
const check = (jsonl) => spawnSync('node', [path.join(here, 'casecheck.mjs'), jsonl, outJs], { encoding: 'utf8', env: { ...process.env, SHOW: '100000', FAST_OUT: path.join(W, 'fast.json') }, maxBuffer: 1 << 28, timeout: 3600000 });
let cr = check(path.join(W, 'java.jsonl'));
const badCls = new Map();
for (const l of (cr.stdout || '').split('\n')) { const m = l.match(/^  (\w+) \| (\d+) \| .*\| (.*)$/) || l.match(/^  (\w+) \| (\d+) \| (.*)$/); if (m && !badCls.has(m[1])) badCls.set(m[1], m[3].slice(0, 140)); }
if (cr.status !== 0 && !badCls.size) { console.error(cr.stdout, cr.stderr); process.exit(1); }
for (const [c, why] of badCls) dropped.set(c, 'differs: ' + why);
list = list.filter(c => !badCls.has(c));
log(`${list.length} classes match the Java (${badCls.size} differ)`);

// ---- 5. final module and test cases
translate(list);
const keep = all.filter(L => list.includes(L.cls));
fs.writeFileSync(path.join(W, 'keep.jsonl'), keep.map(L => JSON.stringify(L)).join('\n') + '\n');
cr = check(path.join(W, 'keep.jsonl'));
log(cr.stdout.split('\n')[0]);
const fast = new Set(JSON.parse(fs.readFileSync(path.join(W, 'fast.json'), 'utf8')));
// the test file: per class its first two fast cases (the defaults and one variation), the first 24 samples of each
// (the samples are drawn in sequence, so a prefix checks the same way)
const perCls = new Map();
const fastLines = keep.filter(L => fast.has(L.id) && (perCls.set(L.cls, (perCls.get(L.cls) || 0) + 1), perCls.get(L.cls) <= 2)).map(L => ({ ...L, out: L.out.slice(0, 24), ...(L.inv ? { inv: L.inv.slice(0, 24) } : {}) }));
fs.writeFileSync(path.join(root, 'tests/more_java_cases.jsonl.gz'), zlib.gzipSync(fastLines.map(L => JSON.stringify(L)).join('\n') + '\n', { level: 9 }));
log(`tests/more_java_cases.jsonl.gz: ${fastLines.length} cases`);
// parameter kinds by name (from the Java run)
const kinds = {};
for (const L of keep) { const k = kinds[L.cls] || (kinds[L.cls] = {}); for (const [n, , t] of L.params) k[n] = t; }
fs.appendFileSync(outJs, '\n// parameter kinds by name (from the Java run)\n' + Object.entries(kinds).map(([c, k]) => c + '.__paramKindMap = ' + JSON.stringify(k) + ';').join('\n') + '\n');
fs.appendFileSync(outJs, '\n// the classes that match the Java (tools/jwf_more/build.mjs); the others here are helpers and base classes\nexport const MORE_VALIDATED = ' + JSON.stringify(list) + ';\n');
// ---- 6. JWildfire's GPU code for the kept classes (tools/harness/GpuDump.java), for tools/gpu_build.mjs
execFileSync('javac', ['-nowarn', '-d', W, '-cp', javaStub + ':' + javaCls, path.join(root, 'tools/harness/GpuDump.java')], { stdio: 'inherit' });
fs.writeFileSync(path.join(W, 'kept.txt'), list.join('\n') + '\n');
spawnSync('java', ['-cp', [W, javaStub, javaCls, ...JARS].join(':'), 'GpuDump', path.join(W, 'kept.txt'), path.join(W, 'gpu_more.jsonl')], { stdio: 'inherit' });
log(`GPU code: ${path.join(W, 'gpu_more.jsonl')} (append to the GpuDump of the other variations for tools/gpu_build.mjs)`);
fs.writeFileSync(path.join(W, 'dropped.json'), JSON.stringify([...dropped], null, 1));
// why the others aren't in morevars.js (for tools/variation_report.mjs): j2js's error, a Java failure or a difference
const why = [...tried.filter(r => !r.ok).map(r => [r.cls, r.err.replace(/^j2js: /, '').replace(/ \(line \d+\)$/, '')]), ...[...dropped].map(([c, w]) => [c, w])];
fs.writeFileSync(path.join(root, 'tests/more_fail.json'), JSON.stringify(why.sort((a, b) => a[0].localeCompare(b[0]))) + '\n');
fs.writeFileSync(path.join(W, 'kept.json'), JSON.stringify(list));
log(`kept ${list.length}; dropped ${dropped.size} (${path.join(W, 'dropped.json')})`);
