// prelude.js — GLSL helpers with C/Java semantics used by the translated JWildfire GPU variation code.
import { COMPLEX_GLSL } from './complexlib.js';
export const GLSL_PRELUDE = `
const float PI = 3.141592653589793;
const float M_PI = 3.141592653589793;
const float M_PI_F = 3.141592653589793;
const float M_PI_2_F = 1.5707963267949;
const float M_PI_4_F = 0.78539816339745;
const float M_1_PI_F = 0.31830988618379;
const float M_2_PI_F = 0.63661977236758;
const float M_E = 2.718281828459045;
const float M_SQRT2 = 1.4142135623730951;
const float EPSILON = 0.000000001;
const float epsilon = 1.0e-20;
float c_sqr(float x) { return x * x; }
float c_sqrt_safe(float x) { return x <= 0.0 ? 0.0 : sqrt(x); }
float c_frac(float x) { return x - trunc(x); }
float c_fmod(float x, float y) { return x - y * trunc(x / y); }
float c_round(float x) { return x < 0.0 ? -floor(-x + 0.5) : floor(x + 0.5); }
int c_lround(float x) { return int(c_round(x)); }
int j_round(float x) { return int(floor(x + 0.5)); }
// Java's int / and % (toward zero; GLSL ES leaves negative operands undefined)
int j_idiv(int a, int b) { int q = abs(a) / abs(b); return (a < 0) != (b < 0) ? -q : q; }
int j_imod(int a, int b) { return a - j_idiv(a, b) * b; }
// js.glsl.G.smoothstep: the formula, also for reversed edges (GLSL's smoothstep is undefined there)
float c_gsmooth(float e0, float e1, float x) { float t = clamp((x - e0) / (e1 - e0), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
vec2 c_gsmooth(float e0, float e1, vec2 x) { return vec2(c_gsmooth(e0, e1, x.x), c_gsmooth(e0, e1, x.y)); }
vec3 c_gsmooth(float e0, float e1, vec3 x) { return vec3(c_gsmooth(e0, e1, x.x), c_gsmooth(e0, e1, x.y), c_gsmooth(e0, e1, x.z)); }
vec4 c_gsmooth(float e0, float e1, vec4 x) { return vec4(c_gsmooth(e0, e1, x.x), c_gsmooth(e0, e1, x.y), c_gsmooth(e0, e1, x.z), c_gsmooth(e0, e1, x.w)); }
vec2 c_gsmooth(vec2 e0, vec2 e1, vec2 x) { return vec2(c_gsmooth(e0.x, e1.x, x.x), c_gsmooth(e0.y, e1.y, x.y)); }
vec3 c_gsmooth(vec3 e0, vec3 e1, vec3 x) { return vec3(c_gsmooth(e0.x, e1.x, x.x), c_gsmooth(e0.y, e1.y, x.y), c_gsmooth(e0.z, e1.z, x.z)); }
// js.glsl mat2 carried as a vec4 of its columns (a00, a10, a01, a11): m * v and v * m
vec2 c_m2v(vec4 m, vec2 v) { return vec2(m.x * v.x + m.z * v.y, m.y * v.x + m.w * v.y); }
vec2 c_vm2(vec2 v, vec4 m) { return vec2(v.x * m.x + v.y * m.y, v.x * m.z + v.y * m.w); }
int c_lrint(float x) { return int(roundEven(x)); }
float c_log10(float x) { return log(x) * 0.4342944819032518; }
float c_log1p(float x) { return log(1.0 + x); }
float c_expm1(float x) { return exp(x) - 1.0; }
// Colt's Bessel J1 (cern.jet.math.Bessel.j1, the rational approximation j2jsrt.js ports; waves2b)
float c_j1(float x) {
  float ax = abs(x);
  if (ax < 8.0) {
    float y = x * x;
    float a1 = x * (72362614232.0 + y * (-7895059235.0 + y * (242396853.1 + y * (-2972611.439 + y * (15704.48260 + y * (-30.16036606))))));
    float a2 = 144725228442.0 + y * (2300535178.0 + y * (18583304.74 + y * (99447.43394 + y * (376.9991397 + y * 1.0))));
    return a1 / a2;
  }
  float z = 8.0 / ax, xx = ax - 2.356194491, y = z * z;
  float a1 = 1.0 + y * (0.183105e-2 + y * (-0.3516396496e-4 + y * (0.2457520174e-5 + y * (-0.240337019e-6))));
  float a2 = 0.04687499995 + y * (-0.2002690873e-3 + y * (0.8449199096e-5 + y * (-0.88228987e-6 + y * 0.105787412e-6)));
  float r = sqrt(0.636619772 / ax) * (cos(xx) * a1 - z * sin(xx) * a2);
  return x < 0.0 ? -r : r;
}
float c_cbrt(float x) { return x < 0.0 ? -pow(-x, 1.0 / 3.0) : pow(x, 1.0 / 3.0); }
float c_hypot(float x, float y) { return sqrt(x * x + y * y); }
float c_copysign(float m, float s) { return s < 0.0 ? -abs(m) : abs(m); }
bool c_isfinite(float x) { return !isnan(x) && !isinf(x); }
// space_group's cell hash: int h = a * 73856093 ^ b * 19349663 ^ c * 83492791; h ^= h >>> 13; h *= 0x5bd1e995; h ^= h >>> 15
float c_jhash3(int a, int b, int c) {
  uint h = (uint(a) * 73856093u) ^ (uint(b) * 19349663u) ^ (uint(c) * 83492791u);
  h ^= h >> 13u; h *= 0x5bd1e995u; h ^= h >> 15u;
  return float(h & 0x7fffffffu) / 2147483648.0;
}
float c_erf(float z) {
  float t = 1.0 / (1.0 + 0.5 * abs(z));
  float a = 1.0 - t * exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return z >= 0.0 ? a : -a;
}
// C/JavaScript pow: negative base with integer exponent is defined
float c_pow(float x, float y) {
  if (x >= 0.0) return (x == 0.0 && y == 0.0) ? 1.0 : pow(x, y);
  if (y == trunc(y)) { float r = pow(-x, y); return (mod(y, 2.0) == 1.0) ? -r : r; }
  return intBitsToFloat(0x7fc00000);
}
vec2 c_pow(vec2 x, vec2 y) { return vec2(c_pow(x.x, y.x), c_pow(x.y, y.y)); }
vec3 c_pow(vec3 x, vec3 y) { return vec3(c_pow(x.x, y.x), c_pow(x.y, y.y), c_pow(x.z, y.z)); }
// double-float arithmetic (a value as two floats, hi + lo, about 48 bits): for the hashes many variations build from
// fract(sin(a * x + b * y + c) * 43758.5453), which need sin of a large argument far more exactly than a float gives
// (in float the hash is a different random number at almost every point; in double-float it matches Java's to ~5e-6).
// Plain IEEE float operations, no fused multiply-add assumed (Dekker's split). Shader compilers simplify the error
// terms away algebraically ((a - (s - v)) + (b - v) -> 0), so every step goes through c_dfo, which XORs the bits with
// uDfZ: a uniform nobody sets (always 0), which the compiler can't see through. Were a driver to break this anyway,
// the hash would be about as inexact as plain float, no worse. c_dfk(literal) (the translator) gives a constant's
// two parts; tools/gpu_manual snippets use these through c_df / c_dfadd / c_dfmul / c_dfsin / c_dffract / c_dftfrac.
uniform uint uDfZ;
float c_dfo(float x) { return uintBitsToFloat(floatBitsToUint(x) ^ uDfZ); }
vec2 c_df(float a) { return vec2(a, 0.0); }
vec2 c_dfquick(float a, float b) { float s = c_dfo(a + b); return vec2(s, c_dfo(b - c_dfo(s - a))); }
vec2 c_dftwosum(float a, float b) { float s = c_dfo(a + b); float v = c_dfo(s - a); return vec2(s, c_dfo(c_dfo(a - c_dfo(s - v)) + c_dfo(b - v))); }
vec2 c_dfsplit(float a) { float t = c_dfo(4097.0 * a); float hi = c_dfo(t - c_dfo(t - a)); return vec2(hi, c_dfo(a - hi)); }
vec2 c_dftwoprod(float a, float b) {
  float p = c_dfo(a * b); vec2 A = c_dfsplit(a), B = c_dfsplit(b);
  return vec2(p, c_dfo(c_dfo(c_dfo(c_dfo(c_dfo(A.x * B.x) - p) + c_dfo(A.x * B.y)) + c_dfo(A.y * B.x)) + c_dfo(A.y * B.y)));
}
vec2 c_dfadd(vec2 a, vec2 b) {
  vec2 s = c_dftwosum(a.x, b.x), t = c_dftwosum(a.y, b.y);
  s.y = c_dfo(s.y + t.x); s = c_dfquick(s.x, s.y); s.y = c_dfo(s.y + t.y); return c_dfquick(s.x, s.y);
}
vec2 c_dfsub(vec2 a, vec2 b) { return c_dfadd(a, -b); }
vec2 c_dfmul(vec2 a, vec2 b) { vec2 p = c_dftwoprod(a.x, b.x); p.y = c_dfo(p.y + c_dfo(c_dfo(a.x * b.y) + c_dfo(a.y * b.x))); return c_dfquick(p.x, p.y); }
float c_dfval(vec2 a) { return a.x + a.y; }
// sin: quadrant q = round(a / (pi/2)), r = a - q * pi/2 (pi/2 in three floats), then Taylor series to r^17
vec2 c_dfsin(vec2 a) {
  float q = floor(a.x / 1.5707963705062866 + 0.5);
  vec2 r = c_dfsub(a, c_dfmul(vec2(q, 0.0), vec2(1.5707963705062866, -4.371138828673793e-8)));
  r = c_dfadd(r, c_dftwoprod(-q, -1.7763568394002505e-15));
  vec2 r2 = c_dfmul(r, r);
  vec2 s = vec2(2.8114573589663704e-15, -1.0462084739763658e-22);
  s = c_dfadd(c_dfmul(s, r2), -vec2(7.647163609812713e-13, 1.2200710471178288e-20));
  s = c_dfadd(c_dfmul(s, r2), vec2(1.6059044372074283e-10, -5.352526511562726e-18));
  s = c_dfadd(c_dfmul(s, r2), -vec2(2.5052107943679403e-8, 4.4176230446483665e-16));
  s = c_dfadd(c_dfmul(s, r2), vec2(0.0000027557318844628753, 3.793571224297229e-14));
  s = c_dfadd(c_dfmul(s, r2), -vec2(0.00019841270113829523, -2.725596874933456e-12));
  s = c_dfadd(c_dfmul(s, r2), vec2(0.008333333767950535, -4.34617203337595e-10));
  s = c_dfadd(c_dfmul(s, r2), -vec2(0.1666666716337204, -4.967053879312289e-9));
  s = c_dfadd(c_dfmul(s, r2), vec2(1.0, 0.0));
  s = c_dfmul(s, r);
  vec2 c = vec2(4.7794772561329454e-14, 7.62544404448643e-22);
  c = c_dfadd(c_dfmul(c, r2), -vec2(1.147074536050896e-11, 2.372207689231238e-19));
  c = c_dfadd(c_dfmul(c, r2), vec2(2.0876755879584152e-9, 1.1082839809204342e-16));
  c = c_dfadd(c_dfmul(c, r2), -vec2(2.755731998149713e-7, -7.575112209051195e-15));
  c = c_dfadd(c_dfmul(c, r2), vec2(0.000024801587642286904, -3.40699609366682e-13));
  c = c_dfadd(c_dfmul(c, r2), -vec2(0.0013888889225199819, -3.3631094437103215e-11));
  c = c_dfadd(c_dfmul(c, r2), vec2(0.0416666679084301, -1.2417634698280722e-9));
  c = c_dfadd(c_dfmul(c, r2), -vec2(0.5, 0.0));
  c = c_dfadd(c_dfmul(c, r2), vec2(1.0, 0.0));
  float m = q - 4.0 * floor(q / 4.0);
  return m == 0.0 ? s : m == 1.0 ? c : m == 2.0 ? -s : -c;
}
// fractional part as v - floor(v), and as Java's v - (int) v (the sign of v)
float c_dffract(vec2 v) { float fl = floor(v.x); float r = c_dfo(c_dfo(v.x - fl) + v.y); if (r < 0.0) r += 1.0; else if (r >= 1.0) r -= 1.0; return r; }
float c_dftfrac(vec2 v) {
  float t = trunc(v.x); float r = c_dfo(c_dfo(v.x - t) + v.y);
  if (v.x > 0.0 && r < 0.0) r += 1.0; else if (v.x < 0.0 && r > 0.0) r -= 1.0;
  else if (r >= 1.0) r -= 1.0; else if (r <= -1.0) r += 1.0;
  return r;
}
// js.glsl.G.atan2, which JWildfire's GLSL-style variations (cut_*, dc_*, glsl_*, ...) use on the CPU: not atan2 but
// a piecewise approximation (pi/4 - pi/4 r), off by up to ~0.07; their JWildfire GPU code calls the real atan2
float c_gatan2(float y, float x) {
  float c1 = 0.7853981633974483, c2 = 2.356194490192345, ay = abs(y), a;
  if (x >= 0.0) { float r = (x - ay) / (x + ay); a = c1 - c1 * r; }
  else { float r = (x + ay) / (ay - x); a = c2 - c1 * r; }
  return y < 0.0 ? -a : a;
}
// the dc_ variations (JWildfire's DC_BaseFunc): a 0..1 colour channel as its 0..255 integer (dbl2int; NaN -> 0 like
// Java's (int) cast), the integer grey value, and the squared distance between two colours compared as those integers
// (findKey); with the gradient read as integers / 256 (c_palrgb) this picks the same palette entry as the CPU
int c_dc8(float v) { return isnan(v) ? 0 : int(clamp(floor(v * 256.0), 0.0, 255.0)); }
ivec3 c_dbl2int(vec3 c) { return ivec3(c_dc8(c.x), c_dc8(c.y), c_dc8(c.z)); }
float c_greyscale(float r, float g, float b) { return float(int(r * 0.299) + int(g * 0.587) + int(b * 0.114)) / 255.0; }
int c_distance_color(float r, float g, float b, float pr, float pg, float pb) {
  int dr = c_dc8(r) - c_dc8(pr), dg = c_dc8(g) - c_dc8(pg), db = c_dc8(b) - c_dc8(pb);
  return dr * dr + dg * dg + db * db;
}
${COMPLEX_GLSL}
`;
