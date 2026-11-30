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
