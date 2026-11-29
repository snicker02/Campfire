// inversion3D (Brad Stefanov, after CozyG's inversion): the variation's own GPU code (Inversion3DFunc.getGPUFunctions /
// gpuBody) without the constants JWildfire declares for hidden parameters: Campfire passes every parameter.
// set: {"shape": 0, "a": 1.3, "b": 0.8, "c": 1.1, "d": 2, "e": 0.7, "f": 1.5, "m2": 3, "truncate": 0, "rotation": 0.2, "tilt_x": 0.1, "tilt_y": -0.15, "color_measure": 1, "color_gradient": 1, "color_low_threshold": 0.1, "color_high_threshold": 1.7}
// set: {"shape": 1, "a": 1.3, "b": 0.8, "c": 1.1, "d": 2, "e": 0.7, "f": 1.5, "m2": 3, "truncate": 0, "rotation": 0.2, "tilt_x": 0.1, "tilt_y": -0.15, "color_measure": 2, "color_gradient": 2, "color_low_threshold": 0.1, "color_high_threshold": 1.7}
// set: {"shape": 2, "a": 1.3, "b": 0.8, "c": 1.1, "d": 2, "e": 0.7, "f": 1.5, "m2": 3, "truncate": 0, "rotation": 0.2, "tilt_x": 0.1, "tilt_y": -0.15, "color_measure": 3, "color_gradient": 1, "color_low_threshold": 0.1, "color_high_threshold": 1.7}
// set: {"shape": 3, "a": 12, "b": 0.8, "c": 1.1, "d": 2, "e": 0.7, "f": 1.5, "m2": 3, "truncate": 0.6, "rotation": 0.2, "tilt_x": 0.1, "tilt_y": -0.15, "color_measure": 4, "color_gradient": 2, "color_low_threshold": 0.1, "color_high_threshold": 1.7}
// set: {"shape": 4, "a": 5, "b": 3, "c": 0.3, "d": 2, "e": 0.7, "f": 1.5, "m2": 3, "truncate": 0, "rotation": 0.2, "tilt_x": 0.1, "tilt_y": -0.15, "color_measure": 5, "color_gradient": 1, "color_low_threshold": 0.1, "color_high_threshold": 1.7}
// set: {"shape": 5, "a": 1.3, "b": 0.8, "c": 1.1, "d": 2, "e": 0.7, "f": 1.5, "m2": 3, "truncate": 0, "rotation": 0.2, "tilt_x": 0.1, "tilt_y": -0.15, "color_measure": 6, "color_gradient": 2, "color_low_threshold": 0.1, "color_high_threshold": 1.7}
// set: {"shape": 6, "a": 1.3, "b": 0.8, "c": 1.1, "d": 2, "e": 0.7, "f": 1.5, "m2": 3, "truncate": 0, "rotation": 0.2, "tilt_x": 0.1, "tilt_y": -0.15, "color_measure": 7, "color_gradient": 1, "color_low_threshold": 0.1, "color_high_threshold": 1.7}
// set: {"shape": 7, "a": 1.3, "b": 0.8, "c": 1.1, "d": 2, "e": 0.7, "f": 1.5, "m2": 3, "truncate": 0, "rotation": 0.2, "tilt_x": 0.1, "tilt_y": -0.15, "color_measure": 5, "color_gradient": 2, "color_low_threshold": 0.1, "color_high_threshold": 1.7}
// set: {"shape": 3, "a": 12, "truncate": 1.3, "morph": 0.4, "shape2": 5, "d": 0.6, "e": 1.8}
// set: {"shape": 1, "a": 1.6, "b": 0.7, "c": 1.2, "imode": 1, "hide_uninverted": 1}
// set: {"shape": 7, "a": 0.6, "imode": 2, "ring_mode": 1, "ring_scale": 0.6}
// set: {"shape": 0, "scale": 1.4, "ring_mode": 2, "ring_scale": 1.7, "center_x": 0.2, "center_y": -0.1, "center_z": 0.3}
// set: {"shape": 5, "d": 0.4, "e": 2.2, "pnorm_point": 1.3, "pnorm_shape": 3.5, "pnorm_pmod": 0.7, "pnorm_smod": 1.6}
// set: {"shape": 6, "a": 1, "b": 1, "c": 5, "d": 0.8, "e": 1.3, "f": 1.7, "m2": 2, "draw_shape": 0.3, "shape_thickness": 5}
// set: {"shape": 2, "a": 1, "b": 1, "c": 0.8, "passthrough": 0.3, "color_measure": 7}
float inv3_amt = __inversion3D;
float inv3_s = __inversion3D_scale;
float inv3_az = 3.14159265359f * __inversion3D_rotation;
float inv3_ay = 3.14159265359f * __inversion3D_tilt_y;
float inv3_ax = 3.14159265359f * __inversion3D_tilt_x;
float inv3_cz = cosf(inv3_az), inv3_sz = sinf(inv3_az);
float inv3_cy = cosf(inv3_ay), inv3_sy = sinf(inv3_ay);
float inv3_cx = cosf(inv3_ax), inv3_sx = sinf(inv3_ax);
float inv3_m00 = inv3_cz * inv3_cy;
float inv3_m01 = inv3_cz * inv3_sy * inv3_sx - inv3_sz * inv3_cx;
float inv3_m02 = inv3_cz * inv3_sy * inv3_cx + inv3_sz * inv3_sx;
float inv3_m10 = inv3_sz * inv3_cy;
float inv3_m11 = inv3_sz * inv3_sy * inv3_sx + inv3_cz * inv3_cx;
float inv3_m12 = inv3_sz * inv3_sy * inv3_cx - inv3_cz * inv3_sx;
float inv3_m20 = -inv3_sy;
float inv3_m21 = inv3_cy * inv3_sx;
float inv3_m22 = inv3_cy * inv3_cx;
int inv3_shape = (int) __inversion3D_shape;
int inv3_shape2 = (int) __inversion3D_shape2;
float inv3_ccx = __inversion3D_center_x, inv3_ccy = __inversion3D_center_y, inv3_ccz = __inversion3D_center_z;
float inv3_facet = 0.f, inv3_lx = 0.f, inv3_ly = 0.f, inv3_lz = 0.f;
if (__inversion3D_draw_shape > 0.f && RANDFLOAT() < __inversion3D_draw_shape) {
  for (int inv3_t = 0; inv3_t < 8; inv3_t++) {
    float inv3_uz = 2.f * RANDFLOAT() - 1.f;
    float inv3_ph = 6.28318530718f * RANDFLOAT();
    float inv3_rr = sqrtf(fmaxf(0.f, 1.f - inv3_uz * inv3_uz));
    float inv3_ux = inv3_rr * cosf(inv3_ph), inv3_uy = inv3_rr * sinf(inv3_ph);
    float inv3_r = inversion3D_boundary(inv3_ux, inv3_uy, inv3_uz,
        inv3_m00, inv3_m01, inv3_m02, inv3_m10, inv3_m11, inv3_m12, inv3_m20, inv3_m21, inv3_m22,
        inv3_shape, inv3_shape2, __inversion3D_morph, inv3_s, __inversion3D_a, __inversion3D_b, __inversion3D_c,
        __inversion3D_d, __inversion3D_e, __inversion3D_f, __inversion3D_m2, __inversion3D_truncate,
        &inv3_facet, &inv3_lx, &inv3_ly, &inv3_lz);
    if (inv3_r > 0.f) {
      __px += inv3_ccx + inv3_r * inv3_ux;
      __py += inv3_ccy + inv3_r * inv3_uy;
      __pz += inv3_ccz + inv3_r * inv3_uz;
      if (__inversion3D_shape_thickness != 0.f) {
        __px += 0.01f * (RANDFLOAT() - 0.5f) * __inversion3D_shape_thickness;
        __py += 0.01f * (RANDFLOAT() - 0.5f) * __inversion3D_shape_thickness;
        __pz += 0.01f * (RANDFLOAT() - 0.5f) * __inversion3D_shape_thickness;
      }
      break;
    }
  }
} else if (__inversion3D_passthrough > 0.f && RANDFLOAT() < __inversion3D_passthrough) {
  __px += __x;
  __py += __y;
  __pz += __z;
} else {
  float inv3_qx = __x - inv3_ccx, inv3_qy = __y - inv3_ccy, inv3_qz = __z - inv3_ccz;
  float inv3_rin = sqrtf(inv3_qx * inv3_qx + inv3_qy * inv3_qy + inv3_qz * inv3_qz);
  int inv3_do = 0;
  float inv3_rc = -1.f;
  float inv3_ux = 0.f, inv3_uy = 0.f, inv3_uz = 0.f;
  if (inv3_rin > 1.0e-12f) {
    inv3_ux = inv3_qx / inv3_rin; inv3_uy = inv3_qy / inv3_rin; inv3_uz = inv3_qz / inv3_rin;
    inv3_rc = inversion3D_boundary(inv3_ux, inv3_uy, inv3_uz,
        inv3_m00, inv3_m01, inv3_m02, inv3_m10, inv3_m11, inv3_m12, inv3_m20, inv3_m21, inv3_m22,
        inv3_shape, inv3_shape2, __inversion3D_morph, inv3_s, __inversion3D_a, __inversion3D_b, __inversion3D_c,
        __inversion3D_d, __inversion3D_e, __inversion3D_f, __inversion3D_m2, __inversion3D_truncate,
        &inv3_facet, &inv3_lx, &inv3_ly, &inv3_lz);
    if (inv3_rc > 0.f) {
      int inv3_imode = (int) __inversion3D_imode;
      if (inv3_imode == 1) inv3_do = inv3_rin > inv3_rc;
      else if (inv3_imode == 2) inv3_do = inv3_rin < inv3_rc;
      else inv3_do = 1;
      int inv3_ringmode = (int) __inversion3D_ring_mode;
      float inv3_rs = __inversion3D_ring_scale;
      if (inv3_do && inv3_ringmode != 0 && inv3_rs != 1.f) {
        float inv3_rmin, inv3_rmax;
        if (inv3_rs <= inv3_s) { inv3_rmin = inv3_rs * inv3_s; inv3_rmax = (inv3_s * inv3_s) / inv3_rmin; }
        else { inv3_rmax = inv3_rs * inv3_s; inv3_rmin = (inv3_s * inv3_s) / inv3_rmax; }
        if (inv3_ringmode == 1) inv3_do = (inv3_rin >= inv3_rmin) && (inv3_rin <= inv3_rmax);
        else if (inv3_ringmode == 2) inv3_do = (inv3_rin <= inv3_rmin) || (inv3_rin >= inv3_rmax);
      }
    }
  }
  if (inv3_do) {
    float inv3_cpx = inv3_rc * inv3_ux, inv3_cpy = inv3_rc * inv3_uy, inv3_cpz = inv3_rc * inv3_uz;
    float inv3_ps = __inversion3D_pnorm_shape, inv3_pp = __inversion3D_pnorm_point;
    float inv3_num, inv3_den;
    if (inv3_ps == 2.f && __inversion3D_pnorm_smod == 1.f) inv3_num = inv3_rc * inv3_rc;
    else inv3_num = powf(powf(fabsf(inv3_cpx), inv3_ps) + powf(fabsf(inv3_cpy), inv3_ps) + powf(fabsf(inv3_cpz), inv3_ps),
        2.f / (inv3_ps * __inversion3D_pnorm_smod));
    if (inv3_pp == 2.f && __inversion3D_pnorm_pmod == 1.f) inv3_den = inv3_rin * inv3_rin;
    else inv3_den = powf(powf(fabsf(inv3_qx), inv3_pp) + powf(fabsf(inv3_qy), inv3_pp) + powf(fabsf(inv3_qz), inv3_pp),
        2.f / (inv3_pp * __inversion3D_pnorm_pmod));
    if (!(inv3_den > 1.0e-12f)) inv3_den = 1.0e-12f;
    float inv3_is = inv3_num / inv3_den;
    __px += inv3_amt * (inv3_ccx + inv3_is * inv3_qx);
    __py += inv3_amt * (inv3_ccy + inv3_is * inv3_qy);
    __pz += inv3_amt * (inv3_ccz + inv3_is * inv3_qz);
    __doHide = false;
    int inv3_cm = (int) __inversion3D_color_measure;
    if (inv3_cm > 0 && inv3_cm < 8) {
      float inv3_v = 0.f;
      float inv3_bx = inv3_ccx + inv3_cpx, inv3_by = inv3_ccy + inv3_cpy, inv3_bz = inv3_ccz + inv3_cpz;
      if (inv3_cm == 1) inv3_v = sqrtf((__px - inv3_bx) * (__px - inv3_bx) + (__py - inv3_by) * (__py - inv3_by) + (__pz - inv3_bz) * (__pz - inv3_bz));
      else if (inv3_cm == 2) inv3_v = sqrtf((__x - inv3_bx) * (__x - inv3_bx) + (__y - inv3_by) * (__y - inv3_by) + (__z - inv3_bz) * (__z - inv3_bz));
      else if (inv3_cm == 3) inv3_v = sqrtf((__px - __x) * (__px - __x) + (__py - __y) * (__py - __y) + (__pz - __z) * (__pz - __z));
      else if (inv3_cm == 4) { float inv3_sph = inv3_s * inv3_s / (inv3_rin * inv3_rin); inv3_v = (fabsf(inv3_sph) > 1.0e-12f) ? inv3_is / inv3_sph : 0.f; }
      else if (inv3_cm == 5) inv3_v = inv3_facet;
      else if (inv3_cm == 6) inv3_v = (atan2f(inv3_ly, inv3_lx) + 3.14159265359f) / 6.28318530718f;
      else inv3_v = logf(inv3_rin / inv3_rc);
      float inv3_lo = __inversion3D_color_low_threshold, inv3_hi = __inversion3D_color_high_threshold;
      if (inv3_lo > inv3_hi) { float inv3_tt = inv3_lo; inv3_lo = inv3_hi; inv3_hi = inv3_tt; }
      float inv3_range = inv3_hi - inv3_lo;
      float inv3_col;
      if (inv3_range <= 1.0e-12f) inv3_col = (inv3_v < inv3_lo) ? 0.f : 1.f;
      else if ((int) __inversion3D_color_gradient == 2) { float inv3_w = (inv3_v - inv3_lo) / inv3_range; inv3_col = inv3_w - floorf(inv3_w); }
      else inv3_col = (inv3_v - inv3_lo) / inv3_range;
      if (!(inv3_col >= 0.f)) inv3_col = 0.f;
      if (inv3_col > 1.f) inv3_col = 1.f;
      __pal = inv3_col;
    }
  } else {
    __px += __x;
    __py += __y;
    __pz += __z;
    __doHide = ((int) __inversion3D_hide_uninverted == 1);
  }
}
// helpers
__device__ void inversion3D_famA(float x, float y, float z, int parity, int offset, float *best, int *idx) {
  int k = 0;
  for (int i = 0; i < 8; i++) {
    float sx = ((i & 1) != 0) ? -1.f : 1.f;
    float sy = ((i & 2) != 0) ? -1.f : 1.f;
    float sz = ((i & 4) != 0) ? -1.f : 1.f;
    float prod = sx * sy * sz;
    if ((parity == 1 && prod < 0.f) || (parity == 2 && prod > 0.f)) continue;
    float dp = (sx * x + sy * y + sz * z) * 0.57735026919f;
    if (dp > *best) { *best = dp; *idx = offset + k; }
    k++;
  }
}
__device__ void inversion3D_famB(float x, float y, float z, float u, float v, int offset, float *best, int *idx) {
  float inv = 1.f / sqrtf(u * u + v * v);
  int k = 0;
  for (int p = 0; p < 3; p++) {
    for (int i = 0; i < 4; i++) {
      float su = ((i & 1) != 0) ? -u : u;
      float sv = ((i & 2) != 0) ? -v : v;
      float dp;
      if (p == 0) dp = su * y + sv * z;
      else if (p == 1) dp = su * z + sv * x;
      else dp = su * x + sv * y;
      dp *= inv;
      if (dp > *best) { *best = dp; *idx = offset + k; }
      k++;
    }
  }
}
__device__ void inversion3D_famC(float x, float y, float z, int offset, float *best, int *idx) {
  if (x > *best) { *best = x; *idx = offset; }
  if (-x > *best) { *best = -x; *idx = offset + 1; }
  if (y > *best) { *best = y; *idx = offset + 2; }
  if (-y > *best) { *best = -y; *idx = offset + 3; }
  if (z > *best) { *best = z; *idx = offset + 4; }
  if (-z > *best) { *best = -z; *idx = offset + 5; }
}
__device__ float inversion3D_gielis(float t, float m, float aa, float bb, float n1, float n2, float n3) {
  float ca = fabsf(cosf(m * t / 4.f) / aa);
  float sb = fabsf(sinf(m * t / 4.f) / bb);
  float s = powf(ca, n2) + powf(sb, n3);
  if (!(s > 1.0e-12f)) return 0.f;
  return powf(s, -1.f / n1);
}
__device__ float inversion3D_radius(int shp, float x, float y, float z, float s, float a, float b, float c,
    float d, float e, float f, float m2, float trunc, float *facet) {
  *facet = (((x < 0.f) ? 1.f : 0.f) + ((y < 0.f) ? 2.f : 0.f) + ((z < 0.f) ? 4.f : 0.f)) / 8.f;
  if (shp == 1 || shp == 2) {
    float den = (x * x) / (a * a) + (y * y) / (b * b) + ((shp == 1) ? 1.f : -1.f) * (z * z) / (c * c);
    if (!(den > 1.0e-12f)) return -1.f;
    return s / sqrtf(den);
  } else if (shp == 3) {
    int n = (int) floorf(a);
    int type = (n < 5) ? 0 : (n < 7) ? 1 : (n < 10) ? 2 : (n < 16) ? 3 : 4;
    float ratio = (type == 0) ? (1.f / 3.f) : ((type <= 2) ? 0.57735026919f : 0.79465447229f);
    float best = -2.f; int idx = 0; int nf;
    if (type == 0) { inversion3D_famA(x, y, z, 1, 0, &best, &idx); nf = 4; }
    else if (type == 1) { inversion3D_famC(x, y, z, 0, &best, &idx); nf = 6; }
    else if (type == 2) { inversion3D_famA(x, y, z, 0, 0, &best, &idx); nf = 8; }
    else if (type == 3) { inversion3D_famB(x, y, z, 1.f, 1.61803398875f, 0, &best, &idx); nf = 12; }
    else { inversion3D_famA(x, y, z, 0, 0, &best, &idx); inversion3D_famB(x, y, z, 1.61803398875f, 0.61803398875f, 8, &best, &idx); nf = 20; }
    if (!(best > 1.0e-12f)) return -1.f;
    float r = s * ratio / best;
    int count = nf;
    int fid = idx;
    if (trunc != 0.f) {
      float cosAlpha = (type == 0) ? (-1.f / 3.f) : (type == 1) ? (1.f / 3.f) : (type == 2) ? 0.f : (type == 3) ? 0.74535599250f : 0.44721359550f;
      float h = 1.f - trunc * (1.f - cosAlpha) / 2.f;
      if (h < 0.02f) h = 0.02f;
      float dbest = -2.f; int didx = 0; int nv;
      if (type == 0) { inversion3D_famA(x, y, z, 2, 0, &dbest, &didx); nv = 4; }
      else if (type == 1) { inversion3D_famA(x, y, z, 0, 0, &dbest, &didx); nv = 8; }
      else if (type == 2) { inversion3D_famC(x, y, z, 0, &dbest, &didx); nv = 6; }
      else if (type == 3) { inversion3D_famA(x, y, z, 0, 0, &dbest, &didx); inversion3D_famB(x, y, z, 1.61803398875f, 0.61803398875f, 8, &dbest, &didx); nv = 20; }
      else { inversion3D_famB(x, y, z, 1.f, 1.61803398875f, 0, &dbest, &didx); nv = 12; }
      count = nf + nv;
      if (dbest > 1.0e-12f) {
        float rd = s * h / dbest;
        if (rd < r) { r = rd; fid = nf + didx; }
      }
    }
    *facet = (float) fid / (float) count;
    return r;
  } else if (shp == 4) {
    float k = (fabsf(b) > 1.0e-12f) ? a / b : a;
    int branches = 1;
    if (a == floorf(a) && b == floorf(b) && b != 0.f && k != floorf(k)) {
      int kn = abs((int) a);
      int kd = abs((int) b);
      int p = kn, q = kd;
      while (q != 0) { int t = p % q; p = q; q = t; }
      if (p > 1) kd = kd / p;
      if (kd > 64) kd = 64;
      branches = kd;
    }
    float theta = atan2f(y, x);
    float lat = asinf(fmaxf(-1.f, fminf(1.f, z)));
    float latf = cosf(d * lat);
    float best = -1.f; int bestJ = 0;
    int steps = 2 * branches;
    for (int j = 0; j < steps; j++) {
      float r = cosf(k * (theta + (float) j * 3.14159265359f)) * latf + c;
      if ((j & 1) == 1) r = -r;
      if (r > best) { best = r; bestJ = j; }
    }
    *facet = (float) bestJ / (float) steps;
    if (!(best > 1.0e-12f)) return -1.f;
    return s * best;
  } else if (shp == 5) {
    float e2 = fmaxf(fabsf(d), 1.0e-3f);
    float e1 = fmaxf(fabsf(e), 1.0e-3f);
    float qx = fabsf(x / a), qy = fabsf(y / b), qz = fabsf(z / c);
    float m = fmaxf(qx, fmaxf(qy, qz));
    if (!(m > 0.f) || isinf(m)) return -1.f;
    qx /= m; qy /= m; qz /= m;
    float F = powf(powf(qx, 2.f / e2) + powf(qy, 2.f / e2), e2 / e1) + powf(qz, 2.f / e1);
    if (!(F > 0.f)) return -1.f;
    return s / m * powf(F, -e1 / 2.f);
  } else if (shp == 6) {
    float theta = atan2f(y, x);
    float lat = asinf(fmaxf(-1.f, fminf(1.f, z)));
    float r = inversion3D_gielis(theta, c, a, b, d, e, f) * inversion3D_gielis(lat, m2, a, b, d, e, f);
    if (!(r > 1.0e-12f) || isinf(r)) return -1.f;
    return s * r;
  } else if (shp == 7) {
    float rho = sqrtf(x * x + y * y);
    float tSide = (rho > 1.0e-12f) ? 1.f / rho : 1.0e30f;
    float tCap = (fabsf(z) > 1.0e-12f) ? fabsf(a) / fabsf(z) : 1.0e30f;
    float t = fminf(tSide, tCap);
    *facet = (tSide <= tCap) ? 0.f : ((z > 0.f) ? (1.f / 3.f) : (2.f / 3.f));
    if (!(t > 1.0e-12f) || t >= 1.0e30f) return -1.f;
    return s * t;
  }
  return s;
}
__device__ float inversion3D_boundary(float ux, float uy, float uz,
    float m00, float m01, float m02, float m10, float m11, float m12, float m20, float m21, float m22,
    int shp, int shp2, float morph, float s, float a, float b, float c, float d, float e, float f,
    float m2, float trunc, float *facet, float *lx, float *ly, float *lz) {
  *lx = m00 * ux + m10 * uy + m20 * uz;
  *ly = m01 * ux + m11 * uy + m21 * uz;
  *lz = m02 * ux + m12 * uy + m22 * uz;
  float r = inversion3D_radius(shp, *lx, *ly, *lz, s, a, b, c, d, e, f, m2, trunc, facet);
  if (morph != 0.f && r > 0.f) {
    float fv2;
    float r2 = inversion3D_radius(shp2, *lx, *ly, *lz, s, a, b, c, d, e, f, m2, trunc, &fv2);
    r = (r2 > 0.f) ? (1.f - morph) * r + morph * r2 : -1.f;
  }
  if (isnan(r)) r = -1.f;
  return r;
}
