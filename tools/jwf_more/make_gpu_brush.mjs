// make_gpu_brush.mjs — GPU snippets for brush_stroke_wf and post_brush_stroke_wf (AbstractBrushStrokeWFFunc), written
// to tools/gpu_manual:
//
//   node tools/jwf_more/make_gpu_brush.mjs
//
// The brush points of each generation are the variation's table (engine/gpu/gputables.js brushTable). The grid cell's
// six noise values hash FTOI(s * (gridPosX + c * gridPosY)), a number in the millions computed in doubles: the table
// holds each linear form's coefficients of the cell numbers (k, m) split into 9-bit pieces, whose float products with
// k and m are exact, so the hash inputs (and the brush each cell gets) are JWildfire's. gpu_build.mjs checks the
// snippets against the CPU version.
import fs from 'fs';
import path from 'path';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = path.resolve(here, '../gpu_manual');
const form = (i) => `int bs_n${i} = 0;
if (bs_ok) {
  int bs_I = 0; float bs_F = 0.0, bs_M = 0.0;
  for (int bs_c = 0; bs_c < 6; bs_c++) {
    float bs_pa = TABLE(${2 + 12 * i} + bs_c) * bs_kf; float bs_ia = truncf(bs_pa);
    float bs_pb = TABLE(${8 + 12 * i} + bs_c) * bs_mf; float bs_ib = truncf(bs_pb);
    bs_I += (int)bs_ia + (int)bs_ib; bs_F += (bs_pa - bs_ia) + (bs_pb - bs_ib); bs_M += bs_pa + bs_pb;
  }
  bs_n${i} = bs_ftoi(bs_I, bs_F, bs_M);
}`;
for (const [n, post] of [['brush_stroke_wf', false], ['post_brush_stroke_wf', true]]) {
  const P = (p) => `__${n}_${p}`;
  const txt = `// ${n} (${post ? 'PostBrushStrokeWFFunc' : 'BrushStrokeWFFunc'}.java, AbstractBrushStrokeWFFunc.transform): a point of
// one of the brush images, rotated, scaled and moved by its grid cell's noise. Written by tools/jwf_more/make_gpu_brush.mjs.
// table
// set: {"grid_size":0.05,"grid_deform":0.2,"grid_brush_rotate":1.3}
// set: {"blend":0,"antialias_radius":0}
// set: {"grid_size":0,"blend":0.6}
// set: {"variation_batch_size":5,"grid_brush_scale":0.9,"grid_brush_blend":0.7}
// zextra: __pz += __${n} * __z;
int bs_B = TABLEI(0);
float bs_g = ${P('grid_size')};
float bs_inx = ${post ? '__px' : '__x'}, bs_iny = ${post ? '__py' : '__y'};
// the grid cell: gridPos = in - fmod(in, grid_size) = trunc(in / grid_size) * grid_size (no cell when grid_size is 0)
bool bs_ok = bs_g != 0.0 && !isnan(bs_inx) && !isnan(bs_iny) && !isinf(bs_inx) && !isinf(bs_iny);
float bs_kf = bs_ok ? truncf(bs_inx / bs_g) : 0.0, bs_mf = bs_ok ? truncf(bs_iny / bs_g) : 0.0;
float bs_gx = bs_kf * bs_g, bs_gy = bs_mf * bs_g;
${[0, 1, 2, 3, 4, 5].map(form).join('\n')}
int bs_gen = bs_ftoif((float)(bs_B + 1) * 0.5 * (__acol + bs_noise(bs_n0)));
if (bs_gen > bs_B) bs_gen = bs_B;
if (bs_gen < 0) bs_gen = 0;
float bs_tb = ${P('blend')} * (1.0 + (0.5 - bs_noise(bs_n1)) * ${P('grid_brush_blend')});
int bs_s = TABLEI(74 + 2 * bs_gen), bs_cnt = TABLEI(75 + 2 * bs_gen);
if (bs_cnt > 1 && (${P('blend')} < 1.0e-8 || RANDFLOAT() > bs_tb)) {
  int bs_i = (int)(RANDFLOAT() * (float)bs_cnt);
  if (bs_i >= bs_cnt) bs_i = bs_cnt - 1;
  float bs_rx = TABLE(bs_s + 2 * bs_i), bs_ry = TABLE(bs_s + 2 * bs_i + 1);
  float bs_alpha = bs_noise(bs_n2) * ${P('grid_brush_rotate')};
  float bs_scl = 1.0 + (0.5 - bs_noise(bs_n3)) * ${P('grid_brush_scale')};
  float bs_sina = sinf(bs_alpha), bs_cosa = cosf(bs_alpha);
  float bs_tx = (bs_cosa * bs_rx - bs_sina * bs_ry) * bs_scl;
  float bs_ty = (bs_sina * bs_rx + bs_cosa * bs_ry) * bs_scl;
  bs_rx = bs_tx; bs_ry = bs_ty;
  if (${P('antialias_radius')} > 0.01) {
    float bs_dr = (expf(${P('antialias_radius')} * sqrtf(-logf(RANDFLOAT()))) - 1.0) * 0.001;
    float bs_da = RANDFLOAT() * 2.0 * M_PI;
    bs_rx += bs_dr * cosf(bs_da);
    bs_ry += bs_dr * sinf(bs_da);
  }
  if (bs_g <= 1.0e-8) {
    __px = __${n} * bs_rx;
    __py = __${n} * bs_ry;
  } else {
    float bs_dx = (0.5 - bs_noise(bs_n4)) * ${P('grid_deform')};
    float bs_dy = (0.5 - bs_noise(bs_n5)) * ${P('grid_deform')};
    __px = bs_gx + bs_dx + __${n} * bs_rx;
    __py = bs_gy + bs_dy + __${n} * bs_ry;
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
`;
  fs.writeFileSync(path.join(out, n + '.cu'), txt);
}
console.log('wrote 2');
