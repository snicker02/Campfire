// formula.js — compiles the user formulas of JWildfire's plot variations (parplot2d_wf, yplot2d_wf, ...).
// JWildfire compiles them as Java with `import static MathLib.*` (janino); this compiles the same Java
// expression to a JS function, keeping Java's int arithmetic (5/2 == 2, (int) casts, int-returning
// MathLib functions such as sign / iabs).
import { MathLib } from './varbase.js';

const M = MathLib;
// MathLib functions a formula can call unqualified: [JS implementation, return type]
const D = 'double', I = 'int';
const MATHLIB_FNS = {
  acos: D, acosh: D, asin: D, atan: D, atan2: D, cos: D, cosh: D, exp: D, fabs: D, floor: D, fmod: D, frac: D,
  log: D, log10: D, max: D, min: D, pow: D, rint: D, round: D, sin: D, sinh: D, sqr: D, sqrt: D, tan: D, tanh: D, trunc: D,
  iabs: I, sign: I, iMax: I, iMin: I, erf: D, lgamma: D,
};
const MATHLIB_CONSTS = {
  SMALL_EPSILON: [D, 1.0e-300], EPSILON: [D, 0.00000001], TRUE: [I, 1], FALSE: [I, 0], M_PI: [D, Math.PI], M_PI_2: [D, Math.PI * 0.5],
  M_PI_4: [D, Math.PI * 0.25], M_1_PI: [D, 1.0 / Math.PI], M_2_PI: [D, 2.0 / Math.PI], M_2PI: [D, 2.0 * Math.PI], M_1_2PI: [D, 1.0 / Math.PI / 2.0],
  M_SQRT2: [D, Math.sqrt(2.0)], M_E: [D, 2.7182818284590452354], M_LOG2E: [D, 1.4426950408889634074], C_255: [D, 255.0],
};
// java.lang.Math.* (formulas may call it qualified)
const JAVA_MATH = {
  sin: D, cos: D, tan: D, asin: D, acos: D, atan: D, atan2: D, sinh: D, cosh: D, tanh: D, exp: D, log: D, log10: D, sqrt: D, cbrt: D,
  pow: D, floor: D, ceil: D, rint: D, hypot: D, toRadians: D, toDegrees: D, signum: D, expm1: D, log1p: D, random: D,
};

function erf(x) {
  // same series / continued fraction as JWildfire's MathLib.erf (Numerical Recipes erfc)
  const t = 1.0 / (1.0 + 0.5 * Math.abs(x));
  const ans = 1 - t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? ans : -ans;
}
function lgamma(x) {
  const tmp = (x - 0.5) * Math.log(x + 4.5) - (x + 4.5);
  const ser = 1.0 + 76.18009173 / (x + 0) - 86.50532033 / (x + 1) + 24.01409822 / (x + 2) - 1.231739516 / (x + 3) + 0.00120858003 / (x + 4) - 0.00000536382 / (x + 5);
  return tmp + Math.log(ser * Math.sqrt(2 * Math.PI));
}
const toInt = (v) => { if (v !== v) return 0; if (v >= 2147483647) return 2147483647; if (v <= -2147483648) return -2147483648; return v < 0 ? Math.ceil(v) : Math.floor(v); };
const RT = {
  M, erf, lgamma, toInt,
  idiv: (a, b) => { if (b === 0) throw new Error('/ by zero'); return toInt(a / b) | 0; },
  imod: (a, b) => { if (b === 0) throw new Error('/ by zero'); return a % b; },
  jround: (v) => Math.floor(v + 0.5),
  iabs: (v) => Math.abs(v) | 0, sign: (v) => (v > 0 ? 1 : v < 0 ? -1 : 0),
  iMax: (a, b) => Math.max(a, b) | 0, iMin: (a, b) => Math.min(a, b) | 0,
  frac: (v) => v - (v < 0 ? Math.ceil(v) : Math.floor(v)), trunc: (v) => (v < 0 ? Math.ceil(v) : Math.floor(v)),
  rint: (v) => { const f = Math.floor(v), d = v - f; return d < 0.5 ? f : d > 0.5 ? f + 1 : (f % 2 === 0 ? f : f + 1); },
};

class FormulaError extends Error {}
const fail = (m) => { throw new FormulaError(m); };

function tokenize(src) {
  const t = [];
  let i = 0;
  const ops = ['>>>', '<<', '>>', '<=', '>=', '==', '!=', '&&', '||'];
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 2; continue; }
    const num = /^(?:\d+\.\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?|\d+[eE][+-]?\d+|\d+)([dDfFlL]?)/.exec(src.slice(i));
    if (num) {
      const text = num[0], suf = num[1].toLowerCase();
      const isDouble = /[.eE]/.test(text) || suf === 'd' || suf === 'f';
      t.push({ k: 'num', v: parseFloat(text), type: isDouble ? D : I });
      i += text.length; continue;
    }
    const id = /^[A-Za-z_$][\w$]*/.exec(src.slice(i));
    if (id) { t.push({ k: 'id', v: id[0] }); i += id[0].length; continue; }
    const op = ops.find(o => src.startsWith(o, i));
    if (op) { t.push({ k: 'op', v: op }); i += op.length; continue; }
    if ('+-*/%()?:<>!,.~&|^'.includes(c)) { t.push({ k: 'op', v: c }); i++; continue; }
    fail(`unexpected "${c}"`);
  }
  return t;
}

// compile one Java expression. vars: names of the double arguments (e.g. ['u', 'v']).
// Returns (args..., params) => number, where params = [param_a .. param_f].
export function compileFormula(expr, vars) {
  const toks = tokenize(String(expr || '').replace(/;\s*$/, ''));
  if (!toks.length) fail('empty formula');
  let p = 0;
  const peek = (k = 0) => toks[p + k];
  const isOp = (v, k = 0) => { const t = peek(k); return t && t.k === 'op' && t.v === v; };
  const expect = (v) => { if (!isOp(v)) fail(`expected "${v}"`); p++; };
  const LOCALS = new Map(vars.map(v => [v, D]));
  for (const n of ['param_a', 'param_b', 'param_c', 'param_d', 'param_e', 'param_f', 'pi']) LOCALS.set(n, D);
  const num = (e) => { if (e.type === 'bool') fail('number expected'); return e; };
  const asD = (e) => num(e).code;

  function ternary() {
    const c = binary(0);
    if (!isOp('?')) return c;
    p++;
    const a = ternary(); expect(':'); const b = ternary();
    if (c.type !== 'bool') fail('condition expected');
    const type = a.type === b.type ? a.type : (a.type === 'bool' || b.type === 'bool' ? fail('mixed ?:') : D);
    return { code: `(${c.code} ? ${a.code} : ${b.code})`, type };
  }
  const PREC = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '>>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10 };
  function binary(min) {
    let l = unary();
    for (;;) {
      const t = peek();
      if (!t || t.k !== 'op' || PREC[t.v] === undefined || PREC[t.v] < min) return l;
      p++;
      const r = binary(PREC[t.v] + 1);
      l = combine(t.v, l, r);
    }
  }
  function combine(op, a, b) {
    if (op === '&&' || op === '||') { if (a.type !== 'bool' || b.type !== 'bool') fail(op + ' needs booleans'); return { code: `(${a.code} ${op} ${b.code})`, type: 'bool' }; }
    if (['==', '!=', '<', '>', '<=', '>='].includes(op)) {
      if ((a.type === 'bool') !== (b.type === 'bool')) fail('compare mismatch');
      return { code: `(${a.code} ${op === '==' ? '===' : op === '!=' ? '!==' : op} ${b.code})`, type: 'bool' };
    }
    num(a); num(b);
    const ints = a.type === I && b.type === I;
    if (['&', '|', '^', '<<', '>>', '>>>'].includes(op)) { if (!ints) fail('bit operation on double'); return { code: `((${a.code} ${op} ${b.code}) | 0)`, type: I }; }
    if (!ints) return { code: `(${a.code} ${op} ${b.code})`, type: D };
    if (op === '/') return { code: `R.idiv(${a.code}, ${b.code})`, type: I };
    if (op === '%') return { code: `R.imod(${a.code}, ${b.code})`, type: I };
    if (op === '*') return { code: `Math.imul(${a.code}, ${b.code})`, type: I };
    return { code: `((${a.code} ${op} ${b.code}) | 0)`, type: I };
  }
  function unary() {
    const t = peek();
    if (t && t.k === 'op') {
      if (t.v === '-') { p++; const e = num(unary()); return { code: e.type === I ? `((-${e.code}) | 0)` : `(-${e.code})`, type: e.type }; }
      if (t.v === '+') { p++; return num(unary()); }
      if (t.v === '!') { p++; const e = unary(); if (e.type !== 'bool') fail('! needs a boolean'); return { code: `(!${e.code})`, type: 'bool' }; }
      if (t.v === '~') { p++; const e = unary(); if (e.type !== I) fail('~ needs an int'); return { code: `(~${e.code})`, type: I }; }
      // cast: (int) x / (double) x / (float) x / (long) x
      if (t.v === '(' && peek(1) && peek(1).k === 'id' && ['int', 'double', 'float', 'long', 'short'].includes(peek(1).v) && isOp(')', 2)) {
        const ty = peek(1).v; p += 3;
        const e = num(unary());
        if (ty === 'double') return { code: e.code, type: D };
        if (ty === 'float') return { code: `Math.fround(${e.code})`, type: D };
        return { code: e.type === I ? e.code : `R.toInt(${e.code})`, type: I };
      }
    }
    return primary();
  }
  function args() {
    expect('(');
    const out = [];
    if (!isOp(')')) { out.push(ternary()); while (isOp(',')) { p++; out.push(ternary()); } }
    expect(')');
    return out;
  }
  function call(name, as, qualifier) {
    as.forEach(num);
    const n = as.length, list = as.map(a => a.code).join(', ');
    const allInt = as.every(a => a.type === I);
    if (qualifier === 'Math') {
      if (name === 'abs') return { code: allInt ? `(Math.abs(${list}) | 0)` : `Math.abs(${list})`, type: allInt ? I : D };
      if (name === 'max' || name === 'min') return { code: allInt ? `(Math.${name}(${list}) | 0)` : `Math.${name}(${list})`, type: allInt ? I : D };
      if (name === 'round') return { code: `R.jround(${list})`, type: I };
      if (name === 'rint') return { code: `R.rint(${list})`, type: D };
      if (name === 'signum') return { code: `Math.sign(${list})`, type: D };
      if (name === 'toRadians') return { code: `(${list} * ${Math.PI / 180})`, type: D };
      if (name === 'toDegrees') return { code: `(${list} * ${180 / Math.PI})`, type: D };
      if (JAVA_MATH[name]) return { code: `Math.${name}(${list})`, type: D };
      fail(`unknown function Math.${name}`);
    }
    if (!(name in MATHLIB_FNS)) fail(`unknown function ${name}`);
    const fn = { iabs: 'R.iabs', sign: 'R.sign', iMax: 'R.iMax', iMin: 'R.iMin', erf: 'R.erf', lgamma: 'R.lgamma', frac: 'R.frac', trunc: 'R.trunc', rint: 'R.rint', round: 'R.jround' }[name] || `R.M.${name}`;
    if (n === 0) fail(`${name} needs arguments`);
    return { code: `${fn}(${list})`, type: MATHLIB_FNS[name] };
  }
  function primary() {
    const t = peek();
    if (!t) fail('unexpected end');
    if (t.k === 'num') { p++; return { code: t.type === I ? String(t.v | 0) : String(t.v), type: t.type }; }
    if (t.k === 'op' && t.v === '(') { p++; const e = ternary(); expect(')'); return { code: `(${e.code})`, type: e.type }; }
    if (t.k !== 'id') fail(`unexpected "${t.v}"`);
    p++;
    let name = t.v, qualifier = null;
    if (name === 'true' || name === 'false') return { code: name, type: 'bool' };
    // Math.x / MathLib.x / org.jwildfire...MathLib.x
    while (isOp('.')) { p++; const n2 = peek(); if (!n2 || n2.k !== 'id') fail('name expected after "."'); p++; qualifier = name; name = n2.v; }
    if (qualifier === 'MathLib') qualifier = null;
    if (isOp('(')) return call(name, args(), qualifier);
    if (qualifier === 'Math') {
      if (name === 'PI') return { code: String(Math.PI), type: D };
      if (name === 'E') return { code: String(Math.E), type: D };
      fail(`unknown Math.${name}`);
    }
    if (LOCALS.has(name)) return { code: `v_${name}`, type: LOCALS.get(name) };
    if (MATHLIB_CONSTS[name]) return { code: String(MATHLIB_CONSTS[name][1]), type: MATHLIB_CONSTS[name][0] };
    fail(`unknown name ${name}`);
  }

  const e = ternary();
  if (p < toks.length) fail(`unexpected "${peek().v}"`);
  if (e.type === 'bool') fail('formula gives true / false, not a number');
  const body = `const v_pi = ${Math.PI}; const [v_param_a, v_param_b, v_param_c, v_param_d, v_param_e, v_param_f] = P; return ${e.code};`;
  // eslint-disable-next-line no-new-func
  const f = new Function('R', ...vars.map(v => 'v_' + v), 'P', body);
  return (...a) => f(RT, ...a);
}

export { FormulaError };

// JEP-style constant expressions in the preset files ("2.0 * pi") — same compiler, no variables
export function evalConst(expr) { return compileFormula(expr, [])([0, 0, 0, 0, 0, 0]); }
