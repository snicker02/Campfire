// dc_quadtree (DC_QuadtreeFunc.java, Jesus Sosa, after shadertoy ltlyRH; a DC_BaseFunc): a random quadtree, coloured
// by depth, black on the cell borders. Written from the Java. Its cell test sin(id + time) * sin(id * 2.17 - time) *
// sin(id * 5.7 + time) takes ids up to about 4^10 (the depth stops when 2^depth passes width <= 1000), so those sines
// are in double-float (engine/gpu/prelude.js); a float sine of them is another number. In the Java "O.b = 1.0" sets
// vec3's separate b field, which dbl2int doesn't read: the background stays black, as here.
// set: {"zoom":1.0,"time":0.0,"width":1000,"levels":30,"Gradient":0}
// set: {"zoom":2.5,"time":1.3,"width":400,"levels":12,"Gradient":1}
// set: {"zoom":0.7,"time":-0.6,"width":150,"levels":30,"Gradient":2,"scale_z":0.5,"offset_z":0.1,"reset_z":0}
// set: {"zoom":1.0,"time":2.0,"width":1000,"levels":5,"Gradient":0,"ColorOnly":1}
float x, y;
if ((int)__dc_quadtree_ColorOnly == 1) { x = __x; y = __y; }
else { x = RANDFLOAT() - 0.5; y = RANDFLOAT() - 0.5; }
float zoom = __dc_quadtree_zoom, width = __dc_quadtree_width, tm = __dc_quadtree_time;
int levels = (int)__dc_quadtree_levels;
float r = 1.0, id = 1.0;
float ux = x / zoom + 0.5, uy = y / zoom + 0.5;
float o = 0.0;
for (int i = 0; i < 64; i++) {
  if (i >= levels) break;
  float fx = fminf(ux, 1.0 - ux), fy = fminf(uy, 1.0 - uy);
  if (fminf(fx, fy) < 0.3 * r / width) { o = o - 1.0; break; }
  float2 did = c_df(id), dtm = c_df(tm);
  float rv = 0.5 + 0.5 * c_dfsin(c_dfadd(did, dtm)).x * c_dfsin(c_dfsub(c_dfmul(did, c_dfk(2.17)), dtm)).x * c_dfsin(c_dfadd(c_dfmul(did, c_dfk(5.7)), dtm)).x;
  if (rv > 0.7) break;
  float sx = ux < 0.5 ? 0.0 : 1.0, sy = uy < 0.5 ? 0.0 : 1.0;
  id = 4.0 * id + 2.0 * sy + sx;
  ux = ux * 2.0 - sx; uy = uy * 2.0 - sy;
  r *= 2.0;
  if (r > width) break;
  o = o + 0.13;
}
// dbl2int: all three channels are o
int c = (int)floorf(o * 256.0);
c = c < 0 ? 0 : c > 255 ? 255 : c;
float z = (float)((int)((float)c * 0.299) + (int)((float)c * 0.587) + (int)((float)c * 0.114)) / 255.0;
int grad = (int)__dc_quadtree_Gradient;
if (grad == 0) {
  __useRgb = true;
  __colorR = ((float)c + 0.5) / 256.0; __colorG = __colorR; __colorB = __colorR;
} else if (grad == 1) {
  int3 k = dcq_findKey(c, c, c);
  __useRgb = true;
  __colorR = ((float)k.x + 0.5) / 256.0; __colorG = ((float)k.y + 0.5) / 256.0; __colorB = ((float)k.z + 0.5) / 256.0;
} else __pal = z;
__px += __dc_quadtree * x;
__py += __dc_quadtree * y;
float dz = z * __dc_quadtree_scale_z + __dc_quadtree_offset_z;
if ((int)__dc_quadtree_reset_z == 1) __pz = dz; else __pz += dz;
// helpers
// DC_BaseFunc.findKey: the gradient colour nearest to (r, g, b)
__device__ int3 dcq_findKey(int r, int g, int b) {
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
