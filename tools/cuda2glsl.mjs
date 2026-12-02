// cuda2glsl.mjs — translate JWildfire's GPU (CUDA-style C) variation snippets into GLSL ES 3.00.
// Snippets use the FARender template's symbols (__x, __px, __r2, __theta, RANDFLOAT(), ...).
// The translator is a small typed compiler: it parses C statements/expressions, tracks
// int/float/bool/vec types and inserts the explicit conversions GLSL requires.
// Anything it cannot translate faithfully throws, and the variation stays CPU-only.

export class Unsupported extends Error {}
const fail = (m) => { throw new Unsupported(m); };
// local names: prefix and escape '__' (reserved in GLSL)
const LN = (n) => ('l_' + n).replace(/__+/g, m => '_' + m.length + 'u_');

// ----------------------------------------------------------------- tokenizer
function tokenize(src) {
  const toks = [];
  let i = 0;
  const n = src.length;
  const ops = ['<<=', '>>=', '->', '++', '--', '&&', '||', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>'];
  while (i < n) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); if (e < 0) fail('comment'); i = e + 2; continue; }
    if (c === '#') fail('preprocessor');
    if (c === '"' || c === "'") fail('string/char literal');
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1]))) {
      const m = /^(0[xX][0-9a-fA-F]+[uUlL]*|(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][+-]?[0-9]+)?[fFlLuU]*)/.exec(src.slice(i));
      toks.push({ t: 'num', v: m[0] }); i += m[0].length; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
      toks.push({ t: 'id', v: m[0] }); i += m[0].length; continue;
    }
    const op = ops.find(o => src.startsWith(o, i));
    if (op) { toks.push({ t: 'op', v: op }); i += op.length; continue; }
    toks.push({ t: 'op', v: c }); i++;
  }
  // `struct Mat2 m;`: the FARender matrix structs are GLSL types here (mat2 / mat3)
  for (let k = toks.length - 2; k >= 0; k--) if (toks[k].v === 'struct' && /^Mat[234]$/.test(toks[k + 1].v)) toks.splice(k, 1);
  return toks;
}

// ----------------------------------------------------------------- types & builtins
const TYPE_NAMES = {
  float: 'float', double: 'float', int: 'int', long: 'int', short: 'int', bool: 'bool', unsigned: 'int', uint: 'int',
  float2: 'vec2', float3: 'vec3', float4: 'vec4', vec2: 'vec2', vec3: 'vec3', vec4: 'vec4',
  int2: 'ivec2', int3: 'ivec3', void: 'void',
  Complex: 'Complex', // the FARender kernel's complex-number struct (see tools/gpu_complex.cu)
  // the FARender kernel's matrix structs, column-major like JWildfire's js.glsl mat2 / mat3 and GLSL's
  Mat2: 'mat2', Mat3: 'mat3', Mat4: 'mat4',
};
const isMat = (t) => t === 'mat2' || t === 'mat3' || t === 'mat4';
const COMPLEX_FIELDS = ['re', 'im', 'per_fix', 'save_re', 'save_im'];
const isVec = (t) => t === 'vec2' || t === 'vec3' || t === 'vec4';
const isNum = (t) => t === 'float' || t === 'int' || isVec(t);

// math functions: name -> [glsl name, return type ('arg' = same as first arg after float promotion), arity or null]
const F = (g, ret = 'arg', ar = null) => ({ g, ret, ar });
const MATH = {
  sinf: F('sin'), sin: F('sin'), cosf: F('cos'), cos: F('cos'), tanf: F('tan'), tan: F('tan'),
  asinf: F('asin'), asin: F('asin'), acosf: F('acos'), acos: F('acos'),
  atanf: F('atan', 'arg', 1), atan2f: F('atan', 'arg', 2), atan2: F('atan', 'arg', 2),
  sinhf: F('sinh'), sinh: F('sinh'), coshf: F('cosh'), cosh: F('cosh'), tanhf: F('tanh'), tanh: F('tanh'),
  asinhf: F('asinh'), asinh: F('asinh'), acoshf: F('acosh'), acosh: F('acosh'), atanhf: F('atanh'), atanh: F('atanh'),
  expf: F('exp'), exp: F('exp'), exp2f: F('exp2'), exp2: F('exp2'), logf: F('log'), log: F('log'), log2f: F('log2'), log2: F('log2'),
  log10f: F('c_log10'), log10: F('c_log10'), log1pf: F('c_log1p'), expm1f: F('c_expm1'), j1f: F('c_j1', 'float', 1), j1: F('c_j1', 'float', 1),
  powf: F('c_pow'), pow: F('c_pow'), sqrtf: F('sqrt'), sqrt: F('sqrt'), rsqrtf: F('inversesqrt'), cbrtf: F('c_cbrt'),
  fabsf: F('abs'), fabs: F('abs'), abs: F('abs'), floorf: F('floor'), floor: F('floor'), ceilf: F('ceil'), ceil: F('ceil'),
  truncf: F('trunc'), trunc: F('trunc'), roundf: F('c_round'), round: F('c_round'), rintf: F('roundEven'), rint: F('roundEven'),
  fmodf: F('c_fmod'), fmod: F('c_fmod'), fmaxf: F('max'), fmax: F('max'), max: F('max'), fminf: F('min'), fmin: F('min'), min: F('min'),
  clamp: F('clamp'), mix: F('mix'), step: F('step'), smoothstep: F('smoothstep'), fract: F('fract'), mod: F('mod'),
  sign: F('sign'), length: F('length', 'float'), dot: F('dot', 'float'), cross: F('cross'), normalize: F('normalize'), distance: F('distance', 'float'),
  sqrf: F('c_sqr'), sqrtf_safe: F('c_sqrt_safe'), fracf: F('c_frac'), lerpf: F('mix'),
  hypotf: F('c_hypot', 'float', 2), copysignf: F('c_copysign'), erff: F('c_erf'), erf: F('c_erf'),
  c_gatan2: F('c_gatan2', 'float', 2),
  j_idiv: F('j_idiv', 'int', 2), j_imod: F('j_imod', 'int', 2), c_gsmooth: F('c_gsmooth', 'arg', 3), c_m2v: F('c_m2v', 'vec2', 2), c_vm2: F('c_vm2', 'vec2', 2),
  c_df: F('c_df', 'vec2', 1), c_dfadd: F('c_dfadd', 'vec2', 2), c_dfsub: F('c_dfsub', 'vec2', 2), c_dfmul: F('c_dfmul', 'vec2', 2), c_dfsin: F('c_dfsin', 'vec2', 1),
  c_dfval: F('c_dfval', 'float', 1), c_dffract: F('c_dffract', 'float', 1), c_dftfrac: F('c_dftfrac', 'float', 1),
  dbl2int: F('c_dbl2int', 'ivec3', 1), greyscale: F('c_greyscale', 'float', 3), distance_color: F('c_distance_color', 'int', 6),
  lroundf: F('c_lround', 'int', 1), lrintf: F('c_lrint', 'int', 1),
  // aliases emitted by java2gpu for Java Math / Tools calls
  j_round: F('j_round', 'int', 1), j_ftoi: F('c_lround', 'int', 1), j_sign: F('sign'), j_signum: F('sign'),
  j_rad: F('radians'), j_deg: F('degrees'),
  isnan: F('isnan', 'bool', 1), isinf: F('isinf', 'bool', 1), isfinite: F('c_isfinite', 'bool', 1),
};
// prelude helpers with C semantics live in the engine (shared with the runtime shaders)
export { GLSL_PRELUDE } from '../engine/gpu/prelude.js';

// ----------------------------------------------------------------- compiler
class Compiler {
  constructor(opts) {
    this.o = opts; // { varName, params:[names], amountExpr, paramExpr(name), helpers:Map }
    this.toks = []; this.p = 0;
    this.scopes = [];
    this.uses = { random: false, pal: false, hide: false, z: false, pz: false, x0: false };
    this.helpers = opts.helpers || new Map(); // name -> {ret, params:[types]}
  }
  peek(k = 0) { return this.toks[this.p + k]; }
  next() { return this.toks[this.p++]; }
  is(v, k = 0) { const t = this.peek(k); return t && t.v === v; }
  expect(v) { const t = this.next(); if (!t || t.v !== v) fail(`expected ${v} got ${t ? t.v : 'EOF'}`); return t; }
  push() { this.scopes.push(new Map()); }
  pop() { this.scopes.pop(); }
  declare(name, type) {
    if (name.startsWith('__')) fail('reserved name ' + name);
    this.scopes[this.scopes.length - 1].set(name, type);
  }
  lookup(name) { for (let i = this.scopes.length - 1; i >= 0; i--) if (this.scopes[i].has(name)) return this.scopes[i].get(name); return null; }

  // type keyword at current position? returns glsl type or null
  typeAt(k = 0) {
    let q = k;
    while (this.peek(q) && (this.peek(q).v === 'const' || this.peek(q).v === 'register' || this.peek(q).v === 'static')) q++;
    const t = this.peek(q);
    if (!t || t.t !== 'id') return null;
    if (t.v === 'unsigned' || t.v === 'long') {
      // unsigned int / long long / long int
      let r = q + 1;
      while (this.peek(r) && ['int', 'long', 'short'].includes(this.peek(r).v)) r++;
      if (t.v === 'unsigned') fail('unsigned');
      return { type: 'int', end: r };
    }
    if (TYPE_NAMES[t.v] !== undefined) return { type: TYPE_NAMES[t.v], end: q + 1 };
    return null;
  }

  // ---------------------------------------------------------- statements
  block(endTok) {
    const out = [];
    while (this.p < this.toks.length && !(endTok && this.is(endTok))) out.push(this.stmt());
    return out.join('\n');
  }
  stmt() {
    const t = this.peek();
    if (!t) fail('EOF');
    if (t.v === ';') { this.next(); return ';'; }
    if (t.v === '{') { this.next(); this.push(); const b = this.block('}'); this.expect('}'); this.pop(); return '{\n' + b + '\n}'; }
    if (t.v === 'if') {
      this.next(); this.expect('(');
      const c = this.toBool(this.expr()); this.expect(')');
      const a = this.substmt();
      let s = `if (${c}) ${a}`;
      if (this.is('else')) { this.next(); s += ` else ${this.substmt()}`; }
      return s;
    }
    if (t.v === 'while') { this.next(); this.expect('('); const c = this.toBool(this.expr()); this.expect(')'); return `while (${c}) ${this.substmt()}`; }
    if (t.v === 'do') { this.next(); const b = this.substmt(); this.expect('while'); this.expect('('); const c = this.toBool(this.expr()); this.expect(')'); this.expect(';'); return `do ${b} while (${c});`; }
    if (t.v === 'for') {
      this.next(); this.expect('(');
      this.push();
      let init = '';
      if (!this.is(';')) init = this.typeAt() ? this.decl(true) : this.expr().code;
      this.expect(';');
      const cond = this.is(';') ? '' : this.toBool(this.expr());
      this.expect(';');
      let step = '';
      if (!this.is(')')) { const parts = [this.expr().code]; while (this.is(',')) { this.next(); parts.push(this.expr().code); } step = parts.join(', '); }
      this.expect(')');
      const body = this.substmt();
      this.pop();
      return `for (${init}; ${cond}; ${step}) ${body}`;
    }
    if (t.v === 'switch') {
      this.next(); this.expect('(');
      const e = this.expr(); this.expect(')');
      const sel = e.type === 'int' ? e.code : (e.type === 'float' ? `int(${e.code})` : fail('switch type'));
      this.expect('{');
      this.push();
      const parts = [];
      let sawDefault = false;
      while (!this.is('}')) {
        if (this.is('case')) {
          this.next();
          const neg = this.is('-') ? (this.next(), '-') : '';
          const lit = this.next();
          if (!lit || lit.t !== 'num' || /[.eE]/.test(lit.v.replace(/^0[xX]/, ''))) fail('case label');
          this.expect(':');
          parts.push(`case ${neg}${parseInt(lit.v, lit.v.startsWith('0x') ? 16 : 10)}:`);
        } else if (this.is('default')) { this.next(); this.expect(':'); parts.push('default:'); sawDefault = true; }
        else parts.push(this.stmt());
      }
      this.expect('}');
      this.pop();
      // GLSL ES requires the last case label to be followed by a statement
      if (parts.length && /:$/.test(parts[parts.length - 1])) parts.push('break;');
      return `switch (${sel}) {\n${parts.join('\n')}\n}`;
    }
    if (t.v === 'break' || t.v === 'continue') { this.next(); this.expect(';'); return t.v + ';'; }
    if (t.v === 'return') {
      this.next();
      if (!this.o.inFunction) fail('return in variation body');
      if (this.is(';')) { this.next(); return 'return;'; }
      const e = this.expr(); this.expect(';');
      return `return ${this.coerce(e, this.o.retType)};`;
    }
    if (this.typeAt()) { const d = this.decl(false); this.expect(';'); return d + ';'; }
    const e = this.expr(); this.expect(';');
    return e.code + ';';
  }
  substmt() {
    // a single statement as a block (keeps scoping C-like)
    this.push();
    const s = this.stmt();
    this.pop();
    return s.startsWith('{') ? s : `{ ${s} }`;
  }
  decl(inFor) {
    const ty = this.typeAt();
    this.p += ty.end;
    const base = ty.type;
    if (base === 'void') fail('void decl');
    const parts = [];
    for (;;) {
      const nt = this.next();
      if (!nt || nt.t !== 'id') fail('decl name');
      const name = nt.v;
      let arr = null;
      if (this.is('[')) {
        this.next();
        if (this.is(']')) arr = -1; // name[] = { ... }: size from the initializer
        else {
          const sz = this.next();
          if (!sz || sz.t !== 'num') fail('array size');
          arr = parseInt(sz.v, 10);
        }
        this.expect(']');
      }
      let init = null;
      if (this.is('=')) {
        this.next();
        if (arr !== null) {
          this.expect('{');
          const items = [];
          while (!this.is('}')) { items.push(this.coerce(this.assignExpr(), base)); if (this.is(',')) this.next(); }
          this.expect('}');
          if (arr < 0) arr = items.length;
          while (items.length < arr) items.push(base === 'int' ? '0' : '0.0');
          init = `${base}[${arr}](${items.join(', ')})`;
        } else init = this.coerce(this.assignExpr(), base);
      }
      if (arr === -1) fail('array size');
      this.declare(name, arr !== null ? base + '[]' : base);
      if (arr !== null) parts.push(`${base} ${LN(name)}[${arr}]${init ? ' = ' + init : ''}`);
      else parts.push(`${base} ${LN(name)}${init !== null ? ' = ' + init : (base === 'float' ? ' = 0.0' : base === 'int' ? ' = 0' : base === 'bool' ? ' = false' : base === 'Complex' ? ' = Complex(0.0, 0.0, 0.0, 0.0, 0.0)' : ` = ${base}(0.0)`)}`);
      if (this.is(',')) { this.next(); continue; }
      break;
    }
    // GLSL: one declaration statement may declare several names of the same type
    return parts.length === 1 ? parts[0] : `${base} ` + parts.map(p => p.slice(base.length + 1)).join(', ');
  }

  // ---------------------------------------------------------- expressions
  expr() {
    let e = this.assignExpr();
    while (this.is(',')) { this.next(); const r = this.assignExpr(); e = { code: `${e.code}, ${r.code}`, type: r.type }; }
    return e;
  }
  assignExpr() {
    const start = this.p;
    const lhs = this.ternary();
    const t = this.peek();
    if (t && ['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>='].includes(t.v)) {
      if (!lhs.lvalue) fail('assign to non-lvalue');
      this.next();
      const rhs = this.assignExpr();
      if (t.v === '=') return { code: `${lhs.code} = ${this.coerce(rhs, lhs.type)}`, type: lhs.type };
      const op = t.v.slice(0, -1);
      if (lhs.type === 'int' && rhs.type === 'float' && ['+', '-', '*', '/'].includes(op)) return { code: `${lhs.code} = int(float(${lhs.code}) ${op} ${rhs.code})`, type: 'int' };
      if (op === '%' && lhs.type === 'float') fail('float %=');
      return { code: `${lhs.code} ${t.v} ${this.coerce(rhs, isVec(lhs.type) && rhs.type !== lhs.type ? 'float' : lhs.type)}`, type: lhs.type };
    }
    return lhs;
  }
  ternary() {
    const c = this.binary(0);
    if (this.is('?')) {
      this.next();
      const a = this.assignExpr();
      this.expect(':');
      const b = this.assignExpr();
      const ty = this.unify(a.type, b.type);
      return { code: `(${this.toBool(c)} ? ${this.coerce(a, ty)} : ${this.coerce(b, ty)})`, type: ty };
    }
    return c;
  }
  binary(minPrec) {
    const PREC = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10 };
    let lhs = this.unary();
    for (;;) {
      const t = this.peek();
      if (!t || t.t !== 'op' || PREC[t.v] === undefined || PREC[t.v] < minPrec) break;
      const op = t.v, pr = PREC[op];
      this.next();
      const rhs = this.binary(pr + 1);
      lhs = this.combine(op, lhs, rhs);
    }
    return lhs;
  }
  combine(op, a, b) {
    if (op === '&&' || op === '||') return { code: `(${this.toBool(a)} ${op} ${this.toBool(b)})`, type: 'bool' };
    if (['|', '^', '&', '<<', '>>'].includes(op)) {
      if (a.type !== 'int' || b.type !== 'int') fail('bitwise on non-int');
      return { code: `(${a.code} ${op} ${b.code})`, type: 'int' };
    }
    if (op === '%') {
      if (a.type === 'int' && b.type === 'int') return { code: `(${a.code} % ${b.code})`, type: 'int' };
      fail('float %');
    }
    if (['==', '!=', '<', '>', '<=', '>='].includes(op)) {
      if (a.type === 'bool' && b.type === 'bool' && (op === '==' || op === '!=')) return { code: `(${a.code} ${op} ${b.code})`, type: 'bool' };
      const ty = this.unify(a.type, b.type);
      if (isVec(ty)) fail('vector comparison');
      return { code: `(${this.coerce(a, ty)} ${op} ${this.coerce(b, ty)})`, type: 'bool' };
    }
    // matrices (GLSL's products: m * v, v * m, m * n; m * k; m + n)
    if (isMat(a.type) || isMat(b.type)) {
      const n = isMat(a.type) ? +a.type.slice(3) : +b.type.slice(3);
      if (op === '*') {
        if (isMat(a.type) && isMat(b.type) && a.type === b.type) return { code: `(${a.code} * ${b.code})`, type: a.type };
        if (isMat(a.type) && b.type === 'vec' + n) return { code: `(${a.code} * ${b.code})`, type: b.type };
        if (a.type === 'vec' + n && isMat(b.type)) return { code: `(${a.code} * ${b.code})`, type: a.type };
        if (isMat(a.type) && (b.type === 'float' || b.type === 'int')) return { code: `(${a.code} * ${this.coerce(b, 'float')})`, type: a.type };
        if (isMat(b.type) && (a.type === 'float' || a.type === 'int')) return { code: `(${this.coerce(a, 'float')} * ${b.code})`, type: b.type };
      }
      if ((op === '+' || op === '-') && a.type === b.type) return { code: `(${a.code} ${op} ${b.code})`, type: a.type };
      if ((op === '+' || op === '-' || op === '/') && isMat(a.type) && (b.type === 'float' || b.type === 'int')) return { code: `(${a.code} ${op} ${this.coerce(b, 'float')})`, type: a.type };
      fail('matrix ' + op + ' ' + a.type + ' ' + b.type);
    }
    // + - * /
    if (isVec(a.type) || isVec(b.type)) {
      const va = isVec(a.type) ? a.code : this.coerce(a, 'float');
      const vb = isVec(b.type) ? b.code : this.coerce(b, 'float');
      if (isVec(a.type) && isVec(b.type) && a.type !== b.type) fail('vec size mismatch');
      return { code: `(${va} ${op} ${vb})`, type: isVec(a.type) ? a.type : b.type };
    }
    const ty = this.unify(a.type, b.type);
    return { code: `(${this.coerce(a, ty)} ${op} ${this.coerce(b, ty)})`, type: ty };
  }
  unify(a, b) {
    if (a === b) return a;
    if (a === 'bool' && b === 'bool') return 'bool';
    if (isVec(a)) return a; if (isVec(b)) return b;
    if (a === 'float' || b === 'float') return 'float';
    if ((a === 'int' && b === 'bool') || (a === 'bool' && b === 'int')) return 'int';
    fail(`unify ${a} ${b}`);
  }
  coerce(e, ty) {
    if (!ty || e.type === ty) return e.code;
    if (ty === 'float') {
      if (e.type === 'int') return e.lit !== undefined ? fmtFloat(e.lit) : `float(${e.code})`;
      if (e.type === 'bool') return `(${e.code} ? 1.0 : 0.0)`;
    }
    if (ty === 'int') {
      if (e.type === 'float') return `int(${e.code})`;
      if (e.type === 'bool') return `(${e.code} ? 1 : 0)`;
    }
    if (ty === 'bool') return this.toBool(e);
    if (isVec(ty) && (e.type === 'float' || e.type === 'int')) return `${ty}(${this.coerce(e, 'float')})`;
    fail(`coerce ${e.type} -> ${ty}`);
  }
  toBool(e) {
    if (e.type === 'bool') return e.code;
    if (e.type === 'int') return `(${e.code} != 0)`;
    if (e.type === 'float') return `(${e.code} != 0.0)`;
    fail('bool of ' + e.type);
  }
  unary() {
    const t = this.peek();
    if (!t) fail('EOF in expr');
    if (t.v === '-' || t.v === '+') {
      this.next();
      const e = this.unary();
      if (!isNum(e.type) && e.type !== 'int') { if (e.type === 'bool') return { code: `${t.v}(${this.coerce(e, 'int')})`, type: 'int' }; fail('unary on ' + e.type); }
      const r = { code: `${t.v === '-' ? '-' : ''}${e.code}`, type: e.type };
      if (e.lit !== undefined) r.lit = t.v === '-' ? -e.lit : e.lit;
      if (t.v === '-') r.code = `(-${e.code})`;
      return r;
    }
    if (t.v === '!') { this.next(); const e = this.unary(); return { code: `(!${this.toBool(e)})`, type: 'bool' }; }
    if (t.v === '~') { this.next(); const e = this.unary(); if (e.type !== 'int') fail('~'); return { code: `(~${e.code})`, type: 'int' }; }
    if (t.v === '++' || t.v === '--') { this.next(); const e = this.unary(); if (!e.lvalue) fail('++ non-lvalue'); return { code: `${t.v}${e.code}`, type: e.type }; }
    if (t.v === '*' && this.peek(1) && this.ptrs && this.ptrs.has(this.peek(1).v)) {
      // *p where p is an out-parameter of a helper function
      this.next(); const id = this.next().v;
      return { code: LN(id), type: this.lookup(id), lvalue: true };
    }
    if (t.v === '&' || t.v === '*') fail('pointer');
    if (t.v === '(') {
      // cast?
      const ty = this.typeAt(1);
      if (ty && this.peek(ty.end) && this.peek(ty.end).v === ')') {
        this.p += ty.end + 1;
        const e = this.unary();
        if (ty.type === 'float' || ty.type === 'int') return { code: `${ty.type}(${e.code})`, type: ty.type };
        if (ty.type === 'bool') return { code: this.toBool(e), type: 'bool' };
        fail('cast to ' + ty.type);
      }
    }
    return this.postfix();
  }
  postfix() {
    let e = this.primary();
    for (;;) {
      const t = this.peek();
      if (!t) break;
      if (t.v === '++' || t.v === '--') { if (!e.lvalue) fail('postfix ++'); this.next(); e = { code: `${e.code}${t.v}`, type: e.type }; continue; }
      if (t.v === '.') {
        this.next();
        const m = this.next().v;
        if (e.type === 'Complex' && !e.ptr) {
          if (!COMPLEX_FIELDS.includes(m)) fail('Complex member ' + m);
          e = { code: `${e.code}.${m}`, type: 'float', lvalue: e.lvalue };
          continue;
        }
        if (/^ivec[234]$/.test(e.type) && /^[xyzw]$/.test(m)) { e = { code: `${e.code}.${m}`, type: 'int', lvalue: e.lvalue }; continue; }
        if (!isVec(e.type) || !/^[xyzwrgba]{1,4}$/.test(m)) fail('member ' + m);
        e = { code: `${e.code}.${m}`, type: m.length === 1 ? 'float' : 'vec' + m.length, lvalue: e.lvalue };
        continue;
      }
      if (t.v === '[') {
        this.next();
        const idx = this.expr();
        this.expect(']');
        if (!e.type.endsWith('[]') && !isVec(e.type) && !isMat(e.type)) fail('index non-array');
        // a matrix's column (GLSL m[c]; m[c][r] is the element in row r)
        e = { code: `${e.code}[${this.coerce(idx, 'int')}]`, type: e.type.endsWith('[]') ? e.type.slice(0, -2) : isMat(e.type) ? 'vec' + e.type.slice(3) : 'float', lvalue: true };
        continue;
      }
      if (t.v === '->') {
        // p->re where p is a Complex* parameter (an inout struct in GLSL); p->x where p is a float3* (an inout vec3)
        if (!e.ptr || (e.type !== 'Complex' && !isVec(e.type))) fail('->');
        this.next();
        const m = this.next().v;
        if (isVec(e.type)) {
          if (!/^[xyzw]$/.test(m) || 'xyzw'.indexOf(m) >= +e.type.slice(3)) fail('vector member ' + m);
          e = { code: `${e.code}.${m}`, type: 'float', lvalue: true };
          continue;
        }
        if (!COMPLEX_FIELDS.includes(m)) fail('Complex member ' + m);
        e = { code: `${e.code}.${m}`, type: 'float', lvalue: true };
        continue;
      }
      break;
    }
    return e;
  }
  primary() {
    const t = this.next();
    if (!t) fail('EOF');
    if (t.t === 'num') {
      let v = t.v;
      if (/^0[xX]/.test(v)) { v = v.replace(/[uUlL]+$/, ''); const n = parseInt(v, 16); if (n > 0x7fffffff) fail('big hex'); return { code: String(n), type: 'int', lit: n }; }
      const isFloat = /[.eE]/.test(v) || /[fF]$/.test(v);
      v = v.replace(/[fFlLuU]+$/, '');
      if (isFloat) { const x = parseFloat(v); return { code: fmtFloat(x), type: 'float' }; }
      const n = parseInt(v, 10);
      if (/^0[0-9]/.test(v)) fail('octal');
      return { code: String(n), type: 'int', lit: n };
    }
    if (t.v === '(') { const e = this.expr(); this.expect(')'); return { code: `(${e.code})`, type: e.type, lit: e.lit, lvalue: false }; }
    if (t.t !== 'id') fail('unexpected ' + t.v);
    const v = t.v;
    if (v === 'true' || v === 'false') return { code: v, type: 'bool' };
    // xform->a..f / pa..pf: the xform's affine and post-affine coefficients
    if (v === 'xform' && this.is('->')) {
      this.next();
      const m = this.next().v;
      if (!/^p?[a-f]$/.test(m)) fail('xform member ' + m);
      this.uses.xform = true;
      return { code: `@XF:${m}@`, type: 'float' };
    }
    // function call
    if (this.is('(')) return this.call(v);
    // template symbols
    const sym = this.symbol(v);
    if (sym) return sym;
    const lt = this.lookup(v);
    if (lt) return { code: LN(v), type: lt, lvalue: true, ptr: !!(this.ptrs && this.ptrs.has(v)) };
    fail('unknown identifier ' + v);
  }
  symbol(v) {
    const o = this.o;
    const FLOATS = ['__x', '__y', '__z', '__px', '__py', '__pz', '__r2', '__r', '__rinv', '__phi', '__theta', '__pal', '__x0', '__y0', '__z0'];
    if (FLOATS.includes(v)) {
      if (v === '__pal') this.uses.pal = true;
      if (v === '__z') this.uses.z = true;
      if (v === '__pz') this.uses.pz = true;
      if (v === '__x0' || v === '__y0' || v === '__z0') this.uses.x0 = true;
      return { code: 'S_' + v.slice(2), type: 'float', lvalue: true };
    }
    // __acol: the affine point's colour (pAffineTP.color): the transform's colour after its colour step, which the
    // variations' __pal starts as but may change (xformFunc's aCol)
    if (v === '__acol') return { code: 'aCol', type: 'float', lvalue: false };
    // __st0..__st6: per-walker state a variation keeps from one iteration to the next (see GPU_VARS[].state)
    if (/^__st[0-6]$/.test(v)) { this.uses.state = Math.max(this.uses.state || 0, +v[4] + 1); return { code: `@ST${v[4]}@`, type: 'float', lvalue: true }; }
    // direct colour (the dc_ variations): __useRgb and __colorR / G / B, 0..1 (the shader turns them into JWildfire's
    // 0..255 integers); __colorA has no effect (there is no alpha per point), as on the CPU
    // the gradient, for the dc_ variations' "nearest gradient colour" mode: numColors entries, read with
    // read_imageStepMode(palette, numColors, i / numColors) (c_palrgb: the shader's palette as JWildfire's 0..255
    // integers / 256)
    if (v === 'numColors') return { code: '256', type: 'int', lvalue: false };
    if (v === 'palette') { this.uses.palette = true; return { code: '0', type: 'int', lvalue: false }; }
    if (v === '__useRgb') { this.uses.rgb = true; return { code: 'S_useRgb', type: 'bool', lvalue: true }; }
    if (/^__color[RGBA]$/.test(v)) { this.uses.rgb = true; return { code: 'S_c' + v[7], type: 'float', lvalue: true }; }
    if (v === '__doHide') { this.uses.hide = true; return { code: 'S_doHide', type: 'bool', lvalue: true }; }
    if (v === '__' + o.varName || v === '__amount') return { code: o.amountExpr, type: 'float', lvalue: false }; // __amount: for variations named x, y, z
    if (v.startsWith('__' + o.varName + '_')) {
      const pn = v.slice(o.varName.length + 3);
      if (o.params.includes(pn)) return { code: o.paramExpr(pn), type: 'float', lvalue: false };
      const sp = o.params.find(q => q.replace(/[^A-Za-z0-9_]/g, '_') === pn); // names with spaces etc. ("range x" -> __mobius_strip_range_x, "Base Sup." -> Base_Sup_)
      if (sp) return { code: o.paramExpr(sp), type: 'float', lvalue: false };
      fail('unknown param ' + pn);
    }
    if (v.startsWith('__')) fail('unknown template symbol ' + v);
    if (['PI', 'M_PI', 'M_PI_F', 'M_PI_2_F', 'M_PI_4_F', 'M_1_PI_F', 'M_2_PI_F', 'M_E', 'M_SQRT2', 'EPSILON', 'epsilon'].includes(v)) return { code: v, type: 'float' };
    return null;
  }
  args() {
    const out = [];
    this.expect('(');
    if (!this.is(')')) { out.push(this.assignExpr()); while (this.is(',')) { this.next(); out.push(this.assignExpr()); } }
    this.expect(')');
    return out;
  }
  call(name) {
    if (name === 'RANDFLOAT') { this.args(); this.uses.random = true; return { code: 'rnd()', type: 'float' }; }
    if (name === 'sincosf' || name === 'sincos') {
      // sincosf(a, &s, &c)
      this.expect('(');
      const a = this.assignExpr();
      const outs = [];
      for (let k = 0; k < 2; k++) {
        this.expect(',');
        this.expect('&');
        const id = this.next().v;
        const ty = this.lookup(id);
        if (ty !== 'float') fail('sincosf target');
        outs.push(id);
      }
      this.expect(')');
      const ac = this.coerce(a, 'float');
      return { code: `(${LN(outs[0])} = sin(${ac}), ${LN(outs[1])} = cos(${ac}))`, type: 'void' };
    }
    // a matrix value: make_mat2 / make_mat3 (column by column, as js.glsl and GLSL), numbers or column vectors
    if (name === 'make_mat2' || name === 'make_mat3') {
      const n = +name.slice(-1);
      const as = this.args();
      return { code: `mat${n}(${as.map(a => isVec(a.type) ? a.code : this.coerce(a, 'float')).join(', ')})`, type: 'mat' + n };
    }
    if (name === 'make_int2' || name === 'make_int3') {
      const n = +name.slice(-1);
      const as = this.args();
      return { code: `ivec${n}(${as.map(a => this.coerce(a, 'int')).join(', ')})`, type: 'ivec' + n };
    }
    if (['make_float2', 'make_float3', 'make_float4', 'vec2', 'vec3', 'vec4', 'float2', 'float3', 'float4'].includes(name)) {
      const n = +name.slice(-1);
      const as = this.args();
      return { code: `vec${n}(${as.map(a => isVec(a.type) ? a.code : this.coerce(a, 'float')).join(', ')})`, type: 'vec' + n };
    }
    // FARender matrices: Mat2_Init(&m, a, b, c, d) / Mat3_Init(&m, 9 values) set m (column by column, as
    // js.glsl's mat2 / mat3); times(&m, v) is m * v, times(&m, k) scales m in place, times(&m, &n) is m * n
    if (/^Mat[234]_Init$/.test(name)) {
      const mt = 'mat' + name[3];
      this.expect('('); this.expect('&');
      const id = this.next().v;
      if (this.lookup(id) !== mt) fail(name + ' target');
      const vals = [];
      while (this.is(',')) { this.next(); vals.push(this.coerce(this.assignExpr(), 'float')); }
      this.expect(')');
      const nv = { mat2: 4, mat3: 9, mat4: 16 }[mt];
      if (vals.length !== nv) fail(name + ' arity');
      return { code: `(${LN(id)} = ${mt}(${vals.join(', ')}))`, type: 'void' };
    }
    if (name === 'times' && !this.helpers.get(name) && this.peek(1) && this.peek(1).v === '&') {
      this.expect('('); this.expect('&');
      const id = this.next().v;
      const mt = this.lookup(id);
      if (!isMat(mt)) fail('times on ' + mt);
      this.expect(',');
      let r;
      if (this.is('&')) {
        this.next(); const id2 = this.next().v;
        if (this.lookup(id2) !== mt) fail('times matrix types');
        r = { code: `(${LN(id)} * ${LN(id2)})`, type: mt };
      } else {
        const a = this.assignExpr();
        const n = +mt.slice(3);
        if (a.type === 'vec' + n) r = { code: `(${LN(id)} * ${a.code})`, type: a.type };
        else if (a.type === 'float' || a.type === 'int') r = { code: `(${LN(id)} *= ${this.coerce(a, 'float')})`, type: mt };
        else fail('times argument ' + a.type);
      }
      this.expect(')');
      return r;
    }
    const h0 = this.helpers.get(name);
    if (h0 && h0.alts) {
      // overloaded helper (Complex_times(Complex, float) / (Complex, Complex)): first one whose types fit
      const at = this.p;
      for (const alt of h0.alts) {
        try { return this.helperCall(alt); } catch (e) { if (!(e instanceof Unsupported)) throw e; this.p = at; }
      }
      fail('no overload of ' + name);
    }
    if (h0) return this.helperCall(h0);
    return this.mathCall(name);
  }
  helperCall(h) {
    // a helper that draws random numbers makes its caller random-driven too (the check compares distributions)
    if (h.random) this.uses.random = true;
    {
      const as = [];
      this.expect('(');
      for (let i = 0; i < h.params.length; i++) {
        if (i) this.expect(',');
        if (h.ptr && h.ptr[i]) {
          // &local for an out-parameter
          let code;
          if (this.is('&')) { this.next(); const id = this.next().v; const ty = this.lookup(id); if (ty !== h.params[i]) fail('out arg type'); code = LN(id); }
          else if (this.ptrs && this.ptrs.has(this.peek().v) && this.lookup(this.peek().v) === h.params[i] && [',', ')'].includes(this.peek(1).v)) {
            const id = this.next().v; code = LN(id);
            if (!h.written || h.written[i]) this.ptrWrites.add(id); // passed on to a parameter that may change it
          }
          else fail('out arg');
          as.push(code);
        } else as.push(this.coerce(this.assignExpr(), h.params[i]));
      }
      this.expect(')');
      return { code: `${h.glslName}(${as.join(', ')})`, type: h.ret };
    }
  }
  mathCall(name) {
    {
      if (this.is('(') && this.peek(1) && this.peek(1).v === '&') fail('pointer arg to ' + name);
    }
    // c_dfk(literal): a double constant as two floats (double-float, see the prelude), split here at full precision
    if (name === 'c_dfk') {
      this.expect('(');
      let neg = false;
      if (this.is('-')) { this.next(); neg = true; }
      const t = this.next();
      if (!t || !/^[0-9.]/.test(t.v)) fail('c_dfk needs a number literal');
      this.expect(')');
      const v = (neg ? -1 : 1) * parseFloat(t.v.replace(/[fF]$/, '')), hi = Math.fround(v), lo = Math.fround(v - hi);
      const g = (x) => { const q = String(x); return /[.eE]/.test(q) || /inf|nan/i.test(q) ? q : q + '.0'; };
      return { code: `vec2(${g(hi)}, ${g(lo)})`, type: 'vec2' };
    }
    if (name === 'read_imageStepMode') {
      const as = this.args();
      if (as.length !== 3) fail('arity ' + name);
      this.uses.palette = true;
      return { code: `c_palrgb(${this.coerce(as[2], 'float')})`, type: 'vec4' };
    }
    // TABLE(i): element i of the variation's table (numbers its CPU instance computes, see engine/gpu/gputables.js)
    if (name === 'TABLE' || name === 'TABLEI') {
      const as = this.args();
      if (as.length !== 1) fail('arity ' + name);
      const c = `PART(@TB@, ${this.coerce(as[0], 'int')})`;
      return name === 'TABLE' ? { code: c, type: 'float' } : { code: `int(${c})`, type: 'int' };
    }
    // TBASE(): the table's offset, for helper functions that read it with TABLEB(base, i) / TABLEBI(base, i)
    if (name === 'TBASE') { this.args(); return { code: '@TB@', type: 'int' }; }
    if (name === 'TABLEB' || name === 'TABLEBI') {
      const as = this.args();
      if (as.length !== 2) fail('arity ' + name);
      const c = `PART(${this.coerce(as[0], 'int')}, ${this.coerce(as[1], 'int')})`;
      return name === 'TABLEB' ? { code: c, type: 'float' } : { code: `int(${c})`, type: 'int' };
    }
    // Java's 32-bit int hash of three ints (wrapping multiplication): (h & 0x7fffffff) / 2^31
    if (name === 'jhash3') {
      const as = this.args();
      if (as.length !== 3) fail('arity jhash3');
      return { code: `c_jhash3(${as.map(a => this.coerce(a, 'int')).join(', ')})`, type: 'float' };
    }
    const m = MATH[name];
    if (!m) fail('unknown function ' + name);
    const as = this.args();
    if (m.ar !== null && as.length !== m.ar) fail('arity ' + name);
    // Java int / and %: int arguments
    if (name === 'j_idiv' || name === 'j_imod') return { code: `${m.g}(${as.map(a => this.coerce(a, 'int')).join(', ')})`, type: 'int' };
    // promote ints to float; keep vectors
    const vecT = as.find(a => isVec(a.type));
    const promoted = as.map(a => isVec(a.type) ? a.code : this.coerce(a, 'float'));
    let ret = m.ret === 'arg' ? (vecT ? vecT.type : 'float') : m.ret;
    if (['length', 'dot', 'distance'].includes(name)) ret = 'float';
    if ((name === 'abs' || name === 'max' || name === 'min') && as.every(a => a.type === 'int')) {
      return { code: `${m.g}(${as.map(a => a.code).join(', ')})`, type: 'int' };
    }
    if (vecT && as.some(a => !isVec(a.type)) && !['mix', 'clamp', 'step', 'smoothstep', 'max', 'min', 'mod', 'c_pow'].includes(m.g)) {
      // scalar args mixed with vectors in a componentwise function: splat
    }
    if (m.g === 'c_pow' && vecT) return { code: `c_pow(${as.map(a => isVec(a.type) ? a.code : `${vecT.type}(${this.coerce(a, 'float')})`).join(', ')})`, type: vecT.type };
    return { code: `${m.g}(${promoted.join(', ')})`, type: ret };
  }
}

function fmtFloat(x) {
  if (!isFinite(x)) fail('non-finite literal');
  let s = String(x);
  if (!/[.eE]/.test(s)) s += '.0';
  if (/e/.test(s) && !/\./.test(s.split('e')[0])) s = s.replace('e', '.0e');
  return s;
}

// ----------------------------------------------------------------- helpers from getGPUFunctions
// parses "__device__ float name(float a, float b) { ... }" definitions
export function compileHelpers(fnSrc, varName, lib = false) {
  const helpers = new Map(lib ? [] : LIB_HELPERS);
  const out = [];
  if (!fnSrc || !fnSrc.trim()) return { helpers, glsl: '' };
  const toks = tokenize(fnSrc);
  let p = 0;
  const funcs = [];
  while (p < toks.length) {
    while (p < toks.length && ['__device__', 'inline', 'static', '__forceinline__', '__host__'].includes(toks[p].v)) p++;
    if (p >= toks.length) break;
    const tt = TYPE_NAMES[toks[p].v];
    if (tt === undefined) fail('helper return type ' + toks[p].v);
    p++;
    const name = toks[p++].v;
    if (toks[p++].v !== '(') fail('helper (');
    const params = [];
    while (toks[p].v !== ')') {
      let q = toks[p].v === 'const' ? p + 1 : p;
      const pt = TYPE_NAMES[toks[q].v];
      if (pt === undefined) fail('helper param type ' + toks[q].v);
      q++;
      let ptr = false;
      if (toks[q].v === '*') { if (pt !== 'float' && pt !== 'int' && pt !== 'Complex' && !isVec(pt)) fail('pointer param type'); ptr = true; q++; }
      else if (toks[q].v === '&') fail('reference param');
      params.push({ type: pt, name: toks[q].v, ptr });
      p = q + 1;
      if (toks[p].v === ',') p++;
    }
    p++;
    if (toks[p].v !== '{') fail('helper body');
    let d = 0, s = p;
    for (; p < toks.length; p++) { if (toks[p].v === '{') d++; else if (toks[p].v === '}') { d--; if (d === 0) break; } }
    funcs.push({ ret: tt, name, params, body: toks.slice(s + 1, p) });
    p++;
  }
  // declare all first (helpers may call each other)
  for (const f of funcs) {
    const h = { ret: f.ret, params: f.params.map(q => q.type), ptr: f.params.map(q => q.ptr), glslName: lib ? f.name : 'H_' + varName.replace(/[^A-Za-z0-9_]/g, '_') + '_' + f.name };
    f.h = h;
    const prev = helpers.get(f.name);
    if (prev && (lib || !LIB_HELPERS.has(f.name) || prev !== LIB_HELPERS.get(f.name))) { if (!lib) fail('overloaded helper ' + f.name); if (!prev.alts) prev.alts = [{ ...prev }]; prev.alts.push(h); }
    else helpers.set(f.name, h);
  }
  for (const f of funcs) {
    const c = new Compiler({ varName: '\u0000', params: [], amountExpr: '0.0', paramExpr: () => '0.0', helpers, inFunction: true, retType: f.ret });
    c.toks = f.body; c.p = 0;
    c.push();
    c.ptrs = new Set(f.params.filter(q => q.ptr).map(q => q.name));
    for (const q of f.params) c.declare(q.name, q.type);
    c.ptrWrites = new Set();
    const body = c.block(null);
    // a pointer parameter the function never changes becomes 'in', so passing one variable twice
    // (Complex_Mul(&z, &z)) can't lose the result to GLSL's unordered copy-out
    for (const q of f.params) if (q.ptr) {
      const n = LN(q.name).replace(/[$]/g, '\\$&');
      if (new RegExp(`(^|[^\\w.])${n}(\\.\\w+)?\\s*([-+*/%&|^]|<<|>>)?=(?!=)|(\\+\\+|--)\\s*${n}\\b|\\b${n}(\\.\\w+)?\\s*(\\+\\+|--)`).test(body)) c.ptrWrites.add(q.name);
    }
    f.h.written = f.params.map(q => q.ptr && c.ptrWrites.has(q.name));
    if (c.uses.random) { f.h.random = true; c.uses.random = false; }
    // the gradient (read_imageStepMode -> c_palrgb, a global function of the shader) is fine in a helper too
    if (c.uses.palette) c.uses.palette = false;
    if (Object.values(c.uses).some(Boolean)) fail('helper uses template symbols');
    const h = f.h;
    out.push(`${f.ret} ${h.glslName}(${f.params.map((q, i) => `${q.ptr && h.written[i] ? 'inout ' : ''}${q.type} ${LN(q.name)}`).join(', ')}) {\n${body}\n}`);
  }
  return { helpers, glsl: out.join('\n') };
}

// translate one variation snippet. returns { body, uses }
export function translateVariation(code, { varName, params, amountExpr, paramExpr, helpers }) {
  if (/%[ds]/.test(code)) fail('format placeholder');
  const c = new Compiler({ varName, params, amountExpr, paramExpr, helpers: helpers || new Map(LIB_HELPERS) });
  c.toks = tokenize(code.replace(/\bADD_EPSILON\b/g, '+ epsilon')); c.p = 0;
  c.push();
  const body = c.block(null);
  return { body, uses: c.uses };
}

// ----------------------------------------------------------------- the Complex library
// JWildfire's GPU code calls the FARender kernel's Complex_* functions. They are compiled once here;
// tools/gpu_build.mjs writes the GLSL to engine/gpu/complexlib.js, which the prelude includes.
export const COMPLEX_STRUCT = 'struct Complex { float per_fix; float re; float im; float save_re; float save_im; };';
let LIB_HELPERS = new Map();
export let COMPLEX_GLSL = '';
if (typeof process !== 'undefined' && process.versions && process.versions.node) { // Node only (the browser validator just needs the prelude)
  const fs = await import('fs');
  const src = fs.readFileSync(new URL('./gpu_complex.cu', import.meta.url), 'utf8');
  const r = compileHelpers(src, '', true);
  LIB_HELPERS = r.helpers;
  COMPLEX_GLSL = COMPLEX_STRUCT + '\n' + r.glsl;
}
