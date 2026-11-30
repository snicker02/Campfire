// prepost_mobius (PrePostMobiusFunc.java): pre/post inverse. The Moebius map (a z + b) / (c z + d) after the normal
// variations, its inverse (d z - b) / (-c z + a) before them.
// set: {"re_a":0.9,"re_b":0.3,"re_c":0.25,"re_d":1.1,"im_a":0.2,"im_b":-0.15,"im_c":0.1,"im_d":-0.3}
if (__prepost_mobius != 0.0) {
  float re_u = __prepost_mobius_re_a * __px - __prepost_mobius_im_a * __py + __prepost_mobius_re_b;
  float im_u = __prepost_mobius_re_a * __py + __prepost_mobius_im_a * __px + __prepost_mobius_im_b;
  float re_v = __prepost_mobius_re_c * __px - __prepost_mobius_im_c * __py + __prepost_mobius_re_d;
  float im_v = __prepost_mobius_re_c * __py + __prepost_mobius_im_c * __px + __prepost_mobius_im_d;
  float d = re_v * re_v + im_v * im_v;
  if (d != 0.0) {
    float rad_v = __prepost_mobius / d;
    __px = rad_v * (re_u * re_v + im_u * im_v);
    __py = rad_v * (im_u * re_v - re_u * im_v);
  }
}
// inverse
if (__prepost_mobius != 0.0) {
  float re_u = __prepost_mobius_re_d * __x - __prepost_mobius_im_d * __y - __prepost_mobius_re_b;
  float im_u = __prepost_mobius_re_d * __y + __prepost_mobius_im_d * __x - __prepost_mobius_im_b;
  float re_v = -__prepost_mobius_re_c * __x + __prepost_mobius_im_c * __y + __prepost_mobius_re_a;
  float im_v = -__prepost_mobius_re_c * __y - __prepost_mobius_im_c * __x + __prepost_mobius_im_a;
  float d = re_v * re_v + im_v * im_v;
  if (d != 0.0) {
    float rad_v = 1.0 / (__prepost_mobius * d);
    __x = rad_v * (re_u * re_v + im_u * im_v);
    __y = rad_v * (im_u * re_v - re_u * im_v);
  }
}
