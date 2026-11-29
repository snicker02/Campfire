// hypertile3D2b (Zueuk, Brad Stefanov): written for Campfire from Hypertile3D2bFunc.java. The rotation is
// pa * k for a random integer k < 2^31, with pa = b * pi / p, i.e. frac(k * t) turns with t = b / (2p).
// When t = m / n in lowest terms, those angles are exactly the multiples of 1 / n, each equally likely;
// n comes from t's continued fraction (b is a decimal like 2 or 1.25, so n is small). If t has no
// fraction with n < 10^6 the angles are spread evenly over the whole turn.
int p = (int) __hypertile3D2b_p, q = (int) __hypertile3D2b_q;
if (p < 3) p = 3;
if (q < 3) q = 3;
float pa = __hypertile3D2b_b * M_PI / (float) p, qa = __hypertile3D2b_c * M_PI / (float) q;
float r = -(cosf(pa) - __hypertile3D2b_d) / (cosf(pa) + cosf(qa));
if (r > 0.0) r = __hypertile3D2b_e / sqrtf(__hypertile3D2b_f + r); else r = 1.0;
float cx = r, c2 = sqrf(cx), c2x = __hypertile3D2b_g * cx;
float s2x = __hypertile3D2b_i + sqrf(cx), s2y = __hypertile3D2b_j - sqrf(cx), s2z = __hypertile3D2b_k - sqrf(cx);
float r2 = sqrf(__x) + sqrf(__y) + sqrf(__z);
float x = __x * s2x - cx * (-r2 - 1.0);
float y = __y * s2y;
float vr = __hypertile3D2b / (c2 * r2 + c2x * __x + __hypertile3D2b_h);
float n = denom(__hypertile3D2b_b / (2.0 * (float) p));
float a = n > 0.0 ? 2.0 * M_PI * floorf(RANDFLOAT() * n) / n : 2.0 * M_PI * RANDFLOAT();
float sina = sinf(a), cosa = cosf(a);
__px += vr * (x * cosa + y * sina);
__py += vr * (y * cosa - x * sina);
__pz += vr * (__z * s2z);
// helpers
// denominator n of t = m / n in lowest terms (to 32-bit float precision), or 0 when no n < 10^6 fits
__device__ float denom(float t) {
  t = fabsf(t);
  float x = t - floorf(t);
  if (x < 1.0e-6 * fmaxf(t, 1.0) || x > 1.0 - 1.0e-6 * fmaxf(t, 1.0)) return 1.0;
  float h0 = 1.0, k0 = 0.0, h1 = floorf(t), k1 = 1.0;
  for (int i = 0; i < 30; i++) {
    float y = 1.0 / x;
    float ai = floorf(y);
    float h2 = ai * h1 + h0, k2 = ai * k1 + k0;
    h0 = h1; k0 = k1; h1 = h2; k1 = k2;
    if (k1 > 1.0e6) return 0.0;
    if (fabsf(h1 / k1 - t) <= 2.0e-7 * fmaxf(t, 1.0)) return k1;
    x = y - ai;
    if (x < 1.0e-6) return k1;
  }
  return 0.0;
}
