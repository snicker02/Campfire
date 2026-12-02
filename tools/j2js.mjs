#!/usr/bin/env node
// j2js.mjs — a typed Java -> JavaScript translator for self-contained JWildfire variation sources written in
// the Java 1.4 dialect JWildfire's custom_wf_full accepts (no generics, no autoboxing, no lambdas).
//
//   node tools/j2js.mjs out.js A.java B.java ...
//
// Unlike jwf2js.mjs (which translates JWildfire's own variations token by token), this one parses the
// source into a syntax tree and gives every expression its Java type, so the JavaScript keeps Java's
// semantics: int arithmetic wraps at 32 bits, long arithmetic is exact 64-bit (BigInt), char is a
// UTF-16 code unit, integer division by zero throws, String + x formats x as Java does, and so on.
// Runtime helpers live in engine/variations/j2jsrt.js. Anything the translator doesn't know is an error.
import fs from 'fs';
import path from 'path';
import { MathLib as RT_MATHLIB } from '../engine/variations/varbase.js';

class JErr extends Error {}
const fail = (msg, node) => { throw new JErr(msg + (node && node.line ? ' (line ' + node.line + ')' : '')); };

// ============================================================================================ lexer
const KEYWORDS = new Set(('abstract assert boolean break byte case catch char class const continue default do double else enum ' +
  'extends final finally float for goto if implements import instanceof int interface long native new package private ' +
  'protected public return short static strictfp super switch synchronized this throw throws transient try void volatile ' +
  'while true false null').split(' '));
const OPS = ['>>>=', '<<=', '>>=', '>>>', '...', '->', '::', '++', '--', '&&', '||', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=',
  '%=', '&=', '|=', '^=', '<<', '>>', '(', ')', '[', ']', '{', '}', ';', ',', '.', '@', '=', '>', '<', '!', '~', '?', ':', '+', '-',
  '*', '/', '&', '|', '^', '%'];

function unescapeJava(body, line) {
  let out = '';
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c !== '\\') { out += c; continue; }
    const n = body[++i];
    if (n === 'n') out += '\n'; else if (n === 't') out += '\t'; else if (n === 'r') out += '\r'; else if (n === 'b') out += '\b';
    else if (n === 'f') out += '\f'; else if (n === '"') out += '"'; else if (n === "'") out += "'"; else if (n === '\\') out += '\\';
    else if (n === 'u') { let j = i; while (body[j] === 'u') j++; out += String.fromCharCode(parseInt(body.slice(j, j + 4), 16)); i = j + 3; }
    else if (n >= '0' && n <= '7') { let j = i, s = ''; while (j < body.length && s.length < 3 && body[j] >= '0' && body[j] <= '7') s += body[j++]; out += String.fromCharCode(parseInt(s, 8)); i = j - 1; }
    else fail('bad escape \\' + n, { line });
  }
  return out;
}

function lex(src) {
  const toks = [];
  let i = 0, line = 1;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r' || c === '\f') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); for (let k = i; k < e; k++) if (src[k] === '\n') line++; i = e + 2; continue; }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i + 1; while (j < n && /[A-Za-z0-9_$]/.test(src[j])) j++;
      const v = src.slice(i, j);
      toks.push({ t: KEYWORDS.has(v) ? 'kw' : 'id', v, line }); i = j; continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1]))) {
      let j = i;
      if (c === '0' && /[xX]/.test(src[i + 1])) { j = i + 2; while (/[0-9a-fA-F_]/.test(src[j])) j++; if (/[lL]/.test(src[j])) j++; }
      else {
        while (/[0-9_]/.test(src[j])) j++;
        if (src[j] === '.' && /[0-9]/.test(src[j + 1] || '')) { j++; while (/[0-9_]/.test(src[j])) j++; }
        else if (src[j] === '.' && !/[A-Za-z_]/.test(src[j + 1] || '')) j++;
        // 1.e-6, 2.f, 3.d (a trailing dot before an exponent or a type suffix)
        else if (src[j] === '.' && (/[eE]/.test(src[j + 1] || '') && /[0-9+-]/.test(src[j + 2] || '') || /[fFdD]/.test(src[j + 1] || '') && !/[A-Za-z0-9_]/.test(src[j + 2] || ''))) j++;
        if (/[eE]/.test(src[j])) { j++; if (/[+-]/.test(src[j])) j++; while (/[0-9]/.test(src[j])) j++; }
        if (/[lLfFdD]/.test(src[j])) j++;
      }
      toks.push({ t: 'num', v: src.slice(i, j), line }); i = j; continue;
    }
    if (c === '"') {
      let j = i + 1; while (src[j] !== '"') { if (src[j] === '\\') j++; j++; }
      toks.push({ t: 'str', v: unescapeJava(src.slice(i + 1, j), line), line }); i = j + 1; continue;
    }
    if (c === "'") {
      let j = i + 1; while (src[j] !== "'") { if (src[j] === '\\') j++; j++; }
      const s = unescapeJava(src.slice(i + 1, j), line);
      if (s.length !== 1) fail('bad char literal', { line });
      toks.push({ t: 'chr', v: s.charCodeAt(0), line }); i = j + 1; continue;
    }
    const op = OPS.find(o => src.startsWith(o, i));
    if (!op) fail('unexpected character ' + c, { line });
    toks.push({ t: 'op', v: op, line }); i += op.length;
  }
  toks.push({ t: 'eof', v: '<eof>', line });
  return toks;
}

// ============================================================================================ parser
const PRIM = new Set(['int', 'long', 'double', 'float', 'boolean', 'char', 'short', 'byte', 'void']);
const MODS = new Set(['public', 'private', 'protected', 'static', 'final', 'transient', 'volatile', 'abstract', 'synchronized', 'native', 'strictfp']);

class Parser {
  constructor(toks, file) { this.toks = toks; this.p = 0; this.file = file; }
  get cur() { return this.toks[this.p]; }
  peek(k = 0) { return this.toks[this.p + k]; }
  is(v, k = 0) { const t = this.toks[this.p + k]; return t && (t.t === 'op' || t.t === 'kw') && t.v === v; }
  eat(v) { if (!this.is(v)) fail('expected ' + v + ' got ' + this.cur.v, this.cur); return this.toks[this.p++]; }
  accept(v) { if (this.is(v)) { this.p++; return true; } return false; }
  ident() { const t = this.cur; if (t.t !== 'id') fail('expected identifier, got ' + t.v, t); this.p++; return t.v; }

  skipAnnotations() { while (this.is('@') && !(this.peek(1).v === 'interface')) { this.p++; this.qualName(); if (this.is('(')) this.skipParens(); } }
  skipParens() { let d = 0; do { if (this.is('(')) d++; else if (this.is(')')) d--; this.p++; } while (d > 0); }
  qualName() { let n = this.ident(); while (this.is('.') && this.peek(1).t === 'id') { this.p++; n += '.' + this.ident(); } return n; }
  modifiers() { const m = new Set(); for (;;) { this.skipAnnotations(); const t = this.cur; if (t.t === 'kw' && MODS.has(t.v)) { m.add(t.v); this.p++; } else break; } return m; }

  // Type := (prim | QualName [TypeArgs] ('.' Ident [TypeArgs])*) ('[' ']')*
  tryType() {
    const save = this.p, t = this.cur;
    let name, args;
    if (t.t === 'kw' && PRIM.has(t.v)) { name = t.v; this.p++; }
    else if (t.t === 'id') {
      name = this.qualName();
      if (this.is('<')) { args = this.tryTypeArgs(); if (!args) { this.p = save; return null; } }
      // Map.Entry<K, V> etc.: Outer<..>.Inner is not used; Outer.Inner<..> is
      while (args && this.is('.') && this.peek(1).t === 'id') { this.p++; name += '.' + this.ident(); if (this.is('<')) { args = this.tryTypeArgs(); if (!args) { this.p = save; return null; } } }
    }
    else return null;
    let dims = 0;
    while (this.is('[') && this.is(']', 1)) { this.p += 2; dims++; }
    const ty = { name, dims };
    if (args && args.length) ty.args = args;
    return ty;
  }
  // '<' (Type | '?' [(extends | super) Type]) (',' ...)* '>'  or the diamond '<>'; null (position unchanged) if not type arguments
  tryTypeArgs() {
    const save = this.p;
    this.eat('<');
    const args = [];
    if (this.accept('>')) return args;
    for (;;) {
      let ty;
      if (this.accept('?')) { ty = { name: 'Object', dims: 0 }; if (this.accept('extends')) ty = this.tryType(); else if (this.accept('super')) this.tryType(); }
      else ty = this.tryType();
      if (!ty) { this.undoSplits(save); this.p = save; return null; }
      args.push(ty);
      if (this.accept(',')) continue;
      if (this.accept('>')) return args;
      // List<List<X>>: split the shift token '>>' ('>>>') into '>' + '>' ('>>'), undone if this parse fails
      const t = this.cur;
      if (t && t.t === 'op' && (t.v === '>>' || t.v === '>>>')) {
        this.toks.splice(this.p, 1, { ...t, v: '>' }, { ...t, v: t.v.slice(1) });
        (this.splits || (this.splits = [])).push(this.p);
        this.p++;
        return args;
      }
      this.undoSplits(save);
      this.p = save; return null;
    }
  }
  undoSplits(from) {
    while (this.splits && this.splits.length && this.splits[this.splits.length - 1] >= from) {
      const i = this.splits.pop();
      this.toks.splice(i, 2, { ...this.toks[i], v: '>' + this.toks[i + 1].v });
    }
  }
  type() { const ty = this.tryType(); if (!ty) fail('expected type', this.cur); return ty; }

  compilationUnit() {
    const classes = [];
    const staticImports = [];
    const unit = { pkg: '', imports: [] };
    while (this.cur.t !== 'eof') {
      if (this.is('import') && this.toks[this.p + 1] && this.toks[this.p + 1].v === 'static') {
        // import static a.b.Cls.member;  /  import static a.b.Cls.*;
        const parts = []; this.p += 2;
        while (!this.is(';')) { if (this.cur.v !== '.') parts.push(this.cur.v); this.p++; }
        this.p++;
        staticImports.push({ cls: parts[parts.length - 2], member: parts[parts.length - 1] });
        continue;
      }
      if (this.is('package') || this.is('import')) {
        const kw = this.cur.v; let full = ''; this.p++;
        while (!this.is(';')) { full += this.cur.v; this.p++; }
        this.p++;
        if (kw === 'package') unit.pkg = full; else unit.imports.push(full);
        continue;
      }
      if (this.accept(';')) continue;
      const mods = this.modifiers();
      if (this.is('class') || this.is('interface') || this.is('enum')) classes.push(this.classDecl(mods, null));
      else fail('expected class', this.cur);
    }
    for (const c of classes) { c.staticImports = staticImports; c.unit = unit; }
    return classes;
  }

  classDecl(mods, outer) {
    const kind = this.cur.v;
    const line = this.eat(kind).line;
    const name = this.ident();
    if (this.is('<')) fail('generic classes are not supported', this.cur);
    let ext = null; const impl = [];
    const typeName = () => { const ty = this.type(); return ty.name; };
    if (kind === 'interface') { if (this.accept('extends')) do impl.push(typeName()); while (this.accept(',')); }
    else {
      if (this.accept('extends')) ext = typeName();
      if (this.accept('implements')) { do impl.push(typeName()); while (this.accept(',')); }
    }
    const cls = { kind, name, mods, ext, impl, outer, line, fields: [], methods: [], ctors: [], inits: [], inner: [], consts: [] };
    if (kind === 'interface') cls.mods.add('static');
    if (kind === 'enum') { cls.mods.add('static'); this.enumBody(cls); } else this.classBody(cls);
    return cls;
  }
  // enum constants, then (after ';') an ordinary class body
  enumBody(cls) {
    this.eat('{');
    while (this.cur.t === 'id') {
      this.skipAnnotations();
      const line = this.cur.line;
      const name = this.ident();
      const args = this.is('(') ? this.args() : [];
      if (this.is('{')) fail('enum constants with a class body are not supported', this.cur);
      cls.consts.push({ name, args, line });
      if (!this.accept(',')) break;
    }
    if (this.accept('}')) return;
    this.eat(';');
    this.p--; this.toks[this.p] = { ...this.toks[this.p], t: 'op', v: '{' }; // the rest is a class body
    this.classBody(cls);
  }

  classBody(cls) {
    this.eat('{');
    while (!this.accept('}')) {
      if (this.accept(';')) continue;
      const line = this.cur.line;
      if (this.is('static') && this.is('{', 1)) { this.p++; cls.inits.push({ static: true, body: this.block(), line }); continue; }
      if (this.is('{')) { cls.inits.push({ static: false, body: this.block(), line }); continue; }
      const mods = this.modifiers();
      if (this.is('class') || this.is('interface') || this.is('enum')) { const ic = this.classDecl(mods, cls); cls.inner.push(ic); continue; }
      if (this.is('<')) fail('generic methods are not supported', this.cur);
      if (cls.kind === 'interface' && this.is('default')) fail('default methods are not supported', this.cur);
      // constructor?
      if (this.cur.t === 'id' && this.cur.v === cls.name && this.is('(', 1)) {
        this.p++;
        const params = this.params();
        if (this.accept('throws')) { do this.qualName(); while (this.accept(',')); }
        cls.ctors.push({ kind: 'ctor', mods, params, body: this.block(), line });
        continue;
      }
      const type = this.type();
      const name = this.ident();
      if (this.is('(')) {
        const params = this.params();
        let dims = 0; while (this.is('[')) { this.eat('['); this.eat(']'); dims++; }
        if (this.accept('throws')) { do this.qualName(); while (this.accept(',')); }
        const body = this.accept(';') ? null : this.block();
        cls.methods.push({ kind: 'method', mods, ret: { ...type, dims: type.dims + dims }, name, params, body, line });
        continue;
      }
      // fields
      let fname = name;
      for (;;) {
        let dims = type.dims; while (this.is('[')) { this.eat('['); this.eat(']'); dims++; }
        const ftype = { ...type, dims };
        if (cls.kind === 'interface') mods.add('static');
        let init = null;
        if (this.accept('=')) init = this.is('{') ? this.arrayInit() : this.expr();
        cls.fields.push({ kind: 'field', mods, type: ftype, name: fname, init, line });
        if (this.accept(',')) { fname = this.ident(); continue; }
        this.eat(';'); break;
      }
    }
  }

  params() {
    this.eat('(');
    const ps = [];
    if (!this.is(')')) {
      do {
        this.modifiers();
        const ty = this.type();
        if (this.is('...')) fail('varargs are not supported', this.cur);
        const name = this.ident();
        let dims = ty.dims; while (this.is('[')) { this.eat('['); this.eat(']'); dims++; }
        ps.push({ name, type: { ...ty, dims } });
      } while (this.accept(','));
    }
    this.eat(')');
    return ps;
  }

  arrayInit() {
    const line = this.eat('{').line;
    const items = [];
    while (!this.is('}')) {
      items.push(this.is('{') ? this.arrayInit() : this.expr());
      if (!this.accept(',')) break;
    }
    this.eat('}');
    return { k: 'arrayInit', items, line };
  }

  // ---------------------------------------------------------------- statements
  block() {
    const line = this.eat('{').line;
    const stmts = [];
    while (!this.accept('}')) stmts.push(this.stmt());
    return { k: 'block', stmts, line };
  }

  isLocalDecl() {
    // [final] Type ident ...
    const save = this.p;
    this.modifiers();
    const ty = this.tryType();
    const ok = ty && this.cur.t === 'id' && (this.is('=', 1) || this.is(';', 1) || this.is(',', 1) || this.is('[', 1) || this.is(':', 1));
    this.p = save;
    return ok;
  }

  localDecl() {
    const line = this.cur.line;
    this.modifiers();
    const type = this.type();
    const decls = [];
    do {
      const name = this.ident();
      let dims = type.dims; while (this.is('[')) { this.eat('['); this.eat(']'); dims++; }
      let init = null;
      if (this.accept('=')) init = this.is('{') ? this.arrayInit() : this.expr();
      decls.push({ name, type: { ...type, dims }, init });
    } while (this.accept(','));
    return { k: 'local', decls, line };
  }

  stmt() {
    const t = this.cur, line = t.line;
    if (this.is('{')) return this.block();
    if (this.accept(';')) return { k: 'empty', line };
    if (t.t === 'id' && this.is(':', 1)) { this.p += 2; return { k: 'label', label: t.v, body: this.stmt(), line }; }
    if (t.t === 'kw') {
      switch (t.v) {
        case 'if': {
          this.p++; this.eat('('); const cond = this.expr(); this.eat(')');
          const then = this.stmt(); const els = this.accept('else') ? this.stmt() : null;
          return { k: 'if', cond, then, els, line };
        }
        case 'while': { this.p++; this.eat('('); const cond = this.expr(); this.eat(')'); return { k: 'while', cond, body: this.stmt(), line }; }
        case 'do': { this.p++; const body = this.stmt(); this.eat('while'); this.eat('('); const cond = this.expr(); this.eat(')'); this.eat(';'); return { k: 'do', cond, body, line }; }
        case 'for': {
          this.p++; this.eat('(');
          // for-each?
          if (this.isLocalDecl()) {
            const save = this.p;
            this.modifiers(); const ty = this.type(); const nm = this.ident();
            if (this.accept(':')) { const iter = this.expr(); this.eat(')'); return { k: 'foreach', type: ty, name: nm, iter, body: this.stmt(), line }; }
            this.p = save;
          }
          let init = null;
          if (!this.is(';')) {
            if (this.isLocalDecl()) init = this.localDecl();
            else { const es = []; do es.push(this.expr()); while (this.accept(',')); init = { k: 'exprs', exprs: es, line }; }
          }
          this.eat(';');
          const cond = this.is(';') ? null : this.expr();
          this.eat(';');
          const upd = [];
          if (!this.is(')')) do upd.push(this.expr()); while (this.accept(','));
          this.eat(')');
          return { k: 'for', init, cond, upd, body: this.stmt(), line };
        }
        case 'switch': {
          this.p++; this.eat('('); const sel = this.expr(); this.eat(')'); this.eat('{');
          const cases = [];
          while (!this.accept('}')) {
            const labels = [];
            for (;;) {
              if (this.accept('case')) { labels.push(this.expr()); this.eat(':'); }
              else if (this.is('default')) { this.p++; this.eat(':'); labels.push(null); }
              else break;
            }
            const body = [];
            while (!this.is('case') && !this.is('default') && !this.is('}')) body.push(this.stmt());
            cases.push({ labels, body });
          }
          return { k: 'switch', sel, cases, line };
        }
        case 'break': case 'continue': {
          this.p++; let label = null; if (this.cur.t === 'id') label = this.ident(); this.eat(';');
          return { k: t.v, label, line };
        }
        case 'return': { this.p++; const e = this.is(';') ? null : this.expr(); this.eat(';'); return { k: 'return', e, line }; }
        case 'throw': { this.p++; const e = this.expr(); this.eat(';'); return { k: 'throw', e, line }; }
        case 'try': {
          this.p++;
          if (this.is('(')) fail('try-with-resources is not supported', t);
          const body = this.block(); const catches = [];
          while (this.accept('catch')) {
            this.eat('('); this.modifiers(); const types = [this.qualName()]; while (this.accept('|')) types.push(this.qualName());
            const name = this.ident(); this.eat(')');
            catches.push({ types, name, body: this.block() });
          }
          const fin = this.accept('finally') ? this.block() : null;
          return { k: 'try', body, catches, fin, line };
        }
        case 'synchronized': { this.p++; this.eat('('); this.expr(); this.eat(')'); return this.block(); }
        case 'assert': { while (!this.is(';')) this.p++; this.p++; return { k: 'empty', line }; }
        case 'class': fail('local classes are not supported', t);
      }
    }
    if (this.isLocalDecl()) { const d = this.localDecl(); this.eat(';'); return d; }
    const e = this.expr(); this.eat(';');
    return { k: 'expr', e, line };
  }

  // ---------------------------------------------------------------- expressions
  expr() { return this.assign(); }
  assign() {
    const lhs = this.cond();
    const t = this.cur;
    if (t.t === 'op' && ['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=', '>>>='].includes(t.v)) {
      this.p++;
      const rhs = this.is('{') ? this.arrayInit() : this.assign();
      return { k: 'assign', op: t.v, lhs, rhs, line: t.line };
    }
    return lhs;
  }
  cond() {
    const c = this.bin(0);
    if (this.is('?')) { const line = this.eat('?').line; const a = this.assign(); this.eat(':'); const b = this.cond(); return { k: 'cond', c, a, b, line }; }
    return c;
  }
  bin(level) {
    const LEVELS = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>=', 'instanceof'], ['<<', '>>', '>>>'], ['+', '-'], ['*', '/', '%']];
    if (level >= LEVELS.length) return this.unary();
    let l = this.bin(level + 1);
    for (;;) {
      const t = this.cur;
      if (!((t.t === 'op' || t.t === 'kw') && LEVELS[level].includes(t.v))) return l;
      this.p++;
      if (t.v === 'instanceof') { const ty = this.type(); l = { k: 'instanceof', e: l, type: ty, line: t.line }; continue; }
      const r = this.bin(level + 1);
      l = { k: 'bin', op: t.v, l, r, line: t.line };
    }
  }
  unary() {
    const t = this.cur;
    if (t.t === 'op' && (t.v === '+' || t.v === '-' || t.v === '!' || t.v === '~')) {
      this.p++;
      // fold -literal so that -2147483648 and -9223372036854775808L work
      if (t.v === '-' && this.cur.t === 'num') { const n = this.cur; this.p++; return this.postfix({ k: 'lit', num: '-' + n.v, line: n.line }); }
      return { k: 'unary', op: t.v, e: this.unary(), line: t.line };
    }
    if (t.t === 'op' && (t.v === '++' || t.v === '--')) { this.p++; return { k: 'preinc', op: t.v, e: this.unary(), line: t.line }; }
    if (this.is('(')) {
      // cast?
      const save = this.p; this.p++;
      const ty = this.tryType();
      if (ty && this.is(')')) {
        this.p++;
        const isPrim = PRIM.has(ty.name) && ty.dims === 0;
        const n = this.cur;
        const startsOperand = n.t === 'id' || n.t === 'num' || n.t === 'str' || n.t === 'chr' || (n.t === 'kw' && ['this', 'new', 'true', 'false', 'null', 'super'].includes(n.v) || (n.t === 'kw' && PRIM.has(n.v))) ||
          (n.t === 'op' && (n.v === '(' || n.v === '!' || n.v === '~'));
        if (isPrim && (startsOperand || (n.t === 'op' && (n.v === '-' || n.v === '+' || n.v === '++' || n.v === '--')))) return { k: 'cast', type: ty, e: this.unary(), line: t.line };
        if (!isPrim && startsOperand) return { k: 'cast', type: ty, e: this.unary(), line: t.line };
      }
      this.p = save;
    }
    return this.postfix(this.primary());
  }
  primary() {
    const t = this.cur, line = t.line;
    if (t.t === 'num') { this.p++; return { k: 'lit', num: t.v, line }; }
    if (t.t === 'str') { this.p++; return { k: 'lit', str: t.v, line }; }
    if (t.t === 'chr') { this.p++; return { k: 'lit', chr: t.v, line }; }
    if (t.t === 'kw') {
      if (t.v === 'true' || t.v === 'false') { this.p++; return { k: 'lit', bool: t.v === 'true', line }; }
      if (t.v === 'null') { this.p++; return { k: 'lit', nul: true, line }; }
      if (t.v === 'this') { this.p++; return { k: 'this', line }; }
      if (t.v === 'super') { this.p++; return { k: 'super', line }; }
      if (t.v === 'new') return this.newExpr();
      if (PRIM.has(t.v)) { // int.class etc. not supported
        fail('unexpected ' + t.v, t);
      }
    }
    // a lambda: x -> body, (x, y) -> body (body: an expression or a block); typed where it's used (see lambdaFn)
    const lambdaBody = () => this.is('{') ? { block: this.block() } : { expr: this.expr() };
    if (t.t === 'id' && this.toks[this.p + 1] && this.toks[this.p + 1].v === '->') { this.p += 2; return { k: 'lambda', params: [t.v], ...lambdaBody(), line }; }
    if (this.is('(')) {
      let q = this.p + 1; const ps = [];
      while (this.toks[q] && this.toks[q].t === 'id' && this.toks[q + 1] && (this.toks[q + 1].v === ',' || this.toks[q + 1].v === ')')) { ps.push(this.toks[q].v); q += this.toks[q + 1].v === ',' ? 2 : 1; if (this.toks[q - 1].v === ')' || this.toks[q].v === ')') break; }
      if (this.toks[q] && this.toks[q].v === ')' && this.toks[q + 1] && this.toks[q + 1].v === '->') { this.p = q + 2; return { k: 'lambda', params: ps, ...lambdaBody(), line }; }
      if (this.toks[this.p + 1] && this.toks[this.p + 1].v === ')' && this.toks[this.p + 2] && this.toks[this.p + 2].v === '->') { this.p += 3; return { k: 'lambda', params: [], ...lambdaBody(), line }; }
    }
    if (this.is('(')) { this.p++; const e = this.expr(); this.eat(')'); return { k: 'paren', e, line }; }
    if (t.t === 'id') { this.p++; return { k: 'name', name: t.v, line }; }
    fail('unexpected ' + t.v, t);
  }
  newExpr() {
    const line = this.eat('new').line;
    let name;
    let targs;
    if (this.cur.t === 'kw' && PRIM.has(this.cur.v)) { name = this.cur.v; this.p++; } else { name = this.qualName(); if (this.is('<')) { targs = this.tryTypeArgs(); if (!targs) fail('bad type arguments', this.cur); } }
    if (this.is('[')) {
      const sizes = []; let dims = 0;
      while (this.is('[')) {
        this.eat('[');
        if (this.accept(']')) { dims++; continue; }
        if (dims > sizes.length) fail('bad array creation', this.cur);
        sizes.push(this.expr()); this.eat(']'); dims++;
      }
      if (this.is('{')) { if (sizes.length) fail('bad array creation'); return { k: 'newArrayInit', type: { name, dims }, init: this.arrayInit(), line }; }
      return { k: 'newArray', type: { name, dims }, sizes, line };
    }
    const args = this.args();
    if (this.is('{')) {
      // anonymous class
      const cls = { kind: 'class', name: '', mods: new Set(), ext: name, impl: [], outer: null, line, fields: [], methods: [], ctors: [], inits: [], inner: [], consts: [], anon: true };
      this.classBody(cls);
      return { k: 'anon', type: name, targs, args, cls, line };
    }
    return { k: 'new', type: name, targs, args, line };
  }
  args() {
    this.eat('(');
    const a = [];
    if (!this.is(')')) do a.push(this.expr()); while (this.accept(','));
    this.eat(')');
    return a;
  }
  postfix(e) {
    for (;;) {
      const t = this.cur;
      if (this.is('.')) {
        this.p++;
        if (this.is('new')) fail('inner class creation is not supported', t);
        const name = this.cur.t === 'kw' && this.cur.v === 'class' ? (this.p++, 'class') : this.ident();
        if (this.is('(')) e = { k: 'call', target: e, name, args: this.args(), line: t.line };
        else e = { k: 'field', target: e, name, line: t.line };
        continue;
      }
      if (this.is('(') && (e.k === 'super' || e.k === 'this')) { e = { k: 'ctorCall', which: e.k, args: this.args(), line: e.line }; continue; }
      if (this.is('(') && e.k === 'name') { e = { k: 'call', target: null, name: e.name, args: this.args(), line: e.line }; continue; }
      if (this.is('[')) { this.p++; const idx = this.expr(); this.eat(']'); e = { k: 'index', e, idx, line: t.line }; continue; }
      if (this.is('++') || this.is('--')) { this.p++; e = { k: 'postinc', op: t.v, e, line: t.line }; continue; }
      return e;
    }
  }
}

// ============================================================================================ types
const T = (name, dims = 0) => ({ name, dims });
const INT = T('int'), LONG = T('long'), DOUBLE = T('double'), FLOAT = T('float'), BOOL = T('boolean'), CHAR = T('char'), SHORT = T('short'), BYTE = T('byte');
const VOID = T('void'), NULL = T('null'), STRING = T('String'), OBJECT = T('Object');
const tstr = t => t.name + '[]'.repeat(t.dims);
const isPrim = t => t.dims === 0 && PRIM.has(t.name);
const BOX = { Integer: 'int', Long: 'long', Double: 'double', Float: 'float', Boolean: 'boolean', Character: 'char', Short: 'short', Byte: 'byte' };
const unbox = t => (t.dims === 0 && BOX[t.name]) ? T(BOX[t.name]) : t;
const isNumeric = t => { t = unbox(t); return t.dims === 0 && ['int', 'long', 'double', 'float', 'char', 'short', 'byte'].includes(t.name); };
const isIntegral = t => { t = unbox(t); return t.dims === 0 && ['int', 'long', 'char', 'short', 'byte'].includes(t.name); };
const isIntLike = t => { t = unbox(t); return t.dims === 0 && ['int', 'char', 'short', 'byte'].includes(t.name); };
const isLong = t => { t = unbox(t); return t.dims === 0 && t.name === 'long'; };
const isFloatT = t => { t = unbox(t); return t.dims === 0 && t.name === 'float'; };
const isDoubleLike = t => { t = unbox(t); return t.dims === 0 && (t.name === 'double' || t.name === 'float'); };
const isBool = t => { t = unbox(t); return t.dims === 0 && t.name === 'boolean'; };
const isString = t => t.dims === 0 && (t.name === 'String' || t.name === 'java.lang.String');
const isArray = t => t.dims > 0;
const elemOf = t => T(t.name, t.dims - 1);
function promote(a, b) {
  a = unbox(a); b = unbox(b);
  if (a.name === 'double' || b.name === 'double') return DOUBLE;
  if (a.name === 'float' || b.name === 'float') return FLOAT;
  if (a.name === 'long' || b.name === 'long') return LONG;
  return INT;
}
function normType(t) {
  // java.util.HashMap -> HashMap etc.
  let n = t.name;
  const m = n.match(/^java\.(?:lang|util|util\.regex|util\.zip|io)\.([A-Z]\w*)$/);
  if (m) n = m[1];
  if (n === 'Map.Entry' || n === 'java.util.Map.Entry') n = 'Entry';
  const r = { name: n, dims: t.dims };
  if (t.args) r.args = t.args.map(normType);
  return r;
}
// the type argument i of a parameterised type (Object if raw)
const targ = (t, i) => (t && t.args && t.args[i]) ? t.args[i] : OBJECT;

// ============================================================================================ library typing
// instance methods by receiver class: name -> ret type (or function(argTypes) -> ret)
const LIB_INSTANCE = {
  String: { length: INT, charAt: CHAR, substring: STRING, indexOf: INT, lastIndexOf: INT, startsWith: BOOL, endsWith: BOOL, equals: BOOL,
    equalsIgnoreCase: BOOL, trim: STRING, toLowerCase: STRING, toUpperCase: STRING, split: T('String', 1), replace: STRING, replaceAll: STRING,
    replaceFirst: STRING, contains: BOOL, isEmpty: BOOL, hashCode: INT, compareTo: INT, toCharArray: T('char', 1), matches: BOOL, concat: STRING,
    getBytes: T('byte', 1), toString: STRING, intern: STRING },
  StringBuilder: { append: T('StringBuilder'), toString: STRING, length: INT, setLength: VOID, charAt: CHAR, insert: T('StringBuilder'), reverse: T('StringBuilder'), deleteCharAt: T('StringBuilder'), setCharAt: VOID, indexOf: INT },
  ArrayList: { add: BOOL, get: OBJECT, set: OBJECT, size: INT, remove: OBJECT, clear: VOID, isEmpty: BOOL, contains: BOOL, indexOf: INT, addAll: BOOL, toArray: T('Object', 1), iterator: T('Iterator'), equals: BOOL, hashCode: INT,
    // java.util.Vector's own methods (csk.taprats)
    elements: T('Enumeration'), addElement: VOID, elementAt: OBJECT, removeElement: BOOL, removeElementAt: VOID, setElementAt: VOID, insertElementAt: VOID,
    setSize: VOID, firstElement: OBJECT, lastElement: OBJECT, removeAllElements: VOID },
  HashMap: { put: OBJECT, get: OBJECT, containsKey: BOOL, remove: OBJECT, size: INT, keySet: T('Set'), values: T('Collection'), entrySet: T('Set'), clear: VOID, isEmpty: BOOL },
  Entry: { getKey: OBJECT, getValue: OBJECT, setValue: OBJECT },
  HashSet: { add: BOOL, contains: BOOL, remove: BOOL, size: INT, iterator: T('Iterator'), clear: VOID, isEmpty: BOOL, addAll: BOOL, toArray: T('Object', 1) },
  Set: { iterator: T('Iterator'), size: INT, contains: BOOL, toArray: T('Object', 1), isEmpty: BOOL, add: BOOL, remove: BOOL, clear: VOID, addAll: BOOL },
  Collection: { iterator: T('Iterator'), size: INT, toArray: T('Object', 1), isEmpty: BOOL, contains: BOOL },
  Iterator: { hasNext: BOOL, next: OBJECT },
  Enumeration: { hasMoreElements: BOOL, nextElement: OBJECT },
  URL: { getPath: STRING, toString: STRING, getFile: STRING },
  StringTokenizer: { hasMoreTokens: BOOL, nextToken: STRING, countTokens: INT, hasMoreElements: BOOL, nextElement: OBJECT },
  Random: { nextDouble: DOUBLE, nextInt: INT, nextLong: LONG, nextBoolean: BOOL, nextGaussian: DOUBLE, nextFloat: FLOAT, setSeed: VOID },
  Pattern: { matcher: T('Matcher'), pattern: STRING },
  Matcher: { find: BOOL, group: STRING, start: INT, end: INT, matches: BOOL, lookingAt: BOOL, groupCount: INT },
  Integer: { intValue: INT, longValue: LONG, doubleValue: DOUBLE, equals: BOOL, hashCode: INT, toString: STRING, compareTo: INT },
  Long: { intValue: INT, longValue: LONG, doubleValue: DOUBLE, equals: BOOL, hashCode: INT, toString: STRING, compareTo: INT },
  Double: { intValue: INT, longValue: LONG, doubleValue: DOUBLE, equals: BOOL, hashCode: INT, toString: STRING, compareTo: INT, isNaN: BOOL },
  Boolean: { booleanValue: BOOL, equals: BOOL, toString: STRING },
  Character: { charValue: CHAR, equals: BOOL },
  Object: { equals: BOOL, hashCode: INT, toString: STRING },
  Throwable: { getMessage: STRING, toString: STRING, printStackTrace: VOID },
  // java.math.BigInteger (J.BigInteger over BigInt) and java.awt.Color (J.AwtColor)
  BigInteger: { gcd: T('BigInteger'), add: T('BigInteger'), subtract: T('BigInteger'), multiply: T('BigInteger'), divide: T('BigInteger'), mod: T('BigInteger'), remainder: T('BigInteger'),
    abs: T('BigInteger'), negate: T('BigInteger'), pow: T('BigInteger'), intValue: INT, longValue: LONG, doubleValue: DOUBLE, compareTo: INT, equals: BOOL, toString: STRING, signum: INT },
  Color: { getRed: INT, getGreen: INT, getBlue: INT, getAlpha: INT, getRGB: INT, equals: BOOL },
  Base64Decoder: { decode: T('byte', 1) },
  GZIPInputStream: { read: INT, close: VOID },
  ByteArrayInputStream: { read: INT, close: VOID },
  ByteArrayOutputStream: { write: VOID, toByteArray: T('byte', 1), size: INT, close: VOID },
};
LIB_INSTANCE.StringBuffer = LIB_INSTANCE.StringBuilder;
LIB_INSTANCE.LinkedList = LIB_INSTANCE.ArrayList; LIB_INSTANCE.Vector = LIB_INSTANCE.ArrayList; LIB_INSTANCE.List = LIB_INSTANCE.ArrayList;
LIB_INSTANCE.Map = LIB_INSTANCE.HashMap; LIB_INSTANCE.LinkedHashMap = LIB_INSTANCE.HashMap; LIB_INSTANCE.TreeMap = LIB_INSTANCE.HashMap;
LIB_INSTANCE.LinkedHashSet = LIB_INSTANCE.HashSet;
LIB_INSTANCE.ConcurrentHashMap = LIB_INSTANCE.HashMap;
LIB_INSTANCE.Hashtable = { ...LIB_INSTANCE.HashMap, keys: T('Enumeration'), elements: T('Enumeration'), contains: BOOL };
LIB_INSTANCE.Stack = { ...LIB_INSTANCE.ArrayList, push: OBJECT, pop: OBJECT, peek: OBJECT, empty: BOOL };
for (const e of ['InternalError', 'NoSuchElementException', 'Exception', 'RuntimeException', 'IllegalArgumentException', 'IllegalStateException', 'NumberFormatException', 'ArithmeticException', 'Error'])
  LIB_INSTANCE[e] = LIB_INSTANCE.Throwable;
const EXCEPTIONS = new Set(['Throwable', 'InternalError', 'NoSuchElementException', 'Exception', 'RuntimeException', 'IllegalArgumentException', 'IllegalStateException', 'NumberFormatException',
  'ArithmeticException', 'ArrayIndexOutOfBoundsException', 'IndexOutOfBoundsException', 'NullPointerException', 'UnsupportedOperationException', 'Error']);
const LIB_CLASSES = new Set(['String', 'StringBuilder', 'StringBuffer', 'ArrayList', 'LinkedList', 'Vector', 'List', 'HashMap', 'LinkedHashMap', 'TreeMap', 'Map',
  'HashSet', 'LinkedHashSet', 'Set', 'Collection', 'Iterator', 'Enumeration', 'Hashtable', 'ConcurrentHashMap', 'Stack', 'URL', 'StringTokenizer', 'Stream', 'DoubleStream', 'Entry', 'PrintStream', 'Dimension', 'Random', 'Pattern', 'Matcher', 'Integer', 'Long', 'Double', 'Float', 'Boolean', 'Character',
  'Short', 'Byte', 'Object', 'Base64', 'Locale', 'GZIPInputStream', 'ByteArrayInputStream', 'ByteArrayOutputStream', 'Math', 'StrictMath', 'FastMath', 'System', 'LocalTime', 'ZoneId', 'Arrays', 'Collections', 'Comparator', 'Number', ...EXCEPTIONS,
  // JWildfire
  'MathLib', 'Tools', 'XYZPoint', 'XForm', 'Layer', 'RGBPalette', 'RGBColor', 'BigInteger', 'Color', 'FlameTransformationContext', 'FlameRenderer', 'Flame', 'VariationFunc', 'VariationFuncType', 'RessourceType', 'SupportsGPU']);
// JWildfire objects passed to variations
const JWF_INSTANCE = {
  FlameTransformationContext: { random: (a) => a.length ? INT : DOUBLE, isPreserveZCoordinate: BOOL, isPreview: BOOL, getFrame: INT, getThreadId: INT, getFlameRenderer: T('FlameRenderer') },
  // pContext.getFlameRenderer().getFlame().getWhiteLevel() (the image variations' render palette)
  FlameRenderer: { getFlame: T('Flame') },
  // another variation, typed VariationFunc (PainterlyStyleMutation.setBrushList)
  VariationFunc: { setRessource: VOID, setParameter: VOID, getName: STRING, getParameterNames: T('String', 1), getParameterValues: T('Object', 1) },
  Flame: { getWhiteLevel: DOUBLE, setAntialiasAmount: VOID },
  XForm: new Proxy({}, { get: (o, k) => (/^isHas/.test(k) ? BOOL : /^get\w+Coeff\d\d$/.test(k) ? DOUBLE : ({ getOwner: T('Layer'), getColor: DOUBLE, getColorSymmetry: DOUBLE, getWeight: DOUBLE, getOpacity: DOUBLE })[k]) }),
  Layer: {},
  RGBPalette: { getSize: INT },
  RGBColor: { getRed: INT, getGreen: INT, getBlue: INT },
  XYZPoint: { assign: VOID, clear: VOID, invalidate: VOID, getPrecalcSumsq: DOUBLE, getPrecalcSqrt: DOUBLE, getPrecalcAtan: DOUBLE, getPrecalcAtanYX: DOUBLE, getPrecalcSinA: DOUBLE, getPrecalcCosA: DOUBLE },
};
const XYZ_FIELDS = { x: DOUBLE, y: DOUBLE, z: DOUBLE, color: DOUBLE, material: DOUBLE, doHide: BOOL, rgbColor: BOOL, redColor: DOUBLE, greenColor: DOUBLE, blueColor: DOUBLE,
  modGamma: DOUBLE, modContrast: DOUBLE, modSaturation: DOUBLE, modHue: DOUBLE, receiveOnlyShadows: BOOL };
// methods of VariationFunc (varbase.js) the variations call or override
const BASE_METHODS = {
  limitVal: DOUBLE, limitIntVal: INT, mutateStep: DOUBLE, getParameterNames: T('String', 1), getParameterValues: T('Object', 1), setParameter: VOID,
  getParameterIndex: INT, getParameter: OBJECT, getName: STRING, init: VOID, transform: VOID, getPriority: INT, randomize: VOID, mutate: VOID,
  getRessourceNames: T('String', 1), getRessourceValues: T('byte', 2), setRessource: VOID, getRessourceType: T('RessourceType'), getRessource: T('byte', 1),
  ressourceCanModifyParams: BOOL, dynamicParameterExpansion: BOOL, getParameterAlternativeNames: T('String', 1), initOnce: VOID, invtransform: VOID,
  joinArrays: T('Object', 1),
};
// the arity VariationFunc's callers use for a base method
const BASE_ARITY = { transform: 5, invtransform: 5, init: 4, initOnce: 4, setParameter: 2, getParameter: 1, setRessource: 2, getRessource: 1, getRessourceType: 1, mutate: 1, randomize: 0 };
// base methods that are overridden under the same name (never mangled)
// (getPreFuncType / getPostFuncType: PrePostVariation's GPU split, classes as values)
const DROP_METHODS = new Set(['getVariationTypes', 'getGPUCode', 'getGPUFunctions', 'makeCopy', 'getPreFuncType', 'getPostFuncType']);
// library interfaces a translated class may implement (no effect on the translation)
const LIB_IFACES = new Set(['Enumeration', 'Serializable', 'java.io.Serializable', 'Cloneable', 'SupportsGPU', 'Comparable', 'Runnable', 'SupportsBackground', 'NotDesiredForGPURendering', 'PrePostGPUImplementation', 'PrePostVariation']);
const IO_TYPES = new Set(['Reader', 'Writer', 'StreamTokenizer', 'PrintStream', 'PrintWriter', 'InputStream', 'OutputStream', 'File', 'BufferedReader', 'InputStreamReader']);
const JS_RESERVED = new Set(('arguments await break case catch class const continue debugger default delete do else enum eval export extends false finally for ' +
  'function if implements import in instanceof interface let new null package private protected public return static super switch this throw true try ' +
  'typeof var void while with yield undefined NaN Infinity Object Array Math Number String Boolean BigInt Map Set Error JSON Date RegExp Symbol ' +
  'Float64Array Float32Array Int32Array Int16Array Int8Array Uint16Array BigInt64Array J VariationFunc XYZPoint MathLib Tools JMath constructor').split(' '));
const jsName = n => JS_RESERVED.has(n) ? n + '$' : n;

// ============================================================================================ translator
class ClassInfo {
  constructor(decl, jsname, outer) {
    this.decl = decl; this.name = decl.name; this.js = jsname; this.outer = outer; this.kind = decl.kind || 'class';
    this.isStatic = !outer || decl.mods.has('static') || decl.anon || this.kind !== 'class';
    this.ifaces = []; // translated interfaces this class / interface implements / extends
    this.fields = new Map(); this.methods = new Map(); this.inner = new Map();
    this.superName = decl.ext ? normType({ name: decl.ext, dims: 0 }).name : null;
    this.superInfo = null; // ClassInfo if extending a translated class
  }
}

class Translator {
  constructor() { this.classes = new Map(); /* js name -> ClassInfo */ this.tops = new Map(); /* simple name -> top-level ClassInfos */ this.out = []; this.statics = []; this.uid = 0; }

  addFile(file) {
    const src = fs.readFileSync(file, 'utf8');
    const decls = new Parser(lex(src), file).compilationUnit();
    for (const d of decls) this.register(d, null);
  }
  register(decl, outer) {
    // a top-level class named like a library class (csk.taprats.geometry.Map): its own JS name, and visible only
    // where its package is (see visibleLibShadow)
    let js = outer ? outer.js + '$' + decl.name : LIB_CLASSES.has(decl.name) ? decl.name + '$c' : decl.name;
    // two top-level classes of different packages with one name (csk.taprats' Vertex, the mesh variations' Vertex):
    // the later one's JS name gets its package's last part; a simple name then resolves by package and imports
    if (!outer && this.classes.has(js)) {
      const pkg = (decl.unit && decl.unit.pkg) || '';
      js = js + '$' + (pkg.split('.').pop() || 'p');
      while (this.classes.has(js)) js += '_';
    }
    const ci = new ClassInfo(decl, js, outer);
    if (!outer) { if (!this.tops.has(decl.name)) this.tops.set(decl.name, []); this.tops.get(decl.name).push(ci); }
    if (outer) outer.inner.set(decl.name, ci);
    this.classes.set(js, ci);
    for (const ic of decl.inner) this.register(ic, ci);
    return ci;
  }
  // the library class a simple name comes from through `import static` in ci's file (or null)
  staticImportLib(ci, name, isCall) {
    let top = ci; while (top.outer) top = top.outer;
    for (const imp of top.decl.staticImports || []) {
      if (!LIB_CLASSES.has(imp.cls)) {
        // a translated class (e.g. VoronoiTools): its static field / method of that name
        const uc = this.resolveClass(imp.cls, ci);
        if (uc && (imp.member === name || imp.member === '*')) {
          if (isCall ? this.findMethods(uc, name).some(x => x.m.static) : (() => { for (let c = uc; c; c = c.superInfo) { const f = c.fields.get(name); if (f) return f.static; } return false; })()) return { user: uc };
        }
        continue;
      }
      if (imp.member === name) return imp.cls;
      if (imp.member === '*') {
        if (imp.cls === 'MathLib' && (isCall ? typeof RT_MATHLIB[name] === 'function' : typeof RT_MATHLIB[name] === 'number')) return imp.cls;
        if (imp.cls === 'Math' || imp.cls === 'StrictMath' || imp.cls === 'Tools') return imp.cls;
      }
    }
    return null;
  }
  // resolve a class name used inside class ctx -> ClassInfo | null
  // a class of the source that shadows a library name (AbstractFractWFFunc.Iterator): only when visible from ctx
  resolveInScope(name, ctx) {
    for (let c = ctx; c; c = c.outer) {
      if (c.inner.has(name)) return c.inner.get(name);
      for (let s = c.superInfo; s; s = s.superInfo) if (s.inner.has(name)) return s.inner.get(name);
    }
    return null;
  }

  // a source class named like a library class is meant where the file is in its package or imports it
  visibleLibShadow(c, ctx) {
    if (c.outer || !LIB_CLASSES.has(c.name) || !ctx) return true;
    let top = ctx; while (top.outer) top = top.outer;
    const u = top.decl.unit || { pkg: '', imports: [] }, cu = c.decl.unit || { pkg: '' };
    if (u.imports.includes('java.util.' + c.name)) return false;
    return u.pkg === cu.pkg || u.imports.includes(cu.pkg + '.' + c.name) || u.imports.includes(cu.pkg + '.*');
  }
  isLibName(name, ctx) {
    if (!LIB_CLASSES.has(name)) return false;
    const c = this.classes.get(name + '$c');
    return !(c && this.visibleLibShadow(c, ctx));
  }

  resolveClass(name, ctx) {
    name = normType({ name, dims: 0 }).name;
    if (LIB_CLASSES.has(name) && !name.includes('.')) {
      for (let c = ctx; c; c = c.outer) {
        if (c.inner.has(name)) return c.inner.get(name);
        for (let s = c.superInfo; s; s = s.superInfo) if (s.inner.has(name)) return s.inner.get(name);
      }
      const c = this.classes.get(name + '$c');
      return c && this.visibleLibShadow(c, ctx) ? c : null;
    }
    for (let c = ctx; c; c = c.outer) {
      if (c.name === name && !c.decl.anon) return c;
      if (c.inner.has(name)) return c.inner.get(name);
      for (let s = c.superInfo; s; s = s.superInfo) if (s.inner.has(name)) return s.inner.get(name);
    }
    if (name.includes('.')) {
      const parts = name.split('.');
      let c = this.classes.get(parts[0]);
      for (let i = 1; c && i < parts.length; i++) c = c.inner.get(parts[i]);
      if (c) return c;
    }
    // a simple name that two packages' top-level classes share: the one ctx's file sees (its package, then its imports)
    if (!name.includes('.') && (this.tops.get(name) || []).length > 1) {
      let top = ctx; while (top && top.outer) top = top.outer;
      const u = (top && top.decl.unit) || { pkg: '', imports: [] };
      const cands = this.tops.get(name), pkgOf = (c) => (c.decl.unit && c.decl.unit.pkg) || '';
      return cands.find(c => u.imports.includes(pkgOf(c) + '.' + name)) || cands.find(c => pkgOf(c) === u.pkg) || cands.find(c => u.imports.includes(pkgOf(c) + '.*')) || cands[0];
    }
    // a fully qualified top-level class: by its package
    if (name.includes('.')) {
      const parts = name.split('.'), simple = parts.pop();
      const hit = (this.tops.get(simple) || []).find(c => ((c.decl.unit && c.decl.unit.pkg) || '') === parts.join('.'));
      if (hit) return hit;
    }
    if (this.classes.has(name)) return this.classes.get(name);
    // a nested class known by its simple name (types that flow in through other classes' signatures, imports)
    const simple = name.split('.').pop();
    const hits = [...this.classes.values()].filter(c => c.name === simple && !c.decl.anon);
    return hits.length === 1 ? hits[0] : null;
  }

  prepare() {
    for (const ci of this.classes.values()) {
      if (ci.superName && !['VariationFunc', 'Object'].includes(ci.superName) && !EXCEPTIONS.has(ci.superName)) {
        ci.superInfo = this.resolveClass(ci.superName, ci.outer || ci);
        if (!ci.superInfo) fail('unknown superclass ' + ci.superName, ci.decl);
      }
      for (const n of ci.decl.impl) {
        const ii = this.resolveClass(n, ci.outer || ci);
        if (ii && ii.kind === 'interface') ci.ifaces.push(ii);
        else if (!LIB_IFACES.has(n)) fail('unknown interface ' + n, ci.decl);
      }
      for (const [i, c] of (ci.decl.consts || []).entries()) ci.fields.set(c.name, { name: c.name, type: T(ci.js), static: true, decl: null, enumConst: c, ord: i, js: c.name });
      for (const f of ci.decl.fields) ci.fields.set(f.name, { name: f.name, type: this.qualify(normType(f.type), ci), static: f.mods.has('static'), decl: f, js: f.name });
      for (const m of ci.decl.methods) {
        if (DROP_METHODS.has(m.name)) continue;
        // a program's entry point (csk.taprats test classes): never reached by a variation
        if (m.name === 'main' && m.mods.has('static') && m.params.length === 1 && /String/.test(m.params[0].type.name)) continue;
        if (!ci.methods.has(m.name)) ci.methods.set(m.name, []);
        ci.methods.get(m.name).push({ name: m.name, params: m.params.map(p => this.qualify(normType(p.type), ci)), ret: this.qualify(normType(m.ret), ci), static: m.mods.has('static'), decl: m });
      }
    }
    // overload mangling and field renames (a field may not share a JS name with a method)
    for (const ci of this.classes.values()) {
      for (const [name, list] of ci.methods) {
        const total = this.allOverloads(ci, name);
        list.forEach((m, i) => { m.js = total.length > 1 ? jsName(name) + '$' + m.params.map(p => tstr(p).replace(/\W/g, '_')).join('$') : jsName(name); });
        if (total.length > 1 && BASE_METHODS[name] && this.isVariation(ci)) {
          // callers outside the translation call base methods by arity: the overloads with an arity the base method
          // is called with must be told apart by it; others (a private transform(Vertex) beside the variation's
          // transform(...5 args), AbstractOBJMeshWFFunc) are only called from translated code, statically resolved
          const ext = BASE_ARITY[name];
          const counted = ext === undefined ? total : total.filter(m => m.params.length === ext);
          const ar = new Set(counted.map(m => m.params.length));
          if (ar.size !== counted.length) fail('overloaded base method ' + name + ' with equal arity', list[0].decl);
          const byAr = new Map(); for (const m of total) byAr.set(m.params.length, (byAr.get(m.params.length) || 0) + 1);
          ci.dispatch = ci.dispatch || [];
          ci.dispatch.push({ name, cases: list.filter(m => byAr.get(m.params.length) === 1).map(m => [m.params.length, m]) });
        }
      }
      const methodNames = new Set([...this.methodNamesUp(ci), ...Object.keys(BASE_METHODS), 'paramKinds', 'isIntParam', 'getParameterIndex', 'joinArrays', 'validate',
        ...(ci.kind === 'enum' ? ['ordinal', 'name', 'toString', 'compareTo', 'values', 'valueOf'] : [])]);
      for (const f of ci.fields.values()) {
        f.js = jsName(f.name);
        if (methodNames.has(f.name) || (f.static && ['name', 'length', 'prototype', 'caller'].includes(f.name))) f.js = 'f$' + f.name;
      }
    }
    // constructors
    for (const ci of this.classes.values()) {
      ci.ctors = ci.decl.ctors.map((c, i) => ({ params: c.params.map(p => this.qualify(normType(p.type), ci)), decl: c, js: '__init$' + i }));
    }
  }
  // ci, its superclasses and its interfaces (breadth first)
  ancestors(ci) {
    const out = [ci];
    for (let i = 0; i < out.length; i++) for (const s of [out[i].superInfo, ...out[i].ifaces]) if (s && !out.includes(s)) out.push(s);
    return out;
  }
  // a type named in class ci's signatures, with translated classes named by their unique JS name (two nested
  // classes may share a simple name: SpaceGroupSymmetry.Cut, PolyhedralSymmetry.Cut)
  qualify(t, ci) {
    if (PRIM.has(t.name) || this.isLibName(t.name, ci)) return t.args ? { ...t, args: t.args.map(a => this.qualify(a, ci)) } : t;
    const c = this.resolveClass(t.name, ci);
    const r = c ? { ...t, name: c.js } : { ...t };
    if (t.args) r.args = t.args.map(a => this.qualify(a, ci));
    return r;
  }
  methodNamesUp(ci) { const s = new Set(); for (const c of this.ancestors(ci)) for (const n of c.methods.keys()) s.add(n); return s; }
  // the classes linked to ci by extends / implements, either way: an overridden method keeps one JS name in all of them
  component(ci) {
    if (!this.comps) {
      this.comps = new Map();
      const adj = new Map([...this.classes.values()].map(c => [c, new Set()]));
      for (const c of this.classes.values()) for (const s of [c.superInfo, ...c.ifaces]) if (s) { adj.get(c).add(s); adj.get(s).add(c); }
      for (const c of this.classes.values()) {
        if (this.comps.has(c)) continue;
        const comp = [c]; this.comps.set(c, comp);
        for (let i = 0; i < comp.length; i++) for (const n of adj.get(comp[i])) if (!this.comps.has(n)) { this.comps.set(n, comp); comp.push(n); }
      }
    }
    return this.comps.get(ci);
  }
  allOverloads(ci, name) {
    // the signatures of name in ci's hierarchy, deduplicated: overloads are mangled the same way everywhere
    const seen = new Map();
    for (const c of [...this.ancestors(ci), ...this.component(ci)]) for (const m of (c.methods.get(name) || [])) { const sig = m.params.map(tstr).join(','); if (!seen.has(sig)) seen.set(sig, m); }
    return [...seen.values()];
  }
  findField(ci, name) {
    for (const c of this.ancestors(ci)) if (c.fields.has(name)) return { owner: c, f: c.fields.get(name) };
    return null;
  }
  findMethods(ci, name) {
    const r = [];
    for (const c of this.ancestors(ci)) for (const m of (c.methods.get(name) || [])) if (!r.some(x => x.m.params.map(tstr).join() === m.params.map(tstr).join())) r.push({ owner: c, m });
    return r;
  }

  translate(outFile, header) {
    this.prepare();
    const lines = [];
    const order = [...this.classes.values()];
    // superclasses first
    const done = new Set(), sorted = [];
    const visit = c => { if (done.has(c)) return; if (c.superInfo) visit(c.superInfo); done.add(c); sorted.push(c); };
    order.forEach(visit);
    for (const ci of sorted) lines.push(this.emitClass(ci));
    lines.push('// static initialisation, in source order');
    const st = this.statics;
    lines.push(...st.filter(x => x.isConst).map(x => x.code));
    // enum constants next (inner enums first: an enum's constants may use another's), then everything else
    lines.push(...st.filter(x => !x.isConst && x.isEnum).sort((a, b) => (b.depth - a.depth) || (a.n - b.n)).map(x => x.code));
    lines.push(...st.filter(x => !x.isConst && !x.isEnum).sort((a, b) => (b.depth - a.depth) || (a.n - b.n)).map(x => x.code));
    const tops = sorted.filter(c => !c.outer && !c.decl.anon).map(c => c.js);
    lines.push('export const EXTRA_CLASSES = { ' + tops.join(', ') + ' };');
    fs.writeFileSync(outFile, header + lines.join('\n') + '\n');
  }

  // ---------------------------------------------------------------- class emission
  emitClass(ci) {
    const d = ci.decl;
    const L = [];
    let ext = '';
    if (ci.superInfo) ext = ' extends ' + ci.superInfo.js;
    else if (ci.superName === 'VariationFunc') ext = ' extends VariationFunc';
    else if (ci.superName && EXCEPTIONS.has(ci.superName)) ext = ' extends J.' + ci.superName;
    L.push(`class ${ci.js}${ext} {`);
    if (ci.kind === 'enum') {
      L.push(`  ordinal() { return this.$o; }`, `  name() { return this.$n; }`, `  toString() { return this.$n; }`, `  compareTo(o) { return this.$o - o.$o; }`,
        `  static values() { return ${ci.js}.$values.slice(); }`, `  static valueOf(s) { return J.enumValueOf(${ci.js}, s); }`);
    }
    // constructor: instance field initialisers and initialiser blocks
    const ctx0 = this.newCtx(ci, false);
    const body = [];
    for (const f of d.fields) if (!f.mods.has('static')) {
      const fi = ci.fields.get(f.name);
      const t = normType(f.type);
      // no initialiser: Java leaves what the superclass constructor set through an overridden method
      body.push(f.init ? `this.${fi.js} = ${this.convInit(f.init, t, ctx0)};` : `if (this.${fi.js} === undefined) this.${fi.js} = ${this.defaultValue(t)};`);
    }
    for (const ib of d.inits) if (!ib.static) body.push(this.block(ib.body, this.newCtx(ci, false)));
    if (ext && ci.superName && EXCEPTIONS.has(ci.superName)) L.push(`  constructor(msg) { super(msg); ${body.join(' ')} }`);
    else if (body.length || ext) L.push(`  constructor() { ${ext ? 'super(); ' : ''}${body.join(' ')} }`);
    // Java constructors
    for (const c of ci.ctors) {
      const ctx = this.newCtx(ci, false);
      const ps = c.decl.params.map((p, i) => this.declLocal(ctx, p.name, c.params[i]));
      L.push(`  ${c.js}(${ps.join(', ')}) ${this.block(c.decl.body, ctx, true)}`);
    }
    // methods
    for (const [name, list] of ci.methods) for (const m of list) {
      if (!m.decl.body) continue;
      const ctx = this.newCtx(ci, m.static);
      ctx.ret = m.ret;
      const ps = m.decl.params.map((p, i) => this.declLocal(ctx, p.name, m.params[i]));
      // reading or writing a stream (csk.taprats Tiling.readTiling): never reached by a variation
      if (m.params.some(p => IO_TYPES.has(p.name))) { L.push(`  ${m.static ? 'static ' : ''}${m.js}(${ps.join(', ')}) { throw new J.UnsupportedOperationException('${name}: no I/O'); }`); continue; }
      let body;
      try { body = this.block(m.decl.body, ctx); } catch (err) {
        // J2JS_STUB=1: a helper class's method that can't be translated (csk.taprats' java.awt drawing) becomes one
        // that throws; tools/jwf_more checks every kept variation against the Java, so a reached stub drops it
        if (!(process.env.J2JS_STUB && err instanceof JErr && !this.isVariation(ci))) throw err;
        this.stubbed = (this.stubbed || 0) + 1;
        body = `{ throw new J.UnsupportedOperationException(${JSON.stringify(ci.name + '.' + name + ': ' + err.message)}); }`;
      }
      L.push(`  ${m.static ? 'static ' : ''}${m.js}(${ps.join(', ')}) ${body}`);
    }
    for (const dp of (ci.dispatch || [])) L.push(`  ${jsName(dp.name)}(...a) { ${dp.cases.map(([n, m]) => `if (a.length === ${n}) return this.${m.js}(...a);`).join(' ')} return super.${jsName(dp.name)}(...a); }`);
    L.push('}');
    // interfaces: instanceof tests the interfaces a class implements
    if (ci.kind === 'interface') L.push(`Object.defineProperty(${ci.js}, Symbol.hasInstance, { value: o => !!(o && o.$if && o.$if.${ci.js}) });`);
    else {
      const ifs = new Set(); for (const c of this.ancestors(ci)) if (c.kind === 'interface') for (const a of this.ancestors(c)) ifs.add(a.js);
      if (ifs.size) L.push(`${ci.js}.prototype.$if = { ${[...ifs].map(n => n + ': true').join(', ')} };`);
    }
    // enum constants
    if (ci.kind === 'enum') {
      const depth = (() => { let n = 0; for (let c = ci.outer; c; c = c.outer) n++; return n; })();
      const ctx = this.newCtx(ci, true);
      const parts = ci.decl.consts.map((c, i) => {
        const args = this.argList(c.args, ctx);
        let mk = `new ${ci.js}()`;
        if (ci.ctors.length) { const pick = this.pickOverload(ci.ctors, args, c, 'enum constant ' + c.name); mk += `.${pick.js}(${this.callArgs(args, pick.params, ctx)})`; }
        else if (args.length) fail('enum constant arguments without a constructor', c);
        return `${ci.js}.${c.name} = J.enumConst(${mk}, ${JSON.stringify(c.name)}, ${i});`;
      });
      parts.push(`${ci.js}.$values = [${ci.decl.consts.map(c => ci.js + '.' + c.name).join(', ')}];`);
      this.statics.push({ code: parts.join(' '), isConst: false, isEnum: true, depth, n: this.statics.length });
    }
    // static fields / blocks: after all classes exist
    for (const item of [...d.fields.filter(f => f.mods.has('static')).map(f => ({ f, line: f.line })), ...d.inits.filter(i => i.static).map(i => ({ i, line: i.line }))].sort((a, b) => a.line - b.line)) {
      const ctx = this.newCtx(ci, true);
      const depth = (() => { let n = 0; for (let c = ci.outer; c; c = c.outer) n++; return n; })();
      if (item.f) {
        const fi = ci.fields.get(item.f.name);
        let isConst = !item.f.init;
        let code;
        if (item.f.init && item.f.init.k !== 'arrayInit') { const r = this.expr(item.f.init, ctx); isConst = r.lit !== undefined || (isString(r.t) && item.f.init.k === 'lit'); code = this.conv(r, fi.type, ctx, item.f.init); }
        else code = item.f.init ? this.convInit(item.f.init, fi.type, ctx) : this.defaultValue(fi.type);
        this.statics.push({ code: `${ci.js}.${fi.js} = ${code};`, isConst, depth, n: this.statics.length });
      } else this.statics.push({ code: this.block(item.i.body, ctx), isConst: false, depth, n: this.statics.length });
    }
    return L.join('\n');
  }

  defaultValue(t) {
    if (t.dims > 0) return 'null';
    if (t.name === 'long') return '0n';
    if (t.name === 'boolean') return 'false';
    if (PRIM.has(t.name)) return '0';
    return 'null';
  }

  // a lambda as a JS arrow function, its parameters of the given types; ret: the type its result converts to
  lambdaFn(lam, ptypes, ret, ctx, node) {
    if (!lam || lam.params.length !== ptypes.length) fail('lambda with ' + (lam ? lam.params.length : 0) + ' parameters', node);
    ctx.scopes.push(new Map());
    const ps = lam.params.map((p, i) => this.declLocal(ctx, p, ptypes[i]));
    let body;
    if (lam.block) { const saved = ctx.ret; ctx.ret = ret; body = this.block(lam.block, ctx); ctx.ret = saved; }
    else { const r = this.expr(lam.expr, ctx); body = ret ? this.conv(r, ret, ctx, node) : r.c; }
    ctx.scopes.pop();
    return `((${ps.join(', ')}) => ${lam.block ? body : '(' + body + ')'})`;
  }
  newCtx(ci, isStatic) { return { ci, isStatic, scopes: [new Map()], ret: null }; }
  declLocal(ctx, name, type) {
    const scope = ctx.scopes[ctx.scopes.length - 1];
    let js = jsName(name);
    type = this.qualify(type, ctx.ci);
    // avoid clashing with a JS name used in an enclosing function scope differently: Java forbids shadowing locals, so plain is fine
    scope.set(name, { type, js });
    return js;
  }
  lookupLocal(ctx, name) { for (let i = ctx.scopes.length - 1; i >= 0; i--) if (ctx.scopes[i].has(name)) return ctx.scopes[i].get(name); return null; }

  // ---------------------------------------------------------------- statements
  block(b, ctx, isCtor = false) {
    ctx.scopes.push(new Map());
    const s = b.stmts.map(st => this.stmt(st, ctx)).join(' ');
    ctx.scopes.pop();
    return '{ ' + s + (isCtor ? ' return this;' : '') + ' }';
  }
  stmtScoped(st, ctx) { ctx.scopes.push(new Map()); const r = this.stmt(st, ctx); ctx.scopes.pop(); return r; }
  stmt(st, ctx) {
    switch (st.k) {
      case 'block': return this.block(st, ctx);
      case 'empty': return ';';
      case 'label': return `${st.label}: ${this.stmt(st.body, ctx)}`;
      case 'local': {
        const parts = st.decls.map(dc => {
          const t = normType(dc.type);
          const init = dc.init ? this.convInit(dc.init, t, ctx) : null;
          const js = this.declLocal(ctx, dc.name, t);
          return init !== null ? `${js} = ${init}` : js;
        });
        return 'let ' + parts.join(', ') + ';';
      }
      case 'expr': return this.exprStmt(st.e, ctx) + ';';
      case 'if': return `if (${this.cond(st.cond, ctx)}) ${this.stmtScoped(st.then, ctx)}${st.els ? ' else ' + this.stmtScoped(st.els, ctx) : ''}`;
      case 'while': return `while (${this.cond(st.cond, ctx)}) ${this.stmtScoped(st.body, ctx)}`;
      case 'do': return `do ${this.stmtScoped(st.body, ctx)} while (${this.cond(st.cond, ctx)});`;
      case 'for': {
        ctx.scopes.push(new Map());
        let init = '';
        if (st.init) init = st.init.k === 'local' ? this.stmt(st.init, ctx).replace(/;$/, '') : st.init.exprs.map(e => this.exprStmt(e, ctx)).join(', ');
        const cond = st.cond ? this.cond(st.cond, ctx) : '';
        const upd = st.upd.map(e => this.exprStmt(e, ctx)).join(', ');
        const body = this.stmtScoped(st.body, ctx);
        ctx.scopes.pop();
        return `for (${init}; ${cond}; ${upd}) ${body}`;
      }
      case 'foreach': {
        const it = this.expr(st.iter, ctx);
        ctx.scopes.push(new Map());
        const t = normType(st.type);
        const js = this.declLocal(ctx, st.name, t);
        const coll = !isArray(it.t) && ['List', 'ArrayList', 'LinkedList', 'Vector', 'Set', 'HashSet', 'LinkedHashSet', 'Collection'].includes(it.t.name);
        if (!isArray(it.t) && !coll) fail('for-each over ' + tstr(it.t), st);
        const body = this.stmtScoped(st.body, ctx);
        ctx.scopes.pop();
        return `for (const ${js} of ${coll ? it.c + '.toArray()' : it.c}) ${body}`;
      }
      case 'switch': {
        const sel = this.expr(st.sel, ctx);
        const selT = unbox(sel.t);
        if (isLong(selT)) fail('switch on long', st);
        const en = selT.dims === 0 ? this.resolveClass(selT.name, ctx.ci) : null;
        const isEnum = en && en.kind === 'enum';
        ctx.scopes.push(new Map());
        const cs = st.cases.map(c => {
          const label = l => {
            if (isEnum) { if (l.k !== 'name' || !en.fields.has(l.name)) fail('enum case label', l); return `${en.js}.${l.name}`; }
            return this.conv(this.expr(l, ctx), isString(selT) ? STRING : INT, ctx, l);
          };
          const labels = c.labels.map(l => l === null ? 'default:' : 'case ' + label(l) + ':').join(' ');
          return labels + ' ' + c.body.map(s => this.stmt(s, ctx)).join(' ');
        });
        ctx.scopes.pop();
        return `switch (${sel.c}) { ${cs.join(' ')} }`;
      }
      case 'break': return 'break' + (st.label ? ' ' + st.label : '') + ';';
      case 'continue': return 'continue' + (st.label ? ' ' + st.label : '') + ';';
      case 'return': {
        if (!st.e) return 'return;';
        if (!ctx.ret) fail('return value outside method', st);
        return 'return ' + this.convInit(st.e, ctx.ret, ctx) + ';';
      }
      case 'throw': return 'throw ' + this.expr(st.e, ctx).c + ';';
      case 'try': {
        let s = 'try ' + this.block(st.body, ctx);
        if (st.catches.length) {
          const v = '$e' + (this.uid++);
          const parts = st.catches.map(c => {
            ctx.scopes.push(new Map());
            const js = this.declLocal(ctx, c.name, T(normType({ name: c.types[0], dims: 0 }).name));
            const body = this.block(c.body, ctx);
            ctx.scopes.pop();
            const tests = c.types.map(tn => this.catchTest(v, normType({ name: tn, dims: 0 }).name, ctx, st));
            const test = tests.includes('true') ? 'true' : tests.join(' || ');
            return { test, code: `{ let ${js} = ${v}; ${body} }` };
          });
          let chain = '';
          for (let i = parts.length - 1; i >= 0; i--) chain = parts[i].test === 'true' ? parts[i].code : `if (${parts[i].test}) ${parts[i].code} else ${chain || `{ throw ${v}; }`}`;
          s += ` catch (${v}) { ${chain} }`;
        }
        if (st.fin) s += ' finally ' + this.block(st.fin, ctx);
        return s;
      }
    }
    fail('statement ' + st.k, st);
  }
  catchTest(v, name, ctx, node) {
    if (['Throwable', 'Exception', 'RuntimeException', 'Error'].includes(name)) return 'true';
    if (name === 'NullPointerException') return `(${v} instanceof TypeError || ${v} instanceof J.NullPointerException)`;
    if (EXCEPTIONS.has(name)) return `${v} instanceof J.${name}`;
    const ci = this.resolveClass(name, ctx.ci);
    if (!ci) fail('unknown exception ' + name, node);
    return `${v} instanceof ${ci.js}`;
  }

  // statement-level expressions (assignments, increments, calls) need no value wrapping
  exprStmt(e, ctx) {
    if (e.k === 'postinc' || e.k === 'preinc') return this.incdec(e, ctx, false).c;
    if (e.k === 'assign') return this.assign(e, ctx, false).c;
    return this.expr(e, ctx).c;
  }
  cond(e, ctx) { const r = this.expr(e, ctx); if (!isBool(r.t)) fail('condition is ' + tstr(r.t), e); return r.c; }

  // ---------------------------------------------------------------- conversions
  // convert expression result r (type r.t) to type t, as Java's assignment / method invocation conversion
  conv(r, t, ctx, node) {
    t = normType(t);
    const f = r.t;
    if (f.name === 'null' || f.dims > 0 || t.dims > 0) return r.c;
    const fu = unbox(f), tu = unbox(t);
    if (!isPrim(tu)) {
      // to an object type: boxing keeps the primitive value; char to Object stays a number (Character)
      return r.c;
    }
    if (!isPrim(fu)) {
      if (fu.name === 'Object' || fu.name === 'Number') return r.c; // unchecked
      fail('cannot convert ' + tstr(f) + ' to ' + tstr(t), node);
    }
    return this.primConv(r, fu.name, tu.name, node);
  }
  primConv(r, from, to, node) {
    if (from === to) return r.c;
    if (to === 'boolean' || from === 'boolean') fail('boolean conversion ' + from + ' -> ' + to, node);
    const c = r.c;
    const lit = r.lit; // numeric literal value (Number or BigInt) if constant
    if (to === 'long') {
      if (from === 'double' || from === 'float') return `J.d2l(${c})`;
      if (lit !== undefined) return String(BigInt(lit)) + 'n';
      return `BigInt(${c})`;
    }
    if (from === 'long') {
      if (to === 'double') return lit !== undefined ? String(Number(lit)) : `Number(${c})`;
      if (to === 'float') return `Math.fround(Number(${c}))`;
      const i32 = `Number(BigInt.asIntN(32, ${c}))`;
      if (to === 'int') return lit !== undefined ? String(Number(BigInt.asIntN(32, lit))) : i32;
      return this.narrowInt(i32, to);
    }
    if (to === 'double') return c;
    if (to === 'float') return from === 'double' ? (lit !== undefined ? String(Math.fround(lit)) : `Math.fround(${c})`) : `Math.fround(${c})`;
    if (from === 'double' || from === 'float') {
      const i = `J.d2i(${c})`;
      return to === 'int' ? i : this.narrowInt(i, to);
    }
    // int-like to int-like
    if (to === 'int') return c;
    if (lit !== undefined) { const v = Number(lit); const w = to === 'char' ? v & 0xffff : to === 'short' ? (v << 16) >> 16 : (v << 24) >> 24; return String(w); }
    return this.narrowInt(c, to);
  }
  narrowInt(c, to) {
    if (to === 'char') return `((${c}) & 65535)`;
    if (to === 'short') return `(((${c}) << 16) >> 16)`;
    if (to === 'byte') return `(((${c}) << 24) >> 24)`;
    return c;
  }
  // a value in the given primitive type, from r
  as(r, tname, ctx, node) { return this.primConv(r, unbox(r.t).name, tname, node); }
  convInit(e, t, ctx) {
    t = normType(t);
    if (e.k === 'arrayInit') return this.arrayInitCode(e, t, ctx);
    return this.conv(this.expr(e, ctx), t, ctx, e);
  }
  arrayInitCode(e, t, ctx) {
    if (t.dims === 0) fail('array initializer for non-array', e);
    const et = elemOf(t);
    const items = e.items.map(it => it.k === 'arrayInit' ? this.arrayInitCode(it, et, ctx) : this.conv(this.expr(it, ctx), et, ctx, it));
    const ctor = this.typedArrayCtor(et);
    return ctor ? `${ctor}.of(${items.join(', ')})` : `[${items.join(', ')}]`;
  }
  typedArrayCtor(et) {
    if (et.dims > 0) return null;
    return { int: 'Int32Array', double: 'Float64Array', float: 'Float32Array', long: 'BigInt64Array', char: 'Uint16Array', short: 'Int16Array', byte: 'Int8Array' }[et.name] || null;
  }

  // ---------------------------------------------------------------- expressions: returns {c, t, lit?}
  expr(e, ctx) {
    switch (e.k) {
      case 'lit': return this.literal(e);
      case 'paren': { const r = this.expr(e.e, ctx); return { c: '(' + r.c + ')', t: r.t, lit: r.lit }; }
      // a lambda is translated where its parameter types are known (lambdaFn)
      case 'lambda': return { c: null, t: T('#lambda'), lam: e };
      case 'this': if (ctx.isStatic) fail('this in static context', e); return { c: 'this', t: T(ctx.ci.js) , ci: ctx.ci };
      case 'name': return this.name(e, ctx);
      case 'field': return this.fieldAccess(e, ctx);
      case 'index': {
        const a = this.expr(e.e, ctx);
        if (!isArray(a.t)) fail('indexing ' + tstr(a.t), e);
        const i = this.expr(e.idx, ctx);
        return { c: `${a.c}[${this.as(i, 'int', ctx, e.idx)}]`, t: elemOf(a.t) };
      }
      case 'call': return this.call(e, ctx);
      case 'new': return this.newObj(e, ctx);
      case 'anon': return this.anon(e, ctx);
      case 'newArray': return this.newArray(e, ctx);
      case 'newArrayInit': { const t = normType(e.type); return { c: this.arrayInitCode(e.init, t, ctx), t }; }
      case 'cast': return this.cast(e, ctx);
      case 'instanceof': return this.instanceOf(e, ctx);
      case 'unary': return this.unary(e, ctx);
      case 'preinc': case 'postinc': return this.incdec(e, ctx, true);
      case 'assign': return this.assign(e, ctx, true);
      case 'cond': return this.ternary(e, ctx);
      case 'bin': return this.binary(e, ctx);
      case 'ctorCall': return this.ctorCall(e, ctx);
      case 'arrayInit': fail('array initializer without type', e);
    }
    fail('expression ' + e.k, e);
  }

  literal(e) {
    if (e.str !== undefined) return { c: JSON.stringify(e.str), t: STRING };
    if (e.chr !== undefined) return { c: String(e.chr), t: CHAR, lit: e.chr };
    if (e.bool !== undefined) return { c: String(e.bool), t: BOOL };
    if (e.nul) return { c: 'null', t: NULL };
    let v = e.num.replace(/_/g, '');
    let neg = false;
    if (v[0] === '-') { neg = true; v = v.slice(1); }
    if (/^0[xX]/.test(v)) {
      const isL = /[lL]$/.test(v);
      let b = BigInt(v.replace(/[lL]$/, ''));
      if (isL) { b = BigInt.asIntN(64, b); if (neg) b = BigInt.asIntN(64, -b); return { c: String(b) + 'n', t: LONG, lit: b }; }
      let n = Number(BigInt.asIntN(32, b)); if (neg) n = -n | 0;
      return { c: String(n), t: INT, lit: n };
    }
    if (/[lL]$/.test(v)) { let b = BigInt(v.slice(0, -1)); if (neg) b = -b; return { c: String(b) + 'n', t: LONG, lit: b }; }
    if (/[fF]$/.test(v)) { const f = Math.fround((neg ? -1 : 1) * parseFloat(v.slice(0, -1))); return { c: numStr(f), t: FLOAT, lit: f }; }
    if (/[dD]$/.test(v) || /[.eE]/.test(v)) { const d = (neg ? -1 : 1) * parseFloat(v.replace(/[dD]$/, '')); return { c: numStr(d), t: DOUBLE, lit: d }; }
    if (/^0[0-7]+$/.test(v)) { const n = parseInt(v, 8) * (neg ? -1 : 1); return { c: String(n), t: INT, lit: n }; }
    const n = Number(v) * (neg ? -1 : 1);
    if (n > 2147483647 || n < -2147483648) fail('int literal out of range', e);
    return { c: String(n), t: INT, lit: n };
  }

  name(e, ctx) {
    const loc = this.lookupLocal(ctx, e.name);
    if (loc) return { c: loc.js, t: loc.type, lv: true };
    const fr = this.fieldRef(ctx.ci, e.name, ctx, e);
    if (fr) return fr;
    const ci = this.resolveClass(e.name, ctx.ci);
    if (ci) return { c: ci.js, t: T('#class'), cls: ci };
    if (LIB_CLASSES.has(e.name) || e.name === 'java') return { c: e.name, t: T('#lib'), lib: e.name };
    const sl = this.staticImportLib(ctx.ci, e.name, false);
    if (sl && sl.user) return this.fieldAccess({ k: 'field', target: { k: 'name', name: sl.user.name, line: e.line }, name: e.name, line: e.line }, ctx);
    if (sl) return this.libStaticField(sl, e.name, e);
    fail('unknown name ' + e.name, e);
  }
  // a field visible by simple name from class ci (own, inherited, or of an enclosing class)
  fieldRef(ci, name, ctx, node) {
    for (let c = ci, depth = 0; c; c = c.outer, depth++) {
      const f = this.findField(c, name);
      if (f) {
        if (f.f.static) return { c: `${f.owner.js}.${f.f.js}`, t: f.f.type, lv: true };
        if (ctx.isStatic) fail('instance field in static context: ' + name, node);
        if (depth > 0) return { c: `${this.outerRef(ctx, c, node)}.${f.f.js}`, t: f.f.type, lv: true };
        return { c: `${ctx.thisRef || 'this'}.${f.f.js}`, t: f.f.type, lv: true };
      }
      if (c.decl.anon) { /* anonymous classes see the enclosing method's scope through closures */ }
    }
    return null;
  }

  // the enclosing instance of class target, seen from ctx: this.$outer... through inner (non-static) classes
  outerRef(ctx, target, node) {
    let path = ctx.thisRef || 'this';
    for (let c = ctx.ci; c !== target; c = c.outer) {
      if (!c || c.isStatic) fail('instance member of an enclosing class from a static nested class', node);
      path += '.$outer';
    }
    return path;
  }

  fieldAccess(e, ctx) {
    // qualified names: java.util.X, Outer.Inner, Class.FIELD, obj.field, array.length
    const tgt = this.exprOrType(e.target, ctx);
    if (tgt.pkg !== undefined) {
      const full = tgt.pkg + '.' + e.name;
      if (/^java\.(lang|util|util\.regex|util\.zip|io)\.[A-Z]/.test(full)) { const n = full.split('.').pop(); return { c: n, t: T('#lib'), lib: n }; }
      return { c: full, t: T('#pkg'), pkg: full };
    }
    if (tgt.cls) {
      // X.class: its package as a resource path ("org/jwildfire/.../brush"), for Tools.getRessourceAsImage
      if (e.name === 'class') { let top = tgt.cls; while (top.outer) top = top.outer; return { c: JSON.stringify(((top.decl.unit && top.decl.unit.pkg) || '').replace(/\./g, '/')), t: T('#classlit') }; }
      const inner = tgt.cls.inner.get(e.name);
      if (inner) return { c: inner.js, t: T('#class'), cls: inner };
      const f = this.findField(tgt.cls, e.name);
      if (!f) fail('unknown static field ' + tgt.cls.name + '.' + e.name, e);
      if (!f.f.static) fail('not static: ' + e.name, e);
      return { c: `${f.owner.js}.${f.f.js}`, t: f.f.type, lv: true };
    }
    if (tgt.lib) return this.libStaticField(tgt.lib, e.name, e);
    const t = tgt.t;
    if (isArray(t)) { if (e.name !== 'length') fail('array field ' + e.name, e); return { c: tgt.c + '.length', t: INT }; }
    // java.awt.Dimension (csk.taprats' GeoView): a plain { width, height }
    if (t.name === 'Dimension' && (e.name === 'width' || e.name === 'height')) return { c: `${tgt.c}.${e.name}`, t: INT, lv: true };
    if (t.name === 'XYZPoint') { const ft = XYZ_FIELDS[e.name]; if (!ft) fail('XYZPoint.' + e.name, e); return { c: `${tgt.c}.${e.name}`, t: ft, lv: true }; }
    const ci = this.resolveClass(t.name, ctx.ci);
    if (!ci) fail('field ' + e.name + ' of ' + tstr(t), e);
    const f = this.findField(ci, e.name);
    if (!f) fail('unknown field ' + ci.name + '.' + e.name, e);
    if (f.f.static) return { c: `${f.owner.js}.${f.f.js}`, t: f.f.type, lv: true };
    return { c: `${tgt.c}.${f.f.js}`, t: f.f.type, lv: true };
  }
  exprOrType(e, ctx) {
    if (e.k === 'name') {
      const loc = this.lookupLocal(ctx, e.name);
      if (loc) return { c: loc.js, t: loc.type };
      const fr = this.fieldRef(ctx.ci, e.name, ctx, e);
      if (fr) return fr;
      const ci = this.resolveClass(e.name, ctx.ci);
      if (ci) return { c: ci.js, t: T('#class'), cls: ci };
      if (LIB_CLASSES.has(e.name)) return { c: e.name, t: T('#lib'), lib: e.name };
      if (/^[a-z]/.test(e.name)) return { c: e.name, t: T('#pkg'), pkg: e.name };
      fail('unknown name ' + e.name, e);
    }
    return this.expr(e, ctx);
  }
  libStaticField(lib, name, node) {
    if (lib === 'FastMath') lib = 'Math';
    const F = {
      Math: { PI: [String(Math.PI), DOUBLE], E: [String(Math.E), DOUBLE] },
      Integer: { MAX_VALUE: ['2147483647', INT], MIN_VALUE: ['-2147483648', INT] },
      Long: { MAX_VALUE: ['9223372036854775807n', LONG], MIN_VALUE: ['-9223372036854775808n', LONG] },
      Double: { MAX_VALUE: ['Number.MAX_VALUE', DOUBLE], MIN_VALUE: ['Number.MIN_VALUE', DOUBLE], NaN: ['NaN', DOUBLE], POSITIVE_INFINITY: ['Infinity', DOUBLE], NEGATIVE_INFINITY: ['-Infinity', DOUBLE] },
      Float: { MAX_VALUE: ['3.4028234663852886e38', FLOAT], MIN_VALUE: ['1.401298464324817e-45', FLOAT] },
      Pattern: { DOTALL: ['32', INT], CASE_INSENSITIVE: ['2', INT], MULTILINE: ['8', INT] },
      Boolean: { TRUE: ['true', T('Boolean')], FALSE: ['false', T('Boolean')] },
      Locale: { US: ['null', T('Locale')], ROOT: ['null', T('Locale')], ENGLISH: ['null', T('Locale')] },
      System: { err: ['J.nullStream', T('#stream')], out: ['J.nullStream', T('#stream')] },
      RessourceType: Object.fromEntries(['BYTEARRAY', 'HREF', 'JAVA_CODE', 'IMAGE_FILENAME', 'REFERENCE', 'SVG_FILE', 'SVG_FILENAME', 'OBJ_MESH', 'OBJ_FILENAME', 'FLAME_FILENAME', 'IMAGE_FILE', 'HOLDER_ONLY', 'FONT_NAME'].map(k => [k, ['"' + k + '"', T('RessourceType')]])),
      // java.awt.Color constants
      Color: Object.fromEntries(Object.entries({ BLACK: [0, 0, 0], WHITE: [255, 255, 255], RED: [255, 0, 0], GREEN: [0, 255, 0], BLUE: [0, 0, 255], GRAY: [128, 128, 128], gray: [128, 128, 128],
        LIGHT_GRAY: [192, 192, 192], DARK_GRAY: [64, 64, 64], YELLOW: [255, 255, 0], ORANGE: [255, 200, 0], PINK: [255, 175, 175], MAGENTA: [255, 0, 255], CYAN: [0, 255, 255],
        black: [0, 0, 0], white: [255, 255, 255], red: [255, 0, 0], green: [0, 255, 0], blue: [0, 0, 255], yellow: [255, 255, 0] }).map(([k, v]) => [k, [`new J.AwtColor(${v.join(', ')})`, T('Color')]])),
    };
    if (lib === 'MathLib') return { c: 'MathLib.' + name, t: DOUBLE };
    const v = F[lib] && F[lib][name];
    if (!v) fail('unknown library field ' + lib + '.' + name, node);
    const r = { c: v[0], t: v[1] };
    if (v[1] === DOUBLE && /^-?[\d.e+-]+$/.test(v[0])) r.lit = Number(v[0]);
    return r;
  }

  // ---------------------------------------------------------------- calls
  argList(args, ctx) { return args.map(a => ({ ...this.expr(a, ctx), node: a })); }
  pickOverload(cands, args, node, name) {
    // Java: most specific applicable method by widening; we score exact > widening
    let best = null, bestScore = -1;
    for (const cand of cands) {
      const ps = cand.params || cand.m.params;
      if (ps.length !== args.length) continue;
      let score = 0, ok = true;
      for (let i = 0; i < ps.length; i++) {
        const s = this.argScore(args[i].t, ps[i]);
        if (s < 0) { ok = false; break; }
        score += s;
      }
      if (ok && score > bestScore) { best = cand; bestScore = score; }
    }
    if (!best) fail('no applicable overload for ' + name + '(' + args.map(a => tstr(a.t)).join(', ') + ')', node);
    return best;
  }
  argScore(a, p) {
    p = normType(p);
    if (tstr(a) === tstr(p)) return 10;
    if (a.name === 'null') return (isPrim(p) ? -1 : 5);
    if (isPrim(p) && p.dims === 0) {
      const au = unbox(a);
      if (!isPrim(au)) return (a.name === 'Object' || a.name === 'Number') ? 1 : -1;
      if (au.name === p.name) return 8;
      const W = { byte: ['short', 'int', 'long', 'float', 'double'], short: ['int', 'long', 'float', 'double'], char: ['int', 'long', 'float', 'double'],
        int: ['long', 'float', 'double'], long: ['float', 'double'], float: ['double'], double: [], boolean: [] };
      const i = (W[au.name] || []).indexOf(p.name);
      return i < 0 ? -1 : 7 - i;
    }
    if (isPrim(a) && a.dims === 0) return (p.name === 'Object' || BOX[p.name] === a.name) ? 3 : -1;
    return 2; // reference widening, unchecked
  }
  callArgs(args, params, ctx) { return args.map((a, i) => this.conv(a, params[i], ctx, a.node)).join(', '); }

  call(e, ctx) {
    // getClass(): the object's class (its constructor), for equals()' getClass() != obj.getClass() (RenderColor)
    // getClass().getResource(path) / X.class.getResource(path): the path itself, as a URL (bundled pictures, see
    // engine/variations/images.js); an absolute path is all JWildfire's variations use
    if (e.name === 'getResource' && e.args.length === 1 && e.target) {
      const tg = this.expr(e.target, ctx);
      if (tg.t.name === '#jclass' || tg.t.name === '#classlit') return { c: this.str(this.expr(e.args[0], ctx), ctx, e), t: T('URL') };
    }
    // getClass().getName() / getSimpleName(): the class's name (a cache key in the mesh variations): its JS name
    if ((e.name === 'getName' || e.name === 'getSimpleName') && !e.args.length && e.target) {
      const tg = this.expr(e.target, ctx);
      if (tg.t.name === '#jclass') return { c: `${tg.c}.name`, t: STRING };
    }
    if (e.name === 'getClass' && !e.args.length && (e.target === null || e.target.k !== 'super')) {
      if (e.target === null) { if (!ctx.isStatic && !this.findMethods(ctx.ci, 'getClass').length) return { c: `${ctx.thisRef || 'this'}.constructor`, t: T('#jclass') }; }
      else { const tg = this.expr(e.target, ctx); if (!isArray(tg.t) && !PRIM.has(tg.t.name) && tg.t.name[0] !== '#') return { c: `${tg.c}.constructor`, t: T('#jclass') }; }
    }
    if (e.target === null) {
      // unqualified: methods of this class / superclasses / enclosing classes, then VariationFunc's
      for (let c = ctx.ci, depth = 0; c; c = c.outer, depth++) {
        const cands = this.findMethods(c, e.name);
        if (cands.length) {
          const args = this.argList(e.args, ctx);
          const pick = this.pickOverload(cands, args, e, e.name);
          const m = pick.m;
          if (m.static) return { c: `${pick.owner.js}.${m.js}(${this.callArgs(args, m.params, ctx)})`, t: m.ret };
          if (ctx.isStatic) fail('instance method in static context: ' + e.name, e);
          if (depth > 0 && !ctx.anonDepth) return { c: `${this.outerRef(ctx, c, e)}.${m.js}(${this.callArgs(args, m.params, ctx)})`, t: m.ret };
          return { c: `${ctx.thisRef || 'this'}.${m.js}(${this.callArgs(args, m.params, ctx)})`, t: m.ret };
        }
      }
      if (ctx.anonLib && LIB_INSTANCE[ctx.anonLib][e.name]) return this.libInstance(ctx.anonLib, { c: 'this', t: T(ctx.anonLib) }, e.name, this.argList(e.args, ctx), ctx, e);
      if (BASE_METHODS[e.name]) {
        if (ctx.isStatic) fail('base method in static context', e);
        const args = this.argList(e.args, ctx);
        return this.baseCall('this', e.name, args, ctx, e);
      }
      const sl = this.staticImportLib(ctx.ci, e.name, true);
      if (sl && sl.user) return this.call({ ...e, target: { k: 'name', name: sl.user.name, line: e.line } }, ctx);
      if (sl) return this.libStatic(sl, e.name, this.argList(e.args, ctx), ctx, e);
      fail('unknown method ' + e.name, e);
    }
    if (e.target.k === 'super') {
      const args = this.argList(e.args, ctx);
      const sup = ctx.ci.superInfo;
      if (sup) {
        const cands = this.findMethods(sup, e.name);
        if (cands.length) { const pick = this.pickOverload(cands, args, e, e.name); return { c: `super.${pick.m.js}(${this.callArgs(args, pick.m.params, ctx)})`, t: pick.m.ret }; }
      }
      if (BASE_METHODS[e.name]) return this.baseCall('super', e.name, args, ctx, e);
      fail('unknown super method ' + e.name, e);
    }
    const tgt = this.exprOrType(e.target, ctx);
    const args = this.argList(e.args, ctx);
    // Colt's Bessel functions (cern.jet.math.Bessel), ported in the runtime
    if (tgt.pkg === 'cern.jet.math.Bessel' && e.name === 'j1') return { c: `J.besselJ1(${this.as(args[0], 'double', ctx, e)})`, t: DOUBLE };
    if (tgt.pkg !== undefined) fail('unknown package call ' + tgt.pkg + '.' + e.name, e);
    if (tgt.cls) {
      if (tgt.cls.kind === 'enum' && e.name === 'values' && !args.length) return { c: `${tgt.cls.js}.values()`, t: T(tgt.cls.name, 1) };
      if (tgt.cls.kind === 'enum' && e.name === 'valueOf' && args.length === 1) return { c: `${tgt.cls.js}.valueOf(${args[0].c})`, t: T(tgt.cls.name) };
      const cands = this.findMethods(tgt.cls, e.name).filter(x => x.m.static);
      if (!cands.length) fail('unknown static method ' + tgt.cls.name + '.' + e.name, e);
      const pick = this.pickOverload(cands, args, e, e.name);
      return { c: `${pick.owner.js}.${pick.m.js}(${this.callArgs(args, pick.m.params, ctx)})`, t: pick.m.ret };
    }
    if (tgt.lib) return this.libStatic(tgt.lib, e.name, args, ctx, e);
    // instance call
    const t = tgt.t;
    if (t.name === '#stream') return { c: 'void 0', t: VOID }; // System.err.println(...) is dropped
    if (isArray(t)) {
      if (e.name === 'clone' && !args.length) return { c: `${tgt.c}.slice()`, t };
      if (e.name === 'equals') return { c: `(${tgt.c} === ${args[0].c})`, t: BOOL };
      fail('array method ' + e.name, e);
    }
    const ci = t.dims === 0 ? (!LIB_CLASSES.has(t.name) ? this.resolveClass(t.name, ctx.ci) : this.resolveInScope(t.name, ctx.ci) || (this.isLibName(t.name, ctx.ci) ? null : this.resolveClass(t.name, ctx.ci))) : null;
    if (ci) {
      const cands = this.findMethods(ci, e.name);
      if (cands.length) {
        const pick = this.pickOverload(cands, args, e, e.name);
        if (pick.m.static) return { c: `${pick.owner.js}.${pick.m.js}(${this.callArgs(args, pick.m.params, ctx)})`, t: pick.m.ret };
        return { c: `${tgt.c}.${pick.m.js}(${this.callArgs(args, pick.m.params, ctx)})`, t: pick.m.ret };
      }
      if (this.isVariation(ci) && BASE_METHODS[e.name]) return this.baseCall(tgt.c, e.name, args, ctx, e);
      if (ci.kind === 'enum') {
        const EB = { ordinal: INT, name: STRING, compareTo: INT };
        if (EB[e.name]) return { c: `${tgt.c}.${e.name}(${args.map(a => a.c).join(', ')})`, t: EB[e.name] };
      }
      if (this.isThrowable(ci) && LIB_INSTANCE.Throwable[e.name]) return this.libInstance('Throwable', tgt, e.name, args, ctx, e);
      if (['equals', 'hashCode', 'toString'].includes(e.name)) return this.libInstance('Object', tgt, e.name, args, ctx, e);
      fail('unknown method ' + ci.name + '.' + e.name, e);
    }
    return this.libInstance(t.name, tgt, e.name, args, ctx, e);
  }
  isVariation(ci) { for (let c = ci; c; c = c.superInfo) if (c.superName === 'VariationFunc') return true; return false; }
  isThrowable(ci) { for (let c = ci; c; c = c.superInfo) if (c.superName && EXCEPTIONS.has(c.superName)) return true; return false; }

  baseCall(recv, name, args, ctx, node) {
    const P = { limitVal: [DOUBLE, DOUBLE, DOUBLE], limitIntVal: [INT, INT, INT], mutateStep: [DOUBLE, DOUBLE], setParameter: [STRING, DOUBLE], getParameterIndex: [STRING], getParameter: [STRING] };
    const ps = P[name] || args.map(a => a.t);
    if (ps.length !== args.length) fail('base call arity ' + name, node);
    const rt = name === 'joinArrays' && args.length && isString({ ...args[0].t, dims: 0 }) ? T('String', 1) : BASE_METHODS[name];
    return { c: `${recv}.${name}(${this.callArgs(args, ps, ctx)})`, t: rt };
  }

  // Java's String.valueOf / string concatenation for a value of static type t
  str(r, ctx, node) {
    const t = r.t;
    if (isString(t)) return r.c;
    if (t.name === 'null') return '"null"';
    const u = unbox(t);
    if (u.dims === 0) switch (u.name) {
      case 'char': return t.name === 'char' ? `String.fromCharCode(${r.c})` : `J.strBoxed(${r.c})`;
      case 'int': case 'short': case 'byte': return `J.strBoxed(${r.c})`;
      case 'long': return `J.strBoxed(${r.c})`;
      case 'double': return `J.dstr(${r.c})`;
      case 'float': return `J.fstr(${r.c})`;
      case 'boolean': return `J.strBoxed(${r.c})`;
    }
    return `J.str(${r.c})`;
  }

  libStatic(lib, name, args, ctx, e) {
    if (lib === 'FastMath') lib = 'Math'; // odk.lang.FastMath (tools/jstub: plain Math)
    const A = i => args[i];
    const n = args.length;
    const d = i => this.as(args[i], 'double', ctx, e);
    const iv = i => this.as(args[i], 'int', ctx, e);
    const lv = i => this.as(args[i], 'long', ctx, e);
    if (lib === 'Math' || lib === 'StrictMath') {
      const t0 = n ? unbox(A(0).t) : null;
      switch (name) {
        case 'abs':
          if (isLong(t0)) return { c: `J.labs(${A(0).c})`, t: LONG };
          if (isIntLike(t0)) return { c: `J.iabs(${iv(0)})`, t: INT };
          if (isFloatT(t0)) return { c: `Math.abs(${A(0).c})`, t: FLOAT };
          return { c: `Math.abs(${d(0)})`, t: DOUBLE };
        case 'max': case 'min': {
          const pt = promote(A(0).t, A(1).t);
          if (pt === LONG) return { c: `J.l${name}(${lv(0)}, ${lv(1)})`, t: LONG };
          if (pt === INT) return { c: `Math.${name}(${iv(0)}, ${iv(1)})`, t: INT };
          return { c: `Math.${name}(${this.as(A(0), pt.name, ctx, e)}, ${this.as(A(1), pt.name, ctx, e)})`, t: pt };
        }
        case 'round':
          if (isFloatT(t0)) return { c: `J.fround(${A(0).c})`, t: INT };
          return { c: `J.lround(${d(0)})`, t: LONG, round: d(0) };
        case 'floorMod': case 'floorDiv': {
          const pt = promote(A(0).t, A(1).t);
          if (pt === LONG) return { c: `J.l${name}(${lv(0)}, ${lv(1)})`, t: LONG };
          return { c: `J.${name}(${iv(0)}, ${iv(1)})`, t: INT };
        }
        case 'signum': return { c: `J.signum(${d(0)})`, t: isFloatT(t0) ? FLOAT : DOUBLE };
        case 'random': return { c: 'Math.random()', t: DOUBLE };
        case 'copySign': return { c: `J.copySign(${d(0)}, ${d(1)})`, t: DOUBLE };
        case 'ulp': return { c: `J.ulp(${d(0)})`, t: DOUBLE };
        case 'toRadians': return { c: `J.toRadians(${d(0)})`, t: DOUBLE };
        case 'toDegrees': return { c: `J.toDegrees(${d(0)})`, t: DOUBLE };
        case 'rint': return { c: `J.rint(${d(0)})`, t: DOUBLE };
        case 'sqrt': case 'cbrt': case 'sin': case 'cos': case 'tan': case 'asin': case 'acos': case 'atan': case 'exp': case 'log': case 'log10':
        case 'floor': case 'ceil': case 'sinh': case 'cosh': case 'tanh': case 'expm1': case 'log1p':
          return { c: `Math.${name}(${d(0)})`, t: DOUBLE };
        case 'atan2': case 'pow': case 'hypot': return { c: `Math.${name}(${d(0)}, ${d(1)})`, t: DOUBLE };
      }
      fail('Math.' + name, e);
    }
    if (lib === 'MathLib') {
      const ints = new Set(['iabs']);
      return { c: `MathLib.${name}(${args.map(a => this.as(a, 'double', ctx, e)).join(', ')})`, t: ints.has(name) ? INT : DOUBLE };
    }
    if (lib === 'Tools') {
      if (name === 'FTOI') return { c: `J.ftoi(${d(0)})`, t: INT };
      if (name === 'limitValue') {
        if (args.every(a => isPrim(a.t) && ['int', 'short', 'byte', 'char'].includes(a.t.name) && a.t.dims === 0)) return { c: `J.ilimit(${iv(0)}, ${iv(1)}, ${iv(2)})`, t: INT };
        return { c: `J.dlimit(${d(0)}, ${d(1)}, ${d(2)})`, t: DOUBLE };
      }
      if (name === 'TWO_PI') return { c: '(2 * Math.PI)', t: DOUBLE };
      if (name === 'fmod33') return { c: `J.fmod33(${d(0)})`, t: DOUBLE };
      if (name === 'roundColor') return { c: `J.roundColor(${d(0)})`, t: INT };
      // a picture that ships with JWildfire (the brushes): Campfire's RessourceManager has it (images.js loads it)
      if (name === 'getRessourceAsImage' && n === 2 && A(0).t.name === '#classlit') {
        const rm = this.resolveClass('RessourceManager', ctx.ci), si = this.resolveClass('SimpleImage', ctx.ci);
        if (!rm || !si) fail('getRessourceAsImage needs RessourceManager and SimpleImage', e);
        return { c: `${rm.js}.getBundledImage(${A(0).c} + "/" + ${this.str(A(1), ctx, e)})`, t: T(si.js) };
      }
      // (an unseeded java.util.Random in JWildfire)
      if (name === 'randomInt') return { c: `Math.trunc(Math.random() * ${this.as(args[0], 'int', ctx, e)})`, t: INT };
      fail('Tools.' + name, e);
    }
    if (lib === 'Integer') {
      if (name === 'valueOf') return { c: isString(A(0).t) ? `J.parseInt(${A(0).c})` : iv(0), t: T('Integer') };
      if (name === 'parseInt') return { c: n > 1 ? `J.parseInt(${A(0).c}, ${iv(1)})` : `J.parseInt(${A(0).c})`, t: INT };
      if (name === 'bitCount') return { c: `J.bitCount(${iv(0)})`, t: INT };
      if (name === 'toString') return { c: n > 1 ? `(${iv(0)}).toString(${iv(1)})` : `String(${iv(0)})`, t: STRING };
      if (name === 'signum') return { c: `Math.sign(${iv(0)})`, t: INT };
      if (name === 'compare') return { c: `J.cmp(${iv(0)}, ${iv(1)})`, t: INT };
      if (name === 'numberOfTrailingZeros') return { c: `J.ntz(${iv(0)})`, t: INT };
      if (name === 'highestOneBit') return { c: `J.highestOneBit(${iv(0)})`, t: INT };
      if (name === 'max' || name === 'min') return { c: `Math.${name}(${iv(0)}, ${iv(1)})`, t: INT };
      fail('Integer.' + name, e);
    }
    if (lib === 'Long') {
      if (name === 'valueOf') return { c: isString(A(0).t) ? `J.parseLong(${A(0).c})` : lv(0), t: T('Long') };
      if (name === 'parseLong') return { c: `J.parseLong(${A(0).c})`, t: LONG };
      if (name === 'toString') return { c: `String(${lv(0)})`, t: STRING };
      if (name === 'bitCount') return { c: `J.lbitCount(${lv(0)})`, t: INT };
      if (name === 'compare') return { c: `J.cmp(${lv(0)}, ${lv(1)})`, t: INT };
      if (name === 'hashCode') return { c: `Number(BigInt.asIntN(32, ${lv(0)} ^ (${lv(0)} >> 32n)))`, t: INT };
      fail('Long.' + name, e);
    }
    if (lib === 'Double') {
      if (name === 'valueOf') return { c: isString(A(0).t) ? `J.parseDouble(${A(0).c})` : d(0), t: T('Double') };
      if (name === 'parseDouble') return { c: `J.parseDouble(${A(0).c})`, t: DOUBLE };
      if (name === 'isNaN') return { c: `Number.isNaN(${d(0)})`, t: BOOL };
      if (name === 'isInfinite') return { c: `J.isInfinite(${d(0)})`, t: BOOL };
      if (name === 'doubleToLongBits') return { c: `J.doubleToLongBits(${d(0)})`, t: LONG };
      if (name === 'doubleToRawLongBits') return { c: `J.doubleToRawLongBits(${d(0)})`, t: LONG };
      if (name === 'longBitsToDouble') return { c: `J.longBitsToDouble(${lv(0)})`, t: DOUBLE };
      if (name === 'toString') return { c: `J.dstr(${d(0)})`, t: STRING };
      if (name === 'compare') return { c: `J.dcmp(${d(0)}, ${d(1)})`, t: INT };
      if (name === 'hashCode') return { c: `J.dhash(${d(0)})`, t: INT };
      if (name === 'isFinite') return { c: `Number.isFinite(${d(0)})`, t: BOOL };
      if (name === 'min' || name === 'max') return { c: `Math.${name}(${d(0)}, ${d(1)})`, t: DOUBLE };
      if (name === 'sum') return { c: `(${d(0)} + ${d(1)})`, t: DOUBLE };
      fail('Double.' + name, e);
    }
    if (lib === 'Float') {
      if (name === 'isNaN') return { c: `Number.isNaN(${d(0)})`, t: BOOL };
      if (name === 'isInfinite') return { c: `J.isInfinite(${d(0)})`, t: BOOL };
      if (name === 'floatToIntBits') return { c: `J.floatToIntBits(${d(0)})`, t: INT };
      if (name === 'floatToRawIntBits') return { c: `J.floatToRawIntBits(${d(0)})`, t: INT };
      if (name === 'intBitsToFloat') return { c: `J.intBitsToFloat(${iv(0)})`, t: FLOAT };
      if (name === 'compare') return { c: `J.dcmp(${d(0)}, ${d(1)})`, t: INT };
      if (name === 'parseFloat' || (name === 'valueOf' && isString(A(0).t))) return { c: `Math.fround(J.parseDouble(${A(0).c}))`, t: name === 'valueOf' ? T('Float') : FLOAT };
      if (name === 'valueOf') return { c: `Math.fround(${d(0)})`, t: T('Float') };
      fail('Float.' + name, e);
    }
    if (lib === 'Color') {
      if (name === 'getHSBColor') return { c: `new J.AwtColor(J.HSBtoRGB(${args.map(a => this.as(a, 'double', ctx, e)).join(', ')}))`, t: T('Color') };
      if (name === 'RGBtoHSB') return { c: `J.RGBtoHSB(${[0, 1, 2].map(i => this.as(args[i], 'int', ctx, e)).join(', ')}, ${args[3].c})`, t: T('float', 1) };
      if (name === 'HSBtoRGB') return { c: `J.HSBtoRGB(${args.map(a => this.as(a, 'double', ctx, e)).join(', ')})`, t: INT };
      fail('Color.' + name, e);
    }
    if (lib === 'BigInteger') {
      if (name === 'valueOf') return { c: `new J.BigInteger(${this.as(args[0], 'long', ctx, e)})`, t: T('BigInteger') };
      fail('BigInteger.' + name, e);
    }
    if (lib === 'Boolean') {
      if (name === 'valueOf') return { c: isString(A(0).t) ? `(${A(0).c}.toLowerCase() === "true")` : A(0).c, t: T('Boolean') };
      if (name === 'parseBoolean') return { c: `(String(${A(0).c}).toLowerCase() === "true")`, t: BOOL };
      fail('Boolean.' + name, e);
    }
    if (lib === 'Character') {
      const c0 = iv(0);
      const m = { isDigit: BOOL, isWhitespace: BOOL, isLetter: BOOL, isLetterOrDigit: BOOL, isUpperCase: BOOL, isLowerCase: BOOL, toLowerCase: CHAR, toUpperCase: CHAR, isSpaceChar: BOOL };
      if (m[name]) return { c: `J.ch_${name}(${c0})`, t: m[name] };
      if (name === 'valueOf') return { c: c0, t: T('Character') };
      if (name === 'toString') return { c: `String.fromCharCode(${c0})`, t: STRING };
      if (name === 'digit') return { c: `J.ch_digit(${c0}, ${iv(1)})`, t: INT };
      fail('Character.' + name, e);
    }
    if (lib === 'String') {
      if (name === 'valueOf') {
        if (n === 1 && isArray(A(0).t) && A(0).t.name === 'char') return { c: `J.charsToString(${A(0).c})`, t: STRING };
        return { c: this.str(A(0), ctx, e), t: STRING };
      }
      if (name === 'format') {
        let a = args;
        if (a.length && a[0].t.name === 'Locale') a = a.slice(1);
        const fmt = e.args[args.length - a.length];
        if (!fmt || fmt.k !== 'lit' || fmt.str === undefined) fail('String.format needs a literal format', e);
        // the conversions, in order: %s / %b get Java's string form of the static type, the others the value
        const convs = [...fmt.str.matchAll(/%(\d+\$)?[-#+ 0,(]*\d*(?:\.\d+)?([a-zA-Z%])/g)].map(m => { if (m[1]) fail('indexed format arguments', e); return m[2]; }).filter(c => c !== '%' && c !== 'n');
        const vals = a.slice(1);
        if (convs.length !== vals.length) fail('String.format: ' + convs.length + ' conversions, ' + vals.length + ' arguments', e);
        const vs = vals.map((v, i) => /[sS]/.test(convs[i]) ? this.str(v, ctx, e) : /[bB]/.test(convs[i]) ? (isBool(v.t) ? v.c : `(${v.c} != null)`) :
          /[eEfgG]/.test(convs[i]) ? this.as(v, 'double', ctx, e) : (isLong(v.t) || isIntLike(v.t)) ? v.c : fail('String.format argument ' + tstr(v.t), e));
        return { c: `J.format(${a[0].c}${vs.map(v => ', ' + v).join('')})`, t: STRING };
      }
      fail('String.' + name, e);
    }
    // java.time: dc_fractcolor reads the time of day (its time parameter, set after the seed, replaces it)
    if (lib === 'ZoneId' && name === 'systemDefault' && !n) return { c: 'null', t: T('ZoneId') };
    if (lib === 'LocalTime' && name === 'now') return { c: 'J.secondOfDay()', t: T('LocalTime') };
    if (lib === 'System') {
      if (name === 'arraycopy') return { c: `J.arraycopy(${A(0).c}, ${iv(1)}, ${A(2).c}, ${iv(3)}, ${iv(4)})`, t: VOID };
      if (name === 'currentTimeMillis') return { c: 'BigInt(Date.now())', t: LONG };
      if (name === 'nanoTime') return { c: 'J.nanoTime()', t: LONG };
      fail('System.' + name, e);
    }
    if (lib === 'Arrays') {
      if (name === 'fill') {
        if (n === 2) return { c: `${A(0).c}.fill(${this.conv(A(1), elemOf(A(0).t), ctx, e)})`, t: VOID };
        return { c: `${A(0).c}.fill(${this.conv(A(3), elemOf(A(0).t), ctx, e)}, ${iv(1)}, ${iv(2)})`, t: VOID };
      }
      if (name === 'equals') return { c: `J.arraysEquals(${A(0).c}, ${A(1).c})`, t: BOOL };
      if (name === 'hashCode') return { c: `J.arraysHashCode(${A(0).c}, ${JSON.stringify(A(0).t.name)})`, t: INT };
      if (name === 'sort') {
        if (n === 1) return { c: isPrim(elemOf(A(0).t)) ? `${A(0).c}.sort()` : `J.sortObjects(${A(0).c})`, t: VOID };
        if (n === 2) return { c: `J.sortCmp(${A(0).c}, ${A(1).c})`, t: VOID };
        if (n === 3) return { c: `J.sortRange(${A(0).c}, ${iv(1)}, ${iv(2)})`, t: VOID };
      }
      if (name === 'copyOf') return { c: `J.copyOf(${A(0).c}, ${iv(1)})`, t: A(0).t };
      if (name === 'copyOfRange') return { c: `J.copyOfRange(${A(0).c}, ${iv(1)}, ${iv(2)})`, t: A(0).t };
      fail('Arrays.' + name, e);
    }
    if (lib === 'Pattern') {
      if (name === 'compile') return { c: `new J.Pattern(${A(0).c}${n > 1 ? ', ' + iv(1) : ''})`, t: T('Pattern') };
      if (name === 'matches') return { c: `new J.Pattern(${A(0).c}).matcher(${A(1).c}).matches()`, t: BOOL };
      if (name === 'quote') return { c: `J.patternQuote(${A(0).c})`, t: STRING };
      fail('Pattern.' + name, e);
    }
    if (lib === 'Base64') {
      if (name === 'getDecoder' || name === 'getMimeDecoder') return { c: 'J.base64Decoder', t: T('Base64Decoder') };
      fail('Base64.' + name, e);
    }
    if (lib === 'Collections') {
      if (name === 'sort') return { c: n === 1 ? `J.sortObjects(${A(0).c})` : `J.sortCmp(${A(0).c}, ${A(1).c})`, t: VOID };
      if (name === 'reverse') return { c: `${A(0).c}.reverse()`, t: VOID };
      fail('Collections.' + name, e);
    }
    fail('unknown library call ' + lib + '.' + name, e);
  }

  libInstance(cls, tgt, name, args, ctx, e) {
    const n0 = (a) => a.length;
    cls = normType({ name: cls, dims: 0 }).name;
    if (cls === 'Number' || (cls === 'Object' && /Value$/.test(name))) {
      const map = { intValue: ['J.numI', INT], longValue: ['J.numL', LONG], doubleValue: ['J.numD', DOUBLE], floatValue: ['J.numF', FLOAT] };
      if (map[name]) return { c: `${map[name][0]}(${tgt.c})`, t: map[name][1] };
    }
    if (BOX[cls] && !['equals', 'hashCode', 'toString', 'compareTo'].includes(name)) {
      // Integer.intValue() etc.: the value itself, converted
      const map = { intValue: 'int', longValue: 'long', doubleValue: 'double', floatValue: 'float', booleanValue: 'boolean', charValue: 'char', shortValue: 'short', byteValue: 'byte' };
      if (!map[name]) fail(cls + '.' + name, e);
      return { c: this.primConv({ c: tgt.c }, BOX[cls], map[name], e), t: T(map[name]) };
    }
    // a layer's palette: Campfire layers hold [r, g, b] arrays, the runtime wraps them as an RGBPalette
    if (name === 'printStackTrace' && (EXCEPTIONS.has(cls) || cls === 'Throwable')) return { c: 'void 0', t: VOID };
    if (cls === 'BigInteger' && !['intValue', 'longValue', 'doubleValue', 'compareTo', 'equals', 'toString', 'signum'].includes(name))
      return { c: `${tgt.c}.${name}(${args.map(a => name === 'pow' ? this.as(a, 'int', ctx, e) : a.c).join(', ')})`, t: T('BigInteger') };
    // pContext.getRandGen(): an AbstractRandomGenerator (translated from source) over pContext.random()
    if (cls === 'FlameTransformationContext' && name === 'getRandGen' && !args.length) {
      const rg = this.resolveClass('AbstractRandomGenerator', ctx.ci);
      if (!rg) fail('getRandGen needs AbstractRandomGenerator', e);
      return { c: `J.ctxRandGen(${tgt.c})`, t: T(rg.js) };
    }
    if (cls === 'Layer' && name === 'getPalette' && !args.length) return { c: `J.rgbPalette(${tgt.c})`, t: T('RGBPalette') };
    if (cls === 'RGBColor' && /^set(Red|Green|Blue)$/.test(name)) return { c: `${tgt.c}.${name}(${this.as(args[0], 'int', ctx, e)})`, t: VOID };
    // RGBPalette.createRenderPalette: the palette as RenderColors (tools/jstub's RenderColor, translated with the variation)
    // the renderer, for its flame's white level (J.flameRenderer: the context's own, or JWildfire's default 200)
    if (cls === 'FlameTransformationContext' && name === 'getFlameRenderer' && !args.length) return { c: `J.flameRenderer(${tgt.c})`, t: T('FlameRenderer') };
    if (cls === 'RGBPalette' && name === 'createRenderPalette') {
      const rc = this.resolveClass('RenderColor', ctx.ci);
      if (!rc) fail('createRenderPalette needs RenderColor', e);
      return { c: `J.renderPalette(${tgt.c}, ${rc.js}, ${this.as(args[0], 'double', ctx, e)})`, t: T(rc.js, 1) };
    }
    if (cls === 'RGBPalette' && name === 'getColor') return { c: `${tgt.c}.getColor(${this.as(args[0], 'int', ctx, e)})`, t: T('RGBColor') };
    // a debugging dump to a PrintStream (csk.taprats Map.dump): dropped, as System.err.println is
    if (cls === 'PrintStream' && ['println', 'print', 'flush'].includes(name)) return { c: 'void 0', t: VOID };
    // a URL is its path text (see getResource)
    if (cls === 'URL' && ['getPath', 'toString', 'getFile'].includes(name)) return { c: tgt.c, t: STRING };
    // streams, as far as the variations use them: list.stream().mapToDouble(o -> ...).sum() (brush_stroke_wf)
    if (['ArrayList', 'List', 'LinkedList', 'Vector'].includes(cls) && name === 'stream' && !args.length) return { c: `J.toArr(${tgt.c})`, t: { name: 'Stream', dims: 0, args: [targ(tgt.t, 0)] } };
    if (cls === 'Stream' && name === 'mapToDouble' && args.length === 1) return { c: `${tgt.c}.map(${this.lambdaFn(args[0].lam, [targ(tgt.t, 0)], DOUBLE, ctx, e)})`, t: T('DoubleStream') };
    if (cls === 'DoubleStream' && name === 'sum' && !args.length) return { c: `J.dstreamSum(${tgt.c})`, t: DOUBLE };
    if (cls === 'LocalTime' && name === 'toSecondOfDay' && !n0(args)) return { c: tgt.c, t: INT };
    const table = LIB_INSTANCE[cls] || JWF_INSTANCE[cls];
    if (!table) fail('method ' + name + ' on ' + cls, e);
    let rt = table[name];
    if (typeof rt === 'function') rt = rt(args);
    if (!rt) fail('unknown method ' + cls + '.' + name, e);
    rt = this.genericRet(cls, name, tgt.t, args, rt);
    const r = tgt.c;
    const n = args.length;
    const iv = i => this.as(args[i], 'int', ctx, e);
    const sv = i => this.str(args[i], ctx, e);
    if (cls === 'String') {
      switch (name) {
        case 'length': return { c: `${r}.length`, t: INT };
        case 'charAt': return { c: `J.charAt(${r}, ${iv(0)})`, t: CHAR };
        case 'equals': return { c: `(${r} === ${args[0].c})`, t: BOOL };
        case 'equalsIgnoreCase': return { c: `J.eqIgnoreCase(${r}, ${args[0].c})`, t: BOOL };
        case 'substring': return { c: n === 1 ? `J.substring(${r}, ${iv(0)})` : `J.substring(${r}, ${iv(0)}, ${iv(1)})`, t: STRING };
        case 'indexOf': case 'lastIndexOf': {
          const needle = isIntLike(args[0].t) ? `String.fromCharCode(${iv(0)})` : args[0].c;
          return { c: `${r}.${name}(${needle}${n > 1 ? ', ' + iv(1) : ''})`, t: INT };
        }
        case 'startsWith': return { c: `${r}.startsWith(${args[0].c}${n > 1 ? ', ' + iv(1) : ''})`, t: BOOL };
        case 'endsWith': return { c: `${r}.endsWith(${args[0].c})`, t: BOOL };
        case 'trim': return { c: `J.trim(${r})`, t: STRING };
        case 'toLowerCase': return { c: `${r}.toLowerCase()`, t: STRING };
        case 'toUpperCase': return { c: `${r}.toUpperCase()`, t: STRING };
        case 'split': return { c: `J.split(${r}, ${args[0].c}${n > 1 ? ', ' + iv(1) : ''})`, t: T('String', 1) };
        case 'replace': {
          if (isIntLike(args[0].t)) return { c: `J.replaceAllLit(${r}, String.fromCharCode(${iv(0)}), String.fromCharCode(${iv(1)}))`, t: STRING };
          return { c: `J.replaceAllLit(${r}, ${sv(0)}, ${sv(1)})`, t: STRING };
        }
        case 'replaceAll': return { c: `J.replaceAll(${r}, ${args[0].c}, ${args[1].c})`, t: STRING };
        case 'replaceFirst': return { c: `J.replaceFirst(${r}, ${args[0].c}, ${args[1].c})`, t: STRING };
        case 'contains': return { c: `${r}.includes(${sv(0)})`, t: BOOL };
        case 'isEmpty': return { c: `(${r}.length === 0)`, t: BOOL };
        case 'hashCode': return { c: `J.strHash(${r})`, t: INT };
        case 'compareTo': return { c: `J.strCompare(${r}, ${args[0].c})`, t: INT };
        case 'toCharArray': return { c: `J.toCharArray(${r})`, t: T('char', 1) };
        case 'matches': return { c: `new J.Pattern(${args[0].c}).matcher(${r}).matches()`, t: BOOL };
        case 'concat': return { c: `(${r} + ${args[0].c})`, t: STRING };
        case 'getBytes': return { c: r, t: T('byte', 1) }; // resources stay text in Campfire
        case 'toString': case 'intern': return { c: r, t: STRING };
      }
    }
    if (cls === 'StringBuilder' || cls === 'StringBuffer') {
      switch (name) {
        case 'append': return { c: `${r}.append(${sv(0)})`, t: T('StringBuilder') };
        case 'insert': return { c: `${r}.insert(${iv(0)}, ${this.str(args[1], ctx, e)})`, t: T('StringBuilder') };
        case 'charAt': return { c: `${r}.charAt(${iv(0)})`, t: CHAR };
        case 'setCharAt': return { c: `${r}.setCharAt(${iv(0)}, ${iv(1)})`, t: VOID };
        case 'setLength': return { c: `${r}.setLength(${iv(0)})`, t: VOID };
        case 'deleteCharAt': return { c: `${r}.deleteCharAt(${iv(0)})`, t: T('StringBuilder') };
        case 'indexOf': return { c: `${r}.toString().indexOf(${args[0].c})`, t: INT };
      }
      return { c: `${r}.${name}(${args.map(a => a.c).join(', ')})`, t: rt };
    }
    if (cls === 'Object' || cls === 'Throwable' || EXCEPTIONS.has(cls)) {
      if (name === 'equals') return { c: `J.eq(${r}, ${args[0].c})`, t: BOOL };
      if (name === 'hashCode') return { c: `J.hash(${r})`, t: INT };
      if (name === 'toString') return { c: `J.str(${r})`, t: STRING };
      if (name === 'getMessage') return { c: `${r}.message`, t: STRING };
    }
    if (cls === 'Random') {
      if (name === 'nextInt' && n === 1) return { c: `${r}.nextInt(${iv(0)})`, t: INT };
      if (name === 'setSeed') return { c: `${r}.setSeed(${this.as(args[0], 'long', ctx, e)})`, t: VOID };
    }
    if (cls === 'Matcher' && name === 'group' && n === 1) return { c: `${r}.group(${iv(0)})`, t: STRING };
    if (cls === 'Matcher' && (name === 'start' || name === 'end') && n === 1) return { c: `${r}.${name}(${iv(0)})`, t: INT };
    if (['ArrayList', 'HashMap', 'HashSet', 'Set', 'Collection', 'List', 'Map', 'LinkedList', 'Vector', 'Stack', 'Hashtable', 'ConcurrentHashMap', 'LinkedHashMap', 'TreeMap', 'LinkedHashSet'].includes(cls)) {
      if (cls === 'ArrayList' || cls === 'List' || cls === 'LinkedList' || cls === 'Vector' || cls === 'Stack') {
        if (['elementAt', 'removeElementAt', 'setSize'].includes(name)) return { c: `${r}.${name}(${iv(0)})`, t: rt };
        if (name === 'setElementAt' || name === 'insertElementAt') return { c: `${r}.${name}(${args[0].c}, ${iv(1)})`, t: VOID };
        if (name === 'remove') { if (isIntLike(args[0].t)) return { c: `${r}.removeAt(${iv(0)})`, t: OBJECT }; return { c: `${r}.removeObj(${args[0].c})`, t: BOOL }; }
        if (name === 'add' && n === 2) return { c: `${r}.insert(${iv(0)}, ${args[1].c})`, t: VOID };
        if (name === 'get' || name === 'set') return { c: `${r}.${name}(${[iv(0), ...args.slice(1).map(a => a.c)].join(', ')})`, t: rt };
      }
      return { c: `${r}.${name}(${args.map(a => a.c).join(', ')})`, t: rt };
    }
    // generic: Iterator, Random, Pattern, Matcher, XYZPoint, XForm, context
    if (cls === 'FlameTransformationContext' && name === 'random' && n === 1) return { c: `${r}.random(${iv(0)})`, t: INT };
    return { c: `${r}.${name}(${args.map(a => a.c).join(', ')})`, t: rt };
  }

  // library return types with the receiver's type arguments (List<double[]>.get -> double[])
  genericRet(cls, name, t, args, rt) {
    const listy = ['ArrayList', 'List', 'LinkedList', 'Vector', 'Stack'].includes(cls), mappy = ['HashMap', 'Map', 'LinkedHashMap', 'TreeMap', 'Hashtable', 'ConcurrentHashMap'].includes(cls);
    const setty = ['HashSet', 'Set', 'LinkedHashSet', 'Collection'].includes(cls);
    if (name === 'toArray' && args.length === 1 && isArray(args[0].t)) return args[0].t;
    if (!t.args) return rt;
    const E0 = targ(t, 0), E1 = targ(t, 1);
    if (listy && ['get', 'set', 'remove'].includes(name) && rt === OBJECT) return E0;
    if ((listy || setty) && name === 'iterator') return { name: 'Iterator', dims: 0, args: [E0] };
    if (mappy && ['get', 'put', 'remove'].includes(name)) return E1;
    if (mappy && name === 'keySet') return { name: 'Set', dims: 0, args: [E0] };
    if (mappy && name === 'entrySet') return { name: 'Set', dims: 0, args: [{ name: 'Entry', dims: 0, args: [E0, E1] }] };
    if (cls === 'Entry' && name === 'getKey') return E0;
    if (cls === 'Entry' && (name === 'getValue' || name === 'setValue')) return E1;
    if (mappy && name === 'values') return { name: 'Collection', dims: 0, args: [E1] };
    if (cls === 'Iterator' && name === 'next') return E0;
    return rt;
  }

  ctorCall(e, ctx) {
    const args = this.argList(e.args, ctx);
    const ci = ctx.ci;
    if (e.which === 'this') { const pick = this.pickOverload(ci.ctors, args, e, 'this'); return { c: `this.${pick.js}(${this.callArgs(args, pick.params, ctx)})`, t: VOID }; }
    if (ci.superInfo) {
      if (!ci.superInfo.ctors.length) { if (args.length) fail('no super constructor', e); return { c: 'void 0', t: VOID }; }
      const pick = this.pickOverload(ci.superInfo.ctors, args, e, 'super'); return { c: `super.${pick.js}(${this.callArgs(args, pick.params, ctx)})`, t: VOID };
    }
    if (ci.superName && EXCEPTIONS.has(ci.superName)) return { c: args.length ? `(this.message = ${this.str(args[0], ctx, e)}, this.jmsg = ${args[0].c})` : 'void 0', t: VOID };
    if (args.length) fail('super(...) with arguments', e);
    return { c: 'void 0', t: VOID };
  }

  // ---------------------------------------------------------------- object creation
  newObj(e, ctx) {
    const name = normType({ name: e.type, dims: 0 }).name;
    const args = this.argList(e.args, ctx);
    const ci = this.resolveClass(name, ctx.ci);
    if (ci) {
      // an inner (non-static) class instance gets its enclosing instance as $outer
      let mk = `new ${ci.js}()`;
      if (!ci.isStatic) { if (ctx.isStatic) fail('inner class instance in a static context', e); mk = `J.withOuter(${mk}, ${this.outerRef(ctx, ci.outer, e)})`; }
      if (!ci.ctors.length) { if (args.length) fail('no constructor ' + name, e); return { c: mk, t: T(ci.js), ci }; }
      const pick = this.pickOverload(ci.ctors, args, e, 'new ' + name);
      return { c: `${mk}.${pick.js}(${this.callArgs(args, pick.params, ctx)})`, t: T(ci.js) };
    }
    const n = args.length;
    switch (name) {
      case 'StringBuilder': case 'StringBuffer': return { c: `new J.StringBuilder(${n ? (isIntLike(args[0].t) ? '' : this.str(args[0], ctx, e)) : ''})`, t: T('StringBuilder') };
      case 'String':
        if (!n) return { c: '""', t: STRING };
        if (isArray(args[0].t) && args[0].t.name === 'char') return { c: n === 3 ? `J.charsToString(${args[0].c}, ${this.as(args[1], 'int', ctx, e)}, ${this.as(args[2], 'int', ctx, e)})` : `J.charsToString(${args[0].c})`, t: STRING };
        if (isArray(args[0].t) && args[0].t.name === 'byte') return { c: `J.bytesToString(${args[0].c})`, t: STRING };
        return { c: `String(${args[0].c})`, t: STRING };
      case 'ArrayList': case 'LinkedList': case 'Vector': return { c: `new J.ArrayList(${args.map(a => isIntLike(a.t) ? '' : a.c).join('')})`, t: { name: 'ArrayList', dims: 0, args: (e.targs || []).map(normType) } };
      case 'Dimension': return { c: n ? `{ width: ${this.as(args[0], 'int', ctx, e)}, height: ${this.as(args[1], 'int', ctx, e)} }` : '{ width: 0, height: 0 }', t: T('Dimension') };
      case 'URL': return { c: this.str(args[0], ctx, e), t: T('URL') };
      case 'StringTokenizer': return { c: `new J.StringTokenizer(${args.map(a => this.str(a, ctx, e)).join(', ')})`, t: T('StringTokenizer') };
      case 'Stack': return { c: 'new J.Stack()', t: { name: 'Stack', dims: 0, args: (e.targs || []).map(normType) } };
      case 'HashMap': case 'LinkedHashMap': case 'TreeMap': case 'Hashtable': case 'ConcurrentHashMap':
        if (name === 'TreeMap') fail('TreeMap is not supported', e);
        return { c: `new J.HashMap(${args.map(a => isIntLike(a.t) || isDoubleLike(a.t) ? '' : a.c).filter(Boolean).join(', ')})`, t: T('HashMap') };
      case 'HashSet': case 'LinkedHashSet': return { c: `new J.HashSet(${args.map(a => isIntLike(a.t) || isDoubleLike(a.t) ? '' : a.c).filter(Boolean).join(', ')})`, t: T('HashSet') };
      case 'Random': return { c: n ? `new J.Random(${this.as(args[0], 'long', ctx, e)})` : 'new J.Random()', t: T('Random') };
      case 'XYZPoint': return { c: 'new XYZPoint()', t: T('XYZPoint') };
      case 'BigInteger': return { c: `new J.BigInteger(BigInt(${this.str(args[0], ctx, e)}))`, t: T('BigInteger') };
      case 'Color': {
        // java.awt.Color(int r, int g, int b[, int a]) / (float r, float g, float b[, float a]) / (int rgb)
        const fl = args.some(a => isDoubleLike(a.t));
        return { c: `new J.AwtColor(${fl ? 'J.AwtColor.F, ' : ''}${args.map(a => fl ? this.as(a, 'double', ctx, e) : this.as(a, 'int', ctx, e)).join(', ')})`, t: T('Color') };
      }
      case 'RGBColor': return { c: `new J.RGBColor(${args.map(a => this.as(a, 'int', ctx, e)).join(', ')})`, t: T('RGBColor') };
      case 'Integer': return { c: this.as(args[0], 'int', ctx, e), t: T('Integer') };
      case 'Double': return { c: this.as(args[0], 'double', ctx, e), t: T('Double') };
      case 'Long': return { c: this.as(args[0], 'long', ctx, e), t: T('Long') };
      case 'Object': return { c: '{}', t: OBJECT };
      case 'GZIPInputStream': case 'ByteArrayInputStream': case 'ByteArrayOutputStream': return { c: `new J.${name}(${args.map(a => a.c).join(', ')})`, t: T(name) };
    }
    if (EXCEPTIONS.has(name)) return { c: `new J.${name}(${n ? this.str(args[0], ctx, e) : ''})`, t: T(name) };
    fail('new ' + name, e);
  }
  anon(e, ctx) {
    // anonymous classes (e.g. a Comparator): methods become arrow functions closing over the enclosing scope
    const name = normType({ name: e.type, dims: 0 }).name;
    const fields = e.cls.fields.filter(f => f.name !== 'serialVersionUID');
    if (['LinkedHashMap', 'HashMap'].includes(name)) {
      // a map with overridden methods (LinkedHashMap.removeEldestEntry for an LRU cache): a JS subclass of J.LinkedHashMap
      if (fields.length || e.cls.inits.length || e.cls.inner.length) fail('anonymous map with fields', e);
      const args = this.argList(e.args, ctx);
      const accessOrder = args.length === 3 ? args[2].c : 'false';
      const ms = e.cls.methods.map(m => {
        const c2 = { ci: ctx.ci, isStatic: ctx.isStatic, scopes: [...ctx.scopes, new Map()], ret: normType(m.ret), thisRef: 'this', anonLib: 'LinkedHashMap' };
        const ps = m.params.map(p => this.declLocal(c2, p.name, normType(p.type)));
        return `${jsName(m.name)}(${ps.join(', ')}) ${this.block(m.body, c2)}`;
      });
      return { c: `new (class extends J.LinkedHashMap { ${ms.join(' ')} })(${accessOrder})`, t: { name: 'Map', dims: 0, args: (e.targs || []).map(normType) } };
    }
    if (e.args.length) fail('anonymous class with constructor arguments', e);
    if (fields.length || e.cls.inits.length || e.cls.inner.length) fail('anonymous class with fields', e);
    const ms = e.cls.methods.map(m => {
      const c2 = { ci: ctx.ci, isStatic: ctx.isStatic, scopes: [...ctx.scopes, new Map()], ret: normType(m.ret), thisRef: ctx.thisRef };
      const ps = m.params.map(p => this.declLocal(c2, p.name, normType(p.type)));
      return `${jsName(m.name)}: (${ps.join(', ')}) => ${this.block(m.body, c2)}`;
    });
    return { c: `({ ${ms.join(', ')} })`, t: T(name) };
  }
  newArray(e, ctx) {
    const t = normType(e.type);
    const sizes = e.sizes.map(s => this.as(this.expr(s, ctx), 'int', ctx, s));
    const leafT = T(t.name, t.dims - sizes.length);
    let leaf;
    if (leafT.dims === 0) {
      const ctor = this.typedArrayCtor(leafT);
      leaf = ctor ? `n => new ${ctor}(n)` : leafT.name === 'boolean' ? 'n => new Array(n).fill(false)' : 'n => new Array(n).fill(null)';
    } else leaf = 'n => new Array(n).fill(null)';
    if (sizes.length === 1) {
      const ctor = leafT.dims === 0 ? this.typedArrayCtor(leafT) : null;
      if (ctor) return { c: `new ${ctor}(${sizes[0]})`, t };
      if (leafT.dims === 0 && leafT.name === 'boolean') return { c: `new Array(${sizes[0]}).fill(false)`, t };
      return { c: `new Array(${sizes[0]}).fill(null)`, t };
    }
    return { c: `J.newMulti([${sizes.join(', ')}], ${leaf})`, t };
  }

  cast(e, ctx) {
    const t = this.qualify(normType(e.type), ctx.ci);
    const r = this.expr(e.e, ctx);
    if (isPrim(t)) {
      const f = unbox(r.t);
      if (!isPrim(f)) {
        if (f.name === 'Object' || f.name === 'Number') return { c: r.c, t }; // (int) obj: unbox
        fail('cast ' + tstr(r.t) + ' to ' + tstr(t), e);
      }
      if (f.name === 'boolean' || t.name === 'boolean') { if (f.name !== t.name) fail('boolean cast', e); return r; }
      // (int) Math.round(x) without a BigInt round trip
      if (r.round && (t.name === 'int' || t.name === 'double')) return { c: t.name === 'int' ? `J.d2i(J.jround(${r.round}))` : `J.jround(${r.round})`, t };
      const c = this.primConv(r, f.name, t.name, e);
      const out = { c: c === r.c ? r.c : `(${c})`, t };
      if (r.lit !== undefined) { const lt = this.literalCast(r.lit, f.name, t.name); if (lt !== undefined) { out.lit = lt; out.c = typeof lt === 'bigint' ? String(lt) + 'n' : numStr(lt); } }
      return out;
    }
    return { c: r.c, t };
  }
  literalCast(v, from, to) {
    try {
      if (to === 'long') return (from === 'double' || from === 'float') ? undefined : BigInt(v);
      if (from === 'long') { if (to === 'int') return Number(BigInt.asIntN(32, v)); if (to === 'double') return Number(v); return undefined; }
      if (to === 'double') return Number(v);
      if (to === 'float') return Math.fround(Number(v));
      if (to === 'int' && (from === 'int' || from === 'char' || from === 'short' || from === 'byte')) return v;
    } catch (_) { /* fall through */ }
    return undefined;
  }
  instanceOf(e, ctx) {
    const r = this.expr(e.e, ctx);
    const t = normType(e.type);
    if (t.dims > 0) {
      const ctor = this.typedArrayCtor(elemOf(t));
      return { c: ctor ? `(${r.c} instanceof ${ctor})` : `Array.isArray(${r.c})`, t: BOOL };
    }
    const prim = { Integer: 'number', Double: 'number', Long: 'bigint', String: 'string', Boolean: 'boolean' }[t.name];
    if (prim) return { c: `(typeof ${r.c} === "${prim}")`, t: BOOL };
    const ci = this.resolveClass(t.name, ctx.ci);
    if (ci) return { c: `(${r.c} instanceof ${ci.js})`, t: BOOL };
    if (EXCEPTIONS.has(t.name)) return { c: `(${r.c} instanceof J.${t.name})`, t: BOOL };
    fail('instanceof ' + t.name, e);
  }

  // ---------------------------------------------------------------- operators
  unary(e, ctx) {
    const r = this.expr(e.e, ctx);
    const t = unbox(r.t);
    if (e.op === '!') { if (!isBool(t)) fail('! on ' + tstr(t), e); return { c: `!${r.c}`, t: BOOL }; }
    if (!isNumeric(t)) fail(e.op + ' on ' + tstr(t), e);
    const pt = promote(t, INT);
    if (e.op === '+') return { c: this.as(r, pt.name, ctx, e), t: pt, lit: r.lit };
    if (e.op === '-') {
      if (pt === LONG) return { c: `BigInt.asIntN(64, -${this.wrapL(this.as(r, 'long', ctx, e))})`, t: LONG };
      if (pt === INT) return { c: `(-${this.wrap(this.as(r, 'int', ctx, e))} | 0)`, t: INT };
      return { c: `(-${this.wrap(r.c)})`, t: pt };
    }
    if (e.op === '~') {
      if (pt === LONG) return { c: `(~${this.wrapL(this.as(r, 'long', ctx, e))})`, t: LONG };
      if (pt === INT) return { c: `(~${this.wrap(this.as(r, 'int', ctx, e))})`, t: INT };
      fail('~ on ' + tstr(t), e);
    }
    fail('unary ' + e.op, e);
  }
  wrap(c) { return /^[\w.$]+$/.test(c) || /^\(.*\)$/.test(c) && balanced(c) ? c : `(${c})`; }
  wrapL(c) { return this.wrap(c); }

  // the operation `a op b` in type pt, a and b already converted to pt
  arith(op, a, b, pt, node) {
    if (pt === LONG) {
      switch (op) {
        case '+': case '-': case '*': return `BigInt.asIntN(64, ${a} ${op} ${b})`;
        case '/': return `J.ldiv(${a}, ${b})`;
        case '%': return `J.lmod(${a}, ${b})`;
        case '&': case '|': case '^': return `(${a} ${op} ${b})`;
      }
    } else if (pt === INT) {
      switch (op) {
        case '+': case '-': return `((${a} ${op} ${b}) | 0)`;
        case '*': return `Math.imul(${a}, ${b})`;
        case '/': return `J.idiv(${a}, ${b})`;
        case '%': return `J.imod(${a}, ${b})`;
        case '&': case '|': case '^': return `(${a} ${op} ${b})`;
      }
    } else if (pt === FLOAT) {
      if ('+-*/%'.includes(op)) return `Math.fround(${a} ${op} ${b})`;
    } else if (pt === DOUBLE) {
      if ('+-*/%'.includes(op)) return `(${a} ${op} ${b})`;
    } else if (pt === BOOL) {
      if (op === '&' || op === '|' || op === '^') return `J.bool(${a} ${op} ${b})`;
    }
    fail('operator ' + op + ' on ' + tstr(pt), node);
  }
  shift(op, a, b, lt, node) {
    // shift distance: int masked; left operand type decides
    if (lt === LONG) {
      if (op === '<<') return `BigInt.asIntN(64, ${a} << BigInt(${b} & 63))`;
      if (op === '>>') return `(${a} >> BigInt(${b} & 63))`;
      return `BigInt.asIntN(64, BigInt.asUintN(64, ${a}) >> BigInt(${b} & 63))`;
    }
    if (op === '>>>') return `((${a} >>> ${b}) | 0)`;
    return `(${a} ${op} ${b})`;
  }

  binary(e, ctx) {
    const op = e.op;
    if (op === '&&' || op === '||') return { c: `(${this.cond(e.l, ctx)} ${op} ${this.cond(e.r, ctx)})`, t: BOOL };
    const l = this.expr(e.l, ctx), r = this.expr(e.r, ctx);
    if (op === '+' && (isString(l.t) || isString(r.t))) return { c: `(${this.str(l, ctx, e)} + ${this.str(r, ctx, e)})`, t: STRING };
    if (op === '==' || op === '!=') {
      const js = op === '==' ? '===' : '!==';
      const lu = unbox(l.t), ru = unbox(r.t);
      const lp = isPrim(l.t) && l.t.dims === 0, rp = isPrim(r.t) && r.t.dims === 0;
      if ((lp || rp) && isNumeric(lu) && isNumeric(ru)) {
        const pt = promote(lu, ru);
        return { c: `(${this.as(l, pt.name, ctx, e)} ${js} ${this.as(r, pt.name, ctx, e)})`, t: BOOL };
      }
      return { c: `(${l.c} ${js} ${r.c})`, t: BOOL };
    }
    if (['<', '>', '<=', '>='].includes(op)) {
      const pt = promote(l.t, r.t);
      if (!isNumeric(l.t) || !isNumeric(r.t)) fail('compare ' + tstr(l.t) + ' ' + tstr(r.t), e);
      return { c: `(${this.as(l, pt.name, ctx, e)} ${op} ${this.as(r, pt.name, ctx, e)})`, t: BOOL };
    }
    if (['<<', '>>', '>>>'].includes(op)) {
      const lt = promote(l.t, INT);
      if (!isIntegral(l.t) || !isIntegral(r.t)) fail('shift on ' + tstr(l.t), e);
      return { c: this.shift(op, this.as(l, lt.name, ctx, e), this.as(r, 'int', ctx, e), lt, e), t: lt };
    }
    if (['&', '|', '^'].includes(op) && isBool(l.t) && isBool(r.t)) return { c: this.arith(op, l.c, r.c, BOOL, e), t: BOOL };
    if (!isNumeric(l.t) || !isNumeric(r.t)) fail('operator ' + op + ' on ' + tstr(l.t) + ', ' + tstr(r.t), e);
    const pt = promote(l.t, r.t);
    const res = { c: this.arith(op, this.as(l, pt.name, ctx, e), this.as(r, pt.name, ctx, e), pt, e), t: pt };
    // fold integer constants (keeps literals usable as switch labels and long literals exact)
    if (l.lit !== undefined && r.lit !== undefined && (pt === INT || pt === LONG)) {
      try {
        const v = this.foldConst(op, l.lit, r.lit, pt);
        if (v !== undefined) { res.lit = v; res.c = pt === LONG ? String(v) + 'n' : String(v); }
      } catch (_) { /* leave unfolded */ }
    }
    return res;
  }
  foldConst(op, a, b, pt) {
    if (pt === LONG) {
      a = BigInt(a); b = BigInt(b);
      const w = x => BigInt.asIntN(64, x);
      switch (op) { case '+': return w(a + b); case '-': return w(a - b); case '*': return w(a * b); case '&': return a & b; case '|': return a | b; case '^': return a ^ b; }
      return undefined;
    }
    a = Number(a); b = Number(b);
    switch (op) { case '+': return (a + b) | 0; case '-': return (a - b) | 0; case '*': return Math.imul(a, b); case '&': return a & b; case '|': return a | b; case '^': return a ^ b; case '/': return b ? (a / b) | 0 : undefined; case '%': return b ? a % b : undefined; }
    return undefined;
  }

  ternary(e, ctx) {
    const c = this.cond(e.c, ctx);
    const a = this.expr(e.a, ctx), b = this.expr(e.b, ctx);
    let t;
    const au = unbox(a.t), bu = unbox(b.t);
    if (isPrim(au) && isPrim(bu) && isNumeric(au) && isNumeric(bu)) {
      if (tstr(au) === tstr(bu)) t = au;
      else if ((a.lit !== undefined && isIntLike(au) && bu.name === 'char') || (b.lit !== undefined && isIntLike(bu) && au.name === 'char')) t = CHAR;
      else t = promote(au, bu);
      // keep a boxed type when both are the same boxed type (may be null)
      if (tstr(a.t) === tstr(b.t)) t = a.t;
      if (!isPrim(t)) return { c: `(${c} ? ${a.c} : ${b.c})`, t };
      return { c: `(${c} ? ${this.as(a, t.name, ctx, e)} : ${this.as(b, t.name, ctx, e)})`, t };
    }
    if (isBool(au) && isBool(bu)) t = BOOL;
    else if (a.t.name === 'null') t = b.t; else t = a.t;
    if (isPrim(t) && (a.t.name === 'null' || b.t.name === 'null')) t = T(Object.keys(BOX).find(k => BOX[k] === t.name));
    return { c: `(${c} ? ${a.c} : ${b.c})`, t };
  }

  // lvalue: {get, set(v)} helpers; target evaluated once
  lvalue(e, ctx) {
    if (e.k === 'paren') return this.lvalue(e.e, ctx);
    if (e.k === 'name' || e.k === 'field') {
      const r = e.k === 'name' ? this.name(e, ctx) : this.fieldAccess(e, ctx);
      if (!r.lv) fail('not assignable', e);
      // obj.f where obj is an expression with side effects: evaluate once via temp
      return { ref: r.c, t: r.t, pre: '' };
    }
    if (e.k === 'index') {
      const a = this.expr(e.e, ctx);
      if (!isArray(a.t)) fail('indexing ' + tstr(a.t), e);
      const i = this.expr(e.idx, ctx);
      return { ref: `${a.c}[${this.as(i, 'int', ctx, e.idx)}]`, t: elemOf(a.t), arr: a.c, idx: this.as(i, 'int', ctx, e.idx), pre: '' };
    }
    fail('not assignable: ' + e.k, e);
  }
  assign(e, ctx, needValue) {
    const lv = this.lvalue(e.lhs, ctx);
    const t = lv.t;
    if (e.op === '=') {
      const v = e.rhs.k === 'arrayInit' ? this.arrayInitCode(e.rhs, t, ctx) : this.conv(this.expr(e.rhs, ctx), t, ctx, e);
      return { c: needValue ? `(${lv.ref} = ${v})` : `${lv.ref} = ${v}`, t };
    }
    const op = e.op.slice(0, -1);
    const r = this.expr(e.rhs, ctx);
    // compound: x op= y  ->  x = (T)(x op y), evaluating x's subexpressions once
    let ref = lv.ref, pre = '';
    if (lv.arr && (!/^[\w.$]+$/.test(lv.arr) || !/^[\w.$]+$/.test(lv.idx))) {
      const a = '$a' + this.uid++, i = '$i' + this.uid++;
      pre = `const ${a} = ${lv.arr}, ${i} = ${lv.idx}; `;
      ref = `${a}[${i}]`;
    }
    const cur = { c: ref, t };
    let val, vt;
    if (op === '+' && isString(t)) { val = `${ref} + ${this.str(r, ctx, e)}`; vt = STRING; }
    else if (['<<', '>>', '>>>'].includes(op)) { const lt = promote(t, INT); val = this.shift(op, this.as(cur, lt.name, ctx, e), this.as(r, 'int', ctx, e), lt, e); vt = lt; }
    else if (['&', '|', '^'].includes(op) && isBool(t)) { val = this.arith(op, ref, r.c, BOOL, e); vt = BOOL; }
    else { const pt = promote(t, r.t); val = this.arith(op, this.as(cur, pt.name, ctx, e), this.as(r, pt.name, ctx, e), pt, e); vt = pt; }
    const back = (isPrim(unbox(t)) && tstr(unbox(vt)) !== tstr(unbox(t))) ? this.primConv({ c: val }, unbox(vt).name, unbox(t).name, e) : val;
    if (pre) return { c: `(() => { ${pre}return ${ref} = ${back}; })()`, t };
    return { c: needValue ? `(${ref} = ${back})` : `${ref} = ${back}`, t };
  }
  incdec(e, ctx, needValue) {
    const lv = this.lvalue(e.e, ctx);
    const t = unbox(lv.t);
    const op = e.op === '++' ? '+' : '-';
    if (lv.arr && (!/^[\w.$]+$/.test(lv.arr) || !/^[\w.$]+$/.test(lv.idx))) {
      // evaluate array and index once
      const a = '$a' + this.uid++, i = '$i' + this.uid++, o = '$o' + this.uid++;
      const nv = t.name === 'int' ? `(${o} ${op} 1) | 0` : t.name === 'long' ? `BigInt.asIntN(64, ${o} ${op} 1n)` : t.name === 'float' ? `Math.fround(${o} ${op} 1)` : ['char', 'short', 'byte'].includes(t.name) ? this.narrowInt(`${o} ${op} 1`, t.name) : `${o} ${op} 1`;
      return { c: `(() => { const ${a} = ${lv.arr}, ${i} = ${lv.idx}, ${o} = ${a}[${i}]; return ${e.k === 'preinc' ? `${a}[${i}] = ${nv}` : `(${a}[${i}] = ${nv}, ${o})`}; })()`, t };
    }
    if (t.name === 'double' || t.name === 'float' || t.name === 'long' || t.name === 'int') {
      // JS ++ / -- work on numbers and BigInts; int overflow wrap is ignored only for the statement form on locals
      if (t.name === 'int') {
        const one = `((${lv.ref} ${op} 1) | 0)`;
        if (!needValue) return { c: `${lv.ref} = ${one}`, t };
        if (e.k === 'preinc') return { c: `(${lv.ref} = ${one})`, t };
        // post: old value
        return { c: `((${lv.ref} = ${one}) ${op === '+' ? '-' : '+'} 1 | 0)`, t };
      }
      if (t.name === 'float') { const v = `Math.fround(${lv.ref} ${op} 1)`; return { c: needValue ? (e.k === 'preinc' ? `(${lv.ref} = ${v})` : `((${lv.ref} = ${v}) ${op === '+' ? '-' : '+'} 1)`) : `${lv.ref} = ${v}`, t }; }
      if (t.name === 'long') { const v = `BigInt.asIntN(64, ${lv.ref} ${op} 1n)`; return { c: needValue ? (e.k === 'preinc' ? `(${lv.ref} = ${v})` : `((${lv.ref} = ${v}) ${op === '+' ? '-' : '+'} 1n)`) : `${lv.ref} = ${v}`, t }; }
      return { c: e.k === 'preinc' ? `${e.op}${lv.ref}` : `${lv.ref}${e.op}`, t };
    }
    if (['char', 'short', 'byte'].includes(t.name)) {
      const v = this.narrowInt(`${lv.ref} ${op} 1`, t.name);
      if (!needValue) return { c: `${lv.ref} = ${v}`, t };
      if (e.k === 'preinc') return { c: `(${lv.ref} = ${v})`, t };
      return { c: `J.postNarrow(${lv.ref}, ${lv.ref} = ${v})`, t };
    }
    fail('++/-- on ' + tstr(t), e);
  }
}

function balanced(c) { let d = 0; for (let i = 0; i < c.length; i++) { if (c[i] === '(') d++; else if (c[i] === ')') { d--; if (d === 0 && i < c.length - 1) return false; } } return d === 0; }
function numStr(v) {
  if (Object.is(v, -0)) return '-0';
  if (!isFinite(v)) return v !== v ? 'NaN' : v > 0 ? 'Infinity' : '-Infinity';
  const s = String(v);
  return v < 0 ? '(' + s + ')' : s;
}

// ============================================================================================ main
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const [out, ...files] = process.argv.slice(2);
  const tr = new Translator();
  try {
    for (const f of files) tr.addFile(f);
    const header = '// GENERATED by tools/j2js.mjs from ' + files.map(f => path.basename(f)).join(', ') + '\n' +
      '// JWildfire variations (GNU LGPL 2.1 or later); see each class for its authors.\n/* eslint-disable */\n' +
      "import { VariationFunc, XYZPoint, MathLib, JMath } from './varbase.js';\nimport * as J from './j2jsrt.js';\n\n";
    tr.translate(out, header);
    console.log('translated ' + tr.classes.size + ' classes to ' + out);
  } catch (err) {
    if (err instanceof JErr) { console.error('j2js: ' + err.message); process.exit(1); }
    throw err;
  }
}
export { Translator, lex, Parser };
