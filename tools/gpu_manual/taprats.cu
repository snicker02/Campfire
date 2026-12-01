// taprats (TapratsFunc.java, a DrawFunc): a random one of the triangles and lines of the Islamic star pattern init()
// builds on the CPU (Craig Kaplan's Taprats: a tiling, its rosettes / stars / inferred figures, rendered in one of six
// styles), plotted as DrawFunc.transform does (plotLine / plotTriangle). The primitives are the variation's table
// (engine/gpu/gputables.js drawPrimitives).
// table
// set: {"Id":3,"style":0}
// set: {"Id":12,"style":1,"width":0.05}
// set: {"Id":20,"style":3,"width":0.04}
// set: {"Id":3,"style":2,"width":0.03,"gap":0.05,"Rosette(1/0)":0}
// set: {"Id":7,"style":4,"fill":1}
// set: {"Id":30,"style":5,"Infer(1/0)":1}
// zextra: __pz += __taprats * __z;
int n = TABLEI(0);
float lt = TABLE(1);
int idx = (int)(RANDFLOAT() * (float)n);
if (idx >= n) idx = n - 1;
int b = 5 + 10 * idx;
int ty = TABLEI(b);
float col = TABLE(b + 1);
float d0 = TABLE(b + 2), d1 = TABLE(b + 3), d2 = TABLE(b + 4), d3 = TABLE(b + 5), d4 = TABLE(b + 6), d5 = TABLE(b + 7);
if (ty == 1) {
  float2 o = dw_taprats_blur(d0, d1, __taprats);
  __px += __taprats * o.x; __py += __taprats * o.y; __pal = col;
} else if (ty == 2) {
  float2 o = dw_taprats_line(d0, d1, d2, d3, lt);
  __px += __taprats * o.x; __py += __taprats * o.y; __pal = col;
} else if (ty == 3) {
  float2 o = dw_taprats_tri(d0, d1, d2, d3, d4, d5);
  __px += __taprats * o.x; __py += __taprats * o.y; __pal = col;
}
// helpers
__device__ float2 dw_taprats_blur(float x, float y, float amt) {
  float r = RANDFLOAT() * 2.0 * M_PI;
  float r2 = amt * RANDFLOAT();
  return make_float2(x + r2 * cosf(r), y + r2 * sinf(r));
}
__device__ float2 dw_taprats_line(float x1, float y1, float x2, float y2, float lt) {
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
__device__ float2 dw_taprats_tri(float ax, float ay, float bx, float by, float cx, float cy) {
  float s = sqrtf(RANDFLOAT());
  float r2 = RANDFLOAT();
  float a = 1.0 - s, b = s * (1.0 - r2), c = r2 * s;
  return make_float2(a * ax + b * bx + c * cx, a * ay + b * by + c * cy);
}
