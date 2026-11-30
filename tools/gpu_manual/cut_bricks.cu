// cut_bricks (CutBricksFunc.java): keeps the points inside (or outside) a brick pattern. Written from the Java: it shifts
// the pattern by (x0, y0) = seed * Random(seed).nextDouble() (init()), which JWildfire's GPU code leaves out; the shift
// can be ~1e6, so it comes from the table as double-float and the tiling (fract, mod 2) is done in double-float.
// table
// set: {"seed":17,"mode":0,"size":0.6,"zoom":4.0,"invert":0}
// set: {"seed":123456,"mode":0,"size":0.8,"zoom":2.5,"invert":1}
// set: {"seed":999999,"mode":1,"size":0.3,"zoom":7.0,"invert":0}
float x, y, px_center, py_center;
if ((int)__cut_bricks_mode == 0) {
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
float2 ux = c_dfadd(c_dfmul(c_df(x), c_df(__cut_bricks_zoom)), make_float2(TABLE(0), TABLE(1)));
float2 uy = c_dfadd(c_dfmul(c_df(y), c_df(__cut_bricks_zoom)), make_float2(TABLE(2), TABLE(3)));
// brickTile: st.x += step(1, mod(st.y, 2)) * 0.5; fract(st)
float fl = floorf(c_dfval(uy) / 2.0);
float m2 = c_dfval(c_dfsub(uy, c_df(2.0 * fl)));
if (m2 < 0.0) m2 += 2.0;
else if (m2 >= 2.0) m2 -= 2.0;
float sx = c_dffract(c_dfadd(ux, c_df(m2 >= 1.0 ? 0.5 : 0.0)));
float sy = c_dffract(uy);
float hs = 0.5 - __cut_bricks_size * 0.5;
float bx = smoothstep(hs, hs + 1.0e-4, sx) * smoothstep(hs, hs + 1.0e-4, 1.0 - sx);
float by = smoothstep(hs, hs + 1.0e-4, sy) * smoothstep(hs, hs + 1.0e-4, 1.0 - sy);
float color = bx * by;
__doHide = false;
if ((int)__cut_bricks_invert == 0) {
  if (color > 0.0) { x = 0.0; y = 0.0; __doHide = true; }
} else {
  if (color <= 0.0) { x = 0.0; y = 0.0; __doHide = true; }
}
__px = __cut_bricks * (x - px_center);
__py = __cut_bricks * (y - py_center);
