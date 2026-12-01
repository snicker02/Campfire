// dc_gnarly (DCGnarlyFunc.java, Brad Stefanov and Rick Sidwell): a gnarl map with a blur and a direct colour.
// Written from the Java. Its blur radius sums a 6-number buffer of random numbers that init() fills; transform
// replaces one entry per call at index (n + 1) & 5, which only ever reaches entries 0 and 1, so entries 2..5 keep
// their init() values for the whole render. So: two fresh random numbers per call plus a sum of four fixed per
// CPU thread. Here each walker draws its own four on its first call and keeps their sum (__st0).
// state: -1
// stateReset: -1
// loose: the fixed sum is per CPU thread there, per walker here
// set: {"mode":3,"blur":0.0,"distort":0.4,"dc":1,"fmag":0.6,"scale_z":0.3}
// set: {"mode":5,"blur":-0.2,"scale_z":0.5,"offset_z":0.1,"reset_z":1}
// set: {"mode":7,"blur":2.0,"freqx1":2.0,"freqy2":4.0,"dc":0}
float x0 = __x, y0 = __y;
float blur = __dc_gnarly_blur;
if (blur > 0.0) {
  if (__st0 < 0.0) __st0 = RANDFLOAT() + RANDFLOAT() + RANDFLOAT() + RANDFLOAT();
  float r = RANDFLOAT() * 2.0 * M_PI;
  float sina = sinf(r), cosa = cosf(r);
  r = blur * (RANDFLOAT() + RANDFLOAT() + __st0 - 3.0);
  x0 += r * cosa;
  y0 += r * sina;
} else if (blur < 0.0) {
  x0 += RANDFLOAT() * blur * 2.0 - blur;
  y0 += RANDFLOAT() * blur * 2.0 - blur;
}
float fx1 = __dc_gnarly_freqx1, fy1 = __dc_gnarly_freqy1, fx2 = __dc_gnarly_freqx2, fy2 = __dc_gnarly_freqy2, fx3 = __dc_gnarly_freqx3, fy3 = __dc_gnarly_freqy3;
float sx = __dc_gnarly_scalex, sy = __dc_gnarly_scaley;
float x1, y1;
int mode = (int)__dc_gnarly_mode;
if (mode == 1) { x1 = cosf(fx1 * y0 + sinf(fx2 * (y0 + sinf(fx3 * y0)))) * sx; y1 = cosf(fy1 * x0 + sinf(fy2 * (x0 + sinf(fy3 * x0)))) * sy; }
else if (mode == 2) { x1 = sinf(fx1 * y0 + sinf(fx2 * (y0 + cosf(fx3 * y0)))) * sx; y1 = sinf(fy1 * x0 + sinf(fy2 * (x0 + cosf(fy3 * x0)))) * sy; }
else if (mode == 3) { x1 = cosf(fx1 * y0 + sinf(fx2 * (x0 + sinf(fx3 * y0)))) * sx; y1 = cosf(fy1 * x0 + sinf(fy2 * (y0 + sinf(fy3 * x0)))) * sy; }
else if (mode == 4) { x1 = sinf(fx1 * y0 + sinf(sqrtf(fabsf(fx2 * (y0 + cosf(fx3 * y0)))))) * sx; y1 = sinf(fy1 * x0 + sinf(sqrtf(fabsf(fy2 * (x0 + cosf(fy3 * x0)))))) * sy; }
else if (mode == 5) { float a = fx2 * (y0 + sinf(fx3 * y0)), b = fy2 * (x0 + sinf(fy3 * x0)); x1 = cosf(fx1 * y0 + logf(a + sqrtf(a * a + 1.0))) * sx; y1 = cosf(fy1 * x0 + logf(b + sqrtf(b * b + 1.0))) * sy; }
else if (mode == 6) { x1 = cosf(fx1 * y0 + tanf(fx2 * (y0 + sinf(fx3 * y0)))) * sx; y1 = cosf(fy1 * x0 + tanf(fy2 * (x0 + sinf(fy3 * x0)))) * sy; }
else if (mode == 7) { float a = fx2 * (y0 + cosf(fx3 * y0)), b = fy2 * (x0 + cosf(fy3 * x0)); x1 = sinf(fx1 * y0 + sinf(a * a)) * sx; y1 = sinf(fy1 * x0 + sinf(b * b)) * sy; }
else if (mode == 8) { float a = fx2 * (x0 + cosf(fx3 * y0)), b = fy2 * (y0 + cosf(fy3 * x0)); x1 = sinf(fx1 * y0 + sinf(a * a)) * sx; y1 = sinf(fy1 * x0 + sinf(b * b)) * sy; }
else { x1 = sinf(fx1 * y0) * sx; y1 = sinf(fy1 * x0) * sy; }
float s1 = logf(sqrtf(x1 * x1 + y1 * y1)) * __dc_gnarly_distort;
__px += __dc_gnarly * (x0 + x1) / 2.0;
__py += __dc_gnarly * (y0 + y1) / 2.0;
if ((int)__dc_gnarly_dc != 0) __pal = fmodf(fabsf(cosf(x0 + x1 * __dc_gnarly_color1 + s1) + sinf(y0 + y1 * __dc_gnarly_color2 + s1)), __dc_gnarly_fmag);
float dz = __pal * __dc_gnarly_scale_z + __dc_gnarly_offset_z;
if ((int)__dc_gnarly_reset_z > 0) __pz = dz; else __pz += dz;
