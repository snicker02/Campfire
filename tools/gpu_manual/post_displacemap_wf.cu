// post_displacemap_wf (AbstractDisplacementMapWFFunc.transform): the picture under the transformed point rotates,
// moves, scales or shears the transformed point; color_mode 1 takes its colour too. Written by
// tools/jwf_more/make_gpu_image.mjs.
// table
// set: {"mode":1,"scale_x":0.6,"offset_x":0.2}
// set: {"mode":2,"bias":0.2,"tile_x":1,"tile_y":1}
// set: {"mode":3,"color_mode":1}
// set: {"mode":0,"color_mode":1,"bias":-0.3}
int dmp_w = TABLEI(0), dmp_h = TABLEI(1);
float dmp_x = (__px - (__post_displacemap_wf_offset_x + 0.5) + 1.0) / __post_displacemap_wf_scale_x * (float)(dmp_w - 1);
float dmp_y = (__py - (__post_displacemap_wf_offset_y + 0.5) + 1.0) / __post_displacemap_wf_scale_y * (float)(dmp_h - 1);
int dmp_ix = dmp_ftoi(dmp_x), dmp_iy = dmp_ftoi(dmp_y);
if (dmp_ftoi(__post_displacemap_wf_tile_x) == 1) dmp_ix = dmp_tile(dmp_ix, dmp_w);
if (dmp_ftoi(__post_displacemap_wf_tile_y) == 1) dmp_iy = dmp_tile(dmp_iy, dmp_h);
if (dmp_ix >= 0 && dmp_ix < dmp_w && dmp_iy >= 0 && dmp_iy < dmp_h) {
  int dmp_p = (int)TABLE(0 + 4 + 2 * (dmp_iy * dmp_w + dmp_ix));
  float dmp_r = (float)((dmp_p >> 16) & 255) / 255.0, dmp_g = (float)((dmp_p >> 8) & 255) / 255.0, dmp_b = (float)(dmp_p & 255) / 255.0;
  int dmp_mode = dmp_ftoi(__post_displacemap_wf_mode);
  if (dmp_mode == 1) {
    __px += (dmp_r - 0.5) * __post_displacemap_wf;
    __py += (dmp_g - 0.5) * __post_displacemap_wf;
  } else if (dmp_mode == 2) {
    float dmp_i = (0.299 * dmp_r + 0.588 * dmp_g + 0.113 * dmp_b) - __post_displacemap_wf_bias;
    if (dmp_i > 0.0) { float dmp_s = 1.0 + (dmp_i - 0.5) * __post_displacemap_wf; __px *= dmp_s; __py *= dmp_s; }
  } else if (dmp_mode == 3) {
    float dmp_ax = (dmp_r - 0.5) * __post_displacemap_wf, dmp_ay = (dmp_g - 0.5) * __post_displacemap_wf;
    float dmp_nx = __px * dmp_ax * dmp_ay + __py * dmp_ay;
    float dmp_ny = __px * dmp_ay - __py * dmp_ax * dmp_ay;
    __px = dmp_nx; __py = dmp_ny;
  } else {
    float dmp_i = (0.299 * dmp_r + 0.588 * dmp_g + 0.113 * dmp_b) - __post_displacemap_wf_bias;
    if (dmp_i > 0.0) {
      float dmp_an = dmp_i * 2.0 * M_PI * __post_displacemap_wf;
      float dmp_sa = sinf(dmp_an), dmp_ca = cosf(dmp_an);
      float dmp_nx = __px * dmp_ca - __py * dmp_sa;
      float dmp_ny = __px * dmp_sa + __py * dmp_ca;
      __px = dmp_nx; __py = dmp_ny;
    }
  }
  if (dmp_ftoi(__post_displacemap_wf_color_mode) == 1) {
    __useRgb = true;
    __colorR = (dmp_r * 255.0 + 0.5) / 256.0; __colorG = (dmp_g * 255.0 + 0.5) / 256.0; __colorB = (dmp_b * 255.0 + 0.5) / 256.0;
    __pal = dmp_nearestf(dmp_r, dmp_g, dmp_b);
  }
}
// helpers
__device__ int dmp_ftoi(float v) {
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  if (v > 0.0) return (int)(v + 0.5);
  if (v < 0.0) return -(int)(-v + 0.5);
  return 0;
}
__device__ int dmp_trunc(float v) {
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  return (int)v;
}
// Java's int division (towards zero) and the tile wrap: ix -= (ix / w - 1) * w below 0, ix -= (ix / w) * w past w
__device__ int dmp_tile(int i, int w) {
  if (i < 0) { int n = (int)truncf((float)i / (float)w) - 1; return i - n * w; }
  if (i >= w) { int n = (int)truncf((float)i / (float)w); return i - n * w; }
  return i;
}
// the gradient entry nearest to an RGB colour (getColorIdx / getUVColorIdx on 0..255 integers): JWildfire's
// RenderColors are its 0..255 * 200 / 256 = c * 25 / 32, so distances in 32ths are exact integers
__device__ float dmp_nearest(int r, int g, int b) {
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
__device__ float dmp_nearestf(float r, float g, float b) {
  int best = 0; float bestD = 0.0;
  for (int i = 0; i < 256; i++) {
    float4 cc = read_imageStepMode(palette, numColors, (float)i / (float)numColors);
    float cr = floorf(cc.x * 256.0 + 0.5) * 25.0 / 32.0, cg = floorf(cc.y * 256.0 + 0.5) * 25.0 / 32.0, cb = floorf(cc.z * 256.0 + 0.5) * 25.0 / 32.0;
    float d = (cr - r) * (cr - r) + (cg - g) * (cg - g) + (cb - b) * (cb - b);
    if (i == 0 || d < bestD) { bestD = d; best = i; }
  }
  return (float)best / 255.0;
}
