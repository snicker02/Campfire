// dc_dmodulus (Jesus Sosa, Brad Stefanov, Rick Sidwell): written for Campfire from DCDModulusFunc.java
// state: 0.5
float mx = __dc_dmodulus_x, my = __dc_dmodulus_y;
float xr = 2.0 * mx, yr = 2.0 * my;
float rangle = M_PI * __dc_dmodulus_angle / 180.0;
float coscos = cosf(rangle) * cosf(rangle);
float sinsin = sinf(rangle) * sinf(rangle);
float sincos = sinf(rangle) * cosf(rangle);
float c11 = (1.0 + __dc_dmodulus_speed1) / 2.0, c12 = __dc_dmodulus_color1 * (1.0 - __dc_dmodulus_speed1) / 2.0;
float c21 = (1.0 + __dc_dmodulus_speed2) / 2.0, c22 = __dc_dmodulus_color2 * (1.0 - __dc_dmodulus_speed2) / 2.0;
float p2 = coscos / (coscos + sinsin);
float p1 = sinsin / (coscos + sinsin);
float xnew, ynew, xt, yt, newColor;
float oldColor = __st0;
if (__x > mx) xnew = -mx + fmodf(__x + mx, xr);
else if (__x < -mx) xnew = mx - fmodf(mx - __x, xr);
else xnew = __x;
if (__y > my) ynew = -my + fmodf(__y + my, yr);
else if (__y < -my) ynew = my - fmodf(my - __y, yr);
else ynew = __y;
float p = RANDFLOAT();
if (__dc_dmodulus_angle <= 45.0) {
  if (p < p2) { xt = xnew * coscos + ynew * sincos + mx; yt = -xnew * sincos + ynew * coscos - my; newColor = oldColor * c11 + c12; }
  else { xt = xnew * sincos + ynew * sinsin; yt = -xnew * sinsin + ynew * sincos; newColor = oldColor * c21 + c22; }
} else {
  if (p < p1) { xt = xnew * sincos + ynew * sinsin; yt = -xnew * sinsin + ynew * sincos; newColor = oldColor * c21 + c22; }
  else { xt = xnew * coscos + ynew * sincos + mx; yt = -xnew * sincos + ynew * coscos - my; newColor = oldColor * c11 + c12; }
}
xt += __dc_dmodulus_shiftx;
yt += __dc_dmodulus_shifty;
if ((int) __dc_dmodulus_square == 0) { __px += __dc_dmodulus * xt; __py += __dc_dmodulus * yt; }
else {
  if (xt > mx) __px += __dc_dmodulus * (-mx + fmodf(xt + mx, xr));
  else if (xt < -mx) __px += __dc_dmodulus * (mx - fmodf(mx - xt, xr));
  else __px += __dc_dmodulus * xt;
  if (yt > my) __py += __dc_dmodulus * (-my + fmodf(yt + my, yr));
  else if (yt < -my) __py += __dc_dmodulus * (my - fmodf(my - yt, yr));
  else __py += __dc_dmodulus * yt;
}
__pal = fmodf(newColor, 1.0);
__st0 = newColor;
