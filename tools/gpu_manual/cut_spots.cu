// cut_spots (CutSpotsFunc.java): keeps the points of a spotted fbm pattern. Written from the Java: the pattern is
// shifted by (x0, y0) = seed * Random(seed).nextDouble() (init()), which JWildfire's GPU code leaves out, and the value
// noise hashes fract(sin(dot(cell, (12.9898, 78.233))) * 43758.5453123) in double-float (engine/gpu/prelude.js) on
// double-float coordinates (the shift and the octaves reach ~1e7).
// table
// set: {"mode":0,"seed":0,"zoom":0.3,"invert":0}
// set: {"mode":1,"seed":321,"zoom":0.12,"invert":1}
// set: {"mode":1,"seed":4567,"zoom":0.5,"invert":0}
float x, y;
if ((int)__cut_spots_mode == 0) {
  x = __x;
  y = __y;
} else {
  x = 2.0 * RANDFLOAT() - 1.0;
  y = 2.0 * RANDFLOAT() - 1.0;
}
float2 ux = c_dfadd(c_dfmul(c_dfmul(c_df(x), c_df(__cut_spots_zoom)), c_dfk(43.0)), make_float2(TABLE(0), TABLE(1)));
float2 uy = c_dfadd(c_dfmul(c_dfmul(c_df(y), c_df(__cut_spots_zoom)), c_dfk(43.0)), make_float2(TABLE(2), TABLE(3)));
float f = cs_fbm(ux, uy);
float color = 0.0;
if (f < 0.4) {
  float f2 = cs_fbm(c_dfadd(uy, c_df(1.0)), c_dfadd(ux, c_df(1.0))) / 2.25;
  color = 1.0;
  if (f < f2) color = 1.0;
} else {
  color = 0.0;
}
__doHide = false;
if ((int)__cut_spots_invert == 0) {
  if (color == 0.0) { x = 0.0; y = 0.0; __doHide = true; }
} else {
  if (color > 0.0) { x = 0.0; y = 0.0; __doHide = true; }
}
__px = __cut_spots * x;
__py = __cut_spots * y;
// helpers
__device__ float cs_dffloor(float2 v) {
  float f = floorf(v.x);
  if (f == v.x && v.y < 0.0) f -= 1.0;
  return f;
}
// random(i), i an integer cell (as two float2 for the double-float dot product)
__device__ float cs_rand(float2 ix2, float2 iy2) {
  return c_dffract(c_dfmul(c_dfsin(c_dfadd(c_dfmul(ix2, c_dfk(12.9898)), c_dfmul(iy2, c_dfk(78.233)))), c_dfk(43758.5453123)));
}
__device__ float cs_noise(float2 sx, float2 sy) {
  float2 ix = c_df(cs_dffloor(sx));
  float2 iy = c_df(cs_dffloor(sy));
  float fx = c_dfval(c_dfsub(sx, ix));
  float fy = c_dfval(c_dfsub(sy, iy));
  float a = cs_rand(ix, iy);
  float b = cs_rand(c_dfadd(ix, c_df(1.0)), iy);
  float c = cs_rand(ix, c_dfadd(iy, c_df(1.0)));
  float d = cs_rand(c_dfadd(ix, c_df(1.0)), c_dfadd(iy, c_df(1.0)));
  float ux = fx * fx * (3.0 - 2.0 * fx);
  float uy = fy * fy * (3.0 - 2.0 * fy);
  return (a * (1.0 - ux) + b * ux) + (c - a) * uy * (1.0 - ux) + (d - b) * ux * uy;
}
__device__ float cs_fbm(float2 sx, float2 sy) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 6; i++) {
    value += amplitude * cs_noise(sx, sy);
    sx = c_dfmul(sx, c_df(2.0));
    sy = c_dfmul(sy, c_df(2.0));
    amplitude *= 0.5;
  }
  return value;
}
