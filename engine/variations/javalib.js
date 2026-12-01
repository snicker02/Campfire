// javalib.js — Java / JWildfire library classes some variations use: org.jwildfire.base.mathlib.Complex
// (translated from JWildfire, GNU LGPL 2.1 or later), java.util.Random (same 48-bit sequence as Java),
// java.util collections, and odk.lang.FastMath (mapped to Math).
import { MathLib } from './varbase.js';
const { sin, cos, tan, sqrt, sqr, atan2, atan, acos, asin, exp, log, log10, pow, floor, round, fabs, sinh, cosh, tanh, M_PI, M_PI_2, M_2PI, EPSILON, SMALL_EPSILON } = MathLib;
const JMath = { PI: Math.PI, abs: Math.abs, sqrt: Math.sqrt, pow: Math.pow, sin: Math.sin, cos: Math.cos, atan2: Math.atan2, exp: Math.exp, log: Math.log, floor: Math.floor, max: Math.max, min: Math.min, hypot: Math.hypot, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, atan: Math.atan, asin: Math.asin, acos: Math.acos };

// ---- org/jwildfire/base/mathlib/Complex.java (Copyright (C) Andreas Maschke and contributors)
export class Complex {
  constructor(a, b) { if (a instanceof Complex) { this.re = a.re; this.im = a.im; } else { this.re = a === undefined ? 0 : a; this.im = b === undefined ? 0 : b; } this.save_re = 0; this.save_im = 0; this.per_fix = 0; if (false) { this.per_fix = 0; this.re = 0; this.im = 0; this.save_re = 0; this.save_im = 0; } }
  One() { this.re = 1.0; this.im = 0.0; }
  ImOne() { this.re = 0.0; this.im = 1.0; }
  Zero() { this.re = 0.0; this.im = 0.0; }
  Copy(zz) { this.re = zz.re; this.im = zz.im; }
  Flip() { let r2 = this.im; let i2 = this.re; this.re = r2; this.im = i2; }
  Conj() { this.im =  -this.im; }
  Neg() { this.re =  -this.re; this.im =  -this.im; }
  Sig() { if (this.re === 0) return 0.; if (this.re > 0) return 1.; return  -1.; }
  Sig2() { if (this.re >= 0) return 1.; return  -1.; }
  Mag2() { return this.re * this.re + this.im * this.im; }
  Mag2eps() { return this.re * this.re + this.im * this.im + 1e-20; }
  MagInv() { let M2 = this.Mag2(); return (M2 < 1e-100 ? 1.0 : 1.0 / M2); }
  Save() { this.save_re = this.re; this.save_im = this.im; }
  Restore() { this.re = this.save_re; this.im = this.save_im; }
  Switch() { let r2 = this.save_re; let i2 = this.save_im; this.save_re = this.re; this.save_im = this.im; this.re = r2; this.im = i2; }
  Keep(zz) { this.save_re = zz.re; this.save_im = zz.im; }
  Recall() { return new Complex(this.save_re, this.save_im); }
  NextPow() { this.Mul(this.Recall()); }
  Sqr() { let r2 = this.re * this.re - this.im * this.im; let i2 = 2 * this.re * this.im; this.re = r2; this.im = i2; }
  Recip() { let mi = this.MagInv(); this.re = this.re * mi; this.im =  -this.im * mi; }
  Scale(mul) { this.re = this.re * mul; this.im = this.im * mul; }
  Mul(zz) { if (zz.im === 0.0) { this.Scale(zz.re); return ; } let r2 = this.re * zz.re - this.im * zz.im; let i2 = this.re * zz.im + this.im * zz.re; this.re = r2; this.im = i2; }
  Div(zz) { let r2 = this.im * zz.im + this.re * zz.re; let i2 = this.im * zz.re - this.re * zz.im; let M2 = zz.MagInv(); this.re = r2 * M2; this.im = i2 * M2; }
  DivR(zz) { let r2 = zz.im * this.im + zz.re * this.re; let i2 = zz.im * this.re - zz.re * this.im; let M2 = this.MagInv(); this.re = r2 * M2; this.im = i2 * M2; }
  Add(zz) { this.re += zz.re; this.im += zz.im; }
  AMean(zz) { this.Add(zz); this.Scale(0.5); }
  RootMeanS(zz) { let PF = new Complex(zz); PF.Sqr(); this.Sqr(); this.Add(PF); this.Scale(0.5); this.Pow(0.5); }
  GMean(zz) { this.Mul(zz); this.Pow(0.5); }
  Heronian(zz) { let HM = new Complex(this); HM.GMean(zz); this.Add(zz); this.Add(HM); this.Scale(0.333333333333333333333333); }
  HMean(zz) { let p2 = (zz.re + this.re); let q2 = (zz.im + this.im); let D = 0.5 * (p2 * p2 + q2 * q2); if (D === 0) { this.Zero(); return ; } D = 1.0 / D; p2 = this.Mag2(); q2 = zz.Mag2(); if (p2 * q2 === 0) { this.Zero(); return ; } this.re = D * (this.re * q2 + zz.re * p2); this.im = D * (this.im * q2 + zz.im * p2); }
  Sub(zz) { this.re -= zz.re; this.im -= zz.im; }
  SubR(zz) { this.re = zz.re - this.re; this.im = zz.im - this.im; }
  Inc() { this.re += 1.0; }
  Dec() { this.re -= 1.0; }
  PerFix(v) { this.per_fix = JMath.PI * v; }
  Pow(exp) { if (exp === 0.0) { this.One(); return ; } let ex = MathLib.fabs(exp); if (exp < 0) { this.Recip(); } if (ex === 0.5) { this.Sqrt(); return ; } if (ex === 1.0) { return ; } if (ex === 2.0) { this.Sqr(); return ; } let PF = this.ToP(); PF.re = JMath.pow(PF.re, ex); PF.im = PF.im * ex; this.Copy(PF.UnP()); }
  Radius() { return FastMath.hypot(this.re, this.im); }
  Arg() { return (this.per_fix + JMath.atan2(this.im, this.re)); }
  ToP() { return new Complex(this.Radius(), this.Arg()); }
  UnP() { return new Complex(this.re * JMath.cos(this.im), this.re * JMath.sin(this.im)); }
  Norm() { this.Scale(JMath.sqrt(this.MagInv())); }
  Exp() { this.re = JMath.exp(this.re); this.Copy(this.UnP()); }
  SinH() { let rr = 0.0; let ri = 0.0; let er = 1.0; this.re = JMath.exp(this.re); er /= this.re; rr = 0.5 * (this.re - er); ri = rr + er; this.re = JMath.cos(this.im) * rr; this.im = JMath.sin(this.im) * ri; }
  Sin() { this.Flip(); this.SinH(); this.Flip(); }
  CosH() { let rr = 0.0; let ri = 0.0; let er = 1.0; this.re = JMath.exp(this.re); er /= this.re; rr = 0.5 * (this.re - er); ri = rr + er; this.re = JMath.cos(this.im) * ri; this.im = JMath.sin(this.im) * rr; }
  Cos() { this.Flip(); this.CosH(); this.Flip(); }
  Sqrt() { let Rad = this.Radius(); let sb = (this.im < 0) ?  -1 : 1; this.im = sb * JMath.sqrt(0.5 * (Rad - this.re)); this.re = JMath.sqrt(0.5 * (Rad + this.re)); if (this.per_fix < 0) this.Neg(); }
  Log() { let L_eps = new Complex(0.5 * JMath.log(this.Mag2eps()), this.Arg()); this.Copy(L_eps); }
  LMean(zz) { let dab = new Complex(this); let lab = new Complex(this); dab.Sub(zz); lab.Div(zz); lab.Log(); dab.Div(lab); this.Copy(dab); }
  AtanH() { let D = new Complex(this); D.Dec(); D.Neg(); this.Inc(); this.Div(D); this.Log(); this.Scale(0.5); }
  AsinH() { let D = new Complex(this); D.Sqr(); D.Inc(); D.Pow(0.5); this.Add(D); this.Log(); }
  AcosH() { let D = new Complex(this); D.Sqr(); D.Dec(); D.Pow(0.5); this.Add(D); this.Log(); }
  AcotH() { this.Recip(); this.AtanH(); }
  AsecH() { this.Recip(); this.AsinH(); }
  AcosecH() { this.Recip(); this.AcosH(); }
  Atan() { this.Flip(); this.AtanH(); this.Flip(); }
  Asin() { this.Flip(); this.AsinH(); this.Flip(); }
  Acos() { this.Flip(); this.AsinH(); this.Flip(); this.re = (JMath.PI / 2) - this.re; this.im =  -this.im; }
  CPow(ex) { if (ex.im === 0.0) { this.Pow(ex.re); return ; } this.Log(); this.Mul(ex); this.Exp(); }
}

// ---- hehl.gl.Complex (shipped with JWildfire; author hehl@tfh-berlin.de), the parts variations use
export class HehlMsg extends Error { constructor(routine, txt) { super(txt); this.routine = routine; } }
export class HehlComplex {
  constructor(a, b) { if (a instanceof HehlComplex) { this.u = a.u; this.v = a.v; } else { this.u = a === undefined ? 0 : a; this.v = b === undefined ? 0 : b; } }
  re() { return this.u; }
  im() { return this.v; }
  conj() { return new HehlComplex(this.u, -this.v); }
  isReal() { return 1.E-12 > Math.abs(this.v); }
  mag() { return Math.sqrt(this.u * this.u + this.v * this.v); }
  doubleValue() { return this.isReal() ? this.u : 0.0; }
  argRad() { return Math.atan2(this.v, this.u) % (2 * Math.PI); }
  plus(z) { return z instanceof HehlComplex ? new HehlComplex(this.u + z.u, this.v + z.v) : new HehlComplex(this.u + z, this.v); }
  minus(z) { return z instanceof HehlComplex ? new HehlComplex(this.u - z.u, this.v - z.v) : new HehlComplex(this.u - z, this.v); }
  times(z) { return z instanceof HehlComplex ? new HehlComplex(this.u * z.u - this.v * z.v, this.u * z.v + this.v * z.u) : new HehlComplex(z * this.u, z * this.v); }
  divideBy(z) {
    const rz = z.mag();
    if (Math.abs(rz) < 1.E-12) throw new HehlMsg('Complex.divideBy', 'denominator is zero');
    return new HehlComplex((this.u * z.u + this.v * z.v) / (rz * rz), (this.v * z.u - this.u * z.v) / (rz * rz));
  }
  axpb(a, b) { return new HehlComplex(this.times(a).plus(b)); }
  static sin(z) { return new HehlComplex(Math.sin(z.u) * HehlComplex.cosh(z.v), Math.cos(z.u) * HehlComplex.sinh(z.v)); }
  static cos(z) { return new HehlComplex(Math.cos(z.u) * HehlComplex.cosh(z.v), -Math.sin(z.u) * HehlComplex.sinh(z.v)); }
  static tan(z) { const n = Math.cos(2. * z.u) + HehlComplex.cosh(2 * z.v); return new HehlComplex(Math.sin(2. * z.u) / n, HehlComplex.sinh(2. * z.v) / n); }
  static pow(z) { const ex = Math.pow(Math.E, z.u); return new HehlComplex(ex * Math.cos(z.v), ex * Math.sin(z.v)); }
  static sinh(z) { if (!(z instanceof HehlComplex)) return 0.5 * (Math.exp(z) - Math.exp(-z)); return new HehlComplex((HehlComplex.pow(z).minus(HehlComplex.pow(z.times(-1.)))).times(0.5)); }
  static cosh(z) { if (!(z instanceof HehlComplex)) return 0.5 * (Math.exp(z) + Math.exp(-z)); return new HehlComplex(HehlComplex.cosh(z.u) * Math.cos(z.v), HehlComplex.sinh(z.u) * Math.sin(z.v)); }
  static tanh(z) { if (!(z instanceof HehlComplex)) return z; return new HehlComplex(HehlComplex.sinh(z).divideBy(HehlComplex.cosh(z))); }
  static atan(z) { const j = HehlComplex.j; const frac = z.times(j).plus(1.).divideBy(z.times(j).times(-1.).plus(1.)); return new HehlComplex(j.times(-0.5).times(HehlComplex.ln(frac))); }
  static exp(z) { return new HehlComplex(Math.exp(z.u) * Math.cos(z.v), Math.exp(z.u) * Math.sin(z.v)); }
  static ln(z) { return new HehlComplex(Math.log(z.mag()) / Math.log(Math.E), z.argRad()); }
  static sqrt(z) { const r = Math.sqrt(z.mag()), phi = z.argRad() / 2.; return new HehlComplex(r * Math.cos(phi), r * Math.sin(phi)); }
  static acos(z) { let zz = z.times(z).minus(new HehlComplex(1., 0.0)); zz = HehlComplex.sqrt(zz); zz = z.plus(zz); return HehlComplex.j.times(HehlComplex.ln(zz)).times(-1.); }
  static atanh(zz) { if (!(zz instanceof HehlComplex)) return HehlComplex.atanh(new HehlComplex(zz, 0.0)).re(); let z = zz.plus(1.).divideBy(zz.minus(1.)).times(-1.); return HehlComplex.ln(z).times(0.5); }
}
HehlComplex.i = new HehlComplex(0.0, 1.0);
HehlComplex.j = new HehlComplex(0.0, 1.0);

// ---- org.nfunk.jep.type.Complex (JEP library): the operations variations use, written for Campfire
// and checked against the JEP 2.4.1 jar by the variation harness
export class JepComplex {
  constructor(a, b) { if (a instanceof JepComplex) { this.r = a.r; this.i = a.i; } else { this.r = a === undefined ? 0 : +a; this.i = b === undefined ? 0 : b; } }
  re() { return this.r; }
  im() { return this.i; }
  set(a, b) { if (a instanceof JepComplex) { this.r = a.r; this.i = a.i; } else { this.r = a; this.i = b; } }
  setRe(x) { this.r = x; }
  setIm(x) { this.i = x; }
  abs() { return Math.hypot(this.r, this.i); }
  abs2() { return this.r * this.r + this.i * this.i; }
  arg() { return Math.atan2(this.i, this.r); }
  neg() { return new JepComplex(-this.r, -this.i); }
  conj() { return new JepComplex(this.r, -this.i); }
  add(b) { return new JepComplex(this.r + b.r, this.i + b.i); }
  sub(b) { return new JepComplex(this.r - b.r, this.i - b.i); }
  mul(b) { return b instanceof JepComplex ? new JepComplex(this.r * b.r - this.i * b.i, this.r * b.i + this.i * b.r) : new JepComplex(this.r * b, this.i * b); }
  div(b) { const d = b.r * b.r + b.i * b.i; return new JepComplex((this.r * b.r + this.i * b.i) / d, (this.i * b.r - this.r * b.i) / d); }
  power(n) {
    if (n instanceof JepComplex) { if (this.r === 0 && this.i === 0) return new JepComplex(0, 0); const l = this.log(); return new JepComplex(Math.exp(l.r * n.r - l.i * n.i), 0).mul(new JepComplex(Math.cos(l.r * n.i + l.i * n.r), Math.sin(l.r * n.i + l.i * n.r))); }
    const m = Math.pow(Math.sqrt(this.r * this.r + this.i * this.i), n), t = Math.atan2(this.i, this.r) * n;
    return new JepComplex(m * Math.cos(t), m * Math.sin(t));
  }
  log() { return new JepComplex(Math.log(this.abs()), this.arg()); }
  sqrt() {
    if (this.r === 0 && this.i === 0) return new JepComplex(0, 0);
    const t = Math.sqrt((Math.abs(this.r) + this.abs()) / 2);
    return this.r >= 0 ? new JepComplex(t, this.i / (2 * t)) : new JepComplex(Math.abs(this.i) / (2 * t), this.i < 0 ? -t : t);
  }
  doubleValue() { return this.r; }
  static polarValueOf(m, a) { return new JepComplex(m * Math.cos(a), m * Math.sin(a)); }
}

// ---- cern.jet.math.Arithmetic (Colt): factorials as Java longs, converted to double the way Java does
const LONG_FACT = (() => { const r = [1n]; for (let k = 1n; k <= 20n; k++) r.push(r[r.length - 1] * k); return r; })();
export const Arithmetic = {
  longFactorial(k) { if (k < 0) throw new Error('Negative k'); if (k >= LONG_FACT.length) throw new Error('Overflow'); return Number(LONG_FACT[k]); },
};

// ---- java.util.Random: identical sequence to Java for the same seed
const MULT = 0x5DEECE66Dn, ADD = 0xBn, MASK = (1n << 48n) - 1n;
export class Random {
  constructor(seed) {
    if (seed === undefined) seed = Math.floor(Math.random() * 2 ** 48);
    this.setSeed(seed);
  }
  setSeed(seed) { this.seed = (BigInt.asIntN(64, BigInt(Math.trunc(Number(seed)))) ^ MULT) & MASK; this.haveNext = false; }
  next(bits) {
    this.seed = (this.seed * MULT + ADD) & MASK;
    return Number(BigInt.asIntN(32, this.seed >> BigInt(48 - bits)));
  }
  nextInt(bound) {
    if (bound === undefined) return this.next(32);
    if (bound <= 0) throw new Error('bound must be positive');
    if ((bound & -bound) === bound) return Number((BigInt(bound) * BigInt(this.next(31))) >> 31n);
    let bits, val;
    do { bits = this.next(31); val = bits % bound; } while (bits - val + (bound - 1) > 2147483647);
    return val;
  }
  nextLong() { return Number(BigInt.asIntN(64, (BigInt(this.next(32)) << 32n) + BigInt(this.next(32)))); }
  nextBoolean() { return this.next(1) !== 0; }
  nextFloat() { return this.next(24) / (1 << 24); }
  nextDouble() { return (this.next(26) * 134217728 + this.next(27)) * 1.1102230246251565e-16; }
  nextGaussian() {
    if (this.haveNext) { this.haveNext = false; return this.nextNext; }
    let v1, v2, s;
    do { v1 = 2 * this.nextDouble() - 1; v2 = 2 * this.nextDouble() - 1; s = v1 * v1 + v2 * v2; } while (s >= 1 || s === 0);
    const m = StrictMathSqrtLog(s);
    this.nextNext = v2 * m; this.haveNext = true;
    return v1 * m;
  }
}
function StrictMathSqrtLog(s) { return Math.sqrt(-2 * Math.log(s) / s); }

// ---- java.util collections (only what variations use)
export class ArrayList extends Array {
  static get [Symbol.species]() { return Array; }
  constructor(n) { super(); if (n && typeof n === 'object') for (const v of n) this.push(v); }
  add(a, b) { if (b === undefined) { this.push(a); return true; } this.splice(a, 0, b); }
  get(i) { if (i < 0 || i >= this.length) throw new Error('index ' + i); return this[i]; }
  set(i, v) { const o = this[i]; this[i] = v; return o; }
  size() { return this.length; }
  clear() { this.length = 0; }
  isEmpty() { return this.length === 0; }
  contains(v) { return this.includes(v); }
  remove(x) { if (typeof x === 'number') return this.splice(x, 1)[0]; const i = this.indexOf(x); if (i >= 0) { this.splice(i, 1); return true; } return false; }
  addAll(o) { for (const v of o) this.push(v); return true; }
  toArray() { return Array.from(this); }
  iterator() { let i = 0; const a = this; return { hasNext: () => i < a.length, next: () => a[i++] }; }
}
export const List = ArrayList, LinkedList = ArrayList, Vector = ArrayList;
export class HashMap extends Map {
  put(k, v) { const o = super.get(k); this.set(k, v); return o === undefined ? null : o; }
  get(k) { const v = super.get(k); return v === undefined ? null : v; }
  containsKey(k) { return this.has(k); }
  keySet() { return [...this.keys()]; }
  values() { return [...super.values()]; }
  remove(k) { const o = super.get(k); this.delete(k); return o === undefined ? null : o; }
  size() { return super.size; }
  isEmpty() { return super.size === 0; }
}
export const LinkedHashMap = HashMap, ConcurrentHashMap = HashMap, TreeMap = HashMap;
export class HashSet extends Set {
  add(v) { const h = this.has(v); super.add(v); return !h; }
  contains(v) { return this.has(v); }
  size() { return super.size; }
  remove(v) { return this.delete(v); }
  isEmpty() { return super.size === 0; }
}
export const Arrays = {
  fill(a, x, y, z) { if (z === undefined) a.fill(x); else a.fill(z, x, y); },
  asList: (...a) => new ArrayList(a.length === 1 && Array.isArray(a[0]) ? a[0] : a),
  copyOf: (a, n) => { if (ArrayBuffer.isView(a)) { const r = new a.constructor(n); r.set(a.length > n ? a.subarray(0, n) : a); return r; } const r = a.slice(0, n); while (r.length < n) r.push(typeof a[0] === 'number' ? 0 : null); return r; },
  copyOfRange: (a, f, t) => a.slice(f, t),
  sort: (a, x, y) => { if (typeof x === 'number') { const s = a.slice(x, y).sort((p, q) => p - q); for (let i = 0; i < s.length; i++) a[x + i] = s[i]; } else a.sort(typeof x === 'function' ? x : (p, q) => p - q); },
  equals: (a, b) => a.length === b.length && a.every((v, i) => v === b[i]),
  stream: (a) => a,
};
export const Collections = { shuffle(l, r) { for (let i = l.length - 1; i > 0; i--) { const j = r ? r.nextInt(i + 1) : Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } }, sort(l, c) { l.sort(c || ((a, b) => a - b)); } };

// ---- odk.lang.FastMath: accurate approximations of java.lang.Math; Campfire uses Math directly
export const FastMath = {
  ...Object.fromEntries(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'sinh', 'cosh', 'tanh', 'exp', 'log', 'log10', 'sqrt', 'cbrt', 'pow', 'hypot', 'floor', 'ceil', 'abs', 'min', 'max', 'expm1', 'log1p'].map(k => [k, Math[k]])),
  round: (x) => Math.floor(x + 0.5), PI: Math.PI, E: Math.E,
  sinQuick: Math.sin, cosQuick: Math.cos, atan2Quick: Math.atan2, sqrtQuick: Math.sqrt, powQuick: Math.pow, expQuick: Math.exp, logQuick: Math.log, invSqrtQuick: (x) => 1 / Math.sqrt(x),
  toRadians: (d) => d / 180.0 * Math.PI, toDegrees: (r) => r * 180.0 / Math.PI, signum: Math.sign,
  IEEEremainder: (x, y) => x - y * Math.round(x / y),
};
