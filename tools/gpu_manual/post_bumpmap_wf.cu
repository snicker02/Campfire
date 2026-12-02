// post_bumpmap_wf (PostBumpMapWFFunc.transform): the brightness of the picture under the affine point lifts z.
// Written by tools/jwf_more/make_gpu_image.mjs.
// table
// set: {"scale_z":0.5,"offset_z":0.1,"scale_x":0.6}
// set: {"reset_z":1,"scale_z":-0.4,"offset_x":0.3,"offset_y":-0.2}
int bm_w = TABLEI(0), bm_h = TABLEI(1);
float bm_x = (__x - __post_bumpmap_wf_offset_x + 1.0) / __post_bumpmap_wf_scale_x * 0.5 * (float)(bm_w - 1);
float bm_y = (__y - __post_bumpmap_wf_offset_y + 1.0) / __post_bumpmap_wf_scale_y * 0.5 * (float)(bm_h - 1);
int bm_ix = bm_ftoi(bm_x), bm_iy = bm_ftoi(bm_y);
if (bm_ix >= 0 && bm_ix < bm_w && bm_iy >= 0 && bm_iy < bm_h) {
  int bm_p = (int)TABLE(0 + 4 + 2 * (bm_iy * bm_w + bm_ix));
  float bm_i = (0.299 * (float)((bm_p >> 16) & 255) + 0.588 * (float)((bm_p >> 8) & 255) + 0.113 * (float)(bm_p & 255)) / 255.0;
  float bm_dz = __post_bumpmap_wf_offset_z + __post_bumpmap_wf_scale_z * bm_i;
  if (bm_ftoi(__post_bumpmap_wf_reset_z) != 0) __pz = bm_dz; else __pz += bm_dz;
}
// helpers
__device__ int bm_ftoi(float v) {
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  if (v > 0.0) return (int)(v + 0.5);
  if (v < 0.0) return -(int)(-v + 0.5);
  return 0;
}
__device__ int bm_trunc(float v) {
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  return (int)v;
}
// Java's int division (towards zero) and the tile wrap: ix -= (ix / w - 1) * w below 0, ix -= (ix / w) * w past w
__device__ int bm_tile(int i, int w) {
  if (i < 0) { int n = (int)truncf((float)i / (float)w) - 1; return i - n * w; }
  if (i >= w) { int n = (int)truncf((float)i / (float)w); return i - n * w; }
  return i;
}
// the gradient entry nearest to an RGB colour (getColorIdx / getUVColorIdx on 0..255 integers): JWildfire's
// RenderColors are its 0..255 * 200 / 256 = c * 25 / 32, so distances in 32ths are exact integers
__device__ float bm_nearest(int r, int g, int b) {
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
