// j2gpu.mjs — GPU snippets, in the C dialect of JWildfire's own GPU code (tools/cuda2glsl.mjs translates it), straight
// from the Java of variations JWildfire has no GPU code for, including the ones written on JWildfire's js.glsl classes
// (vec2 / vec3 / vec4 / mat2 and the G functions) and the ones that inherit from a base class in the variation
// directory (GLSLFunc, DC_BaseFunc, ...). tools/gpu_build.mjs translates the snippets and keeps only the ones whose
// output matches the CPU version (the JS translation, itself checked against the compiled Java).
//
//   node tools/j2gpu.mjs <JWildfire>/src out.jsonl [variation names ...]
//
// The Java is parsed with tools/j2js.mjs's parser; this file types every expression and writes C:
// - js.glsl vectors become float2 / float3 / float4 with operators (a.plus(b) -> (a + b), a.times(m) -> c_vm2(a, m));
//   a mat2 is carried as a float4 of its columns; the G functions map to GLSL's, except where G differs from GLSL:
//   G.atan2 is an approximation (c_gatan2), G.smoothstep works for reversed edges (c_gsmooth);
// - Java semantics: int / and % truncate toward zero (j_idiv / j_imod), (int) casts truncate, compound assignment to
//   an int narrows ((int)(a op b));
// - hashes fract(sin(E) * m) are computed in double-float (engine/gpu/prelude.js), as 32-bit floats can't
//   reproduce them;
// - parameters are found through setParameter() (the field each parameter name sets); other fields become locals
//   set from their initialiser and init(); helper methods become GPU functions h_<name>, with the parameters and
//   fields they read passed in. Fields kept between iterations (state), objects, strings and the like are skipped.
// J2G_WHY=1 lists why each variation is skipped.
import fs from 'fs';
import path from 'path';
import { lex, Parser } from './j2js.mjs';
import { variationNames, variationInfo, createVariation } from '../engine/variations/registry.js';
import { GPU_VARS } from '../engine/gpu/gpuvars.js';

const [SRC, outFile, ...ONLY] = process.argv.slice(2);
let GDECL = null;
// the source of the class being translated (a static field it never assigns counts as a constant)
let CUR_SRC = '';
if (!SRC || !outFile) { console.error('usage: node tools/j2gpu.mjs <JWildfire>/src out.jsonl [names]'); process.exit(1); }
const VDIR = path.join(SRC, 'org/jwildfire/create/tina/variation');


class Skip extends Error {}
class Retry extends Error {}
const skip = (m) => { throw new Skip(m); };

// ------------------------------------------------------------------------------------------------ classes
const parsed = new Map();
function parseFile(file) {
  if (parsed.has(file)) return parsed.get(file);
  let cls = null;
  try { const toks = lex(fs.readFileSync(file, 'utf8')); cls = new Parser(toks, file).compilationUnit()[0] || null; } catch (e) { cls = null; }
  parsed.set(file, cls);
  return cls;
}
// the class with its base classes (from the variation directory) folded in: fields, methods (by name, the subclass's
// first), the chain of declarations for super. calls
function loadChain(decl) {
  const chain = [decl];
  let d = decl;
  while (d.ext && !['VariationFunc', 'SimpleVariationFunc'].includes(d.ext)) {
    const b = parseFile(path.join(VDIR, d.ext + '.java'));
    if (!b) skip('base ' + d.ext);
    chain.push(b); d = b;
  }
  return chain;
}

// ------------------------------------------------------------------------------------------------ types
// 'float' 'int' 'bool' 'vec2' 'vec3' 'vec4' 'mat2' 'void', arrays 'float[]' / 'int[]' / 'vec2[]' ...
// small inner classes of doubles only (Point x y, Point3D, SinCosPair s c, Bubble x y z radius): vectors, the fields
// their components in order (VALUE: class -> { t, fields }, VCOMP: field name -> component)
let VALUE = new Map(), VCOMP = new Map();
function valueClasses(decl) {
  VALUE = new Map(); VCOMP = new Map();
  for (const c of decl.inner || []) {
    if (c.kind !== 'class' || c.methods.length || c.inner.length || (c.inits && c.inits.length)) continue;
    const fs_ = c.fields.filter(f => !f.mods.has('static'));
    if (c.fields.some(f => f.mods.has('static') && f.name !== 'serialVersionUID')) continue;
    if (fs_.length < 2 || fs_.length > 4 || fs_.some(f => !['double', 'float'].includes(f.type.name) || f.type.dims || f.init)) continue;
    const names = fs_.map(f => f.name);
    // constructors: none, or ones that set every field from its parameters
    let ok = true; const ctors = [];
    for (const k of c.ctors) {
      const map = new Map();
      for (const st of k.body.stmts) {
        const e = st.k === 'expr' && st.e;
        if (!e || e.k !== 'assign' || e.op !== '=' || e.lhs.k !== 'field' || e.lhs.target.k !== 'this' || e.rhs.k !== 'name') { ok = false; break; }
        map.set(e.lhs.name, k.params.findIndex(q => q.name === e.rhs.name));
      }
      if (!ok) break;
      if (k.params.length === 0 && map.size === 0) continue;
      if (map.size !== names.length || k.params.length !== names.length || names.some(n => !(map.get(n) >= 0))) { ok = false; break; }
      ctors.push(names.map(n => map.get(n)));
    }
    if (!ok) continue;
    const t = ['', '', 'vec2', 'vec3', 'vec4'][names.length];
    let clash = false;
    names.forEach((n, i) => { const comp = 'xyzw'[i]; if (/^[xyzw]$/.test(n) && n !== comp) clash = true; if (VCOMP.has(n) && VCOMP.get(n) !== comp) clash = true; });
    if (clash) continue;
    names.forEach((n, i) => VCOMP.set(n, 'xyzw'[i]));
    VALUE.set(c.name, { t, fields: names, ctors });
  }
}
function jtype(t) {
  if (!t) return 'void';
  let base;
  if (t.name === 'double' || t.name === 'float') base = 'float';
  else if (['int', 'long', 'short', 'byte', 'char'].includes(t.name)) base = 'int';
  else if (t.name === 'boolean') base = 'bool';
  else if (['vec2', 'vec3', 'vec4', 'mat2', 'mat3', 'void'].includes(t.name)) base = t.name;
  else if (t.name === 'XYZPoint') base = 'pt';   // a temporary point: its x y z, as a float3
  else if (t.name === 'MarsagliaRandomGenerator') base = 'mrng';
  else if (t.name === 'DoublePoint2D') base = 'vec2';   // the turtle curves' point class: x y
  else if (VALUE.has(t.name)) base = VALUE.get(t.name).t;
  else if (t.name === 'Layer' || t.name === 'RGBPalette') base = 'pal';   // the flame's gradient (the dc_ variations' findKey)
  else if (t.name === 'RGBColor') base = 'int3';   // a gradient colour as 0..255 integers
  else if (t.name === 'List' || t.name === 'ArrayList') base = 'list';   // a local List<double[]>: fixed-capacity arrays   // JWildfire's seeded generator: two int states
  else base = 'obj:' + t.name;
  if (t.dims > 1) skip('array dims');
  return t.dims ? base + '[]' : base;
}
const CT = { float: 'float', int: 'int', bool: 'bool', vec2: 'float2', vec3: 'float3', vec4: 'float4', mat2: 'float4', mat3: 'Mat3', void: 'void', int3: 'int3', pt: 'float3' };
const ctype = (t) => CT[t] || skip('type ' + t);
const isVec = (t) => t === 'vec2' || t === 'vec3' || t === 'vec4';
const isNum = (t) => t === 'float' || t === 'int';
const VN = { vec2: 2, vec3: 3, vec4: 4, pt: 3 };

function fnum(s) {
  // a Java number literal as GPU text, with its type
  let v = s.replace(/_/g, '');
  if (/^-?0[xX]/.test(v)) { v = v.replace(/[lL]$/, ''); return { c: String(parseInt(v, 16) | 0), t: 'int' }; }
  if (/[lL]$/.test(v)) return { c: v.slice(0, -1), t: 'int' };
  if (/[fFdD]$/.test(v) || /[.eE]/.test(v)) {
    v = v.replace(/[fFdD]$/, '');
    if (!/[.eE]/.test(v)) v += '.0';
    if (/^-?\./.test(v)) v = v.replace('.', '0.');
    if (/\.$/.test(v)) v += '0';
    if (/\.[eE]/.test(v)) v = v.replace('.', '.0');
    return { c: v, t: 'float', lit: Number(v) };
  }
  return { c: v, t: 'int', lit: Number(v) };
}
const conv = (e, to) => {
  if (e.t === to) return e.c;
  if (to === 'pt' || e.t === 'pt') skip(`convert ${e.t} to ${to}`);
  if (to === 'float' && e.t === 'int') return e.lit !== undefined ? fnum(String(e.lit) + '.0').c : `(float)(${e.c})`;
  if (to === 'int' && e.t === 'float') return `(int)(${e.c})`;
  if (to === 'bool' && e.t === 'bool') return e.c;
  if (isVec(to) && isNum(e.t)) return `make_float${VN[to]}(${Array(VN[to]).fill(conv(e, 'float')).join(', ')})`;
  skip(`convert ${e.t} to ${to}`);
};

// ------------------------------------------------------------------------------------------------ library maps
// Math / MathLib / FastMath (scalar) -> dialect names
const MATHF = {
  sin: 'sinf', cos: 'cosf', tan: 'tanf', asin: 'asinf', acos: 'acosf', atan: 'atanf', atan2: 'atan2f', sinh: 'sinhf', cosh: 'coshf', tanh: 'tanhf',
  exp: 'expf', log: 'logf', log10: 'log10f', pow: 'powf', sqrt: 'sqrtf', fabs: 'fabsf', abs: 'abs', floor: 'floorf', ceil: 'ceilf',
  trunc: 'truncf', fmod: 'fmodf', rint: 'rintf', hypot: 'hypotf', cbrt: 'cbrtf', asinh: 'asinhf', acosh: 'acoshf', atanh: 'atanhf',
  expm1: 'expm1f', log1p: 'log1pf', erf: 'erff', signum: 'j_signum', sign: 'j_sign', frac: 'fracf',
};
const MATHC = { M_PI: 'PI', PI: 'PI', M_PI_2: 'M_PI_2_F', M_PI_4: 'M_PI_4_F', M_1_PI: 'M_1_PI_F', M_2_PI: 'M_2_PI_F', M_2PI: '(2.0*PI)', M_1_2PI: '(0.5*M_1_PI_F)', M_SQRT2: 'M_SQRT2', M_E: 'M_E', E: 'M_E', EPSILON: '1.0e-8', SMALL_EPSILON: '1.0e-30' };
// G functions that are GLSL's (componentwise on vectors)
const GSAME = new Set(['sin', 'cos', 'tan', 'asin', 'acos', 'exp', 'log', 'sqrt', 'abs', 'sign', 'floor', 'ceil', 'fract', 'mod', 'min', 'max', 'clamp', 'mix', 'step', 'length', 'distance', 'dot', 'cross', 'normalize', 'pow', 'exp2', 'log2', 'radians', 'degrees', 'reflect', 'sinh', 'cosh', 'tanh']);

// ------------------------------------------------------------------------------------------------ one variation
function build(name, file) {
  const decl = parseFile(file);
  if (!decl) skip('parse');
  if (decl.kind !== 'class') skip('kind');
  // inner classes: only the turtle-curve helpers (their point list becomes a table, see TURTLE below)
  const TURTLE_CLASSES = new Set(['Turtle', 'DoublePoint2D', 'DynamicArray', 'Hilbert', 'rSquares']);
  valueClasses(decl);
  if (decl.inner && decl.inner.some(c => !TURTLE_CLASSES.has(c.name) && !VALUE.has(c.name))) skip('inner classes');
  const turtle = decl.inner && decl.inner.some(c => c.name === 'DynamicArray');
  const chain = loadChain(decl);
  for (const c of chain.slice(1)) if (c.inner && c.inner.length) skip('inner classes in base');
  // fields and methods, the subclass's first
  const fields = new Map();
  for (let i = chain.length - 1; i >= 0; i--) for (const f of chain[i].fields) fields.set(f.name, { ...f, owner: i });
  // a java.util.Random used only to draw fixed values in init() / setParameter() (the cut_* and dc_ offsets: x0 =
  // seed * randomize.nextDouble()): those fields ("seeded") come from the CPU instance as the variation's table
  // (engine/gpu/gputables.js instanceTable, tableFields), TABLE(k) in the order of seededList; the statements that
  // draw them are left out of the GPU's init()
  const randFields = new Set([...fields].filter(([, f]) => f.type && f.type.name === 'Random' && !f.mods.has('static')).map(([n]) => n));
  const seededList = [];
  {
    const reads = (x) => [...randFields].some(n => JSON.stringify(x).includes(`"name":"${n}"`));
    const walk = (x) => {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) { x.forEach(walk); return; }
      if (x.k === 'assign' && x.lhs && reads(x.rhs)) {
        const l = x.lhs, fname = l.k === 'name' ? l.name : (l.k === 'field' && l.target && l.target.k === 'this') ? l.name : null;
        if (fname && fields.has(fname) && !randFields.has(fname) && !seededList.includes(fname)) seededList.push(fname);
      }
      for (const v of Object.values(x)) if (v && typeof v === 'object') walk(v);
    };
    for (const c of chain) for (const md of c.methods) if (md.body && md.name !== 'transform') walk(md.body);
  }
  const seeded = new Set(seededList);
  const usesSeeded = { v: false };
  const methodsOf = (i) => { const m = new Map(); for (const md of chain[i].methods) { if (!md.body) continue; if (!m.has(md.name)) m.set(md.name, []); m.get(md.name).push(md); } return m; };
  const levels = chain.map((c, i) => methodsOf(i));
  // a method by name and arity, from level `from` up
  const findMethod = (nm, argc, from = 0, argTypes = null) => {
    for (let i = from; i < chain.length; i++) {
      const c = (levels[i].get(nm) || []).filter(m => m.params.length === argc);
      if (!c.length) continue;
      if (c.length === 1 || !argTypes) return { md: c[0], level: i };
      const ok = c.filter(m => m.params.every((p, k) => { const pt = jtype(p.type); return pt === argTypes[k] || (pt === 'float' && argTypes[k] === 'int'); }));
      if (ok.length) return { md: ok.find(m => m.params.every((p, k) => jtype(p.type) === argTypes[k])) || ok[0], level: i };
      return { md: c[0], level: i };
    }
    return null;
  };
  // string constants (parameter names)
  const strConst = (e) => {
    if (e.k === 'lit' && e.str !== undefined) return e.str;
    if (e.k === 'name') { const f = fields.get(e.name); if (f && f.init && f.init.k === 'lit' && f.init.str !== undefined) return f.init.str; }
    if (e.k === 'field' && e.target.k === 'name') { const f = fields.get(e.name); if (f && f.init && f.init.str !== undefined) return f.init.str; }
    return null;
  };
  // parameters: setParameter's if-chains (name test, then the field it assigns from pValue)
  const info = variationInfo(name);
  const pnames = info.params.map(p => p.name);
  const paramField = new Map(); // field -> parameter name
  const paramWritten = new Set(); // parameter fields transform changes (locals, see fieldExpr)
  const scanSet = (st, pn, pv) => {
    if (!st) return;
    if (st.k === 'block') { for (const s of st.stmts) scanSet(s, pn, pv); return; }
    if (st.k === 'if') {
      const c = st.cond;
      let pname = null;
      if (c.k === 'call' && /^equals(IgnoreCase)?$/.test(c.name) && c.args.length === 1) {
        if (c.target && c.target.k === 'name' && c.target.name === pn) pname = strConst(c.args[0]);
        else if (c.args[0].k === 'name' && c.args[0].name === pn && c.target) pname = strConst(c.target);
      }
      if (pname) {
        // the field assigned from the value: directly, or through a local computed from it (double v = max(1e-9,
        // pValue); if (...) { cellsize = v; ... }), at any depth of blocks and ifs
        const from = new Set([pv]);
        const reads = (x) => [...from].some(n => JSON.stringify(x).includes(`"name":"${n}"`));
        let found = false;
        const visit = (list) => {
          for (const s of list) {
            if (found || !s) return;
            if (s.k === 'local') { for (const d of s.decls) if (d.init && reads(d.init)) from.add(d.name); continue; }
            if (s.k === 'block') { visit(s.stmts); continue; }
            if (s.k === 'if') { visit(s.then.k === 'block' ? s.then.stmts : [s.then]); if (s.els) visit(s.els.k === 'block' ? s.els.stmts : [s.els]); continue; }
            if (s.k !== 'expr' || s.e.k !== 'assign' || s.e.op !== '=') continue;
            const l = s.e.lhs;
            const fname = l.k === 'name' ? l.name : (l.k === 'field' && l.target.k === 'this') ? l.name : null;
            if (fname && fields.has(fname) && reads(s.e.rhs)) {
              const real = pnames.find(p => p.toLowerCase() === pname.toLowerCase());
              if (real && !paramField.has(fname)) paramField.set(fname, real);
              found = true;
            }
          }
        };
        visit(st.then.k === 'block' ? st.then.stmts : [st.then]);
      }
      scanSet(st.els, pn, pv);
    }
  };
  for (let i = 0; i < chain.length; i++) for (const md of levels[i].get('setParameter') || []) if (md.params.length === 2) scanSet(md.body, md.params[0].name, md.params[1].name);
  // fields setParameter() computes from other parameters (truchet_ae: sinang = sin(angle * M_PI) when angle is set):
  // their value is that expression of the parameters
  const derived = new Map();
  for (let i = 0; i < chain.length; i++) for (const md of levels[i].get('setParameter') || []) {
    if (md.params.length !== 2) continue;
    const pv = md.params[1].name;
    const walk = (x) => {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) { x.forEach(walk); return; }
      if (x.k === 'assign' && x.op === '=' && x.lhs) {
        const l = x.lhs, fname = l.k === 'name' ? l.name : (l.k === 'field' && l.target && l.target.k === 'this') ? l.name : null;
        const js = JSON.stringify(x.rhs);
        if (fname && fields.has(fname) && !paramField.has(fname) && !js.includes(`"name":"${pv}"`) && [...paramField.keys()].some(k => js.includes(`"name":"${k}"`)) && ![...randFields].some(n => js.includes(`"name":"${n}"`))) derived.set(fname, x.rhs);
      }
      for (const v of Object.values(x)) if (v && typeof v === 'object') walk(v);
    };
    walk(md.body);
  }
  // a parameter no field takes directly (attractor_flow's preset: setParameter loads other values from it) is left
  // out: the flame stores the values it loaded. Only when the code doesn't read a field of that name
  const unmapped = pnames.filter(p => ![...paramField.values()].includes(p));
  for (const p of unmapped) {
    const fld = [...fields.keys()].find(k => k.toLowerCase() === p.toLowerCase());
    const used = (md) => md && md.body && JSON.stringify(md.body).includes(`"name":"${fld}"`);
    if (!fld) skip('parameter ' + p);
    const tf = findMethod('transform', 5), inf = findMethod('init', 4);
    if (used(tf && tf.md) || used(inf && inf.md)) skip('parameter ' + p);
  }

  let prio = 0;
  try { prio = createVariation(name).getPriority(); } catch (e) { }
  const N = name;
  const helpers = new Map();     // key -> { md, level, fname, uses: Set, written: Set, code }
  const fieldUse = new Set();    // non-parameter fields the snippet needs as locals
  const constArrays = new Map(); // static final arrays used: name -> decl text

  // ---------------------------------------------------------------- expressions
  // ctx: { scopes: [Map name -> type], helper: helper record or null, z: preserveZ, inInit }
  const lookupLocal = (ctx, n) => { for (let i = ctx.scopes.length - 1; i >= 0; i--) if (ctx.scopes[i].has(n)) return ctx.scopes[i].get(n); return null; };
  const point = (nm, ctx) => {
    const tr = ctx.tr;
    if (!tr) return null;
    if (nm === tr.aff) return ''; // the affine point, in post variations too (the CPU passes the affine point)
    if (nm === tr.var) return 'p';
    return null;
  };
  function fieldExpr(fname, ctx) {
    const f = fields.get(fname);
    const ft = jtype(f.type);
    if (paramField.has(fname) && paramWritten.has(fname)) {
      // a parameter transform changes (hopalong's x0 y0, truchet2's seed): a local from the parameter, kept per
      // walker when it is read before it is changed (state, see make)
      if (!['float', 'int', 'bool'].includes(ft)) skip('parameter type ' + ft);
      fieldUse.add(fname);
      if (ctx.helper) ctx.helper.uses.add('f:' + fname);
      return { c: `f_${fname}`, t: ft, field: fname };
    }
    if (paramField.has(fname)) {
      const pn = paramField.get(fname);
      const raw = ctx.helper ? `p_${pn.replace(/[^A-Za-z0-9_]/g, '_')}` : `__${N}_${pn.replace(/[^A-Za-z0-9_]/g, '_')}`;
      if (ctx.helper) ctx.helper.uses.add('p:' + pn);
      if (ft === 'int') return { c: `((int)${raw})`, t: 'int' };
      if (ft === 'bool') return { c: `(${raw} != 0.0)`, t: 'bool' };
      if (ft === 'float') return { c: raw, t: 'float' };
      skip('parameter type ' + ft);
    }
    if (f.mods.has('static') && f.mods.has('final')) {
      if (f.init && f.init.k === 'lit' && f.init.num !== undefined) { const r = fnum(f.init.num); return ft === 'float' ? { c: conv(r, 'float'), t: 'float' } : { ...r, t: ft }; }
      if (f.init && f.init.k === 'lit' && f.init.bool !== undefined) return { c: String(f.init.bool), t: 'bool' };
      if (ft.endsWith('[]') && f.init && (f.init.k === 'arrayInit' || f.init.k === 'newArrayInit')) {
        const items = (f.init.k === 'arrayInit' ? f.init : f.init.init).items;
        const et = ft.slice(0, -2);
        const vals = items.map(it => conv(expr(it, { ...ctx, scopes: [new Map()], helper: null }), et));
        constArrays.set(fname, { t: et, n: items.length, vals });
        if (ctx.helper) ctx.helper.arrays.add(fname); else ctx.topArrays.add(fname);
        return { c: `ca_${fname}`, t: ft, n: items.length };
      }
      if (f.init) { const r = expr(f.init, { ...ctx, scopes: [new Map()], helper: null }); if (r.lit !== undefined || /^[-0-9.eE()]+$/.test(r.c)) return { c: conv(r, ft), t: ft }; if (isNum(r.t) && !/__|\bf_|ca_|RANDFLOAT|\bh_/.test(r.c)) return { c: `(${conv(r, ft)})`, t: ft }; }
    }
    // a static (non-final) number the class never assigns after its declaration (hamid_js's nMax): a constant
    if (f.mods.has('static') && !f.mods.has('final') && f.init && f.init.k === 'lit' && f.init.num !== undefined && (ft === 'int' || ft === 'float')
      && (CUR_SRC.match(new RegExp(`\\b${fname}\\s*(=(?!=)|\\+=|-=|\\*=|/=|\\+\\+|--)`, 'g')) || []).length === 1) { const r = fnum(f.init.num); return ft === 'float' ? { c: conv(r, 'float'), t: 'float' } : { ...r, t: ft }; }
    if (f.mods.has('static')) skip('static field ' + fname);
    // a seeded field: a local set from the table (see the declarations in make()), passed to helpers like any field
    if (seeded.has(fname) && (ft === 'float' || ft === 'int')) {
      usesSeeded.v = true;
      fieldUse.add(fname);
      if (ctx.helper) ctx.helper.uses.add('f:' + fname);
      return { c: `f_${fname}`, t: ft, field: fname };
    }
    if (ft === 'mrng') { if (ctx.helper) skip('seeded generator in a helper'); fieldUse.add(fname); return { c: fname, t: 'mrng', field: fname }; }
    if (!CT[ft]) skip('field type ' + fname + ' ' + ft);
    fieldUse.add(fname);
    if (ctx.helper) ctx.helper.uses.add('f:' + fname);
    return { c: `f_${fname}`, t: ft, field: fname };
  }
  function nameRef(e, ctx) {
    const lt = lookupLocal(ctx, e.name);
    if (lt && lt.ptr) return { c: `(*${e.name})`, t: lt.t, ptr: true, name: e.name };
    if (lt) return { c: e.name, t: lt.t || lt, n: lt.n, local: e.name };
    if (ctx.tr && e.name === ctx.tr.amount) return { c: `__${N}`, t: 'float' };
    if (ctx.tr && e.name === ctx.tr.xform) return { c: '', t: 'xform' };
    // the input point handed to a helper as a whole (read only there: a value)
    if (ctx.tr && !ctx.helper && e.name === ctx.tr.aff) return { c: 'make_float3(__x, __y, __z)', t: 'pt' };
    if (fields.has(e.name)) return fieldExpr(e.name, ctx);
    if (MATHC[e.name]) return { c: MATHC[e.name], t: 'float' };
    skip('name ' + e.name);
  }
  // fract(sin(E) * m) in double-float: E as a double-float expression
  function dfExpr(e, ctx) {
    if (e.k === 'paren') return dfExpr(e.e, ctx);
    if (e.k === 'name' && ctx.inits && ctx.inits.has(e.name)) return dfExpr(ctx.inits.get(e.name), ctx);
    if (e.k === 'lit' && e.num !== undefined) return `c_dfk(${fnum(e.num).c})`;
    if (e.k === 'bin' && ['+', '-', '*'].includes(e.op)) {
      const f = { '+': 'c_dfadd', '-': 'c_dfsub', '*': 'c_dfmul' }[e.op];
      return `${f}(${dfExpr(e.l, ctx)}, ${dfExpr(e.r, ctx)})`;
    }
    if (e.k === 'call' && e.name === 'dot' && e.target && e.target.k === 'name' && e.target.name === 'G' && e.args.length === 2) {
      const [a, b] = e.args;
      const lit = (x) => x.k === 'new' && isVec(x.type) && x.args.every(q => q.k === 'lit' && q.num !== undefined) ? x : null;
      const L = lit(b) || lit(a), other = L === b ? a : b;
      if (L) {
        const o = expr(other, ctx);
        if (!isVec(o.t)) skip('dot hash');
        const comps = 'xyzw'.slice(0, VN[o.t]);
        const vals = L.args.length === 1 ? Array(VN[o.t]).fill(L.args[0]) : L.args;
        return comps.split('').map((c, k) => `c_dfmul(c_df((${o.c}).${c}), c_dfk(${fnum(vals[k].num).c}))`).reduce((s, x) => `c_dfadd(${s}, ${x})`);
      }
    }
    const r = expr(e, ctx);
    if (r.t === 'int' || r.t === 'float') return `c_df(${conv(r, 'float')})`;
    skip('hash operand');
  }
  function hashCall(e, ctx) {
    // G.fract(X) / X - floor(X) with X = sin(E) * m (either order), scalar
    let a = e;
    while (a.k === 'paren') a = a.e;
    if (a.k !== 'bin' || a.op !== '*') return null;
    const isSin = (x) => { while (x.k === 'paren') x = x.e; return x.k === 'call' && x.name === 'sin' && x.args.length === 1 && (!x.target || (x.target.k === 'name' && /^(Math|MathLib|G|FastMath)$/.test(x.target.name))) ? x : null; };
    const isLit = (x) => { while (x.k === 'paren') x = x.e; return x.k === 'lit' && x.num !== undefined ? x : null; };
    const s = isSin(a.l) || isSin(a.r), m = isLit(a.r) || isLit(a.l);
    if (!s || !m) return null;
    const arg = expr(s.args[0], ctx);
    if (arg.t !== 'float' && arg.t !== 'int') return null;
    return `c_dfmul(c_dfsin(${dfExpr(s.args[0], ctx)}), c_dfk(${fnum(m.num).c}))`;
  }
  function call(e, ctx) {
    // the dc_ variations' "nearest gradient colour": pXForm.getOwner().getPalette(), findKey(palette, r, g, b) (the
    // closest of the 256 gradient entries as 0..255 integers, first on ties), col.getRed() ...
    if (e.name === 'getOwner' && e.args.length === 0 && e.target && expr(e.target, ctx).t === 'xform') return { c: '', t: 'pal' };
    if (e.name === 'getPalette' && e.args.length === 0 && e.target && expr(e.target, ctx).t === 'pal') return { c: '', t: 'pal' };
    if (e.name === 'findKey' && e.args.length === 4 && !e.target && expr(e.args[0], ctx).t === 'pal') {
      const f0 = findMethod('findKey', 4);
      if (!f0 || !/"name":"distance"/.test(JSON.stringify(f0.md.body))) skip('findKey');
      const dm = findMethod('distance', 6);
      if (!dm || !/dist_3d_sqd|\*/.test(JSON.stringify(dm.md.body))) skip('findKey distance');
      usesFindKey.v = true;
      const as = e.args.slice(1).map(a => conv(expr(a, ctx), 'int'));
      return { c: `j_findKey(${as.join(', ')})`, t: 'int3' };
    }
    if (/^get(Red|Green|Blue)$/.test(e.name) && e.args.length === 0 && e.target) {
      const r = expr(e.target, ctx);
      if (r.t === 'int3') return { c: `(${r.c}).${{ getRed: 'x', getGreen: 'y', getBlue: 'z' }[e.name]}`, t: 'int' };
    }
    // the turtle curves: turtle.getPoint(p) / hilbert.getTurtle().getPoint(p) / getPointT(p): the next point of the
    // drawn curve (a table, see engine/gpu/gputables.js turtlePoints), its index kept per walker (__st0)
    if (turtle && ((e.name === 'getPoint' && e.target) || (e.name === 'getPointT' && !e.target)) && e.args.length === 1) {
      if (ctx.helper) skip('getPoint in a helper');
      const dst = expr(e.args[0], ctx);
      if (dst.t !== 'vec2') skip('getPoint target');
      usesTurtle.v = true;
      return { c: `{ int tn = TABLEI(0); int ti = (int)__st0; if (__st0 < 0.0) { ti = (tn & 1) == 0 ? 2 * (int)(RANDFLOAT() * (float)(tn / 2)) : (int)(RANDFLOAT() * (float)tn); if (ti >= tn) ti = 0; } ${dst.c} = make_float2(TABLE(1 + ti), TABLE(1 + TABLEI(0) + ti)); ti++; if (ti >= tn) ti = 0; __st0 = (float)ti; }`, t: 'void', stmt: true };
    }
    if (ctx.inG && !e.target) return call({ ...e, target: { k: 'name', name: 'G' } }, ctx);
    const args = () => e.args.map(a => expr(a, ctx));
    const tgt = e.target;
    const tname = tgt && tgt.k === 'name' && !lookupLocal(ctx, tgt.name) && !fields.has(tgt.name) ? tgt.name : null;
    // the point / context / xform
    if (tgt && tgt.k === 'name' && ctx.tr) {
      const pt = point(tgt.name, ctx);
      if (pt !== null) {
        const x = `__${pt}x`, y = `__${pt}y`;
        const PC = { getPrecalcSqrt: `sqrtf(${x}*${x}+${y}*${y})`, getPrecalcSumsq: `(${x}*${x}+${y}*${y})`, getPrecalcAtan: `atan2f(${x},${y})`, getPrecalcAtanYX: `atan2f(${y},${x})`, getPrecalcSinA: `(${x}/sqrtf(${x}*${x}+${y}*${y}))`, getPrecalcCosA: `(${y}/sqrtf(${x}*${x}+${y}*${y}))` };
        if (PC[e.name]) return { c: PC[e.name], t: 'float' };
        if (e.name === 'invalidate') return { c: '', t: 'void' };
        skip('point method ' + e.name);
      }
      if (tgt.name === ctx.tr.ctx) {
        if (e.name === 'random' && e.args.length === 0) return { c: 'RANDFLOAT()', t: 'float' };
        if (e.name === 'random' && e.args.length === 1) { const n = expr(e.args[0], ctx); return { c: `((int)(RANDFLOAT()*(${conv(n, 'float')})))`, t: 'int' }; }
        if (e.name === 'isPreserveZCoordinate') return { c: ctx.z ? 'true' : 'false', t: 'bool' };
        skip('context ' + e.name);
      }
      if (tgt.name === ctx.tr.xform) skip('xform');
    }
    // Integer.valueOf(i) boxes an int (hamid_js): the int itself
    if (tname === 'Integer' && e.name === 'valueOf' && e.args.length === 1) { const a = expr(e.args[0], ctx); if (a.t === 'int') return a; }
    if (e.name === 'frac' && e.args.length === 1 && (!tgt || tname === 'MathLib') && !findMethod('frac', 1)) { const h = hashCall(e.args[0], ctx); if (h) return { c: `c_dftfrac(${h})`, t: 'float' }; }
    if (tname && /^(Math|MathLib|FastMath|StrictMath)$/.test(tname) || (!tgt && !findMethod(e.name, e.args.length) && (MATHF[e.name] || (e.name === 'random' && !e.args.length) || ['sqr', 'iabs', 'min', 'max', 'round', 'fmod', 'atan2', 'sin', 'cos', 'toRadians', 'toDegrees', 'frac'].includes(e.name)))) {
      const as = args();
      const nm = e.name;
      if (nm === 'sqr') { const a = conv(as[0], 'float'); return { c: `((${a})*(${a}))`, t: 'float' }; }
      if (nm === 'min' || nm === 'max') {
        if (as.every(a => a.t === 'int')) return { c: `${nm}(${as[0].c}, ${as[1].c})`, t: 'int' };
        return { c: `f${nm}f(${conv(as[0], 'float')}, ${conv(as[1], 'float')})`, t: 'float' };
      }
      if (nm === 'abs') return as[0].t === 'int' ? { c: `abs(${as[0].c})`, t: 'int' } : { c: `fabsf(${conv(as[0], 'float')})`, t: 'float' };
      if (nm === 'random' && !as.length) return { c: 'RANDFLOAT()', t: 'float' };
      if (nm === 'iabs') return { c: `abs(${conv(as[0], 'int')})`, t: 'int' };
      if (nm === 'round') return { c: `j_round(${conv(as[0], 'float')})`, t: 'int' };
      if (nm === 'toRadians') return { c: `(${conv(as[0], 'float')} * (PI / 180.0))`, t: 'float' };
      if (nm === 'toDegrees') return { c: `(${conv(as[0], 'float')} * (180.0 / PI))`, t: 'float' };
      if (nm === 'floorDiv' || nm === 'floorMod') skip('math ' + nm);
      if (!MATHF[nm]) skip('math ' + nm);
      return { c: `${MATHF[nm]}(${as.map(a => conv(a, 'float')).join(', ')})`, t: 'float' };
    }
    if (tname === 'G') {
      if (e.name === 'fract' && e.args.length === 1) { const h = hashCall(e.args[0], ctx); if (h) return { c: `c_dffract(${h})`, t: 'float' }; }
      const as = args();
      const vt = as.find(a => isVec(a.t));
      const nm = e.name;
      if (nm === 'atan2' && as.length === 2) return { c: `c_gatan2(${conv(as[0], 'float')}, ${conv(as[1], 'float')})`, t: 'float' };
      if (nm === 'atan' && as.length === 2) return { c: `atanf(${conv(as[0], 'float')} / ${conv(as[1], 'float')})`, t: 'float' };
      if (nm === 'atan' && as.length === 1) return { c: `atanf(${conv(as[0], 'float')})`, t: 'float' };
      if (nm === 'smoothstep') return { c: `c_gsmooth(${as.map(a => isVec(a.t) ? a.c : conv(a, 'float')).join(', ')})`, t: vt ? vt.t : 'float' };
      if (nm === 'sqr' && !vt) { const a = conv(as[0], 'float'); return { c: `((${a})*(${a}))`, t: 'float' }; }
      if (nm === 'pow' && !vt) return { c: `powf(${conv(as[0], 'float')}, ${conv(as[1], 'float')})`, t: 'float' };
      if (nm === 'mod' && !vt) { const a = conv(as[0], 'float'), b = conv(as[1], 'float'); return { c: `((${a}) - (${b}) * floorf((${a}) / (${b})))`, t: 'float' }; }
      if (nm === 'abs' && !vt && as[0].t === 'int') return { c: `abs(${as[0].c})`, t: 'int' };
      if ((nm === 'min' || nm === 'max') && !vt && as.every(a => a.t === 'int')) return { c: `${nm}(${as[0].c}, ${as[1].c})`, t: 'int' };
      if (GSAME.has(nm)) {
        const ret = ['length', 'distance', 'dot'].includes(nm) ? 'float' : vt ? vt.t : 'float';
        return { c: `${nm}(${as.map(a => isVec(a.t) ? a.c : conv(a, 'float')).join(', ')})`, t: ret };
      }
      return gHelper(e, as, ctx);
    }
    if (tname === 'Integer' && e.name === 'signum') { const a = expr(e.args[0], ctx); return { c: `(${conv(a, 'int')} > 0 ? 1 : (${conv(a, 'int')} < 0 ? -1 : 0))`, t: 'int' }; }
    if (tname === 'Tools') {
      const as = args();
      if (e.name === 'FTOI') return { c: `j_ftoi(${conv(as[0], 'float')})`, t: 'int' };
      if (e.name === 'limitValue') { const t = as.every(a => a.t === 'int') ? 'int' : 'float'; return { c: `clamp(${as.map(a => conv(a, t)).join(', ')})`, t }; }
      skip('Tools.' + e.name);
    }
    // a local List<double[]>
    if (tgt && tgt.k === 'name' && (lookupLocal(ctx, tgt.name) || {}).t === 'list') {
      const L = lookupLocal(ctx, tgt.name), n = tgt.name;
      if (e.name === 'isEmpty') return { c: `(${n}_n == 0)`, t: 'bool' };
      if (e.name === 'size') return { c: `${n}_n`, t: 'int' };
      if (e.name === 'add' && e.args.length === 1 && e.args[0].k === 'newArrayInit') {
        const items = e.args[0].init.items;
        if (items.length !== L.k) skip('list element size');
        return { c: `{ ${items.map((it, q) => `${n}_${q}[${n}_n] = ${conv(expr(it, ctx), 'float')};`).join(' ')} ${n}_n++; }`, t: 'void', stmt: true };
      }
      skip('list method ' + e.name);
    }
    // vector / matrix methods
    if (tgt && !tname) {
      const r = expr(tgt, ctx);
      if (r.t === 'mrng') {
        usesMars.v = true;
        if (e.name === 'randomize' && e.args.length === 1) return { c: `j_mars_seed(&f_${r.c}_u, &f_${r.c}_v, ${conv(expr(e.args[0], ctx), 'int')})`, t: 'void' };
        if (e.name === 'random' && e.args.length === 0) return { c: `j_mars_rand(&f_${r.c}_u, &f_${r.c}_v)`, t: 'float' };
        skip('generator method ' + e.name);
      }
      if (r.t === 'pt') {
        if (e.name === 'assign' && e.args.length === 1) {
          const q = e.args[0];
          let src;
          if (q.k === 'name' && ctx.tr && point(q.name, ctx) !== null) { const pp = point(q.name, ctx); src = `make_float3(__${pp}x, __${pp}y, __${pp}z)`; }
          else { const qv = expr(q, ctx); if (qv.t !== 'pt') skip('assign from ' + qv.t); src = qv.c; }
          if (r.ptr) return { c: `(*${r.name} = ${src})`, t: 'void' };
          if (!r.local) skip('assign target');
          return { c: `(${r.c} = ${src})`, t: 'void' };
        }
        skip('point temporary method ' + e.name);
      }
      if (r.t === 'mat3') {
        const as = args();
        if (e.name === 'times' && as.length === 1 && as[0].t === 'vec3') return { c: `(${r.c} * ${as[0].c})`, t: 'vec3' };
        const op = { times: '*', add: '+', minus: '-', division: '/' }[e.name];
        if (op && as.length === 1 && isNum(as[0].t)) return { c: `(${r.c} ${op} ${conv(as[0], 'float')})`, t: 'mat3' };
        skip('mat3 method ' + e.name);
      }
      if (isVec(r.t) || r.t === 'mat2') {
        const as = args();
        const op = { plus: '+', add: '+', minus: '-', multiply: '*', division: '/' }[e.name];
        if (op && as.length === 1) {
          if (r.t === 'mat2') skip('matrix ' + e.name);
          const b = as[0];
          if (b.t === r.t) return { c: `(${r.c} ${op} ${b.c})`, t: r.t };
          if (isNum(b.t)) return { c: `(${r.c} ${op} ${conv(b, 'float')})`, t: r.t };
          skip(`${r.t}.${e.name}(${b.t})`);
        }
        if (e.name === 'times' && as.length === 1) {
          if (r.t === 'vec2' && as[0].t === 'mat2') return { c: `c_vm2(${r.c}, ${as[0].c})`, t: 'vec2' };
          if (r.t === 'vec3' && as[0].t === 'mat3') return { c: `(${r.c} * ${as[0].c})`, t: 'vec3' };
          if (r.t === 'mat2' && as[0].t === 'vec2') return { c: `c_m2v(${r.c}, ${as[0].c})`, t: 'vec2' };
          if (r.t === 'mat2' && isNum(as[0].t)) return { c: `(${r.c} * ${conv(as[0], 'float')})`, t: 'mat2' };
          skip('times ' + r.t + ' ' + as[0].t);
        }
        skip('vector method ' + e.name);
      }
      if (tgt.k === 'super') return helperCall(e, ctx, 1);
      if (tgt.k !== 'this') skip('call on ' + r.t);
    }
    if (tname && tname !== decl.name && !chain.some(c => c.name === tname)) skip('static ' + tname + '.' + e.name);
    return helperCall(e, ctx, 0);
  }
  // a js.glsl.G function GLSL doesn't have: G's own Java, as a helper (its unqualified calls are G's functions)
  function gHelper(e, as, ctx) {
    if (!GDECL) skip('G.' + e.name);
    const cands = GDECL.methods.filter(m => m.name === e.name && m.body && m.params.length === as.length);
    const fits = (m, exact) => m.params.every((p, k) => { const pt = jtype(p.type); return pt === as[k].t || (!exact && pt === 'float' && as[k].t === 'int'); });
    const md = cands.find(m => fits(m, true)) || cands.find(m => fits(m, false));
    if (!md) skip('G.' + e.name);
    const key = 'G:' + e.name + '#' + md.params.map(p => p.type.name + p.type.dims).join(',');
    if (!helpers.has(key)) {
      const rec = { md, level: -1, lib: true, fname: `h_G_${e.name}_${helpers.size}`, uses: new Set(), written: new Set(), arrays: new Set(), calls: new Set(), code: null, key };
      helpers.set(key, rec);
      emitHelper(rec, ctx);
    }
    const h = helpers.get(key);
    if (ctx.helper) ctx.helper.calls.add(key);
    return { c: `${h.fname}(${md.params.map((p, k) => conv(as[k], jtype(p.type))).join(', ')})`, t: jtype(md.ret) };
  }
  function helperCall(e, ctx, from) {
    if (ctx.inG && !e.target) return call({ ...e, target: { k: 'name', name: 'G' } }, ctx);
    if (e.name === 'dbl2int' && e.args.length === 1) {
      const f0 = findMethod('dbl2int', 1, from);
      const a0 = expr(e.args[0], ctx);
      if (f0 && a0.t === 'vec3' && /Math\.floor\(theColor\.\w \* 256\.0D?\)|floor/.test(JSON.stringify(f0.md.body))) return { c: `dbl2int(${a0.c})`, t: 'int3' };
    }
    const ctxArg = (k, md) => md && md.params[k] && md.params[k].type.name === 'FlameTransformationContext';
    const f1 = findMethod(e.name, e.args.length, from);
    const as = e.args.map((a, k) => ctxArg(k, f1 && f1.md) ? { c: '', t: 'ctx' } : expr(a, ctx));
    const f = findMethod(e.name, as.length, from, as.map(a => a.t));
    if (!f) skip('call ' + e.name);
    const key = e.name + '#' + f.level + '#' + f.md.params.map(p => p.type.name + p.type.dims).join(',');
    if (!helpers.has(key)) {
      const fname = `h_${e.name}_${helpers.size}`;
      const rec = { md: f.md, level: f.level, fname, uses: new Set(), written: new Set(), arrays: new Set(), calls: new Set(), code: null, key };
      helpers.set(key, rec);
      emitHelper(rec, ctx);
    }
    const h = helpers.get(key);
    if (ctx.helper) { ctx.helper.calls.add(key); for (const u of h.uses) ctx.helper.uses.add(u); for (const a of h.arrays) ctx.helper.arrays.add(a); }
    const h0 = helpers.get(key);
    const pargs = f.md.params.map((p, k) => {
      if (p.type.name === 'FlameTransformationContext') return null;
      const pt = vtype(f.md.name, p.name, jtype(p.type));
      if (pt.endsWith('[]')) skip('array argument');
      if ((pt === 'pt' || isVec(pt)) && h0.ptrParams.has(p.name)) {
        // a point the helper changes: &local, or a pointer parameter passed on
        if (as[k].ptr) return as[k].name;
        if (as[k].local && as[k].t === pt) return `&${as[k].local}`;
        if (as[k].field && as[k].t === pt && !ctx.helper) return `&f_${as[k].field}`;
        skip('point argument');
      }
      return conv(as[k], pt);
    }).filter(x => x !== null);
    const extra = [...h.uses].sort().map(u => u.startsWith('p:') ? (ctx.helper ? `p_${u.slice(2).replace(/[^A-Za-z0-9_]/g, '_')}` : `__${N}_${u.slice(2).replace(/[^A-Za-z0-9_]/g, '_')}`) : `f_${u.slice(2)}`);
    for (const u of h.uses) if (u.startsWith('f:')) fieldUse.add(u.slice(2));
    return { c: `${h.fname}(${[...pargs, ...extra].join(', ')})`, t: vtype(f.md.name, 'return', jtype(f.md.ret)) };
  }
  function emitHelper(rec, outer) {
    const md = rec.md;
    const scope = new Map();
    let hctx = null;
    const bodyJson = JSON.stringify(md.body);
    rec.ptrParams = new Set();
    for (const p of md.params) {
      if (p.type.name === 'FlameTransformationContext') { hctx = p.name; continue; }
      const pt = rec.lib ? jtype(p.type) : vtype(md.name, p.name, jtype(p.type));
      if (pt === 'pt' || (VALUE.has(p.type.name) && !p.type.dims) || (isVec(pt) && p.type.dims === 1)) {
        const nm = p.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const written = new RegExp(`"k":"(assign","op":"[^"]*","lhs|preinc","op":"[^"]*","e|postinc","op":"[^"]*","e)":\\{"k":"field","target":\\{"k":"name","name":"${nm}"`).test(bodyJson)
          || new RegExp(`"k":"call","target":\\{"k":"name","name":"${nm}"[^}]*\\},"name":"assign"`).test(bodyJson)
          || new RegExp(`"args":\\[[^\\]]*\\{"k":"name","name":"${nm}"`).test(bodyJson)
          || new RegExp(`"k":"(assign","op":"[^"]*","lhs|preinc","op":"[^"]*","e|postinc","op":"[^"]*","e)":\\{"k":"index","e":\\{"k":"name","name":"${nm}"`).test(bodyJson);
        if (written) { rec.ptrParams.add(p.name); scope.set(p.name, { t: pt, ptr: true }); continue; }
      }
      scope.set(p.name, pt);
    }
    // a context passed in: its random() is the GPU's RANDFLOAT()
    const tr = hctx ? { ctx: hctx, xform: '\u0000', aff: '\u0000', var: '\u0000', amount: '\u0000' } : null;
    const ctx = { scopes: [scope], helper: rec, z: outer.z, tr, topArrays: outer.topArrays, ret: rec.lib ? jtype(md.ret) : vtype(md.name, 'return', jtype(md.ret)), level: rec.level, inG: !!rec.lib, methodBody: md.body, methodName: rec.lib ? '' : md.name };
    if (md.mods.has('static') && false) skip('static');
    const body = block(md.body, ctx);
    if (/__(p?x|p?y|p?z|pal|doHide)\b/.test(body)) skip('helper uses the point');
    rec.body = body;
  }
  function newObj(e, ctx) {
    const as = e.args.map(a => expr(a, ctx));
    const t = e.type === 'XYZPoint' ? 'pt' : e.type === 'DoublePoint2D' ? 'vec2' : e.type;
    if (e.type === 'DoublePoint2D') { if (as.length) skip('DoublePoint2D args'); return { c: 'make_float2(0.0, 0.0)', t: 'vec2' }; }
    if (VALUE.has(e.type)) {
      const V = VALUE.get(e.type), n = V.fields.length;
      if (!as.length) return { c: `make_float${n}(${Array(n).fill('0.0').join(', ')})`, t: V.t };
      const k = V.ctors.find(m => m.length === as.length);
      if (!k) skip('value class constructor');
      return { c: `make_float${n}(${k.map(i => conv(as[i], 'float')).join(', ')})`, t: V.t };
    }
    if (t === 'pt') { if (as.length) skip('XYZPoint ctor args'); return { c: 'make_float3(0.0, 0.0, 0.0)', t: 'pt' }; }
    if (isVec(t)) {
      const n = VN[t];
      if (as.length === 1 && isNum(as[0].t)) return { c: `make_float${n}(${Array(n).fill(conv(as[0], 'float')).join(', ')})`, t };
      if (as.length === 1 && as[0].t === t) return { c: as[0].c, t };
      const parts = [];
      for (const a of as) { if (isNum(a.t)) parts.push(conv(a, 'float')); else if (isVec(a.t)) for (const c of 'xyzw'.slice(0, VN[a.t])) parts.push(`(${a.c}).${c}`); else skip('vec arg ' + a.t); }
      if (parts.length !== n) skip('vec arity');
      return { c: `make_float${n}(${parts.join(', ')})`, t };
    }
    if (t === 'mat3') {
      if (as.length === 9) return { c: `make_mat3(${as.map(a => conv(a, 'float')).join(', ')})`, t: 'mat3' };
      if (as.length === 3 && as.every(a => a.t === 'vec3')) return { c: `make_mat3(${as.map(a => a.c).join(', ')})`, t: 'mat3' };
      if (as.length === 1 && isNum(as[0].t)) { const v = conv(as[0], 'float'); return { c: `make_mat3(${v}, 0.0, 0.0, 0.0, ${v}, 0.0, 0.0, 0.0, ${v})`, t: 'mat3' }; }
      skip('mat3 ctor');
    }
    if (t === 'mat2') {
      if (as.length === 4) return { c: `make_float4(${as.map(a => conv(a, 'float')).join(', ')})`, t: 'mat2' };
      if (as.length === 2 && as.every(a => a.t === 'vec2')) return { c: `make_float4((${as[0].c}).x, (${as[0].c}).y, (${as[1].c}).x, (${as[1].c}).y)`, t: 'mat2' };
      if (as.length === 1 && isNum(as[0].t)) { const v = conv(as[0], 'float'); return { c: `make_float4(${v}, 0.0, 0.0, ${v})`, t: 'mat2' }; }
      if (as.length === 1 && as[0].t === 'vec4') return { c: as[0].c, t: 'mat2' };   // mat2(vec4): a00 a10 a01 a11 = x y z w
      skip('mat2 ctor');
    }
    skip('new ' + t);
  }
  function expr(e, ctx) {
    switch (e.k) {
      case 'lit':
        if (e.num !== undefined) return fnum(e.num);
        if (e.bool !== undefined) return { c: String(e.bool), t: 'bool' };
        skip('literal');
      case 'paren': { const r = expr(e.e, ctx); return { ...r, c: `(${r.c})` }; }
      case 'name': return nameRef(e, ctx);
      case 'field': {
        if (e.target.k === 'this') { if (fields.has(e.name)) return fieldExpr(e.name, ctx); skip('this.' + e.name); }
        if (e.target.k === 'name' && ctx.tr) {
          const pt = point(e.target.name, ctx);
          if (pt !== null) {
            if (['x', 'y', 'z'].includes(e.name)) return { c: `__${pt}${e.name}`, t: 'float', pt: true };
            if (e.name === 'color') return { c: '__pal', t: 'float' };
            if (e.name === 'doHide') return { c: '__doHide', t: 'bool' };
            if (e.name === 'rgbColor') return { c: '__useRgb', t: 'bool' };
            skip('point field ' + e.name);
          }
        }
        if (e.target.k === 'name' && /^(Math|MathLib|FastMath)$/.test(e.target.name)) { if (MATHC[e.name]) return { c: MATHC[e.name], t: 'float' }; skip('math const ' + e.name); }
        if (e.target.k === 'name' && (e.target.name === decl.name || chain.some(c => c.name === e.target.name)) && fields.has(e.name)) return fieldExpr(e.name, ctx);
        const r = expr(e.target, ctx);
        if (r.t === 'pt') { if (!/^[xyz]$/.test(e.name)) skip('point temporary field ' + e.name); return { c: r.ptr ? `${r.name}->${e.name}` : `${r.c}.${e.name}`, t: 'float' }; }
        if (isVec(r.t) && !/^[xyzw]$/.test(e.name) && VCOMP.has(e.name) && 'xyzw'.indexOf(VCOMP.get(e.name)) < VN[r.t]) return { c: r.ptr ? `${r.name}->${VCOMP.get(e.name)}` : `${r.c}.${VCOMP.get(e.name)}`, t: 'float', lv: r.lv };
        if (isVec(r.t) && /^[xyzw]$/.test(e.name) && 'xyzw'.indexOf(e.name) < VN[r.t]) return { c: r.ptr ? `${r.name}->${e.name}` : `${r.c}.${e.name}`, t: 'float', lv: r.lv };
        // js.glsl's r g b (a) are fields of their own, which every constructor sets to x y z (w) (copyColor): the same
        // values as long as nothing changes a component or r g b in place
        if ((r.t === 'vec3' && /^[rgb]$/.test(e.name)) || (r.t === 'vec4' && /^[rgba]$/.test(e.name))) { if (rgbWritten) skip('vector r g b written'); track.rgbRead = true; return { c: `${r.c}.${'xyzw'['rgba'.indexOf(e.name)]}`, t: 'float' }; }
        if (r.t === 'int3' && false) skip('');
        if (r.t === 'mat3' && /^a[012][012]$/.test(e.name)) return { c: `${r.c}[${e.name[2]}][${e.name[1]}]`, t: 'float' };
        if (r.t === 'mat2' && /^a[01][01]$/.test(e.name)) return { c: `${r.c}.${{ a00: 'x', a10: 'y', a01: 'z', a11: 'w' }[e.name]}`, t: 'float' };
        if (r.t.endsWith('[]') && e.name === 'length') { if (r.n === undefined) skip('array length'); return { c: String(r.n), t: 'int', lit: r.n }; }
        skip('field ' + e.name + ' of ' + r.t);
      }
      case 'call': return call(e, ctx);
      case 'new': return newObj(e, ctx);
      case 'index': {
        const a = expr(e.e, ctx), i = expr(e.idx, ctx);
        if (a.t === 'int3') { if (i.lit === undefined || i.lit < 0 || i.lit > 2) skip('int3 index'); return { c: `${a.c}.${'xyz'[i.lit]}`, t: 'int' }; }
        if (isVec(a.t)) { if (i.lit === undefined || i.lit < 0 || i.lit >= VN[a.t]) skip('vector index'); return { c: a.ptr ? `${a.name}->${'xyzw'[i.lit]}` : `${a.c}.${'xyzw'[i.lit]}`, t: 'float' }; }
        if (!a.t.endsWith('[]')) skip('index');
        return { c: `${a.c}[${conv(i, 'int')}]`, t: a.t.slice(0, -2) };
      }
      case 'cast': {
        const r = expr(e.e, ctx), to = jtype(e.type);
        if (to === 'int' && r.t === 'float') return { c: `((int)(${r.c}))`, t: 'int' };
        if (to === 'float' && r.t === 'int') return { c: `((float)(${r.c}))`, t: 'float' };
        if (to === r.t) return r;
        skip('cast ' + r.t + ' ' + to);
      }
      case 'unary': {
        const r = expr(e.e, ctx);
        if (e.op === '!') return { c: `(!${r.c})`, t: 'bool' };
        if (e.op === '~') { if (r.t !== 'int') skip('~'); return { c: `(~${r.c})`, t: 'int' }; }
        if (r.lit !== undefined && e.op === '-') return { c: r.t === 'float' ? fnum(String(-r.lit) + (String(-r.lit).match(/[.eE]/) ? '' : '.0')).c : String(-r.lit), t: r.t, lit: -r.lit };
        return { c: `(${e.op}${r.c})`, t: r.t };
      }
      case 'bin': {
        if (e.op === '-' ) { // x - floor(x) / x - (int) x with x = sin(E) * m: a hash, in double-float
          const sameAs = (a, b) => JSON.stringify(strip(a)) === JSON.stringify(strip(b));
          const r0 = e.r.k === 'call' && /^floor$/.test(e.r.name) && e.r.args.length === 1 ? e.r.args[0] : e.r.k === 'cast' && jtype(e.r.type) === 'int' ? e.r.e : null;
          if (r0 && sameAs(r0, e.l)) { const h = hashCall(e.l, ctx); if (h) return { c: e.r.k === 'cast' ? `c_dftfrac(${h})` : `c_dffract(${h})`, t: 'float' }; }
        }
        const a = expr(e.l, ctx), b = expr(e.r, ctx);
        const op = e.op;
        if (op === '&&' || op === '||') return { c: `(${a.c} ${op} ${b.c})`, t: 'bool' };
        if (['==', '!=', '<', '>', '<=', '>='].includes(op)) {
          if (a.t === 'bool' || b.t === 'bool') return { c: `(${a.c} ${op} ${b.c})`, t: 'bool' };
          const t = a.t === 'int' && b.t === 'int' ? 'int' : 'float';
          if ((op === '==' || op === '!=') && isVec(a.t) && a.t === b.t) { const cs = 'xyzw'.slice(0, VN[a.t]).split('').map(k => `(${a.c}).${k} == (${b.c}).${k}`).join(' && '); return { c: op === '==' ? `(${cs})` : `(!(${cs}))`, t: 'bool' }; }
          if (!isNum(a.t) || !isNum(b.t)) skip('compare ' + a.t);
          return { c: `(${conv(a, t)} ${op} ${conv(b, t)})`, t: 'bool' };
        }
        if (['&', '|', '^'].includes(op) && a.t === 'bool' && b.t === 'bool') return { c: `(${a.c} ${op === '^' ? '!=' : op + op} ${b.c})`, t: 'bool' };
        if (['&', '|', '^', '<<', '>>'].includes(op)) { if (a.t !== 'int' || b.t !== 'int') skip('bitwise'); return { c: `(${a.c} ${op} ${b.c})`, t: 'int' }; }
        if (op === '>>>') skip('>>>');
        if (isVec(a.t) || isVec(b.t)) skip('vector operator');
        if (!isNum(a.t) || !isNum(b.t)) skip('operator ' + op + ' ' + a.t);
        if (a.t === 'int' && b.t === 'int') {
          if (op === '/') return { c: `j_idiv(${a.c}, ${b.c})`, t: 'int' };
          if (op === '%') return { c: `j_imod(${a.c}, ${b.c})`, t: 'int' };
          return { c: `(${a.c} ${op} ${b.c})`, t: 'int' };
        }
        if (op === '%') return { c: `fmodf(${conv(a, 'float')}, ${conv(b, 'float')})`, t: 'float' };
        return { c: `(${conv(a, 'float')} ${op} ${conv(b, 'float')})`, t: 'float' };
      }
      case 'cond': {
        const c = expr(e.c, ctx), a = expr(e.a, ctx), b = expr(e.b, ctx);
        const t = a.t === b.t ? a.t : isNum(a.t) && isNum(b.t) ? 'float' : skip('ternary types');
        return { c: `(${c.c} ? ${conv(a, t)} : ${conv(b, t)})`, t };
      }
      case 'assign': return assign(e, ctx);
      case 'preinc': case 'postinc': {
        const l = expr(e.e, ctx);
        checkWrite(l, ctx);
        return { c: e.k === 'preinc' ? `(${e.op}${l.c})` : `(${l.c}${e.op})`, t: l.t };
      }
      default: skip('expression ' + e.k);
    }
  }
  const strip = (x) => JSON.parse(JSON.stringify(x, (k, v) => k === 'line' ? undefined : v));
  function checkWrite(l, ctx) {
    if (l.field) { if (ctx.helper) skip('helper writes field ' + l.field); ctx.written && ctx.written.add(l.field); }
    if ((/^__[A-Za-z0-9_]+_/.test(l.c) || /^\(\(int\)__[A-Za-z0-9_]+\)$/.test(l.c) || /^\(__[A-Za-z0-9_]+ != 0\.0\)$/.test(l.c)) && !/^__p?[xyz]$/.test(l.c)) {
      const pf = [...paramField].find(([f, pn]) => new RegExp(`__${N}_${pn.replace(/[^A-Za-z0-9_]/g, '_')}\\b`).test(l.c));
      if (pf && !ctx.helper && !paramWritten.has(pf[0])) { paramWritten.add(pf[0]); throw new Retry(); }
      skip('writes a parameter');
    }
  }
  function assign(e, ctx) {
    if (e.lhs.k === 'name' && ctx.inits) ctx.inits.delete(e.lhs.name);
    const l = e.lhs.k === 'field' && e.lhs.target.k === 'name' && ctx.tr && point(e.lhs.target.name, ctx) !== null && /^(red|green|blue)Color$/.test(e.lhs.name)
      ? { c: `__color${e.lhs.name[0].toUpperCase()}`, t: 'rgb' } : expr(e.lhs, ctx);
    checkWrite(l, ctx);
    if (e.lhs.k === 'field' && /^[xyzw]$/.test(e.lhs.name)) { const tt = (() => { try { return expr(e.lhs.target, ctx).t; } catch (x) { return ''; } })(); if (tt === 'vec3' || tt === 'vec4') track.compWrite = true; }
    const r = expr(e.rhs, ctx);
    if (l.t === 'rgb') { if (e.op !== '=') skip('rgb op'); return { c: `(${l.c} = ((float)(${conv(r, 'float')}) + 0.5) / 256.0)`, t: 'float' }; }
    if (e.op === '=') return { c: `(${l.c} = ${conv(r, l.t)})`, t: l.t };
    const op = e.op.slice(0, -1);
    if (isVec(l.t)) { if (r.t === l.t || isNum(r.t)) return { c: `(${l.c} ${e.op} ${r.t === l.t ? r.c : conv(r, 'float')})`, t: l.t }; skip('vector compound'); }
    if (l.t === 'int') {
      if (r.t === 'int') {
        if (op === '/') return { c: `(${l.c} = j_idiv(${l.c}, ${r.c}))`, t: 'int' };
        if (op === '%') return { c: `(${l.c} = j_imod(${l.c}, ${r.c}))`, t: 'int' };
        return { c: `(${l.c} ${e.op} ${r.c})`, t: 'int' };
      }
      return { c: `(${l.c} = (int)((float)(${l.c}) ${op} ${conv(r, 'float')}))`, t: 'int' };
    }
    if (op === '%') return { c: `(${l.c} = fmodf(${l.c}, ${conv(r, 'float')}))`, t: 'float' };
    return { c: `(${l.c} ${e.op} ${conv(r, l.t)})`, t: l.t };
  }

  // ---------------------------------------------------------------- statements
  function block(b, ctx) { ctx.scopes.push(new Map()); const s = b.stmts.map(st => stmt(st, ctx)).join('\n'); ctx.scopes.pop(); return s; }
  function stmt(st, ctx) {
    switch (st.k) {
      case 'block': return `{\n${block(st, ctx)}\n}`;
      case 'empty': return ';';
      case 'expr': { const r = expr(st.e, ctx); return r.stmt ? r.c : r.c ? r.c + ';' : ';'; }
      case 'local': {
        const out = [];
        for (const d of st.decls) {
          let t = vtype(ctx.methodName, d.name, jtype(d.type));
          if (isVec(t) && t !== jtype(d.type)) {
            // a small double[] as a vector
            const n = VN[t];
            let init;
            const it0 = d.init && (d.init.k === 'arrayInit' ? d.init.items : d.init.k === 'newArrayInit' ? d.init.init.items : null);
            if (it0) init = `make_float${n}(${it0.map(q => conv(expr(q, ctx), 'float')).join(', ')})`;
            else if (!d.init || d.init.k === 'newArray') init = `make_float${n}(${Array(n).fill('0.0').join(', ')})`;
            else { const r = expr(d.init, ctx); if (r.t !== t) skip('vector array init'); init = r.c; }
            ctx.scopes[ctx.scopes.length - 1].set(d.name, t);
            out.push(`${ctype(t)} ${d.name} = ${init};`);
            continue;
          }
          if (t === 'list') {
            // List<double[]> with every add(new double[]{...}) outside loops: one array per slot, capacity = the adds
            const adds = [];
            const walk = (x, inLoop) => {
              if (!x || typeof x !== 'object') return;
              if (Array.isArray(x)) { for (const y of x) walk(y, inLoop); return; }
              const loop = inLoop || ['for', 'while', 'do', 'foreach'].includes(x.k);
              if (x.k === 'call' && x.name === 'add' && x.target && x.target.k === 'name' && x.target.name === d.name) { if (loop) skip('list add in a loop'); adds.push(x); }
              for (const v of Object.values(x)) walk(v, loop);
            };
            walk(ctx.methodBody, false);
            if (!adds.length || !d.init || d.init.k !== 'new') skip('list');
            const a0 = adds[0].args[0];
            if (!a0 || a0.k !== 'newArrayInit' || a0.type.name !== 'double') skip('list element');
            const k = a0.init.items.length;
            if (!k) skip('list element');
            ctx.scopes[ctx.scopes.length - 1].set(d.name, { t: 'list', k, cap: adds.length });
            for (let q = 0; q < k; q++) out.push(`float ${d.name}_${q}[${adds.length}];`);
            out.push(`int ${d.name}_n = 0;`);
            continue;
          }
          if (t === 'float[]' && d.init && d.init.k === 'call' && d.init.name === 'get' && d.init.target && d.init.target.k === 'name') {
            const L = lookupLocal(ctx, d.init.target.name);
            if (L && L.t === 'list') {
              const i = conv(expr(d.init.args[0], ctx), 'int');
              ctx.scopes[ctx.scopes.length - 1].set(d.name, { t: 'float[]', n: L.k });
              out.push(`float ${d.name}[${L.k}];`, `int ${d.name}_i = ${i};`);
              for (let q = 0; q < L.k; q++) out.push(`${d.name}[${q}] = ${d.init.target.name}_${q}[${d.name}_i];`);
              continue;
            }
          }
          // an int[] that receives dbl2int(...): the 0..255 colour as an int3
          if (t === 'int[]' && dbl2intVars.has(d.name)) {
            ctx.scopes[ctx.scopes.length - 1].set(d.name, 'int3');
            const init = d.init && d.init.k === 'call' && d.init.name === 'dbl2int' ? expr(d.init, ctx).c : 'make_int3(0, 0, 0)';
            out.push(`int3 ${d.name} = ${init};`);
            continue;
          }
          if (t.endsWith('[]')) {
            const et = t.slice(0, -2);
            if (!CT[et]) skip('array type ' + et);
            if (d.init && d.init.k === 'newArray' && d.init.sizes.length === 1) {
              const n = expr(d.init.sizes[0], { ...ctx });
              if (n.lit === undefined) skip('array size');
              ctx.scopes[ctx.scopes.length - 1].set(d.name, { t, n: n.lit });
              out.push(`${ctype(et)} ${d.name}[${n.lit}];`);
              out.push(`for (int ${d.name}_i = 0; ${d.name}_i < ${n.lit}; ${d.name}_i++) ${d.name}[${d.name}_i] = ${et === 'int' ? '0' : et === 'bool' ? 'false' : et === 'float' ? '0.0' : `make_${ctype(et)}(${Array(VN[et] || 1).fill('0.0').join(', ')})`};`);
              continue;
            }
            if (d.init && (d.init.k === 'arrayInit' || d.init.k === 'newArrayInit')) {
              const items = (d.init.k === 'arrayInit' ? d.init : d.init.init).items;
              ctx.scopes[ctx.scopes.length - 1].set(d.name, { t, n: items.length });
              out.push(`${ctype(et)} ${d.name}[${items.length}];`);
              items.forEach((it, k) => out.push(`${d.name}[${k}] = ${conv(expr(it, ctx), et)};`));
              continue;
            }
            skip('array local');
          }
          if (t === 'pal') { ctx.scopes[ctx.scopes.length - 1].set(d.name, 'pal'); continue; }
          if (!CT[t] || t === 'void') skip('local type ' + t);
          let init = d.init ? conv(expr(d.init, ctx), t) : null;
          ctx.scopes[ctx.scopes.length - 1].set(d.name, t);
          if (!ctx.inits) ctx.inits = new Map();
          if (d.init && t === 'float') ctx.inits.set(d.name, d.init); else ctx.inits.delete(d.name);
          out.push(`${ctype(t)} ${d.name}${init !== null ? ' = ' + init : t === 'float' ? ' = 0.0' : t === 'int' ? ' = 0' : t === 'bool' ? ' = false' : ` = make_${ctype(t)}(${Array(t === 'mat2' ? 4 : VN[t]).fill('0.0').join(', ')})`};`);
        }
        return out.join('\n');
      }
      case 'if': {
        const c = expr(st.cond, ctx);
        if (c.t !== 'bool') skip('if condition');
        return `if (${c.c}) ${wrap(st.then, ctx)}${st.els ? ' else ' + wrap(st.els, ctx) : ''}`;
      }
      case 'while': { const c = expr(st.cond, ctx); ctx.loops++; const b = wrap(st.body, ctx); ctx.loops--; return `while (${c.c}) ${b}`; }
      case 'do': { ctx.loops++; const b = wrap(st.body, ctx); ctx.loops--; const c = expr(st.cond, ctx); return `do ${b} while (${c.c});`; }
      case 'for': {
        ctx.scopes.push(new Map());
        let init = '';
        if (st.init) init = st.init.k === 'local' ? stmt(st.init, ctx).replace(/;$/, '') : st.init.exprs.map(x => expr(x, ctx).c).join(', ');
        if (init.includes('\n') || init.includes(';')) skip('for init');
        const c = st.cond ? expr(st.cond, ctx).c : 'true';
        const upd = st.upd.map(x => expr(x, ctx).c).join(', ');
        ctx.loops++;
        const b = wrap(st.body, ctx);
        ctx.loops--;
        ctx.scopes.pop();
        return `for (${init}; ${c}; ${upd}) ${b}`;
      }
      case 'break': if (st.label) skip('labelled break'); return 'break;';
      case 'continue': if (st.label) skip('labelled continue'); return 'continue;';
      case 'return': {
        if (ctx.helper) {
          if (!st.e) return 'return;';
          const items = isVec(ctx.ret) && st.e && (st.e.k === 'newArrayInit' ? st.e.init.items : st.e.k === 'arrayInit' ? st.e.items : null);
          if (items) { if (items.length !== VN[ctx.ret]) skip('vector return size'); return `return make_float${VN[ctx.ret]}(${items.map(q => conv(expr(q, ctx), 'float')).join(', ')});`; }
          return `return ${conv(expr(st.e, ctx), ctx.ret)};`;
        }
        if (st.e) skip('transform returns a value');
        if (ctx.loops) skip('return inside a loop');
        ctx.earlyReturn = true;
        return '__ret_brk;';
      }
      case 'switch': {
        const sel = expr(st.sel, ctx);
        if (sel.t !== 'int') skip('switch type');
        // the cases with their bodies; a body that doesn't end in break / return / continue falls through into the
        // next one: its code is followed by the next bodies, up to the first that ends (or the switch's end)
        const cases = [];
        let pendingLabels = [];
        st.cases.forEach((cs, ci) => {
          pendingLabels.push(...cs.labels);
          if (!cs.body.length && ci < st.cases.length - 1) return;
          let body = cs.body.slice();
          if (body.length === 1 && body[0].k === 'block') body = body[0].stmts.slice();
          const last = body[body.length - 1];
          let falls = false;
          if (last && last.k === 'break') body.pop();
          else if (!last || (last.k !== 'return' && last.k !== 'continue')) falls = ci < st.cases.length - 1;
          const ownBreak = (x) => !x || typeof x !== 'object' ? false : Array.isArray(x) ? x.some(ownBreak) : x.k === 'break' ? true : ['for', 'while', 'do', 'switch', 'foreach'].includes(x.k) ? false : Object.values(x).some(ownBreak);
          if (body.some(ownBreak)) skip('break inside a switch case');
          cases.push({ labels: pendingLabels, body, falls });
          pendingLabels = [];
        });
        const parts = [];
        let def = null;
        cases.forEach((c, i) => {
          let stmts = c.body.slice();
          for (let j = i; cases[j].falls && j + 1 < cases.length; j++) stmts = stmts.concat(cases[j + 1].body);
          const conds = c.labels.filter(l => l !== null).map(l => `(${sel.c} == ${conv(expr(l, ctx), 'int')})`);
          ctx.scopes.push(new Map());
          const code = stmts.map(q => stmt(q, ctx)).join('\n');
          ctx.scopes.pop();
          if (c.labels.includes(null)) def = code;
          else if (conds.length) parts.push({ cond: conds.join(' || '), code });
        });
        let s = parts.map((p, i) => `${i ? 'else ' : ''}if (${p.cond}) {\n${p.code}\n}`).join(' ');
        if (def !== null) s += parts.length ? ` else {\n${def}\n}` : `{\n${def}\n}`;
        return s;
      }
      case 'throw': return ';';
      default: skip('statement ' + st.k);
    }
  }
  const wrap = (s, ctx) => s.k === 'block' ? `{\n${block(s, ctx)}\n}` : `{\n${stmt(s, ctx)}\n}`;

  // ---------------------------------------------------------------- the snippet
  const allJson = JSON.stringify(chain.map(c => c.methods.map(m => m.body)));
  const dbl2intVars = new Set();
  { const re = /"k":"assign","op":"=","lhs":\{"k":"name","name":"(\w+)"[^}]*\},"rhs":\{"k":"call","target":null,"name":"dbl2int"/g; let m; while ((m = re.exec(allJson))) dbl2intVars.add(m[1]);
    const re2 = /"decls":\[\{"name":"(\w+)","type":\{"name":"int"[^}]*"dims":1\},"init":\{"k":"call","target":null,"name":"dbl2int"/g; while ((m = re2.exec(allJson))) dbl2intVars.add(m[1]); }
  const rgbWritten = /"name":"copyColor"|"k":"assign","op":"[^"]*","lhs":\{"k":"field","target":[^}]*\},"name":"[rgba]"/.test(allJson);
  // r g b reads and in-place vec3 / vec4 component writes, found while emitting: together they may diverge
  const track = { rgbRead: false, compWrite: false };
  const usesMars = { v: false };
  const usesTurtle = { v: false }, usesFindKey = { v: false };
  // small double[]s (2..4 numbers, always indexed with a constant) as vectors: locals, parameters and return values
  // of helper methods (cactusGlobe's {x, y, z, flag}, cell3D's rotatePoint3D(double[] p, ...)), so they can be
  // returned and passed (and changed) like the value classes. VARR: "method:name" / "method:return" -> 'vecN'
  const VARR = new Map();
  {
    const allM = [];
    for (let i = 0; i < chain.length; i++) for (const md of chain[i].methods) if (md.body) allM.push(md);
    const isDA = (t) => t && (t.name === 'double' || t.name === 'float') && t.dims === 1;
    const lit = (x) => x && x.k === 'lit' && x.num !== undefined;
    const arrN = (x) => !x ? 0 : x.k === 'arrayInit' ? x.items.length : x.k === 'newArrayInit' ? x.init.items.length : (x.k === 'newArray' && x.sizes.length === 1 && lit(x.sizes[0])) ? +x.sizes[0].num : 0;
    // every use of name X in a body: as a[const], X.length, a call argument, a return value or an initialiser; else no
    const usesOk = (body, X) => {
      let ok = true;
      const walk = (x, parent, key) => {
        if (!ok || !x || typeof x !== 'object') return;
        if (Array.isArray(x)) { for (const y of x) walk(y, parent, key); return; }
        if (x.k === 'name' && x.name === X) {
          const fine = (parent && parent.k === 'index' && key === 'e' && lit(parent.idx)) || (parent && parent.k === 'field' && parent.name === 'length')
            || (parent && parent.k === 'call' && key === 'args') || (parent && parent.k === 'return') || key === 'init' || (parent && parent.k === 'assign' && key === 'rhs');
          if (!fine) ok = false;
          return;
        }
        for (const [k, v] of Object.entries(x)) if (k !== 'line') walk(v, x, k);
      };
      walk(body, null, null);
      return ok;
    };
    for (let it = 0; it < 4; it++) for (const md of allM) {
      const mn = md.name;
      // locals
      const walkL = (x) => {
        if (!x || typeof x !== 'object') return;
        if (Array.isArray(x)) { x.forEach(walkL); return; }
        if (x.k === 'local') for (const d of x.decls) if (isDA(d.type)) {
          let n = arrN(d.init);
          if (!n && d.init && d.init.k === 'call' && !d.init.target && VARR.has(d.init.name + ':return')) n = +VARR.get(d.init.name + ':return').slice(3);
          if (n >= 2 && n <= 4 && usesOk(md.body, d.name)) VARR.set(mn + ':' + d.name, 'vec' + n);
        }
        for (const [k, v] of Object.entries(x)) if (k !== 'line') walkL(v);
      };
      walkL(md.body);
      // return values
      if (isDA(md.ret)) {
        const rs = []; const walkR = (x) => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) { x.forEach(walkR); return; } if (x.k === 'return') rs.push(x.e); for (const [k, v] of Object.entries(x)) if (k !== 'line') walkR(v); };
        walkR(md.body);
        const ns = rs.map(e => arrN(e) || (e && e.k === 'name' && VARR.has(mn + ':' + e.name) ? +VARR.get(mn + ':' + e.name).slice(3) : 0));
        if (ns.length && ns.every(n => n === ns[0] && n >= 2 && n <= 4)) VARR.set(mn + ':return', 'vec' + ns[0]);
      }
      // parameters, from the call sites (vector arguments of one size)
      md.params.forEach((p, k) => {
        if (!isDA(p.type) || VARR.has(mn + ':' + p.name)) return;
        const sizes = new Set();
        for (const m2 of allM) { const w = (x) => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) { x.forEach(w); return; } if (x.k === 'call' && !x.target && x.name === mn && x.args.length === md.params.length) { const a = x.args[k]; sizes.add(a && a.k === 'name' && VARR.has(m2.name + ':' + a.name) ? VARR.get(m2.name + ':' + a.name) : 'no'); } for (const [kk, v] of Object.entries(x)) if (kk !== 'line') w(v); }; w(m2.body); }
        if (sizes.size === 1 && !sizes.has('no') && usesOk(md.body, p.name)) VARR.set(mn + ':' + p.name, [...sizes][0]);
      });
    }
  }
  const vtype = (mn, name, t) => VARR.get(mn + ':' + name) || t;
  let trF = findMethod('transform', 5);
  if (!trF) skip('no transform');
  // a transform that only hands its five arguments to another method (juliascopePlus: transformFunction): that one
  {
    const b = trF.md.body.stmts, ps = trF.md.params.map(p => p.name);
    const c = b.length === 1 && b[0].k === 'expr' && b[0].e.k === 'call' && !b[0].e.target ? b[0].e : null;
    if (c && c.args.length === 5 && c.args.every((a, i) => a.k === 'name' && a.name === ps[i])) { const t2 = findMethod(c.name, 5); if (t2) trF = t2; }
  }
  const tp = trF.md.params.map(p => p.name);
  const tr = { ctx: tp[0], xform: tp[1], aff: tp[2], var: tp[3], amount: tp[4] };
  const initF = findMethod('init', 4);
  const stateVals = { v: [] };
  const make = (z) => {
    helpers.clear(); fieldUse.clear(); constArrays.clear(); usesMars.v = false; usesFindKey.v = false; usesSeeded.v = false;
    const topArrays = new Set();
    const ctx = { scopes: [new Map()], helper: null, z, tr, topArrays, loops: 0, written: new Set(), methodBody: trF.md.body, methodName: trF.md.name };
    let body = block(trF.md.body, ctx);
    if (ctx.earlyReturn) body = `do {\n${body.replace(/__ret_brk;/g, 'break;')}\n} while (false);`;
    // init(): runs before every transform (it only derives values from the parameters)
    let initCode = '';
    if (initF) {
      const ictx = { scopes: [new Map()], helper: null, z, tr: { ctx: initF.md.params[0].name, xform: initF.md.params[2].name, aff: '\u0000', var: '\u0000', amount: initF.md.params[3].name }, topArrays, loops: 0, written: new Set() };
      // super.init(...) / init chains: the base class bodies first
      const inits = [];
      for (let lv = initF.level; lv < chain.length; lv++) { const f = (levels[lv].get('init') || []).find(m => m.params.length === 4); if (f) inits.push(f); }
      for (const f of inits.reverse()) {
        const drawsSeeded = (st) => st.k === 'expr' && st.e.k === 'assign' && (() => { const l = st.e.lhs; const n = l.k === 'name' ? l.name : (l.k === 'field' && l.target && l.target.k === 'this') ? l.name : null; return n && (randFields.has(n) || seeded.has(n)); })();
        // statements that only reach the renderer (hamid_js: Flame flame = pContext.getFlameRenderer().getFlame();
        // flame.setAntialiasAmount(0.0), which the GPU renderer does itself for such a flame) are left out
        const rendererLocals = new Set();
        const touchesRenderer = (st) => {
          const js = JSON.stringify(st);
          if (/getFlameRenderer/.test(js)) { for (const m of js.matchAll(/"name":"(\w+)"/g)) rendererLocals.add(m[1]); return true; }
          return st.k === 'expr' && st.e.k === 'call' && st.e.target && st.e.target.k === 'name' && rendererLocals.has(st.e.target.name);
        };
        const sbody = { ...f.body, stmts: f.body.stmts.filter(s => !(s.k === 'expr' && s.e.k === 'call' && s.e.target && s.e.target.k === 'super') && !drawsSeeded(s) && !touchesRenderer(s)) };
        initCode += block(sbody, ictx) + '\n';
      }
      if (/RANDFLOAT/.test(initCode)) skip('random in init');
    }
    // fields kept between iterations: written in transform and read before being written there are state; the
    // locals start from the initialiser / init() every iteration
    const decls = [];
    // the fields' initialisers can read other fields (K3 = sqrt(2) * .5 - K2): collect them all, then declare them in
    // the class's order, as Java runs field initialisers
    for (let seen = -1; seen !== fieldUse.size;) {
      seen = fieldUse.size;
      for (const fname of [...fieldUse]) { const f = fields.get(fname); if (f.init && !paramWritten.has(fname) && !seeded.has(fname)) { try { expr(f.init, { scopes: [new Map()], helper: null, z, tr: null, topArrays, loops: 0 }); } catch (e) { if (!(e instanceof Skip)) throw e; } } }
    }
    const fieldOrder = [...fields.keys()];
    const declOrder = [...fieldUse].sort((x, y) => fieldOrder.indexOf(x) - fieldOrder.indexOf(y));
    for (const fname of declOrder) {
      const f = fields.get(fname);
      const t = jtype(f.type);
      if (t === 'mrng') { decls.push(`int f_${fname}_u = 12244355;`, `int f_${fname}_v = 34384;`); continue; }
      if (derived.has(fname) && !paramWritten.has(fname)) { decls.push(`${ctype(t)} f_${fname} = ${conv(expr(derived.get(fname), { scopes: [new Map()], helper: null, z, tr: null, topArrays, loops: 0 }), t)};`); continue; }
      if (seeded.has(fname)) { decls.push(`${ctype(t)} f_${fname} = ${t === 'int' ? 'TABLEI' : 'TABLE'}(${seededList.indexOf(fname)});`); continue; }
      let v = paramWritten.has(fname) ? (() => { const pn = paramField.get(fname).replace(/[^A-Za-z0-9_]/g, '_'); return t === 'int' ? `((int)__${N}_${pn})` : t === 'bool' ? `(__${N}_${pn} != 0.0)` : `__${N}_${pn}`; })() : f.init ? conv(expr(f.init, { scopes: [new Map()], helper: null, z, tr: null, topArrays, loops: 0 }), t) : (t === 'float' ? '0.0' : t === 'int' ? '0' : t === 'bool' ? 'false' : (t === 'mat3' ? 'make_mat3(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0)' : `make_${ctype(t)}(${Array(t === 'mat2' ? 4 : VN[t]).fill('0.0').join(', ')})`));
      decls.push(`${ctype(t)} f_${fname} = ${v};`);
    }
    for (const a of topArrays) { const ca = constArrays.get(a); decls.push(`${ctype(ca.t)} ca_${a}[${ca.n}];`, ...ca.vals.map((v, k) => `ca_${a}[${k}] = ${v};`)); }
    // state: a number field that transform writes and whose first use there is not a plain assignment (ringer's
    // oldx: the previous output) is kept per walker in __st<k> (read at the start, written back at the end)
    const stVals = [], stBack = [], stLoad = [];
    for (const fname of [...fieldUse]) {
      const t = jtype(fields.get(fname).type);
      if (t !== 'float' && t !== 'int' && t !== 'bool') continue;
      if (seeded.has(fname)) continue;
      const id = `f_${fname}`, re = new RegExp(`\\b${id}\\b`, 'g');
      const writes = new RegExp(`\\(${id} [-+*/%]?= |&${id}\\b|\\(\\+\\+${id}\\)|\\(--${id}\\)|\\(${id}\\+\\+\\)|\\(${id}--\\)`).test(body);
      if (!writes) continue;
      const m = re.exec(body);
      if (m && body.slice(m.index - 1).startsWith(`(${id} = `)) {
        // a plain assignment first, unless its right-hand side reads the field (z1 = fmod2(k * z1 + c, 1))
        let d = 0, j = m.index - 1;
        for (; j < body.length; j++) { if (body[j] === '(') d++; else if (body[j] === ')' && --d === 0) break; }
        if (!new RegExp(`\\b${id}\\b`).test(body.slice(m.index + id.length, j))) continue;
      }
      const fromInit = paramWritten.has(fname) || new RegExp(`\\(${id} [-+*/%]?= |&${id}\\b`).test(initCode);
      const decl0 = decls.findIndex(d => d.startsWith(`${ctype(t)} ${id} = `));
      const v0 = fromInit ? 0 : Number(decls[decl0].slice(`${ctype(t)} ${id} = `.length, -1).replace(/^\((.*)\)$/, '$1').replace(/^false$/, '0').replace(/^true$/, '1'));
      if (!Number.isFinite(v0)) skip('state initial value');
      const k = (usesTurtle.v ? 1 : 0) + stVals.length;
      if (k > 6) skip('state slots');
      const load = `${t === 'float' ? '' : t === 'int' ? '(int)' : '0.0 != '}__st${k}`;
      // set by init(): a walker's first iteration (state still at the marker) keeps init()'s value
      if (fromInit) stLoad.push(`if (__st${k} > -1e29) ${id} = ${load};`);
      else decls[decl0] = `${ctype(t)} ${id} = ${load};`;
      stVals.push(fromInit ? -1e30 : v0); stBack.push(`__st${k} = ${t === 'bool' ? `(${id} ? 1.0 : 0.0)` : `(float)${id}`};`);
    }
    if (stVals.length && /\breturn\b/.test(body)) skip('state with return');
    stateVals.v = stVals;
    const code = [...decls, initCode, ...stLoad, body, ...stBack].filter(Boolean).join('\n');
    // helpers, callees first (emitted in first-call order, which is callee-last): reverse dependency order
    // callees before callers (GLSL needs a function declared before it is used; no recursion)
    const order = [], state = new Map();
    const visit = (k) => {
      if (state.get(k) === 2) return;
      if (state.get(k) === 1) skip('recursive helper');
      state.set(k, 1);
      for (const c of helpers.get(k).calls) visit(c);
      state.set(k, 2); order.push(helpers.get(k));
    };
    for (const k of helpers.keys()) visit(k);
    const fn = order.map(h => {
      const md = h.md;
      const ps = [...md.params.filter(p => p.type.name !== 'FlameTransformationContext').map(p => `${ctype(h.lib ? jtype(p.type) : vtype(md.name, p.name, jtype(p.type)))} ${h.ptrParams && h.ptrParams.has(p.name) ? '*' : ''}${p.name}`), ...[...h.uses].sort().map(u => u.startsWith('p:') ? `float p_${u.slice(2).replace(/[^A-Za-z0-9_]/g, '_')}` : `${ctype(jtype(fields.get(u.slice(2)).type))} f_${u.slice(2)}`)];
      const arr = [...h.arrays].map(a => { const ca = constArrays.get(a); return [`${ctype(ca.t)} ca_${a}[${ca.n}];`, ...ca.vals.map((v, k) => `ca_${a}[${k}] = ${v};`)].join('\n'); }).join('\n');
      return `__device__ ${ctype(h.lib ? jtype(md.ret) : vtype(md.name, 'return', jtype(md.ret)))} ${h.fname}(${ps.join(', ')}) {\n${arr}${arr ? '\n' : ''}${h.body}\n}`;
    }).join('\n');
    // MarsagliaRandomGenerator (randomize / random, 32-bit int arithmetic as the Java)
    const mars = usesMars.v ? `__device__ void j_mars_seed(int *u, int *v, int s) {\n  *u = s << 16;\n  *v = (s << 16) >> 16;\n}\n__device__ float j_mars_rand(int *u, int *v) {\n  *v = 36969 * (*v & 65535) + (*v >> 16);\n  *u = 18000 * (*u & 65535) + (*u >> 16);\n  int rnd = (*v << 16) + *u;\n  float res = (float)rnd * (1.0 / 2147483647.0);\n  return res < 0.0 ? -res : res;\n}\n` : '';
    const fk = usesFindKey.v ? `__device__ int3 j_findKey(int r, int g, int b) {\n  int diff = 1000000000;\n  int3 ret = make_int3(0, 0, 0);\n  for (int i = 0; i < 256; i++) {\n    float4 c = read_imageStepMode(palette, numColors, (float)i / (float)numColors);\n    int cr = (int)floorf(c.x * 256.0 + 0.5), cg = (int)floorf(c.y * 256.0 + 0.5), cb = (int)floorf(c.z * 256.0 + 0.5);\n    int dv = (r - cr) * (r - cr) + (g - cg) * (g - cg) + (b - cb) * (b - cb);\n    if (diff > dv) { diff = dv; ret = make_int3(cr, cg, cb); }\n  }\n  return ret;\n}\n` : '';
    return { code, fn: mars + fk + fn };
  };
  let a, b;
  for (let tries = 0; ; tries++) { try { a = make(false); b = make(true); break; } catch (e) { if (!(e instanceof Retry) || tries > 8) throw e; } }
  if (track.rgbRead && track.compWrite) skip('vector r g b diverge');
  // parameter sets for the check: each int parameter (modes, shapes, ...) at the other values 0..6 the CPU class keeps
  const sets = [];
  try {
    for (const p of info.params) {
      if (p.kind !== 'i' || unmapped.includes(p.name)) continue;
      let tried = 0;
      for (let v = 6; v >= 0 && sets.length < 10 && tried < 2; v--) {
        if (v === p.value) continue;
        const f = createVariation(name);
        f.setParameter(p.name, v);
        const got = f.getParameterValues()[f.getParameterNames().indexOf(p.name)];
        if (Number(got) === v) { sets.push({ [p.name]: v }); tried++; }
      }
    }
  } catch (e) { }
  // an orbit: state, and an output that depends on neither the point nor random numbers (hopalong, macmillan,
  // threeply). JWildfire follows one long orbit per thread; GPU walkers each follow their own from the start, which
  // only ever covers the orbit's first iterations. So the orbit is computed on the CPU (engine/gpu/gputables.js
  // orbitPoints: the outputs of a fresh pVarTP for amount 1) and each walker reads it from a random point on.
  const live = a.code.replace(/if \(false\) \{[^{}]*\}/g, '');
  const body0 = live.replace(/__st\d|__(?:p[xyz])\b/g, '');
  if (stateVals.v.length && !usesTurtle.v && !/RANDFLOAT|\b__(?:x|y|z|r2|r|theta|phi|sinTheta|cosTheta|sinPhi|cosPhi|pal|doHide)\b/.test(body0)) {
    const mode = (c) => /\(__p[xyz] = /.test(c) ? (/__p[xyz] \+=/.test(c) ? null : '=') : '+=';
    const op = mode(live);
    if (!op) skip('orbit output mode');
    const read = `int tn = TABLEI(0); int ti = (int)__st0; if (__st0 < 0.0) { ti = (int)(RANDFLOAT() * (float)tn); if (ti >= tn) ti = 0; }`;
    const out = ['x', 'y', 'z'].map((k, i) => new RegExp(`__p${k}\\b`).test(live) ? `__p${k} ${op} __${N} * TABLE(1 + ${i} * tn + ti);` : '').filter(Boolean).join(' ');
    const code = `{ ${read} ${out} ti++; if (ti >= tn) ti = 0; __st0 = (float)ti; }`;
    return { cls: 'auto:' + decl.name, src: 'j2gpu', name, gpu: true, code, codeZ: b.code === a.code ? code : code + `\n__pz += __${N} * __z;`, fn: '', auto: true, sets: sets.length ? sets : undefined, loose: sets.length ? true : undefined, table: true, orbit: true, state: [0], stateReset: [-1] };
  }
  const extra = usesTurtle.v ? { table: true, state: [0, ...stateVals.v], stateReset: [-1, ...stateVals.v] } : stateVals.v.length ? { state: stateVals.v } : {};
  if (usesSeeded.v) { if (usesTurtle.v) skip('seeded fields with a turtle table'); extra.table = true; extra.tableFields = seededList.slice(); }
  return { cls: 'auto:' + decl.name, src: 'j2gpu', name, gpu: true, code: a.code, codeZ: b.code, fn: a.fn, auto: true, sets: sets.length ? sets : undefined, loose: sets.length ? true : undefined, ...extra };
}

// ------------------------------------------------------------------------------------------------ main
GDECL = parseFile(path.join(SRC, 'js/glsl/G.java'));

const names = new Set(variationNames());
const rows = [], why = {};
for (const f of fs.readdirSync(VDIR).filter(f => f.endsWith('.java')).sort()) {
  const srcText = fs.readFileSync(path.join(VDIR, f), 'utf8');
  CUR_SRC = srcText;
  let m = srcText.match(/getName\(\)\s*\{\s*return\s+"([^"]+)"/);
  // return NAME; with a string constant NAME = "..." (shape_warp)
  if (!m) { const c = srcText.match(/getName\(\)\s*\{\s*return\s+([A-Za-z_]\w*)\s*;/); if (c) { const d = srcText.match(new RegExp(`\\b${c[1]}\\s*=\\s*"([^"]+)"`)); if (d) m = [d[0], d[1]]; } }
  if (!m) continue;
  const name = m[1];
  if (!names.has(name)) continue;
  if (ONLY.length ? !ONLY.includes(name) : (GPU_VARS[name] && !GPU_VARS[name].auto)) continue;
  try {
    rows.push(build(name, path.join(VDIR, f)));
  } catch (e) {
    if (!(e instanceof Skip)) { if (process.env.J2G_WHY) console.log('WHY', name, ':: CRASH', e.message, (e.stack || '').split('\n')[1]); why['CRASH'] = (why['CRASH'] || 0) + 1; continue; }
    if (process.env.J2G_WHY) console.log('WHY', name, '::', e.message.slice(0, 90));
    const k = e.message.split(' ').slice(0, 2).join(' ');
    why[k] = (why[k] || 0) + 1;
  }
}
fs.writeFileSync(outFile, rows.map(r => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
console.log(`wrote ${rows.length} GPU snippets`);
console.log(Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `  ${v}  ${k}`).join('\n'));
