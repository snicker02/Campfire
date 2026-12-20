// hankin_stars (Brad Stefanov, 0.12.0): the same as HankinStarsFunc.java's transform (its getGPUCode / getGPUFunctions)
// set: {"tiling": 0, "contact_angle": 45, "delta": 0.1, "width": 0.02, "direct_color": 2}
// set: {"tiling": 1, "contact_angle": 60, "edges": 0.3, "direct_color": 3}
// set: {"tiling": 2, "contact_angle": 30, "mode": 1, "direct_color": 4}
// set: {"tiling": 4, "contact_angle": 72, "direct_color": 1}
// set: {"tiling": 5, "contact_angle": 55, "delta": 0.05, "mode": 1, "direct_color": 2}
int hk_ti = (int) __hankin_stars_tiling; if (hk_ti < 0) hk_ti = 0; if (hk_ti > 5) hk_ti = 5;
float hk_l0, hk_l1, hk_l2, hk_l3;
hankin_lattice(hk_ti, &hk_l0, &hk_l1, &hk_l2, &hk_l3);
int hk_nt = (hk_ti <= 1) ? 1 : ((hk_ti == 2 || hk_ti == 3) ? 2 : 3);
float hk_sz = (__hankin_stars_size == 0.f) ? 1.f : __hankin_stars_size;
int hk_ci, hk_cj;
if ((int) __hankin_stars_mode == 1) {
  float hk_x = __x / hk_sz, hk_y = __y / hk_sz;
  float hk_det = hk_l0 * hk_l3 - hk_l1 * hk_l2;
  hk_ci = (int) floorf((hk_x * hk_l3 - hk_y * hk_l2) / hk_det);
  hk_cj = (int) floorf((hk_l0 * hk_y - hk_l1 * hk_x) / hk_det);
} else {
  int hk_c = (int) __hankin_stars_cells; if (hk_c < 1) hk_c = 1;
  hk_ci = (int) floorf(RANDFLOAT() * (float) hk_c) - hk_c / 2;
  hk_cj = (int) floorf(RANDFLOAT() * (float) hk_c) - hk_c / 2;
}
float hk_t0, hk_t1, hk_t2, hk_t3, hk_t4;
int hk_tot = 0;
for (int hk_i = 0; hk_i < 3; hk_i++) if (hk_i < hk_nt) { hankin_tile(hk_ti, hk_i, &hk_t0, &hk_t1, &hk_t2, &hk_t3, &hk_t4); hk_tot += (int) hk_t2; }
int hk_pick = (int) (RANDFLOAT() * (float) hk_tot); if (hk_pick >= hk_tot) hk_pick = hk_tot - 1;
int hk_tk = 0;
for (int hk_i = 0; hk_i < 3; hk_i++) {
  hankin_tile(hk_ti, hk_tk, &hk_t0, &hk_t1, &hk_t2, &hk_t3, &hk_t4);
  if (hk_pick >= (int) hk_t2) { hk_pick -= (int) hk_t2; hk_tk++; }
}
hankin_tile(hk_ti, hk_tk, &hk_t0, &hk_t1, &hk_t2, &hk_t3, &hk_t4);
int hk_n = (int) hk_t2;
float hk_R = hk_t3;
float hk_cx = hk_t0 + (float) hk_ci * hk_l0 + (float) hk_cj * hk_l2;
float hk_cy = hk_t1 + (float) hk_ci * hk_l1 + (float) hk_cj * hk_l3;
float hk_a0 = hk_t4 + 2.f * M_PI_F * (float) hk_pick / (float) hk_n;
float hk_a1 = hk_a0 + 2.f * M_PI_F / (float) hk_n;
float hk_v0x = hk_cx + hk_R * cosf(hk_a0), hk_v0y = hk_cy + hk_R * sinf(hk_a0);
float hk_v1x = hk_cx + hk_R * cosf(hk_a1), hk_v1y = hk_cy + hk_R * sinf(hk_a1);
float hk_mx = 0.5f * (hk_v0x + hk_v1x), hk_my = 0.5f * (hk_v0y + hk_v1y);
float hk_ex = hk_v1x - hk_v0x, hk_ey = hk_v1y - hk_v0y;
float hk_el = sqrtf(hk_ex * hk_ex + hk_ey * hk_ey);
hk_ex /= hk_el; hk_ey /= hk_el;
float hk_inx = hk_cx - hk_mx, hk_iny = hk_cy - hk_my;
float hk_il = sqrtf(hk_inx * hk_inx + hk_iny * hk_iny);
hk_inx /= hk_il; hk_iny /= hk_il;
float hk_ox, hk_oy, hk_along, hk_dir;
if (RANDFLOAT() < __hankin_stars_edges) {
  float hk_t = RANDFLOAT();
  hk_ox = hk_v0x + hk_t * (hk_v1x - hk_v0x);
  hk_oy = hk_v0y + hk_t * (hk_v1y - hk_v0y);
  hk_along = 0.f;
  hk_dir = atan2f(hk_ey, hk_ex);
} else {
  float hk_sg = (RANDFLOAT() < 0.5f) ? 1.f : -1.f;
  float hk_th = __hankin_stars_contact_angle * M_PI_F / 180.f;
  float hk_sx = hk_mx + hk_sg * __hankin_stars_delta * hk_el * hk_ex, hk_sy = hk_my + hk_sg * __hankin_stars_delta * hk_el * hk_ey;
  float hk_dx = hk_sg * cosf(hk_th) * hk_ex + sinf(hk_th) * hk_inx;
  float hk_dy = hk_sg * cosf(hk_th) * hk_ey + sinf(hk_th) * hk_iny;
  float hk_wx = ((hk_sg > 0.f) ? hk_v1x : hk_v0x) - hk_cx, hk_wy = ((hk_sg > 0.f) ? hk_v1y : hk_v0y) - hk_cy;
  float hk_cr = hk_dx * hk_wy - hk_dy * hk_wx;
  float hk_t;
  if (fabsf(hk_cr) < 1e-12f) hk_t = hk_R;
  else hk_t = ((hk_cx - hk_sx) * hk_wy - (hk_cy - hk_sy) * hk_wx) / hk_cr;
  if (hk_t < 0.f || hk_t > 4.f * hk_R) hk_t = (hk_t < 0.f) ? 0.f : 4.f * hk_R;
  float hk_tau = RANDFLOAT();
  float hk_wd = __hankin_stars_width * (RANDFLOAT() - 0.5f);
  hk_ox = hk_sx + hk_tau * hk_t * hk_dx - hk_wd * hk_dy;
  hk_oy = hk_sy + hk_tau * hk_t * hk_dy + hk_wd * hk_dx;
  hk_along = hk_tau;
  hk_dir = atan2f(hk_dy, hk_dx);
}
__px += __hankin_stars * hk_ox * hk_sz;
__py += __hankin_stars * hk_oy * hk_sz;
int hk_dc = (int) __hankin_stars_direct_color;
if (hk_dc == 1) __pal = ((float) hk_tk + 0.5f) / (float) hk_nt;
else if (hk_dc == 2) { float hk_c = hk_dir / M_PI_F; __pal = hk_c - floorf(hk_c); }
else if (hk_dc == 3) __pal = hk_along;
else if (hk_dc == 4) { int hk_h = ((hk_ci * 5 + hk_cj * 11) % 17 + 17) % 17; __pal = ((float) hk_h + 0.5f) / 17.f; }
// helpers
__device__ void hankin_lattice(int ti, float *a, float *b, float *c, float *d) {
  if (ti == 0 || ti == 3) { *a = 1.f; *b = 0.f; *c = 0.f; *d = 1.f; }
  else { *a = 1.f; *b = 0.f; *c = 0.5f; *d = 0.8660254037844386f; }
}
__device__ void hankin_tile(int ti, int k, float *c0, float *c1, float *c2, float *c3, float *c4) {
  float t[5];
  float s3 = 1.7320508075688772f, r2 = 1.4142135623730951f;
  float e488 = 1.f / (1.f + r2), e31212 = 1.f / (2.f + s3);
  float hp = 0.5f * M_PI_F;
  if (ti == 0) { t[0] = 0.f; t[1] = 0.f; t[2] = 4.f; t[3] = 0.5f * r2; t[4] = 0.25f * M_PI_F; }
  else if (ti == 1) { t[0] = 0.f; t[1] = 0.f; t[2] = 6.f; t[3] = 1.f / s3; t[4] = M_PI_F / 6.f; }
  else if (ti == 2) {
    if (k == 0) { t[0] = 0.5f; t[1] = s3 / 6.f; t[2] = 3.f; t[3] = 1.f / s3; t[4] = hp; }
    else { t[0] = 1.f; t[1] = s3 / 3.f; t[2] = 3.f; t[3] = 1.f / s3; t[4] = -hp; }
  } else if (ti == 3) {
    if (k == 0) { t[0] = 0.f; t[1] = 0.f; t[2] = 8.f; t[3] = 0.5f * e488 / 0.3826834323650898f; t[4] = M_PI_F / 8.f; }
    else { t[0] = 0.5f; t[1] = 0.5f; t[2] = 4.f; t[3] = e488 / r2; t[4] = 0.f; }
  } else if (ti == 4) {
    if (k == 0) { t[0] = 0.f; t[1] = 0.f; t[2] = 12.f; t[3] = 0.5f * e31212 / 0.25881904510252074f; t[4] = M_PI_F / 12.f; }
    else if (k == 1) { t[0] = 0.5f; t[1] = s3 / 6.f; t[2] = 3.f; t[3] = e31212 / s3; t[4] = -hp; }
    else { t[0] = 1.f; t[1] = s3 / 3.f; t[2] = 3.f; t[3] = e31212 / s3; t[4] = hp; }
  } else {
    if (k == 0) { t[0] = 0.f; t[1] = 0.f; t[2] = 6.f; t[3] = 0.5f; t[4] = 0.f; }
    else if (k == 1) { t[0] = 0.5f; t[1] = s3 / 6.f; t[2] = 3.f; t[3] = 0.5f / s3; t[4] = -hp; }
    else { t[0] = 1.f; t[1] = s3 / 3.f; t[2] = 3.f; t[3] = 0.5f / s3; t[4] = hp; }
  }
  *c0 = t[0]; *c1 = t[1]; *c2 = t[2]; *c3 = t[3]; *c4 = t[4];
}
