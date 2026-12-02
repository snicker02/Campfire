// make_gpu_image.mjs — GPU snippets for JWildfire's picture variations, written to tools/gpu_manual:
//
//   node tools/jwf_more/make_gpu_image.mjs
//
// colormap_wf / post_colormap_wf (AbstractColorMapWFFunc), displacemap_wf / post_displacemap_wf
// (AbstractDisplacementMapWFFunc), post_bumpmap_wf (PostBumpMapWFFunc) and plane_wf (PlaneWFFunc, its ColorMapHolder
// and DisplacementMapHolder). The picture is the variation's table (engine/gpu/gputables.js imageTable / planeTable:
// width, height, then per pixel R * 65536 + G * 256 + B and alpha). The nearest-gradient-colour modes search the
// shader's gradient as the Java searches its RenderColors (JWildfire's 0..255 * 200 / 256). gpu_build.mjs checks the
// snippets against the CPU version; a picture the GPU can't take (HDR, too large) keeps the flame on the CPU
// (engine/gpu/glslgen.js CPU_ONLY_WHEN).
import fs from 'fs';
import path from 'path';

const here = path.dirname(new URL(import.meta.url).pathname);
const out = path.resolve(here, '../gpu_manual');
const write = (n, txt) => fs.writeFileSync(path.join(out, n + '.cu'), txt.replace(/^\n/, ''));

// shared helpers, prefixed per variation (helpers of every variation in a flame share the shader)
const helpers = (p) => `__device__ int ${p}_ftoi(float v) {
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  if (v > 0.0) return (int)(v + 0.5);
  if (v < 0.0) return -(int)(-v + 0.5);
  return 0;
}
__device__ int ${p}_trunc(float v) {
  if (v >= 2147483520.0) return 2147483647;
  if (v <= -2147483520.0) return -2147483647 - 1;
  return (int)v;
}
// Java's int division (towards zero) and the tile wrap: ix -= (ix / w - 1) * w below 0, ix -= (ix / w) * w past w
__device__ int ${p}_tile(int i, int w) {
  if (i < 0) { int n = (int)truncf((float)i / (float)w) - 1; return i - n * w; }
  if (i >= w) { int n = (int)truncf((float)i / (float)w); return i - n * w; }
  return i;
}
// the gradient entry nearest to an RGB colour (getColorIdx / getUVColorIdx on 0..255 integers): JWildfire's
// RenderColors are its 0..255 * 200 / 256 = c * 25 / 32, so distances in 32ths are exact integers
__device__ float ${p}_nearest(int r, int g, int b) {
  int best = 0, bestD = 0;
  for (int i = 0; i < 256; i++) {
    float4 cc = read_imageStepMode(palette, numColors, (float)i / (float)numColors);
    int cr = (int)floorf(cc.x * 256.0 + 0.5), cg = (int)floorf(cc.y * 256.0 + 0.5), cb = (int)floorf(cc.z * 256.0 + 0.5);
    int dr = cr * 25 - r * 32, dg = cg * 25 - g * 32, db = cb * 25 - b * 32;
    int d = dr * dr + dg * dg + db * db;
    if (i == 0 || d < bestD) { bestD = d; best = i; }
  }
  return (float)best / 255.0;
}`;
// a pixel of the picture whose block starts at table index b: its packed RGB and its alpha
const px = (b, w, ix, iy) => `(int)TABLE(${b} + 4 + 2 * (${iy} * ${w} + ${ix}))`;
const pa = (b, w, ix, iy) => `TABLE(${b} + 5 + 2 * (${iy} * ${w} + ${ix}))`;

// ---- colormap_wf, post_colormap_wf
for (const [n, post] of [['colormap_wf', false], ['post_colormap_wf', true]]) {
  const P = (q) => `__${n}_${q}`, h = 'cm' + (post ? 'p' : '');
  write(n, `
// ${n} (AbstractColorMapWFFunc.transform): the colour of the picture under the ${post ? 'transformed' : 'affine'} point
// (bilinear with blend_colormap), as a direct colour or the nearest gradient entry, its brightness lifting z. Written by
// tools/jwf_more/make_gpu_image.mjs.
// table
// set: {"blend_colormap":0,"scale_x":0.7,"offset_y":0.3}
// set: {"tile_x":1,"tile_y":1,"scale_z":0.4,"offset_z":0.1}
// set: {"dc_color":1,"blend_colormap":0}
// set: {"dc_color":1,"with_alpha":1,"reset_z":1,"scale_z":-0.3}
int ${h}_w = TABLEI(0), ${h}_h = TABLEI(1);
float ${h}_x = (${post ? '__px' : '__x'} - (${P('offset_x')} + 0.5) + 1.0) / ${P('scale_x')} * (float)(${h}_w - 2);
float ${h}_y = (${post ? '__py' : '__y'} - (${P('offset_y')} + 0.5) + 1.0) / ${P('scale_y')} * (float)(${h}_h - 2);
bool ${h}_blend = ${h}_ftoi(${P('blend_colormap')}) > 0;
int ${h}_ix = ${h}_blend ? ${h}_trunc(${h}_x) : ${h}_ftoi(${h}_x);
int ${h}_iy = ${h}_blend ? ${h}_trunc(${h}_y) : ${h}_ftoi(${h}_y);
if (${h}_ftoi(${P('tile_x')}) == 1) ${h}_ix = ${h}_tile(${h}_ix, ${h}_w);
if (${h}_ftoi(${P('tile_y')}) == 1) ${h}_iy = ${h}_tile(${h}_iy, ${h}_h);
float ${h}_r = 0.0, ${h}_g = 0.0, ${h}_b = 0.0, ${h}_a = 0.0;
if (${h}_ix >= 0 && ${h}_ix < ${h}_w && ${h}_iy >= 0 && ${h}_iy < ${h}_h) {
  int ${h}_p = ${px(0, `${h}_w`, `${h}_ix`, `${h}_iy`)};
  float ${h}_lur = (float)((${h}_p >> 16) & 255), ${h}_lug = (float)((${h}_p >> 8) & 255), ${h}_lub = (float)(${h}_p & 255), ${h}_lua = ${pa(0, `${h}_w`, `${h}_ix`, `${h}_iy`)};
  if (${h}_blend) {
    float ${h}_u = ${h}_x - truncf(${h}_x), ${h}_v = ${h}_y - truncf(${h}_y);
    float ${h}_rur = 0.0, ${h}_rug = 0.0, ${h}_rub = 0.0, ${h}_rua = 0.0;
    float ${h}_lbr = 0.0, ${h}_lbg = 0.0, ${h}_lbb = 0.0, ${h}_lba = 0.0;
    float ${h}_rbr = 0.0, ${h}_rbg = 0.0, ${h}_rbb = 0.0, ${h}_rba = 0.0;
    if (${h}_ix < ${h}_w - 1) { int q = ${px(0, `${h}_w`, `(${h}_ix + 1)`, `${h}_iy`)}; ${h}_rur = (float)((q >> 16) & 255); ${h}_rug = (float)((q >> 8) & 255); ${h}_rub = (float)(q & 255); ${h}_rua = ${pa(0, `${h}_w`, `(${h}_ix + 1)`, `${h}_iy`)}; }
    if (${h}_iy < ${h}_h - 1) { int q = ${px(0, `${h}_w`, `${h}_ix`, `(${h}_iy + 1)`)}; ${h}_lbr = (float)((q >> 16) & 255); ${h}_lbg = (float)((q >> 8) & 255); ${h}_lbb = (float)(q & 255); ${h}_lba = ${pa(0, `${h}_w`, `${h}_ix`, `(${h}_iy + 1)`)}; }
    if (${h}_ix < ${h}_w - 1 && ${h}_iy < ${h}_h - 1) { int q = ${px(0, `${h}_w`, `(${h}_ix + 1)`, `(${h}_iy + 1)`)}; ${h}_rbr = (float)((q >> 16) & 255); ${h}_rbg = (float)((q >> 8) & 255); ${h}_rbb = (float)(q & 255); ${h}_rba = ${pa(0, `${h}_w`, `(${h}_ix + 1)`, `(${h}_iy + 1)`)}; }
    ${h}_r = ${h}_blerp(${h}_lur, ${h}_rur, ${h}_lbr, ${h}_rbr, ${h}_u, ${h}_v);
    ${h}_g = ${h}_blerp(${h}_lug, ${h}_rug, ${h}_lbg, ${h}_rbg, ${h}_u, ${h}_v);
    ${h}_b = ${h}_blerp(${h}_lub, ${h}_rub, ${h}_lbb, ${h}_rbb, ${h}_u, ${h}_v);
    ${h}_a = ${h}_blerp(${h}_lua, ${h}_rua, ${h}_lba, ${h}_rba, ${h}_u, ${h}_v);
  } else { ${h}_r = ${h}_lur; ${h}_g = ${h}_lug; ${h}_b = ${h}_lub; ${h}_a = ${h}_lua; }
}
int ${h}_dc = ${h}_ftoi(${P('dc_color')});
if (${h}_dc == 0) { __useRgb = true; __colorR = (${h}_r + 0.5) / 256.0; __colorG = (${h}_g + 0.5) / 256.0; __colorB = (${h}_b + 0.5) / 256.0; }
__doHide = ${h}_ftoi(${P('with_alpha')}) > 0 ? ${h}_a <= 0.1 : false;
float ${h}_dz = ${P('offset_z')};
if (fabsf(${P('scale_z')}) > 1.0e-8) ${h}_dz += ${P('scale_z')} * ((0.299 * ${h}_r + 0.588 * ${h}_g + 0.113 * ${h}_b) / 255.0);
if (${h}_ftoi(${P('reset_z')}) != 0) __pz = ${h}_dz; else __pz += ${h}_dz;
if (${h}_dc > 0) __pal = ${h}_nearest(${h}_ftoi(${h}_r), ${h}_ftoi(${h}_g), ${h}_ftoi(${h}_b));
// helpers
${helpers(h)}
__device__ float ${h}_blerp(float c00, float c10, float c01, float c11, float tx, float ty) {
  float a = c00 + (c10 - c00) * tx, b = c01 + (c11 - c01) * tx;
  return a + (b - a) * ty;
}
`);
}

// ---- displacemap_wf, post_displacemap_wf
for (const [n, post] of [['displacemap_wf', false], ['post_displacemap_wf', true]]) {
  const P = (q) => `__${n}_${q}`, h = 'dm' + (post ? 'p' : '');
  write(n, `
// ${n} (AbstractDisplacementMapWFFunc.transform): the picture under the ${post ? 'transformed' : 'affine'} point rotates,
// moves, scales or shears the transformed point; color_mode 1 takes its colour too. Written by
// tools/jwf_more/make_gpu_image.mjs.
// table
// set: {"mode":1,"scale_x":0.6,"offset_x":0.2}
// set: {"mode":2,"bias":0.2,"tile_x":1,"tile_y":1}
// set: {"mode":3,"color_mode":1}
// set: {"mode":0,"color_mode":1,"bias":-0.3}
int ${h}_w = TABLEI(0), ${h}_h = TABLEI(1);
float ${h}_x = (${post ? '__px' : '__x'} - (${P('offset_x')} + 0.5) + 1.0) / ${P('scale_x')} * (float)(${h}_w - 1);
float ${h}_y = (${post ? '__py' : '__y'} - (${P('offset_y')} + 0.5) + 1.0) / ${P('scale_y')} * (float)(${h}_h - 1);
int ${h}_ix = ${h}_ftoi(${h}_x), ${h}_iy = ${h}_ftoi(${h}_y);
if (${h}_ftoi(${P('tile_x')}) == 1) ${h}_ix = ${h}_tile(${h}_ix, ${h}_w);
if (${h}_ftoi(${P('tile_y')}) == 1) ${h}_iy = ${h}_tile(${h}_iy, ${h}_h);
if (${h}_ix >= 0 && ${h}_ix < ${h}_w && ${h}_iy >= 0 && ${h}_iy < ${h}_h) {
  int ${h}_p = ${px(0, `${h}_w`, `${h}_ix`, `${h}_iy`)};
  float ${h}_r = (float)((${h}_p >> 16) & 255) / 255.0, ${h}_g = (float)((${h}_p >> 8) & 255) / 255.0, ${h}_b = (float)(${h}_p & 255) / 255.0;
  int ${h}_mode = ${h}_ftoi(${P('mode')});
  if (${h}_mode == 1) {
    __px += (${h}_r - 0.5) * __${n};
    __py += (${h}_g - 0.5) * __${n};
  } else if (${h}_mode == 2) {
    float ${h}_i = (0.299 * ${h}_r + 0.588 * ${h}_g + 0.113 * ${h}_b) - ${P('bias')};
    if (${h}_i > 0.0) { float ${h}_s = 1.0 + (${h}_i - 0.5) * __${n}; __px *= ${h}_s; __py *= ${h}_s; }
  } else if (${h}_mode == 3) {
    float ${h}_ax = (${h}_r - 0.5) * __${n}, ${h}_ay = (${h}_g - 0.5) * __${n};
    float ${h}_nx = __px * ${h}_ax * ${h}_ay + __py * ${h}_ay;
    float ${h}_ny = __px * ${h}_ay - __py * ${h}_ax * ${h}_ay;
    __px = ${h}_nx; __py = ${h}_ny;
  } else {
    float ${h}_i = (0.299 * ${h}_r + 0.588 * ${h}_g + 0.113 * ${h}_b) - ${P('bias')};
    if (${h}_i > 0.0) {
      float ${h}_an = ${h}_i * 2.0 * M_PI * __${n};
      float ${h}_sa = sinf(${h}_an), ${h}_ca = cosf(${h}_an);
      float ${h}_nx = __px * ${h}_ca - __py * ${h}_sa;
      float ${h}_ny = __px * ${h}_sa + __py * ${h}_ca;
      __px = ${h}_nx; __py = ${h}_ny;
    }
  }
  if (${h}_ftoi(${P('color_mode')}) == 1) {
    __useRgb = true;
    __colorR = (${h}_r * 255.0 + 0.5) / 256.0; __colorG = (${h}_g * 255.0 + 0.5) / 256.0; __colorB = (${h}_b * 255.0 + 0.5) / 256.0;
    __pal = ${h}_nearestf(${h}_r, ${h}_g, ${h}_b);
  }
}
// helpers
${helpers(h)}
// getColorIdx(double...): JWildfire compares the 0..1 colour with its 0..200 RenderColors (the darkest entry wins)
__device__ float ${h}_nearestf(float r, float g, float b) {
  int best = 0; float bestD = 0.0;
  for (int i = 0; i < 256; i++) {
    float4 cc = read_imageStepMode(palette, numColors, (float)i / (float)numColors);
    float cr = floorf(cc.x * 256.0 + 0.5) * 25.0 / 32.0, cg = floorf(cc.y * 256.0 + 0.5) * 25.0 / 32.0, cb = floorf(cc.z * 256.0 + 0.5) * 25.0 / 32.0;
    float d = (cr - r) * (cr - r) + (cg - g) * (cg - g) + (cb - b) * (cb - b);
    if (i == 0 || d < bestD) { bestD = d; best = i; }
  }
  return (float)best / 255.0;
}
`);
}

// ---- post_bumpmap_wf
write('post_bumpmap_wf', `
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
  int bm_p = ${px(0, 'bm_w', 'bm_ix', 'bm_iy')};
  float bm_i = (0.299 * (float)((bm_p >> 16) & 255) + 0.588 * (float)((bm_p >> 8) & 255) + 0.113 * (float)(bm_p & 255)) / 255.0;
  float bm_dz = __post_bumpmap_wf_offset_z + __post_bumpmap_wf_scale_z * bm_i;
  if (bm_ftoi(__post_bumpmap_wf_reset_z) != 0) __pz = bm_dz; else __pz += bm_dz;
}
// helpers
${helpers('bm')}
`);

// ---- plane_wf
const PP = (q) => `__plane_wf_${q}`;
write('plane_wf', `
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
int pl_axis = pl_ftoi(${PP('axis')});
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
      float pl_g00 = (float)((${px('pl_db', 'pl_dw', 'pl_ix', 'pl_iy')} >> 8) & 255);
      if (pl_ftoi(${PP('blend_displ_map')}) > 0) {
        int pl_ix1 = pl_ix + 1; if (pl_ix1 >= pl_dw) pl_ix1 = 0;
        int pl_iy1 = pl_iy + 1; if (pl_iy1 >= pl_dh) pl_iy1 = 0;
        float pl_g10 = (float)((${px('pl_db', 'pl_dw', 'pl_ix1', 'pl_iy')} >> 8) & 255);
        float pl_g01 = (float)((${px('pl_db', 'pl_dw', 'pl_ix', 'pl_iy1')} >> 8) & 255);
        float pl_g11 = (float)((${px('pl_db', 'pl_dw', 'pl_ix1', 'pl_iy1')} >> 8) & 255);
        pl_d = pl_blerp(pl_g00, pl_g10, pl_g01, pl_g11, pl_iu - truncf(pl_iu), pl_iv - truncf(pl_iv)) / 255.0;
      } else pl_d = pl_g00 / 255.0;
    }
    pl_d *= ${PP('displ_amount')};
  }
  float pl_h = ${PP('position')} + pl_d;
  if (pl_axis == 0) { pl_x = pl_r1; pl_y = pl_r2; pl_z = pl_h; }
  else if (pl_axis == 1) { pl_y = pl_r1; pl_z = pl_r2; pl_x = pl_h; }
  else { pl_x = pl_r1; pl_z = pl_r2; pl_y = pl_h; }
  // setColor
  if (pl_ftoi(${PP('direct_color')}) > 0) {
    int pl_cm = pl_ftoi(${PP('color_mode')});
    if (pl_cm == 2) __pal = pl_v + 0.5;
    else if (pl_cm == 3) __pal = (pl_v + 0.5) * (pl_u + 0.5);
    else if (pl_cm == 0) {
      // ColorMapHolder.applyImageColor (black outside the picture, or without one)
      int pl_cw = TABLEI(pl_cb), pl_ch = TABLEI(pl_cb + 1);
      float pl_iu = (pl_u + 0.5) * (float)pl_cw, pl_iv = (pl_v + 0.5) * (float)pl_ch;
      int pl_ix = pl_trunc(pl_iu), pl_iy = pl_trunc(pl_iv);
      float pl_r = 0.0, pl_g = 0.0, pl_b = 0.0;
      if (pl_ix >= 0 && pl_ix < pl_cw && pl_iy >= 0 && pl_iy < pl_ch) {
        int pl_p = ${px('pl_cb', 'pl_cw', 'pl_ix', 'pl_iy')};
        pl_r = (float)((pl_p >> 16) & 255); pl_g = (float)((pl_p >> 8) & 255); pl_b = (float)(pl_p & 255);
        if (pl_ftoi(${PP('blend_colormap')}) > 0) {
          int pl_ix1 = pl_ix + 1; if (pl_ix1 >= pl_cw) pl_ix1 = 0;
          int pl_iy1 = pl_iy + 1; if (pl_iy1 >= pl_ch) pl_iy1 = 0;
          int pl_q10 = ${px('pl_cb', 'pl_cw', 'pl_ix1', 'pl_iy')}, pl_q01 = ${px('pl_cb', 'pl_cw', 'pl_ix', 'pl_iy1')}, pl_q11 = ${px('pl_cb', 'pl_cw', 'pl_ix1', 'pl_iy1')};
          float pl_fu = pl_iu - truncf(pl_iu), pl_fv = pl_iv - truncf(pl_iv);
          pl_r = pl_blerp(pl_r, (float)((pl_q10 >> 16) & 255), (float)((pl_q01 >> 16) & 255), (float)((pl_q11 >> 16) & 255), pl_fu, pl_fv);
          pl_g = pl_blerp(pl_g, (float)((pl_q10 >> 8) & 255), (float)((pl_q01 >> 8) & 255), (float)((pl_q11 >> 8) & 255), pl_fu, pl_fv);
          pl_b = pl_blerp(pl_b, (float)(pl_q10 & 255), (float)(pl_q01 & 255), (float)(pl_q11 & 255), pl_fu, pl_fv);
        }
      }
      __useRgb = true;
      __colorR = (pl_r + 0.5) / 256.0; __colorG = (pl_g + 0.5) / 256.0; __colorB = (pl_b + 0.5) / 256.0;
      if (pl_ftoi(${PP('calc_color_idx')}) == 1) __pal = pl_nearest(pl_ftoi(pl_r), pl_ftoi(pl_g), pl_ftoi(pl_b));
    } else __pal = pl_u + 0.5;
    if (__pal < 0.0) __pal = 0.0;
    else if (__pal > 1.0) __pal = 1.0;
  }
  pl_x *= ${PP('size')};
  pl_y *= ${PP('size')};
  pl_z *= ${PP('size')};
  if (pl_axis == 0) pl_z = pl_h;
  else if (pl_axis == 1) pl_x = pl_h;
  else pl_y = pl_h;
}
__px += __plane_wf * pl_x;
__py += __plane_wf * pl_y;
__pz += __plane_wf * pl_z;
// helpers
${helpers('pl')}
__device__ float pl_blerp(float c00, float c10, float c01, float c11, float tx, float ty) {
  float a = c00 + (c10 - c00) * tx, b = c01 + (c11 - c01) * tx;
  return a + (b - a) * ty;
}
`);
console.log('wrote 6');
