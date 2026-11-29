// x: written for Campfire from XFunc.java
float a = atan2f(__y, __x);
float total = 0.0;
float hn = (float) (int) __x_hypergon_n, sn = (float) (int) __x_star_n;
if (__x_hypergon != 0.0) {
  float hd = sqrtf(1.0 + sqrf(__x_hypergon_r));
  float t1 = fmodf(fabsf(a), 2.0 * M_PI / hn) - M_PI / hn;
  float t2 = sqrf(tanf(t1)) + 1.0;
  if (t2 >= sqrf(hd)) total += __x_hypergon;
  else total += __x_hypergon * (hd - sqrtf(sqrf(hd) - t2)) / sqrtf(t2);
}
if (__x_star != 0.0) {
  float slope = tanf(__x_star_slope);
  float t1 = tanf(fabsf(fmodf(fabsf(a), 2.0 * M_PI / sn) - M_PI / sn));
  total += __x_star * sqrtf(sqrf(slope) * (1.0 + sqrf(t1)) / sqrf(t1 + slope));
}
if (__x_lituus != 0.0) total += __x_lituus * powf(a / M_PI + 1.0, -__x_lituus_a);
if (__x_super != 0.0) {
  float ang = a * __x_super_m / 4.0;
  total += __x_super * powf(powf(fabsf(cosf(ang)), __x_super_n2) + powf(fabsf(sinf(ang)), __x_super_n3), -1.0 / (__x_super_n1 + 1.0e-100));
}
float r = __amount * sqrtf(sqrf(__x) + sqrf(__y) + sqrf(total));
__px += r * cosf(a);
__py += r * sinf(a);
