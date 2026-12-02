// grid3d_wf (Grid3DWFFunc.java): the faces of a cube in the affine point's grid cell, each face its own colour, the
// cube optionally rotated. Written for Campfire. With size / alpha / beta / gamma spread the Java gives each cell
// the next number of a seeded generator the first time a point lands in it, so which cell gets which value
// depends on the order the cells are visited (it differs between CPU renders too); here each cell gets a hash of
// its position (the same distribution: uniform, spread * (1 - u)). Checked against the CPU without spreads.
// set: {"size":0.3,"spacing":0.9}
// set: {"alpha":0.4,"beta":-0.3,"gamma":0.8,"c1":0.9,"c6":0.05}
// set: {"size":0.05,"spacing":1.2,"beta":1.1}
int g3_cx = g3_trunc(__x / __grid3d_wf_size);
int g3_cy = g3_trunc(__y / __grid3d_wf_size);
int g3_cz = g3_trunc(__z / __grid3d_wf_size);
float g3_ss = __grid3d_wf_size_spread > 1.0e-8 ? __grid3d_wf_size_spread * (1.0 - g3_cell(g3_cx, g3_cy, g3_cz, 1)) : 0.0;
float g3_s = __grid3d_wf_spacing * (__grid3d_wf_size + g3_ss * 0.1);
float g3_dx = 0.0, g3_dy = 0.0, g3_dz = 0.0;
int g3_face = (int)(RANDFLOAT() * 3.0);
if (g3_face == 0) {
  bool g3_l = RANDFLOAT() < 0.5;
  g3_dx = g3_s * (g3_l ? -0.5 : 0.5);
  g3_dy = g3_s * (RANDFLOAT() - 0.5);
  g3_dz = g3_s * (RANDFLOAT() - 0.5);
  __pal = g3_l ? __grid3d_wf_c1 : __grid3d_wf_c2;
} else if (g3_face == 1) {
  bool g3_t = RANDFLOAT() < 0.5;
  g3_dx = g3_s * (RANDFLOAT() - 0.5);
  g3_dy = g3_s * (g3_t ? -0.5 : 0.5);
  g3_dz = g3_s * (RANDFLOAT() - 0.5);
  __pal = g3_t ? __grid3d_wf_c3 : __grid3d_wf_c4;
} else if (g3_face == 2) {
  bool g3_f = RANDFLOAT() < 0.5;
  g3_dx = g3_s * (RANDFLOAT() - 0.5);
  g3_dy = g3_s * (RANDFLOAT() - 0.5);
  g3_dz = g3_s * (g3_f ? -0.5 : 0.5);
  __pal = g3_f ? __grid3d_wf_c5 : __grid3d_wf_c6;
}
if (fabsf(__grid3d_wf_alpha) > 1.0e-8 || fabsf(__grid3d_wf_beta) > 1.0e-8 || fabsf(__grid3d_wf_gamma) > 1.0e-8 || fabsf(__grid3d_wf_alpha_spread) > 1.0e-8 || fabsf(__grid3d_wf_beta_spread) > 1.0e-8 || fabsf(__grid3d_wf_gamma_spread) > 1.0e-8) {
  float g3_a = __grid3d_wf_alpha + (__grid3d_wf_alpha_spread > 1.0e-8 ? __grid3d_wf_alpha_spread * (1.0 - g3_cell(g3_cx, g3_cy, g3_cz, 2)) : 0.0);
  float g3_b = __grid3d_wf_beta + (__grid3d_wf_beta_spread > 1.0e-8 ? __grid3d_wf_beta_spread * (1.0 - g3_cell(g3_cx, g3_cy, g3_cz, 3)) : 0.0);
  float g3_g = __grid3d_wf_gamma + (__grid3d_wf_gamma_spread > 1.0e-8 ? __grid3d_wf_gamma_spread * (1.0 - g3_cell(g3_cx, g3_cy, g3_cz, 4)) : 0.0);
  float sina = sinf(g3_a), cosa = cosf(g3_a), sinb = sinf(g3_b), cosb = cosf(g3_b), sing = sinf(g3_g), cosg = cosf(g3_g);
  float g3_xr = g3_dx * (cosb * cosg) + g3_dy * (cosg * sina * sinb - cosa * sing) + g3_dz * (cosa * cosg * sinb + sina * sing);
  float g3_yr = g3_dx * (cosb * sing) + g3_dy * (cosa * cosg + sina * sinb * sing) + g3_dz * (-cosg * sina + cosa * sinb * sing);
  float g3_zr = g3_dx * (-sinb) + g3_dy * (cosb * sina) + g3_dz * (cosa * cosb);
  g3_dx = g3_xr; g3_dy = g3_yr; g3_dz = g3_zr;
}
__px += (float)g3_cx * __grid3d_wf_size + g3_dx;
__py += (float)g3_cy * __grid3d_wf_size + g3_dy;
__pz += (float)g3_cz * __grid3d_wf_size + g3_dz;
// helpers
__device__ int g3_trunc(float v) {
  if (isnan(v)) return 0;
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  return (int)v;
}
// a number in [0, 1) per cell and kind (1 size, 2 alpha, 3 beta, 4 gamma)
__device__ float g3_cell(int x, int y, int z, int k) {
  int n = x * 73856093 ^ y * 19349663 ^ z * 83492791 ^ k * 2654435;
  n = (n << 13) ^ n;
  n = n * (n * n * 15731 + 789221) + 1376312589;
  n = (n << 13) ^ n;
  n = n * (n * n * 60493 + 19990303) + 1376312589;
  return (float)(n & 2147483647) / 2147483648.0;
}
