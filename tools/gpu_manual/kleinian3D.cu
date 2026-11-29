// kleinian3D (Brad Stefanov): the variation's own GPU code (Kleinian3DFunc.getGPUFunctions / gpuBody) without the
// constants JWildfire declares for hidden parameters: Campfire passes every parameter. __popc (CUDA) is spelled out.
// set: {"space": 0, "arrangement": 0, "mirrors": 0, "n": 7, "poles": 0, "height": 1.2, "color_mode": 1, "mode": 0, "screw": 0, "screw_tilt": 0.2, "squareness": 1, "align": 1}
// set: {"space": 0, "arrangement": 1, "mirrors": 1, "n": 7, "poles": 0, "height": 1.2, "color_mode": 2, "mode": 1, "screw": 0.5, "screw_tilt": 0.2, "squareness": 1, "align": 1}
// set: {"space": 0, "arrangement": 2, "mirrors": 2, "n": 7, "poles": 0, "height": 1.2, "color_mode": 1, "mode": 0, "screw": 0, "screw_tilt": 0.2, "squareness": 1, "align": 1}
// set: {"space": 0, "arrangement": 3, "mirrors": 0, "n": 7, "poles": 0, "height": 1.2, "color_mode": 2, "mode": 1, "screw": 0, "screw_tilt": 0.2, "squareness": 1.6, "align": 1}
// set: {"space": 0, "arrangement": 4, "mirrors": 1, "n": 7, "poles": 0, "height": 1.2, "color_mode": 1, "mode": 0, "screw": 0, "screw_tilt": 0.2, "squareness": 1, "align": 1}
// set: {"space": 0, "arrangement": 5, "mirrors": 2, "n": 7, "poles": 0, "height": 1.2, "color_mode": 2, "mode": 1, "screw": 0.5, "screw_tilt": 0.2, "squareness": 1, "align": 1}
// set: {"space": 0, "arrangement": 6, "mirrors": 0, "n": 7, "poles": 0, "height": 1.2, "color_mode": 1, "mode": 0, "screw": 0, "screw_tilt": 0.2, "squareness": 1, "align": 1}
// set: {"space": 0, "arrangement": 7, "mirrors": 1, "n": 7, "poles": 0.9, "height": 1.2, "color_mode": 2, "mode": 1, "screw": 0, "screw_tilt": 0.2, "squareness": 1, "align": 1}
// set: {"space": 0, "arrangement": 8, "mirrors": 2, "n": 7, "poles": 0, "height": 1.2, "color_mode": 1, "mode": 0, "screw": 0, "screw_tilt": 0.2, "squareness": 1, "align": 1}
// set: {"space": 1, "lattice": 0, "translate": 0.5, "tiles": 4, "radius": 0.9, "inner": 1, "inner_radius": 0.8, "screw": 0, "mode": 0, "color_mode": 2}
// set: {"space": 1, "lattice": 1, "translate": 0.5, "tiles": 4, "radius": 0.9, "inner": 1, "inner_radius": 0.8, "screw": 0.4, "mode": 1, "color_mode": 2}
// set: {"space": 1, "lattice": 2, "translate": 0.5, "tiles": 4, "radius": 0.9, "inner": 1, "inner_radius": 0.8, "screw": 0, "mode": 0, "color_mode": 2}
// set: {"space": 0, "arrangement": 0, "fill": 0.3, "fill_mode": 0, "fill_size": 0.7, "show_seeds": 1, "inner": 1, "outer": 0, "n": 6, "lattice": 2, "cutaway": 0, "cut_offset": 0.1}
// set: {"space": 1, "arrangement": 2, "fill": 0.3, "fill_mode": 1, "fill_size": 0.7, "show_seeds": 1, "inner": 1, "outer": 0, "n": 6, "lattice": 2, "cutaway": 1, "cut_offset": 0.1}
// set: {"space": 0, "arrangement": 4, "fill": 0.3, "fill_mode": 2, "fill_size": 0.7, "show_seeds": 1, "inner": 1, "outer": 0.5, "n": 6, "lattice": 2, "cutaway": 2, "cut_offset": 0.1}
// set: {"space": 1, "arrangement": 7, "fill": 0.3, "fill_mode": 3, "fill_size": 0.7, "show_seeds": 1, "inner": 1, "outer": 0, "n": 6, "lattice": 2, "cutaway": 3, "cut_offset": 0.1}
// set: {"space": 0, "arrangement": 8, "fill": 0.3, "fill_mode": 4, "fill_size": 0.7, "show_seeds": 1, "inner": 1, "outer": 0, "n": 6, "lattice": 2, "cutaway": 0, "cut_offset": 0.1}
int kl3_hs = ((int) __kleinian3D_space == 1);
int kl3_arr = min(max((int) __kleinian3D_arrangement, 0), 8);
int kl3_n = min(max((int) __kleinian3D_n, 3), 48);
int kl3_lat = min(max((int) __kleinian3D_lattice, 0), 2);
int kl3_tiles = max((int) __kleinian3D_tiles, 1);
float kl3_rho = 1.f, kl3_hh = 0.f, kl3_tan = 0.f;
float kl3_poleD = 0.f, kl3_rPole = 0.f;
float kl3_rGen, kl3_Rm = 0.f, kl3_dF = 0.f, kl3_RF = 0.f, kl3_rIn = 0.f, kl3_rOut = 0.f, kl3_innerW = 0.f, kl3_outerW = 0.f, kl3_transW = 0.f, kl3_bound;
int kl3_NV, kl3_NF, kl3_nDir = 2;
float kl3_per = 1.f, kl3_tbx = 0.f, kl3_tby = 1.f, kl3_dualX = 0.5f, kl3_dualY = 0.5f;
if (kl3_hs) {
  kl3_per = (fabsf(__kleinian3D_period) > 1.0e-6f) ? fabsf(__kleinian3D_period) : 1.0e-6f;
  kl3_rGen = fmaxf(__kleinian3D_radius, 1.0e-3f) * 0.5f * kl3_per;
  float kl3_dd;
  if (kl3_lat == 0) { kl3_tbx = 0.f; kl3_tby = 0.f; kl3_dualX = 0.5f * kl3_per; kl3_dualY = 0.f; kl3_dd = 0.5f * kl3_per; }
  else if (kl3_lat == 2) { kl3_tbx = 0.5f * kl3_per; kl3_tby = kl3_per * 0.86602540378f; kl3_dualX = 0.5f * kl3_per; kl3_dualY = kl3_per * 0.28867513459f; kl3_dd = kl3_per * 0.57735026919f; }
  else { kl3_tbx = 0.f; kl3_tby = kl3_per; kl3_dualX = 0.5f * kl3_per; kl3_dualY = 0.5f * kl3_per; kl3_dd = kl3_per * 0.70710678119f; }
  kl3_NV = 1; kl3_NF = 0;
  float kl3_dt = kl3_dd - kl3_rGen;
  kl3_rIn = (__kleinian3D_inner > 0.f && kl3_dt > 0.f) ? __kleinian3D_inner_radius * kl3_dt : 0.f;
  if (kl3_rIn < 1.0e-3f * kl3_per) kl3_rIn = 0.f;
  kl3_innerW = (kl3_rIn > 0.f) ? __kleinian3D_inner : 0.f;
  kl3_transW = (__kleinian3D_translate > 0.f) ? __kleinian3D_translate : 0.f;
  kl3_nDir = (kl3_lat == 0) ? 2 : 4;
  kl3_bound = kl3_per;
} else {
  if (kl3_arr == 1) kl3_tan = 0.70710678119f;
  else if (kl3_arr == 2) kl3_tan = 0.57735026919f;
  else if (kl3_arr == 3) kl3_tan = 0.52573111212f;
  else if (kl3_arr == 4) kl3_tan = 0.35682208977f;
  else if (kl3_arr == 5) kl3_tan = 0.5f;
  else if (kl3_arr == 6) kl3_tan = 0.30901699437f;
  else if (kl3_arr == 7) kl3_tan = sinf(3.14159265359f / (float) kl3_n);
  else if (kl3_arr == 8) {
    float kl3_kq = (cosf(3.14159265359f / (float) kl3_n) - cosf(6.28318530718f / (float) kl3_n)) / 2.f;
    kl3_hh = fminf(0.999f, fabsf(__kleinian3D_height) * sqrtf(kl3_kq / (1.f + kl3_kq)));
    kl3_rho = sqrtf(1.f - kl3_hh * kl3_hh);
    float kl3_inRing = kl3_rho * sinf(3.14159265359f / (float) kl3_n);
    float kl3_cross = 0.5f * sqrtf(2.f * kl3_rho * kl3_rho * (1.f - cosf(3.14159265359f / (float) kl3_n)) + 4.f * kl3_hh * kl3_hh);
    kl3_tan = fminf(kl3_inRing, kl3_cross);
  }
  else kl3_tan = 0.81649658093f;
  kl3_rGen = fmaxf(__kleinian3D_radius, 1.0e-3f) * kl3_tan;
  if (kl3_arr == 7 && __kleinian3D_poles > 0.f) {
    float kl3_rp = sqrtf(1.f + __kleinian3D_poles * __kleinian3D_poles) - kl3_rGen;
    if (kl3_rp > 1.0e-3f) { kl3_poleD = __kleinian3D_poles; kl3_rPole = kl3_rp; }
  }
  int kl3_nVert = (kl3_arr == 1) ? 6 : (kl3_arr == 2) ? 8 : (kl3_arr == 3) ? 12 : (kl3_arr == 4) ? 20 : (kl3_arr == 5) ? 12 : (kl3_arr == 6) ? 30
      : (kl3_arr == 7) ? kl3_n + ((kl3_rPole > 0.f) ? 2 : 0) : (kl3_arr == 8) ? 2 * kl3_n : 4;
  kl3_Rm = (kl3_rGen < 0.999f) ? sqrtf(1.f - kl3_rGen * kl3_rGen) : 0.f;
  int kl3_nFace = (kl3_arr == 0) ? 4 : (kl3_arr == 1) ? 8 : (kl3_arr == 2) ? 6 : (kl3_arr == 3) ? 20 : (kl3_arr == 4) ? 12 : 0;
  int kl3_faces = (kl3_nFace > 0 && kl3_Rm > 0.f);
  if (kl3_faces) {
    float kl3_fvc = (kl3_arr == 0) ? (1.f / 3.f) : (kl3_arr <= 2) ? 0.57735026919f : 0.79465447229f;
    kl3_dF = kl3_Rm * kl3_Rm / kl3_fvc;
    kl3_faces = kl3_dF > kl3_Rm * 1.000001f;
    kl3_RF = kl3_faces ? sqrtf(kl3_dF * kl3_dF - kl3_Rm * kl3_Rm) : 0.f;
  }
  int kl3_mir = (int) __kleinian3D_mirrors;
  kl3_NV = (kl3_mir == 1 && kl3_faces) ? 0 : kl3_nVert;
  kl3_NF = (kl3_mir != 0 && kl3_faces) ? kl3_nFace : 0;
  float kl3_inT = 1.f - kl3_rGen;
  kl3_rIn = (__kleinian3D_inner > 0.f && kl3_inT > 0.f) ? __kleinian3D_inner_radius * kl3_inT : 0.f;
  if (kl3_rIn < 1.0e-3f) kl3_rIn = 0.f;
  kl3_innerW = (kl3_rIn > 0.f) ? __kleinian3D_inner : 0.f;
  kl3_rOut = (__kleinian3D_outer > 0.f) ? fabsf(__kleinian3D_outer_radius) * (1.f + kl3_rGen) : 0.f;
  kl3_outerW = (kl3_rOut > 0.f) ? __kleinian3D_outer : 0.f;
  float kl3_maxR = fmaxf(kl3_rGen, fmaxf(kl3_rGen * fabsf(__kleinian3D_alternate), kl3_rPole));
  kl3_bound = fmaxf(1.f, fabsf(__kleinian3D_stretch)) * fmaxf(1.f, kl3_poleD) + kl3_maxR;
}
int kl3_base = kl3_NV + kl3_NF;
float kl3_screwW = (__kleinian3D_screw > 0.f) ? __kleinian3D_screw : 0.f;
float kl3_sK = fmaxf(fabsf(__kleinian3D_screw_scale), 1.0e-6f);
float kl3_sCos = cosf(3.14159265359f * __kleinian3D_screw_angle), kl3_sSin = sinf(3.14159265359f * __kleinian3D_screw_angle);
float kl3_stl = 3.14159265359f * __kleinian3D_screw_tilt, kl3_stu = 3.14159265359f * __kleinian3D_screw_turn;
float kl3_sax = sinf(kl3_stu) * sinf(kl3_stl), kl3_say = -cosf(kl3_stu) * sinf(kl3_stl), kl3_saz = cosf(kl3_stl);
float kl3_sR0 = (kl3_Rm > 0.f) ? kl3_Rm : 1.f;
float kl3_cr = cosf(3.14159265359f * __kleinian3D_rotation), kl3_sr = sinf(3.14159265359f * __kleinian3D_rotation);
float kl3_ct = cosf(3.14159265359f * __kleinian3D_tilt), kl3_st = sinf(3.14159265359f * __kleinian3D_tilt);
float kl3_sc = (fabsf(__kleinian3D_scale) > 1.0e-12f) ? __kleinian3D_scale : 1.0e-12f;
float kl3_e = __kleinian3D_squareness;
int kl3_align = (int) __kleinian3D_align;
int kl3_cmode = (int) __kleinian3D_color_mode;
int kl3_fmode = (int) __kleinian3D_fill_mode;
int kl3_cut = (int) __kleinian3D_cutaway;
float kl3_cs = __kleinian3D_color_speed;
float kl3_c0 = __pal;
float kl3_vx, kl3_vy, kl3_vz; int kl3_mt;
float kl3_rx = 0.f, kl3_ry = 0.f, kl3_rz = 0.f;
float kl3_hsOx = 0.f, kl3_hsOy = 0.f;
if (__kleinian3D_fill > 0.f && RANDFLOAT() < __kleinian3D_fill) {
  float kl3_ox = 0.f, kl3_oy = 0.f, kl3_oz = 0.f;
  float kl3_slot = -1.f;
  if (kl3_hs && (kl3_fmode == 2 || kl3_fmode == 3)) {
    float kl3_T = (float) kl3_tiles;
    for (int kl3_t = 0; kl3_t < 24; kl3_t++) {
      float kl3_u = RANDFLOAT() * kl3_T;
      float kl3_v = RANDFLOAT() * ((kl3_lat == 0) ? 1.f : kl3_T);
      float kl3_z = RANDFLOAT() * kl3_per;
      float kl3_x, kl3_y;
      if (kl3_lat == 0) { kl3_x = kl3_u * kl3_per; kl3_y = (2.f * kl3_v - 1.f) * kl3_per; }
      else { kl3_x = kl3_u * kl3_per + kl3_v * kl3_tbx; kl3_y = kl3_v * kl3_tby; }
      if (kleinian3D_insideHS(kl3_x, kl3_y, kl3_z, kl3_lat, kl3_per, kl3_tbx, kl3_tby, kl3_rGen, kl3_rIn, kl3_dualX, kl3_dualY, kl3_e, kl3_align)) continue;
      kl3_ox = kl3_x; kl3_oy = kl3_y; kl3_oz = kl3_z;
      kl3_slot = 1.f;
      break;
    }
  } else if (kl3_hs && kl3_fmode == 4) {
    int kl3_k = kleinian3D_pick(RANDFLOAT(), kl3_base, kl3_innerW, kl3_outerW, kl3_screwW, kl3_transW, kl3_nDir, 0);
    if (kl3_k >= 0) {
      { float kl3_c1 = RANDFLOAT(); float kl3_c2 = RANDFLOAT(); kleinian3D_cell(kl3_c1, kl3_c2, kl3_lat, kl3_per, kl3_tbx, kl3_tby, kl3_tiles, &kl3_hsOx, &kl3_hsOy); }
      float kl3_r = kleinian3D_mirror(kl3_k, kl3_hs, kl3_arr, kl3_n, kl3_NV, kl3_NF, kl3_rGen, __kleinian3D_alternate, kl3_rPole, kl3_poleD, kl3_rho, kl3_hh, kl3_dF, kl3_RF, kl3_rIn, kl3_rOut, __kleinian3D_stretch, kl3_cr, kl3_sr, kl3_ct, kl3_st, kl3_dualX, kl3_dualY, kl3_hsOx, kl3_hsOy, &kl3_vx, &kl3_vy, &kl3_vz, &kl3_mt);
      float kl3_uz = RANDFLOAT();
      float kl3_ph = 6.28318530718f * RANDFLOAT();
      float kl3_rr = sqrtf(fmaxf(0.f, 1.f - kl3_uz * kl3_uz));
      float kl3_ux = kl3_rr * cosf(kl3_ph), kl3_uy = kl3_rr * sinf(kl3_ph);
      float kl3_R = kleinian3D_boundary(kl3_hs, kl3_mt, kl3_r, kl3_e, kl3_align, kl3_ux, kl3_uy, kl3_uz, kl3_vx, kl3_vy, kl3_vz);
      kl3_ox = kl3_vx + kl3_R * kl3_ux; kl3_oy = kl3_vy + kl3_R * kl3_uy; kl3_oz = kl3_vz + kl3_R * kl3_uz;
      kl3_slot = (kl3_k >= kl3_base) ? ((kl3_k == kl3_base) ? 1.f : 0.f) : (float) kl3_k / (float) max(kl3_base - 1, 1);
    }
  } else if (!kl3_hs && kl3_fmode == 2) {
    int kl3_cnt = kl3_base + ((kl3_rIn > 0.f) ? 1 : 0);
    for (int kl3_t = 0; kl3_t < 24; kl3_t++) {
      float kl3_x = (2.f * RANDFLOAT() - 1.f) * kl3_bound;
      float kl3_y = (2.f * RANDFLOAT() - 1.f) * kl3_bound;
      float kl3_z = (2.f * RANDFLOAT() - 1.f) * kl3_bound;
      if (kl3_x * kl3_x + kl3_y * kl3_y + kl3_z * kl3_z >= kl3_bound * kl3_bound) continue;
      int kl3_in = 0;
      for (int kl3_j = 0; kl3_j < kl3_cnt; kl3_j++) {
        float kl3_r = kleinian3D_mirror(kl3_j, kl3_hs, kl3_arr, kl3_n, kl3_NV, kl3_NF, kl3_rGen, __kleinian3D_alternate, kl3_rPole, kl3_poleD, kl3_rho, kl3_hh, kl3_dF, kl3_RF, kl3_rIn, kl3_rOut, __kleinian3D_stretch, kl3_cr, kl3_sr, kl3_ct, kl3_st, kl3_dualX, kl3_dualY, kl3_hsOx, kl3_hsOy, &kl3_vx, &kl3_vy, &kl3_vz, &kl3_mt);
        float kl3_dx = kl3_x - kl3_vx, kl3_dy = kl3_y - kl3_vy, kl3_dz = kl3_z - kl3_vz;
        float kl3_d = sqrtf(kl3_dx * kl3_dx + kl3_dy * kl3_dy + kl3_dz * kl3_dz);
        if (kl3_d < 1.0e-12f) { kl3_in = 1; break; }
        if (kl3_d < kleinian3D_boundary(kl3_hs, kl3_mt, kl3_r, kl3_e, kl3_align, kl3_dx / kl3_d, kl3_dy / kl3_d, kl3_dz / kl3_d, kl3_vx, kl3_vy, kl3_vz)) { kl3_in = 1; break; }
      }
      if (kl3_in) continue;
      kl3_ox = kl3_x; kl3_oy = kl3_y; kl3_oz = kl3_z;
      kl3_slot = 1.f;
      break;
    }
  } else if (!kl3_hs && kl3_fmode == 3 && kl3_Rm > 0.f) {
    float kl3_sbf = (fabsf(kl3_e - 1.f) < 1.0e-6f || fabsf(kl3_e) >= 1.f) ? 1.f : powf(3.f, 0.5f - fmaxf(fabsf(kl3_e), 1.0e-3f) / 2.f);
    for (int kl3_t = 0; kl3_t < 8; kl3_t++) {
      float kl3_uz = 2.f * RANDFLOAT() - 1.f;
      float kl3_ph = 6.28318530718f * RANDFLOAT();
      float kl3_rr = sqrtf(fmaxf(0.f, 1.f - kl3_uz * kl3_uz));
      float kl3_ux = kl3_rr * cosf(kl3_ph), kl3_uy = kl3_rr * sinf(kl3_ph);
      float kl3_a = 0.f;
      if (kl3_rIn > 0.f) {
        float kl3_ri = kleinian3D_mirror(kl3_base, kl3_hs, kl3_arr, kl3_n, kl3_NV, kl3_NF, kl3_rGen, __kleinian3D_alternate, kl3_rPole, kl3_poleD, kl3_rho, kl3_hh, kl3_dF, kl3_RF, kl3_rIn, kl3_rOut, __kleinian3D_stretch, kl3_cr, kl3_sr, kl3_ct, kl3_st, kl3_dualX, kl3_dualY, kl3_hsOx, kl3_hsOy, &kl3_vx, &kl3_vy, &kl3_vz, &kl3_mt);
        kl3_a = kleinian3D_boundary(kl3_hs, kl3_mt, kl3_ri, kl3_e, kl3_align, kl3_ux, kl3_uy, kl3_uz, kl3_vx, kl3_vy, kl3_vz);
      }
      float kl3_b = kl3_Rm;
      for (int kl3_j = 0; kl3_j < kl3_base; kl3_j++) {
        float kl3_r = kleinian3D_mirror(kl3_j, kl3_hs, kl3_arr, kl3_n, kl3_NV, kl3_NF, kl3_rGen, __kleinian3D_alternate, kl3_rPole, kl3_poleD, kl3_rho, kl3_hh, kl3_dF, kl3_RF, kl3_rIn, kl3_rOut, __kleinian3D_stretch, kl3_cr, kl3_sr, kl3_ct, kl3_st, kl3_dualX, kl3_dualY, kl3_hsOx, kl3_hsOy, &kl3_vx, &kl3_vy, &kl3_vz, &kl3_mt);
        float kl3_rb = (kl3_mt == 0) ? kl3_r * kl3_sbf : kl3_r;
        float kl3_cu = kl3_ux * kl3_vx + kl3_uy * kl3_vy + kl3_uz * kl3_vz;
        float kl3_cc = kl3_vx * kl3_vx + kl3_vy * kl3_vy + kl3_vz * kl3_vz;
        if (kl3_cc <= kl3_rb * kl3_rb) { kl3_b = 0.f; break; }
        float kl3_disc = kl3_cu * kl3_cu - (kl3_cc - kl3_rb * kl3_rb);
        if (kl3_cu > 0.f && kl3_disc >= 0.f) { float kl3_th = kl3_cu - sqrtf(kl3_disc); if (kl3_th < kl3_b) kl3_b = kl3_th; }
      }
      if (kl3_b <= kl3_a * 1.000001f) continue;
      float kl3_tt = cbrtf(kl3_a * kl3_a * kl3_a + RANDFLOAT() * (kl3_b * kl3_b * kl3_b - kl3_a * kl3_a * kl3_a));
      kl3_ox = kl3_tt * kl3_ux; kl3_oy = kl3_tt * kl3_uy; kl3_oz = kl3_tt * kl3_uz;
      kl3_slot = 1.f;
      break;
    }
  } else if (!kl3_hs && kl3_fmode == 4) {
    for (int kl3_t = 0; kl3_t < 12; kl3_t++) {
      int kl3_k = kleinian3D_pick(RANDFLOAT(), kl3_base, kl3_innerW, kl3_outerW, kl3_screwW, kl3_transW, kl3_nDir, 0);
      if (kl3_k < 0) break;
      float kl3_r = kleinian3D_mirror(kl3_k, kl3_hs, kl3_arr, kl3_n, kl3_NV, kl3_NF, kl3_rGen, __kleinian3D_alternate, kl3_rPole, kl3_poleD, kl3_rho, kl3_hh, kl3_dF, kl3_RF, kl3_rIn, kl3_rOut, __kleinian3D_stretch, kl3_cr, kl3_sr, kl3_ct, kl3_st, kl3_dualX, kl3_dualY, kl3_hsOx, kl3_hsOy, &kl3_vx, &kl3_vy, &kl3_vz, &kl3_mt);
      float kl3_r1 = RANDFLOAT(), kl3_r2 = RANDFLOAT();
      float kl3_x, kl3_y, kl3_z;
      if (kl3_mt == 1 || kl3_mt == 3 || fabsf(kl3_e - 1.f) < 1.0e-6f) {
        float kl3_cl = sqrtf(kl3_vx * kl3_vx + kl3_vy * kl3_vy + kl3_vz * kl3_vz);
        float kl3_ax, kl3_ay, kl3_az, kl3_kap;
        if (kl3_cl < 1.0e-12f) { kl3_ax = 0.f; kl3_ay = 0.f; kl3_az = 1.f; kl3_kap = (kl3_Rm <= 0.f || kl3_r < kl3_Rm) ? -1.f : 2.f; }
        else { kl3_ax = -kl3_vx / kl3_cl; kl3_ay = -kl3_vy / kl3_cl; kl3_az = -kl3_vz / kl3_cl;
          kl3_kap = (kl3_Rm > 0.f) ? -((kl3_Rm * kl3_Rm - kl3_cl * kl3_cl - kl3_r * kl3_r) / (2.f * kl3_r)) / kl3_cl : -1.f; }
        if (kl3_kap >= 1.f) continue;
        kl3_kap = fmaxf(kl3_kap, -1.f) + 1.0e-6f;
        float kl3_cp = kl3_kap + (1.f - kl3_kap) * kl3_r1;
        float kl3_sp = sqrtf(fmaxf(0.f, 1.f - kl3_cp * kl3_cp));
        float kl3_ps = 6.28318530718f * kl3_r2;
        float kl3_hx = 0.f, kl3_hy = 0.f, kl3_hz = 1.f;
        if (fabsf(kl3_az) > 0.9f) { kl3_hx = 1.f; kl3_hz = 0.f; }
        float kl3_e1x = kl3_hy * kl3_az - kl3_hz * kl3_ay, kl3_e1y = kl3_hz * kl3_ax - kl3_hx * kl3_az, kl3_e1z = kl3_hx * kl3_ay - kl3_hy * kl3_ax;
        float kl3_el = sqrtf(kl3_e1x * kl3_e1x + kl3_e1y * kl3_e1y + kl3_e1z * kl3_e1z);
        kl3_e1x /= kl3_el; kl3_e1y /= kl3_el; kl3_e1z /= kl3_el;
        float kl3_e2x = kl3_ay * kl3_e1z - kl3_az * kl3_e1y, kl3_e2y = kl3_az * kl3_e1x - kl3_ax * kl3_e1z, kl3_e2z = kl3_ax * kl3_e1y - kl3_ay * kl3_e1x;
        float kl3_ux = kl3_cp * kl3_ax + kl3_sp * (cosf(kl3_ps) * kl3_e1x + sinf(kl3_ps) * kl3_e2x);
        float kl3_uy = kl3_cp * kl3_ay + kl3_sp * (cosf(kl3_ps) * kl3_e1y + sinf(kl3_ps) * kl3_e2y);
        float kl3_uz = kl3_cp * kl3_az + kl3_sp * (cosf(kl3_ps) * kl3_e1z + sinf(kl3_ps) * kl3_e2z);
        kl3_x = kl3_vx + kl3_r * kl3_ux; kl3_y = kl3_vy + kl3_r * kl3_uy; kl3_z = kl3_vz + kl3_r * kl3_uz;
      } else {
        float kl3_uz = 2.f * kl3_r1 - 1.f;
        float kl3_ph = 6.28318530718f * kl3_r2;
        float kl3_rr = sqrtf(fmaxf(0.f, 1.f - kl3_uz * kl3_uz));
        float kl3_ux = kl3_rr * cosf(kl3_ph), kl3_uy = kl3_rr * sinf(kl3_ph);
        float kl3_R = kleinian3D_boundary(kl3_hs, kl3_mt, kl3_r, kl3_e, kl3_align, kl3_ux, kl3_uy, kl3_uz, kl3_vx, kl3_vy, kl3_vz);
        kl3_x = kl3_vx + kl3_R * kl3_ux; kl3_y = kl3_vy + kl3_R * kl3_uy; kl3_z = kl3_vz + kl3_R * kl3_uz;
      }
      if (kl3_Rm > 0.f && kl3_x * kl3_x + kl3_y * kl3_y + kl3_z * kl3_z >= kl3_Rm * kl3_Rm) continue;
      kl3_ox = kl3_x; kl3_oy = kl3_y; kl3_oz = kl3_z;
      kl3_slot = (kl3_k >= kl3_base) ? ((kl3_k == kl3_base) ? 1.f : 0.f) : (float) kl3_k / (float) max(kl3_base - 1, 1);
      break;
    }
  }
  if (kl3_slot < 0.f) {
    int kl3_k = kleinian3D_pick(RANDFLOAT(), kl3_base, kl3_innerW, kl3_outerW, kl3_screwW, kl3_transW, kl3_nDir, 0);
    if (kl3_k >= 0) {
      if (kl3_hs) { float kl3_c1 = RANDFLOAT(); float kl3_c2 = RANDFLOAT(); kleinian3D_cell(kl3_c1, kl3_c2, kl3_lat, kl3_per, kl3_tbx, kl3_tby, kl3_tiles, &kl3_hsOx, &kl3_hsOy); }
      float kl3_r = kleinian3D_mirror(kl3_k, kl3_hs, kl3_arr, kl3_n, kl3_NV, kl3_NF, kl3_rGen, __kleinian3D_alternate, kl3_rPole, kl3_poleD, kl3_rho, kl3_hh, kl3_dF, kl3_RF, kl3_rIn, kl3_rOut, __kleinian3D_stretch, kl3_cr, kl3_sr, kl3_ct, kl3_st, kl3_dualX, kl3_dualY, kl3_hsOx, kl3_hsOy, &kl3_vx, &kl3_vy, &kl3_vz, &kl3_mt);
      float kl3_uz = 2.f * RANDFLOAT() - 1.f;
      float kl3_ph = 6.28318530718f * RANDFLOAT();
      float kl3_rr = sqrtf(fmaxf(0.f, 1.f - kl3_uz * kl3_uz));
      float kl3_ux = kl3_rr * cosf(kl3_ph), kl3_uy = kl3_rr * sinf(kl3_ph);
      float kl3_R = kleinian3D_boundary(kl3_hs, kl3_mt, kl3_r, kl3_e, kl3_align, kl3_ux, kl3_uy, kl3_uz, kl3_vx, kl3_vy, kl3_vz);
      float kl3_t = (kl3_fmode == 1) ? 1.f : cbrtf(RANDFLOAT());
      float kl3_ext = ((kl3_fmode <= 1) ? __kleinian3D_fill_size : 1.f) * kl3_t * kl3_R;
      kl3_ox = kl3_vx + kl3_ext * kl3_ux;
      kl3_oy = kl3_vy + kl3_ext * kl3_uy;
      kl3_oz = kl3_vz + kl3_ext * kl3_uz;
      if (kl3_hs) kl3_oz = fabsf(kl3_oz);
      kl3_slot = (kl3_k >= kl3_base) ? ((kl3_k == kl3_base) ? 1.f : 0.f) : (float) kl3_k / (float) max(kl3_base - 1, 1);
    } else kl3_slot = 1.f;
  }
  if (kl3_hs) kleinian3D_wrap(&kl3_ox, &kl3_oy, kl3_lat, kl3_per, kl3_tbx, kl3_tby, kl3_tiles);
  __px += __kleinian3D * kl3_sc * kl3_ox;
  __py += __kleinian3D * kl3_sc * kl3_oy;
  __pz += __kleinian3D * kl3_sc * kl3_oz;
  __doHide = ((int) __kleinian3D_show_seeds == 0) || kleinian3D_cut(kl3_cut, __kleinian3D_cut_offset, __kleinian3D * kl3_sc * kl3_ox, __kleinian3D * kl3_sc * kl3_oy, __kleinian3D * kl3_sc * kl3_oz);
  if (kl3_cmode == 2) __pal = 0.f;
  else if (kl3_cmode == 1) __pal = kl3_slot;
} else {
  int kl3_setHide = (__kleinian3D_fill > 0.f || kl3_cut != 0);
  float kl3_qx = __x / kl3_sc, kl3_qy = __y / kl3_sc, kl3_qz = __z / kl3_sc;
  int kl3_k = kleinian3D_pick(RANDFLOAT(), kl3_base, kl3_innerW, kl3_outerW, kl3_screwW, kl3_transW, kl3_nDir, 1);
  int kl3_ident = (kl3_k < 0);
  int kl3_kind = 0;
  if (!kl3_ident) {
    int kl3_isMir = kl3_k < kl3_base + 2;
    float kl3_r = 0.f, kl3_R = 0.f, kl3_dx = 0.f, kl3_dy = 0.f, kl3_dz = 0.f, kl3_d2 = 0.f, kl3_d = 0.f;
    if (kl3_isMir) {
      if (kl3_hs) kleinian3D_neighbour(RANDFLOAT(), kl3_qx, kl3_qy, kl3_k, kl3_lat, kl3_per, kl3_tbx, kl3_tby, kl3_dualX, kl3_dualY, &kl3_hsOx, &kl3_hsOy);
      kl3_r = kleinian3D_mirror(kl3_k, kl3_hs, kl3_arr, kl3_n, kl3_NV, kl3_NF, kl3_rGen, __kleinian3D_alternate, kl3_rPole, kl3_poleD, kl3_rho, kl3_hh, kl3_dF, kl3_RF, kl3_rIn, kl3_rOut, __kleinian3D_stretch, kl3_cr, kl3_sr, kl3_ct, kl3_st, kl3_dualX, kl3_dualY, kl3_hsOx, kl3_hsOy, &kl3_vx, &kl3_vy, &kl3_vz, &kl3_mt);
      kl3_dx = kl3_qx - kl3_vx; kl3_dy = kl3_qy - kl3_vy; kl3_dz = kl3_qz - kl3_vz;
      kl3_d2 = kl3_dx * kl3_dx + kl3_dy * kl3_dy + kl3_dz * kl3_dz;
      kl3_d = sqrtf(kl3_d2);
      kl3_R = (kl3_d > 1.0e-12f) ? kleinian3D_boundary(kl3_hs, kl3_mt, kl3_r, kl3_e, kl3_align, kl3_dx / kl3_d, kl3_dy / kl3_d, kl3_dz / kl3_d, kl3_vx, kl3_vy, kl3_vz) : kl3_r;
    }
    if ((int) __kleinian3D_mode == 1) {
      int kl3_tries = 0;
      while (kl3_isMir && (kl3_d <= kl3_R) && kl3_tries < 4) {
        kl3_k = kleinian3D_pick(RANDFLOAT(), kl3_base, kl3_innerW, kl3_outerW, kl3_screwW, kl3_transW, kl3_nDir, 1);
        kl3_isMir = kl3_k < kl3_base + 2;
        if (kl3_isMir) {
          if (kl3_hs) kleinian3D_neighbour(RANDFLOAT(), kl3_qx, kl3_qy, kl3_k, kl3_lat, kl3_per, kl3_tbx, kl3_tby, kl3_dualX, kl3_dualY, &kl3_hsOx, &kl3_hsOy);
          kl3_r = kleinian3D_mirror(kl3_k, kl3_hs, kl3_arr, kl3_n, kl3_NV, kl3_NF, kl3_rGen, __kleinian3D_alternate, kl3_rPole, kl3_poleD, kl3_rho, kl3_hh, kl3_dF, kl3_RF, kl3_rIn, kl3_rOut, __kleinian3D_stretch, kl3_cr, kl3_sr, kl3_ct, kl3_st, kl3_dualX, kl3_dualY, kl3_hsOx, kl3_hsOy, &kl3_vx, &kl3_vy, &kl3_vz, &kl3_mt);
          kl3_dx = kl3_qx - kl3_vx; kl3_dy = kl3_qy - kl3_vy; kl3_dz = kl3_qz - kl3_vz;
          kl3_d2 = kl3_dx * kl3_dx + kl3_dy * kl3_dy + kl3_dz * kl3_dz;
          kl3_d = sqrtf(kl3_d2);
          kl3_R = (kl3_d > 1.0e-12f) ? kleinian3D_boundary(kl3_hs, kl3_mt, kl3_r, kl3_e, kl3_align, kl3_dx / kl3_d, kl3_dy / kl3_d, kl3_dz / kl3_d, kl3_vx, kl3_vy, kl3_vz) : kl3_r;
        }
        kl3_tries++;
      }
      if (kl3_isMir && kl3_d <= kl3_R) kl3_ident = 1;
    }
    if (!kl3_ident) {
      if (kl3_isMir) {
        if (!(kl3_d > 1.0e-12f)) kl3_ident = 1;
        else {
          float kl3_f = kl3_R * kl3_R / kl3_d2;
          kl3_rx = kl3_vx + kl3_f * kl3_dx; kl3_ry = kl3_vy + kl3_f * kl3_dy; kl3_rz = kl3_vz + kl3_f * kl3_dz;
          kl3_kind = 0;
        }
      } else if (kl3_k == kl3_base + 2 || kl3_k == kl3_base + 3) {
        if (!kleinian3D_screw(kl3_qx, kl3_qy, kl3_qz, kl3_k == kl3_base + 2, kl3_hs, kl3_sK, kl3_sCos, kl3_sSin, kl3_sax, kl3_say, kl3_saz, kl3_sR0, &kl3_rx, &kl3_ry, &kl3_rz)) kl3_ident = 1;
        kl3_kind = 1;
      } else {
        int kl3_dir = kl3_k - kl3_base - 4;
        float kl3_tx = (kl3_dir < 2) ? kl3_per : kl3_tbx;
        float kl3_ty = (kl3_dir < 2) ? 0.f : kl3_tby;
        float kl3_sg = ((kl3_dir & 1) == 0) ? 1.f : -1.f;
        kl3_rx = kl3_qx + kl3_sg * kl3_tx; kl3_ry = kl3_qy + kl3_sg * kl3_ty; kl3_rz = kl3_qz;
        kl3_kind = 2;
      }
    }
  }
  if (kl3_ident) {
    __px += __kleinian3D * __x; __py += __kleinian3D * __y; __pz += __kleinian3D * __z;
    if (kl3_setHide) __doHide = kleinian3D_cut(kl3_cut, __kleinian3D_cut_offset, __kleinian3D * __x, __kleinian3D * __y, __kleinian3D * __z);
  } else {
    if (kl3_hs) kleinian3D_wrap(&kl3_rx, &kl3_ry, kl3_lat, kl3_per, kl3_tbx, kl3_tby, kl3_tiles);
    float kl3_fx = __kleinian3D * kl3_sc * kl3_rx, kl3_fy = __kleinian3D * kl3_sc * kl3_ry, kl3_fz = __kleinian3D * kl3_sc * kl3_rz;
    __px += kl3_fx; __py += kl3_fy; __pz += kl3_fz;
    if (kl3_setHide) __doHide = kleinian3D_cut(kl3_cut, __kleinian3D_cut_offset, kl3_fx, kl3_fy, kl3_fz);
    if (kl3_cmode == 1) {
      if (kl3_kind == 2) __pal = kl3_c0;
      else {
        float kl3_slot = (kl3_kind == 1) ? 0.5f : ((kl3_k >= kl3_base) ? ((kl3_k == kl3_base) ? 1.f : 0.f) : (float) kl3_k / (float) max(kl3_base - 1, 1));
        __pal = kl3_c0 * (1.f - kl3_cs) + kl3_cs * kl3_slot;
      }
    } else if (kl3_cmode == 2) {
      __pal = (kl3_kind == 2) ? kl3_c0 : kl3_c0 + (1.f - kl3_c0) * kl3_cs;
    }
    if (kl3_cmode != 0) __pal = fminf(1.f, fmaxf(0.f, __pal));
  }
}
// helpers
__device__ void kleinian3D_A(int i, float *x, float *y, float *z) {
  *x = ((i & 1) != 0) ? -1.f : 1.f; *y = ((i & 2) != 0) ? -1.f : 1.f; *z = ((i & 4) != 0) ? -1.f : 1.f;
}
__device__ void kleinian3D_B(int kk, float u, float v, float *x, float *y, float *z) {
  int p = kk / 4; int i = kk % 4;
  float su = ((i & 1) != 0) ? -u : u;
  float sv = ((i & 2) != 0) ? -v : v;
  if (p == 0) { *x = 0.f; *y = su; *z = sv; }
  else if (p == 1) { *x = sv; *y = 0.f; *z = su; }
  else { *x = su; *y = sv; *z = 0.f; }
}
__device__ void kleinian3D_axis(int k, float *x, float *y, float *z) {
  int ax = k / 2; float s = ((k & 1) != 0) ? -1.f : 1.f;
  *x = (ax == 0) ? s : 0.f; *y = (ax == 1) ? s : 0.f; *z = (ax == 2) ? s : 0.f;
}
__device__ void kleinian3D_norm(float *x, float *y, float *z) {
  float len = sqrtf(*x * *x + *y * *y + *z * *z);
  if (len > 0.f) { *x /= len; *y /= len; *z /= len; }
}
__device__ void kleinian3D_rawVertex(int arr, int k, int n, float rho, float hh, float *x, float *y, float *z) {
  if (arr == 1) kleinian3D_axis(k, x, y, z);
  else if (arr == 2) kleinian3D_A(k, x, y, z);
  else if (arr == 3) kleinian3D_B(k, 1.f, 1.61803398875f, x, y, z);
  else if (arr == 4) { if (k < 8) kleinian3D_A(k, x, y, z); else kleinian3D_B(k - 8, 0.61803398875f, 1.61803398875f, x, y, z); }
  else if (arr == 5) kleinian3D_B(k, 1.f, 1.f, x, y, z);
  else if (arr == 6) {
    if (k < 6) kleinian3D_axis(k, x, y, z);
    else {
      int kk = k - 6; int p = kk / 8; int i = kk % 8;
      float a = ((i & 1) != 0) ? -0.5f : 0.5f;
      float b = ((i & 2) != 0) ? -0.80901699437f : 0.80901699437f;
      float c = ((i & 4) != 0) ? -1.30901699437f : 1.30901699437f;
      if (p == 0) { *x = a; *y = b; *z = c; }
      else if (p == 1) { *x = c; *y = a; *z = b; }
      else { *x = b; *y = c; *z = a; }
    }
  }
  else if (arr == 7) {
    if (k < n) { float t = 6.28318530718f * (float) k / (float) n; *x = cosf(t); *y = sinf(t); *z = 0.f; }
    else { *x = 0.f; *y = 0.f; *z = (k == n) ? 1.f : -1.f; }
    return;
  }
  else if (arr == 8) {
    int kk = (k < n) ? k : k - n;
    float t = 6.28318530718f * (float) kk / (float) n + ((k < n) ? 0.f : 3.14159265359f / (float) n);
    *x = rho * cosf(t); *y = rho * sinf(t); *z = (k < n) ? hh : -hh;
    return;
  }
  else { int i = (k == 0) ? 0 : (k == 1) ? 3 : (k == 2) ? 5 : 6; kleinian3D_A(i, x, y, z); }
  kleinian3D_norm(x, y, z);
}
__device__ void kleinian3D_rawFace(int arr, int k, float *x, float *y, float *z) {
  if (arr == 0) { int i = (k == 0) ? 1 : (k == 1) ? 2 : (k == 2) ? 4 : 7; kleinian3D_A(i, x, y, z); }
  else if (arr == 1) kleinian3D_A(k, x, y, z);
  else if (arr == 2) kleinian3D_axis(k, x, y, z);
  else if (arr == 3) { if (k < 8) kleinian3D_A(k, x, y, z); else kleinian3D_B(k - 8, 1.61803398875f, 0.61803398875f, x, y, z); }
  else kleinian3D_B(k, 1.61803398875f, 1.f, x, y, z);
  kleinian3D_norm(x, y, z);
}
__device__ int kleinian3D_alt(int arr, int k, int n) {
  if (arr == 2) return (k ^ (k >> 1) ^ (k >> 2)) & 1;
  if (arr == 4) return (k < 8) ? 1 : 0;
  if (arr == 6) return (k < 6) ? 1 : 0;
  if (arr == 8) return (k >= n) ? 1 : 0;
  return k & 1;
}
__device__ float kleinian3D_mirror(int k, int hs, int arr, int n, int NV, int NF, float rGen, float alt, float rPole, float poleD,
    float rho, float hh, float dF, float RF, float rIn, float rOut, float stretch, float cr, float sr, float ct, float st,
    float dualX, float dualY, float hsOx, float hsOy, float *cx, float *cy, float *cz, int *mtype) {
  float x, y, z, r;
  if (hs) {
    *cz = 0.f;
    if (k == 0) { *mtype = 0; *cx = hsOx; *cy = hsOy; return rGen; }
    if (k == 1) { *mtype = 2; *cx = dualX + hsOx; *cy = dualY + hsOy; return rIn; }
    *mtype = 3; *cx = 0.f; *cy = 0.f; return 0.f;
  }
  if (k < NV) {
    *mtype = 0;
    kleinian3D_rawVertex(arr, k, n, rho, hh, &x, &y, &z);
    if (arr == 7 && k >= n) { z *= poleD; r = rPole; }
    else r = (kleinian3D_alt(arr, k, n) == 1) ? rGen * alt : rGen;
  } else if (k < NV + NF) {
    *mtype = 1;
    kleinian3D_rawFace(arr, k - NV, &x, &y, &z);
    x *= dF; y *= dF; z *= dF;
    r = RF;
  } else {
    *cx = 0.f; *cy = 0.f; *cz = 0.f;
    if (k == NV + NF) { *mtype = 2; return rIn; }
    *mtype = 3; return rOut;
  }
  z *= stretch;
  *cx = cr * x - sr * ct * y + sr * st * z;
  *cy = sr * x + cr * ct * y - cr * st * z;
  *cz = st * y + ct * z;
  return r;
}
__device__ float kleinian3D_shape(float r, float e, int align, float dx, float dy, float dz, float nx, float ny, float nz) {
  if (fabsf(e - 1.f) < 1.0e-6f) return r;
  float lx = dx, ly = dy, lz = dz;
  if (align == 1 && (nx * nx + ny * ny + nz * nz) > 1.0e-6f) {
    float nl = sqrtf(nx * nx + ny * ny + nz * nz);
    nx /= nl; ny /= nl; nz /= nl;
    float hx = 0.f, hy = 0.f, hz = 1.f;
    if (fabsf(nz) > 0.9f) { hx = 1.f; hz = 0.f; }
    float ux = hy * nz - hz * ny, uy = hz * nx - hx * nz, uz = hx * ny - hy * nx;
    float ul = sqrtf(ux * ux + uy * uy + uz * uz);
    ux /= ul; uy /= ul; uz /= ul;
    float wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux;
    lx = dx * ux + dy * uy + dz * uz;
    ly = dx * wx + dy * wy + dz * wz;
    lz = dx * nx + dy * ny + dz * nz;
  }
  float p = 2.f / fmaxf(fabsf(e), 1.0e-3f);
  float ax = fabsf(lx), ay = fabsf(ly), az = fabsf(lz);
  float m = fmaxf(ax, fmaxf(ay, az));
  if (!(m > 0.f)) return r;
  ax /= m; ay /= m; az /= m;
  float F = powf(ax, p) + powf(ay, p) + powf(az, p);
  return r / m * powf(F, -1.f / p);
}
__device__ float kleinian3D_boundary(int hs, int mtype, float r, float e, int align, float dx, float dy, float dz, float cx, float cy, float cz) {
  if (mtype == 1 || mtype == 3) return r;
  if (hs) return kleinian3D_shape(r, e, align, dx, dy, dz, 0.f, 0.f, 0.f);
  return kleinian3D_shape(r, e, align, dx, dy, dz, cx, cy, cz);
}
__device__ int kleinian3D_cut(int cut, float off, float x, float y, float z) {
  if (cut == 0) return 0;
  float c = (cut == 1) ? x : (cut == 2) ? y : z;
  return c > off;
}
__device__ int kleinian3D_pick(float rnd, int base, float innerW, float outerW, float screwW, float transW, int nDir, int withAll) {
  float W = (float) base + innerW + (withAll ? outerW + screwW + transW : 0.f);
  if (!(W > 0.f)) return -1;
  float t = rnd * W;
  int k = (int) t;
  if (k < base) return k;
  float x = t - (float) base;
  if (innerW > 0.f && x < innerW) return base;
  x -= innerW;
  if (withAll) {
    if (outerW > 0.f && x < outerW) return base + 1;
    x -= outerW;
    if (screwW > 0.f && x < screwW) return (x < 0.5f * screwW) ? base + 2 : base + 3;
    x -= screwW;
    if (transW > 0.f && x < transW) {
      int d = (int) (x / transW * (float) nDir);
      if (d >= nDir) d = nDir - 1;
      if (d < 0) d = 0;
      return base + 4 + d;
    }
    if (outerW > 0.f) return base + 1;
  }
  if (innerW > 0.f) return base;
  return base - 1;
}
__device__ int kleinian3D_insideHS(float x, float y, float z, int lattice, float per, float tbx, float tby, float rGen, float rIn,
    float dualX, float dualY, float e, int align) {
  float v = (lattice == 0) ? 0.f : y / tby;
  float u = (x - v * tbx) / per;
  float u0 = floorf(u), v0 = floorf(v);
  int nv = (lattice == 0) ? 1 : 2;
  int cnt = (rIn > 0.f) ? 2 : 1;
  for (int j = 0; j < cnt; j++) {
    float r = (j == 0) ? rGen : rIn;
    float ox = (j == 0) ? 0.f : dualX, oy = (j == 0) ? 0.f : dualY;
    int mt = (j == 0) ? 0 : 2;
    for (int a = 0; a < 2; a++) {
      for (int b = 0; b < nv; b++) {
        float uu = u0 + (float) a, vv = (lattice == 0) ? 0.f : v0 + (float) b;
        float cx = ox + uu * per + vv * tbx, cy = oy + vv * tby;
        float dx = x - cx, dy = y - cy, dz = z;
        float d = sqrtf(dx * dx + dy * dy + dz * dz);
        if (d < 1.0e-12f) return 1;
        if (d < kleinian3D_boundary(1, mt, r, e, align, dx / d, dy / d, dz / d, 0.f, 0.f, 0.f)) return 1;
      }
    }
  }
  return 0;
}
__device__ void kleinian3D_neighbour(float rnd, float x, float y, int k, int lattice, float per, float tbx, float tby, float dualX, float dualY, float *ox, float *oy) {
  float bx = (k == 0) ? 0.f : dualX, by = (k == 0) ? 0.f : dualY;
  float xx = x - bx, yy = y - by;
  float v = (lattice == 0) ? 0.f : yy / tby;
  float u = (xx - v * tbx) / per;
  float un = floorf(u + 0.5f), vn = (lattice == 0) ? 0.f : floorf(v + 0.5f);
  int m = (lattice == 0) ? 3 : 9;
  int idx = (int) (rnd * (float) m);
  if (idx >= m) idx = m - 1;
  float du = un + (float) (idx % 3) - 1.f;
  float dv = (lattice == 0) ? 0.f : vn + (float) (idx / 3) - 1.f;
  *ox = du * per + dv * tbx;
  *oy = dv * tby;
}
__device__ void kleinian3D_cell(float r1, float r2, int lattice, float per, float tbx, float tby, int tiles, float *ox, float *oy) {
  float T = (float) max(1, tiles);
  float cu = floorf(r1 * T);
  float cv = floorf(r2 * T);
  if (lattice == 0) cv = 0.f;
  *ox = cu * per + cv * tbx;
  *oy = cv * tby;
}
__device__ void kleinian3D_wrap(float *x, float *y, int lattice, float per, float tbx, float tby, int tiles) {
  float T = (float) max(1, tiles);
  float v = (lattice == 0) ? 0.f : *y / tby;
  float u = (*x - v * tbx) / per;
  u -= T * floorf(u / T + 0.5f);
  if (lattice != 0) {
    v -= T * floorf(v / T + 0.5f);
    *x = u * per + v * tbx;
    *y = v * tby;
  } else {
    *x = u * per;
  }
}
__device__ int kleinian3D_screw(float x, float y, float z, int fwd, int hs, float sK, float sCos, float sSinF, float sax, float say, float saz,
    float sR0, float *rx, float *ry, float *rz) {
  float k = fwd ? sK : 1.f / sK;
  float s = fwd ? sSinF : -sSinF;
  if (hs) {
    *rx = k * (sCos * x - s * y);
    *ry = k * (s * x + sCos * y);
    *rz = k * z;
    return 1;
  }
  float bx = -sR0 * sax, by = -sR0 * say, bz = -sR0 * saz;
  float rho2 = 4.f * sR0 * sR0;
  float off = rho2 / (2.f * sR0);
  float px = x - bx, py = y - by, pz = z - bz;
  float pp = px * px + py * py + pz * pz;
  if (pp < 1.0e-12f) { *rx = bx; *ry = by; *rz = bz; return 1; }
  float qx = rho2 * px / pp - off * sax;
  float qy = rho2 * py / pp - off * say;
  float qz = rho2 * pz / pp - off * saz;
  float dot = qx * sax + qy * say + qz * saz;
  float cxp = say * qz - saz * qy, cyp = saz * qx - sax * qz, czp = sax * qy - say * qx;
  float wx = k * (qx * sCos + cxp * s + sax * dot * (1.f - sCos)) + off * sax;
  float wy = k * (qy * sCos + cyp * s + say * dot * (1.f - sCos)) + off * say;
  float wz = k * (qz * sCos + czp * s + saz * dot * (1.f - sCos)) + off * saz;
  float ww = wx * wx + wy * wy + wz * wz;
  if (ww < 1.0e-12f) return 0;
  *rx = bx + rho2 * wx / ww;
  *ry = by + rho2 * wy / ww;
  *rz = bz + rho2 * wz / ww;
  return 1;
}
