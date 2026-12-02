// post_brush_stroke_wf (PostBrushStrokeWFFunc.java, AbstractBrushStrokeWFFunc.transform): a point of
// one of the brush images, rotated, scaled and moved by its grid cell's noise. Written by tools/jwf_more/make_gpu_brush.mjs.
// table
// set: {"grid_size":0.05,"grid_deform":0.2,"grid_brush_rotate":1.3}
// set: {"blend":0,"antialias_radius":0}
// set: {"grid_size":0,"blend":0.6}
// set: {"variation_batch_size":5,"grid_brush_scale":0.9,"grid_brush_blend":0.7}
// zextra: __pz += __post_brush_stroke_wf * __z;
int bs_B = TABLEI(0);
float bs_g = __post_brush_stroke_wf_grid_size;
float bs_inx = __px, bs_iny = __py;
// the grid cell: gridPos = in - fmod(in, grid_size) = trunc(in / grid_size) * grid_size (no cell when grid_size is 0)
bool bs_ok = bs_g != 0.0 && !isnan(bs_inx) && !isnan(bs_iny) && !isinf(bs_inx) && !isinf(bs_iny);
float bs_kf = bs_ok ? truncf(bs_inx / bs_g) : 0.0, bs_mf = bs_ok ? truncf(bs_iny / bs_g) : 0.0;
float bs_gx = bs_kf * bs_g, bs_gy = bs_mf * bs_g;
int bs_n0 = 0;
if (bs_ok) {
  int bs_I = 0; float bs_F = 0.0, bs_M = 0.0;
  for (int bs_c = 0; bs_c < 6; bs_c++) {
    float bs_pa = TABLE(2 + bs_c) * bs_kf; float bs_ia = truncf(bs_pa);
    float bs_pb = TABLE(8 + bs_c) * bs_mf; float bs_ib = truncf(bs_pb);
    bs_I += (int)bs_ia + (int)bs_ib; bs_F += (bs_pa - bs_ia) + (bs_pb - bs_ib); bs_M += bs_pa + bs_pb;
  }
  bs_n0 = bs_ftoi(bs_I, bs_F, bs_M);
}
int bs_n1 = 0;
if (bs_ok) {
  int bs_I = 0; float bs_F = 0.0, bs_M = 0.0;
  for (int bs_c = 0; bs_c < 6; bs_c++) {
    float bs_pa = TABLE(14 + bs_c) * bs_kf; float bs_ia = truncf(bs_pa);
    float bs_pb = TABLE(20 + bs_c) * bs_mf; float bs_ib = truncf(bs_pb);
    bs_I += (int)bs_ia + (int)bs_ib; bs_F += (bs_pa - bs_ia) + (bs_pb - bs_ib); bs_M += bs_pa + bs_pb;
  }
  bs_n1 = bs_ftoi(bs_I, bs_F, bs_M);
}
int bs_n2 = 0;
if (bs_ok) {
  int bs_I = 0; float bs_F = 0.0, bs_M = 0.0;
  for (int bs_c = 0; bs_c < 6; bs_c++) {
    float bs_pa = TABLE(26 + bs_c) * bs_kf; float bs_ia = truncf(bs_pa);
    float bs_pb = TABLE(32 + bs_c) * bs_mf; float bs_ib = truncf(bs_pb);
    bs_I += (int)bs_ia + (int)bs_ib; bs_F += (bs_pa - bs_ia) + (bs_pb - bs_ib); bs_M += bs_pa + bs_pb;
  }
  bs_n2 = bs_ftoi(bs_I, bs_F, bs_M);
}
int bs_n3 = 0;
if (bs_ok) {
  int bs_I = 0; float bs_F = 0.0, bs_M = 0.0;
  for (int bs_c = 0; bs_c < 6; bs_c++) {
    float bs_pa = TABLE(38 + bs_c) * bs_kf; float bs_ia = truncf(bs_pa);
    float bs_pb = TABLE(44 + bs_c) * bs_mf; float bs_ib = truncf(bs_pb);
    bs_I += (int)bs_ia + (int)bs_ib; bs_F += (bs_pa - bs_ia) + (bs_pb - bs_ib); bs_M += bs_pa + bs_pb;
  }
  bs_n3 = bs_ftoi(bs_I, bs_F, bs_M);
}
int bs_n4 = 0;
if (bs_ok) {
  int bs_I = 0; float bs_F = 0.0, bs_M = 0.0;
  for (int bs_c = 0; bs_c < 6; bs_c++) {
    float bs_pa = TABLE(50 + bs_c) * bs_kf; float bs_ia = truncf(bs_pa);
    float bs_pb = TABLE(56 + bs_c) * bs_mf; float bs_ib = truncf(bs_pb);
    bs_I += (int)bs_ia + (int)bs_ib; bs_F += (bs_pa - bs_ia) + (bs_pb - bs_ib); bs_M += bs_pa + bs_pb;
  }
  bs_n4 = bs_ftoi(bs_I, bs_F, bs_M);
}
int bs_n5 = 0;
if (bs_ok) {
  int bs_I = 0; float bs_F = 0.0, bs_M = 0.0;
  for (int bs_c = 0; bs_c < 6; bs_c++) {
    float bs_pa = TABLE(62 + bs_c) * bs_kf; float bs_ia = truncf(bs_pa);
    float bs_pb = TABLE(68 + bs_c) * bs_mf; float bs_ib = truncf(bs_pb);
    bs_I += (int)bs_ia + (int)bs_ib; bs_F += (bs_pa - bs_ia) + (bs_pb - bs_ib); bs_M += bs_pa + bs_pb;
  }
  bs_n5 = bs_ftoi(bs_I, bs_F, bs_M);
}
int bs_gen = bs_ftoif((float)(bs_B + 1) * 0.5 * (__acol + bs_noise(bs_n0)));
if (bs_gen > bs_B) bs_gen = bs_B;
if (bs_gen < 0) bs_gen = 0;
float bs_tb = __post_brush_stroke_wf_blend * (1.0 + (0.5 - bs_noise(bs_n1)) * __post_brush_stroke_wf_grid_brush_blend);
int bs_s = TABLEI(74 + 2 * bs_gen), bs_cnt = TABLEI(75 + 2 * bs_gen);
if (bs_cnt > 1 && (__post_brush_stroke_wf_blend < 1.0e-8 || RANDFLOAT() > bs_tb)) {
  int bs_i = (int)(RANDFLOAT() * (float)bs_cnt);
  if (bs_i >= bs_cnt) bs_i = bs_cnt - 1;
  float bs_rx = TABLE(bs_s + 2 * bs_i), bs_ry = TABLE(bs_s + 2 * bs_i + 1);
  float bs_alpha = bs_noise(bs_n2) * __post_brush_stroke_wf_grid_brush_rotate;
  float bs_scl = 1.0 + (0.5 - bs_noise(bs_n3)) * __post_brush_stroke_wf_grid_brush_scale;
  float bs_sina = sinf(bs_alpha), bs_cosa = cosf(bs_alpha);
  float bs_tx = (bs_cosa * bs_rx - bs_sina * bs_ry) * bs_scl;
  float bs_ty = (bs_sina * bs_rx + bs_cosa * bs_ry) * bs_scl;
  bs_rx = bs_tx; bs_ry = bs_ty;
  if (__post_brush_stroke_wf_antialias_radius > 0.01) {
    float bs_dr = (expf(__post_brush_stroke_wf_antialias_radius * sqrtf(-logf(RANDFLOAT()))) - 1.0) * 0.001;
    float bs_da = RANDFLOAT() * 2.0 * M_PI;
    bs_rx += bs_dr * cosf(bs_da);
    bs_ry += bs_dr * sinf(bs_da);
  }
  if (bs_g <= 1.0e-8) {
    __px = __post_brush_stroke_wf * bs_rx;
    __py = __post_brush_stroke_wf * bs_ry;
  } else {
    float bs_dx = (0.5 - bs_noise(bs_n4)) * __post_brush_stroke_wf_grid_deform;
    float bs_dy = (0.5 - bs_noise(bs_n5)) * __post_brush_stroke_wf_grid_deform;
    __px = bs_gx + bs_dx + __post_brush_stroke_wf * bs_rx;
    __py = bs_gy + bs_dy + __post_brush_stroke_wf * bs_ry;
  }
}
// remove "point of death"
__doHide = fabsf(__px) < 1.0e-8 && fabsf(__py) < 1.0e-8;
// helpers
__device__ float bs_noise(int x) {
  int n = x;
  n = (n << 13) ^ n;
  return (float)((n * (n * n * 15731 + 789221) + 1376312589) & 2147483647) * (1.0 / 2147483647.0);
}
// Tools.FTOI (round half away from zero, Java's saturating (int)) of I + F, I the integer parts, F the fractions,
// M the plain float sum (for the sign and the range)
__device__ int bs_ftoi(int I, float F, float M) {
  if (M >= 2147483647.0) return 2147483647;
  if (M <= -2147483648.0) return -2147483647 - 1;
  float v = (float)I + F;
  if (v > 0.0) return I + (int)floorf(F + 0.5);
  if (v < 0.0) return I - (int)floorf(0.5 - F);
  return 0;
}
__device__ int bs_ftoif(float v) {
  if (v > 0.0) return (int)(v + 0.5);
  if (v < 0.0) return -(int)(-v + 0.5);
  return 0;
}
