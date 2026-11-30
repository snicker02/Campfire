// pre_blur (PreBlurFunc.java): written from the Java, which JWildfire's GPU code doesn't follow. The Java keeps six
// random numbers from init() and replaces one per call at index gauss_N, stepping gauss_N = (gauss_N + 1) & 5, which
// only ever visits 0 and 1: the blur radius is two refreshed random numbers plus four fixed ones from init(). Per
// walker: __st0 / __st1 = gauss_rnd[0] / [1], __st2 = the sum of the fixed four + 4 * gauss_N (-1: not drawn yet).
// state: 0 0 -1
if (__st2 < 0.0) {
  __st0 = RANDFLOAT();
  __st1 = RANDFLOAT();
  float s = RANDFLOAT();
  s += RANDFLOAT();
  s += RANDFLOAT();
  s += RANDFLOAT();
  __st2 = s;
}
float r = RANDFLOAT() * 2.0 * PI;
float sina = sinf(r);
float cosa = cosf(r);
int n = 0;
if (__st2 >= 4.0) n = 1;
float S = __st2 - 4.0 * (float)n;
r = __pre_blur * (__st0 + __st1 + S - 3.0);
float nr = RANDFLOAT();
if (n == 0) __st0 = nr;
else __st1 = nr;
__st2 = S + (n == 0 ? 4.0 : 0.0);
__x += r * cosa;
__y += r * sina;
