// y: written for Campfire from YFunc.java
float a = atan2f(__y, __x);
float total = 0.0;
float hn = (float) (int) __y_hypergon_n, sn = (float) (int) __y_star_n;
if (__y_hypergon != 0.0) {
  float hd = sqrtf(1.0 + sqrf(__y_hypergon_r));
  float t1 = fmodf(fabsf(a), 2.0 * M_PI / hn) - M_PI / hn;
  float t2 = sqrf(tanf(t1)) + 1.0;
  if (t2 >= sqrf(hd)) total += __y_hypergon;
  else total += __y_hypergon * (hd - sqrtf(sqrf(hd) - t2)) / sqrtf(t2);
}
if (__y_star != 0.0) {
  float slope = tanf(__y_star_slope);
  float t1 = tanf(fabsf(fmodf(fabsf(a), 2.0 * M_PI / sn) - M_PI / sn));
  total += __y_star * sqrtf(sqrf(slope) * (1.0 + sqrf(t1)) / sqrf(t1 + slope));
}
if (__y_lituus != 0.0) total += __y_lituus * powf(a / M_PI + 1.0, -__y_lituus_a);
if (__y_super != 0.0) {
  float ang = a * __y_super_m / 4.0;
  total += __y_super * powf(powf(fabsf(cosf(ang)), __y_super_n2) + powf(fabsf(sinf(ang)), __y_super_n3), -1.0 / (__y_super_n1 + 1.0e-100));
}
float r = __amount * sqrf(total) / sqrtf(sqrf(__x) + sqrf(__y));
__px += r * cosf(a);
__py += r * sinf(a);
