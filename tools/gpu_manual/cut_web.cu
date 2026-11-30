// cut_web (CutWebFunc.java): keeps the points of a log-polar web. Written from the Java: its smoothstep edges come out
// reversed where |p| < 1 (log negative), which Java's formula handles and GLSL's smoothstep doesn't, and its angle is
// js.glsl.G.atan2, an approximation (c_gatan2), not atan2.
// set: {"time":0.7,"mode":0,"thick":0.12,"invert":0}
// set: {"time":3.1,"mode":1,"thick":0.3,"invert":1}
float x, y;
if ((int)__cut_web_mode == 0) {
  x = __x;
  y = __y;
} else {
  x = 2.0 * RANDFLOAT() - 1.0;
  y = 2.0 * RANDFLOAT() - 1.0;
}
float px = x * 0.5;
float py = y * 0.5;
float fac = 10.0 / (2.0 * PI);
float l = logf(sqrtf(px * px + py * py));
float ang = c_gatan2(py, px);   // G.atan2 (an approximation, see the prelude)
float d = l * 0.05 * fac;
float ex = l - ang * 4.0;
float ey = ang + l * 4.0;
float sx = cw_smooth(-0.5 * d, 0.5 * d, fabsf(cw_mod2(ex * fac + __cut_web_time) - 1.0) - __cut_web_thick);
float sy = cw_smooth(-0.5 * d, 0.5 * d, fabsf(cw_mod2(ey * fac + __cut_web_time) - 1.0) - __cut_web_thick);
float color = 1.0 - (1.0 - (sx + sy));
__doHide = false;
if ((int)__cut_web_invert == 0) {
  if (color > 0.0) { x = 0.0; y = 0.0; __doHide = true; }
} else {
  if (color <= 0.0) { x = 0.0; y = 0.0; __doHide = true; }
}
__px = __cut_web * x;
__py = __cut_web * y;
// helpers
// G.smoothstep: defined for reversed edges too
__device__ float cw_smooth(float e0, float e1, float x) {
  float t = clamp((x - e0) / (e1 - e0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
// G.mod(x, 2.0) = x - 2 floor(x / 2)
__device__ float cw_mod2(float x) { return x - 2.0 * floorf(x / 2.0); }
