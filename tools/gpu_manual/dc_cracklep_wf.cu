// dc_cracklep_wf (DCCracklePWFFunc.java): crackle (see crackle.cu, the same code) with the colour taken from the
// Voronoi value L: L * color_scale + color_offset, clamped to 0..1. The preset parameter only sets the other parameters (on the CPU).
// table
// set: {"preset":0,"cellsize":0.8,"power":0.35,"distort":0.4,"scale":0.9,"z":0.3,"color_scale":0.7,"color_offset":0.1}
// set: {"preset":0,"cellsize":0.07,"power":0.25,"distort":0.6,"scale":1.0,"z":-1.2,"color_scale":0.4,"color_offset":-0.2}
int ck_tb = TBASE();
if (__dc_cracklep_wf_cellsize != 0.0) {
  float s = __dc_cracklep_wf_cellsize / 2.0;
  float ux, uy;
  if (__dc_cracklep_wf != 0.0) {
    float blurr = (RANDFLOAT() + RANDFLOAT()) / 2.0 + (RANDFLOAT() - 0.5) / 4.0;
    float theta = 2.0 * PI * RANDFLOAT();
    ux = blurr * sinf(theta);
    uy = blurr * cosf(theta);
  } else {
    ux = __x;
    uy = __y;
  }
  int xc = (int)floorf(ux / s);
  int yc = (int)floorf(uy / s);
  // the closest of the 9 centres around (xc, yc) (the first one on a tie, as VoronoiTools.closest)
  float best = 1.0e30;
  int bi = 0, bj = 0;
  for (int di = -1; di < 2; di++) {
    for (int dj = -1; dj < 2; dj++) {
      float2 c = ck_centre(ck_tb, xc + di, yc + dj, __dc_cracklep_wf_z, s, __dc_cracklep_wf_distort);
      float d2 = (c.x - ux) * (c.x - ux) + (c.y - uy) * (c.y - uy);
      if (d2 < best) { best = d2; bi = di; bj = dj; }
    }
  }
  xc += bi;
  yc += bj;
  // Voronoi value of the closest cell against its 8 neighbours (VoronoiTools.voronoi with q = 4)
  float2 q = ck_centre(ck_tb, xc, yc, __dc_cracklep_wf_z, s, __dc_cracklep_wf_distort);
  float L = -1.0e30;
  for (int di = -1; di < 2; di++) {
    for (int dj = -1; dj < 2; dj++) {
      if (di != 0 || dj != 0) {
        float2 c = ck_centre(ck_tb, xc + di, yc + dj, __dc_cracklep_wf_z, s, __dc_cracklep_wf_distort);
        float px = c.x - q.x, py = c.y - q.y;
        float r = 1.0;
        if (px != 0.0 || py != 0.0) r = 2.0 * ((ux - q.x) * px + (uy - q.y) * py) / (px * px + py * py);
        if (r > L) L = r;
      }
    }
  }
  float trgL = powf(L + 1e-100, __dc_cracklep_wf_power) * __dc_cracklep_wf_scale;
  float R = trgL / (L + 1e-100);
  __pal = L * __dc_cracklep_wf_color_scale + __dc_cracklep_wf_color_offset;
  if (__pal < 0.0) __pal = 0.0;
  else if (__pal > 1.0) __pal = 1.0;
  __px += __dc_cracklep_wf * ((ux - q.x) * R + q.x);
  __py += __dc_cracklep_wf * ((uy - q.y) * R + q.y);
}
// helpers
// JWildfire's simplexNoise3D (NoiseTools.java); p from table offset 882, grad3 from 2932 (x y z each)
__device__ float ck_noise(int tb, float vx, float vy, float vz) {
  float skewIn = (vx + vy + vz) * (1.0 / 3.0);
  int i = (int)floorf(vx + skewIn);
  int j = (int)floorf(vy + skewIn);
  int k = (int)floorf(vz + skewIn);
  float t = (float)(i + j + k) * (1.0 / 6.0);
  float x0 = vx - ((float)i - t), y0 = vy - ((float)j - t), z0 = vz - ((float)k - t);
  int i1, j1, k1, i2, j2, k2;
  if (x0 >= y0) {
    if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
    else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
  } else {
    if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
    else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
    else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
  }
  float G3 = 1.0 / 6.0;
  float x1 = x0 - (float)i1 + G3, y1 = y0 - (float)j1 + G3, z1 = z0 - (float)k1 + G3;
  float x2 = x0 - (float)i2 + 2.0 * G3, y2 = y0 - (float)j2 + 2.0 * G3, z2 = z0 - (float)k2 + 2.0 * G3;
  float x3 = x0 - 1.0 + 3.0 * G3, y3 = y0 - 1.0 + 3.0 * G3, z3 = z0 - 1.0 + 3.0 * G3;
  // i & 0x3ff (WebGL1 has no bitwise and): the same for any int
  int ii = i - 1024 * (int)floorf((float)i / 1024.0);
  int jj = j - 1024 * (int)floorf((float)j / 1024.0);
  int kk = k - 1024 * (int)floorf((float)k / 1024.0);
  int g0 = TABLEBI(tb, 882 + ii + TABLEBI(tb, 882 + jj + TABLEBI(tb, 882 + kk)));
  int g1 = TABLEBI(tb, 882 + ii + i1 + TABLEBI(tb, 882 + jj + j1 + TABLEBI(tb, 882 + kk + k1)));
  int g2 = TABLEBI(tb, 882 + ii + i2 + TABLEBI(tb, 882 + jj + j2 + TABLEBI(tb, 882 + kk + k2)));
  int g3 = TABLEBI(tb, 882 + ii + 1 + TABLEBI(tb, 882 + jj + 1 + TABLEBI(tb, 882 + kk + 1)));
  float n = 0.0;
  float t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
  if (t0 > 0.0) { t0 *= t0; n += t0 * t0 * (TABLEB(tb, 2932 + 3 * g0) * x0 + TABLEB(tb, 2933 + 3 * g0) * y0 + TABLEB(tb, 2934 + 3 * g0) * z0); }
  float t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
  if (t1 > 0.0) { t1 *= t1; n += t1 * t1 * (TABLEB(tb, 2932 + 3 * g1) * x1 + TABLEB(tb, 2933 + 3 * g1) * y1 + TABLEB(tb, 2934 + 3 * g1) * z1); }
  float t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
  if (t2 > 0.0) { t2 *= t2; n += t2 * t2 * (TABLEB(tb, 2932 + 3 * g2) * x2 + TABLEB(tb, 2933 + 3 * g2) * y2 + TABLEB(tb, 2934 + 3 * g2) * z2); }
  float t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
  if (t3 > 0.0) { t3 *= t3; n += t3 * t3 * (TABLEB(tb, 2932 + 3 * g3) * x3 + TABLEB(tb, 2933 + 3 * g3) * y3 + TABLEB(tb, 2934 + 3 * g3) * z3); }
  return 32.0 * n;
}
// a cell centre: from the cache (|x|, |y| <= 10) or CrackleFunc.position()
__device__ float2 ck_centre(int tb, int x, int y, float z, float s, float d) {
  if (x >= -10 && x <= 10 && y >= -10 && y <= 10) {
    int o = ((x + 10) * 21 + (y + 10)) * 2;
    return make_float2(TABLEB(tb, o), TABLEB(tb, o + 1));
  }
  float fx = (float)x, fy = (float)y;
  float nx = ck_noise(tb, fx * 2.5, fy * 2.5, z * 2.5);
  float ny = ck_noise(tb, fy * 2.5 + 30.2, fx * 2.5 - 12.1, z * 2.5 + 19.8);
  return make_float2((fx + d * nx) * s, (fy + d * ny) * s);
}
