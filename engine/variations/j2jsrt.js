// j2jsrt.js — runtime for the variations translated by tools/j2js.mjs: the bits of java.lang and java.util
// they use, with Java's semantics (int / long arithmetic, string formatting, regular expressions, Random).
/* eslint-disable no-control-regex */

// ------------------------------------------------------------------ exceptions
export class Throwable extends Error { constructor(msg) { super(msg === undefined || msg === null ? '' : String(msg)); this.jmsg = msg === undefined ? null : msg; this.name = this.constructor.name; } }
export class Exception extends Throwable {}
export class RuntimeException extends Exception {}
export class IllegalArgumentException extends RuntimeException {}
export class NumberFormatException extends IllegalArgumentException {}
export class IllegalStateException extends RuntimeException {}
export class ArithmeticException extends RuntimeException {}
export class IndexOutOfBoundsException extends RuntimeException {}
export class ArrayIndexOutOfBoundsException extends IndexOutOfBoundsException {}
export class StringIndexOutOfBoundsException extends IndexOutOfBoundsException {}
export class NullPointerException extends RuntimeException {}
export class UnsupportedOperationException extends RuntimeException {}
export class NoSuchElementException extends RuntimeException {}
class JError extends Throwable {}
export { JError as Error };
export class InternalError extends JError {}

export const nullStream = { println() {}, print() {} };

// ------------------------------------------------------------------ numbers
const I_MAX = 2147483647, I_MIN = -2147483648;
const L_MAX = 9223372036854775807n, L_MIN = -9223372036854775808n;
export function d2i(x) { if (x !== x) return 0; if (x >= I_MAX) return I_MAX; if (x <= I_MIN) return I_MIN; return Math.trunc(x) | 0; }
export function d2l(x) { if (x !== x) return 0n; if (x >= 9223372036854775807) return L_MAX; if (x <= -9223372036854775808) return L_MIN; return BigInt(Math.trunc(x)); }
// Math.round(double) as a double (exact for every double; NaN -> 0)
export function jround(x) {
  if (x !== x) return 0;
  const f = Math.floor(x);
  const r = x - f >= 0.5 ? f + 1 : f;
  return r >= 9223372036854775807 ? 9223372036854775807 : r <= -9223372036854775808 ? -9223372036854775808 : r;
}
export function lround(x) { return d2l(jround(x)); }
export function fround(x) { return d2i(jround(Math.fround(x))); }
export function rint(x) {
  if (!isFinite(x) || Math.floor(x) === x) return x;
  const f = Math.floor(x), d = x - f;
  if (d < 0.5) return f; if (d > 0.5) return f + 1;
  return f % 2 === 0 ? f : f + 1;
}
export function iabs(a) { return a < 0 ? (-a | 0) : a; }
export function labs(a) { return a < 0n ? BigInt.asIntN(64, -a) : a; }
export function lmax(a, b) { return a > b ? a : b; }
export function lmin(a, b) { return a < b ? a : b; }
export function signum(x) { return x > 0 ? 1 : x < 0 ? -1 : x; }
export function toRadians(x) { return x / 180 * Math.PI; }
export function toDegrees(x) { return x * 180 / Math.PI; }
export function idiv(a, b) { if (b === 0) throw new ArithmeticException('/ by zero'); return (a / b) | 0; }
export function imod(a, b) { if (b === 0) throw new ArithmeticException('/ by zero'); return (a % b) | 0; }
export function ldiv(a, b) { if (b === 0n) throw new ArithmeticException('/ by zero'); return BigInt.asIntN(64, a / b); }
export function lmod(a, b) { if (b === 0n) throw new ArithmeticException('/ by zero'); return a % b; }
export function floorDiv(a, b) { if (b === 0) throw new ArithmeticException('/ by zero'); return Math.floor(a / b) | 0; }
export function floorMod(a, b) { if (b === 0) throw new ArithmeticException('/ by zero'); return (((a % b) + b) % b) | 0; }
export function lfloorDiv(a, b) { const q = ldiv(a, b); return (a % b !== 0n && ((a < 0n) !== (b < 0n))) ? q - 1n : q; }
export function lfloorMod(a, b) { return a - lfloorDiv(a, b) * b; }
export function bool(x) { return !!x; }
export function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
export function dcmp(a, b) {
  if (a < b) return -1; if (a > b) return 1;
  const ab = doubleToLongBits(a), bb = doubleToLongBits(b);
  return ab === bb ? 0 : ab < bb ? -1 : 1;
}
export function bitCount(x) { x = x | 0; let c = 0; while (x) { x &= x - 1; c++; } return c; }
export function lbitCount(x) { x = BigInt.asUintN(64, x); let c = 0; while (x) { x &= x - 1n; c++; } return c; }
export function ntz(x) { if (x === 0) return 32; let n = 0; while (!(x & 1)) { x >>>= 1; n++; } return n; }
export function highestOneBit(x) { return x === 0 ? 0 : (1 << (31 - Math.clz32(x))) | 0; }
const _fb = new DataView(new ArrayBuffer(4));
export function floatToRawIntBits(f) { _fb.setFloat32(0, f); return _fb.getInt32(0); }
export function floatToIntBits(f) { return f !== f ? 0x7fc00000 : floatToRawIntBits(f); }
export function intBitsToFloat(i) { _fb.setInt32(0, i); return _fb.getFloat32(0); }
export function isInfinite(x) { return x === Infinity || x === -Infinity; }
const F64 = new Float64Array(1), B64 = new BigInt64Array(F64.buffer);
export function doubleToRawLongBits(d) { F64[0] = d; return B64[0]; }
export function doubleToLongBits(d) { return d !== d ? 0x7ff8000000000000n : doubleToRawLongBits(d); }
export function longBitsToDouble(b) { B64[0] = b; return F64[0]; }
export function dhash(d) { const b = doubleToLongBits(d); return Number(BigInt.asIntN(32, b ^ (b >> 32n))); }
// java.time.LocalTime.now(): the seconds of the local day (LocalTime.toSecondOfDay())
export function secondOfDay() { const d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(); }
export function nanoTime() { return BigInt(Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) * 1e6)); }
export function postNarrow(old) { return old; }

// ------------------------------------------------------------------ parsing / formatting
export function parseInt(s, radix = 10) {
  if (s === null || s === undefined) throw new NumberFormatException('null');
  const re = radix === 10 ? /^[+-]?\d+$/ : radix === 16 ? /^[+-]?[0-9a-fA-F]+$/ : radix === 2 ? /^[+-]?[01]+$/ : radix === 8 ? /^[+-]?[0-7]+$/ : null;
  if (!re) throw new NumberFormatException('radix ' + radix);
  if (!re.test(s)) throw new NumberFormatException('For input string: "' + s + '"');
  const v = Number.parseInt(s, radix);
  if (v > I_MAX || v < I_MIN) throw new NumberFormatException('For input string: "' + s + '"');
  return v;
}
export function parseLong(s) {
  if (s === null || s === undefined || !/^[+-]?\d+$/.test(s)) throw new NumberFormatException('For input string: "' + s + '"');
  const v = BigInt(s);
  if (v > L_MAX || v < L_MIN) throw new NumberFormatException('For input string: "' + s + '"');
  return v;
}
export function parseDouble(s) {
  if (s === null || s === undefined) throw new NullPointerException();
  const t = trim(String(s));
  const m = t.match(/^([+-]?)(NaN|Infinity|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)[fFdD]?$/);
  if (!m) throw new NumberFormatException('For input string: "' + s + '"');
  if (m[2] === 'NaN') return NaN;
  const v = m[2] === 'Infinity' ? Infinity : Number(m[2]);
  return m[1] === '-' ? -v : v;
}
// Double.toString
export function dstr(d) {
  if (d !== d) return 'NaN';
  if (d === Infinity) return 'Infinity'; if (d === -Infinity) return '-Infinity';
  if (d === 0) return Object.is(d, -0) ? '-0.0' : '0.0';
  const a = Math.abs(d);
  if (a >= 1e-3 && a < 1e7) { const s = String(d); return s.includes('.') ? s : s + '.0'; }
  const [mant, ex] = d.toExponential().split('e');
  return (mant.includes('.') ? mant : mant + '.0') + 'E' + (+ex);
}
export function fstr(f) {
  // Float.toString: shortest digits that round-trip through float
  if (f !== f || !isFinite(f) || f === 0) return dstr(f);
  for (let p = 1; p <= 9; p++) { const s = Number(f.toPrecision(p)); if (Math.fround(s) === f) return dstr(s); }
  return dstr(f);
}
export function strBoxed(x) { return typeof x === 'number' ? String(x) : String(x); }
export function str(x) {
  if (x === null || x === undefined) return 'null';
  if (typeof x === 'string') return x;
  if (typeof x === 'number') return Number.isInteger(x) && !Object.is(x, -0) ? String(x) : dstr(x);
  if (typeof x === 'bigint' || typeof x === 'boolean') return String(x);
  if (x instanceof Throwable) return x.name + (x.jmsg !== null ? ': ' + x.jmsg : '');
  if (typeof x.toString === 'function' && x.toString !== Object.prototype.toString) return x.toString();
  return (x.constructor ? x.constructor.name : 'Object') + '@' + (hash(x) >>> 0).toString(16);
}

// ------------------------------------------------------------------ equality / hashing
let idHash = 0x2545f491;
const ids = new WeakMap();
export function eq(a, b) {
  if (a === b) return true;
  if (a === null || a === undefined || b === null || b === undefined) return false;
  if (typeof a === 'number' && typeof b === 'number') return a !== a && b !== b;
  if (typeof a === 'object' && typeof a.equals === 'function') return a.equals(b);
  return false;
}
export function hash(a) {
  if (a === null || a === undefined) return 0;
  switch (typeof a) {
    case 'string': return strHash(a);
    case 'number': return Number.isInteger(a) && a >= I_MIN && a <= I_MAX && !Object.is(a, -0) ? a : dhash(a);
    case 'bigint': return Number(BigInt.asIntN(32, a ^ (a >> 32n)));
    case 'boolean': return a ? 1231 : 1237;
  }
  if (typeof a.hashCode === 'function') return a.hashCode() | 0;
  let h = ids.get(a);
  if (h === undefined) { idHash = (Math.imul(idHash ^ (idHash >>> 15), 0x2c1b3c6d) + 0x297a2d39) | 0; h = idHash; ids.set(a, h); }
  return h;
}
export function strHash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h; }
export function strCompare(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) { const d = a.charCodeAt(i) - b.charCodeAt(i); if (d) return d; }
  return a.length - b.length;
}
export function eqIgnoreCase(a, b) { return b !== null && b !== undefined && a.length === b.length && (a === b || a.toUpperCase() === b.toUpperCase() || a.toLowerCase() === b.toLowerCase()); }

// ------------------------------------------------------------------ strings
export function charAt(s, i) { if (i < 0 || i >= s.length) throw new StringIndexOutOfBoundsException('index ' + i + ', length ' + s.length); return s.charCodeAt(i); }
export function substring(s, a, b = s.length) {
  if (a < 0 || b > s.length || a > b) throw new StringIndexOutOfBoundsException('begin ' + a + ', end ' + b + ', length ' + s.length);
  return s.substring(a, b);
}
export function trim(s) { let a = 0, b = s.length; while (a < b && s.charCodeAt(a) <= 32) a++; while (b > a && s.charCodeAt(b - 1) <= 32) b--; return s.slice(a, b); }
export function toCharArray(s) { const a = new Uint16Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
export function charsToString(a, off = 0, n = a.length - off) { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(a[off + i]); return s; }
export function bytesToString(b) { return typeof b === 'string' ? b : new TextDecoder('utf-8').decode(b instanceof Uint8Array ? b : Uint8Array.from(b, x => x & 255)); }
export function replaceAllLit(s, a, b) { return a === '' ? s : s.split(a).join(b); }
function jsReplacement(rep) {
  // Java replacement syntax ($n, \x) -> JS ($n, $$)
  let out = '';
  for (let i = 0; i < rep.length; i++) {
    const c = rep[i];
    if (c === '\\') { const n = rep[++i]; out += n === '$' ? '$$' : n; }
    else if (c === '$') { let j = i + 1; while (j < rep.length && /\d/.test(rep[j])) j++; if (j === i + 1) throw new IllegalArgumentException('Illegal group reference'); out += '$' + rep.slice(i + 1, j); i = j - 1; }
    else out += c;
  }
  return out;
}
export function replaceAll(s, re, rep) { return s.replace(new RegExp(jsRegex(re), 'gu'.replace('u', '')), jsReplacement(rep)); }
export function replaceFirst(s, re, rep) { return s.replace(new RegExp(jsRegex(re)), jsReplacement(rep)); }
export function split(s, re, limit = 0) {
  const m = new Pattern(re).matcher(s);
  const out = [];
  let idx = 0;
  while (m.find()) {
    if (limit > 0 && out.length === limit - 1) break;
    if (m.end() === 0) continue; // a zero-width match at the beginning never gives a leading empty string
    out.push(s.substring(idx, m.start()));
    idx = m.end();
  }
  if (idx === 0 && out.length === 0) return [s];
  out.push(s.substring(idx));
  if (limit === 0) while (out.length && out[out.length - 1] === '') out.pop();
  return out;
}
// Java regex -> JS regex source (the constructs these sources use behave the same; reject the ones that don't)
function jsRegex(src) {
  if (/\\[QEGAZz]|\(\?[<>]?[a-zA-Z]|\*\+|\+\+|\?\+|\\p\{(?!L|N|Nd|Lu|Ll)/.test(src)) throw new IllegalArgumentException('unsupported regex: ' + src);
  return src;
}
export function patternQuote(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
export class Pattern {
  constructor(src, flags = 0) {
    this.src = src;
    let f = '';
    if (flags & 2) f += 'i';
    if (flags & 8) f += 'm';
    if (flags & 32) f += 's';
    this.flags = f;
    this.re = new RegExp(jsRegex(src), 'g' + f);
  }
  pattern() { return this.src; }
  matcher(s) { return new Matcher(this, s); }
}
export class Matcher {
  constructor(p, s) { this.p = p; this.s = s; this.re = new RegExp(p.re.source, 'g' + p.flags); this.pos = 0; this.m = null; }
  find() {
    if (this.pos > this.s.length) { this.m = null; return false; }
    this.re.lastIndex = this.pos;
    const m = this.re.exec(this.s);
    if (!m) { this.m = null; this.pos = this.s.length + 1; return false; }
    this.m = m;
    this.pos = m[0].length === 0 ? m.index + 1 : m.index + m[0].length;
    return true;
  }
  matches() { const m = new RegExp('^(?:' + this.p.re.source + ')$', this.p.flags).exec(this.s); this.m = m; return !!m; }
  lookingAt() { const m = new RegExp('^(?:' + this.p.re.source + ')', this.p.flags).exec(this.s); this.m = m; return !!m; }
  group(n = 0) { if (!this.m) throw new IllegalStateException('No match found'); const g = this.m[n]; return g === undefined ? null : g; }
  groupCount() { return new RegExp(this.p.re.source + '|').exec('').length - 1; }
  start(n = 0) { if (!this.m) throw new IllegalStateException('No match found'); if (n === 0) return this.m.index; throw new UnsupportedOperationException('group start'); }
  end(n = 0) { if (!this.m) throw new IllegalStateException('No match found'); if (n === 0) return this.m.index + this.m[0].length; throw new UnsupportedOperationException('group end'); }
}
export class StringBuilder {
  constructor(s = '') { this.s = s; }
  append(x) { this.s += x; return this; }
  insert(i, x) { this.s = this.s.slice(0, i) + x + this.s.slice(i); return this; }
  toString() { return this.s; }
  length() { return this.s.length; }
  charAt(i) { return charAt(this.s, i); }
  setCharAt(i, c) { this.s = this.s.slice(0, i) + String.fromCharCode(c) + this.s.slice(i + 1); }
  setLength(n) { this.s = n <= this.s.length ? this.s.slice(0, n) : this.s + '\0'.repeat(n - this.s.length); }
  deleteCharAt(i) { this.s = this.s.slice(0, i) + this.s.slice(i + 1); return this; }
  reverse() { this.s = [...this.s].reverse().join(''); return this; }
}

// ------------------------------------------------------------------ arrays
export function newMulti(sizes, leaf) {
  const make = d => { const n = sizes[d]; if (d === sizes.length - 1) return leaf(n); const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(d + 1); return a; };
  return make(0);
}
export function arraycopy(src, sp, dst, dp, n) {
  if (src === null || dst === null) throw new NullPointerException();
  if (n < 0 || sp < 0 || dp < 0 || sp + n > src.length || dp + n > dst.length) throw new ArrayIndexOutOfBoundsException('arraycopy');
  if (ArrayBuffer.isView(src) && ArrayBuffer.isView(dst) && src.constructor === dst.constructor) { dst.set(src.subarray(sp, sp + n), dp); return; }
  if (src === dst && sp < dp) { for (let i = n - 1; i >= 0; i--) dst[dp + i] = src[sp + i]; }
  else for (let i = 0; i < n; i++) dst[dp + i] = src[sp + i];
}
export function arraysEquals(a, b) {
  if (a === b) return true;
  if (a === null || b === null || a.length !== b.length) return false;
  const typed = ArrayBuffer.isView(a);
  for (let i = 0; i < a.length; i++) if (typed ? !Object.is(a[i], b[i]) : !eq(a[i], b[i])) return false;
  return true;
}
export function arraysHashCode(a, elem) {
  if (a === null) return 0;
  let h = 1;
  for (let i = 0; i < a.length; i++) {
    const v = a[i];
    const e = elem === 'double' || elem === 'float' ? dhash(v) : elem === 'long' ? Number(BigInt.asIntN(32, v ^ (v >> 32n))) : elem === 'boolean' ? (v ? 1231 : 1237) : (ArrayBuffer.isView(a) ? v : hash(v));
    h = (Math.imul(31, h) + e) | 0;
  }
  return h;
}
function natural(a, b) {
  if (typeof a === 'string') return strCompare(a, b);
  if (typeof a === 'number') return dcmp(a, b);
  if (typeof a === 'bigint') return cmp(a, b);
  return a.compareTo(b);
}
export function sortObjects(a) { const arr = a instanceof ArrayList ? a.a : a; arr.sort(natural); }
export function sortCmp(a, c) { const arr = a instanceof ArrayList ? a.a : a; arr.sort((x, y) => c.compare(x, y)); }
export function sortRange(a, from, to) {
  if (ArrayBuffer.isView(a)) { a.subarray(from, to).sort(); return; }
  const part = a.slice(from, to).sort(natural);
  for (let i = 0; i < part.length; i++) a[from + i] = part[i];
}
export function copyOf(a, n) {
  if (ArrayBuffer.isView(a)) { const r = new a.constructor(n); r.set(a.subarray(0, Math.min(n, a.length))); return r; }
  const r = a.slice(0, n); const fill = a.length && typeof a[0] === 'boolean' ? false : null;
  while (r.length < n) r.push(fill);
  return r;
}
export function copyOfRange(a, from, to) {
  if (ArrayBuffer.isView(a)) { const r = new a.constructor(to - from); r.set(a.subarray(from, Math.min(to, a.length))); return r; }
  const r = a.slice(from, to); while (r.length < to - from) r.push(null); return r;
}

// ------------------------------------------------------------------ characters
export function ch_isDigit(c) { return /\p{Nd}/u.test(String.fromCharCode(c)); }
export function ch_isLetter(c) { return /\p{L}/u.test(String.fromCharCode(c)); }
export function ch_isLetterOrDigit(c) { return ch_isLetter(c) || ch_isDigit(c); }
export function ch_isUpperCase(c) { return /\p{Lu}/u.test(String.fromCharCode(c)); }
export function ch_isLowerCase(c) { return /\p{Ll}/u.test(String.fromCharCode(c)); }
export function ch_isWhitespace(c) {
  if ((c >= 9 && c <= 13) || (c >= 28 && c <= 31)) return true;
  if (c === 0xa0 || c === 0x2007 || c === 0x202f) return false;
  return /[\p{Zs}\p{Zl}\p{Zp}]/u.test(String.fromCharCode(c));
}
export function ch_isSpaceChar(c) { return /[\p{Zs}\p{Zl}\p{Zp}]/u.test(String.fromCharCode(c)); }
export function ch_toLowerCase(c) { const s = String.fromCharCode(c).toLowerCase(); return s.length === 1 ? s.charCodeAt(0) : c; }
export function ch_toUpperCase(c) { const s = String.fromCharCode(c).toUpperCase(); return s.length === 1 ? s.charCodeAt(0) : c; }
export function ch_digit(c, radix) { const v = Number.parseInt(String.fromCharCode(c), radix); return Number.isNaN(v) ? -1 : v; }

// ------------------------------------------------------------------ collections
export class ArrayList {
  constructor(src) { this.a = src ? toArr(src) : []; }
  add(x) { this.a.push(x); return true; }
  insert(i, x) { if (i < 0 || i > this.a.length) throw new IndexOutOfBoundsException('Index: ' + i); this.a.splice(i, 0, x); }
  get(i) { if (i < 0 || i >= this.a.length) throw new IndexOutOfBoundsException('Index: ' + i + ', Size: ' + this.a.length); return this.a[i]; }
  set(i, x) { if (i < 0 || i >= this.a.length) throw new IndexOutOfBoundsException('Index: ' + i); const o = this.a[i]; this.a[i] = x; return o; }
  size() { return this.a.length; }
  removeAt(i) { if (i < 0 || i >= this.a.length) throw new IndexOutOfBoundsException('Index: ' + i); return this.a.splice(i, 1)[0]; }
  removeObj(o) { const i = this.indexOf(o); if (i < 0) return false; this.a.splice(i, 1); return true; }
  clear() { this.a.length = 0; }
  isEmpty() { return this.a.length === 0; }
  contains(o) { return this.indexOf(o) >= 0; }
  indexOf(o) { for (let i = 0; i < this.a.length; i++) if (eq(o, this.a[i]) || (o === null && this.a[i] === null)) return i; return -1; }
  addAll(c) { for (const x of toArr(c)) this.a.push(x); return true; }
  toArray() { return this.a.slice(); }
  iterator() { return iter(this.a); }
  equals(o) { return o instanceof ArrayList && o.a.length === this.a.length && this.a.every((x, i) => eq(x, o.a[i]) || (x === null && o.a[i] === null)); }
  hashCode() { let h = 1; for (const x of this.a) h = (Math.imul(31, h) + hash(x)) | 0; return h; }
  toString() { return '[' + this.a.map(str).join(', ') + ']'; }
  // java.util.Vector
  elements() { return enumer(this.a.slice()); }
  addElement(x) { this.a.push(x); }
  elementAt(i) { return this.get(i); }
  removeElement(o) { return this.removeObj(o); }
  removeElementAt(i) { this.removeAt(i); }
  setElementAt(x, i) { this.set(i, x); }
  insertElementAt(x, i) { this.insert(i, x); }
  setSize(n) { if (n < this.a.length) this.a.length = n; else while (this.a.length < n) this.a.push(null); }
  firstElement() { if (!this.a.length) throw new NoSuchElementException(); return this.a[0]; }
  lastElement() { if (!this.a.length) throw new NoSuchElementException(); return this.a[this.a.length - 1]; }
  removeAllElements() { this.a.length = 0; }
}
// DoubleStream.sum(): Kahan-compensated, as Java (17+) sums it (Collectors.sumWithCompensation / computeFinalSum)
export function dstreamSum(a) {
  let s0 = 0, s1 = 0, simple = 0;
  for (const v of a) { const tmp = v - s1, velvel = s0 + tmp; s1 = (velvel - s0) - tmp; s0 = velvel; simple += v; }
  const tmp = s0 - s1;
  return (tmp !== tmp && !Number.isFinite(simple) && simple === simple) ? simple : tmp;
}
// java.util.StringTokenizer (default delimiters: whitespace)
export class StringTokenizer {
  constructor(str, delim = ' \t\n\r\f') { this.t = []; let cur = ''; for (const ch of String(str)) { if (delim.includes(ch)) { if (cur) this.t.push(cur); cur = ''; } else cur += ch; } if (cur) this.t.push(cur); this.i = 0; }
  hasMoreTokens() { return this.i < this.t.length; }
  nextToken() { if (this.i >= this.t.length) throw new NoSuchElementException(); return this.t[this.i++]; }
  countTokens() { return this.t.length - this.i; }
  hasMoreElements() { return this.hasMoreTokens(); }
  nextElement() { return this.nextToken(); }
}
// org.jwildfire.base.Tools.fmod33 / roundColor
export function fmod33(a) { return a - d2i(a); }
export function roundColor(v) { const r = d2i(v + 0.5); return r < 0 ? 0 : r > 255 ? 255 : r; }
// java.util.Stack
export class Stack extends ArrayList {
  push(x) { this.a.push(x); return x; }
  pop() { if (!this.a.length) throw new Error('EmptyStackException'); return this.a.pop(); }
  peek() { if (!this.a.length) throw new Error('EmptyStackException'); return this.a[this.a.length - 1]; }
  empty() { return this.a.length === 0; }
}
function enumer(arr) { let i = 0; return { hasMoreElements: () => i < arr.length, nextElement: () => arr[i++] }; }
function iter(arr) { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; }
export function toArr(c) { if (Array.isArray(c)) return c.slice(); if (c && typeof c.toArray === 'function') return c.toArray(); return Array.from(c); }
const isHashedKey = k => k !== null && typeof k === 'object' && typeof k.hashCode === 'function';
function normKey(k) { return (typeof k === 'number' && k !== k) ? 'NaN' : k; }
export class HashMap {
  constructor(src) { this.m = new Map(); this.b = new Map(); this.nb = 0; if (src) for (const [k, v] of src.entries()) this.put(k, v); }
  _find(k) { const list = this.b.get(k.hashCode() | 0); if (list) for (const e of list) if (k.equals(e[0])) return e; return null; }
  put(k, v) {
    if (isHashedKey(k)) {
      const e = this._find(k);
      if (e) { const o = e[1]; e[1] = v; return o; }
      const h = k.hashCode() | 0; if (!this.b.has(h)) this.b.set(h, []); this.b.get(h).push([k, v]); this.nb++; return null;
    }
    const nk = normKey(k);
    const o = this.m.has(nk) ? this.m.get(nk) : null;
    this.m.set(nk, v);
    return o;
  }
  get(k) { if (isHashedKey(k)) { const e = this._find(k); return e ? e[1] : null; } const v = this.m.get(normKey(k)); return v === undefined ? null : v; }
  containsKey(k) { return isHashedKey(k) ? !!this._find(k) : this.m.has(normKey(k)); }
  remove(k) {
    if (isHashedKey(k)) {
      const h = k.hashCode() | 0, list = this.b.get(h); if (!list) return null;
      const i = list.findIndex(e => k.equals(e[0])); if (i < 0) return null;
      const o = list.splice(i, 1)[0][1]; if (!list.length) this.b.delete(h); this.nb--; return o;
    }
    const nk = normKey(k); if (!this.m.has(nk)) return null; const o = this.m.get(nk); this.m.delete(nk); return o;
  }
  size() { return this.m.size + this.nb; }
  isEmpty() { return this.size() === 0; }
  clear() { this.m.clear(); this.b.clear(); this.nb = 0; }
  *entries() { for (const [k, v] of this.m) yield [k === 'NaN' ? NaN : k, v]; for (const list of this.b.values()) for (const e of list) yield e; }
  keySet() { const ks = []; for (const [k] of this.entries()) ks.push(k); return new CollectionView(ks, k => this.containsKey(k)); }
  entrySet() { const es = []; for (const [k, v] of this.entries()) es.push({ getKey: () => k, getValue: () => v, setValue: (x) => { const o = this.get(k); this.put(k, x); return o; } }); return new CollectionView(es); }
  values() { const vs = []; for (const [, v] of this.entries()) vs.push(v); return new CollectionView(vs); }
  // java.util.Hashtable (an insertion-ordered enumeration: Java's follows the keys' hash codes)
  keys() { const ks = []; for (const [k] of this.entries()) ks.push(k); return enumer(ks); }
  elements() { const vs = []; for (const [, v] of this.entries()) vs.push(v); return enumer(vs); }
  contains(v) { for (const [, x] of this.entries()) if (eq(v, x)) return true; return false; }
}
class CollectionView {
  constructor(arr, has) { this.arr = arr; this.has = has; }
  iterator() { return iter(this.arr); }
  size() { return this.arr.length; }
  isEmpty() { return this.arr.length === 0; }
  toArray() { return this.arr.slice(); }
  contains(x) { return this.has ? this.has(x) : this.arr.some(y => eq(x, y)); }
}
export class HashSet {
  constructor(src) { this.h = new HashMap(); if (src) for (const x of toArr(src)) this.add(x); }
  add(x) { if (this.h.containsKey(x)) return false; this.h.put(x, true); return true; }
  contains(x) { return this.h.containsKey(x); }
  remove(x) { if (!this.h.containsKey(x)) return false; this.h.remove(x); return true; }
  size() { return this.h.size(); }
  isEmpty() { return this.h.size() === 0; }
  clear() { this.h.clear(); }
  addAll(c) { let ch = false; for (const x of toArr(c)) ch = this.add(x) || ch; return ch; }
  toArray() { const r = []; for (const [k] of this.h.entries()) r.push(k); return r; }
  iterator() { return iter(this.toArray()); }
}

// ------------------------------------------------------------------ java.util.Random (exact, 48-bit LCG in two 24-bit halves)
const TWO24 = 16777216, TWO48 = 281474976710656;
const MH = 0x5de, ML = 0xece66d; // 0x5DEECE66D = MH * 2^24 + ML
export class Random {
  constructor(seed) {
    if (seed === undefined) seed = BigInt(Math.floor(Math.random() * TWO48));
    this.setSeed(seed);
  }
  setSeed(seed) {
    const s = BigInt.asUintN(48, BigInt(seed) ^ 0x5DEECE66Dn);
    this.hi = Number(s >> 24n); this.lo = Number(s & 0xffffffn);
    this.haveG = false;
  }
  nextInt(bound) {
    if (bound === undefined) return this.next(32);
    if (bound <= 0) throw new IllegalArgumentException('bound must be positive');
    if ((bound & -bound) === bound) return this.next(31) >> (31 - (31 - Math.clz32(bound)));
    let bits, val;
    do { bits = this.next(31); val = bits % bound; } while (((bits - val + (bound - 1)) | 0) < 0);
    return val;
  }
  nextLong() { return BigInt.asIntN(64, (BigInt(this.next(32)) << 32n) + BigInt(this.next(32))); }
  nextBoolean() { return this.next(1) !== 0; }
  nextFloat() { return this.next(24) / TWO24; }
  nextDouble() { return (this.next(26) * 134217728 + this.next(27)) / 9007199254740992; }
  nextGaussian() {
    if (this.haveG) { this.haveG = false; return this.g; }
    let v1, v2, s;
    do { v1 = 2 * this.nextDouble() - 1; v2 = 2 * this.nextDouble() - 1; s = v1 * v1 + v2 * v2; } while (s >= 1 || s === 0);
    const mul = Math.sqrt(-2 * Math.log(s) / s);
    this.g = v2 * mul; this.haveG = true;
    return v1 * mul;
  }
}
Random.prototype.next = function (bits) {
  const plo = this.lo;
  const lo = plo * ML + 0xb;
  const carry = Math.floor(lo / TWO24);
  this.lo = lo - carry * TWO24;
  this.hi = (this.hi * ML + plo * MH + carry) % TWO24;
  const s = this.hi * TWO24 + this.lo;
  const r = Math.floor(s / Math.pow(2, 48 - bits));
  return bits === 32 ? r | 0 : r;
};

// Number.xxxValue() on a value of unknown boxed type (Integer, Long or Double)
export function numD(x) { return typeof x === 'bigint' ? Number(x) : x; }
export function numF(x) { return Math.fround(numD(x)); }
export function numI(x) { return typeof x === 'bigint' ? Number(BigInt.asIntN(32, x)) : d2i(x); }
export function numL(x) { return typeof x === 'bigint' ? x : d2l(x); }

// ------------------------------------------------------------------ java.util.Base64, java.util.zip.GZIPInputStream, java.io byte streams
export const base64Decoder = {
  decode(s) {
    const bin = typeof atob === 'function' ? atob(s.replace(/\s+/g, '')) : Buffer.from(s, 'base64').toString('binary');
    const r = new Int8Array(bin.length);
    for (let i = 0; i < bin.length; i++) r[i] = bin.charCodeAt(i);
    return r;
  },
};
export class ByteArrayInputStream {
  constructor(b) { this.b = b; this.p = 0; }
  read(buf, off = 0, len = buf ? buf.length - off : 1) {
    if (buf === undefined) return this.p < this.b.length ? this.b[this.p++] & 255 : -1;
    if (this.p >= this.b.length) return -1;
    const n = Math.min(len, this.b.length - this.p);
    for (let i = 0; i < n; i++) buf[off + i] = this.b[this.p + i];
    this.p += n;
    return n;
  }
  close() {}
}
export class GZIPInputStream extends ByteArrayInputStream {
  constructor(src) { super(gunzip(Uint8Array.from(src.b.subarray(src.p), x => x & 255))); src.p = src.b.length; }
}
export class ByteArrayOutputStream {
  constructor() { this.parts = []; this.n = 0; }
  write(buf, off = 0, len = buf.length) { this.parts.push(Int8Array.from(buf.subarray ? buf.subarray(off, off + len) : buf.slice(off, off + len))); this.n += len; }
  size() { return this.n; }
  toByteArray() { const r = new Int8Array(this.n); let p = 0; for (const a of this.parts) { r.set(a, p); p += a.length; } return r; }
  close() {}
}
// a small synchronous inflater (RFC 1951) behind a gzip header (RFC 1952)
function gunzip(d) {
  if (d[0] !== 0x1f || d[1] !== 0x8b || d[2] !== 8) throw new Exception('Not in GZIP format');
  const flg = d[3];
  let p = 10;
  if (flg & 4) p += 2 + (d[p] | (d[p + 1] << 8));
  if (flg & 8) { while (d[p]) p++; p++; }
  if (flg & 16) { while (d[p]) p++; p++; }
  if (flg & 2) p += 2;
  return inflate(d, p);
}
function inflate(src, pos) {
  let out = new Uint8Array(Math.max(1024, src.length * 6)), op = 0;
  let bitBuf = 0, bitCnt = 0, ip = pos;
  const need = n => { if (op + n > out.length) { const o = new Uint8Array(Math.max(out.length * 2, op + n)); o.set(out); out = o; } };
  const bits = n => { while (bitCnt < n) { bitBuf |= src[ip++] << bitCnt; bitCnt += 8; } const v = bitBuf & ((1 << n) - 1); bitBuf >>>= n; bitCnt -= n; return v; };
  const build = (lens) => {
    const count = new Uint16Array(16), offs = new Uint16Array(16);
    for (const l of lens) count[l]++;
    count[0] = 0;
    for (let i = 1; i < 16; i++) offs[i] = offs[i - 1] + count[i - 1];
    const sym = new Uint16Array(lens.length);
    lens.forEach((l, i) => { if (l) sym[offs[l]++] = i; });
    return { count, sym };
  };
  const decode = (h) => {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len < 16; len++) {
      code |= bits(1);
      const c = h.count[len];
      if (code - c < first) return h.sym[index + (code - first)];
      index += c; first += c; first <<= 1; code <<= 1;
    }
    throw new Exception('bad huffman code');
  };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  let fixedL = null, fixedD = null;
  for (;;) {
    const last = bits(1), type = bits(2);
    if (type === 0) {
      bitBuf = 0; bitCnt = 0;
      const len = src[ip] | (src[ip + 1] << 8); ip += 4;
      need(len); out.set(src.subarray(ip, ip + len), op); op += len; ip += len;
    } else {
      let hl, hd;
      if (type === 1) {
        if (!fixedL) { const l = new Uint8Array(288); l.fill(8, 0, 144); l.fill(9, 144, 256); l.fill(7, 256, 280); l.fill(8, 280, 288); fixedL = build(l); fixedD = build(new Uint8Array(30).fill(5)); }
        hl = fixedL; hd = fixedD;
      } else if (type === 2) {
        const nlen = bits(5) + 257, ndist = bits(5) + 1, ncode = bits(4) + 4;
        const ORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
        const cl = new Uint8Array(19);
        for (let i = 0; i < ncode; i++) cl[ORD[i]] = bits(3);
        const hc = build(cl);
        const lens = new Uint8Array(nlen + ndist);
        for (let i = 0; i < nlen + ndist;) {
          const s = decode(hc);
          if (s < 16) lens[i++] = s;
          else { let rep, v = 0; if (s === 16) { v = lens[i - 1]; rep = 3 + bits(2); } else if (s === 17) rep = 3 + bits(3); else rep = 11 + bits(7); while (rep--) lens[i++] = v; }
        }
        hl = build(lens.subarray(0, nlen)); hd = build(lens.subarray(nlen));
      } else throw new Exception('bad deflate block');
      for (;;) {
        const s = decode(hl);
        if (s < 256) { need(1); out[op++] = s; continue; }
        if (s === 256) break;
        const li = s - 257, len = LB[li] + bits(LE[li]);
        const di = decode(hd), dist = DB[di] + bits(DE[di]);
        need(len);
        for (let k = 0; k < len; k++) { out[op] = out[op - dist]; op++; }
      }
    }
    if (last) break;
  }
  return out.subarray(0, op);
}

// ------------------------------------------------------------------ enums
export function enumConst(o, name, ord) { o.$n = name; o.$o = ord; return o; }
export function enumValueOf(E, s) {
  if (s === null || s === undefined) throw new NullPointerException('Name is null');
  for (const v of E.$values) if (v.$n === s) return v;
  throw new IllegalArgumentException('No enum constant ' + E.name + '.' + s);
}

// ------------------------------------------------------------------ String.format (Locale.US)
// %[flags][width][.precision]conversion for d, x, X, s, S, b, B, f, e, E, g, G, %, n; the translator passes
// %s / %b arguments already as Java strings / booleans, %e / %f / %g ones as doubles
function fmtExp(a, prec, upper) {
  let [m, e] = a.toExponential(prec).split('e');
  const ev = +e;
  const s = m + 'e' + (ev < 0 ? '-' : '+') + String(Math.abs(ev)).padStart(2, '0');
  return upper ? s.toUpperCase() : s;
}
export function format(fmt, ...args) {
  let k = 0;
  return fmt.replace(/%([-#+ 0,(]*)(\d*)(?:\.(\d+))?([a-zA-Z%])/g, (all, flags, width, prec, conv) => {
    if (conv === '%') return '%';
    if (conv === 'n') return '\n';
    const v = args[k++];
    let s;
    const p = prec === undefined ? undefined : +prec;
    const signed = (neg, body) => (neg ? '-' : flags.includes('+') ? '+' : flags.includes(' ') ? ' ' : '') + body;
    switch (conv) {
      case 'd': { const n = BigInt(v); s = signed(n < 0n, String(n < 0n ? -n : n)); break; }
      case 'x': case 'X': {
        const n = typeof v === 'bigint' ? BigInt.asUintN(64, v) : BigInt(v >>> 0);
        s = n.toString(16); if (conv === 'X') s = s.toUpperCase(); break;
      }
      case 's': case 'S': s = String(v); if (p !== undefined) s = s.slice(0, p); if (conv === 'S') s = s.toUpperCase(); break;
      case 'b': case 'B': s = String(!!v); if (conv === 'B') s = s.toUpperCase(); break;
      case 'f': case 'e': case 'E': case 'g': case 'G': {
        const d = Number(v);
        if (d !== d) { s = 'NaN'; break; }
        if (!isFinite(d)) { s = signed(d < 0, 'Infinity'); break; }
        const a = Math.abs(d), neg = d < 0 || Object.is(d, -0);
        if (conv === 'f') s = signed(neg, a.toFixed(p === undefined ? 6 : p));
        else if (conv === 'e' || conv === 'E') s = signed(neg, fmtExp(a, p === undefined ? 6 : p, conv === 'E'));
        else {
          const P = p === undefined ? 6 : (p === 0 ? 1 : p);
          // Java: rounded to P significant digits, fixed notation if 1e-4 <= value < 10^P
          const r = a === 0 ? 0 : Number(a.toPrecision(P));
          if (a !== 0 && (r < 1e-4 || r >= Math.pow(10, P))) s = signed(neg, fmtExp(a, P - 1, conv === 'G'));
          else { const ex = r === 0 ? 0 : Math.floor(Math.log10(r)); let fx = a.toFixed(Math.max(0, P - 1 - ex)); if (Number(fx) >= Math.pow(10, ex + 1) && ex + 1 < P) fx = a.toFixed(Math.max(0, P - 2 - ex)); s = signed(neg, fx); }
        }
        break;
      }
      default: throw new IllegalArgumentException('Conversion = ' + conv);
    }
    if (width && s.length < +width) {
      if (flags.includes('-')) s = s.padEnd(+width);
      else if (flags.includes('0') && /[dxXfeEgG]/.test(conv)) { const sg = /^[-+ ]/.test(s) ? s[0] : ''; s = sg + s.slice(sg.length).padStart(+width - sg.length, '0'); }
      else s = s.padStart(+width);
    }
    return s;
  });
}

// ------------------------------------------------------------------ LinkedHashMap (insertion / access order, removeEldestEntry)
export class LinkedHashMap extends HashMap {
  constructor(accessOrder = false) { super(); this.accessOrder = !!accessOrder; }
  get(k) {
    const v = super.get(k);
    if (this.accessOrder && v !== null && !isHashedKey(k)) { const nk = normKey(k); this.m.delete(nk); this.m.set(nk, v); }
    return v;
  }
  put(k, v) {
    const had = this.containsKey(k);
    const o = super.put(k, v);
    if (this.accessOrder && had && !isHashedKey(k)) { const nk = normKey(k); this.m.delete(nk); this.m.set(nk, v); }
    if (!had && typeof this.removeEldestEntry === 'function') {
      const first = this.entries().next().value;
      if (first && this.removeEldestEntry({ getKey: () => first[0], getValue: () => first[1] })) this.remove(first[0]);
    }
    return o;
  }
}

// ------------------------------------------------------------------ inner (non-static) classes: the enclosing instance
export function withOuter(o, outer) { o.$outer = outer; return o; }

// org.jwildfire.base.Tools.limitValue (int and double overloads)
export function ilimit(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dlimit(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

// org.jwildfire.create.tina.palette.RGBColor / RGBPalette, over a Campfire layer's palette ([r, g, b] 0..255 per entry)
export class RGBColor {
  constructor(r = 0, g = 0, b = 0) { this.r = r; this.g = g; this.b = b; }
  getRed() { return this.r; } getGreen() { return this.g; } getBlue() { return this.b; }
  setRed(v) { this.r = v; } setGreen(v) { this.g = v; } setBlue(v) { this.b = v; }
}
export function rgbPalette(layer) {
  const pal = (layer && layer.getPalette && layer.getPalette()) || [];
  return {
    getSize: () => 256,
    getColor: (i) => { const c = pal[i] || [0, 0, 0]; return new RGBColor(Math.round(c[0]) | 0, Math.round(c[1]) | 0, Math.round(c[2]) | 0); },
  };
}
// pContext.getFlameRenderer(): what the variations read from it (getFlame().getWhiteLevel())
const DFLT_RENDERER = { getFlame: () => ({ getWhiteLevel: () => 200, setAntialiasAmount: () => { } }) };
export function flameRenderer(ctx) { return ctx && typeof ctx.getFlameRenderer === 'function' ? ctx.getFlameRenderer() : DFLT_RENDERER; }
// RGBPalette.createRenderPalette(whiteLevel): 256 RenderColors (Cls: the translated RenderColor) of the palette
export function renderPalette(pal, Cls, whiteLevel) {
  const out = new Array(256);
  // RenderColor.setColor: JWildfire scales by its default white level (200), whatever whiteLevel says
  for (let i = 0; i < 256; i++) { const c = pal.getColor(i), r = new Cls(); r.red = c.getRed() * 200 / 256; r.green = c.getGreen() * 200 / 256; r.blue = c.getBlue() * 200 / 256; out[i] = r; }
  return out;
}

// org.jwildfire.base.Tools.FTOI: round half away from zero, then Java's (int) cast
export function ftoi(v) { return v > 0 ? d2i(v + 0.5) : v < 0 ? d2i(0.0 - (Math.abs(v) + 0.5)) : 0; }

// java.math.BigInteger, over BigInt (the methods the JWildfire variations use)
export class BigInteger {
  constructor(v) { this.v = BigInt(v); }
  gcd(o) { let a = this.v < 0n ? -this.v : this.v, b = o.v < 0n ? -o.v : o.v; while (b) { const t = a % b; a = b; b = t; } return new BigInteger(a); }
  add(o) { return new BigInteger(this.v + o.v); } subtract(o) { return new BigInteger(this.v - o.v); } multiply(o) { return new BigInteger(this.v * o.v); }
  divide(o) { return new BigInteger(this.v / o.v); } remainder(o) { return new BigInteger(this.v % o.v); }
  mod(o) { const r = this.v % o.v; return new BigInteger(r < 0n ? r + o.v : r); }
  abs() { return new BigInteger(this.v < 0n ? -this.v : this.v); } negate() { return new BigInteger(-this.v); } pow(n) { return new BigInteger(this.v ** BigInt(n)); }
  intValue() { return Number(BigInt.asIntN(32, this.v)); } longValue() { return BigInt.asIntN(64, this.v); } doubleValue() { return Number(this.v); }
  compareTo(o) { return this.v < o.v ? -1 : this.v > o.v ? 1 : 0; } equals(o) { return o instanceof BigInteger && o.v === this.v; }
  signum() { return this.v < 0n ? -1 : this.v > 0n ? 1 : 0; } toString() { return this.v.toString(); }
}
// java.awt.Color (components 0..255)
export class AwtColor {
  constructor(...a) {
    // java.awt.Color(float r, g, b): (int) (r * 255 + 0.5), the product in float
    if (a[0] === AwtColor.F) { a = a.slice(1).map(x => Math.trunc(Math.fround(Math.fround(x) * 255) + 0.5)); }
    if (a.length === 1) { const v = a[0]; this.r = (v >> 16) & 255; this.g = (v >> 8) & 255; this.b = v & 255; this.a = 255; }
    else { this.r = a[0]; this.g = a[1]; this.b = a[2]; this.a = a.length > 3 ? a[3] : 255; }
    if ([this.r, this.g, this.b, this.a].some(c => !(c >= 0 && c <= 255))) throw new IllegalArgumentException('Color parameter outside of expected range');
  }
  getRed() { return this.r; } getGreen() { return this.g; } getBlue() { return this.b; } getAlpha() { return this.a; }
  getRGB() { return ((this.a & 255) << 24) | ((this.r & 255) << 16) | ((this.g & 255) << 8) | (this.b & 255); }
  equals(o) { return o instanceof AwtColor && o.getRGB() === this.getRGB(); }
}
AwtColor.F = Symbol('float components');

// FlameTransformationContext.getRandGen(): JWildfire's AbstractRandomGenerator (as tools/j2js.mjs names its
// methods) over the context's random(), which draws from the same generator
export function ctxRandGen(ctx) {
  if (!ctx.__randGen) ctx.__randGen = {
    random$: () => ctx.random(),
    random$int: (n) => { const r = d2i(ctx.random() * n); return r < n ? r : (n - 1) | 0; },
    random: (n) => n === undefined ? ctx.random() : ctx.__randGen.random$int(n),
    randomize() { }, cleanup() { },
  };
  return ctx.__randGen;
}

// java.awt.Color.HSBtoRGB (float arithmetic, as in the JDK)
export function HSBtoRGB(hue, saturation, brightness) {
  const f32 = Math.fround;
  hue = f32(hue); saturation = f32(saturation); brightness = f32(brightness);
  const c = (x) => d2i(f32(f32(x * 255.0) + 0.5));
  let r = 0, g = 0, b = 0;
  if (saturation === 0) { r = g = b = c(brightness); }
  else {
    const h = f32(f32(hue - f32(Math.floor(hue))) * 6.0);
    const f = f32(h - f32(Math.floor(h)));
    const p = f32(brightness * f32(1.0 - saturation));
    const q = f32(brightness * f32(1.0 - f32(saturation * f)));
    const t = f32(brightness * f32(1.0 - f32(saturation * f32(1.0 - f))));
    switch (d2i(h)) {
      case 0: r = c(brightness); g = c(t); b = c(p); break;
      case 1: r = c(q); g = c(brightness); b = c(p); break;
      case 2: r = c(p); g = c(brightness); b = c(t); break;
      case 3: r = c(p); g = c(q); b = c(brightness); break;
      case 4: r = c(t); g = c(p); b = c(brightness); break;
      case 5: r = c(brightness); g = c(p); b = c(q); break;
    }
  }
  return 0xff000000 | (r << 16) | (g << 8) | b;
}

// java.awt.Color.RGBtoHSB (float arithmetic, as in the JDK)
export function RGBtoHSB(r, g, b, hsbvals) {
  const f32 = Math.fround;
  if (hsbvals == null) hsbvals = new Float32Array(3);
  let cmax = r > g ? r : g; if (b > cmax) cmax = b;
  let cmin = r < g ? r : g; if (b < cmin) cmin = b;
  const brightness = f32(cmax / 255.0);
  const saturation = cmax !== 0 ? f32((cmax - cmin) / cmax) : 0;
  let hue;
  if (saturation === 0) hue = 0;
  else {
    const redc = f32((cmax - r) / (cmax - cmin)), greenc = f32((cmax - g) / (cmax - cmin)), bluec = f32((cmax - b) / (cmax - cmin));
    if (r === cmax) hue = f32(bluec - greenc);
    else if (g === cmax) hue = f32(f32(2.0 + redc) - bluec);
    else hue = f32(f32(4.0 + greenc) - redc);
    hue = f32(hue / 6.0);
    if (hue < 0) hue = f32(hue + 1.0);
  }
  hsbvals[0] = hue; hsbvals[1] = saturation; hsbvals[2] = brightness;
  return hsbvals;
}

// Math.copySign / Math.ulp (doubles)
export function copySign(m, sgn) { const neg = sgn < 0 || (sgn === 0 && 1 / sgn < 0) || (sgn !== sgn && false); const a = Math.abs(m); return neg ? -a : a; }
export function ulp(d) {
  if (d !== d) return NaN; d = Math.abs(d); if (d === Infinity) return Infinity;
  if (d === Number.MAX_VALUE) return 1.9958403095347198e292;
  const b = doubleToRawLongBits(d); return longBitsToDouble(b + 1n) - d;
}

// cern.jet.math.Bessel.j1 (Colt 1.2.0; checked bit for bit against the jar)
export function besselJ1(x) {
  let ax, y, ans1, ans2;
  if ((ax = Math.abs(x)) < 8.0) {
    y = x * x;
    ans1 = x * (72362614232.0 + y * (-7895059235.0 + y * (242396853.1 + y * (-2972611.439 + y * (15704.48260 + y * (-30.16036606))))));
    ans2 = 144725228442.0 + y * (2300535178.0 + y * (18583304.74 + y * (99447.43394 + y * (376.9991397 + y * 1.0))));
    return ans1 / ans2;
  }
  const z = 8.0 / ax, xx = ax - 2.356194491;
  y = z * z;
  ans1 = 1.0 + y * (0.183105e-2 + y * (-0.3516396496e-4 + y * (0.2457520174e-5 + y * (-0.240337019e-6))));
  ans2 = 0.04687499995 + y * (-0.2002690873e-3 + y * (0.8449199096e-5 + y * (-0.88228987e-6 + y * 0.105787412e-6)));
  let ans = Math.sqrt(0.636619772 / ax) * (Math.cos(xx) * ans1 - z * Math.sin(xx) * ans2);
  if (x < 0.0) ans = -ans;
  return ans;
}
