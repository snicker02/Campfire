// nsudoku (NSudokuFunc.java, a DrawFunc): a random cell polygon of the stacked sudoku boards init() builds (cell
// colour: its digit / 9), plotted as DrawFunc.plotPolygon. The polygons are the variation's table
// (engine/gpu/gputables.js drawPrimitives). init() draws the boards from a static java.util.Random, so every instance
// has other boards (two CPU renders differ the same way); the validator compares the GPU code against the instance
// its table came from.
// table
// tableinst
// set: {"Level":2,"type":4,"size":0.8,"thickness":0.3}
// set: {"Level":3,"type":6,"size":1.2,"angle":0.4,"thickness":0.0}
int n = TABLEI(0);
if (n > 0) {
  int idx = (int)(RANDFLOAT() * (float)n);
  if (idx >= n) idx = n - 1;
  int b = 5 + 10 * idx;
  if (TABLEI(b) == 4) {
    float2 o = dw_nsudoku_poly(TABLEI(b + 2), TABLE(b + 3));
    float sc = TABLE(b + 4), ca = TABLE(b + 5), sa = TABLE(b + 6);
    __px += __nsudoku * (o.x * sc * ca + o.y * sc * sa + TABLE(b + 7));
    __py += __nsudoku * (-o.x * sc * sa + o.y * sc * ca + TABLE(b + 8));
    __pal = TABLE(b + 1);
  }
}
// zextra: if (n > 0) __pz += __nsudoku * __z;
// helpers
__device__ float2 dw_nsudoku_poly(int sides, float fill) {
  int ne = sides < 3 ? 3 : sides;
  float mid = 2.0 * M_PI / (float)ne;
  float t90 = tanf(M_PI * 0.5 + mid / 2.0);
  float a1 = 13.0 / powf((float)ne, 1.3);
  float a2 = 2.0 * atanf(a1 / -2.0);
  float u = RANDFLOAT();
  int k = ((int)(RANDFLOAT() * 32767.0)) % ne;
  float ang = (atanf(a1 * (u - 0.5)) / a2 + 0.5 + (float)k) * mid;
  float x = sinf(ang), y = cosf(ang);
  for (int w = 0; w < 100000 && ang > mid; w++) ang -= mid;
  float xT = t90 / (t90 - tanf(ang));
  float yT = xT * tanf(ang);
  float lo = sqrtf(xT * xT + yT * yT);
  float rt = sqrtf(RANDFLOAT()) * lo;
  float li = fill * lo;
  rt = li + sqrtf(RANDFLOAT()) * (lo - li);
  x *= rt; y *= rt;
  float mp = 2.0 * M_PI / (float)sides;
  float sa = sinf(mp / 2.0), ca = cosf(mp / 2.0);
  return make_float2(ca * x - sa * y, sa * x + ca * y);
}
