// sphtiling3v2: written for Campfire from SphTiling3V2Func.java. The variation runs its own little IFS
// on a point it keeps between iterations; here each walker keeps that point (__st0, __st1)
// state: 0 0
float M_SQRT3_2 = 0.86602540378443864676;
float w = RANDFLOAT();
float ux = 0.0, uy = 0.0;
float xx = __st0, xy = __st1;
if (w < __sphtiling3v2_a) {
  float n = floorf(3.0 * RANDFLOAT());
  float r = __sphtiling3v2_b / M_SQRT3_2;
  float x0 = r * cosf(n * 2.0 * M_PI / 3.0);
  float y0 = r * sinf(n * 2.0 * M_PI / 3.0);
  xx -= x0; xy -= y0;
  float rr = __sphtiling3v2_c / (xx * xx + xy * xy + 1.0e-100);
  ux = xx * rr + x0;
  uy = xy * rr + y0;
} else {
  float rr = __sphtiling3v2_e / (xx * xx + xy * xy + 1.0e-100);
  ux = xx * rr; uy = xy * rr;
  float t = 0.0411259 * (ux * __sphtiling3v2_f - uy * M_SQRT3_2);
  uy = 0.0411259 * (ux * M_SQRT3_2 + uy * __sphtiling3v2_d);
  ux = t;
}
if ((int) __sphtiling3v2_dc == 1) __pal = __x < 0.0 ? __sphtiling3v2_dc2 : __sphtiling3v2_dc1;
__st0 = ux; __st1 = uy;
__px += __sphtiling3v2 * ux;
__py += __sphtiling3v2 * uy;
