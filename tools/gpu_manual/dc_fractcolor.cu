// dc_fractcolor (DC_FractColorFunc.java, Jesus Sosa; a DC_BaseFunc): colours from an iterated fold
// O -> |O / dot(O, O) - (1, 1, 0.3 y_par)| * (1.3, 1, 0.777) with its y and z swapped, started at (x zoom, y zoom,
// 1.5 - x_par + 0.04 sin(time)). Written from the Java: JWildfire's GPU code starts blue at 1.5 * x_par and draws
// x, y from [-1, 1] instead of [-0.5, 0.5].
// set: {"zoom":1.0,"time":0.0,"xpar":0.5,"ypar":0.5,"iters":20,"Gradient":0}
// set: {"zoom":2.5,"time":1.3,"xpar":0.2,"ypar":0.8,"iters":12,"Gradient":1}
// set: {"zoom":0.7,"time":-0.6,"xpar":0.9,"ypar":0.1,"iters":8,"Gradient":2,"scale_z":0.5,"offset_z":0.1,"reset_z":0}
// set: {"zoom":1.0,"time":2.0,"iters":15,"Gradient":0,"ColorOnly":1}
float x, y;
if ((int)__dc_fractcolor_ColorOnly == 1) { x = __x; y = __y; }
else { x = RANDFLOAT() - 0.5; y = RANDFLOAT() - 0.5; }
float zoom = __dc_fractcolor_zoom;
float ox = x * zoom, oy = y * zoom, oz = 1.5 - __dc_fractcolor_xpar + 0.04 * sinf(__dc_fractcolor_time);
float my = __dc_fractcolor_ypar * 0.3;
int iters = (int)__dc_fractcolor_iters;
for (int i = 0; i < 100000; i++) {
  if (i >= iters) break;
  float d = ox * ox + oy * oy + oz * oz;
  float tx = fabsf(ox / d - 1.0) * 1.3, ty = fabsf(oy / d - 1.0), tz = fabsf(oz / d - my) * 0.777;
  ox = tx; oy = tz; oz = ty;
}
int cr = (int)floorf(ox * 256.0), cg = (int)floorf(oy * 256.0), cb = (int)floorf(oz * 256.0);
cr = cr < 0 ? 0 : cr > 255 ? 255 : cr;
cg = cg < 0 ? 0 : cg > 255 ? 255 : cg;
cb = cb < 0 ? 0 : cb > 255 ? 255 : cb;
float z = (float)((int)((float)cr * 0.299) + (int)((float)cg * 0.587) + (int)((float)cb * 0.114)) / 255.0;
int grad = (int)__dc_fractcolor_Gradient;
if (grad == 0) {
  __useRgb = true;
  __colorR = ((float)cr + 0.5) / 256.0; __colorG = ((float)cg + 0.5) / 256.0; __colorB = ((float)cb + 0.5) / 256.0;
} else if (grad == 1) {
  int3 k = dcf_findKey(cr, cg, cb);
  __useRgb = true;
  __colorR = ((float)k.x + 0.5) / 256.0; __colorG = ((float)k.y + 0.5) / 256.0; __colorB = ((float)k.z + 0.5) / 256.0;
} else __pal = z;
__px += __dc_fractcolor * x;
__py += __dc_fractcolor * y;
float dz = z * __dc_fractcolor_scale_z + __dc_fractcolor_offset_z;
if ((int)__dc_fractcolor_reset_z == 1) __pz = dz; else __pz += dz;
// helpers
// DC_BaseFunc.findKey: the gradient colour nearest to (r, g, b)
__device__ int3 dcf_findKey(int r, int g, int b) {
  int diff = 1000000000;
  int3 ret = make_int3(0, 0, 0);
  for (int i = 0; i < 256; i++) {
    float4 cc = read_imageStepMode(palette, numColors, (float)i / (float)numColors);
    int cr = (int)floorf(cc.x * 256.0 + 0.5), cg = (int)floorf(cc.y * 256.0 + 0.5), cb = (int)floorf(cc.z * 256.0 + 0.5);
    int dv = (r - cr) * (r - cr) + (g - cg) * (g - cg) + (b - cb) * (b - cb);
    if (diff > dv) { diff = dv; ret = make_int3(cr, cg, cb); }
  }
  return ret;
}
