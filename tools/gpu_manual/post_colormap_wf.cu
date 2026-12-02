// post_colormap_wf (AbstractColorMapWFFunc.transform): the colour of the picture under the transformed point
// (bilinear with blend_colormap), as a direct colour or the nearest gradient entry, its brightness lifting z. Written by
// tools/jwf_more/make_gpu_image.mjs.
// table
// set: {"blend_colormap":0,"scale_x":0.7,"offset_y":0.3}
// set: {"tile_x":1,"tile_y":1,"scale_z":0.4,"offset_z":0.1}
// set: {"dc_color":1,"blend_colormap":0}
// set: {"dc_color":1,"with_alpha":1,"reset_z":1,"scale_z":-0.3}
int cmp_w = TABLEI(0), cmp_h = TABLEI(1);
float cmp_x = (__px - (__post_colormap_wf_offset_x + 0.5) + 1.0) / __post_colormap_wf_scale_x * (float)(cmp_w - 2);
float cmp_y = (__py - (__post_colormap_wf_offset_y + 0.5) + 1.0) / __post_colormap_wf_scale_y * (float)(cmp_h - 2);
bool cmp_blend = cmp_ftoi(__post_colormap_wf_blend_colormap) > 0;
int cmp_ix = cmp_blend ? cmp_trunc(cmp_x) : cmp_ftoi(cmp_x);
int cmp_iy = cmp_blend ? cmp_trunc(cmp_y) : cmp_ftoi(cmp_y);
if (cmp_ftoi(__post_colormap_wf_tile_x) == 1) cmp_ix = cmp_tile(cmp_ix, cmp_w);
if (cmp_ftoi(__post_colormap_wf_tile_y) == 1) cmp_iy = cmp_tile(cmp_iy, cmp_h);
float cmp_r = 0.0, cmp_g = 0.0, cmp_b = 0.0, cmp_a = 0.0;
if (cmp_ix >= 0 && cmp_ix < cmp_w && cmp_iy >= 0 && cmp_iy < cmp_h) {
  int cmp_p = (int)TABLE(0 + 4 + 2 * (cmp_iy * cmp_w + cmp_ix));
  float cmp_lur = (float)((cmp_p >> 16) & 255), cmp_lug = (float)((cmp_p >> 8) & 255), cmp_lub = (float)(cmp_p & 255), cmp_lua = TABLE(0 + 5 + 2 * (cmp_iy * cmp_w + cmp_ix));
  if (cmp_blend) {
    float cmp_u = cmp_x - truncf(cmp_x), cmp_v = cmp_y - truncf(cmp_y);
    float cmp_rur = 0.0, cmp_rug = 0.0, cmp_rub = 0.0, cmp_rua = 0.0;
    float cmp_lbr = 0.0, cmp_lbg = 0.0, cmp_lbb = 0.0, cmp_lba = 0.0;
    float cmp_rbr = 0.0, cmp_rbg = 0.0, cmp_rbb = 0.0, cmp_rba = 0.0;
    if (cmp_ix < cmp_w - 1) { int q = (int)TABLE(0 + 4 + 2 * (cmp_iy * cmp_w + (cmp_ix + 1))); cmp_rur = (float)((q >> 16) & 255); cmp_rug = (float)((q >> 8) & 255); cmp_rub = (float)(q & 255); cmp_rua = TABLE(0 + 5 + 2 * (cmp_iy * cmp_w + (cmp_ix + 1))); }
    if (cmp_iy < cmp_h - 1) { int q = (int)TABLE(0 + 4 + 2 * ((cmp_iy + 1) * cmp_w + cmp_ix)); cmp_lbr = (float)((q >> 16) & 255); cmp_lbg = (float)((q >> 8) & 255); cmp_lbb = (float)(q & 255); cmp_lba = TABLE(0 + 5 + 2 * ((cmp_iy + 1) * cmp_w + cmp_ix)); }
    if (cmp_ix < cmp_w - 1 && cmp_iy < cmp_h - 1) { int q = (int)TABLE(0 + 4 + 2 * ((cmp_iy + 1) * cmp_w + (cmp_ix + 1))); cmp_rbr = (float)((q >> 16) & 255); cmp_rbg = (float)((q >> 8) & 255); cmp_rbb = (float)(q & 255); cmp_rba = TABLE(0 + 5 + 2 * ((cmp_iy + 1) * cmp_w + (cmp_ix + 1))); }
    cmp_r = cmp_blerp(cmp_lur, cmp_rur, cmp_lbr, cmp_rbr, cmp_u, cmp_v);
    cmp_g = cmp_blerp(cmp_lug, cmp_rug, cmp_lbg, cmp_rbg, cmp_u, cmp_v);
    cmp_b = cmp_blerp(cmp_lub, cmp_rub, cmp_lbb, cmp_rbb, cmp_u, cmp_v);
    cmp_a = cmp_blerp(cmp_lua, cmp_rua, cmp_lba, cmp_rba, cmp_u, cmp_v);
  } else { cmp_r = cmp_lur; cmp_g = cmp_lug; cmp_b = cmp_lub; cmp_a = cmp_lua; }
}
int cmp_dc = cmp_ftoi(__post_colormap_wf_dc_color);
if (cmp_dc == 0) { __useRgb = true; __colorR = (cmp_r + 0.5) / 256.0; __colorG = (cmp_g + 0.5) / 256.0; __colorB = (cmp_b + 0.5) / 256.0; }
__doHide = cmp_ftoi(__post_colormap_wf_with_alpha) > 0 ? cmp_a <= 0.1 : false;
float cmp_dz = __post_colormap_wf_offset_z;
if (fabsf(__post_colormap_wf_scale_z) > 1.0e-8) cmp_dz += __post_colormap_wf_scale_z * ((0.299 * cmp_r + 0.588 * cmp_g + 0.113 * cmp_b) / 255.0);
if (cmp_ftoi(__post_colormap_wf_reset_z) != 0) __pz = cmp_dz; else __pz += cmp_dz;
if (cmp_dc > 0) __pal = cmp_nearest(cmp_ftoi(cmp_r), cmp_ftoi(cmp_g), cmp_ftoi(cmp_b));
// helpers
__device__ int cmp_ftoi(float v) {
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  if (v > 0.0) return (int)(v + 0.5);
  if (v < 0.0) return -(int)(-v + 0.5);
  return 0;
}
__device__ int cmp_trunc(float v) {
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  return (int)v;
}
// Java's int division (towards zero) and the tile wrap: ix -= (ix / w - 1) * w below 0, ix -= (ix / w) * w past w
__device__ int cmp_tile(int i, int w) {
  if (i < 0) { int n = (int)truncf((float)i / (float)w) - 1; return i - n * w; }
  if (i >= w) { int n = (int)truncf((float)i / (float)w); return i - n * w; }
  return i;
}
// the gradient entry nearest to an RGB colour (getColorIdx / getUVColorIdx on 0..255 integers): JWildfire's
// RenderColors are its 0..255 * 200 / 256 = c * 25 / 32, so distances in 32ths are exact integers
__device__ float cmp_nearest(int r, int g, int b) {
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
__device__ float cmp_blerp(float c00, float c10, float c01, float c11, float tx, float ty) {
  float a = c00 + (c10 - c00) * tx, b = c01 + (c11 - c01) * tx;
  return a + (b - a) * ty;
}
