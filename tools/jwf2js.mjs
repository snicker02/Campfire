// jwf2js.mjs — translate JWildfire VariationFunc Java sources into JS classes.
// Usage: node jwf2js.mjs <outFile> <javaFile...>
// Emits one ES module. Each class is wrapped in its own block scope.
// Files that cannot be translated are reported on stderr and skipped.
import fs from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const KEYWORDS = new Set(('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null var').split(' '));
const PRIMS = new Set(['double', 'float', 'int', 'long', 'short', 'byte', 'boolean', 'char']);
const INT_PRIMS = new Set(['int', 'short', 'byte', 'char']);
const KNOWN_TYPES = new Set(['DoubleWrapperWF', 'XYZPoint', 'String', 'Object', 'Double', 'Integer', 'Number', 'XForm', 'Layer', 'FlameTransformationContext']);
const MODIFIERS = new Set(['public', 'private', 'protected', 'static', 'final', 'transient', 'volatile', 'abstract', 'synchronized', 'native', 'strictfp', 'default']);
// methods of the hand-written JS base class (VariationFunc) reachable unqualified
const BASE_METHODS = new Set(['init', 'initOnce', 'getPriority', 'transform', 'invtransform', 'getName', 'getParameterNames', 'getParameterAlternativeNames', 'getParameterValues', 'setParameter', 'getParameter', 'getParameterIndex', 'limitVal', 'limitIntVal', 'mutateStep', 'mutate', 'randomize', 'joinArrays', 'validate', 'dynamicParameterExpansion', 'enableRandomizeButton']);
// methods dropped from output (GPU, resources, UI typing)
const DROP_METHODS = new Set(['getVariationTypes', 'getGPUCode', 'getGPUFunctions', 'getRessourceValues', 'setRessource', 'getRessourceType', 'ressourceCanModifyParams', 'makeCopy', 'enableRandomizeButton', 'toString', 'hashCode', 'equals', 'getRessource', 'dynamicParameterExpansion']);
// globally provided identifiers (prelude)
const GLOBALS = new Set(['sin', 'cos', 'tan', 'sqrt', 'sqr', 'atan2', 'atan', 'acos', 'asin', 'exp', 'log', 'log10', 'pow', 'floor', 'round', 'rint', 'trunc', 'frac', 'fmod', 'fabs', 'iabs', 'sign', 'min', 'max', 'iMin', 'iMax', 'sinh', 'cosh', 'tanh', 'acosh', 'erf', 'lgamma',
  'M_PI', 'M_PI_2', 'M_PI_4', 'M_1_PI', 'M_2_PI', 'M_2PI', 'M_1_2PI', 'M_SQRT2', 'M_E', 'M_LOG2E', 'C_255', 'EPSILON', 'SMALL_EPSILON', 'TRUE', 'FALSE',
  'sinAndCos', 'DoubleWrapperWF', 'MathLib', 'JMath', 'Tools', 'XYZPoint', 'Double', 'Integer', 'Float', 'Long', 'System', 'String', 'Object', 'Number', 'Error', 'undefined', 'NaN', 'Infinity']);
const INT_FUNCS = new Set(['iabs', 'iMin', 'iMax', 'sign', 'FTOI', 'randomInt', 'round', 'roundColor', 'limitIntVal']);

class Fail extends Error {}

function tokenize(src) {
  const toks = [];
  let i = 0;
  const n = src.length;
  const ops = ['>>>=', '<<=', '>>=', '>>>', '...', '->', '::', '++', '--', '&&', '||', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>'];
  while (i < n) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2); if (i < 0) throw new Fail('unterminated comment'); i += 2; continue; }
    if (c === '"') {
      let j = i + 1;
      while (j < n && src[j] !== '"') { if (src[j] === '\\') j++; j++; }
      toks.push({ t: 'str', v: src.slice(i, j + 1) }); i = j + 1; continue;
    }
    if (c === "'") {
      let j = i + 1;
      while (j < n && src[j] !== "'") { if (src[j] === '\\') j++; j++; }
      toks.push({ t: 'chr', v: src.slice(i, j + 1) }); i = j + 1; continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1]))) {
      let m = /^(0[xX][0-9a-fA-F_]+[lL]?|(?:[0-9][0-9_]*\.?[0-9_]*|\.[0-9][0-9_]*)(?:[eE][+-]?[0-9]+)?[fFdDlL]?)/.exec(src.slice(i));
      let v = m[0];
      toks.push({ t: 'num', v }); i += v.length; continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let m = /^[A-Za-z_$][A-Za-z0-9_$]*/.exec(src.slice(i));
      toks.push({ t: 'id', v: m[0] }); i += m[0].length; continue;
    }
    if (c === '@') {
      // annotation: skip @Name and optional (...)
      let m = /^@[A-Za-z_][A-Za-z0-9_.]*/.exec(src.slice(i));
      i += m[0].length;
      let k = i; while (k < n && /\s/.test(src[k])) k++;
      if (src[k] === '(' && m[0] !== '@interface') {
        let d = 0; for (; k < n; k++) { if (src[k] === '(') d++; else if (src[k] === ')') { d--; if (d === 0) { k++; break; } } }
        i = k;
      }
      continue;
    }
    let op = ops.find(o => src.startsWith(o, i));
    if (op) { toks.push({ t: 'op', v: op }); i += op.length; continue; }
    toks.push({ t: 'op', v: c }); i++;
  }
  return toks;
}

function matchClose(toks, i) {
  const open = toks[i].v, close = { '(': ')', '[': ']', '{': '}' }[open];
  let d = 0;
  for (let k = i; k < toks.length; k++) {
    if (toks[k].t === 'op') {
      if (toks[k].v === open) d++;
      else if (toks[k].v === close) { d--; if (d === 0) return k; }
    }
  }
  throw new Fail('unbalanced ' + open);
}

// skip generic args starting at toks[i] === '<'; returns index after '>'
function skipGenerics(toks, i) {
  let d = 0;
  for (let k = i; k < toks.length; k++) {
    const v = toks[k].v;
    if (v === '<') d++;
    else if (v === '>') { d--; if (d === 0) return k + 1; }
    else if (v === '>>') { d -= 2; if (d <= 0) return k + 1; }
    else if (v === '>>>') { d -= 3; if (d <= 0) return k + 1; }
    else if (toks[k].t === 'op' && !['.', ',', '?', '[', ']'].includes(v)) return -1;
  }
  return -1;
}

// try parse a type at i: returns {end, base, dims} or null
function parseType(toks, i) {
  const t = toks[i];
  if (!t || t.t !== 'id') return null;
  if (KEYWORDS.has(t.v) && !PRIMS.has(t.v) && t.v !== 'var' && t.v !== 'void') return null;
  let k = i + 1, base = t.v;
  while (toks[k] && toks[k].v === '.' && toks[k + 1] && toks[k + 1].t === 'id') { base += '.' + toks[k + 1].v; k += 2; }
  if (toks[k] && toks[k].v === '<') { const e = skipGenerics(toks, k); if (e < 0) return null; k = e; }
  let dims = 0;
  while (toks[k] && toks[k].v === '[' && toks[k + 1] && toks[k + 1].v === ']') { dims++; k += 2; }
  return { end: k, base, dims };
}

function typeKind(base, dims) {
  if (dims > 0) return 'arr:' + typeKind(base, 0) + ':' + dims;
  if (INT_PRIMS.has(base)) return 'int';
  if (base === 'long') return 'long';
  if (base === 'double' || base === 'float') return base === 'float' ? 'float' : 'dbl';
  if (base === 'boolean') return 'bool';
  return 'obj:' + base;
}
const isIntKind = k => k === 'int' || k === 'long';

class ClassInfo {
  constructor(name, base) {
    this.name = name; this.base = base;
    this.fields = new Map(); // name -> {kind, static, final, init: tokens|null, dims}
    this.methods = new Map(); // name -> {static, params, body, ret}
    this.ctor = null;
  }
}

function parseClass(toks, fileName) {
  // find 'class' keyword at top level
  let i = 0;
  while (i < toks.length && !(toks[i].v === 'class' && toks[i].t === 'id')) i++;
  if (i >= toks.length) throw new Fail('no class');
  // modifiers before
  let k = i - 1, isAbstract = false;
  while (k >= 0 && MODIFIERS.has(toks[k].v)) { if (toks[k].v === 'abstract') isAbstract = true; k--; }
  const name = toks[i + 1].v;
  let j = i + 2;
  if (toks[j].v === '<') throw new Fail('generic class');
  let base = null;
  if (toks[j].v === 'extends') { base = toks[j + 1].v; j += 2; }
  while (toks[j].v !== '{') j++;
  const bodyEnd = matchClose(toks, j);
  // anything after the class? (secondary top-level classes)
  for (let q = bodyEnd + 1; q < toks.length; q++) if (toks[q].v === 'class' || toks[q].v === 'interface' || toks[q].v === 'enum') throw new Fail('multiple top-level types');
  const ci = new ClassInfo(name, base);
  ci.isAbstract = isAbstract;
  let p = j + 1;
  while (p < bodyEnd) {
    if (toks[p].v === ';') { p++; continue; }
    const mods = new Set();
    while (MODIFIERS.has(toks[p].v)) { mods.add(toks[p].v); p++; }
    if (toks[p].v === 'class') {
      // nested class: parsed as a class of its own, emitted as Outer$Inner right after the outer class
      const iname = toks[p + 1].v;
      let q = p + 2, ibase = null;
      if (toks[q].v === '<') throw new Fail('generic inner class');
      if (toks[q].v === 'extends') { ibase = toks[q + 1].v; q += 2; }
      while (toks[q].v !== '{') q++;
      const ie = matchClose(toks, q);
      const sub = [{ t: 'id', v: 'class' }, { t: 'id', v: iname }, ...(ibase ? [{ t: 'id', v: 'extends' }, { t: 'id', v: ibase }] : []), ...toks.slice(q, ie + 1)];
      const ici = parseClass(sub, fileName);
      ici.shortName = iname; ici.isStatic = mods.has('static'); ici.isAbstract = mods.has('abstract');
      if (!ci.innerClasses) ci.innerClasses = [];
      ci.innerClasses.push(ici);
      p = ie + 1; continue;
    }
    if (['interface', 'enum'].includes(toks[p].v)) throw new Fail('inner type');
    if (toks[p].v === '{') throw new Fail('initializer block');
    if (toks[p].v === '<') throw new Fail('generic method');
    // constructor?
    if (toks[p].v === name && toks[p + 1].v === '(') {
      const pe = matchClose(toks, p + 1);
      const params = parseParams(toks.slice(p + 2, pe));
      let b = pe + 1; while (toks[b].v !== '{') b++;
      const be = matchClose(toks, b);
      if (!ci.ctors) ci.ctors = [];
      ci.ctors.push({ params, body: toks.slice(b + 1, be) });
      if (ci.ctor && ci.ctor.params.length === params.length) throw new Fail('overloaded ctor (same arity)');
      ci.ctor = ci.ctor || ci.ctors[0];
      p = be + 1; continue;
    }
    const ty = parseType(toks, p);
    if (!ty) throw new Fail('member parse at ' + toks[p].v);
    p = ty.end;
    const mname = toks[p].v;
    if (toks[p].t !== 'id') throw new Fail('member name');
    p++;
    if (toks[p].v === '(') {
      const pe = matchClose(toks, p);
      const params = parseParams(toks.slice(p + 1, pe));
      let b = pe + 1;
      if (toks[b].v === 'throws') { while (toks[b].v !== '{' && toks[b].v !== ';') b++; }
      if (toks[b].v === ';') { // abstract: remember it, subclasses implement it
        if (!ci.abstracts) ci.abstracts = new Map();
        ci.abstracts.set(mname, typeKind(ty.base, ty.dims));
        p = b + 1; continue;
      }
      if (toks[b].v !== '{') throw new Fail('method body');
      const be = matchClose(toks, b);
      if (!DROP_METHODS.has(mname)) {
        const md = { static: mods.has('static'), params, body: toks.slice(b + 1, be), ret: typeKind(ty.base, ty.dims) };
        if (ci.methods.has(mname) || (ci.overloads && ci.overloads.has(mname))) {
          if (!Conv.prototype.scriptMode) throw new Fail('overload ' + mname);
          // script mode: overloads become name$0, name$1, ... chosen at the call site by argument kinds
          if (!ci.overloads) ci.overloads = new Map();
          if (!ci.overloads.has(mname)) { const first = ci.methods.get(mname); ci.methods.delete(mname); ci.methods.set(mname + '$0', first); ci.overloads.set(mname, [first]); }
          const list = ci.overloads.get(mname);
          ci.methods.set(mname + '$' + list.length, md); list.push(md);
        } else ci.methods.set(mname, md);
      }
      p = be + 1; continue;
    }
    // field(s)
    let cur = { name: mname, dims: ty.dims };
    for (;;) {
      while (toks[p].v === '[' && toks[p + 1].v === ']') { cur.dims++; p += 2; }
      let init = null;
      if (toks[p].v === '=') {
        p++;
        const s = p; let d = 0;
        while (p < bodyEnd) {
          const v = toks[p].v;
          if (toks[p].t === 'op') {
            if (v === '(' || v === '[' || v === '{') d++;
            else if (v === ')' || v === ']' || v === '}') d--;
            else if ((v === ',' || v === ';') && d === 0) break;
          }
          p++;
        }
        init = toks.slice(s, p);
      }
      ci.fields.set(cur.name, { kind: typeKind(ty.base, cur.dims), base: ty.base, dims: cur.dims, static: mods.has('static'), final: mods.has('final'), init });
      if (toks[p].v === ',') { p++; cur = { name: toks[p].v, dims: ty.dims }; p++; continue; }
      if (toks[p].v === ';') { p++; break; }
      throw new Fail('field decl');
    }
  }
  return ci;
}

function parseParams(ptoks) {
  const out = [];
  let i = 0;
  while (i < ptoks.length) {
    while (ptoks[i] && (ptoks[i].v === 'final')) i++;
    const ty = parseType(ptoks, i);
    if (!ty) throw new Fail('param type');
    i = ty.end;
    if (ptoks[i] && ptoks[i].v === '...') throw new Fail('varargs');
    const name = ptoks[i].v; i++;
    let dims = ty.dims;
    while (ptoks[i] && ptoks[i].v === '[') { dims++; i += 2; }
    out.push({ name, kind: typeKind(ty.base, dims) });
    if (ptoks[i] && ptoks[i].v === ',') i++;
  }
  return out;
}

// ---------------------------------------------------------------- code conversion
class Conv {
  abstractKind(v) { for (let c = this.ci; c; c = this.all.get(c.base)) if (c.abstracts && c.abstracts.has(v)) return c.abstracts.get(v); return null; }
  constructor(ci, allClasses) {
    this.ci = ci; this.all = allClasses;
    this.scopes = [];
  }
  lookupLocal(name) {
    for (let s = this.scopes.length - 1; s >= 0; s--) if (this.scopes[s].has(name)) return this.scopes[s].get(name);
    return null;
  }
  // field lookup across inheritance chain (translated classes)
  field(name) {
    for (let c = this.ci; c; c = this.all.get(c.base)) if (c.fields.has(name)) return { f: c.fields.get(name), owner: c };
    const o = this.outerOf();
    if (o) for (let c = o; c; c = this.all.get(c.base)) if (c.fields.has(name)) return { f: c.fields.get(name), owner: c, viaOuter: true };
    return null;
  }
  method(name) {
    for (let c = this.ci; c; c = this.all.get(c.base)) if (c.methods.has(name)) return { m: c.methods.get(name), owner: c };
    const o = this.outerOf();
    if (o) for (let c = o; c; c = this.all.get(c.base)) if (c.methods.has(name)) return { m: c.methods.get(name), owner: c, viaOuter: true };
    return null;
  }
  // Java allows a field and a method with the same name (size / size()); JS doesn't: such fields get an f$ prefix
  fieldName(name, start) {
    for (let c = start || this.ci; c; c = this.all.get(c.base)) if (c.methods.has(name)) return 'f$' + name;
    return name;
  }
  // the enclosing class of the current (inner) class, through inner base classes too
  outerOf() { for (let c = this.ci; c; c = this.all.get(c.base)) if (c.outer) return c.outer; return null; }
  // an inner class visible from here by its short name
  innerByShort(n) {
    const seen = new Set();
    const scan = (start) => { for (let c = start; c && !seen.has(c); c = this.all.get(c.base)) { seen.add(c); for (const ic of c.innerClasses || []) if (ic.shortName === n) return ic; } return null; };
    return scan(this.ci) || (this.outerOf() && scan(this.outerOf()));
  }

  // convert a statement list (method body)
  block(toks, params) {
    this.scopes.push(new Map((params || []).map(p => [p.name, p.kind])));
    const out = this.stmts(toks, 0, toks.length);
    this.scopes.pop();
    return out;
  }

  // statement-level conversion of toks[a..b)
  stmts(toks, a, b) {
    let out = [];
    let i = a;
    let prevSig = '{';
    while (i < b) {
      const t = toks[i];
      // declarations at statement start
      if (t.t === 'id' && (prevSig === '{' || prevSig === '}' || prevSig === ';' || prevSig === ':' || prevSig === 'for(')) {
        const d = this.tryDecl(toks, i, b, prevSig === 'for(');
        if (d) { out.push(d.code); i = d.end; prevSig = d.last; continue; }
      }
      if (t.v === '{' && t.t === 'op') {
        const e = matchClose(toks, i);
        this.scopes.push(new Map());
        out.push('{ ' + this.stmts(toks, i + 1, e) + ' }');
        this.scopes.pop();
        i = e + 1; prevSig = '}'; continue;
      }
      if (t.t === 'id' && t.v === 'for' && toks[i + 1].v === '(') {
        const e = matchClose(toks, i + 1);
        // enhanced for?
        let colon = -1, d = 0;
        for (let k = i + 2; k < e; k++) { const v = toks[k].v; if (v === '(') d++; else if (v === ')') d--; else if (v === ':' && d === 0) { colon = k; break; } else if (v === ';' && d === 0) break; }
        this.scopes.push(new Map());
        if (colon > 0) {
          const ty = parseType(toks, i + 2);
          const nm = toks[ty.end].v;
          this.scopes[this.scopes.length - 1].set(nm, typeKind(ty.base, ty.dims));
          out.push('for (let ' + nm + ' of ' + this.expr(toks, colon + 1, e).code + ')');
        } else {
          // split header on top-level ';'
          const semis = []; let dd = 0;
          for (let q = i + 2; q < e; q++) { const v = toks[q].v; if (v === '(' || v === '[' || v === '{') dd++; else if (v === ')' || v === ']' || v === '}') dd--; else if (v === ';' && dd === 0) semis.push(q); }
          if (semis.length !== 2) throw new Fail('for header');
          let init = '';
          if (semis[0] > i + 2) {
            const d = this.tryDecl(toks, i + 2, semis[0] + 1, true);
            init = d ? d.code.replace(/;$/, '') : this.args(toks, i + 2, semis[0]).join(', ');
          }
          const cond = semis[1] > semis[0] + 1 ? this.expr(toks, semis[0] + 1, semis[1]).code : '';
          const upd = e > semis[1] + 1 ? this.args(toks, semis[1] + 1, e).join(', ') : '';
          out.push('for (' + init + '; ' + cond + '; ' + upd + ')');
        }
        i = e + 1;
        // body: one statement or block
        const be = this.stmtEnd(toks, i, b);
        out.push(this.stmts(toks, i, be));
        this.scopes.pop();
        i = be; prevSig = '}'; continue;
      }
      if (t.t === 'id' && (t.v === 'if' || t.v === 'while' || t.v === 'switch' || t.v === 'synchronized') && toks[i + 1].v === '(') {
        if (t.v === 'synchronized') throw new Fail('synchronized');
        const e = matchClose(toks, i + 1);
        out.push(t.v + ' (' + this.expr(toks, i + 2, e).code + ')');
        i = e + 1; prevSig = ')';
        if (t.v !== 'switch') {
          const be = this.stmtEnd(toks, i, b);
          this.scopes.push(new Map());
          out.push(this.stmts(toks, i, be));
          this.scopes.pop();
          i = be; prevSig = '}';
        }
        continue;
      }
      if (t.t === 'id' && t.v === 'catch' && toks[i + 1].v === '(') {
        const e = matchClose(toks, i + 1);
        out.push('catch (' + toks[e - 1].v + ')');
        this.scopes[this.scopes.length - 1].set(toks[e - 1].v, typeKind(toks[e - 2].v, 0)); // the exception variable
        i = e + 1; prevSig = ')'; continue;
      }
      if (t.t === 'id' && (t.v === 'else' || t.v === 'do' || t.v === 'try' || t.v === 'finally')) {
        out.push(t.v + ' ');
        i++; prevSig = '{';
        if (t.v === 'else' && toks[i].v === 'if') prevSig = 'else';
        continue;
      }
      if (t.t === 'id' && (t.v === 'case')) {
        // case X:
        let k = i + 1; while (toks[k].v !== ':') k++;
        out.push('case ' + this.expr(toks, i + 1, k).code + ':');
        i = k + 1; prevSig = ':'; continue;
      }
      if (t.t === 'id' && t.v === 'default' && toks[i + 1].v === ':') { out.push('default:'); i += 2; prevSig = ':'; continue; }
      if (t.t === 'id' && (t.v === 'break' || t.v === 'continue')) {
        let k = i + 1; let lbl = '';
        if (toks[k].t === 'id') { lbl = ' ' + toks[k].v; k++; }
        out.push(t.v + lbl + ';'); i = k + 1; prevSig = ';'; continue;
      }
      // label
      if (t.t === 'id' && toks[i + 1] && toks[i + 1].v === ':' && !KEYWORDS.has(t.v) && (prevSig === '{' || prevSig === '}' || prevSig === ';')) {
        out.push(t.v + ':'); i += 2; prevSig = '{'; continue;
      }
      if (t.t === 'id' && t.v === 'throw') {
        let k = i; while (toks[k].v !== ';') k++;
        out.push('throw new Error("' + this.ci.name + '");'); i = k + 1; prevSig = ';'; continue;
      }
      if (t.v === ';') { out.push(';'); i++; prevSig = ';'; continue; }
      if (t.v === '}' ) throw new Fail('stray }');
      // expression statement / return
      let k = i, d = 0;
      while (k < b) {
        const v = toks[k].v;
        if (toks[k].t === 'op') {
          if (v === '(' || v === '[' || v === '{') d++;
          else if (v === ')' || v === ']' || v === '}') d--;
          else if (v === ';' && d === 0) break;
        }
        k++;
      }
      if (t.v === 'System' && toks[i + 1] && toks[i + 1].v === '.' && toks[i + 2] && (toks[i + 2].v === 'out' || toks[i + 2].v === 'err')) { i = k + 1; prevSig = ';'; out.push(';'); continue; }
      if (t.t === 'id' && t.v === 'return') {
        out.push('return ' + (k > i + 1 ? this.expr(toks, i + 1, k).code : '') + ';');
      } else {
        out.push(this.expr(toks, i, k).code + ';');
      }
      i = k + 1; prevSig = ';';
    }
    return out.join(' ');
  }

  // end index (exclusive) of one statement starting at i
  stmtEnd(toks, i, b) {
    const t = toks[i];
    if (t.v === '{') return matchClose(toks, i) + 1;
    if (t.t === 'id' && (t.v === 'if' || t.v === 'while' || t.v === 'for')) {
      const e = matchClose(toks, i + 1);
      let end = this.stmtEnd(toks, e + 1, b);
      if (t.v === 'if' && toks[end] && toks[end].v === 'else') end = this.stmtEnd(toks, end + 1, b);
      return end;
    }
    if (t.t === 'id' && t.v === 'do') {
      let end = this.stmtEnd(toks, i + 1, b); // body
      // while (...) ;
      const e = matchClose(toks, end + 1);
      return e + 2;
    }
    if (t.t === 'id' && t.v === 'switch') { const e = matchClose(toks, i + 1); return matchClose(toks, e + 1) + 1; }
    if (t.t === 'id' && t.v === 'try') {
      let end = matchClose(toks, i + 1) + 1;
      while (toks[end] && (toks[end].v === 'catch' || toks[end].v === 'finally')) {
        if (toks[end].v === 'catch') end = matchClose(toks, matchClose(toks, end + 1) + 1) + 1;
        else end = matchClose(toks, end + 1) + 1;
      }
      return end;
    }
    let k = i, d = 0;
    while (k < b) {
      const v = toks[k].v;
      if (toks[k].t === 'op') {
        if (v === '(' || v === '[' || v === '{') d++;
        else if (v === ')' || v === ']' || v === '}') d--;
        else if (v === ';' && d === 0) return k + 1;
      }
      k++;
    }
    return b;
  }

  tryDecl(toks, i, b, inFor) {
    let k = i;
    while (toks[k].v === 'final') k++;
    const ty = parseType(toks, k);
    if (!ty) return null;
    const nt = toks[ty.end];
    if (!nt || nt.t !== 'id' || KEYWORDS.has(nt.v)) return null;
    const after = toks[ty.end + 1];
    if (!after || !['=', ';', ',', '[', ':'].includes(after.v)) return null;
    if (after.v === ':') return null; // enhanced for handled elsewhere
    // it's a declaration
    const scope = this.scopes[this.scopes.length - 1];
    let p = ty.end;
    const parts = [];
    for (;;) {
      const nm = toks[p].v; p++;
      let dims = ty.dims;
      while (toks[p].v === '[' && toks[p + 1].v === ']') { dims++; p += 2; }
      const kind = typeKind(ty.base, dims);
      let initCode = null;
      if (toks[p].v === '=') {
        p++;
        const s = p; let d = 0;
        while (p < b) {
          const v = toks[p].v;
          if (toks[p].t === 'op') {
            if (v === '(' || v === '[' || v === '{') d++;
            else if (v === ')' || v === ']' || v === '}') d--;
            else if ((v === ',' || v === ';') && d === 0) break;
          }
          p++;
        }
        if (toks[s].v === '{') initCode = this.arrayInit(toks, s, matchClose(toks, s), ty.base);
        else {
          const e = this.expr(toks, s, p);
          initCode = this.coerce(e, kind);
        }
      } else {
        initCode = defaultValue(kind);
      }
      scope.set(nm, kind);
      parts.push(nm + ' = ' + initCode);
      if (toks[p].v === ',') { p++; continue; }
      if (toks[p].v === ';') { p++; break; }
      throw new Fail('decl end ' + toks[p].v);
    }
    return { code: 'let ' + parts.join(', ') + ';', end: p, last: ';' };
  }

  coerce(e, kind) {
    // Java narrowing on assignment only happens with explicit casts, except float
    if (kind === 'float' && e.kind !== 'int') return 'Math.fround(' + e.code + ')';
    return e.code;
  }

  arrayInit(toks, a, e, base) {
    // { x, y, {..} }
    const items = [];
    let s = a + 1, d = 0;
    for (let k = a + 1; k <= e; k++) {
      const v = toks[k].v;
      if (toks[k].t === 'op') {
        if (v === '(' || v === '[' || v === '{') d++;
        else if ((v === ')' || v === ']' || v === '}') && k !== e) d--;
        if ((v === ',' && d === 0) || k === e) {
          if (k > s) {
            if (toks[s].v === '{') items.push(this.arrayInit(toks, s, matchClose(toks, s), base));
            else items.push(this.expr(toks, s, k).code);
          }
          s = k + 1;
        }
      }
    }
    return '[' + items.join(', ') + ']';
  }

  // ---------------------------------------------------------------- expressions
  // returns {code, kind}
  expr(toks, a, b) {
    const items = []; // {atom:true, code, kind} | {op}
    let i = a;
    while (i < b) {
      const t = toks[i];
      const prevIsAtom = items.length > 0 && items[items.length - 1].atom;
      if (t.t === 'op' && !(t.v === '(')) {
        if (t.v === '{') throw new Fail('brace in expr');
        if (t.v === '->' || t.v === '::') throw new Fail('lambda');
        if (t.v === '?' || t.v === ':') { items.push({ op: t.v }); i++; continue; }
        if (t.v === '++' || t.v === '--') {
          if (prevIsAtom) { items[items.length - 1].code += t.v; } else items.push({ op: t.v, unary: true });
          i++; continue;
        }
        if (!prevIsAtom && (t.v === '-' || t.v === '+' || t.v === '!' || t.v === '~')) { items.push({ op: t.v, unary: true }); i++; continue; }
        items.push({ op: t.v }); i++; continue;
      }
      const r = this.atom(toks, i, b);
      items.push({ atom: true, code: r.code, kind: r.kind });
      i = r.end;
    }
    return this.fold(items);
  }

  // fold flat list: handle integer division and int multiplication semantics in multiplicative chains
  fold(items) {
    const out = [];
    let i = 0;
    const isMulOp = it => it && !it.atom && !it.unary && (it.op === '*' || it.op === '/' || it.op === '%');
    while (i < items.length) {
      const it = items[i];
      if (it.atom && isMulOp(items[i + 1])) {
        let cur = { code: it.code, kind: it.kind };
        let k = i + 1;
        while (isMulOp(items[k]) ) {
          // right operand may include leading unary ops
          let pre = '';
          let m = k + 1;
          while (items[m] && items[m].unary) { pre += items[m].op; m++; }
          const rhs = items[m];
          if (!rhs || !rhs.atom) throw new Fail('bad mul chain');
          const op = items[k].op;
          const bothInt = isIntKind(cur.kind) && isIntKind(rhs.kind);
          if (op === '/' && bothInt) cur = { code: 'Math.trunc(' + cur.code + ' / ' + pre + rhs.code + ')', kind: (cur.kind === 'long' || rhs.kind === 'long') ? 'long' : 'int' };
          else if (op === '*' && cur.kind === 'int' && rhs.kind === 'int') cur = { code: 'Math.imul(' + cur.code + ', ' + pre + rhs.code + ')', kind: 'int' };
          else cur = { code: cur.code + ' ' + op + ' ' + pre + rhs.code, kind: bothInt ? ((cur.kind === 'long' || rhs.kind === 'long') ? 'long' : 'int') : (cur.kind === 'float' && rhs.kind === 'float' ? 'float' : 'dbl') };
          k = m + 1;
        }
        out.push({ atom: true, code: cur.code, kind: cur.kind });
        i = k; continue;
      }
      out.push(it); i++;
    }
    // overall kind
    let kind = null, code = [];
    const intOps = new Set(['+', '-', '*', '/', '%', '<<', '>>', '>>>', '&', '|', '^', '~']);
    let allInt = true, anyAtom = false, onlyArith = true;
    for (const it of out) {
      if (it.atom) { anyAtom = true; if (!isIntKind(it.kind)) allInt = false; code.push(it.code); }
      else {
        code.push(it.op);
        if (!intOps.has(it.op) && !(it.unary && (it.op === '-' || it.op === '+'))) onlyArith = false;
      }
    }
    const qi = out.findIndex(x => !x.atom && x.op === '?');
    const ci = qi < 0 ? -1 : out.findIndex((x, n) => n > qi && !x.atom && x.op === ':');
    const segKind = (a, b) => (b - a === 1 && out[a].atom) ? out[a].kind : null;
    if (out.length === 1 && out[0].atom) kind = out[0].kind;
    else if (qi > 0 && ci > qi && out.slice(ci + 1).every(x => x.atom || x.op !== '?')) {
      // cond ? a : b takes its branches' kind (int when both are int)
      const ka = segKind(qi + 1, ci), kb = segKind(ci + 1, out.length);
      kind = ka && kb && isIntKind(ka) && isIntKind(kb) ? (ka === 'long' || kb === 'long' ? 'long' : 'int') : ka === 'bool' && kb === 'bool' ? 'bool' : 'dbl';
    }
    else if (anyAtom && allInt && onlyArith) kind = out.some(x => x.kind === 'long') ? 'long' : 'int';
    else if (out.some(x => !x.atom && ['==', '!=', '<', '>', '<=', '>=', '&&', '||', '!'].includes(x.op))) kind = 'bool';
    else kind = 'dbl';
    // String + concatenation
    let s = '';
    for (let q = 0; q < out.length; q++) {
      const it = out[q];
      if (it.atom) s += it.code;
      else if (it.unary) s += ' ' + it.op;
      else s += ' ' + (it.op === '==' ? '===' : it.op === '!=' ? '!==' : it.op) + ' ';
    }
    return { code: s, kind };
  }

  // parse an atom (primary + postfix chain) starting at i; returns {code, kind, end}
  atom(toks, i, b) {
    const t = toks[i];
    let code, kind, k;
    if (t.t === 'num') {
      let v = t.v.replace(/_/g, '');
      let isInt = !/[.eEfFdD]/.test(v) || /^0[xX]/.test(v);
      if (/^0[xX]/.test(v)) { if (/[lL]$/.test(v)) v = v.slice(0, -1); isInt = true; }
      let isLong = /[lL]$/.test(v);
      const isFloat = /[fF]$/.test(v) && !/^0[xX]/.test(v);
      if (!/^0[xX]/.test(v)) v = v.replace(/[fFdDlL]$/, ''); // hex digits f/d are not suffixes
      if (/^0\d*[.eE]/.test(v)) v = v.replace(/^0+(?=\d)/, ''); // 00.0 is a valid Java double, not valid JS
      if (/^0[0-7]+$/.test(v)) throw new Fail('octal');
      code = isFloat ? 'Math.fround(' + v + ')' : v; kind = isInt ? (isLong ? 'long' : 'int') : (isFloat ? 'float' : 'dbl');
      k = i + 1;
    } else if (t.t === 'str') { code = t.v; kind = 'obj:String'; k = i + 1; }
    else if (t.t === 'chr') { throw new Fail('char literal'); }
    else if (t.v === '(') {
      const e = matchClose(toks, i);
      // cast?
      const ty = parseType(toks, i + 1);
      if (ty && ty.end === e && (PRIMS.has(ty.base) || KNOWN_TYPES.has(ty.base) || (this.scriptMode && /^[A-Z]/.test(ty.base) && !this.lookupLocal(ty.base))) && e + 1 < b && this.startsOperand(toks[e + 1])) {
        const r = this.atom(toks, e + 1, b);
        let inner = r.code;
        if (ty.dims > 0 || !PRIMS.has(ty.base)) return { code: inner, kind: typeKind(ty.base, ty.dims), end: r.end };
        if (INT_PRIMS.has(ty.base)) {
          if (ty.base === 'char') throw new Fail('char cast');
          code = isIntKind(r.kind) ? (ty.base === 'int' && r.kind === 'long' ? '(' + inner + ' | 0)' : inner) : '__toInt(' + inner + ')';
          if (ty.base === 'short' || ty.base === 'byte') throw new Fail('short/byte cast');
          kind = 'int';
        } else if (ty.base === 'long') { code = isIntKind(r.kind) ? inner : '__toLong(' + inner + ')'; kind = 'long'; }
        else if (ty.base === 'float') { code = 'Math.fround(' + inner + ')'; kind = 'float'; }
        else if (ty.base === 'double') { code = inner; kind = 'dbl'; }
        else { code = inner; kind = typeKind(ty.base, 0); }
        return { code, kind, end: r.end };
      }
      const r = this.expr(toks, i + 1, e);
      code = '(' + r.code + ')'; kind = r.kind; k = e + 1;
    } else if (t.t === 'id' && t.v === 'new') {
      const ty = parseType(toks, i + 1);
      if (!ty) throw new Fail('new type');
      let p = ty.end;
      if (ty.dims > 0 && toks[p].v === '{') {
        const e = matchClose(toks, p);
        code = this.arrayInit(toks, p, e, ty.base); kind = typeKind(ty.base, ty.dims); k = e + 1;
      } else if (toks[p].v === '[') {
        // new T[a][b]...
        const sizes = [];
        while (toks[p] && toks[p].v === '[') {
          const e = matchClose(toks, p);
          if (e === p + 1) { sizes.push(null); } else sizes.push(this.expr(toks, p + 1, e).code);
          p = e + 1;
        }
        const filled = sizes.filter(s => s !== null);
        const elem = ty.base;
        if (filled.length === 1 && sizes.length === 1) {
          code = elem === 'double' ? 'new Float64Array(' + filled[0] + ')' : (INT_PRIMS.has(elem) || elem === 'long') ? (elem === 'long' ? 'new Float64Array(' + filled[0] + ')' : 'new Int32Array(' + filled[0] + ')') : elem === 'float' ? 'new Float32Array(' + filled[0] + ')' : elem === 'boolean' ? '__newArr(false, [' + filled[0] + '])' : '__newArr(null, [' + filled[0] + '])';
        } else {
          const dflt = elem === 'boolean' ? 'false' : PRIMS.has(elem) ? '0' : 'null';
          code = '__newArr(' + dflt + ', [' + filled.join(', ') + ']' + (sizes.length > filled.length ? ', true' : '') + ')';
        }
        kind = typeKind(elem, sizes.length); k = p;
      } else if (toks[p].v === '(') {
        const e = matchClose(toks, p);
        if (toks[e + 1] && toks[e + 1].v === '{') throw new Fail('anonymous class');
        const args = this.args(toks, p + 1, e);
        const cls = ty.base;
        if (this.scriptMode && /Func$/.test(cls) && !this.all.has(cls)) { code = '__newVar(' + JSON.stringify(cls) + ')'; kind = 'obj:VariationFunc'; k = e + 1; }
        else {
        const inner = this.innerByShort(cls);
        if (inner) {
          const outerRef = this.outerOf() ? 'this.__o' : 'this';
          code = 'new ' + inner.name + '(' + [...(inner.isStatic ? [] : [outerRef]), ...args].join(', ') + ')'; kind = 'obj:' + cls; k = e + 1;
        }
        else {
        if (!this.scriptMode && !['XYZPoint', 'DoubleWrapperWF', 'Error', 'IllegalArgumentException', 'IllegalStateException', 'RuntimeException'].includes(cls) && !this.all.has(cls)) throw new Fail('new ' + cls);
        if (cls.endsWith('Exception')) code = 'new Error(' + args.join(', ') + ')';
        else code = 'new ' + cls.split('.').pop() + '(' + args.join(', ') + ')';
        kind = 'obj:' + cls; k = e + 1;
        }
        }
      } else throw new Fail('new form');
    } else if (t.t === 'id') {
      const v = t.v;
      if (v === 'true' || v === 'false') { code = v; kind = 'bool'; k = i + 1; }
      else if (v === 'null') { code = 'null'; kind = 'obj:null'; k = i + 1; }
      else if (v === 'this') { code = 'this'; kind = 'obj:this'; k = i + 1; }
      else if (v === 'super') { code = 'super'; kind = 'obj:super'; k = i + 1; }
      else if (v === 'instanceof') throw new Fail('instanceof');
      else if (KEYWORDS.has(v) && !PRIMS.has(v)) throw new Fail('keyword in expr: ' + v);
      else {
        const isCall = toks[i + 1] && toks[i + 1].v === '(';
        let ovEnd = 0;
        const loc = this.lookupLocal(v);
        if (loc !== null && !isCall) { code = v; kind = loc; }
        else if (isCall && this.ci.overloads && this.ci.overloads.has(v)) {
          // pick the overload whose parameter kinds fit the argument kinds (int args prefer int params)
          const e = matchClose(toks, i + 1);
          const segs = []; let s0 = i + 2, dd = 0;
          for (let q = i + 2; q <= e; q++) {
            if (q === e || (toks[q].t === 'op' && toks[q].v === ',' && dd === 0)) { if (q > s0) segs.push(this.expr(toks, s0, q)); s0 = q + 1; continue; }
            const vv = toks[q].v; if (toks[q].t === 'op') { if (vv === '(' || vv === '[' || vv === '{') dd++; else if (vv === ')' || vv === ']' || vv === '}') dd--; }
          }
          const list = this.ci.overloads.get(v);
          let best = -1, bestScore = -1;
          list.forEach((m, n) => {
            if (m.params.length !== segs.length) return;
            let sc = 1;
            for (let q = 0; q < segs.length; q++) {
              const pk = m.params[q].kind, ak = segs[q].kind;
              if (pk === ak) sc += 2; else if (isIntKind(pk) && !isIntKind(ak)) { sc = -1; break; } else sc += 1;
            }
            if (sc > bestScore) { bestScore = sc; best = n; }
          });
          if (best < 0) throw new Fail('no overload ' + v);
          code = (list[best].static ? this.ci.name + '.' : 'this.') + v + '$' + best + '(' + segs.map(x => x.code).join(', ') + ')';
          kind = list[best].ret;
          ovEnd = e + 1;
        }
        else if (isCall) {
          const mm = this.method(v);
          if (mm) { code = mm.m.static ? (mm.owner.name + '.' + v) : (mm.viaOuter ? 'this.__o.' : 'this.') + v; kind = mm.m.ret; }
          else if (BASE_METHODS.has(v)) { code = 'this.' + v; kind = v === 'limitIntVal' ? 'int' : 'dbl'; }
          else if (GLOBALS.has(v)) { code = v; kind = INT_FUNCS.has(v) ? 'int' : 'dbl'; if (v === 'round') kind = 'long'; }
          else if (this.abstractKind(v)) { code = 'this.' + v; kind = this.abstractKind(v); }
          else if (this.scriptMode) { code = 'this.' + v; kind = 'dbl'; } // abstract / inherited from a runtime base
          else throw new Fail('unknown call ' + v);
        } else {
          const ff = this.field(v);
          if (ff) {
            code = ff.f.static ? (ff.owner.name + '.' + v) : (ff.viaOuter ? 'this.__o.' : 'this.') + this.fieldName(v, ff.viaOuter ? this.outerOf() : null);
            kind = ff.f.kind;
          } else if (v === 'Math') { code = 'JMath'; kind = 'obj:Math'; }
          else if (v === 'MathLib') { code = 'MathLib'; kind = 'obj:MathLib'; }
          else if (v === this.ci.name || this.all.has(v)) { code = v; kind = 'obj:class'; }
          else if (GLOBALS.has(v)) { code = v; kind = (v === 'TRUE' || v === 'FALSE') ? 'int' : (/^[A-Z]/.test(v) ? 'obj:' + v : 'dbl'); }
          else if (this.scriptMode && /^[A-Z]/.test(v)) { code = v; kind = 'obj:static'; }
          else throw new Fail('unknown ident ' + v);
        }
        k = ovEnd || i + 1;
      }
    } else {
      throw new Fail('atom ' + t.v);
    }
    // postfix chain
    for (;;) {
      const n = toks[k];
      if (!n || k >= b) break;
      if (n.v === '(' ) {
        const e = matchClose(toks, k);
        const args = this.args(toks, k + 1, e);
        // special-case some calls
        const last = code.split('.').pop();
        if (code === 'pContext.random' || /\.random$/.test(code) && args.length === 1 && !code.startsWith('JMath')) { kind = args.length === 1 ? 'int' : 'dbl'; }
        else if (code.startsWith('JMath.')) { kind = (last === 'round' ? 'long' : (last === 'floorMod' || last === 'floorDiv' ? 'int' : 'dbl')); }
        else if (code.startsWith('Tools.')) { kind = INT_FUNCS.has(last) ? 'int' : 'dbl'; if (last === 'limitValue' && args.length) kind = 'dbl'; }
        else if (code.startsWith('MathLib.')) { kind = INT_FUNCS.has(last) ? 'int' : 'dbl'; }
        else if (code.startsWith('Double.') || code.startsWith('Integer.')) kind = (last === 'isNaN' || last === 'isInfinite') ? 'bool' : 'dbl';
        else if (last === 'length' || (this.scriptMode && (last === 'size' || last === 'nextInt' || last === 'parseInt' || last === 'indexOf'))) kind = 'int';
        else if (['equals', 'equalsIgnoreCase'].includes(last)) {
          // receiver.equals(x)
          const recv = code.slice(0, code.length - last.length - 1);
          code = '__strEq(' + recv + ', ' + args.join(', ') + (last === 'equalsIgnoreCase' ? ', true' : '') + ')';
          kind = 'bool'; k = e + 1; continue;
        }
        else if (kind && kind.startsWith('obj:XYZPoint')) kind = 'dbl';
        code += '(' + args.join(', ') + ')';
        k = e + 1; continue;
      }
      if (n.v === '.') {
        const nm = toks[k + 1].v;
        if (toks[k + 1].t !== 'id') throw new Fail('member');
        // static access on other class name -> keep; on Math -> JMath
        if (kind === 'obj:class' && (this.all.has(code) || code === this.ci.name)) {
          // static member of translated class
          code = code + '.' + nm;
          const owner = this.all.get(code.split('.')[0]) || this.ci;
          const f = owner.fields.get(nm), m = owner.methods.get(nm);
          kind = f ? f.kind : m ? m.ret : 'dbl';
        } else {
          const isCallNext = toks[k + 2] && toks[k + 2].v === '(';
          code += '.' + (code === 'this' && !isCallNext && this.field(nm) ? this.fieldName(nm) : nm);
          if (nm === 'length') kind = 'int';
          else if (kind && kind.startsWith('obj:XYZPoint')) kind = 'dbl';
          else if (code === 'Integer.MAX_VALUE' || code === 'Integer.MIN_VALUE') kind = 'int';
          else if (code.startsWith('JMath.') || code.startsWith('MathLib.') || code.startsWith('Tools.') || code.startsWith('Double.') || code.startsWith('System.')) kind = 'fn';
          else if (code.startsWith('this.')) {
            const ff = this.field(nm), mm = this.method(nm);
            kind = ff ? ff.f.kind : mm ? mm.m.ret : 'dbl';
          } else kind = 'dbl';
          if (code.startsWith('System.out')) throw new Fail('System.out');
        }
        k += 2; continue;
      }
      if (n.v === '[') {
        const e = matchClose(toks, k);
        const idx = this.expr(toks, k + 1, e);
        code += '[' + idx.code + ']';
        if (kind && kind.startsWith('arr:')) {
          const parts = kind.split(':'); // arr:<elem...>:dims
          const dims = +parts[parts.length - 1];
          const elem = parts.slice(1, parts.length - 1).join(':');
          kind = dims > 1 ? 'arr:' + elem + ':' + (dims - 1) : elem;
        } else kind = 'dbl';
        k = e + 1; continue;
      }
      break;
    }
    return { code, kind, end: k };
  }

  startsOperand(t) {
    if (!t) return false;
    if (t.t === 'id' || t.t === 'num' || t.t === 'str') return !(t.v === 'instanceof');
    return t.v === '(' || t.v === '!' || t.v === '~' || t.v === '-' && false;
  }

  args(toks, a, b) {
    const out = [];
    let s = a, d = 0;
    for (let k = a; k <= b; k++) {
      if (k === b || (toks[k].t === 'op' && toks[k].v === ',' && d === 0)) {
        if (k > s) out.push(this.expr(toks, s, k).code);
        s = k + 1; continue;
      }
      const v = toks[k].v;
      if (toks[k].t === 'op') { if (v === '(' || v === '[' || v === '{') d++; else if (v === ')' || v === ']' || v === '}') d--; }
    }
    return out;
  }
}

function defaultValue(kind) {
  if (kind === 'int' || kind === 'long' || kind === 'dbl' || kind === 'float') return '0';
  if (kind === 'bool') return 'false';
  return 'null';
}

// ---------------------------------------------------------------- class emission
function emitClass(ci, all) {
  const cv = new Conv(ci, all);
  const lines = [];
  const isInner = !!ci.outer;
  // (a script may extend a class of the script runtime, engine/scripts/scriptapi.js)
  const runtimeBase = cv.scriptMode && ['SubFlameRandomFlameGenerator'].includes(ci.base);
  const baseName = ci.base === 'SimpleVariationFunc' || ci.base === 'VariationFunc' || runtimeBase ? ci.base : (all.has(ci.base) ? ci.base : null);
  if (!baseName && !(isInner && !ci.base)) throw new Fail('base ' + ci.base);
  lines.push(baseName ? `class ${ci.name} extends ${baseName} {` : `class ${ci.name} {`);
  // constructor: instance field inits + ctor body
  const ctorParts = [];
  for (const [nm, f] of ci.fields) {
    if (f.static) continue;
    let init;
    cv.scopes = [new Map()];
    if (f.init) {
      if (f.init[0].v === '{') init = cv.arrayInit(f.init, 0, f.init.length - 1, f.base);
      else init = cv.coerce(cv.expr(f.init, 0, f.init.length), f.kind);
    } else {
      // no initialiser: Java leaves what the superclass constructor set through an overridden method (initParams())
      ctorParts.push(`if (this.${cv.fieldName(nm)} === undefined) this.${cv.fieldName(nm)} = ${defaultValue(f.kind)};`);
      continue;
    }
    ctorParts.push(`this.${cv.fieldName(nm)} = ${init};`);
  }
  let ctorParams = [];
  if (ci.ctors && ci.ctors.length > 1) {
    if (!isInner) throw new Fail('overloaded ctor');
    // one JS constructor; each Java constructor body runs for its argument count
    const branches = ci.ctors.map(c => {
      let body = c.body;
      if (body[0] && body[0].v === 'super' && body[1].v === '(') { const e = matchClose(body, 1); body = body.slice(e + 2); }
      if (body[0] && body[0].v === 'this' && body[1].v === '(') throw new Fail('this() ctor');
      cv.scopes = [];
      const code = cv.block(body, c.params);
      return `if (__a.length === ${c.params.length}) { ${c.params.map((p, i) => `let ${p.name} = __a[${i}];`).join(' ')} ${code} }`;
    });
    ctorParts.push(branches.join(' else '));
    ci.__multiCtor = true;
  } else if (ci.ctor) {
    if (ci.ctor.params.length && !isInner) throw new Fail('ctor params');
    ctorParams = ci.ctor.params;
    // strip explicit super(); call
    let body = ci.ctor.body;
    if (body[0] && body[0].v === 'super' && body[1].v === '(') { const e = matchClose(body, 1); body = body.slice(e + 2); }
    if (body[0] && body[0].v === 'this' && body[1].v === '(') throw new Fail('this() ctor');
    ctorParts.push(cv.block(body, ctorParams));
  }
  if (isInner) {
    const baseInner = baseName && all.get(baseName) && all.get(baseName).outer;
    const outerArg = ci.isStatic ? [] : ['__o'];
    const sup = baseName ? (baseInner && !all.get(baseName).isStatic ? 'super(__o); ' : 'super(); ') : '';
    const plist = ci.__multiCtor ? [...outerArg, '...__a'] : [...outerArg, ...ctorParams.map(p => p.name)];
    lines.push(`  constructor(${plist.join(', ')}) { ${sup}${ci.isStatic ? '' : 'this.__o = __o; '}${ctorParts.join(' ')} }`);
  } else lines.push(`  constructor() { super(); ${ctorParts.join(' ')} }`);
  // param type metadata from getParameterValues + field kinds
  for (const [nm, m] of ci.methods) {
    cv.scopes = [];
    const params = m.params.map(p => p.name).join(', ');
    const body = cv.block(m.body, m.params);
    lines.push(`  ${m.static ? 'static ' : ''}${nm}(${params}) { ${body} }`);
  }
  // overloads called from outside (other classes, the runtime): dispatch on argument count / number-ness
  for (const [nm, list] of ci.overloads || []) {
    const isNumKind = (k) => isIntKind(k) || k === 'dbl' || k === 'bool';
    const test = list.map((m, i) => {
      const conds = [`a.length === ${m.params.length}`, ...m.params.map((p, q) => isNumKind(p.kind) ? `typeof a[${q}] !== 'object'` : `typeof a[${q}] === 'object'`)];
      return `if (${conds.join(' && ')}) return ${m.static ? ci.name : 'this'}.${nm}$${i}(...a);`;
    }).join(' ');
    const anyStatic = list.some(m => m.static);
    if (anyStatic) lines.push(`  static ${nm}(...a) { ${list.map((m, i) => m.static ? `if (a.length === ${m.params.length}${m.params.map((p, q) => isNumKind(p.kind) ? ` && typeof a[${q}] !== 'object'` : ` && typeof a[${q}] === 'object'`).join('')}) return ${ci.name}.${nm}$${i}(...a);` : '').join(' ')} throw new Error('no overload ${nm}'); }`);
    if (list.some(m => !m.static)) lines.push(`  ${nm}(...a) { ${test} throw new Error('no overload ${nm}'); }`);
  }
  // parameter kinds (int vs double) from getParameterValues() return expression
  const gpv = ci.methods.get('getParameterValues');
  if (gpv) {
    const b = gpv.body;
    const ni = b.findIndex((t, q) => t.v === 'new' && b[q + 1] && b[q + 1].v === 'Object');
    if (ni >= 0) {
      let q = ni; while (b[q].v !== '{') q++;
      const e = matchClose(b, q);
      cv.scopes = [new Map()];
      const kinds = [];
      let s = q + 1, d = 0;
      for (let k = q + 1; k <= e; k++) {
        const v = b[k].v;
        if (k === e || (v === ',' && d === 0)) { if (k > s) { try { kinds.push(isIntKind(cv.expr(b, s, k).kind) ? 'i' : 'd'); } catch (err) { kinds.push('d'); } } s = k + 1; continue; }
        if (b[k].t === 'op') { if (v === '(' || v === '[' || v === '{') d++; else if (v === ')' || v === ']' || v === '}') d--; }
      }
      lines.push(`  static get __paramKinds() { return ${JSON.stringify(kinds.join(''))}; }`);
    }
  }
  lines.push('}');
  // static fields
  for (const [nm, f] of ci.fields) {
    if (!f.static) continue;
    cv.scopes = [new Map()];
    let init;
    if (f.init) {
      if (f.init[0].v === '{') init = cv.arrayInit(f.init, 0, f.init.length - 1, f.base);
      else init = cv.expr(f.init, 0, f.init.length).code;
    } else init = defaultValue(f.kind);
    lines.push(`${ci.name}.${nm} = ${init};`);
  }
  return lines.join('\n');
}

// --------------------------------------------------------------------------- main
// source rewrites before parsing (variation build): static imports and fully-qualified names
const MATH_NAMES = ['abs', 'sqrt', 'pow', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'exp', 'log', 'log10', 'sinh', 'cosh', 'tanh', 'floor', 'ceil', 'round', 'rint', 'max', 'min', 'hypot', 'cbrt', 'signum', 'toRadians', 'toDegrees', 'IEEEremainder', 'expm1', 'log1p'];
function prepJava(src) {
  // other libraries' Complex classes get their own names in javalib.js
  if (/^import\s+hehl\.gl\.Complex\s*;/m.test(src)) src = src.replace(/\bComplex\b/g, 'HehlComplex').replace(/\bMsg\b/g, 'HehlMsg');
  if (/^import\s+org\.nfunk\.jep\.type\.Complex\s*;/m.test(src)) src = src.replace(/\bComplex\b/g, 'JepComplex');
  const owners = { Math: 'Math', StrictMath: 'Math', Tools: 'Tools', FastMath: 'FastMath' };
  for (const m of [...src.matchAll(/^import\s+static\s+([\w.]+)\.(\w+|\*)\s*;/gm)]) {
    const cls = m[1].split('.').pop(), name = m[2];
    if (cls === 'MathLib') continue; // MathLib.* is the default scope
    const owner = owners[cls] || cls;
    const names = name === '*' ? (cls === 'Math' || cls === 'StrictMath' || cls === 'FastMath' ? [...MATH_NAMES, 'PI', 'E'] : []) : [name];
    const body0 = src.indexOf('class ');
    let head = src.slice(0, body0), body = src.slice(body0);
    for (const n of names) {
      // a bare use (not a member access, not a declaration of the same name)
      body = body.replace(new RegExp('(^|[^.\\w$])' + n + '(?=\\s*\\(|\\b)', 'g'), (mm, pre, off, str) => {
        const after = str.slice(off + mm.length);
        if (/^\s*\(/.test(after) || /^(PI|E)$/.test(n)) return pre + owner + '.' + n;
        return mm;
      });
    }
    src = head + body;
  }
  src = src.replace(/^\s*import\s+static\s+(?!org\.jwildfire\.base\.mathlib\.MathLib)[^;]+;/gm, '');
  src = src.replace(/\bnew\s+(\w+)\s*<[^()]*?>\s*\(/g, 'new $1('); // new HashMap<K, V>() -> new HashMap()
  src = src.replace(/\bvar\b/g, 'var_'); // 'var' as a variable name (no variation uses Java 10 'var' declarations)
  src = src.replace(/\bcern\.jet\.math\.Arithmetic\b/g, 'Arithmetic');
  return src.replace(/\b(?:java\.(?:lang|util)|odk\.lang|org\.jwildfire\.base\.mathlib)\.(Math|StrictMath|Random|FastMath|Complex|Arrays)\b/g, '$1');
}

// nested classes get full names (Outer$Inner), an outer link, and are known to the translator
function registerInner(ci, all) {
  for (const ic of ci.innerClasses || []) {
    ic.name = ci.name + '$' + ic.shortName;
    ic.outer = ci;
    all.set(ic.name, ic);
    registerInner(ic, all);
  }
}
// an inner class's "extends Iterator" names a sibling or an inner class of the outer's base classes
function resolveInnerBases(all) {
  for (const ic of all.values()) {
    if (!ic.outer || !ic.base || all.has(ic.base)) continue;
    for (let c = ic.outer; c; c = all.get(c.base)) {
      const hit = (c.innerClasses || []).find(x => x.shortName === ic.base);
      if (hit) { ic.base = hit.name; break; }
    }
  }
}
// the inner classes of a class, base classes first
function innerOrder(ci, all) {
  const list = [], seen = new Set();
  const visit = (ic) => { if (seen.has(ic)) return; seen.add(ic); const b = all.get(ic.base); if (b && b.outer === ci) visit(b); list.push(ic); for (const x of ic.innerClasses || []) visit(x); };
  for (const ic of ci.innerClasses || []) visit(ic);
  return list;
}

function main() {
  if (process.env.JWF2JS_LENIENT) Conv.prototype.scriptMode = true;
  const [outFile, ...files] = process.argv.slice(2);
  const all = new Map();
  const srcInfo = new Map();
  const failed = [];
  for (const f of files) {
    try {
      let src = fs.readFileSync(f, 'utf8');
      src = prepJava(src);
      const toks = tokenize(src);
      const ci = parseClass(toks, f);
      // author/credit lines from the header comment (after license)
      const hdr = [];
      const m = src.match(/\/\*[\s\S]*?\*\//g) || [];
      for (const c of m.slice(1, 3)) {
        for (const line of c.split('\n')) {
          const l = line.replace(/^\s*\/?\*+\/?\s?/, '').trim();
          if (/author|by |http|ported|credit|written|original|based/i.test(l) && l.length < 160) hdr.push(l);
        }
      }
      for (const line of src.split('\n')) {
        const mm = line.match(/^\s*\/\/\s*(.*(?:author|by |http|ported|credit|written|original|based).*)$/i);
        if (mm && mm[1].length < 160 && hdr.length < 6) hdr.push(mm[1].trim());
      }
      srcInfo.set(ci.name, { file: path.basename(f), credits: [...new Set(hdr)].slice(0, 6) });
      all.set(ci.name, ci);
      registerInner(ci, all);
    } catch (e) {
      if (e instanceof Fail) failed.push([path.basename(f), 'parse: ' + e.message]);
      else failed.push([path.basename(f), 'parse-crash: ' + e.message]);
    }
  }
  // order by inheritance
  const ordered = [];
  const seen = new Set();
  const visit = (n) => {
    if (seen.has(n)) return; seen.add(n);
    const ci = all.get(n);
    if (ci.base && all.has(ci.base)) visit(ci.base);
    ordered.push(ci);
  };
  resolveInnerBases(all);
  for (const n of all.keys()) if (!all.get(n).outer) visit(n);
  const blocks = [];
  const okNames = new Set();
  for (const ci of ordered) {
    if (ci.base && !['VariationFunc', 'SimpleVariationFunc'].includes(ci.base) && !okNames.has(ci.base)) { failed.push([srcInfo.get(ci.name).file, 'base not translated: ' + ci.base]); continue; }
    try {
      let code = emitClass(ci, all);
      for (const ic of innerOrder(ci, all)) code += '\n' + emitClass(ic, all);
      const info = srcInfo.get(ci.name);
      blocks.push({ name: ci.name, abstract: ci.isAbstract, code, info });
      okNames.add(ci.name);
    } catch (e) {
      if (e instanceof Fail) failed.push([srcInfo.get(ci.name).file, 'emit: ' + e.message]);
      else failed.push([srcInfo.get(ci.name).file, 'emit-crash: ' + e.stack.split('\n').slice(0, 2).join(' ')]);
    }
  }
  let out = `// GENERATED by tools/jwf2js.mjs from JWildfire variation sources.\n// JWildfire (C) Andreas Maschke and contributors, GNU LGPL 2.1 or later.\n// Each class below is a mechanical translation of the named Java file; see the credits comment above it.\n/* eslint-disable */\n`;
  out += `import { VariationFunc, SimpleVariationFunc, XYZPoint, DoubleWrapperWF, MathLib, JMath, Tools, Double, Integer, Float, Long, System, __toInt, __toLong, __newArr, __strEq } from './varbase.js';\n`;
  out += `import { Complex, HehlComplex, HehlMsg, JepComplex, Arithmetic, Random, ArrayList, List, LinkedList, Vector, HashMap, LinkedHashMap, ConcurrentHashMap, TreeMap, HashSet, Arrays, Collections, FastMath } from './javalib.js';\n`;
  out += `const { sinAndCos, sin, cos, tan, sqrt, sqr, atan2, atan, acos, asin, exp, log, log10, pow, floor, round, rint, trunc, frac, fmod, fabs, iabs, sign, min, max, iMin, iMax, sinh, cosh, tanh, acosh, erf, lgamma, M_PI, M_PI_2, M_PI_4, M_1_PI, M_2_PI, M_2PI, M_1_2PI, M_SQRT2, M_E, M_LOG2E, C_255, EPSILON, SMALL_EPSILON, TRUE, FALSE } = MathLib;\n`;
  out += `export const CLASSES = {};\n`;
  for (const b of blocks) {
    out += `\n// ---- ${b.info.file}${b.info.credits.length ? '\n// ' + b.info.credits.join('\n// ') : ''}\n${b.code}\nCLASSES.${b.name} = ${b.name};${b.abstract ? ` ${b.name}.__abstract = true;` : ''}\n`;
  }
  // classes are declared at module top-level; names are unique Java class names
  fs.writeFileSync(outFile, out);
  fs.writeFileSync(outFile + '.failed.json', JSON.stringify(failed, null, 1));
  console.error(`translated ${blocks.length}, failed ${failed.length}`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
export { tokenize, parseClass, Conv, emitClass, Fail, matchClose, ClassInfo, registerInner, resolveInnerBases, innerOrder };
