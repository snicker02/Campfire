// dc_kaleidotile: written for Campfire from DCKaleidotileFunc.java (the colour it builds on is walker state)
// state: 0.5
float c45 = cosf(45.0), s45 = sinf(45.0);
float xin = __x * 0.831, yin = __y * 0.831;
float newColor;
if (RANDFLOAT() < 0.5) {
  float q = __dc_kaleidotile_pull, w = __dc_kaleidotile_rotate, e = __dc_kaleidotile_line_up;
  __px += (w * xin) * c45 - yin * s45 + e + __dc_kaleidotile_x;
  if (yin > 0.0) __py += (w * yin) * c45 + xin * s45 + q + e + __dc_kaleidotile_y;
  else __py += (w * yin) * c45 + xin * s45 - q - e;
  newColor = __st0 * (1.0 + __dc_kaleidotile_speed1) / 2.0 + __dc_kaleidotile_color1 * (1.0 - __dc_kaleidotile_speed1) / 2.0;
} else {
  float q = -__dc_kaleidotile_pull, w = -__dc_kaleidotile_rotate, e = -__dc_kaleidotile_line_up;
  __px += (w * xin) * c45 - yin * s45 + e - __dc_kaleidotile_x;
  if (yin > 0.0) __py += (w * yin) * c45 + xin * s45 + q + e - __dc_kaleidotile_y;
  else __py += (w * yin) * c45 + xin * s45 - q - e;
  newColor = __st0 * (1.0 + __dc_kaleidotile_speed2) / 2.0 + __dc_kaleidotile_color2 * (1.0 - __dc_kaleidotile_speed2) / 2.0;
}
__pal = fmodf(newColor, 1.0);
__st0 = newColor;
