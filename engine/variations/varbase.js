// varbase.js — runtime support for variations translated from JWildfire (LGPL 2.1).
// Mirrors org.jwildfire.base.mathlib.MathLib, XYZPoint, VariationFunc and the bits of
// java.lang the translated code touches, with Java semantics where they differ from JS.

const J_EPS = 0.00000001;

function jround(x) { return Math.floor(x + 0.5); }           // java.lang.Math.round
function jrint(x) {                                            // round half to even
  const f = Math.floor(x), d = x - f;
  if (d > 0.5) return f + 1;
  if (d < 0.5) return f;
  return (f % 2 === 0) ? f : f + 1;
}
function jtrunc(x) { return x < 0 ? Math.ceil(x) : Math.floor(x); }
// Java (int) cast: NaN -> 0, saturates at int range
export function __toInt(x) {
  if (x !== x) return 0;
  if (x >= 2147483647) return 2147483647;
  if (x <= -2147483648) return -2147483648;
  return x < 0 ? Math.ceil(x) : Math.floor(x);
}
export function __toLong(x) {
  if (x !== x) return 0;
  return x < 0 ? Math.ceil(x) : Math.floor(x);
}
export function __newArr(dflt, sizes, ragged) {
  const make = (lvl) => {
    const n = sizes[lvl];
    if (lvl === sizes.length - 1) {
      if (ragged) return new Array(n).fill(null);
      if (dflt === 0) return new Float64Array(n);
      return new Array(n).fill(dflt);
    }
    const a = new Array(n);
    for (let i = 0; i < n; i++) a[i] = make(lvl + 1);
    return a;
  };
  return make(0);
}
export function __strEq(a, b, ic) {
  if (a == null || b == null) return false;
  if (typeof a === 'string' && typeof b === 'string') return ic ? a.toLowerCase() === b.toLowerCase() : a === b;
  return a === b;
}

export const MathLib = {
  SMALL_EPSILON: 1.0e-300, EPSILON: J_EPS, TRUE: 1, FALSE: 0,
  M_PI: Math.PI, M_PI_2: Math.PI * 0.5, M_PI_4: Math.PI * 0.25, M_1_PI: 1 / Math.PI, M_2_PI: 2 / Math.PI,
  M_2PI: 2 * Math.PI, M_1_2PI: (1 / Math.PI) / 2, M_SQRT2: Math.sqrt(2), M_E: 2.7182818284590452354, M_LOG2E: 1.4426950408889634074, C_255: 255.0,
  iabs: Math.abs, fabs: Math.abs,
  sinAndCos(a, s, c) { s.value = Math.sin(a); c.value = Math.cos(a); },
  sign: (v) => v > 0 ? 1 : v < 0 ? -1 : 0,
  sin: Math.sin, cos: Math.cos, tan: Math.tan,
  fmod: (a, b) => a % b,
  sqr: (a) => a * a,
  atan2: Math.atan2, exp: Math.exp, sqrt: Math.sqrt, pow: Math.pow, floor: Math.floor,
  round: jround, log10: Math.log10, log: Math.log, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  min: Math.min, max: Math.max, iMin: (a, b) => a < b ? a : b, iMax: (a, b) => a > b ? a : b,
  atan: Math.atan, acos: Math.acos, asin: Math.asin, rint: jrint, trunc: jtrunc,
  frac: (v) => v - jtrunc(v),
  acosh: (d) => Math.log(Math.sqrt(Math.pow(d, 2.0) - 1.0) + d),
  erf(z) {
    const t = 1.0 / (1.0 + 0.5 * Math.abs(z));
    const ans = 1 - t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * (0.17087277))))))))));
    return z >= 0 ? ans : -ans;
  },
  lgamma(x) {
    const tmp = (x - 0.5) * Math.log(x + 4.5) - (x + 4.5);
    const ser = 1.0 + 76.18009173 / (x + 0) - 86.50532033 / (x + 1) + 24.01409822 / (x + 2) - 1.231739516 / (x + 3) + 0.00120858003 / (x + 4) - 0.00000536382 / (x + 5);
    return tmp + Math.log(ser * Math.sqrt(2 * Math.PI));
  },
};

// java.lang.Math
export const JMath = {
  PI: Math.PI, E: Math.E,
  abs: Math.abs, sqrt: Math.sqrt, pow: Math.pow, sin: Math.sin, cos: Math.cos, tan: Math.tan,
  asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2, exp: Math.exp, log: Math.log, log10: Math.log10,
  log1p: Math.log1p, expm1: Math.expm1, cbrt: Math.cbrt, hypot: Math.hypot, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  floor: Math.floor, ceil: Math.ceil, round: jround, rint: jrint, max: Math.max, min: Math.min,
  signum: (x) => x > 0 ? 1 : x < 0 ? -1 : x,
  copySign: (m, s) => (s < 0 || Object.is(s, -0)) ? -Math.abs(m) : Math.abs(m),
  toRadians: (d) => d / 180.0 * Math.PI, toDegrees: (r) => r * 180.0 / Math.PI,
  floorMod: (a, b) => ((a % b) + b) % b, floorDiv: (a, b) => Math.floor(a / b),
  IEEEremainder: (x, y) => x - y * Math.round(x / y),
  random: () => Math.random(), // looked up on each call, so a seeded Math.random (tests, validation) applies
};

export const Tools = {
  FTOI(val) {
    const sig = val > 0 ? 1 : val < 0 ? -1 : 0;
    if (sig > 0) return __toInt(val + 0.5);
    if (sig < 0) return __toInt(0.0 - (Math.abs(val) + 0.5));
    return 0;
  },
  limitValue: (v, mn, mx) => v < mn ? mn : v > mx ? mx : v,
  randomInt: (bound) => Math.floor(Math.random() * bound),
  roundColor(c) { let r = __toInt(c + 0.5); return r < 0 ? 0 : r > 255 ? 255 : r; },
};

export const Double = {
  MAX_VALUE: Number.MAX_VALUE, MIN_VALUE: Number.MIN_VALUE, NaN: NaN,
  POSITIVE_INFINITY: Infinity, NEGATIVE_INFINITY: -Infinity,
  isNaN: (x) => x !== x, isInfinite: (x) => x === Infinity || x === -Infinity,
};
export const Float = { MAX_VALUE: 3.4028234663852886e38, MIN_VALUE: 1.401298464324817e-45 };
export const Integer = { MAX_VALUE: 2147483647, MIN_VALUE: -2147483648, hashCode: (x) => x | 0, valueOf: (x) => x | 0, signum: (x) => (x > 0) - (x < 0), bitCount: (x) => { x = x | 0; let c = 0; while (x) { x &= x - 1; c++; } return c; } };
export const Long = { MAX_VALUE: 9223372036854775807, MIN_VALUE: -9223372036854775808 };
export const System = {
  currentTimeMillis: () => Date.now(),   // brownian_js with seed 0
  nanoTime: () => Math.round(performance.now() * 1e6),
  arraycopy(src, sp, dst, dp, n) {
    if (src === dst && sp < dp) { for (let i = n - 1; i >= 0; i--) dst[dp + i] = src[sp + i]; }
    else for (let i = 0; i < n; i++) dst[dp + i] = src[sp + i];
  },
};

export class DoubleWrapperWF { constructor() { this.value = 0; } }

export class XYZPoint {
  constructor() { this.clear(); this.weightMapValue = 0; }
  assign(p) {
    this.x = p.x; this.y = p.y; this.z = p.z; this.color = p.color; this.material = p.material;
    this.receiveOnlyShadows = p.receiveOnlyShadows;
    this.modGamma = p.modGamma; this.modContrast = p.modContrast; this.modSaturation = p.modSaturation; this.modHue = p.modHue;
    this.sumsq = p.sumsq; this.validSumsq = p.validSumsq; this.sqrt = p.sqrt; this.validSqrt = p.validSqrt;
    this.atan = p.atan; this.validAtan = p.validAtan; this.atanYX = p.atanYX; this.validAtanYX = p.validAtanYX;
    this.sinA = p.sinA; this.validSinA = p.validSinA; this.cosA = p.cosA; this.validCosA = p.validCosA;
    this.rgbColor = p.rgbColor; this.redColor = p.redColor; this.greenColor = p.greenColor; this.blueColor = p.blueColor;
    this.doHide = p.doHide; this.weightMapValue = p.weightMapValue;
  }
  makeCopy() { const r = new XYZPoint(); r.assign(this); return r; }
  invalidate() { this.validSumsq = this.validSqrt = this.validAtan = this.validAtanYX = this.validSinA = this.validCosA = false; }
  clear() {
    this.rgbColor = this.doHide = false;
    this.redColor = this.greenColor = this.blueColor = 0.0;
    this.x = this.y = this.z = this.color = this.material = this.modGamma = this.modContrast = this.modSaturation = this.modHue = 0.0;
    this.sumsq = this.sqrt = this.atan = this.atanYX = this.sinA = this.cosA = 0.0;
    this.validSumsq = this.validSqrt = this.validAtan = this.validAtanYX = this.validSinA = this.validCosA = this.receiveOnlyShadows = false;
  }
  getPrecalcSumsq() { if (!this.validSumsq) { this.sumsq = this.x * this.x + this.y * this.y; this.validSumsq = true; } return this.sumsq; }
  getPrecalcSqrt() { if (!this.validSqrt) { this.sqrt = Math.sqrt(this.x * this.x + this.y * this.y) + 1.0e-300; this.validSqrt = true; } return this.sqrt; }
  getPrecalcAtan() { if (!this.validAtan) { this.atan = Math.atan2(this.x, this.y); this.validAtan = true; } return this.atan; }
  getPrecalcAtanYX() { if (!this.validAtanYX) { this.atanYX = Math.atan2(this.y, this.x); this.validAtanYX = true; } return this.atanYX; }
  getPrecalcSinA() { if (!this.validSinA) { this.sinA = this.x / this.getPrecalcSqrt(); this.validSinA = true; } return this.sinA; }
  getPrecalcCosA() { if (!this.validCosA) { this.cosA = this.y / this.getPrecalcSqrt(); this.validCosA = true; } return this.cosA; }
  isNaN() { return this.x !== this.x || this.y !== this.y || this.z !== this.z; }
  isInfinite() { return !isFinite(this.x) && this.x === this.x || !isFinite(this.y) && this.y === this.y || !isFinite(this.z) && this.z === this.z; }
}

export class VariationFunc {
  initOnce(ctx, layer, xform, amount) {}
  init(ctx, layer, xform, amount) {}
  getPriority() { return 0; }
  transform(ctx, xform, a, v, amount) {}
  invtransform(ctx, xform, a, v, amount) {}
  getParameterNames() { return []; }
  getParameterAlternativeNames() { return null; }
  getParameterValues() { return []; }
  setParameter(name, value) {}
  getRessourceNames() { return null; }
  getParameter(name) { const i = this.getParameterIndex(name); return i >= 0 ? this.getParameterValues()[i] : null; }
  getParameterIndex(name) {
    const n = this.getParameterNames();
    if (n) for (let i = 0; i < n.length; i++) if (n[i] === name) return i;
    return -1;
  }
  limitVal(v, mn, mx) { return v < mn ? mn : v > mx ? mx : v; }
  limitIntVal(v, mn, mx) { return v < mn ? mn : v > mx ? mx : v; }
  // 'i' or 'd' per parameter
  paramKinds() {
    // variations whose parameter list changes with their settings give the kinds by name
    const m = this.constructor.__paramKindMap;
    if (m) return (this.getParameterNames() || []).map(n => m[n] || 'd').join('');
    return this.constructor.__paramKinds || '';
  }
  isIntParam(idx) { return this.paramKinds()[idx] === 'i'; }
  mutateStep(pVal, pAmount) {
    let step;
    if (pVal < J_EPS || Math.random() < 0.3) step = pVal >= 0 ? 0.1 * pAmount : -0.1 * pAmount;
    else step = pVal >= 0 ? pVal / 100.0 * pAmount : pVal / -100.0 * pAmount;
    return step;
  }
  mutate(pAmount) {
    const names = this.getParameterNames();
    if (!names.length) return;
    const idx = Math.floor(Math.random() * names.length);
    let o = this.getParameterValues()[idx];
    if (this.isIntParam(idx)) {
      let da = Tools.FTOI(pAmount); if (da < 1) da = 1;
      o = o >= 0 ? o + da : o - da;
    } else o += this.mutateStep(o, pAmount);
    this.setParameter(names[idx], o);
  }
  randomize() {
    const names = this.getParameterNames();
    for (let i = 0; i < names.length; i++) {
      if (this.isIntParam(i)) this.setParameter(names[i], __toInt(Math.random() * 11.0 - 5.0));
      else this.setParameter(names[i], Math.random() * 5.0 - 2.5);
    }
  }
  joinArrays(a, b) { return a.concat(b); }
  validate() {}
  dynamicParameterExpansion() { return false; }
}

export class SimpleVariationFunc extends VariationFunc {
  init() {}
  getPriority() { return 0; }
  getParameterNames() { return []; }
  getParameterValues() { return []; }
  setParameter() {}
}
