// displacemap_wf (AbstractDisplacementMapWFFunc.transform): the picture under the affine point rotates,
// moves, scales or shears the transformed point; color_mode 1 takes its colour too. Written by
// tools/jwf_more/make_gpu_image.mjs.
// table
// set: {"mode":1,"scale_x":0.6,"offset_x":0.2}
// set: {"mode":2,"bias":0.2,"tile_x":1,"tile_y":1}
// set: {"mode":3,"color_mode":1}
// set: {"mode":0,"color_mode":1,"bias":-0.3}
int dm_w = TABLEI(0), dm_h = TABLEI(1);
float dm_x = (__x - (__displacemap_wf_offset_x + 0.5) + 1.0) / __displacemap_wf_scale_x * (float)(dm_w - 1);
float dm_y = (__y - (__displacemap_wf_offset_y + 0.5) + 1.0) / __displacemap_wf_scale_y * (float)(dm_h - 1);
int dm_ix = dm_ftoi(dm_x), dm_iy = dm_ftoi(dm_y);
if (dm_ftoi(__displacemap_wf_tile_x) == 1) dm_ix = dm_tile(dm_ix, dm_w);
if (dm_ftoi(__displacemap_wf_tile_y) == 1) dm_iy = dm_tile(dm_iy, dm_h);
if (dm_ix >= 0 && dm_ix < dm_w && dm_iy >= 0 && dm_iy < dm_h) {
  int dm_p = (int)TABLE(0 + 4 + 2 * (dm_iy * dm_w + dm_ix));
  float dm_r = (float)((dm_p >> 16) & 255) / 255.0, dm_g = (float)((dm_p >> 8) & 255) / 255.0, dm_b = (float)(dm_p & 255) / 255.0;
  int dm_mode = dm_ftoi(__displacemap_wf_mode);
  if (dm_mode == 1) {
    __px += (dm_r - 0.5) * __displacemap_wf;
    __py += (dm_g - 0.5) * __displacemap_wf;
  } else if (dm_mode == 2) {
    float dm_i = (0.299 * dm_r + 0.588 * dm_g + 0.113 * dm_b) - __displacemap_wf_bias;
    if (dm_i > 0.0) { float dm_s = 1.0 + (dm_i - 0.5) * __displacemap_wf; __px *= dm_s; __py *= dm_s; }
  } else if (dm_mode == 3) {
    float dm_ax = (dm_r - 0.5) * __displacemap_wf, dm_ay = (dm_g - 0.5) * __displacemap_wf;
    float dm_nx = __px * dm_ax * dm_ay + __py * dm_ay;
    float dm_ny = __px * dm_ay - __py * dm_ax * dm_ay;
    __px = dm_nx; __py = dm_ny;
  } else {
    float dm_i = (0.299 * dm_r + 0.588 * dm_g + 0.113 * dm_b) - __displacemap_wf_bias;
    if (dm_i > 0.0) {
      float dm_an = dm_i * 2.0 * M_PI * __displacemap_wf;
      float dm_sa = sinf(dm_an), dm_ca = cosf(dm_an);
      float dm_nx = __px * dm_ca - __py * dm_sa;
      float dm_ny = __px * dm_sa + __py * dm_ca;
      __px = dm_nx; __py = dm_ny;
    }
  }
  if (dm_ftoi(__displacemap_wf_color_mode) == 1) {
    __useRgb = true;
    __colorR = (dm_r * 255.0 + 0.5) / 256.0; __colorG = (dm_g * 255.0 + 0.5) / 256.0; __colorB = (dm_b * 255.0 + 0.5) / 256.0;
    __pal = dm_nearestf(dm_r, dm_g, dm_b);
  }
}
// helpers
__device__ int dm_ftoi(float v) {
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  if (v > 0.0) return (int)(v + 0.5);
  if (v < 0.0) return -(int)(-v + 0.5);
  return 0;
}
__device__ int dm_trunc(float v) {
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  return (int)v;
}
// Java's int division (towards zero) and the tile wrap: ix -= (ix / w - 1) * w below 0, ix -= (ix / w) * w past w
__device__ int dm_tile(int i, int w) {
  if (i < 0) { int n = (int)truncf((float)i / (float)w) - 1; return i - n * w; }
  if (i >= w) { int n = (int)truncf((float)i / (float)w); return i - n * w; }
  return i;
}
// the gradient entry nearest to an RGB colour (getColorIdx / getUVColorIdx on 0..255 integers): JWildfire's
// RenderColors are its 0..255 * 200 / 256 = c * 25 / 32, so distances in 32ths are exact integers
__device__ float dm_nearest(int r, int g, int b) {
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
// getColorIdx(double...): JWildfire compares the 0..1 colour with its 0..200 RenderColors (the darkest entry wins)
__device__ float dm_nearestf(float r, float g, float b) {
  int best = 0; float bestD = 0.0;
  for (int i = 0; i < 256; i++) {
    float4 cc = read_imageStepMode(palette, numColors, (float)i / (float)numColors);
    float cr = floorf(cc.x * 256.0 + 0.5) * 25.0 / 32.0, cg = floorf(cc.y * 256.0 + 0.5) * 25.0 / 32.0, cb = floorf(cc.z * 256.0 + 0.5) * 25.0 / 32.0;
    float d = (cr - r) * (cr - r) + (cg - g) * (cg - g) + (cb - b) * (cb - b);
    if (i == 0 || d < bestD) { bestD = d; best = i; }
  }
  return (float)best / 255.0;
}
