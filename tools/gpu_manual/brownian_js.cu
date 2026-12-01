// brownian_js (BrownianFunc.java): lines along a Brownian (midpoint-displacement) path that setParameter() builds
// once on the CPU with java.util.Random(seed). Its moveTo / lineTo list is the variation's table
// (engine/gpu/gputables.js: N, x..., y..., code...). getLine reads the list two entries at a time in order; JWildfire
// keeps one read position per thread, here per walker, starting at a random pair (as the turtle curves).
// table
// state: 0
// stateReset: -1
// set: {"level":6,"variation":1.5,"seed":77,"line_thickness":2.0,"show_lines":1,"show_points":1,"point_thickness":5.0}
// set: {"level":12,"variation":4.0,"seed":5,"show_lines":0,"show_points":1}
// zextra: __pz += __brownian_js * __z;
int tn = TABLEI(0);
int ti = (int)__st0;
if (__st0 < 0.0) { ti = 2 * (int)(RANDFLOAT() * (float)(tn / 2)); if (ti >= tn) ti = 0; }
float x1 = TABLE(1 + ti), y1 = TABLE(1 + tn + ti);
ti++; if (ti >= tn) ti = 0;
float x2 = TABLE(1 + ti), y2 = TABLE(1 + tn + ti);
bool isLine = TABLE(1 + 2 * tn + ti) == 1.0;
ti++; if (ti >= tn) ti = 0;
__st0 = (float)ti;
float ox = 0.0, oy = 0.0;
if (isLine) {
  float sl = __brownian_js_show_lines, sp = __brownian_js_show_points;
  float lineT = sl / (sl + sp), pointT = (sl + sp) / (sl + sp);
  float rnd = RANDFLOAT();
  if (rnd < lineT) {
    float yd = y2 - y1, xd = x2 - x1;
    float m = xd == 0.0 ? 10000.0 : yd / xd;
    float len = sqrtf(xd * xd + yd * yd);
    float d = RANDFLOAT() * len;
    float xo = d / sqrtf(1.0 + m * m);
    if (x2 < x1) xo = -xo;
    float yo = fabsf(m * xo);
    if (y2 < y1) yo = -yo;
    float lt = __brownian_js_line_thickness / 100.0;
    if (lt != 0.0) { xo += (RANDFLOAT() - 0.5) * lt; yo += (RANDFLOAT() - 0.5) * lt; }
    ox = x1 + xo; oy = y1 + yo;
  } else if (rnd <= pointT) {
    float pt = __brownian_js_point_thickness / 100.0;
    float xo = 0.0, yo = 0.0;
    if (pt != 0.0) { float ro = RANDFLOAT() * pt; float ra = RANDFLOAT() * 2.0 * M_PI; xo = ro * cosf(ra); yo = ro * sinf(ra); }
    ox = x1 + xo; oy = y1 + yo;
  }
}
__px += __brownian_js * ox;
__py += __brownian_js * oy;
