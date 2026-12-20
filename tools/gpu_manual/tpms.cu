// tpms (Brad Stefanov, 0.12.0): the same as TpmsFunc.java's transform (its getGPUCode / getGPUFunctions)
// loose
// set: {"surface": 1, "mode": 0, "bounds": 1, "cell": 0.8, "size": 1.2, "direct_color": 2}
// set: {"surface": 2, "mode": 0, "level": 0.3, "thickness": 0.05, "direct_color": 3}
// set: {"surface": 3, "mode": 1, "cell": 1.3, "direct_color": 4}
// set: {"surface": 4, "mode": 0, "bounds": 1, "direct_color": 1}
// set: {"surface": 5, "mode": 0, "steps": 8, "direct_color": 0}
// set: {"surface": 6, "mode": 1, "cell": 0.7, "level": -0.2, "direct_color": 2}
float tp_c = (__tpms_cell == 0.f) ? 1.f : __tpms_cell;
float tp_sz = fabsf(__tpms_size);
float tp_x, tp_y, tp_z;
int tp_surf = (int) __tpms_surface;
if ((int) __tpms_mode == 1) {
  tp_x = __x; tp_y = __y; tp_z = __z;
} else if ((int) __tpms_bounds == 1) {
  float tp_cz = 2.f * RANDFLOAT() - 1.f;
  float tp_a = 2.f * M_PI_F * RANDFLOAT();
  float tp_r = tp_sz * cbrtf(RANDFLOAT());
  float tp_sr = sqrtf(fmaxf(0.f, 1.f - tp_cz * tp_cz));
  tp_x = tp_r * tp_sr * cosf(tp_a); tp_y = tp_r * tp_sr * sinf(tp_a); tp_z = tp_r * tp_cz;
} else {
  tp_x = tp_sz * (2.f * RANDFLOAT() - 1.f);
  tp_y = tp_sz * (2.f * RANDFLOAT() - 1.f);
  tp_z = tp_sz * (2.f * RANDFLOAT() - 1.f);
}
float tp_k = 2.f * M_PI_F / tp_c;
float tp_u = tp_x * tp_k, tp_v = tp_y * tp_k, tp_w = tp_z * tp_k;
float4 tp_e;
tpms_eval(tp_surf, tp_u, tp_v, tp_w, &tp_e);
float tp_side = ((tp_e.x - __tpms_level) < 0.f) ? 0.25f : 0.75f;
int tp_n = (int) __tpms_steps; if (tp_n < 1) tp_n = 1; if (tp_n > 32) tp_n = 32;
for (int tp_i = 0; tp_i < 32; tp_i++) {
  if (tp_i < tp_n) {
    float tp_g2 = tp_e.y * tp_e.y + tp_e.z * tp_e.z + tp_e.w * tp_e.w;
    if (tp_g2 >= 1e-12f) {
      float tp_d = (tp_e.x - __tpms_level) / tp_g2;
      float tp_st = fabsf(tp_d) * sqrtf(tp_g2);
      if (tp_st > 0.5f * M_PI_F) tp_d *= 0.5f * M_PI_F / tp_st;
      tp_u -= tp_d * tp_e.y; tp_v -= tp_d * tp_e.z; tp_w -= tp_d * tp_e.w;
      tpms_eval(tp_surf, tp_u, tp_v, tp_w, &tp_e);
    } else tp_n = tp_i;
  }
}
float tp_g = sqrtf(tp_e.y * tp_e.y + tp_e.z * tp_e.z + tp_e.w * tp_e.w);
if (tp_g < 1e-9f || fabsf(tp_e.x - __tpms_level) / tp_g > 0.05f) {
  __doHide = true;
} else {
  float tp_nx = tp_e.y / tp_g, tp_ny = tp_e.z / tp_g, tp_nz = tp_e.w / tp_g;
  float tp_ox = tp_u / tp_k, tp_oy = tp_v / tp_k, tp_oz = tp_w / tp_k;
  if ((int) __tpms_mode == 0 && (((int) __tpms_bounds == 1) ? tp_ox * tp_ox + tp_oy * tp_oy + tp_oz * tp_oz > tp_sz * tp_sz : fmaxf(fabsf(tp_ox), fmaxf(fabsf(tp_oy), fabsf(tp_oz))) > tp_sz)) {
    __doHide = true;
  } else {
  if (__tpms_thickness != 0.f) {
    float tp_o = __tpms_thickness * (RANDFLOAT() - 0.5f);
    tp_ox += tp_o * tp_nx; tp_oy += tp_o * tp_ny; tp_oz += tp_o * tp_nz;
  }
  __doHide = false;
  __px += __tpms * tp_ox;
  __py += __tpms * tp_oy;
  __pz += __tpms * tp_oz;
  int tp_dc = (int) __tpms_direct_color;
  if (tp_dc == 1) __pal = acosf(fminf(1.f, fabsf(tp_nz))) / (0.5f * M_PI_F);
  else if (tp_dc == 2) __pal = tp_side;
  else if (tp_dc == 3) { float tp_h = (tp_sz > 0.f) ? 0.5f + 0.5f * tp_oz / tp_sz : 0.5f; __pal = fminf(1.f, fmaxf(0.f, tp_h)); }
  else if (tp_dc == 4) { float tp_r = (tp_sz > 0.f) ? sqrtf(tp_ox * tp_ox + tp_oy * tp_oy + tp_oz * tp_oz) / (tp_sz * 1.7320508f) : 0.f; __pal = fminf(1.f, tp_r); }
  }
}
// helpers
__device__ void tpms_eval(int s, float u, float v, float w, float4 *o) {
  float su = sinf(u), cu = cosf(u), sv = sinf(v), cv = cosf(v), sw = sinf(w), cw = cosf(w);
  if (s == 1) {
    *o = make_float4(cu + cv + cw, -su, -sv, -sw);
  } else if (s == 2) {
    *o = make_float4(su * sv * sw + su * cv * cw + cu * sv * cw + cu * cv * sw,
      cu * sv * sw + cu * cv * cw - su * sv * cw - su * cv * sw,
      su * cv * sw - su * sv * cw + cu * cv * cw - cu * sv * sw,
      su * sv * cw - su * cv * sw - cu * sv * sw + cu * cv * cw);
  } else if (s == 3) {
    *o = make_float4(3.f * (cu + cv + cw) + 4.f * cu * cv * cw, -3.f * su - 4.f * su * cv * cw, -3.f * sv - 4.f * cu * sv * cw, -3.f * sw - 4.f * cu * cv * sw);
  } else if (s == 4) {
    float s2u = sinf(2.f * u), c2u = cosf(2.f * u), s2v = sinf(2.f * v), c2v = cosf(2.f * v), s2w = sinf(2.f * w), c2w = cosf(2.f * w);
    *o = make_float4(0.5f * (s2u * cv * sw + s2v * cw * su + s2w * cu * sv) - 0.5f * (c2u * c2v + c2v * c2w + c2w * c2u) + 0.15f,
      0.5f * (2.f * c2u * cv * sw + s2v * cw * cu - s2w * su * sv) + s2u * (c2v + c2w),
      0.5f * (-s2u * sv * sw + 2.f * c2v * cw * su + s2w * cu * cv) + s2v * (c2u + c2w),
      0.5f * (s2u * cv * cw - s2v * sw * su + 2.f * c2w * cu * sv) + s2w * (c2u + c2v));
  } else if (s == 5) {
    *o = make_float4(2.f * (cu * cv + cv * cw + cw * cu) - (cosf(2.f * u) + cosf(2.f * v) + cosf(2.f * w)),
      -2.f * su * (cv + cw) + 2.f * sinf(2.f * u), -2.f * sv * (cu + cw) + 2.f * sinf(2.f * v), -2.f * sw * (cu + cv) + 2.f * sinf(2.f * w));
  } else if (s == 6) {
    float s2u = sinf(2.f * u), c2u = cosf(2.f * u), s2v = sinf(2.f * v), c2v = cosf(2.f * v), s2w = sinf(2.f * w), c2w = cosf(2.f * w);
    *o = make_float4(c2u * sv * cw + cu * c2v * sw + su * cv * c2w,
      -2.f * s2u * sv * cw - su * c2v * sw + cu * cv * c2w,
      c2u * cv * cw - 2.f * cu * s2v * sw - su * sv * c2w,
      -c2u * sv * sw + cu * c2v * cw - 2.f * su * cv * s2w);
  } else {
    *o = make_float4(su * cv + sv * cw + sw * cu, cu * cv - sw * su, -su * sv + cv * cw, -sv * sw + cw * cu);
  }
}
