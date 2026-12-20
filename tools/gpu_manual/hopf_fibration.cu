// hopf_fibration (Brad Stefanov, 0.12.0): the same as HopfFibrationFunc.java's transform (its getGPUCode)
// set: {"mode": 0, "rings": 3, "fibers": 12, "band": 0.6, "twist": 0.5, "thickness": 0.04, "rotate": 0.4, "rotate2": 1.1, "direct_color": 2}
// set: {"mode": 1, "band": 0.9, "thickness": 0, "direct_color": 3}
// set: {"mode": 2, "input_scale": 1.5, "thickness": 0.02, "rotate": -0.6, "direct_color": 1}
float hf_theta, hf_phi;
int hf_nr = (int) __hopf_fibration_rings; if (hf_nr < 1) hf_nr = 1;
int hf_nf = (int) __hopf_fibration_fibers; if (hf_nf < 1) hf_nf = 1;
float hf_b = fminf(1.f, fmaxf(0.f, __hopf_fibration_band));
int hf_mode = (int) __hopf_fibration_mode;
if (hf_mode == 2) {
  float hf_s = (__hopf_fibration_input_scale == 0.f) ? 1.f : __hopf_fibration_input_scale;
  float hf_r = sqrtf(__x * __x + __y * __y) / fabsf(hf_s);
  hf_theta = 2.f * atanf(hf_r);
  hf_phi = atan2f(__y, __x);
} else if (hf_mode == 1) {
  float hf_c0 = cosf(M_PI_F * 0.5f * (1.f - hf_b));
  float hf_cz = hf_c0 * (2.f * RANDFLOAT() - 1.f);
  hf_theta = acosf(hf_cz);
  hf_phi = 2.f * M_PI_F * RANDFLOAT();
} else {
  int hf_ri = (int) (RANDFLOAT() * (float) hf_nr); if (hf_ri >= hf_nr) hf_ri = hf_nr - 1;
  int hf_fi = (int) (RANDFLOAT() * (float) hf_nf); if (hf_fi >= hf_nf) hf_fi = hf_nf - 1;
  hf_theta = M_PI_F * 0.5f + hf_b * M_PI_F * (((float) hf_ri + 1.f) / ((float) hf_nr + 1.f) - 0.5f);
  hf_phi = 2.f * M_PI_F * (float) hf_fi / (float) hf_nf + __hopf_fibration_twist * (float) hf_ri;
}
if (__hopf_fibration_thickness != 0.f) {
  float hf_a = 2.f * M_PI_F * RANDFLOAT();
  float hf_rr = __hopf_fibration_thickness * sqrtf(RANDFLOAT());
  hf_theta += hf_rr * cosf(hf_a);
  hf_phi += hf_rr * sinf(hf_a) / fmaxf(0.05f, sinf(hf_theta));
}
float hf_t = 2.f * M_PI_F * RANDFLOAT();
float hf_ch = cosf(hf_theta * 0.5f), hf_sh = sinf(hf_theta * 0.5f);
float hf_x1 = hf_ch * cosf(hf_t), hf_x2 = hf_ch * sinf(hf_t), hf_x3 = hf_sh * cosf(hf_t + hf_phi), hf_x4 = hf_sh * sinf(hf_t + hf_phi);
if (__hopf_fibration_rotate != 0.f) {
  float hf_c = cosf(__hopf_fibration_rotate), hf_s2 = sinf(__hopf_fibration_rotate);
  float hf_n1 = hf_c * hf_x1 - hf_s2 * hf_x4;
  hf_x4 = hf_s2 * hf_x1 + hf_c * hf_x4; hf_x1 = hf_n1;
}
if (__hopf_fibration_rotate2 != 0.f) {
  float hf_c = cosf(__hopf_fibration_rotate2), hf_s2 = sinf(__hopf_fibration_rotate2);
  float hf_n2 = hf_c * hf_x2 - hf_s2 * hf_x3;
  hf_x3 = hf_s2 * hf_x2 + hf_c * hf_x3; hf_x2 = hf_n2;
}
float hf_den = 1.f - hf_x4;
float hf_k = (hf_den > 1e-9f) ? 1.f / hf_den : 1e9f;
float hf_px = hf_x1 * hf_k, hf_py = hf_x2 * hf_k, hf_pz = hf_x3 * hf_k;
if (hf_px * hf_px + hf_py * hf_py + hf_pz * hf_pz > 10000.f) {
  __doHide = true;
} else {
  __doHide = false;
  __px += __hopf_fibration * hf_px;
  __py += __hopf_fibration * hf_py;
  __pz += __hopf_fibration * hf_pz;
  int hf_dc = (int) __hopf_fibration_direct_color;
  if (hf_dc == 1) { float hf_c = hf_phi / (2.f * M_PI_F); __pal = hf_c - floorf(hf_c); }
  else if (hf_dc == 2) { __pal = fminf(1.f, fmaxf(0.f, hf_theta / M_PI_F)); }
  else if (hf_dc == 3) { __pal = hf_t / (2.f * M_PI_F); }
}
