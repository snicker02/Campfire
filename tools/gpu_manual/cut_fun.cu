// cut_fun (CutFunFunc.java): keeps the points of a random pixel pattern with rounded corners (hm). Written from the
// Java: the pattern is shifted by (x0, y0) = seed * Random(seed).nextDouble() (init()), which JWildfire's GPU code
// leaves out, and its pixel hash fract(sin(dot(cell, (12.9898, 78.233))) * 43758.5453) is computed in double-float
// (engine/gpu/prelude.js) on double-float coordinates, as the shift can be ~1e6.
// table
// set: {"seed":1000,"mode":0,"zoom":4.0,"invert":0}
// set: {"seed":77,"mode":1,"zoom":13.0,"invert":1}
// set: {"seed":999983,"mode":1,"zoom":6.0,"invert":0}
float x, y, px_center, py_center;
if ((int)__cut_fun_mode == 0) {
  x = __x;
  y = __y;
  px_center = 0.0;
  py_center = 0.0;
} else {
  x = RANDFLOAT();
  y = RANDFLOAT();
  px_center = 0.5;
  py_center = 0.5;
}
float2 ux = c_dfadd(c_dfmul(c_df(x), c_df(__cut_fun_zoom)), make_float2(TABLE(0), TABLE(1)));
float2 uy = c_dfadd(c_dfmul(c_df(y), c_df(__cut_fun_zoom)), make_float2(TABLE(2), TABLE(3)));
float color = cf_hm(ux, uy);
__doHide = false;
if ((int)__cut_fun_invert == 0) {
  if (color > 0.0) { x = 0.0; y = 0.0; __doHide = true; }
} else {
  if (color <= 0.0) { x = 0.0; y = 0.0; __doHide = true; }
}
__px = __cut_fun * (x - px_center);
__py = __cut_fun * (y - py_center);
// helpers
// floor of a double-float value
__device__ float cf_dffloor(float2 v) {
  float f = floorf(v.x);
  if (f == v.x && v.y < 0.0) f -= 1.0;
  return f;
}
// pix(U) = step(0.5, rand(floor(U)))
__device__ float cf_pix(float2 ux, float2 uy) {
  float ix = cf_dffloor(ux);
  float iy = cf_dffloor(uy);
  float r = c_dffract(c_dfmul(c_dfsin(c_dfadd(c_dfmul(c_df(ix), c_dfk(12.9898)), c_dfmul(c_df(iy), c_dfk(78.233)))), c_dfk(43758.5453)));
  return r < 0.5 ? 0.0 : 1.0;
}
__device__ float cf_hm(float2 ux, float2 uy) {
  float nx = c_dffract(ux) * 2.0 - 1.0;
  float ny = c_dffract(uy) * 2.0 - 1.0;
  float posx = (nx > 0.0 ? 1.0 : (nx < 0.0 ? -1.0 : 0.0)) * 0.9;
  float posy = (ny > 0.0 ? 1.0 : (ny < 0.0 ? -1.0 : 0.0)) * 0.9;
  float d = sqrtf(nx * nx + ny * ny);
  float v = cf_pix(ux, uy);
  if (d < 1.0) return v;
  float v0 = v;
  float v1 = cf_pix(c_dfadd(ux, c_df(posx)), uy);
  float v2 = cf_pix(ux, c_dfadd(uy, c_df(posy)));
  if (v1 == v2) v = (v == cf_pix(c_dfadd(ux, c_df(posx)), c_dfadd(uy, c_df(posy))) && v != v1) ? 0.0 : v1;
  // G.smoothstep(d, 1, 1.01) as the Java computes it (GLSL's is undefined for edge0 >= edge1)
  float t = clamp((1.01 - d) / (1.0 - d), 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  return v0 * (1.0 - t) + v * t;
}
