// inversion (Gregg Helt / CozyG): written for Campfire from InversionFunc.java. Generalised circle inversion in the
// shape's boundary (circle, ellipse, hyperbola, regular polygon, rhodonea, superellipse, supershape), with p-norms,
// inversion modes, the ring, draw_shape / passthrough and the direct colour measures. The guides (an editor overlay
// JWildfire turns on through setDrawGuides) are never on in Campfire, as on JWildfire's render.
// table: 0 the shape's period (the rhodonea's, from init()), 1 ring_rmin, 2 ring_rmax (engine/gpu/gputables.js)
// table
// set: {"shape": 1, "a": 1.4, "b": 0.7, "rotation": 0.3, "imode": 1, "hide_uninverted": 1, "color_measure": 1, "color_gradient": 1}
// set: {"shape": 2, "a": 0.8, "b": 1.3, "imode": 2, "color_measure": 2, "color_gradient": 2, "color_low_threshold": 0.2, "color_high_threshold": 0.9}
// set: {"shape": 3, "a": 5, "rotation": 0.2, "scale": 1.3, "color_measure": 3}
// set: {"shape": 4, "a": 3, "b": 1, "c": 0.3, "rotation": 0.1, "color_measure": 4}
// set: {"shape": 4, "a": 5, "b": 2, "c": 0, "imode": 1}
// set: {"shape": 4, "a": 2.7, "b": 1.3, "c": 0.5, "color_measure": 1, "color_gradient": 2}
// set: {"shape": 5, "a": 1.2, "b": 0.9, "c": 2.5, "pnorm_point": 1.5, "pnorm_pmod": 0.8}
// set: {"shape": 6, "a": 1, "b": 1, "c": 5, "d": 2, "e": 1.5, "f": 1.5, "pnorm_shape": 3, "pnorm_smod": 1.2}
// set: {"shape": 0, "scale": 1.5, "ring_mode": 1, "ring_scale": 0.6, "hide_uninverted": 1}
// set: {"shape": 0, "scale": 0.8, "ring_mode": 2, "ring_scale": 1.7, "imode": 1}
// set: {"shape": 1, "a": 1.2, "b": 0.8, "draw_shape": 0.3, "shape_thickness": 4}
// set: {"shape": 3, "a": 6, "passthrough": 0.4, "color_measure": 4, "color_gradient": 2}
// set: {"shape": 9, "scale": 0.7}
// zextra: if (inv_z == 1) __pz += __inversion * __z; else if (inv_z == 2) __pz += __z;
int inv_z = 0;
int inv_shape = (int) __inversion_shape;
float inv_rot = M_PI_F * __inversion_rotation;
float inv_period = TABLE(0), inv_rmin = TABLE(1), inv_rmax = TABLE(2);
float inv_xin = __x, inv_yin = __y;
int inv_done = 0;
float inv_cx = 0.f, inv_cy = 0.f, inv_cr = 0.f;
if (__inversion_draw_shape > 0.f) {
  if (RANDFLOAT() < __inversion_draw_shape) {
    float th = RANDFLOAT() * inv_period;
    inversion_curve(inv_shape, th, inv_rot, __inversion_scale, __inversion_a, __inversion_b, __inversion_c, __inversion_d, __inversion_e, __inversion_f, &inv_cx, &inv_cy, &inv_cr);
    __px += inv_cx;
    __py += inv_cy;
    if (__inversion_shape_thickness != 0.f) {
      __px += 0.01f * (RANDFLOAT() - 0.5f) * __inversion_shape_thickness;
      __py += 0.01f * (RANDFLOAT() - 0.5f) * __inversion_shape_thickness;
    }
    inv_done = 1;
  }
}
if (inv_done == 0 && __inversion_passthrough > 0.f) {
  if (RANDFLOAT() < __inversion_passthrough) {
    __px += inv_xin;
    __py += inv_yin;
    inv_done = 1;
  }
}
if (inv_done == 0) {
  float tin = atan2f(inv_yin, inv_xin);
  float rin = sqrtf(inv_xin * inv_xin + inv_yin * inv_yin);
  // getMaxCurvePoint: a rhodonea (the one shape that can cross itself) takes the farthest of its crossings
  if (inv_shape == 4) {
    int cnt = (int) (inv_period / (2.0f * M_PI_F));
    inv_cr = -0.0001f;
    for (int i = 0; i < cnt && i < 100000; i++) {
      float px, py, pr;
      inversion_curve(4, tin + (float) i * M_PI_F, inv_rot, __inversion_scale, __inversion_a, __inversion_b, __inversion_c, __inversion_d, __inversion_e, __inversion_f, &px, &py, &pr);
      if (fabsf(pr) > inv_cr) { inv_cx = px; inv_cy = py; inv_cr = fabsf(pr); }
    }
  } else {
    inversion_curve(inv_shape, tin, inv_rot, __inversion_scale, __inversion_a, __inversion_b, __inversion_c, __inversion_d, __inversion_e, __inversion_f, &inv_cx, &inv_cy, &inv_cr);
  }
  int imode = (int) __inversion_imode;
  int doinv = 1;
  if (imode == 1) doinv = (rin > inv_cr) ? 1 : 0;
  else if (imode == 2) doinv = (rin < inv_cr) ? 1 : 0;
  int rmode = (int) __inversion_ring_mode;
  if (doinv == 1 && rmode != 0 && __inversion_ring_scale != 1.0f) {
    if (rmode == 1) doinv = (rin >= inv_rmin && rin <= inv_rmax) ? 1 : 0;
    else if (rmode == 2) doinv = (rin <= inv_rmin || rin >= inv_rmax) ? 1 : 0;
  }
  if (doinv == 1) {
    float ns, ds;
    if (__inversion_pnorm_shape == 2.0f && __inversion_pnorm_smod == 1.0f) ns = inv_cr * inv_cr;
    else ns = powf(powf(fabsf(inv_cx), __inversion_pnorm_shape) + powf(fabsf(inv_cy), __inversion_pnorm_shape), 2.0f / (__inversion_pnorm_shape * __inversion_pnorm_smod));
    if (__inversion_pnorm_point == 2.0f && __inversion_pnorm_pmod == 1.0f) ds = inv_xin * inv_xin + inv_yin * inv_yin;
    else ds = powf(powf(fabsf(inv_xin), __inversion_pnorm_point) + powf(fabsf(inv_yin), __inversion_pnorm_point), 2.0f / (__inversion_pnorm_point * __inversion_pnorm_pmod));
    float isc = ns / ds;
    __px += __inversion * isc * inv_xin;
    __py += __inversion * isc * inv_yin;
    inv_z = 1;
    __doHide = false;
    // setColor: the measure, mapped between the thresholds, clamped or wrapped
    int cm = (int) __inversion_color_measure;
    if (cm >= 1 && cm <= 4) {
      float val;
      if (cm == 1) { float dx = __px - inv_cx, dy = __py - inv_cy; val = sqrtf(dx * dx + dy * dy); }
      else if (cm == 2) { float dx = inv_xin - inv_cx, dy = inv_yin - inv_cy; val = sqrtf(dx * dx + dy * dy); }
      else if (cm == 3) { float dx = __px - inv_xin, dy = __py - inv_yin; val = sqrtf(dx * dx + dy * dy); }
      else {
        float rs = sqrtf(__px * __px + __py * __py);
        float ci = (__inversion_scale * __inversion_scale) / (inv_xin * inv_xin + inv_yin * inv_yin);
        float cx = ci * inv_xin * __inversion, cy = ci * inv_yin * __inversion;
        val = rs / sqrtf(cx * cx + cy * cy);
      }
      float lo = __inversion_color_low_threshold, hi = __inversion_color_high_threshold;
      if (lo > hi) { float t = lo; lo = hi; hi = t; }
      float base;
      if ((int) __inversion_color_gradient == 2) {
        if (val < lo) val = hi - fmodf(lo - val, hi - lo);
        else if (val > hi) val = lo + fmodf(val - lo, hi - lo);
        base = ((val - lo) / (hi - lo)) * 255.0f;
      } else {
        if (val < lo) base = 0.f;
        else if (val >= hi) base = 255.f;
        else base = ((val - lo) / (hi - lo)) * 255.0f;
      }
      float col = base / 255.0f;
      if (col < 0.f) col = 0.f;
      if (col > 1.0f) col = 1.0f;
      __pal = col;
    }
  } else {
    __px += inv_xin;
    __py += inv_yin;
    inv_z = 2;
    __doHide = (__inversion_hide_uninverted == 1.0f);
  }
}
// helpers
// ParametricShape.getCurvePoint of each shape: the boundary point at angle tin (x, y and its signed radius r)
__device__ void inversion_curve(int shape, float tin, float rot, float scale, float a, float b, float c, float d, float e, float f, float *x, float *y, float *r) {
  float t = tin - rot;
  float rr;
  if (shape == 1) {
    float bc = b * cosf(t), as = a * sinf(t);
    rr = (a * b) / sqrtf(bc * bc + as * as);
  } else if (shape == 2) {
    rr = sqrtf((a * a * b * b) / ((b * b * cosf(t) * cosf(t)) - (a * a * sinf(t) * sinf(t))));
  } else if (shape == 3) {
    float pi2 = 2.0f * M_PI_F;
    float th = fabsf(fmodf(t, pi2));
    float n = floorf(a);
    rr = cosf(M_PI_F / n) / cosf(fmodf(th, pi2 / n) - M_PI_F / n);
  } else if (shape == 4) {
    rr = cosf((a / b) * t) + c;
  } else if (shape == 5) {
    float sa = powf(fabsf(a * sinf(t)), c), cb = powf(fabsf(b * cosf(t)), c);
    rr = (a * b) / powf(sa + cb, 1.0f / c);
  } else if (shape == 6) {
    rr = powf(powf(fabsf(cosf(c * t / 4.0f) / a), e) + powf(fabsf(sinf(c * t / 4.0f) / b), f), -1.0f / d);
  } else {
    rr = 1.0f;
  }
  rr *= scale;
  *r = rr;
  *x = rr * cosf(tin);
  *y = rr * sinf(tin);
}
