// colormap_wf (AbstractColorMapWFFunc.transform): the colour of the picture under the affine point
// (bilinear with blend_colormap), as a direct colour or the nearest gradient entry, its brightness lifting z. Written by
// tools/jwf_more/make_gpu_image.mjs.
// table
// set: {"blend_colormap":0,"scale_x":0.7,"offset_y":0.3}
// set: {"tile_x":1,"tile_y":1,"scale_z":0.4,"offset_z":0.1}
// set: {"dc_color":1,"blend_colormap":0}
// set: {"dc_color":1,"with_alpha":1,"reset_z":1,"scale_z":-0.3}
int cm_w = TABLEI(0), cm_h = TABLEI(1);
float cm_x = (__x - (__colormap_wf_offset_x + 0.5) + 1.0) / __colormap_wf_scale_x * (float)(cm_w - 2);
float cm_y = (__y - (__colormap_wf_offset_y + 0.5) + 1.0) / __colormap_wf_scale_y * (float)(cm_h - 2);
bool cm_blend = cm_ftoi(__colormap_wf_blend_colormap) > 0;
int cm_ix = cm_blend ? cm_trunc(cm_x) : cm_ftoi(cm_x);
int cm_iy = cm_blend ? cm_trunc(cm_y) : cm_ftoi(cm_y);
if (cm_ftoi(__colormap_wf_tile_x) == 1) cm_ix = cm_tile(cm_ix, cm_w);
if (cm_ftoi(__colormap_wf_tile_y) == 1) cm_iy = cm_tile(cm_iy, cm_h);
float cm_r = 0.0, cm_g = 0.0, cm_b = 0.0, cm_a = 0.0;
if (cm_ix >= 0 && cm_ix < cm_w && cm_iy >= 0 && cm_iy < cm_h) {
  int cm_p = (int)TABLE(0 + 4 + 2 * (cm_iy * cm_w + cm_ix));
  float cm_lur = (float)((cm_p >> 16) & 255), cm_lug = (float)((cm_p >> 8) & 255), cm_lub = (float)(cm_p & 255), cm_lua = TABLE(0 + 5 + 2 * (cm_iy * cm_w + cm_ix));
  if (cm_blend) {
    float cm_u = cm_x - truncf(cm_x), cm_v = cm_y - truncf(cm_y);
    float cm_rur = 0.0, cm_rug = 0.0, cm_rub = 0.0, cm_rua = 0.0;
    float cm_lbr = 0.0, cm_lbg = 0.0, cm_lbb = 0.0, cm_lba = 0.0;
    float cm_rbr = 0.0, cm_rbg = 0.0, cm_rbb = 0.0, cm_rba = 0.0;
    if (cm_ix < cm_w - 1) { int q = (int)TABLE(0 + 4 + 2 * (cm_iy * cm_w + (cm_ix + 1))); cm_rur = (float)((q >> 16) & 255); cm_rug = (float)((q >> 8) & 255); cm_rub = (float)(q & 255); cm_rua = TABLE(0 + 5 + 2 * (cm_iy * cm_w + (cm_ix + 1))); }
    if (cm_iy < cm_h - 1) { int q = (int)TABLE(0 + 4 + 2 * ((cm_iy + 1) * cm_w + cm_ix)); cm_lbr = (float)((q >> 16) & 255); cm_lbg = (float)((q >> 8) & 255); cm_lbb = (float)(q & 255); cm_lba = TABLE(0 + 5 + 2 * ((cm_iy + 1) * cm_w + cm_ix)); }
    if (cm_ix < cm_w - 1 && cm_iy < cm_h - 1) { int q = (int)TABLE(0 + 4 + 2 * ((cm_iy + 1) * cm_w + (cm_ix + 1))); cm_rbr = (float)((q >> 16) & 255); cm_rbg = (float)((q >> 8) & 255); cm_rbb = (float)(q & 255); cm_rba = TABLE(0 + 5 + 2 * ((cm_iy + 1) * cm_w + (cm_ix + 1))); }
    cm_r = cm_blerp(cm_lur, cm_rur, cm_lbr, cm_rbr, cm_u, cm_v);
    cm_g = cm_blerp(cm_lug, cm_rug, cm_lbg, cm_rbg, cm_u, cm_v);
    cm_b = cm_blerp(cm_lub, cm_rub, cm_lbb, cm_rbb, cm_u, cm_v);
    cm_a = cm_blerp(cm_lua, cm_rua, cm_lba, cm_rba, cm_u, cm_v);
  } else { cm_r = cm_lur; cm_g = cm_lug; cm_b = cm_lub; cm_a = cm_lua; }
}
int cm_dc = cm_ftoi(__colormap_wf_dc_color);
if (cm_dc == 0) { __useRgb = true; __colorR = (cm_r + 0.5) / 256.0; __colorG = (cm_g + 0.5) / 256.0; __colorB = (cm_b + 0.5) / 256.0; }
__doHide = cm_ftoi(__colormap_wf_with_alpha) > 0 ? cm_a <= 0.1 : false;
float cm_dz = __colormap_wf_offset_z;
if (fabsf(__colormap_wf_scale_z) > 1.0e-8) cm_dz += __colormap_wf_scale_z * ((0.299 * cm_r + 0.588 * cm_g + 0.113 * cm_b) / 255.0);
if (cm_ftoi(__colormap_wf_reset_z) != 0) __pz = cm_dz; else __pz += cm_dz;
if (cm_dc > 0) __pal = cm_nearest(cm_ftoi(cm_r), cm_ftoi(cm_g), cm_ftoi(cm_b));
// helpers
__device__ int cm_ftoi(float v) {
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  if (v > 0.0) return (int)(v + 0.5);
  if (v < 0.0) return -(int)(-v + 0.5);
  return 0;
}
__device__ int cm_trunc(float v) {
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  return (int)v;
}
// Java's int division (towards zero) and the tile wrap: ix -= (ix / w - 1) * w below 0, ix -= (ix / w) * w past w
__device__ int cm_tile(int i, int w) {
  if (i < 0) { int n = (int)truncf((float)i / (float)w) - 1; return i - n * w; }
  if (i >= w) { int n = (int)truncf((float)i / (float)w); return i - n * w; }
  return i;
}
// the gradient entry nearest to an RGB colour (getColorIdx / getUVColorIdx on 0..255 integers): JWildfire's
// RenderColors are its 0..255 * 200 / 256 = c * 25 / 32, so distances in 32ths are exact integers
__device__ float cm_nearest(int r, int g, int b) {
  int best = 0, bestD = 0;
  for (int i = 0; i < 256; i++) {
    float4 cc = read_imageStepMode(palette, numColors, (float)i / (float)numColors);
    int cr = (int)floorf(cc.x * 256.0 + 0.5), cg = (int)floorf(cc.y * 256.0 + 0.5), cb = (int)floorf(cc.z * 256.0 + 0.5);
    int dr = cr * 25 - r * 32, dg = cg * 25 - g * 32, db = cb * 25 - b * 32;
    int d = dr * dr + dg * dg + db * db;
    if (i == 0 || d < bestD) { bestD = d; best = i; }
  }
  return (float)best / 255.0;
}
__device__ float cm_blerp(float c00, float c10, float c01, float c11, float tx, float ty) {
  float a = c00 + (c10 - c00) * tx, b = c01 + (c11 - c01) * tx;
  return a + (b - a) * ty;
}
