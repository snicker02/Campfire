// pre_stabilize (PreStabilizeFunc.java): now and then (and on the first iteration) puts the point on one of n fixed
// points (and its colour, with dc), drawn by init() with java.util.Random(seed): they are the variation's table
// (engine/gpu/gputables.js: n, x..., y..., colour...). JWildfire's "first iteration" flag is per instance; here it is
// per walker (the state).
// table
// state: 1
// set: {"n":7,"seed":123,"p":50,"dc":1}
// set: {"n":1,"seed":9,"p":500}
// set: {"n":20,"seed":77,"p":1000,"dc":1}
int n = TABLEI(0);
if (__st0 > 0.5 || RANDFLOAT() < __pre_stabilize_p / 1000.0) {
  __st0 = 0.0;
  int i = (int)(RANDFLOAT() * (float)n);
  if (i >= n) i = n - 1;
  __x = TABLE(1 + i);
  __y = TABLE(1 + n + i);
  __z = 0.0;
  if ((int)__pre_stabilize_dc != 0) __pal = TABLE(1 + 2 * n + i);
}
