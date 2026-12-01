// rhodonea (RhodoneaFunc.java, CozyG / Gregg Helt): the rose curve r = cos(k t) + offset, with inner / outer modes that
// spread, mask or keep points inside and outside the petals. Written from the Java; k and the cycles init() works out
// (with a BigInteger gcd) are the variation's table (engine/gpu/gputables.js: k, cycles, cycles to close).
// table
// set: {"knumer":5,"kdenom":3,"inner_mode":0,"outer_mode":0}
// set: {"knumer":3,"kdenom":4,"inner_mode":1,"outer_mode":1,"inner_spread":0.4,"outer_spread":0.7,"inner_spread_ratio":1.5,"outer_spread_ratio":0.6}
// set: {"knumer":7,"kdenom":2,"inner_mode":2,"outer_mode":2,"inner_spread":0.5,"outer_spread":0.3,"radial_offset":0.2}
// set: {"knumer":2,"kdenom":1,"inner_mode":3,"outer_mode":3,"inner_spread":0.5,"outer_spread":0.3,"fill":0.3}
// set: {"knumer":4,"kdenom":3,"inner_mode":4,"outer_mode":4,"inner_spread":0.2,"outer_spread":0.6,"spread_split":1.4}
// set: {"knumer":5,"kdenom":2,"inner_mode":5,"outer_mode":5,"cycles":3,"cycle_offset":0.1}
// set: {"knumer":5,"kdenom":2,"inner_mode":6,"outer_mode":6,"metacycles":3,"metacycle_expansion":0.2}
// set: {"knumer":2.3,"kdenom":1.7,"inner_mode":1,"outer_mode":4,"inner_spread":0.3,"outer_spread":0.3}
// set: {"knumer":3,"kdenom":1,"inner_mode":0,"outer_mode":2,"radial_offset":0.0}
float rk = TABLE(0), rcyc = TABLE(1), rclose = TABLE(2);
float rin = __rhodonea_spread_split * sqrtf(__x * __x + __y * __y);
float tin = atan2f(__y, __x);
float t = rcyc * (tin + __rhodonea_cycle_offset * 2.0 * M_PI);
float r = cosf(rk * t) + __rhodonea_radial_offset;
if (__rhodonea_fill != 0.0) r = r + __rhodonea_fill * (RANDFLOAT() - 0.5);
float x = r * cosf(t), y = r * sinf(t);
float expansion = floorf((rcyc * (tin + M_PI)) / (rclose * 2.0 * M_PI));
float am = __rhodonea + expansion * __rhodonea_metacycle_expansion;
int outer = fabsf(rin) > fabsf(r) ? 1 : 0;
int md = outer == 1 ? (int)__rhodonea_outer_mode : (int)__rhodonea_inner_mode;
float sp = outer == 1 ? __rhodonea_outer_spread : __rhodonea_inner_spread;
float spr = outer == 1 ? __rhodonea_outer_spread_ratio : __rhodonea_inner_spread_ratio;
float xin = fabsf(__x), yin = fabsf(__y);
if (x < 0.0) xin = -xin;
if (y < 0.0) yin = -yin;
if (md == 1) {
  float rinx = rin * sp * spr - sp * spr + 1.0, riny = rin * sp - sp + 1.0;
  __px += am * rinx * x; __py += am * riny * y;
  if (__py == 0.0) __px = 0.0;
} else if (md == 2) {
  if (outer == 1) { __px += am * (x + sp * spr * (xin - x)); __py += am * (y + sp * (yin - y)); }
  else { __px += am * (x - sp * spr * (x - xin)); __py += am * (y - sp * (y - yin)); }
} else if (md == 3) {
  if (outer == 1) { __px += am * (x + sp * spr * xin); __py += am * (y + sp * yin); }
  else { __px += am * (x - sp * spr * xin); __py += am * (y - sp * yin); }
} else if (md == 4) {
  __px += am * (0.5 * rin + sp * spr) * x; __py += am * (0.5 * rin + sp) * y;
} else if ((md == 5 && outer == 1) || (md == 6 && outer == 0)) {
  __px += __x; __py += __y;
} else if ((md == 6 && outer == 1) || (md == 5 && outer == 0)) {
  __doHide = true;
} else {
  __px += am * x; __py += am * y;
}
// zextra: __pz += __rhodonea * __z;
