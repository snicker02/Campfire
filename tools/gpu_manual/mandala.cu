// mandala (MandalaFunc.java, a DrawFunc): a random one of the primitives (points, lines, triangles, polygons) its init()
// builds once on the CPU from its seeded generator, plotted as DrawFunc does (plotBlur / plotLine / plotTriangle /
// plotPolygon). The primitives are the variation's table (engine/gpu/gputables.js drawPrimitives: N, line thickness,
// three variation values, then 10 numbers each: type, colour, data). size, width / 2 (an int division) and "color id" come in the table header; colour id 0 sets the polygons' own direct colours.
// table
// set: {"color id":0,"width":200,"size":0.8}
// zextra: __pz += __mandala * __z;
int n = TABLEI(0);
float lt = TABLE(1);
int idx = (int)(RANDFLOAT() * (float)n);
if (idx >= n) idx = n - 1;
int b = 5 + 10 * idx;
int ty = TABLEI(b);
float col = TABLE(b + 1);
float d0 = TABLE(b + 2), d1 = TABLE(b + 3), d2 = TABLE(b + 4), d3 = TABLE(b + 5), d4 = TABLE(b + 6), d5 = TABLE(b + 7), d6 = TABLE(b + 8);
if (ty == 4) {
  float2 o = dw_mandala_poly((int)d0, d1);
  float sz = TABLE(2), hw = TABLE(3);
  __px += 0.01 * __mandala * (o.x * sz * d3 + o.y * sz * d4 + d5 - hw);
  __py += 0.01 * __mandala * (-o.x * sz * d4 + o.y * sz * d3 + d6 - hw);
  if (TABLEI(4) == 0) {
    int rgb = TABLEI(b + 9);
    __useRgb = true;
    __colorR = ((float)((rgb >> 16) & 255) + 0.5) / 256.0;
    __colorG = ((float)((rgb >> 8) & 255) + 0.5) / 256.0;
    __colorB = ((float)(rgb & 255) + 0.5) / 256.0;
  } else __pal = col;
}
// helpers
__device__ float2 dw_mandala_blur(float x, float y, float amt) {
  float r = RANDFLOAT() * 2.0 * M_PI;
  float r2 = amt * RANDFLOAT();
  return make_float2(x + r2 * cosf(r), y + r2 * sinf(r));
}
__device__ float2 dw_mandala_line(float x1, float y1, float x2, float y2, float lt) {
  float yd = y2 - y1, xd = x2 - x1;
  float m = xd == 0.0 ? 10000.0 : yd / xd;
  float len = sqrtf(xd * xd + yd * yd);
  float d = RANDFLOAT() * len;
  float xo = d / sqrtf(1.0 + m * m);
  if (x2 < x1) xo = -xo;
  float yo = fabsf(m * xo);
  if (y2 < y1) yo = -yo;
  if (lt != 0.0) { xo += (RANDFLOAT() - 0.5) * lt; yo += (RANDFLOAT() - 0.5) * lt; }
  return make_float2(x1 + xo, y1 + yo);
}
__device__ float2 dw_mandala_tri(float ax, float ay, float bx, float by, float cx, float cy) {
  float s = sqrtf(RANDFLOAT());
  float r2 = RANDFLOAT();
  float a = 1.0 - s, b = s * (1.0 - r2), c = r2 * s;
  return make_float2(a * ax + b * bx + c * cx, a * ay + b * by + c * cy);
}
__device__ float2 dw_mandala_poly(int sides, float fill) {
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
