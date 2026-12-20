// braid3D (Brad Stefanov, 0.12.0): the same as Braid3DFunc.java's init + transform (its getGPUCode)
// set: {"style": 1, "strands": 5, "twist": 0.8, "ring": 1, "direct_color": 2}
// set: {"style": 2, "strands": 3, "ply": 4, "ply_twist": 3, "direct_color": 1}
// set: {"style": 3, "strands": 6, "spread": 0.25, "direct_color": 3}
// set: {"style": 0, "strands": 3, "ring": 1, "length": 6, "direct_color": 1}
int br_style = (int) __braid3D_style;
float br_om = 2.f * M_PI_F * __braid3D_twist;
if ((int) __braid3D_ring == 1 && __braid3D_length != 0.f) {
  float br_turns = rintf(__braid3D_twist * fabsf(__braid3D_length));
  if (br_turns == 0.f) br_turns = (__braid3D_twist < 0.f) ? -1.f : 1.f;
  br_om = 2.f * M_PI_F * br_turns / fabsf(__braid3D_length);
}
int br_n = (int) __braid3D_strands; if (br_n < 1) br_n = 1;
int br_k = (int) (RANDFLOAT() * (float) br_n); if (br_k >= br_n) br_k = br_n - 1;
float br_L = fabsf(__braid3D_length);
float br_s = br_L * (RANDFLOAT() - 0.5f);
float br_al = 2.f * M_PI_F * RANDFLOAT();
float br_sp = __braid3D_spread;
float br_t = br_om * br_s + 2.f * M_PI_F * (float) br_k / (float) br_n;
float br_ct = cosf(br_t), br_st = sinf(br_t);
float br_c0 = br_s, br_c1, br_c2, br_c3 = 1.f, br_c4, br_c5;
if (br_style == 0) {
  br_c1 = br_sp * br_st; br_c2 = 0.5f * br_sp * sinf(2.f * br_t);
  br_c4 = br_sp * br_om * br_ct; br_c5 = br_sp * br_om * cosf(2.f * br_t);
} else if (br_style == 3) {
  float br_y0 = br_sp * ((float) br_k - 0.5f * (float) (br_n - 1));
  float br_ph = br_om * br_s + (((br_k & 1) == 0) ? 0.f : M_PI_F);
  br_c1 = br_y0; br_c2 = 0.5f * br_sp * sinf(br_ph);
  br_c4 = 0.f; br_c5 = 0.5f * br_sp * br_om * cosf(br_ph);
} else {
  br_c1 = br_sp * br_ct; br_c2 = br_sp * br_st;
  br_c4 = -br_sp * br_om * br_st; br_c5 = br_sp * br_om * br_ct;
}
float br_tl = sqrtf(br_c3 * br_c3 + br_c4 * br_c4 + br_c5 * br_c5);
float br_tx = br_c3 / br_tl, br_ty = br_c4 / br_tl, br_tz = br_c5 / br_tl;
float br_rx = 0.f, br_ry = 0.f, br_rz = 1.f;
if (fabsf(br_tz) > 0.9f) { br_ry = 1.f; br_rz = 0.f; }
float br_nx = br_ry * br_tz - br_rz * br_ty, br_ny = br_rz * br_tx - br_rx * br_tz, br_nz = br_rx * br_ty - br_ry * br_tx;
float br_nl = sqrtf(br_nx * br_nx + br_ny * br_ny + br_nz * br_nz);
br_nx /= br_nl; br_ny /= br_nl; br_nz /= br_nl;
float br_bx = br_ty * br_nz - br_tz * br_ny, br_by = br_tz * br_nx - br_tx * br_nz, br_bz = br_tx * br_ny - br_ty * br_nx;
float br_px = br_c0, br_py = br_c1, br_pz = br_c2;
float br_r = __braid3D_thickness;
int br_fib = 0;
int br_m = (int) __braid3D_ply; if (br_m < 1) br_m = 1;
if (br_style == 2) {
  br_fib = (int) (RANDFLOAT() * (float) br_m); if (br_fib >= br_m) br_fib = br_m - 1;
  float br_ps = -__braid3D_ply_twist * br_om * br_s + 2.f * M_PI_F * (float) br_fib / (float) br_m;
  float br_rho = (br_m == 1) ? 0.f : __braid3D_thickness * 0.55f;
  float br_cp = cosf(br_ps), br_sps = sinf(br_ps);
  br_px += br_rho * (br_cp * br_nx + br_sps * br_bx);
  br_py += br_rho * (br_cp * br_ny + br_sps * br_by);
  br_pz += br_rho * (br_cp * br_nz + br_sps * br_bz);
  br_r = (br_m == 1) ? __braid3D_thickness : __braid3D_thickness * 0.5f;
}
float br_ca = cosf(br_al), br_sa = sinf(br_al);
br_px += br_r * (br_ca * br_nx + br_sa * br_bx);
br_py += br_r * (br_ca * br_ny + br_sa * br_by);
br_pz += br_r * (br_ca * br_nz + br_sa * br_bz);
if ((int) __braid3D_ring == 1 && br_L > 0.f) {
  float br_R = br_L / (2.f * M_PI_F);
  float br_be = br_px / br_R, br_rr = br_R + br_py;
  br_px = br_rr * cosf(br_be); br_py = br_rr * sinf(br_be);
}
__px += __braid3D * br_px;
__py += __braid3D * br_py;
__pz += __braid3D * br_pz;
int br_dc = (int) __braid3D_direct_color;
if (br_dc == 1) { int br_mm = (br_style == 2) ? br_m : 1; __pal = ((float) (br_k * br_mm + br_fib) + 0.5f) / (float) (br_n * br_mm); }
else if (br_dc == 2) { __pal = (br_L > 0.f) ? br_s / br_L + 0.5f : 0.5f; }
else if (br_dc == 3) { __pal = br_al / (2.f * M_PI_F); }
