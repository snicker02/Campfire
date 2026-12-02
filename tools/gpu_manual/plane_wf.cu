// plane_wf (PlaneWFFunc.transform): a random point of a square in the xy, yz or zx plane, lifted by the displacement
// map, coloured by u, v, u * v or the colour map. Its two pictures are the variation's table (planeTable). Written by
// tools/jwf_more/make_gpu_image.mjs.
// table
// set: {"axis":0,"color_mode":1,"size":1.5,"position":0.2}
// set: {"axis":1,"color_mode":2}
// set: {"axis":2,"color_mode":0,"calc_color_idx":1}
// set: {"axis":0,"color_mode":3,"direct_color":0}
int pl_cb = TABLEI(0), pl_db = TABLEI(1);
bool pl_dact = TABLEI(3) > 0;
int pl_axis = pl_ftoi(__plane_wf_axis);
float pl_u = 0.0, pl_v = 0.0, pl_x = 0.0, pl_y = 0.0, pl_z = 0.0;
bool pl_any = pl_axis >= 0 && pl_axis <= 2;
if (pl_any) {
  float pl_r1 = 0.5 - RANDFLOAT();
  float pl_r2 = 0.5 - RANDFLOAT();
  // (u, v) on the plane: xy (x, y), yz (y, z), zx (z, x); the first two random numbers are x / y / x and y / z / z
  if (pl_axis == 0) { pl_u = pl_r1; pl_v = pl_r2; } else if (pl_axis == 1) { pl_u = pl_r1; pl_v = pl_r2; } else { pl_u = pl_r2; pl_v = pl_r1; }
  // the displacement map's green channel (DisplacementMapHolder.calculateImageDisplacement)
  float pl_d = 0.0;
  if (pl_dact) {
    int pl_dw = TABLEI(pl_db), pl_dh = TABLEI(pl_db + 1);
    float pl_iu = (pl_u + 0.5) * (float)pl_dw, pl_iv = (pl_v + 0.5) * (float)pl_dh;
    int pl_ix = pl_trunc(pl_iu), pl_iy = pl_trunc(pl_iv);
    if (pl_ix >= 0 && pl_ix < pl_dw && pl_iy >= 0 && pl_iy < pl_dh) {
      float pl_g00 = (float)(((int)TABLE(pl_db + 4 + 2 * (pl_iy * pl_dw + pl_ix)) >> 8) & 255);
      if (pl_ftoi(__plane_wf_blend_displ_map) > 0) {
        int pl_ix1 = pl_ix + 1; if (pl_ix1 >= pl_dw) pl_ix1 = 0;
        int pl_iy1 = pl_iy + 1; if (pl_iy1 >= pl_dh) pl_iy1 = 0;
        float pl_g10 = (float)(((int)TABLE(pl_db + 4 + 2 * (pl_iy * pl_dw + pl_ix1)) >> 8) & 255);
        float pl_g01 = (float)(((int)TABLE(pl_db + 4 + 2 * (pl_iy1 * pl_dw + pl_ix)) >> 8) & 255);
        float pl_g11 = (float)(((int)TABLE(pl_db + 4 + 2 * (pl_iy1 * pl_dw + pl_ix1)) >> 8) & 255);
        pl_d = pl_blerp(pl_g00, pl_g10, pl_g01, pl_g11, pl_iu - truncf(pl_iu), pl_iv - truncf(pl_iv)) / 255.0;
      } else pl_d = pl_g00 / 255.0;
    }
    pl_d *= __plane_wf_displ_amount;
  }
  float pl_h = __plane_wf_position + pl_d;
  if (pl_axis == 0) { pl_x = pl_r1; pl_y = pl_r2; pl_z = pl_h; }
  else if (pl_axis == 1) { pl_y = pl_r1; pl_z = pl_r2; pl_x = pl_h; }
  else { pl_x = pl_r1; pl_z = pl_r2; pl_y = pl_h; }
  // setColor
  if (pl_ftoi(__plane_wf_direct_color) > 0) {
    int pl_cm = pl_ftoi(__plane_wf_color_mode);
    if (pl_cm == 2) __pal = pl_v + 0.5;
    else if (pl_cm == 3) __pal = (pl_v + 0.5) * (pl_u + 0.5);
    else if (pl_cm == 0) {
      // ColorMapHolder.applyImageColor (black outside the picture, or without one)
      int pl_cw = TABLEI(pl_cb), pl_ch = TABLEI(pl_cb + 1);
      float pl_iu = (pl_u + 0.5) * (float)pl_cw, pl_iv = (pl_v + 0.5) * (float)pl_ch;
      int pl_ix = pl_trunc(pl_iu), pl_iy = pl_trunc(pl_iv);
      float pl_r = 0.0, pl_g = 0.0, pl_b = 0.0;
      if (pl_ix >= 0 && pl_ix < pl_cw && pl_iy >= 0 && pl_iy < pl_ch) {
        int pl_p = (int)TABLE(pl_cb + 4 + 2 * (pl_iy * pl_cw + pl_ix));
        pl_r = (float)((pl_p >> 16) & 255); pl_g = (float)((pl_p >> 8) & 255); pl_b = (float)(pl_p & 255);
        if (pl_ftoi(__plane_wf_blend_colormap) > 0) {
          int pl_ix1 = pl_ix + 1; if (pl_ix1 >= pl_cw) pl_ix1 = 0;
          int pl_iy1 = pl_iy + 1; if (pl_iy1 >= pl_ch) pl_iy1 = 0;
          int pl_q10 = (int)TABLE(pl_cb + 4 + 2 * (pl_iy * pl_cw + pl_ix1)), pl_q01 = (int)TABLE(pl_cb + 4 + 2 * (pl_iy1 * pl_cw + pl_ix)), pl_q11 = (int)TABLE(pl_cb + 4 + 2 * (pl_iy1 * pl_cw + pl_ix1));
          float pl_fu = pl_iu - truncf(pl_iu), pl_fv = pl_iv - truncf(pl_iv);
          pl_r = pl_blerp(pl_r, (float)((pl_q10 >> 16) & 255), (float)((pl_q01 >> 16) & 255), (float)((pl_q11 >> 16) & 255), pl_fu, pl_fv);
          pl_g = pl_blerp(pl_g, (float)((pl_q10 >> 8) & 255), (float)((pl_q01 >> 8) & 255), (float)((pl_q11 >> 8) & 255), pl_fu, pl_fv);
          pl_b = pl_blerp(pl_b, (float)(pl_q10 & 255), (float)(pl_q01 & 255), (float)(pl_q11 & 255), pl_fu, pl_fv);
        }
      }
      __useRgb = true;
      __colorR = (pl_r + 0.5) / 256.0; __colorG = (pl_g + 0.5) / 256.0; __colorB = (pl_b + 0.5) / 256.0;
      if (pl_ftoi(__plane_wf_calc_color_idx) == 1) __pal = pl_nearest(pl_ftoi(pl_r), pl_ftoi(pl_g), pl_ftoi(pl_b));
    } else __pal = pl_u + 0.5;
    if (__pal < 0.0) __pal = 0.0;
    else if (__pal > 1.0) __pal = 1.0;
  }
  pl_x *= __plane_wf_size;
  pl_y *= __plane_wf_size;
  pl_z *= __plane_wf_size;
  if (pl_axis == 0) pl_z = pl_h;
  else if (pl_axis == 1) pl_x = pl_h;
  else pl_y = pl_h;
}
__px += __plane_wf * pl_x;
__py += __plane_wf * pl_y;
__pz += __plane_wf * pl_z;
// helpers
__device__ int pl_ftoi(float v) {
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  if (v > 0.0) return (int)(v + 0.5);
  if (v < 0.0) return -(int)(-v + 0.5);
  return 0;
}
__device__ int pl_trunc(float v) {
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  return (int)v;
}
// Java's int division (towards zero) and the tile wrap: ix -= (ix / w - 1) * w below 0, ix -= (ix / w) * w past w
__device__ int pl_tile(int i, int w) {
  if (i < 0) { int n = (int)truncf((float)i / (float)w) - 1; return i - n * w; }
  if (i >= w) { int n = (int)truncf((float)i / (float)w); return i - n * w; }
  return i;
}
// the gradient entry nearest to an RGB colour (getColorIdx / getUVColorIdx on 0..255 integers): JWildfire's
// RenderColors are its 0..255 * 200 / 256 = c * 25 / 32, so distances in 32ths are exact integers
__device__ float pl_nearest(int r, int g, int b) {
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
__device__ float pl_blerp(float c00, float c10, float c01, float c11, float tx, float ty) {
  float a = c00 + (c10 - c00) * tx, b = c01 + (c11 - c01) * tx;
  return a + (b - a) * ty;
}
