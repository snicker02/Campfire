// try_all.mjs — for every JWildfire variation Campfire doesn't run yet, try j2js on it (together with the
// js.glsl helpers and Campfire's image stubs). Writes a JSON list: [{file, cls, name, ok, err}]
// Usage: node tools/jwf_more/try_all.mjs <jwf>/src out.json [onlyRegex]
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { variationNames } from '../../engine/variations/registry.js';

const here = path.dirname(new URL(import.meta.url).pathname);
process.env.J2JS_STUB = '1';
const root = path.resolve(here, '../..');
const [src, out, only] = process.argv.slice(2);
const vdir = path.join(src, 'org/jwildfire/create/tina/variation');
const G = path.join(src, 'js/glsl');
const STUB = path.join(here, 'stub/org/jwildfire');
export const HELPERS = [...fs.readdirSync(path.join(STUB, 'image')).map(f => path.join(STUB, 'image', f)),
  path.join(src, 'org/jwildfire/base/mathlib/GfxMathLib.java'),
  ...['vec2', 'vec3', 'vec4', 'mat2', 'mat3', 'mat4', 'G'].map(c => path.join(G, c + '.java'))];
// what Campfire has from its other translations (not morevars.js, which this build regenerates)
const M = await import('../../engine/variations/morevars.js').catch(() => null);
const mine = new Set(M ? M.MORE_VALIDATED.map(c => { try { return new M.EXTRA_CLASSES[c]().getName(); } catch (e) { return null; } }) : []);
const have = new Set(variationNames().filter(n => !mine.has(n)));
const files = fs.readdirSync(vdir, { withFileTypes: true }).flatMap(e => e.isDirectory()
  ? fs.readdirSync(path.join(vdir, e.name)).filter(f => /Func\d*\.java$/.test(f)).map(f => e.name + '/' + f)
  : (/Func\d*\.java$/.test(e.name) ? [e.name] : []));
// the classes a variation needs besides itself (transitively, dependencies first): the base classes it extends,
// helper classes of the variation package it names (VoronoiTools, NoiseTools, ...), other variations it creates
// or imports from, and classes it imports from elsewhere in the JWildfire source (Complex, the random generators,
// csk.taprats geometry, ...). Classes j2js or tools/jstub provide are not included.
const byClass = new Map();
for (const f of files) byClass.set(path.basename(f, '.java'), path.join(vdir, f));
const PROVIDED = new Set(['VariationFunc', 'FlameTransformationContext', 'SupportsGPU', 'SupportsBackground', 'NotDesiredForGPURendering', 'PrePostGPUImplementation',
  'RessourceType', 'VariationFuncType', 'Variation', 'VariationFuncList', 'VariationPriorityComparator', 'PrePostVariation', 'PrePostGPUImplementation',
  'MathLib', 'Tools', 'FastMath', 'BaseMathLib', 'FastMathLibImpl', 'JavaMathLibImpl', 'BaseMathLibType']);
for (const f of fs.readdirSync(vdir)) { const c = f.slice(0, -5); if (f.endsWith('.java') && !byClass.has(c)) byClass.set(c, path.join(vdir, f)); }
for (const c of PROVIDED) byClass.delete(c);
// packages handled elsewhere: the JDK, Campfire's XYZPoint/XForm/Layer, the js.glsl helpers, image stubs
const NATIVE_PKG = /^(java|javax|org\.jwildfire\.create\.tina\.base|js\.glsl|org\.jwildfire\.image|org\.jwildfire\.create\.tina\.palette\.(?!RenderColor\b))/;
const srcCache = new Map();
const read = (p) => { if (!srcCache.has(p)) srcCache.set(p, fs.readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' ')); return srcCache.get(p); };
// a class in the JWildfire source, or (odk.lang, hehl.gl) in tools/jstub; p.Outer.Inner resolves to Outer's file
// Campfire's own versions in tools/jwf_more/stub come first (RessourceManager, GradientCreator); tools/jstub's
// RenderColor is JWildfire's
const STUB_ROOT = path.join(here, 'stub'), JSTUB = path.join(root, 'tools/jstub');
// JS-only replacements (tools/jwf_more/jsonly): classes the JavaScript gets in place of JWildfire's while the Java it is
// checked against keeps JWildfire's (the janino formula compilers and the preset store of knots3D / sattractor3D,
// whose JavaScript versions are filled in at run time by engine/variations/meshes.js)
const JSONLY = path.join(here, 'jsonly');
let jsMode = false;
const fileOf = (pkg, c) => {
  for (const r of [...(jsMode ? [JSONLY] : []), STUB_ROOT, src, JSTUB]) {
    if ((r === STUB_ROOT || r === JSONLY) && /^org\.jwildfire\.image\./.test(pkg + '.')) continue;
    if (r === JSTUB && !/^(odk|hehl)\./.test(pkg + '.') && !(pkg === 'org.jwildfire.create.tina.palette' && c === 'RenderColor')) continue;
    const p = path.join(r, ...pkg.split('.'), c + '.java'); if (fs.existsSync(p)) return p;
    const q = path.join(r, ...pkg.split('.')) + '.java'; if (/^[A-Z]/.test(pkg.split('.').pop()) && fs.existsSync(q)) return q;
  }
  return null;
};
export function deps(file, js = false) {
  jsMode = js;
  try { return deps0(file); } finally { jsMode = false; }
}
function deps0(file) {
  const out = [];
  const seen = new Set([path.basename(file, '.java')]);
  const add = (c, p) => { if (seen.has(c) || PROVIDED.has(c)) return; seen.add(c); walk(p); out.push(p); };
  const walk = (p) => {
    const s = read(p);
    const names = new Set([...s.replace(/^\s*(package|import)[^;]*;/gm, ' ').matchAll(/\b([A-Z]\w*)\b/g)].map(m => m[1]));
    const ownPkg = (s.match(/^\s*package\s+([\w.]+)\s*;/m) || [])[1] || '';
    // imports
    for (const m of s.matchAll(/^\s*import\s+(static\s+)?([\w.]+?)(\.\*)?\s*;/gm)) {
      const full = m[2], star = !!m[3], isStatic = !!m[1];
      if (NATIVE_PKG.test(full + '.')) continue;
      if (isStatic) {
        // import static p.C.member / p.C.*: the class C
        const parts = full.split('.'); const c = star ? parts.pop() : (parts.pop(), parts.pop());
        const f = fileOf(parts.join('.'), c) || (byClass.has(c) && byClass.get(c));
        if (f) add(c, f);
      } else if (star) { for (const c of names) { const f = fileOf(full, c); if (f) add(c, f); } }
      else { const parts = full.split('.'); const c = parts.pop(); const f = names.has(c) && fileOf(parts.join('.'), c); if (f) add(path.basename(f, '.java'), f); }
    }
    // same package
    if (ownPkg) for (const c of names) { const f = fileOf(ownPkg, c); if (f && f !== p) addSame(c, f, s); }
  };
  const addSame = (c, f, s) => {
    if (/Func$/.test(c) && !new RegExp('extends\\s+' + c + '\\b|new\\s+' + c + '\\b').test(s)) return; // another variation: only when extended or created
    add(c, f);
  };
  walk(file);
  // pContext.getRandGen() returns JWildfire's AbstractRandomGenerator
  if (!seen.has('AbstractRandomGenerator') && [file, ...out].some(p => /\bgetRandGen\s*\(/.test(read(p)))) out.unshift(fileOf('org.jwildfire.create.tina.random', 'AbstractRandomGenerator'));
  return out;
}
const res = [];
for (const f of files.sort()) {
  const s = fs.readFileSync(path.join(vdir, f), 'utf8');
  if (/^public\s+abstract\s+class\b/m.test(s)) continue; // (a nested abstract class doesn't count: inversion's ParametricShape)
  // getName() { return "name"; } or return SOME_CONSTANT; (VAR_NAME, NAME, ...)
  let m = s.match(/getName\(\)\s*\{\s*return\s+"([^"]+)"/);
  if (!m) { const c = s.match(/getName\(\)\s*\{\s*return\s+([A-Za-z_]\w*)\s*;/); if (c) m = s.match(new RegExp('\\b' + c[1] + '\\s*=\\s*"([^"]+)"')); }
  const name = m && m[1];
  if (!name || have.has(name)) continue;
  if (only && !new RegExp(only).test(f)) continue;
  const cls = path.basename(f, '.java');
  // Campfire's copy of a variation (tools/jwf_more/stub/.../variation/...: the few lines that read JWildfire's class
  // path or disk changed) takes the original's place, for the JavaScript and the Java it is checked against alike
  const own = path.join(STUB_ROOT, 'org/jwildfire/create/tina/variation', f);
  const vpath = fs.existsSync(own) ? own : path.join(vdir, f);
  const bases = deps(vpath);
  const jsBases = deps(vpath, true);
  // the js.glsl helpers and Campfire's image classes, when it or a class it needs uses either
  const texts = [fs.readFileSync(vpath, 'utf8'), ...jsBases.map(b => fs.readFileSync(b, 'utf8'))];
  const needHelpers = texts.some(t => /js\.glsl|org\.jwildfire\.image/.test(t));
  const extra = [...new Set([...(needHelpers ? HELPERS : []), ...jsBases])];
  let ok = false, err = '';
  try {
    execFileSync('node', [path.join(root, 'tools/j2js.mjs'), '/tmp/try_one.js', ...extra, vpath], { stdio: 'pipe', timeout: 60000 });
    ok = true;
  } catch (e) { err = String(e.stderr || e.message).trim().split('\n').pop().slice(0, 160); }
  res.push({ file: f, path: vpath, cls, name, glsl: extra.includes(HELPERS[0]), bases: bases.map(b => path.basename(b, '.java')), deps: bases, jsDeps: jsBases, ok, err });
  process.stderr.write(ok ? '.' : 'x');
}
fs.writeFileSync(out, JSON.stringify(res, null, 1));
const n = res.filter(r => r.ok).length;
console.error(`\n${n}/${res.length} translate`);
